const session = require("./_lib/session");
const admins = require("./_lib/admins");
const account = require("./_lib/account");
const discord = require("./_lib/discord");
const badges = require("./_lib/badges");
const livePerms = require("./_lib/live-perms");
const { route, send } = require("./_lib/http");

module.exports = route(["GET", "POST"], async (req, res) => {
  if (/[?&]view=account(&|$)/.test(req.url || "")) return account.handle(req, res);
  if (req.method === "GET" && /[?&]view=badges(&|$)/.test(req.url || "")) return badges.handle(req, res);
  if (req.method === "GET" && /[?&]view=bar(&|$)/.test(req.url || "")) {
    const s = await session.get(req);
    if (!s) return send(res, 200, { guest: true });
    const [admin, decoration] = await Promise.all([admins.roleOf(s.userId).catch(() => null), discord.userDecoration(s.userId)]);
    return send(res, 200, { admin, user: { id: s.userId, avatar: s.avatar, decoration } });
  }
  if (req.method !== "GET") return send(res, 405, { error: "Méthode non autorisée" });
  if (/(^|[?&])soft=1(&|$)/.test(req.url || "") && !(await session.get(req))) return send(res, 200, { guest: true });
  const s = await session.require(req);
  const [present, prot, p2, dc] = await Promise.all([discord.botGuildIds(), discord.botGuildIds("PROTECT_BOT_TOKEN"), discord.botGuildIds("PLAYER2_BOT_TOKEN"), discord.botGuildIds("DEVCENTER_BOT_TOKEN")]);
  const admin = await admins.roleOf(s.userId).catch(() => null);
  const profile = await account.profile(s.userId).catch(() => null);
  const decoration = await discord.userDecoration(s.userId);
  const guilds = await livePerms.prune(s.userId, s.guilds.map((g) => ({ ...g, bot: present ? present.has(g.id) : null, protect: prot ? prot.has(g.id) : null, p2: p2 ? p2.has(g.id) : null, dc: dc ? dc.has(g.id) : null })));
  send(res, 200, {
    admin,
    user: { id: s.userId, username: profile ? profile.username : s.username, avatar: s.avatar, decoration },
    guilds: guilds.filter((g) => g.manage || g.bot !== false || g.protect === true || g.p2 === true || g.dc === true),
  });
});
