(function () {
  "use strict";
  // [forme, couleur claire, couleur foncée, pictogramme]
  var HEX = "M60 6 107 33v54L60 114 13 87V33z", SHIELD = "M60 6 106 22v36c0 29-20 47-46 57C34 105 14 87 14 58V22z",
    ROUND = "M60 8a52 52 0 1 1 0 104 52 52 0 0 1 0-104z", DIAMOND = "M60 5 115 60 60 115 5 60z",
    STAR = "M60 3 75 17l20-3 4 20 18 10-9 18 9 18-18 10-4 20-20-3-15 14-15-14-20 3-4-20L3 80l9-18-9-18 18-10 4-20 20 3z";
  var LOOK = {
    team: [STAR, "#ffe59a", "#c8860d"],
    welcome: [ROUND, "#7ee8c7", "#0f8f72", '<path d="M44 62l11 11 22-25"/>'],
    identity: [SHIELD, "#9cc8ff", "#2b5fd0", '<circle cx="60" cy="50" r="11"/><path d="M41 82c2-24 36-24 38 0"/>'],
    playlist: [HEX, "#d9b3ff", "#7a35c9", '<path d="M54 76V42l24-5v33"/><circle cx="47" cy="76" r="7"/><circle cx="71" cy="70" r="7"/>'],
    dj: [DIAMOND, "#ffb0cf", "#c92a6d", '<circle cx="60" cy="60" r="23"/><circle cx="60" cy="60" r="5"/><path d="M60 46a14 14 0 0 1 14 14"/>'],
    pilot: [SHIELD, "#ffc59a", "#c9551c", '<path d="M40 74l-3-32 14 13 9-19 9 19 14-13-3 32z"/>'],
    loyal: [HEX, "#ff9d8f", "#b7261f", '<path d="M62 36c4 14 18 17 17 32a19 19 0 0 1-38 0c0-10 7-15 10-21 2 7 5 9 8 10 3-6 4-13 3-21z"/>']
  };
  var n = 0;
  function medal(id) {
    var l = LOOK[id] || LOOK.welcome, g = "bdg" + (++n);
    var art = id === "team"
      ? '<circle cx="60" cy="60" r="33" fill="#0b0b0b"/><image href="/assets/logo.png" x="38" y="38" width="44" height="44"/>'
      : '<g fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' + l[3] + "</g>";
    return '<svg class="bdg-medal" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop stop-color="' + l[1] + '"/><stop offset="1" stop-color="' + l[2] + '"/></linearGradient></defs>' +
      '<path d="' + l[0] + '" fill="url(#' + g + ')"/><path d="' + l[0] + '" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2" transform="translate(9 9) scale(.85)"/>' + art + "</svg>";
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
  window.OzoneBadges = { view: view, profile: profile };
})();
