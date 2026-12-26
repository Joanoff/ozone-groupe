(function () {
  "use strict";
  // [clair, moyen, foncé, pictogramme] : chaque badge reprend l'anneau chromé du logo Ozone.
  var LOOK = {
    team: ["#ffffff", "#a9adb5", "#17181c", '<path d="M60 38l6 14 15 1.5-11.5 10 3.5 15L60 70.5 47 78.5l3.5-15L39 53.5l15-1.5z"/>'],
    welcome: ["#d9fff3", "#2fd3a6", "#06503f", '<path d="M42 61l12 12 24-27"/>'],
    identity: ["#dcebff", "#4d8dff", "#0c2a72", '<circle cx="60" cy="49" r="11"/><path d="M41 81c2-24 36-24 38 0"/>'],
    playlist: ["#f1e2ff", "#a96cf5", "#35106b", '<path d="M54 76V42l24-5v33"/><circle cx="47" cy="76" r="7"/><circle cx="71" cy="70" r="7"/>'],
    dj: ["#ffe1ee", "#f4579b", "#6d0c37", '<circle cx="60" cy="60" r="23"/><circle cx="60" cy="60" r="5"/><path d="M60 46a14 14 0 0 1 14 14"/>'],
    pilot: ["#ffead6", "#ff9142", "#6e2a04", '<path d="M40 74l-3-32 14 13 9-19 9 19 14-13-3 32z"/>'],
    loyal: ["#ffdcd6", "#ff5a47", "#6c0b07", '<path d="M62 36c4 14 18 17 17 32a19 19 0 0 1-38 0c0-10 7-15 10-21 2 7 5 9 8 10 3-6 4-13 3-21z"/>']
  };
  // Anneau : contour extérieur puis trou central.
  var RING = "M41 17h38c21 0 38 17 38 38v8c0 21-17 38-38 38H41C20 101 3 84 3 63v-8c0-21 17-38 38-38zM46 37c-10 0-18 8-18 18v8c0 10 8 18 18 18h28c10 0 18-8 18-18v-8c0-10-8-18-18-18z";
  var n = 0;
  function medal(id) {
    var l = LOOK[id] || LOOK.welcome, g = "bdg" + (++n);
    function stops(list) { return list.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"/>'; }).join(""); }
    function ring(extra) { return '<path fill-rule="evenodd" d="' + RING + '" ' + extra + "/>"; }
    return '<svg class="bdg-medal" viewBox="0 0 120 120" aria-hidden="true"><defs>' +
      // Reflets « métal liquide » en bandes diagonales.
      '<linearGradient id="' + g + 'f" x1="0" y1="0" x2="1" y2="1">' + stops([[0, l[1]], [.18, l[0]], [.38, l[2]], [.56, l[1]], [.68, l[0]], [.84, l[2]], [1, l[1]]]) + "</linearGradient>" +
      '<linearGradient id="' + g + 'e" x1="0" y1="0" x2="0" y2="1">' + stops([[0, "#fff"], [.5, l[1]], [1, l[2]]]) + "</linearGradient></defs>" +
      // Épaisseur, face, puis arête éclairée pour le relief.
      ring('fill="' + l[2] + '" transform="translate(0 7)"') + ring('fill="url(#' + g + 'f)"') +
      ring('fill="none" stroke="url(#' + g + 'e)" stroke-width="2.5"') +
      '<g transform="translate(60 59) scale(.75) translate(-60 -60)" fill="none" stroke="' + l[1] + '" stroke-width="8" stroke-linecap="round" stroke-linejoin="round">' + l[3] + "</g></svg>";
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function link(href, text) { var a = el("a", "bdg-link", text); a.href = href; return a; }
  function card(b) {
    var c = el("li", "bdg-card" + (b.earned ? " on" : "") + (b.id === "team" ? " team" : ""));
    c.innerHTML = medal(b.id);
    var t = el("div", "bdg-txt");
    t.append(el("h3", "", b.name), el("p", "", b.task));
    if (b.earned) t.append(el("span", "bdg-state", "Obtenu"));
    else if (b.value === null) t.append(el("span", "bdg-state", "Progression indisponible pour le moment"));
    else if (b.id === "team") t.append(el("span", "bdg-state", "Réservé à l'équipe"));
    else {
      var p = el("progress"); p.max = b.goal; p.value = b.value; p.setAttribute("aria-label", b.name);
      t.append(p, el("span", "bdg-state", b.value + " / " + b.goal));
    }
    c.append(t);
    return c;
  }
  // Petits badges façon Discord : le nom s'affiche au survol, au clavier ou au toucher.
  function mini(list) {
    var u = el("ul", "bdg-mini");
    u.setAttribute("aria-label", "Badges obtenus");
    list.forEach(function (b) {
      var li = el("li"), btn = el("button");
      btn.type = "button"; btn.setAttribute("aria-label", b.name);
      btn.innerHTML = medal(b.id);
      var tip = el("span", "bdg-tip", b.name); tip.setAttribute("aria-hidden", "true");
      btn.onclick = function () { btn.focus(); };
      li.append(btn, tip); u.append(li);
    });
    return u;
  }
  function section(title, list) {
    var s = el("section", "bdg-sec"), u = el("ul", "bdg-rows");
    list.forEach(function (b) {
      var li = el("li", b.earned ? "on" : ""), t = el("div");
      li.innerHTML = medal(b.id);
      t.append(el("h3", "", b.name), el("p", "", b.task));
      if (!b.earned && b.value !== null) {
        var p = el("progress"); p.max = b.goal; p.value = b.value; p.setAttribute("aria-label", b.name);
        t.append(p, el("span", "bdg-state", b.value + " / " + b.goal));
      }
      li.append(t); u.append(li);
    });
    s.append(el("h2", "", title), u);
    return s;
  }
  function grid(list) { var u = el("ul", "bdg-grid"); list.forEach(function (b) { u.append(card(b)); }); return u; }
  function share(id, box) {
    var url = location.origin + "/dashboard/profil/" + id;
    var b = el("button", "bdg-link", "Partager mon profil"); b.type = "button";
    function show() { var i = el("input", "bdg-link"); i.readOnly = true; i.value = url; i.setAttribute("aria-label", "Lien de mon profil"); box.append(i); i.select(); }
    b.onclick = function () {
      if (navigator.share) return navigator.share({ title: "Mon profil Ozone", url: url }).catch(function () {});
      if (!navigator.clipboard) return show();
      navigator.clipboard.writeText(url).then(function () { b.textContent = "Lien copié"; }, show);
    };
    return b;
  }
  function load(root, draw, id) {
    // Le même squelette animé que le reste du dashboard.
    var wait = el("div", "sk-wrap sk-flat");
    wait.setAttribute("role", "status"); wait.setAttribute("aria-label", "Chargement");
    wait.innerHTML = ["sk-title", "sk-line", "sk-card", "sk-card sk-short"].map(function (c) { return '<div class="sk ' + c + '"></div>'; }).join("");
    root.replaceChildren(wait);
    fetch("/api/me?view=badges" + (id ? "&id=" + encodeURIComponent(id) : ""), { credentials: "same-origin" }).then(function (r) {
      if (r.status === 401) { location.replace("/login"); return null; }
      if (r.status === 404 && id) { root.replaceChildren(el("p", "bdg-muted", "Ce profil est privé ou n'existe pas."), link("/", "Retour au site")); return null; }
      if (!r.ok) throw new Error();
      return r.json();
    }).then(function (d) { if (d) draw(d); }).catch(function () {
      var retry = el("button", "bdg-link", "Réessayer"); retry.type = "button"; retry.onclick = function () { load(root, draw, id); };
      root.replaceChildren(el("p", "bdg-muted", "Impossible de charger les badges."), retry);
    });
  }
  function view(root) {
    load(root, function (d) {
      var got = d.badges.filter(function (b) { return b.earned; }).length;
      var head = el("header", "bdg-head"), t = el("div");
      t.append(el("h1", "", "Badges"), el("p", "bdg-muted", got + " obtenus sur " + d.badges.length + ". Accomplis les tâches pour débloquer les autres."));
      head.append(t, link("/dashboard/profil", "Voir mon profil"), link("/dashboard", "Retour au dashboard"));
      root.replaceChildren(head, grid(d.badges));
    });
  }
  function profile(root) {
    var m = location.pathname.match(/^\/dashboard\/profil\/(\d+)/);
    load(root, function (d) {
      if (d.mine) history.replaceState(null, "", "/dashboard/profil/" + d.user.id);
      var u = d.user, got = d.badges.filter(function (b) { return b.earned; });
      var head = el("header", "bdg-profile"), img = el("img"), t = el("div", "bdg-id"), row = el("div", "bdg-name");
      img.alt = ""; img.src = u.avatar ? "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=256" : "https://cdn.discordapp.com/embed/avatars/0.png";
      row.append(el("h1", "", u.username));
      if (got.length) row.append(mini(got));
      t.append(row, el("p", "bdg-muted", u.role === "founder" ? "Fondateur d'Ozone" : u.role ? "Équipe Ozone" : "Membre"),
        el("p", "", got.length + " badges sur " + d.total));
      var total = el("progress", "bdg-total"); total.max = d.total; total.value = got.length; total.setAttribute("aria-label", "Badges obtenus");
      t.append(total);
      var photo = el("span", "ozd");
      photo.append(img);
      if (u.decoration) { var frame = el("img", "ozd-frame"); frame.alt = ""; frame.src = u.decoration; photo.append(frame); }
      head.append(photo, t);
      var nav = el("nav", "bdg-head"); nav.append(el("span"));
      if (d.mine) {
        t.append(el("p", "bdg-muted", d.public ? "Profil public : toute personne avec le lien peut le voir." : "Profil privé : toi seul peux le voir."));
        nav.append(d.public ? share(u.id, nav) : link("/dashboard/parametres", "Rendre mon profil public"));
        if (d.public) nav.append(link("/dashboard/parametres", "Confidentialité"));
        nav.append(link("/dashboard/badges", "Toutes les tâches"), link("/dashboard", "Dashboard"));
      } else nav.append(link("/", "Découvrir Ozone"));
      var sheet = el("article", "bdg-sheet"), body = el("div", "bdg-body");
      // Le badge d'équipe ne se gagne pas : il n'apparaît pas dans les badges à débloquer.
      var todo = d.badges.filter(function (b) { return !b.earned && b.id !== "team"; });
      if (got.length) body.append(section("Badges obtenus", got));
      else body.append(el("p", "bdg-muted", "Aucun badge pour le moment."));
      if (todo.length) body.append(section("À débloquer", todo));
      sheet.append(el("div", "bdg-banner"), head, nav, body);
      root.replaceChildren(sheet);
    }, m && m[1]);
  }
  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (k === "text") e.textContent = v;
      else if (k.indexOf("on") === 0) e.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) e.setAttribute(k === "class" ? "class" : k, v === true ? "" : v);
    });
    [].slice.call(arguments, 2).forEach(function (c) { if (c) e.append(c); });
    return e;
  }
  // Même barre que le dashboard. Les visiteurs non connectés ne la voient pas.
  var BAR_KEY = "ozone_bar";
  function bar(root) {
    var shown = null;
    function draw(me) {
      var key = JSON.stringify(me);
      if (key === shown) return;
      shown = key;
      if (!me.user || !window.OzoneAccount) {
        root.replaceChildren(h("div", { class: "dash-bar" }, h("div", { class: "dash-bar-r" }, h("a", { class: "btn btn-ghost btn-sm", href: "/login", text: "Se connecter" }))));
        return;
      }
      var u = me.user, pic = h("img", { class: "dash-avatar", alt: "", src: u.avatar ? "https://cdn.discordapp.com/avatars/" + u.id + "/" + u.avatar + ".png?size=64" : "https://cdn.discordapp.com/embed/avatars/0.png" });
      if (u.decoration) pic = h("span", { class: "ozd" }, pic, h("img", { class: "ozd-frame", alt: "", src: u.decoration }));
      var menu = window.OzoneAccount.menu({
        h: h, avatar: pic,
        icon: function (p) { var s = h("span", {}); s.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + "</svg>"; return s; },
        open: function () { location.href = "/dashboard/parametres"; },
        badges: function () { location.href = "/dashboard/badges"; },
        logout: function () { fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).then(function () { try { localStorage.removeItem(BAR_KEY); } catch (x) {} location.href = "/login"; }); }
      });
      root.replaceChildren(h("div", { class: "dash-bar" }, h("div", { class: "dash-bar-r" }, me.admin ? h("a", { class: "btn btn-ghost btn-sm", href: "/admin", text: "Panel admin" }) : null, menu)));
    }
    // Affichage immédiat avec la dernière version connue, puis mise à jour.
    try { var saved = JSON.parse(localStorage.getItem(BAR_KEY)); if (saved && saved.user) draw(saved); } catch (x) {}
    fetch("/api/me?view=bar", { credentials: "same-origin" }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (me) {
      try { if (me.user) localStorage.setItem(BAR_KEY, JSON.stringify(me)); else localStorage.removeItem(BAR_KEY); } catch (x) {}
      draw(me);
    }).catch(function () {});
  }
  window.OzoneBadges = { view: view, profile: profile, bar: bar };
})();
