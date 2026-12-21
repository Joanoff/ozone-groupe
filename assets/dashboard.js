/* Ozone Groupe ™ — Dashboard Player 1 */
(function () {
  "use strict";

  var PLAYER_ID = "1565321668660953139"; // application Discord de Player 1
  var PLAYER2_ID = "1565374947805892608"; // application Discord de Player 2
  var PROTECT_ID = "1565475547096817674"; // application Discord de Protect
  // Bots musique pilotables. `flag` = champ de /api/me qui dit s'il est présent sur le serveur (false = absent, null = inconnu).
  var BOTS = [{ id: PLAYER_ID, name: "Player 1", flag: "bot" }, { id: PLAYER2_ID, name: "Player 2", flag: "p2" }];
  function botName(id) { for (var i = 0; i < BOTS.length; i++) if (BOTS[i].id === id) return BOTS[i].name; return "Player 1"; }
  var INVITE = "https://discord.com/oauth2/authorize?client_id=" + PLAYER_ID;
  var INVITE_PROTECT = "https://discord.com/oauth2/authorize?client_id=" + PROTECT_ID;
  var DEVCENTER_ID = "1584149702289661982"; // application Discord de Devcenter
  var INVITE_DC = "https://discord.com/oauth2/authorize?client_id=" + DEVCENTER_ID;
  // Bots qui ont leur propre section : nom + lien d'ajout. « absent » = le site sait que le bot n'est pas sur le serveur.
  var KINDS = { p1: { name: "Player 1", invite: INVITE }, pr: { name: "Protect", invite: INVITE_PROTECT }, dc: { name: "Devcenter", invite: INVITE_DC } };
  function absentFor(g, kind) { return kind === "p1" ? (g.bot === false && g.p2 !== true) : kind === "pr" ? g.protect === false : g.dc === false; }
  // Mêmes couleurs que BAR_PRESETS dans cogs/musique.py
  var PRESETS = [
    ["Rose", 0xFF6B9D], ["Rouge", 0xEF4444], ["Orange", 0xF97316], ["Jaune", 0xFACC15], ["Vert", 0x22C55E],
    ["Cyan", 0x06B6D4], ["Bleu", 0x3B82F6], ["Violet", 0x8B5CF6], ["Blanc", 0xF1F5F9]
  ];
  var DEF1 = 0xFF6B9D, DEF2 = 0x8B5CF6; // dégradé par défaut (rose → violet)

  var view = document.getElementById("view");
  var sub = document.getElementById("dashSub");
  var state = { me: null, guild: null, data: null, tab: "overview", pid: null, range: 30, botId: PLAYER_ID };
  var toastTimer;
  var live = { poll: null, tick: null, st: null, players: null, at: 0, chosen: false };

  function stopLive() {
    clearInterval(live.poll); clearInterval(live.tick);
    live.poll = live.tick = null; live.st = null; live.players = null;
    if (live.es) { live.es.close(); live.es = null; }
    if (live.vis) { document.removeEventListener("visibilitychange", live.vis); live.vis = null; }
  }


  /* ---------- Écran de chargement ---------- */
  // Barre ≈ 2 s + 0,4 s de fondu ≈ 2,4 s au total (modifiable ici). Si le chargement est plus long, il attend ; jamais moins.
  // Pas de loader du tout pour un visiteur non connecté (voir <head> de dashboard/index.html).
  var LOADER_MS = 2000;
  var SEEN_KEY = "ozone-seen";
  var boot = (function () {
    var el = document.getElementById("boot");
    if (!el) return { done: function () {}, skip: function () {} };
    if (!document.documentElement.classList.contains("booting")) {   // visiteur jamais connecté : aucun écran de chargement
      el.remove();
      return { done: function () {}, skip: function () {} };
    }
    var fill = el.querySelector(".boot-fill"), pct = el.querySelector(".boot-pct"), msg = el.querySelector(".boot-msg");
    var STEPS = [[0, "Connexion à Discord…"], [0.25, "Chargement de tes serveurs…"], [0.5, "Synchronisation de Player 1…"],
      [0.75, "Préparation de ton dashboard…"], [0.93, "C'est presque prêt…"]];
    var t0 = performance.now(), ready = false, closed = false, step = -1;
    function close() {
      closed = true;
      fill.style.width = "100%"; pct.textContent = "100 %";
      el.classList.add("out");
      setTimeout(function () { el.remove(); document.documentElement.classList.remove("booting"); }, 400);
    }
    function skip() {   // pas connecté : on retire le loader tout de suite, sans attendre la fin de la barre
      if (closed) return;
      closed = true;
      el.remove(); document.documentElement.classList.remove("booting");
    }
    function frame(now) {
      if (closed) return;
      var p = Math.min((now - t0) / LOADER_MS, 1);
      var shown = ready ? p : Math.min(p, 0.97);
      fill.style.width = (shown * 100).toFixed(1) + "%";
      pct.textContent = Math.floor(shown * 100) + " %";
      var i = 0;
      STEPS.forEach(function (st, k) { if (shown >= st[0]) i = k; });
      if (p >= 1 && !ready && step !== 99) { step = 99; msg.textContent = "Encore un instant…"; }
      else if (step !== 99 && i !== step) { step = i; msg.textContent = STEPS[i][1]; }
      if (p >= 1 && ready) return close();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    return { done: function () { ready = true; }, skip: skip };
  })();

  function skeleton() {
    var wrap = h("div", { class: "sk-wrap", "aria-hidden": "true" });
    wrap.appendChild(h("div", { class: "sk sk-title" }));
    wrap.appendChild(h("div", { class: "sk sk-line" }));
    wrap.appendChild(h("div", { class: "sk sk-card" }));
    wrap.appendChild(h("div", { class: "sk sk-card sk-short" }));
    return wrap;
  }

  // Squelettes en forme du contenu à venir (remplacent les textes « Chargement… »)
  function sk(cls) { return h("div", { class: "sk " + cls }); }
  function skStats() {
    var w = h("div", { class: "sk-wrap sk-flat", "aria-hidden": "true" }), g = h("div", { class: "sk-stats" });
    for (var i = 0; i < 4; i++) g.appendChild(sk("sk-stat"));
    w.appendChild(g); w.appendChild(sk("sk-chart")); return w;
  }
  function skPanels() {
    var w = h("div", { class: "sk-wrap sk-flat", "aria-hidden": "true" });
    w.appendChild(sk("sk-card")); w.appendChild(sk("sk-card sk-short")); w.appendChild(sk("sk-card")); return w;
  }
  function skLive() {
    var w = h("div", { class: "sk-wrap sk-flat", "aria-hidden": "true" });
    w.appendChild(sk("sk-pill")); w.appendChild(sk("sk-hero")); return w;
  }
  // Remplace le contenu d'un conteneur ; si c'était un squelette, les nouveaux blocs apparaissent en fondu, l'un après l'autre.
  function swap(el, nodes) {
    var wasSk = !!el.querySelector(".sk");
    el.replaceChildren.apply(el, nodes);
    if (wasSk) { el.classList.add("loaded"); setTimeout(function () { el.classList.remove("loaded"); }, 1100); }
  }

  /* ---------- Utilitaires ---------- */

  // Construit un élément sans jamais passer par innerHTML (les noms/titres viennent des utilisateurs).
  function h(tag, attrs) {
    var el = document.createElement(tag);
    for (var k in (attrs || {})) {
      var v = attrs[k];
      if (v === false || v == null) continue;
      if (k === "class") el.className = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    (function add(list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c == null || c === false) continue;
        if (Array.isArray(c)) { add(c); continue; }
        if (typeof c === "string" || typeof c === "number") c = document.createTextNode(String(c));
        if (c && c.nodeType) el.appendChild(c);
      }
    })(Array.prototype.slice.call(arguments, 2));
    return el;
  }

  function toast(msg, isErr) {
    var t = document.getElementById("dashToast");
    if (!t) { t = h("div", { id: "dashToast", class: "dash-toast", role: "status" }); document.body.appendChild(t); }
    t.textContent = msg;
    t.className = "dash-toast show" + (isErr ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.className = "dash-toast" + (isErr ? " err" : ""); }, 3200);
  }

  function api(path, body) {
    var opts = body === undefined ? {} : {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
    };
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e = new Error(j.error || "Erreur " + r.status); e.status = r.status; throw e; }
        return j;
      });
    });
  }

  // Même dégradé que le bot : une seule couleur = version éclaircie de 30 % → couleur.
  function mixWhite(c) {
    var ch = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(function (v) { return Math.round(v + (255 - v) * 0.3); });
    return (ch[0] << 16) | (ch[1] << 8) | ch[2];
  }
  function hex(n) { return "#" + (n >>> 0).toString(16).padStart(6, "0").toUpperCase(); }
  function parseHex(s) { var m = /^#?([0-9a-f]{6})$/i.exec((s || "").trim()); return m ? parseInt(m[1], 16) : null; }

  function fmt(sec) {
    if (sec == null) return "";
    var hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    var p = function (x) { return String(x).padStart(2, "0"); };
    return hh ? hh + ":" + p(mm) + ":" + p(ss) : mm + ":" + p(ss);
  }
  // Durée lisible : « 1 h 12 min », « 45 min »
  function longDur(sec) {
    if (!sec) return "";
    var m = Math.round(sec / 60), hh = Math.floor(m / 60), mm = m % 60;
    return hh ? hh + " h" + (mm ? " " + String(mm).padStart(2, "0") + " min" : "") : Math.max(1, m) + " min";
  }
  function plural(n, one, many) { return n + " " + (n > 1 ? many : one); }
  // Pour les recherches : minuscules, sans accents
  function norm(x) { return String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }
  function sumDur(tracks) { return tracks.reduce(function (a, t) { return a + (t.duration || 0); }, 0); }
  function parseDuration(s) {
    s = (s || "").trim();
    if (!s) return null;
    var parts = s.split(":");
    if (parts.length > 3 || parts.some(function (x) { return !/^\d+$/.test(x); })) return NaN;
    return parts.reduce(function (acc, x) { return acc * 60 + Number(x); }, 0);
  }

  function avatar(kind, id, hash, label, square) {
    var cls = "dash-avatar" + (square ? " sq" : "");
    if (hash) {
      return h("img", {
        class: cls, alt: "", width: 40, height: 40, referrerpolicy: "no-referrer",
        src: "https://cdn.discordapp.com/" + kind + "/" + id + "/" + hash + ".png?size=64"
      });
    }
    return h("span", { class: cls, "aria-hidden": "true", text: (label || "?").charAt(0).toUpperCase() });
  }

  function busy(btn, fn) {
    btn.disabled = true;
    return Promise.resolve().then(fn).then(function (r) { btn.disabled = false; return r; },
      function (e) { btn.disabled = false; throw e; });
  }


  // Envoie un ordre au bot. Si la réponse tarde (recherche en cours), on suit l'ordre jusqu'au résultat.
  function order(payload) {
    var gid = state.guild.id;
    payload.guild = gid;
    payload.bot = state.botId;
    var botLabel = botName(state.botId);
    var slow = payload.action === "play" || payload.action === "pl_add" || payload.action === "playlist_play";
    var hint = slow ? setTimeout(function () { toast(botLabel + " s'en occupe…"); }, 1200) : null;
    function follow(id, tries) {
      return new Promise(function (resolve, reject) {
        setTimeout(function () {
          api("/api/command?guild=" + gid + "&id=" + id).then(function (c) {
            if (!c.done) return tries > 60 ? reject(new Error("Le bot n'a pas répondu à temps")) : follow(id, tries + 1).then(resolve, reject);
            c.ok ? resolve({ ok: true, message: c.message }) : reject(new Error(c.message));
          }, reject);
        }, 1000);
      });
    }
    return api("/api/control", payload).then(function (j) { return j.pending ? follow(j.id, 0) : j; })
      .then(function (r) { clearTimeout(hint); return r; }, function (e) { clearTimeout(hint); throw e; });
  }

  // Lien Spotify : le dashboard récupère « Artiste - Titre » (api/_lib/spotify.js) puis lance chaque titre comme une recherche.
  var SPOTIFY_URL = /^https?:\/\/(open\.)?spotify\.com\//i;
  function spotifyPlay(url, build) {
    return api("/api/command?guild=" + state.guild.id + "&spotify=" + encodeURIComponent(url)).then(function (r) {
      var list = r.tracks || [], i = 0, done = 0;
      if (!list.length) throw new Error("Aucun titre trouvé sur ce lien Spotify");
      function next() {
        if (i >= list.length) return Promise.resolve({ ok: true, message: done + " titre" + (done > 1 ? "s" : "") + " lancé" + (done > 1 ? "s" : "") + (r.name && list.length > 1 ? " depuis « " + r.name + " »" : "") });
        var t = list[i++];
        if (list.length > 1) toast("Spotify : " + i + " / " + list.length + " — " + t.query);
        return order(build ? build(t.query) : { action: "play", arg: t.query }).then(function () { done++; return next(); }, function (e) {
          if (e.status === 409 || e.status === 429 || e.status === 401 || done === 0 && i === list.length) throw e;   // bot absent / trop d'ordres : on s'arrête
          return next();   // un titre introuvable ne bloque pas les suivants
        });
      }
      return next();
    });
  }

  function fail(e) {
    if (e.status === 401) { state.me = null; return renderLogin(); }
    toast(e.message || "Erreur", true);
  }

  /* ---------- Écran de connexion ---------- */

  function renderLogin(errCode) {
    stopLive();
    setHero(true);
    state.me = null;
    sub.textContent = "Connecte-toi avec Discord pour gérer ta musique avec Player 1.";
    var messages = {
      refuse: "Connexion annulée.",
      etat: "La connexion a expiré, réessaie.",
      connexion: "Impossible de te connecter pour le moment, réessaie dans un instant."
    };
    document.getElementById("app").classList.add("in-login");
    if (location.pathname.replace(/\/+$/, "") !== "/dashboard/login") history.replaceState(null, "", "/dashboard/login" + location.search);
    var btn = h("a", { class: "btn btn-primary login-btn", href: "/api/auth/login" }, icon(IC.login, "ic"), "Continuer avec Discord");
    var check = '<path d="m5 12 5 5L20 7"/>';
    var perk = function (t, d) { return h("li", null, icon(check, "ic"), h("span", null, h("b", { text: t }), " ", d)); };
    var bar = function (cls) { return h("i", { class: "lp-bar " + cls }); };
    var peek = h("div", { class: "login-peek", "aria-hidden": "true" },
      h("div", { class: "lp-head" }, h("span", { class: "lp-dot" }), h("span", { text: "En lecture · Player 1" })),
      h("div", { class: "lp-now" }, h("span", { class: "lp-art" }, icon(IC.music || check, "ic")), h("div", null, h("b", { text: "Ton prochain titre" }), h("small", { text: "Contrôle la musique depuis le web" }))),
      h("div", { class: "lp-prog" }, bar("a")),
      h("div", { class: "lp-eq" }, bar("e1"), bar("e2"), bar("e3"), bar("e4"), bar("e5"), bar("e6"), bar("e7")));
    view.replaceChildren(h("div", { class: "login" },
      h("div", { class: "login-copy" },
        h("a", { class: "login-logo", href: "/", "aria-label": "Ozone Groupe" }, h("img", { src: "/assets/logo.svg", alt: "", width: "26", height: "26" }), h("span", { text: "Ozone Groupe ™" })),
        h("h1", null, "Ta musique,", h("br"), h("span", { class: "dim", text: "sous contrôle." })),
        h("p", { class: "lead", text: "Lance, mets en pause, gère la file d'attente et les playlists de Player 1 depuis ton navigateur." }),
        peek),
      h("div", { class: "login-col" },
        h("div", { class: "dash-card dash-login" },
          errCode && messages[errCode] ? h("div", { class: "dash-error", role: "alert", text: messages[errCode] }) : null,
          h("h2", { text: "Connexion" }),
          h("p", { text: "Connecte-toi avec ton compte Discord pour accéder à tes serveurs." }),
          btn,
          h("ul", { class: "login-perks" },
            perk("Lecture seule.", "Nous lisons ton identité et la liste de tes serveurs."),
            perk("Rien n'est publié", "sur ton compte."),
            perk("Déconnexion", "possible à tout moment.")),
          h("p", { class: "login-note" }, "Player 1 n'est pas encore sur ton serveur ? ", h("a", { href: "/ajouter" }, "Ajouter le bot"))),
        h("a", { class: "login-back", href: "/" }, "← Retour au site"))));
  }

  /* ---------- Liste des serveurs ---------- */

  /* ---------- Thème clair / sombre ---------- */
  // Le choix est mémorisé dans le navigateur (clé ozone-theme) ; un petit script dans <head> l'applique avant l'affichage.
  var THEME_KEY = "ozone-theme";
  function currentTheme() { return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  function paintThemeBtn(b) {
    var dark = currentTheme() === "dark", label = dark ? "Passer en mode clair" : "Passer en mode sombre";
    b.replaceChildren(icon(dark ? IC.sun : IC.moon));
    b.setAttribute("title", label); b.setAttribute("aria-label", label); b.setAttribute("aria-pressed", String(dark));
  }
  function applyTheme(t) {
    var changed = currentTheme() !== t;
    if (t === "dark") document.documentElement.setAttribute("data-theme", "dark"); else document.documentElement.removeAttribute("data-theme");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", t === "dark" ? "#0a0a0a" : "#ffffff");
    try { localStorage.setItem(THEME_KEY, t); } catch (e) { /* stockage bloqué : le choix vaut pour cette visite seulement */ }
    [].forEach.call(document.querySelectorAll(".theme-btn"), paintThemeBtn);
    // Les graphiques (SVG) gardent les couleurs du thème au moment où ils sont dessinés : on les redessine quand le thème change.
    if (changed && state.guild && state.data) renderGuild(true);
  }
  function themeBtn() {
    var b = h("button", { class: "theme-btn", type: "button", onclick: function () { applyTheme(currentTheme() === "dark" ? "light" : "dark"); } });
    paintThemeBtn(b);
    return b;
  }

  function userBar() {
    var u = state.me.user;
    return h("div", { class: "dash-bar" },
      h("div", { class: "who" }, avatar("avatars", u.id, u.avatar, u.username), h("strong", { text: u.username })),
      h("div", { class: "dash-bar-r" }, themeBtn(),
        h("button", {
          class: "btn btn-ghost btn-sm", type: "button", onclick: function (ev) {
            busy(ev.currentTarget, function () { return api("/api/auth/logout", {}); }).then(function () { try { localStorage.removeItem(SEEN_KEY); } catch (x) { /* rien */ } renderLogin(); }, fail);
          }
        }, "Se déconnecter"))
    );
  }

  function renderGuilds() {
    stopLive();
    setHero(true);
    state.guild = null; state.data = null;
    sub.textContent = "Choisis un serveur.";
    history.replaceState(null, "", "/dashboard");
    var gs = state.me.guilds;

    // Carte d'un serveur pour un bot donné. « absent » (false) = grisé avec un lien d'ajout ; « inconnu » (null) = traité comme présent.
    function guildCard(g, kind) {
      var p1 = kind === "p1", name = KINDS[kind].name, invite = KINDS[kind].invite;
      var absent = absentFor(g, kind);
      return h("button", {
        class: "dash-guild", type: "button", disabled: absent,
        onclick: function () { openGuild(g, p1 ? state.want : kind === "pr" ? "protect" : "dc"); }
      },
        avatar("icons", g.id, g.icon, g.name, true),
        h("span", { class: "txt" },
          h("span", { class: "name", text: g.name }),
          absent
            ? (g.manage
              ? h("span", { class: "meta" }, name + " absent · ", h("a", { href: invite, target: "_blank", rel: "noopener", onclick: function (e) { e.stopPropagation(); } }, "l'ajouter"))
              : h("span", { class: "meta", text: name + " absent" }))
            : h("span", { class: "meta", text: p1 ? (g.manage ? "Gérer" : "Ma musique") : kind === "pr" ? "Protection" : "Configuration" })));
    }
    function section(title, desc, kind, list) {
      var name = KINDS[kind].name;
      var grid = h("div", { class: "dash-guilds" });
      list.forEach(function (g) { grid.appendChild(guildCard(g, kind)); });
      return h("section", { class: "dash-gsec" },
        h("div", { class: "dash-gsec-h" },
          h("h2", { text: title }), h("span", { class: "count", text: String(list.length) }),
          h("a", { class: "dash-gsec-add", href: KINDS[kind].invite, target: "_blank", rel: "noopener" }, "+ Ajouter " + name)),
        h("p", { class: "hint", text: desc }),
        list.length ? grid : h("p", { class: "dash-muted", text: "Aucun de tes serveurs n'a " + name + " pour le moment." }));
    }

    var body;
    if (!gs.length) {
      body = h("div", { class: "dash-card" }, h("h2", { text: "Aucun serveur" }),
        h("p", { class: "hint", text: "Aucun de tes serveurs n'utilise Player 1, Protect ni Devcenter pour le moment." }));
    } else if (!gs.some(function (g) { return g.bot != null || g.protect != null || g.dc != null; })) {
      // Le site ne peut pas savoir où sont les bots (aucun token configuré) : liste unique, comme avant.
      var flat = h("div", { class: "dash-guilds" });
      gs.forEach(function (g) { flat.appendChild(guildCard(g, "p1")); });
      body = flat;
    } else {
      // Un serveur sans aucun des deux bots (gestionnaire seulement) apparaît grisé dans les deux sections, avec « l'ajouter ».
      var none = function (g) { return g.bot === false && g.p2 !== true && g.protect === false && g.dc === false && g.manage; };
      var withP1 = gs.filter(function (g) { return g.bot !== false || g.p2 === true || none(g); });
      var withProtect = gs.filter(function (g) { return g.manage && (g.protect !== false || none(g)); });
      var withDc = gs.filter(function (g) { return g.manage && (g.dc !== false || none(g)); });
      body = h("div", { class: "dash-gsecs" },
        section("Player 1", "Musique, playlists et statistiques.", "p1", withP1),
        withProtect.length || gs.some(function (g) { return g.manage; })
          ? section("Protect", "Modération et protection du serveur.", "pr", withProtect) : null,
        withDc.length || gs.some(function (g) { return g.manage; })
          ? section("Devcenter", "Modération, sécurité, niveaux, tickets, giveaways et plus encore.", "dc", withDc) : null);
    }
    view.replaceChildren(userBar(), body);
  }

  /* ---------- Serveur sélectionné ---------- */

  // Adresses : /dashboard/<onglet>/<id du serveur>  (l'ancien format /dashboard/<onglet>#<id> reste lu)
  var SLUG = { overview: "vue-ensemble", live: "direct", trending: "du-moment", playlists: "playlists", settings: "reglages", protect: "protection", dc: "devcenter", dcmod: "dc-moderation", dcsec: "dc-securite", dccom: "dc-communaute", dctk: "dc-tickets", embed: "createur-embed" };
  var TAB_OF = {};
  Object.keys(SLUG).forEach(function (k) { TAB_OF[SLUG[k]] = k; });
  // Onglets réservés aux gestionnaires du serveur.
  var MANAGE_ONLY = { overview: 1, settings: 1, protect: 1, dc: 1, dcmod: 1, dcsec: 1, dccom: 1, dctk: 1 };
  function allowed(g, tab) { return tab && SLUG[tab] && (g.manage || !MANAGE_ONLY[tab]); }
  function pathFor(g, tab) { return "/dashboard/" + SLUG[tab] + "/" + g.id; }

  // Quel bot faut-il pour un onglet ? Statistiques et musique : Player 1 ; Protection : Protect ; Créateur d'embed : aucun.
  // Renvoie « p1 » / « pr » si ce bot est connu comme absent du serveur, sinon null (présent, ou inconnu).
  function lockedFor(g, tab) {
    if (tab === "embed") return null;
    if (tab === "protect") return g.protect === false ? "pr" : null;
    if (/^dc/.test(tab)) return g.dc === false ? "dc" : null;
    return g.bot === false && g.p2 !== true ? "p1" : null;
  }
  function defaultTab(g) {
    if (g.bot === false && g.p2 !== true && g.protect !== false && allowed(g, "protect")) return "protect";   // Player 1 absent : on ouvre Protect
    if (g.bot === false && g.p2 !== true && g.dc !== false && allowed(g, "dc")) return "dc";                  // ni Player 1 ni Protect : Devcenter
    return g.manage ? "overview" : "live";
  }

  function openGuild(g, tab, replace) {
    state.guild = g; state.pid = null;
    state.tab = allowed(g, tab) ? tab : allowed(g, state.want) ? state.want : defaultTab(g);
    state.want = null;
    history[replace ? "replaceState" : "pushState"](null, "", pathFor(g, state.tab));
    setHero(false);
    view.replaceChildren(skeleton());
    api("/api/guild?id=" + g.id).then(function (d) { state.data = d; renderGuild(); }, function (e) {
      fail(e); if (state.me) renderGuilds();
    });
  }

  // Le grand titre n'apparaît que sur les écrans de connexion / choix du serveur.
  function setHero(on) {
    var hero = document.querySelector(".dash-hero");
    if (hero) hero.hidden = !on;
    document.getElementById("app").classList.toggle("in-guild", !on);
    document.getElementById("app").classList.remove("in-login");
  }

  /* ---------- Barre latérale (à gauche) ---------- */

  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; }
  function icon(d, cls) { var s = h("span", { class: cls || "ic", "aria-hidden": "true" }); s.innerHTML = svg(d); return s; }
  var IC = {
    overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
    settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    playlists: '<path d="M4 6h11M4 11h11M4 16h6"/><path d="M19 7v9"/><circle cx="17" cy="16" r="2"/>',
    live: '<path d="M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4"/>',
    swap: '<path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/>',
    updown: '<path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    protect: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    dc: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    dcmod: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    dcsec: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    dctk: '<path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
    dccom: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    embed: '<rect width="18" height="7" x="3" y="3" rx="1"/><rect width="9" height="7" x="3" y="14" rx="1"/><rect width="5" height="7" x="16" y="14" rx="1"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>'
  };
  // Tout membre pilote la musique ; les statistiques et les réglages sont réservés aux gestionnaires.
  function navFor(manage) {
    return manage
      ? [["Statistiques", [["overview", "Vue d'ensemble"]]], ["Player 1", [["live", "En direct"], ["trending", "Du moment"], ["playlists", "Playlists"], ["settings", "Réglages"]]], ["Protect", [["protect", "Protection"]]], ["Devcenter", [["dc", "Vue d'ensemble"], ["dcmod", "Modération"], ["dcsec", "Sécurité"], ["dccom", "Communauté"], ["dctk", "Tickets"]]], ["Outils", [["embed", "Créateur d'embed"]]]]
      : [["Player 1", [["live", "En direct"], ["trending", "Du moment"], ["playlists", "Playlists"]]], ["Outils", [["embed", "Créateur d'embed"]]]];
  }
  var TITLES = { overview: "Vue d'ensemble", live: "En direct", trending: "Du moment", playlists: "Playlists", settings: "Réglages", protect: "Protection", dc: "Devcenter", dcmod: "Devcenter · Modération", dcsec: "Devcenter · Sécurité", dccom: "Devcenter · Communauté", dctk: "Devcenter · Tickets", embed: "Créateur d'embed" };
  var mobileQ = window.matchMedia("(max-width: 960px)");
  var collapsed = false;
  try { collapsed = localStorage.getItem("ozone_side") === "1"; } catch (e) { /* stockage indisponible */ }

  // Menu mobile (tiroir) : ouvre / ferme, synchronise la classe sur le conteneur, la barre et le bouton hamburger.
  function setNav(open) {
    var sh = document.querySelector(".dash-shell");
    if (!sh) return;
    open = !!open && mobileQ.matches;
    sh.classList.toggle("nav-open", open);
    var sd = sh.querySelector(".dash-side"); if (sd) sd.classList.toggle("open", open);
    var b = document.getElementById("dashBurger"); if (b) b.setAttribute("aria-expanded", String(open));
    if (open && sd) { var f = sd.querySelector(".dash-navbtn[aria-current='page']") || sd.querySelector(".dash-navbtn"); if (f) { f.focus({ preventScroll: true }); f.scrollIntoView({ block: "nearest" }); } }
    else if (!open && b && document.activeElement && sd && sd.contains(document.activeElement)) b.focus({ preventScroll: true });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setNav(false); });
  (mobileQ.addEventListener ? mobileQ.addEventListener.bind(mobileQ, "change") : mobileQ.addListener.bind(mobileQ))(function () {
    var sh = document.querySelector(".dash-shell");
    if (!sh) return;
    setNav(false);
    sh.classList.toggle("collapsed", collapsed && !mobileQ.matches);
  });

  function sidebar() {
    var g = state.guild, u = state.me.user;
    var items = [];   // [élément <li>, libellé] pour la recherche

    var search = h("input", { type: "search", id: "dashSearch", placeholder: "Rechercher…", autocomplete: "off", "aria-label": "Rechercher dans le menu" });
    var searchBox = h("label", { class: "dash-search", for: "dashSearch" }, icon(IC.search), search, h("kbd", { text: "Ctrl K" }));
    search.addEventListener("input", function () {
      var q = search.value.trim().toLowerCase();
      items.forEach(function (it) { it[0].hidden = !!q && it[1].toLowerCase().indexOf(q) === -1; });
      [].forEach.call(nav.querySelectorAll(".dash-group"), function (grp) {
        grp.hidden = !grp.querySelector("li:not([hidden])");
        if (q) { grp.querySelector(".dash-ghead").setAttribute("aria-expanded", "true"); grp.querySelector("ul").hidden = false; }
      });
    });
    search.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { var first = nav.querySelector("li:not([hidden]) .dash-navbtn"); if (first) first.click(); }
      if (e.key === "Escape") { search.value = ""; search.dispatchEvent(new Event("input")); search.blur(); }
    });

    function group(title, entries, open) {
      var list = h("ul", {});
      var head = h("button", { class: "dash-ghead", type: "button", "aria-expanded": String(open !== false) }, h("span", { text: title }), icon(IC.chevron, "chev"));
      head.addEventListener("click", function () {
        var ex = head.getAttribute("aria-expanded") === "true";
        head.setAttribute("aria-expanded", String(!ex)); list.hidden = ex;
      });
      list.hidden = open === false;
      entries.forEach(function (e) {
        var li = h("li", {}, e[2]);
        list.appendChild(li); items.push([li, e[1]]);
      });
      return h("div", { class: "dash-group" }, head, list);
    }
    function tabBtn(key, label) {
      return h("button", {
        class: "dash-navbtn", type: "button", "aria-current": state.tab === key ? "page" : "false",
        onclick: function () {
          if (state.tab === key) return;
          state.tab = key; history.pushState(null, "", pathFor(state.guild, key));
          setNav(false);
          renderGuild();
        }
      }, icon(IC[key]), h("span", { class: "lbl", text: label }), lockedFor(state.guild, key) ? icon(IC.lock, "ic lk") : null);
    }
    function actionBtn(key, label, fn, danger) {
      return h("button", { class: "dash-navbtn" + (danger ? " danger" : ""), type: "button", onclick: fn }, icon(IC[key]), h("span", { class: "lbl", text: label }));
    }

    var nav = h("nav", { class: "dash-nav", "aria-label": "Sections" });
    navFor(g.manage).forEach(function (grp) {
      nav.appendChild(group(grp[0], grp[1].map(function (e) { return [e[0], e[1], tabBtn(e[0], e[1])]; })));
    });
    // Compte : épinglé en bas du menu (hors de la zone qui défile) pour rester toujours visible
    var account = h("div", { class: "dash-account" },
      actionBtn("swap", "Changer de serveur", renderGuilds),
      actionBtn("logout", "Se déconnecter", function (ev) {
        busy(ev.currentTarget, function () { return api("/api/auth/logout", {}); }).then(function () { try { localStorage.removeItem(SEEN_KEY); } catch (x) { /* rien */ } renderLogin(); }, fail);
      }, true));

    var toggle = h("button", {
      class: "dash-toggle", type: "button", "aria-label": "Réduire ou ouvrir le menu", title: "Réduire le menu",
      onclick: function () {
        if (mobileQ.matches) { setNav(false); return; }
        collapsed = !collapsed;
        shell().classList.toggle("collapsed", collapsed);
        try { localStorage.setItem("ozone_side", collapsed ? "1" : "0"); } catch (e) { /* ignoré */ }
      }
    }, icon(IC.panel));

    var pill = h("div", { class: "dash-online unknown", id: "dashOnline" }, h("span", { class: "dot" }), h("span", { class: "t", text: "Player 1" }));
    var closeBtn = h("button", { class: "dash-close", type: "button", "aria-label": "Fermer le menu", onclick: function () { setNav(false); } }, icon(IC.x));
    var side = h("aside", { class: "dash-side", id: "dashSide" },
      h("div", { class: "dash-brandrow" },
        h("a", { class: "dash-brand", href: "/", "aria-label": "Ozone Groupe" },
          h("span", { class: "mk" }, h("img", { src: "/assets/logo.svg", alt: "", width: "22", height: "22" })),
          h("span", { class: "tx" }, h("span", { class: "nm", text: "Ozone Groupe" }), h("span", { class: "sub", text: "Dashboard" }))),
        closeBtn),
      h("div", { class: "dash-quick" },
        h("a", { class: "dash-quick-btn", href: "/ajouter", title: "Ajouter un bot" }, icon(IC.plus), h("span", { class: "lbl", text: "Ajouter un bot" })),
        h("a", { class: "dash-quick-ico", href: "/", title: "Retour au site", "aria-label": "Retour au site" }, icon(IC.back))),
      h("div", { class: "dash-side-head" },
        avatar("icons", g.id, g.icon, g.name, true),
        h("div", { class: "txt" }, h("strong", { text: g.name }), h("span", { class: "role" + (g.manage ? " mgr" : ""), text: g.manage ? "Gestionnaire" : "Membre" })),
        toggle),
      h("div", { class: "dash-side-body" },
        searchBox, nav, account,
        h("div", { class: "dash-side-foot" }, pill,
          h("div", { class: "dash-user" }, avatar("avatars", u.id, u.avatar, u.username),
            h("div", { class: "txt" }, h("strong", { text: u.username }), h("span", { text: g.manage ? "Gestionnaire" : "Membre" })),
            icon(IC.updown, "chev")))));
    return side;
  }

  function shell() { return view.querySelector(".dash-shell"); }

  // « 3 en ligne » / état du bot, mis à jour par l'onglet Vue d'ensemble
  function setOnline(text, ok) {
    var p = document.getElementById("dashOnline");
    if (!p) return;
    p.querySelector(".t").textContent = text;
    p.classList.toggle("off", ok === false);
    p.classList.toggle("unknown", ok == null);
  }

  function renderGuild(keepScroll) {
    var y = window.scrollY;
    stopLive();
    setHero(false);
    var tab = state.tab;
    if (!state.guild.manage && MANAGE_ONLY[tab]) tab = state.tab = "live";
    var main = h("div", { class: "dash-main" });
    var side = sidebar();
    var u = state.me.user;
    var burger = h("button", { class: "dash-burger", id: "dashBurger", type: "button", "aria-label": "Ouvrir le menu", "aria-controls": "dashSide", "aria-expanded": "false", onclick: function () { setNav(true); } }, icon(IC.menu));
    var top = h("header", { class: "dash-top" },
      burger,
      h("button", { class: "dash-toggle top", type: "button", "aria-label": "Réduire ou ouvrir le menu", title: "Réduire le menu", onclick: function () { side.querySelector(".dash-toggle").click(); } }, icon(IC.panel)),
      h("span", { class: "dash-top-sep", "aria-hidden": "true" }),
      h("div", { class: "dash-top-t" },
        h("h2", { class: "dash-top-title", text: TITLES[tab] })),
      h("div", { class: "dash-top-r" },
        h("a", { class: "dash-gh", href: "https://github.com/Joanoff/ozone-groupe", target: "_blank", rel: "noopener", text: "GitHub" }),
        themeBtn(), side.querySelector("#dashOnline"), avatar("avatars", u.id, u.avatar, u.username)));
    var sh = h("div", { class: "dash-shell" + (collapsed && !mobileQ.matches ? " collapsed" : "") }, side, h("div", { class: "dash-scrim", "aria-hidden": "true", onclick: function () { setNav(false); } }), h("div", { class: "dash-col" }, top, main));
    var lock = lockedFor(state.guild, tab);
    main.appendChild(lock ? lockCard(lock, tab) : tab === "overview" ? overviewView() : tab === "settings" ? settingsView() : tab === "protect" ? protectView() : /^dc/.test(tab) ? dcView(tab) : tab === "embed" ? embedView() : tab === "playlists" ? playlistsView() : tab === "trending" ? trendingView() : liveView());
    view.replaceChildren(sh);
    if (lock) setOnline(KINDS[lock].name + " absent", false);
    window.scrollTo({ top: keepScroll === true ? y : 0 });
  }

  // Onglet verrouillé : le bot nécessaire n'est pas sur ce serveur.
  function lockCard(kind, tab) {
    var g = state.guild, bot = KINDS[kind].name, invite = KINDS[kind].invite;
    var why = {
      overview: "les statistiques sont collectées par Player 1.", live: "il joue la musique sur ton serveur.",
      trending: "il lance les titres depuis la liste « Du moment ».", playlists: "il lit tes playlists.",
      settings: "ce sont ses réglages (volume, couleurs).", protect: "c'est lui qui modère ton serveur.",
      dc: "c'est lui qui fournit les statistiques et les réglages.", dcmod: "c'est lui qui modère ton serveur.", dcsec: "c'est lui qui protège ton serveur.", dccom: "ce sont ses modules de communauté.", dctk: "c'est lui qui gère les tickets."
    }[tab] || "cet onglet en dépend.";
    var refresh = h("button", {
      class: "btn btn-ghost", type: "button", onclick: function (ev) {
        busy(ev.currentTarget, function () { return api("/api/me"); }).then(function (me) {
          state.me = me;
          var fresh = me.guilds.filter(function (x) { return x.id === g.id; })[0];
          if (!fresh) return renderGuilds();
          state.guild = fresh;
          if (lockedFor(fresh, tab)) toast(bot + " n'est pas encore détecté (comptez jusqu'à une minute après l'ajout).", true);
          renderGuild();
        }, fail);
      }
    }, "J'ai ajouté " + bot + " : actualiser");
    return h("div", { class: "dash-card dash-lock" },
      h("div", { class: "dash-lock-ic" }, icon(IC.lock)),
      h("h2", { text: bot + " n'est pas sur « " + g.name + " »" }),
      h("p", { class: "hint", text: "Ajoute " + bot + " au serveur pour accéder à cet onglet : " + why }),
      h("div", { class: "dash-actions" },
        g.manage ? h("a", { class: "btn btn-primary", href: invite, target: "_blank", rel: "noopener" }, "Ajouter " + bot) : null,
        refresh),
      g.manage ? null : h("p", { class: "hint", text: "Demande à un gestionnaire du serveur de l'ajouter." }));
  }

  // Raccourci Ctrl/Cmd + K : place le curseur dans la recherche du menu
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      var s = document.getElementById("dashSearch");
      if (s) { e.preventDefault(); setNav(true); s.focus(); s.select(); }
    }
  });

  /* ---------- Vue d'ensemble ---------- */

  var NS = "http://www.w3.org/2000/svg";
  // Palette des graphiques : noir/blanc/gris, évaluée à chaque rendu pour suivre le thème (clair / sombre)
  var COL = (function () {
    function dark() { return document.documentElement.getAttribute("data-theme") === "dark"; }
    var L = { pink: "#0a0a0a", green: "#2b2b2b", violet: "#555555", cyan: "#808080", amber: "#a8a8a8" };
    var D = { pink: "#ffffff", green: "#e0e0e0", violet: "#b8b8b8", cyan: "#8c8c8c", amber: "#666666" };
    var o = {};
    Object.keys(L).forEach(function (k) { Object.defineProperty(o, k, { enumerable: true, get: function () { return dark() ? D[k] : L[k]; } }); });
    return o;
  })();
  var gradId = 0;

  // Élément SVG (même principe que h() : jamais d'innerHTML avec des données).
  function s(tag, attrs) {
    var el = document.createElementNS(NS, tag);
    for (var k in (attrs || {})) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }

  var nf = new Intl.NumberFormat("fr-FR");
  function num(n) { return n == null ? "—" : nf.format(Math.round(n)); }
  function compact(n) {
    if (n == null) return "—";
    var a = Math.abs(n);
    if (a >= 1e6) return (n / 1e6).toFixed(1).replace(".", ",") + " M";
    if (a >= 1e4) return Math.round(n / 1e3) + " k";
    if (a >= 1e3) return (n / 1e3).toFixed(1).replace(".", ",") + " k";
    return String(Math.round(n));
  }
  function hours(sec) {
    var hh = sec / 3600;
    return hh >= 100 ? Math.round(hh) + " h" : hh >= 1 ? hh.toFixed(1).replace(".", ",") + " h" : Math.round(sec / 60) + " min";
  }
  function dayLabel(key) { return new Date(key + "T12:00:00Z").toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }); }
  function hourLabel(ts) { return new Date(ts * 1000).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
  function niceMax(v) {
    if (v <= 0) return 4;
    var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 4 ? 4 : f <= 5 ? 5 : 10) * p;
  }

  // Évolution en % (null s'il n'y a rien à comparer)
  function delta(cur, prev, label) {
    if (prev == null || (prev === 0 && cur === 0)) return h("span", { class: "dash-delta", text: label || "—" });
    if (prev === 0) return h("span", { class: "dash-delta up", text: "Nouveau" });
    var p = Math.round(((cur - prev) / prev) * 100);
    return h("span", { class: "dash-delta " + (p > 0 ? "up" : p < 0 ? "down" : ""), text: (p > 0 ? "+" : "") + p + " %" });
  }

  function spark(values, color) {
    var v = values.filter(function (x) { return x != null; });
    var svgEl = s("svg", { viewBox: "0 0 100 28", class: "spark", preserveAspectRatio: "none", "aria-hidden": "true" });
    if (v.length < 2) return svgEl;
    var min = Math.min.apply(null, v), max = Math.max.apply(null, v), span = max - min || 1, n = values.length, d = "", pen = false;
    values.forEach(function (x, i) {
      if (x == null) { pen = false; return; }
      d += (pen ? "L" : "M") + (i / (n - 1) * 100).toFixed(1) + " " + (25 - ((x - min) / span) * 22).toFixed(1);
      pen = true;
    });
    svgEl.appendChild(s("path", { d: d, fill: "none", stroke: color, "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" }));
    return svgEl;
  }

  // Graphique en courbe (aire) ou en barres. Un seul écouteur de survol par graphique.
  function chart(o) {
    var W = o.W || 640, H = o.H || 230, L = 44, R = 12, T = 12, B = 28, pw = W - L - R, ph = H - T - B;
    var n = o.labels.length, bars = o.type === "bar";
    var all = [];
    o.series.forEach(function (se) { se.values.forEach(function (x) { if (x != null) all.push(x); }); });
    var max = niceMax(Math.max.apply(null, all.concat([0])));
    var min = o.zero === false && all.length ? Math.min.apply(null, all) : 0;
    if (o.zero === false && all.length) {
      var mx = Math.max.apply(null, all), pad = (mx - min) * 0.15 || 1;
      min = Math.floor(Math.max(0, min - pad)); max = Math.ceil(mx + pad);
      if (max === min) max = min + 1;
    }
    var fmt = o.fmt || compact;
    function X(i) { return bars ? L + (i + 0.5) * (pw / n) : L + (n === 1 ? pw / 2 : (i / (n - 1)) * pw); }
    function Y(v) { return T + ph - ((v - min) / (max - min)) * ph; }

    var svgEl = s("svg", { viewBox: "0 0 " + W + " " + H, class: "chart-svg", role: "img", "aria-label": o.title || "Graphique" });
    var defs = s("defs");
    svgEl.appendChild(defs);
    for (var g = 0; g <= 4; g++) {
      var v = min + ((max - min) * g) / 4, y = Y(v);
      svgEl.appendChild(s("line", { x1: L, x2: W - R, y1: y, y2: y, class: "grid" }));
      var t = s("text", { x: L - 8, y: y + 4, class: "ax", "text-anchor": "end" }); t.textContent = fmt(v);
      svgEl.appendChild(t);
    }
    var ticks = Math.min(n, o.ticks || 6);
    for (var k = 0; k < ticks; k++) {
      var i = ticks === 1 ? 0 : Math.round((k / (ticks - 1)) * (n - 1));
      var tx = s("text", { x: X(i), y: H - 8, class: "ax", "text-anchor": k === 0 ? "start" : k === ticks - 1 ? "end" : "middle" });
      tx.textContent = o.labels[i];
      svgEl.appendChild(tx);
    }

    o.series.forEach(function (se, si) {
      if (bars) {
        var m = o.series.length, slot = pw / n, bw = Math.max(2, Math.min(26, (slot * 0.72) / m));
        se.values.forEach(function (x, i) {
          if (!x) return;
          var bh = Math.max(1.5, T + ph - Y(x));
          svgEl.appendChild(s("rect", {
            x: X(i) - (bw * m) / 2 + si * bw + 0.5, y: T + ph - bh, width: Math.max(1, bw - 1), height: bh, rx: Math.min(3, bw / 2),
            fill: se.color, "data-i": i, class: "bar" + (o.peak != null && o.peak === i ? " peak" : "")
          }));
        });
      } else {
        var d = "", first = null, last = null, pen = false;
        se.values.forEach(function (x, i) {
          if (x == null) { pen = false; return; }
          d += (pen ? "L" : "M") + X(i).toFixed(1) + " " + Y(x).toFixed(1); pen = true;
          if (first == null) first = i; last = i;
        });
        if (first != null && se.area) {
          var id = "g" + (++gradId);
          var lg = s("linearGradient", { id: id, x1: 0, y1: 0, x2: 0, y2: 1 },
            s("stop", { offset: "0%", "stop-color": se.color, "stop-opacity": 0.35 }), s("stop", { offset: "100%", "stop-color": se.color, "stop-opacity": 0 }));
          defs.appendChild(lg);
          svgEl.appendChild(s("path", { d: d + "L" + X(last).toFixed(1) + " " + (T + ph) + "L" + X(first).toFixed(1) + " " + (T + ph) + "Z", fill: "url(#" + id + ")", stroke: "none" }));
        }
        svgEl.appendChild(s("path", { d: d, fill: "none", stroke: se.color, "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      }
    });

    var cursor = s("line", { y1: T, y2: T + ph, class: "cursor", visibility: "hidden" });
    svgEl.appendChild(cursor);
    var dots = o.series.map(function (se) { var c = s("circle", { r: 4, fill: se.color, class: "dot", visibility: "hidden" }); svgEl.appendChild(c); return c; });

    var tip = h("div", { class: "chart-tip", hidden: true });
    var wrap = h("div", { class: "chart" }, svgEl, tip);
    var cur = -1;
    function hide() { cur = -1; tip.hidden = true; cursor.setAttribute("visibility", "hidden"); dots.forEach(function (c) { c.setAttribute("visibility", "hidden"); }); }
    svgEl.addEventListener("pointermove", function (e) {
      var r = svgEl.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W;
      var i = bars ? Math.floor((px - L) / (pw / n)) : Math.round(((px - L) / pw) * (n - 1));
      i = Math.max(0, Math.min(n - 1, i));
      if (i === cur) return;
      cur = i;
      cursor.setAttribute("x1", X(i)); cursor.setAttribute("x2", X(i));
      cursor.setAttribute("visibility", bars ? "hidden" : "visible");
      var rows = [h("strong", { text: o.tipLabels ? o.tipLabels[i] : o.labels[i] })];
      o.series.forEach(function (se, si) {
        var val = se.values[i];
        dots[si].setAttribute("visibility", !bars && val != null ? "visible" : "hidden");
        if (val != null) { dots[si].setAttribute("cx", X(i)); dots[si].setAttribute("cy", Y(val)); }
        rows.push(h("div", { class: "row" }, h("i", { style: "background:" + se.color }), h("span", { text: se.name }), h("b", { text: val == null ? "—" : (o.tipFmt || num)(val) })));
      });
      tip.replaceChildren.apply(tip, rows);
      tip.hidden = false;
      var left = (X(i) / W) * r.width;
      tip.style.left = Math.max(8, Math.min(r.width - tip.offsetWidth - 8, left - tip.offsetWidth / 2)) + "px";
    });
    svgEl.addEventListener("pointerleave", hide);
    return wrap;
  }

  function donut(parts, centerBig, centerSmall) {
    var R = 54, C = 2 * Math.PI * R, total = parts.reduce(function (a, p) { return a + p.value; }, 0) || 1, off = 0;
    var svgEl = s("svg", { viewBox: "0 0 140 140", class: "donut-svg", role: "img", "aria-label": centerSmall });
    svgEl.appendChild(s("circle", { cx: 70, cy: 70, r: R, fill: "none", class: "donut-track", stroke: "rgba(16,40,28,.09)", "stroke-width": 14 }));
    parts.forEach(function (p) {
      var len = (p.value / total) * C;
      if (len <= 0) return;
      svgEl.appendChild(s("circle", {
        cx: 70, cy: 70, r: R, fill: "none", stroke: p.color, "stroke-width": 14, "stroke-linecap": "butt",
        "stroke-dasharray": Math.max(0, len - 2) + " " + (C - Math.max(0, len - 2)), "stroke-dashoffset": -off, transform: "rotate(-90 70 70)"
      }));
      off += len;
    });
    var a = s("text", { x: 70, y: 69, "text-anchor": "middle", class: "donut-big" }); a.textContent = centerBig;
    var b = s("text", { x: 70, y: 88, "text-anchor": "middle", class: "donut-small" }); b.textContent = centerSmall;
    svgEl.appendChild(a); svgEl.appendChild(b);
    return svgEl;
  }

  function panel(title, hint, body, cls) {
    return h("section", { class: "dash-card panel " + (cls || "") },
      h("div", { class: "panel-head" },
        h("div", { class: "ph-t" }, h("h3", { text: title }), hint && !(typeof hint === "object" && hint.nodeType) ? h("span", { class: "dash-muted", text: hint }) : null),
        // hint = texte (sous le titre) OU élément DOM (ex. la légende, à droite)
        hint && typeof hint === "object" && hint.nodeType ? hint : null), body);
  }
  function legend(items) {
    var box = h("div", { class: "legend" });
    items.forEach(function (i) { box.appendChild(h("span", {}, h("i", { style: "background:" + i[1] }), i[0])); });
    return box;
  }
  IC.trendUp = '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>';
  IC.trendDown = '<path d="m22 17-8.5-8.5-5 5L2 7"/><path d="M16 17h6v-6"/>';
  function stat(label, value, sub, trend, color, ic) {
    // Le pourcentage d'évolution passe dans une pastille en haut à droite de la carte.
    var badge = null, d = sub && sub.querySelector ? sub.querySelector(".dash-delta") : null;
    if (d && /\d|Nouveau/.test(d.textContent)) {
      var dir = d.classList.contains("up") ? "up" : d.classList.contains("down") ? "down" : "";
      badge = h("span", { class: "stat-badge " + dir }, dir ? icon(dir === "up" ? IC.trendUp : IC.trendDown, "ic") : null, d.textContent);
      d.remove();
    }
    return h("div", { class: "dash-card stat" },
      h("div", { class: "stat-top" }, h("span", { class: "stat-label", text: label }), badge),
      h("div", { class: "stat-val", text: value }),
      h("div", { class: "stat-foot" }, sub, trend ? spark(trend, color) : null));
  }

  // Les icônes des cartes (tracé simple, même style que le menu)
  IC.users = '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>';
  IC.pulse = '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>';
  IC.msg = '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>';
  IC.userplus = '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>';
  IC.mic = '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M19 10v1a7 7 0 0 1-14 0v-1M12 18v4"/>';
  IC.music = '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>';
  IC.cmd = '<path d="m4 17 6-6-6-6M12 19h8"/>';
  IC.gauge = '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>';
  IC.refresh = '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>';

  function overviewView() {
    var gid = state.guild.id;
    var range = state.range || 30;
    var wrap = h("div", { class: "ov" });
    var body = h("div", { class: "ov-body" }, skStats());
    var stamp = h("span", { class: "dash-muted ov-stamp" });

    var seg = h("div", { class: "dash-tabs", role: "group", "aria-label": "Période" });
    [7, 30, 90].forEach(function (r) {
      seg.appendChild(h("button", {
        class: "dash-tab", type: "button", "aria-pressed": String(r === range), "aria-selected": String(r === range),
        onclick: function () { if (state.range !== r) { state.range = r; renderGuild(); } }
      }, r + " j"));
    });
    var refreshBtn = h("button", { class: "dash-x", type: "button", title: "Actualiser", "aria-label": "Actualiser", onclick: function () { load(true); } });
    refreshBtn.appendChild(icon(IC.refresh, "ic"));

    wrap.appendChild(h("div", { class: "ov-head" },
      h("div", {}, h("h2", { class: "dash-title", text: "Vue d'ensemble" }),
        h("p", { class: "dash-muted ov-sub" }, state.guild.name + " · ", stamp)),
      h("div", { class: "ov-tools" }, refreshBtn)));
    wrap.appendChild(body);

    function paint(d) {
      var days = d.days, labels = days.map(function (x) { return dayLabel(x.day); });
      var T = d.totals, live = d.live;
      var memSeries = days.map(function (x) { return x.members; });
      var membersNow = live.members != null ? live.members : memSeries.filter(function (x) { return x != null; }).pop();
      var net = T.joins.cur - T.leaves.cur, netPrev = T.joins.prev - T.leaves.prev;
      var latVals = d.hours.map(function (x) { return x.latency; }).filter(function (x) { return x != null; });
      var lat = latVals.length ? latVals[latVals.length - 1] : null;
      var latAvg = latVals.length ? Math.round(latVals.reduce(function (a, b) { return a + b; }, 0) / latVals.length) : null;
      var hasData = !!d.since;

      setOnline(live.online != null ? num(live.online) + " en ligne" : d.bot.online ? "Player 1 en ligne" : "Player 1 hors ligne", live.online != null ? true : d.bot.online);
      stamp.textContent = "Mis à jour à " + new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

      var growth = membersNow != null && d.members_start != null ? membersNow - d.members_start : null;
      var cards = h("div", { class: "stats-grid" },
        stat("Membres", num(membersNow),
          h("span", { class: "stat-note" }, growth == null ? h("span", { class: "dash-delta", text: "—" }) : h("span", { class: "dash-delta " + (growth > 0 ? "up" : growth < 0 ? "down" : ""), text: (growth > 0 ? "+" : "") + num(growth) }), " sur " + range + " j"),
          memSeries, COL.pink, "users"),
        stat("En ligne", live.online != null ? num(live.online) : "—",
          h("span", { class: "stat-note", text: live.online != null && membersNow ? Math.round((live.online / membersNow) * 100) + " % des membres" : "Clé du bot requise" }),
          null, COL.green, "pulse"),
        stat("Messages", compact(T.messages.cur),
          h("span", { class: "stat-note" }, delta(T.messages.cur, hasData ? T.messages.prev : null), " vs période préc."),
          days.map(function (x) { return x.messages; }), COL.violet, "msg"),
        stat("Solde d'arrivées", (net > 0 ? "+" : "") + num(net),
          h("span", { class: "stat-note", text: "+" + num(T.joins.cur) + " / −" + num(T.leaves.cur) }),
          days.map(function (x) { return x.joins - x.leaves; }), COL.cyan, "userplus"),
        stat("Temps vocal", hours(T.voice_seconds.cur),
          h("span", { class: "stat-note" }, delta(T.voice_seconds.cur, hasData ? T.voice_seconds.prev : null), " vs période préc."),
          days.map(function (x) { return x.voice_seconds; }), COL.amber, "mic"),
        stat("Titres lus", num(T.tracks.cur),
          h("span", { class: "stat-note" }, delta(T.tracks.cur, hasData ? T.tracks.prev : null), " vs période préc."),
          days.map(function (x) { return x.tracks; }), COL.pink, "music"),
        stat("Commandes", num(T.commands.cur),
          h("span", { class: "stat-note" }, delta(T.commands.cur, hasData ? T.commands.prev : null), " vs période préc."),
          days.map(function (x) { return x.commands; }), COL.violet, "cmd"),
        stat("Latence du bot", lat != null ? lat + " ms" : "—",
          h("span", { class: "stat-note", text: latAvg != null ? "Moyenne 24 h : " + latAvg + " ms" : "Pas encore de mesure" }),
          d.hours.map(function (x) { return x.latency; }), COL.green, "gauge"));

      var banner = hasData ? null : h("div", { class: "dash-banner" },
        h("strong", { text: "Collecte en cours." }),
        " Les statistiques s'accumulent à partir du moment où le bot a été mis à jour : les graphiques se rempliront au fil des heures. Vérifie que le fichier cogs/stats.py est bien présent sur le bot.");

      var memChart = chart({
        type: "line", labels: labels, zero: false, title: "Évolution des membres",
        series: [{ name: "Membres", values: memSeries, color: COL.pink, area: true }]
      });
      var online = live.online != null && membersNow != null ? Math.min(live.online, membersNow) : null;
      var presence = online != null
        ? h("div", { class: "donut" }, donut([{ value: online, color: COL.green }, { value: Math.max(0, membersNow - online), color: "rgba(128,128,128,.28)" }], num(online), "en ligne"),
          h("ul", { class: "donut-legend" },
            h("li", {}, h("i", { style: "background:" + COL.green }), "En ligne", h("b", { text: num(online) })),
            h("li", {}, h("i", { style: "background:rgba(128,128,128,.45)" }), "Hors ligne", h("b", { text: num(membersNow - online) })),
            live.boosts ? h("li", {}, h("i", { style: "background:" + COL.pink }), "Boosts (niv. " + live.tier + ")", h("b", { text: num(live.boosts) })) : null))
        : h("p", { class: "dash-empty", text: "Renseigne DISCORD_BOT_TOKEN côté site pour afficher les membres en ligne." });

      var peak = d.profile.indexOf(Math.max.apply(null, d.profile));
      var hasProfile = d.profile.some(function (x) { return x > 0; });
      var hourLabels = d.profile.map(function (_, i) { return i + " h"; });
      var activity = chart({
        type: "bar", W: 360, H: 230, labels: hourLabels, ticks: 7, title: "Activité par heure",
        peak: hasProfile ? peak : null,
        series: [{ name: "Messages (7 j)", values: d.profile, color: COL.violet }]
      });

      var perf = chart({
        type: "line", labels: d.hours.map(function (x) { return hourLabel(x.hour); }), title: "Latence du bot sur 24 h",
        zero: false, series: [{ name: "Latence", values: d.hours.map(function (x) { return x.latency; }), color: COL.green, area: true }],
        tipFmt: function (v) { return v + " ms"; }, fmt: function (v) { return Math.round(v); }
      });

      var grid;
      grid = h("div", { class: "ov-grid" },
        panel("Évolution des membres", "Sur " + range + " jours", memChart, "span2"),
        panel("Présence", "En direct", presence),
        panel("Messages par jour", "Sur " + range + " jours", chart({ type: "bar", labels: labels, title: "Messages par jour", series: [{ name: "Messages", values: days.map(function (x) { return x.messages; }), color: COL.violet }] }), "span2"),
        panel("Heures d'activité", hasProfile ? "Pic vers " + peak + " h" : "7 derniers jours", activity),
        panel("Arrivées et départs", legend([["Arrivées", COL.green], ["Départs", COL.cyan]]),
          chart({ type: "bar", labels: labels, title: "Arrivées et départs", series: [{ name: "Arrivées", values: days.map(function (x) { return x.joins; }), color: COL.green }, { name: "Départs", values: days.map(function (x) { return x.leaves; }), color: COL.cyan }] }), "span2"),
        panel("Vocal et musique", legend([["Heures d'écoute", COL.amber], ["Titres lus", COL.cyan]]),
          chart({ type: "bar", W: 360, H: 230, labels: labels, title: "Vocal et musique", series: [{ name: "Heures vocal", values: days.map(function (x) { return Math.round((x.voice_seconds / 3600) * 10) / 10; }), color: COL.amber }, { name: "Titres lus", values: days.map(function (x) { return x.tracks; }), color: COL.cyan }] })),
        panel("Performances du bot", d.bot.online ? "En ligne" : "Hors ligne ou en attente", perf, "span2"));
      var firstHead = grid.querySelector(".panel-head");
      if (firstHead) firstHead.appendChild(seg);

      swap(body, [banner, cards, grid].filter(Boolean));
    }

    var busyLoad = false;
    function load(manual) {
      if (busyLoad || state.tab !== "overview" || state.guild.id !== gid) return;
      busyLoad = true;
      api("/api/stats?id=" + gid + "&range=" + range + "&tz=" + new Date().getTimezoneOffset()).then(function (d) {
        busyLoad = false;
        if (state.tab !== "overview" || state.guild.id !== gid) return;
        paint(d);
        if (manual) toast("Statistiques actualisées");
      }, function (e) {
        busyLoad = false;
        if (e.status === 401) return fail(e);
        body.replaceChildren(h("div", { class: "dash-error", role: "alert", text: "Impossible de charger les statistiques pour le moment. Réessaie dans un instant." }));
      });
    }

    // Actualisation toutes les 60 s, uniquement si l'onglet du navigateur est visible.
    // On ne garde que la dernière réponse : chaque actualisation remplace l'affichage précédent.
    stopLive();
    live.poll = setInterval(function () { if (document.visibilityState === "visible") load(false); }, 60000);
    load(false);
    return wrap;
  }

  /* ---------- Réglages ---------- */

  IC.pencil = '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>';
  IC.eraser = '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>';
  IC.plus = '<path d="M5 12h14M12 5v14"/>';
  IC.trending = '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>';
  IC.up = '<path d="m18 15-6-6-6 6"/>';
  IC.down = '<path d="m6 9 6 6 6-6"/>';
  IC.palette = '<circle cx="13.5" cy="6.5" r="1"/><circle cx="17.5" cy="10.5" r="1"/><circle cx="8.5" cy="7.5" r="1"/><circle cx="6.5" cy="12.5" r="1"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.9 0 1.5-.7 1.5-1.5 0-.4-.2-.8-.4-1-.3-.3-.4-.6-.4-1 0-.8.7-1.5 1.5-1.5H16c3.3 0 6-2.7 6-6 0-4.4-4.5-8-10-8Z"/>';

  // Bouton rond (même style que les commandes de « En direct »)
  function rbtn(name, label, cls, fn, disabled) {
    return h("button", { class: "live-btn " + (cls || ""), type: "button", title: label, "aria-label": label, disabled: disabled, onclick: function (ev) { fn(ev.currentTarget); } },
      icon(IC[name], "ic" + (name === "play" || name === "stop" ? " fill" : "")));
  }

  /* ---------- Outils : créateur d'embed (voir embed-builder.js) ---------- */

  function embedView() {
    return window.OzoneEmbed ? window.OzoneEmbed.view({ h: h, icon: icon, IC: IC, toast: toast })
      : h("div", { class: "dash-card" }, h("p", { class: "hint", text: "Le créateur d'embed n'a pas pu se charger. Recharge la page." }));
  }

  /* ---------- Protect (modération) ---------- */

  function ptRow(title, desc, ctrl) {
    return h("div", { class: "pt-row" }, h("div", { class: "pt-t" }, h("strong", { text: title }), h("span", { text: desc })), h("div", { class: "pt-c" }, ctrl));
  }
  // Interrupteur : enregistre aussitôt, et revient en arrière si le serveur refuse.
  function ptSwitch(on, label, save) {
    var inp = h("input", { type: "checkbox", role: "switch", "aria-label": label });
    inp.checked = !!on;
    inp.addEventListener("change", function () {
      var v = inp.checked; inp.disabled = true;
      save(v).then(function () { toast("Enregistré"); }, function (e) { inp.checked = !v; fail(e); })
        .then(function () { inp.disabled = false; });
    });
    return h("label", { class: "pt-sw" }, inp, h("span", { class: "pt-knob" }));
  }

  function protectView() {
    var gid = state.guild.id, box = h("div", { class: "pt" }, skPanels());
    function post(extra) { extra.guild = gid; extra.scope = "protect"; return api("/api/settings", extra); }
    api("/api/settings?id=" + gid).then(function (d) {
      var s = d.settings, label = {};
      var general = h("div", { class: "dash-card" }, h("h2", { text: "Protection du serveur" }),
        h("p", { class: "hint", text: "Protect applique les changements en quelques secondes. Les seuils et les durées se règlent avec /protect sur Discord ; les rôles et salons exemptés se gèrent plus bas." }),
        ptRow("Protection activée", "Coupe tous les modules d'un coup.", ptSwitch(s.enabled, "Protection activée", function (v) { return post({ enabled: v }); })),
        ptRow("Ignorer les administrateurs", "Les administrateurs ne sont pas contrôlés par les filtres de messages. L'anti-nuke et l'anti-bots s'appliquent toujours.", ptSwitch(s.bypass_admins, "Ignorer les administrateurs", function (v) { return post({ bypass_admins: v }); })));

      var mods = h("div", { class: "dash-card" }, h("h2", { text: "Modules" }));
      d.modules.forEach(function (m) {
        label[m.key] = m.label;
        var sel = h("select", { "aria-label": "Sanction : " + m.label });
        Object.keys(d.sanction_types).forEach(function (k) { sel.appendChild(h("option", { value: k, text: d.sanction_types[k] })); });
        sel.value = m.sanction;
        sel.addEventListener("change", function () {
          var v = sel.value;
          post({ module: m.key, module_sanction: v }).then(function () { m.sanction = v; toast("Enregistré"); }, function (e) { sel.value = m.sanction; fail(e); });
        });
        var ctrl = h("div", { class: "pt-ctrls" }, sel, ptSwitch(m.enabled, m.label, function (v) { return post({ module: m.key, module_enabled: v }); }));
        mods.appendChild(ptRow(m.label, m.desc, ctrl));
      });

      // Listes blanches : rôles et salons que Protect ignore
      var wl = h("div", { class: "dash-card" }, h("h2", { text: "Listes blanches" }),
        h("p", { class: "hint", text: d.catalog ? "Clique sur un rôle ou un salon pour l'ajouter. Protect applique le changement en quelques secondes."
          : "La liste des rôles et salons arrive dès que Protect est en ligne sur ce serveur (redémarre le bot après la mise à jour). En attendant, colle l'identifiant (clic droit → Copier l'identifiant, mode développeur de Discord)." }));
      [["role", "Rôles exemptés", "Les membres qui ont l'un de ces rôles ne sont pas contrôlés par les filtres de messages (20 max, limite de Discord).", "rôle"],
       ["channel", "Salons exemptés", "Les messages envoyés dans ces salons (ou dans leurs fils) ne sont pas contrôlés. Une catégorie couvre tous ses salons.", "salon"]].forEach(function (k) {
        var kind = k[0], list = d.bypass[kind + "s"], opts = d.catalog ? d.catalog[kind + "s"] : null;
        var chips = h("ul", { class: "pt-chips" });
        var search = opts ? h("input", { type: "search", class: "pt-search", placeholder: "Rechercher un " + k[3] + "…", "aria-label": "Rechercher un " + k[3], autocomplete: "off" }) : null;
        var menu = opts ? h("ul", { class: "pt-opts", role: "listbox", "aria-label": "Choisir un " + k[3] }) : null;
        var inp = opts ? null : h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant du " + k[3], "aria-label": "Identifiant du " + k[3] });
        var add = opts ? null : h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Ajouter");
        var labelOf = function (it) { return it.name ? (kind === "channel" ? "#" + it.name : it.name) : it.id; };
        var TYPE_ICON = { 0: "#", 2: "🔊", 4: "📁", 5: "📢", 13: "🎙", 15: "💬" };
        var dotOf = function (color) { return color ? h("i", { class: "dot", style: "background:#" + ("000000" + color.toString(16)).slice(-6) }) : null; };
        function addOne(id, name, color, btnEl) {
          if (list.some(function (it) { return it.id === id; })) return toast("Déjà dans la liste", true);
          var cap = kind === "role" ? 20 : 25;
          if (list.length >= cap) return toast("Limite atteinte (" + cap + " par liste)", true);
          busy(btnEl, function () { return post({ bypass: { op: "add", kind: kind, id: id } }); }).then(function () {
            list.push({ id: id, name: name || null, color: color || 0 });
            if (inp) inp.value = "";
            if (search) search.value = "";
            paintList(); toast("Ajouté à la liste");
          }, fail);
        }
        function paintMenu() {
          var used = {}; list.forEach(function (it) { used[it.id] = true; });
          var q = (search.value || "").trim().toLowerCase();
          var shown = opts.filter(function (o) { return !used[o.id] && (!q || o.name.toLowerCase().indexOf(q) !== -1); });
          menu.replaceChildren();
          if (!shown.length) menu.appendChild(h("li", { class: "pt-opt empty", text: q ? "Aucun résultat" : "Tout est déjà dans la liste" }));
          shown.forEach(function (o) {
            menu.appendChild(h("li", { role: "option" }, h("button", { type: "button", class: "pt-opt", onclick: function (ev) { addOne(o.id, o.name, o.color, ev.currentTarget); } },
              kind === "role" ? (dotOf(o.color) || h("i", { class: "dot none" })) : h("span", { class: "ico", text: TYPE_ICON[o.type] || "#" }),
              h("span", { class: "nm", text: o.name }),
              o.parent ? h("span", { class: "sub", text: o.parent }) : null)));
          });
        }
        function paintList() {
          chips.replaceChildren();
          if (!list.length) chips.appendChild(h("li", { class: "pt-chip empty", text: "Aucun pour l'instant" }));
          list.forEach(function (it) {
            chips.appendChild(h("li", { class: "pt-chip" },
              dotOf(it.color),
              h("span", { text: labelOf(it), title: it.id }),
              h("button", {
                class: "dash-x", type: "button", title: "Retirer", "aria-label": "Retirer " + labelOf(it),
                onclick: function (ev) {
                  busy(ev.currentTarget, function () { return post({ bypass: { op: "remove", kind: kind, id: it.id } }); })
                    .then(function () { list.splice(list.indexOf(it), 1); paintList(); toast("Retiré de la liste"); }, fail);
                }
              }, icon(IC.close, "ic"))));
          });
          if (menu) paintMenu();
        }
        if (search) search.addEventListener("input", paintMenu);
        if (add) add.addEventListener("click", function () {
          var id = inp.value.trim();
          if (!id) return toast("Colle d'abord l'identifiant du " + k[3], true);
          if (!/^\d{15,20}$/.test(id)) return toast("Identifiant invalide (15 à 20 chiffres)", true);
          addOne(id, null, 0, add);
        });
        paintList();
        wl.appendChild(h("div", { class: "pt-wl" },
          h("div", { class: "pt-t" }, h("strong", { text: k[1] }), h("span", { text: k[2] })),
          chips, opts ? h("div", { class: "pt-pick" }, search, menu) : h("div", { class: "pt-wl-add" }, inp, add)));
      });

      var fmt = function (t) { return new Date(t * 1000).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
      var hist = h("div", { class: "dash-card" }, h("h2", { text: "Dernières sanctions" }),
        h("p", { class: "hint", text: d.total ? d.total + " sanction(s) au total, les 25 plus récentes ci-dessous." : "Aucune sanction enregistrée pour le moment." }));
      if (d.sanctions.length) {
        var tbl = h("div", { class: "pt-tbl", role: "table" });
        tbl.appendChild(h("div", { class: "pt-tr pt-th", role: "row" }, h("span", { text: "N°" }), h("span", { text: "Membre" }), h("span", { text: "Module" }), h("span", { text: "Action" }), h("span", { text: "Statut" }), h("span", { text: "Date" })));
        d.sanctions.forEach(function (x) {
          var act = (d.sanction_types[x.action] || x.action) + (x.action === "timeout" && x.duration ? " " + x.duration + " min" : "");
          tbl.appendChild(h("div", { class: "pt-tr", role: "row", title: x.reason },
            h("span", { text: "#" + x.id }), h("span", { class: "pt-id", text: x.user_id }), h("span", { text: label[x.module] || x.module }), h("span", { text: act }),
            h("span", { class: "pt-st " + x.status, text: x.status === "active" ? "Active" : x.status === "revoked" ? "Levée" : x.status }), h("span", { text: fmt(x.created_at) })));
        });
        hist.appendChild(h("div", { class: "pt-scroll" }, tbl));
      }
      swap(box, [general, mods, wl, hist]);
    }, function (e) {
      if (e.status === 401) return fail(e);
      box.replaceChildren(h("div", { class: "dash-card" }, h("h2", { text: "Protection" }), h("p", { class: "hint", text: e.message })));
    });
    return box;
  }

  function settingsView() {
    var s = state.data.settings, lim = state.data.limits;
    var vol = s.volume, c1 = s.bar_color, c2 = s.bar_color2;
    var saved = { vol: vol, c1: c1, c2: c2 };

    var chip = h("span", { class: "set-chip" });
    var volBig = h("div", { class: "set-vol-big" });
    var range = h("input", { type: "range", min: 0, max: lim.MAX_VOLUME, step: 1, value: vol, "aria-label": "Volume" });
    var num = h("input", { type: "number", class: "dash-num", min: 0, max: lim.MAX_VOLUME, value: vol, "aria-label": "Volume en pourcentage" });
    function setVol(v) {
      v = Math.max(0, Math.min(lim.MAX_VOLUME, Math.round(Number(v) || 0)));
      vol = v; range.value = v; num.value = v; volBig.textContent = v + " %"; dirty();
    }
    range.addEventListener("input", function () { setVol(range.value); });
    num.addEventListener("change", function () { setVol(num.value); });

    var fill = h("div", { class: "fill" }, h("i", { class: "knob" }));
    fill.style.width = "62%";
    var hero = h("div", { class: "dash-card live-hero set-hero" });
    var swatches = h("div", { class: "dash-swatches" });
    var pick1 = h("input", { type: "color", "aria-label": "Couleur principale" });
    var txt1 = h("input", { type: "text", maxlength: 7, placeholder: "#FF66AA", "aria-label": "Code couleur principale" });
    var pick2 = h("input", { type: "color", "aria-label": "Seconde couleur" });
    var txt2 = h("input", { type: "text", maxlength: 7, placeholder: "#8B5CF6", "aria-label": "Code seconde couleur" });
    var row2 = h("div", { class: "dash-color" }, pick2, txt2);

    function dirty() {
      var changed = vol !== saved.vol || c1 !== saved.c1 || (c1 == null ? null : c2) !== (saved.c1 == null ? null : saved.c2);
      chip.textContent = changed ? "Modifications non enregistrées" : "Tout est enregistré";
      chip.className = "set-chip" + (changed ? " changed" : "");
    }
    function paint() {
      var a = c1 == null ? DEF1 : (c2 == null ? mixWhite(c1) : c1);
      var b = c1 == null ? DEF2 : (c2 == null ? c1 : c2);
      fill.style.background = "linear-gradient(90deg, " + hex(a) + ", " + hex(b) + ")";
      hero.style.setProperty("--g1", hex(a)); hero.style.setProperty("--g2", hex(b));
      pick1.value = hex(c1 == null ? DEF1 : c1).toLowerCase(); txt1.value = c1 == null ? "" : hex(c1);
      pick2.value = hex(c2 == null ? (c1 == null ? DEF2 : c1) : c2).toLowerCase(); txt2.value = c2 == null ? "" : hex(c2);
      row2.hidden = c1 == null;
      [].forEach.call(swatches.children, function (b2) {
        var v = b2.dataset.v;
        b2.setAttribute("aria-pressed", String(v === "default" ? c1 == null : c1 === Number(v)));
      });
      dirty();
    }
    swatches.appendChild(h("button", {
      class: "dash-swatch default", type: "button", title: "Par défaut (rose → violet)", "aria-label": "Par défaut", "data-v": "default",
      onclick: function () { c1 = null; c2 = null; paint(); }
    }));
    PRESETS.forEach(function (p) {
      var b = h("button", {
        class: "dash-swatch", type: "button", title: p[0], "aria-label": p[0], "data-v": p[1],
        onclick: function () { c1 = p[1]; c2 = null; paint(); }
      });
      b.style.background = hex(p[1]);
      swatches.appendChild(b);
    });
    pick1.addEventListener("input", function () { c1 = parseHex(pick1.value); paint(); });
    pick2.addEventListener("input", function () { c2 = parseHex(pick2.value); paint(); });
    txt1.addEventListener("change", function () {
      var v = parseHex(txt1.value);
      if (!txt1.value.trim()) { c1 = null; c2 = null; } else if (v != null) c1 = v; else toast("Code invalide (ex. #FF66AA)", true);
      paint();
    });
    txt2.addEventListener("change", function () {
      var v = parseHex(txt2.value);
      if (!txt2.value.trim()) c2 = null; else if (v != null) c2 = v; else toast("Code invalide (ex. #8B5CF6)", true);
      paint();
    });

    hero.appendChild(h("div", { class: "live-hero-in" },
      h("div", { class: "live-top" }, h("span", { class: "live-chip nm" }, icon(IC.palette), "Barre de progression")),
      h("div", { class: "live-now" },
        h("div", { class: "live-art ph sm", "aria-hidden": "true" }, icon(IC.music)),
        h("div", { class: "live-meta" }, h("span", { class: "ttl", text: "Aperçu de ta barre" }), h("span", { class: "sub", text: "Ainsi apparaîtra la progression dans Discord" }))),
      h("div", { class: "live-prog" }, h("span", { text: "1:24" }), h("div", { class: "live-bar big", "aria-hidden": "true" }, fill), h("span", { text: "3:45" })),
      h("div", { class: "set-block" },
        h("label", { class: "lbl", text: "Couleurs prédéfinies" }), swatches),
      h("div", { class: "set-block" },
        h("label", { class: "lbl", text: "Couleur personnalisée (une ou deux pour un dégradé)" }),
        h("div", { class: "dash-row" }, h("div", { class: "dash-color" }, pick1, txt1), row2))));

    var save = h("button", {
      class: "btn btn-primary", type: "button", onclick: function (ev) {
        busy(ev.currentTarget, function () {
          return api("/api/settings", { guild: state.guild.id, volume: vol, bar_color: c1, bar_color2: c1 == null ? null : c2 });
        }).then(function () {
          state.data.settings = { volume: vol, bar_color: c1, bar_color2: c1 == null ? null : c2 };
          saved = { vol: vol, c1: c1, c2: c1 == null ? null : c2 };
          dirty(); toast("Réglages enregistrés");
        }, fail);
      }
    }, "Enregistrer");
    var undo = h("button", { class: "btn btn-ghost", type: "button", onclick: function () { c1 = saved.c1; c2 = saved.c2; setVol(saved.vol); paint(); } }, "Annuler");

    var volCard = h("div", { class: "dash-card" },
      h("h3", { text: "Volume par défaut" }),
      h("p", { class: "hint", text: "Volume utilisé par Player 1 au lancement d'une musique (0 à " + lim.MAX_VOLUME + " %)." }),
      volBig,
      h("div", { class: "live-vol" }, icon(IC.vol, "ic"), range, num));
    var saveCard = h("div", { class: "dash-card set-save" }, chip, h("div", { class: "dash-actions" }, save, undo));

    setVol(vol); paint();
    return h("div", { class: "live split" }, h("div", { class: "live-left" }, hero), h("div", { class: "live-right" }, volCard, saveCard));
  }

  /* ---------- Playlists ---------- */

  function currentPlaylist() {
    var list = state.data.playlists;
    var p = list.filter(function (x) { return x.id === state.pid; })[0];
    if (!p && list.length) { p = list[0]; state.pid = p.id; }
    return p || null;
  }

  function refresh(keepPid) {
    var pid = keepPid;
    return api("/api/guild?id=" + state.guild.id).then(function (d) {
      state.data = d; if (pid != null) state.pid = pid; renderGuild(true);
    }, fail);
  }

  function playlistsView() {
    var d = state.data, lim = d.limits, cur = currentPlaylist();
    var gid = state.guild.id;

    var list = h("ul", { class: "pl-list" });
    d.playlists.forEach(function (p) {
      list.appendChild(h("li", {}, h("button", {
        type: "button", "aria-current": String(cur && cur.id === p.id),
        onclick: function () { state.pid = p.id; renderGuild(true); }
      }, icon(IC.queue, "ic"), h("span", { class: "t", text: p.name }),
        h("span", { class: "n", title: plural(p.tracks.length, "titre", "titres") + (sumDur(p.tracks) ? " · " + longDur(sumDur(p.tracks)) : ""),
          text: p.tracks.length + (sumDur(p.tracks) ? " · " + longDur(sumDur(p.tracks)) : "") }))));
    });

    var newName = h("input", { type: "text", maxlength: lim.NAME_MAX, placeholder: "Nouvelle playlist", "aria-label": "Nom de la nouvelle playlist" });
    var createBtn = h("button", { class: "btn btn-primary btn-sm", type: "submit" }, "Créer");
    var createForm = h("form", {
      class: "live-search", onsubmit: function (ev) {
        ev.preventDefault();
        busy(createBtn, function () { return api("/api/playlists", { guild: gid, action: "create", name: newName.value }); })
          .then(function (r) { toast("Playlist créée"); return refresh(r.id); }, fail);
      }
    }, icon(IC.plus), newName, createBtn);

    var side = h("div", { class: "live-right pl-side" },
      h("div", { class: "dash-card" },
        h("div", { class: "dash-row" }, h("h3", { class: "grow" }, "Mes playlists ", h("span", { class: "count", text: d.playlists.length + " / " + lim.MAX_PLAYLISTS }))),
        d.playlists.length ? list : h("p", { class: "dash-empty", text: "Aucune playlist pour l'instant." }),
        h("div", { class: "pl-create" }, createForm)));

    var main = cur ? playlistDetail(cur, lim, gid)
      : h("div", { class: "live-left" }, h("div", { class: "dash-card live-idle" },
        h("div", { class: "live-idle-ic" }, icon(IC.queue)),
        h("h2", { text: "Aucune playlist" }),
        h("p", { text: "Crée ta première playlist avec le champ à côté, puis ajoute-y tes titres." })));
    return h("div", { class: "live split" }, main, side);
  }

  function playlistDetail(p, lim, gid) {
    var total = p.tracks.reduce(function (a, t) { return a + (t.duration || 0); }, 0);

    function launch(shuffle) {
      return function (btn) {
        busy(btn, function () { return order({ action: "playlist_play", playlist: p.id, shuffle: shuffle }); })
          .then(function (r) { toast(r.message || "Fait"); }, fail);
      };
    }
    var empty = !p.tracks.length;
    var hero = h("div", { class: "dash-card live-hero" },
      h("div", { class: "live-hero-in" },
        h("div", { class: "live-now" },
          h("div", { class: "live-art ph sm", "aria-hidden": "true" }, icon(IC.queue)),
          h("div", { class: "live-meta" },
            h("span", { class: "ttl", text: p.name }),
            h("span", { class: "sub", text: plural(p.tracks.length, "titre", "titres") + (total ? " · " + longDur(total) : "") + " · " + p.tracks.length + " / " + lim.MAX_TRACKS }))),
        h("div", { class: "live-ctl left" },
          rbtn("play", "Lancer la playlist", "main", launch(false), empty),
          rbtn("shuffle", "Lancer en mélangeant", "", launch(true), empty),
          rbtn("pencil", "Renommer", "", function (btn) {
            var n = window.prompt("Nouveau nom de la playlist :", p.name);
            if (n == null || n.trim() === "" || n === p.name) return;
            busy(btn, function () { return api("/api/playlists", { guild: gid, action: "rename", id: p.id, name: n }); })
              .then(function () { toast("Playlist renommée"); return refresh(p.id); }, fail);
          }),
          rbtn("eraser", "Vider la playlist", "", function (btn) {
            if (!p.tracks.length || !window.confirm("Retirer les " + p.tracks.length + " titres de « " + p.name + " » ?")) return;
            busy(btn, function () { return api("/api/playlists", { guild: gid, action: "clear", id: p.id }); })
              .then(function () { toast("Playlist vidée"); return refresh(p.id); }, fail);
          }, empty),
          rbtn("trash", "Supprimer la playlist", "danger", function (btn) {
            if (!window.confirm("Supprimer définitivement la playlist « " + p.name + " » ?")) return;
            busy(btn, function () { return api("/api/playlists", { guild: gid, action: "delete", id: p.id }); })
              .then(function () { toast("Playlist supprimée"); state.pid = null; return refresh(); }, fail);
          }))));

    function mini(name, title, fn, disabled) {
      return h("button", { class: "dash-x", type: "button", title: title, "aria-label": title, disabled: disabled, onclick: function (ev) { fn(ev.currentTarget); } }, icon(IC[name], "ic" + (name === "play" ? " fill" : "")));
    }
    var tracks = h("ul", { class: "dash-tracks" });
    var filterIn = h("input", { type: "text", maxlength: 80, enterkeyhint: "search", placeholder: "Rechercher dans la playlist", "aria-label": "Rechercher dans la playlist", autocomplete: "off" });
    var filterBox = h("div", { class: "live-search pl-filter" }, icon(IC.search), filterIn);
    var filterInfo = h("p", { class: "hint pl-filter-info", hidden: true });
    var noMatch = h("div", { class: "live-empty", hidden: true }, icon(IC.search), h("span", { text: "Aucun titre ne correspond." }));

    function trackRow(t, i, filtering) {
      var safe = /^https?:\/\//i.test(t.url);
      var th = thumbOf(t);
      var li = h("li", { class: "pl-row" },
        filtering ? null : h("span", { class: "grip", title: "Glisser pour déplacer", "aria-hidden": "true" }, icon(IC.grip, "ic")),
        h("span", { class: "pos", text: String(i + 1) }),
        th ? h("img", { class: "q-thumb", src: th, alt: "", width: 48, height: 48, loading: "lazy", referrerpolicy: "no-referrer" }) : h("span", { class: "q-thumb ph", "aria-hidden": "true" }, icon(IC.music, "ic")),
        h("div", { class: "info" }, safe
          ? h("a", { href: t.url, target: "_blank", rel: "noopener noreferrer", text: t.title })
          : h("span", { text: t.title }),
          t.uploader ? h("span", { class: "dash-muted sub", text: t.uploader }) : null),
        h("span", { class: "dur", text: fmt(t.duration) }),
        h("span", { class: "acts" },
          mini("play", "Lancer ce titre", function (btn) {
            busy(btn, function () { return order({ action: "play", arg: t.url }); })
              .then(function (r) { toast(r.message || "Fait"); }, fail);
          }),
          // Pendant une recherche, « monter / descendre » n'aurait pas de sens (la liste est incomplète)
          filtering ? null : mini("up", "Monter", function (btn) {
            busy(btn, function () { return api("/api/tracks", { guild: gid, playlist: p.id, action: "move", track: t.id, direction: "up" }); })
              .then(function () { return refresh(p.id); }, fail);
          }, i === 0),
          filtering ? null : mini("down", "Descendre", function (btn) {
            busy(btn, function () { return api("/api/tracks", { guild: gid, playlist: p.id, action: "move", track: t.id, direction: "down" }); })
              .then(function () { return refresh(p.id); }, fail);
          }, i === p.tracks.length - 1),
          mini("close", "Retirer ce titre", function (btn) {
            busy(btn, function () { return api("/api/tracks", { guild: gid, playlist: p.id, action: "remove", track: t.id }); })
              .then(function () { return refresh(p.id); }, fail);
          })));
      if (!filtering) {
        li.addEventListener("dragstart", function (e) { e.preventDefault(); });
        li.addEventListener("pointerdown", function (ev) {
          dragSort(ev, li, tracks, i + 1, {
            start: function () { tracks.classList.add("sorting"); },
            drop: function (f, to) {
              tracks.classList.remove("sorting");
              var moved = p.tracks.splice(f - 1, 1)[0]; p.tracks.splice(to - 1, 0, moved);   // affichage immédiat, puis relecture serveur
              api("/api/tracks", { guild: gid, playlist: p.id, action: "reorder", track: moved.id, to: to }).then(function () { return refresh(p.id); }, function (e) { fail(e); refresh(p.id); });
            },
            cancel: function () { tracks.classList.remove("sorting"); paintTracks(); }
          });
        });
      }
      return li;
    }
    function paintTracks() {
      var q = norm(filterIn.value.trim()), shown = 0, dur = 0;
      tracks.replaceChildren();
      p.tracks.forEach(function (t, i) {
        if (q && norm(t.title + " " + (t.uploader || "")).indexOf(q) < 0) return;
        shown++; dur += t.duration || 0;
        tracks.appendChild(trackRow(t, i, !!q));
      });
      tracks.hidden = !shown;
      noMatch.hidden = !!shown;
      filterInfo.hidden = !q || !shown;
      filterInfo.textContent = q ? shown + " résultat" + (shown > 1 ? "s" : "") + " sur " + p.tracks.length + (dur ? " · " + longDur(dur) : "") + ". Vide le champ pour réorganiser." : "";
    }
    filterIn.addEventListener("input", paintTracks);
    paintTracks();

    // Ajout par lien ou recherche : c'est le bot qui retrouve le titre, la durée et la miniature.
    var query = h("input", { type: "text", maxlength: lim.QUERY_MAX, placeholder: "Lien YouTube, Spotify ou mots-clés", "aria-label": "Lien ou recherche" });
    var addBtn = h("button", { class: "btn btn-primary btn-sm", type: "submit" }, "Ajouter");
    var addForm = h("form", {
      class: "live-search", onsubmit: function (ev) {
        ev.preventDefault();
        if (!query.value.trim()) return;
        busy(addBtn, function () { var v = query.value.trim(); return SPOTIFY_URL.test(v) ? spotifyPlay(v, function (qr) { return { action: "pl_add", playlist: p.id, query: qr }; }) : order({ action: "pl_add", playlist: p.id, query: query.value }); })
          .then(function (r) { toast(r.message || "Titre ajouté"); return refresh(p.id); }, fail);
      }
    }, icon(IC.search), query, addBtn);

    // Ajout manuel (sans le bot) : titre + lien.
    var title = h("input", { type: "text", maxlength: lim.TITLE_MAX, placeholder: "Titre", "aria-label": "Titre" });
    var url = h("input", { type: "text", maxlength: lim.URL_MAX, placeholder: "https://…", "aria-label": "Lien", inputmode: "url" });
    var dur = h("input", { type: "text", placeholder: "3:45 (facultatif)", "aria-label": "Durée", maxlength: 8 });
    var manBtn = h("button", { class: "btn btn-ghost btn-sm", type: "submit" }, "Ajouter");
    var manual = h("details", { class: "dash-manual" },
      h("summary", { text: "Ajouter à la main (sans le bot)" }),
      h("form", {
        onsubmit: function (ev) {
          ev.preventDefault();
          var dd = parseDuration(dur.value);
          if (Number.isNaN(dd)) return toast("Durée invalide (ex. 3:45)", true);
          busy(manBtn, function () { return api("/api/tracks", { guild: gid, playlist: p.id, action: "add", title: title.value, url: url.value, duration: dd }); })
            .then(function () { toast("Titre ajouté"); return refresh(p.id); }, fail);
        }
      },
        h("div", { class: "dash-row", style: "margin-top:12px" }, h("div", { class: "grow" }, title), h("div", { class: "grow" }, url)),
        h("div", { class: "dash-row", style: "margin-top:12px" }, h("div", { class: "grow" }, dur), manBtn)));

    var body = h("div", { class: "dash-card" },
      h("h3", { text: "Titres" }),
      h("div", { class: "pl-add" }, addForm,
        h("p", { class: "hint", text: "Le bot retrouve le titre, la durée et la miniature. Il peut aussi t'ajouter des titres depuis Discord, avec /playlist." })),
      empty ? h("div", { class: "live-empty" }, icon(IC.queue), h("span", { text: "Cette playlist est vide." }))
        : h("div", { class: "pl-tracks" }, filterBox, filterInfo, tracks, noMatch),
      manual);

    return h("div", { class: "live-left" }, hero, body);
  }


  /* ---------- Du moment ---------- */
  // Liste de musiques mises en avant. Tout le monde peut la voir et lancer un titre ;
  // seuls les gestionnaires (g.manage) ajoutent, retirent ou envoient un titre vers une playlist
  // (le serveur refuse de toute façon : voir api/_lib/trending.js).

  function trendingView() {
    var d = state.data, lim = d.limits, gid = state.guild.id, admin = !!state.guild.manage;
    var items = d.trending || [], pls = d.playlists;
    if (!pls.some(function (p) { return p.id === state.trendPid; })) state.trendPid = pls.length ? pls[0].id : null;

    // Playlist cible du bouton « Ajouter à la playlist »
    var sel = null;
    if (pls.length) {
      sel = h("select", { "aria-label": "Playlist de destination", onchange: function () { state.trendPid = Number(sel.value); } });
      pls.forEach(function (p) {
        sel.appendChild(h("option", { value: p.id, text: p.name + " (" + p.tracks.length + ")", selected: p.id === state.trendPid }));
      });
    }

    function mini(name, label, cls, fn) {
      return h("button", { class: "dash-x " + (cls || ""), type: "button", title: label, "aria-label": label, onclick: function (ev) { fn(ev.currentTarget); } },
        icon(IC[name], "ic" + (name === "play" ? " fill" : "")));
    }

    var list = h("ul", { class: "dash-tracks tr" });
    items.forEach(function (t) {
      var safe = /^https?:\/\//i.test(t.url);
      var thumb = t.thumbnail && /^https:\/\//i.test(t.thumbnail)
        ? h("img", { class: "tr-thumb", src: t.thumbnail, alt: "", width: 52, height: 52, loading: "lazy", referrerpolicy: "no-referrer" })
        : h("span", { class: "tr-thumb ph", "aria-hidden": "true" }, icon(IC.music));
      var acts = h("span", { class: "acts tr-acts" },
        mini("play", "Lancer ce titre", "", function (btn) {
          busy(btn, function () { return order({ action: "play", arg: t.url }); })
            .then(function (r) { toast(r.message || "Fait"); }, fail);
        }));
      {
        acts.insertBefore(h("button", {
          class: "btn btn-ghost btn-sm tr-add", type: "button", disabled: !pls.length,
          title: pls.length ? "Ajouter à la playlist choisie" : "Crée d'abord une playlist",
          onclick: function (ev) {
            var pid = state.trendPid;
            if (pid == null) return toast("Crée d'abord une playlist", true);
            busy(ev.currentTarget, function () { return api("/api/playlists", { guild: gid, action: "trend_to_playlist", track: t.id, playlist: pid }); })
              .then(function (r) { toast("Ajouté à « " + r.playlist + " »"); return refresh(); }, fail);
          }
        }, icon(IC.plus, "ic"), h("span", { class: "lbl", text: "Ajouter à la playlist" })), acts.firstChild);
      }
      if (admin) {
        acts.appendChild(mini("close", "Retirer de la liste", "del", function (btn) {
          if (!window.confirm("Retirer « " + t.title + " » de la liste ?")) return;
          busy(btn, function () { return api("/api/playlists", { guild: gid, action: "trend_remove", track: t.id }); })
            .then(function () { toast("Titre retiré"); return refresh(); }, fail);
        }));
      }
      list.appendChild(h("li", {}, thumb,
        h("div", { class: "info" }, safe
          ? h("a", { href: t.url, target: "_blank", rel: "noopener noreferrer", text: t.title })
          : h("span", { text: t.title }),
          t.uploader ? h("span", { class: "dash-muted sub", text: t.uploader }) : null),
        t.duration ? h("span", { class: "dur", text: fmt(t.duration) }) : null,
        acts));
    });

    var head = h("div", { class: "dash-card" },
      h("div", { class: "dash-row" }, h("h3", { class: "grow" }, "Musiques du moment ", h("span", { class: "count", text: items.length + " / " + lim.MAX_TRENDING }))),
      h("p", { class: "hint", text: "Les titres du moment sur ce serveur. Lance-les en un clic ou ajoute-les à l'une de tes playlists." }));
    head.appendChild(sel
      ? h("div", { class: "tr-target" }, h("label", { text: "Ajouter à la playlist :" }), sel)
      : h("p", { class: "hint", text: "Crée d'abord une playlist (onglet Playlists) pour pouvoir y envoyer des titres." }));
    head.appendChild(items.length ? list
      : h("div", { class: "live-empty" }, icon(IC.trending), h("span", { text: admin ? "Aucun titre pour l'instant : ajoute le premier avec le formulaire." : "Aucun titre pour l'instant." })));

    var side = h("div", { class: "live-right" });
    if (admin) {
      var url = h("input", { type: "text", maxlength: lim.URL_MAX, placeholder: "Lien YouTube ou autre (https://…)", "aria-label": "Lien de la musique", inputmode: "url" });
      var title = h("input", { type: "text", maxlength: lim.TITLE_MAX, placeholder: "Titre (facultatif pour YouTube)", "aria-label": "Titre" });
      var go = h("button", { class: "btn btn-primary", type: "submit" }, "Ajouter à la liste");
      side.appendChild(h("div", { class: "dash-card" },
        h("h3", { text: "Ajouter une musique" }),
        h("p", { class: "hint", text: "Colle un lien : pour YouTube, le titre, l'artiste et la miniature sont retrouvés tout seuls." }),
        h("form", {
          onsubmit: function (ev) {
            ev.preventDefault();
            if (!url.value.trim()) return;
            busy(go, function () { return api("/api/playlists", { guild: gid, action: "trend_add", url: url.value, title: title.value }); })
              .then(function () { toast("Titre ajouté à la liste"); return refresh(); }, fail);
          }
        },
          h("label", { class: "lbl", text: "Lien" }), url,
          h("label", { class: "lbl", text: "Titre" }), title,
          h("div", { class: "dash-actions" }, go))));
    } else {
      side.appendChild(h("div", { class: "dash-card" },
        h("h3", { text: "Une idée de titre ?" }),
        h("p", { class: "hint", text: "Seuls les administrateurs peuvent ajouter des musiques à cette liste, mais tu peux envoyer n'importe quel titre vers tes playlists. Propose tes idées sur Discord !" })));
    }
    return h("div", { class: "live split" }, h("div", { class: "live-left" }, head), side);
  }

  /* ---------- En direct ---------- */

  IC.play = '<polygon points="6 3 20 12 6 21 6 3"/>';
  IC.pause = '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>';
  IC.skip = '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>';
  IC.stop = '<rect x="5" y="5" width="14" height="14" rx="2"/>';
  IC.shuffle = '<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-8.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>';
  IC.vol = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
  IC.volx = '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>';
  IC.trash = '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>';
  IC.lock = '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>';
  IC.sun = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  IC.moon = '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>';
  IC.grip = '<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>';
  IC.close = '<path d="M18 6 6 18M6 6l12 12"/>';
  IC.disc = '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="2.5"/>';
  IC.queue = '<path d="M21 15V6M18.5 18a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path d="M12 12H3M16 6H3M12 18H3"/>';
  IC.hash = '<path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/>';

  /* ---------- Icônes corrigées (jeu Lucide, tracés complets) ---------- */
  IC.trash = '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M10 11v6"/><path d="M14 11v6"/>';
  IC.pencil = '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>';
  IC.eraser = '<path d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"/><path d="m5.082 11.09 8.828 8.828"/>';
  IC.queue = '<path d="M21 15V6"/><circle cx="18.5" cy="18" r="2.5"/><path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/>';
  IC.settings = '<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>';
  IC.playlists = IC.queue;
  IC.refresh = '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>';
  IC.vol = '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>';
  IC.volx = '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/>';
  IC.skip = '<polygon points="5 4 15 12 5 20 5 4"/><path d="M19 5v14"/>';
  IC.login = '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>';

  var LOGIN_ART = '<svg viewBox="0 0 420 360" xmlns="http://www.w3.org/2000/svg" role="presentation">' +
    '<path class="la-blob" d="M70 120c10-60 90-92 170-84s120 52 118 118-30 74-48 116-90 62-150 40-100-44-110-104 12-56 20-86Z" fill="#f3f3f3"/>' +
    '<g class="la-screen"><rect x="96" y="92" width="228" height="170" rx="10" fill="#fff" stroke="#1d1d1d" stroke-width="6"/>' +
    '<path d="M70 280h280l-22-18H92Z" fill="#1d1d1d"/>' +
    '<rect class="la-bar b1" x="116" y="116" width="120" height="30" rx="5" fill="#dcdcdc"/>' +
    '<rect class="la-bar b2" x="116" y="160" width="86" height="10" rx="5" fill="#a8a8a8"/>' +
    '<rect class="la-bar b3" x="116" y="184" width="104" height="10" rx="5" fill="#dcdcdc"/>' +
    '<rect class="la-bar b4" x="116" y="208" width="64" height="10" rx="5" fill="#dcdcdc"/></g>' +
    '<g class="la-lock"><rect x="44" y="44" width="92" height="92" rx="16" fill="#0a0a0a" stroke="#fff" stroke-width="8"/>' +
    '<g transform="translate(0 -4)"><path class="la-shackle" d="M68 44V34a22 22 0 0 1 44 0v10" fill="none" stroke="#0a0a0a" stroke-width="9" stroke-linecap="round"/></g>' +
    '<circle cx="90" cy="82" r="11" fill="#fff"/><path d="M84 88h12l4 24H80Z" fill="#fff"/></g>' +
    '<g transform="translate(-40 14)"><g class="la-shield"><path d="M296 150l52-18 52 18v64c0 40-30 64-52 76-22-12-52-36-52-76Z" fill="#dcdcdc" stroke="#a8a8a8" stroke-width="12" stroke-linejoin="round"/></g></g>' +
    '<g transform="translate(-46 16)"><path class="la-check" pathLength="1" d="M286 216l22 22 40-46" fill="none" stroke="#0a0a0a" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></g>' +
    '<circle class="la-dot d1" cx="352" cy="78" r="6" fill="#0a0a0a"/><circle class="la-dot d2" cx="378" cy="226" r="4" fill="#a8a8a8"/><circle class="la-dot d3" cx="62" cy="248" r="5" fill="#0a0a0a"/>' +
    '</svg>';

  function launchHint() {
    return "Colle un lien (YouTube, Spotify…) ou tape des mots-clés. Si " + botName(state.botId) + " ne joue rien, rejoins d'abord un salon vocal : il viendra t'y retrouver.";
  }

  // Carte « Lancer une musique » (construite une seule fois : elle garde ce que la personne tape)
  function launchCard(onDone) {
    var q = h("input", { type: "text", maxlength: state.data.limits.QUERY_MAX, placeholder: "Lien YouTube, Spotify ou mots-clés", "aria-label": "Lien ou recherche" });
    var go = h("button", { class: "btn btn-primary btn-sm", type: "submit" }, "Lancer");
    var form = h("form", {
      class: "live-search", onsubmit: function (ev) {
        ev.preventDefault();
        if (!q.value.trim()) return;
        busy(go, function () { var v = q.value.trim(); return SPOTIFY_URL.test(v) ? spotifyPlay(v) : order({ action: "play", arg: q.value }); })
          .then(function (r) { q.value = ""; toast(r.message || "Fait"); onDone(); }, fail);
      }
    }, icon(IC.search), q, go);

    var card = h("div", { class: "dash-card live-launch" },
      h("h3", { text: "Lancer une musique" }),
      h("p", { class: "hint", text: launchHint() }),
      form);

    var lists = state.data.playlists.filter(function (p) { return p.tracks.length; });
    if (lists.length) {
      var sel = h("select", { "aria-label": "Playlist" });
      lists.forEach(function (p) { sel.appendChild(h("option", { value: p.id, text: p.name + " (" + p.tracks.length + ")" })); });
      var run = function (shuffle) {
        return function (ev) {
          busy(ev.currentTarget, function () { return order({ action: "playlist_play", playlist: Number(sel.value), shuffle: shuffle }); })
            .then(function (r) { toast(r.message || "Fait"); onDone(); }, fail);
        };
      };
      card.appendChild(h("div", { class: "live-or" }, h("span", { text: "ou une playlist" })));
      card.appendChild(h("div", { class: "dash-row" }, h("div", { class: "grow" }, sel),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: run(false) }, "Lancer"),
        h("button", { class: "btn btn-ghost btn-sm", type: "button", title: "Mélanger", "aria-label": "Lancer en mélangeant", onclick: run(true) }, icon(IC.shuffle))));
    }
    return card;
  }

  // Glisser-déposer au pointeur pour réordonner une liste <ul> (souris, stylet ; au doigt uniquement depuis la poignée .grip).
  // La ligne suit le curseur, un emplacement en pointillé se creuse. opts : start(), drop(from, to) (positions 1…n), cancel().
  function dragSort(ev, li, list, from, opts) {
    if (ev.button > 0 || ev.target.closest("button, input, select")) return;
    var isGrip = !!ev.target.closest(".grip");
    if (ev.pointerType === "touch" && !isGrip) return;      // au doigt, seule la poignée déplace (sinon on ne peut plus faire défiler)
    var sx = ev.clientX, sy = ev.clientY, active = false, ph = null, off = 0, rect = null, cx = 0, cy = 0;
    function items() { return [].filter.call(list.children, function (x) { return x !== li && x !== ph; }); }
    function begin() {
      active = true; opts.start();
      rect = li.getBoundingClientRect(); off = sy - rect.top;
      ph = h("li", { class: "q-ph", "aria-hidden": "true" }); ph.style.height = rect.height + "px";
      list.insertBefore(ph, li);
      li.classList.add("dragging");
      li.style.cssText = "position:fixed;left:" + rect.left + "px;top:" + rect.top + "px;width:" + rect.width + "px;z-index:1000;pointer-events:none;";
      document.body.classList.add("q-dragging");
      // Si un parent crée son propre repère pour « fixed » (transform, filtre…), on mesure le décalage et on le compense.
      var r2 = li.getBoundingClientRect(); cx = r2.left - rect.left; cy = r2.top - rect.top;
      if (cx || cy) li.style.cssText += "left:" + (rect.left - cx) + "px;top:" + (rect.top - cy) + "px;";
    }
    function move(e) {
      if (!active) { if (Math.abs(e.clientY - sy) + Math.abs(e.clientX - sx) < 5) return; begin(); }
      e.preventDefault();
      li.style.top = (e.clientY - off - cy) + "px";
      var y = e.clientY, after = null;
      items().some(function (x) { var r = x.getBoundingClientRect(); if (y < r.top + r.height / 2) { after = x; return true; } return false; });
      if (after) { if (ph.nextSibling !== after) list.insertBefore(ph, after); } else if (list.lastChild !== ph) list.appendChild(ph);
      if (e.clientY < 90) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 120) window.scrollBy(0, 14);   // défilement en bord d'écran
    }
    function end(e) {
      document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", end); document.removeEventListener("pointercancel", end);
      if (!active) return;
      var to = [].filter.call(list.children, function (x) { return x !== li; }).indexOf(ph) + 1;
      var stop = function (c) { c.preventDefault(); c.stopPropagation(); };   // un lien lâché après un glissement ne doit pas s'ouvrir
      document.addEventListener("click", stop, { capture: true, once: true }); setTimeout(function () { document.removeEventListener("click", stop, true); }, 50);
      li.style.cssText = ""; li.classList.remove("dragging"); document.body.classList.remove("q-dragging");
      list.insertBefore(li, ph); ph.remove();
      if (e.type !== "pointercancel" && to !== from) opts.drop(from, to); else opts.cancel();
    }
    document.addEventListener("pointermove", move, { passive: false });
    document.addEventListener("pointerup", end);
    document.addEventListener("pointercancel", end);
  }

  // Miniature YouTube déduite du lien quand le bot n'en fournit pas.
  function ytThumb(url) {
    var m = /^https?:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/i.exec(url || "");
    return m ? "https://i.ytimg.com/vi/" + m[1] + "/mqdefault.jpg" : "";
  }
  function thumbOf(x) { return x && /^https:\/\//i.test(x.thumbnail || "") ? x.thumbnail : ytThumb(x && x.url); }

  function liveView() {
    var gid = state.guild.id, lim = state.data.limits;
    var wrap = h("div", { class: "live" });
    var left = h("div", { class: "live-left" });
    var qBox = h("div", { class: "live-qbox" });
    var dockBox = h("div", { class: "live-dock", hidden: true });
    var dragging = false;   // pendant un glisser-déposer on ne reconstruit pas la file
    var sideTab = "queue", sidePicked = false, qCount = h("span", { class: "count", text: "0" });
    var refs = {};          // éléments mis à jour chaque seconde (barre, temps)

    // Quels bots musique sont sur ce serveur ? (inconnu = présent). Si Player 2 est absent, rien ne change par rapport à avant.
    var here = BOTS.filter(function (b) { return state.guild[b.flag] !== false; });
    if (!here.length) here = [BOTS[0]];
    state.botId = here[0].id; live.chosen = false;

    function pick() {
      var ps = live.players || [];
      var cur = ps.filter(function (p) { return p.bot === state.botId; })[0];
      // Tant que la personne n'a pas choisi, on affiche le bot qui joue (Player 2 prend le relais si Player 1 est occupé).
      if (!live.chosen && (!cur || !cur.active)) {
        var act = ps.filter(function (p) { return p.active && here.some(function (b) { return b.id === p.bot; }); })[0];
        if (act) { state.botId = act.bot; cur = act; }
      }
      return cur || null;
    }
    function switcher() {
      if (here.length < 2) return null;
      var grp = h("div", { class: "dash-tabs", role: "group", "aria-label": "Lecteur" });
      here.forEach(function (b) {
        var p = (live.players || []).filter(function (x) { return x.bot === b.id; })[0];
        var on = !!(p && p.active);
        grp.appendChild(h("button", {
          class: "dash-tab", type: "button", "aria-pressed": String(state.botId === b.id), "aria-selected": String(state.botId === b.id),
          onclick: function () {
            if (state.botId === b.id) return;
            live.chosen = true; state.botId = b.id; live.st = pick(); lastSig = null; paint();
            var hint = wrap.querySelector(".live-launch .hint");
            if (hint) hint.textContent = launchHint();
          }
        }, h("span", { class: "live-dot" + (on ? " on" : ""), "aria-hidden": "true" }), b.name,
          h("span", { class: "sr-only", text: on ? " (en lecture)" : " (au repos)" })));
      });
      return h("div", { class: "live-switch" }, grp);
    }

    function position() {
      var st = live.st;
      if (!st || !st.track) return 0;
      var p = st.position;
      if (st.playing && !st.paused) p += (st.now - st.updated_at) + (Date.now() - live.at) / 1000;
      var d = st.track.duration;
      return d ? Math.min(p, d) : p;
    }
    function paintProgress() {
      if (!refs.fill) return;
      var d = live.st.track && live.st.track.duration, p = position();
      refs.fill.style.width = d ? Math.min(100, (p / d) * 100).toFixed(1) + "%" : "100%";
      refs.cur.textContent = fmt(Math.floor(p));
      refs.dur.textContent = d ? fmt(d) : "En direct";
    }

    function send(payload, btn, confirmMsg) {
      if (confirmMsg && !window.confirm(confirmMsg)) return;
      busy(btn, function () { return order(payload); })
        .then(function (r) { toast(r.message || "Fait"); setTimeout(load, 600); }, function (e) { fail(e); setTimeout(load, 600); });
    }
    function round(name, label, cls, action, arg, confirmMsg) {
      return h("button", {
        class: "live-btn " + (cls || ""), type: "button", title: label, "aria-label": label,
        onclick: function (ev) { send({ action: action, arg: arg }, ev.currentTarget, confirmMsg); }
      }, icon(IC[name], "ic" + (/^(play|pause|skip|stop)$/.test(name) ? " fill" : "")));
    }

    function paintIdle() {
      swap(left, [switcher(), h("div", { class: "dash-card live-idle" },
        h("div", { class: "live-idle-ic" }, icon(IC.disc)),
        h("h2", { text: "Rien en cours" }),
        h("p", { text: botName(state.botId) + " ne joue rien sur ce serveur pour le moment. Lance une musique depuis la carte à côté, ou sur Discord avec /play." }))]);
      qBox.replaceChildren();
      dockBox.hidden = true; dockBox.replaceChildren();
      if (!sidePicked) setSide("launch");
    }

    function paintActive(st) {
      var t = st.track;
      var safeUrl = t && /^https?:\/\//i.test(t.url || "");
      var tThumb = t ? thumbOf(t) : "";
      var hasImg = !!tThumb;
      var art = hasImg
        ? h("img", { class: "live-art", src: tThumb, alt: "", width: 176, height: 176, referrerpolicy: "no-referrer" })
        : h("div", { class: "live-art ph", "aria-hidden": "true" }, icon(IC.music));
      var bg = hasImg ? h("img", { class: "live-bg", src: tThumb, alt: "", "aria-hidden": "true", referrerpolicy: "no-referrer" }) : null;

      refs.fill = h("div", { class: "fill" }, h("i", { class: "knob" }));
      refs.cur = h("span", { text: "0:00" });
      refs.dur = h("span", { text: "" });
      var bar = h("div", { class: "live-bar", role: "progressbar", "aria-label": "Progression" }, refs.fill);

      var range = h("input", { type: "range", min: 0, max: lim.MAX_VOLUME, step: 1, value: st.volume, "aria-label": "Volume" });
      var num = h("input", { type: "number", class: "dash-num", min: 0, max: lim.MAX_VOLUME, value: st.volume, "aria-label": "Volume en pourcentage" });
      range.addEventListener("input", function () { num.value = range.value; });
      range.addEventListener("change", function () { send({ action: "volume", arg: Number(range.value) }, range); });
      num.addEventListener("change", function () {
        var v = Math.max(0, Math.min(lim.MAX_VOLUME, Math.round(Number(num.value) || 0)));
        range.value = v; num.value = v; send({ action: "volume", arg: v }, num);
      });

      var loops = h("div", { class: "dash-tabs", role: "group", "aria-label": "Répétition" });
      [["off", "Off"], ["track", "Titre"], ["queue", "File"]].forEach(function (l) {
        loops.appendChild(h("button", {
          class: "dash-tab", type: "button", "aria-pressed": String(st.loop === l[0]), "aria-selected": String(st.loop === l[0]),
          onclick: function (ev) { if (st.loop !== l[0]) send({ action: "loop", arg: l[0] }, ev.currentTarget); }
        }, l[1]));
      });

      var title = t
        ? (safeUrl ? h("a", { class: "ttl", href: t.url, target: "_blank", rel: "noopener noreferrer", text: t.title }) : h("span", { class: "ttl", text: t.title }))
        : h("span", { class: "ttl dim", text: "Aucun titre pour l'instant" });
      var artist = t && t.uploader ? t.uploader : "";

      refs.pill = null;
      swap(left, [switcher(), h("div", { class: "dash-card live-cover" },
        bg,
        h("div", { class: "live-cover-in" },
          art,
          h("div", { class: "live-meta" }, title, artist ? h("span", { class: "sub", text: artist }) : null),
          h("div", { class: "live-top" },
            h("span", { class: "dash-pill" + (st.paused ? " paused" : ""), text: st.paused ? "En pause" : "En lecture" }),
            h("span", { class: "eq" + (st.paused ? " paused" : ""), "aria-hidden": "true" }, h("i"), h("i"), h("i"), h("i")),
            st.channel ? h("span", { class: "live-chip" }, icon(IC.hash), st.channel) : null),
          safeUrl ? h("a", { class: "btn btn-ghost btn-sm live-open", href: t.url, target: "_blank", rel: "noopener noreferrer" }, "Ouvrir le titre") : null))]);

      var miniArt = hasImg
        ? h("img", { class: "ld-art", src: tThumb, alt: "", width: 48, height: 48, referrerpolicy: "no-referrer" })
        : h("div", { class: "ld-art ph", "aria-hidden": "true" }, icon(IC.music));
      dockBox.hidden = false;
      dockBox.replaceChildren(h("div", { class: "ld-in" },
        h("div", { class: "ld-now" }, miniArt,
          h("div", { class: "ld-meta" }, h("b", { text: t ? t.title : "Aucun titre" }), artist ? h("small", { text: artist }) : null)),
        h("div", { class: "ld-mid" },
          h("div", { class: "live-ctl" },
            round("shuffle", "Mélanger la file", "", "shuffle"),
            round(st.paused ? "play" : "pause", st.paused ? "Reprendre" : "Pause", "main", st.paused ? "resume" : "pause"),
            round("skip", "Titre suivant", "", "skip"),
            round("stop", "Arrêter et déconnecter " + botName(state.botId), "danger", "stop", null, "Arrêter la musique et déconnecter " + botName(state.botId) + " ?")),
          t ? h("div", { class: "live-prog" }, refs.cur, bar, refs.dur) : null),
        h("div", { class: "ld-end" },
          h("div", { class: "live-vol" }, icon(IC[st.volume === 0 ? "volx" : "vol"], "ic"), range, num, h("span", { class: "dash-muted", text: "%" })),
          loops)));
      paintQueue(st);
      if (t) paintProgress();
    }

    function paintQueue(st) {
      var list = h("ul", { class: "dash-tracks live-queue" });
      var n = st.queue.length, dragFrom = null;
      // Déplace le titre en position `from` vers `to` (positions 1…n, comme pour « remove »).
      function move(from, to) {
        if (from === to || to < 1 || to > n) return;
        send({ action: "move", arg: { from: from, to: to } }, {});
      }
      function qbtn(name, title, fn, disabled) {
        return h("button", { class: "dash-x", type: "button", title: title, "aria-label": title, disabled: disabled, onclick: function (ev) { fn(ev.currentTarget); } }, icon(IC[name], "ic"));
      }
      function startDrag(ev, li, from) {
        dragSort(ev, li, list, from, {
          start: function () { dragging = true; },
          drop: function (f, t) { dragging = false; lastSig = null; move(f, t); },
          cancel: function () { dragging = false; lastSig = null; paint(); }
        });
      }
      st.queue.forEach(function (q, i) {
        var ok = /^https?:\/\//i.test(q.url || "");
        var pos = i + 1;
        var grip = h("span", { class: "grip", title: "Glisser pour déplacer", "aria-hidden": "true" }, icon(IC.grip, "ic"));
        var li = h("li", { class: "q-item" },
          grip,
          h("span", { class: "pos", text: String(pos) }),
          thumbOf(q) ? h("img", { class: "q-thumb", src: thumbOf(q), alt: "", width: 48, height: 48, loading: "lazy", referrerpolicy: "no-referrer" }) : h("span", { class: "q-thumb ph", "aria-hidden": "true" }, icon(IC.music, "ic")),
          h("div", { class: "info" },
            ok ? h("a", { href: q.url, target: "_blank", rel: "noopener noreferrer", text: q.title }) : h("span", { text: q.title }),
            h("small", { class: "q-sub", text: [q.uploader, q.duration ? fmt(q.duration) : ""].filter(Boolean).join(" · ") })),
          h("span", { class: "acts" },
            qbtn("up", "Monter « " + q.title + " »", function (b) { send({ action: "move", arg: { from: pos, to: pos - 1 } }, b); }, pos === 1),
            qbtn("down", "Descendre « " + q.title + " »", function (b) { send({ action: "move", arg: { from: pos, to: pos + 1 } }, b); }, pos === n),
            qbtn("close", "Retirer « " + q.title + " » de la file", function (b) { send({ action: "remove", arg: pos }, b); })));

        // Glisser-déposer au pointeur (souris, stylet, doigt via la poignée) : la ligne suit le curseur, un emplacement se creuse dans la file.
        li.addEventListener("dragstart", function (e) { e.preventDefault(); });   // pas de glisser natif (liens, images)
        li.addEventListener("pointerdown", function (ev) { startDrag(ev, li, pos); });
        list.appendChild(li);
      });
      qCount.textContent = String(st.queue_len);
      var more = st.queue_len - st.queue.length;
      qBox.replaceChildren(h("div", { class: "dash-card live-queue-card" },
        h("div", { class: "dash-row" },
          h("h3", { class: "grow" }, "Prochains titres"),
          st.queue_len ? h("button", {
            class: "dash-x", type: "button", title: "Vider la file", "aria-label": "Vider la file d'attente",
            onclick: function (ev) { send({ action: "clear" }, ev.currentTarget, "Vider la file d'attente ?"); }
          }, icon(IC.trash, "ic")) : null),
        st.queue.length ? list : h("div", { class: "live-empty" }, icon(IC.queue), h("span", { text: "La file est vide." })),
        more > 0 ? h("p", { class: "hint", text: "… et " + more + " autre" + (more > 1 ? "s" : "") + " titre" + (more > 1 ? "s" : "") + "." }) : null));
    }

    var lastSig = null;
    function signature(st) {
      // L'état des deux bots compte (points du sélecteur), pas seulement celui qu'on affiche.
      var flags = (live.players || []).map(function (p) { return p.bot + ":" + (p.active ? 1 : 0); }).join(",");
      if (!st || !st.active) return "idle|" + state.botId + "|" + flags;
      var t = st.track || {};
      return state.botId + "|" + flags + "|" + JSON.stringify([st.playing, st.paused, t.url, t.title, st.volume, st.loop, st.channel, st.queue_len,
        st.queue.map(function (q) { return q.url + "|" + q.title; })]);
    }
    function paint() {
      var st = live.st, sig = signature(st);
      if (dragging) return;
      if (sig === lastSig) return paintProgress();   // rien de nouveau : on ne touche pas au DOM
      lastSig = sig;
      refs = {};
      if (!st || !st.active) { setOnline("Au repos", true); return paintIdle(); }
      setOnline(st.paused ? "En pause" : "En lecture", true);
      paintActive(st);
    }

    // Nouvel état reçu (flux ou requête). On ne reconstruit pas l'affichage pendant que la personne règle le volume.
    function apply(data) {
      live.players = data.players || []; live.st = pick(); live.at = Date.now();
      var el = document.activeElement;
      if (!(el && (left.contains(el) || dockBox.contains(el)) && el.tagName === "INPUT")) paint();
    }
    function load() {
      if (state.tab !== "live" || state.guild.id !== gid) return;
      api("/api/player?id=" + gid).then(apply, fail);
    }

    // Mise à jour instantanée : le serveur pousse l'état dès qu'il change (SSE).
    // Si le flux ne fonctionne pas (navigateur ancien, proxy qui bufferise…), on revient à une requête toutes les 4 s.
    function startPolling() {
      if (live.poll) return;
      live.poll = setInterval(function () { if (document.visibilityState === "visible") load(); }, 4000);
    }
    function openStream() {
      if (live.es) return;
      var es = new EventSource("/api/player?id=" + gid + "&stream=1"), failed = 0, got = false;
      live.es = es;
      es.onmessage = function (e) {
        got = true;
        try { apply(JSON.parse(e.data)); } catch (_) { /* message illisible : le suivant le remplacera */ }
      };
      es.onerror = function () {
        // Le serveur referme la connexion toutes les ~50 s : le navigateur se reconnecte seul, ce n'est pas une panne.
        failed = got ? 1 : failed + 1; got = false;
        if (failed >= 3 || es.readyState === 2) { es.close(); if (live.es === es) live.es = null; startPolling(); }
      };
    }
    function startStream() {
      if (!window.EventSource) return startPolling();
      openStream();
      // Onglet masqué : on coupe le flux (économie de ressources), on le rouvre au retour.
      live.vis = function () {
        if (document.visibilityState === "visible") { load(); if (!live.poll) openStream(); }
        else if (live.es) { live.es.close(); live.es = null; }
      };
      document.addEventListener("visibilitychange", live.vis);
    }

    stopLive();
    startStream();
    live.tick = setInterval(function () { if (live.st && live.st.active) paintProgress(); }, 1000);
    left.appendChild(skLive());
    var launch = launchCard(function () { setTimeout(load, 800); });
    var tabs = h("div", { class: "live-tabs", role: "tablist" });
    function tabBtn(key, label, ic, extra) {
      var b = h("button", { class: "live-tab", type: "button", role: "tab", "data-tab": key, onclick: function () { sidePicked = true; setSide(key); } }, icon(ic, "ic"), label, extra || null);
      tabs.appendChild(b); return b;
    }
    tabBtn("queue", "File d'attente ", IC.queue, qCount);
    tabBtn("launch", "Lancer", IC.search);
    function setSide(t) {
      sideTab = t;
      [].forEach.call(tabs.children, function (b) { var on = b.getAttribute("data-tab") === t; b.setAttribute("aria-selected", String(on)); b.classList.toggle("on", on); });
      qBox.hidden = t !== "queue"; launch.hidden = t !== "launch";
    }
    setSide("queue");
    wrap.appendChild(left);
    wrap.appendChild(h("div", { class: "live-right" }, tabs, qBox, launch));
    wrap.appendChild(dockBox);
    load();
    return wrap;
  }

  /* ---------- Devcenter (gros bot : modération, sécurité, niveaux, tickets…) ---------- */
  // Les réglages sont écrits dans la base du bot ; il les relit en quelques secondes (cache de 5 s).

  function put(node, kids) { node.replaceChildren.apply(node, kids.filter(Boolean)); }   // replaceChildren(null) écrirait « null »
  function dcGo(tab) {
    state.tab = tab; history.pushState(null, "", pathFor(state.guild, tab)); renderGuild();
  }
  var DC_NOTICE = "Ce module n'est pas encore configuré sur ce serveur : lance sa commande de configuration sur Discord une première fois, puis reviens ici.";
  var DC_DEF = {
    moderation: { log_channel_id: null, mute_role_id: null, warn_expiry_days: 0 },
    blacklist: { enabled: false, punishment: "kick", log_channel: null },
    levels: { enabled: false, xp_min: 15, xp_max: 25, cooldown: 60000, notify_enabled: true, notify_channel_id: null, notify_message: "{user} vient de passer niveau **{level}** !", stack_roles: true }
  };

  // Salon ou rôle : liste de choix si le site connaît le serveur, sinon saisie de l'identifiant.
  function dcPicker(d, kind, value, label, save) {
    var cur = value || null, opts = d.catalog ? d.catalog[kind + "s"] : null;
    function apply(v, el, revert) {
      el.disabled = true;
      save(v).then(function () { cur = v; toast("Enregistré"); }, function (e) { revert(); fail(e); }).then(function () { el.disabled = false; });
    }
    if (opts) {
      var sel = h("select", { "aria-label": label }, h("option", { value: "", text: "— Aucun —" }));
      opts.forEach(function (o) {
        if (kind === "channel" && o.type !== 0 && o.type !== 5) return;
        sel.appendChild(h("option", { value: o.id, text: (kind === "channel" ? "#" : "") + o.name }));
      });
      if (cur && !opts.some(function (o) { return o.id === cur; })) sel.appendChild(h("option", { value: cur, text: cur }));
      sel.value = cur || "";
      sel.addEventListener("change", function () { apply(sel.value || null, sel, function () { sel.value = cur || ""; }); });
      return sel;
    }
    var inp = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant", "aria-label": label });
    inp.value = cur || "";
    inp.addEventListener("change", function () {
      var v = inp.value.trim() || null;
      if (v && !/^\d{15,25}$/.test(v)) { inp.value = cur || ""; return toast("Identifiant invalide", true); }
      apply(v, inp, function () { inp.value = cur || ""; });
    });
    return inp;
  }
  // Nombre : affiché en « unité » (factor = valeur stockée par unité affichée).
  function dcNumber(value, min, max, label, save, factor) {
    var f = factor || 1, cur = value;
    var inp = h("input", { type: "number", class: "dc-num", min: Math.ceil(min / f), max: Math.floor(max / f), step: 1, "aria-label": label });
    inp.value = Math.round(cur / f);
    inp.addEventListener("change", function () {
      var v = Math.round(Number(inp.value) * f);
      if (!isFinite(v) || v < min || v > max) { inp.value = Math.round(cur / f); return toast("Valeur entre " + Math.ceil(min / f) + " et " + Math.floor(max / f), true); }
      inp.disabled = true;
      save(v).then(function () { cur = v; toast("Enregistré"); }, function (e) { inp.value = Math.round(cur / f); fail(e); }).then(function () { inp.disabled = false; });
    });
    return inp;
  }
  function dcChoice(options, value, label, save) {
    var cur = value, sel = h("select", { "aria-label": label });
    options.forEach(function (o) { sel.appendChild(h("option", { value: o[0], text: o[1] })); });
    sel.value = cur;
    sel.addEventListener("change", function () {
      var v = sel.value; sel.disabled = true;
      save(v).then(function () { cur = v; toast("Enregistré"); }, function (e) { sel.value = cur; fail(e); }).then(function () { sel.disabled = false; });
    });
    return sel;
  }
  // Texte libre avec bouton « Enregistrer »
  function dcText(value, max, label, placeholder, save) {
    var inp = h("input", { type: "text", maxlength: max, "aria-label": label, placeholder: placeholder || "", class: "dc-text" });
    inp.value = value || "";
    var btn = h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
      var v = inp.value.trim();
      if (!v) return toast("Le champ est vide", true);
      busy(btn, function () { return save(v); }).then(function () { toast("Enregistré"); }, fail);
    } }, "Enregistrer");
    return h("div", { class: "pt-ctrls dc-textrow" }, inp, btn);
  }
  function dcChip(kind, text) { return h("span", { class: "dc-chip " + kind, text: text }); }
  function dcNote(text) { return h("p", { class: "hint dc-note", text: text }); }
  function dcMod(post, module) {
    return function (values) { return post({ module: module, values: values }); };
  }
  function dcWhen(ts) {
    return ts ? new Date(ts).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
  }
  function dcCard(title, hint) { return h("div", { class: "dash-card" }, h("h2", { text: title }), hint ? h("p", { class: "hint", text: hint }) : null); }

  function dcView(tab) {
    var gid = state.guild.id, box = h("div", { class: "pt dc" + (tab === "dctk" ? " tk" : "") }, skPanels());
    function post(extra) { extra.guild = gid; extra.scope = "devcenter"; return api("/api/settings", extra); }
    api("/api/settings?scope=devcenter&id=" + gid).then(function (d) {
      var build = { dc: dcOverview, dcmod: dcModeration, dcsec: dcSecurity, dccom: dcCommunity, dctk: dcTickets }[tab];
      swap(box, build(d, post).concat(dcMore(d, post, tab)));
      if (state.tab === tab) setOnline("Devcenter", true);
    }, function (e) {
      if (e.status === 401) return fail(e);
      box.replaceChildren(h("div", { class: "dash-card" }, h("h2", { text: "Devcenter" }), h("p", { class: "hint", text: e.message })));
    });
    return box;
  }

  // ----- Vue d'ensemble -----
  function dcOverview(d, post) {
    var ms = d.moderation_stats, lv = d.levels, tk = d.tickets, gw = d.giveaways, o = d.other;
    var stats = h("div", { class: "stats-grid" },
      stat("Cas de modération", String(ms.cases), "Sanctions enregistrées"),
      stat("Avertissements", String(ms.warnings), "Au total sur le serveur"),
      stat("Membres classés", String(lv.members), "Dans le système de niveaux"),
      stat("Tickets ouverts", String(tk.open), tk.total + " au total"),
      stat("Giveaways en cours", String(gw.active), gw.total + " au total"));

    var general = dcCard("Devcenter", "Le bot applique les changements en quelques secondes. Les réglages détaillés (embeds, panneaux, récompenses…) se font avec ses commandes sur Discord.");
    general.appendChild(ptRow("Préfixe", "Devant les commandes texte (par exemple « ! » pour !help). 1 à 5 caractères, sans espace.",
      dcText(d.prefix, d.limits.prefix, "Préfixe", "!", function (v) { return post({ prefix: v }); })));

    function chipOf(cfg) { return !cfg ? dcChip("none", "Non configuré") : cfg.enabled ? dcChip("on", "Actif") : dcChip("off", "Inactif"); }
    function seen(b) { return b ? dcChip("cfg", "Configuré") : dcChip("none", "Non configuré"); }
    var rows = [
      ["Modération", "Sanctions, avertissements et historique des cas.", d.moderation ? dcChip("cfg", "Configuré") : dcChip("none", "Par défaut"), "dcmod"],
      ["Liste noire", "Sanctionne automatiquement les membres listés.", chipOf(d.blacklist.cfg), "dcmod"],
      ["Anti-raid", "Détection et réponse aux raids.", chipOf(d.antiraid.cfg), "dcsec"],
      ["Captcha", "Vérification des nouveaux arrivants.", chipOf(d.captcha.cfg), "dcsec"],
      ["Logs", "Journal des événements du serveur.", chipOf(d.logs.cfg), "dcsec"],
      ["Niveaux", "XP, niveaux et récompenses.", chipOf(lv.cfg), "dccom"],
      ["Tickets", "Panneau d'assistance, catégories et avis.", tk.config.categories.length ? dcChip("on", tk.config.categories.length + (tk.config.categories.length > 1 ? " catégories" : " catégorie")) : seen(tk.cfg), "dctk"],
      ["Giveaways", "Concours avec tirage au sort.", gw.active ? dcChip("on", gw.active + " en cours") : seen(gw.cfg), "dccom"],
      ["Invitations", "Suivi des invitations.", seen(o.invitations), "dccom"],
      ["Partenariats", "Demandes et liste des partenaires.", seen(o.partnership), "dccom"],
      ["Rôles-réactions", "Panneaux de rôles.", o.reactionroles ? dcChip("on", o.reactionroles + (o.reactionroles > 1 ? " panneaux" : " panneau")) : dcChip("none", "Aucun panneau"), "dccom"],
      ["Salons vocaux temporaires", "Join to create.", seen(o.j2c), "dccom"],
      ["Aéroport", "Arrivées et départs.", seen(o.aeroport), "dccom"],
      ["Règlement", "Règlement du serveur.", seen(o.rules), "dccom"],
      ["Liste du staff", "Liste du staff mise à jour automatiquement.", seen(o.stafflist), "dccom"],
      ["Panneau d'informations", "Panneau d'informations du serveur.", seen(o.informationpanel), "dccom"],
      ["Messages horaires", "Messages programmés.", seen(o.messagehoraire), "dccom"]
    ];
    var mods = dcCard("Modules", "L'état de chaque module sur ce serveur. Les modules marqués d'un bouton se règlent ici.");
    rows.forEach(function (r) {
      var go = r[3] ? h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { dcGo(r[3]); } }, "Régler") : null;
      mods.appendChild(ptRow(r[0], r[1], h("div", { class: "pt-ctrls" }, r[2], go)));
    });
    return [stats, general, mods];
  }

  // ----- Modération -----
  function dcModeration(d, post) {
    var m = d.moderation || DC_DEF.moderation, bl = d.blacklist.cfg || DC_DEF.blacklist;
    var setMod = dcMod(post, "moderation"), setBl = dcMod(post, "blacklist");
    var cfg = dcCard("Réglages de modération", "Salon où le bot publie les sanctions, rôle de mute et durée de vie des avertissements.");
    cfg.appendChild(ptRow("Salon des sanctions", "Les cas de modération y sont publiés.", dcPicker(d, "channel", m.log_channel_id, "Salon des sanctions", function (v) { return setMod({ log_channel_id: v }); })));
    cfg.appendChild(ptRow("Rôle muet", "Donné aux membres réduits au silence.", dcPicker(d, "role", m.mute_role_id, "Rôle muet", function (v) { return setMod({ mute_role_id: v }); })));
    cfg.appendChild(ptRow("Expiration des avertissements", "Nombre de jours avant qu'un avertissement expire (0 = jamais).",
      dcNumber(m.warn_expiry_days, d.limits.warnExpiry[0], d.limits.warnExpiry[1], "Jours avant expiration", function (v) { return setMod({ warn_expiry_days: v }); })));

    var black = dcCard("Liste noire", d.blacklist.entries + (d.blacklist.entries > 1 ? " membres listés." : " membre listé.") + " Les membres s'ajoutent avec les commandes du bot.");
    black.appendChild(ptRow("Liste noire activée", "Sanctionne à leur arrivée les membres de la liste.", ptSwitch(bl.enabled, "Liste noire activée", function (v) { return setBl({ enabled: v }); })));
    black.appendChild(ptRow("Sanction", "Appliquée quand un membre listé rejoint le serveur.",
      dcChoice([["kick", "Expulsion"], ["ban", "Bannissement"], ["timeout", "Timeout"], ["none", "Aucune"]], bl.punishment, "Sanction de la liste noire", function (v) { return setBl({ punishment: v }); })));
    black.appendChild(ptRow("Salon des logs", "Où le bot signale une sanction de la liste noire.", dcPicker(d, "channel", bl.log_channel, "Salon des logs de la liste noire", function (v) { return setBl({ log_channel: v }); })));

    var recent = dcCard("Dernières sanctions", d.moderation_stats.cases ? "Les 15 plus récentes, sur " + d.moderation_stats.cases + " au total." : null);
    if (!d.moderation_stats.recent.length) recent.appendChild(h("p", { class: "dash-empty", text: "Aucune sanction enregistrée pour le moment." }));
    else {
      var table = h("table", { class: "dc-table" }, h("thead", {}, h("tr", {},
        h("th", { text: "Cas" }), h("th", { text: "Action" }), h("th", { text: "Membre" }), h("th", { text: "Par" }), h("th", { text: "Raison" }), h("th", { text: "Date" }))));
      var body = h("tbody");
      d.moderation_stats.recent.forEach(function (c) {
        body.appendChild(h("tr", { class: c.status && c.status !== "SUCCESS" ? "failed" : "" },
          h("td", { text: "#" + c.id }), h("td", {}, h("span", { class: "dc-act", text: c.action })), h("td", { text: c.user }),
          h("td", { text: c.moderator }), h("td", { class: "reason", text: c.reason }), h("td", { text: dcWhen(c.at) })));
      });
      table.appendChild(body);
      recent.appendChild(h("div", { class: "dc-scroll" }, table));
    }
    return [cfg, black, recent];
  }

  // ----- Sécurité -----
  function dcSecurity(d, post) {
    var out = [];
    function module(title, hint, key, cfg, rows) {
      var card = dcCard(title, hint);
      if (!cfg) { card.appendChild(dcNote(DC_NOTICE)); return card; }
      var set = dcMod(post, key);
      card.appendChild(ptRow(title + " activé", "Active ou coupe ce module sur le serveur.", ptSwitch(cfg.enabled, title + " activé", function (v) { return set({ enabled: v }); })));
      rows(card, cfg, set);
      return card;
    }
    out.push(module("Anti-raid", "Détection d'afflux massifs de membres. Les seuils, le mode et les réponses (verrouillage, quarantaine, honeypot) se règlent avec les commandes du bot.", "antiraid", d.antiraid.cfg, function (card, c, set) {
      card.appendChild(ptRow("Mode actuel", "Défini avec les commandes du bot.", dcChip(c.raid_mode ? "off" : "cfg", c.raid_mode ? "Raid en cours" : String(c.mode || "off"))));
      card.appendChild(ptRow("Salon des alertes", "Où le bot signale une attaque.", dcPicker(d, "channel", c.log_channel, "Salon des alertes anti-raid", function (v) { return set({ log_channel: v }); })));
    }));
    out.push(module("Captcha", "Chaque nouvel arrivant doit résoudre un captcha avant d'accéder au serveur.", "captcha", d.captcha.cfg, function (card, c, set) {
      card.appendChild(ptRow("Salon du captcha", "Où le captcha est présenté.", dcPicker(d, "channel", c.channel_id, "Salon du captcha", function (v) { return set({ channel_id: v }); })));
      card.appendChild(ptRow("Rôle donné après validation", "Attribué une fois le captcha réussi.", dcPicker(d, "role", c.role_id, "Rôle de validation", function (v) { return set({ role_id: v }); })));
      card.appendChild(ptRow("Temps imparti", "En minutes, avant l'échec.", dcNumber(c.timeout, d.limits.captchaTimeout[0], d.limits.captchaTimeout[1], "Minutes", function (v) { return set({ timeout: v }); }, 60000)));
      card.appendChild(ptRow("Essais autorisés", "Nombre de tentatives avant l'échec.", dcNumber(c.max_attempts, d.limits.captchaAttempts[0], d.limits.captchaAttempts[1], "Essais", function (v) { return set({ max_attempts: v }); })));
      card.appendChild(ptRow("Expulser en cas d'échec", "Sinon le membre reste sans accès.", ptSwitch(c.kick_on_fail, "Expulser en cas d'échec", function (v) { return set({ kick_on_fail: v }); })));
      card.appendChild(ptRow("Ignorer les bots", "Les bots ne passent pas le captcha.", ptSwitch(c.ignore_bots, "Ignorer les bots", function (v) { return set({ ignore_bots: v }); })));
    }));
    out.push(module("Logs", "Journal des événements du serveur (messages, membres, salons…). Les événements suivis se choisissent avec les commandes du bot.", "logs", d.logs.cfg, function (card, c, set) {
      card.appendChild(ptRow("Salon des logs", "Où le journal est publié.", dcPicker(d, "channel", c.channel_id, "Salon des logs", function (v) { return set({ channel_id: v }); })));
      card.appendChild(ptRow("Ignorer les bots", "Les actions des bots ne sont pas journalisées.", ptSwitch(c.ignore_bots, "Ignorer les bots", function (v) { return set({ ignore_bots: v }); })));
    }));
    return out;
  }

  // ----- Tickets : éditeur complet (catégories, embeds, rôles, avis, envoi du panneau) -----
  // Tout se modifie en local puis s'enregistre d'un coup (barre en bas). Le serveur valide tout et refuse ce que le bot refuserait.
  var TK_VARS = [["{ticketNumber}", "0001", "Numéro du ticket"], ["{memberTag}", "vyral", "Pseudo du membre"], ["{memberDisplayName}", "Vyral", "Nom affiché du membre"], ["{memberUserId}", "1385340488894124235", "Identifiant du membre"]];
  var TK_MAX = 25;
  function tkEmptyEmbed() { return { title: "", description: "", color: null, imageUrl: null, thumbnailUrl: null, footer: "" }; }
  function tkNewCategory() {
    return { id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), categoryId: null, emoji: "🎫", channelNamePattern: "{ticketNumber}", openEmbed: tkEmptyEmbed(), staffRoleIds: [], mentionRoleIds: [] };
  }
  function tkPayload(c) {   // ce que le serveur attend (le compteur et l'emplacement du panneau restent au bot)
    return {
      type: c.type, claimEnabled: c.claimEnabled, enabledButtons: c.enabledButtons, requiredRoleIds: c.requiredRoleIds, blacklistRoleIds: c.blacklistRoleIds, logsChannelId: c.logsChannelId,
      embed: c.embed, reviewEnabled: c.reviewEnabled, reviewChannelId: c.reviewChannelId, reviewScale: c.reviewScale,
      categories: c.categories.map(function (x) { return { id: x.id, categoryId: x.categoryId, emoji: x.emoji, channelNamePattern: x.channelNamePattern, openEmbed: x.openEmbed, staffRoleIds: x.staffRoleIds, mentionRoleIds: x.mentionRoleIds }; })
    };
  }
  function tkExample(pattern) {   // même nettoyage que le bot pour le nom du salon
    var s = pattern;
    TK_VARS.forEach(function (v) { s = s.split(v[0]).join(v[1]); });
    s = s.normalize("NFC").replace(/[^\p{L}\p{N}\-_]/gu, "-").replace(/-{2,}/g, "-").replace(/^[-_]+|[-_]+$/g, "").slice(0, 90);
    return s || "ticket-0001";
  }
  function catalogName(d, kind, id) {
    var list = d.catalog ? d.catalog[kind + "s"] : null, hit = list && list.filter(function (o) { return o.id === id; })[0];
    return hit ? (kind === "channel" ? "#" : "@") + hit.name : id;
  }

  function dcTickets(d, post) {
    var C = JSON.parse(JSON.stringify(d.tickets.config)), snap = JSON.stringify(tkPayload(C)), openCats = {}, focus = null;
    var saveBar, saveBtn, catsCard, pubCard;

    function dirty() { return JSON.stringify(tkPayload(C)) !== snap; }
    function touch() {
      var on = dirty();
      saveBar.hidden = !on;
      window.onbeforeunload = on ? function (e) { e.preventDefault(); e.returnValue = ""; } : null;
      if (pubCard) renderPublish();
    }

    // --- champs ---
    function field(label, control, hint) {
      return h("div", { class: "tk-field" }, h("span", { class: "tk-l", text: label }), control, hint ? h("small", { class: "tk-h", text: hint }) : null);
    }
    function remember(el) { el.addEventListener("focus", function () { focus = { el: el }; }); return el; }
    function input(value, max, label, set, placeholder) {
      var el = remember(h("input", { type: "text", maxlength: max, "aria-label": label, placeholder: placeholder || "" }));
      el.value = value || "";
      el.addEventListener("input", function () { set(el.value); touch(); });
      return el;
    }
    function area(value, max, label, set, rows) {
      var el = remember(h("textarea", { maxlength: max, rows: rows || 3, "aria-label": label, class: "tk-area" }));
      el.value = value || "";
      el.addEventListener("input", function () { set(el.value); touch(); });
      return el;
    }
    function select(options, value, label, set) {
      var el = h("select", { "aria-label": label });
      options.forEach(function (o) { el.appendChild(h("option", { value: o[0], text: o[1] })); });
      el.value = String(value);
      el.addEventListener("change", function () { set(el.value); touch(); });
      return el;
    }
    function sw(on, label, set) {
      var el = h("input", { type: "checkbox", role: "switch", "aria-label": label });
      el.checked = !!on;
      el.addEventListener("change", function () { set(el.checked); touch(); });
      return h("label", { class: "pt-sw" }, el, h("span", { class: "pt-knob" }));
    }
    // Un salon ou un rôle (liste du serveur ; sinon saisie de l'identifiant). types : types de salons acceptés.
    function pick(kind, value, label, set, types) {
      var opts = d.catalog ? d.catalog[kind + "s"] : null, el;
      if (opts) {
        el = h("select", { "aria-label": label }, h("option", { value: "", text: "— Aucun —" }));
        opts.forEach(function (o) {
          if (kind === "channel" && (types || [0, 5]).indexOf(o.type) < 0) return;
          el.appendChild(h("option", { value: o.id, text: (kind === "channel" ? (o.type === 4 ? "" : "#") : "") + o.name }));
        });
        if (value && !opts.some(function (o) { return o.id === value; })) el.appendChild(h("option", { value: value, text: value }));
        el.value = value || "";
        el.addEventListener("change", function () { set(el.value || null); touch(); });
      } else {
        el = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant", "aria-label": label });
        el.value = value || "";
        el.addEventListener("input", function () { set(el.value.trim() || null); touch(); });
      }
      return el;
    }
    // Plusieurs rôles : pastilles + ajout
    function chips(list, max, label, set) {
      var box = h("div", { class: "tk-chips", role: "group", "aria-label": label });
      var opts = d.catalog ? d.catalog.roles : null;
      function draw() {
        box.replaceChildren();
        var row = h("div", { class: "pt-chips" });
        if (!list.length) row.appendChild(h("span", { class: "pt-chip empty", text: "Aucun" }));
        list.forEach(function (id) {
          row.appendChild(h("span", { class: "pt-chip" }, h("span", { text: catalogName(d, "role", id) }),
            h("button", { class: "dash-x", type: "button", "aria-label": "Retirer " + catalogName(d, "role", id), onclick: function () {
              list.splice(list.indexOf(id), 1); set(list); draw(); touch();
            } }, "×")));
        });
        box.appendChild(row);
        if (list.length >= max) return box.appendChild(h("small", { class: "tk-h", text: max + " au maximum." }));
        if (opts) {
          var sel = h("select", { "aria-label": "Ajouter : " + label }, h("option", { value: "", text: "+ Ajouter un rôle…" }));
          opts.forEach(function (o) { if (list.indexOf(o.id) < 0) sel.appendChild(h("option", { value: o.id, text: "@" + o.name })); });
          sel.addEventListener("change", function () { if (!sel.value) return; list.push(sel.value); set(list); draw(); touch(); });
          box.appendChild(sel);
        } else {
          var t = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant du rôle", "aria-label": "Ajouter : " + label });
          box.appendChild(h("div", { class: "pt-ctrls" }, t, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
            var v = t.value.trim();
            if (!/^\d{15,25}$/.test(v)) return toast("Identifiant invalide", true);
            if (list.indexOf(v) < 0) list.push(v);
            set(list); draw(); touch();
          } }, "Ajouter")));
        }
      }
      draw();
      return box;
    }
    function color(value, label, set) {
      var inp = h("input", { type: "color", "aria-label": label }), clear = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Par défaut");
      var wrap = h("div", { class: "tk-color" }, inp, clear);
      function sync() { inp.value = value || "#5865f2"; wrap.classList.toggle("unset", !value); clear.hidden = !value; }
      inp.addEventListener("input", function () { value = inp.value; set(value); sync(); touch(); });
      clear.addEventListener("click", function () { value = null; set(null); sync(); touch(); });
      sync();
      return wrap;
    }
    function vars() {
      var row = h("div", { class: "tk-vars" }, h("span", { class: "tk-h", text: "Variables : " }));
      TK_VARS.forEach(function (v) {
        row.appendChild(h("button", { class: "tk-var", type: "button", title: v[2] + " (ex. " + v[1] + ")",
          onmousedown: function (e) { e.preventDefault(); },
          onclick: function () {
            if (!focus || !document.body.contains(focus.el)) return toast("Clique d'abord dans un champ de texte de la catégorie", true);
            var el = focus.el, a = el.selectionStart, b = el.selectionEnd;
            el.value = el.value.slice(0, a) + v[0] + el.value.slice(b);
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.focus(); el.setSelectionRange(a + v[0].length, a + v[0].length);
          } }, v[0]));
      });
      return row;
    }
    // Embed (titre, description, couleur, liens, pied de page) + aperçu
    function embedEditor(e, label, withVars) {
      var prev = h("div", { class: "tk-prev" });
      function drawPrev() {
        prev.style.borderLeftColor = e.color || "var(--line-strong)";
        put(prev, [
          e.title ? h("strong", { text: e.title }) : null,
          e.description ? h("p", { text: e.description }) : null,
          (!e.title && !e.description) ? h("em", { text: "Embed vide : le bot utilisera son texte par défaut." }) : null,
          (e.imageUrl || e.thumbnailUrl) ? h("small", { text: (e.imageUrl ? "Image définie" : "") + (e.imageUrl && e.thumbnailUrl ? " · " : "") + (e.thumbnailUrl ? "Miniature définie" : "") }) : null,
          e.footer ? h("small", { class: "ft", text: e.footer }) : null]);
      }
      function set(k) { return function (v) { e[k] = v; drawPrev(); }; }
      function link(k) { return function (v) { e[k] = v.trim() || null; drawPrev(); }; }
      drawPrev();
      return h("div", { class: "tk-embed" },
        field("Titre", input(e.title, 256, label + " — titre", set("title"))),
        field("Description", area(e.description, 4000, label + " — description", set("description"), 4)),
        h("div", { class: "tk-grid" },
          field("Couleur", color(e.color, label + " — couleur", function (v) { e.color = v; drawPrev(); })),
          field("Pied de page", input(e.footer, 256, label + " — pied de page", set("footer")))),
        h("div", { class: "tk-grid" },
          field("Image (lien)", input(e.imageUrl, 2000, label + " — image", link("imageUrl"), "https://…")),
          field("Miniature (lien)", input(e.thumbnailUrl, 2000, label + " — miniature", link("thumbnailUrl"), "https://…"))),
        withVars ? vars() : null,
        field("Aperçu", prev));
    }

    // --- 1. Général ---
    var btnLabels = { rename: ["Renommer", "Le staff peut renommer le salon du ticket."], addmember: ["Ajouter un membre", "Le staff peut ajouter un membre au ticket."], removemember: ["Retirer un membre", "Le staff peut retirer un membre du ticket."] };
    var general = dcCard("Ouverture des tickets", "Comment les membres ouvrent un ticket, qui peut le faire, et ce que le staff peut faire une fois le ticket ouvert.");
    general.appendChild(ptRow("Type d'ouverture", "Boutons (un par catégorie) ou un menu déroulant. À appliquer en renvoyant le panneau.",
      select([["button", "Boutons"], ["select", "Menu déroulant"]], C.type, "Type d'ouverture", function (v) { C.type = v; })));
    general.appendChild(ptRow("Bouton « Claim »", "Un membre du staff peut prendre un ticket en charge.", sw(C.claimEnabled, "Claim", function (v) { C.claimEnabled = v; })));
    ["rename", "addmember", "removemember"].forEach(function (k) {
      general.appendChild(ptRow(btnLabels[k][0], btnLabels[k][1], sw(C.enabledButtons.indexOf(k) >= 0, btnLabels[k][0], function (v) {
        C.enabledButtons = C.enabledButtons.filter(function (x) { return x !== k; });
        if (v) C.enabledButtons.push(k);
      })));
    });
    general.appendChild(ptRow("Rôle requis", "Seuls les membres ayant ce rôle peuvent ouvrir un ticket.", pick("role", C.requiredRoleIds[0] || null, "Rôle requis", function (v) { C.requiredRoleIds = v ? [v] : []; })));
    general.appendChild(h("div", { class: "pt-row tk-row" }, h("div", { class: "pt-t" }, h("strong", { text: "Rôles interdits" }), h("span", { text: "Les membres ayant l'un de ces rôles ne peuvent pas ouvrir de ticket (10 au maximum)." })),
      chips(C.blacklistRoleIds, 10, "Rôles interdits", function (l) { C.blacklistRoleIds = l; })));
    general.appendChild(ptRow("Salon des logs", "Le bot y publie l'ouverture et la fermeture des tickets.", pick("channel", C.logsChannelId, "Salon des logs", function (v) { C.logsChannelId = v; })));

    // --- 2. Embed du panneau ---
    var panelEmbed = dcCard("Message du panneau", "Le message que les membres voient dans le salon d'assistance, au-dessus des boutons.");
    panelEmbed.appendChild(embedEditor(C.embed, "Panneau", false));

    // --- 3. Catégories ---
    catsCard = h("div", { class: "dash-card" });
    function move(i, delta) { var j = i + delta; if (j < 0 || j >= C.categories.length) return; var t = C.categories[i]; C.categories[i] = C.categories[j]; C.categories[j] = t; renderCats(); touch(); }
    function categoryNode(c, i) {
      var dName = c.categoryId ? catalogName(d, "channel", c.categoryId).replace(/^#/, "") : "Catégorie " + (i + 1);
      var sum = h("summary", {}, h("span", { class: "tk-emo", text: c.emoji }), h("span", { class: "tk-name", text: dName }), h("span", { class: "tk-ex", text: "#" + tkExample(c.channelNamePattern) }));
      var ex = h("small", { class: "tk-h", text: "Exemple de nom : #" + tkExample(c.channelNamePattern) });
      var det = h("details", { class: "tk-cat" }, sum);
      det.open = !!openCats[c.id];
      det.addEventListener("toggle", function () { openCats[c.id] = det.open; });
      det.appendChild(h("div", { class: "tk-body" },
        h("div", { class: "tk-grid" },
          field("Émoji", input(c.emoji, 16, "Émoji de la catégorie " + (i + 1), function (v) { c.emoji = v.trim(); sum.firstChild.textContent = c.emoji; })),
          field("Catégorie Discord", pick("channel", c.categoryId, "Catégorie Discord " + (i + 1), function (v) { c.categoryId = v; sum.children[1].textContent = v ? catalogName(d, "channel", v).replace(/^#/, "") : "Catégorie " + (i + 1); }, [4]),
            "Où les salons de tickets sont créés. Son nom sert aussi de libellé au bouton.")),
        field("Nom du salon", input(c.channelNamePattern, 90, "Nom du salon de la catégorie " + (i + 1), function (v) { c.channelNamePattern = v; var t = "#" + tkExample(v); ex.textContent = "Exemple de nom : " + t; sum.lastChild.textContent = t; }, "{ticketNumber}")),
        ex,
        field("Rôles staff", chips(c.staffRoleIds, 10, "Rôles staff de la catégorie " + (i + 1), function (l) { c.staffRoleIds = l; }), "Ils voient et gèrent les tickets de cette catégorie."),
        field("Rôles mentionnés", chips(c.mentionRoleIds, 10, "Rôles mentionnés de la catégorie " + (i + 1), function (l) { c.mentionRoleIds = l; }), "Notifiés à l'ouverture d'un ticket."),
        h("h3", { class: "tk-sub", text: "Message d'ouverture" }),
        embedEditor(c.openEmbed, "Catégorie " + (i + 1), true),
        h("div", { class: "tk-acts" },
          h("button", { class: "btn btn-ghost btn-sm", type: "button", disabled: i === 0, onclick: function () { move(i, -1); } }, "↑ Monter"),
          h("button", { class: "btn btn-ghost btn-sm", type: "button", disabled: i === C.categories.length - 1, onclick: function () { move(i, 1); } }, "↓ Descendre"),
          h("button", { class: "btn btn-danger btn-sm", type: "button", onclick: function () {
            if (!window.confirm("Supprimer cette catégorie ? Les tickets déjà ouverts ne sont pas touchés.")) return;
            C.categories.splice(i, 1); renderCats(); touch();
          } }, "Supprimer"))));
      return det;
    }
    function renderCats() {
      catsCard.replaceChildren(h("h2", { text: "Catégories (" + C.categories.length + "/" + TK_MAX + ")" }),
        h("p", { class: "hint", text: "Une catégorie = un bouton (ou une entrée du menu) sur le panneau. Chacune a ses salons, ses rôles et son message d'ouverture." }));
      if (!C.categories.length) catsCard.appendChild(h("p", { class: "dash-empty", text: "Aucune catégorie pour le moment : ajoute-en une pour pouvoir envoyer le panneau." }));
      C.categories.forEach(function (c, i) { catsCard.appendChild(categoryNode(c, i)); });
      catsCard.appendChild(h("div", { class: "dash-actions" }, h("button", { class: "btn btn-ghost", type: "button", disabled: C.categories.length >= TK_MAX, onclick: function () {
        var c = tkNewCategory(); C.categories.push(c); openCats[c.id] = true; renderCats(); touch();
      } }, "+ Ajouter une catégorie")));
    }
    renderCats();

    // --- 4. Avis ---
    var review = dcCard("Avis", "Après la fermeture d'un ticket, le membre peut noter l'aide reçue.");
    review.appendChild(ptRow("Avis activés", "Demande une note et un commentaire à la fermeture.", sw(C.reviewEnabled, "Avis activés", function (v) { C.reviewEnabled = v; })));
    review.appendChild(ptRow("Salon des avis", "Où les avis sont publiés (obligatoire si les avis sont activés).", pick("channel", C.reviewChannelId, "Salon des avis", function (v) { C.reviewChannelId = v; })));
    review.appendChild(ptRow("Barème", "Note maximale que le membre peut donner.", select([["5", "Sur 5"], ["10", "Sur 10"]], C.reviewScale, "Barème des avis", function (v) { C.reviewScale = Number(v); })));

    // --- 5. Panneau Discord ---
    pubCard = h("div", { class: "dash-card" });
    var target = C.panelChannelId;
    function renderPublish() {
      var published = !!(C.panelChannelId && C.panelMessageId), blocked = dirty() || !C.categories.length;
      var sel = pick("channel", target, "Salon du panneau", function (v) { target = v; });
      var btn = h("button", { class: "btn btn-primary", type: "button", disabled: blocked, onclick: function () {
        if (!target) return toast("Choisis d'abord un salon", true);
        busy(btn, function () { return post({ action: "tickets_publish", channel: target }); }).then(function (r) {
          C.panelChannelId = r.channelId; C.panelMessageId = r.messageId; target = r.channelId; snap = JSON.stringify(tkPayload(C));
          toast(r.updated ? "Panneau mis à jour" : "Panneau envoyé"); renderPublish();
        }, fail);
      } }, published ? "Mettre à jour le panneau" : "Envoyer le panneau");
      put(pubCard, [h("h2", { text: "Panneau Discord" }),
        h("p", { class: "hint", text: "Publie le message avec les boutons. S'il existe déjà, il est modifié sur place ; dans un autre salon, l'ancien est supprimé." }),
        ptRow("État", published ? "Publié dans " + catalogName(d, "channel", C.panelChannelId) + "." : "Pas encore envoyé.", dcChip(published ? "on" : "none", published ? "Publié" : "Non envoyé")),
        ptRow("Salon d'envoi", "Salon textuel où le panneau est publié.", sel),
        h("div", { class: "dash-actions" }, btn),
        blocked ? h("p", { class: "hint dc-note", text: !C.categories.length ? "Ajoute une catégorie et enregistre avant d'envoyer le panneau." : "Enregistre tes modifications pour pouvoir envoyer ou mettre à jour le panneau avec la dernière version." }) : null]);
    }

    // --- barre d'enregistrement ---
    saveBtn = h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
      busy(saveBtn, function () { return post({ module: "tickets", config: tkPayload(C) }); }).then(function () {
        snap = JSON.stringify(tkPayload(C)); touch(); toast("Tickets enregistrés");
      }, fail);
    } }, "Enregistrer");
    saveBar = h("div", { class: "tk-bar", role: "region", "aria-label": "Modifications non enregistrées" },
      h("span", { text: "Modifications non enregistrées" }),
      h("div", { class: "pt-ctrls" },
        h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { if (window.confirm("Annuler toutes les modifications ?")) dcGo("dctk"); } }, "Annuler"),
        saveBtn));
    saveBar.hidden = true;
    renderPublish();

    var intro = dcCard("Tickets", "Configure ici tout le système de tickets du serveur. Rien n'est appliqué avant « Enregistrer » ; le bot lit ensuite la configuration en quelques secondes. " + (d.tickets.open ? d.tickets.open + " ticket(s) ouvert(s) en ce moment." : "Aucun ticket ouvert en ce moment."));
    return [intro, general, panelEmbed, catsCard, review, pubCard, saveBar];
  }

  // ----- Communauté -----
  // ----- Formulaires de configuration des modules (un bouton « Enregistrer » par module) -----
  // Champ : [colonne, libellé, aide, type, valeur par défaut, options]
  var DC_FORMS = {
    giveaway: ["Réglages des giveaways", "Valeurs par défaut. Le lancement et le tirage se font avec les commandes du bot.", [
      ["default_channel_id", "Salon par défaut", "Salon proposé pour les nouveaux concours.", "channel", null, { types: [0, 5] }],
      ["default_winner_count", "Gagnants par défaut", "De 1 à 20.", "number", 1, { min: 1, max: 20 }],
      ["required_role_id", "Rôle requis", "Vide : tout le monde peut participer.", "role", null]]],
    invitations: ["Invitations", "Les récompenses de rôles se règlent avec les commandes du bot.", [
      ["enabled", "Module activé", "", "bool", false],
      ["log_channel_id", "Salon des logs", "Arrivées et invitant.", "channel", null, { types: [0, 5] }],
      ["fake_age", "Âge minimum du compte (jours)", "En dessous, l'invitation est comptée comme fausse.", "number", 0, { min: 0, max: 30, factor: 86400000 }],
      ["ignore_bots", "Ignorer les bots", "", "bool", true],
      ["count_rejoins", "Compter les retours", "Un membre qui revient compte à nouveau.", "bool", false],
      ["stack_roles", "Cumuler les rôles", "", "bool", true]]],
    partnership: ["Partenariats", "Demandes de partenariat et annonces.", [
      ["enabled", "Module activé", "", "bool", false],
      ["review_channel", "Salon de validation", "Où le staff examine les demandes.", "channel", null, { types: [0, 5] }],
      ["announce_channel", "Salon des annonces", "Où les partenaires acceptés sont publiés.", "channel", null, { types: [0, 5] }],
      ["partner_role", "Rôle partenaire", "", "role", null],
      ["cooldown", "Délai entre deux demandes (heures)", "De 0 à 720.", "number", 86400000, { min: 0, max: 720, factor: 3600000 }],
      ["min_members", "Membres minimum", "Taille minimale du serveur demandeur.", "number", 0, { min: 0, max: 1000000 }]]],
    j2c: ["Salons vocaux temporaires", "Rejoindre le salon source crée un vocal personnel.", [
      ["enabled", "Module activé", "", "bool", false],
      ["source_channel_id", "Salon vocal source", "", "channel", null, { types: [2] }],
      ["category_id", "Catégorie", "Où créer les salons.", "channel", null, { types: [4] }],
      ["channel_name_pattern", "Nom des salons", "Exemple de variable : {memberName}.", "text", "{memberName}'s Channel", { max: 100 }],
      ["user_limit", "Limite de membres", "0 : illimité.", "number", 0, { min: 0, max: 99 }],
      ["ignore_bots", "Ignorer les bots", "", "bool", true]]],
    rules: ["Règlement", "Enregistre, puis envoie le règlement sur Discord.", [
      ["enabled", "Module activé", "", "bool", false],
      ["channel_id", "Salon du règlement", "", "channel", null, { types: [0, 5] }],
      ["role_id", "Rôle attribué", "Donné après acceptation.", "role", null],
      ["title", "Titre", "256 caractères maximum.", "text", "Règlement", { max: 256 }],
      ["description", "Texte", "4000 caractères maximum.", "area", "Merci de respecter les règles du serveur.", { max: 4000 }],
      ["ignore_bots", "Ignorer les bots", "", "bool", true]]]
  };

  function dcForm(d, post, key) {
    var spec = DC_FORMS[key], row = d.forms[key] || {}, values = {}, card = dcCard(spec[0], spec[1]);
    var btn = h("button", { class: "btn btn-primary btn-sm", type: "button", disabled: "" }, "Enregistrer");
    function dirty() { btn.disabled = false; }
    spec[2].forEach(function (f) {
      var col = f[0], label = f[1], type = f[3], o = f[5] || {}, v = row[col] == null ? f[4] : row[col], el;
      if (type === "bool") v = !!v;
      values[col] = v;
      function set(x) { values[col] = x; dirty(); }
      if (type === "bool") {
        var box = h("input", { type: "checkbox", role: "switch", "aria-label": label });
        box.checked = v;
        box.addEventListener("change", function () { values[f[0]] = this.checked; dirty(); });
        el = h("label", { class: "pt-sw" }, box, h("span", { class: "pt-knob" }));
      }
      else if ((type === "role" || type === "channel") && d.catalog) {
        el = h("select", { "aria-label": label }, h("option", { value: "", text: "— Aucun —" }));
        var list = d.catalog[type + "s"].filter(function (c) { return !o.types || o.types.indexOf(c.type) >= 0; });
        list.forEach(function (c) { el.appendChild(h("option", { value: c.id, text: (o.types && o.types[0] === 0 ? "#" : "") + c.name })); });
        if (v && !list.some(function (c) { return c.id === String(v); })) el.appendChild(h("option", { value: v, text: v }));
        el.value = v || "";
        el.addEventListener("change", function () { set(el.value || null); });
      } else {
        var num = type === "number", factor = o.factor || 1;
        el = h(type === "area" ? "textarea" : "input", { "aria-label": label, class: num ? "dc-num" : "dc-text" });
        if (type === "area") el.rows = 6; else el.type = num ? "number" : "text";
        if (num) { el.min = o.min; el.max = o.max; } else if (o.max) el.maxLength = o.max;
        el.value = v == null ? "" : num ? Math.round(v / factor) : v;
        el.addEventListener("input", function () { set(num ? Math.round(Number(el.value) * factor) : el.value.trim() || null); });
      }
      card.appendChild(ptRow(label, f[2], el));
    });
    btn.addEventListener("click", function () {
      btn.disabled = true;
      post({ module: key, values: values }).then(function () { d.forms[key] = values; toast("Enregistré"); }, function (e) { dirty(); fail(e); });
    });
    card.appendChild(h("div", { class: "pt-ctrls" }, btn, key === "rules" ? dcPublish(post, "rules") : null));
    return card;
  }

  // ----- Modules riches : [chemin, libellé, type, options] -----
  function dcMsg(p, name) {
    return [[p + ".enabled", name + " : activé", "bool"], [p + ".template.content", name + " : message", "area"], [p + ".template.embed.enabled", name + " : embed", "bool"],
      [p + ".template.embed.title", name + " : titre", "text"], [p + ".template.embed.description", name + " : description", "area"], [p + ".template.embed.color", name + " : couleur (#rrggbb)", "text"],
      [p + ".template.embed.thumbnail", name + " : miniature", "select", { options: ["none", "avatar", "server", "url"] }], [p + ".template.embed.thumbnailUrl", name + " : adresse de la miniature", "text"],
      [p + ".template.embed.image", name + " : image", "select", { options: ["none", "avatar", "server", "url"] }], [p + ".template.embed.imageUrl", name + " : adresse de l'image", "text"], [p + ".template.embed.footer", name + " : pied de page", "text"], [p + ".template.embed.author", name + " : auteur", "bool"], [p + ".template.embed.timestamp", name + " : horodatage", "bool"]];
  }
  function dcBlacklist(d, post) {
    var card = dcCard("Membres de la liste noire", "La sanction s'applique quand le membre rejoint le serveur. Les 100 derniers sont affichés.");
    var id = h("input", { type: "text", class: "dc-text", maxlength: 20, placeholder: "Identifiant du membre", "aria-label": "Identifiant du membre" });
    var why = h("input", { type: "text", class: "dc-text", maxlength: 500, placeholder: "Raison", "aria-label": "Raison" });
    function send(body) { post(body).then(function () { toast("Liste noire mise à jour"); dcGo(state.tab); }, fail); }
    card.appendChild(h("div", { class: "pt-ctrls" }, id, why, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () { send({ action: "bl_add", user: id.value.trim(), reason: why.value }); } }, "Ajouter")));
    d.banned.forEach(function (b) {
      card.appendChild(ptRow(b.username, b.reason, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { if (window.confirm("Retirer " + b.username + " de la liste noire ?")) send({ action: "bl_remove", user: String(b.user_id) }); } }, "Retirer")));
    });
    return card;
  }

  function dcWarns(d, post) {
    var card = dcCard("Sanctions automatiques", "Sanction appliquée à partir d'un nombre d'avertissements. La durée est requise pour les sanctions temporaires.");
    var lines = [], box = h("div", {}), names = { TIMEOUT: "Exclusion temporaire", MUTE: "Mute", TEMPMUTE: "Mute temporaire", KICK: "Expulsion", TEMPBAN: "Ban temporaire", BAN: "Ban" };
    function add(r) {
      var n = h("input", { type: "number", min: 1, max: 100, class: "dc-num", placeholder: "Avert.", "aria-label": "Nombre d'avertissements" }), a = h("select", { "aria-label": "Sanction" }, h("option", { value: "", text: "— Retirer —" })), t = h("input", { type: "number", min: 1, class: "dc-num", placeholder: "Min.", "aria-label": "Durée en minutes" });
      Object.keys(names).forEach(function (k) { a.appendChild(h("option", { value: k, text: names[k] })); });
      if (r) { n.value = r.count; a.value = r.action; t.value = r.duration ? r.duration / 60000 : ""; }
      lines.push({ n: n, a: a, t: t }); box.appendChild(h("div", { class: "pt-ctrls" }, n, a, t));
    }
    (((d.rich.warns[0] || {}).warn_escalation) || []).forEach(add);
    card.appendChild(box);
    card.appendChild(h("div", { class: "pt-ctrls" }, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { add(); } }, "Ajouter un palier"),
      h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
        var list = lines.filter(function (l) { return l.n.value && l.a.value; }).map(function (l) { return { count: Number(l.n.value), action: l.a.value, duration: l.t.value && /TIMEOUT|TEMP/.test(l.a.value) ? Math.round(Number(l.t.value) * 60000) : null }; });
        post({ action: "rich_save", module: "warns", values: { warn_escalation: list } }).then(function () { toast("Enregistré"); }, fail);
      } }, "Enregistrer")));
    return card;
  }

  function dcAddRole(d, post, id) {
    var s = h("select", { "aria-label": "Rôle à ajouter" }, h("option", { value: "", text: "— Rôle à ajouter —" }));
    (d.catalog ? d.catalog.roles : []).forEach(function (r) { s.appendChild(h("option", { value: r.id, text: r.name })); });
    return h("div", { class: "pt-ctrls" }, s, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
      post({ action: "rr_add", id: id, role: s.value }).then(function () { toast("Rôle ajouté"); dcGo(state.tab); }, fail);
    } }, "Ajouter le rôle"));
  }

  // Petit formulaire d'action : [clé, libellé, type]
  function dcAction(d, post, title, hint, action, fields, label) {
    var card = dcCard(title, hint), get = {};
    fields.forEach(function (f) {
      var el;
      if (f[2] === "channel") {
        el = h("select", { "aria-label": f[1] });
        (d.catalog ? d.catalog.channels : []).forEach(function (c) { if (c.type === 0 || c.type === 5) el.appendChild(h("option", { value: c.id, text: "#" + c.name })); });
      } else el = h("input", { type: f[2], class: f[2] === "number" ? "dc-num" : "dc-text", "aria-label": f[1], min: 0 });
      get[f[0]] = function () { return f[2] === "number" ? (el.value === "" ? null : Number(el.value)) : el.value.trim(); };
      card.appendChild(ptRow(f[1], "", el));
    });
    card.appendChild(h("div", { class: "pt-ctrls" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function (ev) {
      var btn = ev.currentTarget, body = { action: action };
      Object.keys(get).forEach(function (k) { body[k] = get[k](); });
      btn.disabled = true;
      post(body).then(function () { toast("C'est fait"); dcGo(state.tab); }, function (e) { btn.disabled = false; fail(e); });
    } }, label)));
    return card;
  }

  function dcLive(d, post) {
    var start = dcAction(d, post, "Lancer un giveaway", "Le message est publié tout de suite.", "gw_start",
      [["prize", "Lot", "text"], ["channel", "Salon", "channel"], ["minutes", "Durée (minutes)", "number"], ["winners", "Gagnants", "number"]], "Lancer");
    d.running.forEach(function (g) {
      start.appendChild(ptRow(g.prize, "Fin prévue : " + new Date(Number(g.ends_at)).toLocaleString("fr-FR"), h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
        if (window.confirm("Terminer ce giveaway et tirer au sort ?")) post({ action: "gw_end", id: g.id }).then(function () { toast("Tirage demandé au bot"); }, fail);
      } }, "Terminer")));
      start.appendChild(ptRow("", "", h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
        if (window.confirm("Annuler « " + g.prize + " » sans tirage ?")) post({ action: "gw_cancel", id: g.id }).then(function () { toast("Giveaway annulé"); dcGo(state.tab); }, fail);
      } }, "Annuler")));
    });
    d.finished.forEach(function (g) {
      start.appendChild(ptRow(g.prize, "Terminé", h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
        if (window.confirm("Refaire le tirage de « " + g.prize + " » ?")) post({ action: "gw_reroll", id: g.id }).then(function () { toast("Nouveau tirage demandé au bot"); dcGo(state.tab); }, fail);
      } }, "Nouveau tirage")));
    });
    return [start,
      dcAction(d, post, "Niveau d'un membre", "Fixe le niveau et l'XP correspondante.", "xp_set", [["user", "Identifiant du membre", "text"], ["level", "Niveau", "number"]], "Appliquer"),
      dcAction(d, post, "Bonus d'invitations", "Remplace le bonus actuel du membre.", "bonus_set", [["user", "Identifiant du membre", "text"], ["bonus", "Bonus", "number"]], "Appliquer")];
  }

  function dcMore(d, post, tab) {
    var r = d.rich, out = [], pun = ["warn", "timeout", "kick", "ban", "lockdown", "none"];
    if (tab === "dcmod") out.push(dcWarns(d, post), dcBlacklist(d, post));
    if (tab === "dccom") {
      out = out.concat(dcLive(d, post));
      out.push(dcRich(d, post, "levels", "Niveaux : récompenses et exclusions", "Rôles gagnés par niveau, salons et rôles sans XP.", r.levels[0] || {},
        [["rewards", "Récompenses", "rewards", { key: "level" }], ["ignored_channels", "Salons ignorés", "channels"], ["ignored_roles", "Rôles ignorés", "roles"]]));
      out.push(dcRich(d, post, "invitations", "Invitations : récompenses", "Rôles gagnés par nombre d'invitations.", r.invitations[0] || {}, [["rewards", "Récompenses", "rewards", { key: "invites" }]]));
    }
    if (tab === "dcsec") {
      out.push(dcRich(d, post, "captcha", "Captcha : mise en place", "Salon de vérification et rôle donné après réussite.", r.captcha[0] || {},
        [["enabled", "Module activé", "bool"], ["channel_id", "Salon", "channel"], ["role_id", "Rôle", "select", { role: true }]]));
      var row = r.antiraid[0] || {}, names = { spam: "Spam", mentions: "Mentions", links: "Liens", emojis: "Émojis", joins: "Arrivées massives", bots: "Bots", nuke: "Anti-nuke", selfbots: "Selfbots", badword: "Mots interdits" };
      var f = [["whitelisted_users", "Membres autorisés (un identifiant par ligne)", "lines"], ["whitelisted_roles", "Rôles autorisés", "roles"], ["whitelisted_channels", "Salons ignorés", "channels"],
        ["quarantine.enabled", "Quarantaine", "bool"], ["quarantine.role", "Rôle de quarantaine", "select", { role: true }], ["honeypot.enabled", "Salon piège", "bool"], ["honeypot.channels", "Salons pièges", "channels"], ["honeypot.punishment", "Sanction du piège", "select", { options: pun }]];
      out.push(dcRich(d, post, "antiraid", "Anti-raid : exceptions et pièges", "Listes blanches, quarantaine et salon piège.", row, f));
      out.push(dcRich(d, post, "antiraid", "Anti-raid : verrouillage", "Appliqué pendant le mode raid.", row, [["lockdown.slowmode", "Mode lent (secondes)", "number", { factor: 1 }], ["lockdown.blockJoins", "Bloquer les arrivées", "bool"], ["lockdown.blockMessages", "Bloquer les messages", "bool"]]));
      Object.keys(names).forEach(function (m) {
        var p = "modules." + m + ".", g = [[p + "enabled", "Activé", "bool"], [p + "limit", "Seuil", "number", { factor: 1 }], [p + "interval", "Fenêtre (secondes)", "number", { factor: 1000 }], [p + "punishment", "Sanction", "select", { options: pun }], [p + "duration", "Durée de la sanction (minutes)", "number"]];
        if (m === "mentions") g.push([p + "maxUserMentions", "Mentions de membres max", "number", { factor: 1 }], [p + "maxRoleMentions", "Mentions de rôles max", "number", { factor: 1 }], [p + "allowEveryone", "Autoriser @everyone", "bool"]);
        if (m === "joins") g.push([p + "maxAge", "Âge minimum des comptes (jours)", "number", { factor: 86400000 }]);
        if (m === "links") g.push([p + "blockDiscordInvites", "Bloquer les invitations Discord", "bool"]);
        if (m === "nuke") g.push([p + "channelThreshold", "Seuil de salons", "number", { factor: 1 }], [p + "roleThreshold", "Seuil de rôles", "number", { factor: 1 }], [p + "webhookThreshold", "Seuil de webhooks", "number", { factor: 1 }]);
        if (m === "badword") g.push([p + "bannedWords", "Mots interdits (un par ligne)", "lines"]);
        if (m === "links") g.push([p + "allowedDomains", "Domaines autorisés", "lines"], [p + "blockedDomains", "Domaines bloqués", "lines"]);
        out.push(dcRich(d, post, "antiraid", "Anti-raid : " + names[m], "", row, g));
      });
    }
    return out;
  }

  // Liste de récompenses : un nombre et un rôle par ligne.
  function dcRewards(d, key, current, set) {
    var box = h("div", { class: "dc-rewards" }), lines = [];
    function emit() { set(lines.filter(function (l) { return l.n.value && l.s.value; }).map(function (l) { var o = { roleId: l.s.value }; o[key] = Number(l.n.value); return o; })); }
    function add(item) {
      var n = h("input", { type: "number", min: 1, class: "dc-num", "aria-label": key === "level" ? "Niveau" : "Invitations", placeholder: key === "level" ? "Niveau" : "Invit." }), s = h("select", { "aria-label": "Rôle" }, h("option", { value: "", text: "— Retirer —" }));
      (d.catalog ? d.catalog.roles : []).forEach(function (r) { s.appendChild(h("option", { value: r.id, text: r.name })); });
      if (item) { n.value = item[key]; s.value = item.roleId; }
      n.addEventListener("input", emit); s.addEventListener("change", emit);
      lines.push({ n: n, s: s }); box.insertBefore(h("div", { class: "pt-ctrls" }, n, s), more);
    }
    var more = h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { add(); } }, "Ajouter");
    box.appendChild(more); (current || []).forEach(add);
    return box;
  }

  function dcRich(d, post, key, title, hint, row, fields) {
    var values = {}, card = h("details", { class: "dash-card dc-mod" }, h("summary", {}, h("h2", { text: title })), h("p", { class: "hint", text: hint }));
    var btn = h("button", { class: "btn btn-primary btn-sm", type: "button" }, "Enregistrer");
    fields.forEach(function (f) {
      var path = f[0], type = f[2], o = f[3] || {}, el, box;
      var v = path.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, row);
      function set(x) { values[path] = x; }
      if (type === "rewards") el = dcRewards(d, o.key, v, set);
      else if (type === "lines") {
        el = h("textarea", { "aria-label": f[1], class: "dc-text", rows: 4 }); el.value = (v || []).join("\n");
        el.addEventListener("input", function () { set(el.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean)); });
      } else if (type === "bool") {
        box = h("input", { type: "checkbox", role: "switch", "aria-label": f[1] });
        box.checked = !!v;
        box.addEventListener("change", function () { set(this.checked); });
        el = h("label", { class: "pt-sw" }, box, h("span", { class: "pt-knob" }));
      } else if (type === "channel" || type === "channels" || type === "roles" || type === "select") {
        var multi = type === "roles" || type === "channels";
        var list = o.role ? (d.catalog ? d.catalog.roles : []) : type === "select" ? o.options.map(function (x) { return { id: x, name: x }; })
          : d.catalog ? d.catalog[type === "roles" ? "roles" : "channels"].filter(function (c) { return type === "roles" || c.type === 0 || c.type === 5; }) : [];
        el = h("select", { "aria-label": f[1] }, type === "channel" || o.role ? h("option", { value: "", text: "— Aucun —" }) : null);
        if (multi) { el.multiple = true; el.size = 5; el.className = "dc-multi"; }
        var cur = [].concat(v || []).map(String);
        cur.forEach(function (id) { if (!list.some(function (c) { return c.id === id; })) list = list.concat({ id: id, name: id }); });
        list.forEach(function (c) { var opt = h("option", { value: c.id, text: c.name }); opt.selected = cur.indexOf(c.id) >= 0; el.appendChild(opt); });
        if (!multi) el.value = v || "";
        el.addEventListener("change", function () { set(multi ? Array.prototype.map.call(el.selectedOptions, function (x) { return x.value; }) : el.value || null); });
      } else {
        el = h(type === "area" ? "textarea" : "input", { "aria-label": f[1], class: type === "number" ? "dc-num" : "dc-text" });
        if (type === "area") el.rows = 3; else el.type = type === "number" ? "number" : "text";
        el.value = v == null ? "" : type === "number" ? v / (o.factor || 60000) : v;
        el.addEventListener("input", function () { set(type === "number" ? Math.round(Number(el.value) * (o.factor || 60000)) : el.value); });
      }
      card.appendChild(ptRow(f[1], "", el));
    });
    function send(extra) {
      btn.disabled = true;
      extra.action = "rich_save"; extra.module = key; extra.id = row.id;
      post(extra).then(function () { toast("Enregistré"); dcGo(state.tab); }, function (e) { btn.disabled = false; fail(e); });
    }
    btn.addEventListener("click", function () { send({ values: values }); });
    card.appendChild(h("div", { class: "pt-ctrls" }, btn, key === "horaire" && row.id ? h("button", { class: "btn btn-ghost btn-sm", type: "button",
      onclick: function () { if (window.confirm("Supprimer ce message programmé ?")) send({ remove: true }); } }, "Supprimer") : null));
    return card;
  }

  function dcPublish(post, key, id) {
    return h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function (ev) {
      var btn = ev.currentTarget; btn.disabled = true;
      post({ action: "panel_publish", module: key, id: id }).then(function () { toast("Panneau envoyé sur Discord"); }, fail).then(function () { btn.disabled = false; });
    } }, "Envoyer sur Discord");
  }

  function dcNewPanel(d, post) {
    var card = dcCard("Nouveau panneau de rôles", "Un bouton est créé par rôle. Enregistre, puis envoie le panneau depuis sa carte.");
    var name = h("input", { type: "text", class: "dc-text", maxlength: 100, "aria-label": "Nom" }), channel = h("select", { "aria-label": "Salon" }), roles = h("select", { "aria-label": "Rôles", class: "dc-multi" });
    roles.multiple = true;
    if (d.catalog) {
      d.catalog.channels.forEach(function (c) { if (c.type === 0 || c.type === 5) channel.appendChild(h("option", { value: c.id, text: "#" + c.name })); });
      d.catalog.roles.forEach(function (r) { roles.appendChild(h("option", { value: r.id, text: r.name })); });
    }
    card.appendChild(ptRow("Nom", "", name)); card.appendChild(ptRow("Salon", "", channel)); card.appendChild(ptRow("Rôles", "Ctrl ou Cmd pour en choisir plusieurs.", roles));
    card.appendChild(h("div", { class: "pt-ctrls" }, h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
      post({ action: "rr_create", name: name.value.trim(), channel: channel.value, roles: Array.prototype.map.call(roles.selectedOptions, function (o) { return o.value; }) })
        .then(function () { toast("Panneau créé"); dcGo("dccom"); }, fail);
    } }, "Créer le panneau")));
    return card;
  }

  function dcRichCards(d, post) {
    var r = d.rich, out = [];
    out.push(dcRich(d, post, "aeroport", "Aéroport", "Arrivées, départs, message privé et rôles automatiques.", r.aeroport[0] || {},
      [["ignore_bots", "Ignorer les bots", "bool"], ["autoroles", "Rôles automatiques", "roles"], ["arrival.channelId", "Salon des arrivées", "channel"], ["departure.channelId", "Salon des départs", "channel"]]
        .concat(dcMsg("arrival", "Arrivée"), dcMsg("departure", "Départ"), dcMsg("dm", "Message privé"))));
    out.push(dcRich(d, post, "stafflist", "Liste du staff", "Le bot la publie dans la trentaine de secondes qui suit l'enregistrement.", r.stafflist[0] || {},
      [["enabled", "Module activé", "bool"], ["channel_id", "Salon", "channel"], ["title", "Titre", "text"], ["description", "Description", "area"], ["role_ids", "Rôles affichés", "roles"], ["show_status", "Afficher les statuts", "bool"], ["ignore_bots", "Ignorer les bots", "bool"]]));
    var names = { members: "Membres", online: "En ligne", boosts: "Boosts", owner: "Fondateur", created: "Création", channels: "Salons", roles: "Rôles" };
    out.push(dcRich(d, post, "informationpanel", "Panneau d'informations", "Statistiques du serveur actualisées automatiquement.", r.informationpanel[0] || {},
      [["enabled", "Module activé", "bool"], ["channel_id", "Salon", "channel"], ["title", "Titre", "text"], ["description", "Description", "area"], ["interval", "Actualisation (minutes)", "number"]]
        .concat(Object.keys(names).map(function (k) { return ["fields." + k, "Afficher : " + names[k], "bool"]; }))));
    var job = [["enabled", "Activé", "bool"], ["channel_id", "Salon", "channel"], ["interval", "Intervalle (minutes)", "number"], ["content", "Message", "area"], ["embed.enabled", "Embed", "bool"], ["embed.title", "Titre de l'embed", "text"], ["embed.description", "Description de l'embed", "area"], ["embed.color", "Couleur (#rrggbb)", "text"]];
    r.horaire.forEach(function (j, i) { out.push(dcRich(d, post, "horaire", "Message programmé " + (i + 1), "", j, job)); });
    if (r.horaire.length < 10) out.push(dcRich(d, post, "horaire", "Nouveau message programmé", "Salon et intervalle obligatoires.", {}, job));
    r.reactionroles.forEach(function (p) {
      var fields = [["name", "Nom", "text"], ["channel_id", "Salon", "channel"], ["enabled", "Activé", "bool"], ["mode", "Mode", "select", { options: ["normal", "unique", "verify", "drop", "reversed"] }], ["embed.title", "Titre", "text"], ["embed.description", "Description", "area"], ["embed.color", "Couleur (#rrggbb)", "text"], ["embed.footer", "Pied de page", "text"], ["max_roles", "Rôles maximum par membre (0 : illimité)", "number", { factor: 1 }], ["cooldown_ms", "Délai entre deux clics (secondes)", "number", { factor: 1000 }], ["dm_notify", "Prévenir en message privé", "bool"], ["log_channel_id", "Salon des logs", "channel"]];
      (p.entries || []).forEach(function (x, i) { var n = "Rôle " + (i + 1); fields.push(["entries." + i + ".label", n + " : libellé", "text"], ["entries." + i + ".roles", n + " : rôles", "roles"], ["entries." + i + ".enabled", n + " : activé", "bool"], ["entries." + i + ".durationMs", n + " : durée (minutes, 0 : permanent)", "number"], ["entries." + i + ".minAccountAgeMs", n + " : âge du compte (jours)", "number", { factor: 86400000 }], ["entries." + i + ".minMemberAgeMs", n + " : ancienneté sur le serveur (jours)", "number", { factor: 86400000 }], ["entries." + i + ".requiredRoles", n + " : rôles requis", "roles"], ["entries." + i + ".deniedRoles", n + " : rôles interdits", "roles"]); });
      var panel = dcRich(d, post, "reactionroles", "Rôles-réactions : " + p.name, "Enregistre avant d'envoyer.", p, fields);
      panel.appendChild(dcAddRole(d, post, p.id));
      panel.appendChild(dcPublish(post, "reactionroles", p.id));
      out.push(panel);
    });
    out.push(dcNewPanel(d, post));
    return out;
  }

  function dcCommunity(d, post) {
    var lv = d.levels.cfg || DC_DEF.levels, set = dcMod(post, "levels"), L = d.limits;
    var lvl = dcCard("Niveaux", "Les membres gagnent de l'XP en écrivant. Les récompenses de rôles et les salons ignorés se règlent avec les commandes du bot.");
    lvl.appendChild(ptRow("Niveaux activés", "Active ou coupe le gain d'XP.", ptSwitch(lv.enabled, "Niveaux activés", function (v) { return set({ enabled: v }); })));
    lvl.appendChild(ptRow("XP minimum par message", "Entre " + L.xp[0] + " et " + L.xp[1] + ".", dcNumber(lv.xp_min, L.xp[0], L.xp[1], "XP minimum", function (v) { return set({ xp_min: v }); })));
    lvl.appendChild(ptRow("XP maximum par message", "Doit rester supérieur ou égal au minimum.", dcNumber(lv.xp_max, L.xp[0], L.xp[1], "XP maximum", function (v) { return set({ xp_max: v }); })));
    lvl.appendChild(ptRow("Délai entre deux gains", "En secondes (de " + L.cooldown[0] / 1000 + " s à 24 h).", dcNumber(lv.cooldown, L.cooldown[0], L.cooldown[1], "Secondes", function (v) { return set({ cooldown: v }); }, 1000)));
    lvl.appendChild(ptRow("Annoncer les passages de niveau", "Envoie un message quand un membre monte.", ptSwitch(lv.notify_enabled, "Annoncer les passages de niveau", function (v) { return set({ notify_enabled: v }); })));
    lvl.appendChild(ptRow("Salon des annonces", "Vide : le message est envoyé là où le membre écrit.", dcPicker(d, "channel", lv.notify_channel_id, "Salon des annonces", function (v) { return set({ notify_channel_id: v }); })));
    lvl.appendChild(ptRow("Message d'annonce", "Variables : {user} et {level}. " + L.notify + " caractères maximum.", dcText(lv.notify_message, L.notify, "Message d'annonce", "", function (v) { return set({ notify_message: v }); })));
    lvl.appendChild(ptRow("Cumuler les rôles de récompense", "Sinon, seul le dernier rôle gagné est conservé.", ptSwitch(lv.stack_roles, "Cumuler les rôles", function (v) { return set({ stack_roles: v }); })));

    var top = dcCard("Classement", d.levels.members ? "Les 10 premiers, sur " + d.levels.members + " membres classés." : null);
    if (!d.levels.top.length) top.appendChild(h("p", { class: "dash-empty", text: "Personne n'est encore classé." }));
    else {
      var ol = h("ol", { class: "dc-rank" });
      d.levels.top.forEach(function (u, i) {
        ol.appendChild(h("li", {}, h("span", { class: "pos", text: String(i + 1) }),
          h("span", { class: "who", title: u.id, text: u.name || "Membre …" + u.id.slice(-4) }),
          h("span", { class: "xp", text: "Niv. " + u.level + " · " + u.xp.toLocaleString("fr-FR") + " XP" })));
      });
      top.appendChild(ol);
    }

    var tk = d.tickets, tkCard = dcCard("Tickets", "Résumé. La configuration complète (catégories, embeds, rôles, avis, panneau) est dans l'onglet Tickets.");
    tkCard.appendChild(ptRow("Tickets ouverts", tk.total + " créés depuis le début.", dcChip(tk.open ? "on" : "none", String(tk.open))));
    tkCard.appendChild(ptRow("Catégories", tk.config.categories.length ? "Boutons ou menu du panneau." : "Aucune catégorie configurée.", dcChip(tk.config.categories.length ? "cfg" : "none", String(tk.config.categories.length))));
    tkCard.appendChild(ptRow("Éditeur de tickets", "Tout régler depuis le site.", h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { dcGo("dctk"); } }, "Ouvrir")));

    var gw = d.giveaways, gwCard = dcCard("Giveaways", "Le lancement et le tirage se font avec les commandes du bot.");
    gwCard.appendChild(ptRow("En cours", gw.total + " lancés depuis le début.", dcChip(gw.active ? "on" : "none", String(gw.active))));
    if (gw.cfg) gwCard.appendChild(ptRow("Gagnants par défaut", "Nombre de gagnants si rien n'est précisé.", dcChip("cfg", String(gw.cfg.default_winner_count))));
    return [lvl, top, tkCard, gwCard].concat(["giveaway", "invitations", "partnership", "j2c", "rules"].map(function (k) { return dcForm(d, post, k); }), dcRichCards(d, post));
  }

  /* ---------- Démarrage ---------- */

  var params = new URLSearchParams(location.search);

  // Choisit l'écran d'après l'adresse (au chargement, et avec les boutons précédent / suivant du navigateur)
  function route() {
    if (!state.me) return;
    var parts = location.pathname.replace(/\/+$/, "").split("/");
    var tab = TAB_OF[parts[2]], id = /^\d+$/.test(parts[3] || "") ? parts[3] : location.hash.replace("#", "");
    var g = state.me.guilds.filter(function (x) { return x.id === id && (x.bot !== false || x.protect === true || x.p2 === true || x.dc === true); })[0];
    if (!g) { state.want = tab || null; return renderGuilds(); }
    if (state.guild && state.guild.id === g.id && state.data) {   // même serveur : on change juste d'onglet
      state.tab = allowed(g, tab) ? tab : state.tab;
      return renderGuild();
    }
    openGuild(g, tab, true);
  }

  var LOGIN_PATH = "/dashboard/login";
  function showLogin() {
    try { localStorage.removeItem(SEEN_KEY); } catch (x) { /* rien */ }
    boot.skip();
    if (location.pathname.replace(/\/+$/, "") !== LOGIN_PATH) history.replaceState(null, "", LOGIN_PATH + location.search);
    renderLogin(params.get("erreur"));
  }

  api("/api/me?soft=1").then(function (me) {
    if (me && me.guest) return showLogin();
    state.me = me;
    try { localStorage.setItem(SEEN_KEY, "1"); } catch (e) { /* stockage bloqué : pas de loader au prochain passage */ }
    if (location.pathname.replace(/\/+$/, "") === LOGIN_PATH) history.replaceState(null, "", "/dashboard");   // déjà connecté : pas de page de connexion
    route();
    window.addEventListener("popstate", route);
    boot.done();
  }, function (e) {
    if (e.status === 401) return showLogin();
    boot.done();
    view.replaceChildren(h("div", { class: "dash-error", role: "alert", text: "Le dashboard est momentanément indisponible. Réessaie dans un instant." }));
  });
})();
