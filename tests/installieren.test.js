// Das Fenster „App installieren“ [§C47], mit derselben Datei in beiden Apps:
// welches Gerät was sieht, dass es nach seinem Knopf nie wiederkommt, dass die
// Liga und der Rückblick warten, bis es zu ist, und der Film der Schritte.
// Die gebaute Seite kommt von einem echten Server mit der Attrappe von
// Supabase; das Gerät nennt sich wie ein Telefon (userAgent), und die Uhr
// steht auf einem Montag nach einer Woche mit Partien, damit ein
// Wochenrückblick ansteht. Jede Lage hat ihren eigenen Ursprung, also ihren
// eigenen Speicher; Lagen laufen zu dritt.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  console.log('  Fenster, Gesten und Film brauchen einen Browser.');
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
  const boot = html.search(/_instStart\(\);\s*\nloadAll\(\);/);
  if(boot < 0) throw new Error('Boot-Zeile nicht gefunden');
  return (html.slice(0, boot) + 'window.__K = s => eval(s);\n' + html.slice(boot))
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@2/g, '/attrappe.js')
    .replace(/https:\/\/fonts\.googleapis\.com\/css2\?[^"]*/g, '/schrift.css');
})();

// ── Der Montag nach der letzten vollen Woche ──────────────────────────
const wann = m => new Date(m.played_at || m.created_at).getTime();
const MONTAG = (() => {
  const letzte = new Date(Math.max(...fixtures.matches.map(wann)));
  const d = new Date(letzte.getFullYear(), letzte.getMonth(), letzte.getDate(), 12);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  // Nach dem Dritten: davor ginge der Saison-Rückblick vor.
  for(let i = 0; i < 20; i++, d.setDate(d.getDate() - 7)){
    const n = fixtures.matches.filter(m => wann(m) < d.getTime() - 12 * 36e5 && wann(m) > d.getTime() - 7.5 * 864e5).length;
    if(d.getDate() > 3 && n >= 8) return d.getTime();
  }
  throw new Error('Keine volle Woche in den Fixtures');
})();
const tabellen = {players:fixtures.players, matches:fixtures.matches.filter(m => wann(m) < MONTAG - 12 * 36e5), stories:[],
  seasons:fixtures.seasons.filter(s => s.id < new Date(MONTAG).toISOString().slice(0, 7)),
  config:{id:1, k_factor:32, risk_split:.6, pos_swing:.45, start_elo:0, win_boost:1.12, mov_loss_damp:.5, match_bonus:1.5, low_elo_loss_damp:0}};
const ATTRAPPE = `(() => {
  window.supabase = {createClient:() => {
    const daten = ${JSON.stringify(tabellen)};
    const kette = (t, ops) => new Proxy(function(){}, {
      get(_, p){
        if(p !== 'then') return kette(t, ops.concat(String(p)));
        const schreibt = ops.some(x => ['insert','update','upsert','delete'].includes(x));
        return (ja, nein) => new Promise(w => setTimeout(w, 120)).then(() => ({data:schreibt ? null : structuredClone(daten[t] ?? []), error:null})).then(ja, nein);
      },
      apply(){ return kette(t, ops); } });
    const kanal = () => new Proxy(function(){}, {get(_, p){ return p === 'then' ? undefined : kanal(); }, apply(){ return kanal(); }});
    return {from:t => kette(t, []), channel:kanal, removeChannel(){}, rpc:() => kette('rpc', [])};
  }};
})();`;

const IPHONE = v => `Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/${v} Mobile/15E148 Safari/604.1`;
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36';

(async () => {
  const browser = await chromium.launch();
  // Ein Gerät mit eigenem Speicher. `starte` öffnet die Seite wie ein neues
  // Antippen des Lesezeichens; die Uhr läuft ab Montagmittag weiter.
  const lage = async (name, geraet, fn) => {
    let fassung = 'x';
    const server = http.createServer((req, res) => {
      const p = new URL(req.url, 'http://x').pathname;
      const typ = p === '/' ? 'text/html; charset=utf-8' : p === '/attrappe.js' ? 'text/javascript' : p === '/schrift.css' ? 'text/css' : '';
      if(!typ){ res.writeHead(404); return res.end(); }
      res.writeHead(200, {'Content-Type':typ, 'Cache-Control':'no-store'});
      res.end(p === '/' ? SEITE.replace(/const BUILD_VERSION='[^']*'/, `const BUILD_VERSION='${fassung}'`) : p === '/attrappe.js' ? ATTRAPPE : '');
    });
    await new Promise(ja => server.listen(0, '127.0.0.1', ja));
    const basis = 'http://127.0.0.1:' + server.address().port + '/';
    const ctx = await browser.newContext({viewport:geraet.bild || {width:390, height:760}, userAgent:geraet.ua, hasTouch:!geraet.maus, isMobile:!geraet.maus,
      serviceWorkers:'block', reducedMotion:geraet.ruhig ? 'reduce' : 'no-preference', timezoneId:'Europe/Berlin'});
    await ctx.addInitScript(([montag, alsApp, touch, stumm, gibNach]) => {
      const RD = Date, t0 = performance.now();
      const jetzt = () => montag + performance.now() - t0;
      window.Date = class extends RD { constructor(...a){ a.length ? super(...a) : super(jetzt()); } static now(){ return jetzt(); } };
      if(alsApp){
        const mm = window.matchMedia.bind(window);
        window.matchMedia = q => /display-mode: standalone/.test(q) ? {matches:true, media:q, addEventListener(){}, addListener(){}} : mm(q);
      }
      if(touch) Object.defineProperty(navigator, 'maxTouchPoints', {get:() => touch});
      if(stumm) Storage.prototype.setItem = () => { throw new Error('kein Speicher'); };
      // Der Aufbau der Liga steht 1,7 s als Klasse am Wurzelknoten: gemerkt
      // wird, ob es ihn schon gab, nicht, ob er gerade läuft.
      new MutationObserver(() => { if(document.documentElement.classList.contains('aufbau')) window.__aufbau = true; })
        .observe(document, {attributes:true, subtree:true, attributeFilter:['class']});
      // Die Freigabe des Browsers, wie Chrome sie schickt.
      window.__gib = antwort => {
        const e = new Event('beforeinstallprompt', {cancelable:true});
        e.prompt = () => { window.__gefragt = (window.__gefragt || 0) + 1; return Promise.resolve(); };
        e.userChoice = new Promise(ja => { window.__antwort = () => ja({outcome:antwort || 'accepted'}); });
        window.__vorher = !!document.querySelector('.inst-bg');
        dispatchEvent(e); window.__verhindert = e.defaultPrevented;
      };
      // Beim ersten Start von selbst, mit der Uhr der Seite: von außen
      // geschickt kam sie auf einem ausgelasteten Rechner nach der Frist an.
      // Gezählt ab der geladenen Seite, sonst kam sie dort vor dem Code der App.
      if(gibNach && !localStorage.getItem('gab')){ localStorage.setItem('gab', '1'); addEventListener('DOMContentLoaded', () => setTimeout(() => window.__gib(), gibNach)); }
    }, [MONTAG, !!geraet.alsApp, geraet.touch || 0, !!geraet.stumm, geraet.gibNach || 0]);
    const page = await ctx.newPage(), fehler = [];
    page.on('pageerror', e => fehler.push(e.message)); page.setDefaultTimeout(20000);
    const bis = async (f, ms = 6000) => { const ende = Date.now() + ms; while(Date.now() < ende){ if(await f().catch(() => false)) return true; await warten(40); } return false; };
    const K = s => page.evaluate(x => window.__K(x), s);
    const offen = () => page.evaluate(() => !!document.querySelector('.inst-bg.show'));
    const text = () => page.evaluate(() => [...document.querySelectorAll('.inst-bg.show .inst > *')].map(x => x.innerText).join(' ').replace(/\s+/g, ' ').trim());
    const h = {page, ctx, K, bis, offen, text, fehler,
      starte:async (neu, frage) => { if(neu) fassung = neu; await page.goto(basis + (frage || '')); },
      liga:() => bis(() => page.evaluate(() => !!document.querySelector('#main .rlist')), 15000),
      deckt:() => page.evaluate(() => getComputedStyle(document.getElementById('main')).opacity === '0'),
      rueckblick:() => page.evaluate(() => document.getElementById('sheet').classList.contains('show')),
      merk:() => page.evaluate(() => Object.keys(localStorage).filter(k => /install_stand/.test(k)).map(k => localStorage[k])[0]),
      zu:() => page.click('.inst-bg.show [data-inst=zu]')};
    try { return await fn(h); }
    catch(e){ return [[false, name + ': die Lage lief durch (' + String(e.message).split('\n').slice(0, 9).join(' · ').slice(0, 500) + ')']]; }
    finally { await ctx.close().catch(() => {}); server.closeAllConnections(); server.close(); }
  };

  const LAGEN = [
    // ── Welches Gerät was bekommt ───────────────────────────────────────
    ['Geräte', {ua:'x', maus:true}, async ({K, starte, fehler}) => {
      await starte();
      const soll = {
        [IPHONE('27.0')]:'ios27', [IPHONE('26.2')]:'ios26', [IPHONE('18.5')]:'ios18', [IPHONE('16.6')]:'ios18', [IPHONE('29.0')]:'ios27',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/147.0.0.0 Mobile/15E148 Safari/604.1':'safari',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/150.0 Mobile/15E148 Safari/605.1.15':'safari',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 EdgiOS/147.0 Mobile/15E148 Safari/604.1':'safari',
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0':'safari',
        [ANDROID]:'knopf',
        'Mozilla/5.0 (Linux; Android 16; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36':'samsung',
        'Mozilla/5.0 (Android 16; Mobile; rv:150.0) Gecko/150.0 Firefox/150.0':'menue',
        'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/147.0.0.0 Mobile Safari/537.36':'chrome',
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15':'',
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36':''
      };
      const ist = await K(`JSON.stringify(${JSON.stringify(Object.keys(soll))}.map(u => _instGeraet({userAgent:u})))`).then(JSON.parse);
      const falsch = Object.values(soll).map((s, i) => [s, ist[i], i]).filter(([s, i]) => s !== i);
      return [[!falsch.length, `Jedes von ${ist.length} Geräten wird erkannt, auch eine Fassung von iOS, die es noch nicht gibt` + (falsch.length ? ': ' + JSON.stringify(falsch) : '')],
        [!fehler.length, 'Ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]];
    }],
    ...[['Computer', {ua:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36', maus:true}],
      ['iPad', {ua:'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15', touch:5}],
      ['Als App geöffnet', {ua:IPHONE('27.0'), alsApp:true}]
    ].map(([name, geraet]) => [name, geraet, async ({page, K, starte, liga, offen, deckt, rueckblick, bis, fehler}) => {
      const e = [];
      await starte(); await liga();
      e.push([!await offen() && !await deckt(), name + ': kein Fenster, und die Liga steht sofort']);
      e.push([await bis(rueckblick, 15000), name + ': der Wochenrückblick kommt von selbst wie immer']);
      await K("closeSheet();tab='settings';render();0");
      e.push([await page.evaluate(() => !document.getElementById('instBtn') && !!document.getElementById('expXlsxBtn')), name + ': kein Eintrag in den Einstellungen, es gibt nichts zu installieren']);
      e.push([!fehler.length, name + ': ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }]),

    // ── Das iPhone: erst das Fenster, dann die Liga, dann der Rückblick ──
    ['iPhone', {ua:IPHONE('27.0')}, async ({page, K, starte, liga, offen, deckt, rueckblick, bis, text, merk, zu, fehler}) => {
      const e = [];
      await starte();
      e.push([await bis(offen, 3000), 'iPhone: beim ersten Öffnen steht das Fenster']);
      e.push([/Als App speichern Ohne Adressleiste und Tabs\./.test(await text()) && /Verstanden$/.test(await text()), 'iPhone: Titel, ein Satz, ein Knopf (' + (await text()).slice(0, 60) + ')']);
      await liga(); await warten(2600);
      e.push([await deckt() && !await page.evaluate(() => window.__aufbau), 'iPhone: die Liga dahinter ist noch nicht zu sehen und baut sich nicht auf']);
      e.push([!await rueckblick() && await offen(), 'iPhone: der Rückblick wartet, solange das Fenster steht']);
      e.push([await K('_newsBootGuardUntil=0;_isSheetActive()') && !await page.evaluate(() => document.getElementById('newsToast').classList.contains('show')), 'iPhone: der Hinweis auf neue Stories wartet']);
      // Daneben getippt
      await page.touchscreen.tap(195, 14); await warten(80);
      const gibtNach = await page.evaluate(() => document.querySelector('.inst').classList.contains('inst-fest'));
      await warten(400);
      e.push([await offen() && gibtNach && await merk() === '1.1', 'iPhone: daneben tippen schließt nicht, das Fenster gibt nur kurz nach']);
      e.push([await page.evaluate(() => document.getElementById('app').inert && document.querySelector('.inst').contains(document.activeElement)), 'iPhone: Tastatur und Vorleser bleiben im Fenster']);
      // Der Knopf
      const t0 = Date.now();
      await zu();
      e.push([await bis(() => page.evaluate(() => document.documentElement.classList.contains('aufbau') && !!document.querySelector('#main .bau')), 5000), 'iPhone: nach dem Knopf baut sich die Liga auf']);
      e.push([!await deckt() && !await rueckblick() && !await page.evaluate(() => document.getElementById('app').inert), 'iPhone: dabei ist sie zu sehen und bedienbar, der Rückblick noch nicht da']);
      e.push([await bis(rueckblick, 15000) && Date.now() - t0 > 1700, 'iPhone: danach kommt der Rückblick (' + (Date.now() - t0) + ' ms nach dem Knopf)']);
      e.push([await merk() === 'zu', 'iPhone: das Gerät hat es sich gemerkt']);
      // Nie wieder
      await starte(); await liga(); await warten(900);
      const zweites = await offen() || await deckt();
      await starte('2099.01.01.neu1'); await liga(); await warten(900);
      e.push([!zweites && !await offen() && !await deckt(), 'iPhone: danach kommt es nicht wieder, auch nicht in einer neuen Fassung']);
      // Aus den Einstellungen
      await K("if(document.getElementById('sheet').classList.contains('show'))closeSheet();tab='settings';render();0"); await warten(300);
      await page.click('#instBtn'); await warten(400);
      e.push([await offen() && /Als App speichern/.test(await text()), 'iPhone: aus den Einstellungen lässt es sich wieder öffnen']);
      // Die Zurück-Taste schließt, was oben liegt, und die Einstellungen bleiben.
      await page.goBack(); await warten(400);
      e.push([!await offen() && await K('tab') === 'settings', 'iPhone: zurück schließt das Fenster, die Einstellungen stehen noch']);
      await page.click('#instBtn'); await warten(300); await zu(); await warten(400);
      e.push([await page.evaluate(() => !document.querySelector('.inst-bg')) && await K('tab') === 'settings', 'iPhone: nach dem Knopf bleibt nichts von ihm auf der Seite']);
      e.push([!fehler.length, 'iPhone: ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }],
    ['Weggehen', {ua:IPHONE('26.2')}, async ({starte, offen, bis, merk, page, liga, deckt}) => {
      const da = [];
      for(let i = 0; i < 5; i++){ await starte(); da.push(await bis(offen, i < 3 ? 3000 : 1200)); }
      await liga(); await warten(300);
      const e = [[da.join() === 'true,true,true,false,false' && !await deckt(), 'Wer immer nur weggeht, sieht das Fenster dreimal und dann nicht mehr (' + da.join(', ') + ')']];
      // Die Zurück-Taste ist kein Knopf des Fensters: es darf noch einmal kommen.
      await page.evaluate(() => localStorage.clear());
      await starte(); await bis(offen, 3000); await warten(300);
      await page.goBack().catch(() => {}); await warten(500);
      e.push([!await offen() && await merk() === '1.1' && await bis(async () => !await deckt(), 5000), 'Die Zurück-Taste schließt es beim Start, ohne dass das Gerät es sich merkt']);
      return e;
    }],
    ['Ohne Speicher', {ua:IPHONE('26.2'), stumm:true}, async ({page, K, starte, liga, offen, deckt, warten:_, fehler}) => {
      await starte(); await liga(); await warten(700);
      const still = !await offen() && !await deckt();
      await K("tab='settings';render();0"); await page.click('#instBtn'); await warten(300);
      return [[still && await offen(), 'Merkt sich ein Gerät nichts, kommt es nicht von selbst, steht aber in den Einstellungen'],
        [!fehler.length, 'Ohne Speicher: ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]];
    }],
    ['Anderer Browser', {ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/147.0.0.0 Mobile/15E148 Safari/604.1'}, async ({page, ctx, starte, offen, bis, text, merk}) => {
      const e = [];
      await starte(); await bis(offen, 3000);
      e.push([/^In Safari öffnen Link kopieren, dort einfügen\. Link kopieren Schließen$/.test(await text()), 'Chrome auf dem iPhone: der Weg nach Safari, ohne Film (' + await text() + ')']);
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.click('[data-inst=kopie]'); await warten(200);
      e.push([await page.evaluate(() => navigator.clipboard.readText()) === page.url().split(/[?#]/)[0] && /Kopiert/.test(await text()) && await merk() === 'zu', 'Chrome auf dem iPhone: „Link kopieren“ legt die Adresse in die Zwischenablage']);
      return e;
    }],

    // ── Android: der Knopf, sobald der Browser freigibt ─────────────────
    ['Android', {ua:ANDROID, gibNach:600}, async ({page, K, starte, liga, offen, deckt, bis, text, merk, rueckblick, fehler}) => {
      const e = [];
      await starte();
      e.push([await bis(offen, 5000) && await page.evaluate(() => !window.__vorher && window.__verhindert), 'Android: das Fenster kommt mit der Freigabe des Browsers, dessen eigener Balken nicht']);
      e.push([/^App installieren Ohne Adressleiste und Tabs\. Installieren Nicht jetzt$/.test(await text()), 'Android: ein Knopf, kein Film (' + await text() + ')']);
      await liga(); await warten(300);
      await page.click('[data-inst=los]'); await warten(400);
      e.push([await page.evaluate(() => window.__gefragt) === 1 && await offen() && await deckt(), 'Android: der Knopf öffnet die Frage des Browsers, dahinter bleibt alles stehen']);
      await page.evaluate(() => window.__antwort());
      e.push([await bis(async () => !await offen() && !await deckt(), 5000), 'Android: nach der Antwort ist das Fenster zu und die Liga baut sich auf']);
      e.push([await bis(rueckblick, 15000), 'Android: danach kommt der Rückblick']);
      await page.evaluate(() => dispatchEvent(new Event('appinstalled')));
      await K("closeSheet();tab='settings';render();0");
      e.push([await merk() === 'da' && !await page.evaluate(() => !!document.getElementById('instBtn')), 'Android: ist die App da, fällt der Eintrag in den Einstellungen weg']);
      await starte(); await liga(); await warten(1700);
      e.push([!await offen() && !await deckt(), 'Android: installiert kommt das Fenster nicht wieder']);
      await page.evaluate(() => window.__gib()); await K("tab='settings';render();0");
      e.push([!await offen() && await page.evaluate(() => !!document.getElementById('instBtn')), 'Android: gibt der Browser wieder frei, ist die App gelöscht, und der Eintrag ist zurück']);
      e.push([!fehler.length, 'Android: ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }],
    ['Android ohne Freigabe', {ua:ANDROID}, async ({page, starte, liga, offen, deckt, bis, text, merk, zu}) => {
      const e = [], laengen = [];
      for(let i = 0; i < 2; i++){
        await starte(); await liga(); const t = Date.now();
        await bis(async () => !await deckt(), 4000); laengen.push(Date.now() - t);
        e.push([!await offen(), 'Android ohne Freigabe: beim ' + (i + 1) + '. Öffnen kein Fenster']);
        await page.evaluate(() => window.__gib()); await warten(200);
        e.push([!await offen(), 'Android: kommt die Freigabe zu spät, unterbricht beim ' + (i + 1) + '. Öffnen nichts die Liga']);
      }
      e.push([Math.max(...laengen) < 1700, 'Android ohne Freigabe: die Liga wartet höchstens anderthalb Sekunden (' + laengen.join(', ') + ' ms)']);
      await starte();
      e.push([await bis(offen, 4000) && /^App installieren Ohne Adressleiste und Tabs\. Im Menü auf „Installieren“ Verstanden$/.test(await text()), 'Android ohne Freigabe: beim dritten Öffnen der Weg über das Menü (' + await text() + ')']);
      await page.evaluate(() => window.__gib('dismissed')); await warten(200);
      e.push([/Installieren Nicht jetzt$/.test(await text()), 'Android: kommt die Freigabe dann doch, steht der Knopf da']);
      await zu(); await warten(300);
      e.push([await merk() === 'zu', 'Android: auch „Nicht jetzt“ gilt für immer']);
      return e;
    }],
    ['In einer App', {ua:'Mozilla/5.0 (Linux; Android 16; Pixel 9; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/147.0.0.0 Mobile Safari/537.36'}, async ({starte, offen, bis, text}) => {
      await starte(); await bis(offen, 3000);
      return [[/^In Chrome öffnen Link kopieren, dort einfügen\./.test(await text()), 'Android in einer anderen App: der Weg nach Chrome, dort gibt es kein Menü zum Installieren']];
    }],

    // ── Der Browser von Samsung: hinüber nach Chrome ────────────────────
    ['Samsung', {ua:'Mozilla/5.0 (Linux; Android 16; SM-S931B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/31.0 Chrome/146.0.0.0 Mobile Safari/537.36', bild:{width:320, height:640}, gibNach:300}, async ({page, ctx, starte, liga, offen, deckt, bis, text, merk, zu, fehler}) => {
      const e = [];
      await starte();
      e.push([await bis(offen, 5000) && /^App installieren Ohne Adressleiste und Tabs\. In Chrome öffnen Link kopieren Schließen$/.test(await text()), 'Samsung: der Weg nach Chrome, gleich beim ersten Öffnen (' + await text() + ')']);
      e.push([await bis(() => page.evaluate(() => window.__verhindert), 5000) && /In Chrome öffnen/.test(await text()), 'Samsung: gibt dieser Browser frei, bleibt es bei Chrome, und sein eigener Balken kommt nicht']);
      const weg = await page.getAttribute('[data-inst=chrome]', 'href'), ort = new URL(page.url());
      e.push([weg === `intent://${ort.host}/?app#Intent;scheme=http;package=com.android.chrome;end`, 'Samsung: der Knopf übergibt die Adresse der Liga an Chrome (' + weg + ')']);
      const eng = await page.evaluate(() => { const k = document.querySelector('.inst').getBoundingClientRect();
        return [...document.querySelectorAll('.inst .btn')].filter(b => { const r = b.getBoundingClientRect(); return r.left < k.left + 17 || r.right > k.right - 17 || r.height < 44 || b.scrollWidth > b.clientWidth + 1; }).map(b => b.textContent); });
      e.push([!eng.length, 'Samsung: die drei Knöpfe passen bei 320 px ins Fenster' + (eng.length ? ': ' + eng.join(', ') : '')]);
      await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.click('[data-inst=kopie]'); await warten(200);
      e.push([await page.evaluate(() => navigator.clipboard.readText()) === ort.origin + '/', 'Samsung: „Link kopieren“ kopiert die Adresse ohne Zusatz']);
      // Der Klick selbst, ohne dass der Rechner die fremde Adresse öffnet.
      await page.evaluate(() => { localStorage.setItem(Object.keys(localStorage).find(k => /install_stand/.test(k)), '1.1');
        addEventListener('click', x => { if(x.target.closest('a')){ window.__frei = !x.defaultPrevented; x.preventDefault(); } }); });
      await page.click('[data-inst=chrome]'); await warten(100);
      e.push([await page.evaluate(() => window.__frei) && await merk() === 'zu' && await offen(), 'Samsung: der Knopf lässt den Link laufen, das Fenster bleibt für „Link kopieren“ stehen und kommt nicht wieder']);
      await zu(); await liga();
      e.push([await bis(async () => !await offen() && !await deckt(), 5000), 'Samsung: danach steht die Liga da']);
      e.push([!fehler.length, 'Samsung: ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }],
    ['Nach Chrome geschickt', {ua:ANDROID}, async ({page, starte, liga, offen, bis, text, merk, zu}) => {
      const e = [];
      await starte('', '?app');
      e.push([await bis(offen, 5000) && /Im Menü auf „Installieren“/.test(await text()), 'Nach Chrome geschickt: das Fenster kommt beim ersten Öffnen, auch ohne Freigabe']);
      e.push([!/app/.test(page.url()), 'Nach Chrome geschickt: das Merkmal ist aus der Adresse verschwunden (' + page.url() + ')']);
      await page.evaluate(() => window.__gib()); await warten(200);
      e.push([/Installieren Nicht jetzt$/.test(await text()), 'Nach Chrome geschickt: mit der Freigabe steht der Knopf da']);
      await zu(); await warten(300);
      await page.reload(); await liga(); await warten(1900);
      e.push([!await offen() && await merk() === 'zu', 'Nach Chrome geschickt: beim Neuladen kommt es nicht wieder']);
      await starte('', '?app');
      e.push([await bis(offen, 5000), 'Nach Chrome geschickt: wer es dort schon geschlossen hatte und noch einmal kommt, sieht es wieder']);
      return e;
    }],

    // ── Der Film ────────────────────────────────────────────────────────
    ...['27.0', '26.2', '18.5'].map(v => ['Film ' + v, {ua:IPHONE(v)}, async ({page, K, starte, offen, bis, fehler}) => {
      const e = [], f = s => K('_instFilmLauf.' + s), name = 'iOS ' + v.split('.')[0];
      await starte(); await bis(offen, 3000); await warten(500);
      const takt = await f('takt'), wort = () => page.evaluate(() => document.querySelector('.inst-ton').textContent);
      const steht = async () => { const a = await f('jetzt()'); await warten(260); return await f('jetzt()') === a; };
      const knopf = () => page.evaluate(() => document.querySelector('.inst-halt').getAttribute('aria-label'));
      const n = v === '18.5' ? 4 : 6;
      e.push([await steht() && await f('jetzt()') === takt.ANFANG && await page.evaluate(() => getComputedStyle(document.querySelector('.inst-los')).opacity === '1'), name + ': der Film steht, bis jemand auf Abspielen tippt']);
      e.push([takt.T.length === n + 1 && await wort() === 'Schritt 1: Auf ' + {'27.0':'das Seitenmenü', '26.2':'die drei Punkte', '18.5':'Teilen'}[v] + ' tippen', name + ': ' + n + ' Schritte, der erste nennt das richtige Zeichen (' + await wort() + ')']);
      // Jeder Rahmen liegt auf seinem Ziel, der Finger trifft es.
      const treffer = [];
      for(let i = 0; i < n; i++){
        await K(`_instFilmLauf.stopp();document.querySelector('.fi-iphone').getAnimations({subtree:true}).forEach(a => a.currentTime = ${takt.T[i + 1] - 60});0`);
        treffer.push(await page.evaluate(i => {
          const r = document.querySelectorAll('.fi-rahmen')[i].getBoundingClientRect(), f = document.querySelectorAll('.fi-finger')[i].getBoundingClientRect();
          const ziel = [...document.querySelectorAll('.fi-ziel')].map(z => z.getBoundingClientRect()).some(z => Math.abs(z.left - r.left) < 1.5 && Math.abs(z.top - r.top) < 1.5 && Math.abs(z.width - r.width) < 2 && Math.abs(z.height - r.height) < 2);
          const x = f.left + f.width / 2, y = f.top + f.height / 2, t = document.querySelector('.fi-iphone').getBoundingClientRect();
          return ziel && x > r.left && x < r.right + 2 && y > r.top && y < r.bottom + 2 && r.left >= t.left && r.right <= t.right && r.bottom <= t.bottom;
        }, i));
      }
      e.push([treffer.every(Boolean), name + ': jeder Rahmen liegt auf dem, was man antippt, und der Finger trifft es (' + treffer.join(', ') + ')']);
      if(v === '27.0'){
        const an = async (x, y) => { const b = await page.locator('.inst-buehne').boundingBox(); return [b.x + b.width * x, b.y + b.height * y]; };
        const cdp = await page.context().newCDPSession(page);
        const wisch = async (von, nach, schritte = 6, pause = 12) => {
          const [x0, y] = await an(von, .55), [x1] = await an(nach, .55);
          await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x:x0, y}]});
          for(let i = 1; i <= schritte; i++){ await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:x0 + (x1 - x0) * i / schritte, y}]}); await warten(pause); }
          await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]}); await warten(600);
        };
        await K('_instFilmLauf.stopp();document.querySelectorAll(".inst-striche button")[0].click();0'); await warten(500);
        e.push([!await steht() && await knopf() === 'Anhalten', name + ': ein Strich springt zu seinem Schritt und spielt weiter']);
        await page.touchscreen.tap(...await an(.5, .3)); await warten(60);
        e.push([await steht() && await knopf() === 'Abspielen', name + ': auf das Bild tippen hält an']);
        // Von dem Schritt aus, bei dem er wirklich steht: stockt der Rechner,
        // ist der Film bis zum Tippen schon weiter als beim ersten.
        const vor = +(await wort()).match(/\d+/)[0], beim = async n => new RegExp('^Schritt ' + n + '\\b').test(await wort());
        await wisch(.7, .3);
        e.push([await bis(() => beim(vor + 1), 3000) && await steht(), name + ': nach links wischen zeigt den nächsten Schritt (' + await wort() + ')']);
        await wisch(.3, .7);
        e.push([await bis(() => beim(vor), 3000), name + ': nach rechts den vorigen']);
        await wisch(.5, .46, 3);
        e.push([await beim(vor) && await offen(), name + ': ein kurzer Rutscher bleibt, wo er war']);
        // Bis zum Ende und noch einmal: der letzte Strich springt fast hin.
        await K('document.querySelectorAll(".inst-striche button")[5].click();0');
        e.push([await bis(async () => await knopf() === 'Noch einmal', 6000) && await wort() === 'Fertig' && await steht(), name + ': am Ende steht „Fertig“ und nichts läuft weiter']);
        await page.click('.inst-halt'); await warten(300);
        e.push([await knopf() === 'Anhalten' && /^Schritt 1/.test(await wort()), name + ': dann beginnt er noch einmal von vorn']);
        await K('window.__film = _instFilmLauf;0');
        await page.click('.inst-bg.show [data-inst=zu]'); await warten(400);
        const steht0 = await page.evaluate(() => window.__film.jetzt()); await warten(300);
        e.push([await K('_instFilmLauf === null') && steht0 === await page.evaluate(() => window.__film.jetzt()), name + ': geschlossen läuft nichts von ihm weiter']);
      }
      e.push([!fehler.length, name + ': ohne Seitenfehler' + (fehler.length ? ': ' + fehler[0] : '')]);
      return e;
    }]),
    ['Weniger Bewegung', {ua:IPHONE('27.0'), ruhig:true}, async ({page, K, starte, offen, bis, zu, deckt, liga}) => {
      const e = [], wort = () => page.evaluate(() => document.querySelector('.inst-ton').textContent);
      await starte(); await bis(offen, 3000); await warten(300);
      const a = await wort(); await page.click('.inst-halt'); await warten(80); const b = await wort(), x = await K('_instFilmLauf.jetzt()'); await warten(300);
      e.push([/^Schritt 1/.test(a) && /^Schritt 2/.test(b) && x === await K('_instFilmLauf.jetzt()'), 'Weniger Bewegung: jeder Schritt steht als Bild, der Knopf blättert']);
      await liga(); await zu(); await warten(400);
      e.push([!await deckt(), 'Weniger Bewegung: die Liga steht danach da']);
      return e;
    }],
    // ── Nichts ragt hinaus, auch nicht auf kleinen Telefonen ────────────
    ...[[320, 480], [375, 553], [360, 640]].map(([w, h]) => ['Maß ' + w + ' × ' + h, {ua:IPHONE('18.5'), bild:{width:w, height:h}}, async ({page, starte, offen, bis}) => {
      await starte(); await bis(offen, 3000); await warten(400);
      const m = await page.evaluate(() => {
        const k = document.querySelector('.inst'), r = k.getBoundingClientRect(), b = k.querySelector('.btn').getBoundingClientRect();
        return {ganz:r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, rollt:k.scrollHeight > k.clientHeight + 1, quer:k.scrollWidth > k.clientWidth, knopf:b.bottom <= innerHeight && b.height >= 44};
      });
      return [[m.ganz && !m.rollt && !m.quer && m.knopf, `Bei ${w} × ${h} steht das ganze Fenster im Bild, ohne Scrollen (${JSON.stringify(m)})`]];
    }]),
    // ── Das Manifest: Android verlangt 192 und 512 px, der Kreis Rand ───
    ['Manifest', {ua:'x', maus:true}, async () => {
      const w = path.join(__dirname, '..'), m = JSON.parse(fs.readFileSync(path.join(w, 'manifest.webmanifest'), 'utf8'));
      const mass = f => { const b = fs.readFileSync(path.join(path.dirname(ZIEL), f)); return b.readUInt32BE(16) + 'x' + b.readUInt32BE(20); };
      return [[m.display === 'standalone' && m.start_url === './' && ['192x192 any', '512x512 any', '512x512 maskable'].every(x => m.icons.some(i => i.sizes + ' ' + i.purpose === x)), 'Das Manifest nennt 192 und 512 px und ein Symbol mit Rand'],
        [m.icons.every(i => mass(i.src) === i.sizes), 'Jedes Symbol wird ausgeliefert und hat die Größe, die es nennt']];
    }]
  ];

  const nur = process.env.NUR, reihe = LAGEN.filter(l => !nur || l[0].includes(nur)), ergebnis = new Map();
  await Promise.all(Array.from({length:3}, async () => {
    for(let l; (l = reihe.shift());) ergebnis.set(l[0], await lage(l[0], l[1], l[2]));
  }));
  for(const l of LAGEN) (ergebnis.get(l[0]) || []).forEach(([c, m]) => ok(c, m));
  await browser.close();
  console.log(fails ? `\n${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `\nALLE ${checks} CHECKS BESTANDEN`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
