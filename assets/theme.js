(function () {
  "use strict";
  // Le site n'a qu'un thème : sombre.
  document.documentElement.setAttribute("data-theme", "dark");
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute("content", "#000000");
  try { localStorage.removeItem("ozone-theme"); localStorage.removeItem("ozone-theme-mode"); } catch (e) {   }
})();
