// Rechen- und Cache-Regressionsprüfungen ohne Browser oder Backend.
// Der ausgelieferte Code ist die einzige Rechenquelle; erwartet werden nur
// unabhängig nachzählbare Ergebnisse, nicht eine zweite Elo-Implementierung.
const fs=require('node:fs');
const {K,setNow}=require('./runtime.js').createRuntime();
let checks=0,fails=0;
const ok=(condition,message)=>{checks++;if(!condition)fails++;console.log((condition?'  ok  ':'  ✗   ')+message)};
K(`players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Spieler '+i,hidden:false,elo:0,atk:.5}));
  matches=[];seasons=[];invalidateCache();
  window.__cfgBasis={...cfg};window.__partie={id:'eins',a1:'p0',a2:'p1',b1:'p2',b2:'p3',
    a1_pos:'atk',a2_pos:'def',b1_pos:'atk',b2_pos:'def',score_a:10,score_b:0,winner:'A',
    created_at:new Date().toISOString(),exp_a:.5,deltas:{p0:21,p1:19,p2:-20,p3:-18}};`);
const nullwerte=K(`(() => {
  cfg={...window.__cfgBasis,match_bonus:0,mov_loss_damp:0,pos_swing:0,risk_split:0,
    underdog_elo_max:0,underdog_games_max:0};invalidateCache();
  const h=simulateEloWithSliders([window.__partie]).history[0];
  return {bonus:Object.values(h.breakdowns).every(b=>b.matchBonus===0),
    mov:Object.values(h.breakdowns).filter(b=>!b.won).every(b=>b.movMult===1),
    sieger:h.deltas.p0===38 && h.deltas.p1===38,verlierer:h.deltas.p2===-24 && h.deltas.p3===-24};
})()`);
for(const [key,value]of Object.entries(nullwerte))ok(value,'Explizite Null in den Elo-Einstellungen: '+key);
const defaults=K(`(() => {
  cfg={...window.__cfgBasis};const normal=simulateEloWithSliders([window.__partie]).history[0];
  cfg={...window.__cfgBasis,match_bonus:null,mov_loss_damp:null};
  const leer=simulateEloWithSliders([window.__partie]).history[0];
  delete cfg.match_bonus;delete cfg.mov_loss_damp;
  const fehlt=simulateEloWithSliders([window.__partie]).history[0];
  return {null:JSON.stringify(normal.deltas)===JSON.stringify(leer.deltas),
    fehlt:JSON.stringify(normal.deltas)===JSON.stringify(fehlt.deltas)};
})()`);
for(const [key,value]of Object.entries(defaults))ok(value,'Nur fehlende Einstellungen verwenden den Standard: '+key);
const kanonisch=K(`(() => {
  cfg={...window.__cfgBasis};matches=[{...window.__partie}];invalidateCache();
  const vorher=JSON.stringify(matches[0].deltas),sim=getGlobalSim();
  const db=JSON.stringify(sim.history[0].deltas)===vorher && sim.elo.p0===21 && sim.elo.p2===-20;
  cfg={...cfg,k_factor:64,match_bonus:0,mov_loss_damp:0};invalidateCache(['global']);
  const nachher=getGlobalSim();
  const stabil=JSON.stringify(nachher.history[0].deltas)===vorher && JSON.stringify(matches[0].deltas)===vorher;
  const gerechnet=simulateEloWithSliders(matches).history[0];
  return {db,stabil,einmal:Object.values(gerechnet.breakdowns).every(b=>gerechnet.deltas[b.playerId]===Math.round(b.finalDelta)),
    team:nachher.teamElo['p0|p1']===40 && nachher.teamElo['p2|p3']===-38,
    perioden:periodPlayerStats('all').every(p=>p.eloNet===matches[0].deltas[p.id])};
})()`);
for(const [key,value]of Object.entries(kanonisch))ok(value,'DB-Deltas bleiben die gemeinsame Elo-Quelle: '+key);
const h2h=K(`(() => {
  cfg={...window.__cfgBasis};players=players.map(p=>({...p,hidden:false}));
  matches=[{...window.__partie}];invalidateCache();
  const eins=playerH2HList('p0',1),warm=playerH2HList('p0',1)===eins;
  const min=playerH2HList('p0',2).length===0;
  matches=matches.concat({...window.__partie,id:'zwei'});invalidateCache(['global','stats','badges']);
  const zwei=playerH2HList('p0',1),add=zwei.every(p=>p.total===2) && zwei.length===3;
  const schwelle=playerH2HList('p0',2).length===3;
  matches=matches.map(m=>({...m,winner:'B'}));invalidateCache(['stats']);
  const edit=playerH2HList('p0',1).every(p=>p.teamW===0 && p.oppW===0);
  players=players.map(p=>p.id==='p1'?{...p,hidden:true}:p);invalidateCache(['stats']);
  const hidden=playerH2HList('p0',1).every(p=>p.oid!=='p1');
  matches=matches.slice(0,1);invalidateCache(['stats']);
  const weg=playerH2HList('p0',1).every(p=>p.total===1);
  for(let i=0;i<100;i++){invalidateCache(['stats']);playerH2HList('p0',1)}
  const begrenzt=Object.keys(_cache._h2hList).length<=80;
  return {warm,min,add,schwelle,edit,hidden,weg,begrenzt};
})()`);
for(const [key,value]of Object.entries(h2h))ok(value,'H2H-Listen bleiben aktuell und begrenzt: '+key);
K(`players=players.map(p=>({...p,hidden:false}));matches=[{...window.__partie}];invalidateCache();`);
const zeit=K(`({tag:periodPlayerStats('day').length,woche:periodPlayerStats('week').length})`);
K(`periodPlayerStats('day')`);
setNow(new Date(2026,7,27,21).getTime());
ok(zeit.tag===4 && K(`matchesInPeriod('day').length===0 && periodPlayerStats('day').length===0`),
  'Tagesstatistik folgt dem kanonischen Zeitraum auch ohne neue Partie');
K(`periodPlayerStats('week')`);
setNow(new Date(2026,7,31,21).getTime());
ok(zeit.woche===4 && K(`matchesInPeriod('week').length===0 && periodPlayerStats('week').length===0`),
  'Wochenstatistik folgt dem kanonischen Zeitraum auch ohne neue Partie');
setNow(new Date(2026,7,26,21).getTime());
K(`window.__periodeAll=periodPlayerStats('all');window.__periodeVersion=_cache.version;`);
setNow(new Date(2026,8,1,0,1).getTime());
ok(K(`periodPlayerStats('all').every(p=>p.elo===cfg.start_elo) && _cache.version===window.__periodeVersion`),
  'Unveränderte Allzeit-Bilanz zeigt nach Monatswechsel die zurückgesetzte aktuelle Elo');
ok(K(`periodPlayerStats('all').every(p=>p.eloNet===window.__periodeAll.find(v=>v.id===p.id).eloNet)`),
  'Monatswechsel verändert keine historische Allzeit-Bilanz');
setNow(new Date(2026,7,26,21).getTime());
const erwartung=K(`(() => {
  matches=[{...window.__partie,exp_a:0}];invalidateCache();const m=matches[0];
  const a=myExp('p0',m),b=myExp('p2',m),s=getGlobalSim(),duo=teamDetail('p0','p1');
  const badge=BADGES.find(b=>b.id==='upset_king'),erhalten=badgesEarnedInMatch(m.id);
  return {null:a===0 && b===1,engine:a===s.history[0].expA,
    duo:duo.biggestUpset?.expected===a,
    quote:posPerfFrom('p0',matches).aPerfAvg===1-a,
    badge:badge.count('p0',matches)===1,
    trigger:['p0','p1'].every(pid=>erhalten.some(e=>e.playerId===pid && e.badge.id==='upset_king')),
    keineDoppelung:erhalten.filter(e=>e.badge.id==='upset_king').length===2};
})()`);
for(const [key,value]of Object.entries(erwartung))ok(value,'Grenzwerte der gespeicherten Erwartung stimmen überall: '+key);

// Das echte Liga-Fixture enthält Gruppen mit Bruchteilen aus Wiederholungs-
// und Wurzeldämpfung. Gerade dort muss die sichtbare Aufteilung dieselbe
// sein wie im Laufbahnblatt, nicht drei unabhängig gerundete Kopfzahlen.
const {NAMES:names,IDS:ids,ladePartien}=require('./fixture.js');
const fixture=ladePartien('matches',{breite:0});
K(`players=${JSON.stringify(names.map((name,i)=>({id:ids[i],name,hidden:false,elo:0,atk:.5})))};
  matches=${JSON.stringify(fixture)};seasons=[];cfg={...window.__cfgBasis};invalidateCache();
  const fixtureDeltas=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
  matches.forEach(m=>m.deltas=fixtureDeltas.get(m.id)||{});invalidateCache();`);
const prestige=K(`(() => {
  const t=prestigeTabelle(),gruppen=['auszeichnung','monat','rekord'];
  const sums=Object.values(t.byPid).map(p=>{
    const roh=gruppen.map(g=>p.quellen.filter(q=>q.q===g).reduce((s,q)=>s+q.p,0));
    const summe=Object.values(p.teile).reduce((s,q)=>s+q,0);
    return {pid:p.pid,roh,punkte:p.punkte,summe,teile:gruppen.map(g=>p.teile[g]),
      blatt:_prestigeRunden(roh,p.punkte,1)};
  });
  return {summe:sums.every(p=>p.summe===p.punkte),
    gesamt:sums.every(p=>p.punkte===Math.round(p.roh.reduce((s,q)=>s+q,0))),
    profil:sums.every(p=>JSON.stringify(p.teile)===JSON.stringify(p.blatt)),
    story:sums.every(p=>JSON.stringify(gruppen.map(g=>_storyStand().prestige(p.pid).teile[g]))===JSON.stringify(p.blatt)),
    brueche:sums.some(p=>p.roh.some(v=>v!==Math.round(v))),
    cache:t===prestigeTabelle()};
})()`);
for(const [key,value]of Object.entries(prestige))ok(value,'Eine Prestige-Aufteilung für Engine, Story und Laufbahn: '+key);
// Das Positionsprofil [§C44] an den echten Partien und an gebauten Fällen.
// Henry spielte 14 von 152 Partien vorne und dort klar schlechter gegen die
// Erwartung als hinten. Die erste Rechnung verglich die Summen und stellte
// ihn bei 30 % Sturm als Verteidiger ein; die zweite ließ die Aufstellung
// fünfmal so stark zählen wie die Leistung, und wer gleich oft vorne und
// hinten spielte, aber vorne klar schwächer war, stand kaum anders als
// jemand ohne Unterschied.
const profil=K(`(() => {
  const henry=positionsLage(posPerfFrom(${JSON.stringify(ids[2])},matches));
  const lage=p=>positionsLage(p);
  // gleiche Leistung je Partie auf beiden Seiten: übrig bleibt die
  // Aufstellung, gewogen nach den Partien auf der selteneren Seite
  const gleich=lage({aG:15,dG:187,aPerf:-.1*15,dPerf:-.1*187});
  // dieselbe Leistung je Partie vorne, einmal aus 3, einmal aus 30 Partien
  const wenig=lage({aG:3,dG:100,aPerf:-.5*3,dPerf:0}), viel=lage({aG:30,dG:100,aPerf:-.5*30,dPerf:0});
  const mehrVorne=lage({aG:60,dG:40,aPerf:0,dPerf:0}).wert>lage({aG:40,dG:60,aPerf:0,dPerf:0}).wert;
  const besserVorne=lage({aG:50,dG:50,aPerf:.1*50,dPerf:0}).wert>lage({aG:50,dG:50,aPerf:0,dPerf:0}).wert;
  // die Aufstellung zählt weniger, je mehr Partien beide Seiten haben:
  // dasselbe Verhältnis 3 zu 7, einmal aus 10, einmal aus 100 Partien
  const mengeKlein=lage({aG:3,dG:7,aPerf:0,dPerf:0}), mengeGross=lage({aG:30,dG:70,aPerf:0,dPerf:0});
  // vorne zehn Prozentpunkte besser bei 50:50 wiegt mehr als 75 % der
  // Partien vorne ohne jeden Unterschied
  const leistung=lage({aG:50,dG:50,aPerf:.1*50,dPerf:0,aTor:.1*50,dTor:0}).wert;
  const menge=lage({aG:75,dG:25,aPerf:0,dPerf:0,aTor:0,dTor:0}).wert;
  // Sieg und Torverhältnis zählen je zur Hälfte
  const nurTore=lage({aG:50,dG:50,aPerf:0,dPerf:0,aTor:.1*50,dTor:0}).wert;
  const nurSiege=lage({aG:50,dG:50,aPerf:.1*50,dPerf:0,aTor:0,dTor:0}).wert;
  const tor=[posTorLeistung(10,6,.75),posTorLeistung(9,10,.5),posTorLeistung(2,10,.5)];
  // die stärkere Rolle aus der Leistung gegen die Erwartung, nicht aus der Siegquote
  const staerker=[lage({aG:20,aW:12,dG:20,dW:10,aPerf:-.05*20,dPerf:.1*20}).staerker,
    lage({aG:40,dG:40,aPerf:.01*40,dPerf:0}).staerker, lage({aG:0,dG:40,dPerf:.2*40}).staerker];
  // die schwächere Seite bis 10 %, die stärkere halb so viel, bis 5 %; mit
  // dem vollen Regler stoßen die klaren Profile an beide Grenzen
  const seiten=sw=>players.map(p=>{const l=positionsLage(posPerfFrom(p.id,matches));
    const f=[posFactor(l,'atk',sw),posFactor(l,'def',sw)];
    return {f, schwach:Math.max(...f)-1, stark:1-Math.min(...f)};});
  const voll=seiten(1), sechs=seiten(.6);
  const hl=positionsLage(posPerfFrom(${JSON.stringify(ids[2])},matches));
  // die Höhe folgt der Klarheit der Einstufung und nicht dem Anteil der
  // Partien: dasselbe Profil aus 50:50 und aus 90:10 gibt denselben Faktor,
  // und ein klarerer Stürmer (78 %) trägt mehr als ein weniger klarer
  // Verteidiger (72 %)
  const bau=(wert,anteil)=>({wert,anteil,aG:anteil*100,dG:(1-anteil)*100});
  const anteilEgal=posFactor(bau(.3,.5),'def',.6)===posFactor(bau(.3,.1),'def',.6)
    && posFactor(bau(.3,.5),'atk',.6)===posFactor(bau(.3,.1),'atk',.6);
  const klarer=[1-posFactor(bau(.78,.68),'atk',.6), 1-posFactor(bau(.28,.47),'def',.6)];
  const mitte=[posFactor(bau(.5,.5),'atk',.6), posFactor(bau(.5,.5),'def',.6)];
  return {henry:{wert:henry.wert,anteil:henry.anteil,kl:posClassify(henry.wert).label},
    gleich:gleich.wert, gleichSoll:1/(1+Math.pow(188/16,1-15/30*.75)), wenig:wenig.rA, viel:viel.rA, mehrVorne, besserVorne,
    mengeKlein:mengeKlein.wert, mengeGross:mengeGross.wert, leistung, menge, nurTore, nurSiege, tor, staerker,
    unten:Math.min(...voll.map(x=>Math.min(...x.f))), oben:Math.max(...voll.map(x=>Math.max(...x.f))),
    halb:Math.max(...voll.concat(sechs).map(x=>Math.abs(x.stark-x.schwach/2))),
    henryElo:[posFactor(hl,'def',.6),posFactor(hl,'atk',.6)], anteilEgal, klarer, mitte,
    profil:players.every(p=>atkStrength(p.id)===positionsLage(posPerfFrom(p.id,matches)).wert)};
})()`);
ok(profil.henry.kl==='Reiner Verteidiger' && profil.henry.wert<profil.henry.anteil,
  'Henry steht als Reiner Verteidiger, unter dem Anteil seiner Sturmpartien, weil er vorne schwächer ist: '+JSON.stringify(profil.henry));
// Die Einblicke messen jeden gegen sich selbst [§C44]. Die Rollen-Landkarte
// trug den Wert der Positions-Rangliste vorn gegen hinten auf und war eine
// Diagonale der Stärke: die Schwachen standen „auf beiden unter der Mitte".
// Jetzt steht jeder rechts, wenn er meist im Sturm steht, und oben, wenn er
// dort gegen den eigenen Schnitt stärker ist. Das Netz der Duos färbte nach
// der rohen Siegquote, und zwei schwächere Spieler waren zusammen immer rot;
// jetzt zählt Sieg und Torverhältnis gegen die Erwartung, zum Schnitt
// gezogen. Gerechnet wird hier unabhängig vom Einblick.
const einblick=K(`(() => {
  const html=_einblickRollen();
  const faces=[...html.matchAll(/class="rk-p" data-detail="([^"]+)" style="left:([0-9.]+)%;top:([0-9.]+)%/g)].map(m=>({id:m[1],x:+m[2],y:+m[3]}));
  const falsch=faces.filter(f=>{const l=positionsLage(posPerfFrom(f.id,matches));
    return (f.x>=50)!==(l.anteil>=.5) || (l.staerker==='atk' && f.y>=50) || (l.staerker==='def' && f.y<=50);}).map(f=>pname(f.id));
  const net=_einblickNetz();
  const cls=[...net.matchAll(/class="netz-l ([a-z])"/g)].map(m=>m[1]);
  const teams=[...net.matchAll(/class="netz-t" data-team="([^"]+)"/g)].map(m=>m[1]);
  const soll=teams.map(k=>{const [x,y]=k.split('|');let s=0,g=0;
    matches.forEach(m=>{const onA=[m.a1,m.a2].includes(x)&&[m.a1,m.a2].includes(y), onB=[m.b1,m.b2].includes(x)&&[m.b1,m.b2].includes(y);
      if(!onA&&!onB) return; const exp=onA?m.exp_a:1-m.exp_a, won=(m.winner==='A')===onA;
      s+=((won?1:0)-exp+posTorLeistung(onA?m.score_a:m.score_b,onA?m.score_b:m.score_a,exp))/2; g++;});
    const v=s/(g+POS_SCHRUMPF); return v>.03?'w':v<-.03?'l':'m';});
  return {gesichter:faces.length, falsch, netz:cls.join(''), soll:soll.join(''), uhr:/Uhrzeigersinn/.test(net)};
})()`);
ok(einblick.gesichter>=10 && einblick.falsch.length===0,
  'Die Rollen-Landkarte setzt jeden nach dem Positionsprofil: rechts, wer meist im Sturm steht, oben, wer dort stärker ist: '+JSON.stringify(einblick.falsch));
ok(einblick.netz.length>0 && einblick.netz===einblick.soll && !einblick.uhr,
  'Das Netz der Duos färbt nach Sieg und Torverhältnis gegen die Erwartung, nicht nach der Siegquote: '+einblick.netz+' / '+einblick.soll);
ok(Math.abs(profil.gleich-profil.gleichSoll)<1e-12,
  'Gleiche Leistung je Partie auf beiden Seiten lässt nur die Aufstellung übrig, gewogen nach den Partien auf der selteneren Seite: '+profil.gleich);
ok(profil.wenig>profil.viel && profil.wenig<0,
  'Drei schwache Sturmpartien zählen weniger als dreißig mit derselben Leistung: '+profil.wenig+' gegen '+profil.viel);
ok(profil.mehrVorne && profil.besserVorne, 'Mehr Partien vorne und bessere Leistung vorne heben das Profil');
ok(profil.mengeKlein<profil.mengeGross && profil.mengeGross<.5,
  'Die Aufstellung zählt weniger, je mehr Partien beide Seiten haben (3 zu 7 gegen 30 zu 70): '+profil.mengeKlein+' gegen '+profil.mengeGross);
ok(profil.leistung>profil.menge && profil.menge>.5,
  'Zehn Prozentpunkte besser vorne bei 50:50 wiegen mehr als drei Viertel der Partien vorne ohne Unterschied: '+profil.leistung+' gegen '+profil.menge);
ok(Math.abs(profil.nurTore-profil.nurSiege)<1e-12 && profil.nurTore>.5
  && Math.abs(profil.tor[0])<1e-12 && Math.abs(profil.tor[1]+1/19)<1e-12 && Math.abs(profil.tor[2]+2/3)<1e-12,
  'Sieg und Torverhältnis gegen die Erwartung zählen je zur Hälfte; ein 10:6 bei 75 % Siegchance ist genau die Erwartung, ein 9:10 bei 50 % fast: '
  +JSON.stringify({nurTore:profil.nurTore,nurSiege:profil.nurSiege,tor:profil.tor}));
ok(profil.staerker.join()==='def,beide,beide',
  'Die stärkere Rolle sagt die Leistung gegen die Erwartung, gleichauf bis drei Prozentpunkte, ohne Partien keine: '+profil.staerker.join());
ok(Math.abs(profil.unten-.95)<1e-12 && Math.abs(profil.oben-1.1)<1e-12 && profil.halb<1e-12,
  'Die schwächere Seite reicht bis 10 %, die stärkere halb so weit, bis 5 %, auch mit dem vollen Regler: '
  +profil.unten+' bis '+profil.oben+', Abweichung von der Hälfte '+profil.halb);
ok(Math.abs(profil.henryElo[1]-1.1)<1e-12 && Math.abs(profil.henryElo[0]-.95)<1e-12,
  'Henry bekommt vorne die vollen 10 %, und hinten dämpft ein Sieg um 5 % und eine Niederlage kostet 5 % mehr: '
  +JSON.stringify(profil.henryElo));
ok(profil.anteilEgal && profil.klarer[0]>profil.klarer[1] && profil.klarer[1]>0 && profil.mitte.join()==='1,1',
  'Die Höhe folgt der Klarheit der Einstufung, nicht dem Anteil der Partien; bei 50 % zählt keine Seite anders: '
  +JSON.stringify({klarer:profil.klarer,mitte:profil.mitte}));
ok(profil.profil, 'Profil und Stärke für das Durchwechseln sind dieselbe Zahl');
// Der Elo-Abstand zu Gegnern und Mitspieler, den das Blatt der Einstufung
// zeigt, nachgerechnet aus dem Stand vor jeder Sturmpartie von Henry.
const abstand=K(`(() => {
  const id=${JSON.stringify(ids[2])}, vor=new Map(getGlobalSim().history.map(h=>[h.matchId,h.eloBefore]));
  let n=0, geg=0, mit=0;
  matches.forEach(m=>{
    const slot=[['a1','a2','b1','b2'],['a2','a1','b1','b2'],['b1','b2','a1','a2'],['b2','b1','a1','a2']].find(x=>m[x[0]]===id);
    if(!slot||m[slot[0]+'_pos']!=='atk') return;
    const e=vor.get(m.id); n++;
    geg+=(e[m[slot[2]]]+e[m[slot[3]]])/2-e[id]; mit+=e[m[slot[1]]]-e[id];
  });
  const t=posPerfFrom(id,matches);
  return {n, geg:t.aGegAvg, gegSoll:geg/n, mit:t.aMitAvg, mitSoll:mit/n};
})()`);
ok(abstand.n>10 && Math.abs(abstand.geg-abstand.gegSoll)<1e-9 && Math.abs(abstand.mit-abstand.mitSoll)<1e-9,
  'Der Elo-Abstand zu Gegnern und Mitspieler je Position kommt aus dem Stand vor jeder Partie: '+JSON.stringify(abstand));
// Die Elo-Rechnung liest dieselbe Lage wie das Profil, aus den Partien vor
// der Partie. Dort stand eine eigene Kopie der alten Formel.
const eloLage=K(`(() => {
  players=Array.from({length:4},(_,i)=>({id:'e'+i,name:'Elo '+i,hidden:false,elo:0,atk:.5}));
  cfg={...window.__cfgBasis};
  const t0=Date.UTC(2026,7,3,18,0), vorher=[];
  for(let i=0;i<9;i++) vorher.push({...window.__partie,id:'ev'+i,a1:'e0',a2:'e1',b1:'e2',b2:'e3',
    a1_pos:i%3?'atk':'def',a2_pos:i%3?'def':'atk',winner:i%4?'A':'B',score_a:i%4?10:6,score_b:i%4?7:10,
    created_at:new Date(t0+i*6e5).toISOString(),deltas:{}});
  const h=simulateEloWithSliders(vorher).history;
  vorher.forEach((m,i)=>m.exp_a=h[i].expA);
  const letzte={...window.__partie,id:'ez',a1:'e0',a2:'e1',b1:'e2',b2:'e3',a1_pos:'def',a2_pos:'atk',
    created_at:new Date(t0+20*6e5).toISOString(),deltas:{}};
  const bd=simulateEloWithSliders(vorher.concat(letzte)).history[9].breakdowns.e0;
  const l=positionsLage(posPerfFrom('e0',vorher));
  // dazu das andere Team: wer verliert, trägt den Faktor gespiegelt — auf
  // der schwächeren Seite so viel Schutz, wie ein Sieg dort Bonus brächte
  const alle=simulateEloWithSliders(vorher.concat(letzte)).history[9].breakdowns;
  const spiegel=Object.values(alle).every(x=>Math.abs(x.posMult-(x.won?x.posFactor:2-x.posFactor))<1e-12)
    && Object.values(alle).some(x=>!x.won && x.posFactor!==1);
  return {wert:bd.posStrength, soll:l.wert, faktor:bd.posFactor, sollFaktor:posFactor(l,'def',cfg.pos_swing), spiegel};
})()`);
ok(eloLage.spiegel, 'Nach einer Niederlage gilt der Faktor gespiegelt: Schutz auf der schwächeren Seite, Abzug auf der stärkeren');
ok(Math.abs(eloLage.wert-eloLage.soll)<1e-12 && Math.abs(eloLage.faktor-eloLage.sollFaktor)<1e-12,
  'Die Elo-Rechnung nimmt das Positionsprofil aus den Partien davor, mit derselben Lage und demselben Bonus: '+JSON.stringify(eloLage));
// Eine Partie in der letzten Sekunde des Monats gehört ihm ganz: `seasonOf`
// ordnete sie dem Mai zu, aber `seasonEnd` war 23:59:59,000, und jeder
// Filter bis zum Monatsende — die Partien des Monats, der Schnitt eines
// abgeschlossenen Monats — verlor sie. Der Mai hatte dann keine Partie, und
// der Juni auch nicht.
const randMonat=K(`(() => {
  players=Array.from({length:4},(_,i)=>({id:'r'+i,name:'Rand '+i,hidden:false,elo:0,atk:.5}));
  const t=new Date(2026,4,31,23,59,59,500).toISOString();
  matches=[{...window.__partie,id:'rand',a1:'r0',a2:'r1',b1:'r2',b2:'r3',created_at:t,deltas:{r0:10,r1:10,r2:-10,r3:-10}}];
  seasons=[];cfg={...window.__cfgBasis};invalidateCache();
  return {monat:seasonOf(t).id, drin:matchesInSeason('2026-05').length, juni:matchesInSeason('2026-06').length,
    schnitt:_partienBis(seasonEnd('2026-05').getTime()).length,
    erster:seasonEnd('2026-05').getTime()+1===new Date(2026,5,1).getTime()};
})()`);
ok(randMonat.monat==='2026-05'&&randMonat.drin===1&&randMonat.juni===0&&randMonat.schnitt===1&&randMonat.erster,
  'Eine Partie in der letzten Sekunde des Monats zählt zu ihm, und eine Millisekunde nach seinem Ende ist der Erste: '+JSON.stringify(randMonat));
// Der Saisonverlauf rechnet jede Saison, in der gespielt wurde, die neueste
// zuerst; die echten Partien reichen über weniger Monate, deshalb hier
// sieben mit je einer Partie am Monatsersten. Dass das Profil sie alle zeigt
// und nicht die letzten fünf, prüft tests/blatt.
const verlauf=K(`(() => {
  players=Array.from({length:4},(_,i)=>({id:'s'+i,name:'Saison '+i,hidden:false,elo:0,atk:.5}));
  const jetzt=new Date();
  matches=Array.from({length:7},(_,k)=>({...window.__partie,id:'v'+k,a1:'s0',a2:'s1',b1:'s2',b2:'s3',
    created_at:new Date(jetzt.getFullYear(),jetzt.getMonth()-6+k,1,0,30).toISOString(),
    deltas:{s0:20,s1:20,s2:-20,s3:-20}}));
  seasons=[];cfg={...window.__cfgBasis};invalidateCache();
  const h=computeSeasonHistory('s0');
  return {n:h.length,absteigend:h.every((x,i)=>!i||h[i-1].id>x.id),neueste:!!h[0]&&h[0].id===currentSeason().id};
})()`);
ok(verlauf.n===7&&verlauf.absteigend&&verlauf.neueste,'Der Saisonverlauf zeigt jede Saison mit Partien, die neueste zuerst: '+JSON.stringify(verlauf));
// Was einen ganzen Tag beschreibt, gilt erst, wenn der Tag zu ist. Am 19.10.
// stand „Unschlagbar" für Leon um 14:26 nach dem dritten Sieg im Feed, mit
// Karte und Hinweis, obwohl der Tag noch lief; Comeback-Tag, Zusammenbruch,
// Schwarzer Tag und der Spieler des Tages zählten ebenso vor dem Abend.
// Gespielt wird drei Siege bis 13 Uhr und — im zweiten Fall — eine
// Niederlage um 17 Uhr.
const tag=(uhr,jetzt,mitPleite)=>{
  setNow(Date.UTC(2026,9,19,uhr[0],uhr[1]));
  return K(`(() => {
    players=Array.from({length:5},(_,i)=>({id:'t'+i,name:'Tag '+i,hidden:false,elo:0,atk:.5}));
    const p=(id,h,m,a)=>({...window.__partie,id,a1:'t0',a2:'t1',b1:'t2',b2:'t3',
      created_at:new Date(Date.UTC(2026,9,19,h,m)).toISOString(),winner:a?'A':'B',
      score_a:a?10:4,score_b:a?4:10,deltas:{t0:a?20:-20,t1:a?20:-20,t2:a?-20:20,t3:a?-20:20}});
    matches=[p('t1',12,0,1),p('t2',12,30,1),p('t3',13,0,1)].concat(${mitPleite} ? [p('t4',17,0,0)] : []);
    seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const ev=Object.entries(getBadgeEarnedCache()).flatMap(([mid,l])=>l.map(e=>({mid,pid:e.playerId,b:e.badge.id,ende:e.meta&&e.meta.tagEnde})));
    const n=(pid,b)=>(computeBadges(pid).find(x=>x.id===b)||{}).count||0;
    // Wo Unschlagbar steht: eine eigene Karte, die Karte einer Partie oder —
    // seit der Schluss des Tages seine Ehrung hat — die Ehrung des Tages
    // unter dem Spieler des Tages [§11.6f]. Dort stand es sonst ein zweites
    // Mal.
    let karte='';
    try { const l=_buildStories(), s=l.find(x=>(x.dataRef||{}).badgeId==='unbeatable');
      const t=l.find(x=>(x.dataRef||{}).type==='ehrung'&&x.dataRef.periode==='tag'&&(x.dataRef.spieler||[]).some(y=>y.posten.some(q=>q.id==='unbeatable')));
      const k=[];
      if(s) k.push(new Date(s.when).toISOString().slice(11,16)+(s.dataRef.matchId?' an der Partie':' eigene Karte'));
      if(t) k.push(new Date(t.when).toISOString().slice(11,16)+' Ehrung des Tages');
      karte=k.join(', '); } catch(e){ karte='Fehler '+e.message; }
    return {karte,unschlagbar:n('t0','unbeatable'),schwarz:n('t2','black_day'),zusammenbruch:n('t0','crash_day'),
      comeback:n('t2','comeback_day'),potd:n('t0','potd'),
      ev:ev.filter(e=>['unbeatable','black_day','crash_day','comeback_day'].includes(e.b)).map(e=>e.pid+':'+e.b+'@'+e.mid+(e.ende?'/'+e.ende:'')).sort().join(' ')};
  })()`);
};
const mittag=tag([14,26],0,false), abend=tag([23,59],0,false), pleite=tag([23,59],0,true), pleiteMittag=tag([17,30],0,true);
ok(mittag.unschlagbar===0&&mittag.schwarz===0&&mittag.potd===0&&mittag.ev==='',
  'Um 14:26 ist kein Tag zu: weder Unschlagbar noch Schwarzer Tag noch Spieler des Tages, und keine Vergabe: '+JSON.stringify(mittag));
ok(abend.unschlagbar===1&&abend.schwarz===1&&abend.potd===1&&abend.karte==='23:59 Ehrung des Tages'
  &&abend.ev==='t0:unbeatable@t3/2026-10-19 t1:unbeatable@t3/2026-10-19 t2:black_day@t3/2026-10-19 t3:black_day@t3/2026-10-19',
  'Um 23:59 gilt der Tag, an der letzten Partie, und Unschlagbar steht einmal, am Tagesende in der Ehrung des Tages statt in der Karte einer Partie: '+JSON.stringify(abend));
ok(pleiteMittag.zusammenbruch===0&&pleiteMittag.comeback===0&&pleiteMittag.ev==='',
  'Nach einer Niederlage um 17 Uhr ist der Tag noch nicht „mit einer Niederlage beendet": '+JSON.stringify(pleiteMittag));
ok(pleite.unschlagbar===0&&pleite.schwarz===0&&pleite.zusammenbruch===1&&pleite.comeback===1
  &&pleite.ev==='t0:crash_day@t4/2026-10-19 t1:crash_day@t4/2026-10-19 t2:comeback_day@t4/2026-10-19 t3:comeback_day@t4/2026-10-19',
  'Mit der Niederlage am Abend ist der Tag nicht unschlagbar, sondern ein Zusammenbruch, und für die Gegner ein Comeback-Tag: '+JSON.stringify(pleite));
// ── Jede volle Strecke zählt [§7.3] ──────────────────────────────────
// Wer sechs Saisons in Folge unter den Top 3 steht, holt Untouchable
// zweimal; das galt nur für einen Teil der Serien. Zehn Siege in Folge waren
// eine 5er Serie, zehn Niederlagen gegen denselben Gegner ein Angstgegner,
// und das Blatt zählte über das Ziel hinaus („10 · erreicht"). Der Zähler
// im Profil und der Auslöser je Partie geben überall dieselbe Zahl.
setNow(Date.UTC(2026,8,28,20,0));
const strecken=K(`(() => {
  const _m=matches,_p=players,_s=seasons,_r=getSeasonRankingsCache,_d=countDayWins,_w=countPeriodWins;
  const ids=['streak5','streak10','streak15','streak20','losing5','krimi','krimi_loser','nerves_of_steel','repeat_score','mr_perfect','mr_disaster','nemesis'];
  players=Array.from({length:5},(_,i)=>({id:'t'+i,name:'Serie '+i,hidden:false,elo:0,atk:.5}));
  const ungleich=[];
  const spiel=folge=>{
    matches=folge.map((f,i)=>({...window.__partie,id:'s'+i,a1:f[2]||'t0',a2:f[3]||'t1',b1:'t2',b2:'t3',created_at:f[4]||new Date(Date.UTC(2026,8,1+Math.floor(i/4),10,i%4*10)).toISOString(),winner:f[0]>f[1]?'A':'B',score_a:f[0],score_b:f[1],deltas:{}}));
    seasons=[];invalidateCache();
    const ev={};Object.values(getBadgeEarnedCache()).flat().forEach(e=>{const s=e.playerId+' '+e.badge.id;ev[s]=(ev[s]||0)+1;});
    const n=(pid,id)=>BADGES.find(b=>b.id===id).count(pid,matches);
    ids.forEach(id=>players.forEach(p=>{if(n(p.id,id)!==(ev[p.id+' '+id]||0)) ungleich.push(folge.length+'× '+folge[0].slice(0,2).join(':')+' '+p.id+' '+id+' '+n(p.id,id)+'≠'+(ev[p.id+' '+id]||0));}));
    return n;
  };
  const oft=(f,n)=>Array.from({length:n},()=>f);
  const blatt=(id,pid)=>_badgeStreakSectionHtml(id,pid,'rare').replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').trim();
  const out={};
  try {
    let n=spiel(oft([10,5],10));
    out.zehn=['streak5','streak10','streak15'].map(id=>n('t0',id)).concat(n('t2','losing5'),n('t2','nemesis'));
    out.zehnBlatt=blatt('streak5','t0');
    out.gegner=Object.values(getBadgeEarnedCache()).flat().filter(e=>e.badge.id==='nemesis'&&e.playerId==='t2').map(e=>(e.meta||{}).n);
    n=spiel([...oft([10,5],7),[9,10],...oft([10,5],5)]);
    out.bruch=['streak5','streak10'].map(id=>n('t0',id));
    n=spiel(oft([10,5],7));out.siebenBlatt=blatt('streak5','t0');out.angstBlatt=blatt('nemesis','t2');
    n=spiel(oft([9,10],6));out.knapp=n('t0','krimi_loser');
    n=spiel(oft([10,0],6));out.null=[n('t0','mr_perfect'),n('t2','mr_disaster')];
    n=spiel(oft([10,0],7));out.nullBlatt=blatt('mr_perfect','t0');
    // Zehn Spieltage, an jedem gewinnt t0 vier Partien, eine davon mit t4: kein Gleichstand.
    n=spiel(Array.from({length:10},(_,t)=>[0,1,2,3].map(j=>[...[10,5],'t0',j===3?'t4':'t1',new Date(Date.UTC(2026,8,7+t,10,j*10)).toISOString()])).flat());
    out.tage=[n('t0','allwetter'),n('t0','godly_streak'),_badgeStreakState('allwetter','t0').weekdays.size,_badgeStreakState('godly_streak','t0').cur,badgeEinmalig('allwetter')];
    const top=folge=>{getSeasonRankingsCache=()=>Object.fromEntries([...folge].map((x,i)=>['2025-'+String(i+1).padStart(2,'0'),{top3:new Set(x==='x'?['t0']:[])}]));
      return [countUntouchable('t0'),_badgeStreakState('untouchable','t0').cur];};
    out.top3=['xx','xxx','xxxxxx','xxxxxxxx','xxxx-xx'].map(top);
    getSeasonRankingsCache=_r;
    const sammler=(d,w)=>{countDayWins=()=>d;countPeriodWins=()=>w;return countAwardCollector('t0',matches);};
    out.sammler=[[10,4],[10,3],[14,9],[4,9]].map(x=>sammler(...x));
  } finally { getSeasonRankingsCache=_r;countDayWins=_d;countPeriodWins=_w;matches=_m;players=_p;seasons=_s;invalidateCache(); }
  out.ungleich=ungleich;
  return out;
})()`);
ok(strecken.zehn.join()==='2,1,0,2,2'&&strecken.bruch.join()==='2,0'&&strecken.knapp===2&&strecken.null.join()==='2,2',
  'Zehn Siege in Folge sind zweimal die 5er Serie, einmal die 10er, für die Gegner zweimal Talfahrt und Angstgegner; sechs knappe Niederlagen und sechs 10:0 zählen zweimal: '+JSON.stringify([strecken.zehn,strecken.bruch,strecken.knapp,strecken.null]));
ok(!strecken.ungleich.length&&strecken.gegner.join()==='5,10',
  'Jede Vergabe im Verlauf steht auch im Profil, und der Angstgegner nennt die ganze Reihe: '+(strecken.ungleich.slice(0,4).join(' · ')||strecken.gegner.join(', ')));
ok(strecken.top3.map(x=>x.join('/')).join(' ')==='0/2 1/0 2/0 2/2 1/2'&&strecken.sammler.join()==='2,1,2,0'&&strecken.tage.join()==='2,3,0,1,false',
  'Sechs Saisons in Folge unter den Top 3 sind zweimal Untouchable, zehn Tage und vier Wochen zweimal Award-Sammler, eine zweite Runde Wochentage ein zweites Allwetter: '+JSON.stringify([strecken.top3,strecken.sammler,strecken.tage]));
ok(/ 0 \/ 5 .*Die Serie steht bei 10, alle sind schon gezählt\./.test(strecken.zehnBlatt)&&/ 2 \/ 5 .*Die Serie steht bei 7, 5 davon sind schon gezählt\./.test(strecken.siebenBlatt)
  &&/Niederlagen in Folge gegen Serie [01] /.test(strecken.angstBlatt)&&/^Aktuelle Saison .*In dieser Saison sind es 7, 6 davon sind schon gezählt\./.test(strecken.nullBlatt),
  'Das Blatt beginnt nach jeder vollen Strecke neu und sagt, was schon gezählt ist: '+strecken.siebenBlatt+' | '+strecken.nullBlatt);
// Dieselbe Regel in Liga-Rekorden und Monatschronik: „Der makellose Tag",
// „Der Tagesabschluss", „Der Schlussstrich" und die Tagesquoten fragen nach
// dem ganzen Tag. Ein Vortag mit 22 Partien im Wechsel, dann acht Siege bis
// 13:30, gefragt um 14:26 und um 23:59. Davor zwanzig Partien im August
// ohne t0, damit die Liga über dem Tor der Rekorde steht (CHRON_MIN_GAMES
// Partien der Liga) und t0 trotzdem nur die eigenen hat.
const tagesRekord=(uhr)=>{
  setNow(Date.UTC(2026,9,19,uhr[0],uhr[1]));
  return K(`(() => {
    players=Array.from({length:5},(_,i)=>({id:'t'+i,name:'Tag '+i,hidden:false,elo:0,atk:.5}));
    const p=(id,tag,min,a)=>({...window.__partie,id,a1:'t0',a2:'t1',b1:'t2',b2:'t3',
      created_at:new Date(Date.UTC(2026,9,tag,10,min)).toISOString(),winner:a?'A':'B',
      score_a:a?10:4,score_b:a?4:10,deltas:{t0:a?20:-20,t1:a?20:-20,t2:a?-20:20,t3:a?-20:20}});
    const vorher=Array.from({length:20},(_,i)=>({...p('a'+i,18,i,i%2===0),a1:'t4',
      created_at:new Date(Date.UTC(2026,7,10,10,i)).toISOString(),deltas:{}}));
    matches=vorher.concat(Array.from({length:22},(_,i)=>p('v'+i,18,i*20,i%2===0)))
      .concat(Array.from({length:8},(_,i)=>p('r'+i,19,i*30,true)));
    seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const r=_chronicleCtx().P.t0||{}, m=_seasonTitleCtx('2026-10').P.t0||{};
    return {makellos:r.perfDays||0, abschluss:r.sbN||0, schluss:m.lastG||0, besterTag:m.bestPerfTag||0, tage:m.tagN||0};
  })()`);
};
const rekMittag=tagesRekord([14,26]), rekAbend=tagesRekord([23,59]);
ok(rekMittag.makellos===0&&rekMittag.abschluss===1&&rekMittag.schluss===1&&rekMittag.besterTag===0&&rekMittag.tage===1,
  'Um 14:26 zählt nur der Vortag in Rekorden und Chroniken, die nach dem ganzen Tag fragen: '+JSON.stringify(rekMittag));
ok(rekAbend.makellos===1&&rekAbend.abschluss===2&&rekAbend.schluss===2&&rekAbend.besterTag===8&&rekAbend.tage===2,
  'Um 23:59 zählt der Tag überall mit: '+JSON.stringify(rekAbend));
// Die Ehrung [§11.6f]: der Tag hat eine, und sie ist Teil des Spielers des
// Tages um 23:59, mit allem, was der Tag vergab. Es gab eine Ehrung je
// Runde, zwei Stunden nach ihrer letzten Partie: 13:02 und 15:30 ergaben
// zwei Karten (um 15:02 und um 18:50), und mit dem Spieler des Tages
// standen drei untereinander, jede mit einem Teil des Tages. Was die Karte
// des Tages an Prestige nennt, ist das Prestige der Auszeichnungen in der
// Laufbahn.
const ehrung=(zeiten,uhr)=>{
  setNow(Date.UTC(2026,9,19,uhr[0],uhr[1]));
  return K(`(() => {
    players=Array.from({length:5},(_,i)=>({id:'t'+i,name:'Tag '+i,hidden:false,elo:0,atk:.5}));
    matches=${JSON.stringify(zeiten)}.map((z,i)=>({...window.__partie,id:'e'+i,a1:'t0',a2:'t1',b1:'t2',b2:'t3',
      created_at:new Date(Date.UTC(2026,9,19,z[0],z[1])).toISOString(),winner:'A',
      score_a:10,score_b:i%2?9:4,deltas:{t0:20,t1:20,t2:-20,t3:-20}}));
    seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const l=_buildStories();
    const tag=l.find(s=>(s.dataRef||{}).type==='potd');
    const eh=l.find(s=>(s.dataRef||{}).type==='ehrung'&&s.dataRef.periode==='tag');
    const bMap=getBadgeEarnedCache();
    const ausPartien=matches.reduce((n,m)=>n+(bMap[m.id]||[]).filter(e=>auszeichnungsPunkte(e.badge.id,1)>0).length,0);
    const sp=eh?eh.dataRef.spieler:[];
    const summe=pid=>((sp.find(x=>x.pid===pid)||{}).summe||0);
    return {ehrungen:l.filter(s=>(s.dataRef||{}).type==='ehrung').map(s=>s.id),
      tag:tag?new Date(tag.when).toISOString().slice(11,16):'', eh:eh?new Date(eh.when).toISOString().slice(11,16):'',
      genannt:sp.reduce((n,x)=>n+x.posten.reduce((m,q)=>m+q.mal,0),0), ausPartien,
      schluss:sp.some(x=>x.posten.some(q=>q.id==='potd')),
      prestige:['t0','t2'].map(pid=>[Math.round(summe(pid)),Math.round((prestigeOf(pid).teile||{}).auszeichnung||0)])};
  })()`);
};
const amNachmittag=ehrung([[13,2],[15,30],[16,50]],[19,0]);
const amSchluss=ehrung([[13,2],[15,30],[16,50]],[23,59]);
ok(!amNachmittag.ehrungen.length&&!amNachmittag.tag,
  'Vor dem Schluss des Tages steht keine Ehrung, auch nicht zwei Stunden nach einer Runde: '+JSON.stringify(amNachmittag));
ok(amSchluss.tag==='23:59'&&amSchluss.eh==='23:59'&&amSchluss.ehrungen.length===1&&amSchluss.schluss&&amSchluss.genannt>amSchluss.ausPartien&&amSchluss.ausPartien>0,
  'Um 23:59 trägt die eine Ehrung des Tages unter dem Spieler des Tages alles, was die Partien und der Schluss des Tages vergaben: '+JSON.stringify(amSchluss));
ok(amSchluss.prestige.every(([a,b])=>a>0&&Math.abs(a-b)<=1),
  'Was die Ehrung des Tages an Prestige nennt, ist das Prestige der Auszeichnungen in der Laufbahn: '+JSON.stringify(amSchluss.prestige));
// Tages- und Wochenkönig zählen den Anteil der eigenen Spieltage, nicht
// die Zahl der Titel [§C28]: wer an 4 von 6 Spieltagen der Beste war, steht
// vor dem, der es an 5 von 12 war.
setNow(Date.UTC(2026,9,19,12,0));
const koenige=K(`(() => {
  const ids=['a','b','q1','q2','q3','q4','o1','o2'];
  players=ids.map(id=>({id,name:'Spieler '+id,hidden:false,elo:0,atk:.5}));
  const ms=[]; let n=0;
  const tag=(pid,datum,sieg)=>{
    const runden=sieg?4:1;
    for(let i=0;i<runden;i++){
      const mit='q'+(i+1), w=sieg;
      ms.push({...window.__partie,id:'k'+(n++),a1:pid,a2:mit,b1:'o1',b2:'o2',
        created_at:new Date(Date.UTC(2026,8,datum,10,i*20)).toISOString(),winner:w?'A':'B',
        score_a:w?10:4,score_b:w?4:10,deltas:{[pid]:w?20:-20,[mit]:w?20:-20,o1:w?-20:20,o2:w?-20:20}});
    }
  };
  [1,2,3,4,5,6].forEach((d,i)=>tag('a',d,i<4));
  [7,8,9,10,11,12,13,14,15,16,17,18].forEach((d,i)=>tag('b',d,i<5));
  matches=ms;seasons=[];cfg={...window.__cfgBasis};invalidateCache();
  const l=awardRankings('all').dayKingList.filter(x=>x.id==='a'||x.id==='b');
  return l.map(x=>x.id+':'+x.v+'/'+x.n);
})()`);
ok(koenige.join(' ')==='a:4/6 b:5/12',
  'Der Tageskönig ist, wer den größten Anteil seiner Spieltage gewann, nicht wer die meisten Titel sammelte: '+JSON.stringify(koenige));
// Der Wochenkönig hat keine Schwelle: a spielte nur in einer Woche und war
// in ihr Player of the Week. Mit drei Wochen als Schwelle stand der Award
// einer Saison bis in ihre vierte Woche leer, und das Blatt sagte „Keine
// Daten", obwohl die Liga längst Spieler der Woche hatte.
// Ebenso der Tageskönig: nach zwei Spieltagen hat a zwei von zwei, und mit
// fünf Spieltagen als Schwelle stand dort niemand.
const wochenKoenig=K(`(() => {
  const l=awListe('weekKing', awardRankings('all'));
  const _m=matches; matches=_m.filter(m=>new Date(m.created_at).getUTCDate()<=2); invalidateCache();
  const t=awListe('dayKing', awardRankings('all'));
  matches=_m; invalidateCache();
  return {liste:l.map(x=>x.id+':'+x.v+'/'+x.n), tag:t.map(x=>x.id+':'+x.v+'/'+x.n),
    satz:[AWARD_META.weekKing.why, AWARD_META.dayKing.why]};
})()`);
ok(wochenKoenig.liste.includes('a:1/1') && wochenKoenig.tag[0]==='a:2/2' && wochenKoenig.satz.every(t=>!/\bab \d/.test(t)),
  'Wochen- und Tageskönig zählen ab der ersten abgeschlossenen Woche, ihre Erklärungen nennen keine Schwelle: '+JSON.stringify(wochenKoenig));
// Dieselbe Sache hat einen Namen: der Feed sagte „Spieler des Tages", Profil
// und Awards „Player of the Day".
{
  const html=require('fs').readFileSync(require('./ziel.js'),'utf8');
  const fund=html.match(/Spieler des Tages|Spieler der Woche/gi)||[];
  ok(fund.length===0, 'Kein „Spieler des Tages" oder „Spieler der Woche" neben „Player of the Day/Week": '+JSON.stringify([...new Set(fund)]));
}
// Der Ring am Avatar trägt jeden Zustand, nicht nur den ersten [§13.7]:
// Player of the Week und Player of the Day, je Spieler aus SEINER letzten
// abgeschlossenen Woche und SEINEM letzten abgeschlossenen Spieltag mit
// eigenen Partien. Gezählt wurde der letzte Zeitraum der Liga: Leon war am
// 21.10. Spieler des Tages, an den drei Spieltagen danach spielte die Liga
// ohne ihn, und das Zeichen war weg. Hier gewinnt c die Woche 8 und den
// 23.02. und spielt danach nicht mehr — er trägt beides, obwohl b Woche 10
// und den 16.03. gewann. a gewann Woche 9 und den 02.03., verlor am 10.03.
// in Woche 10 und spielt heute: sein letzter Zeitraum ist Woche 10 und der
// 10.03., an dem niemand drei Siege holte — kein Zeichen. Die Wochen werden
// nach der Zeit verglichen: als Text steht „2027-W10" vor „2027-W9", und a
// trüge sonst die neunte weiter. Woche 8 und 9 haben je einen zweiten
// Spieltag der Liga ohne a, b und c: einen Player of the Week gibt es erst
// ab zwei Spieltagen [§C31], und mit einem Tag je Woche hätte c nichts zu
// tragen gehabt.
setNow(Date.UTC(2027,2,17,12,0));
const ringe=K(`(() => {
  const ids=['a','b','c','q1','q2','q3','q4','o1','o2'];
  players=ids.map(id=>({id,name:'Spieler '+id,hidden:false,elo:0,atk:.5}));
  const ms=[]; let n=0;
  const siege=(pid,tag,stunde,zahl,monat)=>{
    for(let i=0;i<zahl;i++){
      const mit='q'+(1+i%4);
      ms.push({...window.__partie,id:'r'+(n++),a1:pid,a2:mit,b1:'o1',b2:'o2',
        created_at:new Date(Date.UTC(2027,monat==null?2:monat,tag,stunde,i*15)).toISOString(),winner:'A',
        score_a:10,score_b:4,deltas:{[pid]:20,[mit]:20,o1:-20,o2:-20}});
    }
  };
  const nebentag=(tag,monat)=>ms.push({...window.__partie,id:'r'+(n++),a1:'q3',a2:'q4',b1:'o1',b2:'o2',
    created_at:new Date(Date.UTC(2027,monat,tag,18,0)).toISOString(),winner:'B',
    score_a:6,score_b:10,deltas:{q3:-20,q4:-20,o1:20,o2:20}});
  nebentag(22,1);        // Woche 8, der erste Spieltag
  siege('c',23,10,5,1);  // Woche 8, Spieltag 23.02., danach nie wieder
  nebentag(1,2);         // Woche 9, der erste Spieltag
  siege('a',2,10,5);     // Woche 9, Spieltag 02.03.
  siege('b',9,10,5);     // Woche 10, die letzte abgeschlossene
  ms.push({...window.__partie,id:'r'+(n++),a1:'b',a2:'q1',b1:'a',b2:'o1',   // a verliert am 10.03.
    created_at:new Date(Date.UTC(2027,2,10,10,0)).toISOString(),winner:'A',
    score_a:10,score_b:6,deltas:{b:20,q1:20,a:-20,o1:-20}});
  siege('b',16,10,3);    // Spieltag 16.03., zu
  siege('a',17,9,4);     // heute, noch offen
  matches=ms.sort((x,y)=>new Date(x.created_at)-new Date(y.created_at));
  seasons=[];cfg={...window.__cfgBasis};invalidateCache();
  const zeig=id=>avRingeOf(id).filter(r=>r.kind==='potw'||r.kind==='potd').map(r=>r.kind+':'+r.sub).join(',');
  const l=avRingeOf('b');
  return {a:zeig('a'),b:zeig('b'),c:zeig('c'),erster:(avRingOf('b')||{}).kind,alle:l.map(r=>r.kind).join(),
    geordnet:l.every((r,i)=>!i||l[i-1].prio>=r.prio)};
})()`);
ok(ringe.b==='potw:Woche 10,potd:Spieltag 16.03.'&&ringe.geordnet&&ringe.erster===ringe.alle.split(',')[0],
  'Der Ring trägt Woche und Tag zugleich, aus der letzten abgeschlossenen Woche und dem letzten abgeschlossenen Spieltag: '+JSON.stringify(ringe));
ok(ringe.c==='potw:Woche 8,potd:Spieltag 23.02.',
  'Wer danach nicht mehr spielte, trägt Woche und Tag seines letzten eigenen Zeitraums weiter: '+JSON.stringify(ringe));
ok(ringe.a==='',
  'Wer seinen letzten eigenen Zeitraum nicht gewann, trägt keinen älteren Sieg, auch nicht nach der Reihenfolge der Schlüssel: '+JSON.stringify(ringe));
// Mit den Jahren: eine Dauer in der Einheit, die man sagt, und eine lange
// Zahl mit Tausenderpunkt. Nach den Wochen kam keine Einheit mehr („nach
// 130 Wochen"), und die Fun Facts schrieben „82820 Tore".
const lang=JSON.parse(K(`JSON.stringify((() => {
  const T=864e5, s=ms=>{const x=_spSeit(ms);return x.n+' '+x.e+'|'+x.nom;};
  return {seit:[s(3*T),s(20*T),s(70*T),s(400*T),s(910*T),s(366*T*3)],
    zahl:[tausender('82820 Tore in 5152 Partien'),tausender('Im Schnitt 16,1 Tore, 123456,5 Punkte'),
      tausender('Die Liga sieht ein 10:8 zum 1.012. Mal'),tausender('Rang 2029, -12345 Elo, Spiel m12345'),
      tausender(tausender('100000'))]};
})())`));
ok(lang.seit.join()==='3 Tagen|Tage,3 Wochen|Wochen,2 Monaten|Monate,13 Monaten|Monate,2 Jahren|Jahre,3 Jahren|Jahre',
  'Eine lange Dauer steht in Monaten und Jahren, nicht in Wochen: '+lang.seit.join(' · '));
ok(lang.zahl.join(' · ')==='82.820 Tore in 5152 Partien · Im Schnitt 16,1 Tore, 123.456,5 Punkte · Die Liga sieht ein 10:8 zum 1.012. Mal · Rang 2029, -12.345 Elo, Spiel m12345 · 100.000',
  'Eine Zahl ab fünf Stellen trägt Tausenderpunkte, eine vierstellige, eine schon gegliederte und eine in einem Namen nicht: '+lang.zahl.join(' · '));
// Ein Tag in einem Satz trägt sein Jahr, wenn es nicht das laufende ist,
// und am Satzende genau einen Punkt: „am 15.03." stand sonst drei Jahre
// später da, und der Wochenrekord endete auf „21.06..".
setNow(new Date(2027,4,10,12).getTime());
const tage=JSON.parse(K(`JSON.stringify([datumFmt(new Date(2026,2,15),'tmx'),datumFmt(new Date(2027,2,15),'tmx'),
  tagImSatz(new Date(2026,2,15)),tagImSatz(new Date(2027,2,15))])`));
ok(tage.join(' ')==='15.03.26 15.03. 15.03.26. 15.03.',
  'Ein Tag aus einem anderen Jahr trägt das Jahr, am Satzende mit genau einem Punkt: '+tage.join(' · '));
// Eine neue Liga erfährt, ab wann es Rekorde gibt: vergeben wird ab
// CHRON_MIN_GAMES Partien der LIGA, und bis dahin sagen Erklärkarte, Leiste
// und Blatt, wie weit sie ist. Vorher stand das Tor je Spieler, und nirgends
// stand, ab wann sich der leere Reiter füllt.
const neueLiga=JSON.parse(K(`(()=>{const alt=matches,altP=players;
  players=Array.from({length:4},(_,i)=>({id:'p'+i,name:'Spieler '+i,hidden:false,elo:0,atk:.5}));
  matches=Array.from({length:12},(_,i)=>({...window.__partie,id:'n'+i,a1:'p0',a2:i<5?'p1':'p2',b1:'p3',b2:i<5?'p2':'p1',
    created_at:new Date(Date.now()-(20-i)*36e5).toISOString()}));invalidateCache();
  const r={karte:ERKLAERKARTEN.rekorde[2](),tor:rekordTor(),halter:Object.keys(chronicleHolders()).length,
    reiter:ligaRekordeHtml(true)};
  matches=alt;players=altP;invalidateCache();return JSON.stringify(r);})()`));
ok(/sobald die Liga <b>40 Partien<\/b> gespielt hat/.test(neueLiga.karte)&&neueLiga.tor.n===12&&neueLiga.tor.offen===false&&neueLiga.halter===0
  &&/Wer die Tafel hält/.test(neueLiga.reiter)&&/<b>12<\/b> gespielt/.test(neueLiga.reiter)&&/noch 28/.test(neueLiga.reiter),
  'Eine neue Liga liest, ab wie vielen Partien der Liga es Rekorde gibt und wie weit sie ist (12 von 40, keine vergeben)');
// Die Rekorde sind eröffnet: am Tag, an dem das Tor aufging, stand eine
// Sammelkarte mit Dutzenden Zeilen „Erstmals vergeben", und dass die Tafel
// erst jetzt gilt, sagte keine davon. Jetzt genau eine Breaking-Karte mit
// fester ID an der Partie, die das Tor öffnet; die Rekordmeldungen dieses
// Tages treten zurück. Eine Liga, deren Tor vor dem Fenster des Feeds
// aufging, bekommt sie nicht nachträglich.
const _TOR=JSON.parse(K('CHRON_MIN_GAMES'));
const _eroeffnung=(nachTagen,anzahl)=>{
  setNow(new Date(2026,7,10+nachTagen,20,0).getTime());
  return JSON.parse(K(`(()=>{const alt=matches,altP=players,altS=seasons;
    players=['p0','p1','p2','p3','p4'].map((id,i)=>({id,name:['Leon','Maxi','Julian','Henry','Jane'][i],hidden:false,elo:0,atk:.5}));seasons=[];
    matches=Array.from({length:${anzahl}},(_,i)=>({id:'q'+i,a1:i%3?'p0':'p2',a2:'p1',b1:i%3?'p2':'p0',b2:i>=CHRON_MIN_GAMES-2?'p4':'p3',
      a1_pos:'atk',a2_pos:'def',b1_pos:'atk',b2_pos:'def',score_a:10,score_b:i%8,winner:'A',exp_a:.5,
      created_at:new Date(2026,7,10,8,i).toISOString()}));
    invalidateCache();const sim=simulateEloWithSliders(matches);matches.forEach((m,i)=>{m.deltas=sim.history[i].deltas;});
    invalidateCache();_cache._stories=[];
    const st=_buildStories(),auf=st.filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet'),a=auf[0]||{},d=a.dataRef||{};
    const kons=_consolidateStories(st).filter(x=>(x.dataRef||{}).type==='rekorde_eroeffnet'
      ||(x.dataRef||{}).type==='sammel'&&(x.dataRef.teile||[]).some(t=>/^rekord_/.test(String(t.type||(t.dataRef||{}).type||''))));
    let karte='',blatt='',kopf='';
    try{karte=_newsCardHtmlM2(a,false,false,'');}catch(e){karte='FEHLER '+e.message;}
    try{blatt=_newsDetailMitte(a);kopf=(_ndEigenesBlatt(a)||{}).kopf||'';}catch(e){blatt='FEHLER '+e.message;}
    const r={n:auf.length,id:a.id,brk:auf.length?_isBreaking(a):false,wann:a.when?new Date(a.when).getMinutes():-1,
      title:a.title||'',desc:a.desc||'',vergeben:d.vergeben,liste:(d.rekorde||[]).length,
      vorn:(d.spitze||[])[0]?pname(d.spitze[0].pid):'',
      rekord:st.filter(x=>/^rekord_/.test(String((x.dataRef||{}).type||''))).length,kons:kons.map(x=>(x.dataRef||{}).type),
      karte:/class="nf-tor/.test(karte)&&(karte.match(/<i class="an"/g)||[]).length===CHRON_MIN_GAMES
        &&/class="rek-saeulen"/.test(karte)&&!/data-tplayer/.test(karte)&&/Partien der Liga/.test(karte),
      blatt:(blatt.match(/data-chron=/g)||[]).length,kopf:/nf-tor gross/.test(kopf)&&/data-tplayer/.test(kopf)};
    matches=alt;players=altP;seasons=altS;invalidateCache();_cache._stories=[];
    return JSON.stringify(r);})()`));
};
const _auf=_eroeffnung(0,_TOR+3),_aufVorher=_eroeffnung(0,_TOR-1),_aufSpaet=_eroeffnung(26,_TOR+3);
setNow(new Date(2027,4,10,12).getTime());
ok(_auf.n===1&&_auf.id==='rekorde_eroeffnet'&&_auf.brk&&_auf.wann===_TOR-1&&_auf.title==='Die Rekorde sind eröffnet',
  `Mit der ${_TOR}. Partie der Liga steht genau eine Breaking-Karte „Die Rekorde sind eröffnet", an dieser Partie (${_auf.n}, ${_auf.wann})`);
ok(_auf.rekord===0&&_auf.kons.length===1&&_auf.kons[0]==='rekorde_eroeffnet',
  `Die Rekordmeldungen des Eröffnungstags treten hinter die Eröffnung zurück (${_auf.rekord} Rekordkarten, ${_auf.kons.join(',')})`);
ok(_auf.vergeben>0&&_auf.vergeben===_auf.liste&&_auf.desc.startsWith('Mit der '+_TOR+'. Partie der Liga werden die Rekorde vergeben, und '+_auf.vergeben+' haben einen Halter.')
  &&_auf.desc.includes(_auf.vorn),
  `Der Text nennt die Zahl der vergebenen und wer die meisten hält (${_auf.desc})`);
ok(_auf.karte&&_auf.kopf&&_auf.blatt===_auf.liste,
  `Karte und Blatt zeigen das volle Tor, die Säulen der Halter und jeden vergebenen Rekord (${_auf.blatt} von ${_auf.liste})`);
ok(_aufVorher.n===0&&_aufSpaet.n===0,
  `Vor dem Tor und nach dem Fenster des Feeds gibt es die Karte nicht (${_aufVorher.n}, ${_aufSpaet.n})`);
// Die Bildauswahl im Profil: jede id und jedes Bild genau einmal, weil die
// Datenbank die id speichert und zwei gleiche Bilder nicht zu unterscheiden
// sind; mit dem Feld der Initialen volle Fünferreihen; kein Zeichen der App
// [§C41]; was nach den ersten 54 dazukam, ohne Verbindungszeichen, das auf
// älteren Telefonen in zwei Bilder zerfällt.
const avatare=JSON.parse(K(`JSON.stringify(AVATAR_OPTIONS)`));
const avFalsch=[];
if(new Set(avatare.map(a=>a.id)).size!==avatare.length)avFalsch.push('doppelte id');
if(new Set(avatare.map(a=>a.em)).size!==avatare.length)avFalsch.push('doppeltes Bild');
if((avatare.length+1)%5)avFalsch.push((avatare.length+1)+' Felder');
avatare.forEach((a,i)=>{
  if(/[\u{1F525}\u{2B50}\u{1F31F}\u{1F451}\u{1F3C6}]/u.test(a.em))avFalsch.push(a.id+' ist ein Zeichen der App');
  if(i>=54&&/‍/.test(a.em))avFalsch.push(a.id+' mit Verbindungszeichen');
});
ok(avatare.length>54&&!avFalsch.length,'Die Bildauswahl: '+avatare.length+' Bilder, jedes einmal, volle Reihen'+(avFalsch.length?' — '+avFalsch.join(', '):''));
// Die Monatschronik bis zur letzten Partie eines Tages ist vor und nach dem
// Schluss um 23:59 dieselbe: die Ewige Tafel rechnet bis dorthin und steht
// danach fest [§C33]. Gezählt wurden die Spieltage bis zum Stand, die
// Spieler des Tages und der Woche aber bis zur Uhr; nach dem Schluss hatte
// Leon am 19.11. damit einen Tagessieg mehr als Spieltage, und die Tafel
// meldete um 01:16 „Der Tagesregent" für 17:15. Geprüft an jedem Spieltag
// der echten Herbstpartien, am Tag danach mittags — montags ist damit auch
// die Woche zu.
{
  const liga=ladePartien('oktober',{praefix:'o'});
  const R=require('./runtime.js').createRuntime();
  const letzte={};
  liga.forEach(m=>{const t=Date.parse(m.created_at),d=new Date(t);
    const k=d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); letzte[k]=Math.max(letzte[k]||0,t);});
  const tage=Object.values(letzte).sort((a,b)=>a-b).filter(t=>t>=Date.parse('2026-09-01T00:00:00'));
  R.setNow(tage[tage.length-1]+1);
  R.K(`players=${JSON.stringify(names.map((n,i)=>({id:ids[i],name:n,hidden:false,elo:0,atk:.5})))};
    matches=${JSON.stringify(liga)};seasons=[];invalidateCache();
    const _d=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
    matches.forEach(m=>{m.deltas=_d.get(m.id)||{}});window.__alle=matches.slice();invalidateCache();0`);
  const stand=(t,jetzt)=>{R.setNow(jetzt);
    // Nur die Partien bis dahin: um diese Uhrzeit gab es keine spätere, und
    // die Elo des laufenden Monats käme sonst aus Partien der Zukunft.
    return R.K(`(()=>{matches=window.__alle.filter(m=>mts(m)<=${t});invalidateCache();const sid=seasonOf(new Date(${t})).id;
      const h=seasonTitleHalter(sid,${t});
      return JSON.stringify(Object.keys(h).sort().map(k=>k+':'+[].concat(h[k].halter||h[k].pids||h[k]).join('+')));})()`);};
  const anders=[];
  tage.forEach(t=>{
    const morgen=new Date(t);morgen.setDate(morgen.getDate()+1);morgen.setHours(12,0,0,0);
    const vor=stand(t,t+60000),nach=stand(t,morgen.getTime());
    if(vor!==nach){const a=JSON.parse(vor),b=JSON.parse(nach);
      anders.push(new Date(t).toISOString().slice(0,10)+': '+b.filter(x=>!a.includes(x)).concat(a.filter(x=>!b.includes(x)).map(x=>'−'+x)).join(' '));}
  });
  ok(tage.length>20&&!anders.length,'Die Monatschronik bis zur letzten Partie eines Tages ändert sich mit dem Schluss um 23:59 nicht ('+tage.length+' Spieltage)'+(anders.length?' — '+anders.slice(0,3).join(' | '):''));
  // Das Tor der Rekorde gilt für die Liga, nicht für den Einzelnen: mit 30
  // eigenen Partien je Spieler kam Maxi nach 40 Partien der echten Liga als
  // Einziger darüber und hielt alle 20 vergebenen Rekorde allein.
  R.setNow(Date.parse(liga[liga.length-1].created_at)+864e5);
  const frueh=JSON.parse(R.K(`(()=>{matches=window.__alle.slice(0,40);invalidateCache();const h=chronicleHolders(),c={};
    Object.keys(h).forEach(k=>[].concat(h[k].pids||[h[k].pid]).forEach(p=>c[p]=(c[p]||0)+1));
    const r={rek:Object.keys(h).length,halter:Object.keys(c).length,max:Math.max(0,...Object.values(c))};
    matches=window.__alle.slice(0,39);invalidateCache();r.davor=Object.keys(chronicleHolders()).length;
    matches=window.__alle;invalidateCache();return JSON.stringify(r);})()`));
  ok(frueh.davor===0&&frueh.rek>10&&frueh.halter>=4&&frueh.max<frueh.rek/2,
    'Mit der 40. Partie der Liga werden die Rekorde vergeben, verteilt statt an einen ('+frueh.rek+' Rekorde, '+frueh.halter+' Halter, höchstens '+frueh.max+' bei einem, mit 39 Partien '+frueh.davor+')');
}
// Die Mindestzahl an Siegen für den Spieler des Tages und der Woche steht an
// einer Stelle (`PERIODE_MIN_SIEGE`). Sie stand als blanke 3 und 5 in der
// Rangliste, im Liga-Reiter, im Blatt des Wochenkönigs, im Katalog und im
// Feed; geändert an einer Stelle, standen die anderen falsch.
{
  const html=require('fs').readFileSync(require('./ziel.js'),'utf8');
  const fest=(html.match(/ab [35] Siegen ·|mindestens [35] Siegen\)|Kalenderwoche \(ab 5|Spieltags \(ab 3\)|s >= 5 && zeig|regel==='tag' \? 3/g)||[]);
  ok(/PERIODE_MIN_SIEGE/.test(html)&&!fest.length,'Die Mindestzahl des Spielers des Tages und der Woche steht an einer Stelle'+(fest.length?' — fest im Code: '+[...new Set(fest)].join(', '):''));
}
// Eine einmalige Auszeichnung (300 Siege, die erste Partie …) ist
// freigeschaltet, nicht „zum ersten Mal" geholt, und hat keine Abstufung:
// die Siegermaschine kam im Feed „zum ersten Mal" und trug im Prestige
// „3. + 4. Mal −18 %". Eine Liste für alle (`badgeEinmalig`).
{
  let e; try { e = JSON.parse(K(`JSON.stringify((()=>{const _p=players;players=[{id:'e1',name:'Eins',hidden:false,elo:0}];invalidateCache();
    try{const liste=_prestigeRegelListe(), zeile=(liste.split('data-id="wins200"')[1]||'').split('</div>')[0];
      const med=_spOccasionBild({key:'medaille',data:{id:'wins200',name:'Siegermaschine',ic:'trophy',klasse:'rare',ids:['e1'],traeger:['e1'],alle:[{pid:'e1',rang:1}]}})||'';
      const abs=_newsAbschlussHtml([{id:'wins200',name:'Siegermaschine',ic:'trophy',klasse:'rare',spieler:[{pid:'e1',mal:1}]}])||'';
      const ehr=_ehrungLegText({pid:'e1',id:'wins200',name:'Siegermaschine',bis:1})||'';
      return {fn:typeof badgeEinmalig==='function' && badgeEinmalig('wins200') && !badgeEinmalig('champion'),
        prestige:/einmalig/.test(zeile) && !/Mal −/.test(zeile), medaille:/szk-medaille/.test(med) && !/×|ersten|Mal/.test(med),
        abschluss:/frei/.test(abs) && !/ersten/.test(abs), ehrung:!/ersten Mal/.test(ehr)};}
    finally{players=_p;invalidateCache();}})())`)); } catch(x) { e = {fehler:String(x).slice(0, 80)}; }
  ok(!!e.fn && !!e.prestige && !!e.medaille && !!e.abschluss && !!e.ehrung,
    'Einmalige Auszeichnungen heißen freigeschaltet und tragen keine Abstufung: ' + JSON.stringify(e));
}
// Der dritte und vierte Meistertitel zählen 10 % weniger, nicht 5 %.
ok(JSON.parse(K(`JSON.stringify(_auszeichnungsRegel('champion').abnahme)`)) === 0.10, 'Meister der Saison: der dritte und vierte Titel zählen 10 % weniger');
// ── Eine Liga über Jahre: Marken, die mitwachsen ───────────────────────
// Eine feste Fünfzig meldete in einer Liga mit 10.000 Partien die 3.700.
// Partie eines Spielers, die Duell-Leiter endete bei 500, und die Karte der
// Liga-Marke trug oben die Partie, die die Marke riss („Stefan und Leo 10:9
// 02.12."), und Säulen je Monat, deren letzte zwei Tage alt war. Geprüft an
// gezielten Zahlen und an einer erzeugten Liga mit 100.000 Toren.
{
  const m = JSON.parse(K(`JSON.stringify({
    r:[10, 25, 450, 950, 1000, 1050, 1500, 3500, 3700, 12000, 15000].map(n => [n, _rundeMarke(n, 10)]),
    d:[50, 100, 200, 300, 500, 1000, 2000, 2500, 5000].map(n => { try { return [n, _duellMarke(n)]; } catch(e){ return [n, null]; } })})`));
  const r = Object.fromEntries(m.r), d = Object.fromEntries(m.d);
  ok(r[10] && r[25] && r[450] && r[950] && r[1000] && r[1500] && r[3500] && r[15000] && !r[1050] && !r[3700] && !r[12000],
    'Eine runde Marke wächst mit der Zahl: jede fünfzigste bis 1.000, dann jede fünfhundertste, ab 10.000 jede fünftausendste ' + JSON.stringify(m.r));
  ok(d[50] && d[100] && d[200] && d[500] && d[1000] && d[2000] && d[5000] && !d[300] && !d[2500],
    'Die Duell-Leiter endet nicht bei 500: 1.000, 2.000, 5.000 … ' + JSON.stringify(m.d));
  let L; try { L = JSON.parse(K(`JSON.stringify((() => {
    const _p = players, _m = matches, _s = seasons;
    try {
      // 6.250 Partien zu je 16 Toren, alle acht Stunden eine: das 100.000. Tor
      // fällt in der letzten, nach rund sechs Jahren.
      players = ['a','b','c','d'].map((id, i) => ({id, name:'Spieler ' + i, hidden:false, elo:0, atk:.5}));
      const t0 = Date.UTC(2026, 4, 22, 12), l = [];
      for(let i = 0; i < 6250; i++) l.push({id:'j' + i, a1:'a', a2:'b', b1:'c', b2:'d', a1_pos:'atk', a2_pos:'def', b1_pos:'atk', b2_pos:'def',
        score_a:i % 2 ? 6 : 10, score_b:i % 2 ? 10 : 6, winner:i % 2 ? 'B' : 'A', exp_a:.5, deltas:{}, created_at:new Date(t0 + i * 8 * 3600e3).toISOString()});
      matches = l; seasons = []; invalidateCache();
      const jetzt = mts(l[l.length - 1]) + 3600e3, now = new Date(jetzt);
      const pm = pmap(), t = _ambientTemplatePool(now, pm, id => (pm[id] || {}).name || '?').find(x => x.key === 'liga_marke');
      const c = t && t.make(_ambientRng(1));
      if(!c) return {fehlt:true};
      const s = {id:'ambient_x_15', title:c.title, desc:c.desc, when:now, dataRef:Object.assign({type:'ambient', sub:'liga_marke'}, c.dataRef)};
      const html = _faktBild(s, false);
      const txt = html.replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ').trim();
      // Monat und Jahr je Punkt: das Jahr steht, wo es wechselt.
      const mon = [...html.matchAll(/<small>([^<]*)<\\/small><small class="j num">([^<]*)<\\/small>/g)].map(x => [x[1], x[2]]);
      let j = '', paare = mon.map(([mo, jj]) => { if(jj) j = jj; return mo + ' ' + j; });
      // Die gespeicherte Karte der runden Partie (zaehler): Sieger und
      // Ergebnis standen ohne Bezug neben der Ziffer.
      const z = _faktBild({id:'ambient_y_19', title:'Die 250. Partie der Liga', desc:'', when:now,
        dataRef:{type:'ambient', sub:'history_age', bild:{f:'zaehler', n:250, sieger:['a','b'], stand:'10:6'}}}, false);
      // Ein Topf je Monat hält alle Monate der Liga: ein Durchlauf über sie
      // warf bei einem festen Deckel von 60 jeden Monat vor seiner Abfrage
      // hinaus, und prestigeTabelle rechnete ab dem 61. Monat 141 s.
      const sids = [...new Set(l.map(m => seasonOf(m.created_at).id))];
      sids.forEach(sid => { seasonTitles(sid); matchesInSeason(sid); seasonTeamOf(sid); });
      const toepfe = {monate:sids.length, titel:Object.keys(_cache._seasonTitles || {}).length,
        partien:Object.keys(_cache._mseason || {}).length, duo:Object.keys(_cache._seasonTeam || {}).length};
      return {title:c.title, mk:(c.dataRef.bild.mk || []).map(x => x[0]), pids:_newsPids(s), txt, paare, toepfe,
        zaehler:{leiste:/ff-lz-p/.test(z), kopf:/sp-chips|10:6|Spieler/.test(z), marken:[...z.matchAll(/<b class="num">([^<]*)<\\/b>/g)].map(x => x[1])},
        kopf:/sp-chips|ff-lg|10:6|6:10|Spieler/.test(html), saeulen:/ff-mo/.test(html),
        jahr:mon.length > 0 && !!mon[0][1]};
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); }
  })())`)); } catch(e){ L = {fehlt:true, fehler:String(e).slice(0, 80)}; }
  ok(!L.fehlt && /100000\. Tor/.test(L.title) && JSON.stringify(L.mk) === '[60000,70000,80000,90000,100000]',
    'Die Liga-Marke bei 100.000 Toren zeigt die letzten Marken im selben Schritt ' + JSON.stringify(L.mk || L));
  ok(!L.fehlt && !L.kopf && !L.saeulen && L.pids.length === 0,
    'Die Karte der Liga-Marke zeigt keine Partie, kein Gesicht und keine Monatssäulen: ' + (L.txt || ''));
  ok(!L.fehlt && L.jahr && new Set(L.paare).size === L.paare.length,
    'Kein Monat steht ohne Jahr zweimal auf der Zeitleiste: ' + JSON.stringify(L.paare));
  ok(!L.fehlt && L.zaehler && L.zaehler.leiste && !L.zaehler.kopf && JSON.stringify(L.zaehler.marken) === '["50","100","150","200",""]',
    'Die gespeicherte Karte der runden Partie bekommt die Zeitleiste statt Sieger und Ergebnis: ' + JSON.stringify(L.zaehler));
  ok(!L.fehlt && L.toepfe && L.toepfe.monate > 60 && L.toepfe.titel >= L.toepfe.monate && L.toepfe.partien >= L.toepfe.monate && L.toepfe.duo >= L.toepfe.monate,
    'Die Töpfe je Monat halten alle Monate einer Liga über fünf Jahre: ' + JSON.stringify(L.toepfe));
}
{
  // Der Tabellensprung wächst mit dem Feld: mit zwanzig Spielern waren drei
  // Plätze Alltag, und derselbe Spieler sprang an einem Tag zweimal.
  setNow(Date.UTC(2026, 8, 26, 20));
  let S; try { S = JSON.parse(K(`JSON.stringify((() => {
    const _p = players, _m = matches, _s = seasons;
    try {
      let z = 7; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647;
      players = Array.from({length:20}, (_, i) => ({id:'p' + String(i).padStart(9, '0'), name:'Spieler ' + i, hidden:false, elo:0, atk:.5}));
      const l = [];
      for(let d = 1; d <= 25; d++) for(let k = 0; k < 10; k++){
        const ids = players.map(p => p.id).sort(() => rnd() - .5).slice(0, 4), a = rnd() < .5;
        l.push({id:'s' + d + '_' + k, a1:ids[0], a2:ids[1], b1:ids[2], b2:ids[3], a1_pos:'atk', a2_pos:'def', b1_pos:'atk', b2_pos:'def',
          score_a:a ? 10 : Math.floor(rnd() * 10), score_b:a ? Math.floor(rnd() * 10) : 10, winner:a ? 'A' : 'B', exp_a:.5, deltas:{},
          created_at:new Date(Date.UTC(2026, 8, d, 12, k * 6)).toISOString()});
      }
      matches = l; seasons = []; invalidateCache();
      const d = {}; simulateEloWithSliders(matches).history.forEach(h => d[h.matchId] = h.deltas);
      matches.forEach(m => m.deltas = d[m.id] || {}); invalidateCache();
      const st = (_buildStories() || []).filter(s => s.dataRef && s.dataRef.type === 'tabellensprung');
      const tage = {}; let klein = 0;
      st.forEach(s => { const k = s.dataRef.pid + tagKey(s.when); tage[k] = (tage[k] || 0) + 1; if(s.dataRef.pre - s.dataRef.post < 4) klein++; });
      return {n:st.length, doppelt:Object.values(tage).filter(v => v > 1).length, klein};
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); }
  })())`)); } catch(e){ S = {fehler:String(e).slice(0, 80)}; }
  ok(S.n > 0 && S.klein === 0 && S.doppelt === 0,
    'Bei zwanzig Spielern braucht der Tabellensprung vier Plätze, je Spieler und Tag einmal: ' + JSON.stringify(S));
}
{
  // Das Gedächtnis der Schnitte: Prestige, Rekorde und Monatstitel an einem
  // früheren Zeitpunkt überleben eine neue Partie am Ende. Der Generator
  // rechnete dieselben dreißig Schnitte nach jeder Partie von vorn, bei
  // 10.000 Partien 12 s. Eine geänderte alte Partie oder ein Karriereende
  // gibt einen neuen Stand, und jeder gemerkte Stand ist der frisch
  // gerechnete — auch mit einer Partie nach dem Schnitt: die Monatstabelle
  // an einem Schnitt sortierte nach der Elo von heute. Dazu die Monate in einem Durchlauf und die Positionszähler
  // aller Spieler in einem: dieselben Werte wie die Rechnung je Monat und je
  // Spieler.
  setNow(Date.parse(fixture[fixture.length - 1].created_at) + 3600e3);
  K(`players=${JSON.stringify(names.map((name,i)=>({id:ids[i],name,hidden:false,elo:0,atk:.5})))};
    matches=${JSON.stringify(fixture)};seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const fixtureDeltas=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
    matches.forEach(m=>m.deltas=fixtureDeltas.get(m.id)||{});invalidateCache();`);
  let G; try { G = JSON.parse(K(`JSON.stringify((() => {
    const _p = players, _m = matches, _s = seasons;
    try {
      const alle = matches.slice(), n = alle.length;
      // Fünf Schnitte über die letzten Wochen, wie der Generator sie fragt.
      const schnitte = [200, 120, 60, 25, 5].map(k => [mts(alle[n - k]), seasonOf(alle[n - k].created_at).id]);
      const bis = schnitte[2][0];
      // Die Halter der Monatstafel an jedem Schnitt und die eines geschlossenen
      // Monats ohne Schnitt: der Generator fragt sie vor und nach jedem Spieltag.
      const zu = seasonOf(alle[0].created_at).id;
      const drei = () => schnitte.flatMap(([b, sid]) => [prestigeTabelle(b), allChronicles(b), seasonTitles(sid, b),
        seasonTitleHalter(sid, b)]).concat([seasonTitleHalter(zu)]);
      const json = l => JSON.stringify(l);
      matches = alle.slice(0, n - 1); invalidateCache(); _schnittGedaechtnis.clear();
      const a = drei();
      // Wie nach dem Speichern: die neue Partie und die Elo und
      // Positionsstärke, die sie in jede Spielerzeile schreibt
      // (_spielerSchreiben).
      matches = alle.slice(); players = players.map((p, i) => Object.assign({}, p, {elo:900 + 37 * i, atk:0.31 + 0.04 * i}));
      invalidateCache();
      const b = drei();
      const bleibt = a.every((x, i) => x === b[i]);
      _schnittGedaechtnis.clear(); invalidateCache();
      const frisch = json(drei()) === json(a);
      // Eine alte Partie dreht ihr Ergebnis: ein neuer Stand, wieder der frische.
      matches = alle.map((m, i) => i === 10 ? Object.assign({}, m, {score_a:m.score_b, score_b:m.score_a, winner:m.winner === 'A' ? 'B' : 'A'}) : m);
      invalidateCache();
      const c = drei(), cj = json(c);
      _schnittGedaechtnis.clear(); invalidateCache();
      const edit = c[0] !== a[0] && cj === json(drei());
      // Ein Karriereende vor dem Schnitt ändert den Vergleich der Liga.
      players = _p.map((p, i) => i === 0 ? Object.assign({}, p, {retired_at:new Date(bis - 30 * 864e5).toISOString()}) : p);
      invalidateCache();
      const ruhe = drei()[0] !== c[0];
      players = _p; matches = alle; invalidateCache();
      const monate = [...new Set(alle.map(m => seasonOf(m.created_at).id))];
      const faecher = monate.every(id => {
        const st = seasonStart(id), en = seasonEnd(id);
        return json(matchesInSeason(id).map(m => m.id)) === json(alle.filter(m => { const d = new Date(m.created_at); return d >= st && d <= en; }).map(m => m.id));
      });
      const teil = alle.slice(0, n - 30);
      const pos = players.every(p => json(posPerfFrom(p.id, teil))
        === json(posPerfFrom(p.id, teil.filter(m => [m.a1, m.a2, m.b1, m.b2].indexOf(p.id) >= 0))));
      return {bleibt, frisch, edit, ruhe, faecher, monate:monate.length, pos};
    } finally { players = _p; matches = _m; seasons = _s; invalidateCache(); }
  })())`)); } catch(e){ G = {fehler:String(e).slice(0, 100)}; }
  ok(G.bleibt && G.frisch, 'Prestige, Rekorde, Monatstitel und die Halter der Monatstafel eines früheren Schnitts und eines geschlossenen Monats überleben eine neue Partie samt der Elo und Positionsstärke, die sie in die Spielerzeilen schreibt, und sind der frisch gerechnete Stand: ' + JSON.stringify(G));
  ok(G.edit && G.ruhe, 'Eine geänderte alte Partie und ein Karriereende geben einen neuen Stand, gleich dem frisch gerechneten');
  ok(G.faecher && G.monate > 1 && G.pos, 'Die Monate in einem Durchlauf und die Positionszähler aller Spieler in einem rechnen dasselbe wie je Monat und je Spieler');
}
{
  // Ein neuer Kalendertag ohne neue Partie ändert keinen Schnitt: der erste
  // Lauf jedes Spieltags rechnete sonst alle dreißig Schnitte neu. Gemerkt
  // am Abend, am nächsten Tag aus dem Gedächtnis — und gleich dem, was der
  // neue Tag frisch rechnet.
  const T = Date.parse(fixture[fixture.length - 1].created_at) + 3600e3;
  const ziehe = frisch => K(`(() => { if(${frisch}) _schnittGedaechtnis.clear(); invalidateCache();
    const n = matches.length;
    const l = [200, 60, 5].flatMap(k => { const b = mts(matches[n - k]);
      return [prestigeTabelle(b), allChronicles(b), seasonTitles(seasonOf(matches[n - k].created_at).id, b)]; });
    if(${frisch}) window.__tagA = l; else window.__tagB = l;
    return JSON.stringify(l); })()`);
  let T1 = null;
  try {
    setNow(T); const abend = ziehe(true);
    setNow(T + 30 * 3600e3); ziehe(false);
    const gleich = K(`window.__tagA.every((x, i) => x === window.__tagB[i])`);
    const frisch = ziehe(true);
    T1 = {gleich, frisch:frisch === abend};
  } catch(e){ T1 = {fehler:String(e).slice(0, 100)}; }
  ok(T1.gleich && T1.frisch, 'Ein neuer Kalendertag ohne neue Partie ändert keinen gemerkten Schnitt: ' + JSON.stringify(T1));
}
// Das Gedächtnis der Schnitte übersteht den Neustart: gesichert neben dem
// Stand des Geräts, geladen von einem leeren Gedächtnis mit neuen Objekten,
// und dann rechnet kein Schnitt mehr eine Auszeichnung — mit demselben
// Ergebnis wie frisch gerechnet. Ein Gedächtnis einer anderen Fassung gilt
// nicht, und ohne Neues wird nicht noch einmal geschrieben. IndexedDB ist
// hier eine Attrappe im Speicher; was sie ablegt, muss strukturiert
// klonbar sein wie in IndexedDB.
const sichernLauf = (setup) => K(`(async () => {
  const _p = players, _m = matches, _s = seasons, _db = window.indexedDB;
  const ablage = new Map();
  const anfrage = f => { const q = {}; Promise.resolve().then(() => { try { q.result = f(); q.onsuccess && q.onsuccess(); } catch(e){ q.error = e; q.onerror && q.onerror(); } }); return q; };
  window.indexedDB = {open(){ return anfrage(() => ({
    transaction(){ const tx = {objectStore:() => ({
      get:k => anfrage(() => ablage.has(k) ? window.__klon(ablage.get(k)) : undefined),
      put:(v, k) => { ablage.set(k, window.__klon(v)); Promise.resolve().then(() => tx.oncomplete && tx.oncomplete()); }})}; return tx; },
    close(){} })); }};
  try {
    ${setup}
    const alle = matches.slice(), n = alle.length;
    const schnitte = [120, 60, 25].map(k => [mts(alle[n - k]), seasonOf(alle[n - k].created_at).id]);
    const drei = () => schnitte.flatMap(([b, sid]) => [prestigeTabelle(b), allChronicles(b), seasonTitles(sid, b), seasonTitleHalter(sid, b)]);
    _schnittGedaechtnis.clear(); invalidateCache();
    const frisch = JSON.stringify(drei());
    const gesichert = typeof _schnittSichern === 'function' ? await _schnittSichern() : false;
    const nochmal = typeof _schnittSichern === 'function' ? await _schnittSichern() : null;
    const rec = ablage.get('schnitte');
    // Neustart: leeres Gedächtnis, neue Objekte.
    _schnittGedaechtnis.clear();
    matches = JSON.parse(JSON.stringify(alle)); players = JSON.parse(JSON.stringify(players)); invalidateCache();
    const geladen = typeof _schnittLaden === 'function' ? await _schnittLaden() : 0;
    let gerechnet = 0; const __gb = getCachedBadges;
    getCachedBadges = function(){ gerechnet++; return __gb.apply(this, arguments); };
    let danach; try { danach = JSON.stringify(drei()); } finally { getCachedBadges = __gb; }
    // Eine andere Fassung
    if(rec) ablage.set('schnitte', Object.assign({}, rec, {version:'andere'}));
    _schnittGedaechtnis.clear();
    const fremd = typeof _schnittLaden === 'function' ? await _schnittLaden() : -1;
    return JSON.stringify({gesichert, nochmal, eintraege:rec ? rec.eintraege.length : 0, geladen, gerechnet,
      gleich:danach === frisch, fremd});
  } finally { players = _p; matches = _m; seasons = _s; window.indexedDB = _db; _schnittGedaechtnis.clear(); invalidateCache(); }
})()`).then(JSON.parse);
// Ein Abruf, der bringt, was schon im Speicher steht — wie nach dem
// Speichern —, lässt Daten, Töpfe und Ansicht stehen. Die Datenbank
// liefert dabei die Spieler nach Elo und `deltas` in ihrer eigenen
// Schlüsselfolge; beides ist derselbe Inhalt. Vorher baute er neue Objekte
// ein und leerte alle Töpfe. Ein Abruf mit einem anderen Ergebnis geht
// weiter den vollen Weg, ebenso derselbe Inhalt an einem anderen Tag: um
// 23:59 geht der Tag zu, und dieselben Daten ergeben eine andere Ansicht.
const abrufLauf = (aendern, tag = '_standTag()') => K(`(async () => {
  if(typeof _spielerFolge === 'function') players = _spielerFolge(players);
  getGlobalSim();
  const roh = JSON.parse(JSON.stringify({players, matches, seasons, config: cfg}));
  roh.players.sort((a, b) => (b.elo || 0) - (a.elo || 0) || (a.id < b.id ? 1 : -1));
  const letzte = roh.matches[roh.matches.length - 1];
  letzte.deltas = Object.fromEntries(Object.entries(letzte.deltas || {}).reverse());
  ${aendern}
  const vorP = players, vorM = matches, vorV = _cache.version, fr = sb.from;
  sb.from = t => ({select: () => { const r = Promise.resolve({data: roh[t] || [], error: null});
    r.order = () => r; r.range = () => r; r.eq = () => ({single: () => r}); r.limit = () => r; return r; },
    update: o => ({eq: (x, id) => ({is: async () => { window.__nachgetragen = t + ':' + (id === players[0].id) + ':' + o.avatar_id; return {error: null}; }})})});
  _lastLoadFingerprint = 'vorher'; _lastLoadDay = ${tag}; _standGezeigt = null; _standOffen = false;
  try {
    _loadAllDurchlauf();
    // Bis Einbau und Zeichnen entschieden sind; Archiv und Stories danach
    // warten in der Attrappe auf Zeitgeber, die nie feuern.
    for(let i = 0; i < 200; i++) await null;
  } finally { sb.from = fr; }
  return JSON.stringify({spieler: players === vorP, partien: matches === vorM, toepfe: _cache.version === vorV});
})()`).then(JSON.parse);
(async () => {
  K(`players=${JSON.stringify(names.map((name,i)=>({id:ids[i],name,hidden:false,elo:0,atk:.5})))};
    matches=${JSON.stringify(fixture)};seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const fixtureDeltas=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
    matches.forEach(m=>m.deltas=fixtureDeltas.get(m.id)||{});invalidateCache();0`);
  let A;
  try {
    const gleich = await abrufLauf('');
    const anders = await abrufLauf('roh.matches[5].score_b = roh.matches[5].score_b === 9 ? 8 : 9;');
    const tag = await abrufLauf('', "'ein anderer Tag'");
    A = {gleich, anders, tag};
    // Beim Laden selbst: der Regler nur dieses Geräts fällt weg, sein
    // Profilbild geht in die Liga. Ohne den Aufruf bliebe beides liegen.
    await abrufLauf(`localStorage.setItem('cfg_overrides', '{"k_factor":99}');
      roh.players.forEach(p => { p.avatar_id = null; });
      localStorage.setItem('playerEdit_' + players[0].id, '{"avatar_id":"wolf"}');`);
    A.laden = K(`[localStorage.getItem('cfg_overrides'), window.__nachgetragen,
      localStorage.getItem('playerEdit_' + players[0].id)].join('|')`);
  } catch(e){ A = {fehler:String(e).slice(0, 100)}; }
  ok(A.gleich && A.gleich.spieler && A.gleich.partien && A.gleich.toepfe && !A.anders.partien && !A.anders.toepfe && !A.tag.toepfe,
    'Ein Abruf mit dem Inhalt des Speichers lässt Daten und Töpfe stehen, ein Abruf mit einer anderen Partie baut neu ein, auch derselbe Inhalt an einem anderen Tag: ' + JSON.stringify(A));
  ok(A.laden === '|players:true:wolf|', 'Der Abruf räumt den Regler dieses Geräts weg und trägt sein Profilbild in der Liga nach: ' + A.laden);
  setNow(Date.parse(fixture[fixture.length - 1].created_at) + 3600e3);
  // Der Klon von IndexedDB: Node hat ihn, der Kontext der App nicht.
  K('window').__klon = structuredClone;
  let G;
  try {
    G = await sichernLauf(`players=${JSON.stringify(names.map((name,i)=>({id:ids[i],name,hidden:false,elo:0,atk:.5})))};
      matches=${JSON.stringify(fixture)};seasons=[];cfg={...window.__cfgBasis};invalidateCache();
      const d = new Map(simulateEloWithSliders(matches).history.map(h => [h.matchId, h.deltas]));
      matches.forEach(m => { m.deltas = d.get(m.id) || {}; }); invalidateCache();`);
  } catch(e){ G = {fehler:String(e).slice(0, 100)}; }
  ok(G.gesichert === true && G.nochmal === false && G.eintraege > 0 && G.geladen === G.eintraege && G.gerechnet === 0 && G.gleich && G.fremd === 0,
    'Das Gedächtnis der Schnitte übersteht den Neustart: gesichert, geladen, ohne neue Rechnung und gleich dem frischen Stand; eine andere Fassung gilt nicht, ohne Neues kein zweites Schreiben: ' + JSON.stringify(G));
  // Gleichauf oben ist eine geteilte Spitze. Zwei Teamkollegen mit
  // denselben Deltas ziehen am zweiten Tag gemeinsam an p0 vorbei, und die
  // Karte hieß „Spitze 2 übernimmt die Tabellenspitze … gleichauf mit
  // Spitze 3": wer von beiden in der Schlagzeile stand, entschied die
  // Sortierung. Mit festen Teams ist der einzige Partner zugleich der beste,
  // und „gewinnt mit … 53 % der Partien" stand neben einem Schnitt, den
  // derselbe Partner bestimmt.
  setNow(Date.UTC(2026,9,19,22,0));
  const spitze=K(`(() => {
    players=Array.from({length:4},(_,i)=>({id:'g'+i,name:'Spitze '+i,hidden:false,elo:0,atk:.5}));
    const p=(id,tag,h,a,stark)=>({...window.__partie,id,a1:'g0',a2:'g1',b1:'g2',b2:'g3',
      created_at:new Date(Date.UTC(2026,9,tag,h,0)).toISOString(),winner:a?'A':'B',score_a:a?10:5,score_b:a?5:10,
      deltas:a?{g0:12,g1:8,g2:-10,g3:-10}:{g0:-8,g1:-12,g2:stark?20:10,g3:stark?20:10}});
    matches=Array.from({length:15},(_,k)=>p('s'+k,18,8+k%12,k%2===0,false))
      .concat([0,1,2].map(k=>p('h'+k,19,17+k,false,true)));
    seasons=[];cfg={...window.__cfgBasis};invalidateCache();
    const l=_buildStories(), lc=l.find(s=>(s.dataRef||{}).type==='lead_change');
    return {titel:lc?lc.title:'',desc:lc?lc.desc:'',
      partner:l.filter(s=>(s.dataRef||{}).type==='partner_best').map(s=>s.title)};
  })()`);
  ok(/^Spitze [23] und Spitze [23] teilen sich die Tabellenspitze$/.test(spitze.titel)
    &&/^Beide stehen mit 50 Elo oben\. Vorher stand dort Spitze 0\./.test(spitze.desc),
    'Gleichauf oben ist eine geteilte Spitze, nicht die Übernahme durch den, den die Sortierung zuerst nennt: '+JSON.stringify(spitze));
  // Ab wann Storys über Plätze gelten: fünfzehn Partien und genug Spieler mit
  // vier Einsätzen. Die Karte, die das meldete, gibt es nicht mehr.
  const start=K(`(() => {
    const p=(k)=>({...window.__partie,id:'f'+k,a1:'g0',a2:'g1',b1:'g2',b2:'g3',
      created_at:new Date(Date.UTC(2026,9,18,8+k%12,k)).toISOString(),winner:k%2?'B':'A',score_a:k%2?5:10,score_b:k%2?10:5,
      deltas:k%2?{g0:-10,g1:-10,g2:10,g3:10}:{g0:10,g1:10,g2:-10,g3:-10}});
    const frei=n=>{matches=Array.from({length:n},(_,k)=>p(k));invalidateCache();return _storyRangFrei(currentSeason().id).frei;};
    const vierzehn=frei(14),fuenfzehn=frei(15);
    return [vierzehn,fuenfzehn,_buildStories().some(x=>(x.dataRef||{}).type==='season_start')].join();
  })()`);
  ok(start==='false,true,false',
    'Die Rangliste ist ab der fünfzehnten Partie frei, und keine Karte meldet es: '+start);
  ok(spitze.partner.length===0,
    'Der einzige Partner ist nicht der beste: '+JSON.stringify(spitze.partner));
  // ── Zahlen und Beziehungen im Profil ──────────────────────────────────
  // Eine negative Zahl trug in der Rangliste, der Ewigen Tafel und beim
  // Formtief („Hoch 62, jetzt -74") den Bindestrich, jede andere Zahl daneben
  // das Minuszeichen.
  {
    const z = K(`typeof mitMinus === 'function' ? [mitMinus(-74), mitMinus(0), mitMinus(5)] : null`);
    ok(Array.isArray(z) && z[0] === '−74' && z[1] === '0' && z[2] === '5',
      'Eine negative Zahl trägt das Minuszeichen, null und positive bleiben, wie sie sind: ' + JSON.stringify(z));
    // Bester und schwächster Partner ab zwei gemeinsamen Partien ergaben
    // „100 % (2/2)", und mit nur einem Partner war derselbe Mensch der beste
    // und der schwächste.
    const b = K(`JSON.stringify([
      bestWorstMate('x', {mates:{a:{w:2,g:2}, b:{w:7,g:10}, c:{w:2,g:6}}}),
      bestWorstMate('x', {mates:{a:{w:1,g:3}, b:{w:7,g:10}}}),
      nemesis('x', {opps:{a:{w:1,g:6}, b:{w:5,g:6}, c:{w:3,g:3}}}),
    bestWorstMate('x', {mates:{a:{w:3,g:6}, b:{w:5,g:10}}})])`);
    const [b1, b2, n1, b3] = JSON.parse(b);
    ok(b1.best && b1.best.mid === 'b' && b1.worst && b1.worst.mid === 'c',
      'Bester und schwächster Partner erst ab fünf gemeinsamen: ' + JSON.stringify(b1));
    // Dasselbe Duo stand als drittbestes und als drittschlechtestes von fünf da [§C37].
    const plaetze = JSON.parse(K(`JSON.stringify([1, 2, 3, 4, 5, 6, 12].map(n => {
      const l = Array.from({length:n}, (_, i) => ({ids:['a' + i, 'b' + i], w:i, g:20}));
      return l.filter(x => awRang('worstTeam', {worstTeam:l}, y => y === x)).length; }))`));
    ok(plaetze.join() === '1,1,1,2,2,3,3', 'Platz 2 und 3 zählen nur in der vorderen Hälfte einer Wertung: ' + plaetze.join(' '));
    ok(!b2.best && !b2.worst && b2.n === 1, 'Mit nur einem Kandidaten gibt es weder besten noch schwächsten Partner: ' + JSON.stringify(b2));
    ok(n1.nemesis && n1.nemesis.oid === 'a' && n1.favorite && n1.favorite.oid === 'b',
      'Angstgegner und Lieblingsgegner nach derselben Schwelle: ' + JSON.stringify(n1));
  ok(!b3.best && !b3.worst && b3.n === 2, 'Mit gleicher Quote bei allen ist keiner der beste und keiner der schwächste: ' + JSON.stringify(b3));
  // Eine leere Karte zeigte nur „–“.
  const leer = require('fs').readFileSync(require('./ziel.js'), 'utf8');
  ok(leer.includes('noch keiner') && leer.includes('Einziger Partner') && leer.includes('Einziger Gegner') && leer.includes('const leerBez'),
    'Kommt nur einer in Frage, steht er mit Namen da; eine leere Beziehungskarte sagt, woran es liegt');
  }
  {
    // „gemeinsame Begegnungen" zählte im Direktvergleich Partien miteinander
    // und gegeneinander zusammen und nannte es wie eine dritte Art.
    const html = require('fs').readFileSync(require('./ziel.js'), 'utf8');
    ok(html.includes('miteinander und gegeneinander') && !html.includes('gemeinsame Begegnungen')
      && html.includes("'Partie' : 'Partien'} gegeneinander") && !html.includes('${opp.g} Begegnungen'),
      'Direktvergleich und Duo nennen, was sie zählen: Partien miteinander und gegeneinander');
  }
  {
    // Der Text unter dem Player of the Day. „Mehr Siege hat am 08.12.
    // niemand geholt" stand unter dem Sieger, auch wenn drei andere ebenso
    // viele Partien gewonnen hatten. Jetzt sagt er, wer gleich viele hat und
    // was entschied: die Elo des Tages, oder ein geteilter Titel.
    setNow(new Date(2026,7,27,12).getTime());
    K(`players=${JSON.stringify(names.map((name,i)=>({id:ids[i],name,hidden:false,elo:0,atk:.5})))};
      matches=${JSON.stringify(fixture)};seasons=[];cfg={...window.__cfgBasis};invalidateCache();
      const fd=new Map(simulateEloWithSliders(matches).history.map(h=>[h.matchId,h.deltas]));
      matches.forEach(m=>m.deltas=fd.get(m.id)||{});invalidateCache();_cache._stories=[];window.__roh=_buildStories();0`);
    const r=JSON.parse(K(`JSON.stringify(__roh.filter(x=>(x.dataRef||{}).type==='potd').map(x=>{
      const res=_newsPeriodWinner(matches.filter(m=>tagKey(m.created_at)===x.dataRef.dayKey),'tag');
      return {desc:x.desc, n:res.winners.length, gleich:(res.gleich||[]).map(pname)};}))`));
    const falsch=r.filter(x=>x.n>1 ? !/ gewinnen je \d+ Partien und holen gleich viel Elo\. /.test(x.desc)
      : x.gleich.length ? !(/, so viele wie /.test(x.desc)&&x.gleich.every(g=>x.desc.indexOf(g)>=0)&&/ Die Elo des Tages entscheidet\.$/.test(x.desc))
      : !/ Niemand sonst gewinnt an diesem Tag so viele\.$/.test(x.desc));
    const satz=K(`_potdSatz(['Leon'], {wins:4, losses:1}, ['Maxi', 'Julian'])`);
    const geteilt=K(`_potdSatz(['Leon', 'Maxi'], {wins:5, losses:1}, ['Julian'])`);
    ok(r.length>0&&!falsch.length&&r.some(x=>x.gleich.length)&&!r.some(x=>/Mehr Siege|niemand mehr|das sind/.test(x.desc))
      &&satz==='Leon gewinnt 4 von 5 Partien, so viele wie Maxi und Julian. Die Elo des Tages entscheidet.'
      &&geteilt==='Leon und Maxi gewinnen je 5 Partien und holen gleich viel Elo. Julian gewinnt ebenso viele, mit weniger Elo.',
      'Unter dem Player of the Day steht, wer ebenso viele Partien gewonnen hat und was entschied: '+(falsch[0]||r[0]||{}).desc+' / '+geteilt);
  }
  {
    // Das Zahnrad öffnet die Einstellungen ohne Passwort: Sicherung,
    // Erklärkarten und der Stand der App gehören jedem Gerät. Nur das
    // Feintuning (Regler, Neuberechnen, Einblenden) steht hinter dem Schloss.
    // Vorher führte das Zahnrad direkt zur Passwortabfrage.
    const e=JSON.parse(K(`JSON.stringify((()=>{const f=h=>({sich:/Sicherung und Export/.test(h), erkl:/Erklärkarten/.test(h), stand:/Stand der App/.test(h),
        tuer:/id="feintuningBtn"/.test(h), regler:/id="cfgK"/.test(h), neu:/id="recalcBtn"/.test(h),
        folge:h.indexOf('Stand der App')>=0&&h.indexOf('Stand der App')<h.indexOf('Feintuning')});
      settingsUnlocked=false;const zu=f(vSettings());settingsUnlocked=true;const auf=f(vSettings());settingsUnlocked=false;
      return {zu,auf,zahnrad:!/openSettingsLock/.test(String(document.getElementById('settingsBtn').onclick))};})())`));
    ok(e.zu.sich&&e.zu.erkl&&e.zu.stand&&e.zu.tuer&&!e.zu.regler&&!e.zu.neu&&e.zu.folge
      &&e.auf.regler&&e.auf.neu&&!e.auf.tuer&&e.auf.folge&&e.zahnrad,
      'Das Zahnrad öffnet Sicherung, Erklärkarten und Stand der App ohne Passwort, darunter das Feintuning hinter dem Schloss: '+JSON.stringify(e));
  }

// ── Alle Partien, auch über der tausendsten ───────────────────────────
// Die Datenbank gibt höchstens 1000 Zeilen je Anfrage zurück. Die Attrappe
// tut dasselbe: ohne Seiten kämen von 2345 Partien die ältesten 1000 an.
{
  const lauf = (zahl, bekannt) => K(`(async()=>{
    const _f=sb.from,_m=matches;let auf=0,offen=0,max=0;const folge=[];
    const zeilen=Array.from({length:${zahl}},(_,i)=>({id:'s'+String(i).padStart(6,'0'),created_at:new Date(1.75e12+Math.floor(i/3)*60000).toISOString()}));
    sb.from=()=>{let von=0,bis=1e9;const q={select:()=>q,order:k=>{folge.push(k);return q;},range:(a,b)=>{von=a;bis=b;return q;},
      then:ja=>{auf++;offen++;max=Math.max(max,offen);Promise.resolve().then(()=>{offen--;ja({data:zeilen.slice(von,Math.min(bis+1,von+1000)),error:null});});}};return q;};
    matches=zeilen.slice(0,${bekannt});
    try{const r=await _partienLaden();return JSON.stringify({n:r.data.length,letzte:r.data[r.data.length-1]?.id||'',ids:new Set(r.data.map(m=>m.id)).size,auf,max,id:folge.includes('id')});}
    finally{sb.from=_f;matches=_m;}})()`).then(JSON.parse);
  const viele = await lauf(2345, 0), warm = await lauf(2345, 2344), voll = await lauf(1000, 0), wenig = await lauf(708, 700);
  ok(viele.n === 2345 && viele.ids === 2345 && viele.letzte === 's002344' && viele.id,
    'Eine Liga mit 2345 Partien kommt ganz an, bis zur neuesten: ' + JSON.stringify(viele));
  ok(warm.n === 2345 && warm.auf === 3 && warm.max === 3 && voll.n === 1000 && voll.auf === 2 && wenig.n === 708 && wenig.auf === 1,
    'Bekannte Seiten laden gleichzeitig, und unter tausend Partien bleibt es eine Abfrage: ' + JSON.stringify([warm, voll, wenig]));
  const fehler = await K(`(async()=>{const _f=sb.from;sb.from=()=>{const q={select:()=>q,order:()=>q,range:()=>q,then:ja=>ja({data:null,error:{message:'weg'}})};return q;};
    try{return (await _partienLaden()).error?.message||'';}finally{sb.from=_f;}})()`);
  ok(fehler === 'weg', 'Scheitert eine Seite, gilt der ganze Abruf als gescheitert');
}

// ── Was die Liga betrifft, steht in der Liga, nicht auf einem Gerät ──
{
  const e = JSON.parse(await K(`(async()=>{
    const _p=players,_m=matches,_c=cfg,_s=seasons,_f=sb.from;const upd=[];let fehler=true;
    localStorage.setItem('playerEdit_g9',JSON.stringify({avatar_id:'wolf'}));localStorage.setItem('playerEdit_g8',JSON.stringify({avatar_id:'clown'}));
    localStorage.setItem('cfg_overrides',JSON.stringify({k_factor:99}));
    _overridesVerwerfen();_datenEinbauen({p:[{id:'g9',avatar_id:null},{id:'g8',avatar_id:'alien'}],m:[],c:{id:1,k_factor:40},se:[]});
    const bild=players.map(p=>p.avatar_id).join('/'),k=cfg.k_factor,ov=localStorage.getItem('cfg_overrides');
    sb.from=()=>({update:o=>({eq:(x,id)=>({is:async()=>{upd.push(id+':'+o.avatar_id);return {error:fehler?{message:'weg'}:null};}})})});
    _avatareNachziehen([{id:'g9',avatar_id:null},{id:'g8',avatar_id:'alien'}]);await new Promise(r=>Promise.resolve().then(()=>Promise.resolve().then(()=>Promise.resolve().then(r))));
    const da=localStorage.getItem('playerEdit_g9')!==null,weg=localStorage.getItem('playerEdit_g8')===null;fehler=false;
    _avatareNachziehen([{id:'g9',avatar_id:null}]);await Promise.resolve().then(()=>{}).then(()=>{}).then(()=>{}).then(()=>{});
    const nach=localStorage.getItem('playerEdit_g9')===null;
    players=_p;matches=_m;cfg=_c;seasons=_s;sb.from=_f;invalidateCache();
    return JSON.stringify({bild,k,ov,upd,da,weg,nach});})()`));
  ok(e.bild === 'wolf/alien' && e.k === 40 && e.ov === null && e.upd.join() === 'g9:wolf,g9:wolf' && e.da && e.weg && e.nach,
    'Ein Regler nur dieses Geräts wird verworfen, ein Profilbild nur dieses Geräts nachgetragen und erst danach vergessen; das der Liga geht vor: ' + JSON.stringify(e));
  const s = K(`(()=>{const _m=matches;matches=[{id:'u1',created_at:new Date().toISOString()}];
    const z=['weg','u1',''].map(x=>({id:'spiel_'+x,when:new Date(),dataRef:x?{matchId:x}:{}}));
    const r=_mergeStorySnapshots(z,[],new Date()).map(x=>x.id).sort().join();matches=[];
    const leer=_mergeStorySnapshots(z,[],new Date()).length;matches=_m;return r+'|'+leer;})()`);
  ok(s === 'spiel_,spiel_u1|3', 'Die Story einer gelöschten Partie fällt aus dem Feed, ohne geladene Partien bleibt jede stehen: ' + s);
}

// ── Ein Regler gilt für die ganze Liga oder gar nicht ─────────────────
{
  const e = JSON.parse(await K(`(async()=>{
    const _f=sb.from,_t=toast,_r=render,_tab=tab,_g=document.getElementById,_k=cfg.k_factor;const sl={value:'77'},an={textContent:''},m=[];
    document.getElementById=id=>id==='probe'?sl:id==='probev'?an:_g.call(document,id);
    toast=(t,a,o)=>m.push(t+'|'+((o||{}).sub||''));render=()=>m.push('gezeichnet');tab='settings';
    let fehler=true;sb.from=()=>({update:()=>({eq:async()=>({error:fehler?{message:'weg'}:null})})});
    localStorage.removeItem(REG_LS);
    bindSlider('probe','k_factor',v=>v,v=>v);
    await sl.onchange();const nein={k:cfg.k_factor===_k,ls:localStorage.getItem(REG_LS)};
    fehler=false;await sl.onchange();const ja=cfg.k_factor===77;
    sb.from=_f;toast=_t;render=_r;tab=_tab;document.getElementById=_g;cfg.k_factor=_k;invalidateCache();
    return JSON.stringify({nein,ja,m});})()`.replace(/REG_LS/g, "'cfg_overrides'")));
  ok(e.nein.k && e.nein.ls === null && e.ja && e.m[0] === 'gezeichnet' && /^Nicht gespeichert\|/.test(e.m[1]) && /^Gespeichert\|/.test(e.m[2]),
    'Lehnt die Datenbank einen Regler ab, gilt er nirgends und die Meldung sagt es; gespeichert gilt er sofort: ' + JSON.stringify(e));
}
  console.log(fails?`${fails} von ${checks} CHECKS FEHLGESCHLAGEN`:`ALLE ${checks} CHECKS BESTANDEN`);
  process.exitCode=fails?1:0;
})();
