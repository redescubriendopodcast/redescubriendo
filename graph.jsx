// REDESCUBRIENDO — 3D galaxy network graph in canvas (pure JS, no library)
// Galaxia v3 (2026-12)
//   · Todos los nodos son orbes de energía 3D (el color indica el tipo), iluminados desde el núcleo.
//   · Tamaño = peso en el corpus, con una escala contenida (los pequeños siguen leyéndose como nodos).
//   · Colocación: radio = importancia (lo más conectado, cerca del fenómeno);
//     ángulo = sus conexiones (los nodos relacionados quedan cerca), con forma de espiral.
//   · Nombres solo al pasar el cursor o al seleccionar (el nodo y sus relaciones).
//   · El fenómeno está conectado a todo: al seleccionarlo, toda la galaxia responde.
// Interfaz pública idéntica a la versión anterior (props, window.__rdcGraph…).

const TYPE_COLORS = {
  person:    "#7ee0ff",
  agency:    "#ffb86b",
  event:     "#ff6b9d",
  program:   "#b48cff",
  concept:   "#7cffb8",
  channel:   "#ffe06b",
  phenomenon:"#ffffff"
};

const TYPE_LABEL_ES = {
  person:    "Personas",
  agency:    "Agencias",
  event:     "Eventos",
  program:   "Programas",
  concept:   "Conceptos",
  channel:   "Canales",
  phenomenon:"Fenómeno"
};

const LEGEND_TXT = {
  es: {
    title: "Cómo leer la galaxia",
    types: { channel: "Canales", person: "Personas", event: "Eventos", agency: "Agencias", program: "Programas" },
    size: "Tamaño = peso en el corpus (conexiones + vídeos)",
    line: "Grosor del enlace = veces que aparecen juntos",
    seen: "Ya redescubierto por ti",
    foot: "Lo más conectado orbita cerca del fenómeno; los nodos relacionados se agrupan. Pasa el cursor o pulsa un nodo para ver su nombre y sus relaciones."
  },
  en: {
    title: "How to read the galaxy",
    types: { channel: "Channels", person: "People", event: "Events", agency: "Agencies", program: "Programs" },
    size: "Size = weight in the corpus (connections + videos)",
    line: "Line width = how often they appear together",
    seen: "Already rediscovered by you",
    foot: "The most connected bodies orbit close to the phenomenon; related nodes cluster together. Hover or click a node to see its name and connections."
  }
};

function NetworkGraph({ data, selectedId, onSelect, filters, tweaks, focusId, chatMode }) {
  const canvasRef = React.useRef(null);
  const containerRef = React.useRef(null);
  const i18n = window.useT ? window.useT() : { t: (k) => k, lang: "es" };
  const stateRef = React.useRef({
    nodes: [],
    edges: [],
    dust: [],
    rotX: null,                 // se fija con el tamaño de la pantalla
    rotY: 0,
    zoom: 1.0,
    pan: { x: 0, y: 0 },
    galaxyRot: 0,
    convergence: 0,
    pulse: 0,
    drag: null,
    pending: null,
    rotate: null,
    panDrag: null,
    hover: null,
    raf: null,
    lastTime: 0,
    lastInteraction: 0,
    size: { w: 800, h: 600 },
    alpha: 1
  });
  stateRef.current.chatMode = chatMode || "closed";
  stateRef.current.lang = i18n.lang;
  stateRef.current.t = i18n.t;
  stateRef.current.glow = (tweaks && tweaks.glow) || 1;

  // ============== BUILD NODES + HOME POSITIONS (3D) ==============
  React.useEffect(() => {
    const st = stateRef.current;
    if (containerRef.current) {
      const r = containerRef.current.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) st.size = { w: r.width, h: r.height };
    }
    if (st.rotX == null) st.rotX = defaultTilt(st.size);
    const activeTypes = new Set(Object.keys(filters.types).filter(k => filters.types[k]));
    const activeBlocs = new Set(Object.keys(filters.blocs).filter(k => filters.blocs[k]).map(Number));

    const visibleNodes = data.nodes.filter(n => {
      if (n.type === "phenomenon") return true;      // the core is always there
      if (!activeTypes.has(n.type)) return false;
      if (activeBlocs.size && n.blocs && n.blocs.length) {
        if (!n.blocs.some(b => activeBlocs.has(b))) return false;
      }
      return true;
    });
    const phen = visibleNodes.find(n => n.type === "phenomenon");
    const idSet = new Set(visibleNodes.map(n => n.id));
    // The phenomenon is linked to everything implicitly: its explicit data
    // edges are not drawn (otherwise it looks tied to a single channel).
    const visibleEdges = data.edges.filter(e =>
      idSet.has(e[0]) && idSet.has(e[1]) && (!phen || (e[0] !== phen.id && e[1] !== phen.id)));

    const layout = computeGalaxyLayout(visibleNodes, visibleEdges, data, st.size);
    st.donutR = layout.donutR;
    st.maxR = layout.maxR;
    st.innerR = layout.innerR;

    const NV = visibleNodes.length;
    const orbOrder = visibleNodes.map((n, i) => [layout.byId[n.id].seed, i]).sort((a, b) => a[0] - b[0]);
    const orbIdx = {}; orbOrder.forEach(([, i], k) => { orbIdx[i] = k; });
    st.nodes = visibleNodes.map((n, j) => {
      const L = layout.byId[n.id];
      const i = orbIdx[j];
      const phi = Math.acos(1 - 2 * (i + 0.5) / NV);
      const theta = Math.PI * (1 + Math.sqrt(5)) * (i + 0.5);
      const base = {
        ...n,
        ux: Math.sin(phi) * Math.cos(theta),
        uy: Math.cos(phi),
        uz: Math.sin(phi) * Math.sin(theta),
        imp: L.imp, rad: L.rad, seed: L.seed,
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        deg: 0, wdeg: 0, px: 0, py: 0, scale: 1, depth: 0
      };
      if (n.type === "phenomenon") {
        return { ...base, hx: 0, hy: 0, hz: 0, homeR: 0, homeA: 0, homeFrac: 0, ux: 0, uy: 0, uz: 0 };
      }
      return {
        ...base,
        hx: L.hx, hy: L.hy, hz: L.hz,
        homeR: Math.hypot(L.hx, L.hz),
        homeA: Math.atan2(L.hz, L.hx),
        homeFrac: L.frac
      };
    });
    const nodeById = {};
    st.nodes.forEach(n => { nodeById[n.id] = n; });
    st.edges = visibleEdges.map(e => {
      const s = nodeById[e[0]]; const t = nodeById[e[1]];
      const w = edgeWeight(e);
      s.deg++; t.deg++; s.wdeg += w; t.wdeg += w;
      return { source: s, target: t, kind: e[2], note: e[3] || "", w };
    });
    st.maxW = st.edges.reduce((m, e) => Math.max(m, e.w), 1);
    st.dust = buildDust(st.nodes, layout);
    st.intro = { start: null, dur: 1600, dir: 1 };
  }, [data, filters]);

  // ============== CANVAS SIZING ==============
  React.useEffect(() => {
    if (!containerRef.current) return;
    const applySize = (w, h) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr;
      cv.height = h * dpr;
      cv.style.width = w + "px";
      cv.style.height = h + "px";
      const ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stateRef.current.size = { w, h };
    };
    const rect = containerRef.current.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) applySize(rect.width, rect.height);
    const ro = new ResizeObserver(entries => {
      const e = entries[0];
      applySize(e.contentRect.width, e.contentRect.height);
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // ============== FOCUS ON NODE (smooth glide to centre) ==============
  React.useEffect(() => {
    if (!focusId) return;
    const st = stateRef.current;
    const id = focusId.split(":")[0];
    const node = st.nodes.find(n => n.id === id);
    if (!node) return;
    const PANEL_W = st.size.w > 760 ? 380 : 0;
    const targetX = (st.size.w - PANEL_W) / 2;
    const proj = projectPoint(node.x, node.y, node.z, st);
    st.panAnim = {
      from: { x: st.pan.x, y: st.pan.y },
      to: { x: st.pan.x - (proj.px - targetX), y: st.pan.y - (proj.py - st.size.h / 2) },
      start: null, dur: 650
    };
    if (node.type === "phenomenon") st.phenWave = performance.now();
  }, [focusId]);

  // ============== RE-CENTRE ON DESELECT ==============
  const prevSelRef = React.useRef(selectedId);
  React.useEffect(() => {
    const prev = prevSelRef.current;
    prevSelRef.current = selectedId;
    if (prev && !selectedId) {
      const st = stateRef.current;
      const chatActive = st.chatMode && st.chatMode !== "closed";
      const zoomedOnPhone = st.size.w <= 760 && st.zoom > 1.1;   // no perder el sitio al cerrar una ficha
      if (!chatActive && !zoomedOnPhone) {
        st.panAnim = { from: { x: st.pan.x, y: st.pan.y }, to: { x: 0, y: 0 }, start: null, dur: 900 };
      }
    }
  }, [selectedId]);

  // ============== RENDER LOOP ==============
  React.useEffect(() => {
    const cv = canvasRef.current;
    const ctx = cv.getContext("2d");
    const st = stateRef.current;

    const step = (t) => {
      const dt = Math.min(64, t - (st.lastTime || t));
      st.lastTime = t;
      const W = st.size.w, H = st.size.h;
      const minDim = Math.min(W, H);
      const glow = st.glow;

      const isInteracting = st.drag || st.rotate || st.panDrag || st.pending || st.touching;
      const idleMs = t - (st.lastInteraction || 0);
      const chatActive = st.chatMode && st.chatMode !== "closed";
      const shouldAutoRotate = !selectedId && !isInteracting && idleMs > 1500 && !chatActive;
      if (shouldAutoRotate) st.galaxyRot += 0.000045 * dt;
      else if (chatActive) st.galaxyRot += 0.00008 * dt;

      if (st.panAnim) {
        if (st.panAnim.start == null) st.panAnim.start = t;
        const p = Math.min(1, (t - st.panAnim.start) / st.panAnim.dur);
        const e = easeInOutCubic(p);
        st.pan.x = st.panAnim.from.x + (st.panAnim.to.x - st.panAnim.from.x) * e;
        st.pan.y = st.panAnim.from.y + (st.panAnim.to.y - st.panAnim.from.y) * e;
        if (p >= 1) st.panAnim = null;
      }

      const targetConv = chatActive ? 1 : 0;
      st.convergence += (targetConv - st.convergence) * (1 - Math.exp(-dt / 140));
      if (st.convergence < 0.0005) st.convergence = 0;
      st.pulse += (st.chatMode === "thinking" ? 0.003 : 0.0008) * dt;

      // === LAYOUT: deterministic spiral intro + gentle home settle ===
      let introP = 1;
      if (st.intro) {
        if (st.intro.start == null) st.intro.start = t;
        const P = Math.min(1, (t - st.intro.start) / st.intro.dur);
        introP = P;
        const SPREAD = 0.22;
        const SWEEP = Math.PI * 0.6;
        const donutR = st.donutR || minDim * 0.07;
        let allDone = true;
        for (const n of st.nodes) {
          if (n.type === "phenomenon") { n.x = n.y = n.z = 0; continue; }
          if (n === st.drag) continue;
          const delay = SPREAD * n.homeFrac;
          const p = Math.max(0, Math.min(1, (P - delay) / (1 - delay)));
          if (p < 1) allDone = false;
          const e = easeOutCubic(p);
          const r = donutR + (n.homeR - donutR) * e;
          const ang = n.homeA + SWEEP * (1 - e) * st.intro.dir;
          n.x = Math.cos(ang) * r;
          n.z = Math.sin(ang) * r;
          n.y = n.hy * e;
        }
        if (P >= 1 && allDone) {
          for (const n of st.nodes) {
            if (n.type !== "phenomenon" && n !== st.drag) { n.x = n.hx; n.y = n.hy; n.z = n.hz; }
          }
          st.intro = null;
        }
      } else {
        const k = 1 - Math.exp(-dt * 0.012);
        for (const n of st.nodes) {
          if (n.type === "phenomenon" || n === st.drag) continue;
          n.x += (n.hx - n.x) * k;
          n.y += (n.hy - n.y) * k;
          n.z += (n.hz - n.z) * k;
        }
      }

      // === PROJECTION (galaxy ↔ chat orb blend) ===
      const conv = st.convergence;
      const pulse = st.chatMode === "thinking" ? (1 + 0.05 * Math.sin(st.pulse)) : 1;
      const orbR = minDim * 0.2 * pulse;
      for (const n of st.nodes) {
        let ex, ey, ez;
        if (n.type === "phenomenon" || conv < 0.001) {
          ex = n.x * (1 - conv); ey = n.y * (1 - conv); ez = n.z * (1 - conv);
        } else {
          ex = n.x * (1 - conv) + n.ux * orbR * conv;
          ey = n.y * (1 - conv) + n.uy * orbR * conv;
          ez = n.z * (1 - conv) + n.uz * orbR * conv;
        }
        const p = projectPoint(ex, ey, ez, st);
        n.px = p.px; n.py = p.py; n.scale = p.scale; n.depth = p.depth;
      }

      // === RENDER ===
      ctx.clearRect(0, 0, W, H);
      const phenomenonNode = st.nodes.find(n => n.type === "phenomenon");
      const core = phenomenonNode || projectPoint(0, 0, 0, st);

      drawGalaxyBody(ctx, st, introP);

      // Highlight set
      const selectedNode = selectedId ? st.nodes.find(n => n.id === selectedId) : null;
      const focus = selectedNode || st.hover;
      const focusIsCore = !!focus && focus.type === "phenomenon";
      const connected = new Set();
      if (focus) {
        connected.add(focus.id);
        if (focusIsCore) {
          for (const n of st.nodes) connected.add(n.id);      // everything orbits it
        } else {
          for (const e of st.edges) {
            if (e.source === focus) connected.add(e.target.id);
            if (e.target === focus) connected.add(e.source.id);
          }
        }
      }
      const dim = !!focus && !focusIsCore;

      // === AMBIENT CONSTELLATIONS (same timing as before) ===
      const AMB_DELAY = 5000, AMB_GLOW = 6000, AMB_INTERVAL = 12000;
      if (st.intro) st.ambClock0 = null;
      let ambNode = null, ambAlpha = 0, ambSet = null;
      const canAmbient = !focus && st.convergence < 0.05 && !isInteracting && !st.intro;
      if (canAmbient) {
        if (st.ambClock0 == null) st.ambClock0 = t;
        const elapsed = t - st.ambClock0;
        if (elapsed >= AMB_DELAY) {
          const localT = elapsed - AMB_DELAY;
          const cycle = Math.floor(localT / AMB_INTERVAL);
          const inCycle = localT - cycle * AMB_INTERVAL;
          if (!st.constellation || st.constellation.cycle !== cycle || !st.nodes.includes(st.constellation.node)) {
            const pool = st.nodes.filter(n => n.type !== "phenomenon" && (n.deg || 0) >= 6);
            const arr = pool.length ? pool : st.nodes.filter(n => n.type !== "phenomenon");
            const pick = arr[Math.floor(Math.random() * arr.length)];
            const neigh = new Set(pick ? [pick.id] : []);
            for (const e of st.edges) {
              if (e.source === pick) neigh.add(e.target.id);
              if (e.target === pick) neigh.add(e.source.id);
            }
            st.constellation = { node: pick, cycle, neigh };
          }
          if (inCycle < AMB_GLOW) {
            ambAlpha = Math.sin((inCycle / AMB_GLOW) * Math.PI);
            ambNode = st.constellation.node;
            ambSet = st.constellation.neigh;
          }
        }
      }

      const edgeFade = (1 - st.convergence) * introP;

      // === THE PHENOMENON SELECTED: gravity waves + inflow from every node ===
      if (focusIsCore && edgeFade > 0.02) {
        drawCoreBond(ctx, st, core, t, edgeFade);
      }

      // === FOCUS / AMBIENT LINKS: gravity-bent arcs, width = strength ===
      const linkHub = focusIsCore ? null : (focus || (ambAlpha > 0.01 ? ambNode : null));
      const linkAlpha = focus ? 1 : ambAlpha * 0.85;
      if (edgeFade > 0.02 && linkHub) {
        // Every body is tied to the phenomenon: a faint thread to the core
        if (focus && phenomenonNode) {
          ctx.globalAlpha = 0.28 * edgeFade;
          ctx.strokeStyle = "#bff5ff";
          ctx.lineWidth = 0.8;
          ctx.setLineDash([2, 5]);
          ctx.lineDashOffset = -t * 0.02;
          ctx.beginPath(); ctx.moveTo(linkHub.px, linkHub.py); ctx.lineTo(core.px, core.py); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.lineCap = "round";
        let k = 0;
        for (const e of st.edges) {
          if (e.source !== linkHub && e.target !== linkHub) continue;
          const other = e.source === linkHub ? e.target : e.source;
          const depthAlpha = Math.max(0.35, Math.min(1, 1 - ((linkHub.depth + other.depth) / 2) / 1000));
          const cHub = TYPE_COLORS[linkHub.type] || "#ffffff";
          const cOth = TYPE_COLORS[other.type] || "#ffffff";
          const g = ctx.createLinearGradient(linkHub.px, linkHub.py, other.px, other.py);
          g.addColorStop(0, hexA(lighten(cHub, 0.45), 0.95));
          g.addColorStop(1, hexA(lighten(cOth, 0.3), 0.75));
          ctx.strokeStyle = g;
          const strength = Math.log2(1 + e.w) / Math.log2(1 + st.maxW);
          ctx.lineWidth = 0.7 + strength * 2.4;
          ctx.globalAlpha = linkAlpha * depthAlpha * edgeFade * (0.45 + 0.55 * strength);
          drawCurve(ctx, linkHub, other, core, 0.16);
          ctx.stroke();
          if (focus) {
            const u = ((t / 2400) + (k * 0.137)) % 1;
            const q = curvePoint(linkHub, other, core, 0.16, u);
            ctx.globalAlpha = Math.sin(u * Math.PI) * 0.9 * edgeFade;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(q.x, q.y, 1.1 + strength * 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
          k++;
        }
        ctx.globalAlpha = 1;
      }

      // === BLACK HOLE (back half) ===
      if (phenomenonNode) drawBlackHole(ctx, phenomenonNode, focusIsCore, t, st, "back");

      // === ORBS (far → near) ===
      const orbitable = st.nodes.filter(n => n.type !== "phenomenon");
      const sortedNodes = orbitable.slice().sort((a, b) => b.depth - a.depth);
      const zoomBoost = Math.pow(st.zoom, 0.4);   // orbs grow a little slower than the map

      for (const n of sortedNodes) {
        const isFocus = focus === n;
        const isHover = st.hover === n && st.hover !== selectedNode;
        const isConn = connected.has(n.id);
        const ambHit = ambSet && ambSet.has(n.id);
        const dimmed = dim && !isConn && !isHover;
        const depthAlpha = Math.max(0.4, Math.min(1, 1 - n.depth / 1100));
        const appear = Math.min(1, introP * 1.4);
        let color = TYPE_COLORS[n.type] || "#ffffff";
        if (st.convergence > 0.05) {
          const pulseAmt = st.chatMode === "thinking" ? 0.5 + 0.35 * Math.sin(st.pulse) : 0.4;
          color = blendColors(color, "#bff5ff", quant(st.convergence * pulseAmt, 12));
        }
        const sizeMul = (isFocus ? 1.3 : isHover ? 1.15 : 1) * (1 + (ambHit ? 0.15 * ambAlpha : 0));
        const r = Math.max(2, n.rad * n.scale / st.zoom * zoomBoost * sizeMul);

        if (dimmed) {
          ctx.globalAlpha = 0.2 * depthAlpha * appear;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(n.px, n.py, Math.max(1.4, r * 0.7), 0, Math.PI * 2);
          ctx.fill();
          continue;
        }

        let lx = core.px - n.px, ly = core.py - n.py;
        const ll = Math.hypot(lx, ly) || 1; lx /= ll; ly /= ll;
        const twinkle = 0.9 + 0.1 * Math.sin(t * 0.0014 + n.seed * 40);
        const haloBoost = (isFocus ? 1.8 : isHover ? 1.4 : 1) + (ambHit ? 0.8 * ambAlpha : 0);

        drawBody(ctx, n.type, n.px, n.py, r, color, {
          alpha: depthAlpha * appear, glow: glow * haloBoost, twinkle, lx, ly, t, seed: n.seed
        });

        if (!isFocus && window.RDCProgress && window.RDCProgress.isSeen(n.id)) {
          ctx.globalAlpha = 0.55 * depthAlpha * appear;
          ctx.strokeStyle = "rgba(191,245,255,0.8)";
          ctx.lineWidth = 0.8;
          ctx.setLineDash([1.5, 2.5]);
          ctx.beginPath();
          ctx.arc(n.px, n.py, r + 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (isFocus) drawReticle(ctx, n.px, n.py, r + 7, color, t);
        ctx.globalAlpha = 1;
      }

      // === BLACK HOLE (front half of the disc) ===
      if (phenomenonNode) drawBlackHole(ctx, phenomenonNode, focusIsCore, t, st, "front");

      // === LABELS — only on hover / selection ===
      st.labelHits = [];
      if (focus && st.convergence < 0.3 && !st.intro) {
        drawFocusLabels(ctx, st, focus, connected, sortedNodes, selectedNode, phenomenonNode);
      }

      st.raf = requestAnimationFrame(step);
    };
    st.raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(st.raf);
  }, [data, filters, selectedId, tweaks]);

  // ============== MOUSE HANDLERS ==============
  React.useEffect(() => {
    const cv = canvasRef.current;
    const st = stateRef.current;

    const pickNode = (mx, my, finger) => {
      const hits = st.labelHits || [];
      for (const L of hits) {
        if (mx >= L.x && mx <= L.x + L.w && my >= L.y && my <= L.y + L.h) return L.node;
      }
      // Gana el orbe cuyo borde queda más cerca del cursor: así uno pequeño junto
      // a uno grande se puede pulsar. En pantallas táctiles, más margen.
      const reach = finger ? 16 : 9;
      let best = null, bestD = Infinity;
      for (const n of st.nodes) {
        const vis = n.type === "phenomenon" ? CORE_R * 1.3 * n.scale : n.rad * n.scale / st.zoom * Math.pow(st.zoom, 0.4);
        const dist = Math.hypot(n.px - mx, n.py - my);
        const d = dist < vis ? dist / vis - 1 : dist - vis;      // <0 = dentro del orbe
        if (dist < Math.max(reach, vis + 5) && d < bestD) { best = n; bestD = d; }
      }
      return best;
    };

    const onMove = (e) => {
      const rect = cv.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (st.pending || st.drag || st.rotate || st.panDrag) st.lastInteraction = performance.now();
      if (st.pending) {
        const d = Math.hypot(mx - st.pending.mx, my - st.pending.my);
        if (d >= 6) {
          st.drag = st.pending.node.type === "phenomenon" ? null : st.pending.node;
          if (!st.drag) st.rotate = { mx: st.pending.mx, my: st.pending.my, startRotX: st.rotX, startRotY: st.rotY };
          st.pending = null;
          cv.style.cursor = "grabbing";
        }
      }
      if (st.drag) {
        const target = unprojectScreen(mx - st.pan.x, my - st.pan.y, st.drag.depth, st);
        st.drag.x = target.x; st.drag.y = target.y; st.drag.z = target.z;
      } else if (st.rotate) {
        const dx = mx - st.rotate.mx;
        const dy = my - st.rotate.my;
        st.rotY = st.rotate.startRotY + dx * 0.008;
        st.rotX = clamp(st.rotate.startRotX + dy * 0.008, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
      } else if (st.panDrag) {
        st.pan.x = st.panDrag.startPanX + (mx - st.panDrag.mx);
        st.pan.y = st.panDrag.startPanY + (my - st.panDrag.my);
      } else {
        st.hover = pickNode(mx, my);
        cv.style.cursor = st.hover ? "pointer" : "grab";
      }
    };
    const onDown = (e) => {
      st.lastInteraction = performance.now();
      st.panAnim = null;
      const rect = cv.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const h = pickNode(mx, my);
      if (h) {
        st.pending = { node: h, mx, my };
        cv.style.cursor = "grabbing";
      } else {
        if (e.shiftKey) st.panDrag = { mx, my, startPanX: st.pan.x, startPanY: st.pan.y };
        else st.rotate = { mx, my, startRotX: st.rotX, startRotY: st.rotY };
        cv.style.cursor = "grabbing";
      }
    };
    const onUp = () => {
      if (st.pending) {
        onSelect(st.pending.node.id);
        st.pending = null;
      } else if (st.drag) {
        st.drag = null;
      } else if (st.rotate) {
        const movedRotX = Math.abs(st.rotX - st.rotate.startRotX);
        const movedRotY = Math.abs(st.rotY - st.rotate.startRotY);
        if (movedRotX < 0.005 && movedRotY < 0.005) onSelect(null);
        st.rotate = null;
      } else if (st.panDrag) {
        st.panDrag = null;
      }
      cv.style.cursor = st.hover ? "pointer" : "grab";
    };
    const onLeave = () => {
      st.pending = null; st.drag = null; st.rotate = null; st.panDrag = null; st.hover = null;
      cv.style.cursor = "grab";
    };
    const onWheel = (e) => {
      e.preventDefault();
      st.lastInteraction = performance.now();
      const factor = e.deltaY > 0 ? 0.88 : 1.14;
      st.zoom = clamp(st.zoom * factor, 0.5, 6);
    };

    // ── Táctil: un dedo mueve la galaxia, dos dedos hacen zoom, un toque abre la ficha ──
    let touch = null;
    const at = (t) => { const r = cv.getBoundingClientRect(); return { x: t.clientX - r.left, y: t.clientY - r.top }; };
    const keepInView = () => {
      // la galaxia nunca se pierde: su centro no se aleja más que su propio radio
      const lim = (st.maxR || 200) * st.zoom;
      st.pan.x = clamp(st.pan.x, -lim, lim);
      st.pan.y = clamp(st.pan.y, -lim, lim);
    };
    const beginTouch = (e, moved) => {
      const T = [...e.targetTouches].slice(0, 2).map(at);
      if (!T.length) { touch = null; return; }
      const mid = T.length === 2 ? { x: (T[0].x + T[1].x) / 2, y: (T[0].y + T[1].y) / 2 } : T[0];
      touch = { n: T.length, x: mid.x, y: mid.y, moved,
        dist: T.length === 2 ? Math.max(20, Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y)) : 0,
        panX: st.pan.x, panY: st.pan.y, zoom: st.zoom };
    };
    const onTouchStart = (e) => {
      e.preventDefault();                      // sin zoom de página ni ratón simulado
      st.lastInteraction = performance.now();
      st.panAnim = null; st.hover = null;
      st.touching = true;
      beginTouch(e, e.targetTouches.length > 1 || !!(touch && touch.moved));
    };
    const onTouchMove = (e) => {
      e.preventDefault();
      if (!touch) return;
      st.lastInteraction = performance.now();
      const T = [...e.targetTouches].slice(0, 2).map(at);
      if (T.length !== touch.n) { beginTouch(e, true); return; }
      if (T.length === 2) {
        const mx = (T[0].x + T[1].x) / 2, my = (T[0].y + T[1].y) / 2;
        const d = Math.hypot(T[0].x - T[1].x, T[0].y - T[1].y);
        st.zoom = clamp(touch.zoom * d / touch.dist, 0.5, 6);
        const k = st.zoom / touch.zoom, cx = st.size.w / 2, cy = st.size.h / 2;
        // el punto que hay entre los dedos se queda entre los dedos
        st.pan.x = mx - cx - (touch.x - cx - touch.panX) * k;
        st.pan.y = my - cy - (touch.y - cy - touch.panY) * k;
      } else {
        const dx = T[0].x - touch.x, dy = T[0].y - touch.y;
        if (!touch.moved && Math.hypot(dx, dy) < 9) return;
        touch.moved = true;
        st.pan.x = touch.panX + dx;
        st.pan.y = touch.panY + dy;
      }
      keepInView();
    };
    const onTouchEnd = (e) => {
      e.preventDefault();
      st.lastInteraction = performance.now();
      if (e.targetTouches.length) { beginTouch(e, true); return; }
      const tap = e.type === "touchend" && touch && !touch.moved ? touch : null;
      touch = null; st.touching = false;
      if (tap) { const n = pickNode(tap.x, tap.y, true); onSelect(n ? n.id : null); }
    };
    const noGesture = (e) => e.preventDefault();   // Safari (iPhone)

    cv.addEventListener("touchstart", onTouchStart, { passive: false });
    cv.addEventListener("touchmove", onTouchMove, { passive: false });
    cv.addEventListener("touchend", onTouchEnd, { passive: false });
    cv.addEventListener("touchcancel", onTouchEnd, { passive: false });
    cv.addEventListener("gesturestart", noGesture, { passive: false });
    cv.addEventListener("mousemove", onMove);
    cv.addEventListener("mousedown", onDown);
    window.addEventListener("mouseup", onUp);
    cv.addEventListener("mouseleave", onLeave);
    cv.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      cv.removeEventListener("touchstart", onTouchStart);
      cv.removeEventListener("touchmove", onTouchMove);
      cv.removeEventListener("touchend", onTouchEnd);
      cv.removeEventListener("touchcancel", onTouchEnd);
      cv.removeEventListener("gesturestart", noGesture);
      cv.removeEventListener("mousemove", onMove);
      cv.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      cv.removeEventListener("mouseleave", onLeave);
      cv.removeEventListener("wheel", onWheel);
    };
  }, [onSelect]);

  // ============== EXPOSE API for zoom controls ==============
  React.useEffect(() => {
    const st = stateRef.current;
    window.__rdcGraph = {
      zoomBy: (f) => { st.zoom = clamp(st.zoom * f, 0.4, 6); },
      reset: () => {
        st.zoom = 1.0; st.rotX = defaultTilt(st.size); st.rotY = 0;
        st.panAnim = { from: { x: st.pan.x, y: st.pan.y }, to: { x: 0, y: 0 }, start: null, dur: 600 };
      },
      getZoom: () => st.zoom / 1.0
    };
  }, []);

  return (
    <div ref={containerRef} style={{position:"absolute", inset:0, overflow:"hidden", background:"radial-gradient(ellipse at center, #0a1830 0%, #04080f 80%)"}}>
      <canvas ref={canvasRef} style={{display:"block", touchAction:"none"}} />
      <GalaxyLegend lang={i18n.lang} />
      <div className="graph-hint">
        {i18n.lang === "en"
          ? <>Drag · Rotate &nbsp;·&nbsp; Shift+Drag · Move &nbsp;·&nbsp; Scroll · Zoom &nbsp;·&nbsp; Click · Card</>
          : <>Arrastra · Rotar &nbsp;·&nbsp; Shift+Arrastra · Mover &nbsp;·&nbsp; Scroll · Zoom &nbsp;·&nbsp; Click · Ficha</>}
      </div>
    </div>
  );
}

// ===================================================================
// LEGEND — drawn with the same code as the canvas, so it always matches
// ===================================================================
function GalaxyLegend({ lang }) {
  const [open, setOpen] = React.useState(() => {
    const small = window.innerWidth < 760;
    try { const v = localStorage.getItem("rdc.legend"); return v == null ? !small : v === "1"; } catch (e) { return !small; }
  });
  const toggle = () => {
    setOpen(o => { try { localStorage.setItem("rdc.legend", o ? "0" : "1"); } catch (e) {} return !o; });
  };
  const L = LEGEND_TXT[lang] || LEGEND_TXT.es;
  const order = ["person", "event", "agency", "program", "channel"];
  return (
    <div className={"galaxy-legend" + (open ? " open" : "")}>
      <button className="gl-head" onClick={toggle} aria-expanded={open}>
        <span>{L.title}</span>
        <span className="gl-caret">{open ? "–" : "+"}</span>
      </button>
      {open && (
        <div className="gl-body">
          <div className="gl-types">
            {order.map(type => (
              <div className="gl-type" key={type}>
                <OrbIcon color={TYPE_COLORS[type]} />
                <span>{L.types[type]}</span>
              </div>
            ))}
          </div>
          <div className="gl-sep" />
          <div className="gl-row">
            <OrbScale />
            <span className="gl-note">{L.size}</span>
          </div>
          <div className="gl-row">
            <svg width="34" height="16" viewBox="0 0 34 16"><path d="M2 13 Q17 1 32 13" stroke="#9fdcff" strokeOpacity="0.85" strokeWidth="2.4" fill="none" strokeLinecap="round"/></svg>
            <span className="gl-note">{L.line}</span>
          </div>
          <div className="gl-row">
            <svg width="34" height="16" viewBox="0 0 34 16"><circle cx="17" cy="8" r="3" fill="#7ee0ff"/><circle cx="17" cy="8" r="6.5" stroke="#bff5ff" strokeOpacity="0.8" strokeDasharray="1.5 2.5" fill="none"/></svg>
            <span className="gl-note">{L.seen}</span>
          </div>
          <p className="gl-foot">{L.foot}</p>
        </div>
      )}
    </div>
  );
}

function OrbIcon({ color }) {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const S = 18;
    cv.width = S * dpr; cv.height = S * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBody(ctx, "", S / 2, S / 2, 5, color, { alpha: 1, glow: 0.9, twinkle: 1, lx: -0.6, ly: -0.6, t: 0, seed: 0.3 });
  }, [color]);
  return <canvas ref={ref} style={{ width: 18, height: 18, flex: "0 0 18px" }} />;
}

function OrbScale() {
  const ref = React.useRef(null);
  React.useEffect(() => {
    const cv = ref.current; if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = 34 * dpr; cv.height = 16 * dpr;
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    [[4, 2.2], [13, 3.6], [26, 5.8]].forEach(([x, r]) =>
      drawBody(ctx, "", x, 8, r, TYPE_COLORS.person, { alpha: 1, glow: 0.6, twinkle: 1, lx: -0.6, ly: -0.6 }));
  }, []);
  return <canvas ref={ref} style={{ width: 34, height: 16, flex: "0 0 34px" }} />;
}

// ===================================================================
// LAYOUT — deterministic, driven by importance and connections
// ===================================================================

function edgeWeight(e) {
  const m = /^(\d+)/.exec(e[3] || "");
  return m ? Math.max(1, +m[1]) : 1;
}

function hash01(str, salt) {
  let h = 2166136261 ^ (salt || 0);
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return ((h >>> 0) % 100000) / 100000;
}

// Inclinación inicial: algo más abierta que de perfil para que los nodos del
// fondo no se tapen; en vertical (móvil) hay alto de sobra y se abre más.
function defaultTilt(size) { return size.h > size.w * 1.25 ? 1.08 : 0.82; }
// Distancia de la cámara: crece con la pantalla para no deformar los bordes.
function fovOf(size) { return Math.max(800, Math.min(size.w, size.h) * 1.6); }

function computeGalaxyLayout(nodes, edges, data, size) {
  const minDim = Math.min(size.w, size.h);
  // El disco aprovecha el ancho libre: más sitio por nodo sin cambiar la forma
  const tilt = defaultTilt(size), fov = fovOf(size), half = size.h * 0.48;
  const maxR = Math.min(size.w * 0.47, fov * half / (fov * Math.sin(tilt) + half * Math.cos(tilt)));
  const innerR = maxR * 0.17;             // clear space around the black hole
  const thickness = minDim * 0.018;
  const GAP_PX = minDim < 560 ? 4.6 : 10;   // free space between orbs (px at zoom 1)
  const WIND = 3.4;                       // spiral twist from core to rim (rad)

  const items = nodes.filter(n => n.type !== "phenomenon");
  const N = items.length;
  const idx = {};
  items.forEach((n, i) => { idx[n.id] = i; });

  // --- Importance ("mass"): connections + videos + strength of ties ---
  const deg = new Array(N).fill(0), wdeg = new Array(N).fill(0);
  const links = [];
  edges.forEach(e => {
    const a = idx[e[0]], b = idx[e[1]];
    if (a == null || b == null) return;
    const w = edgeWeight(e);
    deg[a]++; deg[b]++; wdeg[a] += w; wdeg[b] += w;
    links.push([a, b, Math.log2(1 + w)]);
  });
  const mass = items.map((n, i) => deg[i] + 0.5 * (n.videoCount || 0) + 0.15 * Math.sqrt(wdeg[i]));
  const maxMass = Math.max(1, ...mass);
  const imp = mass.map(m => Math.log(1 + m) / Math.log(1 + maxMass));

  const radOf = i => (2.5 + 7.5 * Math.pow(imp[i], 1.15)) * clamp(minDim / 760, 0.55, 1);   // 2.5..10 px; smaller on phones

  // --- Target radius: rank by importance (heaviest near the core). Each node
  //     takes the share of the disc it needs, so no ring is overcrowded. ---
  const order = items.map((n, i) => i).sort((a, b) => imp[b] - imp[a]);
  const target = new Array(N);
  const room = i => Math.pow(radOf(i) + maxR * 0.022, 2);
  const totalRoom = items.reduce((s, n, i) => s + room(i), 0) || 1;
  const in2 = Math.pow(innerR / maxR, 2);
  let used = 0;
  order.forEach(i => {
    const q = (used + room(i) / 2) / totalRoom;
    used += room(i);
    const R = Math.sqrt(in2 + (1 - in2) * q);                     // 0..1 of maxR
    target[i] = clamp(Math.pow((R - innerR / maxR) / (1 - innerR / maxR), 1.12) + 0.05 * (hash01(items[i].id, 2) - 0.5), 0.02, 1);
  });

  // --- Initial angle: the node's sources (blocs), else a hash ---
  const blocAngle = b => ((b - 1) / 18) * Math.PI * 2;
  const X = new Float64Array(N), Y = new Float64Array(N);
  items.forEach((n, i) => {
    let x = 0, y = 0;
    (n.blocs || []).forEach(b => { const w = b === n.canal ? 2 : 1; x += Math.cos(blocAngle(b)) * w; y += Math.sin(blocAngle(b)) * w; });
    let a = (x || y) ? Math.atan2(y, x) : hash01(n.id, 1) * Math.PI * 2;
    a += (hash01(n.id, 3) - 0.5) * 1.2;
    X[i] = Math.cos(a) * target[i];
    Y[i] = Math.sin(a) * target[i];
  });

  // --- Force relaxation in the unit disc: links pull related nodes
  //     together, every pair repels, and each node is held on its ring. ---
  const DX = new Float64Array(N), DY = new Float64Array(N);
  const ITER = 260;
  for (let it = 0; it < ITER; it++) {
    const temp = 0.05 * (1 - it / ITER) + 0.003;
    DX.fill(0); DY.fill(0);
    for (let i = 0; i < N; i++) {
      for (let j = i + 1; j < N; j++) {
        const dx = X[i] - X[j], dy = Y[i] - Y[j];
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.16) continue;
        const f = 0.00035 / (d2 + 0.0006);
        DX[i] += dx * f; DY[i] += dy * f;
        DX[j] -= dx * f; DY[j] -= dy * f;
      }
    }
    for (const [a, b, w] of links) {
      const dx = X[b] - X[a], dy = Y[b] - Y[a];
      const k = 0.05 * w;
      DX[a] += dx * k / Math.sqrt(deg[a] + 1); DY[a] += dy * k / Math.sqrt(deg[a] + 1);
      DX[b] -= dx * k / Math.sqrt(deg[b] + 1); DY[b] -= dy * k / Math.sqrt(deg[b] + 1);
    }
    for (let i = 0; i < N; i++) {
      let dx = DX[i], dy = DY[i];
      const l = Math.hypot(dx, dy);
      if (l > temp) { dx *= temp / l; dy *= temp / l; }
      X[i] += dx; Y[i] += dy;
      const r = Math.hypot(X[i], Y[i]) || 1e-6;
      const nr = r + (target[i] - r) * 0.3;
      X[i] *= nr / r; Y[i] *= nr / r;
    }
  }

  // --- Spiral: two arms with real gaps between them ---
  // Related nodes keep their order around the disc; the crowded side shares its
  // angle with the empty one. Each node then joins its nearest arm: most of them
  // fill a narrow band along it and a few stay loose between the arms.
  const byAngle = items.map((n, i) => i).sort((a, b) => Math.atan2(Y[a], X[a]) - Math.atan2(Y[b], X[b]));
  const even = new Array(N);
  byAngle.forEach((i, k) => { even[i] = -Math.PI + ((k + 0.5) / N) * Math.PI * 2; });
  const byId = {};
  const placed = [];
  items.forEach((n, i) => {
    const frac = clamp(Math.hypot(X[i], Y[i]), 0, 1);
    let a = Math.atan2(Y[i], X[i]);
    a += (even[i] - a) * 0.85;
    const arm = Math.abs(a) < Math.PI / 2 ? 0 : Math.PI;
    const u = clamp((arm ? (a > 0 ? a - Math.PI : a + Math.PI) : a) / (Math.PI / 2), -1, 1);   // -1..1 across the arm
    const R = innerR + (maxR - innerR) * frac;
    const half = maxR * (0.13 + 0.06 * frac);                                   // half width of the arm
    const across = half * (0.8 * u + 1.7 * Math.pow(u, 5)) * (1 + 1.6 * Math.max(0, 1 - frac / 0.22));   // soft edge; round bulge
    const loose = hash01(n.id, 5) < 0.24;                                                        // disc stars between the arms
    const spread = loose ? u * Math.PI / 2 * 0.95 : clamp(across / Math.max(R, innerR * 1.4), -1.3, 1.3);
    const ang = arm + WIND * frac + spread;
    const rec = {
      hx: Math.cos(ang) * R,
      hz: Math.sin(ang) * R,
      hy: (hash01(n.id, 4) - 0.5) * thickness * (frac < 0.25 ? 2.2 : 0.8),
      frac,
      imp: imp[i],
      rad: radOf(i),
      seed: hash01(n.id, 1)
    };
    rec.ox = rec.hx; rec.oz = rec.hz;
    byId[n.id] = rec;
    placed.push(rec);
  });
  nodes.filter(n => n.type === "phenomenon").forEach(n => {
    byId[n.id] = { hx: 0, hy: 0, hz: 0, frac: 0, imp: 1, rad: CORE_R, seed: hash01(n.id, 1) };
  });

  // --- Overlap relaxation in the disc plane: every orb gets its own free
  //     space so it can be clicked, while a soft pull keeps it on its arm. ---
  const outer = maxR * 1.05;
  const flat = 0.5 + 0.5 / Math.sin(tilt);                // the tilted disc looks shorter on screen
  const gap = GAP_PX * flat;
  const own = placed.map(p => gap * (0.75 + 0.5 * p.seed));       // uneven spacing, no lattice
  const RELAX = 280, HOLD = 160;
  for (let it = 0; it < RELAX; it++) {
    for (let i = 0; i < placed.length; i++) {
      const a = placed[i];
      for (let j = i + 1; j < placed.length; j++) {
        const b = placed[j];
        const dx = b.hx - a.hx, dz = b.hz - a.hz;
        const minD = (a.rad + b.rad) * 1.3 * flat + (own[i] + own[j]) / 2;
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        const d = Math.sqrt(d2) || 0.01;
        const push = (minD - d) * 0.45;
        const ux = dx / d, uz = dz / d;
        a.hx -= ux * push; a.hz -= uz * push;
        b.hx += ux * push; b.hz += uz * push;
      }
    }
    for (const p of placed) {
      if (it < HOLD) { p.hx += (p.ox - p.hx) * 0.03; p.hz += (p.oz - p.hz) * 0.03; }
      const R = Math.hypot(p.hx, p.hz) || 1;
      if (R < innerR) { p.hx *= innerR / R; p.hz *= innerR / R; }
      if (R > outer) { p.hx *= outer / R; p.hz *= outer / R; }
    }
  }
  placed.forEach(p => { p.frac = clamp((Math.hypot(p.hx, p.hz) - innerR) / (maxR - innerR), 0, 1); });

  return { byId, maxR, innerR, donutR: innerR * 0.9, WIND, minDim };
}

// Background dust + nebulae: purely decorative. They trace two spiral arms so
// the galaxy shape reads clearly, but every grain is much smaller than the
// smallest node and has no halo, so it never looks like data.
function buildDust(nodes, layout) {
  const dust = [], neb = [];
  let seed = 12345;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const { maxR, innerR, WIND, minDim } = layout;
  const ARM = (R) => WIND * (R - innerR) / (maxR - innerR);      // same twist as the nodes
  // Arm dust: concentrated along two spiral arms
  for (let i = 0; i < 2200; i++) {
    const f = Math.pow(rnd(), 0.7);
    const R = innerR * 0.8 + (maxR * 1.1 - innerR * 0.8) * f;
    const arm = rnd() < 0.5 ? 0 : Math.PI;
    const a = arm + ARM(R) + gauss() * maxR * 0.1 / Math.max(R, innerR);
    const bright = rnd();
    dust.push({ x: Math.cos(a) * R, y: gauss() * minDim * 0.006 * (1 - f * 0.5), z: Math.sin(a) * R,
      s: 0.8 + bright * 0.9, a: 0.16 + bright * 0.34 * (1 - f * 0.35),
      c: bright > 0.93 ? "#ffffff" : (rnd() < 0.18 ? "#f3e6d2" : "#bfdaf5") });
  }
  // Diffuse disc between the arms
  for (let i = 0; i < 1500; i++) {
    const f = Math.pow(rnd(), 0.8);
    const R = innerR * 0.6 + (maxR * 1.05 - innerR * 0.6) * f;
    const a = rnd() * Math.PI * 2;
    dust.push({ x: Math.cos(a) * R, y: gauss() * minDim * 0.008, z: Math.sin(a) * R,
      s: 0.6 + rnd() * 0.6, a: 0.07 + rnd() * 0.1, c: "#bcd8f2" });
  }
  // Warm bulge
  for (let i = 0; i < 260; i++) {
    const R = Math.abs(gauss()) * innerR * 1.5 + innerR * 0.6;
    const a = rnd() * Math.PI * 2;
    dust.push({ x: Math.cos(a) * R, y: gauss() * minDim * 0.012, z: Math.sin(a) * R,
      s: 0.7 + rnd() * 0.7, a: 0.14 + rnd() * 0.26, c: "#f4e9d6" });
  }
  // Nebulae: large, very faint glows strung along the arms
  const NEB_COL = ["#7ee0ff", "#9fb8ff", "#b48cff", "#7ee0ff", "#ff9ec4"];
  for (let i = 0; i < 70; i++) {
    const f = 0.15 + 0.85 * rnd();
    const R = innerR + (maxR - innerR) * f;
    const arm = i % 2 ? 0 : Math.PI;
    const a = arm + ARM(R) + gauss() * 0.1;
    neb.push({ x: Math.cos(a) * R, z: Math.sin(a) * R, r: minDim * (0.045 + 0.06 * rnd()),
      a: 0.14 + 0.12 * rnd(), c: NEB_COL[i % NEB_COL.length] });
  }
  dust.neb = neb;
  return dust;
}

// ===================================================================
// DRAWING
// ===================================================================

const CORE_R = 6.5;   // event horizon radius (px at zoom 1)

function drawGalaxyBody(ctx, st, introP) {
  const minDim = Math.min(st.size.w, st.size.h);
  const fade = (1 - st.convergence) * Math.min(1, introP * 1.2);
  const center = projectPoint(0, 0, 0, st);
  const tilt = Math.max(0.12, Math.abs(Math.sin(st.rotX)));

  ctx.save();
  ctx.translate(center.px, center.py);
  ctx.scale(1, tilt);
  const R = (st.maxR || minDim * 0.46) * center.scale * 1.05;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
  g.addColorStop(0, `rgba(210,236,255,${0.11 * fade})`);
  g.addColorStop(0.25, `rgba(126,200,255,${0.055 * fade})`);
  g.addColorStop(0.7, `rgba(90,140,220,${0.022 * fade})`);
  g.addColorStop(1, "rgba(60,100,180,0)");
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  const bR = minDim * 0.13 * center.scale;
  const b = ctx.createRadialGradient(center.px, center.py, 0, center.px, center.py, bR);
  b.addColorStop(0, `rgba(255,244,224,${0.12 * fade})`);
  b.addColorStop(0.4, `rgba(190,225,255,${0.045 * fade})`);
  b.addColorStop(1, "rgba(126,224,255,0)");
  ctx.fillStyle = b;
  ctx.beginPath(); ctx.arc(center.px, center.py, bR, 0, Math.PI * 2); ctx.fill();

  if (fade > 0.01 && st.dust && st.dust.neb) {
    for (const nb of st.dust.neb) {
      const p = projectPoint(nb.x, 0, nb.z, st);
      const R = nb.r * p.scale;
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = nb.a * fade;
      ctx.drawImage(haloSprite(nb.c), p.px - R, p.py - R * tilt, R * 2, R * 2 * tilt);
      ctx.globalAlpha = prev;
    }
  }
  if (fade > 0.01 && st.dust) {
    let lastC = null;
    for (const d of st.dust) {
      const p = projectPoint(d.x, d.y, d.z, st);
      const da = Math.max(0.3, Math.min(1, 1 - p.depth / 1100));
      ctx.globalAlpha = d.a * da * fade;
      if (d.c !== lastC) { ctx.fillStyle = d.c; lastC = d.c; }
      const s = d.s * Math.min(1.6, p.scale);          // dust stays tiny at any zoom
      ctx.fillRect(p.px - s / 2, p.py - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }
}

// Halo sprite cache (radial gradient per colour)
const HALO_CACHE = {};
function haloSprite(color) {
  if (HALO_CACHE[color]) return HALO_CACHE[color];
  const S = 128;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, hexA(color, 0.5));
  gr.addColorStop(0.25, hexA(color, 0.2));
  gr.addColorStop(0.6, hexA(color, 0.05));
  gr.addColorStop(1, hexA(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, S, S);
  HALO_CACHE[color] = c;
  return c;
}
function drawHalo(ctx, x, y, R, color, a) {
  if (R < 1 || a <= 0.005) return;
  const prev = ctx.globalAlpha;
  ctx.globalAlpha = prev * Math.min(1, a);
  ctx.drawImage(haloSprite(color), x - R, y - R, R * 2, R * 2);
  ctx.globalAlpha = prev;
}

// ENERGY ORB — a pre-rendered 3D sphere (shading, fresnel rim, specular)
// turned so its lit side faces the galactic core, plus two plasma glows
// circling inside it. All sprites are cached per colour: cheap to draw.
const ORB_CACHE = {}, PLASMA_CACHE = {};
const ORB_LIGHT = Math.atan2(-0.42, -0.36);     // light direction baked into the sprite
function orbSprite(color) {
  if (ORB_CACHE[color]) return ORB_CACHE[color];
  const S = 96, c = S / 2, R = S / 2 - 1;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const lx = c - 0.36 * R, ly = c - 0.42 * R;
  g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.clip();
  // Body shading
  const body = g.createRadialGradient(lx, ly, R * 0.04, c, c, R);
  body.addColorStop(0, lighten(color, 0.8));
  body.addColorStop(0.28, lighten(color, 0.35));
  body.addColorStop(0.62, color);
  body.addColorStop(0.9, darken(color, 0.5));
  body.addColorStop(1, darken(color, 0.72));
  g.fillStyle = body; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "lighter";
  // Inner energy core (the orb glows from within)
  const core = g.createRadialGradient(c, c, 0, c, c, R * 0.62);
  core.addColorStop(0, hexA(lighten(color, 0.7), 0.32));
  core.addColorStop(1, hexA(color, 0));
  g.fillStyle = core; g.fillRect(0, 0, S, S);
  // Fresnel rim, stronger on the shadow side (back-lit energy shell)
  const rim = g.createRadialGradient(c + 0.12 * R, c + 0.14 * R, R * 0.62, c, c, R);
  rim.addColorStop(0, hexA(color, 0));
  rim.addColorStop(0.75, hexA(lighten(color, 0.45), 0.22));
  rim.addColorStop(1, hexA(lighten(color, 0.7), 0.7));
  g.fillStyle = rim; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "source-over";
  // Soft specular highlight
  const sp = g.createRadialGradient(lx, ly, 0, lx, ly, R * 0.32);
  sp.addColorStop(0, "rgba(255,255,255,0.8)");
  sp.addColorStop(0.45, "rgba(255,255,255,0.22)");
  sp.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sp; g.fillRect(0, 0, S, S);
  ORB_CACHE[color] = cv;
  return cv;
}
function plasmaSprite(color) {
  if (PLASMA_CACHE[color]) return PLASMA_CACHE[color];
  const S = 32;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, hexA(lighten(color, 0.9), 0.9));
  gr.addColorStop(0.4, hexA(lighten(color, 0.55), 0.35));
  gr.addColorStop(1, hexA(color, 0));
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  PLASMA_CACHE[color] = cv;
  return cv;
}

// `o`: { alpha, glow, twinkle, lx, ly, t, seed }
function drawBody(ctx, type, x, y, r, color, o) {
  const A = o.alpha;
  ctx.globalAlpha = A;
  drawHalo(ctx, x, y, r * 3.0, color, 0.55 * o.glow * o.twinkle);
  const rot = Math.atan2(o.ly, o.lx) - ORB_LIGHT;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = A;
  ctx.drawImage(orbSprite(color), -r, -r, r * 2, r * 2);
  // Plasma currents circling inside the orb (only where they can be seen)
  if (r >= 3.2 && o.t != null) {
    const pl = plasmaSprite(color);
    ctx.globalCompositeOperation = "lighter";
    for (let k = 0; k < 2; k++) {
      const ph = o.t * 0.0008 * (k ? -0.75 : 1) + (o.seed || 0) * 6.283 + k * 2.4;
      const front = 0.5 + 0.5 * Math.sin(ph);              // nearer side of its orbit = brighter
      const px = Math.cos(ph) * r * 0.3;
      const py = Math.sin(ph) * r * 0.3 * 0.42 + (k ? 0.12 : -0.12) * r;
      const ps = r * (0.32 + 0.14 * front);
      ctx.globalAlpha = A * (0.25 + 0.45 * front);
      ctx.drawImage(pl, px - ps, py - ps, ps * 2, ps * 2);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawReticle(ctx, x, y, R, color, t) {
  const rot = t * 0.0004;
  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const a = rot + i * Math.PI / 2;
    ctx.beginPath(); ctx.arc(x, y, R, a - 0.42, a + 0.42); ctx.stroke();
  }
  ctx.strokeStyle = hexA(color, 0.7);
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = -rot * 0.6 + i * Math.PI / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (R + 3), y + Math.sin(a) * (R + 3));
    ctx.lineTo(x + Math.cos(a) * (R + 8), y + Math.sin(a) * (R + 8));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// The phenomenon is tied to everything: when it is selected, gravity waves
// ripple out through the disc and light flows in from every body.
function drawCoreBond(ctx, st, core, t, fade) {
  const tilt = Math.max(0.12, Math.abs(Math.sin(st.rotX)));
  const maxR = (st.maxR || 300) * core.scale * 1.05;
  const inner = (st.innerR || 40) * core.scale;
  // Gravity waves (rings in the galaxy plane)
  ctx.save();
  ctx.translate(core.px, core.py);
  ctx.scale(1, tilt);
  for (let k = 0; k < 3; k++) {
    const ph = ((t / 4200) + k / 3) % 1;
    const R = inner + (maxR - inner) * ph;
    ctx.globalAlpha = 0.32 * (1 - ph) * fade;
    ctx.strokeStyle = "#bff5ff";
    ctx.lineWidth = 1.4 / tilt * (1 - ph * 0.5);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  // Inflow: a faint thread and a travelling spark from every node to the core
  for (const n of st.nodes) {
    if (n.type === "phenomenon") continue;
    const g = ctx.createLinearGradient(n.px, n.py, core.px, core.py);
    const c = TYPE_COLORS[n.type] || "#ffffff";
    g.addColorStop(0, hexA(lighten(c, 0.3), 0.5));
    g.addColorStop(1, "rgba(191,245,255,0)");
    ctx.globalAlpha = (0.12 + 0.25 * n.imp) * fade;
    ctx.strokeStyle = g;
    ctx.lineWidth = 0.6 + n.imp * 0.8;
    ctx.beginPath(); ctx.moveTo(n.px, n.py); ctx.lineTo(core.px, core.py); ctx.stroke();
    const u = ((t / 3200) + n.seed) % 1;
    const sx = n.px + (core.px - n.px) * u, sy = n.py + (core.py - n.py) * u;
    ctx.globalAlpha = Math.sin(u * Math.PI) * (0.35 + 0.5 * n.imp) * fade;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(sx, sy, 0.8 + n.imp * 0.8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// Quadratic arc bent slightly toward the galactic core (gravity)
function curveCtrl(a, b, core, bend) {
  const mx = (a.px + b.px) / 2, my = (a.py + b.py) / 2;
  return { x: mx + (core.px - mx) * bend, y: my + (core.py - my) * bend };
}
function drawCurve(ctx, a, b, core, bend) {
  const c = curveCtrl(a, b, core, bend);
  ctx.beginPath();
  ctx.moveTo(a.px, a.py);
  ctx.quadraticCurveTo(c.x, c.y, b.px, b.py);
}
function curvePoint(a, b, core, bend, u) {
  const c = curveCtrl(a, b, core, bend);
  const v = 1 - u;
  return { x: v * v * a.px + 2 * v * u * c.x + u * u * b.px, y: v * v * a.py + 2 * v * u * c.y + u * u * b.py };
}

// ===================================================================
// LABELS (hover / selection only)
// ===================================================================

function shortName(s, max) {
  return s.length > max ? s.slice(0, max - 1).trimEnd() + "…" : s;
}

function typeSingular(st, type) {
  const t = st.t;
  const k = "panel.type." + type;
  const v = t ? t(k) : k;
  return v === k ? (TYPE_LABEL_ES[type] || type) : v;
}

// The focused body gets a small card; its connections get name pills.
function drawFocusLabels(ctx, st, focus, connected, sortedNodes, selectedNode, phen) {
  const labels = [];
  const zb = Math.pow(st.zoom, 0.4);
  const rOf = n => n.type === "phenomenon" ? CORE_R * 2.4 * n.scale : Math.max(2.2, n.rad * n.scale / st.zoom * zb);
  const isCore = focus.type === "phenomenon";
  const all = sortedNodes.concat(isCore ? [focus] : []);
  const cands = all.filter(n => connected.has(n.id)).sort((a, b) => {
    if (a === focus) return -1;
    if (b === focus) return 1;
    return (b.imp || 0) - (a.imp || 0);
  }).slice(0, isCore ? 14 : 18);

  ctx.textBaseline = "top";
  const fR = rOf(focus) + 12;
  const reserved = [{ box: { x: focus.px - fR, y: focus.py - fR, w: fR * 2, h: fR * 2 } }];
  if (phen && !isCore) {
    const pr = CORE_R * 2.2 * phen.scale;
    reserved.push({ box: { x: phen.px - pr, y: phen.py - pr * 0.7, w: pr * 2, h: pr * 1.4 } });
  }
  for (const n of cands) {
    const isF = n === focus;
    const r = rOf(n);
    const name = shortName(window.nodeDisplayName ? window.nodeDisplayName(n) : n.name, isF ? 48 : 30);
    let sub = "";
    if (isF) {
      const parts = [typeSingular(st, n.type)];
      if (isCore) {
        parts.push((st.nodes.length - 1) + (st.lang === "en" ? " bodies in orbit" : " nodos en órbita"));
      } else {
        if (n.deg) parts.push(n.deg + (st.lang === "en" ? " connections" : " conexiones"));
        if (n.videoCount) parts.push(n.videoCount + (st.lang === "en" ? " videos" : " vídeos"));
      }
      sub = parts.join(" · ");
    }
    ctx.font = `${isF ? 600 : 500} ${isF ? 14 : 11}px ui-sans-serif, system-ui, sans-serif`;
    let w = ctx.measureText(name).width;
    if (sub) { ctx.font = "500 10px ui-monospace, 'JetBrains Mono', monospace"; w = Math.max(w, ctx.measureText(sub).width); }
    const h = isF ? 34 : 15;
    const offs = isF ? [
      { dx: r + 16, dy: -h / 2, al: "left" },
      { dx: -(r + 16), dy: -h / 2, al: "right" },
      { dx: 0, dy: r + 16, al: "center" },
      { dx: 0, dy: -(r + 16 + h), al: "center" }
    ] : [
      { dx: r + 7, dy: -h / 2, al: "left" },
      { dx: -(r + 7), dy: -h / 2, al: "right" },
      { dx: 0, dy: r + 6, al: "center" },
      { dx: 0, dy: -(r + 6 + h), al: "center" }
    ];
    const blocked = box => labels.some(L => rectOverlap(L.box, box)) || (!isF && reserved.some(L => rectOverlap(L.box, box)));
    let placed = null;
    for (const o of offs) {
      const box = labelBox(n.px + o.dx, n.py + o.dy, w, h, o.al);
      if (!blocked(box)) { placed = { box, o }; break; }
    }
    if (!placed) {
      let dy = r + 10;
      for (let i = 0; i < 10 && !placed; i++) {
        const box = labelBox(n.px, n.py + dy, w, h, "center");
        if (!blocked(box)) placed = { box, o: { al: "center" } };
        dy += h + 3;
      }
    }
    if (!placed) continue;
    labels.push({ ...placed, n, name, sub, isF, w, h });
  }

  for (const L of labels) {
    const { box, n, isF } = L;
    const isHov = st.hover === n && st.hover !== selectedNode;
    const color = n.type === "phenomenon" ? "#bff5ff" : (TYPE_COLORS[n.type] || "#ffffff");
    const padX = isF ? 9 : 6, padY = isF ? 6 : 3;
    const bx = box.x - padX, by = box.y - padY, bw = L.w + padX * 2, bh = L.h + padY * 2;
    ctx.globalAlpha = 1;
    ctx.fillStyle = isF ? "rgba(6,13,24,0.94)" : isHov ? "rgba(6,13,24,0.92)" : "rgba(6,13,24,0.74)";
    roundRect(ctx, bx, by, bw, bh, isF ? 6 : bh / 2);
    ctx.fill();
    ctx.strokeStyle = isF ? hexA(color, 0.85) : isHov ? hexA(color, 0.7) : "rgba(126,224,255,0.16)";
    ctx.lineWidth = isF ? 1 : 0.7;
    roundRect(ctx, bx, by, bw, bh, isF ? 6 : bh / 2);
    ctx.stroke();
    if (!isF) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(bx + 1, by + bh / 2, 1.6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = "left";
    ctx.fillStyle = isF || isHov ? "#ffffff" : "rgba(226,242,255,0.82)";
    ctx.font = `${isF ? 600 : 500} ${isF ? 14 : 11}px ui-sans-serif, system-ui, sans-serif`;
    ctx.fillText(L.name, box.x, box.y + (isF ? 0 : 1));
    if (L.sub) {
      ctx.font = "500 10px ui-monospace, 'JetBrains Mono', monospace";
      ctx.fillStyle = hexA(lighten(color, 0.3), 0.9);
      ctx.fillText(L.sub, box.x, box.y + 19);
    }
    st.labelHits.push({ x: bx, y: by, w: bw, h: bh, node: n });
  }
  ctx.globalAlpha = 1;
}

// ===================================================================
// BLACK HOLE — event horizon, tilted accretion disc in the galaxy plane,
// lensed glow and photon ring. Two passes so the disc wraps the horizon.
// ===================================================================
function drawBlackHole(ctx, n, isFocus, t, st, pass) {
  const s = n.scale;
  const r = CORE_R * s * (isFocus ? 1.12 : 1);
  const px = n.px, py = n.py;
  const pz = projectPoint(0, 0, 40, st), mz = projectPoint(0, 0, -40, st);
  const far = pz.depth > mz.depth ? pz : mz;
  const tilt = clamp(Math.abs(Math.sin(st.rotX)), 0.06, 1);
  const farUp = far.py < py;
  const R0 = r * 1.45, R1 = r * 3.2;
  const fade = 1 - st.convergence * 0.6;
  const spin = t * 0.00035;

  const disc = (front) => {
    ctx.save();
    ctx.beginPath();
    const big = R1 * 3;
    const up = front ? !farUp : farUp;
    ctx.rect(px - big, up ? py - big : py, big * 2, big);
    ctx.clip();
    ctx.translate(px, py);
    ctx.scale(1, tilt);
    const g = ctx.createRadialGradient(0, 0, R0 * 0.95, 0, 0, R1);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.04, `rgba(255,250,240,${0.9 * fade})`);
    g.addColorStop(0.22, `rgba(200,238,255,${0.5 * fade})`);
    g.addColorStop(0.6, `rgba(126,200,255,${0.13 * fade})`);
    g.addColorStop(1, "rgba(126,224,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, R1, 0, Math.PI * 2);
    ctx.arc(0, 0, R0, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    const dg = ctx.createLinearGradient(-R1 * 0.7, 0, R1 * 0.4, 0);
    dg.addColorStop(0, `rgba(255,252,245,${0.3 * fade})`);
    dg.addColorStop(1, "rgba(255,252,245,0)");
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(0, 0, R1 * 0.62, 0, Math.PI * 2);
    ctx.arc(0, 0, R0, 0, Math.PI * 2, true);
    ctx.fill("evenodd");
    ctx.lineWidth = Math.max(0.5, 0.6 * s);
    for (let i = 0; i < 6; i++) {
      const rr = R0 + (R1 - R0) * (0.12 + i * 0.11);
      const a0 = spin * (1.6 - i * 0.15) + i * 2.1;
      ctx.strokeStyle = `rgba(220,245,255,${(0.26 - i * 0.03) * fade})`;
      ctx.beginPath(); ctx.arc(0, 0, rr, a0, a0 + 1.1 + (i % 3) * 0.5); ctx.stroke();
    }
    ctx.restore();
  };

  if (pass === "back") {
    drawHalo(ctx, px, py, r * 7, "#7ee0ff", isFocus ? 0.75 : 0.45);
    disc(false);
    ctx.save();
    ctx.translate(px, py);
    const lg = ctx.createRadialGradient(0, 0, r, 0, 0, r * 1.75);
    lg.addColorStop(0, `rgba(255,250,240,${0.7 * fade})`);
    lg.addColorStop(0.35, `rgba(190,235,255,${0.28 * fade})`);
    lg.addColorStop(1, "rgba(126,224,255,0)");
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.75, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = "#000000";
    ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = isFocus ? "rgba(255,255,255,0.95)" : "rgba(232,250,255,0.85)";
    ctx.lineWidth = Math.max(0.7, 1.0 * s);
    ctx.beginPath(); ctx.arc(px, py, r * 1.03, 0, Math.PI * 2); ctx.stroke();
  } else {
    disc(true);
    if (isFocus) drawReticle(ctx, px, py, r * 3.6, "#7ee0ff", t);
  }
}

// ===================================================================
// PROJECTION + HELPERS
// ===================================================================

function projectPoint(x, y, z, st) {
  const gr = st.galaxyRot || 0;
  const cosG = Math.cos(gr), sinG = Math.sin(gr);
  const gx = x * cosG + z * sinG;
  const gz = -x * sinG + z * cosG;
  const cosY = Math.cos(st.rotY), sinY = Math.sin(st.rotY);
  const cosX = Math.cos(st.rotX), sinX = Math.sin(st.rotX);
  const x1 = gx * cosY + gz * sinY;
  const z1 = -gx * sinY + gz * cosY;
  const y1 = y;
  const y2 = y1 * cosX - z1 * sinX;
  const z2 = y1 * sinX + z1 * cosX;
  const fov = fovOf(st.size);
  const depth = fov + z2;
  const scale = (fov / depth) * st.zoom;
  return {
    px: st.size.w / 2 + x1 * scale + st.pan.x,
    py: st.size.h / 2 + y2 * scale + st.pan.y,
    scale,
    depth: z2
  };
}

function unprojectScreen(screenX, screenY, depth, st) {
  const fov = fovOf(st.size);
  const persp = fov / (fov + depth);
  const scale = persp * st.zoom;
  const x1 = (screenX - st.size.w / 2) / scale;
  const y2 = (screenY - st.size.h / 2) / scale;
  const z2 = depth;
  const cosX = Math.cos(st.rotX), sinX = Math.sin(st.rotX);
  const y1 = y2 * cosX + z2 * sinX;
  const z1 = -y2 * sinX + z2 * cosX;
  const cosY = Math.cos(st.rotY), sinY = Math.sin(st.rotY);
  const gx = x1 * cosY - z1 * sinY;
  const gz = x1 * sinY + z1 * cosY;
  const gr = st.galaxyRot || 0;
  const cosG = Math.cos(gr), sinG = Math.sin(gr);
  const x = gx * cosG - gz * sinG;
  const z = gx * sinG + gz * cosG;
  return { x, y: y1, z };
}

// Kept for compatibility (other code may call it)
function nodeRadius(n) {
  if (n.type === "phenomenon") return CORE_R;
  return n.rad || 4;
}

function quant(v, steps) { return Math.round(v * steps) / steps; }

function hexA(hex, a) {
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

const _lightCache = {};
function lighten(hex, amount) {
  const k = hex + amount;
  if (_lightCache[k]) return _lightCache[k];
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const nr = Math.round(r + (255 - r) * amount);
  const ng = Math.round(g + (255 - g) * amount);
  const nb = Math.round(b + (255 - b) * amount);
  return (_lightCache[k] = "#" + [nr, ng, nb].map(v => v.toString(16).padStart(2, "0")).join(""));
}

const _darkCache = {};
function darken(hex, amount) {
  const k = hex + amount;
  if (_darkCache[k]) return _darkCache[k];
  const h = hex.replace("#", "");
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  const nr = Math.round(r * (1 - amount));
  const ng = Math.round(g * (1 - amount));
  const nb = Math.round(b * (1 - amount));
  return (_darkCache[k] = "#" + [nr, ng, nb].map(v => v.toString(16).padStart(2, "0")).join(""));
}

function blendColors(a, b, t) {
  t = Math.max(0, Math.min(1, t));
  const pa = parseHex(a), pb = parseHex(b);
  const r = Math.round(pa.r + (pb.r - pa.r) * t);
  const g = Math.round(pa.g + (pb.g - pa.g) * t);
  const bl = Math.round(pa.b + (pb.b - pa.b) * t);
  return "#" + [r, g, bl].map(v => v.toString(16).padStart(2, "0")).join("");
}
function parseHex(hex) {
  const h = hex.replace("#", "");
  return { r: parseInt(h.substring(0, 2), 16), g: parseInt(h.substring(2, 4), 16), b: parseInt(h.substring(4, 6), 16) };
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function easeOutCubic(p) { return 1 - Math.pow(1 - p, 3); }
function easeInOutCubic(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }

function labelBox(cx, cy, w, h, anchor) {
  let x = cx;
  if (anchor === "center") x = cx - w / 2;
  else if (anchor === "right") x = cx - w;
  return { x, y: cy, w, h };
}

function rectOverlap(a, b) {
  return !(a.x + a.w + 6 < b.x || b.x + b.w + 6 < a.x || a.y + a.h + 4 < b.y || b.y + b.h + 4 < a.y);
}

function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

window.NetworkGraph = NetworkGraph;
window.TYPE_COLORS = TYPE_COLORS;
window.TYPE_LABEL_ES = TYPE_LABEL_ES;
