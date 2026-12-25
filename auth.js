// REDESCUBRIENDO — Sesión de usuario y sincronización del progreso
// Habla con la API en /api/* (functions/api/[[path]].js). Si la API no está
// disponible (p. ej. web servida como estática), todo sigue funcionando en local.
//
// Expone window.RDCAuth y el hook window.useAuth().

(function () {
  var EVT = "rdcAuth";
  var s = {
    status: "loading", // loading | anon | user | offline
    user: null,
    config: null,
    syncing: false,
    lastSync: null
  };

  var tick = 0;
  function emit() { tick++; window.dispatchEvent(new CustomEvent(EVT, { detail: tick })); }
  function set(patch) { Object.assign(s, patch); emit(); }

  async function api(path, opts) {
    opts = opts || {};
    var res = await fetch("/api" + path, {
      method: opts.method || "GET",
      credentials: "same-origin",
      // opts.form (FormData) para subir archivos; opts.body para JSON
      headers: opts.body && !opts.form ? { "Content-Type": "application/json" } : undefined,
      body: opts.form || (opts.body ? JSON.stringify(opts.body) : undefined)
    });
    var data = null;
    try { data = await res.json(); } catch (e) {}
    if (!res.ok) {
      var e = new Error((data && data.error) || ("http_" + res.status));
      e.status = res.status;
      throw e;
    }
    return data;
  }

  // ── Sincronización del progreso ──────────────────────────────────────
  var syncTimer = null;
  var syncing = false;

  function toBody(ops) {
    return {
      mark: ops.filter(function (o) { return o.op === "mark"; }).map(function (o) { return { kind: o.kind, id: o.id, at: o.at }; }),
      unmark: ops.filter(function (o) { return o.op === "unmark"; }).map(function (o) { return { kind: o.kind, id: o.id }; })
    };
  }

  async function sync(full) {
    if (s.status !== "user" || syncing) return;
    syncing = true;
    set({ syncing: true });
    var P = window.RDCProgress;
    var ops = full ? P.fullSnapshotOps() : P.takePending();
    if (full) P.takePending();
    try {
      var server = await api("/progress", { method: "POST", body: toBody(ops) });
      P.applyServer(server);
      set({ lastSync: Date.now() });
    } catch (e) {
      P.restorePending(ops);
      if (e.status === 401) set({ status: "anon", user: null });
    } finally {
      syncing = false;
      set({ syncing: false });
      if (P.hasPending() && s.status === "user") scheduleSync();
    }
  }
  function scheduleSync() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () { sync(false); }, 1500);
  }
  window.addEventListener("rdcProgress", function (e) {
    if (e.detail && e.detail.local && s.status === "user") scheduleSync();
  });
  // Enviar lo pendiente si el usuario cierra la pestaña
  window.addEventListener("pagehide", function () {
    if (s.status !== "user" || !window.RDCProgress.hasPending()) return;
    var ops = window.RDCProgress.takePending();
    try {
      fetch("/api/progress", {
        method: "POST", credentials: "same-origin", keepalive: true,
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(toBody(ops))
      });
    } catch (e) { window.RDCProgress.restorePending(ops); }
  });

  // ── Cuentas usadas en este navegador ─────────────────────────────────
  // Solo email y nombre, para volver a entrar sin escribirlos. No dan acceso:
  // siempre hay que confirmar con Google o con el enlace del correo.
  var ACCOUNTS_KEY = "rdc.accounts.v1";
  var OWNER_KEY = "rdc.progress.owner"; // de qué cuenta es el progreso local
  function recentAccounts() {
    try {
      var l = JSON.parse(localStorage.getItem(ACCOUNTS_KEY));
      return Array.isArray(l) ? l.filter(function (a) { return a && a.email; }) : [];
    } catch (e) { return []; }
  }
  function saveAccounts(l) {
    try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(l.slice(0, 4))); } catch (e) {}
  }
  function withoutAccount(email) {
    return recentAccounts().filter(function (a) { return a.email !== email; });
  }

  async function onSignedIn(user) {
    // Si el progreso de este navegador es de otra cuenta, no mezclarlo con esta
    try {
      var owner = localStorage.getItem(OWNER_KEY);
      if (owner && owner !== user.email) window.RDCProgress.clearLocal();
      localStorage.setItem(OWNER_KEY, user.email);
    } catch (e) {}
    saveAccounts([{ email: user.email, name: user.name || null }].concat(withoutAccount(user.email)));
    set({ status: "user", user: user });
    await sync(true);
  }

  // ── Arranque ─────────────────────────────────────────────────────────
  async function init() {
    try {
      var results = await Promise.all([api("/config"), api("/me")]);
      s.config = results[0];
      if (results[1].user) await onSignedIn(results[1].user);
      else set({ status: "anon" });
    } catch (e) {
      set({ status: "offline" }); // sin API: solo progreso local
    }
  }

  // ── Turnstile (anti-bots), se carga solo si hay site key ─────────────
  var turnstileLoading = null;
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!turnstileLoading) {
      turnstileLoading = new Promise(function (resolve, reject) {
        var sc = document.createElement("script");
        sc.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        sc.async = true;
        sc.onload = function () { resolve(window.turnstile); };
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    return turnstileLoading;
  }

  // ── Google Identity Services ─────────────────────────────────────────
  var gisLoading = null;
  function loadGoogle() {
    if (window.google && window.google.accounts) return Promise.resolve(window.google);
    if (!gisLoading) {
      gisLoading = new Promise(function (resolve, reject) {
        var sc = document.createElement("script");
        sc.src = "https://accounts.google.com/gsi/client";
        sc.async = true;
        sc.onload = function () { resolve(window.google); };
        sc.onerror = reject;
        document.head.appendChild(sc);
      });
    }
    return gisLoading;
  }

  window.RDCAuth = {
    get: function () { return s; },
    api: api,
    loadTurnstile: loadTurnstile,
    loadGoogle: loadGoogle,
    requestEmailLink: function (email, turnstileToken, lang) {
      return api("/auth/email", { method: "POST", body: { email: email, turnstile: turnstileToken, lang: lang } });
    },
    signInWithGoogle: async function (credential) {
      var d = await api("/auth/google", { method: "POST", body: { credential: credential } });
      await onSignedIn(d.user);
      return d.user;
    },
    recentAccounts: recentAccounts,
    forgetAccount: function (email) { saveAccounts(withoutAccount(email)); emit(); },
    // Devuelve false si el servidor no pudo cerrarla (la sesión sigue abierta)
    signOut: async function () {
      clearTimeout(syncTimer);
      if (window.RDCProgress.hasPending()) await sync(false);
      try { await api("/auth/logout", { method: "POST" }); } catch (e) { return false; }
      window.RDCProgress.clearLocal();
      try { localStorage.removeItem(OWNER_KEY); } catch (e) {}
      set({ status: "anon", user: null, lastSync: null });
      return true;
    },
    refresh: init,
    // Tras confirmar la mayoría de edad (solo se pide para notas de voz)
    confirmAdult: async function () {
      var d = await api("/me/adult", { method: "POST", body: { adult: true } });
      set({ user: d.user });
      return d.user;
    }
  };

  window.useAuth = function useAuth() {
    var pair = React.useState(tick);
    var setV = pair[1];
    React.useEffect(function () {
      function h(e) { setV(e.detail); }
      window.addEventListener(EVT, h);
      setV(tick); // por si hubo cambios entre el render y la suscripción
      return function () { window.removeEventListener(EVT, h); };
    }, []);
    return s;
  };

  init();
})();
