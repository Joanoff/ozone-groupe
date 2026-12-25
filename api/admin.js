const readToken = require("./_lib/tokens");
const session = require("./_lib/session");
const access = require("./_lib/access");
const admins = require("./_lib/admins");
const store = require("./_lib/admindb");
const prefs = require("./_lib/prefs");
const partners = require("./_lib/partners");
const discord = require("./_lib/discord");
const notifications = require("./_lib/notifications");
const bots = require("./_lib/bots");
const mails = require("./_lib/mails");
const panel = require("./_lib/panel");
const resources = require("./_lib/resources");
const { route, send, body, HttpError } = require("./_lib/http");

const SNOW = /^\d{15,20}$/;
const BOTS = { bot: "DISCORD_BOT_TOKEN", p2: "PLAYER2_BOT_TOKEN", protect: "PROTECT_BOT_TOKEN", dc: "DEVCENTER_BOT_TOKEN" };

async function botGuilds() {
  const keys = Object.keys(BOTS);
  const lists = await Promise.all(keys.map((k) => discord.botGuildList(BOTS[k])));
  const out = new Map();
  lists.forEach((list, i) => list.forEach((g) => {
    if (!out.has(g.id)) out.set(g.id, { ...g, bot: false, p2: false, protect: false, dc: false });
    out.get(g.id)[keys[i]] = true;
  }));
  for (const g of out.values()) keys.forEach((k) => { if (!readToken(BOTS[k])) g[k] = null; });
  return out;
}

async function home(s, role, perms) {
  const can = (section) => admins.canView(perms, section);
  const db = await store.db();
  const [list, logs, fiches, annonces] = await Promise.all([
    db.query("SELECT user_id, username, email, added_at FROM admins ORDER BY added_at"),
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
  // Un admin ne reçoit que les données des rubriques qui lui sont ouvertes.
  return {
    role, perms, founders, profiles,
    // E-mail pro : envoyé seulement aux fondateurs et à la personne concernée.
    admins: can("equipe") ? list.map(({ email, ...a }) => (role === "founder" || String(a.user_id) === String(s.userId) ? { ...a, email } : a)) : [],
    logs: can("journal") ? logs : [],
    partners: can("partenariats") ? fiches : [],
    announcements: can("annonces") ? annonces : [],
    access: role === "founder" ? await admins.accessList(list.map((a) => a.user_id)) : undefined,
  };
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
  // Deux mails personnalisables : les réponses (rubrique Mails) et l'attribution (rubrique Suivi).
  const kind = (b ? b.kind : q.get("kind")) === "assign" ? "assign" : "reply";
  const mailSection = kind === "assign" ? "suivi" : "mails";

  if (!b && q.get("view") === "notifs") {
    const me = store.configured() ? await session.get(req) : null;
    return send(res, 200, me ? { items: await notifications.list(me) } : { guest: true });
  }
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

  // Contrôle côté serveur : masquer un onglet ne suffit pas.
  const perms = await admins.permsOf(s.userId);
  // Une action demande le droit de modifier, une consultation celui de voir.
  const section = b
    ? { mail_reply: "mails", mail_delete: "mails", partner_save: "partenariats", partner_delete: "partenariats", announce: "annonces", announce_delete: "annonces", ticket_save: "suivi", ticket_delete: "suivi", resource_add: "ressources", resource_delete: "ressources", resource_status: "ressources", mail_template_save: mailSection, mail_preview: mailSection, mail_test: mailSection }[b.action]
    : { mails: "mails", search: "assistance", guild: "assistance", overview: "vue-ensemble", statistics: "statistiques", tickets: "suivi", resources: "ressources", resource_file: "ressources", mail_template: "ressources" }[q.get("view")];
  if (section && !(b ? admins.canEdit : admins.canView)(perms, section)) {
    throw new HttpError(403, b && admins.canView(perms, section) ? "Tu as accès à cette rubrique en lecture seule." : "Un fondateur ne t'a pas ouvert cet accès.");
  }
  const editable = (name) => ({ canEdit: admins.canEdit(perms, name) });

  if (b && b.action === "access_save") {
    if (role !== "founder") throw new HttpError(403, "Réservé aux fondateurs.");
    const uid = String(b.user_id || "");
    if (!SNOW.test(uid) || !Array.isArray(b.perms)) throw new HttpError(400, "Valeur invalide");
    if (admins.founders().includes(uid) || !(await admins.roleOf(uid))) throw new HttpError(404, "Cet utilisateur n'est pas un admin.");
    const saved = await admins.setPerms(uid, b.perms);
    await admins.log(s, null, "Accès d'un admin modifié", { id: uid, accès: saved.join(", ") || "aucun" });
    return send(res, 200, { ok: true });
  }

  if (!b) {
    const view = q.get("view");
    if (view === "overview") return send(res, 200, await panel.overview(perms));
    if (view === "statistics") return send(res, 200, await panel.statistics());
    if (view === "tickets") return send(res, 200, { ...(await panel.tickets()), team: await panel.team(), me: String(s.userId), ...editable("suivi") });
    if (view === "prefs") return send(res, 200, { ...(await prefs.get(s.userId)), name: String(s.username || "Équipe Ozone Groupe") });
    if (view === "resources") return send(res, 200, { ...(await resources.list()), ...editable("ressources") });
    if (view === "mail_template") return send(res, 200, { ...(await mails.templateInfo(kind)), ...editable(mailSection) });
    if (view === "resource_file") return resources.file(res, q.get("id"));
    if (view === "mails") return send(res, 200, { messages: await mails.inbox(), ...editable("mails") });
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
      await access.assist(req, s, id);
      const g = (await botGuilds()).get(id);
      if (!g) throw new HttpError(404, "Aucun de nos bots n'est sur ce serveur");
      return send(res, 200, { guild: g });
    }
    return send(res, 200, await home(s, role, perms));
  }

  if (b.action === "admin_add" || b.action === "admin_remove") {
    if (role !== "founder") throw new HttpError(403, "Réservé aux fondateurs.");
    const uid = String(b.user_id || "").trim();
    if (!SNOW.test(uid)) throw new HttpError(400, "ID Discord invalide");
    if (admins.founders().includes(uid)) throw new HttpError(409, "Un fondateur ne se gère que dans api/_lib/config.js.");
    const db = await store.db();
    if (b.action === "admin_add") {
      const email = String(b.email || "").trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@<>?&#,;]+@[^\s@<>?&#,;]+\.[^\s@<>?&#,;]{2,}$/.test(email)) throw new HttpError(400, "Adresse e-mail professionnelle invalide");
      const [known] = await db.query("SELECT 1 AS ok FROM admins WHERE user_id = ?", [uid]);
      let username = null;
      const token = readToken("DISCORD_BOT_TOKEN");
      if (token) username = await discord.call(`/users/${uid}`, { headers: { Authorization: `Bot ${token}` } })
        .then((u) => u.global_name || u.username, () => { throw new HttpError(400, "ID Discord introuvable"); });
      await admins.log(s, null, known ? "E-mail d'un admin modifié" : "Ajout d'un admin", { id: uid, nom: username });
      await db.execute("INSERT INTO admins (user_id, username, email, added_by, added_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET email = excluded.email",
        [uid, username, email, s.userId, Math.floor(Date.now() / 1000)]);
    } else {
      await admins.log(s, null, "Retrait d'un admin", { id: uid });
      await db.execute("DELETE FROM admins WHERE user_id = ?", [uid]);
      await db.execute("DELETE FROM admin_access WHERE user_id = ?", [uid]);
      await db.execute("DELETE FROM staff_prefs WHERE user_id = ?", [uid]);
    }
    return send(res, 200, { ok: true });
  }
  if (b.action === "prefs_save") {
    await prefs.save(s.userId, b);
    return send(res, 200, { ok: true });
  }
  if (b.action === "prefs_test") {
    const p = await prefs.get(s.userId);
    if (!p.email) throw new HttpError(400, "Aucune adresse e-mail pro n'est enregistrée.");
    return send(res, 200, { ok: true, to: await mails.sendAlertSample(p.email) });
  }
  if (b.action === "ticket_save") {
    const { title, notify, ticket } = await panel.save(b, s);
    await admins.log(s, null, b.id ? "Demande de support modifiée" : "Demande de support créée", { sujet: title });
    // La demande est déjà enregistrée : un échec d'envoi ne doit pas l'annuler.
    let alert = null;
    if (notify) {
      try {
        const p = await prefs.get(notify);
        if (p.alerts && p.email) { await mails.assigned(p.email, { ...ticket, author: String(s.username || "Un membre de l'équipe") }); alert = "sent"; }
        else alert = "none";
      } catch (e) { console.error("[suivi]", e.message); alert = "failed"; }
    }
    return send(res, 200, { ok: true, alert });
  }
  if (b.action === "ticket_delete") {
    await panel.remove(b.id);
    await admins.log(s, null, "Demande de support supprimée", { id: Number(b.id) });
    return send(res, 200, { ok: true });
  }
  if (b.action === "resource_add") {
    const name = await resources.add(b, s);
    await admins.log(s, null, "Ressource ajoutée", { nom: name });
    return send(res, 200, { ok: true });
  }
  if (b.action === "resource_delete") {
    const name = await resources.remove(b.id);
    await admins.log(s, null, "Ressource supprimée", { nom: name });
    return send(res, 200, { ok: true });
  }
  if (b.action === "resource_status") {
    const name = await resources.setStatus(b.id, b.status);
    await admins.log(s, null, "Statut d'une ressource modifié", { nom: name });
    return send(res, 200, { ok: true });
  }
  if (b.action === "mail_preview") return send(res, 200, mails.preview(b.design || {}, kind));
  if (b.action === "mail_template_save") {
    await mails.saveDesign(b.design, kind);
    const what = kind === "assign" ? "Mail d'attribution" : "Mail de réponse";
    await admins.log(s, null, `${what} ${b.design === null ? "réinitialisé" : "modifié"}`);
    return send(res, 200, { ok: true });
  }
  if (b.action === "mail_test") {
    const to = await mails.sendTest(b.design, kind);
    await admins.log(s, null, "Mail de test envoyé");
    return send(res, 200, { ok: true, to });
  }
  if (b.action === "mail_reply") {
    const sent = await mails.reply(b.uid, b.text, b.files, { ...(await prefs.get(s.userId)), name: String(s.username || "Équipe Ozone Groupe") });
    await admins.log(s, null, "Réponse à un mail", { à: sent.to, sujet: sent.subject }).catch((e) => console.error("[mails]", e.message));
    return send(res, 200, { ok: true, to: sent.to });
  }
  if (b.action === "mail_delete") {
    const gone = await mails.remove(b.uid);
    await admins.log(s, null, "Mail mis à la corbeille", { sujet: gone.subject }).catch((e) => console.error("[mails]", e.message));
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
