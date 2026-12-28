// Revérifie auprès de Discord les droits d'un membre : la session ne garde qu'une photo prise à la connexion.
const readToken = require("./tokens");

const API = "https://discord.com/api/v10";
const TTL = 60 * 1000;
const MAX_ENTRIES = 2000;
const TOKENS = ["DISCORD_BOT_TOKEN", "PLAYER2_BOT_TOKEN", "PROTECT_BOT_TOKEN", "DEVCENTER_BOT_TOKEN"];
const cache = new Map();

const get = (path, token) => fetch(API + path, { headers: { Authorization: `Bot ${token}` }, signal: AbortSignal.timeout(3000) });

// Renvoie { member, manage, owner, admin }, ou null si aucun de nos bots ne peut lire ce serveur.
async function ask(guildId, userId, first) {
  // Commence par un bot connu comme présent, pour éviter des appels inutiles.
  for (const name of first ? [first, ...TOKENS.filter((t) => t !== first)] : TOKENS) {
    const token = readToken(name);
    if (!token) continue;
    const g = await get(`/guilds/${guildId}`, token);
    if (g.status === 403 || g.status === 404) continue;
    if (!g.ok) throw new Error(`Discord ${g.status}`);
    const guild = await g.json();
    const m = await get(`/guilds/${guildId}/members/${userId}`, token);
    if (m.status === 404) return { member: false, manage: false, owner: false, admin: false };
    if (!m.ok) throw new Error(`Discord ${m.status}`);
    const mine = new Set([String(guildId), ...((await m.json()).roles || [])]);
    const owner = String(guild.owner_id) === String(userId);
    let bits = 0n;
    for (const r of guild.roles || []) if (mine.has(r.id)) bits |= BigInt(r.permissions || 0);
    // 0x8 : administrateur, 0x20 : gérer le serveur.
    // Le propriétaire et les administrateurs ont aussi « Gérer le serveur ».
    return { member: true, owner, manage: owner || (bits & 0x28n) !== 0n, admin: owner || (bits & 0x8n) !== 0n };
  }
  return null;
}

async function check(guildId, userId, first) {
  const key = `${guildId}:${userId}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.data;
  try {
    const data = await ask(guildId, userId, first);
    if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
    cache.set(key, { at: Date.now(), data });
    return data;
  } catch (e) {
    // Panne passagère de Discord : on garde la dernière réponse connue, sinon la session.
    console.warn("[API] droits non revérifiés :", e.message);
    return hit ? hit.data : null;
  }
}

// Serveurs visés par la requête (?id=, ?guild= ou corps JSON).
function targets(req) {
  const ids = [];
  try {
    const q = new URL(req.url, "http://x").searchParams;
    ids.push(q.get("id"), q.get("guild"));
    const b = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (b) ids.push(b.guild);
  } catch { /* corps illisible : la route le refusera */ }
  return new Set(ids.filter((v) => typeof v === "string"));
}

// Met à jour la liste des serveurs de la session pour ceux que la requête vise.
async function refresh(req, userId, guilds) {
  let out = guilds;
  for (const id of targets(req)) {
    if (!out.some((g) => g.id === id)) continue;
    const now = await check(id, userId);
    if (!now) continue;
    out = now.member
      ? out.map((g) => (g.id === id ? { ...g, manage: now.manage, owner: now.owner } : g))
      : out.filter((g) => g.id !== id);
  }
  return out;
}

// Retire de la liste les serveurs que la personne a quittés depuis sa connexion.
// Seuls les serveurs où l'un de nos bots est présent peuvent être vérifiés.
async function prune(userId, guilds) {
  const flags = { bot: "DISCORD_BOT_TOKEN", p2: "PLAYER2_BOT_TOKEN", protect: "PROTECT_BOT_TOKEN", dc: "DEVCENTER_BOT_TOKEN" };
  const out = [];
  for (let i = 0; i < guilds.length; i += 5) {
    out.push(...await Promise.all(guilds.slice(i, i + 5).map(async (g) => {
      const flag = Object.keys(flags).find((k) => g[k] === true);
      const now = flag ? await check(g.id, userId, flags[flag]) : null;
      if (!now) return g;
      return now.member ? { ...g, manage: now.manage, owner: now.owner } : null;
    })));
  }
  return out.filter(Boolean);
}

module.exports = { refresh, check, prune };
