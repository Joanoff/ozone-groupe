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
  function parseSender(from) {
    var match = /^\s*"?(.*?)"?\s*<([^>]+)>/.exec(from || "");
    var address = match ? match[2] : (from || "");
    return { name: (match && match[1]) || address || "Expéditeur inconnu", address: address };
  }
  function shortDate(value) {
    var date = new Date(value);
    if (!value || isNaN(date.getTime())) return "";
    return date.toDateString() === new Date().toDateString()
      ? date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
      : date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  }
  function clean(body) {
    return (body || "").replace(/\[image:[^\]]*\]/g, "").replace(/\n{3,}/g, "\n\n").trim();
  }
  // L'initiale reste affichée tant qu'aucune image n'a pu être chargée.
  function avatar(name, urls) {
    var node = el("span", "sm-avatar", Array.from(name)[0].toUpperCase());
    node.setAttribute("aria-hidden", "true");
    var queue = (urls || []).slice();
    (function next() {
      if (!queue.length) return;
      var img = new Image();
      img.alt = "";
      img.referrerPolicy = "no-referrer";
      img.onload = function () { node.replaceChildren(img); };
      img.onerror = next;
      img.src = queue.shift();
    })();
    return node;
  }
  function bubble(reply) {
    var item = el("div", "sm-sent");
    var lines = el("div");
    lines.append(el("strong", "", "Ozone Groupe"), el("small", "", dateLabel(reply.date)),
      el("p", "", reply.text));
    if (reply.files && reply.files.length) lines.append(el("p", "sm-note", "Pièces jointes : " + reply.files.join(", ")));
    item.append(avatar("Ozone Groupe", ["/assets/favicon.png"]), lines);
    return item;
  }
  // Le mail reste dans un cadre isolé : aucun script, aucun formulaire.
  // Ne jamais ajouter allow-scripts au sandbox.
  function mailView(message) {
    if (!message.html) return el("div", "sm-body", clean(message.body) || "Aucun contenu disponible.");
    var wrap = el("div", "sm-mail");
    var frame = el("iframe", "sm-frame");
    frame.title = "Contenu du mail";
    frame.setAttribute("sandbox", "allow-same-origin allow-popups allow-popups-to-escape-sandbox");
    function show() {
      frame.srcdoc = '<!doctype html><meta charset="utf-8">' +
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data: https:">' +
        '<meta name="referrer" content="no-referrer"><base target="_blank">' +
        '<style>html,body{height:auto!important}body{margin:0;padding:16px;font-family:sans-serif;color:#1f1f1f;overflow-wrap:anywhere}img{max-width:100%}</style>' +
        message.html;
    }
    function fit() {
      var doc = frame.contentDocument;
      if (doc && doc.body && frame.offsetWidth) frame.style.height = doc.documentElement.offsetHeight + 24 + "px";
    }
    frame.addEventListener("load", fit);
    if (window.ResizeObserver) {
      var width = 0;
      new ResizeObserver(function () {
        if (frame.offsetWidth !== width) { width = frame.offsetWidth; fit(); }
      }).observe(frame);
    }
    show();
    wrap.append(frame);
    return wrap;
  }
  var ICONS = {
    clip: '<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
    back: '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/>'
  };
  // Sans texte visible : le nom reste disponible au survol et pour les lecteurs d'écran.
  function iconButton(icon, label, cls) {
    var button = el("button", cls);
    button.type = "button";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[icon] + "</svg>";
    return button;
  }
  function mount(root) {
    var canEdit = false;
    var card = el("section", "dash-card staff-mails");
    var refresh = iconButton("refresh", "Actualiser", "sm-icon sm-refresh");
    var status = el("p");
    status.setAttribute("role", "status");
    var box = el("div", "sm-box");
    var list = el("div", "sm-list");
    var detail = el("div", "sm-detail");
    var head = el("div", "staff-mails-head");
    var titles = el("div");
    titles.append(el("h2", "", "Boîte de réception"), status);
    head.append(titles, refresh);
    box.append(list, detail);
    box.hidden = true;
    card.append(head, box);
    root.replaceChildren(card);
    function showMessage(message, row, open) {
      list.querySelectorAll(".sm-row").forEach(function (r) { r.setAttribute("aria-current", String(r === row)); });
      var sender = parseSender(message.from);
      var back = iconButton("back", "Retour à la liste", "sm-icon sm-back");
      back.addEventListener("click", function () { box.classList.remove("open"); });
      var who = el("div", "sm-sender");
      var lines = el("div");
      lines.append(el("strong", "", sender.name), el("small", "", sender.address + " · " + dateLabel(message.date)));
      who.append(avatar(sender.name, message.avatars), lines);
      var thread = el("div", "sm-thread");
      (message.replies || []).forEach(function (r) { thread.append(bubble(r)); });
      var noReply = /no[-_.]?reply|ne[-_.]?pas[-_.]?repondre/i.test(sender.address);
      detail.replaceChildren(back,
        el("h3", "", message.subject || "Sans objet"), who, canEdit ? deleteButton(message) : "",
        mailView(message), thread,
        !canEdit ? el("p", "sm-note", "Lecture seule : tu ne peux pas répondre ni supprimer.")
          : noReply ? el("p", "sm-note", "Cette adresse n’accepte pas les réponses.") : replyBox(message, thread)
      );
      detail.scrollTop = 0;
      if (open) box.classList.add("open");
    }
    function replyBox(message, thread) {
      var box = el("div", "sm-reply");
      var input = el("textarea");
      input.rows = 6;
      input.maxLength = 10000;
      input.placeholder = "Votre réponse…";
      input.setAttribute("aria-label", "Votre réponse");
      var button = iconButton("send", "Envoyer la réponse", "sm-icon sm-send");
      var info = el("p", "sm-note");
      info.setAttribute("role", "status");
      var picker = el("input");
      picker.type = "file";
      picker.multiple = true;
      picker.hidden = true;
      var clip = iconButton("clip", "Joindre des fichiers", "sm-icon sm-clip");
      var chosen = el("div", "sm-files");
      var files = [];
      function listFiles() {
        chosen.replaceChildren();
        files.forEach(function (file, i) {
          var chip = el("button", "sm-file", file.name + " ×");
          chip.type = "button";
          chip.title = "Retirer ce fichier";
          chip.addEventListener("click", function () { files.splice(i, 1); listFiles(); });
          chosen.append(chip);
        });
      }
      clip.addEventListener("click", function () { picker.click(); });
      picker.addEventListener("change", function () {
        var next = files.concat(Array.from(picker.files));
        picker.value = "";
        var size = next.reduce(function (sum, file) { return sum + file.size; }, 0);
        if (next.length > 5 || size > 3 * 1024 * 1024) { info.textContent = "5 fichiers et 3 Mo au total maximum."; return; }
        info.textContent = "";
        files = next;
        listFiles();
      });
      function encode(file) {
        return new Promise(function (resolve, reject) {
          var reader = new FileReader();
          reader.onload = function () { resolve({ name: file.name, data: reader.result.split(",")[1] || "" }); };
          reader.onerror = function () { reject(new Error("Impossible de lire " + file.name + ".")); };
          reader.readAsDataURL(file);
        });
      }
      button.addEventListener("click", async function () {
        if (!input.value.trim()) { info.textContent = "Écrivez une réponse avant d’envoyer."; return; }
        button.disabled = true;
        clip.disabled = true;
        chosen.inert = true;
        info.textContent = "Envoi en cours…";
        try {
          var response = await fetch("/api/admin", {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "mail_reply", uid: message.uid, text: input.value,
              files: await Promise.all(files.map(encode)) })
          });
          var data = await response.json().catch(function () { return {}; });
          if (!response.ok) throw new Error(data.error || "L’envoi a échoué.");
          info.textContent = "Réponse envoyée à " + data.to + ".";
          var sent = { date: new Date().toISOString(), text: input.value.trim(),
            files: files.map(function (file) { return file.name; }) };
          files = [];
          listFiles();
          message.replies = (message.replies || []).concat(sent);
          thread.append(bubble(sent));
          input.value = "";
        } catch (error) {
          info.textContent = error.message;
        } finally {
          button.disabled = false;
          clip.disabled = false;
          chosen.inert = false;
        }
      });
      var actions = el("div", "sm-actions");
      actions.append(clip, button);
      box.append(input, chosen, picker, actions, info);
      return box;
    }
    function deleteButton(message) {
      var button = iconButton("trash", "Supprimer", "sm-icon sm-delete");
      button.addEventListener("click", async function () {
        if (!window.confirm("Mettre ce mail à la corbeille ?")) return;
        button.disabled = true;
        status.textContent = "Suppression…";
        try {
          var response = await fetch("/api/admin", {
            method: "POST", credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "mail_delete", uid: message.uid })
          });
          var data = await response.json().catch(function () { return {}; });
          if (!response.ok) throw new Error(data.error || "La suppression a échoué.");
          await load();
        } catch (error) {
          button.disabled = false;
          status.textContent = error.message;
        }
      });
      return button;
    }
    function render(messages) {
      box.hidden = !messages.length;
      if (!messages.length) {
        status.textContent = "Aucun message pour le moment.";
        return;
      }
      status.textContent = messages.length + (messages.length > 1 ? " messages" : " message");
      messages.forEach(function (message, index) {
        var sender = parseSender(message.from);
        var row = el("button", "sm-row");
        row.type = "button";
        var text = el("span");
        var top = el("span", "sm-top");
        top.append(el("span", "", sender.name), el("time", "", shortDate(message.date)));
        text.append(top, el("strong", "", message.subject || "Sans objet"),
          el("span", "sm-snippet", clean(message.body).slice(0, 90).replace(/\s+/g, " ")));
        row.append(avatar(sender.name, message.avatars), text);
        row.addEventListener("click", function () { showMessage(message, row, true); });
        list.append(row);
        if (!index) showMessage(message, row, false);
      });
    }
    async function load() {
      refresh.disabled = true;
      status.textContent = "";
      list.replaceChildren(window.OzoneUI.skeleton());
      detail.replaceChildren();
      box.classList.remove("open");
      box.hidden = true;
      try {
        var response = await fetch("/api/mails", { credentials: "same-origin", cache: "no-store" });
        if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) {
          var failure = await response.json().catch(function () { return {}; });
          throw new Error(failure.error || "La source de messages ne répond pas.");
        }
        var data = await response.json();
        if (!Array.isArray(data.messages)) throw new Error("Format inattendu");
        canEdit = data.canEdit === true;
        render(data.messages);
      } catch (error) {
        list.replaceChildren();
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
