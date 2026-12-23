// ╔═══ §4.1b ─── DAS ZEICHEN ───────────────────────────────────────────╗
//     Der Avatar trägt genau zwei Aussagen, mehr nicht:
//
//       STERNE UNTEN  — Ligatitel. Ein Stern je gewonnener Saison.
//                       Gold. Bleibt für immer.
//       FEUER HINTEN  — die laufende Siegesserie. Ab 3 Siegen. Es liegt
//                       hinter dem Avatar und schlägt nach oben. Eine
//                       Niederlage löscht es.
//
//     Regeln, die das zusammenhalten:
//       · Der Avatar selbst bleibt, wie er ist — keine Ringfarbe je Rang.
//         Zwölf Spieler wären sonst zwölf Farbentscheidungen in einer Liste.
//       · Das Feuer ist durchscheinend (opacity < 1) und bewegt sich als
//         STOP-MOTION: zwei bzw. drei feste Bilder, die sich abwechseln.
//         Kein Tweening, kein JS-Timer, kein Repaint der Zeile.
//       · Detail folgt der Größe: unter 26 px weder Sterne noch Feuer.
//       · Im Profil trägt das Feuer die Rangfarbe (--ak) statt Orange —
//         dort gilt „eine Seite, eine Farbe" [§C25].
//
//     Die Bilder hängen nicht am Spieler, nur an der Stufe. Deshalb werden
//     sie EINMAL beim Laden gebaut und danach als fertiger String verteilt.
// ╚═════════════════════════════════════════════════════════════════════════╝

const ZN_RAD = Math.PI/180;
const _znF = n => (+n).toFixed(1);

// ─── Zwei Kalibrierungen, eine Zeichenroutine ────────────────────────
// Dieselben Zungen, zwei Maßstäbe. Der Grund: eine Zeichnung, die für einen
// 40px-Avatar geschnitten ist, wird bei 242px kein größeres Feuer, sondern
// ein HUFEISEN — die Zungen sitzen als schmaler Kranz auf einem Bogen, und
// weil sie sich am Fuß überlappen, verschmelzen sie zu einem hellen Band mit
// einer sichtbaren Innenkante. Genau so sah der Profilkopf aus.
//
// Was eine Geometrie festlegt:
//   cx,cy,vb  Mittelpunkt der Bezugsform in der viewBox
//   fuss      Radius, auf dem die Zungen ansetzen. Er muss UNTER einer
//             deckenden Fläche liegen, sonst zeichnet das Feuer seinen
//             eigenen Kreis und man sieht ihn als Rand.
//   lim       seitlicher Deckel ab Mitte: so weit darf nichts hinaus
//   spitze    längste erlaubte Spitze ab Mitte. Eine Stufe darf ihn
//             überschreiben — der Deckel greift bei den unteren Stufen
//             wirklich und schneidet ihre längsten Zungen ab. Würde man ihn
//             für die größte anheben, wüchsen die beiden darunter still mit.
//   bett      Glutbett innen/außen, oder null
//   form      Exponent der Längenhülle: höher heißt spitzeres Bündel
const ZN_GEO_ZEILE = {
  cx:50, cy:60, vb:'0 0 100 100',
  fuss:28.5, lim:30, spitze:51, bett:[26, 29.8], form:1.05,
  // 30 Einheiten = halbe Avatarbreite. 49 Einheiten sind bei einem 40er
  // Avatar 32,7 px, also 12,7 px über der Avatarkante — und damit innerhalb
  // der 14 px, die eine Ranglistenzeile über dem Avatar hat (13 px
  // Innenabstand plus Rahmen). Nachgemessen wird das am gerenderten Markup,
  // nicht am Zahlenwert.
  stufen:[null,
    {n:13, h:15.0, w:9.0, bias:0.46, von:-172, bis: -8},
    {n:17, h:19.5, w:8.5, bias:0.52, von:-196, bis: 16},
    {n:21, h:25.0, w:8.0, bias:0.56, von:-206, bis: 26, spitze:60}]
};
// Der Profilkopf. Bezugsform ist hier der AVATARRING, nicht der Lorbeerkranz:
// der Fuß der Zungen gehört unter eine deckende Fläche, und der Kranz ist
// keine — er hat Lücken zwischen den Blättern, und durch die stand der Fuß
// vorher als heller Bogen um den Kopf.
//   Avatarring  30,0 Einheiten (108 px bei --ins-w 242)
//   Lorbeer     47,6 Einheiten (51 von 144 der Wappenbreite)
// Der Fuß liegt bei 26 und damit unter dem Ring; seitlich ist bei 47 Schluss,
// also knapp innerhalb des Kranzes. Die Spitze darf bis 95 — das Doppelte des
// Kranzradius, wo es vorher das 1,6-fache war. Dafür ist die Box höher: 110
// der 150 Einheiten liegen über der Mitte.
const ZN_GEO_PROFIL = {
  cx:50, cy:110, vb:'0 0 100 150',
  fuss:26, lim:47, spitze:95, bett:null, form:0.75,
  // Flachere Hülle als in der Zeile (0,75 statt 1,05). Dort soll das Feuer
  // ein Bündel über dem Avatar sein; hier soll es den Kopf UMFASSEN, und
  // dafür brauchen auch die Flanken Länge. Bis zur Waagerechten hinaus
  // greift ohnehin der seitliche Deckel: eine Zunge bei 180° reicht bis
  // 26 + h, und bei lim 47 ist damit bei h = 20 Schluss — genau am Kranz.
  stufen:[null,
    {n:29, h:33.0, w:5.8, bias:0.46, von:-186, bis:  6},
    {n:36, h:42.0, w:5.3, bias:0.50, von:-205, bis: 25},
    {n:43, h:48.0, w:4.9, bias:0.54, von:-218, bis: 38, spitze:105}]
};

const _znPol = (g,r,a) => [g.cx + r*Math.cos(a*ZN_RAD), g.cy + r*Math.sin(a*ZN_RAD)];

// Eine Flammenzunge. Sie steht NICHT radial von der Bezugsform ab — sie zieht
// zur Senkrechten, so wie Feuer nach oben schlägt. `bias` sagt, wie stark: bei
// 0 zeigt sie nach außen, bei 1 senkrecht nach oben. Die beiden Kontrollpunkte
// sind absichtlich unsymmetrisch, damit die Zunge züngelt statt zu stechen.
function _znZunge(g, a, h, bias, w, sway){
  const R = g.fuss;
  const hoch = (-90 - a);
  const b0 = _znPol(g, R, a - w);
  const b1 = _znPol(g, R, a + w);
  const t  = _znPol(g, R + h, a + hoch*bias + sway);
  const c0 = _znPol(g, R + h*0.66, a - w*1.05 + hoch*bias*0.46);
  const c1 = _znPol(g, R + h*0.34, a + w*0.42 + hoch*bias*0.78);
  return `M${_znF(b0[0])} ${_znF(b0[1])}`
       + `Q${_znF(c0[0])} ${_znF(c0[1])} ${_znF(t[0])} ${_znF(t[1])}`
       + `Q${_znF(c1[0])} ${_znF(c1[1])} ${_znF(b1[0])} ${_znF(b1[1])}Z`;
}

// Das Bett: ein Band, das die Bezugsform von hinten umschließt. Ohne das
// stünden die Zungen wie Stacheln einzeln da; damit sitzen sie auf einer Glut.
function _znBett(g, ri, ra, a0, a1){
  const l0 = _znPol(g, ra, a0), r0 = _znPol(g, ra, a1);
  const l1 = _znPol(g, ri, a0), r1 = _znPol(g, ri, a1);
  // Ab Stufe 3 umschließt die Glut mehr als einen Halbkreis — dann muss das
  // large-arc-Flag stehen, sonst zeichnet der Bogen die kurze Seite.
  const gross = (a1 - a0) > 180 ? 1 : 0;
  return `M${_znF(l0[0])} ${_znF(l0[1])}A${ra} ${ra} 0 ${gross} 1 ${_znF(r0[0])} ${_znF(r0[1])}`
       + `L${_znF(r1[0])} ${_znF(r1[1])}A${ri} ${ri} 0 ${gross} 0 ${_znF(l1[0])} ${_znF(l1[1])}Z`;
}

// Deterministisches Rauschen — dieselbe Stufe zeigt bei jedem Aufruf
// dieselben Bilder. Ein Math.random() hier würde die Zeile bei jedem
// Neuzeichnen anders aussehen lassen.
function _znRausch(i, frame){
  const x = Math.sin((i+1)*12.9898 + (frame+1)*78.233) * 43758.5453;
  return x - Math.floor(x);
}

// Ein Einzelbild: das Bett plus n Zungen über dem oberen Bogen, in der Mitte
// am längsten. Die Zungen überlappen sich am Fuß — deshalb w > step/2.
function _znBild(g, stufe, frame, kern){
  // Der Bogen ist die eigentliche Stufe. Das kleine Feuer sitzt als Kranz oben
  // auf; das größte greift unter die Waagerechte und schließt die Bezugsform
  // von hinten ein. Die Höhe wächst mit, ist aber gedeckelt: ein Feuer, das
  // nach oben davonläuft, stünde in der Zeile darüber.
  const cfg = g.stufen[stufe];
  const step = (cfg.n>1 ? (cfg.bis-cfg.von)/(cfg.n-1) : 0);
  // Der Kern ist dieselbe Zeichnung, nur kürzer: außen die Hülle, innen die
  // hellere Glut. Ein Feuer aus einer einzigen Fläche bleibt eine Silhouette.
  const k = kern ? 0.52 : 1;
  // Das Glutbett endet knapp INNERHALB der Bezugsform. Es lag vorher weiter
  // draußen, und an den Bogenenden — dort, wo der Kosinus fast 1 ist — stand
  // es damit seitlich über den Avatar hinaus. Das waren die beiden Hörner
  // links und rechts. Sein Zweck ist ohnehin nur, die Füße der Zungen zu
  // verbinden; die liegen darunter.
  // Ohne Bett: im Profil hält der Avatarring die Zungen zusammen. Dort war das
  // Bett der ganze Ärger — es ist eine geschlossene Ringfläche, sie scheint
  // durch die Blattlücken des Kranzes, und die Maske, die sie wegschnitt,
  // hinterließ genau die kreisrunde Kante um den Kopf.
  let d = g.bett ? _znBett(g, g.bett[0], g.bett[1], cfg.von, cfg.bis) : '';
  for(let i=0;i<cfg.n;i++){
    const a = cfg.von + i*step;
    // Die Länge hängt an der STELLE IM BOGEN, nicht am Kosinus: an beiden
    // Enden geht sie gegen null, in der Mitte ist sie voll. Vorher blieb
    // über den Kosinus ein Sockel von 22 % stehen — an den Flanken standen
    // dadurch kurze, waagerechte Zungen neben dem Avatar, die aussahen, als
    // gehörten sie nicht dazu. Jetzt läuft der Kranz aus, und was übrig
    // bleibt, zeigt nach oben.
    const t     = (i + 0.5) / cfg.n;
    const form  = Math.pow(Math.sin(Math.PI * t), g.form);
    // Stark gestreut und zum Kurzen hin verzerrt: so ragen einzelne Zungen
    // deutlich heraus, statt dass alle gleich lang eine Kuppel bilden.
    const jit   = 0.40 + 1.15*Math.pow(_znRausch(i, frame), 1.5);
    // Auch das Schwanken läuft an den Enden aus — sonst kippt die letzte
    // Zunge nach außen und stellt sich quer.
    const sway  = (_znRausch(i+40, frame) - 0.5) * 24 * form;
    // Zwei Deckel. Der erste ist `spitze` — wie weit das Feuer überhaupt
    // schlagen darf. Der zweite ist `lim`: eine Zunge bei Winkel a reicht
    // waagerecht bis (fuss + h)·|cos a|, und mehr als lim darf das nie
    // werden. Damit ist „steht seitlich nicht über die Bezugsform hinaus"
    // eine Eigenschaft der Rechnung und keine Frage der eingestellten
    // Bogenweite. Oben, wo cos gegen 0 geht, greift nur noch `spitze`.
    // Die Zugaben (0,9 und 2,5) decken ab, dass eine Zunge keine Linie ist:
    // sie hat Breite und zwei Kontrollpunkte, die etwas ausbeulen.
    const c     = Math.abs(Math.cos(a*ZN_RAD));
    const breit = c > 1e-3 ? (g.lim/c - (g.fuss + 0.9)) : Infinity;
    const spitze = cfg.spitze || g.spitze;
    const h     = Math.max(0, Math.min(cfg.h*form*jit,
                                       spitze - (g.fuss + 2.5), breit)) * k;
    d += _znZunge(g, a, h, cfg.bias, cfg.w, sway);
  }
  return d;
}

function _znSatz(klasse, geo){
  const out = [''];
  for(let st=1; st<=3; st++){
    const frames = st>=3 ? 3 : 2;
    let g = '';
    // Erst alle Hüllen, dann alle Kerne — die Malreihenfolge entscheidet,
    // was obenauf liegt. Die Bildklassen bleiben dieselben, damit Hülle und
    // Kern von derselben Stop-Motion geschaltet werden.
    for(let fr=0; fr<frames; fr++) g += `<path class="zf f${fr+1}" d="${_znBild(geo, st, fr, 0)}"/>`;
    for(let fr=0; fr<frames; fr++) g += `<path class="zf zk f${fr+1}" d="${_znBild(geo, st, fr, 1)}"/>`;
    out.push(`<svg class="${klasse}" viewBox="${geo.vb}" aria-hidden="true" focusable="false">${g}</svg>`);
  }
  return out;
}
const ZN_FEUER = _znSatz('zn-fx', ZN_GEO_ZEILE);
// Das große Feuer für den Profilkopf: dieselben Zungen, eigene Kalibrierung.
// Herleitung steht oben bei ZN_GEO_PROFIL und in 15-zeichen.css.
const ZN_FEUER_GROSS = _znSatz('zn-fx pp-feuer', ZN_GEO_PROFIL);

function _znStern(cx, cy, r){
  let d = '';
  for(let i=0;i<10;i++){
    const rr = i%2 ? r*.45 : r, a = -90 + i*36;
    d += (i?'L':'M') + _znF(cx + rr*Math.cos(a*ZN_RAD)) + ' ' + _znF(cy + rr*Math.sin(a*ZN_RAD));
  }
  return d + 'Z';
}

// Die Facetten eines Sterns: je Zacke die helle Hälfte links der Mittel-
// linie. Unter ihr liegt der Stern ganz im dunklen Gold, so dass jede Zacke
// eine Licht- und eine Schattenseite hat. Flach gefüllt war ein Stern bei
// acht Pixeln ein gelber Fleck; mit zwei Tönen liest er sich als Metall.
// Dieselben Facetten trägt das Band über dem Zeichen (`_insSterne`) [§C27].
const ZN_STERN_HELL = '#ffe39a';
const ZN_STERN_TIEF = '#cf961a';
function _znSternHell(cx, cy, r, f){
  f = f || _znF;
  let d = '';
  for(let i=0;i<5;i++){
    const a = -90 + i*72;
    d += 'M' + f(cx) + ' ' + f(cy)
      + 'L' + f(cx + r*Math.cos(a*ZN_RAD)) + ' ' + f(cy + r*Math.sin(a*ZN_RAD))
      + 'L' + f(cx + r*.45*Math.cos((a-36)*ZN_RAD)) + ' ' + f(cy + r*.45*Math.sin((a-36)*ZN_RAD)) + 'Z';
  }
  return d;
}

// ─── Der Bogen der Titelsterne [§C26] ───────────────────────────────
// Eine Anordnung für beide Stellen: unter dem Avatar in der Liste
// (`_znSterneSvg`) und über dem Zeichen mit Band (`_insSterne`). Die Sterne
// liegen auf einem Kreis um die Mitte des Reifs, der mittlere ist der
// größte. In der Liste gibt es fünf Plätze: bis fünf Titel steht auf jedem
// ein Stern, ab sechs trägt der mittlere die Zahl, und die vier daneben
// bleiben stehen. Vorher lagen fünf in einer geraden Reihe, breiter als der
// Reif, und der sechste Titel nahm drei davon weg: „★ 6 ★" sah nach weniger
// aus als fünf.
//   m       Sterne in dieser Reihe
//   gr      halber Durchmesser des mittleren Sterns
//   R       Radius des Bogens um die Reifmitte
//   frei    halbe Breite der Zahl in der Mitte, gemessen in gr; 0 ohne Zahl
// Zurück kommen je Stern der Winkel zur Achse und seine Größe als Anteil.
function _sternBogen(m, gr, R, frei){
  const mitte = (m - 1) / 2;
  // Der innere Stern steht neben der Zahl, aber nie näher als neben einem
  // Stern: mit einer Ziffer sind es genau die fünf Plätze von vorher.
  const innen = Math.max(2.3, frei + 1.2);
  // Nach außen kleiner, aber der letzte nie unter drei Viertel: zehn in einer
  // Reihe endeten sonst bei der Hälfte.
  const ab = Math.min(.1, .2 / (mitte || 1));
  return Array.from({length:m}, (_, i) => {
    const s = i - mitte, platz = Math.abs(s) + (frei ? .5 : 0);
    // Ein Bogenschritt, kein Winkelschritt: so haben zwei Sterne denselben
    // Abstand, egal wie weit außen der Bogen liegt.
    const weg = frei ? Math.sign(s) * gr * (innen + 2.2 * (platz - 1)) : s * gr * 2.3;
    return {w:weg / R, f:m < 3 && !frei ? 1 : 1 - ab * platz};
  });
}
// Bis `bis` Titel ein Stern je Titel, danach bleibt die volle Reihe stehen und
// die Zahl nimmt ihre Mitte: aus fünf werden vier Sterne und die Zahl, aus
// zehn fünf links und fünf rechts davon. `ziffer` ist die Breite einer Ziffer
// in gr (die Schrift ist je Stelle verschieden groß).
function _titelPlaetze(n, gr, R, ziffer, bis){
  return n > bis ? _sternBogen(2 * (bis >> 1), gr, R, String(n).length * ziffer / 2) : _sternBogen(n, gr, R, 0);
}

// Das Titelband in der Liste. Der mittlere Stern liegt immer in der Mitte
// der zehn Einheiten hohen Fläche, die äußeren steigen über sie hinaus
// (`overflow:visible`): wüchse die Fläche mit dem Bogen, rutschte das Band
// mit jedem Titel ein Stück nach unten.
const ZN_TI_R = 26, ZN_TI_GR = 3.9, ZN_TI_BIS = 5;
const _ZN_STERNE_CACHE = {};
function _znSterneSvg(n){
  if(n <= 0) return '';
  if(_ZN_STERNE_CACHE[n]) return _ZN_STERNE_CACHE[n];
  const R = ZN_TI_R, h = 10, P = _titelPlaetze(n, ZN_TI_GR, R, 1.55, ZN_TI_BIS);
  const halb = Math.max(...P.map(p => Math.sin(Math.abs(p.w)) * R + ZN_TI_GR * p.f)) + .5;
  let d = '', hell = '';
  P.forEach(p => {
    const x = halb + Math.sin(p.w) * R, y = h/2 - R * (1 - Math.cos(p.w)), r = ZN_TI_GR * p.f;
    d += _znStern(x, y, r); hell += _znSternHell(x, y, r);
  });
  const zahl = n > ZN_TI_BIS ? `<text x="${_znF(halb)}" y="${_znF(h/2 + 3.2)}" text-anchor="middle" class="zn-ti-n">${n}</text>` : '';
  const svg = `<span class="zn-ti" aria-hidden="true"><svg viewBox="0 0 ${_znF(2*halb)} ${h}"
    width="${_znF(2*halb)}" height="${h}" focusable="false"><path class="zs-k" d="${d}"/>
    <path class="zs" d="${d}"/><path class="zs-h" d="${hell}"/>${zahl}</svg></span>`;
  _ZN_STERNE_CACHE[n] = svg;
  return svg;
}

// ─── Die beiden Zahlen, aus denen ein Zeichen entsteht ───────────────
// Ligatitel: abgeschlossene Saisons, die dieser Spieler gewonnen hat.
// Die laufende Saison zählt nicht — sie ist noch nicht gewonnen.
// Eine Liga-Meisterschaft ist Platz 1 einer ABGESCHLOSSENEN Saison — dieselbe
// Quelle, aus der die Krone neben dem Namen kam [§13.7]. Einmal für die ganze
// Liga gezählt und gecacht: die Rangliste fragt pro Zeile.
function _znTitelMap(){
  const key = matches.length + '_' + _cache.version;
  if(_cache._znTitelKey === key) return _cache._znTitel;
  const out = {};
  try {
    const cur = currentSeason().id;
    seasons.forEach(s => {
      if(s.id === cur) return;
      const c = seasonChampion(s.id);
      if(c) out[c] = (out[c] || 0) + 1;
    });
  } catch(e){ /* Sterne sind Zierde — sie dürfen die Liste nie kippen. */ }
  _cache._znTitelKey = key;
  _cache._znTitel = out;
  return out;
}
function znTitel(pid){
  try { return _znTitelMap()[pid] || 0; } catch(e){ return 0; }
}
// Feuerstufe: 3–4 Glut, 5–6 Flamme, ab 7 Lodern.
// Drei Stufen, nicht eine: eine Serie von drei und eine von zehn sind nicht
// dasselbe, und genau das soll man von weitem sehen. Die Stufe steuert Bogen,
// Höhe, Takt und Deckkraft — nachzulesen in _znBild und 15-zeichen.css.
function znFeuer(pid){
  // Ein Ruheständler hat keine laufende Serie [§C40]: das Feuer am Wappen
  // brannte sonst für immer über dem letzten Spieltag seiner Laufbahn.
  if(imRuhestand(pid)) return 0;
  try {
    const cs = getGlobalSim().curStreak[pid] || 0;
    return cs >= 7 ? 3 : cs >= 5 ? 2 : cs >= 3 ? 1 : 0;
  } catch(e){ return 0; }
}
function znStreak(pid){
  if(imRuhestand(pid)) return 0;
  try { return getGlobalSim().curStreak[pid] || 0; } catch(e){ return 0; }
}

// ─── Die Hülle ───────────────────────────────────────────────────────
// innerHtml ist der fertige Avatar (`.av …`). Wir legen nur Feuer davor
// und Sterne darunter — beide absolut positioniert, damit sich am Layout
// der Zeile nichts ändert.
//   opts.px     — Kantenlänge des Avatars in px (steuert Detailstufe)
//   opts.titel  — Titelzahl überschreiben (Recaps zeigen historische Stände)
//   opts.feuer  — Feuerstufe überschreiben
//   opts.rang   — true: Feuer in Rangfarbe (--ak) statt Orange
// Der Vorlesetext ist an beiden Stellen derselbe.
function _znTitelTxt(t, f, pid){
  return [t ? t + ' Ligatitel' : '',
          f ? znStreak(pid) + ' Siege in Folge' : ''].filter(Boolean).join(' · ');
}

// ─── Der Avatar im Wappen [§C27] ─────────────────────────────────────
// Dieselbe Anatomie wie auf dem Podest der Ewigen Tafel, nur in jeder
// Größe: Feuer hinten, Wappen als Rahmen, Avatar in der Mitte, Sterne
// davor. Das Wappen ohne Band — Schwingen und Schild brauchen Höhe, die
// eine Listenzeile nicht hat; in der Zeile zählt der Reif.
// Alle Maße rechnen in CSS aus --rav, damit ein Wappen in der Zeile
// dieselben Verhältnisse hat wie eines auf dem Podest.
// opts.band zeigt das volle Ligabanner: Schwingen für die Meistertitel und
// das Schild mit der Ligaposition, wie im Spielerprofil. Dann tragen die
// Schwingen die Titel — die Sterne unter dem Kranz sagen dieselbe Zahl noch
// einmal und entfallen.
function insAvWrap(pid, innerHtml, opts){
  opts = opts || {};
  const px = opts.px || 52;
  // Detail folgt der Größe [§6]. Der Avatar ist 46 % des Reifs, bei 30 px
  // bleibt also ein Punkt von vierzehn hinter einem Ring, den niemand als
  // Wappen erkennt. `znWrap` hält seine Grenze seit jeher selbst; hier fehlte
  // sie, und drei Aufrufer im Feed zeichneten Wappen bei 30 px. Gemessen
  // waren das 225 der 258 Kilobyte Markup einer Tafel — vier Wappen je
  // Ergebnisband.
  // Ohne Wappen bleibt das Gesicht — aber in seiner Größe. Es kam nackt
  // zurück, ohne Breite und Höhe, und wo kein Behälter eine Größe setzt,
  // standen die Initialen als Text da: das Duo einer Durststrecke im Feed
  // war „LMA", zwei Buchstabenhaufen ineinander. `--av` greift nur, wo kein
  // Behälter selbst misst (siehe `.av` in 02-ranking.css).
  if(px < 48) return String(innerHtml).replace(/^(<span class="av[^"]*"[^>]*?style=")/, `$1--av:${px}px;`);
  const band = !!(opts && opts.band);
  const t = opts.titel !== undefined ? opts.titel : znTitel(pid);
  const f = opts.feuer !== undefined ? opts.feuer : znFeuer(pid);
  // Ein Verweis statt der ganzen Zeichnung: in einer Liste steht dasselbe
  // Wappen vielfach, und die Zeichnung ist dieselbe [§C30].
  // Die Größe bestimmt, ob die Zeichnung als Bild oder als Vektor kommt
  // [§C30]: kleine Wappen stehen zu Dutzenden, große müssen scharf sein.
  const ins = insigniumRef(pid, band
    ? {band:true, pos:opts.pos, titel:opts.titel, px} : {band:false, px});
  const cls = 'rav zn' + (band ? ' rav-band' : '') + (f ? ' zn-l'+f : '')
            + (opts.klasse ? ' '+opts.klasse : '');
  // Das Feuer trägt die Rangfarbe, wie im Profilkopf. In der Rangliste
  // brannte es orange und durchscheinend, im Profil desselben Spielers in
  // seiner Rangfarbe und mit Schein — zwei Bildsprachen für dieselbe Serie
  // [§C27]. Die Farbe kommt nur dorthin, wo ein Feuer brennt: in einer Liste
  // sind das zwei, drei Zeilen, und nur für sie wird der Rang gefragt.
  let ton = '';
  if(f){ try { const t = rangTon(pid); ton = `;--zn-c:${t.c};--zn-rgb:${t.rgb}`; } catch(e){ ton = ''; } }
  return `<span class="${cls}" style="--rav:${px}px${ton}"`
    + ` title="${esc(_znTitelTxt(t, f, pid))}">`
    + (f ? ZN_FEUER[f] : '') + ins + innerHtml + (band ? '' : _znSterneSvg(t)) + '</span>';
}

function znWrap(pid, innerHtml, opts){
  opts = opts || {};
  const px = opts.px || 40;
  if(px < 26) return innerHtml;              // Detail folgt der Größe
  const t  = opts.titel !== undefined ? opts.titel : znTitel(pid);
  const f  = opts.feuer !== undefined ? opts.feuer : znFeuer(pid);
  if(!t && !f) return innerHtml;             // nichts zu erzählen
  const cls = 'zn' + (f ? ' zn-l'+f : '') + (opts.rang ? ' zn-rang' : '')
            + (opts.klasse ? ' '+opts.klasse : '');
  const titel = ` title="${esc(_znTitelTxt(t, f, pid))}"`;
  return `<span class="${cls}"${titel}>${f?ZN_FEUER[f]:''}${innerHtml}${_znSterneSvg(t)}</span>`;
}
