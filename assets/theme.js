(function () {
  "use strict";
  var KEY = "ozone-theme", root = document.documentElement;

  function saved() { try { if (localStorage.getItem(KEY + "-mode") === "system") return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; var t = localStorage.getItem(KEY); return t === "dark" || t === "blue" ? t : "light"; } catch (e) { return "light"; } }
  function current() { if (root.getAttribute("data-color") === "blue") return "blue"; return root.getAttribute("data-theme") === "dark" ? "dark" : "light"; }
  var NEXT = { light: "dark", dark: "blue", blue: "light" };
  function paint(b) {
    var next = NEXT[current()];
    var label = { light: "Passer en mode clair", dark: "Passer en mode sombre", blue: "Passer en mode bleu" }[next];
    var path = {
      light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      dark: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
      blue: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11Z"/>'
    }[next];
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
    b.setAttribute("title", label); b.setAttribute("aria-label", label);
  }
  function apply(t, persist) {
    if (t === "light") root.removeAttribute("data-theme"); else root.setAttribute("data-theme", "dark");
    if (t === "blue") root.setAttribute("data-color", "blue"); else root.removeAttribute("data-color");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", { light: "#ffffff", dark: "#0a0a0a", blue: "#070d1c" }[t]);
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
