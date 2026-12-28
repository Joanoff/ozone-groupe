// Profil Bot depuis le site. Le panel envoyé au support doit rester identique à celui du bot
// (src/bot/utils/profilbot/approval.ts) : c'est le bot qui traite les boutons Accepter / Refuser.
const readToken = require("./tokens");
const { call } = require("./discord");
const { HttpError } = require("./http");

const API = "https://discord.com/api/v10";
const CHANNEL = "1587045698988150784";
const ROLES = ["1584933041363484702", "1584933007855456287"];
const TITLES = { nick: "Nom du bot", avatar: "Photo de profil", banner: "Bannière", bio: "Description" };
const MAX = { nick: 32, bio: 190, image: 3 * 1024 * 1024 }; // Vercel limite le corps à 4,5 Mo
const recent = new Map();

async function discord(method, path, body) {
  const token = readToken("DEVCENTER_BOT_TOKEN");
  if (!token) throw new HttpError(503, "DEVCENTER_BOT_TOKEN manquant.");
  const form = body instanceof FormData;
  const res = await fetch(API + path, {
    method, signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bot ${token}`, ...(form ? {} : { "Content-Type": "application/json" }) },
    body: form ? body : body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new HttpError(502, `Discord a refusé : ${(data && data.message) || res.status}`);
  return data;
}

const parse = (s) => { try { return JSON.parse(s) || null; } catch { return null; } };

async function read(db, bot, gid) {
  try {
    // call() attend et réessaie quand Discord limite les requêtes (429).
    const m = await call(`/guilds/${gid}/members/${bot}`, { headers: { Authorization: `Bot ${readToken("DEVCENTER_BOT_TOKEN")}` } });
    const cdn = (kind, hash) => hash ? `https://cdn.discordapp.com/guilds/${gid}/users/${bot}/${kind}/${hash}.png?size=512` : null;
    const rows = await db.query("SELECT bio, name_style FROM bot_profiles WHERE bot_id = ? AND guild_id = ?", [bot, gid]).catch(() => []);
    return { name: m.user.username, nick: m.nick || null, avatar: cdn("avatars", m.avatar), banner: cdn("banners", m.banner), bio: (rows[0] && rows[0].bio) || null, style: parse(rows[0] && rows[0].name_style) };
  } catch (e) {
    console.error("[profil bot]", e.message);
    return null;
  }
}

async function reset(ctx, field) {
  await discord("PATCH", `/guilds/${ctx.gid}/members/@me`, { [field]: null });
  if (field === "bio") await ctx.db.execute("UPDATE bot_profiles SET bio = NULL, updated_at = ? WHERE bot_id = ? AND guild_id = ?", [Date.now(), ctx.bot, ctx.gid]);
}

async function request(ctx, field, value) {
  const image = field === "avatar" || field === "banner";
  let file = null, text = "";
  if (image) {
    const m = /^data:image\/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(value));
    if (!m) throw new HttpError(400, "Image PNG, JPG, GIF ou WebP attendue.");
    const data = Buffer.from(m[2], "base64");
    if (data.length > MAX.image) throw new HttpError(400, "Image trop lourde (3 Mo maximum depuis le site).");
    file = { name: `${field}.${m[1]}`, blob: new Blob([data], { type: `image/${m[1]}` }) };
  } else {
    text = typeof value === "string" ? value.replace(/\r/g, "").trim() : "";
    if (!text || text.length > MAX[field] || (field === "nick" && text.includes("\n"))) throw new HttpError(400, `Texte invalide (${MAX[field]} caractères maximum).`);
  }
  const key = `${ctx.gid}:${field}`;
  if (Date.now() - (recent.get(key) || 0) < 60000) throw new HttpError(429, "Une demande vient d'être envoyée, patiente une minute.");

  const guild = await discord("GET", `/guilds/${ctx.gid}`);
  const user = ctx.s.userId;
  const line = { type: 14, divider: true };
  const say = (content, extra) => ({ type: 10, content, ...extra });
  const button = (choice, label, style) => ({ type: 2, style, label, custom_id: `pbv:${choice}:${ctx.gid}:${user}:${field}` });
  const payload = {
    flags: 32768,
    allowed_mentions: { roles: ROLES },
    components: [{ type: 17, accent_color: 0xf0b232, components: [
      say(`### Demande de changement : ${TITLES[field]}\n${ROLES.map((r) => `<@&${r}>`).join(" ")}`),
      line,
      say(`> **Bot :** <@${ctx.bot}>\n> **Serveur :** ${guild.name} (\`${ctx.gid}\`)\n> **Demandé par :** <@${user}> (\`${user}\`)`),
      line,
      ...(file
        ? [{ type: 12, items: [{ media: { url: `attachment://${file.name}` } }] }]
        : [say("**Nouvelle valeur**"), say(text.split("\n").map((l) => `> ${l}`).join("\n"), { id: 100 })]),
      line,
      { type: 1, components: [button("ok", "Accepter", 3), button("no", "Refuser", 4)] },
    ] }],
  };
  let body = payload;
  if (file) {
    body = new FormData();
    body.append("payload_json", JSON.stringify({ ...payload, attachments: [{ id: 0, filename: file.name }] }));
    body.append("files[0]", file.blob, file.name);
  }
  await discord("POST", `/channels/${CHANNEL}/messages`, body);
  recent.set(key, Date.now());
}

// Style du nom : appliqué tout de suite, comme sur Discord.
const FONTS = [11, 12, 3, 4, 6, 7, 8, 10, 13, 14, 15, 16];
const EFFECTS = { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 8: 1, 7: 5 }; // effet : nombre de couleurs

async function style(ctx, v) {
  const ok = v === null || (v && FONTS.includes(v.font) && Object.prototype.hasOwnProperty.call(EFFECTS, v.effect) &&
    Array.isArray(v.colors) && v.colors.length === EFFECTS[v.effect] && v.colors.every((c) => Number.isInteger(c) && c >= 0 && c <= 0xffffff));
  if (!ok) throw new HttpError(400, "Style invalide");
  const clean = v && { font: v.font, effect: v.effect, colors: v.colors };
  await discord("PATCH", `/guilds/${ctx.gid}/members/@me`, {
    display_name_font_id: clean && clean.font, display_name_effect_id: clean && clean.effect, display_name_colors: clean && clean.colors,
  });
  const now = Date.now();
  await ctx.db.execute(
    "INSERT INTO bot_profiles (bot_id, guild_id, name_style, created_at, updated_at) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT(bot_id, guild_id) DO UPDATE SET name_style = excluded.name_style, updated_at = excluded.updated_at",
    [ctx.bot, ctx.gid, clean && JSON.stringify(clean), now, now]);
}

async function post(ctx, b) {
  if (b.field === "style") return style(ctx, b.value);
  if (!Object.prototype.hasOwnProperty.call(TITLES, b.field)) throw new HttpError(400, "Champ inconnu");
  if (b.value === null) await reset(ctx, b.field);
  else await request(ctx, b.field, b.value);
}

module.exports = { read, post };
