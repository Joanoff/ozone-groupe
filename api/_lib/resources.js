const store = require("./admindb");
const { HttpError } = require("./http");

// Vercel limite une requête à 4,5 Mo ; un fichier encodé en base64 grossit d'un tiers.
const MAX = 3 * 1024 * 1024;
const CATEGORIES = ["Visuels", "Documents", "Charte graphique", "Liens", "Autre"];
const IMAGES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

let ready = null;
async function db() {
  const c = await store.db();
  if (!ready) ready = c.execute(`CREATE TABLE IF NOT EXISTS resources (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
    mime TEXT, size INTEGER NOT NULL DEFAULT 0, url TEXT, data TEXT, added_by TEXT, added_at INTEGER NOT NULL)`)
    .then(async () => {
      const have = (await c.query("PRAGMA table_info(resources)")).map((x) => x.name);
      for (const [col, def] of [["description", "''"], ["category", "'Autre'"], ["status", "'publie'"]]) {
        if (!have.includes(col)) await c.execute(`ALTER TABLE resources ADD COLUMN ${col} TEXT NOT NULL DEFAULT ${def}`)
          .catch((e) => { if (!/duplicate column/i.test(e.message)) throw e; });
      }
    })
    .catch((e) => { ready = null; throw e; });
  await ready;
  return c;
}

async function list() {
  const c = await db();
  return { resources: await c.query("SELECT id, name, description, category, status, mime, size, url, added_by, added_at FROM resources ORDER BY id DESC LIMIT 200") };
}

async function add(b, s) {
  const name = String(b.name || "").trim().slice(0, 120);
  if (!name) throw new HttpError(400, "Donne un nom à la ressource.");
  let mime = null, size = 0, url = null, data = null;
  if (b.url) {
    url = String(b.url).trim();
    if (!/^https:\/\/\S+$/i.test(url) || url.length > 500) throw new HttpError(400, "Le lien doit commencer par https://");
  } else {
    data = String(b.data || "");
    if (!data || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) throw new HttpError(400, "Fichier vide ou invalide.");
    size = Buffer.from(data, "base64").length;
    if (size > MAX) throw new HttpError(413, "Fichier trop lourd : 3 Mo maximum.");
    mime = String(b.mime || "application/octet-stream").slice(0, 100);
  }
  const c = await db();
  await c.execute("INSERT INTO resources (description, category, status, name, mime, size, url, data, added_by, added_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [String(b.description || "").trim().slice(0, 200), CATEGORIES.includes(b.category) ? b.category : "Autre", b.status === "brouillon" ? "brouillon" : "publie", name, mime, size, url, data, String(s.username || s.userId), Math.floor(Date.now() / 1000)]);
  return name;
}

async function setStatus(id, status) {
  const c = await db();
  const [r] = await c.query("SELECT name FROM resources WHERE id = ?", [Number(id)]);
  if (!r) throw new HttpError(404, "Ressource introuvable");
  await c.execute("UPDATE resources SET status = ? WHERE id = ?", [status === "brouillon" ? "brouillon" : "publie", Number(id)]);
  return r.name;
}

async function file(res, id) {
  const c = await db();
  const [r] = await c.query("SELECT name, mime, data FROM resources WHERE id = ? AND data IS NOT NULL", [Number(id)]);
  if (!r) throw new HttpError(404, "Fichier introuvable");
  // Seules les images sûres s'affichent ; tout le reste (HTML, SVG…) est forcé en téléchargement.
  const image = IMAGES.includes(r.mime);
  res.statusCode = 200;
  res.setHeader("Content-Type", image ? r.mime : "application/octet-stream");
  res.setHeader("Content-Disposition", `${image ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(r.name).replace(/['()*]/g, "_")}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  res.end(Buffer.from(r.data, "base64"));
}

async function remove(id) {
  const c = await db();
  const [r] = await c.query("SELECT name FROM resources WHERE id = ?", [Number(id)]);
  if (!r) throw new HttpError(404, "Ressource introuvable");
  await c.execute("DELETE FROM resources WHERE id = ?", [Number(id)]);
  return r.name;
}

// Identité visuelle affichée dans l'onglet Charte graphique.
const CHARTER = {
  name: "Ozone Groupe", tagline: "Le minimalisme, en mieux.", primary: "#0a0a0a", accent: "#ed8068",
  titleFont: "Space Grotesk", bodyFont: "Inter",
  rules: "Utilisez le corail (#ed8068) pour les accents. Ne déformez pas le logo.", guide: "",
};
const LIMITS = { name: 60, tagline: 120, titleFont: 60, bodyFont: 60, rules: 2000, guide: 20000 };

async function charter() {
  const c = await store.db();
  const [r] = await c.query("SELECT value FROM settings WHERE key = 'charter'");
  return { charter: { ...CHARTER, ...(r ? JSON.parse(r.value) : {}) } };
}

async function saveCharter(input) {
  const out = {};
  for (const key of Object.keys(CHARTER)) {
    const value = String((input || {})[key] ?? "").trim();
    if ((key === "primary" || key === "accent") && !/^#[0-9a-f]{6}$/i.test(value)) throw new HttpError(400, "Couleur invalide.");
    if (value.length > LIMITS[key]) throw new HttpError(400, "Un des textes est trop long.");
    out[key] = value;
  }
  if (!out.name) throw new HttpError(400, "Donne un nom de marque.");
  const c = await store.db();
  await c.execute("INSERT INTO settings (key, value) VALUES ('charter', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", [JSON.stringify(out)]);
}

module.exports = { list, add, setStatus, file, remove, charter, saveCharter };
