// Die Übersicht aller Fun Facts: je Frage des Pools die jüngste Karte, die
// sie über den Partien zieht, mit dem Satz aus ihrem Blatt, als eine Seite.
//
//   node tools/funfacts.cjs [--daten=<liga.json>] [--aus=<datei.html>]
//
// Ohne --daten nimmt es die Partien aus tests/fixtures, mit --daten eine
// Datei {players, matches, seasons} (seasons darf fehlen, dann Monate).
// Ausgabe ohne --aus: dist/funfacts.html, eine Datei ohne Nachladen.
//
// Wozu: der Pool trägt rund dreißig Fragen, jede mit eigener Zeichnung, und
// wer eine ändern oder streichen will, muss sie nebeneinander sehen. Vorher
// ging das nur über den Feed, der an einem Tag eine Karte zeigt. Gerendert
// wird mit dem gebauten dist/index.html, also erst bauen.
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const APP = 'Kicker-Liga';
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=').slice(1).join('=') || null;
const AUS = arg('aus') || path.join(ROOT, 'dist', 'funfacts.html');

// Dieselbe Entpackung wie in den Suiten (tests/ambient.test.js): zwölf
// Spieler, eine Partie je Eintrag, Zeit in Sekunden.
function ausFixture(){
  const NAMES = ['Alex','Anton','Henry','Jane','Jannik','Johannes','Julian','Leo','Leon','Martin','Maxi','Stefan'];
  const IDS = NAMES.map((n, i) => '00000000-0000-4000-8000-' + String(i).padStart(12, '0'));
  const roh = fs.readFileSync(path.join(ROOT, 'tests/fixtures/matches.txt'), 'utf8').trim();
  const matches = roh.split(';').map((z, i) => { const f = z.split(',').map(Number), pos = k => f[4 + k] === 0 ? 'atk' : 'def';
    return {id:'m' + String(i).padStart(4, '0'), a1:IDS[f[0]], a2:IDS[f[1]], b1:IDS[f[2]], b2:IDS[f[3]],
      a1_pos:pos(0), a2_pos:pos(1), b1_pos:pos(2), b2_pos:pos(3), score_a:f[8], score_b:f[9], winner:f[10] === 0 ? 'A' : 'B',
      exp_a:f[11] / 1000, created_at:new Date(f[12] * 1000).toISOString(), deltas:{}}; });
  return {players:NAMES.map((n, i) => ({id:IDS[i], name:n, hidden:false, elo:0, atk:.5, avatar_id:null})), matches};
}
const liga = arg('daten') ? JSON.parse(fs.readFileSync(arg('daten'), 'utf8')) : ausFixture();
liga.matches.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
if(!liga.seasons){
  const monate = [...new Set(liga.matches.map(m => m.created_at.slice(0, 7)))];
  liga.seasons = monate.map(id => { const [y, mo] = id.split('-').map(Number);
    return {id, label:id, start_date:id + '-01', end_date:id + '-' + String(new Date(Date.UTC(y, mo, 0)).getUTCDate()).padStart(2, '0')}; });
}
const TAG = 864e5, letzte = new Date(liga.matches[liga.matches.length - 1].created_at), erste = new Date(liga.matches[0].created_at);
const um = (d, h, m) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m).getTime();

// Gruppe und Name jeder Frage stehen im Gesetz [§C33]: „Form: Aufwind
// (`form_aufwind`, …), …; Spieler: …“. Von dort, damit die Seite nie eine
// zweite Liste pflegt, die veraltet.
function fragen(){
  const t = fs.readFileSync(path.join(ROOT, 'docs/gesetze/C33-feed.md'), 'utf8');
  const a = t.indexOf('der Pool trägt'), e = t.indexOf(' die Mindestmengen', a) > 0 ? t.indexOf(' die Mindestmengen', a) : t.indexOf('dazu die Halbzeit', a);
  const teile = []; let tiefe = 0, teil = '';
  for(const c of t.slice(t.indexOf('—', a) + 1, e)){ if(c === '(') tiefe++; if(c === ')') tiefe--; if(c === ';' && !tiefe){ teile.push(teil); teil = ''; } else teil += c; }
  teile.push(teil);
  const out = {}; let gruppe = '';
  for(let p of teile){ p = p.trim();
    const g = /^([A-ZÄÖÜ][^:(`]*?)(?: \(Rubrik[^)]*\))?:\s*/.exec(p); if(g){ gruppe = g[1].trim(); p = p.slice(g[0].length); }
    let d = 0, st = 0;
    for(let i = 0; i < p.length; i++){ if(p[i] === '(') d++; if(p[i] === ')' && !--d){
      const m = /^[\s,]*(?:und\s+)?(.*?)\s*\(`(\w+)`(?:[,:]\s*([\s\S]*))?\)$/.exec(p.slice(st, i + 1)); st = i + 1;
      if(m) out[m[2]] = {gruppe, name:m[1].trim(), zusatz:(m[3] || '').split(/,\s+/).filter(x => !/[`$_]/.test(x)).join(', ')}; } }
  }
  out.rueckblick_halbzeit = {gruppe:'Termine', name:'Halbzeit des Monats', zusatz:'am 15.'};
  out.rueckblick_jahr = {gruppe:'Termine', name:'Jahresrückblick', zusatz:'am 1. Januar'};
  return out;
}

const html = fs.readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
function seitenTeile(NOW){
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi; let m, bl = [];
  while((m = re.exec(html))) bl.push(m[1]); bl.sort((a, b) => b.length - a.length);
  let code = bl[0].replace(/loadAll\(\);\s*\ncheckForUpdate\(\);/, ''); const lc = code.lastIndexOf('})();');
  code = code.slice(0, lc) + '\nwindow.__k = {eval: c => eval(c)};\n' + code.slice(lc);
  const kopf = html.slice(0, html.indexOf('</head>')).replace(/<!--[\s\S]*?-->/g, '');
  const b0 = html.indexOf('<body', html.indexOf('</head>'));
  const boot = `(function(){ const stub = () => new Proxy(function(){}, {get(_,p){return p==='then'?undefined:stub()}, apply(){return stub()}});
    window.supabase = {createClient: () => ({from: () => stub(), channel: () => stub(), removeChannel(){}, rpc: () => stub()})};
    window.fetch = () => new Promise(()=>{}); window.setInterval = () => 0;
    const RD = Date, N = ${NOW}; window.Date = class extends RD { constructor(...a){ a.length?super(...a):super(N); } static now(){ return N; } }; })();`;
  return {code, boot, doc:'<!doctype html><html><head><meta charset="utf-8">' + (kopf.match(/<link[^>]*fonts[^>]*>/gi) || []).join('') +
    (kopf.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).join('') + '</head>' + html.slice(b0, html.indexOf('<script', b0)) + '</body></html>'};
}

// Eine Seite je Uhr: der Pool fragt `new Date()`, und die Halbzeit und der
// Jahresrückblick stehen nur an ihrem Tag. Gesucht wird rückwärts Tag für
// Tag, je Tag drei Lose, bis jede Frage ein Beispiel hat.
async function lauf(browser, NOW, von, nur){
  const {code, boot, doc} = seitenTeile(NOW);
  const page = await browser.newPage({viewport:{width:390, height:900}, deviceScaleFactor:2});
  const fehler = []; page.on('pageerror', e => fehler.push(String(e).slice(0, 200)));
  await page.setContent(doc); await page.addScriptTag({content:boot}); await page.addScriptTag({content:code});
  await page.addStyleTag({content:'.nf-card{content-visibility:visible!important}'});
  const K = s => page.evaluate(x => window.__k.eval(x), s);
  await K(`players=${JSON.stringify(liga.players)};matches=${JSON.stringify(liga.matches)};seasons=${JSON.stringify(liga.seasons)};
    invalidateCache();const _rc=simulateEloWithSliders(matches);const _d={};_rc.history.forEach(h=>{_d[h.matchId]=h.deltas;});matches.forEach(m=>{m.deltas=_d[m.id]||{};});invalidateCache();
    const _g=getGlobalSim();seasons.forEach(s=>{const snap=_g.seasonEndElos[s.id]||{},pl=_g.seasonPlayed[s.id]||{};const top=Object.keys(pl).filter(id=>pl[id]>0).map(id=>({id,elo:Math.round(snap[id]??cfg.start_elo),wins:0,losses:0})).sort((a,b)=>b.elo-a.elo);s.top_elo=JSON.stringify(top.slice(0,3));s.player_id=top[0]?top[0].id:null;});
    invalidateCache(); 1`);
  const rubrik = eval('(' + /const RUBRIK = (\{[\s\S]*?\});/.exec(fs.readFileSync(path.join(ROOT, 'src/js/28-news-ambient.js'), 'utf8'))[1] + ')');
  const funde = await K(`(function(){
    const pm = pmap(), nameOf = id => (pm[id]||{}).name || '?', TAG = 864e5, nur = ${JSON.stringify(nur)}, out = {};
    const keys = _ambientTemplatePool(new Date(${NOW}), pm, nameOf).map(t => t.key), offen = new Set(keys.filter(k => !nur || nur.includes(k)));
    for(let t = ${NOW}; t >= ${von} && offen.size; t -= TAG){
      _ambientTemplatePool(new Date(t), pm, nameOf).forEach(x => { if(!offen.has(x.key)) return;
        for(let seed = 1; seed <= 3; seed++){ let r = null;
          try { r = x.pflicht && !x.pflicht(tagKey(new Date(t)), 15) ? null : x.make(_ambientRng(seed), () => false); } catch(e){ r = null; }
          if(!r) continue;
          out[x.key] = {id:'ambient_' + x.key, cat:r.cat, ic:r.ic, title:r.title, desc:r.desc, when:new Date(t), prio:STORY_PRIO.ambient + 4,
            dataRef:Object.assign({type:'ambient', sub:x.key, ambientRubrik:(${JSON.stringify(rubrik)})[x.key] || 'liga'}, r.anlass != null ? {anlass:tagKey(new Date(r.anlass))} : {},
              r.dataRef || {}, r.vv != null ? {vv:tausender(r.vv), vl:r.vl || ''} : {}), _tag:tagKey(new Date(t))};
          offen.delete(x.key); break; } });
    }
    window.__bsp = Object.values(out); return {keys, n:window.__bsp.length};
  })()`);
  const karten = [];
  for(let i = 0; i < funde.n; i++){
    const s = await K(`(function(){ const s = window.__bsp[${i}]; let h = document.getElementById('gal'); if(!h){ h = document.createElement('div'); h.id = 'gal'; document.body.appendChild(h); }
      h.style.cssText = 'position:fixed;inset:0;z-index:99999;background:var(--bg);padding:16px;overflow:auto';
      h.innerHTML = '<div class="nf-liste" style="max-width:358px">' + _newsCardHtmlM2(s, false) + '</div>'; let weiter = []; try { weiter = (_newsWeiterKnoepfe(s) || []).filter(Boolean).map(x => x.label); } catch(e){ weiter = ['Fehler: ' + e.message]; }
      return {k:s.dataRef.sub, title:s.title, desc:s.desc, tag:s._tag, weiter}; })()`);
    await page.waitForTimeout(200);
    const el = await page.$('#gal .nf-card');
    if(el) s.bild = 'data:image/jpeg;base64,' + (await el.screenshot({type:'jpeg', quality:82})).toString('base64');
    karten.push(s);
  }
  await page.close();
  return {keys:funde.keys, karten, fehler};
}

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tagFmt = t => t ? t.slice(8, 10) + '.' + t.slice(5, 7) + '.' + t.slice(2, 4) : '';
function seite(keys, karten, fr){
  const ordnung = [...new Set(Object.values(fr).map(x => x.gruppe))];
  const bsp = Object.fromEntries(karten.map(k => [k.k, k]));
  const liste = keys.map(k => Object.assign({k}, fr[k] || {gruppe:'Weitere', name:k, zusatz:''}, bsp[k] || {}))
    .sort((a, b) => (ordnung.indexOf(a.gruppe) + 1 || 99) - (ordnung.indexOf(b.gruppe) + 1 || 99));
  const gruppen = []; liste.forEach(e => { let g = gruppen.find(x => x.n === e.gruppe); if(!g) gruppen.push(g = {n:e.gruppe, e:[]}); g.e.push(e); });
  const inhalt = gruppen.map((g, gi) => `<section class="gr" id="g${gi}"><h2>${esc(g.n)}</h2><div class="raster">${g.e.map(e => `
<article class="ff"><figure>${e.bild ? `<img src="${e.bild}" alt="${esc(e.title)}" loading="lazy">` : '<div class="leer">In diesen Partien noch nicht gezogen</div>'}</figure>
<div class="txt"><p class="frage">${esc(e.name.charAt(0).toUpperCase() + e.name.slice(1))}${e.zusatz ? `<span> · ${esc(e.zusatz)}</span>` : ''}</p>
${e.desc ? `<p class="satz">${esc(e.desc)}</p>` : ''}${e.bild ? `<p class="weg${e.weiter && e.weiter.length ? '' : ' fehlt'}">${e.weiter && e.weiter.length ? esc(e.weiter.join(' · ')) + ' · ' : 'Kein Weg weiter · '}Schließen</p>` : ''}${e.tag ? `<p class="bsp">Beispiel vom ${tagFmt(e.tag)}</p>` : ''}</div></article>`).join('')}</div></section>`).join('');
  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Fun Facts · ${APP}</title>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Sometype+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#0a0c0b;--s:#141a16;--ink:#eef3ef;--ink2:#b9c4bd;--mut:#8a978e;--line:#25302a;--acid:${/--acid:(#[0-9a-fA-F]+)/.exec(html)[1]}}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 'Space Grotesk',system-ui,sans-serif;padding:0 max(5vw,16px) 48px}
header,main,nav div{max-width:1240px;margin:0 auto}
header{padding-top:clamp(28px,5vw,56px)}
h1{font:400 clamp(32px,6vw,52px)/1.05 'Archivo Black',sans-serif;letter-spacing:-.02em;margin:0 0 10px}
.lead{color:var(--ink2);max-width:62ch;margin:0 0 18px}
nav{position:sticky;top:0;z-index:5;background:var(--bg);border-bottom:1px solid var(--line);margin:0 calc(-1*max(5vw,16px));padding:0 max(5vw,16px)}
nav div{display:flex;gap:6px;overflow-x:auto;padding:10px 0;scrollbar-width:none}
nav a{flex:none;color:var(--ink2);text-decoration:none;font-size:14px;padding:6px 12px;border:1px solid var(--line);border-radius:999px}
.gr{padding-top:32px;scroll-margin-top:60px}
h2{font:400 22px/1.1 'Archivo Black',sans-serif;margin:0 0 16px;color:var(--acid)}
.raster{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:20px}
.ff{background:var(--s);border:1px solid var(--line);border-radius:20px;overflow:hidden;display:flex;flex-direction:column}
.ff figure{margin:0;background:var(--bg);padding:10px 10px 0}
.ff img{display:block;width:100%;height:auto;border-radius:14px}
.leer{aspect-ratio:358/250;display:grid;place-items:center;color:var(--mut);font-size:14px;border:1px dashed var(--line);border-radius:14px}
.txt{padding:14px 16px 16px;display:flex;flex-direction:column;gap:8px;flex:1}
.frage{margin:0;font-weight:600}.frage span{font-weight:400;color:var(--mut)}
.satz{margin:0;color:var(--ink2);font-size:15px}
.weg{margin:4px 0 0;font-size:14px;color:var(--acid)}.weg.fehlt{color:#f87171}
.bsp{margin:auto 0 0;font:13px 'Sometype Mono',monospace;color:var(--mut)}
</style></head><body>
<header><h1>Fun Facts der ${APP}</h1><p class="lead">Jede Frage, die der Feed an stillen Tagen stellt, mit ihrer jüngsten Karte und dem Satz, der im Blatt darunter steht.</p></header>
<nav><div>${gruppen.map((g, gi) => `<a href="#g${gi}">${esc(g.n)}</a>`).join('')}</div></nav>
<main>${inhalt}</main></body></html>`;
}

(async () => {
  const browser = await require(path.join(ROOT, 'tests/browser.js')).ladeChromium().launch();
  const fr = fragen();
  const haupt = await lauf(browser, um(letzte, 15, 5) + TAG, erste.getTime(), null);
  // Die Halbzeit am letzten 15. mit Partien, der Jahresrückblick am ersten
  // Januar nach der ersten Partie; nur sie, damit jede Uhr wenig rechnet.
  const h15 = new Date(letzte.getFullYear(), letzte.getMonth() - (letzte.getDate() < 15 ? 1 : 0), 15, 15, 5).getTime();
  const halb = await lauf(browser, h15, h15, ['rueckblick_halbzeit']);
  const j1 = new Date(erste.getFullYear() + 1, 0, 1, 15, 5).getTime();
  const jahr = await lauf(browser, j1, j1, ['rueckblick_jahr']);
  await browser.close();
  const karten = [...haupt.karten, ...halb.karten, ...jahr.karten];
  fs.mkdirSync(path.dirname(AUS), {recursive:true});
  fs.writeFileSync(AUS, seite(haupt.keys, karten, fr));
  const fehlt = haupt.keys.filter(k => !karten.some(c => c.k === k));
  const fehler = [...haupt.fehler, ...halb.fehler, ...jahr.fehler];
  console.log(`${haupt.keys.length - fehlt.length} von ${haupt.keys.length} Fragen mit Karte → ${path.relative(process.cwd(), AUS)}`);
  if(fehlt.length) console.log('ohne Beispiel: ' + fehlt.join(', '));
  // Jedes Blatt führt dorthin, wovon es erzählt [§C33]; ein Fun Fact nur
  // mit „Schließen“ endet in einer Sackgasse.
  const ohneWeg = karten.filter(c => !(c.weiter || []).length).map(c => c.k);
  if(ohneWeg.length) console.log('ohne Weg weiter: ' + ohneWeg.join(', '));
  if(fehler.length){ console.log('Fehler der Seite:\n' + fehler.slice(0, 5).join('\n')); process.exitCode = 1; }
})();
