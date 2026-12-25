const base = require("./turso");

const URL_ENV = "ADMIN_TURSO_DATABASE_URL", TOKEN_ENV = "ADMIN_TURSO_AUTH_TOKEN";
const configured = () => !!(base.read(URL_ENV) && base.read(TOKEN_ENV));

const DDL = [
  `CREATE TABLE IF NOT EXISTS staff_prefs (user_id TEXT PRIMARY KEY, email TEXT, sign INTEGER NOT NULL DEFAULT 0, reply_to INTEGER NOT NULL DEFAULT 0, alerts INTEGER NOT NULL DEFAULT 1)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_access (user_id TEXT PRIMARY KEY, perms TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admins (user_id TEXT PRIMARY KEY, username TEXT, added_by TEXT NOT NULL, added_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guild_prefs (guild_id TEXT PRIMARY KEY, assistance INTEGER NOT NULL, updated_by TEXT NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor_id TEXT NOT NULL,
     actor_name TEXT, guild_id TEXT, action TEXT NOT NULL, detail TEXT)`,
  "CREATE INDEX IF NOT EXISTS idx_admin_logs_guild ON admin_logs (guild_id, id)",
  `CREATE TABLE IF NOT EXISTS partners (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, name TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '', url TEXT, logo TEXT, discord_id TEXT, sort INTEGER NOT NULL DEFAULT 0,
     visible INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, type TEXT NOT NULL,
     title TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', url TEXT, guild_id TEXT, actor_id TEXT, ref TEXT)`,
  "CREATE INDEX IF NOT EXISTS idx_notifications_guild ON notifications (guild_id, id)",
  `CREATE TABLE IF NOT EXISTS notification_hidden (user_id TEXT NOT NULL, notif_id INTEGER NOT NULL, PRIMARY KEY (user_id, notif_id))`,
  `CREATE TABLE IF NOT EXISTS notification_reads (user_id TEXT PRIMARY KEY, last_id INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS bot_agents (bot TEXT PRIMARY KEY, state TEXT NOT NULL, exit_code INTEGER, seen_at INTEGER NOT NULL,
     cmd TEXT, cmd_id INTEGER, watched_at INTEGER)`,
  `CREATE TABLE IF NOT EXISTS bot_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, bot TEXT NOT NULL, at INTEGER NOT NULL,
     err INTEGER NOT NULL, line TEXT NOT NULL)`,
  "CREATE INDEX IF NOT EXISTS idx_bot_logs ON bot_logs (bot, id)",
  `CREATE TABLE IF NOT EXISTS bot_stats (bot TEXT PRIMARY KEY, data TEXT NOT NULL)`,
];

const client = () => base.forEnv(URL_ENV, TOKEN_ENV);

let ready = null, since = null;

async function addSince(c) {
  const cols = await c.query("PRAGMA table_info(partners)");
  if (cols.some((x) => x.name === "created_at")) return;
  await c.execute("ALTER TABLE partners ADD COLUMN created_at INTEGER").catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
  await c.execute("UPDATE partners SET created_at = updated_at WHERE created_at IS NULL");
}
async function addEmail(c) {
  const cols = await c.query("PRAGMA table_info(admins)");
  if (cols.some((x) => x.name === "email")) return;
  await c.execute("ALTER TABLE admins ADD COLUMN email TEXT").catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
}
async function db() {
  const c = client();
  if (!ready) ready = c.transaction(DDL.map((s) => [s, []])).catch((e) => { ready = null; throw e; });
  await ready;
  if (!since) since = Promise.all([addSince(c), addEmail(c)]).catch((e) => { since = null; throw e; });
  await since;
  return c;
}

module.exports = { configured, db };
