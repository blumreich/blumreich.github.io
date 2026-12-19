// Menü am Handy und Linie unter dem Kopf beim Scrollen. Mehr braucht die Seite nicht.
(function () {
  var knopf = document.querySelector('.nav-knopf');
  var nav = document.getElementById('hauptnav');
  if (knopf && nav) {
    knopf.addEventListener('click', function () {
      var offen = nav.classList.toggle('offen');
      knopf.setAttribute('aria-expanded', offen ? 'true' : 'false');
    });
    // Sprung innerhalb der Seite (z. B. Aufgaben-Tracker auf der Startseite): Menü wieder schließen
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { nav.classList.remove('offen'); knopf.setAttribute('aria-expanded', 'false'); }
    });
  }
  var kopf = document.querySelector('.kopf');
  function pruefen() { if (kopf) kopf.classList.toggle('scroll', window.scrollY > 4); }
  window.addEventListener('scroll', pruefen, { passive: true });
  pruefen();

  // Rechner für die Zeitersparnis: Vorgänge mal gesparte Minuten
  document.querySelectorAll('.rechner').forEach(function (r) {
    var min = parseFloat(r.getAttribute('data-gespart')) || 0;
    var zr = r.getAttribute('data-zeitraum') || 'Woche';
    var inp = r.querySelector('input');
    var out = r.querySelector('.ergebnis');
    function rechne() {
      var n = Math.max(0, parseFloat(inp.value) || 0);
      var std = n * min / 60;
      var txt = std.toFixed(1).replace('.', ',');
      var tage = (std / 8).toFixed(1).replace('.', ',');
      out.innerHTML = '<b>ca. ' + txt + ' Stunden</b>pro ' + zr + ' gespart, rund ' + tage + ' Arbeitstage. Schätzung, kein Versprechen.';
    }
    inp.addEventListener('input', rechne);
    rechne();
  });
})();

/* Link innerhalb einer Karte (die Karte ist selbst ein Link, verschachtelte <a> sind
   in HTML nicht erlaubt): <span class="innenlink" data-href="…"> öffnet die Adresse in einem neuen Tab. */
(function () {
  function oeffne(e) {
    var s = e.target.closest && e.target.closest('.innenlink[data-href]');
    if (!s) return;
    if (e.type === 'keydown' && e.key !== 'Enter') return;
    e.preventDefault(); e.stopPropagation();
    window.open(s.getAttribute('data-href'), '_blank', 'noopener');
  }
  document.addEventListener('click', oeffne, true);
  document.addEventListener('keydown', oeffne, true);
})();
