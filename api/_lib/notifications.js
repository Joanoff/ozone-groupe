const store = require("./admindb");
const { HttpError } = require("./http");

const KEEP = 60 * 86400;
const GROUP = 15 * 60;
const now = () => Math.floor(Date.now() / 1000);

async function add({ type, title, message = "", url = null, guildId = null, actorId = null, ref = null }) {
  if (!store.configured()) return;
  const db = await store.db();
  await db.transaction([
    ["DELETE FROM notifications WHERE at < ?", [now() - KEEP]],
    ["INSERT INTO notifications (at, type, title, message, url, guild_id, actor_id, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [now(), type, title, message, url, guildId && String(guildId), actorId && String(actorId), ref]],
  ]);
}

async function assistance(actor, guildId, action) {
  const db = await store.db();
  const message = `${actor.username || "Un assistant"} est intervenu sur : ${action}.`;
  const [recent] = await db.query("SELECT 1 AS ok FROM notifications WHERE guild_id = ? AND message = ? AND at > ?",
    [String(guildId), message, now() - GROUP]);
  if (recent) return;
  await add({ type: "assistance", title: "Intervention de l'assistance", message,
    url: `/dashboard/assistance/${guildId}`, guildId, actorId: actor.userId });
}

const PARTNER_TITLES = {
  partenaire: "Nouveau partenariat",
  collaborateur: "Nouveau collaborateur",
  bot: "Nouveau bot collaborateur",
};

async function partner({ id, type, name }) {
  await add({ type, title: PARTNER_TITLES[type], message: `${name} est maintenant disponible.`, url: "/partenaires", ref: `partner:${id}` });
}

async function removeRef(ref) {
  const db = await store.db();
  await db.execute("DELETE FROM notifications WHERE ref = ?", [ref]);
}

async function list(session) {
  const db = await store.db();
  const managed = session.guilds.filter((g) => g.manage).map((g) => g.id);
  const scope = managed.length ? `guild_id IS NULL OR guild_id IN (${managed.map(() => "?").join(",")})` : "guild_id IS NULL";
  const rows = await db.query(
    `SELECT id, at, type, title, message, url, guild_id FROM notifications
     WHERE (${scope}) AND (actor_id IS NULL OR actor_id != ?) AND at > ?
       AND id NOT IN (SELECT notif_id FROM notification_hidden WHERE user_id = ?)
     ORDER BY id DESC LIMIT 30`,
    [...managed, String(session.userId), now() - KEEP, String(session.userId)]);
  const [read] = await db.query("SELECT last_id FROM notification_reads WHERE user_id = ?", [String(session.userId)]);
  const last = read ? Number(read.last_id) : 0;
  const names = new Map(session.guilds.map((g) => [g.id, g.name]));
  return rows.map(({ guild_id, ...n }) => ({ ...n, guild: guild_id ? names.get(String(guild_id)) || null : null, unread: n.id > last }));
}

async function markRead(userId, lastId) {
  if (!Number.isSafeInteger(lastId) || lastId < 0) throw new HttpError(400, "Valeur invalide");
  const db = await store.db();
  await db.execute(
    "INSERT INTO notification_reads (user_id, last_id) VALUES (?, ?) " +
    "ON CONFLICT(user_id) DO UPDATE SET last_id = MAX(last_id, excluded.last_id)", [String(userId), lastId]);
}

async function announce(b) {
  const title = String(b.title ?? "").replace(/\s+/g, " ").trim();
  const message = String(b.message ?? "").trim();
  const url = String(b.url ?? "").trim() || null;
  if (!title || title.length > 80) throw new HttpError(400, "Titre : 1 à 80 caractères");
  if (message.length > 300) throw new HttpError(400, "Message : 300 caractères maximum");
  // Les navigateurs ignorent tabulations et retours à la ligne : « /\t/site » deviendrait « //site ».
  if (url && (url.length > 500 || /[\s\x00-\x1f\\]/.test(url) || !/^(\/(?![\/\\])|https:\/\/)/.test(url))) throw new HttpError(400, "Lien : « /page » ou « https://… »");
  await add({ type: "annonce", title, message, url });
  return title;
}

async function announcements() {
  const db = await store.db();
  return db.query("SELECT id, at, title, message FROM notifications WHERE type = 'annonce' ORDER BY id DESC LIMIT 30");
}

async function remove(id) {
  const db = await store.db();
  const [n] = await db.query("SELECT title FROM notifications WHERE id = ? AND type = 'annonce'", [Number(id)]);
  if (!n) throw new HttpError(404, "Annonce introuvable");
  await db.execute("DELETE FROM notifications WHERE id = ?", [Number(id)]);
  return n.title;
}

module.exports = { add, assistance, partner, removeRef, list, markRead, announce, announcements, remove };
