// Boîte de réception Gmail : lecture en IMAP, réponses en SMTP.
const { createHash } = require("crypto");
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");
const nodemailer = require("nodemailer");
const { HttpError } = require("./http");
const store = require("./admindb");

function credentials() {
  const user = String(process.env.GMAIL_USER || "").trim();
  const pass = String(process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  if (!user || !pass) throw new HttpError(503, "Ajoute GMAIL_USER et GMAIL_APP_PASSWORD dans Vercel.");
  return { user, pass };
}

async function withInbox(fn, readOnly = true) {
  const { user, pass } = credentials();
  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass },
    logger: false, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 });
  client.on("error", (e) => console.error("[mails]", e.message));
  try {
    await client.connect();
    const box = await client.mailboxOpen("INBOX", { readOnly });
    return await fn(client, box);
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error("[mails]", e.message);
    throw new HttpError(502, e.authenticationFailed
      ? "Gmail refuse la connexion : vérifie l'adresse et le mot de passe d'application."
      : "Gmail ne répond pas correctement.");
  } finally {
    await client.logout().catch(() => client.close());
  }
}

const FREE_MAIL = /^(gmail|googlemail|outlook|hotmail|live|msn|yahoo|icloud|me|orange|wanadoo|free|sfr|laposte|proton|protonmail)\./;

// Images publiques possibles : Gravatar de la personne, sinon icône du site de l'entreprise.
function avatars(address) {
  const email = String(address || "").trim().toLowerCase();
  const domain = email.split("@")[1];
  if (!domain) return [];
  const list = [`https://gravatar.com/avatar/${createHash("sha256").update(email).digest("hex")}?s=72&d=404`];
  if (!FREE_MAIL.test(domain)) list.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`);
  return list;
}

// Retire le message cité sous les réponses écrites depuis Gmail.
const unquote = (text) => String(text || "").split(/^(?:Le .+a écrit\s*:|On .+wrote:)\s*$/m)[0]
  .replace(/^>.*$/gm, "").trim().slice(0, 10000);

// Réponses envoyées, rangées par identifiant du mail auquel elles répondent.
async function sentReplies(client) {
  const found = new Map();
  const folder = (await client.list()).find((b) => b.specialUse === "\\Sent");
  if (!folder) return found;
  const box = await client.mailboxOpen(folder.path, { readOnly: true });
  if (!box.exists) return found;
  const raw = [];
  for await (const m of client.fetch(`${Math.max(1, box.exists - 49)}:*`, { source: { maxLength: 60000 } })) raw.push(m.source);
  for (const source of raw) {
    const m = await simpleParser(source, { maxHtmlLengthToParse: 100000 });
    if (!m.inReplyTo) continue;
    if (!found.has(m.inReplyTo)) found.set(m.inReplyTo, []);
    found.get(m.inReplyTo).push({ date: m.date ? m.date.toISOString() : null, text: unquote(m.text),
      files: (m.attachments || []).map((a) => a.filename).filter(Boolean) });
  }
  return found;
}

function inbox() {
  return withInbox(async (client, box) => {
    const raw = [];
    if (box.exists) {
      const range = `${Math.max(1, box.exists - 24)}:*`;
      // maxLength évite de télécharger les grosses pièces jointes.
      for await (const m of client.fetch(range, { uid: true, source: { maxLength: 200000 } })) raw.push(m);
    }
    const messages = await Promise.all(raw.reverse().map(async ({ uid, source }) => {
      const m = await simpleParser(source, { maxHtmlLengthToParse: 100000 });
      const sender = m.from && m.from.value && m.from.value[0];
      return {
        uid,
        id: m.messageId || "",
        avatars: avatars(sender && sender.address),
        subject: m.subject || "",
        from: (m.from && m.from.text) || "",
        date: m.date ? m.date.toISOString() : null,
        body: (m.text || "").slice(0, 20000),
        // Plafonné pour rester sous la taille maximale de réponse de Vercel.
        html: m.html ? m.html.slice(0, 120000) : "",
      };
    }));
    // Si le dossier des envois pose problème, la boîte de réception reste affichée.
    const replies = await sentReplies(client).catch((e) => { console.error("[mails]", e.message); return new Map(); });
    return messages.map(({ id, ...m }) => ({ ...m, replies: (id && replies.get(id)) || [] }));
  });
}

// Déplace le mail dans la corbeille Gmail : récupérable pendant 30 jours.
function remove(uid) {
  if (!Number.isInteger(uid) || uid < 1) throw new HttpError(400, "Message invalide");
  return withInbox(async (client) => {
    const m = await client.fetchOne(String(uid), { envelope: true }, { uid: true });
    if (!m) throw new HttpError(404, "Ce message n'est plus dans la boîte de réception.");
    const trash = (await client.list()).find((box) => box.specialUse === "\\Trash");
    if (!trash || !(await client.messageMove(String(uid), trash.path, { uid: true }))) {
      throw new HttpError(502, "Gmail n'a pas pu déplacer ce message dans la corbeille.");
    }
    return { subject: (m.envelope && m.envelope.subject) || "" };
  }, false);
}

// HTML des réponses, modifiable dans Ressources > Charte graphique.
const TEMPLATE_KEY = "mail_template";
const TEMPLATE_SITE = "https://ozone-groupe.vercel.app";
const TEMPLATE_MAX = 50000;

// Tableaux et styles en ligne : les messageries ignorent souvent le CSS moderne.
const DEFAULT_TEMPLATE = `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:#f4f4f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">
<tr><td style="background:#0a0a0a;padding:20px 28px;color:#ffffff;font-size:18px;font-weight:bold"><img src="{{site}}/assets/favicon.png" width="32" height="32" alt="" style="vertical-align:middle;margin-right:12px;border-radius:8px">Ozone Groupe</td></tr>
<tr><td style="padding:28px;color:#1f1f1f;font-size:15px;line-height:1.6">{{message}}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e8e8e8;color:#717171;font-size:12px">L'équipe Ozone Groupe · <a href="{{site}}" style="color:#1f1f1f">ozone-groupe.vercel.app</a></td></tr>
</table></td></tr></table></body></html>`;

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// {{site}} d'abord : le texte tapé dans la réponse n'est jamais réinterprété.
function render(html, content) {
  return html.split("{{site}}").join(TEMPLATE_SITE).split("{{message}}").join(escapeHtml(content).replace(/\r?\n/g, "<br>"));
}

async function getTemplate() {
  const db = await store.db();
  const [r] = await db.query("SELECT value FROM settings WHERE key = ?", [TEMPLATE_KEY]);
  return { html: r ? r.value : DEFAULT_TEMPLATE, original: DEFAULT_TEMPLATE, custom: !!r, site: TEMPLATE_SITE };
}

// html = null revient au modèle d'origine.
async function saveTemplate(html) {
  const db = await store.db();
  if (html === null) return db.execute("DELETE FROM settings WHERE key = ?", [TEMPLATE_KEY]);
  if (typeof html !== "string" || !html.trim() || html.length > TEMPLATE_MAX) throw new HttpError(400, "Le HTML doit faire entre 1 et 50 000 caractères.");
  if (!html.includes("{{message}}")) throw new HttpError(400, "Garde {{message}} : c'est là que s'insère ta réponse.");
  await db.execute("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [TEMPLATE_KEY, html]);
}

// Vercel limite la requête à 4,5 Mo et le base64 alourdit les fichiers d'un tiers : 3 Mo au total.
function readFiles(files) {
  if (files === undefined) return [];
  if (!Array.isArray(files) || files.length > 5) throw new HttpError(400, "5 fichiers maximum.");
  let total = 0;
  return files.map((f) => {
    if (!f || typeof f.name !== "string" || typeof f.data !== "string") throw new HttpError(400, "Fichier invalide");
    // Seul le contenu envoyé est joint : jamais de chemin ni d'adresse fournis par le navigateur.
    const content = Buffer.from(f.data, "base64");
    total += content.length;
    if (total > 3 * 1024 * 1024) throw new HttpError(413, "Les fichiers dépassent 3 Mo au total.");
    return { filename: f.name.replace(/[\x00-\x1f\\/]/g, "_").slice(0, 150) || "fichier", content };
  });
}

// Le destinataire est relu dans le mail d'origine, jamais fourni par le navigateur.
async function reply(uid, text, files) {
  const attachments = readFiles(files);
  const content = String(text || "").trim();
  if (!Number.isInteger(uid) || uid < 1) throw new HttpError(400, "Message invalide");
  if (!content || content.length > 10000) throw new HttpError(400, "La réponse doit faire entre 1 et 10 000 caractères.");

  const original = await withInbox(async (client) => {
    const m = await client.fetchOne(String(uid), { source: { maxLength: 200000 } }, { uid: true });
    if (!m) throw new HttpError(404, "Ce message n'est plus dans la boîte de réception.");
    return simpleParser(m.source, { maxHtmlLengthToParse: 100000 });
  });

  const target = original.replyTo || original.from;
  const to = ((target && target.value) || []).map((a) => a.address).filter(Boolean)[0];
  if (!to) throw new HttpError(422, "Ce mail n'a pas d'adresse de réponse.");
  const subject = /^re\s*:/i.test(original.subject || "") ? original.subject : `Re: ${original.subject || ""}`;

  const html = render((await getTemplate()).html, content);
  const { user, pass } = credentials();
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user, pass }, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 });
  try {
    await transport.sendMail({
      from: { name: "Ozone Groupe", address: user }, to, subject, text: content, html, attachments,
      inReplyTo: original.messageId,
      references: [].concat(original.references || [], original.messageId || []),
    });
  } catch (e) {
    console.error("[mails]", e.message);
    throw new HttpError(502, "L'envoi a échoué. Vérifie les messages envoyés dans Gmail avant de réessayer.");
  }
  return { to, subject };
}

module.exports = { inbox, reply, remove, getTemplate, saveTemplate, render };
