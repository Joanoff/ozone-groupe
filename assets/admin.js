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
  // Notifications en bas à droite et squelettes de chargement, partagés avec les autres scripts du panel.
  var toasts;
  function toast(text, err) {
    if (!toasts) { toasts = h("div", { class: "adm-toasts", "aria-live": "polite" }); document.body.append(toasts); }
    var box = h("div", { class: "adm-toast" + (err ? " err" : ""), role: err ? "alert" : "status" }, h("span", { text: text }),
      h("button", { type: "button", "aria-label": "Fermer la notification", text: "✕", onclick: function () { box.remove(); } }));
    toasts.append(box);
    while (toasts.children.length > 3) toasts.firstChild.remove();
    setTimeout(function () { box.remove(); }, err ? 8000 : 4000);
  }
  function skeleton() {
    var box = h("div", { class: "sk-wrap sk-flat", role: "status", "aria-label": "Chargement" });
    ["sk-title", "sk-line", "sk-card", "sk-card"].forEach(function (c) { box.append(h("div", { class: "sk " + c, "aria-hidden": "true" })); });
    return box;
  }
  window.OzoneUI = { toast: toast, skeleton: skeleton };
  function say(text, err) { if (text) toast(text, err); }
  function fail(e) { if (e.status === 401) return location.replace("/login"); say(e.message, true); }
  function when(at) { return new Date(at * 1000).toLocaleString("fr-FR"); }
  function act(body, done) { return api("/api/admin", body).then(function () { return load(done); }, fail); }

  function card(title, hint) {
    var c = h("section", { class: "dash-card" }, h("h2", { text: title }), hint ? h("p", { class: "hint", text: hint }) : null);
    [].slice.call(arguments, 2).forEach(function (x) { c.append(x); });
    return c;
  }

  var PATHS = {
    parametres: '<path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    ressources: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    "vue-ensemble": '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    statistiques: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    suivi: '<path d="m4 7 2 2 3-4M4 17l2 2 3-4M13 7h8M13 17h8"/>',
    assistance: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9m5 5 3.9 3.9m0-12.8-3.9 3.9m-5 5-3.9 3.9"/>',
    partenariats: '<path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2 2 0 0 0-2.8 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a5.8 5.8 0 0 1 7.1-.9l.5.3a2 2 0 0 0 1.4.3L21 6"/><path d="m21 5 1 9h-2M3 5 2 14l6.5 6.5a1.4 1.4 0 0 0 2-2M3 6h8"/>',
    acces: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    equipe: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    nouveautes: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.7l-5.3 2.9 1.1-6L3.4 9.4l6-.8z"/>',
    journal: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>',
    annonces: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9M10 21h4"/>',
    bots: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13v1M15 13v1"/>',
    mails: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'
  };
  function icon(k) {
    var s = h("span", { class: "ic", "aria-hidden": "true" });
    s.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + PATHS[k] + "</svg>";
    return s;
  }

  var TABS = [["Pilotage", [["vue-ensemble", "Vue d’ensemble"], ["statistiques", "Statistiques"], ["ressources", "Ressources"]]], ["Support", [["assistance", "Assistance"], ["suivi", "Suivi"], ["mails", "Mails"]]], ["Site", [["partenariats", "Partenariats"], ["annonces", "Annonces"]]], ["Administration", [["bots", "Bots"], ["equipe", "Équipe"], ["acces", "Accès"], ["journal", "Journal"], ["nouveautes", "Nouveautés"]]], ["Compte", [["parametres", "Paramètres"]]]];
  var TITLES = {}, buttons = {}, panels = {};
  var mobile = window.matchMedia("(max-width: 960px)"), mobileQ = mobile;
  var shell, side, burger, title, userSlot, roleTag;

  function setNav(open) {
    open = !!open && mobile.matches;
    shell.classList.toggle("nav-open", open); side.classList.toggle("open", open);
    burger.setAttribute("aria-expanded", String(open));
  }
  var allowed = null, mailsMounted = false, granted = [], readTag;
  function canEdit(k) { return granted.indexOf(k) >= 0; }
  function show() {
    var tab = location.pathname.split("/")[2];
    var open = allowed || Object.keys(TITLES);
    if (open.indexOf(tab) < 0) {
      tab = open[0] || "assistance";
      history.replaceState(null, "", "/admin/" + tab);
    }
    Object.keys(TITLES).forEach(function (k) {
      buttons[k].setAttribute("aria-current", k === tab ? "page" : "false");
      panels[k].hidden = k !== tab || (allowed !== null && allowed.indexOf(k) < 0);
    });
    title.textContent = TITLES[tab];
    [].forEach.call(document.querySelectorAll("#app dialog[open]"), function (d) { d.close(); });
    readTag.hidden = granted.indexOf(tab + ":voir") < 0;
    if (allowed && allowed.indexOf(tab) >= 0) window.OzonePanel.show(tab, panels[tab]);
    setNav(false);
    if (window.OzoneBots) window.OzoneBots.route();
  }

  function build() {
    var nav = h("nav", { class: "dash-nav", "aria-label": "Rubriques" });
    var main = h("div", { class: "dash-main" });
    msg = skeleton();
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
      try { localStorage.setItem("ozone_side", c ? "1" : "0"); } catch (e) {   }
    }
    roleTag = h("span", { class: "staff-tag role", text: "Équipe" });
    side = h("aside", { class: "dash-side", id: "staffSide" },
      h("div", { class: "dash-brandrow" },
        h("a", { class: "dash-brand", href: "/", "aria-label": "Ozone Groupe" },
          h("span", { class: "mk" }, h("img", { src: "/assets/logo.png", alt: "", width: 22, height: 22 })),
          h("span", { class: "tx" }, h("span", { class: "nm", text: "Ozone Groupe" }), h("span", { class: "sub", text: "Panel admin" }))),
        h("button", { class: "dash-close", type: "button", "aria-label": "Fermer le menu", onclick: function () { setNav(false); } }, icon("x"))),
      h("div", { class: "dash-side-body" }, nav,
        h("div", { class: "dash-account" },
          action("back", "Retour au dashboard", function () { location.href = "/dashboard"; }),
          action("logout", "Se déconnecter", function () { api("/api/auth/logout", {}).then(function () { try { localStorage.removeItem("ozone-seen"); } catch (e) {   } location.href = "/login"; }, fail); })),
        h("div", { class: "dash-side-foot" }, userSlot = h("div", { class: "dash-user", hidden: true }))));
    var inner = h("div", { class: "dash-side-inner" });
    while (side.firstChild) inner.appendChild(side.firstChild);
    side.appendChild(inner);
    var resize = h("div", {
      class: "dash-side-resize", role: "separator", tabindex: "0",
      "aria-label": "Largeur du menu", "aria-orientation": "vertical",
      "aria-valuemin": "260", "aria-valuemax": "560"
    });
    function currentWidth() { return side.getBoundingClientRect().width; }
    var selectedWidth = currentWidth(), activePointer = null, startX = 0, startWidth = 0;
    function setWidth(width, save) {
      selectedWidth = Math.round(Math.max(260, Math.min(560, window.innerWidth - 360, width)));
      document.documentElement.style.setProperty("--dash-side-width", selectedWidth + "px");
      resize.setAttribute("aria-valuenow", String(selectedWidth));
      if (save) { try { localStorage.setItem("ozone_side_width", String(selectedWidth)); } catch (e) {} }
    }
    try {
      var savedWidth = Number(localStorage.getItem("ozone_side_width"));
      if (savedWidth >= 260 && savedWidth <= 560) setWidth(savedWidth, false);
    } catch (e) {}
    resize.setAttribute("aria-valuenow", String(Math.round(currentWidth()) || selectedWidth || 350));
    resize.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || mobileQ.matches) return;
      e.preventDefault();
      activePointer = e.pointerId;
      startX = e.clientX;
      startWidth = currentWidth();
      selectedWidth = startWidth;
      resize.setPointerCapture(e.pointerId);
      resize.classList.add("dragging");
      document.documentElement.classList.add("dash-resizing");
    });
    resize.addEventListener("pointermove", function (e) {
      if (e.pointerId === activePointer) setWidth(startWidth + e.clientX - startX, false);
    });
    function finishResize() {
      if (activePointer === null) return;
      activePointer = null;
      resize.classList.remove("dragging");
      document.documentElement.classList.remove("dash-resizing");
      setWidth(selectedWidth, true);
    }
    resize.addEventListener("pointerup", finishResize);
    resize.addEventListener("pointercancel", finishResize);
    resize.addEventListener("lostpointercapture", finishResize);
    resize.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      setWidth(currentWidth() + (e.key === "ArrowRight" ? 16 : -16), true);
    });
    side.appendChild(resize);
    burger = h("button", { class: "dash-burger", type: "button", "aria-label": "Ouvrir le menu", "aria-controls": "staffSide", "aria-expanded": "false", onclick: function () { setNav(true); } }, icon("menu"));
    title = h("h2", { class: "dash-top-title" });
    readTag = h("span", { class: "staff-tag", text: "Lecture seule", hidden: true });
    var top = h("header", { class: "dash-top" }, burger,
      h("button", { class: "dash-toggle top", type: "button", "aria-label": "Réduire ou ouvrir le menu", onclick: collapse }, icon("panel")),
      h("div", { class: "dash-top-t" }, title),
      h("div", { class: "dash-top-r" }, readTag, roleTag));
    var collapsed = false;
    try { collapsed = localStorage.getItem("ozone_side") === "1"; } catch (e) {   }
    shell = h("div", { class: "dash-shell" + (collapsed ? " collapsed" : "") }, side,
      h("div", { class: "dash-scrim", "aria-hidden": "true", onclick: function () { setNav(false); } }), h("div", { class: "dash-col" }, top, main));
    app.replaceChildren(shell);
    window.addEventListener("popstate", show);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") setNav(false); });
    show();
  }

  function searchCard() {
    var results = h("div", { class: "adm-support-results", "aria-live": "polite" });
    var timer, seq = 0;
    var status = h("p", { class: "adm-support-status", text: "Saisis au moins deux caractères pour lancer une recherche." });
    var input = h("input", { type: "search", class: "staff-search", placeholder: "Nom ou ID du serveur…", "aria-label": "Chercher un serveur", oninput: function () {
      clearTimeout(timer);
      var n = ++seq, q = input.value.trim();
      results.replaceChildren();
      if (q.length < 2) {
        status.textContent = "Saisis au moins deux caractères pour lancer une recherche.";
        return;
      }
      status.textContent = "Recherche en cours…";
      timer = setTimeout(function () {
        api("/api/admin?view=search&q=" + encodeURIComponent(q)).then(function (d) {
          if (n !== seq) return;
          status.textContent = d.guilds.length + (d.guilds.length === 1 ? " serveur trouvé" : " serveurs trouvés");
          if (!d.guilds.length) return;
          results.replaceChildren.apply(results, d.guilds.map(function (g) {
            var bots = [[g.bot, "Player 1"], [g.p2, "Player 2"], [g.protect, "Protect"], [g.dc, "Devcenter"]]
              .filter(function (x) { return x[0]; }).map(function (x) { return x[1]; });
            return h("article", { class: "adm-support-result" },
              h("div", { class: "adm-support-heading" },
                h("span", { class: "adm-support-avatar", "aria-hidden": "true", text: (g.name || "?").charAt(0).toUpperCase() }),
                h("div", { class: "grow" }, h("strong", { text: g.name }), h("small", { text: "ID " + g.id }))),
              h("div", { class: "adm-support-bots" }, ...bots.map(function (bot) { return h("span", { class: "staff-tag", text: bot }); })),
              g.allowed ? h("a", { class: "btn btn-primary btn-sm", href: "/dashboard/" + (g.bot ? "vue-ensemble" : g.protect ? "protection" : "devcenter") + "/" + g.id + "?assist=1", text: "Ouvrir la configuration" })
                : h("span", { class: "staff-tag off", text: "Assistance refusée par le propriétaire" }));
          }));
        }, function (e) {
          if (n === seq) { status.textContent = "Recherche indisponible."; fail(e); }
        });
      }, 300);
    } });
    return h("section", { class: "dash-card adm-support" },
      h("div", { class: "adm-eyebrow", text: "Support" }),
      h("h2", { text: "Assistance des serveurs" }),
      h("p", { class: "hint", text: "Recherche un serveur pour consulter les options d’assistance disponibles." }),
      h("div", { class: "adm-support-search" }, input, status), results);
  }

  function partnersCards(list) {
    var editing = null;
    function field(label, el, wide) { return h("label", { class: wide ? "wide" : "" }, label, el); }
    var type = h("select", {});
    Object.keys(TYPES).forEach(function (k) { type.append(h("option", { value: k, text: TYPES[k] })); });
    var discord = h("input", { inputmode: "numeric", placeholder: "Bot, personne ou serveur" });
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
      desc.value = p.description; sort.value = p.sort; visible.checked = !!p.visible; submit.textContent = "Enregistrer la fiche"; renderPreview(); form.scrollIntoView({ block: "nearest" });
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
    var previewCard = h("div", { class: "adm-preview-card" });
    var previewDetail = false;
    var previewToggle = h("button", { class: "adm-preview-toggle", type: "button", text: "Aperçu de la fiche", onclick: function () {
      previewDetail = !previewDetail; renderPreview();
    } });
    function renderPreview() {
      var label = TYPES[type.value] || "Collaborateur";
      var displayName = name.value.trim() || "Nom du partenaire";
      var avatar = h("span", { class: "adm-preview-avatar", text: displayName.charAt(0).toUpperCase() });
      if (/^https:\/\//i.test(logo.value.trim())) {
        var image = h("img", { class: "adm-preview-avatar", src: logo.value.trim(), alt: "", referrerpolicy: "no-referrer" });
        image.addEventListener("error", function () { image.replaceWith(avatar); }, { once: true });
        avatar = image;
      }
      previewCard.classList.toggle("detail", previewDetail);
      previewCard.replaceChildren(
        h("div", { class: "adm-preview-identity" }, avatar,
          h("div", {}, h("strong", { text: displayName }), h("small", { text: label }))),
        desc.value.trim() ? h("p", { text: desc.value.trim() }) : h("p", { class: "adm-preview-placeholder", text: "La description apparaîtra ici." }),
        h("span", { class: "adm-preview-link", text: previewDetail ? (url.value ? "Lien public disponible" : "Fiche publique") : "Voir la fiche" }));
      previewToggle.textContent = previewDetail ? "Aperçu de la carte" : "Aperçu de la fiche";
      previewToggle.setAttribute("aria-pressed", String(previewDetail));
    }
    form.addEventListener("input", renderPreview);
    form.addEventListener("change", renderPreview);
    cancel.addEventListener("click", renderPreview);
    form.addEventListener("submit", function () { setTimeout(renderPreview, 0); });
    var preview = h("aside", { class: "adm-preview" },
      h("div", { class: "adm-eyebrow", text: "Aperçu public" }),
      h("p", { class: "hint", text: "Mise à jour en direct pendant la saisie." }),
      previewCard, previewToggle);
    var formCard = h("section", { class: "dash-card adm-editor" }, title,
      h("div", { class: "adm-editor-layout" }, form, preview));
    var listCard = card("Fiches partenaires", "Gère les fiches visibles sur la page publique.");
    listCard.classList.add("adm-list-card");
    if (!rows.length) listCard.append(h("p", { class: "staff-empty", text: "Aucune fiche pour le moment." }));
    listCard.append.apply(listCard, rows);
    listCard.append(h("p", { class: "staff-foot" }, h("a", { href: "/partenaires", text: "Voir la page publique" })));
    renderPreview();
    return [formCard, listCard];
  }

  function teamCard(d) {
    var founder = d.role === "founder";
    var box = card("Équipe admin", founder ? "Les fondateurs se gèrent depuis Vercel." : "Seuls les fondateurs peuvent ajouter ou retirer un admin.");
    box.classList.add("adm-team");
    function profile(name, userId, avatar, subtitle) {
      var fallback = h("span", { class: "adm-profile-avatar", text: String(name || "?").charAt(0).toUpperCase() });
      var photo = fallback;
      if (typeof avatar === "string" && /^https:\/\/cdn\.discordapp\.com\//.test(avatar)) {
        photo = h("img", { class: "adm-profile-avatar", alt: "", referrerpolicy: "no-referrer", src: avatar });
        photo.addEventListener("error", function () { photo.replaceWith(fallback); }, { once: true });
      }
      return h("div", { class: "adm-profile" }, photo,
        h("div", { class: "grow" }, h("strong", { text: name }), h("small", { text: subtitle })));
    }
    if (founder) {
      var id = h("input", { inputmode: "numeric", required: true, placeholder: "ID Discord", "aria-label": "ID Discord de l’admin", oninput: function () { submit.textContent = "Ajouter"; email.value = ""; } });
      var email = h("input", { type: "email", required: true, maxlength: 254, autocomplete: "off", placeholder: "Adresse e-mail professionnelle", "aria-label": "Adresse e-mail professionnelle" });
      var submit = h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Ajouter" });
      var editEmail = function (a) { id.value = a.user_id; email.value = a.email || ""; submit.textContent = "Enregistrer l’e-mail"; email.focus(); };
      box.append(h("form", { class: "adm-row adm-team-form", onsubmit: function (ev) { ev.preventDefault(); act({ action: "admin_add", user_id: id.value, email: email.value }, submit.textContent === "Ajouter" ? "Admin ajouté" : "E-mail enregistré"); } },
        h("div", { class: "grow" }, id), h("div", { class: "grow" }, email), submit));
    }
    d.founders.forEach(function (f) {
      var info = (d.profiles || {})[String(f)] || {};
      box.append(h("div", { class: "adm-row" }, profile(info.name || f, f, info.logo, "Fondateur")));
    });
    d.admins.forEach(function (a) {
      var info = (d.profiles || {})[String(a.user_id)] || {};
      var who = profile(info.name || a.username || a.user_id, a.user_id, info.logo, a.user_id + " · depuis le " + when(a.added_at));
      var mail = a.email ? h("a", { class: "adm-mail", href: "mailto:" + a.email, text: a.email }) : founder ? h("span", { class: "adm-mail none", text: "E-mail à renseigner" }) : null;
      if (mail) who.querySelector(".grow").append(mail);
      box.append(h("div", { class: "adm-row" }, who,
        founder ? h("button", { class: "btn btn-ghost btn-sm", type: "button", text: a.email ? "Modifier l’e-mail" : "Ajouter l’e-mail", onclick: function () { editEmail(a); } }) : null,
        founder ? h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Retirer", onclick: function () {
          if (confirm("Retirer cet admin ?")) act({ action: "admin_remove", user_id: a.user_id }, "Admin retiré");
        } }) : null));
    });
    return box;
  }

  function logCard(logs) {
    var box = card("Journal", "Les 100 dernières actions.");
    box.classList.add("adm-journal");
    var search = h("input", { type: "search", placeholder: "Rechercher une action ou un auteur…", "aria-label": "Rechercher dans le journal" });
    var count = h("p", { class: "adm-log-count", "aria-live": "polite" });
    var timeline = h("div", { class: "adm-timeline" });
    function render() {
      var q = search.value.trim().toLocaleLowerCase("fr");
      var filtered = logs.filter(function (l) {
        return [l.action, l.actor_name, l.actor_id, l.guild_id, l.detail].join(" ").toLocaleLowerCase("fr").indexOf(q) !== -1;
      });
      count.textContent = filtered.length + " action" + (filtered.length === 1 ? "" : "s");
      timeline.replaceChildren();
      var day = "", group;
      filtered.forEach(function (l) {
        var date = new Date(l.at * 1000);
        var label = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        if (label !== day) {
          day = label;
          group = h("div", { class: "adm-log-group" }, h("h3", { text: label }));
          timeline.append(group);
        }
        group.append(h("div", { class: "adm-log-entry" },
          h("div", { class: "adm-log-marker", "aria-hidden": "true" }),
          h("div", { class: "adm-log-content" },
            h("strong", { text: l.action }),
            h("small", { text: (l.actor_name || l.actor_id || "Auteur inconnu") + (l.guild_id ? " · serveur " + l.guild_id : "") }),
            l.detail ? h("details", {}, h("summary", { text: "Afficher les détails" }), h("pre", { text: l.detail })) : null),
          h("time", { datetime: date.toISOString(), text: date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) })));
      });
      if (!filtered.length) timeline.append(h("p", { class: "staff-empty", text: "Aucune action à afficher." }));
    }
    search.addEventListener("input", render);
    box.append(h("div", { class: "adm-log-tools" }, search, count), timeline);
    render();
    return box;
  }

  function announceCards(list) {
    var title = h("input", { maxlength: 80, required: true, placeholder: "Ex. : Maintenance ce soir" });
    var message = h("textarea", { maxlength: 300, rows: 3 });
    var url = h("input", { placeholder: "/ajouter ou https://…" });
    function field(label, el) { return h("label", { class: "wide" }, label, el); }
    var form = h("form", { onsubmit: function (ev) {
      ev.preventDefault();
      if (confirm("Envoyer cette notification à tous les membres ?"))
        act({ action: "announce", title: title.value, message: message.value, url: url.value }, "Notification envoyée");
    } },
      h("div", { class: "adm-form" }, field("Titre", title), field("Message", message), field("Lien (facultatif)", url)),
      h("div", { class: "staff-actions" }, h("button", { class: "btn btn-primary btn-sm", type: "submit", text: "Envoyer" })));
    var sent = card("Annonces envoyées", "Supprimer une annonce la retire de la cloche de tout le monde.");
    list.forEach(function (n) {
      sent.append(h("div", { class: "adm-row" },
        h("div", { class: "grow" }, h("strong", { text: n.title }), h("small", { text: when(n.at) })),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Supprimer", onclick: function () {
          if (confirm("Supprimer « " + n.title + " » ?")) act({ action: "announce_delete", id: n.id }, "Annonce supprimée");
        } })));
    });
    if (!list.length) sent.append(h("p", { class: "staff-empty", text: "Aucune annonce pour le moment." }));
    return [card("Nouvelle annonce", "Envoyée dans la cloche de tous les membres connectés.", form), sent];
  }

  function applyAccess(d) {
    granted = d.perms;
    allowed = d.perms.map(function (k) { return k.split(":")[0]; });
    if (d.role === "founder") allowed.push("bots", "acces", "nouveautes");
    allowed.push("parametres");
    // Même ordre que le menu, pour ouvrir la première rubrique autorisée.
    allowed = Object.keys(TITLES).filter(function (k) { return allowed.indexOf(k) >= 0; });
    Object.keys(buttons).forEach(function (k) { buttons[k].parentElement.style.display = allowed.indexOf(k) < 0 ? "none" : ""; });
    Object.keys(buttons).forEach(function (k) {
      var group = buttons[k].closest(".dash-group");
      group.style.display = [].some.call(group.querySelectorAll("li"), function (li) { return li.style.display !== "none"; }) ? "" : "none";
    });
    if (!mailsMounted && allowed.indexOf("mails") >= 0) { mailsMounted = true; window.OzoneStaffMails.mount(panels.mails); }
    show();
  }

  var ACCESS_GROUPS = [
    ["Pilotage", [["vue-ensemble", "Vue d’ensemble", "Voir les serveurs de chaque bot."], ["statistiques", "Statistiques", "Suivre les commandes et les titres joués."], ["ressources", "Ressources", "Ajouter, télécharger et supprimer des fichiers et des liens."]]],
    ["Support", [["assistance", "Assistance", "Chercher un serveur et ouvrir sa configuration."], ["suivi", "Suivi du support", "Créer, traiter et supprimer des demandes, modifier le mail d’attribution."], ["mails", "Mails", "Lire, répondre, supprimer et modifier le HTML des réponses."]]],
    ["Site", [["partenariats", "Partenariats", "Ajouter, modifier et supprimer les fiches."], ["annonces", "Annonces", "Envoyer et supprimer des notifications."]]],
    ["Administration", [["equipe", "Équipe", "Voir la liste des admins."], ["journal", "Journal", "Consulter les dernières actions."]]]
  ];
  var ACCESS_KEYS = ["ressources", "vue-ensemble", "statistiques", "suivi", "assistance", "mails", "partenariats", "annonces", "equipe", "journal"];
  // Rubriques où l'on peut agir ; les autres ne font qu'afficher.
  var EDITABLE = ["ressources", "suivi", "assistance", "mails", "partenariats", "annonces"];
  // Tout ou rien : la lecture seule n’y apporterait rien.
  var NO_READ = ["assistance", "partenariats", "annonces"];
  // Doit rester identique à DEFAULTS dans api/_lib/admins.js.
  var ACCESS_DEFAULTS = ["vue-ensemble", "statistiques", "assistance", "suivi", "equipe", "journal"];
  var ACCESS_READ = ACCESS_KEYS.filter(function (k) { return NO_READ.indexOf(k) < 0; }).map(function (k) { return EDITABLE.indexOf(k) < 0 ? k : k + ":voir"; });
  var accessQuery = "";

  function accessAvatar(name, url) {
    var fallback = h("span", { class: "adm-profile-avatar", "aria-hidden": "true", text: String(name).charAt(0).toUpperCase() });
    if (typeof url !== "string" || !/^https:\/\/cdn\.discordapp\.com\//.test(url)) return fallback;
    var img = h("img", { class: "adm-profile-avatar", alt: "", referrerpolicy: "no-referrer", src: url });
    img.addEventListener("error", function () { img.replaceWith(fallback); }, { once: true });
    return img;
  }

  function accessMember(d, a) {
    var uid = String(a.user_id);
    var info = (d.profiles || {})[uid] || {};
    var name = info.name || a.username || uid;
    var choices = {}, busy = false;
    var count = h("span", { class: "staff-tag" });
    var status = h("p", { class: "adm-access-status", role: "status" });

    function current() { return d.access[uid] || []; }
    function same(list) { var c = current(); return c.length === list.length && list.every(function (k) { return c.indexOf(k) >= 0; }); }
    function paint() {
      var n = current().length;
      ACCESS_KEYS.forEach(function (k) {
        choices[k].forEach(function (b) { b.setAttribute("aria-pressed", String(b.value === level(k))); b.disabled = busy; });
      });
      count.textContent = n ? n + " accès sur " + ACCESS_KEYS.length : "Aucun accès";
      all.disabled = busy || same(ACCESS_KEYS);
      read.disabled = busy || same(ACCESS_READ);
      defaults.disabled = busy || same(ACCESS_DEFAULTS);
      none.disabled = busy || same([]);
    }
    function level(k) { var c = current(); return c.indexOf(k + ":voir") >= 0 ? "voir" : c.indexOf(k) < 0 ? "" : EDITABLE.indexOf(k) < 0 ? "voir" : "modifier"; }
    function report(text, err) { if (!/…$/.test(text)) toast(text, err); }
    function save(perms, focus) {
      busy = true;
      var request = api("/api/admin", { action: "access_save", user_id: uid, perms: perms });
      paint();
      report("Enregistrement…");
      request.then(function () {
        d.access[uid] = perms;
        busy = false;
        paint();
        report("Enregistré à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }));
        if (focus) focus.focus({ preventScroll: true });
        // Seul le journal change : inutile de reconstruire tout le panel.
        api("/api/admin").then(function (n) { panels.journal.replaceChildren(logCard(n.logs)); }, function () {});
      }, function (e) {
        busy = false;
        paint(); // revient à l'état réellement enregistré
        if (e.status === 401) return fail(e);
        report("Non enregistré : " + e.message, true);
      });
    }
    function quick(label, list, question) {
      return h("button", { class: "btn btn-ghost btn-sm", type: "button", text: label, onclick: function () {
        if (!question || confirm(question)) save(list.slice());
      } });
    }
    var all = quick("Tout activer", ACCESS_KEYS, "Donner tous les accès à " + name + ", boîte mail comprise ?");
    var read = quick("Tout en lecture", ACCESS_READ, "Laisser " + name + " consulter les rubriques sans rien modifier, boîte mail comprise ?");
    var defaults = quick("Par défaut", ACCESS_DEFAULTS);
    var none = quick("Tout retirer", [], "Retirer tous les accès de " + name + " ?");

    var groups = ACCESS_GROUPS.map(function (group) {
      return h.apply(null, ["fieldset", { class: "adm-access-group" }, h("legend", { text: group[0] })].concat(group[1].map(function (item) {
        var key = item[0], editable = EDITABLE.indexOf(key) >= 0;
        var options = key === "assistance" ? [["", "Aucun"], ["modifier", "Activé"]] : NO_READ.indexOf(key) >= 0 ? [["", "Aucun"], ["modifier", "Modifier"]] : editable ? [["", "Aucun"], ["voir", "Voir"], ["modifier", "Modifier"]] : [["", "Aucun"], ["voir", "Voir"]];
        choices[key] = options.map(function (o) {
          return h("button", { type: "button", value: o[0], text: o[1], onclick: function () {
            if (o[0] === level(key)) return;
            var perms = current().filter(function (p) { return p.split(":")[0] !== key; });
            if (o[0]) perms.push(o[0] === "voir" && editable ? key + ":voir" : key);
            save(perms, this);
          } });
        });
        return h("div", { class: "adm-access-item" },
          h("span", { class: "grow" }, h("strong", { text: item[1] }), h("small", { text: item[2] })),
          h.apply(null, ["div", { class: "adm-seg", role: "group", "aria-label": item[1] + " pour " + name }].concat(choices[key])));
      })));
    });

    var node = h("article", { class: "adm-access-member" },
      h("header", { class: "adm-access-head" },
        h("div", { class: "adm-profile" }, accessAvatar(name, info.logo),
          h("div", {}, h("h3", { text: name }), h("small", { text: "ID " + uid }))),
        count),
      h.apply(null, ["div", { class: "adm-access-grid" }].concat(groups)),
      h("footer", { class: "adm-access-foot" }, status, h("div", { class: "adm-access-actions" }, all, read, defaults, none)));
    paint();
    return { node: node, text: (name + " " + uid).toLocaleLowerCase("fr") };
  }

  function accessCards(d) {
    var box = card("Accès des admins", "Choisis les rubriques que chaque admin peut utiliser. « Voir » affiche la rubrique sans permettre de modifier. Chaque changement est enregistré immédiatement.");
    box.classList.add("adm-access");
    var founders = d.founders.map(function (f) { return ((d.profiles || {})[String(f)] || {}).name || f; });
    box.append(h("p", { class: "adm-access-note", text: "Les fondateurs" + (founders.length ? " (" + founders.join(", ") + ")" : "") + " ont tous les accès. Les rubriques Bots et Accès leur sont réservées." }));
    if (!d.admins.length) {
      box.append(h("p", { class: "staff-empty", text: "Aucun admin pour le moment." }),
        h("button", { class: "btn btn-primary btn-sm", type: "button", text: "Ajouter un admin", onclick: function () {
          history.pushState(null, "", "/admin/equipe"); show();
        } }));
      return box;
    }
    var members = d.admins.map(function (a) { return accessMember(d, a); });
    var empty = h("p", { class: "staff-empty", text: "Aucun admin ne correspond à cette recherche." });
    function filter() {
      var q = accessQuery.trim().toLocaleLowerCase("fr"), found = 0;
      members.forEach(function (m) { m.node.hidden = m.text.indexOf(q) < 0; if (!m.node.hidden) found++; });
      empty.hidden = found > 0;
    }
    if (members.length > 1) {
      var search = h("input", { type: "search", class: "staff-search", placeholder: "Nom ou ID d’un admin…", "aria-label": "Chercher un admin", value: accessQuery,
        oninput: function () { accessQuery = search.value; filter(); } });
      box.append(search);
    } else accessQuery = "";
    members.forEach(function (m) { box.append(m.node); });
    box.append(empty);
    filter();
    return box;
  }

  // Badges du menu du dashboard, réservés aux fondateurs.
  var newsDirty = false;
  window.addEventListener("beforeunload", function (e) { if (newsDirty) { e.preventDefault(); e.returnValue = ""; } });
  function loadNews() {
    if (newsDirty) return; // ne pas écraser un brouillon quand le panel se recharge
    api("/api/settings?scope=navbadges").then(function (r) {
      if (!newsDirty) panels.nouveautes.replaceChildren(newsCard(r.badges || {}));
    }, function (e) {
      if (e.status === 401) return fail(e);
      panels.nouveautes.replaceChildren(card("Nouveautés", "Impossible de charger les badges : " + e.message,
        h("button", { class: "btn btn-ghost btn-sm", type: "button", text: "Réessayer", onclick: loadNews })));
    });
  }
  function newsCard(current) {
    var dc = window.OzoneDevcenter, items = [], only = false, busy = false, saved = {};
    var BADGES = ["Nouveau", "Nouveauté", "Mis à jour", "Bêta"];
    var groups = [["Statistiques", [["overview", "Vue d’ensemble"]]], ["Player 1", [["live", "En direct"], ["trending", "Du moment"], ["playlists", "Playlists"], ["settings", "Réglages"]]], ["Protect", [["protect", "Protection"]]]]
      .concat(dc.groups.map(function (name, i) { return [name, dc.modules.filter(function (m) { return m.group === i; }).map(function (m) { return [m.tab, m.title]; })]; }))
      .concat([["Serveur", [["assist", "Assistance"]]]]);
    function pill(text) { return h("span", { class: "adm-news-pill", "data-badge": text, text: text }); }
    function button(cls, text, fn) { return h("button", { class: "btn " + cls + " btn-sm", type: "button", text: text, onclick: fn }); }

    var query = h("input", { type: "search", class: "staff-search", placeholder: "Chercher une page…", "aria-label": "Chercher une page", oninput: paint });
    var fAll = h("button", { type: "button", onclick: function () { only = false; paint(); } });
    var fBadged = h("button", { type: "button", onclick: function () { only = true; paint(); } });
    var empty = h("p", { class: "staff-empty" });
    var list = h("div", {});
    var preview = h("div", { class: "adm-news-preview-body" });
    var status = h("p", { role: "status" });
    var clear = button("btn-ghost", "Retirer tous les badges", function () { items.forEach(function (i) { i.select.value = ""; }); paint(); });
    var cancel = button("btn-ghost", "Annuler", function () { items.forEach(function (i) { i.select.value = saved[i.key] || ""; }); paint(); });
    var save = button("btn-primary", "Enregistrer", function () {
      var sent = draft();
      busy = true; paint();
      api("/api/settings", { scope: "navbadges", badges: sent })
        .then(function () { saved = sent; toast("Badges enregistrés"); }, function (e) {
          if (e.status === 401) { newsDirty = false; return fail(e); }
          toast("Non enregistré : " + e.message, true);
        })
        .then(function () { busy = false; paint(); });
    });

    function draft() {
      var out = {};
      items.forEach(function (i) { if (i.select.value) out[i.key] = i.select.value; });
      return out;
    }
    function paint() {
      var q = query.value.trim().toLocaleLowerCase("fr"), changes = 0, badged = 0, found = 0, byGroup = {};
      items.forEach(function (i) {
        var v = i.select.value, changed = v !== (saved[i.key] || "");
        if (changed) changes++;
        if (v) { badged++; (byGroup[i.group] = byGroup[i.group] || []).push(i); }
        i.row.classList.toggle("changed", changed);
        i.row.hidden = (only && !v) || (i.group + " " + i.label).toLocaleLowerCase("fr").indexOf(q) < 0;
        if (!i.row.hidden) found++;
        i.select.disabled = busy;
      });
      [].forEach.call(list.children, function (s) { s.hidden = !s.querySelector(".adm-news-row:not([hidden])"); });
      empty.hidden = found > 0;
      empty.textContent = only && !badged ? "Aucune page n’a de badge." : "Aucune page ne correspond à cette recherche.";
      fAll.textContent = "Toutes (" + items.length + ")";
      fBadged.textContent = "Avec badge (" + badged + ")";
      fAll.setAttribute("aria-pressed", String(!only));
      fBadged.setAttribute("aria-pressed", String(only));
      var shown = Object.keys(byGroup).map(function (name) {
        return h.apply(null, ["div", {}, h("h4", { text: name })].concat(byGroup[name].map(function (i) {
          return h("div", { class: "adm-news-line" }, h("span", { text: i.label }), pill(i.select.value));
        })));
      });
      preview.replaceChildren.apply(preview, shown.length ? shown : [h("p", { class: "hint", text: "Choisis un badge : la page apparaîtra ici." })]);
      newsDirty = changes > 0;
      status.textContent = busy ? "Enregistrement…" : changes ? changes + (changes > 1 ? " modifications non enregistrées" : " modification non enregistrée") : "Tout est enregistré";
      save.disabled = cancel.disabled = busy || !changes;
      clear.disabled = busy || !badged;
    }

    groups.forEach(function (group) {
      if (!group[1].length) return;
      var section = h("div", { class: "adm-news-group" }, h("h3", { text: group[0] }));
      group[1].forEach(function (p) {
        var el = h("select", { "aria-label": "Badge de " + p[1], onchange: paint });
        [""].concat(BADGES).forEach(function (v) { el.append(h("option", { value: v, text: v || "Aucun badge" })); });
        el.value = BADGES.indexOf(current[p[0]]) < 0 ? "" : current[p[0]];
        if (el.value) saved[p[0]] = el.value;
        var row = h("div", { class: "adm-news-row" }, h("span", { text: p[1] }), el);
        items.push({ key: p[0], label: p[1], group: group[0], select: el, row: row });
        section.append(row);
      });
      list.append(section);
    });

    var box = card("Nouveautés", "Le badge choisi s’affiche pour tous les membres à côté de la page, dans le menu du dashboard.",
      h("div", { class: "adm-news-tools" }, query, h("div", { class: "adm-seg", role: "group", "aria-label": "Filtrer les pages" }, fAll, fBadged)),
      h("div", { class: "adm-news-layout" },
        h("div", {}, list, empty),
        h("aside", { class: "adm-news-preview", "aria-label": "Aperçu du menu" }, h("h3", { text: "Aperçu du menu" }), preview, clear)),
      h("div", { class: "adm-news-bar" }, status, cancel, save));
    box.classList.add("adm-news");
    paint();
    return box;
  }

  function load(done) {
    return api("/api/admin").then(function (d) {
      granted = d.perms;
      panels.partenariats.replaceChildren.apply(panels.partenariats, partnersCards(d.partners));
      panels.annonces.replaceChildren.apply(panels.annonces, announceCards(d.announcements));
      panels.assistance.replaceChildren(search);
      window.OzoneBots.mount(panels.bots, d.role);
      if (d.role === "founder") panels.acces.replaceChildren(accessCards(d));
      if (d.role === "founder") loadNews();
      applyAccess(d);
      panels.equipe.replaceChildren(teamCard(d));
      panels.journal.replaceChildren(logCard(d.logs));
      roleTag.textContent = d.role === "founder" ? "Fondateur" : "Admin";
      msg.remove();
      say(done || "");
    }, function (e) {
      if (msg.isConnected) msg.replaceWith(msg = h("p", { class: "staff-empty", text: e.message }));
      fail(e);
    });
  }

  build();
  var search = searchCard();
  load();
  api("/api/me").then(function (me) {
    var u = me.user;
    userSlot.replaceChildren(u.avatar
      ? h("img", { class: "dash-avatar", alt: "", referrerpolicy: "no-referrer", src: "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=64" })
      : h("span", { class: "dash-avatar", "aria-hidden": "true", text: (u.username || "?").charAt(0).toUpperCase() }),
      h("div", { class: "txt" }, h("strong", { text: u.username }), h("span", { text: "Équipe Ozone Groupe" })));
    userSlot.hidden = false;
  }, function () {   });
})();
