// DAS BLATT — was ein Sheet mit einer Berührung macht, im echten Browser.
//
// Drei Dinge, die man einer Datei nicht ansieht und die alle schon falsch
// waren:
//
//   1. WEM GEHÖRT EINE GESTE. Das Blatt zieht bei einem Wisch nach unten
//      mit und schließt sich. Dafür ruft es preventDefault — und damit
//      steht jedes waagerechte Scrollen darin still, sobald das Blatt die
//      Geste an sich reißt. Genau so war es: geprüft wurde nur die
//      senkrechte Strecke, und ein Querwisch driftet fast immer ein Stück
//      nach unten. In der Laufbahn-Vitrine sah das aus, als spränge sie
//      zurück.
//
//   2. OB MAN JEDE STUFE ERREICHT. Die Vitrine zeigt fünf Insignien, eine
//      groß in der Mitte. Wischen allein hat die letzte nie erreicht;
//      jetzt ist jede Karte auch ein Ziel zum Antippen.
//
//   3. OB EIN WAPPEN SEINE VERLÄUFE FINDET. Die zwölf Verläufe eines
//      Zeichens hängen nur am Rang und am Glanz der Schwinge, nicht am
//      Spieler. Sie stehen deshalb einmal im Dokument, und jedes Wappen
//      verweist darauf. Ein Verweis auf einen Verlauf, den es nicht gibt,
//      wirft keinen Fehler und färbt nichts rot — die Fläche bleibt
//      einfach schwarz. Genau deshalb wird hier nachgesehen.
//
//   4. OB IM HINTERGRUND GELADEN WIRD. `loadAll` holt alle Spieler und alle
//      Partien, alle dreißig Sekunden — früher auch dann, wenn das Telefon
//      in der Tasche steckte.
//
// Alles vier lässt sich nur gerendert prüfen: es hängt an Ereignissen, an
// scrollLeft und an dem, was nach einem render() noch im Dokument steht.
const fs = require('fs');
const chromium = require('./browser.js').ladeChromium();
if(!chromium){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  console.log('  Eine Geste hat kein Markup; sie lässt sich nur gerendert messen.');
  console.log('  Lokal: npm install --no-save playwright-core');
  process.exit(2);
}

// ── Die echten Partien der Liga, wie in tafel ──
const {NAMES, IDS, ladePartien} = require('./fixture.js');
const MATCHES = ladePartien();
const PLAYERS = NAMES.map((n,i) => ({id:IDS[i], name:n, hidden:false, elo:0, atk:.5,
  avatar_id:null, created_at:'2026-05-01T00:00:00Z'}));
const SEASONS = [
  {id:'2026-05', label:'Mai 2026',    start_date:'2026-04-30', end_date:'2026-05-31'},
  {id:'2026-06', label:'Juni 2026',   start_date:'2026-05-31', end_date:'2026-06-30'},
  {id:'2026-07', label:'Juli 2026',   start_date:'2026-06-30', end_date:'2026-07-31'},
  {id:'2026-08', label:'August 2026', start_date:'2026-07-31', end_date:'2026-08-31'},
];
const NOW = new Date(2026, 7, 26, 21, 0, 0).getTime();

const html = fs.readFileSync(require('./ziel.js'), 'utf8');
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
let m, blocks = [];
while ((m = re.exec(html))) blocks.push(m[1]);
blocks.sort((a, b) => b.length - a.length);
let code = blocks[0].replace(/loadAll\(\);\s*\ncheckForUpdate\(\);/, '/*t*/');
const lc = code.lastIndexOf('})();');
code = code.slice(0, lc) + '\nwindow.__k = {eval: c => eval(c)};\n' + code.slice(lc);
// Ohne die Stile der App misst man ein Dokument ohne Layout — und ein
// Karussell ohne overflow-x hat keinen Scrollbereich.
const kopf = html.slice(0, html.indexOf('</head>')).replace(/<!--[\s\S]*?-->/g, '');
const styles = (kopf.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).join('\n');
const bodyStart = html.indexOf('<body', html.indexOf('</head>'));
const bodyHtml = html.slice(bodyStart, html.indexOf('<script', bodyStart))
  .replace(/<script[\s\S]*?<\/script>/gi, '');

const BOOT = `
(function(){
  const stub = () => new Proxy(function(){}, {get(_,p){return p==='then'?undefined:stub()}, apply(){return stub()}});
  window.supabase = {createClient: () => ({from: () => stub(), channel: () => stub(), removeChannel(){}, rpc: () => stub()})};
  window.fetch = () => new Promise(()=>{});
  window.setInterval = () => 0;
  const RD = Date, N = ${NOW};
  window.Date = class extends RD { constructor(...a){ a.length?super(...a):super(N); } static now(){ return N; } };
})();
`;

let fails = 0, checks = 0;
const ok = (c, msg, det) => {
  checks++; if(!c) fails++;
  console.log((c ? '  ok  ' : '  FAIL') + '  ' + msg + (!c && det ? ' → ' + det : ''));
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 390, height: 844}, hasTouch: true});
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  await page.setContent('<!doctype html><html><head><meta charset="utf-8">' + styles
    + '</head>' + bodyHtml + '</body></html>');
  await page.addScriptTag({content: BOOT});
  await page.addScriptTag({content: code});
  const K = async src => page.evaluate(s => window.__k.eval(s), src);
  ok(errors.length === 0, 'Skript lädt ohne Fehler', errors[0]);
  // Karten außerhalb des Bildschirms legt der Feed erst, wenn sie hineinkommen
  // (`content-visibility:auto`) — ihr Inhalt hat bis dahin keine Geometrie.
  // Gemessen wird hier aber, wie eine Karte AUSSIEHT, also so, wie sie auf
  // dem Bildschirm liegt. Dass die Regel greift, prüft ein eigener Check.
  await page.addStyleTag({content: '.nf-card{content-visibility:visible!important}'})
    .then(h => h.evaluate(e => e.id = 'cv-aus'));

  await K(`
    players = ${JSON.stringify(PLAYERS)};
    matches = ${JSON.stringify(MATCHES)};
    seasons = ${JSON.stringify(SEASONS)};
    invalidateCache();
    const _rc = simulateEloWithSliders(matches);
    const _d = {}; _rc.history.forEach(h => { _d[h.matchId] = h.deltas; });
    matches.forEach(m => { m.deltas = _d[m.id] || {}; });
    invalidateCache();
    const _g = getGlobalSim();
    seasons.forEach(s => {
      const snap = _g.seasonEndElos[s.id] || {}, pl = _g.seasonPlayed[s.id] || {};
      const top = Object.keys(pl).filter(id => pl[id] > 0)
        .map(id => ({id, elo:Math.round(snap[id] ?? cfg.start_elo), wins:0, losses:0}))
        .sort((a,b) => b.elo - a.elo);
      s.top_elo = JSON.stringify(top.slice(0,3));
      s.player_id = top[0] ? top[0].id : null;
    });
    invalidateCache();
    bindSheetSwipe();
    'bereit'`);

  // ── DER INHALTSTAUSCH HÄNGT AM ENDE DES ZUSCHIEBENS ─────────────────
  //    Beim Zurückgehen schiebt sich das Kind-Blatt nach unten, der Inhalt
  //    wird getauscht, das Eltern-Blatt kommt hoch. Der Tausch baut das
  //    Eltern-Blatt neu, und der Feed kostet dabei gemessen über 100 ms
  //    Hauptthread — 94 % seines Markups sind die SVG der Wappen.
  //    Geplant war er per `setTimeout(200)`, und ein Timer ist nicht das Ende
  //    einer Transition: er läuft ab dem Aufruf, die Transition erst ab dem
  //    nächsten Style-Flush. Der Block fiel damit in die letzten Bilder des
  //    Zuschiebens und riss sie ab.
  //    Gemessen wird der ABSTAND zwischen dem `transitionend` des Zuschiebens
  //    und dem Tausch. Die Position des Blatts taugt dafür nicht — sie steht
  //    in beiden Fassungen auf 100 %, weil der Umbau vor dem nächsten Bild
  //    fertig wird. Und bei den echten 200 ms liegen Timer und Transitionsende
  //    so dicht beieinander, dass der Vergleich zufällig ausfällt: die Dauer
  //    wird deshalb für die Messung heruntergesetzt, damit ein Timer
  //    überhaupt von einem Ende zu unterscheiden ist.
  //    Das Kind-Blatt muss dafür erst stehen: wird es im selben Durchlauf
  //    geöffnet und geschlossen, wechselt sein Transform nie und es gibt
  //    überhaupt keine Transition, die enden könnte.
  console.log('\n═══ DER TAUSCH HÄNGT AM ENDE DES ZUSCHIEBENS ═══');
  const stapel = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const st = document.createElement('style');
    st.id = 'messDauer';
    st.textContent = '#sheet{transition-duration:20ms !important}';
    document.head.appendChild(st);
    K('openSheet("<h3>Eltern</h3><div id=\'elternMark\'>da</div>")');
    window.__swapT = null;
    K('_sheetSetReopen(function(){ window.__swapT = performance.now() - window.__t0;'
      + ' openSheet("<h3>Eltern</h3><div id=\'elternMark\'>da</div>"); })');
    K('_pushCurrentSheet(); openSheet("<h3>Kind</h3>")');
    return K('_sheetStack.length');
  });
  await page.waitForTimeout(500);
  const swap = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const sheet = document.getElementById('sheet');
    // Der eigene Horcher wird VOR dem Schließen gesetzt und läuft damit vor
    // dem des Blatts: das erste Ende ist gemessen, bevor getauscht wird.
    window.__enden = [];
    const horch = (e) => {
      if(e.target === sheet && e.propertyName === 'transform')
        window.__enden.push(performance.now() - window.__t0);
    };
    sheet.addEventListener('transitionend', horch);
    return new Promise(res => {
      window.__t0 = performance.now();
      K('closeSheet()');
      setTimeout(() => {
        sheet.removeEventListener('transitionend', horch);
        const s = document.getElementById('messDauer');
        if(s) s.remove();
        res({tausch: window.__swapT, enden: window.__enden,
             elternDa: !!document.getElementById('elternMark')});
      }, 1200);
    });
  });
  ok(stapel === 1, 'ein Eltern-Blatt liegt auf dem Stapel', String(stapel));
  ok(swap.elternDa, 'nach dem Zurückgehen steht das Eltern-Blatt wieder da');
  ok(swap.tausch != null, 'der Tausch wurde gemessen', String(swap.tausch));
  ok(swap.enden.length >= 1, 'das Zuschieben läuft als Transition zu Ende',
     JSON.stringify(swap.enden));
  // Am Ende gemessen: 5 ms Abstand. Mit dem Timer waren es 180 ms, und in
  // dieser Zeit stand das Blatt unten und wartete.
  const zuEnde = swap.enden[0];
  const abstand = swap.tausch != null && zuEnde != null ? swap.tausch - zuEnde : null;
  ok(abstand != null && abstand >= -5 && abstand <= 100,
     'der Tausch hängt am Ende des Zuschiebens, nicht an einem Timer',
     abstand == null ? 'nicht gemessen' : Math.round(abstand) + ' ms Abstand');

  console.log('\n═══ 1. EINE GESTE GEHÖRT EINEM ═══');
  // Gewischt wird mit echten Touch-Ereignissen. Gemessen werden die beiden
  // Dinge, die der Blatt-Zug tut: preventDefault rufen (damit steht das
  // waagerechte Scrollen still) und das Blatt verschieben.
  await K(`showLaufbahn(${JSON.stringify(IDS[8])})`);
  await page.waitForTimeout(400);
  const gesten = await page.evaluate(async () => {
    const sheet = document.getElementById('sheet');
    const ziel = document.querySelector('.lb-k') || sheet;
    const feuern = (typ, x, y) => {
      const T = new Touch({identifier:1, target:ziel, clientX:x, clientY:y});
      const leer = typ === 'touchend';
      const ev = new TouchEvent(typ, {touches: leer ? [] : [T], changedTouches:[T],
        targetTouches: leer ? [] : [T], bubbles:true, cancelable:true});
      ziel.dispatchEvent(ev);
      return ev;
    };
    const wisch = async (dx, dy) => {
      sheet.style.transform = '';
      feuern('touchstart', 200, 300);
      let verhindert = false;
      for(let i = 1; i <= 10; i++)
        if(feuern('touchmove', 200 + dx*i/10, 300 + dy*i/10).defaultPrevented) verhindert = true;
      // Der Zug zeichnet nur den jüngsten Stand je Bild. Dieselbe Geste
      // wird am gezeichneten Bild gemessen, nicht innerhalb ihres Aufrufs.
      await new Promise(requestAnimationFrame);
      const zug = sheet.style.transform;
      feuern('touchend', 200 + dx, 300 + dy);
      sheet.style.transform = '';
      return {verhindert, gezogen: /translateY\([^0]/.test(zug)};
    };
    return {
      // Ein Querwisch driftet fast immer nach unten — 22 px auf 140 sind
      // eine ruhige Hand, 40 auf 160 eine normale.
      quer:      await wisch(-140, 22),
      querStark: await wisch(-160, 40),
      querZurueck: await wisch(150, 30),
      // Und das Blatt muss weiter zuziehen, sonst hat der Schutz zu viel
      // verboten.
      runter:    await wisch(8, 120),
      schraeg:   await wisch(60, 110)
    };
  });
  ['quer','querStark','querZurueck'].forEach(k => {
    ok(!gesten[k].verhindert && !gesten[k].gezogen,
       `waagerecht (${k}): das Blatt lässt die Geste in Ruhe`,
       JSON.stringify(gesten[k]));
  });
  ['runter','schraeg'].forEach(k => {
    ok(gesten[k].verhindert && gesten[k].gezogen,
       `senkrecht (${k}): das Blatt zieht mit`,
       JSON.stringify(gesten[k]));
  });

  // Die beiden senkrechten Wische haben das Blatt geschlossen, und ein
  // geschlossenes Blatt wird am Ende des Zuschiebens geleert. Vorher blieb
  // sein Inhalt stehen, und die Vitrine darunter wurde in einem Blatt
  // gemessen, das gar nicht mehr offen war.
  await K(`closeSheet(true);showLaufbahn(${JSON.stringify(IDS[8])})`);
  await page.waitForTimeout(400);
  console.log('\n═══ 2. DIE VITRINE IST EIN ZIEL ═══');
  // Fünf Stufen, und jede muss man ansehen können. Wischen allein hat die
  // letzte nicht erreicht — die Geste gehörte dem Blatt. Antippen ist der
  // zweite Weg, und der geht immer.
  const vitrine = await page.evaluate(async () => {
    const d = document.getElementById('lbLeiter');
    if(!d) return {fehlt:true};
    const k = [...d.querySelectorAll('.lb-k')];
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const out = {karten:k.length, schritte:[]};
    // Rückwärts, damit auch der Sprung über die ganze Breite dabei ist.
    for(const i of [6, 0, 3, 1, 5, 2, 4]){
      k[i].click();
      // Erst messen, wenn die Vitrine steht: unter Last lief sie nach einer
      // festen Zeit noch, und die Karte stand 40 px neben der Mitte.
      await warte(700);
      for(let n = 0, vor = -1; n < 25 && Math.abs(d.scrollLeft - vor) > .5; n++){ vor = d.scrollLeft; await warte(120); }
      const mitte = d.scrollLeft + d.clientWidth / 2;
      out.schritte.push({i,
        fokus: k.findIndex(x => x.classList.contains('fokus')),
        // Wie weit die Karte von der Mitte des Fensters weg liegt.
        ab: Math.round(Math.abs(k[i].offsetLeft + k[i].offsetWidth/2 - mitte))});
    }
    return out;
  });
  ok(!vitrine.fehlt && vitrine.karten === 7,
     'die Vitrine steht mit allen sieben Stufen', JSON.stringify(vitrine));
  if(!vitrine.fehlt){
    const daneben = vitrine.schritte.filter(s => s.fokus !== s.i);
    ok(daneben.length === 0, 'jede angetippte Stufe wird die gewählte',
       daneben.map(s => s.i + '→' + s.fokus).join(' '));
    // Nicht nur „irgendwie hin", sondern MITTIG: die Karte in der Mitte ist
    // die große, und eine halb angeschobene Karte ist keine Auswahl.
    const schief = vitrine.schritte.filter(s => s.ab > 2);
    ok(schief.length === 0, 'und liegt danach in der Mitte',
       schief.map(s => s.i + ': ' + s.ab + ' px daneben').join(' '));
  }
  // Der Abstand vor der ersten und hinter der letzten Karte kam aus
  // Prozenten im padding eines Bands, das so breit ist wie sein Inhalt.
  // Safari rechnet sie dabei als null: am Telefon ließ sich der Ordensstern
  // nie in die Mitte schieben, und hier in Chromium war alles grün. Geprüft
  // wird deshalb die Ursache: kein padding, sondern zwei Glieder des Bands
  // mit der halben Restbreite — und Platz genug, die letzte Karte zu mitteln.
  const band = await page.evaluate(() => {
    const d = document.getElementById('lbLeiter'), b = d && d.querySelector('.lb-k-band');
    if(!b) return {fehlt:true};
    const cs = getComputedStyle(b), k = [...d.querySelectorAll('.lb-k')], letzte = k[k.length - 1];
    return {padL:cs.paddingLeft, padR:cs.paddingRight,
      vor:Math.round(parseFloat(getComputedStyle(b, '::before').width)),
      nach:Math.round(parseFloat(getComputedStyle(b, '::after').width)),
      soll:Math.round((d.clientWidth - 156) / 2),
      reicht:Math.round(d.scrollWidth - d.clientWidth - (letzte.offsetLeft + letzte.offsetWidth / 2 - d.clientWidth / 2))};
  });
  ok(!band.fehlt && band.padL === '0px' && band.padR === '0px'
     && Math.abs(band.vor - band.soll) <= 1 && Math.abs(band.nach - band.soll) <= 1 && band.reicht >= -1,
     'die Vitrine hält vor der ersten und hinter der letzten Karte die halbe Breite frei, ohne Prozente im padding',
     JSON.stringify(band));

  // ── Alle Stufen, die Aura und der Fingerabdruck klappen auf ──────────
  //    Sie standen offen unter der Vitrine, einundzwanzig Felder, zehn
  //    Auren und das Sechseck mit seinen Zeilen, und die Vitrine darüber
  //    zeigt die Leiter schon. Frisch geöffnet stehen sie zu, als eine Zeile mit ihrer Zahl, ihr Inhalt entsteht erst
  //    beim Aufklappen; wer aus einem Blatt darüber zurückkommt, findet sie,
  //    wie er sie verließ.
  const teile = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const warte = ms => new Promise(r => setTimeout(r, ms));
    // Bis das Blatt gewechselt hat, höchstens sechs Sekunden: eine feste
    // halbe ist neben drei anderen Suiten zu kurz.
    const bis = async f => { for(let i = 0; i < 60 && !f(); i++) await warte(100); await warte(200); };
    const zeile = k => document.querySelector('#sheet [data-lbteil="' + k + '"]');
    const stand = () => ['stufen', 'aura', 'finger'].map(k => { const z = zeile(k);
      return z ? (z.classList.contains('auf') ? 'auf' : 'zu') + ':' + z.querySelector('.einblick-i').children.length : 'fehlt'; }).join(' ');
    const out = {frisch: stand(), em: ['stufen', 'aura', 'finger'].map(k => { const z = zeile(k), e = z && z.querySelector('.einblick-k em'); return e ? e.textContent : ''; })};
    const _kaura = zeile('aura'); if(_kaura) _kaura.querySelector('.einblick-k').click();
    out.aura = stand();
    const r = document.querySelector('#sheet [data-prestige-regeln]');
    if(r){ r.click(); await bis(() => !zeile('stufen')); out.oben = !zeile('stufen');
      K('closeSheet()'); await bis(() => zeile('stufen')); out.zurueck = stand(); }
    const _kstufen = zeile('stufen'); if(_kstufen) _kstufen.querySelector('.einblick-k').click();
    const _kfinger = zeile('finger'); out.radarZu = document.querySelectorAll('#sheet .fa-radar').length;
    if(_kfinger) _kfinger.querySelector('.einblick-k').click();
    out.radar = document.querySelectorAll('#sheet [data-lbteil="finger"] .fa-radar').length;
    out.beide = stand();
    return out;
  });
  ok(teile.frisch === 'zu:0 zu:0 zu:0' && /^\d+ von 21 erreicht$/.test(teile.em[0]) && /^\d+ Titel$/.test(teile.em[1])
     && /, Platz \d+$/.test(teile.em[2])
     && teile.aura === 'zu:0 auf:2 zu:0' && teile.oben && teile.zurueck === 'zu:0 auf:2 zu:0' && /^auf:1 auf:2 auf:[1-9]/.test(teile.beide) && teile.radarZu === 0 && teile.radar === 1,
     'Alle Stufen, die Aura und der Fingerabdruck stehen zu mit ihrer Zahl, klappen auf und bleiben beim Zurück, wie sie waren',
     JSON.stringify(teile));

  // ── Alle Stufen [§C30] ──────────────────────────────────────────────
  //    Jedes Feld der Leiter steht im Blatt, das eigene ist markiert, und ein
  //    Feld anzutippen legt genau dieses Bild in die Vitrine: seine Stufe in
  //    die Mitte, seinen Grad als gezeigten Knopf. Vorher gab es die Grade
  //    nur als Marken, und wie ein Grad aussieht, sah man nirgends.
  const alle = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const felder = [...document.querySelectorAll('#lbAlle [data-lbfeld]')];
    if(!felder.length) return {fehlt:true};
    const d = document.getElementById('lbLeiter'), k = [...d.querySelectorAll('.lb-k')];
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const jetzt = [...document.querySelectorAll('#lbAlle .lb-feld.jetzt')].map(b => b.getAttribute('data-lbfeld'));
    const bildVon = i => (k[i].querySelector('.lb-k-ins use') || {getAttribute:()=>''}).getAttribute('href');
    const out = {felder:felder.length, jetzt, schritte:[]};
    // Der Ordensstern zählt wie jede Stufe: drei Knöpfe I, II, III und
    // ihre Schwellen. Er stand mit „8 9 10“ und „je 500 eine Zacke“ da.
    out.sternKnoepfe = [...k[6].querySelectorAll('[data-lbgrad]')].map(b => b.textContent.trim()).join(' ');
    out.sternSchwellen = (k[6].querySelector('.lb-k-p') || {}).textContent || '';
    out.zacke = /Zacke/.test(document.querySelector('.lb-root').textContent);
    for(const f of ['5,2', '1,0', '3,1']){
      const [i, g] = f.split(',').map(Number);
      const vorher = bildVon(i);
      document.querySelector('#lbAlle [data-lbfeld="' + f + '"]').click();
      // Auf den Stand warten und nicht auf eine feste Zeit: unter Last war
      // die Leiter nach 700 ms noch unterwegs zum Feld.
      await warte(700);
      for(let t = 0; t < 40 && !(k[i].classList.contains('fokus') && k[i].querySelector('[data-lbgrad="' + g + '"].zeigt')); t++) await warte(100);
      const zeigt = k[i].querySelector('[data-lbgrad].zeigt');
      out.schritte.push({f, fokus: k.findIndex(x => x.classList.contains('fokus')),
        zeigt: zeigt ? +zeigt.getAttribute('data-lbgrad') : null,
        bild: bildVon(i), soll: K('insigniumStufeSvg(INSIGNIEN[' + i + '].key, "Elite", ' + g + ')').match(/href="([^"]+)"/)[1],
        vorher});
    }
    return out;
  });
  ok(!alle.fehlt && alle.felder === 21, 'die Laufbahn zeigt alle einundzwanzig Felder',
     JSON.stringify({felder: alle.felder}));
  ok(!alle.fehlt && alle.jetzt.length === 1, 'genau ein Feld ist das eigene', JSON.stringify(alle.jetzt));
  ok(!alle.fehlt && alle.sternKnoepfe === 'I II III' && /II 6000 · III 6500/.test(alle.sternSchwellen) && !alle.zacke,
     'der Ordensstern steht in der Laufbahn mit den Graden I, II, III und ihren Schwellen',
     JSON.stringify({knoepfe:alle.sternKnoepfe, schwellen:alle.sternSchwellen, zacke:alle.zacke}));
  if(!alle.fehlt){
    const falsch = alle.schritte.filter(s => s.fokus !== +s.f[0] || s.zeigt !== +s.f[2]);
    ok(falsch.length === 0, 'ein angetipptes Feld liegt mit seinem Grad in der Vitrine',
       JSON.stringify(alle.schritte.map(s => ({f:s.f, fokus:s.fokus, zeigt:s.zeigt}))));
    const bild = alle.schritte.filter(s => !s.bild || s.bild.split('#').pop().split('"')[0] === '');
    ok(bild.length === 0 && alle.schritte.every(s => typeof s.bild === 'string' && s.bild.length > 1),
       'und die Vitrine zeigt dessen Bild', JSON.stringify(alle.schritte.map(s => s.bild)));
  }

  console.log('\n═══ 3. JEDES WAPPEN FINDET SEINE VERLÄUFE ═══');
  // Geprüft wird nach JEDEM Tabwechsel und jedem Blatt, denn genau daran
  // hängt es: render() ersetzt #app, openSheet ersetzt das Blatt — der Topf
  // mit den Verläufen steht außerhalb von beidem. Stünde er darin, wäre er
  // beim ersten Tabwechsel weg und jedes Metall danach schwarz.
  const verweise = [];
  for(const t of ['ranking', 'positions', 'awards', 'teams', 'history']){
    verweise.push(await page.evaluate(async (tab) => {
      const K = window.__k.eval.bind(window.__k);
      K('tab = ' + JSON.stringify(tab) + '; render()');
      await new Promise(r => requestAnimationFrame(r));
      const offen = new Set();
      document.querySelectorAll('svg *').forEach(e => {
        ['fill', 'stroke'].forEach(a => {
          const m = (e.getAttribute(a) || '').match(/^url\(#([^)]+)\)$/);
          if(m && !document.getElementById(m[1])) offen.add(m[1]);
        });
      });
      // Seit das Wappen in einer Liste ein `<use>` auf ein Symbol im selben
      // Topf ist [§C30], gilt dieselbe Frage fuer die Symbole: ein Verweis
      // auf eines, das es nicht gibt, wirft keinen Fehler und zeichnet
      // nichts — die Kachel bleibt leer. Gemessen wird deshalb beides.
      const verwaist = new Set();
      document.querySelectorAll('use').forEach(u => {
        const h = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
        const m = h.match(/^#(.+)$/);
        if(m && !document.getElementById(m[1])) verwaist.add(m[1]);
      });
      const t = document.getElementById('insDefs');
      return {tab, topf: !!t && !t.closest('#app') && !t.closest('.sheet'),
              wappen: document.querySelectorAll('svg.ins').length,
              // Gemessen wird das Bauteil der Liste (`.rav`, §C27), nicht
              // jede Zeichnung: die elf Stufen der Laufbahn tragen ihre
              // Verläufe absichtlich selbst und sind kein Verweis [§C30].
              rav: document.querySelectorAll('.rav > svg.ins').length,
              ravUse: document.querySelectorAll('.rav > svg.ins > use').length,
              // Nur die Wappen (`insy…`): im selben Topf stehen seit den
              // Bildern auch die Stufen der Leiter (`inst…`, §C30), und die
              // gehören nicht zu der Frage, wie viele Wappen sich eine
              // Zeichnung teilen.
              symbole: document.querySelectorAll('#insDefs defs > g[id^="insy"]').length,
              offen: [...offen].slice(0, 5), verwaist: [...verwaist].slice(0, 5)};
    }, t));
  }
  for(const ruf of ['showPlayer(players[8].id)', 'showLaufbahn(players[8].id)']){
    verweise.push(await page.evaluate(async (src) => {
      const K = window.__k.eval.bind(window.__k);
      K(src);
      await new Promise(r => requestAnimationFrame(r));
      const offen = new Set();
      document.querySelectorAll('svg *').forEach(e => {
        ['fill', 'stroke'].forEach(a => {
          const m = (e.getAttribute(a) || '').match(/^url\(#([^)]+)\)$/);
          if(m && !document.getElementById(m[1])) offen.add(m[1]);
        });
      });
      // Seit das Wappen in einer Liste ein `<use>` auf ein Symbol im selben
      // Topf ist [§C30], gilt dieselbe Frage fuer die Symbole: ein Verweis
      // auf eines, das es nicht gibt, wirft keinen Fehler und zeichnet
      // nichts — die Kachel bleibt leer. Gemessen wird deshalb beides.
      const verwaist = new Set();
      document.querySelectorAll('use').forEach(u => {
        const h = u.getAttribute('href') || u.getAttribute('xlink:href') || '';
        const m = h.match(/^#(.+)$/);
        if(m && !document.getElementById(m[1])) verwaist.add(m[1]);
      });
      const t = document.getElementById('insDefs');
      return {tab: src.split('(')[0], topf: !!t && !t.closest('#app') && !t.closest('.sheet'),
              wappen: document.querySelectorAll('svg.ins').length,
              // Gemessen wird das Bauteil der Liste (`.rav`, §C27), nicht
              // jede Zeichnung: die elf Stufen der Laufbahn tragen ihre
              // Verläufe absichtlich selbst und sind kein Verweis [§C30].
              rav: document.querySelectorAll('.rav > svg.ins').length,
              ravUse: document.querySelectorAll('.rav > svg.ins > use').length,
              // Nur die Wappen (`insy…`): im selben Topf stehen seit den
              // Bildern auch die Stufen der Leiter (`inst…`, §C30), und die
              // gehören nicht zu der Frage, wie viele Wappen sich eine
              // Zeichnung teilen.
              symbole: document.querySelectorAll('#insDefs defs > g[id^="insy"]').length,
              offen: [...offen].slice(0, 5), verwaist: [...verwaist].slice(0, 5)};
    }, ruf));
  }
  console.log('  Wappen je Ansicht: '
    + verweise.map(v => v.tab + '→' + v.wappen).join('  '));
  const ohneTopf = verweise.filter(v => !v.topf);
  // Er muss AUSSERHALB von #app und dem Blatt stehen, nicht nur irgendwo:
  // darin nimmt ihn das nächste render() mit, und dann hängt jedes Metall
  // daran, dass ihn zufällig jemand neu anlegt.
  ok(ohneTopf.length === 0,
     'der Topf mit den Verläufen steht außerhalb von #app und dem Blatt',
     ohneTopf.map(v => v.tab).join(', '));
  const gezeigt = verweise.filter(v => v.wappen > 0);
  ok(gezeigt.length >= 4, 'es werden überhaupt Wappen gezeichnet',
     verweise.map(v => v.tab + ':' + v.wappen).join(' '));
  const kaputt = verweise.filter(v => v.offen.length);
  ok(kaputt.length === 0, 'kein Verweis zeigt auf einen Verlauf, den es nicht gibt',
     kaputt.map(v => v.tab + ': ' + v.offen.join(', ')).join(' | '));
  const leer = verweise.filter(v => v.verwaist.length);
  ok(leer.length === 0, 'kein Verweis zeigt auf ein Symbol, das es nicht gibt',
     leer.map(v => v.tab + ': ' + v.verwaist.join(', ')).join(' | '));
  // Und die Wappen einer Ansicht sind wirklich Verweise: sonst stehen in der
  // Liste wieder 76 Kopien derselben Zeichnung.
  const kopien = verweise.filter(v => v.rav > 0 && v.ravUse < v.rav);
  ok(kopien.length === 0, 'jedes Wappen des Listen-Bauteils ist ein Verweis',
     kopien.map(v => v.tab + ': ' + v.ravUse + ' von ' + v.rav).join(' | '));
  // Geteilt wird, wo mehr Wappen stehen als Spieler — in den Awards
  // dieselben Gesichter mehrmals. In der Rangliste steht jeder einmal, und
  // ob zwei dieselbe Zeichnung tragen, hängt an ihrem Prestige: seit den
  // Chroniken nach Stufe trug jeder der elf eine eigene, und „jede Ansicht
  // teilt" war eine Aussage über die Daten, nicht über den Topf.
  const viele = verweise.filter(v => v.rav >= 10);
  ok(viele.length > 0 && viele.every(v => v.symbole >= 1) && viele.some(v => v.symbole < v.rav),
     'viele Wappen teilen wenige Zeichnungen',
     verweise.map(v => v.tab + ':' + v.symbole + '/' + v.rav).join(' '));

  console.log('\n═══ 4. IM HINTERGRUND WIRD NICHT GELADEN ═══');
  // Der Takt ruft nicht mehr blind. Geprüft wird an der Stelle, an der es
  // zählt: wie oft `loadAll` wirklich gerufen wird.
  const takt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K('globalThis.__ALT_LOAD = loadAll; globalThis.__RUFE = 0;'
      + ' loadAll = () => { globalThis.__RUFE++; };');
    const zeig = v => Object.defineProperty(document, 'hidden',
      {configurable:true, get:() => v});
    const zahl = () => K('globalThis.__RUFE');
    const blatt = document.getElementById('sheet');
    blatt.classList.remove('show');
    K('tab = "ranking"');

    zeig(true);  K('_tickDaten()');
    const versteckt = zahl();
    zeig(false); K('_tickDaten()');
    const sichtbar = zahl();
    // Zurück aus dem Hintergrund: sofort, nicht erst beim nächsten Takt.
    document.dispatchEvent(new Event('visibilitychange'));
    const zurueck = zahl();
    // Ein offenes Blatt wird nicht unter den Fingern neu gezeichnet —
    // diese Bedingung stand schon im alten Takt und muss bleiben.
    blatt.classList.add('show'); K('_tickDaten()');
    const mitBlatt = zahl();
    blatt.classList.remove('show');
    // Und der Eingabe-Tab auch nicht.
    K('tab = "match"'); K('_tickDaten()');
    const imMatch = zahl();

    K('tab = "ranking"; loadAll = globalThis.__ALT_LOAD;');
    delete document.hidden;
    return {versteckt, sichtbar, zurueck, mitBlatt, imMatch};
  });
  ok(takt.versteckt === 0, 'versteckt: kein Laden',
     takt.versteckt + ' Aufrufe');
  ok(takt.sichtbar === 1, 'sichtbar: der Takt lädt',
     takt.sichtbar + ' Aufrufe');
  ok(takt.zurueck === 2, 'zurück aus dem Hintergrund: sofort, nicht erst in 30 Sekunden',
     takt.zurueck + ' Aufrufe');
  ok(takt.mitBlatt === 2 && takt.imMatch === 2,
     'offenes Blatt und Eingabe-Tab bleiben in Ruhe',
     'Blatt ' + takt.mitBlatt + ', Match ' + takt.imMatch);

  console.log('\n═══ DER REKORDE-REITER ═══');
  // Gemessen statt behauptet — und zwar am gerenderten Reiter mit den
  // echten Partien: fuenf Kammern, eine Besitzleiste, die dieselben
  // Haltungen zählt wie die Karten, und ein Filter, der genau eine Kammer
  // stehen lässt.
  const CHRONICLES_N = await page.evaluate(() => window.__k.eval('CHRONICLES.length'));
  const rek = await page.evaluate(() => {
    window.__k.eval('tab = "awards"; awView = "rekorde"; rekKammer = ""; render()');
    return {
      karten: document.querySelectorAll('#app .rek').length,
      kammern: [...document.querySelectorAll('#app .rek-g-n')].map(e => e.textContent.trim()),
      saeulen: [...document.querySelectorAll('#app .rek-sl .z')].map(e => +e.textContent),
      offen: [...document.querySelectorAll('#app .rek.offen')].length,
      // Die Chips mit ihrer Zahl. „Alle" steht zuerst und nennt den ganzen
      // Katalog; ohne die Zahlen war nicht zu sehen, ob eine Kammer
      // ueberhaupt gefuellt ist, und wieviele Rekorde es gibt.
      chips: [...document.querySelectorAll('#app .rek-kammern button')].map(b => ({
        k: b.dataset.rekkammer,
        n: +(b.querySelector('.n') || {textContent:''}).textContent })),
      // Und jede Kammer muss anklickbar sein: eine Leiste, die auf 430
      // Pixeln nicht zu erreichen ist, versteckt ihre Rekorde.
      leiste: (() => { const e = document.querySelector('#app .rek-kammern');
        return e ? {scroll: e.scrollWidth, sicht: e.clientWidth,
          schrift: Math.min(...[...e.querySelectorAll('button')].map(b => parseFloat(getComputedStyle(b).fontSize))),
          hoehe: Math.min(...[...e.querySelectorAll('button')].map(b => b.getBoundingClientRect().height))} : null; })(),
      // Die Besitzleiste trägt Zahl, Säule und Gesicht — und das Gesicht lief
      // unten aus der Karte.
      besitz: (() => { const k = document.querySelector('#app .rek-besitz');
        if(!k) return null; const r = k.getBoundingClientRect();
        return [...k.querySelectorAll('.rek-sl > *')].filter(x => { const q = x.getBoundingClientRect();
          return q.bottom > r.bottom - 1 || q.top < r.top; }).length; })()
    };
  });
  ok(rek.kammern.length === 5, 'der Reiter zeigt fuenf Kammern', rek.kammern.join(' · '));
  // Jeder Chip nennt seine Zahl, und „Alle" nennt den ganzen Katalog.
  const chipSoll = await page.evaluate(() => window.__k.eval(
    `(function(){ const z = {}; CHRONICLES.forEach(c => z[c.kind] = (z[c.kind]||0)+1);
       return z; })()`));
  const chipFehler = rek.chips.filter(c => c.k
    ? c.n !== chipSoll[c.k] : c.n !== CHRONICLES_N);
  ok(rek.chips.length === 6 && chipFehler.length === 0,
     'jeder Kammer-Chip nennt seine Zahl, „Alle" den ganzen Katalog',
     rek.chips.map(c => (c.k || 'alle') + ':' + c.n).join(' · '));
  // Die Kammern stehen ohne Wischen da, in lesbarer Größe und als Ziel,
  // das man trifft: als scrollende Leiste standen sechs Wörter in 11,5 px
  // eng aneinander, und die letzten beiden lagen hinter dem Rand.
  ok(rek.leiste && rek.leiste.scroll <= rek.leiste.sicht + 1 && rek.leiste.schrift >= 12.5 && rek.leiste.hoehe >= 34,
     'die Kammerfelder stehen auf dem Telefon vollstaendig und gross genug da',
     JSON.stringify(rek.leiste));
  ok(rek.besitz === 0, 'die Besitzleiste traegt Zahl, Säule und Gesicht innerhalb ihrer Karte',
     rek.besitz + ' Teile ragen hinaus');
  ok(rek.karten === CHRONICLES_N, 'jeder Rekord des Katalogs hat eine Karte',
     rek.karten + ' von ' + CHRONICLES_N);
  // Die Besitzleiste zählt dieselben Haltungen, die die Karten zeigen — und
  // zwar die, die ein Rekord SIND: eine Schattenseite und eine negative
  // Fuegung zaehlen nicht mit [§C25].
  const haltungen = await page.evaluate(() => window.__k.eval(
    `Object.values(allChronicles().byId)
       .reduce((n, e) => n + (e.neg ? 0 : e.pids.length), 0)`));
  const summe = rek.saeulen.reduce((a, b) => a + b, 0);
  ok(summe === haltungen, 'die Besitzleiste zählt so viele Haltungen wie die Tafel',
     summe + ' vs ' + haltungen);
  // Und sie sagt dieselbe Zahl wie das Podest der Ewigen Tafel und das
  // Profil. Sie tat es nicht: Martins Saeule stand auf 13, seine
  // Podestkarte auf „10 Rek.", und beides war unter demselben Wort zu
  // lesen. Gemessen wird je Spieler, nicht als Summe — eine Summe stimmt
  // auch dann, wenn zwei Spieler ihre Zahlen tauschen.
  const einig = await page.evaluate(() => window.__k.eval(
    `(function(){
       return rekordZaehlung().map(z => ({
         n: pname(z.pid), leiste: z.n,
         podest: chroniclesOfPlayer(z.pid).filter(x => !x.neg).length
       })).filter(r => r.leiste !== r.podest);
     })()`));
  ok(einig.length === 0, 'die Besitzleiste sagt je Spieler dieselbe Zahl wie das Podest',
     einig.map(r => r.n + ': ' + r.leiste + ' vs ' + r.podest).join(' · '));
  // In der Leiste steht nur, wer etwas hält: bei fünfzig Spielern war sie
  // zur Hälfte aus gestrichelten Nullen. Jede Säule trennt Leistung (Gold)
  // und Fügung (Silber), und vorn steht, wer mehr durch Leistung hält — als
  // eine Säule stand ein Halter von fünf Fügungen neben den Besten.
  const saeule = await page.evaluate(() => {
    window.__k.eval('tab = "awards"; awView = "rekorde"; rekKammer = ""; render()');
    const soll = window.__k.eval(`(function(){ const n = {}, f = {};
      Object.keys(allChronicles().byId).forEach(c => { const e = allChronicles().byId[c];
        if(e.neg) return; e.pids.forEach(p => { n[p] = (n[p]||0)+1;
          if(CHRONICLE_BY_ID[c].kind === 'fuegung') f[p] = (f[p]||0)+1; }); });
      return {n, f}; })()`);
    const ist = [...document.querySelectorAll('#app .rek-sl')].map(e => ({
      pid: e.dataset.tplayer, n: +e.querySelector('.z').textContent,
      fh: parseFloat((e.querySelector('.b i.f') || {style:{}}).style.height) || 0,
      lh: parseFloat((e.querySelector('.b i.l') || {style:{}}).style.height) || 0 }));
    return {soll, ist, kopf: (document.querySelector('#app .rek-bk .r') || {}).textContent || ''};
  });
  const nullen = saeule.ist.filter(z => !z.n).length;
  const halterSoll = Object.keys(saeule.soll.n).length;
  ok(nullen === 0 && saeule.ist.length === Math.min(12, halterSoll),
     'die Besitzleiste zeigt nur, wer einen Rekord hält',
     saeule.ist.length + ' Säulen, ' + nullen + ' mit null, ' + halterSoll + ' Halter');
  const teilFalsch = saeule.ist.filter(z => {
    const f = saeule.soll.f[z.pid] || 0, l = (saeule.soll.n[z.pid] || 0) - f;
    return (f > 0) !== (z.fh > 0) || (l > 0) !== (z.lh > 0)
      || (f && l && Math.abs(z.fh / z.lh - f / l) > 0.05);
  });
  ok(teilFalsch.length === 0 && saeule.ist.some(z => z.fh > 0),
     'jede Säule trennt Leistung und Fügung im richtigen Verhältnis',
     teilFalsch.map(z => z.pid).join(', ') || 'stimmt');
  const leistung = saeule.ist.map(z => z.n - (saeule.soll.f[z.pid] || 0));
  ok(leistung.every((l, i) => !i || leistung[i - 1] >= l),
     'vorn steht, wer mehr durch Leistung hält', leistung.join(' '));
  ok(/^\d+ von \d+ vergeben$/.test(saeule.kopf.trim()),
     'der Kopf der Leiste sagt, wie viele Rekorde vergeben sind', saeule.kopf.trim());
  // Ein Rekord, den niemand hält, steht gestrichelt da statt zu fehlen.
  const unbesetzt = await page.evaluate(() => window.__k.eval(
    `(function(){ const h = chronicleHolders();
       return CHRONICLES.filter(c => !h[c.id]).length; })()`));
  ok(rek.offen === unbesetzt, 'jeder unbesetzte Rekord steht gestrichelt in seiner Kammer',
     rek.offen + ' gezeigt, ' + unbesetzt + ' unbesetzt');
  // Der Kammerfilter zeigt genau eine Kammer.
  const gefiltert = await page.evaluate(() => {
    window.__k.eval('rekKammer = "fuegung"; render()');
    const n = document.querySelectorAll('#app .rek-g-n').length;
    // Gemessen wird die KAMMER, nicht die Farbe: eine Fuegung, die von einer
    // Niederlage erzaehlt, traegt Rot und bleibt trotzdem eine Fuegung.
    const nurFuegung = [...document.querySelectorAll('#app .rek')]
      .every(e => e.dataset.kammer === 'fuegung');
    window.__k.eval('rekKammer = ""; render()');
    return {n, nurFuegung};
  });
  ok(gefiltert.n === 1 && gefiltert.nurFuegung,
     'der Kammerfilter zeigt genau eine Kammer', JSON.stringify(gefiltert));
  // Und jede Kammer zeigt genau ihre Zahl, „Alle" den ganzen Katalog. Ein
  // Rekord, den ein Filter verschluckt, ist unsichtbar — und genau das
  // faellt sonst niemandem auf.
  const jeKammer = await page.evaluate(() => {
    const K = s => window.__k.eval(s);
    const soll = K(`(function(){ const z = {}; CHRONICLES.forEach(c =>
      z[c.kind] = (z[c.kind]||0)+1); return z; })()`);
    const out = {};
    Object.keys(soll).concat(['']).forEach(k => {
      K('rekKammer = ' + JSON.stringify(k) + '; render()');
      out[k || 'alle'] = {ist: document.querySelectorAll('#app .rek').length,
                          soll: k ? soll[k] : K('CHRONICLES.length')};
    });
    K('rekKammer = ""; render()');
    return out;
  });
  const kammerFehler = Object.keys(jeKammer)
    .filter(k => jeKammer[k].ist !== jeKammer[k].soll)
    .map(k => k + ': ' + jeKammer[k].ist + ' statt ' + jeKammer[k].soll);
  ok(kammerFehler.length === 0,
     'jede Kammer zeigt ihre Zahl und „Alle" den ganzen Katalog',
     kammerFehler.join(' · ')
     || Object.keys(jeKammer).map(k => k + ':' + jeKammer[k].ist).join(' · '));

  // ── Was negativ ist, traegt Rot und zaehlt nicht ──────────────────
  // „Die bitterste Pleite" stand im Profil golden zwischen den Titeln und
  // machte aus sechs Rekorden sieben. Rot ist die Richtung [§C25], und ein
  // Rekord ist etwas, das man geholt hat.
  const negRot = await page.evaluate(() => {
    const K = s => window.__k.eval(s);
    // Ein Spieler, der etwas Negatives haelt.
    const pid = K(`(function(){ const p = players.find(p => chroniclesOfPlayer(p.id)
      .some(x => x.neg) && chroniclesOfPlayer(p.id).some(x => !x.neg));
      return p ? p.id : ''; })()`);
    if(!pid) return {keiner:true};
    const alle = K(`chroniclesOfPlayer('${pid}').length`);
    const positiv = K(`chroniclesOfPlayer('${pid}').filter(x => !x.neg).length`);
    K(`tab = "ranking"; render(); showPlayer('${pid}')`);
    const wrap = document.querySelector('#sheet .pp-root') || document.querySelector('#sheet');
    const karten = [...wrap.querySelectorAll('.chron-one')];
    const rot = karten.filter(e => {
      const c = getComputedStyle(e).getPropertyValue('--tt').trim();
      return /f0566a/i.test(c);
    }).length;
    // Das Profil hat mehrere Abschnittsköpfe — gesucht ist der ueber den
    // Rekord-Karten, nicht der erste im Blatt.
    const kopf = [...wrap.querySelectorAll('.pp-sec-title')].find(e => {
      const h = e.querySelector('h4');
      return h && /^(Liga-Rekord|Schattenseite)/.test(h.textContent.trim());
    });
    const zahl = kopf ? kopf.querySelector('.m') : null;
    // Steht die Schattenseite hinten?
    const negIdx = karten.map((e, i) => e.classList.contains('schatten') ? i : -1)
      .filter(i => i >= 0);
    const erste = karten.length ? Math.min(...negIdx) : -1;
    K('closeSheet && closeSheet()');
    return {alle, positiv, karten: karten.length, rot,
            zahl: zahl ? +zahl.textContent.trim() : null,
            negZuerst: erste === 0 && positiv > 0};
  });
  ok(!negRot.keiner, 'es gibt ein Profil mit Rekord und Schattenseite',
     JSON.stringify(negRot));
  ok(negRot.rot === negRot.alle - negRot.positiv,
     'jede negative Karte im Profil ist rot, keine andere',
     negRot.rot + ' rot von ' + (negRot.alle - negRot.positiv) + ' negativen');
  // Neben „Liga-Rekorde" stand die Zahl der positiven Rekorde, über zwei
  // Karten und „N weitere“; keine der beiden Zahlen ergab die andere. Jetzt
  // steht neben dem Kopf keine Zahl [§C45].
  ok(negRot.zahl === null && negRot.positiv > 0,
     'neben „Liga-Rekorde" steht keine Zahl',
     negRot.zahl + ' neben dem Kopf, ' + negRot.positiv + ' positive Rekorde');
  ok(negRot.negZuerst === false, 'und das Negative steht nicht an erster Stelle');

  // ── Der offene Feed frischt sich auf ──────────────────────────────
  // `_isNewsFeedOpen` fragte nach `.nv-list-flat` — einer Klasse aus dem
  // alten Mini-Popup, die der Feed seit dem Umbau nicht mehr setzt. Damit war
  // er nie „offen", und eine Story, die per Realtime hereinkam, erschien erst
  // beim naechsten Oeffnen.
  const feedOffen = await page.evaluate(() => {
    const K = s => window.__k.eval(s);
    K('_cache._stories = _buildStories(); _cache._consolFrom = null; _cache._frischVon = null;');
    K('openNewsFeed(); _newsFeedRest()');
    const offen = K('_isNewsFeedOpen()');
    const karten = document.querySelectorAll('#sheet .nf-card').length;
    // Und die Auffrischung zeichnet wirklich NEU. Gezaehlt reicht nicht:
    // dieselbe Zahl steht auch da, wenn gar nichts passiert ist. Eine Marke
    // an einer Karte ueberlebt nur, wenn niemand neu zeichnet.
    const erste = document.querySelector('#sheet .nf-card');
    if(erste) erste.dataset.marke = 'alt';
    K('_refreshOpenNewsViews(); _newsFeedRest()');
    const nachher = document.querySelectorAll('#sheet .nf-card').length;
    const markeWeg = !document.querySelector('#sheet .nf-card[data-marke="alt"]');
    K('closeSheet && closeSheet()');
    const zu = K('_isNewsFeedOpen()');
    return {offen, karten, nachher, zu, markeWeg};
  });
  // Zuerst, was man sieht: die ersten Tage sofort, der Rest nach dem ersten
  // Bild — und dann alle Karten. Ein Klick auf eine nachgereichte Karte
  // öffnet ihr Blatt.
  const feedTeil = await page.evaluate(async () => {
    const K = s => window.__k.eval(s), w = ms => new Promise(r => setTimeout(r, ms));
    K('closeSheet(true); openNewsFeed()');
    const sofort = document.querySelectorAll('#sheet .nf-card').length;
    const erwartet = sofort + K('_newsFeedOffen ? _newsFeedOffen.jobs.reduce((n,j)=>n+j.anzahl,0) : 0');
    // Idle-Takte richten sich nach der Browserlast, nicht nach einer festen
    // Zahl Millisekunden. Auf die vollständige Liste warten, ohne ihren
    // synchronen Prüf-Flush aufzurufen und damit die Zusicherung zu umgehen.
    await new Promise((resolve, reject) => {
      const liste = document.querySelector('#sheet .nf-liste');
      let timer;
      const horch = new MutationObserver(() => {
        if(!K('_newsFeedOffen === null')) return;
        clearTimeout(timer); horch.disconnect(); resolve();
      });
      if(K('_newsFeedOffen === null')){ resolve(); return; }
      horch.observe(liste, {childList:true, subtree:true});
      // Nur ein Sicherheitsende für einen wirklich steckengebliebenen
      // Auftrag, keine Zusicherung über die Geschwindigkeit eines Geräts.
      timer = setTimeout(() => { horch.disconnect(); reject(new Error('Der Feed-Auftrag wird nicht vollständig fertig.')); }, 60000);
    });
    const danach = document.querySelectorAll('#sheet .nf-card').length;
    const letzte = [...document.querySelectorAll('#sheet .nf-liste .nf-card')].pop();
    const titel = letzte ? (letzte.querySelector('.nf-h') || {}).textContent : '';
    if(letzte) letzte.click();
    await w(400);
    const blatt = !!titel && ((document.getElementById('nd') || {}).innerText || '').indexOf(titel.trim().slice(0, 20)) >= 0;
    K('closeNewsDetail(); closeSheet(true)');
    return {sofort, danach, erwartet, blatt};
  });
  ok(feedTeil.sofort >= 8 && feedTeil.sofort <= 15 && feedTeil.danach === feedTeil.erwartet
     && feedTeil.danach > feedTeil.sofort * 2 && feedTeil.blatt,
     'der Feed zeichnet zuerst die oberen Tage und reicht den Rest nach dem ersten Bild nach',
     JSON.stringify(feedTeil));
  ok(feedOffen.offen === true, 'der offene News-Feed wird als offen erkannt',
     JSON.stringify(feedOffen));
  ok(feedOffen.karten > 0 && feedOffen.nachher === feedOffen.karten
     && feedOffen.markeWeg === true,
     'und die Auffrischung zeichnet ihn wirklich neu',
     feedOffen.karten + ' → ' + feedOffen.nachher
     + (feedOffen.markeWeg ? ', neu gezeichnet' : ', die alte Karte steht noch'));
  ok(feedOffen.zu === false, 'geschlossen ist er nicht mehr offen');

  console.log('\n═══ DIE TAFEL ═══');
  // Gemessen am gerenderten Feed: ein Tageskopf je Kalendertag, jede Karte
  // unter ihrem eigenen Tag, Filterchips mit Anzahl und ein Gelesen-Knopf,
  // der die Zahl der offenen Karten nennt. Vorher trennte die Tage eine
  // duenne Zeile, die man beim Scrollen uebersah: zwei Spieltage lasen sich
  // als einer.
  const tafel = await page.evaluate(() => {
    // Der Cache wird sonst aus der DB gefuellt; im Harness gibt es keine.
    // Der Generator liefert dieselben Stories, die die App persistiert haette.
    // Die Insignium-Karte entsteht nur am letzten Spieltag; die App hat die
    // der Tage davor längst gespeichert. Ohne sie hing die Seite „Zeichen"
    // daran, ob gerade der letzte Spieltag eine Stufe bewegt hat — die
    // Bewegung des Vortags wird deshalb nachgetragen, wie sie in der
    // Datenbank stünde.
    window.__k.eval(`globalThis.__mitZeichen = function(){
      const alle = matches, tage = [...new Set(alle.map(m => tagKey(mts(m))))].sort(), frueher = [];
      for(let i = tage.length - 2; i >= Math.max(0, tage.length - 8) && !frueher.length; i--){
        matches = alle.filter(m => tagKey(mts(m)) <= tage[i]); invalidateCache();
        try { frueher.push(..._buildStories().filter(s => (s.dataRef || {}).type === 'insignium_tag')); }
        finally { matches = alle; invalidateCache(); }
      }
      const jetzt = _buildStories(), da = new Set(jetzt.map(s => s.id));
      return jetzt.concat(frueher.filter(s => !da.has(s.id)));
    };
    // Erst rechnen, dann zuweisen: der Nachtrag ersetzt \`_cache\` (invalidateCache),
    // und eine Zuweisung in einem Ausdruck schriebe in das alte Objekt.
    const mitZeichen = __mitZeichen();
    _cache._stories = mitZeichen.sort((a,b)=>new Date(b.when)-new Date(a.when)); _cache._consolFrom = null; _cache._frischVon = null; openNewsFeed(); _newsFeedRest()`);
    const sheet = document.getElementById('sheet');
    const koepfe = sheet ? [...sheet.querySelectorAll('.nf-tag')] : [];
    const gruppen = sheet ? [...sheet.querySelectorAll('.nf-feed')] : [];
    // Wie viele verschiedene Kalendertage tragen die Karten wirklich?
    const tage = window.__k.eval(`(function(){
      const s = getStoriesCache();
      return new Set(s.map(x => tagKey(x.when))).size;
    })()`);
    const chips = (sheet ? [...sheet.querySelectorAll('.nf-chip-f')] : []).map(e => ({
      text: e.textContent.trim(), zahl: e.querySelector('i') ? +e.querySelector('i').textContent : null
    }));
    const knopf = sheet ? sheet.querySelector('.nf-gelesen') : null;
    const offen = window.__k.eval(`getStoriesCache().filter(x => !_newsLoadSeen().has(x.id)).length`);
    // Steht jede Karte unter dem Kopf ihres eigenen Tages?
    let falscherTag = 0;
    koepfe.forEach((k, i) => {
      const datum = (k.querySelector('.nf-tag-dt') || {}).textContent || '';
      const feed = gruppen[i];
      if(!feed) return;
      [...feed.querySelectorAll('.nf-card')].forEach(c => {
        const sid = c.dataset.sid;
        const soll = window.__k.eval(`(function(){
          const s = getStoriesCache().find(x => x.id === ${JSON.stringify(sid)});
          return s ? _newsDayDate(s.when) : '';
        })()`);
        if(soll && soll !== datum.trim()) falscherTag++;
      });
    });
    const k0 = koepfe[0] || null;
    const wt = k0 ? k0.querySelector('.nf-tag-wt') : null;
    const dt = k0 ? k0.querySelector('.nf-tag-dt') : null;
    // Steht im Kopf eine Zeile, die eine Karte darunter wortgleich wiederholt?
    let kopfDoppelt = 0, kopfDoppeltBsp = '';
    koepfe.forEach((k, i) => {
      const zeilen = [...k.querySelectorAll('.nf-tag-wt, .nf-tag-dt')]
        .map(e => e.textContent.trim()).filter(Boolean);
      const feed = gruppen[i];
      if(!feed) return;
      const titel = [...feed.querySelectorAll('.nf-h')].map(e => e.textContent.trim());
      zeilen.forEach(z => { if(titel.indexOf(z) >= 0){ kopfDoppelt++; kopfDoppeltBsp = z; } });
    });
    // Die Karte des Tages: hoechstens eine je Tag, und sie bleibt an ihrer
    // Uhrzeit stehen. Sie nach oben zu ziehen waere genau die Umsortierung,
    // die der Feed nicht mehr macht.
    let tagesKarten = 0, mehrfach = 0, nichtBeste = 0, tagOhneSpiel = 0;
    gruppen.forEach((feed, i) => {
      // An einem Tag ohne Partie ist nichts passiert, was ihn von einem
      // anderen unterscheidet: dort stand sonst ein Fun Fact gross im Bild.
      const kopf = koepfe[i];
      // Gefragt wird die App, nicht das Markup: die Bilanz des Tages stand
      // frueher als Zeile im Kopf und diente hier als Ersatzsignal — sie ist
      // raus, der Tagesschluessel steht dafuer am Kopf.
      const gespielt = kopf && window.__k.eval('_newsTagMs')(kopf.dataset.tag).length;
      if(!gespielt && feed.querySelector('.nf-card.nf-gross')) tagOhneSpiel++;
    });
    gruppen.forEach(feed => {
      const gr = [...feed.querySelectorAll('.nf-card.nf-gross')];
      tagesKarten += gr.length;
      if(gr.length > 1) mehrfach++;
      if(gr.length !== 1) return;
      // Traegt sie wirklich den hoechsten Nachrichtenwert ihres Tages?
      const ids = [...feed.querySelectorAll('.nf-card')].map(c => c.dataset.sid);
      // Gewertet wird nur, wer das Band tragen darf: Breaking ist im Feed
      // schon die lauteste Karte, der Spieler des Tages steht an jedem
      // Spieltag da, und ein Rueckblick gehoert keinem Tag [§C33]. Die
      // Frage stellt `_newsTagKarteWuerdig` — hier stand vorher eine
      // zweite Liste dafuer [§C27].
      const beste = window.__k.eval(`(function(){
        const ids = ${JSON.stringify(ids)};
        const s = getStoriesCache().filter(x => ids.indexOf(x.id) >= 0)
          .filter(_newsTagKarteWuerdig);
        s.sort((a,b) => (_newsTagSpannung(b)-_newsTagSpannung(a))
          || ((b.prio||0)-(a.prio||0)) || String(a.id||'').localeCompare(String(b.id||'')));
        return s.length ? s[0].id : '';
      })()`);
      if(beste && beste !== gr[0].dataset.sid) nichtBeste++;
    });
    return {koepfe: koepfe.length, tage, chips, falscherTag,
            kopfDoppelt, kopfDoppeltBsp, tagesKarten, mehrfach, nichtBeste, tagOhneSpiel,
            knopfText: knopf ? knopf.textContent.trim() : '', offen,
            wochentag: wt ? wt.textContent.trim() : '',
            datum: dt ? dt.textContent.trim() : '',
            roh: k0 ? k0.innerHTML.slice(0, 160) : ('kein Kopf; sheet=' + (!!sheet) + ' html=' + (sheet ? sheet.innerHTML.length : 0))};
  });
  ok(tafel.koepfe === tafel.tage, 'jeder Kalendertag bekommt genau einen Kopf',
     tafel.koepfe + ' Koepfe, ' + tafel.tage + ' Tage');
  ok(tafel.falscherTag === 0, 'jede Karte steht unter dem Kopf ihres Tages',
     tafel.falscherTag + ' daneben');
  ok(/^[A-ZÄÖÜ][a-zäöü]+$/.test(tafel.wochentag || '') && /\d{2}\.\d{2}\.\d{2}/.test(tafel.datum || ''),
     'der Kopf nennt Wochentag und Datum', (tafel.wochentag + ' ' + tafel.datum).trim() || tafel.roh);
  // Jede Karte steht auf genau einer Seite: die Zahlen der fünf Seiten
  // ergeben zusammen „Alle". Vorher gab es nur Tafel und Spieltag, und die
  // Ehrung, die Fun Facts und die Saison fand man nur unter „Alle".
  const seiten = tafel.chips.filter(c => !/^(Alle|Breaking)/.test(c.text));
  ok(tafel.chips.map(c => c.text.replace(/\d+$/, '')).join(',') === 'Alle,Breaking,Tafel,Spieltag,Zeichen,Ehrung,Liga'
     && seiten.reduce((n, c) => n + c.zahl, 0) === tafel.chips[0].zahl && seiten.every(c => c.zahl > 0),
     'sieben Filterchips, nicht elf Rubriken: Alle, Breaking und fünf Seiten, auf denen jede Karte genau einmal steht',
     tafel.chips.map(c => c.text).join(' · '));
  ok(tafel.chips.every(c => c.zahl !== null), 'jeder Chip traegt seine Anzahl',
     tafel.chips.map(c => c.zahl).join(', '));
  ok(!tafel.offen || tafel.knopfText.indexOf(String(tafel.offen)) >= 0,
     'der Gelesen-Knopf nennt die Zahl der offenen Karten',
     tafel.knopfText + ' / ' + tafel.offen);
  ok(tafel.kopfDoppelt === 0,
     'der Tageskopf wiederholt keine Schlagzeile aus seinem Tag',
     tafel.kopfDoppelt + ' doppelt: ' + tafel.kopfDoppeltBsp);
  ok(tafel.tagesKarten > 0 && tafel.mehrfach === 0,
     'hoechstens eine Karte des Tages je Tag',
     tafel.tagesKarten + ' Karten, ' + tafel.mehrfach + ' Tage mit mehreren');
  ok(tafel.nichtBeste === 0, 'die Karte des Tages traegt die spannendste Geschichte ihres Tages',
     tafel.nichtBeste + ' daneben');
  ok(tafel.tagOhneSpiel === 0, 'an einem Tag ohne Partie gibt es keine Karte des Tages',
     tafel.tagOhneSpiel + ' Tage');

  console.log('\n═══ DIE STORY-BLAETTER ═══');
  // Jedes Blatt hat denselben Bau: Kopf mit Wappen und Rang, dann die Mitte,
  // dann der Weg weiter. Vorher brachte jeder der einunddreissig Typen sein
  // eigenes mit, und wer zwei nacheinander oeffnete, fand nichts an derselben
  // Stelle.
  const blaetter = await page.evaluate(() => {
    const roh = window.__k.eval('JSON.stringify((function(){\n'
      + '  const roh = _buildStories();\n'
      + '  const alle = _consolidateStories(roh.slice().sort((a,b)=>new Date(b.when)-new Date(a.when)));\n'
      + '  const out = [], gesehen = {};\n'
      + '  alle.forEach(s => { const t = (s.dataRef||{}).type || "?";\n'
      + '    if(gesehen[t]) return; gesehen[t] = 1;\n'
      + '    let b = ""; try { b = _newsDetailBody(s); } catch(e){ b = "FEHLER:" + e.message; }\n'
      + '    out.push({typ:t, html:b, pids:(_newsPids(s)||[]).length, matchId:!!(s.dataRef||{}).matchId});\n'
      + '  });\n'
      + '  return out; })())');
    const arr = JSON.parse(roh);
    const box = document.createElement('div');
    let ohneKopf = 0, doppeltesSpiel = 0, fehler = 0, leer = 0;
    arr.forEach(x => {
      if(x.html.indexOf('FEHLER:') === 0){ fehler++; return; }
      if(!x.html.trim()){ leer++; return; }
      box.innerHTML = x.html;
      // Ein Blatt ueber einen Spieler traegt sein Wappen im Kopf.
      // Die Bühne einer Serie oder Partie ist der Kopf, wenn sie sein
      // Gesicht trägt [§C33].
      if(x.pids === 1 && !box.querySelector('.nd-held') && !box.querySelector('.nd-buehne .rav, .nd-buehne .av')) ohneKopf++;
      // Und die Partie steht hoechstens einmal darin.
      const erg = box.querySelectorAll('.nd-erg').length;
      const vs  = box.querySelectorAll('.nd-match').length;
      if(x.matchId && (erg + vs) > 1) doppeltesSpiel++;
    });
    return {n: arr.length, ohneKopf, doppeltesSpiel, fehler, leer,
            typen: arr.map(x => x.typ).join(', ')};
  });
  ok(blaetter.fehler === 0, 'kein Blatt wirft beim Bauen', blaetter.fehler + ' von ' + blaetter.n);
  ok(blaetter.leer === 0, 'kein Blatt bleibt leer', blaetter.leer + ' von ' + blaetter.n);
  ok(blaetter.ohneKopf === 0, 'jedes Blatt ueber einen Spieler traegt seinen Kopf',
     blaetter.ohneKopf + ' ohne');
  ok(blaetter.doppeltesSpiel === 0, 'die Partie steht hoechstens einmal im Blatt',
     blaetter.doppeltesSpiel + ' doppelt');

  console.log('\n═══ DAS RUBRIKBAND UND DER TAGESKOPF ═══');
  const design = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    const karten = [...sheet.querySelectorAll('.nf-card')];
    const koepfe = [...sheet.querySelectorAll('.nf-tag')];
    // Der Tageskopf ist eine Marke auf dem Zeitstrahl, keine Karte: als
    // Kasten mit Rahmen und Fuellung sah er aus wie eine ungeoeffnete Story.
    const kopfStil = koepfe.length ? getComputedStyle(koepfe[0]) : null;
    // Jede Karte traegt genau eine Rubrik, und sie ist leiser als die
    // Schlagzeile darunter.
    let ohneRubrik = 0, zuLaut = 0, ohneKachel = 0;
    karten.forEach(c => {
      const r = c.querySelector('.nf-rub');
      const h = c.querySelector('.nf-h');
      if(!r){ ohneRubrik++; return; }
      // Das Zeichen sitzt in einer eigenen Kachel: frei stehend war es ein
      // Strich von elf Pixeln neben der Schrift.
      if(!r.querySelector('i svg')) ohneKachel++;
      if(!h) return;
      // Gemessen wird der TEXT der Rubrik, nicht ihr Behaelter: die
      // Schriftgroesse steht am inneren b, und am Behaelter zu messen liesse
      // die Zusicherung eine zu laute Rubrik durchgehen.
      const rt = r.querySelector('b') || r;
      const rs = parseFloat(getComputedStyle(rt).fontSize);
      const hs = parseFloat(getComputedStyle(h).fontSize);
      if(rs >= hs) zuLaut++;
    });
    // Die Tordifferenz steht nicht im Zahlenband, wenn das Ergebnis schon
    // darueber steht.
    let doppelteDiff = 0;
    karten.forEach(c => {
      if(!c.querySelector('.sz.sp-kopf')) return;
      [...c.querySelectorAll('.nf-zb span')].forEach(sp => {
        if(/Tore Unterschied/.test(sp.textContent)) doppelteDiff++;
      });
    });
    return {karten: karten.length, ohneRubrik, zuLaut, doppelteDiff, ohneKachel,
            kopfRahmen: kopfStil ? kopfStil.borderTopWidth + '|' + kopfStil.borderLeftWidth : '',
            kopfGrund: kopfStil ? kopfStil.backgroundImage : ''};
  });
  ok(design.ohneRubrik === 0, 'jede Karte traegt ihre Rubrik', design.ohneRubrik + ' ohne');
  ok(design.zuLaut === 0, 'die Rubrik ist leiser als die Schlagzeile', design.zuLaut + ' zu laut');
  ok(design.ohneKachel === 0, 'jede Rubrik traegt ihre Kachel', design.ohneKachel + ' ohne');
  ok(design.doppelteDiff === 0, 'die Tordifferenz steht nicht neben dem Ergebnis',
     design.doppelteDiff + ' doppelt');
  ok(design.kopfRahmen === '0px|0px' && design.kopfGrund === 'none',
     'der Tageskopf ist keine Karte', design.kopfRahmen + ' / ' + design.kopfGrund);

  console.log('\n═══ WINKEL UND FETTE AKZENTE ═══');
  const schmuck = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    const karten = [...sheet.querySelectorAll('.nf-card')];
    // Hinter dem Satz jeder Karte stand ein großes blasses Zeichen, das
    // dasselbe sagte wie die Kachel der Rubrik und unter Zahlen und Namen
    // hindurchlief. Es darf nicht zurückkommen.
    const mitMotiv = sheet.querySelectorAll('.nf-motiv').length;
    let ohneWinkel = 0, winkelUnten = 0, ohneAkzent = 0;
    karten.forEach(c => {
      const w = c.querySelector('.nf-chev');
      if(!w){ ohneWinkel++; }
      else {
        // Der Winkel steht NEBEN dem Satz, nicht darunter: als vierte Zeile
        // waere er eine eigene Zeile Text.
        const t = c.querySelector('.nf-gr-r');
        if(t){
          const wb = w.getBoundingClientRect(), tb = t.getBoundingClientRect();
          if(wb.left < tb.right - 1) winkelUnten++;
        }
      }
      // Steht eine Zahl im Satz, steht sie fett.
      const d = c.querySelector('.nf-d');
      if(d && /\d/.test(d.textContent) && !d.querySelector('b')) ohneAkzent++;
    });
    return {n: karten.length, mitMotiv, ohneWinkel, winkelUnten, ohneAkzent};
  });
  ok(schmuck.n > 0 && schmuck.mitMotiv === 0, 'keine Karte trägt ein Wasserzeichen hinter ihrem Satz', schmuck.mitMotiv + ' mit');
  ok(schmuck.ohneWinkel === 0, 'jede Karte zeigt, dass sie sich oeffnet',
     schmuck.ohneWinkel + ' ohne Winkel');
  ok(schmuck.winkelUnten === 0, 'der Winkel steht neben dem Satz, nicht darunter',
     schmuck.winkelUnten + ' darunter');
  ok(schmuck.ohneAkzent === 0, 'jede Zahl im Kartentext steht fett',
     schmuck.ohneAkzent + ' ohne Akzent');

  console.log('\n═══ ZWÖLF SORTEN, RUHIGE FARBFAMILIEN ═══');
  const sorten = await page.evaluate(() => {
    const sorte = window.__k.eval('_newsSorte');
    const rubrik = window.__k.eval('_newsRubrik');
    const mach = t => ({dataRef:{type:t, a:'x', b:'y', streak:5, n:60}});
    // Drei Aussagen, drei Sorten: an einem Spieltag standen drei Karten
    // „ZU ZWEIT" untereinander, die von drei verschiedenen Dingen erzaehlten.
    const drei = ['rivalry', 'team_streak', 'team_woche'].map(t => sorte(mach(t)));
    const eindeutig = new Set(drei).size === 3;
    // Und die Rubrik unterscheidet Serie von Durststrecke.
    const sieg = rubrik('serie', mach('team_streak'));
    const pleite = rubrik('serie', mach('team_loss_streak'));
    // Jede Karte im Feed hat eine Sorte, die es im CSS auch gibt.
    const sheet = document.getElementById('sheet');
    const klassen = [...sheet.querySelectorAll('.nf-card')]
      .map(c => [...c.classList].find(k => k.indexOf('nf-s-') === 0) || '');
    return {drei, eindeutig, sieg, pleite, ohneSorte: klassen.filter(k => !k).length,
            verschieden: new Set(klassen).size};
  });
  ok(sorten.eindeutig, 'Rivalitaet, Serie und Duo sind drei verschiedene Sorten',
     sorten.drei.join(','));
  ok(sorten.sieg !== sorten.pleite, 'Siegesserie und Durststrecke tragen nicht dieselbe Rubrik',
     sorten.sieg + ' / ' + sorten.pleite);
  ok(sorten.ohneSorte === 0, 'jede Karte traegt ihre Sorte', sorten.ohneSorte + ' ohne');

  const zeichen = await page.evaluate(() => {
    const icon = window.__k.eval('_newsSorteIcon');
    const sorten = ['spiel','tafel','ins','held','woche','duell','serie','badge','marke',
                    'fakt','spieler','erfolg'];
    const namen = sorten.map(so => icon(so, {dataRef:{type:'x'}}));
    const doppelt = namen.filter((n, i) => namen.indexOf(n) !== i);
    return {namen, doppelt};
  });
  ok(zeichen.doppelt.length === 0,
     'keine zwei Rubriken tragen dasselbe Zeichen', zeichen.doppelt.join(', '));

  // Dieselbe Stufe für vier Spieler ist EINE Insignium-Karte: die erste
  // Bewegung als Bühne, die drei übrigen als Zeilen, jede mit Gesicht. Das
  // Markup wird aus vier synthetischen, ansonsten echten Story-Objekten
  // gebaut, damit der Test nicht an einer zufaelligen heutigen Schwelle haengt.
  const achse = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const markup = K(`(function(){
      const ids=players.slice(0,4).map(p=>p.id), when=matches[matches.length-1].created_at;
      const teile=ids.map((pid,i)=>({id:'ui-ins-'+i,cat:'tafel',ic:'award',
        title:pname(pid)+' traegt den Schildring',desc:(640+i)+' Prestige zusammen.',
        // Wieder erreicht: der erste Aufstieg wäre Breaking und trüge dessen
        // Rubrik, hier geht es um die Karte des Zeichens.
        when,prio:76,dataRef:{type:'insignium_stufe',pid,stufe:1,
          stufeName:'Schildring',punkte:640+i,oben:false,wieder:'2026-07-01'}}));
      _cache._consolFrom=null;
      const s=_consolidateStories(teile).find(x=>(x.dataRef||{}).type==='insignium_tag');
      return s ? _newsCardHtmlM2(s,false,false) : '';
    })()`);
    const host = document.createElement('div'); host.innerHTML = markup;
    document.body.appendChild(host);
    const karte = host.querySelector('.nf-card.nf-s-ins');
    if(!karte) return {fehlt:true};
    const rub = karte.querySelector('.nf-rub b');
    const farbe = rub ? getComputedStyle(rub).color : '';
    const out = {fehlt:false, rubrik: rub ? rub.textContent.trim() : '',
      buehne: !!karte.querySelector('.ni-b .ni-av .av'),
      gesichter: new Set([...karte.querySelectorAll('[data-pid]')].map(x => x.getAttribute('data-pid'))).size,
      zeilen: karte.querySelectorAll('.ni-zs .ni-z').length,
      rest: /weitere</.test(karte.innerHTML),
      keinGold: farbe !== 'rgb(247, 207, 74)'};
    host.remove(); return out;
  });
  ok(!achse.fehlt, 'dieselbe Stufe für vier Spieler steht als EINE Insignium-Karte im Feed',
     JSON.stringify(achse));
  ok(achse.rubrik === 'Das Zeichen', 'sie traegt die Rubrik des Zeichens', achse.rubrik);
  ok(achse.buehne && achse.gesichter === 4 && achse.zeilen === 3 && !achse.rest,
     'die besonderste Bewegung als Bühne mit Gesicht, jede übrige als Zeile, ohne Rest als Zahl',
     JSON.stringify(achse));
  ok(achse.keinGold, 'die Karte der Leiter trägt kein Gold, das gehört den Titeln',
     String(achse.keinGold));
  // Gemessen mit der längsten Stufe bei 288 und 360 px: weder die Bühne noch
  // eine Kachel läuft waagrecht aus der Karte, und die Kacheln halten Abstand
  // zum Rand. Beides ist am Live-Stand passiert — bei 288 px blieben neben
  // zwei Zeichen 35 px für „Lorbeerreif II", und das „P" der Prestige-Zahl
  // stand auf der Kante.
  const insBreite = {};
  for(const w of [288, 360]){
    await page.setViewportSize({width:w, height:844});
    insBreite[w] = await page.evaluate(() => {
      const K = window.__k.eval.bind(window.__k);
      const markup = K(`(function(){
        const ids=players.slice(0,4).map(p=>p.id), when=matches[matches.length-1].created_at;
        const teile=ids.map((pid,i)=>({id:'ui-insb-'+i,cat:'tafel',ic:'award',
          title:pname(pid)+' traegt den Lorbeerreif',desc:(3600+i)+' Prestige zusammen.',
          when,prio:76,dataRef:{type:'insignium_stufe',pid,stufe:4,
            stufeName:'Lorbeerreif',punkte:3600+i,oben:false}}));
        _cache._consolFrom=null;
        const s=_consolidateStories(teile).find(x=>(x.dataRef||{}).type==='insignium_tag');
        return s ? _newsCardHtmlM2(s,false,false) : '';
      })()`);
      const host = document.createElement('div'); host.className = 'nf-wrap';
      // Schmaler als eine Karte im Feed (Bildschirm minus 26): was hier
      // passt, passt dort auf jeder Breite.
      host.style.cssText = 'position:absolute;left:0;top:0;margin:0;padding:0;width:' + (innerWidth - 74) + 'px';
      host.innerHTML = markup; document.body.appendChild(host);
      const karte = host.querySelector('.nf-card'), b = host.querySelector('.ni-b');
      if(!karte || !b){ host.remove(); return {fehlt:true}; }
      const kr = karte.getBoundingClientRect();
      const k = [...host.querySelectorAll('.ni-zs .ni-z')];
      const rand = Math.min(...k.map(e => kr.right - e.getBoundingClientRect().right));
      // Die übrigen Bewegungen als Zeilen über die ganze Breite, alle
      // untereinander und ohne eigene Kästen: als Kästen las sich die Karte
      // wie mehrere Karten in einer.
      const vr = (host.querySelector('.ni-zs') || b).getBoundingClientRect();
      const out = {ueber:Math.max(b.scrollWidth - b.clientWidth, ...k.map(e => e.scrollWidth - e.clientWidth)),
        rand:Math.round(rand), zeilenZahl:k.length,
        hoch:Math.round(Math.max(...k.map(e => e.getBoundingClientRect().height))),
        kasten:k.some(e => getComputedStyle(e).boxShadow !== 'none' || getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)'),
        zeilen:k.every((e, i) => !i || e.getBoundingClientRect().top >= k[i - 1].getBoundingClientRect().bottom - 0.5)
          && k.every(e => e.getBoundingClientRect().width >= vr.width - 30)};
      host.remove(); return out;
    });
  }
  await page.setViewportSize({width:390, height:844});
  ok(!insBreite[288].fehlt && insBreite[288].ueber <= 0 && insBreite[360].ueber <= 0,
     'die Bühne der Insignium-Karte läuft bei 288 und 360 px nicht über', JSON.stringify(insBreite));
  ok(!insBreite[288].fehlt && insBreite[288].zeilenZahl === 3 && insBreite[288].rand >= 6 && insBreite[360].rand >= 6,
     'und ihre Zeilen halten Abstand zum Kartenrand', JSON.stringify(insBreite));
  ok(insBreite[288].zeilen && insBreite[360].zeilen,
     'jede übrige Bewegung steht als Zeile über die ganze Breite, alle untereinander', JSON.stringify(insBreite));
  // Klein: keine Kästen, eine Zeile bei 360 px höchstens zwei Zeilen Text
  // hoch, bei 288 px drei — dort bricht „steigt auf Schildring III" um.
  ok(!insBreite[288].kasten && !insBreite[360].kasten && insBreite[360].hoch <= 48 && insBreite[288].hoch <= 64,
     'die übrigen Bewegungen stehen ohne eigene Kästen und klein', JSON.stringify(insBreite));

  // ── Die Karte zeigt das Zeichen, das Prestige steht im Blatt ──────
  // Gewinn und Verlust standen als „+285 P" auf der Insignium-Karte und auf
  // der Tafel-Karte desselben Tages, unter der Schlagzeile stand ein Absatz
  // über Schwelle und Träger der Stufe, und nur die erste Bewegung war ein
  // Bild. Jetzt trägt die besonderste Bewegung die Bühne mit der Spur: gefüllt,
  // was schon da war, Violett, was der Tag dazubringt, rot gestreift, was ein
  // Rückfall kostet. Die Verwandlung liest sich wie die Leiter: links die
  // tiefere Stufe, das Gesicht auf der von jetzt, der Pfeil vom alten zum
  // neuen Zeichen — beim Rückfall also „neu (Gesicht) ← alt".
  const insKarte = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const m = JSON.parse(K(`(function(){
      const p = players.slice(0, 3).map(x => x.id);
      const L = (stufe, grad, punkte) => ({stufe, grad, punkte});
      const lb = {}; lb[p[0]] = {vor:820, nach:2120}; lb[p[1]] = {vor:620, nach:560}; lb[p[2]] = {vor:3150, nach:3500};
      const zuege = [{pid:p[0], art:'auf', vor:L(1,1,820), nach:L(3,0,2120)},
                     {pid:p[1], art:'ab', vor:L(1,0,620), nach:L(0,2,560)},
                     {pid:p[2], art:'grad', vor:L(4,0,3150), nach:L(4,1,3500)}];
      const zs = {pid:p[2], art:'grad', vor:L(6,0,5900), nach:L(6,1,6150)};
      const t = _insTagTexte(zuege);
      const story = (id, z) => ({id, cat:'tafel', ic:'award', when:new Date(), prio:60,
        title:_insTagTexte(z).title, desc:_insTagTexte(z).desc,
        dataRef:{type:'insignium_tag', tag:'2026-10-12', zuege:z, playerIds:z.map(x => x.pid), laufbahn:lb}});
      return JSON.stringify({erster:zuege[0].pid, auf:_newsCardHtmlM2(story('ui-ins1', [zuege[0]]), false, false),
        viele:_newsCardHtmlM2(story('ui-insk', zuege), false, false),
        ab:_newsCardHtmlM2(story('ui-insab', [zuege[1]]), false, false), desc:t.desc,
        stern:_newsCardHtmlM2(story('ui-insst', [zs]), false, false), sternTitel:_insTagTexte([zs]).title,
        sternName:(players.find(x => x.id === p[2]) || {}).name,
        blattAb:(_ndInsTagBlatt(story('ui-insab', [zuege[1]])) || {}).kopf || ''});
    })()`));
    const host = document.createElement('div'); host.innerHTML = m.auf + m.viele + m.ab + m.stern; document.body.appendChild(host);
    const [k1, kv, k2, ks] = host.querySelectorAll('.nf-card');
    const text = k => k.textContent.replace(/\s+/g, ' ');
    const felder = e => [...e.querySelectorAll('.ni-spur .ni-sp-f i')].map(i => ' ' + i.className + ' ');
    const zahl = (l, w) => l.filter(c => c.indexOf(' ' + w + ' ') >= 0).length;
    const wo = (l, w) => l.findIndex(c => c.indexOf(' ' + w + ' ') >= 0);
    const w = k1.querySelector('.ni-wl');
    const zl = [...kv.querySelectorAll('.ni-zs .ni-z')];
    // In einer Zeile wie auf der Bühne: tiefer links, höher rechts, das
    // neue Zeichen ohne `alt`.
    const reihe = e => { const w = e.querySelector('.ni-z-w'); if(!w) return '';
      return [...w.children].map(c => c.classList.contains('alt') ? 'alt' : c.classList.contains('ni-z-z') ? 'neu'
        : c.classList.contains('zurueck') ? '<-' : '->').join(' '); };
    const out = {
      prestige: /Prestige|[0-9]+ P\b/.test(text(k1) + ' ' + text(kv) + ' ' + text(k2)),
      satz: [k1, kv, k2].some(k => !!k.querySelector('.nf-d')) || text(kv).indexOf(m.desc.slice(0, 24)) >= 0,
      felder: felder(k1).length, zeichen: k1.querySelectorAll('.ni-spur .ni-sp-z svg').length,
      neu: zahl(felder(k1), 'neu'), da: wo(felder(k1), 'da'), alt: wo(felder(k1), 'alt'),
      weg: zahl(felder(k2), 'weg'), daAb: wo(felder(k2), 'da'),
      wellen: !!w, wellenAb: !!k2.querySelector('.ni-wl'),
      unter: !!(w && w.nextElementSibling && w.nextElementSibling.tagName.toLowerCase() === 'svg'),
      runter: !!k2.querySelector('.ni-pf.zurueck') && !k2.querySelector('.ni-ru')
        && (k2.querySelector('.ni-sz') || {}).firstElementChild === k2.querySelector('.ni-neu')
        && (k2.querySelector('.ni-sz') || {}).lastElementChild === k2.querySelector('.ni-alt'),
      blattAb: (() => { const e = document.createElement('div'); e.innerHTML = m.blattAb;
        const w = e.querySelector('.nd-is-w');
        return !!(w && w.firstElementChild && w.firstElementChild.classList.contains('nd-is-neu')
          && w.lastElementChild.classList.contains('nd-is-alt') && w.querySelector('.nd-rk-pf.zurueck')); })(),
      runterAuf: !!k1.querySelector('.ni-pf.zurueck')
        || (k1.querySelector('.ni-sz') || {}).lastElementChild !== k1.querySelector('.ni-neu'),
      buehne: Math.round(k1.querySelector('.ni-b').getBoundingClientRect().height),
      kopfVon: (kv.querySelector('.ni-b') || {}).getAttribute ? kv.querySelector('.ni-b').getAttribute('data-pid') : '',
      erster: m.erster, zeilen: zl.length, reihen: zl.map(reihe).join(' | '),
      kopfSpuren: kv.querySelectorAll('.ni-spur').length,
      namen: zl.every(e => (e.querySelector('.ni-z-t b') || {}).textContent),
      sternTitel: m.sternTitel === m.sternName + ' steigt auf Ordensstern II',
      sternKopf: ((ks && ks.querySelector('.ni-t')) || {textContent:''}).textContent.replace(/\s+/g, ' ').trim(),
      sternDa: ks ? wo(felder(ks), 'da') : -1, sternZacke: !!ks && /Zacke/.test(text(ks))
    };
    host.remove(); return out;
  });
  ok(!insKarte.prestige && !insKarte.satz,
     'die Insignium-Karte trägt keine Prestige-Zahl und keinen Satz unter der Schlagzeile',
     JSON.stringify({prestige:insKarte.prestige, satz:insKarte.satz}));
  ok(insKarte.felder === 21 && insKarte.zeichen === 7,
     'ihre Spur zeigt die ganze Leiter: drei Felder je Stufe, darunter die sieben Zeichen',
     insKarte.felder + ' Felder, ' + insKarte.zeichen + ' Zeichen');
  ok(insKarte.alt === 4 && insKarte.neu === 4 && insKarte.da === 9 && insKarte.weg === 1 && insKarte.daAb === 2,
     'die Spur zeigt, was der Tag dazubringt, und was ein Rückfall kostet',
     JSON.stringify({alt:insKarte.alt, neu:insKarte.neu, da:insKarte.da, weg:insKarte.weg, daAb:insKarte.daAb}));
  ok(insKarte.wellen && insKarte.unter && !insKarte.wellenAb && insKarte.runter && !insKarte.runterAuf && insKarte.blattAb,
     'Ringe nur beim Aufstieg, die tiefere Stufe links, das Gesicht auf der von jetzt, beim Rückfall der Pfeil zurück',
     JSON.stringify({wellen:insKarte.wellen, unter:insKarte.unter, ab:insKarte.wellenAb, runter:insKarte.runter, blatt:insKarte.blattAb}));
  // Ein Grad am Ordensstern heißt wie jeder andere: „steigt auf Ordensstern
  // II“, nicht „erreicht die 9. Zacke“, und auf der Spur das zwanzigste Feld.
  ok(insKarte.sternTitel && insKarte.sternKopf === 'Neuer GradOrdensstern II' && insKarte.sternDa === 19 && !insKarte.sternZacke,
     'ein Grad am Ordensstern heißt Ordensstern II und steht im zwanzigsten Feld der Spur',
     JSON.stringify({titel:insKarte.sternTitel, kopf:insKarte.sternKopf, da:insKarte.sternDa, zacke:insKarte.sternZacke}));
  // Die Bühne bleibt im Maß eines Kartenkopfs: mit dem 96-px-Zeichen und
  // allen Abständen war sie 190 px hoch.
  ok(insKarte.buehne > 0 && insKarte.buehne <= 200,
     'die Bühne ist nicht höher als ein Kartenkopf', insKarte.buehne + ' px');
  // Mehrere Bewegungen: die besonderste groß, jede übrige als Zeile mit
  // ihrem Namen und den beiden Zeichen — beim Rückfall „neu ← alt".
  ok(insKarte.kopfVon === insKarte.erster && insKarte.kopfSpuren === 1 && insKarte.zeilen === 2
     && insKarte.reihen === 'alt -> neu | neu <- alt' && insKarte.namen,
     'die besonderste Bewegung trägt die Bühne, jede übrige steht als Zeile, der Grad vor dem Rückfall, dieser als neu ← alt',
     JSON.stringify({kopf:insKarte.kopfVon === insKarte.erster, spuren:insKarte.kopfSpuren, zeilen:insKarte.zeilen, reihen:insKarte.reihen}));


  // ── Das Insignium-Blatt nennt jeden einmal [§C45] ─────────────────
  //    Jeder Spieler stand dreimal da: im Kopf, unter „Die Bewegungen“ und
  //    unter „Woher das Prestige kommt“ noch einmal mit Stand, Restweg, einer
  //    Zeile je Quelle und je Eintrag und der Summe. Jetzt steht unter seinem
  //    Weg eine Zeile: das Prestige des Tages und woher, und die Teile
  //    ergeben die Zahl. Geöffnet wird die Karte mit den meisten Bewegungen.
  // Gezeichnet wird das Blatt selbst (`_ndInsTagBlatt`), nicht über den
  // Feed geöffnet: das Öffnen hinterließ einen Stand, und vier Prüfungen
  // des Feeds weiter unten fanden ihre Karten nicht mehr.
  const insBlatt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const b = JSON.parse(K(`JSON.stringify((() => {
      const art = l => (l || []).filter(s => (s.dataRef||{}).type === 'insignium_tag' && s.dataRef.laufbahn);
      let st = art(getStoriesCache()); if(!st.length) st = art(_buildStories());
      st.sort((a, b) => (b.dataRef.zuege || []).length - (a.dataRef.zuege || []).length);
      const x = st[0] && _ndInsTagBlatt(st[0]);
      return x ? {html:(x.kopf || '') + (x.mitte || '')} : null;
    })())`));
    if(!b) return {f:'keine Insignium-Karte'};
    const nd = document.createElement('div'); nd.innerHTML = b.html; document.body.appendChild(nd);
    const zahl = t => +String(t).replace('\u2212', '-').replace('+', '').replace(/[^0-9-]/g, '');
    const out = {
      bw:[...nd.querySelectorAll('.ni-bw b')].map(b => b.textContent),
      q:[...nd.querySelectorAll('.ni-bw-q')].map(z => { const b = z.querySelector('b').textContent, sp = (z.querySelector('span') || {}).textContent || '';
        const teile = (sp.match(/[+\u2212]\d+/g) || []).map(zahl);
        return {d:zahl(b), teile, ok:!teile.length || teile.reduce((x, y) => x + y, 0) === zahl(b)}; }),
      abschnitte:[...nd.querySelectorAll('.nd-section')].map(e => e.textContent),
      wk:nd.querySelectorAll('.nd-wk').length};
    nd.remove();
    return out;
  });
  ok(!insBlatt.f && insBlatt.bw.length >= 1 && new Set(insBlatt.bw).size === insBlatt.bw.length && !insBlatt.wk
    && !insBlatt.abschnitte.includes('Woher das Prestige kommt') && insBlatt.q.length >= 1 && insBlatt.q.every(x => x.ok),
    'Das Insignium-Blatt nennt jeden Spieler einmal mit seinem Weg und einer Zeile, was der Tag an Prestige brachte; die Teile ergeben die Zahl, und „Woher das Prestige kommt“ steht nicht mehr darunter',
    JSON.stringify(insBlatt).slice(0, 600));

  // ── Das Blatt der Ewigen Tafel zeigt, was ausschlaggebend war ────
  //    Die Punktewirkung stand als Zeile „1205 → 1240 Prestige": zwei Zahlen,
  //    die man erst lesen und dann verrechnen muss, und bei neun Zeilen
  //    darueber weiss niemand mehr, was daran relevant ist. Jetzt tragen die
  //    Zahlenreihe davor und der Balken je Spieler die Aussage — beides ist
  //    gezeichnet, also wird es gemessen.
  const tafelBlatt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const markup = K(`(function(){
      const tage=[...new Set(matches.map(m=>tagKey(mts(m))))].sort();
      const tg=tage[tage.length-1];
      const m=_newsTagMs(tg)[0];
      const wann=new Date(mts(m));
      const ck=_storyGruppeKey('table', tg);
      const lb={};
      lb[players[0].id]={vor:1150,nach:1240,delta:90,stufeVor:2,stufeNach:2};
      lb[players[1].id]={vor:470,nach:520,delta:50,stufeVor:0,stufeNach:1};
      const l=[
        {id:'tw-0',cat:'tafel',ic:'trophyStar',when:wann,prio:80,
         title:'Ein Wechsel',desc:'Ein Satz mit 1 Zahl.',
         dataRef:{type:'rekord_geholt',rekordId:'rw',matchId:m.id,causalKey:ck,
                  laufbahn:lb,playerIds:[players[0].id,players[1].id]}},
        {id:'tw-1',cat:'tafel',ic:'chartBar',when:wann,prio:70,
         title:'Ein Ausbau',desc:'Ein Satz mit 2 Zahlen.',
         dataRef:{type:'rekord_gesteigert',rekordId:'ra',matchId:m.id,causalKey:ck,
                  laufbahn:lb,playerIds:[players[0].id]}},
        {id:'tw-2',cat:'tafel',ic:'calendar',when:wann,prio:62,
         title:'Eine Chronik',desc:'Ein Satz mit 3 Zahlen.',
         dataRef:{type:'chronik_geholt',titleId:'tc',matchId:m.id,causalKey:ck,
                  laufbahn:lb,playerIds:[players[1].id]}}
      ];
      _cache._consolFrom=null;
      const k=_consolidateStories(l).find(x=>(x.dataRef||{}).quelle==='tafel');
      return k ? _newsDetailBody(k) : '';
    })()`);
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = markup;
    document.body.appendChild(host);
    const zellen = [...host.querySelectorAll('.rcp-z .rcp-z-s')]
      .map(z => (z.querySelector('.rcp-z-v')||{}).textContent + '|'
              + (z.querySelector('.rcp-z-l')||{}).textContent);
    const reihen = [...host.querySelectorAll('.nd-wk')];
    const raus = reihen.filter(r => {
      const b = r.querySelector('.nd-wk-b');
      if(!b) return true;
      const seg = [...b.children];
      if(seg.length !== 2) return true;
      const br = b.getBoundingClientRect();
      const sum = seg.reduce((n, x) => n + x.getBoundingClientRect().width, 0);
      return sum > br.width + 0.5;
    }).length;
    // Der Zuwachs des Tages ist sichtbar, nicht nur gerechnet: das hellere
    // Segment hat Breite.
    const ohneZuwachs = reihen.filter(r => {
      const seg = r.querySelectorAll('.nd-wk-b em');
      return !seg.length || seg[0].getBoundingClientRect().width <= 0;
    }).length;
    const out = {zellen, reihen: reihen.length, raus, ohneZuwachs, zeilen: host.querySelectorAll('.nw-zeile').length,
      // Nur das Zeichen der Stufe, nicht der Pfeil eines Auf- oder Abstiegs.
      zeichen: host.querySelectorAll('.nd-wk-z > svg').length,
      werte: [...host.querySelectorAll('.nd-wk-d')].map(x => x.textContent.trim()).join(' ')};
    host.remove(); return out;
  });
  // Die Zahlenreihe über der Liste ist weg: die Bühne zählt nach Art [§C33].
  // Zeilen ohne Halter (ältere Läufe) gehören keinem Spieler und stehen flach.
  ok(tafelBlatt.zellen.length === 0 && tafelBlatt.zeilen === 3,
     'ein Tafel-Moment ohne Halter zeigt seine drei Zeilen flach, ohne Zahlenreihe darüber',
     tafelBlatt.zeilen + ' Zeilen · ' + tafelBlatt.zellen.join(' · '));
  ok(tafelBlatt.reihen === 2,
     'die Wirkung steht einmal je Spieler',
     tafelBlatt.reihen + ' Zeilen: ' + tafelBlatt.werte);
  ok(tafelBlatt.raus === 0,
     'ihr Balken bleibt in seiner Bahn',
     tafelBlatt.raus + ' laufen heraus');
  ok(tafelBlatt.ohneZuwachs === 0,
     'und der Zuwachs des Tages ist darin zu sehen',
     tafelBlatt.ohneZuwachs + ' ohne sichtbaren Zuwachs');
  ok(tafelBlatt.zeichen === 2,
     'jede Zeile zeigt das Zeichen ihrer Stufe',
     tafelBlatt.zeichen + ' Zeichen');

  // ── Ein Verlust ist zu sehen ───────────────────────────────────────
  //    Jane zog bei „Der Lauf" mit Leon gleich, und Leon stand im Blatt mit
  //    „±0": ein Minus wurde als Null gezeigt, und der Balken kannte nur den
  //    Zuwachs. Gemessen wird am gezeichneten Balken, ob das verlorene Stück
  //    Breite hat und in der Bahn bleibt, ob die Zahl rot ist und ob die
  //    Zeile den Grund und den Fall unter die Schwelle nennt.
  const verlust = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const markup = K(`(function(){
      const a = players[0].id, b = players[1].id;
      const lo = INSIGNIEN[3].min;
      const je = {};
      je[a] = {vor:lo + 150, nach:lo + 300};
      je[b] = {vor:lo + 50, nach:lo - 60};
      return _ndWirkungBlock(je, _ndWirkungsGruende([
        {rname:'Der Lauf', halter:[a, b], vorher:[b]}]));
    })()`);
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = markup;
    document.body.appendChild(host);
    const r = host.querySelector('.nd-wk.neg');
    const out = {da: !!r};
    if(r){
      const bahn = r.querySelector('.nd-wk-b').getBoundingClientRect();
      const weg = r.querySelector('.nd-wk-b u');
      const wr = weg ? weg.getBoundingClientRect() : null;
      out.weg = wr ? wr.width : 0;
      out.drin = wr ? (wr.right <= bahn.right + 0.5) : false;
      out.zahl = r.querySelector('.nd-wk-d').textContent.trim();
      out.rot = getComputedStyle(r.querySelector('.nd-wk-d')).color;
      out.fall = (r.querySelector('.nd-wk-n em.r') || {}).textContent || '';
      out.grund = (r.querySelector('.nd-wk-g.r') || {}).textContent || '';
      out.pfeil = !!r.querySelector('.nd-wk-ab svg');
      out.rand = r.getBoundingClientRect().right <= host.getBoundingClientRect().right + 0.5;
    }
    host.remove(); return out;
  });
  ok(verlust.da && verlust.weg > 0 && verlust.drin && verlust.rand,
     'ein Verlust steht als eigenes Stück im Balken und bleibt in der Bahn',
     JSON.stringify(verlust));
  ok(/^−110$/.test(verlust.zahl || '') && /240, 86, 106/.test(verlust.rot || ''),
     'und die Zahl trägt ihr Minus in Rot', verlust.zahl + ' ' + verlust.rot);
  ok(/fällt auf/.test(verlust.fall) && verlust.pfeil && /teilt/.test(verlust.grund),
     'die Zeile nennt den Fall unter die Schwelle und den geteilten Rekord',
     verlust.fall + ' · ' + verlust.grund);

  // ── Und jede KARTE passt auch ────────────────────────────────────
  //    Dasselbe fuer den Feed selbst: eine Karte, die bei 360 px aus ihrem
  //    Rand laeuft, schiebt die ganze Tafel waagerecht. Gepruefte Karten sind
  //    die echten des Fensters, jede Sorte einmal.
  const kartenMobil = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      const r = __mitZeichen();
      _cache._stories = r.slice().sort((a,b)=>new Date(b.when)-new Date(a.when));
      _cache._consolFrom = null; _cache._frischVon = null;
      const alle = getStoriesCache();
      const out = [], gesehen = {};
      alle.forEach(s => {
        const d = s.dataRef || {};
        const t = (d.type||'?') + (d.quelle ? '/' + d.quelle : '');
        if(gesehen[t]) return; gesehen[t] = 1;
        // Beide Fassungen: die gewoehnliche Karte und die des Tages, die
        // breiter baut und ein Band darueber traegt.
        out.push({typ:t, html:_newsCardHtmlM2(s, false, false)});
        out.push({typ:t + ' (gross)', html:_newsCardHtmlM2(s, false, true)});
      });
      return out;
    })())`);
    const arr = JSON.parse(roh);
    const host = document.createElement('div');
    host.style.width = '360px';
    document.body.appendChild(host);
    const raus = [], ohneBild = [];
    // Eine Karte ohne Bildzone ist eine Textzeile in einer Tafel voller
    // Zeichnungen. Gezaehlt wird jedes Bauteil, das §C27 dafuer nennt:
    // Ergebnisband, grosser Wert, Leiter, Bilanzbalken, Serienlauf,
    // Sammelband, Zahlenband, Wochenliste, Duellband, Auszeichnungsfuss oder
    // das Gesicht selbst.
    // Die Karte am Spieltag traegt ihren Kopf nach dem Anlass [§11.6c], die
    // Runde ihre Tabelle.
    const BILD = ['ff','nf-wert','nf-leiter','nf-bil','nf-ser','nf-sam',
                  'nf-zb','nf-wl','nf-duell-band','nf-bd','nf-gr-l','nf-face','sp-rd-tafel','sp-rq',
                  // Jede Szene (Partie, Tag, Ehrung, Tafel) hat denselben Rahmen.
                  'sp-fk', 'nf-tk',
                  // Die Insignium-Karte des Tages: die Verwandlung als Bühne.
                  'ni-b',
                  // Die Ehrung einer Runde: je Geehrtem eine Säule.
                  'eh-buehne'];
    arr.forEach(x => {
      host.innerHTML = x.html;
      const karte = host.querySelector('.nf-card');
      if(!karte) return;
      if(!BILD.some(c => karte.querySelector('.' + c))) ohneBild.push(x.typ);
      const kr = karte.getBoundingClientRect();
      karte.querySelectorAll('*').forEach(el => {
        const r = el.getBoundingClientRect();
        if(!el.ownerSVGElement && r.width > 0 && (r.right > kr.right + 0.5 || r.left < kr.left - 0.5))
          raus.push(x.typ + ' ' + (el.className || el.tagName));
      });
    });
    host.remove();
    return {n: arr.length, raus: [...new Set(raus)],
            ohneBild: [...new Set(ohneBild)]};
  });
  ok(kartenMobil.n >= 20, 'jede Sorte baut ihre Karte', kartenMobil.n + ' Fassungen');
  // Jeder Kopf [§C33]: Team A steht links, auch wenn B gewann, die Sieger
  // leuchten, die Verlierer treten zurück, und die Namenszeile darunter hat
  // dieselben Seiten. Sie trug je Seite eine Kante; als innerer Schatten zog
  // Chrome daraus auf dem Telefon Linien über und unter die Namen. Jetzt ist
  // sie Text ohne Kasten.
  const kopfSeiten = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const host = document.createElement('div');
    host.style.cssText = 'width:360px;position:absolute;left:0;top:0';
    document.body.appendChild(host);
    const html = K(`(function(){
      const out = [];
      for(const w of ['A', 'B']) for(const key of Object.keys(SK_BILD)){
        const f = SP_FORM[key], m = matches.slice().reverse().find(x => x.winner === w && (key !== 'zunull' && key !== 'weste' || Math.min(x.score_a, x.score_b) === 0));
        let d = null; try { d = f && m ? f.daten(_spFakten(m), {}) : null; } catch(e){}
        if(!d) continue;
        const team = w === 'A' ? [m.a1, m.a2] : [m.b1, m.b2];
        out.push({w, key, html:'<div class="nf-card nf-s-spiel">' + _spScoreBild({key, data:d}, m) + '</div>',
          sieger:team.map(id => pmap()[id].name)});
      }
      return JSON.stringify(out);
    })()`);
    const fehler = [], arten = new Set();
    JSON.parse(html).forEach(c => {
      host.innerHTML = c.html;
      const kopf = host.querySelector('.sz.sp-kopf'), wo = c.key + ' ' + c.w;
      if(!kopf){ fehler.push(wo + ': kein Kopf'); return; }
      arten.add(c.key);
      const mx = q => { const r = q.getBoundingClientRect(); return r.left + r.width / 2; };
      const g = [...kopf.querySelectorAll('.sz-g')], w = g.filter(x => x.classList.contains('w')), l = g.filter(x => x.classList.contains('aus'));
      if(w.length !== 2 || l.length !== 2){ fehler.push(wo + ': ' + w.length + ' Sieger, ' + l.length + ' Verlierer'); return; }
      const links = c.w === 'A' ? w : l, rechts = c.w === 'A' ? l : w;
      // Auf dem Spielfeld stehen die Reihen wie am Tisch. Das Rennen war hier
      // einmal ausgenommen, und gewann Team A, stand es rechts im Ziel.
      if(c.key !== 'feld' && Math.max(...links.map(mx)) >= Math.min(...rechts.map(mx))) fehler.push(wo + ': Team A steht nicht links');
      const nz = host.querySelector('.sp-nz'), sp = nz.querySelector(c.w === 'A' ? '.li' : '.re');
      if(!sp.classList.contains('w') || c.sieger.some(n => !sp.textContent.includes(n))) fehler.push(wo + ': Namenszeile auf der falschen Seite');
      [nz, ...nz.querySelectorAll('span')].forEach(x => { const cs = getComputedStyle(x);
        if(cs.boxShadow !== 'none' || parseFloat(cs.borderLeftWidth) || parseFloat(cs.borderRightWidth) || cs.backgroundImage !== 'none') fehler.push(wo + ': Kasten um die Namen'); });
    });
    host.remove();
    return {fehler:[...new Set(fehler)], arten:arten.size};
  });
  ok(kopfSeiten.arten >= 18 && !kopfSeiten.fehler.length, 'in jedem Kopf steht Team A links, die Sieger leuchten, und die Namenszeile hat dieselben Seiten und keinen Kasten',
     kopfSeiten.fehler.slice(0, 4).join(' | ') || kopfSeiten.arten + ' Köpfe');
  ok(kartenMobil.ohneBild.length === 0,
     'und jede traegt eine Bildzone, nicht nur Text',
     kartenMobil.ohneBild.join(', ') || 'jede mit Bild');
  ok(kartenMobil.raus.length === 0, 'und keine laeuft bei 360 px aus ihrem Rand',
     kartenMobil.raus.slice(0, 4).join(' | ') || 'keine');

  // ── Die Ehrung bei 360 px ────────────────────────────────────────
  //    Je Geehrtem eine Säule auf seinem Wappen, höchstens fünf je Reihe,
  //    jede Reihe auf ihrer Grundlinie, keine über den Rand — gemessen in der
  //    Breite, die die Karte im Feed hat: 287 px bei 360, 247 px bei 320.
  //    Gerechnet mit 360 px Kartenbreite brachen fünf Wappen im Feed in zwei
  //    Reihen, die Karte wurde 130 px höher und schob die Breaking-Karte aus
  //    dem Bild. Im Blatt stehen vier mit Namen in einer Reihe — die vierte
  //    brach dort allein in eine zweite. Und der Name einer gewöhnlichen
  //    Auszeichnung steht über der ganzen Breite ihrer Kachel: neben Zeichen
  //    und Wert brach „Pflichterfüller" mitten im Wort.
  const ehrung = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      // Gespeicherte Ehrungen einer Runde stehen weiter im Feed; gezeichnet
      // aus der Ehrung jedes Tages, von seiner ersten bis zur letzten Partie.
      const alle = [];
      [...new Set(matches.map(m => tagKey(mts(m))))].forEach(tg => {
        const ms = matches.filter(m => tagKey(mts(m)) === tg), t = new Date(tg + 'T23:59:00').getTime();
        const s = _ehrungKarte(_ehrungDesTages(t), 'ehrung_' + ms[ms.length - 1].id, t, {ab:mts(ms[0]), bis:mts(ms[ms.length - 1])});
        if(s) alle.push(s);
      });
      alle.sort((a, b) => b.dataRef.spieler.length - a.dataRef.spieler.length);
      const mit = n => alle.find(s => s.dataRef.spieler.length === n);
      return [alle[0], mit(5), mit(4), alle[alle.length - 1]].filter(Boolean).map(s => ({n:s.dataRef.spieler.length,
        karte:_newsEhrungHtml(s, false, ''), mitte:_ndEhrungBlatt(s).mitte, kopf:_ndEhrungBlatt(s).kopf}));
    })())`);
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0';
    document.body.appendChild(host);
    const out = [];
    JSON.parse(roh).forEach(x => {
      const je = [287, 247].map(breite => {
        host.style.width = breite + 'px';
        host.innerHTML = x.karte;
        const karte = host.querySelector('.nf-card'), kr = karte.getBoundingClientRect();
        const s = [...karte.querySelectorAll('.eh-s')].map(e => e.getBoundingClientRect());
        const boden = [...karte.querySelectorAll('.eh-s-av')].map(e => Math.round(e.getBoundingClientRect().bottom));
        const groesse = [...karte.querySelectorAll('.eh-s-av > .rav')].map(e => Math.round(e.getBoundingClientRect().width));
        return {reihen:new Set(boden).size, wappen:groesse.length, klein:Math.min(...groesse),
          drin:s.every(r => r.left >= kr.left - .5 && r.right <= kr.right + .5)};
      });
      host.style.width = '360px';
      out.push({n:x.n, saeulen:(x.karte.match(/class="eh-s"/g) || []).length, soll:Math.ceil(x.n / 5),
        reihen:je.map(j => j.reihen), wappen:je.map(j => j.wappen), klein:je.map(j => j.klein), drin:je.every(j => j.drin)});
      // Die Bühne des Blatts in seiner Breite: bei 360 px ist sie im Blatt
      // 270 px breit, gemessen an einem offenen Blatt.
      host.innerHTML = `<div style="width:270px">${x.kopf}</div>`;
      const kb = [...host.querySelectorAll('.eh-s-av')].map(e => Math.round(e.getBoundingClientRect().bottom));
      out[out.length - 1].blattReihen = new Set(kb).size;
      out[out.length - 1].blattSoll = Math.ceil(x.n / 4);
      host.innerHTML = `<div style="padding:0 16px">${x.mitte}</div>`;
      const gebrochen = [];
      host.querySelectorAll('.eh-g-t > b').forEach(b => {
        const zeile = parseFloat(getComputedStyle(b).lineHeight) || 14;
        if(!/\s/.test(b.textContent.trim()) && b.getBoundingClientRect().height > zeile * 1.5) gebrochen.push(b.textContent);
      });
      out[out.length - 1].gebrochen = gebrochen;
      out[out.length - 1].kacheln = host.querySelectorAll('.eh-g-t').length;
    });
    host.remove();
    return out;
  });
  ok(ehrung.length === 4 && ehrung[0].n > 6 && ehrung.every(x => x.saeulen === x.n && x.wappen.every(w => w === x.n)
       && x.reihen.every(r => r === x.soll) && x.klein[0] === 48 && x.klein[1] >= 40 && x.blattReihen === x.blattSoll && x.drin),
     'die Ehrung stellt jeden Geehrten als Säule auf sein Wappen, höchstens fünf je Reihe in der Karte des Feeds und vier im Blatt, bei 360 px zu 48 px, und bleibt in der Karte',
     JSON.stringify(ehrung.map(x => ({n:x.n, s:x.saeulen, w:x.wappen, reihen:x.reihen.join(',') + '/' + x.soll, klein:x.klein,
       blatt:x.blattReihen + '/' + x.blattSoll, drin:x.drin}))));
  ok(ehrung.some(x => x.kacheln > 0) && ehrung.every(x => !x.gebrochen.length),
     'im Blatt der Ehrung bricht kein Name einer Kachel mitten im Wort',
     ehrung.flatMap(x => x.gebrochen).join(', ') || ehrung.map(x => x.kacheln).join('+') + ' Kacheln');
  // ── Die Ehrung einer Woche und eines Monats ist knapp ────────────
  //    Sie steht unter der Wochenkarte und dem Monatsabschluss und darf sie
  //    nicht überschatten: mit Säulen und Namen war die Ehrung der Woche
  //    höher als ein Bildschirm. Gemessen in der Breite der Karte im Feed:
  //    die Gesichter in einer Reihe, nichts über den Rand. Bei 360 px
  //    (287 px Karte) höchstens 212 px und die Hälfte der Wochenkarte
  //    darüber; bei 320 px (247 px), wo Zeitraum und Legende umbrechen,
  //    höchstens 246 px. Mit Säulen und Namen waren es 340
  //    und mehr, mit eigener Balkenzeile und Summe noch 233.
  const knapp = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = JSON.parse(K(`JSON.stringify((function(){
      const l = _buildStories();
      const e = l.filter(x => /^ehrung_der_woche_/.test(x.id)).sort((a, b) => b.dataRef.spieler.length - a.dataRef.spieler.length)[0];
      const w = e && l.find(x => (x.dataRef||{}).type === 'woche' && +new Date(x.when) === +new Date(e.when));
      const m = _newsZeitraumEhrungen(new Date(2026, 7, 5).getTime()).find(x => x.dataRef.periode === 'monat');
      return {e:e ? _newsCardHtmlM2(e, false, false, '') : '', ne:e ? e.dataRef.spieler.length : 0,
        w:w ? _newsCardHtmlM2(w, false, false, '') : '', m:m ? _newsCardHtmlM2(m, false, false, '') : '', nm:m ? m.dataRef.spieler.length : 0};
    })())`));
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0';
    document.body.appendChild(host);
    const miss = (html, breite) => {
      host.style.width = breite + 'px';
      host.innerHTML = '<div class="nf-feed">' + html + '</div>';
      const k = host.querySelector('.nf-card');
      if(!k) return null;
      const r = k.getBoundingClientRect();
      const z = k.querySelector('.sz.sp-kopf');
      if(!z) return {h:Math.round(r.height)};
      const zr = z.getBoundingClientRect();
      const av = [...z.querySelectorAll('.sz-w')].map(x => x.getBoundingClientRect());
      // Was das Ende des Zeitraums Hervorstechendes brachte, steht darunter
      // in höchstens drei Zeilen (`.eh-ts`) und zählt nicht zur Höhe der
      // Ehrung selbst: die Untouchable des Monats schoben sie sonst über
      // die Grenze, die für die Szene gilt.
      const ts = k.querySelector('.eh-ts');
      return {h:Math.round(r.height - (ts ? ts.getBoundingClientRect().height : 0)), ts:ts ? ts.querySelectorAll('.nf-sam-z').length : 0, n:av.length,
        // Nichts ragt hinaus, keine Zahl liegt auf einem Wappen und kein
        // Wappen auf einem anderen: „+2" stand unter dem vierten Gesicht.
        drin:[...z.querySelectorAll('.av, text')].every(x => { const q = x.getBoundingClientRect(); return q.left >= zr.left - .5 && q.right <= zr.right + .5 && q.top >= zr.top - .5 && q.bottom <= zr.bottom + .5; })
          && [...z.querySelectorAll('text')].every(x => { const q = x.getBoundingClientRect();
            return [...z.querySelectorAll('.av')].every(v => { const a = v.getBoundingClientRect(); return q.right <= a.left + .5 || q.left >= a.right - .5 || q.bottom <= a.top + 1 || q.top >= a.bottom - 1; }); })
          && av.every((a, i) => av.slice(0, i).every(b => Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2) > (a.width + b.width) * .3))};
    };
    const out = [];
    [287, 247].forEach(b => { out.push({art:'woche', b, n:roh.ne, karte:miss(roh.e, b), ueber:miss(roh.w, b)});
      out.push({art:'monat', b, n:roh.nm, karte:miss(roh.m, b)}); });
    host.remove();
    return out;
  });
  ok(knapp.length === 4 && knapp.every(x => x.karte && x.karte.n === Math.min(x.n, x.n > 5 ? 4 : 5) && x.karte.drin && x.karte.h <= 320 && x.karte.ts <= 3)
       && knapp.filter(x => x.art === 'woche').every(x => x.ueber && x.karte.h <= x.ueber.h * .67)
       && knapp.some(x => x.n > 5),
     'die Ehrung der Woche und des Monats steht knapp: der Erste mit seinem Insignium groß neben den übrigen oder alle als Treppe, nichts über den Rand und nichts übereinander, darunter höchstens drei Zeilen ihres Endes, ohne sie höchstens zwei Drittel der Wochenkarte',
     JSON.stringify(knapp.map(x => [x.art, x.b, x.n, x.karte, x.ueber && x.ueber.h])));
  // ── Eine Auszeichnung im Blatt öffnet ihre Detailansicht [§8.5] ──────
  //    Wer in der Ehrung der Woche „Player of the Week" antippte, landete im
  //    Profil und suchte die Auszeichnung dort zwischen sechzig anderen. Jede
  //    Zeile und Kachel der Ehrung öffnet sie jetzt, über dem Blatt der Story
  //    und nicht dahinter (mit z-index 120 lag sie unter der Story auf 140);
  //    Escape schließt zuerst sie. Eine Auszeichnung ohne Partie nennt die
  //    Wochen, für die sie kam, und eine davon öffnet ihren Rückblick. Die
  //    Posten „Auszeichnungen" der Laufbahn öffnen sie ebenso, und die
  //    Klasse heißt auf Deutsch wie in den Stories.
  const bpBlatt = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const out = {};
    const bestand = K('_cache._stories');
    K('_cache._stories = _buildStories()');
    try {
      const e = K('_cache._stories').filter(x => /^ehrung_der_woche_/.test(x.id))
        .find(x => x.dataRef.spieler.some(y => y.posten.some(q => q.id === 'potw')));
      K(`openNewsDetail(${JSON.stringify(e.id)})`); await warte(400);
      const nd = document.getElementById('nd'), bpBg = document.getElementById('bpBg'), bp = document.getElementById('bp');
      const alle = [...nd.querySelectorAll('.eh-g-t')];
      out.alle = alle.length; out.markiert = alle.filter(x => x.dataset.bp && x.dataset.bpPid).length;
      const zeile = nd.querySelector('.eh-g-t[data-bp="potw"]');
      out.pid = zeile && zeile.dataset.bpPid;
      zeile.scrollIntoView({block:'center'}); await warte(80);
      const r = zeile.getBoundingClientRect();
      document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).click(); await warte(400);
      const b = bp.getBoundingClientRect();
      const oben = document.elementFromPoint(b.left + b.width / 2, b.top + 12);
      out.offen = bpBg.classList.contains('show') && !!oben && bp.contains(oben);
      out.ndOffen = document.getElementById('ndBg').classList.contains('show');
      out.titel = (bp.querySelector('.bp-title') || {}).textContent;
      // Die Klasse hat ihren Namen schon (Legendär, Selten, Gewöhnlich);
      // „Legendary" daneben wäre ein zweiter für dieselbe Sache.
      out.zweitName = /\b(Legendary|Rare|Common)\b/.test(bp.textContent);
      out.kopf = [...bp.querySelectorAll('.bp-section')].map(x => x.textContent.trim()).join('|');
      out.wochen = bp.querySelectorAll('.bp-match[data-bp-zeit^="woche|"]').length;
      out.soll = (K(`getCachedBadges(${JSON.stringify(out.pid)})`).find(x => x.id === 'potw') || {}).count;
      document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape'})); await warte(300);
      out.escape = !bpBg.classList.contains('show') && document.getElementById('ndBg').classList.contains('show');
      zeile.click(); await warte(400);
      const w = bp.querySelector('.bp-match[data-bp-zeit^="woche|"]');
      out.woche = w ? w.dataset.bpZeit.split('|')[1] : '';
      if(w){ w.click(); await warte(700); }
      out.rueckblick = !bpBg.classList.contains('show') && !document.getElementById('ndBg').classList.contains('show')
        && document.getElementById('sheet').classList.contains('show');
      // Eine Ebene zurück, wie der Schließknopf: darunter liegt der Feed, den
      // die Prüfungen danach brauchen.
      K('closeSheet()'); await warte(450);
      // Die Laufbahn: jeder Posten einer Auszeichnung öffnet sie über dem Blatt.
      K(`sheetNav(() => showLaufbahn(${JSON.stringify(out.pid)}))`); await warte(500);
      const sheet = document.getElementById('sheet');
      for(let t = 0; t < 40 && !sheet.querySelector('.lb-grp'); t++) await warte(100);
      const lb = [...sheet.querySelectorAll('.lb-grp')].find(g => /Auszeichnungen/.test(g.textContent));
      const posten = lb ? [...lb.querySelectorAll('.lb-q:not(.leer)')] : [];
      out.lb = posten.length; out.lbMarkiert = posten.filter(x => x.dataset.bp && x.dataset.bpPid === out.pid).length;
      if(posten[0]){ posten[0].click(); await warte(400); }
      const b2 = bp.getBoundingClientRect();
      const oben2 = document.elementFromPoint(b2.left + b2.width / 2, b2.top + 12);
      out.lbOffen = bpBg.classList.contains('show') && !!oben2 && bp.contains(oben2) && sheet.classList.contains('show');
      K('closeBadgePopover()'); await warte(300); K('closeSheet()');
      for(let t = 0; t < 40 && !sheet.querySelector('.nf-card'); t++) await warte(100);
      out.feed = !!sheet.querySelector('.nf-card');
    } finally { K('(function(b){ _cache._stories = b; })')(bestand); }
    return out;
  });
  ok(bpBlatt.alle > 10 && bpBlatt.markiert === bpBlatt.alle && bpBlatt.offen && bpBlatt.ndOffen && bpBlatt.titel === 'Player of the Week' && !bpBlatt.zweitName,
     'jede Auszeichnung im Blatt der Ehrung öffnet ihre Detailansicht über der Story, die offen bleibt, und ihre Klasse heißt deutsch', JSON.stringify(bpBlatt));
  ok(bpBlatt.escape, 'Escape schließt zuerst die Auszeichnung, die Story bleibt', JSON.stringify(bpBlatt));
  ok(/^Geholt in (einer|\d+) Wochen?$/.test(bpBlatt.kopf) && bpBlatt.wochen === bpBlatt.soll && bpBlatt.wochen > 0 && bpBlatt.woche && bpBlatt.rueckblick,
     'eine Auszeichnung ohne Partie nennt jede Woche, für die sie kam, und eine Woche öffnet ihren Rückblick', JSON.stringify(bpBlatt));
  ok(bpBlatt.lb > 0 && bpBlatt.lbMarkiert === bpBlatt.lb && bpBlatt.lbOffen && bpBlatt.feed,
     'jeder Posten einer Auszeichnung in der Laufbahn öffnet sie über dem Blatt, und zurück steht der Feed', JSON.stringify(bpBlatt));
  // ── Was ein Schluss vergibt, als Grund eines Zeichens [§11.0e] ────
  //    In der Zeichen-Karte des Wochenschlusses: Kachel, Gesicht, Satz und
  //    Wort der Klasse in einer Zeile, die in der Karte bleibt — gemessen in
  //    der Breite der Karte im Feed (287 px bei 360, 247 px bei 320) und im
  //    Blatt. Unter dem Spieler des Tages, der Woche und dem Meister steht
  //    sie nicht mehr: das trägt die Ehrung des Schlusses [§11.6f].
  //    Der Name der Auszeichnung bricht nicht: im Blatt stand „Award-" am
  //    Zeilenende und „Sammler" darunter.
  const abschluss = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      const p = players.filter(x => !x.hidden).map(x => x.id);
      const liste = [{id:'award_collector', name:'Award-Sammler', ic:'medalTrio', klasse:'legendary',
          spieler:[{pid:p[6], mal:1, p:70}]},
        {id:'potw', name:'Player of the Week', ic:'weekKing', klasse:'rare', spieler:[{pid:p[3], mal:12, p:30}]},
        {id:'godly_streak', name:'Tag der Götter', ic:'godRay', klasse:'rare', spieler:[{pid:p[9], mal:2, p:25}]}];
      return {karte:'<div class="nf-card">' + _newsAbschlussHtml(liste) + '</div>', blatt:_newsAbschlussHtml(liste, true)};
    })())`);
    const x = JSON.parse(roh);
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0';
    document.body.appendChild(host);
    const miss = (wo, breite, html) => {
      host.style.width = breite + 'px';
      host.innerHTML = html;
      const rahmen = (host.querySelector('.nf-card') || host).getBoundingClientRect();
      const zeilen = [...host.querySelectorAll('.nf-abs')];
      const fehler = [];
      zeilen.forEach(z => {
        const r = z.getBoundingClientRect();
        if(r.left < rahmen.left - .5 || r.right > rahmen.right + .5) fehler.push(wo + ' ' + breite + ': Zeile ragt hinaus');
        [...z.children].forEach(k => { const q = k.getBoundingClientRect();
          if(q.right > r.right + .5 || q.left < r.left - .5) fehler.push(wo + ' ' + breite + ': ' + k.className + ' ragt hinaus'); });
        const em = z.querySelector('em');
        if(!em || [...em.getClientRects()].filter(q => q.width > 0).length !== 1) fehler.push(wo + ' ' + breite + ': ' + (em ? em.textContent : 'kein Name') + ' bricht');
        if(!z.querySelector('.zk') || !z.querySelector('.av') || !z.querySelector(':scope > i')) fehler.push(wo + ' ' + breite + ': Teil fehlt');
      });
      return {n:zeilen.length, fehler};
    };
    const out = [miss('Karte', 287, x.karte), miss('Karte', 247, x.karte),
      miss('Blatt', 328, '<div>' + x.blatt + '</div>'), miss('Blatt', 288, '<div>' + x.blatt + '</div>')];
    host.remove();
    return out;
  });
  ok(abschluss.every(a => a.n === 3) && abschluss.every(a => !a.fehler.length),
     'was ein Schluss vergibt, steht als Zeile in der Karte und im Blatt, bei 320 und 360 px, und kein Name einer Auszeichnung bricht',
     JSON.stringify(abschluss.map(a => a.n)) + ' ' + abschluss.flatMap(a => a.fehler).slice(0, 4).join(' | '));
  // Unter der Schlagzeile, aus welchen Partien die Auszeichnungen stammen:
  // oben in einer Zeile, was der Zeitraum bedeutet, darunter der Zeitraum —
  // in der Karte, vor dem Pfeil. Ein Tag steht bei 360 px in einer Zeile;
  // bei 320 px und über mehrere Tage höchstens zwei, auch im längsten Fall
  // („vom 06.10., 15:12 Uhr bis 08.10., 15:10 Uhr").
  const ehZeit = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const karten = JSON.parse(K(`JSON.stringify((function(){
      const ms = matches.filter(m => tagKey(mts(m)) === tagKey(mts(matches[0]))), t0 = new Date(tagKey(mts(ms[0])) + 'T23:59:00').getTime();
      const s = _ehrungKarte(_ehrungDesTages(t0), 'ehrung_' + ms[ms.length - 1].id, t0, {ab:mts(ms[0]), bis:mts(ms[ms.length - 1])});
      const um = (tage, h, m) => { const d = new Date(); d.setDate(d.getDate() - tage); d.setHours(h, m, 0, 0); return d.getTime(); };
      const mit = (ab, bis) => Object.assign({}, s, {dataRef:Object.assign({}, s.dataRef, {ab, bis})});
      return [[_newsEhrungHtml(s, false, ''), 0], [_newsEhrungHtml(mit(um(0, 13, 44), um(0, 15, 55)), false, ''), 1],
        [_newsEhrungHtml(mit(um(1, 23, 10), um(0, 0, 40)), false, ''), 0],
        [_newsEhrungHtml(mit(um(16, 15, 12), um(14, 15, 10)), false, ''), 0]];
    })())`));
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0';
    document.body.appendChild(host);
    const falsch = [];
    let lang = '';
    // Die Ausdehnung des TEXTS, nicht des Kastens: ein Kasten schrumpft
    // nicht mit, wenn der Text über ihn hinausläuft.
    const zeilen = el => { const rg = document.createRange(); rg.selectNodeContents(el);
      return {r:rg.getBoundingClientRect(), n:Math.round(rg.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight))}; };
    karten.forEach(([h, einTag], i) => [287, 247].forEach(breite => {
      host.style.width = breite + 'px';
      host.innerHTML = h;
      const k = host.querySelector('.nf-card').getBoundingClientRect();
      const z = host.querySelector('.eh-zr'), c = host.querySelector('.nf-chev');
      const kv = z && z.querySelector('.eh-zr-k'), t = z && z.querySelector('.eh-zr-t');
      if(!kv || !t){ falsch.push(i + '/' + breite + ': keine Zeile'); return; }
      const r = z.getBoundingClientRect(), a = zeilen(kv), b = zeilen(t);
      if(r.left < k.left || r.right > k.right || a.r.right > r.right + .5 || b.r.right > r.right + .5) falsch.push(i + '/' + breite + ': ragt hinaus');
      if(c && r.right > c.getBoundingClientRect().left + .5) falsch.push(i + '/' + breite + ': unter dem Pfeil');
      if(a.n !== 1) falsch.push(i + '/' + breite + ': Bedeutung in ' + a.n + ' Zeilen');
      if(b.r.top < a.r.bottom - .5) falsch.push(i + '/' + breite + ': Zeitraum neben der Bedeutung');
      if(b.n > 2 || (einTag && breite === 287 && b.n !== 1)) falsch.push(i + '/' + breite + ': Zeitraum in ' + b.n + ' Zeilen');
      if(i === 3) lang = (kv.textContent + ' ' + t.textContent).replace(/\u00a0/g, ' ');
    }));
    host.remove();
    return {falsch, lang};
  });
  ok(!ehZeit.falsch.length && /^Geholt in den Partien vom \d\d\.\d\d\., 15:12 Uhr bis \d\d\.\d\d\., 15:10 Uhr$/.test(ehZeit.lang),
     'die Ehrung sagt unter der Schlagzeile, in welchen Partien die Auszeichnungen geholt sind: in der Karte, vor dem Pfeil, ein Tag bei 360 px in einer Zeile, sonst in höchstens zwei',
     ehZeit.falsch.join(' | ') || ehZeit.lang);

  // ── Jedes Blatt passt auf das Telefon ────────────────────────────
  //    Gemessen am Blatt eines Tafel-Moments: die Zahlenreihe trug fuenf
  //    Zellen, „BESTMARKEN" war 75 px breit und die Zelle 62 — `overflow:
  //    hidden` schnitt die Aufschrift ab. Daneben endete „noch 1615 bis zum
  //    Ordensstern" als „noch 1615 bis zum Ord…" und nannte die Stufe nicht.
  //    Gefragt ist deshalb bei JEDEM Story-Typ, ob etwas aus seinem Kasten
  //    laeuft oder abgeschnitten ist — bei 360 px, der Breite, mit der die
  //    uebrigen Messungen dieser Suite rechnen.
  const mobil = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      const r = _buildStories();
      _cache._stories = r.slice().sort((a,b)=>new Date(b.when)-new Date(a.when));
      _cache._consolFrom = null; _cache._frischVon = null;
      const alle = getStoriesCache();
      const out = [], gesehen = {};
      alle.concat(r).forEach(s => {
        const d = s.dataRef || {};
        const t = (d.type||'?') + (d.quelle ? '/' + d.quelle : '');
        if(gesehen[t]) return; gesehen[t] = 1;
        let b = ''; try { b = _newsDetailBody(s); } catch(e){ b = ''; }
        if(b) out.push({typ:t, html:b});
      });
      return out;
    })())`);
    const arr = JSON.parse(roh);
    // Gemessen wird im Blatt selbst (`.nd`), nicht in einem nackten Kasten:
    // dort gilt `.nd .num{white-space:nowrap}`, und genau diese Regel hielt
    // „Maxi gewinnt an dieser Seite 100 %, sonst 31 %" in einer Zeile fest
    // und schnitt „176 Elo dazwischen" am Rand der Bühne ab. Im nackten
    // Kasten brach beides um, und die Prüfung sah nichts.
    // So breit wie das Blatt auf einem 360-px-Telefon: es steht mit Rand im
    // Bildschirm, gemessen 310 px. Bei 360 passte „176 Elo dazwischen"
    // gerade noch, auf dem Telefon nicht.
    const host = document.createElement('div');
    host.className = 'nd';
    host.style.width = '310px';
    host.style.maxHeight = 'none';
    host.style.overflow = 'hidden';
    document.body.appendChild(host);
    const raus = [], abgeschnitten = [];
    arr.forEach(x => {
      host.innerHTML = x.html;
      const hr = host.getBoundingClientRect();
      // Laeuft etwas ueber den Rand des Blatts hinaus?
      host.querySelectorAll('*').forEach(el => {
        const r = el.getBoundingClientRect();
        // Eine Zeichnung schneidet an ihrem Rand selbst; Zahlen und Gesichter
        // darin misst die Prüfung der Szenen.
        if(!el.ownerSVGElement && r.width > 0 && r.right > hr.right + 0.5)
          raus.push(x.typ + ' ' + el.className);
      });
      // Und laeuft ein Text aus dem Kasten, der ihn abschneidet, ohne dass
      // er mit „…" endet? Gemessen wird die Schrift, nicht der Kasten: ein
      // Text, der nicht umbricht, ist breiter als sein Element.
      const tw = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
      let tn;
      while((tn = tw.nextNode())){
        const el = tn.parentElement;
        if(!tn.textContent.trim() || !el || el.closest('svg')) continue;
        let kappe = null, ell = false, rollt = false;
        for(let p = el; p && p !== host.parentElement; p = p.parentElement){
          const cs = getComputedStyle(p);
          if(/(auto|scroll)/.test(cs.overflowX) && p !== host){ rollt = true; break; }
          if(cs.textOverflow === 'ellipsis') ell = true;
          if(/(hidden|clip)/.test(cs.overflowX)){ kappe = p; break; }
        }
        if(rollt || ell || !kappe) continue;
        const rg = document.createRange(); rg.selectNodeContents(tn);
        const rs = [...rg.getClientRects()].filter(r => r.width > 0.5);
        if(!rs.length) continue;
        // Breiter als sein eigenes Feld heißt: er reicht in das daneben
        // oder bis an den Rand, der ihn abschneidet.
        const eb = el.getBoundingClientRect();
        if(Math.max(...rs.map(r => r.right)) > kappe.getBoundingClientRect().right + 1
           || Math.max(...rs.map(r => r.right)) - Math.min(...rs.map(r => r.left)) > eb.width + 1)
          abgeschnitten.push(x.typ + ' „' + tn.textContent.trim().slice(0, 28) + '"');
      }
      // Und ist ein Text abgeschnitten, obwohl er nicht kuerzen darf? Die
      // Aufschriften der Zahlenreihe und die Zeile der Wirkung sind die
      // gemessenen Faelle; eine Schlagzeile DARF kuerzen.
      host.querySelectorAll('.rcp-z-l, .nd-wk-r, .nd-chance-z, .nw-ic').forEach(el => {
        if(el.scrollWidth > el.clientWidth + 1)
          abgeschnitten.push(x.typ + ' ' + el.className + ' '
            + el.scrollWidth + '>' + el.clientWidth);
      });
    });
    host.remove();
    return {n: arr.length, raus: [...new Set(raus)], ab: [...new Set(abgeschnitten)]};
  });
  ok(mobil.n >= 15, 'jeder Story-Typ baut ein Blatt', mobil.n + ' Typen');
  ok(mobil.raus.length === 0, 'und keines laeuft bei 360 px aus seinem Rand',
     mobil.raus.slice(0, 4).join(' | ') || 'keines');
  ok(mobil.ab.length === 0, 'keine Aufschrift und kein Text ist abgeschnitten, gemessen im Blatt selbst',
     mobil.ab.slice(0, 4).join(' | ') || 'keine');

  // ── Der Spieltag als Bahn ────────────────────────────────────────
  //    Das Blatt des Spielers des Tages zeigte jede Partie als vollen
  //    Vs-Block: an einem Tag mit zehn Partien vierzig Wappen und eine Wand.
  //    Die Bahn zeigt den Tag in einer Zeile, und die Farbe IST die Aussage —
  //    also wird sie gemessen.
  const bahn = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      const r = _buildStories();
      const p = r.find(s => (s.dataRef||{}).type === 'potd');
      if(!p) return null;
      const d = p.dataRef || {};
      const pids = (Array.isArray(d.playerIds) && d.playerIds.length) ? d.playerIds : [d.playerId];
      const held = pids[0];
      const tag = _newsTagPartien(d.dayKey, pids)
        .filter(m => [m.a1,m.a2,m.b1,m.b2].indexOf(held) >= 0)
        .sort((a,b) => mts(a) - mts(b));
      const siege = tag.map(m => {
        const aSeite = (m.a1 === held || m.a2 === held);
        return aSeite ? m.winner === 'A' : m.winner === 'B';
      });
      return {html:_newsDetailBody(p), n:tag.length, siege};
    })())`);
    if(roh === 'null') return {fehlt:true};
    const x = JSON.parse(roh);
    if(!x) return {fehlt:true};
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = x.html;
    document.body.appendChild(host);
    const zeilen = [...host.querySelectorAll('.nd-tm')];
    // Die Farbe folgt dem Ausgang, und die Reihenfolge ist die Zeit.
    const falsch = zeilen.filter((f, i) => f.classList.contains('w') !== !!x.siege[i]).length;
    const out = {fehlt:false, n:x.n, zeilen:zeilen.length, falsch, leiste:host.querySelectorAll('.nd-bahn').length,
                 szene:host.querySelectorAll('.sz.sp-kopf').length, bloecke: host.querySelectorAll('.nd-match').length};
    host.remove(); return out;
  });
  ok(!bahn.fehlt && bahn.zeilen === bahn.n,
     'die Liste nennt jede eigene Partie des Tages', bahn.zeilen + ' Zeilen von ' + bahn.n);
  ok(!bahn.fehlt && bahn.falsch === 0,
     'und jede traegt die Farbe ihres Ausgangs', bahn.falsch + ' verkehrt');
  ok(!bahn.fehlt && bahn.szene === 1 && bahn.leiste === 0 && bahn.bloecke === 0,
     'darueber steht das Bild des Tages, ohne eine zweite Leiste und ohne Vs-Bloecke', JSON.stringify(bahn));

  // ── Wie weit dahinter, sieht man ─────────────────────────────────
  //    Die Verfolgerliste nannte Rang, Name und Wert. Ob der Zweite knapp
  //    dran ist oder weit weg, musste man daraus ausrechnen — und bei „84 %"
  //    gegen „81 %" gegen „62 %" ist gerade das die Aussage. Der Balken zeigt
  //    den Anteil am Bestwert, und nur dort, wo er etwas bedeutet.
  const verfolger = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const roh = K(`JSON.stringify((function(){
      const out = [];
      // Ein Rekord mit positivem Sortierwert traegt den Balken, einer mit
      // negativem nicht: „weniger Gegentore ist besser" hat keinen Anteil.
      // Ebenso keiner, unter dessen gezeigten Verfolgern ein Wert unter null
      // steht — „Der Allrounder" misst den Abstand zur Rechnung, und ein
      // negativer Anteil am Bestwert waere ein Balken, der nach links waechst.
      const byId = (allChronicles() || {}).byId || {};
      Object.keys(byId).forEach(id => {
        const r = byId[id];
        if(!r || !r.pids || !r.pids.length) return;
        const rang = chronicleRang(id) || [];
        if(rang.length < 3) return;
        // Das ganze Feld dahinter, wie im Blatt: es waren die ersten drei.
        const dahinter = rang.filter(x => r.pids.indexOf(x.pid) < 0 && x.wert <= r.val + 1e-9);
        out.push({id, wert:r.val, alle:dahinter.every(x => x.wert >= 0), html:_newsVerfolger(id, r.pids, r.val)});
      });
      return out.slice(0, 40);
    })())`);
    const arr = JSON.parse(roh);
    const host = document.createElement('div');
    host.style.width = '360px';
    document.body.appendChild(host);
    let mitBalken = 0, ohneBalken = 0, raus = 0, falschRum = 0;
    arr.forEach(x => {
      host.innerHTML = x.html;
      const zeilen = [...host.querySelectorAll('.nd-vf-z')];
      const balken = [...host.querySelectorAll('.nd-vf-b')];
      if(!zeilen.length) return;
      if(x.wert > 0 && x.alle){
        if(balken.length === zeilen.length) mitBalken++; else ohneBalken++;
        // Der Balken bleibt in seiner Bahn, und weiter hinten ist er kuerzer.
        let vor = Infinity;
        balken.forEach(b => {
          const i = b.querySelector('i');
          if(!i) { raus++; return; }
          const ir = i.getBoundingClientRect(), br = b.getBoundingClientRect();
          // Ein Wert von null hat einen leeren Balken; gezählt wird, was
          // über die Bahn hinausläuft oder nach links wächst.
          if(ir.right > br.right + 0.5 || ir.width < 0) raus++;
          if(ir.width > vor + 0.5) falschRum++;
          vor = ir.width;
        });
      } else if(balken.length){ ohneBalken++; }
    });
    host.remove();
    return {n: arr.length, mitBalken, ohneBalken, raus, falschRum};
  });
  ok(verfolger.mitBalken > 0 && verfolger.ohneBalken === 0,
     'jede Verfolgerzeile eines Rekords mit Anteil traegt ihren Balken',
     verfolger.mitBalken + ' Rekorde, ' + verfolger.ohneBalken + ' ohne');
  ok(verfolger.raus === 0, 'der Balken bleibt in seiner Bahn',
     verfolger.raus + ' laufen heraus');
  ok(verfolger.falschRum === 0, 'und wer weiter hinten liegt, hat den kuerzeren',
     verfolger.falschRum + ' verdreht');

  // ── Das Blatt einer Partie zeigt, was in ihr zu sehen war ────────
  //    Es hatte gar keinen Fall: wer eine Partie-Karte oeffnete, sah den
  //    Satz, den er auf der Karte schon gelesen hatte. Jetzt stehen die
  //    Siegchance auf ihrer Skala und die Elo-Wirkung je Spieler darin, wo
  //    der Kopf sie nicht schon trägt [§C45] — gemessen an einem echten
  //    Blatt mit einem solchen Kopf. Beides ist gezeichnet, also wird es
  //    gemessen und nicht behauptet.
  const spielBlatt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const markup = K(`(function(){
      const st=getStoriesCache().length?getStoriesCache():_buildStories();
      const steht=(k,t)=>new RegExp('(^|[^\\\\d])'+t.replace(/\\+/g,'\\\\+')+'(?!\\\\d)').test(k);
      const s=st.find(s=>{ const d=s.dataRef||{}; if(d.type!=='spiel'||!d.matchId) return false;
        const m=matches.find(x=>x.id===d.matchId); if(!m) return false;
        const k=_spBild(s).kopf;
        return !/\\d %</.test(k) && [m.a1,m.a2,m.b1,m.b2].some(id=>{ const r=_newsRankChange(id,m.id); return r&&r.pre!==r.post; }); });
      return s?_newsDetailBody(s):'';
    })()`);
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = markup;
    document.body.appendChild(host);
    const sk = host.querySelector('.nd-chance');
    const bahn = sk && sk.querySelector('.nd-chance-b');
    const fuell = bahn && bahn.querySelector('i');
    const zeilen = [...host.querySelectorAll('.nd-elo')];
    const raus = zeilen.filter(z => {
      const b = z.querySelector('.nd-elo-b i'), zr = z.getBoundingClientRect();
      if(!b) return true;
      const br = b.getBoundingClientRect();
      return br.right > zr.right + 0.5 || br.width <= 0;
    }).length;
    const out = {
      skala: !!sk, zeilen: zeilen.length, raus,
      fuellDrin: !!(fuell && bahn
        && fuell.getBoundingClientRect().right <= bahn.getBoundingClientRect().right + 0.5
        && fuell.getBoundingClientRect().width > 0),
      werte: [...host.querySelectorAll('.nd-elo-v')].map(x => x.textContent.trim()).join(' ')
    };
    host.remove(); return out;
  });
  // ── Das Blatt einer Partie aus dem Feed [§C33] ─────────────────────
  // Es zeigte einen nackten Stand und zwei Wappen mit „gewinnen diese
  // Partie", während die Karte darüber ihre Zeichnung trug. Jetzt steht die
  // Zeichnung der Karte als Bühne darüber, und darunter nur, was die Bühne
  // nicht schon zeigt: kein zweiter Stand, keine zweite Siegchance, keine
  // zweite Elo je Spieler, kein Satz, der eine Grafik erklärt. Die Bilanz
  // der direkten Duelle wird aus den rohen Partien nachgerechnet.
  const partieBlatt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    return JSON.parse(K(`JSON.stringify((function(){
      const pm = pmap(), name2id = {}; Object.keys(pm).forEach(id => { name2id[pm[id].name] = id; });
      const karten = getStoriesCache().filter(s => (s.dataRef||{}).matchId
        && ((s.dataRef||{}).type === 'spiel' || ((s.dataRef||{}).type === 'sammel' && _newsSorte(s) === 'spiel')));
      const falsch = []; let n = 0, duelle = 0, buendel = 0, mitChance = 0;
      const host = document.createElement('div'); host.style.width = '360px'; document.body.appendChild(host);
      karten.forEach(s => {
        const m = matches.find(x => x.id === s.dataRef.matchId); if(!m) return;
        const kopf = _spBild(s).kopf, html = _newsDetailBody(s);
        host.innerHTML = html; n++;
        const b = host.querySelector('.nd-buehne');
        if(!b || html.indexOf(kopf) < 0) falsch.push(s.id + ' ohne Bühne');
        if(host.querySelector('.nd-erg, .nd-held')) falsch.push(s.id + ' Stand oder Wappen doppelt');
        if(/besonders macht|gewinnen diese Partie|Siegchance lag|hängt daran|hängen daran/.test(host.textContent + ' ' + s.desc)) falsch.push(s.id + ' erklärt');
        if(s.dataRef.type === 'sammel'){ buendel++;
          // Steht der Hauptanlass mit Schlagzeile und Satz schon oben, hat er
          // keine eigene Zeile mehr: sie wiederholte beides [§C33].
          const oben = s.dataRef.teile.filter(t => (t.typ || t.type) !== 'spiel'
            && String(t.titel || '').trim() === String(s.title || '').trim() && String(t.text || '').trim()
            && String(t.text || '').trim() === String(s.desc || '').trim()).length;
          if(s.dataRef.teile.filter(t => (t.typ || t.type) !== 'spiel').length - oben !== host.querySelectorAll('.nw-zeile').length) falsch.push(s.id + ' Bündelzeilen'); }
        // Was die Bühne zeigt, wird an ihrem Inhalt erkannt, nicht an einer
        // Liste ihrer Klassen: die Liste spiegelte die des Codes, und
        // Tauziehen, Anzeige, Strom und Münzwurf standen in keiner [§C45].
        // Die Siegchance steht oben als Zahl mit ihrem Wort, die Elo jedes
        // Spielers als Betrag mit Vorzeichen; darunter bleibt dann nur, wer
        // in der Tabelle den Platz gewechselt hat.
        const chanceOben = /\\d %</.test(kopf);
        if(chanceOben) mitChance++;
        if(chanceOben === !!host.querySelector('.nd-chance')) falsch.push(s.id + ' Siegchance doppelt oder nirgends');
        const steht = t => new RegExp('(^|[^\\\\d])' + t.replace(/\\+/g, '\\\\+') + '(?!\\\\d)').test(kopf);
        const eloOben = [m.a1, m.a2, m.b1, m.b2].every(id => steht(_spVz(_newsEloDelta(id, m.id) || 0)));
        if(eloOben && [...host.querySelectorAll('.nd-elo')].some(z => !z.querySelector('em'))) falsch.push(s.id + ' Elo doppelt');
        // Unter jedem Stand des Tages stand die Uhrzeit: zwanzig Zahlen für
        // eine Reihenfolge, die die Leiste schon zeigt.
        if(host.querySelector('.nd-tl-z small')) falsch.push(s.id + ' Uhrzeit je Partie');
        // Die Aufstellung sagt, wer wo stand, und sonst nichts.
        const fd = host.querySelector('.nd-auf');
        if(!fd || fd.querySelectorAll('[data-pid]').length !== 4 || /\\d/.test(fd.textContent) || fd.querySelector('em')) falsch.push(s.id + ' Aufstellung mit Stand oder Elo');
        const reihe = [...matches].sort((a, c) => mts(a) - mts(c)), vor = reihe.slice(0, reihe.indexOf(m) + 1);
        host.querySelectorAll('.nd-dd-z').forEach(z => {
          duelle++;
          const w = z.dataset.pid, l = name2id[z.querySelector('.nd-dd-n').lastChild.textContent];
          const geg = vor.filter(y => { const A = [y.a1, y.a2], B = [y.b1, y.b2];
            return (A.includes(w) && B.includes(l)) || (B.includes(w) && A.includes(l)); });
          const sw = geg.filter(y => (y.winner === 'A') === [y.a1, y.a2].includes(w)).length;
          if(z.querySelector('b').textContent !== sw + ':' + (geg.length - sw)) falsch.push(s.id + ' Duell ' + z.querySelector('b').textContent + ' statt ' + sw + ':' + (geg.length - sw));
        });
      });
      host.remove();
      return {n, duelle, falsch, buendel, mitChance};
    })())`));
  });
  ok(partieBlatt.n > 20 && partieBlatt.mitChance > 0 && partieBlatt.buendel > 5 && partieBlatt.duelle > 40 && partieBlatt.falsch.length === 0,
     'das Blatt einer Partie und ihres Bündels trägt die Zeichnung der Karte als Bühne, darunter was daran hängt und nichts, was die Bühne schon zeigt (keine zweite Siegchance, keine zweite Elo je Spieler, erkannt am Inhalt der Bühne), die Tagesleiste ohne Uhrzeiten, die Duelle aus den rohen Partien',
     partieBlatt.falsch.slice(0, 3).join(' | ') || partieBlatt.n + ' Blätter, davon ' + partieBlatt.buendel + ' Bündel, ' + partieBlatt.duelle + ' Duelle');
  ok(spielBlatt.skala, 'das Blatt einer Partie zeigt die Siegchance als Skala');
  ok(spielBlatt.fuellDrin,
     'ihr Balken bleibt in seiner Bahn',
     spielBlatt.fuellDrin ? 'innerhalb' : 'laeuft heraus');
  ok(spielBlatt.zeilen > 0 && spielBlatt.zeilen <= 4,
     'die Elo-Wirkung steht bei denen, die ihren Platz wechselten; die Punkte aller vier stehen am Kopf',
     spielBlatt.zeilen + ' Zeilen: ' + spielBlatt.werte);
  ok(spielBlatt.raus === 0,
     'und kein Ausschlag laeuft aus seiner Zeile',
     spielBlatt.raus + ' von ' + spielBlatt.zeilen);

  // ── Eine Sammelkarte bedeckt nicht den ganzen Bildschirm ─────────
  //    „Bündeln darf nichts verstecken" war fuer zwei bis vier Teile
  //    geschrieben. Gemessen trug ein Tafel-Moment neunzehn Zeilen — fuenf
  //    Bestmarken, dreizehn Monatschroniken und ein Insignium —, und die
  //    Karte war dreimal so hoch wie das Telefon: damit versteckte gerade
  //    die vollstaendige Liste alles andere. Auf der Karte stehen die
  //    staerksten, im Blatt jede Zeile.
  const flut = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const daten = K(`(function(){
      const when = matches[matches.length-1].created_at;
      const mk = (i) => ({id:'flut-'+i, cat:'tafel', ic:'trophyStar', when,
        prio: i < 5 ? 76 : i < 18 ? 62 : 40,
        title:(i < 5 ? 'Ein Rekord ' : i < 18 ? 'Eine Chronik ' : 'Ein Ausbau ') + i,
        desc:'Ein Satz mit ' + i + ' Zahlen.',
        dataRef:{type: i < 5 ? 'rekord_geholt' : i < 18 ? 'chronik_geholt' : 'rekord_gesteigert',
                 rekordId:'r'+i, titleId:'t'+i, playerIds:[players[i % 4].id]}});
      const l = []; for(let i = 0; i < 19; i++) l.push(mk(i));
      _cache._consolFrom = null;
      const s = _consolidateStories(l).find(x => (x.dataRef||{}).quelle === 'tafel');
      return s ? JSON.stringify({karte:_newsCardHtmlM2(s, false, false),
                                 blatt:_newsDetailMitte(s) || '',
                                 teile:(s.dataRef.teile||[]).length}) : '';
    })()`);
    if(!daten) return {fehlt:true};
    const d = JSON.parse(daten);
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = d.karte;
    document.body.appendChild(host);
    const karte = host.querySelector('.nf-card');
    const zeilen = karte ? karte.querySelectorAll('.nf-sam-z').length : 0;
    const rest = karte ? karte.querySelector('.nf-sam-m') : null;
    const hoehe = karte ? karte.getBoundingClientRect().height : 0;
    // Gemessen wird die SCHRIFT, nicht der Kasten: mit 6 px Innenabstand
    // endete „und 13 weitere" einen Pixel ueber der Kartenkante, und die
    // Ecke von 14 px schnitt sie an.
    let luft = 0;
    if(rest && rest.firstChild){
      const r = document.createRange();
      r.selectNodeContents(rest);
      luft = Math.round(karte.getBoundingClientRect().bottom - r.getBoundingClientRect().bottom);
    }
    host.innerHTML = '<div class="nd">' + d.blatt + '</div>';
    const imBlatt = host.querySelectorAll('.nw-zeile').length;
    const out = {fehlt:false, teile:d.teile, zeilen, hoehe: Math.round(hoehe),
                 rest: rest ? rest.textContent.trim() : '', luft, imBlatt};
    host.remove(); return out;
  });
  ok(!flut.fehlt && flut.teile === 19,
     'ein Tafel-Moment kann neunzehn Spuren tragen', JSON.stringify(flut));
  ok(flut.zeilen === 4 && /14/.test(flut.rest),
     'die Karte zeigt die staerkste als Schlagzeile, vier darunter und zaehlt den Rest',
     flut.zeilen + ' Zeilen, „' + flut.rest + '"');
  ok(flut.hoehe < 640,
     'und bleibt damit kuerzer als ein Telefonbildschirm',
     flut.hoehe + ' px');
  // Die Ecke der Karte misst 14 px und `overflow:hidden` schneidet: was
  // darunter liegt, wird von der Rundung angeschnitten. Gemessen blieben
  // 10 px, und „und 13 weitere" sah aus wie ein Darstellungsfehler.
  ok(flut.luft >= 14,
     'und die Zahl der uebrigen Zeilen steht frei von der gerundeten Ecke',
     flut.luft + ' px Luft bei 14 px Radius');
  ok(flut.imBlatt === 19,
     'das Blatt zeigt trotzdem jede einzelne Zeile',
     flut.imBlatt + ' von ' + flut.teile);

  // ── Was oben steht, steht unten nicht noch einmal ────────────────
  //    `_breakingHeroText` hat nur fuer sieben Typen einen eigenen Satz und
  //    fiel sonst auf `s.desc` zurueck: gemessen stand der Teaser auf der
  //    gebuendelten Breaking-Karte zweimal untereinander.
  const brkKarte = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const markup = K(`(function(){
      const p = matches[matches.length-1];
      const l = [
        {id:'bk-1', cat:'team', ic:'medal', when:new Date(mts(p)), prio:90,
         title:pname(p.a1)+' und '+pname(p.a2)+': Absoluter Sieger',
         desc:'Ein Spiel 10:0 gewonnen.',
         dataRef:{type:'badge_unlocked', badgeId:'perfect_win', rarity:'legendary',
                  badgeName:'Absoluter Sieger', matchId:p.id,
                  playerIds:[p.a1, p.a2]}},
        // Ein Serien-Rekord: der neue Spitzenreiter, der hier stand, ist
        // kein Breaking mehr, und das Bündel braucht zwei Breaking-Anlässe.
        {id:'bk-2', cat:'liga', ic:'flame', when:new Date(mts(p)), prio:93,
         title:pname(p.a1)+' stellt den Serien-Rekord auf',
         desc:'Zwölf Siege in Folge.',
         dataRef:{type:'streak_record', pid:p.a1, streak:12, matchId:p.id,
                  playerIds:[p.a1]}}
      ];
      _cache._consolFrom = null;
      const s = _consolidateStories(l).find(x => (x.dataRef||{}).type === 'sammel');
      return s ? _newsCardHtmlM2(s, false, false) : '';
    })()`);
    if(!markup) return {fehlt:true};
    const host = document.createElement('div');
    host.style.width = '360px';
    host.innerHTML = markup;
    document.body.appendChild(host);
    const karte = host.querySelector('.nf-card');
    const d = karte ? karte.querySelector('.nf-d') : null;
    const sub = karte ? karte.querySelector('.nf-brk-sub') : null;
    // ── Der Anlass ist zu SEHEN, nicht nur zu lesen ────────────────
    const zl = karte ? [].slice.call(karte.querySelectorAll('.nf-sam-z')) : [];
    const anl = zl.filter(x => x.classList.contains('brk'))[0] || null;
    const rest = zl.filter(x => !x.classList.contains('brk'))[0] || null;
    const out = {fehlt:false,
      brk: karte ? karte.querySelectorAll('.nf-gr.brk .nf-brk-m').length : 0,
      // Das Ergebnis steht im Kopf der Partie, der ihrem Anlass folgt [§11.6c].
      band: karte ? karte.querySelectorAll('.sz.sp-kopf').length : 0,
      zeilen: zl.length,
      titel: karte ? (karte.querySelector('.nf-h') || {}).textContent || '' : '',
      zeilenText: zl.map(x => x.textContent.trim()).join(' | '),
      anlassFlaeche: anl ? getComputedStyle(anl).backgroundImage : '',
      anlassMarke: anl ? anl.querySelectorAll('.nf-brk-m').length : 0,
      doppelt: !!(sub && d && sub.textContent.trim() === d.textContent.trim())};
    host.remove(); return out;
  });
  // Die stärkere Meldung ist die Schlagzeile, die andere ihre Zeile [§C33].
  ok(!brkKarte.fehlt && brkKarte.brk === 1 && brkKarte.band === 1 && brkKarte.zeilen === 1
     && /Serien-Rekord/.test(brkKarte.titel + brkKarte.zeilenText) && /Absoluter Sieger/.test(brkKarte.titel + brkKarte.zeilenText),
     'der gemeinsame Breaking-Moment zeigt Ergebnis und beide Meldungen, eine als Schlagzeile',
     JSON.stringify(brkKarte));
  // Beide Meldungen sind hier Breaking: die Marke steht einmal, an der
  // Schlagzeile. Vorher trug die Zeile darunter eine zweite.
  ok(brkKarte.anlassMarke === 0 && !brkKarte.anlassFlaeche && /Legendär/.test(brkKarte.zeilenText),
     'und seine zweite Anlass-Zeile trägt keine zweite Marke, nur ihre Klasse', JSON.stringify(brkKarte));
  ok(brkKarte.doppelt === false,
     'und seinen Teaser nur einmal, nicht als Nachsatz ein zweites Mal',
     String(brkKarte.doppelt));

  const palette = await page.evaluate(() => {
    const host = document.createElement('div');
    const sorten = ['spiel','tafel','ins','held','woche','duell','serie','badge','marke',
                    'fakt','spieler','erfolg'];
    const faktKeys = ['liga','persoenlich','form','gewohnheit','duell','laufbahn','chronik','auszeichnung'];
    const tafelKeys = ['rekord','marke','chronik','fuegung','schatten','insignium'];
    const bau = window.__k.eval('_newsCardHtmlM2');
    host.innerHTML = sorten.map(s => `<div class="nf-card nf-s-${s}">
      <div class="nf-top"><span class="nf-rub"><i></i><b>${s}</b></span></div></div>`).join('')
      + '<div class="nf-card nf-s-tafel nf-gross"><div class="nf-gross-band"></div></div>'
      + '<div class="nf-card nf-s-held nf-gross"><div class="nf-gross-band"></div></div>'
      + '<div class="nd nd-s-tafel"><div class="nd-ic"></div></div>'
      + '<div class="nd nd-s-serie nd-neg"><div class="nd-ic"></div></div>'
      + tafelKeys.map(k => `<div data-tafeltest="${k}" class="nf-card nf-s-tafel nf-tafel-${k}">
          <div class="nf-top"><span class="nf-rub"><b>${k}</b></span></div></div>`).join('')
      + faktKeys.map(k => `<div data-fakttest="${k}">${bau({
          id:'f_'+k, cat:'fun', ic:'chartBar', title:'Zahl der Liga',
          desc:'Ein echter Wert aus der Liga.', when:'2026-08-27T10:00:00Z',
          dataRef:{type:'ambient',ambientRubrik:k,vv:'12',vl:'Wert'}
        }, false, false)}</div>`).join('');
    document.body.appendChild(host);
    const farben = {};
    sorten.forEach(s => {
      const c = host.querySelector('.nf-s-' + s);
      farben[s] = {
        rubrik:getComputedStyle(c.querySelector('.nf-rub')).color,
        schimmer:getComputedStyle(c.querySelector('.nf-top')).backgroundImage
      };
    });
    const gross = [...host.querySelectorAll('.nf-gross-band')]
      .map(b => getComputedStyle(b, '::after').backgroundImage);
    const grossSchatten = [...host.querySelectorAll('.nf-gross')]
      .map(c => getComputedStyle(c).boxShadow);
    const fakten = {};
    faktKeys.forEach(k => {
      const c = host.querySelector(`[data-fakttest="${k}"] .nf-card`);
      fakten[k] = {
        rubrik:c.querySelector('.nf-rub b').textContent.trim(),
        farbe:getComputedStyle(c.querySelector('.nf-rub')).color,
        wert:getComputedStyle(c.querySelector('.nf-tk-w b, .nf-wert b')).color,
        grund:getComputedStyle(c).backgroundImage
      };
    });
    const tafelToene = {};
    tafelKeys.forEach(k => {
      const c = host.querySelector(`[data-tafeltest="${k}"] .nf-rub`);
      tafelToene[k] = getComputedStyle(c).color;
    });
    const detail = host.querySelector('.nd-s-tafel');
    const negativ = host.querySelector('.nd-neg');
    const out = {farben, gross, grossSchatten, fakten, tafelToene,
      detailIcon:getComputedStyle(detail.querySelector('.nd-ic')).color,
      detailLinie:getComputedStyle(detail, '::before').backgroundImage,
      negativ:getComputedStyle(negativ.querySelector('.nd-ic')).color};
    host.remove(); return out;
  });
  const farbe = s => palette.farben[s].rubrik;
  const kanalSpanne = c => {
    const n = (c.match(/\d+/g)||[]).slice(0,3).map(Number);
    return n.length === 3 ? Math.max(...n) - Math.min(...n) : 999;
  };
  const goldene = Object.keys(palette.farben).filter(s => farbe(s) === 'rgb(247, 207, 74)');
  ok(goldene.length === 2 && goldene.includes('held') && goldene.includes('woche'),
     'Gold bleibt allein Tages- und Wochensiegern', goldene.join(', ') || 'keine');
  ok(new Set(Object.values(palette.tafelToene)).size === 6
     && Object.values(palette.tafelToene).every(c => c !== farbe('held')),
     'jede Tafel-Kategorie traegt einen eigenen ruhigen Ton statt Gold',
     Object.values(palette.tafelToene).join(' / '));
  ok(farbe('ins') === farbe('badge') && farbe('badge') === farbe('spieler')
     && farbe('spieler') === farbe('erfolg') && farbe('ins') !== farbe('held'),
     'Laufbahn und Auszeichnungen bilden eine violette Familie', farbe('ins'));
  ok(farbe('spiel') === farbe('serie') && farbe('duell') !== farbe('spiel')
     && new Set(Object.values(palette.farben).map(x => x.rubrik)).size === 6
     && new Set(Object.values(palette.fakten).map(x => x.farbe)).size === 4
     && Object.values(palette.fakten).every(x => kanalSpanne(x.farbe) <= 70)
     && Object.values(palette.fakten).every(x => x.farbe === x.wert && x.grund === 'none')
     && palette.fakten.liga.rubrik === 'Liga in Zahlen'
     && palette.fakten.form.rubrik === 'Die Formkurve'
     && palette.fakten.duell.rubrik === 'Duell in Zahlen',
     'Spiel, Duell und Fakten bleiben in ruhigen, lesbaren Farbfamilien',
     new Set(Object.values(palette.fakten).map(x => x.farbe)).size + ' Fakten-Familien');
  ok(palette.gross[0] === palette.gross[1]
     && palette.gross[0].includes('247, 207, 74')
     && palette.grossSchatten.every(x => x.includes('247, 207, 74')),
     'die Karte des Tages traegt Band und aeusseren Schein immer in Gold',
     palette.grossSchatten.join(' / '));
  ok(palette.detailIcon === farbe('tafel')
     && palette.detailLinie.includes('194, 201, 208'),
     'das Detailblatt setzt die Farbfamilie der Karte fort',
     palette.detailIcon + ' / ' + palette.detailLinie);
  ok(palette.negativ === 'rgb(240, 86, 106)',
     'eine negative Serie bleibt auch im Detailblatt rot', palette.negativ);

  console.log('\n═══ ROT BLEIBT DER RICHTUNG ═══');
  const richtung = await page.evaluate(() => {
    const bau = window.__k.eval('_newsCardHtmlM2');
    const roh = window.__k.eval('_buildStories()');
    const basis = roh[0];
    const huelle = document.createElement('div');
    document.getElementById('sheet').appendChild(huelle);
    const farbe = typ => {
      huelle.innerHTML = bau(Object.assign({}, basis, {dataRef:
        Object.assign({}, basis.dataRef || {}, {type: typ, a:'x', b:'y', streak:5})}), false, false);
      const r = huelle.querySelector('.nf-rub');
      return r ? getComputedStyle(r).color : '';
    };
    const pleite = farbe('team_loss_streak');
    const sieg = farbe('team_streak');
    huelle.remove();
    return {pleite, sieg, rot: /^rgb\(2[0-9]{2}, *[0-9]{1,3}, *[0-9]{1,3}\)/.test(pleite)};
  });
  ok(richtung.rot, 'die Durststrecke traegt Rot in der Rubrik', richtung.pleite);
  ok(richtung.pleite !== richtung.sieg, 'Serie und Durststrecke tragen nicht dieselbe Farbe',
     richtung.sieg + ' / ' + richtung.pleite);

  console.log('\n═══ KEINE LUECKEN IN DER KARTE ═══');
  const luecken = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    // Ein Duell steht im Feed nur noch mit seiner Partie; allein steht es nur
    // als gespeicherte Karte von früher. Fehlt eine, wird eine gestellt —
    // sonst prüfte die Zusicherung über das Band nichts.
    if(!sheet.querySelector('.nf-s-duell')){
      const html = window.__k.eval(`(function(){
        const m = matches[matches.length - 1];
        return _newsCardHtmlM2({id:'probe_duell', title:'100. Duell: ' + pname(m.a1) + ' vs ' + pname(m.b1),
          desc:'Nach 100 Duellen steht es 52:48.', when:new Date(mts(m)), cat:'rivalry', ic:'crossedSwords', prio:40,
          dataRef:{type:'rivalry_milestone', a:m.a1, b:m.b1, n:100, matchId:m.id}}, false, false, '');
      })()`);
      const ziel = sheet.querySelector('.nf-card');
      if(ziel) ziel.insertAdjacentHTML('beforebegin', html);
    }
    const karten = [...sheet.querySelectorAll('.nf-card')];
    let zuHoch = 0, aerger = '';
    karten.forEach(c => {
      const l = c.querySelector('.nf-gr-l'), r = c.querySelector('.nf-gr-r');
      if(!l || !r) return;
      // Gemessen wird der INHALT der Bildzone, nicht ihr gestreckter Kasten:
      // die Spalte steht auf `align-self:stretch` und meldete sonst immer
      // dieselbe Hoehe wie der Text daneben.
      const kinder = [...l.children];
      if(!kinder.length) return;
      const oben = Math.min.apply(null, kinder.map(k => k.getBoundingClientRect().top));
      const unten = Math.max.apply(null, kinder.map(k => k.getBoundingClientRect().bottom));
      const inhalt = unten - oben;
      const text = r.getBoundingClientRect().height;
      if(inhalt > text + 12){ zuHoch++;
        aerger = aerger || (c.className.split(' ')[1] + ' ' + Math.round(inhalt) + '>' + Math.round(text)); }
    });
    // Das Duell traegt seine Wappen im Band ueber dem Text — nicht noch
    // einmal daneben.
    // Ein Duell traegt ein Band ueber dem Text — entweder die Bilanz beider
    // Wappen, oder, wenn eine konkrete Partie die Marke gerissen hat, das
    // Ergebnis dieser Partie. Beide uebereinander waeren zwei Baender fuer
    // dieselbe Aussage: „50. Duell" steht schon in der Schlagzeile [§C33].
    const duelle = [...sheet.querySelectorAll('.nf-s-duell')];
    const duellDoppelt = duelle.filter(c => c.querySelector('.nf-gr-l')).length;
    const duellBand = duelle.filter(c =>
      c.querySelector('.nf-duell-band') || c.querySelector('.sz.sp-kopf')).length;
    // Das Serienband sagt, was seine Punkte zaehlen.
    const baender = [...sheet.querySelectorAll('.nf-ser')];
    const ohneLabel = baender.filter(b => !b.querySelector('span')).length;
    // Und sie nimmt der Schlagzeile nicht den Platz. Wert und Gesichter
    // standen NEBENeinander, und die Spalte war damit so breit wie beide
    // zusammen: gemessen 169 von 316 Pixeln, also 53 % der Karte, waehrend
    // die Schlagzeile auf 77 px zusammengedrueckt wurde und mitten im Satz
    // abbrach. Uebereinander ist die Spalte so breit wie das Breitere von
    // beiden. Gemessen in Prozent und nicht in Pixeln: die Karte ist auf
    // jedem Telefon anders breit.
    let breit = 0, breitAerger = '', maxA = 0;
    karten.forEach(c => {
      const l = c.querySelector('.nf-gr-l');
      if(!l) return;
      const a = l.getBoundingClientRect().width / c.getBoundingClientRect().width;
      if(a > maxA){ maxA = a; breitAerger = c.className.split(' ')[1] + ' '
        + Math.round(a * 100) + '%'; }
      if(a > .28) breit++;
    });
    // Eine abgeschnittene Schlagzeile ist der Befund, nicht die Ursache:
    // `-webkit-line-clamp` schneidet still ab, und im Feed stand
    // „Johannes, Julian und zwei weitere bewegen die Ewige…".
    const koepfeAb = [...sheet.querySelectorAll('.nf-card .nf-h')]
      .filter(h => h.scrollHeight > h.clientHeight + 1);
    return {karten: karten.length, zuHoch, aerger, duelle: duelle.length,
            duellDoppelt, duellBand, baender: baender.length, ohneLabel,
            breit, breitAerger, ab: koepfeAb.length,
            abAerger: koepfeAb.length ? koepfeAb[0].textContent.trim().slice(0, 48) : ''};
  });
  ok(luecken.zuHoch === 0, 'die Bildzone macht die Karte nicht hoeher als ihr Text',
     luecken.zuHoch + ' zu hoch' + (luecken.aerger ? ' (' + luecken.aerger + ')' : ''));
  ok(luecken.duelle > 0 && luecken.duellBand === luecken.duelle,
     'das Duell traegt sein Band', luecken.duellBand + ' von ' + luecken.duelle);
  ok(luecken.duellDoppelt === 0, 'das Duell zeigt seine Wappen nur einmal',
     luecken.duellDoppelt + ' doppelt');
  ok(luecken.baender === 0 || luecken.ohneLabel === 0,
     'das Serienband nennt, was es zaehlt', luecken.ohneLabel + ' ohne');
  ok(luecken.breit === 0,
     'die Bildzone nimmt der Schlagzeile nicht den Platz',
     luecken.breit + ' ueber 28 % (breiteste: ' + luecken.breitAerger + ')');
  // Der Feed eines Zeitschnitts traegt nicht jede Sorte: gemessen standen im
  // Vierzehn-Tage-Fenster fuenf der zwoelf, und gerade die Marke — ein Wappen
  // UND ein Wert nebeneinander — kam nicht vor. Eine Stichprobe genuegt hier
  // nicht, also wird jede Sorte einmal gestellt und in derselben Spalte
  // gemessen. Der laengste Aufschrift-Fall steht dabei ausdruecklich drin:
  // „AKTUELLE FORM" zog die Spalte allein achtzig Pixel breit.
  const alleSorten = await page.evaluate(() => {
    const bau = window.__k.eval('_newsCardHtmlM2');
    const sorte = window.__k.eval('_newsSorte');
    const p = window.__k.eval('players.map(x => x.id)');
    const mid = window.__k.eval('matches[matches.length-1].id');
    const feed = document.querySelector('#sheet .nf-feed') || document.getElementById('sheet');
    const huelle = document.createElement('div');
    feed.appendChild(huelle);
    // `cat` entscheidet in `_newsSorte` mit: alles mit `cat:'tafel'` ist eine
    // Tafel-Karte, egal welchen Typ die Zeile traegt. Ohne diese Unterscheidung
    // fielen acht der dreizehn Faelle auf dieselbe Sorte.
    const karte = (titel, text, ref, cat) => ({id:'x', cat: cat || 'match',
      ic:'medal2', prio:50, title:titel, desc:text,
      when:new Date().toISOString(), dataRef:ref});
    // Die laengste Schlagzeile, die der Generator ueber die Fixtures
    // ueberhaupt bildet — gemessen 58 Zeichen bei einem Median von 34. Eine
    // erfundene, laengere Zeile bricht in jeder Spaltenbreite ab und wuerde
    // damit die Spalte nicht mehr messen.
    const lang = 'Maxi, Julian, Jane und Johannes uebernehmen „Der Hoehenflug"';
    const faelle = [
      karte(lang, 'Ein Rekord der Kammer Aktuelle Form wechselt: 72 %.',
            {type:'sammel', quelle:'form', rekordId:'best_record',
             playerIds:[p[5], p[6], p[8], p[9]],
             teile:[{titel:'a', pids:[p[5]]}, {titel:'b', pids:[p[6]]},
                    {titel:'c', pids:[p[8]]}]}, 'tafel'),
      karte(lang, 'Neun Wechsel an einem Tag.',
            {type:'sammel', quelle:'tafel', playerIds:[p[5], p[6], p[8]],
             teile:new Array(9).fill(0).map((_, i) => ({titel:'t' + i, pids:[p[5]]}))},
            'tafel'),
      karte(lang, 'Die vierte Stufe steht.', {type:'insignium_stufe', pid:p[9], stufe:3}),
      karte(lang, '5 von 6 gewonnen.', {type:'potd', playerId:p[9], wr:.83, wins:5, games:6}),
      karte(lang, 'Eine Auszeichnung mehr.', {type:'badge_unlocked', pid:p[9], badgeId:'wall'}),
      karte(lang, '12 Siege in Folge.', {type:'win_streak', pid:p[9], streak:12}),
      karte(lang, '18 Elo gewonnen.', {type:'elo_swing', pid:p[9], delta:18}),
      karte(lang, '15 Siege in Folge erreicht.', {type:'milestone', pid:p[9], streak:15}),
      karte(lang, 'Das 50. Duell.', {type:'rivalry_milestone', a:p[8], b:p[9], milestone:50}),
      karte(lang, 'Vier Erfolge im selben Moment.',
            {type:'sammel', quelle:'spieler', playerIds:[p[9]],
             teile:[{titel:'a'}, {titel:'b'}, {titel:'c'}, {titel:'d'}]}),
      karte(lang, 'Drei tragen jetzt dieselbe Stufe.',
            {type:'sammel', quelle:'erfolg', art:'insignium_stufe', stufe:2,
             playerIds:[p[7], p[8], p[9]],
             teile:[{titel:'a', pids:[p[7]]}, {titel:'b', pids:[p[8]]},
                    {titel:'c', pids:[p[9]]}]}),
      karte(lang, 'Leon fuehrt mit 91 Elo Vorsprung.',
            {type:'ambient', pid:p[8], vv:'91', vl:'Elo Vorsprung'}),
      karte(lang, 'Ein Ergebnis des Tages.', {type:'match_result', matchId:mid})
    ];
    const gemessen = [];
    faelle.forEach(f => {
      huelle.innerHTML = bau(f, false, false);
      const c = huelle.querySelector('.nf-card'), l = huelle.querySelector('.nf-gr-l');
      if(!c) return;
      // Ein Deckel auf der Spalte schneidet ab, statt zu schrumpfen: die
      // Chipgruppe traegt `flex-shrink:0`, und bei 72 px stand der Deckel
      // mitten in ihr — das dritte Zeichen („+2") war weg. Gemessen wird
      // deshalb, ob ein Kind ueber den INHALT der Spalte hinausragt, und
      // nicht nur, wie breit sie ist.
      let ueber = 0;
      if(l){
        const lb = l.getBoundingClientRect(), cs = getComputedStyle(l);
        const li = lb.left + parseFloat(cs.paddingLeft);
        const re = lb.right - parseFloat(cs.paddingRight)
                 - parseFloat(cs.borderRightWidth);
        [...l.children].forEach(k => {
          const kb = k.getBoundingClientRect();
          ueber = Math.max(ueber, Math.round(Math.max(0, kb.right - re)
                                           + Math.max(0, li - kb.left)));
        });
      }
      gemessen.push({s: sorte(f), ueber,
        a: l ? Math.round(l.getBoundingClientRect().width
                          / c.getBoundingClientRect().width * 100) : 0});
    });
    huelle.remove();
    return gemessen;
  });
  const sortenBreit = alleSorten.filter(x => x.a > 28);
  ok(new Set(alleSorten.map(x => x.s)).size >= 11,
     'jede Kartensorte wird einmal gestellt',
     new Set(alleSorten.map(x => x.s)).size + ' Sorten');
  ok(sortenBreit.length === 0,
     'und keine von ihnen gibt der Bildzone mehr als 28 % der Karte',
     sortenBreit.map(x => x.s + ' ' + x.a + ' %').join(', ')
     || 'breiteste ' + Math.max.apply(null, alleSorten.map(x => x.a)) + ' %');
  const sortenKlemm = alleSorten.filter(x => x.ueber > 0);
  ok(sortenKlemm.length === 0, 'und keine schneidet ihr eigenes Bild ab',
     sortenKlemm.map(x => x.s + ' ' + x.ueber + ' px').join(', '));

  ok(luecken.ab === 0, 'und keine Schlagzeile bricht ab',
     luecken.ab + ' abgeschnitten' + (luecken.abAerger ? ' („' + luecken.abAerger + '")' : ''));

  console.log('\n═══ DER RAND SAGT, WAS WIEGT ═══');
  const raender = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    // Gemessen wird eine Regel des Stylesheets, nicht die Nachrichtenlage.
    // Der Fun Fact stand nur zufaellig im Feed: an einem vollen Spieltag
    // faellt er weg [§C33], und dann verglich die Zusicherung Gold gegen
    // nichts. Die fehlende Sorte wird deshalb einmal gerendert, gemessen und
    // wieder entfernt — die Sorte, nicht der Tag, traegt die Aussage.
    const hilf = document.createElement('div');
    sheet.appendChild(hilf);
    const leihen = (sorte, extra) => {
      hilf.innerHTML = `<div class="nf-card nf-s-${sorte}${extra || ''}"></div>`;
      return hilf.querySelector('.nf-card');
    };
    const mess = (klasse, sorte, extra) => {
      const c = sheet.querySelector('.' + klasse) || (sorte ? leihen(sorte, extra) : null);
      if(!c) return null;
      const cs = getComputedStyle(c);
      const z = c.querySelector('.nf-rub i');
      return {kante: parseFloat(cs.borderLeftWidth), farbe: (cs.boxShadow.match(/rgba?\([^)]*\)[^,]*inset/) || ['keine'])[0], rubrik: z ? getComputedStyle(z).color : ''};
    };
    const raus = {gold: mess('nf-s-held', 'held'),
                  fakt: mess('nf-s-fakt', 'fakt'),
                  spiel: mess('nf-s-spiel', 'spiel'),
                  neg: mess('nf-neg', 'serie', ' nf-neg')};
    hilf.remove();
    return raus;
  });
  // Eine Fläche je Tag [§C33]: kein Rahmen je Karte; nur eine Würdigung
  // trägt innen eine feine goldene Kante.
  ok(raender.gold && raender.fakt && raender.spiel && [raender.gold, raender.fakt, raender.spiel, raender.neg].every(x => x.kante === 0),
     'keine Karte im Feed trägt einen Rahmen', JSON.stringify(raender));
  ok(/247, 207, 74/.test(raender.gold.farbe) && raender.spiel.farbe === 'keine' && raender.fakt.farbe === 'keine',
     'eine Würdigung trägt innen eine goldene Kante, Spieltag und Fakt keine',
     (raender.gold||{}).farbe + ' / ' + (raender.spiel||{}).farbe);
  // Zwölf fast gleiche Ränder trennten keine Karte von der nächsten: die
  // Schattenseite zeigt ihr Rot am Zeichen und an der Rubrik.
  ok(raender.neg && raender.spiel && raender.neg.farbe === raender.spiel.farbe && raender.neg.rubrik !== raender.spiel.rubrik,
     'die Schattenseite steht wie jede andere Karte und traegt ihr Rot am Zeichen [§C25]',
     JSON.stringify([raender.neg, raender.spiel]));

  console.log('\n═══ WAS SICH BEWEGT, RUHT AUF WUNSCH ═══');
  const bewegt = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    const band = sheet.querySelector('.nf-gross-band');
    const stern = band && band.querySelector('svg');
    return {
      band: band ? getComputedStyle(band, '::after').animationName : null,
      stern: stern ? getComputedStyle(stern).animationName : null
    };
  });
  ok(bewegt.band && bewegt.band !== 'none',
     'die Karte des Tages bewegt sich', String(bewegt.band));
  ok(bewegt.stern && bewegt.stern !== 'none',
     'und ihr Stern atmet', String(bewegt.stern));
  await page.emulateMedia({reducedMotion: 'reduce'});
  const ruhig = await page.evaluate(() => {
    const sheet = document.getElementById('sheet');
    const band = sheet.querySelector('.nf-gross-band');
    const stern = band && band.querySelector('svg');
    const punkt = sheet.querySelector('.nf-brk-punkt');
    return {
      band: band ? getComputedStyle(band, '::after').animationName : 'none',
      stern: stern ? getComputedStyle(stern).animationName : 'none',
      punkt: punkt ? getComputedStyle(punkt).animationName : 'none'
    };
  });
  ok(ruhig.band === 'none' && ruhig.stern === 'none' && ruhig.punkt === 'none',
     'bei prefers-reduced-motion steht alles still', JSON.stringify(ruhig));
  // Dieselbe Frage für die Zeichnungen im Blatt: ein Balken waechst auf, und
  // die Bahn laeuft in Spielreihenfolge auf. Beides ruht ebenso.
  const balkenRuhe = await page.evaluate(() => {
    const host = document.createElement('div');
    host.innerHTML = '<div class="nd">'
      + '<div class="nd-chance"><div class="nd-chance-b"><i style="width:50%"></i></div></div>'
      + '<div class="nd-elo"><span class="nd-elo-b"><i class="p" style="width:30%"></i></span></div>'
      + '<div class="nd-bahn"><i class="w">10:4</i><i class="l">4:10</i></div></div>';
    document.body.appendChild(host);
    const n = el => el ? getComputedStyle(el).animationName : 'fehlt';
    const out = {chance:n(host.querySelector('.nd-chance-b i')),
                 elo:n(host.querySelector('.nd-elo-b i')),
                 bahn:n(host.querySelector('.nd-bahn i'))};
    host.remove(); return out;
  });
  ok(balkenRuhe.chance === 'none' && balkenRuhe.elo === 'none'
     && balkenRuhe.bahn === 'none',
     'und auch die Balken und die Bahn im Blatt', JSON.stringify(balkenRuhe));
  await page.emulateMedia({reducedMotion: 'no-preference'});
  const balkenLebt = await page.evaluate(() => {
    const host = document.createElement('div');
    host.innerHTML = '<div class="nd">'
      + '<div class="nd-chance"><div class="nd-chance-b"><i style="width:50%"></i></div></div>'
      + '<div class="nd-bahn"><i class="w">10:4</i><i class="l">4:10</i></div></div>';
    document.body.appendChild(host);
    const el = host.querySelector('.nd-chance-b i');
    const b2 = host.querySelectorAll('.nd-bahn i')[1];
    const out = {chance: el ? getComputedStyle(el).animationName : 'fehlt',
                 bahn: b2 ? getComputedStyle(b2).animationName : 'fehlt',
                 // Die Bahn laeuft nacheinander auf, nicht auf einmal.
                 verzug: b2 ? getComputedStyle(b2).animationDelay : '0s'};
    host.remove(); return out;
  });
  ok(balkenLebt.chance !== 'none' && balkenLebt.chance !== 'fehlt',
     'sonst waechst ein Balken auf', String(balkenLebt.chance));
  ok(balkenLebt.bahn !== 'none' && parseFloat(balkenLebt.verzug) > 0,
     'und die Bahn laeuft in Spielreihenfolge auf',
     balkenLebt.bahn + ' nach ' + balkenLebt.verzug);

  console.log('\n═══ DER GLANZ GEHOERT DEM TITEL ═══');
  // Breaking glimmt, die Karte des Tages traegt ein Lauflicht — und dasselbe
  // Licht liegt dort, wo Gold einen Titel bedeutet und EINER ihn traegt
  // [§C25]: der Erste des Podests, der Spieler des Tages und der Woche, der
  // Held eines Rueckblicks. Ein silberner Erster, eine gelesene Siegerkarte
  // und eine gewoehnliche Partie tragen es nicht.
  const glanz = async () => page.evaluate(() => {
    const host = document.createElement('div');
    // Podest, Rückblick und Blattkopf tragen ihre eigene Bahn (`glanzBahn`),
    // die Karten im Feed den Lauf selbst.
    const bahn = window.__k.eval('glanzBahn()');
    host.innerHTML = '<div class="podest"><div class="pod-karte gold erster" id="g1">' + bahn + '</div>'
      + '<div class="pod-karte silber erster" id="g2">' + bahn + '</div></div>'
      + '<div class="nf-card nf-s-held" id="g3"></div><div class="nf-card nf-s-held read" id="g4"></div>'
      + '<div class="nf-card nf-s-spiel" id="g5"></div><div class="rcp-held" id="g6">' + bahn + '</div>'
      + '<div class="nd nd-s-held"><div class="nd-head" id="g7">' + bahn + '</div></div>'
      + '<div class="nf-card nf-s-spiel nf-glanz" id="g8"></div>';
    document.body.appendChild(host);
    const a = id => { const e = host.querySelector('#' + id);
      return getComputedStyle(e.querySelector('.glanz-bahn') || e, '::after').animationName; };
    const out = {gold:a('g1'), silber:a('g2'), held:a('g3'), gelesen:a('g4'),
                 spiel:a('g5'), rueckblick:a('g6'), blatt:a('g7'), selten:a('g8')};
    host.remove(); return out;
  });
  const gl = await glanz();
  // Der Lauf fährt überall per `transform` (`glanzZug`): im Feed schneidet
  // die Karte ab, sonst seine eigene Bahn.
  const istGlanz = n => n === 'glanzZug';
  ok(gl.gold === 'glanzZug' && gl.held === 'glanzZug' && gl.rueckblick === 'glanzZug'
     && gl.blatt === 'glanzZug',
     'der Erste in Gold, der Spieler des Tages samt Blatt und der Held tragen den Glanz',
     JSON.stringify(gl));
  ok(!istGlanz(gl.silber) && !istGlanz(gl.gelesen) && !istGlanz(gl.spiel),
     'ein silberner Erster, eine gelesene und eine gewoehnliche Karte nicht',
     JSON.stringify(gl));
  // Das Seltene im Feed trägt einen leisen Lichtlauf in der Farbe seiner
  // Familie: nie in Gold, nie auf einer negativen Karte, nie doppelt auf
  // Breaking oder der Karte des Tages.
  const glFeed = await page.evaluate(() => {
    window.__k.eval('_cache._stories = _buildStories().slice().sort((a,b)=>new Date(b.when)-new Date(a.when)); _cache._consolFrom = null; openNewsFeed(); _newsFeedRest()');
    const ks = [...document.querySelectorAll('#sheet .nf-card.nf-glanz')];
    return {n: ks.length, alle: document.querySelectorAll('#sheet .nf-card').length,
      falsch: ks.filter(k => k.matches('.nf-neg,.nf-gross,.nf-s-held,.nf-s-woche') || k.querySelector('.nf-brk-m')
        || /247,\s*207,\s*74/.test(getComputedStyle(k, '::after').backgroundImage)).map(k => k.dataset.sid)};
  });
  ok(gl.selten === 'glanzZug' && glFeed.n >= 3 && glFeed.n <= glFeed.alle / 3 && !glFeed.falsch.length,
     'das Seltene im Feed traegt einen Lichtlauf in seiner Familienfarbe, nicht in Gold und nicht auf einer negativen Karte',
     glFeed.n + ' von ' + glFeed.alle + ' Karten, falsch: ' + glFeed.falsch.slice(0, 3));
  // Der Hinweis „x neue Stories" hat zwei Zeilen [§C33]: die Zahl auf einer
  // Marke und „neue Stories", darunter die Schlagzeile der neuesten Story,
  // eine Breaking-Story der letzten sieben Tage zuerst, mit einem Punkt in
  // der Farbe ihrer Karte. Er hält auch bei 320 px links wie
  // rechts Abstand zum Rand. Beim Erscheinen fährt zweimal Licht um seine
  // Kante, und von der Pille geht ein Ring aus; nichts läuft endlos [§C43].
  // Der erste nach dem Öffnen steht länger. Kommt die Pille, gleitet sie
  // herein. Bei Bewegungsruhe nichts davon.
  await page.setViewportSize({width:320, height:780});
  const toastLauf = async () => page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const t = document.getElementById('newsToast'), x = document.getElementById('newsToastTxt'), btn = document.getElementById('newsBtn');
    const st = window.setTimeout, zeiten = [];
    window.setTimeout = (f, ms, ...a) => { zeiten.push(ms); return st(f, ms, ...a); };
    t.querySelectorAll('.kl, .kl-schein').forEach(e => e.remove());
    K('_newsToastSchonDa = false; _newsToastZeigen(59)');
    const zeile = x.querySelector('.nh-zeile'), top = K('_newsHinweisStory()');
    const erwartet = K(`(() => { const alle = getStoriesCache().slice().sort((a, b) => new Date(b.when) - new Date(a.when) || (b.prio | 0) - (a.prio | 0));
      return alle.find(s => _isBreaking(s) && Date.now() - new Date(s.when) < 7 * 864e5) || alle[0]; })()`);
    const ton = top ? (K('_isBreaking')(top) || K('_newsIstNegativ')(top) ? 'nh-rot' : K('_newsTonKlassen')(top, 'nd')) : '';
    // Die Reihenfolge des Bestands entscheidet nichts.
    K('window.__bestand = _cache._stories; _cache._stories = _cache._stories.slice().reverse()');
    const umgekehrt = K('_newsHinweisStory()');
    K('_cache._stories = window.__bestand');
    // Die längste Schlagzeile macht ihn so breit, wie er werden darf.
    // Gemessen wird die Box, nicht das Bild: er wächst gerade noch heraus.
    if(zeile) zeile.querySelector('span').textContent += ' — und noch ein Anlass und noch einer, der die Zeile füllt';
    K('_positionNewsToast()');
    const links = t.offsetLeft + t.offsetParent.getBoundingClientRect().left;
    const out = {n:(x.querySelector('.nh-wort .num') || {}).textContent, wort:(x.querySelector('.nh-wort') || {}).textContent,
      zeile:zeile ? zeile.querySelector('span').textContent.startsWith(top.title || '') : false,
      neueste:!!top && !!erwartet && top.id === erwartet.id && !!umgekehrt && umgekehrt.id === erwartet.id,
      ton:!!zeile && ton.split(' ').every(c => zeile.classList.contains(c)),
      punkt:zeile ? getComputedStyle(zeile.querySelector('i')).backgroundColor.replace(/\s/g, '') === 'rgb(' + getComputedStyle(zeile).getPropertyValue('--story-rgb').replace(/\s/g, '') + ')' : false,
      rand:[Math.round(links), Math.round(innerWidth - links - t.offsetWidth)],
      licht:t.querySelectorAll(':scope > .kl.kl-hinweis').length, ruf:getComputedStyle(btn, '::after').animationName,
      zahl:x.querySelector('.nh-ic') ? getComputedStyle(x.querySelector('.nh-ic')).animationName : '',
      zeichen:!!x.querySelector('.nh-ic svg') && !x.querySelector('.nh-funke') && !x.querySelector('.nh-zahl')
        && getComputedStyle(x.querySelector('.nh-ic svg')).animationName === 'none',
      // Ruhig: eine leise Runde Licht, ein einzelner Ring, die Zahl der
      // Pille über Licht und Ring.
      leise:t.querySelectorAll(':scope > .kl.kl-leise').length === 1,
      rufEinmal:getComputedStyle(btn, '::after').animationIterationCount === '1',
      zahlOben:(() => { const z = document.getElementById('newsBtnBadge'), kl = btn.querySelector(':scope > .kl');
        const zz = Number(getComputedStyle(z).zIndex) || 0;
        return zz > (Number(getComputedStyle(btn, '::after').zIndex) || 0) && (!kl || zz > (Number(getComputedStyle(kl).zIndex) || 0)); })(),
      endlos:t.getAnimations({subtree:true}).filter(a => a.effect.getTiming().iterations === Infinity).length,
      zeitStart:zeiten.includes(K('NEWS_TOAST_START_MS'))};
    zeiten.length = 0;
    K('_newsToastZeigen(60)');
    out.zeitDann = zeiten.includes(K('NEWS_TOAST_MS')) && !zeiten.includes(K('NEWS_TOAST_START_MS'));
    out.lichtDann = t.querySelectorAll(':scope > .kl').length;
    window.setTimeout = st;
    K('_hideNewsToast()');
    // Aus dem Gerüst kommt die Pille: Zeichen und Wort gleiten herein.
    btn.classList.add('wartet'); K('newsBadgeRefresh(); _hideNewsToast()');
    out.pille = !btn.classList.contains('wartet') && btn.classList.contains('kommt')
      && getComputedStyle(btn.querySelector('.news-pill-lbl')).animationName === 'pilleInhalt';
    btn.classList.remove('kommt');
    return out;
  });
  const ntLebt = await toastLauf();
  ok(ntLebt.n === '59' && ntLebt.wort === '59 neue Stories' && ntLebt.zeichen && ntLebt.zeile && ntLebt.neueste && ntLebt.ton && ntLebt.punkt,
     'der Hinweis auf neue Stories trägt ein ruhiges Zeichen statt der Zahl, ohne Funken, sagt „59 neue Stories" und darunter die neueste Story mit dem Punkt in ihrer Farbe', JSON.stringify(ntLebt));
  ok(ntLebt.leise && ntLebt.rufEinmal && ntLebt.zahlOben,
     'der Hinweis eskaliert nicht: eine leise Runde Licht, ein Ring der Pille, und ihre Zahl liegt über Licht und Ring', JSON.stringify(ntLebt));
  ok(ntLebt.rand[0] >= 12 && ntLebt.rand[1] >= 8, 'der Hinweis hält bei 320 px Abstand zu beiden Rändern', JSON.stringify(ntLebt.rand));
  ok(ntLebt.licht === 1 && ntLebt.lichtDann === 1 && ntLebt.ruf === 'hinweisRuf' && ntLebt.zahl === 'nhPop' && ntLebt.endlos === 0 && ntLebt.pille,
     'beim Erscheinen fährt einmal Licht um den Hinweis und ein Ring von der Pille, nichts läuft endlos, und aus dem Gerüst der Pille gleitet ihr Inhalt herein', JSON.stringify(ntLebt));
  ok(ntLebt.zeitStart && ntLebt.zeitDann, 'der erste Hinweis nach dem Öffnen steht länger als die folgenden', JSON.stringify([ntLebt.zeitStart, ntLebt.zeitDann]));
  await page.emulateMedia({reducedMotion: 'reduce'});
  const ntRuhig = await toastLauf();
  ok(ntRuhig.licht === 0 && ntRuhig.ruf === 'none' && ntRuhig.zahl === 'none' && !ntRuhig.pille, 'und bei Bewegungsruhe steht er still', JSON.stringify(ntRuhig));
  await page.setViewportSize({width:390, height:844});
  const glRuhig = await glanz();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(Object.values(glRuhig).every(v => v !== 'glanzZug'),
     'bei prefers-reduced-motion ruht der Glanz', JSON.stringify(glRuhig));

  // Im Verlauf steht der Sieger hell und der Verlierer leise, der Stand
  // ist nicht kursiv, die Partien stehen unter ihrem Tag; ein Duo zeigt
  // seine Bilanz als Balken.
  const listen = await page.evaluate(() => {
    // In einem eigenen Behälter gezeichnet: das offene Blatt gehört den
    // Prüfungen danach.
    const K = window.__k.eval, host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0;width:360px';
    document.body.appendChild(host);
    host.innerHTML = K('vHistory()');
    const won = host.querySelector('.mteam.won'), lost = host.querySelector('.mteam.lost');
    const em = host.querySelector('.mscore em.w');
    const out = {farbe: won && lost ? getComputedStyle(won).color !== getComputedStyle(lost).color : false,
      kursiv: em ? getComputedStyle(em).fontStyle : 'fehlt', tage: host.querySelectorAll('.mtag').length,
      gesichter: host.querySelectorAll('.mrow .mteam-p > .av').length};
    host.innerHTML = K('vTeams()');
    const r = host.querySelector('.tm-row'), bar = r && r.querySelector('.tm-bar i');
    const wl = r ? (r.querySelector('.tm-bil').textContent.match(/(\d+)–(\d+)/) || []) : [];
    out.balken = bar && wl.length ? Math.abs(bar.getBoundingClientRect().width / bar.parentElement.getBoundingClientRect().width
      - (+wl[1]) / ((+wl[1]) + (+wl[2]))) < 0.02 : false;
    host.remove();
    return out;
  });
  ok(listen.farbe && listen.kursiv === 'normal' && listen.tage >= 2 && listen.gesichter >= 40 && listen.balken,
     'im Verlauf steht der Sieger hell unter seinem Tag mit Gesichtern, und ein Duo zeigt seine Bilanz als Balken',
     JSON.stringify(listen));

  console.log('\n═══ DIE KARTEN AM SPIELTAG ═══');
  // Kopf und Fuß einer Partie folgen ihrem Anlass, und dieselben vier am
  // Tisch sind eine Runde [§11.6c]. Drei Dinge dürfen dabei nie passieren:
  // ein Text liegt auf einem anderen Text oder auf einem Gesicht, ein Text
  // ragt aus der Karte, und ein Text wird abgeschnitten — auch nicht mit
  // „…". Und nichts wird unter 8 px geschrumpft. Gemessen wird je
  // Zeilenkasten: ein umbrechender Satz ist als ein Rechteck so breit wie
  // die Karte und läge damit über jedem Wort neben ihm. Erst im Feed, dann
  // mit Grenzwerten, die die Liga in Jahren haben kann — und mit Namen, die
  // keiner hat.
  const PRUEFEN = function(wurzel){
    const fehler = [];
    const box = wurzel.getBoundingClientRect();
    const clip = el => {
      let r = null;
      for(let p = el.parentElement; p && p !== wurzel.parentElement; p = p.parentElement){
        const cs = getComputedStyle(p);
        if(cs.overflowX !== 'visible' || cs.overflowY !== 'visible'){
          const q = p.getBoundingClientRect();
          r = r ? {l:Math.max(r.l, q.left), t:Math.max(r.t, q.top), r:Math.min(r.r, q.right), b:Math.min(r.b, q.bottom)}
                : {l:q.left, t:q.top, r:q.right, b:q.bottom};
        }
      }
      return r;
    };
    const teile = [];
    let kleinste = 99;
    const tw = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
    for(let n = tw.nextNode(); n; n = tw.nextNode()){
      if(!n.textContent.trim()) continue;
      const el = n.parentElement;
      // Die Initialen im Gesicht gehören zum Gesicht.
      if(el.closest('[hidden],svg,.av,.rav')) continue;
      const cs = getComputedStyle(el);
      if(cs.visibility === 'hidden' || !el.getClientRects().length) continue;
      const txt = n.textContent.trim().slice(0, 28);
      if(n.textContent.includes('…') && !el.closest('.nf-d,.nf-h')) fehler.push('gekürzt: „' + txt + '"');
      if(cs.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth + 1) fehler.push('mit „…" abgeschnitten: „' + txt + '"');
      kleinste = Math.min(kleinste, parseFloat(cs.fontSize));
      const rg = document.createRange(); rg.selectNodeContents(n);
      const c = clip(n);
      [...rg.getClientRects()].forEach(roh => {
        if(roh.width < 1) return;
        if(c && (roh.right > c.r + 1 || roh.left < c.l - 1 || roh.bottom > c.b + 1 || roh.top < c.t - 1)) fehler.push('abgeschnitten: „' + txt + '"');
        const sicht = c ? {l:Math.max(roh.left, c.l), t:Math.max(roh.top, c.t), r:Math.min(roh.right, c.r), b:Math.min(roh.bottom, c.b)}
                        : {l:roh.left, t:roh.top, r:roh.right, b:roh.bottom};
        teile.push({art:'text', txt, r:sicht, n});
      });
    }
    wurzel.querySelectorAll('svg text').forEach(t => {
      if(t.closest('.rav,.av')) return;
      const q = t.getBoundingClientRect(), sz = t.closest('.sz'), k = sz ? sz.getBoundingClientRect().width / 360 : 1;
      // Gemessen wird die Tinte einer Ziffer, nicht der Kasten ihrer Zeile:
      // der ist ein Viertel höher, und eine Einheit unter ihrer Zahl läge
      // sonst immer „auf" ihr.
      const g = parseFloat(getComputedStyle(t).fontSize) * k, u = q.bottom - g * .24;
      kleinste = Math.min(kleinste, g);
      teile.push({art:'text', txt:t.textContent.slice(0, 28), r:{l:q.left, t:u - g * .72, r:q.right, b:u}, n:t});
    });
    wurzel.querySelectorAll('.av, .rav').forEach(a => {
      if(a.closest('.rav') && !a.classList.contains('rav')) return;
      const q = a.getBoundingClientRect(), c = clip(a);
      const r = {l:q.left, t:q.top, r:q.right, b:q.bottom};
      if(c){ r.l = Math.max(r.l, c.l); r.t = Math.max(r.t, c.t); r.r = Math.min(r.r, c.r); r.b = Math.min(r.b, c.b); }
      if(r.r > r.l && r.b > r.t) teile.push({art:'gesicht', txt:'Gesicht', r});
    });
    teile.forEach(t => {
      if(t.r.r - t.r.l < 1) return;
      if(t.r.l < box.left - 1 || t.r.r > box.right + 1) fehler.push('ragt aus der Karte: „' + t.txt + '"');
    });
    for(let i = 0; i < teile.length; i++) for(let j = i + 1; j < teile.length; j++){
      const u = teile[i], v = teile[j];
      if(u.art === 'gesicht' && v.art === 'gesicht') continue;
      // Ein Gesicht ist ein Kreis: neben seiner Rundung darf eine Zahl stehen.
      // Der Riss zeigt eine Zahl in zwei Hälften: derselbe Text an derselben Stelle.
      const in_ = (x, wo) => !!x.n && !!(x.n.closest ? x.n : x.n.parentElement).closest(wo);
      if(u.txt === v.txt && in_(u, '.sz-bl') && in_(v, '.sz-br')) continue;
      if(u.art !== v.art){ const [f, x] = u.art === 'gesicht' ? [u.r, v.r] : [v.r, u.r], cx = (f.l + f.r) / 2, cy = (f.t + f.b) / 2;
        if(Math.hypot(Math.max(x.l - cx, 0, cx - x.r), Math.max(x.t - cy, 0, cy - x.b)) >= (f.r - f.l) / 2 - 1) continue; }
      if(u.n && u.n === v.n) continue;
      const w = Math.min(u.r.r, v.r.r) - Math.max(u.r.l, v.r.l), h = Math.min(u.r.b, v.r.b) - Math.max(u.r.t, v.r.t);
      if(w > 1.5 && h > 1.5) fehler.push('liegt übereinander: „' + u.txt + '" und „' + v.txt + '"');
    }
    if(kleinste < 8) fehler.push('Schrift unter 8 px: ' + kleinste);
    return {fehler:[...new Set(fehler)], kleinste};
  };
  const spieltag = await page.evaluate((pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const sheet = document.getElementById('sheet');
    sheet.querySelectorAll('.nf-card').forEach(c => { c.style.contentVisibility = 'visible'; });
    document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
    const karten = [...sheet.querySelectorAll('.nf-card.nf-s-spiel')];
    const fehler = [], formen = {};
    let kleinste = 99;
    karten.forEach(k => {
      const r = pruefen(k);
      r.fehler.forEach(f => fehler.push(k.dataset.sid + ': ' + f));
      kleinste = Math.min(kleinste, r.kleinste);
      k.querySelectorAll('.sz').forEach(z => { const c = [...z.classList].find(x => /^szk-/.test(x)); formen[c] = (formen[c] || 0) + 1; });
    });
    const fd = [...sheet.querySelectorAll('.nf-faden')];
    fd.forEach(f => { const k = f.closest('.nf-card').getBoundingClientRect(), r = f.getBoundingClientRect();
      if(r.left < k.left - .5 || r.right > k.right + .5) fehler.push('Faden ragt aus der Karte'); });
    return {karten:karten.length, runden:sheet.querySelectorAll('.nf-runde').length, fehler, formen, kleinste, faeden:fd.length};
  }, PRUEFEN.toString());
  // Keine Karte am Spieltag trägt einen Faden: was eine Partie beendet oder
  // fortsetzt, sagt ihre eigene Zeile [§C33].
  ok(spieltag.karten > 20 && spieltag.runden > 0 && Object.keys(spieltag.formen).length >= 16 && spieltag.faeden === 0
     && spieltag.fehler.length === 0,
     'im Feed liegt auf keiner Karte am Spieltag ein Text auf einem anderen oder einem Gesicht, keiner ragt hinaus oder ist abgeschnitten',
     spieltag.fehler.slice(0, 3).join(' | ') || spieltag.karten + ' Karten, ' + spieltag.runden + ' Runden, '
       + Object.keys(spieltag.formen).length + ' Formen, kleinste Schrift ' + spieltag.kleinste + ' px');
  // Ein Paar steht nebeneinander, nie übereinander: in Tacho, Münzwurf,
  // Tauziehen, Wippe und den Füßen deckte das zweite Gesicht die Buchstaben
  // des ersten zu. Gemessen werden die Kreise jeder Szene, auch über Eck.
  const paare = await page.evaluate(() => {
    const sheet = document.getElementById('sheet'), zu = [];
    let n = 0;
    sheet.querySelectorAll('.nf-card .sz').forEach(c => {
      const av = [...c.querySelectorAll('.sz-g .av, .sz-w .av')].map(x => x.getBoundingClientRect());
      for(let i = 0; i < av.length; i++) for(let j = 0; j < i; j++){
        n++;
        const a = av[i], b = av[j], d = Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2);
        if(d < (a.width + b.width) / 2 - .5) zu.push(c.closest('.nf-card').dataset.sid + ' ' + c.className);
      }
    });
    return {n, zu};
  });
  ok(paare.n > 200 && !paare.zu.length, 'kein Gesicht liegt auf dem anderen, in Kopf und Fuß',
     paare.zu.slice(0, 3).join(' | ') || paare.n + ' Paare');
  // Eine Szene reicht bis an die Kanten der Karte und trägt keinen eigenen
  // Kasten [§C33]; was darin steht, hält Abstand. Die Leiste unter „Fluch
  // gebrochen", die Medaille und die runde Zahl berührten den Rahmen der
  // Karte. Das Zeichen einer Auszeichnung bleibt kleiner als das Bild.
  const fuesse = await page.evaluate(() => {
    const sheet = document.getElementById('sheet'), fehler = [], arten = {};
    let medaille = 0;
    sheet.querySelectorAll('.nf-card .sz').forEach(f => {
      const k = f.closest('.nf-card'), kr = k.getBoundingClientRect(), r = f.getBoundingClientRect(), art = [...f.classList].find(c => /^szk-/.test(c));
      arten[art] = (arten[art] || 0) + 1;
      if(Math.abs(r.left - kr.left - k.clientLeft) > 1 || Math.abs(kr.right - k.clientLeft - r.right) > 1) fehler.push(k.dataset.sid + ' ' + art + ' reicht nicht bis an die Kanten');
      f.querySelectorAll('.sz-g .av, .sz-w .av, text').forEach(x => {
        const q0 = x.getBoundingClientRect(), g = x.tagName === 'text' ? parseFloat(getComputedStyle(x).fontSize) * r.width / 360 : 0;
        const q = g ? {left:q0.left, right:q0.right, width:q0.width, bottom:q0.bottom - g * .24, top:q0.bottom - g * .96} : q0;
        if(q.width && (q.left < r.left + 3 || q.right > r.right - 3 || q.top < r.top || q.bottom > r.bottom)) fehler.push(k.dataset.sid + ' ' + art + ': ' + (x.textContent.trim().slice(0, 12) || 'Gesicht') + ' am Rand');
      });
      const z = f.querySelector('.sz-z');
      if(z){ medaille++; const q = z.getBoundingClientRect(); if(q.width > r.width * .4 || q.height > r.height) fehler.push('Zeichen ' + q.width.toFixed(0) + ' × ' + q.height.toFixed(0) + ' px'); }
    });
    return {fehler, arten, medaille};
  });
  ok(Object.keys(fuesse.arten).length >= 16 && fuesse.medaille > 0 && !fuesse.fehler.length,
     'jede Szene reicht bis an die Kanten ihrer Karte, was darin steht, hält Abstand vom Rand, das Zeichen einer Auszeichnung bleibt im Bild',
     fuesse.fehler.slice(0, 3).join(' | ') || Object.keys(fuesse.arten).length + ' Szenen · ' + fuesse.medaille + ' Zeichen');
  // Die Grenzwerte: 45.495 Partien, eine Bilanz von 12.345:9.876, 98.765
  // Begegnungen, eine Elo von −12.345, eine Serie von 57 gegen einen
  // Bestwert von 120, eine Runde aus 23 Partien, Platz 118 bis 126 der
  // Tabelle — und Namen wie „Jean-Baptiste von Hohenstein". Die Spieler
  // bleiben echte Spieler, ihre Wappen hängen an ihrer Laufbahn; nur die
  // Namen werden für die Probe ersetzt und danach zurückgestellt. Gemessen
  // in der Breite einer Karte auf dem schmalsten Telefon und auf einem
  // gewöhnlichen.
  const grenz = await page.evaluate((pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    const html = K(`(function(){
      const LANG = ['Maximilian-Alexander', 'Bartholomäus', 'Jean-Baptiste von Hohenstein', 'Konstantinopel',
        'Anneliese-Charlotte', 'Wolfgang Amadeus', 'Christophorus', 'Friederike-Sophie', 'Leopoldine', 'Ottokar', 'Kunigunde', 'Ferdinand'];
      const alt = players.map(p => [p, p.name]);
      players.forEach((p, i) => { p.name = LANG[i % LANG.length]; });
      try {
        const alle = players.map(p => p.id);
        const [a, b, c, e] = alle;
        const [k1, k2, k3, k4] = [alle[5], alle[9], alle[10], alle[11]];
        const d0 = Date.now();
        const zellen = Array.from({length:8}, (_, i) => i % 3 ? 'w' : 'l'); zellen[7] = 'W';
        const spiele = Array.from({length:30}, (_, i) => ({a:i % 2 === 0, diff:(i * 7) % 10 + 1, jetzt:i === 29}));
        const ms = matches.slice(-23);
        const mA = matches.filter(x => x.winner === 'A').pop(), mB = matches.filter(x => x.winner === 'B').pop();
        // Jeder Kopf und jeder Fuß auf dem Weg, auf dem ihn die Karte zeichnet,
        // ein Fuß in jeder seiner Zeichnungen; darunter die Namenszeile mit
        // vierstelliger Elo.
        const kopf = (key, d) => { const m = d.aw === false ? mB : mA;
          leer.push(...(_skBild(key, d) ? [] : ['Kopf ' + key]));
          return _spScoreBild({key, data:Object.assign({}, d, {delta:Object.fromEntries([m.a1, m.a2, m.b1, m.b2].map((id, i) => [id, i % 2 ? -12345 : 9999]))})}, m); };
        const leer = [], fuss = (key, d) => { const h = _spOccasionBild({key, data:d}); if(!h) leer.push('Fuß ' + key); return h + fussArten(key, d); };
        const fussArten = (key, d) => Object.keys(SP_FUSS_ART).filter(x => SP_FUSS_ART[x].key === key)
          .map(art => _spOccasionBild({key, data:Object.assign({}, d, {art})})).join('');
        const teile = [
          kopf('deutlich', {A:[a, b], B:[c, e], sa:10, sb:2, aw:true}),
          kopf('zeile', {A:[a, b], B:[c, e], sa:9, sb:10, aw:false}),
          kopf('feld', {slots:[{id:k1, r:'Abwehr', w:true, d:1234}, {id:k2, r:'Sturm', w:false, d:-1234}, {id:k3, r:'Sturm', w:true, d:999}, {id:k4, r:'Abwehr', w:false, d:-9999}], sa:10, sb:9, aw:true, c:.5}),
          kopf('feld', {slots:[{id:a, r:'Abwehr', w:true, d:1234}, {id:b, r:'Sturm', w:false, d:-1234}, {id:c, r:'Sturm', w:true, d:999}, {id:e, r:'Abwehr', w:false, d:-99999}], sa:10, sb:9, aw:true, c:.03}),
          kopf('tafel', {A:[a, b], B:[c, e], sa:10, sb:9, aw:true, c:.5}) + fuss('nerven', {zeilen:[{id:a, w:12345, l:9876, zellen}, {id:b, w:999, l:1000, zellen}]}),
          fuss('verteilung', {n:[0, 9000, 8500, 8000, 7000, 6000, 4000, 2000, 900, 90, 9], diff:8, gesamt:45495, so:999, zuletzt:d0}),
          kopf('aussenseiter', {fav:[a, b], dog:[c, e], eloFav:12345, eloDog:-9876, pct:1, sa:10, sb:9, aw:true}),
          fuss('spitze', {von:1, bis:9, spitze:true, zeilen:[{id:k2, p:2, q:1, k:'g'}, {id:k3, p:1, q:2, k:'r'}, {id:alle[8], p:3, q:3, k:'m'}, {id:k4, p:9, q:9, k:'m'}]}),
          fuss('spitze', {von:118, bis:126, spitze:false, zeilen:[{id:a, p:118, q:126, k:'r'}, {id:b, p:126, q:118, k:'g'}, {id:c, p:121, q:121, k:'m'}, {id:e, p:122, q:123, k:'m'}]}),
          fuss('serie', {pid:a, laenge:57, eig:120, liga:340, ligaWer:b}),
          fuss('serie', {pid:a, laenge:15, eig:15, liga:16, ligaWer:b}),
          fuss('riss', {opfer:a, laenge:240, brecher:[c, e], eig:999}) + fuss('riss', {opfer:b, laenge:19, brecher:[a, c], eig:19}),
          fuss('premiere', {A:a, B:b, versuch:1}) + fuss('premiere', {A:c, B:e, versuch:12345}) + fuss('premiere', {A:a, B:c, versuch:14}),
          fuss('rolle', {pid:a, r:'atk', anteil:.0012, dort:12, alle:9876, w:12345}) + fuss('rolle', {pid:b, r:'def', anteil:.249, dort:2490, alle:9999, w:1}),
          fuss('teamserie', {A:a, B:c, laenge:44, w:12345, l:9876}),
          fuss('wende', {pid:a, n:999, d:12345, werte:Array.from({length:12}, (_, i) => ({v:i < 11 ? -i * 900 : 4000, w:i === 11, jetzt:i === 11}))}),
          fuss('duell', {A:a, B:b, gesamt:98765, aw:45678, spiele}),
          fuss('medaille', {name:'Unüberwindliche Betonmauer der Liga', ic:'shield', klasse:'legendary', wer:a, rang:1234, ids:alle, traeger:alle.slice(0, 7)})
            + fuss('medaille', {name:'Mauer', ic:'shield', klasse:'rare', wer:a, rang:2, ids:Array.from({length:40}, (_, i) => alle[i % alle.length]), traeger:[]}),
          // Vier, die sie in einer Partie holten, und runde Zahlen mit
          // sechs Stellen: der Name bricht um, die Zahl rückt darunter.
          fuss('medaille', {name:'Unüberwindliche Betonmauer der Liga', ic:'shield', klasse:'rare', wer:a, rang:12345, ids:alle, traeger:alle.slice(0, 4),
            alle:[{pid:a, rang:12345, naechste:12350}, {pid:b, rang:1}, {pid:c, rang:999}, {pid:e, rang:2}]}),
          fuss('marken', {liste:[{pid:a, wert:12345, label:'Sieg'}, {pid:b, wert:99999, label:'Elo'}, {pid:c, wert:100000, label:'Partie'}, {pid:e, wert:5000, label:'Tor'}]}),
          // Die Füße der sieben Fakten mit Grenzwerten [§C33].
          fuss('kippt', {w:a, l:b, s:12345, n:24689, ab:24628, verlauf:Array.from({length:61}, (_, i) => (i % 7) - 3)}),
          fuss('woche', {pid:a, liste:[a, b, c, e, alle[4]].map((id, i) => ({id, s:999 - i, n:1200, q:83 - i * 9}))}),
          fuss('plus', {pid:a, ref:0, verlauf:[0, -1234, -2345, -999, 12345]}) + fuss('hoehe', {pid:b, ref:75, verlauf:[0, 20, 60, 999]}),
          fuss('monatsbest', {pid:a, sid:'2026-09', verlauf:Array.from({length:80}, (_, i) => -1200 + i * 37)}),
          fuss('halb', {pid:a, sid:'2026-09', verlauf:Array.from({length:120}, (_, i) => 40 + (i % 20))}),
          fuss('partner', {pid:a, mit:b, allg:43, liste:[b, c, e, alle[4], alle[5]].map((id, i) => ({id, s:900 - i, n:12345, q:73 - i * 7}))}),
          // Die Formen der gewöhnlichen Partie [§C33], jede mit ihren Grenzwerten.
          kopf('mosaik', {W:[a, b], L:[c, e], hoch:10, tief:8, diff:2, n:[0, 9000, 45495, 8000, 7000, 6000, 4000, 2000, 900, 90, 9], mal:45495}),
          kopf('tacho', {W:[a, b], L:[c, e], hoch:10, tief:9, pct:99, klar:false}),
          kopf('streu', {W:[a, b], L:[c, e], hoch:10, tief:9, c:.99, diff:1, knapp:true, so:45495, gesamt:45495,
            bins:[{c:.5, d:3, n:9999}, {c:.97, d:10, n:1}, {c:.02, d:0, n:5}], erw:[[.05, 9], [.95, 1]]}),
          kopf('transfer', {W:[a, b], L:[c, e], hoch:10, tief:0, delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}, gewinn:13344}),
          fuss('chemie', {A:a, B:b, L:[c, e], hoch:10, tief:9, s:12345, p:45495, folge:Array.from({length:30}, (_, i) => i % 4 > 0)}),
          fuss('gegner', {w:a, l:c, W:[a, b], L:[c, e], s:12345, n:45495, fluch:999, hoch:10, tief:9, folge:Array.from({length:24}, (_, i) => i > 22)}),
          fuss('revanche', {W:[a, b], L:[c, e], hoch:10, tief:9, vHoch:10, vTief:9, seit:{n:999, e:'Wochen'}}),
          fuss('gipfel', {hoch:10, tief:9, zeilen:[{id:a, pre:1, post:126, w:true}, {id:b, pre:2, post:1, w:true}, {id:c, pre:118, post:2, w:false}, {id:e, pre:null, post:null, w:false}]}),
          fuss('rueckkehr', {id:a, mit:b, tage:12345, L:[c, e], hoch:10, tief:9}),
          kopf('gefaelle', {W:[a, b], L:[c, e], hoch:10, tief:9, elo:{[a]:12345, [b]:-12345, [c]:999, [e]:-999}}),
          fuss('tagesring', {id:a, mit:b, L:[c, e], hoch:10, tief:9, folge:Array.from({length:24}, (_, i) => i % 5 > 0)}),
          fuss('zaehlwerk', {wer:a, wert:45000, sieg:true, W:[a, b], L:[c, e], hoch:10, tief:9})
            + fuss('zaehlwerk', {wer:null, wert:45400, sieg:false, W:[a, b], L:[c, e], hoch:10, tief:0}),
          // Die Formen neuer Karten, jede mit ihren Grenzwerten.
          kopf('tauziehen', {A:[a, b], B:[c, e], aw:true, W:[a, b], L:[c, e], hoch:10, tief:5,
            delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}})
            + kopf('tauziehen', {A:[a, b], B:[c, e], aw:false, W:[c, e], L:[a, b], hoch:10, tief:8, delta:{[a]:-1, [b]:-1, [c]:1, [e]:1}}),
          kopf('muenze', {W:[a, b], L:[c, e], hoch:10, tief:9, pct:53}),
          kopf('weste', {W:[a, b], L:[c, e], hoch:10, tief:0, n:45495, zuletzt:d0}),
          fuss('uhr', {n:99, W:[a, b], L:[c, e], hoch:10, tief:9, zeiten:Array.from({length:99}, (_, i) => 300 + i * 9)}),
          fuss('ueberholt', {w:a, l:c, wPre:118, wPost:1, lPre:2, lPost:126, W:[a, b], L:[c, e], hoch:10, tief:9}),
          fuss('duoserie', {W:[a, b], L:[c, e], k:999, n:45495, s:12345, hoch:10, tief:9, folge:Array.from({length:16}, (_, i) => i > 2)}),
          fuss('hoch', {pid:a, kurve:Array.from({length:40}, (_, i) => 900 + (i * 37) % 300).concat([12345]), elo:12345, alt:1199, seit:999}),
          // Die Köpfe des Katalogs, jeder mit Grenzwerten.
          kopf('balken', {W:[a, b], L:[c, e], hoch:10, tief:9, pct:99, delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}}),
          kopf('pucks', {W:[a, b], L:[c, e], hoch:10, tief:9, delta:{}}) + kopf('pucks', {W:[a, b], L:[c, e], hoch:12, tief:11, delta:{}}),
          kopf('strom', {W:[a, b], L:[c, e], hoch:10, tief:0, delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}}),
          kopf('herz', {W:[a, b], L:[c, e], hoch:10, tief:9, pct:1, nr:999, delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}}),
          kopf('zunull', {W:[a, b], L:[c, e], hoch:10, tief:0, nr:999, monat:'September', delta:{[a]:12345, [b]:999, [c]:-12345, [e]:-999}})
        ].map(h => '<div class="nf-card nf-s-spiel">' + h + '</div>');
        const runde = {id:'probe', when:new Date(d0).toISOString(), cat:'highlight',
          title:'Jean-Baptiste von Hohenstein gewinnt die Runde mit 12 von 23 Partien',
          desc:'23 Partien zwischen 10:00 und 13:40 Uhr, jede Paarung mindestens einmal.',
          dataRef:{type:'runde', matchIds:ms.map(m => m.id),
            spieler:[{id:a, w:12, l:11, e:12345}, {id:b, w:11, l:12, e:-9999}, {id:c, w:10, l:13, e:0}, {id:e, w:9, l:14, e:-12345}]}};
        teile.push(_newsRundeHtml(runde, false, ''));
        teile.push('<div class="nf-card">' + _newsRundeBlatt(runde) + '</div>');
        return teile.join('') + (leer.length ? '<div class="nf-card">leer: ' + leer.join(', ') + '…</div>' : '');
      } finally { alt.forEach(([p, n]) => { p.name = n; }); }
    })()`);
    const out = {};
    [288, 360].forEach(breite => {
      const host = document.createElement('div');
      host.style.cssText = 'position:absolute;left:0;top:0;width:' + breite + 'px';
      host.innerHTML = html;
      document.body.appendChild(host);
      document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
      const fehler = [];
      let kleinste = 99;
      host.querySelectorAll(':scope > .nf-card').forEach((k, i) => {
        const r = pruefen(k);
        r.fehler.forEach(f => fehler.push('Teil ' + i + ': ' + f));
        kleinste = Math.min(kleinste, r.kleinste);
      });
      // Der Stand jedes Kopfs ist die größte Schrift der Karte.
      const feldScores = [...host.querySelectorAll('.sp-kopf')]
        .map(k => Math.max(...[...k.querySelectorAll('.sz-n')].map(el => parseFloat(getComputedStyle(el).fontSize) * (breite - 2) / 360)));
      out[breite] = {n:host.children.length, fehler:[...new Set(fehler)], kleinste,
        feldScores, scoreMin:Math.min(...feldScores)};
      host.remove();
    });
    return out;
  }, PRUEFEN.toString());
  ok(grenz[288].n >= 30 && grenz[288].fehler.length === 0 && grenz[360].fehler.length === 0
     && [288,360].every(b => grenz[b].feldScores.length >= 20 && grenz[b].scoreMin >= 24),
     'und mit Grenzwerten und langen Namen auch nicht, mit grossem Stand in jedem Kopf auf schmalen und gewöhnlichen Telefonen',
     grenz[288].fehler.concat(grenz[360].fehler).slice(0, 3).join(' | ')
       || grenz[288].n + ' Teile, kleinste Schrift ' + Math.min(grenz[288].kleinste, grenz[360].kleinste) + ' px');
  // Den Faden trägt nur das Blatt einer Tafel-Karte: zwei gestellte Karten
  // zum selben Rekord, die zweite holt ihn zurück [§C33]. Im Feed stand er
  // als Zeile „Setzt fort · 23.11. …" unter der Karte, nahm Platz und lenkte
  // von der Nachricht ab.
  const fadenAuf = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`(function(){ const [A, B] = players.map(p => p.id), jetzt = Date.now();
      const mk = (id, ms, halter, vorher) => ({id, cat:'tafel', ic:'trophy', prio:80, title:id === 'tf_alt' ? 'Rekord geholt' : 'Rekord zurückgeholt',
        desc:'Ein Rekord wechselt.', when:new Date(ms), dataRef:{type:'rekord_geholt', rekordId:'peak', halter, vorher, playerIds:halter}});
      _cache._stories = [mk('tf_neu', jetzt - 864e5, [A], [B]), mk('tf_alt', jetzt - 3 * 864e5, [B], [A])]
        .concat(_cache._stories || []).sort((a, b) => new Date(b.when) - new Date(a.when));
      _cache._consolFrom = null; _cache._frischVon = null; openNewsFeed(); _newsFeedRest(); })()`);
    const sheet = document.getElementById('sheet');
    const imFeed = sheet.querySelectorAll('.nf-faden').length;
    const neu = sheet.querySelector('.nf-card[data-sid="tf_neu"]');
    if(!neu) return {ok:false, imFeed};
    K("openNewsDetail('tf_neu')");
    const nd = document.getElementById('nd');
    const f = nd.querySelector('.nd-faeden .nf-faden');
    if(!f) return {ok:false, imFeed};
    const soll = (sheet.querySelector('.nf-card[data-sid="' + CSS.escape(f.dataset.ziel) + '"] .nf-h') || {}).textContent || '(nicht im Feed)';
    f.click();
    const titel = (nd.querySelector('.nd-title') || {}).textContent || '';
    const weiter = [...nd.querySelectorAll('.nd-faeden .nf-faden')].map(x => x.textContent);
    try { window.__k.eval('closeNewsDetail()'); } catch(e){}
    return {ok: true, imFeed, soll, titel, weiter: weiter.some(x => /Geht weiter/.test(x))};
  });
  ok(fadenAuf.ok && fadenAuf.imFeed === 0 && fadenAuf.titel === fadenAuf.soll && fadenAuf.weiter,
     'im Feed steht kein Faden; das Blatt der Tafel-Karte öffnet die frühere, und deren Blatt zeigt, wo es weitergeht',
     JSON.stringify(fadenAuf));

  console.log('\n═══ BREAKING STEHT AN SEINEM ANLASS ═══');
  // Die ganze Karte war rot gerahmt und breiter als jede andere, auch wo nur
  // eine von vier Meldungen Breaking war [§C33]. Betont ist genau eine
  // Stelle: der Block der Schlagzeile, wenn sie der Anlass ist, sonst seine
  // eine Zeile. Die Karte selbst steht wie jede andere.
  const brk = await page.evaluate(() => {
    const E = window.__k ? (c => window.__k.eval(c)) : window.__perfEval;
    const basis = E('_buildStories()')[0], pid = E('players[0].id');
    const platz = document.createElement('div'); platz.className = 'nf-feed'; platz.style.width = '360px';
    document.getElementById('main').appendChild(platz);
    const mess = (typ, extra, titel) => {
      const s = Object.assign({}, basis, {id:'brk-' + typ, title:titel || basis.title, dataRef:Object.assign({}, basis.dataRef || {}, {type:typ, teile:null}, extra || {})});
      platz.innerHTML = '<div class="nf-card nf-s-spiel"></div>' + E('_newsCardHtmlM2')(s, false, false);
      const [vgl, k] = platz.children, cs = (el, p) => el ? getComputedStyle(el, p) : {}, m = [...k.querySelectorAll('.nf-brk-m')], ort = m[0] && m[0].closest('.brk'), c = cs(k);
      return {marken:m.length, blatt:(String(E('_newsDetailMitte')(s) || '').match(/class="nf-brk-m"/g) || []).length, ort:ort ? (ort.matches('.nf-gr') ? 'kopf' : 'zeile') : '', text:ort ? ort.textContent.replace(/\s+/g, ' ').trim() : '', stellen:k.querySelectorAll('.brk').length,
        breit:Math.abs(k.getBoundingClientRect().width - vgl.getBoundingClientRect().width) < .5, rahmen:c.borderTopWidth + ' ' + c.outlineStyle, schein:/(^|\) )-?\d+px -?\d+px [1-9]\d*px/.test(c.boxShadow) && !/inset/.test(c.boxShadow),
        grund:cs(ort).backgroundImage || '', licht:cs(ort, '::after').animationName || '', farbe:cs(m[0]).backgroundColor || '', rubrik:(k.querySelector('.nf-rub') || {}).textContent || ''};
    };
    const teil = (titel, extra) => Object.assign({titel, typ:'win_streak', ic:'flame', id:'t' + titel, pids:[pid]}, extra || {});
    const legende = {typ:'badge_unlocked', ic:'crown', brk:true};
    const o = {kopf:mess('badge_unlocked', {rarity:'legendary', matchId:null}), serie:mess('streak_record', {matchId:null}),
      zeichen:mess('insignium_tag', {zuege:[{art:'auf', wieder:false, pid, vor:{stufe:3, grad:3}, nach:{stufe:4, grad:0}}], matchId:null}),
      zeile:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Der Hauptanlass'), teil('Die Legende', legende), teil('Noch etwas')]}, 'Der Hauptanlass'),
      haupt:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Die Legende', legende), teil('Der andere Anlass')]}, 'Die Legende'),
      zwei:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Die Legende', legende), teil('Die zweite', legende), teil('Noch etwas')]}, 'Die Legende'),
      zweiZeilen:mess('sammel', {quelle:'tafel', breaking:true, matchId:null, teile:[teil('Der Hauptanlass'), teil('Die Legende', legende), teil('Die zweite', legende)]}, 'Der Hauptanlass'),
      ohne:mess('win_streak', {matchId:null})};
    platz.remove(); return o;
  });
  const brkAlle = ['kopf', 'serie', 'zeichen', 'zeile', 'haupt'].map(k => brk[k]);
  ok(brkAlle.every(x => x.marken === 1 && x.stellen === 1) && brk.ohne.marken === 0 && brk.ohne.stellen === 0,
     'jede Breaking-Karte trägt die Marke genau einmal, eine andere keine', JSON.stringify(brkAlle.map(x => [x.marken, x.stellen])));
  // Zwei Anlässe einer Partie, die beide Breaking sind, trugen die Marke
  // zweimal untereinander: an der Schlagzeile und an der Zeile darunter.
  ok([brk.zwei, brk.zweiZeilen].every(x => x.marken === 1 && x.stellen === 1) && brk.zwei.ort === 'kopf' && brk.zwei.blatt === 0
     && brk.zweiZeilen.ort === 'zeile' && /Die Legende/.test(brk.zweiZeilen.text) && brk.zweiZeilen.blatt === 1,
     'sind zwei Anlässe einer Karte Breaking, steht die Marke trotzdem einmal, auf der Karte und im Blatt', JSON.stringify([brk.zwei, brk.zweiZeilen].map(x => [x.marken, x.ort, x.blatt])));
  ok(brk.kopf.ort === 'kopf' && brk.haupt.ort === 'kopf' && brk.zeile.ort === 'zeile' && /Die Legende/.test(brk.zeile.text) && !/Hauptanlass|Noch etwas/.test(brk.zeile.text),
     'sie steht an der Schlagzeile, wenn die der Anlass ist, sonst an seiner Zeile und nur dort', JSON.stringify([brk.haupt.ort, brk.zeile.text]));
  ok(brkAlle.every(x => x.breit && /^0px/.test(x.rahmen) && !x.schein && !/BREAKING/i.test(x.rubrik)),
     'die Karte selbst steht so breit wie jede andere, ohne Rahmen und Schein, und ihr Kopf nennt ihre Sorte', JSON.stringify(brkAlle.map(x => [x.breit, x.rahmen, x.schein, x.rubrik])));
  ok(brkAlle.every(x => x.licht === 'nfSweep') && /247, 207, 74/.test(brk.kopf.grund) && /255, 138, 76/.test(brk.serie.grund) && /167, 139, 250/.test(brk.zeichen.grund) && !/240, 86, 106/.test(brk.zeichen.grund),
     'die Stelle trägt die Farbe ihrer Sache und ein Licht: Gold, Orange, am Insignium Violett', JSON.stringify(brkAlle.map(x => x.grund.slice(0, 60))));
  ok(brk.kopf.farbe === 'rgb(214, 58, 82)' && brk.zeichen.farbe === 'rgb(124, 92, 230)',
     'die Marke ist rot, am Insignium violett: Rot hieße dort Rückfall [§C25]', brk.kopf.farbe + ' / ' + brk.zeichen.farbe);

  // Der Tag des Feeds läuft klein oben links in der Leiste mit: erst wenn
  // ein Tageskopf unter ihr verschwindet, dann immer der letzte davon, auch
  // nach einem Sprung über zwei Köpfe hinweg (zurück aus einer Story an die
  // alte Stelle) — dort meldete ein Beobachter des Fensters nichts, und oben
  // stand der Tag davor. Links, ohne Griff und Kreuz zu berühren.
  const feedTag = await page.evaluate(async () => {
    const E = window.__k ? (c => window.__k.eval(c)) : window.__perfEval;
    // Der Bestand wird danach zurückgelegt: spätere Prüfungen lesen ihn.
    E("window.__feedTagAlt = {s:_cache._stories, c:_cache._consolFrom}; closeSheet(true); _cache._stories = _buildStories(); _cache._consolFrom = null; openNewsFeed(); _newsFeedRest(true); 0");
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const sh = document.getElementById('sheet');
    await warte(400);
    const koepfe = [...sh.querySelectorAll('.nf-tag')];
    if(koepfe.length < 3) return {zuWenig:koepfe.length};
    const y = k => k.getBoundingClientRect().top - sh.getBoundingClientRect().top + sh.scrollTop;
    const lies = () => { const l = sh.querySelector('.sheet-leiste'), t = l && l.querySelector('.sheet-tag');
      return (l && l.classList.contains('tag-an') ? '' : 'aus:') + (t ? t.textContent.replace(/\s+/g, ' ').trim() : ''); };
    const kopf = k => (k.querySelector('.nf-tag-wt').textContent + ' ' + k.querySelector('.nf-tag-dt').textContent).replace(/\s+/g, ' ').trim();
    // Mitten in einen Tag, nicht eine feste Strecke unter seinen Kopf: ein
    // Tag mit einer kurzen Karte ist nach 200 px schon vorbei.
    const mitte = i => (y(koepfe[i]) + (koepfe[i + 1] ? y(koepfe[i + 1]) : y(koepfe[i]) + 400)) / 2;
    const o = {soll:koepfe.slice(0, 3).map(kopf)};
    sh.scrollTop = 0; await warte(300); o.oben = lies();
    sh.scrollTop = mitte(0); await warte(300); o.eins = lies();
    sh.scrollTop = mitte(2); await warte(300); o.sprung = lies();
    const t = sh.querySelector('.sheet-tag').getBoundingClientRect(), g = sh.querySelector('.sheet-grab').getBoundingClientRect(),
      zu = sh.querySelector('.sheet-zu').getBoundingClientRect(), s = sh.getBoundingClientRect();
    o.lage = {links:Math.round(t.left - s.left), frei:t.right <= g.left + 1 && t.right < zu.left, oben:Math.round(t.top - s.top)};
    sh.scrollTop = mitte(0); await warte(300); o.zurueck = lies();
    E('closeSheet(true); _cache._stories = window.__feedTagAlt.s; _cache._consolFrom = window.__feedTagAlt.c; 0');
    return o;
  });
  ok(!feedTag.zuWenig && /^aus:/.test(feedTag.oben) && feedTag.eins === feedTag.soll[0] && feedTag.sprung === feedTag.soll[2]
     && feedTag.zurueck === feedTag.soll[0] && feedTag.lage.links < 30 && feedTag.lage.frei && feedTag.lage.oben < 40,
     'im Feed läuft der Tag klein oben links in der Leiste mit, auch nach einem Sprung über zwei Tage, und berührt weder Griff noch Kreuz',
     JSON.stringify(feedTag));

  // Was am Ende eines Zeitraums hervorsticht, trägt die Zeile selbst: ein
  // Licht läuft über sie, die Kante in Gold (legendär) oder Violett (erste
  // volle Stufe) [§C25]; die übrigen Zeilen stehen still und die Ehrung
  // trägt keinen Balken. Gemessen auf der Karte und im Blatt.
  const hochZeile = await page.evaluate(() => {
    const E = window.__k.eval.bind(window.__k);
    const basis = E('_buildStories()')[0];
    const pid = (basis.dataRef && (basis.dataRef.pid || basis.dataRef.playerId)) || E('players[0].id');
    const zeile = (art, fall, extra) => Object.assign({art, id:'x_' + art + fall, name:'N', ic:'award', kammer:'', fall,
      wer:[pid], namen:'', text:'Zeile ' + art + ' ' + fall}, extra || {});
    const s = {id:'tagesehrung_hoch', cat:'badge', ic:'medal', when:new Date(), title:'Ehrung', desc:'',
      dataRef:{type:'ehrung', periode:'tag', tag:'2026-08-20', breaking:false, spieler:[{pid, summe:5, posten:[{id:'potd', name:'P', ic:'award', klasse:'common', mal:1, bis:1, p:5}]}],
        tagesschluss:[zeile('auszeichnung', 'legendaer', {hoch:true, bis:1}), zeile('insignium', 'auf', {nach:{stufe:2, grad:0}}), zeile('insignium', 'grad', {nach:{stufe:2, grad:1}})]}};
    const platz = document.createElement('div');
    platz.className = 'nf-liste';
    document.getElementById('main').appendChild(platz);
    platz.innerHTML = E('_newsCardHtmlM2')(s, false, false);
    const karte = platz.querySelector('.nf-card');
    const z = [...platz.querySelectorAll('.eh-ts .nf-sam-z')].map(el => ({k:el.className,
      licht:getComputedStyle(el, '::after').animationName, balken:parseFloat(getComputedStyle(el).borderLeftWidth), ton:getComputedStyle(el).backgroundImage}));
    platz.innerHTML = '<div class="nd">' + (E('_ndEhrungBlatt')(s) || {}).mitte + '</div>';
    const b = [...platz.querySelectorAll('.eh-ts-b .nw-tz')].map(el => ({k:el.className,
      licht:getComputedStyle(el, '::after').animationName, ton:getComputedStyle(el.querySelector('.nw-ic')).color}));
    platz.remove();
    return {brk:!!(karte && karte.querySelector('.nf-brk-m')), z, b};
  });
  {
    const [g, v, r] = hochZeile.z, [bg, bv, br] = hochZeile.b;
    ok(!hochZeile.brk && hochZeile.z.length === 3 && /hoch/.test(g.k) && g.licht === 'nfSweep' && /247, 207, 74/.test(g.ton)
       && /hoch/.test(v.k) && v.licht === 'nfSweep' && /164, 138, 196/.test(v.ton) && !/hoch/.test(r.k) && r.licht === 'none',
       'auf der Ehrung trägt die legendäre Zeile Gold und Licht, die erste volle Stufe Violett und Licht, ein Grad nichts, und die Karte keinen Balken',
       JSON.stringify(hochZeile.z));
    ok(hochZeile.b.length === 3 && bg.licht === 'nfSweep' && /247, 207, 74/.test(bg.ton) && bv.licht === 'nfSweep' && /164, 138, 196/.test(bv.ton)
       && br.licht === 'none', 'im Blatt der Ehrung dieselben Zeilen hervorgehoben', JSON.stringify(hochZeile.b));
  }

  // Was im Feed endlos läuft, rechnet die Grafikkarte: nur `transform` und
  // `opacity`. Ein wechselnder `box-shadow` oder eine wandernde
  // `background-position` verlangten jedes Bild einen Takt des
  // Hauptthreads über den ganzen Feed — gemessen rund 490 ms je Sekunde bei
  // vierfach gedrosselter CPU, solange der Feed offen stand, statt 3.
  const endlos = await page.evaluate(() => {
    const falsch = [];
    for(const a of document.getAnimations()){
      const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
      if(t.iterations !== Infinity || !a.effect.target || !a.effect.target.closest('#sheet')) continue;
      const props = new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k))
        .filter(k => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)));
      const fremd = [...props].filter(k => k !== 'transform' && k !== 'opacity');
      if(fremd.length) falsch.push((a.animationName || '?') + ':' + fremd.join('+'));
    }
    return [...new Set(falsch)];
  });
  ok(!endlos.length, 'was im Feed endlos läuft, bewegt nur transform und opacity', endlos.join(', '));

  // Eine Karte im Feed bewegt sich nur im Bild [§C43]. Erzwang das Öffnen
  // das Layout — direkt nach einem anderen Blatt —, legte Chromium die
  // Bewegungen auch der Karten weit unter dem Bildrand an, bevor
  // `content-visibility` sie übersprang; danach erreichte sie kein `.steht`
  // mehr, und ein einziger Glanz 3000 px tiefer rechnete jedes Bild im
  // Hauptthread — gemessen 130 statt 7 ms je Sekunde. Geprüft wird genau
  // dieser Augenblick: im selben Takt wie das Öffnen, Layout erzwungen, noch
  // vor jeder Antwort eines Beobachters.
  const fern = await page.evaluate(async () => {
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const karten = () => [...document.querySelectorAll('#sheet .nf-liste .nf-card')];
    const endlos = c => c.getAnimations({subtree:true}).filter(a => a.effect.getComputedTiming().iterations === Infinity);
    window.__k.eval('closeSheet(true); _cache._consolFrom = null; openNewsFeed(); _newsFeedRest(true)');
    const hoch = innerHeight, laufend = [];
    let unten = 0;
    karten().forEach(c => {
      const r = c.getBoundingClientRect();
      if(r.top < hoch + 80) return;
      unten += endlos(c).length;
      endlos(c).forEach(a => { if(a.playState === 'running') laufend.push(a.animationName + ' ' + Math.round(r.top) + ' px'); });
    });
    await warte(1200);
    // Welche Karte zuoberst steht, ist gleich: geprüft wird, dass sie im
    // Bild läuft.
    const sicht = () => karten().filter(c => { const r = c.getBoundingClientRect(); return r.bottom > -80 && r.top < hoch + 80; });
    if(!sicht().length && karten()[0]){ karten()[0].scrollIntoView({block:'center'}); await warte(1200); }
    const imBild = sicht().map(c => c.classList.contains('im-bild'));
    window.__k.eval('closeSheet(true)');
    return {laufend, unten, imBild};
  });
  ok(fern.unten > 0 && !fern.laufend.length && fern.imBild.length > 0 && fern.imBild.every(Boolean),
     'im Feed läuft endlos nur, was im Bild steht, auch wenn das Öffnen das Layout erzwingt',
     fern.laufend.length ? fern.laufend.slice(0, 4).join(', ') : fern.unten + ' Bewegungen unter dem Bildrand, ' + fern.imBild.length + ' Karten im Bild');

  console.log('\n═══ JEDES BLATT ZEIGT SEINE STORY ═══');
  const inhalt = await page.evaluate(() => {
    const roh = window.__k.eval('_buildStories()');
    const mitte = window.__k.eval('_newsDetailMitte');
    const body = window.__k.eval('_newsDetailBody');
    const box = document.createElement('div');
    document.body.appendChild(box);
    const seen = {};
    let typen = 0, leer = 0, leerName = '';
    let insBlaetter = 0, mitZeichen = 0, mitLeiter = 0;
    let kopfDoppelt = 0;
    roh.forEach(s => {
      const d = s.dataRef || {};
      const k = (d.type || '?') + (d.sub ? ':' + d.sub : '');
      if(seen[k]) return; seen[k] = 1;
      typen++;
      let m = ''; try { m = mitte(s) || ''; } catch(e){ m = ''; }
      // Die Karte „X traegt den Schildring" oeffnete ein Blatt mit NULL
      // Zeichen Inhalt: ausgerechnet die Story, die von der Stufe handelt,
      // zeigte sie nicht.
      if(!m.trim()){ leer++; leerName = leerName || k; }
      const brauchtZeichen = d.type === 'insignium_stufe' || d.type === 'insignium_tag' || (d.type === 'ambient' && d.prestige);
      if(brauchtZeichen){
        insBlaetter++;
        // Die Stufe steht seit ihrem eigenen Blatt groß auf der Bühne, also
        // im Kopf; die Prestige-Karte trägt sie weiter als Block in der Mitte.
        let ganz = ''; try { ganz = body(s) || ''; } catch(e){}
        box.innerHTML = ganz;
        if(box.querySelector('.nd-ins svg, .nd-is-z svg')) mitZeichen++;
        if(box.querySelector('.nf-leiter')) mitLeiter++;
        // Und der Kopf nennt Stufe und Prestige dann nicht noch einmal als Text.
        let h = ''; try { h = body(s) || ''; } catch(e){}
        box.innerHTML = h;
        const un = box.querySelector('.nd-held-un');
        if(un && /Prestige/.test(un.textContent)) kopfDoppelt++;
      }
    });
    box.remove();
    return {typen, leer, leerName, insBlaetter, mitZeichen, mitLeiter, kopfDoppelt};
  });
  ok(inhalt.leer === 0, 'kein Blatt bleibt ohne Inhalt',
     inhalt.leer + ' von ' + inhalt.typen + ' (' + inhalt.leerName + ')');
  ok(inhalt.insBlaetter === 0 || inhalt.mitZeichen === inhalt.insBlaetter,
     'jedes Insignium-Blatt traegt sein Zeichen',
     inhalt.mitZeichen + ' von ' + inhalt.insBlaetter);
  ok(inhalt.insBlaetter === 0 || inhalt.mitLeiter === inhalt.insBlaetter,
     'und die Leiter dazu', inhalt.mitLeiter + ' von ' + inhalt.insBlaetter);
  ok(inhalt.kopfDoppelt === 0, 'der Kopf nennt das Prestige nicht ein zweites Mal',
     inhalt.kopfDoppelt + ' doppelt');

  console.log('\n═══ NICHTS SAGT ZWEIMAL DASSELBE ═══');
  const doppelt = await page.evaluate(() => {
    const roh = window.__k.eval('_buildStories()');
    const body = window.__k.eval('_newsDetailBody');
    const box = document.createElement('div');
    document.body.appendChild(box);
    const norm = t => String(t || '').replace(/[„""»«.,;:!?()]/g, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
    const seen = {};
    let typen = 0, treffer = 0, bsp = '';
    roh.forEach(s => {
      const d = s.dataRef || {};
      const k = (d.type || '?') + (d.sub ? ':' + d.sub : '');
      if(seen[k]) return; seen[k] = 1;
      typen++;
      let h = ''; try { h = body(s) || ''; } catch(e){ return; }
      box.innerHTML = h;
      // Der KOPF darf den Spieler und die Partie nennen — das ist seine
      // Aufgabe. Gemessen wird, was darunter steht.
      box.querySelectorAll('.nd-held, .nd-erg').forEach(e => e.remove());
      // Und die BESCHRIFTUNG einer Zeichnung ist keine Wiederholung: der Name
      // des Zeichens steht neben dem Zeichen, weil er dazugehoert — genau wie
      // der Name einer Auszeichnung neben ihrem Medaillon [§C27].
      // Ebenso die Namen unter den Wappen der Rekord-Bühne (`.nd-rk-h`): bei
      // vier neuen Haltern ist die Aufzählung länger als ein Wort und stand
      // als Satz der Schlagzeile da, sie beschriftet aber nur die Wappen.
      box.querySelectorAll('.nd-med-n, .nd-ins-n, .nd-rk-h').forEach(e => e.remove());
      const oben = norm((s.title || '') + ' ' + (s.desc || ''));
      // Ein SATZ, nicht ein Wort: der Name eines Zeichens neben seiner
      // Zeichnung ist eine Beschriftung, keine Wiederholung.
      const lauf = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      let n;
      while((n = lauf.nextNode())){
        const t = norm(n.nodeValue);
        if(t.length < 20 || t.indexOf(' ') < 0) continue;
        if(oben.indexOf(t) >= 0){ treffer++; bsp = bsp || (k + ': ' + t.slice(0, 44)); }
      }
    });
    box.remove();
    return {typen, treffer, bsp};
  });
  ok(doppelt.treffer === 0, 'kein Satz aus der Karte steht im Blatt noch einmal',
     doppelt.treffer + ' in ' + doppelt.typen + ' Arten (' + doppelt.bsp + ')');

  console.log('\n═══ DER KOPF DES BLATTS ═══');
  const kopf = await page.evaluate(() => {
    const roh = window.__k.eval('_buildStories()');
    const body = window.__k.eval('_newsDetailBody');
    const box = document.createElement('div');
    document.body.appendChild(box);
    let einzel = 0, mitAbzeichen = 0, mitRangText = 0;
    roh.forEach(s => {
      let h = ''; try { h = body(s) || ''; } catch(e){ return; }
      box.innerHTML = h;
      const held = box.querySelector('.nd-held:not(.nd-held-duo)');
      if(!held) return;
      einzel++;
      // Das Rangabzeichen ist ein Bauteil, das die App schon hat [§C27]; im
      // Blatt stand statt seiner die Zeile „Rang 6" als nackter Text.
      if(held.querySelector('.rangab')) mitAbzeichen++;
      // Kein \b vor „Rang": im textContent klebt das Abzeichen davor
      // („SolideRang 10"), und die Wortgrenze fiel damit weg.
      if(/Rang \d/.test(held.textContent)) mitRangText++;
    });
    box.remove();
    return {einzel, mitAbzeichen, mitRangText};
  });
  ok(kopf.einzel === 0 || kopf.mitAbzeichen === kopf.einzel,
     'jeder Blattkopf traegt sein Rangabzeichen',
     kopf.mitAbzeichen + ' von ' + kopf.einzel);
  ok(kopf.mitRangText === 0, 'und nennt den Rang nicht noch einmal als Text',
     kopf.mitRangText + ' doppelt');

  console.log('\n═══ DAS BLATT SCHMUECKT AUS ═══');
  const schmuckBlatt = await page.evaluate(() => {
    const roh = window.__k.eval('_buildStories()');
    const body = window.__k.eval('_newsDetailBody');
    const sorte = window.__k.eval('_newsSorte');
    const rang = window.__k.eval('chronicleRang');
    const dahinter = d => { const h = (d.halter && d.halter.length) ? d.halter : (d.playerIds || []);
      try { return (rang(d.rekordId) || []).some(r => h.indexOf(r.pid || r.id) < 0); } catch(e){ return false; } };
    const box = document.createElement('div');
    document.body.appendChild(box);
    let medaille = 0, badges = 0, namenDoppelt = 0, rekorde = 0, mitVerfolger = 0,
        serien = 0, mitLauf = 0;
    roh.forEach(s => {
      const t = (s.dataRef || {}).type;
      let h = ''; try { h = body(s) || ''; } catch(e){ return; }
      box.innerHTML = h;
      if(t === 'badge_unlocked'){
        badges++;
        if(box.querySelector('.nd-med')) medaille++;
        // Der Name der Auszeichnung steht in der Schlagzeile; im Blatt stand
        // er darunter ein zweites Mal.
        const nm = (s.dataRef || {}).badgeName || '';
        if(nm){
          const treffer = (box.textContent.match(new RegExp(nm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
          if(treffer > 1) namenDoppelt++;
        }
      }
      // Verlangt nur, wo jemand dahinter liegt: halten alle im Rennen den
      // Rekord, füllte vorher der vierte Halter die Liste unter sich selbst.
      if(t === 'rekord_geholt' && dahinter(s.dataRef || {})){
        rekorde++;
        if(box.querySelector('.nd-vf')) mitVerfolger++;
      }
      if(t === 'loss_streak' || t === 'win_streak' || t === 'team_streak' || t === 'team_loss_streak'){
        serien++;
        if(box.querySelector('.nf-ser')) mitLauf++;
      }
      if(sorte(s)) { /* jede Sorte hat eine */ }
    });
    box.remove();
    return {medaille, badges, namenDoppelt, rekorde, mitVerfolger, serien, mitLauf};
  });
  ok(schmuckBlatt.badges === 0 || schmuckBlatt.medaille === schmuckBlatt.badges,
     'jedes Auszeichnungs-Blatt traegt sein Medaillon',
     schmuckBlatt.medaille + ' von ' + schmuckBlatt.badges);
  ok(schmuckBlatt.namenDoppelt === 0, 'der Name der Auszeichnung steht nur einmal im Blatt',
     schmuckBlatt.namenDoppelt + ' doppelt');
  ok(schmuckBlatt.rekorde === 0 || schmuckBlatt.mitVerfolger === schmuckBlatt.rekorde,
     'jedes Rekord-Blatt nennt die Verfolger',
     schmuckBlatt.mitVerfolger + ' von ' + schmuckBlatt.rekorde);
  ok(schmuckBlatt.serien === 0 || schmuckBlatt.mitLauf === schmuckBlatt.serien,
     'jedes Serien-Blatt zeigt den Lauf',
     schmuckBlatt.mitLauf + ' von ' + schmuckBlatt.serien);

  // ── Die Chronik-Matrix: kein Kuerzel wird abgeschnitten ─────────────
  //    Die Zelle ist 60 px breit und laesst dem Kuerzel 54. Drei Kuerzel
  //    liefen darueber und standen als „Ohne Lüc…" in der Tafel, zwei weitere
  //    waren im Katalog schon mitten im Wort abgeschnitten („Nervenkitz").
  //    Gezaehlt wird nicht in Zeichen — „Umschwung" ist kuerzer als
  //    „Nachzügler" und breiter —, sondern die gerenderte Breite des Textes
  //    gegen die des Kastens. scrollWidth taugt dafuer nicht: er rundet auf
  //    ganze Pixel, und „Augenhöhe" ragte um ein Viertel Pixel heraus.
  // ── Die Zahlenreihe im Chronik-Blatt laeuft nicht ueber ─────────────
  //    Vier gleich breite Zellen, und in einer steht „Schattenseite": als
  //    18-px-Archivo lief das Wort ueber seine Zelle hinaus in die daneben,
  //    in der der Ausschlag steht. Gemessen wird die gerenderte Breite des
  //    Textes gegen die des Kastens — in Zeichen gezaehlt sagte es nichts:
  //    „legendär" ist neun Zeichen und passt, „Konstanz" acht und passt
  //    knapper.
  console.log('\n═══ DIE ZAHLENREIHE DER CHRONIK ═══');
  const ZAHLEN = (breite) => {
    const box = document.createElement('div');
    box.style.width = breite + 'px';
    document.body.appendChild(box);
    const K = window.__k.eval.bind(window.__k);
    // Jede Chronik des Katalogs, nicht nur die, die heute jemand haelt —
    // ohne Halter und mit einem, der die Schwelle weit ueberbietet: dann
    // steht unter dem Prestige die laengste Zeile („50 + 59 Bonus").
    const ids = K('SEASON_TITLES.map(t => t.id)');
    box.innerHTML = ids.map(id => {
      const d = 'SEASON_TITLE_BY_ID[' + JSON.stringify(id) + ']', m = '_chronikMonat(' + JSON.stringify(id) + ')';
      return K('_chronFaktenHtml(' + d + ')')
        + K('_chronFaktenHtml(' + d + ', ' + m + '.streu ? ' + m + '.ab + 2.37 * ' + m + '.streu : undefined)');
    }).join('');
    const zu = [];
    box.querySelectorAll('.rcp-z-v, .rcp-z-d').forEach(e => {
      const r = document.createRange(); r.selectNodeContents(e);
      const tw = r.getBoundingClientRect().width;
      const cw = e.getBoundingClientRect().width;
      if(tw > cw + 0.01) zu.push(e.textContent.trim() + ' (' + tw.toFixed(1) + '>' + cw.toFixed(1) + ')');
    });
    const n = box.querySelectorAll('.rcp-z-v').length, nd = box.querySelectorAll('.rcp-z-d').length;
    box.remove();
    // Das Blatt einer gehaltenen Chronik rechnet mit dem Wert ihres Halters
    // in der Tafel [§C39]: unter dem Prestige stehen Grundwert und Bonus, und
    // die Summe ist, was die Laufbahn zählt. Die Zeilen stehen zugeklappt
    // unter „So wird gezählt" am Ende [§C45]; Kacheln trägt das Blatt keine
    // mehr — die Zahlenreihe steht nur noch in der Story.
    const a = JSON.parse(K(`JSON.stringify((function(){
      for(const sid of ['2026-08','2026-07','2026-06']){
        const x = seasonTitles(sid).awarded.find(a => chronikBonus(a.titleId, a.wert) > 0);
        if(x) return {sid, id:x.titleId, p:chronikPunkte(x.titleId, x.wert, x.tage), b:chronikBonus(x.titleId, x.wert, x.tage)};
      }
      return null;
    })())`));
    let blatt = null;
    if(a){
      K('showDisziplin(' + JSON.stringify(a.id) + ',' + JSON.stringify(a.sid) + ')');
      const regel = document.querySelector('#sheet details.bl-regel');
      const zu = !!regel && !regel.open;
      if(regel) regel.open = true;
      const dt = [...document.querySelectorAll('#sheet .bl-regel-in dt')];
      const pr = dt.find(e => e.textContent.trim() === 'Prestige');
      const dd = pr && pr.nextElementSibling;
      // Keine Zeile läuft über ihre Spalte, auch aufgeklappt nicht.
      const breit = [...document.querySelectorAll('#sheet .bl-regel-in dd')].filter(e => e.scrollWidth > e.clientWidth + 1).length;
      blatt = {soll:a, zu, breit, zeilen:dt.map(e => e.textContent.trim()),
               v:dd && dd.querySelector('b') ? dd.querySelector('b').textContent.trim() : '',
               d:dd && dd.querySelector('small') ? dd.querySelector('small').textContent.trim() : '',
               kacheln:document.querySelectorAll('#sheet .rcp-z-s').length,
               selten:/Seltenheit/.test(document.getElementById('sheet').textContent)};
      K('closeSheet()');
    }
    return {zu, n, nd, blatt};
  };
  // Bei 430 und bei 320 px Blattbreite, so schmal wie das Blatt auf einem
  // Telefon mit 360 px: „Schattenseite" passte bei 430 und lief bei 390 aus
  // seiner Kachel.
  const zahlen = await page.evaluate(ZAHLEN, 430);
  zahlen.zu = zahlen.zu.concat((await page.evaluate(ZAHLEN, 320)).zu.map(z => '320 px: ' + z));
  ok(zahlen.n > 0 && zahlen.nd > 0, 'die Zahlenreihe der Chronik wird gebaut', zahlen.n + ' Zellen, ' + zahlen.nd + ' Zeilen darunter');
  ok(zahlen.zu.length === 0, 'kein Wert und keine Zeile darunter laeuft ueber ihre Zelle',
     zahlen.zu.slice(0, 3).join(', ') || 'keiner');
  // Eine vierte Kachel nannte die Seltenheit („1 von 650"): eine Rechnung
  // über die Verteilung, die niemand nachprüfen konnte, und mit vier
  // Kacheln lief „legendär" aus seiner Zelle.
  ok(zahlen.blatt && zahlen.blatt.zu && zahlen.blatt.v === '+' + zahlen.blatt.soll.p
       && zahlen.blatt.d === '50 + ' + zahlen.blatt.soll.b + ' Bonus' && !zahlen.blatt.selten
       && !zahlen.blatt.kacheln && !zahlen.blatt.breit
       && zahlen.blatt.zeilen.length >= 2 && zahlen.blatt.zeilen.length <= 3
       && zahlen.blatt.zeilen[zahlen.blatt.zeilen.length - 1] === 'Prestige',
     'das Blatt einer gehaltenen Chronik nennt Klasse, Art und zuletzt Prestige mit Grundwert und Bonus zugeklappt unter „So wird gezählt“, ohne Kacheln und ohne Seltenheit',
     JSON.stringify(zahlen.blatt));

  // ── Die Schattenseite sagt, was sie überschattet ──────────────────
  //    Ob sie eine besondere Chronik desselben Monats überschattet [§C39],
  //    steht im Blatt in Worten; eine Zahl für den Abstand (zuletzt als
  //    Seltenheit „Halter 1 von N") steht dort nicht.
  const schattenBlatt = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const fall = JSON.parse(K(`JSON.stringify((function(){
      let ab = null, ue = null;
      for(const sid of availableSeasons()){
        const T = seasonTitles(sid);
        for(const a of T.awarded){
          const g = chronikSchattenGewicht(a.titleId, a.wert);
          const allein = T.awarded.filter(x => x.titleId === a.titleId).length === 1;
          if(!ab && g > 0 && allein) ab = {sid, id:a.titleId};
          const s = chronikUeberschattet(T, a);
          if(!ue && s && T.awarded.filter(x => x.titleId === s.titleId).length === 1) ue = {sid, id:s.titleId, name:a.name};
        }
        if(ab && ue) break;
      }
      return {ab, ue};
    })())`));
    const lies = f => {
      if(!f) return null;
      K('showDisziplin(' + JSON.stringify(f.id) + ',' + JSON.stringify(f.sid) + ')');
      // Klasse, Art und Prestige stehen unter „So wird gezählt“ [§C45], und
      // dort auch der Satz, was die Schattenseite überschattet.
      const zeilen = [...document.querySelectorAll('#sheet .bl-regel-in dd')];
      const r = {selten:/Seltenheit|1 von/.test((document.querySelector('#sheet .bl-regel') || {}).textContent || ''), n:zeilen.length,
                 noten:[...document.querySelectorAll('#sheet .bl-regel-in p')].map(n => n.textContent.trim())};
      K('closeSheet()');
      return r;
    };
    return {fall, ab:lies(fall.ab), ue:lies(fall.ue)};
  });
  ok(schattenBlatt.fall.ab && schattenBlatt.ab && !schattenBlatt.ab.selten && schattenBlatt.ab.n > 0,
     'das Blatt einer Schattenseite zeigt keine Seltenheit',
     JSON.stringify({fall:schattenBlatt.fall.ab, blatt:schattenBlatt.ab}));
  ok(!schattenBlatt.fall.ue || (schattenBlatt.ue && schattenBlatt.ue.noten.some(t => t.includes('„' + schattenBlatt.fall.ue.name + '“') && /kein Prestige/.test(t))),
     'das Blatt einer Schattenseite nennt die Chronik, die sie im selben Monat überschattet',
     JSON.stringify({fall:schattenBlatt.fall.ue, noten:schattenBlatt.ue && schattenBlatt.ue.noten}));

  console.log('\n═══ DIE CHRONIK-MATRIX ═══');
  const matrix = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const box = document.createElement('div');
    box.style.width = '430px';
    document.body.appendChild(box);
    box.innerHTML = K('ligaChronikMatrixHtml()');
    const breit = e => { const r = document.createRange(); r.selectNodeContents(e);
      return r.getBoundingClientRect().width > e.getBoundingClientRect().width + 0.01; };
    const zu = [];
    box.querySelectorAll('.lc-cell .n').forEach(e => {
      if(breit(e)) zu.push(e.textContent.trim()); });
    // Jedes Kürzel des Katalogs, nicht nur die, die heute in der Matrix
    // stehen: ein neues Kürzel fiele sonst erst auf, wenn es jemand hält.
    const probe = document.createElement('div');
    probe.className = 'lchron'; box.appendChild(probe);
    probe.innerHTML = JSON.parse(K("JSON.stringify(SEASON_TITLES.map(t => t.short || t.name))"))
      .map(n => `<span class="lc-cell" style="--tt:#fff;--ttr:255,255,255"><span class="i"></span><span class="n">${n}</span></span>`).join('');
    probe.querySelectorAll('.n').forEach(e => { if(breit(e)) zu.push(e.textContent.trim()); });
    probe.remove();
    // Die Farbe ist die Stufe [§C39]: jede Zelle gegen die Farbe ihrer
    // Stufe, gemessen am gezeichneten Zeichen.
    const ton = JSON.parse(K("JSON.stringify(Object.fromEntries(Object.entries(CHRONIK_STUFE_TON).map(([k, v]) => [k, titleTone(v).c])))"));
    const farbe = c => { const e = document.createElement('i'); e.style.color = c; box.appendChild(e);
      const f = getComputedStyle(e).color; e.remove(); return f; };
    const soll = Object.fromEntries(Object.entries(ton).map(([k, c]) => [k, farbe(c)]));
    const zellen = [...box.querySelectorAll('.lc-cell')];
    const stufen = {}, falschFarbe = [], glanzFalsch = [];
    let ohneKlasse = 0;
    zellen.forEach(z => {
      const kl = z.dataset.kl;
      if(!kl){ ohneKlasse++; return; }
      stufen[kl] = (stufen[kl] || 0) + 1;
      const f = getComputedStyle(z.querySelector('.i')).color;
      if(f !== soll[kl]) falschFarbe.push(kl + ' ' + z.textContent.trim() + ' ' + f);
      // Kein Feld glänzt: der Lichtlauf über jedem goldenen lief ohne Ende,
      // und sonst tut das keine Tabelle der App.
      if(getComputedStyle(z, '::after').content !== 'none' || z.getAnimations({subtree:true}).some(x => x.effect.getTiming().iterations === Infinity))
        glanzFalsch.push(kl + ' ' + z.textContent.trim());
    });
    // Die Zelle zeigt den wertvollsten Eintrag, die Ecke, wie viele es
    // daneben noch gibt, und die Zeile zählt ihre Zellen je Stufe.
    const falschZelle = [], falschZahl = [], falschKl = [];
    let hoeher = 0;
    box.querySelectorAll('.lchron tbody tr').forEach(tr => {
      const pid = tr.querySelector('[data-tplayer]').dataset.tplayer;
      const zug = [];
      tr.querySelectorAll('.lc-cell').forEach(z => {
        const sid = z.dataset.seasonTable;
        const ist = JSON.parse(K(`JSON.stringify((() => { const T = seasonTitles(${JSON.stringify(sid)});
          const a = chronikEintragVon(T, ${JSON.stringify(pid)});
          // Die Farbe der Zelle ist die höchste Klasse, die der Spieler im
          // Monat hält, nicht die des Eintrags, der zählt [§C39] — ohne eine
          // überschattete Chronik: sie bringt nichts.
          const R = {legendaer:3, selten:2, besonders:1};
          const kl = T.awarded.filter(x => x.pid === ${JSON.stringify(pid)} && !chronikUeberschattet(T, x)).map(x => chronikStufe(x.titleId))
            .filter(st => R[st]).sort((x, y) => R[y] - R[x])[0] || chronikStufe(a.titleId);
          return {n:a && (a.short || a.name), kl, eigen:chronikStufe(a.titleId),
                  mehr:T.awarded.filter(x => x.pid === ${JSON.stringify(pid)}).length - 1}; })())`));
        if(z.dataset.kl !== ist.kl) falschKl.push(pid + ' ' + sid + ' ' + z.dataset.kl + ' statt ' + ist.kl);
        if(ist.kl !== ist.eigen) hoeher++;
        const mehr = z.querySelector('.lc-mehr');
        if(z.querySelector('.n').textContent.trim() !== ist.n
           || (mehr ? mehr.textContent.trim() : '') !== (ist.mehr > 0 ? '+' + ist.mehr : ''))
          falschZelle.push(pid + ' ' + sid + ' ' + z.textContent.trim().replace(/\s+/g, ' ') + ' statt ' + ist.n + ' +' + ist.mehr);
      });
      // Der Streifen unter dem Namen: ein Glied je Spalte in der Farbe des Felds.
      tr.querySelectorAll('td:not(.who)').forEach(td => zug.push((td.querySelector('.lc-cell') || {dataset:{}}).dataset.kl || ''));
      const ist = [...tr.querySelectorAll('.lc-zug i')].map(i => i.dataset.kl || '');
      if(ist.join() !== zug.join()) falschZahl.push(pid + ' ' + ist.join() + ' statt ' + zug.join());
    });
    // Die Säule im Kopf teilt die Einträge des Monats nach Stufen.
    const falschBand = [];
    box.querySelectorAll('.lchron thead th[data-season-table]').forEach(th => {
      const sid = th.dataset.seasonTable;
      const je = JSON.parse(K(`JSON.stringify(seasonTitles(${JSON.stringify(sid)}).awarded.reduce((o, a) => {
        const st = chronikStufe(a.titleId); if(st) o[st] = (o[st] || 0) + 1; return o; }, {}))`));
      const n = Object.values(je).reduce((x, y) => x + y, 0);
      const band = th.querySelector('.lc-st');
      if(!band){ if(n) falschBand.push(sid + ' ohne Band'); return; }
      // Eine Stufe mit einem Eintrag bleibt zwei Pixel hoch; verglichen wird,
      // was der Browser zeichnet, gegen den Anteil, die Fugen abgezogen.
      const g = [...band.querySelectorAll('i')], h = g.map(i => i.getBoundingClientRect().height), ges = h.reduce((x, y) => x + y, 0);
      g.forEach((i, k) => {
        const w = h[k] / ges, s = (je[i.dataset.kl] || 0) / n;
        if(Math.abs(w - s) > 0.1) falschBand.push(sid + ' ' + i.dataset.kl + ' ' + w.toFixed(2) + ' statt ' + s.toFixed(2));
      });
    });
    // Jeder Monat trägt sein Jahr, und der Kopf passt in seine Spalte.
    const falschJahr = [];
    box.querySelectorAll('.lchron thead th[data-season-table]').forEach(th => {
      const sid = th.dataset.seasonTable, m = th.querySelector('.lc-m'), j = th.querySelector('.lc-j');
      if(!j || j.textContent.trim() !== '’' + sid.slice(2, 4)) falschJahr.push(sid + ' ' + (m ? m.textContent.trim() : '—'));
      else if(m.scrollWidth > th.clientWidth + 0.5) falschJahr.push(sid + ' breiter als die Spalte');
    });
    const legende = [...box.querySelectorAll('.lc-bilanz [data-kl]')].map(e => e.dataset.kl + ' ' + e.querySelector('span').textContent.trim());
    const r = {zu, zellen:zellen.length, ohneKlasse, stufen, falschFarbe, glanzFalsch,
               falschZelle, falschZahl, falschKl, hoeher, falschBand, falschJahr, legende};
    box.remove();
    return r;
  });
  ok(matrix.zellen > 0, 'die Matrix zeigt Zellen', matrix.zellen + ' Zellen · ' + JSON.stringify(matrix.stufen));
  // Nach dem zweiten Oktober stünden sonst zwei Spalten „OKT" nebeneinander.
  ok(matrix.falschJahr.length === 0, 'jeder Monat im Kopf der Matrix trägt sein Jahr und passt in die Spalte',
     matrix.falschJahr.join(' | '));
  ok(matrix.zu.length === 0, 'kein Kuerzel des Katalogs wird in einer Zelle abgeschnitten',
     matrix.zu.join(' | '));
  ok(matrix.ohneKlasse === 0, 'jede Zelle traegt die Stufe ihrer Chronik',
     matrix.ohneKlasse + ' ohne');
  // Alle drei Stufen der Plusseite, nicht nur die Enden: mit nur zwei blieb
  // eine Zusicherung gruen, als die Regel einer Stufe ganz fehlte.
  ok(matrix.stufen.legendaer && matrix.stufen.selten && matrix.stufen.besonders,
     'Gold, Lila und Metall stehen in der Matrix', JSON.stringify(matrix.stufen));
  ok(matrix.falschFarbe.length === 0, 'jede Zelle leuchtet in der Farbe ihrer Stufe, nicht ihrer Disziplin',
     matrix.falschFarbe.slice(0, 4).join(' | '));
  ok(matrix.glanzFalsch.length === 0, 'kein Feld der Tabelle glaenzt ohne Ende',
     matrix.glanzFalsch.slice(0, 4).join(' | '));
  ok(matrix.falschZelle.length === 0, 'jede Zelle zeigt den wertvollsten Eintrag und wie viele daneben',
     matrix.falschZelle.slice(0, 3).join(' | '));
  ok(matrix.falschZahl.length === 0, 'der Streifen unter dem Namen trägt je Monat die Farbe seines Felds',
     matrix.falschZahl.slice(0, 3).join(' | '));
  // Gemessen auch an einem Monat, in dem der wertvollste Eintrag eine
  // niedrigere Klasse trägt als eine andere Chronik desselben Spielers:
  // ohne ihn bliebe die Regel in den Fixtures ungeprüft.
  ok(matrix.falschKl.length === 0 && matrix.hoeher > 0,
     'jede Zelle trägt die höchste Klasse, die der Spieler im Monat hält, auch über einem Eintrag niedrigerer Klasse',
     matrix.falschKl.slice(0, 3).join(' | ') || matrix.hoeher + ' solche Zellen');
  ok(matrix.falschBand.length === 0, 'die Säule im Kopf teilt den Monat nach Stufen',
     matrix.falschBand.slice(0, 3).join(' | '));
  // Ohne Wert: seit jede Chronik denselben Grundwert bringt [§C39], stünde
  // dreimal dieselbe Zahl neben drei Farben.
  ok(matrix.legende.join() === 'legendaer legendär,selten selten,besonders besonders,schatten Schattenseite',
     'über der Tabelle stehen die vier Stufen mit Namen, ohne ihren Wert', matrix.legende.join(' · '));

  console.log('\n═══ DIE ZEITLEISTE DES PRESTIGES ═══');
  const pzRuf = code => page.evaluate(c => window.__k.eval(c), code);
  // ── Die Zeitleiste des Prestiges [§13.10b] ──────────────────────────
  // „Posten für Posten“ sagt, woraus die Laufbahn besteht, nicht, was zuletzt
  // dazukam. Die Ereignisse sind der Unterschied der Stände: über die ganze
  // Laufbahn ergeben sie das Prestige, über einen Zeitraum das des Endes
  // minus das des Anfangs. Der jüngste Tag steht vorn, und an einem Tag erst,
  // was mit seinem Schluss kam, dann von der letzten Partie zur ersten.
  // Der Block leert die Töpfe; die Stories der Suite kommen am Ende zurück.
  const pzSumme = await pzRuf(`(()=>{ closeSheet(true); window.__pzStories = [_cache._stories, _cache._consolFrom, _cache._frischVon]; const f = [], T = 864e5, ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a));
    const R = prestigeTabelle().rang, n = [];
    const eins = (pid, von, bis) => { const Z = _pzRechnung(pid, von, bis);
      while(Z.i < Z.G.length) _pzSchritt(Z);
      if(Z.tage.some((x, i) => i && x.k >= Z.tage[i - 1].k)) f.push(pid + ': nicht der jüngste Tag zuerst');
      if(Z.tage.some(x => x.zeilen.some((z, i) => i && z.t > x.zeilen[i - 1].t))) f.push(pid + ': am Tag nicht das Jüngste zuerst');
      const an = Z.tage.flatMap(x => x.zeilen.filter(z => z.t < Infinity).map(z => tagKey(z.t) === x.k));
      n.push(_pzAlle(Z).length, an.length); if(!an.every(Boolean)) f.push(pid + ': Auszeichnung am falschen Tag');
      return Z.tage.flatMap(x => x.zeilen).reduce((a, x) => a + x.p, 0); };
    const gleich = (a, b) => Math.abs(a - b) <= 1;
    [R[0], R[R.length - 1]].forEach(pid => { const s = eins(pid, 0, 0), soll = prestigeOf(pid).punkte;
      if(!gleich(s, soll)) f.push(pid + ' ganz: ' + s + ' statt ' + soll); });
    const von = ende - 30 * T, d = prestigeOf(R[0], ende).punkte - prestigeOf(R[0], von - 1).punkte;
    if(!gleich(eins(R[0], von, ende), d)) f.push('30 Tage: nicht der Unterschied der Stände');
    const wort = p => { const x = document.createElement('div'); x.innerHTML = _pzHtml({q:'auszeichnung', id:BADGES[0].id, name:'X', p, text:''}, 0); return x.querySelector('strong').textContent.replace(/\\s/g, ' '); };
    const worte = [10.2, .31, .97, -32.4, -.4].map(wort).join('|'); if(worte !== '+10 P|+0,3 P|+1 P|\u221232 P|\u22120,4 P') f.push(worte);
    const p = players.find(x => x.id === R[0]), alt = p.retired_at; p.retired_at = new Date(ende).toISOString();
    const ruhe = prestigeZeitPlatz(p.id); p.retired_at = alt; if(alt === undefined) delete p.retired_at;
    if(ruhe !== '') f.push('Zeitleiste trotz Karriereende');
    if(!prestigeZeitPlatz(p.id)) f.push('keine Zeitleiste');
    return JSON.stringify({f, n}); })()`).then(JSON.parse);
  ok(!pzSumme.f.length && pzSumme.n[0] > 20 && pzSumme.n[1] > 5,
    'Die Zeitleiste ergibt über die ganze Laufbahn das Prestige, über einen Zeitraum den Unterschied der Stände, das Jüngste zuerst, und nach dem Karriereende gibt es keine ' + JSON.stringify(pzSumme));
  // Ein Strahl zum Schieben, links das Jüngste: je Ereignis Zeichen, Punkte und
  // Name, kein Datum und keine Summe. Zwanzig stehen da, „Mehr anzeigen“ holt
  // zwanzig dazu, ohne dass sich etwas verschiebt. In der Laufbahn führt ein
  // Tippen zum Ereignis, und zurück steht der Strahl, wo er war; neu geöffnet
  // beginnt er links.
  const pzBlatt = await pzRuf(`(async()=>{ closeSheet(true); const pid = prestigeTabelle().rang[0]; showLaufbahn(pid);
    const warte = ms => new Promise(r => setTimeout(r, ms)), sh = document.getElementById('sheet');
    const bis = async f => { for(let i = 0; i < 80 && !f(); i++) await warte(100); return !!f(); };
    const l = () => sh.querySelector('.pz-l'), st = () => l() ? [...l().querySelectorAll('[data-pz-nr]')] : [], mehr = () => sh.querySelector('.pz-mehr'), lbDa = () => !!sh.querySelector('.lb-root');
    const wo = () => st().length + '|' + Math.round(l().scrollLeft), Z = () => _pzRechnung(pid, 0, 0);
    const out = {}; await bis(() => st().length); out.auf = wo(); out.quer = l().scrollWidth > l().clientWidth * 3 && sh.scrollWidth <= sh.clientWidth;
    out.h4 = [...sh.querySelectorAll('.pp-sec-title h4')].map(e => e.textContent);
    out.reihe = new Set([...st(), mehr()].map(e => Math.round(e.getBoundingClientRect().top))).size;
    out.schlicht = st().every(e => /^I,STRONG,B(,EM)?$/.test([...e.children].map(x => x.tagName).join())) && !/\\d\\. (Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)/.test(l().textContent) && l().parentElement.children.length === 1;
    // Der längste Name braucht zwei Zeilen, und keiner ragt über seinen Platz.
    const b = st()[0].querySelector('b'), alt = b.textContent; out.lang = [...BADGES, ...Object.values(SEASON_TITLE_BY_ID), ...Object.values(CHRONICLE_BY_ID)].map(x => x.name)
      .filter(n => { b.textContent = n; return b.offsetHeight > 31 || b.offsetWidth > st()[0].clientWidth; }); b.textContent = alt;
    l().scrollLeft = 1e6; await warte(120); const x = l().scrollLeft; mehr().click(); await bis(() => st().length > 20); out.mehr = st().length; out.fest = Math.abs(l().scrollLeft - x) < 2 && mehr() === l().lastElementChild.firstElementChild;
    out.gleich = st().every((e, i) => e.querySelector('b').textContent === _pzAlle(Z())[i].name);
    const ziel = st().find(e => /Rekord/.test((e.querySelector('em') || {}).textContent)); out.ziel = !!ziel;
    if(ziel){ l().scrollLeft = 180; await warte(120); const vor = wo(); ziel.click(); await bis(() => !lbDa()); out.weg = !lbDa() && sh.textContent.includes(ziel.querySelector('b').textContent);
      closeSheet(); await bis(() => lbDa() && l()); await warte(120); out.zurueck = wo() === vor ? 'gleich' : vor + ' → ' + wo(); }
    st().find(e => _pzAlle(Z())[e.dataset.pzNr].q === 'auszeichnung').click(); await warte(60); out.bp = document.getElementById('bpBg').classList.contains('show') && lbDa(); closeBadgePopover();
    closeSheet(true); showLaufbahn(pid); await bis(() => st().length); out.neu = wo();
    closeSheet(true); return JSON.stringify(out); })()`).then(JSON.parse);
  ok(pzBlatt.auf === '20|0' && pzBlatt.quer && pzBlatt.reihe === 1 && pzBlatt.schlicht && !pzBlatt.lang.length && pzBlatt.mehr === 40 && pzBlatt.fest && pzBlatt.gleich
     && pzBlatt.h4.indexOf('Die letzten Punkte') >= 0 && pzBlatt.h4.indexOf('Die letzten Punkte') < pzBlatt.h4.indexOf('Posten für Posten')
     && pzBlatt.ziel && pzBlatt.weg && pzBlatt.zurueck === 'gleich' && pzBlatt.bp && pzBlatt.neu === '20|0',
    'Die Zeitleiste ist ein Strahl zum Schieben mit Zeichen, Punkten und Namen, holt zwanzig dazu, führt zum Ereignis und steht nach dem Zurück, wo sie war ' + JSON.stringify(pzBlatt));
  // Im Profil steht der Abschnitt zwischen Liga-Rekorden und Beziehungen.
  // Überschrift und jedes Ereignis öffnen die Laufbahn. Gerechnet wird erst,
  // wenn er in die Nähe kommt, und zurück stehen Profil und Strahl, wo sie
  // waren. Ein Ruheständler hat den Abschnitt nicht.
  const pzProfil = await pzRuf(`(async()=>{ closeSheet(true); invalidateCache(); const pid = prestigeTabelle().rang[1], P = prestigeOf(pid);
    const warte = ms => new Promise(r => setTimeout(r, ms)), sh = document.getElementById('sheet');
    const bis = async f => { for(let i = 0; i < 80 && !f(); i++) await warte(100); return !!f(); };
    const da = () => sh.querySelectorAll('.pp-lb + .pz [data-pz-nr]').length, lb = () => !!sh.querySelector('.lb-root');
    showPlayer(pid); await warte(900); const out = {frueh:[da(), !!_pzRechnung(pid, 0, 0).sicht]};
    const h4 = [...sh.querySelectorAll('.pp-sec-title h4')].map(e => e.textContent), wo = re => h4.findIndex(x => re.test(x));
    out.folge = [wo(/^Liga-Rekord/), wo(/^Laufbahn$/), wo(/^Beziehungen$/)];
    out.oben = [/^Chronik/, /^Gesamtbilanz/, /^Siegesserien/, /^Auszeichnungen/].map(wo);
    const kopf = () => sh.querySelector('.pp-lb'), knopf = () => sh.querySelector('.pp-lb button');
    out.zahl = kopf().querySelector('.m').textContent === tausender(String(P.punkte)) + ' Prestige';
    kopf().scrollIntoView({block:'center'}); await bis(da); out.da = da();
    // Die ganze Überschrift ist der Weg, nicht nur der Pfeil.
    const r = kopf().getBoundingClientRect(); out.breit = document.elementFromPoint(r.left + 40, r.top + r.height / 2) === knopf();
    const leiste = () => sh.querySelector('.pp-lb + .pz .pz-l'); leiste().scrollLeft = 150; await warte(200); const oben = Math.round(sh.scrollTop);
    leiste().querySelectorAll('.pz-t')[2].click(); const dort = await bis(lb); await bis(() => sh.querySelector('.pz-t')); out.dort = sh.querySelector('.pz-l').scrollLeft; closeSheet(); await bis(da); await warte(500);
    out.weg = dort && !lb() && da() === out.da && Math.abs(leiste().scrollLeft - 150) < 2 && Math.abs(sh.scrollTop - oben) < 3 && !document.querySelector('.toast.show');
    // Gleich wieder zurück, noch bevor die Laufbahn ganz oben ist: die Höhen der
    // Abschnitte außerhalb des Bilds waren dann geschätzt, 234 px daneben,
    // je nach Stelle und Augenblick. Das Blatt ist vom ersten Augenblick an so hoch wie vorher.
    const hoch = sh.scrollHeight; knopf().click(); out.kopf = await bis(lb); await warte(150);
    new MutationObserver((l, m) => { if(kopf()){ m.disconnect(); out.hoch = sh.scrollHeight - hoch; } }).observe(sh, {childList:true, subtree:true});
    closeSheet(); await bis(da); await warte(600); out.schnell = Math.round(sh.scrollTop) - oben;
    closeSheet(true); const p = players.find(x => x.id === pid), alt = p.retired_at; p.retired_at = new Date().toISOString(); invalidateCache();
    showPlayer(pid); out.ruhe = sh.querySelectorAll('.pp-lb, .pz').length;
    closeSheet(true); p.retired_at = alt; if(alt === undefined) delete p.retired_at; invalidateCache(); return JSON.stringify(out); })()`).then(JSON.parse);
  ok(pzProfil.frueh[0] === 0 && !pzProfil.frueh[1] && pzProfil.folge[1] > pzProfil.folge[0] && pzProfil.folge[2] === pzProfil.folge[1] + 1 && pzProfil.oben.join() === '0,1,2,3' && pzProfil.zahl
     && pzProfil.da === 20 && pzProfil.breit && pzProfil.weg && pzProfil.dort === 0 && pzProfil.kopf && Math.abs(pzProfil.schnell) < 3 && Math.abs(pzProfil.hoch) < 3 && pzProfil.ruhe === 0,
    'Das Profil beginnt mit der Chronik, die Auszeichnungen folgen den Siegesserien; zwischen Liga-Rekorden und Beziehungen steht die Zeitleiste, Überschrift und Ereignisse öffnen die Laufbahn, und zurück steht alles, wo es war ' + JSON.stringify(pzProfil));
  // Gerechnet wird im Worker des Generators: auf dem Hauptthread hielt jeder
  // Tag ein Telefon 100 bis 200 ms an. Dort und hier kommt dasselbe heraus, der
  // Hauptthread rechnet beim Öffnen keinen Tag, und ohne Worker steht die
  // Leiste trotzdem da. Ein neuer Stand der Liga beginnt von vorn.
  const pzFern = await pzRuf(`(async()=>{ closeSheet(true); invalidateCache(); const f = [], R = prestigeTabelle().rang, T = 864e5, sh = document.getElementById('sheet');
    const warte = ms => new Promise(r => setTimeout(r, ms)), da = () => sh.querySelectorAll('[data-pz-nr]').length;
    const bis = async g => { for(let i = 0; i < 200 && !g(); i++) await warte(100); return !!g(); };
    const ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a)), echt = _pzSchritt, out = {};
    for(const [pid, von, b] of [[R[0], 0, 0], [R[R.length - 1], 0, 0], [R[1], ende - 30 * T, ende]]){
      const A = Object.assign({}, _pzRechnung(pid, von, b), {tage:[]});
      // Den Worker selbst gefragt, ohne die Frist der Anzeige: sein erster
      // Start dauert unter Last länger als sie.
      Object.assign(A, await _storiesImWorker({pid, von, bis:b, zeigt:9999}));
      const B = Object.assign({}, _pzRechnung(pid, von, b), {tage:[]}); while(B.i < B.G.length) _pzSchritt(B);
      if(!A.i) f.push('kein Worker'); else if(JSON.stringify(_pzAlle(A)) !== JSON.stringify(_pzAlle(B))) f.push('anders als im Hauptthread: ' + pid + ' ' + von); }
    let n = 0; _pzSchritt = Z => { n++; return echt(Z); };
    try {
      invalidateCache(); showLaufbahn(R[0]); await bis(da); out.mit = [da(), n];
      const fern = _storyWorker; _storyWorker = false; invalidateCache(); closeSheet(true); showLaufbahn(R[0]); await bis(da); out.ohne = [da(), n > 0];
      _storyWorker = fern; invalidateCache(); closeSheet(true); n = 0; const alt = _pzRechnung(R[0], 0, 0); showLaufbahn(R[0]); invalidateCache(); await bis(da);
      out.neu = [da(), alt.i, _pzRechnung(R[0], 0, 0).i > 0];
      // Ein Fehler in einer Zeitleiste nimmt den Stories nicht den Worker, und
      // einer, der nicht antwortet, hält das Blatt nicht fest.
      out.fehler = [await _storiesImWorker({pid:R[0], von:1n, bis:0, zeigt:5}), !!_storyWorker && _storyWorker === fern];
      _storyWorker = {postMessage(){}, terminate(){}}; invalidateCache(); closeSheet(true); n = 0; const t0 = performance.now(); showLaufbahn(R[0]); await bis(da);
      out.stumm = [da(), n > 0, performance.now() - t0 < 15000]; _storyWorkerNeu(); fern.terminate();
    } finally { _pzSchritt = echt; }
    closeSheet(true); return JSON.stringify(Object.assign(out, {f})); })()`).then(JSON.parse);
  ok(!pzFern.f.length && pzFern.mit[0] === 20 && pzFern.mit[1] === 0 && pzFern.ohne[0] === 20 && pzFern.ohne[1]
     && pzFern.neu[0] === 20 && pzFern.neu[1] === 0 && pzFern.neu[2] && pzFern.fehler[0] === null && pzFern.fehler[1] && pzFern.stumm.every(Boolean),
    'Die Zeitleiste rechnet im Worker dasselbe wie der Hauptthread, kommt ohne ihn aus, lässt ihn den Stories und folgt einem neuen Stand ' + JSON.stringify(pzFern));
  // Ein Fun Fact über Prestige nennt im Blatt, woher es kam, mit der Zahl der
  // Karte; eine Karte ohne Zeitraum bleibt, wie sie war.
  const pzFakt = await pzRuf(`(async()=>{ closeSheet(true); const T = 864e5, ende = mts(matches.reduce((a, m) => mts(m) > mts(a) ? m : a));
    const warte = ms => new Promise(r => setTimeout(r, ms)), nd = document.getElementById('nd'), pm = pmap();
    let c = null;
    for(let i = 0; i < 120 && !c; i++){ const now = new Date(ende - i * T);
      const q = _ambientTemplatePool(now, pm, id => pm[id] ? pm[id].name : '?').find(x => x.key === 'prestige_quellen');
      try { c = q && q.make(() => 0); } catch(e){ c = null; }
      if(c) c.when = now; }
    if(!c) return JSON.stringify({keine:true});
    const mach = (id, bild) => ({id, cat:c.cat, ic:c.ic, prio:5, title:c.title, desc:c.desc, when:c.when, dataRef:Object.assign({type:'ambient', sub:'prestige_quellen'}, c.dataRef, {bild})});
    const b = c.dataRef.bild, ohne = Object.assign({}, b); delete ohne.zt;
    _cache._stories = [mach('pz_neu', b), mach('pz_alt', ohne)].concat(_cache._stories || []);
    const out = {karte:b.z.find(z => z[0] === b.hl)[1]};
    openNewsDetail('pz_neu'); for(let i = 0; i < 80 && !nd.querySelector('.pz-t'); i++) await warte(100);
    const Z = _pzRechnung(b.zt[0], b.zt[1], b.zt[2]); out.da = nd.querySelectorAll('[data-pz-nr]').length; while(Z.i < Z.G.length) _pzSchritt(Z);
    out.summe = Math.round(Z.tage.flatMap(t => t.zeilen).reduce((x, z) => x + z.p, 0));
    out.kopf = [...nd.querySelectorAll('.nd-section')].map(e => e.textContent).find(t => /^Die letzten Punkte von /.test(t)) || '';
    out.wer = pm[b.hl].name;
    nd.querySelector('.pz-t').click(); await warte(700); out.weiter = !document.getElementById('ndBg').classList.contains('show') && !!document.querySelector('#sheet.show .lb-root');
    closeSheet(true); openNewsDetail('pz_alt'); await warte(200); out.alt = nd.querySelectorAll('.pz').length; closeNewsDetail();
    return JSON.stringify(out); })()`).then(JSON.parse);
  ok(!pzFakt.keine && pzFakt.da > 0 && Math.abs(pzFakt.summe - pzFakt.karte) <= 1 && pzFakt.kopf === 'Die letzten Punkte von ' + pzFakt.wer && pzFakt.weiter && pzFakt.alt === 0,
    'Das Blatt eines Fun Facts über Prestige zeigt, was die Zahl der Karte brachte, und ein Tippen öffnet die Laufbahn ' + JSON.stringify(pzFakt));
  await pzRuf(`closeSheet(true); invalidateCache(); [_cache._stories, _cache._consolFrom, _cache._frischVon] = window.__pzStories; delete window.__pzStories; 0`);

  console.log('\n═══ CHRONIK-PRESTIGE IST NACHVOLLZIEHBAR ═══');
  const chronRechnung = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const daten = JSON.parse(K(`JSON.stringify((function(){
      const T=prestigeTabelle();
      for(const pid of T.rang){
        const qs=(prestigeOf(pid).quellen||[]).filter(q=>q.q==='monat');
        const q=qs.find(x=>x.staffel>1&&x.bonus>0)||qs.find(x=>x.bonus>0)||qs[0];
        if(q) return {pid,id:q.id,basis:q.grundwert,bonus:q.bonus,beitrag:q.p,rang:q.rang,staffel:q.staffel};
      }
      return null;
    })())`));
    if(!daten) return {fehlt:true,text:''};
    K('showLaufbahn(' + JSON.stringify(daten.pid) + ')');
    await new Promise(r => requestAnimationFrame(r));
    const gruppen=[...document.querySelectorAll('#sheet .lb-grp')];
    const grp=gruppen.find(e => /Monatschroniken/.test(e.textContent||''));
    // Jede Zahl einmal: die Summe einer Quelle steht im Kopf ihrer Gruppe,
    // der Wert einer Achse in ihrer Zeile im Feld.
    const sh=document.getElementById('sheet');
    sh.querySelector('[data-lbteil="finger"] .einblick-k').click();
    const kacheln=[...sh.querySelectorAll('.pp-sec-title h4')].filter(h=>/Woher es kommt/.test(h.textContent)).length
      + sh.querySelectorAll('.lb-teil').length;
    const radar=[...sh.querySelectorAll('.fa-radar text')].map(t=>t.textContent.trim());
    const feld=sh.querySelectorAll('.fa-feld .fa-v').length;
    // Kein Kopf zählt, was darunter steht („10 im Feld“, „Posten für Posten
    // · 17“), kein Posten trägt seine Rechnung, und die Regel steht nach der
    // Summe statt als erste Zeile im Buch [§C45].
    const kopfZahl=[...sh.querySelectorAll('.pp-sec-title')].filter(t=>/\d/.test((t.querySelector('.m')||{}).textContent||'')).map(t=>t.textContent.replace(/\s+/g,' ').trim());
    const posten=sh.querySelectorAll('.lb-q:not(.leer) em').length;
    const rechnung=[...sh.querySelectorAll('.lb-q em')].map(e=>e.textContent).filter(t=>/Grundwert|Startwert|zuletzt|Bonus|geteilt durch| P\b|zählt \d/.test(t)).slice(0,3);
    const _sum=sh.querySelector('.lb-summe'), _reg=sh.querySelector('[data-prestige-regeln]');
    const regelNachSumme=!!(_sum && _reg && (_sum.compareDocumentPosition(_reg) & 4) && !_reg.closest('.lb-buch'));
    const regelKnopf=document.querySelector('#sheet [data-prestige-regeln]');
    const regelHinweis=regelKnopf ? (regelKnopf.textContent||'').replace(/\s+/g,' ').trim() : '';
    const sport=/Sportliche Leistung/.test((document.querySelector('#sheet')||{}).textContent||'');
    if(regelKnopf){ regelKnopf.click(); await new Promise(r=>setTimeout(r,560)); }
    const regeln=[...document.querySelectorAll('#sheet .lb-regeln span')]
      .map(e=>(e.textContent||'').replace(/\s+/g,' ').trim());
    const regelHoehen=[...document.querySelectorAll('#sheet .lb-regeln span')]
      .map(e=>Math.round(e.getBoundingClientRect().height));
    const regelIntro=((document.querySelector('#sheet .lb-regel-intro')||{}).textContent||'').replace(/\s+/g,' ').trim();
    const regelAbgeschnitten=[...document.querySelectorAll('#sheet .lb-regeln span')].some(e=>e.scrollHeight>e.clientHeight+1);
    return Object.assign({},daten,{
      text:grp ? grp.textContent.replace(/\s+/g,' ').trim() : '',
      regeln, regelHinweis, regelHoehen, regelIntro, regelAbgeschnitten, kacheln, radar, feld,
      kopfZahl, posten, rechnung, regelNachSumme,
      regelTitel:(document.querySelector('#sheet h3')||{}).textContent||'',
      sport
    });
  });
  // Unter jedem Posten steht, was er ist, nicht wie er gerechnet wird:
  // „Können · Grundwert 50 + 16 Bonus · 2. Chronik zählt 71 %“ unter jeder
  // Zeile war Rechenwerk unter einer Summe, die man lesen wollte [§C45].
  // Grundwert und Bonus nennt das Blatt der Chronik.
  ok(!chronRechnung.fehlt && chronRechnung.bonus > 0 && chronRechnung.posten > 3
     && !chronRechnung.rechnung.length && !/weil|verlangt/.test(chronRechnung.text)
     && !chronRechnung.kopfZahl.length && chronRechnung.regelNachSumme,
     'die Laufbahn nennt unter jedem Posten, was er ist, ohne Rechnung, zählt in keinem Kopf und zeigt die Regel nach der Summe',
     JSON.stringify({re:chronRechnung.rechnung, kz:chronRechnung.kopfZahl, n:chronRechnung.regelNachSumme}) + ' ' + chronRechnung.text.slice(0,160));
  // Was für alle drei Klassen gilt, steht einmal im Satz darüber: „1. und 2.
  // Mal voll" und „nie 0" standen in jeder Karte und im Satz noch einmal.
  ok(chronRechnung.regeln.length === 3
     && chronRechnung.regeln.every(x=>/\d+.*%/.test(x) && !/nie 0|voll/.test(x))
     && chronRechnung.regeln.every(x=>!/min\./.test(x))
     && /voll/.test(chronRechnung.regelIntro) && /nie auf null/.test(chronRechnung.regelIntro),
     'das Regel-Popup zeigt Legendary, Rare und Common nebeneinander, nur mit dem, worin sie sich unterscheiden',
     chronRechnung.regeln.join(' · ') + ' / ' + chronRechnung.regelIntro);
  ok(/Wie die Punkte entstehen/.test(chronRechnung.regelHinweis)
     && /Wert der Auszeichnungen/.test(chronRechnung.regelTitel),
     'die cleaner gehaltene Aufschlüsselung öffnet ihre Erklärung im Popup',
     chronRechnung.regelHinweis + ' → ' + chronRechnung.regelTitel);
  ok(chronRechnung.regelHoehen.length === 3
     && chronRechnung.regelHoehen.every(h=>h === chronRechnung.regelHoehen[0]) && !chronRechnung.regelAbgeschnitten,
     'die drei Regelkarten sind gleich hoch und schneiden nichts ab',
     chronRechnung.regelHoehen.join(' / ') + ' px');
  ok(chronRechnung.kacheln === 0 && chronRechnung.radar.length === 6 && chronRechnung.radar.every(t => !/\d/.test(t))
     && chronRechnung.feld === 6,
     'die Laufbahn nennt jede Zahl einmal: keine Kacheln über den Köpfen der Gruppen, am Sechseck nur die Namen der Achsen',
     JSON.stringify({kacheln:chronRechnung.kacheln, radar:chronRechnung.radar, feld:chronRechnung.feld}));
  ok(!chronRechnung.sport,
     'das Laufbahnblatt enthält keinen separaten Block für sportliche Leistung');

  console.log('\n═══ ROLLEN UND POSITIONSSTRAHL ═══');
  await page.setViewportSize({width:360, height:820});
  const rollen = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const ids = K('players.filter(p=>!p.hidden).map(p=>p.id)');
    const out = [];
    const miss = async pid => {
      K('showPlayer(' + JSON.stringify(pid) + ')');
      await new Promise(r => requestAnimationFrame(r));
      const root = document.querySelector('#sheet .pp-root');
      const cards = root ? [...root.querySelectorAll('.pp-rd')].filter(e => e.querySelector('.pp-rd-meta')) : [];
      const wr = cards.map(e => +(e.querySelector('.pp-rd-wr')||{}).childNodes[0]?.textContent || 0);
      const pos = root && root.querySelector('.pp-posprof');
      const slider = pos && pos.querySelector('.pp-slider');
      const fill = pos && pos.querySelector('.pp-fill');
      const sb = slider && slider.getBoundingClientRect(), fb = fill && fill.getBoundingClientRect();
      let ursprung = true;
      if(pos && sb && fb){
        if(pos.classList.contains('atk-seite')) ursprung = Math.abs(fb.left-sb.left) <= 1.5;
        else if(pos.classList.contains('def-seite')) ursprung = Math.abs(fb.right-sb.right) <= 1.5;
        else ursprung = Math.abs((fb.left+fb.right)/2-(sb.left+sb.right)/2) <= 1.5;
      }
      const rr = root && root.getBoundingClientRect();
      const pruef = root ? [...root.querySelectorAll('.pp-pos-combined,.pp-posprof')] : [];
      const spill = rr ? pruef.reduce((mx,e) => { const b=e.getBoundingClientRect();
        return Math.max(mx, b.right-rr.right, rr.left-b.left); }, 0) : 999;
      const def = cards.find(e=>e.classList.contains('def'));
      const probe = document.createElement('i');
      if(root){ probe.style.color='var(--ak)'; root.appendChild(probe); }
      out.push({pid, wr, st:K('positionsLage(posPerfFrom(' + JSON.stringify(pid) + ',matches)).staerker'),
        cls:cards.map(e=>e.className), seite:pos ?
        (pos.classList.contains('atk-seite')?'atk':pos.classList.contains('def-seite')?'def':'neutral') : '',
        ursprung, overflow:spill,
        op:cards.map(e=>+getComputedStyle(e).opacity),
        schatten:cards.map(e=>getComputedStyle(e.querySelector('.pp-rd-ring')).boxShadow),
        textSchatten:cards.map(e=>getComputedStyle(e.querySelector('.pp-rd-wr')).textShadow),
        defFarbe:def ? getComputedStyle(def.querySelector('.pp-rd-lbl')).color : '',
        rangFarbe:root ? getComputedStyle(probe).color : ''});
      probe.remove();
    };
    for(const pid of ids) await miss(pid);
    // In den echten Partien steht niemand mehr bei 50:50 [§C44]. Der
    // Flex-Strahl wird an einem gebauten Spieler gemessen, der vorne und
    // hinten gleich oft und gleich gut spielt; danach steht die Liga wieder.
    K(`window.__vorFlex={players,matches,stories:_cache._stories};
      const mit=players.filter(p=>!p.hidden).map(p=>p.id).slice(0,3);
      const t0=new Date(matches[0].created_at).getTime()-3*864e5, neu=[];
      for(let i=0;i<20;i++){ const sieg=i%4<2;
        neu.push({id:'flex'+i,a1:'flex',a2:mit[0],b1:mit[1],b2:mit[2],a1_pos:i%2?'atk':'def',a2_pos:i%2?'def':'atk',
          b1_pos:'atk',b2_pos:'def',score_a:sieg?10:5,score_b:sieg?5:10,winner:sieg?'A':'B',exp_a:.5,
          created_at:new Date(t0+i*6e4).toISOString(),deltas:{}}); }
      players=players.concat({id:'flex',name:'Flex',hidden:false,elo:0,atk:.5});
      matches=neu.concat(matches);invalidateCache();`);
    await miss('flex');
    // invalidateCache leert auch den Story-Bestand; ohne ihn stand der Feed
    // für alle späteren Prüfungen leer und ohne ungelesene Karten.
    K('players=window.__vorFlex.players;matches=window.__vorFlex.matches;invalidateCache();'
      + '_cache._stories=window.__vorFlex.stories;');
    K('closeSheet && closeSheet()');
    return out;
  });
  // Hell gezeichnet ist die Rolle, die `positionsLage` stärker nennt
  // [§C44], nicht die mit der höheren Siegquote: die kannte weder Partner
  // noch Gegner und zeichnete Anton nach zwei Sturmpartien ohne Sieg die
  // Abwehr hell.
  const beide = rollen.filter(r => r.wr.length === 2);
  const rollenFalsch = beide.filter(r => {
    if(r.st === 'beide') return !r.cls.every(c => / neutral/.test(c));
    const hi = r.st === 'atk' ? 0 : 1, lo = 1-hi;
    return !/ stark/.test(r.cls[hi]) || !/ schwach/.test(r.cls[lo])
      || !(r.op[hi] > r.op[lo]) || r.schatten[hi] === 'none';
  });
  ok(beide.length > 0 && rollenFalsch.length === 0,
     'starke, schwache und nahezu gleiche Rollen sind eindeutig gewichtet',
     rollenFalsch.map(r=>r.pid).join(', ') || beide.length + ' Profile');
  ok(beide.every(r => r.op.every((op,i) => !/ schwach/.test(r.cls[i]) || op >= .7)
       && r.textSchatten.every((sh,i) => !/ stark/.test(r.cls[i]) || sh === 'none')),
     'die Nebenrolle bleibt lesbar und die starke Rolle leuchtet nicht weiss aus');
  ok(beide.every(r => !r.defFarbe || r.defFarbe === r.rangFarbe),
     'auch Abwehrdominanz behaelt die Rangfarbe',
     beide.filter(r=>r.defFarbe!==r.rangFarbe).map(r=>r.pid).join(', ') || beide.length + ' Profile');
  ok(['atk','def','neutral'].every(s => rollen.some(r => r.seite === s)),
     'der Positionsstrahl deckt Sturm, Abwehr und Flex ab',
     [...new Set(rollen.map(r=>r.seite))].join(', '));
  ok(rollen.every(r => r.ursprung),
     'jeder Strahl startet an der inhaltlich richtigen Seite');
  ok(rollen.every(r => r.overflow <= 1),
     'das Profil bleibt bei 360 px ohne horizontalen Ueberlauf',
     Math.max(...rollen.map(r=>r.overflow)).toFixed(1) + ' px');

  // Woraus die Einstufung entsteht [§C44]: der Knopf in der Überschrift
  // öffnet ein Blatt mit Partien, Siegquote, Elo-Abstand zu Gegnern und
  // Mitspieler und der Leistung gegen die Erwartung je Position — dieselben
  // Zahlen, aus denen `positionsLage` rechnet —, dazu die Wirkung in der
  // Elo, ohne die Überschrift höher zu machen als die übrigen. Henry spielt
  // fast nur hinten und ist vorne schwächer: ein Sieg im Sturm bringt ihm
  // klar mehr, ein Sieg hinten halb so viel weniger.
  const einstufung = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const pid = K('(players.find(p=>p.name==="Henry")||{}).id');
    K('showPlayer(' + JSON.stringify(pid) + ')');
    await new Promise(r => requestAnimationFrame(r));
    const knopf = document.querySelector('#sheet #ppPosInfo');
    const titel = [...document.querySelectorAll('#sheet .pp-sec-title')];
    const hoehe = e => e.getBoundingClientRect().height;
    const mitKnopf = knopf ? hoehe(knopf.closest('.pp-sec-title')) : 0;
    const ohne = Math.max(...titel.filter(e => !e.querySelector('#ppPosInfo')).map(hoehe));
    if(knopf) knopf.click();
    await new Promise(r => setTimeout(r, 500));
    const blatt = document.querySelector('#sheet');
    const tab = blatt.querySelector('.pos-info-tab');
    const zellen = tab ? [...tab.children].map(e => e.textContent.trim()) : [];
    const rb = blatt.getBoundingClientRect();
    const raus = tab ? [...blatt.querySelectorAll('.pos-info *')].filter(e => {
      const b = e.getBoundingClientRect();
      return b.right > rb.right + .5 || b.left < rb.left - .5 || e.scrollWidth > e.clientWidth + 1;
    }).map(e => e.className || e.tagName) : ['keine Tabelle'];
    const t = K('posPerfFrom(' + JSON.stringify(pid) + ',matches)');
    const kl = K('posClassify(atkStrength(' + JSON.stringify(pid) + ')).label');
    const f = K('(()=>{const l=positionsLage(posPerfFrom(' + JSON.stringify(pid) + ',matches));'
      + 'return [posFactor(l,"atk",cfg.pos_swing),posFactor(l,"def",cfg.pos_swing)]})()');
    const elo = v => v >= .5 ? '+' + Math.round(v) : v <= -.5 ? '−' + Math.round(-v) : '0';
    const proz = x => { const q = Math.abs(x - 1) * 100; return q >= 9.95 ? String(Math.round(q)) : q.toFixed(1).replace('.', ','); };
    const text = blatt.textContent.replace(/\u00a0/g, ' ');
    K('closeSheet && closeSheet()');
    return {mitKnopf, ohne, offen:/So entsteht die Einstufung/.test(text), zellen, raus, kl, f,
      // je Zeile die Beschriftung, dann Sturm, dann Abwehr: dieselben Zahlen
      // in vertauschten Spalten sagten das Gegenteil
      soll:[['Partien', String(t.aG), String(t.dG)], ['Siegquote', Math.round(t.aWr * 100) + ' %', Math.round(t.dWr * 100) + ' %'],
        ['Gegner, Elo-Abstand', elo(t.aGegAvg), elo(t.dGegAvg)], ['Partner, Elo-Abstand', elo(t.aMitAvg), elo(t.dMitAvg)],
        ['Siege gegen die Erwartung, %-Punkte'], ['Tore gegen die Erwartung, %-Punkte'], ['Leistung gegen den eigenen Schnitt']],
      wirkung:'Sieg im Sturm ' + proz(f[0]) + ' % mehr', wirkungDa:text.includes('Sieg im Sturm ' + proz(f[0]) + ' % mehr')
        && text.includes('In der Abwehr ist es umgekehrt, ' + proz(f[1]) + ' %'),
      klImBlatt:text.includes(kl)};
  });
  const _reiheDa = r => { const i = einstufung.zellen.indexOf(r[0]); return i >= 0 && r.every((z, k) => einstufung.zellen[i + k] === z); };
  ok(einstufung.offen && einstufung.soll.every(_reiheDa) && einstufung.klImBlatt,
     'der Knopf im Positions-Profil öffnet die Einstufung mit Partien, Siegquote, Elo-Abstand zu Gegnern und Partner und der Leistung gegen die Erwartung je Position, Sturm links, Abwehr rechts',
     einstufung.soll.filter(r => !_reiheDa(r)).map(r => r.join(' ')).join(' | ') + ' fehlt · ' + einstufung.zellen.join(' | ') + ' · ' + einstufung.kl);
  ok(einstufung.wirkungDa && einstufung.f[0] > 1.05 && Math.abs((1 - einstufung.f[1]) - (einstufung.f[0] - 1) / 2) < 1e-12,
     'das Blatt nennt die Wirkung in der Elo: für Henry bringt ein Sieg im Sturm klar mehr, die Abwehr dämpft halb so viel',
     einstufung.wirkung + ' · ' + JSON.stringify(einstufung.f));
  ok(einstufung.raus.length === 0 && einstufung.mitKnopf <= einstufung.ohne + .5,
     'das Blatt der Einstufung läuft bei 360 px nicht über, und der Knopf macht die Überschrift nicht höher',
     (einstufung.raus.join(', ') || 'kein Überlauf') + ' · ' + einstufung.mitKnopf + ' gegen ' + einstufung.ohne + ' px');
  await page.setViewportSize({width:430, height:932});

  // ── Die Leiter im Blatt traegt die echten Zeichen ──────────────────
  //    Sie zeigte fuenf CSS-Kreise (`repeating-conic-gradient`) — fuenf
  //    Rosetten in fuenf Farben, wo Reif, Schildring, Volutenkranz,
  //    Lorbeerreif und Ordensstern stehen muessten. Ein Platzhalter, der mit
  //    dem Zeichen, das ein Spieler traegt, nichts zu tun hatte.
  console.log('\n═══ DIE LEITER IM BLATT ═══');
  const leiter = await page.evaluate(() => {
    const pids = window.__k.eval('players.filter(p=>!p.hidden).map(p=>p.id)');
    const box = document.createElement('div');
    box.style.width = '430px';
    document.body.appendChild(box);
    let mit = 0, ohne = 0, kleinste = 999, stufen = 0;
    pids.forEach(pid => {
      const h = window.__k.eval('_newsLeiter(' + JSON.stringify(pid) + ')');
      if(!h) return;
      box.innerHTML = h;
      const felder = box.querySelectorAll('.nf-lt-p');
      if(!felder.length) return;
      stufen = felder.length;
      felder.forEach(f => {
        if(f.querySelector('svg.ins')) mit++; else ohne++;
        const r = f.getBoundingClientRect();
        if(r.width < kleinste) kleinste = r.width;
      });
    });
    box.remove();
    return {mit, ohne, kleinste, stufen};
  });
  ok(leiter.mit > 0, 'die Leiter zeichnet ueberhaupt etwas', leiter.mit + ' Felder');
  ok(leiter.ohne === 0, 'jedes Feld der Leiter traegt sein echtes Zeichen',
     leiter.ohne + ' Felder ohne Zeichen');
  ok(leiter.stufen === 7, 'die Leiter zeigt alle sieben Stufen', leiter.stufen + ' Felder');
  // Unter 40 px bleibt vom Schildring ein Ring. Bei 28 px war er von der
  // blanken Stufe nicht zu unterscheiden, gemessen an der Zeichnung.
  ok(leiter.kleinste >= 40, 'ein Feld der Leiter ist mindestens 40 px breit',
     leiter.kleinste + ' px');

  // ── Der Schlitten deckt die Wahl, und er fährt [§C27] ────────────
  // Die Wahl eines Segmentwählers war ein Knopf, der die Farbe wechselt,
  // und zwischen zwei Wahlen sprang sie. Jetzt gleitet eine Fläche (außen)
  // oder ein Strich (innen) zum gewählten Segment. Lage und Breite rechnet
  // das CSS aus :has(); stimmt die Rechnung nicht, steht der Schlitten
  // neben dem Wort, und das sieht niemand an einem einzelnen Bild.
  console.log('\n═══ SCHLITTEN ═══');
  await page.setViewportSize({width:360, height:780});
  const schlitten = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const f = [];
    let gemessen = 0;
    const warte = () => new Promise(r => setTimeout(r, 420));
    for(const setz of ["tab='ranking';period='season';ligaSicht='duos'", "ligaSicht='spieler'", "period='week'",
        "period='all';rankMetric='winrate'", "tab='awards';awView='rekorde'", "awView='awards';awPeriod='week'",
        "awPeriod='season';tab='teams'", "tab='positions';rankMetric='def'"]){
      K(setz + ';render()');
      await warte();
      document.querySelectorAll('#main .ui-switch:not(.roll), #main .ui-tabs:not(.roll)').forEach(w => {
        const on = w.querySelector(':scope > button.on'); if(!on) return;
        const aussen = w.classList.contains('ui-switch');
        const cs = getComputedStyle(w, aussen ? '::before' : '::after');
        const links = parseFloat(cs.left) + new DOMMatrix(cs.transform).m41, breite = parseFloat(cs.width);
        const mitte = links + breite / 2, soll = on.offsetLeft + on.offsetWidth / 2;
        gemessen++;
        if(Math.abs(mitte - soll) > 1.5 || (aussen && Math.abs(breite - on.offsetWidth) > 1.5))
          f.push(setz + ': „' + on.textContent.trim() + '" ' + Math.round(mitte) + ' statt ' + Math.round(soll));
      });
    }
    // Nach dem Tipp zeichnet die Ansicht neu — der Schlitten muss trotzdem
    // dort anfangen, wo er stand, sonst springt er.
    K("tab='ranking';period='season';render()");
    await warte();
    const ziel = document.querySelector('#main .ui-switch [data-period="all"]');
    ziel.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true}));
    ziel.click();
    // Die Bedienung zeigt zuerst ihre Rückmeldung und zeichnet dann die
    // neue Ansicht. Der Beobachter wartet genau auf deren Fertigmeldung,
    // nicht eine feste Zeit, die schon das Gleiten verstreichen ließe.
    await new Promise(resolve => {
      const main = document.getElementById('main');
      if(main.getAttribute('aria-busy') !== 'true'){ resolve(); return; }
      const horch = new MutationObserver(() => {
        if(main.getAttribute('aria-busy') === 'true') return;
        horch.disconnect(); resolve();
      });
      horch.observe(main, {childList:true, attributes:true, attributeFilter:['aria-busy']});
    });
    const w2 = document.querySelector('#main .ui-switch');
    // Der Weg wird auf seinen Anfang gestellt und dort gemessen: unter Last
    // war er beim Messen schon fast zu Ende. Ein Sprung hat keinen Weg.
    w2.getAnimations({subtree:true}).filter(a => a.effect.pseudoElement === '::before').forEach(a => { a.currentTime = 0; });
    const anfang = getComputedStyle(w2, '::before');
    const start = parseFloat(anfang.left) + new DOMMatrix(anfang.transform).m41;
    await warte();
    const fertig = getComputedStyle(w2, '::before');
    const ende = parseFloat(fertig.left) + new DOMMatrix(fertig.transform).m41;
    // Die Tage des Monats als Zellen: so viele, wie der Monat hat, und der
    // heutige gerahmt.
    K("period='season';render()");
    const t = (document.querySelector('#main .lauf-t') || {}).textContent || '';
    const [, jetzt, gesamt] = (t.match(/(\d+)\s*von\s*(\d+)/) || []).map(Number);
    const zellen = [...document.querySelectorAll('#main .lauf-z i')];
    const heute = zellen.findIndex(z => z.classList.contains('h')) + 1;
    const gespielt = zellen.filter(z => z.classList.contains('s')).length;
    const tage = new Set(K("matchesInPeriod('season').map(m=>tagKey(m.created_at))")).size;
    return {f, gemessen, start, ende, zellen:zellen.length, gesamt, jetzt, heute, gespielt, tage};
  });
  ok(schlitten.f.length === 0 && schlitten.gemessen >= 12, 'der Schlitten jedes Wählers steht unter der Wahl',
     schlitten.f.slice(0, 4).join(' · ') || schlitten.gemessen + ' Wähler');
  ok(schlitten.ende - schlitten.start > 40, 'der Schlitten gleitet nach dem Neuzeichnen, statt zu springen',
     Math.round(schlitten.start) + ' → ' + Math.round(schlitten.ende) + ' px');
  ok(schlitten.zellen === schlitten.gesamt && schlitten.heute === schlitten.jetzt && schlitten.gespielt === schlitten.tage,
     'der Monat steht als Zellen: jeder Tag eine, der heutige gerahmt, jeder Spieltag hell',
     schlitten.zellen + ' Zellen · ' + schlitten.gesamt + ' Tage · heute ' + schlitten.heute + '/' + schlitten.jetzt
     + ' · ' + schlitten.gespielt + ' von ' + schlitten.tage + ' Spieltagen');
  await page.emulateMedia({reducedMotion: 'reduce'});
  const schlittenRuhig = await page.evaluate(() => {
    const w = document.querySelector('#main .ui-switch');
    return getComputedStyle(w, '::before').transitionDuration;
  });
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(/^0s(, 0s)*$/.test(schlittenRuhig), 'bei prefers-reduced-motion springt der Schlitten', schlittenRuhig);

  // ── Jeder Reiter bei 360 px ──────────────────────────────────────
  // Gemessen wurde bisher je Bauteil, und damit fiel durch, was zwischen
  // zwei Bauteilen liegt: der Knopf „Neu laden" trug die volle Breite von
  // `.btn` und lief 112 px aus den Einstellungen, eine Pille der Rekorde lief
  // aus der Karte, und ein Gesicht ohne eigenen Behälter hatte seine
  // Initialen oben links. Hier wird jeder Reiter einmal ganz gezeichnet.
  console.log('\n═══ METALL UND LEISES LICHT ═══');
  // Platz 1 bis 3 tragen ihr Metall in der Fläche, die Ziffer auf einer
  // Münze [§C27] — kein Rahmen und kein Strich an der Kante. Im ersten Bild
  // steht die Liste still; danach zieht hin und wieder ein leises Licht über
  // Platz 1 [§C43], nur über `transform` und `opacity`. Ein Lichtband, das
  // der Browser je Bild neu zeichnete, stand auf dem Telefon beim Scrollen
  // mitten auf der Karte still und sah kaputt aus.
  const metallMess = () => page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const out = {};
    K("closeSheet(true);tab='ranking';period='season';render()"); await bild();
    const tops = [...document.querySelectorAll('#main .rlist > .rrow.top1, #main .rlist > .rrow.top2, #main .rlist > .rrow.top3')];
    out.tops = tops.length;
    out.rahmen = tops.filter(r => parseFloat(getComputedStyle(r).borderTopWidth) > 0).length;
    out.metall = new Set(tops.map(r => getComputedStyle(r).backgroundImage).filter(b => /linear-gradient/.test(b))).size;
    out.striche = tops.map(r => getComputedStyle(r, '::before').content).filter(c => c && c !== 'none' && c !== 'normal').length;
    out.zifferGlanz = tops.filter(r => { const c = getComputedStyle(r.querySelector('.pos')); return /gradient/.test(c.backgroundImage) && c.borderRadius === '50%' && c.width === c.height; }).length;
    const inListe = () => document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest
      && a.effect.target.closest('#main .rlist')).map(a => a.animationName);
    out.imErstenBild = inListe();
    await new Promise(r => setTimeout(r, 1300));
    out.bewegtInListe = inListe();
    document.querySelector('[data-nav="awards"]').click(); await bild();
    const on = document.querySelector('.botnav button.on .ic');
    out.stoss = getComputedStyle(on.querySelector('svg')).animationName;
    await new Promise(r => setTimeout(r, 450));
    // Die Pille ist EIN Schlitten, der unter den gewählten Knopf gleitet
    // [§C43].
    const sl = document.querySelector('.botnav .nav-schlitten');
    const mitte = e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; };
    out.reiterSchein = !!sl && Math.abs(mitte(sl) - mitte(on)) < 1.5;
    K("tab='ranking';render();showPlayer(players[0].id)"); await bild();
    const kind = document.querySelector('#sheet > :not(.sheet-leiste)');
    out.blatt = kind ? getComputedStyle(kind).animationName + '/' + getComputedStyle(kind).animationFillMode : 'fehlt';
    await new Promise(r => setTimeout(r, 500));
    out.blattDanach = kind ? getComputedStyle(kind).transform : 'fehlt';
    K('closeSheet(true)'); await bild();
    return out;
  });
  const me = await metallMess();
  ok(me.tops === 3 && me.metall === 3 && me.rahmen === 0,
     'Platz 1 bis 3 tragen ihr Metall in der Fläche, jede ihr eigenes, und keinen Rahmen', JSON.stringify(me));
  ok(me.striche === 0, 'Platz 1 bis 3 tragen keinen Strich an der Kante', me.striche + ' Striche');
  ok(me.zifferGlanz === 3, 'die Platzziffer von 1 bis 3 steht auf einer Münze aus Metall', me.zifferGlanz + ' von 3');
  ok(me.imErstenBild.length === 0 && me.bewegtInListe.length > 0 && me.bewegtInListe.every(n => /^leb/.test(n)),
     'in der Rangliste bewegt sich im ersten Bild nichts, danach nur das leise Licht', JSON.stringify([me.imErstenBild, me.bewegtInListe]));
  ok(me.stoss === 'reiterStoss' && me.reiterSchein, 'der gewählte Reiter federt beim Wechsel, und der Schlitten steht unter ihm',
     JSON.stringify([me.stoss, me.reiterSchein]));
  ok(me.blatt === 'blattEin/backwards' && me.blattDanach === 'none',
     'ein Blatt blendet beim Öffnen ein und behält danach keine Verschiebung', me.blatt + ' · ' + me.blattDanach);
  // Betritt man einen Reiter über die Leiste, baut er sich auf, und um
  // Platz 1 bis 3 fährt Licht in ihrem Metall [§C43] — nur über transform
  // und opacity; dieselbe Ansicht glänzt erst nach einer Pause wieder.
  // Neue Daten im selben Reiter nehmen das Licht nicht mit: es läuft an
  // derselben Stelle weiter. Nach seiner Zeit ist nichts davon übrig.
  const betreten = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const metall = () => [...document.querySelectorAll('#main .rlist > .rrow > .kl')]
      .map(k => (k.className.match(/kl-(gold|silber|bronze)/) || [, '?'])[1]).join(' ');
    const out = {};
    K("closeSheet(true);tab='ranking';period='season';render()"); await bild();
    document.querySelector('[data-nav="positions"]').click(); await warte(80); await bild();
    out.teile = document.querySelectorAll('#main .bau').length;
    out.metall = metall();
    // Der Kegel jedes Lichts reicht über die ganze Kante seiner Karte.
    out.gedeckt = [...document.querySelectorAll('#main .kl')].every(k =>
      parseFloat(k.style.getPropertyValue('--kd')) >= Math.hypot(k.parentElement.offsetWidth, k.parentElement.offsetHeight));
    const fremd = new Set();
    document.getAnimations().forEach(a => {
      const t = a.effect && a.effect.target;
      if(!t || !t.closest || !t.closest('.bau, .kl, .kl-schein, .glanz-einmal')) return;
      a.effect.getKeyframes().flatMap(k => Object.keys(k))
        .filter(k => !['offset', 'computedOffset', 'easing', 'composite', 'transform', 'opacity'].includes(k))
        .forEach(k => fremd.add((a.animationName || '?') + ':' + k));
    });
    out.fremd = [...fremd];
    await warte(700);
    // Wie ein Datenabruf: dieselben Töpfe, eine neue Version.
    K('invalidateCache(LADEN_TOEPFE); render()');
    out.nachNeuzeichnen = metall();
    out.weiter = [...document.querySelectorAll('#main .rlist > .rrow > .kl')].every(k => parseFloat(k.style.getPropertyValue('--kv')) < 0);
    await warte(5200);
    out.rest = document.querySelectorAll('#main .bau, #main .kl, #main .kl-schein, #main .glanz-einmal').length;
    document.querySelector('[data-nav="history"]').click(); await warte(80); await bild();
    document.querySelector('[data-nav="positions"]').click(); await warte(80); await bild();
    out.zweitesMal = metall();
    K("tab='ranking';render()"); await bild();
    return out;
  });
  ok(betreten.teile >= 5 && betreten.metall === 'gold silber bronze' && betreten.gedeckt,
     'wer einen Reiter über die Leiste betritt, sieht ihn sich aufbauen und Licht im Metall um Platz 1 bis 3', JSON.stringify(betreten));
  ok(betreten.fremd.length === 0, 'Aufbau und Licht bewegen nur transform und opacity', betreten.fremd.join(', '));
  ok(betreten.nachNeuzeichnen === 'gold silber bronze' && betreten.weiter,
     'neue Daten im selben Reiter nehmen das Licht nicht mit, es läuft an seiner Stelle weiter', JSON.stringify(betreten));
  ok(betreten.rest === 0 && betreten.zweitesMal === '', 'nach seiner Zeit ist nichts übrig, und gleich zurück glänzt der Reiter nicht noch einmal',
     JSON.stringify([betreten.rest, betreten.zweitesMal]));
  // Platz 1 kommt mit Platz 2 [§C43]. Licht und Band lagen vom ersten Bild an
  // in ihrer Karte und warteten über `animation-delay`; wartend waren sie für
  // Safari schon eigene Ebenen, und Gold trug mit dem Band eine mehr als
  // Silber und Bronze — auf dem iPhone kam Platz 1 sichtbar nach Platz 2. Im
  // ersten Bild trägt jetzt jede Karte nur ihr eigenes Einblenden, Licht und
  // Band warten ohne Kasten und laufen zu ihrer Zeit.
  // Gemessen werden die ersten drei Karten, also müssen sie im Bild stehen:
  // Licht gibt es nur für das, was man sieht [§C43]. Bei 780 px lag die
  // dritte Zeile der Liga unter der Erklärkarte, seit deren Satz 14 px
  // misst, ganz unterhalb des Bildes, und der Test sah dort kein Licht.
  await page.setViewportSize({width:360, height:900});
  const erstesBild = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(r));
    const out = {};
    for(const [ziel, sel] of [['ranking', '.rlist > .rrow'], ['positions', '.rlist > .rrow'], ['teams', '.rlist > .rrow'], ['awards', '.podest > .pod-karte']]){
      K("closeSheet(true); tab='history'; render(); _aufbauFertig(); _podestZuletzt.clear()");
      await new Promise(r => setTimeout(r, 150));
      document.querySelector(`[data-nav="${ziel}"]`).click();
      for(let i = 0; i < 60 && !document.querySelector('#main ' + sel + '.bau'); i++) await bild();
      await bild();
      const karten = [...document.querySelectorAll('#main ' + sel)].slice(0, 3);
      const darin = k => document.getAnimations().filter(a => { const t = a.effect && a.effect.target; return t && t !== k && k.contains(t); })
        .map(a => a.animationName);
      const licht = k => [...k.querySelectorAll(':scope > .kl, :scope > .kl-schein, :scope > .glanz-einmal')];
      out[ziel] = {darin:karten.map(darin), wartet:karten.map(k => licht(k).length > 0 && licht(k).every(e => getComputedStyle(e).display === 'none'))};
      await new Promise(r => setTimeout(r, 1700));
      out[ziel].danach = karten.map(k => licht(k).filter(e => getComputedStyle(e).display !== 'none').length);
    }
    K("tab='ranking'; render()");
    return out;
  });
  ok(Object.values(erstesBild).every(r => r.darin.every(d => d.join() === r.darin[0].join()) && r.wartet.every(Boolean) && r.danach.every(n => n >= 2)),
     'im ersten Bild trägt Platz 1 nicht mehr Bewegung als Platz 2 und 3; Licht und Band warten ohne Kasten und laufen danach — in Liga, Positionen, Duos und Awards',
     JSON.stringify(erstesBild));
  await page.setViewportSize({width:360, height:780});
  // Der leere Zustand einer Ansicht behält seine Form, während sie sich
  // aufbaut: als `[class="empty"]` galt die Regel nur ohne weitere Klasse,
  // und mit `bau` stand „Keine Matches in diesem Zeitraum" eine halbe
  // Sekunde groß, weiß und links da [§C43].
  const leerAufbau = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const v = document.createElement('section');
    v.className = 'view active';
    v.innerHTML = K("emptyState('calendar', 'Keine Matches in diesem Zeitraum')");
    document.getElementById('main').appendChild(v);
    const form = el => { const c = getComputedStyle(el); return [c.textAlign, c.fontSize, c.paddingTop].join(' '); };
    const leer = v.firstElementChild, ruhig = form(leer);
    K('_aufbauen')(v, 0, 45, 10, true);
    const imAufbau = {bau:leer.classList.contains('bau'), form:form(leer)};
    K('_aufbauFertig()'); v.remove();
    return {ruhig, imAufbau};
  });
  ok(leerAufbau.imAufbau.bau && leerAufbau.ruhig === 'center 13px 48px' && leerAufbau.imAufbau.form === leerAufbau.ruhig,
     'der leere Zustand einer Ansicht steht auch während des Aufbaus mittig und in seiner Größe', JSON.stringify(leerAufbau));
  // Kein Teil mit eigener Ebene in einem runden Ausschnitt ohne eigenen
  // Stapel [§C43]. Das Emoji eines Gesichts lag mit z-index 2 und `filter`
  // im Kreis, der Kreis war kein eigener Stapel: lief irgendwo in Karte oder
  // Fenster eine Bewegung, legte Safari das Emoji auf eine eigene Ebene, die
  // der runde Rand von außen schneiden muss, und zeichnete sie manchmal gar
  // nicht — auf dem iPhone standen Gesichter als leere graue Kreise da.
  // Gesucht wird jedes Teil mit z-index oder `filter`, dessen nächster
  // runder Ausschnitt kein eigener Stapel ist, in jedem Reiter, im Feed, in
  // Stories jeder Art und den Blättern, mit Emoji als Gesichtern — die
  // Spieler hier tragen sonst Initialen.
  const ebenen = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const stapel = el => { const c = getComputedStyle(el);
      if(c.position === 'fixed' || c.position === 'sticky' || (c.position !== 'static' && c.zIndex !== 'auto')) return true;
      if(parseFloat(c.opacity) < 1 || c.transform !== 'none' || c.filter !== 'none' || c.isolation === 'isolate'
        || c.mixBlendMode !== 'normal' || c.clipPath !== 'none' || (c.webkitMaskImage && c.webkitMaskImage !== 'none')
        || /paint|strict|content/.test(c.contain) || /transform|opacity|filter/.test(c.willChange)) return true;
      const p = el.parentElement;
      return !!(p && c.zIndex !== 'auto' && /flex|grid/.test(getComputedStyle(p).display)); };
    const name = el => el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].slice(0, 2).join('.') : '');
    const funde = new Map(), schein = new Map();
    const suche = (wo, wurzel) => {
      for(const el of document.querySelectorAll(wurzel + ' *')){
        const c = getComputedStyle(el);
        // Ein Schein über `filter` auf einem Teil, das nicht in einer
        // Zeichnung liegt: Symbole der goldenen Auszeichnungen fehlten auf
        // dem iPhone oder kamen spät, die Sterne unter jedem Wappen ebenso.
        if(!(el instanceof SVGElement && el.ownerSVGElement) && /drop-shadow/.test(c.filter)){
          const k = name(el); schein.set(k, (schein.get(k) || []).concat(wo)); }
        if(c.display === 'none' || c.position === 'fixed') continue;
        const art = c.position !== 'static' && c.zIndex !== 'auto' && c.zIndex !== '0' ? 'z-index ' + c.zIndex
          : c.filter !== 'none' ? 'filter' : '';
        if(!art) continue;
        // Ein absolut gesetztes Teil schneidet erst sein umgebender Block.
        let block = c.position !== 'absolute', a = el.parentElement;
        while(a && a !== document.body){
          const ac = getComputedStyle(a);
          const hier = !block && (ac.position !== 'static' || ac.transform !== 'none');
          if(hier) block = true;
          const rund = ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].some(k => parseFloat(ac['border' + k + 'Radius']) > 0);
          if(block && (ac.overflowX !== 'visible' || ac.overflowY !== 'visible') && rund){
            if(!stapel(a)){ const k = art + ' ' + name(el) + ' in ' + name(a); funde.set(k, (funde.get(k) || []).concat(wo)); }
            break;
          }
          if(stapel(a)) break;
          a = a.parentElement;
        }
      }
    };
    // `invalidateCache` leert auch die Stories, und hier legt sie niemand neu
    // an: ohne sie stünde der Feed für die Prüfungen weiter unten leer.
    K('window.__stories = [_cache._stories, _cache._consolFrom, _cache._frischVon]');
    const pl = K('players'), vorher = pl.map(p => p.avatar_id);
    const EM = ['twoface', 'sloth', 'shark', 'unicorn', 'eagle', 'beer', 'eggplant', 'hedgehog', 'moai', 'wolf', 'wizard', 'panda'];
    pl.forEach((p, i) => { p.avatar_id = EM[i % EM.length]; });
    K('invalidateCache()');
    const zahl = {emoji:0, ansichten:0};
    const zaehle = w => { zahl.emoji += document.querySelectorAll(w + ' .av-emoji .em').length; zahl.ansichten++; };
    for(const [t, sub] of [['ranking'], ['positions'], ['awards', 'awards'], ['awards', 'rekorde'], ['awards', 'chronik'], ['teams'], ['history']]){
      K(`closeSheet(true); tab=${JSON.stringify(t)}; ${sub ? `awView=${JSON.stringify(sub)};` : ''} render()`); await bild();
      suche('Reiter ' + t + (sub ? ' ' + sub : ''), '#main'); zaehle('#main');
    }
    K(`_cache._stories=_buildStories().sort((a,b)=>new Date(b.when)-new Date(a.when));_cache._consolFrom=null;_cache._frischVon=null;'x'`);
    K('closeSheet(true); openNewsFeed(); _newsFeedRest()'); await bild();
    suche('Feed', '#sheet'); zaehle('#sheet');
    const je = {};
    const ids = JSON.parse(K(`JSON.stringify(getStoriesCache().map(s=>[s.id,(s.dataRef||{}).type]))`))
      .filter(([, typ]) => (je[typ] = (je[typ] || 0) + 1) <= 2).map(([id]) => id);
    for(const id of ids){
      K(`closeSheet(true); openNewsFeed(); openNewsDetail(${JSON.stringify(id)})`); await bild();
      suche('Story ' + id, '#nd'); zaehle('#nd');
      K('closeNewsDetail()');
    }
    await new Promise(r => setTimeout(r, 320));
    const P = n => JSON.stringify(pl.find(p => p.name === n).id);
    for(const [wo, auf] of [['Profil', 'showPlayer(' + P('Leon') + ')'], ['Duo', 'showTeam(' + P('Leon') + ',' + P('Maxi') + ')'],
        ['Partie', 'showMatchDetail(matches[matches.length-1].id)'], ['Vergleich', 'showH2H(' + P('Leon') + ',' + P('Martin') + ')'],
        ['Torjäger', "showAward('scorer')"], ['Woche', 'showPotwRecap({force:true})'], ['Saison', 'showSeasonRecap(seasons[2])'],
        ['Laufbahn', 'showLaufbahn(' + P('Maxi') + ')'], ['Positionsverlauf', 'showPositionHistory(seasons[3].id)'],
        ['Liga-Chronik', 'showLigaChronik()'], ['Rangsystem', 'showRangSystem()'], ['Bilanzen', 'showPlayerH2HList(' + P('Leon') + ')'],
        ['Auszeichnungen', 'showPlayerBadges(' + P('Jane') + ')'], ['Monatstafel', "showSeasonTable('2026-08')"],
        ['Rekord', 'showChronicle(CHRONICLES[0].id)'], ['Tag', 'showPotdRecap({force:true})'],
        ['Spieler bearbeiten', 'showEditPlayer(' + P('Leon') + ')']]){
      K('closeSheet(true); ' + auf); await bild();
      suche('Blatt ' + wo, '#sheet'); zaehle('#sheet');
    }
    K('closeSheet(true)');
    pl.forEach((p, i) => { p.avatar_id = vorher[i]; });
    K("invalidateCache(); [_cache._stories, _cache._consolFrom, _cache._frischVon] = window.__stories; delete window.__stories;"
      + " tab='ranking'; awView='awards'; render()");
    return {zahl, stories:ids.length, funde:[...funde].map(([k, w]) => k + ' (' + w.length + '×, ' + w.slice(0, 2).join(', ') + ')'),
      schein:[...schein].map(([k, w]) => k + ' (' + w.slice(0, 2).join(', ') + ')')};
  });
  ok(ebenen.funde.length === 0 && ebenen.zahl.emoji > 300 && ebenen.stories >= 12,
     'kein Teil mit z-index oder Filter liegt in einem runden Ausschnitt ohne eigenen Stapel — in jedem Reiter, im Feed, in Stories jeder Art und den Blättern, mit Emoji als Gesichtern',
     JSON.stringify(ebenen.zahl) + ' ' + ebenen.stories + ' Stories | ' + ebenen.funde.slice(0, 6).join(' | '));
  ok(ebenen.schein.length === 0 && ebenen.zahl.ansichten > 30,
     'kein Symbol, Emoji oder Zeichen trägt seinen Schein über filter — ein Lichthof, ein Text- oder Kastenschatten statt dessen',
     ebenen.schein.slice(0, 6).join(' | '));
  // Die Bewegung der Ranglisten wird an der Liga eines Spielers gemessen,
  // der die Erklärkarten schon geschlossen hat [§C27]: offen schiebt die
  // Karte oben das Podest bei 844 px Höhe unter den Rand, und Licht gibt es
  // nur für Plätze ganz im Bild. Danach stehen die Karten wieder offen.
  await page.evaluate(() => window.__k.eval("Object.values(ERKLAERKARTEN).forEach(k => hinweiseWeg().add(k[1])); render()"));
  // Der Verlauf bleibt ruhig [§C43]: über die Leiste betreten und beim
  // Wählen eines Spielers baut sich nichts auf, und kein Licht fährt. Die
  // Liga danach baut sich wie immer auf — so zählt die Prüfung überhaupt.
  const verlaufRuhig = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const zaehl = () => document.querySelectorAll('#main .bau, #main .kl, #main .kl-schein, #main .glanz-einmal').length;
    K("closeSheet(true);tab='ranking';period='season';histFilter='all';_histPage=0;render()"); await bild(); await warte(300);
    K('_podestZuletzt.clear()');
    document.querySelector('[data-nav="history"]').click(); await warte(80); await bild();
    const out = {tab:K('tab'), betreten:zaehl(), zeilen:document.querySelectorAll('#main .mlist > .mrow').length};
    const wahl = document.getElementById('histSel');
    if(wahl){ wahl.value = wahl.options[1].value; wahl.dispatchEvent(new Event('change')); await warte(80); await bild(); }
    out.gewaehlt = !!wahl && K('histFilter') !== 'all' && document.getElementById('main')._renderTab === 'history';
    out.filter = zaehl();
    K("histFilter='all';_histPage=0"); K('_podestZuletzt.clear()');
    document.querySelector('[data-nav="ranking"]').click(); await warte(80); await bild();
    out.liga = zaehl();
    await warte(5200);
    return out;
  });
  ok(verlaufRuhig.tab === 'history' && verlaufRuhig.zeilen > 0 && verlaufRuhig.betreten === 0 && verlaufRuhig.gewaehlt
     && verlaufRuhig.filter === 0 && verlaufRuhig.liga > 0,
     'der Verlauf baut sich nicht auf und trägt kein Licht, auch nicht beim Wählen eines Spielers', JSON.stringify(verlaufRuhig));
  // Rechnet ein Reiter lange, antwortet die Leiste trotzdem sofort: der
  // Schlitten fährt, bevor gerechnet ist; nach 90 ms dunkelt der Schleier
  // den alten Reiter ab. Steht der neue, ist er fort [§C43]. Eine Linie
  // unter der Kopfleiste lief bei jedem Öffnen und Wechsel und sagte nichts,
  // was der Punkt oben links nicht sagt: gemessen wird jedes flache, breite
  // Teil in der Kopfleiste, gleich wie es heißt, auch während Daten kommen.
  const bruecke = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    K("closeSheet(true);tab='ranking';period='season';render()"); await bild(); await warte(400);
    K("window.__r0 = render; render = function(){ const t = performance.now(); while(performance.now() - t < 300){} return window.__r0.apply(this, arguments); }; 0");
    const sl = document.querySelector('.botnav .nav-schlitten') || document.createElement('i'), vor = sl.style.transform;
    document.querySelector('[data-nav="teams"]').click();
    const verzug = sel => { const e = document.querySelector(sel); return e ? e.getAnimations().map(a => a.effect.getTiming().delay) : []; };
    const leiste = document.querySelector('.appbar');
    const linien = () => [...leiste.querySelectorAll('*')].filter(e => e.offsetWidth > leiste.offsetWidth / 2 && e.offsetHeight > 0 && e.offsetHeight <= 4).length;
    const sofort = {schlitten:sl.style.transform !== vor && sl.getAnimations().length > 0,
      schleier:verzug('.reiter-schleier'), linie:linien(), alt:document.getElementById('main')._renderTab};
    await warte(800); await bild();
    const danach = {neu:document.getElementById('main')._renderTab,
      schleier:(e => e ? getComputedStyle(e).opacity : 'fehlt')(document.querySelector('.reiter-schleier')),
      linie:linien()};
    K('render = window.__r0; 0');
    K("setConn('lädt', 'load'); 0"); danach.laden = linien(); K("setConn('verbunden', 'ok'); 0");
    K("tab='ranking';render()"); await bild();
    return {sofort, danach};
  });
  ok(bruecke.sofort.schlitten && bruecke.sofort.alt === 'ranking' && bruecke.sofort.schleier.join() === '90' && bruecke.sofort.linie === 0,
     'rechnet ein Reiter lange, fährt der Schlitten sofort, der Schleier überbrückt, und unter der Kopfleiste läuft keine Linie', JSON.stringify(bruecke.sofort));
  ok(bruecke.danach.neu === 'teams' && bruecke.danach.schleier === '0' && bruecke.danach.linie === 0 && bruecke.danach.laden === 0,
     'steht der neue Reiter, ist der Schleier fort, und auch während Daten kommen, läuft keine Linie', JSON.stringify(bruecke.danach));
  // Der Schlitten des Wählers fährt los, bevor gerechnet ist; nach dem
  // Neuzeichnen fährt der neue dort weiter, wo der alte war — nicht von
  // vorn und nicht gleich am Ziel.
  const weiter = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const warte = ms => new Promise(r => setTimeout(r, ms));
    K("closeSheet(true);tab='ranking';period='season';ligaSeasonId=null;render()"); await warte(400);
    K("window.__r0 = render; render = function(){ const t = performance.now(); while(performance.now() - t < 100){} const r = window.__r0.apply(this, arguments);"
      + " window.__fahrt = document.querySelector('#main .ui-switch').getAnimations({subtree:true}).filter(a => a.transitionProperty === 'transform').map(a => Math.round(a.currentTime)); return r; }; 0");
    const t0 = performance.now();
    document.querySelector('#main [data-period="all"]').click();
    await warte(400);
    K('render = window.__r0; 0');
    const fahrt = window.__fahrt || [];
    K("period='season';render()");
    return {fahrt, bis:Math.round(performance.now() - t0)};
  });
  // Ein Wechsel im Reiter — Zeitraum, Saison, Spieler oder Duos, Awards,
  // Rekorde oder Chronik — antwortet wie die Leiste [§C43]: der getippte
  // Knopf ist gewählt, bevor gerechnet ist, und der Schleier beginnt unter
  // dem Wähler. Überschrift und Wähler stehen, was darunter neu ist, baut
  // sich auf — auch in einer vergangenen Saison, deren Rahmen keinen Kasten
  // hat, und in den Rekorden Karte für Karte. Licht im Metall der neuen
  // Liste, eines je Platz: das alte wandert nicht mit. Dieselbe Wahl noch
  // einmal und neue Daten bauen nichts auf; dieselbe Ansicht glänzt erst
  // nach der Pause wieder.
  // Hoch genug für die dritte Zeile: Licht gibt es nur für das, was man sieht.
  await page.setViewportSize({width:360, height:900});
  const innen = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const tippe = async sel => { const b = document.querySelector('#main ' + sel); b.click(); await warte(80); await bild(); return b; };
    const bau = () => document.querySelectorAll('#main .bau').length;
    const wahlBau = () => document.querySelectorAll('#main :is(.view-head, .ui-switch, .ui-tabs, .saisonwahl):is(.bau, .bau *)').length;
    const metall = () => [...document.querySelectorAll('#main .rlist > .rrow > .kl')]
      .map(k => (k.className.match(/kl-(gold|silber|bronze)/) || [, '?'])[1]).join(' ');
    const out = {};
    K("closeSheet(true);tab='ranking';period='week';ligaSicht='spieler';ligaSeasonId=null;render();_podestZuletzt.clear()");
    await bild(); await warte(300);
    // Die Saison leuchtet noch, wenn die Woche kommt.
    await tippe('[data-period="season"]'); await warte(500);
    const woche = document.querySelector('#main [data-period="week"]'), unten = woche.parentElement.getBoundingClientRect().bottom;
    woche.click();
    out.sofort = woche.isConnected && woche.classList.contains('on')
      && woche.parentElement.querySelectorAll(':scope > .on').length === 1;
    out.schleier = parseFloat((document.querySelector('.reiter-schleier') || {style:{}}).style.top) - unten;
    await warte(80); await bild();
    out.woche = {teile:bau(), wahl:wahlBau(), metall:metall(),
      je:[...document.querySelectorAll('#main .rlist > .rrow')].slice(0, 3).map(z => z.querySelectorAll(':scope > .kl').length).join(),
      alle:document.querySelectorAll('#main .kl').length};
    await warte(1700);
    await tippe('[data-period="week"]');
    out.nochmal = bau();
    K('invalidateCache(LADEN_TOEPFE); render()');
    out.daten = bau();
    // Ein Klick auf einen Wählerknopf gilt nur für diesen Klick: ein späterer
    // Wechsel ohne Klick schaltet ihn nicht um.
    const tag = document.querySelector('#main [data-period="day"]'), h = tag.onclick;
    tag.onclick = null; tag.click(); tag.onclick = h; await warte(10);
    K('_renderNachEingabe()');
    out.alterKnopf = tag.classList.contains('on');
    await warte(80); await bild(); await warte(1700);
    await tippe('[data-period="season"]'); await warte(1700);
    await tippe('#ligaSeasonPicker [data-saisonwahl]:not(.on)');
    out.geschichte = {teile:document.querySelectorAll('#main .geschichte > .bau, #main .geschichte .rlist > .bau').length, wahl:wahlBau()};
    await warte(1700);
    K("tab='awards';awView='awards';rekKammer='';render()"); await bild();
    await tippe('[data-awview="rekorde"]');
    out.rekorde = document.querySelectorAll('#main .rek-liste > .bau').length;
    await warte(1700);
    K("tab='ranking';period='season';ligaSeasonId=null;render()"); await bild();
    await tippe('[data-period="week"]');
    out.gleich = metall();
    await warte(1700);
    K('for(const [k, t] of _podestZuletzt) _podestZuletzt.set(k, t - 60000)');
    await tippe('[data-period="season"]'); await warte(300);
    await tippe('[data-period="week"]');
    out.spaeter = metall();
    await warte(5800);
    out.rest = document.querySelectorAll('#main .bau, #main .kl, #main .kl-schein, #main .glanz-einmal').length;
    K("period='season';render()"); await bild();
    return out;
  });  await page.setViewportSize({width:360, height:780});

  ok(weiter.fahrt.length > 0 && weiter.fahrt.every(t => t >= 80 && t < 300),
     'der Schlitten fährt über das Neuzeichnen hinweg weiter, statt neu anzufangen oder zu springen', JSON.stringify(weiter));
  ok(innen.sofort && innen.schleier >= 0 && innen.schleier < 12,
     'ein Wechsel im Reiter wählt den Knopf, bevor gerechnet ist, und der Schleier beginnt unter dem Wähler', JSON.stringify([innen.sofort, innen.schleier]));
  ok(innen.woche.teile >= 5 && innen.woche.wahl === 0 && innen.woche.metall === 'gold silber bronze' && innen.woche.je === '1,1,1' && innen.woche.alle === 3,
     'die neue Liste baut sich unter dem stehenden Wähler auf, mit einem Licht je Platz im Metall', JSON.stringify(innen.woche));
  ok(innen.geschichte.teile >= 5 && innen.geschichte.wahl === 0 && innen.rekorde >= 3,
     'auch eine vergangene Saison und die Rekorde bauen sich Teil für Teil auf', JSON.stringify([innen.geschichte, innen.rekorde]));
  ok(innen.nochmal === 0 && innen.daten === 0, 'dieselbe Wahl noch einmal und neue Daten bauen nichts auf', JSON.stringify([innen.nochmal, innen.daten]));
  ok(innen.alterKnopf === false, 'ein Wechsel ohne Klick schaltet keinen früher geklickten Knopf um', String(innen.alterKnopf));
  ok(innen.gleich === '' && innen.spaeter === 'gold silber bronze' && innen.rest === 0,
     'dieselbe Ansicht glänzt erst nach der Pause wieder, und danach ist nichts übrig', JSON.stringify([innen.gleich, innen.spaeter, innen.rest]));
  // Blätter und Fenster [§C43]: ein Blatt kommt gestaffelt; im Feed fährt
  // beim Öffnen Licht um die ungelesenen Stories im Bild — innen, ohne die
  // Karte höher zu machen —, beim Filtern nicht noch einmal. Was ein Blatt
  // verdeckt, steht still und läuft danach weiter. Story und Auszeichnung
  // öffnen mit Licht an ihrer Kante, das genau auf ihr liegt, ihnen nichts
  // zu scrollen gibt und beim Scrollen endet; geschlossen sind sie leer.
  const fenster = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const endlos = sel => document.getAnimations().filter(a => { const t = a.effect && a.effect.target;
      return t && t.closest && t.closest(sel) && a.effect.getTiming().iterations === Infinity; }).map(a => a.playState);
    const out = {};
    K("closeSheet(true); tab='awards'; awView='awards'; render()");
    await bild(); await warte(200);
    out.vorher = endlos('#main');
    K('openNewsFeed()'); await bild();
    out.staffel = [...document.querySelectorAll('#sheet .staffel-k')].map(e => e.style.animationDelay).join();
    await bild();
    // Die Karten kommen selbst, hinter dem Kopf und keine zweimal: die Liste
    // darum blendet nicht noch einmal mit.
    out.karten = [...document.querySelectorAll('#sheet .nf-liste .leb-da')].map(e => parseFloat(e.style.getPropertyValue('--leb-v')));
    await warte(450);
    out.verdeckt = endlos('#main');
    // Das Licht kommt 280 ms nach dem Öffnen mit dem nächsten Bild; auf einem
    // ausgelasteten Rechner war es nach den 450 ms noch nicht da.
    for(let i = 0; i < 20 && !document.querySelector('#sheet .nf-card > .kl'); i++) await warte(50);
    const karten = [...document.querySelectorAll('#sheet .nf-card')].filter(k => k.querySelector(':scope > .kl'));
    out.feed = {licht:karten.length, story:karten.every(k => k.querySelector(':scope > .kl').matches('.kl-story.kl-innen') && !k.matches('.read')),
      imBild:karten.every(k => { const r = k.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }),
      hoehe:karten.every(k => { const h = k.offsetHeight, w = [...k.querySelectorAll(':scope > .kl, :scope > .kl-schein')];
        w.forEach(e => e.remove()); const ohne = k.offsetHeight; w.forEach(e => k.appendChild(e)); return h === ohne; })};
    const chip = document.querySelector('#sheet .nf-chips button[data-f]:not(.on)');
    if(chip){ chip.click(); await warte(450); }
    out.filter = document.querySelectorAll('#sheet .kl').length;
    K("_newsFeedFilter = 'all'");
    const sid = (document.querySelector('#sheet [data-sid]') || {dataset:{}}).dataset.sid;
    K(`openNewsDetail(${JSON.stringify(sid)})`); await warte(300);
    const nd = document.getElementById('nd'), ring = nd.querySelector(':scope > .kl');
    const r = nd.getBoundingClientRect(), kr = ring ? ring.getBoundingClientRect() : {left:0, top:0, width:0, height:0};
    out.story = {licht:!!ring && ring.matches('.kl-story.kl-innen'), deckt:Math.abs(kr.left - r.left) <= 1.5 && Math.abs(kr.width - r.width) <= 3
      && Math.abs(kr.height - r.height) <= 3,
      scroll:(() => { const mit = nd.scrollHeight, w = [...nd.querySelectorAll(':scope > .kl, :scope > .kl-schein')];
        w.forEach(e => e.remove()); const ohne = nd.scrollHeight; w.forEach(e => nd.appendChild(e)); return mit === ohne; })(),
      feedLicht:document.querySelectorAll('#sheet .kl').length};
    nd.dispatchEvent(new Event('scroll'));
    out.story.nachScroll = nd.querySelectorAll(':scope > .kl').length;
    K('closeNewsDetail()'); await warte(320);
    out.story.leer = nd.innerHTML === '';
    K('closeSheet(true)'); await bild();
    out.nachher = endlos('#main');
    // Wechselt unter dem Blatt eine Klasse, läuft danach die neue Bewegung,
    // nicht die alte daneben.
    const puls = () => document.getAnimations().filter(a => a.effect.target.id === 'connDot' && a.animationName === 'pulse').map(a => a.playState);
    const punkt = document.getElementById('connDot'), klasse = punkt.className;
    punkt.className = 'dot load'; K('showPlayer(players[0].id)'); await warte(350);
    punkt.className = 'dot ok'; await bild(); punkt.className = 'dot load'; await bild();
    K('closeSheet(true)'); await bild();
    out.puls = puls();
    punkt.className = 'dot ok'; await bild();
    out.pulsOk = puls();
    punkt.className = klasse;
    const bid = K('BADGES[0].id');
    K(`showBadgePopover(${JSON.stringify(bid)}, players[0].id)`); await warte(300);
    const bp = document.getElementById('bp');
    out.bp = {licht:!!bp.querySelector(':scope > .kl.kl-weiss.kl-innen')};
    K('closeBadgePopover()'); await warte(320);
    out.bp.leer = bp.innerHTML === '';
    K("tab='ranking'; render()"); await bild();
    return out;
  });
  ok(fenster.staffel === '0ms' && fenster.karten.length > 1 && fenster.karten.every((v, i, l) => !i || v - l[i - 1] === 48) && fenster.feed.licht >= 1 && fenster.feed.licht <= 6 && fenster.feed.story && fenster.feed.imBild && fenster.feed.hoehe,
     'der Feed kommt gestaffelt, mit Licht in ihrer Farbe um die ungelesenen Stories im Bild, ohne eine Karte höher zu machen', JSON.stringify(fenster));
  ok(fenster.filter === 0, 'beim Filtern im offenen Feed fährt kein Licht noch einmal', String(fenster.filter));
  ok(fenster.vorher.includes('running') && fenster.verdeckt.length && fenster.verdeckt.every(x => x === 'paused') && fenster.nachher.every(x => x === 'running'),
     'was das Blatt verdeckt, steht still, und danach läuft es weiter', JSON.stringify([fenster.vorher, fenster.verdeckt, fenster.nachher]));
  ok(fenster.puls.join() === 'running' && fenster.pulsOk.length === 0,
     'wechselt darunter eine Klasse, läuft danach die neue Bewegung allein, und ohne ihre Regel keine', JSON.stringify([fenster.puls, fenster.pulsOk]));
  ok(fenster.story.licht && fenster.story.deckt && fenster.story.scroll && fenster.story.feedLicht === 0 && fenster.story.nachScroll === 0
     && fenster.story.leer && fenster.bp.licht && fenster.bp.leer,
     'Story und Auszeichnung öffnen mit Licht genau an ihrer Kante, das beim Scrollen endet, und sind geschlossen leer', JSON.stringify([fenster.story, fenster.bp]));
  // Im laufenden Betrieb zieht alle 7 bis 12 s eine leise, langsame Linie
  // um etwas, das zählt [§C43]: eine Runde in 6,5 s, ohne Rahmen, reihum
  // die Karten des offenen Reiters, die Pille „News“ (nur mit Ungelesenem),
  // „Match eintragen“ und das Zeichen der Liga — nie zweimal dasselbe
  // hintereinander, eine Karte nur ganz im Bild, und verlässt sie es, endet
  // ihr Licht. Auch gleich nach einer Berührung; nicht, solange anderes
  // Licht läuft, nicht unter einem Blatt, nicht bei Bewegungsruhe.
  const leiseLauf = async () => page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const weg = () => document.querySelectorAll('.kl, .kl-schein, .glanz-einmal').forEach(e => e.remove());
    const KARTEN = '.rlist > .rrow.top1, .rlist > .rrow.top2, .rlist > .rrow.top3';
    const name = el => el.matches(KARTEN) ? 'top' + (el.matches('.top1') ? 1 : el.matches('.top2') ? 2 : 3)
      : el.id === 'newsBtn' ? 'news' : el.id === 'fab' ? 'knopf' : el.matches('.logo-mark') ? 'zeichen' : el.className;
    K("closeSheet(true); tab='ranking'; ligaSicht='spieler'; period='season'; ligaSeasonId=null; render(); _aufbauFertig()"); await bild();
    const btn = document.getElementById('newsBtn'), zahl = document.getElementById('newsBtnBadge'), fab = document.getElementById('fab');
    const vorher = [btn.className, zahl.getAttribute('style'), fab.getAttribute('style')];
    btn.classList.remove('wartet'); zahl.style.display = ''; fab.style.display = '';
    weg(); K('_leiseSchritt = 0; _leiseKarte = 0; _leiseZuletzt = null');
    const st = window.setTimeout, ende = [];
    window.setTimeout = (f, ms) => { ende.push(ms); return st(f, ms); };
    const ring = K('_leisesLicht()'), out = {};
    window.setTimeout = st;
    if(ring){
      const r = ring.parentElement.getBoundingClientRect(), i = getComputedStyle(ring.querySelector('i'));
      out.ziel = name(ring.parentElement);
      out.imBild = r.top >= 0 && r.bottom <= innerHeight - 90;
      out.leise = ring.matches('.kl-leise') && i.animationName === 'klLeise' && i.animationDuration === '6.5s'
        && getComputedStyle(ring, '::after').animationName === 'none' && ende.includes(6620);
    }
    out.licht = !!ring;
    out.zweites = !!K('_leisesLicht()');
    // Verlässt die Karte das Bild, endet ihr Licht.
    if(ring){
      const karte = ring.parentElement;
      window.scrollTo(0, scrollY + karte.getBoundingClientRect().bottom + 40); await bild(); await bild();
      out.ausDemBild = karte.getBoundingClientRect().bottom < 0 && !karte.querySelector(':scope > .kl, :scope > .kl-schein');
      window.scrollTo(0, 0); await bild();
    }
    // Reihum: jedes Ziel kommt vor, keines zweimal hintereinander.
    const folge = n => { const f = []; for(let i = 0; i < n; i++){ weg(); const k = K('_leisesLicht()'); f.push(k ? name(k.parentElement) : null); } return f; };
    out.folge = folge(14);
    zahl.style.display = 'none';
    out.ohneNeues = folge(14);
    zahl.style.display = '';
    // Ist Platz 1 oben angeschnitten, nimmt es ihn nie.
    const eins = document.querySelector('#main .rlist > .rrow.top1');
    window.scrollTo(0, scrollY + eins.getBoundingClientRect().top + 20); await bild();
    out.angeschnitten = [];
    for(let i = 0; i < 14; i++){
      weg(); const k = K('_leisesLicht()');
      if(k && k.parentElement.matches(KARTEN)){ const r = k.parentElement.getBoundingClientRect(); out.angeschnitten.push(r.top >= 0 && r.bottom <= innerHeight - 90); }
    }
    window.scrollTo(0, 0); await bild();
    // Gleich nach einer Berührung und beim Scrollen: es wartet nicht.
    weg();
    document.dispatchEvent(new Event('pointerdown')); document.dispatchEvent(new Event('scroll'));
    out.bedient = !!K('_leisesLicht()');
    // Die Karte kommt aus dem offenen Reiter und seiner Ansicht.
    out.ansichten = {};
    for(const [n, code] of [['duos', "tab='ranking'; ligaSicht='duos'"], ['positionen', "ligaSicht='spieler'; tab='positions'"],
        ['teams', "tab='teams'"], ['awards', "tab='awards'; awView='awards'"], ['rekorde', "tab='awards'; awView='rekorde'"],
        ['chronik', "tab='awards'; awView='chronik'"], ['verlauf', "tab='history'"]]){
      K(code + '; render(); _aufbauFertig()'); await bild();
      weg(); K('_leiseSchritt = 0; _leiseKarte = 0; _leiseZuletzt = null');
      const k = K('_leisesLicht()'), z = k && k.parentElement;
      out.ansichten[n] = !z ? null : z.closest('#main > .view') ? z.className.split(' ').slice(0, 3).join('.') : name(z);
    }
    K("tab='awards'; awView='awards'; tab='ranking'; render(); _aufbauFertig()"); await bild();
    weg();
    K("showPlayer(players[0].id)"); await bild();
    out.blatt = !!K('_leisesLicht()');
    K('closeSheet(true)'); await bild();
    const zeiten = [];
    window.setTimeout = (f, ms) => { zeiten.push(ms); return 0; };
    for(let i = 0; i < 20; i++) K('_leisePlanen()');
    K('_leisePlanen(true)');
    window.setTimeout = st;
    out.plan = [Math.min(...zeiten.slice(0, 20)), Math.max(...zeiten.slice(0, 20)), zeiten[20]];
    weg();
    btn.className = vorher[0];
    [[zahl, vorher[1]], [fab, vorher[2]]].forEach(([el, v]) => v === null ? el.removeAttribute('style') : el.setAttribute('style', v));
    return out;
  });
  const leise = await leiseLauf();
  const nachbar = f => f.every((x, i) => !i || x !== f[i - 1]);
  ok(leise.licht && /^top[123]$/.test(leise.ziel) && leise.imBild && leise.leise,
     'im laufenden Betrieb zieht eine leise, langsame Linie um eine Karte, die zählt und ganz im Bild steht', JSON.stringify(leise));
  ok(leise.ausDemBild, 'verlässt die Karte das Bild, endet ihr Licht', JSON.stringify(leise));
  ok(leise.folge.every(Boolean) && ['top1', 'top2', 'top3', 'news', 'knopf', 'zeichen'].every(z => leise.folge.includes(z)) && nachbar(leise.folge)
     && leise.ohneNeues.every(Boolean) && !leise.ohneNeues.includes('news') && nachbar(leise.ohneNeues),
     'die Linie wechselt reihum zwischen den Plätzen, der Pille mit Neuem, dem Knopf und dem Zeichen, nie zweimal dasselbe hintereinander', JSON.stringify([leise.folge, leise.ohneNeues]));
  ok(leise.angeschnitten.length >= 4 && leise.angeschnitten.every(Boolean),
     'eine Karte, die angeschnitten ist, bekommt kein leises Licht', JSON.stringify(leise.angeschnitten));
  const an = leise.ansichten || {};
  ok(/^rrow\.duo\.top1$/.test(an.duos) && /^rrow\.top1/.test(an.positionen) && /tm-top/.test(an.teams) && /^pod-karte/.test(an.awards)
     && /^rek(-besitz)?\b/.test(an.rekorde) && ['news', 'knopf', 'zeichen'].includes(an.chronik) && an.verlauf === null,
     'die Karte des leisen Lichts kommt aus dem offenen Reiter und seiner Ansicht', JSON.stringify(an));
  ok(!leise.zweites && leise.bedient && !leise.blatt && leise.plan[0] >= 7000 && leise.plan[1] <= 12000 && leise.plan[2] === 2000,
     'auch gleich nach einer Berührung, nicht neben anderem Licht, nicht unter einem Blatt, alle 7 bis 12 s und nach einem ausgesetzten Versuch nach 2 s', JSON.stringify(leise));
  await page.evaluate(() => window.__k.eval("hinweiseWeg().clear(); render()"));
  // Jeder Reiter und Unterreiter trägt das „?" und seine Erklärkarte
  // [§C27]; das „?" öffnet ein Blatt. War die Karte der einzige Inhalt einer
  // leeren Ansicht, steht nach dem Schließen deren Zeile da, keine leere
  // Fläche.
  const hilfe = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const fehlt = [];
    for(const [t, sub] of [['ranking'], ['positions'], ['awards', 'awards'], ['awards', 'rekorde'], ['awards', 'chronik'], ['teams'], ['history'], ['match']]){
      K(`closeSheet(true); tab=${JSON.stringify(t)}; ${sub ? `awView=${JSON.stringify(sub)};` : ''} render()`);
      const knopf = document.querySelector('#main .view-head [data-hilfe]'), karte = document.querySelector('#main .erklaer .ek-zu');
      if(!knopf || !karte) { fehlt.push(t + (sub ? ' ' + sub : '') + (knopf ? '' : ' ohne ?') + (karte ? '' : ' ohne Karte')); continue; }
      // `vs` und `vs-*` hängt nur die Vorstellung eines Rückblicks an
      // [§C43]; trägt ein Bauteil denselben Namen, greifen ihre Regeln auf
      // ihn — der Kopf der Erklärkarte hieß `.vs-kopf`.
      const vs = '[class~="vs"], [class^="vs-"], [class*=" vs-"]';
      if(document.querySelector('#main ' + vs.replace(/, /g, ', #main '))) fehlt.push(t + ' trägt eine Klasse der Vorstellung');
      knopf.click();
      if(!document.querySelector('#sheet .pos-info p')) fehlt.push(t + ' öffnet kein Blatt');
    }
    K('closeSheet(true); showEditMatch(matches[matches.length - 1].id)');
    if(document.querySelector('#sheet [class~="vs"], #sheet [class^="vs-"], #sheet [class*=" vs-"]')) fehlt.push('Partie bearbeiten trägt eine Klasse der Vorstellung');
    K('closeSheet(true)');
    // `invalidateCache` leert auch die Stories; der Feed weiter unten braucht sie.
    K("window.__altPartien = matches; window.__altStories = [_cache._stories, _cache._consolFrom, _cache._frischVon]; matches = []; invalidateCache(); tab='history'; render()");
    const vor = !!document.querySelector('#main .erklaer') && !document.querySelector('#main > .view > .leerstand, #main .leerstand');
    document.querySelector('#main .erklaer [data-hinweis-zu]').click();
    await new Promise(r => setTimeout(r, 300));
    const nach = !document.querySelector('#main .erklaer') && /Noch keine Partien/.test((document.querySelector('#main .leerstand') || {}).textContent || '');
    K("matches = window.__altPartien; delete window.__altPartien; invalidateCache(); [_cache._stories, _cache._consolFrom, _cache._frischVon] = window.__altStories; delete window.__altStories; hinweiseWeg().clear(); _hinweiseSpeichern(); tab='ranking'; render()");
    return {fehlt, vor, nach};
  });
  ok(hilfe.fehlt.length === 0 && hilfe.vor && hilfe.nach,
     'jeder Reiter trägt das „?" mit seinem Blatt und eine Erklärkarte, ohne eine Klasse der Vorstellung; geschlossen lässt sie in einer leeren Ansicht deren Zeile stehen',
     JSON.stringify(hilfe));
  // Was endlos läuft und nicht im Bild steht, hält an [§C43], und läuft
  // weiter, wenn es hereinkommt: im Feed ganz unten stehen die Bewegungen
  // der Karten oben, wieder oben laufen sie; im Profil ebenso der Kopf.
  // Geschlossen bleibt nichts angehalten zurück.
  const sicht = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const bild = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const lage = sh => {
      const sc = [sh, ...sh.querySelectorAll('*')].find(e => e.scrollHeight > e.clientHeight + 50 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
      const q = sc.getBoundingClientRect(), oben = Math.max(0, q.top), unten = Math.min(innerHeight, q.bottom);
      const liste = document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.getTiming().iterations === Infinity && sh.contains(a.effect.target))
        .map(a => { const t = a.effect.target, r = t.getBoundingClientRect();
          // Was in einer Karte mit `content-visibility:auto` außerhalb des
          // Bilds liegt, rechnet der Browser selbst nicht, und was noch in
          // seiner Verzögerung steht, bewegt noch nichts: beides steht.
          const lauf = a.playState === 'running' && (!t.checkVisibility({contentVisibilityAuto:true})
            || a.effect.getComputedTiming().progress === null) ? 'paused' : a.playState;
          return {im:r.bottom > oben && r.top < unten && a.effect.getComputedTiming().progress !== null,
            weit:r.bottom < oben - 100 || r.top > unten + 100, lauf, name:a.animationName}; });
      return {sc, liste, im:liste.filter(x => x.im).map(x => x.lauf), weit:liste.filter(x => x.weit).map(x => x.lauf)};
    };
    // Der Beobachter meldet nach dem nächsten Bild, unter Last später:
    // gewartet wird, bis seine Meldungen da sind, höchstens 2 s.
    const rollen = async (sc, wo, sh) => {
      sc.scrollTop = wo === 'unten' ? sc.scrollHeight : 0; await warte(500); sc.scrollTop = wo === 'unten' ? sc.scrollHeight : 0;
      for(let i = 0; i < 20; i++){ await bild(); await warte(100); const l = lage(sh); if(l.weit.every(x => x === 'paused') && l.im.every(x => x === 'running')) break; }
    };
    const out = {};
    K("closeSheet(true); tab='ranking'; render(); _aufbauFertig(); openNewsFeed()"); await warte(900);
    let sh = document.querySelector('.sheet.show'), l = lage(sh);
    await rollen(l.sc, 'unten', sh); l = lage(sh);
    out.feedUnten = {im:l.im, weit:l.weit};
    await rollen(l.sc, 'oben', sh); l = lage(sh);
    out.feedOben = {im:l.im, weit:l.weit};
    K('closeSheet(true)'); await warte(500);
    out.feedZu = [...document.querySelectorAll('.steht')].filter(e => e.isConnected).length;
    K('showPlayer(players[0].id)'); await warte(700);
    sh = document.querySelector('.sheet.show'); l = lage(sh);
    await rollen(l.sc, 'unten', sh); l = lage(sh);
    out.profilUnten = {im:l.im, weit:l.weit, namen:l.liste.filter(x => x.weit).map(x => x.name)};
    await rollen(l.sc, 'oben', sh); l = lage(sh);
    out.profilOben = {im:l.im, weit:l.weit};
    K('closeSheet(true)'); await warte(500);
    out.profilZu = [...document.querySelectorAll('.steht')].filter(e => e.isConnected).length;
    return out;
  });
  const nurSo = (x, w) => x.length > 0 && x.every(y => y === w);
  ok(nurSo(sicht.feedUnten.weit, 'paused') && sicht.feedUnten.weit.length >= 3 && sicht.feedUnten.im.every(y => y === 'running')
     && nurSo(sicht.feedOben.im, 'running') && sicht.feedOben.weit.every(y => y === 'paused') && sicht.feedZu === 0,
     'im Feed steht, was endlos läuft und nicht im Bild ist, und läuft wieder, wenn es hereinkommt', JSON.stringify(sicht));
  ok(nurSo(sicht.profilUnten.weit, 'paused') && nurSo(sicht.profilOben.im, 'running') && sicht.profilZu === 0,
     'im Profil ebenso: der Kopf steht, wenn er aus dem Bild ist', JSON.stringify(sicht));
  // Safari meldet SVG-Inhalt dem IntersectionObserver nie als sichtbar. Ein
  // Beobachter an den Pfaden des Feuers hielt es dort für immer an, im
  // Profilkopf wie in der Rangliste [§C43]. Nachgestellt in einer zweiten
  // Seite, deren Beobachter sich so verhält: das Feuer läuft trotzdem, und
  // beobachtet wird nie ein Element in einem SVG.
  {
    const safari = await browser.newPage({viewport: {width: 390, height: 844}});
    await safari.setContent('<!doctype html><html><head><meta charset="utf-8">' + styles + '</head>' + bodyHtml + '</body></html>');
    await safari.addScriptTag({content: BOOT});
    await safari.addScriptTag({content: `(() => {
      const IO = window.IntersectionObserver;
      window.IntersectionObserver = class extends IO {
        constructor(cb, o){ super((es, ob) => cb(es.map(e => e.target instanceof SVGElement && e.target.ownerSVGElement
          ? {target:e.target, isIntersecting:false, intersectionRatio:0, boundingClientRect:e.boundingClientRect, time:e.time} : e), ob), o); }
      };
    })();`});
    await safari.addScriptTag({content: code});
    const feuer = await safari.evaluate(async ([P, M]) => {
      const K = window.__k.eval.bind(window.__k), warte = ms => new Promise(r => setTimeout(r, ms));
      K('players = ' + JSON.stringify(P) + '; matches = ' + JSON.stringify(M) + '; invalidateCache();'
        + 'const L = players[8], a = players.filter(p => p !== L).slice(0, 3), t0 = Date.now() - 3600e3;'
        + 'for(let i = 0; i < 8; i++) matches.push({id:"sx" + i, a1:L.id, a2:a[0].id, b1:a[1].id, b2:a[2].id,'
        + ' a1_pos:"atk", a2_pos:"def", b1_pos:"atk", b2_pos:"def", score_a:10, score_b:3, winner:"A", exp_a:.5,'
        + ' created_at:new Date(t0 + i * 60e3).toISOString(), deltas:{}});'
        + 'invalidateCache(); tab = "ranking"; render(); showPlayer(L.id); 0');
      await warte(1500);
      const sh = document.querySelector('.sheet.show');
      const bilder = sh ? [...sh.querySelectorAll('.zn-fx .zf')] : [];
      return {serie:K('playerStats(players[8].id).curStreak'), bilder:bilder.length,
        laufen:bilder.map(b => b.getAnimations().map(x => x.playState).join()),
        svgBeobachtet:[...K('_sichtGruppen').keys()].filter(w => w instanceof SVGElement).length};
    }, [PLAYERS, MATCHES]);
    ok(feuer.serie >= 3 && feuer.bilder >= 2 && feuer.laufen.every(x => x === 'running') && feuer.svgBeobachtet === 0,
       'auch mit dem Beobachter von Safari läuft das Feuer im Profilkopf, und kein SVG-Inhalt wird beobachtet', JSON.stringify(feuer));
    await safari.close();
  }
  await page.emulateMedia({reducedMotion: 'reduce'});
  const leiseRuhig = await leiseLauf();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(!leiseRuhig.licht, 'bei Bewegungsruhe kein leises Licht', JSON.stringify(leiseRuhig));
  {
    await K("closeSheet(true);tab='ranking';period='season';render()");
    await page.waitForTimeout(1200);
    // Gemessen wird die Ruhe nach dem Öffnen, nicht das Öffnen selbst: der
    // Ring am Kreuz der Hinweiskarte endet nach gut einer Sekunde von selbst
    // [§C43], unter Last aber erst im Messfenster, und sein Ende zählte als
    // Arbeit der offenen Liga. Abgewartet wird nur, was von selbst endet.
    await page.evaluate(() => Promise.all(document.getAnimations()
      .filter(x => isFinite(x.effect.getComputedTiming().endTime)).map(x => x.finished.catch(() => {}))));
    // Das leise Licht setzt nacheinander ein (09e-leben.js): gemessen wird,
    // wenn alles läuft.
    await page.waitForFunction(() => document.getAnimations().every(a => (a.currentTime || 0) >= a.effect.getComputedTiming().delay), null, {timeout:15000}).catch(() => {});
    await page.waitForTimeout(400);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Performance.enable');
    const metrik = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
    const a = await metrik(); await page.waitForTimeout(2500); const b = await metrik();
    const stil = b.RecalcStyleCount - a.RecalcStyleCount, lay = b.LayoutCount - a.LayoutCount;
    ok(stil === 0 && lay === 0, 'die offene Liga rechnet weder Stil noch Layout neu', stil + ' Stil, ' + lay + ' Layout in 2,5 s');
    await cdp.detach();
  }
  await page.emulateMedia({reducedMotion: 'reduce'});
  const meRuhig = await metallMess();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(meRuhig.stoss === 'none' && meRuhig.blatt === 'none/none' && meRuhig.metall === 3 && meRuhig.bewegtInListe.length === 0,
     'bei prefers-reduced-motion bewegt sich nichts, das Metall bleibt', JSON.stringify([meRuhig.stoss, meRuhig.blatt, meRuhig.metall, meRuhig.bewegtInListe]));

  console.log('\n═══ JEDER REITER BEI 360 PX ═══');
  await page.setViewportSize({width:360, height:780});
  // Gemessen bei 360 px, der schmalsten verbreiteten Breite: bei 390 passte
  // „Unaufhaltsam" gerade noch, bei 360 brach es mitten im Wort.
  await page.setViewportSize({width: 360, height: 780});
  const reiter = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const sichten = [
      ['Liga', "tab='ranking';period='season'"], ['Liga gesamt', "period='all'"],
      ['Liga gesamt Torbilanz', "rankMetric='goaldiff'"], ['Liga gesamt Siegquote', "rankMetric='winrate'"],
      ['Liga Woche', "rankMetric='elo';period='week'"], ['Liga Tag', "period='day'"],
      ['Positionen Sturm', "period='season';tab='positions';rankMetric='atk'"],
      ['Positionen Abwehr', "rankMetric='def'"],
      ['Awards', "tab='awards';awView='awards';awPeriod='season'"], ['Awards Woche', "awPeriod='week'"],
      ['Rekorde', "awPeriod='season';awView='rekorde'"], ['Chronik', "awView='chronik'"],
      ['Teams', "awView='awards';tab='teams'"], ['Teams Torbilanz', "teamSort='gd'"],
      ['Verlauf', "teamSort='wr';tab='history'"],
      ['Match', "tab='match'"], ['Einstellungen', "tab='settings'"]];
    const W = document.documentElement.clientWidth, out = [];
    for(const [name, setz] of sichten){
      K(setz + ';render()');
      await new Promise(r => requestAnimationFrame(r));
      const raus = [], schief = [];
      document.querySelectorAll('#main *').forEach(el => {
        const r = el.getBoundingClientRect();
        if(!r.width || !r.height) return;
        let p = el.parentElement, scroller = false;
        while(p && p.id !== 'main'){ const cs = getComputedStyle(p);
          if(/(auto|scroll|hidden|clip)/.test(cs.overflowX)){ scroller = true; break; } p = p.parentElement; }
        if(!scroller && (r.right > W + 1 || r.left < -1))
          raus.push(el.tagName.toLowerCase() + '.' + String(el.className).split(' ')[0] + ' bis ' + Math.round(r.right));
      });
      document.querySelectorAll('#main .av').forEach(av => {
        const t = [...av.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
        if(!t) return;
        const rg = document.createRange(); rg.selectNodeContents(t);
        const a = av.getBoundingClientRect(), b = rg.getBoundingClientRect();
        if(Math.abs((a.left+a.right)/2 - (b.left+b.right)/2) > 2.5
          || Math.abs((a.top+a.bottom)/2 - (b.top+b.bottom)/2) > 3)
          schief.push(t.textContent.trim());
      });
      const fab = document.getElementById('fab');
      // Eine Dezimalzahl trägt ein Komma [§C27] — „4.00 Gegentore" stand in
      // der Betonmauer, „Ø 8.8" in der Positionsliste. Ein Datum („26.08.")
      // und die Version fallen durch den Ausschluss nach der Zahl heraus.
      const punkt = (document.getElementById('main').innerText
        .match(/(^|[^\d.,])\d{1,3}\.\d{1,2}(?![\d.])/g) || []).map(x => x.trim());
      // Eine Bilanz bricht nicht um, und die Torzeile der Positionen wird
      // nicht abgeschnitten: gemessen stand „81–" über „40", und „Ø 8.8 T…"
      // endete mitten im Wort.
      const bruch = [...document.querySelectorAll('#main .rmeta > span:first-child')]
        .filter(e => { const rg = document.createRange(); rg.selectNodeContents(e);
          return new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size > 1; })
        .map(e => e.textContent);
      [...document.querySelectorAll('#main .rmeta-tore')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).forEach(e => bruch.push(e.textContent));
      // Ein Reiter, dessen Wort abgeschnitten ist, sagt nicht, wonach er
      // sortiert: in der Ewigen Tafel standen „Siegq…" und „Torbil…".
      [...document.querySelectorAll('#main .ui-tabs button, #main .ui-switch button')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).forEach(e => bruch.push('Reiter ' + e.textContent.trim()));
      // Ebenso der Name einer Award-Kachel: „Längste Siegesser…".
      [...document.querySelectorAll('#main .aw-t-lbl')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).forEach(e => bruch.push('Kachel ' + e.textContent.trim()));
      // Und kein Wort darin bricht mitten durch: `overflow-wrap` verhindert
      // den Überlauf, den die Zeile darüber misst, und brach dafür
      // „Unaufhaltsa|m" und „Unzertren|nlich" — ohne Trennstrich, weil das
      // Telefon nicht jede Sprache trennen kann.
      [...document.querySelectorAll('#main .aw-t-lbl')].forEach(e => {
        const t = e.firstChild; if(!t || t.nodeType !== 3) return;
        // Nach einem Bindestrich darf die Zeile umbrechen: „Underdog-|Held".
        let i = 0;
        t.textContent.split(/[ -]/).forEach(w => {
          const rg = document.createRange(); rg.setStart(t, i); rg.setEnd(t, i + w.length); i += w.length + 1;
          if(w && new Set([...rg.getClientRects()].map(r => Math.round(r.top))).size > 1) bruch.push('Kachel ' + w + ' bricht');
        });
      });
      // Und die Nebenwertungen der Liga: „Längste Siege…", „4× Player of t…".
      [...document.querySelectorAll('#main .wk-hl-label, #main .wk-hl-detail')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).forEach(e => bruch.push('Nebenwertung ' + e.textContent.trim()));
      // Die Zahl rechts einer Ranglistenzeile liegt neben der Zeile, nicht
      // über ihr: „Torbilanz je Partie" lag bei 360 px über der Siegquote.
      const deckt = [];
      document.querySelectorAll('#main .rrow').forEach(z => {
        const wert = z.querySelector('.rval, .tm-wert'), mitte = z.querySelector('.rmid, .tm-mitte');
        if(!wert || !mitte) return;
        const w = wert.getBoundingClientRect();
        [...mitte.querySelectorAll('*')].forEach(e => {
          const r = e.getBoundingClientRect();
          if(r.width && r.height && r.right > w.left + .5 && r.bottom > w.top && r.top < w.bottom)
            deckt.push((z.querySelector('.rname, .tm-name') || {}).textContent.trim() + ': ' + e.textContent.trim().slice(0, 12));
        });
      });
      out.push({name, bruch:bruch.slice(0,3), punkt:punkt.slice(0,3), raus:[...new Set(raus)].slice(0,4), schief:schief.slice(0,4), deckt:deckt.slice(0,3),
        fab: fab ? getComputedStyle(fab).display : ''});
    }
    K("tab='ranking';period='season';rankMetric='elo';awView='awards';render()");
    return out;
  });
  await page.setViewportSize({width: 390, height: 844});
  const reiterRaus = reiter.filter(r => r.raus.length);
  ok(reiterRaus.length === 0, 'kein Reiter läuft bei 360 px aus dem Bildschirm',
     reiterRaus.map(r => r.name + ': ' + r.raus.join(', ')).join(' | ') || reiter.length + ' Reiter');
  const reiterSchief = reiter.filter(r => r.schief.length);
  ok(reiterSchief.length === 0, 'jedes Gesicht trägt seine Initialen in der Mitte',
     reiterSchief.map(r => r.name + ': ' + r.schief.join(', ')).join(' | ') || 'alle mittig');
  const reiterDeckt = reiter.filter(r => r.deckt.length);
  ok(reiterDeckt.length === 0 && reiter.some(r => r.name === 'Liga gesamt Torbilanz'),
     'in keiner Ranglistenzeile liegt die Zahl rechts über der Zeile, auch nicht unter Torbilanz und Siegquote',
     reiterDeckt.map(r => r.name + ': ' + r.deckt.join(', ')).join(' | ') || reiter.length + ' Reiter');
  const reiterBruch = reiter.filter(r => r.bruch.length);
  ok(reiterBruch.length === 0 && reiter.some(r => r.name === 'Positionen Sturm'),
     'Bilanz, Torzeile, Reiter und Kachelnamen stehen ungekürzt auf einer Zeile',
     reiterBruch.map(r => r.name + ': ' + r.bruch.join(', ')).join(' | ') || 'alle einzeilig');
  // Dieselbe Frage für die Blätter, die Zahlen mit Nachkommastelle zeigen.
  let blattPunkt = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const P = n => JSON.stringify(K('(players.find(p=>p.name===' + JSON.stringify(n) + ')||{}).id'));
    const blaetter = [['Profil', 'showPlayer(' + P('Leon') + ')'],
      ['Duo', 'showTeam(' + P('Leon') + ',' + P('Maxi') + ')'],
      // Leo und Maxi haben zwei Aufstellungen, die nebeneinander stehen.
      ['Duo mit zwei Aufstellungen', 'showTeam(' + P('Leo') + ',' + P('Maxi') + ')'],
      ['Partie', 'showMatchDetail(matches[matches.length-1].id)'],
      ['Vergleich', 'showH2H(' + P('Leon') + ',' + P('Martin') + ')'],
      ['Torjäger', "showAward('scorer')"], ['Betonmauer', "showAward('concreteWall')"],
      ['Wochenkönig', "period='week';openTopList('periodKing')"],
      ['Woche', 'showPotwRecap({force:true})'], ['Saison', 'showSeasonRecap(seasons[2])'],
      ['Laufbahn', 'showLaufbahn(' + P('Maxi') + ')'], ['Feed', 'openNewsFeed(); _newsFeedRest()'],
      ['Positionsverlauf', 'showPositionHistory(seasons[3].id)'],
      ['Liga-Chronik', 'showLigaChronik()'], ['Rangsystem', 'showRangSystem()'],
      ['Bilanzen', 'showPlayerH2HList(' + P('Leon') + ')'],
      ['Saisons', 'showPlayerSeasons(' + P('Leon') + ')'],
      ['Regeln', 'showPrestigeRegeln(' + P('Leon') + ')'],
      ['Auszeichnungen', 'showPlayerBadges(' + P('Jane') + ')'],
      ['Monatstafel', "showSeasonTable('2026-08')"], ['Rekord', 'showChronicle(CHRONICLES[0].id)'],
      ['Tag', 'showPotdRecap({force:true})'],
      ['Spieler bearbeiten', 'showEditPlayer(' + P('Leon') + ')'],
      ['Partie bearbeiten', 'showEditMatch(matches[matches.length-1].id)'],
      ['Neuer Spieler', 'showAddPlayer()']];
    const gesicht = [];
    const rand = [];
    const out = [], woerter = [];
    // Dieselbe Sache heißt überall gleich, und niemand wird angesprochen:
    // „Siegrate" neben „Siegquote", „Mate" neben „Partner", „Winrate",
    // „Tordiff", „Head-to-Head", „Team-Sheet", ein „du" in den Einstellungen
    // und „zu 3. gehalten". Gesucht wird ein zweiter Name, ein Befehl und
    // Entwicklersprache, nicht Englisch: „Highlights", „Stats", „Peak",
    // „Performance" und „All-Time" standen hier, bis Englisch wieder als
    // Name erlaubt war (docs/gesetze/allgemein.md).
    // Groß und klein: `innerText` liefert die Schreibweise nach
    // `text-transform`, und „Bester Mate" steht dort als „BESTER MATE".
    // „Match" neben „Partie": der Liga-Kopf zählte „19 Matches", der Feed
    // erzählte von Partien. Ebenso „Spiele": das Profil zählte „431 Spiele",
    // der Vergleich „1 Spiele", die Positionen „Tore je Spiel".
    // Prozent steht mit Leerzeichen, wie im Feed und in der Chronik: Liga,
    // Awards, Profil und Duo schrieben „75%". Gelesen wird je Textknoten —
    // der Ring der Rollen setzt sein kleines Zeichen selbst daneben.
    // Das Hauptwort, nicht das Verb („spielen zu null"), und nicht die
    // Redensart „im Spiel bleiben": deshalb ohne das `i` von WORT.
    const SPIEL = /\b(Spiele|Spielen|SPIELE|SPIELEN|SPIEL)\b|(?<!im )\bSpiel\b/g;
    const prozentOhne = (wurzel, name) => {
      const tw = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
      for(let n = tw.nextNode(); n; n = tw.nextNode()){
        const m = n.nodeValue.match(/\d%/);
        if(m && n.parentElement && n.parentElement.closest('svg') == null) woerter.push(name + ': ' + n.nodeValue.trim().slice(0, 24));
      }
    };
    const WORT = /\b(Mate|Siegrate|Winrate|Tordiff|Head-to-Head|Sheet|Upset|Tippe|Tap|Update|Win-Rate|Savepoint|Backup|Match|Matches)\b|\bSp\.|(?<![A-Za-zÄÖÜäöüß])[TG] = als|(?<![\d,])1 (?:Niederlagen|Siege|Partien)\b|(?<![A-Za-zÄÖÜäöüß])(min|mind|max)\.\s|zu \d+\. gehalten|\b(?:du|dein\w*)\b(?=\s[a-zäöü])/gi;
    for(const [name, auf] of blaetter){
      try{ K('closeSheet(true)'); K(auf); }catch(e){ out.push(name + ': ' + e.message); continue; }
      await new Promise(r => requestAnimationFrame(r));
      const txt = document.getElementById('sheet').innerText;
      const m = (txt.match(/(^|[^\d.,])\d{1,3}\.\d{1,2}(?![\d.])/g) || []).map(x => x.trim());
      if(m.length) out.push(name + ': ' + m.slice(0,3).join(' '));
      (txt.match(WORT) || []).forEach(w => woerter.push(name + ': ' + w));
      (txt.match(SPIEL) || []).forEach(w => woerter.push(name + ': ' + w));
      prozentOhne(document.getElementById('sheet'), name);
      // Der Name in einer Award-Liste bricht um, statt zu enden: mit der
      // Schrift der App blieben einem Duo bei 360 px 125 px, und „Johannes &
      // Julian" stand als „Johannes & Jul…" da. Gefragt wird die Regel, nicht
      // die Breite — die Ersatzschrift des Prüflaufs ist schmaler.
      const nm = document.querySelector('#sheet .aw-li-name');
      if(nm && getComputedStyle(nm).textOverflow === 'ellipsis' && getComputedStyle(nm).whiteSpace === 'nowrap')
        rand.push(name + ': der Name der Liste kann mit „…" enden');
      // Keine zwei Beschriftungen einer Achse übereinander: am 26. standen
      // im Positionsverlauf „25" und „26" als „2526".
      const ticks = [...document.querySelectorAll('#sheet .posv-x-tick')].map(t => t.getBoundingClientRect());
      for(let i = 1; i < ticks.length; i++)
        if(ticks[i].left < ticks[i-1].right) rand.push(name + ': Achse überlappt');
      // Und nichts läuft über den Rand des Blatts: die Beziehungskarten im
      // Profil standen mit „Schwächster Partner" 19 px darüber hinaus, die
      // Kachel „Monatschroniken" der Laufbahn zog ihre Spalte auf.
      // Gemessen wird am Innenrand: das Blatt hat 20 px Rand, und eine Karte,
      // die in ihn hineinläuft, steht sichtbar schief neben den anderen.
      // Ein Gesicht hat eine Größe, auch ohne Wappen: unter 48 px kam es
      // nackt zurück, und das Duo einer Durststrecke stand als „LMA" da.
      // In einer Zeichnung wächst es herein: gemessen wird, wo es ankommt.
      document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
      document.querySelectorAll('#sheet .av').forEach(a => {
        if(!a.textContent.trim()) return;
        const r = a.getBoundingClientRect();
        if(r.width && (r.width < 16 || Math.abs(r.width - r.height) > 1))
          gesicht.push(name + ': ' + a.textContent.trim() + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      });
      const sh = document.getElementById('sheet'), sb = sh.getBoundingClientRect();
      // Der Feed reicht mit Absicht weiter: zwölf Pixel vor den Rand [§C33].
      const sr = {right: sb.right - (name === 'Feed' ? 12 : parseFloat(getComputedStyle(sh).paddingRight))};
      sh.querySelectorAll('*').forEach(el => {
        const r = el.getBoundingClientRect();
        if(!r.width || !r.height) return;
        let q = el.parentElement, scroller = false;
        // Ausgenommen ist, was ein Vorfahr abschneidet oder waagerecht
        // scrollt (Titelreihe, Karussell). Der senkrechte Scroller des
        // Blatts selbst zählt nicht, sonst wäre alles ausgenommen.
        while(q && q !== sh){ const ox = getComputedStyle(q).overflowX;
          if(/(hidden|clip)/.test(ox) || (/(auto|scroll)/.test(ox) && q.scrollHeight <= q.clientHeight + 1)){ scroller = true; break; }
          q = q.parentElement; }
        // Die Knöpfe zu den Kapiteln gehen bis an den Rand des Blatts: sie
        // haften oben und decken, was darunter durchläuft.
        if(!scroller && r.right > (el.matches('.rcp-weg') ? sb.right : sr.right) + 1) rand.push(name + ': ' + String(el.className).split(' ')[0] + ' +' + Math.round(r.right - sr.right));
      });
      // Und keine Schrift ist breiter als ihr Feld, wo ein Kasten sie
      // abschneidet: ein Wort bricht nicht um, und „Wiederholungstäter"
      // endete in seiner Karte als „Wiederholungstäte". Wer kürzen darf,
      // trägt „…".
      const tw = document.createTreeWalker(sh, NodeFilter.SHOW_TEXT);
      let tn;
      while((tn = tw.nextNode())){
        const el = tn.parentElement;
        if(!tn.textContent.trim() || !el || el.closest('svg')) continue;
        let kappe = null, frei = false;
        for(let q = el; q && q !== sh; q = q.parentElement){
          const cs = getComputedStyle(q);
          if(cs.textOverflow === 'ellipsis' || (/(auto|scroll)/.test(cs.overflowX) && q.scrollWidth > q.clientWidth + 1)){ frei = true; break; }
          if(/(hidden|clip)/.test(cs.overflowX)){ kappe = q; break; }
        }
        if(frei || !kappe) continue;
        const rg = document.createRange(); rg.selectNodeContents(tn);
        const rs = [...rg.getClientRects()].filter(r => r.width > 0.5);
        if(!rs.length) continue;
        const re = Math.max(...rs.map(r => r.right)), kr = kappe.getBoundingClientRect();
        if(re > kr.right + 1) rand.push(name + ': „' + tn.textContent.trim().slice(0, 24) + '" abgeschnitten');
      }
    }
    K('closeSheet(true)');
    for(const [name, setz] of [['Liga', "tab='ranking'"], ['Teams', "tab='teams'"],
        ['Awards', "tab='awards';awView='awards'"], ['Einstellungen', "tab='settings'"],
        ['Positionen', "tab='positions'"], ['Liga gesamt', "tab='ranking';period='all'"]]){
      K(setz + ';render()');
      (document.getElementById('main').innerText.match(WORT) || []).forEach(w => woerter.push(name + ': ' + w));
      (document.getElementById('main').innerText.match(SPIEL) || []).forEach(w => woerter.push(name + ': ' + w));
      prozentOhne(document.getElementById('main'), name);
    }
    K("tab='ranking';period='season';render()");
    return {out, woerter, rand:[...new Set(rand)].slice(0, 8), gesicht:[...new Set(gesicht)].slice(0, 6)};
  });
  ok(blattPunkt.gesicht.length === 0, 'jedes Gesicht in einem Blatt hat eine Größe und ist rund',
     blattPunkt.gesicht.join(' | ') || 'alle');
  ok(blattPunkt.rand.length === 0, 'kein Blatt läuft bei 360 px über seinen Rand',
     blattPunkt.rand.join(' | ') || 'alle innerhalb');
  const blattWort = blattPunkt.woerter;
  blattPunkt = blattPunkt.out;
  ok(blattWort.length === 0, 'dieselbe Sache heißt überall gleich, und niemand wird geduzt',
     [...new Set(blattWort)].join(' | ') || 'keine Abweichung');
  // ── Ein Kopf, ein Fuß [§C27] ──────────────────────────────────────
  // Blätter hatten fünf Köpfe, und geschlossen wurde nur durch Wischen oder
  // einen Knopf, den jedes Blatt selbst baute. Jedes Blatt mit Titel trägt
  // jetzt denselben Kopf aus Zeichenkachel, Titel und Unterzeile, jedes
  // Blatt den Knopf zum Schließen, und ein Fuß höchstens einen gefüllten
  // Knopf. Der Hinweis trägt seine Rolle, die Bestätigung nennt, was
  // verloren geht, und der zerstörende Knopf steht rechts.
  const kopfFuss = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const P = n => JSON.stringify(K('(players.find(p=>p.name===' + JSON.stringify(n) + ')||{}).id'));
    const mitKopf = [['Partie', 'showMatchDetail(matches[matches.length-1].id)'],
      ['Torjäger', "tab='awards';awPeriod='season';awSeasonId=null;showAward('scorer')"], ['Höchster Sieg', "showAward('biggest')"],
      ['Erzfeinde', "showAward('rivalry')"], ['Wochenkönig', "period='week';openTopList('periodKing')"],
      ['Rekord', 'showChronicle(CHRONICLES[0].id)'], ['Chronik', 'showDisziplin(SEASON_TITLES[0].id)'],
      ['Monatstafel', "showSeasonTable('2026-08')"], ['Liga-Chronik', 'showLigaChronik()'],
      ['Rangsystem', 'showRangSystem()'], ['Bilanzen', 'showPlayerH2HList(' + P('Leon') + ')'],
      ['Saisons', 'showPlayerSeasons(' + P('Leon') + ')'], ['Regeln', 'showPrestigeRegeln(' + P('Leon') + ')'],
      ['Auszeichnungen', 'showPlayerBadges(' + P('Jane') + ')'], ['Positionsverlauf', 'showPositionHistory(seasons[3].id)'],
      ['Spieler bearbeiten', 'showEditPlayer(' + P('Leon') + ')'], ['Partie bearbeiten', 'showEditMatch(matches[matches.length-1].id)'],
      ['Neuer Spieler', 'showAddPlayer()'],
      ['Awards im Profil', 'showPlayerAwards(' + P('Leon') + ',playerAwards(' + P('Leon') + ').filter(a=>a.rank===0))']];
    const f = [];
    for(const [name, auf] of mitKopf){
      try{ K('closeSheet(true)'); K(auf); }catch(e){ f.push(name + ': ' + e.message); continue; }
      const sh = document.getElementById('sheet');
      const kopf = sh.querySelector('.blatt-kopf');
      if(!kopf || !kopf.querySelector('.zk.g svg') || !kopf.querySelector('h3')) f.push(name + ': ohne Kopf');
      if(!sh.querySelector('#sheetZu')) f.push(name + ': ohne Schließen');
      sh.querySelectorAll('.blatt-fuss').forEach(fu => {
        const voll = [...fu.querySelectorAll('.btn')].filter(b => !b.classList.contains('ghost') && !b.classList.contains('gefahr'));
        if(voll.length > 1) f.push(name + ': ' + voll.length + ' gefüllte Knöpfe im Fuß');
      });
    }
    // Die Bühne im Award-Blatt einer Partie: Gesichter mit Größe, nicht als
    // Farbbalken über die ganze Breite.
    K("closeSheet(true);showAward('biggest')");
    const av = [...document.querySelectorAll('#sheet .buehne .av')];
    if(av.length !== 4 || av.some(a => a.getBoundingClientRect().width > 44)) f.push('Bühne: ' + av.map(a => Math.round(a.getBoundingClientRect().width)).join(','));
    // Schließen schließt.
    document.getElementById('sheetZu').click();
    await new Promise(r => setTimeout(r, 380));
    if(document.getElementById('sheet').classList.contains('show')) f.push('Schließen lässt das Blatt offen');
    // Der Hinweis und die Bestätigung.
    K("toast('Match gespeichert','ok',{sub:'Leon und Martin gewinnen 10:7',aktion:{label:'Rückgängig',fn:()=>{window.__rg=1}}})");
    const t = document.querySelector('.toast');
    if(!t.querySelector('.zk.gruen') || !/gewinnen/.test(t.textContent)) f.push('Hinweis ohne Rolle oder zweite Zeile');
    t.querySelector('.toast-akt').click();
    if(!window.__rg) f.push('Rückgängig führt nichts aus');
    const frage = K("bestaetigen({titel:'Partie löschen?',text:'Eine Partie',ja:'Löschen',gefahr:true,ic:'trash'})");
    await new Promise(r => setTimeout(r, 50));
    const d = document.querySelector('.dlg');
    const kn = d ? [...d.querySelectorAll('.btn')] : [];
    if(kn.length !== 2 || !kn[1].classList.contains('gefahr') || kn[0].textContent !== 'Abbrechen') f.push('Bestätigung: Knöpfe ' + kn.map(b => b.textContent).join('/'));
    if(kn[0]) kn[0].click();
    const antwort = await frage;
    if(antwort !== false) f.push('Abbrechen bestätigt');
    return f;
  });
  ok(kopfFuss.length === 0, 'jedes Blatt trägt denselben Kopf, Schließen und höchstens einen gefüllten Knopf',
     kopfFuss.slice(0, 5).join(' | ') || 'alle');

  // Jedes Award-Blatt, beide Zeiträume: ein Wert trägt seine Einheit
  // ausgeschrieben („6,5 /Sp.", „9,7 Gegen/Sp.", „4× POTD", „0 S · 3 Sp."),
  // eine Serie beginnt beim zweiten Ergebnis („1er Serie", „1er
  // Niederlagen"), eins steht in der Einzahl („1 Carries"), und die Spitze
  // heißt nicht „Best". Dazu dieselbe Zahl für dieselbe Überraschung: die
  // Kachel zeigte 71 %, die Chance der Gegenseite, Blatt und Liga 30 %. Und
  // die Liste des Underdog-Helden war nach Quote sortiert und zeigte die
  // Anzahl: Platz 5 stand mit 2× hinter Platz 2 mit 1×.
  const awBlatt = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const fehler = [];
    const KURZ = /\/Sp\.|Gegen\/|\bPOT[WD]\b|(^|\s)1 Carries\b|(^|\s)1er\b|\d S · |\bSp\.|\bBest ·/i;
    for(const p of ['season', 'week']){
      K("tab='awards';awView='awards';awPeriod='" + p + "';render()");
      for(const k of K('Object.keys(AWARD_META)')){
        K('closeSheet(true)'); K('showAward(' + JSON.stringify(k) + ')');
        const zeilen = document.getElementById('sheet').innerText.split('\n');
        zeilen.filter(z => KURZ.test(z)).forEach(z => fehler.push(p + ' ' + k + ': ' + z.trim()));
      }
      K('closeSheet(true)');
      const kachel = (document.querySelector('[data-award="upset"] .aw-t-val b') || {}).textContent;
      K("showAward('upset')");
      // Die Bühne nennt die Siegchance der Sieger [§C27].
      const blatt = (document.getElementById('sheet').innerText.match(/Siegchance (\d+)\s?%/) || [])[1];
      if(kachel && !(/^\d+\s%$/.test(kachel) && parseInt(kachel, 10) === +blatt)) fehler.push(p + ' Überraschung: Kachel ' + kachel + ', Blatt ' + blatt + ' %');
      K('closeSheet(true)');
      const ud = K("(awardRankings(awPeriod, awSeasonId).underdogList||[]).map(x=>x.pct)");
      if(ud.some((v, i) => i && v > ud[i-1])) fehler.push(p + ' Underdog-Held nicht nach Quote');
      K("showAward('underdog')");
      const udW = [...document.querySelectorAll('#sheet .aw-winner-val, #sheet .aw-li-val')].map(e => e.textContent.trim());
      if(ud.length && !udW.every(w => /^\d+\s%/.test(w))) fehler.push(p + ' Underdog-Held zeigt ' + udW.slice(0, 3).join(', '));
      K('closeSheet(true)');
    }
    // Neben den Siegern steht ihr Stand zuerst: „Stefan & Martin 8:10".
    K("period='season'; openTopList('periodUpset')");
    [...document.querySelectorAll('#sheet .aw-li-detail')].forEach(d => {
      const m = d.textContent.match(/^(\d+):(\d+)/);
      if(m && +m[1] < +m[2]) fehler.push('Überraschung: ' + d.textContent.trim());
    });
    // Wer im Profil einen Award auf Platz 1 trägt, steht auch im Blatt oben:
    // der Underdog-Held wertete im Profil die Anzahl, im Blatt die Quote,
    // und die Erzfeinde nannten im Blatt eine Rivalität, im Profil neun
    // Spieler aus vier gleichauf liegenden.
    K("awPeriod='season';awSeasonId=null;tab='awards';awView='awards';render()");
    const prof = K("(function(){ const o={}; activePlayers().forEach(p=>playerAwards(p.id).filter(a=>a.rank===0).forEach(a=>{ (o[a.key]=o[a.key]||[]).push(p.name); })); return o; })()");
    for(const k of K('Object.keys(AWARD_META)')){
      K('closeSheet(true)'); K('showAward(' + JSON.stringify(k) + ')');
      const sh = document.getElementById('sheet');
      // Die Namen einer Bühne stehen je Zeile einzeln [§C27].
      const buehne = t => [...t.querySelector('.buehne-n').childNodes].filter(n => n.nodeType === 3).map(n => n.textContent.trim()).join(' & ');
      let namen = [...sh.querySelectorAll('.aw-winner-name, .aw-winner-tied-name')].map(e => e.textContent.trim())
        .concat([...sh.querySelectorAll('.buehne-s')].map(buehne));
      if(k === 'rivalry') [...sh.querySelectorAll('.aw-li')].filter(r => r.querySelector('.aw-li-rank').textContent.trim() === '1.')
        .forEach(r => r.querySelectorAll('.aw-li-name').forEach(n => namen.push(n.textContent.replace(/^gegen /i, '').trim())));
      if(k === 'upset' || k === 'biggest' || k === 'favoritenschreck')
        namen = [...sh.querySelectorAll('.buehne-s.sieg')].map(buehne);
      const blatt = [...new Set(namen.flatMap(n => n.split(' & ')).map(n => n.trim().toLowerCase()))].sort().join(',');
      const profil = [...new Set((prof[k] || []).map(n => n.toLowerCase()))].sort().join(',');
      if(blatt !== profil) fehler.push(k + ': Blatt ' + blatt + ' · Profil ' + profil);
    }
    K('closeSheet(true)');
    // Und in den letzten Spielen eines Duos und im Direkten Vergleich steht
    // der eigene Stand zuerst: neben dem roten Kreuz stand „10 : 8".
    const P = n => JSON.stringify(K('(players.find(p=>p.name===' + JSON.stringify(n) + ')||{}).id'));
    let paarZeilen = 0;
    for(const auf of ['showTeam(' + P('Leo') + ',' + P('Maxi') + ')', 'showH2H(' + P('Leon') + ',' + P('Martin') + ')']){
      K('closeSheet(true)'); K(auf);
      document.querySelectorAll('#sheet .paar-zeile[data-match]').forEach(r => { paarZeilen++;
        const m = r.textContent.match(/(\d+)\s*:\s*(\d+)\s*$/);
        // Nur die Zeilen mit Haken oder Kreuz; die Höhepunkte darüber tragen
        // ein eigenes Zeichen und ihren Stand ohnehin aus eigener Sicht.
        if(!m || !r.querySelector('polyline, path[d^="M6 6L18"]')) return;
        const sieg = !!r.querySelector('polyline');
        if(sieg !== (+m[1] > +m[2])) fehler.push(auf.slice(0, 8) + ': ' + (sieg ? 'Sieg ' : 'Niederlage ') + m[1] + ':' + m[2]);
      });
    }
    // Ohne diese Zählung prüfte die Schleife nach einem Umbau nichts mehr.
    if(paarZeilen < 12) fehler.push('nur ' + paarZeilen + ' Zeilen in Duo und Vergleich');
    K("closeSheet(true); tab='ranking'; render()");
    return fehler;
  });
  ok(awBlatt.length === 0, 'jedes Award-Blatt nennt seine Einheit ganz, die Überraschung mit einer Zahl, den eigenen Stand zuerst und dieselbe Spitze wie das Profil',
     [...new Set(awBlatt)].slice(0, 6).join(' | ') || 'alle');
  // Der Feed legt nur, was zu sehen ist: rund siebzig Karten und 4600
  // Knoten kosteten beim Öffnen und bei jedem Zurück aus einem Story-Blatt
  // 110 bis 140 ms Layout. Es gilt für jede Karte: kein Schein ragt mehr
  // über den Rand der einen hinaus.
  const cv = await page.evaluate(async () => {
    const aus = document.getElementById('cv-aus'); if(aus) aus.disabled = true;
    window.__k.eval('closeSheet(true); openNewsFeed(); _newsFeedRest()');
    await new Promise(r => requestAnimationFrame(r));
    const karten = [...document.querySelectorAll('#sheet .nf-card')];
    const falsch = karten.filter(k => getComputedStyle(k).contentVisibility !== 'auto').map(k => k.className.split(' ').slice(0, 2).join('.'));
    window.__k.eval('closeSheet(true)');
    if(aus) aus.disabled = false;
    return {n: karten.length, falsch};
  });
  ok(cv.n > 20 && cv.falsch.length === 0,
     'der Feed legt Karten außerhalb des Bildschirms erst beim Hineinscrollen',
     cv.falsch.slice(0, 4).join(', ') || cv.n + ' Karten');
  // Die Beziehung unter den Wappen eines Story-Blatts sagt etwas: auf dem
  // Blatt einer Partie stand „in derselben Partie", auf der Karte einer
  // Partie „im selben Moment". Und die Wochenkarte nannte „20 an 4 Tagen"
  // direkt unter ihrem eigenen Satz „20 Spiele an 4 Tagen".
  const beziehung = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const fehler = [];
    const alle = K('getStoriesCache().map(s => ({id:s.id, t:(s.dataRef||{}).type, q:(s.dataRef||{}).quelle, m:!!(s.dataRef||{}).matchId}))');
    const ziel = alle.filter(x => x.t === 'spiel' || (x.t === 'sammel' && x.q === 'spiel' && x.m)).slice(0, 10)
      .concat(alle.filter(x => x.t === 'woche'));
    for(const x of ziel){
      K('closeSheet(true); openNewsDetail(' + JSON.stringify(x.id) + ')');
      // Ein Story-Blatt steht in #nd, nicht im Blatt-Stapel.
      const txt = (document.getElementById('nd') || {}).innerText || '';
      if(/in derselben Partie|im selben Moment/.test(txt)) fehler.push(x.id);
      if(x.t === 'woche' && /(Spiele|Partien) an \d+ Tag/.test(txt) && /Partien in dieser Woche/i.test(txt)) fehler.push(x.id + ' doppelt');
    }
    K('closeSheet(true); typeof closeNewsDetail === "function" && closeNewsDetail()');
    return {n: ziel.length, fehler};
  });
  ok(beziehung.n >= 3 && beziehung.fehler.length === 0,
     'ein Story-Blatt nennt eine Beziehung, die etwas sagt, und seine Zahl einmal',
     beziehung.fehler.join(', ') || beziehung.n + ' Blätter');
  // Das Blatt einer Serie zeigt den Stand ihrer Partie, nicht den von heute.
  // Unter „10 Pleiten nacheinander" stand „Letzte 10 Matches" mit dem Sieg,
  // der die Serie Stunden später beendet hat — und dieselbe Zahl als Band,
  // als Punktreihe und als Zeile.
  const serie = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const fehler = [];
    // Matchserien stehen jetzt in der gemeinsamen Partie-Karte. Ihre
    // Einzelblaetter bleiben als Legacy-Pfad pruefbar: die Roh-Snapshots
    // zeichnen, statt wegen korrekter Buendelung null Beispiele zu messen.
    const beispiele = K(`_cache._stories.filter(s => /^(loss_streak|win_streak|top_form)$/.test((s.dataRef||{}).type))
      .map(s => ({id:s.id, t:s.dataRef.type, mid:s.dataRef.matchId, html:_newsDetailBody(s)}))`);
    const nd = document.createElement('div');
    nd.style.width = '360px'; document.body.appendChild(nd);
    for(const {id,t,mid,html} of beispiele){
      nd.innerHTML = html;
      const punkte = [...nd.querySelectorAll('.nd-form-strip .nd-form-dot')];
      const letzter = punkte.length ? punkte[punkte.length - 1].classList.contains('w') : null;
      if(t === 'loss_streak' && letzter === true) fehler.push(id + ': Reihe endet mit Sieg');
      if(t === 'top_form' && letzter === false) fehler.push(id + ': Formkarte endet mit Pleite');
      if(/^(loss_streak|win_streak)$/.test(t)){
        const zeilen = nd.querySelector('.nd-pzl');
        const ende = zeilen && zeilen.lastElementChild;
        if(!ende || ende.dataset.mid !== mid) fehler.push(id + ': falsches Endspiel');
        if(ende && (ende.classList.contains('w') !== (t === 'win_streak')))
          fehler.push(id + ': falsche Richtung am Ende');
      }
      if(/in Folge<\/div>/.test(nd.innerHTML) && /× (Niederlage|Sieg) in Folge/.test(nd.innerText)) fehler.push(id + ': Zahl dreimal');
    }
    nd.remove();
    return {n: beispiele.length, fehler};
  });
  ok(serie.n > 0 && serie.fehler.length === 0,
     'das Blatt einer Serie zeigt den Stand ihrer Partie und die Zahl einmal',
     serie.fehler.slice(0, 3).join(' | ') || serie.n + ' Blätter');
  // Das Blatt einer Partie nennt ihre Sieger und die Siegchance aus der
  // Elo-Bahn, und jeder Spieler steht bei den Auszeichnungen einmal. Es
  // stand „Team A gewinnt", und fünf Marken zweier Spieler als fünf Karten.
  const partie = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const ids = K('matches.slice(-40).map(m=>m.id)');
    const fehler = [];
    let mitMarken = 0, eloAnalysen = 0;
    for(const mid of ids){
      K('closeSheet(true);showMatchDetail(' + JSON.stringify(mid) + ')');
      const soll = K(`(function(){ const m=matches.find(x=>x.id===${JSON.stringify(mid)});
        const h=getHistoryByMatchId().get(m.id); const e=h&&h.expA!=null?h.expA:m.exp_a;
        return {namen:(m.winner==='A'?[m.a1,m.a2]:[m.b1,m.b2]).map(pname),
          pct:Math.max(1,Math.round((m.winner==='A'?e:1-e)*100))}; })()`);
      // Sieger und Siegchance stehen unter dem Stand auf der Bühne [§C27].
      const sub = ((document.querySelector('#sheet .buehne-zeile') || {}).textContent || '').replace(/\u00a0/g, ' ');
      if(/Team [AB]/.test(sub) || !soll.namen.every(n => sub.includes(n)) || !sub.includes(soll.pct + ' %'))
        fehler.push(sub + ' / ' + soll.pct);
      const zeilen = [...document.querySelectorAll('#sheet .rrow .rname')].map(e => e.textContent.trim());
      if(zeilen.length) mitMarken++;
      if(new Set(zeilen).size !== zeilen.length) fehler.push('doppelt: ' + zeilen.join(','));
      // Die Elo-Analyse zeigt die genaue Rechnung: oben der ungerundete Wert,
      // die Zeilen darunter ergeben ihn, und gerundet ist er, was verbucht
      // wurde. Posten unter 0,1 fehlten, und eine Zeile „Rundung" glich die
      // große Zahl an den verbuchten Wert an und versteckte die Rechnung.
      const knopf = document.getElementById('showBreakdownBtn');
      if(knopf){
        knopf.click();
        const verbucht = K(`(getHistoryByMatchId().get(${JSON.stringify(mid)})||{}).deltas||{}`);
        const genau = K(`(()=>{const b=matchBreakdown(${JSON.stringify(mid)}),o={};Object.keys(b).forEach(k=>o[k]=b[k].finalDelta);return o;})()`);
        const zahl = t => Number(t.replace(',', '.').replace('\u2212', '-'));
        [...document.querySelectorAll('#sheet .ea-spieler')].forEach((el, i) => {
          const oben = Number(el.querySelector('.ea-summe').dataset.elo);
          const posten = [...el.querySelectorAll('.ea-wert')].map(w => zahl(w.textContent));
          const summe = posten.reduce((x, y) => x + y, 0);
          const pid = K(`(()=>{const m=matches.find(x=>x.id===${JSON.stringify(mid)});return [m.a1,m.a2,m.b1,m.b2][${i}]})()`);
          if(Math.abs(oben - genau[pid]) > 1e-9) fehler.push(mid + ': oben ' + oben + ', gerechnet ' + genau[pid]);
          if(/Rundung/.test(el.textContent)) fehler.push(mid + ': Zeile Rundung');
          if(!el.querySelector('.ea-heute') && verbucht[pid] !== undefined && Math.round(oben) !== verbucht[pid])
            fehler.push(mid + ': gerundet ' + Math.round(oben) + ', verbucht ' + verbucht[pid]);
          if(Math.abs(summe - oben) > .005 * posten.length + 1e-9)
            fehler.push(mid + ': Zeilen ' + summe.toFixed(2) + ', oben ' + oben);
          eloAnalysen++;
        });
      }
    }
    // Und ein Name in der Elo-Liste führt ins Profil.
    K('closeSheet(true);showMatchDetail(matches[matches.length-1].id)');
    const zeile = document.querySelector('#sheet [data-md-spieler]');
    let profil = false;
    if(zeile){ zeile.click(); await new Promise(r => setTimeout(r, 700));
      profil = !!document.querySelector('#sheet .pp-root'); }
    K('closeSheet(true)');
    return {fehler, mitMarken, profil, eloAnalysen};
  });
  ok(partie.profil, 'ein Name im Blatt einer Partie führt ins Profil');
  ok(partie.fehler.length === 0 && partie.mitMarken > 0 && partie.eloAnalysen === 4 * 40,
     'das Blatt einer Partie nennt Sieger und Siegchance und jeden Spieler einmal; die Elo-Analyse zeigt oben den genauen Wert, ihre Zeilen ergeben ihn, und gerundet ist er das verbuchte Delta',
     partie.fehler.slice(0,3).join(' | ') || partie.mitMarken + ' Partien mit Auszeichnungen, ' + partie.eloAnalysen + ' Analysen');
  const reiterPunkt = reiter.filter(r => r.punkt.length).map(r => r.name + ': ' + r.punkt.join(' '));
  ok(reiterPunkt.length + blattPunkt.length === 0,
     'keine Dezimalzahl mit Punkt in einem Reiter oder Blatt',
     reiterPunkt.concat(blattPunkt).join(' | ') || 'alle mit Komma');
  ok(reiter.find(r => r.name === 'Match').fab === 'none'
     && reiter.find(r => r.name === 'Liga').fab !== 'none',
     'der Knopf „Match eintragen" fehlt nur auf der Match-Seite',
     reiter.map(r => r.name + ':' + r.fab).join(' '));
  // ── Die Meisterbühne [§C31] bei 360 px ─────────────────────────────
  // Podest, Titelrennen, Team der Saison, Chronik und die Zeichen der Titel
  // stehen auf der Karte des Monatsabschlusses; Titelrennen, Tage vorn und
  // die Saison des Meisters im Saison-Rückblick, den ein Tippen auf die
  // Karte öffnet. Gemessen wird, dass nichts davon über den Innenrand läuft,
  // dass der Strahlenkranz hinter dem Podest liegt und nicht davor, und dass
  // Kranz und Linien bei Bewegungsruhe stillstehen.
  await page.setViewportSize({width:360, height:780});
  const meisterMess = async () => page.evaluate(() => window.__k.eval(`(()=>{
    const sid = '2026-07', se = seasons.find(x => x.id === sid), top = JSON.parse(se.top_elo);
    const drei = top.slice(0, 3).map(x => x.id), t = seasonTeamOf(sid), aw = seasonTitles(sid).awarded;
    const ende = seasonEnd(sid).getTime();
    const s = {id:'season_recap_' + sid, cat:'season', ic:'crown', title:'x', desc:'x',
      when:ende + 1000, prio:92,
      dataRef:{type:'season_recap', sid, championId:top[0].id, championElo:top[0].elo, topElo:top, fakten:{},
        team:{pids:[t[0], t[1]], elo:120, w:9, l:4},
        chronik:{eintraege:aw.length, traeger:3, spitze:drei.map(pid => ({pid, n:2})), erstlinge:[]},
        zeichen:rcpZeichenZuege(rcpLaufbahnDaten(ende, ende + 1000))}};
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;left:0;top:0;width:328px';
    host.innerHTML = '<div class="nf-wrap">' + _newsCardHtmlM2(s, false, false, '') + '</div>'
      + '<div data-probe="rueckblick" style="width:328px"><div class="rcp-block">' + saisonRennenHtml(sid, drei) + '</div>'
      + '<div class="rcp-block">' + saisonSpitzeHtml(sid, drei) + '</div>'
      + '<div class="rcp-block">' + saisonZellenHtml(sid, drei[0]) + '</div></div>';
    document.body.appendChild(host);
    const raus = [];
    [host.querySelector('.nf-card'), host.querySelector('[data-probe]')].forEach(box => {
      if(!box) { raus.push('fehlt'); return; }
      const b = box.getBoundingClientRect();
      box.querySelectorAll('.pod-karte, .srn-svg, .srn-band, .srn-leg, .srn-t, .srn-z, .nf-zb, .nf-mb-f, .ni-z').forEach(e => {
        const r = e.getBoundingClientRect();
        if(r.left < b.left - 0.5 || r.right > b.right + 0.5) raus.push(e.className.baseVal || e.className);
      });
    });
    const kranz = host.querySelector('.nf-ms-strahl'), linie = host.querySelector('.srn-l.gold');
    const tage = host.querySelector('.srn-t .b i');
    const out = {raus, kranz:kranz ? getComputedStyle(kranz).animationName : 'fehlt',
      hinten:kranz ? getComputedStyle(kranz).zIndex : 'fehlt',
      linie:linie ? getComputedStyle(linie).animationName : 'fehlt',
      tage:tage ? getComputedStyle(tage).animationName : 'fehlt',
      felder:host.querySelectorAll('.nf-mb-f').length};
    host.remove(); return out;
  })()`));
  const mb = await meisterMess();
  ok(mb.raus.length === 0, 'die Meisterbühne bleibt bei 360 px in Karte und Blatt', mb.raus.join(', '));
  ok(mb.felder === 2, 'die Karte trägt Team der Saison und Chronik', mb.felder);
  ok(mb.hinten === '-1' && mb.kranz !== 'none' && mb.linie !== 'none' && mb.tage !== 'none'
     && mb.kranz !== 'fehlt' && mb.linie !== 'fehlt' && mb.tage !== 'fehlt',
     'der Strahlenkranz liegt hinter dem Podest, Kranz und Linien bewegen sich', JSON.stringify(mb));
  await page.emulateMedia({reducedMotion: 'reduce'});
  const mbRuhig = await meisterMess();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(mbRuhig.kranz === 'none' && mbRuhig.linie === 'none' && mbRuhig.tage === 'none',
     'bei prefers-reduced-motion steht die Meisterbühne still', JSON.stringify(mbRuhig));
  // Ein Tippen auf die Karte öffnet den Saison-Rückblick, kein eigenes
  // Blatt: das zeigte Podest, Titelrennen und Tage vorn ein zweites Mal, und
  // vom Blatt führte kein Weg zum Rückblick [§C31].
  const tipp = JSON.parse(await K(`(async()=>{
    closeSheet(true);
    const sid = '2026-07', top = JSON.parse(seasons.find(x => x.id === sid).top_elo);
    const s = {id:'season_recap_' + sid, cat:'season', ic:'crown', title:'x', desc:'x',
      when:new Date(2026, 7, 1).getTime(), prio:92,
      dataRef:{type:'season_recap', sid, championId:top[0].id, championElo:top[0].elo, topElo:top, fakten:{}}};
    _cache._stories = [s].concat((_cache._stories || []).filter(x => x.id !== s.id));
    _cache._consolFrom = null;
    openNewsDetail(s.id);
    await new Promise(r => setTimeout(r, 450));
    const sheet = document.getElementById('sheet'), nd = document.getElementById('ndBg');
    const out = {offen:sheet.classList.contains('show'), rueckblick:!!sheet.querySelector('#closeRecapBtn'),
      titel:(sheet.querySelector('.rcp-kopf, h2, .rcp-titel') || {}).textContent || '',
      blatt:!!(nd && nd.classList.contains('show'))};
    // Erst weiter, wenn das Blatt zugeschoben und leer ist: die Suche nach
    // Filtern darunter liest das ganze Dokument.
    closeSheet(true);
    for(let i = 0; i < 20 && sheet.innerHTML; i++) await new Promise(r => setTimeout(r, 50));
    return JSON.stringify(out);
  })()`));
  ok(tipp.offen && tipp.rueckblick && !tipp.blatt,
     'ein Tippen auf den Monatsabschluss öffnet den Saison-Rückblick und kein Blatt', JSON.stringify(tipp));
  // Ein Monat ohne gespeicherten Saison-Eintrag hat kein `label`: der Kopf
  // des Rückblicks zeigte „undefined" statt „Mai 2026".
  const ohneEintrag = JSON.parse(await K(`(()=>{
    closeSheet(true);
    showSeasonRecap({id:'2026-07'});
    const k = document.querySelector('#sheet .rcp-head');
    const out = {kopf:k ? k.innerText.replace(/\\s+/g, ' ').trim() : '', soll:seasonLabel('2026-07')};
    closeSheet(true);
    return JSON.stringify(out);
  })()`));
  ok(!/undefined/.test(ohneEintrag.kopf) && ohneEintrag.kopf.includes(ohneEintrag.soll),
     'ein Rückblick ohne gespeicherten Saison-Eintrag trägt den Monat im Kopf', JSON.stringify(ohneEintrag));

  // ── Sätze, die sich lesen lassen ────────────────────────────────────
  // „Eine der 3 Ergebnisse anders" (Ergebnis ist sächlich), „Eine der 1
  // Ergebnisse" und „Leo & Maxi liegt gleichauf" (ein Duo ist zwei); in den
  // Einstellungen „bis zu 0 %" für einen Regler, der auf 0 steht.
  const lesbar = JSON.parse(await K(`(()=>{
    const t = h => { const d = document.createElement('div'); d.innerHTML = h; return d.textContent.replace(/\\s+/g, ' ').trim(); };
    const out = {
      eins:t(belegLuftHtml({k:2, n:3}, {name:'Leo', q:0.5})),
      einsVonEins:t(belegLuftHtml({k:1, n:1}, {name:'Leo', q:0})),
      duo:t(belegLuftHtml({k:4, n:4}, {name:'Leo & Maxi', q:0.5})),
      duoGleich:t(belegLuftHtml({k:2, n:4}, {name:'Leo & Maxi', q:0.5}))};
    const vor = cfg.low_elo_loss_damp; cfg.low_elo_loss_damp = 0;
    // Die Regler stehen hinter dem Schloss des Feintunings.
    closeSheet(true); settingsUnlocked = true; tab = 'settings'; render();
    const main = document.getElementById('main').innerText;
    out.null = /bis zu 0 %/.test(main) ? 'bis zu 0 %' : /wirkt nicht/.test(main) ? 'wirkt nicht' : '';
    cfg.low_elo_loss_damp = vor; settingsUnlocked = false; tab = 'ranking'; render();
    // Ein Zähler über seinem Ziel („9 / 5") in einer Auszeichnung.
    out.ueber = [];
    for(const p of activePlayers()) for(const b of BADGES){
      closeSheet(true); showBadgePopover(b.id, p.id);
      const t = (document.getElementById('bp') || {}).innerText || '';
      for(const m of t.matchAll(/(\\d+) \\/ (\\d+)/g)) if(+m[1] > +m[2]) out.ueber.push(p.name + ' ' + b.id + ': ' + m[0]);
    }
    closeSheet(true);
    return JSON.stringify(out);
  })()`));
  ok(/Eines der 3 Ergebnisse/.test(lesbar.eins) && /Das eine Ergebnis anders/.test(lesbar.einsVonEins)
     && /Leo & Maxi lägen gleichauf/.test(lesbar.duo) && /Leo & Maxi liegen mit 50 % gleichauf/.test(lesbar.duoGleich)
     && lesbar.null === 'wirkt nicht' && !lesbar.ueber.length,
     'Beinahe-Sätze stimmen in Geschlecht und Zahl, ein Regler auf 0 heißt „wirkt nicht", und kein Zähler einer Auszeichnung steht über seinem Ziel', JSON.stringify(lesbar).slice(0, 600));

  // Die Duo-Liste las „+0 Tore" und „−1 Tore", die Elo-Rechnung einer
  // Partie „1 Partien weniger" und „Der Quertreiber" „höher als als Favorit".
  const zahlwort = JSON.parse(await K(`(()=>{
    closeSheet(true); tab = 'teams'; render();
    const t = (document.getElementById('main') || {}).innerText || '';
    const f = [...t.matchAll(/[+−]0 Tore|[+−±]1 Tore/g)].map(m => m[0]);
    const h = document.documentElement.outerHTML;
    [' Partien weniger', 'als als '].forEach(x => { if(h.includes(x)) f.push(x); });
    tab = 'ranking'; render(); return JSON.stringify(f); })()`));
  ok(!zahlwort.length, 'Gleichstand heißt ±0, ein Tor steht in der Einzahl, und kein Satz sagt „als als"', JSON.stringify(zahlwort));

  // Ein Monat hat eine Reihenfolge. Bei 46 gegen 46 Elo stand ein Spieler
  // in der Tabelle auf drei (mehr Siege) und in seinem Profil auf vier (die
  // ungerundete Elo des anderen lag um Zehntel vorn); Podest,
  // Monatsabschluss und die Auszeichnung für die ersten drei sortierten noch
  // einmal anders. Hier wird ein solcher Gleichstand gebaut.
  const folge = JSON.parse(await K(`(()=>{
    const sid = allPastSeasons().find(s => saisonRang(s).length >= 5);
    const r0 = saisonRang(sid);
    const k = r0.findIndex((e, j) => j >= 1 && j + 1 < r0.length && j < 3 && e.wins !== r0[j + 1].wins);
    const x = r0[k], y = r0[k + 1], mehr = x.wins > y.wins ? x : y, weniger = mehr === x ? y : x;
    const snap = getGlobalSim().seasonEndElos[sid], alt = {...snap};
    const E = Math.round(snap[x.id]);
    snap[weniger.id] = E + 0.3; snap[mehr.id] = E - 0.3;
    _cache._periodStatsKey = null; _cache._seasonRankingsKey = null;
    try {
      const platz = {};
      const rang = saisonRang(sid);
      platz.rueckblick = [mehr, weniger].map(e => rang.findIndex(z => z.id === e.id) + 1);
      platz.profil = [mehr, weniger].map(e => (computeSeasonHistory(e.id).find(h => h.id === sid) || {}).place);
      closeSheet(true); ligaSeasonId = sid; period = 'season'; rankMetric = 'elo'; tab = 'ranking'; render();
      const zeilen = [...document.querySelectorAll('#main .rrow[data-detail]')].map(z => z.dataset.detail);
      platz.tabelle = [mehr, weniger].map(e => zeilen.indexOf(e.id) + 1);
      const top3 = getSeasonRankingsCache()[sid].top3;
      platz.top3 = [mehr, weniger].map(e => top3.has(e.id));
      platz.erwartet = [mehr, weniger].map(e => rang.findIndex(z => z.id === e.id) < 3);
      return JSON.stringify(platz);
    } finally { Object.assign(snap, alt); _cache._periodStatsKey = null; _cache._seasonRankingsKey = null; ligaSeasonId = null; render(); }
  })()`));
  ok(folge.tabelle[0] && folge.tabelle[0] < folge.tabelle[1]
     && JSON.stringify(folge.profil) === JSON.stringify(folge.tabelle)
     && JSON.stringify(folge.rueckblick) === JSON.stringify(folge.tabelle)
     && JSON.stringify(folge.top3) === JSON.stringify(folge.erwartet),
     'Bei gleicher Elo auf der Anzeige nennen Tabelle, Profil, Rückblick und die ersten drei denselben Platz, mehr Siege vorn', JSON.stringify(folge));

  // Dasselbe für die Gesamtwertung: die Tabelle stand nach der gerundeten
  // Karriere-Elo in der Reihenfolge der Spielerliste, der Rang im Feed nach
  // der ungerundeten.
  const gesamt = JSON.parse(await K(`(()=>{
    const c = getGlobalSim().careerElo, alt = {...c}, st = allPlayerStats();
    const ids = activePlayers().map(p => p.id).filter(id => c[id] != null && st[id] && st[id].games)
      .sort((a, b) => c[b] - c[a]);
    const k = ids.findIndex((id, j) => j + 1 < ids.length && st[id].wins !== st[ids[j + 1]].wins);
    const x = ids[k], y = ids[k + 1], mehr = st[x].wins > st[y].wins ? x : y, weniger = mehr === x ? y : x;
    const E = Math.round(c[x]); c[weniger] = E + 0.3; c[mehr] = E - 0.3;
    try {
      closeSheet(true); period = 'all'; rankMetric = 'elo'; tab = 'ranking'; render();
      const zeilen = [...document.querySelectorAll('#main .rlist .rrow[data-detail]')].map(z => z.dataset.detail);
      return JSON.stringify({tabelle:[mehr, weniger].map(id => zeilen.indexOf(id) + 1), feed:[mehr, weniger].map(id => _newsGesamtrang(id))});
    } finally { Object.assign(c, alt); period = 'season'; render(); }
  })()`));
  ok(gesamt.tabelle[0] > 0 && gesamt.tabelle[0] < gesamt.tabelle[1] && gesamt.feed[0] < gesamt.feed[1],
     'Bei gleicher Karriere-Elo auf der Anzeige stehen in Tabelle und Feed mehr Siege vorn', JSON.stringify(gesamt));

  // Eine Zahl, ein Name: der Karriere-Rang im Profil nannte die Zahl der
  // Ewigen Tafel „Ø Saison-Elo“.
  const name = JSON.parse(await K(`(()=>{ const p = activePlayers()[0]; closeSheet(true); showPlayer(p.id);
    const l = (document.querySelector('#sheet .pp-rank-elo-lbl') || {}).textContent || '';
    const ganz = (document.getElementById('sheet') || {}).innerText || '';
    closeSheet(true); return JSON.stringify({l, alt:/Saison-Elo/.test(ganz)}); })()`));
  ok(name.l === 'Karriere-Elo' && !name.alt, 'Der Karriere-Rang nennt seine Zahl wie die Ewige Tafel', JSON.stringify(name));

  // Die Elo-Analyse schrieb „-23,64“ und „-47 → -10“ mit Bindestrich und
  // „K=1,0 · Erw. 47,5 %“ unter den Stand; die Einstellungen „Tempo (K-Faktor)“.
  const analyse = JSON.parse(await K(`(async()=>{ const f=[];
    for(const m of matches.slice(-6)){
      closeSheet(true); showMatchDetail(m.id);
      const b=document.getElementById('showBreakdownBtn'); if(b) b.click();
      await new Promise(r=>setTimeout(r,60));
      const t=[...document.querySelectorAll('.ea-spieler')].map(e=>e.innerText).join('\\n');
      if(!t) f.push(m.id+': leer');
      (t.match(/(^|[\\s(→])-\\d|K=|Erw\\./g)||[]).forEach(x=>f.push(m.id+': '+x.trim()));
    }
    closeSheet(true); settingsUnlocked=true; tab='settings'; render();
    if(/K-Faktor/.test(document.getElementById('main').innerText)) f.push('Einstellungen: K-Faktor');
    settingsUnlocked=false; tab='ranking'; render(); return JSON.stringify(f); })()`));
  ok(!analyse.length, 'Die Elo-Analyse schreibt das Minuszeichen und die Siegchance, keine Rechengröße', JSON.stringify(analyse.slice(0, 4)));

  // ── Kein Filter über dem Zeichen [§C30] ─────────────────────────────
  // Jedes Wappen trug `filter: drop-shadow(…)` am ganzen `svg.ins`, und
  // Safari rechnet ein SVG unter einem CSS-Filter in CSS-Pixeln und zieht
  // es hoch: auf dem Telefon standen alle Insignien mit Treppenkanten da,
  // wie ausgeschnitten. Dasselbe gilt für eine Ebene, die skaliert. Gesucht
  // wird über Liga, Positionen, Awards, Rekorde, Profil, Laufbahn und Feed;
  // ausgenommen ist nur das Entfärben einer Stufe, die niemand trägt.
  const _filterFunde = JSON.parse(await K(`(async()=>{
const warte=ms=>new Promise(r=>setTimeout(r,ms));
const funde={};
const pruef=(wo)=>{
  // Bilder direkt und über <use> verwiesene Gruppen: gezählt wird das Element, das sichtbar zeichnet
  const ziele=[...document.querySelectorAll('image, use')].filter(e=>{const h=e.getAttribute('href')||'';return e.tagName==='image'?(h.startsWith('data:image/svg')||h.startsWith('blob:')):/^#ins/.test(h);});
  ziele.forEach(im=>{let e=im.parentElement;const k=[];while(e&&e!==document.documentElement){const cs=getComputedStyle(e);
    const f=e.getAttribute&&e.getAttribute('filter');
    if(cs.filter&&cs.filter!=='none'&&!/grayscale/.test(cs.filter))k.push((e.className.baseVal??e.className)+':'+cs.filter.slice(0,30));
    if(f)k.push((e.className.baseVal??e.className)+':attr '+f);
    const m=cs.transform; if(m&&m.startsWith('matrix(')){const a=parseFloat(m.slice(7)); if(Math.abs(a-1)>.01&&!/nd-bg|nd |sheet/.test(e.className))k.push((e.className.baseVal??e.className)+':scale '+a);}
    e=e.parentElement;}
    if(k.length){const key=wo+' | '+k.join(' < ');funde[key]=(funde[key]||0)+1;}});
};
tab='ranking'; render(); await warte(50); pruef('liga'); tab='positions'; render(); await warte(50); pruef('positionen');
tab='awards'; awView='awards'; render(); await warte(50); pruef('awards');
awView='rekorde'; render(); await warte(50); pruef('rekorde');
const pid=players.find(p=>p.name==='Martin').id;
showPlayer(pid); await warte(900); pruef('profil');
try{ showLaufbahn&&showLaufbahn(pid);}catch(e){}
await warte(600); pruef('laufbahn');
closeSheet(true); openNewsFeed(); _newsFeedRest(); await warte(600); pruef('feed');
return JSON.stringify(funde,null,1);
})()
`));
  ok(Object.keys(_filterFunde).length === 0,
     'kein Insignium liegt unter einem Filter oder einer Skalierung',
     Object.keys(_filterFunde).slice(0, 4).join(' · '));
  await page.evaluate(() => { try { window.__k.eval('closeSheet(true)'); } catch(e){} });
  // Und groß ist die Zeichnung Vektor, kein Bild: ein `<image>` mit einer
  // SVG-Datei rastert Safari in seinen 170 Einheiten, und im Profilkopf
  // wurden sie auf 270 px gezogen [§C30]. Klein bleibt sie Bild — ein
  // Verweis klont die ganze Zeichnung, und der Feed öffnete damit doppelt
  // so langsam. Gemessen wird beides: der Profilkopf und die Laufbahn ohne
  // Bild, die Ranglistenzeile mit.
  const _vektor = await page.evaluate(async () => {
    const K = window.__k.eval;
    const w = ms => new Promise(r => setTimeout(r, ms));
    K("tab='ranking'; render()");
    const bildIn = el => { let n = 0; el.querySelectorAll('use').forEach(u => {
      const z = document.querySelector(u.getAttribute('href'));
      if(z && z.querySelector('image[href^="data:image/svg"], image[href^="blob:"]')) n++; });
      return n + el.querySelectorAll('image[href^="data:image/svg"], image[href^="blob:"]').length; };
    const zeile = bildIn(document.querySelector('#app .rrow') || document.body);
    const pid = K("players.find(p=>p.name==='Martin').id");
    K('showPlayer(' + JSON.stringify(pid) + ')'); await w(300);
    const kopf = document.querySelector('#sheet .pp-av-wrap');
    const profil = kopf ? bildIn(kopf) : -1;
    const vektor = kopf ? kopf.querySelectorAll('use[href^="#izg"]').length : 0;
    K('closeSheet(true)'); K('showLaufbahn(' + JSON.stringify(pid) + ')'); await w(300);
    // Die Karte in der Mitte der Vitrine ist groß und Vektor, die am Rand
    // stehen klein und als Bild; die Felder der ganzen Leiter sind rund 40 px
    // und Bild — dieselbe Grenze wie beim Wappen.
    const fk = document.querySelector('#lbLeiter .lb-k.fokus');
    const lb = fk ? bildIn(fk) : -1;
    const lbRand = bildIn(document.getElementById('lbLeiter'));
    const _st = document.querySelector('#sheet [data-lbteil="stufen"] > .einblick-k');
    if(_st) _st.click();
    const lbFelder = bildIn(document.getElementById('lbAlle'));
    K('closeSheet(true)');
    return {zeile, profil, vektor, lb, lbRand, lbFelder};
  });
  ok(_vektor.profil === 0 && _vektor.vektor > 0 && _vektor.lb === 0,
     'groß ist jedes Insignium eine Vektorzeichnung, kein eingebettetes Bild',
     JSON.stringify(_vektor));
  ok(_vektor.zeile > 0 && _vektor.lbFelder === 21 && _vektor.lbRand >= 5, 'klein bleibt es ein Bild, damit Liste, Feed, der Rand der Vitrine und die ganze Leiter schnell bleiben',
     JSON.stringify(_vektor));
  // Die Aura [§C36]: im Profilkopf bewegt, und zwar so, dass nur die
  // Grafikkarte arbeitet — höchstens drei Ebenen, jede ein Bild, und ihre
  // Bewegung ändert nur `transform` und Deckkraft. Ein Filter oder eine
  // Bewegung INNERHALB des SVG hiesse, die Unschärfe der Strahlen in jedem
  // Bild neu zu rechnen. Und sie steht dort genau einmal: nicht noch ein
  // zweites Mal still im Zeichen dahinter.
  const _aura = await page.evaluate(async () => {
    const K = window.__k.eval;
    const w = ms => new Promise(r => setTimeout(r, ms));
    const pid = K("(players.slice().sort((a,b)=>meisterTitel(b.id)-meisterTitel(a.id))[0]||{}).id");
    K('closeSheet(true); showPlayer(' + JSON.stringify(pid) + ')'); await w(300);
    const kopf = document.querySelector('#sheet .pp-av-wrap');
    const aura = kopf ? kopf.querySelectorAll('.aura') : [];
    const ebenen = aura[0] ? [...aura[0].children] : [];
    const imZeichen = kopf ? kopf.querySelectorAll('svg.ins image.aura-b').length : -1;
    const namen = ebenen.map(e => getComputedStyle(e).animationName).filter(n => n && n !== 'none');
    const fremd = [];
    for(const sh of document.styleSheets){ let r; try { r = sh.cssRules; } catch(e){ continue; }
      for(const k of r) if(k.type === CSSRule.KEYFRAMES_RULE && namen.includes(k.name))
        for(const f of k.cssRules) for(const prop of f.style)
          if(!/^(transform|opacity)$/.test(prop)) fremd.push(k.name + ':' + prop); }
    const filter = ebenen.filter(e => getComputedStyle(e).filter !== 'none').length;
    K('closeSheet(true)');
    return {titel:K('meisterTitel(' + JSON.stringify(pid) + ')'), auren:aura.length, ebenen:ebenen.length,
            bilder:ebenen.every(e => e.tagName === 'IMG'), imZeichen, namen, fremd, filter};
  });
  ok(_aura.titel > 0 && _aura.auren === 1 && _aura.ebenen >= 2 && _aura.ebenen <= 3 && _aura.bilder
     && _aura.imZeichen === 0 && _aura.namen.length >= 2 && _aura.fremd.length === 0 && _aura.filter === 0,
     'die Aura im Profilkopf steht einmal, in höchstens drei Bildebenen, und bewegt nur transform und Deckkraft',
     JSON.stringify(_aura));
  // Und das Bild steht im Dokument unter einer kurzen Adresse. Als Daten-URL
  // trug jedes Bild rund 190 Kilobyte, und jedes der rund 240 `<use>` im
  // Feed klonte sie mit: gemessen brauchte das Öffnen des Feeds im Median
  // 150 ms statt 46. Geprüft wird jedes Bild im Topf nach dem Öffnen.
  const _bildAdr = await page.evaluate(async () => {
    const K = window.__k.eval;
    K('closeSheet(true); openNewsFeed(); _newsFeedRest()');
    await new Promise(r => setTimeout(r, 300));
    const l = [...document.querySelectorAll('#insDefs image, #sheet image, #app image')]
      .map(b => (b.getAttribute('href') || '').length);
    K('closeSheet(true)');
    return {n: l.length, lang: l.filter(x => x > 300).length, max: Math.max(0, ...l)};
  });
  ok(_bildAdr.n > 0 && _bildAdr.lang === 0,
     'jedes Wappenbild im Dokument steht unter einer kurzen Adresse',
     _bildAdr.n + ' Bilder, ' + _bildAdr.lang + ' lang, längste ' + _bildAdr.max + ' Zeichen');

  console.log('\n═══ EINBLICKE, SIEGCHANCE, VERGLEICH UND RÜCKBLICKE ═══');
  await page.setViewportSize({width:360, height:780});
  // ── Der Einblick ist eine Zeile, die aufklappt ────────────────────
  //    Rollen-Landkarte und Netz der Duos nahmen als volle
  //    Karte den halben Bildschirm über der Rangliste. Zu ist der Einblick
  //    eine Zeile ohne Inhalt — gezeichnet wird erst beim Aufklappen —, auf
  //    bleibt er beim Neuzeichnen im selben Reiter, und ein neuer Reiter
  //    beginnt geschlossen. Offen liegt kein Text auf einem anderen.
  const einblick = await page.evaluate(async (pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    const out = {};
    const gezeichnet = () => new Promise((resolve, reject) => {
      const main = document.getElementById('main');
      if(main.getAttribute('aria-busy') !== 'true'){ resolve(); return; }
      let timer;
      const horch = new MutationObserver(() => {
        if(main.getAttribute('aria-busy') === 'true') return;
        clearTimeout(timer); horch.disconnect(); resolve();
      });
      horch.observe(main, {childList:true, attributes:true, attributeFilter:['aria-busy']});
      timer = setTimeout(() => { horch.disconnect(); reject(new Error('Der Reiterwechsel wird nicht fertig.')); }, 8000);
    });
    // Im Liga-Reiter gibt es keinen: das Titelrennen war dieselbe Frage wie
    // der Positionsverlauf darunter.
    K(`closeSheet(true); tab='ranking'; period='season'; render(); 'x'`);
    out.liga = document.querySelectorAll('#main [data-einblick]').length;
    for(const [t, key] of [['positions', 'rollen'], ['teams', 'netz']]){
      K(`closeSheet(true); tab='${t}'; period='season'; einblickOffen=''; render(); 'x'`);
      const box = document.querySelector('#main [data-einblick="' + key + '"]');
      if(!box){ out[key] = {fehlt:true}; continue; }
      const zu = {h: box.getBoundingClientRect().height, leer: !box.querySelector('.einblick-i').innerHTML.trim()};
      box.querySelector('.einblick-k').click();
      document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
      const i = box.querySelector('.einblick-i');
      const auf = {h: i.getBoundingClientRect().height, bild: !!i.querySelector('svg'),
                   aria: box.querySelector('.einblick-k').getAttribute('aria-expanded'), fehler: pruefen(box).fehler};
      K('render(); "x"');
      const nachRender = !!document.querySelector('#main [data-einblick="' + key + '"].auf svg');
      document.querySelector('.bnav [data-nav="history"], [data-nav="history"]').click();
      await gezeichnet();
      document.querySelector('[data-nav="' + t + '"]').click();
      await gezeichnet();
      const nachTab = !document.querySelector('#main [data-einblick="' + key + '"].auf');
      out[key] = {zu, auf, nachRender, nachTab};
    }
    return out;
  }, PRUEFEN.toString());
  const _eb = [einblick.rollen, einblick.netz];
  ok(einblick.liga === 0 && _eb.every(x => x && !x.fehlt && x.zu.h <= 46 && x.zu.leer),
     'Rollen-Landkarte und Netz der Duos stehen zu als schmale Zeile ohne Inhalt, der Liga-Reiter trägt keinen',
     JSON.stringify(Object.fromEntries(Object.entries(einblick).map(([k, v]) => [k, v.zu]))));
  ok(_eb.every(x => x.auf && x.auf.bild && x.auf.h > 120 && x.auf.aria === 'true' && x.auf.fehler.length === 0),
     'aufgeklappt zeigen sie ihre Grafik, und kein Text liegt auf einem anderen oder ragt hinaus',
     _eb.map(x => x.auf ? x.auf.fehler.slice(0, 2).join(' | ') || Math.round(x.auf.h) + ' px' : 'fehlt').join(' · '));
  ok(_eb.every(x => x.nachRender && x.nachTab),
     'ein Neuzeichnen im selben Reiter klappt sie nicht zu, ein Reiterwechsel schon',
     JSON.stringify(_eb.map(x => [x.nachRender, x.nachTab])));

  // ── Die Ruheständler stehen am Ende, zu [§C40] ─────────────────────
  //    Unter Gesamt, unter den Positionen und unter den Teams eine Zeile,
  //    die aufklappt. Darüber steht er nicht mehr: die Liste ist die der
  //    aktiven Liga. Aufgeklappt läuft keine Zeile über den Rand, und ein
  //    zweiter Einblick im selben Reiter klappt den ersten nicht zu — mit
  //    EINEM gemerkten Wert stand die Rollen-Landkarte nach dem nächsten
  //    Neuzeichnen geschlossen da.
  const ruhe = await page.evaluate(async (pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    const M = K("players.find(p => p.name === 'Martin').id");
    // Wie der Knopf: der Karriere-Teil wird vor dem Setzen gerechnet [§C40].
    K(`(() => { const p = pmap()['${M}'], t = Date.parse('2026-08-26T19:30:00Z'), k = _ruheKarriereBauen(p.id);
      p.retired_at = new Date(t).toISOString(); p.retired_stand = {v:RUHE_STAND_FASSUNG, t, karriere:k, abschluss:null};
      invalidateCache(); })(); 'x'`);
    const W = document.documentElement.clientWidth, out = {};
    for(const [name, setz, key] of [['gesamt', "tab='ranking';period='all'", 'ruhe_liga'],
        ['positionen', "tab='positions';period='season';rankMetric='atk'", 'ruhe_pos'],
        ['teams', "tab='teams';period='season'", 'ruhe_teams']]){
      K(`closeSheet(true); ${setz}; einblickOffen=''; render(); 'x'`);
      const box = document.querySelector('#main [data-einblick="' + key + '"]');
      if(!box){ out[name] = {fehlt:true}; continue; }
      const ausserhalb = [...document.querySelectorAll('#main [data-detail="' + M + '"], #main [data-team*="' + M + '"]')]
        .filter(e => !box.contains(e)).length;
      const leer = !box.querySelector('.einblick-i').innerHTML.trim();
      box.querySelector('.einblick-k').click();
      const i = box.querySelector('.einblick-i');
      const drin = i.querySelectorAll('[data-detail="' + M + '"], [data-team*="' + M + '"]').length;
      const raus = [...i.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect();
        return r.width && (r.right > W + 1 || r.left < -1); }).length;
      const ohneRang = !i.querySelector('.rrow .pos') && !i.querySelector('.tm-top');
      out[name] = {ausserhalb, leer, drin, raus, ohneRang, fehler: pruefen(box).fehler.slice(0, 2)};
    }
    K(`closeSheet(true); tab='positions'; einblickOffen='rollen ruhe_pos'; render(); 'x'`);
    out.beide = document.querySelectorAll('#main .einblick.auf').length;
    // Der Abschied: ein langes Blatt aus dem Baukasten der Rückblicke. Kein
    // Teil läuft über den Rand, kein Text endet mit „…", und die Karte im
    // Feed trägt dieselbe Bühne.
    K(`closeSheet(true); zeigeAbschied('${M}'); 'x'`);
    document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
    const sh = document.getElementById('sheet');
    // Die Reihe der Kapitelknöpfe wischt quer, wie jede Reihe von Chips.
    out.abschied = {
      abschnitte: [...sh.querySelectorAll('.rcp-section, .rcp-kap h4')].map(e => e.textContent.trim().replace(/\d+$/, '').trim()),
      raus: [...sh.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect();
        return r.width && !e.closest('.rcp-weg') && !(e.matches('.ab-strahl') && getComputedStyle(e.closest('.ab-buehne')).overflow === 'hidden') && (r.right > W + 1 || r.left < -1); }).length,
      kurz: [...sh.querySelectorAll('.rcp-zeile-s, .rcp-aw-name, .rcp-aw-val, .ab-duo-t b')]
        .filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent).slice(0, 3),
      gold: !!sh.querySelector('.rcp-label:not(.metall)'),
      fehler: pruefen(sh.querySelector('.ab-buehne')).fehler.slice(0, 2)};
    K(`closeSheet(true); _cache._stories = _buildStories().slice().sort((a,b)=>new Date(b.when)-new Date(a.when)); openNewsFeed(); _newsFeedRest(); 'x'`);
    const karte = document.querySelector('.nf-card .nf-abschied');
    const kc = karte && karte.closest('.nf-card');
    out.karte = kc ? {brk: kc.querySelectorAll('.nf-brk-m').length === 1,
      // Der Strahlenkranz ist größer als die Bühne, und sie schneidet ihn ab.
      raus: [...kc.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(), k = kc.getBoundingClientRect();
        return r.width && !(e.matches('.nf-ab-strahl') && getComputedStyle(e.closest('.nf-abschied')).overflow === 'hidden') && (r.right > k.right + 1 || r.left < k.left - 1); }).length} : null;
    K('closeSheet(true); "x"');
    K(`pmap()['${M}'].retired_at = null; pmap()['${M}'].retired_stand = null; einblickOffen=''; invalidateCache(); tab='ranking'; period='season'; render(); 'x'`);
    return out;
  }, PRUEFEN.toString());
  const _ru = [ruhe.gesamt, ruhe.positionen, ruhe.teams];
  ok(_ru.every(x => x && !x.fehlt && x.ausserhalb === 0 && x.leer && x.drin > 0),
     'Gesamt, Positionen und Teams zeigen den Ruheständler nur in der Zeile am Ende, zu und ohne Inhalt',
     JSON.stringify(ruhe));
  ok(_ru.every(x => x && x.raus === 0 && x.ohneRang && !(x.fehler || []).length),
     'aufgeklappt läuft keine Zeile bei 360 px über den Rand, und keine trägt einen Platz',
     JSON.stringify(_ru.map(x => x && [x.raus, x.ohneRang, x.fehler])));
  ok(ruhe.beide === 2, 'zwei Einblicke im selben Reiter bleiben beide offen', String(ruhe.beide));
  const _ab = ruhe.abschied || {};
  ok(['Saison für Saison', 'Besondere Momente', 'Die besten Partner', 'Gegenüber', 'Die Stärken',
      'Rekorde beim Abschied', 'Auszeichnungen'].every(t => (_ab.abschnitte || []).includes(t)),
     'der Abschied erzählt die Laufbahn: Saisons, Momente, Partner, Gegner, Stärken, Rekorde, Auszeichnungen',
     (_ab.abschnitte || []).join(' · '));
  ok(_ab.raus === 0 && !(_ab.kurz || []).length && !(_ab.fehler || []).length && !_ab.gold,
     'bei 360 px läuft im Abschied nichts über den Rand, nichts wird gekürzt, und die Marke ist Metall statt Gold',
     JSON.stringify({raus:_ab.raus, kurz:_ab.kurz, fehler:_ab.fehler, gold:_ab.gold}));
  ok(ruhe.karte && ruhe.karte.brk && ruhe.karte.raus === 0,
     'im Feed steht das Karriereende als Breaking-Karte mit seiner Bühne, nichts ragt hinaus', JSON.stringify(ruhe.karte));

  // ── Entfernen heißt bei Partien nicht Löschen [§C40] ──────────────
  //    „Komplett löschen" ließ in jeder Partie ein Fragezeichen zurück. Mit
  //    Partien bietet das Blatt das Karriereende und das Ausblenden an, und
  //    wer schon aufgehört hat, bekommt das Karriereende nicht ein zweites Mal.
  const weg = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const sh = document.getElementById('sheet');
    const blick = async (pid) => {
      K(`closeSheet(true); showPlayer('${pid}'); 'x'`);
      for(let t = 0; t < 40 && !document.getElementById('delPlayer'); t++) await new Promise(r => setTimeout(r, 50));
      document.getElementById('delPlayer').click();
      for(let t = 0; t < 20 && !sh.querySelector('.pp-weg'); t++) await new Promise(r => setTimeout(r, 50));
      document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
      const W = window.innerWidth;
      return {weg: !!sh.querySelector('.pp-weg'), loeschen: !!sh.querySelector('#deletePlayerBtn'),
        ende: !!sh.querySelector('#retirePlayerBtn'), aus: !!sh.querySelector('#hidePlayerBtn'),
        raus: [...sh.querySelectorAll('.pp-weg *')].filter(e => { const r = e.getBoundingClientRect();
          return r.width && (r.right > W + 1 || r.left < -1); }).length};
    };
    const pid = K('players.find(p => matches.some(m => [m.a1,m.a2,m.b1,m.b2].includes(p.id))).id');
    const aktiv = await blick(pid);
    // Wie der Knopf: der Karriere-Teil wird vor dem Setzen gerechnet [§C40].
    K(`(() => { const p = pmap()['${pid}'], t = Date.now() - 864e5, k = _ruheKarriereBauen(p.id);
      p.retired_at = new Date(t).toISOString(); p.retired_stand = {v:RUHE_STAND_FASSUNG, t, karriere:k, abschluss:null};
      invalidateCache(); })(); 'x'`);
    const ruhend = await blick(pid);
    K(`closeSheet(true); pmap()['${pid}'].retired_at = null; pmap()['${pid}'].retired_stand = null; invalidateCache(); 'x'`);
    return {aktiv, ruhend};
  });
  ok(weg.aktiv.weg && !weg.aktiv.loeschen && weg.aktiv.ende && weg.aktiv.aus && weg.aktiv.raus === 0
     && weg.ruhend.weg && !weg.ruhend.loeschen && !weg.ruhend.ende && weg.ruhend.aus,
     'wer Partien hat, wird nicht gelöscht: das Blatt bietet Karriereende und Ausblenden, ein Ruheständler nur das Ausblenden',
     JSON.stringify(weg));

  // ── Keine Partie nach dem Karriereende [§C40] ─────────────────────
  //    Das Bearbeiten einer Partie bot jeden Spieler an. Wer vor ihr
  //    aufgehört hat, steht nicht zur Wahl; wer schon in ihr steht, bleibt
  //    wählbar, und vor dem Karriereende gehört er dazu.
  const bearb = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const r = JSON.parse(K(`(() => {
      const ms = matches.slice().sort((a,b) => mts(a) - mts(b));
      const mitte = mts(ms[Math.floor(ms.length / 2)]);
      const p = players.find(x => ms.some(m => mts(m) > mitte && [m.a1,m.a2,m.b1,m.b2].includes(x.id)));
      p.retired_at = new Date(mitte).toISOString(); invalidateCache();
      const ohne = ms.find(m => mts(m) > mitte && ![m.a1,m.a2,m.b1,m.b2].includes(p.id));
      const mit = ms.find(m => mts(m) > mitte && [m.a1,m.a2,m.b1,m.b2].includes(p.id));
      const frueh = ms.find(m => mts(m) < mitte && ![m.a1,m.a2,m.b1,m.b2].includes(p.id));
      const angeboten = m => { closeSheet(true); showEditMatch(m.id);
        return !!document.querySelector('#sheet select[data-ep="A1"] option[value="' + p.id + '"]'); };
      const out = {nachher: angeboten(ohne), drin: angeboten(mit), vorher: angeboten(frueh)};
      // Auch gesetzt, etwa über ein altes Formular, speichert es nicht.
      closeSheet(true); showEditMatch(ohne.id);
      E.A1 = p.id; document.querySelector('#sheet [data-ep="A1"]').dispatchEvent(new Event('change'));
      const sel = document.querySelector('#sheet select[data-ep="A1"]');
      const o = document.createElement('option'); o.value = p.id; sel.appendChild(o); sel.value = p.id;
      sel.dispatchEvent(new Event('change'));
      out.gesperrt = document.getElementById('saveEdit').disabled;
      out.hinweis = document.getElementById('editWarn').textContent;
      closeSheet(true); p.retired_at = null; invalidateCache();
      return JSON.stringify(out);
    })()`));
    return r;
  });
  ok(!bearb.nachher && bearb.drin && bearb.vorher && bearb.gesperrt && /Karriere/.test(bearb.hinweis),
     'eine Partie nach dem Karriereende bietet den Ruheständler nicht an und speichert ihn nicht, eine davor schon',
     JSON.stringify(bearb));

  // ── Der Positionsverlauf zeigt sich selbst ───────────────────────
  //    Die Karte unter „Mehr zur Saison" trug die Elo der ersten drei —
  //    eine andere Grafik als das Blatt, das sie öffnet. Jetzt trägt sie
  //    denselben Verlauf vereinfacht: eine Linie je Spieler, der im Blatt
  //    eine Kurve hat, und die ersten drei darunter. Sie steht UNTER der
  //    Rangliste, ganz im Bild, und kein Text liegt auf einem anderen.
  const posKarte = await page.evaluate((pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true); tab='ranking'; period='season'; ligaSeasonId=''; render(); 'x'`);
    const karte = document.querySelector('#main .seasontools .st-card.pos');
    const liste = document.querySelector('#main .rlist');
    if(!karte || !liste) return {fehlt:true};
    const r = karte.getBoundingClientRect();
    const out = {
      gross: karte.classList.contains('gross'),
      linien: karte.querySelectorAll('.posv-mini-l').length,
      soll: K(`getSeasonPositionHistory(ligaSaisonId()).activeIds.filter(id => getSeasonPositionHistory(ligaSaisonId()).positionsByDay[id].some(p => p !== null)).length`),
      legende: karte.querySelectorAll('.posv-mini-lg span').length,
      unterListe: r.top >= liste.getBoundingClientRect().bottom - 1,
      erste: karte === document.querySelector('#main .seasontools .st-card'),
      imBild: r.left >= 0 && r.right <= window.innerWidth + .5,
      fehler: pruefen(karte).fehler
    };
    karte.click();
    document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
    out.oeffnet = document.getElementById('sheetBg').classList.contains('show') && !!document.querySelector('#sheet svg');
    K(`closeSheet(true); 'x'`);
    return out;
  }, PRUEFEN.toString());
  ok(!posKarte.fehlt && posKarte.gross && posKarte.linien >= 2 && posKarte.linien === posKarte.soll
     && posKarte.legende === Math.min(3, posKarte.soll) && posKarte.unterListe && posKarte.erste
     && posKarte.imBild && posKarte.fehler.length === 0 && posKarte.oeffnet,
     'der Positionsverlauf steht unter der Rangliste als erste Karte, zeigt jede Linie des Verlaufs und öffnet ihn',
     JSON.stringify(Object.assign({}, posKarte, {fehler: (posKarte.fehler || []).slice(0, 2)})));
  // „In Zahlen" im Duo-Blatt trug „Zu Null" und „10:0" mit derselben Zahl:
  // eine Partie bis zehn ohne Gegentor ist ein 10:0.
  const duoZahlen = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const paar = JSON.parse(K(`JSON.stringify((()=>{ const ids = activePlayers().map(p => p.id);
      for(const a of ids) for(const b of ids) if(a < b){ const d = teamDetail(a, b); if(d && d.games >= 2 && d.shutouts > 0) return [a, b]; }
      return null; })())`));
    if(!paar) return {fehlt:true};
    K(`closeSheet(true); showTeam(${JSON.stringify(paar[0])}, ${JSON.stringify(paar[1])}); 'x'`);
    const karte = [...document.querySelectorAll('#sheet .rcp-karte')].find(e => /In Zahlen/i.test((e.querySelector('.rcp-section') || {}).textContent || ''));
    const etiketten = karte ? [...karte.querySelectorAll('.rcp-z-l')].map(k => k.textContent) : [];
    K(`closeSheet(true); 'x'`);
    return {etiketten};
  });
  ok(!duoZahlen.fehlt && duoZahlen.etiketten.some(e => /Zu Null/i.test(e)) && !duoZahlen.etiketten.some(e => /10:0/.test(e)),
     'im Duo-Blatt steht „Zu Null" einmal, ohne „10:0" daneben', JSON.stringify(duoZahlen));

  // Die Ewige Tafel ist alle Saisons zugleich: Positionsverlauf und
  // Rückblick eines Monats standen unter ihr, als gehörten sie zu ihr. Unter
  // Gesamt bleibt nur die Tafel der Ruheständler [§C40].
  const gesamtWerkzeug = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true); tab='ranking'; period='all'; render(); 'x'`);
    const out = {karten: document.querySelectorAll('#main .seasontools .st-card').length,
      kopf: [...document.querySelectorAll('#main .st-sec')].map(e => e.textContent.trim()),
      ruhe: !!document.querySelector('#main .seasontools [data-einblick="ruhe_liga"]'),
      ruheSoll: K('ruhestandSpieler().length') > 0};
    K(`closeSheet(true); period='season'; render(); 'x'`);
    out.saison = document.querySelectorAll('#main .seasontools .st-card').length;
    return out;
  });
  ok(gesamtWerkzeug.karten === 0 && gesamtWerkzeug.kopf.length === 0 && gesamtWerkzeug.saison > 0
     && gesamtWerkzeug.ruhe === gesamtWerkzeug.ruheSoll,
     'unter der Ewigen Tafel stehen kein Positionsverlauf und kein Saison-Rückblick, nur die Ruheständler',
     JSON.stringify(gesamtWerkzeug));

  // ── Der Positionsverlauf liest sich als Tabelle über die Zeit ─────
  //    Er zeigte gerade Linien, die Namen mit „…" gekürzt neben dem
  //    Gesicht, einen Hinweis „Linie oder Gesicht antippen" und darunter
  //    einen leeren Kasten „Hier stehen die Einzelheiten". Jetzt: Kurven,
  //    die Tabelle des letzten Stands mit der Bewegung seit dem vorletzten
  //    Spieltag, und ein Detail erst, wenn jemand gewählt ist — mit seinem
  //    Platz an jedem Tag. Die Bewegung wird hier aus `positionsByDay`
  //    nachgerechnet, nicht aus dem Markup abgelesen.
  const posv = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true); showPositionHistory(seasons[3].id); 'x'`);
    document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
    const d = K(`getSeasonPositionHistory(seasons[3].id)`);
    const jetzt = id => { const a = d.positionsByDay[id]; for(let i = a.length - 1; i >= 0; i--) if(a[i] !== null) return a[i]; return null; };
    const st = d.spielTage, out = {fehler: []};
    const sh = document.getElementById('sheet');
    const txt = sh.innerText;
    if(/…|antippen|Einzelheiten/.test(txt)) out.fehler.push('Hinweis oder Kürzung: ' + (txt.match(/.{0,20}(…|antippen|Einzelheiten).{0,10}/) || [''])[0]);
    const kurven = [...sh.querySelectorAll('.posv-line')].filter(p => /C/.test(p.getAttribute('d'))).length;
    if(kurven < d.activeIds.length - 1) out.fehler.push('Kurven ' + kurven);
    const ids = d.activeIds.filter(id => jetzt(id) !== null).sort((a, b) => jetzt(a) - jetzt(b));
    const rows = [...sh.querySelectorAll('.posv-row')];
    if(rows.map(r => r.dataset.pid).join() !== ids.join()) out.fehler.push('Reihenfolge der Tabelle');
    rows.forEach(r => {
      const a = d.positionsByDay[r.dataset.pid];
      const n = a[st[st.length - 1] - 1], v = st.length > 1 ? a[st[st.length - 2] - 1] : null;
      const soll = n == null ? '' : v == null ? 'neu' : v > n ? '▲' + (v - n) : v < n ? '▼' + (n - v) : '–';
      const ist = (r.querySelector('.posv-bw') || {}).textContent || '';
      if(ist !== soll) out.fehler.push(r.querySelector('.posv-nm').textContent + ': ' + ist + ' statt ' + soll);
      if(r.querySelector('.posv-nm').scrollWidth > r.querySelector('.posv-nm').clientWidth + 1) out.fehler.push('Name abgeschnitten');
    });
    const det = document.getElementById('posvDetail');
    out.vorher = det.hidden;
    const wahl = rows[2];
    wahl.click();
    document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
    const a = d.positionsByDay[wahl.dataset.pid];
    out.nachher = !det.hidden;
    out.zellen = det.querySelectorAll('.posv-tag').length === st.length;
    out.gold = det.querySelectorAll('.posv-tag.eins').length === st.filter(t => a[t - 1] === 1).length;
    out.hl = wahl.classList.contains('hl') && !!sh.querySelector('.posv-line.hl[data-pid="' + wahl.dataset.pid + '"]');
    K(`closeSheet(true); 'x'`);
    return out;
  });
  ok(posv.fehler.length === 0 && posv.vorher && posv.nachher && posv.zellen && posv.gold && posv.hl,
     'der Positionsverlauf zeigt Kurven, die Tabelle mit ihrer Bewegung und erst nach der Wahl den Platz an jedem Spieltag',
     JSON.stringify(Object.assign({}, posv, {fehler: posv.fehler.slice(0, 3)})));

  // ── Jeder Fun Fact zeichnet seinen Anlass ─────────────────────────
  //    Alle Fun Facts standen als große Zahl links neben ihrem Satz. Jetzt
  //    trägt jede Vorlage ihr Bild — Rennen, Podest, Tauziehen, Pause,
  //    Vitrine … —, und das muss bei 288 und 360 px in seiner Karte bleiben:
  //    kein Text auf einem anderen, keiner abgeschnitten oder mit „…".
  const fakt = await page.evaluate(async (pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true); 'x'`);
    const html = K(`(function(){
      const pm = pmap(), nameOf = pid => (pm[pid]||{}).name || '?', seen = new Set(), out = [];
      [new Date(2026, 7, 26, 15, 5), new Date(2026, 6, 20, 15, 5)].forEach(now => {
        const T = _ambientTemplatePool(now, pm, nameOf);
        for(let seed = 1; seed <= 4; seed++) T.forEach(t => {
          let r = null; try { r = t.make(_ambientRng(seed)); } catch(e){ return; }
          const b = r && r.dataRef && r.dataRef.bild;
          if(!b || seen.has(b.f + (b.ins ? 'i' : ''))) return; seen.add(b.f + (b.ins ? 'i' : ''));
          out.push(_newsCardHtmlM2({id:'ffb_' + t.key, title:r.title, desc:r.desc, when:now, cat:r.cat, ic:r.ic,
            dataRef:Object.assign({type:'ambient', sub:t.key}, r.dataRef)}, false, false, ''));
        });
      });
      // Gespeicherte Karten tragen die alten Bildformen weiter: das Podest
      // kommt seit den acht Fragen aus keiner Vorlage mehr, wird aber
      // gezeichnet, solange eine gespeicherte Karte es trägt [§C33].
      const ids = activePlayers().slice(0, 3).map(p => p.id);
      [['ffb_podest', false], ['ffb_podest_i', true]].forEach(([id, ins]) => out.push(_newsCardHtmlM2({id,
        title:nameOf(ids[0]) + ' führt die Wertung an', desc:'Dahinter folgen zwei.', when:new Date(2026, 7, 26), cat:'personal', ic:'trophy',
        dataRef:{type:'ambient', sub:'fun_leader', ambientPid:ids[0], bild:Object.assign({f:'podest',
          r:ids.map((p, k) => ({p, t:(1500 - k * 40) + ' Elo', n:1500 - k * 40, w:1 - k * .03}))}, ins ? {ins:true} : {})}}, false, false, '')));
      out.push(_newsCardHtmlM2({id:'ffb_pause', title:'5 Tage ohne Spiel', desc:'Die längste Pause der Liga waren 9 Tage.',
        when:new Date(2026, 7, 26), cat:'fun', ic:'clock', dataRef:{type:'dry_spell', daysSince:5, maxGapDays:9}}, false, false, ''));
      return out.join('');
    })()`);
    const w = document.createElement('div');
    w.className = 'nf-wrap';
    document.body.appendChild(w);
    const out = {formen:0, fehler:[], podeste:0, sockel:[]};
    for(const breite of [288, 360]){
      w.style.cssText = 'position:absolute;left:0;top:0;width:' + breite + 'px;z-index:99999';
      w.innerHTML = html;
      w.querySelectorAll('.nf-card').forEach(c => { c.style.contentVisibility = 'visible'; });
      document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} });
      await new Promise(r => requestAnimationFrame(r));
      const ffs = [...w.querySelectorAll('.ff')];
      out.formen = Math.max(out.formen, ffs.length);
      ffs.forEach(ff => {
        const k = ff.closest('.nf-card').dataset.sid + ' ' + breite + ': ';
        const r = ff.getBoundingClientRect();
        ff.querySelectorAll('*').forEach(e => {
          const b = e.getBoundingClientRect();
          if(b.width && (b.right > r.right + .5 || b.left < r.left - .5)) out.fehler.push(k + 'läuft hinaus ' + (e.className.baseVal ?? e.className));
        });
        pruefen(ff).fehler.forEach(f => out.fehler.push(k + f));
        // Der Sockel trägt seinen Inhalt: Wert und Ziffer liegen in ihm, und
        // die Stufen fallen von Platz 1 nach 3. Platz 3 war 30 px hoch für
        // 43 px Inhalt, und seine Ziffer hing unter dem Podium heraus.
        ff.querySelectorAll('.ff-pd').forEach(pd => {
          out.podeste++;
          const hoehe = {};
          pd.querySelectorAll('.ff-pd-s').forEach(s => {
            const em = s.querySelector('em'), r = em.getBoundingClientRect();
            const p = (s.className.match(/\bp(\d)\b/) || [])[1];
            hoehe[p] = r.height;
            [...em.children].forEach(e => {
              const b = e.getBoundingClientRect();
              if(b.bottom > r.bottom + .5 || b.top < r.top - .5)
                out.sockel.push(k + 'Platz ' + p + ': ' + e.tagName + ' ragt ' + (b.bottom - r.bottom).toFixed(1) + ' px aus dem Sockel');
            });
            if(em.scrollHeight > em.clientHeight) out.sockel.push(k + 'Platz ' + p + ' läuft über: ' + em.scrollHeight + ' > ' + em.clientHeight);
          });
          const st = ['1', '2', '3'].filter(x => x in hoehe).map(x => hoehe[x]);
          if(st.some((h, i) => i && h >= st[i - 1])) out.sockel.push(k + 'die Stufen fallen nicht: ' + st.join(' / '));
        });
      });
    }
    w.remove();
    return out;
  }, PRUEFEN.toString());
  ok(fakt.podeste >= 2 && fakt.sockel.length === 0,
     'im Fun-Fact-Podest trägt jeder Sockel seinen Wert und seine Ziffer, und die Stufen fallen von Platz 1 nach 3',
     fakt.podeste + ' Podeste · ' + fakt.sockel.slice(0, 4).join(' | '));
  ok(fakt.formen >= 11 && fakt.fehler.length === 0,
     'jedes Fun-Fact-Bild bleibt bei 288 und 360 px in seiner Karte, ohne Text auf Text und ohne Kürzung',
     fakt.formen + ' Bilder · ' + fakt.fehler.slice(0, 4).join(' | '));

  // ── Die Siegchance steht beim Aufstellen unter der Score-Karte ────
  //    Ohne Erklärsatz, aus derselben Rechnung, mit der die Partie danach
  //    gewertet wird, und in der Vorschau nach dem Stand nicht noch einmal.
  const chance = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`tab='match'; M={A1:'',A2:'',B1:'',B2:'',pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:0,sb:0}; render(); updatePreview(); 'x'`);
    const leer = !document.querySelector('#chanceSlot .prob');
    K(`M.A1=players[8].id; M.A2=players[10].id; M.B1=players[3].id; M.B2=players[1].id; updatePreview(); 'x'`);
    const box = document.querySelector('#chanceSlot .m-chance');
    const soll = Math.round(K('computeMatch(teamsFromM().teamA, teamsFromM().teamB, "A", 10, 0).expA') * 100);
    const pa = box ? parseInt(box.querySelector('.pa').textContent, 10) : null;
    const pb = box ? parseInt(box.querySelector('.pb').textContent, 10) : null;
    const unter = box ? box.getBoundingClientRect().top >= document.querySelector('.score-board').getBoundingClientRect().bottom - 1 : false;
    const text = box ? box.textContent : '';
    K(`M.sa=10; M.sb=7; updatePreview(); 'x'`);
    const doppelt = document.querySelectorAll('#main .prob').length;
    K(`M={A1:'',A2:'',B1:'',B2:'',pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:0,sb:0}; tab='ranking'; render(); 'x'`);
    return {leer, da:!!box, pa, pb, soll, unter, erklaert:/Elo beider|Rechnung|aus der Elo/i.test(text), doppelt};
  });
  ok(chance.leer && chance.da && chance.pa === chance.soll && chance.pa + chance.pb === 100 && chance.unter
     && !chance.erklaert && chance.doppelt === 1,
     'die Siegchance steht beim Aufstellen unter der Score-Karte, ohne Erklärsatz und nur einmal',
     JSON.stringify(chance));

  // ── Jede Begegnung im Direkten Vergleich ──────────────────────────
  //    Ein Balken je Begegnung als Gegner, höchstens die letzten vierzig,
  //    und die Zahlen daneben zählen die gezeigten Siege — nachgerechnet
  //    an den rohen Partien.
  const vergleich = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const a = K('players.find(p=>p.name==="Leon").id'), b = K('players.find(p=>p.name==="Martin").id');
    K(`showH2H(${JSON.stringify(a)}, ${JSON.stringify(b)}); 'x'`);
    const ms = K(`matches.filter(m => [m.a1,m.a2,m.b1,m.b2].includes(${JSON.stringify(a)}) && [m.a1,m.a2,m.b1,m.b2].includes(${JSON.stringify(b)})
      && ((m.a1===${JSON.stringify(a)}||m.a2===${JSON.stringify(a)}) !== (m.a1===${JSON.stringify(b)}||m.a2===${JSON.stringify(b)})))
      .sort((x,y)=>mts(x)-mts(y)).slice(-40).map(m => (m.a1===${JSON.stringify(a)}||m.a2===${JSON.stringify(a)}) ? m.winner==='A' : m.winner==='B')`);
    const box = document.querySelector('#sheet .h2h-bg'), zahl = box && box.querySelector('.h2h-bg-n b');
    const alle = K(`h2hDetail(${JSON.stringify(a)}, ${JSON.stringify(b)}).asOppForA.g`);
    const res = {n: box ? box.querySelectorAll('rect').length : 0, soll: ms.length, alle,
      aw: zahl ? +zahl.textContent : null, aSoll: ms.filter(Boolean).length,
      gruen: box ? box.querySelectorAll('rect.w').length : 0};
    K('closeSheet(true)');
    return res;
  });
  // Die Zahlen an den Enden stehen nur über die letzten vierzig: zeigt die
  // Zeichnung jede Partie, wären es die Zahlen der Leiste „Als Gegner“.
  ok(vergleich.n === vergleich.soll && vergleich.n > 10 && vergleich.gruen === vergleich.aSoll
     && (vergleich.alle > vergleich.n ? vergleich.aw === vergleich.aSoll : vergleich.aw === null),
     'der Direkte Vergleich zeigt jede der letzten Begegnungen als Balken und zählt die Siege wie die Partien',
     JSON.stringify(vergleich));

  // ── Der Direkte Vergleich sagt jedes einmal ───────────────────────
  //    Die Karte „Als Gegner“ nannte unter dem Kopf noch einmal „Leon vs
  //    Maxi“, neben „Als Team“ und „Als Gegner“ stand die Zahl der Partien,
  //    die Siege und Niederlagen darunter schon ergeben, und die Zeichnung
  //    trug an ihren Enden dieselben zwei Zahlen wie die Leiste, auch wenn
  //    sie jede Partie zeigte. Jede Zeile einer Liste — im Vergleich, im Duo,
  //    in einem Award-Blatt — trug Tag und Uhrzeit [§C45].
  const duell = await page.evaluate(() => {
    const E = window.__k.eval.bind(window.__k);
    const ids = E('activePlayers().map(p => p.id)'), paare = [];
    for(let i = 0; i < ids.length; i++) for(let j = i + 1; j < ids.length; j++) paare.push([ids[i], ids[j]]);
    const f = [], uhr = /\d\d\.\d\d\.,? \d\d:\d\d/;
    let n = 0, mitZahl = 0, ohneZahl = 0, zeilen = 0;
    const blatt = () => document.getElementById('sheet');
    for(const [a, b] of paare){
      E(`closeSheet(true); showH2H('${a}','${b}')`);
      const s = blatt();
      if(!s || !s.querySelector('.paar-zeile')) continue;
      n++;
      const t = s.innerText, wer = E(`pname('${a}') + '/' + pname('${b}')`);
      if(t.replace(/\s+/g, ' ').split(E(`pname('${a}') + ' gegen ' + pname('${b}')`)).length !== 2) f.push(wer + ': die Namen zweimal');
      if([...s.querySelectorAll('.rcp-section')].some(k => /^Als (Team|Gegner)/.test(k.textContent.trim()) && /\d/.test(k.textContent))) f.push(wer + ': Zahl neben dem Kopf');
      if(uhr.test(t)) f.push(wer + ': Uhrzeit in der Liste');
      const g = E(`h2hDetail('${a}','${b}').asOppForA.g`), bg = s.querySelector('.h2h-bg');
      if(bg){
        const z = bg.querySelectorAll('.h2h-bg-n b').length;
        if(g > 40){ mitZahl++; if(z !== 2) f.push(wer + ': die letzten vierzig ohne Zahlen'); }
        else { ohneZahl++; if(z) f.push(wer + ': die Zeichnung wiederholt die Leiste'); }
      }
      E(`closeSheet(true); showTeam('${a}','${b}')`);
      const d = blatt();
      if(d && uhr.test(d.innerText)) f.push('Duo ' + wer + ': Uhrzeit in der Liste');
      // Jede Zeile einer Partie nennt ihren Tag, auch die Überraschung.
      if(d) for(const r of d.querySelectorAll('[data-match]')){ zeilen++;
        if(!/\d\d\.\d\d\./.test(r.innerText)) f.push('Duo ' + wer + ': Zeile ohne Tag ' + r.innerText.replace(/\s+/g, ' ').slice(0, 40)); }
    }
    for(const k of E('Object.keys(AWARD_META)')){
      E(`closeSheet(true); showAward('${k}')`);
      const s = blatt();
      if(s && uhr.test(s.innerText)) f.push('Award ' + k + ': Uhrzeit');
    }
    E('closeSheet(true)');
    return {f: f.slice(0, 6), n, mitZahl, ohneZahl, zeilen};
  });
  ok(!duell.f.length && duell.n > 10 && duell.mitZahl > 0 && duell.ohneZahl > 0 && duell.zeilen > 50,
     'der Direkte Vergleich nennt die Namen einmal und keine Zahl neben „Als Team“ und „Als Gegner“, die Zeichnung Zahlen nur über die letzten vierzig; Vergleich, Duo und Award-Blätter nennen je Zeile den Tag ohne Uhrzeit, im Duo jede Zeile',
     duell.f.length ? duell.f.join(' | ') : JSON.stringify(duell));

  // ── Die Rückblicke zeigen, wie es dazu kam ───────────────────────
  //    Woche: sieben Tage des Helden und das Feld; Tag: Bahn, Elo und
  //    Feld; Saison: Rangliste zuerst, darunter Titelrennen, Tage an der
  //    Spitze und die Saison des Meisters.
  const rueck = await page.evaluate(async (pruefenSrc) => {
    const pruefen = eval('(' + pruefenSrc + ')');
    const K = window.__k.eval.bind(window.__k);
    const warte = () => new Promise(r => setTimeout(r, 450));
    const fehler = h => { document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} }); return pruefen(h).fehler; };
    // Die Laufbahn, die Auszeichnungen und die Rekorde einer Woche kommen
    // nach, wenn das Blatt steht (`rcpSpaetLaden`).
    const spaet = async () => { for(let t = 0; t < 40 && document.querySelector('#sheet [data-rcp-spaet]'); t++) await new Promise(r => setTimeout(r, 100)); };
    // Die Grafiken bei 360 px: nichts ragt seitlich heraus, der Platzhalter
    // ist ersetzt, die neuen Zeichen stehen zu dritt, kein Rekordname bricht
    // mitten im Wort, jedes Stück einer Laufbahn-Bahn liegt in ihr, kein Text
    // liegt auf einem anderen — und ohne Ende bewegt sich nur der Sieger:
    // sein Strahlenkranz und das Licht auf seiner Karte [§C43].
    const grafik = (sh, sieger) => {
      document.getAnimations().forEach(a => { try { if(a.effect.getTiming().iterations !== Infinity) a.finish(); } catch(e){} });
      const endlos = document.getAnimations().filter(a => a.effect && a.effect.target && sh.contains(a.effect.target)
          && a.effect.getTiming().iterations === Infinity)
        .map(a => a.effect.target).filter(t => !t.matches('.nf-ms-strahl') && !(t.matches('.glanz-bahn') && t.parentElement.matches(sieger)))
        .map(t => String(t.className && t.className.baseVal != null ? t.className.baseVal : t.className));
      const zeichen = [...sh.querySelectorAll('.rcp-is .nd-is-sp')].slice(0, 3).map(e => Math.round(e.getBoundingClientRect().top));
      const gebrochen = [];
      sh.querySelectorAll('.rcp-rw-r b').forEach(b => {
        const n = b.firstChild; if(!n) return;
        let i = 0;
        n.textContent.split(' ').forEach(w => {
          const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + w.length);
          if([...rg.getClientRects()].filter(r => r.width > 0).length > 1) gebrochen.push(w);
          i += w.length + 1;
        });
      });
      const ausBahn = [...sh.querySelectorAll('.rcp-lb-b i')].filter(i => {
        const r = i.getBoundingClientRect(), b = i.parentElement.getBoundingClientRect();
        return r.left < b.left - .6 || r.right > b.right + .6;
      }).length;
      return {breit:sh.scrollWidth - sh.clientWidth, offen:sh.querySelectorAll('[data-rcp-spaet]').length,
        bahnen:sh.querySelectorAll('.rcp-lb-z').length, ausBahn, zeichen, gebrochen, endlos,
        fehler:[...sh.querySelectorAll('.rcp-team, .rcp-kal, .rcp-tab, .rcp-lb, .rcp-rw, .rcp-bns, .rcp-is')].flatMap(fehler)};
    };
    const out = {};
    K(`closeSheet(true); showPotwRecap({woche:'2026-08-17'}); 'x'`); await warte(); await spaet();
    let sh = document.getElementById('sheet');
    const wochenMs = K(`matches.filter(m => tagKey(mts(m)) >= '2026-08-17' && tagKey(mts(m)) <= '2026-08-23')`);
    const imFeld = new Set(); wochenMs.forEach(m => [m.a1, m.a2, m.b1, m.b2].forEach(x => imFeld.add(x)));
    out.woche = {titel: /KW 34/.test(sh.textContent) ? 'KW 34' : '', tage: sh.querySelectorAll('.rcp-wo-t').length,
      feld: sh.querySelectorAll('.rcp-feld-z').length, soll: imFeld.size, held: sh.querySelectorAll('.rcp-feld-z.held').length,
      fehler: [...sh.querySelectorAll('.rcp-feld, .rcp-woche')].flatMap(fehler)};
    // Die Auszeichnungen der Woche nennen, wen die Rechnung des
    // Awards-Reiters für DIESE Woche nennt; die Zahlen der Woche zählen
    // nach; der Held steht auf seiner Bühne, die vier Zahlen zwei mal zwei.
    const soll = JSON.parse(K(`(function(){ const v = awWeekStart; awWeekStart = new Date(2026, 7, 17);
      const R = awardRankings('week'); awWeekStart = v;
      const o = {}; Object.keys(AW_WERT).forEach(k => { const t = awTop(k, R);
        if(t.length) o[k] = _awNameVon(k, t[0]) + (t.length > 1 ? ' +' + (t.length - 1) : ''); });
      return JSON.stringify(o); })()`));
    // Die Kachel des Awards-Reiters: der Name im Namen, „+N" als Marke auf
    // der Kante.
    const kacheln = [...sh.querySelectorAll('[data-potw-award]')].map(e => ({k:e.dataset.potwAward,
      name:e.querySelector('.aw-t-name').textContent.trim()
        + (e.querySelector('.aw-t-gleich') ? ' ' + e.querySelector('.aw-t-gleich').textContent.trim() : '')}));
    const zahlenAb = [...sh.querySelectorAll('.rcp-section')].find(x => /Woche in Zahlen/.test(x.textContent));
    const nach = (el, cls) => { for(let e = el && el.nextElementSibling; e; e = e.nextElementSibling) if(e.classList.contains(cls)) return e; return null; };
    const zahlenZ = nach(zahlenAb, 'rcp-z'), kal = nach(zahlenAb, 'rcp-kal');
    const zellen = zahlenZ ? [...zahlenZ.querySelectorAll('.rcp-z-s')].map(z => z.textContent.replace(/\s+/g, ' ').trim()) : [];
    const tageSoll = new Set(wochenMs.map(m => K(`tagKey(mts(${JSON.stringify(m)}))`))).size;
    const heldZ = [...sh.querySelectorAll('.rcp-held .rcp-z-s')].map(z => Math.round(z.getBoundingClientRect().top));
    const held = sh.querySelector('.rcp-held');
    out.wocheAw = {kacheln:kacheln.length, falsch:kacheln.filter(k => soll[k.k] !== k.name),
      zahlen:zellen, tageSoll, reihen:new Set(heldZ).size, zellenHeld:heldZ.length,
      kalTage:kal ? kal.querySelectorAll('.rcp-kal-t').length : 0,
      kalPartien:kal ? [...kal.querySelectorAll('.rcp-kal-t b')].reduce((n, b) => n + +b.textContent, 0) : 0, partien:wochenMs.length,
      strahl:!!(held && held.querySelector('.rcp-held-av > .nf-ms-strahl')), stapel:held ? getComputedStyle(held).isolation : ''};
    out.wocheGrafik = grafik(sh, '.rcp-held');
    K(`closeSheet(true); showPotdRecap({force:true, tag:'2026-08-24'}); 'x'`); await warte();
    sh = document.getElementById('sheet');
    const tagMs = K(`matches.filter(m => tagKey(mts(m)) === '2026-08-24').length`);
    out.tag = {bahn: !!sh.querySelector('.nd-bahn'), zeilen: sh.querySelectorAll('.nd-tml').length, elo: !!sh.querySelector('.rcp-elo svg'),
      feld: sh.querySelectorAll('.rcp-feld-z').length, partien: tagMs, datum: /24\. August/.test(sh.textContent),
      // Der Spieler des Tages steht vor dem Strahlenkranz, und jede Partie
      // setzt ihren Punkt, wenn die Linie bei ihr ankommt: der Anteil am Weg
      // steigt und endet bei eins.
      strahl: !!sh.querySelector('.rcp-held.mit-strahl .rcp-held-av > .nf-ms-strahl'),
      punkte: [...sh.querySelectorAll('.rcp-elo circle')].map(c => +c.style.getPropertyValue('--i')),
      punktAnim: [...new Set([...sh.querySelectorAll('.rcp-elo circle')].map(c => getComputedStyle(c).animationName))],
      fehler: [...sh.querySelectorAll('.rcp-feld, .rcp-elo')].flatMap(fehler)};
    K(`closeSheet(true); showSeasonRecap(seasons.find(s=>s.id==='2026-07')); 'x'`); await warte(); await spaet();
    sh = document.getElementById('sheet');
    const kopf = [...sh.querySelectorAll('.rcp-section')].map(x => x.textContent.replace(/\d+/g, '').trim());
    // Gegenüber dem Vormonat: die Unterschiede der Eckdaten und die
    // Plätze, nachgerechnet aus den Ranglisten beider Monate.
    const vgl = JSON.parse(K(`(function(){ const a = saisonRang('2026-07'), b = saisonRang('2026-06');
      const vor = {}; b.forEach((e, i) => { vor[e.id] = i + 1; });
      const w = a.map((e, i) => ({n:pname(e.id), d:vor[e.id] ? vor[e.id] - (i + 1) : null})).filter(x => x.d != null);
      const max = Math.max(...w.map(x => x.d)), min = Math.min(...w.map(x => x.d));
      return JSON.stringify({ms:matchesInSeason('2026-07').length - matchesInSeason('2026-06').length,
        auf:w.filter(x => x.d === max).map(x => x.n), ab:w.filter(x => x.d === min).map(x => x.n), max, min}); })()`));
    // Die Eckdaten unter dem Kalender tragen den Unterschied zum Vormonat;
    // der größte Sprung und der tiefste Fall stehen hervorgehoben in ihren
    // Zeilen der Tabelle — bei Gleichstand jeder.
    const monatAb = [...sh.querySelectorAll('.rcp-section')].find(x => /Monat in Zahlen/.test(x.textContent));
    const zelle0 = (nach(monatAb, 'rcp-z') || sh).querySelector('.rcp-z-s .rcp-z-d');
    const markiert = cls => [...sh.querySelectorAll('.rcp-tab-r')].filter(r => r.querySelector('.rcp-tab-z.' + cls + '.max'))
      .map(r => r.querySelector('.rcp-tab-n').textContent.trim()).sort();
    const sektion = sh.querySelector('.rcp-section');
    out.saisonVgl = {d:zelle0 ? zelle0.textContent.trim() : '', soll:(vgl.ms > 0 ? '+' : vgl.ms < 0 ? '−' : '±') + Math.abs(vgl.ms),
      auf:markiert('auf'), aufSoll:vgl.auf.sort(), ab:markiert('ab'), abSoll:vgl.ab.sort(),
      buehne:!!sh.querySelector('.nf-meister.rcp-buehne > .nf-ms-strahl + .podest'),
      // Wer gewonnen hat, ist die erste Frage: das Podest steht vor jeder Überschrift.
      zuerst:!!(sektion && sh.querySelector('.rcp-buehne') && (sh.querySelector('.rcp-buehne').compareDocumentPosition(sektion) & Node.DOCUMENT_POSITION_FOLLOWING)),
      awards:sh.querySelectorAll('[data-award]').length};
    out.saison = {rang: kopf.indexOf('Die Tabelle'), rennen: kopf.indexOf('Das Titelrennen'),
      spitze: kopf.indexOf('Tage an der Spitze'), meister: kopf.findIndex(x => /^Die Saison des Meisters/.test(x)),
      karten: sh.querySelectorAll('.rcp-karte').length, fehler: [...sh.querySelectorAll('.rcp-karte')].flatMap(fehler)};
    out.saisonGrafik = grafik(sh, '.pod-karte.gold');
    K('closeSheet(true)');
    return out;
  }, PRUEFEN.toString());
  ok(rueck.woche.tage === 7 && rueck.woche.feld === rueck.woche.soll && rueck.woche.held === 1 && /KW 34/.test(rueck.woche.titel)
     && rueck.woche.fehler.length === 0,
     'der Wochenrückblick zeigt die gewählte Woche, die sieben Tage des Helden und jeden Spieler im Feld',
     JSON.stringify(rueck.woche).slice(0, 200));
  ok(rueck.wocheAw.kacheln >= 6 && rueck.wocheAw.falsch.length === 0,
     'die Auszeichnungen der Woche nennen, wen der Awards-Reiter für diese Woche nennt',
     JSON.stringify(rueck.wocheAw.falsch).slice(0, 240) + ' · ' + rueck.wocheAw.kacheln + ' Kacheln');
  ok(rueck.wocheAw.zahlen.length === 8 && rueck.wocheAw.zahlen[0] === rueck.wocheAw.partien + 'Partien' && rueck.wocheAw.zahlen[1] === rueck.wocheAw.tageSoll + 'Spieltage'
       && rueck.wocheAw.kalTage === 7 && rueck.wocheAw.kalPartien === rueck.wocheAw.partien,
     'die Woche in Zahlen: ein Kalender der sieben Tage und Spieltage, Tore je Partie, enge Partien und Duos, gezählt aus den Partien der Woche',
     JSON.stringify(rueck.wocheAw.zahlen) + ' · Spieltage ' + rueck.wocheAw.tageSoll + ' · Kalender ' + rueck.wocheAw.kalTage + ' Tage, '
     + rueck.wocheAw.kalPartien + '/' + rueck.wocheAw.partien + ' Partien');
  for(const [n, g] of [['Woche', rueck.wocheGrafik], ['Saison', rueck.saisonGrafik]]){
    ok(g.breit <= 0 && g.offen === 0 && g.bahnen > 0 && g.ausBahn === 0,
       n + ': die Grafiken bleiben in der Breite des Blatts, die Laufbahn kommt nach und jede Bahn hält ihre Stücke',
       JSON.stringify({breit:g.breit, offen:g.offen, bahnen:g.bahnen, ausBahn:g.ausBahn}));
    ok(g.zeichen.length < 3 || new Set(g.zeichen).size === 1,
       n + ': die neuen Zeichen stehen bei 360 px zu dritt in einer Reihe', JSON.stringify(g.zeichen));
    ok(g.gebrochen.length === 0 && g.fehler.length === 0,
       n + ': kein Rekordname bricht mitten im Wort, kein Text liegt auf einem anderen oder wird abgeschnitten',
       JSON.stringify(g.gebrochen.concat(g.fehler)).slice(0, 240));
    ok(g.endlos.length === 0,
       n + ': ohne Ende bewegt sich nur der Sieger, sein Kranz und das Licht auf seiner Karte',
       JSON.stringify(g.endlos).slice(0, 240));
  }
  ok(rueck.wocheAw.strahl && rueck.wocheAw.stapel === 'isolate' && rueck.wocheAw.zellenHeld === 4 && rueck.wocheAw.reihen === 2,
     'der Spieler der Woche steht vor dem Strahlenkranz, seine vier Zahlen bei 360 px zwei mal zwei',
     JSON.stringify({strahl:rueck.wocheAw.strahl, stapel:rueck.wocheAw.stapel, zellen:rueck.wocheAw.zellenHeld, reihen:rueck.wocheAw.reihen}));
  ok(rueck.tag.strahl && rueck.tag.punkte.length >= 2 && rueck.tag.punkte.every((v, i, a) => !i || v > a[i - 1])
       && rueck.tag.punkte[rueck.tag.punkte.length - 1] === 1 && rueck.tag.punktAnim.join() === 'rcpPunkt',
     'der Tagesrückblick stellt den Helden vor den Strahlenkranz, die Punkte der Elo-Linie kommen mit der Linie',
     JSON.stringify({strahl:rueck.tag.strahl, punkte:rueck.tag.punkte, anim:rueck.tag.punktAnim}));
  ok(rueck.tag.bahn && rueck.tag.zeilen === 0 && rueck.tag.elo && rueck.tag.feld > 3 && rueck.tag.datum && rueck.tag.fehler.length === 0,
     'der Tagesrückblick zeigt den gewählten Tag als Bahn, die Elo über den Tag und das Feld',
     JSON.stringify(rueck.tag).slice(0, 200));
  // Die Kachel eines Höhepunkts kürzt keinen Namen: die größte Überraschung
  // eines Tages gehört einem Duo, und „Leon & Johannes" stand als „Leon &
  // Joha…" da. Gemessen mit zwei langen Namen in zwei Spalten bei 360 px.
  const kachel = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const box = document.createElement('div');
    box.style.cssText = 'width:320px;position:absolute;left:0;top:0';
    box.innerHTML = '<div class="rcp-awards">' + K(`rcpKachelHtml({ic:'ball', label:'Torjäger', name:'Julian', wert:'10,0 Tore', ton:'metall'})
      + rcpKachelHtml({ic:'bolt', label:'Größte Überraschung', name:'Johannes & Maximilian', wert:'44 % Chance', ton:'metall'})`) + '</div>';
    document.body.appendChild(box);
    const n = [...box.querySelectorAll('.rcp-aw-name')].map(e => ({t:e.textContent, zu:e.scrollWidth > e.clientWidth + 1, kappe:getComputedStyle(e).textOverflow,
      raus:e.getBoundingClientRect().right > e.closest('.rcp-aw').getBoundingClientRect().right + 0.5}));
    box.remove();
    return n;
  });
  ok(kachel.length === 2 && kachel.every(k => !k.zu && !k.raus && k.kappe !== 'ellipsis'),
     'die Kachel eines Höhepunkts im Rückblick kürzt keinen Namen und hält ihn in ihrer Karte', JSON.stringify(kachel));
  // Der Regler „Zuschlag je Partie" zählt in Zehnteln und stand als „15"
  // da, wo 1,5 Elo gemeint sind; auch beim Ziehen.
  const regler = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K("closeSheet(true); settingsUnlocked=true; tab='settings'; render()");
    const v = document.getElementById('cfgBonusv'), sl = document.getElementById('cfgBonus');
    const out = {start:v && v.textContent, soll:K('komma(cfg.match_bonus ?? 1.5, 1)'), einheit:v ? v.parentElement.textContent.replace(v.textContent, '').trim() : ''};
    if(sl){ const alt = sl.value; sl.value = '20'; sl.dispatchEvent(new Event('input')); out.gezogen = v.textContent; sl.value = alt; sl.dispatchEvent(new Event('input')); }
    K("settingsUnlocked=false; tab='ranking'; render()");
    return out;
  });
  ok(regler.start === regler.soll && regler.gezogen === '2,0' && regler.einheit === 'Elo',
     'der Regler „Zuschlag je Partie" zeigt Elo mit Komma, auch beim Ziehen', JSON.stringify(regler));
  ok(rueck.saisonVgl.d === rueck.saisonVgl.soll && rueck.saisonVgl.auf.length > 0
       && rueck.saisonVgl.auf.join() === rueck.saisonVgl.aufSoll.join() && rueck.saisonVgl.ab.join() === rueck.saisonVgl.abSoll.join()
       && rueck.saisonVgl.buehne && rueck.saisonVgl.zuerst && rueck.saisonVgl.awards >= 10,
     'der Saison-Rückblick beginnt mit dem Podest auf der Bühne, nennt den Unterschied zum Vormonat und hebt den größten Sprung und den tiefsten Fall in der Tabelle hervor',
     JSON.stringify(rueck.saisonVgl));
  ok(rueck.saison.rang >= 0 && rueck.saison.rennen > rueck.saison.rang && rueck.saison.spitze > rueck.saison.rennen
     && rueck.saison.meister > rueck.saison.spitze && rueck.saison.karten > 5 && rueck.saison.fehler.length === 0,
     'der Saison-Rückblick zeigt die Tabelle vor Titelrennen, Tagen an der Spitze und der Saison des Meisters',
     JSON.stringify(rueck.saison).slice(0, 200));

  // ── Die Vorstellung eines Rückblicks [§C43] ──────────────────────
  //    Der Meister kommt groß in die Mitte und setzt sich auf seinen Platz,
  //    dann Platz 2 und 3, der Kranz, das Team der Saison, dann der Rest —
  //    gemessen Bild für Bild, wann jedes Teil sichtbar wird und wie groß
  //    der Meister ist. Vorher kam das Blatt in acht Teilen 45 ms
  //    auseinander, der Meister als eine Karte unter vielen. Eine
  //    Berührung beendet die Vorstellung; was darunter steht, wartet still
  //    und kommt beim Hereinscrollen; was nachkommt, rechnet erst nach ihr.
  //    Die Woche stellt leiser vor, der Wechsel des Monats ohne Auftritt und
  //    mit stehendem Kopf, zurück aus einem Blatt darüber gar nicht.
  const vorst = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const warte = ms => new Promise(r => setTimeout(r, ms));
    const bild = () => new Promise(r => requestAnimationFrame(r));
    const sh = document.getElementById('sheet'), q = s => sh.querySelector(s);
    const sicht = el => !!el && el.isConnected && getComputedStyle(el).display !== 'none' && parseFloat(getComputedStyle(el).opacity) > .05;
    const unten = () => sh.getBoundingClientRect().bottom;
    // Was zugeklappt ist (die weiteren Einträge der Chronik), hat keine
    // Fläche und steht nirgends; es kommt, wenn es aufgeklappt hereinkommt.
    const imBild = () => [...sh.querySelectorAll('.vs-w')].filter(e => e.getBoundingClientRect().height > 0 && e.getBoundingClientRect().top < unten())
      .map(e => String(e.className).split(' ')[0] + ' ' + Math.round(e.getBoundingClientRect().top) + '/' + Math.round(unten()));
    const out = {};
    // Der Kopf eines Rückblicks: Marke, Titel und Wähler untereinander und
    // auf der Mitte, beim ersten Öffnen wie beim Wechsel des Monats. Die
    // Erklärkarte hieß `.vs-kopf` wie die Klasse, die die Vorstellung an den
    // Kopf hängt, und ihr `display:flex` stellte beim ersten Öffnen Marke,
    // Monat und Wähler nebeneinander.
    const kopf = () => {
      const h = q('.rcp-head'), hr = h.getBoundingClientRect(), mx = r => (r.left + r.right) / 2;
      const teile = [':scope > .rcp-label', ':scope > .rcp-month', ':scope > .rcp-meta', ':scope > .saisonwahl']
        .map(s => h.querySelector(s)).filter(Boolean).map(e => e.getBoundingClientRect());
      return {hoehe:Math.round(hr.height), teile:teile.length,
        untereinander:teile.every((r, i) => !i || r.top >= teile[i - 1].bottom - 1),
        mitte:Math.round(Math.max(...teile.slice(0, 2).map(r => Math.abs(mx(r) - mx(hr)))))};
    };
    const juli = `showSeasonRecap(seasons.find(s => s.id === '2026-07'))`;
    K(`closeSheet(true); 'x'`); await warte(350);
    K(juli + `; 'x'`);
    const t0 = performance.now();
    const gold = q('.rcp-buehne .pod-karte.gold'), breite = gold.offsetWidth;
    const teile = {gold, silber:q('.rcp-buehne .pod-karte.silber'), bronze:q('.rcp-buehne .pod-karte.bronze'),
      kranz:q('.rcp-buehne > .nf-ms-strahl'), team:q('.rcp-team'), rest:q(':scope > .rcp-kap')};
    const erst = {};
    let gross = 0, mitte = 99, goldBeimTeam = null, spaetWaehrend = null;
    while(performance.now() - t0 < 3200){
      const t = performance.now() - t0;
      Object.entries(teile).forEach(([n, el]) => { if(erst[n] == null && sicht(el)) erst[n] = Math.round(t); });
      if(sicht(gold)){
        const r = gold.getBoundingClientRect(), s = sh.getBoundingClientRect(), f = r.width / breite;
        if(f > gross){ gross = f; mitte = Math.abs((r.left + r.right) / 2 - (s.left + s.right) / 2); }
      }
      if(erst.team != null && goldBeimTeam == null) goldBeimTeam = gold.getBoundingClientRect().width / breite;
      if(t > 1900 && spaetWaehrend == null) spaetWaehrend = !!q('[data-rcp-spaet]');
      await bild();
    }
    await warte(300);
    out.saison = {erst, gross:+gross.toFixed(2), mitte:Math.round(mitte), goldBeimTeam:goldBeimTeam && +goldBeimTeam.toFixed(3),
      spaetWaehrend, spaetDanach:!!q('[data-rcp-spaet]'), groessBleibt:!!q('.vs-gross'),
      wartetImBild:imBild(), lage:kopf()};
    // Unter dem Rand wartet die Karte der Tabelle, und was in ihr wächst,
    // steht still; hereingescrollt kommt sie. Ohne Licht: ihre Zeilen sind
    // keine Karten, und ein Licht liefe um ein Stück der Fläche.
    const tab = q('.rcp-tab').closest('.rcp-karte');
    const lauf = () => [...new Set(tab.getAnimations({subtree:true}).map(a => a.playState))].sort().join();
    out.hinein = {wartet:tab.matches('.vs-w'), still:lauf()};
    tab.scrollIntoView({block:'center'}); await warte(800);
    out.hinein.da = tab.matches('.vs-da') && !tab.matches('.vs-w');
    out.hinein.lauf = lauf();
    out.hinein.licht = tab.querySelectorAll('.kl').length;
    // Eine Berührung mitten im Auftritt: der Meister steht auf seinem Platz,
    // alles im Bild steht sofort, nur darunter wartet noch etwas.
    K(`closeSheet(true); 'x'`); await warte(350);
    K(juli + `; 'x'`); await warte(450);
    const g2 = q('.rcp-buehne .pod-karte.gold');
    document.dispatchEvent(new Event('pointerdown'));
    await bild();
    out.abbruch = {gross:!!q('.vs-gross'), faktor:+(g2.getBoundingClientRect().width / g2.offsetWidth).toFixed(3),
      stehen:['.rcp-buehne .pod-karte.silber', '.rcp-buehne .pod-karte.bronze', '.rcp-team'].every(s => sicht(q(s)) && parseFloat(getComputedStyle(q(s)).opacity) > .99),
      wartetImBild:imBild(), wartetUnten:sh.querySelectorAll('.vs-w').length};
    // Die Woche: kein großer Auftritt, Licht innen an der Kante des Helden,
    // ein Ring um sein Gesicht, der Rest danach.
    K(`closeSheet(true); 'x'`); await warte(350);
    K(`showPotwRecap({woche:'2026-08-17'}); 'x'`);
    const w0 = performance.now(), held = q('.rcp-held'), hb = held.offsetWidth, we = {};
    let heldMax = 0;
    while(performance.now() - w0 < 1400){
      const t = performance.now() - w0;
      [['held', held], ['rest', q(':scope > .rcp-kap, :scope > .rcp-karte')]].forEach(([n, el]) => { if(we[n] == null && sicht(el)) we[n] = Math.round(t); });
      heldMax = Math.max(heldMax, held.getBoundingClientRect().width / hb);
      await bild();
    }
    out.woche = {erst:we, heldMax:+heldMax.toFixed(3), gross:!!q('.vs-gross, .vs-spot'),
      licht:!!held.querySelector(':scope > .kl.kl-gold.kl-innen'), ring:held.matches('.vs-ring'), lage:kopf()};
    // Ein anderer Monat aus dem Wähler im Blatt: der Kopf steht, der Meister
    // kommt zuerst, ohne Auftritt.
    K(`closeSheet(true); ${juli}; 'x'`); await warte(3200);
    K(`showSeasonRecap(seasons.find(s => s.id === '2026-06'), {wechsel:true}); 'x'`);
    // Die Reihenfolge, nicht die Uhr: Silber kommt 120 ms nach Gold, und auf
    // einem beschäftigten Rechner war das 60 ms danach gelesene Bild schon
    // eins mit beiden.
    const folge = [], merk = () => ['gold', 'silber'].forEach(n => {
      const k = q('.rcp-buehne .pod-karte.' + n); if(k && k.matches('.vs-da') && !folge.includes(n)) folge.push(n); });
    merk();
    const mo = new MutationObserver(merk); mo.observe(sh, {subtree:true, childList:true, attributes:true, attributeFilter:['class']});
    await warte(60);
    const kopfAn = q('.rcp-head').getAnimations({subtree:true}).filter(a => a instanceof CSSAnimation).map(a => a.animationName);
    out.wechsel = {kopf:kopfAn, gross:!!q('.vs-gross, .vs-spot'), gold:q('.rcp-buehne .pod-karte.gold').matches('.vs-da'),
      lage:kopf()};
    for(let i = 0; i < 40 && folge.length < 2; i++) await warte(50);
    mo.disconnect(); out.wechsel.folge = folge.join();
    // Zurück aus einem Blatt darüber stellt nichts vor.
    K(`closeSheet(true); ${juli}; 'x'`); await warte(500);
    K(`sheetNav(() => showPlayer(players[0].id)); 'x'`); await warte(500);
    K(`closeSheet(); 'x'`); await warte(700);
    out.zurueck = {buehne:!!q('.rcp-buehne'), vs:sh.querySelectorAll('.vs').length, vor:!!sh._vs};
    K(`closeSheet(true); 'x'`);
    return out;
  });
  const vs = vorst.saison.erst;
  ok(vs.gold != null && vs.gold < vs.silber && vs.silber < vs.bronze && vs.bronze < vs.team && vs.team < vs.rest
       && vs.kranz >= vs.silber && vorst.saison.gross >= 1.4 && vorst.saison.mitte <= 2 && Math.abs(vorst.saison.goldBeimTeam - 1) < 0.01,
     'der Saison-Rückblick stellt vor: der Meister groß in der Mitte, dann auf seinem Platz, Platz 2 und 3, der Kranz, das Team, dann der Rest',
     JSON.stringify(vorst.saison));
  ok(vs.rest <= 2400 && !vorst.saison.groessBleibt && vorst.saison.wartetImBild.length === 0,
     'die Vorstellung ist nach weniger als zweieinhalb Sekunden beim Rest, und danach wartet nichts im Bild',
     JSON.stringify({rest:vs.rest, gross:vorst.saison.groessBleibt, wartet:vorst.saison.wartetImBild}));
  ok(vorst.saison.spaetWaehrend === true && vorst.saison.spaetDanach === false,
     'was nachkommt, rechnet erst nach dem ersten Bildschirm der Vorstellung',
     JSON.stringify({waehrend:vorst.saison.spaetWaehrend, danach:vorst.saison.spaetDanach}));
  ok(vorst.hinein.wartet && vorst.hinein.still === 'paused' && vorst.hinein.da && !/paused/.test(vorst.hinein.lauf) && vorst.hinein.licht === 0,
     'unter dem Rand wartet die Tabelle still und kommt beim Hereinscrollen, ohne Licht um einzelne Zeilen',
     JSON.stringify(vorst.hinein));
  ok(!vorst.abbruch.gross && Math.abs(vorst.abbruch.faktor - 1) < 0.01 && vorst.abbruch.stehen
       && vorst.abbruch.wartetImBild.length === 0 && vorst.abbruch.wartetUnten > 0,
     'eine Berührung beendet die Vorstellung: alles im Bild steht sofort, was darunter steht, wartet aufs Hereinscrollen',
     JSON.stringify(vorst.abbruch));
  ok(vorst.woche.erst.held != null && vorst.woche.erst.held < vorst.woche.erst.rest && vorst.woche.heldMax <= 1.001
       && !vorst.woche.gross && vorst.woche.licht && vorst.woche.ring,
     'der Wochenrückblick stellt leiser vor: der Held ohne großen Auftritt, mit Licht an der Kante und einem Ring, dann der Rest',
     JSON.stringify(vorst.woche));
  ok(vorst.wechsel.kopf.length === 0 && !vorst.wechsel.gross && vorst.wechsel.gold && vorst.wechsel.folge === 'gold,silber',
     'ein anderer Monat im Blatt: der Kopf steht, der Meister kommt zuerst, ohne Auftritt',
     JSON.stringify(vorst.wechsel));
  const kS = vorst.saison.lage, kW = vorst.wechsel.lage, kWo = vorst.woche.lage;
  ok(kS.teile === 3 && kS.untereinander && kS.mitte <= 2 && kW.untereinander && kW.mitte <= 2 && Math.abs(kS.hoehe - kW.hoehe) <= 1
       && kWo.untereinander && kWo.mitte <= 2,
     'der Kopf eines Rückblicks steht beim ersten Öffnen wie beim Wechsel: Marke, Titel und Wähler untereinander und auf der Mitte',
     JSON.stringify({saison:kS, wechsel:kW, woche:kWo}));
  ok(vorst.zurueck.buehne && vorst.zurueck.vs === 0 && !vorst.zurueck.vor,
     'zurück aus einem Blatt darüber stellt der Rückblick nichts vor', JSON.stringify(vorst.zurueck));
  await page.emulateMedia({reducedMotion: 'reduce'});
  const vorstRuhig = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true); showSeasonRecap(seasons.find(s => s.id === '2026-07')); 'x'`);
    await new Promise(r => setTimeout(r, 200));
    const sh = document.getElementById('sheet');
    const n = {vs:sh.querySelectorAll('.vs, .vs-w, .vs-gross').length, vor:!!sh._vs};
    K(`closeSheet(true); 'x'`);
    return n;
  });
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(vorstRuhig.vs === 0 && !vorstRuhig.vor, 'bei Bewegungsruhe stellt der Rückblick nichts vor', JSON.stringify(vorstRuhig));

  // ── Aus der Story in ihren Rückblick ──────────────────────────────
  //    Spieler des Tages und die Woche öffnen den Rückblick IHRES Tages und
  //    IHRER Woche, nicht den letzten.
  const knopf = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    K(`_cache._stories=_buildStories().sort((a,b)=>new Date(b.when)-new Date(a.when));_cache._consolFrom=null;_cache._frischVon=null;'x'`);
    const potd = K(`JSON.stringify(getStoriesCache().filter(s=>(s.dataRef||{}).type==='potd').map(s=>({id:s.id, tag:s.dataRef.dayKey})))`);
    const woche = K(`JSON.stringify(getStoriesCache().filter(s=>(s.dataRef||{}).type==='woche').map(s=>({id:s.id, woche:s.dataRef.woche})))`);
    const res = [];
    for(const x of JSON.parse(potd).slice(-2).concat(JSON.parse(woche).slice(-1))){
      K(`closeSheet(true); openNewsFeed(); openNewsDetail(${JSON.stringify(x.id)}); 'x'`);
      const b = document.querySelector('#nd [data-rueckblick]');
      if(!b){ res.push({id:x.id, knopf:false}); continue; }
      b.click();
      const sh = document.getElementById('sheet');
      const k = x.tag || x.woche;
      const [y, m, d] = k.split('-').map(Number);
      // Die Wochenkarte trägt ihre ISO-Woche („2026-W34"), der Rückblick nennt sie „KW 34".
      const soll = x.tag ? new Date(y, m - 1, d).toLocaleDateString('de-DE', {weekday:'long', day:'numeric', month:'long'})
                         : 'KW ' + Number(k.split('-W')[1]);
      // Das Blatt kommt nach dem Zuschieben des vorigen. Fest 500 ms zu warten
      // war unter Last im Gesamtlauf zu kurz; gewartet wird auf den Inhalt.
      for(let t = 0; t < 30 && sh.textContent.indexOf(soll) < 0; t++) await new Promise(r => setTimeout(r, 100));
      res.push({id:x.id, knopf:true, auf: sh.textContent.indexOf(soll) >= 0, soll});
    }
    K('closeSheet(true)');
    return res;
  });
  ok(knopf.length >= 2 && knopf.every(x => x.knopf && x.auf),
     'die Story des Spielers des Tages und der Woche öffnet per Knopf den Rückblick ihres Tages und ihrer Woche',
     JSON.stringify(knopf).slice(0, 240));

  // ── Der Tafel-Moment: der Tag als Achse, die Zeile als Weg ──────────
  //    Oben stand je Spieler eine Zeile mit seinen Bewegungen — dieselbe
  //    Aussage wie die Liste darunter. Jetzt steht dort der Spieltag als
  //    Achse, und keine Säule ragt bei 360 px aus ihr heraus. Eine Zeile der
  //    Liste führte ins Profil; sie öffnet jetzt das Blatt ihres Eintrags.
  await page.setViewportSize({width:360, height:780});
  const moment = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    K(`_cache._stories=_buildStories().sort((a,b)=>new Date(b.when)-new Date(a.when));_cache._consolFrom=null;_cache._frischVon=null;'x'`);
    const id = K(`(getStoriesCache().find(s=>(s.dataRef||{}).type==='sammel'&&s.dataRef.quelle==='tafel')||{}).id||''`);
    if(!id) return null;
    const auf = () => K(`closeSheet(true); openNewsFeed(); openNewsDetail(${JSON.stringify(id)}); 'x'`);
    auf();
    const nd = document.getElementById('nd');
    const f = nd.querySelector('.nd-ta-f');
    const fr = f ? f.getBoundingClientRect() : null;
    const raus = f ? [...f.querySelectorAll('.nd-ta-s')].filter(x => {
      const r = x.getBoundingClientRect();
      return r.left < fr.left - 0.5 || r.right > fr.right + 0.5 || r.top < fr.top - 0.5;
    }).length : -1;
    const out = {achse:!!f, saeulen:f ? f.querySelectorAll('.nd-ta-s').length : 0, raus,
      gesichter:nd.querySelectorAll('.nd-ta .av').length, wege:[]};
    const sh = document.getElementById('sheet');
    for(const art of ['chron', 'disz', 'laufbahn']){
      auf();
      const z = document.querySelector(`#nd .nd-tsp-z[data-${art}]`);
      if(!z) continue;
      const wert = z.getAttribute('data-' + art);
      const soll = art === 'chron' ? K(`CHRONICLE_BY_ID[${JSON.stringify(wert)}].name`)
        : art === 'disz' ? K(`SEASON_TITLE_BY_ID[${JSON.stringify(wert.split('|')[0])}].name`)
        : 'Laufbahn';
      z.click();
      for(let t = 0; t < 30 && sh.textContent.indexOf(soll) < 0; t++) await new Promise(r => setTimeout(r, 100));
      out.wege.push({art, soll, auf:sh.textContent.indexOf(soll) >= 0, profil:!!sh.querySelector('.pp-header')});
    }
    K('closeSheet(true)');
    return out;
  });
  ok(moment && moment.achse && moment.saeulen > 0 && moment.raus === 0 && moment.gesichter === 0,
     'der Tafel-Moment zeigt oben den Spieltag als Achse ohne Gesichter, und keine Säule ragt bei 360 px hinaus',
     JSON.stringify(moment));
  ok(moment && moment.wege.some(w => w.art === 'chron') && moment.wege.every(w => w.auf && !w.profil),
     'eine Zeile des Tafel-Moments öffnet das Blatt ihres Rekords, ihrer Chronik oder die Laufbahn statt des Profils',
     JSON.stringify(moment && moment.wege));

  // ── Der Tafel-Moment eines vollen Spieltags ──────────────────────────
  //    Am 19.10. trug er neunzehn Bewegungen aus zwei Partien, siebzehn
  //    davon nach der letzten. Die Säule war 230 px hoch über einer leeren
  //    Fläche; „Maxi gewinnt an dieser Seite 100 %, sonst 31 %" stand rechts
  //    in einer Zeile und drückte Eintrag und Satz links Wort für Wort
  //    untereinander („Der / Schattenmann", „Leon / holt"), bis die Zeile
  //    über den Rand lief; jede der zehn Chroniken trug „· 17:17 · 10:4";
  //    der Satz oben nannte den Zuwachs, den die Zahlenreihe darunter
  //    ebenfalls nannte, und „verloren" stand als fünfte Zelle allein in
  //    einer zweiten Reihe. Nachgestellt aus dem Moment der Test-Partien.
  const voll = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const id = K(`(function(){
      _cache._stories=_buildStories().sort((a,b)=>new Date(b.when)-new Date(a.when));_cache._consolFrom=null;_cache._frischVon=null;
      const s = getStoriesCache().filter(s => (s.dataRef||{}).type === 'sammel' && s.dataRef.quelle === 'tafel')
        .sort((a, b) => b.dataRef.teile.length - a.dataRef.teile.length)[0];
      if(!s) return '';
      const t0 = s.dataRef.teile, ms = t0.map(t => t.ms).filter(Number.isFinite);
      const spaet = Math.max(...ms), frueh = spaet - 3 * 3600e3;
      const lang = ['Maxi gewinnt an dieser Seite 100 %, sonst 31 %', 'gegen 7 von 7 regelmäßigen Gegnern im Plus'];
      const teile = [];
      for(let i = 0; i < 19; i++){
        const t = JSON.parse(JSON.stringify(t0[i % t0.length]));
        t.ms = i < 2 ? frueh : spaet;
        if(i === 5 || i === 9) t.ref = Object.assign({}, t.ref, {ev: lang[i === 5 ? 0 : 1]});
        teile.push(t);
      }
      const k = Object.assign({}, s, {id: s.id + '-voll', dataRef: Object.assign({}, s.dataRef, {teile})});
      const orig = getStoriesCache;
      globalThis.__vollZurueck = () => { getStoriesCache = orig; };
      getStoriesCache = function(){ const l = orig.apply(this, arguments); return l.some(x => x.id === k.id) ? l : l.concat([k]); };
      return k.id;
    })()`);
    if(!id) return null;
    K(`closeSheet(true); openNewsFeed(); openNewsDetail(${JSON.stringify(id)}); 'x'`);
    const nd = document.getElementById('nd');
    const zeilen = [...nd.querySelectorAll('.nd-tsp-z')];
    const wortweise = [], raus = [];
    zeilen.forEach(z => {
      const zr = z.getBoundingClientRect();
      z.querySelectorAll('.nd-tsp-t b, .nd-tsp-t small').forEach(e => {
        const rg = document.createRange(); rg.selectNodeContents(e);
        const zl = new Set([...rg.getClientRects()].filter(r => r.width > .5).map(r => Math.round(r.top))).size;
        const w = e.textContent.trim().split(/\s+/).length;
        if(w >= 2 && zl >= w) wortweise.push(e.textContent.trim());
      });
      const tw = document.createTreeWalker(z, NodeFilter.SHOW_TEXT);
      let tn;
      while((tn = tw.nextNode())){
        if(!tn.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(tn);
        if([...rg.getClientRects()].some(r => r.right > zr.right + .5)) raus.push(tn.textContent.trim().slice(0, 30));
      }
    });
    const f = nd.querySelector('.nd-ta-f');
    const zellen = [...nd.querySelectorAll('.rcp-z-s')];
    const reihen = new Set(zellen.map(c => Math.round(c.getBoundingClientRect().top))).size;
    const out = {zeilen:zeilen.length, wortweise, raus,
      achse: f ? Math.round(f.getBoundingClientRect().height) : 0,
      uhrInZeile: zeilen.filter(z => /\d\d:\d\d/.test((z.querySelector('.nd-tsp-t small') || {}).textContent || '')).length,
      partien: [...nd.querySelectorAll('.nd-tsp-k')].filter(z => /\d\d:\d\d|\d+:\d+/.test(z.textContent)).length,
      gruppen: nd.querySelectorAll('.nd-tsp-g').length, zahlen: nd.querySelectorAll('.nd-tsp-k em').length,
      satz: !!nd.querySelector('.nd-desc') && /Laufbahn bleiben/.test(nd.querySelector('.nd-desc').textContent),
      zellen: zellen.map(c => c.textContent.trim()), reihen,
      // Ein Blatt zeigt alles: bei 360 px stand „Johan…" und „übernimmt Der
      // Höhe…" in der Wirkung auf die Laufbahn.
      gekappt: [...nd.querySelectorAll('.nd-tsp-k b, .nd-tsp-k em, .nd-tsp-t b, .nd-tsp-t small')]
        .filter(e => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis')
        .map(e => e.textContent.trim().slice(0, 30)),
      wirkungen: nd.querySelectorAll('.nd-wk').length,
      // Lebendig statt grau: jedes Zeichen in der Farbe seiner Art wie die
      // Punkte der Bühne, und wer Prestige bewegt hat, zeigt den Weg durch
      // seine Stufe.
      art: zeilen.length > 0 && zeilen.every(z => /\bta-(rek|chr|aus|ins)\b/.test((z.querySelector('.nw-ic') || {}).className || '')),
      wege: nd.querySelectorAll('.nd-tsp-w .nd-is-g').length,
      hinweise: [...nd.querySelectorAll('.nw-hinweis')].map(e => e.textContent.trim())};
    K(`__vollZurueck(); closeNewsDetail(); closeSheet(true); 'x'`);
    return out;
  });
  ok(voll && voll.zeilen >= 19 && !voll.wortweise.length && !voll.raus.length,
     'ein voller Tafel-Moment: kein Wert drückt Eintrag oder Satz Wort für Wort zusammen, und kein Text läuft aus seiner Zeile',
     JSON.stringify(voll && {wortweise: voll.wortweise.slice(0, 3), raus: voll.raus.slice(0, 3)}));
  ok(voll && voll.achse > 0 && voll.achse <= 100 && voll.uhrInZeile === 0 && voll.partien === 0,
     'die Säule über einer Partie bleibt flach, und keine Zeile und kein Kopf dazwischen nennt Uhrzeit oder Stand: den Tag zeigt die Achse',
     JSON.stringify(voll && {achse: voll.achse, uhrInZeile: voll.uhrInZeile, partien: voll.partien}));
  ok(voll && !voll.satz && voll.zellen.length === 0 && voll.gruppen > 1 && voll.zahlen <= voll.gruppen && voll.art && voll.wege > 0,
     'keine Zahlenreihe und kein Satz über der Liste: das Prestige steht einmal je Spieler im Kopf seiner Gruppe, darunter der Weg durch seine Stufe, und jedes Zeichen trägt die Farbe seiner Art',
     JSON.stringify(voll && {satz: voll.satz, zellen: voll.zellen, gruppen: voll.gruppen, zahlen: voll.zahlen, art: voll.art, wege: voll.wege}));
  // ── Offen steht, was zählt ───────────────────────────────────────
  // In der Chronik der Saison standen alle Einträge untereinander, bei einem
  // Spieler zwölf, von denen elf nichts zählten. Offen steht je Spieler der
  // eine Eintrag des Monats [§C32]; die übrigen klappen darunter auf — im
  // Blatt der Monatstafel und im Saison-Rückblick.
  const zaehltOffen = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const zahl = sid => { const T = K("seasonTitles('" + sid + "')");
      return {gesamt:T.awarded.length, spieler:new Set(T.awarded.map(a => a.pid)).size}; };
    const sh = document.getElementById('sheet');
    const pruefe = (offen, rest, alle) => {
      const knopf = rest && rest.nextElementSibling && rest.nextElementSibling.matches('[data-chron-more]')
        ? rest.nextElementSibling : null;
      const zu = !rest || getComputedStyle(rest).display === 'none';
      if(knopf) knopf.click();
      return {offen, zu, auf: !!rest && getComputedStyle(rest).display !== 'none', knopf: !!knopf, alle: alle(),
        rest: rest ? rest.children.length : 0};
    };
    K("closeSheet(true); showSeasonTable('2026-08')");
    const tafel = Object.assign(zahl('2026-08'), pruefe(sh.querySelectorAll('.tplates:not(.chron-rest) .tplate').length,
      sh.querySelector('.tplates.chron-rest'), () => sh.querySelectorAll('.tplate').length));
    // Im Saison-Rückblick steht der Eintrag, der zählt, auf dem Band des
    // Beinamens; die Schattenseiten tragen kein Band [§C39] und stehen rot
    // darunter, alle offen. Was jemand darüber hinaus anführte, klappt auf.
    K("closeSheet(true); showSeasonRecap(seasons.find(s => s.id === '2026-07'))");
    const kopf = [...sh.querySelectorAll('.rcp-kap')].find(e => /Chronik der Saison/.test(e.textContent));
    const baender = kopf && kopf.nextElementSibling ? kopf.nextElementSibling.querySelector('.rcp-bns') : null;
    let e = baender && baender.nextElementSibling;
    const neg = e && e.classList.contains('rcp-bn-neg') ? e : null;
    if(neg) e = e.nextElementSibling;
    const rest = e && e.classList.contains('chron-rest') ? e : null;
    const zaehle = el => el ? el.querySelectorAll('[data-tplayer]').length : 0;
    const schatten = K("seasonTitles('2026-07').awarded.filter(a => (_chronikMonat(a.titleId) || {}).art === 'schatten').length");
    // Ein Band traegt, wessen zaehlender Eintrag positiv ist: wessen einzige
    // positive Chronik ueberschattet ist, steht nur rot darunter [§C39].
    const positiv = K("(T => new Set(T.awarded.map(a => a.pid).filter(pid => { const e = chronikEintragVon(T, pid); return e && (_chronikMonat(e.titleId) || {}).art !== 'schatten'; })).size)(seasonTitles('2026-07'))");
    const rueck = Object.assign(zahl('2026-07'), {spieler:positiv, schatten, rot:zaehle(neg)},
      pruefe(zaehle(baender), rest, () => zaehle(baender) + zaehle(neg) + zaehle(rest)));
    // Eine ueberschattete Chronik nennt auf ihrer Plakette, wovon.
    const fall = K("(() => { for(const sid of ['2026-06','2026-07','2026-08']){ const T = seasonTitles(sid);"
      + " const a = T.awarded.find(x => chronikUeberschattet(T, x)); if(a) return {sid, name:chronikUeberschattet(T, a).name}; } return null; })()");
    let schattenZeile = null;
    if(fall){
      K("closeSheet(true); showSeasonTable('" + fall.sid + "')");
      schattenZeile = [...sh.querySelectorAll('.tplate-e')].some(e => e.textContent === 'überschattet von „' + fall.name + '“');
    }
    K('closeSheet(true)');
    return {tafel, rueck, fall, schattenZeile};
  });
  const _offenRecht = x => x && x.offen === x.spieler && x.alle === x.gesamt && (x.rot == null || x.rot === x.schatten)
    && (x.gesamt === x.spieler + (x.schatten || 0) || (x.rest === 1 ? !x.knopf && !x.zu && x.auf : x.knopf && x.zu && x.auf));
  ok(_offenRecht(zaehltOffen.tafel) && _offenRecht(zaehltOffen.rueck)
     && (zaehltOffen.tafel.gesamt > zaehltOffen.tafel.spieler || zaehltOffen.rueck.gesamt > zaehltOffen.rueck.spieler),
     'Chronik der Saison: offen steht je Spieler der eine Eintrag, der zählt, die übrigen klappen darunter auf',
     JSON.stringify(zaehltOffen));
  // Eine überschattete Chronik bleibt in der Tafel und sagt, wovon [§C39];
  // ohne die Zeile sähe sie aus wie eine, die zählt.
  ok(zaehltOffen.fall && zaehltOffen.schattenZeile,
     'eine überschattete Chronik nennt auf ihrer Plakette die Schattenseite, die sie überschattet',
     JSON.stringify(zaehltOffen.fall));
  ok(voll && voll.wirkungen === 0 && !voll.gekappt.length && !voll.hinweise.length,
     'in den Gruppen steht jeder Name und jeder Eintrag ganz, und kein Satz erklärt zwischen den Zeilen die Regel',
     JSON.stringify(voll && {gekappt: voll.gekappt.slice(0, 3), hinweise: voll.hinweise}));

  // ── Ein Blatt zeigt alles ─────────────────────────────────────────
  // Die Blätter schnitten an zwölf Stellen ab: die Gründe der Wirkung nach
  // drei („+1"), die Halter eines Rekords nach vier, die Gesichter eines
  // Felds der Leiter nach drei, die Wappen im Kopf nach drei, die Partien
  // einer Auszeichnung nach acht, und Profil und Laufbahn hielten den Rest
  // hinter „Mehr anzeigen". Das Blatt ist die Stelle, an der man nachsieht.
  // Steht am Ende des Laufs: Profil, Laufbahn und Popover werden geöffnet und
  // geschlossen, und weiter vorn schloss das den Feed, den spätere Prüfungen
  // noch lesen.
  const alles = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    return JSON.parse(K(`JSON.stringify((function(){
      const ids = players.filter(p => sichtbar(p)).map(p => p.id);
      const pm = pmap(), nm = id => pm[id].name;
      const tmp = h => { const e = document.createElement('div'); e.innerHTML = h; return e; };
      const je = {}; je[ids[0]] = {vor:3000, nach:3285};
      const gr = {}; gr[ids[0]] = ['Der Lauf', 'Der Höhenflug', 'Der Einzelkämpfer', 'Die Wand', 'Der Krimi']
        .map(n => ({verb:'übernimmt', name:n, neg:false}));
      const wk = tmp(_ndWirkungBlock(je, gr, Date.now()));
      const wb = tmp(_ndWechselBuehne({neu:ids.slice(0, 6), weg:ids.slice(6, 10), name:'Der Lauf', wert:'12'}));
      const ll = tmp(_ndLigaLeiter({felder:ids.slice(0, 6).map(id => [id, 0, 0])}));
      const kopf = tmp(_newsBlattKopf({id:'ui-alle', cat:'tafel', title:'x', desc:'y', when:new Date(),
        dataRef:{type:'rivalry', playerIds:ids.slice(0, 5)}}));
      // Wer die meisten Auszeichnungen hat, und welche am häufigsten fiel.
      const bpid = ids.slice().sort((a, b) => (getCachedBadges(b) || []).length - (getCachedBadges(a) || []).length)[0];
      showPlayer(bpid);
      const prof = document.querySelector('.sheet') || document.body;
      const minis = prof.querySelectorAll('.pp-bcard-strip .pp-bmini').length;
      const mehrProfil = prof.querySelectorAll('[data-chron-more], .chron-more').length;
      closeSheet(true);
      showLaufbahn(bpid);
      const lb = document.querySelector('.sheet') || document.body;
      const lbZeilen = lb.querySelectorAll('.lb-q:not(.leer)').length;
      const P = prestigeOf(bpid), posten = (P.quellen || []).length;
      const mehrLb = lb.querySelectorAll('[data-chron-more], .chron-more').length;
      // Je Gruppe fünf offen, der Rest klappt in seiner Gruppe auf.
      const lbGruppen = [...lb.querySelectorAll('.lb-grp')].map(g => ({
        offen: g.querySelectorAll(':scope > .lb-q:not(.leer)').length,
        rest: g.querySelectorAll('.lb-rest .lb-q').length,
        knopf: g.querySelectorAll(':scope > .chron-more').length}));
      closeSheet(true);
      let bp = {id:'', n:0, zeilen:0};
      (getCachedBadges(bpid) || []).forEach(b => { const n = _badgeFireMatches(bpid, b.id).length; if(n > bp.n) bp = {id:b.id, n}; });
      if(bp.id){ showBadgePopover(bp.id, bpid); bp.zeilen = document.querySelectorAll('.bp-match').length; closeBadgePopover(); closeSheet(true); }
      return {
        gruende: wk.querySelectorAll('.nd-wk-g').length, plus: [...wk.querySelectorAll('.nd-wk-g')].some(e => /^\\+[0-9]+$/.test(e.textContent.trim())),
        wechsel: wb.querySelectorAll('.nd-rk-neu [data-pid]').length + '+' + wb.querySelectorAll('.nd-rk-alt [data-pid]').length,
        leiter: ll.querySelectorAll('.nd-ll-av').length,
        kopf: kopf.querySelectorAll('.nd-held-av .av').length,
        kopfNamen: ids.slice(0, 5).every(id => kopf.textContent.indexOf(nm(id)) >= 0) && !/weitere/.test(kopf.textContent),
        minis, badges:(getCachedBadges(bpid) || []).length, mehr: mehrLb,
        lbZeilen, posten, bp, lbGruppen
      };
    })())`));
  });
  ok(alles.gruende === 5 && !alles.plus, 'die Wirkung nennt jeden Grund, ohne „+1"', alles.gruende + ' Gründe');
  ok(alles.wechsel === '6+4' && alles.leiter === 6,
     'die Bühne eines Wechsels zeigt jeden Halter vorher und jetzt, die Leiter jedes Gesicht eines Felds',
     'Wechsel ' + alles.wechsel + ', Leiter ' + alles.leiter);
  ok(alles.kopf === 5 && alles.kopfNamen, 'der Kopf eines Blatts zeigt jedes Wappen und jeden Namen',
     alles.kopf + ' Wappen');
  // Die Laufbahn zeigt je Gruppe fünf Posten offen; der Rest steht im Blatt
  // und klappt in seiner Gruppe auf, der Knopf nennt die Zahl.
  ok(alles.minis === alles.badges && alles.badges > 8
     && alles.lbZeilen === alles.posten && alles.posten > 4
     && alles.lbGruppen.every(g => g.offen <= 5 && (g.rest ? g.offen === 5 && g.knopf === (g.rest > 1 ? 1 : 0) : g.knopf === 0))
     && alles.lbGruppen.some(g => g.rest > 1)
     && alles.mehr === alles.lbGruppen.filter(g => g.rest > 1).length,
     'Profil zeigt jede Auszeichnung, die Laufbahn je Gruppe fünf Posten offen und jeden weiteren aufklappbar in ihrer Gruppe',
     JSON.stringify({minis:alles.minis, badges:alles.badges, mehr:alles.mehr, zeilen:alles.lbZeilen, posten:alles.posten, gruppen:alles.lbGruppen}));
  ok(alles.bp.n > 8 && alles.bp.zeilen === alles.bp.n,
     'das Blatt einer Auszeichnung zeigt jede Partie, in der sie fiel', JSON.stringify(alles.bp));

  // ── Das Profil: Rekorde, Farben, Kanten, Verlauf, Mitspieler ──────
  //    Die Liga-Rekorde standen alle offen direkt unter der Chronik und
  //    schoben zehn Karten vor Statistik und Titel; jetzt stehen zwei offen,
  //    der Rest klappt mit seiner Zahl auf, und der Block steht vor den
  //    Beziehungen. „Selten" stand in der Rangfarbe und war bei goldenem Rang
  //    nicht von „legendär" zu trennen. Die Abschnittskante hing an Schlüsseln
  //    einer alten Leiter und fehlte an vier Stufen. Der Saisonverlauf zeigte
  //    die letzten fünf, die Mitspieler brachen in eine zweite Zeile um.
  const profil = {};
  for(const breite of [288, 360, 430]){
    await page.setViewportSize({width:breite, height:900});
    profil[breite] = await page.evaluate(() => {
      const K = window.__k.eval.bind(window.__k);
      return JSON.parse(K(`JSON.stringify((function(){
        const ids = players.filter(p => sichtbar(p)).map(p => p.id);
        const rpid = ids.slice().sort((a, b) => chroniclesOfPlayer(b).length - chroniclesOfPlayer(a).length)[0];
        const nRek = chroniclesOfPlayer(rpid).length;
        showPlayer(rpid);
        const sh = document.querySelector('.sheet');
        const zuSehen = e => !!(e && e.offsetParent !== null);
        const karten = [...sh.querySelectorAll('.chron-alle .chron-one')];
        const knopf = sh.querySelector('.chron-more');
        const vorher = karten.filter(zuSehen).length, textVor = knopf ? knopf.textContent.trim() : '';
        if(knopf) knopf.click();
        const nachher = karten.filter(zuSehen).length, textNach = knopf ? knopf.textContent.trim() : '';
        const titel = [...sh.querySelectorAll('.pp-sec-title h4')].map(h => h.textContent.trim());
        const wo = re => titel.findIndex(x => re.test(x));
        // Die Farben je Klasse am Bauteil selbst: nicht jeder Spieler hält
        // eine Auszeichnung jeder Klasse.
        const farbe = {};
        const fr = document.createElement('div'); fr.className = 'pp-root';
        fr.innerHTML = '<div class="pp-bcard-strip">' + ['legendary', 'rare', 'common', 'negative']
          .map(k => '<div class="pp-bmini ' + k + '"></div>').join('') + '</div>';
        document.body.appendChild(fr);
        fr.querySelectorAll('.pp-bmini').forEach(b => { farbe[b.classList[1]] = getComputedStyle(b).color; });
        fr.remove();
        const kanten = [...sh.querySelectorAll('.pp-sec-title')].filter(e => getComputedStyle(e, '::after').content !== 'none')
          .map(e => e.textContent.trim().replace(/\\s+/g, ' ').slice(0, 24));
        const stufen = INSIGNIEN.map(x => { const r = document.createElement('div');
          r.className = 'pp-root st-' + x.key; r.style.cssText = '--ak:#fff;--ak-rgb:255,255,255';
          r.innerHTML = '<div class="pp-sec-title"><div class="l"><h4>x</h4></div></div>';
          document.body.appendChild(r);
          const ok = getComputedStyle(r.firstChild, '::after').content === 'none';
          r.remove(); return ok ? '' : x.key; }).filter(Boolean);
        const leiste = sh.querySelector('#ppH2HBtn .pp-mit');
        const kinder = leiste ? [...leiste.children] : [];
        const mehr = leiste && leiste.querySelector('.pp-mit-mehr');
        const rest = mehr ? +(mehr.textContent.match(/\\+(\\d+)/) || [])[1] : 0;
        const pm = pmap(), mit = playerH2HList(rpid, 3).filter(x => pm[x.oid]).length;
        const out = {nRek, vorher, nachher, alle:karten.length, textVor, textNach,
          rek:wo(/^Liga-Rekord/), titel:wo(/^Liga-Titel/), ausz:wo(/^Auszeichnungen/),
          bez:wo(/^Beziehungen/), chronik:wo(/^Chronik/), farbe, kanten, stufen,
          // Eine Zeile: jedes Kind beginnt, bevor das höchste endet. Die
          // Oberkanten allein unterscheiden sich schon, weil die Aufschrift
          // niedriger ist als ein Gesicht und mittig steht.
          zeilen:kinder.length && Math.max(...kinder.map(e => e.getBoundingClientRect().top))
            < Math.min(...kinder.map(e => e.getBoundingClientRect().bottom)) ? 1 : 2,
          ueber:leiste ? leiste.scrollWidth - leiste.clientWidth : -1,
          gesichter:kinder.length - (mehr ? 1 : 0), rest, mit};
        closeSheet(true);
        return out;
      })())`));
    });
  }
  const p3 = profil[360];
  // Bei drei Rekorden steht der dritte offen da: „1 weiteren anzeigen" war
  // so hoch wie die Karte, die es versteckte.
  ok(p3.nRek > 2 && p3.alle === p3.nRek
     && (p3.nRek === 3 ? p3.vorher === 3 && !p3.textVor
       : p3.vorher === 2 && p3.nachher === p3.nRek && p3.textVor === (p3.nRek - 2) + ' weitere anzeigen'
         && p3.textNach === 'Weniger anzeigen'),
     'im Profil stehen zwei Liga-Rekorde offen, ein einzelner Rest mit, ab zwei klappt er mit seiner Zahl auf',
     JSON.stringify({n:p3.nRek, vorher:p3.vorher, nachher:p3.nachher, knopf:p3.textVor}));
  ok(p3.rek > Math.max(p3.titel, p3.ausz) && p3.rek < p3.bez && p3.chronik >= 0 && p3.chronik < p3.ausz,
     'die Liga-Rekorde stehen nach Auszeichnungen und Titeln vor den Beziehungen, die Chronik bleibt oben',
     JSON.stringify({chronik:p3.chronik, ausz:p3.ausz, titel:p3.titel, rek:p3.rek, bez:p3.bez}));
  ok(p3.farbe.legendary === 'rgb(247, 207, 74)' && p3.farbe.rare === 'rgb(167, 139, 250)'
     && p3.farbe.common === 'rgb(154, 162, 170)' && p3.farbe.negative === 'rgb(240, 86, 106)',
     'die Auszeichnungen im Profil stehen in Gold, Lila, Grau und Rot nach ihrer Klasse',
     JSON.stringify(p3.farbe));
  ok(p3.kanten.length === 0 && p3.stufen.length === 0,
     'keine Überschrift des Profils trägt eine Linie, auf keiner Stufe',
     JSON.stringify({mit:p3.kanten, stufen:p3.stufen}));
  // Die echten Partien reichen über weniger als sechs Monate; drei Monate
  // davor stehen deshalb je eine Kopie einer Partie des Spielers, nur für
  // diese Prüfung, danach ist der Bestand wieder der alte.
  const verlauf = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    return JSON.parse(K(`JSON.stringify((function(){
      const pid = players.filter(p => sichtbar(p))[0].id;
      const seine = matches.find(m => [m.a1, m.a2, m.b1, m.b2].includes(pid));
      const erste = new Date(matches[0].created_at);
      const vorn = [3, 2, 1].map(k => Object.assign({}, seine, {id:'vorlauf' + k,
        created_at:new Date(erste.getFullYear(), erste.getMonth() - k, 15, 18).toISOString()}));
      const bestand = matches;
      matches = vorn.concat(bestand); invalidateCache();
      try {
        showPlayer(pid);
        const rail = document.querySelectorAll('#ppSeasonsRail .pp-sn').length;
        const saisons = [...new Set([...allPastSeasons(), currentSeason().id])]
          .filter(sid => matchesInSeason(sid).some(m => [m.a1, m.a2, m.b1, m.b2].includes(pid))).length;
        closeSheet(true);
        return {rail, saisons};
      } finally { matches = bestand; invalidateCache(); }
    })())`));
  });
  ok(verlauf.saisons > 5 && verlauf.rail === verlauf.saisons,
     'der Saisonverlauf zeigt jede Saison, in der gespielt wurde, auch mehr als fünf',
     verlauf.rail + ' von ' + verlauf.saisons);
  const leisten = [288, 360, 430].map(b => Object.assign({b}, profil[b]));
  ok(leisten.every(x => x.zeilen === 1 && x.ueber <= 0 && x.gesichter + x.rest === x.mit && (x.rest === 0 || x.rest >= 3)),
     'die Mitspieler unter den Beziehungen stehen bei 288, 360 und 430 px in einer Zeile, der Rest als „+N weitere"',
     leisten.map(x => x.b + ': ' + x.gesichter + (x.rest ? ' +' + x.rest : '') + ' in ' + x.zeilen + ' Zeile(n), über ' + x.ueber).join(' · '));

  // ── Das Profil lebt [§C27] ────────────────────────────────────────
  //    Bewegt wird nur, was gewonnen ist oder gerade läuft: das Licht am Rand
  //    des Kopfs, die Elo-Kurve, die sich zeichnet, der laufende Monat und der
  //    eigene Rang, die atmen, und das Lauflicht des Goldes über jedem Titel,
  //    jedem gehaltenen Rekord, Platz 1 einer Saison und den legendären
  //    Auszeichnungen. Vorher stand das Profil ganz still. Endlos läuft nur
  //    transform und opacity, bei Bewegungsruhe gar nichts.
  await page.setViewportSize({width:360, height:900});
  const lebt = async () => page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    return JSON.parse(K(`JSON.stringify((function(){
      // Jedes Profil der Liga: nicht jeder hält einen Titel, eine legendäre
      // Auszeichnung oder einen geteilten Rekord.
      const ids = players.filter(p => sichtbar(p)).map(p => p.id);
      const sammeln = {};
      const dazu = o => Object.keys(o).forEach(k => {
        if(Array.isArray(o[k])) sammeln[k] = (sammeln[k] || []).concat(o[k]);
        else if(typeof o[k] === 'number') sammeln[k] = (sammeln[k] || 0) + o[k];
        else if(typeof o[k] === 'boolean') sammeln[k] = (sammeln[k] === undefined ? true : sammeln[k]) && o[k];
        else if(sammeln[k] === undefined || o[k] !== 'fehlt') sammeln[k] = o[k]; });
      ids.forEach(pid => {
      showPlayer(pid);
      const sh = document.querySelector('#sheet');
      const anim = (e, pseudo) => e ? getComputedStyle(e, pseudo).animationName : 'fehlt';
      const bahn = e => { const b = e.querySelector(':scope > .glanz-bahn'); return b ? anim(b, '::after') : 'ohne'; };
      const alle = sel => [...sh.querySelectorAll(sel)];
      const endlosFremd = [];
      document.getAnimations().forEach(a => {
        const t = a.effect && a.effect.getTiming ? a.effect.getTiming() : {};
        if(t.iterations !== Infinity || !a.effect.target || !a.effect.target.closest('#sheet')) return;
        const props = new Set(a.effect.getKeyframes().flatMap(k => Object.keys(k))
          .filter(k => !['offset', 'computedOffset', 'easing', 'composite'].includes(k)));
        [...props].filter(k => k !== 'transform' && k !== 'opacity').forEach(k => endlosFremd.push((a.animationName || '?') + ':' + k));
      });
      const quote = sh.querySelector('.pp-k.f'), quoteV = quote ? parseFloat(quote.textContent) / 100 : -1;
      const rel = alle('.pp-r-rich').filter(r => r.querySelector('.stat .v'));
      const geteilt = alle('.chron-one .shared');
      const out = {
        randEndlos:document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('.pp-header')
          && /^(ppRand|leb)/.test(a.animationName || '') && a.effect.getTiming().iterations === Infinity).length,
        kurve:anim(sh.querySelector('.pp-spark path[stroke]')),
        laenge:(sh.querySelector('.pp-spark path[stroke]') || {getAttribute:()=>''}).getAttribute('pathLength'),
        ping:anim(sh.querySelector('.pp-spark .pp-ping')),
        form:alle('.pp-form .pd').map(e => anim(e)).filter(n => n === 'ppAuf').length + '/' + alle('.pp-form .pd').length,
        monat:anim(sh.querySelector('.chron-cell.live'), '::before'),
        rang:anim(sh.querySelector('.pp-rj-tier.active .pp-rj-dot'), '::after'),
        titel:alle('.pp-tr').map(bahn), rekorde:alle('.chron-one:not(.schatten):not(.next)').map(bahn),
        schatten:alle('.chron-one.schatten').map(bahn), platz1:alle('.pp-sn.gold').map(bahn),
        andereSaison:alle('.pp-sn:not(.gold)').map(bahn).filter(n => n !== 'ohne').length,
        legendaer:alle('.pp-bmini.legendary').map(bahn),
        andereAuszeichnung:alle('.pp-bmini:not(.legendary)').map(bahn).filter(n => n !== 'ohne').length,
        quote:quote ? Math.abs(parseFloat(quote.style.getPropertyValue('--q')) - quoteV) : 0,
        beziehungen:rel.length && rel.every(r => { const v = parseFloat(r.querySelector('.stat .v').textContent) / 100;
          return Math.abs(parseFloat(r.style.getPropertyValue('--q')) - v) < .006; }),
        geteilt:geteilt.length, geteiltGanz:geteilt.every(e => e.scrollWidth <= e.clientWidth + 1
          && e.closest('.n').scrollWidth <= e.closest('.n').clientWidth + 1),
        endlosFremd:[...new Set(endlosFremd)],
        imBlatt:document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest
          && a.effect.target.closest('#sheet .pp-root') && a.playState === 'running').length
      };
      // Eine Beziehung ohne Quote und ein Monat ohne laufenden Eintrag
      // sind kein Befund; gezählt wird, was da ist.
      if(!rel.length) delete out.beziehungen;
      if(out.monat === 'fehlt') delete out.monat;
      if(out.ping === 'fehlt') { delete out.ping; delete out.kurve; delete out.laenge; }
      closeSheet(true);
      dazu(out);
      });
      return sammeln;
    })())`));
  });
  const pl = await lebt();
  ok(pl.randEndlos === 0 && pl.kurve === 'ppKurve' && pl.laenge === '1' && pl.ping === 'ppPing'
     && /^(\d+)\/\1$/.test(pl.form) && pl.monat === 'ppAtem' && pl.rang === 'ppRangRing',
     'im Profil läuft kein Licht am Rand, die Kurve zeichnet sich, die Form springt auf, Monat und Rang atmen',
     JSON.stringify({rand:pl.randEndlos, kurve:pl.kurve, laenge:pl.laenge, ping:pl.ping, form:pl.form, monat:pl.monat, rang:pl.rang}));
  ok(pl.titel.length > 0 && pl.titel.every(n => n === 'glanzZug') && pl.rekorde.length > 0 && pl.rekorde.every(n => n === 'glanzZug')
     && pl.schatten.every(n => n === 'ohne') && pl.platz1.every(n => n === 'glanzZug') && pl.andereSaison === 0
     && pl.legendaer.length > 0 && pl.legendaer.every(n => n === 'glanzZug') && pl.andereAuszeichnung === 0,
     'das Lauflicht liegt über jedem Titel, gehaltenen Rekord, Platz 1 und jeder legendären Auszeichnung, sonst nirgends',
     JSON.stringify({titel:pl.titel.length, rekorde:pl.rekorde.length, schatten:pl.schatten, platz1:pl.platz1.length,
       andere:pl.andereSaison + pl.andereAuszeichnung, legendaer:pl.legendaer.length}));
  ok(pl.quote < .006 && pl.beziehungen,
     'die Siegquote und jede Beziehung tragen ihre Quote als Balken', JSON.stringify({quote:pl.quote, bez:pl.beziehungen}));
  ok(pl.geteilt > 0 && pl.geteiltGanz,
     '„zu zweit gehalten" steht ganz da und schneidet den Namen des Rekords nicht ab', pl.geteilt + ' Marken');
  ok(!pl.endlosFremd.length, 'was im Profil endlos läuft, bewegt nur transform und opacity', pl.endlosFremd.join(', '));
  await page.emulateMedia({reducedMotion: 'reduce'});
  const plRuhig = await lebt();
  await page.emulateMedia({reducedMotion: 'no-preference'});
  ok(plRuhig.imBlatt === 0 && plRuhig.titel.every(n => n === 'none'),
     'bei Bewegungsruhe steht im Profil alles still', JSON.stringify({laufen:plRuhig.imBlatt, titel:plRuhig.titel}));

  // ── Der Ring trägt jedes Zeichen [§13.7] ────────────────────────────
  // Am Avatar stand nur der Zustand mit der höchsten Priorität: wer Player
  // of the Week, Team of the Season und Player of the Day zugleich war,
  // zeigte eins davon. Gemessen mit zwei bis fünf gesetzten Zuständen: jedes
  // Zeichen sitzt auf dem Ring, keins auf einem anderen, keins oben mittig
  // auf der Krone oder unten auf dem Schild; die Zeile darunter nennt einen
  // und klappt zu allen auf; Lob und Niederlagenserie zugleich lassen den
  // Ring zwischen beiden Farben wechseln, nur über die Deckkraft.
  await page.setViewportSize({width:360, height:800});
  const ringFaelle = JSON.parse(await K(`(async () => {
    const warte = ms => new Promise(r => setTimeout(r, ms)), R = avatarRings(), out = [];
    const faelle = [['potw','abyss'], ['potw','potd','tots'], ['champ','potw','potd','tots'], ['champ','blaze','potw','potd','tots']];
    for(let f = 0; f < faelle.length; f++){
      const id = players[f + 1].id;
      R[id] = faelle[f].map(k => ({kind:k, prio:AV_RINGS[k].prio, tone:AV_RINGS[k].tone, ic:AV_RINGS[k].ic,
        label:AV_RINGS[k].label, sub:'Probe'})).sort((a, b) => b.prio - a.prio);
      closeSheet(true); showPlayer(id); await warte(1500);
      const sh = document.querySelector('#sheet .pp-root'), w = sh.querySelector('.pp-av-wrap');
      const rb = w.querySelector('.pp-av-ring').getBoundingClientRect();
      const cx = rb.x + rb.width / 2, cy = rb.y + rb.height / 2;
      const m = [...w.querySelectorAll('.pp-av-mark')].map(e => { const b = e.getBoundingClientRect();
        const x = b.x + b.width / 2 - cx, y = b.y + b.height / 2 - cy;
        return {w:Math.atan2(x, -y) * 180 / Math.PI, r:Math.hypot(x, y), d:b.width, x, y}; });
      let ueber = 0;
      m.forEach((a, i) => m.slice(i + 1).forEach(b => { if(Math.hypot(a.x - b.x, a.y - b.y) < (a.d + b.d) / 2) ueber++; }));
      const zeilen = () => [...sh.querySelectorAll('.pp-ring-rest .pp-ring-chip')].filter(e => e.getClientRects().length).length;
      const knopf = sh.querySelector('[data-ringe]'), vor = zeilen();
      if(knopf) knopf.click();
      await warte(500);
      const nach = zeilen(), cs = getComputedStyle(w.querySelector('.pp-av-ring'), '::after');
      // Zwei Animationen auf \`transform\` an einem Element rechnet Chromium
      // jedes Bild im Hauptthread, auch wenn eine davon längst steht und nur
      // ihren Endwert hält: Kommen und Atmen der Zeichen kosteten so 110
      // statt 10 ms je Sekunde, solange das Profil offen war.
      const proZiel = new Map();
      document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest
          && a.effect.target.closest('#sheet .pp-root') && a.effect.getKeyframes().some(k => 'transform' in k))
        .forEach(a => { const z = a.effect.target, ps = a.effect.pseudoElement || '';
          if(!proZiel.has(z)) proZiel.set(z, {});
          const e = proZiel.get(z); (e[ps] = e[ps] || []).push(a.animationName); });
      const doppelt = [];
      proZiel.forEach((e, z) => Object.entries(e).forEach(([ps, l]) => { if(l.length > 1) doppelt.push(z.className + ps + ':' + l.join('+')); }));
      out.push({n:faelle[f].length, marken:m.length, ringR:rb.width / 2, doppelt,
        aufRing:m.every(x => Math.abs(x.r - rb.width / 2) <= 6),
        frei:m.every(x => Math.abs(x.w) >= 25 && 180 - Math.abs(x.w) >= 25), ueber,
        plus:knopf ? knopf.querySelector('.pp-ring-mehr').textContent.trim() : '', vor, nach,
        offen:knopf && knopf.getAttribute('aria-expanded'), zwei:w.classList.contains('ring-zwei'),
        wechsel:cs.animationName });
    }
    closeSheet(true); invalidateCache();
    return JSON.stringify(out);
  })()`));
  ok(ringFaelle.every(f => f.marken === f.n && f.aufRing && f.frei && f.ueber === 0),
     'jedes Zeichen steht auf dem Ring, keins auf einem anderen, oben und unten mittig bleibt frei',
     JSON.stringify(ringFaelle.map(f => ({n:f.n, marken:f.marken, aufRing:f.aufRing, frei:f.frei, ueber:f.ueber}))));
  ok(ringFaelle.every(f => f.plus === '+' + (f.n - 1) && f.vor === 0 && f.nach === f.n - 1 && f.offen === 'true'),
     'die Zeile unter dem Namen nennt einen Zustand und klappt zu allen auf',
     JSON.stringify(ringFaelle.map(f => ({plus:f.plus, vor:f.vor, nach:f.nach, offen:f.offen}))));
  ok(ringFaelle.every(f => !f.doppelt.length),
     'kein Element im Profil trägt zwei Animationen auf transform zugleich',
     JSON.stringify([...new Set(ringFaelle.flatMap(f => f.doppelt))]));
  ok(ringFaelle[0].zwei && ringFaelle[0].wechsel === 'ppRingWechsel' && ringFaelle.slice(1).every(f => !f.zwei),
     'Lob und Niederlagenserie zugleich: der Ring wechselt zwischen beiden Farben, sonst nicht',
     JSON.stringify(ringFaelle.map(f => ({zwei:f.zwei, wechsel:f.wechsel}))));

  // ── Der Beiname als Banner [§C39] ──────────────────────────────────
  // Die laufende Chronik stand als gestrichelte Pille unter dem Namen und
  // sah aus wie ein Knopf, der noch lädt. Jetzt ein Band mit gefalteten
  // Enden, so hoch wie die Pille davor, ohne Strich, mit einem Glanz, der
  // nur `transform` bewegt.
  const banner = JSON.parse(await K(`(async () => {
    const warte = ms => new Promise(r => setTimeout(r, ms)), out = [];
    for(const p of players.filter(p => playerTitleBadge(p.id)).slice(0, 4)){
      closeSheet(true); showPlayer(p.id); await warte(900);
      const b = document.querySelector('#sheet .pp-banner'), pill = b && b.querySelector('.pp-title-pill');
      if(!pill){ out.push({fehlt:p.name}); continue; }
      const cs = getComputedStyle(pill), ende = w => getComputedStyle(b, w);
      out.push({live:b.classList.contains('live'), strich:cs.borderTopStyle, hoehe:+pill.getBoundingClientRect().height.toFixed(1),
        enden:[ende('::before'), ende('::after')].every(e => e.content !== 'none' && /polygon/.test(e.clipPath)),
        // Die Falte: zum Band hin fällt jedes Ende in den Schatten.
        falte:[ende('::before'), ende('::after')].every(e => (e.backgroundImage.match(/gradient/g) || []).length === 2
          && e.backgroundImage.indexOf('rgba(0, 0, 0') >= 0),
        // Deckend: unter der Tönung liegt ein Grund ohne Durchsicht, am Band
        // und an beiden Enden — durch das Band sah man den Profilkopf.
        deckend:[cs, ende('::before'), ende('::after')].every(e => { const c = e.backgroundColor;
          return c !== 'transparent' && c.indexOf('rgba(') !== 0 && c.indexOf('/') < 0; }),
        naht:getComputedStyle(pill, '::before').borderTopStyle === 'solid' && getComputedStyle(pill, '::before').borderBottomStyle === 'solid',
        glanz:getComputedStyle(pill, '::after').animationName,
        auf:[cs.animationName, ende('::before').animationName, ende('::after').animationName].join(','),
        schein:/rgba/.test(cs.textShadow) && (cs.boxShadow.match(/rgba/g) || []).length >= 4,
        striche:['::before', '::after'].every(w => getComputedStyle(b.parentNode.querySelector('.pp-title-sub'), w).content !== 'none')});
    }
    closeSheet(true);
    return JSON.stringify(out);
  })()`));
  ok(banner.length > 0 && banner.some(x => x.live) && banner.every(x => !x.fehlt && x.strich !== 'dashed' && x.enden
       && x.hoehe >= 24 && x.hoehe <= 32 && x.glanz === 'ppBannerGlanz'),
     'der Beiname steht als Banner mit gefalteten Enden unter dem Namen, ohne Strich, so hoch wie die Pille davor, mit Glanz',
     JSON.stringify(banner));
  // Und es ist ein Titel, kein Schild: die Enden fallen zum Band hin in den
  // Schatten, das Band trägt einen Lichthof und die Schrift einen Schein,
  // der Monat steht zwischen zwei Strichen. Beim Öffnen entrollt es sich,
  // danach schieben sich die Enden heraus — jede Bewegung an ihrem eigenen
  // Element [§C43].
  ok(banner.every(x => x.falte && x.schein && x.striche && x.auf === 'ppBannerAuf,ppBannerEndeL,ppBannerEndeR'),
     'das Band hat gefaltete Enden im Schatten, Lichthof, Schein und Striche um den Monat und entrollt sich beim Öffnen',
     JSON.stringify(banner.map(x => ({falte:x.falte, schein:x.schein, striche:x.striche, auf:x.auf}))));
  ok(banner.every(x => x.deckend && x.naht),
     'das Band ist deckend, an beiden Enden auch, und trägt innen eine durchgezogene Naht',
     JSON.stringify(banner.map(x => ({deckend:x.deckend, naht:x.naht}))));

  console.log('\n═══ WAS ZUSAMMENGEHÖRT, SIEHT GLEICH AUS ═══');
  // Auf dem iPhone stand die Erklärkarte unter „Rekorde" größer als die unter
  // „Chronik", obwohl beide dieselbe Klasse und 12,5 px trugen: iOS vergrößert
  // lange Absätze von selbst, kurze nicht. Dazu war ihr Aufbau verschieden —
  // die eine nannte ihre Schwelle fett, die andere nicht, und jede sagte
  // anders, was ein Tippen tut. Gemessen wird jede Karte einer Liste.
  const karten = await K(`(() => {
    _hinweiseWeg = new Set();
    const faelle = [['Liga', "tab='ranking';period='season';rankMetric='elo'"], ['Tafel', "tab='ranking';period='all'"],
      ['Positionen', "tab='positions';rankMetric='atk'"], ['Awards', "tab='awards';awView='awards'"],
      ['Rekorde', "tab='awards';awView='rekorde';rekKammer=''"], ['Chronik', "tab='awards';awView='chronik'"],
      ['Teams', "tab='teams'"], ['Verlauf', "tab='history';histFilter='all'"]];
    const out = [];
    for(const [n, c] of faelle){
      eval(c); render();
      document.querySelectorAll('#main .erklaer .ek-satz').forEach(p => {
        const ohneFett = p.innerHTML.replace(/<b>[^<]*<[/]b>/g, '');
        out.push({n, px: getComputedStyle(p).fontSize,
          tippen: (p.textContent.match(/(^|[.;] )Ein Tippen (zeigt|öffnet)/g) || []).length,
          fett: /<b>[^<]*[0-9]/.test(p.innerHTML), ziffer: /[0-9]/.test(ohneFett.replace(/Start-Elo/g, ''))});
      });
      document.querySelectorAll('#main .view-head p').forEach(p => { if(/tippen/i.test(p.textContent)) out.push({n, kopf: p.textContent}); });
    }
    return {karten: out, anpassen: getComputedStyle(document.documentElement).webkitTextSizeAdjust};
  })()`);
  ok(karten.anpassen === '100%',
     'die Schriftgröße bestimmt das CSS, nicht der Browser (text-size-adjust 100 %)', karten.anpassen);
  const kk = karten.karten.filter(x => x.px);
  ok(kk.length >= 8 && kk.every(x => x.px === '14px'),
     'jede Erklärkarte einer Liste steht in 14 px', JSON.stringify(kk.map(x => x.n + ':' + x.px)));
  ok(kk.every(x => x.tippen === 1),
     'jede Erklärkarte einer Liste sagt in genau einem Satz „Ein Tippen zeigt/öffnet …"', JSON.stringify(kk.map(x => x.n + ':' + x.tippen)));
  ok(kk.every(x => !x.ziffer) && ['Rekorde','Chronik','Teams'].every(n => kk.some(x => x.n === n && x.fett)),
     'jede Schwelle einer Erklärkarte steht fett, und Rekorde, Chronik und Teams nennen ihre', JSON.stringify({ohne: kk.filter(x => x.ziffer).map(x => x.n), fett: kk.filter(x => x.fett).map(x => x.n)}));
  ok(!karten.karten.some(x => x.kopf),
     'die Kopfzeile einer Ansicht sagt nicht, was ein Tippen tut — das sagt die Karte',
     JSON.stringify(karten.karten.filter(x => x.kopf)));
  const hilfePx = await K(`(() => { closeSheet(true); zeigeHilfe('awards');
    const p = document.querySelector('#sheet .pos-info p'); const px = p ? getComputedStyle(p).fontSize : null; closeSheet(true); return px; })()`);
  ok(hilfePx === '14px', 'das Hilfe-Blatt steht in derselben Größe wie die Erklärkarte', String(hilfePx));

  console.log('\n═══ DAS AWARD-BLATT OHNE TRÄGER UND MIT FEUER ═══');

  // Kein Filter im Filter am Feuer. In den Top-5-Listen der Awards lag ein
  // Weichzeichner auf dem ganzen Feuer, und jede Flamme darin trug schon
  // ihren Schein (`drop-shadow`): jede Flamme eine eigene Ebene. An keiner
  // Flamme hat ein Vorfahr bis zum Zeichen selbst noch einen Filter.
  const filterImFilter = await K(`(() => {
    const _f = znFeuer; znFeuer = () => 3;
    try {
      tab='ranking';period='season';rankMetric='elo';render();
        const zaehle = wo => [...document.querySelectorAll(wo + ' .zn-fx')].map(fx => {
          const zn = fx.closest('.zn'); let n = 0;
          for(let e = fx; e && e !== zn.parentElement; e = e.parentElement) if(getComputedStyle(e).filter !== 'none') n++;
          fx.querySelectorAll('*').forEach(e => { if(getComputedStyle(e).filter !== 'none') n++; });
          return n;
        });
        const liste = zaehle('#main');
        showAward('wins');
        const blatt = zaehle('#sheet');
        return ({flammen: liste.length + blatt.length, out: liste.concat(blatt).filter(n => n > 1).map(n => n + ' Filter')});
      } finally { znFeuer = _f; closeSheet(true); }
  })()`);
  ok(filterImFilter.flammen > 0 && filterImFilter.out.length === 0,
     'Feuer in Rangliste und Top-5-Liste: höchstens ein Filter je Feuer, kein Filter im Filter',
     JSON.stringify(filterImFilter));
  // Das Gesicht liegt vor seinem Feuer [§C26]. In den Top-5-Listen trug es
  // `.aw-li-av` statt `.av`, blieb ohne Position, und das Feuer lag samt
  // Maske und Unschärfe über dem Emoji.
  const vorn = await K(`(() => { const _f = znFeuer; znFeuer = () => 3;
    try { showAward('wins'); return [...document.querySelectorAll('#sheet .aw-li-zn')].map(z => {
      const a = getComputedStyle(z.querySelector('.aw-li-av')), f = getComputedStyle(z.querySelector('.zn-fx'));
      return a.position !== 'static' && (parseInt(a.zIndex) || 0) > (parseInt(f.zIndex) || 0); }); }
    finally { znFeuer = _f; closeSheet(true); } })()`);
  ok(vorn.length > 0 && vorn.every(Boolean), 'In der Top-5-Liste liegt jedes Gesicht vor seinem Feuer', vorn.filter(Boolean).length + ' von ' + vorn.length);

  // Im Kalender eines Rückblicks steht die Tageszahl auf jedem Feld lesbar:
  // auf dem hellsten Feld, dem stärksten Tag, hatte `--faint` dieselbe
  // Helligkeit wie das Feld, und das Datum fehlte. Gemessen wird der Kontrast
  // der Zahl gegen das Feld, mit dem Grund darunter verrechnet.
  const kal = await K(`(() => {
    const ms = [];
    for(let i = 0; i < 20; i++) ms.push({created_at:new Date(2026, 10, 11, 18, i).toISOString()});
    for(let i = 0; i < 3; i++) ms.push({created_at:new Date(2026, 10, 19, 18, i).toISOString()});
    for(let i = 0; i < 9; i++) ms.push({created_at:new Date(2026, 10, 25, 18, i).toISOString()});
    openSheet('<div class="rcp">' + rcpKalenderHtml(ms, new Date(2026, 10, 1), 30) + '</div>');
    const rgb = c => (c.match(/[\\d.]+/g) || []).map(Number);
    const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); })
      .reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const grund = el => { for(let e = el.parentElement; e; e = e.parentElement){ const c = rgb(getComputedStyle(e).backgroundColor); if(c.length >= 3 && (c[3] == null || c[3] >= .99)) return c.slice(0, 3); } return [0, 0, 0]; };
    const schlecht = []; let n = 0;
    document.querySelectorAll('#sheet .rcp-kal-t').forEach(t => {
      const sm = t.querySelector('small'); if(!sm) return; n++;
      const g = grund(t), f = rgb(getComputedStyle(t).backgroundColor), a = f[3] == null ? 1 : f[3];
      const feld = [0, 1, 2].map(i => f[i] * a + g[i] * (1 - a));
      const z = rgb(getComputedStyle(sm).color).slice(0, 3);
      const l1 = lum(z), l2 = lum(feld), k = (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05);
      if(k < 2) schlecht.push(sm.textContent + ' ' + k.toFixed(2) + ' ' + t.className);
    });
    closeSheet(true);
    return JSON.stringify({n, schlecht:schlecht.slice(0, 4)});
  })()`).then(JSON.parse);
  ok(kal.n > 0 && kal.schlecht.length === 0, 'Im Kalender eines Rückblicks steht die Tageszahl auf jedem Feld lesbar', JSON.stringify(kal));
  // Ab der 5er-Serie zeichnete Safari den violetten Strich wieder, bei der
  // 3er-Serie nicht: der Schein (3,5 und 4,5 px) reichte bis an die Kante,
  // an der die Maske noch deckte. In der Liste bleibt er bei 2,5 px, und die
  // Maske läuft waagerecht vor dem Rand aus (Radius unter 50 %).
  const schein = await K(`(() => { const out = [];
    [1, 2, 3].forEach(f => { const _f = znFeuer; znFeuer = () => f;
      try { showAward('wins'); const fx = document.querySelector('#sheet .aw-li-zn .zn-fx');
        if(!fx) return; const c = getComputedStyle(fx), m = c.webkitMaskImage || c.maskImage || '';
        const r = (m.match(/radial-gradient\\((?:ellipse\\s+)?([\\d.]+)%/) || [])[1];
        out.push({f, sr:parseFloat(c.getPropertyValue('--zn-sr')) || 0, rand:!!r && +r < 50}); }
      finally { znFeuer = _f; closeSheet(true); } });
    return JSON.stringify(out); })()`).then(x => typeof x === 'string' ? JSON.parse(x) : x);
  ok(schein.length === 3 && schein.every(x => x.sr <= 2.5 && x.rand), 'In der Top-5-Liste reicht der Schein keiner Serie bis an den Rand, und die Maske läuft vor dem Rand aus', JSON.stringify(schein));
  // Das Feuer der Top-5-Liste liegt wie in der Rangliste: ohne `transform`
  // und unter keinem Zuschnitt mit runden Ecken. Verschoben und unter dem
  // Zuschnitt der Zeile zeichnete Safari an der Kante seiner Ebene einen
  // violetten Strich rechts neben dem Kreis, in jeder Top-5-Liste.
  const ebene = await K(`(() => { const _f = znFeuer; znFeuer = () => 3;
    try { showAward('wins'); return [...document.querySelectorAll('#sheet .aw-li-zn .zn-fx')].map(fx => {
      const zu = []; if(getComputedStyle(fx).transform !== 'none') zu.push('transform');
      for(let e = fx.parentElement; e && e.id !== 'sheet'; e = e.parentElement){ const c = getComputedStyle(e);
        if(c.overflow !== 'visible' && parseFloat(c.borderTopLeftRadius) > 0) zu.push('Zuschnitt ' + e.className); }
      return zu.join(', '); }); }
    finally { znFeuer = _f; closeSheet(true); } })()`);
  ok(ebene.length > 0 && ebene.every(x => !x), 'In der Top-5-Liste liegt das Feuer ohne Verschiebung und ohne runden Zuschnitt', [...new Set(ebene.filter(Boolean))].join(' | ') || ebene.length + ' Feuer');

  // Ein Award ohne Träger sagt im Blatt, was noch fehlt, wie seine Kachel
  // (`AW_LEER`) [§C27]. Dort stand „Keine Daten" — der Wochenkönig sagte auf
  // der Kachel „Noch keine Woche abgeschlossen" und im Blatt etwas, das nach
  // einem Fehler klang.
  const leerBlatt = await K(`(() => {
    const _m = matches;
    try {
      matches = []; invalidateCache();
      return ['wins', 'weekKing', 'biggest', 'rivalry', 'favoritenschreck'].map(k => {
        showAward(k);
        const l = document.querySelector('#sheet .leerstand');
        return {k, text: l ? l.textContent.trim() : null, kachel: AW_LEER[k] || 'Noch nicht vergeben'};
      });
    } finally { matches = _m; invalidateCache(); closeSheet(true); }
  })()`);
  ok(leerBlatt.every(x => x.text === x.kachel),
     'ein leeres Award-Blatt sagt dasselbe wie seine Kachel, nie „Keine Daten"', JSON.stringify(leerBlatt));

  // Die Detailansicht einer Auszeichnung sagt, was sie zum Prestige des
  // Spielers beiträgt, und führt zur Laufbahn. Vorher stand dort nur, wie
  // oft sie kam; wie viel das wiegt, stand drei Blätter tiefer.
  const bpPrestige = JSON.parse(await K(`(async()=>{
    for(const p of activePlayers()){
      const q=(prestigeOf(p.id).quellen||[]).find(x=>x.q==='auszeichnung'&&x.p>0);
      if(!q) continue;
      closeSheet(true);showBadgePopover(q.id,p.id);
      const z=document.querySelector('#bp .bp-status-p'), v=Math.round(q.p*10)/10;
      const soll='+'+(Number.isInteger(v)?String(v):v.toFixed(1)).replace('.',',')+' Prestige';
      const lb=document.getElementById('bpLaufbahnBtn');
      const r={zeile:z?z.textContent.trim():null,soll,knopf:!!lb};
      if(lb){lb.click();await new Promise(f=>setTimeout(f,400));
        const bg=document.getElementById('sheetBg'),bpBg=document.getElementById('bpBg');
        r.laufbahn=!!(bg&&bg.classList.contains('show')&&document.querySelector('#sheet #lbLeiter'));
        r.zu=!(bpBg&&bpBg.classList.contains('show'));}
      closeSheet(true);return JSON.stringify(r);
    }
    return 'null';})()`));
  ok(bpPrestige && bpPrestige.zeile === bpPrestige.soll && bpPrestige.knopf && bpPrestige.laufbahn && bpPrestige.zu,
     'Die Detailansicht einer Auszeichnung nennt ihren Beitrag zum Prestige und öffnet die Laufbahn', JSON.stringify(bpPrestige));

  // Eine fehlende Auszeichnung sagt, was das erste Mal an Prestige bringt
  // und wann sie kommen kann. Vorher stand rechts oben nichts, und bei jeder
  // ohne Balken „Erreichbar in einer der nächsten Partien oder über die
  // Saison" — auch beim Untouchable, der drei abgeschlossene Saisons
  // verlangt. Mr. Perfect hatte keinen Balken, Mr. Disaster schon. Die Notiz
  // des Award-Sammlers stand in Schreibmaschinenschrift und sagte „Reset".
  const offen = JSON.parse(await K(`(()=>{ const f=[], z={};
    for(const p of activePlayers()) for(const b of BADGES){
      if(((getCachedBadges(p.id).find(e=>e.id===b.id)||{}).count||0) > 0) continue;
      closeSheet(true); showBadgePopover(b.id, p.id);
      const bp=document.getElementById('bp'), t=bp.innerText.replace(/\\s+/g,' ');
      const p1=auszeichnungsTeilwert(b.id,1), st=bp.querySelector('.bp-status.offen .bp-status-count');
      const soll=p1>0 ? '+'+String(Math.round(p1*10)/10).replace('.',',') : null, ist=st ? st.textContent.trim() : null;
      if(ist!==soll) f.push(p.name+' '+b.id+': '+ist+' statt '+soll);
      if(/über die Saison|Reset/.test(t)) f.push(p.name+' '+b.id+': allgemeiner Satz');
      if(!bp.querySelector('.bp-prog, .bp-weekdays, .bp-locked-hint')) f.push(p.name+' '+b.id+': ohne Stand');
      if(!z[b.id]) z[b.id]=t;
    }
    closeSheet(true); showBadgePopover('award_collector', activePlayers()[0].id);
    const h=document.querySelector('#bp .bp-run-hint');
    const sammler={schrift:h ? getComputedStyle(h).fontFamily : '', text:h ? h.textContent : ''};
    closeSheet(true); showBadgePopover('mr_perfect', activePlayers()[0].id);
    const perfekt=!!document.querySelector('#bp .bp-prog');
    closeSheet(true);
    return JSON.stringify({f, sammler, perfekt, unt:z.untouchable||'', god:z.godly_streak||'', mei:z.champion||z.vice_champion||'', potw:z.potw||''}); })()`));
  ok(!offen.f.length && offen.perfekt && (!offen.unt || /Saisons in Folge in den Top 3/.test(offen.unt))
     && (!offen.god || /Spieltage in Folge als Player of the Day/.test(offen.god))
     && (!offen.mei || /Vergeben am Ende einer Saison/.test(offen.mei)) && (!offen.potw || /Ende einer Kalenderwoche/.test(offen.potw))
     && offen.sammler.text && !/Mono/.test(offen.sammler.schrift) && !/Reset/.test(offen.sammler.text),
     'Eine fehlende Auszeichnung nennt ihr erstes Prestige und wann sie kommt, Mr. Perfect hat einen Balken',
     JSON.stringify({f:offen.f.slice(0, 4), unt:offen.unt.slice(0, 90), mei:offen.mei.slice(0, 90), sammler:offen.sammler, perfekt:offen.perfekt}));


    // ── Das Blatt der Ehrung: Am Ende des Tages ─────────────────────
    // Unter den Kacheln stand „Mit dem Schluss des Tages" mit Zeilen der
    // Karte, ein Aufstieg auf der Leiter sah aus wie eine Fußnote, und der
    // Satz zum Strich stand ganz unten, weit weg von den Kacheln, die er
    // erklärt. Jetzt stehen dort dieselben Zeilen wie im Blatt der Tafel,
    // ein Aufstieg mit dem Zeichen seiner Lage — auch in einer gespeicherten
    // Zeile ohne `nach` —, und der Satz zum Strich steht direkt unter der
    // Überschrift der Kacheln. Dazu einfache Texte: kein „dabei", kein
    // „2.–3. Mal", über dem Blatt derselbe Name wie auf der Karte.
    {
      // Ob in den letzten Tagen der Testliga jemand eine Stufe hinaufsteigt,
      // hängt an jeder Gewichtung des Prestiges: mit dem Formgipfel aus zehn
      // Partien rückten zwei Aufstiege aus dem Fenster der Storys, und alle
      // sieben Prüfungen hier fanden kein Blatt mehr. Fehlt ein Tag mit
      // Aufstieg im Fenster, trägt die jüngste Ehrung des Tages deshalb die
      // Zeilen des jüngsten Tages mit Aufstieg (`_tagesschlussTafel`, so wie
      // der Generator sie speichert) — geprüft wird das Blatt, nicht der Tag.
      const e = JSON.parse(await K(`(() => { let st = getStoriesCache() || [];
        if(!st.length){ _cache._stories = _buildStories() || []; st = _cache._stories; }
        const ehr = st.filter(x => (x.dataRef||{}).type === 'ehrung' && (x.dataRef||{}).periode === 'tag');
        let s = ehr.find(x => ((x.dataRef||{}).tagesschluss||[]).some(z => z.art === 'insignium'));
        if(!s && ehr.length){
          const tage = [...new Set(matches.map(m => { const d = new Date(mts(m)); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime(); }))].sort((a, b) => b - a);
          for(const t of tage){ const ts = _tagesschlussTafel(t);
            if(ts.some(z => z.art === 'insignium')){ s = JSON.parse(JSON.stringify(ehr[0])); s.dataRef.tagesschluss = ts; break; } }
        }
        if(!s) return JSON.stringify({});
        const lies = html => { const d = document.createElement('div'); d.innerHTML = html;
          const k = [...d.children], sec = t => k.findIndex(x => x.classList.contains('nd-section') && x.textContent === t);
          const i = sec('Am Ende des Tages'), w = sec('Wer was geholt hat');
          const naechste = k.findIndex((x, q) => q > i && x.classList.contains('nd-section'));
          const teil = i >= 0 ? k.slice(i + 1, naechste > i ? naechste : k.length) : [];
          return {secs:k.filter(x => x.classList.contains('nd-section')).map(x => x.textContent),
            zeilen:teil.flatMap(x => [...x.querySelectorAll('.nw-zeile.nw-tz')]).map(z => ({label:(z.querySelector('.nw-label') || {}).textContent || '',
              wer:(z.querySelector('.nw-tz-t small') || {}).textContent || '', zeichen:!!z.querySelector('.nd-tz-z svg'),
              ziel:z.getAttributeNames().filter(a => a.indexOf('data-') === 0).join(',')})),
            buehnen:teil.filter(x => x.classList.contains('eh-zb')).map(x => ({text:((x.querySelector('.eh-zb-s b') || {}).lastChild || {}).textContent || '',  // vor dem Satz steht die Marke
             
              brk:x.classList.contains('brk'), zeichen:!!x.querySelector('.ni-sz svg')})),
            nachWer:w >= 0 && k[w + 1] ? k[w + 1].className + '|' + k[w + 1].textContent : '',
            regel:k.length && k[k.length - 1].matches('details.bl-regel:not([open])') ? k[k.length - 1].textContent : '',
            mal:[...d.querySelectorAll('.eh-g-t > small')].map(x => x.textContent), text:d.textContent}; };
        const alt = JSON.parse(JSON.stringify(s)); alt.dataRef.tagesschluss.forEach(z => { delete z.nach; delete z.vor; delete z.wieder; });
        const p = st.find(x => (x.dataRef||{}).type === 'potd');
        return JSON.stringify({neu:lies(String((_ndEhrungBlatt(s) || {}).mitte || '')), alt:lies(String((_ndEhrungBlatt(alt) || {}).mitte || '')),
          karte:_newsCardHtmlM2(s, false, false, '').replace(/<[^>]+>/g, ' '), kopf:_newsRubrik('badge', s), desc:s.desc,
          ts:s.dataRef.tagesschluss, potd:p ? p.desc : '', betont:_newsBetont('Leon holt „5er Serie“ zum 4. Mal. Die Karriere-Elo steht bei −90.')}); })()`));
      const n = e.neu || {secs:[], zeilen:[], mal:[]}, ts = e.ts || [];
      ok(n.secs.indexOf('Am Ende des Tages') >= 0 && /Am Ende des Tages/.test(e.karte || '')
         && !/Schluss/.test(n.text || '') && !/Schluss/.test(e.karte || ''),
         `Karte und Blatt der Ehrung des Tages sagen „Am Ende des Tages“, nirgends „Schluss“ (${n.secs.join(' · ')})`);
      // Ein Zeichen mit seinem Stand davor steht groß wie auf der
      // Insignium-Karte (`_ehrungZeichenBuehnen`), die übrigen wie im Blatt
      // der Tafel; eine gespeicherte Zeile ohne Stand davor bleibt eine Zeile
      // mit dem Zeichen ihrer Lage. Vorher stand jedes Zeichen als Zeile.
      const insZ = n.zeilen.find(z => /laufbahn/.test(z.ziel)), ins = ts.find(z => z.art === 'insignium') || {};
      const insB = (n.buehnen || []).find(b => b.text === ins.text), gross = !!(ins.vor && ins.nach);
      ok(n.zeilen.length + (n.buehnen || []).length === ts.length
         && (gross ? !!insB && insB.zeichen && !insZ
           : !!insZ && insZ.zeichen && !!insZ.label && String(ins.text).indexOf(insZ.label) >= 0 && insZ.wer.indexOf(ins.namen + ' ') === 0)
         && n.zeilen.filter(z => z !== insZ).every(z => ts.some(t => t.name === z.label) && !z.zeichen && !!z.ziel),
         `Am Ende des Tages stehen die Zeilen wie im Blatt der Tafel, das Zeichen mit seinem Stand davor groß wie auf der Insignium-Karte (${n.zeilen.map(z => z.label + ' / ' + z.wer).concat((n.buehnen || []).map(b => b.text)).join(' · ')})`);
      const a = e.alt || {zeilen:[]}, aIns = (a.zeilen || []).find(z => /laufbahn/.test(z.ziel));
      ok(!(a.buehnen || []).length && (a.zeilen || []).length === ts.length && !!aIns && aIns.zeichen && !!aIns.label
         && String(ins.text).indexOf(aIns.label) >= 0 && aIns.wer.indexOf(ins.namen + ' ') === 0
         && JSON.stringify(a.zeilen.filter(z => z !== aIns)) === JSON.stringify(n.zeilen.filter(z => z !== insZ)),
         'eine gespeicherte Zeile ohne Stand davor und ohne neue Lage bleibt eine Zeile mit dem Zeichen und dem Namen der Stufe', JSON.stringify(a.zeilen));
      // Wie der Wert sinkt, steht auf Abruf am Ende [§C45]: unter „Wer was
      // geholt hat" stand er vor jeder Kachel, auch für den, der ihn kannte.
      ok(!/^nw-hinweis/.test(n.nachWer || '') && /Die ersten zwei Male zählt eine Auszeichnung voll, danach immer weniger\./.test(n.regel || ''),
         `der Satz, wie der Wert sinkt, steht zugeklappt unter „So wird gezählt“ am Ende, nicht unter „Wer was geholt hat“ (${String(n.regel || n.nachWer || '').slice(0, 90)})`);
      const MAL = /^(Erstes Mal|\d+\. Mal|\d+\. und \d+\. Mal|\d+\. bis \d+\. Mal)$/;
      ok(n.mal.length > 5 && n.mal.every(m => MAL.test(m)) && n.mal.some(m => / (und|bis) /.test(m)),
         `das wievielte Mal steht in Worten, nicht als „2.–3. Mal“ (${n.mal.filter(m => !MAL.test(m)).slice(0, 3).join(', ') || n.mal.slice(0, 4).join(', ')})`);
      ok(e.kopf === 'Ehrung des Tages' && !/\bdabei\b/.test(e.desc || ''),
         `über dem Blatt steht „${e.kopf}“ wie auf der Karte, der Satz darunter ohne „dabei“ (${e.desc})`);
      ok(/„5er Serie“/.test(e.betont || '') && /<b>4<\/b>/.test(e.betont || '') && /<b>−90<\/b>/.test(e.betont || ''),
         `eine Zahl im Namen einer Auszeichnung wird nicht fett gesetzt, die Zahl des Satzes schon, ein Minus mit ihr (${e.betont})`);
    }

    // In den Einstellungen steht der Knopf zum Eintragen wie überall, und die
    // Leiste oben ist deckend: vorher schien im unteren Sechstel der Inhalt durch, und beim
    // Scrollen stand „Alle Partien neu berechnen" lesbar hinter dem Logo.
    {
      const r = JSON.parse(await K(`(()=>{ closeSheet(true); settingsUnlocked=false; tab='settings'; render();
        const fab=getComputedStyle(document.getElementById('fab')).display, cs=getComputedStyle(document.querySelector('.appbar'));
        const a=(cs.backgroundColor.match(/rgba?\\(([^)]+)\\)/)||[,''])[1].split(',').map(Number);
        tab='ranking'; render(); return JSON.stringify({fab, bild:cs.backgroundImage, deckend:a.length===3||a[3]===1}); })()`));
      ok(r.fab !== 'none' && r.bild === 'none' && r.deckend,
         'In den Einstellungen steht der Knopf zum Eintragen, und die Leiste oben ist deckend', JSON.stringify(r));
    }

    // Kein Textfeld unter der Tastatur [§C27]. Die Tastatur ist hier ein
    // sichtbarer Ausschnitt, der 340 px kürzer ist als das Fenster. Ein Feld
    // am Ende der Seite und eines tief in einem Blatt stehen danach zwischen
    // der Leiste oben und der Tastatur, das Blatt selbst über ihr.
    {
      const r = JSON.parse(await K(`(()=>{ closeSheet(true); tab='ranking'; render(); window.scrollTo(0, 0);
        const vvEcht = Object.getOwnPropertyDescriptor(window, 'visualViewport') || Object.getOwnPropertyDescriptor(Window.prototype, 'visualViewport');
        const H = window.innerHeight, vh = H - 340;
        Object.defineProperty(window, 'visualViewport', {configurable:true, value:{height:vh, offsetTop:0, addEventListener(){}}});
        _sheetTastatur();
        const main = document.getElementById('main'), platz = document.createElement('div');
        platz.innerHTML = '<div style="height:2400px"></div><input id="__feld" type="text">'; main.appendChild(platz);
        const f = document.getElementById('__feld'); f.scrollIntoView({block:'end'}); f.focus({preventScroll:true});
        _feldSichtbar(true); const a = f.getBoundingClientRect(); platz.remove();
        openSheet('<div style="height:1600px"></div><input id="__feld2" type="text">');
        const s = document.getElementById('sheet'); s.style.transition = 'none';
        const g = document.getElementById('__feld2'); g.focus({preventScroll:true}); s.scrollTop = 0;
        _feldSichtbar(true); const b = g.getBoundingClientRect(), unten = getComputedStyle(s).bottom;
        if(vvEcht) Object.defineProperty(window, 'visualViewport', vvEcht); else delete window.visualViewport;
        _sheetTastatur(); closeSheet(true);
        return JSON.stringify({vh, seite:[Math.round(a.top), Math.round(a.bottom)], blatt:[Math.round(b.top), Math.round(b.bottom)], unten}); })()`));
      ok(r.seite[0] >= 84 && r.seite[1] <= r.vh - 16 && r.blatt[0] >= 0 && r.blatt[1] <= r.vh - 16 && r.unten === '340px',
         `Kein Textfeld unter der Tastatur: auf der Seite ${r.seite.join('–')} px, im Blatt ${r.blatt.join('–')} px, sichtbar bis ${r.vh} px, das Blatt ${r.unten} über dem Rand`);
    }

  // Der Reiter „Woche" steht immer da und sieht aus wie die übrigen; nur
  // die Karte des Player of the Week zählt die Spieltage, solange die Woche
  // nicht zählt [§C28]. Bei 320 px gemessen: das Wort liegt frei im Knopf,
  // und alle Knöpfe sind gleich breit, sonst steht der Schlitten neben dem
  // gewählten.
  await page.setViewportSize({width:320, height:740});
  const wochenReiter = [];
  for(const n of [0, 1, 2]) for(const per of ['season', 'week']) wochenReiter.push(await page.evaluate(([n, per]) => {
    const K = window.__k.eval.bind(window.__k);
    K(`closeSheet(true);window.__wr=window.__wr||{m:matches,per:period,tab,sicht:ligaSicht,sid:ligaSeasonId};(()=>{
      const w0=wochenBeginn(new Date()).getTime(), alt=__wr.m.filter(m=>mts(m)<w0), neu=[];
      for(let i=0;i<${n};i++) alt.slice(-3).forEach((m,j)=>{const d=new Date(w0);d.setDate(d.getDate()+i);
        neu.push({...m,id:'wr'+i+j,created_at:new Date(d.getTime()+60000*(j+1)).toISOString()});});
      matches=alt.concat(neu);invalidateCache();tab='ranking';ligaSicht='spieler';ligaSeasonId=null;period='${per}';render();})();0`);
    const b = document.querySelector('#main [data-period="week"]'); if(!b) return {n, per, da:false};
    const k = b.getBoundingClientRect(), w = document.createRange(); w.selectNode(b.firstChild);
    const t = w.getBoundingClientRect();
    return {n, per, da:true, an:b.classList.contains('on'), nurWort:b.innerHTML === 'Woche',
      gleich:[...b.parentElement.children].every(x => Math.abs(x.getBoundingClientRect().width - k.width) < .5),
      innen:t.left >= k.left + 2 && t.right <= k.right - 2,
      karte:(document.querySelector('#main .nw-hero:not(.gold)') || {innerText:''}).innerText.replace(/\s+/g, ' ')};
  }, [n, per]));
  await page.evaluate(() => { const K = window.__k.eval.bind(window.__k);
    K('matches=__wr.m;period=__wr.per;tab=__wr.tab;ligaSicht=__wr.sicht;ligaSeasonId=__wr.sid;delete window.__wr;invalidateCache();render();0'); });
  ok(wochenReiter.every(w => w.da && w.innen && w.gleich && w.an === (w.per === 'week') && w.nurWort
    && (w.per !== 'week' || w.karte.includes(w.n + ' von 2 Spieltagen') === w.n < 2)),
    'Der Reiter „Woche" steht bei 320 px immer da, so breit wie die übrigen und nur als Wort; bis die Woche zählt, nennt die Karte die Spieltage', JSON.stringify(wochenReiter));

  // ── Das Titelband sagt seine Herkunft erst auf Tippen [§C39] ───────────
  // Unter dem Band stand immer „NOVEMBER 2026", ohne zu sagen, was in dem
  // Monat war. Jetzt trägt der Kopf nur den Beinamen; wer ihn nicht kennt,
  // tippt darauf. Kein Pfeil und kein Zeigefinger kündigt es an.
  const titelBand = [];
  for(const id of JSON.parse(await K(`JSON.stringify(players.filter(p => playerTitleBadge(p.id)).slice(0, 2).map(p => p.id))`))){
    await page.setViewportSize({width:360, height:800});
    await K(`closeSheet(true);showPlayer('${id}');0`);
    await page.waitForTimeout(700);
    const lage = () => page.evaluate(() => {
      const z = document.querySelector('#sheet .pp-title-row'), b = z.querySelector('.pp-banner'), a = z.querySelector('.pp-title-auf');
      if(!a) return {};
      const c = getComputedStyle(a);
      return {hoch:Math.round(a.getBoundingClientRect().height), sicht:c.visibility, text:a.innerText.replace(/\s+/g, ' ').trim(),
        auf:b.getAttribute('aria-expanded'), knopf:b.tagName, zeiger:getComputedStyle(b).cursor, zeichen:b.querySelectorAll('svg').length};
    });
    // Bis die Bewegung wirklich zu Ende ist: unter Last lief sie nach einer
    // festen Wartezeit noch, und das Fach war zu, aber noch „visible".
    const tippen = () => page.evaluate(async () => {
      const r = () => new Promise(f => requestAnimationFrame(f));
      document.querySelector('#sheet .pp-banner').click(); await r(); await r();
      const a = document.querySelector('#sheet .pp-title-auf');
      await Promise.all((a ? a.getAnimations() : []).map(x => x.finished.catch(() => 0))); await r();
    });
    const zu = await lage(); await tippen(); const auf = await lage(); await tippen(); const wieder = await lage();
    titelBand.push({zu, auf, wieder});
  }
  await K('closeSheet(true);0');
  ok(titelBand.length === 2 && titelBand.every(b => b.zu.hoch === 0 && b.zu.sicht === 'hidden' && b.zu.auf === 'false' && b.zu.zeichen === 1
    && b.zu.knopf === 'BUTTON' && b.zu.zeiger === 'default' && b.auf.hoch > 20 && b.auf.auf === 'true' && /^Chronik aus \p{L}+ \d{4} „.+“/iu.test(b.auf.text)
    && b.wieder.hoch === 0 && b.wieder.sicht === 'hidden'),
    'Das Titelband im Profil zeigt nur den Beinamen; ein Tippen nennt Monat und Chronik, ein zweites schließt, und kein Zeichen kündigt es an', JSON.stringify(titelBand));
  // ── Jede Aufschrift bei 360 px in ihrem Kasten ─────────────────────────
  // Zwei gleiche Hälften im Fuß brachen „Zum Saison-Rückblick" um und ließen
  // „Zum Positionsverlauf" aus dem Knopf laufen; „Johannes" stand in den
  // Kacheln der Awards als „Johan-nes".
  const form = await page.evaluate(() => {
    const E = window.__k.eval.bind(window.__k), feld = document.createElement('div');
    feld.style.cssText = 'position:fixed;left:0;top:0;width:270px;visibility:hidden';
    document.body.appendChild(feld);
    const zeilen = n => { const g = document.createRange(); g.selectNodeContents(n);
      return new Set([...g.getClientRects()].filter(x => x.width > .5).map(x => Math.round(x.top / 4))).size; };
    const fuss = ['Zum Saison-Rückblick', 'Zum Positionsverlauf', 'Zur Rangliste der Duos', 'Zur Chronik'].map(l => {
      feld.innerHTML = E('blattFussHtml')([{label:l, ic:'verlauf', prim:true}, {label:'Schließen', zu:true}]);
      const kn = [...feld.querySelectorAll('.btn')], a = kn[0].getBoundingClientRect(), t = document.createRange();
      t.selectNode(kn[0].lastChild); const w = t.getBoundingClientRect(), i = kn[0].querySelector('svg').getBoundingClientRect();
      return {l, zeilen:Math.max(...kn.map(b => zeilen(b.lastChild))), frei:Math.round(Math.min(i.left - a.left, a.right - w.right)),
        zeichen:Math.round(w.left - i.right), reihe:Math.abs(a.top - kn[1].getBoundingClientRect().top) < 2,
        breit:Math.abs(feld.getBoundingClientRect().right - kn[1].getBoundingClientRect().right) < 2};
    });
    feld.remove();
    return fuss;
  });
  ok(form.every(x => x.zeilen === 1 && x.frei >= 8 && x.zeichen >= 4 && x.zeichen <= 10 && x.breit) && form[3].reihe,
    'Die Knöpfe im Fuß eines Blatts stehen einzeilig, mit dem Zeichen am Wort, und füllen die Breite; zwei kurze teilen sich die Zeile', JSON.stringify(form));
  await K(`tab='awards';awView='awards';render();0`);
  await page.waitForTimeout(150);
  const kacheln = await page.evaluate(() => [...document.querySelectorAll('#main .aw-trophy:not(.gross) .aw-t-name')].map(e => {
    const paar = /&/.test(e.textContent), alt = e.innerHTML;
    e.textContent = paar ? 'Johannes & Stefan' : 'Johannes';
    const n = e.firstChild, w = [...n.textContent.matchAll(/\p{L}{4,}/gu)].map(m => { const g = document.createRange();
      g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); return new Set([...g.getClientRects()].map(x => Math.round(x.top))).size; });
    const c = e.closest('.aw-trophy').getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(e);
    const r = {ganz:w.every(x => x === 1), innen:g.getBoundingClientRect().right <= c.right - 6};
    e.innerHTML = alt; return r;
  }));
  ok(kacheln.length > 8 && kacheln.every(x => x.ganz && x.innen),
    'Ein Name mit acht Buchstaben steht in jeder Kachel der Awards ungetrennt', JSON.stringify(kacheln.filter(x => !x.ganz || !x.innen).length + ' von ' + kacheln.length));
  // Die Klassen einer Auszeichnung standen als Satz in der Zeile: bei
  // „Johannes" brach er um, bei den kürzeren Namen nicht. Und in der Reihe
  // der Monate waren leere Zellen höher als gefüllte, ihr Monat hing tiefer.
  const reihen = JSON.parse(await K(`(() => {
    const f = document.createElement('div'), ids = players.slice(0, 3).map(p => p.id), alt = players.slice(0, 3).map(p => p.name);
    f.className = 'nd'; f.style.cssText = 'position:fixed;left:0;top:0;width:290px;visibility:hidden;transform:none';
    document.body.appendChild(f);
    ['Johannes', 'Leo', 'Maximilian'].forEach((n, i) => { players[i].name = n; }); invalidateCache();
    const pm = pmap();
    f.innerHTML = '<div class="nd-kl"><div class="nd-kl-z kopf"><span></span><i>Legendär</i><i>Selten</i><i>Gewöhnlich</i></div>'
      + ids.map(i => '<div class="nd-kl-z"><span>' + esc(pm[i].name) + '</span><b>12</b><b>104</b><b>1230</b></div>').join('') + '</div>';
    const z = [...f.querySelectorAll('.nd-kl-z:not(.kopf)')].map(e => Math.round(e.getBoundingClientRect().height));
    const ueber = [...f.querySelectorAll('.nd-kl-z > *')].some(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline');
    const s = allPastSeasons().slice(0, 3).map(x => x.id || x);
    f.innerHTML = _faktBild({dataRef:{bild:{f:'chronik', p:ids[0], z:[[s[0], null], [s[1] || s[0], 'selten', 'trophy', 'Wechsel', 0], [s[2] || s[0], 0]]}}}, true);
    const m = [...f.querySelectorAll('.ff-cr-c small')].map(e => Math.round(e.getBoundingClientRect().top)), n = f.querySelectorAll('.ff-cr .n').length;
    f.remove(); alt.forEach((n, i) => { players[i].name = n; }); invalidateCache();
    return JSON.stringify({z, ueber, m, n});
  })()`));
  ok(new Set(reihen.z).size === 1 && !reihen.ueber && new Set(reihen.m).size === 1 && reihen.m.length === 3 && !reihen.n,
    'Die Zeilen der Klassen sind gleich hoch, die Monate einer Chronik-Reihe stehen auf einer Linie', JSON.stringify(reihen));
  await page.setViewportSize({width:430, height:932});

  console.log('\n' + '═'.repeat(60));
  console.log(fails === 0 ? `ALLE ${checks} CHECKS BESTANDEN` : `${fails} von ${checks} CHECKS FEHLGESCHLAGEN`);
  await browser.close();
  process.exit(fails === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
