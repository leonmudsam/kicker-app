// Was sich nach dem Aufbau noch rührt [§C43]: Ankommen beim Scrollen, Zahlen,
// die hochzählen, leises Licht an dem, was zählt, Licht unter dem Finger
// (09e-leben.js). Geprüft wird vor allem, was es NICHT tut: nichts verbergen,
// nichts bei neuen Daten wiederholen, nichts im ersten Bild, nichts im
// Profilkopf und nichts bei Bewegungsruhe.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness} = require('../tools/performance.cjs');
let checks = 0, fails = 0;
const ok = (c, msg, mehr) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg + (mehr ? ': ' + mehr : '')); };

(async () => {
  const {browser, page, K, errors} = await createHarness({kontext:{viewport:{width:390, height:844}, hasTouch:true}});
  const warte = ms => page.waitForTimeout(ms);
  const teile = () => page.evaluate(() => ({
    main:document.querySelectorAll('#main :is(.leb-hof,.leb-zug,.leb-glanz,.leb-funk)').length,
    fab:document.querySelectorAll('#fab .leb-ring').length, fest:getComputedStyle(document.getElementById('fab')).position,
    wartet:document.querySelectorAll('.leb-w, .leb-z').length}));
  // Ein Tippen auf einen Reiter, wie ein Mensch: der Wechsel baut auf.
  const reiter = t => page.evaluate(t => document.querySelector(`[data-nav="${t}"]`).click(), t);

  // Der Glanz der Platzmünze lag an der ganzen Karte: die Münze war kein
  // Bezug für sein `inset:0`, und ein weißer Streifen schoss in 0,2 Sekunden
  // über Platz 1. Und wie lange ein Band zu sehen ist, entscheidet nicht seine
  // Dauer, sondern Weg und Zeitkurve: zwei Sekunden Lauf waren 0,4 auf der Karte.
  const baender = () => page.evaluate(() => {
    const fremd = [...document.querySelectorAll('.leb-zug, .leb-glanz, .leb-hof, .leb-ring, .glanz-bahn')]
      .filter(e => e.offsetParent && e.offsetParent !== e.parentElement).map(e => e.parentElement.className + ' > ' + e.className);
    const zeit = {};
    document.getAnimations().forEach(a => {
      if(!/^(lebZug|lebGlanz|glanzZug|glanzEinmal|ppBannerGlanz)$/.test(a.animationName || '')) return;
      const el = a.effect.target, ps = a.effect.pseudoElement, t = a.effect.getTiming(), cs = getComputedStyle(el, ps);
      const b = parseFloat(cs.width), h = parseFloat(cs.height), W = el.offsetWidth; if(!W || !b || el.closest('.vs-gross')) return;
      const vl = cs.backgroundImage.match(/(\d+)deg, \S+ ?[^%]*?(\d+)%.* (\d+)%\)$/), war = a.currentTime, lief = a.playState;
      a.pause(); let da = 0, mitte = 0, rand = false; const N = 300;
      for(let i = 0; i <= N; i++){
        a.currentTime = t.delay + t.duration * i / N * .9999;
        const m = new DOMMatrix(cs.transform); let l = m.e, r = m.e + b, s = Math.abs(m.c) * h / 2;
        // Ein schräger Verlauf ist länger als sein Kasten; sein heller Teil liegt zwischen zwei Marken.
        if(vl){ s = h * Math.abs(Math.tan((vl[1] - 90) * Math.PI / 180)) / 2; const L = b + 2 * s; l = m.e - s + L * vl[2] / 100; r = m.e - s + L * vl[3] / 100; }
        const an = r + s > 0 && l - s < W; if(an) da++; if((l + r) / 2 > 0 && (l + r) / 2 < W) mitte++;
        if((i === 0 || i === N) && r + s > W * .1 && l - s < W * .9) rand = true;
      }
      a.currentTime = war; if(lief === 'running') a.play();
      const wer = a.animationName + ' ' + (el.className + '').slice(0, 24), x = {da:+(da / N * t.duration / 1000).toFixed(2), mitte:+(mitte / N * t.duration / 1000).toFixed(2), rand};
      if(!zeit[wer] || x.mitte < zeit[wer].mitte) zeit[wer] = x;
    });
    return {fremd, zeit};
  });
  const lichter = [];
  const lichtLesen = async wo => lichter.push({wo, ...await baender()});

  console.log('\n═══ LEISES LICHT ═══');
  await K(`renderNav(); render(); _lebenBereit(); 0`);
  await reiter('teams'); await warte(60);
  // Wann das erste Licht kommt, nicht ob nach 40 ms eins da ist: so früh hat
  // der Beobachter noch nichts gemeldet, und Licht ohne jede Pause fiel nicht auf.
  const erstes = page.evaluate(() => new Promise(fertig => { const t0 = performance.now(), main = document.getElementById('main');
    const da = () => main.querySelector('.leb-hof,.leb-zug,.leb-glanz,.leb-funk');
    document.querySelector('[data-nav="ranking"]').click();
    const m = new MutationObserver(() => { if(da()){ m.disconnect(); fertig(Math.round(performance.now() - t0)); } });
    if(da()) return fertig(0); m.observe(main, {childList:true, subtree:true}); setTimeout(() => fertig(-1), 6000); }));
  const nach = await erstes;
  await warte(1800);
  const spaeter = await teile();
  ok(nach >= 700, 'erst steht die Ansicht, dann kommt das Licht', nach + ' ms');
  ok(spaeter.main >= 3 && spaeter.fab === 1 && spaeter.fest === 'fixed', 'steht der Aufbau, liegt es am Ersten und am Knopf zum Eintragen, und der bleibt an seinem Platz', JSON.stringify(spaeter));
  await lichtLesen('Liga');
  const endlos = await page.evaluate(() => { const o = {art:new Set(), takt:[], n:0};
    document.getAnimations().forEach(a => { const t = a.effect.getTiming(); if(!/^leb/.test(a.animationName || '') || t.iterations !== Infinity) return;
      o.n++; if(a.effect.target.closest('.leb-hof, .leb-zug, .leb-glanz, .leb-ring')) o.takt.push(t.duration);
      a.effect.getKeyframes().forEach(k => Object.keys(k).forEach(x => { if(!['offset', 'computedOffset', 'easing', 'composite'].includes(x)) o.art.add(x); })); });
    return {n:o.n, art:[...o.art].sort().join(), kurz:Math.min(...o.takt)}; });
  ok(endlos.n > 0 && endlos.art === 'opacity,transform' && endlos.kurz >= 4000, 'es bewegt nur Lage und Deckkraft, im Takt ab vier Sekunden', JSON.stringify(endlos));
  // Steht alles, malt die Grafikkarte allein weiter. Zwei Bewegungen auf einer
  // Deckkraft reichten, und die offene Liga rechnete in jedem Bild den Stil neu.
  await page.waitForFunction(() => !document.querySelector('.kl, .glanz-einmal') && document.getAnimations().every(a => { const t = a.effect.getComputedTiming(); return t.iterations === Infinity && a.currentTime >= t.delay; }), null, {timeout:15000}).catch(() => {});
  await warte(500);
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const stil = async () => { const m = (await cdp.send('Performance.getMetrics')).metrics, w = n => m.find(x => x.name === n).value; return {stil:w('RecalcStyleCount'), layout:w('LayoutCount')}; };
  const a0 = await stil(); await warte(2000); const a1 = await stil();
  ok(a1.stil - a0.stil <= 4 && a1.layout - a0.layout <= 4, 'die offene Liga rechnet dafür weder Stil noch Layout neu', (a1.stil - a0.stil) + '× Stil, ' + (a1.layout - a0.layout) + '× Layout in 2 s');
  const erster = await K(`(() => { const s = (period === 'season' && eloSorted) ? document.querySelector('#main .rrow.top1') : null; return !!s && s.querySelectorAll('.leb-zug').length === 1; })()`).catch(() => null);
  const einmal = await page.evaluate(() => [...document.querySelectorAll('#main .leb')].every(e => new Set([...e.children].filter(k => /^leb-(zug|glanz|ring)/.test(k.className)).map(k => k.className)).size === [...e.children].filter(k => /^leb-(zug|glanz|ring)/.test(k.className)).length));
  ok(einmal && erster !== false, 'kein Teil trägt dasselbe Licht zweimal');

  for(const v of ['awards', 'chronik']){ await K(`tab = 'awards'; awView = '${v}'; render(); 0`); await warte(1800); await lichtLesen(v); }

  // Der längste Reiter: dort trug anfangs jeder Eintrag sein Licht, von denen
  // die wenigsten zu sehen waren.
  await K(`tab = 'awards'; awView = 'rekorde'; render(); 0`); await warte(2600);
  await lichtLesen('Rekorde');
  const rek = await page.evaluate(() => { const l = [...document.querySelectorAll('#main .leb-glanz')], fern = l.filter(e => { const r = e.getBoundingClientRect(); return r.top > innerHeight + 70 || r.bottom < -70; });
    return {eintraege:document.querySelectorAll('#main .rek-ic').length, licht:l.length, fern:fern.length, leer:document.querySelectorAll('#main .rek-kette i[style=""]').length}; });
  ok(rek.licht > 0 && !rek.fern && rek.eintraege > rek.licht * 2, 'Licht liegt nur auf dem, was im Bild steht', JSON.stringify(rek));
  ok(!rek.leer, 'und die Ketten der Rekorde tragen nach dem Ankommen nichts mehr davon', String(rek.leer));
  await K(`showPlayer(players.filter(p => ligaAktiv(p) && sichtbar(p))[0].id); 0`); await warte(900);
  await K(`(() => { document.querySelectorAll('#main .leb-glanz').forEach(e => e.remove()); document.querySelectorAll('#main .rek-ic').forEach(e => { delete e._geschmueckt; }); _lebenSchmuecken(); })(); 0`); await warte(700);
  const unterBlatt = await page.evaluate(() => ({offen:!!document.querySelector('#sheet .pp-header'), licht:document.querySelectorAll('#main .leb-glanz').length,
    laeuft:document.getAnimations().filter(a => a.effect.target && a.effect.target.closest && a.effect.target.closest('#main') && a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity && a.currentTime > a.effect.getComputedTiming().delay).length}));
  await K('closeSheet(true); 0'); await warte(1900);
  const wieder = await page.evaluate(() => document.querySelectorAll('#main .leb-glanz').length);
  ok(unterBlatt.offen && !unterBlatt.licht && !unterBlatt.laeuft && wieder > 0, 'unter einem offenen Blatt kommt keines dazu und läuft keines, danach wieder', JSON.stringify(unterBlatt) + ' → ' + wieder);
  await K(`awView = 'awards'; tab = 'ranking'; period = 'season'; render(); 0`);

  console.log('\n═══ IM PROFIL UND NACH DEM SPEICHERN ═══');
  await K(`showPlayer(players.filter(p => ligaAktiv(p) && sichtbar(p))[0].id); 0`); await warte(2600);
  await lichtLesen('Profil');
  const profil = await page.evaluate(() => ({kopf:!!document.querySelector('#sheet .pp-header'), teile:document.querySelectorAll('#sheet .pp-header :is(.leb-funk,.leb-zug,.leb-glanz,.leb-hof)').length,
    endlos:document.getAnimations().filter(a => a.effect.target && a.effect.target.closest && a.effect.target.closest('#sheet .pp-header') && /^leb/.test(a.animationName || '')).length}));
  ok(profil.kopf && !profil.teile && !profil.endlos, 'im Kopf des Profils steigt nichts auf', JSON.stringify(profil));
  await K('closeSheet(true); 0');
  await K(`toast('Gespeichert', 'ok', {aktion:{label:'Rückgängig', fn:() => {}}}); 0`).catch(() => {});
  await warte(120);
  const hinweis = await page.evaluate(() => ({da:!!document.querySelector('.toast.show'), streifen:document.querySelectorAll('.toast .toast-zeit').length,
    fremd:document.querySelectorAll('[class*="konfetti"], canvas').length}));
  ok(hinweis.da && hinweis.streifen === 1 && !hinweis.fremd, 'der Hinweis mit „Rückgängig“ zeigt, wie lange er steht, und nichts fällt vom Himmel', JSON.stringify(hinweis));

  console.log('\n═══ EIN BAND ZIEHT, ES BLITZT NICHT ═══');
  const fremd = [...new Set(lichter.flatMap(x => x.fremd.map(f => x.wo + ': ' + f)))], alle = Object.assign({}, ...lichter.map(x => x.zeit));
  ok(!fremd.length && lichter[0].zeit['lebGlanz leb-glanz'], 'jedes Licht füllt genau das, woran es hängt: der Glanz der Münze die Münze, nicht die Karte', fremd.slice(0, 3).join(' · '));
  const blitz = Object.entries(alle).filter(([, z]) => z.da < 1.1 || z.mitte < .6 || z.rand);
  ok(Object.keys(alle).length >= 4 && ['lebZug', 'lebGlanz', 'glanzEinmal', 'glanzZug'].every(n => Object.keys(alle).some(k => k.startsWith(n))) && !blitz.length,
    'jedes Band ist über eine Sekunde zu sehen, kommt von außen und geht nach außen', JSON.stringify(blitz.length ? blitz : alle));

  console.log('\n═══ ZAHLEN ═══');
  const zahl = () => page.evaluate(() => { const e = document.querySelector('#main .rrow.top1 .rval .big'); return e ? e.textContent.trim() : ''; });
  await K(`tab = 'ranking'; period = 'season'; render(); 0`); await warte(900);
  const ziel = await zahl(), num = s => parseInt(String(s).replace(/[^\d]/g, ''), 10);
  await reiter('teams'); await warte(700); await reiter('ranking');
  const lauf = []; for(let i = 0; i < 9; i++){ lauf.push(await zahl()); await warte(45); }
  await warte(1100);
  const ende = await zahl();
  ok(num(ziel) > 3 && lauf.some(x => num(x) < num(ziel)) && ende === ziel, 'nach einem Wechsel zählt die große Zahl hoch und endet bei ihrem Wert', ziel + ' ← ' + [...new Set(lauf)].slice(0, 6).join(' '));
  ok(lauf.every(x => !x || x.length === ziel.length), 'sie behält dabei ihre Stellen, damit daneben nichts rückt', [...new Set(lauf.filter(Boolean).map(x => x.length))].join(' '));
  await reiter('teams'); await warte(500); await reiter('ranking');
  let unterwegs = ''; for(let i = 0; i < 40 && !unterwegs; i++){ const z = await zahl(); if(z && z !== ziel) unterwegs = z; else await warte(15); }
  await page.evaluate(() => document.getElementById('main').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})));
  const beruehrt = await zahl();
  ok(unterwegs && beruehrt === ziel, 'eine Berührung stellt sie sofort auf ihren Wert', unterwegs + ' → ' + beruehrt);
  await warte(900);
  const neu = await page.evaluate(() => { const vor = document.querySelector('#main .rrow.top1 .rval .big').textContent.trim();
    window.__perfEval('matches = matches.slice(); invalidateCache(); render()');
    const e = document.querySelector('#main .rrow.top1 .rval .big'); return {vor, nach:e.textContent.trim(), wartet:document.querySelectorAll('#main .leb-w, #main .leb-z').length}; });
  await warte(120);
  ok(neu.vor === neu.nach && !neu.wartet && await zahl() === neu.vor, 'neue Daten zählen nichts hoch und heben nichts herein', JSON.stringify(neu));

  console.log('\n═══ ANKOMMEN ═══');
  await reiter('awards'); await warte(1700);
  const unten = await page.evaluate(() => { const k = [...document.querySelectorAll('#main .leb-w, #main .leb-z')]; return {n:k.length, imBild:k.filter(e => e.getBoundingClientRect().top < innerHeight - 90).length, hoehe:document.documentElement.scrollHeight}; });
  ok(unten.n > 0 && !unten.imBild, 'was im Bild liegt, steht; nur was darunter liegt, wartet', JSON.stringify(unten));
  // Nach jedem Sprung darf eine Karte im Bild höchstens einen Augenblick
  // leer sein: so lange braucht der Beobachter, sich zu melden.
  const leer = () => page.evaluate(() => [...document.querySelectorAll('#main .leb-w:not(.leb-da), #main .leb-z:not(.leb-da)')].filter(e => { const r = e.getBoundingClientRect(); return r.height > 0 && r.top < innerHeight - 60 && r.bottom > 60; }).length);
  const weg = []; for(let y = 0; y < unten.hoehe; y += 500){ await page.evaluate(y => window.scrollTo(0, y), y);
    let n = 1; for(let i = 0; i < 8 && n; i++){ await warte(60); n = await leer(); } weg.push(n); }
  await warte(1700);
  const rest = await page.evaluate(() => ({n:document.querySelectorAll('#main .leb-w, #main .leb-z, #main .leb-da').length, blass:[...document.querySelectorAll('#main .aw-trophy')].filter(e => +getComputedStyle(e).opacity < 1).length, stil:document.querySelectorAll('#main [style=""]').length}));
  ok(weg.every(n => n === 0), 'beim Scrollen kommt jede Karte, bevor man sie leer sieht', weg.join(' '));
  ok(!rest.n && !rest.blass && !rest.stil, 'danach steht alles, und nichts davon bleibt im Dokument', JSON.stringify(rest));
  await page.evaluate(() => window.scrollTo(0, 0)); await reiter('history'); await page.waitForSelector('#main .mrow');
  const verlauf = await page.evaluate(() => document.querySelectorAll('#main .mrow').length);
  await warte(1300);
  const ersteZeile = await page.evaluate(() => document.querySelector('#main .mrow').dataset.match);
  await page.evaluate(() => { document.getElementById('nextPageBtn').click(); });
  await page.waitForFunction(id => document.querySelector('#main .mrow').dataset.match !== id, ersteZeile);
  const geblaettert = await page.evaluate(() => document.querySelectorAll('#main .leb-w, #main .leb-z').length);
  ok(verlauf > 0 && !geblaettert, 'im Verlauf hebt Blättern nichts herein', verlauf + ' Zeilen');

  console.log('\n═══ SAUBER ANKOMMEN ═══');
  // Echte Berührungen, wie ein Daumen: ziehen und loslassen, mit Nachlauf.
  const finger = (type, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints:type === 'touchEnd' ? [] : [{x:200, y, id:1}]});
  const wisch = async tempo => { await finger('touchStart', 690); const t0 = Date.now(); let y = 690;
    while(y > 230){ await new Promise(r => setTimeout(r, 8)); y = Math.max(230, 690 - tempo * (Date.now() - t0) / 1000); await finger('touchMove', Math.round(y)); } await finger('touchEnd'); };
  // Wie viele Bilder am Stück eine Karte gut im Bild und dabei leer war, und
  // ob überhaupt eine beim Scrollen hereinkam.
  const film = (wo, unten) => page.evaluate(([wo, unten]) => { const L = new Map(); let an = true; const kam = new Set();
    const bild = () => { document.querySelectorAll(wo + ' :is(.aw-trophy,.bsh-card,.mrow,.rek,.rrow)').forEach(e => { const r = e.getBoundingClientRect(), da = Math.min(r.bottom, innerHeight - unten) - Math.max(r.top, 60); if(da < 60) return;
        if(e.classList.contains('leb-da')) kam.add(e); const k = e.matches('.mrow,.rek') ? e.firstElementChild : e, z = L.get(e) || {n:0, max:0}; z.n = +getComputedStyle(k).opacity < .2 ? z.n + 1 : 0; z.max = Math.max(z.max, z.n); L.set(e, z); });
      if(an) requestAnimationFrame(bild); }; requestAnimationFrame(bild);
    window.__filmEnde = () => { an = false; return {karten:L.size, kamen:kam.size, leer:Math.max(0, ...[...L.values()].map(z => z.max))}; }; }, [wo, unten]);
  const gefilmt = async (wo, unten, tempo, mal, pause) => { await film(wo, unten); for(let i = 0; i < mal; i++){ await wisch(tempo); await warte(pause); } return page.evaluate(() => __filmEnde()); };
  await K(`awView = 'awards'; 0`); await reiter('awards'); await warte(1700);
  const langsam = await gefilmt('#main', 100, 420, 3, 250);
  ok(langsam.kamen > 0 && langsam.leer <= 2, 'langsam gescrollt, kommen die Karten sichtbar herein, und keine ist leer zu sehen', JSON.stringify(langsam));
  await page.evaluate(() => window.scrollTo(0, 0)); await reiter('ranking'); await warte(500); await K(`awView = 'rekorde'; 0`); await reiter('awards'); await warte(1700);
  const schnell = await gefilmt('#main', 100, 4500, 4, 200);
  ok(schnell.karten > 12 && schnell.leer <= 2, 'schnell gewischt, steht jede Zeile, bevor man sie sieht', JSON.stringify(schnell));
  await K(`awView = 'awards'; showPlayerBadges(players.filter(p => ligaAktiv(p) && sichtbar(p))[0].id); 0`); await warte(1300);
  const imBlatt = await gefilmt('#sheet', 20, 4500, 4, 200);
  ok(imBlatt.karten > 12 && imBlatt.leer <= 2, 'auch in einem Blatt, das selbst scrollt', JSON.stringify(imBlatt));
  await K('closeSheet(true); 0'); await page.evaluate(() => window.scrollTo(0, 0)); await reiter('ranking'); await warte(900);
  // Ein Teil im anderen: nur das äußere bewegt sich.
  const doppelt = [];
  for(const z of ['week', 'season']) doppelt.push(await K(`(() => { period = '${z}'; ligaSicht = 'spieler'; _wechselZiel = tab; render(); return document.querySelectorAll(':is(.bau,.staffel-k) :is(.leb-w,.leb-z), :is(.bau,.staffel-k):is(.leb-w,.leb-z)').length; })()`));
  doppelt.push(await K(`(() => { openNewsFeed(); return document.querySelectorAll('#sheet :is(.bau,.staffel-k) :is(.leb-w,.leb-z)').length; })()`));
  await warte(500); await K('closeSheet(true); 0'); await warte(400);
  ok(doppelt.every(n => n === 0), 'was in einem Teil liegt, das hereinkommt, bewegt sich nicht noch einmal', doppelt.join(' '));
  // Rückt eine wartende Karte ohne Scrollen ins Bild, kommt sie trotzdem.
  await reiter('awards'); await warte(1700);
  const gerueckt = await page.evaluate(async () => { const w = () => [...document.querySelectorAll('#main :is(.leb-w,.leb-z):not(.leb-da)')], vorher = w().length;
    const da = () => w().filter(e => { const r = e.getBoundingClientRect(); return r.height && r.top < innerHeight - 90; }).length;
    const oben = [...document.querySelectorAll('#main :is(.podest, .aw-trophy):not(.leb-w)')];
    oben.forEach(e => { e.style.display = 'none'; }); const nachgerueckt = da(); await new Promise(r => setTimeout(r, 700));
    const imBild = da(); oben.forEach(e => { e.style.display = ''; }); return {vorher, nachgerueckt, imBild}; });
  ok(gerueckt.nachgerueckt > 0 && !gerueckt.imBild, 'klappt darüber etwas zu, bleibt nachrückend keine Karte leer', JSON.stringify(gerueckt));
  // Mitten im Aufbau tippen: er klingt aus, statt in einem Bild zu springen.
  await reiter('ranking'); await warte(1500);
  const tipp = await page.evaluate(() => new Promise(fertig => { document.querySelector('[data-nav="awards"]').click(); const t0 = performance.now(); let vor = new Map(), schritt = 0, tipp = 0;
    const bild = t => { const nun = new Map(); document.querySelectorAll('#main .bau').forEach(e => nun.set(e, +getComputedStyle(e).opacity)); if(tipp) nun.forEach((o, e) => { if(vor.has(e)) schritt = Math.max(schritt, o - vor.get(e)); }); vor = nun;
      if(!tipp && t - t0 > 90){ tipp = t; document.getElementById('main').dispatchEvent(new PointerEvent('pointerdown', {bubbles:true})); }
      if(!tipp || t - tipp < 420 || (t - tipp < 700 && document.querySelector('#main .bau'))) return requestAnimationFrame(bild);
      fertig({schritt:+schritt.toFixed(2), rest:document.querySelectorAll('#main .bau').length, blass:[...document.querySelectorAll('#main .aw-trophy, #main .pod-karte')].filter(e => { const r = e.getBoundingClientRect(); return r.top < innerHeight - 100 && +getComputedStyle(e).opacity < .99; }).length}); }; requestAnimationFrame(bild); }));
  ok(tipp.schritt > 0 && tipp.schritt < .8 && !tipp.rest && !tipp.blass, 'eine Berührung lässt den Aufbau kurz ausklingen, und bald darauf steht alles', JSON.stringify(tipp));
  // Der Rückblick stellt der Reihe nach vor. Der feste Fuß steht vom ersten Bild
  // an am Rand, kommt aber zuletzt: er schob einmal alles hinter seine Zeit.
  const vorher = page.viewportSize(); await page.setViewportSize({width:360, height:780});
  await K(`showSeasonRecap(seasons.find(s => s.id === '2026-07')); 0`);
  const folge = await page.evaluate(() => new Promise(fertig => { const t0 = performance.now(), sh = document.getElementById('sheet'), da = {};
    const teile = {team:sh.querySelector('.rcp-team'), rest:sh.querySelector(':scope > .rcp-kap')};
    const bild = () => { const t = performance.now() - t0; for(const k in teile) if(da[k] == null && teile[k] && +getComputedStyle(teile[k]).opacity > .05) da[k] = Math.round(t);
      if(t < 3200 && (da.team == null || da.rest == null)) return requestAnimationFrame(bild); fertig(da); }; requestAnimationFrame(bild); }));
  ok(folge.team > 0 && folge.rest > folge.team && folge.rest - folge.team < 800, 'im Saison-Rückblick kommt der Rest gleich nach dem Team der Saison', JSON.stringify(folge));
  await K('closeSheet(true); 0'); await page.setViewportSize(vorher); await warte(400);

  console.log('\n═══ UNTER DEM FINGER ═══');
  await reiter('ranking'); await warte(1200);
  const druck = await page.evaluate(async () => { const r = document.querySelector('#main .rrow.top1'), b = r.getBoundingClientRect(), hoch = r.offsetHeight;
    const ev = t => r.dispatchEvent(new PointerEvent(t, {bubbles:true, clientX:b.left + 40, clientY:b.top + 20}));
    ev('pointerdown'); const da = r.querySelectorAll('.leb-druck').length, gleich = r.offsetHeight === hoch; ev('pointercancel'); const fort = r.querySelectorAll('.leb-druck').length;
    ev('pointerdown'); await new Promise(z => setTimeout(z, 800)); return {da, gleich, fort, danach:r.querySelectorAll('.leb-druck').length}; });
  ok(druck.da === 1 && druck.gleich && !druck.fort && !druck.danach, 'Licht geht vom Finger aus, verlischt beim Scrollen sofort und sonst von selbst', JSON.stringify(druck));

  console.log('\n═══ DER FUSS EINES BLATTS ═══');
  await K(`showPlayer(players.filter(p => ligaAktiv(p) && sichtbar(p))[0].id); 0`); await warte(700);
  const fuss = await K(`(() => { showMatchDetail(matches[matches.length - 1].id); const f = document.querySelector('#sheet > .blatt-fuss:last-of-type, #sheet .sheet-fuss');
    if(!f) return null; const v = getComputedStyle(f, '::before'); return {verlauf:/gradient/.test(v.backgroundImage), z:v.zIndex, oben:v.top, tipp:v.pointerEvents}; })()`);
  ok(fuss && fuss.verlauf && fuss.z === '-1' && fuss.oben === '0px' && fuss.tipp === 'none', 'hinter den Knöpfen läuft der Text aus, ohne die letzte Zeile darüber abzudunkeln', JSON.stringify(fuss));
  await K('closeSheet(true); 0');

  console.log('\n═══ BEWEGUNGSRUHE ═══');
  const zwei = await createHarness({kontext:{viewport:{width:390, height:844}, reducedMotion:'reduce'}});
  await zwei.K(`renderNav(); _lebenBereit(); tab = 'awards'; awView = 'awards'; render(); 0`);
  await zwei.page.evaluate(() => { document.querySelector('[data-nav="ranking"]').click(); });
  await zwei.page.waitForSelector('#main .rrow.top1');
  const sofort = await zwei.page.evaluate(() => document.querySelector('#main .rrow.top1 .rval .big').textContent.trim());
  await zwei.page.waitForTimeout(1500);
  const ruhe = await zwei.page.evaluate(() => ({teile:document.querySelectorAll('[class*="leb-"]').length, laeuft:document.getAnimations().filter(a => /^leb/.test(a.animationName || '')).length,
    zahl:document.querySelector('#main .rrow.top1 .rval .big').textContent.trim()}));
  ok(!ruhe.teile && !ruhe.laeuft && ruhe.zahl === sofort, 'nichts davon, und jede Zahl steht sofort', JSON.stringify(ruhe));
  ok(!errors.length && !zwei.errors.length, 'kein Fehler', (errors[0] || zwei.errors[0] || ''));
  await zwei.browser.close(); await browser.close();
  console.log('\n' + (fails ? '✗ ' + fails + ' von ' + checks + ' CHECKS FEHLGESCHLAGEN' : '✓ ALLE ' + checks + ' CHECKS BESTANDEN'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + (e.stack || e)); process.exit(1); });
