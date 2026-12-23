/* Page /partenaires : lit la liste publique et l'affiche (sans innerHTML). */
(function () {
  "use strict";
  var box = document.getElementById("partners");
  var SECTIONS = [["collaborateur", "Collaborateurs", "Visiter"], ["partenaire", "Partenaires", "Visiter"], ["bot", "Bots Collaborateurs", "Ajouter le bot"]];
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function https(u) { return typeof u === "string" && u.indexOf("https://") === 0 ? u : null; }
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
    if (https(p.url)) { var a = el("a", "btn btn-ghost btn-sm", cta); a.href = p.url; a.target = "_blank"; a.rel = "noopener"; c.appendChild(a); }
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
