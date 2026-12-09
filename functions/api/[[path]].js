// REDESCUBRIENDO — API de cuentas, progreso y sugerencias
// Cloudflare Pages Function: atiende todo /api/* en el mismo dominio que la web,
// así la sesión va en una cookie HttpOnly sin CORS.
//
// Bindings / variables (Pages → Settings → Bindings / Variables and secrets):
//   DB                 D1 database (obligatorio)
//   GOOGLE_CLIENT_ID   ID de cliente OAuth web de Google (para "Entrar con Google")
//   RESEND_API_KEY     clave de Resend para enviar el enlace mágico por email
//   MAIL_FROM          remitente, p. ej. "Redescubriendo <hola@redescubriendo.com>"
//   ADMIN_EMAILS       emails con acceso a moderar, separados por comas
//   TURNSTILE_SITE_KEY / TURNSTILE_SECRET  anti-bots (opcional pero recomendado)
//   DEV_MODE           "1" solo en local: devuelve el enlace mágico en la respuesta
//
//   VOICE              R2 bucket con el audio de las notas de voz
//   AI                 Workers AI (transcripción + prefiltro de moderación)
//
// Edad: cualquiera puede crear cuenta (progreso y sugerencias). La confirmación
// de mayoría de edad se pide solo al enviar notas de voz (/api/me/adult).

const SESSION_COOKIE = "rdc_session";
const SESSION_DAYS = 90;
const LOGIN_TOKEN_MINUTES = 20;
const SUGGESTION_KINDS = ["person", "event", "program", "agency", "document", "connection", "other"];

// ── Esquema (idempotente; se aplica una vez por instancia) ─────────────────
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     name TEXT,
     google_sub TEXT UNIQUE,
     adult_confirmed_at INTEGER,
     created_at INTEGER NOT NULL,
     last_login_at INTEGER
   )`,
  `CREATE TABLE IF NOT EXISTS sessions (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS login_tokens (
     token_hash TEXT PRIMARY KEY,
     email TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL,
     used_at INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_login_tokens_email ON login_tokens(email, created_at)`,
  `CREATE TABLE IF NOT EXISTS progress (
     user_id TEXT NOT NULL,
     kind TEXT NOT NULL,
     item_id TEXT NOT NULL,
     seen_at INTEGER NOT NULL,
     PRIMARY KEY (user_id, kind, item_id)
   )`,
  `CREATE TABLE IF NOT EXISTS suggestions (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id TEXT NOT NULL,
     kind TEXT NOT NULL,
     title TEXT NOT NULL,
     details TEXT,
     source_url TEXT,
     node_id TEXT,
     status TEXT NOT NULL DEFAULT 'pending',
     admin_note TEXT,
     created_at INTEGER NOT NULL,
     reviewed_at INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_suggestions_status ON suggestions(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_suggestions_user ON suggestions(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS voice_notes (
     id TEXT PRIMARY KEY,
     user_id TEXT NOT NULL,
     category TEXT NOT NULL,
     alias TEXT,
     place TEXT,
     country TEXT,
     lat REAL,
     lon REAL,
     duration_ms INTEGER NOT NULL,
     mime TEXT NOT NULL,
     size INTEGER NOT NULL,
     r2_key TEXT NOT NULL,
     is_public INTEGER NOT NULL DEFAULT 0,
     intro_consent INTEGER NOT NULL DEFAULT 0,
     status TEXT NOT NULL DEFAULT 'pending',
     admin_note TEXT,
     transcript TEXT,
     lang TEXT,
     ai_flag TEXT NOT NULL DEFAULT 'pending',
     ai_reason TEXT,
     ai_summary TEXT,
     ai_on_topic INTEGER,
     likes INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     reviewed_at INTEGER
   )`,
  `CREATE INDEX IF NOT EXISTS idx_voice_status ON voice_notes(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_voice_user ON voice_notes(user_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS voice_likes (
     user_id TEXT NOT NULL,
     note_id TEXT NOT NULL,
     created_at INTEGER NOT NULL,
     PRIMARY KEY (user_id, note_id)
   )`,
  `CREATE INDEX IF NOT EXISTS idx_voice_likes_note ON voice_likes(note_id)`
];
let schemaReady = null;
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s))).catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  return schemaReady;
}

// ── Utilidades ─────────────────────────────────────────────────────────────
const now = () => Date.now();

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers }
  });
}
const err = (status, code) => json({ error: code }, status);

function randomToken(bytes = 32) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return btoa(String.fromCharCode(...a)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function getCookie(request, name) {
  const h = request.headers.get("Cookie") || "";
  for (const part of h.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}
function sessionCookie(request, value, maxAgeSec) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secure}`;
}
const normEmail = (e) => String(e || "").trim().toLowerCase();
const validEmail = (e) => /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/.test(e) && e.length <= 254;
const clip = (s, n) => (s == null ? null : String(s).trim().slice(0, n) || null);
const isAdmin = (env, email) =>
  String(env.ADMIN_EMAILS || "").split(",").map(normEmail).filter(Boolean).includes(normEmail(email));

async function readJson(request) {
  try { return await request.json(); } catch (e) { return null; }
}

// Las peticiones que cambian datos deben venir de la propia web
function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return true; // navegadores siempre lo envían en POST cross-site
  return origin === new URL(request.url).origin;
}

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (!token) return false;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
  const d = await r.json().catch(() => ({}));
  return !!d.success;
}

// ── Sesiones ───────────────────────────────────────────────────────────────
async function getUser(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (!raw) return null;
  const sid = await sha256(raw);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.adult_confirmed_at FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ?`
  ).bind(sid, now()).first();
  return row || null;
}

async function startSession(request, env, userId) {
  const raw = randomToken();
  const t = now();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`)
      .bind(await sha256(raw), userId, t, t + SESSION_DAYS * 86400e3),
    env.DB.prepare(`UPDATE users SET last_login_at = ? WHERE id = ?`).bind(t, userId),
    env.DB.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(t)
  ]);
  return sessionCookie(request, raw, SESSION_DAYS * 86400);
}

async function upsertUser(env, { email, name, googleSub }) {
  let user = await env.DB.prepare(`SELECT id, google_sub FROM users WHERE email = ?`).bind(email).first();
  if (!user) {
    const id = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO users (id, email, name, google_sub, created_at) VALUES (?, ?, ?, ?, ?)`
    ).bind(id, email, name || null, googleSub || null, now()).run();
    return id;
  }
  if (googleSub && !user.google_sub) {
    await env.DB.prepare(`UPDATE users SET google_sub = ?, name = COALESCE(name, ?) WHERE id = ?`)
      .bind(googleSub, name || null, user.id).run();
  }
  return user.id;
}

function publicUser(env, u) {
  // adult: ha confirmado ser mayor de 18 (solo se pide para enviar notas de voz)
  return { email: u.email, name: u.name || null, admin: isAdmin(env, u.email), adult: !!u.adult_confirmed_at };
}

// ── Login por email (enlace mágico) ───────────────────────────────────────
async function sendMagicLink(env, email, link, lang) {
  const es = lang !== "en";
  const subject = es ? "Tu enlace para entrar en Redescubriendo" : "Your Redescubriendo sign-in link";
  const html = `
  <div style="background:#04080f;padding:40px 20px;font-family:-apple-system,Segoe UI,Inter,sans-serif;color:#e2f2ff">
    <div style="max-width:480px;margin:0 auto;border:1px solid rgba(126,224,255,.25);border-radius:12px;padding:32px;background:#08111d">
      <div style="font-size:11px;letter-spacing:.3em;color:#7ee0ff;font-weight:600">REDESCUBRIENDO</div>
      <h1 style="font-size:22px;margin:16px 0 12px;color:#e2f2ff">${es ? "Entra en tu recorrido" : "Continue your journey"}</h1>
      <p style="font-size:14px;line-height:1.6;color:#8aa4c0">${es
        ? `Pulsa el botón para iniciar sesión. El enlace caduca en ${LOGIN_TOKEN_MINUTES} minutos y solo se puede usar una vez.`
        : `Press the button to sign in. The link expires in ${LOGIN_TOKEN_MINUTES} minutes and can only be used once.`}</p>
      <p style="margin:28px 0"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#7ee0ff;color:#04080f;text-decoration:none;font-weight:700;letter-spacing:.04em">${es ? "Entrar" : "Sign in"}</a></p>
      <p style="font-size:12px;color:#8aa4c0">${es ? "Si no lo has pedido tú, ignora este correo." : "If you didn't request this, just ignore this email."}</p>
    </div>
  </div>`;
  const text = `${subject}\n\n${link}\n`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [email], subject, html, text })
  });
  if (!r.ok) throw new Error("mail_failed " + r.status);
}

async function authEmail(request, env) {
  const body = await readJson(request);
  if (!body) return err(400, "bad_request");
  const email = normEmail(body.email);
  if (!validEmail(email)) return err(400, "invalid_email");
  if (!(await verifyTurnstile(env, body.turnstile, request.headers.get("CF-Connecting-IP")))) return err(400, "turnstile_failed");

  // Máximo un enlace por minuto y 5 por hora por email
  const t = now();
  const recent = await env.DB.prepare(
    `SELECT COUNT(*) AS n, MAX(created_at) AS last FROM login_tokens WHERE email = ? AND created_at > ?`
  ).bind(email, t - 3600e3).first();
  if (recent && (recent.n >= 5 || (recent.last && t - recent.last < 60e3))) return err(429, "too_many_requests");

  const raw = randomToken();
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO login_tokens (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)`)
      .bind(await sha256(raw), email, t, t + LOGIN_TOKEN_MINUTES * 60e3),
    env.DB.prepare(`DELETE FROM login_tokens WHERE expires_at < ?`).bind(t - 86400e3)
  ]);
  const link = `${new URL(request.url).origin}/api/auth/verify?token=${encodeURIComponent(raw)}`;

  if (env.RESEND_API_KEY && env.MAIL_FROM) {
    try { await sendMagicLink(env, email, link, body.lang); }
    catch (e) { return err(502, "mail_failed"); }
    return json({ ok: true });
  }
  if (env.DEV_MODE === "1") return json({ ok: true, devLink: link });
  return err(503, "mail_not_configured");
}

async function authVerify(request, env) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("token") || "";
  const back = (status) => Response.redirect(`${url.origin}/?tab=my&login=${status}`, 302);
  if (!raw) return back("invalid");
  const hash = await sha256(raw);
  const row = await env.DB.prepare(`SELECT * FROM login_tokens WHERE token_hash = ?`).bind(hash).first();
  if (!row || row.used_at || row.expires_at < now()) return back("expired");
  // Marcar como usado de forma atómica (evita doble uso)
  const upd = await env.DB.prepare(`UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL`)
    .bind(now(), hash).run();
  if (!upd.meta || upd.meta.changes !== 1) return back("expired");

  const userId = await upsertUser(env, { email: row.email });
  const cookie = await startSession(request, env, userId);
  return new Response(null, { status: 302, headers: { Location: `${url.origin}/?tab=my&login=ok`, "Set-Cookie": cookie } });
}

// ── Login con Google (Google Identity Services, ID token) ─────────────────
let googleKeys = { at: 0, keys: [] };
async function googleJwks() {
  if (now() - googleKeys.at < 3600e3 && googleKeys.keys.length) return googleKeys.keys;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs");
  const d = await r.json();
  googleKeys = { at: now(), keys: d.keys || [] };
  return googleKeys.keys;
}
function b64urlToBytes(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function verifyGoogleIdToken(idToken, clientId) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) return null;
  const header = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[0])));
  const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(parts[1])));
  if (header.alg !== "RS256") return null;
  const jwk = (await googleJwks()).find((k) => k.kid === header.kid);
  if (!jwk) return null;
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlToBytes(parts[2]),
    new TextEncoder().encode(parts[0] + "." + parts[1]));
  if (!ok) return null;
  const t = Math.floor(now() / 1000);
  if (payload.aud !== clientId) return null;
  if (!["accounts.google.com", "https://accounts.google.com"].includes(payload.iss)) return null;
  if (!payload.exp || payload.exp < t) return null;
  if (!payload.email || payload.email_verified !== true) return null;
  return payload;
}

async function authGoogle(request, env) {
  if (!env.GOOGLE_CLIENT_ID) return err(503, "google_not_configured");
  const body = await readJson(request);
  if (!body) return err(400, "bad_request");
  const p = await verifyGoogleIdToken(body.credential, env.GOOGLE_CLIENT_ID);
  if (!p) return err(401, "invalid_google_token");
  const email = normEmail(p.email);
  const userId = await upsertUser(env, { email, name: clip(p.given_name || p.name, 60), googleSub: p.sub });
  const cookie = await startSession(request, env, userId);
  const u = await env.DB.prepare(`SELECT id, email, name, adult_confirmed_at FROM users WHERE id = ?`).bind(userId).first();
  return json({ user: publicUser(env, u) }, 200, { "Set-Cookie": cookie });
}

async function authLogout(request, env) {
  const raw = getCookie(request, SESSION_COOKIE);
  if (raw) await env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(await sha256(raw)).run();
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(request, "", 0) });
}

// ── Progreso ───────────────────────────────────────────────────────────────
const PROGRESS_KINDS = ["node", "timeline"];

async function progressGet(env, user) {
  const { results } = await env.DB.prepare(`SELECT kind, item_id, seen_at FROM progress WHERE user_id = ?`).bind(user.id).all();
  const out = { nodes: {}, timelines: {} };
  for (const r of results) (r.kind === "node" ? out.nodes : out.timelines)[r.item_id] = r.seen_at;
  return json(out);
}

// body: { mark: [{kind, id, at}], unmark: [{kind, id}] }
async function progressPost(request, env, user) {
  const body = await readJson(request);
  if (!body) return err(400, "bad_request");
  const mark = Array.isArray(body.mark) ? body.mark.slice(0, 1000) : [];
  const unmark = Array.isArray(body.unmark) ? body.unmark.slice(0, 1000) : [];
  const stmts = [];
  const t = now();
  for (const m of mark) {
    if (!PROGRESS_KINDS.includes(m.kind)) continue;
    const id = clip(m.id, 120);
    if (!id) continue;
    const at = Number.isFinite(m.at) && m.at > 0 && m.at <= t + 60e3 ? Math.floor(m.at) : t;
    stmts.push(env.DB.prepare(
      `INSERT INTO progress (user_id, kind, item_id, seen_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, kind, item_id) DO UPDATE SET seen_at = MIN(seen_at, excluded.seen_at)`
    ).bind(user.id, m.kind, id, at));
  }
  for (const u of unmark) {
    if (!PROGRESS_KINDS.includes(u.kind)) continue;
    const id = clip(u.id, 120);
    if (!id) continue;
    stmts.push(env.DB.prepare(`DELETE FROM progress WHERE user_id = ? AND kind = ? AND item_id = ?`).bind(user.id, u.kind, id));
  }
  if (stmts.length) await env.DB.batch(stmts);
  return progressGet(env, user);
}

// ── Sugerencias ────────────────────────────────────────────────────────────
async function suggestionCreate(request, env, user) {
  const body = await readJson(request);
  if (!body) return err(400, "bad_request");
  const kind = SUGGESTION_KINDS.includes(body.kind) ? body.kind : null;
  const title = clip(body.title, 160);
  const details = clip(body.details, 2000);
  let source = clip(body.source_url, 500);
  const nodeId = clip(body.node_id, 120);
  if (!kind) return err(400, "invalid_kind");
  if (!title || title.length < 3) return err(400, "title_required");
  if (source) {
    try {
      const u = new URL(source);
      if (!["http:", "https:"].includes(u.protocol)) return err(400, "invalid_url");
      source = u.toString();
    } catch (e) { return err(400, "invalid_url"); }
  }
  const t = now();
  const day = await env.DB.prepare(`SELECT COUNT(*) AS n FROM suggestions WHERE user_id = ? AND created_at > ?`)
    .bind(user.id, t - 86400e3).first();
  if (day && day.n >= 20) return err(429, "too_many_requests");
  await env.DB.prepare(
    `INSERT INTO suggestions (user_id, kind, title, details, source_url, node_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).bind(user.id, kind, title, details, source, nodeId, t).run();
  return suggestionMine(env, user, 201);
}

async function suggestionMine(env, user, status = 200) {
  const { results } = await env.DB.prepare(
    `SELECT id, kind, title, details, source_url, node_id, status, admin_note, created_at
     FROM suggestions WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
  ).bind(user.id).all();
  return json({ suggestions: results }, status);
}

async function adminSuggestions(request, env) {
  const status = new URL(request.url).searchParams.get("status") || "pending";
  const { results } = await env.DB.prepare(
    `SELECT s.id, s.kind, s.title, s.details, s.source_url, s.node_id, s.status, s.admin_note, s.created_at,
            u.email AS user_email, u.name AS user_name
     FROM suggestions s JOIN users u ON u.id = s.user_id
     WHERE s.status = ? ORDER BY s.created_at DESC LIMIT 200`
  ).bind(status).all();
  const counts = await env.DB.prepare(`SELECT status, COUNT(*) AS n FROM suggestions GROUP BY status`).all();
  return json({ suggestions: results, counts: Object.fromEntries(counts.results.map((r) => [r.status, r.n])) });
}

async function adminReview(request, env, id) {
  const body = await readJson(request);
  if (!body || !["accepted", "rejected", "pending"].includes(body.status)) return err(400, "invalid_status");
  const r = await env.DB.prepare(`UPDATE suggestions SET status = ?, admin_note = ?, reviewed_at = ? WHERE id = ?`)
    .bind(body.status, clip(body.note, 500), now(), id).run();
  if (!r.meta || r.meta.changes !== 1) return err(404, "not_found");
  return json({ ok: true });
}

// ── Notas de voz ───────────────────────────────────────────────────────────
// Audio en R2 (binding VOICE). Nada es público sin aprobación del admin.
// La IA (binding AI) solo transcribe y marca posibles problemas: nunca aprueba.
const VOICE_CATEGORIES = ["sighting", "experience", "question", "theory", "message", "ai", "abduction", "consciousness", "declassification", "legacy", "paranormal", "remote_viewing", "download", "other"];
const VOICE_MAX_BYTES = 2 * 1024 * 1024;   // ~60 s de opus ocupa 200-500 KB
const VOICE_MAX_MS = 62000;                // 60 s + margen del grabador
const VOICE_PER_DAY = 5;
// Tope de almacenamiento: por debajo de los 10 GB gratuitos de R2, para no pagar nunca.
// Se puede ajustar con la variable VOICE_MAX_GB.
const VOICE_DEFAULT_MAX_GB = 9;
const voiceMaxBytes = (env) => (Number(env.VOICE_MAX_GB) > 0 ? Number(env.VOICE_MAX_GB) : VOICE_DEFAULT_MAX_GB) * 1024 ** 3;
async function voiceUsage(env) {
  const r = await env.DB.prepare(`SELECT COALESCE(SUM(size), 0) AS bytes, COUNT(*) AS n FROM voice_notes`).first();
  return { bytes: r.bytes, notes: r.n, max_bytes: voiceMaxBytes(env) };
}
const VOICE_MIMES = ["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav", "audio/x-wav", "audio/aac"];
const VOICE_STATUSES = ["pending", "approved", "rejected"];

function voiceRow(n, { admin = false } = {}) {
  const out = {
    id: n.id, category: n.category, alias: n.alias, place: n.place, country: n.country,
    duration_ms: n.duration_ms, is_public: !!n.is_public, intro_consent: !!n.intro_consent,
    status: n.status, created_at: n.created_at, reviewed_at: n.reviewed_at, admin_note: n.admin_note,
    transcript: n.transcript, ai_flag: n.ai_flag, ai_summary: n.ai_summary, likes: n.likes || 0
  };
  if (admin) Object.assign(out, {
    ai_reason: n.ai_reason, ai_on_topic: n.ai_on_topic == null ? null : !!n.ai_on_topic,
    lang: n.lang, user_email: n.user_email, user_name: n.user_name, size: n.size
  });
  return out;
}

function bytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const MOD_SCHEMA = {
  type: "object",
  properties: {
    offensive: { type: "boolean" },
    personal_data: { type: "boolean" },
    on_topic: { type: "boolean" },
    reason: { type: "string" },
    summary: { type: "string" }
  },
  required: ["offensive", "personal_data", "on_topic", "reason", "summary"]
};
const MOD_PROMPT = `Eres el prefiltro de moderación de "Redescubriendo", un podcast en castellano sobre el fenómeno OVNI/UAP/NHI. Los oyentes envían notas de voz (avistamientos, experiencias, preguntas, teorías, mensajes al canal). Recibirás la transcripción automática de una nota (puede tener errores).
Devuelve JSON:
- offensive: true si contiene insultos, odio, acoso, amenazas, contenido sexual, violencia explícita, spam/publicidad o ataques a personas. Hablar de temas extraños o polémicos NO es ofensivo.
- personal_data: true si menciona datos personales de terceros o propios que no deberían publicarse (teléfonos, direcciones, emails, nombres completos de particulares).
- on_topic: true si tiene relación con el podcast o su temática (OVNIs, abducciones, fenómenos paranormales e inexplicables, consciencia, visualización remota, descargas (información recibida o canalizada), IA, programas secretos o legacy programs, desclasificación de documentos, ciencia, historia oculta, el propio canal...).
- reason: en castellano, máximo 140 caracteres, qué has detectado (o "Sin problemas").
- summary: en castellano, una frase de máximo 160 caracteres resumiendo la nota.`;

async function moderateVoice(env, id) {
  if (!env.AI || !env.VOICE) return;
  const note = await env.DB.prepare(`SELECT id, r2_key FROM voice_notes WHERE id = ?`).bind(id).first();
  if (!note) return;
  try {
    const obj = await env.VOICE.get(note.r2_key);
    if (!obj) throw new Error("audio_missing");
    const bytes = new Uint8Array(await obj.arrayBuffer());
    const stt = await env.AI.run("@cf/openai/whisper-large-v3-turbo", {
      audio: bytesToB64(bytes), task: "transcribe", vad_filter: true,
      initial_prompt: "Nota de voz para el podcast Redescubriendo sobre OVNIs y fenómenos UAP."
    });
    const transcript = String((stt && stt.text) || "").trim().slice(0, 4000);
    const lang = stt && stt.transcription_info && stt.transcription_info.language || null;
    let flag = "ok", reason = null, summary = null, onTopic = null;
    if (!transcript) {
      flag = "flagged"; reason = "No se ha detectado voz en la grabación";
    } else {
      const r = await env.AI.run("@cf/meta/llama-3.3-70b-instruct-fp8-fast", {
        messages: [{ role: "system", content: MOD_PROMPT }, { role: "user", content: transcript }],
        response_format: { type: "json_schema", json_schema: MOD_SCHEMA },
        max_tokens: 400
      });
      let m = r && r.response;
      if (typeof m === "string") { try { m = JSON.parse(m); } catch (e) { m = null; } }
      if (!m || typeof m !== "object") throw new Error("moderation_unparsed");
      onTopic = m.on_topic === false ? 0 : 1;
      if (m.offensive || m.personal_data || m.on_topic === false) flag = "flagged";
      reason = clip(m.reason, 200);
      summary = clip(m.summary, 240);
    }
    await env.DB.prepare(
      `UPDATE voice_notes SET transcript = ?, lang = ?, ai_flag = ?, ai_reason = ?, ai_summary = ?, ai_on_topic = ? WHERE id = ?`
    ).bind(transcript || null, lang, flag, reason, summary, onTopic, id).run();
  } catch (e) {
    console.error("voice moderation", id, e && e.message);
    await env.DB.prepare(`UPDATE voice_notes SET ai_flag = 'error', ai_reason = ? WHERE id = ?`)
      .bind(clip("Fallo del prefiltro: " + (e && e.message || e), 200), id).run();
  }
}

async function voiceCreate(context, user) {
  const { request, env } = context;
  if (!env.VOICE) return err(503, "voice_not_configured");
  if (!user.adult_confirmed_at) return err(403, "adult_required");
  let form;
  try { form = await request.formData(); } catch (e) { return err(400, "bad_request"); }
  const file = form.get("audio");
  if (!file || typeof file === "string") return err(400, "audio_required");
  const mime = String(file.type || "").split(";")[0].trim().toLowerCase();
  if (!VOICE_MIMES.includes(mime)) return err(400, "invalid_audio");
  if (file.size < 2000) return err(400, "audio_too_short");
  if (file.size > VOICE_MAX_BYTES) return err(400, "audio_too_large");
  const duration = Math.round(Number(form.get("duration_ms")) || 0);
  if (duration < 1000 || duration > VOICE_MAX_MS) return err(400, "invalid_duration");
  const category = VOICE_CATEGORIES.includes(form.get("category")) ? form.get("category") : null;
  if (!category) return err(400, "invalid_category");
  const isPublic = form.get("is_public") === "1" ? 1 : 0;
  const intro = form.get("intro_consent") === "1" ? 1 : 0;
  const showPlace = form.get("show_place") === "1";
  const alias = clip(form.get("alias"), 40);

  const t = now();
  const day = await env.DB.prepare(`SELECT COUNT(*) AS n FROM voice_notes WHERE user_id = ? AND created_at > ?`)
    .bind(user.id, t - 86400e3).first();
  if (day && day.n >= VOICE_PER_DAY) return err(429, "too_many_requests");
  const usage = await voiceUsage(env);
  if (usage.bytes + file.size > usage.max_bytes) return err(507, "voice_storage_full");

  // Ubicación aproximada (ciudad) que da Cloudflare; coordenadas redondeadas a ~10 km.
  const cf = request.cf || {};
  const country = clip(cf.country, 2);
  let place = null, lat = null, lon = null;
  if (showPlace) {
    place = clip(form.get("place"), 60) || clip(cf.city, 60);
    const la = parseFloat(cf.latitude), lo = parseFloat(cf.longitude);
    if (Number.isFinite(la) && Number.isFinite(lo)) { lat = Math.round(la * 10) / 10; lon = Math.round(lo * 10) / 10; }
  }

  const id = crypto.randomUUID();
  const key = `notes/${id}`;
  await env.VOICE.put(key, file.stream(), {
    httpMetadata: { contentType: mime },
    customMetadata: { user: user.id }
  });
  await env.DB.prepare(
    `INSERT INTO voice_notes (id, user_id, category, alias, place, country, lat, lon, duration_ms, mime, size, r2_key,
       is_public, intro_consent, status, ai_flag, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending', ?)`
  ).bind(id, user.id, category, alias, place, country, lat, lon, duration, mime, file.size, key, isPublic, intro, t).run();

  // La transcripción y el prefiltro corren después de responder
  if (context.waitUntil) context.waitUntil(moderateVoice(env, id)); else await moderateVoice(env, id);
  const row = await env.DB.prepare(`SELECT * FROM voice_notes WHERE id = ?`).bind(id).first();
  return json({ note: voiceRow(row) }, 201);
}

async function voiceMine(env, user) {
  const { results } = await env.DB.prepare(
    `SELECT * FROM voice_notes WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
  ).bind(user.id).all();
  return json({ notes: results.map((n) => voiceRow(n)) });
}

async function voiceDelete(env, user, id) {
  const n = await env.DB.prepare(`SELECT id, user_id, r2_key FROM voice_notes WHERE id = ?`).bind(id).first();
  if (!n || (n.user_id !== user.id && !isAdmin(env, user.email))) return err(404, "not_found");
  if (env.VOICE) await env.VOICE.delete(n.r2_key);
  await env.DB.batch([
    env.DB.prepare(`DELETE FROM voice_notes WHERE id = ?`).bind(id),
    env.DB.prepare(`DELETE FROM voice_likes WHERE note_id = ?`).bind(id)
  ]);
  return json({ ok: true });
}

// Audio: el autor y el admin siempre; el resto solo si está aprobada y es pública.
async function voiceAudio(request, env, user, id) {
  if (!env.VOICE) return err(503, "voice_not_configured");
  const n = await env.DB.prepare(`SELECT id, user_id, r2_key, mime, status, is_public FROM voice_notes WHERE id = ?`).bind(id).first();
  if (!n) return err(404, "not_found");
  const own = user && (n.user_id === user.id || isAdmin(env, user.email));
  if (!own && !(user && n.status === "approved" && n.is_public)) return err(404, "not_found");
  const obj = await env.VOICE.get(n.r2_key);
  if (!obj) return err(404, "not_found");
  return new Response(obj.body, {
    headers: { "Content-Type": n.mime, "Cache-Control": "private, max-age=3600", "Content-Length": String(obj.size) }
  });
}

async function adminVoice(request, env) {
  const status = new URL(request.url).searchParams.get("status") || "pending";
  if (!VOICE_STATUSES.includes(status)) return err(400, "invalid_status");
  // Primero las marcadas por la IA, para revisarlas con más atención
  const { results } = await env.DB.prepare(
    `SELECT v.*, u.email AS user_email, u.name AS user_name
     FROM voice_notes v JOIN users u ON u.id = v.user_id
     WHERE v.status = ?
     ORDER BY CASE v.ai_flag WHEN 'flagged' THEN 0 WHEN 'error' THEN 1 WHEN 'pending' THEN 2 ELSE 3 END, v.created_at DESC
     LIMIT 200`
  ).bind(status).all();
  const counts = await env.DB.prepare(`SELECT status, COUNT(*) AS n FROM voice_notes GROUP BY status`).all();
  return json({
    notes: results.map((n) => voiceRow(n, { admin: true })),
    counts: Object.fromEntries(counts.results.map((r) => [r.status, r.n])),
    usage: await voiceUsage(env)
  });
}

async function adminVoiceReview(request, env, id) {
  const body = await readJson(request);
  if (!body || !VOICE_STATUSES.includes(body.status)) return err(400, "invalid_status");
  const r = await env.DB.prepare(`UPDATE voice_notes SET status = ?, admin_note = ?, reviewed_at = ? WHERE id = ?`)
    .bind(body.status, clip(body.note, 500), now(), id).run();
  if (!r.meta || r.meta.changes !== 1) return err(404, "not_found");
  return json({ ok: true });
}

async function adminVoiceRetry(context, id) {
  const { env } = context;
  await env.DB.prepare(`UPDATE voice_notes SET ai_flag = 'pending', ai_reason = NULL WHERE id = ?`).bind(id).run();
  await moderateVoice(env, id);
  const n = await env.DB.prepare(`SELECT v.*, u.email AS user_email, u.name AS user_name FROM voice_notes v JOIN users u ON u.id = v.user_id WHERE v.id = ?`).bind(id).first();
  if (!n) return err(404, "not_found");
  return json({ note: voiceRow(n, { admin: true }) });
}

// ── Feed público, likes y mapa de señales (fase 4) ─────────────────────────
// Feed: solo usuarios con sesión; solo notas aprobadas y públicas.
// Mapa: abierto a todos; solo notas aprobadas cuyo autor eligió aparecer en él,
// con coordenadas ya redondeadas (~10 km) y agrupadas.
async function voiceFeed(request, env, user) {
  const url = new URL(request.url);
  const sort = url.searchParams.get("sort") === "new" ? "new" : "top";
  const cat = VOICE_CATEGORIES.includes(url.searchParams.get("cat")) ? url.searchParams.get("cat") : null;
  const offset = Math.max(0, Math.min(5000, parseInt(url.searchParams.get("offset"), 10) || 0));
  const limit = 20;
  const order = sort === "new" ? "v.reviewed_at DESC" : "v.likes DESC, v.reviewed_at DESC";
  const { results } = await env.DB.prepare(
    `SELECT v.id, v.category, v.alias, v.place, v.country, v.duration_ms, v.likes, v.intro_consent,
            v.created_at, v.reviewed_at, (v.user_id = ?1) AS mine,
            EXISTS (SELECT 1 FROM voice_likes l WHERE l.note_id = v.id AND l.user_id = ?1) AS liked
     FROM voice_notes v
     WHERE v.status = 'approved' AND v.is_public = 1 ${cat ? "AND v.category = ?2" : ""}
     ORDER BY ${order} LIMIT ${limit + 1} OFFSET ${offset}`
  ).bind(...(cat ? [user.id, cat] : [user.id])).all();
  const notes = results.slice(0, limit).map((n) => ({
    id: n.id, category: n.category, alias: n.alias, place: n.place, country: n.country,
    duration_ms: n.duration_ms, likes: n.likes, created_at: n.reviewed_at || n.created_at,
    mine: !!n.mine, liked: !!n.liked
  }));
  return json({ notes, next: results.length > limit ? offset + limit : null });
}

async function voiceLike(request, env, user, id) {
  const body = await readJson(request);
  const like = !body || body.like !== false;
  const n = await env.DB.prepare(`SELECT id, user_id FROM voice_notes WHERE id = ? AND status = 'approved' AND is_public = 1`)
    .bind(id).first();
  if (!n) return err(404, "not_found");
  if (n.user_id === user.id) return err(400, "own_note");
  if (like) {
    const r = await env.DB.prepare(`INSERT OR IGNORE INTO voice_likes (user_id, note_id, created_at) VALUES (?, ?, ?)`)
      .bind(user.id, id, now()).run();
    if (r.meta && r.meta.changes === 1) await env.DB.prepare(`UPDATE voice_notes SET likes = likes + 1 WHERE id = ?`).bind(id).run();
  } else {
    const r = await env.DB.prepare(`DELETE FROM voice_likes WHERE user_id = ? AND note_id = ?`).bind(user.id, id).run();
    if (r.meta && r.meta.changes === 1) await env.DB.prepare(`UPDATE voice_notes SET likes = MAX(0, likes - 1) WHERE id = ?`).bind(id).run();
  }
  const row = await env.DB.prepare(`SELECT likes FROM voice_notes WHERE id = ?`).bind(id).first();
  return json({ liked: like, likes: row ? row.likes : 0 });
}

async function voiceMap(request, env) {
  const range = new URL(request.url).searchParams.get("range") === "30d" ? "30d" : "all";
  const since = range === "30d" ? now() - 30 * 86400e3 : 0;
  const pts = await env.DB.prepare(
    `SELECT lat, lon, MIN(place) AS place, MIN(country) AS country, COUNT(*) AS n, MAX(created_at) AS last
     FROM voice_notes
     WHERE status = 'approved' AND lat IS NOT NULL AND lon IS NOT NULL AND created_at >= ?
     GROUP BY lat, lon ORDER BY n DESC LIMIT 2000`
  ).bind(since).all();
  const tot = await env.DB.prepare(
    `SELECT COUNT(*) AS notes, COUNT(DISTINCT country) AS countries FROM voice_notes
     WHERE status = 'approved' AND created_at >= ?`
  ).bind(since).first();
  return json({
    range,
    points: pts.results.map((p) => ({ lat: p.lat, lon: p.lon, place: p.place, country: p.country, n: p.n, last: p.last })),
    total: tot.notes, countries: tot.countries
  }, 200, { "Cache-Control": "public, max-age=120" });
}

// ── Router ─────────────────────────────────────────────────────────────────
export async function onRequest(context) {
  const { request, env } = context;
  if (!env.DB) return err(503, "db_not_configured");
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "");
  const method = request.method;

  if (method !== "GET" && method !== "HEAD" && !sameOrigin(request)) return err(403, "bad_origin");

  try {
    await ensureSchema(env);

    if (path === "/api/config" && method === "GET") {
      return json({
        googleClientId: env.GOOGLE_CLIENT_ID || null,
        turnstileSiteKey: env.TURNSTILE_SITE_KEY || null,
        emailEnabled: !!(env.RESEND_API_KEY && env.MAIL_FROM) || env.DEV_MODE === "1",
        devMode: env.DEV_MODE === "1",
        voiceEnabled: !!env.VOICE
      });
    }
    if (path === "/api/auth/email" && method === "POST") return authEmail(request, env);
    if (path === "/api/auth/verify" && method === "GET") return authVerify(request, env);
    if (path === "/api/auth/google" && method === "POST") return authGoogle(request, env);
    if (path === "/api/auth/logout" && method === "POST") return authLogout(request, env);
    if (path === "/api/voice/map" && method === "GET") return voiceMap(request, env);

    const user = await getUser(request, env);
    if (path === "/api/me" && method === "GET") return json({ user: user ? publicUser(env, user) : null });
    if (!user) return err(401, "unauthorized");

    // Confirmación de mayoría de edad (requisito para enviar notas de voz)
    if (path === "/api/me/adult" && method === "POST") {
      const body = await readJson(request);
      if (!body || body.adult !== true) return err(400, "adult_required");
      await env.DB.prepare(`UPDATE users SET adult_confirmed_at = COALESCE(adult_confirmed_at, ?) WHERE id = ?`).bind(now(), user.id).run();
      return json({ user: { ...publicUser(env, user), adult: true } });
    }

    if (path === "/api/progress" && method === "GET") return progressGet(env, user);
    if (path === "/api/progress" && method === "POST") return progressPost(request, env, user);
    if (path === "/api/suggestions" && method === "GET") return suggestionMine(env, user);
    if (path === "/api/suggestions" && method === "POST") return suggestionCreate(request, env, user);

    if (path === "/api/voice" && method === "GET") return voiceMine(env, user);
    if (path === "/api/voice" && method === "POST") return voiceCreate(context, user);
    if (path === "/api/voice/feed" && method === "GET") return voiceFeed(request, env, user);
    const lk = path.match(/^\/api\/voice\/([0-9a-f-]{36})\/like$/);
    if (lk && method === "POST") return voiceLike(request, env, user, lk[1]);
    const vm = path.match(/^\/api\/voice\/([0-9a-f-]{36})(\/audio)?$/);
    if (vm && vm[2] && method === "GET") return voiceAudio(request, env, user, vm[1]);
    if (vm && !vm[2] && method === "DELETE") return voiceDelete(env, user, vm[1]);

    if (path.startsWith("/api/admin/")) {
      if (!isAdmin(env, user.email)) return err(403, "forbidden");
      if (path === "/api/admin/suggestions" && method === "GET") return adminSuggestions(request, env);
      const m = path.match(/^\/api\/admin\/suggestions\/(\d+)$/);
      if (m && method === "POST") return adminReview(request, env, Number(m[1]));
      if (path === "/api/admin/voice" && method === "GET") return adminVoice(request, env);
      const av = path.match(/^\/api\/admin\/voice\/([0-9a-f-]{36})(\/retry)?$/);
      if (av && !av[2] && method === "POST") return adminVoiceReview(request, env, av[1]);
      if (av && av[2] && method === "POST") return adminVoiceRetry(context, av[1]);
    }
    return err(404, "not_found");
  } catch (e) {
    console.error("api error", path, e && e.stack || e);
    return err(500, "server_error");
  }
}
