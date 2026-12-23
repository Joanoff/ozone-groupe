/* Cloche de notifications. S'installe toute seule dans l'en-tête du site, du dashboard et du panel admin.
   Aucun innerHTML avec des données : les noms viennent des utilisateurs. */
(function () {
  "use strict";
  var items = [], connected = false, wrap, btn, badge, panel;
  // Icônes au trait, dans le même style que le reste du site (contenu fixe : aucune donnée utilisateur).
  var ICONS = {
    cloche: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 15 6 9M10 21h4"/>',
    assistance: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="m5.6 5.6 3.9 3.9m5 5 3.9 3.9m0-12.8-3.9 3.9m-5 5-3.9 3.9"/>',
    partenaire: '<path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2l-3.9-3.9a2 2 0 0 0-2.8 0l-.9.9a1.4 1.4 0 0 1-2-2l2.8-2.8a5.8 5.8 0 0 1 7.1-.9l.5.3a2 2 0 0 0 1.4.3L21 6"/><path d="m21 5 1 9h-2M3 5 2 14l6.5 6.5a1.4 1.4 0 0 0 2-2M3 6h8"/>',
    collaborateur: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M22 11h-6"/>',
    bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 4v4M9 13v1M15 13v1"/>',
    annonce: '<path d="m3 11 18-5v12L3 13v-2Z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || ICONS.cloche) + "</svg>";
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function build() {
    btn = el("button", "theme-btn notif-btn");
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = svg("cloche");
    badge = el("span", "notif-badge");
    btn.appendChild(badge);
    wrap = el("div", "notif");
    wrap.appendChild(btn);
    panel = el("div", "notif-panel");
    panel.hidden = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Notifications");
    document.body.appendChild(panel);

    btn.addEventListener("click", function () { toggle(panel.hidden); });
    document.addEventListener("click", function (e) { if (!panel.contains(e.target) && !wrap.contains(e.target)) toggle(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") toggle(false); });
  }

  // Le dashboard reconstruit son en-tête à chaque onglet : on replace la cloche dès qu'elle disparaît.
  function mount() {
    var target = document.querySelector(".dash-top-r, .dash-bar-r, .site-header .nav-cta");
    if (!target || wrap.parentNode === target) return;
    target.insertBefore(wrap, target.querySelector(".theme-btn:not(.notif-btn), #navToggle"));
  }

  function paint() {
    var n = items.filter(function (x) { return x.unread; }).length;
    badge.textContent = n > 9 ? "9+" : String(n);
    badge.hidden = !n;
    btn.setAttribute("aria-label", n ? "Notifications, " + n + " non lues" : "Notifications");

    panel.replaceChildren(el("h2", "notif-title", "Notifications"));
    if (!items.length) return panel.appendChild(el("p", "notif-empty", "Rien de nouveau pour le moment."));
    var list = el("ul");
    items.forEach(function (x) {
      var row = el(x.url ? "a" : "div", "notif-item" + (x.unread ? " unread" : ""));
      if (x.url) {
        row.href = x.url;
        if (x.url.charAt(0) !== "/") { row.target = "_blank"; row.rel = "noopener noreferrer"; }
      }
      var body = el("span", "notif-body");
      body.appendChild(el("strong", "", x.title));
      if (x.message) body.appendChild(el("span", "", x.message));
      var date = new Date(x.at * 1000).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
      body.appendChild(el("small", "", (x.guild ? x.guild + " · " : "") + date));
      var icon = el("span", "notif-icon");
      icon.innerHTML = svg(x.type);
      row.appendChild(icon);
      row.appendChild(body);
      var li = el("li");
      li.appendChild(row);
      list.appendChild(li);
    });
    panel.appendChild(list);
  }

  function toggle(open) {
    if (open === !panel.hidden) return;
    panel.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (!open) {   // à la fermeture, tout ce qui a été affiché passe en « lu »
      items.forEach(function (x) { x.unread = false; });
      return paint();
    }
    var top = btn.getBoundingClientRect().bottom + 8;
    panel.style.top = top + "px";
    panel.style.maxHeight = Math.max(200, window.innerHeight - top - 12) + "px";
    if (items.length && items.some(function (x) { return x.unread; })) {
      fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "notif_read", last: items[0].id }) })
        .catch(function () { /* réessayé à la prochaine ouverture */ });
      badge.hidden = true;
    }
  }

  function load() {
    if (document.hidden || (panel && !panel.hidden)) return;
    fetch("/api/admin?view=notifs")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        connected = !d.guest;
        if (!connected) { if (wrap) { toggle(false); wrap.remove(); } return; }   // pas de cloche sans connexion
        if (!wrap) {
          build();
          new MutationObserver(function () { if (connected) mount(); }).observe(document.body, { childList: true, subtree: true });
        }
        items = d.items;
        paint();
        mount();
      })
      .catch(function () { /* hors ligne : on réessaie plus tard */ });
  }

  load();
  setInterval(load, 60000);
  document.addEventListener("visibilitychange", load);
})();
