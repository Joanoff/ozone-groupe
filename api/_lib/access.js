const session = require("./session");
const admins = require("./admins");
const { HttpError } = require("./http");

async function assist(req, s, guildId) {
  if (!/^\d{15,20}$/.test(String(guildId || ""))) throw new HttpError(400, "Serveur invalide");
  const perms = await admins.permsOf(s.userId);
  if (!admins.canView(perms, "assistance")) return null;
  // En lecture seule, l'assistance n'ouvre aucune modification.
  if (req.method !== "GET" && !admins.canEdit(perms, "assistance")) return null;
  if (!(await admins.assistanceAllowed(guildId))) throw new HttpError(403, "Le propriétaire de ce serveur a désactivé l'assistance.");
  if (req.method !== "GET" && req.headers["x-ozone-assist"] !== "edit")
    throw new HttpError(403, "Modification réservée au mode assistance (depuis le panel admin).");
  return { userId: s.userId, username: s.username };
}

async function manage(req, s, guildId) {
  const g = s.guilds.find((x) => x.id === String(guildId));
  const assisting = req.headers["x-ozone-assist"] === "edit";
  if (g && g.manage && !assisting) return { assist: null };
  const a = await assist(req, s, guildId);
  if (a) return { assist: a };
  if (g && g.manage) return { assist: null };
  session.manageOf(s, guildId);
}

async function member(req, s, guildId) {
  if (s.guilds.some((x) => x.id === String(guildId))) return { assist: null };
  const a = await assist(req, s, guildId);
  if (a) return { assist: a };
  session.guildOf(s, guildId);
}

module.exports = { assist, manage, member };
