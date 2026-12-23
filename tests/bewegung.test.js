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
    const balken=JSON.parse(await K(`(()=>{const h=document.createElement('div');h.className='nf-card';h.style.width='330px';
      h.innerHTML='<div class="sp-fk sp-lb">'+[['w',60],['re',30]].map(([k,r])=>'<div class="sp-lb-s '+k+'"><span class="sp-lb-b"><i style="--r:'+r+'%"></i></span></div>').join('<span class="sp-lb-m"></span>')+'</div>'
        +'<div class="pp-root"><div class="pp-posprof" style="--strahl:70%"><div class="pp-slider"><div class="pp-fill"></div></div></div></div>';
      document.body.append(h);const an=t=>h.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t;});
      const teil=()=>[...h.querySelectorAll('.sp-lb-b,.pp-slider')].map(b=>{const i=b.firstElementChild.getBoundingClientRect(),r=b.getBoundingClientRect();
        return Math.round((Math.min(i.right,r.right)-Math.max(i.left,r.left))/r.width*100);});
      an(0);const vor=teil();an(9999);const nach=teil();h.remove();return JSON.stringify({vor,nach});})()`));
    ok(balken.nach.join()==='60,30,70'&&balken.vor.every((v,i)=>v===0||v===100)&&balken.vor[2]===0,
      'Die Balken einer Partie und des Positionsprofils wachsen und enden bei ihrem Anteil '+JSON.stringify(balken));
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
    // Jede Zeichnung einer Karte steht auf derselben Bühne: gleiche Rundung,
    // gleicher Grund, gleicher Rand, der Kopf mit den Namen an einem Stück.
    // Vorher trug jede Form ihren eigenen Kasten (mal Rahmen, mal keiner,
    // mal bis an die Kante), und der Feed sah aus wie aus zehn Apps.
    const buehne=JSON.parse(await K(`(()=>{_cache._stories=_buildStories();_cache._consolFrom=null;_cache._frischVon=null;openNewsFeed();_newsFeedRest(true);
      const RAHMEN='.sp-fk,.ff,.ni-b,.eh-buehne',z={n:0,gruende:new Set(),falsch:[],ohneNamen:0,motiv:document.querySelectorAll('.nf-motiv,.nd-motiv').length,doppelt:0};
      document.querySelectorAll('#sheet .nf-card').forEach(c=>{c.style.contentVisibility='visible';const k=c.getBoundingClientRect();
        [...c.querySelectorAll(RAHMEN)].filter(x=>!x.parentElement.closest(RAHMEN)).forEach(x=>{const s=getComputedStyle(x),r=x.getBoundingClientRect();z.n++;z.gruende.add(s.backgroundColor);
          const kopf=x.classList.contains('sp-kopf');
          if(kopf&&!(x.nextElementSibling&&x.nextElementSibling.classList.contains('sp-nz')))z.ohneNamen++;
          if(s.borderTopLeftRadius!=='14px'||s.borderBottomLeftRadius!==(kopf?'0px':'14px')||Math.abs(r.left-k.left-12)>1.5||Math.abs(k.right-r.right-12)>1.5)z.falsch.push(x.className);});
        // Wer im Kopf der Ewigen Tafel steht, steht nicht noch einmal daneben.
        if(c.querySelector('.nf-tk .av')&&c.querySelector('.nf-gr-l .av,.nf-face .av'))z.doppelt++;});
      closeSheet(true);const p=players.map(x=>x.id),koepfe=h=>(h.match(/class="av/g)||[]).length;
      const fuenf=_newsWertKopf({v:12,l:'Wechsel'},p.slice(0,5)),sieben=_newsWertKopf({v:12,l:'Wechsel'},p.slice(0,7));
      z.kopf=[koepfe(fuenf),/nf-tk-m/.test(fuenf),koepfe(sieben),(sieben.match(/nf-tk-m num">([^<]*)</)||[])[1]];
      // Im Blatt trägt die Bühne den Rand, das Bild darin keinen eigenen.
      const b=document.createElement('div');b.className='nd-buehne nd-ff';b.innerHTML='<div class="ff gross">x</div>';document.body.append(b);z.blatt=getComputedStyle(b).padding;b.remove();
      z.gruende=[...z.gruende];return JSON.stringify(z);})()`));
    ok(buehne.n>20&&buehne.gruende.length===1&&!buehne.falsch.length&&!buehne.ohneNamen&&!buehne.motiv&&buehne.blatt==='12px',
      'Jede Zeichnung einer Karte steht auf derselben Bühne, ein Kopf mit seinen Namen an einem Stück, kein Wasserzeichen '+JSON.stringify(buehne));
    ok(!buehne.doppelt&&buehne.kopf.join()==='5,false,4,+3','Der Kopf der Ewigen Tafel zeigt bis fünf Gesichter, darüber vier und die Zahl der übrigen, und keines zweimal '+JSON.stringify(buehne.kopf));
    // Dieselbe Bühne, ein eigener Grund: vorher lagen alle Köpfe auf
    // demselben dunklen Kasten und waren beim Überfliegen nicht zu unterscheiden.
    // Gemessen wird mit dem Ring um das Gesicht: beim Plakat war er vom Rand
    // der Bühne abgeschnitten, beim Ticket klebte das Ergebnis an ihm.
    const grund=JSON.parse(await K(`(()=>{const da={},w=document.createElement('div');document.body.append(w);
      _spBasis().chrono.forEach(m=>{const v=_spScoreSnapshot(m);if(v&&!da[v.key])da[v.key]=[v,m];});
      const g={},breit=new Set();for(const px of [340,296])Object.keys(da).forEach(k=>{w.style.cssText='position:absolute;left:0;top:0;width:'+px+'px';w.innerHTML='<div class="nf-card" style="content-visibility:visible">'+_spScoreBild(...da[k])+'</div>';
        document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});const x=w.querySelector('.sp-kopf'),b=getComputedStyle(x).backgroundImage.split('radial-gradient(75% 120%')[0];if(px===340)(g[b]=g[b]||[]).push(k);
        const r=x.getBoundingClientRect();if([...x.querySelectorAll('b,em,small,.av')].some(e=>{const q=e.getBoundingClientRect(),z=e.matches('.av')?3:-1;return q.width&&(q.left<r.left+z||q.right>r.right-z);}))breit.add(k+' '+px);
        const rg=document.createRange(),zahl=[...x.querySelectorAll('.sp-st')].flatMap(e=>{rg.selectNodeContents(e);return [...rg.getClientRects()].filter(q=>q.width>2);});
        if([...x.querySelectorAll('.av')].some(e=>{const q=e.getBoundingClientRect(),mx=(q.left+q.right)/2,my=(q.top+q.bottom)/2,rad=q.width/2+3;
          return zahl.some(z=>{const h=(z.bottom-z.top)*.16,dx=Math.max(z.left-mx,0,mx-z.right),dy=Math.max(z.top+h-my,0,my-z.bottom+h);return Math.hypot(dx,dy)<rad;});}))breit.add(k+' '+px+' Zahl am Gesicht');});
      w.remove();return JSON.stringify({n:Object.keys(da).length,gleich:Object.values(g).filter(l=>l.length>1),breit:[...breit]});})()`));
    ok(grund.n>=8&&!grund.gleich.length&&!grund.breit.length,'Jeder Kopf hat seinen eigenen Grund, nichts darin steht über die Bühne hinaus, und kein Gesicht berührt den Rand oder das Ergebnis '+JSON.stringify(grund));
    // Knöpfe erben die Schrift nicht von selbst: die Tableiste stand in Arial.
    const fremd=JSON.parse(await K(`(()=>{const f={},vor=[tab,period,awView];
      for(const [t,p,w] of [['ranking','season'],['ranking','week'],['positions','season'],['teams','season'],['awards','season','awards'],['awards','season','rekorde'],['history','season'],['match','season'],['settings','season']]){
        tab=t;period=p;if(w)awView=w;render();
        for(const wo of [document.getElementById('main'),document.getElementById('botnav')]) for(const e of wo.querySelectorAll('*')){
          if(!e.getClientRects().length||![...e.childNodes].some(n=>n.nodeType===3&&/[A-Za-z0-9+]/.test(n.textContent))) continue;
          const s=getComputedStyle(e).fontFamily; if(!/^.?(Space Grotesk|Sometype Mono|Archivo Black)/.test(s)) f[t+' '+(e.className||e.tagName)+' '+s.slice(0,14)]=1; } }
      tab='history';render();
      const balken=[...document.querySelectorAll('.mrow')].slice(0,30).filter(r=>{const m=matches.find(q=>q.id===r.dataset.match),x=r.querySelector('.mscore'),n=+x.style.getPropertyValue('--n');
        return n!==Math.round(100*m.score_a/(m.score_a+m.score_b))||x.classList.contains('re')!==(m.score_b>m.score_a);}).length;
      [tab,period,awView]=vor;render();return JSON.stringify({f:Object.keys(f),balken});})()`));
    ok(!fremd.f.length&&!fremd.balken,'Jeder Text der Ansichten steht in einer Schrift der App, und der Balken unter einem Ergebnis im Verlauf teilt sich wie das Ergebnis '+JSON.stringify(fremd));
    // Eine Auszeichnung, die noch fehlt, zeigt ihr eigenes Zeichen: vorher trug
    // jede dasselbe Schloss, und die Bedingung stand auf 40 % verblasst.
    const offen=JSON.parse(await K(`(()=>{closeSheet(true);showPlayerBadges(players[players.length-1].id);
      const k=[...document.querySelectorAll('#sheet .bsh-card')],o=k.filter(x=>x.classList.contains('locked'));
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
    ok(errors.length===0,'Keine Browserfehler beim Zeichentakt und bei Eingaben');
  }finally{await browser.close();}
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
