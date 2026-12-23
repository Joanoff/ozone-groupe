/* Panel admin, onglet « Bots » : /admin/bots (cartes) et /admin/bots/console/<bot> (actions + console).
   Aucune donnée ne passe par innerHTML. */
(function () {
  "use strict";
  var STATES = { running: "En ligne", stopped: "Arrêté", crashed: "Planté", offline: "Lanceur injoignable", none: "Pas encore installé" };
  var WAITING = { start: "Démarrage demandé…", stop: "Arrêt demandé…", restart: "Rechargement demandé…" };
  var ICONS = {
    back: '<path d="m15 18-6-6 6-6"/>',
    start: '<path d="m7 4 13 8-13 8Z"/>',
    restart: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8M21 3v5h-5"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>'
  };
  var root, note, view, grid, head, meters, out, onlyErr, timer;
  var current = null, lastId = 0, lines = [], busy = false;

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(name) {
    var s = h("span");
    s.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + "</svg>";
    return s.firstChild;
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
  function route() {
    var m = /^\/admin\/bots\/console\/([a-z0-9]+)\/?$/.exec(location.pathname);
    return m ? m[1] : "";
  }
  function go(path) { history.pushState(null, "", path); render(); }
  // Lien interne : navigation sans recharger la page (clic du milieu et Ctrl+clic restent possibles).
  function link(cls, path) {
    var a = h("a", cls);
    a.href = path;
    a.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      go(path);
    });
    return a;
  }

  function duration(sec) {
    var d = Math.floor(sec / 86400), hh = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = Math.floor(sec % 60);
    return d ? d + " j " + hh + " h " + m + " min" : hh ? hh + " h " + m + " min" : m + " min " + s + " s";
  }
  function stateText(bot) {
    if (bot.pending) return WAITING[bot.pending];
    if (bot.state === "running" && bot.stats && bot.stats.up != null)
      return "(" + duration(bot.stats.up + Math.max(0, Date.now() / 1000 - bot.seen_at)) + ")";
    return STATES[bot.state] + (bot.state === "crashed" && bot.exit_code != null ? " (code " + bot.exit_code + ")" : "");
  }
  function title(bot) {
    var t = h("div", "bot-title");
    t.append(h("strong", "", "Ozone - " + bot.name), h("span", "bot-state", stateText(bot)));
    return t;
  }

  var gib = function (b) { return (b / 1073741824).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " GiB"; };
  var pct = function (v) { return Math.round(v) + "%"; };
  function meter(label, used, max, format) {
    var m = h("div", "bot-meter"), track = h("div", "bot-track"), fill = h("span", "bot-fill");
    var ratio = used != null && max ? Math.min(1, used / max) : 0;
    fill.style.width = ratio * 100 + "%";
    if (ratio >= 0.8) fill.classList.add("high");
    track.append(fill);
    var value = used == null ? "—" : format(used) + (max ? " / " + format(max) : "");
    m.append(track, h("span", "", value), h("small", "", label));
    return m;
  }
  function gauges(bot) {
    var s = bot.stats || {}, box = h("div", "bot-meters");
    box.append(meter("CPU", s.cpu, s.cpu_max, pct), meter("RAM", s.mem, s.mem_max, gib), meter("Disque", s.disk, s.disk_max, gib));
    return box;
  }

  function button(bot, action, label, enabled) {
    var b = h("button", "btn btn-ghost btn-sm");
    b.type = "button";
    b.disabled = !enabled;
    b.append(icon(action), label);
    b.addEventListener("click", function () {
      if (action !== "start" && !confirm(label + " " + bot.name + " ?")) return;
      b.disabled = true;
      note.hidden = true;
      call("/api/admin", { action: "bot_command", bot: bot.id, command: action }).then(refresh, fail);
    });
    return b;
  }

  function paintList(bots) {
    grid.replaceChildren.apply(grid, bots.map(function (bot) {
      var card = link("bot-card " + bot.state, "/admin/bots/console/" + bot.id);
      card.append(title(bot), gauges(bot));
      return card;
    }));
  }

  function paintHead(bot) {
    var left = h("div", "bot-head-l");
    var back = link("btn btn-ghost btn-sm bot-back", "/admin/bots");
    back.append(icon("back"), "Bots");
    left.append(back, title(bot));
    var live = (bot.state === "running" || bot.state === "stopped" || bot.state === "crashed") && !bot.pending;
    var actions = h("div", "bot-ctl-actions");
    actions.append(
      button(bot, "start", "Démarrer", live && bot.state !== "running"),
      button(bot, "restart", "Recharger", live && bot.state === "running"),
      button(bot, "stop", "Arrêter", live && bot.state === "running"));
    head.replaceChildren(left, actions);
    meters.replaceChildren(gauges(bot));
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

  // Construit la page correspondant à l'adresse, puis charge les données.
  function render() {
    if (!root) return;
    current = route();
    lastId = 0; lines = []; note.hidden = true;
    if (!current) {
      grid = h("div", "bot-grid");
      view.replaceChildren(grid);
    } else {
      head = h("div", "bot-head");
      meters = h("section", "dash-card");
      var card = h("section", "dash-card"), bar = h("div", "bot-console-bar"), label = h("label", "bot-filter");
      onlyErr = h("input"); onlyErr.type = "checkbox";
      onlyErr.addEventListener("change", function () { paintLogs(true); });
      label.append(onlyErr, " Erreurs seulement");
      bar.append(h("h2", "", "Console"), label);
      out = h("div", "bot-console"); out.tabIndex = 0; out.setAttribute("role", "log");
      card.append(bar, out);
      view.replaceChildren(head, meters, card);
    }
    refresh();
  }

  function refresh() {
    clearTimeout(timer);
    // Aucune requête quand l'onglet n'est pas affiché.
    if (document.hidden || root.closest("[hidden]")) { timer = setTimeout(refresh, 1000); return; }
    if (busy) { timer = setTimeout(refresh, 300); return; }
    busy = true;
    var bot = current, first = lastId === 0;
    call("/api/admin?view=bots&bot=" + bot + "&after=" + lastId).then(function (d) {
      busy = false;
      if (bot !== current) return refresh();
      if (!bot) paintList(d.bots);
      else {
        var info = d.bots.filter(function (b) { return b.id === bot; })[0];
        paintHead(info);
        if (d.logs.length) { lines = lines.concat(d.logs).slice(-600); lastId = d.logs[d.logs.length - 1].id; }
        if (d.logs.length || first) paintLogs(first);
      }
      timer = setTimeout(refresh, 3000);
    }, function (e) { busy = false; fail(e); timer = setTimeout(refresh, 10000); });
  }

  window.OzoneBots = {
    // Appelé par admin.js à chaque changement d'onglet ou retour arrière.
    route: function () { if (root && current !== route()) render(); },
    mount: function (panel, role) {
      if (root && root.parentNode === panel) return;
      if (role !== "founder") {
        panel.replaceChildren(h("section", "dash-card", "Réservé aux fondateurs."));
        return;
      }
      root = h("div", "bot-admin");
      note = h("p", "staff-msg err"); note.hidden = true; note.setAttribute("role", "alert");
      view = h("div", "bot-admin");
      root.append(note, view);
      panel.replaceChildren(root);
      render();
    }
  };
})();
