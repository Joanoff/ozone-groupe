// Droit d'accès à la configuration d'un serveur : gestionnaire du serveur, ou admin du site en « mode assistance ».
const session = require("./session");
const admins = require("./admins");
const { HttpError } = require("./http");

// Accès assistance, ou null si l'utilisateur n'est pas admin du site.
// Toute écriture exige en plus l'en-tête « X-Ozone-Assist: edit » envoyé par le mode assistance du dashboard.
async function assist(req, s, guildId) {
  if (!/^\d{15,20}$/.test(String(guildId || ""))) throw new HttpError(400, "Serveur invalide");
  if (!(await admins.roleOf(s.userId))) return null;
  if (!(await admins.assistanceAllowed(guildId))) throw new HttpError(403, "Le propriétaire de ce serveur a désactivé l'assistance.");
  if (req.method !== "GET" && req.headers["x-ozone-assist"] !== "edit")
    throw new HttpError(403, "Modification réservée au mode assistance (depuis le panel admin).");
  return { userId: s.userId, username: s.username };
}

// Réglages : « Gérer le serveur » requis. Renvoie { assist } (null = accès normal).
async function manage(req, s, guildId) {
  const g = s.guilds.find((x) => x.id === String(guildId));
  // En mode assistance (en-tête envoyé par le dashboard), les limites s'appliquent même si l'admin gère ce serveur.
  const assisting = req.headers["x-ozone-assist"] === "edit";
  if (g && g.manage && !assisting) return { assist: null };
  const a = await assist(req, s, guildId);
  if (a) return { assist: a };
  if (g && g.manage) return { assist: null };
  session.manageOf(s, guildId);   // lève l'erreur habituelle
}

// Lecture ouverte à tout membre.
async function member(req, s, guildId) {
  if (s.guilds.some((x) => x.id === String(guildId))) return { assist: null };
  const a = await assist(req, s, guildId);
  if (a) return { assist: a };
  session.guildOf(s, guildId);
}

module.exports = { assist, manage, member };
