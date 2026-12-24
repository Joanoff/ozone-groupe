(function () {
  "use strict";
  var STATUS = { ouvert: "Ouverte", en_cours: "En cours", resolu: "Résolue" };

  function h(tag, attrs) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      if (attrs[k] == null) continue;
      if (k === "text") e.textContent = attrs[k]; else if (k === "class") e.className = attrs[k];
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    }
    [].slice.call(arguments, 2).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function api(url, body) {
    return fetch(url, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}).then(function (r) {
      if (r.status === 401) location.replace("/login");
      return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || "Erreur " + r.status); return j; });
    });
  }
  function card(title) { return h("section", { class: "dash-card" }, h("h2", { text: title })); }
  function num(n) { return n == null ? "—" : Number(n).toLocaleString("fr-FR"); }
  function tile(label, value, sub) { return h("div", { class: "adm-tile" }, h("small", { text: label }), h("strong", { text: value }), sub ? h("small", { text: sub }) : null); }
  var IMAGES = { "Player 1": "player-1", "Player 2": "player-2", "Devcenter": "devcenter", "Protect": "protect" };
  function total(list, key) {
    var known = list.filter(function (x) { return x[key] != null; });
    return known.length ? known.reduce(function (a, x) { return a + x[key]; }, 0) : null;
  }
  function kpis(items) {
    var box = h("div", { class: "adm-kpis" });
    items.forEach(function (i) { box.append(h("div", { class: "adm-kpi" }, h("span", { text: i[0] }), h("strong", { text: i[1] }), h("small", { text: i[2] }))); });
    return box;
  }
  function botList(bots) {
    var c = card("Tes bots"), max = Math.max.apply(null, bots.map(function (b) { return b.servers || 0; }).concat(1));
    bots.forEach(function (b) {
      var fill = h("i", {}); fill.style.width = ((b.servers || 0) / max * 100) + "%";
      c.append(h("div", { class: "adm-bot" },
        h("img", { src: "/assets/bots/" + IMAGES[b.name] + ".webp", alt: "", width: 40, height: 40 }),
        h("div", { class: "grow" }, h("strong", { text: b.name }), h("span", { class: "adm-meter" }, fill)),
        h("div", { class: "adm-bot-n" }, h("strong", { text: num(b.servers) + " serveurs" }), h("small", { text: b.servers == null ? "Indisponible" : num(b.members) + " membres" }))));
    });
    return c;
  }

  function overview(d) {
    var open = null;
    if (d.tickets) {
      var counts = {};
      d.tickets.forEach(function (t) { counts[t.status] = Number(t.n); });
      open = (counts.ouvert || 0) + (counts.en_cours || 0);
    }
    var items = [["Serveurs", num(total(d.bots, "servers")), "Tous bots confondus"], ["Membres", num(total(d.bots, "members")), "Cumulés par bot"]];
    if (d.tickets) items.push(["Demandes à traiter", num(open), num(counts.en_cours || 0) + " en cours"]);
    var cols = h("div", { class: "adm-cols" }, botList(d.bots));
    if (d.logs) {
      var l = card("Dernières actions");
      d.logs.forEach(function (x) {
        l.append(h("div", { class: "adm-event" }, h("strong", { text: x.action }),
          h("small", { text: (x.actor_name || "Inconnu") + ", " + new Date(x.at * 1000).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) })));
      });
      if (!d.logs.length) l.append(h("p", { class: "staff-empty", text: "Aucune action pour le moment." }));
      cols.append(l);
    }
    return [kpis(items), cols];
  }

  function trend(days, key) {
    var sum = function (list) { return list.reduce(function (a, x) { return a + x[key]; }, 0); };
    var now = sum(days.slice(7)), before = sum(days.slice(0, 7));
    var diff = before ? Math.round((now - before) / before * 100) : null;
    return [now, diff == null ? "Pas de comparaison possible" : (diff > 0 ? "+" : "") + diff + " % par rapport aux 7 jours précédents"];
  }

  var metric = "commands";
  function chartCard(days) {
    var c = card("Activité sur 14 jours"), tabs = h("div", { class: "adm-seg", role: "group", "aria-label": "Donnée affichée" }), body = h("div", {});
    var names = { commands: "Commandes", tracks: "Titres joués", messages: "Messages", joins: "Arrivées", voice: "Heures en vocal" };
    function label(x) { return new Date(x.day + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }); }
    function draw() {
      var peak = Math.max.apply(null, days.map(function (x) { return x[metric]; }));
      var step = Math.pow(10, Math.floor(Math.log10(peak || 1))), top = Math.max(4, Math.ceil(peak / step) * step);
      var readout = h("p", { class: "adm-readout", "aria-live": "polite", text: "Survole ou touche une barre pour voir le détail." });
      var plot = h("div", { class: "adm-plot" });
      days.forEach(function (x) {
        var text = label(x) + " : " + num(x[metric]) + " " + names[metric].toLowerCase();
        var bar = h("i", {}); bar.style.height = (x[metric] / top * 100) + "%";
        function read() { readout.textContent = text; }
        plot.append(h("button", { type: "button", "aria-label": text, onmouseenter: read, onfocus: read, onclick: read }, bar));
      });
      body.replaceChildren(readout,
        h("div", { class: "adm-graph" }, h("div", { class: "adm-axis" }, h("span", { text: num(top) }), h("span", { text: num(top / 2) }), h("span", { text: "0" })), plot),
        h("div", { class: "adm-dates" }, h("span", { text: label(days[0]) }), h("span", { text: label(days[7]) }), h("span", { text: label(days[13]) })));
      [].forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.value === metric)); });
    }
    Object.keys(names).forEach(function (k) { tabs.append(h("button", { type: "button", value: k, text: names[k], onclick: function () { metric = k; draw(); } })); });
    c.append(tabs, body); draw();
    return c;
  }

  function sumOf(days, key) { return Math.round(days.reduce(function (a, x) { return a + x[key]; }, 0) * 10) / 10; }
  function spark(week, key) {
    var max = Math.max.apply(null, week.map(function (x) { return x[key]; }).concat(1));
    var box = h("div", { class: "adm-spark", "aria-hidden": "true" });
    week.forEach(function (x) { var i = h("i", {}); i.style.height = Math.max(6, x[key] / max * 100) + "%"; box.append(i); });
    return box;
  }
  function community(days) {
    var week = days.slice(7), joins = sumOf(week, "joins"), leaves = sumOf(week, "leaves"), net = joins - leaves;
    var c = card("Communauté sur 7 jours"), box = h("div", { class: "adm-grid2" });
    [["Messages", "messages"], ["Heures en vocal", "voice"]].forEach(function (m) {
      box.append(h("div", { class: "adm-stat" }, h("span", { text: m[0] }), h("strong", { text: num(sumOf(week, m[1])) }), spark(week, m[1])));
    });
    var part = h("i", {}); part.style.width = (joins + leaves ? joins / (joins + leaves) * 100 : 0) + "%";
    box.append(h("div", { class: "adm-stat wide" },
      h("div", { class: "adm-line" }, h("span", { text: "Solde de membres" }), h("strong", { text: (net > 0 ? "+" : "") + num(net) })),
      h("div", { class: "adm-split" + (joins + leaves ? "" : " empty"), "aria-hidden": "true" }, part),
      h("div", { class: "adm-line" }, h("small", { text: num(joins) + " arrivées" }), h("small", { text: num(leaves) + " départs" }))));
    c.append(box);
    return c;
  }
  function records(days) {
    var c = card("Records sur 14 jours"), box = h("div", { class: "adm-grid2" });
    [["commands", "Commandes"], ["tracks", "Titres joués"], ["messages", "Messages"], ["voice", "Heures en vocal"]].forEach(function (m) {
      var best = days.reduce(function (a, x) { return x[m[0]] > a[m[0]] ? x : a; });
      var date = new Date(best.day + "T12:00:00Z").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
      box.append(h("div", { class: "adm-stat" }, h("span", { text: m[1] }), h("strong", { text: num(best[m[0]]) }),
        h("small", { text: best[m[0]] ? "Record le " + date : "Aucune activité" }),
        h("small", { class: "adm-avg", text: "Moyenne : " + num(Math.round(sumOf(days, m[0]) / days.length * 10) / 10) + " par jour" })));
    });
    c.append(box);
    return c;
  }

  function statistics(d) {
    var items = [["Serveurs", num(total(d.bots, "servers")), "Tous bots confondus"]];
    if (d.days) {
      var a = trend(d.days, "commands"), b = trend(d.days, "tracks");
      items.push(["Commandes, 7 jours", num(a[0]), a[1]], ["Titres joués, 7 jours", num(b[0]), b[1]]);
    }
    var activity = d.days ? chartCard(d.days) : card("Activité");
    if (!d.days) activity.append(h("p", { class: "staff-empty", text: "Statistiques indisponibles. Réessaie dans quelques minutes." }));
    return d.days ? [kpis(items), activity, h("div", { class: "adm-cols even" }, community(d.days), records(d.days))] : [kpis(items), activity];
  }

  function ticketForm(t, reload) {
    var title = h("input", { type: "text", maxlength: 120, required: "", value: t.title || "" });
    var guild = h("input", { type: "text", inputmode: "numeric", value: t.guild_id || "" });
    var status = h("select", {});
    Object.keys(STATUS).forEach(function (k) { status.append(h("option", { value: k, text: STATUS[k] })); });
    status.value = t.status || "ouvert";
    var note = h("textarea", { rows: 3, maxlength: 2000 }); note.value = t.note || "";
    var take = h("input", { type: "checkbox" });
    var msg = h("p", { class: "adm-access-status", role: "status" });
    function send(body) {
      msg.textContent = "Enregistrement…";
      api("/api/admin", body).then(reload, function (e) { msg.textContent = e.message; });
    }
    function field(label, el, wide) { return h("label", { class: wide ? "wide" : "" }, label, el); }
    return h("form", { onsubmit: function (ev) {
      ev.preventDefault();
      send({ action: "ticket_save", id: t.id, title: title.value, guild_id: guild.value, status: status.value, note: note.value, assignee: t.assignee, take: take.checked });
    } },
      h("div", { class: "adm-form" }, field("Sujet", title, true), field("ID du serveur (facultatif)", guild), field("Statut", status), field("Notes internes", note, true),
        h("label", { class: "wide" }, h("span", {}, take, " Me l’attribuer"))),
      h("div", { class: "staff-actions" }, h("button", { class: "btn btn-primary btn-sm", type: "submit", text: t.id ? "Enregistrer" : "Créer la demande" }),
        t.id ? h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Supprimer", onclick: function () {
          if (confirm("Supprimer cette demande ?")) send({ action: "ticket_delete", id: t.id });
        } }) : null), msg);
  }

  function followUp(d, reload) {
    var add = card("Nouvelle demande"); add.append(ticketForm({}, reload));
    var list = card("Demandes");
    d.tickets.forEach(function (t) {
      list.append(h("details", { class: "adm-ticket" },
        h("summary", {}, h("strong", { text: t.title }), h("span", { class: "staff-tag", text: STATUS[t.status] }), h("small", { text: t.assignee || "Non attribuée" })),
        ticketForm(t, reload)));
    });
    if (!d.tickets.length) list.append(h("p", { class: "staff-empty", text: "Aucune demande pour le moment." }));
    return [add, list];
  }

  var kind = "all";
  function fileUrl(r) { return r.url || "/api/admin?view=resource_file&id=" + r.id; }
  function typeOf(r) { return r.url ? "link" : /^image\/(png|jpeg|gif|webp)$/.test(r.mime) ? "image" : "file"; }
  function weight(n) { return n < 1048576 ? Math.max(1, Math.round(n / 1024)) + " Ko" : num(Math.round(n / 104857.6) / 10) + " Mo"; }

  function resources(d, reload) {
    var file = h("input", { type: "file" }), url = h("input", { type: "url", placeholder: "https://…" });
    var name = h("input", { type: "text", maxlength: 120, placeholder: "Nom affiché" });
    var msg = h("p", { class: "adm-access-status", role: "status" });
    var submit = h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Ajouter" });
    function fail(text) { msg.textContent = text; submit.disabled = false; }
    function send(body) {
      submit.disabled = true; msg.textContent = "Envoi en cours…";
      api("/api/admin", body).then(reload, function (e) { fail(e.message); });
    }
    file.addEventListener("change", function () { if (file.files[0] && !name.value) name.value = file.files[0].name; });
    var form = h("form", { onsubmit: function (ev) {
      ev.preventDefault();
      var f = file.files[0], link = url.value.trim();
      if (!f === !link) return fail("Choisis un fichier ou saisis un lien, pas les deux.");
      if (link) return send({ action: "resource_add", name: name.value || link, url: link });
      if (f.size > 3 * 1024 * 1024) return fail("Fichier trop lourd : 3 Mo maximum.");
      var reader = new FileReader();
      reader.onerror = function () { fail("Lecture du fichier impossible."); };
      reader.onload = function () { var ext = f.name.indexOf(".") >= 0 ? f.name.slice(f.name.lastIndexOf(".")) : "", label = name.value.trim() || f.name;
        if (ext && label.slice(-ext.length).toLowerCase() !== ext.toLowerCase()) label = label.slice(0, 120 - ext.length) + ext;
        send({ action: "resource_add", name: label, mime: f.type, data: reader.result.split(",")[1] }); };
      reader.readAsDataURL(f);
    } },
      h("div", { class: "adm-form" }, h("label", {}, "Fichier ou image (3 Mo max)", file), h("label", {}, "Ou un lien", url), h("label", { class: "wide" }, "Nom", name)),
      h("div", { class: "staff-actions" }, submit), msg);
    var add = card("Ajouter une ressource"); add.append(form);

    var list = card("Bibliothèque"), tabs = h("div", { class: "adm-seg", role: "group", "aria-label": "Type de ressource" });
    var search = h("input", { type: "search", class: "staff-search", placeholder: "Rechercher…", "aria-label": "Rechercher une ressource" });
    var grid = h("div", { class: "adm-library" });
    var kinds = { all: "Tout", image: "Images", file: "Fichiers", link: "Liens" };
    function draw() {
      var q = search.value.trim().toLocaleLowerCase("fr");
      var shown = d.resources.filter(function (r) { return (kind === "all" || typeOf(r) === kind) && r.name.toLocaleLowerCase("fr").indexOf(q) >= 0; });
      grid.replaceChildren.apply(grid, shown.map(function (r) {
        var type = typeOf(r), ext = type === "link" ? "Lien" : (r.name.indexOf(".") >= 0 ? r.name.split(".").pop().slice(0, 5).toUpperCase() : "Fichier");
        return h("article", { class: "adm-resource" },
          h("div", { class: "adm-thumb" }, type === "image" ? h("img", { src: fileUrl(r), alt: "", loading: "lazy" }) : h("span", { text: ext })),
          h("strong", { text: r.name }),
          h("small", { text: (r.url ? "Lien" : weight(r.size)) + ", ajouté par " + (r.added_by || "Inconnu") }),
          h("div", { class: "staff-actions" },
            h("a", { class: "btn btn-ghost btn-sm", href: fileUrl(r), target: r.url ? "_blank" : null, rel: r.url ? "noopener noreferrer" : null, download: r.url ? null : r.name, text: r.url ? "Ouvrir" : "Télécharger" }),
            h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Supprimer", onclick: function () {
              if (confirm("Supprimer « " + r.name + " » ?")) api("/api/admin", { action: "resource_delete", id: r.id }).then(reload, function (e) { msg.textContent = e.message; });
            } })));
      }));
      if (!shown.length) grid.append(h("p", { class: "staff-empty", text: d.resources.length ? "Aucune ressource ne correspond." : "Ajoute ta première ressource avec le formulaire." }));
      [].forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.value === kind)); });
    }
    Object.keys(kinds).forEach(function (k) { tabs.append(h("button", { type: "button", value: k, text: kinds[k], onclick: function () { kind = k; draw(); } })); });
    search.addEventListener("input", draw);
    list.append(tabs, search, grid); draw();
    return [add, list];
  }

  var VIEWS = { ressources: ["resources", resources], "vue-ensemble": ["overview", overview], statistiques: ["statistics", statistics], suivi: ["tickets", followUp] };
  var seq = {};
  window.OzonePanel = {
    show: function (tab, panel) {
      var view = VIEWS[tab];
      if (!view) return;
      var n = seq[tab] = (seq[tab] || 0) + 1;
      if (!panel.firstChild) panel.replaceChildren(h("p", { class: "hint", text: "Chargement…" }));
      api("/api/admin?view=" + view[0]).then(function (d) {
        if (n !== seq[tab]) return;
        panel.replaceChildren.apply(panel, view[1](d, function () { window.OzonePanel.show(tab, panel); }));
      }, function (e) { if (n === seq[tab]) panel.replaceChildren(h("p", { class: "staff-empty", text: e.message })); });
    }
  };
})();
