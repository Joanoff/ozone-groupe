/* Page /partenaires : lit la liste publique et l'affiche (sans innerHTML). */
(function () {
  "use strict";
  var box = document.getElementById("partners");
  var SECTIONS = [["collaborateur", "Collaborateurs", "Visiter"], ["partenaire", "Partenaires", "Visiter"], ["bot", "Bots Collaborateurs", "Ajouter le bot"]];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function https(u) { return typeof u === "string" && u.indexOf("https://") === 0 ? u : null; }
  function picture(p, cls) {
    var ph = el("span", cls + " pt-ph", p.name.charAt(0));
    if (!https(p.logo)) return ph;
    var img = el("img", cls); img.src = p.logo; img.alt = ""; img.referrerPolicy = "no-referrer";
    img.onerror = function () { img.replaceWith(ph); };
    return img;
  }
  function open(p, cta) {
    var d = el("dialog", "pt-modal"), top = el("div", "pt-banner"), body = el("div", "pt-body"), stats = el("dl", "pt-stats"), actions = el("div", "pt-actions");
    d.setAttribute("aria-label", p.name);
    if (https(p.banner)) { var b = el("img"); b.src = p.banner; b.alt = ""; b.referrerPolicy = "no-referrer"; b.onerror = function () { b.remove(); }; top.appendChild(b); }
    function close() { d.close(); }
    var x = el("button", "pt-x", "×"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.onclick = close; top.appendChild(x);
    function stat(label, value) {
      if (value === null || value === undefined) return;
      var s = el("div"); s.appendChild(el("dt", "", label)); s.appendChild(el("dd", "", String(value))); stats.appendChild(s);
    }
    if (typeof p.members === "number") stat("Membres", p.members.toLocaleString("fr-FR"));
    if (typeof p.online === "number") stat("En ligne", p.online.toLocaleString("fr-FR"));
    if (p.created_at) stat("Partenaire depuis", new Date(p.created_at * 1000).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }));
    body.appendChild(picture(p, "pt-big"));
    body.appendChild(el("p", "pt-kind", p.server ? "Serveur Discord" : p.type === "bot" ? "Bot Discord" : p.type === "partenaire" ? "Partenaire" : "Collaborateur"));
    body.appendChild(el("h2", "", p.name));
    if (p.description) body.appendChild(el("p", "pt-desc", p.description));
    if (stats.children.length) body.appendChild(stats);
    if (https(p.url)) { var a = el("a", "btn btn-primary", p.server ? "Rejoindre" : cta); a.href = p.url; a.target = "_blank"; a.rel = "noopener"; actions.appendChild(a); }
    var c = el("button", "btn btn-ghost", "Fermer"); c.type = "button"; c.onclick = close; actions.appendChild(c);
    body.appendChild(actions);
    d.appendChild(top); d.appendChild(body);
    d.onclick = function (e) { if (e.target === d) close(); };   // clic sur le fond
    d.onclose = function () { d.remove(); };
    document.body.appendChild(d);
    d.showModal();
  }
  function card(p, cta) {
    var c = el("article", "pt-card"), head = el("div", "pt-head");
    if (https(p.logo)) {
      var img = el("img"); img.src = p.logo; img.alt = ""; img.width = img.height = 48; img.loading = "lazy"; img.referrerPolicy = "no-referrer";
      img.onerror = function () { img.replaceWith(el("span", "pt-ph", p.name.charAt(0))); };
      head.appendChild(img);
    } else head.appendChild(el("span", "pt-ph", p.name.charAt(0)));
    head.appendChild(el("h3", "", p.name));
    c.appendChild(head);
    if (p.description) c.appendChild(el("p", "", p.description));
    var more = el("button", "btn btn-ghost btn-sm", "Voir la fiche"); more.type = "button"; c.appendChild(more);
    c.onclick = function () { open(p, cta); };   // toute la carte est cliquable, le bouton sert au clavier
    return c;
  }
  fetch("/api/public-stats?view=partners").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    box.replaceChildren();
    SECTIONS.forEach(function (s) {
      var list = d.partners.filter(function (p) { return p.type === s[0]; });
      var sec = el("section"), grid = el("div", "pt-grid");
      sec.appendChild(el("h2", "", s[1]));
      list.forEach(function (p) { grid.appendChild(card(p, s[2])); });
      sec.appendChild(list.length ? grid : el("p", "pt-empty", "Bientôt."));
      box.appendChild(sec);
    });
  }).catch(function () { box.replaceChildren(el("p", "pt-empty", "La liste est momentanément indisponible.")); });
})();
