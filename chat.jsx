// REDESCUBRIENDO — AI chat widget powered by window.claude.complete

const { useState: useStateChat, useEffect: useEffectChat, useRef: useRefChat } = React;

// Puntos de partida: solo se añaden al prompt cuando preguntan por dónde empezar,
// porque si van siempre el modelo los cuela en cualquier respuesta.
const START_RE = /(por d[oó]nde|c[oó]mo) (empiezo|empezar|empezamos|comienzo|comenzar)|(where|how) (do|should|can|could) (i|we) (start|begin)|where to (start|begin)/i;
const START_POINTS = {
  es: "\n\nPuntos de partida para esta pregunta: propón dos o tres, nómbralos exactamente así, di en pocas palabras por qué importa cada uno e indica cuál abrir primero: " +
    "**USS Nimitz** (2004: pilotos de la Marina describen el Tic Tac), **David Grusch** (2023: ex oficial de inteligencia que declaró bajo juramento ante el Congreso), " +
    "**Roswell, Nuevo México** (1947: el caso que abre la era moderna), **AATIP** (el programa del Pentágono que la prensa reveló en 2017).",
  en: "\n\nStarting points for this question: suggest two or three, name them exactly like this, say in a few words why each matters, and tell them which one to open first: " +
    "**USS Nimitz** (2004: Navy pilots describe the Tic Tac), **David Grusch** (2023: a former intelligence officer who testified under oath before Congress), " +
    "**Roswell, New Mexico** (1947: the case that started the modern era), **AATIP** (the Pentagon program the press revealed in 2017)."
};
const startPoints = (q, lang) => START_RE.test(q) ? START_POINTS[lang === "en" ? "en" : "es"] : "";

// Fichas que tienen que ver con la pregunta: el chat responde con los datos
// actuales de data.js y no con lo que el modelo recuerde de su entrenamiento.
const plain = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const STOP = new Set(("que quien quienes cual cuales como donde cuando cuanto porque para sobre este esta esto estos estas entre desde hasta tiene tienen hizo hace dice dijo paso pasa fue era eran son una unos unas los las del con por sin mas muy todo todos algo caso casos cuentame explicame hablame resume resumen puedes sabes hay ser " +
  "what who whom which how where when why about this that these those there from into with have has had does did was were are the and for you your can could tell explain happened case cases know more all any something " +
  "ovni ovnis uap ufo ufos fenomeno phenomenon historia story programa program proyecto project gobierno government").split(" "));
const words = (x) => plain(x).split(" ").filter(w => (w.length > 2 || /\d/.test(w)) && !STOP.has(w));

function findCards(question, data, lang, skipId) {
  const q = " " + plain(question) + " ";
  const qw = [...new Set(words(question))];
  if (!qw.length) return [];
  const EN = lang === "en";
  const items = data.nodes.filter(n => n.id !== skipId && n.type !== "phenomenon" && n.type !== "channel").map(n => ({
    names: [n.name, n.name_en], text: (EN && n.bio_en) || n.bio, title: (EN && n.name_en) || n.name, year: n.year, role: (EN && n.role_en) || n.role
  })).concat(data.threads.map(h => ({
    names: [h.title, h.title_en], text: (EN && h.desc_en) || h.desc, title: (EN && h.title_en) || h.title, thread: true
  })));
  // Una palabra vale más cuanto menos se repite en el mapa
  const bodies = items.map(it => " " + plain(it.names.join(" ") + " " + it.role + " " + it.text) + " ");
  const weight = {};
  qw.forEach(w => { const df = bodies.filter(b => b.includes(" " + w + " ")).length; weight[w] = df ? Math.log(1 + items.length / df) : 0; });
  return items.map((it, i) => {
    const nameWords = new Set(words(it.names.join(" ")));
    let score = 0;
    qw.forEach(w => {
      if (nameWords.has(w)) score += weight[w] * 4;
      else if (bodies[i].includes(" " + w + " ")) score += weight[w];
    });
    if (it.names.some(x => x && plain(x).length > 3 && q.includes(" " + plain(x) + " "))) score += 20;
    return { ...it, score };
  }).filter(it => it.score > 2.5).sort((a, b) => b.score - a.score).slice(0, 5);
}
const cardText = (c, max) => {
  const x = String(c.text || "");
  return x.length <= max ? x : x.slice(0, max).replace(/\s+\S*$/, "") + "…";
};

// Render **bold** and line breaks from model output
const renderText = (text) => {
  return String(text || "").split('\n').reduce((acc, line, lineIdx) => {
    if (lineIdx > 0) acc.push(React.createElement('br', { key: 'br-' + lineIdx }));
    const parts = line.split(/(\*{1,3}[^*]+\*{1,3})/g);
    parts.forEach((part, i) => {
      const match = part.match(/^\*{1,3}([^*]+)\*{1,3}$/);
      if (match) acc.push(React.createElement('strong', { key: lineIdx + '-' + i }, match[1]));
      else if (part) acc.push(part);
    });
    return acc;
  }, []);
};

function ChatWidget({ data, selectedNode, filters, threadId, onMode, lang }) {
  const { t } = window.useT();
  const [open, setOpen] = useStateChat(false);
  const [messages, setMessages] = useStateChat([]);
  const [input, setInput] = useStateChat("");
  const [thinking, setThinking] = useStateChat(false);
  const bodyRef = useRefChat(null);

  // Notify parent of mode so the galaxy can animate accordingly
  useEffectChat(() => {
    if (!onMode) return;
    if (!open) onMode("closed");
    else if (thinking) onMode("thinking");
    else onMode("open");
  }, [open, thinking, onMode]);

  // Scroll to bottom on new message
  useEffectChat(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [messages, thinking]);

  // Build dense context describing what the user is seeing
  const buildContext = (question) => {
    const parts = [];
    if (selectedNode) {
      const node = selectedNode;
      parts.push(`El usuario tiene seleccionado el nodo "${node.name}" (${node.type}${node.role ? ", " + node.role : ""}).`);
      const bio = (lang === "en" && node.bio_en) || node.bio;
      if (bio) parts.push(`Ficha: ${cardText({ text: bio }, 3500)}`);
      const conn = [];
      for (const e of data.edges) {
        if (e[0] === node.id) { const o = data.nodes.find(n => n.id === e[1]); if (o) conn.push(o.name); }
        if (e[1] === node.id) { const o = data.nodes.find(n => n.id === e[0]); if (o) conn.push(o.name); }
      }
      if (conn.length) parts.push(`Conectado con: ${[...new Set(conn)].slice(0, 25).join(", ")}.`);
    }
    if (threadId) {
      const th = data.threads.find(thr => thr.id === threadId);
      if (th) parts.push(`Hilo activo: "${th.title}" — ${th.desc}`);
    }
    const activeBlocs = Object.entries(filters.blocs).filter(([k,v]) => v).map(([k]) => k);
    if (activeBlocs.length) parts.push(`Canales filtrados activos: ${activeBlocs.join(", ")}.`);
    const cards = findCards(question, data, lang, selectedNode && selectedNode.id);
    cards.forEach((c, i) => parts.push(`Ficha de "${c.title}"${c.role ? " (" + c.role + ")" : ""}${c.year ? ", " + c.year : ""}: ${cardText(c, i < 2 ? 2800 : 900)}`));
    return parts.join("\n\n");
  };

  const ask = async (q) => {
    const text = (q || "").trim();
    if (!text) return;
    setMessages(prev => [...prev, { role: "user", content: text }]);
    setInput("");
    setThinking(true);
    try {
      const ctx = buildContext(text);
      const isEN = lang === "en";
      const sys = isEN
        ? "You are Redescubriendo, the internal guide of the podcast of the same name about the UAP/UFO phenomenon. " +
          "You speak with people exploring the map. " +
          "TONE: warm and human, like a knowledgeable friend explaining something fascinating. Neutral in judgment (neither believer nor skeptic), but NOT technical or journalistically distant. " +
          "HARD RULES:\n" +
          "- Do NOT cite corpus statistics (node count, connection count, video count). The user can already see them.\n" +
          "- Do NOT boast about the map or talk about 'the database'. Talk about the phenomenon, not the app.\n" +
          "- Be concise: 2–5 sentences, direct and warm language. If the question is open-ended, offer a concrete entry point.\n" +
          "- Put between double asterisks (**Name**) ONLY proper names of specific people, cases, programs or agencies. Never generic categories such as 'witnesses' or 'pilots'.\n" +
          "- If asked something outside the corpus, say what you know briefly and suggest where to look." +
          (ctx ? "\n\nContext you have now. These cards are reviewed and up to date: if they contradict what you remember, the cards win. Keep their distinction between what is documented, what is testimony and what is interpretation, and do not add names, dates or figures that are not in them. Use them if relevant, don't mention that they exist:\n" + ctx : "")
        : "Eres Redescubriendo, la guía interna del podcast del mismo nombre sobre el fenómeno UAP/OVNI. " +
          "Hablas con la gente que está explorando el mapa. " +
          "TONO: cercano y humano, como un amigo bien informado que te explica algo apasionante. Neutral en el juicio (ni creyente ni escéptico), pero NO técnico ni periodístico-distante. " +
          "REGLAS DURAS:\n" +
          "- NO cites cifras del corpus (nº de entidades, conexiones, vídeos). El usuario ya las ve.\n" +
          "- NO presumas del mapa ni hables de 'la base de datos'. Habla del fenómeno, no de la app.\n" +
          "- Sé conciso: 2–5 frases, lenguaje directo y cálido. Si la pregunta es abierta, ofrece un punto de entrada concreto.\n" +
          "- Escribe entre dobles asteriscos (**Nombre**) SOLO nombres propios de personas, casos, programas o agencias concretos. Nunca categorías genéricas como 'testigos' o 'pilotos'.\n" +
          "- Si te preguntan algo fuera del corpus, di lo que sepas brevemente y propón por dónde tirar." +
          (ctx ? "\n\nContexto que tienes ahora. Estas fichas están revisadas y al día: si contradicen lo que recuerdas, mandan las fichas. Respeta su diferencia entre lo documentado, lo que es testimonio y lo que es interpretación, y no añadas nombres, fechas ni cifras que no estén en ellas. Úsalas si encajan, sin mencionar que existen:\n" + ctx : "");

      const res = await fetch("https://rdc-chat.redescubriendopodcast.workers.dev", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: sys + startPoints(text, lang) + "\n\n=== " + (isEN ? "QUESTION" : "PREGUNTA") + " ===\n" + text }]
        })
      });
      const data = await res.json();
      if (!res.ok || !data.text) throw new Error(data.error || "HTTP " + res.status);
      setMessages(prev => [...prev, { role: "assistant", content: data.text }]);
    } catch (e) {
      console.error("chat:", e?.message || e);
      setMessages(prev => [...prev, { role: "assistant", content: t("chat.error") }]);
    } finally {
      setThinking(false);
    }
  };

  const fillName = (str, name) => str.replace("{name}", name);
  const nodeName = (n) => (lang === 'en' && n.name_en) || n.name;

  const suggestions = (() => {
    if (selectedNode) {
      const n = selectedNode;
      const nm = nodeName(n);
      if (n.type === "person") return [
        fillName(t("chat.sugg.person0"), nm),
        t("chat.sugg.person1"),
        fillName(t("chat.sugg.person2"), nm)
      ];
      if (n.type === "event") return [
        fillName(t("chat.sugg.event0"), nm),
        t("chat.sugg.event1"),
        t("chat.sugg.event2")
      ];
      if (n.type === "program") return [
        fillName(t("chat.sugg.program0"), nm),
        t("chat.sugg.program1"),
        t("chat.sugg.program2")
      ];
      if (n.type === "agency") return [
        fillName(t("chat.sugg.agency0"), nm),
        t("chat.sugg.agency1"),
        t("chat.sugg.agency2")
      ];
      if (n.type === "phenomenon") return [
        t("chat.sugg.phenomenon0"),
        t("chat.sugg.phenomenon1"),
        t("chat.sugg.phenomenon2")
      ];
    }
    return [
      t("chat.sugg.g0"),
      t("chat.sugg.g1"),
      t("chat.sugg.g2"),
      t("chat.sugg.g3")
    ];
  })();

  const statusText = thinking
    ? t("chat.thinking")
    : selectedNode
      ? t("chat.focused") + " " + nodeName(selectedNode)
      : t("chat.connected");

  return (
    <>
      {!open && (
        <button className="chat-fab" onClick={() => setOpen(true)} title={t("chat.fab")}>
          <span className="chat-fab-orb"><span className="chat-fab-pulse"></span></span>
          <span className="chat-fab-text">{t("chat.fab")}</span>
        </button>
      )}
      {open && (
        <div className="chat-widget">
          <div className="chat-head">
            <span className="chat-head-orb"></span>
            <div className="chat-head-info">
              <div className="chat-head-title">{t("chat.title")}</div>
              <div className={`chat-head-status ${thinking ? "thinking" : ""}`}>
                {statusText}
              </div>
            </div>
            <button className="chat-close" onClick={() => setOpen(false)}>×</button>
          </div>
          <div className="chat-body" ref={bodyRef}>
            {messages.length === 0 && (
              <div className="chat-intro">
                <p>{t("chat.intro")}</p>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`chat-msg ${m.role}`}>
                {m.role === "assistant" && <span className="chat-msg-orb"></span>}
                <div className="chat-msg-text">{renderText(m.content)}</div>
              </div>
            ))}
            {thinking && (
              <div className="chat-msg assistant">
                <span className="chat-msg-orb"></span>
                <div className="chat-msg-text typing"><span></span><span></span><span></span></div>
              </div>
            )}
          </div>
          {!thinking && (
            <div className="chat-suggestions">
              {suggestions.slice(0, 3).map((s, i) => (
                <button key={i} className="chat-sugg" onClick={() => ask(s)}>{s}</button>
              ))}
            </div>
          )}
          <form className="chat-form" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder={t("chat.placeholder")}
              disabled={thinking}
            />
            <button type="submit" disabled={thinking || !input.trim()}>→</button>
          </form>
        </div>
      )}
    </>
  );
}

window.ChatWidget = ChatWidget;
