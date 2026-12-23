// ╔═══ §5.1 ─── VIEW: RANKING ──────────────────────────────────────────╗
//     Zeigt Saison/Woche/Tag/Gesamt-Rangliste, Hall of Fame, POTW/POTD.
// ╚═════════════════════════════════════════════════════════════════════════╝
function vRanking(){
  // Ein abgeschlossener Monat ist Geschichte [§C40].
  const sid = period==='season' && ligaSeasonId && ligaSeasonId !== currentSeason().id ? ligaSeasonId : null;
  return geschichteHtml(_vRankingCore() + _seasonToolsHtml(), sid ? seasonEnd(sid).getTime() : null);
}
// v9: „Saison-Tools" am Ende der Rangliste — Recap + Positionsverlauf, aus dem
// App-Header hierher verschoben (Idee E). Konditional wie die alten Buttons:
//   • Recap nur wenn eine vergangene Saison existiert
//   • Positionsverlauf nur wenn die aktuelle Saison ≥1 Match hat
// Leichtgewichtig: nur zwei billige Längen-Checks (matchesInSeason ist gecached).
function _seasonToolsHtml(){
  // Die Werkzeuge gehören zu der Saison, die DARÜBER steht. Sie hingen an
  // currentSeason(): wer im Liga-Tab den Mai ansah, bekam trotzdem den
  // Rückblick auf den August angeboten — und den Positionsverlauf gar nicht,
  // weil der laufende Monat noch keine Partie hatte. Beide Angebote handelten
  // von etwas anderem als die Tabelle darunter.
  const cur = currentSeason();
  const sid = ligaSaisonId();
  const laeuft = sid === cur.id;
  // Die Ewige Tafel ist alle Saisons zugleich: Verlauf und Rückblick eines
  // Monats standen unter ihr, als gehörten sie zu ihr. Unter Gesamt bleibt
  // nur die Tafel der Ruheständler, die zur Laufbahn gehört.
  const gesamt = period === 'all';
  // Der Verlauf braucht Partien — in einer Saison ohne eine einzige gäbe es
  // nichts zu zeichnen.
  const hasPos = !gesamt && matchesInSeason(sid).length > 0;
  // Die jüngste abgeschlossene zuerst, egal in welcher Reihenfolge die
  // Saisons geladen wurden: aufsteigend sortiert stand hier der Mai.
  const past = seasons.filter(s => s.id !== cur.id)
    .sort((a, b) => String(b.start_date).localeCompare(String(a.start_date)));
  // Zurückblicken lässt sich nur auf eine abgeschlossene Saison. Steht die
  // laufende oben, bleibt es beim letzten abgeschlossenen Monat.
  const recapS = laeuft ? past[0] : seasons.find(s => s.id === sid);
  const hasRecap = !gesamt && !!recapS;
  // Die Ruheständler stehen unter Gesamt, zu und am Ende [§C40]: die Ewige
  // Tafel darüber vergleicht nur, wer noch spielt, und ihre Laufbahn ist
  // trotzdem nicht weg.
  const ruhe = gesamt ? ruhestandSpieler() : [];
  const ruheHtml = ruhe.length ? einblickHtml('ruhe_liga', ruhe.length === 1 ? 'ein Spieler' : ruhe.length + ' Spieler') : '';
  if(!hasPos && !hasRecap && !ruheHtml) return '';
  const recapIc = `<svg viewBox="0 0 24 24"><path d="M7 4v6a5 5 0 0010 0V4H7zM7 4H4v2a3 3 0 003 3M17 4h3v2a3 3 0 01-3 3M12 15v3M9 21h6"/></svg>`;
  const posIc   = `<svg viewBox="0 0 24 24"><path d="M5 21V11M12 21V7M19 21V3M3 21h18"/></svg>`;
  let cards = '';
  // Die Saison steht am Knopf, nicht im Zustand: der Zustand kann sich
  // zwischen Zeichnen und Klick geändert haben, das Attribut nicht.
  // ── Der Positionsverlauf zeigt, was er enthält [§C27] ──────────────
  // Er war eine Kachel mit einem Zeichen und einem Monatsnamen, und wie die
  // Saison gelaufen ist, sah man erst nach dem Tippen. Danach trug er die
  // Elo der ersten drei — eine andere Grafik als das Blatt, das er öffnet.
  // Jetzt zeigt er den Verlauf selbst, vereinfacht (`posvVorschauHtml`):
  // jede Linie, ohne Gesichter und Achsen. Er steht UNTER der Rangliste:
  // oben bleibt die Rangliste das Wichtigste.
  if(hasPos){
    let bild = '';
    try { bild = posvVorschauHtml(sid); } catch(e){ bild = ''; }
    cards += `<button type="button" class="st-card pos${bild ? ' gross' : ''}" data-seasontool="pos"
      data-sid="${esc(sid)}">
      <span class="st-k"><span class="st-ic">${posIc}</span><span class="st-kt"><span class="st-tt">Positionsverlauf</span>
      <span class="st-su">${esc(seasonLabel(sid))}${bild ? ' · Tabellenplätze' : ''}</span></span>${bild ? `<i class="st-pf">${svgI('chevron')}</i>` : ''}</span>
      ${bild}</button>`;
  }
  if(hasRecap){
    cards += `<button type="button" class="st-card recap zeile" data-seasontool="recap"
      data-sid="${esc(recapS.id)}">
      <span class="st-k"><span class="st-ic">${recapIc}</span><span class="st-kt"><span class="st-tt">Saison-Rückblick</span>
      <span class="st-su">${esc(seasonLabel(recapS.id))} ansehen</span></span><i class="st-pf">${svgI('chevron')}</i></span></button>`;
  }
  return `<div class="seasontools">${cards ? `<div class="st-sec">Mehr zur Saison</div><div class="st-grid one">${cards}</div>` : ''}${ruheHtml}</div>`;
}

// ── Die Tafel der Ruheständler [§C40] ───────────────────────────────
// Dieselbe Zeile wie in der Ewigen Tafel [§C27], nur ohne Platz: wer
// aufgehört hat, steht in keiner Rangfolge der aktiven Liga mehr. Geordnet
// nach Karriere-Elo, der Zahl, nach der die Tafel darüber sortiert. Das
// Wappen ist das eingefrorene, die Rekorde die beim Abschied, und ein Feuer
// brennt nicht — eine Serie, die nicht mehr läuft, hat keins (`znFeuer`).
function ruhestandTafelHtml(){
  const sim = getGlobalSim();
  const elo = id => Math.round(sim.careerElo[id] ?? cfg.start_elo);
  const stats = allPlayerStats();
  const zeilen = ruhestandSpieler().slice().sort((a, b) => elo(b.id) - elo(a.id)).map(p => {
    const s = stats[p.id] || playerStats(p.id);
    const t = meisterTitel(p.id);
    const rek = chroniclesOfPlayer(p.id).filter(x => !x.neg).length;
    // Die Rangstufe steht rechts wie in jeder Zeile der Tafel [§C27] — die
    // eingefrorene, mit der er aufgehört hat. Spiele, Titel und Rekorde
    // stehen in einer eigenen Zeile: neben dem Datum liefen sie bei 390 px
    // in die Zahl hinein.
    const r = getPlayerRank(p.id);
    const zweite = [s.games + (s.games === 1 ? ' Partie' : ' Partien'), t ? t + ' Titel' : '',
                    rek ? rek + (rek === 1 ? ' Rekord' : ' Rekorde') : ''].filter(Boolean).join(' · ');
    return `<div class="rrow ruhe-row" data-detail="${esc(p.id)}">
      ${avHtml(p, '', {ins:true, px:52})}
      <div class="rmid">
        <div class="rname">${esc(p.name)}</div>
        <div class="rmeta"><span>Karriereende ${esc(datumFmt(ruhestandMs(p), 'tmj'))}</span></div>
        <div class="rmeta rmeta-tore">${esc(zweite)}</div>
      </div>
      <div class="rval"><div class="big num">${mitMinus(elo(p.id))}</div><div class="small">${r ? `<span class="ic svg-ic" style="font-size:11px;color:${r.color};margin-right:3px;vertical-align:-1px">${svgI(r.icon)}</span>${esc(r.label)}` : 'Elo'}</div></div>
    </div>`;
  });
  return zeilen.length ? `<div class="rlist ruhe-liste">${zeilen.join('')}</div>` : '';
}
// ── Die Form der letzten fuenf [§C26] ───────────────────────────────
// Die Punkte einer laufenden Siegesserie brennen mit — dieselbe Aussage wie
// das Feuer am Avatar, an der Stelle, an der man die Serie ABLIEST.
// Dieselbe Schwelle wie dort: ab drei. Ohne sie glühte jeder zweite Punkt der
// Liga, und das Feuer hieße nur noch „gewonnen".
// `erg` ist die Reihenfolge, in der gespielt wurde — das älteste Spiel links.
// Eine Funktion für beide Listen: die Zeitraum-Tabelle und die Ewige Tafel
// bauten ihre Punkte getrennt, und das war schon einmal eine Stelle zu viel.
function formDotsHtml(erg, curStreak){
  // Von rechts gezählt, denn die Serie ist das, was gerade läuft. Sie kann
  // länger sein als das Fenster — mehr als fünf Punkte gibt es hier nicht.
  let glut = 0;
  if(curStreak >= 3) for(let i = erg.length - 1; i >= 0 && erg[i]; i--) glut++;
  return erg.map((w, i) => `<div class="dot ${w ? 'w' : 'l'}${
    glut && i >= erg.length - glut ? ' glut' : ''}"></div>`).join('');
}
function _vRankingCore(){
  // Welche Saison gezeigt wird, steht an EINER Stelle — und nur unter
  // „Saison" gibt es dazu etwas zu wählen. Woche, Tag und Gesamt kennen
  // keine Saison.
  const sid = ligaSaisonId(), laeuft = ligaSaisonLaeuft();
  const saisonArg = period==='season' ? sid : undefined;
  // Der Zeitraum ist die erste Wahl dieser Seite, also der äußere Wähler
  // [§C27] — wie „Awards · Rekorde · Chronik" im Awards-Reiter. Als innere
  // Ebene stand er gleichrangig über „Spieler · Teams" und der Metrik.
  //
  // Die Woche steht immer da, zwischen Saison und Tag. Eine Zeit lang fehlte
  // sie bis zu ihrem zweiten Spieltag: die Leiste hatte je nach Wochentag
  // drei oder vier Knöpfe, und am Montag suchte man die Woche vergeblich.
  // Dass sie erst ab `WOCHE_MIN_SPIELTAGE` zählt [§C31], sagt die Karte des
  // Player of the Week. Zwei Zellen neben dem Wort „Woche" sagten es ein
  // zweites Mal, und die Leiste soll nur wählen lassen.
  const wochenTage=_spieltageIn(matchesInPeriod('week')), wocheZaehlt=wochenTage>=WOCHE_MIN_SPIELTAGE;
  const periodBar=`
    <div class="ui-switch">
      <button data-period="season" class="${period==='season'?'on':''}">Saison</button>
      <button data-period="week" class="${period==='week'?'on':''}">Woche</button>
      <button data-period="day" class="${period==='day'?'on':''}">Tag</button>
      <button data-period="all" class="${period==='all'?'on':''}">Gesamt</button>
    </div>`;
  // Erst der Zeitraum, dann was in ihm passiert, dann die Wahl der Saison.
  // Der Wähler stand über dem Fortschrittsbalken und sah dort aus wie eine
  // Überschrift für ihn. Unten ist er, was er ist: ein Griff, mit dem man
  // die Tabelle darunter umstellt.
  const saisonWahl = period==='season' ? saisonWaehlerHtml('ligaSeasonPicker', sid) : '';

  // ZEITRAUM-ANSICHT (Tag/Woche/Monat)
  if(period!=='all'){
    let ps=periodPlayerStats(period, saisonArg);
    // Match-Liste des Zeitraums einmalig cachen — wird in formDots pro Spieler aufgerufen
    const periodMs=matchesInPeriod(period, saisonArg);
    // Sortierung nach der gewählten Metrik [§C28]. Die Leitgröße steht in
    // PERIOD_METRICS an erster Stelle: Saison die Elo, Woche und Tag die
    // Siege. Die Tie-Breaker bleiben, wie sie waren — sie entscheiden
    // Gleichstände, nicht die Reihenfolge.
    const mQuote=(x)=>x.games?x.wins/x.games:0;
    const metrik=metrikFuer(period);
    const sortierer={
      elo: period==='season'
        ? rangFolge
        : (a,b)=>b.eloNet-a.eloNet||b.wins-a.wins||mQuote(b)-mQuote(a)||b.gd-a.gd,
      wins:     (a,b)=>b.wins-a.wins||mQuote(b)-mQuote(a)||b.gd-a.gd||b.eloNet-a.eloNet,
      winrate:  (a,b)=>mQuote(b)-mQuote(a)||b.wins-a.wins||b.gd-a.gd,
      goaldiff: (a,b)=>b.gd-a.gd||b.wins-a.wins||mQuote(b)-mQuote(a),
      streak:   (a,b)=>b.curStreak-a.curStreak||b.wins-a.wins,
      games:    (a,b)=>b.games-a.games||b.wins-a.wins
    };
    ps.sort(sortierer[metrik]||sortierer.elo);
    // Saison-Champion: höchste Saison-Elo. Woche und Tag: der Erste der
    // Auszeichnung selbst (`_periodeRangliste`), mit ihrer Mindestzahl an
    // Siegen, ihrer Reihenfolge und den zwei Spieltagen der Woche.
    // Die Karte rechnete das vorher hier nach, mit blanken Schwellen, ohne
    // die Toleranz der Quote und ohne die Spieltage der Woche. Der Sieger
    // hängt außerdem nicht an der gewählten Metrik — sonst stand je nach
    // Sortierung ein anderer Spieler des Tages da (zwei mit 4–1 und 80 %
    // waren das schon einmal).
    const totalMatches=periodMs.length;
    let winner;
    if(period==='season'){
      winner=ps.length&&ps[0].games>0?ps[0]:null;
    } else {
      const erster=_periodeRangliste(periodMs, period==='week'?'woche':'tag', true)[0];
      winner=erster?ps.find(x=>x.id===erster.id)||null:null;
    }
    // ── Eine Zeile, ein Bauplan [§C27] ───────────────────────────────
    // Jede Zeile der Liga hat dieselbe Anatomie: Platzziffer links, Avatar
    // im Wappen, Name mit Zeichen, Zahlen rechts. Vorher waren die ersten
    // drei breiter, trugen eine Metallplakette statt der Ziffer und einen
    // größeren Avatar — drei Ausnahmen für dieselbe Aussage, die der
    // Farbstreifen am linken Rand ohnehin schon macht. Jetzt trägt das
    // Metall nur noch die Ziffer, und der Rest ist überall gleich.
    const RAV = 52;
    // „Der brennt gerade" ist Gegenwart. In einer abgeschlossenen Saison
    // gibt es kein Gerade — dort bleibt der Avatar kalt.
    const feuerAn = period!=='season' || laeuft;
    // Form der letzten 5 Matches (W/L Punkte) — nutzt das gecachte periodMs
    const formDots=(id,cs)=>{
      const ms2=periodMs.filter(m=>[m.a1,m.a2,m.b1,m.b2].includes(id))
        .sort((a,b)=>mts(b)-mts(a)).slice(0,5).reverse();
      return formDotsHtml(ms2.map(m=>{const onA=(id===m.a1||id===m.a2);
        return (onA&&m.winner==='A')||(!onA&&m.winner==='B');}), cs);
    };
    // Die rechte Spalte spricht die gewählte Metrik. „Elo" heißt im
    // Zeitraum der Zuwachs, in der Saison der Stand.
    const wertVon=(x)=>{
      const wr=x.games?Math.round(x.wins/x.games*100):0;
      if(metrik==='wins')     return {big:x.wins, small:'Siege'};
      if(metrik==='winrate')  return {big:wr+'\u00A0%', small:x.wins+'–'+x.losses};
      if(metrik==='goaldiff') return {big:(x.gd>=0?'+':'−')+Math.abs(x.gd), small:'Torbilanz'};
      if(metrik==='streak')   return {big:x.curStreak>0?x.curStreak+'W':x.curStreak<0?(-x.curStreak)+'L':'–',
                                      small:x.curStreak>0?'Siege':x.curStreak<0?'Niederlagen':'neutral'};
      if(metrik==='games')    return {big:x.games, small:'Partien'};
      return period==='season'
        ? {big:mitMinus(x.elo), small:'Elo'}
        : {big:(x.eloNet>=0?'+':'−')+Math.abs(x.eloNet), small:'Elo'};
    };
    // Der Erste bekommt eine Aufschrift — aber nur, wenn nach der Leitgröße
    // sortiert ist. Unter „Tordiff" wäre „Player of the Season" eine
    // Behauptung über eine Tabelle, die etwas anderes zeigt.
    const leitgroesse = (PERIOD_METRICS[period]||PERIOD_METRICS.all)[0];
    const zeigtKopf   = period==='season' && metrik===leitgroesse;
    const zeile=(x,i,kopf)=>{
      const p=pmap()[x.id]; if(!p)return '';
      const w=wertVon(x);
      const wr=x.games?Math.round(x.wins/x.games*100):0;
      const cls=(i<3?' top'+(i+1):'')+(kopf?' held':'');
      // Kein Feuer in einer abgeschlossenen Saison — dort gibt es kein
      // „gerade", und die Punkte folgen darin dem Avatar.
      const dots=formDots(x.id, feuerAn?x.curStreak:0);
      return `<div class="rrow${cls}" data-detail="${x.id}"${kopf?' id="seasonLeaderCard"':''}>
        <span class="pos num">${i+1}</span>
        ${avHtml(p, '', {ins:true, px:RAV, feuer:feuerAn?undefined:0})}
        <div class="rmid">
          ${kopf?`<div class="held-label">${esc(kopf.label)}</div>`:''}
          <div class="rname">${esc(p.name)}${
            _titleMarkHtml(x.id, i<3?'lg':'', {ohneChamp:true, einfarbig:true})}${
            lossStreakInline(x.curStreak)}</div>
          <div class="rmeta"><span>${x.wins}–${x.losses}</span>
            <span class="wbar"><i style="width:${wr}%"></i></span><span>${wr}\u00A0%</span></div>
          ${dots||x.games?`<div class="rzuletzt">
            ${dots?`<div class="form-dots">${dots}</div>`:''}
            ${x.games?`<div class="elo-gain-bar"><span class="gain">+${x.eloGain}</span><span class="loss">${mitMinus(x.eloLoss)}</span></div>`:''}
          </div>`:''}
        </div>
        <div class="rval"><div class="big num">${w.big}</div><div class="small">${w.small}</div></div>
      </div>`;
    };

    const kopfZeile = zeigtKopf && winner && ps.length && ps[0].id===winner.id
      ? {label:'Player of the Season'}
      : null;
    const rows = ps.map((x,i)=>zeile(x,i,i===0?kopfZeile:null)).join('');
    const leerZeile = (period==='season' && laeuft && !winner)
      ? `<div class="rrow held leer"><span class="pos num">1</span>
           <div class="held-av-leer">?</div>
           <div class="rmid"><div class="held-label">Player of the Season</div>
             <div class="rname">noch offen</div>
             <div class="rmeta"><span>Saison läuft</span></div></div>
         </div>` : '';

    // ── Die Nebenwertungen [§C28] ────────────────────────────────────
    // Ein Band über der Tabelle, in jedem Zeitraum an derselben Stelle und
    // in derselben Form: eine breite Karte für die Hauptnebenwertung, dann
    // kleine Kacheln. In der Saison führt das Team der Saison — es stand
    // vorher als schmale Leiste ganz unten unter der Liste, wo es keiner
    // sucht. In Woche und Tag führt der Spieler des Zeitraums: er ist dort
    // kein Tabellenerster, sondern ein Titel mit eigener Regel (Mindestzahl
    // Siege, beste Quote), und gehört deshalb neben die Tabelle, nicht
    // hinein.
    const chipAv=(pid)=>{
      const pp=pmap()[pid];
      if(!pp) return `<div class="sh-chip-av" style="background:var(--surface3);color:var(--muted)">?</div>`;
      const em=pp.avatar_id?avatarEmoji(pp.avatar_id):null;
      if(em) return `<div class="sh-chip-av" style="background:var(--surface3);color:inherit;font-size:13px">${em}</div>`;
      return `<div class="sh-chip-av" style="background:${avColor(pid)}">${esc(initials(pp.name))}</div>`;
    };
    let nebenHtml='';

    // Die Saison hatte hier eine Karte „Team der Saison" — den Ersten groß,
    // zwei Zeilen klein, und ein Blatt für den Rest. Seit die Duos einen
    // eigenen Reiter mit vollständiger Rangliste haben, sagt die Karte
    // dasselbe noch einmal und schiebt die Tabelle nach unten. Woche und Tag
    // behalten ihre Nebenwertung: der Spieler des Zeitraums ist dort kein
    // Tabellenerster, sondern ein Titel mit eigener Regel.

    if(period==='week'||period==='day'){
      // Mit Banner: Schwinge fuer die Titel, Raute mit der Ligaposition —
      // dasselbe Zeichen wie auf dem Podest der Ewigen Tafel und im Profil
      // [§C27]. Diese Karte ist die einzige Stelle im Zeitraum, an der ein
      // Spieler gross genug steht, um es zu tragen; in der Tabelle darunter
      // bleibt es beim Reif, weil eine Zeile die Hoehe nicht hat.
      const titelTxt   = period==='day' ? 'Player of the Day' : 'Player of the Week';
      // Vor dem zweiten Spieltag gibt es keinen Player of the Week, egal wer
      // wie oft gewinnt; „ab 5 Siegen" nennte dann die falsche Hürde.
      const offenTxt   = period==='day' || wocheZaehlt ? 'noch offen'
                       : `noch offen · ${wochenTage} von ${WOCHE_MIN_SPIELTAGE} Spieltagen`;
      const regelTxt   = period==='day' ? `ab ${PERIODE_MIN_SIEGE.tag} Siegen · die meisten Siege`
                       : wocheZaehlt ? `ab ${PERIODE_MIN_SIEGE.woche} Siegen · die beste Siegquote`
                       : `ab dem ${WOCHE_MIN_SPIELTAGE}. Spieltag der Woche`;
      const eloLabel   = period==='day' ? 'Elo Tag' : 'Elo Woche';
      if(winner){
        const wp=pmap()[winner.id];
        const wWr=winner.games?Math.round(winner.wins/winner.games*100):0;
        nebenHtml=`
          <div class="nw-hero gold" data-detail="${winner.id}">
            <div class="nw-h"><span class="l">${titelTxt}</span><span class="m">${regelTxt}</span></div>
            <div class="nw-body">
              ${avHtml(wp,'',{ins:true,band:true,px:72})}
              <div class="nw-mid">
                <div class="nw-name">${esc(wp.name)}</div>
                <div class="nw-meta">${winner.wins}–${winner.losses} · ${wWr}\u00A0% Siegquote</div>
              </div>
              <div class="nw-val"><div class="v num${winner.eloNet<0?' minus':''}">${
                winner.eloNet>=0?'+':'−'}${Math.abs(winner.eloNet)}</div><div class="l">${eloLabel}</div></div>
            </div>
          </div>`;
      } else {
        nebenHtml=`
          <div class="nw-hero">
            <div class="nw-h"><span class="l">${titelTxt}</span><span class="m">${regelTxt}</span></div>
            <div class="nw-leer">${offenTxt}</div>
          </div>`;
      }

      // Wochen-/Tages-Highlights: DREI Kacheln in einer Reihe.
      // Es waren vier in einem 2×2-Block, der die Tabelle um eine halbe
      // Bildschirmhöhe nach unten schob — und je eine davon sagte in ihrem
      // Zeitraum nichts: die längste Serie an EINEM Tag ist fast immer der
      // Tagessieger ein zweites Mal, und der größte Upset einer ganzen Woche
      // ist ein einzelnes Spiel, das über die Woche nichts aussagt.
      // Deshalb: der Tag zeigt den Upset, die Woche die Serie.
      // Alle aus geteilten Helpern — die Kachel zeigt [0], das Top-5-Sheet
      // (data-toplist) die ersten fünf.
      const bestTeam=_teamEloRanking(periodMs,1).filter(t=>t.elo>0)[0];
      const topStreak=period==='week'?longestStreaks(periodMs)[0]:null;
      const topUpset=period==='day'?_upsetRanking(periodMs)[0]:null;
      // Das Symbol steht IN der Kopfzeile, nicht in der Ecke: bei einem
      // Drittel der Breite bliebe für die Beschriftung sonst nicht genug
      // Platz, und „Heißeste Serie" bräche mitten im Wort ab.
      // Die Serie heißt hier „Siegesserie" und die Überraschung
      // „Überraschung", die Kurzformen der Award-Namen („Größte Überra…"):
      // „Heißeste Serie" war ein dritter Name für dieselbe Liste, „Längste
      // Siegesserie" passt nicht in ein Drittel. Aus demselben Grund steht
      // unter dem König die Zahl der Wochen- oder Tagessiege und nicht
      // „4× Player of the Day" — das endete als „4× Player of t…".
      const renderHl=(cls,labelTxt,iconKey,nameTxt,detailTxt,clickAttr='')=>{
        const kopf=`<div class="wk-hl-kopf"><span class="wk-hl-ic">${svgI(iconKey)}</span>`
          + `<span class="wk-hl-label">${labelTxt}</span></div>`;
        // Leer sagt die Kachel dasselbe wie der Player of the Day darüber:
        // „noch keine Daten" las sich wie ein Fehler [§C27], und der Strich
        // war ein anderer als in der leeren Award-Kachel.
        if(!nameTxt) return `<div class="wk-hl empty">
          ${kopf}
          <div class="wk-hl-val">—</div>
          <div class="wk-hl-detail">noch offen</div>
        </div>`;
        return `<div class="wk-hl ${cls}" ${clickAttr} style="cursor:pointer">
          ${kopf}
          <div class="wk-hl-val">${esc(nameTxt)}</div>
          <div class="wk-hl-detail">${detailTxt}</div>
        </div>`;
      };
      const upsetWinners=topUpset?(topUpset.m.winner==='A'?[topUpset.m.a1,topUpset.m.a2]:[topUpset.m.b1,topUpset.m.b2]):null;
      const upsetName=upsetWinners?(pname(upsetWinners[0])+' & '+pname(upsetWinners[1])):null;
      const teamName=bestTeam?`${pname(bestTeam.ids[0])} & ${pname(bestTeam.ids[1])}`:null;
      // All-Time POTW-/POTD-König (Award aus dem Awards-Tab). Die Listen
      // stammen aus _awardRankingsUncached('all'); der laufende Zeitraum
      // ist dort schon ausgeschlossen, der Cache verhindert Neuberechnung.
      const _allRanks=getCachedAwardRankings('all');
      const _kingList=period==='week'?(_allRanks.weekKingList||[]):(_allRanks.dayKingList||[]);
      // Derselbe Halter wie im Awards-Reiter, ohne Mindestzahl [§C28].
      const topKing=_kingList[0]||null;
      const mitte = period==='week'
        ? renderHl('streak','Siegesserie',AW_IC.streaks, topStreak?pname(topStreak.id):null,
            topStreak?`${topStreak.v} in Folge`:'', topStreak?'data-toplist="periodStreak"':'')
        : renderHl('upset','Überraschung',AW_IC.upset, upsetName,
            topUpset?`${topUpset.winPct}\u00A0% Chance`:'', topUpset?'data-toplist="periodUpset"':'');
      nebenHtml+=`
        <div class="wk-highlights">
          ${renderHl('team','Bestes Team',AW_IC.mvt, teamName, bestTeam?`+${Math.round(bestTeam.elo)} Elo`:'', bestTeam?'data-toplist="periodTeam"':'')}
          ${mitte}
          ${renderHl('king', period==='week'?'Wochenkönig':'Tageskönig', period==='week'?'weekKing':'dayKing',
              topKing?pname(topKing.id):null,
              // Der Anteil, nicht die Zahl: wer seltener spielt, aber öfter
              // gewinnt, steht vorn [§C28]. „12/23" und nicht „12 von 23":
              // auf einem Drittel endete die längere Form als „52 % · 12 v…".
              topKing?`${Math.round(topKing.q*100)} % · ${topKing.v}/${topKing.n}`:'',
              topKing?'data-toplist="periodKing"':'')}
        </div>`;

      // Der Recap-Knopf zeigt den ABGESCHLOSSENEN Zeitraum — er gehört
      // deshalb unter die Nebenwertungen des laufenden, nicht darüber.
      const recapPeriod = period==='day' ? 'potd' : 'potw';
      // Die Woche nennt ihre Nummer: nach einer Pause ist es nicht die
      // Vorwoche, und „Letzte Woche" allein wäre dann falsch.
      const recapWoche  = recapPeriod==='potw' ? _potwLetzteWoche() : null;
      const vorwoche    = recapWoche && _potwKeyOf(recapWoche)===_potwKeyOf(_potwLastWeekRange().start);
      const showRecap   = recapPeriod==='potd' ? potdHasData() : !!recapWoche;
      if(showRecap){
        nebenHtml+=`
          <button id="${recapPeriod==='potd'?'potdRecapDayBtn':'potwRecapWeekBtn'}" class="nw-recap"${recapWoche?` data-woche="${_potwKeyOf(recapWoche)}"`:''}>
            <span class="ic">${svgI(recapPeriod==='potd'?'trophyDay':'weekly')}</span>
            <span class="tx"><b>${recapPeriod==='potd'?'Letzter Tag':vorwoche?'Letzte Woche':'Letzte gewertete Woche'}</b>
              <i>Rückblick ansehen${recapWoche?` · KW ${isoWeek(recapWoche)}`:''}</i></span>
            <span class="ch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
              stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18l6-6-6-6"/></svg></span>
          </button>`;
      }
    }

    // ── Der Kontext des Zeitraums ────────────────────────────────────
    // Eine Zeile, die sagt, wovon die Tabelle darunter handelt. In Saison,
    // Woche und Tag ist das der Fortschritt, in der Ewigen Tafel sind es
    // die Allzeit-Rekorde weiter unten.
    // Eine Zeile, kein Kasten. Der Fortschritt stand als eigene Karte mit
    // Überschrift, Rahmen und fünf Pixel dickem Balken über der Tabelle —
    // dieselbe Bauform wie die Karten mit den eigentlichen Inhalten darunter,
    // und damit optisch wichtiger als die Rangliste selbst. Wie weit der
    // Monat ist, liest man im Vorbeigehen. Die Überschrift ist entfallen:
    // „Tag 12 von 31" unter einer Seite, die „August 2026" heißt, braucht
    // keine Erklärung, dass es um die Saison geht.
    // Der Zeitraum als Reihe aus Zellen, eine je Tag (oder Stunde): hell,
    // wo gespielt wurde, leise, wo nicht, gerahmt der heutige. Ein Balken
    // zeigte nur, wie viel Kalender vergangen ist — ob noch fünf Spieltage
    // kommen oder einer, stand nirgends.
    const fortschritt=(jetzt,gesamt,einheit,gespielt)=>{
      let zellen='';
      for(let i=1;i<=gesamt;i++){
        const cls=i>jetzt?'':(gespielt.has(i)?'s':'v')+(i===jetzt?' h':'');
        zellen+=`<i${cls?` class="${cls}"`:''}></i>`;
      }
      return `<div class="lauf">
          <span class="lauf-t">${einheit} <b class="num">${jetzt}</b> von <b class="num">${gesamt}</b></span>
          <span class="lauf-z" style="--g:${gesamt}">${zellen}</span>
        </div>`;
    };
    // Welche Tage (1-basiert ab `start`) eine Partie hatten — nach dem
    // Kalendertag der Uhr, wie der Feed [tagKey]. Über Millisekunden
    // gezählt verrutscht ein Tag an der Zeitumstellung um eine Stunde.
    const spieltage=(start, anzahl)=>{
      const keys=new Set(periodMs.map(m=>tagKey(m.created_at))), s=new Set();
      for(let i=1;i<=anzahl;i++){
        const d=new Date(start); d.setDate(d.getDate()+i-1);
        if(keys.has(tagKey(d))) s.add(i);
      }
      return s;
    };
    // Der heutige Tag, die heutige Stunde und die Länge des Monats kommen
    // aus dem Kalender, nicht aus Millisekunden durch vierundzwanzig Stunden:
    // der Oktober hat mit der Zeitumstellung 31 Tage und eine Stunde, und
    // die Liga zeigte „Tag 27 von 32" mit zweiunddreißig Zellen. Nach der
    // Umstellung auf die Sommerzeit stand eine Stunde lang der gestrige Tag
    // gerahmt, und an jedem Umstellungstag die Stunde daneben.
    const jetztD=new Date();
    let kontextHtml='';
    if(period==='season'){
      if(laeuft){
        const sStart=seasonStart(sid), tage=seasonEnd(sid).getDate();
        kontextHtml=fortschritt(Math.min(tage,jetztD.getDate()), tage, 'Tag', spieltage(sStart, tage));
      } else {
        // Eine abgeschlossene Saison hat keinen Fortschritt. Der Balken
        // stünde voll da und behauptete, es ginge noch weiter. Statt seiner
        // steht hier, was diese Saison war — und dass sie vorbei ist.
        const meister=ps.length&&ps[0].games>0?ps[0]:null;
        kontextHtml=`<div class="saison-abgeschlossen">
          <span class="sa-l">Abgeschlossen</span>
          <span class="sa-v">${esc(seasonLabel(sid))}</span>
          ${meister?`<span class="sa-m">Meister: ${esc(pname(meister.id))}</span>`:''}
        </div>`;
      }
    } else if(period==='week'){
      kontextHtml=fortschritt(wochentagMo(jetztD)+1, 7, 'Tag', spieltage(periodStart('week'), 7));
    } else if(period==='day'){
      kontextHtml=fortschritt(jetztD.getHours()+1, 24, 'Stunde',
        new Set(periodMs.map(m=>new Date(m.created_at).getHours()+1)));
    }

    // ── Zwei Ranglisten über denselben Zeitraum [§C29] ───────────────
    // Eine Saison hat zwei Sieger: den besten Spieler und das beste Duo.
    // Das Duo stand bisher nur als Karte über der Tabelle — man sah den
    // Ersten, aber nie den Rest. Beides sind Ranglisten desselben
    // Zeitraums, also gehören sie in denselben Rahmen und werden über
    // einen Reiter gewechselt, nicht über eine zweite Seite.
    const sichtBar = period==='season' ? `
      <div class="ui-tabs">
        <button data-ligasicht="spieler" class="${ligaSicht==='spieler'?'on':''}">${svgI('user')}Spieler</button>
        <button data-ligasicht="duos" class="${ligaSicht==='duos'?'on':''}">${svgI('users')}Teams</button>
      </div>` : '';

    if(period==='season' && ligaSicht==='duos'){
      const duos=_seasonTeamRanking(periodMs, sid);
      // Wie bei den Spielern: der Erste steht IN der Tabelle und trägt die
      // Aufschrift — keine Karte über einer Liste, die dieselbe Zeile
      // gleich noch einmal zeigt.
      // Hier trägt KEINE Zeile ein Wappen, anders als in der Spielertabelle.
      // Das Wappen ist die Rangabzeichnung EINES Spielers; ein Duo hat
      // keinen Rang, es hat zwei Hälften. Dazu kommt ein handfester Grund:
      // 31 Duos sind 62 Wappen, und das sind eine Viertelmillion Zeichen
      // HTML für eine Tabelle. Zwei Chips sagen dasselbe in 1 %.
      const duoZeile=(t,i)=>{
        const wr=t.g?Math.round(t.w/t.g*100):0;
        const e=Math.round(t.elo);
        return `<div class="rrow duo${i<3?' top'+(i+1):''}${i===0?' held':''}"
          data-team="${esc(t.ids.slice().sort().join('|'))}">
          <span class="pos num">${i+1}</span>
          <span class="sh-chip-pair">${chipAv(t.ids[0])}${chipAv(t.ids[1])}</span>
          <div class="rmid">
            ${i===0?'<div class="held-label">Team der Saison</div>':''}
            <div class="rname">${esc(t.ids.map(pname).join(' & '))}</div>
            <div class="rmeta"><span>${t.w}–${t.g-t.w}</span>
              <span class="wbar"><i style="width:${wr}%"></i></span><span>${wr}\u00A0%</span></div>
          </div>
          <div class="rval"><div class="big num">${e>=0?'+':'−'}${Math.abs(e)}</div>
            <div class="small">Elo</div></div>
        </div>`;
      };
      return `
        <div class="view-head"><h2>Liga ${hilfeKnopf('liga')}</h2><p>${periodLabel(period, saisonArg)} · ${
          duos.length} Duo${duos.length===1?'':'s'} · ${tausender(totalMatches)} Partien</p></div>
        ${erklaerKarte('ligaDuos')}
        ${periodBar}
        ${kontextHtml}
        ${saisonWahl}
        ${sichtBar}
        ${duos.length
          ? `<div class="rlist"${bilanzSpalte(duos.map(t=>`${t.w}–${t.g-t.w}`))}>${duos.map(duoZeile).join('')}</div>`
          : emptyState('handshake',`Noch kein Duo mit ${DUOS_SAISON_AB} gemeinsamen Partien`)}`;
    }

    return `
      <div class="view-head"><h2>Liga ${hilfeKnopf('liga')}</h2><p>${periodLabel(period, saisonArg)} · ${ps.length} aktiv · ${tausender(totalMatches)} Partien</p></div>
      ${erklaerKarte('liga')}
      ${periodBar}
      ${kontextHtml}
      ${saisonWahl}
      ${nebenHtml}
      ${sichtBar}
      ${metrikLeisteHtml(period)}
      ${ps.length||leerZeile?`<div class="rlist"${bilanzSpalte(ps.map(x=>`${x.wins}–${x.losses}`))}>${leerZeile}${rows}</div>`:emptyState('calendar',
        // Was hier stehen wird und ab wann; „Keine Partien in diesem
        // Zeitraum" las sich an jedem Morgen wie ein Fehler.
        period==='day' ? 'Heute noch keine Partie. Die Tabelle des Tages beginnt mit der ersten.'
        : period==='week' ? 'In dieser Woche noch keine Partie. Die Tabelle beginnt mit der ersten.'
        : 'In dieser Saison noch keine Partie. Die Tabelle beginnt mit der ersten.')}`;
  }


  // GESAMT-ANSICHT: Karriere-Elo = Durchschnitt der Saison-End-Elos
  const globalSim = getGlobalSim();
  const getGlobalElo = id => Math.round(globalSim.careerElo[id] ?? cfg.start_elo);

  const metrik = metrikFuer('all');
  // Dieselbe „zuletzt"-Zeile wie im Zeitraum [§C27]: die Tabelle soll in
  // jedem Reiter dieselben Dinge über einen Spieler sagen, sonst wechselt
  // mit dem Reiter auch die Zeilenhöhe und die Aufmerksamkeit springt.
  // Einmal über alle Matches laufen, statt je Spieler zu filtern.
  const _letzte={};
  matches.slice().sort((a,b)=>mts(a)-mts(b)).forEach(m=>{
    [[m.a1,'A'],[m.a2,'A'],[m.b1,'B'],[m.b2,'B']].forEach(([id,seite])=>{
      if(!id) return;
      (_letzte[id]||(_letzte[id]=[])).push(m.winner===seite);
      if(_letzte[id].length>5) _letzte[id].shift();
    });
  });
  const _allStats=allPlayerStats();
  let list = activePlayers().map(p => ({p, s:_allStats[p.id]||playerStats(p.id), globalElo:getGlobalElo(p.id)}));

  // prestigeTabelle() rechnet die ganze Liga in einem Zug und liegt danach
  // im Cache — prestigeOf je Zeile kostet deshalb nichts.
  // Die Torbilanz ist ein Schnitt je Partie, wie Plus-Minus in den Awards.
  // Als Summe stand vorn, wer am meisten gespielt hatte: bei gleichem Saldo
  // je Partie lag ein Vielspieler mit doppelt so vielen Partien doppelt so
  // weit vorn. Unter der Schwelle von Plus-Minus (`AW_MIN.spielerSaldo`)
  // entscheidet ein einziges 10:0 den Schnitt — wer sie nicht erreicht,
  // steht dahinter.
  const torJe = s => s.games ? s.gd / s.games : 0;
  const saldoZaehlt = s => s.games >= AW_MIN.spielerSaldo;
  const _rz = x => ({id:x.p.id, elo:x.globalElo, wins:x.s.wins, losses:x.s.losses});
  const sortFn = {
    // Bei gleicher Elo auf der Anzeige wie im Monat [§C27]: mehr Siege vorn.
    // Ohne Regel entschied die Reihenfolge der Spielerliste, und der Rang im
    // Feed nahm die ungerundete Elo.
    elo:      (a,b) => rangFolge(_rz(a), _rz(b)),
    winrate:  (a,b) => b.s.wr - a.s.wr || b.s.games - a.s.games,
    goaldiff: (a,b) => saldoZaehlt(b.s) - saldoZaehlt(a.s) || torJe(b.s) - torJe(a.s) || b.s.games - a.s.games,
    prestige: (a,b) => prestigeOf(b.p.id).punkte - prestigeOf(a.p.id).punkte,
    games:    (a,b) => b.s.games - a.s.games
  }[metrik];
  list.sort(sortFn);

  const top = list.length ? list[0].globalElo : 0;
  // Die Liste ist immer vollständig. Das Podest darüber ist eine
  // Hervorhebung, keine Auslagerung: wer oben steht, steht auch in der
  // Tabelle. Vorher fehlten bei der Elo-Sortierung die ersten drei — die
  // Tabelle begann bei 4 und war damit eine andere Tabelle als unter
  // „Siegrate" daneben.
  const rows = list.map((x,i) => rrow(x.p, x.s, i, metrik, x.globalElo, _letzte[x.p.id])).join('');

  // ═══ DIE EWIGE TAFEL: das Podest ═══
  // Vorher: eine große Heldenkarte für Platz 1 und darunter zwei halbe
  // Karten für 2 und 3 — drei verschiedene Formen für dieselbe Aussage, und
  // die Rangfolge musste man sich aus Anordnung und Beschriftung
  // zusammenreimen. Jetzt stehen die drei nebeneinander in der Reihenfolge,
  // in der ein Podest steht: 2, 1, 3. Die Mitte ist höher und trägt Gold,
  // links Silber, rechts Bronze [§C26].
  const hofList=activePlayers().map(p=>({p, globalElo:getGlobalElo(p.id), e:getGlobalElo(p.id), s:_allStats[p.id]||playerStats(p.id)})).sort((a,b)=>rangFolge(_rz(a), _rz(b)));
  const hofTop = hofList.filter(x => x && x.s && x.s.games > 0).slice(0, 3);
  let hofHtml='', hofPodsHtml='';
  if(hofTop.length){
    const METALL = ['gold','silber','bronze'];
    const karte = (entry, platz) => {
      const pp = entry.p;
      // Das Wappen gehört aufs Podest: es ist das, was ein Spieler sich
      // über alle Saisons erarbeitet hat, und genau davon handelt die
      // Ewige Tafel. Es ist dasselbe Bauteil wie in jeder Ranglistenzeile
      // [§C27], nur größer — der Erste bekommt hundert Pixel, die beiden
      // daneben vierundachtzig.
      // Mit Banner: Schwingen für die Meistertitel, Schild mit der
      // Ligaposition — dasselbe Zeichen wie im Spielerprofil. Auf dem
      // Podest der Ewigen Tafel geht es um die Laufbahn, und genau davon
      // erzählen Schwinge und Schild. In der Liste darunter bleibt das
      // Wappen ohne Band: dort zählt der Reif, und Schwingen brauchen Höhe,
      // die eine Zeile nicht hat.
      // Die Zahl im Schild ist der Podestplatz, nicht die Position der
      // laufenden Saison: auf dieser Karte gilt die Karriere.
      const avWappen = avHtml(pp, '', {ins:true, band:true, pos:platz,
                                        px:platz===1?88:70, klasse:'pod-av'});
      // Ein Ligatitel ist Player of the Season, sonst nichts — dieselbe Zahl,
      // die auch die Sterne unter dem Avatar und die Schwingen des Wappens
      // sagen [§C26]. Hier wurde Team of the Season mitgezählt: auf der Karte
      // stand „3 Titel", darüber leuchteten zwei Sterne, und beides war auf
      // demselben Bild zu sehen.
      const t = meisterTitel(pp.id);
      // Drei Zahlen, die eine Laufbahn beschreiben: was er gewonnen hat, wie
      // lange er dafür gespielt hat, und was er heute hält. Vorher stand
      // hier nur die Titelzahl — und die Spielzahl nur beim Ersten; wer
      // keinen Titel hatte, sah dort ausschließlich seine Spiele und damit
      // eine andere Zeile als sein Nachbar.
      // Was negativ ist, zählt nicht mit: dies ist ein Podest, und die
      // längste Niederlagenserie der Liga ist kein Verdienst — die bitterste
      // Pleite auch nicht.
      const rek = chroniclesOfPlayer(pp.id).filter(x => !x.neg).length;
      // Ausgeschrieben: „90 Sp." und „10 Rek." waren die letzten Kürzel
      // der Tafel, und jede Zeile steht auf einer eigenen Linie.
      const sub = [t ? t + ' Titel' : '', entry.s.games + (entry.s.games === 1 ? ' Partie' : ' Partien'),
                   rek ? rek + (rek === 1 ? ' Rekord' : ' Rekorde') : '']
        .filter(Boolean).map(x => `<span>${esc(x)}</span>`).join('');
      return `
        <div class="pod-karte ${METALL[platz-1]}${platz===1?' erster':''}" data-detail="${pp.id}">
          <div class="pod-platz num">${String(platz).padStart(2,'0')}</div>
          ${avWappen}
          <div class="pod-name">${esc(pp.name)}</div>
          <div class="pod-wert num">${entry.e}</div>
          <div class="pod-sub">${sub}</div>${platz===1?glanzBahn():''}
        </div>`;
    };
    // 2, 1, 3 — die Mitte gehört dem Ersten.
    const folge = [hofTop[1], hofTop[0], hofTop[2]];
    const platz = [2, 1, 3];
    hofHtml = `<div class="podest">${
      folge.map((e,k) => e ? karte(e, platz[k]) : '<div class="pod-leer"></div>').join('')
    }</div>`;
  }

  // Peak-Elo, Meiste Siege und Beste Siegrate standen hier als drei Karten
  // über dem Podest — und noch einmal als Kacheln im Awards-Tab. Zweimal
  // dieselbe Zahl auf zwei Seiten heißt: eine davon ist überflüssig, und die
  // Ewige Tafel ist die Rangliste, nicht die Bestenliste. Die Kacheln bleiben
  // dort, wo Bestwerte hingehören.
  // Die Blätter, die diese Karten einmal geöffnet haben, hingen an
  // data-toplist — und das vergibt seitdem niemand mehr. Peak-Elo,
  // Saison-Titel, Meiste Siege und Beste Siegquote waren damit fünf
  // unerreichbare Ansichten; sie sind entfernt.

  return `
    <div class="view-head"><h2>Ewige Tafel ${hilfeKnopf('liga')}</h2><p>Karriere-Elo über ${
      seasons.length} Saison${seasons.length===1?'':'s'} · ${tausender(matches.length)} Partien</p></div>
    ${erklaerKarte('tafel')}
    ${periodBar}
    ${hofHtml || `<div class="stat-strip">
      <div class="s"><div class="v num">${activePlayers().length}</div><div class="l">Spieler</div></div>
      <div class="s"><div class="v num">${tausender(matches.length)}</div><div class="l">Partien</div></div>
      <div class="s"><div class="v num">${top||'–'}</div><div class="l">Top-Elo</div></div>
    </div>`}
    ${hofPodsHtml}
    ${metrikLeisteHtml('all')}
    ${list.length ? `<div class="rlist"${bilanzSpalte(list.map(x=>`${x.s.wins}–${x.s.losses}`))}>${rows}</div>` : emptyState('search','Kein Spieler gefunden.')}
    <button class="btn ghost sm" id="addPlayerBtn" style="margin-top:14px">+ Spieler anlegen</button>`;

}
// Die Bilanz steht in jeder Zeile vor Balken und Quote. Mit der eigenen
// Breite je Zeile begann der Balken bei „5–9" acht Pixel weiter links als bei
// „36–14": untereinander gelesen sprang er, und die Quoten standen in keiner
// Spalte. Die längste Bilanz der Liste gibt allen die Breite (`--bz`, Zeichen
// der dicktengleichen Schrift).
function bilanzSpalte(bilanzen){
  const n = Math.max(0, ...bilanzen.map(b => b.length));
  return n ? ` style="--bz:${n}ch"` : '';
}
function rrow(p, s, i, metric, globalElo, letzte){
  const elo = globalElo !== undefined ? globalElo : Math.round(p.elo);
  const cls = i<3 ? `top${i+1}` : '';
  let big, small;
    if(metric==='elo'){
    // Die Zahl gehört nach vorn. Vorher stand rechts der Rangname groß und
    // die Elo klein darunter — in einer Rangliste nach Elo ist aber die Elo
    // die Aussage, und „Stark" stand bei acht von zwölf Spielern gleich da.
    const r=getPlayerRank(p.id);
    big=mitMinus(elo);
    small=r?`<span class="ic svg-ic" style="font-size:11px;color:${r.color};margin-right:3px;vertical-align:-1px">${svgI(r.icon)}</span>${r.label}`:'–';
  }

  else if(metric==='winrate'){big=Math.round(s.wr*100)+'\u00A0%'; small=s.wins+'–'+s.losses;}
  else if(metric==='goaldiff'){
    // Geschrieben wie Plus-Minus, mit derselben Regel [§C27]: „Ø +1,4" und
    // darunter „je Partie" — „Torbilanz" steht schon im gewählten Reiter,
    // und als „Torbilanz je Partie" lag die Aufschrift bei 360 px über der
    // Bilanz der Zeile. Wer noch unter der Schwelle liegt, erfährt, warum
    // er hinten steht.
    big = AW_WERT.plusMinus.z({v: s.games ? s.gd / s.games : 0});
    small = s.games >= AW_MIN.spielerSaldo ? 'je Partie' : 'ab ' + AW_MIN.spielerSaldo + ' Partien';
  }
  else if(metric==='prestige'){
    // Die Zahl groß, die Stufe klein. Das Zeichen trägt der Avatar links
    // schon — aber in 52 px erkennt man den Schildring nicht vom
    // Volutenkranz, und der Name sagt, auf welcher Sprosse jemand steht.
    const pr=prestigeOf(p.id);
    big=tausender(pr.punkte);
    small=pr.insignie.name;
  }
  else{big=s.games; small='Partien';}
  const neutral = metric!=='elo' && !(metric==='goaldiff'&&s.gd>=0) ? ' neutral':'';
  const pleite = lossStreakInline(s.curStreak);
  return `<div class="rrow ${cls}" data-detail="${p.id}">
    <span class="pos num">${i+1}</span>
    ${avHtml(p, '', {ins:true, px:52})}
    <div class="rmid">
              <div class="rname">
        ${esc(p.name)}${_titleMarkHtml(p.id, i<3?'lg':'', {ohneChamp:true, einfarbig:true})}${pleite}
      </div>

      <div class="rmeta">
        <span>${s.wins}–${s.losses}</span>
        <span class="wbar"><i style="width:${Math.round(s.wr*100)}%"></i></span>
        <span>${Math.round(s.wr*100)}\u00A0%</span>
      </div>
      ${letzte&&letzte.length?`<div class="rzuletzt"><div class="form-dots">${
        formDotsHtml(letzte, s.curStreak)}</div></div>`:''}
    </div>
        <div class="rval">
      <div class="big${metric==='elo'?'':neutral} num">${big}</div>
      <div class="small">${small}</div>
    </div>

  </div>`;
}

