// Contrôle des bots depuis /admin. Le site ne touche pas aux machines : sur chaque hébergement, un « lanceur »
// (dossier lanceur/) appelle le site, envoie l'état et la console, et récupère l'ordre en attente.
// Le lanceur ne reçoit aucun token de base de données : seulement le secret BOT_AGENT_SECRET.
const crypto = require("crypto");
const store = require("./admindb");
const { HttpError } = require("./http");

const BOTS = { player1: "Player 1", player2: "Player 2", protect: "Protect", manager: "Manager", devcenter: "Devcenter" };
const ACTIONS = { start: "Démarrage", stop: "Arrêt", restart: "Rechargement" };
const STATES = new Set(["running", "stopped", "crashed"]);
const OFFLINE_AFTER = 90;   // secondes sans nouvelle : lanceur injoignable
const KEEP_LINES = 600;     // lignes de console gardées par bot
const FAST = 3, SLOW = 30;  // rythme du lanceur : rapide seulement quand quelqu'un regarde (quota Vercel)
const now = () => Math.floor(Date.now() / 1000);

function check(bot) {
  if (!Object.hasOwn(BOTS, bot)) throw new HttpError(400, "Bot inconnu");
  return bot;
}

function authorize(req) {
  const secret = (process.env.BOT_AGENT_SECRET || "").trim();
  if (secret.length < 32) throw new HttpError(503, "BOT_AGENT_SECRET manquant ou trop court (32 caractères minimum)");
  const hash = (v) => crypto.createHash("sha256").update(v).digest();
  if (!crypto.timingSafeEqual(hash(req.headers.authorization || ""), hash(`Bearer ${secret}`)))
    throw new HttpError(401, "Secret du lanceur invalide");
}

// Mesures envoyées par le lanceur : uniquement des nombres positifs, le reste vaut null.
const STATS = ["up", "cpu", "cpu_max", "mem", "mem_max", "disk", "disk_max"];
const clean = (s) => JSON.stringify(Object.fromEntries(STATS.map((k) => [k, s && Number.isFinite(s[k]) && s[k] >= 0 ? s[k] : null])));

// Appel du lanceur : { bot, state, exit_code, ack, stats, lines: [[horodatage, erreur 0/1, texte]] }
async function sync(req, b) {
  authorize(req);
  const bot = check(b.bot);
  if (!STATES.has(b.state)) throw new HttpError(400, "État invalide");
  const db = await store.db();
  const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 200);
  const stmts = [[
    "INSERT INTO bot_agents (bot, state, exit_code, seen_at) VALUES (?, ?, ?, ?) " +
    "ON CONFLICT(bot) DO UPDATE SET state = excluded.state, exit_code = excluded.exit_code, seen_at = excluded.seen_at",
    [bot, b.state, Number.isInteger(b.exit_code) ? b.exit_code : null, now()]]];
  if (b.stats) stmts.push(["INSERT INTO bot_stats (bot, data) VALUES (?, ?) ON CONFLICT(bot) DO UPDATE SET data = excluded.data", [bot, clean(b.stats)]]);
  if (Number.isSafeInteger(b.ack)) stmts.push(["UPDATE bot_agents SET cmd = NULL WHERE bot = ? AND cmd_id = ?", [bot, b.ack]]);
  for (const l of lines) {
    if (!Array.isArray(l)) continue;
    stmts.push(["INSERT INTO bot_logs (bot, at, err, line) VALUES (?, ?, ?, ?)",
      [bot, Number.isInteger(l[0]) ? l[0] : now(), l[1] ? 1 : 0, String(l[2] ?? "").slice(0, 1000)]]);
  }
  if (lines.length) stmts.push(["DELETE FROM bot_logs WHERE bot = ? AND id <= (SELECT id FROM bot_logs WHERE bot = ? ORDER BY id DESC LIMIT 1 OFFSET ?)",
    [bot, bot, KEEP_LINES]]);
  await db.transaction(stmts);
  const [r] = await db.query("SELECT cmd, cmd_id, watched_at FROM bot_agents WHERE bot = ?", [bot]);
  return {
    command: r.cmd ? { id: Number(r.cmd_id), action: r.cmd } : null,
    wait: r.cmd || now() - Number(r.watched_at || 0) < 30 ? FAST : SLOW,
  };
}

// Lecture par le panel : état de tous les bots, + nouvelles lignes de console si un bot est ouvert.
async function status(bot, after) {
  if (bot) check(bot);
  const db = await store.db();
  await db.execute("UPDATE bot_agents SET watched_at = ?", [now()]);
  const rows = await db.query("SELECT bot, state, exit_code, seen_at, cmd FROM bot_agents");
  const byBot = new Map(rows.map((r) => [r.bot, r]));
  const stats = new Map((await db.query("SELECT bot, data FROM bot_stats")).map((r) => [r.bot, JSON.parse(r.data)]));
  const from = Number.isSafeInteger(after) && after > 0 ? after : 0;
  const logs = bot ? await db.query("SELECT id, at, err, line FROM bot_logs WHERE bot = ? AND id > ? ORDER BY id DESC LIMIT 300", [bot, from]) : [];
  return {
    bots: Object.entries(BOTS).map(([id, name]) => {
      const r = byBot.get(id);
      const online = !!r && now() - Number(r.seen_at) < OFFLINE_AFTER;
      return { id, name, state: online ? r.state : r ? "offline" : "none", exit_code: r ? r.exit_code : null,
        seen_at: r ? Number(r.seen_at) : null, pending: online ? r.cmd || null : null, stats: online ? stats.get(id) || null : null };
    }),
    logs: logs.reverse(),
  };
}

async function command(bot, action) {
  check(bot);
  if (!Object.hasOwn(ACTIONS, action)) throw new HttpError(400, "Ordre inconnu");
  const db = await store.db();
  // Refusé si le lanceur est injoignable : un vieil ordre ne doit pas s'exécuter des heures plus tard.
  const r = await db.execute("UPDATE bot_agents SET cmd = ?, cmd_id = ? WHERE bot = ? AND seen_at > ?",
    [action, Date.now(), bot, now() - OFFLINE_AFTER]);
  if (!r.changed) throw new HttpError(409, `Le lanceur de ${BOTS[bot]} est injoignable`);
  return { name: BOTS[bot], label: ACTIONS[action] };
}

module.exports = { sync, status, command };
