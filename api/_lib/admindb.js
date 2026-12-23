// Base Turso « admin » : sessions du dashboard, admins, journal, préférences d'assistance et partenaires.
// Seul le site doit avoir son token (NE PAS le donner aux bots) : un bot compromis ne peut alors ni se nommer admin
// ni fabriquer une session.
const base = require("./turso");

const URL_ENV = "ADMIN_TURSO_DATABASE_URL", TOKEN_ENV = "ADMIN_TURSO_AUTH_TOKEN";
const configured = () => !!((process.env[URL_ENV] || "").trim() && (process.env[TOKEN_ENV] || "").trim());

const DDL = [
  `CREATE TABLE IF NOT EXISTS admins (user_id TEXT PRIMARY KEY, username TEXT, added_by TEXT NOT NULL, added_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS guild_prefs (guild_id TEXT PRIMARY KEY, assistance INTEGER NOT NULL, updated_by TEXT NOT NULL, updated_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS admin_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, actor_id TEXT NOT NULL,
     actor_name TEXT, guild_id TEXT, action TEXT NOT NULL, detail TEXT)`,
  "CREATE INDEX IF NOT EXISTS idx_admin_logs_guild ON admin_logs (guild_id, id)",
  `CREATE TABLE IF NOT EXISTS partners (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, name TEXT NOT NULL,
     description TEXT NOT NULL DEFAULT '', url TEXT, logo TEXT, discord_id TEXT, sort INTEGER NOT NULL DEFAULT 0,
     visible INTEGER NOT NULL DEFAULT 1, updated_at INTEGER NOT NULL)`,
];

const client = () => base.forEnv(URL_ENV, TOKEN_ENV);

let ready = null;
async function db() {
  const c = client();
  if (!ready) ready = c.transaction(DDL.map((s) => [s, []])).catch((e) => { ready = null; throw e; });
  await ready;
  return c;
}

module.exports = { configured, db };
