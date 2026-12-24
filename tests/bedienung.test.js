// Eingaben werden sofort quittiert, teure Ansichten erst nach dem ersten
// Bild gebaut. Geprüft werden Reihenfolge und Arbeit, keine CI-Zeitgrenze.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness}=require('../tools/performance.cjs');
let checks=0,fails=0;
const ok=(c,s)=>{checks++;if(!c)fails++;console.log((c?'  ok  ':'  ✗   ')+s);};
(async()=>{
  const {browser,page,K,errors}=await createHarness();
  try{
    const start=await K(`(() => {
      tab='ranking';render();window.__renderFn=render;window.__renderZahl=0;
      render=function(){window.__renderZahl++;return window.__renderFn()};
      const main=document.getElementById('main'),alt=main.firstElementChild;
      document.querySelector('[data-nav="positions"]').click();
      return {markiert:document.querySelector('[data-nav="positions"]').classList.contains('on'),
        wartend:main.getAttribute('aria-busy')==='true',alt:alt===main.firstElementChild,
        ruht:main.inert,zahl:window.__renderZahl};})()`);
    ok(start.markiert,'Die gewählte Navigation antwortet im Eingabe-Aufruf');
    ok(start.wartend && start.alt && start.zahl===0,'Die teure Ansicht wartet auf das erste Rückmeldungsbild');
    ok(start.ruht,'Der alte Reiter ist während eines Tabwechsels nicht versehentlich bedienbar');
    await page.waitForFunction(()=>document.getElementById('main').getAttribute('aria-busy')!=='true');
    ok(await K('window.__renderZahl===1 && !document.getElementById("main").inert'),'Der Reiter wird einmal gebaut und wieder freigegeben');

    const burst=await K(`(() => {
      window.__renderZahl=0;
      for(const id of ['teams','awards','history','positions','history'])
        document.querySelector('[data-nav="'+id+'"]').click();
      return {zahl:window.__renderZahl,tab,aktiv:document.querySelector('[data-nav="history"]').classList.contains('on')};})()`);
    ok(burst.zahl===0 && burst.tab==='history' && burst.aktiv,'Schnelle Taps bewahren sofort die letzte Absicht');
    await page.waitForFunction(()=>document.getElementById('main').getAttribute('aria-busy')!=='true');
    ok(await K('window.__renderZahl===1 && !!document.getElementById("histSel")'),'Ein Tap-Burst baut nur die zuletzt gewählte Ansicht');

    // „Gesamt" und gleich danach ein Monat der noch stehenden Zeitleiste:
    // die Wahl des Monats kam mit dem Zeitraum „Gesamt" an, und unter der
    // Gesamttabelle standen die Werkzeuge jenes Monats, ohne als Geschichte
    // gekennzeichnet zu sein [§C40].
    const wahl=await K(`(() => {
      tab='ranking';period='season';ligaSeasonId=null;render();
      const b=[...document.querySelectorAll('#ligaSeasonPicker [data-saisonwahl]')]
        .find(b=>b.dataset.saisonwahl!==currentSeason().id && matchesInSeason(b.dataset.saisonwahl).length);
      document.querySelector('#main [data-period="all"]').click();
      if(b) b.click();
      return b ? b.dataset.saisonwahl : '';})()`);
    await page.waitForFunction(()=>document.getElementById('main').getAttribute('aria-busy')!=='true');
    const gewaehlt=await K(`({period,liga:ligaSeasonId,
      lose:[...document.querySelectorAll('#main [data-seasontool]')].filter(e=>!e.closest('[data-bis]')).map(e=>e.dataset.sid)})`);
    ok(wahl && gewaehlt.period==='season' && gewaehlt.liga===wahl && !gewaehlt.lose.length,
      'Ein Monat, gewählt auf der Leiste, die nach „Gesamt" noch stand, zeigt diesen Monat als Geschichte: '+JSON.stringify({wahl,gewaehlt}));

    await K(`tab='ranking';render();window.__renderZahl=0;
      document.querySelector('[data-nav="teams"]').click();tab='history';render();`);
    await page.waitForTimeout(100);
    ok(await K('window.__renderZahl===1 && !!document.getElementById("histSel")'),'Ein unmittelbarer Render entzieht alter geplanter Arbeit den Besitz');
    ok(await K('!document.getElementById("main").inert && document.getElementById("main").getAttribute("aria-busy")!=="true"'),'Abbrechen hinterlässt keine Eingabesperre');

    // Ein schon ausgelieferter Callback muss selbst dann still bleiben,
    // wenn cancelAnimationFrame ihn nicht mehr erreichen kann.
    const stale=await K(`(() => {
      window.__rafFn=requestAnimationFrame;window.__cancelFn=cancelAnimationFrame;window.__jobs=[];
      window.requestAnimationFrame=fn=>{window.__jobs.push(fn);return 999};window.cancelAnimationFrame=()=>{};
      tab='ranking';render();window.__renderZahl=0;
      document.querySelector('[data-nav="teams"]').click();const alt=window.__jobs.shift();
      tab='history';render();if(alt)alt();
      window.requestAnimationFrame=window.__rafFn;window.cancelAnimationFrame=window.__cancelFn;
      return !!alt;})()`);
    await page.waitForTimeout(100);
    ok(stale && await K('window.__renderZahl===1'),'Auch ein verspäteter Frame-Callback zeichnet keinen überholten Reiter');

    const frisch=await K(`(() => {
      tab='ranking';render();document.querySelector('[data-nav="history"]').click();
      invalidateCache();return _cache.version;})()`);
    await page.waitForFunction(()=>document.getElementById('main').getAttribute('aria-busy')!=='true');
    ok(await K('document.getElementById("main")._renderVersion')===frisch,'Ein geplanter Wechsel zeichnet den aktuellen Datenstand');
    ok(await K('document.querySelector("[data-nav=history]").getAttribute("aria-current")==="page"'),'Die aktive Navigation ist auch ohne Farbe erkennbar');

    // Hintergrundabrufe dürfen einen Regler unter dem Finger nicht ersetzen.
    const tick=await K(`(() => {window.__loadFn=loadAll;window.__ticks=0;loadAll=()=>{window.__ticks++};
      tab='settings';_tickDaten();const ruht=window.__ticks===0;
      tab='history';_tickDaten();loadAll=window.__loadFn;return {ruht,weiter:window.__ticks===1};})()`);
    ok(tick.ruht && tick.weiter,'Einstellungen ruhen unter Eingabe, Anzeige-Reiter behalten ihren Hintergrundtakt');
    await K(`window.__dbFn=sb.from;window.__archFn=autoArchiveSeasons;window.__syncFn=syncStoriesViaDb;
      window.__antwort={players,matches,config:cfg,seasons};window.__datenFehler=false;
      sb.from=table=>{const q={select:()=>q,order:()=>q,range:()=>q,eq:()=>q,single:()=>q,
        then:resolve=>resolve(window.__datenFehler?{error:new Error('Eingabe-Testfehler')}:{data:window.__antwort[table]})};return q;};
      autoArchiveSeasons=async()=>{};syncStoriesViaDb=async()=>{};
      tab='match';M={A1:'',A2:players[1].id,B1:players[2].id,B2:players[3].id,pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:10,sb:5};
      render();window.__feld=document.querySelector('[data-combo="A1"]');window.__feld.focus();
      window.__feld.value='Noch nicht ausgewählt';window.__feld.setSelectionRange(7,7);
      _lastLoadFingerprint=null;0;`);
    await K('loadAll()');
    ok(await K('document.querySelector("[data-combo=A1]")===window.__feld && document.activeElement===window.__feld && window.__feld.value==="Noch nicht ausgewählt" && window.__feld.selectionStart===7'),
      'Auch ein bereits laufender Datenabruf bewahrt freien Eingabetext, Fokus und Cursor');
    await K('window.__datenFehler=true;loadAll()');
    ok(await K('document.querySelector("[data-combo=A1]")===window.__feld && window.__feld.value==="Noch nicht ausgewählt"'),
      'Ein fehlgeschlagener Datenabruf ersetzt kein laufendes Matchformular');
    await K(`window.__datenFehler=false;settingsUnlocked=true;tab='settings';render();window.__regler=document.getElementById('cfgK');
      window.__regler.value='17';window.__regler.focus();_lastLoadFingerprint=null;loadAll();`);
    await K('loadAll()');
    ok(await K('document.getElementById("cfgK")===window.__regler && window.__regler.value==="17" && document.activeElement===window.__regler'),
      'Eine späte Datenantwort ersetzt keinen Regler unter dem Finger');
    await K('sb.from=window.__dbFn;autoArchiveSeasons=window.__archFn;syncStoriesViaDb=window.__syncFn');
    await K('render=window.__renderFn');

    // Die Zurück-Taste [§4.3]: sie schloss die ganze App, auch aus einem
    // Profil drei Blätter tief. Jetzt geht sie einen Schritt zurück —
    // Dialog, Blatt Ebene für Ebene, dann der Reiter zur Liga —, und es
    // liegt genau dann ein eigener Eintrag im Verlauf, wenn es etwas gibt,
    // wohin sie führt.
    const warte=ms=>page.waitForTimeout(ms);
    const zurueck=async()=>{await page.evaluate(()=>history.back());await warte(700);};
    const eintrag=()=>K('!!(history.state&&history.state.kicker)');
    const blattName=()=>K('(document.querySelector("#sheet.show .pp-name")||{}).textContent||""');
    await K(`closeSheet(true);tab='ranking';render();`);await warte(150);
    const leer=!(await eintrag());
    await K('showPlayer(players[0].id)');await warte(150);
    const offen=await eintrag();
    await K('sheetNav(()=>showPlayer(players[1].id))');await warte(700);
    const kind=await blattName();
    await zurueck();
    const eltern=await blattName(), wieder=await eintrag();
    await zurueck();
    const zu=await K('!document.getElementById("sheetBg").classList.contains("show") && tab==="ranking" && !!document.getElementById("main")');
    const nachZu=!(await eintrag());
    const namen=await K('[pname(players[0].id),pname(players[1].id)]');
    ok(leer && offen && kind.includes(namen[1]) && eltern.includes(namen[0]) && wieder && zu && nachZu,
      'Die Zurück-Taste schließt ein Blatt Ebene für Ebene und verlässt die App nicht: '
      +JSON.stringify({leer,offen,kind,eltern,wieder,zu,nachZu}));
    // Schließen per Knopf nimmt den Eintrag wieder weg; Schließen und
    // Öffnen im selben Zug (eine Story schließt, ihr Profil öffnet) lässt
    // ihn stehen, sonst führte die nächste Taste aus der App.
    await K('showPlayer(players[0].id)');await warte(150);
    await K('document.getElementById("sheetZu").click()');await warte(400);
    const knopf=!(await eintrag());
    await K('showPlayer(players[0].id)');await warte(150);
    await K('closeSheet(true);showPlayer(players[1].id)');await warte(400);
    const zug=await eintrag();
    await zurueck();
    const zugZu=await K('!document.getElementById("sheetBg").classList.contains("show")');
    ok(knopf && zug && zugZu,'Der Schließknopf nimmt den Eintrag weg, ein Wechsel im selben Zug lässt ihn stehen: '
      +JSON.stringify({knopf,zug,zugZu}));
    await K('document.querySelector(\'[data-nav="awards"]\').click()');await warte(300);
    const reiterEintrag=await eintrag();
    await zurueck();
    const liga=await K('tab');
    await K('window.__antwortDlg=null;bestaetigen({titel:"Frage"}).then(v=>window.__antwortDlg=v);0');await warte(150);
    await zurueck();
    const dlg=await K('window.__antwortDlg===false && !document.querySelector(".dlg-bg.show")');
    ok(reiterEintrag && liga==='ranking' && dlg && !(await eintrag()),
      'Aus einem anderen Reiter führt die Zurück-Taste zur Liga, ein Dialog antwortet „nein": '
      +JSON.stringify({reiterEintrag,liga,dlg}));
    // Wer aus einer Story in ein Profil geht, kommt beim Zurückgehen in
    // dieselbe Story an derselben Stelle zurück [§6.1]; vorher stand der
    // Feed da, und die Story war unter allen Karten neu zu suchen. Ebenso
    // steht nach einer Partie aus einer Auszeichnung die Auszeichnung wieder
    // offen, und „Abbrechen" beim Bearbeiten führt in die Partie zurück.
    await K(`closeSheet(true);tab='ranking';render();_cache._stories=_buildStories();openNewsFeed();0`);await warte(500);
    const ausStory=await K(`(()=>{const nd=document.getElementById('nd');
      for(const s of getStoriesCache()){ openNewsDetail(s.id);
        const el=nd.querySelector('[data-pid]');
        if(el && nd.scrollHeight>nd.clientHeight+200){ nd.scrollTop=150; const y=nd.scrollTop; el.click(); return {sid:s.id,y}; } }
      return null;})()`);
    await warte(900);
    const imProfil=await K(`!!document.querySelector('#sheet.show .pp-name') && !document.getElementById('ndBg').classList.contains('show')`);
    await K('closeSheet()');await warte(900);
    const story=await K(`(()=>{const nd=document.getElementById('nd');
      return {offen:document.getElementById('ndBg').classList.contains('show'),sid:nd._sid,y:nd.scrollTop,
        feed:!!document.querySelector('#sheet.show .nf-card')};})()`);
    ok(!!ausStory && imProfil && story.offen && story.sid===ausStory.sid && Math.abs(story.y-ausStory.y)<2 && story.feed,
      'Aus einem Profil, das aus einer Story kam, führt Zurück in dieselbe Story an dieselbe Stelle, darunter der Feed: '
      +JSON.stringify({ausStory,imProfil,story}));
    await K('closeNewsDetail();0');await warte(300);
    const ausBp=await K(`(()=>{for(const p of players){ for(const b of getCachedBadges(p.id)){
        showBadgePopover(b.id,p.id); const m=document.querySelector('#bp .bp-match[data-mid]');
        if(m){ m.click(); return {bid:b.id,pid:p.id}; } closeBadgePopover(); } } return null;})()`);
    await warte(900);
    const inPartie=await K(`!!document.getElementById('editThisMatch') && !document.getElementById('bpBg').classList.contains('show')`);
    await K('closeSheet()');await warte(900);
    const bp=await K(`({offen:document.getElementById('bpBg').classList.contains('show'),bid:document.getElementById('bp')._bid,
      feed:!!document.querySelector('#sheet.show .nf-card')})`);
    ok(!!ausBp && inPartie && bp.offen && bp.bid===ausBp.bid && bp.feed,
      'Aus einer Partie, die aus einer Auszeichnung kam, führt Zurück zur Auszeichnung über dem Blatt: '+JSON.stringify({ausBp,inPartie,bp}));
    await K(`closeSheet(true);showMatchDetail(matches[matches.length-1].id);0`);await warte(400);
    await K(`document.getElementById('editThisMatch').click();0`);await warte(900);
    const formular=await K(`!!document.getElementById('cancelEdit')`);
    await K(`document.getElementById('cancelEdit').click();0`);await warte(900);
    const abbrechen=await K(`!!document.getElementById('editThisMatch')`);
    await K(`document.getElementById('editThisMatch').click();0`);await warte(900);
    await K('closeSheet()');await warte(900);
    const wischen=await K(`!!document.getElementById('editThisMatch') && document.getElementById('sheetBg').classList.contains('show')`);
    await K('closeSheet()');await warte(700);
    const ganz=await K(`!document.getElementById('sheetBg').classList.contains('show')`);
    ok(formular && abbrechen && wischen && ganz,
      'Abbrechen und Wischen beim Bearbeiten führen in die Partie zurück, von dort hinaus: '+JSON.stringify({formular,abbrechen,wischen,ganz}));

    // Herunterziehen holt die Liga neu, aber nur, wer es meint [§C43]: oben
    // auf der Seite, ruhig, senkrecht, ohne Blatt, über 140 px. Ein kurzer
    // Zug, ein Zug nach dem Scrollen, ein schräger Wisch, ein Zug in einem
    // Blatt und einer mitten auf der Seite holen nichts.
    const zieh=await K(`(async()=>{
      closeSheet(true);closeNewsDetail();closeBadgePopover();tab='ranking';render();window.scrollTo(0,0);
      await new Promise(r=>setTimeout(r,600));
      const vorher=loadAll;let zahl=0;loadAll=async()=>{zahl++;};
      const ziel=()=>document.querySelector('#main .rrow')||document.getElementById('main');
      const t=(typ,x,y,z)=>{const to=new Touch({identifier:1,target:z,clientX:x,clientY:y});const ende=typ==='touchend'||typ==='touchcancel';
        z.dispatchEvent(new TouchEvent(typ,{touches:ende?[]:[to],changedTouches:[to],targetTouches:ende?[]:[to],bubbles:true,cancelable:true}));};
      const zug=async(dx,dy,z)=>{z=z||ziel();t('touchstart',150,120,z);
        for(let i=1;i<=10;i++) t('touchmove',150+dx*i/10,120+dy*i/10,z);
        const ring=document.getElementById('zieh'),sicht=!!(ring&&ring.classList.contains('an')),voll=!!(ring&&ring.classList.contains('voll'));
        t('touchend',150+dx,120+dy,z);await new Promise(r=>setTimeout(r,250));
        const laedt=!!(ring&&ring.classList.contains('laedt'));return {sicht,voll,laedt,zahl};};
      const r={};
      r.kurz=await zug(0,120);
      r.lang=await zug(0,200);
      await new Promise(r=>setTimeout(r,700));
      r.danach=!(document.getElementById('zieh')||{classList:{contains:()=>false}}).classList.contains('an');
      r.schraeg=await zug(90,160);
      window.scrollTo(0,400);await new Promise(r=>setTimeout(r,60));window.scrollTo(0,0);
      r.nachScroll=await zug(0,220);
      await new Promise(r=>setTimeout(r,600));
      window.scrollTo(0,300);await new Promise(r=>setTimeout(r,600));
      r.mitten=await zug(0,220);r.mitten.y=Math.round(window.scrollY);
      window.scrollTo(0,0);showPlayer(players[0].id);await new Promise(r=>setTimeout(r,600));
      r.blatt=await zug(0,220,document.getElementById('main'));
      closeSheet(true);loadAll=vorher;
      return r;})()`);
    ok(zieh.kurz.sicht && !zieh.kurz.voll && zieh.kurz.zahl===0
      && zieh.lang.voll && zieh.lang.laedt && zieh.lang.zahl===1 && zieh.danach
      && !zieh.schraeg.sicht && !zieh.nachScroll.sicht && !zieh.mitten.sicht && zieh.mitten.y>0 && !zieh.blatt.sicht && zieh.blatt.zahl===1,
      'Herunterziehen holt die Liga erst ab 140 px oben auf der ruhigen Seite, nicht schräg, nicht nach dem Scrollen, nicht mitten auf der Seite und nicht unter einem Blatt: '
      +JSON.stringify(zieh));

    // Die Karte der Saison im Positionsverlauf wechselt die Saison [§C27]:
    // vorher zeigte das Blatt nur die laufende, und eine vergangene war über
    // keinen Weg zu erreichen, der den Verlauf zeigt.
    const posv=await K(`(async()=>{
      closeSheet(true);const warte=ms=>new Promise(r=>setTimeout(r,ms));
      showPositionHistory();await warte(500);
      const sheet=document.getElementById('sheet'),karte=()=>sheet.querySelector('.posv-info-pill.wahl'),feld=()=>sheet.querySelector('.posv-wahl');
      const r={karte:!!karte(),zu:!!(feld()&&feld().hidden)};
      if(!karte()) return r;
      karte().click();await warte(100);
      r.auf=!feld().hidden && karte().getAttribute('aria-expanded')==='true';
      const anders=[...feld().querySelectorAll('[data-posvsaison]')].find(b=>!b.classList.contains('on'));
      r.sid=anders&&anders.dataset.posvsaison;
      if(anders) anders.click();await warte(500);
      const on=sheet.querySelector('.posv-wahl [data-posvsaison].on');
      r.gewaehlt=!!on&&on.dataset.posvsaison===r.sid;
      r.titel=(sheet.querySelector('.posv-info-text')||sheet.querySelector('.posv-empty')||{}).textContent||'';
      r.label=r.sid?seasonLabel(r.sid):'';
      r.offen=!!feld()&&!feld().hidden;
      closeSheet(true);return r;})()`);
    ok(posv.karte && posv.zu && posv.auf && posv.sid && posv.gewaehlt && posv.offen && posv.titel.includes(posv.label),
      'Ein Tippen auf die Karte der Saison im Positionsverlauf öffnet den Wähler, eine andere Saison zeichnet das Blatt für sie neu: '+JSON.stringify(posv));
    // Was sich von selbst öffnet, deckt nichts Offenes zu [§C31]. Der
    // Saison-Rückblick ging 600 ms nach einem Datenabruf auf, ohne zu
    // fragen, und nahm das Bearbeiten einer Partie mit, das in der
    // Zwischenzeit aufgegangen war. Gestellt am 1. September, der August
    // noch nicht gesehen.
    await K(`window.__jetztVorher=window.__perfJetzt;window.__seasVorher=seasons;window.__ssr=showSeasonRecap;
      window.__perfJetzt=new Date(2026,8,1,12).getTime();seasons=[{id:'2026-08',label:'August 2026'}];
      window.__auf=[];showSeasonRecap=s=>window.__auf.push(s.id);_autoRecapSeen.clear();
      try{localStorage.removeItem('auto_rueckblick_tag')}catch(e){}
      closeSheet(true);tab='ranking';render();0`);await warte(200);
    await K('autoShowSeasonRecap();showEditMatch(matches[matches.length-1].id);0');await warte(900);
    const zwischen=await K(`({auf:window.__auf.length,formular:!!document.getElementById('saveEdit'),
      offen:!_autoRecapSeen.has('season:2026-08')})`);
    await K(`closeSheet(true);tab='match';render();autoShowSeasonRecap();0`);await warte(900);
    const eingabe=await K('window.__auf.length');
    await K(`tab='ranking';render();0`);await warte(400);
    await K('autoShowSeasonRecap();0');await warte(900);
    const spaeter=await K('window.__auf.join()');
    await K(`showSeasonRecap=window.__ssr;seasons=window.__seasVorher;window.__perfJetzt=window.__jetztVorher;
      _autoRecapSeen.clear();closeSheet(true);0`);
    ok(zwischen.auf===0 && zwischen.formular && zwischen.offen && eingabe===0 && spaeter==='2026-08',
      'Der Monatsrückblick öffnet sich nicht über ein Blatt, das in der Zwischenzeit aufging, und nicht über ein Formular, sondern danach: '
      +JSON.stringify({zwischen,eingabe,spaeter}));
    ok(errors.length===0,'Keine Browserfehler beim Zusammenfassen und Abbrechen');
  }finally{await browser.close();}
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
