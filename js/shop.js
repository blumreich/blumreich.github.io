/* Filter der Programm-Übersicht (erst aktiv, wenn build.py mehr als drei Programme hat; seit 14.12.2026 für die .spot-Karten) */
(function () {
  var leiste = document.querySelector(".shop-filter");
  if (!leiste) return;
  leiste.addEventListener("click", function (e) {
    var k = e.target.closest("button");
    if (!k) return;
    leiste.querySelectorAll("button").forEach(function (b) { b.classList.toggle("an", b === k); });
    var f = k.getAttribute("data-filter");
    document.querySelectorAll("#programme [data-aufgabe]").forEach(function (c) {
      c.hidden = !!f && c.getAttribute("data-aufgabe") !== f;
    });
  });
})();
