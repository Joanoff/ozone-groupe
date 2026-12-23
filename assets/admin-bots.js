/* Panel admin, onglet « Bots » : état, Démarrer / Recharger / Arrêter et console. Aucune donnée ne passe par innerHTML. */
(function () {
  "use strict";
  var STATES = { running: "En ligne", stopped: "Arrêté", crashed: "Planté", offline: "Lanceur injoignable", none: "Pas encore installé" };
  var WAITING = { start: "Démarrage demandé…", stop: "Arrêt demandé…", restart: "Rechargement demandé…" };
  var ICONS = {
    start: '<path d="m7 4 13 8-13 8Z"/>',
    restart: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>'
  };
  var selected = "player1", lastId = 0, lines = [], root, grid, out, onlyErr, note, timer, busy = false;

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function call(url, body) {
    var opts = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
    return fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.error || "Erreur " + r.status);
        return j;
      });
    });
  }
  function fail(e) { note.textContent = e.message; note.hidden = false; }

  function button(bot, action, label, enabled) {
    var b = h("button", "btn btn-ghost btn-sm");
    b.type = "button";
    b.disabled = !enabled;
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[action] + "</svg>";
    b.appendChild(document.createTextNode(label));
    b.addEventListener("click", function () {
      if (action !== "start" && !confirm(label + " " + bot.name + " ?")) return;
      b.disabled = true;
      note.hidden = true;
      call("/api/admin", { action: "bot_command", bot: bot.id, command: action }).then(refresh, fail);
    });
    return b;
  }

  function paintBots(bots) {
    grid.replaceChildren.apply(grid, bots.map(function (bot) {
      var card = h("section", "dash-card bot-ctl" + (bot.id === selected ? " on" : ""));
      var head = h("button", "bot-ctl-head");
      head.type = "button";
      head.setAttribute("aria-pressed", String(bot.id === selected));
      var state = bot.pending ? WAITING[bot.pending] : STATES[bot.state];
      if (bot.state === "crashed" && bot.exit_code != null) state += " (code " + bot.exit_code + ")";
      head.append(h("strong", "", bot.name), h("span", "bot-state " + bot.state, state));
      head.addEventListener("click", function () {
        if (selected === bot.id) return;
        selected = bot.id; lastId = 0; lines = []; out.replaceChildren(); refresh();
      });
      var live = (bot.state === "running" || bot.state === "stopped" || bot.state === "crashed") && !bot.pending;
      var actions = h("div", "bot-ctl-actions");
      actions.append(
        button(bot, "start", "Démarrer", live && bot.state !== "running"),
        button(bot, "restart", "Recharger", live && bot.state === "running"),
        button(bot, "stop", "Arrêter", live && bot.state === "running"));
      card.append(head, actions);
      return card;
    }));
  }

  function paintLogs(reset) {
    var bottom = reset || out.scrollHeight - out.scrollTop - out.clientHeight < 40;
    var shown = lines.filter(function (l) { return !onlyErr.checked || l.err; });
    out.replaceChildren.apply(out, shown.map(function (l) {
      var row = h("div", l.err ? "err" : "");
      row.append(h("time", "", new Date(l.at * 1000).toLocaleTimeString("fr-FR")), h("span", "", l.line));
      return row;
    }));
    if (!shown.length) out.append(h("div", "empty", onlyErr.checked ? "Aucune erreur." : "Aucune ligne pour le moment."));
    if (bottom) out.scrollTop = out.scrollHeight;
  }

  function refresh() {
    clearTimeout(timer);
    // Aucune requête quand l'onglet n'est pas affiché.
    if (document.hidden || root.closest("[hidden]")) { timer = setTimeout(refresh, 1000); return; }
    if (busy) { timer = setTimeout(refresh, 300); return; }
    busy = true;
    var bot = selected, first = lastId === 0;
    call("/api/admin?view=bots&bot=" + bot + "&after=" + lastId).then(function (d) {
      busy = false;
      if (bot !== selected) return refresh();
      paintBots(d.bots);
      if (d.logs.length) { lines = lines.concat(d.logs).slice(-600); lastId = d.logs[d.logs.length - 1].id; }
      if (d.logs.length || first) paintLogs(first);
      timer = setTimeout(refresh, 3000);
    }, function (e) { busy = false; fail(e); timer = setTimeout(refresh, 10000); });
  }

  window.OzoneBots = {
    mount: function (panel, role) {
      if (root && root.parentNode === panel) return;
      if (role !== "founder") {
        panel.replaceChildren(h("section", "dash-card", "Réservé aux fondateurs."));
        return;
      }
      root = h("div", "bot-admin");
      grid = h("div", "bot-grid");
      note = h("p", "staff-msg err"); note.hidden = true; note.setAttribute("role", "alert");
      var consoleCard = h("section", "dash-card");
      var label = h("label", "bot-filter");
      onlyErr = h("input"); onlyErr.type = "checkbox";
      onlyErr.addEventListener("change", function () { paintLogs(true); });
      label.append(onlyErr, " Erreurs seulement");
      var bar = h("div", "bot-console-bar");
      bar.append(h("h2", "", "Console"), label);
      out = h("div", "bot-console"); out.tabIndex = 0; out.setAttribute("role", "log");
      consoleCard.append(bar, out);
      root.append(note, grid, consoleCard);
      panel.replaceChildren(root);
      refresh();
    }
  };
})();
