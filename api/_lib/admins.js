const config = require("./config");
const store = require("./admindb");
const notifications = require("./notifications");

const founders = () => config.ADMIN_OWNER_IDS;
const now = () => Math.floor(Date.now() / 1000);

async function roleOf(userId) {
  if (!store.configured()) return null;
  if (founders().includes(String(userId))) return "founder";
  const db = await store.db();
  const rows = await db.query("SELECT 1 AS ok FROM admins WHERE user_id = ?", [String(userId)]);
  return rows.length ? "admin" : null;
}

const SECTIONS = ["ressources", "vue-ensemble", "statistiques", "suivi", "assistance", "mails", "partenariats", "annonces", "equipe", "journal"];
// Accès d'un admin sans réglage enregistré.
const DEFAULTS = ["vue-ensemble", "statistiques", "assistance", "suivi", "equipe", "journal"];

// "mails" = voir et modifier, "mails:voir" = lecture seule (certaines rubriques sont tout ou rien).
const NO_READ = ["assistance", "partenariats", "annonces"];
const canEdit = (perms, section) => perms.includes(section);
const canView = (perms, section) => perms.includes(section) || perms.includes(`${section}:voir`);
const clean = (perms) => SECTIONS.map((s) => (canEdit(perms, s) ? s : !NO_READ.includes(s) && canView(perms, s) ? `${s}:voir` : null)).filter(Boolean);

function parsePerms(text) {
  try { return clean(JSON.parse(text).map((s) => (s === "apercu" ? "vue-ensemble" : s))); } catch { return []; }
}

async function permsOf(userId) {
  const role = await roleOf(userId);
  if (role === "founder") return SECTIONS;
  if (!role) return [];
  const db = await store.db();
  const [r] = await db.query("SELECT perms FROM admin_access WHERE user_id = ?", [String(userId)]);
  return r ? parsePerms(r.perms) : DEFAULTS;
}

async function accessList(userIds) {
  const db = await store.db();
  const rows = await db.query("SELECT user_id, perms FROM admin_access");
  const saved = new Map(rows.map((r) => [String(r.user_id), parsePerms(r.perms)]));
  return Object.fromEntries(userIds.map((id) => [String(id), saved.get(String(id)) || DEFAULTS]));
}

async function setPerms(userId, perms) {
  const db = await store.db();
  const saved = clean(perms);
  await db.execute("INSERT INTO admin_access (user_id, perms) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET perms = excluded.perms",
    [String(userId), JSON.stringify(saved)]);
  return saved;
}

async function assistanceAllowed(guildId) {
  const db = await store.db();
  const [r] = await db.query("SELECT assistance FROM guild_prefs WHERE guild_id = ?", [String(guildId)]);
  return r ? !!r.assistance : true;
}

async function setAssistance(guildId, allowed, userId) {
  const db = await store.db();
  await db.execute(
    "INSERT INTO guild_prefs (guild_id, assistance, updated_by, updated_at) VALUES (?, ?, ?, ?) " +
    "ON CONFLICT(guild_id) DO UPDATE SET assistance = excluded.assistance, updated_by = excluded.updated_by, updated_at = excluded.updated_at",
    [String(guildId), allowed ? 1 : 0, String(userId), now()]);
}

async function log(actor, guildId, action, detail) {
  const db = await store.db();
  await db.execute("INSERT INTO admin_logs (at, actor_id, actor_name, guild_id, action, detail) VALUES (?, ?, ?, ?, ?, ?)",
    [now(), String(actor.userId), actor.username || null, guildId ? String(guildId) : null, action,
      detail === undefined ? null : JSON.stringify(detail).slice(0, 8000)]);
  if (guildId && action !== "Consultation de la configuration")
    await notifications.assistance(actor, guildId, action).catch((e) => console.error("[notif]", e.message));
}

module.exports = { canView, canEdit, founders, roleOf, permsOf, accessList, setPerms, assistanceAllowed, setAssistance, log };
