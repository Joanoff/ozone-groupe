const config = require("./config");
const crypto = require("crypto");
const { origin, cookie } = require("./http");

module.exports = (req, res) => {
  const clientId = config.DISCORD_CLIENT_ID;
  if (!clientId) { res.statusCode = 500; return res.end("DISCORD_CLIENT_ID manquant"); }
  const state = crypto.randomBytes(16).toString("hex");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: origin(req) + "/api/auth/callback",
    response_type: "code",
    scope: "identify guilds email guilds.join",
    state,
    prompt: "none",
  });
  res.statusCode = 302;
  res.setHeader("Set-Cookie", cookie(req, "ozone_state", state, 600));
  res.setHeader("Location", "https://discord.com/oauth2/authorize?" + params);
  res.setHeader("Cache-Control", "no-store");
  res.end();
};
