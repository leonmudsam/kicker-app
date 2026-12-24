// Hält die App viele Jahre aus? Die Liga wird größer, und jede Ansicht muss
// lesbar bleiben: Saisonleiste, Chronik-Tabelle, Positionsverlauf, Rollen-
// Landkarte, Netz der Duos, Namen in den Award-Karten und die Zahlen in den
// Köpfen. Gebaut wird sie aus der Testliga: vierundzwanzig Spieler, die Hälfte
// mit langen Namen, und Partien aus sieben Jahren.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness} = require('../tools/performance.cjs');
let checks = 0, fails = 0;
const ok = (c, msg, mehr) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg + (mehr ? ': ' + mehr : '')); };
(async () => {
  const {browser, page, K, errors} = await createHarness({kontext:{viewport:{width:360, height:844}}});
  try {
    // Jede zweite Kopie spielen die zwölf Neuen, die übrigen die Alten. Die
    // jüngste Saison spielen alle, damit ihr Verlauf voll besetzt ist.
    await K(`(() => {
      const lang = ['Christopher','Gwendolyn','Maximiliane','Bartholomäus','Anna-Katharina','Friederike','Konstantin','Magdalena','Emanuel','Theodora','Valentin','Philippa'];
      const alt = players.slice(), neu = {};
      const da = matches.slice(), n0 = alt.length;
      for(let i = n0; i < 24; i++) { const v = alt[i % n0]; players.push({...v, id:'00000000-0000-4000-9000-' + String(i).padStart(12, '0'), name:lang[(i - n0) % 12] + (i - n0 >= 12 ? ' ' + 'ABC'[(i - n0) - 12] : '')}); }
      const ids = players.map(p => p.id), um = d => id => ids[(ids.indexOf(id) + d) % 24];
      const kopie = (m, j, d) => { const t = new Date(m.created_at); t.setFullYear(t.getFullYear() - j);
        const f = um(d); return {...m, id:m.id + '_' + j + '_' + d, a1:f(m.a1), a2:f(m.a2), b1:f(m.b1), b2:f(m.b2), deltas:{}, created_at:t.toISOString()}; };
      let out = da.map(m => ({...m, deltas:{}})).concat(da.filter((m, i) => i % 2 === 0).map(m => kopie(m, 0, 12)));
      for(let j = 1; j <= 6; j++) out = out.concat(da.filter((m, i) => i % 6 === j % 6).map(m => kopie(m, j, j % 2 ? 12 : 0)));
      matches = out.sort((a, b) => a.created_at < b.created_at ? -1 : 1);
      invalidateCache();
      const delta = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
      matches.forEach(m => m.deltas = delta.get(m.id) || {});
      // Die Tabelle fragt die Monate; was sie enthalten, prüfen andere Suiten.
      invalidateCache();
      closeSheet(true);
    })()`);
    const J = async s => JSON.parse(await K(`JSON.stringify(${s})`));
    const wort = await J(`{sp:activePlayers().length, jahre:[...new Set(availableSeasons().map(s => s.slice(0, 4)))].length, monate:availableSeasons().length}`);
    ok(wort.sp === 24 && wort.jahre === 7 && wort.monate > 14, 'Die Liga im Test hat 24 Spieler und Saisons aus sieben Jahren', JSON.stringify(wort));

    // ── Saisonleiste: ein altes Jahr ist ein Knopf ─────────────────────
    const leiste = await J(`(() => {
      const les = h => [...h.matchAll(/<button type="button" class="([^"]*)"[^>]*data-saisonwahl="([^"]+)"[^>]*>([\\s\\S]*?)<\\/button>/g)].map(m => ({k:m[1], sid:m[2], t:m[3].replace(/<[^>]*>/g, '').trim()}));
      const alle = availableSeasons(), cur = currentSeason().id.slice(0, 4), alt = String(+cur - 4);
      const zu = les(saisonWaehlerHtml('x', '')), auf = les(saisonWaehlerHtml('x', alle.filter(s => s.slice(0, 4) === alt)[0]));
      const jahre = zu.filter(b => b.k === 'jahr');
      return {alle:alle.length, zu:zu.length, jahre:jahre.map(b => b.t), jung:jahre.every(b => b.sid === alle.filter(s => s.slice(0, 4) === b.t).sort().pop()),
        aufN:auf.filter(b => b.sid.slice(0, 4) === alt).length, altN:alle.filter(s => s.slice(0, 4) === alt).length, on:auf.filter(b => b.k === 'on').length,
        offen:zu.filter(b => b.k !== 'jahr' && +b.sid.slice(0, 4) >= +cur - 1).length, offenSoll:alle.filter(s => +s.slice(0, 4) >= +cur - 1).length};
    })()`);
    ok(leiste.jahre.length === 5 && leiste.zu < leiste.alle && leiste.offen === leiste.offenSoll,
      'In der Saisonleiste steht jedes Jahr vor dem letzten als ein Knopf, das laufende und das davor Monat für Monat', JSON.stringify(leiste));
    ok(leiste.jung && leiste.aufN === leiste.altN && leiste.on === 1,
      'Der Knopf eines Jahres wählt dessen jüngste Saison, und ein gewähltes Jahr zeigt alle seine Monate');

    // ── Chronik-Tabelle: jeder Monat ist zu finden ─────────────────────
    const chronik = async wahl => {
      await K(`chronikJahr='${wahl}'; tab='awards'; awView='chronik'; render()`);
      return page.evaluate(() => ({knoepfe:[...document.querySelectorAll('#main [data-chronikjahr]')].map(b => b.textContent),
        an:[...document.querySelectorAll('#main [data-chronikjahr].on')].map(b => b.textContent).join()}));
    };
    const cz = await chronik(''), spZ = await J(`_lchronSpalten().map(T => T.sid)`);
    const altJahr = cz.knoepfe[cz.knoepfe.length - 1];
    await page.evaluate(() => { const b = [...document.querySelectorAll('#main [data-chronikjahr]')]; b[b.length - 1].click(); });
    const spA = await J(`_lchronSpalten().map(T => T.sid)`), soll = await J(`allSeasonTitles().map(T => T.sid).filter(s => s.slice(0, 4) === '${altJahr}').sort()`);
    ok(cz.knoepfe[0] === 'Zuletzt' && cz.an === 'Zuletzt' && spZ.length === 8 && cz.knoepfe.length >= 4,
      'Die Chronik-Tabelle zeigt die letzten acht Monate und darüber die Jahre zur Wahl', JSON.stringify(cz.knoepfe));
    ok(spA.length > 0 && spA.join() === soll.join() && !spA.some(s => spZ.includes(s)),
      'Ein gewähltes Jahr zeigt alle seine Monate, Januar links', altJahr + ' ' + spA.join(' '));
    const weg = await J(`(() => { _reiterSetzen('ranking'); return chronikJahr; })()`);
    ok(weg === '', 'Wer den Reiter wechselt, findet die Tabelle danach wieder bei den letzten Monaten');

    // ── Chronik-Tabelle: ganze Spalten, Stufen, Felder ─────────────────
    // Links lag immer eine halbe Spalte unter den Namen, mit abgeschnittenen
    // Feldern: die Spalten waren 64 px breit, gleich wie breit das Telefon ist.
    const breiten = {};
    for(const breite of [320, 360, 393, 430]){
      await page.setViewportSize({width:breite, height:844});
      await K(`chronikJahr=''; chronikNur=''; tab='awards'; awView='chronik'; render()`);
      breiten[breite] = await page.evaluate(async () => {
        const w = document.querySelector('.lchron-wrap'), f = [];
        const halb = wo => { const l = w.querySelector('th').getBoundingClientRect().right, r = w.getBoundingClientRect().right;
          const da = [...w.querySelectorAll('th[data-season-table]')].map(e => e.getBoundingClientRect()).filter(q => q.right > l + 2 && q.left < r - 2);
          if(da.some(q => q.left < l - 2 || q.right > r + 2)) f.push(wo); return da.length; };
        const n = halb('rechts'); w.scrollLeft = 0; await new Promise(z => setTimeout(z, 120)); halb('links');
        // Die Leiste der Monate: ihr Fenster steht, wo die Tabelle steht, und
        // ein Tippen auf einen Monat holt ihn ins Bild.
        const b = document.querySelector('.lc-leiste'), g = b.firstElementChild, monat = [...b.querySelectorAll('button')], warte = ms => new Promise(z => setTimeout(z, ms));
        const lage = () => { const x = b.getBoundingClientRect(), y = g.getBoundingClientRect(); return [y.left - x.left, x.right - y.right].map(Math.round); };
        const li = lage(); w.scrollLeft = 1e4; await warte(120); const re = lage();
        // Gewartet wird auf das Ziel, höchstens fünf Sekunden: „steht 90 ms still"
        // galt unter Last auch, bevor das Scrollen überhaupt begonnen hatte. Und
        // das Ziel ist der Anfang selbst: zwei Pixel davor lief das Scrollen noch,
        // und die nächste Breite maß eine Spalte, die am Rand hereinschaute.
        const da0 = () => w.scrollLeft < .5 && monat[0].classList.contains('on');
        monat[0].click(); for(let i = 0; i < 50 && !da0(); i++) await warte(100);
        const erster = w.querySelector('th[data-season-table]').getBoundingClientRect(), nb = w.querySelector('th').getBoundingClientRect().right;
        return {n, f, lage:li + ' ' + re, bahn:!b.hidden && li[0] <= 1 && li[1] > 8 && re[1] <= 1 && re[0] > 8 && monat.length === w.querySelectorAll('th[data-season-table]').length,
          sprung:erster.left >= nb - 2 && monat[0].classList.contains('on') && !monat[monat.length - 1].classList.contains('on'),
          zu:[...document.querySelectorAll('.lc-cell .n, .lc-bilanz span')].filter(e => e.scrollWidth > e.clientWidth + .5).map(e => e.textContent)};
      });
    }
    ok(Object.values(breiten).every(s => s.n >= 3 && !s.f.length && s.bahn && s.sprung && !s.zu.length),
      'Die Chronik-Tabelle zeigt nur ganze Monate, die Leiste darüber sagt, wo man steht, und ein Tippen holt einen Monat ins Bild', JSON.stringify(breiten));
    // Beim Drehen bleibt der erste Monat im Bild stehen: derselbe Weg in
    // Pixeln lag danach auf einer halben Spalte.
    await page.setViewportSize({width:320, height:844});
    await K(`chronikJahr=''; chronikNur=''; tab='awards'; awView='chronik'; render()`);
    const erster = () => page.evaluate(() => { const w = document.querySelector('.lchron-wrap'), l = w.querySelector('th').getBoundingClientRect().right, t = [...w.querySelectorAll('th[data-season-table]')];
      const e = t.find(x => x.getBoundingClientRect().right > l + 2); return {monat:t.indexOf(e), rand:Math.round(e.getBoundingClientRect().left - l), rechts:Math.round(w.scrollWidth - w.clientWidth - w.scrollLeft)}; });
    await page.evaluate(() => { const w = document.querySelector('.lchron-wrap'), t = w.querySelectorAll('th[data-season-table]'); w.scrollLeft = t[1].offsetLeft - t[0].offsetLeft; });
    await page.waitForTimeout(250); const hoch = await erster();
    await page.setViewportSize({width:430, height:844}); await page.waitForTimeout(400); const gedreht = await erster();
    ok(hoch.monat === 1 && gedreht.monat === 1 && Math.abs(gedreht.rand) <= 2, 'Dreht man das Telefon, bleibt der erste Monat im Bild ganz', JSON.stringify([hoch, gedreht]));

    // ── Der Finger auf der Tabelle bewegt die Seite ────────────────────
    // Ein Kasten mit `overflow-x:auto` scrollt in beide Richtungen, und der
    // Schatten der Namensspalte stand einen Pixel über: der erste Wisch nach
    // oben oder unten gehörte der Tabelle, sie federte, die Seite stand.
    await page.setViewportSize({width:393, height:760});
    await K(`chronikJahr=''; chronikNur=''; tab='awards'; awView='chronik'; render()`);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:true});
    const finger = async (dx, dy) => {
      const vor = await page.evaluate(() => { const w = document.querySelector('.lchron-wrap'); window.scrollTo(0, w.getBoundingClientRect().top + scrollY - 300); w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2;
        return [scrollY, w.scrollLeft]; });
      await page.waitForTimeout(80);
      const ort = i => [{x:230 + dx * i / 10, y:430 + dy * i / 10}];
      await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:ort(0)});
      for(let i = 1; i <= 10; i++){ await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:ort(i)}); await page.waitForTimeout(16); }
      await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
      await page.waitForTimeout(350);
      return page.evaluate(v => { const w = document.querySelector('.lchron-wrap'); return {seite:Math.round(scrollY - v[0]), quer:Math.round(w.scrollLeft - v[1]), innen:w.scrollTop, ueber:w.scrollHeight - w.clientHeight}; }, vor);
    };
    const wische = {hoch:await finger(0, -160), runter:await finger(0, 160), schraeg:await finger(50, -160), quer:await finger(-140, 12)};
    await cdp.send('Emulation.setTouchEmulationEnabled', {enabled:false});
    ok(wische.hoch.seite > 100 && wische.runter.seite < -100 && wische.schraeg.seite > 100 && Math.abs(wische.quer.seite) < 20 && wische.quer.quer > 60
      && Object.values(wische).every(w => w.innen === 0 && w.ueber === 0),
      'Ein Wisch nach oben oder unten auf der Chronik-Tabelle bewegt die Seite, ein Wisch zur Seite die Tabelle', JSON.stringify(wische));

    // Dieselbe Regel für jede Fläche der App: was in eine Richtung scrollt,
    // sperrt die andere ausdrücklich. Gelesen wird das CSS, nicht eine
    // Ansicht: ob ein Pixel übersteht, hängt an Schrift und Inhalt.
    const offen = await page.evaluate(() => {
      const f = [], lies = rs => { for(const r of rs){ if(r.cssRules && r.cssRules.length) lies(r.cssRules); const s = r.style; if(!s) continue;
        const rollt = v => v === 'auto' || v === 'scroll', x = s.overflowX, y = s.overflowY;
        if((rollt(x) && y !== 'hidden') || (rollt(y) && x !== 'hidden')) f.push(r.selectorText + ' ' + (x || '–') + '/' + (y || '–')); } };
      [...document.styleSheets].forEach(b => { try { lies(b.cssRules); } catch(e) {} });
      return f;
    });
    ok(!offen.length, 'Was quer wischt, scrollt nicht senkrecht, und was senkrecht scrollt, nicht quer', offen.join(', '));
    const zeilen = await page.evaluate(() => {
      const r = [...document.querySelectorAll('.lchron tbody tr')];
      const h = [...document.querySelectorAll('.lchron th .lc-st')].map(e => [+e.closest('th').querySelector('.lc-z').textContent, e.getBoundingClientRect().height]);
      return {pid:r.map(z => z.querySelector('.who').dataset.tplayer), zahl:r.map(z => z.querySelector('.who .wt').textContent).filter(t => /\d/.test(t)),
        zug:r.every(z => [...z.querySelectorAll('.lc-zug i')].map(i => i.dataset.kl || '').join() === [...z.querySelectorAll('td:not(.who)')].map(t => (t.querySelector('.lc-cell') || {dataset:{}}).dataset.kl || '').join()),
        hoch:h.length > 2 && h.every(a => h.every(b => a[0] <= b[0] || a[1] >= b[1] - .5)) && new Set(h.map(a => Math.round(a[1]))).size > 1};
    });
    // Vorn steht, wer viele und wertvolle Einträge hält: je Eintrag fünf für
    // legendär, zwei für selten, einer für besonders. Unter dem Namen stehen
    // nur die Monate: das Prestige daneben lief gegen die Reihenfolge.
    const soll2 = await J(`(() => { const w = {legendaer:5, selten:2, besonders:1}, cols = _lchronSpalten(), g = {};
      cols.forEach(T => T.awarded.forEach(a => g[a.pid] = (g[a.pid] || 0) + (w[chronikStufe(a.titleId)] || 0))); return g; })()`);
    const rang = zeilen.pid.map(p => soll2[p]);
    ok(rang.length > 5 && rang.every((x, i) => !i || x <= rang[i - 1]) && new Set(rang).size > 3 && zeilen.zug && !zeilen.zahl.length,
      'Vorn in der Tabelle steht, wer viele und wertvolle Einträge hält, und unter jedem Namen je Monat die Farbe des Felds', rang.join(' ') + ' ' + zeilen.zahl.join(', '));
    ok(zeilen.hoch, 'Die Säule im Kopf ist umso höher, je mehr Einträge der Monat trägt');

    // Die Stufen über der Tabelle sind Legende und Wähler: ein Tippen dämpft
    // die übrigen Felder, die Tabelle bleibt, wo man sie hingewischt hat.
    const stufe = await page.evaluate(async () => {
      const w = document.querySelector('.lchron-wrap'), warte = async fertig => { for(let i = 0; i < 40; i++){ await new Promise(z => setTimeout(z, 100)); if(i > 2 && fertig()) return; } }, deck = f => +getComputedStyle(f).opacity;
      const feld = [...document.querySelectorAll('.lchron .lc-cell')], je = {};
      feld.forEach(f => je[f.dataset.kl] = (je[f.dataset.kl] || 0) + 1);
      const b = [...document.querySelectorAll('.lc-bilanz button')], zahl = b.every(x => +x.querySelector('b').textContent === (je[x.dataset.kl] || 0) && x.disabled === !je[x.dataset.kl]);
      const eine = b.find(x => x.dataset.kl === 'selten'); w.scrollLeft = 0; await warte(() => true); eine.click(); await warte(() => feld.every(f => (deck(f) > .9) === (f.dataset.kl === 'selten')));
      const hell = feld.filter(f => +getComputedStyle(f).opacity > .9).map(f => f.dataset.kl), an = eine.getAttribute('aria-pressed'), x = w.scrollLeft;
      eine.click(); await warte(() => feld.every(f => deck(f) === 1));
      return {zahl, n:hell.length, soll:je.selten, nur:hell.every(k => k === 'selten'), an, x, zurueck:feld.every(f => +getComputedStyle(f).opacity === 1), aus:eine.getAttribute('aria-pressed')};
    });
    ok(stufe.zahl && stufe.n > 0 && stufe.n === stufe.soll && stufe.nur && stufe.an === 'true' && stufe.x === 0 && stufe.zurueck && stufe.aus === 'false',
      'Die vier Stufen zählen ihre Felder, und ein Tippen hebt eine hervor, ohne die Tabelle zu verschieben', JSON.stringify(stufe));

    // Ein Feld öffnet, was der Spieler in dem Monat hält — alles hinter
    // „+4" —, der Kopf der Spalte den ganzen Monat.
    const blatt = await page.evaluate(async () => {
      const warte = () => new Promise(z => setTimeout(z, 420)), sh = document.getElementById('sheet');
      const z = [...document.querySelectorAll('.lchron .lc-cell')].find(f => f.querySelector('.lc-mehr') && f.dataset.kl !== 'schatten');
      const r = {mehr:+z.querySelector('.lc-mehr').textContent, pid:z.dataset.lcvon, sid:z.dataset.seasonTable};
      z.click(); await warte();
      r.name = sh.querySelector('h3').textContent; r.n = sh.querySelectorAll('.tplate').length; r.fremd = sh.querySelectorAll('.tplate-w').length;
      r.p = [...sh.querySelectorAll('.tplate-p')].map(e => parseInt(e.textContent.slice(1), 10)); r.erste = sh.querySelector('.tplate').dataset.tdisz;
      r.hier = (sh.querySelector('.chron-cell.hier') || {dataset:{}}).dataset.seasonTable;
      sh.querySelector('.blatt-fuss [data-season-table]').click(); await warte();
      r.monat = sh.querySelector('h3').textContent; r.alle = sh.querySelectorAll('.tplate').length;
      return r;
    });
    const eintrag = await J(`(() => { const T = seasonTitles('${blatt.sid}'), a = chronikEintragVon(T, '${blatt.pid}'); return {id:a.titleId, p:chronikPunkte(a.titleId, a.wert, a.tage), name:pname('${blatt.pid}'), alle:T.awarded.length}; })()`);
    ok(blatt.name === eintrag.name && blatt.n === blatt.mehr + 1 && !blatt.fremd && blatt.erste === eintrag.id && blatt.p.join() === String(eintrag.p) && blatt.hier === blatt.sid
        && blatt.monat !== blatt.name && blatt.alle === eintrag.alle,
      'Ein Feld öffnet alle Einträge des Spielers in dem Monat, der zählende oben mit seinem Prestige, und von dort geht es zum ganzen Monat', JSON.stringify({...blatt, soll:eintrag}));
    await K(`closeSheet(true)`); await page.setViewportSize({width:360, height:844});

    // ── Positionsverlauf: jedes Gesicht am Ende der Linie frei ─────────
    await K(`showPositionHistory(currentSeason().id)`);
    const verlauf = await page.evaluate(() => {
      const g = [...document.querySelectorAll('#sheet .posv-svg > g:last-of-type > g')].map(e => e.getBoundingClientRect());
      const m = g.map(r => r.top + r.height / 2).sort((a, b) => a - b), h = g.length ? g[0].height : 0;
      return {n:g.length, h, eng:Math.min(...m.slice(1).map((y, i) => y - m[i]))};
    });
    ok(verlauf.n >= 20 && verlauf.eng >= verlauf.h * .85, 'Im Positionsverlauf decken sich bei über zwanzig Spielern keine zwei Gesichter', JSON.stringify(verlauf));
    await K(`closeSheet(true)`);

    // ── Landkarte und Netz: vierzehn Köpfe, keiner auf dem anderen ─────
    await K(`tab='positions'; einblickOffen='rollen netz'; render()`);
    const karteLesen = () => page.evaluate(() => {
      const b = [...document.querySelectorAll('.rk-p')].map(e => ({n:e.textContent.trim(), k:[(e.querySelector('.rav') || e.firstElementChild).getBoundingClientRect(), e.querySelector('b').getBoundingClientRect()]}));
      const ue = (p, q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1.5, r = [];
      b.forEach((x, i) => b.slice(i + 1).forEach(y => { if(x.k.some(p => y.k.some(q => ue(p, q)))) r.push(x.n + '/' + y.n); }));
      document.querySelectorAll('.rk-f').forEach(f => { const q = f.getBoundingClientRect(); b.forEach(x => { if(x.k.some(p => ue(p, q))) r.push(x.n + '/' + f.textContent); }); });
      return {n:b.length, r, satz:(document.querySelector('.rk-n') || {textContent:''}).textContent};
    });
    const karte = await karteLesen();
    ok(karte.n === 14 && /14 Spieler mit den meisten Partien/.test(karte.satz), 'Die Rollen-Landkarte zeigt die vierzehn mit den meisten Partien und sagt es darunter', karte.n + ' · ' + karte.satz);
    ok(karte.r.length === 0, 'Auf der Landkarte liegt kein Gesicht und kein Name auf einem anderen', karte.r.join(' ; ') || 'alle frei');
    // Gerechnet wurde sie mit 300 px Breite, auf einem Telefon mit 320 px ist
    // sie schmaler: dort lagen Namen unter Gesichtern.
    await page.setViewportSize({width:320, height:844}); await K('render()'); await page.waitForTimeout(200);
    const schmal = await karteLesen();
    ok(schmal.n === 14 && schmal.r.length === 0, 'Auch auf 320 Pixeln liegt auf der Landkarte nichts übereinander', schmal.r.join(' ; ') || 'alle frei');

    // ── 320 Pixel: Kopf, Eingabe, Liga, Teams ──────────────────────────
    // Der Name der Liga lag unter der Pille, ein Knopf der Eingabe ragte aus
    // seiner Karte, und zwei Namen standen als einer mit drei Punkten.
    const eng = {};
    for(const [n, s] of [['Liga', "tab='ranking'; period='season'; ligaSicht='spieler'"], ['Teams der Saison', "tab='ranking'; period='season'; ligaSicht='duos'"], ['Woche', "tab='ranking'; period='week'"], ['Gesamt', "tab='ranking'; period='all'"], ['Eingabe', "tab='match'"], ['Teams', "tab='teams'"], ['Verlauf', "tab='history'"]]){
      await K(s + '; render()'); await page.waitForTimeout(120);
      const f = await page.evaluate(() => { const o = [], text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
        const luft = document.querySelector('.news-pill').getBoundingClientRect().left - text(document.querySelector('.logo-txt h1')).right;
        if(luft < 4) o.push('Titel ' + luft.toFixed(0));
        const h = document.querySelector('#main .view-head h2'), k = h && h.querySelector('button');
        if(k && k.getBoundingClientRect().top > h.getBoundingClientRect().top + 24) o.push('Fragezeichen unter der Überschrift');
        document.querySelectorAll('#main button, #main input').forEach(e => { const q = e.getBoundingClientRect(); if(!q.width || getComputedStyle(e).position === 'absolute') return;
          for(let x = e.parentElement; x && x.id !== 'main'; x = x.parentElement){ const c = getComputedStyle(x); if(c.overflowX !== 'visible') return;
            if(parseFloat(c.borderTopLeftRadius) >= 12 && x.offsetWidth > 150){ const z = x.getBoundingClientRect(); if(q.right > z.right + 1 || q.left < z.left - 1) o.push('Knopf ' + Math.round(q.right - z.right)); return; } } });
        document.querySelectorAll('#main .rrow.duo .rname, #main .nw-meta').forEach(e => { if(e.clientWidth && getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) o.push('gekürzt: ' + e.textContent.trim()); });
        return o; });
      if(f.length) eng[n] = f.slice(0, 3);
    }
    ok(Object.keys(eng).length === 0, 'Auf 320 Pixeln stößt der Name der Liga an nichts, kein Knopf ragt aus seiner Karte, kein Duo ist gekürzt', JSON.stringify(eng));
    await page.setViewportSize({width:360, height:844}); await K(`tab='positions'; render()`);

    const netz = await J(`(() => { const h = _einblickNetz(); return new Set([...h.matchAll(/data-detail="([^"]+)"/g)].map(m => m[1])).size; })()`);
    ok(netz <= 14, 'Das Netz der Duos zeigt dieselben höchstens vierzehn', String(netz));

    // ── Lange Namen in den Award-Karten ────────────────────────────────
    await K(`tab='awards'; awView='awards'; awPeriod='season'; render()`);
    await page.waitForTimeout(300);
    const namen = await page.evaluate(() => {
      const m = document.createElement('span'); document.body.append(m); const o = []; let n = 0;
      document.querySelectorAll('.aw-trophy:not(.gross) .aw-t-name').forEach(e => { const c = getComputedStyle(e); n++;
        m.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden;font:' + c.font + ';letter-spacing:' + c.letterSpacing;
        e.textContent.split(/[\s\u00AD-]+/).forEach(w => { m.textContent = w; const b = m.getBoundingClientRect().width; if(b > e.parentElement.clientWidth + .5) o.push(w + ' ' + b.toFixed(0) + '>' + e.parentElement.clientWidth); }); });
      m.remove(); return {n, lang:[...document.querySelectorAll('.aw-t-name.lang,.aw-t-name.sehrlang,.aw-t-name.mittel')].length, o};
    });
    ok(namen.n > 8 && namen.lang > 0 && namen.o.length === 0, 'Auch lange Namen passen auf 360 Pixeln in ihre Award-Karte, ohne im Wort zu brechen', JSON.stringify(namen));

    // ── Viele Titel: im Profil zehn Sterne nebeneinander, danach die Zahl ─
    // Gelesen an der fertigen Zeichnung: jeder Stern beginnt an seiner oberen
    // Spitze. Zwei Reihen und darunter sieben Sterne mit der Zahl hieß, dass
    // der einundzwanzigste Titel nach weniger aussah als der zwanzigste.
    const reihen = await J(`[...Array.from({length:30}, (_, i) => i + 1), 48, 120].map(n => {
      const lies = profil => { const t = _insSterne(n, 'l_', profil), d = t.split('<path d="')[1].split('"')[0];
        const o = d.split('M').slice(1).map(x => x.match(/-?[0-9.]+/g).slice(0, 2).map(Number)).sort((p, q) => p[0] - q[0]);
        return {o, zahl:(t.match(/>([0-9]+)<[/]text>/) || [])[1] || ''}; };
      const k = lies(true), P = _titelPlaetze(n, INS_STERN_GR, INS_STERN_R, 1.75, INS_STERNE_KOPF);
      const xy = P.map(p => [Math.sin(p.w) * INS_STERN_R, Math.cos(p.w) * INS_STERN_R, p.f * INS_STERN_GR]);
      return {n, da:k.o.length, zahl:k.zahl, links:k.o.filter(p => p[0] < 49.9).length, rechts:k.o.filter(p => p[0] > 50.1).length,
        bogen:k.o.every((p, i) => !i || (p[0] <= 50.1 ? p[1] <= k.o[i-1][1] + .05 : p[1] >= k.o[i-1][1] - .05)),
        eng:Math.min(99, ...xy.slice(1).map((p, i) => Math.hypot(p[0] - xy[i][0], p[1] - xy[i][1]) - (p[2] + xy[i][2]) * .9)),
        frei:k.zahl ? xy[5][0] - xy[5][2] - k.zahl.length * INS_STERN_GR * .8 : 9, liste:lies(false).o.length}; })`);
    const wie = n => { const r = reihen.find(x => x.n === n); return r.zahl ? r.links + ' ' + r.zahl + ' ' + r.rechts : String(r.da); };
    ok(reihen.every(r => r.n > 10 ? r.links === 5 && r.rechts === 5 && r.da === 10 && r.zahl === String(r.n) : r.da === r.n && !r.zahl && r.links === r.rechts)
       && reihen.every(r => r.bogen) && reihen.every(r => r.liste === Math.min(r.n, r.n > 5 ? 4 : 5)),
      'Im Profil stehen bis zehn Titel alle Sterne nebeneinander in einem Bogen, ab elf fünf links und fünf rechts der Zahl; in den übrigen Ansichten die Zahl ab sechs', [5, 9, 10, 11, 20, 21, 120].map(wie).join(' | '));
    ok(reihen.every(r => r.eng > 0 && r.frei > 0), 'Kein Stern berührt einen anderen oder die Zahl', reihen.map(r => r.eng.toFixed(1)).join(' '));
    const kopf = [];
    for(const n of [10, 11, 120]) for(const feuer of [0, 3]){
      await K(`(() => { window.__t = [meisterTitel, znFeuer]; meisterTitel = () => ${n}; znFeuer = () => ${feuer};
        try { closeSheet(true); showPlayer(prestigeTabelle().rang[0]); } finally { [meisterTitel, znFeuer] = window.__t; } })()`);
      kopf.push(await page.evaluate(n => { const k = document.querySelector('#sheet .pp-header').getBoundingClientRect();
        const st = [...document.querySelectorAll('#sheet .pp-av-wrap svg.ins > g:last-child path')].map(e => e.getBoundingClientRect());
        const zu = [...document.querySelectorAll('#sheet .pp-av-mark')].map(e => e.getBoundingClientRect());
        return {n, da:st.length, luft:Math.round(Math.min(...st.map(r => r.top)) - k.top), seite:Math.round(Math.min(...st.map(r => Math.min(r.left - k.left, k.right - r.right)))),
          marke:zu.filter(z => st.some(r => z.left < r.right && z.right > r.left && z.top < r.bottom && z.bottom > r.top)).length}; }, n));
    }
    await K(`closeSheet(true)`);
    ok(kopf.every(k => k.da >= 3 && k.luft >= 6 && k.seite >= 20 && !k.marke), 'Die volle Reihe bleibt auf 360 Pixeln im Profilkopf und frei von den Marken am Ring, auch über dem größten Feuer', JSON.stringify(kopf));

    // ── Große Zahlen in den Köpfen ─────────────────────────────────────
    const koepfe = await J(`(() => { const t = tausender; const o = {};
      tausender = v => '«' + v + '»';
      try { for(const [n, s] of [['Liga', "tab='ranking';period='season';ligaSicht='spieler'"], ['Gesamt', "tab='ranking';period='all'"], ['Verlauf', "tab='history'"], ['Einstellungen', "tab='settings'"]]) {
        eval(s); render(); o[n] = /«\\d+»/.test(document.getElementById('main').textContent); } } finally { tausender = t; }
      return {o, prestige:_prestigeZahl(19503.4), klein:_prestigeZahl(950), text:tausender(13800)}; })()`);
    ok(Object.values(koepfe.o).every(Boolean) && koepfe.prestige === '19.503,4' && koepfe.klein === '950' && koepfe.text === '13.800',
      'Ab fünf Stellen steht ein Tausenderpunkt, in den Köpfen der Ansichten wie im Prestige', JSON.stringify(koepfe));

    // ── Listen und Karten, sauber gesetzt ──────────────────────────────
    // Balken und Quote begannen je Zeile dort, wo die eigene Bilanz aufhörte.
    // Gemessen wird der erste sichtbare Teil dahinter: auf schmalen Geräten
    // fällt der Balken weg, dann ist es die Quote.
    const spalten = [];
    for(const b of [360, 390]){
      await page.setViewportSize({width:b, height:844});
      for(const [n, w] of [['Liga', "tab='ranking';period='season';ligaSicht='spieler'"], ['Gesamt', "tab='ranking';period='all'"], ['Duos', "tab='ranking';period='season';ligaSicht='teams'"], ['Seite', "tab='positions'"]]){
        await K(w + ';render()');
        spalten.push(await page.evaluate(n => { const z = [...document.querySelectorAll('#main .rlist .rmeta')].map(e => [e, [...e.children].slice(1).find(c => c.offsetWidth)]).filter(x => x[1]);
          const x = z.map(x => x[1].getBoundingClientRect().left);
          return {n, zeilen:z.length, balken:z.filter(x => x[1].matches('.wbar')).length, breiten:new Set(z.map(x => x[0].children[0].textContent.length)).size, spanne:Math.round((Math.max(...x) - Math.min(...x)) * 10) / 10}; }, n));
      }
    }
    await page.setViewportSize({width:360, height:844});
    ok(spalten.every(l => l.zeilen > 3 && l.breiten > 1 && l.spanne < 1) && spalten.some(l => l.balken) && spalten.some(l => !l.balken),
      'In jeder Rangliste beginnen Balken und Quote in einer Spalte, auch bei Bilanzen verschiedener Länge', spalten.map(l => l.n + ' ' + l.zeilen + '/' + l.spanne).join(' · '));
    await K("ligaSicht='spieler';tab='awards';awView='rekorde';render()");
    const meta = await page.evaluate(() => { const m = [...document.querySelectorAll('#main .rek .rek-meta')];
      return {n:m.length, basis:m.filter(e => /Basis/.test(e.textContent)).length, zwei:m.filter(e => new Set([...e.children].map(c => Math.round(c.getBoundingClientRect().top))).size > 1).map(e => e.textContent)}; });
    ok(meta.n > 5 && !meta.basis && !meta.zwei.length, 'Unter einem Rekord stehen Zeitpunkt und Zeitraum in einer Zeile, der Grundwert nur im Blatt', JSON.stringify(meta));
    const marken = await J(`(() => { tab = 'history'; render(); const o = {zeilen:0, doppelt:0, zeichen:0, soll:0};
      document.querySelectorAll('#main .mrow').forEach(z => { const e = badgesEarnedInMatch(z.dataset.match); if(!e.length) return;
        const m = [...z.querySelectorAll('.mteam-t > .mteam-n + .mrow-bd')]; o.zeilen++; o.soll += e.length;
        o.zeichen += m.reduce((a, b) => a + b.querySelectorAll('svg').length, 0);
        if(m.length !== new Set(e.map(x => x.playerId)).size) o.doppelt++; }); return o; })()`);
    ok(marken.zeilen > 0 && !marken.doppelt && marken.zeichen === marken.soll, 'Im Verlauf stehen die Auszeichnungen eines Spielers unter seinem Namen, alle in einer Reihe', JSON.stringify(marken));
    const beleg = await J(`(() => { tab = 'awards'; awView = 'awards'; render(); const k = [...document.querySelectorAll('#main .aw-trophy')]
        .map(e => [(e.querySelector('.aw-t-val span') || {}).textContent || '', (e.querySelector('.aw-t-beleg') || {}).textContent || '']).filter(x => /quote/i.test(x[0]) && x[1]);
      return {n:k.length, doppelt:k.filter(x => /gewonnen/.test(x[1])).map(x => x.join(' | '))}; })()`);
    ok(beleg.n > 0 && !beleg.doppelt.length, 'Neben einer Siegquote sagt die Kachel nicht ein zweites Mal, dass gewonnen wurde', JSON.stringify(beleg));
    const feed = await J(`(() => { _cache._stories = _buildStories(); _cache._consolFrom = null; _cache._frischVon = null; openNewsFeed();
      const d = document.querySelector('#sheet .nf-datum'), k = document.querySelector('#sheet .nf-gelesen'), jahr = /\\d{4}/.test(d.textContent);
      d.textContent = d.textContent.replace(/^\\S+ \\S+ \\S+$/, x => x.split(' ')[0] + ' 24. September'); const r = d.getBoundingClientRect(), b = k && k.getBoundingClientRect(), zeile = parseFloat(getComputedStyle(d).lineHeight);
      const kopf = document.querySelector('#sheet .nf-kopf').getBoundingClientRect(); closeSheet(true);
      return {jahr, hoch:+(r.height / zeile).toFixed(2), luft:b ? Math.round(b.left - r.right) : null, rechts:b ? Math.round(kopf.right - b.right) : 0}; })()`);
    ok(!feed.jahr && feed.hoch < 1.5 && feed.luft !== null && feed.luft >= 4 && feed.rechts >= 0, 'Das Datum im Kopf der News steht auf 360 Pixeln in einer Zeile neben „Alles gelesen"', JSON.stringify(feed));
    const seit = await J(`(() => { const s = i => belegVerlaufHtml({labels:['Jul', 'Aug', 'heute'], seit:i, reihen:[{name:'A', werte:[1, 2, 3], texte:['1', '2', '3']}]}).match(/vorn seit [^<]*/)[0]; return [s(1), s(2)]; })()`);
    ok(seit[0] === 'vorn seit Aug' && seit[1] === 'vorn seit diesem Monat', 'Wer im laufenden Monat vorbeizog, steht vorn „seit diesem Monat" und nicht „seit heute"', seit.join(' · '));

    const lauf = await J(`(() => { const o = {duos:0, laengste:0, doppelt:[]}, paare = new Set();
      matches.forEach(m => { paare.add([m.a1, m.a2].sort().join('|')); paare.add([m.b1, m.b2].sort().join('|')); });
      [...paare].slice(0, 40).forEach(p => { showTeam(...p.split('|')); const k = document.querySelector('#sheet .duo-kz-k:last-child'); if(!k) return;
        const w = k.querySelector('.duo-kz-w').textContent, u = k.querySelector('.duo-kz-s').textContent, kopf = w.match(/^(\\d+)(Sieg|Niederlage)/); if(!kopf) return;
        o.duos++; if(/^längste Serie/.test(u)) o.laengste++;
        if(new RegExp('(^|\\\\D)' + kopf[1] + ' ' + kopf[2]).test(u)) o.doppelt.push(w + ' / ' + u); });
      closeSheet(true); return o; })()`);
    ok(lauf.duos > 5 && lauf.laengste > 0 && !lauf.doppelt.length, 'Ist die laufende Serie eines Duos die längste, nennt die Kachel die Zahl nur einmal', JSON.stringify(lauf));
    // Eine Zeile mit „ braucht ihr “: am Zeilenende stand oft das gerade Zeichen
    // der Tastatur. Muster in eckigen oder runden Klammern sind keine Texte.
    const schief = require('fs').readFileSync(require('./ziel.js'), 'utf8').split('\n')
      .filter(z => !/\[„|\(„/.test(z) && z.split('„').length !== z.split('“').length).map(z => z.trim().slice(0, 90));
    ok(schief.length === 0, 'Jedes geöffnete „ schließt mit “', schief.slice(0, 3).join(' · '));

    // Der Strahlenkranz des Siegers dreht sich, und schräg stehend ist er
    // breiter als gerade: gemessen wird deshalb nach einer Achtel-Drehung.
    const kranz = [];
    for(const b of [320, 360]){
      await page.setViewportSize({width:b, height:780});
      for(const [n, s] of [['Saison', 'showSeasonRecap(seasons[seasons.length - 2])'], ['Woche', 'showPotwRecap({force:true})'], ['Tag', 'showPotdRecap({force:true})']]){
        await K('closeSheet(true);' + s + ';0');
        for(let i = 0; i < 50 && await page.evaluate(() => !!document.querySelector('#sheet [data-rcp-spaet]')); i++) await page.waitForTimeout(60);
        kranz.push(Object.assign({n:n + ' ' + b}, await page.evaluate(() => { const sh = document.getElementById('sheet'), k = [...sh.querySelectorAll('.nf-ms-strahl')];
          k.forEach(e => { e.style.animation = 'none'; e.style.transform = 'rotate(45deg)'; });
          return {kranz:k.length, breit:sh.scrollWidth - sh.clientWidth}; })));
      }
    }
    await K('closeSheet(true);0'); await page.setViewportSize({width:360, height:844});
    ok(kranz.filter(z => z.kranz).length >= 2 && kranz.every(z => z.breit <= 0), 'Kein Rückblick wird durch den gedrehten Strahlenkranz breiter als sein Blatt', kranz.map(z => z.n + ' ' + z.kranz + '/' + z.breit).join(' · '));

    // ── Nichts läuft aus dem Bild ──────────────────────────────────────
    const breit = {};
    for(const [n, s] of [['Liga', "tab='ranking';period='season'"], ['Gesamt', "tab='ranking';period='all'"], ['Positionen', "tab='positions'"], ['Chronik', "tab='awards';awView='chronik'"], ['Rekorde', "tab='awards';awView='rekorde'"], ['Teams', "tab='teams'"], ['Verlauf', "tab='history'"]]){
      await K(s + ';render()');
      const u = await page.evaluate(() => { const w = document.documentElement.clientWidth, o = [];
        document.querySelectorAll('#main *').forEach(e => { const r = e.getBoundingClientRect(); if(!r.width || e.closest('svg') || r.right <= w + 1) return;
          for(let p = e.parentElement; p && p.id !== 'main'; p = p.parentElement) if(getComputedStyle(p).overflowX !== 'visible') return;
          o.push(e.className + ' ' + Math.round(r.right - w)); }); return o; });
      if(u.length) breit[n] = u.slice(0, 3);
    }
    ok(Object.keys(breit).length === 0, 'Keine Ansicht läuft auf 360 Pixeln rechts aus dem Bild', JSON.stringify(breit));
    ok(errors.length === 0, 'Keine Ansicht wirft einen Fehler', errors.slice(0, 2).join(' · '));
  } finally { await browser.close(); }
  console.log(fails ? `${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `ALLE ${checks} CHECKS BESTANDEN`);
  process.exitCode = fails ? 1 : 0;
})();
