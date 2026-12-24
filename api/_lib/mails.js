// Boîte de réception Gmail : lecture en IMAP, réponses en SMTP.
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");
const nodemailer = require("nodemailer");
const { HttpError } = require("./http");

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

function inbox() {
  return withInbox(async (client, box) => {
    const raw = [];
    if (box.exists) {
      const range = `${Math.max(1, box.exists - 24)}:*`;
      // maxLength évite de télécharger les grosses pièces jointes.
      for await (const m of client.fetch(range, { uid: true, source: { maxLength: 200000 } })) raw.push(m);
    }
    return Promise.all(raw.reverse().map(async ({ uid, source }) => {
      const m = await simpleParser(source, { maxHtmlLengthToParse: 100000 });
      return {
        uid,
        subject: m.subject || "",
        from: (m.from && m.from.text) || "",
        date: m.date ? m.date.toISOString() : null,
        body: (m.text || "").slice(0, 20000),
        // Plafonné pour rester sous la taille maximale de réponse de Vercel.
        html: m.html ? m.html.slice(0, 120000) : "",
      };
    }));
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

const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// Tableaux et styles en ligne : les messageries ignorent souvent le CSS moderne.
function template(content) {
  const site = "https://ozone-groupe.vercel.app";
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:#f4f4f5">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">
<tr><td style="background:#0a0a0a;padding:20px 28px;color:#ffffff;font-size:18px;font-weight:bold"><img src="${site}/assets/favicon.png" width="32" height="32" alt="" style="vertical-align:middle;margin-right:12px;border-radius:8px">Ozone Groupe</td></tr>
<tr><td style="padding:28px;color:#1f1f1f;font-size:15px;line-height:1.6">${escapeHtml(content).replace(/\r?\n/g, "<br>")}</td></tr>
<tr><td style="padding:18px 28px;border-top:1px solid #e8e8e8;color:#717171;font-size:12px">L'équipe Ozone Groupe · <a href="${site}" style="color:#1f1f1f">ozone-groupe.vercel.app</a></td></tr>
</table></td></tr></table></body></html>`;
}

// Le destinataire est relu dans le mail d'origine, jamais fourni par le navigateur.
async function reply(uid, text) {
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

  const { user, pass } = credentials();
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user, pass }, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 });
  try {
    await transport.sendMail({
      from: { name: "Ozone Groupe", address: user }, to, subject, text: content, html: template(content),
      inReplyTo: original.messageId,
      references: [].concat(original.references || [], original.messageId || []),
    });
  } catch (e) {
    console.error("[mails]", e.message);
    throw new HttpError(502, "L'envoi a échoué. Vérifie les messages envoyés dans Gmail avant de réessayer.");
  }
  return { to, subject };
}

module.exports = { inbox, reply, remove };
