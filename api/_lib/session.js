const crypto = require("crypto");
const base = require("./turso");
const livePerms = require("./live-perms");
const store = require("./admindb");

const database = () => (store.configured() ? store.db() : Promise.resolve(base));
const { HttpError, parseCookies } = require("./http");

const COOKIE = "ozone_session";
const TTL = 7 * 24 * 3600;
let ready = null;

function ensureSchema() {
  if (!ready) {
    ready = database().then(async (db) => {
      await db.transaction([
        [`CREATE TABLE IF NOT EXISTS dash_sessions (
            id TEXT PRIMARY KEY, user_id TEXT NOT NULL, username TEXT NOT NULL, avatar TEXT,
            guilds TEXT NOT NULL, expires_at INTEGER NOT NULL)`, []],
      ]);
      const cols = (await db.query("PRAGMA table_info(dash_sessions)")).map((c) => c.name);
      for (const [n, t] of [["device", "TEXT"], ["created_at", "INTEGER"], ["seen_at", "INTEGER"]])
        if (!cols.includes(n)) await db.execute(`ALTER TABLE dash_sessions ADD COLUMN ${n} ${t}`).catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
      return db;
    }).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

function device(req) {
  const ua = String((req && req.headers["user-agent"]) || "");
  const pick = (list) => (list.find(([re]) => re.test(ua)) || [])[1];
  const browser = pick([[/Edg/, "Edge"], [/OPR/, "Opera"], [/Firefox/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]) || "Navigateur inconnu";
  const os = pick([[/Windows/, "Windows"], [/Android/, "Android"], [/iPhone|iPad/, "iOS"], [/Mac OS/, "macOS"], [/Linux/, "Linux"]]);
  return os ? `${browser} sur ${os}` : browser;
}

async function list(userId, currentId) {
  const db = await ensureSchema();
  const rows = await db.query("SELECT id, device, created_at, seen_at FROM dash_sessions WHERE user_id = ? AND expires_at > ? ORDER BY seen_at DESC",
    [String(userId), Math.floor(Date.now() / 1000)]);
  return rows.map((r) => ({ current: r.id === currentId, device: r.device || "Appareil inconnu", createdAt: r.created_at, seenAt: r.seen_at }));
}

async function destroyOthers(userId, currentId) {
  const db = await ensureSchema();
  await db.execute("DELETE FROM dash_sessions WHERE user_id = ? AND id <> ?", [String(userId), currentId]);
}

async function create(user, guilds, req) {
  const db = await ensureSchema();
  const id = crypto.randomBytes(32).toString("hex");
  const now = Math.floor(Date.now() / 1000);
  await db.transaction([
    ["DELETE FROM dash_sessions WHERE expires_at < ?", [now]],
    ["INSERT INTO dash_sessions (id, user_id, username, avatar, guilds, expires_at, device, created_at, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [id, user.id, user.username, user.avatar || null, JSON.stringify(guilds), now + TTL, device(req), now, now]],
  ]);
  return id;
}

async function get(req) {
  const id = parseCookies(req)[COOKIE];
  if (!id || !/^[0-9a-f]{64}$/.test(id)) return null;
  const db = await ensureSchema();
  const rows = await db.query("SELECT * FROM dash_sessions WHERE id = ? AND expires_at > ?",
    [id, Math.floor(Date.now() / 1000)]);
  if (!rows.length) return null;
  const r = rows[0];
  const t = Math.floor(Date.now() / 1000);
  if (!r.seen_at || t - r.seen_at > 300)
    await db.execute("UPDATE dash_sessions SET seen_at = ?, device = ? WHERE id = ?", [t, device(req), id]);
  const saved = JSON.parse(r.guilds).map((g) => ({ ...g, manage: g.manage !== false }));
  const guilds = await livePerms.refresh(req, r.user_id, saved);
  return { id, userId: r.user_id, username: r.username, avatar: r.avatar, guilds };
}

async function destroy(id) {
  const db = await ensureSchema();
  await db.execute("DELETE FROM dash_sessions WHERE id = ?", [id]);
}

async function require_(req) {
  const s = await get(req);
  if (!s) throw new HttpError(401, "Non connecté");
  return s;
}

function guildOf(session, guildId) {
  if (!/^\d{15,20}$/.test(String(guildId || ""))) throw new HttpError(400, "Serveur invalide");
  const g = session.guilds.find((x) => x.id === String(guildId));
  if (!g) throw new HttpError(403, "Tu n'es pas membre de ce serveur");
  return g;
}

function manageOf(session, guildId) {
  const g = guildOf(session, guildId);
  if (!g.manage) throw new HttpError(403, "Réservé aux gestionnaires du serveur");
  return g;
}

module.exports = { COOKIE, TTL, device, list, destroyOthers, create, get, destroy, require: require_, guildOf, manageOf };
