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

// Présentation des mails, réglée dans Ressources > Charte graphique.
const SITE = "https://ozone-groupe.vercel.app";
const HTML_MAX = 50000;
const SIMPLE = {
  title: "Ozone Groupe", logo: "", showLogo: true, align: "left", width: "560",
  headerColor: "#0a0a0a", accent: "#1e40af", background: "#f4f4f5",
  greeting: "", signature: "", buttonText: "", buttonUrl: "",
  footer: "L'équipe Ozone Groupe", showSite: true,
};
const TEXT_LIMITS = { title: 80, logo: 500, subject: 150, body: 1000, greeting: 300, signature: 600, buttonText: 60, buttonUrl: 500, footer: 300 };
// Alerte envoyée à la personne à qui une demande de support est attribuée.
const ASSIGN_SIMPLE = {
  ...SIMPLE,
  subject: "Demande attribuée : {{sujet}}",
  greeting: "Bonjour {{prenom}},",
  body: "{{auteur}} vient de t'attribuer une demande de support.",
  showRecap: true,
  buttonText: "Ouvrir le suivi",
  buttonUrl: `${SITE}/admin/suivi`,
  footer: "Tu peux désactiver ces alertes dans Paramètres.",
};
const KINDS = {
  reply: { key: "mail_config", simple: SIMPLE },
  assign: { key: "mail_assign_config", simple: ASSIGN_SIMPLE },
};
const defaults = (kind) => ({ mode: "simple", simple: KINDS[kind].simple, html: "" });
const STATUS = { ouvert: "Ouverte", en_cours: "En cours", resolu: "Résolue" };

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const lines = (s) => escapeHtml(s).replace(/\r?\n/g, "<br>");
// Texte noir ou blanc selon le fond, pour rester lisible.
function ink(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (n >> 16) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150 ? "#111111" : "#ffffff";
}

// Tableaux et styles en ligne : les messageries ignorent souvent le CSS moderne.
function build(o) {
  const head = ink(o.headerColor);
  const logo = o.showLogo ? `<img src="${escapeHtml(o.logo || "{{site}}/assets/favicon.png")}" width="32" height="32" alt="" style="vertical-align:middle;margin-right:12px;border-radius:8px">` : "";
  const block = (text) => (text ? `<p style="margin:0 0 16px">${lines(text)}</p>` : "");
  const button = o.buttonText && o.buttonUrl
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(o.buttonUrl)}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:${o.accent};color:${ink(o.accent)};font-weight:bold;text-decoration:none">${escapeHtml(o.buttonText)}</a></p>` : "";
  const footer = [o.footer ? lines(o.footer) : "", o.showSite ? `<a href="{{site}}" style="color:#1f1f1f">ozone-groupe.vercel.app</a>` : ""].filter(Boolean).join(" · ");
  return `<!doctype html><html lang="fr"><body style="margin:0;padding:0;background:${o.background}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${o.background};padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${o.width}px;background:#ffffff;border-radius:12px;overflow:hidden;font-family:Arial,Helvetica,sans-serif">
<tr><td align="${o.align}" style="background:${o.headerColor};padding:20px 28px;color:${head};font-size:18px;font-weight:bold;border-bottom:3px solid ${o.accent}">${logo}${escapeHtml(o.title)}</td></tr>
<tr><td style="padding:28px;color:#1f1f1f;font-size:15px;line-height:1.6;text-align:left">${block(o.greeting)}<div>{{message}}</div>${o.signature ? `<p style="margin:20px 0 0">${lines(o.signature)}</p>` : ""}${button}</td></tr>
${footer ? `<tr><td style="padding:18px 28px;border-top:1px solid #e8e8e8;color:#717171;font-size:12px">${footer}</td></tr>\n` : ""}</table></td></tr></table></body></html>`;
}

// Rien de ce qui vient du navigateur n'est utilisé sans être revérifié.
function cleanDesign(input, kind = "reply") {
  const d = input || {}, from = d.simple || {}, simple = {};
  for (const [key, fallback] of Object.entries(KINDS[kind].simple)) {
    const value = from[key] === undefined ? fallback : from[key];
    if (typeof fallback === "boolean") simple[key] = !!value;
    else simple[key] = String(value).trim();
    if (TEXT_LIMITS[key] && simple[key].length > TEXT_LIMITS[key]) throw new HttpError(400, "Un des textes est trop long.");
  }
  for (const key of ["headerColor", "accent", "background"]) {
    if (!/^#[0-9a-f]{6}$/i.test(simple[key])) throw new HttpError(400, "Couleur invalide.");
  }
  for (const key of ["logo", "buttonUrl"]) {
    if (simple[key] && !/^https:\/\/\S+$/i.test(simple[key])) throw new HttpError(400, "Les liens doivent commencer par https://");
  }
  if (!["left", "center"].includes(simple.align) || !["480", "560", "640"].includes(simple.width)) throw new HttpError(400, "Valeur invalide");
  if (kind === "assign" && !simple.subject) throw new HttpError(400, "L'objet du mail est obligatoire.");
  const mode = d.mode === "html" ? "html" : "simple";
  const html = String(d.html || "");
  if (html.length > HTML_MAX) throw new HttpError(400, "Le HTML dépasse 50 000 caractères.");
  if (mode === "html" && !html.includes("{{message}}")) throw new HttpError(400, kind === "assign"
    ? "Garde {{message}} : c'est là que s'insèrent le texte et le récapitulatif."
    : "Garde {{message}} : c'est là que s'insère ta réponse.");
  return { mode, simple, html };
}

// Un seul passage : ce que contient une valeur n'est jamais réinterprété.
function render(design, values) {
  let html = design.mode === "html" ? design.html : build(design.simple);
  if (!values.prenom) html = html.replace(/ ?\{\{prenom\}\}/g, "");
  const known = { message: values.messageHtml || lines(values.message), site: SITE, prenom: escapeHtml(values.prenom || ""), sujet: escapeHtml(values.sujet || ""),
    statut: escapeHtml(values.statut || ""), note: lines(values.note || ""), auteur: escapeHtml(values.auteur || ""), date: today() };
  return html.replace(/\{\{(message|site|prenom|sujet|statut|note|auteur|date)\}\}/g, (all, key) => known[key]);
}

const today = () => new Date().toLocaleDateString("fr-FR", { dateStyle: "long", timeZone: "Europe/Paris" });

// Remplace les variables dans un texte brut (objet, message, version texte).
function fill(text, values) {
  const t = values.prenom ? String(text) : String(text).replace(/ ?\{\{prenom\}\}/g, "");
  return t.replace(/\{\{(site|prenom|sujet|statut|note|auteur|date)\}\}/g,
    (all, k) => (k === "site" ? SITE : k === "date" ? today() : values[k] || ""));
}

// Version texte, pour les messageries qui n'affichent pas le HTML.
function plain(design, values) {
  if (design.mode === "html") return values.message;
  const o = design.simple;
  return [fill(o.greeting, values), values.message, fill(o.signature, values)].filter(Boolean).join("\n\n");
}

// Objet, texte et HTML de l'alerte d'attribution.
function composeAssign(design, values) {
  const o = design.simple;
  const body = fill(o.body, values);
  const rows = o.showRecap ? [["Demande", values.sujet], ["Statut", values.statut], ["Attribuée par", values.auteur], ["Note", values.note]]
    .filter(([, value]) => value) : [];
  const table = rows.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e8e8e8;border-radius:8px;font-size:14px">${rows.map(([label, value], i) => {
    const line = i ? "border-top:1px solid #e8e8e8;" : "";
    return `<tr><td valign="top" style="${line}padding:10px 14px;color:#717171;white-space:nowrap">${label}</td><td style="${line}padding:10px 14px;word-break:break-word">${lines(value)}</td></tr>`;
  }).join("")}</table>` : "";
  const messageHtml = (body ? `<p style="margin:0 0 16px">${lines(body)}</p>` : "") + table;
  const link = o.buttonText && o.buttonUrl ? `${o.buttonText} : ${o.buttonUrl}` : `${SITE}/admin/suivi`;
  return {
    subject: fill(o.subject, values).replace(/[\r\n]+/g, " ").slice(0, 200),
    text: [fill(o.greeting, values), body, rows.map(([label, value]) => `${label} : ${value}`).join("\n"), link,
      fill(o.signature, values), fill(o.footer, values)].filter(Boolean).join("\n\n"),
    html: render(design, { ...values, messageHtml }),
  };
}

const SAMPLE = { message: "Merci pour ton message.\nNous revenons vers toi très vite.", prenom: "Camille", sujet: "Question sur le bot" };
const ASSIGN_SAMPLE = { prenom: "Camille", sujet: "Le bot ne rejoint plus le salon vocal", statut: "En cours",
  note: "Signalé sur le Discord.\nÀ vérifier : permissions du salon.", auteur: "Alex" };

// Aperçu et test passent par la même construction que le vrai envoi.
function sample(design, kind) {
  if (kind === "assign") return composeAssign(design, ASSIGN_SAMPLE);
  return { subject: "Mail de réponse", text: plain(design, SAMPLE), html: render(design, SAMPLE) };
}

async function getDesign(kind = "reply") {
  const db = await store.db();
  const rows = await db.query("SELECT key, value FROM settings WHERE key IN (?, 'mail_template')", [KINDS[kind].key]);
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  if (saved[KINDS[kind].key]) return { ...defaults(kind), ...JSON.parse(saved[KINDS[kind].key]) };
  // Un HTML enregistré avec la version précédente reste actif.
  if (kind === "reply" && saved.mail_template) return { mode: "html", simple: SIMPLE, html: saved.mail_template };
  return defaults(kind);
}

// design = null revient au modèle d'origine.
async function saveDesign(input, kind = "reply") {
  const clean = input === null ? null : cleanDesign(input, kind);
  const db = await store.db();
  if (clean) await db.execute("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [KINDS[kind].key, JSON.stringify(clean)]);
  else await db.execute("DELETE FROM settings WHERE key = ?", [KINDS[kind].key]);
  if (kind === "reply") await db.execute("DELETE FROM settings WHERE key = 'mail_template'");
}

function preview(input, kind = "reply") {
  const design = input.mode ? cleanDesign(input, kind) : defaults(kind);
  const mail = sample(design, kind);
  return { html: mail.html, subject: mail.subject, source: build(design.simple) };
}

async function templateInfo(kind = "reply") {
  const design = await getDesign(kind);
  const mail = sample(design, kind);
  return { design, defaults: defaults(kind), preview: mail.html, subject: mail.subject, source: build(design.simple), testTo: String(process.env.GMAIL_USER || "").trim() };
}

async function deliver(message) {
  const { user, pass } = credentials();
  const transport = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true,
    auth: { user, pass }, connectionTimeout: 5000, greetingTimeout: 5000, socketTimeout: 8000 });
  await transport.sendMail({ from: { name: "Ozone Groupe", address: user }, ...message });
}

async function deliverTest(to, mail) {
  try {
    await deliver({ to, ...mail, subject: `[Test] ${mail.subject}` });
  } catch (e) {
    if (e instanceof HttpError) throw e;
    console.error("[mails]", e.message);
    throw new HttpError(502, "L'envoi du test a échoué.");
  }
  return to;
}

// Depuis l'éditeur, le test part uniquement vers la boîte du site, jamais vers une adresse saisie dans le navigateur.
function sendTest(input, kind = "reply") {
  const design = cleanDesign(input, kind);
  return deliverTest(credentials().user, sample(design, kind));
}

// Depuis Paramètres : exemple d'alerte envoyé à l'adresse pro enregistrée.
async function sendAlertSample(to) {
  return deliverTest(to, sample(await getDesign("assign"), "assign"));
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

// Alerte interne, envoyée à l'adresse pro de la personne désignée.
async function assigned(to, ticket) {
  const design = await getDesign("assign");
  await deliver({ to, ...composeAssign(design, { prenom: ticket.assignee, sujet: ticket.title,
    statut: STATUS[ticket.status] || "", note: ticket.note, auteur: ticket.author }) });
}

// Le destinataire est relu dans le mail d'origine, jamais fourni par le navigateur.
async function reply(uid, text, files, author) {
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

  const design = await getDesign();
  const first = String((target.value[0] && target.value[0].name) || "").trim().split(/\s+/)[0];
  const signed = author && author.sign && author.email;
  const values = { message: signed ? `${content}\n\n${author.name}\n${author.email}` : content, prenom: first.includes("@") ? "" : first, sujet: original.subject || "" };
  try {
    await deliver({
      to, subject, text: plain(design, values), html: render(design, values), attachments,
      inReplyTo: original.messageId,
      references: [].concat(original.references || [], original.messageId || []),
    });
  } catch (e) {
    console.error("[mails]", e.message);
    throw new HttpError(502, "L'envoi a échoué. Vérifie les messages envoyés dans Gmail avant de réessayer.");
  }
  return { to, subject };
}

module.exports = { assigned, sendAlertSample, inbox, reply, remove, templateInfo, saveDesign, preview, sendTest, render, getDesign };
