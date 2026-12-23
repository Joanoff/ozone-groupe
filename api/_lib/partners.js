// Page /partenaires : lecture publique et gestion par les admins. Données dans la base admin.
const store = require("./admindb");
const discord = require("./discord");
const { HttpError } = require("./http");

const TYPES = new Set(["collaborateur", "partenaire", "bot"]);
const SNOW = /^\d{15,20}$/;
const BOT_TOKENS = ["DISCORD_BOT_TOKEN", "PROTECT_BOT_TOKEN", "PLAYER2_BOT_TOKEN", "DEVCENTER_BOT_TOKEN"];

async function publicList() {
  if (!store.configured()) return [];
  const db = await store.db();
  const rows = await db.query("SELECT type, name, description, url, logo, created_at FROM partners WHERE visible = 1 ORDER BY sort, name COLLATE NOCASE");
  return Promise.all(rows.map(async (p) => ({ ...p, ...(await serverInfo(p.url)) })));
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

// Complète nom, logo et lien à partir d'un ID Discord (bot ou personne) ou d'une invitation de serveur.
async function lookup(type, discordId, url) {
  const token = BOT_TOKENS.map((n) => (process.env[n] || "").trim()).find(Boolean);
  const opts = token ? { headers: { Authorization: `Bot ${token}` } } : {};
  if (discordId) {
    if (!token) return {};
    let u;
    try { u = await discord.call(`/users/${discordId}`, opts); } catch { throw new HttpError(400, "ID Discord introuvable"); }
    if (type === "bot" && !u.bot) throw new HttpError(400, "Cet ID n'est pas celui d'un bot");
    return {
      name: u.global_name || u.username,
      logo: u.avatar ? `https://cdn.discordapp.com/avatars/${discordId}/${u.avatar}.png?size=128` : null,
      url: type === "bot" ? `https://discord.com/oauth2/authorize?client_id=${discordId}` : null,
    };
  }
  const m = /^https:\/\/(?:discord\.gg|discord\.com\/invite)\/([A-Za-z0-9-]{2,32})\/?$/.exec(url || "");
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
  if (b.id != null) {
    const r = await db.execute("UPDATE partners SET type=?, name=?, description=?, url=?, logo=?, discord_id=?, sort=?, visible=?, updated_at=? WHERE id = ?", [...row, Number(b.id)]);
    if (!r.changed) throw new HttpError(404, "Fiche introuvable");
  } else {
    await db.execute("INSERT INTO partners (type, name, description, url, logo, discord_id, sort, visible, updated_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [...row, row[8]]);
  }
  return name;
}

async function remove(id) {
  const db = await store.db();
  const [p] = await db.query("SELECT name FROM partners WHERE id = ?", [Number(id)]);
  if (!p) throw new HttpError(404, "Fiche introuvable");
  await db.execute("DELETE FROM partners WHERE id = ?", [Number(id)]);
  return p.name;
}

module.exports = { publicList, all, save, remove };
