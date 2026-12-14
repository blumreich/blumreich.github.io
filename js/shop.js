/* Filter der Programm-Übersicht (erst aktiv, wenn build.py mehr als drei Programme hat).
   Knöpfe am Rechner, Auswahlliste am Handy (seit 14.12.2026); beide bleiben gleich eingestellt. */
(function () {
  var leiste = document.querySelector(".shop-filter");
  var liste = document.querySelector(".shop-filter-wahl select");
  if (!leiste) return;
  function zeige(f) {
    leiste.querySelectorAll("button").forEach(function (b) { b.classList.toggle("an", b.getAttribute("data-filter") === f); });
    if (liste) liste.value = f;
    document.querySelectorAll("#programme [data-aufgabe]").forEach(function (c) {
      c.hidden = !!f && c.getAttribute("data-aufgabe") !== f;
    });
  }
  leiste.addEventListener("click", function (e) {
    var k = e.target.closest("button");
    if (k) zeige(k.getAttribute("data-filter"));
  });
  if (liste) liste.addEventListener("change", function () { zeige(liste.value); });
})();
