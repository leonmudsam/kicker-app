// ╔═══ §9.3 ─── TEAM PROFIL SHEET ──────────────────────────────────────╗
//     Statistiken für ein konkretes Duo.
// ╚═════════════════════════════════════════════════════════════════════════╝
// Der Tisch von oben für zwei [§C27]: links die Abwehr mit ihren beiden
// Stangen, rechts der Sturm mit seinen, die Figuren in ihrer echten Zahl
// (eins, zwei, fünf, drei). Die Aufstellung stand als zwei Zeichen mit einem
// Pfeil dazwischen in einem Kasten, der über den Tisch nichts sagte.
function aufstellungHtml(links, rechts, px, offen){
  const W = 320, H = 132;
  const stange = (x, n) => `<path d="M${x} 3V${H - 3}" class="st"/>` + Array.from({length:n}, (_, i) => `<rect x="${x - 3.5}" y="${(H * (i + 1) / (n + 1) - 7).toFixed(1)}" width="7" height="14" rx="2.5" class="fi"/>`).join('');
  const feld = `<rect x="6" y="8" width="${W - 12}" height="${H - 16}" rx="10" class="fe"/><path d="M160 8V${H - 8}" class="li"/><circle cx="160" cy="66" r="20" class="li"/><path d="M6 46H1V86H6M314 46H319V86H314" class="to"/>`
    + stange(28, 1) + stange(136, 2) + stange(184, 5) + stange(292, 3);
  const POS = {atk:['Sturm', 'posSturm'], def:['Abwehr', 'posAbwehr']};
  const wer = (p, pos) => `<button type="button" class="auf-wer ${offen ? '' : pos}" data-detail="${esc(p.id)}"><span class="auf-b">${avHtml(p, '', {ins:true, px})}</span>
    <b>${esc(p.name)}</b><span>${offen ? 'Wechselt' : svgI(POS[pos][1]) + POS[pos][0]}</span></button>`;
  return `<div class="auf-feld"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${feld}</svg>${wer(links, 'def')}${wer(rechts, 'atk')}</div>`;
}

// Die Marke über den Namen heißt „Duo" wie die Liste, aus der man kommt
// („43 Duos", „Die Duos der Liga"); „Team" ist die Seite einer Partie.
function showTeam(p1Id,p2Id){
  const pm=pmap();
  const pA=pm[p1Id], pB=pm[p2Id];
  if(!pA||!pB) return;
  _sheetSetReopen(()=>showTeam(p1Id,p2Id));
  const d=teamDetail(p1Id,p2Id);
  const kopf = paarKopfHtml({marke:'Duo', a:pA, b:pB});
  if(!d.games){
    openSheet(kopf + emptyState('handshake','Noch keine gemeinsamen Partien'));
    paarBinden();
    return;
  }

  const wr=Math.round(d.wr*100);
  const gdStr=mitVorz(d.gd);
  const eloStr=mitVorz(d.eloDelta);

  // ─── KENNZAHLEN, gezeichnet [§C27] ───
  // Vier Zahlen standen in vier Kästen in vier Farben, darunter ein Balken
  // mit derselben Quote noch einmal, drei Kästen „Serien" und weiter unten
  // ein Form-Verlauf, dessen Endwert die Elo aus dem Kasten oben war. Jetzt
  // trägt jede Kennzahl ihre Zeichnung: die Siegquote jede Partie als Zelle
  // in Spielreihenfolge, die Torbilanz je Partie auf ihrer Skala, die Elo
  // ihren Verlauf, die laufende Serie ihren Lauf. Nichts steht zweimal.
  let kennzahlenHtml = '';
  if(d.games >= 1){
    // Die Elo-Bahn des Duos aus der Sim-History (live, gecached) statt aus
    // m.deltas, damit der Endwert zur Elo passt, die überall sonst steht.
    const histById = getHistoryByMatchId();
    const mById = new Map(matches.map(x => [x.id, x]));
    let trace = 0;
    const series = [0], folge = [];
    for(const mid of d.matchIdsChrono){
      const h = histById.get(mid), mm = mById.get(mid);
      const ds = h && h.deltas ? h.deltas : (mm && mm.deltas) || {};
      trace += (ds[d.ids[0]] || 0) + (ds[d.ids[1]] || 0);
      series.push(trace);
      if(mm){
        const aufA = d.ids.includes(mm.a1) && d.ids.includes(mm.a2);
        folge.push((aufA ? mm.winner === 'A' : mm.winner === 'B') ? 'j' : 'n');
      }
    }
    // Siegquote: die letzten 50 Partien als Zellen — eine Wand aus zweihundert
    // wäre keine Zeichnung mehr.
    const zellen = folge.slice(-50).map(z => `<i${z === 'j' ? ' class="j"' : ''}></i>`).join('');
    // Torbilanz je Partie auf ihrer Skala von −10 bis +10.
    const jePartie = d.games ? d.gd / d.games : 0;
    const bw = Math.min(50, Math.abs(jePartie) / 10 * 50);
    // Elo: der Verlauf als Linie.
    const W = 120, H = 34;
    const minE = Math.min(...series), maxE = Math.max(...series), range = Math.max(20, maxE - minE);
    const eloY = e => 4 + (1 - (e - minE) / range) * (H - 8);
    const pfad = glattPfad(series.map((e, i) => [series.length > 1 ? i / (series.length - 1) * W : 0, eloY(e)]));
    // Serie: der laufende Lauf, dahinter die längsten.
    const cs = d.currentStreak;
    const serieZ = cs === 0 ? '–' : Math.abs(cs);
    const serieE = cs > 0 ? (cs === 1 ? 'Sieg in Folge' : 'Siege in Folge')
                 : cs < 0 ? (cs === -1 ? 'Niederlage in Folge' : 'Niederlagen in Folge') : 'keine Serie';
    // Der Lauf steht auf der Länge der längsten Serie dieser Art: die offenen
    // Felder sagen, wie weit es bis dahin ist.
    const lauf = Math.min(20, Math.abs(cs));
    const laufBis = Math.min(20, Math.max(Math.abs(cs), cs > 0 ? d.longestWinStreak || 0 : d.longestLossStreak || 0));
    // Ist der laufende Lauf der längste, stand dieselbe Zahl zweimal in der
    // Kachel: „11 Siege in Folge“, darunter „am längsten 11 Siege“.
    const lw = d.longestWinStreak || 0, ll = d.longestLossStreak || 0;
    const siege = n => n === 0 ? 'noch kein Sieg' : `${n} ${n === 1 ? 'Sieg' : 'Siege'}`;
    const niederl = n => n === 0 ? 'noch keine Niederlage' : `${n} ${n === 1 ? 'Niederlage' : 'Niederlagen'}`;
    const serieU = cs > 0 && cs >= lw ? `längste Serie · ${ll ? 'höchstens ' : ''}${niederl(ll)}`
      : cs < 0 && -cs >= ll ? `längste Serie · ${lw ? 'höchstens ' : ''}${siege(lw)}`
      : `am längsten ${lw}\u00A0${lw === 1 ? 'Sieg' : 'Siege'}, ${ll}\u00A0${ll === 1 ? 'Niederlage' : 'Niederlagen'}`;
    kennzahlenHtml = `<div class="duo-kz">
      <div class="duo-kz-k"><div class="duo-kz-w"><b class="${wr >= 50 ? 'auf' : 'ab'}">${wr} %</b><span>Siegquote</span></div>
        <div class="duo-kz-g"><div class="duo-kz-zellen" style="--sp:${folge.length > 24 ? 25 : 12}">${zellen}</div></div>
        <div class="duo-kz-s">${d.wins} ${d.wins === 1 ? 'Sieg' : 'Siege'} · ${d.losses} ${d.losses === 1 ? 'Niederlage' : 'Niederlagen'}${folge.length > 50 ? '<br>oben die letzten 50' : ''}</div></div>
      <div class="duo-kz-k"><div class="duo-kz-w"><b class="${vorzTon(d.gd, 'auf', 'ab')}">${gdStr}</b><span>Torbilanz</span></div>
        <div class="duo-kz-g"><div class="duo-kz-skala"><i class="${vorzTon(jePartie, 'auf', 'ab')}" style="${jePartie >= 0 ? 'left:50%' : 'right:50%'};width:${bw.toFixed(1)}%"></i></div></div>
        <div class="duo-kz-s">Ø ${mitVorz(jePartie, jePartie && Math.abs(jePartie) < .1 ? 2 : 1)} je Partie</div></div>
      <div class="duo-kz-k"><div class="duo-kz-w"><b class="${vorzTon(d.eloDelta, 'auf', 'ab')}">${eloStr}</b><span>Elo zusammen</span></div>
        <div class="duo-kz-g duo-kz-linie ${vorzTon(d.eloDelta, 'auf', 'ab')}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path class="fl" d="${pfad}L${W} ${H}L0 ${H}Z"/><path d="${pfad}"/></svg><i style="top:${(eloY(series[series.length - 1]) / H * 100).toFixed(1)}%"></i></div>
        <div class="duo-kz-s">aus ${d.games} ${d.games === 1 ? 'Partie' : 'Partien'}, alle Saisons</div></div>
      <div class="duo-kz-k"><div class="duo-kz-w"><b class="${cs > 0 ? 'auf' : cs < 0 ? 'ab' : ''}">${serieZ}</b><span>${serieE}</span></div>
        <div class="duo-kz-g">${lauf ? `<div class="aw-lauf duo-kz-lauf ${cs > 0 ? 'auf' : 'ab'}">${'<i></i>'.repeat(lauf)}${'<i class="frei"></i>'.repeat(laufBis - lauf)}</div>` : ''}</div>
        <div class="duo-kz-s">${serieU}</div></div>
    </div>`;
  }

  // ─── AUFSTELLUNG: typisch und, wo sie besser war, die andere ───
  // Kamen beide je mindestens zweimal vor und hat die seltenere die höhere
  // Quote (`teamDetail.bestLineup`), stehen beide nebeneinander. Hälfte zu
  // Hälfte gibt es keine typische: allein steht dann bei beiden „Wechselt“, neben der
  // besseren heißt die andere „Genauso oft“.
  const seiten = (posA, px, offen) => { const l = posA === 'def' ? pA : pB; return aufstellungHtml(l, l === pA ? pB : pA, px, offen); };
  const halb = d.games >= 2 && d.dominantCount === d.swapped, typA = d.posStats[pA.id].dom;
  const variante = (titel, posA, wrV, n, kl) => `<div class="auf-v"><div class="auf-v-t">${titel}</div>${seiten(posA, 40)}
    <div class="auf-v-z num"><b class="${kl}">${Math.round(wrV * 100)}\u00A0%</b> aus ${n}</div></div>`;
  const aufstellung = d.bestLineup
    ? `<div class="auf-zwei">${variante(halb ? 'Genauso oft' : 'Typisch', typA, d.bestLineup.typicalWr, d.dominantCount, '')}${
        variante('Beste Siegquote', typA === 'atk' ? 'def' : 'atk', d.bestLineup.wr, d.bestLineup.games, 'auf')}</div>`
    : seiten(typA, 74, halb) + (d.games >= 2 ? `<div class="auf-n"><span class="auf-anteil" aria-hidden="true"><i style="flex-grow:${d.dominantCount}"></i>${d.swapped ? `<i class="um" style="flex-grow:${d.swapped}"></i>` : ''}</span>
        <div class="num"><span>In <b>${d.dominantCount} / ${d.games}</b> Partien</span><span>${d.swapped}× getauscht</span></div></div>` : '');

  // ─── AUSZEICHNUNGEN ALS TEAM (alle Saisons) ───
  // Dieselbe Kachel wie im Awards-Reiter [§C27], ohne die beiden Gesichter
  // und den Namen (`ohne`): das Blatt trägt sie im Kopf, und in jeder Kachel
  // wiederholt drückten sie die Zahl nach unten und machten die Reihen
  // verschieden hoch. Bei den Erzfeinden steht, gegen wen.
  const tAch = teamAchievements(p1Id, p2Id), _tR = awardRankings('all'), eigen = paarKey(p1Id, p2Id);
  const gegenWen = a => { if(a.key !== 'rivalry') return ''; const g = paarKey(...a.x.idsA) === eigen ? a.x.idsB : a.x.idsA; return 'gegen ' + g.map(pname).join(' & '); };
  const teamAwards = !tAch.length ? '' : rcpAbschnitt('Auszeichnungen als Team')
    + awVitrineHtml(tAch.map(a => awKachelHtml(a.key, [a.x], {rang:a.rank || null, mehr:0, ohne:true, gegen:gegenWen(a),
        liste:awListe(a.key, _tR), attr:`data-team-award="${esc(a.key)}"`})));

  // ─── LIGA-TITEL (Team of the Season) ───
  // Eine Zeile mit allen Monaten: eine Kachel je Titel stand bei einem Titel
  // allein neben zwei Dritteln leerer Fläche.
  const titel = !d.seasonTitles.length ? '' : rcpKarte('Liga-Titel', `<div class="paar-titel"><span class="rcp-zeile-ic">${svgI('handshake')}</span>
    <div><b>Team of the Season</b><div class="paar-titel-m">${d.seasonTitles.map(t => `<span class="num">${esc(t.label)}</span>`).join('')}</div></div></div>`, {klasse:'blau'});

  // ─── IN ZAHLEN ───
  // Tore und Gegentore je Partie als zwei Balken auf derselben Skala bis
  // zehn: nebeneinander als Zahlen in Kästen sah man nicht, wie weit sie
  // auseinanderliegen. „Zu Null" steht einmal, ein „10:0" daneben wäre
  // dieselbe Zahl: eine Partie bis zehn ohne Gegentor IST ein 10:0.
  let zahlenHtml = '';
  if(d.games >= 2){
    const balken = (l, v, kl) => `<div class="paar-tore"><span>${l}</span><i class="${kl}"><i style="width:${Math.min(100, v * 10).toFixed(1)}%"></i></i><b class="num">${komma(v, 1)}</b></div>`;
    const fakten = [
      d.shutouts > 0 && {v:d.shutouts + '×', l:'Zu Null'},
      d.topScore && {v:d.topScore, l:'Häufigster Stand', d:d.topScoreCount + '×'},
    ].filter(Boolean);
    zahlenHtml = balken('Ø Tore', d.gf / d.games, 'auf') + balken('Ø Gegentore', d.ga / d.games, 'ab') + (fakten.length ? rcpZahlenHtml(fakten) : '');
  }

  // ─── GEGNER ───
  const gegner = (g, wort, kl) => { const p = g && pm[g.oid]; return !p ? '' : `<div class="rcp-zeile klick" data-detail="${esc(p.id)}">
    <span class="rcp-zeile-av">${avGr(p, 38)}</span>
    <span class="rcp-zeile-tx"><span class="paar-geg ${kl}">${wort}</span><span class="rcp-zeile-n">${esc(p.name)}</span>
      <span class="rcp-zeile-s">${g.g} ${g.g === 1 ? 'Partie' : 'Partien'} gegeneinander</span></span>
    <span class="paar-geg-b"><span class="num"><b class="auf">${g.w}</b> · <b class="ab">${g.g - g.w}</b></span>${paarLeisteHtml(g.w, g.g - g.w)}</span></div>`; };
  const gegnerHtml = gegner(d.nemesis, 'Erzgegner', 'ab') + gegner(d.favorite, 'Lieblingsgegner', 'auf');

  // ─── HÖHEPUNKTE UND DIE LETZTEN ───
  // Jede Zeile nennt ihren Tag; die Überraschung stand als einzige ohne ihn
  // da und nannte nur die Erwartung.
  const gegen = m => { const a = [m.a1, m.a2], wir = a.includes(p1Id) && a.includes(p2Id); return 'vs ' + esc((wir ? [m.b1, m.b2] : a).map(pname).join(' & ')); };
  const hoehe = (e, art) => { if(!e) return '';
    const [wort, ic, kl] = {win:['Höchster Sieg', 'explosion', 'auf'], upset:['Größte Überraschung', 'tornado', 'lila'], loss:['Schlimmste Niederlage', 'skull', 'ab']}[art];
    return paarZeileHtml({m:e.m, won:art !== 'loss', ic, name:`<em class="paar-h ${kl}">${wort}</em>${gegen(e.m)}`, stand:e.score, ton:art === 'loss' ? 'ab' : 'auf',
      sub:datumFmt(e.m.created_at, 'tmx') + (art === 'upset' ? ` · Erwartung ${Math.round(e.expected * 100)}\u00A0%` : '')}).replace('paar-e auf', 'paar-e ' + kl); };
  const hoehen = hoehe(d.biggestWin, 'win') + hoehe(d.biggestUpset, 'upset') + hoehe(d.biggestLoss, 'loss');
  const letzte = d.recent.map(r => paarZeileHtml({m:r.m, won:r.won, name:gegen(r.m), sub:datumFmt(r.m.created_at, 'tmx'), stand:standFuer(r.m, r.won)})).join('');
  const liste = h => h && `<div class="rcp-liste">${h}</div>`;

  openSheet(`${kopf}
    ${kennzahlenHtml}
    ${teamAwards}
    ${titel}
    ${rcpKarte(d.bestLineup ? 'Aufstellungs-Vergleich' : 'Typische Aufstellung', aufstellung, {klasse:'auf-karte'})}
    ${rcpKarte('In Zahlen', zahlenHtml)}
    ${rcpKarte('Gegner', liste(gegnerHtml))}
    ${rcpKarte('Höhepunkte', liste(hoehen))}
    ${rcpKarte(d.recent.length === 1 ? 'Letzte Partie' : 'Letzte ' + d.recent.length + ' Partien', liste(letzte))}`);
  paarBinden();
  document.querySelectorAll('#sheet [data-team-award]').forEach(el => {
    el.onclick = () => sheetNav(() => { awPeriod = 'all'; awSeasonId = null; showAward(el.dataset.teamAward); });
  });
}

function showMatchDetail(mid){
  const m=matches.find(x=>x.id===mid);if(!m)return;
  _sheetSetReopen(()=>showMatchDetail(mid));
  // DB-First: Delta-Anzeige immer aus m.deltas (Wahrheitsquelle).
  // matchBreakdown() bleibt für Slider-Detail-Komponenten verfügbar.
  const line=(id,pos)=>{
    const d=(m.deltas||{})[id]||0;
    // Die Position als Wort mit Zeichen, nicht als „STU" und „ABW" [§6].
    return `<div class="delta-row" data-md-spieler="${esc(id)}" style="cursor:pointer"><span class="dn">${esc(pname(id))} <span class="chip ${pos}">${svgI(pos==='atk'?'bolt':'shield')}${pos==='atk'?'Sturm':'Abwehr'}</span></span><span class="delta-v ${vorzTon(d)}">${mitVorz(Math.round(d))}</span></div>`;
  };
  // Auszeichnungen durch dieses Match
  const earned=badgesEarnedInMatch(mid);
  // Abschnitte des Blatts tragen den Kopf jedes Blatts (blattAbschnittHtml)
  // [§C27]; hier stand als einzige Stelle ein `.mini-label` in anderer
  // Schrift, anderem Gewicht und engerem Abstand.
  const earnedHtml=earned.length?`
    ${blattAbschnittHtml('abzeichen', 'Auszeichnungen in dieser Partie')}
    <div style="display:flex;flex-direction:column;gap:5px">
      ${(()=>{
        // Eine Zeile je Spieler, nicht je Auszeichnung: fünf Marken zweier
        // Spieler standen als fünf Karten untereinander, und derselbe Name
        // dreimal. Die Farbe je Marke sagt weiter die Klasse (legendär Gold,
        // selten Violett, gewöhnlich Grün, negativ Rot).
        const jeSpieler = new Map();
        earned.forEach(e => { if(!jeSpieler.has(e.playerId)) jeSpieler.set(e.playerId, []);
          jeSpieler.get(e.playerId).push(e.badge); });
        return [...jeSpieler].map(([pid, bs]) => `<div class="rrow" style="padding:10px 13px;cursor:default;align-items:flex-start">
          <div class="rmid"><div class="rname" style="font-size:13px">${esc(pname(pid))}</div>
            <div style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:5px">${bs.map(b => {
              const color = (RARITY_META[rarityOf(b.id)]||{}).color || 'var(--ink2)';
              return `<span style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:${color}">`
                + `<span class="svg-ic" style="display:inline-flex">${badgeIc(b,'14px')}</span>${esc(b.name)}</span>`;
            }).join('')}</div></div>
        </div>`).join('');
      })()}
    </div>`:''
  ;
  // „Team A gewinnt" sagte, was das Band darunter ohnehin zeigt, und nannte
  // niemanden. Die Siegchance vor dem Anpfiff steht dagegen sonst nirgends
  // im Blatt, ohne dass man die Elo-Analyse aufklappt.
  const sieger = m.winner==='A' ? [m.a1,m.a2] : [m.b1,m.b2];
  // Dieselbe Quelle wie die Karte der Partie im Feed: die Erwartung aus der
  // Elo-Bahn, erst dahinter der gespeicherte Wert. Mit `m.exp_a` allein
  // stand hier 50 %, auf der Karte derselben Partie 57 %.
  const _h = getHistoryByMatchId().get(mid);
  const _expA = _h && _h.expA != null ? _h.expA : (typeof m.exp_a === 'number' ? m.exp_a : null);
  const chance = _expA == null ? null
    : Math.max(1, Math.round((m.winner==='A' ? _expA : 1 - _expA) * 100));
  // Kopf und Bühne wie in jedem Blatt einer Partie [§C27]: die Sieger hell,
  // die Verlierer leiser, der Stand in der Mitte. Vorher stand der Stand als
  // Überschrift und darunter zwei graue Kästen „Team A" und „Team B".
  openSheet(`${blattKopfHtml({ic:'ball', titel:'Partie', unter:dateStr(m.created_at)})}
    ${buehneHtml(m, {zeile: sieger.map(pname).join(' und ') + ' gewinnen'
      + (chance != null ? ' · Siegchance vorher ' + chance + '\u00a0%' : '')})}
    <div class="preview" style="margin-top:16px"><div class="delta-list">
      ${line(m.a1,m.a1_pos)}${line(m.a2,m.a2_pos)}<div class="delta-div"></div>${line(m.b1,m.b1_pos)}${line(m.b2,m.b2_pos)}
    </div></div>
    <button class="btn ghost sm" id="showBreakdownBtn" style="margin-top:10px">${svgI('chartBar')} Elo-Analyse anzeigen</button>
    <div id="breakdownSlot"></div>
    ${earnedHtml}
    <div class="blatt-fuss">
      <button type="button" class="btn gefahr" id="delThisMatch">${svgI('trash')}Löschen</button>
      <button type="button" class="btn" id="editThisMatch">${svgI('edit')}Bearbeiten</button>
    </div>`);
  // Breakdown-Button
    document.getElementById('showBreakdownBtn').onclick=()=>{
    const bd=matchBreakdown(mid);
    const slot=document.getElementById('breakdownSlot');
    // Ohne Aufschlüsselung sagt der Leerstand, was fehlt [§C27], statt
    // „Keine Daten verfügbar" in eigener Form, das nach einem Fehler klang.
    if(!bd||!Object.keys(bd).length){slot.innerHTML='<div class="leerstand">Für diese Partie gibt es keine Aufschlüsselung</div>';return;}
    // DB-First-Werte (was tatsächlich in der DB steht & oben angezeigt wird).
    // Die Aufschlüsselungs-Faktoren stammen aus simulateEloWithSliders und können
    // abweichen, wenn Slider oder Code-Logik seit dem Match geändert wurden.
    const histById=getHistoryByMatchId();
    const hist=histById.get(mid);
    const dbDeltas=(hist&&hist.deltas)||{};
    const dbBefore=(hist&&hist.eloBefore)||{};
    const dbAfter=(hist&&hist.eloAfter)||{};
    const ids=[m.a1,m.a2,m.b1,m.b2];
    // Divergenz erkennen: weicht die Slider-Summe relevant von der DB ab?
    const anyDiverged=ids.some(id=>{
      const b=bd[id]; if(!b||dbDeltas[id]===undefined)return false;
      return Math.abs(dbDeltas[id]-b.finalDelta)>=1;
    });
    const rows=ids.map(id=>{
      const b=bd[id]; if(!b)return '';
      // Elo-Analyse zeigt exakte Werte mit 2 Nachkommastellen — keine Rundung wie überall sonst.
      // Ein negativer Posten trägt das Minuszeichen wie jede Elo-Änderung der
      // App; hier stand der Bindestrich, „-23,64“ neben „−24“ in der Tabelle.
      const sign=v=>mitVorz(v,2);
      // Die große Zahl ist die genaue Rechnung, die Summe der Zeilen darunter.
      // Verbucht wird in ganzen Elo; das zeigt die Zeile „40 → 55" darunter,
      // und die Analyse ist dazu da, zu zeigen, was vor dem Runden steht. Eine
      // Zeile „Rundung" glich die große Zahl an den verbuchten Wert an —
      // „+15,00" über „Rundung −0,12" — und versteckte damit die Rechnung.
      const hasDb=dbDeltas[id]!==undefined;
      const headerDelta=b.finalDelta;
      // Saison-Elo: bei DB-Werten sind das gespeicherte Integer (deshalb keine zusätzliche
      // Präzision möglich). Bei Sim-Fallback geben wir 1 Nachkommastelle aus.
      const fmtElo=v=>(v<0?'\u2212':'')+(Number.isInteger(v)?String(Math.abs(v)):komma(Math.abs(v),1));
      const seasonBefore=fmtElo(hasDb?dbBefore[id]:b.startElo);
      const seasonAfter=fmtElo(hasDb?dbAfter[id]:b.endElo);
      const simDelta=b.finalDelta;
      const rowDiverged=hasDb&&Math.abs(dbDeltas[id]-simDelta)>=1;
      // Ausgeblendet wird nur, was als 0,00 dastünde. Mit einer Schwelle von
      // 0,1 fehlten kleine Posten, und die Zeilen ergaben die Summe nicht.
      const zeigt=v=>Math.abs(v)>=0.005;
      const factors=[];
      factors.push({label:'Basis (Erwartung)',val:b.rawBase,desc:b.won?'Sieg'+(b.expected<0.5?' gegen stärkeres Team':''):'Niederlage'+(b.expected>0.5?' gegen schwächeres Team':'')});
      if(zeigt(b.movEffect)) factors.push({label:'Tordifferenz',val:b.movEffect,desc:b.won?'Klarer Sieg':'Hohe Niederlage'+(b.movMult<1.2?' (gedämpft)':'')});
      if(zeigt(b.winBoostEffect)) factors.push({label:'Mehr für Siege',val:b.winBoostEffect,desc:'+'+komma(((b.winBoost-1)*100),1)+'\u00A0% gegen eine Niederlage'});
      if(b.expProtect<1) factors.push({label:'Schutz für Erfahrene',val:b.expProtectEffect,desc:komma(((1-b.expProtect)*100),1)+'\u00A0% Schutz'});
      if(b.lowEloDamp!==undefined && zeigt(b.lowEloEffect||0)){
        factors.push({label:'Schutz für Schwächere',val:b.lowEloEffect,desc:komma(((1-b.lowEloDamp)*100),1)+'\u00A0% weniger Verlust'});
      }
      if(zeigt(b.rawBase*b.movMult*b.winBoost*b.expProtect*(b.underdogMult-1))){
        // Underdog-Boost setzt sich aus zwei unabhängig clampten Komponenten zusammen
        // (Elo-Gap + Spiele-Gap). Wir zeigen nur die wirksamen (positiven) Anteile,
        // weil negative Differenzen keinen Effekt mehr haben.
        const eloPart   = b.underdogEloDiff>0   ? b.underdogEloDiff+' Elo schwächer'   : null;
        // Gemeint ist die Erfahrung: so viele Partien weniger in der Saison als
        // der Schnitt der Gegner. „1 Partien weniger" stand da ohne beides.
        const gamesPart = b.underdogGamesDiff>0 ? b.underdogGamesDiff+(b.underdogGamesDiff === 1 ? ' Partie' : ' Partien')+' weniger gespielt' : null;
        const desc = [eloPart, gamesPart].filter(Boolean).join(' · ') || 'Außenseiter';
        // Effekt ohne lowElo-Anteil: rawBase*mov*boost*expProtect*(underdogMult-1)
        const undEffect = b.rawBase*b.movMult*b.winBoost*b.expProtect*(b.underdogMult-1);
        factors.push({label:'Außenseiter-Zuschlag',val:undEffect, desc});
      }
      if(zeigt(b.riskEffect)) factors.push({label:b.riskShare<1?'Last im Team (stärker)':'Last im Team (schwächer)',val:b.riskEffect,desc:'Stärkeverteilung im Team'});
      // Schwach oder stark sagt der Faktor, nicht der Multiplikator: nach
      // einer Niederlage auf der schwachen Position ist der kleiner als
      // eins, und dort stand „Starke Position". Dahinter steht, was der
      // Faktor tut, in Prozent wie beim Sieg-Boost: ohne die Zahl war nicht
      // zu sehen, warum 0,49 bei einem und 2,48 beim anderen stand [§C44].
      if(zeigt(b.posEffect)){
        const schwach=b.posFactor>1, pz=komma(Math.abs(b.posFactor-1)*100,1)+'\u00A0% ';
        factors.push({label:'Ausgleich der Position',val:b.posEffect,
          desc:(schwach?'Schwache':'Starke')+' Position · '+pz+(schwach?(b.won?'Bonus':'Schutz'):(b.won?'Dämpfer':'Abzug'))});
      }
      factors.push({label:'Zuschlag je Partie',val:b.matchBonus,desc:'fest +'+komma(b.matchBonus,2)}); 
      const factorRows=factors.map(f=>`<div class="ea-posten" style="display:flex;justify-content:space-between;align-items:center;padding:3px 0;font-size:11px">
        <div><span style="color:var(--ink)">${f.label}</span> <span style="color:var(--muted);font-size:10px">${f.desc}</span></div>
        <span class="ea-wert" style="font-family:'Sometype Mono',monospace;font-weight:700;color:${f.val>=0?'var(--acid)':'var(--red)'}">${sign(f.val)}</span>
      </div>`).join('');
      // Gespeichert ist das Delta vom Tag der Partie; die Faktoren rechnen mit
      // den Einstellungen von heute. Stehen sie mehr als eine Elo auseinander,
      // sagt die Zeile, was damals verbucht wurde.
      const divergeNote=rowDiverged?`<div class="ea-heute" style="font-size:10px;color:var(--gold);margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-family:'Sometype Mono',monospace">Verbucht wurden ${dbDeltas[id]>=0?'+':'−'}${Math.abs(dbDeltas[id])} mit den Einstellungen vom Tag der Partie</div>`:'';
      // Unter dem Stand die Siegchance, wie sie überall heißt. Hier stand
      // „K=1,0 · Erw. 47,5 %“: der Name einer Rechengröße und eine Abkürzung.
      return `<div class="ea-spieler" style="background:var(--surface);border:1px solid var(--line);border-radius:var(--r-sm);padding:12px;margin-top:8px">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
          <span style="font-weight:700;font-size:13px">${esc(pname(id))}</span>
          <span class="ea-summe" data-elo="${headerDelta}" style="font-family:'Archivo Black',sans-serif;font-size:15px;color:${headerDelta>=0?'var(--acid)':'var(--red)'}">${sign(headerDelta)}</span>
        </div>
        <div style="font-size:10px;color:var(--muted);margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--line)">
          <div style="display:flex;justify-content:space-between">
            <span>${seasonBefore} → ${seasonAfter}</span>
            <span>Siegchance ${komma((b.expected*100),1)}\u00A0%</span>
          </div>
        </div>
        ${factorRows}
        ${divergeNote}
      </div>`;
    }).join('');
    const banner=anyDiverged?`<div style="background:rgba(247,207,74,.08);border:1px solid rgba(247,207,74,.3);border-radius:var(--r-xs);padding:10px 12px;margin-top:10px;font-size:11.5px;color:var(--gold);line-height:1.5">
      Verbucht wurde, was am Tag der Partie galt; die Zeilen darunter rechnen mit den heutigen Einstellungen. <b>Alle Partien neu berechnen</b> in den Einstellungen bringt beides zusammen.
    </div>`:'';
    slot.innerHTML=`${blattAbschnittHtml('chartBar', 'Elo-Analyse')}${banner}${rows}`;
    document.getElementById('showBreakdownBtn').style.display='none';
  };

  document.getElementById('editThisMatch').onclick=()=>sheetNav(()=>showEditMatch(mid));
  document.getElementById('delThisMatch').onclick=async()=>{
    // Die Frage nennt, was verloren geht: diese Partie und alles, was aus
    // ihr gerechnet wurde.
    const ja = await bestaetigen({ic:'trash', gefahr:true, ja:'Löschen', nein:'Behalten',
      titel:'Partie löschen?',
      text:`${pname(m.a1)} & ${pname(m.a2)} gegen ${pname(m.b1)} & ${pname(m.b2)}, ${m.score_a}:${m.score_b} vom ${dateStr(m.created_at)}. Elo, Serien und Rekorde werden danach neu gerechnet.`});
    if(!ja) return;
    closeSheet(true);
    await partieLoeschen(mid);
  };
  // Die vier Namen führen ins Profil: das Blatt zeigte je Spieler die Elo
  // dieser Partie, und von dort ging es nur zum Duo weiter, nicht zu ihm.
  document.querySelectorAll('#sheet [data-md-spieler]').forEach(el=>{
    el.onclick=()=>sheetNav(()=>showPlayer(el.dataset.mdSpieler));
  });
  // Team-Chips → Team-Profil
  document.querySelectorAll('[data-team]').forEach(el=>{
    el.onclick=()=>{
      const [a,b]=el.dataset.team.split('|');
      if(!a||!b) return;
      sheetNav(()=>showTeam(a,b));
    };
  });
}

// Eine Partie löschen und die Liga neu rechnen. Eine Stelle für das Blatt
// der Partie und für „Rückgängig" nach dem Speichern [§C27] — zwei Kopien
// hätten irgendwann verschiedene Töpfe geleert.
// Gezeigt wird die Liga ohne die Partie, sobald die Datenbank sie gelöscht
// hat; die Deltas, die sich dadurch ändern, schreibt die Kette danach
// [§3.1c]. Vorher stand „Lösche & berechne neu…" sechs Sekunden da, und ein
// Fehler beim Löschen fiel nicht auf: die Liga wurde trotzdem ohne die
// Partie neu gerechnet, die in der Datenbank noch stand.
async function partieLoeschen(mid){
  toast('Lösche…');
  const {error} = await sb.from('matches').delete().eq('id', mid);
  if(error){ toast('Nicht gelöscht', 'err', {sub:'Es gibt gerade keine Verbindung zur Liga.'}); return; }
  const weg = matches.find(x => x.id === mid);
  const r = ligaNeuRechnen(matches.filter(x => x.id !== mid));
  neuZeichnen();
  toast('Gelöscht', 'ok');
  // Der Monat der Partie ändert sich auch, wenn keine andere Delta es tut.
  imHintergrund(() => rechnungSchreiben(r, weg ? [seasonOf(weg.created_at).id] : []), true);
  loadAll();
}
