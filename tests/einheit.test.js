// Sieht jede Ansicht gleich aus? [§C27] — jeder Reiter und jedes Blatt im
// Browser, an derselben Liste von Regeln gemessen.
//
// Die anderen Suiten prüfen einzelne Bauteile an ihrer Stelle. Was dabei
// durchrutschte, war immer das Nebeneinander: runde Gesichter hier und
// eckige dort, zwei Gesichter eines Duos aufeinander, neun Arten
// Abschnittskopf, Knöpfe in zwei Formen, ein „?“ von 26 Pixeln. Diese Suite
// kennt keine einzelne Ansicht: eine neue wird mit denselben Regeln gemessen,
// sobald sie unten in der Liste steht.
const fs = require('fs');
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness} = require('../tools/performance.cjs');
let checks = 0, fails = 0;
const ok = (c, msg, mehr) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg + (mehr ? ': ' + mehr : '')); };

const reiter = (tab, x = '') => `closeSheet(true); tab='${tab}'; ${x}; render(); 0`;
const ANSICHTEN = [
  ['Liga Saison', reiter('ranking', "period='season'; ligaSicht='spieler'; rankMetric='elo'")],
  ['Liga Duos', reiter('ranking', "ligaSicht='duos'")],
  ['Liga Woche', reiter('ranking', "ligaSicht='spieler'; period='week'")],
  ['Liga Gesamt', reiter('ranking', "period='all'")],
  ['Positionen', reiter('positions', "period='season'; rankMetric='elo'; einblickOffen='rollen'")],
  ['Awards', reiter('awards', "awView='awards'")],
  ['Rekorde', reiter('awards', "awView='rekorde'")],
  ['Chronik', reiter('awards', "awView='chronik'")],
  ['Teams', reiter('teams', "einblickOffen='netz'")],
  ['Verlauf', reiter('history')],
  ['Eingabe', reiter('match')],
  ['Einstellungen', reiter('settings')],
];
const BLAETTER = [
  ['Profil', 'showPlayer(A)'], ['Laufbahn', 'showLaufbahn(A)'], ['Prestige', 'showPrestigeRegeln(A)'],
  ['Auszeichnungen', 'showPlayerBadges(A)'], ['Bilanzen', 'showPlayerH2HList(A)'], ['Saisons', 'showPlayerSeasons(A)'],
  ['Direkter Vergleich', 'showH2H(A,B)'], ['Duo', 'showTeam(A,B)'], ['Partie', 'showMatchDetail(M)'],
  ['Partie bearbeiten', 'showEditMatch(M)'], ['Rang-System', 'showRangSystem()'], ['Bestes Team', "openTopList('periodTeam')"],
  ['Erzfeinde', "showAward('rivalry')"], ['Überraschung', "showAward('upset')"], ['Siegesserie', "showAward('streaks')"],
  ['Saison-Rückblick', 'showSeasonRecap(availableSeasons()[1])'], ['Wochen-Rückblick', 'showPotwRecap({woche:W})'], ['Tages-Rückblick', 'showPotdRecap()'],
  ['Positionsverlauf', 'showPositionHistory()'], ['Chronik der Saison', 'showSeasonTable(allSeasonTitles()[0].sid)'],
  ['Eintrag', 'showDisziplin(allSeasonTitles()[0].awarded[0].titleId, allSeasonTitles()[0].sid)'],
  ['Rekord', 'showChronicle(CHRONICLES[0].id)'], ['Einstufung', 'zeigeProfilPosInfo(A)'], ['Hilfe', "zeigeHilfe('liga')"],
  ['Abschied', 'zeigeAbschied(A)'],
  ['Sicherung ergänzen', `_pendingImport = {kind:'savepoint', savepoint:{createdAt:new Date().toISOString(), build:'x', players, matches, seasons},
    neuM:matches.slice(-3), neuP:players.slice(0, 1), neuS:[], konflikte:[], warnungen:[]}; _showImportPreview('liga.json')`],
];
// Dazu das Blatt einer Story je Art: die Karten des Feeds sind verschieden,
// ihre Blätter folgen demselben Stil.
const STORYS = `(() => { const o = {}; _cache._stories = _buildStories(); getStoriesCache().forEach(s => { const k = s.cat + '/' + ((s.dataRef || {}).type || ''); if(!o[k]) o[k] = s.id; }); return JSON.stringify(Object.entries(o)); })()`;

// Und das Blatt jedes Fun Facts, nicht nur des einen im Feed: jede Frage hat
// ihre eigene Liste, und in sieben davon lag das Gesicht als breites Oval
// hinter dem Namen, weil hier nur ein Stellvertreter geöffnet wurde.
const FAKTEN = `(() => { const o = {}, pm = pmap(), wer = id => (pm[id] || {}).name || '?', ende = Math.max(...matches.map(m => +new Date(m.created_at)));
  for(let n = 1; n <= 90; n++){ const wann = new Date(ende + 3 * 864e5 - n * 864e5); _ambientTemplatePool(wann, pm, wer).forEach(t => { if(o[t.key]) return; let r = null; try { r = t.make(_ambientRng(1), () => false); } catch(e){}
    if(r) o[t.key] = {id:'fakt_' + t.key, cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:wann, prio:20, dataRef:Object.assign({type:'ambient', sub:t.key}, r.dataRef || {})}; }); }
  _cache._stories = getStoriesCache().concat(Object.values(o)); return JSON.stringify(Object.keys(o)); })()`;

// Was an einer offenen Ansicht gemessen wird. `istBlatt` wählt die Wurzel.
const messen = istBlatt => {
  const w = istBlatt ? [...document.querySelectorAll('.bp-bg.show .bp, .nd-bg.show .nd, .sheet.show')].find(e => e.offsetHeight)
    : document.querySelector('#main');
  if(!w) return null;
  const o = {n:0, eckig:[], aufeinander:[], kopf:[], knopf:[], klein:[], schrift:[], strich:[], null0:[], versal:[], rahmen:[], unsichtbar:[], links:[], offen:[], schraeg:[], punkte:[], prozent:[], licht:[]};
  const da = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const wo = e => (e.id ? '#' + e.id : '.' + String(e.className.baseVal ?? e.className).trim().split(/\s+/).slice(0, 2).join('.')) + ' „' + e.textContent.trim().slice(0, 18) + '“';
  // Gesichter: rund, und keines auf einem anderen.
  const av = [...w.querySelectorAll('.av, .aw-li-av, .aw-winner-av')].filter(e => da(e) && !e.closest('svg') && !e.parentElement.closest('.av'));
  o.n = av.length;
  const kreis = av.map(e => { const r = e.getBoundingClientRect(), c = getComputedStyle(e).borderTopLeftRadius;
    const rad = c.endsWith('%') ? parseFloat(c) / 100 * r.width : parseFloat(c);
    if(rad < r.width / 2 - .6 || Math.abs(r.width - r.height) > 1) o.eckig.push(wo(e) + ' in ' + wo(e.parentElement).slice(0, 30) + ' ' + Math.round(r.width) + '×' + Math.round(r.height) + ' r' + c);
    return {e, x:r.left + r.width / 2, y:r.top + r.height / 2, r:r.width / 2}; });
  kreis.forEach((a, i) => { for(let j = i + 1; j < Math.min(kreis.length, i + 40); j++){ const b = kreis[j];
    if(Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r - 1) o.aufeinander.push(wo(a.e) + ' / ' + wo(b.e) + ' in ' + wo(b.e.parentElement).slice(0, 34)); } });
  // Abschnittsköpfe: eine Schrift, eine Größe, in normaler Schreibweise und
  // ohne Linie dahinter [§C46].
  w.querySelectorAll('.blatt-abschn, .pp-sec-title, .rcp-section, .nd-section, .aw-sect, .cfg-section-title, .st-sec, .mini-label:not(.legende)').forEach(e => {
    if(!da(e)) return; const c = getComputedStyle(e), l = getComputedStyle(e, '::after');
    if(!/^.?Space Grotesk/.test(c.fontFamily) || c.fontSize !== '15px' || c.fontWeight !== '700' || c.letterSpacing !== '-0.15px'
      || c.textTransform !== 'none' || (l.content !== 'none' && l.display !== 'none')) o.kopf.push(wo(e) + ' ' + [c.fontSize, c.fontWeight, c.letterSpacing, l.display].join(' ')); });
  // Knöpfe sind Pillen.
  w.querySelectorAll('.btn').forEach(e => { if(da(e) && parseFloat(getComputedStyle(e).borderTopLeftRadius) < e.offsetHeight / 2) o.knopf.push(wo(e)); });
  // Was man antippt, ist mindestens 32 Pixel hoch zu treffen, auch wenn es
  // kleiner aussieht: dann trägt `::before` die Fläche. Ein Behälter, der
  // sie abschneidet, zählt mit. Das Titelband klappt nur seine Herkunft auf
  // und soll nicht wie ein Knopf wirken; die Gesichter der Landkarten stehen
  // so dicht, dass mehr Fläche dem Nachbarn gehörte, und die Bögen des
  // Netzes tragen ihre Breite als Strich, nicht als Kasten.
  w.querySelectorAll('button, [role=button], .rek-halt-z, .rcp-feld-z, .delta-row, .aw-li-tied-row, .rrow, .mrow').forEach(e => {
    if(!da(e) || e.disabled || e.matches('.pp-banner, .rk-p, .netz-p, .netz-t') || getComputedStyle(e).pointerEvents === 'none') return;
    if(!(e.onclick || e.matches('button, [role=button], .rek-halt-z, .rcp-feld-z'))) return;
    const r = e.getBoundingClientRect(), v = getComputedStyle(e, '::before');
    let oben = r.top, unten = r.bottom;
    if(v.content !== 'none' && v.position === 'absolute'){ oben += Math.min(0, parseFloat(v.top) || 0); unten -= Math.min(0, parseFloat(v.bottom) || 0); }
    for(let p = e.parentElement; p && p !== w; p = p.parentElement){ const c = getComputedStyle(p);
      if(c.overflowY !== 'visible'){ const q = p.getBoundingClientRect(); if(q.height){ oben = Math.max(oben, q.top); unten = Math.min(unten, q.bottom); } } }
    if(unten - oben < 31.5) o.klein.push(wo(e) + ' ' + Math.round(r.width) + '×' + Math.round(unten - oben)); });
  // Keine Schrift unter 8 Pixeln, kein Bindestrich als Minus, und Null ist
  // „±0“ [`mitVorz`], nicht „+0“.
  const lauf = document.createTreeWalker(w, NodeFilter.SHOW_TEXT);
  for(let t; (t = lauf.nextNode());){ const s = t.textContent.trim(); if(!s) continue;
    const p = t.parentElement; if(!p || p.closest('svg, style, script') || !(da(p) || p.tagName === 'OPTION')) continue;
    if(p.tagName !== 'OPTION' && parseFloat(getComputedStyle(p).fontSize) < 7.95) o.schrift.push(wo(p) + ' ' + getComputedStyle(p).fontSize);
    if(p.tagName !== 'OPTION' && (getComputedStyle(p).textTransform === 'uppercase' || !/Space Grotesk|Archivo/.test(getComputedStyle(p).fontFamily.split(',')[0]))) o.versal.push(wo(p));
    if(/(^|[\s(·Ø])-\d/.test(s)) o.strich.push(s.slice(0, 40));
    if(/(^|[\s(·Ø])[+\u2212]0(,0+)?(?![\d,])/.test(s)) o.null0.push(s.slice(0, 30) + ' in ' + wo(p)); }
  // Eine Fläche hebt sich durch ihren Ton ab, nicht durch eine Linie um sie
  // [§C46]: kein Kasten ab Kartengröße trägt rundum einen sichtbaren Rahmen.
  // Das Metall der ersten drei, ein gestrichelter Platz, der noch leer ist,
  // und die Karten des Feeds, deren Kante ihre Farbe trägt, sind keiner.
  w.querySelectorAll('div, section, article, button').forEach(e => {
    if(!da(e) || e.offsetWidth < 140 || e.offsetHeight < 34 || e.closest('.nf-card, svg, .nd-bg')) return;
    const c = getComputedStyle(e), sicht = k => parseFloat(c['border' + k + 'Width']) > 0 && c['border' + k + 'Style'] === 'solid'
      && !/^(transparent|rgba\(.*, 0\))$/.test(c['border' + k + 'Color']);
    if(['Top', 'Right', 'Bottom', 'Left'].every(sicht)) o.rahmen.push(wo(e) + ' ' + c.borderTopColor); });
  // Das Licht eines Bilds endet mit seiner Fläche, nicht davor: ein Verlauf
  // mit Abstand zum Rand steht als eckiger Kasten in der runden Fläche.
  w.querySelectorAll('.nd-buehne > *').forEach(e => { if(!da(e) || !/gradient/.test(getComputedStyle(e).backgroundImage)) return;
    const r = e.getBoundingClientRect(), q = e.parentElement.getBoundingClientRect(), eins = e.parentElement.children.length < 2;
    if(Math.abs(r.left - q.left) > 1 || Math.abs(r.right - q.right) > 1 || (eins && (Math.abs(r.top - q.top) > 1 || Math.abs(r.bottom - q.bottom) > 1)))
      o.licht.push('.' + String(e.className).split(' ').slice(0, 2).join('.') + ' ' + Math.round(r.width) + ' in ' + Math.round(q.width)); });
  // Eine Fläche hat nie den Ton dessen, worauf sie liegt [§C46]: `--bg2` ist
  // die Farbe des Blatts selbst, und darauf waren die Zahlen einer Story, die
  // Gruppen der Ewigen Tafel und der Knopf zu den Prestige-Regeln Text ohne
  // Tafel. Dazu, was eine Liste unfertig aussehen lässt: ein Strich vor dem
  // ersten Feld einer Reihe, ein Ende ohne Rundung, eine gestrichelte Kante,
  // verzerrte Schrägschrift und ein „%“, das allein in die nächste Zeile fällt.
  const px = x => parseFloat(x) || 0, durch = c => /, 0\)$/.test(c) || c === 'transparent', dicht = c => /^rgb\(/.test(c);
  const grund = e => { for(let p = e.parentElement; p; p = p.parentElement){ const c = getComputedStyle(p);
    if(c.backgroundImage !== 'none' && !p.matches('.nd, .sheet, body, html')) return null;
    if(dicht(c.backgroundColor)) return c.backgroundColor; } return null; };
  w.querySelectorAll('*').forEach(e => {
    if(e.closest('svg') || !da(e)) return;
    const c = getComputedStyle(e), r = e.getBoundingClientRect(), nachbarn = [...e.parentElement.children].filter(x => x !== e && da(x));
    // Was beim Scrollen über anderem stehen bleibt, deckt mit dem Ton des
    // Blatts ab; eine Zeile, die in einer Tafel liegt, trägt deren Ton.
    if(r.width > 90 && r.height > 18 && c.position !== 'sticky' && c.backgroundImage === 'none' && dicht(c.backgroundColor) && c.boxShadow === 'none'
      && px(c.borderTopLeftRadius) >= 8 && grund(e) === c.backgroundColor) o.unsichtbar.push(wo(e));
    if(px(c.borderLeftWidth) >= .8 && c.borderLeftStyle !== 'none' && !durch(c.borderLeftColor) && px(c.borderTopWidth) < .8 && px(c.borderRightWidth) < .8
      && !nachbarn.some(x => { const q = x.getBoundingClientRect(); return q.right <= r.left + 3 && q.bottom > r.top && q.top < r.bottom; })) o.links.push(wo(e));
    if(r.width > 140 && dicht(c.backgroundColor) && px(c.borderTopLeftRadius) >= 12 && px(c.borderBottomLeftRadius) === 0){
      let ende = e; for(let n = e.nextElementSibling; n; n = n.nextElementSibling){ if(!da(n)) continue;
        if(getComputedStyle(n).backgroundColor !== c.backgroundColor || n.getBoundingClientRect().top > ende.getBoundingClientRect().bottom + 2) break; ende = n; }
      if(px(getComputedStyle(ende).borderBottomLeftRadius) < 8 && !(ende.nextElementSibling && ende.nextElementSibling.matches('.open'))) o.offen.push(wo(ende)); }
    if(c.fontStyle === 'italic' && e.textContent.trim()) o.schraeg.push(wo(e));
    if(/dashed/.test(c.borderTopStyle) && px(c.borderTopWidth) >= .8 && r.width > 90 && !durch(c.borderTopColor)) o.punkte.push(wo(e));
    e.childNodes.forEach(n => { if(n.nodeType !== 3) return; for(const m of n.nodeValue.matchAll(/\d[ \u00a0]%/g)){
      const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + 3);
      const z = [...g.getClientRects()]; if(z.length > 1 && z[z.length - 1].top > z[0].top + 6) o.prozent.push(wo(e)); } }); });
  return o;
};

(async () => {
  const {browser, page, K, errors} = await createHarness({kontext:{viewport:{width:390, height:844}}});
  const [A, B] = JSON.parse(await K(`JSON.stringify([players[8].id, players[6].id])`));
  // Die Woche der jüngsten Partie: die letzte vor heute kann leer sein.
  const W = await K(`(() => { const d = new Date(matches[matches.length - 1].created_at); d.setHours(0,0,0,0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7); return _potwKeyOf(d); })()`);
  const M = await K(`matches.filter(m => [m.a1,m.a2,m.b1,m.b2].includes('${A}')).slice(-1)[0].id`);
  const funde = {eckig:[], aufeinander:[], kopf:[], knopf:[], klein:[], schrift:[], strich:[], null0:[], versal:[], rahmen:[], unsichtbar:[], links:[], offen:[], schraeg:[], punkte:[], prozent:[], licht:[]};
  let gesichter = 0; const leer = [];
  // Ohne Bewegung: gemessen wird, wo etwas steht, nicht, wohin es fährt.
  await page.emulateMedia({reducedMotion:'reduce'});
  const storys = JSON.parse(await K(STORYS)).map(([art, id]) => ['Story ' + art, `openNewsDetail('${id}')`]);
  const fakten = JSON.parse(await K(FAKTEN)).map(k => ['Fun Fact ' + k, `openNewsDetail('fakt_${k}')`]);
  for(const [liste, istBlatt, warte] of [[ANSICHTEN, false, 60], [BLAETTER, true, 260], [storys, true, 260], [fakten, true, 60]]) for(const [name, ruf] of liste){
    if(istBlatt) await K('closeNewsDetail(); closeSheet(true); 0');
    await K(`(() => { const A='${A}', B='${B}', M='${M}', W='${W}'; ${ruf}; return 0; })()`);
    await page.waitForTimeout(warte);
    await page.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch(e) {} }));
    const o = await page.evaluate(messen, istBlatt);
    if(!o){ leer.push(name); continue; }
    gesichter += o.n;
    Object.keys(funde).forEach(k => [...new Set(o[k])].forEach(x => funde[k].push(name + ': ' + x)));
  }
  // Der gefüllte Knopf neben „Schließen“ führt in den Teil der App, den der
  // Titel beim Namen nennt: „holt die meisten Auszeichnungen“ führte zu den
  // Awards, und die sind etwas anderes.
  const NENNT = [[/Auszeichnung/, /Auszeichnungen/], [/Chronik/, /Chronik/], [/Ewigen? Tafel/, /Ewigen Tafel/], [/Rangliste der Duos|bei den Duos/, /Duos/],
    [/der Laufbahn/, /Ewigen Tafel|Laufbahn/], [/Drive-Seite/, /Drive/], [/Revés-Seite/, /Revés/], [/^Die Liga hat|^In der Liga ist/, /Verlauf/]];
  const wege = JSON.parse(await K(`JSON.stringify((getStoriesCache() || []).filter(s => /^fakt_/.test(s.id)).map(s => [s.title, blattFussHtml(_newsWeiterKnoepfe(s).concat({label:'Schließen', zu:true})).split('</button>')[0].replace(/<[^>]+>/g, '').trim()]))`));
  const falscherWeg = wege.filter(([t, k]) => { const n = NENNT.find(x => x[0].test(t)); return n && !n[1].test(k); }).map(x => x.join(' → '));
  const benannt = wege.filter(([t]) => NENNT.some(x => x[0].test(t))).length;
  const [auszId, auszWer] = JSON.parse(await K(`(() => { const s = getStoriesCache().find(x => x.id === 'fakt_auszeichnung_monat'); return JSON.stringify(s ? [s.id, pmap()[s.dataRef.ambientPid].name] : ['', '?']); })()`));
  if(auszId) await K(`closeNewsDetail(); closeSheet(true); openNewsDetail('${auszId}'); 0`);
  await page.waitForTimeout(260);
  const auszBlatt = auszId ? await page.evaluate(async () => { const b = [...document.querySelectorAll('.nd-bg.show .blatt-fuss .btn')].find(x => /Auszeichnungen/.test(x.textContent)); if(!b) return 'kein Knopf';
    b.click(); await new Promise(r => setTimeout(r, 400)); return ((document.querySelector('#sheet.show .blatt-kopf') || {}).textContent || 'kein Blatt').replace(/\s+/g, ' ').trim(); }) : 'keine Karte';
  await K('closeNewsDetail(); closeSheet(true); 0');
  await page.waitForTimeout(400);
  const zeig = l => l.length ? l.length + ' — ' + l.slice(0, 6).join(' | ') : '';
  console.log('\n═══ JEDER REITER UND JEDES BLATT ═══');
  ok(!leer.length && gesichter > 150 && storys.length > 8 && fakten.length > 20, (ANSICHTEN.length + BLAETTER.length + storys.length + fakten.length) + ' Ansichten gemessen, davon ' + fakten.length + ' Fun Facts, ' + gesichter + ' Gesichter', leer.join(', '));
  ok(!funde.eckig.length, 'jedes Gesicht ist rund', zeig(funde.eckig));
  // Wo ein Behälter keine Größe nennt, bleibt es ein Kreis.
  const ohne = await K(`(() => { const d = document.createElement('div'); d.style.cssText = 'display:grid;width:300px'; d.innerHTML = avHtml(players[0], '', {}); document.body.append(d);
    const r = d.firstElementChild.getBoundingClientRect(); d.remove(); return [r.width, r.height].join('×'); })()`);
  ok(ohne === '24×24', 'ein Gesicht ohne Größenangabe dehnt sich nicht auf die Zeile', ohne);
  ok(!funde.aufeinander.length, 'kein Gesicht liegt auf einem anderen', zeig(funde.aufeinander));
  ok(!funde.kopf.length, 'jeder Abschnittskopf hat dieselbe Schrift, ohne Linie dahinter', zeig(funde.kopf));
  ok(!funde.versal.length, 'keine Aufschrift in Versalien und keine in einer dritten Schrift', zeig(funde.versal));
  ok(!funde.rahmen.length, 'keine Karte trägt rundum einen Rahmen', zeig(funde.rahmen));
  ok(!funde.licht.length, 'das Licht eines Bilds reicht bis an den Rand seiner Fläche', zeig(funde.licht));
  ok(!funde.unsichtbar.length, 'keine Fläche hat den Ton dessen, worauf sie liegt', zeig(funde.unsichtbar));
  ok(!funde.links.length, 'vor dem ersten Feld einer Reihe steht kein Trennstrich', zeig(funde.links));
  ok(!funde.offen.length, 'jede Tafel endet mit einer Rundung', zeig(funde.offen));
  ok(!funde.schraeg.length && !funde.punkte.length, 'keine verzerrte Schrägschrift, kein gestrichelter Kasten', zeig([...funde.schraeg, ...funde.punkte]));
  ok(!funde.prozent.length, 'ein „%“ bleibt in der Zeile seiner Zahl', zeig(funde.prozent));
  ok(!funde.knopf.length, 'jeder Knopf ist eine Pille', zeig(funde.knopf));
  ok(!funde.klein.length, 'was man antippt, ist mindestens 32 Pixel hoch zu treffen', zeig(funde.klein));
  ok(!funde.schrift.length, 'keine Schrift unter 8 Pixeln', zeig(funde.schrift));
  ok(!funde.strich.length, 'vor einer negativen Zahl steht ein Minus und kein Bindestrich', zeig(funde.strich));
  ok(!funde.null0.length, 'Gleichstand steht als ±0 und nie als „+0“', zeig(funde.null0));

  console.log('\n═══ DER VERLAUF ═══');
  await K(reiter('history'));
  const v = await page.evaluate(() => { const o = {karten:0, doppelt:[], knopf:document.querySelectorAll('[data-delmatch]').length, zeichen:0};
    document.querySelectorAll('#main .mrow').forEach(k => { o.karten++;
      const namen = [...k.querySelectorAll('.mteam-n')].map(e => e.firstChild.textContent.trim()), t = k.innerText;
      if(namen.length !== 4 || namen.some(n => t.split(new RegExp('(?:^|[^\\p{L}])' + n + '(?=$|[^\\p{L}])', 'u')).length !== 2)) o.doppelt.push(t.replace(/\s+/g, ' ').slice(0, 60)); });
    return o; });
  ok(v.karten === 20 && !v.doppelt.length, 'jede Karte im Verlauf nennt jeden der vier genau einmal', v.karten + ' Karten ' + zeig(v.doppelt));
  ok(v.knopf === 0, 'die Karte selbst öffnet das Blatt, ohne zweiten Knopf für dasselbe');
  await page.evaluate(() => document.querySelector('#main .mrow').click());
  await page.waitForTimeout(80);
  ok(await K(`!!document.querySelector('#sheet.show, .sheet.show')`), 'ein Tippen auf die Karte öffnet die Partie');

  ok(!falscherWeg.length && benannt > 4, 'der Knopf eines Fun Facts führt zu dem, was sein Titel beim Namen nennt', zeig(falscherWeg) || benannt + ' Titel');
  ok(/^Auszeichnungen/.test(auszBlatt) && auszBlatt.includes(auszWer), '„holt die meisten Auszeichnungen“ öffnet die Auszeichnungen dieses Spielers', auszBlatt);

  const nullen = JSON.parse(await K(`JSON.stringify([mitVorz(8), mitVorz(-8), mitVorz(0), mitVorz(-0.04, 1), mitVorz(-1.25, 2), mitVorz(0, 2),
    vorzTon(3), vorzTon(-3), vorzTon(0), AW_WERT.plusMinus.z({v:.02})])`).catch(() => '[]'));
  ok(nullen.join('|') === '+8|−8|±0|±0,0|−1,25|±0,00|pos|neg||Ø ±0,0', 'eine Zahl mit Richtung entsteht an einer Stelle, gerundet Null ist ±0', nullen.join(' '));

  console.log('\n═══ HIN UND ZURÜCK ═══');
  // Der Verlauf des Browsers und Escape gehen denselben Schritt.
  const warte = ms => page.waitForTimeout(ms), offen = () => K(`_fensterOffen()`);
  const zurueck = async () => { await page.evaluate(() => history.back()); await warte(350); };
  await K(reiter('teams', "teamSort='elo'")); await warte(60);
  const y0 = await page.evaluate(() => { window.scrollTo(0, 420); return window.scrollY; });
  await page.evaluate(() => document.getElementById('fab').click()); await warte(200);
  const hin = await K('tab'); await zurueck();
  const her = await K(`JSON.stringify([tab, teamSort, Math.round(window.scrollY)])`);
  ok(hin === 'match' && her === JSON.stringify(['teams', 'elo', Math.round(y0)]) && y0 > 100,
    'aus der Eingabe führt „zurück“ dorthin, woher man kam, an dieselbe Stelle', hin + ' ' + her + ' ' + y0);
  await K(`showMatchDetail('${M}'); 0`); await warte(300); await zurueck();
  const y1 = await page.evaluate(() => window.scrollY);
  ok(Math.abs(y1 - y0) < 2 && !(await offen()), 'schließt „zurück“ ein Blatt, bleibt die Liste dahinter an ihrer Stelle', y0 + ' → ' + y1);
  await K(`showPlayer('${A}'); sheetNav(() => showPlayer('${B}')); 0`); await warte(400);
  const wer = () => page.evaluate(() => (document.querySelector('#sheet.show .pp-name') || {}).textContent || '');
  const zwei = await wer(); await page.keyboard.press('Escape'); await warte(400);
  const eins = await wer(); await page.keyboard.press('Escape'); await warte(400);
  ok(zwei && eins && zwei !== eins && !(await offen()) && await K('tab') === 'teams',
    'Escape schließt ein Blatt Ebene für Ebene und wechselt den Reiter nicht', zwei.trim() + ' › ' + eins.trim());
  await K(`_passwortStimmt = async pw => pw === 'richtig'; 0`);
  await K(reiter('settings')); await warte(60);
  await page.evaluate(() => { document.getElementById('feintuningBtn').click(); }); await warte(250);
  const dlg = await page.evaluate(() => { const d = document.querySelector('.dlg-bg.show'), i = d && d.querySelector('input');
    return d ? {feld:i && i.type, fokus:document.activeElement === i, knoepfe:d.querySelectorAll('.btn').length} : null; });
  if(dlg) await page.keyboard.type('falsch');
  await page.keyboard.press('Enter'); await warte(200);
  const falsch = await page.evaluate(() => (document.querySelector('.dlg-fehler') || {}).textContent || '');
  await zurueck();
  ok(dlg && dlg.feld === 'password' && dlg.fokus && dlg.knoepfe === 2 && falsch === 'Falsches Passwort' && !(await offen())
    && await K(`tab === 'settings' && !settingsUnlocked`), 'die Passwortfrage ist eine Frage der App, und „zurück“ schließt nur sie', JSON.stringify([dlg, falsch]));

  console.log('\n═══ DER SEITENZOOM ═══');
  // Safari meldet die Höhe der Statusleiste in Punkten des Bildschirms, auch
  // wenn die Seite kleiner gestellt ist: bei 75 % lagen Logo, News und Zahnrad
  // zu einem Drittel unter der Uhr. Nachgestellt mit einem Gerät von 393 × 852
  // Punkten, 59 oben und 34 unten, an der ausgelieferten Datei.
  const zoom = [];
  for(const z of [1, .75, .5]){
    const c = await browser.newContext({viewport:{width:Math.round(393 / z), height:Math.round(852 / z)}, screen:{width:393, height:852}, serviceWorkers:'block'}), p = await c.newPage();
    await (await c.newCDPSession(p)).send('Emulation.setSafeAreaInsetsOverride', {insets:{top:59, bottom:34}});
    await p.route(/^https?:/, r => r.abort()); await p.goto('file://' + require('path').resolve(require('./ziel.js'))); await p.waitForSelector('.appbar-row');
    const [oben, unten] = await p.evaluate(() => [document.querySelector('.appbar-row').getBoundingClientRect().top, innerHeight - document.querySelector('.botnav').getBoundingClientRect().bottom]);
    zoom.push([z * 100 + ' %', Math.round(oben * z), Math.round(unten * z)]); await c.close();
  }
  ok(zoom.every(x => x[1] >= 63 && x[2] >= 34), 'Kopfzeile und Leiste unten halten bei jedem Seitenzoom Abstand zur Uhr und zum Rand des Geräts [§C46]', JSON.stringify(zoom));

  console.log('\n═══ DIE ECKEN ═══');
  // Eine Rundung ab 7 Pixeln kommt aus der Leiter in `00-tokens.css`, auch die des
  // Blatts. Ausgenommen ist das gezeichnete iPhone im Fenster „App
  // installieren“ (`.fi-…`): es trägt die Ecken von iOS, sonst erkennt niemand
  // darin Safari [§C47].
  const css = fs.readFileSync(require('./ziel.js'), 'utf8').replace(/\.fi-[^{}]*\{[^{}]*\}/g, '');
  const frei = [...css.matchAll(/border[a-z-]*radius:([^;}"'`]*)/g)].map(m => m[1]).filter(x =>
    [...x.matchAll(/(\d+(?:\.\d+)?)px/g)].some(z => +z[1] >= 7 && +z[1] !== 999) );
  ok(!frei.length, 'jede Rundung ab 7 Pixeln kommt aus der Leiter', zeig(frei));
  ok(errors.length === 0, 'kein Fehler beim Öffnen', errors[0]);

  await browser.close();
  console.log('\n' + (fails ? '✗ ' + fails + ' von ' + checks + ' CHECKS FEHLGESCHLAGEN' : '✓ ALLE ' + checks + ' CHECKS BESTANDEN'));
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('ABBRUCH ' + (e.stack || e)); process.exit(1); });
