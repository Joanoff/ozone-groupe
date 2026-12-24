(function () {
  "use strict";
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function mount(root) {
    var card = el("section", "dash-card staff-mails");
    card.append(el("h2", "", "Mails"), el("p", "hint", "Boîte de réception · ozone-groupe@outlook.fr"));
    var status = el("p", "staff-empty", "La messagerie n’est pas connectée. Aucun message n’est disponible dans ce panel pour le moment.");
    status.setAttribute("role", "status");
    card.append(status);
    root.replaceChildren(card);
  }
  window.OzoneStaffMails = { mount: mount };
})();
