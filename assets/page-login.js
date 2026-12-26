    (function () {
      var messages = { refuse: "Connexion annulée.", etat: "La connexion a expiré, réessayez.", connexion: "Impossible de vous connecter pour le moment, réessayez dans un instant." };
      var code = new URLSearchParams(location.search).get("erreur"), box = document.getElementById("lgError");
      if (Object.prototype.hasOwnProperty.call(messages, code)) { box.textContent = messages[code]; box.hidden = false; }
      fetch("/api/me?soft=1", { headers: { Accept: "application/json" } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (me) { if (me && me.user) location.replace("/dashboard"); })
        .catch(function () {   });
    })();
  
