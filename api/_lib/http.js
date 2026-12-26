
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

function origin(req) {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "");
  const proto = (req.headers["x-forwarded-proto"] || (local ? "http" : "https")).split(",")[0].trim();
  return `${proto}://${req.headers.host}`;
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i <= 0) continue;
    const value = part.slice(i + 1).trim();
    // Un cookie mal encodé (même d'un autre outil) ne doit pas provoquer une erreur 500.
    try { out[part.slice(0, i).trim()] = decodeURIComponent(value); } catch { out[part.slice(0, i).trim()] = value; }
  }
  return out;
}

function cookie(req, name, value, maxAge) {
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "");
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${local ? "" : "; Secure"}`;
}

function assertSameOrigin(req) {
  const o = req.headers.origin;
  if (!o || o !== origin(req)) throw new HttpError(403, "Origine refusée");
  if (!/^application\/json/i.test(req.headers["content-type"] || "")) throw new HttpError(415, "JSON attendu");
}

// Une clé « toString » ou « valueOf » fait planter String(...) : on la refuse dès l'entrée.
function unsafe(v, depth = 0) {
  if (!v || typeof v !== "object") return false;
  if (depth > 20) return true;
  return Object.keys(v).some((k) => k === "toString" || k === "valueOf" || unsafe(v[k], depth + 1));
}

function body(req) {
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== "object" || unsafe(b)) throw new HttpError(400, "Corps JSON invalide");
  return b;
}

function route(methods, fn) {
  return async (req, res) => {
    try {
      if (!methods.includes(req.method)) {
        res.setHeader("Allow", methods.join(", "));
        throw new HttpError(405, "Méthode non autorisée");
      }
      if (req.method !== "GET") assertSameOrigin(req);
      await fn(req, res);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error("[API]", e && e.stack || e);
      send(res, 500, { error: "Erreur serveur" });
    }
  };
}

module.exports = { HttpError, send, origin, parseCookies, cookie, body, route };
