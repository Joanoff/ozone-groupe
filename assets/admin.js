/* Panel admin : menu latéral avec un onglet par rubrique (assistance, partenariats, équipe, journal). Aucun innerHTML : les noms viennent des utilisateurs. */
(function () {
  "use strict";
  var app = document.getElementById("app"), msg;
  var TYPES = { collaborateur: "Collaborateur", partenaire: "Partenaire", bot: "Bot Collaborateur" };

  function h(tag, attrs) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      var v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "text") e.textContent = v; else if (k === "class") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? "" : v);
    }
    [].slice.call(arguments, 2).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  function api(path, body) {
    var opts = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || "Erreur " + r.status); e.status = r.status; throw e; }
        return j;
      });
    });
  }
  function say(text, err) { msg.textContent = text; msg.className = "staff-msg" + (err ? " err" : ""); if (err) msg.scrollIntoView({ block: "nearest" }); }
  function fail(e) { if (e.status === 401) return location.replace("/login"); say(e.message, true); }
  function when(at) { return new Date(at * 1000).toLocaleString("fr-FR"); }
  function act(body, done) { say("Enregistrement…"); return api("/api/admin", body).then(function () { return load(done); }, fail); }

  function card(title, hint) {
    var c = h("section", { class: "dash-card" }, h("h2", { text: title }), hint ? h("p", { class: "hint", text: hint }) : null);
    [].slice.call(arguments, 2).forEach(function (x) { c.append(x); });
    return c;
  }

  /* ---------- Mise en page : mêmes classes que le dashboard ---------- */
  var PATHS = {
    assistance: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9m5 5 3.9 3.9m0-12.8-3.9 3.9m-5 5-3.9 3.9"/>',
    partenariats: '<path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2 2 0 0 0-2.8 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a5.8 5.8 0 0 1 7.1-.9l.5.3a2 2 0 0 0 1.4.3L21 6"/><path d="m21 5 1 9h-2M3 5 2 14l6.5 6.5a1.4 1.4 0 0 0 2-2M3 6h8"/>',
    equipe: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    journal: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'
  };
  // Icônes fixes du fichier uniquement : aucune donnée utilisateur ne passe par innerHTML.
  function icon(k) {
    var s = h("span", { class: "ic", "aria-hidden": "true" });
    s.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + PATHS[k] + "</svg>";
    return s;
  }

  var TABS = [["Support", [["assistance", "Assistance"]]], ["Site", [["partenariats", "Partenariats"]]], ["Administration", [["equipe", "Équipe"], ["journal", "Journal"]]]];
  var TITLES = {}, buttons = {}, panels = {};
  var mobile = window.matchMedia("(max-width: 960px)");
  var shell, side, burger, title, userSlot, roleTag;

  function setNav(open) {
    open = !!open && mobile.matches;
    shell.classList.toggle("nav-open", open); side.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  }
  function themeButton() {
    var root = document.documentElement;
    function dark() { return root.getAttribute("data-theme") === "dark"; }
    function paint() { b.replaceChildren(icon(dark() ? "sun" : "moon")); b.setAttribute("aria-label", dark() ? "Passer en mode clair" : "Passer en mode sombre"); }
    var b = h("button", { class: "theme-btn", type: "button", onclick: function () {
      var t = dark() ? "light" : "dark";
      if (t === "dark") root.setAttribute("data-theme", "dark"); else root.removeAttribute("data-theme");
      try { localStorage.setItem("ozone-theme", t); } catch (e) { /* stockage bloqué */ }
      paint();
    } });
    paint();
    return b;
  }

  function show() {
    var tab = location.pathname.split("/")[2];
    if (!TITLES[tab]) { tab = "assistance"; history.replaceState(null, "", "/admin/" + tab); }
    Object.keys(TITLES).forEach(function (k) {
      buttons[k].setAttribute("aria-current", k === tab ? "page" : "false");
      panels[k].hidden = k !== tab;
    });
    title.textContent = TITLES[tab];
    setNav(false);
  }

  function build() {
    var nav = h("nav", { class: "dash-nav", "aria-label": "Rubriques" });
    var main = h("div", { class: "dash-main" });
    msg = h("p", { class: "staff-msg", role: "status", text: "Chargement…" });
    main.append(msg);
    TABS.forEach(function (group) {
      var ul = h("ul", {});
      group[1].forEach(function (t) {
        TITLES[t[0]] = t[1];
        buttons[t[0]] = h("button", { class: "dash-navbtn", type: "button", title: t[1], onclick: function () {
          if (location.pathname !== "/admin/" + t[0]) history.pushState(null, "", "/admin/" + t[0]);
          show();
        } }, icon(t[0]), h("span", { class: "lbl", text: t[1] }));
        ul.append(h("li", {}, buttons[t[0]]));
        panels[t[0]] = h("div", { class: "staff-panel" });
        main.append(panels[t[0]]);
      });
      nav.append(h("div", { class: "dash-group" }, h("div", { class: "dash-ghead" }, h("span", { text: group[0] })), ul));
    });
    function action(key, label, fn) { return h("button", { class: "dash-navbtn", type: "button", title: label, onclick: fn }, icon(key), h("span", { class: "lbl", text: label })); }
    function collapse() {
      var c = shell.classList.toggle("collapsed");
      try { localStorage.setItem("ozone_side", c ? "1" : "0"); } catch (e) { /* ignoré */ }
    }
    roleTag = h("span", { class: "staff-tag role", text: "Équipe" });
    side = h("aside", { class: "dash-side", id: "staffSide" },
      h("div", { class: "dash-brandrow" },
        h("a", { class: "dash-brand", href: "/", "aria-label": "Ozone Groupe" },
          h("span", { class: "mk" }, h("img", { src: "/assets/logo.svg", alt: "", width: 22, height: 22 })),
          h("span", { class: "tx" }, h("span", { class: "nm", text: "Ozone Groupe" }), h("span", { class: "sub", text: "Panel admin" }))),
        h("button", { class: "dash-close", type: "button", "aria-label": "Fermer le menu", onclick: function () { setNav(false); } }, icon("x"))),
      h("div", { class: "dash-side-body" }, nav,
        h("div", { class: "dash-account" },
          action("back", "Retour au dashboard", function () { location.href = "/dashboard"; }),
          action("logout", "Se déconnecter", function () { api("/api/auth/logout", {}).then(function () { try { localStorage.removeItem("ozone-seen"); } catch (e) { /* rien */ } location.href = "/login"; }, fail); })),
        h("div", { class: "dash-side-foot" }, userSlot = h("div", { class: "dash-user", hidden: true }))));
    burger = h("button", { class: "dash-burger", type: "button", "aria-label": "Ouvrir le menu", "aria-controls": "staffSide", "aria-expanded": "false", onclick: function () { setNav(true); } }, icon("menu"));
    title = h("h2", { class: "dash-top-title" });
    var top = h("header", { class: "dash-top" }, burger,
      h("button", { class: "dash-toggle top", type: "button", "aria-label": "Réduire ou ouvrir le menu", onclick: collapse }, icon("panel")),
      h("div", { class: "dash-top-t" }, title),
      h("div", { class: "dash-top-r" }, roleTag, themeButton()));
    var collapsed = false;
    try { collapsed = localStorage.getItem("ozone_side") === "1"; } catch (e) { /* stockage indisponible */ }
    shell = h("div", { class: "dash-shell" + (collapsed ? " collapsed" : "") }, side,
      h("div", { class: "dash-scrim", "aria-hidden": "true", onclick: function () { setNav(false); } }), h("div", { class: "dash-col" }, top, main));
    app.replaceChildren(shell);
    window.addEventListener("popstate", show);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setNav(false); });
    show();
  }

  /* Assistance : recherche d'un serveur où un de nos bots est présent */
  function searchCard() {
    var results = h("div"), timer, seq = 0;
    var input = h("input", { type: "search", class: "staff-search", placeholder: "Nom ou ID du serveur…", "aria-label": "Chercher un serveur", oninput: function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var n = ++seq, q = input.value.trim();
        if (q.length < 2) return results.replaceChildren();
        api("/api/admin?view=search&q=" + encodeURIComponent(q)).then(function (d) {
          if (n !== seq) return;
          if (!d.guilds.length) return results.replaceChildren(h("p", { class: "staff-empty", text: "Aucun serveur trouvé." }));
          results.replaceChildren.apply(results, d.guilds.map(function (g) {
            var bots = [[g.bot, "Player 1"], [g.p2, "Player 2"], [g.protect, "Protect"], [g.dc, "Devcenter"]].filter(function (x) { return x[0]; }).map(function (x) { return x[1]; });
            return h("div", { class: "adm-row" },
              h("div", { class: "grow" }, h("strong", { text: g.name }), h("small", { text: g.id + " · " + bots.join(", ") })),
              g.allowed ? h("a", { class: "btn btn-primary btn-sm", href: "/dashboard/" + (g.bot ? "vue-ensemble" : g.protect ? "protection" : "devcenter") + "/" + g.id + "?assist=1", text: "Ouvrir la configuration" })
                : h("span", { class: "staff-tag off", text: "Assistance refusée par le propriétaire" }));
          }));
        }, fail);
      }, 300);
    } });
    return card("Aider un serveur", "Cherche un serveur où l'un de nos bots est présent. Chaque modification faite en assistance est inscrite au journal.", input, results);
  }

  function partnersCards(list) {
    var editing = null;
    function field(label, el, wide) { return h("label", { class: wide ? "wide" : "" }, label, el); }
    var type = h("select", {});
    Object.keys(TYPES).forEach(function (k) { type.append(h("option", { value: k, text: TYPES[k] })); });
    var discord = h("input", { inputmode: "numeric", placeholder: "Pour un bot ou une personne" });
    var name = h("input", { maxlength: 60, placeholder: "Rempli automatiquement si possible" });
    var url = h("input", { type: "url", placeholder: "https://discord.gg/… ou un site" });
    var logo = h("input", { type: "url", placeholder: "Rempli automatiquement si possible" });
    var desc = h("textarea", { maxlength: 300, rows: 2 });
    var sort = h("input", { type: "number", value: 0 });
    var visible = h("input", { type: "checkbox" }); visible.checked = true;
    var title = h("h2", { text: "Nouvelle fiche" });
    var submit = h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Ajouter" });
    var cancel = h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Annuler", onclick: function () {
      editing = null; form.reset(); title.textContent = "Nouvelle fiche"; submit.textContent = "Ajouter"; cancel.hidden = true;
    } });
    cancel.hidden = true;
    var form = h("form", { onsubmit: function (ev) {
      ev.preventDefault();
      submit.disabled = true;
      act({ action: "partner_save", id: editing, type: type.value, discord_id: discord.value, name: name.value, url: url.value, logo: logo.value,
        description: desc.value, sort: parseInt(sort.value, 10) || 0, visible: visible.checked }, "Fiche enregistrée").then(function () { submit.disabled = false; });
    } },
      h("div", { class: "adm-form" }, field("Catégorie", type), field("ID Discord (facultatif)", discord), field("Nom", name), field("Lien ou invitation", url),
        field("Logo (lien https)", logo), field("Ordre d'affichage", sort), field("Description", desc, true), h("label", { class: "wide" }, h("span", {}, visible, " Visible sur la page"))),
      h("div", { class: "staff-actions" }, submit, cancel));
    function edit(p) {
      editing = p.id; type.value = p.type; discord.value = p.discord_id || ""; name.value = p.name; url.value = p.url || ""; logo.value = p.logo || "";
      title.textContent = "Modifier « " + p.name + " »"; cancel.hidden = false;
      desc.value = p.description; sort.value = p.sort; visible.checked = !!p.visible; submit.textContent = "Enregistrer la fiche"; form.scrollIntoView({ block: "nearest" });
    }
    var rows = list.map(function (p) {
      return h("div", { class: "adm-row" },
        p.logo ? h("img", { class: "staff-logo", src: p.logo, alt: "", referrerpolicy: "no-referrer" }) : h("span", { class: "staff-logo", text: p.name.charAt(0).toUpperCase() }),
        h("div", { class: "grow" }, h("strong", { text: p.name }), h("small", { text: TYPES[p.type] })),
        p.visible ? null : h("span", { class: "staff-tag", text: "Masqué" }),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Modifier", onclick: function () { edit(p); } }),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Supprimer", onclick: function () {
          if (confirm("Supprimer « " + p.name + " » ?")) act({ action: "partner_delete", id: p.id }, "Fiche supprimée");
        } }));
    });
    var formCard = h("section", { class: "dash-card" }, title, form);
    var listCard = card("Fiches publiées", null);
    if (!rows.length) listCard.append(h("p", { class: "staff-empty", text: "Aucune fiche pour le moment." }));
    listCard.append.apply(listCard, rows);
    listCard.append(h("p", { class: "staff-foot" }, h("a", { href: "/partenaires", text: "Voir la page publique" })));
    return [formCard, listCard];
  }

  function teamCard(d) {
    var founder = d.role === "founder";
    var box = card("Équipe admin", founder ? "Les fondateurs se gèrent depuis Vercel." : "Seuls les fondateurs peuvent ajouter ou retirer un admin.");
    if (founder) {
      var id = h("input", { inputmode: "numeric", placeholder: "ID Discord du nouvel admin", "aria-label": "ID Discord du nouvel admin" });
      box.append(h("form", { class: "adm-row", onsubmit: function (ev) { ev.preventDefault(); act({ action: "admin_add", user_id: id.value }, "Admin ajouté"); } },
        h("div", { class: "grow" }, id), h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Ajouter" })));
    }
    d.founders.forEach(function (f) { box.append(h("div", { class: "adm-row" }, h("div", { class: "grow" }, h("strong", { text: f }), h("small", { text: "Fondateur" })))); });
    d.admins.forEach(function (a) {
      box.append(h("div", { class: "adm-row" },
        h("div", { class: "grow" }, h("strong", { text: a.username || a.user_id }), h("small", { text: a.user_id + " · depuis le " + when(a.added_at) })),
        founder ? h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Retirer", onclick: function () {
          if (confirm("Retirer cet admin ?")) act({ action: "admin_remove", user_id: a.user_id }, "Admin retiré");
        } }) : null));
    });
    return box;
  }

  function logCard(logs) {
    var box = card("Journal", "Les 100 dernières actions.");
    if (!logs.length) box.append(h("p", { class: "staff-empty", text: "Rien pour le moment." }));
    logs.forEach(function (l) {
      box.append(h("div", { class: "adm-row" },
        h("div", { class: "grow" }, h("strong", { text: l.action }), h("small", { text: (l.actor_name || l.actor_id) + " · " + when(l.at) + (l.guild_id ? " · serveur " + l.guild_id : "") })),
        l.detail ? h("details", {}, h("summary", { text: "Détail" }), h("pre", { text: l.detail })) : null));
    });
    return box;
  }

  function load(done) {
    return api("/api/admin").then(function (d) {
      panels.assistance.replaceChildren(search);
      panels.partenariats.replaceChildren.apply(panels.partenariats, partnersCards(d.partners));
      panels.equipe.replaceChildren(teamCard(d));
      panels.journal.replaceChildren(logCard(d.logs));
      roleTag.textContent = d.role === "founder" ? "Fondateur" : "Admin";
      say(done || "");
    }, fail);
  }

  build();
  // « search » utilise card() : on le crée une fois la page construite, et il garde ses résultats d'un onglet à l'autre.
  var search = searchCard();
  load();
  api("/api/me").then(function (me) {
    var u = me.user;
    userSlot.replaceChildren(u.avatar
      ? h("img", { class: "dash-avatar", alt: "", referrerpolicy: "no-referrer", src: "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=64" })
      : h("span", { class: "dash-avatar", "aria-hidden": "true", text: (u.username || "?").charAt(0).toUpperCase() }),
      h("div", { class: "txt" }, h("strong", { text: u.username }), h("span", { text: "Équipe Ozone Groupe" })));
    userSlot.hidden = false;
  }, function () { /* l'avatar est facultatif */ });
})();
