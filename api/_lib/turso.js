class DBError extends Error {}
class DBIntegrityError extends DBError {}

const DEFAULT_ENV = { url: "TURSO_DATABASE_URL", token: "TURSO_AUTH_TOKEN" };

const GROUPS = { TURSO: "main", ADMIN_TURSO: "admin", DEVCENTER_TURSO: "devcenter" };

// Lit la valeur dans la variable TURSO (JSON), sinon dans l'ancienne variable.
function read(name) {
  const m = name.match(/^(.*TURSO)_(DATABASE_URL|AUTH_TOKEN)$/);
  let value;
  if (m && process.env.TURSO) {
    try { value = JSON.parse(process.env.TURSO)[GROUPS[m[1]]]?.[m[2] === "DATABASE_URL" ? "url" : "token"]; }
    catch { console.error("[DB] la variable TURSO n'est pas un JSON valide"); }
    if (!value && process.env[name]) console.warn(`[DB] TURSO.${GROUPS[m[1]]} incomplet : repli sur l'ancienne variable ${name}`);
  }
  return String(value || process.env[name] || "").trim();
}

function endpoint(env = DEFAULT_ENV) {
  let url = read(env.url).replace(/\/+$/, "");
  const token = read(env.token);
  if (!url || !token) throw new DBError(`${env.url} / ${env.token} manquants`);
  url = url.replace(/^(libsql|wss|ws):\/\//, "https://");
  if (!/^https?:\/\//.test(url)) url = "https://" + url;
  return { url: url + "/v2/pipeline", token };
}

function enc(v) {
  if (v === null || v === undefined) return { type: "null" };
  if (typeof v === "object" && v.big !== undefined) return { type: "integer", value: String(v.big) };
  if (typeof v === "boolean") return { type: "integer", value: v ? "1" : "0" };
  if (typeof v === "number") return Number.isInteger(v) ? { type: "integer", value: String(v) } : { type: "float", value: v };
  return { type: "text", value: String(v) };
}

const int = (s) => ({ big: String(s) });

function dec(v) {
  switch (v.type) {
    case "null": return null;
    case "integer": {
      const n = Number(v.value);
      return Number.isSafeInteger(n) ? n : String(v.value);
    }
    case "float": return Number(v.value);
    case "blob": return v.base64;
    default: return v.value;
  }
}

const stmt = (sql, args = []) => ({ sql, args: args.map(enc) });

function raise(message) {
  if (/constraint/i.test(message)) throw new DBIntegrityError(message);
  throw new DBError(message);
}

async function post(requests, env) {
  const { url, token } = endpoint(env);
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ requests: [...requests, { type: "close" }] }),
      signal: AbortSignal.timeout(15000),
    });
  } catch (e) {
    throw new DBError("Turso injoignable : " + e.message);
  }
  if (!res.ok) throw new DBError(`Turso HTTP ${res.status} : ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const out = [];
  for (const r of data.results || []) {
    if (r.type === "error") raise(r.error?.message || "erreur Turso inconnue");
    out.push(r.response || {});
  }
  return out;
}

async function query(sql, args = [], env) {
  const [resp] = await post([{ type: "execute", stmt: stmt(sql, args) }], env);
  const cols = resp.result.cols.map((c) => c.name);
  return resp.result.rows.map((row) => Object.fromEntries(row.map((v, i) => [cols[i], dec(v)])));
}

async function transaction(stmts, env) {
  const n = stmts.length;
  const steps = [{ stmt: { sql: "BEGIN" } }];
  stmts.forEach(([sql, args], j) =>
    steps.push({ stmt: stmt(sql, args), condition: { type: "ok", step: j } }));
  steps.push({ stmt: { sql: "COMMIT" }, condition: { type: "ok", step: n } });
  steps.push({ stmt: { sql: "ROLLBACK" }, condition: { type: "not", cond: { type: "ok", step: n + 1 } } });
  const [resp] = await post([{ type: "batch", batch: { steps } }], env);
  const result = resp.result;
  for (const err of (result.step_errors || []).slice(0, n + 2)) {
    if (err) raise(err.message || "erreur Turso inconnue");
  }
  return stmts.map((_, j) => {
    const r = (result.step_results || [])[j + 1] || {};
    return { changed: r.affected_row_count || 0, lastId: r.last_insert_rowid != null ? Number(r.last_insert_rowid) : null };
  });
}

const execute = async (sql, args = [], env) => (await transaction([[sql, args]], env))[0];

function forEnv(urlName, tokenName) {
  const env = { url: urlName, token: tokenName };
  endpoint(env);
  return {
    query: (sql, args = []) => query(sql, args, env),
    execute: (sql, args = []) => execute(sql, args, env),
    transaction: (stmts) => transaction(stmts, env),
  };
}

module.exports = { read, query, execute, transaction, forEnv, int, DBError, DBIntegrityError };
