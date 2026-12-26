(function () {
  "use strict";
  var P = {
    badge: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14 7 22l5-3 5 3-1.5-8"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    system: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 15H6L5 6M10 11v6M14 11v6"/>',
    save: '<path d="M5 3h11l5 5v13H3V3zM7 3v5h8V3M7 21v-7h10v7"/>'
  };
  var ACTIONS = { login: "Connexion", logout: "Déconnexion", profile: "Compte modifié", export: "Données exportées", signout_others: "Autres appareils déconnectés" };

  function menu(o) {
    var h = o.h;
    function ic(k) { return o.icon(P[k]); }
    var panel = h("div", { class: "um-panel", hidden: true });
    var btn = h("button", { class: "um-btn", type: "button", "aria-label": "Menu du compte", "aria-expanded": "false" }, o.avatar);
    var box = h("div", { class: "um" }, btn, panel);
    function close() { panel.hidden = true; btn.setAttribute("aria-expanded", "false"); document.removeEventListener("click", outside); document.removeEventListener("keydown", esc); }
    function outside(e) { if (!box.contains(e.target)) close(); }
    function esc(e) { if (e.key === "Escape") close(); }
    btn.addEventListener("click", function () {
      if (!panel.hidden) return close();
      panel.hidden = false; btn.setAttribute("aria-expanded", "true");
      document.addEventListener("click", outside); document.addEventListener("keydown", esc);
    });
    panel.append(
      h("button", { class: "um-item", type: "button", onclick: function () { close(); o.open(); } }, ic("user"), h("span", { text: "Paramètres" })),
      h("button", { class: "um-item", type: "button", onclick: function () { close(); o.badges(); } }, ic("badge"), h("span", { text: "Badges" })),
      h("a", { class: "um-item", href: "/dashboard/profil" }, ic("user"), h("span", { text: "Mon profil" })),
      h("button", { class: "um-item", type: "button", onclick: function () { close(); o.logout(); } }, ic("out"), h("span", { text: "Déconnexion" })));
    return box;
  }

  function view(o) {
    var h = o.h, data = null, tab = "compte", form = {};
    var url = "/api/me?view=account";
    var content = h("div", { class: "ac-body" }, h("div", { class: "sk-wrap sk-flat ac-wait", role: "status", "aria-label": "Chargement" }, ["sk-title", "sk-line", "sk-card", "sk-card sk-short"].map(function (c) { return h("div", { class: "sk " + c }); })));
    function iconBtn(k, label, cls, fn) {
      var b = h("button", { class: "ac-ic " + cls, type: "button", title: label, "aria-label": label, onclick: fn });
      b.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + P[k] + "</svg>";
      return b;
    }
    var saveBtn = iconBtn("save", "Enregistrer", "primary", save);
    saveBtn.disabled = true;
    var tabs = [["compte", "Compte"], ["activite", "Activité"], ["donnees", "Mes données"]].map(function (t) {
      return h("button", { type: "button", "data-tab": t[0], text: t[1], onclick: function () { show(t[0]); } });
    });
    o.root.replaceChildren(h("section", { class: "ac" },
      h("header", { class: "ac-head" }, h("h1", { text: "Paramètres" }),
        h("div", {}, iconBtn("back", "Retour", "", o.back), iconBtn("trash", "Supprimer mes données", "danger", function () { if (data) show("donnees"); }), saveBtn)),
      h("div", { class: "ac-card" }, h("nav", { class: "ac-tabs" }, tabs[0], tabs[1], tabs[2]), content)));

    function date(ts) {
      if (!ts) return "—";
      return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: data.profile.timezone }).format(ts * 1000);
    }
    function field(label, el) { return h("label", { class: "ac-field" }, h("span", { text: label + " *" }), el); }
    function post(body) { return o.api(url, body); }
    function save() {
      if (!form.username.reportValidity() || !form.email.reportValidity()) return;
      saveBtn.disabled = true;
      post({ action: "save", username: form.username.value, email: form.email.value, timezone: form.timezone.value }).then(function (d) {
        data = d; o.saved(d.profile.username); o.toast("Compte enregistré"); show(tab);
      }, o.fail).finally(function () { saveBtn.disabled = false; });
    }
    function build() {
      var p = data.profile;
      var zones = Intl.supportedValuesOf ? Intl.supportedValuesOf("timeZone") : ["Europe/Paris"];
      if (zones.indexOf("UTC") < 0) zones = ["UTC"].concat(zones);
      if (zones.indexOf(p.timezone) < 0) zones.push(p.timezone);
      form.username = h("input", { type: "text", required: true, minlength: 2, maxlength: 32 });
      form.email = h("input", { type: "email", required: true, maxlength: 254, autocomplete: "email" });
      form.timezone = h("select", {}, zones.map(function (z) { return h("option", { value: z, text: z }); }));
      form.username.value = p.username; form.email.value = p.email; form.timezone.value = p.timezone;
    }
    function visibility() {
      var sel = h("select", { "aria-label": "Visibilité du profil" }, h("option", { value: "0", text: "Privé" }), h("option", { value: "1", text: "Public" }));
      sel.value = data.public ? "1" : "0";
      sel.addEventListener("change", function () {
        sel.disabled = true;
        post({ action: "visibility", public: sel.value === "1" }).then(function (d) {
          data = d; show(tab); o.toast(d.public ? "Profil public" : "Profil privé");
        }, function (e) { sel.disabled = false; sel.value = data.public ? "1" : "0"; o.fail(e); });
      });
      return sel;
    }
    function show(t) {
      tab = t;
      if (!data) return;
      tabs.forEach(function (b) { b.setAttribute("aria-current", String(b.getAttribute("data-tab") === t)); });
      saveBtn.hidden = t !== "compte";
      if (t === "compte") content.replaceChildren(
        field("Nom d'utilisateur", form.username), field("E-mail", form.email), field("Fuseau horaire", form.timezone),
        h("p", { class: "ac-muted", text: "La connexion reste gérée par Discord. Ces informations ne modifient pas ton compte Discord." }),
        h("h2", { text: "Confidentialité du profil" }),
        visibility(),
        h("p", { class: "ac-muted", text: data.public ? "Ton nom, ton avatar, ton rôle et tes badges sont visibles par toute personne ayant le lien." : "Toi seul peux voir ton profil." }),
        h("a", { class: "ac-btn", href: "/dashboard/profil", text: data.public ? "Voir et partager mon profil" : "Voir mon profil" }),
        h("h2", { text: "Appareils connectés" }),
        h("ul", { class: "ac-list" }, data.sessions.map(function (s) {
          return h("li", {}, h("strong", { text: s.device + (s.current ? " · Cet appareil" : "") }), h("span", { text: "Dernière activité : " + date(s.seenAt) + " · Connecté le " + date(s.createdAt) }));
        })),
        data.sessions.length > 1 ? h("button", { class: "ac-btn danger", type: "button", text: "Déconnecter les autres appareils", onclick: function () {
          post({ action: "signout_others" }).then(function (d) { data = d; show(tab); o.toast("Autres appareils déconnectés"); }, o.fail);
        } }) : "");
      else if (t === "activite") content.replaceChildren(
        h("h2", { text: "Dernières activités" }),
        data.activity.length ? h("ul", { class: "ac-list" }, data.activity.map(function (a) {
          return h("li", {}, h("strong", { text: ACTIONS[a.action] || a.action }), h("span", { text: date(a.at) + " · " + a.device }));
        })) : h("p", { class: "ac-muted", text: "Aucune activité enregistrée pour le moment." }));
      else {
        var confirm = h("input", { type: "text", placeholder: "SUPPRIMER", "aria-label": "Écris SUPPRIMER pour confirmer" });
        var del = h("button", { class: "ac-btn danger", type: "button", text: "Supprimer définitivement", disabled: true, onclick: function () {
          del.disabled = true;
          post({ action: "delete", confirm: confirm.value }).then(o.deleted, function (e) { del.disabled = false; o.fail(e); });
        } });
        confirm.addEventListener("input", function () { del.disabled = confirm.value !== "SUPPRIMER"; });
        content.replaceChildren(
          h("h2", { text: "Exporter mes données" }),
          h("p", { class: "ac-muted", text: "Télécharge un fichier JSON : compte, serveurs, playlists, appareils, activité et données Devcenter." }),
          h("button", { class: "ac-btn", type: "button", text: "Exporter", onclick: function () {
            post({ action: "export" }).then(function (d) {
              var a = h("a", { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })), download: "mes-donnees-ozone.json" });
              document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
            }, o.fail);
          } }),
          h("h2", { text: "Supprimer mes données" }),
          h("p", { class: "ac-muted", text: "Irréversible : ton profil, ton activité, tes connexions et TOUTES tes playlists, sur tous les serveurs, seront effacés. Le journal d'administration et les réglages des serveurs sont conservés. Écris SUPPRIMER pour confirmer." }),
          confirm, del);
      }
    }
    o.api(url).then(function (d) { data = d; build(); saveBtn.disabled = false; show("compte"); },
      function (e) { content.replaceChildren(h("p", { class: "ac-muted", role: "alert", text: e.message || "Paramètres indisponibles." })); });
  }

  window.OzoneAccount = { menu: menu, view: view };
})();
