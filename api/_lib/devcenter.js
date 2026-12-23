// Devcenter (gros bot multi-modules) : lecture et réglages depuis le dashboard.
//
// Particularités du bot (voir src/bot/db/schema.ts) :
//  - sa base Turso est À PART de celle du site (les noms de tables se recoupent : « guilds » existe des deux côtés)
//    → variables DEVCENTER_TURSO_DATABASE_URL / DEVCENTER_TURSO_AUTH_TOKEN ;
//  - toutes les lignes sont scopées par bot_id, et les identifiants Discord y sont stockés en TEXTE (pas en entier) ;
//  - le bot relit sa configuration au plus toutes les 5 s (cache de configStore) : un réglage s'applique donc en quelques secondes.
//
// Variables d'environnement : DEVCENTER_BOT_TOKEN (présence du bot, noms des membres, rôles et salons),
// DEVCENTER_BOT_ID (bot_id dans la base ; par défaut l'application « PTB Devcenter »).
const base = require("./turso");
const session = require("./session");
const access = require("./access");
const admins = require("./admins");
const discord = require("./discord");
const { HttpError, send } = require("./http");

const TOKEN_ENV = "DEVCENTER_BOT_TOKEN";
const botId = () => (process.env.DEVCENTER_BOT_ID || "1584149702289661982").trim();

function database() {
  try {
    return base.forEnv("DEVCENTER_TURSO_DATABASE_URL", "DEVCENTER_TURSO_AUTH_TOKEN");
  } catch (e) {
    throw new HttpError(503, "Devcenter n'est pas encore relié au site : ajoute DEVCENTER_TURSO_DATABASE_URL et DEVCENTER_TURSO_AUTH_TOKEN (la base du bot) dans les variables d'environnement.");
  }
}

// Gestionnaire du serveur (Administrateur ou Gérer le serveur) + Devcenter présent sur le serveur.
async function authorize(req, id) {
  const s = await session.require(req);
  const { assist } = await access.manage(req, s, id);
  if ((await discord.botIn(id, TOKEN_ENV)) === false) throw new HttpError(409, "Devcenter n'est pas sur ce serveur");
  return { s, assist, gid: String(id), db: database(), bot: botId() };
}

// Une table absente (bot jamais lancé sur cette base) n'est pas une panne : on renvoie null.
async function safe(db, sql, args) {
  try { return await db.query(sql, args); }
  catch (e) { if (/no such (table|column)/i.test(e.message)) return null; throw e; }
}
const one = async (db, sql, args) => { const r = await safe(db, sql, args); return r && r[0] ? r[0] : null; };
const count = async (db, sql, args) => { const r = await one(db, sql, args); return r ? Number(r.n) || 0 : 0; };
const flags = (row, keys) => { if (!row) return null; const o = { ...row }; keys.forEach((k) => { o[k] = !!o[k]; }); return o; };
const str = (v) => (v == null ? null : String(v));

// Noms des membres (classement des niveaux) : lecture directe chez Discord, en parallèle. Sans token : on garde l'identifiant.
async function memberNames(gid, ids) {
  const token = (process.env[TOKEN_ENV] || "").trim();
  const out = {};
  if (!token || !ids.length) return out;
  const res = await Promise.allSettled(ids.map((uid) =>
    discord.call(`/guilds/${gid}/members/${uid}`, { headers: { Authorization: `Bot ${token}` } })));
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const m = r.value, u = m.user || {};
    out[ids[i]] = m.nick || u.global_name || u.username || null;
  });
  return out;
}

// GET /api/settings?scope=devcenter&id=… : tout ce qu'affichent les onglets Devcenter, en une requête.
async function get(req, res) {
  const id = new URL(req.url, "http://x").searchParams.get("id");
  const { gid, db, bot } = await authorize(req, id);
  const w = [bot, gid];
  const cfg = (table, cols) => one(db, `SELECT ${cols} FROM ${table} WHERE bot_id = ? AND guild_id = ?`, w);
  const has = async (table) => !!(await one(db, `SELECT 1 AS ok FROM ${table} WHERE bot_id = ? AND guild_id = ?`, w));
  const n = (table, extra = "") => count(db, `SELECT COUNT(*) AS n FROM ${table} WHERE bot_id = ? AND guild_id = ?${extra}`, w);

  const [guildRow, moderation, blacklist, levels, captcha, logs, antiraid, tickets, giveawayCfg,
    cases, warnings, recent, blEntries, lvMembers, top, tkOpen, tkTotal, gwActive, gwTotal,
    xInvites, xPartner, xJ2c, xAero, xRules, xStaff, xInfo, xHoraire, xRoles, catalog] = await Promise.all([
    cfg("guilds", "prefix"),
    cfg("moderation_configs", "log_channel_id, mute_role_id, warn_expiry_days, case_counter, warning_counter"),
    cfg("blacklist_configs", "enabled, punishment, duration, log_channel"),
    cfg("levels_configs", "enabled, xp_min, xp_max, cooldown, notify_enabled, notify_channel_id, notify_message, stack_roles"),
    cfg("captcha_configs", "enabled, channel_id, role_id, timeout, max_attempts, kick_on_fail, ignore_bots"),
    cfg("logs_configs", "enabled, channel_id, ignore_bots"),
    cfg("antiraid_configs", "enabled, mode, raid_mode, log_channel"),
    cfg("tickets_configs", TK_COLS),
    cfg("giveaway_configs", "default_channel_id, default_winner_count, required_role_id"),
    n("mod_cases"),
    n("mod_warnings"),
    safe(db, "SELECT case_id, action, username, moderator_username, reason, status, started_at FROM mod_cases WHERE bot_id = ? AND guild_id = ? ORDER BY case_id DESC LIMIT 15", w),
    n("blacklist_entries"),
    n("levels_users"),
    safe(db, "SELECT user_id, xp, level FROM levels_users WHERE bot_id = ? AND guild_id = ? ORDER BY xp DESC LIMIT 10", w),
    n("tickets_records", " AND closed_at IS NULL"),
    n("tickets_records"),
    n("giveaways", " AND ended = 0 AND cancelled = 0"),
    n("giveaways"),
    has("invitations_configs"), has("partnership_configs"), has("j2c_configs"), has("aeroport_configs"), has("rules_configs"),
    has("stafflist_configs"), has("information_panel_configs"), has("message_horaire_configs"),
    n("reactionrole_panels"),
    discord.guildCatalog(id, TOKEN_ENV),
  ]);

  // Réglages bruts de chaque module à formulaire (un onglet par module côté site) : uniquement les colonnes modifiables.
  const forms = {};
  await Promise.all(Object.keys(MODULES).map(async (key) => {
    const spec = MODULES[key];
    forms[key] = await cfg(spec.table, Object.keys(spec.cols).concat(spec.toggle ? ["enabled"] : []).join(", "));
  }));

  const names = await memberNames(gid, (top || []).map((r) => String(r.user_id)));
  send(res, 200, {
    bot: { id: bot },
    prefix: guildRow ? guildRow.prefix : null,
    catalog,
    moderation: moderation && {
      ...moderation, log_channel_id: str(moderation.log_channel_id), mute_role_id: str(moderation.mute_role_id),
    },
    moderation_stats: {
      cases, warnings,
      recent: (recent || []).map((r) => ({
        id: Number(r.case_id), action: r.action, user: r.username, moderator: r.moderator_username,
        reason: String(r.reason || "").slice(0, 200), status: r.status, at: Number(r.started_at) || null,
      })),
    },
    blacklist: { cfg: flags(blacklist && { ...blacklist, log_channel: str(blacklist.log_channel) }, ["enabled"]), entries: blEntries },
    levels: {
      cfg: flags(levels && { ...levels, notify_channel_id: str(levels.notify_channel_id) }, ["enabled", "notify_enabled", "stack_roles"]),
      members: lvMembers,
      top: (top || []).map((r) => ({ id: String(r.user_id), name: names[String(r.user_id)] || null, xp: Number(r.xp) || 0, level: Number(r.level) || 0 })),
    },
    captcha: { cfg: flags(captcha && { ...captcha, channel_id: str(captcha.channel_id), role_id: str(captcha.role_id) }, ["enabled", "kick_on_fail", "ignore_bots"]) },
    logs: { cfg: flags(logs && { ...logs, channel_id: str(logs.channel_id) }, ["enabled", "ignore_bots"]) },
    antiraid: { cfg: flags(antiraid && { ...antiraid, log_channel: str(antiraid.log_channel) }, ["enabled", "raid_mode"]) },
    tickets: { cfg: flags(tickets && { claim_enabled: tickets.claim_enabled, review_enabled: tickets.review_enabled }, ["claim_enabled", "review_enabled"]), config: ticketsFromRow(tickets), open: tkOpen, total: tkTotal },
    giveaways: { cfg: giveawayCfg && { ...giveawayCfg, default_channel_id: str(giveawayCfg.default_channel_id), required_role_id: str(giveawayCfg.required_role_id) }, active: gwActive, total: gwTotal },
    other: { invitations: xInvites, partnership: xPartner, j2c: xJ2c, aeroport: xAero, rules: xRules, stafflist: xStaff, informationpanel: xInfo, messagehoraire: xHoraire, reactionroles: xRoles },
    forms,
    rich: await readRich(db, w),
    running: (await safe(db, "SELECT id, prize, ends_at FROM giveaways WHERE bot_id = ? AND guild_id = ? AND ended = 0 AND cancelled = 0 ORDER BY ends_at LIMIT 25", w)) || [],
    finished: (await safe(db, "SELECT id, prize FROM giveaways WHERE bot_id = ? AND guild_id = ? AND ended = 1 AND cancelled = 0 ORDER BY ends_at DESC LIMIT 10", w)) || [],
    banned: (await safe(db, "SELECT user_id, username, reason FROM blacklist_entries WHERE bot_id = ? AND guild_id = ? ORDER BY added_at DESC LIMIT 100", w)) || [],
    limits: LIMITS,
  });
}

// ---------------------------------------------------------------------------
// Écriture : uniquement des colonnes et des valeurs que le bot accepte lui-même (mêmes bornes que ses fonctions « clamp »).
// ---------------------------------------------------------------------------
const SNOW = (v) => v === null || (typeof v === "string" && /^\d{15,25}$/.test(v));
const INT = (min, max) => (v) => Number.isInteger(v) && v >= min && v <= max;
const BOOL = (v) => typeof v === "boolean";
const TEXT = (max) => (v) => typeof v === "string" && v.trim().length >= 1 && v.length <= max;
const LIMITS = { xp: [1, 100], cooldown: [5000, 86400000], notify: 256, captchaTimeout: [60000, 3600000], captchaAttempts: [1, 10], warnExpiry: [0, 365], prefix: 5 };

// insert : le bot sait créer la ligne avec ses valeurs par défaut (colonnes NOT NULL sans valeur par défaut = pas d'insertion possible).
const MODULES = {
  moderation: { table: "moderation_configs", insert: true, cols: { log_channel_id: SNOW, mute_role_id: SNOW, warn_expiry_days: INT(...LIMITS.warnExpiry) } },
  blacklist: { table: "blacklist_configs", insert: true, toggle: true, cols: { punishment: (v) => ["kick", "ban", "timeout", "none"].includes(v), log_channel: SNOW } },
  levels: {
    table: "levels_configs", insert: true, toggle: true,
    cols: {
      xp_min: INT(...LIMITS.xp), xp_max: INT(...LIMITS.xp), cooldown: INT(...LIMITS.cooldown), notify_enabled: BOOL,
      notify_channel_id: SNOW, notify_message: (v) => typeof v === "string" && v.trim().length >= 1 && v.length <= LIMITS.notify, stack_roles: BOOL,
    },
  },
  captcha: {
    table: "captcha_configs", toggle: true,
    cols: { channel_id: SNOW, role_id: SNOW, timeout: INT(...LIMITS.captchaTimeout), max_attempts: INT(...LIMITS.captchaAttempts), kick_on_fail: BOOL, ignore_bots: BOOL },
  },
  logs: { table: "logs_configs", toggle: true, cols: { channel_id: SNOW, ignore_bots: BOOL } },
  antiraid: { table: "antiraid_configs", toggle: true, cols: { log_channel: SNOW } },
  giveaway: { table: "giveaway_configs", insert: true, cols: { default_channel_id: SNOW, default_winner_count: INT(1, 20), required_role_id: SNOW } },
  invitations: { table: "invitations_configs", insert: true, toggle: true, cols: { log_channel_id: SNOW, fake_age: INT(0, 30 * 86400000), ignore_bots: BOOL, count_rejoins: BOOL, stack_roles: BOOL } },
  partnership: { table: "partnership_configs", insert: true, toggle: true, cols: { review_channel: SNOW, announce_channel: SNOW, partner_role: SNOW, cooldown: INT(0, 720 * 3600000), min_members: INT(0, 1000000) } },
  j2c: { table: "j2c_configs", insert: true, toggle: true, cols: { source_channel_id: SNOW, category_id: SNOW, channel_name_pattern: TEXT(100), user_limit: INT(0, 99), ignore_bots: BOOL } },
  rules: { table: "rules_configs", insert: true, toggle: true, cols: { channel_id: SNOW, role_id: SNOW, title: TEXT(256), description: TEXT(4000), ignore_bots: BOOL } },
};
const NEEDS_SETUP = "Ce module n'a pas encore été configuré sur ce serveur : lance sa commande de configuration sur Discord une première fois, puis reviens ici.";

async function postValues(ctx, key, values) {
  const spec = MODULES[key];
  if (!spec) throw new HttpError(400, "Module inconnu");
  if (!values || typeof values !== "object" || Array.isArray(values)) throw new HttpError(400, "Valeurs invalides");
  const cols = { ...spec.cols, ...(spec.toggle ? { enabled: BOOL } : {}) };
  const entries = Object.entries(values);
  if (!entries.length) throw new HttpError(400, "Rien à modifier");
  for (const [col, v] of entries) {
    if (!Object.prototype.hasOwnProperty.call(cols, col)) throw new HttpError(400, `Réglage inconnu : ${col}`);
    if (!cols[col](v)) throw new HttpError(400, `Valeur invalide pour « ${col} »`);
  }
  const { db, bot, gid } = ctx;
  // XP minimum ≤ XP maximum, y compris quand un seul des deux change
  if (key === "levels" && ("xp_min" in values || "xp_max" in values)) {
    const cur = await one(db, "SELECT xp_min, xp_max FROM levels_configs WHERE bot_id = ? AND guild_id = ?", [bot, gid]);
    const lo = "xp_min" in values ? values.xp_min : cur ? cur.xp_min : 15;
    const hi = "xp_max" in values ? values.xp_max : cur ? cur.xp_max : 25;
    if (lo > hi) throw new HttpError(400, "L'XP minimum ne peut pas dépasser l'XP maximum");
  }
  const now = Date.now();
  const names = entries.map(([c]) => c), args = entries.map(([, v]) => v);
  try {
    const r = await db.execute(`UPDATE ${spec.table} SET ${names.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE bot_id = ? AND guild_id = ?`, [...args, now, bot, gid]);
    if (r.changed) return;
    if (!spec.insert) throw new HttpError(409, NEEDS_SETUP);
    await db.execute(`INSERT INTO ${spec.table} (bot_id, guild_id, ${names.join(", ")}, created_at, updated_at) VALUES (?, ?, ${names.map(() => "?").join(", ")}, ?, ?)`, [bot, gid, ...args, now, now]);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if (/no such (table|column)/i.test(e.message)) throw new HttpError(503, "Devcenter n'a pas encore créé ses tables sur cette base : lance le bot une fois.");
    throw e;
  }
}

async function postPrefix(ctx, prefix) {
  if (typeof prefix !== "string" || !new RegExp(`^[^\\s\`]{1,${LIMITS.prefix}}$`).test(prefix)) throw new HttpError(400, `Préfixe invalide (1 à ${LIMITS.prefix} caractères, sans espace)`);
  const now = Date.now();
  await ctx.db.execute(
    "INSERT INTO guilds (bot_id, guild_id, prefix, created_at, updated_at) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT(bot_id, guild_id) DO UPDATE SET prefix = excluded.prefix, updated_at = excluded.updated_at",
    [ctx.bot, ctx.gid, prefix, now, now]);
}

// ----- Modules riches : chaque chemin autorisé est appliqué sur la ligne existante (les autres données JSON sont conservées). -----
const STR = (max) => (v) => typeof v === "string" && v.length <= max;
const IDS = (v) => Array.isArray(v) && v.length <= 25 && v.every((x) => x !== null && SNOW(x));
const COLOR = (v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v);
const message = (p) => [[`${p}.template.content`, STR(2000)], [`${p}.template.embed.enabled`, BOOL], [`${p}.template.embed.title`, STR(256)], [`${p}.template.embed.description`, STR(4000)], [`${p}.template.embed.color`, COLOR], [`${p}.enabled`, BOOL]];
const RICH = {
  aeroport: { table: "aeroport_configs", def: { arrival: "{}", departure: "{}", dm: "{}" }, paths: Object.fromEntries([["ignore_bots", BOOL], ["autoroles", IDS], ["arrival.channelId", SNOW], ["departure.channelId", SNOW], ...message("arrival"), ...message("departure"), ...message("dm")]) },
  stafflist: { table: "stafflist_configs", def: { title: "Liste du staff", description: "" }, paths: { enabled: BOOL, channel_id: SNOW, title: TEXT(256), description: STR(1000), role_ids: IDS, show_status: BOOL, ignore_bots: BOOL } },
  informationpanel: { table: "information_panel_configs", def: { title: "Informations", description: "", interval: 300000, fields: "{}" }, paths: Object.fromEntries([["enabled", BOOL], ["channel_id", SNOW], ["title", TEXT(256)], ["description", STR(1000)], ["interval", INT(60000, 86400000)], ...["members", "online", "boosts", "owner", "created", "channels", "roles"].map((k) => [`fields.${k}`, BOOL])]) },
  horaire: { table: "message_horaire_jobs", id: true, max: 10, def: { embed: "{}" }, paths: { enabled: BOOL, channel_id: (v) => v !== null && SNOW(v), interval: INT(60000, 30 * 86400000), content: STR(2000), "embed.enabled": BOOL, "embed.title": STR(256), "embed.description": STR(4096), "embed.color": COLOR } },
  reactionroles: { table: "reactionrole_panels", id: true, updateOnly: true, read: ["message_id"], paths: { max_roles: INT(0, 25), cooldown_ms: INT(0, 86400000), dm_notify: BOOL, log_channel_id: SNOW, "embed.color": COLOR, "embed.footer": STR(2000), name: TEXT(100), channel_id: SNOW, enabled: BOOL, mode: (v) => ["normal", "unique", "verify", "drop", "reversed"].includes(v), "embed.title": STR(256), "embed.description": STR(4000) },
    entry: { durationMs: INT(0, 365 * 86400000), minAccountAgeMs: INT(0, 3650 * 86400000), minMemberAgeMs: INT(0, 3650 * 86400000), label: STR(80), enabled: BOOL, roles: IDS, requiredRoles: IDS, deniedRoles: IDS } },
};
const LIST = (v) => Array.isArray(v) && v.length <= 100 && v.every((x) => typeof x === "string" && x.length <= 100);
const REWARDS = (key) => (v) => Array.isArray(v) && v.length <= 25 && v.every((r) => r && INT(1, 10000)(r[key]) && r.roleId && SNOW(r.roleId) && Object.keys(r).length === 2);
const URL_ = (v) => v === "" || (typeof v === "string" && /^https:\/\/\S{1,500}$/.test(v));
const PUNISH = (v) => ["warn", "timeout", "kick", "ban", "lockdown", "none"].includes(v);
RICH.levels = { table: "levels_configs", paths: { ignored_channels: IDS, ignored_roles: IDS, rewards: REWARDS("level") } };
RICH.invitations = { table: "invitations_configs", paths: { rewards: REWARDS("invites") } };
RICH.captcha = { table: "captcha_configs", def: { timeout: 300000, max_attempts: 3 }, paths: { enabled: BOOL, channel_id: SNOW, role_id: SNOW } };
RICH.antiraid = { table: "antiraid_configs", def: { modules: "{}", honeypot: "{}", quarantine: "{}", lockdown: "{}" }, paths: Object.fromEntries([
  ["whitelisted_users", LIST], ["whitelisted_roles", IDS], ["whitelisted_channels", IDS], ["quarantine.enabled", BOOL], ["quarantine.role", SNOW],
  ["honeypot.enabled", BOOL], ["honeypot.channels", IDS], ["honeypot.punishment", PUNISH], ["modules.badword.bannedWords", LIST], ["modules.links.allowedDomains", LIST], ["modules.links.blockedDomains", LIST],
  ...["spam", "mentions", "links", "emojis", "joins", "bots", "nuke", "selfbots", "badword"].flatMap((m) => [[`modules.${m}.enabled`, BOOL], [`modules.${m}.limit`, INT(1, 1000)], [`modules.${m}.interval`, INT(1000, 3600000)], [`modules.${m}.punishment`, PUNISH]])]) };
for (const p of ["arrival", "departure", "dm"]) for (const [k, check] of [["thumbnail", (v) => ["none", "avatar", "server", "url"].includes(v)], ["thumbnailUrl", URL_], ["image", (v) => ["none", "avatar", "server", "url"].includes(v)], ["imageUrl", URL_], ["footer", STR(2000)]]) RICH.aeroport.paths[`${p}.template.embed.${k}`] = check;
const JSON_COLS = ["modules", "honeypot", "quarantine", "lockdown", "whitelisted_users", "whitelisted_roles", "whitelisted_channels", "ignored_channels", "ignored_roles", "rewards", "arrival", "departure", "dm", "autoroles", "role_ids", "fields", "embed", "entries"];
const decode = (row) => { const o = { ...row }; JSON_COLS.forEach((c) => { if (c in o) o[c] = parseJson(o[c], null); }); return o; };

async function readRich(db, w) {
  const out = {};
  for (const [key, spec] of Object.entries(RICH)) {
    const cols = [...new Set(Object.keys(spec.paths).map((p) => p.split(".")[0]))].concat(spec.id ? ["id"] : [], spec.entry ? ["entries"] : [], spec.read || []);
    out[key] = ((await safe(db, `SELECT ${cols.join(", ")} FROM ${spec.table} WHERE bot_id = ? AND guild_id = ?`, w)) || []).map(decode);
  }
  return out;
}

async function postRich(ctx, b) {
  const spec = Object.prototype.hasOwnProperty.call(RICH, b.module) && RICH[b.module];
  if (!spec) bad("Module inconnu");
  const { db, bot, gid } = ctx, now = Date.now();
  const where = `bot_id = ? AND guild_id = ?${spec.id ? " AND id = ?" : ""}`;
  const key = [bot, gid].concat(spec.id ? [String(b.id || "")] : []);
  if (b.remove) {
    if (b.module !== "horaire") bad("Suppression impossible");
    return db.execute(`DELETE FROM ${spec.table} WHERE ${where}`, key);
  }
  const old = await one(db, `SELECT * FROM ${spec.table} WHERE ${where}`, key);
  if (!old && spec.updateOnly) bad("Panneau introuvable");
  const row = decode(old || spec.def || {}), changed = new Set();
  for (const [path, v] of Object.entries(b.values || {})) {
    const m = /^entries\.(\d{1,2})\.(label|enabled|roles|requiredRoles|deniedRoles|durationMs|minAccountAgeMs|minMemberAgeMs)$/.exec(path);
    const check = m && spec.entry ? spec.entry[m[2]] : Object.prototype.hasOwnProperty.call(spec.paths, path) && spec.paths[path];
    if (!check || !check(v)) bad(`Valeur invalide pour « ${path} »`);
    const parts = path.split(".");
    let o = row;
    for (const part of parts.slice(0, -1)) {
      if (m && o[part] === undefined) bad("Rôle introuvable dans ce panneau");
      o = o[part] = o[part] || {};
    }
    o[parts[parts.length - 1]] = v;
    if (b.module === "antiraid" && parts[0] === "modules") o.custom = true;
    changed.add(parts[0]);
  }
  if (!old) Object.keys(spec.def || {}).forEach((c) => changed.add(c));
  if (b.module === "informationpanel") { row.next_at = now; changed.add("next_at"); }
  if (b.module === "horaire" && (!old || "interval" in b.values)) {
    if (!row.interval || !row.channel_id) bad("Choisis un salon et un intervalle");
    row.next_at = now + row.interval; changed.add("next_at");
  }
  const cols = [...changed], args = cols.map((c) => (JSON_COLS.includes(c) ? JSON.stringify(row[c]) : row[c]));
  if (!cols.length) bad("Rien à modifier");
  if (old) return db.execute(`UPDATE ${spec.table} SET ${cols.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE ${where}`, [...args, now, ...key]);
  if (spec.max) {
    if ((await count(db, `SELECT COUNT(*) AS n FROM ${spec.table} WHERE bot_id = ? AND guild_id = ?`, [bot, gid])) >= spec.max) bad(`${spec.max} messages maximum`);
    cols.push("id"); args.push(require("crypto").randomBytes(12).toString("hex"));   // le bot n'accepte que 24 caractères hexadécimaux (isJobId)
  }
  return db.execute(`INSERT INTO ${spec.table} (bot_id, guild_id, ${cols.join(", ")}, created_at, updated_at) VALUES (?, ?, ${cols.map(() => "?").join(", ")}, ?, ?)`, [bot, gid, ...args, now, now]);
}

// ----- Envoi des panneaux (mêmes identifiants de boutons que le bot, qui gère ensuite les clics). -----
async function sendOrEdit(channel, message, payload) {
  if (message) {
    try { return await rest("PATCH", `/channels/${channel}/messages/${message}`, payload); }
    catch (e) { if (e.status !== 404) throw e; }
  }
  return rest("POST", `/channels/${channel}/messages`, payload);
}

async function publishModule(ctx, b) {
  const { db, bot, gid } = ctx, rr = b.module === "reactionroles";
  if (!rr && b.module !== "rules") bad("Envoi impossible pour ce module");
  const table = rr ? "reactionrole_panels" : "rules_configs";
  const where = `bot_id = ? AND guild_id = ?${rr ? " AND id = ?" : ""}`, key = [bot, gid].concat(rr ? [String(b.id)] : []);
  const row = await one(db, `SELECT * FROM ${table} WHERE ${where}`, key);
  if (!row || !row.channel_id) bad("Choisis un salon puis enregistre avant d'envoyer");
  const channel = String(row.channel_id), catalog = await discord.guildCatalog(gid, TOKEN_ENV);
  if (!catalog || !catalog.channels.some((c) => c.id === channel)) bad("Ce salon n'appartient pas à ce serveur");
  let payload, entries = [];
  if (!rr) {
    const parts = [{ type: 10, content: `# ${row.title}` }, { type: 14, spacing: 1 }, { type: 10, content: String(row.description) }];
    if (row.role_id) parts.push({ type: 14, divider: true }, { type: 1, components: [{ type: 2, style: 3, custom_id: "rl_accept", label: "J'accepte" }] });
    payload = { flags: 32768, components: [{ type: 17, components: parts }] };
  } else {
    const e = parseJson(row.embed, {});
    entries = parseJson(row.entries, []).filter((x) => x.enabled !== false);
    const emoji = (x) => (x.emoji && (x.emoji.id || x.emoji.name) ? { id: x.emoji.id || null, name: x.emoji.name, animated: !!x.emoji.animated } : undefined);
    const rows = [], buttons = entries.filter((x) => x.entryType === "button"), selects = entries.filter((x) => x.entryType === "select");
    for (let i = 0; i < buttons.length && rows.length < 5; i += 5) rows.push({ type: 1, components: buttons.slice(i, i + 5).map((x) => ({ type: 2, style: [1, 2, 3, 4].includes(x.style) ? x.style : 2, custom_id: `rrb:${row.id}:${x.id}`, label: x.label || (emoji(x) ? undefined : "Rôle"), emoji: emoji(x) })) });
    for (let i = 0; i * 25 < selects.length && rows.length < 5; i++) {
      const part = selects.slice(i * 25, i * 25 + 25);
      rows.push({ type: 1, components: [{ type: 3, custom_id: `rrs:${row.id}:${i}`, min_values: 0, max_values: part.length, placeholder: String(row.name).slice(0, 100), options: part.map((x) => ({ value: x.id, label: x.label || "Rôle", emoji: emoji(x) })) }] });
    }
    const color = parseInt(String(e.color || "#5865f2").replace("#", ""), 16);
    payload = { embeds: [{ color, title: e.title || undefined, description: e.description || undefined, fields: e.fields || [],
      image: e.image ? { url: e.image } : undefined, thumbnail: e.thumbnail ? { url: e.thumbnail } : undefined,
      author: e.author ? { name: e.author } : undefined, footer: e.footer ? { text: e.footer } : undefined }], components: rows };
  }
  const sent = await sendOrEdit(channel, row.message_id, payload);
  await db.execute(`UPDATE ${table} SET message_id = ?, updated_at = ? WHERE ${where}`, [sent.id, Date.now(), ...key]);
  for (const x of entries.filter((y) => y.entryType === "reaction" && y.emoji)) {
    const token = x.emoji.id ? `${x.emoji.name}:${x.emoji.id}` : x.emoji.name;
    await rest("PUT", `/channels/${channel}/messages/${sent.id}/reactions/${encodeURIComponent(token)}/@me`);
  }
}

async function createPanel(ctx, b) {
  if (!TEXT(100)(b.name) || !SNOW(b.channel) || !b.channel || !IDS(b.roles) || !b.roles.length) bad("Donne un nom, un salon et au moins un rôle");
  const catalog = await discord.guildCatalog(ctx.gid, TOKEN_ENV);
  if (!catalog) bad("Rôles Discord indisponibles, réessaie");
  const rnd = () => require("crypto").randomBytes(4).toString("hex"), now = Date.now();
  const entries = b.roles.map((id) => ({ id: rnd(), entryType: "button", label: ((catalog.roles.find((r) => r.id === id) || {}).name || "Rôle").slice(0, 80), emoji: null, style: 2, roles: [id], removeRoles: [], durationMs: null, requiredRoles: [], deniedRoles: [], minAccountAgeMs: null, minMemberAgeMs: null, enabled: true }));
  const embed = { title: b.name, description: "Clique sur un bouton pour obtenir ou retirer un rôle.", color: "#5865f2", image: null, thumbnail: null, author: null, footer: null, fields: [] };
  await ctx.db.execute("INSERT INTO reactionrole_panels (bot_id, guild_id, id, name, mode, channel_id, embed, responses, entries, created_at, updated_at) VALUES (?, ?, ?, ?, 'normal', ?, ?, '{}', ?, ?, ?)",
    [ctx.bot, ctx.gid, rnd(), b.name, b.channel, JSON.stringify(embed), JSON.stringify(entries), now, now]);
}

RICH.warns = { table: "moderation_configs", paths: { warn_escalation: (v) => Array.isArray(v) && v.length <= 10 && v.every((r) => r && INT(1, 100)(r.count) && ["TIMEOUT", "MUTE", "TEMPMUTE", "KICK", "TEMPBAN", "BAN"].includes(r.action) && (r.duration === null || INT(60000, 365 * 86400000)(r.duration)) && (r.duration !== null || !["TIMEOUT", "TEMPMUTE", "TEMPBAN"].includes(r.action))) } };
JSON_COLS.push("warn_escalation");
for (const m of ["spam", "mentions", "links", "emojis", "joins", "bots", "nuke", "selfbots", "badword"]) RICH.antiraid.paths[`modules.${m}.duration`] = INT(0, 28 * 86400000);
Object.assign(RICH.antiraid.paths, { "modules.mentions.maxUserMentions": INT(1, 100), "modules.mentions.maxRoleMentions": INT(1, 100), "modules.mentions.allowEveryone": BOOL, "modules.links.blockDiscordInvites": BOOL,
  "modules.nuke.channelThreshold": INT(1, 100), "modules.nuke.roleThreshold": INT(1, 100), "modules.nuke.webhookThreshold": INT(1, 100), "lockdown.slowmode": INT(0, 21600), "lockdown.blockJoins": BOOL, "lockdown.blockMessages": BOOL });
for (const p of ["arrival", "departure", "dm"]) for (const k of ["author", "timestamp"]) RICH.aeroport.paths[`${p}.template.embed.${k}`] = BOOL;

async function listAction(ctx, b) {
  const { db, bot, gid, s } = ctx, now = Date.now();
  if (b.action === "bl_add" || b.action === "bl_remove") {
    const user = String(b.user || "").trim();
    if (!/^\d{15,25}$/.test(user)) bad("Identifiant de membre invalide");
    if (b.action === "bl_remove") return db.execute("DELETE FROM blacklist_entries WHERE bot_id = ? AND guild_id = ? AND user_id = ?", [bot, gid, user]);
    if (user === String(s.userId)) bad("Tu ne peux pas t'ajouter toi-même à la liste noire");
    const u = await rest("GET", `/users/${user}`).catch(() => bad("Utilisateur Discord introuvable"));
    return db.execute("INSERT INTO blacklist_entries (bot_id, guild_id, user_id, username, global_name, reason, moderator_id, moderator_username, added_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(bot_id, guild_id, user_id) DO UPDATE SET reason = excluded.reason",
      [bot, gid, user, u.username, u.global_name || null, String(b.reason || "").trim().slice(0, 500) || "Aucune raison", String(s.userId), String(s.username || "dashboard"), now]);
  }
  if (b.action === "rr_delete") {
    const panel = await one(db, "SELECT channel_id, message_id FROM reactionrole_panels WHERE bot_id = ? AND guild_id = ? AND id = ?", [bot, gid, String(b.id)]);
    if (!panel) bad("Panneau introuvable");
    await db.execute("DELETE FROM reactionrole_panels WHERE bot_id = ? AND guild_id = ? AND id = ?", [bot, gid, String(b.id)]);
    if (panel.channel_id && panel.message_id) await rest("DELETE", `/channels/${panel.channel_id}/messages/${panel.message_id}`).catch(() => null);   // le message Discord part avec le panneau
    return;
  }
  if (!b.role || !SNOW(b.role)) bad("Choisis un rôle");
  const where = "bot_id = ? AND guild_id = ? AND id = ?", key = [bot, gid, String(b.id)];
  const row = await one(db, `SELECT entries FROM reactionrole_panels WHERE ${where}`, key);
  if (!row) bad("Panneau introuvable");
  const entries = parseJson(row.entries, []), catalog = await discord.guildCatalog(gid, TOKEN_ENV);
  const role = catalog && catalog.roles.find((r) => r.id === b.role);
  if (!role) bad("Ce rôle n'appartient pas à ce serveur");
  if (entries.length >= 25) bad("25 rôles maximum depuis le site");
  entries.push({ id: require("crypto").randomBytes(4).toString("hex"), entryType: "button", label: role.name.slice(0, 80), emoji: null, style: 2, roles: [role.id], removeRoles: [], durationMs: null, requiredRoles: [], deniedRoles: [], minAccountAgeMs: null, minMemberAgeMs: null, enabled: true });
  return db.execute(`UPDATE reactionrole_panels SET entries = ?, updated_at = ? WHERE ${where}`, [JSON.stringify(entries), now, ...key]);
}

RICH.antiraid.paths["modules.joins.maxAge"] = INT(0, 30 * 86400000);

async function extraAction(ctx, b) {
  const { db, bot, gid, s } = ctx, now = Date.now(), user = String(b.user || "").trim();
  if (b.action === "gw_end") return db.execute("UPDATE giveaways SET ends_at = ?, updated_at = ? WHERE bot_id = ? AND guild_id = ? AND id = ? AND ended = 0 AND cancelled = 0", [now, now, bot, gid, String(b.id)]);
  if (b.action === "gw_cancel") {
    const g = await one(db, "SELECT channel_id, message_id, prize FROM giveaways WHERE bot_id = ? AND guild_id = ? AND id = ? AND ended = 0 AND cancelled = 0", [bot, gid, String(b.id)]);
    if (!g) bad("Giveaway introuvable ou déjà terminé");
    await db.execute("UPDATE giveaways SET cancelled = 1, ended = 1, ended_at = ?, updated_at = ? WHERE bot_id = ? AND guild_id = ? AND id = ?", [now, now, bot, gid, String(b.id)]);
    return rest("PATCH", `/channels/${g.channel_id}/messages/${g.message_id}`, { flags: 32768, components: [{ type: 17, components: [{ type: 10, content: `## ${g.prize}\n**Giveaway annulé.**` }] }] }).catch(() => null);
  }
  // Nouveau tirage : on rouvre le giveaway, déjà échu, et la vérification périodique du bot le termine.
  if (b.action === "gw_reroll") return db.execute("UPDATE giveaways SET ended = 0, ends_at = ?, updated_at = ? WHERE bot_id = ? AND guild_id = ? AND id = ? AND ended = 1 AND cancelled = 0", [now, now, bot, gid, String(b.id)]);
  if (b.action === "gw_start") {
    const prize = String(b.prize || "").trim(), minutes = b.minutes, winners = b.winners, channel = String(b.channel || "");
    if (!prize || prize.length > 200) bad("Indique un lot (200 caractères maximum)");
    if (!INT(1, 40320)(minutes)) bad("Durée : de 1 minute à 28 jours");
    if (!INT(1, 20)(winners)) bad("De 1 à 20 gagnants");
    const catalog = await discord.guildCatalog(gid, TOKEN_ENV);
    if (!catalog || !catalog.channels.some((c) => c.id === channel)) bad("Choisis un salon de ce serveur");
    const cfg = await one(db, "SELECT required_role_id FROM giveaway_configs WHERE bot_id = ? AND guild_id = ?", [bot, gid]);
    const id = require("crypto").randomBytes(12).toString("hex"), ends = now + minutes * 60000, at = Math.floor(ends / 1000);
    const text = `## ${prize}\n**Fin :** <t:${at}:R> · <t:${at}:f>\n**Gagnants :** ${winners}\n**Participants :** 0\n-# Organisé par <@${s.userId}>`;
    const sent = await rest("POST", `/channels/${channel}/messages`, { flags: 32768, allowed_mentions: { parse: [] }, components: [{ type: 17, components: [{ type: 10, content: text }, { type: 14, divider: true }, { type: 1, components: [{ type: 2, style: 3, custom_id: `gw_enter:${id}`, label: "Participer (0)" }] }] }] })
      .catch((e) => bad(`Discord a refusé l'envoi : ${e.message}`));
    return db.execute("INSERT INTO giveaways (bot_id, id, guild_id, channel_id, message_id, prize, winner_count, host_id, required_role_id, starts_at, ends_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [bot, id, gid, channel, sent.id, prize, winners, String(s.userId), cfg && cfg.required_role_id ? String(cfg.required_role_id) : null, now, ends, now, now]);
  }
  if (!/^\d{15,25}$/.test(user)) bad("Identifiant de membre invalide");
  if (b.action === "xp_set") {
    if (!INT(0, 500)(b.level)) bad("Niveau de 0 à 500");
    let xp = 0;   // même formule que le bot : xpForLevel
    for (let n = 0; n < b.level; n++) xp += 5 * n * n + 50 * n + 100;
    return db.execute("INSERT INTO levels_users (bot_id, guild_id, user_id, xp, level, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(bot_id, guild_id, user_id) DO UPDATE SET xp = excluded.xp, level = excluded.level, updated_at = excluded.updated_at", [bot, gid, user, xp, b.level, now, now]);
  }
  if (!INT(0, 1000000)(b.bonus)) bad("Bonus de 0 à 1 000 000");
  return db.execute('INSERT INTO invitations_users (bot_id, guild_id, user_id, bonus, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(bot_id, guild_id, user_id) DO UPDATE SET bonus = excluded.bonus, updated_at = excluded.updated_at', [bot, gid, user, b.bonus, now, now]);
}

// Mode assistance : uniquement de la configuration (rien qui publie sur Discord ou touche aux membres un par un).
const ASSIST_ACTIONS = new Set([undefined, "rich_save", "bl_add", "bl_remove"]);
async function logAssist(ctx, b) {
  if (!ASSIST_ACTIONS.has(b.action)) throw new HttpError(403, "Action indisponible en mode assistance : le propriétaire ou un gestionnaire du serveur doit la faire.");
  const { db, bot, gid } = ctx, w = [bot, gid];
  const rich = b.action === "rich_save" && Object.prototype.hasOwnProperty.call(RICH, b.module) && RICH[b.module];
  const spec = rich || (Object.prototype.hasOwnProperty.call(MODULES, b.module) && MODULES[b.module]);
  let table = spec ? spec.table : b.module === "tickets" ? "tickets_configs" : "prefix" in b ? "guilds" : null;
  let extra = "", args = w;
  if (rich && rich.id) { extra = " AND id = ?"; args = w.concat(String(b.id || "")); }
  if (b.action === "bl_add" || b.action === "bl_remove") { table = "blacklist_entries"; extra = " AND user_id = ?"; args = w.concat(String(b.user || "")); }
  const avant = table ? await one(db, `SELECT * FROM ${table} WHERE bot_id = ? AND guild_id = ?${extra}`, args) : null;
  const { guild: _g, scope: _s, ...demande } = b;
  await admins.log(ctx.assist, gid, `Devcenter · ${b.action === "bl_add" || b.action === "bl_remove" ? "liste noire" : b.module || "préfixe"}`, { demande, avant });
}

// POST /api/settings { scope: "devcenter", guild, module, values }  ou  { scope, guild, prefix }
async function post(req, res, b) {
  const ctx = await authorize(req, b.guild);
  if (ctx.assist) await logAssist(ctx, b);
  if (b.action === "tickets_publish") return send(res, 200, { ok: true, ...(await publishPanel(ctx, b.channel)) });
  if (["gw_start", "gw_end", "gw_cancel", "gw_reroll", "xp_set", "bonus_set"].includes(b.action)) await extraAction(ctx, b);
  else if (["bl_add", "bl_remove", "rr_add", "rr_delete"].includes(b.action)) await listAction(ctx, b);
  else if (b.action === "panel_publish") await publishModule(ctx, b).catch((e) => { if (e instanceof HttpError) throw e; bad(`Discord a refusé l'envoi : ${e.message}`); });
  else if (b.action === "rr_create") await createPanel(ctx, b);
  else if (b.action === "rich_save") await postRich(ctx, b);
  else if (b.module === "tickets") {
    await postTickets(ctx, b.config);
    // Le panneau déjà publié contient les identifiants de catégories : on le resynchronise pour qu'aucun bouton ne devienne orphelin.
    const row = await one(ctx.db, "SELECT panel_channel_id, panel_message_id FROM tickets_configs WHERE bot_id = ? AND guild_id = ?", [ctx.bot, ctx.gid]).catch(() => null);
    if (row && row.panel_channel_id && row.panel_message_id) await publishPanel(ctx, String(row.panel_channel_id), !!ctx.assist).catch(() => {});
  }
  else if ("prefix" in b) await postPrefix(ctx, b.prefix);
  else await postValues(ctx, b.module, b.values);
  send(res, 200, { ok: true });
}

// ---------------------------------------------------------------------------
// Tickets : édition complète (catégories, embeds, rôles, avis) et envoi du panneau.
// Mêmes règles que le bot (src/bot/utils/tickets/schema.ts) ; le bot re-normalise de toute façon à la lecture.
// ---------------------------------------------------------------------------
const TK = { categories: 25, pattern: 90, embedTitle: 256, embedDesc: 4000, footer: 256, staff: 10, blacklist: 10, buttons: ["rename", "addmember", "removemember"] };
const TK_COLS = "type, claim_enabled, enabled_buttons, required_role_ids, blacklist_role_ids, logs_channel_id, embed, categories, panel_channel_id, panel_message_id, counter, review_enabled, review_channel_id, review_scale";
const parseJson = (v, fb) => { if (v == null) return fb; if (typeof v !== "string") return v; try { return JSON.parse(v); } catch (e) { return fb; } };
const strArr = (v, max) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === "string"))].slice(0, max) : []);
const isHex = (v) => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v.trim());
const emojiOk = (v) => {
  const t = typeof v === "string" ? v.trim() : "";
  if (!t || t.length > 16) return false;
  for (const ch of t.replace(/[\uFE0F\u200D]/g, "")) if (!/\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Emoji_Component}/u.test(ch)) return false;
  return true;
};
const emptyEmbed = () => ({ title: "", description: "", color: null, imageUrl: null, thumbnailUrl: null, footer: "" });

// Lecture tolérante (ce que le bot ferait) : une valeur illisible devient la valeur par défaut.
function readEmbed(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  return {
    title: typeof r.title === "string" ? r.title.slice(0, TK.embedTitle) : "",
    description: typeof r.description === "string" ? r.description.slice(0, TK.embedDesc) : "",
    color: isHex(r.color) ? r.color.trim().toLowerCase() : null,
    imageUrl: typeof r.imageUrl === "string" ? r.imageUrl : null,
    thumbnailUrl: typeof r.thumbnailUrl === "string" ? r.thumbnailUrl : null,
    footer: typeof r.footer === "string" ? r.footer.slice(0, TK.footer) : "",
  };
}
function readCategories(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set(), out = [];
  for (const c of raw) {
    if (!c || typeof c !== "object") continue;
    const id = typeof c.id === "string" ? c.id.slice(0, 32) : "";
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const openEmbed = readEmbed(c.openEmbed);
    const legacy = typeof c.openText === "string" ? c.openText.trim().slice(0, 2000) : "";
    if (!openEmbed.description && legacy) openEmbed.description = legacy.slice(0, TK.embedDesc);   // même repli que le bot
    out.push({
      id, name: typeof c.name === "string" ? c.name.trim().slice(0, 80) : "",
      categoryId: typeof c.categoryId === "string" ? c.categoryId : null,
      emoji: emojiOk(c.emoji) ? c.emoji.trim() : "🎫",
      channelNamePattern: (typeof c.channelNamePattern === "string" ? c.channelNamePattern.trim().slice(0, TK.pattern) : "") || "{ticketNumber}",
      openEmbed, staffRoleIds: strArr(c.staffRoleIds, TK.staff), mentionRoleIds: strArr(c.mentionRoleIds, TK.staff),
    });
  }
  return out.slice(0, TK.categories);
}
// Ligne SQL (ou absence de ligne) → configuration camelCase ; sans ligne, les valeurs par défaut du bot (claim + 3 boutons activés).
function ticketsFromRow(row) {
  if (!row) {
    return { configured: false, type: "button", claimEnabled: true, enabledButtons: [...TK.buttons], requiredRoleIds: [], blacklistRoleIds: [], logsChannelId: null,
      embed: emptyEmbed(), categories: [], panelChannelId: null, panelMessageId: null, counter: 0, reviewEnabled: false, reviewChannelId: null, reviewScale: 5 };
  }
  const btn = parseJson(row.enabled_buttons, []);
  return {
    configured: true,
    type: row.type === "select" ? "select" : "button",
    claimEnabled: !!row.claim_enabled,
    enabledButtons: [...new Set((Array.isArray(btn) ? btn : []).filter((b) => TK.buttons.includes(b)))],
    requiredRoleIds: strArr(parseJson(row.required_role_ids, []), 1),
    blacklistRoleIds: strArr(parseJson(row.blacklist_role_ids, []), TK.blacklist),
    logsChannelId: str(row.logs_channel_id),
    embed: readEmbed(parseJson(row.embed, {})),
    categories: readCategories(parseJson(row.categories, [])),
    panelChannelId: str(row.panel_channel_id), panelMessageId: str(row.panel_message_id),
    counter: Number(row.counter) || 0,
    reviewEnabled: !!row.review_enabled, reviewChannelId: str(row.review_channel_id), reviewScale: Number(row.review_scale) === 10 ? 10 : 5,
  };
}

// Écriture : on REFUSE ce qui est invalide (au lieu de le corriger en silence) pour que l'éditeur affiche une erreur claire.
function bad(msg) { throw new HttpError(400, msg); }
function needBool(v, name) { if (typeof v !== "boolean") bad(`« ${name} » doit être vrai ou faux`); return v; }
function needSnow(v, name) { if (v === null || v === undefined || v === "") return null; if (typeof v !== "string" || !/^\d{15,25}$/.test(v)) bad(`Identifiant invalide pour « ${name} »`); return v; }
function needSnowList(v, max, name) {
  if (!Array.isArray(v)) bad(`« ${name} » doit être une liste`);
  if (v.length > max) bad(`« ${name} » : ${max} éléments au maximum`);
  const out = [...new Set(v.map((x) => needSnow(x, name)))].filter(Boolean);
  return out;
}
function needText(v, max, name) {
  if (v === null || v === undefined) return "";
  if (typeof v !== "string") bad(`« ${name} » doit être du texte`);
  const t = v.trim();
  if (t.length > max) bad(`« ${name} » : ${max} caractères au maximum`);
  return t;
}
function needUrl(v, name) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v !== "string" || !/^https?:\/\/[^\s]{3,2000}$/i.test(v.trim())) bad(`« ${name} » doit être un lien http(s) valide`);
  return v.trim();
}
function needEmbed(v, name) {
  const e = v && typeof v === "object" && !Array.isArray(v) ? v : {};
  if (e.color !== null && e.color !== undefined && e.color !== "" && !isHex(e.color)) bad(`Couleur invalide pour « ${name} » (format #rrggbb)`);
  return {
    title: needText(e.title, TK.embedTitle, `${name} — titre`), description: needText(e.description, TK.embedDesc, `${name} — description`),
    color: e.color ? e.color.trim().toLowerCase() : null, imageUrl: needUrl(e.imageUrl, `${name} — image`),
    thumbnailUrl: needUrl(e.thumbnailUrl, `${name} — miniature`), footer: needText(e.footer, TK.footer, `${name} — pied de page`),
  };
}
const CATEGORY_ID = /^[A-Za-z0-9_-]{1,32}$/;
function parseTicketsInput(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) bad("Configuration invalide");
  if (c.type !== "button" && c.type !== "select") bad("Type d'ouverture invalide");
  if (!Array.isArray(c.enabledButtons) || c.enabledButtons.some((b) => !TK.buttons.includes(b))) bad("Boutons de ticket invalides");
  if (c.reviewScale !== 5 && c.reviewScale !== 10) bad("Barème des avis invalide (5 ou 10)");
  if (!Array.isArray(c.categories)) bad("Les catégories doivent être une liste");
  if (c.categories.length > TK.categories) bad(`${TK.categories} catégories au maximum`);
  const seen = new Set();
  const categories = c.categories.map((x, i) => {
    const n = `Catégorie ${i + 1}`;
    if (!x || typeof x !== "object") bad(`${n} invalide`);
    if (!CATEGORY_ID.test(String(x.id || ""))) bad(`${n} : identifiant interne invalide`);
    if (seen.has(x.id)) bad(`${n} : identifiant en double`);
    seen.add(x.id);
    if (!emojiOk(x.emoji)) bad(`${n} : l'émoji doit être un émoji Unicode (16 caractères maximum)`);
    const pattern = needText(x.channelNamePattern, TK.pattern, `${n} — nom du salon`) || "{ticketNumber}";
    return {
      id: x.id, name: needText(x.name, 80, `${n} — nom de la catégorie`), categoryId: needSnow(x.categoryId, `${n} — catégorie Discord`), emoji: x.emoji.trim(), channelNamePattern: pattern, openText: "",
      openEmbed: needEmbed(x.openEmbed, `${n} — embed d'ouverture`),
      staffRoleIds: needSnowList(x.staffRoleIds, TK.staff, `${n} — rôles staff`), mentionRoleIds: needSnowList(x.mentionRoleIds, TK.staff, `${n} — rôles mentionnés`),
    };
  });
  const reviewEnabled = needBool(c.reviewEnabled, "Avis");
  const reviewChannelId = needSnow(c.reviewChannelId, "Salon des avis");
  if (reviewEnabled && !reviewChannelId) bad("Choisis un salon pour les avis, ou désactive-les");
  return {
    type: c.type, claimEnabled: needBool(c.claimEnabled, "Claim"), enabledButtons: [...new Set(c.enabledButtons)],
    requiredRoleIds: needSnowList(c.requiredRoleIds, 1, "Rôle requis"), blacklistRoleIds: needSnowList(c.blacklistRoleIds, TK.blacklist, "Rôles blacklist"),
    logsChannelId: needSnow(c.logsChannelId, "Salon des logs"), embed: needEmbed(c.embed, "Embed du panneau"), categories,
    reviewEnabled, reviewChannelId, reviewScale: c.reviewScale,
  };
}

async function postTickets(ctx, input) {
  const c = parseTicketsInput(input), now = Date.now();
  try {
    // Le compteur de tickets et l'emplacement du panneau appartiennent au bot : on n'y touche jamais.
    await ctx.db.execute(
      "INSERT INTO tickets_configs (bot_id, guild_id, type, claim_enabled, enabled_buttons, required_role_ids, blacklist_role_ids, logs_channel_id, embed, categories, counter, review_enabled, review_channel_id, review_scale, created_at, updated_at) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?) " +
      "ON CONFLICT(bot_id, guild_id) DO UPDATE SET type = excluded.type, claim_enabled = excluded.claim_enabled, enabled_buttons = excluded.enabled_buttons, " +
      "required_role_ids = excluded.required_role_ids, blacklist_role_ids = excluded.blacklist_role_ids, logs_channel_id = excluded.logs_channel_id, embed = excluded.embed, " +
      "categories = excluded.categories, review_enabled = excluded.review_enabled, review_channel_id = excluded.review_channel_id, review_scale = excluded.review_scale, updated_at = excluded.updated_at",
      [ctx.bot, ctx.gid, c.type, c.claimEnabled, JSON.stringify(c.enabledButtons), JSON.stringify(c.requiredRoleIds), JSON.stringify(c.blacklistRoleIds), c.logsChannelId,
        JSON.stringify(c.embed), JSON.stringify(c.categories), c.reviewEnabled, c.reviewChannelId, c.reviewScale, now, now]);
  } catch (e) {
    if (/no such (table|column)/i.test(e.message)) throw new HttpError(503, "Devcenter n'a pas encore créé ses tables sur cette base : lance le bot une fois.");
    throw e;
  }
}

// --- Envoi / mise à jour du panneau dans Discord (container « Components V2 » + boutons « tk_open:<id> » ou menu « tk_panel_select ») ---
const DISCORD = "https://discord.com/api/v10";
async function rest(method, path, body) {
  const token = (process.env[TOKEN_ENV] || "").trim();
  if (!token) throw new HttpError(503, "DEVCENTER_BOT_TOKEN manquant : le site ne peut pas écrire sur Discord.");
  const res = await fetch(DISCORD + path, {
    method, signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) { const err = new Error((data && data.message) || `Discord ${res.status}`); err.status = res.status; throw err; }
  return data;
}
// Le panneau est un container (Components V2), jamais un embed classique.
function panelContainer(e, components) {
  const title = e.title.trim().slice(0, 256), desc = e.description.trim(), footer = e.footer.trim().slice(0, 200);
  const head = title ? `## ${title}` : desc ? "" : "## Tickets";
  // Discord limite à 4000 caractères l'ensemble des textes d'un message.
  const room = 4000 - head.length - (footer ? footer.length + 3 : 0);
  const texts = [head, (desc || "> *Ouvrez un ticket grâce aux options ci-dessous.*").slice(0, room)].filter(Boolean).map((content) => ({ type: 10, content }));
  const parts = e.thumbnailUrl ? [{ type: 9, components: texts, accessory: { type: 11, media: { url: e.thumbnailUrl } } }] : texts;
  if (e.imageUrl) parts.push({ type: 12, items: [{ media: { url: e.imageUrl } }] });
  parts.push({ type: 14, divider: true }, ...components);
  if (footer) parts.push({ type: 10, content: `-# ${footer}` });
  const box = { type: 17, components: parts };
  if (e.color && isHex(e.color)) box.accent_color = parseInt(e.color.slice(1), 16);
  return box;
}
function panelPayload(cfg, names) {
  const label = (c, i) => (c.name || (c.categoryId && names[c.categoryId]) || `Catégorie ${i + 1}`).slice(0, 80);
  const cats = cfg.categories.slice(0, TK.categories);
  let components;
  if (cfg.type === "select") {
    components = [{ type: 1, components: [{ type: 3, custom_id: "tk_panel_select", placeholder: "Ouvrir un ticket...", min_values: 1, max_values: 1,
      options: cats.map((c, i) => ({ label: label(c, i), value: c.id, emoji: { name: c.emoji } })) }] }];
  } else {
    const buttons = cats.map((c, i) => ({ type: 2, style: 1, custom_id: `tk_open:${c.id}`, label: label(c, i), emoji: { name: c.emoji } }));
    components = [];
    for (let i = 0; i < buttons.length; i += 5) components.push({ type: 1, components: buttons.slice(i, i + 5) });
  }
  return { flags: 32768, components: [panelContainer(cfg.embed, components)], allowed_mentions: { parse: [] } };
}
async function publishPanel(ctx, requested, editOnly) {
  const row = await one(ctx.db, `SELECT ${TK_COLS} FROM tickets_configs WHERE bot_id = ? AND guild_id = ?`, [ctx.bot, ctx.gid]);
  const cfg = ticketsFromRow(row);
  if (!cfg.categories.length) bad("Ajoute et enregistre au moins une catégorie avant d'envoyer le panneau.");
  const target = needSnow(requested || cfg.panelChannelId, "Salon du panneau");
  if (!target) bad("Choisis le salon où envoyer le panneau.");
  let channel;
  try { channel = await rest("GET", `/channels/${target}`); }
  catch (e) { bad("Salon introuvable, ou inaccessible pour le bot."); }
  if (String(channel.guild_id) !== ctx.gid || ![0, 5].includes(channel.type)) bad("Ce salon n'appartient pas à ce serveur ou n'accepte pas de messages texte.");

  let names = {};
  try { (await rest("GET", `/guilds/${ctx.gid}/channels`)).forEach((c) => { names[c.id] = c.name; }); } catch (e) { names = {}; }
  const payload = panelPayload(cfg, names);

  const fail = (e) => {
    if (e.status === 403) bad("Le bot n'a pas la permission d'envoyer des messages (ou d'intégrer des liens) dans ce salon.");
    if (e.status === 400) bad("Discord a refusé le panneau : " + e.message);
    throw new HttpError(502, "Discord ne répond pas correctement : " + e.message);
  };
  let messageId = cfg.panelMessageId, updated = false;
  if (messageId && target === cfg.panelChannelId) {
    try { await rest("PATCH", `/channels/${target}/messages/${messageId}`, { ...payload, content: null, embeds: [] }); updated = true; }
    catch (e) { if (editOnly) return null; if (e.status === 403) fail(e); if (e.status !== 404) { await rest("DELETE", `/channels/${target}/messages/${messageId}`).catch(() => {}); } messageId = null; }
  } else if (messageId && cfg.panelChannelId) {
    await rest("DELETE", `/channels/${cfg.panelChannelId}/messages/${messageId}`).catch(() => {});   // le panneau change de salon : on retire l'ancien
    messageId = null;
  }
  if (!updated) {
    if (editOnly) return null;   // assistance : on ne publie jamais un nouveau message
    let sent;
    try { sent = await rest("POST", `/channels/${target}/messages`, payload); } catch (e) { fail(e); }
    messageId = sent.id;
    await ctx.db.execute("UPDATE tickets_configs SET panel_channel_id = ?, panel_message_id = ?, updated_at = ? WHERE bot_id = ? AND guild_id = ?", [target, messageId, Date.now(), ctx.bot, ctx.gid]);
  }
  return { channelId: target, messageId, updated };
}

module.exports = { get, post };
