// ─── §8.5 Eine Auszeichnung im Detail (Popover über dem Blatt) ──────────
// ═══════════════════════════════════════════════════════════════════════════
// BADGE-DETAIL-POPOVER
// ═══════════════════════════════════════════════════════════════════════════
// Layer ÜBER dem Auszeichnungen-Sheet (z-index 120+ > Sheet 100/101).
// Zwei Modi:
//   • Erreicht  → zeigt die Matches, in denen das Badge ausgelöst wurde
//                 (aus getBadgeEarnedCache). Jeder Match-Eintrag ist klickbar:
//                 schließt Popover UND Sheet, öffnet das Match-Detail.
//   • Locked    → zeigt Fortschritt für die quantifizierbaren Badges
//                 (Partien, Serien, Elo-Schwellen, Positionen, Saisons in
//                 Folge) und rechts oben, was das erste Mal an Prestige
//                 bringt. Ohne Zähler sagt ein Satz, wann sie vergeben wird
//                 (`_badgeWann`).
//
// Schließen: Backdrop-Click, ✕ Button, ESC. KEIN closeSheet — das darunter
// liegende Auszeichnungen-Sheet bleibt scrollbar und sucht-fähig.
//
// Geöffnet wird sie überall, wo eine Auszeichnung in einem Blatt steht
// (`_bpBinden`, `data-bp`): im Profil, im Blatt einer Story, in der
// Laufbahn und in den Rückblicken. Vorher nur aus dem Profil — wer in der
// Ehrung der Woche „Player of the Week" antippte, landete im Profil des
// Spielers und suchte die Auszeichnung dort zwischen sechzig anderen. Sie
// liegt deshalb über dem Blatt einer Story (`.bp-bg` über `.nd-bg`).
// ═══════════════════════════════════════════════════════════════════════════

// Helper: Matches, in denen das Badge für DIESEN Spieler gefeuert wurde.
// Nutzt den globalen Badge-Earned-Cache (chronologischer Walk in §7.4).
// Für saison-/karriere-aggregierte Badges (kein fire-Trigger) ist die Liste
// leer — wir zeigen dann den count ohne Match-Liste.
function _badgeFireMatches(playerId, badgeId){
  const map = getBadgeEarnedCache();
  const hits = [];
  for(const mid in map){
    if(map[mid].some(e => e.playerId === playerId && e.badge.id === badgeId)){
      const mObj = matches.find(m => m.id === mid);
      if(mObj) hits.push(mObj);
    }
  }
  return hits.sort((a,b) => mts(b)-mts(a));
}

// Wann eine Auszeichnung ohne Partie kam: mit dem Schluss eines Tages, einer
// Woche oder eines Monats (`EHRUNG_SCHLUSS`) [§11.6f], je Schluss gezählt
// wie in der Ehrung, eine Millisekunde davor gegen ihn
// (`_ehrungSchlussPosten`). Vorher stand dort „Diese Auszeichnung wird über
// Saison-/Karriere-Daten ermittelt", und für welche Woche jemand Spieler der
// Woche war, stand nirgends. Die jüngste zuerst, wie die Partien.
function _badgeSchluesse(badgeId, playerId){
  const def = BADGES.find(x => x.id === badgeId);
  const arten = ['tag', 'woche', 'monat'].filter(k => EHRUNG_SCHLUSS[k].includes(badgeId));
  if(!def || !arten.length) return [];
  const tage = new Set(), wochen = new Set(), monate = new Set();
  (matches || []).forEach(m => { const t = mts(m);
    tage.add(tagKey(t)); wochen.add(wochenBeginn(new Date(t)).getTime()); monate.add(seasonOf(t).id); });
  const zeiten = [];
  if(arten.includes('tag')) tage.forEach(k => { const d = new Date(k + 'T00:00:00'); d.setHours(23, 59, 0, 0);
    zeiten.push({art:'tag', T:d.getTime(), k}); });
  if(arten.includes('woche')) wochen.forEach(ab => { const e = new Date(ab); e.setDate(e.getDate() + 7);
    zeiten.push({art:'woche', T:e.getTime(), k:tagKey(ab), ab}); });
  if(arten.includes('monat')) monate.forEach(sid => zeiten.push({art:'monat', T:seasonEnd(sid).getTime(), k:sid}));
  const jetzt = Date.now(), out = [];
  zeiten.filter(z => z.T <= jetzt).sort((x, y) => y.T - x.T).forEach(z => {
    let a = 0, n = 0;
    try { a = def.count(playerId, _partienBis(z.T - 1), z.T - 1) || 0; n = def.count(playerId, _partienBis(z.T), z.T) || 0; }
    catch(e){ return; }
    if(n > a) out.push(Object.assign(z, {mal:n - a}));
  });
  return out;
}
const _BP_SCHLUSS_WORT = {tag:['an einem Tag', 'an # Tagen'], woche:['in einer Woche', 'in # Wochen'],
  monat:['in einem Monat', 'in # Monaten']};
function _badgeSchlussKopf(sl){
  const arten = [...new Set(sl.map(z => z.art))];
  if(arten.length !== 1) return `Geholt ${sl.reduce((n, z) => n + z.mal, 0)}-mal`;
  return 'Geholt ' + _BP_SCHLUSS_WORT[arten[0]][sl.length === 1 ? 0 : 1].replace('#', sl.length);
}
function _badgeSchlussZeile(z){
  const was = z.art === 'tag' ? datumFmt(new Date(z.k + 'T12:00:00'), 'tmj')
    : z.art === 'woche' ? `${datumFmt(z.ab, 'tm')} bis ${datumFmt(z.T - 1, 'tm')}`
    : seasonLabel(z.k);
  // Ein Monat ohne Eintrag in der Tafel der Saisons hat keinen Rückblick.
  const ziel = z.art !== 'monat' || (seasons || []).some(x => x.id === z.k);
  const wohin = z.art === 'tag' ? 'Rückblick auf den Tag' : z.art === 'woche' ? 'Rückblick auf die Woche' : 'Rückblick auf den Monat';
  return `<div class="bp-match"${ziel ? ` data-bp-zeit="${esc(z.art + '|' + z.k)}"` : ''}>
    <div class="bp-match-date">${esc(was)}${z.mal > 1 ? ` <span class="num">×${z.mal}</span>` : ''}</div>
    ${ziel ? `<div class="bp-match-score bp-schluss">${esc(wohin)}</div>
    <div class="bp-match-arr">›</div>` : ''}
  </div>`;
}
// Aus der Detailansicht weiter: sie schließt, und eine offene Story auch —
// das Ziel ist ein Blatt, und das liegt unter der Story (`sheetNav`).
// Zurück aus dem Ziel steht die Auszeichnung wieder offen, und darunter die
// Story, aus der sie kam [§6.1]: vorher stand nur das Blatt darunter da,
// und der Weg zur Auszeichnung war ein zweites Mal zu gehen.
function _bpWeiter(fn){
  const bp = document.getElementById('bp'), bid = bp && bp._bid, bpid = bp && bp._pid;
  closeBadgePopover();
  const story = _ndZurueckFn();
  if(story) closeNewsDetail();
  sheetNav(() => { try { fn(); } catch(e){} }, () => { if(story) story(); if(bid) showBadgePopover(bid, bpid); });
}
// Jede Auszeichnung in einem Blatt öffnet ihre Detailansicht: `data-bp` ist
// die Auszeichnung, `data-bp-pid` der Spieler, für den sie gilt. Sie steht
// oft in einer Zeile, die ins Profil führt; der Klick gehört dann ihr.
function _bpBinden(root){
  if(!root) return;
  root.querySelectorAll('[data-bp][data-bp-pid]').forEach(el => {
    el.onclick = e => {
      // Ein Gesicht darin führt weiter ins Profil.
      const innen = e.target && e.target.closest ? e.target.closest('[data-pid]') : null;
      if(innen && innen !== el && el.contains(innen)) return;
      e.stopPropagation();
      showBadgePopover(el.dataset.bp, el.dataset.bpPid);
    };
  });
}

// Helper: Fortschritt für quantifizierbare Locked-Badges. Returnt
// {cur, tgt, label} oder null wenn kein einfacher Fortschritt definierbar ist.
function _badgeProgress(badgeId, playerId){
  const playerMs = matches.filter(m => matchOf(playerId, m));
  switch(badgeId){
    case 'first_match':
      return {cur: Math.min(playerMs.length, 1), tgt: 1, label: 'Partien'};
    case 'games25':
      return {cur: Math.min(playerMs.length, 25), tgt: 25, label: 'Partien'};
    case 'games150':
      return {cur: Math.min(playerMs.length, 150), tgt: 150, label: 'Partien'};
    // v9.17: einsehbarer Zähler für die goldenen Langzeit-Auszeichnungen.
    // playerMs ist bereits „alle Matches dieses Spielers" (= countGames), die
    // Siege kommen aus derselben Menge (= countWins) — keine zweite Rechnung.
    case 'games250':
      return {cur: Math.min(playerMs.length, 300), tgt: 300, label: 'Partien'};
    case 'wins200': {
      const w = playerMs.filter(m => won(playerId, m)).length;
      return {cur: Math.min(w, 300), tgt: 300, label: 'Siege'};
    }
    case 'def50': {
      const def = playerMs.filter(m => {
        const slot=m.a1===playerId?'a1':m.a2===playerId?'a2':m.b1===playerId?'b1':'b2';
        return m[slot+'_pos']==='def';
      }).length;
      return {cur: Math.min(def, 50), tgt: 50, label: 'Partien in der Abwehr'};
    }
    case 'atk50': {
      const atk = playerMs.filter(m => {
        const slot=m.a1===playerId?'a1':m.a2===playerId?'a2':m.b1===playerId?'b1':'b2';
        return m[slot+'_pos']==='atk';
      }).length;
      return {cur: Math.min(atk, 50), tgt: 50, label: 'Partien im Sturm'};
    }
    case 'streak5':
    case 'streak10':
    case 'streak15':
    case 'streak20': {
      const best = longestPlayerStreak(playerId, matches);
      const tgts = {streak5:5, streak10:10, streak15:15, streak20:20};
      const tgt = tgts[badgeId];
      return {cur: Math.min(best, tgt), tgt, label: 'längste Serie'};
    }
    case 'climber_100':
    case 'dominator_400':
    case 'dynasty_600': {
      // v9.18: Die Marke ist jede Saison neu erreichbar — der Balken zeigt
      // deshalb den Höchststand der LAUFENDEN Saison, nicht den Allzeit-Peak.
      // start_elo abziehen, damit "0/100" intuitiv ist (nicht "1000/1100").
      let curPeak = 0;
      try {
        const sp = seasonPeakElos()[currentSeason().id] || {};
        if(sp[playerId] != null) curPeak = Math.round(sp[playerId] - cfg.start_elo);
      } catch(e){}
      const tgts = {climber_100:100, dominator_400:400, dynasty_600:600};
      const tgt = tgts[badgeId];
      return {cur: Math.max(0, Math.min(curPeak, tgt)), tgt, label: 'Saison-Elo über Start'};
    }
    case 'allrounder': {
      // 20 Siege als Sturm UND 20 als Abwehr — wir zeigen den kleineren Wert
      const stats = playerStats(playerId);
      const atkW = stats.atkW || 0, defW = stats.defW || 0;
      const cur = Math.min(atkW, defW, 20);
      return {cur, tgt: 20, label: 'Siege auf der schwächeren Position'};
    }
    case 'mr_perfect': {
      // Dieselbe Zählung wie mr_disaster, für die Siege 10:0: vorher fehlte
      // der Balken, und dort stand der allgemeine Satz.
      const n = matchesInSeason(currentSeason().id).filter(m => matchOf(playerId,m) && won(playerId,m)
        && goalsFor(playerId,m)===10 && goalsAgainst(playerId,m)===0).length;
      return {cur: Math.min(n, 3), tgt: 3, label: 'Siege 10:0 in dieser Saison'};
    }
    case 'mr_disaster': {
      // Aktuelle Saison: wie viele 0:10-Niederlagen hat der Spieler bereits?
      // Spiegel zu mr_perfect-Fortschritt (würde gleich aussehen).
      const sid = currentSeason().id;
      const seasonMs = matchesInSeason(sid);
      const disasters = seasonMs.filter(m => matchOf(playerId,m) && !won(playerId,m)
        && goalsFor(playerId,m)===0 && goalsAgainst(playerId,m)===10).length;
      return {cur: Math.min(disasters, 3), tgt: 3, label: 'Niederlagen 0:10 in dieser Saison'};
    }
    // nemesis: siehe _badgeStreakState — dort als „Aktueller Lauf" (locked + unlocked).
  }
  return null;
}

// Aktueller (laufender) Zähler für Kontext-/Serien-Badges, der sich je nach
// Spielverlauf wieder zurücksetzt (z. B. „Zittersiege in Folge"). Anders als
// _badgeProgress (kumulativer Rekord/Bestwert) zeigt das den LEBENDEN Stand
// bis zum letzten Match — also wie nah der Spieler an der nächsten Auslösung ist.
// Reused die Loop-Logik der jeweiligen count*-Funktion, gibt aber den End-Wert
// des laufenden Zählers zurück statt der Anzahl der Auslösungen.
// Läuft nur beim Öffnen des Badge-Popovers (Klick) → keine Render-Hotpath-Kosten.
// Rückgabe: {cur, tgt, label, hint} · für Wochentag-Badges {weekdays:Set, tgt,
// label, kind:'weekday'} · sonst null (Badge hat keinen resettbaren Zähler).
function _badgeStreakState(badgeId, playerId){
  if(badgeId === 'award_collector'){
    // Reset pro Saison: laufender Stand der AKTUELLEN Saison (5 Tagessiege UND
    // 2 Wochensiege nötig). Wiederverwendung von countDayWins/countPeriodWins auf
    // den (bereits gecachten) Saison-Matches — beide schließen den laufenden Tag
    // bzw. die laufende Woche aus, zählen also nur abgeschlossene Perioden.
    const sid = currentSeason().id;
    const key = 'awColl_'+playerId+'_'+sid+'_'+matches.length+'_'+_cache.version;
    if(!_cache._awColl) _cache._awColl = {};
    let res = _cache._awColl[key];
    if(!res){
      // Mit der Version im Schluessel waechst der Topf sonst ueber jede Version mit.
      _topfDeckel(_cache._awColl, 60);
      const seasonMs = matchesInSeason(sid);
      res = { potd: countDayWins(playerId, seasonMs), potw: countPeriodWins(playerId, seasonMs, 'week') };
      _cache._awColl[key] = res;
    }
    return {
      kind:'dual',
      metrics:[
        {cur:res.potd, tgt:5, label:'Tagessiege'},
        {cur:res.potw, tgt:2, label:'Wochensiege'}
      ],
      // In Worten, ohne „Reset": der Satz stand in Schreibmaschinenschrift und
      // brach mitten in der Aufzählung um.
      hint:'Beide Ziele in derselben Saison. Mit der nächsten beginnt die Zählung von vorn.'
    };
  }
  if(badgeId === 'allwetter'){
    // Dieselben Wochentage, die die Auszeichnung zählt — als Menge für die Chips.
    const weekdays = _allwetterTage(playerId);
    return {weekdays, tgt:5, label:'Wochentage als Tagessieger', kind:'weekday'};
  }

  if(badgeId === 'untouchable'){
    // Der offene Lauf aus derselben Schleife wie die Zählung (§7.3); die
    // laufende Saison zählt erst, wenn sie zu ist, ihr Platz steht im Satz.
    // Beide Läufe beginnen nach dreien neu und stehen nie über dem Ziel: der
    // Hinweis ist deshalb ein ganzer Satz, nicht das Stück, an das „dann
    // beginnt der nächste" angehängt wird.
    const platz = _bpSaisonPlatz(playerId);
    return {cur:_untouchableLauf(playerId).lauf, tgt:3, label:'Saisons in Folge in den Top 3',
      hint:'Gezählt wird jede abgeschlossene Saison, eine außerhalb der Top 3 setzt zurück'
        + (platz ? `. In der laufenden steht ${pname(playerId)} gerade auf Platz ${platz}.` : '.')};
  }
  if(badgeId === 'godly_streak'){
    return {cur:_goetterLauf(playerId).lauf, tgt:3, label:'Spieltage in Folge als Player of the Day',
      hint:'Ein Spieltag ohne den Titel setzt zurück, ein Spieltag ohne Einsatz nicht.'};
  }

  // Alle übrigen Fälle laufen chronologisch durch die Matches des Spielers.
  const ordered = matches.filter(m => matchOf(playerId,m))
    .sort((a,b) => mts(a)-mts(b));

  switch(badgeId){
    case 'nerves_of_steel': {
      // Zittersiege (10:9) in Folge — nicht-knappe Partien überspringen die Serie
      // ohne sie zu brechen; nur eine knappe Niederlage (9:10) setzt zurück.
      let cur = 0;
      ordered.forEach(m => {
        const gf=goalsFor(playerId,m), ga=goalsAgainst(playerId,m);
        const isClose=(gf===10&&ga===9)||(gf===9&&ga===10);
        if(!isClose) return;
        cur = won(playerId,m) ? cur+1 : 0;
      });
      return {cur, tgt:3, label:'Zittersiege in Folge', hint:'Setzt bei knapper Niederlage (9:10) zurück'};
    }
    case 'krimi': {
      // Partien mit Tordifferenz ≤ 2 in Folge — ein klares Ergebnis bricht die Serie.
      let cur = 0;
      ordered.forEach(m => {
        cur = Math.abs(m.score_a-m.score_b) <= 2 ? cur+1 : 0;
      });
      return {cur, tgt:5, label:'Krimis in Folge (höchstens 2 Tore Unterschied)', hint:'Setzt bei klarem Ergebnis (mehr als 2 Tore Unterschied) zurück'};
    }
    case 'repeat_score': {
      // Siege mit identischem Endstand in Folge — Niederlage oder anderer Score bricht.
      let lastScore=null, cur=0;
      ordered.forEach(m => {
        if(!won(playerId,m)){cur=0;lastScore=null;return;}
        const score=goalsFor(playerId,m)+':'+goalsAgainst(playerId,m);
        if(score===lastScore) cur++; else {cur=1;lastScore=score;}
      });
      return {cur, tgt:3, label:'Siege mit gleichem Endstand in Folge', hint:'Setzt bei Niederlage oder anderem Ergebnis zurück'};
    }
    case 'krimi_loser': {
      let cur = 0;
      ordered.forEach(m => { cur = !won(playerId, m) && Math.abs(m.score_a - m.score_b) <= 2 ? cur + 1 : 0; });
      return {cur, tgt:3, label:'knappe Niederlagen in Folge', hint:'Setzt bei einem Sieg oder mehr als 2 Toren Unterschied zurück'};
    }
    case 'losing5': {
      let cur=0;
      ordered.forEach(m => { cur = won(playerId,m) ? 0 : cur+1; });
      return {cur, tgt:5, label:'Niederlagen in Folge', hint:'Setzt bei einem Sieg zurück'};
    }
    case 'streak5': case 'streak10': case 'streak15': case 'streak20': {
      const tgts={streak5:5,streak10:10,streak15:15,streak20:20};
      let cur=0;
      ordered.forEach(m => { cur = won(playerId,m) ? cur+1 : 0; });
      return {cur, tgt:tgts[badgeId], label:'Siege in Folge', hint:'Setzt bei einer Niederlage zurück'};
    }
    case 'nemesis': {
      // Aktueller Niederlagen-Streak gegen denselben Gegner (max. über alle Gegner).
      // Eine Reihe gegen einen Ruheständler läuft nie weiter und reißt nie
      // [§C40]: für einen Aktiven zählen nur Gegner, die noch spielen, sonst
      // stand dort für immer „3 von 5".
      const vs = {}, zaehlt = imRuhestand(playerId) ? sichtbar : ligaAktiv;
      ordered.forEach(m => {
        const onA = (playerId===m.a1||playerId===m.a2);
        const w = (onA && m.winner==='A') || (!onA && m.winner==='B');
        const opps = (onA ? [m.b1,m.b2] : [m.a1,m.a2]).filter(o => zaehlt(o));
        if(w) opps.forEach(o => { vs[o] = 0; });
        else  opps.forEach(o => { vs[o] = (vs[o]||0) + 1; });
      });
      const cur = Object.values(vs).reduce((a,b) => a>b?a:b, 0);
      return {cur, tgt:5, label:'Niederlagen gegen denselben Gegner in Folge', hint:'Setzt bei einem Sieg gegen diesen Gegner zurück'};
    }
  }
  return null;
}

// Rendert den „Aktueller Lauf"-Abschnitt für ein Kontext-/Serien-Badge.
// Gibt '' zurück, wenn das Badge keinen resettbaren Zähler hat.
const _WEEKDAY_ABBR = ['Mo','Di','Mi','Do','Fr','Sa','So']; // Index = (getDay()+6)%7
function _badgeStreakSectionHtml(badgeId, playerId, rarity){
  const st = _badgeStreakState(badgeId, playerId);
  if(!st) return '';
  if(st.kind === 'dual'){
    // Zwei parallele Ziele (z. B. Award-Sammler: Tagessiege + Wochensiege).
    const bars = st.metrics.map(mt => {
      const done = mt.cur >= mt.tgt;
      const pct = Math.round(Math.min(mt.cur / mt.tgt, 1) * 100);
      return `
      <div class="bp-prog">
        <div class="bp-prog-bar"><div class="bp-prog-fill ${rarity}" style="width:${pct}%"></div></div>
        <div class="bp-prog-label">
          <span>${done ? mt.cur : mt.cur + ' / ' + mt.tgt} <span class="bp-prog-target">${esc(mt.label)}</span></span>
          <span>${done?'✓':pct+'\u00A0%'}</span>
        </div>
      </div>`;
    }).join('');
    return `
      <div class="bp-section">Aktuelle Saison</div>
      ${bars}
      <div class="bp-run-hint">${esc(st.hint)}</div>`;
  }
  if(st.kind === 'weekday'){
    const have = st.weekdays.size;
    const chips = _WEEKDAY_ABBR.map((abbr, i) => {
      // i = (getDay()+6)%7 → 0=Mo … 6=So; zurückrechnen auf getDay()
      const jsDay = (i + 1) % 7;
      const on = st.weekdays.has(jsDay);
      return `<div class="bp-wd ${on?'on':''}">${abbr}</div>`;
    }).join('');
    return `
      <div class="bp-section">Wochentage gesammelt</div>
      <div class="bp-weekdays">${chips}</div>
      <div class="bp-run-label"><span>${have} / ${st.tgt} <span class="bp-prog-target">${esc(st.label)}</span></span></div>`;
  }
  const cur = st.cur || 0;
  const pct = Math.round(Math.min(cur / st.tgt, 1) * 100);
  // Ein Lauf über dem Ziel hat die Auszeichnung schon gebracht und zählt
  // nur weiter: dort stand „9 / 5 · 100 %", als liefe ein Zähler über, und
  // nichts sagte, dass der nächste erst nach dem Zurücksetzen beginnt.
  const erreicht = cur >= st.tgt;
  return `
    <div class="bp-section">Aktueller Lauf</div>
    <div class="bp-prog">
      <div class="bp-prog-bar"><div class="bp-prog-fill ${rarity}" style="width:${pct}%"></div></div>
      <div class="bp-prog-label">
        <span>${erreicht ? cur : cur + ' / ' + st.tgt} <span class="bp-prog-target">${esc(st.label)}</span></span>
        <span>${erreicht ? 'erreicht' : pct + '\u00A0%'}</span>
      </div>
    </div>
    <div class="bp-run-hint">${esc(erreicht ? 'Dieser Lauf ist schon gezählt. ' + st.hint + ', dann beginnt der nächste.' : st.hint)}</div>`;
}

// Der Platz in der laufenden Saison, wie ihn die Tabelle zeigt (`saisonRang`).
function _bpSaisonPlatz(playerId){
  try { return saisonRang(currentSeason().id).findIndex(e => e.id === playerId) + 1; }
  catch(e){ return 0; }
}

// Wann eine fehlende Auszeichnung kommen kann, wo kein Zähler sie misst.
// Vorher stand bei jeder derselbe Satz, „Erreichbar in einer der nächsten
// Partien oder über die Saison": beim Meister, den erst das Ende der Saison
// vergibt, beim Player of the Week, der an einer Woche hängt, und beim
// Untouchable, der drei Saisons verlangt. Der Zeitpunkt steht in
// `EHRUNG_SCHLUSS` und im Schluss des Tages der Auszeichnungen (§7.4).
function _badgeWann(badgeId, playerId){
  if(imRuhestand(playerId)) return 'Mit dem Karriereende nicht mehr erreichbar.';
  if(EHRUNG_SCHLUSS.monat.includes(badgeId)){
    const platz = badgeId === 'champion' || badgeId === 'vice_champion' ? _bpSaisonPlatz(playerId) : 0;
    return 'Vergeben am Ende einer Saison.'
      + (platz ? ` In der laufenden steht ${pname(playerId)} gerade auf Platz ${platz}.` : '');
  }
  if(EHRUNG_SCHLUSS.woche.includes(badgeId)) return 'Vergeben am Ende einer Kalenderwoche.';
  // Schwarzer Tag und Zusammenbruch fallen wie der Comeback-Tag erst, wenn
  // der Spieltag zu ist; in der Ehrung stehen sie nicht, weil sie nichts ehren.
  if(EHRUNG_SCHLUSS.tag.includes(badgeId) || badgeId === 'black_day' || badgeId === 'crash_day')
    return 'Vergeben am Ende eines Spieltags.';
  return 'Möglich schon in der nächsten Partie.';
}

function showBadgePopover(badgeId, playerId){
  const b = BADGES.find(x => x.id === badgeId); if(!b) return;
  const r = rarityOf(b.id);
  const rarityLabel = (RARITY_META[r] && RARITY_META[r].label) || '';
  const earned = getCachedBadges(playerId);
  const cnt = (earned.find(e => e.id === badgeId)||{}).count || 0;
  const unlocked = cnt > 0;
  const isRepeatable = !badgeEinmalig(b.id);

  // ─── Body je nach Modus ───
  let bodyHtml;
  if(unlocked){
    // Match-Liste (für fire-basierte Badges)
    const hits = _badgeFireMatches(playerId, badgeId);
    if(hits.length){
      // Jede Partie, in der sie ausgelöst wurde. Nach acht stand „+ 12
      // weitere", und gerade die häufigen Auszeichnungen zeigten damit fast
      // nichts von dem, was die Zahl darüber zählt.
      const rowsHtml = hits.map(m => {
        const date = new Date(m.created_at);
        const dateStr = datumFmt(date, 'tmj');
        const onA = (playerId===m.a1||playerId===m.a2);
        const myGf = onA?m.score_a:m.score_b;
        const myGa = onA?m.score_b:m.score_a;
        const won = (onA&&m.winner==='A')||(!onA&&m.winner==='B');
        const col = won ? 'var(--acid)' : 'var(--red)';
        return `<div class="bp-match" data-mid="${esc(m.id)}">
          <div class="bp-match-date">${dateStr}</div>
          <div class="bp-match-score" style="color:${col}">${myGf} : ${myGa}</div>
          <div class="bp-match-arr">›</div>
        </div>`;
      }).join('');
      bodyHtml = `
        <div class="bp-section">Geholt in ${hits.length} ${hits.length===1?'Partie':'Partien'}</div>
        ${rowsHtml}`;
    } else {
      // Ohne Partie: der Tag, die Woche oder der Monat, dessen Schluss sie
      // vergab, und ein Tippen öffnet dessen Rückblick.
      const sl = _badgeSchluesse(badgeId, playerId);
      bodyHtml = sl.length ? `
        <div class="bp-section">${esc(_badgeSchlussKopf(sl))}</div>
        ${sl.map(_badgeSchlussZeile).join('')}` : `
        <div class="bp-section">Status</div>
        <div class="bp-locked-hint">
          Sie hängt an keiner einzelnen Partie.
          ${isRepeatable
            ? `<br><br><span class="bp-locked-em">${cnt}×</span> bisher erreicht.`
            : `<br><br><span class="bp-locked-em">Freigeschaltet.</span>`}
        </div>`;
    }
  } else {
    // Locked — Fortschritt oder Hinweis
    const prog = _badgeProgress(badgeId, playerId);
    if(prog){
      const pct = Math.round(prog.cur / prog.tgt * 100);
      bodyHtml = `
        <div class="bp-section">Fortschritt</div>
        <div class="bp-prog">
          <div class="bp-prog-bar"><div class="bp-prog-fill ${r}" style="width:${Math.min(pct,100)}%"></div></div>
          <div class="bp-prog-label">
            <span>${prog.cur} / ${prog.tgt} <span class="bp-prog-target">${esc(prog.label)}</span></span>
            <span>${pct}\u00A0%</span>
          </div>
        </div>`;
    } else if(!_badgeStreakState(badgeId, playerId)){
      // Ohne Zähler: wann sie vergeben wird. Wo ein laufender Zähler steht
      // (darunter), sagt er es selbst. Ohne Befehl in Du-Form: hier stand
      // einmal „Erfüll die Voraussetzung im nächsten Spiel". Eine Schande ist
      // nicht „erreicht".
      bodyHtml = `
        <div class="bp-section">Status</div>
        <div class="bp-locked-hint">
          Noch <span class="bp-locked-em">${r === 'negative' ? 'nicht passiert' : 'nicht erreicht'}</span>.<br>
          ${esc(_badgeWann(badgeId, playerId))}
        </div>`;
    } else {
      bodyHtml = '';
    }
  }

  // Kontext-/Serien-Badges: laufender Zähler (resettet je nach Spielverlauf).
  // Erscheint zusätzlich zur Match-Liste/zum Fortschritt — sowohl locked als
  // auch unlocked, damit man sieht, wie nah man an der nächsten Auslösung ist.
  bodyHtml += _badgeStreakSectionHtml(badgeId, playerId, r);

  // Was die Auszeichnung zum Prestige beiträgt, klein unter ihrem Zähler:
  // derselbe Posten wie in der Laufbahn (`prestigeOf().quellen`), nicht neu
  // gerechnet, sonst stünden irgendwann zwei Zahlen für dieselbe Sache
  // [§C27]. Negative Auszeichnungen tragen nichts und zeigen nichts.
  let prestigeTxt = '';
  if(unlocked && playerId){
    let q = null;
    try { q = ((prestigeOf(playerId) || {}).quellen || []).find(x => x.q === 'auszeichnung' && x.id === badgeId); } catch(e){ q = null; }
    if(q && q.p > 0){
      const v = Math.round(q.p * 10) / 10;
      prestigeTxt = `<div class="bp-status-p num">+${(Number.isInteger(v) ? String(v) : v.toFixed(1)).replace('.', ',')} Prestige</div>`;
    }
  }
  // Solange sie fehlt, steht an derselben Stelle, was das erste Mal bringt —
  // derselbe Posten, den die Laufbahn danach zeigt (`auszeichnungsTeilwert`).
  // Vorher stand dort nichts, und wofür sich eine Auszeichnung lohnt, sah man
  // erst, wenn man sie hatte. Nach dem Karriereende bringt keine mehr etwas.
  let offenHtml = '';
  if(!unlocked && playerId && !imRuhestand(playerId)){
    let p1 = 0;
    try { p1 = auszeichnungsTeilwert(badgeId, 1); } catch(e){ p1 = 0; }
    if(p1 > 0) offenHtml = `<div class="bp-status offen"><div class="bp-status-count num">+${String(Math.round(p1 * 10) / 10).replace('.', ',')}</div><div class="bp-status-label">Prestige</div><div class="bp-status-p">beim ersten Mal</div></div>`;
  }
  // Status-Pill rechts oben in der Card (×N oder "Freigeschaltet")
  const statusHtml = unlocked
    ? (isRepeatable
        ? `<div class="bp-status"><div class="bp-status-count" style="color:${{legendary:'var(--gold)',rare:'var(--purple)',common:'var(--acid)',negative:'var(--red)'}[r]||'var(--ink)'}">×${cnt}</div><div class="bp-status-label">erreicht</div>${prestigeTxt}</div>`
        : `<div class="bp-status"><div class="bp-status-count" style="color:${{legendary:'var(--gold)',rare:'var(--purple)',common:'var(--acid)',negative:'var(--red)'}[r]||'var(--ink)'}">✓</div><div class="bp-status-label">freigeschaltet</div>${prestigeTxt}</div>`)
    : offenHtml;

  // Neben Schließen der Weg in die Laufbahn des Spielers: dort steht der
  // Posten mit seiner Staffel und neben allen anderen Quellen.
  const laufbahnKnopf = playerId && (pmap() || {})[playerId] ? `<button class="bp-close" id="bpLaufbahnBtn">Laufbahn</button>` : '';
  const bp = document.getElementById('bp');
  const bpBg = document.getElementById('bpBg');
  bp._bid = badgeId; bp._pid = playerId;
  bp.innerHTML = `
    <div class="bp-head">
      <div class="bp-ic ${unlocked?r:'locked'}">${unlocked ? badgeIc(b, '24px') : svgI('lock')}</div>
      <div style="flex:1;min-width:0">
        <div class="bp-title">${esc(b.name)}</div>
        <div class="bp-desc">${esc(b.desc)}</div>
        <div class="bp-rarity">${esc(rarityLabel)}</div>
      </div>
      ${statusHtml}
    </div>
    ${bodyHtml}
    <div class="bp-fuss${laufbahnKnopf ? ' zwei' : ''}">${laufbahnKnopf}<button class="bp-close" id="bpCloseBtn">Schließen</button></div>
  `;
  bpBg.classList.add('show');
  _zurueckAbgleichen();
  bp.scrollTop = 0;
  _fensterLicht(bp, 'weiss');
  _verdecken('bp', true);
  // Eine Partie öffnet ihr Blatt, ein Tag, eine Woche, ein Monat seinen
  // Rückblick, über dem Blatt darunter gestapelt (`_bpWeiter`).
  bp.querySelectorAll('.bp-match[data-mid]').forEach(el => {
    el.onclick = () => { const mid = el.dataset.mid; _bpWeiter(() => showMatchDetail(mid)); };
  });
  bp.querySelectorAll('.bp-match[data-bp-zeit]').forEach(el => {
    el.onclick = () => {
      const [art, k] = String(el.dataset.bpZeit).split('|');
      // Ein Monat ohne gespeicherten Saison-Eintrag öffnet trotzdem seinen
      // Rückblick: `showSeasonRecap(undefined)` warf, und der Tipp tat nichts.
      const se = art === 'monat' ? (seasons || []).find(x => x.id === k) || {id:k} : null;
      _bpWeiter(() => art === 'tag' ? showPotdRecap({force:true, tag:k}) : art === 'woche' ? showPotwRecap({woche:k})
        : showSeasonRecap(se));
    };
  });
  document.getElementById('bpCloseBtn').onclick = closeBadgePopover;
  const lb = document.getElementById('bpLaufbahnBtn');
  if(lb) lb.onclick = () => _bpWeiter(() => showLaufbahn(playerId));
}

function closeBadgePopover(){
  const bpBg = document.getElementById('bpBg');
  if(bpBg) bpBg.classList.remove('show');
  _fensterZu(bpBg, document.getElementById('bp'), 'bp');
  _zurueckAbgleichen();
}

