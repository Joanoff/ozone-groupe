// Page /partenaires : lecture publique et gestion par les admins. Données dans la base admin.
const store = require("./admindb");
const discord = require("./discord");
const { HttpError } = require("./http");

const TYPES = new Set(["collaborateur", "partenaire", "bot"]);
const SNOW = /^\d{15,20}$/;
const BOT_TOKENS = ["DISCORD_BOT_TOKEN", "PROTECT_BOT_TOKEN", "PLAYER2_BOT_TOKEN", "DEVCENTER_BOT_TOKEN"];
const botToken = () => BOT_TOKENS.map((n) => (process.env[n] || "").trim()).find(Boolean);
const CDN = "https://cdn.discordapp.com";
// Image Discord : les hachages « a_ » sont animés (GIF).
const image = (kind, id, hash, size) => (hash ? `${CDN}/${kind}/${id}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=${size}` : null);

async function publicList() {
  if (!store.configured()) return [];
  const db = await store.db();
  const rows = await db.query("SELECT type, name, description, url, logo, discord_id, created_at FROM partners WHERE visible = 1 ORDER BY sort, name COLLATE NOCASE");
  return Promise.all(rows.map(async ({ discord_id, ...p }) => {
    const [invite, found] = await Promise.all([serverInfo(p.url), idInfo(discord_id)]);
    const out = { ...p, ...invite };
    if (found.server) Object.assign(out, { server: true, members: found.members ?? out.members, online: found.online ?? out.online });
    if (found.banner) out.banner = found.banner;
    // La photo suit Discord, sauf si un autre logo a été saisi à la main.
    if (found.logo && (!p.logo || p.logo.startsWith(`${CDN}/avatars/`) || p.logo.startsWith(`${CDN}/icons/`))) out.logo = found.logo;
    return out;
  }));
}

// Serveur lu par son ID : possible si l'un de nos bots y est, ou s'il est visible dans la découverte Discord.
async function guildById(id) {
  for (const name of BOT_TOKENS) {
    const token = (process.env[name] || "").trim();
    if (!token) continue;
    const opts = { headers: { Authorization: `Bot ${token}` } };
    for (const path of [`/guilds/${id}?with_counts=true`, `/guilds/${id}/preview`]) {
      try {
        const g = await discord.call(path, opts);
        const banner = image("banners", id, g.banner, 600) || image("splashes", id, g.splash || g.discovery_splash, 600);
        return { server: true, name: g.name, logo: image("icons", id, g.icon, 128), banner, members: g.approximate_member_count, online: g.approximate_presence_count };
      } catch { /* bot absent de ce serveur : on essaie la suite */ }
    }
  }
  return null;
}

const found = new Map();   // ID Discord -> { at, data }

// Photo et bannière d'un bot, d'une personne ou d'un serveur (gardées 1 heure). {} si introuvable.
async function idInfo(id) {
  const token = botToken();
  if (!token || !SNOW.test(id || "")) return {};
  const hit = found.get(id);
  if (hit && Date.now() - hit.at < 3600000) return hit.data;
  let data;
  try {
    const u = await discord.call(`/users/${id}`, { headers: { Authorization: `Bot ${token}` } });
    data = { bot: !!u.bot, name: u.global_name || u.username, logo: image("avatars", id, u.avatar, 128), banner: image("banners", id, u.banner, 600) };
  } catch { data = await guildById(id); }
  if (!data) return hit ? hit.data : {};
  found.set(id, { at: Date.now(), data });
  return data;
}

const INVITE = /^https:\/\/(?:discord\.gg|discord\.com\/invite)\/([A-Za-z0-9-]{2,32})\/?$/;
const infos = new Map();   // code d'invitation -> { at, data }

// Bannière et compteurs d'un serveur, lus via son invitation (gardés 5 minutes).
async function serverInfo(url) {
  const m = INVITE.exec(url || "");
  if (!m) return {};
  const hit = infos.get(m[1]);
  if (hit && Date.now() - hit.at < 300000) return hit.data;
  try {
    const r = await discord.call(`/invites/${m[1]}?with_counts=true`);
    const g = r.guild, img = g.banner ? ["banners", g.banner] : g.splash ? ["splashes", g.splash] : null;
    const data = {
      server: true,
      members: r.approximate_member_count,
      online: r.approximate_presence_count,
      banner: img ? `https://cdn.discordapp.com/${img[0]}/${g.id}/${img[1]}.png?size=600` : null,
    };
    infos.set(m[1], { at: Date.now(), data });
    return data;
  } catch { return hit ? hit.data : {}; }
}
async function all() {
  const db = await store.db();
  return db.query("SELECT id, type, name, description, url, logo, discord_id, sort, visible FROM partners ORDER BY type, sort, name COLLATE NOCASE");
}

function text(v, max, label) {
  const t = String(v ?? "").replace(/\s+/g, " ").trim();
  if (t.length > max) throw new HttpError(400, `${label} : ${max} caractères maximum`);
  return t;
}
function link(v, label) {
  const t = String(v ?? "").trim();
  if (!t) return null;
  let u;
  try { u = new URL(t); } catch { throw new HttpError(400, `${label} : lien invalide`); }
  if (u.protocol !== "https:" || t.length > 500) throw new HttpError(400, `${label} : lien https attendu`);
  return u.href;
}

// Complète nom, logo et lien à partir d'un ID Discord (bot, personne ou serveur) ou d'une invitation de serveur.
async function lookup(type, discordId, url) {
  const token = botToken();
  const opts = token ? { headers: { Authorization: `Bot ${token}` } } : {};
  if (discordId && token) {
    const d = await idInfo(discordId);
    if (d.name) {
      if (type === "bot" && !d.bot) throw new HttpError(400, "Cet ID n'est pas celui d'un bot");
      return { name: d.name, logo: d.logo, url: type === "bot" ? `https://discord.com/oauth2/authorize?client_id=${discordId}` : null };
    }
    // ID introuvable : une invitation de serveur suffit, on se rabat dessus.
    if (!INVITE.test(url || "")) throw new HttpError(400, "ID Discord introuvable (pour un serveur, l'un de nos bots doit y être : sinon, mets son lien d'invitation)");
  }
  const m = INVITE.exec(url || "");
  if (!m) return {};
  try {
    const { guild: g } = await discord.call(`/invites/${m[1]}`, opts);
    return { name: g.name, logo: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : null };
  } catch { return {}; }
}

async function save(b) {
  if (!TYPES.has(b.type)) throw new HttpError(400, "Catégorie invalide");
  const discordId = String(b.discord_id ?? "").trim() || null;
  if (discordId && !SNOW.test(discordId)) throw new HttpError(400, "ID Discord invalide");
  let url = link(b.url, "Lien"), logo = link(b.logo, "Logo"), name = text(b.name, 60, "Nom");
  if (!name || !logo || !url) {
    const found = await lookup(b.type, discordId, url);
    name = name || text(found.name || "", 100, "Nom").slice(0, 60);
    logo = logo || found.logo || null;
    url = url || found.url || null;
  }
  if (!name) throw new HttpError(400, "Indique un nom (il n'a pas pu être retrouvé automatiquement)");
  const sort = Number.isInteger(b.sort) && b.sort >= -1000 && b.sort <= 1000 ? b.sort : 0;
  const row = [b.type, name, text(b.description, 300, "Description"), url, logo, discordId, sort, b.visible === false ? 0 : 1, Math.floor(Date.now() / 1000)];
  const db = await store.db();
  const visible = b.visible !== false;
  let id = Number(b.id), isNew = false;
  if (b.id != null) {
    const [before] = await db.query("SELECT visible FROM partners WHERE id = ?", [id]);
    isNew = visible && !!before && !before.visible;   // une fiche masquée devient visible
    const r = await db.execute("UPDATE partners SET type=?, name=?, description=?, url=?, logo=?, discord_id=?, sort=?, visible=?, updated_at=? WHERE id = ?", [...row, id]);
    if (!r.changed) throw new HttpError(404, "Fiche introuvable");
  } else {
    const r = await db.execute("INSERT INTO partners (type, name, description, url, logo, discord_id, sort, visible, updated_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [...row, row[8]]);
    id = r.lastId;
    isNew = visible;
  }
  return { id, type: b.type, name, visible, isNew };
}

async function remove(id) {
  const db = await store.db();
  const [p] = await db.query("SELECT name FROM partners WHERE id = ?", [Number(id)]);
  if (!p) throw new HttpError(404, "Fiche introuvable");
  await db.execute("DELETE FROM partners WHERE id = ?", [Number(id)]);
  return p.name;
}

module.exports = { publicList, all, save, remove, idInfo };
