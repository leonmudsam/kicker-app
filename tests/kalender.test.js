// Kalendergrenzen in der Zeit der Liga: Zeitumstellung und Jahreswechsel.
// Die übrigen Suiten laufen in der Zone der Maschine, und der Prüf-Job ist
// UTC — dort ist jeder Tag 24 Stunden lang, und ein Fehler, der nur an der
// Umstellung auftritt, bleibt grün. Diese Suite stellt Berliner Zeit ein,
// bevor das erste Datum entsteht.
process.env.TZ = 'Europe/Berlin';
const {K, setNow} = require('./runtime.js').createRuntime();
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if(!c) fails++; console.log((c ? '  ok  ' : '  ✗   ') + msg); };
const B = (y, mo, d, h = 12, mi = 0) => new Date(y, mo, d, h, mi).getTime();

ok(new Date(2026, 9, 25, 12).getTimezoneOffset() === -60 && new Date(2026, 9, 24, 12).getTimezoneOffset() === -120,
  'Die Suite rechnet in Berliner Zeit (Winterzeit ab dem 25. Oktober)');

K(`players=Array.from({length:4},(_,i)=>({id:'k'+i,name:'Kal '+i,hidden:false,elo:0,atk:.5}));
  seasons=[];window.__p=(id,t,a)=>({id,a1:'k0',a2:'k1',b1:'k2',b2:'k3',a1_pos:'atk',a2_pos:'def',b1_pos:'atk',b2_pos:'def',
    score_a:a?10:4,score_b:a?4:10,winner:a?'A':'B',exp_a:.5,created_at:new Date(t).toISOString(),
    deltas:{k0:a?20:-20,k1:a?20:-20,k2:a?-20:20,k3:a?-20:20}});0`);

// ── Die Woche über den Jahreswechsel ──────────────────────────────────
// Der 28.12.2026 bis 03.01.2027 ist KW 53. Mit dem Kalenderjahr im
// Schlüssel zerfiel sie in „2026-W53" und „2027-W53", zwei halbe Wochen
// mit je einem Spieler der Woche.
setNow(B(2027, 0, 20));
const jahr = JSON.parse(K(`JSON.stringify((()=>{
  const k=t=>_wochenKey(new Date(t).toISOString());
  // Drei Siege vor Silvester, drei danach: ein Spieler der Woche braucht
  // fünf, also gibt es ihn nur, wenn die Woche eine ist.
  matches=[${[[11, 29], [11, 30], [11, 31], [12, 1], [12, 2], [12, 3]].map(([mo, d], i) => `__p('w${i}',${B(2026, mo, d, 15)},1)`).join(',')}];
  invalidateCache();
  const sieger=_periodWinnerMap(matches,'week');
  return {mo:k(${B(2026, 11, 28)}), so:k(${B(2027, 0, 3)}), nach:k(${B(2027, 0, 4)}), vor:k(${B(2026, 11, 27)}),
    wochen:Object.keys(sieger).sort()};
})())`));
ok(jahr.mo === jahr.so && jahr.mo === '2026-W53' && jahr.nach === '2027-W1' && jahr.vor === '2026-W52',
  'Die Woche über den Jahreswechsel hat einen Schlüssel: ' + JSON.stringify(jahr));
ok(jahr.wochen.join() === '2026-W53',
  'Sie hat einen Spieler der Woche, nicht zwei halbe: ' + jahr.wochen.join(', '));

// ── Der Fortschritt in der Liga nach dem Kalender ─────────────────────
// Der Oktober hat mit der Umstellung 31 Tage und eine Stunde. Gerechnet in
// Millisekunden durch vierundzwanzig Stunden stand „Tag 27 von 32".
const lauf = (t, per, tage = [B(2026, 9, 3, 15)]) => { setNow(t); return K(`(()=>{tab='ranking';period=${JSON.stringify(per)};ligaSeasonId=null;
  matches=[${tage.map((x, i) => `__p('l${i}',${x},1)`).join(',')}];invalidateCache();
  const h=vRanking(), m=h.match(/<span class="lauf-t">[^<]*<b class="num">(\\d+)<\\/b> von <b class="num">(\\d+)<\\/b>/),
    z=(h.match(/<span class="lauf-z"[^>]*>([\\s\\S]*?)<\\/span>/)||[,''])[1];
  return m ? m[1]+'/'+m[2]+'/'+(z.match(/<i/g)||[]).length+'/'+((z.match(/<i[^>]*class="[^"]*\\bh\\b/g)||[]).length) : 'fehlt';})()`); };
const okt27 = lauf(B(2026, 9, 27, 12), 'season'), okt31 = lauf(B(2026, 9, 31, 23, 30), 'season');
const mrz31 = lauf(B(2026, 2, 31, 0, 30), 'season');
ok(okt27 === '27/31/31/1' && okt31 === '31/31/31/1' && mrz31 === '31/31/31/1',
  'Die Saison zählt die Tage des Monats nach dem Kalender, auch mit Zeitumstellung: ' + [okt27, okt31, mrz31].join(' '));
// Die Woche zeigt die Liga erst ab ihrem zweiten Spieltag [§C28]; hier
// Dienstag und Donnerstag vor der Umstellung auf die Winterzeit, die Uhr am
// Sonntag danach um 23:30. In Millisekunden ab Montag gezählt ist das ein
// achter Tag, weil die Woche eine Stunde länger ist.
const woche = lauf(B(2026, 9, 25, 23, 30), 'week', [B(2026, 9, 20, 15), B(2026, 9, 22, 15)]),
  tag = lauf(B(2026, 9, 25, 10, 30), 'day');
ok(woche === '7/7/7/1' && tag === '11/24/24/1',
  'Woche und Tag rahmen den Tag und die Stunde, die die Uhr zeigt: ' + woche + ' ' + tag);

// ── Ein Tag endet an der nächsten Mitternacht ─────────────────────────
// Mit 24 Stunden endete der 25. Oktober um 23 Uhr, und der 29. März reichte
// eine Stunde in den Montag und nahm den Abschluss der Woche mit.
const grenzen = JSON.parse(K(`JSON.stringify((()=>{
  matches=[__p('g1',${B(2026, 2, 29, 15)},1),__p('g2',${B(2026, 9, 25, 15)},1)];invalidateCache();
  const a=_storyTagGrenzen(${B(2026, 2, 29, 15)}), b=_storyTagGrenzen(${B(2026, 9, 25, 15)});
  return {mrz:a.nachMs===${new Date(2026, 2, 29, 23, 59, 58, 999).getTime()}, okt:b.nachMs===${new Date(2026, 9, 25, 23, 59, 58, 999).getTime()},
    mrzVon:a.vonMs===${new Date(2026, 2, 29).getTime()}};
})())`));
ok(grenzen.mrz && grenzen.okt && grenzen.mrzVon,
  'Der Tag einer Story endet an den Tagen der Umstellung in derselben Sekunde wie sonst: ' + JSON.stringify(grenzen));

// ── Gestern ist der Kalendertag davor ─────────────────────────────────
setNow(B(2026, 2, 30, 0, 30));
const gestern = JSON.parse(K(`JSON.stringify({key:gesternKey(Date.now()), feed:_newsWhenLabel(${B(2026, 2, 29, 18)}),
  kopf:_newsDayLabel(${B(2026, 2, 29, 18)})})`));
ok(gestern.key === '2026-03-29' && gestern.feed === 'Gestern, 18:00' && gestern.kopf === 'GESTERN',
  'Nach der Umstellung auf die Sommerzeit ist „Gestern" auch um 00:30 der Tag davor: ' + JSON.stringify(gestern));

// ── Player of the Week erst ab zwei Spieltagen der Liga ───────────────
// Mit einem einzigen Spieltag in der Woche war der Player of the Week der
// Player of the Day desselben Tages, ohne Konkurrenz. Es zählen die
// Spieltage der Liga, nicht die eines Spielers: wer nur an einem der zwei
// Tage spielt, kann die Woche trotzdem gewinnen.
setNow(B(2026, 7, 26, 18, 40));
const _potw = JSON.parse(K(`JSON.stringify((()=>{const _m=matches;
  const dienstag=Array.from({length:6},(_,i)=>__p('w'+i,${B(2026, 7, 4, 17)}+i*600000,1));
  const lauf=ms=>{matches=ms;invalidateCache();const wk=_wochenKey(ms[0].created_at);
    return {woche:_periodWinnerMap(matches,'week')[wk]||null,zahl:countPeriodWins('k0',matches,'week'),tag:countDayWins('k0',matches),
      news:!!_newsPeriodWinner(matches,'woche'),gewertet:_gewerteteWochen(matches).has(wk)};};
  // Am Donnerstag spielen andere: k0 ist nicht dabei und gewinnt die Woche
  // mit den sechs Siegen vom Dienstag.
  const fremd=Object.assign(__p('w9',${B(2026, 7, 6, 18)},1),{a1:'k2',a2:'k3',b1:'k1',b2:'k4',deltas:{k2:20,k3:20,k1:-20,k4:-20}});
  players=players.concat([{id:'k4',name:'Kal 4',hidden:false,elo:0,atk:.5}]);
  const ein=lauf(dienstag), zwei=lauf(dienstag.concat([fremd]));
  players=players.filter(p=>p.id!=='k4');matches=_m;invalidateCache();
  return {ein,zwei};})())`));
ok(_potw.ein.woche === null && _potw.ein.zahl === 0 && !_potw.ein.news && !_potw.ein.gewertet && _potw.ein.tag === 1,
  'Eine Woche mit einem einzigen Spieltag hat keinen Player of the Week, nur den Player of the Day, und zählt nicht für Wochenkrone und Wochenkönig: ' + JSON.stringify(_potw.ein));
ok(_potw.zwei.woche === 'k0' && _potw.zwei.zahl === 1 && _potw.zwei.news && _potw.zwei.gewertet,
  'Mit einem zweiten Spieltag der Liga gibt es ihn, auch für einen, der nur an einem der beiden Tage spielt: ' + JSON.stringify(_potw.zwei));

// Das Rennen um die Woche im Feed („übernimmt die Woche") auch erst ab dem
// zweiten Spieltag: am ersten stand es neben dem Spieler des Tages und sagte
// dasselbe. Dienstag gewinnt A fünf von sechs (k0 führt), Donnerstag gewinnt
// B sechs (k2 zieht vorbei).
setNow(B(2026, 7, 6, 23, 30));
const _spitze = JSON.parse(K(`JSON.stringify((()=>{const _m=matches;
  matches=Array.from({length:6},(_,i)=>__p('d'+i,${B(2026, 7, 4, 17)}+i*600000,i<5))
    .concat(Array.from({length:6},(_,i)=>__p('t'+i,${B(2026, 7, 6, 17)}+i*600000,0)));
  invalidateCache();_cache._stories=[];
  const st=_buildStories().filter(s=>String(s.id).startsWith('wochenspitze_'));
  const tag=s=>String(s.dataRef.matchId).charAt(0);
  const r={dienstag:st.filter(s=>tag(s)==='d').length, donnerstag:st.filter(s=>tag(s)==='t').length,
    widerrufen:_storyWiderrufen({id:'wochenspitze_k0_d4',dataRef:{type:'woche_spitze',matchId:'d4'}}),
    gilt:!_storyWiderrufen({id:'wochenspitze_k2_t4',dataRef:{type:'woche_spitze',matchId:'t4'}}),
    tagNr:[_spieltagDerWoche(matches[0]),_spieltagDerWoche(matches[11])].join(',')};
  matches=_m;invalidateCache();_cache._stories=[];
  return r;})())`));
ok(_spitze.dienstag === 0 && _spitze.donnerstag >= 1 && _spitze.tagNr === '1,2',
  `Die Wochenspitze im Feed erst ab dem zweiten Spieltag der Woche (${_spitze.dienstag} am ersten, ${_spitze.donnerstag} am zweiten)`);
ok(_spitze.widerrufen && _spitze.gilt,
  'Eine schon gespeicherte Wochenspitze vom ersten Spieltag gilt nicht mehr, eine vom zweiten bleibt');

// Der Reiter „Woche" in der Liga steht immer da; bis zum zweiten Spieltag
// nennt seine Karte die Zahl der Spieltage und keinen Spieler der Woche,
// danach denselben wie die Auszeichnung. Heute ist Mittwoch,
// der 26. August; die Woche begann am Montag. Am Montag gewinnen k0 und k1
// fünf Partien, am Mittwoch k4 und k5 sechs von sieben mit mehr Elo: die
// Woche geht nach der Quote an k0, der Tag nach den Siegen an k4.
setNow(B(2026, 7, 26, 18, 40));
const _reiter = JSON.parse(K(`JSON.stringify((()=>{const _m=matches,_p=players,_per=period;
  players=['k0','k1','k2','k3','k4','k5'].map(id=>({id,name:id.toUpperCase(),hidden:false,elo:0,atk:.5}));
  const mk=(id,t,[a1,a2,b1,b2],d)=>({id,a1,a2,b1,b2,a1_pos:'atk',a2_pos:'def',b1_pos:'atk',b2_pos:'def',
    score_a:10,score_b:4,winner:'A',exp_a:.5,created_at:new Date(t).toISOString(),deltas:{[a1]:d,[a2]:d,[b1]:-d,[b2]:-d}});
  const montag=Array.from({length:5},(_,i)=>mk('m'+i,${B(2026, 7, 24, 10)}+i*3600000,['k0','k1','k2','k3'],1));
  const mittwoch=Array.from({length:6},(_,i)=>mk('x'+i,${B(2026, 7, 26, 9)}+i*3600000,['k4','k5','k2','k3'],5))
    .concat([mk('x9',${B(2026, 7, 26, 15)},['k2','k3','k4','k5'],5)]);
  const lauf=(ms,per)=>{matches=ms;period=per;tab='ranking';ligaSeasonId=null;invalidateCache();const h=_vRankingCore();
    const name=(h.match(/class="nw-name">([^<]*)</)||[])[1]||null;
    return {reiter:/data-period="week"/.test(h), folge:/data-period="season"[\\s\\S]*data-period="week"[\\s\\S]*data-period="day"[\\s\\S]*data-period="all"/.test(h),
      potw:h.includes('Player of the Week'), name, nachher:period,
      wocheAn:/data-period="week" class="on"/.test(h), zeilen:(h.match(/class="rrow/g)||[]).length,
      leiste:(h.match(/data-period="week"[^>]*>(.*?)<\\/button>/)||[])[1], karte:(h.match(/class="nw-leer">([^<]*)</)||[])[1]||null,
      knopf:((h.match(/id="potwRecapWeekBtn"[^>]*data-woche="([^"]*)"/)||[])[1]||'')+'|'+((h.match(/id="potwRecapWeekBtn"[\\s\\S]*?<b>([^<]*)<[\\s\\S]*?<i>([^<]*)</)||[]).slice(1).join('|')),
      auszeichnung:(_periodeRangliste(matchesInPeriod('week'),'woche',true)[0]||{}).id||null};};
  const null_=lauf([],'week'), ein=lauf(montag,'season'), einWoche=lauf(montag,'week');
  const zwei=lauf(montag.concat(mittwoch),'season'), zweiWoche=lauf(montag.concat(mittwoch),'week');
  const vor=(ms,tage)=>ms.map(m=>({...m,id:m.id+'v'+tage,created_at:new Date(mts(m)-tage*864e5).toISOString()}));
  const voll=montag.concat(mittwoch), pause=lauf(vor(voll,14).concat(montag),'week').knopf,
    einTag=lauf(vor(voll,14).concat(vor(montag,7),montag),'week').knopf, direkt=lauf(vor(voll,14).concat(vor(voll,7)),'week').knopf, nie=lauf(vor(montag,7),'week').knopf;
  matches=_m;players=_p;period=_per;invalidateCache();
  return {null_,ein,einWoche,zwei,zweiWoche,pause,einTag,direkt,nie};})())`));
ok(_reiter.ein.reiter && _reiter.ein.folge && _reiter.ein.leiste === 'Woche' && _reiter.null_.karte === 'noch offen · 0 von 2 Spieltagen',
  `Die Woche steht immer in der Leiste, zwischen Saison und Tag, ohne Zeichen daneben; die Karte nennt die Spieltage (${_reiter.ein.leiste}, ${_reiter.null_.karte})`);
ok(_reiter.zwei.reiter && _reiter.zwei.folge && _reiter.zweiWoche.karte === null,
  'Ab dem zweiten Spieltag zählt die Woche, und die Karte nennt den Sieger statt der Spieltage');
ok(_reiter.einWoche.nachher === 'week' && _reiter.einWoche.wocheAn && !_reiter.einWoche.name && !_reiter.einWoche.auszeichnung && _reiter.einWoche.zeilen === 4
  && _reiter.einWoche.karte === 'noch offen · 1 von 2 Spieltagen',
  `Mit einem Spieltag zeigt die Woche ihre Tabelle, aber keinen Player of the Week (${_reiter.einWoche.zeilen} Zeilen, ${_reiter.einWoche.name})`);
ok(_reiter.zweiWoche.potw && _reiter.zweiWoche.nachher === 'week'
  && _reiter.zweiWoche.auszeichnung === 'k0' && _reiter.zweiWoche.name === 'K0',
  `Die Woche nennt denselben Player of the Week wie die Auszeichnung (${_reiter.zweiWoche.name}, Auszeichnung ${_reiter.zweiWoche.auszeichnung})`);
// Der Knopf zum Rückblick: nach einer Woche ohne Partie, oder mit einem
// einzigen Spieltag, führt er zur Woche davor und nennt sie; ohne jede
// gewertete Woche fehlt er.
ok(_reiter.pause === '2026-08-10|Letzte gewertete Woche|Rückblick ansehen · KW 33' && _reiter.einTag === _reiter.pause
  && _reiter.direkt === '2026-08-17|Letzte Woche|Rückblick ansehen · KW 34' && _reiter.nie === '|',
  `Der Knopf zum Wochenrückblick geht über eine Pause zurück (${[_reiter.pause, _reiter.einTag, _reiter.direkt, _reiter.nie].join(' · ')})`);

console.log(fails ? `${fails} von ${checks} CHECKS FEHLGESCHLAGEN` : `ALLE ${checks} CHECKS BESTANDEN`);
if(fails) process.exitCode = 1;
