const base = require("./turso");
const store = require("./admindb");
const session = require("./session");
const admins = require("./admins");
const account = require("./account");
const discord = require("./discord");
const { HttpError, send } = require("./http");

// Une source indisponible ne doit pas casser toute la page.
const safe = (p) => p.catch((e) => { console.error("[badges]", e.message); return null; });
const count = async (query) => { const [r] = await query; return Number(r && r.n) || 0; };

async function handle(req, res) {
  const wanted = new URL(req.url, "http://x").searchParams.get("id");
  let s = wanted ? await session.get(req) : await session.require(req);
  const mine = !!s && (!wanted || wanted === String(s.userId));
  const uid = mine ? String(s.userId) : wanted;
  let shared = null;
  if (mine) {
    await safe(account.share(s, null));
    shared = await safe(account.sharing(uid));
  } else {
    shared = /^\d{5,25}$/.test(uid) ? await account.sharing(uid) : null;
    // Même réponse pour « privé » et « inexistant ».
    if (!shared || !shared.public) throw new HttpError(404, "Profil privé ou introuvable");
  }
  const num = base.int(uid);
  const db = () => (store.configured() ? store.db() : Promise.reject(new Error("base des comptes absente")));

  const [role, member, profile, playlists, tracks, days] = await Promise.all([
    safe(admins.roleOf(uid)),
    safe(count(base.query("SELECT COUNT(*) AS n FROM team_members WHERE user_id = ?", [num]))),
    safe(account.profile(uid)),
    safe(count(base.query("SELECT COUNT(*) AS n FROM playlists WHERE created_by = ?", [num]))),
    safe(count(base.query("SELECT COUNT(*) AS n FROM playlist_tracks WHERE playlist_id IN (SELECT id FROM playlists WHERE created_by = ?)", [num]))),
    safe(db().then((d) => count(d.query("SELECT COUNT(DISTINCT date(at, 'unixepoch')) AS n FROM account_activity WHERE user_id = ? AND action = 'login'", [uid])))),
  ]);
  const managed = mine ? s.guilds.filter((g) => g.manage).length : shared.managed;
  const badge = (id, name, task, value, goal) => ({ id, name, task, goal, value: value === null ? null : Math.min(value, goal), earned: value !== null && value >= goal });

  const who = mine ? s : shared;
  const decoration = await safe(discord.userDecoration(uid));
  const list = [
      badge("team", "Équipe Ozone", "Faire partie de l'équipe Ozone. Ce badge ne se débloque pas avec une tâche.", role || member ? 1 : 0, 1),
      badge("welcome", "Bienvenue", "Te connecter au dashboard avec Discord.", 1, 1),
      badge("identity", "Carte d'identité", "Enregistrer ton compte (nom et e-mail) dans Paramètres.", profile ? 1 : 0, 1),
      badge("playlist", "Première playlist", "Créer ta première playlist.", playlists, 1),
      badge("dj", "DJ confirmé", "Réunir 25 titres dans tes playlists.", tracks, 25),
      badge("pilot", "Aux commandes", "Gérer un serveur Discord.", managed, 1),
      badge("loyal", "Fidèle", "Te connecter 7 jours différents.", days, 7),
  ];
  send(res, 200, {
    mine,
    public: !!(shared && shared.public),
    total: list.length,
    user: { id: uid, username: (profile && profile.username) || who.username, avatar: who.avatar, decoration, role: role || null },
    // Les visiteurs ne voient que les badges obtenus, pas la progression.
    badges: mine ? list : list.filter((b) => b.earned),
  });
}

module.exports = { handle };
