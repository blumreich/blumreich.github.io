// Zettel-Inventur: Bestandsaufnahme der Zettel eines Betriebs plus geschätzte Zeitersparnis.
// Läuft komplett im Browser. Nichts wird verschickt; der Fortschritt liegt nur im localStorage dieses Browsers.
// Vorauswahl per Link: zettel-inventur.html?z=Auftragszettel&z=Lieferschein
(function(){
  var wurzel = document.getElementById("zi");
  if(!wurzel) return;

  /* ---------- Annahmen (bewusst vorsichtig, im Ergebnis unter „So rechnen wir“ offen gelegt) ---------- */
  var WOCHEN_JAHR = 46, TAGE_WOCHE = 5, WOCHEN_MONAT = 4.33;
  var SCHRITTE = [
    {k:"sch", t:"Ausfüllen oder schreiben",  s:"den Zettel selbst anlegen",                   f:.30},
    {k:"ab",  t:"Abschreiben",               s:"ins Excel, in die Rechnung, in den Kalender", f:.90},
    {k:"su",  t:"Suchen",                    s:"Wo ist der Zettel? Wer hat ihn?",             f:.80},
    {k:"we",  t:"Weitergeben und abstimmen", s:"Büro, Werkstatt, Chef, unterwegs",            f:.70},
    {k:"rf",  t:"Rückfragen und Fehler",     s:"„Wie ist da eigentlich der Stand?“",          f:.60}
  ];
  /* Startwerte je Zettelart: Menge, Einheit, Minuten je Schritt. Alles im Tool änderbar. */
  var VORSCHLAEGE = {
    "Auftragszettel":                {n:5, e:"t", m:{sch:4, ab:3, su:2, we:2, rf:3}},
    "Reparaturannahme":              {n:4, e:"t", m:{sch:5, ab:3, su:2, we:2, rf:3}},
    "Stundenzettel":                 {n:5, e:"w", m:{sch:5, ab:5, su:3, we:2, rf:3}},
    "Lieferschein":                  {n:3, e:"t", m:{sch:3, ab:3, su:3, we:2, rf:2}},
    "Materialliste / Bestellung":    {n:3, e:"w", m:{sch:10, ab:5, su:3, we:3, rf:5}},
    "Angebote":                      {n:3, e:"w", m:{sch:30, ab:10, su:5, we:5, rf:10}},
    "Terminplan an der Wand":        {n:5, e:"t", m:{sch:2, ab:3, su:2, we:3, rf:3}},
    "Urlaubsliste":                  {n:2, e:"m", m:{sch:5, ab:5, su:3, we:5, rf:5}},
    "Aufmaß und Notizen vor Ort":    {n:3, e:"w", m:{sch:20, ab:15, su:5, we:5, rf:10}},
    "Prüf- oder Übergabeprotokoll":  {n:3, e:"w", m:{sch:10, ab:5, su:3, we:3, rf:5}},
    "Excel-Liste offene Aufträge":   {n:1, e:"t", m:{sch:10, ab:5, su:5, we:5, rf:5}},
    "Werkzeug- oder Leihgeräteliste":{n:3, e:"w", m:{sch:2, ab:2, su:5, we:2, rf:3}}
  };
  var STANDARD = {n:3, e:"w", m:{sch:5, ab:3, su:3, we:3, rf:3}};
  var EINHEIT = [{k:"t",t:"pro Tag",w:TAGE_WOCHE},{k:"w",t:"pro Woche",w:1},{k:"m",t:"pro Monat",w:1/WOCHEN_MONAT}];
  var MENGEN = [1,2,3,4,5,6,8,10,12,15,20,25,30,40,50,75,100];
  var MINUTEN = [1,2,3,4,5,7,10,15,20,30,45,60,90,120];
  var MAIL = wurzel.getAttribute("data-mail") || "radlhias.tv@gmail.com";
  var KEY = "blumreich-zettel-inventur-v2";

  wurzel.innerHTML = '<div class="zi-oben"><div class="zi-fortschritt" aria-hidden="true"><i></i></div><button class="zi-zurueck" type="button">← Zurück</button></div><div class="zi-inhalt" aria-live="polite"></div>';
  var app = wurzel.querySelector(".zi-inhalt"), balken = wurzel.querySelector(".zi-fortschritt i"), zurueck = wurzel.querySelector(".zi-zurueck");
  var toastEl = document.createElement("div"); toastEl.className = "zi-toast"; toastEl.setAttribute("role","status"); document.body.appendChild(toastEl);

  var S = laden() || neu();
  vorauswahl();

  function neu(){ return {screen:"wahl", zettel:[], i:0, start:null, dauer:null, satz:""}; }
  function laden(){ try{ var x = JSON.parse(localStorage.getItem(KEY)); return x && x.screen && x.screen!=="start" ? x : null; }catch(e){ return null; } }
  function sichern(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];}); }
  function finde(name){ for(var j=0;j<S.zettel.length;j++) if(S.zettel[j].name.toLowerCase()===name.toLowerCase()) return j; return -1; }
  function neuerZettel(name){
    var v = VORSCHLAEGE[name] || STANDARD, m = {};
    for(var k in v.m) m[k] = v.m[k];
    return {name:name, n:v.n, e:v.e, m:m, an:{sch:true}};
  }
  function vorauswahl(){
    var q; try{ q = new URLSearchParams(location.search).getAll("z"); }catch(e){ q = []; }
    if(!q.length) return;
    if(S.screen==="ergebnis") S = neu();
    q.forEach(function(n){ n = String(n).trim().slice(0,40); if(n && finde(n)<0) S.zettel.push(neuerZettel(n)); });
    S.screen = "wahl"; if(!S.start) S.start = Date.now(); sichern();
  }
  function naechster(liste, wert, richtung){
    var i;
    if(richtung>0){ for(i=0;i<liste.length;i++) if(liste[i]>wert) return liste[i]; return liste[liste.length-1]; }
    for(i=liste.length-1;i>=0;i--) if(liste[i]<wert) return liste[i]; return liste[0];
  }

  /* ---------- Rechnen ---------- */
  function proWoche(z){ var e = EINHEIT.filter(function(x){return x.k===z.e;})[0]; return z.n * e.w; }
  function minutenJeStueck(z, nurErsparnis){ var s = 0; SCHRITTE.forEach(function(x){ if(z.an[x.k]) s += z.m[x.k] * (nurErsparnis ? x.f : 1); }); return s; }
  function jahr(z, nurErsparnis){ return proWoche(z) * WOCHEN_JAHR * minutenJeStueck(z, nurErsparnis); } /* Minuten pro Jahr */
  function summe(nurErsparnis){ return S.zettel.reduce(function(a,z){ return a + jahr(z, nurErsparnis); }, 0); }
  function zeitText(min){
    if(min < 1) return "unter 1 Min.";
    if(min < 60) return Math.round(min) + " Min.";
    var h = min/60;
    if(h < 10) return (Math.round(h*2)/2).toLocaleString("de-AT") + " Std.";
    if(h < 100) return Math.round(h) + " Std.";
    return (Math.round(h/5)*5).toLocaleString("de-AT") + " Std.";
  }
  function euroText(b){ return (Math.round(b/50)*50).toLocaleString("de-AT") + " €"; }
  function stufe(minJahr){ var h = minJahr/60; return h>=40?1:(h>=10?2:3); }
  var STUFE_TEXT = {1:"Hier steckt die meiste Zeit.", 2:"Lohnt einen zweiten Blick.", 3:"Ein guter Zettel. Lass ihn, wie er ist."};

  function gehe(screen, i){
    S.screen = screen; if(i!==undefined) S.i = i; sichern(); zeige();
    var r = wurzel.getBoundingClientRect();
    if(r.top < 0 || r.top > window.innerHeight*0.4) wurzel.scrollIntoView({behavior:"smooth", block:"start"});
  }
  function fortschritt(){
    var n = S.zettel.length, w = 4;
    if(S.screen==="frage") w = 12 + 82*(S.i/Math.max(n,1));
    else if(S.screen==="ergebnis") w = 100;
    balken.style.width = w + "%";
    zurueck.classList.toggle("an", S.screen==="frage");
  }
  function zeige(){ fortschritt(); ({wahl:wahlSeite, frage:frageSeite, ergebnis:ergebnisSeite})[S.screen](); }

  /* ---------- Schritt 1: Zettel wählen ---------- */
  function wahlSeite(){
    var alle = Object.keys(VORSCHLAEGE);
    S.zettel.forEach(function(z){ if(alle.indexOf(z.name)<0) alle.push(z.name); });
    app.innerHTML =
      '<div class="zi-screen">'+
      '<p class="zi-klein">Schritt 1 von 2</p>'+
      '<h2>Welche Zettel und Listen gibt es bei dir?</h2>'+
      '<p class="zi-text">Tipp alle an, die jemand regelmäßig in die Hand nimmt. Drei bis sechs reichen.</p>'+
      '<div class="zi-chips">'+ alle.map(function(n){
        return '<button type="button" class="zi-chip" aria-pressed="'+(finde(n)>=0)+'" data-n="'+esc(n)+'">'+esc(n)+'</button>'; }).join("") +'</div>'+
      '<form class="zi-eigen"><input maxlength="40" placeholder="Fehlt einer? Hier eintragen" aria-label="Eigenen Zettel hinzufügen"><button type="submit">Dazu</button></form>'+
      '<p class="zi-zaehler"></p>'+
      '<button class="zi-knopf zi-weiter" type="button">Weiter</button>'+
      '</div>';
    app.querySelector(".zi-chips").onclick = function(e){
      var b = e.target.closest(".zi-chip"); if(!b) return;
      if(!S.start) S.start = Date.now();
      var n = b.getAttribute("data-n"), j = finde(n);
      if(j>=0){ S.zettel.splice(j,1); b.setAttribute("aria-pressed","false"); }
      else { S.zettel.push(neuerZettel(n)); b.setAttribute("aria-pressed","true"); }
      sichern(); zaehlen();
    };
    app.querySelector(".zi-eigen").onsubmit = function(e){
      e.preventDefault();
      var n = this.querySelector("input").value.trim().replace(/\s+/g," ");
      if(!n) return;
      if(!S.start) S.start = Date.now();
      if(finde(n)<0){ S.zettel.push(neuerZettel(n)); sichern(); }
      wahlSeite(); app.querySelector(".zi-eigen input").focus();
    };
    app.querySelector(".zi-weiter").onclick = function(){ gehe("frage", 0); };
    zaehlen();
  }
  function zaehlen(){
    var n = S.zettel.length;
    app.querySelector(".zi-weiter").disabled = n===0;
    app.querySelector(".zi-zaehler").textContent = n===0 ? "Noch keiner ausgewählt." : (n===1 ? "1 Zettel ausgewählt." : n+" Zettel ausgewählt.") + (n>8 ? " Das dauert etwas länger, aber gern." : "");
  }

  /* ---------- Schritt 2: je Zettel Menge und Arbeitsschritte ---------- */
  function stepper(id, wert, einheit){
    return '<span class="zi-stepper" data-id="'+id+'"><button type="button" data-d="-1" aria-label="weniger">−</button><output>'+wert+'<small>'+einheit+'</small></output><button type="button" data-d="1" aria-label="mehr">+</button></span>';
  }
  function frageSeite(){
    var z = S.zettel[S.i], n = S.zettel.length, letzter = S.i===n-1;
    if(!z){ gehe("wahl"); return; }
    app.innerHTML =
      '<div class="zi-screen">'+
      '<p class="zi-klein">Schritt 2 von 2 · Zettel '+(S.i+1)+' von '+n+'</p>'+
      '<h2>'+esc(z.name)+'</h2>'+
      '<div class="zi-karte">'+
        '<p class="zi-frage">Wie viele davon gibt es? <span>Ungefähr reicht.</span></p>'+
        '<div class="zi-menge">'+ stepper("n", z.n, " Stück") +
          '<div class="zi-einheit">'+ EINHEIT.map(function(e){
            return '<button type="button" data-e="'+e.k+'" aria-pressed="'+(z.e===e.k)+'">'+e.t+'</button>'; }).join("") +'</div>'+
        '</div>'+
        '<div class="zi-trenn"></div>'+
        '<p class="zi-frage">Was gehört dazu? <span>Antippen, was stimmt. Minuten je Stück.</span></p>'+
        SCHRITTE.map(function(x){
          return '<div class="zi-schritt'+(z.an[x.k]?' an':'')+'" data-k="'+x.k+'">'+
            '<button type="button" class="zi-kopfz" aria-pressed="'+(!!z.an[x.k])+'"><span class="zi-box"></span><span><strong>'+x.t+'</strong><small>'+x.s+'</small></span></button>'+
            '<div class="zi-minuten"><span>Dauer je Stück</span>'+ stepper("m-"+x.k, z.m[x.k], " Min.") +'</div>'+
          '</div>'; }).join("")+
        '<p class="zi-zwischen"></p>'+
      '</div>'+
      '<button class="zi-knopf zi-weiter" type="button">'+(letzter?'Ergebnis zeigen':'Nächster Zettel')+'</button>'+
      '</div>';
    function zwischen(){
      var j = jahr(z, false);
      app.querySelector(".zi-zwischen").innerHTML = j>0
        ? 'Heute stecken in diesem Zettel etwa <b>'+zeitText(j/WOCHEN_JAHR)+' pro Woche</b>.'
        : 'Tipp mindestens einen Arbeitsschritt an.';
    }
    app.querySelector(".zi-karte").onclick = function(e){
      var b;
      if((b = e.target.closest(".zi-stepper button"))){
        var id = b.parentNode.getAttribute("data-id"), d = +b.getAttribute("data-d");
        if(id==="n"){ z.n = naechster(MENGEN, z.n, d); b.parentNode.querySelector("output").innerHTML = z.n+'<small> Stück</small>'; }
        else { var k = id.slice(2); z.m[k] = naechster(MINUTEN, z.m[k], d); b.parentNode.querySelector("output").innerHTML = z.m[k]+'<small> Min.</small>'; }
      } else if((b = e.target.closest(".zi-einheit button"))){
        z.e = b.getAttribute("data-e");
        [].forEach.call(b.parentNode.children, function(c){ c.setAttribute("aria-pressed", c===b); });
      } else if((b = e.target.closest(".zi-kopfz"))){
        var s = b.parentNode, k2 = s.getAttribute("data-k");
        z.an[k2] = !z.an[k2]; s.classList.toggle("an", !!z.an[k2]); b.setAttribute("aria-pressed", !!z.an[k2]);
      } else return;
      sichern(); zwischen();
    };
    zwischen();
    app.querySelector(".zi-weiter").onclick = function(){
      if(letzter){ S.dauer = S.start ? Date.now()-S.start : null; gehe("ergebnis"); }
      else gehe("frage", S.i+1);
    };
  }

  /* ---------- Ergebnis ---------- */
  function dauerText(ms){ var s = Math.max(1, Math.round(ms/1000)), m = Math.floor(s/60); s = s%60; return (m ? m+" Min. " : "") + s + " Sek."; }
  function sortiert(){ return S.zettel.slice().sort(function(a,b){ return jahr(b,true)-jahr(a,true); }); }

  function ergebnisSeite(){
    var l = sortiert(), sp = summe(true), heute = summe(false), top = l[0], topJ = jahr(top,true), max = topJ || 1;
    var teuer = l.filter(function(z){ return stufe(jahr(z,true))<3; });
    var kern = stufe(topJ)===1 ? 'Am meisten bringt der Zettel <strong>„'+esc(top.name)+'“</strong>.'
             : stufe(topJ)===2 ? 'Nichts brennt, aber <strong>„'+esc(top.name)+'“</strong> lohnt einen zweiten Blick.'
             : 'Ehrlich: Deine Zettel machen ihren Job gut. Da musst du nichts digitalisieren.';
    app.innerHTML =
      '<div class="zi-screen">'+
      '<div class="zi-geschafft"><div class="zi-haken"></div>'+
        '<h2>Geschafft. So schlimm war’s gar nicht, oder?</h2>'+
        (S.dauer ? '<span class="zi-zeit">Gebraucht: '+dauerText(S.dauer)+'</span>' : '')+
        '<p class="zi-text">'+kern+'</p></div>'+
      '<div class="zi-ersparnis">'+
        '<p class="zi-ueber">Mit einfachen digitalen Werkzeugen könntest du dir etwa sparen:</p>'+
        '<div class="zi-kacheln">'+
          '<div class="zi-kachel"><small>pro Tag</small><b>'+zeitText(sp/WOCHEN_JAHR/TAGE_WOCHE)+'</b></div>'+
          '<div class="zi-kachel"><small>pro Woche</small><b>'+zeitText(sp/WOCHEN_JAHR)+'</b></div>'+
          '<div class="zi-kachel"><small>pro Monat</small><b>'+zeitText(sp/12)+'</b></div>'+
          '<div class="zi-kachel zi-jahr"><small>pro Jahr</small><b>'+zeitText(sp)+'</b></div>'+
        '</div>'+
        '<p class="zi-heute">Heute stecken in diesen Zetteln etwa '+zeitText(heute)+' im Jahr.</p>'+
        '<label class="zi-euro">Was kostet dich eine Arbeitsstunde? <span><input class="zi-satz" inputmode="decimal" placeholder="z. B. 55" value="'+esc(S.satz)+'"> €</span> <output></output></label>'+
      '</div>'+
      '<div class="zi-liste">'+ l.map(function(z){
        var j = jahr(z,true), s = stufe(j);
        return '<div class="zi-zeile zi-st'+s+'"><span class="zi-name">'+esc(z.name)+'</span><span class="zi-wert">'+zeitText(j)+' / Jahr</span>'+
               '<span class="zi-balken"><i style="width:'+Math.max(2, j/max*100)+'%"></i></span><span class="zi-stufe">'+STUFE_TEXT[s]+'</span></div>'; }).join("") +
        '<details><summary>So rechnen wir</summary>'+
          '<p>Grobe Schätzung aus deinen Angaben, keine Zusage. Gerechnet mit '+WOCHEN_JAHR+' Arbeitswochen im Jahr und '+TAGE_WOCHE+' Arbeitstagen pro Woche. Ein Teil der Arbeit bleibt auch digital, deshalb zählt nur dieser Anteil als Ersparnis:</p>'+
          '<ul>'+ SCHRITTE.map(function(x){ return '<li>'+x.t+': '+Math.round(x.f*100)+' %</li>'; }).join("") +'</ul>'+
        '</details>'+
      '</div>'+
      (teuer.length ?
      '<div class="zi-check"><h2>Der <span>Zettel-Check</span></h2>'+
        '<p>Schauen wir uns '+(teuer.length===1?'diesen Zettel':'deine '+['','','zwei','drei'][Math.min(3,teuer.length)]+' teuersten Zettel')+' gemeinsam an? Dann wird aus der Schätzung eine echte Zahl.</p>'+
        '<ul><li>etwa 45 Minuten, kostenlos</li><li>bei dir im Betrieb oder per Video</li><li>du erklärst deinen Ablauf, ich höre zu</li><li>danach bekommst du eine Seite: So sähe das als einfaches Programm aus</li></ul>'+
        '<button class="zi-knopf zi-anfragen" type="button">Zettel-Check anfragen</button>'+
        '<button class="zi-knopf zi-zweit zi-kopieren" type="button">Ergebnis kopieren</button>'+
      '</div>'
      : '<button class="zi-knopf zi-zweit zi-kopieren" type="button">Ergebnis kopieren</button>')+
      '<p class="zi-privat">Deine Antworten bleiben auf deinem Gerät. Eine E-Mail geht nur raus, wenn du sie selbst absendest.</p>'+
      '<button class="zi-neu" type="button">Nochmal von vorne</button>'+
      '</div>';

    var satz = app.querySelector(".zi-satz"), out = app.querySelector(".zi-euro output");
    function euro(){
      var v = parseFloat(String(satz.value).replace(",", "."));
      S.satz = satz.value; sichern();
      out.textContent = v>0 ? "= etwa " + euroText(sp/60*v) + " im Jahr" : "";
    }
    satz.oninput = euro; euro();

    var a = app.querySelector(".zi-anfragen");
    if(a) a.onclick = function(){
      var body = "Hallo Mathias,\n\nich habe die Zettel-Inventur gemacht und hätte gern einen Zettel-Check.\n\n" + zusammenfassung() + "\nName / Betrieb:\nTelefon:\nAm besten erreichbar:\n";
      location.href = "mailto:"+MAIL+"?subject="+encodeURIComponent("Zettel-Check")+"&body="+encodeURIComponent(body);
    };
    app.querySelector(".zi-kopieren").onclick = function(){
      var t = "Meine Zettel-Inventur\n\n" + zusammenfassung();
      try{ navigator.clipboard.writeText(t).then(function(){ toast("Kopiert"); }, function(){ toast("Kopieren ging nicht"); }); }catch(e){ toast("Kopieren ging nicht"); }
    };
    app.querySelector(".zi-neu").onclick = function(){
      S = neu(); sichern();
      try{ if(location.search) history.replaceState(null, "", location.pathname); }catch(e){}
      gehe("wahl");
    };
  }
  function zusammenfassung(){
    var sp = summe(true);
    return "Mögliche Ersparnis (Schätzung): " + zeitText(sp/WOCHEN_JAHR) + " pro Woche, " + zeitText(sp) + " pro Jahr\n" +
           "Heutiger Aufwand: " + zeitText(summe(false)) + " pro Jahr\n\n" +
      sortiert().map(function(z){
        var e = EINHEIT.filter(function(x){return x.k===z.e;})[0];
        var f = SCHRITTE.filter(function(x){return z.an[x.k];}).map(function(x){return x.t.toLowerCase()+" "+z.m[x.k]+" Min.";});
        return "- " + z.name + ": " + z.n + " Stück " + e.t + "; " + f.join(", ") + " → spart etwa " + zeitText(jahr(z,true)) + " im Jahr";
      }).join("\n") + "\n";
  }
  var tt;
  function toast(t){ toastEl.textContent = t; toastEl.classList.add("an"); clearTimeout(tt); tt = setTimeout(function(){ toastEl.classList.remove("an"); }, 1800); }

  zurueck.onclick = function(){ if(S.screen==="frage"){ if(S.i>0) gehe("frage", S.i-1); else gehe("wahl"); } };
  zeige();
})();
