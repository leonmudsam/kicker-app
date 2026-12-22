// AUFHÖREN UND ZURÜCKKOMMEN, MEHR ALS EINMAL [§C40].
//
// `ruhestand` prüft das Karriereende, solange es gilt. Diese Suite prüft, was
// danach kommt: die Rückkehr leerte beide Spalten, und dass jemand monatelang
// weg war, stand nirgends mehr. Ein Spieler hört hier dreimal auf und kommt
// dreimal zurück — einmal am selben Tag, einmal nach drei vollen Saisons,
// einmal nach zweien —, während die anderen weiterspielen. Geschrieben wird
// über `karriereSetzen` in eine Datenbank aus einer Zeile je Spieler, gelesen
// wird, was darin steht.
const {K, setNow} = require('./runtime.js').createRuntime();
const F = require('./fixture.js');
const PADEL = !!F.ladeLiga;
let checks = 0, fails = 0;
const ok = (c, msg, det) => { checks++; if(!c) fails++;
  console.log((c ? '  ok  ' : '  ✗   ') + msg + (det == null || det === '' ? '' : c ? '  (' + det + ')' : '  [' + det + ']')); };
// Jede Rechnung steht in einem try: gegen eine Fassung ohne die Regel soll die
// Zusicherung fallen und nicht die Suite abbrechen.
const J = s => { try { return JSON.parse(K(`JSON.stringify(${s})`)); } catch(e){ return {fehler:String(e && e.message || e).slice(0, 160)}; } };
const liste0 = x => Array.isArray(x) ? x : [];
const TAG = 864e5, ms = s => new Date(s).getTime();

const L = PADEL ? F.ladeLiga() : {matches:F.ladePartien(), seasons:[],
  players:F.NAMES.map((n, i) => ({id:F.IDS[i], name:n, hidden:false, elo:0, atk:.5, avatar_id:null}))};
const drin = (m, p) => [m.a1, m.a2, m.b1, m.b2].includes(p);
const alt = L.matches.slice().sort((a, b) => ms(a.created_at) - ms(b.created_at));
const LETZTE = ms(alt[alt.length - 1].created_at);
// Wer am meisten gespielt hat und am letzten Spieltag dabei war.
const P = L.players.map(p => p.id).filter(p => alt.slice(-12).some(m => drin(m, p)))
  .sort((a, b) => alt.filter(m => drin(m, b)).length - alt.filter(m => drin(m, a)).length || (a < b ? -1 : 1))[0];
const NAME = L.players.find(p => p.id === P).name;
const ohne = alt.filter(m => !drin(m, P)), mit = alt.filter(m => drin(m, P));
let lfd = 0;
const kopie = (m, t) => Object.assign({}, m, {id:'z' + String(++lfd).padStart(4, '0'), created_at:new Date(t).toISOString(), deltas:{}});

// Die Datenbank der Prüfung: eine Zeile je Spieler, jedes Schreiben gezählt.
K(`globalThis.__db = {}; globalThis.__schreiben = [];
  sb.from = t => ({
    select:() => ({eq:(k, v) => ({maybeSingle:async () => ({data:t === 'players' && __db[v] ? JSON.parse(JSON.stringify(__db[v])) : null, error:null})})}),
    update:o => { let ziel = null; const w = {}; const q = {eq:(k, v) => { if(k === 'id') ziel = v; else w[k] = v; return q; },
      then:(f, r) => { const z = __db[ziel]; __schreiben.push({t, ziel, o:JSON.parse(JSON.stringify(o))});
        if(z && Object.keys(w).every(k => z[k] === w[k])) Object.assign(z, JSON.parse(JSON.stringify(o)));
        return Promise.resolve({error:null}).then(f, r); }}; return q; }});0`);
const laden = (liste, jetzt) => { setNow(jetzt);
  K(`players = ${JSON.stringify(L.players)}.map(p => Object.assign(p, __db[p.id] || {})); seasons = ${JSON.stringify(L.seasons)};
    matches = ${JSON.stringify(liste)}; invalidateCache();
    { const d = {}; simulateEloWithSliders(matches).history.forEach(h => { d[h.matchId] = h.deltas; }); matches.forEach(m => { m.deltas = d[m.id] || {}; }); }
    players.forEach(p => { if(!__db[p.id]) __db[p.id] = {id:p.id, retired_at:null, retired_stand:null}; });
    invalidateCache(); _cache._stories = []; 0`); };
const zeile = () => J(`__db['${P}']`);
const setzen = async (beenden, jetzt) => { setNow(jetzt); const r = await K(`karriereSetzen('${P}', ${beenden})`); return r; };
const geschichten = () => J(`_buildStories().map(s => ({id:s.id, title:s.title, desc:s.desc, cat:s.cat, ic:s.ic, prio:s.prio, when:+new Date(s.when), dataRef:s.dataRef}))`);
const text = h => String(h).replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/g, ' ').replace(/\s+/g, ' ').trim();
const blatt = f => { K('globalThis.__blatt = []; 0'); try { K(f + ';0'); } catch(e){ return 'FEHLER ' + e.message; } return text(K('__blatt.join(" | ")')); };
K('openSheet = h => { __blatt.push(h); }; 0');
// Wer welchen Rekord hält und wer welches Zeichen trägt, unabhängig von
// `karriereWirkung` gelesen: die Zusicherung vergleicht zwei geladene Stände.
const lage = () => J(`(() => { const b = allChronicles().byId, rek = {}, stufe = {};
  Object.keys(b).forEach(id => { if(!b[id].neg && b[id].kind !== 'shame') rek[id] = b[id].pids.slice().sort(); });
  players.forEach(p => { const x = prestigeOf(p.id); if(x) stufe[p.id] = {pos:insigniumPos(x), punkte:Math.round(x.punkte), stufe:x.stufe, rang:(getPlayerRank(p.id) || {}).label || ''}; });
  return {rek, stufe}; })()`);
const anders = (a, b) => [...new Set(Object.keys(a.rek).concat(Object.keys(b.rek)))].filter(id => JSON.stringify(a.rek[id] || []) !== JSON.stringify(b.rek[id] || [])).sort();
const verloren = (a, b, q) => anders(a, b).filter(id => (a.rek[id] || []).includes(q) && !(b.rek[id] || []).includes(q)).length;
const nameVon = q => L.players.find(p => p.id === q).name;
const stimmt = (w, a, b) => !!w && JSON.stringify(w.rekorde.map(x => x.id).sort()) === JSON.stringify(anders(a, b))
  && w.rekorde.every(x => JSON.stringify(x.vor.slice().sort()) === JSON.stringify(a.rek[x.id] || []) && JSON.stringify(x.nach.slice().sort()) === JSON.stringify(b.rek[x.id] || []))
  && w.leute.every(l => l.vor.punkte === a.stufe[l.pid].punkte && l.nach.punkte === b.stufe[l.pid].punkte && l.nach.rang === b.stufe[l.pid].rang)
  && L.players.every(p => p.id === P || a.stufe[p.id].stufe === b.stufe[p.id].stufe || w.leute.some(l => l.pid === p.id));
const datum = t => K(`datumFmt(${t}, 'tmj')`);

(async () => {
  // ── Am selben Tag aufgehört, zurückgeholt, wieder aufgehört ─────────
  const E1 = LETZTE + 3600e3, E1b = E1 + 600e3;
  const tag = new Date(E1).getDate() === new Date(E1b).getDate();
  let liste = alt.slice();
  laden(liste, E1);
  const vorEnde = lage(), fassung = J('[_cache.version, players.length]');
  const vorschau = J(`karriereWirkungText(karriereWirkung('${P}', true), '${P}', true)`);
  ok(JSON.stringify(J('[_cache.version, players.length]')) === JSON.stringify(fassung) && J(`ligaAktiv('${P}')`) === true && JSON.stringify(lage()) === JSON.stringify(vorEnde),
     'die Vorschau im Dialog rührt die Liga nicht an');
  await setzen(true, E1);
  laden(liste, E1 + 1000);
  const nachEnde = lage(), karte1 = geschichten().find(s => s.id.startsWith('karriereende_' + P));
  ok(!!karte1 && karte1.title === NAME + ' beendet die Karriere', 'das erste Karriereende ist eine Nachricht', karte1 && karte1.title);
  // ── Was es für die anderen heißt ──
  const wE = karte1 && karte1.dataRef.wirkung;
  const erben = L.players.map(p => p.id).filter(q => q !== P && verloren(nachEnde, vorEnde, q));
  ok(anders(vorEnde, nachEnde).length > 0 && stimmt(wE, vorEnde, nachEnde), 'das Karriereende hält fest, welcher Rekord an wen geht und wer danach wo steht',
     anders(vorEnde, nachEnde).length + ' Rekorde');
  ok(erben.length > 0 && typeof vorschau === 'string' && vorschau.length > 0 && karte1.desc.endsWith(vorschau) && erben.every(q => vorschau.includes(nameVon(q))),
     'Dialog und Karte sagen mit denselben Sätzen, wer die Rekorde übernimmt', vorschau);
  await setzen(false, E1 + 300e3);
  laden(liste, E1 + 301e3);
  K(`globalThis.__k1 = ${JSON.stringify(karte1 || {})}; 0`);
  ok(J('_consolidateStories([__k1]).length') === 0 && J(`ligaAktiv('${P}')`) === true && !J(`karrierePausen('${P}')`).length
     && !geschichten().some(s => /^karriere/.test(s.id)),
     'gleich zurückgeholt: die Karte ist weg, keine Rückkehr wird gemeldet, das Profil nennt keine Pause');
  await setzen(true, E1b);
  laden(liste, E1b + 1000);
  ok(tag && J('_consolidateStories([__k1]).length') === 1 && geschichten().filter(s => s.id === karte1.id).length === 1,
     'am selben Tag doch wieder: die gespeicherte Karte gilt weiter, eine zweite mit ihrer ID nähme die Datenbank nicht');
  const standE = zeile();
  ok(standE.retired_stand && standE.retired_stand.karriere && standE.retired_stand.t === Date.parse(standE.retired_at)
     && (standE.retired_stand.pausen || []).length === 1, 'das zweite Karriereende trägt seinen eigenen Stand und behält die Pause davor');

  // ── Der Abschluss behält die Pausen ─────────────────────────────────
  const ABS = J(`ruhestandAbschlussMs('${P}')`) + 3600e3;
  laden(liste, ABS);
  K('_ruheAbschliessen(); 0');
  await new Promise(r => setTimeout(r, 5));
  ok(zeile().retired_stand.abschluss && (zeile().retired_stand.pausen || []).length === 1, 'der Abschluss kommt dazu und lässt die Pausen stehen');

  // ── Drei volle Saisons ohne ihn ─────────────────────────────────────
  const monat = (n, t, h) => { const d = new Date(E1b); return new Date(d.getFullYear(), d.getMonth() + n, t, h || 12).getTime(); };
  const R1 = monat(4, 5, 18);
  for(let t = E1b + 9 * TAG, i = 0; t < R1 - TAG; t += 3 * TAG) for(let j = 0; j < 3; j++) liste.push(kopie(ohne[i++ % ohne.length], t + j * 1200e3));
  laden(liste, R1);
  const vorRk = lage(); K('globalThis.__bestand = _buildStories(); 0');
  // Das Gerät hält ihn noch für aktiv: der Knopf fragt die Datenbank.
  await setzen(false, R1);
  const z1 = zeile();
  laden(liste, R1 + 1000);
  const nachRk = lage();
  const p1 = liste0(J(`karrierePausen('${P}')`));
  ok(z1.retired_at === null && z1.retired_stand && !z1.retired_stand.karriere && z1.retired_stand.pausen.length === 2,
     'die Rückkehr leert Karriereende, Karriere und Abschluss und behält jede Pause', JSON.stringify(z1.retired_stand && Object.keys(z1.retired_stand)));
  ok(p1.length === 1 && p1[0].von === E1b && p1[0].bis === R1 && p1[0].saisons.length === 3,
     'gezeigt wird nur die Pause mit vollen Saisons, nicht der Fehlgriff davor', JSON.stringify(p1.map(z => z.saisons)));
  const spanne = datum(E1b) + ' – ' + datum(R1);
  const pr1 = blatt(`showPlayer('${P}')`);
  ok(pr1.includes('Karrierepause ' + spanne) && !/Karriereende \d/.test(pr1), 'das Profil nennt die Pause mit Anfang und Ende', spanne);
  const kp1 = blatt(`zeigeKarrierePausen('${P}')`);
  ok(kp1.includes(spanne) && /\d+ Tage/.test(kp1) && kp1.includes(J(`seasonLabel('${p1[0] && p1[0].saisons[0]}')`)) && !/undefined|NaN/.test(kp1),
     'ihr Blatt sagt, wie lange und welche Saisons', kp1.slice(0, 120));
  ok(J(`ligaAktiv('${P}')`) === true && J('Object.keys(getAllPlayerRanks())').includes(P) && J('activePlayers().map(p => p.id)').includes(P),
     'er steht wieder in Ewiger Tafel und Spielerwahl');

  // ── Die Nachricht der Rückkehr ──────────────────────────────────────
  const st1 = geschichten(), rk = st1.filter(s => s.dataRef && s.dataRef.type === 'karriererueckkehr');
  K(`globalThis.__rk = ${JSON.stringify(rk[0] || {})}; 0`);
  ok(rk.length === 1 && rk[0].title === NAME + ' setzt die Karriere fort' && String(rk[0].desc).includes('liefen drei volle Saisons ohne ' + NAME)
     && J('_isBreaking(__rk)') === true && J('_consolidateStories([__rk]).length') === 1,
     'die Rückkehr ist eine Nachricht', rk[0] && rk[0].desc);
  // Wer abgeben muss, liest es in der Nachricht und im Blatt.
  const wR = rk[0] && rk[0].dataRef.wirkung, ab = L.players.map(p => p.id).filter(q => q !== P && verloren(vorRk, nachRk, q));
  const runter = L.players.map(p => p.id).filter(q => q !== P && nachRk.stufe[q].stufe < vorRk.stufe[q].stufe);
  ok(stimmt(wR, vorRk, nachRk) && ab.length > 0 && ab.concat(runter).every(q => rk[0].desc.includes(nameVon(q))) && rk[0].desc.includes(NAME + ' hält damit'),
     'sie sagt, welche Rekorde zurückgehen, wer sie abgibt und wessen Stufe fällt', ab.length + ' geben ab, ' + runter.length + ' fallen eine Stufe');
  const wBlatt = text(J(`karriereWirkungHtml(__rk.dataRef.wirkung, '${P}')`));
  ok(wR && wR.rekorde.every(x => wBlatt.includes(x.name)) && wR.leute.every(l => wBlatt.includes(nameVon(l.pid))) && !/undefined|NaN|\?/.test(wBlatt)
     && J('_ndAbschiedBlatt(__rk).mitte').includes('ab-wirkung'), 'ihr Blatt nennt jeden Rekord und jeden, für den sich etwas ändert', wBlatt.slice(0, 160));
  // Ein Gerät, das den Feed kennt: nichts, was vor der Rückkehr lag, kommt
  // nachträglich dazu, weil die Liga von heute eine andere ist.
  K('_cache._stories = __bestand; 0');
  const spaeter = J(`(() => { const da = new Set(__bestand.map(s => s.id)); return _buildStories().filter(s => !da.has(s.id) && +new Date(s.when) < ${R1}).map(s => s.id); })()`);
  ok(Array.isArray(spaeter) && spaeter.length === 0, 'keine Karte entsteht nachträglich für die Zeit davor', JSON.stringify(spaeter).slice(0, 200));
  const tor = (tafelBis, bestand) => J(`ohneRueckwirkung([['rek_a', 'rekord_geholt', -1], ['instag_b', 'insignium_tag', -1], ['ambient_c', 'ambient', -1], ['rek_d', 'rekord_geholt', 1],
      ['potd_e', 'potd', -1], ['rek_da', 'rekord_geholt', -1]].map(x => ({id:x[0], when:new Date(${R1} + x[2] * 6e4), dataRef:{type:x[1]}})), ${bestand}, ${tafelBis}).map(s => s.id).join()`);
  ok(tor(R1 - 6e4, "[{id:'rek_da'}]") === 'rek_d,potd_e,rek_da' && tor(R1 + 6e4, "[{id:'rek_da'}]") === 'rek_a,instag_b,rek_d,potd_e,rek_da' && tor(R1 - 6e4, '[]').split(',').length === 6,
     'zurück hält das Tor nur neue Tafel-, Zeichen- und Fun-Fact-Karten von davor, und nur gegen einen bekannten Feed');
  K(`{ const p = players.find(p => p.id === '${P}'); globalThis.__pos = _insBestVor(${R1 + 2 * TAG}, [])['${P}']; } 0`);
  ok(J('__pos') === vorRk.stufe[P].pos, 'das Zeichen von vor der Pause ist bekannt: die alte Stufe trägt er danach „wieder“, er erreicht sie nicht zum ersten Mal', J('__pos'));
  const kRk = text(J('_newsCardHtmlM2(Object.assign({}, __rk, {when:new Date(__rk.when)}), false, false, "")')), bRk = J('_ndAbschiedBlatt(__rk)');
  ok(/drei volle Saisons/.test(kRk) && /Karriere-Elo/i.test(kRk) && !/undefined|NaN/.test(kRk) && bRk && text(bRk.kopf).includes(datum(R1)) && !/undefined|NaN/.test(bRk.kopf + bRk.mitte),
     'ihre Karte und ihr Blatt zeigen die Pause', kRk.slice(0, 140));
  // Die alte Karte aus dem Archiv bleibt wahr, und ihr Blatt zeigt den Tag
  // von damals, nicht den 01.01.1970, den ein fehlendes Karriereende ergibt.
  const altB = J('_ndAbschiedBlatt(__k1)');
  ok(J('_storyWiderrufen(__k1)') === false && altB && text(altB.kopf).includes(datum(E1)) && !/70/.test(text(altB.kopf).slice(-8)),
     'das Karriereende vor einer langen Pause bleibt eine wahre Nachricht', altB && altB.kopf ? text(altB.kopf).slice(-24) : JSON.stringify(altB));

  // ── Sonst ist er ein Spieler wie jeder ──────────────────────────────
  // Der Feed nach der Rückkehr ist der einer Liga, in der er nie aufhörte:
  // keine Übernahme, kein Rekord, kein Aufstieg, den niemand gespielt hat.
  const S1 = R1 + 2 * TAG;
  for(let j = 0; j < 4; j++) liste.push(kopie(mit[mit.length - 1 - j], S1 + j * 1200e3));
  laden(liste, S1 + 2 * 3600e3);
  const mitP = geschichten();
  K(`players.find(p => p.id === '${P}').retired_stand = null; invalidateCache(); _cache._stories = []; 0`);
  const nieWeg = geschichten();
  const satz = s => s.id + '|' + s.title + '|' + (/^rueckkehr_/.test(s.id) ? '' : s.desc);
  const a = mitP.filter(s => s.dataRef.type !== 'karriererueckkehr').map(satz).sort(), b = nieWeg.map(satz).sort();
  ok(a.length > 20 && JSON.stringify(a) === JSON.stringify(b), 'der Feed meldet außer der Rückkehr nichts, was eine Liga ohne Karriereende nicht meldete',
     a.length + ' Karten ' + a.filter(x => !b.includes(x)).concat(b.filter(x => !a.includes(x))).slice(0, 3).join(' · '));
  const erste = mitP.find(s => s.id.startsWith('rueckkehr_') && (s.dataRef.playerIds || []).includes(P));
  ok(!!erste && erste.desc.includes('seit dem Karriereende am'), (PADEL ? 'der erste Satz' : 'die erste Partie') + ' danach nennt das Karriereende', erste && erste.title + ' · ' + erste.desc);

  // ── Den Knopf drückt jemand erst nach dem Spielen ───────────────────
  laden(liste, S1 + 3 * TAG);
  K(`players.find(p => p.id === '${P}').retired_stand = {v:2, pausen:[{von:${E1b}, bis:${S1 + 2 * TAG}}]}; invalidateCache(); 0`);
  ok(J(`karrierePausen('${P}')[0].bis`) === S1, 'eine Pause endet spätestens, wenn wieder gespielt wird');

  // ── Wieder aufgehört, wieder zurück ─────────────────────────────────
  const E2 = monat(4, 20, 20), R2 = monat(7, 10, 18);
  laden(liste, E2);
  await setzen(true, E2);
  laden(liste, E2 + 1000);
  const st2 = geschichten().filter(s => /^karriereende_/.test(s.id));
  ok(st2.length === 1 && st2[0].title === NAME + ' beendet die Karriere erneut' && st2[0].id !== karte1.id && J(`!ligaAktiv('${P}')`) === true,
     'das nächste Karriereende ist eine eigene Nachricht', st2.map(s => s.title).join());
  const pr2 = blatt(`showPlayer('${P}')`), ab2 = blatt(`zeigeAbschied('${P}')`);
  ok(pr2.includes('Karriereende ' + datum(E2)) && pr2.includes('Karrierepause ' + spanne), 'das Profil nennt das Karriereende und die Pause davor');
  ok(/Karrierepausen/i.test(ab2) && ab2.includes(spanne) && !/undefined|NaN/.test(ab2), 'der Abschied erzählt die Pause mit');
  ok(J(`_abschiedSchluessel('${P}')`) === 'abschied_' + P + '_' + E2, 'der Abschied öffnet sich für jedes Karriereende neu');
  // Ein Gerät mit altem Stand: das Karriereende gilt schon, der Knopf
  // verschiebt es nicht.
  const vorher = J('__schreiben.length');
  const r2 = await setzen(true, E2 + 5 * TAG);
  ok(r2 && r2.ok && J('__schreiben.length') === vorher && Date.parse(zeile().retired_at) === E2, 'was schon gilt, schreibt der Knopf kein zweites Mal');
  for(let t = E2 + 5 * TAG, i = 7; t < R2 - TAG; t += 3 * TAG) for(let j = 0; j < 3; j++) liste.push(kopie(ohne[i++ % ohne.length], t + j * 1200e3));
  laden(liste, R2);
  // Aus einem Stand, der von den Pausen nichts weiß.
  K(`{ const p = players.find(p => p.id === '${P}'); p.retired_at = null; p.retired_stand = null; } invalidateCache(); 0`);
  await setzen(false, R2);
  laden(liste, R2 + 1000);
  const p2 = liste0(J(`karrierePausen('${P}')`));
  const pr3 = blatt(`showPlayer('${P}')`), kp2 = blatt(`zeigeKarrierePausen('${P}')`);
  ok(p2.length === 2 && p2[0].saisons.length === 3 && p2[1].saisons.length === 2 && p2[1].von === E2 && p2[1].bis === R2,
     'nach der zweiten Rückkehr stehen beide Pausen da, auch von einem Gerät mit altem Stand', JSON.stringify(p2.map(z => z.saisons.length)));
  ok(pr3.includes('2 Karrierepausen') && kp2.includes(spanne) && kp2.includes(datum(E2) + ' – ' + datum(R2)), 'das Profil fasst sie zusammen, das Blatt zeigt jede');
  ok(geschichten().filter(s => s.dataRef.type === 'karriererueckkehr').length === 1, 'auch die zweite Rückkehr ist genau eine Nachricht');

  // ── Eine kurze Pause ────────────────────────────────────────────────
  const E3 = monat(8, 3, 12), R3 = monat(9, 28, 12), R3kurz = monat(9, 2, 12);
  ok(J(`_volleSaisons(${E3}, ${R3kurz})`).length === 0 && J(`_volleSaisons(${E3}, ${R3})`).length === 0 && J(`_volleSaisons(${E3}, ${monat(10, 1, 1)})`).length === 1,
     'eine angefangene Saison zählt nicht, erst eine volle');

  // Eine kurze Pause steht nicht im Profil. Wer durch sie einen Rekord abgibt,
  // liest es trotzdem; ändert sie für niemanden etwas, meldet sie nichts.
  const kurz = w => { setNow(R1 + TAG); K(`{ const p = players.find(p => p.id === '${P}'); p.retired_at = null;
      p.retired_stand = {v:2, pausen:[{von:${R1 - 6 * TAG}, bis:${R1}, zeichen:3, wirkung:${JSON.stringify(w)}}]}; matches = matches.filter(m => mts(m) < ${R1 - 6 * TAG}); } invalidateCache(); _cache._stories = []; 0`);
    return {karte:geschichten().filter(s => s.dataRef.type === 'karriererueckkehr'), profil:liste0(J(`karrierePausen('${P}')`)).length}; };
  const k1 = kurz(wR || null), k0 = kurz({rekorde:[], leute:[]});
  ok(k1.karte.length === 1 && /^Das Karriereende war am /.test(k1.karte[0].desc) && k1.profil === 0 && k0.karte.length === 0,
     'eine kurze Pause meldet der Feed nur, wenn sie für andere etwas ändert', k1.karte[0] && k1.karte[0].desc.slice(0, 90));
  laden(liste, R2 + 1000);

  // ── Die Sicherung ───────────────────────────────────────────────────
  const reihe = J(`_backupPlayerRows().find(r => r[0] === '${P}')`);
  ok(Array.isArray(reihe) && reihe.some(x => /"pausen":\[/.test(String(x))), 'die Sicherung trägt die Pausen eines Zurückgekehrten');

  // Und wieder hinein: gelesen wurde der Stand nur zusammen mit einem
  // Karriereende, und die Pausen eines Aktiven gingen dabei verloren.
  K(`globalThis.__zeilen = _backupPlayerRows(); players = players.filter(p => p.id !== '${P}'); invalidateCache();
    toast = () => {}; _pickFile = async () => ({name:'sicherung.xlsx'}); _readBackupFile = async () => ({playerRows:__zeilen, matchRows:[['Spiel-ID']]}); _showImportPreview = () => {}; 0`);
  try { await K('startBackupImport()'); } catch(e){}
  const wieder = J(`((_pendingImport || {}).neueSpieler || []).find(p => p.id === '${P}') || {}`);
  ok(wieder.retired_at === undefined && wieder.retired_stand && wieder.retired_stand.pausen && wieder.retired_stand.pausen.length === zeile().retired_stand.pausen.length,
     'nach einer Wiederherstellung sind sie noch da', JSON.stringify(wieder.retired_stand || wieder));

  console.log('\n' + (fails ? fails + ' von ' + checks + ' CHECKS FEHLGESCHLAGEN' : 'ALLE ' + checks + ' CHECKS BESTANDEN'));
  process.exit(fails ? 1 : 0);
})();
