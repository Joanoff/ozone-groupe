(function () {
  "use strict";
  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function dateLabel(value) {
    var date = new Date(value);
    return value && !isNaN(date.getTime())
      ? date.toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
      : "Date inconnue";
  }
  function mount(root) {
    var card = el("section", "dash-card staff-mails");
    var refresh = el("button", "btn btn-ghost btn-sm", "Actualiser");
    refresh.type = "button";
    var status = el("p", "staff-empty");
    status.setAttribute("role", "status");
    var list = el("div", "staff-mails-list");
    var detail = el("div", "staff-mails-detail");
    var heading = el("div", "adm-support-heading");
    heading.append(el("h2", "", "Mails"), refresh);
    card.append(heading, el("p", "hint", "Boîte de réception"), status, list, detail);
    root.replaceChildren(card);
    function showMessage(message) {
      detail.replaceChildren(
        el("h3", "", message.subject || "Sans objet"),
        el("p", "hint", message.from || "Expéditeur inconnu"),
        el("p", "hint", dateLabel(message.date)),
        el("pre", "staff-mails-body", message.body || "Aucun contenu disponible.")
      );
    }
    function render(messages) {
      if (!messages.length) {
        status.textContent = "Aucun message dans la boîte de réception.";
        return;
      }
      status.textContent = messages.length + " message(s) affiché(s).";
      messages.forEach(function (message) {
        var row = el("button", "staff-mails-row");
        row.type = "button";
        row.append(el("strong", "", message.subject || "Sans objet"),
          el("span", "hint", (message.from || "Expéditeur inconnu") + " · " + dateLabel(message.date)));
        row.addEventListener("click", function () { showMessage(message); });
        list.append(row);
      });
    }
    async function load() {
      refresh.disabled = true;
      status.textContent = "Chargement des messages…";
      list.replaceChildren();
      detail.replaceChildren();
      try {
        var response = await fetch("/api/mails", { credentials: "same-origin", cache: "no-store" });
        if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) {
          var failure = await response.json().catch(function () { return {}; });
          throw new Error(failure.error || "La source de messages ne répond pas.");
        }
        var data = await response.json();
        if (!Array.isArray(data.messages)) throw new Error("Format inattendu");
        render(data.messages);
      } catch (error) {
        status.textContent = "Messagerie indisponible. " + error.message;
      } finally {
        refresh.disabled = false;
      }
    }
    refresh.addEventListener("click", load);
    load();
  }
  window.OzoneStaffMails = { mount: mount };
})();
