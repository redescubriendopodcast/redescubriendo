// REDESCUBRIENDO — Fase 4: feed de transmisiones (con likes) y mapa de señales.
// El feed solo se ve con sesión iniciada; el mapa es abierto (puntos agregados y aproximados).

const FEED_CATS = ["sighting", "experience", "question", "theory", "message", "ai", "abduction", "consciousness", "declassification", "legacy", "paranormal", "remote_viewing", "download", "other"];
const fmtDur = (ms) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
function flagOf(cc) {
  if (!cc || cc.length !== 2 || cc === "XX" || cc === "T1") return "";
  return String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

// Un único <audio> compartido: solo suena una nota a la vez
function useSharedPlayer() {
  const ref = React.useRef(null);
  const [st, setSt] = React.useState({ id: null, playing: false, t: 0, d: 0 });
  React.useEffect(() => {
    const a = new Audio();
    a.preload = "none";
    ref.current = a;
    const up = () => setSt((s) => ({ ...s, playing: !a.paused, t: a.currentTime, d: isFinite(a.duration) ? a.duration : s.d }));
    const end = () => setSt((s) => ({ ...s, playing: false, t: 0 }));
    ["timeupdate", "play", "pause", "loadedmetadata"].forEach((e) => a.addEventListener(e, up));
    a.addEventListener("ended", end);
    return () => { a.pause(); a.src = ""; };
  }, []);
  const toggle = (id, durMs) => {
    const a = ref.current;
    if (st.id === id) { a.paused ? a.play().catch(() => {}) : a.pause(); return; }
    a.src = `/api/voice/${id}/audio`;
    setSt({ id, playing: true, t: 0, d: durMs / 1000 });
    a.play().catch(() => setSt((s) => ({ ...s, playing: false })));
  };
  const seek = (id, frac) => { const a = ref.current; if (st.id === id && st.d) a.currentTime = frac * st.d; };
  return { st, toggle, seek };
}

// ── Feed ─────────────────────────────────────────────────────────────────
function VoiceFeed() {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const user = auth.status === "user" ? auth.user : null;
  const enabled = auth.config && auth.config.voiceEnabled;
  const [sort, setSort] = React.useState("top");
  const [cat, setCat] = React.useState(null);
  const [notes, setNotes] = React.useState(null);
  const [next, setNext] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const player = useSharedPlayer();
  const FEED_VISIBLE = 6;
  const scrollRef = React.useRef(null);
  const [maxH, setMaxH] = React.useState(null);
  const [atEnd, setAtEnd] = React.useState(true);
  React.useLayoutEffect(() => {
    const box = scrollRef.current;
    if (!box) return;
    const measure = () => {
      const cards = box.querySelectorAll(".feed-card");
      if (cards.length <= FEED_VISIBLE) { setMaxH(null); setAtEnd(true); return; }
      const last = cards[FEED_VISIBLE - 1];
      // borde inferior de la 6.ª tarjeta (y de su fila) + margen para la insignia #1
      let bottom = 0;
      cards.forEach((c, i) => { if (i < FEED_VISIBLE || c.offsetTop === last.offsetTop) bottom = Math.max(bottom, c.offsetTop + c.offsetHeight); });
      setMaxH(bottom + 2);
      setAtEnd(box.scrollTop + box.clientHeight >= box.scrollHeight - 4);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(box);
    return () => ro.disconnect();
  }, [notes]);
  // Al cambiar orden o categoría, volver arriba
  React.useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [sort, cat]);
  const onScroll = (e) => {
    const b = e.currentTarget;
    const end = b.scrollTop + b.clientHeight >= b.scrollHeight - 4;
    setAtEnd(end);
    if (b.scrollTop + b.clientHeight >= b.scrollHeight - 120 && next != null && !loading) load(next);
  };

  const load = React.useCallback(async (offset = 0) => {
    setLoading(true);
    try {
      const q = `/voice/feed?sort=${sort}${cat ? "&cat=" + cat : ""}&offset=${offset}`;
      const d = await window.RDCAuth.api(q);
      setNotes((prev) => (offset ? [...(prev || []), ...d.notes] : d.notes));
      setNext(d.next);
    } catch (e) { if (!offset) setNotes([]); }
    setLoading(false);
  }, [sort, cat]);
  React.useEffect(() => { if (user && enabled) load(0); else setNotes(null); }, [user && user.email, enabled, load]);

  if (auth.status === "offline" || (auth.status !== "loading" && !enabled)) return null;

  const like = async (n) => {
    if (n.mine) return;
    const want = !n.liked;
    setNotes((ns) => ns.map((x) => (x.id === n.id ? { ...x, liked: want, likes: x.likes + (want ? 1 : -1) } : x)));
    try {
      const d = await window.RDCAuth.api(`/voice/${n.id}/like`, { method: "POST", body: { like: want } });
      setNotes((ns) => ns.map((x) => (x.id === n.id ? { ...x, liked: d.liked, likes: d.likes } : x)));
    } catch (e) {
      setNotes((ns) => ns.map((x) => (x.id === n.id ? { ...x, liked: n.liked, likes: n.likes } : x)));
    }
  };
  const fmt = (ts) => new Date(ts).toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "short", year: "numeric" });

  return (
    <section className="my-section feed-section">
      <div className="about-eyebrow">{t("feed.eyebrow")}</div>
      <div className="feed-head">
        <div>
          <h3>{t("feed.title")}</h3>
          <p>{t("feed.body")}</p>
        </div>
        {user &&
          <div className="feed-sort" role="tablist">
            {["top", "new"].map((k) =>
              <button key={k} role="tab" aria-selected={sort === k} className={sort === k ? "on" : ""} onClick={() => setSort(k)}>
                {t("feed.sort." + k)}
              </button>)}
          </div>}
      </div>

      {!user ? (
        <div className="sugg-locked">
          <span>{t("feed.loginFirst")}</span>
          <button className="acc-primary" onClick={() => window.openLogin()}>{t("acc.signIn")} <span className="arrow">→</span></button>
        </div>
      ) : (
        <>
          <div className="sugg-kinds feed-cats">
            <button className={"sugg-kind" + (!cat ? " on" : "")} onClick={() => setCat(null)}>{t("feed.all")}</button>
            {FEED_CATS.map((c) =>
              <button key={c} className={"sugg-kind" + (cat === c ? " on" : "")} onClick={() => setCat(c)}>{t("voice.cat." + c)}</button>)}
          </div>

          {notes && notes.length === 0 && !loading && <p className="my-muted feed-empty">{t("feed.empty")}</p>}
          <div className={"feed-scroll" + (maxH ? " has-more" : "") + (atEnd ? " at-end" : "")}>
          <div className="feed-scroll-inner" ref={scrollRef} onScroll={onScroll} style={maxH ? { maxHeight: maxH } : undefined}>
          <ul className="feed-list">
            {(notes || []).map((n, i) => {
              const active = player.st.id === n.id;
              const frac = active && player.st.d ? Math.min(1, player.st.t / player.st.d) : 0;
              return (
                <li key={n.id} className={"feed-card" + (active && player.st.playing ? " playing" : "")}>
                  {sort === "top" && !cat && i < 3 && n.likes > 0 && <span className="feed-rank">#{i + 1}</span>}
                  <button className="feed-play" onClick={() => player.toggle(n.id, n.duration_ms)}
                    aria-label={active && player.st.playing ? t("feed.pause") : t("feed.play")}>
                    {active && player.st.playing ? <i className="pause"></i> : <i className="tri"></i>}
                  </button>
                  <div className="feed-main">
                    <div className="feed-top">
                      <b>{n.alias || t("voice.anon")}</b>
                      {(n.place || n.country) && <span className="feed-place">{flagOf(n.country)} {n.place || n.country}</span>}
                      <span className="sugg-mine-kind">{t("voice.cat." + n.category)}</span>
                    </div>
                    <div className="feed-track" onClick={(e) => {
                      const r = e.currentTarget.getBoundingClientRect();
                      if (!active) player.toggle(n.id, n.duration_ms); else player.seek(n.id, (e.clientX - r.left) / r.width);
                    }}>
                      <i style={{ width: `${frac * 100}%` }}></i>
                    </div>
                    <div className="feed-meta">
                      <span>{active && player.st.t ? fmtDur(player.st.t * 1000) + " / " : ""}{fmtDur(n.duration_ms)}</span>
                      <span>{fmt(n.created_at)}</span>
                      {n.mine && <span className="feed-mine">{t("feed.yours")}</span>}
                    </div>
                  </div>
                  <button className={"feed-like" + (n.liked ? " on" : "") + (n.mine ? " mine" : "")} onClick={() => like(n)}
                    disabled={n.mine} title={n.mine ? t("feed.ownLike") : n.liked ? t("feed.unlike") : t("feed.like")}
                    aria-pressed={n.liked}>
                    <span className="heart">{n.liked ? "♥" : "♡"}</span>
                    <span>{n.likes}</span>
                  </button>
                </li>);
            })}
          </ul>
          {next != null &&
            <button className="my-link feed-more" disabled={loading} onClick={() => load(next)}>
              {loading ? "…" : t("feed.more")} <span className="arrow">↓</span>
            </button>}
          </div>
          {maxH && notes && <div className="feed-count">{t("feed.scrollHint").replace("{n}", notes.length - FEED_VISIBLE + (next != null ? "+" : ""))}</div>}
          </div>
        </>
      )}
    </section>
  );
}

// ── Mapa de señales ──────────────────────────────────────────────────────
function SignalMap() {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const enabled = auth.config && auth.config.voiceEnabled;
  const [range, setRange] = React.useState("30d");
  const [data, setData] = React.useState(null);
  const [tip, setTip] = React.useState(null);
  const canvasRef = React.useRef(null);
  const wrapRef = React.useRef(null);
  const geo = React.useRef(null);
  const M = window.RDC_LANDMASK;

  React.useEffect(() => {
    if (!enabled) return;
    let alive = true;
    fetch("/api/voice/map?range=" + range).then((r) => r.json()).then((d) => { if (alive) setData(d); }).catch(() => { if (alive) setData({ points: [], total: 0, countries: 0 }); });
    return () => { alive = false; };
  }, [range, enabled]);

  // Rejilla de tierra decodificada una sola vez
  const land = React.useMemo(() => {
    if (!M) return [];
    const out = [];
    M.rows.forEach((hex, r) => {
      for (let i = 0; i < hex.length; i++) {
        const v = parseInt(hex[i], 16);
        for (let b = 0; b < 4; b++) if (v & (8 >> b)) { const c = i * 4 + b; if (c < M.cols) out.push([c, r]); }
      }
    });
    return out;
  }, []);

  // Señales encajadas en la rejilla (estética de matriz)
  const signals = React.useMemo(() => {
    if (!data || !M) return [];
    const cells = new Map();
    for (const p of data.points) {
      const c = Math.max(0, Math.min(M.cols - 1, Math.floor((p.lon - M.lon0) / M.step)));
      const r = Math.max(0, Math.min(M.rows.length - 1, Math.round((M.lat0 - p.lat) / M.step)));
      const k = c + ":" + r;
      const cur = cells.get(k) || { c, r, n: 0, places: [], last: 0 };
      cur.n += p.n;
      cur.last = Math.max(cur.last, p.last || 0);
      const label = [p.place, p.country].filter(Boolean).join(", ");
      if (label && !cur.places.includes(label)) cur.places.push(label);
      cells.set(k, cur);
    }
    return [...cells.values()];
  }, [data]);

  React.useEffect(() => {
    const cv = canvasRef.current;
    if (!cv || !M) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const maxN = Math.max(1, ...signals.map((s) => s.n));
    let raf, start = performance.now();
    const draw = (now) => {
      const dpr = window.devicePixelRatio || 1;
      const w = cv.clientWidth, h = cv.clientHeight;
      if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
      const g = cv.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const cw = w / M.cols, ch = h / M.rows.length;
      const rad = Math.max(0.8, Math.min(cw, ch) * 0.28);
      geo.current = { cw, ch };
      g.fillStyle = "rgba(126,224,255,0.20)";
      for (const [c, r] of land) { g.beginPath(); g.arc((c + 0.5) * cw, (r + 0.5) * ch, rad, 0, 6.283); g.fill(); }
      const tt = (now - start) / 1000;
      for (const s of signals) {
        const x = (s.c + 0.5) * cw, y = (s.r + 0.5) * ch;
        const k = Math.sqrt(s.n / maxN);
        const core = rad * (1.6 + 1.6 * k);
        if (!reduce) {
          const ph = ((tt + (s.c * 7 + s.r * 13) % 10 / 10 * 2.4) % 2.4) / 2.4;
          g.beginPath(); g.arc(x, y, core + ph * (10 + 14 * k), 0, 6.283);
          g.strokeStyle = `rgba(126,224,255,${0.55 * (1 - ph)})`; g.lineWidth = 1; g.stroke();
        }
        const grd = g.createRadialGradient(x, y, 0, x, y, core * 3.2);
        grd.addColorStop(0, "rgba(126,224,255,0.55)"); grd.addColorStop(1, "rgba(126,224,255,0)");
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, core * 3.2, 0, 6.283); g.fill();
        g.fillStyle = "#bff5ff"; g.beginPath(); g.arc(x, y, core, 0, 6.283); g.fill();
      }
      if (!reduce && signals.length) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); };
    window.addEventListener("resize", onResize);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", onResize); };
  }, [signals, land]);

  if (!enabled || !M) return null;

  const onMove = (e) => {
    const cv = canvasRef.current, gm = geo.current;
    if (!cv || !gm || !signals.length) return;
    const r = cv.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    let best = null, bd = 1e9;
    for (const s of signals) {
      const d = Math.hypot((s.c + 0.5) * gm.cw - mx, (s.r + 0.5) * gm.ch - my);
      if (d < bd) { bd = d; best = s; }
    }
    setTip(best && bd < 18 ? { s: best, x: (best.c + 0.5) * gm.cw, y: (best.r + 0.5) * gm.ch } : null);
  };
  const num = (n) => (n || 0).toLocaleString(lang === "en" ? "en-GB" : "es-ES");

  return (
    <section className="my-section map-section">
      <div className="about-eyebrow">{t("map.eyebrow")}</div>
      <div className="map-head">
        <div>
          <h3>{t("map.title")}</h3>
          <p>{t("map.body")}</p>
        </div>
        <div className="map-stats">
          <div><b>{data ? num(data.total) : "—"}</b><span>{t("map.signals")}</span></div>
          <div><b>{data ? num(data.countries) : "—"}</b><span>{t("map.countries")}</span></div>
        </div>
      </div>
      <div className="map-frame" ref={wrapRef}>
        <div className="feed-sort map-range" role="tablist">
          {["30d", "all"].map((k) =>
            <button key={k} role="tab" aria-selected={range === k} className={range === k ? "on" : ""} onClick={() => setRange(k)}>
              {t("map.range." + k)}
            </button>)}
        </div>
        <canvas ref={canvasRef} className="map-canvas" style={{ aspectRatio: `${M.cols} / ${M.rows.length}` }}
          onMouseMove={onMove} onMouseLeave={() => setTip(null)}
          role="img" aria-label={t("map.aria").replace("{n}", data ? data.total : 0)}></canvas>
        {tip &&
          <div className="map-tip" style={{ left: tip.x, top: tip.y }}>
            <b>{tip.s.n} {tip.s.n === 1 ? t("map.signal") : t("map.signals")}</b>
            {tip.s.places.slice(0, 3).map((p) => <span key={p}>{p}</span>)}
          </div>}
        {data && data.total === 0 && <div className="map-empty">{range === "30d" ? t("map.empty30") : t("map.empty")}</div>}
        <div className="map-legend"><i></i>{t("map.legend")}</div>
      </div>
    </section>
  );
}

window.VoiceFeed = VoiceFeed;
window.SignalMap = SignalMap;
