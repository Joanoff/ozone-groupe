/* Pages Devcenter : Absences, Sauvegardes, Alerte bump, Casino. Utilisé par devcenter.js. */
window.OzoneDevcenterModules = function (ui) {
  "use strict";
  var h = ui.h, row = ui.ptRow, form = ui.form, card = ui.dcCard;

  function name(m) { return m.name || "Membre " + m.id; }
  function save(P, key) { return function (v) { return P.post({ module: key, values: v }); }; }
  function empty(text) { return h("p", { class: "dash-empty", text: text }); }
  function button(label, primary, onclick) { return h("button", { class: "btn btn-sm " + (primary ? "btn-primary" : "btn-ghost"), type: "button", onclick: onclick }, label); }
  function run(P, btn, body, done) {
    if (!P.needSaved()) return;
    ui.busy(btn, function () { return P.post(body); }).then(function () { ui.toast(done); P.reload(true); }, ui.fail);
  }
  function adminOnly(P) {
    return P.d.extra.admin ? null : ui.dcNote("Lecture seule : ce module est réservé aux administrateurs du serveur.");
  }

  function absences(P) {
    var c = P.d.forms.absences, open = P.d.extra.absences.open;
    var settings = form(P, {
      title: "Réglages", hint: "Le bot prend en compte les changements en 30 secondes environ.", row: c, save: save(P, "absences"),
      fields: [
        { path: "enabled", type: "bool", label: "Module activé" },
        { path: "require_approval", type: "bool", label: "Validation par le staff", hint: "Chaque demande doit être acceptée. Demande un salon de validation." },
        { path: "reason_required", type: "bool", label: "Motif obligatoire" },
        { path: "show_reasons", type: "bool", label: "Motifs visibles sur le panneau public" },
        { path: "dm_notify", type: "bool", label: "Messages privés", hint: "Décision et fin d'absence envoyées au membre." },
        { path: "max_days", type: "number", label: "Durée maximale", hint: "0 = limite par défaut (365 jours).", min: 0, max: 365, unit: "jours" },
        { path: "timezone", type: "text", label: "Fuseau horaire", hint: "Exemple : Europe/Paris.", max: 60, required: true }]
    });
    var places = form(P, {
      title: "Salons et rôles", hint: "Le panneau public se publie depuis Discord (/config, Absences, Salons).", row: c, save: save(P, "absences"),
      fields: [
        { path: "board_channel_id", type: "channel", label: "Panneau public", hint: "Liste des absences et boutons pour les membres." },
        { path: "review_channel_id", type: "channel", label: "Salon de validation" },
        { path: "log_channel_id", type: "channel", label: "Salon des logs" },
        { path: "absent_role_id", type: "role", label: "Rôle absent", hint: "Sans permission de modération, sous le rôle du bot." },
        { path: "manager_role_ids", type: "roles", label: "Rôles validateurs", maxItems: 10 },
        { path: "allowed_role_ids", type: "roles", label: "Rôles autorisés à déclarer", hint: "Vide = tout le monde.", maxItems: 10 }]
    });
    var look = form(P, {
      title: "Apparence", hint: "Le panneau public est rafraîchi à la prochaine absence déclarée ou terminée.", row: c, save: save(P, "absences"),
      fields: [
        { path: "title", type: "text", label: "Titre", placeholder: "Absences", max: 100 },
        { path: "description", type: "area", label: "Description", max: 1000 },
        { path: "button_label", type: "text", label: "Texte du bouton", placeholder: "Déclarer une absence", max: 40 },
        { path: "color", type: "color", label: "Couleur du panneau" },
        { path: "nick_prefix", type: "text", label: "Préfixe de pseudo", hint: "Vide = aucun.", placeholder: "[ABS]", max: 10 }]
    });
    var follow = card("Suivi", "Absences en attente, en cours et à venir. La validation et la clôture se font sur Discord.");
    if (!open.length) follow.appendChild(empty("Aucune absence ouverte."));
    open.forEach(function (a) {
      follow.appendChild(row(name(a.member), ui.when(a.start) + " → " + ui.when(a.end) + (a.reason ? " · " + a.reason : ""),
        ui.dcChip(a.pending ? "cfg" : a.started ? "on" : "none", a.pending ? "En attente" : a.started ? "En cours" : "À venir")));
    });
    return [ui.head("dcabs", ui.chip(c)), settings, places, look, follow];
  }

  var KINDS = { manual: "Manuelle", auto: "Automatique", safety: "Avant restauration" };
  function backup(P) {
    var c = P.d.forms.backup, data = P.d.extra.backup, admin = P.d.extra.admin;
    var settings = form(P, {
      title: "Sauvegarde automatique", row: c, save: save(P, "backup"),
      hint: data.lastAutoAt ? "Dernière tentative automatique : " + ui.when(data.lastAutoAt) + "." : "Aucune sauvegarde automatique pour l'instant.",
      fields: [
        { path: "enabled", type: "bool", label: "Activée" },
        { path: "interval_hours", type: "select", label: "Fréquence", options: [["6", "Toutes les 6 h"], ["12", "Toutes les 12 h"], ["24", "Tous les jours"], ["72", "Tous les 3 jours"], ["168", "Toutes les semaines"]] },
        { path: "keep", type: "select", label: "Sauvegardes conservées", options: [["1", "1"], ["3", "3"], ["5", "5"], ["10", "10"]] },
        { type: "heading", label: "Contenu en plus des rôles et salons" },
        { path: "part_members", type: "bool", label: "Membres et leurs rôles" },
        { path: "part_bans", type: "bool", label: "Bannissements" },
        { path: "part_emojis", type: "bool", label: "Emojis" },
        { path: "part_configs", type: "bool", label: "Réglages des modules" }]
    });
    var list = card("Sauvegardes", "La création et la restauration se font sur Discord, avec la commande backup.");
    if (!data.list.length) list.appendChild(empty("Aucune sauvegarde pour ce serveur."));
    data.list.forEach(function (b) {
      var s = b.summary || {};
      var detail = [KINDS[b.kind] || b.kind, ui.when(b.at), ui.fr(s.roles) + " rôles", ui.fr(s.channels) + " salons", ui.fr(s.members) + " membres", ui.fr(Math.ceil(b.size / 1024)) + " Ko"].join(" · ");
      list.appendChild(row(b.name, detail, admin ? button("Supprimer", false, function () {
        if (P.needSaved()) ui.confirmAction(P, "Supprimer définitivement « " + b.name + " » ?", { action: "backup_delete", id: b.id }, "Sauvegarde supprimée");
      }) : h("span")));
    });
    return [ui.head("dcbak", ui.chip(c)), adminOnly(P), settings, list];
  }

  function bump(P) {
    var c = P.d.forms.bump, data = P.d.extra.bump;
    var settings = form(P, {
      title: "Réglages", hint: "Le bot prend en compte les changements en 30 secondes environ.", row: c, save: save(P, "bump"),
      fields: [
        { path: "enabled", type: "bool", label: "Module activé" },
        { path: "channel_id", type: "channel", label: "Salon du rappel", hint: "Aucun = salon du dernier bump." },
        { path: "role_id", type: "role", label: "Rôle à notifier" },
        { path: "thanks", type: "bool", label: "Message de remerciement" },
        { path: "ping_bumper", type: "bool", label: "Notifier le dernier bumpeur" },
        { path: "delete_previous", type: "bool", label: "Supprimer l'ancien rappel" }]
    });
    var messages = form(P, {
      title: "Messages", hint: "Variables : {membre} {serveur} {role} {plateforme} {commande} {delai} {prochain}. Vide = message par défaut.", row: c, save: save(P, "bump"),
      fields: [
        { path: "reminder_text", type: "area", label: "Rappel", max: 1000 },
        { path: "thanks_text", type: "area", label: "Remerciement", max: 1000 },
        { path: "color", type: "color", label: "Couleur" }]
    });

    var platforms = card("Plateformes", "8 au maximum. Chaque plateforme a son bot, sa commande, ses phrases de succès et son délai.");
    var preset = button("Ajouter DISBOARD", false, function () { run(P, preset, { action: "bump_add", preset: true }, "DISBOARD ajouté"); });
    var add = button("Ajouter une plateforme", true, function () { run(P, add, { action: "bump_add" }, "Plateforme ajoutée"); });
    platforms.appendChild(h("div", { class: "pt-ctrls dc-actions" }, add, preset));
    if (!data.platforms.length) platforms.appendChild(empty("Aucune plateforme."));

    var forms = data.platforms.map(function (p) {
      var remove = button("Supprimer la plateforme", false, function () {
        if (P.needSaved()) ui.confirmAction(P, "Supprimer « " + p.name + " » ?", { action: "bump_remove", id: p.id }, "Plateforme supprimée");
      });
      var ready = p.botId && p.keywords.length;
      return form(P, {
        title: p.name, row: p, reload: true,
        hint: p.nextAt ? "Prochain rappel : " + ui.when(p.nextAt) + "." : "En attente d'un bump.",
        save: function (v) { return P.post({ action: "bump_save", id: p.id, values: v }); },
        fields: [
          { type: "node", node: row("État", ready ? "Détection configurée." : "Renseigne le bot et au moins une phrase de succès.", ui.dcChip(!p.enabled ? "off" : ready ? "on" : "none", !p.enabled ? "Désactivée" : ready ? "Active" : "À compléter")) },
          { path: "enabled", type: "bool", label: "Activée" },
          { path: "name", type: "text", label: "Nom", max: 40, required: true },
          { path: "botId", type: "text", label: "Identifiant du bot", hint: "Le bot qui confirme le bump.", max: 20 },
          { path: "command", type: "text", label: "Commande", max: 60, required: true },
          { path: "delayMinutes", type: "number", label: "Délai", min: 30, max: 1440, unit: "min" },
          { path: "keywords", type: "lines", label: "Phrases de succès", hint: "Une par ligne (10 au maximum)." },
          { path: "reminderText", type: "area", label: "Rappel propre", hint: "Vide = message du module.", max: 1000 },
          { type: "node", node: h("div", { class: "pt-ctrls dc-actions" }, remove) }]
      });
    });

    var top = card("Classement", "Les membres qui ont le plus bumpé.");
    if (!data.top.length) top.appendChild(empty("Aucun bump enregistré."));
    data.top.forEach(function (r, i) { top.appendChild(row((i + 1) + ". " + name(r.member), "", ui.dcChip("cfg", ui.fr(r.count) + " bump" + (r.count > 1 ? "s" : "")))); });

    return [ui.head("dcbump", ui.chip(c)), settings, messages, platforms].concat(forms, [top]);
  }

  function casino(P) {
    var c = P.d.forms.casino, data = P.d.extra.casino, admin = P.d.extra.admin;
    var settings = form(P, {
      title: "Réglages", hint: "Appliqués dès la prochaine commande.", row: c, save: save(P, "casino"),
      fields: [
        { path: "enabled", type: "bool", label: "Casino ouvert" },
        { path: "steal_enabled", type: "bool", label: "Vols et braquages" },
        { path: "channel_id", type: "channel", label: "Salon réservé", hint: "Aucun = tous les salons." },
        { path: "start_chips", type: "number", label: "Jetons de départ", min: 0, max: 1000000 },
        { path: "daily_amount", type: "number", label: "Jetons du jour", min: 0, max: 1000000 },
        { path: "min_bet", type: "number", label: "Mise minimale", min: 1, max: 1000000 },
        { path: "max_bet", type: "number", label: "Mise maximale", min: 1, max: 100000000 },
        { path: "steal_cooldown_min", type: "number", label: "Délai entre deux vols", min: 1, max: 10080, unit: "min" }]
    });
    var top = card("Classement", "Fortune totale : portefeuille, banque et mise en cours.");
    if (!data.top.length) top.appendChild(empty("Personne n'a encore joué."));
    data.top.forEach(function (r, i) {
      top.appendChild(row((i + 1) + ". " + name(r.member), "Portefeuille " + ui.fr(r.chips) + " · Banque " + ui.fr(r.bank), ui.dcChip("cfg", ui.fr(r.chips + r.bank + r.escrow) + " jetons")));
    });

    var manage = null;
    if (admin) {
      manage = card("Jetons d'un membre", "Agit sur le portefeuille. La réinitialisation efface le compte, la banque et les objets.");
      var user = h("input", { type: "text", class: "dc-text", maxlength: 20, inputmode: "numeric", placeholder: "Identifiant du membre", "aria-label": "Identifiant du membre" });
      var mode = h("select", { "aria-label": "Action" }, h("option", { value: "add", text: "Ajouter" }), h("option", { value: "remove", text: "Retirer" }), h("option", { value: "set", text: "Définir" }));
      var amount = h("input", { type: "number", class: "dc-num", min: 0, max: 1000000000, "aria-label": "Nombre de jetons" });
      var apply = button("Appliquer", true, function () {
        if (amount.value === "") return ui.toast("Indique un nombre de jetons.", true);
        run(P, apply, { action: "casino_chips", user: user.value.trim(), mode: mode.value, amount: Number(amount.value) }, "Jetons mis à jour");
      });
      var reset = button("Réinitialiser le compte", false, function () {
        if (P.needSaved()) ui.confirmAction(P, "Effacer le compte casino de ce membre ?", { action: "casino_reset", user: user.value.trim() }, "Compte réinitialisé");
      });
      manage.appendChild(row("Membre", "", user));
      manage.appendChild(row("Action", "", mode));
      manage.appendChild(row("Jetons", "", amount));
      manage.appendChild(h("div", { class: "pt-ctrls dc-actions" }, apply, reset));
    }
    return [ui.head("dccas", ui.chip(c)), adminOnly(P), settings, manage, top];
  }

  return { absences: absences, backup: backup, bump: bump, casino: casino };
};
