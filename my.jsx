// REDESCUBRIENDO — Pestaña "Mis Redescubrimientos"
// Fase 1: progreso local (qué has visto / qué te falta) + adelanto de lo que viene
// (cuenta, sugerencias, buzón de testimonios y mapa de señales).

const MY_TYPE_ORDER = ["person", "event", "program", "agency", "concept", "channel"];

function MyView({ data, onOpenNode, onOpenThread, onOpenTimelines, prefillNodeId, onClearPrefill, loginNotice, onDismissNotice }) {
  const { t, lang } = window.useT();
  const progress = window.useProgress();
  const auth = window.useAuth();
  const viewRef = React.useRef(null);
  const suggRef = React.useRef(null);

  // Llegando desde "¿Falta algo?" en una ficha: bajar al formulario
  React.useEffect(() => {
    if (prefillNodeId && suggRef.current) suggRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [prefillNodeId]);
  const L = lang === "en";
  const nameOf = (n) => (L && n.name_en) || n.name;

  const nodeById = React.useMemo(() => {
    const m = new Map();
    for (const n of data.nodes) m.set(n.id, n);
    return m;
  }, [data]);

  const neighbors = React.useMemo(() => {
    const m = new Map();
    for (const n of data.nodes) m.set(n.id, new Set());
    for (const e of data.edges) {
      if (m.has(e[0]) && m.has(e[1])) { m.get(e[0]).add(e[1]); m.get(e[1]).add(e[0]); }
    }
    return m;
  }, [data]);

  // Solo cuentan los nodos que existen hoy en la galaxia (el corpus cambia)
  const seenIds = progress.seenNodeIds().filter((id) => nodeById.has(id));
  const seenSet = new Set(seenIds);
  const total = data.nodes.length;
  const pct = total ? Math.round((seenIds.length / total) * 100) : 0;

  const threadStats = data.threads.map((th) => {
    const ids = th.nodes.filter((id) => nodeById.has(id));
    const seen = ids.filter((id) => seenSet.has(id)).length;
    return { th, total: ids.length, seen, pct: ids.length ? seen / ids.length : 0 };
  });
  const threadsDone = threadStats.filter((s) => s.total > 0 && s.seen === s.total).length;
  const timelinesSeen = [0, 1, 2].filter((i) => progress.timelineSeen(i)).length;

  const byType = MY_TYPE_ORDER.map((type) => {
    const all = data.nodes.filter((n) => n.type === type);
    return { type, total: all.length, seen: all.filter((n) => seenSet.has(n.id)).length };
  }).filter((x) => x.total > 0);

  // "Tu siguiente redescubrimiento": nodos no vistos, priorizando los conectados
  // con lo que ya has visto; si aún no has visto nada, los más conectados.
  const suggestions = React.useMemo(() => {
    const out = [];
    for (const n of data.nodes) {
      if (seenSet.has(n.id) || n.type === "phenomenon") continue;
      const nb = neighbors.get(n.id) || new Set();
      let links = 0, via = null;
      for (const id of nb) if (seenSet.has(id)) { links++; if (!via) via = id; }
      out.push({ n, links, via, score: links * 10 + nb.size });
    }
    out.sort((a, b) => b.score - a.score);
    return out.slice(0, 6);
  }, [data, neighbors, seenIds.length]);

  const history = progress.history().filter((h) => nodeById.has(h.id)).slice(0, 12);

  const rtf = React.useMemo(() => {
    try { return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }); } catch (e) { return null; }
  }, [lang]);
  const ago = (ts) => {
    if (!rtf) return "";
    const s = Math.round((ts - Date.now()) / 1000);
    const abs = Math.abs(s);
    if (abs < 60) return rtf.format(s, "second");
    if (abs < 3600) return rtf.format(Math.round(s / 60), "minute");
    if (abs < 86400) return rtf.format(Math.round(s / 3600), "hour");
    return rtf.format(Math.round(s / 86400), "day");
  };

  const typeLabel = (type) => t("type." + type);

  const handleReset = () => {
    if (window.confirm(t("my.reset.confirm"))) progress.reset();
  };

  // Anillo de progreso
  const R = 54, C = 2 * Math.PI * R;

  return (
    <div className="my-view" ref={viewRef}>
      <div className="my-wrap">
        {/* ── Cabecera ─────────────────────────────────────── */}
        <header className="my-head">
          <div className="my-head-text">
            <div className="th-eyebrow">{t("my.eyebrow")}</div>
            <h1>{t("my.heading1")}<br /><em>{t("my.heading2")}</em></h1>
            <p>{t("my.desc")}</p>
          </div>
          <div className="my-ring" aria-label={`${pct}%`}>
            <svg viewBox="0 0 140 140">
              <circle cx="70" cy="70" r={R} className="my-ring-bg" />
              <circle cx="70" cy="70" r={R} className="my-ring-fg"
                strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} />
            </svg>
            <div className="my-ring-val"><b>{pct}<small>%</small></b><span>{t("my.ofGalaxy")}</span></div>
          </div>
        </header>

        <div className="th-stats my-stats">
          <div><b>{seenIds.length}<small>/{total}</small></b><span>{t("my.stat.nodes")}</span></div>
          <div><b>{threadsDone}<small>/{data.threads.length}</small></b><span>{t("my.stat.threads")}</span></div>
          <div><b>{timelinesSeen}<small>/3</small></b><span>{t("my.stat.timelines")}</span></div>
        </div>

        <AccountCard loginNotice={loginNotice} onDismissNotice={onDismissNotice} />

        {seenIds.length === 0 &&
          <div className="my-empty">
            <p>{t("my.empty")}</p>
            <button className="my-btn" onClick={() => suggestions[0] && onOpenNode(suggestions[0].n.id)}>
              {t("my.empty.cta")} <span className="arrow">→</span>
            </button>
          </div>
        }

        {/* ── Siguiente redescubrimiento ───────────────────── */}
        <section className="my-section">
          <div className="about-eyebrow">{t("my.next.eyebrow")}</div>
          <div className="my-next-grid">
            {suggestions.map(({ n, links, via }) => {
              const color = TYPE_COLORS[n.type];
              return (
                <button key={n.id} className="my-next" onClick={() => onOpenNode(n.id)} style={{ "--c": color }}>
                  {n.photo
                    ? <img src={n.photo} alt="" loading="lazy" className="my-next-photo" onError={(e) => { e.currentTarget.style.display = "none"; }} />
                    : <span className="my-next-dot"></span>}
                  <span className="my-next-body">
                    <span className="my-next-type">{t("panel.type." + n.type)}</span>
                    <span className="my-next-name">{nameOf(n)}</span>
                    <span className="my-next-why">
                      {links > 0
                        ? t("my.next.via").replace("{name}", nameOf(nodeById.get(via))) + (links > 1 ? ` +${links - 1}` : "")
                        : t("my.next.hub").replace("{n}", (neighbors.get(n.id) || new Set()).size)}
                    </span>
                  </span>
                  <span className="arrow">→</span>
                </button>
              );
            })}
          </div>
        </section>

        <div className="my-cols">
          {/* ── Progreso por tipo ──────────────────────────── */}
          <section className="my-section">
            <div className="about-eyebrow">{t("my.byType.eyebrow")}</div>
            <ul className="my-bars">
              {byType.map(({ type, total: tt, seen }) =>
                <li key={type}>
                  <div className="my-bar-label">
                    <span><span className="dot" style={{ background: TYPE_COLORS[type] }}></span>{typeLabel(type)}</span>
                    <span className="my-bar-num">{seen}/{tt}</span>
                  </div>
                  <div className="my-bar"><i style={{ width: `${(seen / tt) * 100}%`, background: TYPE_COLORS[type] }}></i></div>
                </li>
              )}
            </ul>
            <button className="my-link" onClick={onOpenTimelines}>
              {t("my.timelines.cta")} <span className="arrow">→</span>
            </button>
          </section>

          {/* ── Historial ──────────────────────────────────── */}
          <section className="my-section">
            <div className="about-eyebrow">{t("my.history.eyebrow")}</div>
            {history.length === 0
              ? <p className="my-muted">{t("my.history.empty")}</p>
              : <ul className="my-history">
                  {history.map(({ id, at }) => {
                    const n = nodeById.get(id);
                    return (
                      <li key={id}>
                        <button onClick={() => onOpenNode(id)}>
                          <span className="dot" style={{ background: TYPE_COLORS[n.type] }}></span>
                          <span className="my-h-name">{nameOf(n)}</span>
                          <span className="my-h-time">{ago(at)}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
            }
          </section>
        </div>

        {/* ── Progreso por hilo ────────────────────────────── */}
        <section className="my-section">
          <div className="about-eyebrow">{t("my.threads.eyebrow")}</div>
          <ul className="my-threads">
            {threadStats.slice().sort((a, b) => b.pct - a.pct).map(({ th, total: tt, seen, pct: p }) =>
              <li key={th.id}>
                <button onClick={() => onOpenThread(th.id)} className={p === 1 ? "done" : ""}>
                  <span className="my-t-title">{(L && th.title_en) || th.title}</span>
                  <span className="my-bar"><i style={{ width: `${p * 100}%` }}></i></span>
                  <span className="my-bar-num">{p === 1 ? "✓ " : ""}{seen}/{tt}</span>
                </button>
              </li>
            )}
          </ul>
        </section>

        <SuggestionsSection
          data={data}
          prefillNodeId={prefillNodeId}
          onClearPrefill={onClearPrefill}
          onOpenNode={onOpenNode}
          sectionRef={suggRef} />

        <VoiceSection />

        <AdminSuggestions data={data} onOpenNode={onOpenNode} />
        <AdminVoice />

        {/* ── Próximamente ─────────────────────────────────── */}
        <section className="my-section">
          <div className="about-eyebrow">{t("my.soon.eyebrow")}</div>
          <div className="my-soon-grid">
            {[
              { k: "map", i: "⌖" }
            ].map(({ k, i }) =>
              <article key={k} className="my-soon">
                <div className="my-soon-i">{i}</div>
                <h3>{t(`my.soon.${k}.title`)}</h3>
                <p>{t(`my.soon.${k}.body`)}</p>
                <span className="my-soon-tag">{t("my.soon.tag")}</span>
              </article>
            )}
          </div>
        </section>

        <footer className="my-foot">
          <span>{auth.status === "user" ? t("my.account.note") : t("my.local.note")}</span>
          {seenIds.length > 0 && <button onClick={handleReset}>{t("my.reset")}</button>}
        </footer>
      </div>
    </div>
  );
}

window.MyView = MyView;
