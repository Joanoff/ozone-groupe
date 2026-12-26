const base = require("./turso");
const store = require("./admindb");
const session = require("./session");
const admins = require("./admins");
const devcenter = require("./devcenter-export");
const { HttpError, send, body, cookie } = require("./http");

const now = () => Math.floor(Date.now() / 1000);
let ready = null;

async function database() {
  if (!store.configured()) throw new HttpError(503, "La base des comptes n'est pas configurée");
  const db = await store.db();
  if (!ready) ready = db.transaction([
    [`CREATE TABLE IF NOT EXISTS account_profiles (user_id TEXT PRIMARY KEY, username TEXT NOT NULL,
       email TEXT NOT NULL, timezone TEXT NOT NULL, updated_at INTEGER NOT NULL)`, []],
    [`CREATE TABLE IF NOT EXISTS account_activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL,
       at INTEGER NOT NULL, action TEXT NOT NULL, device TEXT)`, []],
    [`CREATE TABLE IF NOT EXISTS profile_public (user_id TEXT PRIMARY KEY, public INTEGER NOT NULL,
       username TEXT NOT NULL, avatar TEXT, managed INTEGER NOT NULL DEFAULT 0)`, []],
    ["CREATE INDEX IF NOT EXISTS idx_account_activity ON account_activity (user_id, id)", []],
  ]).catch((e) => { ready = null; throw e; });
  await ready;
  return db;
}

async function record(userId, action, req) {
  try {
    const db = await database();
    await db.execute("INSERT INTO account_activity (user_id, at, action, device) VALUES (?, ?, ?, ?)",
      [String(userId), now(), action, session.device(req)]);
  } catch (e) { console.error("[compte]", e.message); }
}

async function profile(userId) {
  if (!store.configured()) return null;
  const db = await database();
  const [p] = await db.query("SELECT username, email, timezone FROM account_profiles WHERE user_id = ?", [String(userId)]);
  return p || null;
}

// Remplit l'e-mail avec celui de Discord (vérifié), sans écraser une adresse déjà enregistrée.
async function fillEmail(user) {
  if (!user.email || !user.verified || !store.configured()) return;
  try {
    const db = await database();
    await db.execute("INSERT INTO account_profiles (user_id, username, email, timezone, updated_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(user_id) DO NOTHING", [String(user.id), user.username, user.email, "Europe/Paris", now()]);
  } catch (e) { console.error("[compte]", e.message); }
}

// Privé par défaut : sans ligne en base, le profil n'est visible que par son propriétaire.
async function sharing(userId) {
  if (!store.configured()) return null;
  const db = await database();
  const [r] = await db.query("SELECT public, username, avatar, managed FROM profile_public WHERE user_id = ?", [String(userId)]);
  return r || null;
}

// Copie ce qu'il faut pour afficher le profil quand son propriétaire n'est pas connecté.
// isPublic à null : on rafraîchit la copie sans toucher à la visibilité.
async function share(s, isPublic) {
  const db = await database();
  const p = await profile(s.userId);
  const managed = s.guilds.filter((g) => g.manage).length;
  const values = [String(s.userId), isPublic ? 1 : 0, (p && p.username) || s.username, s.avatar || null, managed];
  await db.execute("INSERT INTO profile_public (user_id, public, username, avatar, managed) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT(user_id) DO UPDATE SET username = excluded.username, avatar = excluded.avatar, managed = excluded.managed" +
    (isPublic === null ? "" : ", public = excluded.public"), values);
}

async function overview(s) {
  const db = await database();
  const uid = String(s.userId);
  const [p, activity, sessions, shared] = await Promise.all([
    profile(uid),
    db.query("SELECT at, action, device FROM account_activity WHERE user_id = ? ORDER BY id DESC LIMIT 30", [uid]),
    session.list(uid, s.id),
    sharing(uid),
  ]);
  return { id: uid, public: !!(shared && shared.public), profile: p || { username: s.username, email: "", timezone: "Europe/Paris" }, activity, sessions };
}

async function exportData(s) {
  const db = await database();
  const uid = String(s.userId), num = base.int(uid);
  const playlists = await base.query("SELECT * FROM playlists WHERE created_by = ?", [num]);
  const tracks = await base.query("SELECT * FROM playlist_tracks WHERE playlist_id IN (SELECT id FROM playlists WHERE created_by = ?) ORDER BY playlist_id, position", [num]);
  const [p, activity, sessions, reads, logs] = await Promise.all([
    profile(uid),
    db.query("SELECT at, action, device FROM account_activity WHERE user_id = ? ORDER BY id", [uid]),
    session.list(uid, s.id),
    db.query("SELECT last_id FROM notification_reads WHERE user_id = ?", [uid]),
    db.query("SELECT at, guild_id, action, detail FROM admin_logs WHERE actor_id = ? ORDER BY id", [uid]),
  ]);
  return {
    exportedAt: new Date().toISOString(),
    discord: { id: uid, username: s.username, avatar: s.avatar, guilds: s.guilds },
    role: await admins.roleOf(uid), profile: p, publicProfile: await sharing(uid), sessions, activity, notificationReads: reads, journal: logs,
    devcenter: await devcenter.exportUser(uid),
    playlists: playlists.map((pl) => ({ ...pl, tracks: tracks.filter((t) => t.playlist_id === pl.id) })),
  };
}

async function erase(s) {
  const db = await database();
  const uid = String(s.userId), num = base.int(uid);
  await base.transaction([
    ["DELETE FROM playlist_tracks WHERE playlist_id IN (SELECT id FROM playlists WHERE created_by = ?)", [num]],
    ["DELETE FROM playlists WHERE created_by = ?", [num]],
  ]);
  await db.transaction(["account_profiles", "account_activity", "notification_reads", "dash_sessions", "profile_public"]
    .map((t) => [`DELETE FROM ${t} WHERE user_id = ?`, [uid]]));
}

async function handle(req, res) {
  const s = await session.require(req);
  if (req.method === "GET") return send(res, 200, await overview(s));
  const b = body(req);
  if (b.action === "save") {
    const username = String(b.username || "").trim(), email = String(b.email || "").trim(), timezone = String(b.timezone || "");
    if (username.length < 2 || username.length > 32) throw new HttpError(400, "Nom d'utilisateur : 2 à 32 caractères");
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "Adresse e-mail invalide");
    try { if (!timezone) throw new Error(); new Intl.DateTimeFormat("fr-FR", { timeZone: timezone }); }
    catch { throw new HttpError(400, "Fuseau horaire invalide"); }
    const db = await database();
    await db.execute("INSERT INTO account_profiles (user_id, username, email, timezone, updated_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(user_id) DO UPDATE SET username = excluded.username, email = excluded.email, timezone = excluded.timezone, updated_at = excluded.updated_at",
      [String(s.userId), username, email, timezone, now()]);
    await record(s.userId, "profile", req);
  } else if (b.action === "visibility") {
    if (typeof b.public !== "boolean") throw new HttpError(400, "Visibilité invalide");
    await share(s, b.public);
  } else if (b.action === "signout_others") {
    await session.destroyOthers(s.userId, s.id);
    await record(s.userId, "signout_others", req);
  } else if (b.action === "export") {
    await record(s.userId, "export", req);
    return send(res, 200, await exportData(s));
  } else if (b.action === "delete") {
    if (b.confirm !== "SUPPRIMER") throw new HttpError(400, "Confirmation incorrecte");
    await erase(s);
    return send(res, 200, { ok: true }, { "Set-Cookie": cookie(req, session.COOKIE, "", 0) });
  } else throw new HttpError(400, "Action inconnue");
  send(res, 200, await overview(s));
}

module.exports = { fillEmail, handle, record, profile, sharing, share };
