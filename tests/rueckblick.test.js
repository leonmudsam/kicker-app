// AUFBAU DER BLÄTTER UND KARTEN: Rückblicke in Kapiteln [§C31], der
// Positionsverlauf über die Spieltage, Karten im Feed mit ihrer Bühne und
// jeder Fuß mit einer Aufschrift [§C33], das Duo-Blatt, der direkte Vergleich,
// Karriereende und Rückkehr [§C40]. Gemessen wird am gezeichneten Blatt und
// gegen die rohen Partien, in beiden Apps mit derselben Datei.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness} = require('../tools/performance.cjs');
const PADEL = !!require('./fixture.js').ladeLiga;
let checks = 0, fails = 0;
const ok = (c, msg, mehr) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg + (mehr ? ': ' + String(mehr).slice(0, 700) : '')); };
(async () => {
  const {browser, page, K, errors} = await createHarness({kontext:{viewport:{width:360, height:844}, hasTouch:true}});
  try {
    // Eine Fassung ohne die geprüfte Stelle soll die Zusicherung fallen
    // lassen und nicht die Suite abbrechen.
    const J = async s => { try { return JSON.parse(await K(`JSON.stringify(${s})`)); } catch(e){ return {fehler:String(e && e.message || e).split('\n')[0].slice(0, 220)}; } };
    // Zwei Bilder später: was gerade hereinkommt, meldet sich erst dann [§C43].
    const still = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))).then(() => document.getAnimations().forEach(a => { try { if(a.effect.getComputedTiming().iterations !== Infinity) a.finish(); } catch(e){} })));
    const zu = () => K('closeSheet(true); try { closeNewsDetail(); } catch(e){} 0');
    await page.setViewportSize({width:360, height:844});

    // ── Positionsverlauf: ein Schritt je Spieltag ──────────────────────
    // Die abgeschlossene Saison mit den meisten Spieltagen; Woche und Tag mit
    // den meisten Partien: in Padel ist die letzte Woche oft leer.
    const wann = await J(`(() => { const meist = (f, l) => { const n = {}; l.forEach(m => { const k = f(m); n[k] = (n[k] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a] || (a < b ? 1 : -1))[0]; };
      const d = m => new Date(m.created_at), tag = m => tagKey(+d(m)), sai = m => seasonOf(d(m)).id;
      const zu = matches.filter(m => sai(m) !== currentSeason().id), je = [...new Map(zu.map(m => [tag(m), m])).values()];
      return {vs:meist(sai, je), woche:meist(m => { const x = d(m); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return tagKey(+x); }, matches), tag:meist(tag, matches)}; })()`);
    const vs = wann.vs;
    await K(`showPositionHistory('${vs}');0`); await still();
    const posv = await J(`(() => {
      const d = getSeasonPositionHistory('${vs}'), sh = document.getElementById('sheet'), f = [];
      // Die Rechnung noch einmal aus den rohen Partien.
      const ms = matches.filter(m => seasonOf(new Date(m.created_at)).id === '${vs}').sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
      const tage = [...new Set(ms.map(m => new Date(m.created_at).getDate()))].sort((a, b) => a - b);
      const je = {}; ms.forEach(m => [['a1', 'A'], ['a2', 'A'], ['b1', 'B'], ['b2', 'B']].forEach(([k, s]) => {
        const t = new Date(m.created_at).getDate(); ((je[m[k]] = je[m[k]] || {})[t] = je[m[k]][t] || []).push(m.winner === s ? 'w' : 'l'); }));
      const spalten = sh.querySelectorAll('.posv-grid > *').length;
      if(spalten !== tage.length) f.push('Spalten ' + spalten + ' statt ' + tage.length);
      const farbe = {}; sh.querySelectorAll('.posv-line[data-pid]').forEach(p => { farbe[p.dataset.pid] = p.getAttribute('stroke'); });
      const werte = Object.values(farbe);
      if(new Set(werte).size !== werte.length) f.push('zwei Linien in einer Farbe');
      const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
      const ton = h => { const [r, g, b] = rgb(h), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn || 1;
        return (mx === r ? (g - b) / d + 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360; };
      Object.entries(farbe).forEach(([id, c]) => { const x = Math.abs(ton(c) - ton(avColor(id))); if(Math.min(x, 360 - x) > 12) f.push('Farbe ' + pname(id)); });
      d.activeIds.forEach(id => { const n = sh.querySelectorAll('.posv-dot[data-pid="' + id + '"]').length, soll = Object.keys(je[id] || {}).length;
        if(n !== soll) f.push('Punkte ' + pname(id) + ' ' + n + ' statt ' + soll); });
      // Der größte Sprung und der tiefste Fall zwischen zwei Spieltagen.
      let auf = 0, ab = 0; d.activeIds.forEach(id => { const p = tage.map(t => d.positionsByDay[id][t - 1]); p.forEach((x, i) => { if(i && x != null && p[i - 1] != null){ auf = Math.max(auf, p[i - 1] - x); ab = Math.max(ab, x - p[i - 1]); } }); });
      const zug = [...sh.querySelectorAll('.posv-zug-w')].map(z => { const n = z.textContent.match(/\\d+/g).map(Number); return n[0] - n[1]; });
      if(zug.filter(x => x > 0)[0] !== (auf || undefined) || -(zug.filter(x => x < 0)[0] || 0) !== ab) f.push('Sprung und Fall ' + zug + ' statt ' + auf + ' und -' + ab);
      // Das Detail: jede Partie des Tages ist ein Punkt in ihrer Folge.
      const wahl = d.activeIds.slice().sort((a, b) => Object.keys(je[b] || {}).length - Object.keys(je[a] || {}).length)[0];
      sh.querySelector('.posv-row[data-pid="' + wahl + '"]').click();
      const felder = [...sh.querySelectorAll('.posv-tag')].map(e => [...e.querySelectorAll('em i')].map(i => i.className).join(''));
      const soll = tage.map(t => ((je[wahl] || {})[t] || []).join(''));
      if(felder.join() !== soll.join()) f.push('Partien im Detail ' + felder + ' statt ' + soll);
      const rund = [...sh.querySelectorAll('.posv-svg .posv-end-av')].map(e => e.getBoundingClientRect()).filter(r => Math.abs(r.width - r.height) > 1.5).length;
      if(rund) f.push(rund + ' verzerrte Gesichter');
      return {f, tage:tage.length, leute:d.activeIds.length};
    })()`);
    ok(posv.f && !posv.f.length && posv.tage >= 3 && posv.leute > 4,
      'Der Positionsverlauf hat eine Spalte je Spieltag, je gespieltem Tag einen Punkt, Linien in der Farbe der Gesichter und Sprung, Fall und Bilanz wie aus den Partien gerechnet', JSON.stringify(posv));
    await zu();

    // ── Karriereende und Rückkehr: zwei Bühnen, ein Weg ────────────────
    // Eine zweite Liga auf Zeit: einer hörte auf, einer kam nach mindestens
    // einer vollen Saison zurück.
    const paar = await J(`(() => {
      const n = {}; matches.forEach(m => [m.a1, m.a2, m.b1, m.b2].forEach(i => { n[i] = (n[i] || 0) + 1; }));
      const ids = Object.keys(n).sort((a, b) => n[b] - n[a]), ende = Math.max(...matches.map(m => +new Date(m.created_at))), T = 864e5;
      const weg = ids[1], von = ende - 68 * T;
      const zur = ids.slice(2).sort((a, b) => matches.filter(m => [m.a1, m.a2, m.b1, m.b2].includes(b) && +new Date(m.created_at) < von).length - matches.filter(m => [m.a1, m.a2, m.b1, m.b2].includes(a) && +new Date(m.created_at) < von).length)[0];
      globalThis.__alt = {matches, p:players.map(p => ({id:p.id, a:p.retired_at, s:p.retired_stand}))};
      matches = matches.filter(m => ![m.a1, m.a2, m.b1, m.b2].includes(zur) || +new Date(m.created_at) < von);
      invalidateCache();
      pmap()[zur].retired_stand = JSON.stringify({v:RUHE_STAND_FASSUNG, pausen:[{von:von + T, bis:ende - 36e5, wirkung:karriereWirkung(zur, false)}]});
      pmap()[weg].retired_at = new Date(ende - 18e5).toISOString();
      invalidateCache(); _cache._stories = _buildStories();
      const s = t => _cache._stories.find(x => (x.dataRef || {}).type === t) || {};
      // Die Säulen noch einmal aus den rohen Partien: welche Saisons zwischen
      // der ersten Partie und dem Tag der Story ohne eine blieben.
      const eig = (id, bis) => matches.filter(m => [m.a1, m.a2, m.b1, m.b2].includes(id) && +new Date(m.created_at) < bis);
      const leer = (id, bis) => { const l = eig(id, bis).map(m => new Date(m.created_at)).sort((a, b) => a - b), je = new Set(l.map(x => seasonOf(x).id)); let n = 0;
        for(let i = 1; i < 60; i++){ const s = seasonOf(new Date(l[0].getFullYear(), l[0].getMonth() + i, 1, 12)).id; if(s >= seasonOf(new Date(bis)).id) break; if(!je.has(s)) n++; } return n; };
      return {weg, zur, ende:s('karriereende').id, rueck:s('karriererueckkehr').id, saisons:(karrierePausen(zur)[0] || {saisons:[]}).saisons.length,
        lZur:leer(zur, ende - 36e5), lWeg:leer(weg, ende - 18e5), nZur:eig(zur, ende - 36e5).length, nWeg:eig(weg, ende - 18e5).length};
    })()`);
    const karten = await J(`(() => { const o = {}, w = document.createElement('div'); w.className = 'nf-liste'; w.style.cssText = 'position:absolute;left:0;top:0;width:328px'; document.body.append(w);
      for(const [k, id] of [['ende', '${paar.ende}'], ['rueck', '${paar.rueck}']]){
        w.innerHTML = _newsCardHtmlM2(_cache._stories.find(s => s.id === id), false, false, '');
        const kopf = w.querySelector('.nf-abschied'), l = w.querySelector('.szk-laufbahn'), kr = w.querySelector('.nf-card').getBoundingClientRect();
        const av = kopf.querySelector('.av').getBoundingClientRect(), hr = kopf.getBoundingClientRect();
        o[k] = {tuer:!!kopf.querySelector('.ab-tuer'), strahl:!!kopf.querySelector('.nf-ab-strahl'), drin:av.top >= hr.top && av.bottom <= hr.bottom,
          titel:((l && l.querySelector('.sz-ti')) || {}).textContent || '', leer:l ? l.querySelectorAll('.lw-leer').length : -1,
          zahlen:l ? [...l.querySelectorAll('.sz-hoch + text')].reduce((s, t) => s + (+t.textContent.replace(/\\D/g, '') || 0), 0) : 0,
          band:[...w.querySelectorAll('.nf-zb-ti')].map(x => x.textContent).join(), baender:w.querySelectorAll('.nf-zb').length,
          raus:[...w.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return !e.closest('.nf-ab-strahl,.ab-tuer') && r.width && (r.right > kr.right + 1 || r.left < kr.left - 1); }).length};
      }
      w.remove(); return o; })()`);
    ok(karten.rueck && karten.rueck.tuer && !karten.rueck.strahl && karten.ende.strahl && !karten.ende.tuer && karten.rueck.drin && karten.ende.drin && !karten.rueck.raus && !karten.ende.raus,
      'Karriereende und Rückkehr haben je ihre eigene Bühne: Strahlenkranz und offene Tür', JSON.stringify(karten));
    ok(karten.rueck && paar.saisons > 0 && karten.rueck.leer === paar.lZur && karten.rueck.leer > 0 && karten.ende.leer === paar.lWeg && karten.rueck.zahlen === paar.nZur && karten.ende.zahlen === paar.nWeg
      && /^Laufbahn/.test(karten.rueck.titel) && /Pause/.test(karten.rueck.titel),
      'Darunter steht der Weg der Laufbahn: je Saison eine Säule mit ihren Partien, je verpasster ein gestricheltes Feld', JSON.stringify({paar, karten}));
    ok(karten.rueck && karten.rueck.baender === 1 && karten.rueck.band === 'Vor der Pause' && karten.ende.baender === 0,
      'Die Zahlen der Rückkehr tragen die Überschrift „Vor der Pause“, das Karriereende wiederholt die Zahlen des Satzes nicht', JSON.stringify(karten));

    const kapitel = async auf => {
      const f = []; let kap = 0, karten = 0;
      for(const breit of [320, 360, 390]){
        await page.setViewportSize({width:breit, height:844});
        await zu(); await K(auf + ';0');
        for(let i = 0; i < 90 && await page.evaluate(() => !!document.querySelector('#sheet [data-rcp-spaet]')); i++) await page.waitForTimeout(50);
        await still();
        const r = await page.evaluate(() => {
          const sh = document.getElementById('sheet'), f = [];
          const kaps = [...sh.querySelectorAll('.rcp-kap')], weg = [...sh.querySelectorAll('.rcp-weg button')];
          kaps.forEach(k => { const n = k.nextElementSibling; if(!n || n.classList.contains('rcp-kap') || n.getBoundingClientRect().height < 20) f.push('leer: ' + k.textContent); });
          if(weg.length && weg.length !== kaps.length) f.push(weg.length + ' Knöpfe, ' + kaps.length + ' Kapitel');
          const reihe = sh.querySelector('.rcp-weg'); if(reihe && innerWidth >= 360 && reihe.scrollWidth > reihe.clientWidth + 1) f.push('Knöpfe breiter als die Reihe');
          if(sh.querySelector('.rcp-karte .rcp-karte')) f.push('Karte in Karte');
          sh.querySelectorAll('.rcp-karte .rcp-z-s').forEach(z => { const s = getComputedStyle(z); if(s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth)) f.push('Kachel in Karte'); });
          if(sh.scrollWidth > sh.clientWidth + 1) f.push('breiter als das Blatt');
          // Keine zwei Karten übereinander, und zwischen ihnen Luft.
          const teile = [...sh.children].filter(e => e.matches('.rcp-karte,.rcp-kap')).map(e => e.getBoundingClientRect()).sort((a, b) => a.top - b.top);
          teile.forEach((t, i) => { if(i && t.top - teile[i - 1].bottom < 6) f.push('Luft ' + Math.round(t.top - teile[i - 1].bottom)); });
          return {f, kaps:kaps.length, weg:weg.length, karten:sh.querySelectorAll('.rcp-karte').length};
        });
        kap = r.kaps; karten = r.karten; f.push(...r.f.map(x => breit + ': ' + x));
        // Ein Knopf bringt sein Kapitel unter die Reihe und ist danach der gewählte.
        for(const i of r.weg ? [r.weg - 1, 1] : []){
          await page.evaluate(i => document.querySelectorAll('#sheet .rcp-weg button')[i].click(), i);
          let z = {};
          for(let t = 0; t < 30; t++){ await page.waitForTimeout(60);
            z = await page.evaluate(i => { const sh = document.getElementById('sheet'), w = sh.querySelector('.rcp-weg').getBoundingClientRect(), b = sh.querySelectorAll('.rcp-weg button')[i], k = sh.querySelectorAll('.rcp-kap')[i].getBoundingClientRect();
              return {frei:Math.round(k.top - w.bottom), an:b.classList.contains('on'), ende:sh.scrollTop + sh.clientHeight >= sh.scrollHeight - 2, hoch:sh.clientHeight, y:Math.round(sh.scrollTop)}; }, i);
            if(z.an && z.frei >= 0 && (z.ende || z.frei < 60)) break; }
          if(!z.an || z.frei < 0 || (!z.ende && z.frei >= 60)) f.push(breit + ': Knopf ' + i + ' ' + JSON.stringify(z));
        }
      }
      return {f, kap, karten};
    };
    for(const [n, a] of [['Saison', `showSeasonRecap({id:'${vs}'})`], ['Woche', `showPotwRecap({woche:'${wann.woche}'})`], ['Tag', `showPotdRecap({force:true, tag:'${wann.tag}'})`], ['Abschied', `zeigeAbschied('${paar.weg}')`]]){
      const r = await kapitel(a);
      ok(!r.f.length && r.karten >= (n === 'Tag' ? 2 : 3) && r.kap >= (n === 'Tag' ? 0 : 3), n + ': gegliedert in Kapitel mit Inhalt, keine Karte auf einer Karte, und ein Knopf führt zu seinem Kapitel', r.kap + ' Kapitel, ' + r.karten + ' Karten ' + r.f.slice(0, 4).join(' | '));
    }
    await page.setViewportSize({width:360, height:844});
    const abschied = await page.evaluate(() => { const b = document.querySelector('#sheet .ab-buehne'); const q = b && b.querySelector('.rcp-z');
      return {zahlen:!!q, allein:[...document.querySelectorAll('#sheet > .rcp-karte')].filter(k => k !== b && k.children.length === 1 && k.firstElementChild.matches('.rcp-z')).length, zahlNebenKopf:document.querySelectorAll('#sheet .rcp-section .num').length}; });
    ok(abschied.zahlen && !abschied.allein && !abschied.zahlNebenKopf, 'Im Abschied stehen die Zahlen der Laufbahn mit auf der Bühne, und keine Zahl neben einer Überschrift', JSON.stringify(abschied));
    const blatt = await (async () => { await zu(); await K(`openNewsDetail('${paar.rueck}');0`); await still();
      return page.evaluate(() => { const nd = document.getElementById('nd'), b = nd.querySelector('.ab-buehne'), r = nd.querySelector('.ab-rang'), t = nd.querySelector('.ab-tuer path');
        return {tuer:!!nd.querySelector('.ab-buehne .ab-tuer'), weg:!!nd.querySelector('.szk-laufbahn .lw-leer'), kopf:[...nd.querySelectorAll('.rcp-section')].map(x => x.textContent.trim()).join(),
          frei:t && r ? Math.round(r.getBoundingClientRect().top - t.getBoundingClientRect().top) : -1, raus:b ? b.scrollWidth > b.clientWidth + 1 : true}; }); })();
    ok(blatt.tuer && blatt.weg && /Vor der Pause/.test(blatt.kopf) && blatt.frei > 4 && !blatt.raus, 'Das Blatt der Rückkehr zeigt dieselbe Tür und denselben Weg, und nichts steht auf der Schwelle', JSON.stringify(blatt));
    await zu();
    await K(`(() => { matches = __alt.matches; __alt.p.forEach(x => { const p = players.find(q => q.id === x.id); p.retired_at = x.a; p.retired_stand = x.s; }); invalidateCache(); _cache._stories = _buildStories(); _cache._consolFrom = null; _cache._frischVon = null; })();0`);

    // ── Ein Tag, ein Bild: eine Fläche mit schmalen Fugen [§C33] ────────
    await K(`openNewsFeed(); _newsFeedRest(true);0`); await still();
    const feed = await page.evaluate(() => {
      const f = [], px = v => parseFloat(v) || 0;
      // Was seit dem Warten ins Bild kam, hebt sich noch herein (09e-leben.js).
      document.getAnimations().forEach(a => { if(a.effect.getComputedTiming().iterations !== Infinity) a.finish(); });
      const alle = [...document.querySelectorAll('#sheet .nf-card')]; alle.forEach(k => { k.style.contentVisibility = 'visible'; });
      let tage = 0, fugen = 0, bilder = 0;
      document.querySelectorAll('#sheet .nf-feed').forEach(t => { tage++; const ks = [...t.children].filter(k => k.matches('.nf-card'));
        ks.forEach((k, i) => { const s = getComputedStyle(k), wo = (k.dataset.sid || '').slice(0, 18), erste = !i, letzte = i === ks.length - 1;
          if(!erste){ fugen++; const l = k.getBoundingClientRect().top - ks[i - 1].getBoundingClientRect().bottom; if(l < 2 || l > 5) f.push('Fuge ' + l.toFixed(1) + ' ' + wo); }
          const o = px(s.borderTopLeftRadius), u = px(s.borderBottomLeftRadius);
          if(erste ? o < 18 : o > 9) f.push('Ecke oben ' + o + ' ' + wo); if(letzte ? u < 18 : u > 9) f.push('Ecke unten ' + u + ' ' + wo);
          if(px(s.borderTopWidth) || /(^|, )rgba?\([^)]*\) 0px 0px [1-9]\d*px [\d.]+px(,|$)/.test(s.boxShadow)) f.push('Rahmen oder Schein ' + wo);
          // Wo eine Story beginnt, sagt ihr Kopf: ein Streifen in ihrer Farbe.
          const top = k.querySelector(':scope > .nf-top'); if(!top || !/gradient/.test(getComputedStyle(top).backgroundImage)) f.push('kein Farbstreifen ' + wo); }); });
      // Die Szene ist kein dunkler Kasten in der Karte, sondern ihr Licht.
      alle.forEach(k => { const z = k.querySelector('.sz,.ff,.nf-tk,.ni-b'); if(!z) return; bilder++; const s = getComputedStyle(z);
        if(s.backgroundColor !== 'rgba(0, 0, 0, 0)' || /inset/.test(s.boxShadow)) f.push('Kasten: ' + z.className); });
      const brk = [...document.querySelectorAll('#sheet .nf-gr.brk')].map(g => Math.round(g.querySelector('.nf-h').getBoundingClientRect().top - g.querySelector('.nf-brk-m').getBoundingClientRect().bottom));
      if(brk.some(x => x < 5)) f.push('Schlagzeile klebt an der Marke ' + brk);
      return {f:[...new Set(f)].slice(0, 6), n:alle.length, tage, fugen, bilder, brk:brk.length};
    });
    ok(!feed.f.length && feed.n > 20 && feed.fugen > 10 && feed.tage > 1 && feed.bilder > 15, 'Ein Tag im Feed ist eine Fläche: schmale Fugen, große Ecken nur außen, jede Story beginnt mit ihrem Farbstreifen, kein Bild steht im Kasten', JSON.stringify(feed));
    // Wie hoch eine Karte ist: gemessen je Sorte die mittlere und die höchste.
    // Eine Ehrung nahm vorher eine halbe Bildschirmhöhe, die Ewige Tafel fast
    // eine ganze, und zwischen zwei Partien lag eine Seite Wischen.
    // Seit die Karten bis zwölf Pixel an den Rand reichen, ist auch ihr Bild
    // größer; dafür liegen zwischen zwei Stories drei Pixel statt sechzehn.
    await page.setViewportSize({width:390, height:844}); await still();
    const hoch = await page.evaluate(() => { const o = {}; document.querySelectorAll('#sheet .nf-card').forEach(k => { const id = k.dataset.sid || '',
        art = (id.match(/^(tagesehrung|ehrung_der_woche|potd|sammel_spiel|spiel_|sammel_tafel|ambient)/) || [])[1]; if(art) (o[art] = o[art] || []).push(Math.round(k.getBoundingClientRect().height)); });
      return Object.fromEntries(Object.entries(o).map(([k, l]) => { l.sort((a, b) => a - b); return [k, [l[l.length >> 1], l[l.length - 1]]]; })); });
    const grenze = {tagesehrung:[260, 390], ehrung_der_woche:[260, 260], potd:[270, 330], spiel_:[460, 500], sammel_spiel:[455, 640], sammel_tafel:[530, 530], ambient:[270, 350]}, zuHoch = Object.entries(grenze).filter(([k, [mitte, max]]) => !hoch[k] || hoch[k][0] > mitte || hoch[k][1] > max).map(([k]) => k);
    ok(!zuHoch.length, 'Die Karten im Feed bleiben kompakt: Ehrung, Partie, Spieler des Tages und Tafel unter ihrer Höhe', JSON.stringify({hoch, zuHoch}));
    await page.setViewportSize({width:360, height:844});
    const zeichen = await J(`(() => { const l = _cache._stories.filter(s => (s.dataRef || {}).type === 'ambient'), f = [];
      const eigen = [...new Set(l.map(s => s.ic))];
      l.forEach(s => { const h = _newsCardHtmlM2(s, false, false, ''); if(!h.includes(svgI(s.ic))) f.push(s.id); });
      return {n:l.length, eigen:eigen.length, f:f.slice(0, 3)}; })()`);
    ok(zeichen.n > 2 && zeichen.eigen > 2 && !zeichen.f.length, 'Jeder Fun Fact trägt das Zeichen seiner Frage im Kopf der Karte', JSON.stringify(zeichen));

    // ── Jeder Fuß sagt, was er zeigt ───────────────────────────────────
    const fuss = await J(`(() => { const f = [], keys = new Set(Object.keys(SP_FUSS_BILD).concat(Object.values(SP_FUSS_ART).map(a => a.key))); let n = 0;
      keys.forEach(k => { if(!SP_FUSS_TITEL[k]) f.push('ohne Aufschrift: ' + k); });
      const text = h => { const d = document.createElement('div'); d.innerHTML = h; const t = d.querySelector('.sz-ti'); return t ? t.textContent.trim() : ''; };
      _buildStories().forEach(s => { const v = (s.dataRef || {}).visual, o = v && v.occasion; if(!o) return; const h = _spOccasionBild(o); if(!h) return; n++;
        const t = text(h); if(!t) f.push('leer: ' + o.key + ' ' + s.id);
        else if(s.title.includes(t)) f.push('sagt dasselbe wie die Schlagzeile: ' + t); });
      return {n, arten:keys.size, f:[...new Set(f)].slice(0, 6)}; })()`);
    ok(fuss.n > (PADEL ? 9 : 20) && fuss.arten > 20 && !fuss.f.length, 'Über jedem Fuß steht, was er zeigt, auch bei einer gespeicherten Karte', JSON.stringify(fuss));
    // ── Rechts steht nur, was man im Bild nicht sieht ──────────────────
    // „letztes Duell und dieses" stand über „vor 4 Monaten" und „jetzt",
    // „jüngste Partie rechts" über einer Reihe, die rechts hell endet.
    const rechts = await J(`(() => { const f = [], a = players[0].id, b = players[1].id, st = {kippt:'Siege', nerven:'Siege und Niederlagen', premiere:'erster gemeinsamer Sieg'};
      const d = {pid:a, A:a, B:b, w:a, l:b, opfer:a, mit:b, wer:a, id:a, n:7, laenge:5, eig:9, liga:12, alt:299, sid:'2026-06', verlauf:[0, 5, 9], folge:[true], ab:true, ids:[a, b], traeger:[a], zeiten:[600, 700], ladder:[], werte:[]};
      const r = k => (SP_FUSS_TITEL[k](d) || [])[1] || '';
      ['revanche', 'rang', 'ueberholt', 'riss', 'duoserie', 'gegner', 'woche', 'partner', 'chemie', 'verteilung', 'rolle', 'marken', 'zaehlwerk'].forEach(k => { let t = ''; try { t = r(k); } catch(e){ t = String(e); } if(t) f.push(k + ' sagt noch „' + t + '“'); });
      Object.entries(st).forEach(([k, t]) => { if(r(k) !== t) f.push(k + ' ohne „' + t + '“: ' + r(k)); });
      if(!/12/.test(r('serie'))) f.push('serie ohne Rekord'); if(!/299/.test(r('hoch'))) f.push('hoch ohne Vorwert');
      _buildStories().concat(_cache._stories || []).forEach(s => { const h = document.createElement('div'); try { h.innerHTML = _newsCardHtmlM2(s, false, false, ''); } catch(e){ return; }
        h.querySelectorAll('.sz-ti > span').forEach(t => { if(/rechts$|^letzte|nach dies|bisher|für (Partie|Satz)$|^durch /.test(t.textContent)) f.push('Karte: ' + t.textContent); }); });
      return [...new Set(f)].slice(0, 8); })()`);
    ok(!rechts.length, 'Rechts über einem Fuß steht nur, was das Bild nicht zeigt', JSON.stringify(rechts));
    // ── Die Stange trägt die Zahlen ────────────────────────────────────
    // Unter „Ein Tor Unterschied“ lagen hinter den Gesichtern zwei leere, schräge
    // Striche, und niemand wusste, was sie zeigen. Jetzt hängen Siege und
    // Niederlagen an ihren Enden, und sie neigt sich zur größeren Zahl.
    const stange = await J(`(() => { const [a, b] = players.filter(p => !p.hidden).slice(0, 2).map(p => p.id), d = document.createElement('div'), f = [];
      d.innerHTML = _spOccasionBild({key:'nerven', data:{zeilen:[{id:a, w:3, l:9}, {id:b, w:128, l:31}]}});
      const st = [...d.querySelectorAll('.sz-stange')]; if(st.length !== 2) return ['Stangen: ' + st.length];
      [[3, 9], [128, 31]].forEach((z, i) => { const t = [...st[i].querySelectorAll('text')], r = [...st[i].querySelectorAll('rect')], y = r.map(x => +x.getAttribute('y'));
        if(t.map(x => x.textContent).join() !== z.join()) f.push('Zahlen: ' + t.map(x => x.textContent)); if(r.length !== 2 || r[0].getAttribute('fill') === r[1].getAttribute('fill')) f.push('Siege und Niederlagen sehen gleich aus');
        if(z[0] > z[1] ? y[0] <= y[1] : y[0] >= y[1]) f.push('neigt sich zur kleineren Zahl: ' + z); }); return f; })()`);
    ok(!stange.length, 'Unter knappen Ergebnissen hängen Siege und Niederlagen an der Stange, und sie neigt sich zur größeren Zahl', JSON.stringify(stange));
    // ── Kein Fuß lässt raten, um wen es geht und was eine Zahl zählt ────
    // Unter „Henry holt den 8. Sieg" stand „+85" ohne Namen und Einheit, von
    // zehn Säulen war eine beschriftet, und „82 %" sagte nicht, aus wie vielen.
    const kontext = await J(`(() => { const f = [], [a, b, c, e] = players.filter(p => !p.hidden).slice(0, 4).map(p => p.id), nm = id => pmap()[id].name;
      const lies = (key, data) => { const d = document.createElement('div'); d.innerHTML = _spOccasionBild({key, data}); const q = x => [...d.querySelectorAll(x)].map(y => y.textContent.trim());
        const o = {ti:q('.sz-ti').join(' '), tx:q('.sz-b > svg text')}; if(/undefined|NaN|null/.test(d.textContent)) f.push(key + ' mit Lücke: ' + d.textContent.slice(0, 60)); return o; };
      const nennt = (key, data, ids) => { const o = lies(key, data); ids.forEach(id => { if(!o.ti.includes(nm(id))) f.push(key + ' ohne Namen: ' + o.ti); }); return o; };
      const steht = (key, o, w) => { if(!(o.ti + ' | ' + o.tx.join(' | ')).includes(w)) f.push(key + ' ohne „' + w + '": ' + o.ti + ' | ' + o.tx.join(' | ')); };
      const lauf = {pid:a, sid:'2026-06', verlauf:[0, -12, -28, -9, 18]}, folge = [true, false, true, true];
      steht('plus', nennt('plus', lauf, [a]), 'Elo'); steht('plus', lies('plus', lauf), '−28');
      steht('hoehe', nennt('hoehe', lauf, [a]), 'Elo'); steht('monatsbest', nennt('monatsbest', lauf, [a]), 'davor −9');
      steht('hoch', nennt('hoch', {pid:a, kurve:[1, 5, 310], elo:310, alt:299}, [a]), 'zuvor 299');
      steht('halb', nennt('halb', {pid:a, sid:'2026-06', verlauf:[0, 0, 33, 50]}, [a]), '2 von 4');
      const wende = {pid:a, n:7, d:27, werte:[8, 2, -9, 18].map(v => ({v}))};
      steht('wende', nennt('wende', wende, [a]), 'nach 7 Niederlagen'); steht('wende', lies('wende', wende), 'Elo');
      steht('serie', nennt('serie', {pid:a, laenge:5, eig:9, liga:12}, [a]), 'eigener Rekord: 9');
      steht('teamserie', nennt('teamserie', {A:a, B:b, laenge:5, w:31, l:14}, [a, b]), '31 von 45');
      nennt('riss', {opfer:a, laenge:7, brecher:[b, c]}, [a]); nennt('kippt', {w:a, l:b, s:2, n:3, verlauf:[0, -1, 0, 1]}, [a, b]);
      steht('gegner', nennt('gegner', {w:a, l:b, s:3, n:11, fluch:8, folge}, [a, b]), 'nach 8 Niederlagen');
      steht('chemie', nennt('chemie', {A:a, B:b, s:25, p:36, folge}, [a, b]), 'von 36');
      steht('woche', nennt('woche', {pid:a, liste:[{id:a, s:9, n:11, q:82}, {id:b, s:7, n:10, q:70}]}, [a]), '9 von 11');
      const pa = nennt('partner', {pid:a, mit:b, liste:[{id:b, s:31, n:45, q:69}, {id:c, s:28, n:44, q:64}]}, [a]); steht('partner', pa, '31 von 45'); steht('partner', pa, '64 %');
      steht('duoserie', lies('duoserie', {W:[a, b], L:[c, e], k:3, n:9, s:6, folge}), '6Siege');
      steht('medaille', nennt('medaille', {name:'Prüfstein', ic:'trophy', klasse:'rare', wer:a, rang:1, ids:[a, b, c, e], traeger:[a, b], alle:[{pid:a, rang:1}]}, [a]), 'Prüfstein'); 
      steht('spitze', nennt('spitze', {von:1, zeilen:[{id:a, p:2, q:1}, {id:b, p:1, q:3}]}, [a]), 'davor Platz 2');
      steht('rolle', nennt('rolle', {pid:a, r:'${PADEL ? 'drive' : 'atk'}', anteil:.14, dort:19, alle:136, w:8}, [a]), '86 %');
      // Jede Säule der Verteilung trägt ihr Ergebnis und ihre Anzahl.
      const vd = ${PADEL ? "{l:[{k:'6:4', n:61}, {k:'6:3', n:55}, {k:'6:1', n:18}, {k:'', n:22, andere:true}], dies:'6:1', gesamt:156, so:18}" : "{n:[0, 71, 80, 92, 88, 84, 76, 70, 61, 54, 32], diff:8, gesamt:708, so:147}"};
      const front = lies('verteilung', vd).tx, liste = _szFrontListe(vd); liste.forEach(x => { if(!front.includes(x.t || 'andere') || !front.includes(String(x.n))) f.push('Säule ohne Angabe: ' + (x.t || 'andere')); });
      // Alte Karten kennen die Vergleichswerte nicht: ihr Fuß steht trotzdem, ohne Lücke.
      [['serie', {pid:a, laenge:5}], ['chemie', {A:a, B:b, s:5, folge}], ['woche', {pid:a, liste:[{id:a, q:82}, {id:b, q:70}]}], ['partner', {pid:a, mit:b, liste:[{id:b, q:69}]}], ['duoserie', {W:[a, b], L:[c, e], k:3, folge}],
        ['medaille', {ic:'trophy', wer:a}], ['rolle', {pid:a, r:'${PADEL ? 'reves' : 'def'}'}], ['hoch', {pid:a, kurve:[1, 5, 9], elo:9}], ['teamserie', {A:a, B:b, laenge:4}], ['serie', {pid:'weg', laenge:5}]].forEach(([k, d]) => { if(!lies(k, d).ti) f.push('alte Karte ohne Fuß: ' + k); });
      return f.slice(0, 8); })()`);
    ok(!kontext.length, 'Jeder Fuß nennt, um wen es geht, und zu jeder Zahl, was sie zählt und woran sie sich misst; alte Karten bleiben ohne Lücke', JSON.stringify(kontext));
    const tagFuss = await page.evaluate(() => { const f = []; let n = 0;
      document.querySelectorAll('#sheet .nf-card .sz').forEach(z => { if(z.matches('.sp-kopf') && !/szk-(tag|eh|stapel)/.test(z.className)) return; n++; const t = z.querySelector('.sz-ti');
        if(!t) { f.push(z.className); return; }
        const b = t.getBoundingClientRect(), s = t.nextElementSibling.getBoundingClientRect(); if(b.bottom > s.top + 1 || t.scrollWidth > t.clientWidth + 1) f.push('Lage ' + z.className);
        // Und kein Gesicht ragt aus der Zeichnung in die Aufschrift.
        z.querySelectorAll('.av').forEach(a => { if(a.getBoundingClientRect().top < b.bottom - 6) f.push('Gesicht in der Aufschrift ' + z.className); }); });
      return {n, f:[...new Set(f)].slice(0, 6)}; });
    ok(tagFuss.n > 10 && !tagFuss.f.length, 'Auch Player of the Day, Ehrung und Ewige Tafel nennen, was ihr Bild misst, und die Aufschrift steht über der Zeichnung', JSON.stringify(tagFuss));
    await zu();

    // ── Das Duo-Blatt und der direkte Vergleich ────────────────────────
    const duo = await J(`(() => { const o = {f:[], n:0, zwei:0, preise:0, frei:0}, sh = document.getElementById('sheet');
      const paare = [...new Set(matches.flatMap(m => [[m.a1, m.a2], [m.b1, m.b2]].map(p => p.slice().sort().join('|'))))];
      const L = ${PADEL ? "'reves'" : "'def'"}, seite = (m, id) => ${PADEL ? "[['a1','a1_side'],['a2','a2_side'],['b1','b1_side'],['b2','b2_side']].filter(x => m[x[0]] === id).map(x => m[x[1]])[0]" : "m[['a1','a2','b1','b2'].find(k => m[k] === id) + '_pos'] || 'atk'"};
      const drin = r => { const b = r.getBoundingClientRect(); return b; };
      paare.forEach(p => { const [a, b] = p.split('|'); closeSheet(true); showTeam(a, b); const wer = pname(a) + ' & ' + pname(b);
        const felder = [...sh.querySelectorAll('.auf-feld')]; if(!felder.length) return; o.n++;
        const ms = matches.filter(m => [[m.a1, m.a2], [m.b1, m.b2]].some(x => x.includes(a) && x.includes(b)));
        const links = {[a]:0, [b]:0}; ms.forEach(m => { if(seite(m, a) === L) links[a]++; if(seite(m, b) === L) links[b]++; });
        const marken = [...sh.querySelectorAll('.auf-v-t')].map(x => x.textContent);
        if(marken.length && (marken[0] === 'Typisch') !== (links[a] !== links[b])) o.f.push(wer + ': ' + marken[0] + ' bei ' + links[a] + ' zu ' + links[b]);
        const steht = felder.map(e => [...e.querySelectorAll('.auf-wer')].sort((x, y) => drin(x).left - drin(y).left).map(x => x.dataset.detail));
        if(links[a] !== links[b] && steht[0][0] !== (links[a] > links[b] ? a : b)) o.f.push(wer + ': falsche Seite');
        if(felder.length > 1){ o.zwei++; if(steht[0][0] === steht[1][0]) o.f.push(wer + ': zweimal dieselbe Aufstellung'); }
        const hoehen = {}; sh.querySelectorAll('.duo-kz-k').forEach(k => { const r = drin(k); (hoehen[Math.round(r.top)] = hoehen[Math.round(r.top)] || new Set()).add(Math.round(r.height)); });
        if(Object.values(hoehen).some(s => s.size > 1) || sh.querySelectorAll('.duo-kz-k').length !== 4) o.f.push(wer + ': Kacheln ungleich');
        o.preise += sh.querySelectorAll('.aw-trophy').length; if(sh.querySelector('.aw-trophy .av')) o.f.push(wer + ': Gesicht in der Auszeichnung');
        o.frei += sh.querySelectorAll('.duo-kz-lauf i.frei').length;
        const g = [...sh.querySelectorAll('.paar-kopf .av, .auf-wer .av')].map(e => { const r = drin(e); return {x:r.left + r.width / 2, y:r.top + r.height / 2, r:r.width / 2}; });
        g.forEach((x, i) => g.slice(i + 1).forEach(y => { if(Math.hypot(x.x - y.x, x.y - y.y) < x.r + y.r) o.f.push(wer + ': Gesicht auf Gesicht'); }));
        if(sh.scrollWidth > sh.clientWidth + 1 || sh.querySelector('.rcp-karte .rcp-karte')) o.f.push(wer + ': Lage');
        const eg = [...sh.querySelectorAll('.rcp-karte')].find(k => /^Gegner/.test(k.textContent.trim()));
        if(eg && /Erzgegner/.test(eg.textContent) && !/Lieblingsgegner/.test(eg.textContent)){ const z = teamDetail(a, b).nemesis; if(z && z.w > z.g / 2) o.f.push(wer + ': Erzgegner mit ' + z.w + ' Siegen aus ' + z.g); }
      });
      closeSheet(true); o.f = o.f.slice(0, 6); return o; })()`);
    ok(duo.n > 10 && !(duo.f || [1]).length && duo.preise > 0 && duo.frei > 0,
      'Das Duo-Blatt stellt beide so auf, wie sie meist standen, zeigt vier gleich hohe Kacheln und Auszeichnungen ohne die Gesichter noch einmal', JSON.stringify(duo));
    const h2h = await J(`(() => { const o = {f:[], n:0}, sh = document.getElementById('sheet'), ids = activePlayers().map(p => p.id).slice(0, 9);
      ids.forEach((a, i) => ids.slice(i + 1).forEach(b => { closeSheet(true); showH2H(a, b); const wer = pname(a) + ' und ' + pname(b);
        const team = [0, 0], gegen = [0, 0];
        matches.forEach(m => { const s = [m.a1, m.a2].includes(a) ? 'A' : [m.b1, m.b2].includes(a) ? 'B' : '', t = [m.a1, m.a2].includes(b) ? 'A' : [m.b1, m.b2].includes(b) ? 'B' : ''; if(!s || !t) return; (s === t ? team : gegen)[m.winner === s ? 0 : 1]++; });
        const karte = t => [...sh.querySelectorAll('.rcp-karte')].find(k => ((k.querySelector('.rcp-section') || {}).textContent || '').trim() === t);
        [['Als Team', team], ['Als Gegner', gegen]].forEach(([t, z]) => { const k = karte(t); if(!!k !== (z[0] + z[1] > 0)) { o.f.push(wer + ': ' + t); return; } if(!k) return; o.n++;
          const ist = [...k.querySelectorAll('.paar-bilanz-z b')].map(x => +x.textContent); if(ist.join() !== z.join()) o.f.push(wer + ': ' + t + ' ' + ist + ' statt ' + z); });
        if(sh.scrollWidth > sh.clientWidth + 1) o.f.push(wer + ': zu breit'); }));
      closeSheet(true); o.f = o.f.slice(0, 6); return o; })()`);
    ok(h2h.n > 20 && !(h2h.f || [1]).length, 'Der direkte Vergleich zählt „Als Team“ und „Als Gegner“ wie die rohen Partien', JSON.stringify(h2h));
    ok(!errors.length, 'Kein Fehler auf der Seite', errors.slice(0, 3).join(' | '));
  } catch(e){ fails++; checks++; console.log('  ✗   Abbruch: ' + (e && e.stack || e)); }
  await browser.close();
  console.log('\n' + (fails ? fails + ' von ' + checks + ' CHECKS FEHLGESCHLAGEN' : 'ALLE ' + checks + ' CHECKS BESTANDEN'));
  process.exit(fails ? 1 : 0);
})();
