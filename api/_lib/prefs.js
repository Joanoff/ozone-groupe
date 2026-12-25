// Préférences personnelles des membres de l'équipe (page Paramètres).
const store = require("./admindb");
const { HttpError } = require("./http");

const EMAIL = /^[^\s@<>?&#,;]+@[^\s@<>?&#,;]+\.[^\s@<>?&#,;]{2,}$/;

async function get(userId) {
  const db = await store.db();
  const [[admin], [p]] = await Promise.all([
    db.query("SELECT email FROM admins WHERE user_id = ?", [String(userId)]),
    db.query("SELECT email, sign, reply_to, alerts FROM staff_prefs WHERE user_id = ?", [String(userId)]),
  ]);
  return {
    // L'adresse d'un admin est gérée par les fondateurs ; un fondateur saisit la sienne ici.
    email: (admin ? admin.email : p && p.email) || "",
    emailLocked: !!admin,
    sign: !!(p && Number(p.sign)),
    replyTo: !!(p && Number(p.reply_to)),
    alerts: p ? !!Number(p.alerts) : true,
  };
}

async function save(userId, b) {
  const current = await get(userId);
  const email = current.emailLocked ? current.email : String(b.email || "").trim().toLowerCase();
  if (email && (email.length > 254 || !EMAIL.test(email))) throw new HttpError(400, "Adresse e-mail invalide");
  if ((b.sign === true || b.replyTo === true) && !email) throw new HttpError(400, "Aucune adresse e-mail pro n'est renseignée.");
  const db = await store.db();
  await db.execute(
    "INSERT INTO staff_prefs (user_id, email, sign, reply_to, alerts) VALUES (?, ?, ?, ?, ?) " +
    "ON CONFLICT(user_id) DO UPDATE SET email = excluded.email, sign = excluded.sign, reply_to = excluded.reply_to, alerts = excluded.alerts",
    [String(userId), current.emailLocked ? null : email || null, b.sign === true ? 1 : 0, b.replyTo === true ? 1 : 0, b.alerts === false ? 0 : 1]);
}

module.exports = { get, save };
