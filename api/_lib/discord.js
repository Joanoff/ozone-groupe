const readToken = require("./tokens");
const db = require("./turso");
const API = "https://discord.com/api/v10";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Sur un 429, attend le délai demandé par Discord puis réessaie (3 fois au plus, 5 s au plus par attente).
async function call(path, opts = {}) {
  let res;
  for (let attempt = 0; ; attempt++) {
    res = await fetch(API + path, { signal: AbortSignal.timeout(10000), ...opts });
    if (res.status !== 429 || attempt >= 3) break;
    const wait = Number(res.headers.get("retry-after") || 1);
    if (!(wait <= 5)) break;
    await sleep(wait * 1000 + Math.random() * 500);
  }
  if (!res.ok) throw new Error(`Discord ${res.status} sur ${path}`);
  return res.json();
}

const bearer = (token) => ({ headers: { Authorization: `Bearer ${token}` } });

function canManage(g) {
  if (g.owner) return true;
  try { return (BigInt(g.permissions) & 0x28n) !== 0n; } catch { return false; }
}

const caches = {};
async function botGuildIds(envName = "DISCORD_BOT_TOKEN") {
  const token = readToken(envName);
  if (!token) return null;
  const cache = caches[envName] || (caches[envName] = { at: 0, ids: null });
  if (cache.ids && Date.now() - cache.at < 60 * 1000) return cache.ids;
  try {
    const ids = new Set();
    let after = "0";
    for (let i = 0; i < 10; i++) {
      const page = await call(`/users/@me/guilds?limit=200&after=${after}`, { headers: { Authorization: `Bot ${token}` } });
      page.forEach((g) => ids.add(g.id));
      if (page.length < 200) break;
      after = page[page.length - 1].id;
    }
    cache.at = Date.now(); cache.ids = ids;
    return ids;
  } catch (e) {
    console.error("[API] liste des serveurs du bot indisponible :", e.message);
    return null;
  }
}

const listCaches = {};
async function botGuildList(envName) {
  const token = readToken(envName);
  if (!token) return [];
  const cache = listCaches[envName] || (listCaches[envName] = { at: 0, list: null });
  if (cache.list && Date.now() - cache.at < 60 * 1000) return cache.list;
  try {
    const list = [];
    let after = "0";
    for (let i = 0; i < 25; i++) {
      const page = await call(`/users/@me/guilds?limit=200&after=${after}`, { headers: { Authorization: `Bot ${token}` } });
      page.forEach((g) => list.push({ id: g.id, name: g.name, icon: g.icon || null }));
      if (page.length < 200) break;
      after = page[page.length - 1].id;
    }
    cache.at = Date.now(); cache.list = list;
    return list;
  } catch (e) {
    console.error("[API] serveurs du bot indisponibles :", e.message);
    return cache.list || [];
  }
}

const statCaches = {};
const STATS_TTL = 10 * 60 * 1000;

// Les statistiques sont gardées dans Turso : toutes les instances Vercel les partagent.
let statsTable = null;
function ensureStatsTable() {
  if (!statsTable) {
    statsTable = db.execute(`CREATE TABLE IF NOT EXISTS bot_stats_cache (
      name TEXT PRIMARY KEY, servers INTEGER NOT NULL, members INTEGER NOT NULL, updated_at INTEGER NOT NULL)`)
      .catch((e) => { statsTable = null; throw e; });
  }
  return statsTable;
}

async function loadStats(name) {
  try {
    await ensureStatsTable();
    const [row] = await db.query("SELECT servers, members, updated_at FROM bot_stats_cache WHERE name = ?", [name]);
    return row ? { at: row.updated_at, data: { servers: row.servers, members: row.members } } : null;
  } catch (e) {
    console.warn("[API] cache des statistiques illisible :", e.message);
    return null;
  }
}

async function saveStats(name, { at, data }) {
  try {
    await ensureStatsTable();
    await db.execute(`INSERT INTO bot_stats_cache (name, servers, members, updated_at) VALUES (?, ?, ?, ?)
      ON CONFLICT(name) DO UPDATE SET servers = excluded.servers, members = excluded.members, updated_at = excluded.updated_at`,
      [name, data.servers, data.members, at]);
  } catch (e) {
    console.warn("[API] cache des statistiques non enregistré :", e.message);
  }
}

async function botGuildStats(envName) {
  const token = readToken(envName);
  if (!token) return null;
  const cache = statCaches[envName] || (statCaches[envName] = { at: 0, data: null });
  if (cache.data && Date.now() - cache.at < STATS_TTL) return cache.data;
  // Les appels simultanés d'une même instance partagent la même actualisation.
  if (!cache.pending) cache.pending = refreshGuildStats(envName, token, cache).finally(() => { cache.pending = null; });
  return cache.pending;
}

async function refreshGuildStats(envName, token, cache) {
  const saved = await loadStats(envName);
  if (saved) {
    Object.assign(cache, saved);
    if (Date.now() - saved.at < STATS_TTL) return saved.data;
  }
  try {
    let servers = 0, members = 0, after = "0";
    for (let i = 0; i < 25; i++) {
      const page = await call(`/users/@me/guilds?limit=200&with_counts=true&after=${after}`, { headers: { Authorization: `Bot ${token}` } });
      servers += page.length;
      for (const g of page) members += g.approximate_member_count || 0;
      if (page.length < 200) break;
      after = page[page.length - 1].id;
    }
    cache.at = Date.now(); cache.data = { servers, members };
    await saveStats(envName, cache);
    return cache.data;
  } catch (e) {
    // Avec d'anciens chiffres à afficher, ce n'est qu'un avertissement.
    (cache.data ? console.warn : console.error)("[API] statistiques du bot indisponibles :", e.message);
    return cache.data;
  }
}

async function botIn(guildId, envName = "DISCORD_BOT_TOKEN") {
  const ids = await botGuildIds(envName);
  return ids ? ids.has(String(guildId)) : null;
}

const catalogs = new Map();

function orderChannels(channels) {
  const kept = channels.filter((c) => [0, 2, 4, 5, 13, 15].includes(c.type));
  const cats = kept.filter((c) => c.type === 4).sort((a, b) => a.position - b.position);
  const name = new Map(cats.map((c) => [c.id, c.name]));
  const byPos = (a, b) => a.position - b.position;
  const out = kept.filter((c) => c.type !== 4 && !c.parent_id).sort(byPos).map((c) => ({ id: c.id, name: c.name, type: c.type, parent: null }));
  for (const cat of cats) {
    out.push({ id: cat.id, name: cat.name, type: 4, parent: null });
    kept.filter((c) => c.type !== 4 && c.parent_id === cat.id).sort(byPos)
      .forEach((c) => out.push({ id: c.id, name: c.name, type: c.type, parent: name.get(cat.id) }));
  }
  return out;
}

async function liveCatalog(guildId, envName) {
  const token = readToken(envName);
  if (!token) return null;
  try {
    const opts = { headers: { Authorization: `Bot ${token}` } };
    const [roles, channels] = await Promise.all([call(`/guilds/${guildId}/roles`, opts), call(`/guilds/${guildId}/channels`, opts)]);
    return {
      roles: roles.filter((r) => r.id !== String(guildId)).sort((a, b) => b.position - a.position)
        .map((r) => ({ id: r.id, name: r.name, color: r.color || 0 })),
      channels: orderChannels(channels),
    };
  } catch (e) {
    console.error("[API] rôles et salons indisponibles (Discord) :", e.message);
    return null;
  }
}

async function publishedCatalog(guildId) {
  try {
    const [row] = await db.query("SELECT data FROM catalog WHERE guild_id = ?", [db.int(guildId)]);
    if (!row) return null;
    const d = JSON.parse(row.data);
    return { roles: Array.isArray(d.roles) ? d.roles : [], channels: Array.isArray(d.channels) ? d.channels : [] };
  } catch (e) {
    if (!/no such table/i.test(e.message)) console.error("[API] rôles et salons indisponibles (Turso) :", e.message);
    return null;
  }
}

async function guildCatalog(guildId, envName = "PROTECT_BOT_TOKEN") {
  if (!/^\d{15,20}$/.test(String(guildId))) return null;
  const key = envName + ":" + guildId, hit = catalogs.get(key);
  if (hit && Date.now() - hit.at < 30 * 1000) return hit.data;
  const data = (await liveCatalog(guildId, envName)) || (await publishedCatalog(guildId));
  if (data) catalogs.set(key, { at: Date.now(), data });
  return data;
}

// Décoration d'avatar Discord. Lue avec le bot : marche aussi quand le propriétaire du profil est absent.
const decorations = new Map();
async function userDecoration(userId) {
  const token = ["DISCORD_BOT_TOKEN", "DEVCENTER_BOT_TOKEN", "PROTECT_BOT_TOKEN"].map((n) => readToken(n)).find(Boolean);
  if (!token) return null;
  const hit = decorations.get(userId);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.url;
  try {
    const u = await call(`/users/${userId}`, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(2500) });
    const asset = u.avatar_decoration_data && u.avatar_decoration_data.asset;
    const url = /^\w+$/.test(asset || "") ? `https://cdn.discordapp.com/avatar-decoration-presets/${asset}.png?size=240&passthrough=true` : null;
    decorations.set(userId, { at: Date.now(), url });
    return url;
  } catch (e) {
    console.warn("[API] décoration indisponible :", e.message);
    return hit ? hit.url : null;
  }
}

module.exports = { userDecoration, API, call, bearer, canManage, botGuildIds, botGuildList, botGuildStats, botIn, guildCatalog };
