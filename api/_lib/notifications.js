// Notifications du site (cloche). Stockées dans la base admin.
// guild_id NULL = visible par tout le monde ; sinon seulement par les gestionnaires de ce serveur.
const store = require("./admindb");
const { HttpError } = require("./http");

const KEEP = 60 * 86400;      // une notification disparaît après 60 jours
const GROUP = 15 * 60;        // une même intervention n'est signalée qu'une fois par quart d'heure
const now = () => Math.floor(Date.now() / 1000);

// ref : identifiant facultatif (ex. "partner:12") pour éviter les doublons et pouvoir retirer la notification.
async function add({ type, title, message = "", url = null, guildId = null, actorId = null, ref = null }) {
  if (!store.configured()) return;
  const db = await store.db();
  await db.transaction([
    ["DELETE FROM notifications WHERE at < ?", [now() - KEEP]],
    ["INSERT INTO notifications (at, type, title, message, url, guild_id, actor_id, ref) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [now(), type, title, message, url, guildId && String(guildId), actorId && String(actorId), ref]],
  ]);
}

// Un assistant modifie la configuration d'un serveur.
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

// Les 30 dernières notifications visibles par ce membre.
async function list(session) {
  const db = await store.db();
  const managed = session.guilds.filter((g) => g.manage).map((g) => g.id);
  const scope = managed.length ? `guild_id IS NULL OR guild_id IN (${managed.map(() => "?").join(",")})` : "guild_id IS NULL";
  const rows = await db.query(
    `SELECT id, at, type, title, message, url, guild_id FROM notifications
     WHERE (${scope}) AND (actor_id IS NULL OR actor_id != ?) AND at > ? ORDER BY id DESC LIMIT 30`,
    [...managed, String(session.userId), now() - KEEP]);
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

// Annonce écrite à la main depuis le panel admin (catégorie « Autres »).
async function announce(b) {
  const title = String(b.title ?? "").replace(/\s+/g, " ").trim();
  const message = String(b.message ?? "").trim();
  const url = String(b.url ?? "").trim() || null;
  if (!title || title.length > 80) throw new HttpError(400, "Titre : 1 à 80 caractères");
  if (message.length > 300) throw new HttpError(400, "Message : 300 caractères maximum");
  // Page du site (/…) ou lien https uniquement.
  if (url && (url.length > 500 || !/^(\/(?![\/\\])|https:\/\/)/.test(url))) throw new HttpError(400, "Lien : « /page » ou « https://… »");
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
