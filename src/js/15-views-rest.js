// ╔═══ §5.4 ─── VIEW: TEAMS ────────────────────────────────────────────╗
//     Team-Tab mit Team-Statistiken und Top-Teams.
// ╚═════════════════════════════════════════════════════════════════════════╝
// Ab wie vielen gemeinsamen Partien ein Duo im Teams-Reiter steht. Die 4
// stand im Filter und in sechs Sätzen (Unterzeile, leerer Zustand, Netz,
// Erklärkarte, Hilfe): ein geänderter Filter hätte Karte und Hilfe
// widersprechen lassen.
const DUOS_AB = 4;
function vTeams(nurErgebnis=false){
  // Ein Duo mit einem Ruheständler spielt nie wieder [§C40]: es steht nicht
  // in der Liste der aktiven Liga, sondern am Ende in einer Zeile, die
  // aufklappt. Ein Duo mit einem ausgeblendeten Spieler steht nirgends.
  const T0=teamStats().filter(t=>t.g>=DUOS_AB);
  const T=T0.filter(t=>t.ids.every(id=>ligaAktiv(id)));
  const ruheT=T0.filter(t=>t.ids.every(id=>sichtbar(id))&&t.ids.some(id=>imRuhestand(id)));
  if(!T.length&&!ruheT.length){
    const html=emptyState('handshake',`Noch kein Duo mit ${DUOS_AB} gemeinsamen Partien`);
    return nurErgebnis?{kopf:'Über alle Saisons',html,ruhe:''}:`<div class="view-head"><h2>Teams ${hilfeKnopf('teams')}</h2><p>Über alle Saisons</p></div>${erklaerKarte('teams', html)}`;
  }
  const showBest=teamView!=='worst';
  
  // ═══ SORTIERUNG BASIEREND AUF teamSort VARIABLE ═══
  const ordnen=T=>{
  let sorted;
  if(teamSort==='wr'){
    // Standard: nach Siegquote
    sorted=[...T].sort((a,b)=>(b.w/b.g)-(a.w/a.g)||(b.gf-b.ga)-(a.gf-a.ga)||b.g-a.g);
  } else if(teamSort==='gd'){
    // Nach Torbilanz je Partie, wie in Gesamt: als Summe stand vorn, wer
    // am häufigsten zusammen gespielt hatte.
    sorted=[...T].sort((a,b)=>(b.gf-b.ga)/b.g-(a.gf-a.ga)/a.g||(b.w/b.g)-(a.w/a.g)||b.g-a.g);
  } else if(teamSort==='elo'){
    // Nach gesamtem Elo-Zuwachs (über alle Saisons hinweg)
    const gSim=getGlobalSim();
    sorted=[...T].sort((a,b)=>{
      const keyA=paarKey(a.ids[0], a.ids[1]);
      const keyB=paarKey(b.ids[0], b.ids[1]);
      const eloA=gSim.teamElo[keyA]||0;
      const eloB=gSim.teamElo[keyB]||0;
      return eloB-eloA || (b.w/b.g)-(a.w/a.g) || (b.gf-b.ga)-(a.gf-a.ga);
    });
  }
 else {
    // Fallback
    sorted=[...T].sort((a,b)=>(b.w/b.g)-(a.w/a.g)||(b.gf-b.ga)-(a.gf-a.ga)||b.g-a.g);
  }
  
  return sorted;
  };
  const sorted=ordnen(T);
  const arr=showBest?sorted:[...sorted].reverse();


  // Top-3 Akzente (Gold/Silber/Bronze) — Border + Rang-Kachel-Hintergrund
  // Dieselben drei Metalle wie in der Rangliste [§C26]: Gold, Silber, Bronze.
  // Platz 3 trug vorher Orange — das gehört jetzt allein der Siegesserie.
  const TOP=[
    {border:'rgba(247,207,74,.45)', bg:'#f7cf4a', fg:'#1d1700'},
    {border:'rgba(194,201,208,.38)',bg:'#C2C9D0', fg:'#1a1f1c'},
    {border:'rgba(192,132,87,.36)', bg:'#C08457', fg:'#241205'}
  ];

  const pm=pmap();
  const avPair=(idA,idB)=>{
    const a=pm[idA], b=pm[idB];
    const one=(p,offset)=>{
      if(!p) return `<div style="width:32px;height:32px;border-radius:50%;background:var(--surface3);border:2px solid var(--surface);${offset?'margin-left:-9px':''}"></div>`;
      const em=p.avatar_id?avatarEmoji(p.avatar_id):null;
      if(em) return `<div style="width:32px;height:32px;border-radius:50%;background:var(--surface3);display:grid;place-items:center;font-size:15px;border:2px solid var(--surface);${offset?'margin-left:-9px':''}">${em}</div>`;
      return `<div style="width:32px;height:32px;border-radius:50%;background:${avColor(p.id)};display:grid;place-items:center;font-size:11px;font-family:'Archivo Black',sans-serif;color:#0a0c0b;border:2px solid var(--surface);${offset?'margin-left:-9px':''}">${esc(initials(p.name))}</div>`;
    };
    return `<div style="display:flex;align-items:center;flex-shrink:0">${one(a,false)}${one(b,true)}</div>`;
  };

  const gSim=getGlobalSim();

  // Dezente Team-/Spieler-Suche: filtert das aktuelle (sortierte) Feld nach
  // Spielername ODER kombiniertem Team-Namen. Beim Suchen keine Top-3-Medaillen.
  const _tq = (teamSearch||'').trim().toLowerCase();
  // Tokenisierte Suche: „&" und Leerzeichen trennen die Terme, Reihenfolge egal.
  // Dadurch findet „Leon & Martin", „Martin & Leon", „Leon Martin" und „Martin Leon"
  // dasselbe Duo. Jeder Term muss auf mind. einen der beiden Spielernamen passen.
  const _tqTokens = _tq.split(/[\s&]+/).filter(Boolean);
  const filtern = list => _tqTokens.length
    ? list.filter(t => {
        const names = t.ids.map(id => ((pm[id]&&pm[id].name)||'').toLowerCase());
        return _tqTokens.every(tok => names.some(nm => nm.includes(tok)));
      })
    : list;
  const arrF = filtern(arr);

  // `ohneRang` für die Duos mit Karriereende: kein Platz, kein Metall.
  const zeile=(t,i,ohneRang)=>{
    const wr=Math.round(t.w/t.g*100);
    const gd=t.gf-t.ga;
    const keyTeam=paarKey(t.ids[0], t.ids[1]);
    
    // ═══ DYNAMISCHE HAUPTMETRIK BASIEREND AUF teamSort ═══
    // Grün und Rot heißen Richtung [§C25]: Tordifferenz und Elo-Zuwachs haben
    // eine, eine Siegrate hat keine. Die trägt deshalb Tinte — und Gold, wenn
    // sie dem ersten Platz gehört (weiter unten über TOP[]).
    let mainValue, mainColor;
    if(teamSort==='wr'){
      mainValue=wr+'\u00A0%';
      mainColor='var(--ink)';
    } else if(teamSort==='gd'){
      // Der Schnitt steht rechts, die Summe bleibt in der Zeile darunter.
      mainValue=AW_WERT.plusMinus.z({v:gd/t.g});
      mainColor=gd>=0?'var(--acid)':'var(--red)';
    } else if(teamSort==='elo'){
      const eloGainTotal=Math.round(gSim.teamElo[keyTeam]||0);
      mainValue=(eloGainTotal>=0?'+':'−')+Math.abs(eloGainTotal);
      mainColor=eloGainTotal>=0?'var(--acid)':'var(--red)';
    }

    
    const isTop=showBest&&i<3&&!_tq&&!ohneRang;
    const top=isTop?TOP[i]:null;
    const borderColor=top?top.border:'var(--line)';
    const rankBlock=ohneRang?'':top
      ? `<div style="width:24px;height:24px;border-radius:8px;background:${top.bg};color:${top.fg};display:grid;place-items:center;font-family:'Archivo Black',sans-serif;font-size:12px;flex-shrink:0">${i+1}</div>`
      : `<div style="width:24px;text-align:center;font-family:'Archivo Black',sans-serif;font-size:14px;color:var(--faint);flex-shrink:0">${i+1}</div>`;
    
    // Die Bilanz als Balken: Siege links in Grün, Niederlagen rechts in Rot
    // [§C25]. Die Zeile nannte „26–4" als Zahl, und ob ein Duo knapp oder
    // klar vorn liegt, musste man ausrechnen — die Ranglistenzeile der
    // Spieler zeigt dasselbe seit jeher als Balken [§C27].
    // Eine negative Bilanz trägt das Minuszeichen wie jede Elo-Änderung der
    // App; mit dem Bindestrich stand „-3“ schmaler und tiefer als „+3“.
    // Gleichstand ist ±0 und nicht „+0“, ein einzelnes Tor steht in der
    // Einzahl: die Zeile las „+0 Tore“ und „−1 Tore“.
    return `<div class="rrow tm-row${top ? ' tm-top' : ''}" data-team="${esc(t.ids.join('|'))}" style="--tm-rand:${borderColor}">
      <div class="tm-zeile">
        ${rankBlock}
        ${avPair(t.ids[0],t.ids[1])}
        <div class="tm-mitte">
          <div class="tm-name">${esc(t.ids.map(pname).join(' & '))}</div>
          <div class="tm-bil num">${t.w}–${t.g-t.w} · ${gd>0?'+':gd<0?'−':'±'}${Math.abs(gd)} ${Math.abs(gd) === 1 ? 'Tor' : 'Tore'}</div>
          <div class="tm-bar"><i style="width:${(t.w/t.g*100).toFixed(1)}%"></i></div>
        </div>
        <div class="tm-wert" style="color:${i===0&&isTop&&teamSort==='wr'?'var(--gold)':mainColor}">${mainValue}</div>
      </div>
    </div>`;
  };
  const rows=arrF.map((t,i)=>zeile(t,i,false)).join('');
  // Dieselbe Ordnung und dieselbe Suche wie die Liste darüber.
  const ruheF=filtern(showBest?ordnen(ruheT):[...ordnen(ruheT)].reverse());
  const ruhe=ruheF.length?`<div class="rlist">${ruheF.map((t,i)=>zeile(t,i,true)).join('')}</div>`:'';


  // Die Unterzeile nennt Zahl und Zeitraum wie in Liga und Verlauf; die
  // Schwelle sagt die Erklärkarte darunter. „43 Duos ab 4 gemeinsamen
  // Partien, über alle Saisons" stand fast wortgleich zweimal untereinander.
  const ergebnis={kopf:`${arrF.length} Duo${arrF.length===1?'':'s'}${_tq?' gefunden':' · über alle Saisons'}`,
    html:arrF.length ? `<div class="rlist">${rows}</div>` : emptyState('search','Keine Duos gefunden'),
    ruhe, ruheZahl:ruheF.length};
  // Die Suche zeichnet nur die Ergebnisse. Keine zweite Filter-/Sortierformel
  // und kein Ersetzen des Eingabefelds samt Fokus, Cursor oder IME-Komposition.
  if(nurErgebnis) return ergebnis;
  return `
    <div class="view-head"><h2>Teams ${hilfeKnopf('teams')}</h2><p id="teamCount">${ergebnis.kopf}</p></div>
    ${erklaerKarte('teams')}
    ${einblickHtml('netz', `ab ${DUOS_AB} Partien`)}
    <div class="search">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
        <circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/>
      </svg>
      <input type="text" id="teamSearch" placeholder="Spieler oder Team suchen…" value="${esc(teamSearch)}">
    </div>
    <div class="ui-switch">
      <button data-teamtoggle="best" class="${showBest?'on':''}">${svgI('trendUp')}Beste</button>
      <button data-teamtoggle="worst" class="${!showBest?'on':''}">${svgI('trendDown')}Schlechteste</button>
    </div>
    <div class="ui-tabs">
      <button data-teamsort="wr" class="${teamSort==='wr'?'on':''}">Siegquote</button>
      <button data-teamsort="gd" class="${teamSort==='gd'?'on':''}">Torbilanz</button>
      <button data-teamsort="elo" class="${teamSort==='elo'?'on':''}">Elo-Zuwachs</button>
    </div>
    <div id="teamResults">${ergebnis.html}</div>
    ${ruheT.length ? `<div class="ruhe-ende">${einblickHtml('ruhe_teams', ruheT.length === 1 ? 'ein Duo' : ruheT.length + ' Duos')}</div>` : ''}`;
}


// ╔═══ §5.5 ─── VIEW: HISTORY (Match-Liste mit Filter) ─────────────────╗
//     Filterbar nach Spieler. Zeigt Badge-Chips pro Match.
// ╚═════════════════════════════════════════════════════════════════════════╝
function vHistory(){
  if(!matches.length)return `<div class="view-head"><h2>Verlauf ${hilfeKnopf('verlauf')}</h2></div>${erklaerKarte('verlauf', emptyState('scroll','Noch keine Partien'))}`;
  let list=[...matches].reverse();
  if(histFilter!=='all')
    list=list.filter(m=>[m.a1,m.a2,m.b1,m.b2].includes(histFilter));
  
  // ═══ PAGINIERUNGSLOGIK ═══
  const ITEMS_PER_PAGE = 20; // Anzahl der Matches pro Seite
  const currentPage = _histPage; // Nutze die globale Variable
  const totalPages = Math.ceil(list.length / ITEMS_PER_PAGE);
  const paginatedList = list.slice(currentPage * ITEMS_PER_PAGE, (currentPage + 1) * ITEMS_PER_PAGE);
  
  const opts=`<option value="all">Alle Spieler</option>`+
    [...players].sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${p.id}" ${histFilter===p.id?'selected':''}>${esc(p.name)}</option>`).join('');
  
  // ── Die Partie im Verlauf [§C27] ─────────────────────────────────
  // Beide Teams standen weiß und fett nebeneinander, der Stand grau in der
  // Mitte: wer gewonnen hat, sah man erst an den Zahlen darunter. Die Regel
  // `.mteam .won` suchte ein Kind und traf nie — die Klasse sitzt an
  // `.mteam` selbst. Jetzt stehen Gesichter vor den Namen, der Sieger hell,
  // der Verlierer leise, und im Stand leuchtet die Zahl des Siegers. Die
  // Partien eines Tages stehen unter einem Tageskopf mit ihrer Zahl, wie im
  // Feed, und die Zeile nennt nur noch die Uhrzeit. Die Gestaltung liegt im
  // CSS; im Markup standen die Marken der Auszeichnungen als Inline-Stil
  // [§C31].
  const proTag={};
  list.forEach(m=>{const k=tagKey(mts(m));proTag[k]=(proTag[k]||0)+1;});
  let tagVorher=null;
  const rows=paginatedList.map(m=>{
    const aWon=m.winner==='A';
    const team=(ids,w,r)=>`<div class="mteam${r?' r':''} ${w?'won':'lost'}"><span class="mteam-av">${ids.map(id=>{const p=pmap()[id];return p?avHtml(p,'',{}):'';}).join('')}</span>`
      +`<span class="mteam-n">${esc(pname(ids[0]))} & ${esc(pname(ids[1]))}</span></div>`;
    const dl=ids=>ids.map(id=>{const d=(m.deltas||{})[id]||0;
      return `<span><b>${esc(pname(id))}</b> <span class="delta-v ${d>=0?'pos':'neg'}">${Math.round(d)>=0?'+':'−'}${Math.abs(Math.round(d))}</span></span>`;}).join('');
    const earned=badgesEarnedInMatch(m.id);
    // Eine Marke je Spieler mit allen Zeichen darin. Mit einer Marke je
    // Auszeichnung stand derselbe Name bis zu dreimal nebeneinander, und die
    // Reihe brach in eine zweite Zeile.
    const jeKopf=new Map();
    earned.forEach(e=>{const l=jeKopf.get(e.playerId);if(l)l.push(e.badge);else jeKopf.set(e.playerId,[e.badge]);});
    const badgeChips=earned.length?`<div class="mrow-bd">${[...jeKopf].map(([pid,bs])=>
      `<span title="${esc(bs.map(b=>b.name).join(', '))}">${bs.map(b=>badgeIc(b,'12px')).join('')}<span>${esc(pname(pid).split(' ')[0])}</span></span>`
    ).join('')}</div>`:'';
    const k=tagKey(mts(m));
    const kopf=k!==tagVorher?`<div class="mtag"><b>${esc(datumFmt(mts(m),'wt'))}</b><span>${esc(datumFmt(mts(m),'tm'))}</span>`
      +`<em class="num">${proTag[k]} ${proTag[k]===1?'Partie':'Partien'}</em></div>`:'';
    tagVorher=k;
    return `${kopf}<div class="mrow" data-match="${m.id}">
      <div class="mrow-top">
        ${team([m.a1,m.a2],aWon,false)}
        <div class="mscore num${aWon?'':' re'}" style="--n:${Math.round(100*m.score_a/((m.score_a+m.score_b)||1))}"><em class="${aWon?'w':''}">${m.score_a}</em><i>:</i><em class="${aWon?'':'w'}">${m.score_b}</em></div>
        ${team([m.b1,m.b2],!aWon,true)}
      </div>
      <div class="mrow-bot"><div class="mdeltas">${dl([m.a1,m.a2,m.b1,m.b2])}</div></div>
      ${badgeChips}
      <div class="mrow-bot mrow-fuss"><span>${datumFmt(mts(m),'uhr')}</span>
        <span data-delmatch="${m.id}" class="mrow-edit">${svgI('edit')} bearbeiten</span></div>
    </div>`;
  }).join('');

  // ═══ PAGINIERUNGS-CONTROLS ═══
  const paginationControls = totalPages > 1 ? `
    <div style="display:flex;align-items:center;gap:8px;margin-top:16px;padding-bottom:20px;width:100%">
      <button class="btn ghost sm" id="prevPageBtn" style="flex:1;min-width:0;padding:10px 8px;white-space:nowrap" ${currentPage===0?'disabled':''}>← Vorher</button>
      <div style="flex-shrink:0;color:var(--muted);font-size:11px;font-family:'Sometype Mono',monospace;text-align:center;padding:0 2px;white-space:nowrap">
        <b style="color:var(--ink)">${currentPage+1}</b> / <b style="color:var(--ink)">${totalPages}</b>
      </div>
      <button class="btn ghost sm" id="nextPageBtn" data-historymax="${totalPages-1}" style="flex:1;min-width:0;padding:10px 8px;white-space:nowrap" ${currentPage>=(totalPages-1)?'disabled':''}>Weiter →</button>
    </div>
  ` : '';

  return `
    <div class="view-head"><h2>Verlauf ${hilfeKnopf('verlauf')}</h2><p>${tausender(list.length)} Partien</p></div>
    ${erklaerKarte('verlauf')}
    <div class="search" style="margin-bottom:14px">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/></svg>
      <select id="histSel" style="padding-left:40px">${opts}</select>
    </div>
    ${list.length?`<div class="mlist">${rows}</div>${paginationControls}`:emptyState('search','Keine Partien für diesen Filter')}`;
}


// ╔═══ §5.6 ─── VIEW: MATCH-EINGABE ────────────────────────────────────╗
//     Spieler-Auswahl + Score-Eingabe für neues Match.
// ╚═════════════════════════════════════════════════════════════════════════╝
let M={A1:'',A2:'',B1:'',B2:'',pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:0,sb:0};
function vMatch(){
  const pos=k=>`<select data-pos="${k}"><option value="atk" ${M['p'+k]==='atk'?'selected':''}>↑ Sturm</option><option value="def" ${M['p'+k]==='def'?'selected':''}>↓ Abwehr</option></select>`;
  const slot=(t,n)=>{
    const key=t+n;
    const sel=M[key]?pmap()[M[key]]:null;
    return `<div class="slot"><div class="psel"><div class="combo">
      <input type="text" data-combo="${key}" placeholder="Spieler tippen…" autocomplete="off"
        value="${sel?esc(sel.name):''}" class="${sel?'filled':''}">
      <div class="combo-list" data-combolist="${key}"></div>
    </div></div><div class="possel">${pos(key)}</div></div>`;
  };
  return `
    <div class="view-head"><h2>Neue Partie ${hilfeKnopf('eingabe')}</h2><p>Aufstellen, Tore eintragen, speichern</p></div>
    ${erklaerKarte('eingabe')}
    <div class="builder">
      <div class="team-block A"><div class="team-label">Team A <span class="tag" id="avgA"></span></div>${slot('A',1)}${slot('A',2)}</div>
      <div class="gegen"><span class="line"></span><span class="gegen-wort">VS</span><span class="line"></span></div>
      <div class="team-block B"><div class="team-label">Team B <span class="tag" id="avgB"></span></div>${slot('B',1)}${slot('B',2)}</div>
    </div>
    <div class="score-board" style="margin-top:12px">
      <div class="score-col A"><div class="cl">Team A</div>
        <div class="stepper"><button data-step="sa,-1">−</button><span class="sval num" id="svA" data-scoreedit="sa">${M.sa}</span><button data-step="sa,1">+</button></div></div>
      <div class="score-sep">:</div>
      <div class="score-col B"><div class="cl">Team B</div>
        <div class="stepper"><button data-step="sb,-1">−</button><span class="sval num" id="svB" data-scoreedit="sb">${M.sb}</span><button data-step="sb,1">+</button></div></div>
    </div>
    ${/* Der Hinweis steht unter den Zahlen, die er meint, und hat die Zeile
          für sich: neben „Mischen" brach er auf schmalen Telefonen ab. Die
          Zeile darunter trägt die beiden Knöpfe wie bei Padel; ein neuer
          Spieler ließ sich vorher nur in der Liga anlegen, und wer beim
          Eintragen merkte, dass einer fehlt, verlor die Aufstellung. */''}
    <div class="sval-hinweis">Zahl antippen, um sie direkt einzugeben</div>
    <div id="chanceSlot"></div>
    <div style="display:flex;justify-content:space-between;align-items:center;margin:-4px 0 10px;gap:8px">
      <button class="btn ghost" id="addPlayerBtn" style="width:auto;flex-shrink:0;padding:8px 14px;font-size:11px;border-radius:10px">+ Spieler anlegen</button>
      <button class="btn ghost" id="shuffleBtn" style="width:auto;flex-shrink:0;padding:8px 14px;font-size:11px;border-radius:10px">Teams mischen</button>
    </div>
    <div id="previewSlot"></div>
    <div class="btn-row" style="margin-top:4px">
      <button class="btn ghost sm" id="clearM" style="flex:0 0 38%">Leeren</button>
      <button class="btn" id="saveM" disabled>Speichern</button>
    </div>`;
}

// ╔═══ §5.7 ─── VIEW: SETTINGS ─────────────────────────────────────────╗
//     Spieler verwalten, Saison-Recap, App-Reset (hinter Passwort-Lock).
// ╚═════════════════════════════════════════════════════════════════════════╝
function vSettings(){
  // `zeig` ist die Beschriftung, wenn der Regler in anderen Schritten zählt
  // als der Wert: der Zuschlag je Partie stand als „15" da und meint 1,5 Elo.
  // Ein Regler heißt nach dem, was er tut: „Tempo (K-Faktor)“ nannte dazu
  // den Namen der Rechengröße; was Tempo heißt, steht in „So wirken die Regler“.
  const sl=(id,name,val,min,max,suf,zeig)=>`<div class="slider-wrap">
    <div class="sh"><span class="sn">${name}</span><span class="sv"><span id="${id}v">${zeig==null?val:zeig}</span>${suf||''}</span></div>
    <input type="range" id="${id}" min="${min}" max="${max}" value="${val}"></div>`;
  // Aktuelle Werte für Erklärungen (mit Fallbacks)
  const c = {
    k:          Math.round(cfg.k_factor),
    risk:       Math.round((cfg.risk_split ?? 0.6)*100),
    pos:        Math.round((cfg.pos_swing ?? 0.45)*100),
    winBoost:   Math.round((cfg.win_boost ?? 1.12)*100),
    movDamp:    Math.round((cfg.mov_loss_damp ?? 0.5)*100),
    bonus:      komma(cfg.match_bonus ?? 1.5, 1),
    startElo:   Math.round(cfg.start_elo ?? 0),
    npMult:     Math.round((cfg.new_player_mult ?? 1.5)*100),
    npMidMult:  Math.round((cfg.new_player_mid_mult ?? 1.2)*100),
    vetDamp:    Math.round((cfg.veteran_damp ?? 0.85)*100),
    movMax:     Math.round((cfg.mov_max_boost ?? 0.4)*100),
    expProt:    Math.round((cfg.exp_protect_max ?? 0.1)*100),
    udElo:      Math.round((cfg.underdog_elo_max ?? 0.15)*100),
    udGames:    Math.round((cfg.underdog_games_max ?? 0.05)*100),
    lowDamp:    Math.round((cfg.low_elo_loss_damp ?? 0)*100),
  };
  // Die Einstellungen öffnen ohne Passwort: Sicherung, Erklärkarten und der
  // Stand der App gehören jedem Gerät. Nur die Regler der Elo-Formel, das
  // Neuberechnen und das Einblenden schreiben in die Liga und stehen hinter
  // dem Schloss (`settingsUnlocked`, `openSettingsLock`). Vorher führte das
  // Zahnrad direkt zur Passwortabfrage, und wer nur eine Erklärkarte
  // zurückholen oder eine Sicherung speichern wollte, kam nicht hinein.
  const allgemein = `
    <div class="card" style="margin-top:14px">
      <div class="mini-label">Sicherung und Export</div>
      <p class="cfg-satz" style="margin-top:10px">
        Hier lässt sich jederzeit eine eigene Kopie der Liga speichern, falls in der Cloud etwas verloren geht.
      </p>
      <div style="display:flex;flex-direction:column;gap:8px;margin-top:12px">
        <button class="btn ghost" id="expXlsxBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('scroll')} Partien als Excel (.xlsx)</button>
        <button class="btn ghost" id="expSaveBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('sichern')} Sicherung speichern (.json)</button>
        <button class="btn ghost sm" id="expCsvBtn" style="width:100%;font-size:11px">Stattdessen als CSV</button>
      </div>
      <p class="cfg-satz leise" style="margin-top:12px">
        <b style="color:var(--acid)">Excel</b> enthält alle ${tausender(matches.length)} Partien mit Namen, Positionen und Ergebnissen,
        dazu Spieler und Saisons, zum Anschauen und Weitergeben.<br>
        Die <b style="color:var(--acid)">Sicherung</b> ist die vollständige Kopie mit Elo und Einstellungen.
        Mit ihr lässt sich die Liga im Ernstfall wieder aufbauen.
      </p>
      <div style="height:1px;background:var(--line);margin:14px 0"></div>
      <button class="btn" id="impBackupBtn" style="width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('hochladen')} Datei einspielen</button>
      <p class="cfg-satz leise" style="margin-top:10px">
        Nimmt .xlsx, .csv und .json. Vorher zeigt eine Vorschau, was dazukommt.
        <b style="color:var(--acid)">Es wird nie etwas gelöscht oder überschrieben</b>, nur fehlende Partien kommen dazu.
      </p>
    </div>

    ${/* Die Erklärkarten: wer eine geschlossen hat, holt sie hier zurück.
          Nur dieses Gerät, nichts in der Liga. */ ''}
    <div class="card" style="margin-top:14px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">
        <div><div class="mini-label">Erklärkarten</div>
          <div style="font-size:12px;color:var(--muted);margin-top:6px" id="hinweiseZahl">${hinweiseWeg().size
            ? (hinweiseWeg().size === 1 ? 'Eine' : hinweiseWeg().size) + ' auf diesem Gerät geschlossen'
            : 'Alle werden gezeigt'}</div></div>
        <button class="btn ghost sm" id="hinweiseZurueckBtn" style="width:auto;padding:7px 12px;font-size:11px;flex-shrink:0" ${hinweiseWeg().size?'':'disabled'}>Alle wieder zeigen</button>
      </div>
    </div>

    <div class="card" style="margin-top:14px">
      <div class="mini-label">Stand der App</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;gap:10px">
        <div style="font-size:12px;color:var(--ink2);font-family:'Sometype Mono',monospace">${BUILD_VERSION}</div>
        <button class="btn ghost sm" id="forceReloadBtn" style="width:auto;padding:7px 12px;font-size:11px;flex-shrink:0">Neu laden</button>
      </div>
      <p class="cfg-satz leise" style="margin-top:10px">
        Neue Fassungen kommen von selbst. Fehlt etwas, hilft „Neu laden“.
      </p>
    </div>
`;
  const tuer = `
    <div class="card cfg-tuer" style="margin-top:14px">
      <div class="mini-label">Feintuning</div>
      <p class="cfg-satz leise" style="margin-top:8px">Die Regler der Elo-Formel. Sie gelten für die ganze Liga und brauchen das Passwort.</p>
      <button class="btn ghost" id="feintuningBtn" style="margin-top:12px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('lock')} Feintuning öffnen</button>
    </div>`;
  return `
    <div class="view-head"><h2>Einstellungen</h2></div>
    ${allgemein}
    ${settingsUnlocked ? `    <div class="view-head cfg-abschnitt" id="feintuning"><h2>Feintuning ${hilfeKnopf('formel')}</h2><p>Wie Siege und Niederlagen die Elo verändern</p></div>
    ${erklaerKarte('formel')}

    <div class="cfg-section-title">Grundwerte</div>
    <div class="card">
      ${sl('cfgK','Tempo',c.k,8,64,'')}
      ${sl('cfgStartElo','Start-Elo jeder Saison',c.startElo,0,1000,'')}
    </div>

    <div class="cfg-section-title">Partner und Position</div>
    <div class="card">
      ${sl('cfgRisk','Last des schwächeren Partners',c.risk,0,100,'\u00A0%')}
      ${sl('cfgPos','Ausgleich der Position',c.pos,0,100,'\u00A0%')}
    </div>

    <div class="cfg-section-title">Sieg und Niederlage</div>
    <div class="card">
      ${sl('cfgWinBoost','Mehr für Siege',c.winBoost,100,140,'\u00A0%')}
      ${sl('cfgMovDamp','Tordifferenz bei Niederlagen',c.movDamp,0,100,'\u00A0%')}
      ${sl('cfgMovMax','Zuschlag für Kantersiege',c.movMax,0,100,'\u00A0%')}
      ${sl('cfgLowEloLossDamp','Schutz für Schwächere',c.lowDamp,0,100,'\u00A0%')}
    </div>

    <div class="cfg-section-title">Zuschläge</div>
    <div class="card">
      ${sl('cfgBonus','Zuschlag je Partie',Math.round((cfg.match_bonus ?? 1.5)*10),0,50,' Elo',c.bonus)}
      ${sl('cfgExpProt','Schutz für Erfahrene',c.expProt,0,30,'\u00A0%')}
      ${sl('cfgUdElo','Außenseiter-Zuschlag (Elo)',c.udElo,0,100,'\u00A0%')}
      ${sl('cfgUdGames','Aufhol-Zuschlag (Partien)',c.udGames,0,100,'\u00A0%')}
    </div>

    <div class="cfg-section-title">Tempo nach Erfahrung</div>
    <div class="card">
      ${sl('cfgNpMult','Neulinge (unter 5 Partien)',c.npMult,100,200,'\u00A0%')}
      ${sl('cfgNpMidMult','Anfänger (unter 15 Partien)',c.npMidMult,100,200,'\u00A0%')}
      ${sl('cfgVetDamp','Spitze (über Start + 400 Elo)',c.vetDamp,0,100,'\u00A0%')}
    </div>

    ${/* Die Erklärungen standen in Fachsprache da („MoV-Dämpfung",
          „tanh-skaliert nach 30 Spiele-Differenz", „Neuling-Multi") und
          heißen jetzt wie ihr Regler. Was ein Regler bewirkt, nicht wie
          die Kurve dahinter verläuft. */ ''}
    <div class="card">
      <div class="mini-label">So wirken die Regler</div>${/* Ein Regler auf 0 wirkt nicht: dort stand „bis zu 0 %", als gäbe es
           den Schutz, nur klein. */''}
      <div class="cfg-satz" style="line-height:1.8">
        <b style="color:var(--acid)">Tempo</b> — Wie stark eine einzelne Partie die Elo verändert. Hoch heißt große Sprünge, niedrig kleine.<br>
        <b style="color:var(--acid)">Start-Elo</b> — Mit diesem Wert beginnt jeder Spieler eine Saison.<br>
        <b style="color:var(--acid)">Last des schwächeren Partners</b> — ${c.risk > 0 ? `Ist ein Partner 400 Elo oder mehr schwächer, bewegt sich die Elo des Stärkeren um ${c.risk} % weniger und die des Schwächeren um ${c.risk} % mehr, nach Sieg wie nach Niederlage.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Ausgleich der Position</b> — Auf der schwächeren Position bringt ein Sieg mehr und kostet eine Niederlage weniger, höchstens ${Math.round(POS_GRENZE*100)} %. Auf der stärkeren ist es umgekehrt, höchstens ${Math.round(POS_DAEMPFER*100)} %. Welche Position die schwächere ist, steht im Profil. Je höher der Regler, desto schneller ist die Grenze erreicht.<br>
        <b style="color:var(--acid)">Mehr für Siege</b> — Ein Sieg bringt ${c.winBoost-100} % mehr, als eine Niederlage kostet. So steigt die Elo mit der Zeit.<br>
        <b style="color:var(--acid)">Tordifferenz bei Niederlagen</b> — Sie zählt bei einer Niederlage nur zu ${c.movDamp} %. Ein 0:10 kostet so nicht dreimal so viel wie ein 5:10.<br>
        <b style="color:var(--acid)">Zuschlag für Kantersiege</b> — ${c.movMax > 0 ? `Ein 10:0 zählt bis zu ${100+c.movMax} % einer gewöhnlichen Partie.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Schutz für Schwächere</b> — ${c.lowDamp > 0 ? `Wer unter dem Elo-Schnitt der Partie liegt, verliert bei einer Niederlage weniger: je weiter darunter, desto weniger, bis zu ${c.lowDamp} %.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Zuschlag je Partie</b> — ${c.bonus} Elo für jede Partie, ob Sieg oder Niederlage.<br>
        <b style="color:var(--acid)">Schutz für Erfahrene</b> — ${c.expProt > 0 ? `Ab der 5. Partie einer Saison kostet eine Niederlage weniger, ab der 30. bis zu ${c.expProt} %.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Außenseiter-Zuschlag</b> — ${c.udElo > 0 ? `Wer gegen deutlich Stärkere gewinnt, bekommt bis zu ${c.udElo} % mehr. Er kostet nie etwas.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Aufhol-Zuschlag</b> — ${c.udGames > 0 ? `Wer weniger Partien hat als die Gegner, bekommt bis zu ${c.udGames} % mehr. Er kostet nie etwas.` : 'Steht auf 0 und wirkt nicht.'}<br>
        <b style="color:var(--acid)">Neulinge und Anfänger</b> — In den ersten 5 Partien einer Saison wirkt das Tempo zu ${c.npMult} %, bis zur 14. Partie zu ${c.npMidMult} %.<br>
        <b style="color:var(--acid)">Spitze</b> — Wer mehr als 400 Elo über dem Start steht, bewegt sich nur mit ${c.vetDamp} % des Tempos.<br>
        <b style="color:var(--acid)">Saison</b> — Mit jedem Monat beginnt die Elo neu beim Startwert. Die Karriere-Elo ist der Schnitt der Elo am Ende jeder Saison.
      </div>
    </div>
    <div class="card" style="margin-top:14px;border:1px solid rgba(190,242,100,.18);background:linear-gradient(155deg,rgba(190,242,100,.06),var(--surface) 80%)">
      <div class="mini-label" style="color:var(--acid);display:flex;align-items:center;gap:6px">${svgI('info')}Wirkung der Regler</div>
      <p class="cfg-satz" style="margin-top:8px">
        Änderungen an den Reglern wirken <b style="color:var(--acid)">nur auf neue Partien</b>.
        Alte Partien, Saisons und Auszeichnungen bleiben, wie sie sind.
      </p>
      <p class="cfg-satz" style="margin-top:6px">
        Sollen sie auch für alte Partien gelten, lassen sich alle neu berechnen.
        <b style="color:var(--red)">Dabei ändert sich die Elo jeder Partie.</b>
      </p>
      <button class="btn" id="recalcBtn" style="margin-top:14px;width:100%;display:inline-flex;align-items:center;justify-content:center;gap:8px">${svgI('neuRechnen')} Alle Partien neu berechnen</button>
    </div>

    ${players.filter(p=>p.hidden).length?`
    <div class="card" style="margin-top:14px">
      <div class="mini-label">Ausgeblendete Spieler</div>
      <div style="display:flex;flex-direction:column;gap:4px;margin-top:10px">
        ${players.filter(p=>p.hidden).map(p=>`
          <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)">
            <div style="display:flex;align-items:center;gap:10px">
              ${avHtml(p,'width:32px;height:32px;border-radius:9px;font-size:11px')}
              <span style="font-weight:600">${esc(p.name)}</span>
            </div>
            <button data-unhide="${p.id}" class="btn ghost sm" style="width:auto;padding:7px 12px;font-size:11px">Einblenden</button>
          </div>`).join('')}
      </div>
    </div>`:''}

` : tuer}
    `;
}

// ╔═══ §5.8 ─── MATCH PREVIEW & SAVE-LOGIK ─────────────────────────────╗
//     Live-Preview der Elo-Deltas + doSaveMatch() schreibt Match und zeigt
//     Achievement-Toasts (Badge-Trigger via getBadgeEarnedCache).
// ╚═════════════════════════════════════════════════════════════════════════╝
function readM(){
  const main=document.getElementById('main');if(!main) return;
  main.querySelectorAll('[data-p]').forEach(s=>M[s.dataset.p]=s.value);
  main.querySelectorAll('[data-pos]').forEach(s=>M['p'+s.dataset.pos]=s.value);
}
function validM(){const ids=[M.A1,M.A2,M.B1,M.B2];
  return !ids.some(x=>!x)&&new Set(ids).size===4&&M.sa!==M.sb
    &&M.pA1!==M.pA2&&M.pB1!==M.pB2;}
function teamsFromM(){return{teamA:[{id:M.A1,pos:M.pA1},{id:M.A2,pos:M.pA2}],teamB:[{id:M.B1,pos:M.pB1},{id:M.B2,pos:M.pB2}]};}
// Genau das letzte vollständige Eingabeergebnis, keine wachsende Sammlung
// aller getesteten Aufstellungen. Die Rechnung bleibt computeMatch; Chance,
// Vorschau und Speichern lesen dasselbe Ergebnis ohne eigene Elo-Formel.
function _matchInputResult(){
  const key=JSON.stringify([_cache.version,currentSeason().id,M.A1,M.A2,M.B1,M.B2,
    M.pA1,M.pA2,M.pB1,M.pB2,M.sa,M.sb]);
  const memo=_cache._matchInputMemo;
  if(memo && memo.key===key && memo.matches===matches && memo.players===players && memo.cfg===cfg) return memo.result;
  const {teamA,teamB}=teamsFromM();
  const result=computeMatch(teamA,teamB,M.sa>M.sb?'A':'B',M.sa,M.sb);
  _cache._matchInputMemo={key,matches,players,cfg,result};
  return result;
}
let _matchPreviewPlan=null;
function requestMatchPreview(){
  const slot=document.getElementById('previewSlot'),save=document.getElementById('saveM');
  if(!slot || !save) return;
  // Validität und Zahlen antworten sofort; Wappen und analytische Vorschau
  // höchstens einmal im nächsten Bild, immer für den letzten Eingabestand.
  save.disabled=!!doSaveMatch._busy || !validM();
  if(_matchPreviewPlan && _matchPreviewPlan.slot===slot) return;
  if(_matchPreviewPlan) cancelAnimationFrame(_matchPreviewPlan.frame);
  const plan={slot,frame:0};_matchPreviewPlan=plan;
  plan.frame=requestAnimationFrame(()=>{
    if(_matchPreviewPlan!==plan) return;
    _matchPreviewPlan=null;
    if(document.getElementById('previewSlot')===slot) updatePreview();
  });
}
function updatePreview(){
  if(_matchPreviewPlan){cancelAnimationFrame(_matchPreviewPlan.frame);_matchPreviewPlan=null;}
  const slot = document.getElementById('previewSlot');
  const save = document.getElementById('saveM');
  if(!slot || !save) return;
  const P = pmap();
  const gSim = getGlobalSim();
  const seasonElo = id => gSim.elo[id] ?? cfg.start_elo;

  const setAvg = (el,a,b) => {
    const e = document.getElementById(el);
    if(e && P[a] && P[b]) e.textContent = 'Ø '+Math.round((seasonElo(a)+seasonElo(b))/2)+' (Saison)';
    else if(e) e.textContent = '';
  };
  setAvg('avgA', M.A1, M.A2); setAvg('avgB', M.B1, M.B2);

  const ids = [M.A1,M.A2,M.B1,M.B2].filter(Boolean);
  // Die Siegchance steht, sobald vier verschiedene Spieler auf ihren Rollen
  // stehen — nicht erst, wenn der Stand eingetragen ist: beim Aufstellen ist
  // sie die Frage, nach dem Spiel nur noch eine Zahl.
  const chanceSlot = document.getElementById('chanceSlot');
  const aufgestellt=ids.length===4 && new Set(ids).size===4 && M.pA1!==M.pA2 && M.pB1!==M.pB2;
  const c=aufgestellt?_matchInputResult():null;
  if(chanceSlot){
    const html=c?_matchChanceHtml(c.expA):'';
    if(chanceSlot._matchChanceHtml!==html){chanceSlot.innerHTML=html;chanceSlot._matchChanceHtml=html;}
  }
  if(new Set(ids).size !== ids.length){
    slot.innerHTML = `<div class="preview" style="color:var(--red);font-size:12px;text-align:center">Ein Spieler steht doppelt.</div>`;
    save.disabled = true; return;
  }
  // Beide Spieler eines Teams müssen unterschiedliche Positionen haben
  const allFour = ids.length === 4;
  if(allFour && (M.pA1===M.pA2 || M.pB1===M.pB2)){
    slot.innerHTML = `<div class="preview" style="color:var(--red);font-size:12px;text-align:center">Jedes Team braucht Sturm + Abwehr.</div>`;
    save.disabled = true; return;
  }
  if(!validM()){slot.innerHTML=''; save.disabled=true; return;}

  const winner = M.sa > M.sb ? 'A' : 'B';
  const{teamA, teamB} = teamsFromM();
  const line = s => {
    const d = c.res[s.id];
    return `<div class="delta-row">
      <span class="dn">${esc(P[s.id].name)}
        <span class="chip ${s.pos}">${s.pos==='atk'?'STU':'ABW'}</span>
      </span>
      <span class="delta-v ${d>=0?'pos':'neg'}">${Math.round(d)>=0?'+':'−'}${Math.abs(Math.round(d))}</span>
    </div>`;
  };
  // Die Siegchance steht schon unter dem Stand (_matchChanceHtml); hier
  // stand derselbe Balken ein zweites Mal.
  slot.innerHTML = `<div class="preview">
    <div class="prob-cap">Team ${winner} gewinnt ${M.sa}:${M.sb}
      ${c.mov>1.08?' · Kantersieg ×'+komma(c.mov,2):''}
    </div>
    <div class="delta-list">
      ${line(teamA[0])}${line(teamA[1])}
      <div class="delta-div"></div>
      ${line(teamB[0])}${line(teamB[1])}
    </div>
  </div>`;
  save.disabled = !!doSaveMatch._busy;
}

// ── Die Siegchance beim Aufstellen [§C27] ────────────────────────────
// Unter der Score-Karte, sobald die vier stehen: die beiden Paare, das Wort
// dazu und der Balken der Vorschau, aus derselben Rechnung, mit der die
// Partie danach gewertet wird (`computeMatch`). Ohne Erklärsatz — die Zahl
// über zwei Teams erklärt sich selbst. Das Wort zeigt zum Favoriten.
function _matchChanceHtml(c){
  if(c===undefined){try {c=_matchInputResult().expA;}catch(e){return '';}}
  if(c == null || !isFinite(c)) return '';
  const pA = Math.round(c * 100), pB = 100 - pA;
  const wort = chanceWort(Math.max(c, 1 - c));
  const mitte = wort === 'Favorit' ? (c >= .5 ? '← Favorit' : 'Favorit →') : wort;
  return `<div class="m-chance"><div class="m-ch-r">${rcpPaarHtml([M.A1, M.A2], 26)}`
    + `<span class="m-ch-w">${esc(mitte)}</span>${rcpPaarHtml([M.B1, M.B2], 26)}</div>`
    + `<div class="prob"><div class="pa" style="width:${pA}%">${pA}\u00A0%</div><div class="pb" style="width:${pB}%">${pB}\u00A0%</div></div></div>`;
}

async function doSaveMatch(){
  if(doSaveMatch._busy) return;
  readM(); if(!validM()){toast('Partie unvollständig',true);return;}
  const state=M,draft={...M},save=document.getElementById('saveM'),saveHtml=save?save.innerHTML:'';
  doSaveMatch._busy=true;
  if(save){save.disabled=true;save.setAttribute('aria-busy','true');save.textContent='Speichere…';}
  let insertedRow=null;
  try {
  const winner = M.sa > M.sb ? 'A' : 'B';
  const c = _matchInputResult();

  const row = {
    a1:M.A1, a1_pos:M.pA1, a2:M.A2, a2_pos:M.pA2,
    b1:M.B1, b1_pos:M.pB1, b2:M.B2, b2_pos:M.pB2,
    score_a:M.sa, score_b:M.sb, winner, deltas:c.res, exp_a:c.expA
  };
  // insert(...).select() gibt die erzeugte Zeile inkl. id + created_at zurück,
  // damit die lokale Kopie exakt der DB entspricht (created_at wird für die
  // Saison-Filterung in matchesInSeason zwingend gebraucht).
  const{data:inserted, error} = await sb.from('matches').insert(row).select().single();
  if(error){toast('Fehler: '+error.message,true);return;}

  // Fallback: falls select() nicht greift, created_at lokal setzen,
  // sonst fiele das frische Match aus matchesInSeason heraus.
  const savedRow = inserted || {...row, created_at:new Date().toISOString()};
  insertedRow=savedRow;

  // Die Partie steht in der Datenbank; ab hier wartet niemand mehr auf das
  // Netz [§3.1c]. Lokal anhängen, zeichnen, und was die Datenbank daraus
  // ableitet (Positionsstärke, Saison-Elo), schreibt die Kette danach.
  // Vorher stand der Knopf bis zum Ende des Neuladens auf „Speichere…" —
  // gemessen 3,3 Sekunden, davon eine Anfrage für die Partie selbst.
  // Eine neue Partie ist ein neuer Datenstand: dieselben Töpfe wie nach
  // einem Abruf (`LADEN_TOEPFE`), sonst zeigte ein Reiter den alten.
  matches = [...matches, savedRow];
  invalidateCache(LADEN_TOEPFE);
  // Ein während des Wartens geänderter Entwurf und ein bewusst gewechselter
  // Reiter gehören dem Nutzer, nicht der verspäteten Speicherantwort.
  if(M===state && Object.keys(draft).every(k=>M[k]===draft[k])){
    M={A1:'',A2:'',B1:'',B2:'',pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:0,sb:0};
    if(tab==='match') tab='ranking';
  }
  neuZeichnen();
  imHintergrund(() => persistNewMatch(savedRow.id));
  loadAll();

  // ─── ACHIEVEMENT-TOASTS ───────────────────────────────────────────
  // badgesEarnedInMatch liefert genau die in DIESEM Match neu erreichten
  // Badges (Pre-State-Vergleich → echte Neuerreichungen, keine
  // Wiederholungen). Gerechnet nach dem ersten Bild der neuen Ansicht: die
  // Auszeichnungen der ganzen Liga zu rechnen kostet mehr als das Zeichnen,
  // und die Rangliste soll nicht auf den Toast warten.
  //
  // ⚠ Common-Badges (grün) werden NICHT als Toast gezeigt, weil sie zu
  // häufig feuern und sonst eine Toast-Kaskade von 5+ PopUps entsteht.
  // Sie bleiben im Match-Review sichtbar und zählen im Profil weiter.
  nachDemBild().then(() => {
    const toastWorthy = badgesEarnedInMatch(savedRow.id).filter(e => rarityOf(e.badge.id) !== 'common');
    if(toastWorthy.length){
      toastWorthy.forEach(e => showAchievementToast(pname(e.playerId), e.badge));
    } else {
      // Die Wirkung in der zweiten Zeile, und ein Weg zurück: wer sich beim
      // Stand vertippt hat, musste bisher die Partie suchen, öffnen und
      // löschen.
      const sieger = winner === 'A' ? [row.a1,row.a2] : [row.b1,row.b2];
      toast('Partie gespeichert', 'ok', {
        sub: sieger.map(pname).join(' & ') + ' gewinnen ' + standFuer(savedRow),
        aktion: {label:'Rückgängig', fn: () => partieLoeschen(savedRow.id)}});
    }
  });
  } catch(e){
    console.warn('Match speichern:',e);
    // Nach erfolgreichem Insert ist die Partie schon gespeichert. Den alten
    // Entwurf nicht als erneut speicherbare Kopie liegenlassen, falls nur
    // das Nachladen oder eine Folgepersistenz fehlschlägt.
    if(insertedRow && M===state && Object.keys(draft).every(k=>M[k]===draft[k])){
      M={A1:'',A2:'',B1:'',B2:'',pA1:'atk',pA2:'def',pB1:'atk',pB2:'def',sa:0,sb:0};
      if(tab==='match') render();
    }
    toast(insertedRow?'Partie gespeichert. Anzeige fehlgeschlagen.':'Speichern fehlgeschlagen.',true);
  } finally {
    doSaveMatch._busy=false;
    if(save && save.isConnected){save.removeAttribute('aria-busy');save.innerHTML=saveHtml;}
    if(tab==='match') updatePreview();
  }
}

