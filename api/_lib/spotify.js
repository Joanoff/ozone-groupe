const { HttpError } = require("./http");

const MAX_TRACKS = 25;
const ID = "[A-Za-z0-9]{22}";

function parse(url) {
  let u;
  try { u = new URL(String(url).trim()); } catch { return null; }
  if (!/^(open\.)?spotify\.com$/i.test(u.hostname)) return null;
  const m = u.pathname.match(new RegExp("/(?:intl-[a-z]+/)?(track|album|playlist)/(" + ID + ")"));
  return m ? { kind: m[1], id: m[2] } : null;
}

const clean = (v) => String(v || "").replace(/\s+/g, " ").trim();
const item = (title, artist) => ({ title: clean(title), artist: clean(artist), query: clean(`${artist} - ${title}`).replace(/^- /, "") });

function fromHtml(html) {
  const meta = (p) => { const m = html.match(new RegExp('<meta[^>]+property="' + p + '"[^>]+content="([^"]*)"', "i")) || html.match(new RegExp('<meta[^>]+content="([^"]*)"[^>]+property="' + p + '"', "i")); return m ? m[1].replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"') : ""; };
  const title = meta("og:title");
  const parts = meta("og:description").split(" · ").map(clean);
  const artist = parts.length >= 2 ? parts[0] : "";
  return title ? item(title, artist) : null;
}

function findTrackList(node, depth = 0) {
  if (!node || typeof node !== "object" || depth > 12) return null;
  if (Array.isArray(node.trackList) && node.trackList.length) return node;
  for (const k of Object.keys(node)) { const r = findTrackList(node[k], depth + 1); if (r) return r; }
  return null;
}
function fromEmbed(html) {
  const m = html.match(/<script[^>]+id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if (!m) return null;
  let data; try { data = JSON.parse(m[1]); } catch { return null; }
  const ent = findTrackList(data);
  if (!ent) return null;
  const tracks = ent.trackList.filter((t) => t && t.title).slice(0, MAX_TRACKS).map((t) => item(t.title, t.subtitle));
  return tracks.length ? { name: clean(ent.name || ent.title || ""), total: ent.trackList.length, tracks } : null;
}

async function resolve(url) {
  const p = parse(url);
  if (!p) throw new HttpError(400, "Lien Spotify invalide");

  if (p.kind !== "track") {
    const r = await fetch("https://open.spotify.com/embed/" + p.kind + "/" + p.id, { headers: { "User-Agent": "Mozilla/5.0 (compatible; OzoneBot)", "Accept-Language": "en" }, signal: AbortSignal.timeout(8000) }).catch(() => null);
    const e = r && r.ok ? fromEmbed(await r.text()) : null;
    if (!e) throw new HttpError(502, "Impossible de lire cette " + (p.kind === "album" ? "album" : "playlist") + " Spotify (est-elle publique ?)");
    return { kind: p.kind, name: e.name, total: e.total, tracks: e.tracks };
  }
  const r = await fetch("https://open.spotify.com/track/" + p.id, { headers: { "User-Agent": "Mozilla/5.0 (compatible; OzoneBot)", "Accept-Language": "en" }, signal: AbortSignal.timeout(6000) }).catch(() => null);
  if (!r || !r.ok) throw new HttpError(502, "Impossible de lire ce titre Spotify");
  const t = fromHtml(await r.text());
  if (!t) throw new HttpError(404, "Titre Spotify introuvable");
  return { kind: "track", name: t.title, tracks: [t] };
}

module.exports = { parse, resolve, fromHtml, fromEmbed, MAX_TRACKS };
