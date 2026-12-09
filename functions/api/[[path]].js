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
  `CREATE INDEX IF NOT EXISTS idx_suggestions_user ON suggestions(user_id, created_at)`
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
        devMode: env.DEV_MODE === "1"
      });
    }
    if (path === "/api/auth/email" && method === "POST") return authEmail(request, env);
    if (path === "/api/auth/verify" && method === "GET") return authVerify(request, env);
    if (path === "/api/auth/google" && method === "POST") return authGoogle(request, env);
    if (path === "/api/auth/logout" && method === "POST") return authLogout(request, env);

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

    if (path.startsWith("/api/admin/")) {
      if (!isAdmin(env, user.email)) return err(403, "forbidden");
      if (path === "/api/admin/suggestions" && method === "GET") return adminSuggestions(request, env);
      const m = path.match(/^\/api\/admin\/suggestions\/(\d+)$/);
      if (m && method === "POST") return adminReview(request, env, Number(m[1]));
    }
    return err(404, "not_found");
  } catch (e) {
    console.error("api error", path, e && e.stack || e);
    return err(500, "server_error");
  }
}
