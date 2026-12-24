const KEYS = { DISCORD_BOT_TOKEN: "player1", PLAYER2_BOT_TOKEN: "player2", PROTECT_BOT_TOKEN: "protect", DEVCENTER_BOT_TOKEN: "devcenter" };

// Lit le token dans la variable BOT_TOKENS (JSON), sinon dans l'ancienne variable.
function botToken(name) {
  let value;
  if (process.env.BOT_TOKENS) {
    try { value = JSON.parse(process.env.BOT_TOKENS)[KEYS[name]]; }
    catch { console.error("[BOT] la variable BOT_TOKENS n'est pas un JSON valide"); }
  }
  return String(value || process.env[name] || "").trim();
}

module.exports = botToken;
