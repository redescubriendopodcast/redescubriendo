// REDESCUBRIENDO — Progreso del usuario ("Mis Redescubrimientos")
// Se guarda siempre en el navegador (localStorage). Si el usuario inicia sesión,
// auth.js sincroniza con su cuenta usando la cola de cambios pendientes.
//
// Expone window.RDCProgress (API sin React, usable desde el canvas de graph.jsx)
// y window.useProgress() (hook React que re-renderiza al cambiar el progreso).

(function () {
  var KEY = "rdc.progress.v1";
  var PENDING_KEY = "rdc.progress.pending.v1";
  var EVT = "rdcProgress";

  function empty() { return { v: 1, nodes: {}, timelines: {} }; }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return empty();
      var s = JSON.parse(raw);
      if (!s || typeof s !== "object") return empty();
      s.nodes = s.nodes || {};
      s.timelines = s.timelines || {};
      return s;
    } catch (e) {
      return empty();
    }
  }
  function loadPending() {
    try { return JSON.parse(localStorage.getItem(PENDING_KEY)) || []; } catch (e) { return []; }
  }

  var state = load();
  var pending = loadPending(); // [{op:"mark"|"unmark", kind:"node"|"timeline", id, at}]
  var version = 0;

  function save(opts) {
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    } catch (e) {}
    window.dispatchEvent(new CustomEvent(EVT, { detail: { version: version, local: !(opts && opts.fromServer) } }));
  }

  function bucket(kind) { return kind === "timeline" ? state.timelines : state.nodes; }

  function queue(op, kind, id, at) {
    // Un cambio posterior sobre el mismo elemento sustituye al anterior
    pending = pending.filter(function (p) { return !(p.kind === kind && p.id === String(id)); });
    pending.push({ op: op, kind: kind, id: String(id), at: at || Date.now() });
  }

  // Otra pestaña del navegador con la web abierta: mantener sincronizado
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY && e.key !== PENDING_KEY) return;
    state = load();
    pending = loadPending();
    version++;
    window.dispatchEvent(new CustomEvent(EVT, { detail: { version: version, local: false } }));
  });

  window.RDCProgress = {
    isSeen: function (id) { return !!state.nodes[id]; },
    seenAt: function (id) { return state.nodes[id] || null; },
    markNode: function (id) {
      if (!id || state.nodes[id]) return;
      var t = Date.now();
      state.nodes[id] = t;
      queue("mark", "node", id, t);
      save();
    },
    unmarkNode: function (id) {
      if (!state.nodes[id]) return;
      delete state.nodes[id];
      queue("unmark", "node", id);
      save();
    },
    toggleNode: function (id) {
      if (state.nodes[id]) this.unmarkNode(id); else this.markNode(id);
    },
    markTimeline: function (idx) {
      if (state.timelines[idx]) return;
      var t = Date.now();
      state.timelines[idx] = t;
      queue("mark", "timeline", idx, t);
      save();
    },
    timelineSeen: function (idx) { return !!state.timelines[idx]; },
    seenNodeIds: function () { return Object.keys(state.nodes); },
    seenCount: function () { return Object.keys(state.nodes).length; },
    // [{id, at}] ordenado del más reciente al más antiguo
    history: function () {
      return Object.keys(state.nodes)
        .map(function (id) { return { id: id, at: state.nodes[id] }; })
        .sort(function (a, b) { return b.at - a.at; });
    },
    reset: function () {
      // Con sesión iniciada, borrar también en la cuenta
      Object.keys(state.nodes).forEach(function (id) { queue("unmark", "node", id); });
      Object.keys(state.timelines).forEach(function (id) { queue("unmark", "timeline", id); });
      state = empty();
      save();
    },

    // ── Sincronización (la usa auth.js) ──────────────────────────────
    // Todo lo local como "marcar" (primera sincronización tras iniciar sesión)
    fullSnapshotOps: function () {
      var ops = [];
      Object.keys(state.nodes).forEach(function (id) { ops.push({ op: "mark", kind: "node", id: id, at: state.nodes[id] }); });
      Object.keys(state.timelines).forEach(function (id) { ops.push({ op: "mark", kind: "timeline", id: id, at: state.timelines[id] }); });
      pending.forEach(function (p) { if (p.op === "unmark") ops.push(p); });
      return ops;
    },
    hasPending: function () { return pending.length > 0; },
    takePending: function () {
      var out = pending;
      pending = [];
      try { localStorage.setItem(PENDING_KEY, "[]"); } catch (e) {}
      return out;
    },
    restorePending: function (ops) {
      // Si falla el envío, devolverlos a la cola (sin pisar cambios más nuevos)
      var keys = {};
      pending.forEach(function (p) { keys[p.kind + ":" + p.id] = true; });
      pending = ops.filter(function (p) { return !keys[p.kind + ":" + p.id]; }).concat(pending);
      try { localStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch (e) {}
    },
    // Estado que devuelve el servidor + cambios locales aún no enviados
    applyServer: function (server) {
      state = { v: 1, nodes: Object.assign({}, server.nodes || {}), timelines: Object.assign({}, server.timelines || {}) };
      pending.forEach(function (p) {
        var b = bucket(p.kind);
        if (p.op === "mark") b[p.id] = p.at; else delete b[p.id];
      });
      save({ fromServer: true });
    },
    // Al cerrar sesión: el progreso queda en la cuenta, no en este navegador
    clearLocal: function () {
      state = empty();
      pending = [];
      save({ fromServer: true });
    },
    version: function () { return version; }
  };

  // Hook React: re-renderiza el componente con cada cambio de progreso
  window.useProgress = function useProgress() {
    var pair = React.useState(version);
    var setV = pair[1];
    React.useEffect(function () {
      function h(e) { setV(e.detail.version); }
      window.addEventListener(EVT, h);
      setV(version); // por si hubo cambios entre el render y la suscripción
      return function () { window.removeEventListener(EVT, h); };
    }, []);
    return window.RDCProgress;
  };
})();
