// Artenvielfalt im Feed [§C27, §C33]: kein Kopf und keine Fußzeichnung
// trägt mehr als jede siebte Karte; ein klarer Sieg, ein knapper und eine
// Überraschung wechseln zwischen ihren zwei Köpfen; ein Fuß mit mehreren
// Zeichnungen nimmt reihum die nächste, und was er zeigt, steht in der
// gespeicherten Karte; der Spieler des Tages, die Ehrung und die Ewige Tafel
// tragen am nächsten Spieltag ein anderes Bild.
//
// Rechnet ohne Browser (tests/runtime.js) mit den echten Partien (tests/fixture.js).
const {K, setNow} = require('./runtime.js').createRuntime();
const {ladePartien, spieler} = require('./fixture.js');
const L = {players:spieler({created_at:'2026-01-01T00:00:00Z'}), matches:ladePartien(), seasons:[]};
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg); };
const J = s => { try { return JSON.parse(K(`JSON.stringify(${s})`)); } catch(e){ return {fehler:String(e && e.message || e).slice(0, 200)}; } };

const liste = L.matches.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
setNow(new Date(liste[liste.length - 1].created_at).getTime() + 3600e3);
K(`players=${JSON.stringify(L.players)};seasons=${JSON.stringify(L.seasons)};matches=${JSON.stringify(liste)};
  invalidateCache();_cache._stories=[];0`);

// ── Die Köpfe ──────────────────────────────────────────────────────────
const koepfe = J(`_spBasis().chrono.slice(-280).map(m => _spScoreWahl(m).key)`);
{
  const zahl = {}, n = koepfe.length || 1;
  (koepfe.forEach ? koepfe : []).forEach(k => zahl[k] = (zahl[k] || 0) + 1);
  const meist = Object.entries(zahl).sort((a, b) => b[1] - a[1])[0] || ['', n];
  ok(meist[1] <= n / 7 && Object.keys(zahl).length >= 13,
    `Kein Kopf steht auf mehr als jeder siebten Karte, und es sind mindestens dreizehn verschiedene (${JSON.stringify(koepfe.fehler || zahl)})`);
  ok(koepfe.every && koepfe.every((k, i) => !i || k !== koepfe[i - 1] || k === 'zunull'), 'Nie derselbe Kopf auf zwei Karten hintereinander, außer zu null');
  const paar = J(`SP_KOPF_PAAR`), falsch = [];
  Object.entries(paar).forEach(([a, b]) => {
    const f = koepfe.filter(k => k === a || k === b);
    if(f.length > 1 && f.some((k, i) => i && k === f[i - 1])) falsch.push(a + '/' + b + ': ' + f.join(' '));
  });
  ok(Object.keys(paar).length === 3 && !falsch.length && zahl.berge > 0 && zahl.rennen > 0,
    `Ein klarer Sieg, ein knapper und eine Überraschung wechseln zwischen ihren zwei Köpfen ${falsch.join(' | ')}`);
}
// Zu null ist Breaking und trägt immer sein eigenes Bild. Stand auf einer
// der zwei Karten davor schon eins, kam ein gewöhnlicher Kopf, und bei
// einem Außenseitersieg die Wippe.
{
  const r = J(`(()=>{ const _m = matches;
    matches = _m.map((m, i) => i < _m.length - 3 ? m : {...m, score_a:10, score_b:0, winner:'A', exp_a:i === _m.length - 1 ? .1 : .5}); invalidateCache();
    const l = matches.slice(-3), k = l.map(m => _spScoreWahl(m).key), c = _spChance(l[2]) < CHANCE_UPSET;
    matches = _m; invalidateCache(); return {k, c}; })()`);
  ok(r.k && r.k.join() === 'zunull,zunull,zunull' && r.c,
    `Drei Partien 10:0 nacheinander, die letzte ein Außenseitersieg, tragen alle das Bild zu null (${JSON.stringify(r)})`);
}
// Jeder Kopf, den die Wahl kennt, hat eine Zeichnung mit dem Stand.
{
  const r = J(`(()=>{ const da = {}, leer = [];
    _spBasis().chrono.forEach(m => { const v = _spScoreSnapshot(m); if(v && !da[v.key]) da[v.key] = [v, m]; });
    Object.keys(da).forEach(k => { const [v, m] = da[k], h = _spScoreBild(v, m), t = h.replace(/<[^>]+>/g, ' ');
      if(!/sp-kopf/.test(h.slice(0, 60)) || !/\\d/.test(t)) leer.push(k); });
    return {n:Object.keys(da).length, leer, fehlt:SP_KOPF_GRUND.concat(Object.values(SP_KOPF_PAAR)).filter(k => !SK_BILD[k])}; })()`);
  ok(r.n >= 13 && !r.leer.length && !r.fehlt.length, `Jeder gewählte Kopf hat eine Zeichnung mit einem Stand (${JSON.stringify(r)})`);
}

// ── Die Worte eines Tages ─────────────────────────────────────────────
// An einem Tag setzten drei von fünf Duos „ein klares Zeichen", an einem
// anderen holte in jeder zweiten Karte jemand „den n. Sieg des Tages".
// Geprüft wird jeder Spieltag der Liga: keine Schlagzeile eines Ausgangs
// kommt wieder, bevor alle dran waren, und kein Satz, solange für dieselbe
// Partie einer frei ist, der seltener dran war. Und der Wortlaut hängt an
// keiner späteren.
{
  const r = J(`(() => { const falsch = [], tage = [..._spFormBasis().tage.values()].filter(t => t.length > 1), worte = {}, satz = {}; let n = 0;
    tage.forEach(t => { const da = {}, oft = {};
      t.forEach(m => { const F = _spFakten(m), art = _spArt(F);
        if(SP_WORTE[art]){ const w = SP_WORTE[art].findIndex(f => f(_spNl(F.W), F) === _spSchlagzeile(F, art)), l = da[art] = da[art] || [];
          if(w < 0 || l.slice(-(SP_WORTE[art].length - 1)).includes(w)) falsch.push(m.id + ' ' + art + ' ' + w); l.push(w); (worte[art] = worte[art] || new Set()).add(w); }
        const l = _spKontextListe(F), k = _spKontext(F).k, z = x => (oft[x.k] || 0) * 10 + (x.zweit ? 5 : 0); n++;
        if(!l.some(x => x.k === k) || z(l.find(x => x.k === k)) > Math.min(...l.map(z))) falsch.push(m.id + ' Satz ' + k);
        oft[k] = (oft[k] || 0) + 1; satz[k] = (satz[k] || 0) + 1; }); });
    const alle = matches, texte = l => l.map(m => { const F = _spFakten(m); return _spSchlagzeile(F, _spArt(F)) + '|' + _spKontext(F).t; }), tag = tage.sort((a, b) => b.length - a.length)[0];
    const ganz = texte(tag.slice(0, 2)), bis = +new Date(tag[1].created_at); let kurz;
    try { matches = alle.filter(m => +new Date(m.created_at) <= bis); invalidateCache(); kurz = texte(tag.slice(0, 2)); } finally { matches = alle; invalidateCache(); }
    return {n, tage:tage.length, falsch:falsch.slice(0, 5), worte:Object.fromEntries(Object.entries(worte).map(([k, v]) => [k, v.size + ' von ' + SP_WORTE[k].length])), satz, gleich:ganz.join() === kurz.join(), ganz}; })()`);
  ok(r.n > 40 && !r.falsch.length && r.gleich && Object.keys(r.satz).length >= 5,
    `Schlagzeilen und Sätze eines Tages wechseln sich ab und hängen an keiner späteren Partie (${JSON.stringify(r.fehler ? r : {...r, ganz:undefined})})`);
}
// Eine gespeicherte Story steht wochenlang im Feed: „heute" ist am nächsten
// Morgen falsch. Und kein Text endet auf zwei Punkte.
{
  const r = J(`(() => { const l = _buildStories(), t = s => [s.title, s.desc, (((s.dataRef || {}).visual || {}).occasion || {}).zeile].filter(Boolean);
    return {n:l.length, heute:l.filter(s => t(s).some(x => /\\b(heute|gestern|morgen)\\b/i.test(x))).map(s => s.id + ': ' + s.title).slice(0, 4), punkt:l.filter(s => t(s).some(x => /\\.\\.(?!\\.)|undefined|NaN/.test(x))).map(s => s.id).slice(0, 4)}; })()`);
  ok(r.n > 20 && !r.heute.length && !r.punkt.length, `Kein Text einer Story sagt „heute", und keiner endet auf zwei Punkte (${JSON.stringify(r)})`);
}

// Alles vor dem vorletzten Spieltag liegt drei Wochen früher: die ganze Liga
// pausierte, und niemand kehrt zurück. Vorher bekam jeder, der wieder
// spielte, seine Karte.
{
  const r = J(`(() => { const alle = matches, tage = [..._spFormBasis().tage.keys()].sort(), ab = tage[tage.length - 2];
    try { const pause = alle.map(m => tagKey(m.created_at) < ab ? {...m, created_at:new Date(+new Date(m.created_at) - 21 * 864e5).toISOString()} : m);
      const spielt = new Set(alle.filter(m => tagKey(m.created_at) >= ab).flatMap(m => [m.a1, m.a2, m.b1, m.b2]));
      const letzter = tage[tage.length - 3], dabei = [...spielt].filter(id => alle.some(m => tagKey(m.created_at) === letzter && [m.a1, m.a2, m.b1, m.b2].includes(id)));
      const l = (matches = pause, invalidateCache(), _buildStories()).filter(s => (s.dataRef || {}).type === 'rueckkehr' && dabei.some(id => ((s.dataRef.playerIds || [s.dataRef.pid])).includes(id)));
      return {dabei:dabei.length, zurueck:l.map(s => s.title)};
    } finally { matches = alle; invalidateCache(); } })()`);
  ok(r.dabei > 0 && r.zurueck && !r.zurueck.length, `Pausiert die ganze Liga, kehrt niemand zurück (${JSON.stringify(r)})`);
}

// ── Die Füße ───────────────────────────────────────────────────────────
const fuesse = J(`(()=>{ window.__roh=_buildStories();
  return __roh.filter(s => s.dataRef && s.dataRef.visual && s.dataRef.visual.score).sort((a, b) => +new Date(a.when) - +new Date(b.when))
    .map(s => { const o = s.dataRef.visual.occasion; return o ? {k:o.key, z:(String(_spOccasionBild(o) || '').match(/szk-([\\w-]+)/) || [])[1], a:(o.data && o.data.art) || null,
      kann:Object.keys(SP_FUSS_ART).filter(x => SP_FUSS_ART[x].key === o.key && SP_FUSS_ART[x].bild(o.data))} : {k:null}; }); })()`);
{
  const da = (fuesse.filter ? fuesse : []).filter(f => f.k), zahl = {}, falsch = [], letzte = {};
  // Gezählt wird, was man sieht: die Szene, nicht der Schlüssel des Anlasses.
  da.forEach(f => { const z = f.k + (f.a ? ' ' + f.a : ''); zahl[f.z] = (zahl[f.z] || 0) + 1;
    const arten = [null].concat(f.kann);
    if(f.a && !f.kann.includes(f.a)) falsch.push(z + ' passt nicht');
    if(letzte[f.k] !== undefined && f.a !== arten[(arten.indexOf(letzte[f.k]) + 1) % arten.length]) falsch.push(z + ' nach ' + letzte[f.k]);
    letzte[f.k] = f.a; });
  const meist = Object.entries(zahl).sort((a, b) => b[1] - a[1])[0] || ['', 1e9];
  ok(da.length >= 30 && meist[1] <= Math.max(3, da.length / 7),
    `Keine Fußzeichnung steht auf mehr als jeder siebten Karte (${da.length} Füße, ${JSON.stringify(fuesse.fehler || zahl)})`);
  ok(!falsch.length && da.some(f => f.a), `Ein Fuß mit mehreren Zeichnungen nimmt reihum die nächste, die zu seinen Daten passt ${falsch.slice(0, 4).join(' | ')}`);
}
// ── Ein Bild zeigt etwas, das man nachzählen kann ──────────────────────
// „10 / 9" lag auf zwei schräg geteilten Flächen und darunter „14 | 6"
// noch einmal ebenso: keins der beiden Bilder sagte etwas über die Partie.
{
  const r = J(`(() => { const p = players.map(x => x.id), zahl = (h, t) => String(h).split(t).length - 1, falsch = [];
    [[10, 9, true], [10, 0, false], [6, 4, true], [7, 6, false], [19, 17, true], [1, 0, true]].forEach(([hoch, tief, aw]) => {
      const h = _skBild('plakat', {W:[p[0], p[1]], L:[p[2], p[3]], hoch, tief, aw});
      if(zahl(h, 'fill="var(--acid)"/>') !== hoch || zahl(h, 'fill="var(--ink2)"/>') !== tief || zahl(h, 'stroke="var(--red)"') !== hoch - tief) falsch.push('Kopf ' + hoch + ':' + tief); });
    const fuss = (folge, fluch, art, awA) => _spOccasionBild({key:'gegner', data:{w:p[0], l:p[1], folge, fluch, art, awA, s:folge.filter(Boolean).length, n:folge.length}});
    const reihe = (h, l, wer, pech) => { const vor = l.slice(-Math.max(9, Math.min(13, (pech || 0) + 1)), -1), s = l.filter(Boolean).length;
      if(zahl(h, 'fill="var(--acid)"/>') !== vor.filter(Boolean).length || zahl(h, 'fill="var(--red)"/>') !== vor.filter(x => !x).length) falsch.push(wer + ': Duelle');
      [s, l.length - s].forEach(z => { if(!h.includes('>' + _spZahl(z) + '</tspan><tspan class="sz-e" dx="6" font-size="13" fill="var(--ink2)">' + (z === 1 ? 'Sieg<' : 'Siege<'))) falsch.push(wer + ': ' + z + ' ohne Wort'); }); };
    const pech = Array(7).fill(false).concat(true), lang = [true].concat(Array(12).fill(false), true), wechsel = [1, 0, 1, 1, 0, 1, 0, 0, 0, 0, 0, 1].map(Boolean);
    [true, false].forEach(aw => { reihe(fuss(pech, 7, 'anteil', aw), pech, 'Pech', 7); reihe(fuss(lang, 12, 'anteil', aw), lang, 'Zwölf', 12); reihe(fuss(wechsel, 0, null, aw), wechsel, 'Wechsel');
      const kette = fuss(pech, 7, null, aw); if(zahl(kette, 'rx="9"') !== 7) falsch.push('Kette'); });
    // Auf den Karten der Liga: gezählt aus den rohen Partien, nicht aus der Karte.
    let karten = 0;
    __roh.forEach(s => { const o = ((s.dataRef || {}).visual || {}).occasion; if(!o || o.key !== 'gegner') return;
      const {w, l} = o.data, i = matches.findIndex(m => String(m.id) === String(s.dataRef.matchId)), seite = (m, x) => m.a1 === x || m.a2 === x ? 'A' : m.b1 === x || m.b2 === x ? 'B' : '';
      if(i < 0) return; karten++;
      const roh = matches.filter(m => mts(m) <= mts(matches[i])).filter(m => seite(m, w) && seite(m, l) && seite(m, w) !== seite(m, l)).map(m => m.winner === seite(m, w));
      const h = _spOccasionBild({key:o.key, data:Object.assign({}, o.data, {art:'anteil'})}); reihe(h, roh, 'Karte ' + s.dataRef.matchId, o.data.fluch); });
    return {karten, falsch}; })()`);
  ok(r.falsch && !r.falsch.length && r.karten >= 3,
    `Die Stange zeigt jedes Tor, der Fuß der Gegner jedes der letzten Duelle, und an jeder Zahl steht, was sie zählt (${JSON.stringify(r)})`);
}

// Eine gespeicherte Karte trägt ihre Zeichnung; ohne `art` und mit einer, die
// es nicht gibt, bleibt es bei der ersten.
{
  const r = J(`(()=>{ const p = players[0].id, d = {liste:[{pid:p, wert:250, label:'Sieg'}]};
    const h = x => ((_spOccasionBild({key:"marken", data:x}) || '').match(/szk-([\\w-]+)/) || [])[1];
    return {erste:h(d), stein:h({...d, art:'meilenstein'}), lorbeer:h({...d, art:'lorbeer'}), fremd:h({...d, art:'gibtsnicht'})}; })()`);
  ok(r.erste === 'zaehler' && r.stein === 'stein' && r.lorbeer === 'skala' && r.fremd === 'zaehler',
    `Eine Karte zeigt die Zeichnung, die sie gespeichert hat, sonst die erste ihres Anlasses (${JSON.stringify(r)})`);
}

// ── Was an jedem Spieltag kommt ────────────────────────────────────────
{
  const r = J(`(()=>{ const tage = [..._spFormBasis().tage.entries()].slice(-3), art = h => (String(h).match(/szk-([\\w-]+)/) || [])[1] || 'leer';
    const bild = ([k, ms]) => { const m = ms[ms.length - 1], pid = m.winner === 'A' ? m.a1 : m.b1, s = {when:m.created_at, dataRef:{playerId:pid}};
      return {art:art(_spTagBild(_spTagDaten(s))), noch:art(_spTagBild(_spTagDaten(s))), nr:_ehrungNr({periode:'tag'}, m.created_at)}; };
    const b = tage.map(bild), p = players.map(x => x.id), sp = p.slice(0, 5).map((x, i) => ({pid:x, summe:20 - i, posten:[{klasse:'rare'}]}));
    const n = h => (h.match(/class="av/g) || []).length, w = h => (h.match(/class="sz-w/g) || []).length, eh = nr => _ehrungKompaktBild(sp, 0, nr);
    const tag = i => new Date(+new Date(liste_letzte) - i * 864e5).toISOString(), teil = (i, wer, vorher) => ({typ:'rekord_geholt', kammer:'koennen', ic:'crown', pids:[wer], halter:[wer], vorher:vorher ? [vorher] : []});
    const tafel = (teile, i) => art(_tafelKopf({when:tag(i), dataRef:{type:'sammel', teile}}));
    const viele = [teil(0, p[0], p[1]), teil(1, p[2], p[3]), teil(2, p[4], p[0])];
    return {arten:b.map(x => x.art), gleich:b.every(x => x.art === x.noch), nr:b.map(x => x.nr),
      ehrung:[art(eh(1)), art(eh(2)), art(_ehrungKompaktBild(sp.slice(0, 1), 0, 1)), n(eh(1)), n(eh(2)), w(eh(1)), w(eh(2))],
      tafel:[...new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => tafel(viele, i)))].sort(), einer:tafel(viele.map(x => ({...x, pids:[p[0]], halter:[p[0]]})), 0), eine:tafel(viele.slice(0, 1), 0)}; })()`.replace('liste_letzte', JSON.stringify(liste[liste.length - 1].created_at)));
  ok(r.arten && new Set(r.arten).size === 3 && !r.arten.includes('leer') && r.gleich && r.nr[1] === r.nr[0] + 1,
    `Der Spieler des Tages trägt an drei Spieltagen in Folge drei Bilder, für denselben Tag immer dasselbe (${JSON.stringify(r.fehler || r.arten)})`);
  ok(r.ehrung && r.ehrung.join() === 'ehvorn,stapel,stapel,5,5,5,5',
    `Die Ehrung wechselt von Spieltag zu Spieltag zwischen zwei Bildern, und jeder Geehrte trägt sein Insignium (${JSON.stringify(r.ehrung)})`);
  // Die Karte kommt an jedem Spieltag. Mit einem einzigen Kopf und anderen
  // Zahlen darin sah sie jedes Mal gleich aus.
  ok(r.tafel && r.tafel.join() === 'gabe,tafelzahl,wand' && r.einer === 'tafeleiner' && r.eine === 'gabe',
    `Die Ewige Tafel hat vier Köpfe: drei wechseln reihum, holt einer alles, ist es seine Karte (${JSON.stringify([r.tafel, r.einer, r.eine])})`);
}

// ── Die Rekorde ────────────────────────────────────────────────────────
// Ein Lauf ist eine Kette, ein Unterschied eine Strecke, ein Anteil ein
// Balken; der Rest bleibt der Streifen. Vorher trugen alle denselben.
{
  const r = J(`(() => { const h = chronicleHolders(); return CHRONICLES.filter(d => h[d.id]).map(d => {
    const b = _rekFeldHtml(d, h[d.id]); return {id:d.id, ev:h[d.id].ev, art:(b.match(/rek-(kette|weg|anteil)"/) || [0, b ? 'feld' : ''])[1], b}; }); })()`);
  const arten = {}, falsch = [];
  (r.forEach ? r : []).forEach(x => {
    if(x.art) arten[x.art] = (arten[x.art] || 0) + 1;
    const n = parseFloat(String(x.ev).replace(/^[^\d]*/, '').replace(',', '.')), v = s => +(x.b.match(new RegExp('--' + s + ':(\\d+)')) || [])[1];
    if(x.art === 'kette' && (x.b.match(/<i/g) || []).length !== n) falsch.push(x.id + ': Kette ' + x.ev);
    if(x.art === 'anteil' && v('n') !== n) falsch.push(x.id + ': Anteil ' + x.ev);
    if(x.art === 'weg' && !(String(x.ev).includes(String(v('v'))) && Math.abs(Math.abs(v('n') - v('v')) - n) <= 1)) falsch.push(x.id + ': Strecke ' + x.ev);
    if(/ in Folge/.test(x.ev) && n >= 2 && n <= 30 && x.art !== 'kette') falsch.push(x.id + ': Lauf ohne Kette');
  });
  const summe = Object.values(arten).reduce((s, x) => s + x, 0);
  ok(Object.keys(arten).length === 4 && Math.max(...Object.values(arten)) <= summe / 2 && !falsch.length,
    `Die Rekorde tragen vier Bilder, keines mehr als die Hälfte, und jedes zeigt die Zahl seines Belegs (${JSON.stringify(r.fehler || arten)}${falsch.length ? ' — ' + falsch.join(', ') : ''})`);
}

console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
process.exit(fails ? 1 : 0);
