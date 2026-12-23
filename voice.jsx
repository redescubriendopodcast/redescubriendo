// REDESCUBRIENDO — Buzón de voz (fase 3)
// Grabación de hasta 90 s en el navegador, envío con categoría y permisos,
// lista de notas propias y panel de moderación para administración.

const VOICE_MAX_SEC = 90;   // si cambia, ajustar VOICE_MAX_MS en functions/api y los textos de i18n.js
const VOICE_CATS = ["sighting", "experience", "question", "theory", "message", "ai", "abduction", "consciousness", "declassification", "legacy", "paranormal", "remote_viewing", "download", "other"];

function pickMime() {
  if (!window.MediaRecorder) return null;
  const opts = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];
  for (const m of opts) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} }
  return "";
}
const fmtSec = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function voiceErr(t, code) {
  const k = "voice.err." + code;
  const v = t(k);
  if (v !== k) return v;
  const a = "acc.err." + code;
  const w = t(a);
  return w !== a ? w : t("acc.err.generic");
}

// ── Grabadora ────────────────────────────────────────────────────────────
function useRecorder() {
  const [phase, setPhase] = React.useState("idle"); // idle | asking | recording | done | denied | unsupported
  const [elapsed, setElapsed] = React.useState(0);
  const [clip, setClip] = React.useState(null);     // { blob, url, ms, mime }
  const refs = React.useRef({});
  const canvasRef = React.useRef(null);

  const cleanup = () => {
    const r = refs.current;
    if (r.raf) cancelAnimationFrame(r.raf);
    if (r.timer) clearInterval(r.timer);
    if (r.stream) r.stream.getTracks().forEach((tr) => tr.stop());
    if (r.ctx) r.ctx.close().catch(() => {});
    refs.current = {};
  };
  React.useEffect(() => () => { cleanup(); }, []);
  React.useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  const draw = () => {
    const r = refs.current, c = canvasRef.current;
    if (!r.analyser || !c) { r.raf = requestAnimationFrame(draw); return; }
    const g = c.getContext("2d");
    const w = c.width = c.clientWidth * devicePixelRatio, h = c.height = c.clientHeight * devicePixelRatio;
    const data = new Uint8Array(r.analyser.frequencyBinCount);
    r.analyser.getByteTimeDomainData(data);
    g.clearRect(0, 0, w, h);
    const bars = 48, step = Math.floor(data.length / bars), bw = w / bars;
    for (let i = 0; i < bars; i++) {
      let peak = 0;
      for (let j = 0; j < step; j++) peak = Math.max(peak, Math.abs(data[i * step + j] - 128));
      const amp = Math.max(2 * devicePixelRatio, (peak / 128) * h * 0.95);
      g.fillStyle = `rgba(126,224,255,${0.35 + (peak / 128) * 0.65})`;
      g.fillRect(i * bw + bw * 0.25, (h - amp) / 2, bw * 0.5, amp);
    }
    r.raf = requestAnimationFrame(draw);
  };

  const start = async () => {
    const mime = pickMime();
    if (mime === null || !navigator.mediaDevices) { setPhase("unsupported"); return; }
    setPhase("asking");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) { setPhase("denied"); return; }
    if (clip) { URL.revokeObjectURL(clip.url); setClip(null); }
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
    const chunks = [];
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const t0 = performance.now();
    refs.current = { stream, rec, ctx, analyser, t0 };
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const ms = Math.min(VOICE_MAX_SEC * 1000, Math.round(performance.now() - t0));
      const type = (rec.mimeType || mime || "audio/webm").split(";")[0];
      const blob = new Blob(chunks, { type });
      cleanup();
      setClip({ blob, url: URL.createObjectURL(blob), ms, mime: type });
      setPhase("done");
    };
    rec.start(250);
    setElapsed(0);
    setPhase("recording");
    refs.current.timer = setInterval(() => {
      const s = (performance.now() - t0) / 1000;
      setElapsed(s);
      if (s >= VOICE_MAX_SEC && rec.state === "recording") rec.stop();
    }, 100);
    refs.current.raf = requestAnimationFrame(draw);
  };
  const stop = () => { const r = refs.current; if (r.rec && r.rec.state === "recording") r.rec.stop(); };
  const reset = () => { cleanup(); if (clip) URL.revokeObjectURL(clip.url); setClip(null); setElapsed(0); setPhase("idle"); };
  return { phase, elapsed, clip, start, stop, reset, canvasRef };
}

// ── Sección del buzón ────────────────────────────────────────────────────
function VoiceSection() {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const rec = useRecorder();
  const blank = { category: "sighting", alias: "", place: "", show_place: true, is_public: true, intro_consent: false, adult: false };
  const [form, setForm] = React.useState(blank);
  const [state, setState] = React.useState({ phase: "idle" });
  const [mine, setMine] = React.useState(null);
  const enabled = auth.config && auth.config.voiceEnabled;
  const user = auth.status === "user" ? auth.user : null;

  const loadMine = React.useCallback(() => {
    window.RDCAuth.api("/voice").then((d) => setMine(d.notes)).catch(() => {});
  }, []);
  React.useEffect(() => {
    if (!user || !enabled) { setMine(null); return; }
    loadMine();
    window.addEventListener("rdcVoiceAdmin", loadMine);
    return () => window.removeEventListener("rdcVoiceAdmin", loadMine);
  }, [user && user.email, enabled]);
  // Mientras haya notas analizándose, refrescar de vez en cuando
  React.useEffect(() => {
    if (!mine || !mine.some((n) => n.ai_flag === "pending")) return;
    const id = setTimeout(loadMine, 5000);
    return () => clearTimeout(id);
  }, [mine]);

  if (auth.status === "offline" || (auth.status !== "loading" && !enabled)) return null;

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const pct = Math.min(1, rec.elapsed / VOICE_MAX_SEC);
  const left = Math.max(0, VOICE_MAX_SEC - rec.elapsed);

  const send = async (e) => {
    e.preventDefault();
    if (!rec.clip) return;
    setState({ phase: "sending" });
    try {
      if (!user.adult) {
        if (!form.adult) { setState({ phase: "error", code: "adult_required" }); return; }
        await window.RDCAuth.confirmAdult();
      }
      const fd = new FormData();
      const ext = rec.clip.mime.includes("mp4") ? "m4a" : rec.clip.mime.includes("ogg") ? "ogg" : "webm";
      fd.append("audio", rec.clip.blob, "nota." + ext);
      fd.append("duration_ms", String(rec.clip.ms));
      fd.append("category", form.category);
      fd.append("alias", form.alias);
      fd.append("place", form.place);
      fd.append("show_place", form.show_place ? "1" : "0");
      fd.append("is_public", form.is_public ? "1" : "0");
      fd.append("intro_consent", form.intro_consent ? "1" : "0");
      await window.RDCAuth.api("/voice", { method: "POST", form: fd });
      rec.reset();
      setForm((f) => ({ ...blank, alias: f.alias, show_place: f.show_place }));
      setState({ phase: "sent" });
      loadMine();
      window.dispatchEvent(new CustomEvent("rdcVoice"));
    } catch (err) {
      setState({ phase: "error", code: err.message });
    }
  };

  const remove = async (id) => {
    if (!confirm(t("voice.mine.confirmDelete"))) return;
    try { await window.RDCAuth.api("/voice/" + id, { method: "DELETE" }); loadMine(); } catch (e) {}
  };
  const fmt = (ts) => new Date(ts).toLocaleDateString(lang === "en" ? "en-GB" : "es-ES", { day: "numeric", month: "short" });

  return (
    <section className="my-section voice-section">
      <div className="about-eyebrow">{t("voice.eyebrow")}</div>
      <div className="voice-layout">
        <div className="voice-intro">
          <h3>{t("voice.title")}</h3>
          <p>{t("voice.body")}</p>
          <ul className="voice-rules">
            <li>{t("voice.rule.length")}</li>
            <li>{t("voice.rule.review")}</li>
            <li>{t("voice.rule.adult")}</li>
          </ul>
        </div>

        <div className="voice-panel">
          {!user ? (
            <div className="sugg-locked">
              <span>{t("voice.loginFirst")}</span>
              <button className="acc-primary" onClick={() => window.openLogin()}>{t("acc.signIn")} <span className="arrow">→</span></button>
            </div>
          ) : (
            <form onSubmit={send}>
              {/* Grabadora */}
              <div className={"voice-rec " + rec.phase}>
                <button type="button" className="voice-btn"
                  style={{ "--p": pct }}
                  onClick={rec.phase === "recording" ? rec.stop : rec.start}
                  disabled={rec.phase === "asking"}
                  aria-label={rec.phase === "recording" ? t("voice.stop") : t("voice.record")}>
                  <span className="voice-btn-core">{rec.phase === "recording" ? <i className="sq"></i> : <i className="dot"></i>}</span>
                </button>
                <div className="voice-rec-side">
                  {rec.phase === "recording" ? (
                    <>
                      <div className="voice-time"><b>{fmtSec(rec.elapsed)}</b> <span>/ {fmtSec(VOICE_MAX_SEC)} · {t("voice.left").replace("{n}", Math.ceil(left))}</span></div>
                      <canvas ref={rec.canvasRef} className="voice-wave"></canvas>
                      <div className="voice-hint">{t("voice.tapStop")}</div>
                    </>
                  ) : rec.phase === "done" && rec.clip ? (
                    <>
                      <div className="voice-time"><b>{fmtSec(rec.clip.ms / 1000)}</b> <span>{t("voice.recorded")}</span></div>
                      <audio className="voice-audio" controls src={rec.clip.url}></audio>
                      <button type="button" className="voice-link" onClick={rec.start}>↺ {t("voice.redo")}</button>
                    </>
                  ) : (
                    <>
                      <div className="voice-time"><b>{fmtSec(VOICE_MAX_SEC)}</b> <span>{t("voice.max")}</span></div>
                      <div className="voice-hint">
                        {rec.phase === "denied" ? <span className="acc-error">{t("voice.denied")}</span>
                          : rec.phase === "unsupported" ? <span className="acc-error">{t("voice.unsupported")}</span>
                          : rec.phase === "asking" ? t("voice.asking") : t("voice.tapRecord")}
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Detalles: solo cuando ya hay grabación */}
              {rec.phase === "done" && rec.clip &&
                <div className="voice-details">
                  <div className="voice-label">{t("voice.category")}</div>
                  <div className="sugg-kinds" role="radiogroup">
                    {VOICE_CATS.map((c) =>
                      <button type="button" key={c} role="radio" aria-checked={form.category === c}
                        className={"sugg-kind" + (form.category === c ? " on" : "")} onClick={() => set("category", c)}>
                        {t("voice.cat." + c)}
                      </button>)}
                  </div>
                  <div className="voice-row">
                    <input className="sugg-input" maxLength={40} placeholder={t("voice.ph.alias")}
                      value={form.alias} onChange={(e) => set("alias", e.target.value)} />
                    <input className="sugg-input" maxLength={60} placeholder={t("voice.ph.place")} disabled={!form.show_place}
                      value={form.place} onChange={(e) => set("place", e.target.value)} />
                  </div>

                  <label className="voice-toggle">
                    <input type="checkbox" checked={form.is_public} onChange={(e) => set("is_public", e.target.checked)} />
                    <span className="voice-sw"></span>
                    <span><b>{t("voice.public")}</b><small>{form.is_public ? t("voice.public.on") : t("voice.public.off")}</small></span>
                  </label>
                  <label className="voice-toggle">
                    <input type="checkbox" checked={form.show_place} onChange={(e) => set("show_place", e.target.checked)} />
                    <span className="voice-sw"></span>
                    <span><b>{t("voice.showPlace")}</b><small>{t("voice.showPlace.hint")}</small></span>
                  </label>
                  <label className="voice-check">
                    <input type="checkbox" checked={form.intro_consent} onChange={(e) => set("intro_consent", e.target.checked)} />
                    <span>{t("voice.intro")}</span>
                  </label>
                  {!user.adult &&
                    <label className="voice-check strong">
                      <input type="checkbox" checked={form.adult} onChange={(e) => set("adult", e.target.checked)} />
                      <span>{t("voice.adult")}</span>
                    </label>}

                  <div className="sugg-actions">
                    <button type="submit" className="my-btn" disabled={state.phase === "sending" || (!user.adult && !form.adult)}>
                      {state.phase === "sending" ? t("voice.sending") : t("voice.send")} <span className="arrow">→</span>
                    </button>
                    {state.phase === "error" && <span className="acc-error">{voiceErr(t, state.code)}</span>}
                  </div>
                  <p className="voice-fine">{t("voice.fine")} <a href="privacidad.html" target="_blank" rel="noopener">{t("acc.privacy")}</a></p>
                </div>}
              {state.phase === "sent" && rec.phase !== "done" && <p className="sugg-ok voice-sent">{t("voice.sent")}</p>}
            </form>
          )}
        </div>
      </div>

      {mine && mine.length > 0 &&
        <div className="sugg-mine voice-mine">
          <div className="sugg-mine-h">{t("voice.mine")}</div>
          <ul>
            {mine.map((n) =>
              <li key={n.id}>
                <span className={"sugg-status " + n.status}>{t("voice.status." + n.status)}</span>
                <span className="sugg-mine-kind">{t("voice.cat." + n.category)}</span>
                <span className="voice-mine-meta">{fmtSec(n.duration_ms / 1000)} · {fmt(n.created_at)} · {n.is_public ? t("voice.tag.public") : t("voice.tag.private")}{n.intro_consent ? " · " + t("voice.tag.intro") : ""}</span>
                <audio controls preload="none" src={`/api/voice/${n.id}/audio`}></audio>
                <button className="voice-del" onClick={() => remove(n.id)} title={t("voice.mine.delete")}>✕</button>
              </li>)}
          </ul>
        </div>}
    </section>
  );
}

// ── Moderación de notas (solo administradores) ───────────────────────────
function AdminVoice() {
  const { t, lang } = window.useT();
  const auth = window.useAuth();
  const [status, setStatus] = React.useState("pending");
  const [list, setList] = React.useState(null);
  const [counts, setCounts] = React.useState({});
  const [busy, setBusy] = React.useState(null);
  const [usage, setUsage] = React.useState(null);
  const isAdmin = auth.status === "user" && auth.user && auth.user.admin && auth.config && auth.config.voiceEnabled;

  const load = React.useCallback(() => {
    window.RDCAuth.api("/admin/voice?status=" + status)
      .then((d) => { setList(d.notes); setCounts(d.counts || {}); setUsage(d.usage || null); })
      .catch(() => setList([]));
  }, [status]);
  React.useEffect(() => {
    if (!isAdmin) return;
    load();
    window.addEventListener("rdcVoice", load);
    return () => window.removeEventListener("rdcVoice", load);
  }, [isAdmin, load]);
  React.useEffect(() => {
    if (!list || !list.some((n) => n.ai_flag === "pending")) return;
    const id = setTimeout(load, 5000);
    return () => clearTimeout(id);
  }, [list, load]);
  if (!isAdmin) return null;

  const review = async (id, st) => {
    setBusy(id);
    try { await window.RDCAuth.api("/admin/voice/" + id, { method: "POST", body: { status: st } }); } finally { setBusy(null); load(); window.dispatchEvent(new CustomEvent("rdcVoiceAdmin")); }
  };
  const retry = async (id) => {
    setBusy(id);
    try { await window.RDCAuth.api("/admin/voice/" + id + "/retry", { method: "POST", body: {} }); } finally { setBusy(null); load(); }
  };
  const del = async (id) => {
    if (!confirm(t("voice.admin.confirmDelete"))) return;
    setBusy(id);
    try { await window.RDCAuth.api("/voice/" + id, { method: "DELETE" }); } finally { setBusy(null); load(); window.dispatchEvent(new CustomEvent("rdcVoiceAdmin")); }
  };
  const fmt = (ts) => new Date(ts).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { dateStyle: "short", timeStyle: "short" });

  return (
    <section className="my-section admin-box">
      <div className="about-eyebrow">{t("voice.admin.eyebrow")}</div>
      {usage && (() => {
        const gb = (b) => (b / 1024 ** 3).toLocaleString(lang === "en" ? "en-GB" : "es-ES", { maximumFractionDigits: b < 1024 ** 3 ? 3 : 2 });
        const p = Math.min(1, usage.bytes / usage.max_bytes);
        return (
          <div className={"voice-usage" + (p > 0.9 ? " full" : p > 0.75 ? " warn" : "")}>
            <div className="voice-usage-top">
              <span>{t("voice.admin.usage")}</span>
              <b>{gb(usage.bytes)} GB <small>/ {gb(usage.max_bytes)} GB · {usage.notes} {t("voice.admin.notes")}</small></b>
            </div>
            <span className="my-bar"><i style={{ width: `${Math.max(p * 100, usage.bytes ? 0.5 : 0)}%` }}></i></span>
            <small className="voice-usage-hint">{p >= 1 ? t("voice.admin.usageFull") : t("voice.admin.usageHint")}</small>
          </div>);
      })()}
      <div className="admin-tabs">
        {["pending", "approved", "rejected"].map((st) =>
          <button key={st} className={status === st ? "on" : ""} onClick={() => setStatus(st)}>
            {t("voice.status." + st)} <b>{counts[st] || 0}</b>
          </button>)}
      </div>
      {list && list.length === 0 && <p className="my-muted">{t("voice.admin.empty")}</p>}
      <ul className="admin-list voice-admin-list">
        {(list || []).map((n) =>
          <li key={n.id} className={"ai-" + n.ai_flag}>
            <div className="admin-row-top">
              <span className={"voice-ai " + n.ai_flag}>{t("voice.ai." + n.ai_flag)}</span>
              <span className="sugg-mine-kind">{t("voice.cat." + n.category)}</span>
              <b>{n.alias || t("voice.anon")}</b>
              <span className="admin-meta">{n.user_name || n.user_email} · {fmt(n.created_at)}</span>
            </div>
            <div className="voice-chips">
              <span>{fmtSec(n.duration_ms / 1000)}</span>
              <span className={n.is_public ? "on" : ""}>{n.is_public ? t("voice.tag.public") : t("voice.tag.private")}</span>
              <span className={n.intro_consent ? "on" : ""}>{n.intro_consent ? t("voice.tag.intro") : t("voice.tag.noIntro")}</span>
              {(n.place || n.country) && <span>⌖ {[n.place, n.country].filter(Boolean).join(", ")}</span>}
              {n.status === "approved" && n.is_public && <span className={n.likes ? "on" : ""}>♥ {n.likes || 0}</span>}
            </div>
            <audio controls preload="none" src={`/api/voice/${n.id}/audio`}></audio>
            {n.ai_reason && n.ai_flag !== "ok" && <p className="voice-ai-reason">⚠ {n.ai_reason}</p>}
            {n.ai_summary && <p className="voice-summary">{n.ai_summary}</p>}
            {n.transcript && <details className="voice-transcript"><summary>{t("voice.admin.transcript")}</summary><p>{n.transcript}</p></details>}
            <div className="admin-actions">
              {n.status !== "approved" && <button className="ok" disabled={busy === n.id} onClick={() => review(n.id, "approved")}>✓ {t("voice.admin.approve")}</button>}
              {n.status !== "rejected" && <button className="no" disabled={busy === n.id} onClick={() => review(n.id, "rejected")}>✕ {t("admin.reject")}</button>}
              {n.status !== "pending" && <button disabled={busy === n.id} onClick={() => review(n.id, "pending")}>{t("admin.reopen")}</button>}
              {(n.ai_flag === "error" || n.ai_flag === "pending") && <button disabled={busy === n.id} onClick={() => retry(n.id)}>↻ {t("voice.admin.retry")}</button>}
              <button className="no" disabled={busy === n.id} onClick={() => del(n.id)}>{t("voice.admin.delete")}</button>
            </div>
          </li>)}
      </ul>
    </section>
  );
}

window.VoiceSection = VoiceSection;
window.AdminVoice = AdminVoice;
