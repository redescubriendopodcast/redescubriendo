// REDESCUBRIENDO — Cuenta (login email / Google), sugerencias y moderación
// Componentes usados dentro de la pestaña "Mis Redescubrimientos" (my.jsx).

const SUGG_KINDS = ["person", "event", "program", "agency", "document", "connection", "other"];

function errText(t, code) {
  const key = "acc.err." + code;
  const v = t(key);
  return v === key ? t("acc.err.generic") : v;
}

// ── Abrir la ventana de inicio de sesión desde cualquier sitio ──────────
function openLogin() { window.dispatchEvent(new CustomEvent("rdcOpenLogin")); }
window.openLogin = openLogin;

// ── Cerrar un desplegable: clic fuera, Escape o toque dentro de un iframe ─
// (los toques en un iframe no llegan a la página, pero sí le quitan el foco)
function useDismiss(open, ref, setOpen) {
  React.useEffect(() => {
    if (!open) return;
    const out = (e) => { if (!ref.current || !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      const b = ref.current && ref.current.querySelector("button");
      if (b) b.focus();
    };
    const blur = () => setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", key);
    // Solo en móvil: en ordenador los menús se cierran como siempre
    if (window.innerWidth <= 820 || window.matchMedia("(pointer: coarse)").matches) window.addEventListener("blur", blur);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", key);
      window.removeEventListener("blur", blur);
    };
  }, [open]);
}
window.useDismiss = useDismiss;

// ── Botón de la barra superior: con sesión, abre el menú de la cuenta ───
function AuthButton({ onOpenMy }) {
  const { t } = window.useT();
  const auth = window.useAuth();
  const [open, setOpen] = React.useState(false);
  const [state, setState] = React.useState("idle"); // idle | busy | error
  const ref = React.useRef(null);

  useDismiss(open, ref, setOpen);
  React.useEffect(() => { if (open) setState("idle"); }, [open]);
  React.useEffect(() => { setOpen(false); }, [auth.status]);

  // Cambiar de cuenta = cerrar esta y elegir otra en la ventana de inicio de sesión
  const leave = async (thenLogin) => {
    setState("busy");
    const ok = await window.RDCAuth.signOut();
    if (!ok) { setState("error"); return; }
    if (thenLogin) openLogin();
  };

  if (auth.status === "loading" || auth.status === "offline") return null;
  if (auth.status === "user") {
    const u = auth.user;
    const initial = (u.name || u.email || "?").slice(0, 1).toUpperCase();
    return (
      <div className="auth-menu" ref={ref}>
        <button className={"auth-btn auth-btn-user" + (open ? " open" : "")} title={u.email}
          aria-label={t("acc.myAccount")} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <span className="auth-avatar">{initial}</span>
          <span className="auth-btn-label">{t("acc.myAccount")}</span>
          <span className="auth-caret" aria-hidden="true">▾</span>
        </button>
        {open &&
          <div className="auth-menu-list" role="menu">
            <div className="auth-menu-head">
              <span className="auth-avatar">{initial}</span>
              <span className="acc-who">
                <b>{u.name || u.email}</b>
                {u.name && <small>{u.email}</small>}
              </span>
            </div>
            <button role="menuitem" onClick={() => { setOpen(false); onOpenMy(); }}><i aria-hidden="true">✦</i>{t("tabs.my")}</button>
            <button role="menuitem" disabled={state === "busy"} onClick={() => leave(true)}><i aria-hidden="true">⇄</i>{t("acc.switch")}</button>
            <button role="menuitem" disabled={state === "busy"} onClick={() => leave(false)}><i aria-hidden="true">→</i>{t("acc.signOut")}</button>
            {state === "error" && <div className="acc-error" role="alert">{t("acc.err.signout_failed")}</div>}
          </div>}
      </div>
    );
  }
  return (
    <button className="auth-btn" onClick={openLogin}>
      <span className="auth-btn-i">◎</span>
      <span className="auth-btn-label">{t("acc.signIn")}</span>
    </button>
  );
}

// ── Tarjeta de cuenta (pestaña Mis Redescubrimientos) ───────────────────
function AccountCard({ loginNotice, onDismissNotice }) {
  const { t } = window.useT();
  const auth = window.useAuth();
  const [outFailed, setOutFailed] = React.useState(false);

  if (auth.status === "loading") return <div className="acc-card acc-loading">{t("acc.loading")}</div>;
  if (auth.status === "offline") return null;

  if (auth.status === "user") {
    const u = auth.user;
    return (
      <div className="acc-card acc-in">
        <div className="acc-avatar">{(u.name || u.email || "?").slice(0, 1).toUpperCase()}</div>
        <div className="acc-in-body">
          <div className="acc-in-name">{u.name || u.email}</div>
          <div className="acc-in-meta">
            {u.name && <span>{u.email}</span>}
            <span className={"acc-sync" + (auth.syncing ? " busy" : "")}>
              {auth.syncing ? t("acc.syncing") : t("acc.synced")}
            </span>
            {u.admin && <span className="acc-admin-pill">{t("acc.admin")}</span>}
          </div>
        </div>
        <button className="acc-out" onClick={async () => setOutFailed(!(await window.RDCAuth.signOut()))}>{t("acc.signOut")}</button>
        {outFailed && <div className="acc-notice err" onClick={() => setOutFailed(false)}>{t("acc.err.signout_failed")}</div>}
        {loginNotice === "ok" &&
          <div className="acc-notice ok" onClick={onDismissNotice}>{t("acc.notice.ok")}</div>}
      </div>
    );
  }

  return (
    <div className="acc-card acc-anon">
      <div className="acc-anon-body">
        <h3>{t("acc.login.title")}</h3>
        <p>{t("acc.login.body")}</p>
      </div>
      <button className="acc-primary" onClick={openLogin}>
        {t("acc.signIn")} <span className="arrow">→</span>
      </button>
      {(loginNotice === "expired" || loginNotice === "invalid") &&
        <div className="acc-notice err" onClick={() => { onDismissNotice && onDismissNotice(); openLogin(); }}>{t("acc.notice.expired")}</div>}
    </div>
  );
}

// ── Ventana "Iniciar sesión": Google o email ─────────────────────────────
function LoginModal() {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const cfg = auth.config || {};
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [state, setState] = React.useState({ phase: "idle" }); // idle | sending | sent | error
  const [tsToken, setTsToken] = React.useState(null);
  const gRef = React.useRef(null);
  const tsRef = React.useRef(null);
  const tsWidget = React.useRef(null);
  const emailRef = React.useRef(null);

  React.useEffect(() => {
    const h = () => { setOpen(true); setState({ phase: "idle" }); };
    window.addEventListener("rdcOpenLogin", h);
    return () => window.removeEventListener("rdcOpenLogin", h);
  }, []);

  // Al entrar, cerrar la ventana
  React.useEffect(() => { if (auth.status === "user") setOpen(false); }, [auth.status]);

  // Escape cierra
  React.useEffect(() => {
    if (!open) return;
    const k = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);

  // Botón oficial de Google
  React.useEffect(() => {
    if (!open || !cfg.googleClientId || !gRef.current) return;
    let cancelled = false;
    window.RDCAuth.loadGoogle().then((google) => {
      if (cancelled || !gRef.current) return;
      google.accounts.id.initialize({
        client_id: cfg.googleClientId,
        callback: async (resp) => {
          setState({ phase: "sending" });
          try { await window.RDCAuth.signInWithGoogle(resp.credential); }
          catch (e) { setState({ phase: "error", code: e.message }); }
        },
        ux_mode: "popup"
      });
      gRef.current.innerHTML = "";
      google.accounts.id.renderButton(gRef.current, {
        theme: "filled_black", size: "large", shape: "pill", text: "continue_with",
        locale: lang, width: Math.min(336, gRef.current.clientWidth || 336)
      });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [open, cfg.googleClientId, lang]);

  // Turnstile (anti-bots) para el email
  React.useEffect(() => {
    if (!open || !cfg.turnstileSiteKey || !tsRef.current) return;
    let cancelled = false;
    window.RDCAuth.loadTurnstile().then((ts) => {
      if (cancelled || !tsRef.current) return;
      tsWidget.current = ts.render(tsRef.current, {
        sitekey: cfg.turnstileSiteKey, theme: "dark", size: "flexible",
        callback: (tok) => setTsToken(tok),
        "expired-callback": () => setTsToken(null)
      });
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (window.turnstile && tsWidget.current != null) { try { window.turnstile.remove(tsWidget.current); } catch (e) {} }
      tsWidget.current = null;
      setTsToken(null);
    };
  }, [open, cfg.turnstileSiteKey]);

  if (!open) return null;

  const recent = cfg.emailEnabled ? window.RDCAuth.recentAccounts() : [];
  // Cuenta reciente: enviarle el enlace directamente (o rellenar el email si falta el anti-bots)
  const pickRecent = (addr) => {
    setEmail(addr);
    if (cfg.turnstileSiteKey && !tsToken) { emailRef.current && emailRef.current.focus(); return; }
    sendLink(addr);
  };
  const submit = (e) => { e.preventDefault(); sendLink(email); };
  const sendLink = async (addr) => {
    setState({ phase: "sending" });
    try {
      const d = await window.RDCAuth.requestEmailLink(addr, tsToken, lang);
      setState({ phase: "sent", devLink: d.devLink || null });
    } catch (err) {
      setState({ phase: "error", code: err.message });
      if (window.turnstile && tsWidget.current != null) { window.turnstile.reset(tsWidget.current); setTsToken(null); }
    }
  };

  return (
    <div className="login-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="login-modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <button className="login-close" onClick={() => setOpen(false)} aria-label={t("panel.close")}>×</button>
        <img src="assets/logo.png" alt="" className="login-logo" />
        <h2 id="login-title">{t("acc.modal.title")}</h2>
        <p className="login-sub">{t("acc.modal.sub")}</p>

        {state.phase === "sent" ? (
          <div className="acc-sent">
            <b>{t("acc.sent.title")}</b>
            <span>{t("acc.sent.body").replace("{email}", email)}</span>
            {state.devLink && <a className="acc-devlink" href={state.devLink}>[DEV] {t("acc.sent.devLink")}</a>}
            <button className="acc-link" onClick={() => setState({ phase: "idle" })}>{t("acc.sent.again")}</button>
          </div>
        ) : (
          <div className="login-methods">
            {/* Cuentas usadas antes en este navegador */}
            {recent.length > 0 &&
              <div className="login-recent">
                <span className="login-recent-h">{t("acc.recent.title")}</span>
                <ul>
                  {recent.map((a) =>
                    <li key={a.email}>
                      <button type="button" className="login-recent-pick" disabled={state.phase === "sending"} onClick={() => pickRecent(a.email)}>
                        <span className="auth-avatar">{(a.name || a.email).slice(0, 1).toUpperCase()}</span>
                        <span className="acc-who"><b>{a.name || a.email}</b>{a.name && <small>{a.email}</small>}</span>
                      </button>
                      <button type="button" className="login-recent-x" onClick={() => window.RDCAuth.forgetAccount(a.email)}
                        title={t("acc.recent.forget")} aria-label={t("acc.recent.forget") + ": " + a.email}>×</button>
                    </li>
                  )}
                </ul>
                <span className="login-hint">{t("acc.recent.hint")}</span>
                <div className="acc-or"><span>{t("acc.recent.other")}</span></div>
              </div>}

            {/* Opción 1 · Google */}
            {cfg.googleClientId
              ? <div ref={gRef} className="login-google"></div>
              : cfg.devMode &&
                <div className="login-google-pending" title={t("acc.google.pendingNote")}>
                  <span className="g-logo">G</span> {t("acc.google.continue")}
                  <small>{t("acc.google.pendingNote")}</small>
                </div>}

            {(cfg.googleClientId || cfg.devMode) && cfg.emailEnabled &&
              <div className="acc-or"><span>{t("acc.or")}</span></div>}

            {/* Opción 2 · Email con enlace (sin contraseña) */}
            {cfg.emailEnabled &&
              <form className="login-email" onSubmit={submit}>
                <label htmlFor="login-email-input">{t("acc.email.label")}</label>
                <input id="login-email-input" ref={emailRef} type="email" required autoFocus
                  placeholder={t("acc.email.placeholder")} value={email}
                  onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
                {cfg.turnstileSiteKey && <div ref={tsRef} className="acc-turnstile"></div>}
                <button type="submit" disabled={state.phase === "sending" || (cfg.turnstileSiteKey && !tsToken)}>
                  {state.phase === "sending" ? t("acc.email.sending") : t("acc.email.send")}
                </button>
                <span className="login-hint">{t("acc.email.hint")}</span>
              </form>}

            {!cfg.googleClientId && !cfg.emailEnabled && <p className="my-muted">{t("acc.notConfigured")}</p>}
          </div>
        )}

        {state.phase === "error" && <div className="acc-error">{errText(t, state.code)}</div>}
        <p className="acc-fine">{t("acc.fine")} {t("acc.age")} <a href="privacidad.html" target="_blank" rel="noopener">{t("acc.privacy")}</a></p>
      </div>
    </div>
  );
}

// ── Sugerencias ─────────────────────────────────────────────────────────
function SuggestionsSection({ data, prefillNodeId, onClearPrefill, onOpenNode, sectionRef }) {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const [form, setForm] = React.useState({ kind: "person", title: "", details: "", source_url: "", node_id: null });
  const [state, setState] = React.useState({ phase: "idle" });
  const [mine, setMine] = React.useState(null);
  const nodeName = (id) => {
    const n = data.nodes.find((x) => x.id === id);
    return n ? ((lang === "en" && n.name_en) || n.name) : id;
  };

  React.useEffect(() => {
    if (prefillNodeId) setForm((f) => ({ ...f, node_id: prefillNodeId, kind: f.title ? f.kind : "connection" }));
  }, [prefillNodeId]);

  React.useEffect(() => {
    if (auth.status !== "user") { setMine(null); return; }
    window.RDCAuth.api("/suggestions").then((d) => setMine(d.suggestions)).catch(() => {});
  }, [auth.status]);

  if (auth.status === "offline") return null;

  const upd = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setState({ phase: "sending" });
    try {
      const d = await window.RDCAuth.api("/suggestions", { method: "POST", body: form });
      setMine(d.suggestions);
      window.dispatchEvent(new CustomEvent("rdcSuggestion"));
      setForm({ kind: "person", title: "", details: "", source_url: "", node_id: null });
      onClearPrefill && onClearPrefill();
      setState({ phase: "sent" });
    } catch (err) {
      setState({ phase: "error", code: err.message });
    }
  };

  return (
    <section className="my-section" ref={sectionRef}>
      <div className="about-eyebrow">{t("sugg.eyebrow")}</div>
      <div className="sugg-layout">
        <div className="sugg-intro">
          <h3>{t("sugg.title")}</h3>
          <p>{t("sugg.body")}</p>
        </div>

        {auth.status !== "user" ? (
          <div className="sugg-locked">
            <span>{t("sugg.loginFirst")}</span>
            <button className="acc-primary" onClick={openLogin}>{t("acc.signIn")} <span className="arrow">→</span></button>
          </div>
        ) : (
          <form className="sugg-form" onSubmit={submit}>
            <div className="sugg-kinds" role="radiogroup">
              {SUGG_KINDS.map((k) =>
                <button type="button" key={k} role="radio" aria-checked={form.kind === k}
                  className={"sugg-kind" + (form.kind === k ? " on" : "")}
                  onClick={() => setForm({ ...form, kind: k })}>
                  {t("sugg.kind." + k)}
                </button>
              )}
            </div>
            {form.node_id &&
              <div className="sugg-node">
                <span>{t("sugg.relatedTo")}</span>
                <b>{nodeName(form.node_id)}</b>
                <button type="button" onClick={() => { setForm({ ...form, node_id: null }); onClearPrefill && onClearPrefill(); }} aria-label="×">×</button>
              </div>}
            <input className="sugg-input" required minLength={3} maxLength={160}
              placeholder={t("sugg.ph.title." + form.kind)} value={form.title} onChange={upd("title")} />
            <textarea className="sugg-input" rows={4} maxLength={2000}
              placeholder={t("sugg.ph.details")} value={form.details} onChange={upd("details")} />
            <input className="sugg-input" type="url" maxLength={500}
              placeholder={t("sugg.ph.url")} value={form.source_url} onChange={upd("source_url")} />
            <div className="sugg-actions">
              <button type="submit" className="my-btn" disabled={state.phase === "sending"}>
                {state.phase === "sending" ? t("sugg.sending") : t("sugg.send")} <span className="arrow">→</span>
              </button>
              {state.phase === "sent" && <span className="sugg-ok">{t("sugg.sent")}</span>}
              {state.phase === "error" && <span className="acc-error">{errText(t, state.code)}</span>}
            </div>
          </form>
        )}
      </div>

      {mine && mine.length > 0 &&
        <div className="sugg-mine">
          <div className="sugg-mine-h">{t("sugg.mine")}</div>
          <ul>
            {mine.map((s) =>
              <li key={s.id}>
                <span className={"sugg-status " + s.status}>{t("sugg.status." + s.status)}</span>
                <span className="sugg-mine-kind">{t("sugg.kind." + s.kind)}</span>
                <span className="sugg-mine-title">{s.title}</span>
                {s.node_id && <button className="sugg-mine-node" onClick={() => onOpenNode(s.node_id)}>{nodeName(s.node_id)}</button>}
              </li>
            )}
          </ul>
        </div>}
    </section>
  );
}

// ── Moderación (solo administradores) ───────────────────────────────────
function AdminSuggestions({ data, onOpenNode }) {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const [status, setStatus] = React.useState("pending");
  const [list, setList] = React.useState(null);
  const [counts, setCounts] = React.useState({});
  const isAdmin = auth.status === "user" && auth.user && auth.user.admin;

  const load = React.useCallback(() => {
    window.RDCAuth.api("/admin/suggestions?status=" + status)
      .then((d) => { setList(d.suggestions); setCounts(d.counts || {}); })
      .catch(() => setList([]));
  }, [status]);
  React.useEffect(() => {
    if (!isAdmin) return;
    load();
    window.addEventListener("rdcSuggestion", load);
    return () => window.removeEventListener("rdcSuggestion", load);
  }, [isAdmin, load]);
  if (!isAdmin) return null;

  const review = async (id, st) => {
    await window.RDCAuth.api("/admin/suggestions/" + id, { method: "POST", body: { status: st } });
    load();
  };
  const nodeName = (id) => {
    const n = data.nodes.find((x) => x.id === id);
    return n ? ((lang === "en" && n.name_en) || n.name) : id;
  };
  const fmt = (ts) => new Date(ts).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { dateStyle: "short", timeStyle: "short" });

  return (
    <section className="my-section admin-box">
      <div className="about-eyebrow">{t("admin.eyebrow")}</div>
      <div className="admin-tabs">
        {["pending", "accepted", "rejected"].map((st) =>
          <button key={st} className={status === st ? "on" : ""} onClick={() => setStatus(st)}>
            {t("sugg.status." + st)} <b>{counts[st] || 0}</b>
          </button>
        )}
      </div>
      {list && list.length === 0 && <p className="my-muted">{t("admin.empty")}</p>}
      <ul className="admin-list">
        {(list || []).map((s) =>
          <li key={s.id}>
            <div className="admin-row-top">
              <span className="sugg-mine-kind">{t("sugg.kind." + s.kind)}</span>
              <b>{s.title}</b>
              <span className="admin-meta">{s.user_name || s.user_email} · {fmt(s.created_at)}</span>
            </div>
            {s.details && <p>{s.details}</p>}
            <div className="admin-row-links">
              {s.node_id && <button className="sugg-mine-node" onClick={() => onOpenNode(s.node_id)}>{nodeName(s.node_id)}</button>}
              {s.source_url && <a href={s.source_url} target="_blank" rel="noopener noreferrer nofollow">{s.source_url}</a>}
            </div>
            <div className="admin-actions">
              {s.status !== "accepted" && <button className="ok" onClick={() => review(s.id, "accepted")}>✓ {t("admin.accept")}</button>}
              {s.status !== "rejected" && <button className="no" onClick={() => review(s.id, "rejected")}>✕ {t("admin.reject")}</button>}
              {s.status !== "pending" && <button onClick={() => review(s.id, "pending")}>{t("admin.reopen")}</button>}
            </div>
          </li>
        )}
      </ul>
    </section>
  );
}

window.AccountCard = AccountCard;
window.AuthButton = AuthButton;
window.LoginModal = LoginModal;
window.SuggestionsSection = SuggestionsSection;
window.AdminSuggestions = AdminSuggestions;
