const readToken = require("./tokens");
const discord = require("./discord");

const INVITE = "5bCEhHYwe3";
let serverId = null;

// ID du serveur officiel : variable DISCORD_SERVER_ID, sinon lu depuis l'invitation.
async function officialServer() {
  if (process.env.DISCORD_SERVER_ID) return process.env.DISCORD_SERVER_ID.trim();
  if (!serverId) serverId = (await discord.call(`/invites/${INVITE}`)).guild.id;
  return serverId;
}

// Ajoute l'utilisateur au serveur officiel. Un échec ne doit jamais bloquer la connexion.
async function join(userId, accessToken, guilds) {
  try {
    // Le bot doit appartenir à la même application que DISCORD_CLIENT_ID.
    const bot = readToken("DISCORD_LOGIN_BOT_TOKEN");
    if (!bot) return console.warn("[API] DISCORD_LOGIN_BOT_TOKEN manquant : serveur non rejoint");
    const id = await officialServer();
    if (guilds.some((g) => g.id === id)) return;
    // Discord répond 201 (ajouté) ou 204 sans contenu (déjà membre).
    const res = await fetch(`${discord.API}/guilds/${id}/members/${userId}`, {
      method: "PUT",
      headers: { Authorization: `Bot ${bot}`, "Content-Type": "application/json" },
      body: JSON.stringify({ access_token: accessToken }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error(`[API] serveur non rejoint : Discord ${res.status}`);
  } catch (e) {
    console.error("[API] serveur non rejoint :", e.message);
  }
}

module.exports = join;
