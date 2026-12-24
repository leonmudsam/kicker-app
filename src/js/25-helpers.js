// ╔═══ §10.3 ─── HELPERS (Achievement-Toasts, Utils) ───────────────────╗
// Zahl und Prozentzeichen bleiben in einer Zeile: „53 / % Sturm“ brach im
// Profil dazwischen um, und jede Stelle für sich zu flicken vergaß die nächste.
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])).replace(/(\d) %/g,'$1\u00a0%');}
// v9.15 PERF: memoisiert + Intl.DateTimeFormat wiederverwendet — toLocaleString
// baute den Formatter bei JEDEM Aufruf neu (läuft pro History-Zeile/Story).
const _dateStrFmt=new Intl.DateTimeFormat('de-DE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
const _dateStrMemo=new Map();
// Tag und Uhrzeit gehören dorthin, wo eine Partie allein steht: der Kopf
// ihres Blatts und die Frage vor dem Löschen. Eine Liste vieler Partien nennt
// den Tag (`datumFmt(…, 'tmx')`) [§C45]: die Uhrzeit je Zeile war eine Zahl
// mehr für eine Reihenfolge, die die Liste schon zeigt, und ohne Jahr stand
// ein August von vor drei Jahren wie der diesjährige da.
function dateStr(ts){
  const k=typeof ts==='string'?ts:+ts;
  let v=_dateStrMemo.get(k);
  if(v===undefined){
    v=_dateStrFmt.format(new Date(ts));
    if(_dateStrMemo.size>20000)_dateStrMemo.clear();
    _dateStrMemo.set(k,v);
  }
  return v;
}
// ── Ein Datum, ein Formatierer ──────────────────────────────────────
// `toLocaleDateString` mit Optionen baut bei jedem Aufruf einen neuen
// Formatierer. Im Feed läuft das je Karte mehrmals (Uhrzeit, Tageskopf,
// Datum im Satz): gemessen 16 ms für die Uhrzeit allein beim Öffnen. Dieselbe
// Ausgabe, einmal gebaut.
const _FMT_ARTEN = {uhr:{hour:'2-digit', minute:'2-digit'}, tm:{day:'2-digit', month:'2-digit'},
  tmj:{day:'2-digit', month:'2-digit', year:'2-digit'}, wt:{weekday:'long'}};
const _FMT = {};
// `tmx` ist ein Tag, den man in einem Satz nennt: ohne Jahr, wenn es das
// laufende ist, sonst mit. Mit den Jahren stand „Der letzte Sieg gegen Leon
// war am 15.03." da, und gemeint war ein März drei Jahre zuvor.
function datumFmt(when, art){
  const d = when instanceof Date ? when : new Date(when);
  if(art === 'tmx') art = d.getFullYear() === new Date().getFullYear() ? 'tm' : 'tmj';
  const f = _FMT[art] || (_FMT[art] = new Intl.DateTimeFormat('de-DE', _FMT_ARTEN[art]));
  return f.format(d);
}
// Ein Tag am Ende eines Satzes trägt dessen Punkt: „am 15.03." hat ihn
// schon, „am 15.03.27" nicht. Vorher stand „bis 21.06.." mit zweien da.
function tagImSatz(when){
  const t = datumFmt(when, 'tmx');
  return t.endsWith('.') ? t : t + '.';
}
// „am 11.11." über eine Partie vom selben Tag las sich, als läge sie Tage
// zurück: an einem Spieltag mit zwanzig Partien ist der letzte Sieg oft eine
// Stunde alt. Liegt `when` am Tag von `bezug`, nennt der Satz die Uhrzeit.
// Eine negative Zahl trägt das Minuszeichen, nicht den Bindestrich. Die
// Rangliste schrieb „-68" neben „−1 Tore" und „+31": der Bindestrich ist
// schmaler und sitzt tiefer, die Spalte stand schief, und eine Zahl las
// sich wie ein Gedankenstrich davor.
function mitMinus(n){
  return n < 0 ? '\u2212' + Math.abs(n) : String(n);
}
// Eine Zahl mit Richtung: „+8", „−8" und bei Gleichstand „±0". Die Regel
// stand an vierzig Stellen ausgeschrieben, und an der Hälfte war Null ein
// Plus: der Direkte Vergleich sagte „±0", das Duo darunter „+0". `n` sind
// die Stellen nach dem Komma; was gerundet Null ist, ist Null.
function mitVorz(v, n = 0){
  const b = komma(Math.abs(v), n);
  return (/[1-9]/.test(b) ? (v > 0 ? '+' : '\u2212') : '\u00b1') + b;
}
// Dazu die Farbe: Grün, Rot, und Null hat keine.
const vorzTon = (v, auf = 'pos', ab = 'neg') => v > 0 ? auf : v < 0 ? ab : '';
function wannImSatz(when, bezug){
  if(bezug != null && tagKey(when) === tagKey(bezug)) return `am selben Tag um ${datumFmt(when, 'uhr')} Uhr.`;
  return 'am ' + tagImSatz(when);
}
// ── Eine Dezimalzahl trägt hier ein Komma ───────────────────────────
// Die Oberfläche schreibt „6,9 Gegentore", die Fun Facts schrieben „6.9" —
// acht Stellen mit `toFixed(1)` und ein Punkt mitten im deutschen Satz.
// Eine Stelle für alle, damit es nicht wieder auseinanderläuft [§C27].
function komma(v, n){
  const z = Number(v);
  return (isFinite(z) ? z : 0).toFixed(n == null ? 1 : n).replace('.', ',');
}
// ── Eine lange Zahl trägt Tausenderpunkte ───────────────────────────
// Die Fun Facts setzen ihre Zahlen roh in den Satz, und mit den Jahren
// wurden sie fünfstellig: „82820 Tore in 5152 Partien", „22673 Tore" im
// Jahresrückblick. Ab fünf Stellen gruppiert, wie die Norm es verlangt;
// vierstellige bleiben, wie sie sind, und eine Zahl hinter Komma, Punkt
// oder Buchstabe ist keine eigene.
function tausender(text){
  return String(text == null ? '' : text).replace(/(^|[^\d.,\w])(\d{5,})(?!\d)/g,
    (m, vor, z) => vor + _spZahl(Number(z)));
}
// Der Stand aus Sicht einer Seite: ihre Tore zuerst. Ohne zweites Argument
// die der Sieger. Gespeichert ist er in der Reihenfolge der Eingabe (Team A
// zuerst), und neun Stellen schrieben ihn so ab, während zwei andere ihn
// selbst umdrehten [§C27]: „Stefan & Martin 8:10" in der Liste der
// Überraschungen, und im Duo-Blatt stand neben einem roten Kreuz „10 : 8".
function standFuer(m, gewonnen = true){
  const s = m.winner === 'B' ? [m.score_b, m.score_a] : [m.score_a, m.score_b];
  return gewonnen ? s[0] + ':' + s[1] : s[1] + ':' + s[0];
}
// ── Nie ein Rest von eins ───────────────────────────────────────────
// Eine Zeile „und 1 weitere" ist so hoch wie der Eintrag, den sie zählt, und
// sagt weniger: unter einer Tafel-Karte stand sie da, wo der Anlass selbst
// hätte stehen können. Bleibt nach `zeige` genau ein Eintrag aus `alle`
// übrig, kommt er dazu; erst ab zwei zählt eine Zeile den Rest.
function mitEinzelRest(zeige, alle){
  if(alle.length - zeige.length !== 1) return zeige;
  const da = new Set(zeige);
  return zeige.concat(alle.filter(x => !da.has(x)));
}
// Der Satz eines leeren Zustands steht ohne Schlusspunkt und mit der Zahl
// als Ziffer, wie die Zeile einer Liste: vier von siebzehn endeten auf
// einen Punkt, und „mit zwei gemeinsamen Partien" stand neben „mit 4".
function emptyState(e,t){
  // Wenn 'e' ein Icon-Name aus ICONS ist → SVG rendern; sonst als Text/Emoji belassen
  const inner = icPfad(e) ? `<div class="ee svg-ic">${svgI(e)}</div>` : `<div class="ee">${e}</div>`;
  return `<div class="leerstand">${inner}${t}</div>`;
}

// ── Die Erklärkarte [§C27] ───────────────────────────────────────────
// Oben in jedem Reiter und Unterreiter steht, was hier zu sehen ist und wie
// es entsteht: Zeichen, Titel, ein, zwei Sätze. Ohne sie erfuhr, wer neu
// dazukam, nicht, wozu Positionen, Rekorde oder Chronik da sind, und in
// einer leeren Liga stand nur „Noch keine Partien" — eine leere Fläche liest
// sich als Fehler. Die Karte steht in der leeren wie in der laufenden Liga.
//   ic     Zeichen aus ICONS
//   titel  was die Ansicht ist; zugleich der Schlüssel, unter dem die Karte
//          geschlossen bleibt
//   satz   was hier erscheint und wie es entsteht (Markup erlaubt)
//   ersatz steht, wo die Karte der einzige Inhalt einer leeren Ansicht war:
//          nach dem Schließen die kurze Zeile des leeren Zustands statt
//          einer leeren Fläche
// Die Sätze sind feste Texte aus dem Code, keine Eingaben; nur der Titel
// wird maskiert, weil er auch im Attribut steht.
// Das Kreuz schließt die Karte auf diesem Gerät, in allen Reitern und nach
// jedem Neuladen. Gemerkt wird der Titel, nicht der Text: ein umformulierter
// Satz holt eine geschlossene Karte nicht zurück. Fehlt der Speicher des
// Geräts (privates Fenster, gesperrt), erscheint die Karte wieder, mehr
// nicht. Gelesen wird er einmal je Start, nicht bei jedem Zeichnen; die
// Einstellungen holen alle Karten zurück.
const HINWEISE_WEG_LS = 'kicker_hinweise_weg_v1';
let _hinweiseWeg = null;
function hinweiseWeg(){
  if(!_hinweiseWeg){
    try{
      const a = JSON.parse(localStorage.getItem(HINWEISE_WEG_LS) || '[]');
      _hinweiseWeg = new Set(Array.isArray(a) ? a.filter(x => typeof x === 'string') : []);
    }catch(e){ _hinweiseWeg = new Set(); }
  }
  return _hinweiseWeg;
}
function _hinweiseSpeichern(){
  try{
    if(_hinweiseWeg && _hinweiseWeg.size) localStorage.setItem(HINWEISE_WEG_LS, JSON.stringify([..._hinweiseWeg]));
    else localStorage.removeItem(HINWEISE_WEG_LS);
  }catch(e){}
}
function vorschauHtml(ic, titel, satz, ersatz){
  if(hinweiseWeg().has(titel)) return ersatz || '';
  return `<div class="erklaer" data-hinweis="${esc(titel)}">
    <button type="button" class="ek-zu" data-hinweis-zu aria-label="Hinweis schließen">${svgI('x')}</button>
    <div class="ek-kopf"><span class="ek-ic">${svgI(ic)}</span><b>${esc(titel)}</b></div>
    ${satz ? `<p class="ek-satz">${satz}</p>` : ''}${ersatz ? `<template>${ersatz}</template>` : ''}
  </div>`;
}
// Ein Zuhörer für alle Karten: sie stehen in jedem Reiter und Unterreiter,
// und ein Binden je Zeichnen hätte jede Ansicht einzeln kennen müssen.
// Geschlossen wird an Ort und Stelle, ohne die Ansicht neu zu zeichnen —
// ein Neuzeichnen setzte die Liste an den Anfang zurück; das nächste
// Zeichnen lässt die Karte von selbst weg. Ohne Bewegung [§C43] geht sie
// sofort, sonst in 200 ms.
if(typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', e => {
  const zu = e.target && e.target.closest && e.target.closest('[data-hinweis-zu]');
  if(!zu) return;
  e.preventDefault(); e.stopPropagation();
  const karte = zu.closest('.erklaer');
  if(!karte) return;
  hinweiseWeg().add(karte.dataset.hinweis);
  _hinweiseSpeichern();
  // Dieselbe Karte steht unter Saison, Tag und Spieler wie Teams: alle
  // gleichen gehen mit.
  document.querySelectorAll('.erklaer[data-hinweis]').forEach(k => {
    if(k.dataset.hinweis !== karte.dataset.hinweis) return;
    const ers = k.querySelector(':scope > template');
    const ende = () => { if(!k.isConnected) return; if(ers) k.replaceWith(ers.content.cloneNode(true)); else k.remove(); };
    if(k !== karte || matchMedia('(prefers-reduced-motion: reduce)').matches){ ende(); return; }
    k.classList.add('weg');
    setTimeout(ende, 200);
  });
});
// Die Karten der Reiter, an einer Stelle: der Titel ist der Schlüssel, und
// zwei Ansichten mit derselben Karte schließen sie gemeinsam.
const ERKLAERKARTEN = {
  // Jede Karte einer Liste sagt in derselben Reihenfolge: was der Reiter
  // zeigt; ab wann etwas zählt, die Schwelle fett; was ein Tippen zeigt oder
  // öffnet, immer als eigener Satz „Ein Tippen …"; höchstens ein Satz mehr.
  // Vorher nannte nur die Rekorde-Karte ihre Schwelle fett, die Chronik
  // dieselbe Art Schwelle nicht, die Duos sie als Wort („zwei"), und ein
  // Tippen stand einmal am Satzende, einmal nach einem Doppelpunkt und
  // meist gar nicht — wer zwei Karten nebeneinander las, suchte einen
  // Unterschied, den es nicht gab. Die Chronik-Karte versprach, ein Tippen
  // öffne den Eintrag; es öffnet den Monat.
  liga:      ['chartBar', 'Die Liga', () =>
    `Die Rangliste der Saison, der Woche, des Spieltags oder der ganzen Laufbahn. Ein Tippen öffnet das Profil. Jede Partie verändert die Elo der vier Spieler. Ein Sieg gegen Stärkere bringt mehr als einer gegen Schwächere. Mit jedem Monat beginnt die Elo neu.`],
  ligaDuos:  ['handshake', 'Die Duos der Saison', () =>
    `Die Duos der Saison, geordnet nach der Elo aus ihren gemeinsamen Partien. Ein Duo zählt ab <b>${DUOS_SAISON_AB} gemeinsamen Partien</b>. Ein Tippen öffnet die gemeinsame Bilanz.`],
  tafel:     ['temple', 'Die Ewige Tafel', () =>
    `Die Liga über alle Saisons, geordnet nach der <b>Karriere-Elo</b>. Sie ist der Schnitt der Elo am Ende jeder Saison. Ein Tippen öffnet das Profil. Darüber stehen die Titel und Bestwerte der Liga.`],
  positionen:['posSturm', 'Sturm und Abwehr', () =>
    `Wer im Sturm und wer in der Abwehr am stärksten ist. Ein Tippen öffnet das Profil. In den Wert zählen die Siegquote auf der Position, die Tore, die Stärke von Partner und Gegnern und wie oft jemand dort spielt.`],
  // „Awards" und nicht „Auszeichnungen": Auszeichnungen heißen in Profil
  // und Prestige die Abzeichen des Katalogs, Awards die Wertungen eines
  // Zeitraums. Die Karte nannte die Awards „Auszeichnungen".
  awards:    ['trophy', 'Die Awards', () =>
    `Wer in der gewählten Saison oder Woche in einer Wertung vorn liegt. Ein Tippen zeigt die ersten drei und den Verlauf. Weiter unten stehen die Wertungen, die niemand gern gewinnt.`],
  rekorde:   ['rekord', 'Die Liga-Rekorde', () =>
    // Das Tor der Liga steht im Satz: in einer neuen Liga war der Reiter
    // leer, und nichts sagte, ab wann sich das ändert.
    `Die Bestwerte über alle Saisons. Es gibt sie, sobald die Liga <b>${CHRON_MIN_GAMES} Partien</b> gespielt hat. Ein Tippen zeigt, wie gezählt wird. Wer einen Rekord übertrifft, löst den bisherigen Halter ab.`],
  chronik:   ['scroll', 'Die Chronik', () =>
    `Was jemand in einem Monat besonders gemacht hat. Dabei ist, wer mindestens <b>${CHRONIK_MIN_SPIELE} Partien im Monat</b> spielt. Ein Tippen öffnet alles, was der Spieler in dem Monat hält. Der <b>Monat</b> oben zeigt alle Spieler, eine <b>Stufe</b> hebt ihre Felder hervor.`],
  teams:     ['handshake', 'Die Duos der Liga', () =>
    `Die Duos über alle Saisons. Es zählen nur die gemeinsamen Partien. Ein Duo zählt ab <b>${DUOS_AB} gemeinsamen Partien</b>. Ein Tippen öffnet die gemeinsame Bilanz.`],
  verlauf:   ['verlauf', 'Der Verlauf', () =>
    `Alle Partien der Liga, die neueste zuerst. Ein Tippen zeigt, wie sich die Elo der vier Spieler verändert hat und warum.`],
  eingabe:   ['edit', 'Eine Partie eintragen', () =>
    `Vier Spieler, ihre Positionen und die Tore beider Teams. Nach dem Speichern steht die Partie im Verlauf und in den News, und die Elo ist neu.`],
  formel:    ['neuRechnen', 'Die Elo-Formel', () =>
    `Die Regler bestimmen, wie stark eine Partie die Elo verändert. Eine Änderung gilt nur für <b>neue Partien</b>.`],
};
// Die Karte eines Reiters. Mit `leer` ist sie der einzige Inhalt einer
// leeren Ansicht und lässt nach dem Schließen die Zeile `leer` stehen; der
// Aufrufer zeichnet `leer` dann nicht noch einmal.
function erklaerKarte(key, leer){
  const k = ERKLAERKARTEN[key];
  return k ? vorschauHtml(k[0], k[1], k[2](), leer) : (leer || '');
}

// ── Die Hilfe eines Reiters [§C27] ───────────────────────────────────
// Ein kleines „?" neben der Überschrift öffnet ein Blatt: wie der Reiter
// funktioniert und wie seine Werte zustande kommen — nicht, was Tischkicker
// ist; das weiß, wer die App öffnet. Die Erklärung steht hinter dem Knopf
// statt als Absatz über der Liste, die sonst jeder bei jedem Öffnen
// wegscrollen müsste. Die Positionen hatten als einzige einen solchen
// Knopf, mit einem „i" und einer eigenen Funktion; alle Reiter teilen ihn.
// Der Titel eines Blatts ist der Titel der Erklärkarte desselben Reiters;
// „Neue Partie" und „Eine Partie eintragen" lasen sich als zwei Dinge.
// Dieselbe Schwelle steht hier wie dort fett und aus derselben Konstante.
const HILFE = {
  liga: {titel:'Die Liga', absaetze:[
    () => `<b>Saison</b> ist der laufende Monat. Zu Beginn starten alle mit derselben Elo. <b>Woche</b> geht von Montag bis Sonntag. Einen Player of the Week gibt es ab dem <b>${WOCHE_MIN_SPIELTAGE}. Spieltag</b>. <b>Tag</b> zeigt den Spieltag, <b>Gesamt</b> die Ewige Tafel über alle Saisons.`,
    // Die Karriere-Elo stand nur als Name in der Hilfe; wie sie entsteht,
    // stand allein im Kommentar der Engine (_eloErgebnis), und die Tafel
    // las sich wie die Elo von heute.
    'Die <b>Karriere-Elo</b> ist der Schnitt der Elo am Ende jeder Saison. Ein Monat mit vielen Partien zählt dabei mehr als einer mit wenigen. Die laufende Saison zählt mit dem Stand von heute.',
    'Jede Partie verändert die Elo der vier Spieler. Ein Sieg gegen Stärkere bringt mehr, eine Niederlage gegen Schwächere kostet mehr.',
    // Die Leiste steht nur in Gesamt (metrikLeisteHtml); der Satz klang,
    // als sortiere sie auch Saison, Woche und Tag.
    '<b>Spieler</b> und <b>Teams</b> wechseln zwischen Einzelnen und Duos. In <b>Gesamt</b> lässt sich die Liste auch nach Siegquote, Torbilanz, Prestige und Partien ordnen. Ein Tippen auf einen Namen öffnet das Profil.',
    'Eine neue Partie kommt über das Plus unten rechts dazu.']},
  positionen: {titel:'Sturm und Abwehr', absaetze:[
    'Zwei Ranglisten über alle Saisons: wer im Sturm und wer in der Abwehr am stärksten ist.',
    'In den Wert zählen die <b>Siegquote</b> auf der Position, die <b>Tore</b> (im Sturm die eigenen, in der Abwehr die Gegentore), die <b>Stärke</b> von Partner und Gegnern und wie <b>oft</b> jemand dort spielt.',
    '<b>▲</b> heißt: gewinnt dort mehr, als die Elo erwarten lässt. <b>▼</b> heißt: weniger.',
    // Die Rollen-Landkarte rechnet seit dem Positionsprofil [§C44] nicht mehr
    // mit diesem Wert; der Absatz nannte nur das Profil und ließ glauben, die
    // Landkarte darüber kreuze die beiden Ranglisten.
    'Auf welcher Position jemand selbst besser ist, zeigen das Profil und die Rollen-Landkarte über der Liste.']},
  awards: {titel:'Awards, Rekorde, Chronik', absaetze:[
    '<b>Awards</b> gelten für eine Saison oder eine Woche. Ein Tippen zeigt die ersten drei und den Verlauf.',
    () => `<b>Rekorde</b> sind die Bestwerte über alle Saisons. Es gibt sie, sobald die Liga <b>${CHRON_MIN_GAMES} Partien</b> gespielt hat. Wer einen Rekord übertrifft, löst den bisherigen Halter ab.`,
    // Kein Etikett mit Doppelpunkt: „Chronik: jeder Monat …" war der
    // einzige Absatz, der so anfing.
    () => `Die <b>Chronik</b> hält fest, was jemand in einem Monat besonders gemacht hat. Dabei ist, wer mindestens <b>${CHRONIK_MIN_SPIELE} Partien im Monat</b> spielt.`,
    'Auszeichnungen, Chronik und Rekorde bringen <b>Prestige</b>. Mit dem Prestige steigt das <b>Insignium</b>, das Zeichen am Profilbild.']},
  teams: {titel:'Die Duos der Liga', absaetze:[
    () => `Alle Duos ab <b>${DUOS_AB} gemeinsamen Partien</b>, geordnet nach Siegquote, Torbilanz oder Elo. <b>Schlechteste</b> dreht die Reihenfolge um.`,
    // Das Netz färbt nach der Leistung gegen die Erwartung, nicht nach der
    // Siegquote; der Satz sagte nur „wie oft", und Grün und Rot blieben
    // ohne Erklärung.
    'Ein Tippen auf ein Duo öffnet die gemeinsame Bilanz mit Partien, Elo und der besseren Aufstellung. Das Netz der Duos zeigt, wer wie oft zusammen spielt. Grün heißt besser, Rot schlechter, als die Elo erwarten lässt.']},
  verlauf: {titel:'Der Verlauf', absaetze:[
    'Alle Partien, die neueste zuerst. Oben lässt sich ein Spieler auswählen.',
    'Ein Tippen auf eine Partie zeigt, wie sich die Elo der vier Spieler verändert hat und warum. Dort lässt sie sich auch bearbeiten oder löschen.']},
  eingabe: {titel:'Eine Partie eintragen', absaetze:[
    'Vier Spieler wählen, zwei je Team, einer im Sturm und einer in der Abwehr.',
    'Dann die Tore beider Teams eintragen. Die Vorschau zeigt schon vor dem Speichern, wie sich die Elo ändert.']},
  formel: {titel:'Die Elo-Formel', absaetze:[
    'Die Regler bestimmen, wie stark eine Partie die Elo verändert. Was jeder tut, steht unter „So wirken die Regler“.',
    'Eine Änderung gilt nur für <b>neue Partien</b>. „Alle Partien neu berechnen“ ändert auch die alten.',
    'Sicherung und Export speichern eine Kopie der Liga als Datei.']},
};
function hilfeKnopf(key){
  const h = HILFE[key];
  return h ? `<button class="kopf-info" type="button" data-hilfe="${key}" aria-label="So funktioniert ${esc(h.titel.replace(/^(Die|Der|Eine) /, w => w.toLowerCase()))}">${svgI('frage')}</button>` : '';
}
function zeigeHilfe(key){
  const h = HILFE[key]; if(!h) return;
  openSheet(blattKopfHtml({ic:'frage', titel:h.titel, unter:'So funktioniert es'})
    + `<div class="pos-info">${h.absaetze.map(a => `<p>${typeof a === 'function' ? a() : a}</p>`).join('')}</div>`);
}
// ── Der Hinweis [§C27] ───────────────────────────────────────────────
// Ein Balken in voller Farbe mit einem Satz: grün hieß „gespeichert", rot
// „Fehler", und alles andere stand weiß da — auch „Berechne neu…", das
// gerade noch läuft. Jetzt trägt er seine Rolle als Zeichenkachel [§C25],
// eine zweite Zeile mit der Wirkung und, wo es eine gibt, eine Aktion.
//   kind   'ok' | true (Fehler) | 'info' | nichts (läuft noch)
//   o.sub  die zweite Zeile, o.aktion {label, fn}, o.ms die Standzeit
let tt;
const TOAST_ROLLE = {ok:['check','gruen'], err:['x','rot'], info:['info',''], lauf:['hourglass','']};
function toast(msg, kind, o){
  o = o || {};
  const rolle = kind === true ? 'err' : (TOAST_ROLLE[kind] ? kind : 'lauf');
  let t = document.querySelector('.toast');
  if(!t){ t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  const [ic, ton] = TOAST_ROLLE[rolle];
  t.innerHTML = zkHtml(ic, 'k', ton) + '<span class="toast-tx"><b></b><span></span></span>';
  t.querySelector('b').textContent = msg;
  const sub = t.querySelector('.toast-tx span');
  if(o.sub) sub.textContent = o.sub; else sub.remove();
  if(o.aktion){
    const k = document.createElement('button');
    k.className = 'toast-akt'; k.type = 'button'; k.textContent = o.aktion.label;
    k.onclick = () => { t.classList.remove('show'); clearTimeout(tt); o.aktion.fn(); };
    t.appendChild(k);
    // Wie lange „Rückgängig" noch gilt, sagt eine Linie, die abläuft: der
    // Hinweis verschwand sonst unter dem Finger.
    const zeit = document.createElement('i');
    zeit.className = 'toast-zeit'; zeit.setAttribute('aria-hidden', 'true');
    zeit.style.setProperty('--tz', (o.ms || 6000) + 'ms');
    t.appendChild(zeit);
  }
  t.className = 'toast ' + rolle + (o.aktion ? ' mit-akt' : '');
  void t.offsetWidth; t.classList.add('show');
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), o.ms || (o.aktion ? 6000 : 2400));
}

// ── Die Bestätigung [§C27] ───────────────────────────────────────────
// Vier Stellen fragten mit `confirm()` — einem Fenster des Browsers, das
// die App nicht gestalten kann, das auf dem Telefon „Seite sagt" darüber
// schreibt und bei dem der zerstörende Knopf „OK" heißt. Der Dialog nennt,
// was verloren geht, der sichere Knopf steht links, der zerstörende rechts
// und rot. Er liegt über einem offenen Blatt und nicht darin.
//   o.feld  {typ, platz, falsch, pruef}: ein Textfeld, und „ja" gilt erst,
//           wenn `pruef(wert)` zustimmt; sonst steht `falsch` darunter.
function bestaetigen(o){
  return new Promise(fertig => {
    const bg = document.createElement('div');
    bg.className = 'dlg-bg';
    bg.innerHTML = `<div class="dlg" role="alertdialog" aria-modal="true">
      ${zkHtml(o.ic || 'alert', 'g', o.gefahr ? 'rot' : '')}
      <h4></h4><p></p>${o.feld ? `<input class="text-in" type="${o.feld.typ}" placeholder="${esc(o.feld.platz)}"
        aria-label="${esc(o.feld.platz)}" autocomplete="off"><div class="dlg-fehler" role="alert"></div>` : ''}
      <div class="blatt-fuss"><button type="button" class="btn ghost" data-dlg="0"></button>
        <button type="button" class="btn ${o.gefahr ? 'gefahr' : ''}" data-dlg="1"></button></div></div>`;
    bg.querySelector('h4').textContent = o.titel;
    bg.querySelector('p').textContent = o.text || '';
    bg.querySelector('[data-dlg="0"]').textContent = o.nein || 'Abbrechen';
    bg.querySelector('[data-dlg="1"]').textContent = o.ja || 'Bestätigen';
    const zu = ja => { bg.classList.remove('show'); setTimeout(() => bg.remove(), 200); _zurueckAbgleichen(); fertig(ja); };
    bg.onclick = e => { if(e.target === bg) zu(false); };
    const feld = bg.querySelector('input'), fehler = bg.querySelector('.dlg-fehler');
    const ja = async () => {
      if(feld && !await o.feld.pruef(feld.value)){ fehler.textContent = o.feld.falsch; feld.value = ''; feld.focus(); return; }
      zu(true);
    };
    bg.querySelector('[data-dlg="0"]').onclick = () => zu(false);
    bg.querySelector('[data-dlg="1"]').onclick = ja;
    document.body.appendChild(bg);
    void bg.offsetWidth; bg.classList.add('show');
    if(feld){
      feld.oninput = () => { fehler.textContent = ''; };
      feld.onkeydown = e => { if(e.key === 'Enter') ja(); };
      feld.focus();
    }
    _zurueckAbgleichen();
  });
}

// ─── Achievement-Toast: gestapelte Anzeige für neue Badges nach Match-Eingabe ───
// Sequenzielle Queue verhindert, dass mehrere Achievements einander überschreiben.
// Jeder Toast 2.6s sichtbar + 0.4s Pause zwischen den Slides.
let _achToastQueue=[], _achToastBusy=false, _achToastTimer=null;
function showAchievementToast(playerName, badge){
  _achToastQueue.push({playerName, badge});
  _processAchToastQueue();
}
function _processAchToastQueue(){
  if(_achToastBusy || !_achToastQueue.length) return;
  _achToastBusy=true;
  const {playerName, badge}=_achToastQueue.shift();
  let el=document.querySelector('.ach-toast');
  if(!el){el=document.createElement('div');el.className='ach-toast';document.body.appendChild(el);}
  // Badge-Icon: zentrale badgeIc()-Logik nutzen (SVG zuerst, Emoji als Fallback)
  // — konsistent mit Profil, Awards-Sheet und Match-Detail. Mein CSS-Selektor
  // .ach-toast-ic svg übernimmt Größe/Stroke; das umliegende <span> ist neutral.
  const icHtml = badgeIc(badge, '22px');
  const subParts=[esc(playerName)];
  if(badge.count && badge.count>1) subParts.push(badge.count+'×');
  el.innerHTML=`
    <div class="ach-toast-ic">${icHtml}</div>
    <div class="ach-toast-text">
      <div class="ach-toast-cat">Neue Auszeichnung</div>
      <div class="ach-toast-name">${esc(badge.name)}</div>
      <div class="ach-toast-sub">${subParts.join(' · ')}</div>
    </div>`;
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(_achToastTimer);
  _achToastTimer=setTimeout(()=>{
    el.classList.remove('show');
    setTimeout(()=>{ _achToastBusy=false; _processAchToastQueue(); }, 400);
  }, 2600);
}

