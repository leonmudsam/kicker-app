// Artenvielfalt im Feed [§C27, §C33]: kein Kopf und keine Fußzeichnung
// trägt mehr als jede siebte Karte; ein klarer Sieg, ein knapper und eine
// Überraschung wechseln zwischen ihren zwei Köpfen; ein Fuß mit mehreren
// Zeichnungen nimmt reihum die nächste, und was er zeigt, steht in der
// gespeicherten Karte; der Spieler des Tages, die Ehrung und die Ewige Tafel
// tragen am nächsten Spieltag ein anderes Bild, Karte und Blatt dasselbe.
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
  ok(koepfe.every && koepfe.every((k, i) => !i || k !== koepfe[i - 1]), 'Nie derselbe Kopf auf zwei Karten hintereinander');
  const paar = J(`SP_KOPF_PAAR`), falsch = [];
  Object.entries(paar).forEach(([a, b]) => {
    const f = koepfe.filter(k => k === a || k === b);
    if(f.length > 1 && f.some((k, i) => i && k === f[i - 1])) falsch.push(a + '/' + b + ': ' + f.join(' '));
  });
  ok(Object.keys(paar).length === 3 && !falsch.length && zahl.berge > 0 && zahl.rennen > 0,
    `Ein klarer Sieg, ein knapper und eine Überraschung wechseln zwischen ihren zwei Köpfen ${falsch.join(' | ')}`);
}
// Jeder Kopf, den die Wahl kennt, hat eine Zeichnung mit dem Stand.
{
  const r = J(`(()=>{ const da = {}, leer = [];
    _spBasis().chrono.forEach(m => { const v = _spScoreSnapshot(m); if(v && !da[v.key]) da[v.key] = [v, m]; });
    Object.keys(da).forEach(k => { const [v, m] = da[k], h = _spScoreBild(v, m), t = h.replace(/<[^>]+>/g, ' ');
      if(!/sp-kopf/.test(h.slice(0, 60)) || !/\\d/.test(t)) leer.push(k); });
    return {n:Object.keys(da).length, leer, fehlt:SP_KOPF_GRUND.concat(Object.values(SP_KOPF_PAAR)).filter(k => !SP_FORM_BILD[k])}; })()`);
  ok(r.n >= 13 && !r.leer.length && !r.fehlt.length, `Jeder gewählte Kopf hat eine Zeichnung mit einem Stand (${JSON.stringify(r)})`);
}

// ── Die Füße ───────────────────────────────────────────────────────────
const fuesse = J(`(()=>{ window.__roh=_buildStories();
  return __roh.filter(s => s.dataRef && s.dataRef.visual && s.dataRef.visual.score).sort((a, b) => +new Date(a.when) - +new Date(b.when))
    .map(s => { const o = s.dataRef.visual.occasion; return o ? {k:o.key, a:(o.data && o.data.art) || null,
      kann:Object.keys(SP_FUSS_ART).filter(x => SP_FUSS_ART[x].key === o.key && SP_FUSS_ART[x].bild(o.data))} : {k:null}; }); })()`);
{
  const da = (fuesse.filter ? fuesse : []).filter(f => f.k), zahl = {}, falsch = [], letzte = {};
  da.forEach(f => { const z = f.k + (f.a ? ' ' + f.a : ''); zahl[z] = (zahl[z] || 0) + 1;
    const arten = [null].concat(f.kann);
    if(f.a && !f.kann.includes(f.a)) falsch.push(z + ' passt nicht');
    if(letzte[f.k] !== undefined && f.a !== arten[(arten.indexOf(letzte[f.k]) + 1) % arten.length]) falsch.push(z + ' nach ' + letzte[f.k]);
    letzte[f.k] = f.a; });
  const meist = Object.entries(zahl).sort((a, b) => b[1] - a[1])[0] || ['', 1e9];
  ok(da.length >= 30 && meist[1] <= Math.max(3, da.length / 7),
    `Keine Fußzeichnung steht auf mehr als jeder siebten Karte (${da.length} Füße, ${JSON.stringify(fuesse.fehler || zahl)})`);
  ok(!falsch.length && da.some(f => f.a), `Ein Fuß mit mehreren Zeichnungen nimmt reihum die nächste, die zu seinen Daten passt ${falsch.slice(0, 4).join(' | ')}`);
}
// Eine gespeicherte Karte trägt ihre Zeichnung; ohne `art` und mit einer, die
// es nicht gibt, bleibt es bei der ersten.
{
  const r = J(`(()=>{ const p = players[0].id, d = {liste:[{pid:p, wert:250, label:'Sieg'}]};
    const h = x => (_spOccasionBild({key:"marken", data:x}) || '').slice(0, 40);
    return {erste:h(d), stein:h({...d, art:'meilenstein'}), lorbeer:h({...d, art:'lorbeer'}), fremd:h({...d, art:'gibtsnicht'}),
      zwei:h({liste:[d.liste[0], {pid:players[1].id, wert:100, label:'Sieg'}], art:'lorbeer'})}; })()`);
  ok(/sp-zm/.test(r.erste) && /sp-me/.test(r.stein) && /sp-lo/.test(r.lorbeer) && /sp-zm/.test(r.fremd) && /sp-zm/.test(r.zwei),
    `Eine Karte zeigt die Zeichnung, die sie gespeichert hat, sonst die erste ihres Anlasses (${JSON.stringify(r)})`);
}

// ── Was an jedem Spieltag kommt ────────────────────────────────────────
{
  const r = J(`(()=>{ const tage = [..._spFormBasis().tage.entries()].slice(-3), art = h => (/sp-ts/.test(h) ? 'saeulen' : /sp-tr3/.test(h) ? 'ring' : /sp-tg-l/.test(h) ? 'kurve' : 'leer');
    const bild = ([k, ms]) => { const m = ms[ms.length - 1], pid = m.winner === 'A' ? m.a1 : m.b1, s = {when:m.created_at, dataRef:{playerId:pid}};
      return {art:art(_spTagBild(_spTagDaten(s))), noch:art(_spTagBild(_spTagDaten(s))), fest:art(_spTagBild(_spTagDaten(s, true))), nr:_ehrungNr({periode:'tag'}, m.created_at)}; };
    const b = tage.map(bild), sp = players.slice(0, 5).map((p, i) => ({pid:p.id, summe:20 - i, posten:[{klasse:'rare'}]}));
    const eh = nr => _ehrungKompaktBild(sp, 0, nr), ids = players.slice(0, 5).map(p => p.id), n = h => (h.match(/class="av/g) || []).length;
    return {arten:b.map(x => x.art), gleich:b.every(x => x.art === x.noch), fest:b.every(x => x.fest === 'kurve'), nr:b.map(x => x.nr),
      ehrung:[/eins/.test(eh(1)), /eins/.test(eh(2)), /eins/.test(_ehrungKompaktBild(sp.slice(0, 1), 0, 1)), n(eh(1)), n(eh(2))],
      tafel:[/platte/.test(_newsWertKopf({v:8, l:'Wechsel'}, ids, true)), /platte/.test(_newsWertKopf({v:8, l:'Wechsel'}, ids, false)), /platte/.test(_newsWertKopf({v:8, l:'Wechsel'}, ids.slice(0, 1), true)), n(_newsWertKopf({v:8, l:'Wechsel'}, ids, true))]}; })()`);
  ok(r.arten && new Set(r.arten).size === 3 && !r.arten.includes('leer') && r.gleich && r.fest && r.nr[1] === r.nr[0] + 1,
    `Der Spieler des Tages trägt an drei Spieltagen in Folge drei Bilder, für denselben Tag immer dasselbe (${JSON.stringify(r.fehler || r.arten)})`);
  ok(r.ehrung && r.ehrung.join() === 'true,false,false,5,5' && r.tafel.join() === 'true,false,false,5',
    `Ehrung und Ewige Tafel wechseln von Spieltag zu Spieltag zwischen zwei Bildern und zeigen dieselben Gesichter (${JSON.stringify([r.ehrung, r.tafel])})`);
}
// ── Die Fun Facts ──────────────────────────────────────────────────────
{
  const r = J(`(()=>{ const f = Object.keys(FF_FAMILIE); return {ohne:f.filter(x => !_ffKulisse(x)), g:[...new Set(f.map(_ffKulisse))].length}; })()`);
  ok(r.g >= 4 && r.ohne && !r.ohne.length, `Jede Bildfamilie der Fun Facts hat ihren Grund, und es sind mindestens vier verschiedene (${JSON.stringify(r)})`);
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
