// §4.1b — DAS ZEICHEN, im echten Browser nachgemessen.
//
// Die beiden Aussagen am Avatar sind Geometrie, und Geometrie kann man nicht
// durch Lesen prüfen: ob die Flamme in ihrer Zeile bleibt, hängt an der Box
// in 15-zeichen.css, am Deckel ZN_SPITZE in 09c-zeichen.js UND am
// Innenabstand von .rrow in 02-ranking.css. Drei Dateien, eine Zusage —
// deshalb wird hier gerendert und gemessen, nicht behauptet.
//
// Was geprüft wird:
//   1. Alle drei Stufen entstehen und sind als Stop-Motion aufgebaut
//   2. Die Flamme bleibt in ihrer Ranglistenzeile — oben, unten, seitlich
//   3. Die Stufen sind der Größe nach getrennt (sonst sagen sie nichts)
//   4. Das Titelband bleibt in der Zeile
//   5. Die drei Metalle stehen an Platz 1, 2, 3
const fs = require('fs');
const chromium = require('./browser.js').ladeChromium();
if(!chromium){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  console.log('  Das Zeichen ist Geometrie; sie lässt sich nur gerendert messen.');
  console.log('  Lokal: npm install --no-save playwright-core');
  process.exit(2);
}

const html = fs.readFileSync(require('./ziel.js'), 'utf8');
const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
let m, blocks = [];
while ((m = re.exec(html))) blocks.push(m[1]);
blocks.sort((a, b) => b.length - a.length);
let code = blocks[0].replace(/loadAll\(\);\s*\ncheckForUpdate\(\);/, '/*t*/');
const lc = code.lastIndexOf('})();');
code = code.slice(0, lc) + '\nwindow.__k = {eval: c => eval(c)};\n' + code.slice(lc);

// Die Maße hängen am CSS der App — ohne die <style>-Blöcke misst man ein
// Dokument ohne Layout und bekommt grüne Haken für nichts.
// Nur aus dem Kopf: weiter unten steht <styleSheet> in einer JS-Zeichenkette
// (der XLSX-Export), und ein gieriges <style[^>]*> greift auch das ab.
// UND: erst die HTML-Kommentare weg. Ganz oben steht ein Banner, das die
// Dateistruktur beschreibt und dabei den Text „<style>(CSS)" enthält. Wer
// darauf greift, bekommt ein CSS, das mit Banner-Müll beginnt — der Parser
// sucht dann die erste { und findet die von :root, verwirft deren Rumpf als
// kaputte Regel und damit sämtliche Design-Tokens. Alles rendert farblos,
// aber der Test wird grün, weil Maße davon nicht abhängen.
const kopf = html.slice(0, html.indexOf('</head>')).replace(/<!--[\s\S]*?-->/g, '');
const styles = (kopf.match(/<style[^>]*>[\s\S]*?<\/style>/gi) || []).join('\n');

const BOOT = `
(function(){
  const stub = () => new Proxy(function(){}, {get(_,p){return p==='then'?undefined:stub()}, apply(){return stub()}});
  window.supabase = {createClient: () => ({from: () => stub(), channel: () => stub(), removeChannel(){}, rpc: () => stub()})};
  window.fetch = () => new Promise(()=>{});
  window.setInterval = () => 0;
})();
`;

let fails = 0, checks = 0;
const ok = (c, msg, det) => {
  checks++; if(!c) fails++;
  console.log((c ? '  ok  ' : '  FAIL') + '  ' + msg + (!c && det ? ' → ' + det : ''));
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({viewport: {width: 360, height: 1200}});
  const errors = [];
  page.on('pageerror', e => errors.push(String(e.stack || e)));
  // Der Rumpf beginnt beim ERSTEN <body> nach dem Kopf; weiter unten steht
  // '<body' noch einmal in einer JS-Zeichenkette.
  const bodyStart = html.indexOf('<body', html.indexOf('</head>'));
  const bodyHtml = html.slice(bodyStart, html.indexOf('<script', bodyStart))
    .replace(/<script[\s\S]*?<\/script>/gi, '');
  await page.setContent('<!doctype html><html><head><meta charset="utf-8">' + styles
    + '</head>' + bodyHtml + '</body></html>');
  ok(styles.length > 10000, 'die Stile der App sind geladen', styles.length + ' Zeichen');
  await page.addScriptTag({content: BOOT});
  await page.addScriptTag({content: code});
  ok(errors.length === 0, 'Skript lädt ohne Fehler', errors[0]);

  // ── Der Reif wird gerechnet, nicht gesucht ──────────────────────────
  // Das Wappen steht in einer Liste vielfach und ist deshalb ein `<use>`
  // auf ein Symbol im Topf [§C30]: 648 der 713 Kilobyte des News-Feeds
  // waren 76 Kopien derselben Zeichnung. Der Inhalt liegt damit im Symbol,
  // und `querySelectorAll` erreicht ihn aus der Instanz nicht mehr — der
  // Reif (`circle r=40`), an dem hier jede Geometrie hängt, war so nicht
  // mehr zu finden. Er ist aber vollständig bestimmt: die Instanz trägt ihre
  // echte Box und ihre viewBox, und `xMidYMid meet` sagt, wie das eine ins
  // andere fällt. Gemessen bleibt damit die GERENDERTE Lage.
  await page.evaluate(() => {
    window._reifBox = (wrap) => {
      const svg = wrap.querySelector('svg.ins');
      if(!svg) return null;
      const b = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      if(!vb || !vb.width || !b.width) return null;
      const s = Math.min(b.width / vb.width, b.height / vb.height);
      const ox = b.left + (b.width - vb.width * s) / 2 - vb.x * s;
      const oy = b.top + (b.height - vb.height * s) / 2 - vb.y * s;
      const R = 40, C = 50;                       // INS_R, Mitte der Zeichnung
      return {left: ox + (C - R) * s, top: oy + (C - R) * s,
              right: ox + (C + R) * s, bottom: oy + (C + R) * s,
              width: 2 * R * s, height: 2 * R * s};
    };
    // Der Topf mit Verläufen und Symbolen steht in der App AUSSERHALB von
    // `#app` und des Blatts und wird von keinem `render()` mitgenommen
    // [§C30]. Diese Suite baut ihre Seiten dagegen mit `body.innerHTML =`
    // und riss ihn damit heraus: das Wappen blieb als Verweis auf ein
    // Symbol zurück, das es nicht mehr gab, und zeichnete nichts.
    window.__topf = document.getElementById('insDefs');
    window._topfRetten = () => {
      const t = window.__topf;
      if(!t) return;
      document.querySelectorAll('#insDefs').forEach(x => { if(x !== t) x.remove(); });
      if(!t.isConnected) document.body.appendChild(t);
    };
  });
  // Die Gegenprobe zum Helfer: dasselbe Wappen einmal als Verweis und einmal
  // mit vollem Markup. Der gerechnete Reif muss den gezeichneten treffen.
  const reifProbe = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const av = '<span class="av">AB</span>';
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px">'
      + '<div class="rlist"><div class="rrow" id="rA">'
      + K('insAvWrap("zn-test", ' + JSON.stringify(av) + ', {px:52, feuer:0, titel:0})')
      + '</div><div class="rrow" id="rB"><span class="rav zn" style="--rav:52px">'
      + K('insigniumSvg("zn-test", {band:false})') + av + '</span></div></div></main></div>';
    window._topfRetten();
    const a = window._reifBox(document.getElementById('rA'));
    const voll = document.getElementById('rB');
    // Das Zeichen ist eine Zeichnung als Bild [§C30]: der Reif liegt in ihr,
    // mittig, und misst 2 · INS_R von INS_BILD_KANTE seiner Kante. Daraus folgt, wo er
    // gezeichnet ist — gemessen am gerenderten <image>.
    let echt = null;
    // Die Zeichnung ist eine Vektorgruppe auf 1000 × 1000, verschoben und
    // verkleinert [§C30]. Ihre Bildschirmmatrix sagt, wo der Reif landet.
    const g = voll.querySelector('svg.ins g[transform]');
    if(g){
      const m = g.getScreenCTM(), k = K('INS_BILD_KANTE'), halb = 40 * 1000 / k;
      echt = {left: m.a * (500 - halb) + m.e, top: m.d * (500 - halb) + m.f, width: m.a * 2 * halb};
    }
    const b = window._reifBox(voll);
    return {a, echt: echt && {left:echt.left, top:echt.top, width:echt.width}, b,
            verweis: !!document.querySelector('#rA use'),
            symbole: document.querySelectorAll('#insDefs defs > g[id]').length};
  });
  ok(reifProbe.verweis, 'das Wappen in der Liste ist ein Verweis',
     JSON.stringify(reifProbe).slice(0, 160));
  ok(reifProbe.symbole >= 1, 'die Zeichnung steht als Gruppe im Topf',
     String(reifProbe.symbole));
  ok(reifProbe.echt && reifProbe.b
     && Math.abs(reifProbe.b.left - reifProbe.echt.left) < 1.5
     && Math.abs(reifProbe.b.top - reifProbe.echt.top) < 1.5
     && Math.abs(reifProbe.b.width - reifProbe.echt.width) < 1.5,
     'der gerechnete Reif trifft den gezeichneten',
     JSON.stringify({gerechnet: reifProbe.b, gezeichnet: reifProbe.echt}));

  // ── Der Verweis zeichnet dort, wo das volle Markup zeichnet ─────────
  //    Die BOX des `<svg class="ins">` ist in beiden Fassungen dieselbe, die
  //    Zeichnung darin war es nicht: als `<symbol>` eröffnete der Verweis ein
  //    ZWEITES Koordinatensystem — das äussere `<svg>` trägt
  //    `viewBox="-22 -22 144 144"`, das `<use>` setzte darin einen Viewport
  //    bei (0,0), und der ganze Reif sass 22 von 144 Einheiten weiter unten
  //    rechts. Auf einer 52-px-Kachel sind das 8 px: das Gesicht stand oben
  //    links, der Reif unten rechts, und zwar auf JEDER Seite der App.
  //    Gemessen wird deshalb die Lage des INHALTS, nicht die der Hülle.
  const lage = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const av = '<span class="av">AB</span>';
    document.body.innerHTML = '<div id="app"><main><div class="rlist">'
      + '<div class="rrow"><span class="rav zn" id="lA" style="--rav:52px">'
      +   K('insigniumRef("zn-test", {band:false})') + av + '</span></div>'
      + '<div class="rrow"><span class="rav zn" id="lB" style="--rav:52px">'
      +   K('insigniumSvg("zn-test", {band:false})') + av + '</span></div>'
      + '</div></main></div>';
    window._topfRetten();
    const box = (sel) => {
      const el = document.querySelector(sel + ' > svg.ins');
      if(!el) return null;
      let b = null;
      el.querySelectorAll('circle,path,ellipse,rect,use,image').forEach(n => {
        let x; try { x = n.getBoundingClientRect(); } catch(e){ return; }
        if(!x || !x.width) return;
        b = b ? {l:Math.min(b.l, x.left), t:Math.min(b.t, x.top),
                 r:Math.max(b.r, x.right), u:Math.max(b.u, x.bottom)}
              : {l:x.left, t:x.top, r:x.right, u:x.bottom};
      });
      const s = el.getBoundingClientRect();
      return b ? {l:+(b.l - s.left).toFixed(1), t:+(b.t - s.top).toFixed(1),
                  w:+(b.r - b.l).toFixed(1), h:+(b.u - b.t).toFixed(1)} : null;
    };
    return {verweis: box('#lA'), voll: box('#lB'),
            use: !!document.querySelector('#lA use')};
  });
  ok(lage.use, 'die Probe zeichnet wirklich einen Verweis');
  ok(lage.verweis && lage.voll
     && Math.abs(lage.verweis.l - lage.voll.l) < 0.6
     && Math.abs(lage.verweis.t - lage.voll.t) < 0.6
     && Math.abs(lage.verweis.w - lage.voll.w) < 0.6
     && Math.abs(lage.verweis.h - lage.voll.h) < 0.6,
     'der Verweis zeichnet an derselben Stelle wie das volle Markup',
     JSON.stringify(lage));

  const K = async src => page.evaluate(s => window.__k.eval(s), src);

  console.log('\n═══ 1. DIE DREI STUFEN ═══');
  const bau = await K(`ZN_FEUER.map(s => s ? {
    bilder: s.split('class="zf ').length - 1,
    kerne:  s.split('class="zf zk ').length - 1,
    box:    s.indexOf('class="zn-fx"') >= 0
  } : null)`);
  ok(bau.length === 4 && bau[0] === null, 'Stufe 0 zeichnet nichts');
  // bilder zählt Hüllen UND Kerne, kerne nur die Kerne — je Bild eines von beiden.
  ok(bau[1] && bau[1].bilder === 4 && bau[1].kerne === 2, 'Stufe 1: zwei Bilder, je Hülle und Kern',
     JSON.stringify(bau[1]));
  ok(bau[2] && bau[2].bilder === 4 && bau[2].kerne === 2, 'Stufe 2: zwei Bilder, je Hülle und Kern',
     JSON.stringify(bau[2]));
  ok(bau[3] && bau[3].bilder === 6 && bau[3].kerne === 3, 'Stufe 3: drei Bilder, je Hülle und Kern',
     JSON.stringify(bau[3]));

  // Dieselbe Stufe muss bei jedem Aufruf dasselbe Bild liefern — sonst
  // flackert eine Zeile bei jedem Neuzeichnen anders.
  const gleich = await K(`_znBild(ZN_GEO_ZEILE,3,1,0) === _znBild(ZN_GEO_ZEILE,3,1,0)
    && _znBild(ZN_GEO_PROFIL,2,0,0) === _znBild(ZN_GEO_PROFIL,2,0,0)`);
  ok(gleich, 'die Bilder sind deterministisch (kein Math.random)');
  const verschieden = await K(`_znBild(ZN_GEO_ZEILE,3,0,0) !== _znBild(ZN_GEO_ZEILE,3,1,0)`);
  ok(verschieden, 'aufeinanderfolgende Bilder unterscheiden sich');

  console.log('\n═══ 1b. WER GEMEINT IST ═══');
  // Der Genannte eines Fun-Fact-Bilds ist hell [§C33]: „Jannik steht in der
  // Abwehr neu auf Platz 3" zeigte Leon am deutlichsten, denn der Erste trug
  // das größte Gesicht und Jannik nur einen Ring im Grau der Karte.
  const wer = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`window.__werAlt = players; players = ['Leon','Leo','Jannik','Julian'].map((name, i) => ({id:'wer-' + i, name,
      hidden:false, elo:0, atk:.5, avatar_id:null})); invalidateCache(); 0`);
    const html = K(`_faktBild({id:'wer', dataRef:{type:'ambient', sub:'positionen_spitze', bild:{f:'stange', pos:'def', hl:['wer-2'],
      pd:[{p:'wer-0', t:90}, {p:'wer-1', t:70}, {p:'wer-2', t:60}, {p:'wer-3', t:50}]}}}, false)`) || '';
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px"><div class="nf-card nf-s-fakt" style="width:360px">'
      + html + '</div></main></div>';
    const zeilen = [...document.querySelectorAll('.ff-fd-p')].map(p => { const av = p.querySelector('.av'), nm = p.querySelector('.ff-nm');
      const st = getComputedStyle(av);
      return {hl:p.classList.contains('hl'), op:Number(st.opacity), ring:/rgba\(255, 255, 255, 0\.8/.test(st.boxShadow),
        gewicht:Number(getComputedStyle(nm).fontWeight)}; });
    K(`players = window.__werAlt; invalidateCache(); 0`);
    return zeilen;
  });
  const werHl = wer.filter(z => z.hl), werRest = wer.filter(z => !z.hl);
  ok(wer.length === 4 && werHl.length === 1 && werHl[0].op === 1 && werHl[0].ring && werHl[0].gewicht >= 700
     && werRest.every(z => z.op < .8 && !z.ring),
     'im Bild trägt der Genannte einen hellen Ring und den vollen Namen, die übrigen Gesichter treten zurück', JSON.stringify(wer));

  // Auch was im Bild zu ihm gehört, ist hell: in der Formkurve lief die
  // Linie von Henry im Grau der Fun-Fact-Karte und war kaum heller als die
  // übrigen. Ein Impuls zeigt einmal auf ihn und endet von selbst [§C43].
  const linie = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    K(`window.__werAlt = players; players = ['Henry','Maxi','Johannes'].map((name, i) => ({id:'sg-' + i, name,
      hidden:false, elo:0, atk:.5, avatar_id:null})); invalidateCache(); 0`);
    const html = K(`_faktBild({id:'sg', dataRef:{type:'ambient', sub:'form_gegen_laufbahn', bild:{f:'steigung',
      z:[{p:'sg-0', v:48, j:67, hell:1}, {p:'sg-1', v:47, j:65}, {p:'sg-2', v:46, j:52}]}}}, false)`) || '';
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px"><div class="nf-card nf-s-fakt" style="width:360px">'
      + html + '</div></main></div>';
    const hell = s => { const m = String(s).match(/\d+(\.\d+)?/g) || [0, 0, 0]; return (+m[0] + +m[1] + +m[2]) / 3; };
    const l = [...document.querySelectorAll('.ff-sg-l')].map(x => { const st = getComputedStyle(x);
      return {hl:x.classList.contains('hl'), hell:hell(st.stroke), op:Number(st.opacity)}; });
    const av = [...document.querySelectorAll('.ff-sg-n')].map(x => { const st = getComputedStyle(x.querySelector('.av'));
      return {hl:x.classList.contains('hl'), anim:st.animationName, mal:st.animationIterationCount, filter:st.filter}; });
    K(`players = window.__werAlt; invalidateCache(); 0`);
    return {l, av};
  });
  const lHl = linie.l.filter(z => z.hl), lRest = linie.l.filter(z => !z.hl);
  ok(lHl.length === 1 && lHl[0].hell > 225 && lRest.length === 2 && lRest.every(z => z.op <= .5),
     'die Linie des Genannten ist hell, die übrigen treten zurück', JSON.stringify(linie.l));
  const aHl = linie.av.filter(z => z.hl), aRest = linie.av.filter(z => !z.hl);
  ok(aHl.length === 1 && aHl[0].anim === 'ffGemeint' && aHl[0].mal === '1'
     && aRest.every(z => z.anim === 'none' && /saturate/.test(z.filter)),
     'ein einziger Impuls zeigt auf den Genannten und endet von selbst, die übrigen Gesichter sind blasser', JSON.stringify(linie.av));

  console.log('\n═══ 2. DIE FLAMME BLEIBT IN IHRER ZEILE ═══');
  // Eine echte Ranglistenzeile aus dem echten CSS, je Stufe eine — und
  // zwar mit dem echten Bauteil: seit [§C27] sitzt in jeder Zeile der
  // Avatar im Wappen, und die runde Form, an der die Glut ansetzt, ist
  // nicht mehr der Avatar, sondern der Metallreif.
  await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const av = '<span class="av" style="background:#56b4e8">AB</span>';
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px">'
      + '<div class="rlist">' + [1,2,3].map(st =>
        '<div class="rrow"><span class="pos num">' + st + '</span>'
        + K('insAvWrap("zn-test", ' + JSON.stringify(av)
            + ', {px:52, feuer:' + st + ', titel:' + st + '})')
        + '<div class="rmid"><div class="rname">Stufe ' + st + '</div></div>'
        + '<div class="rval"><div class="big num">100</div></div></div>').join('')
      + '</div></main></div>';
    window._topfRetten();
  });
  await page.waitForTimeout(120);

  const mass = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.rav').forEach((zn, i) => {
      const zeile = zn.closest('.rrow').getBoundingClientRect();
      const ring = window._reifBox(zn);
      let bb = null;
      zn.querySelectorAll('.zn-fx path').forEach(p => {
        const r = p.getBoundingClientRect();
        if(r.width === 0) return;
        bb = bb ? {t: Math.min(bb.t, r.top), b: Math.max(bb.b, r.bottom),
                   l: Math.min(bb.l, r.left), r: Math.max(bb.r, r.right)}
                : {t: r.top, b: r.bottom, l: r.left, r: r.right};
      });
      const ti = zn.querySelector('.zn-ti');
      const tr = ti ? ti.getBoundingClientRect() : null;
      out.push({
        stufe: i + 1,
        ueberZeile:  +(zeile.top - bb.t).toFixed(1),   // > 0 heißt: läuft oben raus
        unterZeile:  +(bb.b - zeile.bottom).toFixed(1),
        linksRaus:   +(zeile.left - bb.l).toFixed(1),
        rechtsRaus:  +(bb.r - zeile.right).toFixed(1),
        ueberReif:   +(ring.top - bb.t).toFixed(1),    // wie hoch sie schlägt
        // > 0 hieße: die Flamme steht seitlich über den Reif hinaus.
        linksNebenReif:  +(ring.left - bb.l).toFixed(2),
        rechtsNebenReif: +(bb.r - ring.right).toFixed(2),
        griff:       +((ring.left - bb.l) + (bb.r - ring.right)).toFixed(1),
        bandRaus:    tr ? +(tr.bottom - zeile.bottom).toFixed(1) : null,
        // Alle Sterne stecken in EINEM Pfad; je Stern ein M-Befehl.
        sterne:      (((zn.querySelector('.zn-ti .zs')||{}).getAttribute
                       ? zn.querySelector('.zn-ti .zs').getAttribute('d') : '')
                      .match(/M/g) || []).length
      });
    });
    return out;
  });

  ok(mass.length === 3, 'drei Zeilen mit Wappen gerendert', 'gefunden: ' + mass.length);
  mass.forEach(x => {
    ok(x.ueberZeile < 0 && x.unterZeile < 0 && x.linksRaus < 0 && x.rechtsRaus < 0,
       `Stufe ${x.stufe}: Flamme bleibt in der Zeile`,
       `oben ${x.ueberZeile} unten ${x.unterZeile} links ${x.linksRaus} rechts ${x.rechtsRaus}`);
    ok(x.bandRaus !== null && x.bandRaus < 0,
       `Stufe ${x.stufe}: Titelband bleibt in der Zeile`, 'unten ' + x.bandRaus);
    // Das Feuer kommt oben heraus und sonst nirgends. Vorher stand das
    // Glutbett an den Bogenenden waagerecht neben der runden Form — zwei
    // kurze Hörner, die aussahen, als gehörten sie nicht dazu.
    ok(x.linksNebenReif <= 0 && x.rechtsNebenReif <= 0,
       `Stufe ${x.stufe}: Flamme steht seitlich nicht über den Reif hinaus`,
       `links ${x.linksNebenReif} rechts ${x.rechtsNebenReif}`);
    ok(x.ueberReif > 2,
       `Stufe ${x.stufe}: Flamme kommt oben heraus`, 'oben ' + x.ueberReif);
  });

  console.log('\n═══ 3. DIE STUFEN SIND UNTERSCHEIDBAR ═══');
  console.log(`  Höhe über der Reifkante: ${mass.map(x => x.stufe + '→' + x.ueberReif + 'px').join('  ')}`);
  ok(mass[0].ueberReif < mass[1].ueberReif && mass[1].ueberReif < mass[2].ueberReif,
     'jede Stufe schlägt höher als die davor',
     JSON.stringify(mass.map(x => x.ueberReif)));
  ok(mass[2].ueberReif - mass[0].ueberReif >= 4,
     'zwischen kleinster und größter Stufe liegen mind. 4 px',
     (mass[2].ueberReif - mass[0].ueberReif) + ' px');
  // Auch die KLEINSTE muss man sehen. Sie war einmal ein Kranz aus elf
  // kurzen Zungen und kam in einer 52-px-Zeile keine sechs Pixel über den
  // Reif — auf dem Telefon ein warmer Hauch, kein Feuer. Drei Siege in
  // Folge sind das, was die meisten überhaupt erreichen; zeigt die Stufe
  // dafür nichts, zeigt das Feuer für die meisten nichts.
  ok(mass[0].ueberReif >= 7,
     'auch die kleinste Stufe kommt sichtbar über den Reif',
     mass[0].ueberReif + ' px');
  // Der Bogen ist der eigentliche Unterschied: Stufe 3 umschließt die
  // runde Form, Stufe 1 sitzt ihr nur oben auf.
  console.log(`  seitlicher Griff um den Reif: ${mass.map(x => x.stufe + '→' + x.griff + 'px').join('  ')}`);
  ok(mass[0].griff <= mass[1].griff && mass[1].griff <= mass[2].griff,
     'jede Stufe greift mindestens so weit um den Reif wie die davor',
     JSON.stringify(mass.map(x => x.griff)));

  // Das Feuer in der Zeile ist das des Profils: dieselbe Rangfarbe, derselbe
  // helle Kern. Es brannte in der Rangliste orange mit warmem Kern und im
  // Profilkopf desselben Spielers in seiner Rangfarbe — zwei Bildsprachen
  // für dieselbe Serie [§C27]. Verglichen wird die gerechnete Füllung am
  // Knoten, nicht die Klasse.
  const feuerFarbe = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const box = document.createElement('div');
    // Ohne Partien hat niemand einen Rang: je Rangstufe ein Spieler, dessen
    // Rang die Stufe selbst ist, und danach wieder die echte Funktion.
    const pids = ['Legende', 'Elite', 'Stark', 'Solide', 'Einsteiger'];
    K('window.__gprAlt = getPlayerRank; getPlayerRank = pid => ({label: pid}); 0');
    const av = '<span class="av" style="background:#56b4e8">AB</span>';
    box.innerHTML = pids.map(pid => {
      const t = JSON.parse(K('JSON.stringify(rangTon(' + JSON.stringify(pid) + '))'));
      return '<div class="rrow" data-pid="' + pid + '">'
        + K('insAvWrap(' + JSON.stringify(pid) + ', ' + JSON.stringify(av) + ', {px:52, feuer:2})')
        + '</div><div class="pp-root" data-pid="' + pid + '" style="--ak:' + t.c + ';--ak-rgb:' + t.rgb + '">'
        + '<div class="pp-av-wrap zn-rang zn-l2">' + K('ZN_FEUER_GROSS[2]') + '</div></div>';
    }).join('');
    document.body.appendChild(box);
    const out = pids.map(pid => {
      const zeile = box.querySelector('.rrow[data-pid="' + pid + '"] .zn-fx .zf:not(.zk)');
      const kopf = box.querySelector('.pp-root[data-pid="' + pid + '"] .zn-fx .zf:not(.zk)');
      const kern = box.querySelector('.rrow[data-pid="' + pid + '"] .zn-fx .zk');
      return {pid, zeile: zeile && getComputedStyle(zeile).fill,
              kopf: kopf && getComputedStyle(kopf).fill,
              kern: kern && getComputedStyle(kern).fill};
    });
    box.remove();
    K('getPlayerRank = window.__gprAlt; 0');
    return out;
  });
  const anders = feuerFarbe.filter(x => !x.zeile || x.zeile !== x.kopf);
  ok(feuerFarbe.length > 0 && anders.length === 0,
     'das Feuer der Ranglistenzeile trägt dieselbe Rangfarbe wie im Profil',
     JSON.stringify(anders.length ? anders.slice(0, 3) : feuerFarbe.map(x => x.zeile)));
  ok(feuerFarbe.every(x => x.zeile !== 'rgb(255, 143, 74)' && x.kern === 'rgb(255, 255, 255)'),
     'kein oranges Feuer und ein heller Kern wie im Profil',
     JSON.stringify(feuerFarbe.slice(0, 2)));

  console.log('\n═══ 4. DAS TITELBAND ═══');
  ok(mass[0].sterne === 1 && mass[1].sterne === 2 && mass[2].sterne === 3,
     'ein Stern je Titel', JSON.stringify(mass.map(x => x.sterne)));
  // Fünf Plätze in einem Bogen [§C26]: bis fünf Titel ein Stern je Titel, ab
  // sechs die Zahl auf dem mittleren Platz und vier Sterne daneben. Zuerst
  // standen fünf Sterne und dahinter die Ziffer, breiter als der Reif, danach
  // die Zahl zwischen zwei Sternen: mit dem sechsten Titel fielen drei Sterne
  // weg, und sechs sahen nach weniger aus als fünf.
  const band = await K(`[1,2,3,4,5,6,9,12,25,48].map(n => {
    const s = _znSterneSvg(n);
    const pfad = k => (s.split('class="' + k + '" d="')[1]||'').split('"')[0];
    const t = s.match(/<text x="([0-9.]+)"[^>]*>([0-9]+)<[/]text>/);
    const P = _titelPlaetze(n, ZN_TI_GR, ZN_TI_R, 1.55, ZN_TI_BIS);
    return {n, sterne: pfad('zs').split('M').length - 1, facetten: pfad('zs-h').split('M').length - 1,
      breite: +((s.match(/width="([0-9.]+)"/)||[])[1] || 0), hoehe: +((s.match(/height="([0-9.]+)"/)||[])[1] || 0),
      zahl: t ? +t[2] : null, mitte: t ? +t[1] : null,
      gespiegelt: P.every((p, i) => Math.abs(p.w + P[P.length-1-i].w) < 1e-9 && p.f === P[P.length-1-i].f),
      luecke: P.slice(1).map((p, i) => (p.w - P[i].w) * ZN_TI_R - (p.f + P[i].f) * ZN_TI_GR * .8),
      aussen: P.length ? P[0].f : 0, innen: P.length ? P[(P.length - 1) >> 1].f : 0};
  })`);
  ok(band.filter(b => b.n <= 5).every(b => b.sterne === b.n && b.zahl === null),
     'bis fünf Titel ein Stern je Titel und keine Zahl', JSON.stringify(band.slice(0, 5).map(b => b.sterne)));
  ok(band.filter(b => b.n > 5).every(b => b.sterne === 4 && b.zahl === b.n
       && Math.abs(b.mitte - b.breite / 2) < .2),
     'ab sechs Titeln die Zahl in der Mitte und vier Sterne daneben', JSON.stringify(band.slice(5).map(b => [b.sterne, b.zahl])));
  ok(band.every(b => b.breite <= 43 && b.hoehe === 10) && band.find(b => b.n === 6).breite > band.find(b => b.n === 5).breite * .95,
     'das Band bleibt im Bogen schmal, sitzt bei jeder Titelzahl gleich hoch und schrumpft beim sechsten Titel nicht',
     JSON.stringify(band.map(b => b.n + ':' + b.breite)));
  ok(band.every(b => b.gespiegelt && b.luecke.every(l => l > .5) && b.innen >= b.aussen),
     'die Sterne stehen gespiegelt, berühren sich nicht und werden nach außen nicht größer',
     JSON.stringify(band.map(b => b.n + ':' + b.luecke.map(l => l.toFixed(1)))));
  ok(band.every(b => b.facetten === 5 * b.sterne),
     'jeder Stern trägt fünf helle Facetten', JSON.stringify(band.map(b => b.n + ':' + b.facetten)));
  // Dieselbe Form über dem Zeichen (`_insSterne`), sonst sagte die Zahl in
  // Zeile und Profil zweierlei [§C27]. Und mit dunkler Kante: ab etwa sieben
  // Titeln stand dort Gold auf dem goldenen Licht der Aura.
  const bogen = await K(`[3,8,25].map(n => {
    const s = _insSterne(n, 'b_');
    const d = (s.match(/<path d="([^"]*)"/)||[])[1] || '';
    const t = s.match(/<text x="([0-9.]+)"[^>]*>\\s*([0-9]+)<[/]text>/);
    return {n, sterne: d.split('M').length - 1, zahl: t ? +t[2] : null, x: t ? +t[1] : null,
      kante: s.split('stroke="' + INS_STERN_KANTE + '"').length - 1};
  })`);
  ok(bogen[0].sterne === 3 && bogen[0].zahl === null && bogen[0].kante === 1
       && bogen.slice(1).every(b => b.sterne === 4 && b.zahl === b.n && b.x === 50 && b.kante === 2),
     'über dem Zeichen dieselbe Form, Sterne und Zahl mit dunkler Kante gegen die Aura',
     JSON.stringify(bogen));
  ok(await K(`_znSterneSvg(0) === ''`), 'ohne Titel kein Band');

  console.log('\n═══ 5. DIE DREI METALLE ═══');
  // Erst am gerenderten Knoten — genau dieser Check war lange nicht möglich,
  // weil das Banner-Kommentar die :root-Regel gefressen hat (siehe oben).
  const geleseneToken = await page.evaluate(() => {
    const c = getComputedStyle(document.documentElement);
    return {gold: c.getPropertyValue('--gold').trim(),
            silber: c.getPropertyValue('--silber').trim(),
            bronze: c.getPropertyValue('--bronze').trim(),
            ink: c.getPropertyValue('--ink').trim()};
  });
  ok(geleseneToken.gold && geleseneToken.silber
     && geleseneToken.bronze && geleseneToken.ink,
     'die Tokens kommen im Browser an', JSON.stringify(geleseneToken));
  // Und dann am Quelltext, damit die Werte selbst festgenagelt sind.
  const cssText = styles;
  const metalle = {gold: /--gold:\s*#f7cf4a/i.test(cssText),
                   silber: /--silber:\s*#C2C9D0/i.test(cssText),
                   bronze: /--bronze:\s*#C08457/i.test(cssText)};
  ok(metalle.gold && metalle.silber && metalle.bronze,
     'alle drei Metalle sind Tokens', JSON.stringify(metalle));
  // Das Metall steht an der Platzziffer. Ein Strich links an der Kante kam
  // dazu und wieder weg: auf dem Telefon wirkte er wie ein Fehler.
  const raeder = {
    top1: /\.rrow\.top1 \.pos\{color:var\(--gold\)\}/.test(cssText),
    top2: /\.rrow\.top2 \.pos\{color:var\(--silber\)\}/.test(cssText),
    top3: /\.rrow\.top3 \.pos\{color:var\(--bronze\)\}/.test(cssText),
    strich: /\.rrow\.top[123]::before/.test(cssText)
  };
  ok(raeder.top1 && raeder.top2 && raeder.top3 && !raeder.strich,
     'Platz 1, 2, 3 tragen Gold, Silber, Bronze an der Ziffer, ohne Strich an der Kante', JSON.stringify(raeder));
  // Kein Nachzügler: Silber und Bronze dürfen nirgends mehr als Rohwert stehen.
  const alteToene = (cssText.match(/#c8d0cb|#cd7f32|#c0c0c0|#cdd5d0|#d49158/gi) || []);
  ok(alteToene.length === 0, 'keine alten Silber-/Bronzetöne mehr im CSS',
     alteToene.join(' '));

  console.log('\n═══ 6. DIE MASKE LEBT ═══');
  // Der Ausblender ist das, was den Unterschied zwischen „Flamme" und
  // „abgeschnittener Zackenkranz" macht. Er stand lange als
  // radial-gradient(circle 52% ...) im CSS — ein circle darf laut Spec keinen
  // Prozentradius tragen, Chromium verwirft die ganze Deklaration, und
  // mask-image wird none. Malflächen ändern sich davon nicht, also lief der
  // Fehler unter allen bisherigen Checks durch. Darum hier direkt gemessen.
  const maske = await page.evaluate(() => {
    const fx = document.querySelector('.zn-fx');
    if(!fx) return {fehlt: true};
    const c = getComputedStyle(fx);
    return {wert: c.maskImage || c.webkitMaskImage};
  });
  ok(!maske.fehlt, 'im Dokument steht ein Feuer', JSON.stringify(maske));
  ok(maske.wert && maske.wert !== 'none',
     'die Maske ist gültiges CSS und wird angewandt', JSON.stringify(maske));
  ok(!/\bcircle\s+[\d.]+%/.test(cssText),
     'kein circle mit Prozentradius mehr im CSS',
     (cssText.match(/circle\s+[\d.]+%/g) || []).join(' '));

  console.log('\n═══ 7. DAS FEUER AM INSIGNIUM ═══');
  // Die runde Form, an der die Glut ansetzt, ist NICHT der Avatar, sobald
  // ein Wappen um ihn liegt. Welche es ist, hängt von der Größe ab — und
  // beide Antworten sind hier festgenagelt, weil jede von ihnen schon
  // einmal falsch war:
  //
  //   PODEST (92 px)   — der Metallreif. Der Kranz ist bei dieser Größe nur
  //                      ein Blätterrand; setzt die Glut an ihm an, steht
  //                      sie als gezackter Kragen um das ganze Wappen und
  //                      stößt oben an den Kartenrand. Sie gehört auf den
  //                      Reif, und nur die Zungen steigen darüber hinaus.
  //
  //   PROFILKOPF (242 px) — der Kranz. Am Reif liegt das ganze Feuer unter
  //                      Blättern und Schwingen; sichtbar bleibt ein
  //                      Streifen von neun Einheiten, und nach dem
  //                      Weichzeichnen ist davon nichts mehr übrig. Genau
  //                      so war die Serie im Profil unsichtbar.
  //                      Am Kranz muss dafür das Bett weggeschnitten sein —
  //                      der Kranz ist keine Scheibe, er hat Lücken, und
  //                      durch die stand das Bett früher als Kragen.
  //
  // Gemeinsam bleibt: seitlich steht nichts über die Bezugsform hinaus,
  // oben kommen die Zungen sichtbar heraus.
  // Der Kranz misst 51 der 144 Einheiten, der Reif 40 — der Kranzradius ist
  // also das 1,275-fache des Reifradius.
  const insMass = await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const F = K('ZN_FEUER');
    // Der Profilkopf nimmt den zweiten Satz: dieselben Zungen ohne Glutbett.
    const G = K('ZN_FEUER_GROSS');
    const av = '<span class="av" style="background:#56b4e8">AB</span>';
    const mit = K('insigniumSvg("zn-test")');
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px">'
      + '<div class="podest"><div class="pod-karte gold erster">'
      +   '<div class="pod-platz num">01</div>'
      +   K('insAvWrap("zn-test", ' + JSON.stringify(av)
            + ', {px:92, band:true, pos:1, feuer:1, titel:1, klasse:"pod-av"})')
      +   '<div class="pod-name">Test</div><div class="pod-wert num">400</div>'
      + '</div></div>'
      + '<div class="pp-av-wrap zn-rang zn-l1">'
      +   G[1] + mit
      +   '<div class="pp-av-ring"><div class="av" style="width:108px;height:108px">AB</div></div>'
      + '</div></main></div>';
    window._topfRetten();
    const messen = (wrapSel) => {
      const wrap = document.querySelector(wrapSel);
      if(!wrap) return null;
      const ring = window._reifBox(wrap);
      let bb = null;
      wrap.querySelectorAll('.zn-fx path').forEach(p => {
        const r = p.getBoundingClientRect();
        if(r.width === 0) return;
        bb = bb ? {t: Math.min(bb.t, r.top), l: Math.min(bb.l, r.left), r: Math.max(bb.r, r.right)}
                : {t: r.top, l: r.left, r: r.right};
      });
      if(!ring || !bb) return null;
      const karte = wrap.closest('.pod-karte');
      const rr = ring.width / 2, cx = ring.left + rr, kr = rr * 1.275;
      const fx = wrap.querySelector('.zn-fx');
      const st = getComputedStyle(fx);
      // Wie viele Pixel eine Zeichen-Einheit misst, sagt die GERENDERTE Box:
      // 100 Einheiten sind ihre Breite. Damit lassen sich die Konstanten aus
      // 09c-zeichen.js gegen echte Maße im Dokument halten — genau das ist
      // die Verbindung, die vorher niemand geprüft hat.
      const proEinheit = fx.getBoundingClientRect().width / 100;
      const avRing = wrap.querySelector('.pp-av-ring');
      return {
        // > 0 hieße: die Glut steht seitlich über den Reif hinaus.
        linksNebenReif:  +(ring.left - bb.l).toFixed(2),
        rechtsNebenReif: +(bb.r - ring.right).toFixed(2),
        ueberReif:       +(ring.top - bb.t).toFixed(1),
        // Dasselbe gegen den Lorbeerkranz — die Bezugsform im Profilkopf.
        linksNebenKranz:  +((cx - kr) - bb.l).toFixed(2),
        rechtsNebenKranz: +(bb.r - (cx + kr)).toFixed(2),
        ueberKranz:       +(((ring.top + rr) - kr) - bb.t).toFixed(1),
        // > 0 hieße: sie läuft oben aus der Karte heraus.
        ausKarte: karte ? +(karte.getBoundingClientRect().top - bb.t).toFixed(1) : null,
        weich: (st.filter || '').includes('blur'),
        // Das Glutbett ist der EINZIGE Bogen in der Zeichnung (_znBett zieht
        // zwei A-Kommandos, die Zungen nur Q-Kurven). Steht kein A im d, gibt
        // es kein Bett — und ohne Bett braucht es keine Maske, die es
        // wegschneidet, und ohne diese Maske keine kreisrunde Kante.
        bogen: [...wrap.querySelectorAll('.zn-fx path')]
          .some(p => /A\s*\d/.test(p.getAttribute('d') || '')),
        maskeAus: (st.maskImage || st.webkitMaskImage || 'none') === 'none',
        proEinheit: +proEinheit.toFixed(3),
        avatarR: avRing ? +(avRing.getBoundingClientRect().width / 2).toFixed(1) : null,
        kranzR: +kr.toFixed(1)
      };
    };
    return {podest: messen('.pod-av'), profil: messen('.pp-av-wrap')};
  });
  await page.waitForTimeout(60);

  const P = insMass.podest, Q = insMass.profil;
  ok(P !== null, 'Podest: Reif und Flamme sind messbar', JSON.stringify(P));
  ok(Q !== null, 'Profilkopf: Reif und Flamme sind messbar', JSON.stringify(Q));

  if(P){
    ok(P.linksNebenReif <= 0 && P.rechtsNebenReif <= 0,
       'Podest: die Glut liegt auf dem Reif, nicht als Kragen darum',
       `links ${P.linksNebenReif} rechts ${P.rechtsNebenReif}`);
    ok(P.ueberReif > 2, 'Podest: die Zungen steigen oben aus dem Reif heraus',
       'oben ' + P.ueberReif);
    ok(P.weich, 'Podest: die Zungen sind weichgezeichnet (sonst harte Dreiecke)');
    ok(P.bogen,
       'Podest: das Glutbett verbindet die Füße der Zungen — ohne es stehen sie als Stacheln da',
       'Bogen im Pfad: ' + P.bogen);
  }
  if(Q){
    // Zwei Pixel Zugabe: der Weichzeichner trägt die Kante ein Stück nach außen.
    ok(Q.linksNebenKranz <= 2 && Q.rechtsNebenKranz <= 2,
       'Profilkopf: die Glut steht seitlich nicht über den Kranz hinaus',
       `links ${Q.linksNebenKranz} rechts ${Q.rechtsNebenKranz}`);
    ok(Q.ueberKranz > 8,
       'Profilkopf: die Zungen steigen deutlich über den Kranz — sonst ist die Serie unsichtbar',
       'oben ' + Q.ueberKranz);
    ok(!Q.bogen,
       'Profilkopf: kein Glutbett gezeichnet — es stand als Scheibe hinter dem Kranz',
       'Bogen im Pfad: ' + Q.bogen);
    ok(Q.maskeAus,
       'Profilkopf: keine Maske — eine radiale Maske hinterlässt genau die runde Kante um den Kopf',
       'maskImage gesetzt');
    ok(Q.weich, 'Profilkopf: die Zungen sind weichgezeichnet (sonst harte Dreiecke)');
  }

  // ── Die drei Zahlen von ZN_GEO_PROFIL gegen echte Pixel ──────────────
  // Alle drei standen einmal falsch, und alle drei sieht man erst gerendert.
  // Sie hängen an ZWEI Dateien: die Konstante in 09c-zeichen.js und die
  // Boxgröße in 15-zeichen.css. Wer eine von beiden anfasst, verschiebt das
  // Verhältnis — deshalb wird hier die Konstante mit dem gemessenen Maßstab
  // in Pixel umgerechnet und gegen gemessene Formen gehalten.
  const GEO = await K(`JSON.stringify({fuss:ZN_GEO_PROFIL.fuss, lim:ZN_GEO_PROFIL.lim,
    spitze:ZN_GEO_PROFIL.spitze, bett:!!ZN_GEO_PROFIL.bett})`);
  const G = JSON.parse(GEO);
  if(Q && Q.avatarR){
    // 1. Der FUSS gehört unter eine deckende Fläche. Lag er darüber, zeichnete
    //    das Feuer seinen eigenen Kreis, und man sah ihn als hellen Bogen um
    //    den Kopf — das Hufeisen. Der Avatarring ist die einzige deckende
    //    Form im Profilkopf; der Kranz hat Lücken.
    const fussPx = G.fuss * Q.proEinheit;
    ok(fussPx < Q.avatarR,
       'Profilkopf: der Fuß der Zungen liegt unter dem Avatar — sonst zeichnet das Feuer einen eigenen Rand',
       `Fuß ${fussPx.toFixed(1)} px, Avatar ${Q.avatarR} px`);
    // 2. Seitlich ist am Kranz Schluss. Das ist der Umriss, an dem sich das
    //    Feuer auszurichten hat.
    const limPx = G.lim * Q.proEinheit;
    ok(limPx <= Q.kranzR,
       'Profilkopf: der seitliche Deckel bleibt im Lorbeerkranz',
       `Deckel ${limPx.toFixed(1)} px, Kranz ${Q.kranzR} px`);
    // 3. Und es muss sich lohnen: die längste Spitze reicht mindestens das
    //    1,8-fache des Kranzradius. Vorher war es das 1,6-fache — und davon
    //    blieb hinter Kranz und Schwingen fast nichts sichtbar.
    const spitzePx = G.spitze * Q.proEinheit;
    ok(spitzePx / Q.kranzR >= 1.8,
       'Profilkopf: die Spitze reicht mindestens das 1,8-fache des Kranzradius',
       `${(spitzePx / Q.kranzR).toFixed(2)}-fach`);
    ok(!G.bett,
       'Profilkopf: die Geometrie zeichnet kein Glutbett');
  }
  // Nicht nur „drin", sondern mit Luft: bei der alten Größe endete die
  // Spitze exakt auf der Kartenkante, und der Rahmen lief quer durch sie.
  ok(insMass.podest && insMass.podest.ausKarte !== null && insMass.podest.ausKarte < -4,
     'Podest: zwischen Flammenspitze und Kartenrand bleibt Luft',
     insMass.podest ? 'oben ' + insMass.podest.ausKarte : 'nicht gemessen');


  console.log('\n═══ 6. DIE SERIE IN DEN FORMPUNKTEN ═══');
  // Die Punkte einer laufenden Serie brennen mit. Das ist eine geometrische
  // Behauptung: die Flamme darf über dem Punkt stehen, aber nicht in die
  // Zeile darüber ragen — dort steht die Bilanz.
  await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px">'
      + '<div class="rlist"><div class="rrow"><span class="pos num">1</span>'
      + '<div class="rmid"><div class="rname">Test</div>'
      + '<div class="rmeta"><span>9–2</span></div>'
      + '<div class="form-dots">' + K('formDotsHtml([true,false,true,true,true], 3)')
      + '</div></div>'
      + '<div class="rval"><div class="big num">100</div></div></div></div>'
      + '</main></div>';
    window._topfRetten();
  });
  await page.waitForTimeout(120);

  const glut = await page.evaluate(() => {
    const zeile = document.querySelector('.form-dots');
    const dots = [...zeile.querySelectorAll('.dot')];
    const d = dots[dots.length - 1];
    const db = d.getBoundingClientRect();
    const a = getComputedStyle(d, '::before'), b = getComputedStyle(d, '::after');
    const spitze = s => parseFloat(s.bottom) + parseFloat(s.height) - db.height;
    const oben = zeile.previousElementSibling;
    return {
      brennend: dots.filter(x => x.classList.contains('glut')).length,
      ersterBrennt: dots[0].classList.contains('glut'),
      ueber1: Math.round(spitze(a) * 100) / 100,
      ueber2: Math.round(spitze(b) * 100) / 100,
      luft: Math.round((zeile.getBoundingClientRect().top - oben.getBoundingClientRect().bottom) * 100) / 100,
      punktFarbe: getComputedStyle(d).backgroundColor,
      acid: getComputedStyle(document.documentElement).getPropertyValue('--acid').trim()
    };
  });

  // 1. Nur die Punkte der Serie brennen — der verlorene ganz links nicht.
  // Der erste Punkt ist ein SIEG, gehört aber nicht zur laufenden Serie —
  // dazwischen liegt eine Niederlage. Brennte er mit, hieße das Feuer nur
  // noch „gewonnen" und nicht mehr „gerade am Stück".
  ok(glut.brennend === 3 && !glut.ersterBrennt,
     'Formpunkte: es brennen genau die Punkte der laufenden Serie',
     glut.brennend + ' von 5, erster Sieg ' + (glut.ersterBrennt ? 'brennt' : 'kalt'));
  // 2. Die Flamme bleibt in der Lücke über der Punktzeile. Ohne diese Grenze
  //    läge ihre Spitze auf der Bilanz „9–2" darüber.
  ok(glut.ueber1 <= glut.luft && glut.ueber2 <= glut.luft,
     'Formpunkte: die Flamme ragt nicht in die Zeile darüber',
     'über dem Punkt ' + glut.ueber1 + '/' + glut.ueber2 + ' px, Luft ' + glut.luft + ' px');
  // 3. Beide Bilder sind gleich hoch. Geflackert wird über die Form —
  //    wechselnde Längen hießen, dass die Grenze nur für ein Bild gilt.
  ok(glut.ueber1 === glut.ueber2,
     'Formpunkte: beide Bilder der Stop-Motion sind gleich hoch',
     glut.ueber1 + ' und ' + glut.ueber2);
  // 4. Der Punkt bleibt grün. Grün und Rot sagen in dieser App die Richtung
  //    [§C25]; die Flamme liegt darüber und färbt ihn nicht um.
  ok(/^rgb\(190, *242, *100\)$/.test(glut.punktFarbe),
     'Formpunkte: der brennende Punkt bleibt grün',
     glut.punktFarbe);


  console.log('\n═══ 7. DIE LEITER DES INSIGNIUMS ═══');
  // Sieben Stufen, einundzwanzig Zeichnungen nach der Vorlage [§C30]. Was
  // hier gemessen wird, ist, ob jede Zeichnung so in der App steht, wie das
  // Zeichen es braucht — mittig, gespiegelt,
  // das Loch frei für das Gesicht, der Reif auf INS_R, nichts am Rand
  // abgeschnitten, jeder Grad sichtbar anders und die Rangfarbe da.
  const leiter = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const stufen = K('INSIGNIEN.map(x => x.key)');
    const bild = async (src, G) => {
      const b = new Image(); b.src = src; await b.decode();
      const c = document.createElement('canvas'); c.width = c.height = G;
      const x = c.getContext('2d', {willReadFrequently:true});
      x.drawImage(b, 0, 0, G, G);
      return x.getImageData(0, 0, G, G).data;
    };
    // Die Zeichnung als eigenständige Datei, zum Rastern: die App stellt sie
    // als Vektor ins Dokument [§C30], gemessen wird sie für sich.
    K("window.izDatei = (k, g) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent("
      + "'<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 1000 1000\">' + (t => t.defs + t.bild)(_izTeile(k, g, INS_RANGFARBE[INS_BILD_RANG])) + '</svg>')))");
    const svgBild = (k, g, rang) => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(
      K('insigniumStufeSvg(' + JSON.stringify(k) + ', ' + JSON.stringify(rang || 'Elite') + ', '
        + g + ', {eigen:true})')
      .replace(/<circle data-schein[^>]*\/>/g, '')
      .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" '))));
    const G = 160, out = [], urls = new Set();
    let n = 0;
    for(const k of stufen){
      const liste = K('INS_ZEICHEN[' + JSON.stringify(k) + '].map((_, g) => izDatei(' + JSON.stringify(k) + ', g))');
      for(let g = 0; g < liste.length; g++){
        n++; urls.add(liste[g]);
        const d = await bild(liste[g], G);
        const A = (x, y) => d[(y*G + x)*4 + 3];
        let sx = 0, sa = 0, spiegel = 0, loch = 0, lochN = 0;
        for(let y = 0; y < G; y++) for(let x = 0; x < G; x++){
          const a = A(x, y); sx += a * x; sa += a;
          spiegel += Math.abs(a - A(G - 1 - x, y));
          const r = Math.hypot(x - G/2 + .5, y - G/2 + .5) / G;
          if(r < .19){ lochN++; if(a > 40) loch++; }
        }
        // Der Reif: um 23,5 % der Kante (22 bis 25 %) muss rundum Metall liegen.
        let ring = 0;
        for(let w = 0; w < 72; w++){
          const ang = w / 72 * Math.PI * 2;
          let m = 0;
          for(let rr = .22; rr <= .25; rr += .005)
            m = Math.max(m, A(Math.round(G/2 - .5 + Math.cos(ang) * G * rr), Math.round(G/2 - .5 + Math.sin(ang) * G * rr)));
          if(m > 100) ring++;
        }
        // Und im fertigen Zeichen: am Rand der Zeichenfläche nichts, das
        // abgeschnitten würde.
        const z = await bild(svgBild(k, g), 144);
        let rand = 0;
        for(let i = 0; i < 144; i++) for(const [x, y] of [[i,0],[i,143],[0,i],[143,i]])
          if(z[(y*144 + x)*4 + 3] > 60) rand++;
        out.push({k, g, versatz: +((sx / sa + .5) / G - .5).toFixed(3),
                  spiegel: +(spiegel / 2 / sa).toFixed(3),
                  loch: +(loch / lochN).toFixed(3), ring: +(ring / 72).toFixed(2), rand});
      }
    }
    // Jeder Grad ist bei 52 px sichtbar anders als der vorige.
    const klein = {};
    for(const k of stufen){
      klein[k] = [];
      for(const u of K('INS_ZEICHEN[' + JSON.stringify(k) + '].map((_, g) => izDatei(' + JSON.stringify(k) + ', g))')) klein[k].push(await bild(u, 52));
    }
    const unterschied = (a, b) => {
      let d = 0, n = 0;
      for(let i = 0; i < a.length; i += 4){
        const ab = Math.abs(a[i]-b[i]) + Math.abs(a[i+1]-b[i+1]) + Math.abs(a[i+2]-b[i+2]) + Math.abs(a[i+3]-b[i+3]);
        if(ab > 30) d++;
        if(a[i+3] > 40 || b[i+3] > 40) n++;
      }
      return n ? Math.round(d / n * 1000) / 10 : 0;
    };
    const grade = stufen.map(k => ({k, d: klein[k].slice(1).map((b, i) => unterschied(klein[k][i], b))}));
    // Die Rangfarbe ist ein Akzent: sie sitzt im Stein der Raute und muss
    // dort für die Elite violett und für die Legende golden sein. Die Lilie
    // ist Metall mit einem Schimmer — in voller Rangfarbe war sie der
    // lauteste Fleck des Zeichens.
    const farbe = async (rang, y0, y1) => {
      const z = await bild(svgBild('reif', 0, rang), 144);
      let r = 0, g = 0, b = 0, n = 0, alle = 0;
      for(let y = y0; y < y1; y++) for(let x = 64; x < 80; x++){
        const o = (y*144 + x)*4; if(z[o+3] < 160) continue;
        alle++;
        const s = Math.max(z[o], z[o+1], z[o+2]) - Math.min(z[o], z[o+1], z[o+2]);
        if(s < 60) continue;                 // nur die Farbe, nicht das Metall
        r += z[o]; g += z[o+1]; b += z[o+2]; n++;
      }
      return n ? {r: r/n, g: g/n, b: b/n, n, alle} : (alle ? {r:0, g:0, b:0, n:0, alle} : null);
    };
    return {out, n, verschieden: urls.size, grade,
            elite: await farbe('Elite', 104, 120), legende: await farbe('Legende', 104, 120),
            lilie: await farbe('Elite', 4, 30)};
  });
  const NAMEN = {reif:'Reif', schild:'Schildring', volute:'Volutenkranz',
                 zier:'Zierkranz', lorbeer:'Lorbeerreif', krone:'Kronenreif',
                 stern:'Ordensstern'};
  leiter.out.forEach(x => console.log('  ' + (NAMEN[x.k] + '            ').slice(0,13)
    + (x.g+1) + '   Versatz ' + x.versatz + '  Spiegel ' + x.spiegel + '  Loch ' + x.loch
    + '  Reif ' + x.ring + '  Rand ' + x.rand));

  ok(leiter.n === 21 && leiter.verschieden === 21,
     'Insignium: sieben Stufen mit je drei eigenen Bildern',
     leiter.n + ' Felder, ' + leiter.verschieden + ' verschiedene Bilder');
  const _schief = leiter.out.filter(x => Math.abs(x.versatz) > .01);
  ok(_schief.length === 0, 'Insignium: jedes Zeichen sitzt waagerecht mittig',
     _schief.map(x => NAMEN[x.k] + ' ' + (x.g+1) + ': ' + x.versatz).join(', ') || 'alle innerhalb 1 %');
  const _krumm = leiter.out.filter(x => x.spiegel > .06);
  ok(_krumm.length === 0, 'Insignium: jedes Zeichen ist spiegelgleich',
     _krumm.map(x => NAMEN[x.k] + ' ' + (x.g+1) + ': ' + x.spiegel).join(', ') || 'Abweichung höchstens 6 %');
  const _zu = leiter.out.filter(x => x.loch > .02);
  ok(_zu.length === 0, 'Insignium: das Loch des Reifs ist frei für das Gesicht',
     _zu.map(x => NAMEN[x.k] + ' ' + (x.g+1) + ': ' + x.loch).join(', ') || 'innerhalb 19 % der Kante nichts');
  const _ringlos = leiter.out.filter(x => x.ring < .8);
  ok(_ringlos.length === 0, 'Insignium: der Reif jedes Bildes liegt auf INS_R',
     _ringlos.map(x => NAMEN[x.k] + ' ' + (x.g+1) + ': ' + x.ring).join(', ') || 'rundum Metall bei 22 bis 25 %');
  const _raus = leiter.out.filter(x => x.rand > 0);
  ok(_raus.length === 0, 'Insignium: nichts wird am Rand der Zeichenfläche abgeschnitten',
     _raus.map(x => NAMEN[x.k] + ' ' + (x.g+1) + ': ' + x.rand + ' px').join(', ') || 'alle einundzwanzig');
  const _stumm = leiter.grade.filter(x => x.d.some(v => v < 5));
  ok(_stumm.length === 0, 'Insignium: jeder Grad ist bei 52 px sichtbar anders',
     _stumm.map(x => x.k + ' ' + x.d.join('/') + ' %').join(', ')
     || leiter.grade.map(x => x.k + ' ' + x.d.join('/')).join(' · ') + ' %');
  const E = leiter.elite, L = leiter.legende;
  ok(E && L && E.b > E.g + 25 && L.r > L.b + 25 && L.g > L.b,
     'Insignium: der Stein ist für die Elite violett und für die Legende golden',
     JSON.stringify({elite: E && [E.r, E.g, E.b].map(Math.round), legende: L && [L.r, L.g, L.b].map(Math.round)}));
  const Li = leiter.lilie;
  // Gezählt wird der Anteil farbiger Punkte an der ganzen Lilie: die Steine
  // in ihr tragen die Rangfarbe voll und sollen das auch, die Blätter nicht.
  ok(Li && Li.alle > 20 && Li.n / Li.alle < .3,
     'Insignium: die Lilie ist Metall und nicht in voller Rangfarbe',
     Li && (Li.n + ' von ' + Li.alle + ' Punkten farbig'));

  // 5. Die AURA im vollen Zeichen [§C36]. Sie ersetzt die Schwinge und liegt
  //    ganz hinten, als ein Bild um die Reifmitte. Ihre Mitte ist bis Radius
  //    184 von 1000 ausgespart, und das Insignium nimmt 70 % ihrer Fläche
  //    ein: nur dann beginnt das Licht am Reif und fällt nicht durch das
  //    Gesicht. Gemessen am gerenderten Bild, in Zeichen-Einheiten, und
  //    dazu, dass die Aura mit jedem Titel bis zehn heller wird.
  const _aura = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const h = document.createElement('div');
    h.style.cssText = 'position:absolute;left:0;top:0;width:300px';
    const out = {};
    for(const t of [0, 1, 3, 10, 14]){
      h.innerHTML = K('insigniumSvg("zn-test", {band:true, pos:1, titel:' + t + '})');
      document.body.appendChild(h);
      const im = h.querySelector('svg.ins image.aura-b');
      out[t] = im ? {x:+im.getAttribute('x'), y:+im.getAttribute('y'), w:+im.getAttribute('width'),
                     erstes:h.querySelector('svg.ins').firstElementChild === im || null,
                     href:im.getAttribute('href')} : null;
    }
    h.remove();
    // Die Helligkeit: mittlere Deckkraft des Lichts außerhalb des Lochs.
    const hell = async st => {
      const b = new Image(); b.src = K('auraHref(' + st + ')'); await b.decode();
      const c = document.createElement('canvas'); c.width = c.height = 200;
      const x = c.getContext('2d', {willReadFrequently:true}); x.drawImage(b, 0, 0, 200, 200);
      const d = x.getImageData(0, 0, 200, 200).data;
      let s = 0, loch = 0;
      for(let i = 0; i < 200 * 200; i++){
        const px = i % 200 - 100, py = Math.floor(i / 200) - 100;
        if(px * px + py * py < 34 * 34){ loch = Math.max(loch, d[i * 4 + 3]); continue; }
        s += d[i * 4 + 3];
      }
      return {mittel:+(s / (200 * 200)).toFixed(2), loch};
    };
    out.hell = [];
    for(const st of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) out.hell.push(await hell(st));
    out.seite = K('AURA_SEITE'); out.kante = K('INS_BILD_KANTE');
    return out;
  });
  const _au = _aura[3];
  ok(!_aura[0] && _au && Math.abs(_au.w - _aura.kante / .7) < .05
     && Math.abs(_au.x + _au.w / 2 - 50) < .05 && Math.abs(_au.y + _au.w / 2 - 50) < .05 && _au.erstes,
     'Aura: kein Titel, keine Aura; sonst ganz hinten, mittig und 1/0,7 so groß wie das Zeichen',
     JSON.stringify({ohne:_aura[0], drei:_au, seite:_aura.seite}));
  ok(_aura[10] && _aura[14] && _aura[10].href === _aura[14].href && _aura[1].href !== _aura[3].href,
     'Aura: zehn Stufen, je Titel eine, danach bleibt sie stehen',
     JSON.stringify({eins:!!_aura[1], zehn:!!_aura[10], vierzehn:!!_aura[14]}));
  const _steigt = _aura.hell.every((h, i, a) => i === 0 || h.mittel > a[i - 1].mittel);
  ok(_steigt && _aura.hell.every(h => h.loch === 0),
     'Aura: mit jedem Titel heller, und durch das Gesicht fällt kein Licht',
     _aura.hell.map((h, i) => (i + 1) + ':' + h.mittel + (h.loch ? ' Loch ' + h.loch : '')).join(' · '));

  // ════════════════════════════════════════════════════════════════════
  console.log('\n═══ 8. DIE TITELSTERNE STEHEN FREI ═══');
  // Die Sterne zählen die Ligatitel, und man muss sie zählen können. Sie
  // lagen mit der Schwinge im selben verkleinerten Kasten und landeten damit
  // auf dem KOPF des Insigniums — Gold auf Gold, bei neun von fünfzehn
  // Zeichnungen. Jetzt haben sie einen eigenen Streifen über dem Zeichen.
  //
  // Geprüft wird am Bild, nicht am Umriss: zwei Rechtecke, die sich schneiden,
  // sagen nichts darüber, ob sich zwei Zeichnungen überdecken — der Bogen der
  // Sterne ist breit und flach, der Kopf schmal und hoch, ihre Kästen über-
  // schneiden sich zwangsläufig. Gezählt werden Bildpunkte, an denen beide
  // etwas gezeichnet haben.
  const sternMess = await page.evaluate(async () => {
    const K = window.__k.eval.bind(window.__k);
    const id = 'st_';
    K('window.__c = _insSatz("Elite");');
    const vb = K('INS_BAND_BOX').split(/\s+/).map(Number);
    const B = 300, H = Math.round(B * vb[3] / vb[2]);
    const defs = K('_insDefs("' + id + '", __c, 1)');
    const raster = async (inhalt) => {
      const txt = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.join(' ')
        + '" width="' + B + '" height="' + H + '">' + defs + inhalt + '</svg>';
      const bild = new Image();
      bild.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(txt)));
      await bild.decode();
      const c = document.createElement('canvas');
      c.width = B; c.height = H;
      const ctx = c.getContext('2d', {willReadFrequently:true});
      ctx.drawImage(bild, 0, 0, B, H);
      const d = ctx.getImageData(0, 0, B, H).data;
      const a = new Uint8Array(B*H);
      for(let i = 0; i < B*H; i++) a[i] = d[i*4+3] > 40 ? 1 : 0;
      return a;
    };
    // Das Zeichen: die Stufe und die Raute. Die Aura zählt nicht dazu — sie
    // ist Licht hinter dem Zeichen, und die Sterne dürfen darauf stehen.
    const stufen = K('INSIGNIEN.map(x => x.key)');
    const sterne = {};
    for(const t of [1, 3, 5, 8, 12, 20])
      sterne[t] = await raster(K('_insSterne(' + t + ', "' + id + '")'));
    // Und die lange Reihe des Profilkopfs: bis zehn einzeln, danach die Zahl.
    for(const t of [6, 10, 11, 120])
      sterne['Profil ' + t] = await raster(K('_insSterne(' + t + ', "' + id + '", true)'));
    const treffer = [], leer = [];
    for(const k of stufen) for(const g of [0,1,2]){
      const z = await raster(
        K('_insStufe("' + k + '", __c, "' + id + '", ' + g + ', true)')
            .replace(/<circle data-schein[^>]*\/>/g, '')
        + K('_insFuss(3)'));
      for(const t of Object.keys(sterne)){
        let n = 0, sn = 0;
        for(let i = 0; i < z.length; i++){ if(sterne[t][i]){ sn++; if(z[i]) n++; } }
        if(!sn) leer.push(k + ' ' + (g+1) + ' / ' + t);
        if(n > 0) treffer.push(k + ' ' + (g+1) + ' / ' + t + ' Titel: ' + n);
      }
    }
    // Und der Kasten: was über die viewBox hinausragt, schneidet der Browser
    // lautlos ab — ein halber Stern sieht aus wie ein Fehler, nicht wie ein Titel.
    const h = document.createElement('div');
    h.style.cssText = 'position:absolute;left:0;top:0;width:400px';
    document.body.appendChild(h);
    const raus = [];
    let luft = 99;
    [1, 3, 5, 8, 12, 20].forEach(t => {
      h.innerHTML = '<svg viewBox="' + vb.join(' ') + '" width="400">' + defs
        + '<g id="S">' + K('_insSterne(' + t + ', "' + id + '")') + '</g></svg>';
      const b = h.querySelector('#S').getBBox();
      // Oben zählt, was gezeichnet ist: bei der Zahl misst getBBox die ganze
      // Zeilenhöhe der Schrift, und die beginnt weit über der Ziffer.
      const stift = document.createElement('canvas').getContext('2d');
      const oben = Math.min(...[...h.querySelectorAll('#S path')].map(x => x.getBBox().y),
        ...[...h.querySelectorAll('#S text')].map(x => { const c = getComputedStyle(x);
          stift.font = c.fontWeight + ' 100px ' + c.fontFamily;
          return +x.getAttribute('y') - stift.measureText(x.textContent).actualBoundingBoxAscent / 100 * parseFloat(x.getAttribute('font-size')); }));
      luft = Math.min(luft, +(oben - vb[1]).toFixed(1));
      if(oben < vb[1] || b.x < vb[0] || b.x + b.width > vb[0] + vb[2]) raus.push(String(t));
    });
    // Und zuletzt: sitzen sie im ZUSAMMENGESETZTEN Zeichen dort, wo sie
    // einzeln sitzen? Genau hier lag der Fehler — die Sterne standen im
    // Kasten der Schwinge und wurden mit ihr auf 78 % geschrumpft, also auf
    // den Kopf des Insigniums gezogen. Einzeln gemessen war davon nichts
    // zu sehen.
    // Gemessen wird am BILDSCHIRM, nicht mit getBBox: der Kästchenmaßstab
    // eines <g> ist sein eigener, die Verkleinerung seiner Gruppe steckt
    // nicht darin. Genau die soll hier auffallen.
    document.body.appendChild(h);
    const platz = (svgTxt, sel) => {
      h.innerHTML = svgTxt;
      const sv = h.querySelector('svg');
      sv.setAttribute('width', '400');
      sv.removeAttribute('height');
      const a = sv.getBoundingClientRect(), b = h.querySelector(sel).getBoundingClientRect();
      return {oben:+(b.top - a.top).toFixed(2), hoch:+b.height.toFixed(2)};
    };
    const allein = platz('<svg viewBox="' + vb.join(' ') + '" width="400">' + defs
      + '<g id="S">' + K('_insSterne(3, "' + id + '")') + '</g></svg>', '#S');
    const drin = platz(K('insigniumSvg("zn-test", {band:true, pos:1, titel:3})'), 'svg.ins > *:last-child');
    const versatz = +Math.max(Math.abs(drin.oben - allein.oben),
                              Math.abs(drin.hoch - allein.hoch)).toFixed(2);
    h.remove();
    return {treffer, leer, raus, luft, versatz};
  });
  console.log('  Luft über dem obersten Stern: ' + sternMess.luft + ' Einheiten');

  // 1. Kein Bildpunkt der Sterne liegt auf dem Zeichen — in keinem der
  //    einundzwanzig Bilder und bei keiner Titelzahl.
  ok(sternMess.treffer.length === 0,
     'Sterne: kein Zeichen liegt unter ihnen',
     sternMess.treffer.slice(0, 4).join(' · ')
     || '21 Zeichnungen × 10 Titelstände, keine Überdeckung');

  // 2. Und gezeichnet werden sie überhaupt. Ohne diese Zeile wäre die erste
  //    Zusicherung auch dann grün, wenn gar keine Sterne mehr kämen.
  ok(sternMess.leer.length === 0, 'Sterne: jede Titelzahl zeichnet welche',
     sternMess.leer.slice(0, 4).join(' · ') || 'von 1 bis 20 Titeln');

  // 3. Sie bleiben in der Zeichenfläche. Der Streifen über dem Zeichen ist
  //    genau dafür da; wird er zu knapp, fällt es hier auf und nicht erst
  //    auf dem Telefon.
  ok(sternMess.raus.length === 0 && sternMess.luft >= 1,
     'Sterne: der Bogen bleibt in der Bandbox',
     sternMess.raus.length ? 'ragen heraus bei ' + sternMess.raus.join(', ') + ' Titeln'
                           : sternMess.luft + ' Einheiten Luft nach oben');

  // 4. Im fertigen Zeichen stehen sie unverändert da. Sie lagen einmal im
  //    verkleinerten Kasten der Schwinge und standen damit auf dem Kopf des
  //    Insigniums; wer sie wieder in eine skalierte Gruppe legt, zieht sie
  //    dorthin, und die drei Messungen oben sähen davon nichts.
  ok(sternMess.versatz < 1,
     'Sterne: im ganzen Zeichen sitzen sie, wo sie einzeln sitzen',
     sternMess.versatz + ' px Versatz bei 400 px Zeichenbreite');

  // ══════════════════════════════════════════════════════════════════
  console.log('\n═══ 9. DAS FEUER BLEIBT IM PROFILKOPF ═══');
  // .pp-header hat overflow:hidden — es muss, denn es trägt das
  // Wasserzeichen des Fingerabdrucks und einen Verlauf auf 24 px Radius.
  // Sein Innenabstand oben ist 32 px, und die Bandbox des Zeichens füllt
  // ihn per Rechnung genau aus (12-insignium.css). Was darüber hinausragt,
  // ist allein das Feuer — und die Kartenkante schnitt es waagerecht ab.
  //
  // Deshalb rückt der Kopf für die brennenden Stufen nach unten
  // (--feuerluft in 15-zeichen.css). Ob das reicht, ist eine Frage an das
  // gerenderte Dokument: die Antwort hängt an der Zungenlänge in
  // 09c-zeichen.js, am Innenabstand in 06-misc.css und an --ins-w in
  // 12-insignium.css. Drei Dateien, eine Zusage.
  // Die drei Köpfe stehen übereinander im Dokument, und danach wird
  // GEWARTET: .pp-header und .pp-av-wrap blenden sich mit einer
  // Skalierung ein (ppFadeUp, 06-misc.css). Wer sofort mißt, mißt ein
  // Zeichen auf 93 % — und bekommt sieben Prozent Luft geschenkt, die es
  // im fertigen Bild nicht gibt.
  await page.evaluate(() => {
    const K = window.__k.eval.bind(window.__k);
    const G = K('ZN_FEUER_GROSS'), mit = K('insigniumSvg("zn-test")');
    document.body.innerHTML = '<div id="app"><main style="padding:14px 15px">'
      + [1, 2, 3].map(st =>
        '<div class="pp-root st-volute"><header class="pp-header pp-tier-elite">'
        + '<div class="pp-av-wrap zn-rang zn-l' + st + '">' + G[st] + mit
        + '<div class="pp-av-ring"><div class="av" style="width:108px;height:108px">AB</div></div>'
        + '</div><h1 class="pp-name">Stufe ' + st + '</h1></header></div>').join('')
      + '</main></div>';
    window._topfRetten();
  });
  await page.waitForTimeout(800);

  const kopfMass = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.pp-av-wrap').forEach((wrap, i) => {
      const kopf = wrap.closest('.pp-header').getBoundingClientRect();
      let bb = null;
      wrap.querySelectorAll('.zn-fx path').forEach(p => {
        const r = p.getBoundingClientRect();
        if(r.width === 0) return;
        bb = bb ? {t:Math.min(bb.t, r.top)} : {t:r.top};
      });
      const ring = window._reifBox(wrap);
      out.push({stufe:i + 1,
        // > 0 heißt: zwischen Flammenspitze und Kartenkante bleibt Luft.
        luft: +(bb.t - kopf.top).toFixed(1),
        // Die Gegenprobe: ein Feuer, das gar nicht mehr herauskommt, hätte
        // reichlich Luft nach oben und bestünde die erste Zusicherung.
        ueberReif: +(ring.top - bb.t).toFixed(1),
        // Und das Zeichen selbst darf die Skalierung nicht mehr tragen —
        // sonst ist alles darunter um sieben Prozent geschenkt.
        skala: +(wrap.querySelector('svg.ins').getBoundingClientRect().width
                 / parseFloat(getComputedStyle(wrap.querySelector('svg.ins')).width)).toFixed(3)});
    });
    return out;
  });
  ok(kopfMass.every(x => x.skala > .999),
     'Profilkopf: das Einblenden ist durch, gemessen wird das fertige Bild',
     kopfMass.map(x => x.skala).join(' '));
  console.log('  Luft zur Kartenkante: '
    + kopfMass.map(x => x.stufe + '→' + x.luft + 'px').join('  '));
  kopfMass.forEach(x => {
    ok(x.luft > 2, `Profilkopf Stufe ${x.stufe}: die Flamme wird nicht abgeschnitten`,
       'Luft ' + x.luft + ' px');
    ok(x.ueberReif > 20, `Profilkopf Stufe ${x.stufe}: die Flamme kommt über den Reif`,
       'oben ' + x.ueberReif + ' px');
  });

  console.log('\n═══ 10. DIE SIEGESSERIE STEHT NUR AM AVATAR ═══');
  // Neben dem Namen stand dieselbe laufende Serie ein zweites Mal, als
  // Flammensymbol — seit sie am Avatar brennt [§C26], sagte die Seite
  // dieselbe Zahl zweimal in zwei Bildsprachen. Für NIEDERLAGEN gibt es am
  // Avatar kein Zeichen, also behalten sie ihres.
  const inline = JSON.parse(await K(`JSON.stringify([20,9,7,5,3,2,1,0,-1,-2,-3,-4,-5,-6,-7,-9]
    .map(cs => [cs, lossStreakInline(cs)]))`));
  const siege = inline.filter(([cs]) => cs > -3);
  ok(siege.every(([, h]) => h === ''),
     'kein Zeichen neben dem Namen, solange nichts verloren ist',
     siege.filter(([, h]) => h !== '').map(([cs]) => cs).join(', '));
  const pleiten = inline.filter(([cs]) => cs <= -3);
  ok(pleiten.every(([, h]) => h.indexOf('streak-badge fire') >= 0),
     'ab drei Niederlagen steht das Zeichen da',
     pleiten.filter(([, h]) => !h).map(([cs]) => cs).join(', '));
  // Dieselben Schwellen wie beim Feuer: 3, 5, 7. Zwei Leitern mit
  // verschiedenen Stufen wären zwei Aussagen über dieselbe Sache.
  // Der Name des Symbols steht nicht im Ergebnis — geprüft wird deshalb,
  // WO es wechselt: innerhalb einer Stufe gleich, an der Schwelle anders.
  const zn = cs => inline.find(x => x[0] === cs)[1].replace(/ title="[^"]*"/, '');
  const stufig = zn(-3) === zn(-4) && zn(-5) === zn(-6) && zn(-7) === zn(-9)
              && zn(-3) !== zn(-5) && zn(-5) !== zn(-7);
  ok(stufig, 'die Tropfen steigen bei 3, 5 und 7 — wie das Feuer',
     [[-3,-4],[-5,-6],[-7,-9]].map(([a,b]) => a + '=' + b + ':' + (zn(a)===zn(b)))
       .join(' ') + ' · 3→5:' + (zn(-3)!==zn(-5)) + ' 5→7:' + (zn(-5)!==zn(-7)));
  // Und es gibt nur EIN Bauteil dafür [§C27]. Wer ein zweites baut,
  // schreibt fast sicher wieder class="streak-badge" ohne `fire`.
  const zweitZeichen = (code.match(/class="streak-badge(?! fire)/g) || []).length;
  ok(zweitZeichen === 0, 'kein zweites Zeichen neben dem Namen',
     zweitZeichen + ' Fundstellen');

  // ── Alles steht in der Mitte ───────────────────────────────────────
  // Gemessen wird die Tinte, nicht die Box: bei einem Zeichen die Geometrie
  // (getBBox, über getScreenCTM auf den Bildschirm), bei Initialen und
  // Ziffern die Glyphen (Canvas, in 200 px gemessen und zurückgerechnet —
  // Chromium rundet die Maße auf ganze Pixel). Vorher saß das Zeichen in
  // den Kacheln des Monatsrückblicks 6,5 px über der Mitte, die Initialen in
  // der Tabelle einer Partie 5,6 px, das Gesicht im Wappen des Vergleichs
  // 3,5 px über dem Reif — jedes Mal, weil eine Regel für die `span` daneben
  // auch die Kachel oder das Gesicht traf —, und 141 der 272 Zeichen des
  // Katalogs lagen schon in ihrem eigenen Feld daneben.
  {
    const {createHarness} = require('../tools/performance.cjs');
    const h = await createHarness({kontext:{reducedMotion:'reduce'}});
    try {
      await h.page.addStyleTag({url:'https://fonts.googleapis.com/css2?family=Archivo+Black&family=Sometype+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@400;500;600;700&display=swap'}).catch(() => {});
      // Jedes Zeichen des Katalogs in seinem 24er-Feld.
      const katalog = await h.page.evaluate(() => {
        const ICONS = window.__perfEval('ICONS'), out = [];
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('width', '240'); svg.setAttribute('height', '240');
        svg.style.cssText = 'position:absolute;left:0;top:0'; document.body.appendChild(svg);
        Object.keys(ICONS).forEach(k => { svg.innerHTML = ICONS[k]; const b = svg.getBBox();
          out.push({k, dx:b.x + b.width / 2 - 12, dy:b.y + b.height / 2 - 12, raus:b.x < -.01 || b.y < -.01 || b.x + b.width > 24.01 || b.y + b.height > 24.01}); });
        svg.remove(); return out;
      });
      const schief = katalog.filter(x => Math.abs(x.dx) > .5 || Math.abs(x.dy) > .5 || x.raus)
        .sort((a, b) => Math.max(Math.abs(b.dx), Math.abs(b.dy)) - Math.max(Math.abs(a.dx), Math.abs(a.dy)));
      ok(katalog.length > 200 && schief.length === 0,
        'jedes Zeichen des Katalogs steht in der Mitte seines Felds, auf eine halbe Einheit, und ragt nicht hinaus',
        schief.length + ' von ' + katalog.length + ': ' + schief.slice(0, 5).map(x => x.k + ' ' + x.dx.toFixed(1) + '/' + x.dy.toFixed(1) + (x.raus ? ' ragt hinaus' : '')).join(', '));

      const MESS = () => {
        const out = {kachel:[], wappen:[], schrift:[]};
        const sicht = e => { const r = e.getBoundingClientRect(); if(r.width < 3 || r.height < 3) return false;
          for(let x = e; x && x.nodeType === 1; x = x.parentElement){ const s = getComputedStyle(x);
            if(s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .05) return false; }
          return true; };
        const rahmen = e => { if(!e || e.nodeType !== 1 || e.tagName === 'svg') return false; const s = getComputedStyle(e);
          const bg = (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') || s.backgroundImage !== 'none';
          const bd = ['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s['border' + k + 'Width']) > 0 && s['border' + k + 'Style'] !== 'none');
          return bg || bd || s.boxShadow !== 'none'; };
        const rahmenVon = (e, gr) => { for(let x = e, i = 0; x && i < 4; x = x.parentElement, i++){
            if(!rahmen(x)) continue; const r = x.getBoundingClientRect();
            return r.width <= gr * 3.2 + 8 && r.height <= gr * 3.2 + 8 && r.width <= 120 && r.height <= 120 ? x : null; } return null; };
        const name = e => { const c = typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
          const p = e.parentElement, pc = p && typeof p.className === 'string' ? p.className.trim().split(/\s+/)[0] : '';
          return (pc ? '.' + pc + ' > ' : '') + e.tagName.toLowerCase() + (c ? '.' + c : ''); };
        const mitte = r => ({x:(r.left + r.right) / 2, y:(r.top + r.bottom) / 2});
        const abw = (a, b) => { const p = mitte(a), q = mitte(b); return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)); };
        document.querySelectorAll('svg').forEach(svg => {
          if(svg.parentElement && svg.parentElement.closest('svg')) return;
          if(!sicht(svg)) return; const r = svg.getBoundingClientRect(); if(r.width > 110 || r.height > 110) return;
          let bb; try { bb = svg.getBBox(); } catch(e){ return; } if(!bb || (bb.width < .5 && bb.height < .5)) return;
          const m = svg.getScreenCTM(); if(!m) return;
          const p = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
          const ink = {left:Math.min(...p.map(q => q.x)), right:Math.max(...p.map(q => q.x)), top:Math.min(...p.map(q => q.y)), bottom:Math.max(...p.map(q => q.y))};
          // Eine Kachel, ein Kreis, ein Chip, der nur dieses Zeichen trägt.
          const f = rahmenVon(svg.parentElement, Math.max(ink.right - ink.left, ink.bottom - ink.top));
          if(f && !f.textContent.trim() && [...f.querySelectorAll('svg')].filter(x => !x.parentElement.closest('svg') && sicht(x)).length === 1)
            out.kachel.push({n:name(f), d:abw(ink, f.getBoundingClientRect())});
        });
        document.querySelectorAll('svg.ins').forEach(svg => {
          if(!sicht(svg)) return; const av = [...svg.parentElement.children].find(c => c !== svg && (c.classList.contains('av') || c.classList.contains('rav-av')));
          if(!av || !sicht(av)) return; const m = svg.getScreenCTM(); if(!m) return;
          const p = new DOMPoint(50, 50).matrixTransform(m);
          out.wappen.push({n:name(svg.parentElement.parentElement || svg.parentElement), d:abw({left:p.x, right:p.x, top:p.y, bottom:p.y}, av.getBoundingClientRect())});
        });
        const cv = document.createElement('canvas').getContext('2d');
        document.querySelectorAll('body *').forEach(e => {
          if(e.closest('svg')) return;
          const tn = [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim());
          if(tn.length !== 1 || [...e.children].some(c => c.textContent.trim())) return;
          let t = tn[0].textContent.trim(); if(t.length > 3 || !sicht(e)) return;
          const s = getComputedStyle(e); if(s.textTransform === 'uppercase') t = t.toUpperCase();
          const range = document.createRange(); range.selectNodeContents(tn[0]); const lr = range.getBoundingClientRect();
          const k = parseFloat(s.fontSize) / 200;
          cv.font = s.fontStyle + ' ' + s.fontWeight + ' 200px ' + s.fontFamily;
          try { cv.letterSpacing = s.letterSpacing === 'normal' ? '0px' : (parseFloat(s.letterSpacing) / k) + 'px'; } catch(x){}
          const mt = cv.measureText(t), q = v => v * k;
          const fh = q(mt.fontBoundingBoxAscent) + q(mt.fontBoundingBoxDescent);
          const y0 = lr.top + (lr.height - fh) / 2 + q(mt.fontBoundingBoxAscent);
          const ink = {left:lr.left - q(mt.actualBoundingBoxLeft), right:lr.left + q(mt.actualBoundingBoxRight), top:y0 - q(mt.actualBoundingBoxAscent), bottom:y0 + q(mt.actualBoundingBoxDescent)};
          const f = rahmen(e) ? e : rahmenVon(e.parentElement, Math.max(ink.right - ink.left, ink.bottom - ink.top));
          // Nur ein Rahmen, der allein diese Schrift trägt: ein Gesicht, ein Abzeichen.
          if(f && f.textContent.replace(/\s+/g, '').toLowerCase() === tn[0].textContent.replace(/\s+/g, '').toLowerCase()
             && ![...f.querySelectorAll('svg')].some(x => sicht(x) && x.getBoundingClientRect().width > 4))
            out.schrift.push({n:name(f) + ' «' + t + '»', d:abw(ink, f.getBoundingClientRect())});
        });
        return out;
      };
      const ZU = `try { closeBadgePopover(); } catch(e){} try { closeNewsDetail(); } catch(e){} for(let i = 0; i < 6; i++){ try { closeSheet(true); } catch(e){} } 0`;
      const ids = require('../tools/performance.cjs').fixtures.ids;
      const ANSICHTEN = [
        `tab='ranking';period='season';render()`, `tab='ranking';period='all';render()`, `tab='positions';render()`,
        `tab='awards';awView='awards';render()`, `tab='awards';awView='rekorde';rekKammer='';render()`, `tab='awards';awView='chronik';render()`,
        `tab='teams';render()`, `tab='history';histFilter='all';_histPage=0;render()`, `tab='match';render()`, `tab='settings';render()`,
        `tab='ranking';render();showPlayer('${ids[8]}')`, `showPlayer('${ids[3]}')`, `showPlayerBadges('${ids[8]}')`, `showPlayerH2HList('${ids[8]}')`,
        `showPlayerSeasons('${ids[8]}')`, `showLaufbahn('${ids[8]}')`, `showRangSystem()`, `showH2H('${ids[8]}','${ids[9]}')`,
        `showTeam('${ids[8]}','${ids[9]}')`, `showMatchDetail(matches[matches.length-1].id)`, `showPotwRecap()`, `showPotdRecap()`,
        `showSeasonRecap(seasons[seasons.length-1])`, `showPositionHistory()`, `showAward('upset')`, `openTopList('upset')`,
        `showLigaChronik()`, `showSeasonTable(seasons[seasons.length-1].id)`, `showChronicle(CHRONICLES[0].id)`,
        `showBadgePopover(getCachedBadges('${ids[8]}')[0].id,'${ids[8]}')`,
        `_cache._stories=_buildStories();_cache._consolFrom=null;_cache._frischVon=null;openNewsFeed()`
      ];
      const alle = {kachel:[], wappen:[], schrift:[]}, fehlerAnsicht = [];
      const messe = async code => {
        try { await h.K(ZU); await h.K(code); } catch(e){ fehlerAnsicht.push(code.slice(0, 40) + ': ' + String(e).slice(0, 80)); return; }
        await h.page.waitForTimeout(80);
        await h.page.evaluate(() => { document.querySelectorAll('.nf-card').forEach(c => { c.style.contentVisibility = 'visible'; });
          document.getAnimations().forEach(a => { try { a.finish(); } catch(e){} }); });
        const r = await h.page.evaluate(MESS);
        Object.keys(alle).forEach(k => alle[k].push(...r[k]));
      };
      await h.K(`tab='ranking';render();0`); await h.page.waitForTimeout(1500);
      await h.page.evaluate(() => document.fonts.ready);
      for(const c of ANSICHTEN) await messe(c);
      // Je Art eine Story im Blatt.
      const blaetter = JSON.parse(await h.K(`JSON.stringify((() => { const je = {};
        getStoriesCache().forEach(s => { const d = s.dataRef || {}, k = (d.type || '-') + ':' + (d.sub || d.quelle || d.periode || ''); if(!je[k]) je[k] = s.id; });
        return Object.values(je); })())`));
      for(const id of blaetter) await messe(`openNewsFeed(); openNewsDetail(${JSON.stringify(id)})`);
      const schlimm = (l, g) => { const je = new Map(); l.filter(x => x.d > g).forEach(x => { if(!je.has(x.n) || je.get(x.n) < x.d) je.set(x.n, x.d); });
        return [...je].sort((a, b) => b[1] - a[1]).map(([n, d]) => n + ' ' + d.toFixed(1) + ' px'); };
      const k1 = schlimm(alle.kachel, .75), k2 = schlimm(alle.wappen, .5), k3 = schlimm(alle.schrift, 1.5);
      ok(fehlerAnsicht.length === 0 && alle.kachel.length > 500 && k1.length === 0,
        'in jeder Ansicht, jedem Blatt und jeder Karte steht das Zeichen in der Mitte seiner Kachel, seines Kreises oder Chips',
        fehlerAnsicht[0] || (k1.slice(0, 4).join(' | ') || alle.kachel.length + ' gemessen'));
      ok(alle.wappen.length > 100 && k2.length === 0,
        'jedes Gesicht im Wappen sitzt auf der Mitte des Reifs',
        k2.slice(0, 4).join(' | ') || alle.wappen.length + ' gemessen');
      ok(alle.schrift.length > 300 && k3.length === 0,
        'Initialen und Ziffern stehen in der Mitte ihres Gesichts oder Abzeichens',
        k3.slice(0, 4).join(' | ') || alle.schrift.length + ' gemessen');
    } finally { await h.browser.close(); }
  }

  // Die Knöpfe eines Formulars stehen unten im Blatt, auch wenn darüber
  // achtzehn Reihen Bilder liegen: vorher musste man zum Speichern ganz
  // nach unten. Gemessen am Profil, oben und ganz unten im Blatt.
  {
    const {createHarness} = require('../tools/performance.cjs');
    const h = await createHarness({daten:{players:[{id:'p1', name:'Leon', hidden:false, elo:0, atk:.5}], matches:[], seasons:[]},
      kontext:{viewport:{width:390, height:844}, reducedMotion:'reduce'}});
    try {
      await h.K(`showEditPlayer('p1')`);
      await h.page.waitForTimeout(500);
      const lage = () => h.page.evaluate(() => {
        const sh = document.getElementById('sheet'), r = sh.getBoundingClientRect();
        const z = ['editCancel', 'editSave'].map(id => document.getElementById(id).getBoundingClientRect());
        return {lang:sh.scrollHeight > sh.clientHeight * 1.5,
          drin:z.every(b => b.top >= r.top && b.bottom <= r.bottom && b.height > 30),
          unten:z.every(b => r.bottom - b.bottom < 40)};
      });
      const oben = await lage();
      await h.page.evaluate(() => { const s = document.getElementById('sheet'); s.scrollTop = s.scrollHeight; });
      await h.page.waitForTimeout(150);
      const ende = await lage();
      ok(oben.lang && oben.drin && oben.unten && ende.drin && ende.unten,
        'Abbrechen und Speichern stehen im Profil unten im Blatt, ohne Scrollen',
        JSON.stringify({oben, ende}));
    } finally { await h.browser.close(); }
  }

  // ── Bei 320 px passt jede Aufschrift in ihren Kasten ────────────────
  // Gemessen ragten „SIEGQUOTE" und „TORBILANZ" aus der Kennzahl des
  // Profils, „LIEBLINGSGEGNER", „ANGSTGEGNER" und „SCHWÄCHSTER" aus der
  // halben Karte der Beziehungen und „GRÖSSTE ÜBERRASCHUNG" aus dem
  // Tagesrückblick.
  {
    const {createHarness} = require('../tools/performance.cjs');
    const h = await createHarness({kontext:{viewport:{width:320, height:740}}});
    try {
      const schmal = [];
      const messen = async (code, sel) => {
        await h.K(`closeSheet(true);${code}`);
        await h.page.waitForTimeout(600);
        schmal.push(...await h.page.evaluate(sel => [...document.querySelectorAll(sel)]
          .filter(e => e.getBoundingClientRect().width > 0 && e.scrollWidth > e.clientWidth + 1)
          .map(e => e.textContent.trim().slice(0, 30)), sel));
      };
      // Unter der Spitze im Profil stand „diese Sai…“, in der Tagesrangliste
      // „ab 3 Siegen · die meisten Siege“ gekürzt, in der Liga-Chronik der
      // Beiname neben sieben Haltern, im Blatt des Zirkus der zweite Name
      // eines Duos halb, im Rekorde-Reiter der Beiname und der Halter.
      await messen(`showPlayer(players[0].id)`, '.pp-k .l, .pp-r-rich .l, .pp-et-col .sub');
      await messen(`showPotdRecap({force:true})`, '.rcp-aw-label');
      await messen(`tab='positions';render()`, '.rmeta');
      await messen(`tab='ranking';period='day';render()`, '.wk-hl-label, .wk-hl-detail, .nw-h .l, .nw-h .m');
      await messen(`tab='awards';awView='chronik';render()`, '.lc-cell .n');
      await messen(`tab='awards';awView='rekorde';render()`, '.rek-nt, .rek-hn');
      await messen(`showLigaChronik()`, '.chline .n');
      await messen(`tab='awards';awView='awards';render();showAward('zirkus')`, '.bl-lz-z .n');
      await messen(`tab='ranking';period='all';render()`, '.ui-tabs button');
      // In den Blättern der Storys liegt nichts auf etwas anderem: gemessen
      // lagen „Chance vorher“ und „Elo der Sieger“ ineinander, die Wappen
      // des Bands auf dem Stand, „+11 +22“ auf „Chance vorher“, ein Gesicht
      // der Anzeige halb hinter dem Kartenrand, und im Saison-Endspurt brach
      // jeder Name Buchstabe für Buchstabe senkrecht um.
      const imBlatt = JSON.parse(await h.K(`(()=>{ closeSheet(true); tab='ranking'; render();
        let st=getStoriesCache()||[]; if(!st.length){ _cache._stories=_buildStories()||[]; st=_cache._stories; }
        const R=e=>e.getBoundingClientRect(), ueber=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
        const paare=(xs,ys,was,id)=>{ for(const x of xs) for(const y of ys) if(x!==y&&ueber(R(x),R(y))) f.push(id+' '+was+' '+x.textContent.trim().slice(0,14)+' / '+y.textContent.trim().slice(0,14)); };
        const zeilen=e=>{ const r=document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map(q=>Math.round(q.top))).size; };
        const f=[], n={szenen:0,gesichter:0,zahlen:0,endspurt:0}, nd=document.getElementById('nd');
        const pruef=(wo,s)=>{
          for(const a of wo.querySelectorAll('.sz')){ n.szenen++; const r=R(a), tx=[...a.querySelectorAll('text')], av=[...a.querySelectorAll('.sz-g .av,.sz-w .av')]; n.zahlen+=tx.length;
            paare(tx,tx.concat(av),'Szene',s.id);
            for(const e of av.concat(tx)){ n.gesichter++; const q=R(e); if(q.left<r.left-1||q.right>r.right+1) f.push(s.id+' am Rand '+e.textContent.trim().slice(0,12)); } }
          for(const e of wo.querySelectorAll('.nd-es-z > b')){ n.endspurt++; if(!/\\s/.test(e.textContent.trim())&&zeilen(e)>1) f.push(s.id+' Name '+e.textContent.trim()); } };
        for(const s of st){ openNewsDetail(s.id); pruef(nd,s); closeNewsDetail(); }
        // Welche Köpfe im Fenster des Feeds stehen, wechselt; jeder, den die
        // Wahl kennt, wird deshalb einmal in der Breite des Blatts gemessen.
        const probe=document.createElement('div'), da={}; probe.style.cssText='position:absolute;left:0;top:0;width:296px'; document.body.append(probe);
        _spBasis().chrono.forEach(m=>{ const v=_spScoreSnapshot(m); if(v&&!da[v.key]) da[v.key]=[v,m]; });
        for(const k of Object.keys(da)){ probe.innerHTML='<div class="nd-buehne">'+_spScoreBild(...da[k])+'</div>'; document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}}); pruef(probe,{id:'Kopf '+k}); }
        probe.remove();
        return JSON.stringify({f:[...new Set(f)],n}); })()`));
      ok(schmal.length === 0, 'Bei 320 px passt jede Aufschrift in Profil, Tagesrückblick, Positionen, Tagesrangliste, Chronik, Rekorden, Liga-Chronik, Award-Blatt und Ewiger Tafel in ihren Kasten',
        schmal.join(' | '));
      ok(!imBlatt.f.length && Object.values(imBlatt.n).every(x => x > 0),
        'Bei 320 px liegt in den Storys keine Zahl einer Szene auf einer anderen oder auf einem Gesicht, nichts ragt über ihren Rand, und kein Name im Saison-Endspurt bricht im Wort',
        JSON.stringify(imBlatt.n) + (imBlatt.f.length ? ' — ' + imBlatt.f.slice(0, 5).join(' | ') : ''));
    } finally { await h.browser.close(); }
  }

  // ── Eine Liga nach dreißig Saisons ────────────────────────────────
  // Die Testliga, dreißig Monate lang wiederholt: so sieht die Liga nach
  // zweieinhalb Jahren aus. Gemessen stand dann die gewählte Saison hinter
  // dem rechten Rand der Leiste, im Saison-Rückblick waren die jüngsten
  // Saisons links aus der Leiste geschoben und nicht mehr erreichbar, die
  // Platzzahl „12“ am Positionsverlauf ragte aus der Grafik, und die Reihe
  // der Chronik zeigte acht Monate unter „seit“ einem Monat, der weiter
  // zurücklag. Die Torbilanz ist bei 14 000 Partien vierstellig mit
  // Vorzeichen („−4980“); die Kachel nimmt eine längere Zahl kleiner auf,
  // statt sie abzuschneiden.
  {
    const {createHarness} = require('../tools/performance.cjs');
    const LIGA = require('../tools/performance.cjs').fixtures;
    const MONATE = 30, PRO_MONAT = 29;
    const quelle = LIGA.matches.slice().sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const step = Math.max(1, Math.floor(quelle.length / PRO_MONAT));
    const auswahl = quelle.filter((_, i) => i % step === 0);
    const t0 = new Date(auswahl[0].created_at).getTime(), t1 = new Date(auswahl[auswahl.length - 1].created_at).getTime();
    const lm = [], ls = [];
    for(let k = MONATE - 1; k >= 0; k--){
      const anf = new Date(2026, 7 - k, 1), end = k === 0 ? new Date(2026, 7, 26, 18) : new Date(2026, 8 - k, 0, 22);
      const id = `${anf.getFullYear()}-${String(anf.getMonth() + 1).padStart(2, '0')}`;
      ls.push({id, start_date:id + '-01', end_date:`${id}-${String(new Date(anf.getFullYear(), anf.getMonth() + 1, 0).getDate()).padStart(2, '0')}`});
      const span = end.getTime() - anf.getTime() - 86400000;
      auswahl.forEach((m, i) => {
        const f = (new Date(m.created_at).getTime() - t0) / (t1 - t0 || 1);
        let t = anf.getTime() + 3600000 * 17 + Math.floor(f * span / 86400000) * 86400000 + i * 60000;
        if(t > end.getTime()) t = end.getTime() - (i % 50) * 60000;
        lm.push(Object.assign({}, m, {id:`L${id}-${i}`, created_at:new Date(t).toISOString(), deltas:{}}));
      });
    }
    lm.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    const lh = await createHarness({kontext:{viewport:{width:390, height:844}},
      daten:{players:LIGA.players.map(p => Object.assign({}, p, {created_at:'2020-01-01T08:00:00.000Z'})), matches:lm, seasons:ls}});
    try {
      const warte = () => lh.page.waitForTimeout(500);
      // Die gewählte Saison steht ganz in der Leiste, in der Ansicht und im Rückblick.
      const imBild = () => lh.page.evaluate(() => [...document.querySelectorAll('.saisonwahl')]
        .filter(el => el.getBoundingClientRect().width > 0).map(el => {
          const on = el.querySelector('button.on'), r = el.getBoundingClientRect();
          if(!on) return 'ohne Wahl';
          const b = on.getBoundingClientRect();
          return b.left >= r.left - 1 && b.right <= r.right + 1 ? null : on.textContent.trim() + ' bei ' + Math.round(b.left) + '–' + Math.round(b.right) + ' in ' + Math.round(r.left) + '–' + Math.round(r.right);
        }).filter(Boolean));
      const sids = JSON.parse(await lh.K(`JSON.stringify(allPastSeasons().slice().sort())`));
      const raus = [];
      for(const sid of [sids[0], sids[Math.floor(sids.length / 2)], sids[sids.length - 1]]){
        await lh.K(`closeSheet(true);tab='awards';awView='awards';awPeriod='season';awSeasonId=${JSON.stringify(sid)};render()`);
        await warte();
        raus.push(...await imBild());
      }
      ok(sids.length >= 25 && !raus.length, `Bei ${sids.length} Saisons steht die gewählte ganz in der Leiste der Awards${raus.length ? ' — ' + raus.join(' | ') : ''}`);

      const rueck = [];
      for(const sid of [sids[0], sids[sids.length - 1]]){
        await lh.K(`closeSheet(true);showSeasonRecap({id:${JSON.stringify(sid)}})`);
        await lh.page.waitForTimeout(900);
        rueck.push(...await imBild());
        // Der erste Knopf ist erreichbar: eine mittig gesetzte Leiste, die
        // überläuft, schob ihn links aus dem Bild, wohin kein Wischen reicht.
        rueck.push(...await lh.page.evaluate(() => [...document.querySelectorAll('#sheet .saisonwahl')].map(el => {
          const a = el.firstElementChild; if(!a) return null;
          const vor = el.scrollLeft; el.scrollLeft = 0;
          const x = a.getBoundingClientRect().left - el.getBoundingClientRect().left;
          el.scrollLeft = vor;
          return x >= -1 ? null : 'erster Knopf ' + Math.round(-x) + ' px links außerhalb';
        }).filter(Boolean)));
      }
      ok(!rueck.length, `Im Saison-Rückblick steht die gewählte Saison in der Leiste, und jede ist erreichbar${rueck.length ? ' — ' + rueck.join(' | ') : ''}`);

      // Die Platzzahlen am Positionsverlauf stehen in seiner Grafik.
      await lh.K(`closeSheet(true);tab='ranking';period='season';rankMetric='elo';render()`);
      await warte();
      const posv = await lh.page.evaluate(() => [...document.querySelectorAll('.posv-mini svg')].map(svg => {
        const vb = svg.viewBox.baseVal;
        return [...svg.querySelectorAll('text')].map(t => { const b = t.getBBox(); return b.x >= vb.x && b.x + b.width <= vb.x + vb.width ? null : '„' + t.textContent + '“ bei x ' + b.x.toFixed(1); }).filter(Boolean);
      }));
      ok(posv.length > 0 && !posv.flat().length, `Die Platzzahlen stehen in der Grafik des Positionsverlaufs${posv.length ? (posv.flat().length ? ' — ' + posv.flat().join(' | ') : '') : ' — keine Grafik'}`);

      // Die Reihe der Chronik zeigt den Anfang der Serie.
      const reihe = JSON.parse(await lh.K(`(() => {
        const pm = pmap(), nameOf = pid => (pm[pid] || {}).name || '?';
        // Zehn Tage nach dem Monatsschluss: die Reihe meldet sich nur in
        // den ersten Wochen nach einem geschlossenen Monat.
        const jetzt = new Date(2026, 7, 10, 12);
        const t = _ambientTemplatePool(jetzt, pm, nameOf).find(x => x.key === 'chronik_reihe');
        const monate = allPastSeasons().filter(s => seasonEnd(s).getTime() <= jetzt.getTime()).length;
        const aus = [];
        for(let s = 1; s <= 40; s++){
          let k = s; const rng = () => (k = (k * 9301 + 49297) % 233280) / 233280;
          const c = t && t.make(rng); if(!c) continue;
          const b = c.dataRef.bild, lauf = (b.art === 'reihe' || b.art === 'gold' ? b.lauf : null);
          if(lauf == null) continue;
          aus.push([c.title, lauf, b.z.length, monate]);
        }
        return JSON.stringify(aus);
      })()`));
      const lang = reihe.filter(([, lauf]) => lauf > 8);
      const kurz = lang.filter(([, lauf, n, monate]) => n < Math.min(24, lauf + 1, monate));
      ok(lang.length > 0 && !kurz.length, `Eine Serie über ${8} Monate steht in der Reihe der Chronik von ihrem Anfang an (${lang.length} Fälle${kurz.length ? ' — ' + kurz.slice(0, 2).map(x => x[0] + ': ' + x[2] + ' Zellen').join(' | ') : ''})`);

      // Lange Zahlen werden in der Kachel kleiner, statt über den Rand zu laufen.
      await lh.page.setViewportSize({width:320, height:740});
      await lh.K(`closeSheet(true);showPlayer(players[0].id)`);
      await lh.page.waitForTimeout(600);
      const kpi = await lh.page.evaluate(() => {
        const v = [...document.querySelectorAll('.pp-k .v')];
        const falsch = v.filter(e => e.style.getPropertyValue('--z') !== String(e.textContent.length)).map(e => e.textContent);
        // Sieben Zeichen, länger als jede gemessene Torbilanz.
        const e = v[0]; if(!e) return ['keine Kachel'];
        e.textContent = '−123456'; e.style.setProperty('--z', '7');
        const r = document.createRange(); r.selectNodeContents(e);
        const b = r.getBoundingClientRect(), k = e.parentElement.getBoundingClientRect();
        if(b.left < k.left || b.right > k.right) falsch.push('„−123456“ ' + Math.round(b.width) + ' px in ' + Math.round(k.width) + ' px');
        return falsch;
      });
      ok(!kpi.length, `Bei 320 px bleibt auch eine siebenstellige Zahl in ihrer Kachel${kpi.length ? ' — ' + kpi.join(' | ') : ''}`);

      // ── Der Fuß schwebt [§C27] ────────────────────────────────────────
      // „Verstanden", „Schließen" und „Zum Profil" standen unter dem letzten
      // Abschnitt; wer einen Rückblick nicht zu Ende las, fand keinen Weg
      // hinaus. Gemessen bei 390 × 844, oben und mitten im Blatt: jeder Knopf
      // des Fußes liegt frei im sichtbaren Teil, und kein Blatt sagt
      // „Verstanden".
      await lh.page.setViewportSize({width:390, height:844});
      const FUSS = [['Tagesrückblick', `showPotdRecap({force:true})`, '#sheet'], ['Wochenrückblick', `(()=>{const ws=new Set();for(const x of matches.map(mts).sort((a,b)=>b-a)){const d=new Date(x);d.setHours(12,0,0,0);d.setDate(d.getDate()-((d.getDay()+6)%7));const k=_potwKeyOf(d);if(ws.has(k))continue;ws.add(k);showPotwRecap({woche:k});if(document.getElementById('sheet').classList.contains('show'))return;}})()`, '#sheet'],
        ['Abschied', `zeigeAbschied(players[0].id,{})`, '#sheet'], ['Award', `showAward(Object.keys(AWARD_META)[0])`, '#sheet'],
        ['Partie', `showMatchDetail(matches[matches.length-1].id)`, '#sheet'],
        ['Story mit zwei Wegen', `(()=>{const st=getStoriesCache();let s=st.find(x=>{try{return _newsWeiterKnoepfe(x).length===2}catch(e){return false}});if(!s){s={id:'fuss-test',title:'Rückenwind',desc:'',when:new Date().toISOString(),cat:'fun',ic:'chartBar',dataRef:{type:'ambient',bild:{f:'aufwind',p:players[0].id,v:[0,40,90,120],k:0,d:120,vor:20,g:10,w:7,x:['1.12.','14.12.'],nb:null,tg:[['Mo 1.12.',40,3],['Mi 3.12.',50,4],['Fr 5.12.',30,3]]}}};_cache._stories=[s].concat(_cache._stories||[]);}openNewsDetail(s.id)})()`, '#nd'],
        ['Popover', `showBadgePopover(BADGES[0].id, players[0].id)`, '#bp']];
      const fussFehler = [];
      for(const [n, auf, sc] of FUSS){
        await lh.K(`closeSheet(true);try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};${auf};0`);
        await lh.page.waitForTimeout(800);
        // Solange das Fenster fährt, trägt der Fuß kein Glas (`faehrt`): unter
        // Last dauerte das länger als 800 ms, und die Knöpfe galten als deckend.
        for(let i = 0; i < 40 && await lh.page.evaluate(sc => { const c = document.querySelector(sc); return !!c && c.classList.contains('faehrt'); }, sc); i++) await lh.page.waitForTimeout(100);
        for(const anteil of [0, .5]){
          const f = await lh.page.evaluate(([sc, anteil]) => {
            const c = document.querySelector(sc), bg = c && c.closest('.sheet-bg, .nd-bg, .bp-bg');
            if(!c || !(c.classList.contains('show') || (bg && bg.classList.contains('show')))) return {f:'nicht offen'};
            c.scrollTop = Math.round((c.scrollHeight - c.clientHeight) * anteil);
            const fu = c.querySelector(':scope > .blatt-fuss:last-of-type'); if(!fu) return {f:'kein Fuß am Ende'};
            const r = c.getBoundingClientRect(), k = [...fu.querySelectorAll('.btn')];
            const aus = k.filter(b => { const x = b.getBoundingClientRect();
              const o = document.elementFromPoint(x.left + x.width / 2, x.top + x.height / 2);
              return x.bottom > r.bottom + .5 || x.top < r.top || !o || !b.contains(o); })
              .map(b => b.textContent.trim() || b.getAttribute('aria-label'));
            // Alle Knöpfe stehen gleich hoch, und kein Wort ist abgeschnitten.
            const hs = k.map(b => b.getBoundingClientRect().height);
            const hoch = Math.max(...hs) - Math.min(...hs) > 1 || Math.max(...hs) > 64 || k.some(b => b.scrollWidth > b.clientWidth + 1)
              ? k.map((b, i) => (b.textContent.trim() || 'Kreuz') + ' ' + Math.round(hs[i])) : [];
            // Der Fuß ist Glas: hinter ihm steht kein Band, und ein Knopf ohne
            // eigene Farbe lässt den Inhalt darunter durchscheinen. Ein
            // deckender Verlauf ließ das Blatt an dieser Stelle zu Ende
            // aussehen, obwohl darunter noch Abschnitte kamen.
            const fs = getComputedStyle(fu), alpha = c => { if(c === 'transparent') return 0; let m = c.match(/\/\s*([\d.]+)(%?)\s*\)\s*$/); if(m) return m[2] ? m[1] / 100 : +m[1]; m = c.match(/^rgba\([^,]+,[^,]+,[^,]+,\s*([\d.]+)\)/); return m ? +m[1] : 1; };
            const band = fs.backgroundImage !== 'none' || alpha(fs.backgroundColor) > 0 ? 'Band hinter dem Fuß' : '';
            const dicht = k.filter(b => /ghost|gefahr/.test(b.className)).filter(b => { const bs = getComputedStyle(b);
              return alpha(bs.backgroundColor) > .7 || !/blur/.test(bs.backdropFilter || bs.webkitBackdropFilter || ''); })
              .map(b => b.textContent.trim() || 'Kreuz');
            // Das Randlicht eines Fensters läuft über dem Fuß: darunter brach es dort ab.
            let unter = '';
            if(c.matches('.nd, .bp')){ const kl = document.createElement('span'); kl.className = 'kl kl-innen'; c.appendChild(kl);
              if((+getComputedStyle(kl).zIndex || 0) <= (+getComputedStyle(fu).zIndex || 0)) unter = 'Randlicht unter dem Fuß'; kl.remove(); }
            // Neben „Schließen“ steht EIN Weg: ein Fun Fact trug zwei Wege und
            // ein rundes Kreuz, drei Knöpfe, und die Wörter brachen.
            const zuK = fu.querySelector('[data-zu]');
            return {zwei:k.length === 2 && k[1] === zuK && k[1].textContent.trim() === 'Schließen', f:[
              zuK && k.length > 2 ? 'mehr als ein Weg neben Schließen: ' + k.map(b => b.textContent.trim() || 'Kreuz').join(', ') : '',
              aus.length ? 'verdeckt: ' + aus.join(', ') : '', hoch.length ? 'ungleich oder abgeschnitten: ' + hoch.join(', ') : '',
              band, unter, dicht.length ? 'deckender Knopf: ' + dicht.join(', ') : '',
              // Trägt der Fuß den Weg hinaus, steht oben kein zweites Kreuz.
              fu.querySelector('[data-zu]') && [...c.querySelectorAll('.sheet-zu')].some(x => x.getClientRects().length) ? 'Kreuz oben und Schließen unten' : '',
              // Eine Story behält ihr Kreuz oben rechts, auch über „Schließen“.
              c.matches('.nd') && ![...c.querySelectorAll('.nd-x')].some(x => x.getClientRects().length) ? 'Story ohne Kreuz' : '',
              !fu.querySelector('[data-zu]') && /Schließen/.test(fu.textContent + [...fu.querySelectorAll('[aria-label]')].map(x => x.getAttribute('aria-label')).join(' ')) ? 'Schließen ohne Marke' : '',
              /Verstanden/.test(c.textContent) ? '„Verstanden"' : ''].filter(Boolean).join('; ')};
          }, [sc, anteil]);
          if(n === 'Story mit zwei Wegen' && !f.zwei) fussFehler.push(n + (anteil ? ' (Mitte)' : '') + ': nicht ein Weg und Schließen');
          if(f.f) fussFehler.push(n + (anteil ? ' (Mitte)' : '') + ': ' + f.f);
        }
      }
      ok(!fussFehler.length, `In Rückblicken, Abschied, Award, Partie, Story und Popover schwebt der Fuß frei im sichtbaren Teil, auch mitten im Blatt, kein Knopf heißt „Verstanden", neben „Schließen“ steht ein Weg, der wichtigere, und kein Wort ist abgeschnitten${fussFehler.length ? ' — ' + fussFehler.join(' | ') : ''}`);
      // Ein Kreuz, überall dasselbe [§C27]: oben im Blatt, im Kopf einer Story,
      // auf der Hinweiskarte rund, im Ring der
      // Akzentfarbe, und es kommt einmal herein. Vorher war das obere ein grauer
      // Kasten mit runden Ecken und das einer Story ein graues Textzeichen „ד.
      {
        const kreuze = [], zu = `closeSheet(true);try{closeNewsDetail()}catch(e){};`;
        const messen = async js => { await lh.K(`(()=>{${zu}${js};return 0})()`); await lh.page.waitForTimeout(250);
          kreuze.push(...await lh.page.evaluate(() => [...document.querySelectorAll('.sheet-zu,.nd-x,.ek-zu')]
            .filter(b => b.getClientRects().length).map(b => { const c = getComputedStyle(b);
              return {k:b.className, r:c.borderRadius, f:c.color, rand:c.borderTopColor, svg:!!b.querySelector('svg')}; }))); };
        await messen(`openSheet('<div style="height:400px">'+vorschauHtml('clock','Probe','Ein Satz.')+'</div>')`);
        await messen(`openNewsDetail(getStoriesCache()[0].id)`);
        await lh.K(`(()=>{${zu}return 0})()`);
        const bewegt = await lh.page.evaluate(() => { const alle = [];
          const lauf = rs => { for(const r of rs){ if(r.selectorText) alle.push(r); else if(r.cssRules) lauf(r.cssRules); } };
          for(const s of document.styleSheets){ try{ lauf(s.cssRules); }catch(e){} }
          return ['.ek-zu', '.sheet-zu', '.nd-x'].filter(k => !alle.some(r => r.selectorText.includes(k) && /zuDa/.test(r.style.animationName || '') && r.selectorText.includes(' svg'))); });
        const arten = new Set(kreuze.map(x => x.k)), eins = x => new Set(kreuze.map(x)).size === 1;
        const kf = [['sheet-zu', 'ek-zu', 'nd-x'].filter(k => !arten.has(k)).map(k => 'fehlt: ' + k).join(', '),
          kreuze.filter(x => x.r !== '50%' || !x.svg).map(x => x.k + ' ' + x.r + (x.svg ? '' : ' ohne Zeichnung')).join(', '),
          eins(x => x.f) ? '' : 'Farben: ' + kreuze.map(x => x.k + ' ' + x.f).join(', '),
          eins(x => x.rand) ? '' : 'Ringe: ' + kreuze.map(x => x.k + ' ' + x.rand).join(', '),
          bewegt.length ? 'kommt nicht herein: ' + bewegt.join(', ') : ''].filter(Boolean).join('; ');
        ok(!kf, `Das Kreuz in Blatt, Story und Hinweiskarte ist dasselbe: rund, im Ring der Akzentfarbe, und es kommt einmal herein${kf ? ' — ' + kf : ''}`);
      }
      // Die Prestige-Bilanz der Tafel: Säule und Betrag haben eine Farbe,
      // Gold hinauf, Rot hinab. Ein grüner Pfeil vor goldenen Zahlen war eine
      // Farbe zu viel.
      await lh.K(`(()=>{closeSheet(true);try{closeNewsDetail()}catch(e){};const lb={};lb[players[0].id]={vor:1000,nach:1040};lb[players[1].id]={vor:1000,nach:970};
        const d=document.createElement('div');d.id='pbTest';d.className='nf-card';d.style.cssText='width:340px;position:relative;z-index:999;content-visibility:visible';d.innerHTML=_tafelBilanz({dataRef:{type:'rekord_geholt',laufbahn:lb}});
        document.body.appendChild(d);return 0;})()`);
      const bilanz = await lh.page.evaluate(() => {
        const t = [...document.querySelectorAll('#pbTest text.sz-n')].map(e => ({v:e.textContent, f:getComputedStyle(e).fill}));
        const s = [...document.querySelectorAll('#pbTest .sz-hoch')].map(e => ({ab:e.classList.contains('um'), f:e.getAttribute('fill') || (e.querySelector('[fill]') || e).getAttribute('fill')}));
        const f = v => { const d = document.createElement('i'); d.style.color = 'var(--' + v + ')'; document.body.appendChild(d); const c = getComputedStyle(d).color; d.remove(); return c; };
        const r = {t, s, gold:f('gold'), rot:f('red')}; document.getElementById('pbTest').remove(); return r;
      });
      ok(bilanz.t.map(x => x.v).join() === '+40,−30' && bilanz.t[0].f === bilanz.gold && bilanz.t[1].f === bilanz.rot && bilanz.s.length === 2 && !bilanz.s[0].ab && bilanz.s[1].ab,
        'Die Prestige-Bilanz der Tafel trägt Gold hinauf und Rot hinab, Säule und Betrag', JSON.stringify(bilanz));
      // ── Das Kreuz in der Leiste, der Titel, kein Pfeil zurück ───────────
      // Nach dem ersten Wischen stand in einem langen Blatt nirgends mehr, wessen
      // Profil man liest. Über einem anderen Blatt stand links ein Pfeil mit dessen
      // Namen, und das Kreuz schloss den ganzen Stapel: der Pfeil tat, was Wischen
      // ohnehin tut, und das Kreuz mehr, als man erwartete. Jetzt geht das Kreuz
      // eine Ebene zurück, und es steht ganz in der Leiste — es ragte 6 px in die
      // Karte des Profils.
      await lh.K(`closeSheet(true);showPlayer(players[0].id);0`); await lh.page.waitForTimeout(700);
      const name = await lh.K(`players[0].name`);
      const leiste = () => lh.page.evaluate(() => { const l = document.querySelector('#sheet .sheet-leiste'), zu = document.querySelector('#sheet .sheet-zu');
        return {an:!!l && l.classList.contains('titel-an'), titel:((l && l.querySelector('.sheet-titel')) || {}).textContent || '',
          pfeil:!!document.querySelector('#sheet .sheet-zurueck'), profil:!!document.querySelector('#sheet .pp-name'),
          offen:document.getElementById('sheet').classList.contains('show'),
          // Das Kreuz steht ganz in der Leiste, über dem Inhalt darunter.
          frei:!!l && !!zu && zu.getBoundingClientRect().bottom <= l.getBoundingClientRect().bottom + .5,
          // Die deckende Fläche reicht bis unter den Titel: die Leiste selbst
          // ist nur so hoch wie der Griff, und die Linien einer Grafik liefen
          // durch den Titel.
          deckt:(() => { if(!l) return false; const b = getComputedStyle(l, '::before'), t = l.querySelector('.sheet-titel').getBoundingClientRect(),
            o = l.getBoundingClientRect().top + parseFloat(b.top); return parseFloat(b.opacity) > .99 && o <= t.top && o + parseFloat(b.height) >= t.bottom + 4; })()}; });
      const kreuz = async () => { await lh.page.evaluate(() => { const z = document.querySelector('#sheet .sheet-zu'); if(z) z.click(); }); await lh.page.waitForTimeout(1500); };
      const lOben = await leiste();
      await lh.page.evaluate(() => { document.getElementById('sheet').scrollTop = 900; });
      // Die Fläche blendet ein: gemessen wird, wenn sie steht. Unter Last war
      // sie nach einer festen Zeit noch halb durchsichtig.
      await lh.page.waitForFunction(() => { const l = document.querySelector('#sheet .sheet-leiste'); return l && parseFloat(getComputedStyle(l, '::before').opacity) > .99; }, null, {timeout:5000}).catch(() => {});
      const lUnten = await leiste();
      await lh.K(`sheetNav(()=>showPlayerH2HList(players[0].id));0`); await lh.page.waitForTimeout(1500);
      const lDrauf = await leiste();
      await kreuz();
      const lZurueck = await leiste();
      await kreuz();
      const lZu = await leiste();
      ok(!lOben.an && !lOben.pfeil && lOben.frei && lUnten.an && lUnten.deckt && lUnten.titel === name
        && !lDrauf.pfeil && !lDrauf.profil && lDrauf.frei && lZurueck.profil && lZurueck.offen && !lZu.offen,
        `Der Titel erscheint in der Leiste, sobald der Kopf weggescrollt ist, auf deckender Fläche bis unter den Titel; das Kreuz steht ganz in der Leiste, über einem Blatt steht kein Pfeil zurück, und das Kreuz geht eine Ebene zurück, dann schließt es`,
        JSON.stringify({lOben, lUnten, lDrauf, lZurueck, lZu}));
      await lh.K(`closeSheet(true);0`);
      // ── Die Aktion eines Blatts steht neben dem Kreuz ─────────────────
      // Der Stift zum Bearbeiten stand als eckiger Knopf in der Karte des
      // Profils, eine Handbreit unter dem Kreuz: zwei Knöpfe in derselben Ecke,
      // verschieden geformt und auf zwei Höhen.
      await lh.K(`closeSheet(true);showPlayer(players[0].id);0`); await lh.page.waitForTimeout(700);
      const akt = await lh.page.evaluate(() => {
        const l = document.querySelector('#sheet .sheet-leiste'), a = document.getElementById('ppEditBtn'), z = document.querySelector('#sheet .sheet-zu');
        if(!l || !a || !z) return {fehlt:[!!l, !!a, !!z]};
        const ra = a.getBoundingClientRect(), rz = z.getBoundingClientRect(), ca = getComputedStyle(a);
        return {inLeiste:l.contains(a), hoehe:Math.abs(ra.top - rz.top) < .5 && Math.abs(ra.height - rz.height) < .5,
          links:ra.right <= rz.left - 4 && rz.left - ra.right <= 14, rund:ca.borderRadius, w:Math.round(ra.width),
          einStift:document.querySelectorAll('#sheet #ppEditBtn').length};
      });
      await lh.page.evaluate(() => document.getElementById('ppEditBtn').click()); await lh.page.waitForTimeout(900);
      const aktBearb = await lh.page.evaluate(() => !!document.getElementById('editSave'));
      ok(akt.inLeiste && akt.hoehe && akt.links && akt.rund === '50%' && akt.w === 34 && akt.einStift === 1 && aktBearb,
        'Der Stift des Profils steht in der Leiste links neben dem Kreuz, rund, gleich groß und auf gleicher Höhe, und öffnet das Bearbeiten',
        JSON.stringify({akt, aktBearb}));
      await lh.K(`closeSheet(true);0`);
      // ── Beim Hereinfahren trägt der Fuß kein Glas ────────────────────
      // Safari zeichnete die Unschärfe der Knöpfe im skalierenden Popover kurz
      // versetzt: die Knöpfe klappten beim Öffnen nach unten aus [§C43].
      const glas = async auf => { await lh.K(`(()=>{closeSheet(true);try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};${auf};return 0})()`);
        const sofort = await lh.page.evaluate(() => { const b = document.querySelector('.bp-bg.show > #bp > .blatt-fuss:last-of-type .btn.ghost, .nd-bg.show > #nd > .blatt-fuss:last-of-type .btn.ghost');
          return b ? getComputedStyle(b).backdropFilter : 'kein Knopf'; });
        // Bis das Fenster steht, nicht eine feste Zeit: auf einer belegten
        // Maschine waren 600 ms zu kurz.
        await lh.page.waitForFunction(() => { const b = document.querySelector('.bp-bg.show > #bp > .blatt-fuss:last-of-type .btn.ghost, .nd-bg.show > #nd > .blatt-fuss:last-of-type .btn.ghost'); return b && getComputedStyle(b).backdropFilter !== 'none'; }, null, {timeout:5000}).catch(() => {});
        const dann = await lh.page.evaluate(() => { const b = document.querySelector('.bp-bg.show > #bp > .blatt-fuss:last-of-type .btn.ghost, .nd-bg.show > #nd > .blatt-fuss:last-of-type .btn.ghost');
          return b ? getComputedStyle(b).backdropFilter : 'kein Knopf'; });
        return {sofort, dann}; };
      const glasBp = await glas(`showBadgePopover(BADGES[0].id, players[0].id)`);
      const glasNd = await glas(`openNewsDetail(getStoriesCache()[0].id)`);
      ok([glasBp, glasNd].every(g => g.sofort === 'none' && /blur/.test(g.dann)),
        'Beim Öffnen von Popover und Story trägt der Fuß noch kein Glas, sobald das Fenster steht, trägt er es',
        JSON.stringify({glasBp, glasNd}));
      await lh.K(`(()=>{try{closeNewsDetail()}catch(e){};try{closeBadgePopover()}catch(e){};return 0})()`);
    } finally { await lh.browser.close(); }
  }

  console.log('\n' + '═'.repeat(60));
  console.log(fails === 0 ? `ALLE ${checks} CHECKS BESTANDEN` : `${fails} von ${checks} CHECKS FEHLGESCHLAGEN`);
  await browser.close();
  process.exit(fails === 0 ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
