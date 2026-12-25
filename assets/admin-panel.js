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

  var team = [], me = "";
  function ticketForm(t, reload) {
    var title = h("input", { type: "text", maxlength: 120, required: "", value: t.title || "" });
    var guild = h("input", { type: "text", inputmode: "numeric", value: t.guild_id || "" });
    var status = h("select", {});
    Object.keys(STATUS).forEach(function (k) { status.append(h("option", { value: k, text: STATUS[k] })); });
    status.value = t.status || "ouvert";
    var note = h("textarea", { rows: 3, maxlength: 2000 }); note.value = t.note || "";
    var who = h("select", {});
    function choice(value, text) { who.append(h("option", { value: value, text: text })); }
    var listed = team.some(function (m) { return m.id === t.assignee_id; });
    choice("", "Non attribuée");
    if (t.assignee && !listed) choice("keep", t.assignee);
    team.forEach(function (m) { choice(m.id, m.name + (m.id === me ? " (moi)" : "")); });
    who.value = listed ? t.assignee_id : t.assignee ? "keep" : "";
    var msg = h("p", { class: "adm-access-status", role: "status" });
    function send(body) {
      var done = body.action === "ticket_delete" ? "Demande supprimée" : body.id ? "Demande enregistrée" : "Demande créée";
      api("/api/admin", body).then(function (r) {
        window.OzoneUI.toast(done + (r.alert === "sent" ? " · alerte envoyée" : r.alert === "none" ? " · sans alerte e-mail" : ""));
        if (r.alert === "failed") window.OzoneUI.toast("L’alerte e-mail n’a pas pu être envoyée.", true);
        reload();
      }, function (e) { msg.textContent = e.message; });
    }
    function field(label, el, wide) { return h("label", { class: wide ? "wide" : "" }, label, el); }
    return h("form", { onsubmit: function (ev) {
      ev.preventDefault();
      send({ action: "ticket_save", id: t.id, title: title.value, guild_id: guild.value, status: status.value, note: note.value, assignee_id: who.value });
    } },
      h("div", { class: "adm-form" }, field("Sujet", title, true), field("ID du serveur (facultatif)", guild), field("Statut", status), field("Notes internes", note, true),
        field("Attribuer à", who, true)),
      h("div", { class: "staff-actions" }, h("button", { class: "btn btn-primary btn-sm", type: "submit", text: t.id ? "Enregistrer" : "Créer la demande" }),
        t.id ? h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Supprimer", onclick: function () {
          if (confirm("Supprimer cette demande ?")) send({ action: "ticket_delete", id: t.id });
        } }) : null), msg);
  }

  function followUp(d, reload) {
    team = d.team || []; me = d.me || "";
    if (!d.canEdit) {
      var read = card("Demandes");
      d.tickets.forEach(function (t) {
        read.append(h("details", { class: "adm-ticket" },
          h("summary", {}, h("strong", { text: t.title }), h("span", { class: "staff-tag", text: STATUS[t.status] }), h("small", { text: t.assignee || "Non attribuée" })),
          h("p", { class: "hint", text: (t.guild_id ? "Serveur " + t.guild_id + ". " : "") + (t.note || "Aucune note.") })));
      });
      if (!d.tickets.length) read.append(h("p", { class: "staff-empty", text: "Aucune demande pour le moment." }));
      return [read];
    }
    var modal;
    function close() { modal.close(); }
    modal = h("dialog", { class: "res-modal", "aria-labelledby": "ticketModalTitle", onclick: function (e) { if (e.target === modal) close(); } },
      h("div", { class: "res-modal-head" }, h("h3", { id: "ticketModalTitle", text: "Nouvelle demande" }), h("button", { class: "res-btn icon", type: "button", "aria-label": "Fermer", text: "✕", onclick: close })),
      ticketForm({}, function () { close(); reload(); }));
    modal.addEventListener("close", function () { var f = modal.querySelector("form"); f.reset(); f.querySelector("[role=status]").textContent = ""; });
    var list = card("Demandes");
    var head = h("div", { class: "adm-card-head" }, list.firstChild,
      h("button", { class: "btn btn-primary btn-sm", type: "button", "aria-haspopup": "dialog", text: "Nouvelle demande", onclick: function () { modal.showModal(); } }));
    list.append(head);
    d.tickets.forEach(function (t) {
      list.append(h("details", { class: "adm-ticket" },
        h("summary", {}, h("strong", { text: t.title }), h("span", { class: "staff-tag", text: STATUS[t.status] }), h("small", { text: t.assignee || "Non attribuée" })),
        ticketForm(t, reload)));
    });
    if (!d.tickets.length) list.append(h("p", { class: "staff-empty", text: "Aucune demande pour le moment." }));
    return [list, modal];
  }

  var view = "library", category = "";
  var CATEGORIES = ["Visuels", "Documents", "Charte graphique", "Liens", "Autre"];
  function fileUrl(r) { return r.url || "/api/admin?view=resource_file&id=" + r.id; }
  function typeOf(r) { return r.url ? "lien" : /^image\//.test(r.mime) ? "image" : "document"; }
  function weight(r) { return r.url ? "—" : num(Math.round(r.size / 104857.6) / 10 || 0.1) + " Mo"; }
  function options(select, list) { list.forEach(function (o) { select.append(h("option", { value: o[0], text: o[1] })); }); return select; }
  function same() { return CATEGORIES.map(function (c) { return [c, c]; }); }
  function field(label, el, cls) { return h("label", { class: "res-field " + (cls || "") }, h("span", { text: label }), el); }

  var mailEditors = {}, mailKind = "reply", charter = null;
  // Les deux mails personnalisables ; chaque éditeur est chargé une seule fois.
  function charterView() {
    if (!charter) {
      var slot = h("div", {}), pick = h("div", { class: "adm-seg", role: "group", "aria-label": "Mail à modifier" });
      var show = function (kind) {
        mailKind = kind;
        [].forEach.call(pick.children, function (b) { b.setAttribute("aria-pressed", String(b.value === kind)); });
        slot.replaceChildren(mailEditors[kind] || (mailEditors[kind] = templateEditor(kind)));
      };
      [["reply", "Réponse aux mails"], ["assign", "Attribution d’un suivi"]].forEach(function (o) {
        pick.append(h("button", { type: "button", value: o[0], text: o[1], onclick: function () { show(o[0]); } }));
      });
      charter = { node: h("div", {}, pick, slot), show: show };
    }
    charter.show(mailKind);
    return charter.node;
  }
  function templateEditor(kind) {
    var assign = kind === "assign";
    var root = h("section", { class: "dash-card adm-mailtpl" }, window.OzoneUI.skeleton());
    api("/api/admin?view=mail_template&kind=" + kind).then(function (d) {
      var design = JSON.parse(JSON.stringify(d.design)), saved = JSON.stringify(design), source = d.source;
      var inputs = {}, last = null, timer, seq = 0, busy = false;
      var frame = h("iframe", { class: "adm-mailframe", sandbox: "", title: "Aperçu du mail de réponse" });
      var status = h("p", { class: "adm-access-status", role: "status" });
      var subject = h("p", { class: "adm-subject" });
      function showSubject(text) { subject.textContent = "Objet : " + text; }
      var code = h("textarea", { class: "adm-code", spellcheck: "false", maxlength: 50000, "aria-label": "Code HTML du mail" });
      var content = !assign ? null : h("div", {});

      function lock(el) { if (!d.canEdit) el.disabled = true; return el; }
      function field(key, label, tag, attrs, wide) {
        var el = lock(inputs[key] = h(tag, attrs));
        if (tag === "input" && attrs.type !== "color") el.addEventListener("focus", function () { last = el; });
        if (tag === "textarea") el.addEventListener("focus", function () { last = el; });
        el.addEventListener("input", function () { design.simple[key] = el.value; changed(); });
        return h("label", { class: wide ? "wide" : "" }, label, el);
      }
      function select(key, label, options) {
        var el = field(key, label, "select", {});
        options.forEach(function (o) { inputs[key].append(h("option", { value: o[0], text: o[1] })); });
        return el;
      }
      function check(key, label) {
        var el = lock(inputs[key] = h("input", { type: "checkbox" }));
        el.addEventListener("change", function () { design.simple[key] = el.checked; changed(); });
        return h("label", { class: "adm-check" }, el, label);
      }
      function group(title, open) {
        var box = h("details", { class: "adm-mailgroup" }, h("summary", { text: title }), h("div", { class: "adm-form" }));
        box.open = !!open;
        [].slice.call(arguments, 2).forEach(function (x) { box.lastChild.append(x); });
        return box;
      }
      if (assign) content.append(group("Contenu", true,
        field("subject", "Objet du mail", "input", { type: "text", maxlength: 150 }, true),
        field("body", "Message", "textarea", { rows: 3, maxlength: 1000 }, true),
        check("showRecap", "Afficher le récapitulatif (demande, statut, auteur, note)")));
      var simple = h("div", {},
        group("En-tête", true,
          field("title", "Titre", "input", { type: "text", maxlength: 80 }),
          select("align", "Position", [["left", "À gauche"], ["center", "Au centre"]]),
          field("logo", "Logo (lien https, vide = logo du site)", "input", { type: "url", maxlength: 500, placeholder: "https://…" }, true),
          check("showLogo", "Afficher le logo")),
        group("Couleurs et taille", false,
          field("headerColor", "En-tête", "input", { type: "color" }),
          field("accent", "Accent et bouton", "input", { type: "color" }),
          field("background", "Fond du mail", "input", { type: "color" }),
          select("width", "Largeur", [["480", "Étroit"], ["560", "Normal"], ["640", "Large"]])),
        group("Texte automatique", true,
          field("greeting", assign ? "Salutation, avant le message" : "Salutation, avant ta réponse", "input", { type: "text", maxlength: 300, placeholder: "Bonjour {{prenom}}," }, true),
          field("signature", assign ? "Signature, après le message" : "Signature, après ta réponse", "textarea", { rows: 3, maxlength: 600, placeholder: "Bonne journée,\nL’équipe Ozone Groupe" }, true)),
        group("Bouton", false,
          field("buttonText", "Texte du bouton", "input", { type: "text", maxlength: 60, placeholder: "Rejoindre le support" }),
          field("buttonUrl", "Lien du bouton", "input", { type: "url", maxlength: 500, placeholder: "https://…" })),
        group("Pied de page", false,
          field("footer", "Texte", "textarea", { rows: 2, maxlength: 300 }, true),
          check("showSite", "Afficher le lien du site")));

      var restart = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Repartir du design simple", onclick: function () {
        if (code.value && !confirm("Remplacer ton HTML par celui du design simple ?")) return;
        code.value = design.html = source; changed();
      } });
      restart.hidden = !d.canEdit;
      var advanced = h("div", {}, code, restart);
      code.readOnly = !d.canEdit;
      code.addEventListener("focus", function () { last = code; });
      code.addEventListener("input", function () { design.html = code.value; changed(); });

      var variables = h("div", { class: "adm-vars" }, h("span", { class: "hint", text: "Insérer :" }));
      (assign
        ? [["{{prenom}}", "Pseudo du staff"], ["{{sujet}}", "Titre de la demande"], ["{{statut}}", "Statut"], ["{{note}}", "Note"], ["{{auteur}}", "Attribuée par"], ["{{date}}", "Date"], ["{{site}}", "Adresse du site"], ["{{message}}", "Message et récapitulatif"]]
        : [["{{prenom}}", "Prénom"], ["{{sujet}}", "Sujet"], ["{{date}}", "Date"], ["{{site}}", "Adresse du site"], ["{{message}}", "Ta réponse"]]).forEach(function (v) {
        var chip = h("button", { type: "button", class: "adm-preview-toggle", text: v[1], title: v[0], onclick: function () {
          // {{message}} n'a de sens que dans le HTML.
          var el = design.mode === "html" ? code : last;
          if (!el || el === code && design.mode !== "html" || v[0] === "{{message}}" && el !== code) {
            status.textContent = v[0] === "{{message}}" ? (assign ? "Le message" : "Ta réponse") + " se place automatiquement en mode simple." : "Clique d’abord dans un champ de texte.";
            return;
          }
          el.setRangeText(v[0], el.selectionStart == null ? el.value.length : el.selectionStart, el.selectionEnd == null ? el.value.length : el.selectionEnd, "end");
          el.focus(); el.dispatchEvent(new Event("input", { bubbles: true }));
        } });
        variables.append(chip);
      });
      variables.hidden = !d.canEdit;

      function toggle(options, pick) {
        var box = h("div", { class: "adm-seg", role: "group" });
        options.forEach(function (o) {
          box.append(h("button", { type: "button", value: o[0], text: o[1], onclick: function () { pick(o[0]); } }));
        });
        box.press = function (value) { [].forEach.call(box.children, function (b) { b.setAttribute("aria-pressed", String(b.value === value)); }); };
        return box;
      }
      var modes = toggle([["simple", "Simple"], ["html", "HTML"]], function (mode) {
        if (mode === design.mode) return;
        design.mode = mode; last = null;
        if (mode === "html" && !design.html) code.value = design.html = source;
        show(); changed();
      });
      var screens = toggle([["100%", "Ordinateur"], ["375px", "Mobile"]], function (width) { frame.style.width = width; screens.press(width); });

      var save = h("button", { class: "btn btn-primary btn-sm", type: "button", text: "Enregistrer", onclick: function () { send(design); } });
      var test = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "M’envoyer un test", title: d.testTo, onclick: function () {
        busy = true; buttons(); status.textContent = "Envoi du test…";
        api("/api/admin", { action: "mail_test", kind: kind, design: design }).then(function (r) { done("Test envoyé à " + r.to + "."); }, function (e) { done(e.message, true); });
      } });
      var undo = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Annuler les changements", onclick: function () {
        design = JSON.parse(saved); fill(); refresh(); status.textContent = "";
      } });
      var reset = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Modèle d’origine", onclick: function () {
        if (confirm("Revenir au mail d’origine ? Tes réglages seront effacés.")) send(null);
      } });

      function buttons() {
        save.disabled = undo.disabled = busy || JSON.stringify(design) === saved;
        test.disabled = reset.disabled = busy;
      }
      function done(text, err) { busy = false; buttons(); status.textContent = ""; window.OzoneUI.toast(text, err); }
      function send(value) {
        busy = true; buttons(); status.textContent = "Enregistrement…";
        api("/api/admin", { action: "mail_template_save", kind: kind, design: value }).then(function () {
          if (value === null) { design = JSON.parse(JSON.stringify(d.defaults)); fill(); }
          saved = JSON.stringify(design); refresh();
          done(assign ? "Enregistré. Les prochaines attributions utiliseront ce mail." : "Enregistré. Les prochaines réponses utiliseront ce mail.");
        }, function (e) { done(e.message, true); });
      }
      // L'aperçu est construit par le serveur : il est identique au mail envoyé.
      function refresh() {
        buttons(); clearTimeout(timer);
        if (!d.canEdit) return;
        var n = ++seq;
        timer = setTimeout(function () {
          api("/api/admin", { action: "mail_preview", kind: kind, design: design }).then(function (r) {
            if (n !== seq) return;
            frame.srcdoc = r.html; source = r.source; showSubject(r.subject);
          }, function (e) { if (n === seq) status.textContent = e.message; });
        }, 300);
      }
      function changed() { status.textContent = JSON.stringify(design) === saved ? "" : "Changements non enregistrés."; refresh(); }
      function show() { variables.lastChild.hidden = design.mode !== "html"; simple.hidden = design.mode !== "simple"; advanced.hidden = design.mode !== "html"; modes.press(design.mode); }
      function fill() {
        Object.keys(inputs).forEach(function (k) {
          if (inputs[k].type === "checkbox") inputs[k].checked = design.simple[k]; else inputs[k].value = design.simple[k];
        });
        code.value = design.html; show();
      }
      [].forEach.call(modes.children, function (b) { lock(b); });
      root.replaceChildren(
        h("h2", { text: assign ? "Mail d’attribution" : "Mail de réponse" }),
        h("p", { class: "hint", text: assign ? "Envoyé à un membre de l’équipe quand une demande de Suivi lui est attribuée." : "La présentation des réponses envoyées depuis la page Mails." }),
        h("div", { class: "adm-mailtpl-grid" },
          h("div", { class: "adm-mailcol" }, modes, variables, content, simple, advanced),
          h("div", { class: "adm-mailcol" }, screens, assign ? subject : null, frame)),
        d.canEdit ? h("div", { class: "staff-actions adm-mail-actions" }, save, test, undo, reset)
          : h("p", { class: "hint", text: "Lecture seule : il faut « Modifier » sur " + (assign ? "Suivi" : "Mails") + " pour changer ce mail." }),
        status);
      fill(); buttons(); screens.press("100%");
      frame.srcdoc = d.preview; showSubject(d.subject);
    }, function (e) {
      delete mailEditors[kind];
      root.replaceChildren(h("p", { class: "staff-empty", text: e.message }));
    });
    return root;
  }

  function resources(d, reload) {
    var msg = h("p", { class: "adm-access-status", role: "status" });
    function post(body) {
      return api("/api/admin", body).then(function () { window.OzoneUI.toast(body.action === "resource_delete" ? "Ressource supprimée" : "Statut mis à jour"); reload(); }, function (e) { window.OzoneUI.toast(e.message, true); });
    }

    var file = h("input", { type: "file", class: "res-file", "aria-label": "Fichier (3 Mo max)" }), url = h("input", { type: "url", placeholder: "https://…" });
    var name = h("input", { type: "text", maxlength: 120, placeholder: "Titre de la ressource" });
    var desc = h("input", { type: "text", maxlength: 200, placeholder: "Description ou tags" });
    var cat = options(h("select", {}), same()), status = options(h("select", {}), [["publie", "Publié"], ["brouillon", "Brouillon"]]);
    var picked = h("strong", { text: "Glisse un fichier ici" });
    var drop = h("label", { class: "res-drop" }, file, picked, h("small", { text: "3 Mo maximum" }), h("span", { class: "res-btn", "aria-hidden": "true", text: "Parcourir" }));
    function chosen() {
      var f = file.files[0];
      picked.textContent = f ? f.name : "Glisse un fichier ici";
      if (f && !name.value) name.value = f.name;
    }
    file.addEventListener("change", chosen);
    ["dragenter", "dragover"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (t) { drop.addEventListener(t, function (e) { e.preventDefault(); drop.classList.remove("over"); }); });
    drop.addEventListener("drop", function (e) { if (e.dataTransfer.files.length) { file.files = e.dataTransfer.files; chosen(); } });
    var formMsg = h("p", { class: "adm-access-status wide", role: "status" });
    var submit = h("button", { class: "res-btn primary", type: "submit", text: "Enregistrer" });
    var modal;
    function close() { modal.close(); }
    function save(body) {
      submit.disabled = true; formMsg.textContent = "Envoi en cours…";
      api("/api/admin", body).then(function () { close(); window.OzoneUI.toast("Ressource ajoutée"); reload(); }, function (e) { submit.disabled = false; formMsg.textContent = e.message; });
    }
    var form = h("form", { class: "res-form", onsubmit: function (ev) {
      ev.preventDefault();
      var f = file.files[0], link = url.value.trim();
      if (!f === !link) { formMsg.textContent = "Choisis un fichier ou saisis un lien, pas les deux."; return; }
      var body = { action: "resource_add", name: name.value.trim() || (f ? f.name : link), description: desc.value, category: cat.value, status: status.value };
      if (link) { body.url = link; return save(body); }
      if (f.size > 3 * 1024 * 1024) { formMsg.textContent = "Fichier trop lourd : 3 Mo maximum."; return; }
      var reader = new FileReader();
      reader.onerror = function () { formMsg.textContent = "Lecture du fichier impossible."; };
      reader.onload = function () { body.mime = f.type; body.data = reader.result.split(",")[1]; save(body); };
      reader.readAsDataURL(f);
    } },
      drop, field("Ou un lien", url, "wide"), field("Titre", name, "wide"), field("Description", desc, "wide"), field("Catégorie", cat), field("Statut", status),
      formMsg,
      h("div", { class: "res-modal-foot wide" }, h("button", { class: "res-btn ghost", type: "button", text: "Annuler", onclick: close }), submit));
    modal = h("dialog", { class: "res-modal", "aria-label": "Ajouter une ressource", onclick: function (e) { if (e.target === modal) close(); } },
      h("div", { class: "res-modal-head" }, h("h3", { text: "Ajouter une ressource" }), h("button", { class: "res-btn icon", type: "button", "aria-label": "Fermer", text: "✕", onclick: close })),
      form);
    modal.addEventListener("close", function () { form.reset(); chosen(); formMsg.textContent = ""; submit.disabled = false; });
    var addBtn = h("button", { class: "res-btn primary", type: "button", text: "Ajouter", "aria-haspopup": "dialog", onclick: function () { modal.showModal(); } });

    var tabs = h("div", { class: "res-tabs", role: "group", "aria-label": "Sections" });
    var filter = options(h("select", {}), [["", "Toutes"]].concat(same())); filter.value = category;
    var search = h("input", { type: "search", placeholder: "Titre, tag…" });
    var categoryField = field("Catégorie", filter);
    var body = h("tbody", {});
    var editorSlot = h("div", {});
    function extension(r) {
      var ext = { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp", "image/gif": ".gif", "application/pdf": ".pdf", "application/zip": ".zip" }[r.mime] || "";
      return r.name.toLowerCase().slice(-ext.length) === ext ? r.name : r.name + ext;
    }
    function draw() {
      var q = search.value.trim().toLocaleLowerCase("fr"), wanted = category;
      editorSlot.hidden = view !== "charter";
      // Chargé une seule fois : un texte non enregistré survit à l'actualisation.
      filters.hidden = table.hidden = view === "charter";
      if (addBtn) addBtn.hidden = view === "charter";
      if (view === "charter") editorSlot.replaceChildren(charterView());
      var shown = d.resources.filter(function (r) { return (!wanted || r.category === wanted) && (r.name + " " + r.description).toLocaleLowerCase("fr").indexOf(q) >= 0; });
      body.replaceChildren.apply(body, shown.map(function (r) {
        var published = r.status !== "brouillon";
        return h("tr", {},
          h("td", { class: "res-name" }, h("strong", { text: r.name }), r.description ? h("small", { text: r.description }) : null),
          h("td", {}, h("span", { class: "res-pill", text: typeOf(r) })),
          h("td", { text: weight(r) }),
          h("td", {}, h(d.canEdit ? "button" : "span", { class: "res-pill " + (published ? "on" : ""), type: d.canEdit ? "button" : null, title: d.canEdit ? "Changer le statut" : null, text: published ? "Publié" : "Brouillon", onclick: !d.canEdit ? null : function () {
            post({ action: "resource_status", id: r.id, status: published ? "brouillon" : "publie" });
          } })),
          h("td", { text: new Date(r.added_at * 1000).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }).replace(",", "") }),
          h("td", { class: "res-actions" },
            h("a", { class: "res-btn", href: fileUrl(r), target: r.url ? "_blank" : null, rel: r.url ? "noopener noreferrer" : null, download: r.url ? null : extension(r), text: r.url ? "↗ Ouvrir" : "⤓ Télécharger" }),
            !d.canEdit ? null : h("button", { class: "res-btn icon", type: "button", "aria-label": "Supprimer " + r.name, title: "Supprimer", text: "✕", onclick: function () {
              if (confirm("Supprimer « " + r.name + " » ?")) post({ action: "resource_delete", id: r.id });
            } })));
      }));
      if (!shown.length) body.append(h("tr", {}, h("td", { colspan: 6, class: "res-empty", text: "Aucune ressource à afficher." })));
      [].forEach.call(tabs.children, function (b) { b.setAttribute("aria-pressed", String(b.value === view)); });
    }
    [["library", "Bibliothèque"], ["charter", "Charte graphique"]].forEach(function (t) {
      tabs.append(h("button", { type: "button", value: t[0], text: t[1], onclick: function () { view = t[0]; draw(); } }));
    });
    filter.addEventListener("change", function () { category = filter.value; draw(); });
    search.addEventListener("input", draw);
    var head = h("tr", {});
    ["Ressource", "Type", "Taille", "Statut", "Ajouté", ""].forEach(function (t) { head.append(h("th", { scope: "col", text: t })); });
    var filters = h("div", { class: "res-filters" }, categoryField, field("Recherche", search, "grow"), h("button", { class: "res-btn ghost", type: "button", text: "Actualiser", onclick: reload }));
    var table = h("div", { class: "res-table" }, h("table", {}, h("thead", {}, head), body));
    var root = h("div", { class: "res" },
      h("header", { class: "res-head" }, h("div", {}, h("small", { text: "Organisation" }), h("h2", { text: "Ressources" }), h("p", { text: "Visuels, documents et charte graphique Ozone Groupe." })), d.canEdit ? addBtn : null),
      modal, tabs,
      filters,
      msg,
      table,
      editorSlot);
    draw();
    return [root];
  }

  function settings(d, reload) {
    function toggle(checked, label, help) {
      var input = h("input", { type: "checkbox" }); input.checked = checked;
      return { input: input, node: h("label", { class: "adm-pref" }, input, h("span", {}, h("strong", { text: label }), h("small", { text: help }))) };
    }
    var email = h("input", { type: "email", maxlength: 254, value: d.email, placeholder: d.emailLocked ? "À renseigner par un fondateur" : "prenom@exemple.fr" });
    email.readOnly = d.emailLocked;
    var sign = toggle(d.sign, "Signer mes réponses", "Ajoute mon pseudo et mon e-mail pro sous les réponses envoyées depuis Mails. Le destinataire les verra.");
    var alerts = toggle(d.alerts, "Alertes de suivi", "M’envoyer un e-mail quand quelqu’un m’attribue une demande.");
    var signature = h("p", { class: "adm-signature" });
    var warning = h("p", { class: "adm-warning", role: "status" });
    var state = h("p", { class: "adm-access-status", role: "status" });
    var submit = h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Enregistrer" });
    var cancel = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Annuler" });
    var test = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "M’envoyer un exemple" });
    var busy = false;

    function paint() {
      var address = email.value.trim();
      var changed = address !== d.email || sign.input.checked !== d.sign || alerts.input.checked !== d.alerts;
      submit.disabled = cancel.disabled = busy || !changed;
      state.textContent = changed ? "Changements non enregistrés." : "";
      signature.hidden = !(sign.input.checked && address);
      signature.textContent = d.name + "\n" + address;
      warning.textContent = address ? "" : d.emailLocked
        ? "Aucune adresse enregistrée : demande à un fondateur de l’ajouter pour recevoir les alertes."
        : "Ajoute une adresse pour recevoir les alertes et signer tes réponses.";
      warning.hidden = !!address;
      // L'exemple part vers l'adresse enregistrée, pas vers celle en cours de saisie.
      test.disabled = busy || !d.email || address !== d.email;
      test.title = d.email ? "Envoyé à " + d.email : "Enregistre d’abord une adresse";
    }
    [email, sign.input, alerts.input].forEach(function (el) { el.addEventListener("input", paint); el.addEventListener("change", paint); });
    cancel.addEventListener("click", function () { email.value = d.email; sign.input.checked = d.sign; alerts.input.checked = d.alerts; paint(); });
    test.addEventListener("click", function () {
      busy = true; paint();
      api("/api/admin", { action: "prefs_test" }).then(function (r) { busy = false; paint(); window.OzoneUI.toast("Exemple envoyé à " + r.to); },
        function (e) { busy = false; paint(); window.OzoneUI.toast(e.message, true); });
    });

    var account = card("Mon adresse et ma signature");
    account.append(h("div", { class: "adm-form" }, h("label", { class: "wide" }, "Mon e-mail professionnel", email)),
      d.emailLocked && d.email ? h("p", { class: "hint adm-locked", text: "Cette adresse est gérée par les fondateurs." }) : "",
      warning, sign.node, signature);
    var notices = card("Notifications");
    notices.append(alerts.node, h("div", { class: "staff-actions" }, test));
    var form = h("form", { class: "adm-settings", onsubmit: function (ev) {
      ev.preventDefault(); busy = true; paint();
      api("/api/admin", { action: "prefs_save", email: email.value, sign: sign.input.checked, alerts: alerts.input.checked })
        .then(function () { window.OzoneUI.toast("Paramètres enregistrés"); reload(); }, function (e) { busy = false; paint(); window.OzoneUI.toast(e.message, true); });
    } },
      h("div", { class: "adm-cols" }, account, notices),
      h("div", { class: "staff-actions adm-savebar" }, submit, cancel, state));
    paint();
    return [form];
  }

  var VIEWS = { parametres: ["prefs", settings], ressources: ["resources", resources], "vue-ensemble": ["overview", overview], statistiques: ["statistics", statistics], suivi: ["tickets", followUp] };
  var seq = {};
  window.OzonePanel = {
    show: function (tab, panel) {
      var view = VIEWS[tab];
      if (!view) return;
      var n = seq[tab] = (seq[tab] || 0) + 1;
      if (!panel.firstChild) panel.replaceChildren(window.OzoneUI.skeleton());
      api("/api/admin?view=" + view[0]).then(function (d) {
        if (n !== seq[tab]) return;
        panel.classList.toggle("loaded", !!panel.querySelector(":scope > .sk-wrap"));
        panel.replaceChildren.apply(panel, view[1](d, function () { window.OzonePanel.show(tab, panel); }));
      }, function (e) { if (n === seq[tab]) panel.replaceChildren(h("p", { class: "staff-empty", text: e.message })); });
    }
  };
})();
