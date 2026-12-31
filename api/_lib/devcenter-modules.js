// Modules Devcenter : Absences, Sauvegardes, Alerte bump et Casino.
// Les bornes et les valeurs par défaut reprennent celles du bot (src/bot/utils/*).
const crypto = require("crypto");
const readToken = require("./tokens");
const discord = require("./discord");
const { HttpError } = require("./http");

const TOKEN_ENV = "DEVCENTER_BOT_TOKEN";
const bad = (msg, status = 400) => { throw new HttpError(status, msg); };
const SNOWFLAKE = /^\d{15,25}$/;
const json = (v, fb) => { if (typeof v !== "string") return v == null ? fb : v; try { return JSON.parse(v); } catch (e) { return fb; } };

/* ---------- Validation : chaque règle renvoie la valeur à enregistrer, ou undefined si refusée ---------- */
const bool = (v) => (typeof v === "boolean" ? (v ? 1 : 0) : undefined);
const int = (min, max) => (v) => (Number.isInteger(v) && v >= min && v <= max ? v : undefined);
const oneOf = (list) => (v) => (list.includes(Number(v)) ? Number(v) : undefined);
const text = (max) => (v) => (typeof v === "string" && v.length <= max ? v.trim() : undefined);
const snow = (v) => (v === null || v === "" ? null : typeof v === "string" && SNOWFLAKE.test(v) ? v : undefined);
const roleIds = (v) => (Array.isArray(v) && v.length <= 10 && v.every((x) => typeof x === "string" && SNOWFLAKE.test(x)) ? JSON.stringify([...new Set(v)]) : undefined);
const color = (v) => (v === "" || v === null ? null : /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : undefined);
const timezone = (v) => { try { new Intl.DateTimeFormat("fr-FR", { timeZone: v || "?" }); return v; } catch (e) { return undefined; } };
const PARTS = ["members", "bans", "emojis", "configs"];
const MENTIONS = ["none", "role", "here", "everyone"];
const mention = (v) => (MENTIONS.includes(v) ? v : undefined);
const senderRoles = (v) => (Array.isArray(v) && v.length <= 5 ? roleIds(v) : undefined);

const SPECS = {
  absences: {
    table: "absence_configs",
    defaults: { enabled: 0, require_approval: 0, reason_required: 0, show_reasons: 0, dm_notify: 1, max_days: 0, timezone: "Europe/Paris",
      review_channel_id: null, log_channel_id: null, board_channel_id: null, absent_role_id: null, manager_role_ids: "[]", allowed_role_ids: "[]",
      title: "", description: "", button_label: "", color: null, nick_prefix: "" },
    cols: { enabled: bool, require_approval: bool, reason_required: bool, show_reasons: bool, dm_notify: bool, max_days: int(0, 365), timezone,
      review_channel_id: snow, log_channel_id: snow, board_channel_id: snow, absent_role_id: snow, manager_role_ids: roleIds, allowed_role_ids: roleIds,
      title: text(100), description: text(1000), button_label: text(40), color, nick_prefix: text(10) },
  },
  backup: {
    table: "backup_configs", admin: true,
    defaults: { enabled: 0, interval_hours: 24, keep: 5, parts: JSON.stringify(PARTS) },
    cols: { enabled: bool, interval_hours: oneOf([6, 12, 24, 72, 168]), keep: oneOf([1, 3, 5, 10]),
      part_members: bool, part_bans: bool, part_emojis: bool, part_configs: bool },
  },
  bump: {
    table: "bump_configs",
    defaults: { enabled: 0, channel_id: null, role_id: null, ping_bumper: 0, thanks: 1, delete_previous: 1, reminder_text: "", thanks_text: "", color: null, platforms: "[]" },
    cols: { enabled: bool, channel_id: snow, role_id: snow, ping_bumper: bool, thanks: bool, delete_previous: bool,
      reminder_text: text(1000), thanks_text: text(1000), color },
  },
  casino: {
    table: "casino_configs", admin: true,
    defaults: { enabled: 1, channel_id: null, start_chips: 1000, daily_amount: 500, min_bet: 10, max_bet: 5000, steal_enabled: 1, steal_cooldown_min: 60 },
    cols: { enabled: bool, channel_id: snow, start_chips: int(0, 1000000), daily_amount: int(0, 1000000), min_bet: int(1, 1000000),
      max_bet: int(1, 100000000), steal_enabled: bool, steal_cooldown_min: int(1, 10080) },
  },
  // Mentions et droits d'envoi des partenariats (réservés aux administrateurs, comme /config sur Discord).
  partnershipNotify: {
    table: "partnership_configs", admin: true,
    defaults: { enabled: 1, cooldown: 86400000, manager_id: null, manager_role: null, manager_mention: "none", staff_role: null,
      staff_mention: "none", sender_roles: "[]", send_mentions: '["none"]', global_cooldown: 3600000 },
    cols: { manager_id: snow, manager_role: snow, manager_mention: mention, staff_role: snow, staff_mention: mention,
      sender_roles: senderRoles, send_none: bool, send_role: bool, send_here: bool, send_everyone: bool, global_cooldown: int(0, 2592000000) },
  },
};

/* ---------- Discord ---------- */
function api(path) {
  const token = readToken(TOKEN_ENV);
  if (!token) bad("DEVCENTER_BOT_TOKEN manquant sur le site.", 503);
  return discord.call(path, { headers: { Authorization: `Bot ${token}` } });
}

async function guildContext(gid, userId) {
  const [guild, roles, member] = await Promise.all([
    api(`/guilds/${gid}`), api(`/guilds/${gid}/roles`),
    api(`/guilds/${gid}/members/${userId}`).catch(() => null),
  ]);
  const owner = String(guild.owner_id) === String(userId);
  const mine = roles.filter((r) => r.id === String(gid) || (member && member.roles.includes(r.id)));
  const perms = mine.reduce((all, r) => all | BigInt(r.permissions), 0n);
  const top = Math.max(0, ...mine.map((r) => r.position));
  return { roles, owner, perms, top, admin: owner || (perms & 0x8n) !== 0n };
}

// Administrateur, ManageGuild, ManageRoles, ManageChannels, ManageMessages, ManageWebhooks,
// ManageNicknames, Ban, Kick, Timeout, MentionEveryone : même liste que le bot.
const DANGEROUS = [1, 2, 3, 4, 5, 13, 17, 27, 28, 29, 40].reduce((all, bit) => all | (1n << BigInt(bit)), 0n);

async function checkTargets(ctx, key, vals) {
  const channels = Object.entries(vals).filter(([c, v]) => c.endsWith("channel_id") && v);
  if (channels.length) {
    const catalog = await discord.guildCatalog(ctx.gid, TOKEN_ENV);
    for (const [, id] of channels) {
      if (!catalog || !catalog.channels.some((c) => c.id === id && [0, 5].includes(c.type))) bad("Ce salon n'appartient pas à ce serveur ou n'accepte pas de messages.");
    }
  }
  const lists = ["manager_role_ids", "allowed_role_ids"].flatMap((c) => json(vals[c], []));
  lists.push(...json(vals.sender_roles, []), ...[vals.manager_role, vals.staff_role].filter(Boolean));
  const single = vals.absent_role_id || vals.role_id;
  if (!single && !lists.length) return;
  const g = await guildContext(ctx.gid, ctx.s.userId);
  const find = (id) => (id !== ctx.gid && g.roles.find((r) => r.id === id)) || bad("Ce rôle n'appartient pas à ce serveur.");
  lists.forEach(find);
  if (vals.absent_role_id) {
    const role = find(vals.absent_role_id);
    const me = await api(`/guilds/${ctx.gid}/members/${ctx.bot}`);
    const botTop = Math.max(0, ...g.roles.filter((r) => me.roles.includes(r.id)).map((r) => r.position));
    if (role.managed) bad("Ce rôle ne peut pas être attribué.");
    if (BigInt(role.permissions) & DANGEROUS) bad("Ce rôle possède des permissions de modération ou de gestion.");
    if (role.position >= botTop) bad("Ce rôle est au-dessus (ou au niveau) du rôle du bot.");
    if (!ctx.assist && !g.owner && role.position >= g.top) bad("Ce rôle doit être en dessous de ton rôle le plus élevé.", 403);
  }
  if (key === "bump" && vals.role_id) {
    const role = find(vals.role_id);
    const mayMention = g.owner || (g.perms & (0x8n | 0x20000n)) !== 0n;
    if (!role.mentionable && !mayMention) bad("Choisis un rôle mentionnable.", 403);
  }
}

async function needAdmin(ctx) {
  if (ctx.assist) return;
  if (!(await guildContext(ctx.gid, ctx.s.userId)).admin) bad("Ce module est réservé aux administrateurs du serveur.", 403);
}

/* ---------- Lecture ---------- */
async function read(ctx, { safe, memberNames }) {
  const { db, bot, gid, s } = ctx, w = [bot, gid], now = Date.now();
  const list = async (sql, args = w) => (await safe(db, sql, args)) || [];
  const where = "WHERE bot_id = ? AND guild_id = ?";

  const [absRows, open, bakRows, backups, bumpRows, bumpTop, casRows, casTop, partRows, g] = await Promise.all([
    list(`SELECT * FROM absence_configs ${where}`),
    list(`SELECT id, user_id, start_at, end_at, reason, status FROM absences ${where} AND status IN ('PENDING','APPROVED') ORDER BY start_at LIMIT 50`),
    list(`SELECT * FROM backup_configs ${where}`),
    list(`SELECT id, name, kind, size, summary, created_at FROM backups ${where} ORDER BY created_at DESC LIMIT 25`),
    list(`SELECT * FROM bump_configs ${where}`),
    list(`SELECT user_id, count FROM bump_users ${where} ORDER BY count DESC LIMIT 10`),
    list(`SELECT * FROM casino_configs ${where}`),
    list(`SELECT user_id, chips, bank, escrow FROM casino_users ${where} ORDER BY chips + bank + escrow DESC LIMIT 10`),
    list(`SELECT * FROM partnership_configs ${where}`),
    guildContext(gid, s.userId).catch(() => null),
  ]);

  const names = await memberNames(gid, [...new Set([...open.slice(0, 25), ...bumpTop, ...casTop].map((r) => String(r.user_id)))]);
  const who = (id) => ({ id: String(id), name: names[String(id)] || null });

  const forms = {};
  const raw = { absences: absRows[0], backup: bakRows[0], bump: bumpRows[0], casino: casRows[0], partnershipNotify: partRows[0] };
  for (const [key, spec] of Object.entries(SPECS)) {
    const row = { ...spec.defaults, ...(raw[key] || {}) };
    const out = {};
    for (const [col, rule] of Object.entries(spec.cols)) {
      if (col.startsWith("part_")) out[col] = json(row.parts, PARTS).includes(col.slice(5));
      else if (col.startsWith("send_")) out[col] = json(row.send_mentions, ["none"]).includes(col.slice(5));
      else if (col === "sender_roles") out[col] = json(row[col], []);
      else if (rule === bool) out[col] = !!row[col];
      else if (rule === color) out[col] = row[col] == null ? "" : "#" + Number(row[col]).toString(16).padStart(6, "0");
      else if (rule === roleIds) out[col] = json(row[col], []);
      else if (col.endsWith("_id")) out[col] = row[col] == null ? null : String(row[col]);
      else if (col === "interval_hours" || col === "keep") out[col] = String(row[col]);
      else out[col] = row[col];
    }
    out.configured = !!raw[key];
    forms[key] = out;
  }

  return {
    forms,
    data: {
      admin: !!ctx.assist || !!(g && g.admin),
      absences: {
        open: open.map((a) => ({ id: Number(a.id), member: who(a.user_id), start: Number(a.start_at), end: Number(a.end_at),
          reason: String(a.reason || "").slice(0, 200), pending: a.status === "PENDING", started: a.status === "APPROVED" && Number(a.start_at) <= now })),
      },
      backup: {
        lastAutoAt: (bakRows[0] && bakRows[0].last_auto_at) || null,
        list: backups.map((b) => ({ id: String(b.id), name: b.name, kind: b.kind, size: Number(b.size) || 0, summary: json(b.summary, {}), at: Number(b.created_at) })),
      },
      bump: { platforms: platformsOf(bumpRows[0]), top: bumpTop.map((r) => ({ member: who(r.user_id), count: Number(r.count) || 0 })) },
      casino: { top: casTop.map((r) => ({ member: who(r.user_id), chips: Number(r.chips) || 0, bank: Number(r.bank) || 0, escrow: Number(r.escrow) || 0 })) },
    },
  };
}

/* ---------- Écriture ---------- */
const noTable = (e) => {
  if (/no such (table|column)/i.test(e.message)) throw new HttpError(503, "Le bot n'a pas encore créé les tables de ce module : mets-le à jour et lance-le une fois.");
  throw e;
};

async function upsert(ctx, spec, vals) {
  const { db, bot, gid } = ctx, now = Date.now();
  const names = Object.keys(vals);
  const r = await db.execute(`UPDATE ${spec.table} SET ${names.map((c) => `${c} = ?`).join(", ")}, updated_at = ? WHERE bot_id = ? AND guild_id = ?`,
    [...names.map((c) => vals[c]), now, bot, gid]);
  if (r.changed) return;
  const row = { ...spec.defaults, ...vals }, cols = Object.keys(row);
  await db.execute(`INSERT INTO ${spec.table} (bot_id, guild_id, ${cols.join(", ")}, created_at, updated_at) VALUES (?, ?, ${cols.map(() => "?").join(", ")}, ?, ?)`,
    [bot, gid, ...cols.map((c) => row[c]), now, now]);
}

async function saveConfig(ctx, key, values) {
  const spec = SPECS[key];
  if (!values || typeof values !== "object" || Array.isArray(values) || !Object.keys(values).length) bad("Rien à modifier");
  const vals = {};
  for (const [col, v] of Object.entries(values)) {
    const clean = Object.prototype.hasOwnProperty.call(spec.cols, col) ? spec.cols[col](v) : undefined;
    if (clean === undefined) bad(`Valeur invalide pour « ${col} »`);
    vals[col] = clean;
  }
  if (spec.admin) await needAdmin(ctx);
  await checkTargets(ctx, key, vals);

  const cur = (await ctx.db.query(`SELECT * FROM ${spec.table} WHERE bot_id = ? AND guild_id = ?`, [ctx.bot, ctx.gid]))[0];
  if (key === "casino") {
    const next = { ...spec.defaults, ...cur, ...vals };
    if (next.min_bet > next.max_bet) bad("La mise minimale dépasse la mise maximale.");
  }
  if (key === "backup") {
    const parts = new Set(json(cur && cur.parts, PARTS));
    for (const p of PARTS) {
      if (`part_${p}` in vals) { vals[`part_${p}`] ? parts.add(p) : parts.delete(p); delete vals[`part_${p}`]; }
    }
    if ("enabled" in values || Object.keys(values).some((c) => c.startsWith("part_"))) vals.parts = JSON.stringify(PARTS.filter((p) => parts.has(p)));
  }
  if (key === "partnershipNotify" && MENTIONS.some((m) => `send_${m}` in vals)) {
    const allowed = new Set(json(cur && cur.send_mentions, ["none"]));
    for (const m of MENTIONS) {
      if (`send_${m}` in vals) { vals[`send_${m}`] ? allowed.add(m) : allowed.delete(m); delete vals[`send_${m}`]; }
    }
    if (!allowed.size) bad("Autorise au moins une mention.");
    vals.send_mentions = JSON.stringify(MENTIONS.filter((m) => allowed.has(m)));
  }
  // Nouveau salon du panneau : l'ancien message n'est plus le bon (même règle que dans le bot).
  if (key === "absences" && "board_channel_id" in vals && vals.board_channel_id !== (cur && cur.board_channel_id)) vals.board_message_id = null;
  await upsert(ctx, spec, vals);
}

/* ---------- Plateformes de bump ---------- */
const DISBOARD = { id: "disboard", name: "DISBOARD", botId: "302050872383242240", command: "/bump",
  keywords: ["bump done", "bump effectué", "bot-command-image-bump"], delayMinutes: 120 };
const blank = { enabled: true, botId: null, reminderText: "", nextAt: null, lastChannelId: null, lastBumperId: null, lastBumpMessageId: null, reminderMessageId: null, reminderChannelId: null };

// `platforms` à NULL : configuration d'avant le multi-plateforme, le bot la lit comme DISBOARD.
function platformsOf(row) {
  if (!row) return [];
  if (row.platforms == null) {
    return [{ ...blank, ...DISBOARD, delayMinutes: row.delay_minutes || 120, nextAt: row.next_at || null, lastChannelId: row.last_channel_id || null,
      lastBumperId: row.last_bumper_id || null, reminderMessageId: row.reminder_message_id || null, reminderChannelId: row.reminder_channel_id || null }];
  }
  return json(row.platforms, []);
}

function changePlatforms(list, ctx, b) {
  if (b.action === "bump_add") {
    if (list.length >= 8) bad("8 plateformes au maximum.");
    if (b.preset) {
      if (list.some((p) => p.botId === DISBOARD.botId)) bad("DISBOARD est déjà ajouté.");
      return [...list, { ...blank, ...DISBOARD }];
    }
    return [...list, { ...blank, id: crypto.randomBytes(5).toString("hex"), name: "Nouvelle plateforme", command: "/bump", keywords: [], delayMinutes: 120 }];
  }
  const current = list.find((p) => p.id === b.id) || bad("Plateforme introuvable.");
  if (b.action === "bump_remove") return list.filter((p) => p !== current);
  const rules = {
    name: (v) => text(40)(v) || undefined, enabled: (v) => (typeof v === "boolean" ? v : undefined), command: (v) => text(60)(v) || undefined,
    botId: (v) => { const id = typeof v === "string" ? v.trim() : v; return id === ctx.bot ? undefined : snow(id); },
    keywords: (v) => (Array.isArray(v) && v.length <= 10 && v.every((k) => typeof k === "string" && k.length <= 80) ? v.map((k) => k.trim()).filter(Boolean) : undefined),
    delayMinutes: int(30, 1440), reminderText: text(1000),
  };
  const patch = {};
  for (const [field, v] of Object.entries(b.values || {})) {
    const clean = Object.prototype.hasOwnProperty.call(rules, field) ? rules[field](v) : undefined;
    if (clean === undefined) bad(`Valeur invalide pour « ${field} »`);
    patch[field] = clean;
  }
  // Activer / désactiver abandonne le rappel en attente (même règle que dans le bot).
  if ("enabled" in patch) patch.nextAt = null;
  return list.map((p) => (p === current ? { ...p, ...patch } : p));
}

async function savePlatforms(ctx, b) {
  const { db, bot, gid } = ctx;
  const spec = SPECS.bump;
  const load = async () => (await db.query("SELECT * FROM bump_configs WHERE bot_id = ? AND guild_id = ?", [bot, gid]))[0];
  let row = await load();
  if (!row) { await upsert(ctx, spec, { enabled: 0 }); row = await load(); }
  const next = changePlatforms(platformsOf(row), ctx, b);
  // Écriture conditionnelle : si le bot a modifié la liste entre-temps (bump reçu), rien n'est écrasé.
  const r = await db.execute("UPDATE bump_configs SET platforms = ?, updated_at = ? WHERE bot_id = ? AND guild_id = ? AND platforms IS ?",
    [JSON.stringify(next), Date.now(), bot, gid, row.platforms == null ? null : row.platforms]);
  if (!r.changed) bad("Le bot vient de modifier cette liste. Recharge la page puis réessaie.", 409);
}

/* ---------- Actions ---------- */
async function casinoUser(ctx, b) {
  const { db, bot, gid } = ctx, user = String(b.user || "").trim(), key = [bot, gid, user];
  if (!SNOWFLAKE.test(user)) bad("Identifiant de membre invalide");
  await needAdmin(ctx);
  const where = "WHERE bot_id = ? AND guild_id = ? AND user_id = ?";
  if (b.action === "casino_reset") return db.execute(`DELETE FROM casino_users ${where}`, key);
  if (!["add", "remove", "set"].includes(b.mode)) bad("Action inconnue");
  if (!int(0, 1000000000)(b.amount) && b.amount !== 0) bad("Indique un nombre entier entre 0 et 1 000 000 000.");
  const member = await api(`/guilds/${gid}/members/${user}`).catch(() => null);
  if (!member || (member.user && member.user.bot)) bad("Choisis un membre du serveur (pas un bot).");
  const cfg = (await db.query("SELECT start_chips FROM casino_configs WHERE bot_id = ? AND guild_id = ?", [bot, gid]))[0];
  const now = Date.now();
  await db.execute("INSERT OR IGNORE INTO casino_users (bot_id, guild_id, user_id, chips, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    [...key, cfg ? cfg.start_chips : 1000, now, now]);
  const sql = { add: "min(1000000000, chips + ?)", remove: "max(0, chips - ?)", set: "?" }[b.mode];
  return db.execute(`UPDATE casino_users SET chips = ${sql}, updated_at = ? ${where}`, [b.amount, now, ...key]);
}

const ACTIONS = ["bump_add", "bump_save", "bump_remove", "backup_delete", "casino_chips", "casino_reset"];
const handles = (b) => ACTIONS.includes(b.action) || (!b.action && Object.prototype.hasOwnProperty.call(SPECS, b.module));

async function post(ctx, b) {
  try {
    if (!b.action) return await saveConfig(ctx, b.module, b.values);
    if (b.action.startsWith("bump_")) return await savePlatforms(ctx, b);
    if (b.action.startsWith("casino_")) return await casinoUser(ctx, b);
    await needAdmin(ctx);
    const r = await ctx.db.execute("DELETE FROM backups WHERE bot_id = ? AND guild_id = ? AND id = ?", [ctx.bot, ctx.gid, String(b.id || "")]);
    if (!r.changed) bad("Sauvegarde introuvable.", 404);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    noTable(e);
  }
}

const tableOf = (key) => (Object.prototype.hasOwnProperty.call(SPECS, key) ? SPECS[key].table : null);

module.exports = { read, post, handles, tableOf };
