const store = require("./admindb");
const main = require("./turso");
const admins = require("./admins");
const stats = require("./stats");
const discord = require("./discord");
const { HttpError } = require("./http");

const BOTS = { "Player 1": "DISCORD_BOT_TOKEN", "Player 2": "PLAYER2_BOT_TOKEN", "Devcenter": "DEVCENTER_BOT_TOKEN", "Protect": "PROTECT_BOT_TOKEN" };
const STATUS = ["ouvert", "en_cours", "resolu"];
const now = () => Math.floor(Date.now() / 1000);

let ready = null;
async function db() {
  const c = await store.db();
  if (!ready) ready = c.execute(`CREATE TABLE IF NOT EXISTS support_tickets (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
    guild_id TEXT, status TEXT NOT NULL, assignee TEXT, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`)
    .catch((e) => { ready = null; throw e; });
  await ready;
  return c;
}

async function servers() {
  return Promise.all(Object.entries(BOTS).map(async ([name, env]) => {
    const r = await discord.botGuildStats(env).catch(() => null);
    return { name, servers: r ? r.servers : null, members: r ? r.members : null };
  }));
}

async function usage() {
  try {
    await stats.ensure();
    const days = Array.from({ length: 14 }, (_, i) => stats.dayKey(now() - (13 - i) * 86400));
    const rows = await main.query("SELECT day, SUM(tracks) AS tracks, SUM(commands) AS commands, SUM(messages) AS messages, SUM(joins) AS joins, SUM(leaves) AS leaves, SUM(voice_seconds) AS voice FROM stats_daily WHERE day >= ? GROUP BY day", [days[0]]);
    const byDay = new Map(rows.map((r) => [r.day, r]));
    return days.map((day) => {
      const r = byDay.get(day) || {};
      const n = (k) => Number(r[k] || 0);
      return { day, tracks: n("tracks"), commands: n("commands"), messages: n("messages"), joins: n("joins"), leaves: n("leaves"), voice: Math.round(n("voice") / 360) / 10 };
    });
  } catch (e) {
    console.error("[panel] statistiques :", e.message);
    return null;
  }
}

// Chaque donnée n'est envoyée que si l'admin a la rubrique correspondante.
async function overview(perms) {
  const c = await db();
  return {
    bots: await servers(),
    tickets: admins.canView(perms, "suivi") ? await c.query("SELECT status, COUNT(*) AS n FROM support_tickets GROUP BY status") : null,
    logs: admins.canView(perms, "journal") ? await c.query("SELECT at, actor_name, action FROM admin_logs ORDER BY id DESC LIMIT 5") : null,
  };
}

const statistics = async () => ({ bots: await servers(), days: await usage() });

async function tickets() {
  const c = await db();
  return { tickets: await c.query("SELECT * FROM support_tickets ORDER BY status = 'resolu', updated_at DESC LIMIT 100") };
}

async function save(b, s) {
  const c = await db();
  const title = String(b.title || "").trim().slice(0, 120);
  const guild = String(b.guild_id || "").trim();
  const note = String(b.note || "").trim().slice(0, 2000);
  if (!title || !STATUS.includes(b.status) || (guild && !/^\d{15,20}$/.test(guild))) throw new HttpError(400, "Titre, statut ou ID de serveur invalide");
  const assignee = b.take ? String(s.username || s.userId) : b.assignee ? String(b.assignee).slice(0, 80) : null;
  const values = [title, guild || null, b.status, assignee, note, now()];
  if (b.id) await c.execute("UPDATE support_tickets SET title = ?, guild_id = ?, status = ?, assignee = ?, note = ?, updated_at = ? WHERE id = ?", [...values, Number(b.id)]);
  else await c.execute("INSERT INTO support_tickets (title, guild_id, status, assignee, note, updated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", [...values, now()]);
  return title;
}

async function remove(id) {
  const c = await db();
  await c.execute("DELETE FROM support_tickets WHERE id = ?", [Number(id)]);
}

module.exports = { overview, statistics, tickets, save, remove };
