// REDESCUBRIENDO — Internationalization (ES / EN)
// Loaded before all JSX files. Exposes window.I18N and window.useT.

window.I18N = {
  es: {
    // ── Topbar ──────────────────────────────────────────────
    "topbar.sub":              "Mapa interactivo · UAP/UFO",
    "topbar.langToggle":       "EN",

    // ── Tabs ────────────────────────────────────────────────
    "tabs.timelines":          "Líneas de tiempo",
    "tabs.graph":              "Galaxia de conexiones",
    "tabs.threads":            "Hilos transversales",
    "tabs.about":              "Sobre el proyecto",

    // ── Mis Redescubrimientos ───────────────────────────────
    "tabs.my": "Mis Redescubrimientos",
    "my.eyebrow": "TU RECORRIDO",
    "my.heading1": "Mis",
    "my.heading2": "redescubrimientos",
    "my.desc": "Todo lo que ya has explorado de la galaxia, lo que te queda por descubrir y por dónde seguir. Un nodo queda marcado como redescubierto cuando abres su ficha unos segundos, o a mano desde la propia ficha.",
    "my.ofGalaxy": "de la galaxia",
    "my.stat.nodes": "nodos redescubiertos",
    "my.stat.threads": "hilos completados",
    "my.stat.timelines": "líneas del tiempo visitadas",
    "my.empty": "Aún no has redescubierto nada. Empieza por uno de los nodos más conectados del mapa.",
    "my.empty.cta": "Empezar el recorrido",
    "my.next.eyebrow": "TU SIGUIENTE REDESCUBRIMIENTO",
    "my.next.via": "Conectado con {name}",
    "my.next.hub": "{n} conexiones en la galaxia",
    "my.byType.eyebrow": "PROGRESO POR TIPO",
    "my.timelines.cta": "Ir a las líneas del tiempo",
    "my.history.eyebrow": "VISTO RECIENTEMENTE",
    "my.history.empty": "Aquí aparecerán los últimos nodos que explores.",
    "my.threads.eyebrow": "PROGRESO POR HILO TRANSVERSAL",
    "my.soon.eyebrow": "PRÓXIMAMENTE",
    "my.soon.tag": "En construcción",
    "my.soon.account.title": "Tu cuenta",
    "my.soon.account.body": "Entra con tu email o con Google, sin contraseñas, y lleva tu recorrido a cualquier dispositivo.",
    "my.soon.suggest.title": "¿Falta algo?",
    "my.soon.suggest.body": "Propón personas, eventos, documentos o conexiones para que el mapa sea cada vez más completo.",
    "my.soon.voice.title": "Transmisiones",
    "my.soon.voice.body": "Deja tu testimonio en una nota de voz de un minuto. Algunas abrirán episodios de Redescubriendo.",
    "my.soon.map.title": "Mapa de señales",
    "my.soon.map.body": "Descubre desde qué rincones del mundo llegan los testimonios de la comunidad.",
    "my.local.note": "Sin sesión, tu progreso se guarda solo en este navegador. Inicia sesión para guardarlo en tu cuenta.",
    "my.reset": "Reiniciar progreso",
    "my.reset.confirm": "¿Borrar todo tu progreso guardado en este navegador? No se puede deshacer.",
    "my.rediscovered": "redescubiertos",
    "my.panel.mark": "Marcar como visto",
    "my.panel.seen": "Redescubierto",
    "my.panel.unmark": "Quitar de mis redescubrimientos",

    // ── Cuenta, sugerencias y moderación ────────────────────
    "my.account.note": "Tu progreso se guarda en tu cuenta y se sincroniza en todos tus dispositivos.",
    "acc.loading": "Comprobando sesión…",
    "acc.login.title": "Guarda tu recorrido",
    "acc.login.body": "Inicia sesión o crea tu cuenta para llevar tu progreso a cualquier dispositivo y proponer contenido para el mapa. Si ya has explorado sin cuenta, lo que hayas visto se guardará en ella.",
    "acc.adult": "Confirmo que soy mayor de 18 años.",
    "acc.signIn": "Iniciar sesión",
    "acc.myAccount": "Mi cuenta",
    "acc.modal.title": "Iniciar sesión",
    "acc.modal.sub": "¿Es tu primera vez? Tu cuenta se crea automáticamente al entrar. Sin contraseñas.",
    "acc.google.continue": "Continuar con Google",
    "acc.google.pendingNote": "Se activa al configurar Google (solo visible en local)",
    "acc.email.label": "Continuar con email",
    "acc.email.hint": "Te enviaremos un enlace: púlsalo desde tu correo y entrarás directamente.",
    "acc.age": "Para crear una cuenta debes tener al menos 14 años.",
    "acc.privacy": "Privacidad y condiciones",
    "acc.or": "o",
    "acc.email.placeholder": "tu@email.com",
    "acc.email.send": "Enviarme el enlace de acceso",
    "acc.email.sending": "Enviando…",
    "acc.sent.title": "Revisa tu correo",
    "acc.sent.body": "Te hemos enviado un enlace de acceso a {email}. Caduca en 20 minutos.",
    "acc.sent.devLink": "abrir el enlace de acceso (solo en local)",
    "acc.sent.again": "Usar otro email",
    "acc.fine": "Solo usamos tu email para identificarte. No enviamos publicidad ni lo compartimos con nadie.",
    "acc.notConfigured": "El inicio de sesión aún no está configurado en este servidor.",
    "acc.syncing": "Sincronizando…",
    "acc.synced": "Progreso sincronizado",
    "acc.admin": "Moderación",
    "acc.signOut": "Cerrar sesión",
    "acc.notice.ok": "Sesión iniciada. ¡Bienvenido/a a bordo!",
    "acc.notice.expired": "Ese enlace ha caducado o ya se usó. Pide uno nuevo.",
    "acc.err.generic": "Algo ha fallado. Inténtalo de nuevo en un momento.",
    "acc.err.adult_required": "Para continuar tienes que confirmar que eres mayor de 18 años.",
    "acc.err.invalid_email": "Ese email no parece válido.",
    "acc.err.too_many_requests": "Demasiados intentos. Espera un minuto y vuelve a probar.",
    "acc.err.turnstile_failed": "No hemos podido verificar que no eres un robot. Vuelve a intentarlo.",
    "acc.err.mail_failed": "No hemos podido enviar el correo. Inténtalo de nuevo más tarde.",
    "acc.err.mail_not_configured": "El acceso por email aún no está disponible.",
    "acc.err.invalid_google_token": "No se pudo verificar tu cuenta de Google.",
    "acc.err.title_required": "Escribe al menos un título breve.",
    "acc.err.invalid_url": "El enlace a la fuente no es válido (debe empezar por http:// o https://).",
    "acc.err.unauthorized": "Tu sesión ha caducado. Vuelve a iniciar sesión.",
    "sugg.eyebrow": "¿FALTA ALGO?",
    "sugg.title": "Ayúdanos a completar el mapa",
    "sugg.body": "Propón personas, eventos, programas, documentos o conexiones que creas que deberían estar en la galaxia. Revisamos cada propuesta antes de incorporarla.",
    "sugg.loginFirst": "Inicia sesión para enviar sugerencias.",
    "sugg.kind.person": "Persona",
    "sugg.kind.event": "Evento",
    "sugg.kind.program": "Programa",
    "sugg.kind.agency": "Agencia / grupo",
    "sugg.kind.document": "Documento",
    "sugg.kind.connection": "Conexión",
    "sugg.kind.other": "Otro",
    "sugg.relatedTo": "Relacionado con",
    "sugg.ph.title.person": "¿Quién? Nombre y por qué es relevante",
    "sugg.ph.title.event": "¿Qué pasó? Evento, lugar y año",
    "sugg.ph.title.program": "Nombre del programa o proyecto",
    "sugg.ph.title.agency": "Nombre de la agencia, grupo o empresa",
    "sugg.ph.title.document": "Título del documento o informe",
    "sugg.ph.title.connection": "¿Qué conexión falta? Ej.: «X trabajó con Y en…»",
    "sugg.ph.title.other": "¿Qué propones?",
    "sugg.ph.details": "Detalles, contexto o por qué crees que encaja (opcional)",
    "sugg.ph.url": "Enlace a la fuente: vídeo, artículo, documento… (opcional)",
    "sugg.send": "Enviar sugerencia",
    "sugg.sending": "Enviando…",
    "sugg.sent": "¡Gracias! La revisaremos pronto.",
    "sugg.mine": "Tus sugerencias",
    "sugg.status.pending": "Pendiente",
    "sugg.status.accepted": "Aceptada",
    "sugg.status.rejected": "Descartada",
    "sugg.panel.cta": "¿Falta algo aquí?",
    "sugg.panel.desc": "Sugiere una persona, conexión o fuente relacionada",
    "admin.eyebrow": "MODERACIÓN · SUGERENCIAS",
    "admin.empty": "No hay sugerencias en esta bandeja.",
    "voice.eyebrow": "TRANSMISIONES",
    "voice.title": "Deja tu nota de voz",
    "voice.body": "¿Has visto algo que no sabes explicar? ¿Una experiencia, una pregunta para el podcast, una teoría? Cuéntanoslo en un minuto. Algunas notas abrirán episodios de Redescubriendo.",
    "voice.rule.length": "Máximo 60 segundos. Puedes escucharla y repetirla antes de enviarla.",
    "voice.rule.review": "Revisamos todas las notas antes de que nadie más pueda oírlas.",
    "voice.rule.adult": "Para enviar notas de voz debes ser mayor de 18 años.",
    "voice.loginFirst": "Inicia sesión para grabar y enviar tu nota.",
    "voice.record": "Grabar",
    "voice.stop": "Detener",
    "voice.max": "como máximo",
    "voice.left": "quedan {n} s",
    "voice.tapRecord": "Pulsa el círculo para empezar a grabar.",
    "voice.tapStop": "Pulsa de nuevo para terminar.",
    "voice.asking": "Permite el acceso al micrófono…",
    "voice.denied": "No tenemos acceso al micrófono. Actívalo en los permisos del navegador.",
    "voice.unsupported": "Tu navegador no permite grabar audio. Prueba con Chrome, Firefox o Safari actualizados.",
    "voice.recorded": "grabados",
    "voice.redo": "Volver a grabar",
    "voice.category": "¿De qué trata?",
    "voice.cat.sighting": "Avistamiento",
    "voice.cat.experience": "Experiencia",
    "voice.cat.question": "Pregunta",
    "voice.cat.theory": "Teoría",
    "voice.cat.message": "Mensaje al canal",
    "voice.cat.other": "Otro",
    "voice.ph.alias": "Nombre o alias (opcional)",
    "voice.ph.place": "Ciudad (opcional)",
    "voice.public": "Nota pública",
    "voice.public.on": "Otros usuarios podrán escucharla y darle like cuando la aprobemos.",
    "voice.public.off": "Solo la escucharemos nosotros.",
    "voice.showPlace": "Aparecer en el mapa de señales",
    "voice.showPlace.hint": "Usamos tu ciudad aproximada, nunca tu ubicación exacta.",
    "voice.intro": "Autorizo a Redescubriendo a usar esta nota en sus episodios (por ejemplo, como intro).",
    "voice.adult": "Confirmo que soy mayor de 18 años.",
    "voice.send": "Enviar nota",
    "voice.sending": "Enviando…",
    "voice.sent": "¡Recibida! La escucharemos y te avisaremos aquí del estado.",
    "voice.fine": "Puedes borrar tus notas cuando quieras.",
    "voice.mine": "Tus notas",
    "voice.mine.delete": "Borrar nota",
    "voice.mine.confirmDelete": "¿Borrar esta nota de voz? No se puede deshacer.",
    "voice.status.pending": "En revisión",
    "voice.status.approved": "Aprobada",
    "voice.status.rejected": "No publicada",
    "voice.tag.public": "Pública",
    "voice.tag.private": "Privada",
    "voice.tag.intro": "Uso en episodios",
    "voice.tag.noIntro": "Sin permiso para episodios",
    "voice.anon": "Anónimo",
    "voice.ai.ok": "IA: sin problemas",
    "voice.ai.flagged": "IA: revisar",
    "voice.ai.pending": "IA: analizando…",
    "voice.ai.error": "IA: error",
    "voice.admin.eyebrow": "MODERACIÓN · NOTAS DE VOZ",
    "voice.admin.empty": "No hay notas en esta bandeja.",
    "voice.admin.approve": "Aprobar",
    "voice.admin.retry": "Reanalizar",
    "voice.admin.delete": "Borrar",
    "voice.admin.confirmDelete": "¿Borrar esta nota y su audio para siempre?",
    "voice.admin.transcript": "Transcripción automática",
    "voice.err.adult_required": "Confirma que eres mayor de 18 años para enviar notas de voz.",
    "voice.err.audio_too_short": "La grabación es demasiado corta.",
    "voice.err.audio_too_large": "La grabación es demasiado grande.",
    "voice.err.invalid_audio": "Formato de audio no compatible.",
    "voice.err.invalid_duration": "La nota debe durar entre 1 y 60 segundos.",
    "voice.err.too_many_requests": "Has enviado muchas notas hoy. Vuelve mañana.",
    "voice.err.voice_not_configured": "El buzón de voz aún no está activo.",
    "voice.err.voice_storage_full": "El buzón está lleno temporalmente. Vuelve a intentarlo más adelante.",
    "voice.admin.usage": "Espacio usado",
    "voice.admin.notes": "notas",
    "voice.admin.usageHint": "Al llegar al tope, la web deja de aceptar notas nuevas (R2 gratis hasta 10 GB). Borra las rechazadas para liberar espacio.",
    "voice.admin.usageFull": "Tope alcanzado: la web no acepta notas nuevas. Borra notas rechazadas o antiguas para liberar espacio.",
    "admin.accept": "Aceptar",
    "admin.reject": "Descartar",
    "admin.reopen": "Volver a pendiente",

    // ── Counter ─────────────────────────────────────────────
    "counter.nodes":           "nodos",
    "counter.connections":     "conexiones",

    // ── Search ──────────────────────────────────────────────
    "search.placeholder":      "Buscar persona, evento, programa…",

    // ── Filters ─────────────────────────────────────────────
    "filter.types":            "Tipos",
    "filter.all":              "todos",
    "filter.channels":         "Canales / fuentes",
    "filter.goToChannel":      "Ver el canal en la galaxia",
    "filter.threads":          "Hilos transversales",

    // ── Type labels (sidebar buttons) ────────────────────────
    "type.person":             "Personas",
    "type.agency":             "Agencias",
    "type.event":              "Eventos",
    "type.program":            "Programas",
    "type.concept":            "Conceptos",
    "type.channel":            "Canales",
    "type.phenomenon":         "Fenómeno",

    // ── Panel type labels (detail pill) ──────────────────────
    "panel.type.person":       "Persona",
    "panel.type.agency":       "Agencia / Grupo",
    "panel.type.event":        "Evento",
    "panel.type.program":      "Programa",
    "panel.type.concept":      "Concepto / Tema",
    "panel.type.channel":      "Canal",
    "panel.type.phenomenon":   "Núcleo galáctico",

    // ── Panel body ───────────────────────────────────────────
    "panel.close":             "cerrar",
    "panel.featured":          "Recurso destacado",
    "panel.publications":      "Publicaciones",
    "panel.visitChannel":      "Ver el canal en YouTube",
    "panel.appearsIn":         "Aparece en",
    "panel.video":             "vídeo",
    "panel.videos":            "vídeos",
    "panel.top":               "top",
    "panel.connections":       "Conexiones",
    "panel.noConnections":     "Sin conexiones detectadas.",

    // ── Graph legend ─────────────────────────────────────────
    "graph.hint":              "Click en un nodo para ficha · Arrastra para reorganizar · Scroll para zoom",

    // ── Zoom controls ────────────────────────────────────────
    "zoom.in":                 "Acercar",
    "zoom.out":                "Alejar",
    "zoom.reset":              "Restablecer vista",

    // ── Fullscreen button ────────────────────────────────────
    "fs.full":                 "Pantalla completa",
    "fs.exit":                 "Salir de pantalla completa",
    "fs.newTab":               "Abrir en nueva pestaña (pantalla completa)",
    "fs.exitShort":            "Salir",
    "fs.openApart":            "Abrir aparte",

    // ── Thread banner ────────────────────────────────────────
    "banner.viewing":          "Viendo hilo:",
    "banner.viewAll":          "× ver todo",

    // ── Threads view ─────────────────────────────────────────
    "threads.eyebrow":         "PATRONES DETECTADOS",
    "threads.heading1":        "Hilos",
    "threads.heading2":        "transversales",
    "threads.desc":            "Patrones recurrentes que atraviesan canales, épocas y testigos. Cada hilo aísla un subgrafo navegable de entidades co-ocurrentes.",
    "threads.stat.threads":    "hilos",
    "threads.stat.nodes":      "nodos",
    "threads.stat.connections":"conexiones",
    "threads.goTo":            "Ir a la constelación",
    "threads.nodeCount":       "nodos",

    // ── Timelines view ───────────────────────────────────────
    "tl.eyebrow":              "LÍNEAS DE TIEMPO",

    // ── About view ───────────────────────────────────────────
    "about.eyebrow":           "EL PROYECTO",
    "about.lead":              "<em>Redescubriendo</em> es un podcast de Carlos Díaz, que nace con la voluntad de ofrecer a la gente una <strong> primera fuente seria</strong> sobre el fenómeno UAP/OVNI — y, sobre todo, sobre lo que los gobiernos han hecho y siguen haciendo con esta información.",
    "about.p1":                "El problema de mirar todo este corpus de manera objetiva es que, <em>independientemente de si los alienígenas existen o no</em>, hay un hecho que ya no se puede pasar por alto: durante décadas, <strong>muchos gobiernos — por no decir todos los que sabían algo — han ocultado información a su población</strong>. Y existe un factor de fenómeno no identificado real, físicamente medido y testificado, que merece estar en el centro de la conversación.",
    "about.p2":                "La meta no es vender una conclusión sino <strong>traer el debate al centro</strong> y empezar a entender las consecuencias que conlleva. Esta web es una herramienta de navegación que irá creciendo con el tiempo — de momento reúne más de 300 vídeos junto a otros documentos y fuentes que han ido alimentando las líneas de tiempo.",
    "about.p3":                "Es un trabajo <em>en evolución</em>. Todos estamos en este camino de entender lo que está pasando y, de alguna manera, todos tenemos que ayudar a quienes saben un poquito menos para, entre todos, poder saber un poquito más.",
    "about.pillars.eyebrow":   "TEMAS, EVENTOS Y FIGURAS QUE NO DEBERÍAS IGNORAR",
    "about.pillar1.title":     "David Grusch y la audiencia del Congreso",
    "about.pillar1.body":      "En julio 2023 un ex-oficial de inteligencia con credenciales impecables testificó <strong>bajo juramento</strong> ante el Congreso de EE.UU. que el gobierno posee programas encubiertos de recuperación de naves de origen no humano. El ICIG calificó su queja como <em>urgente y creíble</em>. Es el momento bisagra de toda la \"era post-Grusch\".",
    "about.pillar2.title":     "Project Blue Book y la trilogía del encubrimiento",
    "about.pillar2.body":      "Sign (1947) → Grudge → Blue Book (cerrado 1969). La respuesta oficial de la USAF al fenómeno OVNI durante 22 años. El <strong>memo Bolander</strong> cerró el programa públicamente pero la investigación continuó en secreto, abriendo la senda al moderno AATIP.",
    "about.pillar3.title":     "Proyecto Stargate — espionaje psíquico",
    "about.pillar3.body":      "17 de las 19 agencias de inteligencia de EE.UU. obtuvieron resultados positivos usando visión remota (1978-1995). Operadores como Joe McMoneagle localizaron objetivos verificables. La telepatía y la psionics como capacidades operacionales reales — no especulación.",
    "about.pillar4.title":     "Declaraciones recientes en el Congreso",
    "about.pillar4.body":      "Las audiencias 2023-2025 (Grusch, Fravor, Graves; después Mellon, McConnell, Gallaudet, Davis) son la mayor cadena de testimonios oficiales bajo juramento de la historia del campo. Por primera vez senadores y congresistas reconocen abiertamente que <em>existen objetos que ni el Congreso ni los departamentos saben qué son</em>.",
    "about.pillar5.title":     "El despertar institucional de 2026: la web oficial y el Disclosure Forum",
    "about.pillar5.body":      "2026 marca un cambio estructural en dos frentes. Por un lado, el ejecutivo de EE.UU. abre un portal oficial de divulgación UAP (war.gov/UFO), reconociendo por primera vez el fenómeno como categoría legítima de comunicación pública. Por otro, el <strong>Disclosure Forum</strong> reúne durante más de siete horas, en la histórica Sala Kennedy del Senado, a físicos, historiadores, legisladores e inteligencia: la señal de que el tema ha dejado de ser marginal para <em>institucionalizarse</em>. Dos caras del mismo giro histórico.",
    "about.pillar6.title":     "La física tras nuevas fuentes de energía (punto cero / ZPE)",
    "about.pillar6.body":      "Más allá de testigos y documentos hay un hilo que rara vez llega al gran público: la física que podría sustentar la propulsión y la energía detrás del fenómeno. Las patentes USPTO de <strong>Salvatore Pais</strong>, el efecto Casimir, la electrogravitación de <strong>Thomas Townsend Brown</strong> o la idea de extraer trabajo del vacío cuántico (<em>zero-point energy</em>). Es el terreno más <em>especulativo</em> del campo —conviene tratarlo como hipótesis, no como conclusión—, pero con anclajes verificables en patentes y artículos reales que merecen mirarse con ojo crítico.",
    "about.pillar6.cta":       "Si quieres entrar en la ciencia, la energía y las nuevas tecnologías asociadas al fenómeno, explora la constelación «MH370 / ZPE / Warp» y saca tus propias conclusiones →",
    "about.channels.eyebrow":  "CANALES Y FUENTES DEL CORPUS",
    "about.channels.intro":    "La base documental es una lectura cruzada del trabajo de los principales investigadores independientes y medios especializados del campo. Cada nodo del mapa está enlazado a los vídeos donde aparece:",
    "about.channels.list":     [
      "<strong>American Alchemy</strong> · Jesse Michels — gonzo journalism + foco técnico en propulsión",
      "<strong>Weaponized</strong> · Jeremy Corbell &amp; George Knapp — testimonios de whistleblowers",
      "<strong>NewsNation / Reality Check</strong> · Ross Coulthart — periodismo de investigación",
      "<strong>The Sol Foundation</strong> — simposios académicos: Nolan, Davis, Puthoff, Nell, Loeb…",
      "<strong>Richard Dolan</strong> — historiador clásico del fenómeno",
      "<strong>Area52 / DEBRIEFED</strong> — entrevistas largas a actores clave",
      "<strong>Jason Samosa</strong> — series temáticas largas (Vallée, Collins Elite, Pandulfi)",
      "<strong>UAP Gerb</strong> — investigador emergente con acceso directo a ex-militares",
      "<strong>Ashton Forbes</strong> — MH370, ZPE, free energy y warp drive",
      "<strong>That UFO Podcast</strong> · <strong>Polarity</strong> · <strong>VETTED</strong> · <strong>Dr. Steven Greer</strong> — cobertura complementaria"
    ],
    "about.coverage.eyebrow":  "COBERTURA ACTUAL",
    "about.coverage.note":     "Trabajo en proceso · El corpus crece episodio a episodio · Última actualización mayo 2026",
    "about.coverage.connections": "conexiones documentadas",
    "about.coverage.threads":  "hilos transversales",
    "about.yt.eyebrow":        "EL CANAL",
    "about.yt.title":          "Redescubriendo en YouTube",
    "about.yt.body":           "Cada episodio desgrana una pieza de este mapa. Suscríbete para seguir el hilo completo del fenómeno.",
    "about.yt.watch":          "Ver el canal",
    "about.yt.subscribe":      "Suscribirse",

    // ── Chat widget ──────────────────────────────────────────
    "chat.fab":                "Pregunta a Redescubriendo",
    "chat.title":              "Redescubriendo · IA",
    "chat.thinking":           "Pensando…",
    "chat.focused":            "Centrado en",
    "chat.connected":          "Conectado al mapa",
    "chat.intro":              "Soy una guía interna del mapa. Puedo explicar cualquier nodo que veas o ayudarte a orientarte si no sabes por dónde empezar.",
    "chat.placeholder":        "Pregunta sobre lo que ves…",
    "chat.error":              "No he podido responder ahora. Inténtalo de nuevo.",

    // ── Chat suggestions (generic) ───────────────────────────
    "chat.sugg.g0":            "¿Qué es Redescubriendo?",
    "chat.sugg.g1":            "¿Por dónde empiezo si no sé nada del fenómeno?",
    "chat.sugg.g2":            "¿Cuáles son los 3 eventos más importantes?",
    "chat.sugg.g3":            "¿Quién es David Grusch y por qué importa?",

    // ── Chat suggestions (person) ────────────────────────────
    "chat.sugg.person0":       "¿Por qué es relevante {name}?",
    "chat.sugg.person1":       "¿Qué dijo bajo juramento o por escrito?",
    "chat.sugg.person2":       "¿Qué otros nodos del mapa están relacionados con {name}?",

    // ── Chat suggestions (event) ─────────────────────────────
    "chat.sugg.event0":        "Resume {name} en 3 frases",
    "chat.sugg.event1":        "¿Por qué importa este caso hoy?",
    "chat.sugg.event2":        "¿Qué testigos lo respaldan?",

    // ── Chat suggestions (program) ───────────────────────────
    "chat.sugg.program0":      "¿Qué hace exactamente {name}?",
    "chat.sugg.program1":      "¿Quién lo dirige o lo dirigió?",
    "chat.sugg.program2":      "¿Está activo o se cerró?",

    // ── Chat suggestions (agency) ────────────────────────────
    "chat.sugg.agency0":       "¿Qué papel juega {name} en el fenómeno?",
    "chat.sugg.agency1":       "¿Quiénes han trabajado allí en este contexto?",
    "chat.sugg.agency2":       "¿Hay críticas documentadas?",

    // ── Chat suggestions (phenomenon) ────────────────────────
    "chat.sugg.phenomenon0":   "¿Por qué es el centro de todo esto?",
    "chat.sugg.phenomenon1":   "¿Qué nombres ha tenido a lo largo del tiempo?",
    "chat.sugg.phenomenon2":   "¿Por qué los gobiernos lo han ocultado?",
  },

  en: {
    // ── Topbar ──────────────────────────────────────────────
    "topbar.sub":              "Interactive Map · UAP/UFO",
    "topbar.langToggle":       "ES",

    // ── Tabs ────────────────────────────────────────────────
    "tabs.timelines":          "Timelines",
    "tabs.graph":              "Galaxy of Connections",
    "tabs.threads":            "Cross-cutting Threads",
    "tabs.about":              "About",

    // ── Mis Redescubrimientos ───────────────────────────────
    "tabs.my": "My Rediscoveries",
    "my.eyebrow": "YOUR JOURNEY",
    "my.heading1": "My",
    "my.heading2": "rediscoveries",
    "my.desc": "Everything you've already explored in the galaxy, what's left to discover and where to go next. A node is marked as rediscovered once you keep its card open for a few seconds, or manually from the card itself.",
    "my.ofGalaxy": "of the galaxy",
    "my.stat.nodes": "nodes rediscovered",
    "my.stat.threads": "threads completed",
    "my.stat.timelines": "timelines visited",
    "my.empty": "You haven't rediscovered anything yet. Start with one of the most connected nodes on the map.",
    "my.empty.cta": "Start the journey",
    "my.next.eyebrow": "YOUR NEXT REDISCOVERY",
    "my.next.via": "Connected to {name}",
    "my.next.hub": "{n} connections in the galaxy",
    "my.byType.eyebrow": "PROGRESS BY TYPE",
    "my.timelines.cta": "Go to the timelines",
    "my.history.eyebrow": "RECENTLY SEEN",
    "my.history.empty": "The latest nodes you explore will show up here.",
    "my.threads.eyebrow": "PROGRESS BY CROSS-CUTTING THREAD",
    "my.soon.eyebrow": "COMING SOON",
    "my.soon.tag": "Under construction",
    "my.soon.account.title": "Your account",
    "my.soon.account.body": "Sign in with your email or Google, no passwords, and take your journey to any device.",
    "my.soon.suggest.title": "Something missing?",
    "my.soon.suggest.body": "Suggest people, events, documents or connections to make the map ever more complete.",
    "my.soon.voice.title": "Transmissions",
    "my.soon.voice.body": "Leave your testimony in a one-minute voice note. Some will open Redescubriendo episodes.",
    "my.soon.map.title": "Signal map",
    "my.soon.map.body": "See which corners of the world the community's testimonies come from.",
    "my.local.note": "Without signing in, your progress is saved only in this browser. Sign in to keep it in your account.",
    "my.reset": "Reset progress",
    "my.reset.confirm": "Delete all progress saved in this browser? This cannot be undone.",
    "my.rediscovered": "rediscovered",
    "my.panel.mark": "Mark as seen",
    "my.panel.seen": "Rediscovered",
    "my.panel.unmark": "Remove from my rediscoveries",

    // ── Cuenta, sugerencias y moderación ────────────────────
    "my.account.note": "Your progress is saved to your account and synced across all your devices.",
    "acc.loading": "Checking session…",
    "acc.login.title": "Save your journey",
    "acc.login.body": "Sign in or create your account to take your progress to any device and suggest content for the map. Anything you've explored without an account will be saved to it.",
    "acc.adult": "I confirm I am over 18 years old.",
    "acc.signIn": "Sign in",
    "acc.myAccount": "My account",
    "acc.modal.title": "Sign in",
    "acc.modal.sub": "First time here? Your account is created automatically when you sign in. No passwords.",
    "acc.google.continue": "Continue with Google",
    "acc.google.pendingNote": "Enabled once Google is configured (local preview only)",
    "acc.email.label": "Continue with email",
    "acc.email.hint": "We'll email you a link: open it and you're in.",
    "acc.age": "You must be at least 14 years old to create an account.",
    "acc.privacy": "Privacy and terms (Spanish)",
    "acc.or": "or",
    "acc.email.placeholder": "you@email.com",
    "acc.email.send": "Email me a sign-in link",
    "acc.email.sending": "Sending…",
    "acc.sent.title": "Check your inbox",
    "acc.sent.body": "We've sent a sign-in link to {email}. It expires in 20 minutes.",
    "acc.sent.devLink": "open the sign-in link (local only)",
    "acc.sent.again": "Use another email",
    "acc.fine": "We only use your email to identify you. No marketing, never shared.",
    "acc.notConfigured": "Sign-in is not configured on this server yet.",
    "acc.syncing": "Syncing…",
    "acc.synced": "Progress synced",
    "acc.admin": "Moderator",
    "acc.signOut": "Sign out",
    "acc.notice.ok": "Signed in. Welcome aboard!",
    "acc.notice.expired": "That link has expired or was already used. Request a new one.",
    "acc.err.generic": "Something went wrong. Please try again in a moment.",
    "acc.err.adult_required": "To continue you need to confirm you are over 18.",
    "acc.err.invalid_email": "That email doesn't look valid.",
    "acc.err.too_many_requests": "Too many attempts. Wait a minute and try again.",
    "acc.err.turnstile_failed": "We couldn't verify you're not a robot. Please try again.",
    "acc.err.mail_failed": "We couldn't send the email. Please try again later.",
    "acc.err.mail_not_configured": "Email sign-in is not available yet.",
    "acc.err.invalid_google_token": "We couldn't verify your Google account.",
    "acc.err.title_required": "Write at least a short title.",
    "acc.err.invalid_url": "The source link isn't valid (it must start with http:// or https://).",
    "acc.err.unauthorized": "Your session has expired. Please sign in again.",
    "sugg.eyebrow": "SOMETHING MISSING?",
    "sugg.title": "Help us complete the map",
    "sugg.body": "Suggest people, events, programs, documents or connections you think belong in the galaxy. We review every suggestion before adding it.",
    "sugg.loginFirst": "Sign in to send suggestions.",
    "sugg.kind.person": "Person",
    "sugg.kind.event": "Event",
    "sugg.kind.program": "Program",
    "sugg.kind.agency": "Agency / group",
    "sugg.kind.document": "Document",
    "sugg.kind.connection": "Connection",
    "sugg.kind.other": "Other",
    "sugg.relatedTo": "Related to",
    "sugg.ph.title.person": "Who? Name and why they matter",
    "sugg.ph.title.event": "What happened? Event, place and year",
    "sugg.ph.title.program": "Name of the program or project",
    "sugg.ph.title.agency": "Name of the agency, group or company",
    "sugg.ph.title.document": "Title of the document or report",
    "sugg.ph.title.connection": "What connection is missing? E.g. \"X worked with Y on…\"",
    "sugg.ph.title.other": "What are you suggesting?",
    "sugg.ph.details": "Details, context or why you think it fits (optional)",
    "sugg.ph.url": "Link to the source: video, article, document… (optional)",
    "sugg.send": "Send suggestion",
    "sugg.sending": "Sending…",
    "sugg.sent": "Thanks! We'll review it soon.",
    "sugg.mine": "Your suggestions",
    "sugg.status.pending": "Pending",
    "sugg.status.accepted": "Accepted",
    "sugg.status.rejected": "Declined",
    "sugg.panel.cta": "Something missing here?",
    "sugg.panel.desc": "Suggest a related person, connection or source",
    "admin.eyebrow": "MODERATION · SUGGESTIONS",
    "admin.empty": "No suggestions in this tray.",
    "voice.eyebrow": "TRANSMISSIONS",
    "voice.title": "Leave a voice note",
    "voice.body": "Seen something you can't explain? An experience, a question for the podcast, a theory? Tell us in one minute. Some notes will open Redescubriendo episodes.",
    "voice.rule.length": "60 seconds max. You can listen back and re-record before sending.",
    "voice.rule.review": "We review every note before anyone else can hear it.",
    "voice.rule.adult": "You must be over 18 to send voice notes.",
    "voice.loginFirst": "Sign in to record and send your note.",
    "voice.record": "Record",
    "voice.stop": "Stop",
    "voice.max": "maximum",
    "voice.left": "{n} s left",
    "voice.tapRecord": "Press the circle to start recording.",
    "voice.tapStop": "Press again to finish.",
    "voice.asking": "Allow microphone access…",
    "voice.denied": "We can't access the microphone. Enable it in your browser permissions.",
    "voice.unsupported": "Your browser can't record audio. Try an up-to-date Chrome, Firefox or Safari.",
    "voice.recorded": "recorded",
    "voice.redo": "Record again",
    "voice.category": "What is it about?",
    "voice.cat.sighting": "Sighting",
    "voice.cat.experience": "Experience",
    "voice.cat.question": "Question",
    "voice.cat.theory": "Theory",
    "voice.cat.message": "Message to the channel",
    "voice.cat.other": "Other",
    "voice.ph.alias": "Name or alias (optional)",
    "voice.ph.place": "City (optional)",
    "voice.public": "Public note",
    "voice.public.on": "Other users will be able to listen and like it once we approve it.",
    "voice.public.off": "Only we will listen to it.",
    "voice.showPlace": "Show on the signal map",
    "voice.showPlace.hint": "We use your approximate city, never your exact location.",
    "voice.intro": "I allow Redescubriendo to use this note in its episodes (for example, as an intro).",
    "voice.adult": "I confirm I am over 18.",
    "voice.send": "Send note",
    "voice.sending": "Sending…",
    "voice.sent": "Received! We'll listen to it and show its status here.",
    "voice.fine": "You can delete your notes at any time.",
    "voice.mine": "Your notes",
    "voice.mine.delete": "Delete note",
    "voice.mine.confirmDelete": "Delete this voice note? This can't be undone.",
    "voice.status.pending": "In review",
    "voice.status.approved": "Approved",
    "voice.status.rejected": "Not published",
    "voice.tag.public": "Public",
    "voice.tag.private": "Private",
    "voice.tag.intro": "Episode use",
    "voice.tag.noIntro": "No episode permission",
    "voice.anon": "Anonymous",
    "voice.ai.ok": "AI: no issues",
    "voice.ai.flagged": "AI: check",
    "voice.ai.pending": "AI: analysing…",
    "voice.ai.error": "AI: error",
    "voice.admin.eyebrow": "MODERATION · VOICE NOTES",
    "voice.admin.empty": "No notes in this tray.",
    "voice.admin.approve": "Approve",
    "voice.admin.retry": "Re-analyse",
    "voice.admin.delete": "Delete",
    "voice.admin.confirmDelete": "Delete this note and its audio forever?",
    "voice.admin.transcript": "Automatic transcript",
    "voice.err.adult_required": "Confirm you are over 18 to send voice notes.",
    "voice.err.audio_too_short": "The recording is too short.",
    "voice.err.audio_too_large": "The recording is too large.",
    "voice.err.invalid_audio": "Unsupported audio format.",
    "voice.err.invalid_duration": "The note must last between 1 and 60 seconds.",
    "voice.err.too_many_requests": "You've sent many notes today. Come back tomorrow.",
    "voice.err.voice_not_configured": "The voice inbox isn't active yet.",
    "voice.err.voice_storage_full": "The inbox is temporarily full. Please try again later.",
    "voice.admin.usage": "Storage used",
    "voice.admin.notes": "notes",
    "voice.admin.usageHint": "At the cap, the site stops accepting new notes (R2 is free up to 10 GB). Delete rejected notes to free space.",
    "voice.admin.usageFull": "Cap reached: the site isn't accepting new notes. Delete rejected or old notes to free space.",
    "admin.accept": "Accept",
    "admin.reject": "Decline",
    "admin.reopen": "Back to pending",

    // ── Counter ─────────────────────────────────────────────
    "counter.nodes":           "nodes",
    "counter.connections":     "connections",

    // ── Search ──────────────────────────────────────────────
    "search.placeholder":      "Search person, event, program…",

    // ── Filters ─────────────────────────────────────────────
    "filter.types":            "Types",
    "filter.all":              "all",
    "filter.channels":         "Channels / sources",
    "filter.goToChannel":      "View the channel in the galaxy",
    "filter.threads":          "Cross-cutting Threads",

    // ── Type labels (sidebar buttons) ────────────────────────
    "type.person":             "People",
    "type.agency":             "Agencies",
    "type.event":              "Events",
    "type.program":            "Programs",
    "type.concept":            "Concepts",
    "type.channel":            "Channels",
    "type.phenomenon":         "Phenomenon",

    // ── Panel type labels (detail pill) ──────────────────────
    "panel.type.person":       "Person",
    "panel.type.agency":       "Agency / Group",
    "panel.type.event":        "Event",
    "panel.type.program":      "Program",
    "panel.type.concept":      "Concept / Topic",
    "panel.type.channel":      "Channel",
    "panel.type.phenomenon":   "Galactic Core",

    // ── Panel body ───────────────────────────────────────────
    "panel.close":             "close",
    "panel.featured":          "Featured Resource",
    "panel.publications":      "Publications",
    "panel.visitChannel":      "View the channel on YouTube",
    "panel.appearsIn":         "Appears in",
    "panel.video":             "video",
    "panel.videos":            "videos",
    "panel.top":               "top",
    "panel.connections":       "Connections",
    "panel.noConnections":     "No connections detected.",

    // ── Graph legend ─────────────────────────────────────────
    "graph.hint":              "Click a node for details · Drag to rearrange · Scroll to zoom",

    // ── Zoom controls ────────────────────────────────────────
    "zoom.in":                 "Zoom in",
    "zoom.out":                "Zoom out",
    "zoom.reset":              "Reset view",

    // ── Fullscreen button ────────────────────────────────────
    "fs.full":                 "Fullscreen",
    "fs.exit":                 "Exit fullscreen",
    "fs.newTab":               "Open in new tab (fullscreen)",
    "fs.exitShort":            "Exit",
    "fs.openApart":            "Open separately",

    // ── Thread banner ────────────────────────────────────────
    "banner.viewing":          "Viewing thread:",
    "banner.viewAll":          "× view all",

    // ── Threads view ─────────────────────────────────────────
    "threads.eyebrow":         "DETECTED PATTERNS",
    "threads.heading1":        "Cross-cutting",
    "threads.heading2":        "Threads",
    "threads.desc":            "Recurring patterns that span channels, eras, and witnesses. Each thread isolates a navigable subgraph of co-occurring entities.",
    "threads.stat.threads":    "threads",
    "threads.stat.nodes":      "nodes",
    "threads.stat.connections":"connections",
    "threads.goTo":            "Go to constellation",
    "threads.nodeCount":       "nodes",

    // ── Timelines view ───────────────────────────────────────
    "tl.eyebrow":              "TIMELINES",

    // ── About view ───────────────────────────────────────────
    "about.eyebrow":           "THE PROJECT",
    "about.lead":              "<em>Redescubriendo</em> is a podcast by Carlos Díaz, born with the ambition of offering people a <strong>first serious source</strong> on the UAP/UFO phenomenon — and, above all, on what governments have done and continue to do with this information.",
    "about.p1":                "The challenge of looking at this entire corpus objectively is that, <em>regardless of whether aliens exist or not</em>, there is a fact that can no longer be ignored: for decades, <strong>many governments — if not all those who knew anything — have withheld information from their populations</strong>. And there is a real, physically measured and witnessed unidentified phenomenon that deserves to be at the center of the conversation.",
    "about.p2":                "The goal is not to sell a conclusion but to <strong>bring the debate to the fore</strong> and begin to understand the consequences it entails. This website is a navigation tool that will grow over time — for now it brings together more than 300 videos alongside other documents and sources that have fed into the timelines.",
    "about.p3":                "This is a work <em>in progress</em>. We are all on this journey of understanding what is happening and, in some way, we all need to help those who know a little less so that, together, we can all know a little more.",
    "about.pillars.eyebrow":   "TOPICS, EVENTS AND FIGURES YOU SHOULDN'T IGNORE",
    "about.pillar1.title":     "David Grusch and the Congressional Hearing",
    "about.pillar1.body":      "In July 2023, a former intelligence officer with impeccable credentials testified <strong>under oath</strong> before the U.S. Congress that the government possesses covert programs for the recovery of craft of non-human origin. The ICIG classified his complaint as <em>urgent and credible</em>. It is the pivotal moment of the entire \"post-Grusch era\".",
    "about.pillar2.title":     "Project Blue Book and the Cover-up Trilogy",
    "about.pillar2.body":      "Sign (1947) → Grudge → Blue Book (closed 1969). The USAF's official response to the UFO phenomenon for 22 years. The <strong>Bolander memo</strong> publicly closed the program but the investigation continued in secret, paving the way for the modern AATIP.",
    "about.pillar3.title":     "Project Stargate — Psychic Spying",
    "about.pillar3.body":      "17 of the 19 U.S. intelligence agencies obtained positive results using remote viewing (1978-1995). Operators such as Joe McMoneagle located verifiable targets. Telepathy and psionics as real operational capabilities — not speculation.",
    "about.pillar4.title":     "Recent Congressional Testimony",
    "about.pillar4.body":      "The 2023-2025 hearings (Grusch, Fravor, Graves; then Mellon, McConnell, Gallaudet, Davis) represent the largest chain of official sworn testimony in the history of the field. For the first time, senators and congressmembers openly acknowledge that <em>objects exist that neither Congress nor the departments can identify</em>.",
    "about.pillar5.title":     "The 2026 Institutional Awakening: the Official Site and the Disclosure Forum",
    "about.pillar5.body":      "2026 marks a structural shift on two fronts. On one hand, the U.S. executive opens an official UAP disclosure portal (war.gov/UFO), recognizing for the first time the phenomenon as a legitimate category of public communication. On the other, the <strong>Disclosure Forum</strong> gathers physicists, historians, legislators and intelligence professionals for more than seven hours in the historic Kennedy Caucus Room of the Senate: a sign that the subject has moved from the margins to <em>institutionalization</em>. Two faces of the same historic turn.",
    "about.pillar6.title":     "The Physics Behind New Energy Sources (Zero-Point Energy)",
    "about.pillar6.body":      "Beyond witnesses and documents, one thread rarely reaches the wider public: the physics that might underpin the phenomenon's propulsion and energy. The USPTO patents of <strong>Salvatore Pais</strong>, the Casimir effect, <strong>Thomas Townsend Brown</strong>'s electrogravitics, or the idea of extracting work from the quantum vacuum (<em>zero-point energy</em>). This is the field's most <em>speculative</em> terrain —treat it as a hypothesis, not a conclusion— yet with verifiable anchors in real patents and papers worth examining with a critical eye.",
    "about.pillar6.cta":       "If you want to dig into the science, energy and new technologies tied to the phenomenon, explore the «MH370 / ZPE / Warp» constellation and draw your own conclusions →",
    "about.channels.eyebrow":  "CHANNELS AND SOURCES OF THE CORPUS",
    "about.channels.intro":    "The documentary base is a cross-reading of the work of the leading independent researchers and specialist media in the field. Each node on the map is linked to the videos where it appears:",
    "about.channels.list":     [
      "<strong>American Alchemy</strong> · Jesse Michels — gonzo journalism + technical focus on propulsion",
      "<strong>Weaponized</strong> · Jeremy Corbell &amp; George Knapp — whistleblower testimony",
      "<strong>NewsNation / Reality Check</strong> · Ross Coulthart — investigative journalism",
      "<strong>The Sol Foundation</strong> — academic symposia: Nolan, Davis, Puthoff, Nell, Loeb…",
      "<strong>Richard Dolan</strong> — classic historian of the phenomenon",
      "<strong>Area52 / DEBRIEFED</strong> — long-form interviews with key figures",
      "<strong>Jason Samosa</strong> — long thematic series (Vallée, Collins Elite, Pandulfi)",
      "<strong>UAP Gerb</strong> — emerging researcher with direct access to ex-military",
      "<strong>Ashton Forbes</strong> — MH370, ZPE, free energy and warp drive",
      "<strong>That UFO Podcast</strong> · <strong>Polarity</strong> · <strong>VETTED</strong> · <strong>Dr. Steven Greer</strong> — complementary coverage"
    ],
    "about.coverage.eyebrow":  "CURRENT COVERAGE",
    "about.coverage.note":     "Work in progress · The corpus grows episode by episode · Last updated May 2026",
    "about.coverage.connections": "documented connections",
    "about.coverage.threads":  "cross-cutting threads",
    "about.yt.eyebrow":        "THE CHANNEL",
    "about.yt.title":          "Redescubriendo on YouTube",
    "about.yt.body":           "Each episode unpacks a piece of this map. Subscribe to follow the full thread of the phenomenon.",
    "about.yt.watch":          "Watch the channel",
    "about.yt.subscribe":      "Subscribe",

    // ── Chat widget ──────────────────────────────────────────
    "chat.fab":                "Ask Redescubriendo",
    "chat.title":              "Redescubriendo · AI",
    "chat.thinking":           "Thinking…",
    "chat.focused":            "Focused on",
    "chat.connected":          "Connected to the map",
    "chat.intro":              "I'm an internal guide to the map. I can explain any node you see or help you get oriented if you don't know where to start.",
    "chat.placeholder":        "Ask about what you see…",
    "chat.error":              "I couldn't respond right now. Please try again.",

    // ── Chat suggestions (generic) ───────────────────────────
    "chat.sugg.g0":            "What is Redescubriendo?",
    "chat.sugg.g1":            "Where do I start if I know nothing about the phenomenon?",
    "chat.sugg.g2":            "What are the 3 most important events?",
    "chat.sugg.g3":            "Who is David Grusch and why does he matter?",

    // ── Chat suggestions (person) ────────────────────────────
    "chat.sugg.person0":       "Why is {name} relevant?",
    "chat.sugg.person1":       "What did they say under oath or in writing?",
    "chat.sugg.person2":       "What other nodes on the map are connected to {name}?",

    // ── Chat suggestions (event) ─────────────────────────────
    "chat.sugg.event0":        "Summarize {name} in 3 sentences",
    "chat.sugg.event1":        "Why does this case matter today?",
    "chat.sugg.event2":        "Which witnesses support it?",

    // ── Chat suggestions (program) ───────────────────────────
    "chat.sugg.program0":      "What exactly does {name} do?",
    "chat.sugg.program1":      "Who runs or ran it?",
    "chat.sugg.program2":      "Is it active or was it closed?",

    // ── Chat suggestions (agency) ────────────────────────────
    "chat.sugg.agency0":       "What role does {name} play in the phenomenon?",
    "chat.sugg.agency1":       "Who has worked there in this context?",
    "chat.sugg.agency2":       "Are there documented criticisms?",

    // ── Chat suggestions (phenomenon) ────────────────────────
    "chat.sugg.phenomenon0":   "Why is this the center of everything?",
    "chat.sugg.phenomenon1":   "What names has it had over time?",
    "chat.sugg.phenomenon2":   "Why have governments hidden it?",
  }
};

// ── useT hook ──────────────────────────────────────────────────────────────
// Returns { t, lang } where t(key) looks up I18N[lang][key] with ES fallback.
// Re-renders when the 'rdcLangChange' custom event fires.
window.useT = function useT() {
  const [lang, setLang] = React.useState(function() {
    return localStorage.getItem('lang') ||
           new URLSearchParams(window.location.search).get('lang') ||
           'es';
  });

  React.useEffect(function() {
    function handler(e) { setLang(e.detail); }
    window.addEventListener('rdcLangChange', handler);
    return function() { window.removeEventListener('rdcLangChange', handler); };
  }, []);

  function t(key) {
    var dict = window.I18N[lang] || window.I18N.es;
    var val = dict[key];
    if (val !== undefined) return val;
    // fallback to ES
    val = window.I18N.es[key];
    return val !== undefined ? val : key;
  }

  return { t: t, lang: lang };
};

// ── _rdcLang global (read by graph.jsx canvas loop without React) ──────────
window._rdcLang = localStorage.getItem('lang') ||
                  new URLSearchParams(window.location.search).get('lang') ||
                  'es';

// ── changeLang ─────────────────────────────────────────────────────────────
window.changeLang = function changeLang(newLang) {
  window._rdcLang = newLang;
  localStorage.setItem('lang', newLang);
  try {
    var url = new URL(window.location.href);
    url.searchParams.set('lang', newLang);
    history.replaceState(null, '', url.toString());
  } catch(e) {}
  window.dispatchEvent(new CustomEvent('rdcLangChange', { detail: newLang }));
};

// Helper: get localised node name (used by graph, panels, etc.)
window.nodeDisplayName = function(n) {
  return (window._rdcLang === 'en' && n.name_en) ? n.name_en : n.name;
};
