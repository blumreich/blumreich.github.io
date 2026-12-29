/* Bestellseite (seit 29.12.2026): Programm vorausgewählt über bestellen.html?produkt=schnipsel (auch vokabelheft, zettel,
   schublade, bundle; mehrere mit Komma). Rechnet den Preis aus und prüft die Felder.
   Bis der Bestelleingang steht, öffnet „Bestellen“ eine fertige E-Mail; abgeschickt wird sie vom Kunden selbst. */
(function () {
  var form = document.getElementById("bestellung");
  if (!form) return;
  var D = JSON.parse(form.getAttribute("data-shop"));
  var offen = form.getAttribute("data-offen") === "1", mail = form.getAttribute("data-mail");
  var haken = [].slice.call(form.querySelectorAll("input[name=programm]"));
  var anzahl = form.elements.anzahl, fehler = document.getElementById("b-fehler");
  var letzterText = "";

  function heute() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function jetzt(p) { return p.einfuehrung && heute() <= p.bis ? p.einfuehrung : p.preis; }
  function euro(x) { return (x % 1 ? x.toFixed(2).replace(".", ",") : String(x)) + " €"; }
  function gewaehlt() { return haken.filter(function (h) { return h.checked; }).map(function (h) { return h.value; }); }
  function menge() { var n = parseInt(anzahl.value, 10); return n >= 1 && n <= 99 ? n : 0; }

  /* Alle vier zusammen kosten nie mehr als das Bundle, und nie mehr als die Einzelpreise. */
  function rechnung() {
    var g = gewaehlt(), einzeln = g.reduce(function (s, id) { return s + jetzt(D.programme[id]); }, 0);
    var alle = g.length === haken.length, bundle = alle && D.bundle < einzeln;
    var je = bundle ? D.bundle : einzeln;
    return { ids: g, bundle: bundle, je: je, einzeln: einzeln, summe: je * menge() };
  }

  function zeige() {
    haken.forEach(function (h) {
      var p = D.programme[h.value], j = jetzt(p), feld = h.parentNode.querySelector(".b-preis");
      feld.textContent = "";
      if (j < p.preis) { var alt = document.createElement("s"); alt.textContent = euro(p.preis); feld.appendChild(alt); feld.appendChild(document.createTextNode(" ")); }
      var b = document.createElement("b"); b.textContent = euro(j); feld.appendChild(b);
    });
    var r = rechnung(), n = menge();
    document.getElementById("b-summe").textContent = r.ids.length && n ? euro(r.summe) : "–";
    document.getElementById("b-rechnung").textContent = !r.ids.length ? "Noch kein Programm ausgewählt" : !n ? "Bitte die Anzahl der Rechner eintragen (1 bis 99)" :
      (r.bundle ? "Bundle-Preis, einzeln " + euro(r.einzeln) : r.ids.map(function (id) { return D.programme[id].kurz; }).join(" + ")) + (n > 1 ? " · " + n + " Rechner zu je " + euro(r.je) : " · 1 Rechner");
  }

  function wert(n) { return form.elements[n].value.replace(/\s+/g, " ").trim(); }

  function text() {
    var r = rechnung(), n = menge();
    var z = [offen ? "Bestellung" : "Vormerkung (noch keine Bestellung)", ""];
    r.ids.forEach(function (id) { z.push(n + " × " + D.programme[id].name + (r.bundle ? "" : ", je " + euro(jetzt(D.programme[id])))); });
    if (r.bundle) z.push("Bundle-Preis je Rechner: " + euro(r.je));
    z.push("Summe: " + euro(r.summe), "", "Firma: " + wert("firma"), "Name: " + wert("name"), "E-Mail: " + wert("email"),
      "Adresse: " + wert("strasse") + ", " + wert("plz") + " " + wert("ort") + ", " + wert("land"));
    if (wert("uid")) z.push("UID: " + wert("uid"));
    if (wert("notiz")) z.push("Nachricht: " + wert("notiz"));
    z.push("", "Ich bestelle als Unternehmen: ja");
    return z.join("\r\n");
  }

  function melde(t, feld) {
    fehler.textContent = t; fehler.hidden = !t;
    if (feld) feld.focus();
  }

  function pruefe() {
    [].forEach.call(form.querySelectorAll("[aria-invalid]"), function (f) { f.removeAttribute("aria-invalid"); });
    if (!gewaehlt().length) { melde("Bitte wähle mindestens ein Programm aus.", haken[0]); return false; }
    var felder = [].slice.call(form.querySelectorAll("input[required],select[required]"));
    for (var i = 0; i < felder.length; i++) {
      var f = felder[i], leer = f.type === "checkbox" ? !f.checked : !f.value.trim();
      if (!leer && f.checkValidity()) continue;
      f.setAttribute("aria-invalid", "true");
      melde(f.getAttribute("data-fehler"), f);
      return false;
    }
    melde("");
    return true;
  }

  form.addEventListener("change", zeige);
  form.addEventListener("input", function (e) { e.target.removeAttribute("aria-invalid"); zeige(); });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!pruefe()) return;
    letzterText = text();
    var fertig = document.getElementById("b-fertig");
    document.getElementById("b-text").value = letzterText;
    form.hidden = true; fertig.hidden = false;
    fertig.querySelector("h2").focus();
    window.scrollTo(0, 0);
    var link = "mailto:" + mail + "?subject=" + encodeURIComponent((offen ? "Bestellung: " : "Vormerkung: ") + rechnung().ids.map(function (id) { return D.programme[id].kurz; }).join(", ")) + "&body=" + encodeURIComponent(letzterText);
    var knopf = document.getElementById("b-nochmal");
    knopf.href = link;
    knopf.click();
  });
  document.getElementById("b-zurueck").addEventListener("click", function () { document.getElementById("b-fertig").hidden = true; form.hidden = false; });
  document.getElementById("b-kopieren").addEventListener("click", function () {
    var k = this, feld = document.getElementById("b-text");
    function fertig() { k.textContent = "Kopiert"; setTimeout(function () { k.textContent = "Text kopieren"; }, 2000); }
    function alt() { feld.select(); if (document.execCommand("copy")) fertig(); }
    if (navigator.clipboard) navigator.clipboard.writeText(feld.value).then(fertig, alt); else alt();
  });

  /* Vorauswahl aus dem Link. „uebersetzer“ heißt das Vokabelheft in seiner Lizenz. */
  var q = ""; try { q = (new URLSearchParams(location.search).get("produkt") || "").toLowerCase(); } catch (x) { }
  var wahl = q.split(",").map(function (s) { s = s.trim(); return s === "uebersetzer" ? "vokabelheft" : s; });
  haken.forEach(function (h) { if (wahl.indexOf("bundle") >= 0 || wahl.indexOf(h.value) >= 0) h.checked = true; });
  zeige();
})();
