/* Animations de l’accueil : écran d’entrée, texte qui s’allume, cartes et final au défilement. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // 1. Écran d’entrée avec le logo, une fois par visite.
  var seen;
  try { seen = sessionStorage.getItem("oz-intro"); sessionStorage.setItem("oz-intro", "1"); } catch (e) {}
  if (!seen) {
    var load = document.createElement("div");
    load.className = "an-load";
    load.setAttribute("aria-hidden", "true");
    load.innerHTML = '<img src="/assets/logo.svg" alt="">';
    document.body.appendChild(load);
    setTimeout(function () { load.classList.add("is-done"); }, 1100);
    setTimeout(function () { load.remove(); }, 1900);
  }

  // 2. Les paragraphes d’introduction des sections s’allument mot par mot.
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

  // Avancement de 0 à 1 pendant que l’élément monte dans l’écran.
  function progress(el) {
    var h = window.innerHeight;
    return Math.max(0, Math.min(1, (h - el.getBoundingClientRect().top) / (h * 0.55)));
  }

  var line = document.querySelector(".an-line"), path = line && line.querySelector("path");

  // Ruban courbé qui défile en boucle.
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
    // 3. Les cartes glissent depuis la droite, l’une après l’autre.
    // « translate » et « scale » ne gênent pas les animations « reveal » existantes.
    cards.forEach(function (c, i) {
      c.style.translate = (1 - progress(c.parentNode)) * (80 + i * 90) + "px 0";
    });
    // 4. Le bloc final grandit.
    if (end) end.style.scale = 0.86 + 0.14 * progress(end);
  }
  function ask() { if (!waiting) { waiting = true; requestAnimationFrame(draw); } }
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  draw();
})();
