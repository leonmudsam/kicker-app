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
        document.querySelectorAll('.nf-liste .nf-card:not(.nf-brk):not(.nf-gross)').forEach(c=>{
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
      const c=await page.evaluate(LAGE), ziel=await K('_nfWeiter.sid');
      ok(ziel===c.sid&&ziel!==alt&&c.da,`Ist sie gelesen, zeigt er auf die nächste (${alt} → ${ziel})`);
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
      await page.click('#nfWeiter'); await page.waitForTimeout(400);
      const l=await page.evaluate(LAGE);
      ok(n===0&&l.scroll>2000&&!l.da,`Bei Bewegungsruhe steht alles still, und der Pfeil springt ohne Fahrt (${n} Bewegungen)`);
    }finally{await browser.close();}
  };
  await Promise.all([lebt(),pfeil(),ruhig()]);
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  if(fails)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1;});
