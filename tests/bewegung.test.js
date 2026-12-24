// Bewegung und Eingaben am echten Blatt: Arbeitsmenge und Gültigkeit statt
// geräteabhängiger FPS-Versprechen. Der gebaute Stand wird geprüft.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  console.log('  Gesten und transformbasierte Wähler brauchen einen Browser.');
  process.exit(2);
}
const {createHarness}=require('../tools/performance.cjs');
let checks=0,fails=0;
const ok=(c,msg)=>{checks++;if(!c)fails++;console.log((c?'  ok  ':'  ✗   ')+msg);};
(async()=>{
  const {browser,page,K,errors}=await createHarness();
  try{
    await page.evaluate(()=>{
      window.__echtesRaf=window.requestAnimationFrame;
      window.__echtesCancelRaf=window.cancelAnimationFrame;
      window.__echteZeit=performance.now.bind(performance);
      window.__zeit=0;window.__frames=new Map();window.__frameNr=0;
      window.requestAnimationFrame=fn=>{const id=++window.__frameNr;window.__frames.set(id,fn);return id};
      window.cancelAnimationFrame=id=>window.__frames.delete(id);
      Object.defineProperty(performance,'now',{configurable:true,value:()=>window.__zeit});
      window.__bild=()=>{const fs=[...window.__frames.values()];window.__frames.clear();fs.forEach(f=>f(window.__zeit));};
      window.__touch=(typ,x,y,ziel=document.getElementById('sheet'))=>{
        const t=new Touch({identifier:1,target:ziel,clientX:x,clientY:y});
        const ende=typ==='touchend'||typ==='touchcancel';
        const e=new TouchEvent(typ,{touches:ende?[]:[t],changedTouches:[t],
          targetTouches:ende?[]:[t],bubbles:true,cancelable:true});ziel.dispatchEvent(e);return e;
      };
    });
    const gebuendelt=await K(`(() => {
      openSheet('<div style="height:3000px">Gestenprobe</div>');
      const sh=document.getElementById('sheet');window.__zeit=0;
      window.__touch('touchstart',100,100);
      for(let i=1;i<=25;i++){window.__zeit=i*4;window.__touch('touchmove',100,100+i*4);}
      const vorher=sh.style.transform,auftraege=window.__frames.size;
      window.__bild();return {vorher,auftraege,nachher:sh.style.transform};
    })()`);
    ok(!gebuendelt.vorher && gebuendelt.auftraege===1,'25 Bewegungen werden vor dem Bild zu einem Zeichenauftrag gebündelt');
    ok(gebuendelt.nachher==='translateY(88px)','Das nächste Bild zeichnet die neueste Fingerposition');
    const langsam=await K(`(() => {
      window.__zeit=110;window.__touch('touchend',100,200);
      return document.getElementById('sheet').style.transform;
    })()`);
    ok(langsam==='translateY(0px)','Ein langsamer kurzer Zug schließt nicht durch eine falsche Gesamtweg-Geschwindigkeit');
    const cancel=await K(`(() => {
      openSheet('<p data-cancel>Abgebrochen</p>');window.__zeit=200;
      window.__touch('touchstart',100,100);window.__zeit=210;
      window.__touch('touchmove',100,360);window.__touch('touchcancel',100,360);
      window.__bild();return document.getElementById('sheet').style.transform;
    })()`);
    ok(cancel==='translateY(0px)','Touch-Abbruch stellt das Blatt zurück und schließt es nicht');
    const frisch=await K(`(() => {
      openSheet('<p>Alter Zug</p>');window.__touch('touchstart',100,100);
      window.__touch('touchmove',100,150);const vorher=window.__frames.size;
      openSheet('<p data-frisch>Frisch</p>');window.__bild();
      return vorher===1 && !document.getElementById('sheet').style.transform
        && !!document.querySelector('#sheet [data-frisch]');
    })()`);
    ok(frisch,'Ein geplanter alter Zug verändert kein neu geöffnetes Blatt');
    ok(await K(`!document.getElementById('sheet').classList.contains('is-dragging')`),
      'Ein frisch geöffnetes Blatt behält keine alte Sperre seiner Übergangsanimation');
    const eingabe=await K(`(() => {
      openSheet('<input id="gestenEingabe" type="range" min="0" max="100">');
      const el=document.getElementById('gestenEingabe');
      window.__touch('touchstart',100,100,el);
      const e=window.__touch('touchmove',100,140,el);window.__bild();
      return !e.defaultPrevented && !document.getElementById('sheet').classList.contains('is-dragging');
    })()`);
    ok(eingabe,'Eine Eingabe gehört dem Eingabefeld, nicht der Schließgeste');
    const quer=await K(`(() => {
      openSheet('<p>Quer</p>');window.__touch('touchstart',100,100);
      const a=window.__touch('touchmove',140,110);const b=window.__touch('touchmove',180,150);
      window.__bild();return !a.defaultPrevented&&!b.defaultPrevented
        && !document.getElementById('sheet').style.transform;
    })()`);
    ok(quer,'Ein waagerechter Zug mit vertikaler Drift bleibt waagerecht');
    const schwellen=await K(`(() => {
      const versuch=(weg,dauer,pause=0)=>{
        openSheet('<p>Schwelle</p>');window.__zeit=0;
        window.__touch('touchstart',100,100);
        for(let i=1;i<=10;i++){window.__zeit=dauer*i/10;window.__touch('touchmove',100,100+weg*i/10);}
        window.__zeit+=pause;window.__touch('touchend',100,100+weg);
        return document.getElementById('sheet').style.transform;
      };
      return {schnell:versuch(100,40),lang:versuch(240,800),pause:versuch(100,40,150),kurz:versuch(50,20)};
    })()`);
    ok(schwellen.schnell==='translateY(100%)','Ein echter schneller Wisch oberhalb des Mindestwegs schließt weiter');
    ok(schwellen.lang==='translateY(100%)','Ein langer langsamer Zug schließt über seinen Weg');
    ok(schwellen.pause==='translateY(0px)','Nach einer Haltepause gilt keine alte Wischgeschwindigkeit');
    ok(schwellen.kurz==='translateY(0px)','Auch ein schneller sehr kurzer Zug schließt nicht versehentlich');
    const innen=await K(`(() => {
      openSheet('<div id="innenZug" style="height:100px;overflow-y:auto"><div style="height:2000px">Innen</div></div>');
      const el=document.getElementById('innenZug');el.scrollTop=100;
      window.__touch('touchstart',100,100,el);const e=window.__touch('touchmove',100,170,el);
      return !e.defaultPrevented&&window.__frames.size===0
        &&!document.getElementById('sheet').classList.contains('is-dragging');
    })()`);
    ok(innen,'Eine gescrollte innere Liste löst keinen Zeichentakt für das Blatt aus');
    const geschlossen=await K(`(() => {
      openSheet('<p>Schließen im Zug</p>');window.__touch('touchstart',100,100);
      window.__touch('touchmove',100,170);closeSheet(true);window.__bild();
      const sh=document.getElementById('sheet');return !sh.classList.contains('show')
        &&!sh.style.transform&&!document.getElementById('sheetBg').style.opacity;
    })()`);
    ok(geschlossen,'Schließen entfernt noch geplante Zugbilder samt altem Vorhangstand');
    const maus=await K(`(() => {
      openSheet('<p>Maus</p>');document.getElementById('sheetGrab')
        .dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientY:100}));
      for(let i=1;i<=20;i++)window.dispatchEvent(new MouseEvent('mousemove',{clientY:100+i*2}));
      const vor=document.getElementById('sheet').style.transform,anz=window.__frames.size;
      window.__bild();const nach=document.getElementById('sheet').style.transform;
      window.dispatchEvent(new MouseEvent('mouseup',{clientY:140}));
      return !vor&&anz===1&&nach==='translateY(35.2px)';
    })()`);
    ok(maus,'Auch der Mausgriff zeichnet einen aktuellen Stand je Bild');
    const multi=await K(`(() => {
      openSheet('<p>Zwei Finger</p>');window.__touch('touchstart',100,100);
      window.__touch('touchmove',100,170);window.__bild();
      const sh=document.getElementById('sheet');
      const a=new Touch({identifier:1,target:sh,clientX:100,clientY:170});
      const b=new Touch({identifier:2,target:sh,clientX:140,clientY:170});
      sh.dispatchEvent(new TouchEvent('touchstart',{touches:[a,b],changedTouches:[b],
        targetTouches:[a,b],bubbles:true,cancelable:true}));
      window.__touch('touchend',100,170);window.__bild();
      return sh.style.transform==='translateY(0px)'&&!sh.classList.contains('is-dragging');
    })()`);
    ok(multi,'Ein zweiter Finger bricht den Zug ab und lässt kein versetztes Blatt zurück');
    const rueckzug=await K(`(() => {
      openSheet('<p>Zurückziehen</p>');window.__touch('touchstart',100,100);
      window.__touch('touchmove',100,170);window.__bild();
      const e=window.__touch('touchmove',100,105);window.__bild();
      const sh=document.getElementById('sheet');const r=e.defaultPrevented&&sh.style.transform==='translateY(4.4px)';
      window.__touch('touchcancel',100,105);return r;
    })()`);
    ok(rueckzug,'Ein begonnener Zug folgt auch beim Zurückziehen unter die Anfangsschwelle');
    await page.evaluate(()=>{
      window.requestAnimationFrame=window.__echtesRaf;
      window.cancelAnimationFrame=window.__echtesCancelRaf;
      Object.defineProperty(performance,'now',{configurable:true,value:window.__echteZeit});
    });
    const wartende=await K(`(() => {
      const el=document.createElement('div');let alt=0,neu=0,opacity=0;
      const ab=_afterTransition(el,'transform',1000,()=>alt++);
      _afterTransition(el,'opacity',1000,()=>opacity++);
      _afterTransition(el,'transform',1000,()=>neu++);
      el.dispatchEvent(new TransitionEvent('transitionend',{propertyName:'transform'}));
      el.dispatchEvent(new TransitionEvent('transitionend',{propertyName:'opacity'}));
      return {ab:typeof ab==='function',alt,neu,opacity};
    })()`);
    ok(wartende.ab && wartende.alt===0 && wartende.neu===1 && wartende.opacity===1,
      'Ein neuer Übergang ersetzt nur den wartenden Abschluss derselben Eigenschaft');
    const abbruch=await K(`(() => {
      const el=document.createElement('div');let n=0;
      const ab=_afterTransition(el,'transform',1000,()=>n++);
      if(typeof ab==='function'){ab();ab();}
      el.dispatchEvent(new TransitionEvent('transitionend',{propertyName:'transform'}));
      return n===0;
    })()`);
    ok(abbruch,'Ein abgebrochener Übergang ruft auch bei spätem transitionend keinen Abschluss auf');
    const neueBesitzer=await K(`(() => {
      openSheet('<p>Alt</p>');const sh=document.getElementById('sheet');let alt=0;
      _afterTransition(sh,'transform',1000,()=>alt++);
      sh.classList.add('sheet-nudge');openSheet('<p data-neuer-besitz>Neu</p>');
      sh.dispatchEvent(new TransitionEvent('transitionend',{propertyName:'transform'}));
      return alt===0 && !sh.classList.contains('sheet-nudge')
        && !!sh.querySelector('[data-neuer-besitz]');
    })()`);
    ok(neueBesitzer,'Neuöffnen entfernt den alten Übergangsabschluss und den alten Schutz-Bounce');
    const hartZu=await K(`(() => {
      openSheet('<p>Alt</p>');const sh=document.getElementById('sheet');
      const bg=document.getElementById('sheetBg');let alt=0;
      _afterTransition(sh,'transform',1000,()=>alt++);
      sh.style.transition='transform 2s linear';bg.style.transition='opacity 2s linear';
      sh.classList.add('sheet-nudge');closeSheet(true);
      sh.dispatchEvent(new TransitionEvent('transitionend',{propertyName:'transform'}));
      return alt===0 && !sh.style.transition && !bg.style.transition
        && !sh.classList.contains('sheet-nudge') && !sh.innerHTML;
    })()`);
    ok(hartZu,'Schließen übernimmt keine alte Snap-/Swap-Dauer und verwirft alte Abschlussarbeit');
    const einAbschluss=await K(`(() => {
      const original=_afterTransition;const fertig=[];
      try{
        _afterTransition=(el,p,ms,fn)=>fertig.push({ms,fn});
        openSheet('<div data-wisch-alt style="height:3000px">Abschließen</div>');
        document.getElementById('sheetGrab')
          .dispatchEvent(new MouseEvent('mousedown',{bubbles:true,clientY:0}));
        window.dispatchEvent(new MouseEvent('mousemove',{clientY:240}));
        window.dispatchEvent(new MouseEvent('mouseup',{clientY:240}));
        const wisch=fertig.shift();if(wisch)wisch.fn();
        const sh=document.getElementById('sheet');
        return !sh.classList.contains('show') && !sh.innerHTML && fertig.length===0;
      }finally{_afterTransition=original;}
    })()`);
    ok(einAbschluss,'Ein vollständig heruntergewischtes Blatt wird ohne zweite Schließwartephase geleert');
    const zweimalZu=await K(`(() => {
      const original=_afterTransition;const fertig=[];
      try{
        _afterTransition=(el,p,ms,fn)=>fertig.push(fn);
        openSheet('<p data-doppelt-zu>Doppelt schließen</p>');
        const sh=document.getElementById('sheet');closeSheet(true);const auf=sh._auf;
        closeSheet(true);const gleicherAuftrag=sh._auf===auf && fertig.length===1
          && !!sh.querySelector('[data-doppelt-zu]');
        fertig.forEach(fn=>fn());return gleicherAuftrag && !sh.innerHTML;
      }finally{_afterTransition=original;}
    })()`);
    ok(zweimalZu,'Doppeltes Schließen bewahrt den einzigen Leerschritt und den Inhalt bis zum Bewegungsende');
    ok(await K(`(() => {
      const bg=document.getElementById('bpBg');bg.classList.add('show');
      const orig=window._processDeferredNewsToast;let n=0;
      try{
        window._processDeferredNewsToast=()=>n++;closeSheet(true);
        return !bg.classList.contains('show') && n===1;
      }finally{window._processDeferredNewsToast=orig;}
    })()`),'Hartes Schließen räumt auch ohne offenes Blatt Popover auf und holt deferred News nach');
    await page.emulateMedia({reducedMotion:'reduce'});
    const ruhig=await K(`(() => {
      openSheet('<p>Alt</p>');_animateSheetSwap(()=>openSheet('<p data-ruhig>Neu</p>'));
      return {neu:!!document.querySelector('#sheet [data-ruhig]'),
        dauer:getComputedStyle(document.getElementById('sheet')).transitionDuration};
    })()`);
    ok(ruhig.neu && /^0s(, 0s)*$/.test(ruhig.dauer),'Bewegungsruhe tauscht Blätter sofort ohne versteckte Warteanimation');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await K(`closeSheet(true);document.getElementById('main').innerHTML=
      '<div class="ui-switch" id="probeSwitch"><button class="on">Links</button><button>Mitte</button><button>Rechts</button></div>'
      +'<div class="ui-tabs" id="probeTabs"><button class="on">Links</button><button>Mitte</button><button>Rechts</button></div>';0;`);
    const waehler=await page.evaluate(async()=>{
      const liste=[];
      for(const id of ['probeSwitch','probeTabs']){
        const w=document.getElementById(id),pseudo=id==='probeSwitch'?'::before':'::after';
        const cs=getComputedStyle(w,pseudo);const links=parseFloat(cs.left),breite=parseFloat(cs.width);
        const prop=cs.transitionProperty;
        w.children[0].classList.remove('on');w.children[2].classList.add('on');
        // Das Gleiten zu Ende warten, nicht 380 ms: unter Last begann es später,
        // und gemessen wurde mitten im Weg.
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        await Promise.race([Promise.allSettled(w.getAnimations({subtree:true}).map(a=>a.finished)),new Promise(r=>setTimeout(r,10000))]);
        const neu=getComputedStyle(w,pseudo),dx=new DOMMatrix(neu.transform).m41;
        const mitte=parseFloat(neu.left)+parseFloat(neu.width)/2+dx;
        const soll=w.children[2].offsetLeft+w.children[2].offsetWidth/2;
        liste.push({prop,fix:parseFloat(neu.left)===links&&parseFloat(neu.width)===breite,
          amZiel:Math.abs(mitte-soll)<=1.5,bewegt:dx>40});
      }return liste;
    });
    ok(waehler.every(w=>w.prop.includes('transform')&&!/left|width/.test(w.prop)),
      'Die Wähler animieren transform statt Layout-Eigenschaften');
    ok(waehler.every(w=>w.fix&&w.bewegt&&w.amZiel),'Die feste Wählergeometrie trifft nach dem Gleiten dieselbe Wahl');
    ok(await K(`getComputedStyle(document.getElementById('sheet')).overscrollBehaviorY==='contain'`),
      'Das Scrollen im Blatt wird nicht in die verdeckte Hauptseite weitergereicht');
    const bedienflaeche=await page.evaluate(()=>{
      const b=document.querySelector('#probeSwitch button');b.focus();
      return {geste:getComputedStyle(b).touchAction,seite:getComputedStyle(document.body).touchAction,
        fokus:getComputedStyle(b).outlineStyle!=='none'&&parseFloat(getComputedStyle(b).outlineWidth)>=2};
    });
    ok(bedienflaeche.geste==='manipulation'&&bedienflaeche.seite==='auto','Doppeltipp-Geste ist nur auf Knöpfen ausgenommen, Seitenzoom bleibt frei');
    ok(bedienflaeche.fokus,'Tastaturfokus ist an Bedienflächen deutlich sichtbar');
    // Der Knopf zum Eintragen steht immer da. Er wich beim Scrollen nach unten
    // aus, und wer eintragen wollte, musste erst zurück. Nur auf der Eingabe
    // selbst fehlt er, und am Ende jeder Seite liegt nichts unter ihm.
    const fab=JSON.parse(await K(`(async()=>{closeSheet(true);period='all';const el=document.scrollingElement,f=document.getElementById('fab'),r={weg:[],drunter:[]};
      const bild=()=>new Promise(z=>window.__echtesRaf(()=>window.__echtesRaf(z)));
      const da=()=>{const c=getComputedStyle(f),b=f.getBoundingClientRect(),o=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
        return c.display!=='none'&&c.opacity==='1'&&c.pointerEvents!=='none'&&b.bottom<innerHeight&&!!o&&f.contains(o);};
      for(const t of ['ranking','teams','awards','history','settings','match']){tab=t;render();
        const hilf=document.createElement('div');hilf.style.height='2400px';document.getElementById('main').append(hilf);
        for(const y of [0,300,900,400]){el.scrollTop=y;window.dispatchEvent(new Event('scroll'));await bild();if(da()!==(t!=='match'))r.weg.push(t+' bei '+y);}
        hilf.remove();el.scrollTop=el.scrollHeight;await bild();const b=f.getBoundingClientRect();
        if(t!=='match')document.querySelectorAll('#main button,#main [data-detail],#main .rank').forEach(x=>{const q=x.getBoundingClientRect();
          if(q.width&&q.left<b.right&&q.right>b.left&&q.top<b.bottom&&q.bottom>b.top)r.drunter.push(t+': '+x.className);});}
      el.scrollTop=0;tab='ranking';render();return JSON.stringify(r);})()`));
    ok(!fab.weg.length&&!fab.drunter.length,
      'Der Knopf zum Eintragen steht immer da, auch beim Scrollen und in den Einstellungen, nur auf der Eingabe selbst nicht, und am Ende der Seite verdeckt er nichts '+JSON.stringify(fab));
    // Bewegt wird nur, was kein Layout kostet [§C43]: die Balken einer Partie
    // und des Positionsprofils bewegten ihre Breite, der letzte tat wegen
    // eines !important gar nichts.
    const kf=await page.evaluate(()=>{const weg=[],lauf=r=>{for(const x of r){
      if(x.type===CSSRule.KEYFRAMES_RULE)for(const k of x.cssRules){const p=[...k.style].filter(e=>/^(width|height|min-|max-|top|left|right|bottom|inset|margin|padding|font-size|flex|gap|grid)/.test(e));
        if(p.length||/!\s*important/.test(k.cssText))weg.push(x.name+': '+p.join(','));}
      else if(x.cssRules)lauf(x.cssRules);}};
      for(const b of document.styleSheets)lauf(b.cssRules);return weg;});
    ok(!kf.length,'Kein Keyframe bewegt Breite, Höhe oder Lage '+kf.join(' · '));
    const balken=JSON.parse(await K(`(()=>{const h=document.createElement('div');h.style.width='330px';
      h.innerHTML='<div class="pp-root"><div class="pp-posprof" style="--strahl:70%"><div class="pp-slider"><div class="pp-fill"></div></div></div></div>';
      document.body.append(h);const an=t=>h.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t;});
      const teil=()=>{const b=h.querySelector('.pp-slider'),i=b.firstElementChild.getBoundingClientRect(),r=b.getBoundingClientRect();
        return Math.round((Math.min(i.right,r.right)-Math.max(i.left,r.left))/r.width*100);};
      an(0);const vor=teil();an(9999);const nach=teil();h.remove();return JSON.stringify({vor,nach});})()`));
    ok(balken.nach===70&&balken.vor===0,
      'Der Balken des Positionsprofils wächst und endet bei seinem Anteil '+JSON.stringify(balken));
    // Die Form der linken Spalte einer Karte steht als Klasse am Teil. Über
    // :has() gefragt rechnete jede nachgereichte Karte den ganzen Feed neu.
    const spalten=JSON.parse(await K(`(()=>{_cache._stories=_buildStories();_cache._consolFrom=null;_cache._frischVon=null;openNewsFeed();_newsFeedRest(true);
      const z={gesamt:0,falsch:[]};for(const l of document.querySelectorAll('#sheet .nf-gr-l')){z.gesamt++;const q=x=>!!l.querySelector(x),w=q('.nf-wert'),g=q('.nf-face'),r=q('.rav');
        const soll=q('.nf-erf-z')?'gr-zeichen':w&&(g||(r&&!l.classList.contains('nf-duo')))?'gr-stapel':w&&!r?'gr-zahl':'';
        const ist=[...l.classList].filter(c=>c.startsWith('gr-')).join();if(ist!==soll)z.falsch.push(l.className+' statt '+soll);z[soll||'ohne']=(z[soll||'ohne']||0)+1;}
      closeSheet(true);return JSON.stringify(z);})()`));
    // Der Stapel (Zahl über Gesicht) steht selten im Feed: die Zahl trägt
    // meist der Kopf der Karte. Gefragt wird deshalb die Funktion selbst.
    const stapel=String(await K(`_newsSpalte('<div class="nf-gr-l"><div class="nf-wert"></div><div class="nf-face"></div></div>')`));
    ok(spalten.gesamt>0&&/class="[^"]*gr-stapel/.test(stapel)&&!spalten.falsch.length&&!(await page.content()).includes('.nf-gr-l:has('),
      'Die linke Spalte jeder Karte trägt ihre Form als Klasse '+JSON.stringify(spalten));
    // Keine Karte auf der Karte: jede Zeichnung liegt auf der Fläche der Karte
    // und reicht bis an ihre Kanten. Vorher stand in jeder zweiten Karte ein
    // zweiter Kasten mit eigenem Grund, Rand und eigener Rundung. Einen
    // eigenen Grund hat sie nicht, nur das Licht ihres Anlasses [§C33].
    const buehne=JSON.parse(await K(`(()=>{_cache._stories=_buildStories();_cache._consolFrom=null;_cache._frischVon=null;openNewsFeed();_newsFeedRest(true);
      const RAHMEN='.sz,.nf-tk,.ff,.ni-b,.sp-rq',z={n:0,falsch:[],ohneNamen:0,motiv:document.querySelectorAll('.nf-motiv,.nd-motiv').length,doppelt:0};
      document.querySelectorAll('#sheet .nf-card').forEach(c=>{c.style.contentVisibility='visible';const k=c.getBoundingClientRect();
        [...c.querySelectorAll(RAHMEN)].filter(x=>!x.parentElement.closest(RAHMEN)).forEach(x=>{const s=getComputedStyle(x),r=x.getBoundingClientRect();z.n++;
          if(x.classList.contains('sp-kopf')&&/^spiel_/.test(c.dataset.storyId||c.dataset.id||'')&&!(x.nextElementSibling&&x.nextElementSibling.classList.contains('sp-nz')))z.ohneNamen++;
          if(s.backgroundColor!=='rgba(0, 0, 0, 0)'||(s.boxShadow.match(/rgb/g)||[]).length!==(s.boxShadow.match(/inset/g)||[]).length||parseFloat(s.borderLeftWidth)||parseFloat(s.borderRightWidth)||parseFloat(s.borderTopLeftRadius)||Math.abs(r.left-k.left)>2||Math.abs(k.right-r.right)>2)z.falsch.push(x.className);});
        // Wer im Kopf der Ewigen Tafel steht, steht nicht noch einmal daneben.
        if(c.querySelector('.nf-tk .av,.sz.sp-kopf .av')&&c.querySelector('.nf-gr-l .av,.nf-face .av'))z.doppelt++;});
      // Die Karte selbst hat keinen Balken an einer Seite.
      z.balken=[...document.querySelectorAll('#sheet .nf-card')].filter(c=>{const s=getComputedStyle(c);return s.borderLeftWidth!==s.borderRightWidth||s.borderLeftColor!==s.borderRightColor;}).length;
      closeSheet(true);const p=players.map(x=>x.id),koepfe=h=>(h.match(/class="av/g)||[]).length;
      const fuenf=_newsWertKopf({v:12,l:'Wechsel'},p.slice(0,5)),sieben=_newsWertKopf({v:12,l:'Wechsel'},p.slice(0,7));
      z.kopf=[koepfe(fuenf),/nf-tk-m/.test(fuenf),koepfe(sieben),(sieben.match(/nf-tk-m num">([^<]*)</)||[])[1]];
      return JSON.stringify(z);})()`));
    ok(buehne.n>20&&!buehne.falsch.length&&!buehne.ohneNamen&&!buehne.motiv&&!buehne.balken,
      'Keine Karte auf der Karte: jede Zeichnung liegt randlos auf ihrer Karte, ohne Kasten, und keine Karte trägt einen Balken an der Seite '+JSON.stringify(buehne));
    ok(!buehne.doppelt&&buehne.kopf.join()==='5,false,4,+3','Der Kopf mit einem Wert zeigt bis fünf Gesichter, darüber vier und die Zahl der übrigen, und keines zweimal '+JSON.stringify(buehne.kopf));
    // Jeder Kopf ist eine eigene Zeichnung, und in keiner Szene liegt etwas
    // auf etwas anderem: kein Gesicht auf einem Gesicht, keine Zahl unter
    // einem Gesicht oder einer zweiten Zahl, nichts über den Rand hinaus.
    // Unter der „10“ eines Tauziehens lief das Seil durch die Ziffern.
    // Zahl und Einheit stehen in einem Text: es zählt die größere Schrift.
    const szene=JSON.parse(await K(`(async()=>{const da={},w=document.createElement('div');document.body.append(w);
      const nimm=h=>{const k=(String(h||'').match(/szk-([\\w-]+)/)||[])[1];if(k&&(da[k]=da[k]||[]).length<3)da[k].push(h);return k;};
      const kopf={};_spBasis().chrono.forEach(m=>{const v=_spScoreSnapshot(m);if(v){const k=nimm(_spScoreBild(v,m));(kopf[k]=kopf[k]||new Set()).add(v.key);}});
      _buildStories().forEach(s=>{const v=(s.dataRef||{}).visual,o=v&&v.occasion;if(o){nimm(_spOccasionBild(o));Object.keys(SP_FUSS_ART).filter(a=>SP_FUSS_ART[a].key===o.key).forEach(a=>nimm(SP_FUSS_ART[a].bild(o.data)));}
        if((s.dataRef||{}).type==='potd')SP_TAG_ART.forEach(f=>{const d=_spTagDaten(s);if(d&&d.partien.length)nimm(f(d));});});
      _consolidateStories(_buildStories()).forEach(s=>{const d=s.dataRef||{};if(_newsSorte(s)==='tafel'){nimm(_tafelKopf(s));nimm(_tafelBilanz(s));
          for(let i=1;i<3;i++)nimm(_tafelKopf({...s,when:new Date(+new Date(s.when)-i*864e5).toISOString()}));}
        if(d.spieler&&d.spieler.length&&d.spieler[0].posten)[1,2].forEach(n=>nimm(_ehrungKompaktBild(d.spieler.slice(0,5),Math.max(0,d.spieler.length-5),n)));});
      await document.fonts.ready;const aus=new Set();
      for(const px of [360,296]){w.style.cssText='position:absolute;left:0;top:0;width:'+px+'px';
        for(const n in da)da[n].forEach(h=>{w.innerHTML='<div class="nf-card" style="content-visibility:visible;border:0">'+h+'</div>';const s=w.querySelector('.sz');s.getAnimations({subtree:true}).forEach(a=>{try{a.finish()}catch(e){}});
          const b=s.getBoundingClientRect(),W=s.querySelector('svg').viewBox.baseVal.width,k=W/b.width,F=[...s.querySelectorAll('.sz-g,.sz-w')].map(e=>{const r=(e.querySelector('.insig-av,.av')||e).getBoundingClientRect();return{x:(r.left+r.width/2-b.left)*k,y:(r.top+r.height/2-b.top)*k,r:r.width/2*k};});
          const T=[...s.querySelectorAll('svg text')].filter(t=>!t.closest('.sz-g,.sz-w')).map(t=>{const r=t.getBoundingClientRect(),q=Math.max(...[t,...t.children].map(x=>parseFloat(x.getAttribute('font-size'))||0))||12,u=(r.bottom-b.top)*k-q*.24;return{t:t.textContent,x0:(r.left-b.left)*k,x1:(r.right-b.left)*k,y1:u,y0:u-q*.72};});
          F.forEach((f,i)=>{F.slice(i+1).forEach(g=>{if(Math.hypot(f.x-g.x,f.y-g.y)-f.r-g.r<-1)aus.add(n+' '+px+': Gesicht auf Gesicht');});
            if(f.y-f.r<-1||f.y+f.r>b.height*k+1||f.x-f.r<-1||f.x+f.r>W+1)aus.add(n+' '+px+': Gesicht am Rand');
            T.forEach(t=>{if(Math.hypot(Math.max(t.x0-f.x,0,f.x-t.x1),Math.max(t.y0-f.y,0,f.y-t.y1))<f.r-1)aus.add(n+' '+px+': „'+t.t+'“ unter einem Gesicht');});});
          T.forEach((t,i)=>{if(t.x0<1||t.x1>W-1||t.y0<1||t.y1>b.height*k-7)aus.add(n+' '+px+': „'+t.t+'“ am Rand');T.slice(i+1).forEach(u=>{if(t.t!==u.t&&Math.min(t.x1,u.x1)-Math.max(t.x0,u.x0)>1&&Math.min(t.y1,u.y1)-Math.max(t.y0,u.y0)>1)aus.add(n+' '+px+': „'+t.t+'“ auf „'+u.t+'“');});});});}
      w.remove();return JSON.stringify({koepfe:Object.keys(kopf).length,gleich:Object.entries(kopf).filter(([k,v])=>v.size>1).map(([k,v])=>k+': '+[...v]),szenen:Object.keys(da).length,aus:[...aus]});})()`));
    ok(szene.koepfe>=12&&!szene.gleich.length&&szene.szenen>=30&&!szene.aus.length,'Jeder Kopf ist eine eigene Zeichnung, und in keiner Szene liegt etwas aufeinander oder über den Rand hinaus '+JSON.stringify(szene));
    // Wer wann vorn lag: die Namen lagen auf der gestrichelten Linie, wenn
    // einer von Anfang an führte. Beide Richtungen, breit und schmal.
    const vorn=JSON.parse(await K(`(async()=>{const w=document.createElement('div'),z={},aus=[];let n=0;document.body.append(w);
      matches.forEach(m=>[m.a1,m.a2].forEach(a=>[m.b1,m.b2].forEach(b=>{const k=[a,b].sort().join('|');z[k]=(z[k]||0)+1;})));
      const paare=Object.keys(z).sort((x,y)=>z[y]-z[x]).slice(0,6).map(k=>k.split('|'));await document.fonts.ready;
      for(const px of [360,296])for(const [a,b] of paare)for(const [p,q] of [[a,b],[b,a]]){w.style.cssText='position:absolute;left:0;top:0;width:'+px+'px';
        w.innerHTML='<div class="nd">'+_ndRivalBlatt({dataRef:{a:p,b:q}}).mitte+'</div>';const l=w.querySelector('.nd-li'),k=l.getBoundingClientRect();
        const bild=[...l.querySelectorAll('line,path,circle')].map(e=>e.getBoundingClientRect());
        l.querySelectorAll('span').forEach(s=>{n++;const g=document.createRange();g.selectNodeContents(s);const r=g.getBoundingClientRect();
          if(r.left<k.left+4||r.right>k.right-4||r.top<k.top+4||r.bottom>k.bottom-4)aus.push(s.textContent+' am Rand');
          if(bild.some(e=>Math.min(r.right,e.right)-Math.max(r.left,e.left)>0&&Math.min(r.bottom,e.bottom)-Math.max(r.top,e.top)>-1))aus.push(s.textContent+' auf der Linie');});}
      w.remove();return JSON.stringify({n,aus:[...new Set(aus)]});})()`));
    ok(vorn.n===48&&!vorn.aus.length,'Im Blatt eines Duells stehen die Namen neben dem Verlauf, nie auf seiner Linie '+JSON.stringify(vorn));
    // Knöpfe erben die Schrift nicht von selbst: die Tableiste stand in Arial.
    const fremd=JSON.parse(await K(`(()=>{const f={},vor=[tab,period,awView];
      for(const [t,p,w] of [['ranking','season'],['ranking','week'],['positions','season'],['teams','season'],['awards','season','awards'],['awards','season','rekorde'],['history','season'],['match','season'],['settings','season']]){
        tab=t;period=p;if(w)awView=w;render();
        for(const wo of [document.getElementById('main'),document.getElementById('botnav')]) for(const e of wo.querySelectorAll('*')){
          if(!e.getClientRects().length||![...e.childNodes].some(n=>n.nodeType===3&&/[A-Za-z0-9+]/.test(n.textContent))) continue;
          const s=getComputedStyle(e).fontFamily; if(!/^.?(Space Grotesk|Archivo Black)/.test(s)) f[t+' '+(e.className||e.tagName)+' '+s.slice(0,14)]=1; } }
      tab='history';render();
      const balken=[...document.querySelectorAll('.mrow')].slice(0,30).filter(r=>{const m=matches.find(q=>q.id===r.dataset.match),x=r.querySelector('.mscore'),n=+x.style.getPropertyValue('--n');
        return n!==Math.round(100*m.score_a/(m.score_a+m.score_b))||x.classList.contains('re')!==(m.score_b>m.score_a);}).length;
      [tab,period,awView]=vor;render();return JSON.stringify({f:Object.keys(f),balken});})()`));
    ok(!fremd.f.length&&!fremd.balken,'Jeder Text der Ansichten steht in einer Schrift der App, und der Balken unter einem Ergebnis im Verlauf teilt sich wie das Ergebnis '+JSON.stringify(fremd));
    // Eine Auszeichnung, die noch fehlt, zeigt ihr eigenes Zeichen: vorher trug
    // jede dasselbe Schloss, und die Bedingung stand auf 40 % verblasst.
    const offen=JSON.parse(await K(`(()=>{closeSheet(true);showPlayerBadges(players[players.length-1].id);
      const k=[...document.querySelectorAll('#sheet .bsh-card')];k.forEach(x=>x.classList.remove('leb-w'));const o=k.filter(x=>x.classList.contains('locked'));
      const r={n:k.length,offen:o.length,bilder:new Set(k.map(x=>x.querySelector('.bsh-card-ic').innerHTML)).size,blass:o.filter(x=>+getComputedStyle(x).opacity<1).length};
      closeSheet(true);return JSON.stringify(r);})()`));
    ok(offen.n>=40&&offen.offen>0&&offen.bilder>=offen.n*.85&&!offen.blass,'Jede Auszeichnung zeigt ihr eigenes Zeichen, auch eine offene, und deren Bedingung ist nicht verblasst '+JSON.stringify(offen));
    // Ein Tipp auf ein Gesicht im Netz der Duos hebt seine Duos hervor und
    // nennt jeden Partner mit seinem Wert. Vorher öffnete er das Profil, und
    // welche Linie zu wem gehörte, war bei zwölf Gesichtern nicht zu sehen.
    // Nach einem neuen Zeichnen mit offenem Netz blieb es stumm.
    const netz=JSON.parse(await K(`(()=>{tab='teams';period='all';einblickOffen='netz';render();render();
      const w=document.querySelector('#main .netz'),t=[...w.querySelectorAll('.netz-t')].map(x=>x.dataset.team),zahl={};
      t.forEach(k=>k.split('|').forEach(id=>zahl[id]=(zahl[id]||0)+1));
      const id=Object.keys(zahl).sort((a,b)=>zahl[b]-zahl[a])[0],p=()=>[...w.querySelectorAll('.netz-p')].find(x=>x.dataset.netz===id),tafel=()=>document.querySelector('#main .netz-i');
      const vorher=tafel().querySelectorAll('.netz-e').length;p().click();
      const hell=[...w.querySelectorAll('.netz-l:not(.weg)')].map(l=>l.dataset.duo),r={duos:t.length,soll:zahl[id],hell:hell.length,fremd:hell.filter(k=>!k.split('|').includes(id)).length,
        partner:tafel().querySelectorAll('.netz-d [data-team]').length,blass:w.querySelectorAll('.netz-p.weg').length===w.querySelectorAll('.netz-p').length-zahl[id]-1,profil:!!tafel().querySelector('[data-detail="'+id+'"]'),blatt:document.getElementById('sheet').classList.contains('show')};
      p().click();r.zurueck=!w.querySelector('.weg')&&tafel().querySelectorAll('.netz-e').length===vorher;
      einblickOffen='';tab='ranking';render();return JSON.stringify(r);})()`));
    ok(netz.duos>3&&netz.soll>1&&netz.hell===netz.soll&&!netz.fremd&&netz.partner===netz.soll&&netz.blass&&netz.profil&&!netz.blatt&&netz.zurueck,
      'Ein Tipp auf ein Gesicht im Netz der Duos hebt seine Duos hervor und nennt jeden Partner, ein zweiter nimmt es zurück '+JSON.stringify(netz));
    // Was auf der Kante einer Karte sitzt, liegt vor dem Licht, das um sie
    // fährt. Die Linie lief durch die Zahl der News-Pille, und als die behoben
    // war, noch immer durch die Platzziffern jedes Podests.
    const kante=JSON.parse(await K(`(async()=>{const vor=[tab,period,awView],aus=new Set(),wo={},st=document.createElement('style');
      st.textContent='*{pointer-events:auto!important}.kl i{animation:none!important;opacity:1!important}';document.head.append(st);
      const ruhe=async()=>{await new Promise(f=>setTimeout(f,60));document.querySelectorAll('.kl,.kl-schein').forEach(e=>e.remove());document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});};
      const pruefe=async(name,wurzel)=>{await ruhe();wo[name]=0;
        for(const el of wurzel.querySelectorAll('.pod-karte,.rrow.top1,.rrow.top2,.rrow.top3,.rrow.tm-top,.rek-besitz,.rek,.rcp-held,.rcp-team,.nf-card,#newsBtn,#fab,.logo-mark')){
          el.scrollIntoView({block:'center',behavior:'instant'});const r=el.getBoundingClientRect();if(!r.width||wo[name]>40)continue;
          const ring=kantenlicht(el,'gold','zeichnen',0,Math.hypot(r.width,r.height)+8,el.matches('.nf-card,.rcp-held,.logo-mark'));if(!ring)continue;
          for(const e of el.querySelectorAll('*')){if(!e.textContent.trim()||ring.contains(e))continue;const q=e.getBoundingClientRect();if(!q.width||q.width>r.width*.5)continue;
            const x=(q.left+q.right)/2,y=(q.top+q.bottom)/2,p=q.top<r.top-2&&q.bottom>r.top+2?[x,r.top+.4]:q.top<r.bottom-2&&q.bottom>r.bottom+2?[x,r.bottom-.6]:q.left<r.left-2&&q.right>r.left+2?[r.left+.4,y]:q.left<r.right-2&&q.right>r.right+2?[r.right-.6,y]:null;
            if(!p)continue;const l=document.elementsFromPoint(...p),i=l.findIndex(z=>z===ring||ring.contains(z)),j=l.indexOf(e);if(j<0)continue;wo[name]++;if(i>=0&&i<j)aus.add(name+': „'+e.textContent.trim().slice(0,12)+'“');}
          el.querySelectorAll(':scope>.kl,:scope>.kl-schein').forEach(e=>e.remove());}};
      const zu=()=>{for(let i=0;i<4;i++)closeSheet(true);},main=document.getElementById('main'),blatt=document.getElementById('sheet');zu();
      const zahl=document.getElementById('newsBtnBadge'),z0=zahl.style.display;zahl.style.display='';await pruefe('Kopf',document.querySelector('.appbar'));zahl.style.display=z0;
      tab='ranking';period='season';render();await pruefe('Liga',main);period='all';render();await pruefe('Ewige Tafel',main);
      tab='awards';awView='awards';render();await pruefe('Awards',main);awView='rekorde';render();await pruefe('Rekorde',main);
      showSeasonRecap(seasons[seasons.length-1]);await pruefe('Rückblick',blatt);zu();showChronicle(CHRONICLES[0].id);await pruefe('Chronik',blatt);zu();
      st.remove();[tab,period,awView]=vor;render();return JSON.stringify({wo,aus:[...aus]});})()`));
    ok(!kante.aus.length&&['Kopf','Ewige Tafel','Awards','Rückblick','Chronik'].every(k=>kante.wo[k]>0),'Eine Ziffer auf der Kante liegt vor dem Kantenlicht, in jedem Podest und an der News-Pille '+JSON.stringify(kante));
    ok(errors.length===0,'Keine Browserfehler beim Zeichentakt und bei Eingaben');
  }finally{await browser.close();}
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
