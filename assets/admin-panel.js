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
  function botTiles(bots) {
    var box = h("div", { class: "adm-tiles" });
    bots.forEach(function (b) { box.append(tile(b.name, num(b.servers), "serveurs · " + num(b.members) + " membres")); });
    return box;
  }

  function overview(d) {
    var nodes = [card("Vue d’ensemble")];
    nodes[0].append(botTiles(d.bots));
    if (d.tickets) {
      var c = card("Suivi du support"), box = h("div", { class: "adm-tiles" });
      Object.keys(STATUS).forEach(function (k) {
        var row = d.tickets.filter(function (t) { return t.status === k; })[0];
        box.append(tile(STATUS[k], num(row ? row.n : 0)));
      });
      c.append(box); nodes.push(c);
    }
    if (d.logs) {
      var l = card("Dernières actions");
      d.logs.forEach(function (x) { l.append(h("div", { class: "adm-row" }, h("div", { class: "grow" }, h("strong", { text: x.action }), h("small", { text: (x.actor_name || "Inconnu") + " · " + new Date(x.at * 1000).toLocaleString("fr-FR") })))); });
      if (!d.logs.length) l.append(h("p", { class: "staff-empty", text: "Aucune action pour le moment." }));
      nodes.push(l);
    }
    return nodes;
  }

  function statistics(d) {
    var servers = card("Serveurs par bot");
    servers.append(botTiles(d.bots));
    var nodes = [servers];
    [["commands", "Commandes"], ["tracks", "Titres joués"]].forEach(function (m) {
      var c = card(m[1] + " sur 14 jours");
      if (!d.days) c.append(h("p", { class: "staff-empty", text: "Statistiques indisponibles pour le moment." }));
      else {
        var max = Math.max.apply(null, d.days.map(function (x) { return x[m[0]]; }).concat(1));
        var chart = h("div", { class: "adm-chart" });
        d.days.forEach(function (x) {
          var label = x.day.slice(8) + "/" + x.day.slice(5, 7);
          var bar = h("i", {}); bar.style.height = (x[m[0]] / max * 100) + "%";
          chart.append(h("div", { title: label + " : " + num(x[m[0]]) }, h("span", {}, bar), h("small", { text: x.day.slice(8) })));
        });
        c.append(h("p", { class: "hint", text: "Total : " + num(d.days.reduce(function (a, x) { return a + x[m[0]]; }, 0)) + " · maximum par jour : " + num(max === 1 && !d.days.some(function (x) { return x[m[0]]; }) ? 0 : max) }), chart);
      }
      nodes.push(c);
    });
    return nodes;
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

  var VIEWS = { apercu: ["overview", overview], statistiques: ["statistics", statistics], suivi: ["tickets", followUp] };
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
