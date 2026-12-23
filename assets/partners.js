/* Page /partenaires : lit la liste publique et l'affiche (sans innerHTML). */
(function () {
  "use strict";
  var box = document.getElementById("partners");
  var SECTIONS = [["collaborateur", "Collaborateurs", "Visiter"], ["partenaire", "Partenaires", "Visiter"], ["bot", "Bots Collaborateurs", "Ajouter le bot"]];
  var INTRO = [
    ["Collaborateurs", "Les personnes qui participent au projet."],
    ["Partenaires", "Les projets et communautés qui avancent avec nous."],
    ["Bots", "Les bots qui collaborent avec Ozone Groupe."]
  ];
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
    var closing = false;
    function close() {
      if (closing) return;
      closing = true;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { d.close(); return; }
      d.classList.add("pt-closing");
      window.setTimeout(function () { if (d.open) d.close(); }, 180);
    }
    d.addEventListener("cancel", function (e) { e.preventDefault(); close(); });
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
    var identity = el("div");
    identity.appendChild(el("h3", "", p.name));
    identity.appendChild(el("p", "pt-label", p.server ? "Serveur Discord" : p.type === "bot" ? "Bot Discord" : p.type === "partenaire" ? "Partenaire" : "Collaborateur"));
    head.appendChild(identity);
    c.appendChild(head);
    if (p.description) c.appendChild(el("p", "pt-card-desc", p.description));
    var more = el("button", "btn btn-ghost btn-sm", "Voir la fiche →"); more.type = "button"; c.appendChild(more);
    c.onclick = function () { open(p, cta); };   // toute la carte est cliquable, le bouton sert au clavier
    return c;
  }
  // Défilement automatique sur petit écran, avec pause pendant les interactions.
  function carousel(grid, section, list, cta) {
    if (list.length < 2) return;
    var mobile = window.matchMedia("(max-width: 700px)");
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    var copy = card(list[0], cta);
    copy.classList.add("pt-card-copy");
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    grid.appendChild(copy);
    var toggle = el("button", "pt-carousel-toggle", "Mettre le défilement en pause");
    toggle.type = "button";
    section.appendChild(toggle);
    var paused = false, visible = false, lastInteraction = 0, settle;
    toggle.onclick = function () {
      paused = !paused;
      toggle.textContent = paused ? "Reprendre le défilement" : "Mettre le défilement en pause";
    };
    function center(item, smooth) {
      var left = grid.scrollLeft + item.getBoundingClientRect().left - grid.getBoundingClientRect().left
        - (grid.clientWidth - item.offsetWidth) / 2;
      grid.scrollTo({ left: left, behavior: smooth ? "smooth" : "instant" });
    }
    function nearest() {
      var middle = grid.getBoundingClientRect().left + grid.clientWidth / 2;
      var index = 0, distance = Infinity;
      Array.prototype.forEach.call(grid.children, function (item, i) {
        var rect = item.getBoundingClientRect();
        var delta = Math.abs(rect.left + rect.width / 2 - middle);
        if (delta < distance) { index = i; distance = delta; }
      });
      return index;
    }
    function interacted() { lastInteraction = Date.now(); }
    grid.addEventListener("pointerdown", interacted, { passive: true });
    grid.addEventListener("touchstart", interacted, { passive: true });
    grid.addEventListener("wheel", interacted, { passive: true });
    grid.addEventListener("scroll", function () {
      window.clearTimeout(settle);
      settle = window.setTimeout(function () {
        if (mobile.matches && nearest() === list.length) center(grid.children[0], false);
      }, 160);
    }, { passive: true });
    function updateMode() {
      copy.style.display = mobile.matches ? "" : "none";
      toggle.hidden = !mobile.matches || reduced.matches;
      toggle.style.display = toggle.hidden ? "none" : "";
      if (mobile.matches) center(grid.children[0], false);
    }
    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; }, { threshold: .35 });
      observer.observe(grid);
    } else visible = true;
    mobile.addEventListener("change", updateMode);
    reduced.addEventListener("change", updateMode);
    updateMode();
    window.setInterval(function () {
      if (!mobile.matches || reduced.matches || paused || !visible || document.hidden ||
          grid.contains(document.activeElement) || Date.now() - lastInteraction < 6000 ||
          document.querySelector(".pt-modal[open]")) return;
      var next = nearest() + 1;
      if (next <= list.length) center(grid.children[next], true);
    }, 4200);
  }
  fetch("/api/public-stats?view=partners").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
    box.replaceChildren();
    SECTIONS.forEach(function (s, i) {
      var list = d.partners.filter(function (p) { return p.type === s[0]; });
      var sec = el("section"), grid = el("div", "pt-grid");
      var intro = el("div", "pt-section-intro");
      intro.appendChild(el("p", "pt-section-kicker", "/ " + INTRO[i][0]));
      intro.appendChild(el("h2", "", s[1]));
      intro.appendChild(el("p", "pt-section-description", INTRO[i][1]));
      sec.appendChild(intro);
      list.forEach(function (p) { grid.appendChild(card(p, s[2])); });
      sec.appendChild(list.length ? grid : el("p", "pt-empty", "Bientôt."));
      box.appendChild(sec);
      if (list.length) carousel(grid, sec, list, s[2]);
    });
  }).catch(function () { box.replaceChildren(el("p", "pt-empty", "La liste est momentanément indisponible.")); });
})();
