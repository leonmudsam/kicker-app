// ─── §4.6 ─── LEBEN (Ankommen, Zahlen, leises Licht, Licht unter dem Finger)
// Was sich nach dem Aufbau (09d-bewegung.js) noch rührt [§C43]. Vier Dinge:
//   Ankommen   was unter dem Rand liegt, kommt beim Scrollen: eine Karte
//              ganz, in einer Tafel nur der Inhalt der Zeile;
//   Zahlen     die großen Werte zählen einmal hoch, wenn sie ankommen;
//   Schmuck    ein Licht, das hin und wieder über das zieht, was zählt;
//   Druck      Licht unter dem Finger.
// Ankommen und Zahlen gehören dem, was ein Mensch wählt, wie der Aufbau:
// dem Öffnen, einem Wechsel, einem Blatt. Neue Daten stehen einfach da —
// eine Liste, die sich bei jedem Abruf neu hereinhebt, liest sich wie ein
// Neustart. Der Schmuck liegt in eigenen Teilen (`leb-…`), die erst
// dazukommen, wenn alles steht: im ersten Bild trüge Platz 1 sonst Ebenen,
// die Platz 2 nicht hat, und käme auf dem iPhone nach ihm. Im Markup der
// Ansichten steht keins davon. Dass Endloses außerhalb des Bilds und unter
// einem Blatt steht, regelt 09d (`_bewegungBeobachten`, `_verdecken`).
function _lebenTeil(klasse, stil){
  const e = document.createElement('i');
  e.className = klasse; e.setAttribute('aria-hidden', 'true');
  if(stil) e.style.cssText = stil;
  return e;
}

// ── Zahlen zählen hoch ─────────────────────────────────────────────────
// Eine Zahl läuft in 0,85 s an ihren Wert, schnell los und langsam an. Nur
// die eine große Zahl eines Teils (`LEBEN_ZAHL`), nie ein Ergebnis („6:4")
// und nichts unter vier: von null auf zwei zu zählen, sieht nach Flackern
// aus. Gezählt wird ab der kleinsten Zahl mit ebenso vielen Stellen (404 ab
// 100): ab null wuchs das Feld von einer auf drei Ziffern und schob Name und
// Balken daneben Stück für Stück zur Seite. Eine Berührung stellt alle sofort
// auf ihren Wert (`_lebenEnde`).
const LEBEN_ZAHL = '.rrow .rval .big, .pod-wert, .aw-t-val b, .wk-hl-val, .duo-kz-w b, .rek-w, .aw-li-val, .rek-sl .z, .lc-z';
const LEBEN_ZAHL_MS = 850;
const _zahlLauf = new Set();
let _zahlBild = 0;
function _zahlZaehlen(el, warte){
  if(el._gezaehlt) return;
  el._gezaehlt = true;
  const knoten = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue));
  if(!knoten) return;
  const roh = knoten.nodeValue, m = roh.match(/(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?/);
  if(!m || /[:–]\s*\d/.test(roh)) return;
  const ziel = parseFloat(m[0].replace(/\./g, '').replace(',', '.'));
  const ab = ziel < 10 ? 0 : 10 ** (Math.floor(Math.log10(ziel)));
  if(!(ziel - ab > 3)) return;
  const stellen = m[2] ? m[2].length - 1 : 0, tausend = m[1].includes('.');
  const z = {knoten, roh, t0:performance.now() + warte, text(f){
    let s = (ab + (ziel - ab) * f).toFixed(stellen).replace('.', ',');
    if(tausend) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return roh.replace(m[0], s);
  }};
  knoten.nodeValue = z.text(0);
  _zahlLauf.add(z);
  if(!_zahlBild) _zahlBild = requestAnimationFrame(_zahlenBild);
}
function _zahlenBild(t){
  _zahlBild = 0;
  _zahlLauf.forEach(z => {
    const f = Math.max(0, Math.min(1, (t - z.t0) / LEBEN_ZAHL_MS));
    if(f >= 1 || !z.knoten.isConnected){ z.knoten.nodeValue = z.roh; _zahlLauf.delete(z); return; }
    const s = z.text(1 - Math.pow(1 - f, 4));
    if(s !== z.knoten.nodeValue) z.knoten.nodeValue = s;
  });
  if(_zahlLauf.size) _zahlBild = requestAnimationFrame(_zahlenBild);
}

// ── Ankommen beim Scrollen ─────────────────────────────────────────────
// Karten (`LEBEN_KARTE`) kommen ganz, Zeilen einer Tafel (`LEBEN_ZEILE`) nur
// mit ihrem Inhalt: höbe sich jede Zeile selbst, risse die Tafel auf. Danach
// trägt kein Teil mehr eine Spur davon. Drei Regeln halten es sauber:
//   Einmal     Was in einem Teil liegt, das selbst gerade hereinkommt
//              (`.bau`, `.staffel-k`, ein Rückblick), bewegt sich nicht noch
//              einmal: die Karten der Woche und die Zeilen der Gegner
//              blendeten doppelt ein und kamen halb durchsichtig nach.
//   Am Rand    `LEBEN_VORLAUF` px vor dem Rand meldet ein Beobachter die
//              Karte mit ihrer Lage; sie beginnt 50 bis 90 ms, bevor sie den
//              Rand erreicht, und ist dort schon zu sehen. Gerechnet wird gegen
//              den Bereich, der scrollt: gegen das Fenster galt der Vorlauf
//              in keinem Blatt, denn ein Blatt schneidet ab, was darunter
//              liegt.
//   Nie leer   Ab `LEBEN_SCHNELL` px je ms steht sie sofort, noch weit unter
//              dem Rand. Beim Wischen durch die Rekorde waren Zeilen sonst
//              zehn Bilder lang leer. Rückt sie ohne Scrollen ins Bild (ein
//              Teil darüber klappt zu), meldet sie ein zweiter Beobachter.
// Was über dem Bild liegt (ein Sprung im Feed), steht ohne Bewegung.
const LEBEN_KARTE = '.rlist > .rrow, .aw-trophy, .bsh-card, .st-card, .wk-hl, .duo-kz-k, .nf-card, .nf-tag, #main .card';
const LEBEN_ZEILE = '.mrow, .rek, .tplate, .aw-li';
const LEBEN_WACHSEN = '.rek-besitz, .lauf-z';
const LEBEN_VORLAUF = 400, LEBEN_SCHNELL = 2;
// So viel verdeckt die untere Leiste: dahinter zu beginnen, sähe niemand.
const LEBEN_LEISTE = 70;
const _lebenBereiche = new Map();
const _lebenNah = new Map();
const _lebenDa = new Map();
let _lebenRoll = {bereich:null, y:0, t:0, tempo:0};
function _lebenBereich(blatt){
  let b = _lebenBereiche.get(blatt);
  if(!b){
    const unten = blatt ? 0 : LEBEN_LEISTE;
    b = {roller:blatt || document.scrollingElement, unten, nah:null, rand:null};
    b.nah = new IntersectionObserver(l => _lebenGemeldet(l, b), {root:blatt, rootMargin:`100000px 0px ${LEBEN_VORLAUF}px 0px`});
    b.rand = new IntersectionObserver(l => l.forEach(e => { if(e.isIntersecting && _lebenNah.has(e.target)) _lebenKommt(e.target, 0); }), {root:blatt, rootMargin:`0px 0px ${-unten}px 0px`});
    _lebenBereiche.set(blatt, b);
  }
  return b;
}
// `ab`: wann die erste Karte darf, die nicht zum Aufbau gehört. Sie reiht
// sich hinter ihn; mit null kam die achte Zeile vor der dritten.
function _lebenAnkommen(wurzel, ab = 0){
  if(!wurzel || _bewegungRuhig() || typeof IntersectionObserver !== 'function') return;
  const bereich = _lebenBereich(wurzel.closest('#sheet')), los = performance.now() + ab;
  _lebenNah.forEach((n, el) => { if(!el.isConnected) _lebenFort(el); });
  const melden = (el, art) => {
    if(el._lebenAb) return;
    el._lebenAb = los;
    if(!el.closest('.vs, .bp, .podest, .bau, .staffel-k')) el.classList.add(art);
    bereich.nah.observe(el);
  };
  wurzel.querySelectorAll(LEBEN_KARTE).forEach(el => melden(el, 'leb-w'));
  wurzel.querySelectorAll(LEBEN_ZEILE).forEach(el => melden(el, 'leb-z'));
  wurzel.querySelectorAll('.podest').forEach(p => p.querySelectorAll('.pod-wert').forEach((z, i) => _zahlZaehlen(z, 160 + i * 60)));
  wurzel.querySelectorAll(LEBEN_WACHSEN).forEach(el => {
    el.querySelectorAll('.rek-sl, .lauf-z > i').forEach((k, i) => k.style.setProperty('--i', i));
    [...el.children].forEach((k, i) => { if(k.tagName === 'I') k.style.setProperty('--i', i); });
    el.querySelectorAll('.rek-sl .z').forEach((z, i) => _zahlZaehlen(z, i * 45));
    el.classList.add('leb-auf');
    setTimeout(() => el.classList.remove('leb-auf'), 1700);
  });
}
// Der Beobachter meldet in der Folge des Anmeldens, Karten vor Zeilen; auf dem
// Bildschirm geht es von oben nach unten und von links nach rechts.
function _lebenGemeldet(liste, b){
  const jetzt = performance.now(), y = b.roller.scrollTop, schnell = jetzt - _lebenRoll.t < 100 && _lebenRoll.tempo > LEBEN_SCHNELL;
  liste.filter(e => {
    if(e.isIntersecting || !e.target.isConnected) b.nah.unobserve(e.target);
    return e.isIntersecting;
  }).map(e => ({el:e.target, r:e.boundingClientRect, rand:(e.rootBounds ? e.rootBounds.bottom - LEBEN_VORLAUF : innerHeight) - b.unten}))
    .sort((p, q) => p.r.top - q.r.top || p.r.left - q.r.left)
    .forEach(({el, r, rand}, i) => {
      if(r.bottom < 0 || schnell) return _lebenOhne(el);
      if(r.top < rand) return _lebenKommt(el, Math.max(0, el._lebenAb - jetzt) + Math.min(i, 8) * 48);
      _lebenNah.set(el, {b, lage:r.top - rand + y});
      b.rand.observe(el);
    });
}
function _lebenFort(el){
  const n = _lebenNah.get(el);
  if(n){ n.b.rand.unobserve(el); _lebenNah.delete(el); }
}
document.addEventListener('scroll', e => {
  const roller = e.target === document ? document.scrollingElement : e.target.id === 'sheet' ? e.target : null;
  if(!roller) return;
  const t = performance.now(), y = roller.scrollTop, alt = _lebenRoll, folgt = alt.bereich === roller && t - alt.t < 100;
  // Der erste Schritt in einem Blatt zählt von oben: ohne Tempo käme bei
  // einem Wisch gleich nach dem Öffnen die erste Reihe zu spät.
  const tempo = Math.abs(y - (alt.bereich === roller ? alt.y : 0)) / (folgt ? Math.max(8, t - alt.t) : 16);
  _lebenRoll = {bereich:roller, y, t, tempo:folgt ? Math.max(tempo, alt.tempo * .7) : tempo};
  const v = _lebenRoll.tempo;
  // Wird aus dem Ansetzen ein Wisch, steht auch, was am Rand eben erst beginnt.
  if(v > LEBEN_SCHNELL) _lebenDa.forEach((von, el) => { if(von && t < von + 120) _lebenSteht(el); });
  if(!_lebenNah.size) return;
  const vor = v * (50 + v * 20), dran = [];
  let unten = 0;
  _lebenNah.forEach((n, el) => {
    if(n.b.roller !== roller) return;
    let fern = n.lage - y;
    if(v <= LEBEN_SCHNELL && fern >= vor) return;
    // Im Feed bekommen die Karten darüber erst beim Näherkommen ihre wahre
    // Höhe: die gemeldete Lage stimmt dann nicht mehr. Gemessen wird nur, was
    // dran wäre, im ruhenden Layout.
    if(v <= LEBEN_SCHNELL){
      unten = unten || (n.b.unten ? innerHeight - n.b.unten : roller.getBoundingClientRect().bottom);
      fern = el.getBoundingClientRect().top - unten;
      if(fern >= vor){ n.lage = fern + y; return; }
    }
    // Zu spät für ein Einblenden: im nächsten Bild wäre sie leer zu sehen.
    if(v > LEBEN_SCHNELL || (v > .8 && fern < v * 25)){ _lebenFort(el); _lebenOhne(el); }
    else dran.push(el);
  });
  dran.forEach((el, i) => _lebenKommt(el, Math.min(i, 2) * 30, true));
}, {passive:true, capture:true});
function _lebenKommt(el, v, amRand){
  _lebenFort(el);
  // Liegt sie in einem Teil des Aufbaus, zählen ihre Zahlen mit ihm.
  const traeger = el.closest('.bau, .staffel-k');
  if(traeger) v = parseFloat(traeger.style.animationDelay) || 0;
  el.style.setProperty('--leb-v', v.toFixed(0) + 'ms');
  el.querySelectorAll('.rek-kette i').forEach((k, i) => { k.style.animationDelay = v + 180 + i * 38 + 'ms'; });
  el.classList.add('leb-da');
  el.querySelectorAll(LEBEN_ZAHL).forEach(z => _zahlZaehlen(z, v));
  _lebenDa.set(el, amRand ? performance.now() + v : 0);
  setTimeout(() => _lebenSteht(el), 900 + v);
}
function _lebenOhne(el){
  el.classList.remove('leb-w', 'leb-z');
  el.querySelectorAll(LEBEN_ZAHL).forEach(z => { z._gezaehlt = true; });
}
function _lebenSteht(el){
  if(!_lebenDa.delete(el)) return;
  el.classList.remove('leb-w', 'leb-z', 'leb-da');
  el.style.removeProperty('--leb-v');
  const kette = [...el.querySelectorAll('.rek-kette i')];
  kette.forEach(k => { k.style.animationDelay = ''; });
  kette.concat(el).forEach(k => { if(k.getAttribute('style') === '') k.removeAttribute('style'); });
}
// Eine Berührung, aus `_vorfuehrungEnde`: was im Bild ankommt, klingt aus,
// jede Zahl steht auf ihrem Wert. Was darunter wartet, kommt beim Scrollen.
function _lebenEnde(){
  _zahlLauf.forEach(z => { z.knoten.nodeValue = z.roh; });
  _zahlLauf.clear();
  if(!_lebenDa.size) return;
  const da = [..._lebenDa.keys()];
  _ausklingen(da);
  setTimeout(() => da.forEach(_lebenSteht), AUSKLANG_MS + 40);
}
// Beendet, was gerade hereinkommt, in höchstens `AUSKLANG_MS`: jede Bewegung
// läuft von da, wo sie ist, schneller zu Ende. Vorher fiel die Klasse weg,
// und wer gleich nach dem Tippen weiterscrollte, sah alle Karten in einem
// einzigen Bild auf volle Deckkraft springen.
const AUSKLANG_MS = 240;
const AUSKLANG_WAS = /^(bau(Teil|Podest)|leb(Her|Inhalt|Links|Rechts|Pop|Platz|Fuell)|lc(Saeule|Setzt))$/;
function _ausklingen(teile){
  teile.forEach(t => t.getAnimations && t.getAnimations({subtree:true}).forEach(a => {
    if(!AUSKLANG_WAS.test(a.animationName || '')) return;
    const rest = a.effect.getComputedTiming().endTime - (a.currentTime || 0);
    if(rest > AUSKLANG_MS) a.updatePlaybackRate(rest / AUSKLANG_MS);
  }));
}

// ── Leises Licht an dem, was zählt ─────────────────────────────────────
// Je Eintrag, wo es liegt und was dazukommt. Gesetzt wird 0,9 s nach einer
// Änderung, wenn der Aufbau steht; bemerkt wird sie von einem Beobachter an
// den Behältern, denn Teile einer Ansicht zeichnen sich an zwei Dutzend
// Stellen neu. Er sieht nur nach, was dazukam, und verbirgt nie etwas:
// bliebe er aus, fehlte Licht, kein Inhalt. Die Einsätze liegen auseinander
// (`--v`), damit nie zwei Kacheln im Gleichschritt glänzen.
const LEBEN_GOLD = '--lz:255,232,160';
// Ein Licht füllt den nächsten Rahmen, der einen Bezug bildet (`.leb`). Den
// trug nur der Eintrag selbst, und der Glanz der Platzmünze füllte deshalb
// die ganze Karte: alle sechs Sekunden schoss ein weißer Streifen über
// Platz 1. Was ein Licht trägt, bekommt die Klasse darum hier, mit ihm.
const _lebenAn = (el, ...teile) => { el.classList.add('leb'); el.append(...teile); };
const _lebenFunken = (n, unten) => Array.from({length:n}, (_, i) => _lebenTeil('leb-funk',
  `left:${26 + (i * 23) % 50}%;bottom:${unten + (i * 17) % 40}px;--w:${(i % 2 ? 1 : -1) * (5 + i * 3)}px;`
  + `--t:${(3.2 + (i % 4) * .8).toFixed(1)}s;--v:${(.4 + i * .61).toFixed(2)}s`));
const LEBEN_SCHMUCK = [
  ['.rlist > .rrow.top1', r => {
    const gesicht = r.querySelector('.rav'), platz = r.querySelector('.pos');
    if(gesicht) gesicht.prepend(_lebenTeil('leb-hof'));
    // Ein Licht, kein zweites im eigenen Takt: die Münze glänzt, wenn das
    // Band über sie zieht.
    if(platz) _lebenAn(platz, _lebenTeil('leb-glanz', '--v:.2s;--t:9s'));
    _lebenAn(r, _lebenTeil('leb-zug', LEBEN_GOLD + ';--t:9s'));
  }],
  ['.podest > .pod-karte.erster', k => _lebenAn(k, ..._lebenFunken(6, 70))],
  ['.rcp-held', h => _lebenAn(h, ..._lebenFunken(8, 60))],
  ['.rek-ic, .aw-t-kopf .zk', (k, i) => _lebenAn(k, _lebenTeil('leb-glanz', `--v:${(.7 + (i * 1.37) % 7).toFixed(2)}s`))],
  ['.lc-cell[data-kl="legendaer"]', (k, i) => _lebenAn(k, _lebenTeil('leb-glanz leise', `--v:${(.7 + (i * 1.83) % 8).toFixed(2)}s`))],
  ['.aw-trophy.gross', t => _lebenAn(t, _lebenTeil('leb-zug', LEBEN_GOLD + ';--t:10s;--v:2.2s'))],
  ['.prob', p => _lebenAn(p, _lebenTeil('leb-zug', '--t:6s;--v:.4s'))],
  ['.btn:not(.ghost, .gefahr, .sm, .xs)', b => _lebenAn(b, _lebenTeil('leb-zug', '--t:8s;--v:.7s'))],
  ['#fab', f => _lebenAn(f, _lebenTeil('leb-ring'))]
];
let _lebenAuftrag = 0, _lebenLicht = null;
function _lebenPlanen(){
  if(!_lebenAuftrag) _lebenAuftrag = setTimeout(_lebenSchmuecken, 900);
}
function _lebenSchmuecken(){
  _lebenAuftrag = 0;
  if(_bewegungRuhig() || typeof IntersectionObserver !== 'function') return;
  // Dazu kommt es erst, wenn der Eintrag ins Bild scrollt: die Rekorde trugen
  // sonst sechzig Lichter, von denen fünf zu sehen waren.
  if(!_lebenLicht) _lebenLicht = new IntersectionObserver(l => l.forEach(e => {
    if(!e.isIntersecting && e.target.isConnected) return;
    _lebenLicht.unobserve(e.target);
    if(e.isIntersecting) e.target._geschmueckt();
  }), {rootMargin:'60px 0px'});
  const blatt = document.getElementById('sheet');
  if(_aufbauTeile.length || (blatt && blatt._vs && blatt._vs.laeuft)) return _lebenPlanen();
  // Was unter einem Blatt liegt, bekommt sein Licht, wenn es wieder zu
  // sehen ist (`_verdecken`).
  const unter = Object.keys(VERDECKT).filter(wer => _verdeckt[wer]), verdeckt = el => unter.some(wer => el.closest(VERDECKT[wer]));
  LEBEN_SCHMUCK.forEach(([wo, was]) => document.querySelectorAll(wo).forEach((el, i) => {
    if(el._geschmueckt || verdeckt(el)) return;
    el._geschmueckt = () => was(el, i);
    _lebenLicht.observe(el);
  }));
}
// Aus 37-boot.js, einmal: der Beobachter und das Licht unter dem Finger.
function _lebenBereit(){
  if(_bewegungRuhig() || typeof MutationObserver !== 'function') return;
  const eigen = n => n.nodeType !== 1 || /^(leb-|kl|glanz-)/.test(n.getAttribute('class') || '');
  const wache = new MutationObserver(l => { if(l.some(m => [...m.addedNodes].some(n => !eigen(n)))) _lebenPlanen(); });
  ['main', 'sheet', 'nd', 'bp'].forEach(id => { const e = document.getElementById(id); if(e) wache.observe(e, {childList:true, subtree:true}); });
  _lebenPlanen();
}

// ── Licht unter dem Finger ─────────────────────────────────────────────
// Wo man etwas antippt, geht von der Stelle einmal Licht aus. Beginnt der
// Finger zu scrollen (`pointercancel`), verlischt es sofort: gemeint war die
// Seite, nicht die Karte.
const LEBEN_DRUCK = '.btn, .rrow, .aw-trophy, .pod-karte, .st-card, .mrow, .nf-card, .rek, .tplate, .aw-li, .lc-cell, .bsh-card, .einblick-k, .wk-hl, #fab';
let _druckLicht = null;
function _druckWeg(){ if(_druckLicht){ _druckLicht.remove(); _druckLicht = null; } }
document.addEventListener('pointerdown', e => {
  if(_bewegungRuhig()) return;
  const ziel = e.target && e.target.closest && e.target.closest(LEBEN_DRUCK);
  if(!ziel || ziel.disabled) return;
  _druckWeg();
  const r = ziel.getBoundingClientRect();
  const licht = _druckLicht = _lebenTeil('leb-druck', `--px:${(e.clientX - r.left).toFixed(0)}px;--py:${(e.clientY - r.top).toFixed(0)}px`);
  ziel.classList.add('leb');
  ziel.append(licht);
  setTimeout(() => { licht.remove(); if(_druckLicht === licht) _druckLicht = null; }, 640);
}, {passive:true});
document.addEventListener('pointercancel', _druckWeg, {passive:true});
// Das Zeichen des gewählten Reiters hüpft einmal, aus `_navSchlitten`.
function _reiterHuepft(knopf){
  const ic = knopf && knopf.querySelector('.ic');
  if(!ic || _bewegungRuhig()) return;
  ic.animate([{transform:'none'}, {transform:'translateY(-5px) scale(1.12)', offset:.35}, {transform:'translateY(1px) scale(.97)', offset:.7}, {transform:'none'}],
    {duration:500, easing:'cubic-bezier(.2,.8,.2,1)'});
}
