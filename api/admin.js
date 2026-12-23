// Panel admin (/admin) et réglage « Assistance » du dashboard.
const session = require("./_lib/session");
const access = require("./_lib/access");
const admins = require("./_lib/admins");
const store = require("./_lib/admindb");
const partners = require("./_lib/partners");
const discord = require("./_lib/discord");
const notifications = require("./_lib/notifications");
const bots = require("./_lib/bots");
const { route, send, body, HttpError } = require("./_lib/http");

const SNOW = /^\d{15,20}$/;
const BOTS = { bot: "DISCORD_BOT_TOKEN", p2: "PLAYER2_BOT_TOKEN", protect: "PROTECT_BOT_TOKEN", dc: "DEVCENTER_BOT_TOKEN" };

// Tous les serveurs où au moins un bot est présent : id -> { id, name, icon, bot, p2, protect, dc }
async function botGuilds() {
  const keys = Object.keys(BOTS);
  const lists = await Promise.all(keys.map((k) => discord.botGuildList(BOTS[k])));
  const out = new Map();
  lists.forEach((list, i) => list.forEach((g) => {
    if (!out.has(g.id)) out.set(g.id, { ...g, bot: false, p2: false, protect: false, dc: false });
    out.get(g.id)[keys[i]] = true;
  }));
  // Bot sans token configuré : présence inconnue (null), pas « absent »
  for (const g of out.values()) keys.forEach((k) => { if (!(process.env[BOTS[k]] || "").trim()) g[k] = null; });
  return out;
}

async function home(s, role) {
  const db = await store.db();
  const [list, logs, fiches, annonces] = await Promise.all([
    db.query("SELECT user_id, username, added_at FROM admins ORDER BY added_at"),
    db.query("SELECT at, actor_name, actor_id, guild_id, action, detail FROM admin_logs ORDER BY id DESC LIMIT 100"),
    partners.all(),
    notifications.announcements(),
  ]);
  const founders = admins.founders();
  const ids = [...new Set([...founders, ...list.map((a) => String(a.user_id))])];
  const profiles = Object.fromEntries(await Promise.all(ids.map(async (id) => {
    const info = await partners.idInfo(String(id)).catch(() => ({}));
    return [String(id), { name: info.name || null, logo: info.logo || null }];
  })));
  return { role, admins: list, founders, profiles, logs, partners: fiches, announcements: annonces };
}

async function assistInfo(s, id) {
  const g = session.manageOf(s, id);
  if (!store.configured()) return { available: false };
  const db = await store.db();
  const logs = await db.query("SELECT at, actor_name, action FROM admin_logs WHERE guild_id = ? ORDER BY id DESC LIMIT 20", [String(id)]);
  return { available: true, allowed: await admins.assistanceAllowed(id), canChange: !!g.owner, logs };
}

module.exports = route(["GET", "POST"], async (req, res) => {
  const q = new URL(req.url, "http://x").searchParams;
  const b = req.method === "POST" ? body(req) : null;

  // Notifications : ouvertes à tout membre connecté. Visiteur : réponse vide (pas d'erreur 401 dans la console).
  // (Passent par cette fonction à cause de la limite de 12 fonctions du plan Hobby Vercel.)
  if (!b && q.get("view") === "notifs") {
    const me = store.configured() ? await session.get(req) : null;
    return send(res, 200, me ? { items: await notifications.list(me) } : { guest: true });
  }
  // Lanceur d'un bot : pas de session Discord, il s'identifie avec BOT_AGENT_SECRET.
  if (b && b.action === "agent_sync") {
    if (!store.configured()) throw new HttpError(503, "La base admin n'est pas configurée.");
    return send(res, 200, await bots.sync(req, b));
  }
  const s = await session.require(req);
  if (b && b.action === "notif_read") {
    if (!store.configured()) throw new HttpError(503, "La base admin n'est pas configurée.");
    await notifications.markRead(s.userId, b.last);
    return send(res, 200, { ok: true });
  }

  // Réglage du serveur : ouvert aux gestionnaires (lecture) et au propriétaire (modification).
  if (!b && q.get("view") === "assist") return send(res, 200, await assistInfo(s, q.get("id")));
  if (b && b.action === "assist_pref") {
    const g = session.guildOf(s, b.guild);
    if (!g.owner) throw new HttpError(403, "Seul le propriétaire du serveur peut changer ce réglage.");
    if (!store.configured()) throw new HttpError(503, "La base admin n'est pas configurée.");
    if (typeof b.allowed !== "boolean") throw new HttpError(400, "Valeur invalide");
    await admins.setAssistance(b.guild, b.allowed, s.userId);
    return send(res, 200, { ok: true });
  }

  if (!store.configured()) throw new HttpError(503, "Panel admin inactif : ajoute ADMIN_TURSO_DATABASE_URL et ADMIN_TURSO_AUTH_TOKEN dans Vercel.");
  const role = await admins.roleOf(s.userId);
  if (!role) throw new HttpError(403, "Réservé à l'équipe Ozone Groupe.");

  if (!b) {
    const view = q.get("view");
    if (view === "bots") {
      if (role !== "founder") throw new HttpError(403, "Réservé aux fondateurs.");
      return send(res, 200, await bots.status(q.get("bot"), Number(q.get("after"))));
    }
    if (view === "search") {
      const term = String(q.get("q") || "").trim().toLowerCase();
      if (term.length < 2) return send(res, 200, { guilds: [] });
      const found = [...(await botGuilds()).values()].filter((g) => g.id === term || g.name.toLowerCase().includes(term)).slice(0, 25);
      const guilds = await Promise.all(found.map(async (g) => ({ ...g, allowed: await admins.assistanceAllowed(g.id) })));
      return send(res, 200, { guilds });
    }
    if (view === "guild") {
      const id = q.get("id");
      await access.assist(req, s, id);   // 403 si le propriétaire a refusé
      const g = (await botGuilds()).get(id);
      if (!g) throw new HttpError(404, "Aucun de nos bots n'est sur ce serveur");
      return send(res, 200, { guild: g });
    }
    return send(res, 200, await home(s, role));
  }

  if (b.action === "admin_add" || b.action === "admin_remove") {
    if (role !== "founder") throw new HttpError(403, "Réservé aux fondateurs.");
    const uid = String(b.user_id || "").trim();
    if (!SNOW.test(uid)) throw new HttpError(400, "ID Discord invalide");
    if (admins.founders().includes(uid)) throw new HttpError(409, "Un fondateur ne se gère que depuis Vercel.");
    const db = await store.db();
    if (b.action === "admin_add") {
      let username = null;
      const token = (process.env.DISCORD_BOT_TOKEN || "").trim();
      if (token) username = await discord.call(`/users/${uid}`, { headers: { Authorization: `Bot ${token}` } })
        .then((u) => u.global_name || u.username, () => { throw new HttpError(400, "ID Discord introuvable"); });
      await admins.log(s, null, "Ajout d'un admin", { id: uid, nom: username });
      await db.execute("INSERT OR IGNORE INTO admins (user_id, username, added_by, added_at) VALUES (?, ?, ?, ?)", [uid, username, s.userId, Math.floor(Date.now() / 1000)]);
    } else {
      await admins.log(s, null, "Retrait d'un admin", { id: uid });
      await db.execute("DELETE FROM admins WHERE user_id = ?", [uid]);
    }
    return send(res, 200, { ok: true });
  }
  if (b.action === "bot_command") {
    if (role !== "founder") throw new HttpError(403, "Réservé aux fondateurs.");
    const done = await bots.command(b.bot, b.command);
    await admins.log(s, null, `${done.label} d'un bot`, { bot: done.name });
    return send(res, 200, { ok: true });
  }
  if (b.action === "partner_save") {
    const p = await partners.save(b);
    await admins.log(s, null, b.id != null ? "Partenaire modifié" : "Partenaire ajouté", { nom: p.name });
    // La fiche est déjà enregistrée : un souci de notification ne doit pas faire croire à un échec.
    try {
      if (p.isNew) await notifications.partner(p);
      else if (!p.visible) await notifications.removeRef(`partner:${p.id}`);
    } catch (e) { console.error("[notif]", e.message); }
    return send(res, 200, { ok: true });
  }
  if (b.action === "partner_delete") {
    const name = await partners.remove(b.id);
    await admins.log(s, null, "Partenaire supprimé", { nom: name });
    await notifications.removeRef(`partner:${Number(b.id)}`).catch((e) => console.error("[notif]", e.message));
    return send(res, 200, { ok: true });
  }
  if (b.action === "announce") {
    const title = await notifications.announce(b);
    await admins.log(s, null, "Annonce publiée", { titre: title });
    return send(res, 200, { ok: true });
  }
  if (b.action === "announce_delete") {
    const title = await notifications.remove(b.id);
    await admins.log(s, null, "Annonce supprimée", { titre: title });
    return send(res, 200, { ok: true });
  }
  throw new HttpError(400, "Action inconnue");
});
