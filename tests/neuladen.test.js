// Das Neuladen nach einem Update, so wie es auf einem Telefon schiefging
// [§C42]: das Netz ist weg oder schweigt, das Gerät schläft mitten im Laden
// ein, der Zwischenspeicher des Browsers hält noch die alte Seite. Die gebaute
// Seite kommt von einem echten Server mit Service Worker und mit den
// Kopfzeilen von GitHub Pages (`max-age=600`); die Attrappe von Supabase holt
// ihre Tabellen über denselben Weg wie die echte Bibliothek (`global.fetch`),
// damit eine Abfrage hängen kann.
// Jede Lage hat ihren eigenen Server, also ihren eigenen Ursprung, und alle
// laufen zugleich.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  console.log('  Service Worker, Speicher und Neuladen brauchen einen Browser.');
  process.exit(2);
}
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const chromium = require('./browser.js').ladeChromium();
const ZIEL = require('./ziel.js');
const {fixtures} = require('../tools/performance.cjs');

let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg); };
const warten = ms => new Promise(ja => setTimeout(ja, ms));

const SEITE = (() => {
  const html = fs.readFileSync(ZIEL, 'utf8');
  const boot = html.search(/loadAll\(\);\s*\ncheckForUpdate\(\);/);
  if(boot < 0) throw new Error('Boot-Zeile nicht gefunden');
  return (html.slice(0, boot) + 'window.__K = s => eval(s);\n' + html.slice(boot))
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g, '/attrappe.js')
    .replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]*/g, '/schrift.css');
})();
if(/cdn\.jsdelivr\.net|fonts\.googleapis\.com\/css2/.test(SEITE)) throw new Error('Eine fremde Adresse ist übrig');
const SW = fs.readFileSync(path.join(path.dirname(ZIEL), 'sw.js'), 'utf8');
const ALT = (SEITE.match(/const BUILD_VERSION='([^']*)'/) || [])[1], NEU = '2099.01.01.neu1';

const DB = {players:fixtures.players, matches:fixtures.matches, seasons:fixtures.seasons, stories:[],
  config:{id:1, k_factor:32, risk_split:.6, pos_swing:.45, start_elo:0, win_boost:1.12,
    mov_loss_damp:.5, match_bonus:1.5, low_elo_loss_damp:0}};
const ATTRAPPE = `(() => {
  const SCHREIBT = ['insert','update','upsert','delete'];
  window.__schreib = [];
  window.supabase = {createClient:(u, k, o) => {
    const holen = (o && o.global && o.global.fetch) || ((...a) => fetch(...a));
    const kette = (t, ops) => new Proxy(function(){}, {
      get(_, p){
        if(p !== 'then') return kette(t, ops.concat(String(p)));
        if(ops.some(x => SCHREIBT.includes(x))){ window.__schreib.push(t); return ja => Promise.resolve({data:null, error:null}).then(ja); }
        return (ja, nein) => holen(location.origin + '/db/' + t, {method:'GET'})
          .then(async r => { const data = await r.json(); return r.ok ? {data, error:null} : {data:null, error:data}; })
          .then(a => a, e => ({data:null, error:{message:String(e && e.message || e)}})).then(ja, nein);
      },
      apply(){ return kette(t, ops); } });
    const kanal = () => new Proxy(function(){}, {get(_, p){ return p === 'then' ? undefined : kanal(); }, apply(){ return kanal(); }});
    return {from:t => kette(t, []), channel:kanal, removeChannel(){}, rpc:() => kette('rpc', [])};
  }};
})();`;

// `netz` je Weg: 'da', 'weg' (die Verbindung bricht ab) oder 'schweigt' (es
// kommt nie eine Antwort — so sieht es aus, wenn das Telefon beim Laden
// einschläft).
function serverBauen(){
  const z = {fassung:ALT, netz:{seite:'da', db:'da', bibliothek:'da'}, anfragen:[]};
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x'), p = url.pathname, modus = req.headers['sec-fetch-mode'] || '';
    const weg = p === '/db/stories' && z.netz.stories ? 'stories' : p.startsWith('/db/') ? 'db' : p === '/attrappe.js' ? 'bibliothek' : p === '/' ? 'seite' : '';
    const eintrag = {p, cb:url.searchParams.has('_cb'), modus, t:Date.now(), body:false};
    z.anfragen.push(eintrag);
    if(p === '/' && modus === 'navigate' && z.netz.neuladen === 'schweigt') return;
    if(weg && z.netz[weg] === 'weg') return req.socket.destroy();
    if(weg && z.netz[weg] === 'fehler'){ res.writeHead(500, {'Access-Control-Allow-Origin':'*'}); return res.end('{"message":"kaputt"}'); }
    if(weg && z.netz[weg] === 'schweigt') return;
    const kopf = {'Cache-Control':'max-age=600'};
    if(p.startsWith('/db/')){ res.writeHead(200, {'Content-Type':'application/json', 'Cache-Control':'no-store'}); return res.end(JSON.stringify(DB[p.slice(4)] || [])); }
    if(weg === 'bibliothek'){ res.writeHead(200, {'Content-Type':'text/javascript', 'Cache-Control':'no-store'}); return res.end(ATTRAPPE); }
    if(p === '/schrift.css'){ res.writeHead(200, {'Content-Type':'text/css', ...kopf}); return res.end(''); }
    if(p === '/icon.png'){ res.writeHead(200, {'Content-Type':'image/png', ...kopf}); return res.end('x'); }
    if(p === '/sw.js'){ res.writeHead(200, {'Content-Type':'text/javascript', ...kopf});
      return res.end(SW.replace(/const SW_FASSUNG = '[^']*';/, `const SW_FASSUNG = '${z.fassung}';`)); }
    if(p !== '/'){ res.writeHead(404); return res.end(); }
    const etag = '"' + z.fassung + '"';
    if(req.headers['if-none-match'] === etag){ res.writeHead(304, {ETag:etag, ...kopf}); return res.end(); }
    eintrag.body = true;
    res.writeHead(200, {'Content-Type':'text/html; charset=utf-8', ETag:etag, ...kopf});
    res.end(SEITE.replace(/const BUILD_VERSION='[^']*'/, `const BUILD_VERSION='${z.fassung}'`));
  });
  return new Promise(ja => server.listen(0, '127.0.0.1', () => { z.server = server; z.basis = 'http://127.0.0.1:' + server.address().port + '/'; ja(z); }));
}

(async () => {
  const browser = await chromium.launch();
  // Ein Telefon, auf dem die Liga schon einmal stand: Service Worker aktiv,
  // Stand gespeichert, ein Start aus dem Topf hinter sich.
  const lage = async (fn, ohneSw) => {
    const z = await serverBauen(), ctx = await browser.newContext({viewport:{width:390, height:844}, timezoneId:'Europe/Berlin',
      serviceWorkers:ohneSw ? 'block' : 'allow'});
    const page = await ctx.newPage(), fehler = [];
    page.on('pageerror', e => fehler.push(e.message));
    await page.addInitScript(() => {
      // Der Hintergrund: `__weg(true)` und zurück, wie das Telefon ihn meldet.
      let weg = false;
      Object.defineProperty(document, 'hidden', {configurable:true, get:() => weg});
      window.__weg = w => { weg = w; document.dispatchEvent(new Event('visibilitychange')); };
      window.__dok = Math.random();
    });
    const steht = (ms = 9000) => page.waitForFunction(() => document.querySelector('#main .rlist'), null, {timeout:ms, polling:50}).then(() => true, () => false);
    const fassung = () => page.evaluate(() => window.__K ? window.__K('BUILD_VERSION') : '').catch(() => '');
    const bis = async (f, ms) => { const ende = Date.now() + ms; while(Date.now() < ende){ if(await f().catch(() => false)) return true; await warten(60); } return false; };
    const verbunden = (ms) => bis(() => page.evaluate(() => document.getElementById('connDot').className.includes('ok')), ms);
    const ruhig = () => bis(() => page.evaluate(() => window.__K('!_updErster && !_loadAllPromise && !_newsAutoSyncRunning')), 25000);
    const K = s => page.evaluate(x => window.__K(x), s);
    // So lange war die App im Hintergrund.
    const weg = s => K('try{ _wegSeit = Date.now() - ' + s * 1000 + '; }catch(e){}');
    try {
      await page.goto(z.basis); await steht(20000); await verbunden(9000);
      if(!ohneSw) await page.evaluate(() => navigator.serviceWorker.ready);
      await ruhig(); await warten(400);
      await page.goto(z.basis); await steht(20000); await verbunden(9000); await ruhig(); await warten(400);
      // Eine Seite, die im Neuladen hängt, beantwortet nichts mehr: dann ist
      // die Lage nach einer Minute rot, statt den Lauf festzuhalten.
      return await Promise.race([warten(60000).then(() => [[false, 'Die App antwortet nach einer Minute nicht']]), fn({z, ctx, weg, page, steht, fassung, bis, verbunden, ruhig, K, fehler})]);
    } catch(e){ return [[false, 'Die Lage lief durch: ' + String(e.message).split('\n')[0]]]; }
    finally { await ctx.close().catch(() => {}); z.server.closeAllConnections(); z.server.close(); }
  };

  const LAGEN = [
    // ── Das Netz schweigt, sobald die neue Seite kommen soll ────────────
    ['Neuladen ohne Netz', async ({z, weg, page, steht, fassung, bis, verbunden, ruhig, K, fehler}) => {
      const e = [];
      // Der Check erreicht das Netz noch, das Neuladen danach nicht mehr.
      z.fassung = NEU; z.anfragen.length = 0;
      z.netz.neuladen = z.netz.db = 'schweigt';
      const t = Date.now();
      await K('checkForUpdate();0');
      e.push([await bis(async () => await fassung() === NEU, 9000), 'Die neue Fassung läuft, auch wenn das Netz beim Neuladen schweigt (' + (Date.now() - t) + ' ms)']);
      e.push([z.anfragen.filter(a => a.p === '/' && a.modus === 'navigate').length === 0, 'Das Neuladen nach einem Update fragt nicht noch einmal nach der Seite']);
      e.push([await steht(4000), 'Die Liga steht sofort, aus den gespeicherten Partien der alten Fassung']);
      e.push([await page.evaluate(() => !document.getElementById('connDot').className.includes('ok')), 'Solange die Datenbank schweigt, steht nicht „verbunden“']);
      // Das Telefon war kurz weg: die Abfragen von vorher antworten nie mehr.
      z.netz.neuladen = z.netz.db = 'da';
      await page.evaluate(() => window.__weg(true)); await weg(20);
      await page.evaluate(() => window.__weg(false));
      e.push([await verbunden(4000), 'Beim Zurückkommen fragt die App neu, statt auf die alten Abfragen zu warten']);
      e.push([!fehler.length, 'Ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }],
    // ── Der Zwischenspeicher des Browsers hält noch die alte Seite ──────
    ['Alte Seite im Zwischenspeicher', async ({z, page, steht, fassung, bis, ruhig, K}) => {
      const e = [];
      z.fassung = NEU;
      await K('checkForUpdate();0');
      e.push([await bis(async () => await fassung() === NEU, 9000), 'Die neue Fassung lädt von selbst']);
      const hinweis = await bis(() => page.evaluate(() => /App aktualisiert/.test((document.querySelector('.toast.show') || {}).textContent || '')), 5000);
      e.push([hinweis, 'Danach steht kurz „App aktualisiert“']);
      const laufen = [];
      for(let i = 0; i < 3; i++){
        await ruhig(); await warten(900);
        await page.goto(z.basis); await steht();
        laufen.push(await fassung());
      }
      e.push([laufen.every(f => f === NEU), 'Jeder Start danach zeigt die neue Fassung, keiner die alte (' + laufen.map(f => f === NEU ? 'neu' : 'alt').join(', ') + ')']);
      const toepfe = await page.evaluate(() => caches.keys());
      e.push([toepfe.filter(n => /-seite-/.test(n)).length === 1, 'Vom Alten bleibt nichts auf dem Gerät liegen (' + toepfe.join(', ') + ')']);
      return e;
    }],
    // ── Im Hintergrund lädt nichts, beim Zurückkommen schon ─────────────
    ['Hintergrund', async ({z, weg, page, steht, fassung, bis, ruhig, K}) => {
      const e = [];
      const dok = () => page.evaluate(() => window.__dok);
      const blatt = () => K('showPlayer(players[0].id);0').then(() => bis(() => page.evaluate(() => document.getElementById('sheet').classList.contains('show')), 4000));
      await blatt(); await warten(600);
      z.fassung = NEU;
      const vorher = await dok();
      await K('checkForUpdate();0');
      await bis(() => K('!!_updNeu'), 6000);
      await page.evaluate(() => window.__weg(true)); await warten(2500);
      e.push([await dok() === vorher && await fassung() === ALT, 'Im Hintergrund lädt die App nicht neu: dort legt das Telefon sie mitten im Laden schlafen']);
      await page.evaluate(() => window.__weg(false)); await warten(1500);
      e.push([await dok() === vorher, 'Wer nach ein paar Sekunden zurückkommt, liest auf seinem Blatt weiter']);
      await page.evaluate(() => window.__weg(true)); await weg(90);
      await page.evaluate(() => window.__weg(false));
      e.push([await bis(async () => await fassung() === NEU, 6000), 'Nach einer Minute Pause lädt sie beim Zurückkommen, auch über einem Blatt']);
      return e;
    }],
    ['Eingabe', async ({z, weg, page, fassung, bis, K}) => {
      const e = [];
      await K("tab='match';render();0");
      z.fassung = NEU;
      await K('checkForUpdate();0');
      await bis(() => K('!!_updNeu'), 6000);
      await page.evaluate(() => window.__weg(true)); await weg(90);
      await page.evaluate(() => window.__weg(false)); await warten(2500);
      e.push([await fassung() === ALT, 'Über einer Eingabe wartet die neue Fassung auch nach einer Pause']);
      await K("_updBereitlegen('<!DOCTYPE html><html><body>halb', 'halb')");
      e.push([!(await page.evaluate(() => caches.keys())).some(n => /-seite-halb$/.test(n)), 'Eine halb geladene Seite legt die App nicht hin']);
      return e;
    }],
    // ── Ohne Speicher (ein privates Fenster) lädt sie aus dem Netz ──────
    ['Ohne Service Worker', async ({z, ctx, page, steht, fassung, bis, K}) => {
      const e = [], vorher = await page.evaluate(() => window.__dok);
      await K('showPlayer(players[0].id);0'); await warten(600);
      z.fassung = NEU;
      await K('checkForUpdate();0');
      await bis(() => K('!!_updNeu'), 12000);
      await ctx.setOffline(true);
      await K('closeSheet();0'); await K('_updBeruehrt = -1;_updVersuchen();0'); await warten(2600);
      e.push([await page.evaluate(() => window.__dok).catch(() => 0) === vorher, 'Ohne Speicher und ohne Netz lädt die App nicht neu, statt auf einer leeren Seite zu enden']);
      await ctx.setOffline(false);
      e.push([await bis(async () => await fassung() === NEU, 6000), 'Ist das Netz wieder da, lädt sie von selbst']);
      return e;
    }, true],
    // ── Der Knopf „Neu laden“ ───────────────────────────────────────────
    ['Neu laden, Netz weg', async ({z, page, steht, bis, K}) => {
      z.netz.seite = 'weg';
      const vorher = await page.evaluate(() => window.__dok);
      await K('setTimeout(forceReload, 50);0').catch(() => {});
      await bis(async () => await page.evaluate(() => window.__dok) !== vorher, 9000);
      return [[await steht(6000), '„Neu laden“ ohne Netz zeigt die Liga und keine leere Seite']];
    }],
    ['Neu laden, Netz schweigt', async ({z, page, steht, bis, K}) => {
      z.netz.seite = 'schweigt'; z.anfragen.length = 0;
      const vorher = await page.evaluate(() => window.__dok);
      const t = Date.now();
      await K('setTimeout(forceReload, 50);0').catch(() => {});
      const neu = await bis(async () => await page.evaluate(() => window.__dok) !== vorher, 12000);
      const ms = Date.now() - t;
      return [[neu && await steht(6000), '„Neu laden“ wartet auf ein schweigendes Netz nur kurz (' + ms + ' ms)'],
        [z.anfragen.some(a => a.p === '/' && a.modus === 'navigate'), '„Neu laden“ fragt zuerst das Netz']];
    }],
    // ── Eine Abfrage, die nie antwortet ─────────────────────────────────
    ['Datenbank schweigt', async ({z, page, steht, verbunden, K}) => {
      const e = [];
      z.netz.db = 'schweigt'; z.anfragen.length = 0;
      await page.goto(z.basis); await steht();
      await warten(1500);
      z.netz.db = 'da';
      e.push([await verbunden(26000), 'Eine Abfrage, die nie antwortet, hält die App nicht fest: sie fragt von selbst noch einmal']);
      return e;
    }],
    // ── Abrufe scheitern, während die Liga dasteht ──────────────────────
    ['Abruf scheitert', async ({z, page, bis, verbunden, K}) => {
      const e = [];
      await verbunden(8000);
      await K('globalThis.__meld = []; const _t = toast; toast = (...a) => { globalThis.__meld.push(a[0]); return _t(...a); }; 0');
      z.netz.db = 'fehler';
      await K('_tickDaten(); 0');
      const zweimal = await bis(() => K('_ladeFehler >= 2'), 15000);
      e.push([zweimal && await page.evaluate(() => !!document.querySelector('#main .rlist') && !/Konnte nicht laden/.test(document.getElementById('main').textContent)),
        'Scheitert ein Abruf, auch mehrmals, bleibt die Liga stehen']);
      e.push([(await page.evaluate(() => window.__meld)).filter(t => t === 'Konnte nicht laden.').length === 1, 'Gemeldet wird nur der erste Fehlschlag']);
      z.netz.db = 'da';
      e.push([await verbunden(12000), 'Der nächste Versuch kommt von selbst']);
      return e;
    }],
    // ── Der Bestand der Stories ist nicht zu lesen ──────────────────────
    // Ein Telefon der Liga, das schreiben darf, am Abend des letzten Spieltags.
    ['Bestand unbekannt', async ({z, ctx, bis}) => {
      const e = [], page = await ctx.newPage(), K = s => page.evaluate(x => window.__K(x), s);
      const letzte = Math.max(...fixtures.matches.map(m => new Date(m.played_at || m.created_at).getTime()));
      await page.addInitScript(jetzt => {
        Object.defineProperty(Navigator.prototype, 'webdriver', {get:() => false});
        const RD = Date; window.Date = class extends RD{ constructor(...a){ a.length ? super(...a) : super(jetzt); } static now(){ return jetzt; } };
      }, letzte + 3600000);
      z.netz.stories = 'weg';
      await page.goto(z.basis);
      const fertig = () => bis(() => K('!_loadAllPromise && !_newsAutoSyncRunning && !!_lastLoadFingerprint'), 25000);
      await fertig();
      const schreib = () => page.evaluate(() => window.__schreib.filter(t => t === 'stories').length);
      e.push([await schreib() === 0 && await K('_cache._stories.length') > 0, 'Ist der Bestand der Stories nicht zu lesen, zeigt das Gerät seine, veröffentlicht aber keine']);
      e.push([await K('!!_newsAutoSyncTimer'), 'Der Abgleich versucht es danach im Takt wieder']);
      z.netz.stories = 'da';
      await K('_newsAutoSyncTick()'); await fertig();
      e.push([await schreib() > 0, 'Mit dem Bestand veröffentlicht es sie']);
      return e;
    }],
    // ── Die Bibliothek kommt nicht ──────────────────────────────────────
    ['Bibliothek fehlt', async ({z, page, steht, bis}) => {
      const e = [];
      z.netz.bibliothek = 'weg';
      await page.goto(z.basis);
      e.push([await bis(() => page.evaluate(() => /Keine Verbindung/.test(document.getElementById('main').textContent) && !!document.querySelector('#main button')), 6000),
        'Fehlt die Bibliothek der Datenbank, sagt die App es und bietet „Neu laden“ an']);
      z.netz.bibliothek = 'da';
      await page.evaluate(() => { window.__weg(true); window.__weg(false); });
      e.push([await steht(9000), 'Beim Zurückkommen lädt sie dann von selbst']);
      return e;
    }],
  ];
  const nur = process.env.LAGE, reihe = LAGEN.filter(l => !nur || l[0].includes(nur)), antworten = new Map();
  await Promise.all([0, 1, 2].map(async () => { while(reihe.length){ const [name, fn, ohneSw] = reihe.shift(); antworten.set(name, await lage(fn, ohneSw)); } }));
  LAGEN.forEach(([name]) => { if(!antworten.has(name)) return; console.log('── ' + name); antworten.get(name).forEach(([c, m]) => ok(c, m)); });
  await browser.close();
  console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
  process.exit(fails ? 1 : 0);
})();
