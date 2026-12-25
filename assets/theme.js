(function () {
  "use strict";
  var KEY = "ozone-theme", root = document.documentElement;

  // Deux thèmes : "light" (bleu) et "dark" (noir). Les deux partagent la base sombre data-theme="dark".
  function saved() { try { if (localStorage.getItem(KEY + "-mode") === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; return localStorage.getItem(KEY) === "dark" ? "dark" : "light"; } catch (e) { return "light"; } }
  function current() { return root.getAttribute("data-color") === "blue" ? "light" : "dark"; }
  var NEXT = { light: "dark", dark: "light" };
  function paint(b) {
    var next = NEXT[current()];
    var label = { light: "Passer en mode clair", dark: "Passer en mode sombre" }[next];
    var path = {
      light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      dark: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>'
    }[next];
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
    b.setAttribute("title", label); b.setAttribute("aria-label", label);
  }
  function apply(t, persist) {
    root.setAttribute("data-theme", "dark");
    if (t === "light") root.setAttribute("data-color", "blue"); else root.removeAttribute("data-color");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", { light: "#1e40af", dark: "#000000" }[t]);
    if (persist) { try { localStorage.setItem(KEY, t); localStorage.removeItem(KEY + "-mode"); } catch (e) {   } }
    [].forEach.call(document.querySelectorAll(".theme-btn:not(.notif-btn)"), paint);
  }
  window.OzoneTheme = { current: current, apply: apply, paint: paint, next: function () { return NEXT[current()]; } };

  apply(saved(), false);

  document.addEventListener("DOMContentLoaded", function () {
    function make() {
      var b = document.createElement("button");
      b.type = "button"; b.className = "theme-btn";
      b.addEventListener("click", function () { apply(NEXT[current()], true); });
      paint(b);
      return b;
    }
    var cta = document.querySelector(".nav-cta"), toggle = document.getElementById("navToggle");
    if (cta) cta.insertBefore(make(), toggle || null);
    window.addEventListener("storage", function (e) { if (e.key === KEY) apply(saved(), false); });
  });
})();
