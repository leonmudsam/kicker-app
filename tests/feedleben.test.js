// Der Feed lebt nach dem Aufbau leise weiter, und ein Pfeil führt zur
// ältesten ungelesenen Story [§C33, §C43]. Im Browser, weil beides erst am
// gezeichneten Feed zu sehen ist: jede Karte trägt eine Bewegung, sie kostet
// nur die Grafikkarte, sie steht außerhalb des Bildes, und der Pfeil trifft
// die Karte auch dann, wenn siebzig andere davor noch nie gezeichnet wurden.
if(!require('./browser.js').ladeChromium()){
  console.log('ÜBERSPRUNGEN — kein Chromium verfügbar.');
  process.exit(2);
}
const {createHarness}=require('../tools/performance.cjs');
let checks=0,fails=0;
const ok=(c,s)=>{checks++;if(!c)fails++;console.log((c?'  ok  ':'  ✗   ')+s);};
// Der Lesestand liegt auf dem Gerät: ein Speicher im Speicher der Seite.
const vorApp=`(()=>{const d={};Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:k=>k in d?d[k]:null,
  setItem:(k,v)=>{d[k]=String(v)},removeItem:k=>{delete d[k]},clear:()=>{for(const k in d)delete d[k]}}});})();`;
const AUF=`_cache._stories=_buildStories();openNewsFeed();0`;
const LAGE=()=>{
  const k=document.querySelector('#nfWeiter'),s=document.querySelector('#sheet'),b=k.getBoundingClientRect(),r=s.getBoundingClientRect();
  const u=[...document.querySelectorAll('.nf-liste .nf-card:not(.read)')].pop(),q=u&&u.getBoundingClientRect(),trifft=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
  return {da:k.classList.contains('da'),auf:k.classList.contains('auf'),mitte:Math.abs(b.left+b.width/2-innerWidth/2)<1,gross:Math.min(b.width,b.height),
    unten:innerHeight-b.bottom,trifft:!!trifft&&k.contains(trifft),sid:u&&u.dataset.sid,frei:q?Math.round(q.top-r.top):null,rest:q?Math.round(innerHeight-q.top):null,
    scroll:Math.round(s.scrollTop)};
};
const warte=(page,f,ms=4000)=>page.waitForFunction(f,null,{timeout:ms}).then(()=>true,()=>false);
(async()=>{
  const lebt=async()=>{
    const {browser,page,K,errors}=await createHarness({vorApp});
    try{
      await K(AUF); await K('_newsFeedRest(true);0'); await page.waitForTimeout(700);
      const lage=await page.evaluate(()=>{
        const r=document.querySelector('#sheet').getBoundingClientRect(),falsch=[];let nah=0,fern=0;
        document.querySelectorAll('.nf-liste .nf-card').forEach(c=>{
          const q=c.getBoundingClientRect(),l=c.getAnimations({subtree:true}).filter(a=>/^ruhe/.test(a.animationName));
          if(q.top>innerHeight+400&&l.some(a=>a.playState==='running')) falsch.push(c.dataset.sid);
          if(q.top>innerHeight+400) fern++; else if(q.bottom>r.top+40&&q.top<innerHeight-40) nah++;
        });
        return {falsch,nah,fern};
      });
      ok(lage.fern>8&&!lage.falsch.length,`Außerhalb des Bildes steht die leise Bewegung (${lage.fern} Karten weiter unten, laufend: ${lage.falsch.slice(0,3).join(', ')||'keine'})`);
      await page.addStyleTag({content:'.nf-card{content-visibility:visible!important}'}); await page.waitForTimeout(300);
      const l=await page.evaluate(()=>{
        const still=[],arten={},teuer=new Set(),svg=new Set();let n=0;
        document.querySelectorAll('.nf-liste .nf-card').forEach(c=>{ n++;
          const alle=c.getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().iterations===Infinity),r=alle.filter(a=>/^ruhe/.test(a.animationName));
          if(!alle.length) still.push(c.dataset.sid);
          r.forEach(a=>{ arten[a.animationName]=(arten[a.animationName]||0)+1;
            a.effect.getKeyframes().forEach(k=>Object.keys(k).forEach(p=>{ if(!/^(offset|computedOffset|easing|composite|transform|opacity)$/.test(p)) teuer.add(a.animationName+' '+p); }));
            if(a.effect.target.closest('svg')) svg.add(a.animationName);
            if(a.effect.getComputedTiming().duration<4000) teuer.add(a.animationName+' zu schnell'); });
        });
        return {n,still,arten,teuer:[...teuer],svg:[...svg]};
      });
      ok(l.n>15&&!l.still.length,`Jede Karte lebt nach dem Aufbau weiter (${l.n} Karten, still: ${l.still.slice(0,4).join(', ')||'keine'})`);
      ok(Object.keys(l.arten).length>=6,`Nicht jede auf dieselbe Weise (${JSON.stringify(l.arten)})`);
      ok(Object.keys(l.arten).length>0&&!l.teuer.length&&!l.svg.length,`Nur Verschiebung und Deckkraft, ruhiger Takt, nie im SVG (${l.teuer.concat(l.svg).join(', ')||'keine Ausnahme'})`);
      const still=await K(`(()=>{const alt={id:'season_start_x',cat:'season',title:'August hat eine Tabelle',desc:'',when:new Date(),dataRef:{type:'season_start'}};
        return [_buildStories().some(s=>s.dataRef.type==='season_start'),_storyWiderrufen(alt)].join();})()`);
      ok(still==='false,true','Keine Karte meldet, dass der Monat eine Tabelle hat, und eine gespeicherte tritt zurück');
      ok(errors.length===0,'Keine Browserfehler im Feed');
    }finally{await browser.close();}
  };
  const pfeil=async()=>{
    const {browser,page,K}=await createHarness({vorApp,kontext:{viewport:{width:390,height:844}}});
    try{
      await K(AUF); await warte(page,()=>document.querySelector('#nfWeiter.da')); await page.waitForTimeout(450);
      const a=await page.evaluate(LAGE);
      ok(a.da&&!a.auf&&a.mitte&&a.gross>=44&&a.unten>=0&&a.unten<40&&a.trifft,`Mit ungelesenen Storys steht unten in der Mitte ein Pfeil nach unten (${JSON.stringify(a)})`);
      const alt=await K(`(()=>{const l=_newsLoadSeen(),t=_newsLesestand();return _nfWeiter.cards.filter(s=>!_newsGelesen(s,l,t)).pop().id;})()`);
      await page.click('#nfWeiter'); await warte(page,()=>!document.querySelector('#nfWeiter.da')); await page.waitForTimeout(900);
      const b=await page.evaluate(LAGE);
      ok(b.sid===alt&&b.scroll>2000&&b.frei>=40&&b.rest>120&&!b.da,`Ein Tipp führt zur ältesten ungelesenen Story, und dort geht der Pfeil (${JSON.stringify(b)})`);
      await page.evaluate(id=>document.querySelector(`.nf-liste [data-sid="${id}"]`).click(),alt); await page.waitForTimeout(500); await K('closeNewsDetail();0');
      await page.evaluate(()=>{document.querySelector('#sheet').scrollTop=0;}); await warte(page,()=>document.querySelector('#nfWeiter.da'));
      // Auf einem vollen Rechner schließt das Blatt später; gefragt wird, wenn der
      // Pfeil sein neues Ziel hat, und bleibt es das alte, fällt die Prüfung.
      let c, ziel; for(let i=0;i<40;i++){ c=await page.evaluate(LAGE); ziel=await K('_nfWeiter.sid'); if(ziel!==alt&&ziel===c.sid&&c.da) break; await page.waitForTimeout(100); }
      ok(ziel===c.sid&&ziel!==alt&&c.da,`Ist sie gelesen, zeigt er auf die nächste (${alt} → ${ziel}, im Feed ${c.sid})`);
      await K(`(()=>{const l=_nfWeiter.cards;_newsMarkSeen(l.slice(4));document.querySelectorAll('.nf-liste .nf-card').forEach((k,i)=>{if(i>3)k.classList.add('read')});_nfWeiterStellen();})()`);
      await page.waitForTimeout(300); // der Beobachter hat gemeldet, dann geht es in einem Zug über die Karte hinweg
      await page.evaluate(()=>{const s=document.querySelector('#sheet');s.scrollTop=s.scrollHeight;}); await warte(page,()=>document.querySelector('#nfWeiter.da.auf'));
      const d=await page.evaluate(LAGE);
      ok(d.da&&d.auf,'Liegt sie weiter oben, zeigt er nach oben, auch nach einem Sprung über sie hinweg');
      await page.evaluate(()=>document.querySelector('#nvMarkAllBtn').click()); await page.waitForTimeout(500);
      const e=await page.evaluate(()=>{const k=document.querySelector('#nfWeiter');return !k||!k.classList.contains('da');});
      ok(e,'Ist alles gelesen, gibt es keinen Pfeil');
    }finally{await browser.close();}
  };
  const ruhig=async()=>{
    const {browser,page,K}=await createHarness({vorApp,kontext:{reducedMotion:'reduce'}});
    try{
      await K(AUF); await K('_newsFeedRest(true);0'); await page.waitForTimeout(400);
      const n=await page.evaluate(()=>document.querySelector('.nf-liste').getAnimations({subtree:true}).filter(a=>/^ruhe/.test(a.animationName)).length);
      // Ein Sprung wird bis zu zwölfmal nachgestellt; auf einem vollen Rechner
      // dauert das länger als eine feste Frist, darum wartet die Prüfung auf den
      // Pfeil statt auf die Uhr. `f` ist der Anteil der Fahrt: ohne Fahrt null.
      await page.click('#nfWeiter'); await warte(page,()=>!document.querySelector('#nfWeiter.da'));
      const l=await page.evaluate(LAGE),f=await K('_nfWeiter.f');
      ok(n===0&&l.scroll>2000&&f===0&&!l.da,`Bei Bewegungsruhe steht alles still, und der Pfeil springt ohne Fahrt (${n} Bewegungen, ${JSON.stringify({fahrt:f,scroll:l.scroll,da:l.da})})`);
    }finally{await browser.close();}
  };
  // Der Rand des Feeds auf jeder Breite, samt gedrehtem Telefon: die Karte
  // steht zwölf Pixel vom Blattrand, auch Breaking und die Karte des Tages, die
  // Schrift auf der Linie des Blatts. Vorher gingen je Seite 36 verloren.
  const raender=async()=>{
    const {browser,page,K}=await createHarness({vorApp});
    try{
      await page.addStyleTag({content:'.nf-card{content-visibility:visible!important}'});
      await K(AUF); await K('_newsFeedRest(true);0'); await page.waitForTimeout(500);
      const falsch=[]; let karten=0;
      for(const [width,height] of [[320,640],[375,812],[390,844],[430,932],[844,390],[1024,1366]]){
        await page.setViewportSize({width,height}); await page.waitForTimeout(250);
        const r=await page.evaluate(()=>{
          const s=document.querySelector('#sheet'),q=s.getBoundingClientRect(),li=q.left+s.clientLeft,re=li+s.clientWidth,f=[];let n=0;
          document.querySelectorAll('.nf-liste .nf-card').forEach(c=>{ n++;
            const r=c.getBoundingClientRect(),a=r.left-li,b=re-r.right;
            if(Math.abs(a-b)>.6||Math.abs(a-12)>.6) f.push(`Rand ${a.toFixed(0)}/${b.toFixed(0)}`);
            const w=document.createTreeWalker(c,NodeFilter.SHOW_TEXT);
            for(let t;(t=w.nextNode());){ if(!t.data.trim()) continue; const R=document.createRange(); R.selectNodeContents(t); const x=R.getBoundingClientRect();
              if(x.width&&(x.left<r.left+2||x.right>r.right-2)) f.push('Text am Rand: '+t.data.trim().slice(0,24)); }
          });
          for(const x of ['.nf-masthead','.nf-chips button','.nf-tag-z1']){ const a=document.querySelector('#sheet '+x).getBoundingClientRect().left-li; if(Math.abs(a-20)>.6) f.push(`${x} bei ${a.toFixed(0)}`); }
          if(s.scrollWidth>s.clientWidth) f.push('das Blatt schiebt sich quer');
          return {n,f:[...new Set(f)]};
        });
        karten=r.n; if(r.f.length) falsch.push(width+' px: '+r.f.slice(0,3).join(', '));
      }
      ok(karten>15&&!falsch.length,`Karten stehen auf jeder Breite zwölf Pixel vom Rand, die Schrift auf der Linie des Blatts, nichts läuft über (${falsch.join(' ; ')||karten+' Karten, sechs Breiten'})`);
    }finally{await browser.close();}
  };
  // Sterne stehen nur an einem Wappen [§C26]: in zwei Bildern der Fun Facts
  // lagen sie neben und über nackten Gesichtern, und es sah aus, als fehlte
  // der Ring. Dazu der Kopf einer Partie zu null: nichts liegt auf der Zahl,
  // und was sich bewegt, streift auf seinem ganzen Weg kein Gesicht.
  const bilder=async()=>{
    const {browser,page,K}=await createHarness({vorApp});
    try{
      const html=JSON.parse(await K(`(()=>{const p=players.filter(ligaAktiv).map(x=>x.id),z=/padel/i.test(document.title)?6:10;
        const karte=b=>_newsCardHtmlM2({id:'bild_'+b.f,cat:'history',ic:'trophy',title:'T',desc:'',when:new Date(),dataRef:{type:'ambient',key:'titel_sterne',bild:b}},false);
        const kopf=aw=>'<div class="nf-card nf-s-spiel im-bild">'+_skBild('zunull',{aw,A:[p[0],p[1]],B:[p[2],p[3]],hoch:z,tief:0})+'</div>';
        return JSON.stringify({meister:karte({f:'meister',hl:p[0],m:[['2026-04',p[0],210,p[1],180],['2026-05',p[1],160,p[0],150],['2026-06',p[0],320,p[1],280]],alt:null}),
          titel:karte({f:'sterne',r:p.slice(0,4).map((x,i)=>({p:x,n:[14,3,1,1][i]}))}),links:kopf(true),rechts:kopf(false),
          revanche:[[10,9,10,2,3,'Tagen',1],[10,0,10,0,45,'Minuten',0],[10,8,10,9,14,'Monaten',1]].map(([a,b,c,d,n,e,ab])=>({neu:a-b,alt:c-d,ab,h:'<div class="nf-card nf-s-spiel im-bild">'+_spOccasionBild({key:'revanche',data:{W:[p[0],p[1]],L:[p[2],p[3]],hoch:a,tief:b,vHoch:c,vTief:d,seit:{n,e},awA:!ab}})+'</div>'}))});})()`));
      const r=await page.evaluate(async html=>{
        const w=document.createElement('div');w.style.cssText='position:absolute;left:0;top:0;width:366px;z-index:9999';document.body.append(w);
        const o={},q=e=>e.getBoundingClientRect(),stern=e=>/^M12 2\.8l2\.7/.test(e.getAttribute('d')||'')||/zn-ti/.test(e.className.baseVal||e.className);
        for(const k of ['meister','titel']){ w.innerHTML=html[k]; const g=[...w.querySelectorAll('.ff .av')];
          o[k]={gesichter:g.length,wappen:w.querySelectorAll('.ff .rav').length,lose:[...w.querySelectorAll('.ff path,.ff [class*="zn-ti"]')].filter(e=>stern(e)&&!e.closest('.rav')).length}; }
        for(const k of ['links','rechts']){ w.innerHTML=html[k]; await new Promise(f=>setTimeout(f,60)); w.getAnimations({subtree:true}).forEach(a=>{ if(a.effect.getComputedTiming().iterations!==Infinity) a.finish(); });
          const f=[],g=[...w.querySelectorAll('.sz-g')].map(q),zahl=[...w.querySelectorAll('.sz-ziel text')].map(q),nah=(a,b,l)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>l&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>l;
          if(g.length!==4||!zahl.length) f.push('unvollständig'); if(g.some(a=>zahl.some(b=>nah(a,b,1)))) f.push('Gesicht auf der Zahl');
          // Für jedes Tor ein Ball, alle im Tor. Einer lag einmal allein neben dem
          // Pfosten, und das Netz war leer. Der letzte fliegt aus der Richtung der
          // Sieger herein, hinter der Zahl vorbei, und liegt danach bei den anderen.
          const ball=w.querySelector('.sz-ball'),stand=w.querySelector('.sz-ziel'),tor=q(w.querySelector('.sz-rahmen')),drin=x=>x.left>=tor.left&&x.right<=tor.right&&x.bottom<=tor.bottom+1;
          const lose=[...w.querySelectorAll('.sz-schuss circle')].map(q),soll=Math.max(...[...stand.querySelectorAll('text')].map(x=>+x.textContent));
          if(!ball||!w.querySelector('.sz-treffer')){ o[k]=['kein Ball schlägt ein']; continue; } if(lose.length+1!==soll) f.push(lose.length+1+' Bälle statt '+soll); if(lose.some(x=>!drin(x))) f.push('ein Ball neben dem Tor');
          { if(!(ball.compareDocumentPosition(stand)&4)) f.push('der Ball fliegt vor der Zahl'); const a=ball.getAnimations()[0],d=a.effect.getComputedTiming(); a.pause();
            const bei=t=>{ a.currentTime=d.delay+d.duration*t; return q(ball); },start=bei(.001),tr=q(w.querySelector('.sz-treffer')),mitte=x=>(x.left+x.right)/2;
            if(k==='links'?mitte(start)>tor.left+4:mitte(start)<tor.right-4) f.push('er kommt nicht von den Siegern');
            for(let i=1;i<=200;i++){ const b=bei(i/200*.98),kreis=x=>Math.hypot((x.left+x.right-b.left-b.right)/2,(x.top+x.bottom-b.top-b.bottom)/2)<(x.width+b.width)/2; if(g.some(kreis)) f.push('Ball im Gesicht'); }
            const schlag=bei(.04); if(Math.abs(mitte(schlag)-mitte(tr))>8||!drin(schlag)) f.push('Einschlag neben dem Ball');
            const ruht=bei(.6); if(!drin(ruht)||lose.some(x=>Math.hypot(mitte(x)-mitte(ruht),x.bottom-ruht.bottom)<ruht.width*.9)||Math.abs(ruht.bottom-Math.max(...lose.map(x=>x.bottom)))>3) f.push('er liegt nicht bei den anderen');
            // Der bewegte Ball sieht aus wie die übrigen: genau passend gezeichnet, schnitt ihn der gerundete Rand an.
            const kr=q(ball.querySelector('circle')),bild=q(ball.querySelector('svg')); if(kr.left-bild.left<2||bild.bottom-kr.bottom<2||Math.abs(kr.width-lose[0].width)>.5||Math.abs(kr.width-kr.height)>.1) f.push('der Ball ist angeschnitten');
            if(['.sz-treffer','.sz-schatten','.sz-netz'].some(s=>{ const x=w.querySelector(s).getAnimations().find(x=>/^ruhe/.test(x.animationName)); return !x||x.effect.getComputedTiming().delay!==d.delay||x.effect.getComputedTiming().duration!==d.duration; })) f.push('Einschlag, Schatten oder Netz laufen nicht im Takt des Balls'); }
          o[k]=[...new Set(f)]; }
        // Die Revanche: ein Strich je Tor Vorsprung, damals auf der Seite der einen,
        // jetzt auf der der anderen, und das Pendel schwingt vom alten Ausschlag zum
        // neuen. Der Stand der Partie stand hier einmal so groß wie im Kopf.
        o.revanche=[];
        for(const b of [366,296]) for(const x of html.revanche){ w.style.width=b+'px'; w.innerHTML=x.h; await new Promise(f=>setTimeout(f,60)); const f=[],mitte=e=>{const c=q(e);return [(c.left+c.right)/2,(c.top+c.bottom)/2];};
          const pendel=w.querySelector('.sz-schwing'),sz=w.querySelector('.sz-b'); if(!pendel){ o.revanche.push('kein Pendel'); continue; }
          const m=(q(sz).left+q(sz).right)/2,seite=e=>Math.sign(mitte(e)[0]-m),sieg=x.ab?1:-1,rot=[...w.querySelectorAll('.sz-spur[stroke="var(--red)"]')],gruen=[...w.querySelectorAll('.sz-spur[stroke="var(--acid)"]')];
          if(rot.length!==x.alt||gruen.length!==x.neu) f.push(`${rot.length} und ${gruen.length} Striche statt ${x.alt} und ${x.neu}`); if(rot.some(e=>seite(e)!==-sieg)||gruen.some(e=>seite(e)!==sieg)) f.push('Striche auf der falschen Seite');
          w.getAnimations({subtree:true}).forEach(a=>{ if(!pendel.contains(a.effect.target)&&a.effect.getComputedTiming().iterations!==Infinity) a.finish(); });
          const a=pendel.getAnimations()[0],d=a.effect.getComputedTiming(),ball=pendel.querySelectorAll('circle')[1],ring=w.querySelector('circle[stroke-dasharray]'),g=[...w.querySelectorAll('.sz-g')].map(q),text=[...w.querySelectorAll('.sz-b text')].map(q),nah=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5;
          a.pause(); a.currentTime=d.delay; const s=mitte(ball),r=mitte(ring); if(Math.hypot(s[0]-r[0],s[1]-r[1])>1.5) f.push('das Pendel beginnt nicht beim letzten Mal');
          for(let i=0;i<=40;i++){ a.currentTime=d.delay+d.duration*i/40; const c=q(ball); if(g.some(v=>nah(v,c))||text.some(v=>nah(v,c))) f.push('das Pendel streift Gesicht oder Text'); }
          if(seite(ball)!==sieg||d.endTime>1200) f.push('das Pendel endet nicht bei den Siegern'); if(!pendel.querySelector('.sz-schwingt').getAnimations().some(v=>v.effect.getComputedTiming().iterations===Infinity)) f.push('danach steht es still');
          if(g.length!==4||text.length!==4||text.some(v=>v.height>q(sz).height*.24)) f.push('Stand zu groß'); if(text.some((v,i)=>text.some((z,j)=>j>i&&z.top-v.top<v.height*.5&&nah(v,z))||g.some(z=>nah(v,z))||rot.concat(gruen).some(z=>nah(v,q(z)))||v.bottom>q(sz).bottom-5)) f.push('Text verdeckt oder am Rand');
          o.revanche.push(...f); }
        w.style.width='366px'; o.revanche=[...new Set(o.revanche)];
        // Der Lichtstreifen endet an seinen Seiten im Nichts: ein schräger Verlauf
        // in einem geraden Kasten tat das nicht und zog eine Kante übers Bild.
        w.innerHTML='<div class="nf-card im-bild"><div class="sz"><i class="sz-r r-streif"></i></div></div>';
        o.streif=getComputedStyle(w.querySelector('.r-streif'),'::before').backgroundImage;
        w.remove(); return o; },html);
      ok(r.meister.lose===0&&r.meister.wappen===0&&r.meister.gesichter===3&&r.titel.lose===0&&r.titel.wappen===1&&r.titel.gesichter===4,`Sterne stehen nur an einem Wappen: die Meister als Avatar, in der Liste der Titel nur der Erste mit seinem Zeichen (${JSON.stringify([r.meister,r.titel])})`);
      ok(/^linear-gradient\(90deg, rgba\(0, 0, 0, 0\)[^]*rgba\(0, 0, 0, 0\)( 100%)?\)$/.test(r.streif),`Der Lichtstreifen einer Szene hat keine Kante (${r.streif})`);
      ok(!r.links.length&&!r.rechts.length,`Der Kopf einer Partie zu null: vier Gesichter frei neben der Zahl, für jedes Tor ein Ball darin, und der letzte kommt von den Siegern und streift keines (${r.links.concat(r.rechts).join(', ')||'beide Seiten'})`);
      ok(!r.revanche.length,`Die Revanche ist ein Pendel: je Tor Vorsprung ein Strich, vom letzten Mal herüber zu den Siegern, beide Ergebnisse klein und frei (${r.revanche.join(', ')||'drei Fälle, zwei Breiten'})`);
    }finally{await browser.close();}
  };
  // Der Kopf einer Partie zu null beginnt, wenn man ihn sieht [§C43]. Er lief
  // achtzig Pixel unter dem Bildrand los und hielt außerhalb mitten im Takt an:
  // wer zurückscrollte, wartete gut sechs Sekunden auf den Einschlag. Gemessen
  // in einer Liste, die scrollt, mit den Beobachtern der App.
  const schuss=async()=>{
    const {browser,page,K}=await createHarness({vorApp,kontext:{viewport:{width:390,height:844}}});
    try{
      await K(`(()=>{const p=players.filter(ligaAktiv).map(x=>x.id),leer='<div style="height:1400px"></div>';
        document.body.insertAdjacentHTML('beforeend','<div id="schussProbe" style="position:fixed;inset:0;overflow:auto;z-index:99999;background:#000"><div class="nf-liste sicht">'+leer+'<div class="nf-card nf-s-spiel" style="content-visibility:visible">'+_skBild('zunull',{aw:true,A:[p[0],p[1]],B:[p[2],p[3]],hoch:10,tief:0})+'</div>'+leer+'</div></div>');
        _feedKartenSicht(document.querySelector('#schussProbe .nf-liste')); return 0;})()`);
      const r=await page.evaluate(async()=>{
        const sc=document.getElementById('schussProbe'),b=sc.querySelector('.szk-zunull'),warte=ms=>new Promise(f=>setTimeout(f,ms)),bild=()=>new Promise(requestAnimationFrame);
        const an=(s,n)=>{ const e=b.querySelector(s); return e&&e.getAnimations({subtree:true}).find(a=>!n||a.animationName===n); },o={};
        const zu=t=>{ sc.scrollTop+=b.getBoundingClientRect().top-t; },H=innerHeight,h=b.getBoundingClientRect().height;
        // Ein Drittel ist da: die Gesichter kommen, der Schuss wartet.
        zu(H-h*.33); await warte(1000); let ball=an('.sz-ball','ruheBall'); o.wartet=!!ball&&ball.playState==='paused'&&!(ball.currentTime>0)&&getComputedStyle(b.querySelector('.sz-ziel')).opacity==='0'; o.gesichter=[...b.querySelectorAll('.sz-g')].every(g=>+getComputedStyle(g).opacity>.5);
        // Der Einschlag: `ruheTreffer` leuchtet auf. Wie lange nach dem halben Bild?
        const bis=async()=>{ const t0=performance.now(); let stand=null; for(;;){ await bild(); const t=performance.now()-t0,d=+getComputedStyle(b.querySelector('.sz-treffer')).opacity,s=+getComputedStyle(b.querySelector('.sz-ziel')).opacity; if(stand==null&&s>.5) stand=t; if(d>.3||t>3000) return {t:Math.round(t),stand:stand==null?null:Math.round(stand)}; } };
        zu(300); o.erst=await bis(); await warte(1400);
        zu(H+900); await warte(700); o.weg=!an('.sz-ball','ruheBall'); zu(300); o.zurueck=await bis();
        // Ring, Schatten und Stand zeigen denselben Augenblick wie der Ball, auch nach einer Pause außerhalb.
        ball=an('.sz-ball','ruheBall'); o.takt=['.sz-treffer','.sz-schatten','.sz-ziel > svg'].every(s=>{ const a=an(s); return a&&ball&&Math.abs(a.currentTime-ball.currentTime)<20; });
        document.getElementById('schussProbe').remove(); return o; });
      ok(r.wartet&&r.gesichter,`Zu null: solange nur ein Drittel des Bilds da ist, stehen die Gesichter schon, und der Schuss wartet (${JSON.stringify([r.wartet,r.gesichter])})`);
      ok(r.erst.t<900&&r.zurueck.t<700&&r.weg&&r.takt&&r.erst.stand!=null&&Math.abs(r.erst.stand-r.erst.t)<180,`Der Ball schlägt gleich nach dem Hereinscrollen ein, auch beim Zurückscrollen, und der Stand kommt mit ihm (${JSON.stringify([r.erst,r.zurueck,r.weg,r.takt])})`);
    }finally{await browser.close();}
  };
  await Promise.all([lebt(),pfeil(),ruhig(),raender(),bilder(),schuss()]);
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
