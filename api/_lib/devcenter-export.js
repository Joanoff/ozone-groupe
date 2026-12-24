const base = require("./turso");

const PERSON = /(^|_)(user|owner|author|creator|moderator|mod|inviter|invited|member|staff|target|host|claimer)(_id)?$|(_by|_by_id)$/i;
const LIST = /participant|winner|claimer|entrants|users|members|moderators/i;
const SKIP = /(_at|channel|role|message|guild|category|count|enabled|bots)(_id|_ids)?$/i;
const ident = (n) => '"' + String(n).replace(/"/g, '""') + '"';

function mask(row, people, lists, uid) {
  const out = { ...row };
  for (const c of lists) if (out[c] != null && String(out[c]).includes(uid)) out[c] = "Tu figures dans cette liste";
  for (const c of people) {
    if (out[c] == null || out[c] === "" || String(out[c]) === uid || lists.includes(c)) continue;
    const p = c.replace(/_?id$/i, "");
    for (const k of [c, p + "name", p + "_name", p + "_username", p + "_tag"]) if (k in out && out[k] != null) out[k] = "[masqué]";
  }
  return out;
}

async function exportUser(uid) {
  let db;
  try { db = base.forEnv("DEVCENTER_TURSO_DATABASE_URL", "DEVCENTER_TURSO_AUTH_TOKEN"); }
  catch { return { available: false, note: "La base Devcenter n'est pas reliée au site." }; }
  const data = {}, errors = [];
  try {
    const tables = await db.query("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    for (let i = 0; i < tables.length; i += 8) {
      await Promise.all(tables.slice(i, i + 8).map(async ({ name }) => {
        try {
          const cols = (await db.query(`PRAGMA table_info(${ident(name)})`)).map((c) => c.name).filter((c) => !SKIP.test(c));
          const lists = cols.filter((c) => LIST.test(c));
          const people = cols.filter((c) => PERSON.test(c) && !lists.includes(c));
          const where = people.map((c) => `CAST(${ident(c)} AS TEXT) = ?`).concat(lists.map((c) => `instr(CAST(${ident(c)} AS TEXT), ?) > 0`));
          if (!where.length) return;
          const rows = await db.query(`SELECT * FROM ${ident(name)} WHERE ${where.join(" OR ")} LIMIT 5000`, where.map(() => uid));
          if (rows.length) data[name] = rows.map((r) => mask(r, people, lists, uid));
        } catch (e) { console.error("[export devcenter]", name, e.message); errors.push(name); }
      }));
    }
  } catch (e) {
    console.error("[export devcenter]", e.message);
    return { available: false, note: "La base Devcenter était injoignable lors de l'export." };
  }
  return { available: true, tables: data, incompleteTables: errors };
}

module.exports = { exportUser };
