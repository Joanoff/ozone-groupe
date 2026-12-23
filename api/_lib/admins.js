// Rôles du panel admin, préférence d'assistance des serveurs et journal.
// Fondateurs : variable ADMIN_OWNER_IDS (identifiants Discord séparés par des virgules), non retirables depuis le site.
const store = require("./admindb");
const notifications = require("./notifications");

const founders = () => (process.env.ADMIN_OWNER_IDS || "").split(",").map((x) => x.trim()).filter((x) => /^\d{15,20}$/.test(x));
const now = () => Math.floor(Date.now() / 1000);

// "founder" | "admin" | null. Relu à chaque requête : un retrait est immédiat.
async function roleOf(userId) {
  if (!store.configured()) return null;
  if (founders().includes(String(userId))) return "founder";
  const db = await store.db();
  const rows = await db.query("SELECT 1 AS ok FROM admins WHERE user_id = ?", [String(userId)]);
  return rows.length ? "admin" : null;
}

// Assistance autorisée tant que le propriétaire du serveur ne l'a pas désactivée.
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
  // Intervention sur un serveur (hors simple consultation) : on prévient ses gestionnaires.
  // Une notification en échec ne doit jamais bloquer la modification.
  if (guildId && action !== "Consultation de la configuration")
    await notifications.assistance(actor, guildId, action).catch((e) => console.error("[notif]", e.message));
}

module.exports = { founders, roleOf, assistanceAllowed, setAssistance, log };
