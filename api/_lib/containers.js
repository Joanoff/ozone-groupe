// Module Container : mêmes règles et même table que le bot (src/bot/utils/container/model.ts).
// Toute modification des limites ou du rendu doit être reportée des deux côtés.
const crypto = require("crypto");
const base = require("./turso");
const session = require("./session");
const livePerms = require("./live-perms");
const admins = require("./admins");
const config = require("./config");
const discord = require("./discord");
const readToken = require("./tokens");
const { HttpError, send } = require("./http");

const TOKEN_ENV = "DEVCENTER_BOT_TOKEN";
const LIMITS = { projects: 25, name: 80, elements: 25, components: 40, text: 4000, images: 10, buttons: 5, buttonLabel: 80, url: 512, alt: 1024, history: 20 };
const NOT_READY = "Devcenter n'a pas encore créé la table des containers : lance le bot mis à jour une fois.";

const bad = (msg) => { throw new HttpError(400, msg); };
const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
const list = (v) => (Array.isArray(v) ? v : []);
const newId = () => crypto.randomBytes(4).toString("hex");

function text(value, max, label) {
  const out = typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
  if (out.length > max) bad(`${label} : ${max} caractères au maximum.`);
  return out;
}

function url(value, label) {
  const out = typeof value === "string" ? value.trim() : "";
  if (!out) return "";
  let ok = out.length <= LIMITS.url && /^https?:\/\/[^\s|]+$/i.test(out);
  if (ok) { try { ok = new URL(out).hostname.includes("."); } catch { ok = false; } }
  if (!ok) bad(`${label} : lien http(s) invalide (${LIMITS.url} caractères au maximum).`);
  return out;
}

const CUSTOM_EMOJI = /^<(a?):(\w{2,32}):(\d{15,25})>$/;
function parseEmoji(value) {
  const custom = CUSTOM_EMOJI.exec(value);
  if (custom) return { id: custom[3], name: custom[2], animated: custom[1] === "a" };
  const onlyEmoji = [...value].every((c) => /\p{Extended_Pictographic}|\p{Emoji_Component}|\u200D|\uFE0F/u.test(c));
  const visible = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(value) || value.includes("\u20E3");
  return onlyEmoji && visible && value.length <= 16 ? { name: value } : null;
}

function uniqueId(value, seen) {
  let id = typeof value === "string" && /^[a-f0-9]{8}$/.test(value) ? value : newId();
  while (seen.has(id)) id = newId();
  seen.add(id);
  return id;
}

function readBlock(value, seen) {
  const raw = obj(value), id = uniqueId(raw.id, seen);
  if (raw.type === "text") return { id, type: "text", content: text(raw.content, LIMITS.text, "Texte"), thumbnail: url(raw.thumbnail, "Miniature") };
  if (raw.type === "separator") return { id, type: "separator", divider: raw.divider !== false, large: raw.large === true };
  if (raw.type === "images") {
    const items = list(raw.items);
    if (items.length > LIMITS.images) bad(`${LIMITS.images} images au maximum par bloc.`);
    return { id, type: "images", items: items.map((i) => ({ url: url(obj(i).url, "Image"), alt: text(obj(i).alt, LIMITS.alt, "Description d'image") })) };
  }
  if (raw.type === "buttons") {
    const buttons = list(raw.buttons);
    if (buttons.length > LIMITS.buttons) bad(`${LIMITS.buttons} boutons au maximum par ligne.`);
    return {
      id, type: "buttons",
      buttons: buttons.map((b) => {
        const emoji = text(obj(b).emoji, 60, "Emoji");
        if (emoji && !parseEmoji(emoji)) bad(`Emoji invalide : « ${emoji} ».`);
        const label = text(obj(b).label, LIMITS.buttonLabel, "Libellé du bouton");
        if (label.includes("|")) bad("Le libellé d'un bouton ne peut pas contenir le caractère « | ».");
        return { label, url: url(obj(b).url, "Lien du bouton"), emoji };
      }),
    };
  }
  return bad("Type de bloc inconnu.");
}

function parseDesign(value) {
  const seen = new Set();
  const containers = list(obj(value).containers);
  if (containers.length > LIMITS.elements) bad(`${LIMITS.elements} éléments au maximum (containers et blocs).`);
  const design = {
    containers: containers.map((c) => {
      const raw = obj(c);
      const color = typeof raw.color === "string" ? raw.color.trim().toLowerCase() : "";
      if (color && !/^#[0-9a-f]{6}$/.test(color)) bad("Couleur invalide (format #rrggbb).");
      const blocks = list(raw.blocks);
      if (blocks.length > LIMITS.elements) bad(`${LIMITS.elements} éléments au maximum (containers et blocs).`);
      return { id: uniqueId(raw.id, seen), color, spoiler: raw.spoiler === true, blocks: blocks.map((b) => readBlock(b, seen)) };
    }),
  };
  let elements = 0, components = 0, chars = 0;
  for (const c of design.containers) {
    elements++; components++;
    for (const b of c.blocks) {
      elements++;
      components += b.type === "text" ? (b.thumbnail ? 3 : 1) : b.type === "buttons" ? 1 + b.buttons.length : 1;
      if (b.type === "text") chars += b.content.length;
    }
  }
  if (elements > LIMITS.elements) bad(`${LIMITS.elements} éléments au maximum (containers et blocs).`);
  if (components > LIMITS.components) bad(`Discord limite un message à ${LIMITS.components} composants.`);
  if (chars > LIMITS.text) bad(`Discord limite un message à ${LIMITS.text} caractères de texte.`);
  return design;
}

const LABELS = { text: "Texte", separator: "Séparateur", images: "Images", buttons: "Boutons lien" };
function problems(d) {
  const out = [];
  d.containers.forEach((c, i) => {
    if (!c.blocks.length) out.push(`Container ${i + 1} : il est vide.`);
    c.blocks.forEach((b, j) => {
      const where = `Container ${i + 1}, bloc ${j + 1} (${LABELS[b.type]})`;
      if (b.type === "text" && !b.content) out.push(`${where} : le texte est vide.`);
      if (b.type === "images" && (!b.items.length || b.items.some((x) => !x.url))) out.push(`${where} : un lien d'image manque.`);
      if (b.type === "buttons" && (!b.buttons.length || b.buttons.some((x) => !x.url || (!x.label && !x.emoji))))
        out.push(`${where} : chaque bouton doit avoir un lien et un libellé ou un emoji.`);
    });
  });
  if (!d.containers.length) out.push("Ajoutez au moins un container.");
  return out;
}

function renderDesign(d) {
  const out = [];
  for (const c of d.containers) {
    const parts = [];
    for (const b of c.blocks) {
      if (b.type === "text") {
        if (!b.content) continue;
        const display = { type: 10, content: b.content };
        parts.push(b.thumbnail ? { type: 9, components: [display], accessory: { type: 11, media: { url: b.thumbnail } } } : display);
      } else if (b.type === "separator") {
        parts.push({ type: 14, divider: b.divider, spacing: b.large ? 2 : 1 });
      } else if (b.type === "images") {
        const items = b.items.filter((x) => x.url).map((x) => ({ media: { url: x.url }, ...(x.alt ? { description: x.alt } : {}) }));
        if (items.length) parts.push({ type: 12, items });
      } else {
        const buttons = b.buttons.filter((x) => x.url && (x.label || x.emoji)).map((x) => ({
          type: 2, style: 5, url: x.url, ...(x.label ? { label: x.label } : {}), ...(x.emoji ? { emoji: parseEmoji(x.emoji) } : {}),
        }));
        if (buttons.length) parts.push({ type: 1, components: buttons });
      }
    }
    if (!parts.length) continue;
    out.push({ type: 17, components: parts, ...(c.color ? { accent_color: parseInt(c.color.slice(1), 16) } : {}), ...(c.spoiler ? { spoiler: true } : {}) });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Accès : Administrateur ET Gérer le serveur, revérifiés auprès de Discord.
// ---------------------------------------------------------------------------

async function authorize(req, id) {
  const s = await session.require(req);
  const g = session.guildOf(s, id);
  const live = await livePerms.check(g.id, s.userId);
  // En cas de doute (Discord injoignable, bot absent), on refuse.
  if (!live || !live.member || !live.admin) throw new HttpError(403, "Le module Container nécessite les permissions Administrateur et Gérer le serveur.");
  if ((await discord.botIn(g.id, TOKEN_ENV)) === false) throw new HttpError(409, "Devcenter n'est pas sur ce serveur");
  let db;
  try { db = base.forEnv("DEVCENTER_TURSO_DATABASE_URL", "DEVCENTER_TURSO_AUTH_TOKEN"); }
  catch { throw new HttpError(503, "La base Devcenter n'est pas reliée au site."); }
  return { s, gid: g.id, db, bot: config.DEVCENTER_BOT_ID };
}

const table = async (fn) => {
  try { return await fn(); }
  catch (e) {
    if (/no such (table|column)/i.test(e.message)) throw new HttpError(503, NOT_READY);
    throw e;
  }
};
const WHERE = "bot_id = ? AND guild_id = ? AND id = ?";
const json = (v, fb) => { try { return JSON.parse(v); } catch { return fb; } };
const cleanName = (v) => String(typeof v === "string" ? v : "").replace(/\s+/g, " ").trim().slice(0, LIMITS.name) || "Sans nom";

async function find(ctx, id) {
  const [row] = await table(() => ctx.db.query(`SELECT * FROM containers WHERE ${WHERE}`, [ctx.bot, ctx.gid, String(id || "")]));
  if (!row) throw new HttpError(404, "Ce projet n'existe plus.");
  return row;
}

async function get(req, res) {
  const id = new URL(req.url, "http://x").searchParams.get("id");
  const ctx = await authorize(req, id);
  const rows = await table(() => ctx.db.query(
    "SELECT id, name, data, rev, channel_id, message_id FROM containers WHERE bot_id = ? AND guild_id = ? ORDER BY created_at", [ctx.bot, ctx.gid]));
  send(res, 200, {
    projects: rows.map((r) => ({ id: r.id, name: r.name, rev: Number(r.rev), design: json(r.data, { containers: [] }), channelId: r.channel_id ? String(r.channel_id) : null })),
    limits: LIMITS,
  });
}

async function create(ctx, name, design) {
  const id = crypto.randomBytes(6).toString("hex"), now = Date.now();
  // Limite vérifiée dans l'insertion elle-même, pour résister aux requêtes simultanées.
  const added = await table(() => ctx.db.execute(
    "INSERT INTO containers (bot_id, guild_id, id, name, data, past, future, rev, created_at, updated_at) SELECT ?, ?, ?, ?, ?, '[]', '[]', 0, ?, ? " +
    "WHERE (SELECT COUNT(*) FROM containers WHERE bot_id = ? AND guild_id = ?) < ?",
    [ctx.bot, ctx.gid, id, cleanName(name), JSON.stringify(design), now, now, ctx.bot, ctx.gid, LIMITS.projects]));
  if (!added.changed) bad(`${LIMITS.projects} projets au maximum par serveur.`);
  return id;
}

async function save(ctx, b) {
  const row = await find(ctx, b.id), design = parseDesign(b.design);
  const conflict = () => { throw new HttpError(409, "Ce projet a été modifié ailleurs (Discord ou autre onglet). Abandonne tes modifications pour le recharger."); };
  if (Number(row.rev) !== b.rev) conflict();
  const before = json(row.data, { containers: [] });
  // La version précédente rejoint l'historique : /container peut donc annuler une modification faite ici.
  const changed = JSON.stringify(before) !== JSON.stringify(design);
  const past = changed ? json(row.past, []).concat([before]).slice(-LIMITS.history) : json(row.past, []);
  const result = await ctx.db.execute(
    `UPDATE containers SET name = ?, data = ?, past = ?, future = ?, rev = rev + 1, updated_at = ? WHERE ${WHERE} AND rev = ?`,
    [cleanName(b.name), JSON.stringify(design), JSON.stringify(past), changed ? "[]" : row.future, Date.now(), ctx.bot, ctx.gid, row.id, b.rev]);
  if (!result.changed) conflict();
  return { rev: b.rev + 1 };
}

async function rest(method, path, body) {
  const token = readToken(TOKEN_ENV);
  if (!token) throw new HttpError(503, "DEVCENTER_BOT_TOKEN manquant : le site ne peut pas écrire sur Discord.");
  const res = await fetch("https://discord.com/api/v10" + path, {
    method, signal: AbortSignal.timeout(10000),
    headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) { const err = new Error((data && data.message) || `Discord ${res.status}`); err.status = res.status; throw err; }
  return data;
}

async function publish(ctx, b) {
  const row = await find(ctx, b.id), design = parseDesign(json(row.data, {}));
  if (Number(row.rev) !== b.rev) throw new HttpError(409, "Ce projet a été modifié ailleurs : recharge la page avant de publier.");
  const issues = problems(design);
  if (issues.length) bad("Publication impossible. " + issues.slice(0, 3).join(" "));
  const channel = String(b.channel || ""), catalog = await discord.guildCatalog(ctx.gid, TOKEN_ENV);
  if (!catalog || !catalog.channels.some((c) => c.id === channel && (c.type === 0 || c.type === 5))) bad("Choisis un salon textuel de ce serveur.");
  const payload = { flags: 32768, components: renderDesign(design), allowed_mentions: { parse: [] } };
  const refused = (e) => { if (e instanceof HttpError) throw e; throw new HttpError(e.status >= 500 ? 502 : 400, "Discord a refusé le message : " + e.message); };
  let sent = null;
  if (row.message_id && String(row.channel_id) === channel)
    sent = await rest("PATCH", `/channels/${channel}/messages/${row.message_id}`, payload).catch((e) => (e.status === 404 ? null : refused(e)));
  const updated = !!sent;
  if (!sent) sent = await rest("POST", `/channels/${channel}/messages`, payload).catch(refused);
  await ctx.db.execute(`UPDATE containers SET channel_id = ?, message_id = ? WHERE ${WHERE}`, [channel, sent.id, ctx.bot, ctx.gid, row.id]);
  return { channelId: channel, updated };
}

async function post(req, res, b) {
  const ctx = await authorize(req, b.guild);
  let out = {};
  if (b.action === "create") out = { id: await create(ctx, b.name, { containers: [{ id: newId(), color: "", spoiler: false, blocks: [] }] }) };
  else if (b.action === "duplicate") {
    const row = await find(ctx, b.id);
    out = { id: await create(ctx, cleanName(row.name).slice(0, 70) + " (copie)", parseDesign(json(row.data, {}))) };
  } else if (b.action === "save") out = await save(ctx, b);
  else if (b.action === "delete") await table(() => ctx.db.execute(`DELETE FROM containers WHERE ${WHERE}`, [ctx.bot, ctx.gid, String(b.id || "")]));
  else if (b.action === "publish") out = await publish(ctx, b);
  else bad("Action inconnue");
  if (req.headers["x-ozone-assist"] === "edit") await admins.log({ userId: ctx.s.userId, username: ctx.s.username }, ctx.gid, `Devcenter · Container (${b.action})`, { id: b.id });
  send(res, 200, { ok: true, ...out });
}

module.exports = { get, post, parseDesign, renderDesign, problems, LIMITS };
