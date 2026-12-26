// Éditeur du module Container (dashboard). Les règles de validation font foi côté serveur
// (api/_lib/containers.js) ; ici on guide la saisie, on prévisualise et on gère l'historique.
(function () {
  "use strict";

  var LABELS = { text: "Texte", separator: "Séparateur", images: "Images", buttons: "Boutons lien" };
  var drafts = {}, selected = {};

  var clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  function newId() {
    var a = new Uint8Array(4);
    window.crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return (x + 256).toString(16).slice(1); }).join("");
  }
  function newBlock(type) {
    if (type === "text") return { id: newId(), type: type, content: "", thumbnail: "" };
    if (type === "separator") return { id: newId(), type: type, divider: true, large: false };
    if (type === "images") return { id: newId(), type: type, items: [{ url: "", alt: "" }] };
    return { id: newId(), type: type, buttons: [{ label: "", url: "", emoji: "" }] };
  }
  function counts(design) {
    var c = { elements: 0, components: 0, chars: 0 };
    design.containers.forEach(function (box) {
      c.elements++; c.components++;
      box.blocks.forEach(function (b) {
        c.elements++;
        c.components += b.type === "text" ? (b.thumbnail ? 3 : 1) : b.type === "buttons" ? 1 + b.buttons.length : 1;
        if (b.type === "text") c.chars += b.content.length;
      });
    });
    return c;
  }

  function create(core) {
    var h = core.h, toast = core.toast, fail = core.fail, busy = core.busy, md = core.md, P = core.P;
    var gid = P.gid, limits = null, projects = [], project = null, draft = null, drag = null;
    var root = h("div", { class: "ct", "data-testid": "container-editor" }, h("div", { class: "dash-card" }, h("p", { class: "hint", text: "Chargement des containers…" })));
    var previewBox, meter, undoBtn, redoBtn, saveBtn;

    function call(body) {
      body.scope = "container"; body.guild = gid;
      return core.api("/api/settings", body);
    }
    var snapshot = function () { return JSON.stringify({ name: draft.name, design: draft.design }); };
    var dirty = function () { return !!draft && snapshot() !== draft.saved; };

    P.reg({ reload: false, dirty: dirty, save: save });
    var discard = P.bar.querySelector(".btn-ghost");
    if (discard) discard.textContent = "Abandonner";

    function save() {
      var sent = snapshot(), data = JSON.parse(sent), target = draft, p = project;
      return call({ action: "save", id: p.id, rev: target.rev, name: data.name, design: data.design }).then(function (r) {
        target.saved = sent; target.rev = r.rev;
        p.rev = r.rev; p.name = data.name; p.design = data.design;
        sync();
      });
    }

    // ---- Historique ---------------------------------------------------------
    // Les frappes rapprochées dans un même champ comptent pour une seule étape.
    function record(key) {
      var now = Date.now();
      if (key && key === draft.lastKey && now - draft.lastAt < 1000) { draft.lastAt = now; return; }
      draft.past.push(snapshot());
      if (draft.past.length > 100) draft.past.shift();
      draft.future = [];
      draft.lastKey = key || null; draft.lastAt = now;
    }
    function travel(from, to) {
      if (!draft || !from.length) return;
      to.push(snapshot());
      var s = JSON.parse(from.pop());
      draft.name = s.name; draft.design = s.design; draft.lastKey = null;
      render();
    }
    function undo() { if (draft) travel(draft.past, draft.future); }
    function redo() { if (draft) travel(draft.future, draft.past); }

    function onKey(e) {
      if (!root.isConnected) return document.removeEventListener("keydown", onKey);
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "z") return;
      // Les champs hors de l'éditeur (recherche du menu…) gardent leur annulation habituelle.
      var t = e.target;
      if (t && t !== document.body && !root.contains(t) && /^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
      e.preventDefault();
      if (e.shiftKey) redo(); else undo();
    }
    document.addEventListener("keydown", onKey);

    // Modification de structure : historique + nouveau rendu complet.
    function change(fn) {
      var before = clone(draft.design);
      fn(draft.design);
      var c = counts(draft.design);
      var over = c.elements > limits.elements ? limits.elements + " éléments au maximum."
        : c.components > limits.components ? "Discord limite un message à " + limits.components + " composants." : null;
      var after = draft.design;
      draft.design = before;
      if (over) return toast(over, true);
      record();
      draft.design = after;
      render();
    }
    // Saisie dans un champ : pas de nouveau rendu du formulaire, pour ne pas perdre le curseur.
    function typed(key, fn) {
      record(key);
      fn();
      sync();
    }
    function sync() {
      var c = counts(draft.design);
      meter.textContent = c.components + "/" + limits.components + " composants · " + c.chars + "/" + limits.text + " caractères";
      meter.classList.toggle("over", c.chars > limits.text || c.components > limits.components);
      undoBtn.disabled = !draft.past.length;
      redoBtn.disabled = !draft.future.length;
      saveBtn.disabled = !dirty();
      preview();
      P.touch();
    }

    // ---- Champs -------------------------------------------------------------
    function btn(label, onclick, cls, title) {
      return h("button", { class: "btn btn-sm " + (cls || "btn-ghost"), type: "button", title: title, "aria-label": title || label, onclick: onclick }, label);
    }
    function field(label, value, key, set, o) {
      o = o || {};
      var el = h(o.area ? "textarea" : "input", { class: o.area ? "dc-area" : "dc-text", placeholder: o.placeholder || "", maxlength: o.max || 512, "aria-label": label, "data-key": key });
      if (o.area) el.rows = 4; else el.type = "text";
      el.value = value;
      function check() { if (o.url) el.setAttribute("aria-invalid", String(!!el.value.trim() && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(el.value.trim()))); }
      el.addEventListener("input", function () { typed(key, function () { set(el.value); }); check(); });
      check();
      return h("label", { class: "ct-field" }, h("span", { text: label }), el);
    }
    function checkbox(label, on, set) {
      var el = h("input", { type: "checkbox" });
      el.checked = on;
      el.addEventListener("change", function () { change(function () { set(el.checked); }); });
      return h("label", { class: "ct-check" }, el, h("span", { text: label }));
    }

    // ---- Réorganisation -----------------------------------------------------
    function moveBlock(bi, i, step) {
      change(function (d) {
        var blocks = d.containers[bi].blocks, j = i + step, other = d.containers[bi + step];
        if (j >= 0 && j < blocks.length) blocks.splice(j, 0, blocks.splice(i, 1)[0]);
        else if (other) {
          var block = blocks.splice(i, 1)[0];
          if (step < 0) other.blocks.push(block); else other.blocks.unshift(block);
        }
      });
    }
    function moveBox(i, step) {
      if (i + step < 0 || i + step >= draft.design.containers.length) return;
      change(function (d) { d.containers.splice(i + step, 0, d.containers.splice(i, 1)[0]); });
    }
    function dropBlock(toBox, beforeId) {
      var moving = drag;
      drag = null;
      if (!moving || moving === beforeId) return;
      change(function (d) {
        var block = null;
        d.containers.forEach(function (box) {
          box.blocks.forEach(function (b, i) { if (b.id === moving) block = box.blocks.splice(i, 1)[0]; });
        });
        if (!block) return;
        var blocks = d.containers[toBox].blocks, at = blocks.length;
        blocks.forEach(function (b, i) { if (b.id === beforeId) at = i; });
        blocks.splice(at, 0, block);
      });
    }
    function copyOf(item) {
      var c = clone(item);
      c.id = newId();
      (c.blocks || []).forEach(function (b) { b.id = newId(); });
      return c;
    }

    function blockCard(b, bi, i) {
      var box = draft.design.containers[bi], key = b.id + ":";
      var handle = h("span", { class: "ct-handle", title: "Glisser pour déplacer", "aria-hidden": "true" }, "⠿");
      var card = h("div", { class: "ct-block", "data-block": b.id, "data-type": b.type });
      card.appendChild(h("div", { class: "ct-head" }, handle, h("strong", { text: LABELS[b.type] }), h("div", { class: "ct-tools" },
        btn("↑", function () { moveBlock(bi, i, -1); }, "", "Monter le bloc"),
        btn("↓", function () { moveBlock(bi, i, 1); }, "", "Descendre le bloc"),
        btn("⧉", function () { change(function (d) { d.containers[bi].blocks.splice(i + 1, 0, copyOf(b)); }); }, "", "Dupliquer le bloc"),
        btn("×", function () { change(function (d) { d.containers[bi].blocks.splice(i, 1); }); }, "", "Supprimer le bloc"))));

      // Glisser-déposer : activé seulement depuis la poignée, pour laisser sélectionner le texte.
      handle.addEventListener("pointerdown", function () { card.draggable = true; });
      handle.addEventListener("pointerup", function () { card.draggable = false; });
      card.addEventListener("dragstart", function (e) { drag = b.id; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", b.id); card.classList.add("dragging"); });
      card.addEventListener("dragend", function () { drag = null; card.draggable = false; card.classList.remove("dragging"); });
      card.addEventListener("dragover", function (e) { if (drag) { e.preventDefault(); e.stopPropagation(); card.classList.add("over"); } });
      card.addEventListener("dragleave", function () { card.classList.remove("over"); });
      card.addEventListener("drop", function (e) {
        if (!drag) return;
        e.preventDefault(); e.stopPropagation();
        var r = card.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
        var next = box.blocks[i + 1];
        dropBlock(bi, after ? (next ? next.id : null) : b.id);
      });

      if (b.type === "text") {
        card.appendChild(field("Texte (Markdown)", b.content, key + "content", function (v) { b.content = v; }, { area: true, max: limits.text }));
        card.appendChild(field("Miniature personnalisée (lien d'image, facultatif)", b.thumbnail, key + "thumb", function (v) { b.thumbnail = v; }, { url: true, placeholder: "https://…" }));
      } else if (b.type === "separator") {
        card.appendChild(h("div", { class: "ct-row" },
          checkbox("Ligne visible", b.divider, function (v) { b.divider = v; }),
          checkbox("Grand espacement", b.large, function (v) { b.large = v; })));
      } else {
        var images = b.type === "images", items = images ? b.items : b.buttons, max = images ? limits.images : limits.buttons;
        items.forEach(function (it, n) {
          var k = key + n + ":";
          var row = h("div", { class: "ct-item" });
          if (images) {
            row.append(field("Lien de l'image " + (n + 1), it.url, k + "url", function (v) { it.url = v; }, { url: true, placeholder: "https://…" }),
              field("Description " + (n + 1), it.alt, k + "alt", function (v) { it.alt = v; }, { max: limits.alt }));
          } else {
            row.append(field("Libellé " + (n + 1), it.label, k + "label", function (v) { it.label = v; }, { max: limits.buttonLabel }),
              field("Lien " + (n + 1), it.url, k + "url", function (v) { it.url = v; }, { url: true, placeholder: "https://…" }),
              field("Emoji " + (n + 1), it.emoji, k + "emoji", function (v) { it.emoji = v.trim(); }, { max: 60 }));
          }
          row.appendChild(btn("×", function () { change(function () { items.splice(n, 1); }); }, "", (images ? "Retirer l'image " : "Retirer le bouton ") + (n + 1)));
          card.appendChild(row);
        });
        if (items.length < max) {
          card.appendChild(btn(images ? "+ Image" : "+ Bouton", function () {
            change(function () { items.push(images ? { url: "", alt: "" } : { label: "", url: "", emoji: "" }); });
          }));
        }
      }
      return card;
    }

    function boxCard(box, i) {
      var card = h("div", { class: "dash-card ct-box", "data-box": box.id });
      card.appendChild(h("div", { class: "ct-head" }, h("h2", { text: "Container " + (i + 1) }), h("div", { class: "ct-tools" },
        btn("↑", function () { moveBox(i, -1); }, "", "Monter le container"),
        btn("↓", function () { moveBox(i, 1); }, "", "Descendre le container"),
        btn("⧉", function () { change(function (d) { d.containers.splice(i + 1, 0, copyOf(box)); }); }, "", "Dupliquer le container"),
        btn("×", function () { change(function (d) { d.containers.splice(i, 1); }); }, "", "Supprimer le container"))));

      var color = h("input", { type: "color", "aria-label": "Couleur de la bordure" });
      color.value = box.color || "#5865f2";
      color.addEventListener("input", function () { typed(box.id + ":color", function () { box.color = color.value.toLowerCase(); }); });
      card.appendChild(h("div", { class: "ct-row" },
        h("label", { class: "ct-check" }, color, h("span", { text: "Bordure" })),
        btn("Sans couleur", function () { change(function () { box.color = ""; }); }),
        checkbox("Masqué (spoiler)", box.spoiler, function (v) { box.spoiler = v; })));

      var zone = h("div", { class: "ct-blocks" });
      box.blocks.forEach(function (b, j) { zone.appendChild(blockCard(b, i, j)); });
      if (!box.blocks.length) zone.appendChild(h("p", { class: "dash-empty", text: "Container vide : ajoutez un élément ci-dessous." }));
      card.addEventListener("dragover", function (e) { if (drag) e.preventDefault(); });
      card.addEventListener("drop", function (e) { if (drag) { e.preventDefault(); dropBlock(i, null); } });
      card.appendChild(zone);
      var add = h("div", { class: "ct-row" });
      [["text", "+ Texte"], ["buttons", "+ Bouton lien"], ["images", "+ Images"], ["separator", "+ Séparateur"]].forEach(function (t) {
        add.appendChild(btn(t[1], function () { change(function (d) { d.containers[i].blocks.push(newBlock(t[0])); }); }));
      });
      card.appendChild(add);
      return card;
    }

    // ---- Aperçu -------------------------------------------------------------
    var httpUrl = function (v) { return /^https?:\/\/[^\s]+\.[^\s]+$/i.test((v || "").trim()); };
    function image(src, alt) { return h("img", { src: src.trim(), alt: alt || "", loading: "lazy", referrerpolicy: "no-referrer" }); }
    function preview() {
      var out = [];
      draft.design.containers.forEach(function (box) {
        var parts = [];
        box.blocks.forEach(function (b) {
          if (b.type === "text" && b.content.trim()) {
            var text = h("div", { class: "dmd" });
            text.innerHTML = md(b.content); // md() échappe tout le HTML saisi
            parts.push(httpUrl(b.thumbnail) ? h("div", { class: "ct-section" }, text, h("div", { class: "ct-thumb" }, image(b.thumbnail))) : text);
          } else if (b.type === "separator") {
            parts.push(h("div", { class: "ct-sep" + (b.divider ? " line" : "") + (b.large ? " large" : "") }));
          } else if (b.type === "images") {
            var imgs = b.items.filter(function (x) { return httpUrl(x.url); });
            if (imgs.length) {
              var grid = h("div", {});
              imgs.forEach(function (x) { grid.appendChild(image(x.url, x.alt)); });
              parts.push(h("div", { class: "ct-gallery n" + Math.min(imgs.length, 3) }, grid));
            }
          } else if (b.type === "buttons") {
            var links = b.buttons.filter(function (x) { return httpUrl(x.url) && (x.label.trim() || x.emoji); });
            if (links.length) {
              var row = h("div", { class: "ct-links" });
              links.forEach(function (x) {
                var custom = /^<a?:(\w+):\d+>$/.exec(x.emoji);
                var label = [custom ? ":" + custom[1] + ":" : x.emoji, x.label].filter(Boolean).join(" ");
                row.appendChild(h("a", { href: x.url.trim(), target: "_blank", rel: "noopener noreferrer", text: label + " ↗" }));
              });
              parts.push(row);
            }
          }
        });
        if (!parts.length) return;
        var el = h("div", { class: "ct-msg" + (box.spoiler ? " spoiler" : "") });
        if (box.spoiler) el.addEventListener("click", function () { el.classList.remove("spoiler"); });
        if (box.color) el.style.borderLeft = "4px solid " + box.color;
        parts.forEach(function (p) { el.appendChild(p); });
        out.push(el);
      });
      if (!out.length) out.push(h("p", { class: "dash-empty", text: "Rien à prévisualiser pour le moment." }));
      previewBox.replaceChildren.apply(previewBox, out);
    }

    // ---- Projets ------------------------------------------------------------
    function leaveOk() { return !dirty() || window.confirm("Des modifications ne sont pas enregistrées. Les abandonner ?"); }
    function action(button, body, message, pick) {
      busy(button, function () { return call(body); }).then(function (r) {
        toast(message);
        delete drafts[gid + ":" + body.id];
        if (pick) selected[gid] = pick(r);
        load();
      }, fail);
    }
    function projectBar() {
      var card = h("div", { class: "dash-card" }, h("h2", { text: "Projets" }));
      var newName = h("input", { type: "text", class: "dc-text", placeholder: "Nom du nouveau projet", maxlength: limits.name, "aria-label": "Nom du nouveau projet" });
      var createBtn = btn("Créer", function () {
        if (!leaveOk()) return;
        action(createBtn, { action: "create", name: newName.value }, "Projet créé", function (r) { return r.id; });
      }, "btn-primary");
      if (projects.length) {
        var sel = h("select", { "aria-label": "Projet" });
        projects.forEach(function (p) { sel.appendChild(h("option", { value: p.id, text: p.name })); });
        sel.value = project.id;
        sel.addEventListener("change", function () {
          if (!leaveOk()) { sel.value = project.id; return; }
          delete drafts[gid + ":" + project.id];
          selected[gid] = sel.value;
          open();
        });
        var dupBtn = btn("Dupliquer", function () {
          if (dirty()) return toast("Enregistre d'abord tes modifications.", true);
          action(dupBtn, { action: "duplicate", id: project.id }, "Projet dupliqué", function (r) { return r.id; });
        });
        var delBtn = btn("Supprimer", function () {
          if (!window.confirm("Supprimer « " + project.name + " » ? Le message déjà publié reste sur Discord.")) return;
          action(delBtn, { action: "delete", id: project.id }, "Projet supprimé", function () { return null; });
        }, "btn-danger");
        card.appendChild(h("div", { class: "ct-row" }, sel, dupBtn, delBtn));
      } else card.appendChild(h("p", { class: "dash-empty", text: "Aucun projet : créez le premier." }));
      if (projects.length < limits.projects) card.appendChild(h("div", { class: "ct-row" }, newName, createBtn));
      return card;
    }

    function publishCard() {
      var card = h("div", { class: "dash-card" }, h("h2", { text: "Publier" }), h("p", { class: "hint", text: "Publier à nouveau dans le même salon met à jour le message existant." }));
      var channels = P.d.catalog ? P.d.catalog.channels.filter(function (c) { return c.type === 0 || c.type === 5; }) : [];
      var sel = h("select", { "aria-label": "Salon de publication" }, h("option", { value: "", text: "— Choisir un salon —" }));
      channels.forEach(function (c) { sel.appendChild(h("option", { value: c.id, text: "#" + c.name })); });
      sel.value = project.channelId || "";
      var send = btn("Publier sur Discord", function () {
        if (!sel.value) return toast("Choisis un salon", true);
        var p = project, target = draft, channel = sel.value;
        busy(send, function () {
          return (dirty() ? save() : Promise.resolve()).then(function () { return call({ action: "publish", id: p.id, rev: target.rev, channel: channel }); });
        }).then(function (r) {
          p.channelId = r.channelId;
          toast(r.updated ? "Message mis à jour" : "Message publié");
          sync();
        }, function (e) { fail(e); sync(); });
      }, "btn-primary");
      card.appendChild(h("div", { class: "ct-row" }, sel, send));
      return card;
    }

    function render() {
      var y = window.scrollY;
      meter = h("span", { class: "ct-meter" });
      undoBtn = btn("↶ Annuler", undo, "", "Annuler (Ctrl+Z)");
      redoBtn = btn("↷ Rétablir", redo, "", "Rétablir (Ctrl+Maj+Z)");
      saveBtn = btn("Enregistrer", function () {
        busy(saveBtn, save).then(function () { toast("Enregistré"); sync(); }, function (e) { fail(e); sync(); });
      }, "btn-primary");
      previewBox = h("div", { class: "ct-preview", "aria-live": "off" });
      var toolbar = h("div", { class: "dash-card ct-toolbar" },
        field("Nom du projet", draft.name, "name", function (v) { draft.name = v; }, { max: limits.name }),
        h("div", { class: "ct-row" }, undoBtn, redoBtn, saveBtn, meter));
      var editor = h("div", { class: "ct-editor" }, toolbar);
      draft.design.containers.forEach(function (box, i) { editor.appendChild(boxCard(box, i)); });
      editor.appendChild(btn("+ Ajouter un container", function () {
        change(function (d) { d.containers.push({ id: newId(), color: "", spoiler: false, blocks: [] }); });
      }, "btn-ghost ct-newbox"));
      editor.appendChild(publishCard());
      var side = h("div", { class: "ct-side" }, h("div", { class: "dash-card" }, h("h2", { text: "Aperçu" }), previewBox));
      root.replaceChildren(projectBar(), h("div", { class: "ct-grid" }, editor, side));
      sync();
      window.scrollTo(window.scrollX, y);
    }

    function open() {
      project = projects.filter(function (p) { return p.id === selected[gid]; })[0] || projects[0] || null;
      if (!project) {
        draft = null;
        root.replaceChildren(projectBar());
        P.touch();
        return;
      }
      selected[gid] = project.id;
      var key = gid + ":" + project.id, server = JSON.stringify({ name: project.name, design: project.design }), old = drafts[key];
      // L'historique n'est conservé que si le projet n'a pas bougé depuis la dernière visite.
      draft = old && old.saved === server && JSON.stringify({ name: old.name, design: old.design }) === server
        ? old : { name: project.name, design: clone(project.design), saved: server, past: [], future: [] };
      draft.rev = project.rev;
      drafts[key] = draft;
      render();
    }

    function load() {
      return core.api("/api/settings?scope=container&id=" + gid).then(function (r) {
        limits = r.limits; projects = r.projects;
        open();
      }, function (e) {
        if (e.status === 401) return fail(e);
        root.replaceChildren(h("div", { class: "dash-card" }, h("h2", { text: "Container" }), h("p", { class: "hint", text: e.message })));
      });
    }

    load();
    return root;
  }

  window.OzoneContainer = { create: create };
})();
