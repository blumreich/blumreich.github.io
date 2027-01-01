/* BLUMREICH Teleprompter – ganze Logik, ohne Bibliothek und ohne Bauschritt.

   Geometrie (alle Winkel im Uhrzeigersinn, von oben auf das liegende Telefon gesehen):
   - Der Text wird ZUERST gespiegelt (in seiner eigenen Leserichtung) und DANN gedreht: rotate(d) scale(x,y).
   - Das Glas steht mit der Unterkante bei der Kamera und lehnt sich über das Telefon zu Dir. Es lässt links
     und rechts, wie es ist, und vertauscht nah und fern: Was am Telefon näher bei Dir liegt, steht im Glas oben.
     Das ist eine senkrechte Spiegelung aus Deiner Sicht.
   - lage = wohin die Oberkante des Telefons zeigt: 0 Kamera, 90 rechts, 180 zu Dir, 270 links. */
"use strict";
const FASSUNG = "1.3.0";
const SPEICHER = "blumreich-teleprompter-v1";
const $ = id => document.getElementById(id);
const mod360 = w => ((w % 360) + 360) % 360;

const VORGABE = { lage: 270, drehung: 270, spiegelX: true, spiegelY: false, tempo: 120, countdown: 5, lesehoehe: 38, schrift: "poppins", fett: false, farbe: "weiss", groesse: 44, zeile: 1.35, rand: 10 };
/* Außer Poppins kommen alle Schriften vom Telefon selbst (Android: Roboto, Roboto Condensed, Noto Serif), darum kein Nachladen */
const SCHRIFTEN = {
  poppins: 'Poppins,sans-serif',
  schlicht: 'Roboto,"Segoe UI",Arial,sans-serif',
  schmal: '"Roboto Condensed",sans-serif-condensed,"Arial Narrow",sans-serif',
  buch: '"Noto Serif",Georgia,serif'
};
const FARBEN = { weiss: "#FFFFFF", gelb: "#FFE14D", gruen: "#7DF58C", orange: "#FFB04D" };
const BEISPIEL = "Hallo und schön, dass Du da bist.\n\nDas ist ein Beispieltext. Leg das Telefon unter das Glas und tippe auf den Bildschirm, dann läuft er los.\n\nEine leere Zeile gibt Dir eine kurze Pause zum Atmen.\n\nIst der Text zu schnell, wisch gegen die Leserichtung. Ist er zu langsam, wisch mit ihr.\n\nWenn alles passt, leg oben über das Zettel-Symbol ein neues Skript an und schreib Deinen eigenen Text.";

/* ---------- Speichern ---------- */
let daten = laden();
let offen = false;           // ungespeicherte Änderung?
let speicherUhr = 0;

function neuesSkript(text) { return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: text || "", geaendert: Date.now() }; }

function laden() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(SPEICHER)); } catch (e) { /* unlesbar: neu anfangen */ }
  if (!d || typeof d !== "object") d = {};
  const skripte = Array.isArray(d.skripte) ? d.skripte.filter(s => s && typeof s.text === "string" && s.id) : [];
  if (!skripte.length) skripte.push(neuesSkript(BEISPIEL));
  const e = Object.assign({}, VORGABE);
  for (const k in VORGABE) if (d.einstellungen && typeof d.einstellungen[k] === typeof VORGABE[k]) e[k] = d.einstellungen[k];
  if (!Object.hasOwn(SCHRIFTEN, e.schrift)) e.schrift = VORGABE.schrift;
  if (!Object.hasOwn(FARBEN, e.farbe)) e.farbe = VORGABE.farbe;
  e.lesehoehe = Math.min(75, Math.max(15, e.lesehoehe));
  return { skripte, aktiv: skripte.some(s => s.id === d.aktiv) ? d.aktiv : skripte[0].id, einstellungen: e };
}
function sichern() {
  clearTimeout(speicherUhr);
  if (!offen) return;
  try { localStorage.setItem(SPEICHER, JSON.stringify(daten)); offen = false; }
  catch (e) { melden("Speichern ging nicht. Der Speicher des Geräts ist voll oder gesperrt."); }
}
function merken() { offen = true; clearTimeout(speicherUhr); speicherUhr = setTimeout(sichern, 250); }

const E = () => daten.einstellungen;
const skript = () => daten.skripte.find(s => s.id === daten.aktiv);

/* ---------- Text und Tempo ---------- */
const woerter = t => (t.match(/\S+/g) || []).length;
const zeit = s => { s = Math.max(0, Math.round(s)); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
function umfangText(t) {
  const n = woerter(t);
  return n ? n + (n === 1 ? " Wort" : " Wörter") + ", etwa " + zeit(n / E().tempo * 60) + " Minuten" : "Noch leer";
}
function textFuellen(el, text) {
  el.className = "lauftext";
  el.replaceChildren(...text.replace(/\s+$/, "").split("\n").map(z => {
    const d = document.createElement("div");
    if (z.trim()) d.textContent = z; else { d.textContent = "\u00a0"; d.className = "leer"; }
    return d;
  }));
}
function schriftSetzen(el, breite) {
  el.style.fontFamily = SCHRIFTEN[E().schrift];
  el.style.fontWeight = E().fett ? 700 : 500;
  el.style.color = FARBEN[E().farbe];
  el.style.fontSize = E().groesse + "px";
  el.style.lineHeight = E().zeile;
  el.style.padding = "0 " + Math.round(breite * E().rand / 100) + "px";
}

/* Oberkante der Zeile, die gerade gelesen wird: ihre Mitte steht auf der eingestellten Lesehöhe */
const leseOben = hoehe => hoehe * E().lesehoehe / 100 - E().groesse * E().zeile / 2;

/* ---------- Drehen und Spiegeln ---------- */
/* Dreht Android die Seite trotz Sperre mit, wird das hier herausgerechnet. */
const schirmWinkel = () => (screen.orientation && screen.orientation.angle) || 0;
const spiegelung = () => "scale(" + (E().spiegelX ? -1 : 1) + "," + (E().spiegelY ? -1 : 1) + ")";

function flaecheLegen(el, w, h, winkel, danach) {
  const quer = mod360(winkel) % 180 === 90;
  const b = quer ? h : w, k = quer ? w : h;
  el.style.width = b + "px"; el.style.height = k + "px";
  el.style.transform = "translate(-50%,-50%) rotate(" + mod360(winkel) + "deg)" + (danach ? " " + danach : "");
  return { b, h: k };
}
/* Winkel, in dem die Knöpfe direkt am Telefon (ohne Glas) von Deinem Platz aus lesbar sind */
const direktWinkel = () => E().drehung + (E().spiegelX ? 180 : 0);

/* Was sieht man im Glas? Ergebnis als 2x2-Matrix; Einheitsmatrix = richtig lesbar */
function glasMatrix() {
  const grad = Math.PI / 180, r = (E().lage + E().drehung) * grad, c = Math.round(Math.cos(r)), s = Math.round(Math.sin(r));
  const x = E().spiegelX ? -1 : 1, y = E().spiegelY ? -1 : 1;
  return { a: c * x, b: -s * x, c: -s * y, d: -c * y };
}
function lageWaehlen(l) { Object.assign(E(), { lage: l, drehung: mod360(180 - l), spiegelX: true, spiegelY: false }); }
/* Umkehrung für „Passt“ im Testbild: aus der gefundenen Einstellung die Lage ableiten */
function lageAbleiten() {
  if (E().spiegelX !== E().spiegelY) E().lage = mod360(180 - E().drehung - (E().spiegelY ? 180 : 0));
}

/* ---------- Ansicht: Zettel ---------- */
let stelle = null;           // { id, anteil } – wo ein abgebrochener Lauf war
function zettelZeigen() {
  if ($("text").value !== skript().text) $("text").value = skript().text;
  $("umfang").textContent = umfangText(skript().text);
  $("btn-start").disabled = !skript().text.trim();
  $("btn-weiter").hidden = !(stelle && stelle.id === daten.aktiv);
  $("btn-schicken").disabled = !skript().text.trim();
  listeZeigen("liste-pc");
}
$("text").addEventListener("input", () => {
  const s = skript(); s.text = $("text").value; s.geaendert = Date.now(); stelle = null; merken(); zettelZeigen();
});
$("text").addEventListener("change", () => { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); });

/* ---------- Skripte ---------- */
function listeZeigen(wohin) {
  $(wohin).replaceChildren(...daten.skripte.slice().sort((a, b) => b.geaendert - a.geaendert).map(s => {
    const li = document.createElement("li"), auf = document.createElement("button"), b = document.createElement("b"), k = document.createElement("small"), weg = document.createElement("button");
    auf.type = weg.type = "button";
    auf.className = "oeffnen" + (s.id === daten.aktiv ? " aktiv" : "");
    b.textContent = (s.text.trim().split("\n")[0] || "Leeres Skript").slice(0, 80);
    k.textContent = umfangText(s.text);
    auf.append(b, k);
    auf.onclick = () => { daten.aktiv = s.id; merken(); $("dlg-skripte").close(); zettelZeigen(); $("text").scrollTop = 0; if (wohin === "liste-pc") $("text").focus(); };
    weg.className = "icon-btn weg"; weg.setAttribute("aria-label", "Löschen: " + b.textContent);
    weg.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
    weg.onclick = () => skriptLoeschen(s);
    li.append(auf, weg);
    return li;
  }));
}
function skriptLoeschen(s) {
  const vorher = daten.aktiv;
  daten.skripte = daten.skripte.filter(x => x !== s);
  let ersatz = null;
  if (!daten.skripte.length) daten.skripte.push(ersatz = neuesSkript(""));
  if (daten.aktiv === s.id) daten.aktiv = daten.skripte.slice().sort((a, b) => b.geaendert - a.geaendert)[0].id;
  merken(); $("dlg-skripte").close(); zettelZeigen();
  melden("Skript gelöscht.", "Zurückholen", () => {
    if (ersatz && !ersatz.text) daten.skripte = daten.skripte.filter(x => x !== ersatz);
    daten.skripte.push(s);
    if (vorher === s.id || !skript()) daten.aktiv = s.id;
    merken(); zettelZeigen();
  });
}
$("btn-skripte").onclick = () => { listeZeigen("liste"); $("dlg-skripte").showModal(); };
$("btn-skripte-zu").onclick = () => $("dlg-skripte").close();
$("dlg-skripte").onclick = e => { if (e.target === $("dlg-skripte")) $("dlg-skripte").close(); };
$("btn-neu").onclick = $("btn-neu-pc").onclick = () => {
  let s = daten.skripte.find(x => !x.text.trim());
  if (!s) daten.skripte.push(s = neuesSkript(""));
  s.geaendert = Date.now(); daten.aktiv = s.id; merken(); $("dlg-skripte").close(); zettelZeigen(); $("text").focus();
};

/* ---------- Vom PC aufs Handy: QR-Codes ----------
   Das Skript wird gepackt und in Teile zerlegt; der PC zeigt die Teile reihum, das Handy sammelt sie ein.
   Inhalt eines Codes: Adresse der App + "#s=" + Kennung.Teil.Anzahl.Daten. Gedacht ist das Lesen in der App. Die Adresse
   steht davor, damit es zur Not auch mit der Kamera-App geht (was hinter # steht, schickt der Browser nie an den Server). */
const JE_TEIL = 700, MAX_TEILE = 99, MAX_TEXT = 1e6, TEILE_SPEICHER = "blumreich-teleprompter-teile";
const kennung = t => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); };
const durch = (bytes, strom) => new Response(new Blob([bytes]).stream().pipeThrough(strom));

async function inTeile(s) {
  const gepackt = new Uint8Array(await durch(JSON.stringify({ i: s.id, t: s.text }), new CompressionStream("deflate-raw")).arrayBuffer());
  let roh = ""; for (const b of gepackt) roh += String.fromCharCode(b);
  const d = btoa(roh).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), n = Math.ceil(d.length / JE_TEIL);
  return Array.from({ length: n }, (_, i) => location.origin + location.pathname + "#s=" + [kennung(d), i + 1, n, d.slice(i * JE_TEIL, (i + 1) * JE_TEIL)].join("."));
}
/* Nimmt den Inhalt eines Codes an. Ergebnis: null = nicht von uns, sonst { von, habe, skript } (skript erst, wenn alles da ist) */
let sammlung = null;
async function teilAnnehmen(inhalt) {
  const m = /#s=([0-9a-z]+)\.(\d+)\.(\d+)\.([\w-]+)$/.exec(inhalt);
  if (!m) return null;
  const nr = +m[2], von = +m[3];
  if (nr < 1 || nr > von || von > MAX_TEILE) return null;
  if (!sammlung || sammlung.k !== m[1] || sammlung.von !== von) sammlung = { k: m[1], von, teile: {} };
  sammlung.teile[nr] = m[4];
  const habe = Object.keys(sammlung.teile).length;
  if (habe < von) return { von, habe };
  const d = Array.from({ length: von }, (_, i) => sammlung.teile[i + 1]).join(""); sammlung = null;
  try {
    if (kennung(d) !== m[1]) throw 0;
    const roh = Uint8Array.from(atob(d.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    const s = JSON.parse(await durch(roh, new DecompressionStream("deflate-raw")).text());
    if (typeof s.i !== "string" || typeof s.t !== "string" || s.t.length > MAX_TEXT) throw 0;
    return { von, habe, skript: s };
  } catch (e) { return { von, habe: 0 }; }
}
/* Dasselbe Skript wird ersetzt, außer es wurde am Handy selbst geändert: dann kommt die Fassung vom PC daneben */
function skriptUebernehmen({ i, t }) {
  let s = daten.skripte.find(x => x.vonPC === i && x.text === x.empfangen) || daten.skripte.find(x => x.id === i), wie = "Skript vom PC ist da.";
  if (s && s.text !== t && s.text !== s.empfangen) { s = null; wie = "Am Handy war das Skript geändert. Die Fassung vom PC liegt jetzt daneben."; }
  else if (s) wie = "Skript vom PC aktualisiert.";
  if (!s) { s = neuesSkript(""); if (!daten.skripte.some(x => x.id === i)) s.id = i; daten.skripte.push(s); }
  Object.assign(s, { text: t, empfangen: t, vonPC: i, geaendert: Date.now() });
  daten.aktiv = s.id; stelle = null; merken(); sichern(); zettelZeigen(); $("text").scrollTop = 0;
  melden(wie);
}

/* PC: zeigen */
let qrUhr = 0;
function qrMalen(feld) {
  const c = $("qr"), rand = 4, n = feld.length + 2 * rand, g = Math.max(1, Math.floor(960 / n)), x = c.getContext("2d");
  c.width = c.height = n * g; x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.width); x.fillStyle = "#000";
  feld.forEach((z, j) => z.forEach((an, i) => { if (an) x.fillRect((i + rand) * g, (j + rand) * g, g, g); }));
}
$("btn-schicken").onclick = async () => {
  sichern();
  let teile; try { teile = await inTeile(skript()); } catch (e) { melden("Dieser Browser kann das nicht. Nimm Chrome oder Edge in aktueller Fassung."); return; }
  if (teile.length > MAX_TEILE) { melden("Dieses Skript ist zu lang zum Schicken. Teil es auf zwei Skripte auf."); return; }
  const codes = teile.map(qrCode); let i = 0;
  const zeigen = () => { qrMalen(codes[i]); $("qr-teil").textContent = codes.length > 1 ? "Teil " + (i + 1) + " von " + codes.length + ". Die Codes wechseln von selbst, halt die Kamera einfach ruhig darauf." : ""; i = (i + 1) % codes.length; };
  clearInterval(qrUhr); zeigen(); if (codes.length > 1) qrUhr = setInterval(zeigen, 900);
  $("dlg-schicken").showModal();
};
$("dlg-schicken").addEventListener("close", () => clearInterval(qrUhr));
$("btn-schicken-zu").onclick = () => $("dlg-schicken").close();

/* Handy: lesen */
let kamera = null, scanLauf = 0;
async function scanOeffnen() {
  $("dlg-skripte").close();
  if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { melden("Hier kann die App keine Codes lesen. Scanne den Code mit der Kamera-App und öffne den Link in Chrome."); return; }
  history.pushState({ teil: "scan" }, "");
  const lauf = ++scanLauf, aktiv = () => lauf === scanLauf && !$("scan").hidden;
  sammlung = null; $("scan").hidden = false; $("scan-text").textContent = "Kamera startet …";
  try {
    const leser = new BarcodeDetector({ formats: ["qr_code"] });
    const k = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (!aktiv()) { k.getTracks().forEach(t => t.stop()); return; }
    kamera = k; const bild = $("scan-bild"); bild.srcObject = k; await bild.play();
    $("scan-text").textContent = "Halte die Kamera auf den Code am PC.";
    let pannen = 0;
    while (aktiv()) {
      let funde = [];
      try { funde = await leser.detect(bild); pannen = 0; } catch (e) { if (++pannen > 30) throw e; }
      for (const f of funde) {
        if (!aktiv()) return;
        const r = await teilAnnehmen(f.rawValue);
        if (!r || !aktiv()) continue;
        if (r.skript) { if (navigator.vibrate) navigator.vibrate(80); history.back(); skriptUebernehmen(r.skript); return; }
        $("scan-text").textContent = r.habe + " von " + r.von + " Teilen gelesen. Ruhig draufhalten.";
      }
      await new Promise(o => setTimeout(o, 60));
    }
  } catch (e) {
    if (!aktiv()) return;
    history.back();
    melden(e && e.name === "NotAllowedError" ? "Die Kamera ist für die App gesperrt. Erlaube sie in Chrome bei den Website-Einstellungen." : "Das Lesen mit der Kamera ging nicht. Probier es noch einmal.");
  }
}
function scanSchliessen() {
  scanLauf++; $("scan").hidden = true;
  if (kamera) { kamera.getTracks().forEach(t => t.stop()); kamera = null; $("scan-bild").srcObject = null; }
}
$("btn-holen").onclick = scanOeffnen;
$("scan-zu").onclick = () => history.back();
/* Notweg über die Kamera-App: jeder Code öffnet die App mit einem Teil in der Adresse, dazwischen merkt sich das Gerät die Teile */
async function ausAdresse() {
  if (!location.hash.startsWith("#s=")) return;
  const h = location.hash; history.replaceState(history.state, "", location.pathname);
  try { sammlung = JSON.parse(localStorage.getItem(TEILE_SPEICHER)); } catch (e) { sammlung = null; }
  const r = await teilAnnehmen(h);
  try { if (sammlung) localStorage.setItem(TEILE_SPEICHER, JSON.stringify(sammlung)); else localStorage.removeItem(TEILE_SPEICHER); } catch (e) { /* voll */ }
  if (r && r.skript) skriptUebernehmen(r.skript);
  else if (r) melden(r.habe + " von " + r.von + " Teilen gelesen. Scanne die übrigen Codes.");
}
addEventListener("hashchange", ausAdresse);

/* ---------- Meldung ---------- */
let meldeUhr = 0;
function melden(text, knopf, tun, bleibt) {
  const t = $("toast"), k = t.querySelector("button");
  clearTimeout(meldeUhr);
  t.querySelector("span").textContent = text;
  k.hidden = !knopf; k.textContent = knopf || "";
  k.onclick = () => { t.hidden = true; tun(); };
  t.hidden = false;
  if (!bleibt) meldeUhr = setTimeout(() => { t.hidden = true; }, 7000);
}

/* ---------- Einstellungen ---------- */
const LAGEN = [[270, "nach links"], [90, "nach rechts"], [180, "zu Dir"], [0, "zur Kamera"]];
for (const [w, name] of LAGEN) {
  const b = document.createElement("button");
  b.type = "button"; b.dataset.w = w; b.setAttribute("role", "radio");
  b.innerHTML = '<svg viewBox="0 0 64 84" aria-hidden="true"><text x="32" y="9">Kamera</text><g transform="rotate(' + w + ' 32 42)"><rect x="20" y="20" width="24" height="44" rx="4"/><path class="kante" d="M24 20h16"/></g><text x="32" y="82">Du</text></svg><span></span>';
  b.querySelector("span").textContent = name;
  b.onclick = () => { lageWaehlen(w); geaendert(); };
  $("lagen").append(b);
}
const wert = b => isNaN(b.dataset.w) ? b.dataset.w : +b.dataset.w;
for (const b of $("schrift").children) b.style.fontFamily = SCHRIFTEN[b.dataset.w];
function wahl(gruppe, setzen) {
  for (const b of $(gruppe).children) b.addEventListener("click", () => { setzen(wert(b)); geaendert(); });
}
/* Pfeiltasten in Auswahlgruppen */
for (const g of ["lagen", "drehung", "countdown", "schrift", "farbe"]) $(g).addEventListener("keydown", e => {
  const schritt = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], k = [...$(g).children], i = k.indexOf(document.activeElement);
  if (!schritt || i < 0) return;
  e.preventDefault(); const n = k[(i + schritt + k.length) % k.length]; n.focus(); n.click();
});
wahl("drehung", w => { E().drehung = w; });
wahl("countdown", w => { E().countdown = w; });
wahl("schrift", w => { E().schrift = w; });
wahl("farbe", w => { E().farbe = w; });
for (const k of ["spiegelX", "spiegelY", "fett"]) $(k).onchange = () => { E()[k] = $(k).checked; geaendert(); };
for (const k of ["tempo", "lesehoehe", "groesse", "zeile", "rand"]) $(k).oninput = () => { E()[k] = +$(k).value; geaendert(); };
function geaendert() { merken(); einstellungenZeigen(); }

function einstellungenZeigen() {
  const e = E();
  for (const [g, w] of [["lagen", e.lage], ["drehung", e.drehung], ["countdown", e.countdown], ["schrift", e.schrift], ["farbe", e.farbe]])
    for (const b of $(g).children) { const an = wert(b) === w; b.setAttribute("aria-checked", an); b.tabIndex = an ? 0 : -1; }
  $("spiegelX").checked = e.spiegelX; $("spiegelY").checked = e.spiegelY; $("fett").checked = e.fett;
  $("o-lesehoehe").textContent = e.lesehoehe + " % von oben";
  for (const k of ["tempo", "lesehoehe", "groesse", "zeile", "rand"]) $(k).value = e[k];
  $("o-tempo").textContent = e.tempo + " Wörter/Minute";
  $("o-groesse").textContent = e.groesse;
  $("o-zeile").textContent = e.zeile.toFixed(2).replace(".", ",");
  $("o-rand").textContent = e.rand + " %";
  schriftSetzen($("probe"), $("probe").clientWidth);
  vorschauZeigen();
}
function vorschauZeigen() {
  if ($("ansicht-einstellungen").hidden) return;
  const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height), klein = 142 / h;
  for (const [id, vor] of [["mini-telefon", ""], ["mini-glas", "scaleY(-1) rotate(" + E().lage + "deg)"]]) {
    const g = document.createElement("div"), f = document.createElement("div"), t = document.createElement("div");
    g.className = "geraet"; f.className = "flaeche";
    g.style.cssText = "width:" + w + "px;height:" + h + "px;transform:translate(-50%,-50%) scale(" + klein + ") " + vor;
    g.append(f); f.append(t); $(id).replaceChildren(g);
    const m = flaecheLegen(f, w, h, E().drehung, spiegelung());
    textFuellen(t, skript().text.trim() ? skript().text.slice(0, 600) : BEISPIEL);
    schriftSetzen(t, m.b);
    t.style.top = leseOben(m.h) + "px";
    const linie = document.createElement("div"); linie.className = "leselinie";
    linie.style.top = leseOben(m.h) + E().groesse * E().zeile + "px"; f.append(linie);
  }
  const g = glasMatrix(), gut = g.a === 1 && g.d === 1;
  $("urteil").className = "urteil " + (gut ? "gut" : "schlecht");
  $("urteil").textContent = gut ? "Passt: Im Glas ist der Text richtig zu lesen."
    : g.a * g.d - g.b * g.c < 0 ? "Im Glas steht der Text spiegelverkehrt." : "Im Glas ist der Text verdreht.";
}
function einstellungenOeffnen(auf) {
  $("ansicht-einstellungen").hidden = !auf; $("ansicht-zettel").hidden = auf;
  if (auf) { einstellungenZeigen(); scrollTo(0, 0); } else zettelZeigen();
}
$("btn-einstellungen").onclick = () => { history.pushState({ teil: "einstellungen" }, ""); einstellungenOeffnen(true); };
$("btn-zurueck").onclick = () => history.back();

/* ---------- Vollbild, Lage sperren, Display an ---------- */
let wach = null, wachGewollt = false;
async function wachBleiben() {
  if (!wachGewollt || wach || document.visibilityState !== "visible" || !("wakeLock" in navigator)) return;
  try {
    const w = await navigator.wakeLock.request("screen");
    if (!wachGewollt) { w.release(); return; }
    wach = w;
    w.addEventListener("release", () => { if (wach === w) wach = null; });
  } catch (e) { /* z. B. Energiesparmodus; beim nächsten Antippen neuer Versuch */ }
}
function wachEnde() { wachGewollt = false; if (wach) { wach.release(); wach = null; } }
let warVoll = false;          // ist die offene Bühne (oder das Testbild) schon im Vollbild gewesen?
const flaecheOffen = () => zustand !== "zu" || !$("test").hidden;
async function vollbildAn() {
  wachGewollt = true; warVoll = false; wachBleiben();
  try { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch (e) { /* geht auch ohne */ }
  if (!flaecheOffen()) { vollbildAus(); return; }   // inzwischen schon wieder geschlossen
  try { await screen.orientation.lock("portrait-primary"); } catch (e) { /* dann rechnet schirmWinkel() */ }
}
function vollbildAus() {
  wachEnde(); warVoll = false;
  try { screen.orientation.unlock(); } catch (e) { /* egal */ }
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

/* ---------- Bühne ---------- */
let zustand = "zu";           // zu, bereit, zaehlt, laeuft, pause, ende
let pos = 0, weg = 0, pxJeSek = 0, bild = 0, letzte = 0, countUhr = 0, zieht = false;

function zustandSetzen(z) {
  zustand = z;
  $("buehne").className = z === "laeuft" ? "laeuft" : z === "zaehlt" ? "zaehlt" : z === "ende" ? "still" : "";
  $("zahl").hidden = z !== "zaehlt";
  if (z !== "zaehlt") clearTimeout(countUhr);
  cancelAnimationFrame(bild);
  if (z === "laeuft") { letzte = 0; bild = requestAnimationFrame(schritt); }
  $("tafel-text").textContent = z === "pause" ? "Pause. Antippen zum Weiterlaufen." : "Antippen zum Starten.";
  $("tafel-tempo").textContent = E().tempo;
}
function buehneMessen() {
  const anteil = weg ? pos / weg : 0;
  const m = flaecheLegen($("spiegel"), innerWidth, innerHeight, E().drehung - schirmWinkel(), spiegelung());
  flaecheLegen($("direkt"), innerWidth, innerHeight, direktWinkel() - schirmWinkel());
  const l = $("lauf");
  schriftSetzen(l, m.b);
  l.style.top = leseOben(m.h) + "px";
  $("zahl").style.color = FARBEN[E().farbe];
  // Die Knöpfe liegen an Deiner Kante, das ist im Glas oben. Stehen sie dort der Lesezeile im Weg, wandern sie hinüber.
  const imGlas = E().spiegelX !== E().spiegelY;
  $("tafel").className = (imGlas ? E().lesehoehe < 38 : E().lesehoehe > 62) ? "drueben" : "";
  weg = Math.max(0, l.offsetHeight - E().groesse * E().zeile);
  pos = anteil * weg;
  tempoRechnen(); posZeigen();
}
/* Tempo in Wörtern je Minute: Leerzeilen zählen nicht mit und wirken dadurch als Sprechpause */
function tempoRechnen() {
  let hoehe = 0;
  for (const z of $("lauf").children) if (z.className !== "leer") hoehe += z.offsetHeight;
  pxJeSek = hoehe / (Math.max(1, woerter(skript().text)) / E().tempo * 60);
}
function posZeigen() { $("lauf").style.transform = "translate3d(0," + -pos + "px,0)"; }
function schritt(t) {
  if (zustand !== "laeuft") return;
  if (letzte && !zieht) pos += pxJeSek * Math.min(.1, (t - letzte) / 1000);
  letzte = t;
  if (pos >= weg && !zieht) { pos = weg; posZeigen(); zustandSetzen("ende"); return; }
  posZeigen();
  bild = requestAnimationFrame(schritt);
}
function buehneOeffnen(anteil) {
  sichern(); document.activeElement && document.activeElement.blur();
  $("toast").hidden = true;
  history.pushState({ teil: "buehne" }, "");
  textFuellen($("lauf"), skript().text);
  $("buehne").hidden = false;
  pos = 0; weg = 0; buehneMessen(); pos = weg * (anteil || 0); posZeigen();
  zustandSetzen(anteil ? "pause" : "bereit");
  vollbildAn();
}
function buehneSchliessen() {
  if (zustand === "zu") return;
  const anteil = weg ? pos / weg : 0;
  stelle = zustand !== "ende" && anteil > .01 && anteil < .99 ? { id: daten.aktiv, anteil } : null;
  zustandSetzen("zu"); $("buehne").hidden = true; vollbildAus(); sichern(); zettelZeigen();
}
function zaehlen(n) {
  if (n <= 0) { zustandSetzen("laeuft"); return; }
  $("zahl").textContent = n;
  countUhr = setTimeout(() => zaehlen(n - 1), 1000);
}
function antippen() {
  wachBleiben();
  if (!document.fullscreenElement) vollbildAn();
  if (zustand === "laeuft") zustandSetzen("pause");
  else if (zustand === "pause") zustandSetzen("laeuft");
  else if (zustand === "zaehlt") zustandSetzen("bereit");
  else if (zustand === "bereit") { zustandSetzen("zaehlt"); zaehlen(E().countdown); }
  else if (zustand === "ende") anfang();
}
function anfang() { pos = 0; posZeigen(); zustandSetzen("bereit"); }
function leseAendern(d) { E().lesehoehe = Math.min(75, Math.max(15, E().lesehoehe + d)); merken(); buehneMessen(); }
let hinweisUhr = 0;
function tempoAendern(d) {
  E().tempo = Math.min(260, Math.max(40, E().tempo + d)); merken(); tempoRechnen();
  $("tafel-tempo").textContent = E().tempo;
  if (zustand === "laeuft") {
    $("hinweis").textContent = "Tempo " + E().tempo; $("hinweis").hidden = false;
    clearTimeout(hinweisUhr); hinweisUhr = setTimeout(() => { $("hinweis").hidden = true; }, 900);
  }
}

/* Finger: tippen, in Leserichtung wischen (Tempo), quer dazu schieben (Text folgt dem Finger) */
let finger = null;
$("spiegel").parentNode.addEventListener("pointerdown", e => {
  if (finger || e.target.closest("#tafel")) return;
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY, art: "", pos, stufen: 0 };
  try { $("buehne").setPointerCapture(e.pointerId); } catch (f) { /* egal */ }
});
$("buehne").addEventListener("pointermove", e => {
  if (!finger || e.pointerId !== finger.id) return;
  const r = (E().drehung - schirmWinkel()) * Math.PI / 180, dx = e.clientX - finger.x, dy = e.clientY - finger.y;
  const u = (dx * Math.cos(r) + dy * Math.sin(r)) * (E().spiegelX ? -1 : 1);   // Weg in Leserichtung
  const v = (-dx * Math.sin(r) + dy * Math.cos(r)) * (E().spiegelY ? -1 : 1);  // Weg in Textrichtung nach unten
  if (!finger.art) {
    if (Math.hypot(dx, dy) < 14) return;
    finger.art = Math.abs(u) > Math.abs(v) ? "tempo" : zustand === "zaehlt" ? "nichts" : "schieben";
    zieht = finger.art === "schieben";
    if (zieht && zustand === "ende") zustandSetzen("pause");
  }
  if (finger.art === "tempo") {
    const s = Math.trunc(u / 32);
    if (s !== finger.stufen) { tempoAendern((s - finger.stufen) * 5); finger.stufen = s; }
  } else if (finger.art === "schieben") { pos = Math.min(weg, Math.max(0, finger.pos - v)); posZeigen(); }
});
function fingerWeg(e) {
  if (!finger || e.pointerId !== finger.id) return;
  const tipp = !finger.art && e.type === "pointerup";
  finger = null; zieht = false;
  if (tipp) antippen();
}
$("buehne").addEventListener("pointerup", fingerWeg);
$("buehne").addEventListener("pointercancel", fingerWeg);
$("buehne").addEventListener("contextmenu", e => e.preventDefault());
$("tafel").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  b.blur();
  ({ anfang, langsamer: () => tempoAendern(-5), schneller: () => tempoAendern(5), hoeher: () => leseAendern(-3), tiefer: () => leseAendern(3), ende: () => history.back() })[b.dataset.tun]();
});
document.addEventListener("keydown", e => {
  if (zustand === "zu" || (e.target.closest && e.target.closest("#tafel button") && (e.key === " " || e.key === "Enter"))) return;
  const tun = { " ": antippen, Enter: antippen, PageDown: antippen, ArrowRight: antippen, ArrowUp: () => tempoAendern(5), ArrowDown: () => tempoAendern(-5),
    PageUp: () => { pos = Math.max(0, pos - 3 * E().groesse * E().zeile); posZeigen(); if (zustand === "ende") zustandSetzen("pause"); },
    Home: anfang, Escape: () => history.back() }[e.key];
  if (tun && !(e.repeat && tun === antippen)) { e.preventDefault(); tun(); }
});

/* ---------- Testbild ---------- */
function testLegen() {
  const f = $("test-flaeche");
  flaecheLegen($("test-bild"), f.clientWidth, f.clientHeight, E().drehung - schirmWinkel(), spiegelung());
}
$("btn-testbild").onclick = () => { history.pushState({ teil: "test" }, ""); $("test").hidden = false; testLegen(); vollbildAn(); };
$("test-drehen").onclick = () => { E().drehung = mod360(E().drehung + 90); merken(); testLegen(); };
$("test-spiegeln").onclick = () => { E().spiegelX = !E().spiegelX; merken(); testLegen(); };
$("test-passt").onclick = () => { lageAbleiten(); merken(); history.back(); };
function testSchliessen() { if ($("test").hidden) return; $("test").hidden = true; vollbildAus(); einstellungenZeigen(); }

/* ---------- Zurück-Taste, Vollbild-Ende, Wechsel in andere Apps ---------- */
function teilZeigen(teil) {
  if (teil !== "buehne") buehneSchliessen();
  if (teil !== "test") testSchliessen();
  if (teil !== "scan") scanSchliessen();
  if (teil === "buehne" || teil === "test" || teil === "scan") { history.back(); return; }   // „Vorwärts“ dorthin gibt es nicht
  einstellungenOeffnen(teil === "einstellungen");
}
addEventListener("popstate", e => teilZeigen(e.state && e.state.teil));
document.addEventListener("fullscreenchange", () => {
  if (document.fullscreenElement) { warVoll = true; return; }
  // Die Zurück-Geste beendet am Telefon zuerst nur das Vollbild: dann auch Bühne oder Testbild schließen
  // (kurz warten, falls die Geste zusätzlich schon zurückgeblättert hat).
  setTimeout(() => {
    if (warVoll && !document.fullscreenElement && document.visibilityState === "visible" && flaecheOffen()) history.back();
  }, 200);
});
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    sichern();
    if (zustand === "laeuft") zustandSetzen("pause");
    if (zustand === "zaehlt") zustandSetzen("bereit");
    if (!$("scan").hidden) history.back();
  } else { wachBleiben(); if (anmeldung) anmeldung.update().catch(() => {}); }
});
addEventListener("pagehide", sichern);
function neuLegen() { if (zustand !== "zu") buehneMessen(); if (!$("test").hidden) testLegen(); }
addEventListener("resize", neuLegen);
if (screen.orientation) screen.orientation.addEventListener("change", neuLegen);
if (document.fonts) document.fonts.ready.then(neuLegen);
/* Chrome-Tab und installierte App teilen sich den Speicher: Änderungen der anderen Seite übernehmen */
addEventListener("storage", e => {
  if (e.key !== SPEICHER || offen || zustand !== "zu") return;
  daten = laden(); zettelZeigen(); if (!$("ansicht-einstellungen").hidden) einstellungenZeigen();
});

$("btn-start").onclick = () => buehneOeffnen(0);
$("btn-weiter").onclick = () => buehneOeffnen(stelle ? stelle.anteil : 0);

/* ---------- Installieren und Aktualisieren ---------- */
let frage = null;
const alsApp = matchMedia("(display-mode: standalone)").matches || matchMedia("(display-mode: fullscreen)").matches;
$("install-text").textContent = alsApp ? "Die App ist installiert und läuft auch ohne Internet." : matchMedia("(min-width:900px)").matches ? "In Chrome oder Edge: auf das Installieren-Symbol rechts in der Adresszeile klicken." : "In Chrome: Menü mit den drei Punkten, dann „Zum Startbildschirm hinzufügen“ und „Installieren“.";
addEventListener("beforeinstallprompt", e => { e.preventDefault(); frage = e; $("btn-install").hidden = false; });
$("btn-install").onclick = async () => { if (!frage) return; frage.prompt(); await frage.userChoice; frage = null; $("btn-install").hidden = true; };
addEventListener("appinstalled", () => { $("btn-install").hidden = true; $("install-text").textContent = "Installiert. Öffne sie ab jetzt über das Symbol am Startbildschirm."; });
$("fassung").textContent = "Fassung " + FASSUNG;

let anmeldung = null, neuLaden = false;
if ("serviceWorker" in navigator) {
  const anbieten = w => melden("Es gibt eine neue Fassung.", "Aktualisieren", () => { sichern(); neuLaden = true; w.postMessage("aktualisieren"); }, true);
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (neuLaden) { neuLaden = false; location.reload(); } });
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(r => {
    anmeldung = r;
    if (r.waiting && navigator.serviceWorker.controller) anbieten(r.waiting);
    r.addEventListener("updatefound", () => {
      const w = r.installing;
      w.addEventListener("statechange", () => { if (w.state === "installed" && navigator.serviceWorker.controller) anbieten(w); });
    });
  }).catch(() => { /* ohne Offline-Betrieb geht die App trotzdem */ });
}

/* ---------- Los ---------- */
history.replaceState(null, "");
zettelZeigen();
ausAdresse();
