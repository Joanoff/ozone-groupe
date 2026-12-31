(function () {
  "use strict";

  var GROUPS = ["Devcenter", "Devcenter · Modération", "Devcenter · Communauté", "Devcenter · Serveur"];

  var ICONS = {
    dc: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>',
    dcmod: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    dcbl: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m17 8 5 5M22 8l-5 5"/>',
    dcar: '<path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z"/><path d="M12 8v4M12 16h.01"/>',
    dccap: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m8 12 3 3 5-6"/>',
    dclog: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    dclv: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    dcgw: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    dcinv: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
    dcpart: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
    dcrr: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
    dctk: '<path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z"/><path d="M13 5v2M13 11v2M13 17v2"/>',
    dcj2c: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/>',
    dcaero: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>',
    dcrules: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
    dcstaff: '<path d="M12 2l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 14.4l-4.8 2.5.9-5.4L4.2 7.7l5.4-.8z"/>',
    dcinfo: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    dchor: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    dcprof: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    dccontainer: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M11 8h6M11 12h6M11 16h3"/>',
    dcabs: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16h6"/>',
    dcbak: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    dcbump: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10.3 21a2 2 0 0 0 3.4 0"/>',
    dccas: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>'
  };

  var DEFS = [
    ["dc", "devcenter", "Vue d'ensemble", 0, "L'état de chaque module sur ce serveur, et le préfixe du bot.", "c'est lui qui fournit tous ces modules."],
    ["dcmod", "dc-moderation", "Modération", 1, "Sanctions, avertissements, paliers automatiques et historique des cas.", "c'est lui qui modère ton serveur."],
    ["dcbl", "dc-liste-noire", "Liste noire", 1, "Sanctionne automatiquement, à leur arrivée, les membres de la liste.", "c'est lui qui applique la liste noire."],
    ["dcar", "dc-anti-raid", "Anti-raid", 1, "Détection des raids, spam, liens, mentions, anti-nuke, quarantaine et salon piège.", "c'est lui qui protège ton serveur."],
    ["dccap", "dc-captcha", "Captcha", 1, "Chaque nouvel arrivant résout un captcha avant d'accéder au serveur.", "c'est lui qui vérifie les nouveaux arrivants."],
    ["dclog", "dc-logs", "Logs", 1, "Journal des événements du serveur : messages, membres, salons, rôles…", "c'est lui qui tient le journal du serveur."],
    ["dclv", "dc-niveaux", "Niveaux", 2, "XP, niveaux, annonces, récompenses de rôles et classement.", "ce sont ses niveaux et son classement."],
    ["dcgw", "dc-giveaways", "Giveaways", 2, "Concours avec tirage au sort : lancement, fin, annulation et nouveau tirage.", "c'est lui qui organise les giveaways."],
    ["dcinv", "dc-invitations", "Invitations", 2, "Suivi des invitations, faux comptes et récompenses de rôles.", "c'est lui qui suit les invitations."],
    ["dcpart", "dc-partenariats", "Partenariats", 2, "Demandes de partenariat, validation et annonces.", "ce sont ses partenariats."],
    ["dcrr", "dc-roles-reactions", "Rôles-réactions", 2, "Panneaux où les membres choisissent leurs rôles.", "ce sont ses rôles-réactions."],
    ["dctk", "dc-tickets", "Tickets", 2, "Panneau d'assistance, catégories, messages d'ouverture et avis.", "c'est lui qui gère les tickets."],
    ["dcbump", "dc-bump", "Alerte bump", 2, "Rappel automatique après chaque bump, sur les plateformes de ton choix.", "c'est lui qui envoie les rappels de bump."],
    ["dccas", "dc-casino", "Casino", 2, "Jeux, jetons, vols et classement des membres.", "c'est lui qui anime le casino."],
    ["dcabs", "dc-absences", "Absences", 3, "Déclaration, validation et suivi des absences.", "c'est lui qui gère les absences."],
    ["dcbak", "dc-sauvegardes", "Sauvegardes", 3, "Sauvegardes automatiques du serveur et liste des points de restauration.", "c'est lui qui sauvegarde ton serveur."],
    ["dcprof", "dc-profil", "Profil Bot", 3, "Nom, photo, bannière et description du bot sur ce serveur.", "c'est son apparence qui change."],
    ["dcj2c", "dc-vocaux", "Vocaux temporaires", 3, "Rejoindre le salon source crée un vocal personnel.", "ce sont ses salons vocaux temporaires."],
    ["dcaero", "dc-aeroport", "Aéroport", 3, "Messages d'arrivée et de départ, message privé et rôles automatiques.", "c'est lui qui accueille les membres."],
    ["dcrules", "dc-reglement", "Règlement", 3, "Règlement du serveur, avec bouton d'acceptation et rôle donné.", "c'est lui qui gère le règlement."],
    ["dcstaff", "dc-staff", "Liste du staff", 3, "Liste du staff mise à jour automatiquement.", "c'est lui qui tient la liste du staff."],
    ["dcinfo", "dc-infos", "Panneau d'informations", 3, "Statistiques du serveur actualisées automatiquement.", "c'est lui qui publie le panneau d'informations."],
    ["dchor", "dc-horaires", "Messages horaires", 3, "Messages envoyés à intervalle régulier (10 au maximum).", "ce sont ses messages programmés."],
    ["dccontainer", "container", "Container", 3, "Créez et personnalisez un container de A à Z, puis publiez-le.", "c'est lui qui publie les containers."]
  ];
  var MODULES = DEFS.map(function (d) { return { tab: d[0], slug: d[1], title: d[2], group: d[3], desc: d[4], lock: d[5], ic: ICONS[d[0]] }; });
  var BY_TAB = {};
  MODULES.forEach(function (m) { BY_TAB[m.tab] = m; });
  var ALIASES = { "dc-securite": "dcar", "dc-communaute": "dclv" };

  function create(core) {
    var h = core.h, ptRow = core.ptRow, toast = core.toast, fail = core.fail, busy = core.busy, api = core.api, state = core.state;

    function put(node, kids) { node.replaceChildren.apply(node, kids.filter(Boolean)); }
    function dcCard(title, hint) { return h("div", { class: "dash-card" }, h("h2", { text: title }), hint ? h("p", { class: "hint", text: hint }) : null); }
    function dcChip(kind, text) { return h("span", { class: "dc-chip " + kind, text: text }); }
    function dcNote(text) { return h("p", { class: "hint dc-note", text: text }); }
    function chipOf(pair) { return dcChip(pair[0], pair[1]); }
    function when(ts) { return ts ? new Date(ts).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : ""; }
    function fr(n) { return Number(n || 0).toLocaleString("fr-FR"); }
    var NEEDS_SETUP = "Ce module n'est pas encore configuré sur ce serveur : lance sa commande de configuration sur Discord une première fois, puis reviens ici.";
    var PUNISH = [["warn", "Avertissement"], ["timeout", "Exclusion temporaire"], ["kick", "Expulsion"], ["ban", "Bannissement"], ["lockdown", "Verrouillage"], ["none", "Aucune"]];

    function getPath(o, p) { return p.split(".").reduce(function (a, k) { return a == null ? a : a[k]; }, o); }
    function setPath(o, p, v) {
      var ks = p.split(".");
      for (var i = 0; i < ks.length - 1; i++) o = (o[ks[i]] && typeof o[ks[i]] === "object") ? o[ks[i]] : (o[ks[i]] = {});
      o[ks[ks.length - 1]] = v;
    }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function catalogName(d, kind, id) {
      var list = d.catalog ? d.catalog[kind + "s"] : null, hit = list && list.filter(function (o) { return o.id === id; })[0];
      return hit ? (kind === "channel" ? "#" : "@") + hit.name : id;
    }
    function channelLabel(o) { return (o.type === 4 ? "" : o.type === 2 || o.type === 13 ? "🔊 " : "#") + o.name; }

    function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function inline(s) {
      var keep = [];
      function hold(html) { keep.push(html); return "\u0000" + (keep.length - 1) + "\u0000"; }
      s = s.replace(/\u0000/g, "");
      s = s.replace(/`([^`]+)`/g, function (m, c) { return hold("<code>" + c + "</code>"); });
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)\u0000]+)\)/g, function (m, t, u) { return hold('<a href="' + u + '" target="_blank" rel="noopener noreferrer">' + t + "</a>"); });
      s = s.replace(/(https?:\/\/[^\s<\u0000]+)/g, function (m) { return hold('<a href="' + m + '" target="_blank" rel="noopener noreferrer">' + m + "</a>"); });
      s = s.replace(/&lt;@[!&amp;]*(\d+)&gt;/g, function () { return hold('<span class="dmd-men">@membre</span>'); })
        .replace(/&lt;#\d+&gt;/g, function () { return hold('<span class="dmd-men">#salon</span>'); })
        .replace(/&lt;a?:(\w+):\d+&gt;/g, function (m, n) { return ":" + n + ":"; });
      s = s.replace(/\*\*\*(.+?)\*\*\*/g, "<b><i>$1</i></b>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/__(.+?)__/g, "<u>$1</u>")
        .replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/(^|[^\w])_(.+?)_(?!\w)/g, "$1<i>$2</i>").replace(/~~(.+?)~~/g, "<s>$1</s>")
        .replace(/\|\|(.+?)\|\|/g, '<span class="dmd-spoil">$1</span>');
      function back(t) { return t.replace(/\u0000(\d+)\u0000/g, function (m, i) { return back(keep[+i]); }); }
      return back(s);
    }
    function md(src) {
      var out = [];
      String(src || "").split("```").forEach(function (part, i) {
        if (i % 2) { out.push("<pre>" + esc(part.replace(/^[a-z]*\n/i, "").replace(/\n$/, "")) + "</pre>"); return; }
        var q = [], l = [];
        function flush() {
          if (q.length) out.push("<blockquote>" + q.join("<br>") + "</blockquote>");
          if (l.length) out.push("<ul>" + l.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>");
          q = []; l = [];
        }
        part.split("\n").forEach(function (line) {
          var m;
          if ((m = /^> ?(.*)$/.exec(line))) { if (l.length) flush(); q.push(inline(esc(m[1]))); return; }
          if ((m = /^[-*] (.+)$/.exec(line))) { if (q.length) flush(); l.push(inline(esc(m[1]))); return; }
          flush();
          if ((m = /^(#{1,3}) (.+)$/.exec(line))) out.push('<div class="dmd-h' + m[1].length + '">' + inline(esc(m[2])) + "</div>");
          else if ((m = /^-# (.+)$/.exec(line))) out.push('<div class="dmd-sub">' + inline(esc(m[1])) + "</div>");
          else out.push(line.trim() ? "<div>" + inline(esc(line)) + "</div>" : '<div class="dmd-gap"></div>');
        });
        flush();
      });
      return out.join("");
    }
    function mdBox(cls, text) { var el = h("div", { class: cls }); el.innerHTML = md(text); return el; }

    var cache = null, current = null, openKeys = {};

    function load(force) {
      var gid = state.guild.id;
      if (!force && cache && cache.gid === gid && Date.now() - cache.at < 20000) return Promise.resolve(cache.d);
      return api("/api/settings?scope=devcenter&id=" + gid).then(function (d) { cache = { gid: gid, at: Date.now(), d: d }; return d; });
    }

    function makePage(tab, d, gid) {
      var groups = [], P = { d: d, tab: tab, gid: gid, reload: null };
      P.post = function (extra) {
        extra.guild = gid; extra.scope = "devcenter";
        return api("/api/settings", extra).then(function (r) { cache = null; return r; });
      };
      P.reg = function (g) { groups.push(g); return g; };
      P.dirty = function () { return groups.some(function (g) { return g.dirty(); }); };
      var saveBtn = h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: saveAll }, "Enregistrer");
      P.bar = h("div", { class: "dc-bar", role: "region", "aria-label": "Modifications non enregistrées" },
        h("span", { text: "Modifications non enregistrées" }),
        h("div", { class: "pt-ctrls" },
          h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { if (window.confirm("Annuler toutes les modifications ?")) { window.onbeforeunload = null; P.reload(true); } } }, "Annuler"),
          saveBtn));
      P.bar.hidden = true;
      P.touch = function () {
        var on = P.dirty();
        P.bar.hidden = !on;
        window.onbeforeunload = on ? function (e) { e.preventDefault(); e.returnValue = ""; } : null;
        groups.forEach(function (g) { if (g.onTouch) g.onTouch(); });
      };
      function saveAll() {
        var todo = groups.filter(function (g) { return g.dirty(); });
        if (!todo.length) return;
        busy(saveBtn, function () {
          return todo.reduce(function (p, g) { return p.then(function () { return g.save(); }); }, Promise.resolve());
        }).then(function () {
          toast(todo.length > 1 ? "Modifications enregistrées" : "Enregistré");
          P.touch();
          if (todo.some(function (g) { return g.reload; })) P.reload(true);
        }, function (e) { fail(e); P.touch(); });
      }
      P.needSaved = function () {
        if (!P.dirty()) return true;
        toast("Enregistre d'abord tes modifications.", true);
        return false;
      };
      return P;
    }

    function sw(on, label, set) {
      var el = h("input", { type: "checkbox", role: "switch", "aria-label": label });
      el.checked = !!on;
      el.addEventListener("change", function () { set(el.checked); });
      return h("label", { class: "pt-sw" }, el, h("span", { class: "pt-knob" }));
    }
    function textInput(f, value, set, F) {
      var area = f.type === "area";
      var el = h(area ? "textarea" : "input", { class: area ? "dc-area" : "dc-text", "aria-label": f.label, placeholder: f.placeholder || "", maxlength: f.max || (area ? 4000 : 256) });
      if (area) el.rows = f.rows || 4; else el.type = "text";
      el.value = value == null ? "" : value;
      el.addEventListener("input", function () { set(el.value); });
      el.addEventListener("focus", function () { F.focus = el; });
      if (!area) return el;
      var prev = mdBox("dmd dmd-live", el.value);
      function draw() { prev.innerHTML = md(el.value); prev.hidden = !el.value.trim(); }
      el.addEventListener("input", draw);
      draw();
      return h("div", { class: "dmd-wrap" }, el, prev);
    }
    function numberInput(f, value, set) {
      var fac = f.factor || 1;
      function show(v) { return v == null || v === "" ? "" : String(Math.round(Number(v) / fac * 100) / 100); }
      var el = h("input", { type: "number", class: "dc-num", min: f.min, max: f.max, step: f.step || 1, "aria-label": f.label });
      var cur = value;
      el.value = show(cur);
      el.addEventListener("change", function () {
        var x = Number(el.value);
        if (el.value === "" || !isFinite(x) || x < f.min || x > f.max) {
          toast("Valeur entre " + f.min + " et " + f.max + (f.unit ? " " + f.unit : ""), true);
          el.value = show(cur);
          return;
        }
        cur = Math.round(x * fac);
        set(cur);
      });
      return f.unit ? h("div", { class: "pt-ctrls dc-unit" }, el, h("span", { class: "dc-u", text: f.unit })) : el;
    }
    function selectInput(f, value, set) {
      var el = h("select", { "aria-label": f.label });
      var hasValue = f.options.some(function (o) { return o[0] === value; });
      if (!hasValue) el.appendChild(h("option", { value: "", text: "—" }));
      f.options.forEach(function (o) { el.appendChild(h("option", { value: o[0], text: o[1] })); });
      el.value = hasValue ? value : "";
      el.addEventListener("change", function () { if (el.value !== "") set(el.value); });
      return el;
    }
    function idPicker(P, f, value, set) {
      var kind = f.type, opts = P.d.catalog ? P.d.catalog[kind + "s"] : null, el;
      if (opts) {
        el = h("select", { "aria-label": f.label }, h("option", { value: "", text: "— Aucun —" }));
        opts.forEach(function (o) {
          if (kind === "channel" && (f.types || [0, 5]).indexOf(o.type) < 0) return;
          el.appendChild(h("option", { value: o.id, text: kind === "channel" ? channelLabel(o) : "@" + o.name }));
        });
        if (value && !opts.some(function (o) { return o.id === value; })) el.appendChild(h("option", { value: value, text: value }));
        el.value = value || "";
        el.addEventListener("change", function () { set(el.value || null); });
      } else {
        el = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant", "aria-label": f.label });
        el.value = value || "";
        el.addEventListener("input", function () {
          var v = el.value.trim();
          set(v === "" ? null : /^\d{15,25}$/.test(v) ? v : undefined);
        });
      }
      return el;
    }
    function multiSelect(list, items, max, label, nameOf, changed) {
      var sel = h("select", { "aria-label": label, class: "dc-multi" });
      sel.multiple = true;
      var known = items.map(function (i) { return i[0]; });
      list.forEach(function (id) { if (known.indexOf(id) < 0) items.push([id, nameOf(id)]); });
      items.forEach(function (i) {
        var o = h("option", { value: i[0], text: i[1] });
        o.selected = list.indexOf(i[0]) >= 0;
        sel.appendChild(o);
      });
      sel.addEventListener("change", function () {
        var picked = Array.prototype.filter.call(sel.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
        var next = list.filter(function (id) { return picked.indexOf(id) >= 0; });
        picked.forEach(function (id) { if (next.indexOf(id) < 0) next.push(id); });
        if (next.length > max) {
          Array.prototype.forEach.call(sel.options, function (o) { o.selected = list.indexOf(o.value) >= 0; });
          return toast(max + " au maximum.", true);
        }
        list.splice.apply(list, [0, list.length].concat(next));
        changed(list);
      });
      return sel;
    }
    function idList(P, f, value, set) {
      var kind = f.type === "channels" ? "channel" : "role", list = (value || []).slice(), max = f.maxItems || 25;
      var opts = P.d.catalog ? P.d.catalog[kind + "s"] : null, box = h("div", { class: "dc-chips", role: "group", "aria-label": f.label });
      function draw() {
        box.replaceChildren();
        if (opts) {
          var items = opts.filter(function (o) { return kind !== "channel" || (f.types || [0, 5]).indexOf(o.type) >= 0; })
            .map(function (o) { return [o.id, kind === "channel" ? channelLabel(o) : "@" + o.name]; });
          box.appendChild(multiSelect(list, items, max, f.label, function (id) { return catalogName(P.d, kind, id); }, function () { set(list.slice()); }));
          return;
        }
        var row = h("div", { class: "pt-chips" });
        if (!list.length) row.appendChild(h("span", { class: "pt-chip empty", text: "Aucun" }));
        list.forEach(function (id) {
          var name = catalogName(P.d, kind, id);
          row.appendChild(h("span", { class: "pt-chip" }, h("span", { text: name }),
            h("button", { class: "dash-x", type: "button", "aria-label": "Retirer " + name, onclick: function () { list.splice(list.indexOf(id), 1); set(list.slice()); draw(); } }, "×")));
        });
        box.appendChild(row);
        if (list.length >= max) return box.appendChild(h("small", { class: "tk-h", text: max + " au maximum." }));
        if (opts) {
          var sel = h("select", { "aria-label": "Ajouter : " + f.label }, h("option", { value: "", text: kind === "role" ? "+ Ajouter un rôle…" : "+ Ajouter un salon…" }));
          opts.forEach(function (o) {
            if (list.indexOf(o.id) >= 0) return;
            if (kind === "channel" && (f.types || [0, 5]).indexOf(o.type) < 0) return;
            sel.appendChild(h("option", { value: o.id, text: kind === "channel" ? channelLabel(o) : "@" + o.name }));
          });
          sel.addEventListener("change", function () { if (!sel.value) return; list.push(sel.value); set(list.slice()); draw(); });
          box.appendChild(sel);
        } else {
          var t = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant", "aria-label": "Ajouter : " + f.label });
          box.appendChild(h("div", { class: "pt-ctrls" }, t, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
            var v = t.value.trim();
            if (!/^\d{15,25}$/.test(v)) return toast("Identifiant invalide", true);
            if (list.indexOf(v) < 0) list.push(v);
            set(list.slice()); draw();
          } }, "Ajouter")));
        }
      }
      draw();
      return box;
    }
    function colorInput(f, value, set) {
      var cur = value || "", inp = h("input", { type: "color", "aria-label": f.label }), clear = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Par défaut");
      var wrap = h("div", { class: "tk-color dc-color" }, inp, clear);
      function sync() { inp.value = /^#[0-9a-f]{6}$/i.test(cur) ? cur : "#5865f2"; wrap.classList.toggle("unset", !cur); clear.hidden = !cur; }
      inp.addEventListener("input", function () { cur = inp.value.toLowerCase(); set(cur); sync(); });
      clear.addEventListener("click", function () { cur = ""; set(""); sync(); });
      sync();
      return wrap;
    }
    function linesInput(f, value, set) {
      var el = h("textarea", { class: "dc-area", rows: f.rows || 4, "aria-label": f.label, placeholder: f.placeholder || "" });
      el.value = (value || []).join("\n");
      el.addEventListener("input", function () { set(el.value.split("\n").map(function (x) { return x.trim(); }).filter(Boolean)); });
      return el;
    }
    function rewardsInput(P, f, value, set) {
      var key = f.key, items = (value || []).map(function (r) { var o = { roleId: String(r.roleId) }; o[key] = Number(r[key]); return o; }), box = h("div", { class: "dc-rewards" });
      var roles = P.d.catalog ? P.d.catalog.roles : null;
      function emit() { set(items.filter(function (r) { return r[key] >= 1 && r.roleId; }).map(function (r) { var o = { roleId: r.roleId }; o[key] = r[key]; return o; })); }
      function draw() {
        box.replaceChildren();
        items.forEach(function (it, i) {
          var n = h("input", { type: "number", min: 1, max: 10000, class: "dc-num", "aria-label": f.unitLabel + " " + (i + 1), placeholder: "—" });
          n.value = it[key] || "";
          n.addEventListener("input", function () { it[key] = Math.round(Number(n.value)) || 0; emit(); });
          var r;
          if (roles) {
            r = h("select", { "aria-label": "Rôle " + (i + 1) }, h("option", { value: "", text: "— Rôle —" }));
            roles.forEach(function (o) { r.appendChild(h("option", { value: o.id, text: "@" + o.name })); });
            if (it.roleId && !roles.some(function (o) { return o.id === it.roleId; })) r.appendChild(h("option", { value: it.roleId, text: it.roleId }));
            r.value = it.roleId || "";
            r.addEventListener("change", function () { it.roleId = r.value; emit(); });
          } else {
            r = h("input", { type: "text", inputmode: "numeric", maxlength: 20, placeholder: "Identifiant du rôle", "aria-label": "Rôle " + (i + 1) });
            r.value = it.roleId || "";
            r.addEventListener("input", function () { it.roleId = /^\d{15,25}$/.test(r.value.trim()) ? r.value.trim() : ""; emit(); });
          }
          box.appendChild(h("div", { class: "pt-ctrls dc-line dc-reward" }, h("span", { class: "dc-u", text: f.unitLabel }), n, r, h("button", { class: "dash-x", type: "button", "aria-label": "Retirer la récompense " + (i + 1), onclick: function () { items.splice(i, 1); emit(); draw(); } }, "×")));
        });
        if (!items.length) box.appendChild(h("span", { class: "pt-chip empty", text: "Aucune récompense" }));
        if (items.length < 25) box.appendChild(h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { var o = { roleId: "" }; o[key] = 0; items.push(o); draw(); } }, "+ Ajouter une récompense"));
      }
      draw();
      return box;
    }

    function initialOf(f, row) {
      var v = getPath(row, f.path);
      switch (f.type) {
        case "bool": return v == null ? !!f.def : !!v;
        case "number": return v == null ? (f.def == null ? null : f.def) : Number(v);
        case "text": case "area": case "color": return v == null ? (f.def || "") : String(v);
        case "select": return v == null ? (f.def == null ? null : f.def) : String(v);
        case "channel": case "role": return v == null ? null : String(v);
        case "channels": case "roles": return Array.isArray(v) ? v.map(String) : [];
        case "lines": return Array.isArray(v) ? v.map(String) : [];
        case "rewards": return Array.isArray(v) ? v : [];
        default: return v;
      }
    }

    function form(P, spec) {
      var row = spec.row || {}, changed = {}, initial = {}, byPath = {}, F = { focus: null };
      var open = !!openKeys[P.tab + ":" + spec.title];
      var card = spec.collapse
        ? h("details", { class: "dash-card dc-mod" }, h("summary", {}, h("h2", { text: spec.title }), spec.status ? spec.status : null), spec.hint ? h("p", { class: "hint", text: spec.hint }) : null)
        : dcCard(spec.title, spec.hint);
      if (spec.collapse) {
        card.open = open;
        card.addEventListener("toggle", function () { openKeys[P.tab + ":" + spec.title] = card.open; });
      }
      var group = P.reg({
        reload: !!spec.reload,
        dirty: function () { return Object.keys(changed).length > 0; },
        save: save
      });

      function change(f, v) {
        if (v === undefined) return;
        if (same(v, initial[f.path])) delete changed[f.path]; else changed[f.path] = v;
        P.touch();
      }
      function save() {
        var keys = Object.keys(changed), vals = {};
        for (var i = 0; i < keys.length; i++) {
          var f = byPath[keys[i]], v = changed[keys[i]];
          if (f.required && (v === "" || v == null || (typeof v === "string" && !v.trim()))) return Promise.reject(new Error("« " + f.label + " » ne peut pas être vide"));
          vals[keys[i]] = typeof v === "string" && f.type === "text" ? v.trim() : v;
        }
        var miss = (spec.need || []).filter(function (p) { var v = p in changed ? changed[p] : getPath(row, p); return v == null || v === "" || v === 0; });
        if (miss.length) return Promise.reject(new Error(spec.needMsg || "Renseigne tous les champs obligatoires"));
        return Promise.resolve(spec.save(vals)).then(function () {
          keys.forEach(function (k) { setPath(row, k, vals[k]); initial[k] = vals[k]; });
          changed = {};
        });
      }

      spec.fields.forEach(function (f) {
        if (f.type === "heading") return card.appendChild(h("h3", { class: "tk-sub dc-sub", text: f.label }));
        if (f.type === "node") return card.appendChild(f.node);
        byPath[f.path] = f;
        var v0 = initialOf(f, row), el, wide = false;
        initial[f.path] = v0;
        function set(v) { change(f, v); }
        switch (f.type) {
          case "bool": el = sw(v0, f.label, set); break;
          case "text": case "area": el = textInput(f, v0, set, F); wide = f.type === "area"; break;
          case "number": el = numberInput(f, v0, set); break;
          case "select": el = selectInput(f, v0, set); break;
          case "color": el = colorInput(f, v0, set); break;
          case "channel": case "role": el = idPicker(P, f, v0, set); break;
          case "channels": case "roles": el = idList(P, f, v0, set); wide = true; break;
          case "lines": el = linesInput(f, v0, set); wide = true; break;
          case "rewards": el = rewardsInput(P, f, v0, set); wide = true; break;
          default: return;
        }
        var r = ptRow(f.label, f.hint || "", el);
        if (wide) r.classList.add("dc-wide");
        card.appendChild(r);
      });

      if (spec.vars) {
        var vr = h("div", { class: "tk-vars dc-vars" }, h("span", { class: "tk-h", text: "Variables : " }));
        spec.vars.forEach(function (v) {
          vr.appendChild(h("button", { class: "tk-var", type: "button", title: v[1],
            onmousedown: function (e) { e.preventDefault(); },
            onclick: function () {
              var el = F.focus;
              if (!el || !card.contains(el)) return toast("Clique d'abord dans un champ de texte de cette carte", true);
              var a = el.selectionStart, b = el.selectionEnd;
              el.value = el.value.slice(0, a) + v[0] + el.value.slice(b);
              el.dispatchEvent(new Event("input", { bubbles: true }));
              el.focus(); el.setSelectionRange(a + v[0].length, a + v[0].length);
            } }, v[0]));
        });
        card.appendChild(vr);
      }
      if (spec.extra) card.appendChild(spec.extra);
      card.group = group;
      return card;
    }

    var flatSave = function (P, key) { return function (vals) { return P.post({ module: key, values: vals }); }; };
    var richSave = function (P, key, row) { return function (vals) { return P.post({ action: "rich_save", module: key, id: row && row.id, values: vals }); }; };
    function rich(P, key) { return (P.d.rich[key] || [])[0] || null; }

    var ICONS = { dcabs: "departure", dcbak: "package", dcbump: "loop", dccas: "crown", dcmod: "ban", dcbl: "list", dcar: "alert", dccap: "lock", dcprof: "crown", dclog: "paper", dclv: "star", dcgw: "gift", dcinv: "people", dcpart: "handshake", dcrr: "radio",
      dctk: "file", dcj2c: "mic", dcaero: "package", dcrules: "paper", dcstaff: "crown", dcinfo: "message", dchor: "timer", dccontainer: "package" };
    function ico(name) { return h("img", { class: "dc-ico", src: "/assets/dc/" + name + ".png", alt: "" }); }
    function head(tab, chip, extra) {
      var m = BY_TAB[tab];
      return h("div", { class: "dash-card dc-head" }, h("div", {}, tab === "dc" ? h("h2", { text: m.title }) : h("h2", {}, ico(ICONS[tab]), h("span", { text: m.title })), h("p", { class: "hint", text: m.desc })), h("div", { class: "dc-head-r" }, chip ? chipOf(chip) : null, extra || null));
    }
    function enabledChip(row) { return !row ? ["none", "Non configuré"] : row.enabled ? ["on", "Actif"] : ["off", "Inactif"]; }
    function needSetup(P, tab, row) { return [head(tab, enabledChip(row)), dcCard("Configuration", NEEDS_SETUP)]; }

    function actionCard(P, o) {
      var card = dcCard(o.title, o.hint), get = {};
      o.fields.forEach(function (f) {
        var el;
        if (f[2] === "channel") {
          el = h("select", { "aria-label": f[1] });
          (P.d.catalog ? P.d.catalog.channels : []).forEach(function (c) { if (c.type === 0 || c.type === 5) el.appendChild(h("option", { value: c.id, text: "#" + c.name })); });
        } else el = h("input", { type: f[2], class: f[2] === "number" ? "dc-num" : "dc-text", "aria-label": f[1], min: 0, maxlength: f[2] === "text" ? (f[3] || 200) : null });
        get[f[0]] = function () { return f[2] === "number" ? (el.value === "" ? null : Number(el.value)) : el.value.trim(); };
        card.appendChild(ptRow(f[1], "", el));
      });
      var btn = h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
        var body = { action: o.action };
        Object.keys(get).forEach(function (k) { body[k] = get[k](); });
        busy(btn, function () { return P.post(body); }).then(function () { toast("C'est fait"); if (o.reload) P.reload(true); }, fail);
      } }, o.button);
      card.appendChild(h("div", { class: "pt-ctrls dc-actions" }, btn));
      return card;
    }
    function confirmAction(P, text, body, done) {
      if (!window.confirm(text)) return;
      P.post(body).then(function () { toast(done || "C'est fait"); P.reload(true); }, fail);
    }
    function publishBtn(P, key, id, label) {
      var btn = h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
        if (!P.needSaved()) return;
        busy(btn, function () { return P.post({ action: "panel_publish", module: key, id: id }); }).then(function () { toast("Panneau envoyé sur Discord"); P.reload(true); }, fail);
      } }, label || "Envoyer sur Discord");
      return btn;
    }

    function pairEnabled(row) { return enabledChip(row); }
    var OV = {
      dcabs: { chip: function (d) { return pairEnabled(d.forms.absences); }, flat: "absences", can: function () { return true; } },
      dcbak: { chip: function (d) { return pairEnabled(d.forms.backup); }, flat: "backup", can: function (d) { return d.extra.admin; } },
      dcbump: { chip: function (d) { return pairEnabled(d.forms.bump); }, flat: "bump", can: function () { return true; } },
      dccas: { chip: function (d) { return pairEnabled(d.forms.casino); }, flat: "casino", can: function (d) { return d.extra.admin; } },
      dcprof: { chip: function () { return ["cfg", "Validé par le support"]; } },
      dcmod: { chip: function (d) { return d.moderation ? ["cfg", "Configuré"] : ["none", "Par défaut"]; } },
      dcbl: { chip: function (d) { return pairEnabled(d.forms.blacklist); }, flat: "blacklist", can: function () { return true; } },
      dcar: { chip: function (d) { return pairEnabled(d.forms.antiraid); }, flat: "antiraid", can: function (d) { return !!d.forms.antiraid; } },
      dccap: { chip: function (d) { return pairEnabled(d.forms.captcha); }, flat: "captcha", can: function (d) { return !!d.forms.captcha; } },
      dclog: { chip: function (d) { return pairEnabled(d.forms.logs); }, flat: "logs", can: function (d) { return !!d.forms.logs; } },
      dclv: { chip: function (d) { return pairEnabled(d.forms.levels); }, flat: "levels", can: function () { return true; } },
      dcgw: { chip: function (d) { return d.giveaways.active ? ["on", d.giveaways.active + " en cours"] : d.forms.giveaway ? ["cfg", "Configuré"] : ["none", "Non configuré"]; } },
      dcinv: { chip: function (d) { return pairEnabled(d.forms.invitations); }, flat: "invitations", can: function () { return true; } },
      dcpart: { chip: function (d) { return pairEnabled(d.forms.partnership); }, flat: "partnership", can: function () { return true; } },
      dcrr: { chip: function (d) { var n = (d.rich.reactionroles || []).length; return n ? ["on", n + (n > 1 ? " panneaux" : " panneau")] : ["none", "Aucun panneau"]; } },
      dctk: { chip: function (d) { var n = d.tickets.config.categories.length; return n ? ["on", n + (n > 1 ? " catégories" : " catégorie")] : d.tickets.cfg ? ["cfg", "Configuré"] : ["none", "Non configuré"]; } },
      dcj2c: { chip: function (d) { return pairEnabled(d.forms.j2c); }, flat: "j2c", can: function () { return true; } },
      dcaero: { chip: function (d) { var r = (d.rich.aeroport || [])[0]; if (!r) return ["none", "Non configuré"]; var on = ["arrival", "departure", "dm"].some(function (k) { return r[k] && r[k].enabled; }); return on ? ["on", "Actif"] : ["off", "Inactif"]; } },
      dcrules: { chip: function (d) { return pairEnabled(d.forms.rules); }, flat: "rules", can: function () { return true; } },
      dcstaff: { chip: function (d) { return pairEnabled((d.rich.stafflist || [])[0]); }, rich: "stafflist", can: function (d) { return !!(d.rich.stafflist || [])[0]; } },
      dcinfo: { chip: function (d) { return pairEnabled((d.rich.informationpanel || [])[0]); }, rich: "informationpanel", can: function (d) { return !!(d.rich.informationpanel || [])[0]; } },
      dchor: { chip: function (d) { var n = (d.rich.horaire || []).length; return n ? ["on", n + (n > 1 ? " messages" : " message")] : ["none", "Aucun message"]; } },
      dccontainer: { chip: function (d) { var n = d.containers || 0; return n ? ["on", n + (n > 1 ? " projets" : " projet")] : ["none", "Aucun projet"]; } }
    };

    function bOverview(P) {
      var d = P.d, ms = d.moderation_stats, lv = d.levels, tk = d.tickets, gw = d.giveaways;
      var stats = h("div", { class: "stats-grid" },
        core.stat("Cas de modération", fr(ms.cases), "Sanctions enregistrées"),
        core.stat("Avertissements", fr(ms.warnings), "Au total sur le serveur"),
        core.stat("Membres classés", fr(lv.members), "Dans le système de niveaux"),
        core.stat("Tickets ouverts", fr(tk.open), fr(tk.total) + " au total"),
        core.stat("Giveaways en cours", fr(gw.active), fr(gw.total) + " au total"));

      var general = form(P, {
        title: "Général", hint: "Le bot applique les changements en quelques secondes. Chaque module a son propre onglet, avec tous ses réglages.",
        row: { prefix: d.prefix || "" },
        fields: [{ path: "prefix", label: "Préfixe", hint: "Devant les commandes texte (par exemple « ! » pour !help). 1 à " + d.limits.prefix + " caractères, sans espace.", type: "text", max: d.limits.prefix, placeholder: "!", required: true }],
        save: function (v) { return P.post({ prefix: v.prefix }); }
      });

      var grid = h("div", { class: "dc-mgrid" });
      var lastGroup = -1, rank = 0;
      MODULES.forEach(function (m) {
        if (m.tab === "dc") return;
        if (m.group !== lastGroup) {
          lastGroup = m.group;
          grid.appendChild(h("h3", { class: "dc-group", text: ["", "Modération", "Communauté", "Serveur"][m.group] }));
        }
        var card = h("div"), o = OV[m.tab], chipHost = h("span", {}, chipOf(o.chip(d)));
        var foot = h("div", { class: "dc-mc-foot" });
        if (o.can && o.can(d)) {
          var row = o.flat ? d.forms[o.flat] : (d.rich[o.rich] || [])[0];
          foot.appendChild(core.ptSwitch(row && row.enabled, m.title + " activé", function (v) {
            var req = o.flat ? P.post({ module: o.flat, values: { enabled: v } }) : P.post({ action: "rich_save", module: o.rich, values: { enabled: v } });
            return req.then(function () {
              if (row) row.enabled = v; else if (o.flat) d.forms[o.flat] = { enabled: v };
              put(chipHost, [chipOf(o.chip(d))]);
              card.classList.toggle("is-on", o.chip(d)[0] === "on");
            });
          }));
        } else foot.appendChild(h("span"));
        foot.appendChild(h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { core.go(m.tab); } }, "Ouvrir"));
        var chip0 = o.chip(d);
        card.className = "dc-mcard" + (chip0[0] === "on" ? " is-on" : "");
        var icon = h("span", { class: "dc-mc-ic", "aria-hidden": "true" });
        icon.innerHTML = '<svg viewBox="0 0 24 24">' + m.ic + "</svg>";
        card.style.setProperty("--i", rank++);
        card.append(h("div", { class: "dc-mc-top" }, icon, h("strong", { text: m.title }), chipHost), h("p", { text: m.desc }), foot);
        grid.appendChild(card);
      });
      var mods = h("div", { class: "dash-card" }, h("h2", { text: "Modules" }), h("p", { class: "hint", text: "L'état de chaque module sur ce serveur. Active ou coupe un module d'un clic, ou ouvre-le pour le régler." }), grid);
      return [head("dc"), h("div", { class: "dash-card" }, h("h2", { text: "Statistiques" }), stats), general, mods];
    }

    function warnsCard(P) {
      var d = P.d, list = JSON.parse(JSON.stringify(((d.rich.warns || [])[0] || {}).warn_escalation || [])), snap = JSON.stringify(list), box = h("div", { class: "dc-esc" });
      var names = { TIMEOUT: "Exclusion temporaire", MUTE: "Mute", TEMPMUTE: "Mute temporaire", KICK: "Expulsion", TEMPBAN: "Ban temporaire", BAN: "Ban" };
      var timed = { TIMEOUT: 1, TEMPMUTE: 1, TEMPBAN: 1 };
      var card = dcCard("Sanctions automatiques", "Sanction appliquée à partir d'un nombre d'avertissements. Une durée est requise pour les sanctions temporaires.");
      function draw() {
        box.replaceChildren();
        list.forEach(function (r, i) {
          var n = h("input", { type: "number", min: 1, max: 100, class: "dc-num", "aria-label": "Nombre d'avertissements, palier " + (i + 1) });
          n.value = r.count || "";
          n.addEventListener("input", function () { r.count = Math.round(Number(n.value)) || 0; P.touch(); });
          var a = h("select", { "aria-label": "Sanction, palier " + (i + 1) });
          Object.keys(names).forEach(function (k) { a.appendChild(h("option", { value: k, text: names[k] })); });
          a.value = r.action;
          var t = h("input", { type: "number", min: 1, class: "dc-num", placeholder: "min", "aria-label": "Durée en minutes, palier " + (i + 1) });
          t.value = r.duration ? Math.round(r.duration / 60000) : "";
          t.addEventListener("input", function () { r.duration = t.value ? Math.round(Number(t.value) * 60000) : null; P.touch(); });
          var dur = h("span", { class: "dc-dur" }, t, h("span", { class: "dc-u", text: "min" }));
          function sync() { dur.hidden = !timed[r.action]; }
          a.addEventListener("change", function () { r.action = a.value; if (!timed[r.action]) r.duration = null; sync(); P.touch(); });
          sync();
          box.appendChild(h("div", { class: "pt-ctrls dc-line" }, h("span", { class: "dc-u", text: "À" }), n, h("span", { class: "dc-u", text: "avert. →" }), a, dur,
            h("button", { class: "dash-x", type: "button", "aria-label": "Retirer le palier " + (i + 1), onclick: function () { list.splice(i, 1); draw(); P.touch(); } }, "×")));
        });
        if (!list.length) box.appendChild(h("span", { class: "pt-chip empty", text: "Aucun palier" }));
        if (list.length < 10) box.appendChild(h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { list.push({ count: 3, action: "TIMEOUT", duration: 3600000 }); draw(); P.touch(); } }, "+ Ajouter un palier"));
      }
      draw();
      card.appendChild(box);
      P.reg({
        dirty: function () { return JSON.stringify(list) !== snap; },
        save: function () {
          var clean = [];
          for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (!(r.count >= 1 && r.count <= 100)) return Promise.reject(new Error("Palier " + (i + 1) + " : nombre d'avertissements de 1 à 100"));
            if (timed[r.action] && !r.duration) return Promise.reject(new Error("Palier " + (i + 1) + " : indique une durée"));
            clean.push({ count: r.count, action: r.action, duration: timed[r.action] ? r.duration : null });
          }
          return P.post({ action: "rich_save", module: "warns", values: { warn_escalation: clean } }).then(function () { snap = JSON.stringify(list); });
        }
      });
      return card;
    }

    function bModeration(P) {
      var d = P.d, ms = d.moderation_stats, L = d.limits;
      var stats = h("div", { class: "stats-grid" }, core.stat("Cas de modération", fr(ms.cases), "Sanctions enregistrées"), core.stat("Avertissements", fr(ms.warnings), "Au total sur le serveur"));
      var cfg = form(P, {
        title: "Réglages de modération", hint: "Salon où le bot publie les sanctions, rôle de mute et durée de vie des avertissements. Les sanctions se donnent avec les commandes du bot sur Discord.",
        row: d.forms.moderation, save: flatSave(P, "moderation"),
        fields: [
          { path: "log_channel_id", type: "channel", label: "Salon des sanctions", hint: "Les cas de modération y sont publiés." },
          { path: "mute_role_id", type: "role", label: "Rôle muet", hint: "Donné aux membres réduits au silence." },
          { path: "warn_expiry_days", type: "number", label: "Expiration des avertissements", hint: "Nombre de jours avant qu'un avertissement expire (0 = jamais).", min: L.warnExpiry[0], max: L.warnExpiry[1], unit: "jours", def: 0 }]
      });
      var recent = dcCard("Dernières sanctions", ms.cases ? "Les 15 plus récentes, sur " + fr(ms.cases) + " au total." : null);
      if (!ms.recent.length) recent.appendChild(h("p", { class: "dash-empty", text: "Aucune sanction enregistrée pour le moment." }));
      else {
        var body = h("tbody");
        ms.recent.forEach(function (c) {
          body.appendChild(h("tr", { class: c.status && c.status !== "SUCCESS" ? "failed" : "" },
            h("td", { text: "#" + c.id }), h("td", {}, h("span", { class: "dc-act", text: c.action })), h("td", { text: c.user }),
            h("td", { text: c.moderator }), h("td", { class: "reason", text: c.reason }), h("td", { text: when(c.at) })));
        });
        recent.appendChild(h("div", { class: "dc-scroll" }, h("table", { class: "dc-table" },
          h("thead", {}, h("tr", {}, ["Cas", "Action", "Membre", "Par", "Raison", "Date"].map(function (t) { return h("th", { text: t }); }))), body)));
      }
      return [head("dcmod", d.moderation ? ["cfg", "Configuré"] : ["none", "Par défaut"]), stats, cfg, warnsCard(P), recent];
    }

    function bBlacklist(P) {
      var d = P.d, row = d.forms.blacklist;
      var cfg = form(P, {
        title: "Réglages", hint: "Les membres s'ajoutent ci-dessous ou avec les commandes du bot.", row: row, save: flatSave(P, "blacklist"),
        fields: [
          { path: "enabled", type: "bool", label: "Liste noire activée", hint: "Sanctionne à leur arrivée les membres de la liste." },
          { path: "punishment", type: "select", label: "Sanction", hint: "Appliquée quand un membre listé rejoint le serveur.", def: "kick", options: [["kick", "Expulsion"], ["ban", "Bannissement"], ["timeout", "Timeout"], ["none", "Aucune"]] },
          { path: "log_channel", type: "channel", label: "Salon des logs", hint: "Où le bot signale une sanction de la liste noire." }]
      });
      var card = dcCard("Membres de la liste noire", fr(d.blacklist.entries) + (d.blacklist.entries > 1 ? " membres listés" : " membre listé") + (d.banned.length < d.blacklist.entries ? " ; les 100 derniers sont affichés." : "."));
      var id = h("input", { type: "text", class: "dc-text", maxlength: 20, inputmode: "numeric", placeholder: "Identifiant du membre", "aria-label": "Identifiant du membre" });
      var why = h("input", { type: "text", class: "dc-text", maxlength: 500, placeholder: "Raison", "aria-label": "Raison" });
      var add = h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
        busy(add, function () { return P.post({ action: "bl_add", user: id.value.trim(), reason: why.value }); }).then(function () { toast("Ajouté à la liste noire"); P.reload(true); }, fail);
      } }, "Ajouter");
      card.appendChild(h("div", { class: "pt-ctrls dc-addrow" }, id, why, add));
      if (!d.banned.length) card.appendChild(h("p", { class: "dash-empty", text: "La liste noire est vide." }));
      d.banned.forEach(function (b) {
        card.appendChild(ptRow(b.username || String(b.user_id), b.reason || "Aucune raison", h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
          confirmAction(P, "Retirer " + (b.username || b.user_id) + " de la liste noire ?", { action: "bl_remove", user: String(b.user_id) }, "Retiré de la liste noire");
        } }, "Retirer")));
      });
      return [head("dcbl", enabledChip(row)), cfg, card];
    }

    function bAntiraid(P) {
      var d = P.d, c = d.forms.antiraid, r = rich(P, "antiraid"), cfgRow = d.antiraid.cfg || {};
      if (!c || !r) return needSetup(P, "dcar", c);
      var save = richSave(P, "antiraid", r), out = [head("dcar", cfgRow.raid_mode ? ["off", "Raid en cours"] : enabledChip(c), null)];
      out.push(form(P, {
        title: "Général", hint: "Active le module et choisis où le bot signale une attaque. Le mode (préréglage) se change avec les commandes du bot.", row: c, save: flatSave(P, "antiraid"),
        fields: [
          { path: "enabled", type: "bool", label: "Anti-raid activé", hint: "Active ou coupe toutes les protections." },
          { path: "log_channel", type: "channel", label: "Salon des alertes", hint: "Où le bot signale une attaque." },
          { type: "node", node: ptRow("Mode actuel", "Préréglage choisi avec les commandes du bot.", dcChip(cfgRow.raid_mode ? "off" : "cfg", cfgRow.raid_mode ? "Raid en cours" : String(cfgRow.mode || "off"))) }]
      }));
      out.push(form(P, {
        title: "Exceptions", hint: "Ce qui échappe aux détections.", row: r, save: save,
        fields: [
          { path: "whitelisted_users", type: "lines", label: "Membres autorisés", hint: "Un identifiant par ligne.", placeholder: "123456789012345678" },
          { path: "whitelisted_bots", type: "lines", label: "Bots autorisés", hint: "Un identifiant par ligne.", placeholder: "123456789012345678" },
          { path: "whitelisted_roles", type: "roles", label: "Rôles autorisés", hint: "Les membres qui ont l'un de ces rôles sont ignorés." },
          { path: "whitelisted_channels", type: "channels", label: "Salons ignorés", hint: "Rien n'est détecté dans ces salons." }]
      }));
      out.push(form(P, {
        title: "Quarantaine", hint: "Isole un membre suspect avec un rôle sans accès.", row: r, save: save,
        fields: [
          { path: "quarantine.enabled", type: "bool", label: "Quarantaine activée", hint: "" },
          { path: "quarantine.role", type: "role", label: "Rôle de quarantaine", hint: "Donné au membre isolé." }]
      }));
      out.push(form(P, {
        title: "Salon piège", hint: "Quiconque écrit dans un salon piège est sanctionné : seuls les robots de spam y touchent.", row: r, save: save,
        fields: [
          { path: "honeypot.enabled", type: "bool", label: "Salon piège activé", hint: "" },
          { path: "honeypot.channels", type: "channels", label: "Salons pièges", hint: "Salons cachés aux membres normaux." },
          { path: "honeypot.punishment", type: "select", label: "Sanction", hint: "Appliquée à qui écrit dans un salon piège.", options: PUNISH }]
      }));
      out.push(form(P, {
        title: "Verrouillage", hint: "Appliqué pendant le mode raid.", row: r, save: save,
        fields: [
          { path: "raid_duration", type: "number", label: "Durée du mode raid", hint: "De 1 minute à 24 heures.", min: 1, max: 1440, unit: "min", factor: 60000, def: 3600000 },
          { path: "lockdown.slowmode", type: "number", label: "Mode lent", hint: "Délai entre deux messages (0 = aucun).", min: 0, max: 21600, unit: "s", def: 0 },
          { path: "lockdown.blockJoins", type: "bool", label: "Bloquer les arrivées", hint: "" },
          { path: "lockdown.blockMessages", type: "bool", label: "Bloquer les messages", hint: "" }]
      }));
      var names = { spam: "Spam", mentions: "Mentions de masse", links: "Liens", emojis: "Émojis", joins: "Arrivées massives", bots: "Ajout de bots", nuke: "Anti-nuke", selfbots: "Selfbots", badword: "Mots interdits" };
      var det = h("div", { class: "dash-card dc-det" }, h("h2", { text: "Détections" }), h("p", { class: "hint", text: "Chaque détection a son seuil, sa fenêtre de temps et sa sanction. Modifier l'une d'elles passe le module en mode personnalisé." }));
      out.push(det);
      Object.keys(names).forEach(function (m) {
        var p = "modules." + m + ".", on = getPath(r, p + "enabled");
        var fields = [
          { path: p + "enabled", type: "bool", label: "Activée", hint: "" },
          { path: p + "limit", type: "number", label: "Seuil", hint: "Nombre d'événements avant sanction.", min: 1, max: 1000 },
          { path: p + "interval", type: "number", label: "Fenêtre", hint: "Durée sur laquelle le seuil est compté.", min: 1, max: 3600, unit: "s", factor: 1000 },
          { path: p + "punishment", type: "select", label: "Sanction", hint: "", options: PUNISH },
          { path: p + "duration", type: "number", label: "Durée de la sanction", hint: "Pour les sanctions temporaires (0 = durée par défaut).", min: 0, max: 40320, unit: "min", factor: 60000 }];
        if (m === "mentions") fields.push({ path: p + "maxUserMentions", type: "number", label: "Mentions de membres max", hint: "", min: 1, max: 100 }, { path: p + "maxRoleMentions", type: "number", label: "Mentions de rôles max", hint: "", min: 1, max: 100 }, { path: p + "allowEveryone", type: "bool", label: "Autoriser @everyone", hint: "" });
        if (m === "joins") fields.push({ path: p + "maxAge", type: "number", label: "Âge minimum des comptes", hint: "En dessous, le compte est suspect (0 = pas de contrôle).", min: 0, max: 30, unit: "jours", factor: 86400000 });
        if (m === "links") fields.push({ path: p + "blockDiscordInvites", type: "bool", label: "Bloquer les invitations Discord", hint: "" }, { path: p + "allowedDomains", type: "lines", label: "Domaines autorisés", hint: "Un par ligne.", placeholder: "exemple.fr" }, { path: p + "blockedDomains", type: "lines", label: "Domaines bloqués", hint: "Un par ligne.", placeholder: "exemple.fr" });
        if (m === "nuke") fields.push({ path: p + "channelThreshold", type: "number", label: "Seuil de salons", hint: "", min: 1, max: 100 }, { path: p + "roleThreshold", type: "number", label: "Seuil de rôles", hint: "", min: 1, max: 100 }, { path: p + "webhookThreshold", type: "number", label: "Seuil de webhooks", hint: "", min: 1, max: 100 });
        if (m === "badword") fields.push({ path: p + "bannedWords", type: "lines", label: "Mots interdits", hint: "Un par ligne.", placeholder: "mot" });
        out.push(form(P, { title: names[m], hint: "", row: r, save: save, fields: fields, collapse: true, status: dcChip(on ? "on" : "off", on ? "Active" : "Inactive") }));
      });
      return out;
    }

    function bCaptcha(P) {
      var d = P.d, c = d.forms.captcha, L = d.limits;
      if (!c) {
        var r0 = rich(P, "captcha") || {};
        return [head("dccap", ["none", "Non configuré"]), form(P, {
          title: "Mise en place", hint: "Choisis le salon de vérification et le rôle donné après réussite. Les autres réglages apparaîtront ensuite.", row: r0, reload: true, save: richSave(P, "captcha", r0),
          fields: [
            { path: "enabled", type: "bool", label: "Captcha activé", hint: "" },
            { path: "channel_id", type: "channel", label: "Salon du captcha", hint: "Où le captcha est présenté." },
            { path: "role_id", type: "role", label: "Rôle donné après validation", hint: "Attribué une fois le captcha réussi." }]
        })];
      }
      return [head("dccap", enabledChip(c)), form(P, {
        title: "Réglages", hint: "Chaque nouvel arrivant doit résoudre un captcha avant d'accéder au serveur.", row: c, save: flatSave(P, "captcha"),
        fields: [
          { path: "enabled", type: "bool", label: "Captcha activé", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon du captcha", hint: "Où le captcha est présenté." },
          { path: "role_id", type: "role", label: "Rôle donné après validation", hint: "Attribué une fois le captcha réussi." },
          { path: "timeout", type: "number", label: "Temps imparti", hint: "Avant l'échec.", min: L.captchaTimeout[0] / 60000, max: L.captchaTimeout[1] / 60000, unit: "min", factor: 60000, def: 300000 },
          { path: "max_attempts", type: "number", label: "Essais autorisés", hint: "Nombre de tentatives avant l'échec.", min: L.captchaAttempts[0], max: L.captchaAttempts[1], def: 3 },
          { path: "kick_on_fail", type: "bool", label: "Expulser en cas d'échec", hint: "Sinon le membre reste sans accès." },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "Les bots ne passent pas le captcha." }]
      })];
    }

    function bLogs(P) {
      var c = P.d.forms.logs;
      if (!c) return needSetup(P, "dclog", c);
      var r = rich(P, "logs") || {}, save = richSave(P, "logs", r);
      var cats = [["messages", "Messages"], ["members", "Membres"], ["moderation", "Modération"], ["voice", "Vocal"], ["channels", "Salons"], ["roles", "Rôles"], ["server", "Serveur"], ["invites", "Invitations"], ["threads", "Fils"], ["reactionroles", "Rôles-réactions"], ["tickets", "Tickets"]];
      var fields = [];
      cats.forEach(function (k) {
        fields.push({ path: "events." + k[0], type: "bool", label: k[1], hint: "", def: true },
          { path: "channels." + k[0], type: "channel", label: "Salon : " + k[1], hint: "Vide : salon principal." });
      });
      return [head("dclog", enabledChip(c)), form(P, {
        title: "Réglages", hint: "", row: c, save: flatSave(P, "logs"),
        fields: [
          { path: "enabled", type: "bool", label: "Logs activés", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon principal", hint: "Où le journal est publié." },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "Les actions des bots ne sont pas journalisées." }]
      }), form(P, { title: "Événements suivis", hint: "Choisis quoi journaliser, avec un salon à part si besoin.", row: r, save: save, fields: fields }),
      form(P, { title: "Salons ignorés", hint: "", row: r, save: save,
        fields: [{ path: "ignored_channels", type: "channels", label: "Salons", hint: "25 au maximum." }] })];
    }

    function bProfile(P) {
      var p = P.d.botProfile;
      if (!p) return [head("dcprof"), dcCard("Indisponible", "Impossible de lire le profil du bot. Recharge la page dans un instant.")];
      function send(btn, field, value) {
        btn.disabled = true;
        P.post({ action: "profile", field: field, value: value })
          .then(function () { toast(value === null ? "Réinitialisé. Recharge la page pour voir le résultat." : "Demande envoyée au support."); })
          .catch(fail)
          .then(function () { btn.disabled = false; });
      }
      function card(field, title, hint, current, input, getValue) {
        var c = dcCard(title, hint);
        var ask = h("button", { class: "btn btn-sm", type: "button" }, "Demander le changement");
        ask.addEventListener("click", function () {
          getValue().then(function (v) { if (v) send(ask, field, v); else toast("Renseigne d'abord une valeur", true); }).catch(fail);
        });
        var reset = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Réinitialiser");
        reset.addEventListener("click", function () { send(reset, field, null); });
        if (input.type === "file") {
          var name = h("span", { class: "hint", text: "Aucun fichier choisi" });
          var pick = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Choisir une image");
          pick.addEventListener("click", function () { input.click(); });
          input.addEventListener("change", function () { name.textContent = input.files[0] ? input.files[0].name : "Aucun fichier choisi"; });
          input.hidden = true;
          c.append(current, input, h("div", { class: "pt-ctrls dc-actions" }, pick, name));
          current = input = null;
        }
        c.append.apply(c, [current, input, h("div", { class: "pt-ctrls dc-actions" }, ask, reset)].filter(Boolean));
        return c;
      }
      function textCard(field, title, el, value, max) {
        el.maxLength = max;
        el.value = value || "";
        el.style.width = "100%";
        el.setAttribute("aria-label", title);
        return card(field, title, max + " caractères maximum.", null, el, function () { return Promise.resolve(el.value.trim()); });
      }
      function imageCard(field, title, url) {
        var el = h("input", { type: "file", accept: "image/png,image/jpeg,image/gif,image/webp", "aria-label": title });
        var preview = url ? h("img", { src: url, alt: title + " actuelle", style: "max-width:" + (field === "avatar" ? "96px" : "100%") }) : h("p", { class: "hint", text: "Aucune image propre à ce serveur." });
        return card(field, title, "PNG, JPG, GIF ou WebP, 3 Mo maximum.", preview, el, function () {
          var f = el.files[0];
          if (!f) return Promise.resolve(null);
          if (f.size > 3 * 1024 * 1024) return Promise.reject(new Error("Image trop lourde (3 Mo maximum)"));
          return new Promise(function (ok, ko) {
            var r = new FileReader();
            r.onload = function () { ok(r.result); };
            r.onerror = function () { ko(new Error("Lecture du fichier impossible")); };
            r.readAsDataURL(f);
          });
        });
      }
      function styleCard() {
        var s = p.style || { font: 11, effect: 2, colors: [0x5865f2, 0xeb459e] };
        var defaults = ["#5865f2", "#eb459e", "#fee75c", "#57f287", "#ed4245"];
        var count = { 1: 1, 2: 2, 3: 1, 4: 1, 5: 1, 8: 1, 7: 5 };
        function choice(label, list, value) {
          var el = h("select", { "aria-label": label });
          list.forEach(function (o) { el.appendChild(h("option", { value: o[0], text: o[1] })); });
          el.value = value;
          return el;
        }
        var effect = choice("Effet", [[1, "Uni"], [2, "Dégradé"], [3, "Néon"], [4, "Toon"], [5, "Pop"], [8, "Gummy"], [7, "Prisme (5 couleurs)"]], s.effect);
        var font = choice("Police", [[11, "gg sans (défaut)"], [12, "Tempo"], [3, "Sakura"], [4, "Jellybean"], [6, "Modern"], [7, "Medieval"], [8, "8Bit"], [10, "Vampyre"], [13, "Monkey Bars"], [14, "Mainframe"], [15, "Headbang"], [16, "Journal"]], s.font);
        var inputs = defaults.map(function (def, i) {
          var el = h("input", { type: "color", "aria-label": "Couleur " + (i + 1) });
          el.value = s.colors[i] == null ? def : "#" + ("000000" + s.colors[i].toString(16)).slice(-6);
          return el;
        });
        // Polices Google proches de celles de Discord (les originales ne sont pas publiques).
        var faces = { 12: "Zilla Slab", 3: "Cherry Bomb One", 4: "Chicle", 6: "MuseoModerno", 7: "Pirata One", 8: "Pixelify Sans", 10: "Grenze Gotisch", 13: "Bungee", 14: "Share Tech Mono", 15: "Metal Mania", 16: "Caveat" };
        if (!document.getElementById("nameFonts")) {
          document.head.appendChild(h("link", { id: "nameFonts", rel: "stylesheet", href: "https://fonts.googleapis.com/css2?" + Object.keys(faces).map(function (k) { return "family=" + faces[k].replace(/ /g, "+"); }).join("&") + "&display=swap" }));
        }
        var preview = h("span", { text: p.nick || p.name });
        var stage = h("div", {}, preview);
        stage.style.cssText = "background:#1e1f22;border-radius:8px;padding:18px;margin:10px 0";
        function draw() {
          var n = count[effect.value], fx = Number(effect.value);
          inputs.forEach(function (el, i) { el.style.display = i < n ? "" : "none"; });
          var c = inputs.slice(0, n).map(function (el) { return el.value; });
          var css = "display:inline-block;font-size:32px;line-height:1.3;font-family:'" + (faces[font.value] || "sans-serif") + "',sans-serif;";
          if (fx === 2 || fx === 7) css += "background:linear-gradient(90deg," + c.join(",") + ");-webkit-background-clip:text;background-clip:text;color:transparent";
          else if (fx === 8) css += "background:linear-gradient(180deg,#fff," + c[0] + " 60%);-webkit-background-clip:text;background-clip:text;color:transparent";
          else if (fx === 3) css += "color:#fff;text-shadow:0 0 4px " + c[0] + ",0 0 12px " + c[0] + ",0 0 24px " + c[0];
          else if (fx === 4) css += "color:" + c[0] + ";-webkit-text-stroke:1px #000;text-shadow:0 3px 0 #000";
          else if (fx === 5) css += "color:#fff;text-shadow:3px 3px 0 " + c[0];
          else css += "color:" + c[0];
          preview.style.cssText = css;
        }
        [effect, font].concat(inputs).forEach(function (el) { el.addEventListener("input", draw); el.addEventListener("change", draw); });
        draw();
        function apply(btn, value, done) {
          btn.disabled = true;
          P.post({ action: "profile", field: "style", value: value })
            .then(function () { toast(done); }).catch(fail)
            .then(function () { btn.disabled = false; });
        }
        var ok = h("button", { class: "btn btn-sm", type: "button" }, "Appliquer les couleurs");
        ok.addEventListener("click", function () {
          apply(ok, { font: Number(font.value), effect: Number(effect.value), colors: inputs.slice(0, count[effect.value]).map(function (el) { return parseInt(el.value.slice(1), 16); }) }, "Style appliqué.");
        });
        var off = h("button", { class: "btn btn-ghost btn-sm", type: "button" }, "Réinitialiser");
        off.addEventListener("click", function () { apply(off, null, "Style réinitialisé."); });
        var c = dcCard("Couleurs du nom", "Appliqué tout de suite. L'aperçu est une approximation du rendu Discord.");
        c.append(stage, ptRow("Effet", "", effect), ptRow("Police", "", font), ptRow("Couleurs", "", h("div", { class: "pt-ctrls" }, inputs[0], inputs[1], inputs[2], inputs[3], inputs[4])), h("div", { class: "pt-ctrls dc-actions" }, ok, off));
        return c;
      }
      return [head("dcprof"),
        dcCard("Validation par le support", "Chaque changement est envoyé au support, qui l'accepte ou le refuse. La réinitialisation est immédiate."),
        styleCard(),
        textCard("nick", "Nom du bot", h("input", { type: "text", placeholder: p.name }), p.nick, 32),
        imageCard("avatar", "Photo de profil", p.avatar),
        imageCard("banner", "Bannière", p.banner),
        textCard("bio", "Description", h("textarea", { rows: 4 }), p.bio, 190)];
    }

    function bLevels(P) {
      var d = P.d, c = d.forms.levels, L = d.limits, r = rich(P, "levels"), out = [head("dclv", enabledChip(c))];
      out.push(core.stat ? h("div", { class: "stats-grid" }, core.stat("Membres classés", fr(d.levels.members), "Dans le système de niveaux")) : null);
      out.push(form(P, {
        title: "Gain d'XP", hint: "Les membres gagnent de l'XP en écrivant.", row: c, save: flatSave(P, "levels"),
        fields: [
          { path: "enabled", type: "bool", label: "Niveaux activés", hint: "Active ou coupe le gain d'XP." },
          { path: "xp_min", type: "number", label: "XP minimum par message", hint: "Entre " + L.xp[0] + " et " + L.xp[1] + ".", min: L.xp[0], max: L.xp[1], def: 15 },
          { path: "xp_max", type: "number", label: "XP maximum par message", hint: "Doit rester supérieur ou égal au minimum.", min: L.xp[0], max: L.xp[1], def: 25 },
          { path: "cooldown", type: "number", label: "Délai entre deux gains", hint: "De " + L.cooldown[0] / 1000 + " secondes à 24 heures.", min: L.cooldown[0] / 1000, max: L.cooldown[1] / 1000, unit: "s", factor: 1000, def: 60000 }]
      }));
      out.push(form(P, {
        title: "Annonces et rôles", hint: "Message envoyé quand un membre monte de niveau.", row: c, save: flatSave(P, "levels"),
        vars: [["{user}", "Mention du membre"], ["{level}", "Nouveau niveau"]],
        fields: [
          { path: "notify_enabled", type: "bool", label: "Annoncer les passages de niveau", hint: "", def: true },
          { path: "notify_channel_id", type: "channel", label: "Salon des annonces", hint: "Vide : le message est envoyé là où le membre écrit." },
          { path: "notify_message", type: "text", label: "Message d'annonce", hint: "Variables : {user} et {level}. " + L.notify + " caractères maximum.", max: L.notify, required: true, def: "{user} vient de passer niveau **{level}** !" },
          { path: "stack_roles", type: "bool", label: "Cumuler les rôles de récompense", hint: "Sinon, seul le dernier rôle gagné est conservé.", def: true }]
      }));
      if (r) {
        out.push(form(P, {
          title: "Récompenses", hint: "Rôles gagnés en atteignant un niveau.", row: r, save: richSave(P, "levels", r),
          fields: [{ path: "rewards", type: "rewards", key: "level", unitLabel: "Niveau", label: "Récompenses par niveau", hint: "25 au maximum." }]
        }));
        out.push(form(P, {
          title: "Exclusions", hint: "Ce qui ne rapporte pas d'XP.", row: r, save: richSave(P, "levels", r),
          fields: [
            { path: "ignored_channels", type: "channels", label: "Salons sans XP", hint: "" },
            { path: "ignored_roles", type: "roles", label: "Rôles sans XP", hint: "" }]
        }));
      } else out.push(dcNote("Les récompenses et les exclusions apparaissent dès que les réglages ci-dessus sont enregistrés."));

      var top = dcCard("Classement", d.levels.members ? "Les 10 premiers, sur " + fr(d.levels.members) + " membres classés." : null);
      if (!d.levels.top.length) top.appendChild(h("p", { class: "dash-empty", text: "Personne n'est encore classé." }));
      else {
        var ol = h("ol", { class: "dc-rank" });
        d.levels.top.forEach(function (u, i) {
          ol.appendChild(h("li", {}, h("span", { class: "pos", text: String(i + 1) }), h("span", { class: "who", title: u.id, text: u.name || "Membre …" + u.id.slice(-4) }),
            h("span", { class: "xp", text: "Niv. " + u.level + " · " + u.xp.toLocaleString("fr-FR") + " XP" })));
        });
        top.appendChild(ol);
      }
      out.push(top);
      out.push(actionCard(P, { title: "Niveau d'un membre", hint: "Fixe le niveau et l'XP correspondante.", action: "xp_set", button: "Appliquer", reload: true,
        fields: [["user", "Identifiant du membre", "text", 20], ["level", "Niveau", "number"]] }));
      return out;
    }

    function bGiveaways(P) {
      var d = P.d, gw = d.giveaways, out = [head("dcgw", gw.active ? ["on", gw.active + " en cours"] : d.forms.giveaway ? ["cfg", "Configuré"] : ["none", "Non configuré"])];
      out.push(form(P, {
        title: "Valeurs par défaut", hint: "Proposées pour les nouveaux concours.", row: d.forms.giveaway, save: flatSave(P, "giveaway"),
        fields: [
          { path: "default_channel_id", type: "channel", label: "Salon par défaut", hint: "Salon proposé pour les nouveaux concours." },
          { path: "default_winner_count", type: "number", label: "Gagnants par défaut", hint: "De 1 à 20.", min: 1, max: 20, def: 1 },
          { path: "required_role_id", type: "role", label: "Rôle requis", hint: "Vide : tout le monde peut participer." }]
      }));
      var start = actionCard(P, { title: "Lancer un giveaway", hint: "Le message est publié tout de suite dans le salon choisi.", action: "gw_start", button: "Lancer", reload: true,
        fields: [["prize", "Lot", "text", 200], ["channel", "Salon", "channel"], ["minutes", "Durée (minutes)", "number"], ["winners", "Gagnants", "number"]] });
      out.push(start);
      var live = dcCard("En cours", d.running.length ? null : "Aucun giveaway en cours.");
      d.running.forEach(function (g) {
        live.appendChild(ptRow(g.prize, "Fin prévue : " + new Date(Number(g.ends_at)).toLocaleString("fr-FR"), h("div", { class: "pt-ctrls" },
          h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { confirmAction(P, "Terminer « " + g.prize + " » et tirer au sort ?", { action: "gw_end", id: g.id }, "Tirage demandé au bot"); } }, "Terminer"),
          h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () { confirmAction(P, "Annuler « " + g.prize + " » sans tirage ?", { action: "gw_cancel", id: g.id }, "Giveaway annulé"); } }, "Annuler"))));
      });
      out.push(live);
      if (d.finished.length) {
        var done = dcCard("Terminés", "Les 10 derniers.");
        d.finished.forEach(function (g) {
          done.appendChild(ptRow(g.prize, "Terminé", h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
            confirmAction(P, "Refaire le tirage de « " + g.prize + " » ?", { action: "gw_reroll", id: g.id }, "Nouveau tirage demandé au bot");
          } }, "Nouveau tirage")));
        });
        out.push(done);
      }
      return out;
    }

    function bInvitations(P) {
      var d = P.d, c = d.forms.invitations, r = rich(P, "invitations"), out = [head("dcinv", enabledChip(c))];
      out.push(form(P, {
        title: "Réglages", hint: "Suivi de qui invite qui, et lutte contre les faux comptes.", row: c, save: flatSave(P, "invitations"),
        fields: [
          { path: "enabled", type: "bool", label: "Module activé", hint: "" },
          { path: "log_channel_id", type: "channel", label: "Salon des logs", hint: "Arrivées et invitant." },
          { path: "fake_age", type: "number", label: "Âge minimum du compte", hint: "En dessous, l'invitation est comptée comme fausse (0 = pas de contrôle).", min: 0, max: 30, unit: "jours", factor: 86400000, def: 0 },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "", def: true },
          { path: "count_rejoins", type: "bool", label: "Compter les retours", hint: "Un membre qui revient compte à nouveau." },
          { path: "stack_roles", type: "bool", label: "Cumuler les rôles de récompense", hint: "", def: true }]
      }));
      if (r) out.push(form(P, {
        title: "Récompenses", hint: "Rôles gagnés selon le nombre d'invitations.", row: r, save: richSave(P, "invitations", r),
        fields: [{ path: "rewards", type: "rewards", key: "invites", unitLabel: "Invit.", label: "Récompenses par invitations", hint: "25 au maximum." }]
      }));
      else out.push(dcNote("Les récompenses apparaissent dès que les réglages ci-dessus sont enregistrés."));
      out.push(actionCard(P, { title: "Bonus d'invitations", hint: "Remplace le bonus actuel du membre.", action: "bonus_set", button: "Appliquer",
        fields: [["user", "Identifiant du membre", "text", 20], ["bonus", "Bonus", "number"]] }));
      return out;
    }

    function partnershipNotify(P) {
      if (!P.d.extra.admin) return [dcNote("Les mentions et droits d'envoi sont réservés aux administrateurs du serveur.")];
      var r = P.d.forms.partnershipNotify, save = function (v) { return P.post({ module: "partnershipNotify", values: v }); };
      var MODES = [["none", "Aucune"], ["role", "Ping du rôle"], ["here", "@here"], ["everyone", "@everyone"]];
      return [form(P, {
        title: "Notifications", hint: "Qui est mentionné quand un partenariat est publié.", row: r, save: save,
        fields: [
          { path: "manager_id", type: "text", label: "Responsable", hint: "Identifiant du membre (vide = aucun).", max: 25 },
          { path: "manager_role", type: "role", label: "Rôle Partenariat" },
          { path: "manager_mention", type: "select", label: "Mention Partenariat", options: MODES },
          { path: "staff_role", type: "role", label: "Rôle Staff" },
          { path: "staff_mention", type: "select", label: "Mention Staff", options: MODES }]
      }), form(P, {
        title: "Envoi", hint: "Les membres avec « Gérer le serveur » et le responsable peuvent toujours envoyer.", row: r, save: save,
        fields: [
          { path: "sender_roles", type: "roles", label: "Rôles autorisés à envoyer", maxItems: 5 },
          { type: "heading", label: "Mentions proposées à l'expéditeur" },
          { path: "send_none", type: "bool", label: "Aucune" },
          { path: "send_role", type: "bool", label: "Ping du rôle Partenariat" },
          { path: "send_here", type: "bool", label: "@here" },
          { path: "send_everyone", type: "bool", label: "@everyone" },
          { path: "global_cooldown", type: "number", label: "Délai entre deux @here / @everyone", min: 0, max: 43200, unit: "min", factor: 60000 }]
      })];
    }

    function bPartnership(P) {
      var c = P.d.forms.partnership;
      return [head("dcpart", enabledChip(c)), form(P, {
        title: "Réglages", hint: "Les demandes arrivent dans le salon de validation ; le staff les accepte ou les refuse.", row: c, save: flatSave(P, "partnership"),
        fields: [
          { path: "enabled", type: "bool", label: "Module activé", hint: "" },
          { path: "review_channel", type: "channel", label: "Salon de validation", hint: "Où le staff examine les demandes." },
          { path: "announce_channel", type: "channel", label: "Salon des annonces", hint: "Où les partenaires acceptés sont publiés." },
          { path: "partner_role", type: "role", label: "Rôle partenaire", hint: "Donné aux représentants des partenaires." },
          { path: "cooldown", type: "number", label: "Délai entre deux demandes", hint: "De 0 à 720 heures.", min: 0, max: 720, unit: "h", factor: 3600000, def: 86400000 },
          { path: "min_members", type: "number", label: "Membres minimum", hint: "Taille minimale du serveur demandeur.", min: 0, max: 1000000, def: 0 }]
      })].concat(partnershipNotify(P));
    }

    function bReactionRoles(P) {
      var d = P.d, panels = d.rich.reactionroles || [], out = [head("dcrr", OV.dcrr.chip(d))];
      var MODES = [["normal", "Normal : ajoute ou retire"], ["unique", "Unique : un seul rôle à la fois"], ["verify", "Vérification : ajoute seulement"], ["drop", "Retrait : retire seulement"], ["reversed", "Inversé"]];
      var ENTRY = { button: "Bouton", select: "Menu", reaction: "Réaction" };
      panels.forEach(function (p) {
        var fields = [
          { path: "name", type: "text", label: "Nom", hint: "", max: 100, required: true },
          { path: "enabled", type: "bool", label: "Panneau activé", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon", hint: "Où le panneau est publié." },
          { path: "mode", type: "select", label: "Mode", hint: "Comment les clics changent les rôles.", options: MODES, def: "normal" },
          { path: "max_roles", type: "number", label: "Rôles maximum par membre", hint: "0 : illimité.", min: 0, max: 25, def: 0 },
          { path: "cooldown_ms", type: "number", label: "Délai entre deux clics", hint: "", min: 0, max: 86400, unit: "s", factor: 1000, def: 0 },
          { path: "dm_notify", type: "bool", label: "Prévenir en message privé", hint: "" },
          { path: "log_channel_id", type: "channel", label: "Salon des logs", hint: "" },
          { type: "heading", label: "Message du panneau" },
          { path: "embed.title", type: "text", label: "Titre", hint: "", max: 256 },
          { path: "embed.description", type: "area", label: "Description", hint: "", max: 4000 },
          { path: "embed.color", type: "color", label: "Couleur", hint: "" },
          { path: "embed.footer", type: "text", label: "Pied de page", hint: "", max: 2000 }];
        var published = !!p.message_id;
        var card = form(P, { title: p.name, hint: "", row: p, save: richSave(P, "reactionroles", p), fields: fields, collapse: true,
          status: dcChip(published ? "on" : "none", published ? "Publié" : "Non envoyé") });
        var entries = p.entries || [];
        var ef = [{ type: "heading", label: "Rôles du panneau (" + entries.length + ")" }];
        entries.forEach(function (x, i) {
          var n = "entries." + i + ".";
          ef.push({ type: "node", node: h("div", { class: "dc-entry-h" }, h("strong", { text: "Rôle " + (i + 1) + (x.label ? " · " + x.label : "") }), dcChip("cfg", ENTRY[x.entryType] || "Bouton")) });
          ef.push({ path: n + "label", type: "text", label: "Libellé", hint: "", max: 80 },
            { path: n + "enabled", type: "bool", label: "Activé", hint: "", def: true },
            { path: n + "roles", type: "roles", label: "Rôles donnés", hint: "", maxItems: 25 },
            { path: n + "durationMs", type: "number", label: "Durée du rôle", hint: "0 : permanent.", min: 0, max: 525600, unit: "min", factor: 60000, def: 0 },
            { path: n + "minAccountAgeMs", type: "number", label: "Âge minimum du compte", hint: "0 : aucun.", min: 0, max: 3650, unit: "jours", factor: 86400000, def: 0 },
            { path: n + "minMemberAgeMs", type: "number", label: "Ancienneté sur le serveur", hint: "0 : aucune.", min: 0, max: 3650, unit: "jours", factor: 86400000, def: 0 },
            { path: n + "requiredRoles", type: "roles", label: "Rôles requis", hint: "" },
            { path: n + "deniedRoles", type: "roles", label: "Rôles interdits", hint: "" });
        });
        var entriesForm = form(P, { title: "Rôles : " + p.name, hint: "", row: p, save: richSave(P, "reactionroles", p), fields: ef, collapse: true, status: dcChip("cfg", entries.length + (entries.length > 1 ? " rôles" : " rôle")) });
        var add = h("div", { class: "dc-addrole" });
        var sel = h("select", { "aria-label": "Rôle à ajouter" }, h("option", { value: "", text: "— Rôle à ajouter —" }));
        (d.catalog ? d.catalog.roles : []).forEach(function (r) { sel.appendChild(h("option", { value: r.id, text: "@" + r.name })); });
        add.appendChild(h("div", { class: "pt-ctrls" }, sel, h("button", { class: "btn btn-ghost btn-sm", type: "button", onclick: function () {
          if (!sel.value) return toast("Choisis un rôle", true);
          if (!P.needSaved()) return;
          P.post({ action: "rr_add", id: p.id, role: sel.value }).then(function () { toast("Rôle ajouté"); openKeys[P.tab + ":Rôles : " + p.name] = true; P.reload(true); }, fail);
        } }, "Ajouter le rôle")));
        entriesForm.appendChild(add);
        var acts = h("div", { class: "pt-ctrls dc-actions" }, publishBtn(P, "reactionroles", p.id, published ? "Mettre à jour sur Discord" : "Envoyer sur Discord"),
          h("button", { class: "btn btn-danger btn-sm", type: "button", onclick: function () {
            confirmAction(P, "Supprimer le panneau « " + p.name + " » ? Le message Discord est supprimé aussi.", { action: "rr_delete", id: p.id }, "Panneau supprimé");
          } }, "Supprimer"));
        card.appendChild(acts);
        out.push(card, entriesForm);
      });
      if (!panels.length) out.push(h("div", { class: "dash-card" }, h("p", { class: "dash-empty", text: "Aucun panneau de rôles pour le moment." })));
      var nc = dcCard("Nouveau panneau de rôles", "Un bouton est créé par rôle. Crée le panneau, règle-le au-dessus, puis envoie-le sur Discord.");
      var name = h("input", { type: "text", class: "dc-text", maxlength: 100, "aria-label": "Nom du panneau" }), channel = h("select", { "aria-label": "Salon" }), roles = h("select", { "aria-label": "Rôles", class: "dc-multi" });
      roles.multiple = true;
      if (d.catalog) {
        d.catalog.channels.forEach(function (c) { if (c.type === 0 || c.type === 5) channel.appendChild(h("option", { value: c.id, text: "#" + c.name })); });
        d.catalog.roles.forEach(function (r) { roles.appendChild(h("option", { value: r.id, text: "@" + r.name })); });
      }
      nc.appendChild(ptRow("Nom", "", name)); nc.appendChild(ptRow("Salon", "", channel)); nc.appendChild(ptRow("Rôles", "Cliquez pour en choisir plusieurs.", roles));
      var create = h("button", { class: "btn btn-primary btn-sm", type: "button", onclick: function () {
        busy(create, function () { return P.post({ action: "rr_create", name: name.value.trim(), channel: channel.value, roles: Array.prototype.map.call(roles.selectedOptions, function (o) { return o.value; }) }); })
          .then(function () { toast("Panneau créé"); P.reload(true); }, fail);
      } }, "Créer le panneau");
      nc.appendChild(h("div", { class: "pt-ctrls dc-actions" }, create));
      out.push(nc);
      return out;
    }

  var TK_VARS = [["{ticketNumber}", "0001", "Numéro du ticket"], ["{memberTag}", "vyral", "Pseudo du membre"], ["{memberDisplayName}", "Vyral", "Nom affiché du membre"], ["{memberUserId}", "1385340488894124235", "Identifiant du membre"]];
  var TK_MAX = 25;
  function tkEmptyEmbed() { return { title: "", description: "", color: null, imageUrl: null, thumbnailUrl: null, footer: "" }; }
  function tkNewCategory() {
    return { id: "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8), name: "", categoryId: null, emoji: "🎫", channelNamePattern: "{ticketNumber}", openEmbed: tkEmptyEmbed(), staffRoleIds: [], mentionRoleIds: [] };
  }
  function tkPayload(c) {
    return {
      type: c.type, claimEnabled: c.claimEnabled, enabledButtons: c.enabledButtons, requiredRoleIds: c.requiredRoleIds, blacklistRoleIds: c.blacklistRoleIds, logsChannelId: c.logsChannelId,
      embed: c.embed, reviewEnabled: c.reviewEnabled, reviewChannelId: c.reviewChannelId, reviewScale: c.reviewScale,
      categories: c.categories.map(function (x) { return { id: x.id, name: x.name, categoryId: x.categoryId, emoji: x.emoji, channelNamePattern: x.channelNamePattern, openEmbed: x.openEmbed, staffRoleIds: x.staffRoleIds, mentionRoleIds: x.mentionRoleIds }; })
    };
  }
  function tkExample(pattern) {
    var s = pattern;
    TK_VARS.forEach(function (v) { s = s.split(v[0]).join(v[1]); });
    s = s.normalize("NFC").replace(/[^\p{L}\p{N}\-_]/gu, "-").replace(/-{2,}/g, "-").replace(/^[-_]+|[-_]+$/g, "").slice(0, 90);
    return s || "ticket-0001";
  }
    function bTickets(P) {
      var d = P.d, post = P.post;
      var C = JSON.parse(JSON.stringify(d.tickets.config)), snap = JSON.stringify(tkPayload(C)), openCats = {}, focus = null;
      var catsCard, pubCard;

      function dirty() { return JSON.stringify(tkPayload(C)) !== snap; }
      function touch() { P.touch(); if (pubCard) renderPublish(); }
      P.reg({
        dirty: dirty,
        save: function () { return post({ module: "tickets", config: tkPayload(C) }).then(function () { snap = JSON.stringify(tkPayload(C)); if (pubCard) renderPublish(); }); }
      });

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
    function chips(list, max, label, set) {
      var box = h("div", { class: "tk-chips", role: "group", "aria-label": label });
      var opts = d.catalog ? d.catalog.roles : null;
      function draw() {
        box.replaceChildren();
        if (opts) {
          var items = opts.map(function (o) { return [o.id, "@" + o.name]; });
          box.appendChild(multiSelect(list, items, max, label, function (id) { return catalogName(d, "role", id); }, function () { set(list); touch(); }));
          return;
        }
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
    function embedEditor(e, label, withVars) {
      var prev = h("div", { class: "dmd-embed" });
      function drawPrev() {
        prev.style.borderLeftColor = e.color || "#4e5058";
        var pic = function (url, cls) { return /^https:\/\/\S+$/.test(url || "") ? h("img", { class: cls, src: url, alt: "", referrerpolicy: "no-referrer" }) : null; };
        put(prev, [
          h("div", { class: "dmd-top" },
            h("div", {},
              e.title ? mdBox("dmd dmd-title", e.title) : null,
              e.description ? mdBox("dmd", e.description) : null,
              (!e.title && !e.description) ? h("em", { text: "Embed vide : le bot utilisera son texte par défaut." }) : null),
            pic(e.thumbnailUrl, "dmd-thumb")),
          pic(e.imageUrl, "dmd-img"),
          e.footer ? h("small", { text: e.footer }) : null]);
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

    var LABELS = { rename: "Renommer", addmember: "Ajouter un membre", removemember: "Retirer un membre" };
    var general = h("div", { class: "dv-msg" }), multiOpen = false, panelEmbed, review;
    function q(label, value) { return h("div", { class: "dv-q" }, h("strong", { text: label + " : " }), value); }
    function code(t) { return h("code", { text: t }); }
    function state_(on, yes, no) { return h("span", {}, ico(on ? "check" : "cancel"), " " + (on ? yes : no)); }
    function mention(kind, id) { return id ? h("span", { class: "dmd-men", text: catalogName(d, kind, id) }) : h("em", { text: "Non défini" }); }
    function mentions(ids) { return ids.length ? h("span", {}, ids.map(function (id) { return mention("role", id); })) : h("em", { text: "Aucun" }); }
    function section(icon, title) { return h("h3", { class: "dv-sec" }, ico(icon), " " + title); }
    function dvBtn(label, cls, icon, onclick, disabled) { return h("button", { class: "dv-btn " + cls, type: "button", disabled: !!disabled, onclick: onclick }, icon ? ico(icon) : null, label); }
    function row() { return h("div", { class: "dv-row" }, Array.prototype.slice.call(arguments)); }
    function jump(node) { var part = node.closest(".dc-main > *"); if (part && part.hidden) part.dispatchEvent(new Event("dc:pick")); node.scrollIntoView({ behavior: "smooth", block: "start" }); }
    function drawPanel() {
      function upd(fn) { return function (v) { fn(v); drawPanel(); }; }
      function act(fn) { return function () { fn(); drawPanel(); touch(); }; }
      var role = pick("role", C.requiredRoleIds[0] || null, "Rôle requis", upd(function (v) { C.requiredRoleIds = v ? [v] : []; }));
      if (role.options) role.options[0].text = "Rôle requis pour ouvrir un ticket...";
      var logs = pick("channel", C.logsChannelId, "Salon des logs", upd(function (v) { C.logsChannelId = v; }));
      if (logs.options) logs.options[0].text = "Salon des logs de tickets...";
      var black = chips(C.blacklistRoleIds, 10, "Rôles blacklist", upd(function (l) { C.blacklistRoleIds = l; }));
      var chosen = Object.keys(LABELS).filter(function (k) { return C.enabledButtons.indexOf(k) >= 0; });
      var multi = h("details", { class: "dv-multi" }, h("summary", { text: chosen.length ? chosen.map(function (k) { return LABELS[k]; }).join("  ·  ") : "Boutons additionnels des tickets..." }),
        h("div", {}, Object.keys(LABELS).map(function (k) {
          var box = h("input", { type: "checkbox" });
          box.checked = C.enabledButtons.indexOf(k) >= 0;
          box.addEventListener("change", function () {
            var l = C.enabledButtons.filter(function (x) { return x !== k; }); if (box.checked) l.push(k);
            C.enabledButtons = l; drawPanel(); touch();
          });
          return h("label", {}, box, " " + LABELS[k]);
        })));
      multi.open = multiOpen;
      multi.addEventListener("toggle", function () { multiOpen = multi.open; });
      var openCat = h("select", { class: "dv-catsel", "aria-label": "Configurer une catégorie" }, h("option", { value: "", text: "Configurer une catégorie..." }));
      C.categories.forEach(function (c, i) {
        openCat.appendChild(h("option", { value: c.id, text: c.emoji + " " + ((c.name || "").trim() || (c.categoryId ? catalogName(d, "channel", c.categoryId).replace(/^#/, "") : "Catégorie " + (i + 1))) }));
      });
      openCat.addEventListener("change", function () {
        if (!openCat.value) return;
        openCats[openCat.value] = true; renderCats();
        var all = catsCard.querySelectorAll(".tk-cat"), k = C.categories.map(function (c) { return c.id; }).indexOf(openCat.value);
        if (all[k]) jump(all[k]);
        openCat.value = "";
      });
      put(general, [
        h("div", { class: "dv-box" + (C.categories.length ? " on" : "") },
          h("h2", { class: "dv-title" }, "Résumé"),
          h("p", { class: "dv-sub", text: "Catégories personnalisables, claim, logs et avis" }),
          q("Catégories", code(C.categories.length + "/" + TK_MAX)),
          q("Ouverture", code(C.type === "select" ? "Menu déroulant" : "Boutons")),
          q("Avis", state_(C.reviewEnabled, "Activé", "Désactivé")),
          section("people", "Accès"),
          q("Rôle requis", mention("role", C.requiredRoleIds[0])),
          q("Rôles blacklist", mentions(C.blacklistRoleIds)),
          q("Logs", mention("channel", C.logsChannelId)),
          h("hr"),
          h("div", { class: "dv-toggle" },
            h("div", {}, q("Bouton Claim", state_(C.claimEnabled, "Oui", "Non")), h("p", { class: "dv-sub", text: C.claimEnabled ? "Le staff peut s'attribuer un ticket" : "Pas de prise en charge explicite" })),
            dvBtn(C.claimEnabled ? "Activé" : "Désactivé", C.claimEnabled ? "green" : "", C.claimEnabled ? "check" : "cancel", act(function () { C.claimEnabled = !C.claimEnabled; }))),
          select([["button", "Boutons"], ["select", "Menu déroulant"]], C.type, "Type d'ouverture", upd(function (v) { C.type = v; })),
          role, black, logs,
          row(dvBtn("Retirer le rôle requis", "", "cancel", act(function () { C.requiredRoleIds = []; }), !C.requiredRoleIds.length),
            dvBtn("Vider la blacklist", "", "cancel", act(function () { C.blacklistRoleIds = []; }), !C.blacklistRoleIds.length),
            dvBtn("Retirer les logs", "", "cancel", act(function () { C.logsChannelId = null; }), !C.logsChannelId)),
          h("hr"),
          section("cog", "Boutons dans les tickets"),
          h("div", { class: "dv-line" }, Object.keys(LABELS).map(function (k) { return state_(C.enabledButtons.indexOf(k) >= 0, LABELS[k], LABELS[k]); })),
          h("p", { class: "dv-sub", text: "Claim et Fermer sont toujours présents" }),
          multi),
        openCat,
        row(dvBtn("Envoyer le panel", "green", "check", function () { jump(pubCard); }),
          dvBtn("Embed d'envoi", "blurple", "settings", function () { jump(panelEmbed); }),
          dvBtn("Catégorie", "", "add", function () {
            if (C.categories.length >= TK_MAX) return toast(TK_MAX + " catégories au maximum", true);
            var c = tkNewCategory(); C.categories.push(c); openCats[c.id] = true; renderCats(); drawPanel(); touch(); jump(catsCard.querySelectorAll(".tk-cat")[C.categories.length - 1]);
          }),
          dvBtn("Avis", "", "paper", function () { jump(review); }))]);
    }

    panelEmbed = dcCard("Message du panneau", "Le message que les membres voient dans le salon d'assistance, au-dessus des boutons.");
    panelEmbed.appendChild(embedEditor(C.embed, "Panneau", false));

    catsCard = h("div", { class: "dash-card" });
    function move(i, delta) { var j = i + delta; if (j < 0 || j >= C.categories.length) return; var t = C.categories[i]; C.categories[i] = C.categories[j]; C.categories[j] = t; renderCats(); touch(); }
    function categoryNode(c, i) {
      function shownName() { return (c.name || "").trim() || (c.categoryId ? catalogName(d, "channel", c.categoryId).replace(/^#/, "") : "Catégorie " + (i + 1)); }
      var dName = shownName();
      var sum = h("summary", {}, h("span", { class: "tk-emo", text: c.emoji }), h("span", { class: "tk-name", text: dName }), h("span", { class: "tk-ex", text: "#" + tkExample(c.channelNamePattern) }));
      var ex = h("small", { class: "tk-h", text: "Exemple de nom : #" + tkExample(c.channelNamePattern) });
      var det = h("details", { class: "tk-cat" }, sum);
      det.open = !!openCats[c.id];
      det.addEventListener("toggle", function () { openCats[c.id] = det.open; });
      det.appendChild(h("div", { class: "tk-body" },
        field("Nom de la catégorie", input(c.name || "", 80, "Nom de la catégorie " + (i + 1), function (v) { c.name = v; sum.children[1].textContent = shownName(); }, "Nom par défaut"),
          "Affiché sur le bouton ou dans le menu. Vide : nom de la catégorie Discord."),
        h("div", { class: "tk-grid" },
          field("Émoji", input(c.emoji, 16, "Émoji de la catégorie " + (i + 1), function (v) { c.emoji = v.trim(); sum.firstChild.textContent = c.emoji; })),
          field("Catégorie Discord", pick("channel", c.categoryId, "Catégorie Discord " + (i + 1), function (v) { c.categoryId = v; sum.children[1].textContent = shownName(); }, [4]),
            "Où les salons de tickets sont créés.")),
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
            C.categories.splice(i, 1); renderCats(); drawPanel(); touch();
          } }, "Supprimer"))));
      return det;
    }
    function renderCats() {
      catsCard.replaceChildren(h("h2", { text: "Catégories (" + C.categories.length + "/" + TK_MAX + ")" }),
        h("p", { class: "hint", text: "Une catégorie = un bouton (ou une entrée du menu) sur le panneau. Chacune a ses salons, ses rôles et son message d'ouverture." }));
      if (!C.categories.length) catsCard.appendChild(h("p", { class: "dash-empty", text: "Aucune catégorie pour le moment : ajoute-en une pour pouvoir envoyer le panneau." }));
      C.categories.forEach(function (c, i) { catsCard.appendChild(categoryNode(c, i)); });
      catsCard.appendChild(h("div", { class: "dash-actions" }, h("button", { class: "btn btn-ghost", type: "button", disabled: C.categories.length >= TK_MAX, onclick: function () {
        var c = tkNewCategory(); C.categories.push(c); openCats[c.id] = true; renderCats(); drawPanel(); touch();
      } }, "+ Ajouter une catégorie")));
    }
    renderCats();
    drawPanel();

    review = dcCard("Avis", "Après la fermeture d'un ticket, le membre peut noter l'aide reçue.");
    review.appendChild(ptRow("Avis activés", "Demande une note et un commentaire à la fermeture.", sw(C.reviewEnabled, "Avis activés", function (v) { C.reviewEnabled = v; drawPanel(); })));
    review.appendChild(ptRow("Salon des avis", "Où les avis sont publiés (obligatoire si les avis sont activés).", pick("channel", C.reviewChannelId, "Salon des avis", function (v) { C.reviewChannelId = v; })));
    review.appendChild(ptRow("Barème", "Note maximale que le membre peut donner.", select([["5", "Sur 5"], ["10", "Sur 10"]], C.reviewScale, "Barème des avis", function (v) { C.reviewScale = Number(v); })));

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
      renderPublish();
      general.setAttribute("data-part", "Résumé");
      return [head("dctk", OV.dctk.chip(d)), general, panelEmbed, catsCard, review, pubCard];
    }

    function bJ2C(P) {
      var c = P.d.forms.j2c;
      return [head("dcj2c", enabledChip(c)), form(P, {
        title: "Réglages", hint: "Quand un membre rejoint le salon source, le bot lui crée un vocal personnel et l'y déplace ; il disparaît quand il est vide.", row: c, save: flatSave(P, "j2c"),
        vars: [["{channelNumber}", "Numéro du salon (ex. 0001)"], ["{memberName}", "Pseudo du membre"], ["{memberDisplayName}", "Nom affiché du membre"], ["{memberUserId}", "Identifiant du membre"], ["{serverName}", "Nom du serveur"], ["{guildMemberCount}", "Nombre de membres"]],
        fields: [
          { path: "enabled", type: "bool", label: "Module activé", hint: "" },
          { path: "source_channel_id", type: "channel", types: [2, 13], label: "Salon vocal source", hint: "Rejoindre ce salon crée un vocal." },
          { path: "category_id", type: "channel", types: [4], label: "Catégorie", hint: "Où créer les salons." },
          { path: "channel_name_pattern", type: "text", label: "Nom des salons", hint: "Utilise les variables ci-dessous.", max: 100, required: true, def: "{memberName}'s Channel" },
          { path: "user_limit", type: "number", label: "Limite de membres", hint: "0 : illimité.", min: 0, max: 99, def: 0 },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "", def: true }]
      })];
    }

    function tplFields(p, name, withChannel) {
      var t = p + ".template.", out = [{ type: "heading", label: name }, { path: p + ".enabled", type: "bool", label: name + " activé", hint: "" }];
      if (withChannel) out.push({ path: p + ".channelId", type: "channel", label: "Salon", hint: "" });
      var media = [["none", "Aucune"], ["avatar", "Avatar du membre"], ["server", "Icône du serveur"], ["url", "Lien"]];
      out.push(
        { path: t + "content", type: "area", label: "Message", hint: "Texte au-dessus de l'embed.", max: 2000, rows: 3 },
        { path: t + "embed.enabled", type: "bool", label: "Embed", hint: "Ajoute un embed au message." },
        { path: t + "embed.title", type: "text", label: "Titre", hint: "", max: 256 },
        { path: t + "embed.description", type: "area", label: "Description", hint: "", max: 4000 },
        { path: t + "embed.color", type: "color", label: "Couleur", hint: "" },
        { path: t + "embed.thumbnail", type: "select", label: "Miniature", hint: "", options: media, def: "none" },
        { path: t + "embed.thumbnailUrl", type: "text", label: "Lien de la miniature", hint: "Si « Lien » est choisi (https://…).", max: 500 },
        { path: t + "embed.image", type: "select", label: "Image", hint: "", options: media, def: "none" },
        { path: t + "embed.imageUrl", type: "text", label: "Lien de l'image", hint: "Si « Lien » est choisi (https://…).", max: 500 },
        { path: t + "embed.footer", type: "text", label: "Pied de page", hint: "", max: 2000 },
        { path: t + "embed.author", type: "bool", label: "Auteur", hint: "Affiche le membre en haut de l'embed." },
        { path: t + "embed.timestamp", type: "bool", label: "Horodatage", hint: "" });
      return out;
    }
    function bAeroport(P) {
      var r = rich(P, "aeroport") || {}, save = richSave(P, "aeroport", r);
      var vars = [["{user}", "Mention du membre"], ["{user.name}", "Nom affiché"], ["{user.tag}", "Pseudo"], ["{user.id}", "Identifiant"], ["{server}", "Nom du serveur"], ["{memberCount}", "Nombre de membres"], ["{createdAt}", "Création du compte"], ["{joinedAt}", "Arrivée sur le serveur"]];
      var state = OV.dcaero.chip(P.d);
      var out = [head("dcaero", state)];
      out.push(form(P, {
        title: "Général", hint: "Accueil des nouveaux membres et adieux.", row: r, save: save,
        fields: [
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "" },
          { path: "autoroles", type: "roles", label: "Rôles automatiques", hint: "Donnés à chaque arrivée (25 au maximum)." }]
      }));
      [["arrival", "Arrivée", true], ["departure", "Départ", true], ["dm", "Message privé", false]].forEach(function (m) {
        var on = r[m[0]] && r[m[0]].enabled;
        out.push(form(P, { title: m[1], hint: m[0] === "dm" ? "Envoyé en message privé au nouveau membre." : "", row: r, save: save, fields: tplFields(m[0], m[1], m[2]).slice(1).concat(
          m[2] ? [{ path: m[0] + ".card", type: "bool", label: "Carte image", hint: "Annonce en container avec une carte, à la place de l'embed." }] : [],
          [{ path: m[0] + ".template.embed.footerIcon", type: "select", label: "Icône du pied de page", hint: "", def: "none", options: [["none", "Aucune"], ["avatar", "Avatar du membre"], ["server", "Icône du serveur"]] }]), collapse: true, vars: vars,
          status: dcChip(on ? "on" : "off", on ? "Activé" : "Désactivé") }));
      });
      return out;
    }

    function bRules(P) {
      var c = P.d.forms.rules, published = false;
      var card = form(P, {
        title: "Règlement", hint: "Enregistre, puis envoie le règlement sur Discord. Le bouton « J'accepte » donne le rôle choisi.", row: c, save: flatSave(P, "rules"),
        fields: [
          { path: "enabled", type: "bool", label: "Module activé", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon du règlement", hint: "" },
          { path: "role_id", type: "role", label: "Rôle attribué", hint: "Donné après acceptation." },
          { path: "title", type: "text", label: "Titre", hint: "256 caractères maximum.", max: 256, required: true, def: "Règlement" },
          { path: "description", type: "area", label: "Texte", hint: "4000 caractères maximum.", max: 4000, rows: 8, required: true, def: "Merci de respecter les règles du serveur." },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "", def: true }]
      });
      card.appendChild(h("div", { class: "pt-ctrls dc-actions" }, c && c.channel_id ? publishBtn(P, "rules", null, "Envoyer sur Discord") : h("span", { class: "hint", text: "Choisis un salon et enregistre pour pouvoir envoyer le règlement." })));
      return [head("dcrules", enabledChip(c)), card];
    }

    function bStaff(P) {
      var r = rich(P, "stafflist") || {};
      return [head("dcstaff", enabledChip(rich(P, "stafflist"))), form(P, {
        title: "Réglages", hint: "Le bot publie la liste dans la trentaine de secondes qui suit l'enregistrement, puis la tient à jour.", row: r, save: richSave(P, "stafflist", r), reload: !rich(P, "stafflist"),
        fields: [
          { path: "enabled", type: "bool", label: "Module activé", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon", hint: "Où la liste est publiée." },
          { path: "title", type: "text", label: "Titre", hint: "", max: 256, required: true, def: "Liste du staff" },
          { path: "description", type: "area", label: "Description", hint: "", max: 1000, rows: 3 },
          { path: "role_ids", type: "roles", label: "Rôles affichés", hint: "Un bloc par rôle, dans cet ordre." },
          { path: "show_status", type: "bool", label: "Afficher les statuts", hint: "En ligne, absent, ne pas déranger…" },
          { path: "ignore_bots", type: "bool", label: "Ignorer les bots", hint: "" }]
      })];
    }

    function bInfo(P) {
      var r = rich(P, "informationpanel") || {}, names = { members: "Membres", online: "En ligne", boosts: "Boosts", owner: "Fondateur", created: "Création", channels: "Salons", roles: "Rôles" };
      var fields = [
        { path: "enabled", type: "bool", label: "Module activé", hint: "" },
        { path: "channel_id", type: "channel", label: "Salon", hint: "Où le panneau est publié." },
        { path: "title", type: "text", label: "Titre", hint: "", max: 256, required: true, def: "Informations" },
        { path: "description", type: "area", label: "Description", hint: "", max: 1000, rows: 3 },
        { path: "interval", type: "number", label: "Actualisation", hint: "De 1 minute à 24 heures.", min: 1, max: 1440, unit: "min", factor: 60000, def: 300000 },
        { type: "heading", label: "Informations affichées" }];
      Object.keys(names).forEach(function (k) { fields.push({ path: "fields." + k, type: "bool", label: names[k], hint: "" }); });
      return [head("dcinfo", enabledChip(rich(P, "informationpanel"))), form(P, {
        title: "Réglages", hint: "Statistiques du serveur, mises à jour automatiquement.", row: r, save: richSave(P, "informationpanel", r), reload: !rich(P, "informationpanel"), fields: fields
      })];
    }

    function bHoraire(P) {
      var jobs = P.d.rich.horaire || [], out = [head("dchor", OV.dchor.chip(P.d))];
      function fields() {
        return [
          { path: "enabled", type: "bool", label: "Activé", hint: "" },
          { path: "channel_id", type: "channel", label: "Salon", hint: "Obligatoire." },
          { path: "interval", type: "number", label: "Intervalle", hint: "De 1 minute à 30 jours (43 200 minutes).", min: 1, max: 43200, unit: "min", factor: 60000 },
          { path: "content", type: "area", label: "Message", hint: "", max: 2000, rows: 3 },
          { path: "embed.enabled", type: "bool", label: "Embed", hint: "" },
          { path: "embed.title", type: "text", label: "Titre de l'embed", hint: "", max: 256 },
          { path: "embed.description", type: "area", label: "Description de l'embed", hint: "", max: 4096 },
          { path: "embed.color", type: "color", label: "Couleur", hint: "" }];
      }
      jobs.forEach(function (j, i) {
        var f = form(P, { title: "Message " + (i + 1), hint: "", row: j, save: richSave(P, "horaire", j), fields: fields(), collapse: true,
          status: dcChip(j.enabled ? "on" : "off", j.enabled ? "Actif" : "Inactif") });
        f.appendChild(h("div", { class: "pt-ctrls dc-actions" }, h("button", { class: "btn btn-danger btn-sm", type: "button", onclick: function () {
          confirmAction(P, "Supprimer ce message programmé ?", { action: "rich_save", module: "horaire", id: j.id, remove: true }, "Message supprimé");
        } }, "Supprimer")));
        out.push(f);
      });
      if (!jobs.length) out.push(h("div", { class: "dash-card" }, h("p", { class: "dash-empty", text: "Aucun message programmé pour le moment." })));
      if (jobs.length < 10) out.push(form(P, { title: "Nouveau message programmé", hint: "Un salon et un intervalle sont obligatoires.", row: {}, save: richSave(P, "horaire", null), fields: fields(), reload: true,
        need: ["channel_id", "interval"], needMsg: "Choisis un salon et un intervalle" }));
      return out;
    }

    function bContainer(P) {
      var chip = OV.dccontainer.chip(P.d);
      if (!window.OzoneContainer) return [head("dccontainer", chip), dcNote("L'éditeur n'a pas pu être chargé. Recharge la page.")];
      return [head("dccontainer", chip), h("div", { "data-part": "Éditeur" }, window.OzoneContainer.create({ h: h, toast: toast, fail: fail, busy: busy, api: api, md: md, P: P }))];
    }

    var EXTRA = window.OzoneDevcenterModules({ h: h, ptRow: ptRow, toast: toast, fail: fail, busy: busy, api: api, form: form, head: head,
      dcCard: dcCard, dcNote: dcNote, dcChip: dcChip, chip: enabledChip, confirmAction: confirmAction, fr: fr, when: when });

    var BUILD = {
      dcabs: EXTRA.absences, dcbak: EXTRA.backup, dcbump: EXTRA.bump, dccas: EXTRA.casino,
      dc: bOverview, dcmod: bModeration, dcbl: bBlacklist, dcar: bAntiraid, dccap: bCaptcha, dclog: bLogs, dclv: bLevels, dcgw: bGiveaways, dcinv: bInvitations,
      dcpart: bPartnership, dcrr: bReactionRoles, dctk: bTickets, dcj2c: bJ2C, dcprof: bProfile, dcaero: bAeroport, dcrules: bRules, dcstaff: bStaff, dcinfo: bInfo, dchor: bHoraire, dccontainer: bContainer
    };

    /* Sélecteur maison pour les salons et les rôles. Le <select> d'origine reste la source de vérité.
       La liste flotte dans <body> : elle ne déplace rien et aucune carte ne peut la rogner. */
    var openPick = null;
    function fold(t) { return String(t).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
    function buildPicker(sel) {
      var multi = sel.multiple, sig = null;
      var label = sel.getAttribute("aria-label") || "Sélection";
      var value = h("span", { class: "dc-pick-v" });
      var btn = h("button", { type: "button", class: "dc-pick-b", "aria-haspopup": "listbox", "aria-expanded": "false", "aria-label": label }, value, h("span", { class: "dc-pick-a", "aria-hidden": "true" }));
      var search = h("input", { type: "text", class: "dc-pick-s", placeholder: "Rechercher…", "aria-label": "Rechercher : " + label, autocomplete: "off" });
      var list = h("div", { class: "dc-pick-l", role: "listbox", "aria-label": label, "aria-multiselectable": multi ? "true" : null });
      var pop = h("div", { class: "dc-pop" }, search, list);
      var el = h("div", { class: "dc-pick" + (multi ? " multi" : "") }, btn);

      function options() { return Array.prototype.slice.call(sel.options); }
      function chosen() { return options().filter(function (o) { return o.selected && (!multi || o.value); }); }
      function paint() {
        var c = chosen();
        value.replaceChildren();
        if (multi && c.length) c.forEach(function (o) { value.appendChild(h("span", { class: "dc-pick-tag", text: o.text })); });
        else value.textContent = multi ? "Choisir…" : (c[0] ? c[0].text : "Choisir…");
        value.classList.toggle("empty", !c.length || (!multi && !c[0].value));
      }
      function fill() {
        var q = fold(search.value.trim()), top = list.scrollTop, had = Array.prototype.indexOf.call(list.children, document.activeElement);
        /* Les intitulés vides (« — Rôle — ») ne sont pas des choix ; « — Aucun — » sert à effacer. */
        var found = options().filter(function (o) { return (o.value || o.text === "— Aucun —") && fold(o.text).indexOf(q) >= 0; });
        list.replaceChildren.apply(list, found.map(function (o) {
          var item = h("button", { type: "button", class: "dc-pick-o", role: "option", "aria-selected": String(o.selected), disabled: o.disabled, text: o.text });
          item.addEventListener("click", function () {
            if (multi) o.selected = !o.selected;
            else { sel.value = o.value; close(); btn.focus({ preventScroll: true }); }
            sel.dispatchEvent(new Event("input", { bubbles: true }));
            sel.dispatchEvent(new Event("change", { bubbles: true }));
            /* Le gestionnaire peut refuser le choix (maximum atteint) : on relit l'option. */
            item.setAttribute("aria-selected", String(o.selected));
            paint();
            if (openPick === el) place();
          });
          return item;
        }));
        if (!found.length) list.appendChild(h("p", { class: "dc-pick-none", text: "Aucun résultat" }));
        list.scrollTop = top;
        if (had >= 0 && list.children[had]) list.children[had].focus({ preventScroll: true });
      }
      function place() {
        var r = btn.getBoundingClientRect(), vv = window.visualViewport;
        var vh = vv ? vv.height : window.innerHeight, vw = Math.min(document.documentElement.clientWidth, document.body.getBoundingClientRect().width);
        if (r.bottom < 0 || r.top > vh) return close();
        var below = vh - r.bottom - 14, above = r.top - 14, up = below < 240 && above > below;
        var w = Math.min(Math.max(r.width, 240), vw - 16);
        pop.style.width = w + "px";
        pop.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + "px";
        pop.style.top = up ? "auto" : r.bottom + 6 + "px";
        pop.style.bottom = up ? window.innerHeight - r.top + 6 + "px" : "auto";
        list.style.maxHeight = Math.max(96, Math.min(264, (up ? above : below) - 56)) + "px";
        pop.classList.toggle("up", up);
      }
      function open() {
        if (openPick) openPick.close();
        openPick = el;
        search.value = ""; fill();
        document.body.appendChild(pop);
        el.classList.add("open"); btn.setAttribute("aria-expanded", "true");
        place();
        var current = list.querySelector('[aria-selected="true"]');
        list.scrollTop = current ? Math.max(0, current.offsetTop - 40) : 0;
        search.focus({ preventScroll: true });
      }
      function close() {
        if (openPick !== el) return;
        openPick = null;
        pop.remove();
        el.classList.remove("open"); btn.setAttribute("aria-expanded", "false");
      }
      btn.addEventListener("click", function () { if (openPick === el) close(); else open(); });
      btn.addEventListener("keydown", function (e) { if (e.key === "ArrowDown") { e.preventDefault(); open(); } });
      search.addEventListener("input", function (e) { e.stopPropagation(); list.scrollTop = 0; fill(); });
      search.addEventListener("change", function (e) { e.stopPropagation(); });
      pop.addEventListener("keydown", function (e) {
        var items = Array.prototype.slice.call(list.querySelectorAll(".dc-pick-o:not(:disabled)")), i = items.indexOf(document.activeElement);
        if (e.key === "Escape" || e.key === "Tab") { e.preventDefault(); close(); btn.focus(); }
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          var next = items[i + (e.key === "ArrowDown" ? 1 : -1)];
          (next || (e.key === "ArrowUp" ? search : items[items.length - 1]) || search).focus();
        } else if (e.key === "Enter" && document.activeElement === search) { e.preventDefault(); if (items[0] && search.value.trim()) items[0].click(); }
      });
      el.close = close;
      el.place = place;
      el.holds = function (node) { return el.contains(node) || pop.contains(node); };
      el.refresh = function () {
        var next = sel.disabled + "|" + sel.hidden + "|" + options().map(function (o) { return o.value + ":" + o.text + ":" + o.selected; }).join(",");
        if (next === sig) return;
        sig = next;
        btn.disabled = sel.disabled; el.hidden = sel.hidden;
        paint();
        if (openPick === el) { fill(); place(); }
      };
      sel.addEventListener("change", function () { Promise.resolve().then(el.refresh); });
      return el;
    }
    /* Champ numérique maison : − valeur +, sans les flèches du navigateur. */
    function buildStepper(input) {
      function bound(name, def) { var v = input.getAttribute(name); return v === null || v === "" ? def : Number(v); }
      function bump(dir) {
        var min = bound("min", 0), max = bound("max", Infinity), by = bound("step", 1);
        var next = input.value === "" ? min : Number(input.value) + dir * by;
        input.value = String(Math.min(max, Math.max(min, next)));
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
      var name = input.getAttribute("aria-label") || "la valeur";
      var minus = h("button", { type: "button", class: "dc-step-b", "aria-label": "Diminuer : " + name, onclick: function () { bump(-1); } }, "−");
      var plus = h("button", { type: "button", class: "dc-step-b", "aria-label": "Augmenter : " + name, onclick: function () { bump(1); } }, "+");
      var wrap = h("span", { class: "dc-step" });
      input.parentNode.insertBefore(wrap, input);
      wrap.append(minus, input, plus);
    }
    function enhanceControls(box) {
      var ids = box.dcIds || {};
      if (openPick && !openPick.isConnected) openPick.close();
      Array.prototype.forEach.call(box.querySelectorAll("input.dc-num[type=number]"), function (input) {
        if (!input.parentNode.classList.contains("dc-step")) buildStepper(input);
      });
      Array.prototype.forEach.call(box.querySelectorAll("select"), function (sel) {
        if (!sel.dcPick) {
          if (!sel.multiple && !Array.prototype.some.call(sel.options, function (o) { return ids[o.value]; })) return;
          sel.dcPick = buildPicker(sel);
          sel.classList.add("dc-native");
        }
        if (sel.nextSibling !== sel.dcPick) sel.parentNode.insertBefore(sel.dcPick, sel.nextSibling);
        sel.dcPick.refresh();
      });
    }
    document.addEventListener("pointerdown", function (e) { if (openPick && !openPick.holds(e.target)) openPick.close(); });
    function follow() { if (openPick) { if (openPick.isConnected) openPick.place(); else openPick.close(); } }
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    window.addEventListener("hashchange", function () { if (openPick) openPick.close(); });
    window.addEventListener("popstate", function () { if (openPick) openPick.close(); });

    var openSub = {};
    function view(tab) {
      var box = h("div", { class: "pt dc" + (tab === "dctk" ? " tk" : "") + (tab === "dc" ? " ov" : "") }, core.skPanels());
      function render(force) {
        window.onbeforeunload = null; current = null;
        load(force).then(function (d) {
          if (!document.body.contains(box) && box.dataset.done) return;
          var P = makePage(tab, d, state.guild.id), nodes;
          P.reload = render; current = P;
          box.dcIds = {};
          if (d.catalog) (d.catalog.channels || []).concat(d.catalog.roles || []).forEach(function (o) { box.dcIds[o.id] = true; });
          try { nodes = BUILD[tab](P); }
          catch (e) { console.error(e); nodes = [h("div", { class: "dash-card" }, h("h2", { text: BY_TAB[tab].title }), h("p", { class: "hint", text: "Impossible d'afficher ce module : " + (e && e.message || e) }))]; }
          nodes.push(P.bar);
          nodes = nodes.filter(Boolean);
          var head0 = nodes[0];
          var rest = nodes.slice(1).filter(function (n) { return n !== P.bar; });
          var parts = rest.filter(function (n) { return n.hasAttribute("data-part") || (n.matches(".dash-card:not(.stat), details.dc-mod") && n.querySelector("h2")); });
          if (head0.matches(".dc-head") && parts.length) {
            var label = function (n) { return n.getAttribute("data-part") || n.querySelector("h2").textContent.replace(/\s*\(.*\)$/, ""); };
            var btns = parts.map(function (n, k) { return h("button", { type: "button", text: label(n), onclick: function () { pick(k); } }); });
            var pick = function (k) {
              openSub[tab] = k;
              parts.forEach(function (n, x) { n.hidden = x !== k; if (n.tagName === "DETAILS" && x === k) n.open = true; btns[x].setAttribute("aria-pressed", String(x === k)); });
            };
            parts.forEach(function (n, k) { n.addEventListener("dc:pick", function () { pick(k); }); });
            pick(Math.min(openSub[tab] || 0, parts.length - 1));
            nodes = [head0, h("nav", { class: "dc-toc", "aria-label": "Sections de la page" }, btns), h("div", { class: "dc-main" }, rest), P.bar];
          }
          core.swap(box, nodes);
          box.dataset.done = "1";
          if (state.tab === tab) core.setOnline("Devcenter", true);
        }, function (e) {
          if (e.status === 401) return fail(e);
          box.replaceChildren(h("div", { class: "dash-card" }, h("h2", { text: "Devcenter" }), h("p", { class: "hint", text: e.message })));
        });
      }
      new MutationObserver(function () { enhanceControls(box); }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled", "hidden"] });
      render(false);
      return box;
    }

    return {
      view: view,
      hasUnsaved: function () { return !!(current && current.bar.isConnected && current.dirty()); },
      forget: function () { current = null; window.onbeforeunload = null; }
    };
  }

  window.OzoneDevcenter = { groups: GROUPS, modules: MODULES, byTab: BY_TAB, aliases: ALIASES, create: create };
})();
