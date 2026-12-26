// ╔═══ §C40 ─── DER ABSCHIED ─────────────────────────────────────────╗
//     Ein Karriereende ist die einzige Nachricht, die eine ganze Laufbahn
//     erzählt. Die Story im Feed sagt, DASS es passiert ist; das Blatt
//     erzählt die Laufbahn: wann sie anfing, wie sie Saison für Saison lief,
//     die besonderen Momente, mit wem und gegen wen, worin der Spieler am
//     stärksten war und was beim Abschied in der Ewigen Tafel stand.
//
//     Gerechnet wird nichts Neues. Jede Zahl kommt aus der Stelle, aus der
//     sie auch Profil, Rückblick und Tafel lesen [§C27] — Serie, Peak,
//     Partner, Fingerabdruck, Saisonrangliste, eingefrorene Rekorde und
//     Prestige. Gebaut wird aus dem Baukasten der Rückblicke [§C31].
// ╚═════════════════════════════════════════════════════════════════════════╝

// Die Daten einer Laufbahn. Ein Topf mit Version im Schlüssel, also mit
// Deckel [§3 Caching]; gerechnet wird beim Öffnen und nicht beim Laden.
function abschiedDaten(pid){
  const key = 'ab_' + pid + '_' + matches.length + '_' + _cache.version;
  if(!_cache._abschied) _cache._abschied = {};
  if(_cache._abschied[key]) return _cache._abschied[key];
  _topfDeckel(_cache._abschied, 8);
  const pm = pmap(), p = pm[pid];
  if(!p) return null;
  const ms = matchesOfPlayer(pid, matches);
  if(!ms.length) return null;
  const sim = getGlobalSim();
  let siege = 0, tore = 0, gegen = 0, upset = null, klar = null;
  ms.forEach(m => {
    const aufA = m.a1 === pid || m.a2 === pid;
    const gew = (aufA && m.winner === 'A') || (!aufA && m.winner === 'B');
    const f = aufA ? m.score_a : m.score_b, g = aufA ? m.score_b : m.score_a;
    tore += f || 0; gegen += g || 0;
    if(!gew) return;
    siege++;
    const chance = m.exp_a == null ? .5 : (aufA ? m.exp_a : 1 - m.exp_a);
    if(!upset || chance < upset.chance) upset = {m, chance};
    if(!klar || f - g > klar.abstand) klar = {m, abstand:f - g};
  });
  const serie = longestPlayerStreakInfo(pid, matches);
  // Die Partner und Gegner aus der Bilanz des Profils [§C27]: dieselbe
  // Liste, aus der das Profil seine Beziehungskarten zieht.
  const h2h = playerH2HList(pid, 1);
  const partner = h2h.filter(x => x.teamG >= 5)
    .sort((a, b) => b.teamW / b.teamG - a.teamW / a.teamG || b.teamG - a.teamG).slice(0, 3);
  const gegner = h2h.filter(x => x.oppG >= 6);
  const liebling = gegner.slice().sort((a, b) => b.oppW / b.oppG - a.oppW / a.oppG || b.oppG - a.oppG)[0] || null;
  const angst = gegner.slice().sort((a, b) => a.oppW / a.oppG - b.oppW / b.oppG || b.oppG - a.oppG)[0] || null;
  // Saison für Saison: der Platz kommt aus derselben Rangliste wie der
  // Saison-Rückblick (`saisonRang`). Der Monat, in dem er aufgehört hat,
  // rankt ihn nicht mehr [§C40] — dort steht kein Platz.
  const cur = currentSeason().id;
  const sids = (allPastSeasons() || []).slice();
  if(!sids.includes(cur)) sids.push(cur);
  const saisons = sids.sort().map(sid => {
    const n = (sim.seasonPlayed[sid] || {})[pid] || 0;
    if(!n) return null;
    const r = saisonRang(sid), i = r.findIndex(e => e.id === pid);
    return {sid, n, platz:i >= 0 ? i + 1 : 0, von:r.length,
            elo:Math.round(((sim.seasonEndElos[sid] || {})[pid]) ?? cfg.start_elo),
            meister:i === 0 && sid !== cur};
  }).filter(Boolean);
  const chroniken = sids.map(sid => {
    const t = seasonTitleOf(pid, sid);
    return t ? {sid, name:t.name, ic:t.ic, tone:t.tone, ev:t.ev} : null;
  }).filter(Boolean);
  const badges = getCachedBadges(pid) || [];
  const klasse = {legendary:0, rare:0, common:0};
  badges.forEach(b => { const k = rarityOf(b.id); if(klasse[k] != null) klasse[k] += b.count || 1; });
  const d = {
    pid, name:p.name, ende:ruhestandMs(pid), erste:ms[0], letzte:ms[ms.length - 1],
    spiele:ms.length, siege, quote:siege / ms.length, tore, gegen,
    elo:Math.round(sim.careerElo[pid] ?? cfg.start_elo),
    peak:Math.round(sim.peakElo[pid] ?? cfg.start_elo),
    serie, upset, klar, partner, liebling, angst, saisons, chroniken,
    titel:meisterTitel(pid),
    potw:countPeriodWins(pid, matches, 'week'), potd:countPeriodWins(pid, matches, 'day'),
    rekorde:chroniclesOfPlayer(pid).filter(r => !r.neg),
    prestige:prestigeOf(pid), rang:getPlayerRank(pid),
    legendaer:badges.filter(b => rarityOf(b.id) === 'legendary'), klasse,
    auszeichnungen:badges.reduce((s, b) => s + (b.count || 1), 0)
  };
  _cache._abschied[key] = d;
  return d;
}

// Die Bühne: das Wappen groß mit Band, so wie es beim Abschied stand —
// Insignium, Rangfarbe und die Aura der Titel [§C36] —, darunter Rangstufe
// und die Zeit von der ersten Partie bis zum Karriereende. Der Name steht
// darüber im Kopf; auf der Bühne ein zweites Mal sagte er nichts Neues. Dieselbe Bühne für Story und Blatt [§C27].
// `zeit` nennt einen anderen Zeitraum: die Karte eines Karriereendes, nach dem
// er zurückkam, endet bei ihrem Tag, die einer Rückkehr zeigt die Pause.
// Die Rückkehr hat ihr eigenes Licht (`_abTuer`). `zahlen` stehen mit auf
// der Bühne: als eigener Kasten darunter waren sie die zweite Fläche für
// dieselbe Person, wie beim Sieger im Rückblick nie.
function abschiedBuehneHtml(pid, zeit, zahlen){
  const d = abschiedDaten(pid);
  if(!d) return '';
  const pr = d.prestige, zurueck = !!(zeit && zeit.von);
  return `<div class="rcp-karte ab-buehne${zurueck ? ' zurueck' : ''}" data-pid="${esc(pid)}">
    ${zurueck ? _abTuer() : '<div class="ab-strahl" aria-hidden="true"></div>'}
    <div class="ab-av">${rcpAvHtml(pid, 132, {band:true, titel:d.titel})}</div>
    <div class="ab-rang">${rankBadgeHtml(pid, 'sm')}<span>${esc(pr.insignie.name)} · ${_spZahl(pr.punkte)} Prestige</span></div>
    <div class="ab-zeit num">${esc(datumFmt((zeit && zeit.von) || mts(d.erste), 'tmj'))}<i></i>${esc(datumFmt((zeit && zeit.bis) || d.ende, 'tmj'))}</div>
    ${zahlen || ''}
  </div>`;
}
// Die offene Tür: durch sie kommt zurück, wer die Karriere fortsetzt. Ende
// und Rückkehr standen vor demselben Strahlenkranz und waren im Feed nur am
// Satz zu unterscheiden.
function _abTuer(){
  return `<svg class="ab-tuer" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
      <linearGradient id="abTuerL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acid)" stop-opacity=".05"/><stop offset="1" stop-color="var(--acid)" stop-opacity=".34"/></linearGradient>
      <linearGradient id="abTuerB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--acid)" stop-opacity=".3"/><stop offset="1" stop-color="var(--acid)" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 146H360" stroke="var(--line2)" stroke-width="1.4"/><path class="ab-tuer-b" d="M118 146H242L306 180H54Z" fill="url(#abTuerB)"/>
    <path d="M118 146V12H242V146Z" fill="url(#abTuerL)" stroke="var(--line2)" stroke-width="2"/>
    <path d="M118 12L82 26V164L118 146Z" fill="var(--surface2)" stroke="var(--line2)" stroke-width="1.6" stroke-linejoin="round"/><circle cx="91" cy="96" r="2.6" fill="var(--silber)"/></svg>`;
}

// ── Der Weg der Laufbahn [§C40] ─────────────────────────────────────
// Eine Säule je Saison, so hoch wie ihre Partien, ein Titel in Gold; eine
// Saison ohne Partien ist ein gestricheltes Feld. Am Ende steht, was der Tag
// brachte: die Sanduhr beim Karriereende, die Tür bei der Rückkehr. Karte
// und Blatt zeigen dieselbe Zeichnung, gezählt bis zu dem Tag, von dem sie
// handeln. Mehr als zwei Jahre wären auf einem Telefon Striche: gezeigt
// werden dann die letzten vierundzwanzig Saisons.
function laufbahnWegHtml(pid, d){
  const zurueck = d.type === 'karriererueckkehr', bis = zurueck ? d.bis : Date.parse(d.retiredAt);
  const ms = isFinite(bis) ? matchesOfPlayer(pid, matches).filter(m => mts(m) < bis) : [];
  if(!ms.length) return '';
  const je = {}, ab = new Date(mts(ms[0])), ende = seasonOf(new Date(bis)).id, alle = [];
  ms.forEach(m => { const s = seasonOf(new Date(mts(m))).id; je[s] = (je[s] || 0) + 1; });
  for(let i = 0; i < 600; i++){
    const sid = seasonOf(new Date(ab.getFullYear(), ab.getMonth() + i, 1, 12)).id;
    if(sid > ende) break;
    alle.push(sid);
  }
  // Ohne Partien im letzten Monat steht dort nur das Zeichen, kein leeres Feld.
  if(alle.length > 1 && !je[ende]) alle.pop();
  const l = alle.slice(-24), n = l.length + 1, sw = Math.min(46, 332 / n), b = Math.min(28, sw * .64), x0 = 180 - n * sw / 2;
  const mx = Math.max(...l.map(s => je[s] || 0), 1), titel = new Set(abschiedDaten(pid).saisons.filter(s => s.meister).map(s => s.sid));
  const kurz = sid => { const [mon, jahr] = seasonLabel(sid).split(' '); return esc(mon.slice(0, 3) + ' ' + String(jahr || '').slice(-2)); };
  const felder = l.map((sid, i) => {
    const x = x0 + i * sw + (sw - b) / 2, z = je[sid] || 0, h = 8 + 46 * z / mx;
    if(!z) return `<rect class="lw-leer" x="${_sz1(x)}" y="68" width="${_sz1(b)}" height="20" rx="3"/>`;
    return _szSaeule(x, 88 - h, b, h, titel.has(sid) ? 'G' : 'M', true, i)
      + (n <= 12 || z === mx ? _szT(x + b / 2, 82 - h, 12.5, _spZahl(z), 'var(--ink2)', 'middle', 'sz-e') : '');
  }).join('');
  const links = Math.min(x0 + 2, 124), rechts = Math.max(x0 + n * sw - 2, 236), cx = x0 + (n - .5) * sw;
  const svg = `<path d="M${_sz1(x0)} 88H${_sz1(x0 + n * sw)}" stroke="var(--line2)" stroke-width="1.6" stroke-linecap="round"/>${zurueck ? _szSchein(cx, 70, 38, 'A') : ''}${felder}`
    + (l[0] !== ende ? _szE(links, 107, kurz(l[0])) : '') + (l.length > 1 ? _szE(rechts, 107, kurz(ende), 'end') : _szE(180, 107, kurz(ende), 'middle'));
  return _szMitTitel(_szene('laufbahn', 114, svg, [], `<span class="sz-z lw-z${zurueck ? ' auf' : ''}" style="${_szOrt(cx, 73, 114, Math.min(26, sw * .8))}">${svgI(zurueck ? 'doorReturn' : 'hourglass')}</span>`),
    ['Laufbahn', 'Partien je Saison' + (l.some(s => !je[s]) ? ', gestrichelt: Pause' : '')]);
}

// Die Zahlen der Laufbahn in einer Reihe.
// Im Blatt einer Story sind es drei: das Blatt ist schmaler, und eine
// vierte Zelle stand allein in einer zweiten Reihe.
function _abZahlen(d, drei){
  // Mit Titel sechs, sonst vier: beides geht in volle Reihen auf.
  const titel = d.titel && !drei;
  return rcpZahlenHtml([
    {v:_spZahl(d.spiele), l:'Partien'}, {v:_spZahl(d.siege), l:'Siege'},
    {v:Math.round(d.quote * 100) + ' %', l:'Siegquote'}, drei ? null : {v:_stElo(d.elo), l:'Karriere-Elo'},
    titel ? {v:d.titel, l:'Titel', ton:'gold'} : null, titel ? {v:d.saisons.length, l:d.saisons.length === 1 ? 'Saison' : 'Saisons'} : null]);
}

// Saison für Saison: ein Feld je Monat, der Platz groß, die Elo darunter.
// Der Titel trägt Gold [§C25], die Plätze zwei und drei ihr Metall.
function _abSaisonenHtml(d){
  if(!d.saisons.length) return '';
  const MET = ['', 'gold', 'silber', 'bronze'], n = d.saisons.length;
  // Drei oder vier Spalten, je nachdem, wo weniger frei bleibt: von fünf
  // Saisons stand eine allein in der zweiten Reihe. Das Jahr steht dabei,
  // sobald es zwei sind — zwei Felder hießen sonst beide „Okt".
  const spalten = n <= 4 ? n : (4 - n % 4) % 4 <= (3 - n % 3) % 3 ? 4 : 3;
  const jahre = new Set(d.saisons.map(s => s.sid.slice(0, 4))).size > 1;
  return `<div class="ab-sz" style="--sz:${spalten}">${d.saisons.map((s, k) => `<div class="ab-sz-f ${MET[s.platz] || ''}" style="--k:${k}">
    <span class="ab-sz-m">${esc(seasonLabel(s.sid).split(' ')[0].slice(0, 3))}${jahre ? ' ' + s.sid.slice(2, 4) : ''}</span>
    <b class="num">${s.platz ? s.platz + '.' : '–'}</b>
    <span class="ab-sz-e num">${_stElo(s.elo)}</span>
    <span class="ab-sz-n num">${s.n} Partien</span></div>`).join('')}</div>`;
}

// Die besonderen Momente: die Kacheln der Rückblicke [§C31].
function _abMomenteHtml(d){
  const k = [];
  const datum = m => datumFmt(mts(m), 'tmj');
  if(d.serie.best >= 2) k.push(rcpKachelHtml({ic:'flame', label:'Längste Siegesserie', ton:'metall',
    name:d.serie.best + ' Siege in Folge', wert:d.serie.peakDate ? 'bis ' + datumFmt(d.serie.peakDate, 'tmj') : ''}));
  k.push(rcpKachelHtml({ic:'peak', label:'Höchster Elo-Stand', ton:'metall', name:d.peak + ' Elo', wert:'in einer Saison'}));
  if(d.upset && d.upset.chance < .5) k.push(rcpKachelHtml({ic:'underdog', label:'Größte Überraschung', ton:'metall',
    name:Math.round(d.upset.chance * 100) + ' % Siegchance', wert:standFuer(d.upset.m) + ' am ' + datum(d.upset.m),
    attr:`data-mid="${esc(d.upset.m.id)}"`}));
  if(d.klar) k.push(rcpKachelHtml({ic:'explosion', label:'Deutlichster Sieg', ton:'metall',
    name:standFuer(d.klar.m), wert:'am ' + datum(d.klar.m), attr:`data-mid="${esc(d.klar.m.id)}"`}));
  if(d.titel) k.push(rcpKachelHtml({ic:'crown', label:'Meistertitel', ton:'gold',
    name:d.titel === 1 ? 'Ein Titel' : d.titel + ' Titel', wert:'Player of the Season'}));
  if(d.potw) k.push(rcpKachelHtml({ic:'weekKing', label:'Player of the Week', ton:'metall',
    name:d.potw === 1 ? 'Eine Woche' : d.potw + ' Wochen', wert:'Wochenwertung gewonnen'}));
  if(d.potd) k.push(rcpKachelHtml({ic:'dayKing', label:'Player of the Day', ton:'metall',
    name:d.potd === 1 ? 'Ein Spieltag' : d.potd + ' Spieltage', wert:'Tageswertung gewonnen'}));
  return k.length ? `<div class="rcp-awards ab-momente${k.length % 2 ? ' ungerade' : ''}">${k.join('')}</div>` : '';
}

// Ein Duo als Zeile: beide Gesichter, die Namen, die Bilanz als Balken. `was`
// steht klein über dem Namen: Lieblingsgegner und Angstgegner hatten eine
// eigene Überschrift über je einer Zeile.
function _abDuoHtml(pid, x, art, was){
  const g = art === 'team' ? x.teamG : x.oppG, w = art === 'team' ? x.teamW : x.oppW;
  const q = g ? Math.round(w / g * 100) : 0;
  const attr = art === 'team' ? `data-team="${esc(paarKey(pid, x.oid))}"` : `data-h2h="${esc(pid + '|' + x.oid)}"`;
  return `<div class="ab-duo klick" ${attr}>
    ${art === 'team' ? rcpPaarHtml([pid, x.oid], 36) : rcpAvHtml(x.oid, 36)}
    <span class="ab-duo-t">${was ? `<small>${esc(was)}</small>` : ''}<b>${esc(art === 'team' ? pname(pid) + ' & ' + pname(x.oid) : pname(x.oid))}</b>
      <span class="ab-duo-b"><i style="width:${q}%"></i></span></span>
    <span class="ab-duo-z num"><b>${q} %</b><small>${w}–${g - w}</small></span></div>`;
}

// Der Inhalt unter der Bühne. Die Story zeigt den Anfang davon, das Blatt
// alles; beide aus derselben Funktion.
function abschiedMitteHtml(pid, kurz, karte){
  const d = abschiedDaten(pid);
  if(!d) return '';
  // Kurz für das Blatt einer Story: der Weg bis zu ihrem Tag und die Zahlen
  // der Karte; der ganze Abschied steht einen Knopf weiter.
  if(kurz) return rcpKarte('', laufbahnWegHtml(pid, karte || {}), {klasse:'ab-weg'})
    + rcpKarte(karte && karte.type === 'karriererueckkehr' ? 'Vor der Pause' : 'Zum Abschied', _abZahlen(karte && karte.spiele != null
      ? Object.assign({}, d, {spiele:karte.spiele, siege:karte.siege, quote:karte.quote}) : d, true));
  const partner = d.partner.length ? `<div class="ab-duos">${d.partner.map(x => _abDuoHtml(pid, x, 'team')).join('')}</div>` : '';
  const gegner = [d.liebling ? _abDuoHtml(pid, d.liebling, 'gegner', 'Lieblingsgegner') : '',
    d.angst && (!d.liebling || d.angst.oid !== d.liebling.oid) ? _abDuoHtml(pid, d.angst, 'gegner', 'Angstgegner') : ''].join('');
  let staerken = '';
  try { staerken = fingerKarteHtml(pid); } catch(e){ staerken = ''; }
  const rekorde = d.rekorde.length ? `<div class="rcp-liste">${d.rekorde.map(r => {
    const h = (r.holders || []).find(x => x.pid === pid) || r;
    // Der erste Teil des Belegs ist der Wert, nach dem sortiert wird [§C35];
    // der ganze Beleg lief über die Zeile hinaus und endete mit „…".
    return rcpZeileHtml({ic:r.ic, ton:r.tone, name:r.name, sub:String(h.ev || '').split(' · ')[0], rechts:r.shared ? 'geteilt' : '', attr:`data-chron="${esc(r.id)}"`});
  }).join('')}</div>` : '';
  const chroniken = d.chroniken.length ? `<div class="rcp-liste">${d.chroniken.map(c =>
    rcpZeileHtml({ic:c.ic, ton:c.tone, name:c.name, sub:String(c.ev || '').split(' · ')[0], rechts:seasonLabel(c.sid), attr:`data-stafel="${esc(c.sid)}"`})).join('')}</div>` : '';
  const legende = d.legendaer.length ? `<div class="ab-lg">${d.legendaer.map(b =>
    `<span class="ab-lg-c">${svgI(b.ic || 'trophyStar')}${esc(b.name)}${(b.count || 1) > 1 ? `<b class="num">${b.count}×</b>` : ''}</span>`).join('')}</div>` : '';
  // Eine Klasse ohne Auszeichnung fehlt: „0 Legendär" las sich als Mangel. Und
  // bei nur einer Klasse stand dieselbe Zahl zweimal da.
  const klassen = [d.klasse.legendary ? {v:d.klasse.legendary, l:'Legendär', ton:'gold'} : null,
    d.klasse.rare ? {v:d.klasse.rare, l:'Selten'} : null, d.klasse.common ? {v:d.klasse.common, l:'Gewöhnlich'} : null].filter(Boolean);
  const auszeichnungen = d.auszeichnungen ? rcpZahlenHtml(klassen.length === 1 ? klassen
    : [{v:d.auszeichnungen, l:'Verliehen'}, ...klassen]) + legende : '';
  // Die Laufbahn in Kapiteln wie Saison und Woche [§C31].
  const kapitel = [
    {id:'saisons', ic:'calendar', weg:'Saisons', titel:'Die Laufbahn',
      html:rcpKarte('Saison für Saison', _abSaisonenHtml(d)) + rcpKarte('Karrierepausen', karrierePausenHtml(pid))},
    {id:'momente', ic:'star', weg:'Momente', titel:'Besondere Momente', html:_abMomenteHtml(d)},
    {id:'mitspieler', ic:'handshake', weg:'Mitspieler', titel:'Mit und gegen',
      html:rcpKarte('Die besten Partner', partner) + rcpKarte('Gegenüber', gegner && `<div class="ab-duos">${gegner}</div>`)},
    {id:'staerken', ic:'target', weg:'Stärken', titel:'Die Stärken', html:rcpKarte('', staerken)},
    {id:'erfolge', ic:'trophy', weg:'Erfolge', titel:'Was bleibt',
      html:rcpKarte('Rekorde beim Abschied', rekorde)
        + rcpKarte('Monatschroniken', chroniken) + rcpKarte('Auszeichnungen', auszeichnungen)}];
  return rcpWegHtml(kapitel) + kapitel.map(rcpKapitel).join('');
}

// Was die Rückkehr oder das Karriereende in der Liga verschiebt, im Blatt der
// Nachricht: je Rekord, wer ihn jetzt hält und wer bisher, darunter je
// Spieler Zeichen, Rangstufe und Prestige vorher und nachher.
function karriereWirkungHtml(w, pid){
  if(!w) return '';
  const pm = pmap(), nm = l => _namenListe(l.map(q => (pm[q] && pm[q].name) || '?'));
  const lage = x => _insLageName({stufe:_wirkStufe(x), grad:x.pos % INSIGNIUM_GRADE});
  const wer = r => {
    const dazu = r.nach.filter(q => !r.vor.includes(q)), weg = r.vor.filter(q => !r.nach.includes(q));
    if(!r.vor.length) return nm(r.nach) + ', bisher nicht vergeben';
    if(!r.nach.length) return 'nicht mehr vergeben, bisher ' + nm(r.vor);
    if(!dazu.length) return nm(r.nach) + ', nicht mehr geteilt mit ' + nm(weg);
    return weg.length ? nm(r.nach) + ' statt ' + nm(weg) : nm(dazu) + ' neben ' + nm(r.vor);
  };
  const rek = (w.rekorde || []).map(r => rcpZeileHtml({ic:r.ic, ton:r.tone, name:r.name, sub:wer(r)})).join('');
  const leute = (w.leute || []).filter(l => pm[l.pid]).map(l => {
    const d = l.nach.punkte - l.vor.punkte, t = [];
    if(l.vor.pos !== l.nach.pos) t.push(lage(l.vor) + ' → ' + lage(l.nach));
    if(l.vor.rang !== l.nach.rang) t.push((l.vor.rang || 'ohne Rang') + ' → ' + (l.nach.rang || 'ohne Rang'));
    return rcpZeileHtml({bild:rcpAvHtml(l.pid, 30), name:pm[l.pid].name, sub:t.join(' · ') || lage(l.nach) + ' bleibt',
      rechts:d ? _spZahl(l.nach.punkte) + ' (' + (d > 0 ? '+' : '−') + _spZahl(Math.abs(d)) + ')' : _spZahl(l.nach.punkte)});
  }).join('');
  return rcpKarte('Rekorde wechseln', rek && `<div class="rcp-liste ab-wirkung">${rek}</div>`)
    + rcpKarte('Zeichen, Rang und Prestige', leute && `<div class="rcp-liste ab-wirkung">${leute}</div>`);
}

// Die Pausen einer Laufbahn als Zeilen: von wann bis wann, wie lange und
// welche Saisons ganz darin lagen. Dieselben Zeilen im Abschied und im Blatt
// aus dem Profil [§C27].
function karrierePausenHtml(pid){
  const l = karrierePausen(pid);
  return l.length ? `<div class="rcp-liste ab-pausen">${l.map(z => {
    const n = z.saisons.length, a = seasonLabel(z.saisons[0]), b = seasonLabel(z.saisons[n - 1]);
    return rcpZeileHtml({ic:'doorReturn', name:datumFmt(z.von, 'tmj') + ' – ' + datumFmt(z.bis, 'tmj'),
      sub:n === 1 ? a + ' ohne Partie' : a + ' bis ' + b + ' ohne Partie',
      rechts:Math.round((z.bis - z.von) / 864e5) + ' Tage'});
  }).join('')}</div>` : '';
}
function zeigeKarrierePausen(pid){
  const p = pmap()[pid], html = karrierePausenHtml(pid);
  if(!p || !html) return;
  _sheetSetReopen(() => zeigeKarrierePausen(pid));
  openSheet(blattKopfHtml({ic:'doorReturn', titel:'Karrierepausen', unter:p.name}) + html
    + blattFussHtml([{label:'Schließen', zu:true, attr:'id="kpFertig"'}]));
  const zu = document.getElementById('kpFertig');
  if(zu) zu.onclick = () => closeSheet();
}

// Das Blatt. `auto` beim ersten Öffnen der App nach einem Karriereende:
// dann schützt es sich kurz gegen ein versehentliches Wegwischen, wie der
// Saison-Rückblick [§C31].
function zeigeAbschied(pid, opts){
  opts = opts || {};
  if(!abschiedDaten(pid)) return;
  _sheetSetReopen(() => zeigeAbschied(pid));
  const p = pmap()[pid];
  openSheet(
    rcpKopfHtml({ic:'hourglass', marke:'Karriereende', titel:p.name, metall:true})
    + abschiedBuehneHtml(pid, null, _abZahlen(abschiedDaten(pid)))
    + abschiedMitteHtml(pid)
    + blattFussHtml([{label:'Zum Profil', ic:'user', attr:`data-detail="${esc(pid)}"`},
        {label:'Schließen', zu:true, attr:'id="abFertig"'}]),
    {protectMs: opts.auto ? 2500 : 0});
  const merken = () => _recapMarkSeen(_abschiedSchluessel(pid), 'abschied:' + pid);
  const wurzel = document.getElementById('sheet');
  rcpWegBinden(wurzel);
  const fertig = document.getElementById('abFertig');
  if(fertig) fertig.onclick = () => { merken(); closeSheet(); };
  const binden = (sel, fn) => wurzel.querySelectorAll(sel).forEach(el => {
    el.onclick = () => { merken(); fn(el); };
  });
  binden('[data-detail]', el => sheetNav(() => showPlayer(el.dataset.detail)));
  binden('.ab-duo[data-team]', el => { const [a, b] = el.dataset.team.split('|'); sheetNav(() => showTeam(a, b)); });
  binden('.ab-duo[data-h2h]', el => { const [a, b] = el.dataset.h2h.split('|'); sheetNav(() => showH2H(a, b)); });
  binden('[data-mid]', el => sheetNav(() => showMatchDetail(el.dataset.mid)));
  binden('[data-chron]', el => sheetNav(() => showChronicle(el.dataset.chron)));
  binden('[data-stafel]', el => sheetNav(() => showSeasonTable(el.dataset.stafel)));
}

// Gemerkt je Karriereende, nicht je Spieler: wer aufhört, zurückkommt und
// wieder aufhört, bekommt einen zweiten Abschied.
function _abschiedSchluessel(pid){
  return 'abschied_' + pid + '_' + ruhestandMs(pid);
}

// Einmal je Gerät, bis vierzehn Tage nach dem Karriereende — so lange bildet
// der Generator seine Karte [§C33]. Der jüngste Abschied zuerst; was offen
// ist, wird nicht überdeckt [§C31].
function autoZeigeAbschied(){
  if(_instHaelt(autoZeigeAbschied)) return;
  try {
    if(_etwasOffen()) return;
    const jetzt = Date.now();
    const p = ruhestandSpieler().find(x => jetzt - ruhestandMs(x) < NEWS_FENSTER_TAGE * 864e5
      && !_recapSeen(_abschiedSchluessel(x.id), 'abschied:' + x.id));
    if(!p) return;
    _autoRecapSeen.add('abschied:' + p.id);
    zeigeAbschied(p.id, {auto:true});
  } catch(e){ console.error('Abschied auto:', e); }
}
