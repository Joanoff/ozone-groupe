(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var seen;
  try { seen = sessionStorage.getItem("oz-intro"); sessionStorage.setItem("oz-intro", "1"); } catch (e) {}
  if (!seen) {
    var load = document.createElement("div");
    load.className = "an-load";
    load.setAttribute("aria-hidden", "true");
    load.innerHTML = '<span class="liquid liquid-auto"><i></i></span>';
    document.body.appendChild(load);
    setTimeout(function () { load.classList.add("is-done"); }, 1100);
    setTimeout(function () { load.remove(); }, 1900);
  }

  var texts = [].map.call(document.querySelectorAll("main .section-head p, .an-about p"), function (p) {
    var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.textContent.split(/([ \t\n]+)/).forEach(function (part) {
        if (!part.trim()) return frag.appendChild(document.createTextNode(part));
        var span = document.createElement("span");
        span.className = "an-word";
        span.textContent = part;
        frag.appendChild(span);
      });
      node.replaceWith(frag);
    });
    return p;
  });

  var cards = document.querySelectorAll(".wf-pillar");
  var end = document.querySelector(".wf-cta");

  function progress(el) {
    var h = window.innerHeight;
    return Math.max(0, Math.min(1, (h - el.getBoundingClientRect().top) / (h * 0.55)));
  }

  var line = document.querySelector(".an-line"), path = line && line.querySelector("path");

  var ribbon = document.querySelector(".an-ribbon textPath"), offset = 0;
  if (ribbon) (function run() {
    var unit = ribbon.getComputedTextLength() / 6;
    if (unit) {
      offset = (offset + 0.8) % unit;
      ribbon.setAttribute("startOffset", -offset);
    }
    requestAnimationFrame(run);
  })();

  var waiting = false;
  function draw() {
    waiting = false;
    texts.forEach(function (p) {
      var words = p.querySelectorAll(".an-word"), lit = progress(p) * words.length;
      words.forEach(function (w, i) { w.style.opacity = i < lit ? 1 : 0.18; });
    });
    if (path) {
      var box = line.getBoundingClientRect();
      var p = Math.max(0, Math.min(1, (window.innerHeight * 0.8 - box.top) / box.height));
      line.style.clipPath = "inset(-20px -20px " + (1 - p) * 100 + "% -20px)";
    }
    cards.forEach(function (c, i) {
      c.style.translate = (1 - progress(c.parentNode)) * (80 + i * 90) + "px 0";
    });
    if (end) end.style.scale = 0.86 + 0.14 * progress(end);
  }
  function ask() { if (!waiting) { waiting = true; requestAnimationFrame(draw); } }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  draw();
})();

/* "Spotlight hover" : un halo suit la souris sur les cartes de l'accueil. */
(function () {
  "use strict";
  var CARDS = ".an-hero .wf-table tbody tr, .home-steps li, .kpi";
  document.addEventListener("pointermove", function (e) {
    var card = e.target.closest && e.target.closest(CARDS);
    if (!card) return;
    var r = card.getBoundingClientRect();
    card.style.setProperty("--mx", (e.clientX - r.left) + "px");
    card.style.setProperty("--my", (e.clientY - r.top) + "px");
  }, { passive: true });
})();
