  (function () {
    var chips = document.querySelectorAll('.aj-chip'), cards = document.querySelectorAll('.aj-card'), count = document.getElementById('ajCount');
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var f = c.getAttribute('data-filter'), n = 0;
        chips.forEach(function (x) { x.setAttribute('aria-pressed', String(x === c)); });
        cards.forEach(function (card) {
          var show = f === 'all' || card.getAttribute('data-cat') === f;
          card.hidden = !show; if (show) { n++; card.classList.add('is-visible'); }
        });
        count.textContent = n + (n > 1 ? ' bots' : ' bot');
      });
    });
  })();
  
