// Boîte de réception Gmail, lue en IMAP (lecture seule).
const { ImapFlow } = require("imapflow");
const { simpleParser } = require("mailparser");
const { HttpError } = require("./http");

async function inbox() {
  const user = String(process.env.GMAIL_USER || "").trim();
  const pass = String(process.env.GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  if (!user || !pass) throw new HttpError(503, "Ajoute GMAIL_USER et GMAIL_APP_PASSWORD dans Vercel.");

  const client = new ImapFlow({ host: "imap.gmail.com", port: 993, secure: true, auth: { user, pass },
    logger: false, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 });
  client.on("error", (e) => console.error("[mails]", e.message));
  try {
    await client.connect();
    const box = await client.mailboxOpen("INBOX", { readOnly: true });
    const raw = [];
    if (box.exists) {
      const range = `${Math.max(1, box.exists - 24)}:*`;
      // maxLength évite de télécharger les grosses pièces jointes.
      for await (const m of client.fetch(range, { source: { maxLength: 200000 } })) raw.push(m.source);
    }
    const messages = await Promise.all(raw.reverse().map(async (source) => {
      const m = await simpleParser(source, { maxHtmlLengthToParse: 100000 });
      return {
        subject: m.subject || "",
        from: (m.from && m.from.text) || "",
        date: m.date ? m.date.toISOString() : null,
        body: (m.text || "").slice(0, 20000),
      };
    }));
    return messages;
  } catch (e) {
    console.error("[mails]", e.message);
    throw new HttpError(502, e.authenticationFailed
      ? "Gmail refuse la connexion : vérifie l'adresse et le mot de passe d'application."
      : "Gmail ne répond pas correctement.");
  } finally {
    await client.logout().catch(() => client.close());
  }
}

module.exports = { inbox };
