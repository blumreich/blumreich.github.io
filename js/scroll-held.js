/* Scroll-Hero "Zettelflut → Auftragsboard am iPad", Stand 04.12.2026.
   Der Scroll-Fortschritt p (0 bis 1) über die hohe .spur steuert alles.
   Phasen (Anteil der Animation): 1 Zettelflut · 2 Sortiert · 3 iPad, Rechnung wandert auf "Erledigt" (bis 0,76) · 4 Bezahlt: Kontoauszug, Kontostand wächst (0,76–1). */
(function () {
  var spur = document.getElementById("held-spur");
  if (!spur) return;
  var html = document.documentElement;
  var NS = "http://www.w3.org/2000/svg";
  // Ruhiges Schlussbild statt Animation: bei "weniger Bewegung" und auf dem Handy (dort ruckelt das Neuzeichnen beim Scrollen)
  var ruhig = window.matchMedia && (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(max-width: 720px)").matches);
  html.classList.add("held-js");
  if (ruhig) html.classList.add("held-statisch");

  var buehne = spur.querySelector(".buehne");
  var $ = function (id) { return document.getElementById(id); };
  var ipad = $("hs-ipad"), schirm = $("hs-schirm"), chaos = $("hs-chaos");
  var n1 = $("hs-n1"), n2 = $("hs-n2"), chip1 = $("hs-chip1"), chip2 = $("hs-chip2");
  var balken = spur.querySelector(".held-fortschritt span");
  var skip = spur.querySelector(".held-skip"), hinweis = spur.querySelector(".held-hinweis");
  var schritte = spur.querySelectorAll(".held-schritte li");

  var kopf = document.querySelector(".kopf");
  function kopfHoehe() { if (kopf) html.style.setProperty("--kopf", kopf.offsetHeight + "px"); }
  kopfHoehe();

  // Spalten- und Zeilenmitte der Karten im Auftragsboard (SVG-Koordinaten)
  var SP = [141, 300, 459], ZE = [195, 249, 303];
  // Papierfarben: weiß, Kopierpapier, vergilbt, grau
  var FARBE = { weiss: [255, 255, 255], papier: [250, 249, 244], alt: [244, 238, 222], grau: [238, 240, 243] };
  var AKZENT = ["#4A5568", "#0B7A9C", "#9AA5B4"];
  // Papierart: formular (vorgedruckter Auftragszettel), karo, block (liniert mit Lochrand), linie, fetzen (abgerissenes Stück)
  // Handschrift-Zeile: [Text, Größe, x, y, Drehung, "u" unterstrichen | "x" durchgestrichen]
  var ZETTEL = [
    { art: "formular", hand: [["Huber Fr.", 18, -30, -50, -4], ["Angebot", 21, -12, -10, -3, "u"], ["Bad+WC !!", 18, 2, 22, 2], ["bis Fr. ?", 15, 22, 70, -6]],
      titel: "Angebot Huber", unter: "bis Freitag raus", x: 214, y: 236, r: -8, w: 172, h: 212, f: "papier", ab: 0, sp: 0, ze: 0 },
    { art: "karo", kaffee: true, hand: [["Rg 1043", 22, -8, -52, -5, "u"], ["noch nicht", 16, 6, -14, 3], ["bezahlt ??", 18, -2, 14, -2], ["-> mahnen", 15, 14, 54, -8]],
      titel: "Rechnung 1043", unter: "heute verschicken", x: 392, y: 214, r: 7, w: 160, h: 200, f: "weiss", ab: 0, sp: 1, ze: 0 },
    { art: "block", hand: [["Mails!!", 22, -16, -40, -3], ["- Gruber", 16, -12, -6, 2], ["- Mayr ?", 16, -8, 20, -1, "x"], ["- Hausverw.", 15, 0, 48, 3]],
      titel: "E-Mails", unter: "beantwortet 10:12", x: 304, y: 340, r: -3, w: 156, h: 196, f: "papier", ab: 0, sp: 2, ze: 0 },
    { art: "fetzen", hand: [["Mayr", 20, -22, -16, -6], ["zurückruf.", 17, 6, 10, 2], ["0664/3..?", 14, 12, 34, -4]],
      titel: "Mayr zurückrufen", unter: "wegen Termin", x: 178, y: 374, r: 11, w: 142, h: 104, f: "alt", ab: 0, sp: 0, ze: 1 },
    { art: "karo", hand: [["Schraub.", 19, -12, -46, -4], ["6x60  8x80", 15, 0, -16, 2], ["Dübel 10er", 16, -4, 12, -3, "x"], ["Silikon", 16, 10, 46, 5]],
      titel: "Material bestellen", unter: "Schrauben, Dübel", x: 432, y: 352, r: -12, w: 150, h: 190, f: "weiss", ab: 0.05, sp: 0, ze: 2 },
    { art: "formular", hand: [["Gruber", 20, -30, -50, -3], ["Aufmaß Küche", 16, 0, -10, 2], ["Di 9h ? 10h?", 16, 6, 62, -4, "u"]],
      titel: "Aufmaß Gruber", unter: "Dienstag, 9:00", x: 270, y: 196, r: 4, w: 172, h: 212, f: "papier", ab: 0.1, sp: 1, ze: 1 },
    { art: "block", hand: [["LS Bauer", 21, -10, -40, -4, "u"], ["unterschr.?", 17, 4, -4, 3], ["Kopie wo??", 16, -4, 32, -2]],
      titel: "Lieferschein", unter: "Bauer, unterschrieben", x: 356, y: 282, r: -6, w: 160, h: 196, f: "alt", ab: 0.15, sp: 2, ze: 1 },
    // Ab hier nur Chaos: diese Zettel fliegen beim Sortieren weg
    { art: "fetzen", hand: [["Tel ???", 20, 0, 6, -8]], x: 140, y: 256, r: -15, w: 128, h: 92, f: "grau", ab: 0.19 },
    { art: "karo", hand: [["wo is der", 18, 0, -14, -5], ["Zettel?!", 20, 6, 16, 4]], x: 462, y: 262, r: 14, w: 150, h: 170, f: "weiss", ab: 0.23 },
    { art: "linie", hand: [["WICHTIG!!!", 24, 0, 6, -4, "u"]], x: 306, y: 262, r: 2, w: 176, h: 118, f: "papier", ab: 0.27, rot: true }
  ];

  function el(name, attr, eltern) {
    var e = document.createElementNS(NS, name);
    for (var k in attr) e.setAttribute(k, attr[k]);
    if (eltern) eltern.appendChild(e);
    return e;
  }
  // Handschrift: feste Pfade aus scroll-held-schrift.js (Caveat). Jeder Buchstabe einmal in <defs>, Zeilen per <use>.
  var SCHRIFT = window.HS_SCHRIFT, FAKTOR = 1.22, defs = spur.querySelector("svg defs");
  if (SCHRIFT) for (var zch in SCHRIFT) el("path", { id: "hs-z" + zch.charCodeAt(0), d: SCHRIFT[zch][1] }, defs);
  function schreibe(eltern, text, groesse, mitte) {
    if (!SCHRIFT) {
      var t = el("text", { x: 0, y: 0, "font-size": groesse, "text-anchor": mitte ? "middle" : "start" }, eltern);
      t.textContent = text;
      return text.length * groesse * 0.54;
    }
    var sk = groesse * FAKTOR / 100, breite = 0, g = el("g", {}, eltern);
    for (var i = 0; i < text.length; i++) {
      var b = SCHRIFT[text[i]];
      if (!b) continue;
      el("use", { href: "#hs-z" + text.charCodeAt(i), x: f2(breite) }, g);
      breite += b[0];
    }
    g.setAttribute("transform", "translate(" + f2(mitte ? -breite * sk / 2 : 0) + " 0) scale(" + sk.toFixed(4) + ")");
    return breite * sk;
  }

  var stapel = $("hs-zettel");
  ZETTEL.forEach(function (z) {
    z.g = el("g", {}, stapel);
    z.schatten = el("rect", { fill: "#141922", opacity: 0.12 }, z.g);
    z.blatt = el("rect", {}, z.g);
    // Papier-Details: Karo/Linien, Vordruck, Lochrand, Eselsohr, Kaffeerand
    z.deko = el("g", {}, z.g);
    var x0 = -z.w / 2, y0 = -z.h / 2, grau = "#9AA3AF";
    if (z.art === "karo") z.muster = el("rect", { fill: "url(#hs-karo)" }, z.deko);
    if (z.art === "block" || z.art === "linie") z.muster = el("rect", { fill: "url(#hs-linie)" }, z.deko);
    if (z.art === "linie") el("path", { d: "M" + (x0 + 22) + " " + y0 + "V" + (-y0), stroke: "#E8AFAF", "stroke-width": 0.8 }, z.deko);
    if (z.art === "block") for (var lx = x0 + 14; lx < -x0 - 8; lx += 15) el("circle", { cx: lx, cy: y0 + 8, r: 2.6, fill: "#D3D8E0" }, z.deko);
    if (z.art === "formular") {
      el("rect", { x: x0 + 6, y: y0 + 6, width: z.w - 12, height: z.h - 12, fill: "none", stroke: "#C9CED6", "stroke-width": 0.8 }, z.deko);
      var kopf = el("text", { x: x0 + 14, y: y0 + 22, fill: "#6B7280", "font-size": 9.5, "font-weight": 700, "letter-spacing": 1.4 }, z.deko); kopf.textContent = "AUFTRAG";
      var nr = el("text", { x: -x0 - 58, y: y0 + 22, fill: grau, "font-size": 7.5 }, z.deko); nr.textContent = "Nr. ______";
      [["Kunde", 36], ["Arbeit", 76], ["", 112], ["Termin", 150]].forEach(function (f) {
        if (f[0]) { var l = el("text", { x: x0 + 14, y: y0 + f[1], fill: grau, "font-size": 7 }, z.deko); l.textContent = f[0]; }
        el("path", { d: "M" + (x0 + 14) + " " + (y0 + f[1] + 20) + "H" + (-x0 - 14), stroke: "#D5DAE1", "stroke-width": 0.7 }, z.deko);
      });
    }
    if (z.art === "karo" || z.art === "fetzen") el("path", { d: "M" + (-x0 - 16) + " " + (-y0) + "L" + (-x0) + " " + (-y0 - 16) + "V" + (-y0) + "z", fill: "#E2E5EA" }, z.deko);
    if (z.kaffee) {
      el("circle", { cx: 30, cy: 46, r: 26, fill: "none", stroke: "#8A5A2B", "stroke-width": 4, opacity: 0.16 }, z.deko);
      el("path", { d: "M10 30a26 26 0 0 1 38 -4", fill: "none", stroke: "#8A5A2B", "stroke-width": 2, opacity: 0.2 }, z.deko);
    }
    // Krakelige Handschrift
    var tinte = z.rot ? "#C2410C" : "#24356B";
    z.handG = el("g", { "class": "hand", fill: tinte, "text-anchor": "middle" }, z.g);
    z.hand.forEach(function (h) {
      var g = el("g", { transform: "translate(" + h[2] + " " + h[3] + ") rotate(" + h[4] + ")" }, z.handG);
      var halb = schreibe(g, h[0], h[1], true) / 2;
      if (h[5] === "u") el("path", { d: "M" + (-halb) + " 5c" + (halb * 0.6) + " 2 " + (halb * 1.3) + " -2 " + (halb * 2) + " 1", fill: "none", stroke: tinte, "stroke-width": 1.5, "stroke-linecap": "round" }, g);
      if (h[5] === "x") el("path", { d: "M" + (-halb - 3) + " " + (-h[1] * 0.3) + "c" + (halb * 0.7) + " -3 " + (halb * 1.4) + " 3 " + (halb * 2 + 6) + " -1", fill: "none", stroke: tinte, "stroke-width": 1.8, "stroke-linecap": "round" }, g);
    });
    if (z.titel) {
      z.tx = el("g", { opacity: 0 }, z.g);
      z.akzent = el("rect", { x: -62, y: -14, width: 3, height: 28, rx: 1.5, fill: AKZENT[z.sp] }, z.tx);
      var t1 = el("text", { x: -53, y: -2, fill: "#141922", "font-size": 11.5, "font-weight": 500 }, z.tx); t1.textContent = z.titel;
      var t2 = el("text", { x: -53, y: 13, fill: "#5A6270", "font-size": 9 }, z.tx); t2.textContent = z.unter;
      z.haken = el("g", { opacity: z.sp === 2 ? 1 : 0 }, z.tx);
      el("circle", { cx: 55, cy: 0, r: 7.5, fill: "#E1F1F6" }, z.haken);
      el("path", { d: "M51.6 0l2.3 2.3 4.4-4.4", fill: "none", stroke: "#0A6A8A", "stroke-width": 1.6, "stroke-linecap": "round", "stroke-linejoin": "round" }, z.haken);
    }
  });

  function klemm(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function weich(t) { return t * t * (3 - 2 * t); }
  function abschnitt(p, a, b) { return weich(klemm((p - a) / (b - a))); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function f2(x) { return x.toFixed(2); }

  // Kontoauszug: Zahlungseingänge, die zu Karten im Board gehören
  var konto = $("hs-konto"), stand = $("hs-stand"), plus = $("hs-plus"), kurve = $("hs-kurve");
  var START = 3214.60;
  var BUCHUNGEN = [["04.12.", "Rg. 1043 · Huber", 2380.00, 1], ["04.12.", "Rg. 1044 · Bauer", 865.40, 6], ["04.12.", "Anzahlung · Gruber", 1500.00, 5]];
  var SUMME = BUCHUNGEN.reduce(function (a, b) { return a + b[2]; }, 0);
  function euro(x) {
    var t = Math.abs(x).toFixed(2).split("."), g = t[0].replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return g + "," + t[1] + " €";
  }
  var zeilenG = $("hs-buchungen");
  BUCHUNGEN.forEach(function (b, j) {
    var g = el("g", { opacity: 0 }, zeilenG);
    var y = 110 + j * 17;
    el("text", { x: 14, y: y, fill: "#5A6270", "font-size": 8.5 }, g).textContent = b[0];
    el("text", { x: 46, y: y, fill: "#141922" }, g).textContent = b[1];
    el("text", { x: 236, y: y, fill: "#0A6A8A", "font-weight": 700, "text-anchor": "end" }, g).textContent = "+ " + euro(b[2]);
    b.g = g;
  });
  var kurvenLaenge = kurve.getTotalLength ? kurve.getTotalLength() : 80;
  kurve.setAttribute("stroke-dasharray", f2(kurvenLaenge));

  // "Wo war nochmal …?" ebenfalls als Pfad
  if (SCHRIFT) {
    var chaosNeu = el("g", { fill: chaos.getAttribute("fill"), opacity: 0, transform: "translate(300 62) rotate(-3)" }, chaos.parentNode);
    schreibe(chaosNeu, chaos.textContent, 24, true);
    chaos.parentNode.removeChild(chaos);
    chaos = chaosNeu;
  }

  var letzteStufe = -1;
  function zeichne(gesamt) {
    // Bis 0,76: Zettel → iPad. Danach: Geld kommt rein.
    var p = klemm(gesamt / 0.76), k = abschnitt(gesamt, 0.76, 0.98);
    var c = abschnitt(p, 0.84, 0.95);    // Rechnung wandert auf "Erledigt"
    var c2 = abschnitt(p, 0.9, 0.98);    // Aufmaß rückt nach oben

    ZETTEL.forEach(function (z, i) {
      var fall = z.ab > 0 ? abschnitt(p, z.ab, z.ab + 0.07) : 1;
      var x = z.x, y = z.y - (1 - fall) * 460, r = z.r + (1 - fall) * 28, w = z.w, h = z.h, rx = 3, s = 1, deck = fall > 0 ? 1 : 0;
      var farbe = FARBE[z.f], t = 0, schattenDeck = 0.12;
      if (z.titel) {
        t = abschnitt(p, 0.34 + i * 0.025, 0.56 + i * 0.025);
        var zx = SP[z.sp], zy = ZE[z.ze];
        if (i === 1) { zx = mix(zx, SP[2], c); zy = mix(zy, ZE[2], c); }
        if (i === 5) { zy = mix(zy, ZE[0], c2); }
        x = mix(x, zx, t); y = mix(y, zy, t); r = mix(r, 0, t);
        w = mix(w, 138, t); h = mix(h, 46, t); rx = mix(3, 8, t);
        if (i === 1 && c > 0 && c < 1) { s = 1 + Math.sin(c * Math.PI) * 0.07; r = Math.sin(c * Math.PI) * 4; }
        farbe = [mix(farbe[0], 255, t), mix(farbe[1], 255, t), mix(farbe[2], 255, t)];
        schattenDeck = mix(0.12, 0.05, t);
        z.handG.setAttribute("opacity", f2(1 - klemm(t / 0.45)));
        z.deko.setAttribute("opacity", f2(1 - klemm(t / 0.35)));
        z.tx.setAttribute("opacity", f2(klemm((t - 0.55) / 0.45)));
      } else {
        // Chaos-Zettel fliegen beim Sortieren aus dem Bild
        t = abschnitt(p, 0.32, 0.46);
        x = mix(x, x + (x - 300) * 1.6, t); y = mix(y, y - 140, t); r = r + t * 30 * (z.x < 300 ? -1 : 1);
        s = 1 - 0.25 * t; deck = deck * (1 - t);
      }
      z.g.setAttribute("transform", "translate(" + f2(x) + " " + f2(y) + ") rotate(" + f2(r) + ") scale(" + s.toFixed(3) + ")");
      z.g.setAttribute("opacity", f2(deck));
      z.blatt.setAttribute("x", f2(-w / 2)); z.blatt.setAttribute("y", f2(-h / 2));
      z.blatt.setAttribute("width", f2(w)); z.blatt.setAttribute("height", f2(h)); z.blatt.setAttribute("rx", f2(rx));
      z.blatt.setAttribute("fill", "rgb(" + Math.round(farbe[0]) + "," + Math.round(farbe[1]) + "," + Math.round(farbe[2]) + ")");
      z.schatten.setAttribute("x", f2(-w / 2 + 2)); z.schatten.setAttribute("y", f2(-h / 2 + 4));
      z.schatten.setAttribute("width", f2(w)); z.schatten.setAttribute("height", f2(h)); z.schatten.setAttribute("rx", f2(rx));
      z.schatten.setAttribute("opacity", f2(schattenDeck));
      if (z.muster) {
        z.muster.setAttribute("x", f2(-w / 2)); z.muster.setAttribute("y", f2(-h / 2));
        z.muster.setAttribute("width", f2(w)); z.muster.setAttribute("height", f2(h));
      }
    });

    // Rechnung 1043: Akzent und Haken, Zähler
    var re = ZETTEL[1];
    re.akzent.setAttribute("fill", c > 0.5 ? AKZENT[2] : AKZENT[1]);
    re.haken.setAttribute("opacity", f2(abschnitt(p, 0.92, 0.96)));
    n1.textContent = c > 0.5 ? "1" : "2";
    n2.textContent = c > 0.5 ? "3" : "2";

    chaos.setAttribute("opacity", f2(abschnitt(p, 0.1, 0.18) * (1 - abschnitt(p, 0.3, 0.36))));

    var b = abschnitt(p, 0.6, 0.8);
    ipad.setAttribute("opacity", f2(b));
    ipad.setAttribute("transform", "translate(300 270) scale(" + mix(1.08, 1, b).toFixed(4) + ") translate(-300 -270)");
    schirm.setAttribute("opacity", f2(abschnitt(p, 0.64, 0.8)));

    var t = abschnitt(p, 0.86, 0.95);
    chip1.setAttribute("opacity", f2(t));
    chip1.setAttribute("transform", "translate(" + f2((1 - t) * -16) + " 0)");
    t = abschnitt(p, 0.9, 0.99);
    chip2.setAttribute("opacity", f2(t));
    chip2.setAttribute("transform", "translate(" + f2((1 - t) * 16) + " 0)");

    // Phase "Bezahlt": Kontoauszug, Buchungen, Kontostand wächst
    var a = abschnitt(k, 0, 0.14), dazu = 0, puls = [];
    konto.setAttribute("opacity", f2(a));
    konto.setAttribute("transform", "translate(338 " + f2(336 + (1 - a) * 24) + ")");
    BUCHUNGEN.forEach(function (b, j) {
      var t = abschnitt(k, 0.16 + j * 0.26, 0.3 + j * 0.26);
      b.g.setAttribute("opacity", f2(t));
      b.g.setAttribute("transform", "translate(" + f2((1 - t) * 12) + " 0)");
      dazu += b[2] * abschnitt(k, 0.18 + j * 0.26, 0.38 + j * 0.26);
      puls[b[3]] = Math.sin(Math.PI * klemm((k - 0.14 - j * 0.26) / 0.3));
    });
    stand.textContent = euro(START + dazu);
    plus.textContent = "+ " + euro(dazu);
    plus.setAttribute("opacity", f2(abschnitt(k, 0.16, 0.24)));
    kurve.setAttribute("stroke-dashoffset", f2(kurvenLaenge * (1 - (0.12 + 0.88 * dazu / SUMME) * (a > 0 ? 1 : 0))));
    ZETTEL.forEach(function (z, i) {
      if (!z.titel) return;
      var w = puls[i] > 0 ? puls[i] : 0;
      z.blatt.setAttribute("stroke", "#0B7A9C");
      z.blatt.setAttribute("stroke-width", f2(2 * w));
    });

    var stufe = p < 0.32 ? 0 : p < 0.62 ? 1 : gesamt < 0.78 ? 2 : 3;
    if (stufe !== letzteStufe) {
      letzteStufe = stufe;
      for (var k = 0; k < schritte.length; k++) schritte[k].classList.toggle("aktiv", k === stufe);
    }
    if (balken) balken.style.width = (gesamt * 100).toFixed(2) + "%";
    if (hinweis) hinweis.style.opacity = f2(1 - abschnitt(gesamt, 0, 0.04));
    if (skip) skip.classList.toggle("weg", gesamt > 0.96);
  }

  if (ruhig) { zeichne(1); return; }

  var geplant = false;
  function fortschritt() {
    geplant = false;
    var hoehe = spur.offsetHeight - buehne.offsetHeight;
    var oben = parseFloat(getComputedStyle(buehne).top) || 0;
    var p = hoehe > 0 ? (oben - spur.getBoundingClientRect().top) / hoehe : 0;
    zeichne(klemm(p));
    html.classList.toggle("held-laeuft", p < 0.98 && spur.getBoundingClientRect().bottom > 0);
  }
  function anfordern() { if (!geplant) { geplant = true; requestAnimationFrame(fortschritt); } }
  window.addEventListener("scroll", anfordern, { passive: true });
  window.addEventListener("resize", function () { kopfHoehe(); anfordern(); });
  fortschritt();
})();
