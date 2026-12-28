const config = require("./config");
const discord = require("./discord");
const session = require("./session");
const account = require("./account");
const join = require("./join");
const { origin, parseCookies, cookie } = require("./http");

function back(req, res, query, extra = []) {
  res.statusCode = 302;
  res.setHeader("Set-Cookie", [cookie(req, "ozone_state", "", 0), ...extra]);
  res.setHeader("Location", "/app" + query);
  res.setHeader("Cache-Control", "no-store");
  res.end();
}

module.exports = async (req, res) => {
  try {
    const url = new URL(req.url, origin(req));
    const code = url.searchParams.get("code");
    const state = url.searchParams.get("state");
    if (url.searchParams.get("error")) return back(req, res, "?erreur=refuse");
    if (!code || !state || state !== parseCookies(req).ozone_state) return back(req, res, "?erreur=etat");

    const token = await discord.call("/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: origin(req) + "/api/auth/callback",
      }),
    });
    const auth = discord.bearer(token.access_token);
    const [user, guilds] = await Promise.all([
      discord.call("/users/@me", auth),
      discord.call("/users/@me/guilds", auth),
    ]);

    const mine = guilds.map((g) => ({ id: g.id, name: g.name, icon: g.icon || null, manage: discord.canManage(g), owner: !!g.owner }));
    const old = parseCookies(req)[session.COOKIE];
    if (old) await session.destroy(old).catch(() => {});
    const sid = await session.create(user, mine, req);
    await account.record(user.id, "login", req);
    await account.fillEmail(user);
    await join(user.id, token.access_token, guilds);

    fetch(discord.API + "/oauth2/token/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: config.DISCORD_CLIENT_ID,
        client_secret: process.env.DISCORD_CLIENT_SECRET,
        token: token.access_token,
      }),
    }).catch(() => {});

    back(req, res, "", [cookie(req, session.COOKIE, sid, session.TTL)]);
  } catch (e) {
    console.error("[API] callback :", e.message);
    back(req, res, "?erreur=connexion");
  }
};
