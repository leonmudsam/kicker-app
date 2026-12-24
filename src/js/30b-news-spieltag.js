// ─── §11.6c — Die Karten „Am Spieltag" [§C33] ────────────────────────
// 55 der 73 Karten im Vierzehn-Tage-Fenster sind Partie-Karten, und jede
// begann mit demselben Ergebnisband — vier Wappen, der Stand, zwei Namen.
// Der Fuß wechselte schon nach dem Anlass, aber er war eine Zeile unter
// einem Kopf, der immer gleich aussah. Jetzt folgt auch der KOPF dem Anlass,
// und jeder Anlass zeigt eine Zahl, die es auf der Karte vorher nicht gab:
//
//   gewöhnliche Partie   das Spielfeld: wer wo stand, Elo je Spieler
//   Ein-Tor-Krimi        die Anzeigetafel und die Bilanz in engen Partien
//   klarer Sieg          wie oft die Liga so deutlich gespielt hat
//   Außenseitersieg      die Wippe: das Elo-Gewicht beider Teams
//   Spitzenwechsel,      die Monatstabelle vor und nach der Partie
//   Rangsprung
//   Serie                der Lauf gegen den eigenen Bestwert und die Liga
//   Serienbruch          der gerissene Lauf und wer ihn beendet hat
//   Teamserie            der Lauf des Duos und seine Bilanz als Ring
//   Wende                die Elo-Kurve der letzten zwölf Partien
//   Rivalität            jede Begegnung der beiden als Balken
//   seltene Auszeichnung die Medaille und wer sie in der Liga trägt
//   Premiere             der erste gemeinsame Sieg eines Duos und der Versuch
//   Rollentausch         ein Sieg auf der ungewohnten Seite und ihr Anteil
//   Spieler des Tages    die Tagesbahn und die Elo über den Tag
//   dieselben Vier       eine Karte für die ganze Runde
//
// JEDES BAUTEIL HAT ZWEI HÄLFTEN: `…Daten` rechnet aus den Partien, `…Bild`
// zeichnet nur, was es bekommt. Die Liga wächst — aus 466 Partien werden
// 4 660 und 46 600, aus „Leo" wird „Maximilian-Alexander" —, und eine
// Zeichnung, die mit den Zahlen von heute passt, läuft mit denen von morgen
// über. Weil das Bild nur Daten nimmt, zeichnet `tests/blatt` jedes Bauteil
// auch mit Grenzwerten und misst, dass nichts übereinanderliegt und nichts
// abgeschnitten wird.
//
// NICHTS WIRD GEKÜRZT ODER GESCHRUMPFT. Ein „…" versteckte, wer gemeint ist,
// und ein Name, der kleiner wird, damit er in eine Spalte passt, sah neben
// seinen Nachbarn falsch aus. Ein Name steht deshalb in der Grafik nur, wo
// sie Platz für ihn hat — auf dem Spielfeld unter seinem Wappen, in der
// Tabelle an seiner Linie —, und ob er passt, entscheidet eine feste Regel
// (`_spPasst`: kein Wort länger, als die Spalte Zeichen fasst), keine
// Messung. Passt er nicht, oder ist die Grafik eng wie die Wippe, steht er
// in einer TEXTSTELLE darunter (`.sp-lg`), ein Name je Zeile, die wie ein
// Satz umbricht.
//
// JEDE RECHNUNG LÄUFT EINMAL JE DATENSTAND (`_spBasis`, eine WeakMap an
// `matches` wie `matchesOfPlayer` [§3 Caching]): die Partien in
// Spielreihenfolge, die Ergebnisverteilung als Präfixsumme, der Serienstand
// vor jeder Partie und die Runden. Jede Karte liest daraus, statt die ganze
// Liga noch einmal abzulaufen — bei 46 600 Partien und sechzig Karten wären
// das sonst 2,8 Millionen Schritte bei jedem Öffnen des Feeds.

// Eine Zahl mit Tausenderpunkt: aus 21:27 wird mit den Jahren 2.100:2.700.
// Einmal gebaut, wie `datumFmt`.
// Punkte erst ab fünf Stellen, wie `tausender`: die Karte der Rückkehr schrieb
// „1.405 Prestige“, das Profil daneben „1405“.
// Steht die Zahl in einer Reihe, sagt `groesste`, wie die Reihe schreibt:
// „9000“ neben „10.000“ las sich wie zwei verschiedene Angaben.
const _SP_ZAHL = {min2:new Intl.NumberFormat('de-DE', {useGrouping:'min2'}), immer:new Intl.NumberFormat('de-DE')};
function _spZahl(n, groesste = 0){ return _SP_ZAHL[groesste >= 1e4 ? 'immer' : 'min2'].format(Math.abs(Math.round(Number(n) || 0))); }
function _spVz(v){
  if(v == null) return '';
  return (v > 0 ? '+' : v < 0 ? '−' : '±') + _spZahl(v);
}
function _spName(id){ const p = pmap()[id]; return (p && p.name) || '?'; }
// Ein Name im Satz einer Textstelle, fett wie im Kartentext [§C33].
function _spNb(id){ return `<b>${esc(_spName(id))}</b>`; }
// Passt ein Name in eine Spalte, die n Zeichen fasst? Umbrechen darf er an
// Leerzeichen und Bindestrich, also zählt das längste Wort. Gerechnet für
// das schmalste Telefon (320 px), damit es auf jedem passt.
function _spPasst(ids, n, ganz){
  return ids.every(id => {
    const t = String(_spName(id));
    return ganz ? t.length <= n : t.split(/[\s-]+/).every(w => w.length <= n);
  });
}
function _spChip(id){ const p = pmap()[id]; return p ? avHtml(p, '', {}) : ''; }
function _spChips(ids){ return `<span class="sp-chips">${ids.map(_spChip).join('')}</span>`; }
// ── Das Muster jeder Zeichnung ───────────────────────────────────────
// Der Verlauf unter einer Kurve: oben ihre Farbe, unten nichts. Eine
// gleichmäßige Fläche las sich als Kasten unter der Linie.
function _spVerlaufGrad(id, um){
  return `<defs><linearGradient id="${id}" class="sp-vg" x1="0" y1="${um ? 1 : 0}" x2="0" y2="${um ? 0 : 1}"><stop offset="0"/><stop offset="1"/></linearGradient></defs>`;
}
function _spSeite(m, id){ return (m.a1 === id || m.a2 === id) ? 'A' : 'B'; }
function _spGew(m, id){ return _spSeite(m, id) === m.winner; }
function _spTeam(m, s){ return s === 'A' ? [m.a1, m.a2] : [m.b1, m.b2]; }
function _spSieger(m){ return _spTeam(m, m.winner); }
function _spVerlierer(m){ return _spTeam(m, m.winner === 'A' ? 'B' : 'A'); }
function _spStand(d){
  return `<em class="${d.aw ? 'w' : ''}">${d.sa}</em><i>:</i><em class="${d.aw ? '' : 'w'}">${d.sb}</em>`;
}

// ── Ein Durchlauf je Datenstand ──────────────────────────────────────
// Eine Runde: ein Block von Partien ohne eine Pause über dreißig Minuten
// (`RUNDE_PAUSE_MS`), in dem nur dieselben vier gespielt haben, und das
// mindestens dreimal [§C33]. Spielt im Block ein Fünfter, ist es keine
// Runde; zwei Partien sind ein Rückspiel und keine Runde. Gemessen an den
// 466 Partien der Liga liegen die Abstände innerhalb einer Runde bei 11
// Minuten im Median und unter 17 Minuten in neun von zehn Fällen; so
// ergeben sich 29 Runden aus 115 Partien.
const RUNDE_PAUSE_MS = 30 * 60 * 1000;
// Drei Partien und nicht zwei: zwei sind ein Rückspiel. Die Zahl steht an
// einer Stelle, weil sie an zwei gefragt wird — beim Bilden der Runden und
// beim Bauen der Story —, und eine Grenze, die zweimal blank dasteht, ändert
// man einmal und hat dann zwei.
const RUNDE_MIN = 3;
const _spBasisMemo = new WeakMap();
function _spBasis(){
  let b = _spBasisMemo.get(matches);
  if(b) return b;
  const chrono = (matches || []).slice().sort((a, b) => mts(a) - mts(b));
  const idx = new Map(chrono.map((m, i) => [m.id, i]));
  // kum[d][i]: Partien mit d Toren Abstand unter den ersten i der Liga.
  const kum = Array.from({length:11}, () => new Int32Array(chrono.length + 1));
  const lauf = {}, best = {}, vor = new Map();
  let liga = 0, ligaWer = null;
  const bloecke = [];
  let r = null;
  chrono.forEach((m, i) => {
    const d = Math.min(10, Math.abs(m.score_a - m.score_b));
    for(let k = 0; k < 11; k++) kum[k][i + 1] = kum[k][i] + (k === d ? 1 : 0);
    const ids = [m.a1, m.a2, m.b1, m.b2];
    vor.set(m.id, {best:Object.fromEntries(ids.map(id => [id, best[id] || 0])), liga, ligaWer});
    ids.forEach(id => {
      lauf[id] = _spGew(m, id) ? (lauf[id] || 0) + 1 : 0;
      if(lauf[id] > (best[id] || 0)) best[id] = lauf[id];
      if(lauf[id] > liga){ liga = lauf[id]; ligaWer = id; }
    });
    // Ein Block endet mit der ersten Pause über dreißig Minuten.
    const set = ids.slice().sort().join(',');
    const t = mts(m);
    if(r && t - r.t <= RUNDE_PAUSE_MS){
      r.ids.push(m.id); r.t = t; if(r.set !== set) r.set = null;
    } else {
      r = {set, t, ids:[m.id]};
      bloecke.push(r);
    }
  });
  const runden = bloecke.filter(x => x.set && x.ids.length >= RUNDE_MIN);
  b = {chrono, idx, kum, vor, runden, byId:new Map(chrono.map(m => [m.id, m]))};
  _spBasisMemo.set(matches, b);
  return b;
}
function _spMatch(id){ return _spBasis().byId.get(id); }
// Die eigenen Partien bis einschließlich `bis`.
function _spEigene(pid, bis){
  const l = matchesOfPlayer(pid, matches), i = l.indexOf(bis);
  return i < 0 ? l : l.slice(0, i + 1);
}
// Die Siegchance der Sieger aus der Elo-Bahn, wie im Blatt der Partie.
function _spChance(m){
  const h = getHistoryByMatchId().get(m.id);
  const e = h && h.expA != null ? h.expA : m.exp_a;
  return e == null ? null : (m.winner === 'A' ? e : 1 - e);
}

// ── Der Anlass, in fester Rangfolge: das erste, was zutrifft ─────────
// Was die Schlagzeile als Anlass nennt (Rivalitätsmarke, Auszeichnung),
// steht vor dem, was nur aus den Partien abgeleitet ist (Wende,
// Rangsprung): „Auszeichnung in einer Partie für …" stand sonst über dem
// Bild einer Wende, von der die Karte gar nicht erzählt. Eine seltene oder
// legendäre Auszeichnung steht vor allem außer der Tabellenspitze: die
// Schlagzeile nennt sie zuerst.
//
// DIE MEDAILLE GEHÖRT DEM SELTENEN. Sie stand auch für jede gewöhnliche
// Auszeichnung und jede runde Marke, und gemessen trug damit jede dritte
// Partie-Karte eines Spieltags dieselbe Medaille — auf einem 10:9 der
// „Zittersieg", obwohl die Anzeigetafel genau das zeigt. Eine gewöhnliche
// Auszeichnung steht als Zeile im Sammelband; und was eine Auszeichnung nur
// als Ergebnis erzählt (`SP_ERGEBNIS_BADGE`, dieselbe Liste wie
// `BADGE_DECKT`), zeigt das Bild des Ergebnisses.
//
// DER RANGSPRUNG BRAUCHT EINE TABELLE. Am Monatsanfang springt jeder Sieger
// zwei Plätze, weil die Tabelle aus drei Leuten besteht — gemessen trug am
// ersten Spieltag eines Monats jede zweite Karte die Tabelle. Er zählt erst,
// wenn die Rangliste belastbar ist (`_storyRangFrei`), wie der Spitzenwechsel.
const SP_ERGEBNIS_BADGE = new Set(['perfect_win', 'upset_king', 'krimi', 'nerves_of_steel', 'nail_biter']);
function _spAnlass(s){
  const d = s.dataRef || {};
  const m = d.matchId ? _spMatch(d.matchId) : null;
  if(!m) return {key:''};
  const fakten = _newsSpielFakten(s);
  const f = t => fakten.find(x => x.type === t);
  const c = _spChance(m);
  let x;
  if((x = f('lead_change')) && x.newLeader) return {key:'spitze', m, x};
  if((x = fakten.find(y => y.type === 'badge_unlocked' && (y.rarity === 'rare' || y.rarity === 'legendary')
      && (!SP_ERGEBNIS_BADGE.has(y.badgeId) || (y.rang > 1 && _badgeTakt('rare', y.rang))))) && x.badgeId)
    return {key:'medaille', m, x:{pid:x.playerId, badgeId:x.badgeId, rang:x.rang}};
  if((x = f('streak_killer')) && x.victimPid) return {key:'riss', m, x};
  if((x = f('win_streak')) && x.streak) return {key:'serie', m, x};
  if((x = f('team_streak')) && x.streak && x.a && x.b) return {key:'teamserie', m, x};
  if(c != null && c < CHANCE_UPSET) return {key:'aussenseiter', m, c};
  if((x = f('rivalry_milestone')) && x.a && x.b) return {key:'duell', m, x};
  return _spAnlassDaten(m, c);
}
// Der Teil des Anlasses, der allein aus den Partien kommt. Der Generator
// fragt ihn, um zu wissen, ob eine Partie gewöhnlich ist und eine Form
// bekommt [§C33] — die übrigen Anlässe kommen aus den Meldungen derselben
// Partie und machen sie ohnehin zu einem Bündel mit eigener Schlagzeile.
function _spAnlassDaten(m, c){
  if(c === undefined) c = _spChance(m);
  const diff = Math.abs(m.score_a - m.score_b);
  let x;
  if((x = _spPremiereDaten(m))) return {key:'premiere', m, x};
  const wende = _spSieger(m).map(pid => ({pid, n:_newsPleitenVor(pid, m)}))
    .filter(w => w.n >= 3).sort((a, b) => b.n - a.n)[0];
  if(wende) return {key:'wende', m, x:wende};
  let frei = false;
  try { frei = _storyRangFrei(seasonOf(m.created_at).id, mts(m)).frei; } catch(e){}
  const sprung = frei ? _spSieger(m).map(pid => ({pid, r:_newsRankChange(pid, m.id)}))
    .filter(w => w.r && w.r.pre - w.r.post >= 2) : [];
  if(sprung.length) return {key:'rang', m, x:sprung};
  if((x = _spRolleDaten(m))) return {key:'rolle', m, x};
  if(diff === 1) return {key:'krimi', m, c};
  if(diff >= 6) return {key:'deutlich', m};
  return {key:'feld', m, c};
}
const SP_ANLASS = {
  spitze:      {name:'Spitzenwechsel',  kurz:'Spitze',      ic:'spitzenwechsel'},
  riss:        {name:'Serienbruch',     kurz:'Bruch',       ic:'flameBreak'},
  serie:       {name:'Serie',           kurz:'Serie',       ic:'flame'},
  teamserie:   {name:'Teamserie',       kurz:'Duo-Serie',   ic:'unstoppable'},
  aussenseiter:{name:'Außenseitersieg', kurz:'Außenseiter', ic:'underdog'},
  wende:       {name:'Wende',           kurz:'Wende',       ic:'comeback'},
  duell:       {name:'Rivalität',       kurz:'Rivalität',   ic:'crossedSwords'},
  medaille:    {name:'Auszeichnung',    kurz:'Marke',       ic:'abzeichen'},
  rang:        {name:'Rangsprung',      kurz:'Sprung',      ic:'stepsUp'},
  premiere:    {name:'Premiere',        kurz:'Premiere',    ic:'premiere'},
  rolle:       {name:'Rollentausch',    kurz:'Rolle',       ic:'posSwap'},
  krimi:       {name:'Ein-Tor-Krimi',   kurz:'Krimi',       ic:'pinch'},
  deutlich:    {name:'Klarer Sieg',     kurz:'Klar',        ic:'thumbsUp'},
  feld:        {name:'Ergebnis',        kurz:'',            ic:'spielfeld'}
};

// ── Die Ergebniszeile: das Band in einer Zeile ───────────────────────
// Wo die Grafik darunter die Aussage trägt, braucht der Kopf nur den Stand
// und die vier Gesichter als Chips. Die Namen stehen unter ihren Gesichtern,
// je Seite eine halbe Karte breit, und brechen wie ein Satz um.
function _spZeileDaten(m){
  return {A:_spTeam(m, 'A'), B:_spTeam(m, 'B'), sa:m.score_a, sb:m.score_b, aw:m.winner === 'A'};
}

// ── Das Spielfeld: die gewöhnliche Partie ────────────────────────────
// Die Karte zeigte nie, wer wo stand — die Rolle ist aber die halbe
// Geschichte einer Kicker-Partie. Die vier stehen auf ihren Stangen in der
// Reihenfolge des Tisches: Abwehr A, Sturm B, Sturm A, Abwehr B. Unter
// jedem die Elo der Partie; die Elo-Waage entfällt damit.
function _spFeldDaten(a){
  const m = a.m;
  const rolle = id => m[(m.a1 === id ? 'a1' : m.a2 === id ? 'a2' : m.b1 === id ? 'b1' : 'b2') + '_pos'];
  const def = s => _spTeam(m, s).find(id => rolle(id) === 'def') || _spTeam(m, s)[0];
  const atk = s => _spTeam(m, s).find(id => id !== def(s));
  const slot = (id, r) => ({id, r, w:_spGew(m, id), d:_newsEloDelta(id, m.id)});
  return {slots:[slot(def('A'), 'Abwehr'), slot(atk('B'), 'Sturm'), slot(atk('A'), 'Sturm'), slot(def('B'), 'Abwehr')],
    sa:m.score_a, sb:m.score_b, aw:m.winner === 'A', c:a.c};
}

// ── Die Anzeigetafel: der Ein-Tor-Krimi ──────────────────────────────
// Wer gewinnt die engen Partien? Je Sieger die letzten acht mit einem Tor
// Unterschied bis zu dieser, und die Bilanz aller.
function _spNervenDaten(a){
  const m = a.m;
  return {zeilen:_spSieger(m).map(pid => {
    const eng = _spEigene(pid, m).filter(x => Math.abs(x.score_a - x.score_b) === 1);
    const w = eng.filter(x => _spGew(x, pid)).length;
    return {id:pid, w, l:eng.length - w, zellen:eng.slice(-8).map(x => _spGew(x, pid) ? (x === m ? 'W' : 'w') : 'l')};
  })};
}

// ── Die Verteilung: der klare Sieg ───────────────────────────────────
// „Zuletzt so deutlich am …" sagte, wann; nicht, wie selten. Zehn Säulen,
// eine je Ergebnis von 10:9 bis 10:0, gezählt über die Liga bis zu dieser
// Partie — diese hell, die deutlicheren leiser dahinter. Gelesen aus der
// Präfixsumme: eine Karte kostet elf Zugriffe, nicht einen Lauf.
function _spVerteilungDaten(a){
  const m = a.m, b = _spBasis(), i = b.idx.get(m.id) + 1, diff = Math.min(10, Math.abs(m.score_a - m.score_b));
  const n = b.kum.map(k => k[i]);
  let so = 0;
  for(let k = diff; k <= 10; k++) so += n[k];
  let zuletzt = null;
  for(let j = i - 2; j >= 0; j--){
    const x = b.chrono[j];
    if(Math.abs(x.score_a - x.score_b) >= diff){ zuletzt = mts(x); break; }
  }
  return {n, diff, gesamt:i, so, zuletzt};
}

// ── Die Wippe: der Außenseitersieg ───────────────────────────────────
// Das Gewicht ist die Elo vor dem Anstoß. Der Favorit sitzt unten, wie es
// die Rechnung erwartet hat — gewonnen hat die leichte Seite. Die Schilder
// stehen unter der Bahn in zwei Spalten und nicht an den Enden des Balkens:
// dort liefen lange Namen über die Kante und in die Zahl.
function _spWippeDaten(a){
  const m = a.m, h = getHistoryByMatchId().get(m.id) || {};
  const elo = ids => Math.round(ids.reduce((s, id) => s + ((h.eloBefore || {})[id] || 0), 0) / ids.length);
  return {fav:_spVerlierer(m), dog:_spSieger(m), eloFav:elo(_spVerlierer(m)), eloDog:elo(_spSieger(m)),
    pct:Math.max(1, Math.round(a.c * 100)), sa:m.score_a, sb:m.score_b, aw:m.winner === 'A'};
}

// ── Die Tabelle vorher und nachher: Spitzenwechsel und Rangsprung ────
// Eine Linie je Spieler von seinem Platz vor der Partie zu dem danach. Wer
// durch diese Partie steigt, ist grün, wer dadurch fällt, rot — die Richtung
// [§C25]; die übrigen bleiben Metall. Die neue Spitze trägt Gold. Höchstens
// neun Zeilen: in einer Liga mit vierzig Spielern ginge sonst die Bewegung
// zwischen Platz 31 und 33 in einer Wand aus Linien unter.
function _spTabelleDaten(a, spitze){
  const m = a.m, snap = getRankSnapshots()[m.id];
  if(!snap || !snap.preRank || !snap.postRank) return null;
  const fokus = new Set(spitze ? [a.x.newLeader, a.x.prevLeader].filter(Boolean) : a.x.map(w => w.pid));
  const dabei = new Set([m.a1, m.a2, m.b1, m.b2]);
  const fr = [...fokus].flatMap(id => [snap.preRank[id], snap.postRank[id]]).filter(Boolean);
  if(!fr.length) return null;
  const unten = Math.max(...fr), von = Math.max(1, Math.min(Math.min(...fr), unten - 8)), bis = von + 8;
  const zeilen = Object.keys(snap.postRank)
    .filter(id => snap.preRank[id] >= von && snap.preRank[id] <= bis && snap.postRank[id] >= von && snap.postRank[id] <= bis)
    .map(id => {
      const p = snap.preRank[id], q = snap.postRank[id];
      return {id, p, q, k:(fokus.has(id) || dabei.has(id)) && p !== q ? (q < p ? 'g' : 'r') : 'm'};
    });
  return {zeilen, von, bis, spitze};
}

// ── Der Lauf gegen den eigenen Bestwert und die Liga: die Serie ──────
// „3 Siege nacheinander · Marke 5" sagte, wie weit es zur nächsten runden
// Zahl ist. Ob drei für diesen Spieler viel sind, sagte es nicht. Bis
// sechzehn steht eine Zelle je Sieg, darüber ein Balken auf derselben Skala.
// Die Marken stehen als Striche auf der Bahn und ihre Namen in einer Zeile
// darunter: an der Bahn selbst lagen zwei nahe Marken übereinander.
function _spSerieDaten(a){
  const v = _spBasis().vor.get(a.m.id), pid = a.x.pid;
  return {pid, laenge:a.x.streak, eig:v.best[pid] || 0, liga:v.liga, ligaWer:v.ligaWer};
}

// ── Der gerissene Lauf: der Serienbruch ──────────────────────────────
// Die Serie war die Leistung des anderen, also steht sie groß da: die Zahl,
// rot durchgestrichen [§C25], daneben wer sie getragen hat und ob sie sein
// Bestwert war, und darunter derselbe Lauf wie bei einer laufenden Serie
// [§C27] — ein Feld je Sieg, am Ende das rote Feld der Partie, die ihn
// beendet hat. Es war eine Kette aus Gliedern mit einem gezackten Strich am
// Ende: eine eigene Bildsprache für dieselbe Serie, die eine Karte weiter
// als Lauf steht, und der Strich las sich als Kratzer. Bis zwanzig Felder
// einzeln, darüber ein Balken.
function _spRissDaten(a){
  const v = _spBasis().vor.get(a.m.id) || {best:{}};
  return {opfer:a.x.victimPid, laenge:a.x.streak, brecher:_spSieger(a.m), eig:v.best[a.x.victimPid] || 0};
}

// ── Die Premiere: zwei, die zum ersten Mal zusammen gewinnen ─────────
// Ein Duo, das zum ersten Mal zusammen spielt und gewinnt, oder eins, das
// nach mehreren Versuchen den ersten gemeinsamen Sieg holt. Die Zahl ist der
// Versuch: wie viele gemeinsame Partien es dafür gebraucht hat, als Lauf aus
// roten Feldern und dem grünen am Ende — derselbe Lauf wie bei Serie und
// Serienbruch [§C27]. Gezählt wird erst ab dem dritten Versuch: ein Sieg im
// zweiten ist keine Geschichte.
function _spPremiereDaten(m){
  const [A, B] = _spSieger(m);
  if(!A || !B) return null;
  const zusammen = _spEigene(A, m).filter(x => x !== m && [x.a1, x.a2, x.b1, x.b2].includes(B)
    && _spSeite(x, A) === _spSeite(x, B));
  if(zusammen.some(x => _spGew(x, A))) return null;
  if(zusammen.length && zusammen.length < 2) return null;
  return {A, B, versuch:zusammen.length + 1};
}

// ── Der Rollentausch: ein Sieg auf der ungewohnten Seite ──────────────
// Wer fast immer hinten steht und vorn gewinnt, hat etwas anderes gezeigt
// als sonst. Die Zahl ist der Anteil der Rolle an der eigenen Laufbahn bis
// zu dieser Partie, gezeichnet wie der Strahl im Positions-Profil [§C27]:
// Sturm von links, Abwehr von rechts, und die heutige Seite trägt die Marke.
// Erst ab zwanzig Partien und unter einem Viertel — vorher ist keine Seite
// gewohnt.
function _spRolleDaten(m){
  let best = null;
  _spSieger(m).forEach(pid => {
    const r = m[(m.a1 === pid ? 'a1' : m.a2 === pid ? 'a2' : m.b1 === pid ? 'b1' : 'b2') + '_pos'];
    const vor = _spEigene(pid, m).filter(x => x !== m);
    if(vor.length < 20) return;
    const rolle = x => x[(x.a1 === pid ? 'a1' : x.a2 === pid ? 'a2' : x.b1 === pid ? 'b1' : 'b2') + '_pos'];
    const dort = vor.filter(x => rolle(x) === r);
    const anteil = dort.length / vor.length;
    if(anteil >= 0.25 || (best && best.anteil <= anteil)) return;
    best = {pid, r, anteil, dort:dort.length, alle:vor.length, w:dort.filter(x => _spGew(x, pid)).length};
  });
  return best;
}

// ── Das Duo: der Lauf zu zweit und die gemeinsame Bilanz als Ring ─────
// Im Ring steht die Siegquote — drei Zeichen, egal wie viele Partien es
// werden; die Bilanz selbst steht in der Textstelle darunter.
function _spDuoDaten(a){
  const m = a.m, A = a.x.a, B = a.x.b;
  const zusammen = _spEigene(A, m).filter(x => [x.a1, x.a2, x.b1, x.b2].includes(B) && _spSeite(x, A) === _spSeite(x, B));
  const w = zusammen.filter(x => _spGew(x, A)).length;
  return {A, B, laenge:a.x.streak, w, l:zusammen.length - w};
}

// ── Die Elo-Kurve: die Wende ─────────────────────────────────────────
// Die letzten zwölf Partien des Siegers als Linie, aufsummiert aus der Elo
// jeder Partie; die Pleiten davor als rote Punkte, dieser Sieg grün.
function _spKurveDaten(a){
  const m = a.m, pid = a.x.pid;
  let s = 0;
  const werte = _spEigene(pid, m).slice(-12).map(x => ({v:(s += (_newsEloDelta(pid, x.id) || 0)), w:_spGew(x, pid), jetzt:x === m}));
  return {pid, werte, n:a.x.n, d:_newsEloDelta(pid, m.id)};
}

// ── Jede Begegnung: die Rivalität ────────────────────────────────────
// Gezeigt werden die letzten dreißig; die Bilanz darüber zählt alle, bis zu
// dieser Partie — die Marke steht an ihrer Partie [§C33].
function _spDuellDaten(a){
  const m = a.m, A = a.x.a, B = a.x.b;
  const alle = _spEigene(A, m).filter(x => [x.a1, x.a2, x.b1, x.b2].includes(B) && _spSeite(x, A) !== _spSeite(x, B));
  return {A, B, gesamt:alle.length, aw:alle.filter(x => _spGew(x, A)).length,
    spiele:alle.slice(-30).map(x => ({a:_spGew(x, A), diff:Math.abs(x.score_a - x.score_b), jetzt:x === m}))};
}

// ── Die Medaille: die Auszeichnung und wer sie in der Liga trägt ─────
// „Selten" ist ein Wort; wie selten, zeigt die Liga: jeder Spieler ein
// Punkt. Violett ist die Familie der Auszeichnungen, Gold nur die
// legendäre [§C25].
// Steht jemand zum Zeitpunkt der Partie noch in der Liga? Die Ranglisten
// eines Fußes (Träger, Partner, Woche) nennen nach dem Abschied niemanden,
// den keine Story mehr nennt [§C40]; was er davor tat, bleibt.
function _spNoch(id, m){
  const p = _spielerVon(id);
  if(!p || !sichtbar(p)) return false;
  const ab = ruhestandAbschlussMs(p);
  return !ab || mts(m) <= ab;
}
function _spMedailleDaten(a){
  const b = (typeof BADGES !== 'undefined' ? BADGES : []).find(x => x.id === a.x.badgeId);
  if(!b) return null;
  // Wer eine Auszeichnung trägt, ist Geschichte [§C40]: ein späteres
  // Karriereende nimmt der Karte ihre Träger nicht.
  const ids = players.filter(p => _spNoch(p.id, a.m)).map(p => p.id);
  // Kein heutiger Badge-Zensus fuer eine vergangene Partie: der kanonische
  // Event-Cache weiss, WANN jemand Traeger wurde und das wievielte Mal es
  // war. Ein Index am vorhandenen Datenstand ersetzt Vollrechnungen je
  // Spieler und Medaille. Cache-Versionen koennen den Event-Cache ersetzen,
  // ohne matches zu ersetzen, darum gehoert seine Referenz in den Guard.
  const B = _spBasis(), quelle = getBadgeEarnedCache();
  if(!B.medaillen || B.medaillen.quelle !== quelle){
    const erste = new Map(), vergaben = new Map();
    B.chrono.forEach((m, i) => {
      const gesehen = new Set();
      (quelle[m.id] || []).forEach(ev => {
        const badge = ev.badge && ev.badge.id, pid = ev.playerId;
        if(!badge || !pid) return;
        const k = pid + '|' + badge;
        if(gesehen.has(k)) return;
        gesehen.add(k);
        let traeger = erste.get(badge);
        if(!traeger){ traeger = new Map(); erste.set(badge, traeger); }
        if(!traeger.has(pid)) traeger.set(pid, i);
        let folge = vergaben.get(k);
        if(!folge){ folge = []; vergaben.set(k, folge); }
        folge.push(i);
      });
    });
    B.medaillen = {quelle, erste, vergaben};
  }
  const i = B.idx.get(a.m && a.m.id), erst = B.medaillen.erste.get(b.id);
  const traeger = ids.filter(id => erst && erst.has(id) && erst.get(id) <= i);
  // Numerische Matchpositionen statt eines langen UUID-Schluessels je
  // Vergabe halten den Index klein. Der Rang braucht nur eine binaere Suche
  // im bereits vorhandenen Eventverlauf, keine neue Badge-Rechnung.
  const rangVon = pid => {
    if(i == null) return 0;
    const folge = B.medaillen.vergaben.get(pid + '|' + b.id) || [];
    let lo = 0, hi = folge.length;
    while(lo < hi){ const mid = (lo + hi) >>> 1; if(folge[mid] <= i) lo = mid + 1; else hi = mid; }
    return lo && folge[lo - 1] === i ? lo : 0;
  };
  const rang = Number.isInteger(a.x.rang) && a.x.rang > 0 ? a.x.rang : rangVon(a.x.pid);
  const erreicht = rang >= 150 ? [Math.floor(rang / 25) * 25 - 25, Math.floor(rang / 25) * 25]
    : NEWS_BADGE_MARKEN.filter(k => k <= rang).slice(-2);
  // Jeder, der sie in dieser Partie holte, mit dem wievielten Mal: holten
  // Julian und Maxi „Absoluter Sieger" zusammen, nannte der Fuß nur Julian,
  // obwohl die Zeile darüber beide nannte.
  const sicht = new Set(ids);
  const alle = [a.x.pid].concat((quelle[a.m && a.m.id] || []).filter(ev => ev.badge && ev.badge.id === b.id).map(ev => ev.playerId))
    .filter((pid, k, l) => pid && sicht.has(pid) && l.indexOf(pid) === k)
    .map(pid => { const r = pid === a.x.pid ? rang : rangVon(pid); return {pid, rang:r, naechste:_badgeNaechsteMarke(r)}; });
  return {id:b.id, name:b.name, ic:b.ic, klasse:rarityOf(b.id), wer:a.x.pid, rang, ids, traeger, alle,
    wiederholung:rang > 1, marken:erreicht.concat(_badgeNaechsteMarke(rang))};
}

// ── Der Spieler des Tages: die Tagesbahn und die Elo über den Tag ────
// Die Karte nannte Siegquote, Bilanz und Platz als drei Zahlen — dass der
// Tag mit zwei Pleiten anfing und mit fünf Siegen endete, stand nirgends.
// Die Bahn ist dasselbe Bild wie im Blatt (_ndTagesbahn) [§C27]; die Linie
// darüber zeigt, wie die Elo des Tages zustande kam. Ab vierundzwanzig
// Partien werden die Felder schmaler, nicht weniger.
function _spTagDaten(s, fest){
  const d = s.dataRef || {}, pid = d.playerId;
  if(!pid) return null;
  const tag = tagKey(s.when);
  const ms = matchesOfPlayer(pid, matches).filter(x => tagKey(mts(x)) === tag);
  let e = 0;
  return {pid, nr:fest ? 0 : _spTagNr(tag), partien:ms.map(x => { const w = _spGew(x, pid), dl = _newsEloDelta(pid, x.id) || 0;
    return {w, d:dl, e:(e += dl), st:standFuer(x, w), mit:_spMitspieler(x, pid)}; }), elo:e};
}

// ── Die gewöhnliche Partie hat dreizehn Gesichter [§C33] ─────────────
// Gut die Hälfte aller Partie-Karten hatte keinen Anlass, und jede davon
// trug dasselbe Spielfeld: gemessen 31 von 59 Partie-Karten im Fenster, und
// der Feed sah dadurch an jedem Spieltag gleich aus. Jede gewöhnliche Partie
// hat aber etwas, das nur sie hat — eine runde Zahl, einen Gegner, gegen
// den es immer klappt, eine Revanche, einen Tag, an dem nichts danebengeht.
// Dreizehn Formen fragen danach, jede mit einer Regel (`wann`), einem
// Gewicht (`rang`: je seltener und erzählender, desto höher), einer
// Schlagzeile samt Satz (`text`) und einem Bild. Das Spielfeld bleibt eine
// davon.
//
// IN JEDER FORM STEHT DER STAND (`_spSt`), und zwar dort, wo er zur
// Zeichnung gehört — im Feld des Mosaiks, unter der Nadel, als Ende des
// Kalenders. Wer den Feed überfliegt, will wissen, welche Partie es war;
// beim Tagesring stand er zuerst nur im Satz.
//
// ALLES RECHNET BIS ZU DIESER PARTIE, und die Wahl auch (`_spForm`): sie
// sieht nur die Partien davor. Eine Karte behält damit ihre Form, ihre
// Schlagzeile und ihren Satz, wenn später gespielt wird — was einmal
// dasteht, bleibt stehen [§C33]. Deshalb entscheidet sie der Generator und
// nicht die Anzeige: Kopf, Schlagzeile und Satz kommen aus derselben Wahl.

// ── Die Teamzeile unter dem Kopf: Team A links, Team B rechts ──────────
// Wie lange etwas her ist, in der Einheit, die man sagen würde: `e` nach
// „vor" und „nach", `nom` vor „her". Nach den Wochen kamen keine Einheiten
// mehr, und mit einer Liga, die Jahre alt ist, stand eine Revanche „nach
// 130 Wochen" da. Ab zwei Monaten zählen Monate, ab zwei Jahren Jahre.
function _spSeit(ms){
  const ein = (n, e1, eN, nom1, nomN) => ({n, e:n === 1 ? e1 : eN, nom:n === 1 ? nom1 : nomN});
  const min = Math.max(1, Math.round(ms / 60000));
  if(min < 60) return ein(min, 'Minute', 'Minuten', 'Minute', 'Minuten');
  const h = Math.round(min / 60);
  if(h < 24) return ein(h, 'Stunde', 'Stunden', 'Stunde', 'Stunden');
  const t = Math.round(h / 24);
  if(t < 14) return ein(t, 'Tag', 'Tagen', 'Tag', 'Tage');
  if(t < 61) return ein(Math.round(t / 7), 'Woche', 'Wochen', 'Woche', 'Wochen');
  const mo = Math.round(t / 30.44);
  if(mo < 24) return ein(mo, 'Monat', 'Monaten', 'Monat', 'Monate');
  return ein(Math.round(t / 365.25), 'Jahr', 'Jahren', 'Jahr', 'Jahre');
}

// Die Partien je Kalendertag und je Partie Siegchance, Abstand und Gewinn
// der Sieger: einmal je Datenstand, wie `_spBasis`.
const _spFormBasisMemo = new WeakMap();
function _spFormBasis(){
  let b = _spFormBasisMemo.get(matches);
  if(b) return b;
  const chrono = _spBasis().chrono, tage = new Map();
  chrono.forEach(m => { const k = tagKey(m.created_at); if(!tage.has(k)) tage.set(k, []); tage.get(k).push(m); });
  const punkte = chrono.map(m => ({c:_spChance(m), d:Math.abs(m.score_a - m.score_b),
    g:_spSieger(m).reduce((s, id) => s + (_newsEloDelta(id, m.id) || 0), 0)}));
  b = {tage, punkte, fakten:new Map(), kand:new Map(), wahl:new Map()};
  _spFormBasisMemo.set(matches, b);
  return b;
}

// Die Fakten einer Partie, alle bis einschließlich dieser.
function _spFakten(m){
  const FB = _spFormBasis();
  let F = FB.fakten.get(m.id);
  if(F) return F;
  const B = _spBasis(), i = B.idx.get(m.id);
  const W = _spSieger(m), L = _spVerlierer(m), alle = W.concat(L);
  const h = getHistoryByMatchId().get(m.id) || {};
  F = {m, i, W, L, c:_spChance(m), diff:Math.abs(m.score_a - m.score_b),
    hoch:Math.max(m.score_a, m.score_b), tief:Math.min(m.score_a, m.score_b), delta:{}, elo:{}, zahl:{}};
  alle.forEach(id => {
    F.delta[id] = _newsEloDelta(id, m.id) || 0;
    F.elo[id] = Math.round((h.eloBefore || {})[id] != null ? h.eloBefore[id] : cfg.start_elo);
    const eig = _spEigene(id, m);
    F.zahl[id] = {p:eig.length, s:eig.filter(x => _spGew(x, id)).length};
  });
  F.gewinn = W.reduce((s, id) => s + F.delta[id], 0);
  const mit = (x, id) => x.a1 === id || x.a2 === id || x.b1 === id || x.b2 === id;
  const duo = _spEigene(W[0], m).filter(x => mit(x, W[1]) && _spSeite(x, W[0]) === _spSeite(x, W[1]));
  F.duo = {p:duo.length, s:duo.filter(x => _spGew(x, W[0])).length, folge:duo.map(x => _spGew(x, W[0]))};
  // Spieler gegen Spieler: wie oft sich ein Sieger und ein Verlierer als
  // Gegner trafen und wie viele Niederlagen gegen ihn direkt davor lagen.
  F.gegner = [];
  W.forEach(w => L.forEach(l => {
    const folge = _spEigene(w, m).filter(x => mit(x, l) && _spSeite(x, w) !== _spSeite(x, l)).map(x => _spGew(x, w));
    let fluch = 0;
    for(let k = folge.length - 2; k >= 0 && !folge[k]; k--) fluch++;
    F.gegner.push({w, l, n:folge.length, s:folge.filter(Boolean).length, folge, fluch});
  }));
  const tag = FB.tage.get(tagKey(m.created_at)) || [m];
  F.tag = tag.slice(0, tag.indexOf(m) + 1);
  // Die Revanche: dieselben zwei Duos haben sich vorher getroffen, und
  // damals gewann die andere Seite.
  const wSet = W.slice().sort().join(), lSet = L.slice().sort().join();
  const team = (x, s) => _spTeam(x, s).slice().sort().join();
  const vorher = _spEigene(W[0], m).slice(0, -1).reverse().find(x => {
    const a = team(x, 'A'), b = team(x, 'B');
    return (a === wSet && b === lSet) || (a === lSet && b === wSet);
  });
  if(vorher && _spSieger(vorher).slice().sort().join() === lSet) F.revanche = {vorher, ms:mts(m) - mts(vorher)};
  F.treffen = _spEigene(W[0], m).filter(x => { const a = team(x, 'A'), b = team(x, 'B');
    return (a === wSet && b === lSet) || (a === lSet && b === wSet); });
  F.pause = W.map(id => { const eig = _spEigene(id, m), v = eig[eig.length - 2];
    return {id, tage:v ? Math.floor((mts(m) - mts(v)) / 86400000) : null, vorher:v}; });
  let frei = false;
  try { frei = _storyRangFrei(seasonOf(m.created_at).id, mts(m)).frei; } catch(e){}
  F.rang = {};
  alle.forEach(id => { F.rang[id] = frei ? _newsRankChange(id, m.id) : null; });
  F.vert = B.kum.map(k => k[i + 1]);
  FB.fakten.set(m.id, F);
  return F;
}

const SP_RUND = new Set([5, 10, 15, 20, 25, 30, 40, 50, 60, 75, 100, 150, 200]);
// Stufen innerhalb eines Tages (Siege, Partien): ein Bild, das ab einer
// Schwelle bei JEDER weiteren Partie zutraf, stand an einem langen Tag auf
// Karte um Karte. Es zählt die Stufe, nicht jeder Schritt dazwischen.
const SP_TAG_STUFEN = new Set([4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50]);
const _spMarke = n => n >= 50 && n % 50 === 0;
const _spNl = ids => _namenListe(ids.map(_spName));

// Strengere V2-Befunde fuer Grafiken, die sonst fast jede normale Partie
// erklaeren koennten. Die historischen 13 Formen behalten ihre Regeln;
// neue Score-Snapshots verwenden diese belastbareren Anlaesse.
function _spMosaikBefund(F){
  if(F.hoch !== 10 || F.diff < 2 || F.diff > 5) return null;
  const gesamt = F.vert.slice(1).reduce((s, n) => s + n, 0);
  if(gesamt < 30) return null;
  const n = F.vert[F.diff] || 0, max = Math.max(...F.vert.slice(1, 10));
  const selten = n <= Math.max(2, Math.floor(gesamt * 0.04));
  // Der Modalwert bleibt oft ueber viele Partien derselbe. Er ist nur bei
  // jeder fuenften Bestaetigung neu erzaehlenswert; eine allgemeine runde
  // Ergebnismarke erst in Zehnerschritten.
  const haeufig = n === max && n / gesamt >= 0.18 && n >= 5 && n % 5 === 0;
  const marke = n >= 10 && n % 10 === 0;
  return selten || haeufig || marke
    ? {grund:selten ? 'selten' : (haeufig ? 'haeufig' : 'marke')} : null;
}

// ── Die vier eines Kopfs nach dem Katalog ───────────────────────────
// Die Sieger links, je Paar die Abwehr zuerst: so steht jeder in jedem Kopf
// an derselben Stelle. Dazu das Elo, das die Partie jedem brachte — die zwei
// Sieger bekommen selten dasselbe, und ein Schnitt „Elo je Sieger" stimmte
// für keinen von beiden.
function _spKopfDaten(F){
  const m = F.m, rolle = id => m[(m.a1 === id ? 'a1' : m.a2 === id ? 'a2' : m.b1 === id ? 'b1' : 'b2') + '_pos'];
  const ord = l => l.slice().sort((a, b) => (rolle(a) === 'def' ? 0 : 1) - (rolle(b) === 'def' ? 0 : 1));
  const delta = {};
  F.W.concat(F.L).forEach(id => { delta[id] = Math.round(F.delta[id] || 0); });
  return {W:ord(F.W), L:ord(F.L), hoch:F.hoch, tief:F.tief, aw:F.m.winner === 'A',
    pct:F.c != null ? Math.round(F.c * 100) : null, delta};
}
// Die wievielte Partie dieser Art im Monat diese ist, sie eingeschlossen.
function _spImMonat(F, art){
  const B = _spBasis(), mon = tagKey(mts(F.m)).slice(0, 7);
  let n = 0;
  for(let j = F.i; j >= 0; j--){
    const x = B.chrono[j];
    if(tagKey(mts(x)).slice(0, 7) !== mon) break;
    if(art(x)) n++;
  }
  return n;
}
// ── Was eine gewöhnliche Partie sagt, das ihr Kopf nicht zeigt ─────────
// Kopf und Teamzeile zeigen schon, wer gegen wen wie hoch gewann, mit
// welcher Elo und Chance. „Maxi und Johannes gewinnen mit 2 Toren
// Abstand" über zehn und acht Pucks, darunter „Leon und Stefan treffen
// 8-mal" und im Fuß noch einmal 10:8 — dieselbe Zahl viermal. Die
// Schlagzeile nennt deshalb etwas aus der Geschichte dieser Leute: das
// Duell dieser zwei Duos, die gemeinsamen Siege, den Tag eines Siegers.
// Welche, entscheidet der Tag (`_spKontextTag`), damit nicht jede Karte
// dieselbe Sorte Satz trägt.
// Die zweite Zeile steht oft unter einem anderen Titel („retten ein 10:9
// ins Ziel", „stürzen die Favoriten"): sie muss für sich stehen. Vorher
// stand dort „4 Siege aus 6 Partien an diesem Tag", ohne zu sagen, wessen,
// „gingen 1 an" und „zum 1. Mal zusammen".
const _spTreffenAn = (s, W) => `${s === 1 ? 'ging eines' : `gingen ${_spZahl(s)}`} an ${W}`;
// Was diese Leute verbindet, jede Aussage mit eigenem Schlüssel. `zweit`
// steht erst da, wenn die anderen an diesem Tag schon dran waren. Stand,
// Abstand, Elo und Siegchance stehen im Kopf und deshalb nicht hier.
function _spKontextListe(F){
  const W = _spNl(F.W), L = _spNl(F.L), n = F.treffen.length, l = [];
  const s = F.treffen.filter(x => _spGew(x, F.W[0])).length;
  const pz = (a, b) => b >= 5 ? `, ${_spZahl(Math.round(a / b * 100))} %` : '';
  const mal = x => x === 1 ? 'ersten' : _spZahl(x) + '.';
  // „Von 4 Treffen dieser beiden Duos gingen 4 an …" sagte umständlich, dass
  // sie nie verloren haben.
  if(n >= 3) l.push(s === n ? {k:'bilanz', t:`${W} bleiben gegen ${L} ungeschlagen`, d:`Alle ${_spZahl(n)} Treffen dieser beiden Duos gingen an ${W}.`} : {k:'bilanz',
    t:s * 2 > n ? (s - 1) * 2 <= n - 1 ? `${W} gehen gegen ${L} in Führung` : `${W} bleiben gegen ${L} vorn`
      : s * 2 === n ? `${W} gleichen gegen ${L} aus` : `${W} verkürzen gegen ${L}`,
    d:`Von ${_spZahl(n)} Treffen dieser beiden Duos ${_spTreffenAn(s, W)}.`});
  if(F.duo.p >= 2) l.push({k:'duo', t:`${W} gewinnen zum ${mal(F.duo.s)} Mal zusammen`,
    d:`Zusammen ${_spZahl(F.duo.s)} von ${_spZahl(F.duo.p)} Partien gewonnen${pz(F.duo.s, F.duo.p)}.`});
  else l.push({k:'erste', t:`${W} gewinnen die erste gemeinsame Partie`,
    d:n > 1 ? `Von ${_spZahl(n)} Treffen dieser beiden Duos ${_spTreffenAn(s, W)}.` : `Es ist das erste Treffen dieser beiden Duos.`});
  const mit = (l, id) => l.filter(x => [x.a1, x.a2, x.b1, x.b2].includes(id));
  const tag = F.W.map(id => { const q = mit(F.tag, id); return {id, k:q.length, w:q.filter(x => _spGew(x, id)).length}; })
    .filter(x => x.k >= 3).sort((a, b) => b.w - a.w)[0];
  if(tag) l.push({k:'tag', t:`${_spName(tag.id)} holt den ${mal(tag.w)} Sieg des Tages`,
    d:`${_spName(tag.id)} kommt an diesem Tag auf ${_spZahl(tag.w)} ${tag.w === 1 ? 'Sieg' : 'Siege'} aus ${_spZahl(tag.k)} Partien.`});
  const g = F.gegner.filter(x => x.n >= 5).sort((a, b) => b.n - a.n || b.s - a.s)[0];
  if(g) l.push({k:'gegner', t:`${_spName(g.w)} schlägt ${_spName(g.l)} zum ${mal(g.s)} Mal`,
    d:`${_spName(g.w)} hat ${_spZahl(g.s)} von ${_spZahl(g.n)} Partien gegen ${_spName(g.l)} gewonnen${pz(g.s, g.n)}.`});
  const sid = seasonOf(F.m.created_at).id, monat = seasonLabel(sid).split(' ')[0];
  const mo = F.W.map(id => { const q = _spEigene(id, F.m).filter(x => seasonOf(x.created_at).id === sid);
    return {id, p:q.length, s:q.filter(x => _spGew(x, id)).length}; }).filter(x => x.p >= 5).sort((a, b) => b.s - a.s || a.p - b.p)[0];
  if(mo) l.push({k:'monat', t:`${_spName(mo.id)} holt den ${mal(mo.s)} Sieg im ${monat}`,
    d:`Im ${monat} hat ${_spName(mo.id)} ${_spZahl(mo.s)} von ${_spZahl(mo.p)} Partien gewonnen${pz(mo.s, mo.p)}.`});
  // Wer im Monatssatz nicht vorkommt, bekommt den der Laufbahn.
  const lb = F.W.find(id => !mo || id !== mo.id), z = lb && F.zahl[lb];
  if(z && z.p >= 20) l.push({k:'laufbahn', zweit:true, t:`${_spName(lb)} steht bei ${_spZahl(z.s)} Siegen`,
    d:`In der Laufbahn hat ${_spName(lb)} ${_spZahl(z.s)} von ${_spZahl(z.p)} Partien gewonnen${pz(z.s, z.p)}.`});
  return l;
}
// ── Die Worte einer Partie wechseln sich ab [§C33] ──────────────────
// Die Schlagzeile je Ausgang stand fest, und den Satz darunter zog ein
// Zufallswert je Partie, der nicht wusste, was der Tag schon hatte: am 21.12.
// setzten drei von fünf Duos „ein klares Zeichen", am 23.12. holte in der
// Hälfte der Karten jemand „den n. Sieg des Tages". Beides nimmt jetzt, was
// an diesem Tag am seltensten dran war. Gezählt wird nur bis zu dieser
// Partie, der Wortlaut einer Karte hängt also nie an einer späteren.
// Die Wahl eines ganzen Tages in einem Durchgang, je Datenstand einmal.
function _spKontextTag(m){
  const FB = _spFormBasis(), tag = FB.tage.get(tagKey(m.created_at)) || [m], oft = {};
  FB.kontext = FB.kontext || new Map();
  tag.forEach(x => {
    const l = _spKontextListe(_spFakten(x)), wert = q => (oft[q.k] || 0) * 10 + (q.zweit ? 5 : 0);
    const min = Math.min(...l.map(wert)), gut = l.filter(q => wert(q) === min);
    const w = gut[_spVisualHash(x.id + '|kontext') % gut.length];
    oft[w.k] = (oft[w.k] || 0) + 1;
    FB.kontext.set(x.id, w);
  });
}
function _spKontext(F){
  const FB = _spFormBasis();
  if(!FB.kontext || !FB.kontext.has(F.m.id)) _spKontextTag(F.m);
  return FB.kontext.get(F.m.id);
}
// Die Schlagzeilen je Ausgang. Jede sagt, was geschah; die Reihe beginnt an
// jedem Tag an einer anderen Stelle, und keine kommt am selben Tag wieder,
// bevor alle dran waren.
const SP_ART = {zu_null:{rang:10, ic:'hundred'}, upset:{rang:8, ic:'giantSlayer'}, krimi:{rang:6, ic:'thriller'},
  kanter:{rang:4, ic:'thumbsUp'}, eng:{rang:2, ic:'thriller'}, normal:{rang:0, ic:'ball'}};
const SP_WORTE = {
  zu_null:[W => `${W} gewinnen ohne Gegentor`, W => `${W} spielen zu null`],
  upset:[W => `${W} stürzen die Favoriten`, W => `${W} gewinnen als Außenseiter`, W => `${W} schlagen die Favoriten`],
  krimi:[(W, F) => `${W} retten ein ${F.hoch}:${F.tief} ins Ziel`, W => `${W} gewinnen mit einem Tor Vorsprung`, W => `Das letzte Tor gehört ${W}`],
  kanter:[W => `${W} setzen ein klares Zeichen`, W => `Kantersieg für ${W}`, (W, F) => `${W} lassen nur ${F.tief === 1 ? 'ein Tor' : F.tief + ' Tore'} zu`]
};
function _spArt(F){
  if(F.hoch === 10 && F.tief === 0) return 'zu_null';
  if(F.c != null && F.c >= CHANCE_SENSATION && F.c < CHANCE_UPSET) return 'upset';
  if(F.diff === 1 && F.tief >= 8) return 'krimi';
  if(F.diff >= 7) return 'kanter';
  return F.diff === 2 && F.tief >= 8 ? 'eng' : 'normal';
}
function _spSchlagzeile(F, art){
  const l = SP_WORTE[art];
  if(!l) return '';
  const vor = F.tag.slice(0, -1).filter(x => _spArt(_spFakten(x)) === art).length;
  return l[(_spVisualHash(tagKey(F.m.created_at) + '|' + art) + vor) % l.length](_spNl(F.W), F);
}
const _spKrimi = x => Math.abs(x.score_a - x.score_b) === 1;
const _spZuNull = x => Math.min(x.score_a, x.score_b) === 0;

// ── Die Formen: Regel, Daten, Bild und Text ──────────────────────────
// `wann` gibt die Daten der Regel oder null, `daten` macht daraus, was das
// Bild braucht — nur Zahlen und IDs, damit `tests/blatt` jedes Bild auch
// mit Grenzwerten zeichnen kann [§11.6c].
const SP_FORM = {
  // Das Mosaik: wie gewöhnlich dieses Ergebnis ist. Zehn Felder von 10:0
  // bis 10:9, jedes so hell, wie oft die Liga bis hier so endete.
  mosaik:{rang:12, ic:'chartBar',
    wann:F => F.diff >= 2 && F.diff <= 3 && F.hoch === 10 ? {} : null,
    gewicht:x => x.grund === 'selten' ? 28 : (x.grund === 'haeufig' ? 22 : 18),
    daten:(F, x) => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, diff:F.diff,
      n:F.vert.slice(), mal:F.vert[F.diff], grund:x.grund,
      gesamt:F.vert.slice(1).reduce((s, n) => s + n, 0)}),
    text:(F, x) => {
      const eig = _spEigene(F.W[0], F.m).filter(x => _spGew(x, F.W[0]) && Math.abs(x.score_a - x.score_b) === F.diff).length;
      if(!x.grund) return {t:`${_spNl(F.W)} gewinnen das ${F.vert[F.diff]}. ${F.hoch}:${F.tief} der Liga`,
        d:`Für ${_spName(F.W[0])} ist es der ${eig}. Sieg mit diesem Ergebnis.`};
      const art = x.grund === 'selten' ? 'seltenen' : 'häufigsten';
      return {t:x.grund === 'marke'
          ? `${_spNl(F.W)} gewinnen das ${F.vert[F.diff]}. ${F.hoch}:${F.tief} der Liga`
          : `${_spNl(F.W)} landen beim ${art} Ergebnis der Liga`,
        d:`Für ${_spName(F.W[0])} ist es der ${eig}. Sieg mit diesem Ergebnis.`};
    }},
  // Pflicht erfüllt: der Favorit gewinnt, und die Nadel zeigt, wie sicher
  // es vorher aussah.
  tacho:{rang:20, ic:'target',
    wann:F => F.c != null && F.c >= 0.62 && F.diff < 6 ? {} : null,
    daten:F => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, pct:Math.round(F.c * 100), klar:F.diff >= 4}),
    text:(F, x) => {
      if(x && x.leicht) return {t:`${_spNl(F.W)} gewinnen mit leichtem Vorteil`,
        d:`${F.hoch}:${F.tief} gegen ${_spNl(F.L)}. Vor der Partie lagen beide Teams nah beieinander.`};
      const w = F.W[0], als = _spEigene(w, F.m).slice(0, -1).filter(x => { const c = _spChance(x);
        return c != null && (_spGew(x, w) ? c : 1 - c) >= 0.62; });
      const g = als.filter(x => _spGew(x, w)).length;
      return {t:`${_spNl(F.W)} lösen die Favoritenrolle ein`,
        d:als.length >= 5 ? `${_spName(w)} gewinnt als Favorit ${Math.round(g / als.length * 100)} % aller Partien.`
          : `${_spName(w)} geht zum ${als.length ? als.length + 1 + '.' : 'ersten'} Mal als Favorit in eine Partie.`};
    }},
  // Erwartung gegen Ergebnis: das Ergebnis weicht deutlich von der Rechnung
  // ab. Die Liga bis hier als Wolke, die Erwartung als Linie, diese Partie
  // als Punkt.
  streu:{rang:34, ic:'ausreisser',
    wann:F => F.i >= 50 && F.c != null && ((F.c >= 0.7 && F.diff <= 2) || (F.c < 0.5 && F.diff >= 5)) ? {knapp:F.c >= 0.7} : null,
    daten:(F, x) => {
      const pk = _spFormBasis().punkte.slice(0, F.i).filter(p => p.c != null);
      const bins = {};
      pk.forEach(p => { const k = Math.min(19, Math.floor(p.c * 20)) + '_' + Math.min(10, p.d); bins[k] = (bins[k] || 0) + 1; });
      const erw = [];
      for(let k = 0; k < 10; k++){ const z = pk.filter(p => p.c >= k / 10 && p.c < (k + 1) / 10);
        if(z.length >= 4) erw.push([k / 10 + 0.05, z.reduce((s, p) => s + p.d, 0) / z.length]); }
      const so = pk.filter(p => x.knapp ? (p.c >= 0.7 && p.d <= F.diff) : (p.c < 0.5 && p.d >= F.diff)).length;
      return {W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, c:F.c, diff:F.diff, knapp:x.knapp,
        bins:Object.keys(bins).map(k => { const [a, b] = k.split('_').map(Number); return {c:(a + 0.5) / 20, d:b, n:bins[k]}; }),
        erw, so, gesamt:pk.length};
    },
    text:(F, x) => {
      const pk = _spFormBasis().punkte.slice(0, F.i).filter(p => p.c != null && Math.abs(p.c - F.c) < 0.05);
      const soll = pk.length >= 4 ? pk.reduce((s, p) => s + p.d, 0) / pk.length : null;
      return {t:`${_spNl(F.W)} gewinnen ${x.knapp ? 'knapper' : 'klarer'} als gedacht`,
        // Die Siegchance steht in der Zeichnung, der Satz nennt den Schnitt,
        // den die Linie nur zeigt.
        d:soll != null ? `So eine Ausgangslage endet im Schnitt mit ${komma(soll)} Toren Abstand.`
          : `In dieser Lage ist es erst die ${pk.length + 1}. Partie der Liga.`};
    }},
  // Der Elo-Transfer: historische Formregel. Neue Karten tragen ihn nicht
  // mehr als Kopf — er zeigte die Verlierer links; der Elo-Strom sagt
  // dasselbe mit den Siegern links.
  transfer:{rang:30, ic:'boomerang',
    wann:F => {
      if(F.i < 50) return null;
      const g = _spFormBasis().punkte.slice(0, F.i).map(p => p.g).sort((a, b) => b - a);
      return F.gewinn >= g[Math.floor(g.length * 0.12)] ? {} : null;
    },
    daten:F => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, delta:Object.assign({}, F.delta), gewinn:F.gewinn}),
    text:F => {
      const pk = _spFormBasis().punkte, B = _spBasis();
      let z = null;
      for(let j = F.i - 1; j >= 0; j--) if(pk[j].g >= F.gewinn){ z = B.chrono[j]; break; }
      return {t:`${_spZahl(F.gewinn)} Elo wechseln die Seite`,
        d:z ? `So viel brachte zuletzt eine Partie am ${tagImSatz(mts(z))}` : 'So viel brachte bis hier keine Partie der Liga.'};
    }},
  // Eingespielt: ein Duo, das zusammen fast immer gewinnt, oder eine runde
  // Zahl gemeinsamer Siege.
  chemie:{rang:26, ic:'handshake',
    // Nur an runden Zahlen: „eingespielt" ab zwölf Partien galt für jeden
    // weiteren Sieg desselben Duos, und das Bild stand Partie für Partie da.
    wann:F => (F.duo.p >= 12 && F.duo.s / F.duo.p >= 0.75 && F.duo.s % 5 === 0) || (SP_RUND.has(F.duo.s) && F.duo.p >= 5) ? {rund:SP_RUND.has(F.duo.s)} : null,
    gewicht:x => x.rund ? 38 : 0,
    daten:F => ({A:F.W[0], B:F.W[1], L:F.L, hoch:F.hoch, tief:F.tief, s:F.duo.s, p:F.duo.p, folge:F.duo.folge.slice(-30)}),
    text:(F, x) => {
      const q = id => { const p = F.W.find(o => o !== id);
        const ohne = _spEigene(id, F.m).filter(y => !(_spTeam(y, _spSeite(y, id)).includes(p)));
        return Math.round(ohne.filter(y => _spGew(y, id)).length / Math.max(1, ohne.length) * 100); };
      // Derselbe Wortlaut wie die Schlagzeile einer gewöhnlichen Partie
      // (`_spKontext`): unter „Leon und Leo gewinnen zum 5. Mal zusammen"
      // stand als Zeile des Fußes „Leon und Leo feiern den 5. gemeinsamen
      // Sieg". Bei gleichem Wortlaut lässt `_spZeilen` die Zeile weg.
      return {t:x.rund ? `${_spNl(F.W)} gewinnen zum ${F.duo.s}. Mal zusammen` : `${_spNl(F.W)} sind eingespielt`,
        d:`Mit anderen Partnern gewinnt ${_spName(F.W[0])} ${q(F.W[0])} % und ${_spName(F.W[1])} ${q(F.W[1])} %.`};
    }},
  // Der Lieblingsgegner und der gebrochene Fluch: Spieler gegen Spieler.
  gegner:{rang:24, ic:'crossedSwords',
    wann:F => {
      const fluch = F.gegner.filter(g => g.fluch >= 5).sort((a, b) => b.fluch - a.fluch)[0];
      if(fluch) return {g:fluch, fluch:true};
      const lieb = F.gegner.filter(g => g.n >= 6 && g.s / g.n >= 0.75 && g.s % 5 === 0).sort((a, b) => b.s / b.n - a.s / a.n || b.n - a.n)[0];
      return lieb ? {g:lieb, fluch:false} : null;
    },
    gewicht:x => x.fluch ? 42 : 0,
    daten:(F, x) => ({w:x.g.w, l:x.g.l, W:F.W, L:F.L, s:x.g.s, n:x.g.n, folge:x.g.folge.slice(-24), fluch:x.fluch ? x.g.fluch : 0, hoch:F.hoch, tief:F.tief, awA:F.m.winner === 'A'}),
    text:(F, x) => {
      const g = x.g, eig = _spEigene(g.w, F.m).slice(0, -1).filter(y => [y.a1, y.a2, y.b1, y.b2].includes(g.l) && _spSeite(y, g.w) !== _spSeite(y, g.l));
      if(x.fluch){
        const s = eig.filter(y => _spGew(y, g.w)).pop();
        return {t:`${_spName(g.w)} schlägt ${_spName(g.l)} wieder`,
          d:s ? `Der letzte Sieg gegen ${_spName(g.l)} war am ${tagImSatz(mts(s))}` : `Es ist der erste Sieg gegen ${_spName(g.l)} nach ${g.fluch} Niederlagen.`};
      }
      let k = 0; for(let j = eig.length - 1; j >= 0 && _spGew(eig[j], g.w); j--) k++;
      return {t:`${_spName(g.w)} schlägt ${_spName(g.l)} zum ${g.s}. Mal`,
        d:k ? `Das ist der ${k + 1}. Sieg in Folge gegen ${_spName(g.l)}.`
          : `Die letzte Niederlage gegen ${_spName(g.l)} war am ${tagImSatz(mts(eig[eig.length - 1]))}`};
    }},
  // Die Revanche: dieselben zwei Duos, und diesmal gewinnt die andere Seite.
  revanche:{rang:28, ic:'rematch',
    wann:F => F.revanche || null,
    daten:F => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, vHoch:Math.max(F.revanche.vorher.score_a, F.revanche.vorher.score_b),
      vTief:Math.min(F.revanche.vorher.score_a, F.revanche.vorher.score_b), seit:_spSeit(F.revanche.ms), awA:F.m.winner === 'A'}),
    text:F => {
      const s = F.treffen.filter(y => _spGew(y, F.W[0])).length, n = F.treffen.length;
      return {t:F.revanche.ms <= 1800000 ? `${_spNl(F.W)} antworten sofort` : `${_spNl(F.W)} holen sich die Revanche`,
        // Die Bilanz steht als Satz und nicht als „x:y": ein zweiter Stand im Text
        // neben dem der Partie liest sich als ihr Ergebnis.
        d:n <= 2 ? `Es ist das ${n}. Treffen dieser beiden Duos.`
          : s === n - s ? `Von ${n} Treffen dieser beiden Duos gingen je ${s} an jede Seite.`
          : `Von ${n} Treffen dieser beiden Duos gingen ${Math.max(s, n - s)} an ${_spNl(s > n - s ? F.W : F.L)}.`};
    }},
  // Gipfeltreffen: der Erste und der Zweite der Monatstabelle am selben Tisch.
  gipfel:{rang:26, ic:'peak',
    wann:F => { const r = F.W.concat(F.L).map(id => F.rang[id] && F.rang[id].pre);
      return r.includes(1) && r.includes(2) ? {} : null; },
    daten:F => ({hoch:F.hoch, tief:F.tief, zeilen:F.W.concat(F.L).map(id => ({id, pre:F.rang[id] ? F.rang[id].pre : null,
      post:F.rang[id] ? F.rang[id].post : null, w:F.W.includes(id)})).sort((a, b) => (a.pre || 999) - (b.pre || 999))}),
    text:F => {
      const ids = F.W.concat(F.L), eins = ids.find(id => F.rang[id] && F.rang[id].pre === 1), zwei = ids.find(id => F.rang[id] && F.rang[id].pre === 2);
      const gleich = F.W.includes(eins) === F.W.includes(zwei);
      const t = gleich ? (F.W.includes(eins) ? `Die beiden Ersten gewinnen zusammen` : `${_spNl(F.W)} schlagen die beiden Ersten`)
        : `${_spName(F.W.includes(eins) ? eins : zwei)} gewinnt das Gipfeltreffen`;
      const neu = ids.find(id => F.rang[id] && F.rang[id].post === 1);
      return {t, d:neu ? `Nach der Partie führt ${_spName(neu)} die Monatstabelle.` : `${_spName(eins)} war vorher Erster.`};
    }},
  // Zurück am Tisch: ein Sieg nach mindestens zehn Tagen ohne Partie.
  rueckkehr:{rang:32, ic:'doorReturn',
    wann:F => F.pause.filter(p => p.tage != null && p.tage >= 10).sort((a, b) => b.tage - a.tage)[0] || null,
    daten:(F, x) => ({id:x.id, mit:F.W.find(o => o !== x.id), tage:x.tage, L:F.L, hoch:F.hoch, tief:F.tief}),
    text:(F, x) => ({t:`${_spName(x.id)} ist zurück`, d:`Die letzte Partie davor war am ${tagImSatz(mts(x.vorher))}`}),
  },
  // Zwei Welten: im Sieger-Duo liegen mindestens 220 Elo zwischen beiden.
  gefaelle:{rang:16, ic:'weight',
    wann:F => Math.abs(F.elo[F.W[0]] - F.elo[F.W[1]]) >= 220 ? {} : null,
    daten:F => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, elo:Object.assign({}, F.elo)}),
    text:F => ({t:`${_spNl(F.W)} gewinnen als ungleiches Paar`,
      d:`Für ${_spName(F.W[0])} bringt der Sieg ${_spVz(F.delta[F.W[0]])} Elo, für ${_spName(F.W[1])} ${_spVz(F.delta[F.W[1]])}.`})},
  // Der Tagesring: ein Sieger hat heute mindestens vier Partien gespielt und
  // drei von vier gewonnen.
  tagesring:{rang:22, ic:'sunrise',
    wann:F => {
      const t = F.W.map(id => ({id, ms:F.tag.filter(x => [x.a1, x.a2, x.b1, x.b2].includes(id))}))
        .map(t => Object.assign(t, {s:t.ms.filter(x => _spGew(x, t.id)).length}))
        .filter(t => t.ms.length >= 4 && t.s / t.ms.length >= 0.75 && SP_TAG_STUFEN.has(t.s)).sort((a, b) => b.s - a.s)[0];
      return t || null;
    },
    daten:(F, x) => ({id:x.id, mit:F.W.find(o => o !== x.id), L:F.L, hoch:F.hoch, tief:F.tief, folge:x.ms.slice(-24).map(y => _spGew(y, x.id))}),
    // Kein „heute": die Karte steht noch da, wenn der Tag vorbei ist.
    text:(F, x) => ({t:`${_spName(x.id)} gewinnt ${x.s} von ${x.ms.length} Partien an diesem Tag`,
      d:`Bis hier bringt der Tag ${_spVz(x.ms.reduce((s, y) => s + (_newsEloDelta(x.id, y.id) || 0), 0))} Elo.`})},
  // Das Zählwerk: eine runde Zahl fällt in dieser Partie.
  zaehlwerk:{rang:44, ic:'hundred',
    wann:F => {
      for(const id of F.W) if(_spMarke(F.zahl[id].s)) return {wert:F.zahl[id].s, sieg:true, wer:id};
      for(const id of F.W.concat(F.L)) if(_spMarke(F.zahl[id].p)) return {wert:F.zahl[id].p, sieg:false, wer:id};
      return (F.i + 1) % 100 === 0 ? {wert:F.i + 1, sieg:false, wer:null} : null;
    },
    daten:(F, x) => ({wer:x.wer, wert:x.wert, sieg:x.sieg, W:F.W, L:F.L, hoch:F.hoch, tief:F.tief}),
    text:(F, x) => {
      if(!x.wer) return {t:`Die Liga spielt ihre ${x.wert}. Partie`, d:`Die erste war am ${datumFmt(mts(_spBasis().chrono[0]), 'tmj')}.`};
      const eig = _spEigene(x.wer, F.m);
      if(x.sieg) return {t:`${_spName(x.wer)} feiert den ${x.wert}. Sieg`, d:`Dafür brauchte es ${eig.length} Partien.`};
      const s = F.zahl[x.wer].s;
      return {t:`${_spName(x.wer)} bestreitet die ${x.wert}. Partie`, d:`${s} davon endeten mit einem Sieg.`};
    }},
  // ── Sechs Formen nur für neue Karten (`v2`) ─────────────────────────
  // Gemessen trugen 52 Partien in vierzehn Tagen elf verschiedene Köpfe,
  // und drei davon (Tacho, Tafel, Band) standen auf fast der Hälfte. Diese
  // sechs zeigen Seiten einer Partie, die vorher keine Zeichnung hatte. Die
  // alte Formkette (`_spForm`) für Karten ohne gespeichertes Bild kennt sie
  // nicht: sonst änderte sich das Bild einer Karte, die längst dasteht [§C33].
  // Das Tauziehen: zwei bis fünf Tore Abstand. Der Knoten steht so weit auf
  // der Seite der Sieger, wie ihr Anteil an den Toren war.
  tauziehen:{rang:13, ic:'scaleBalance', v2:true,
    wann:F => F.diff >= 2 && F.diff <= 5 ? {} : null,
    daten:F => ({A:_spTeam(F.m, 'A'), B:_spTeam(F.m, 'B'), aw:F.W.includes(F.m.a1), W:F.W, L:F.L,
      hoch:F.hoch, tief:F.tief, delta:Object.assign({}, F.delta)}),
    text:F => _spKontext(F)},
  // Der Münzwurf: vor dem Anstoß lag keine Seite vorn (47 bis 53 %).
  muenze:{rang:18, ic:'target', v2:true,
    wann:F => F.c != null && Math.abs(F.c - 0.5) <= 0.03 ? {} : null,
    daten:F => ({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, pct:Math.round(F.c * 100)}),
    text:F => ({t:`${_spNl(F.W)} gewinnen den Münzwurf`, d:_spKontext(F).d})},
  // Die weiße Weste: ein Spiel ohne Gegentor. Ein Sonderfall wie der Krimi
  // (`_spScoreSpezial`), und so selten, dass es seine eigene Zeichnung trägt.
  weste:{rang:60, ic:'shield', v2:true,
    wann:F => F.tief === 0 ? {} : null,
    daten:F => {
      const vor = _spBasis().chrono.slice(0, F.i).filter(y => Math.min(y.score_a, y.score_b) === 0);
      const z = vor[vor.length - 1];
      return {W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, n:vor.length + 1, zuletzt:z ? mts(z) : null};
    },
    text:F => ({t:`${_spNl(F.W)} spielen zu null`, d:`Eine Partie ohne Gegentor gegen ${_spNl(F.L)}.`})},
  // Die Uhr des Tages: ab der sechsten Partie eines Tages, jede als Strich
  // auf dem Zifferblatt, diese hell.
  uhr:{rang:24, ic:'clock', v2:true,
    wann:F => SP_TAG_STUFEN.has(F.tag.length) && F.tag.length >= 6 ? {n:F.tag.length} : null,
    daten:(F, x) => ({n:x.n, W:F.W, L:F.L, hoch:F.hoch, tief:F.tief,
      zeiten:F.tag.map(y => { const t = new Date(mts(y)); return t.getHours() * 60 + t.getMinutes(); })}),
    text:(F, x) => ({t:`Die ${_spZahl(x.n)}. Partie des Tages`, d:`${_spNl(F.W)} gewinnen gegen ${_spNl(F.L)}.`})},
  // Überholt: ein Sieger zieht in der Tabelle an einem Verlierer vorbei.
  ueberholt:{rang:30, ic:'ueberholen', v2:true,
    wann:F => {
      const r = id => F.rang[id];
      const paare = [];
      F.W.forEach(w => F.L.forEach(l => { const a = r(w), b = r(l);
        if(a && b && a.pre && b.pre && a.post && b.post && a.pre > b.pre && a.post < b.post)
          paare.push({w, l, wPre:a.pre, wPost:a.post, lPre:b.pre, lPost:b.post}); }));
      return paare.sort((a, b) => a.wPost - b.wPost || a.lPost - b.lPost)[0] || null;
    },
    daten:(F, x) => Object.assign({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief}, x),
    text:(F, x) => ({t:`${_spName(x.w)} zieht an ${_spName(x.l)} vorbei`, d:`Vorher Platz ${x.wPre}, jetzt Platz ${x.wPost}.`})},
  // Duo gegen Duo: dieselben zwei Paare, und dieses gewinnt zum dritten
  // Mal oder öfter in Folge.
  duoserie:{rang:28, ic:'crossedSwords', v2:true,
    wann:F => {
      const folge = F.treffen.map(y => _spGew(y, F.W[0]));
      let k = 0;
      for(let j = folge.length - 1; j >= 0 && folge[j]; j--) k++;
      return (k === 3 || k === 5 || k === 7 || k === 10 || (k > 10 && k % 5 === 0))
        ? {k, n:folge.length, s:folge.filter(Boolean).length, folge:folge.slice(-16)} : null;
    },
    gewicht:x => 28 + Math.min(10, x.k),
    daten:(F, x) => Object.assign({W:F.W, L:F.L, hoch:F.hoch, tief:F.tief, awA:F.m.winner === 'A'}, x),
    text:(F, x) => ({t:`${_spNl(F.W)} schlagen ${_spNl(F.L)} zum ${x.k}. Mal in Folge`,
      d:`In diesem Duell steht es ${x.s}:${x.n - x.s}.`})},
  // ── Die Köpfe des Katalogs ────────────────────────────────────────
  // Drei Grundansichten, die für jede Partie wahr sind, und zwei besondere
  // Ausgänge mit festem Bild. Der Elo-Transfer, die Ergebniszeile, der
  // Abstand und die Klapptafel des Krimis kommen in keinem neuen Kopf mehr
  // vor: der Transfer zeigte die Verlierer links, die Klapptafel „9 : 10"
  // auch, und Zeile und Abstand sagten, was jede Ansicht zeigt.
  // Die Anzeigetafel: der Endstand auf Klappziffern, neben jedem Paar das
  // Elo jedes Spielers, darunter die Siegchance vor dem Anstoß.
  tafel:{rang:10, ic:'spielfeld', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    text:F => _spKontext(F)},
  // Die Torpucks: jedes Tor ein Puck, was fehlt, ein leerer Ring.
  pucks:{rang:10, ic:'ball', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    text:F => _spKontext(F)},

  // Der Elo-Pegel (`_spStromBild`, Schlüssel `strom` wie in gespeicherten
  // Karten): was jeder Spieler gewann oder verlor, als Säule über und unter
  // einer Nulllinie.
  strom:{rang:10, ic:'bolt', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    // Die Elo zeigt der Pegel selbst; „holen zusammen 60 Elo" stand über
    // der Zeichnung, die genau das zeichnet.
    text:F => _spKontext(F)},
  // Die Lebensbalken (`_spBalkenBild`): was jedem Team am Ende blieb.
  balken:{rang:10, ic:'chartBar', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    text:F => _spKontext(F)},
  // Das Plakat, das Ticket und die Tafel mit Kreide (`30f-news-bilder.js`):
  // für jede Partie wahr, aber anders aufgebaut als vier Gesichter um den
  // Stand.
  plakat:{rang:10, ic:'crossedSwords', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    text:F => _spKontext(F)},
  ticket:{rang:10, ic:'calendar', v2:true,
    wann:() => ({}),
    daten:F => Object.assign(_spKopfDaten(F), {nr:F.i + 1, tag:F.tag.length, zeit:mts(F.m)}),
    text:F => _spKontext(F)},
  kreide:{rang:10, ic:'chartBar', v2:true,
    wann:() => ({}),
    daten:F => _spKopfDaten(F),
    text:F => _spKontext(F)},
  // Das Herzschlagfinale: ein Tor Abstand. Bei den Siegern schlägt der Puls
  // bis zum letzten Tor hoch, bei den Verlierern läuft er flach aus.
  herz:{rang:58, ic:'nerves', v2:true,
    wann:F => F.diff === 1 ? {} : null,
    daten:F => Object.assign(_spKopfDaten(F), {nr:_spImMonat(F, _spKrimi)}),
    text:F => ({t:`${_spNl(F.W)} gewinnen mit einem Tor Abstand`,
      d:`Es ist die ${_spImMonat(F, _spKrimi)}. Partie mit einem Tor Abstand in diesem Monat.`})},
  // Der zweite Kopf desselben Ausgangs: die Berge zum klaren Sieg, das
  // Rennen zum knappen (`SP_KOPF_PAAR`).
  rennen:{rang:58, ic:'nerves', v2:true,
    wann:F => F.diff === 1 ? {} : null,
    daten:F => _spKopfDaten(F),
    text:F => ({t:`${_spNl(F.W)} gewinnen mit einem Tor Abstand`,
      d:`Es ist die ${_spImMonat(F, _spKrimi)}. Partie mit einem Tor Abstand in diesem Monat.`})},
  // Zu null: unter jedem Paar sein eigenes Tor. Bei den Siegern leer und
  // golden, bei den Verlierern zehnmal getroffen — so steht es im Kicker:
  // das Tor eines Paars zählt, was es kassiert hat.
  zunull:{rang:60, ic:'weisseWeste', v2:true,
    wann:F => F.tief === 0 ? {} : null,
    daten:F => Object.assign(_spKopfDaten(F), {nr:_spImMonat(F, _spZuNull),
      monat:seasonLabel(tagKey(mts(F.m)).slice(0, 7)).split(' ')[0]}),
    text:F => ({t:`${_spNl(F.W)} spielen zu null`, d:`Eine Partie ohne Gegentor gegen ${_spNl(F.L)}.`})},
  // Das Spielfeld: wer an welcher Stange stand. Es bleibt der Rückfall und
  // erzählt dann, wie oft sich genau diese beiden Duos schon trafen.
  feld:{rang:8, ic:'ball',
    wann:() => ({}),
    daten:F => _spFeldDaten({m:F.m, c:F.c}),
    text:F => _spKontext(F)}
};

// Die Kandidaten einer Partie, schwerste zuerst.
function _spFormKand(m){
  const FB = _spFormBasis();
  let k = FB.kand.get(m.id);
  if(k) return k;
  const F = _spFakten(m);
  k = Object.keys(SP_FORM).map(key => { const f = SP_FORM[key]; let x = null;
    try { x = f.wann(F); } catch(e){ x = null; }
    return x ? {key, x, rang:Math.max(f.rang, f.gewicht ? f.gewicht(x) : 0)} : null; })
    .filter(Boolean).sort((a, b) => b.rang - a.rang);
  FB.kand.set(m.id, k);
  return k;
}
// Ist die Partie eine gewöhnliche, also ohne Anlass aus den Partien selbst?
function _spIstFeld(m){
  const c = _spChance(m);
  return !(c != null && c < CHANCE_UPSET) && _spAnlassDaten(m).key === 'feld';
}
// ── Die Wahl: abwechslungsreich und trotzdem fest ────────────────────
// Die schwerste zutreffende Form, die in den beiden gewöhnlichen Partien
// davor nicht stand; was in den zehn davor schon stand, wiegt sieben Punkte
// weniger, und das Spielfeld kommt höchstens einmal je fünf. „Davor" ist
// die Form, die dort WIRKLICH steht: die Kette läuft einmal je Datenstand
// von der ersten Partie an. Ein Fenster, das für jede Karte zwölf Partien
// zurück neu anfing, nahm für die Partie davor gemessen fünfmal eine andere
// Form an als die, die dort stand, und dann standen zwei gleiche
// hintereinander. Die Kette sieht nur Partien vor der Karte, also bleibt
// eine Form stehen, wenn später gespielt wird [§C33].
function _spForm(m){
  const FB = _spFormBasis();
  let w = FB.wahl.get(m.id);
  if(w) return w;
  const B = _spBasis(), bis = B.idx.get(m.id);
  if(!FB.spur){ FB.spur = []; FB.spurBis = -1; }
  for(let j = FB.spurBis + 1; j <= bis; j++){
    const x = B.chrono[j], spur = FB.spur;
    FB.spurBis = j;
    if(!_spIstFeld(x)) continue;
    const k = _spFormKand(x).filter(c => !SP_FORM[c.key].v2), zuletzt = spur[spur.length - 1];
    const oft = key => spur.slice(-10).filter(s => s === key).length;
    const frei = k.filter(c => !spur.slice(-2).includes(c.key) && (c.key !== 'feld' || !spur.slice(-4).includes('feld')))
      .map(c => Object.assign({}, c, {eff:c.rang - 7 * oft(c.key)})).sort((a, b) => b.eff - a.eff);
    // Ist alles Zutreffende gerade erst dagewesen, kommt das Spielfeld: es
    // passt immer, und zweimal dieselbe Form hintereinander liest sich wie
    // eine Wiederholung.
    const c = frei[0] || k.find(c => c.key === 'feld' && zuletzt !== 'feld') || k.find(c => c.key !== zuletzt) || k[0];
    FB.wahl.set(x.id, c);
    spur.push(c.key);
  }
  // Eine Partie mit Anlass ist nicht Teil der Kette; fragt doch jemand,
  // bekommt sie die schwerste Form, ohne die Kette zu verschieben.
  return FB.wahl.get(m.id) || _spFormKand(m).filter(c => !SP_FORM[c.key].v2)[0];
}
// Schlagzeile und Satz einer gewöhnlichen Partie, oder null. Neue V2-Karten
// formulieren die Partie aus derselben Score-Wahl, die sie anschliessend
// zeichnen. Der Text einer gespeicherten Karte steht in der Karte; die alte
// Formkette (`_spForm`) zeichnet nur noch das Bild historischer V1-Karten.
function _spScoreText(m){
  if(!_spIstFeld(m)) return null;
  const w = _spScoreWahl(m);
  if(w && w.key === 'zeile') return SP_FORM.feld.text(_spFakten(m), {});
  if(w && w.key === 'abstand'){
    const F = _spFakten(m);
    return {t:`${_spNl(F.W)} gewinnen mit ${F.diff} Toren Abstand`, d:_spKontext(F).d};
  }
  return w && SP_FORM[w.key] ? SP_FORM[w.key].text(_spFakten(m), w.x) : null;
}
function _spFormBild(m){
  const w = _spForm(m), f = SP_FORM[w.key];
  return {key:w.key, glanz:w.key === 'zaehlwerk' || w.key === 'rueckkehr' || w.key === 'transfer' || (w.key === 'gegner' && w.x.fluch),
    ...(SK_BILD[w.key] ? {html:_spScoreBild({key:w.key, data:f.daten(_spFakten(m), w.x)}, m), fuss:''}
      : {html:_spKopfAlt(m, 'zeile'), fuss:_spFussBild(w.key, f.daten(_spFakten(m), w.x))})};
}
// Ein Zähler zeigt eine Menge, keine Ordnungszahl: „450 Partien der Liga".
const SP_MEHRZAHL = {Sieg:'Siege', Partie:'Partien', Tor:'Tore', 'Partie der Liga':'Partien der Liga'};
// ── Ein Liniendiagramm und eine kleine Rangliste ────────────────────
// Für die Fakten des Katalogs [§C33]. Links die Achse mit runden Werten,
// unten Anfang und Ende, eine Bezugslinie mit ihrem Wert, am Ende Punkt und
// Wert; die Achse weicht der Bezugslinie aus. Über und unter ihr zwei
// Farben, wo sie eine Richtung trennt [§C25]. Die Schrift steht in neun
// Einheiten: die Zeichnung ist 244 breit und auf dem schmalsten Telefon
// 216 px, darin bleibt sie über 8 px.
// Ein runder Schritt für höchstens vier Abstände, bei jeder Spanne: eine
// feste Reihe bis 500 legte bei 14 000 Elo Spanne fünfzehn Werte
// übereinander.
function _spSchritt(span){
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, span / 4))));
  return [1, 2, 2.5, 5, 10].map(k => k * p).find(s => span / s <= 4) || 10 * p;
}
function _spLinie(v, o){
  const W = 244, H = 80, OB = 8, UN = 16, n = v.length - 1;
  const f = o.fmt || (y => (y < 0 ? '−' : '') + _spZahl(y)), r = x => x.toFixed(1);
  let lo = Math.min(...v, o.ref != null ? o.ref : Infinity, o.lo != null ? o.lo : Infinity);
  let hi = Math.max(...v, o.ref != null ? o.ref : -Infinity, o.hi != null ? o.hi : -Infinity);
  if(hi === lo){ hi += 1; lo -= 1; }
  const st = _spSchritt(hi - lo); lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
  // Die Ränder wachsen mit der längsten Beschriftung: mit festen Rändern
  // ragte „12.345:12.344" rechts aus der Karte und „−12.000" links.
  const ende = String(o.ende != null ? o.ende : f(v[n]));
  const LI = Math.max(32, 8 + 5.6 * Math.max(String(f(lo)).length, String(f(hi)).length));
  const RE = Math.max(38, 12 + 6.2 * ende.length);
  const X = i => LI + i * (W - LI - RE) / Math.max(1, n), Y = y => OB + (hi - y) * (H - OB - UN) / (hi - lo);
  const ticks = [];
  for(let y = lo; y <= hi + 1e-9; y += st) if(o.ref == null || Math.abs(Y(y) - Y(o.ref)) >= 10) ticks.push(y);
  // Glatt durch die Punkte [`glattPfad`]; ein Stück ab dem Punkt `k` ist
  // dieselbe Kurve von dort an, nicht eine Strecke darüber: die letzte
  // Partie und der Aufwind lagen sonst eckig auf der runden Linie.
  const d = glattPfad(v.map((y, i) => [X(i), Y(y)]));
  const ab = k => 'M' + r(X(k)) + ' ' + r(Y(v[k])) + d.split(/(?=[CL])/).slice(k + 1).join('');
  const basis = o.ref != null ? o.ref : lo, id = 'spl' + _spVisualHash(v.join() + '|' + o.ref + '|' + (o.x || []).join());
  const flaeche = `${d}L${r(X(n))} ${r(Y(basis))}L${r(X(0))} ${r(Y(basis))}Z`;
  // Der Verlauf läuft von der Kurve zur Bezugslinie aus, darunter gespiegelt.
  const grad = _spVerlaufGrad(id + 'g');
  const fl = o.zwei
    ? `<clipPath id="${id}o"><rect x="0" y="0" width="${W}" height="${r(Y(o.ref))}"/></clipPath>`
      + `<clipPath id="${id}u"><rect x="0" y="${r(Y(o.ref))}" width="${W}" height="${H}"/></clipPath>`
      + `<g class="sp-ln-neg">${_spVerlaufGrad(id + 'n', true)}</g>${grad}`
      + `<path class="sp-ln-f" fill="url(#${id}g)" clip-path="url(#${id}o)" d="${flaeche}"/><path class="sp-ln-f neg" fill="url(#${id}n)" clip-path="url(#${id}u)" d="${flaeche}"/>`
      + `<path class="sp-ln-l" clip-path="url(#${id}o)" d="${d}"/><path class="sp-ln-l neg" clip-path="url(#${id}u)" d="${d}"/>`
    : `${grad}<path class="sp-ln-f" fill="url(#${id}g)" d="${flaeche}"/><path class="sp-ln-l" pathLength="1" d="${d}"/>`;
  const ey = Math.min(H - UN - 1, Math.max(OB + 7, Y(v[n]) + 3.5));
  // Passen Anfang und Ende unten nicht nebeneinander, steht nur das Ende:
  // „24.628. Duell" und „24.689. Duell" lagen sonst übereinander.
  const [xa, xe] = [String((o.x || [])[0] || ''), String((o.x || [])[1] || '')];
  const anfang = 5.4 * (xa.length + xe.length) + 10 <= X(n) - LI;
  return `<svg class="sp-ln-s" viewBox="0 0 ${W} ${H}" aria-hidden="true">`
    + ticks.map(y => `<line class="sp-ln-g" x1="${LI}" x2="${W - RE}" y1="${r(Y(y))}" y2="${r(Y(y))}"/>`
      + `<text class="sp-ln-t" x="${LI - 5}" y="${r(Y(y) + 3)}">${esc(f(y))}</text>`).join('')
    + (o.ref != null ? `<line class="sp-ln-r" x1="${LI}" x2="${W - RE}" y1="${r(Y(o.ref))}" y2="${r(Y(o.ref))}"/>`
      + `<text class="sp-ln-t ref" x="${LI - 5}" y="${r(Y(o.ref) + 3)}">${esc(f(o.ref))}</text>` : '')
    + fl
    + (o.letzt && n > 0 ? `<path class="sp-ln-l letzt" d="${ab(n - 1)}"/>` : '')
    + (o.ab && o.ab.k >= 0 && o.ab.k < n ? `<path class="${o.ab.kl}-fl" d="${ab(o.ab.k)}L${r(X(n))} ${r(Y(basis))}L${r(X(o.ab.k))} ${r(Y(basis))}Z"/>`
      + `<path class="${o.ab.kl}-hl" d="${ab(o.ab.k)}"/>` : '')
    + (o.fahne ? `<path class="sp-ln-fahne" d="M${r(X(n))} ${r(Y(v[n]) - 5)}v-13l9 3.5-9 3.5"/>` : '')
    + `<circle class="sp-ln-p${o.zwei && v[n] < o.ref ? ' neg' : ''}" cx="${r(X(n))}" cy="${r(Y(v[n]))}" r="4"/>`
    + `<text class="sp-ln-w" x="${r(X(n) + 8)}" y="${r(ey)}">${esc(ende)}</text>`
    + (anfang ? `<text class="sp-ln-x" x="${LI}" y="${H - 3}">${esc(xa)}</text>` : '')
    + `<text class="sp-ln-x re" x="${r(X(n))}" y="${H - 3}">${esc(xe)}</text></svg>`;
}
// Platz, Gesicht, Name und Werte in einer Zeile, darunter über die ganze
// Breite der Balken bis `max`, wahlweise mit einem Strich für den Schnitt.
// Als Spalte zwischen Name und Wert blieb dem Balken ein Viertel der Karte,
// und 82 % sahen fast aus wie 70 %. Der Name bricht um.
function _spRangliste(l, o){
  return `<div class="sp-rl"><span class="sp-rl-h"></span><small>${esc(o.kopf[0])}</small><small>${esc(o.kopf[1])}</small>`
    + l.map((q, i) => `<div class="sp-rl-z${q.id === o.hervor ? ' an' : ''}" style="--i:${i}"><span class="num">${_spZahl(i + 1)}.</span>`
      + `${_spChip(q.id)}<span class="sp-rl-n">${esc(_spName(q.id))}</span><b class="num">${esc(q.zahl)}</b><em class="num">${esc(q.neben)}</em>`
      + `<span class="sp-rl-b"><i style="width:${Math.min(100, q.wert / o.max * 100).toFixed(1)}%"></i>`
      + (o.schnitt != null ? `<u style="left:${Math.min(100, o.schnitt / o.max * 100).toFixed(1)}%"></u>` : '') + `</span></div>`).join('')
    + `</div>`;
}
// ── Die Füße der sieben Fakten ──────────────────────────────────────
// Jeder rechnet aus den Partien bis zu dieser (`…Daten`) und zeichnet nur,
// was er bekommt (`…Bild`), wie jeder Fuß [§C33].
function _spKipptDaten(a){
  const w = a.x.pid, l = a.x.gegen;
  const duelle = _spEigene(w, a.m).filter(x => [x.a1, x.a2, x.b1, x.b2].includes(l) && _spSeite(x, w) !== _spSeite(x, l));
  let d = 0; const voll = [0].concat(duelle.map(x => (d += _spGew(x, w) ? 1 : -1)));
  // Sechzig Duelle reichen für die Kurve; davor zählt nur, wo sie stand.
  const ab = Math.max(0, voll.length - 61);
  return duelle.length ? {w, l, s:duelle.filter(x => _spGew(x, w)).length, n:duelle.length, ab, verlauf:voll.slice(ab)} : null;
}
function _spWocheDaten(a){
  const B = _spBasis(), i = B.idx.get(a.m.id), wk = _wochenKey(a.m.created_at), je = {};
  for(let j = i; j != null && j >= 0 && _wochenKey(B.chrono[j].created_at) === wk; j--){
    const x = B.chrono[j], W = _spSieger(x);
    [x.a1, x.a2, x.b1, x.b2].forEach(id => { if(!id) return; const z = je[id] || (je[id] = {s:0, n:0}); z.n++; if(W.includes(id)) z.s++; });
  }
  // Gezeichnet wird erst, wenn mindestens zwei die Schwelle erreichen, und
  // höchstens die besten drei. Mit einem einzigen stand eine Tabelle aus
  // einer Zeile da, die nichts verglich: „Julian, 83 %, 5/6" sagt die
  // Schlagzeile schon. Die Schwelle ist die des Player of the Week
  // (`PERIODE_MIN_SIEGE`), wie in der Meldung selbst.
  const liste = Object.keys(je).filter(id => je[id].s >= PERIODE_MIN_SIEGE.woche && _spNoch(id, a.m))
    .map(id => ({id, s:je[id].s, n:je[id].n, q:Math.round(100 * je[id].s / je[id].n)}))
    .sort((p, q) => q.s / q.n - p.s / p.n || q.s - p.s).slice(0, 3);
  return liste.length >= 2 ? {pid:a.x.pid, liste} : null;
}
function _spTagEloDaten(a, ref){
  const pid = a.x.pid, tag = tagKey(a.m.created_at);
  let e = 0;
  const verlauf = [0].concat(_spEigene(pid, a.m).filter(x => tagKey(x.created_at) === tag).map(x => (e += _newsEloDelta(pid, x.id) || 0)));
  return verlauf.length >= 2 ? {pid, ref, verlauf} : null;
}
function _spMonatEloDaten(a){
  const pid = a.x.pid, sid = seasonOf(a.m.created_at).id, H = getHistoryByMatchId();
  const verlauf = _spEigene(pid, a.m).filter(x => seasonOf(x.created_at).id === sid)
    .map(x => Math.round(((H.get(x.id) || {}).eloAfter || {})[pid] || 0));
  return verlauf.length >= 2 ? {pid, sid, verlauf} : null;
}
function _spMonatQuoteDaten(a){
  const pid = a.x.pid, sid = seasonOf(a.m.created_at).id;
  let s = 0;
  const verlauf = _spEigene(pid, a.m).filter(x => seasonOf(x.created_at).id === sid)
    .map((x, i) => Math.round(100 * (s += _spGew(x, pid) ? 1 : 0) / (i + 1)));
  return verlauf.length >= 2 ? {pid, sid, verlauf} : null;
}
function _spPartnerDaten(a){
  const pid = a.x.pid, je = {};
  let s = 0, n = 0;
  _spEigene(pid, a.m).forEach(x => {
    const mit = _spTeam(x, _spSeite(x, pid)).find(y => y && y !== pid), w = _spGew(x, pid);
    n++; if(w) s++;
    if(!mit) return;
    const z = je[mit] || (je[mit] = {s:0, n:0}); z.n++; if(w) z.s++;
  });
  const liste = Object.keys(je).filter(id => je[id].n >= 6 && _spNoch(id, a.m))
    .map(id => ({id, s:je[id].s, n:je[id].n, q:Math.round(100 * je[id].s / je[id].n)}))
    .sort((p, q) => q.s / q.n - p.s / p.n || q.n - p.n).slice(0, 5);
  return liste.length ? {pid, mit:a.x.mit, liste, allg:Math.round(100 * s / Math.max(1, n))} : null;
}
// Welcher Fuß welchen Fakt zeichnet und woraus; das Blatt eines einzeln
// geöffneten Fakts zeichnet denselben (`_spFaktBild`).
const SP_FAKT_FUSS = {duell_kippt:'kippt', woche_spitze:'woche', tag_plus:'plus', tag_hoehe:'hoehe',
  monat_gewinn:'monatsbest', monat_halb:'halb', partner_best:'partner'};
const SP_FAKT_DATEN = {kippt:_spKipptDaten, woche:_spWocheDaten, plus:a => _spTagEloDaten(a, 0),
  hoehe:a => _spTagEloDaten(a, 75), monatsbest:_spMonatEloDaten, halb:_spMonatQuoteDaten, partner:_spPartnerDaten};
function _spFaktBild(d){
  const m = d && d.matchId && _spMatch(d.matchId), key = d && SP_FAKT_FUSS[d.type];
  if(!m || !key) return '';
  return _spOccasionBild({key, data:SP_FAKT_DATEN[key]({key, m, x:d})});
}
// Der Elo-Höchststand: die Kurve des laufenden Monats, die alte Bestmarke
// als gestrichelte Linie und der neue Punkt darüber. Eine Zahl allein sagte
// nicht, wie lange die alte Marke stand. Alte Marke und Abstand kommen aus
// dem Ereignis: aus den letzten vierzig Partien gerechnet, lag die alte Marke
// bei 82 Partien Abstand außerhalb, und der Fuß nannte „vorher 291, seit 1
// Partien“, während das Blatt 299 und 82 sagte. Die Kurve bleibt im Monat,
// weil die Elo jeden Monat neu beginnt: über die Grenze gezeichnet, sah der
// Neubeginn wie ein Absturz aus.
function _spHochDaten(pid, m, x){
  const seit = x && x.seit > 0 ? x.seit : 0, sid = seasonOf(m.created_at).id;
  const eig = _spEigene(pid, m).filter(y => seasonOf(y.created_at).id === sid)
    .slice(-Math.min(80, Math.max(12, seit + 2)));
  const H = getHistoryByMatchId();
  const kurve = eig.map(y => Math.round(((H.get(y.id) || {}).eloAfter || {})[pid] || 0));
  if(kurve.length < 2) return null;
  const elo = x && x.elo != null ? x.elo : kurve[kurve.length - 1];
  const alt = x && x.vorher != null ? x.vorher : Math.max(...kurve.slice(0, -1));
  const monat = x && x.vorherSid && x.vorherSid !== sid ? seasonLabel(x.vorherSid) : '';
  return {pid, kurve, elo, alt, seit, monat};
}

// ── Kopf und Fuß je Anlass ───────────────────────────────────────────
// Ein Anlass trägt die Ergebniszeile als Kopf und seine Grafik als Fuß; die
// gewöhnliche Partie trägt ihre Form.
const _spKopfAlt = (m, key) => _spScoreBild({key, data:_spZeileDaten(m)}, m);
// Die Szene einer Karte ohne gespeichertes Bild: welche, und woraus.
const SP_FUSS = {
  krimi:a => ['nerven', _spNervenDaten(a)], deutlich:a => ['verteilung', _spVerteilungDaten(a)],
  spitze:a => ['spitze', _spTabelleDaten(a, true)], rang:a => ['rang', _spTabelleDaten(a, false)],
  serie:a => ['serie', _spSerieDaten(a)], wende:a => ['wende', _spKurveDaten(a)], duell:a => ['duell', _spDuellDaten(a)],
  riss:a => ['riss', _spRissDaten(a)], teamserie:a => ['teamserie', _spDuoDaten(a)],
  medaille:a => ['medaille', _spMedailleDaten(a)], premiere:a => ['premiere', a.x], rolle:a => ['rolle', a.x]
};

// ── Zwei unabhängige Bildebenen je Partie ────────────────────────────
// Die obere Ebene erklärt immer sofort Paarung und Endstand. Die optionale
// untere Ebene erklärt den Anlass. Beide werden samt Zeichnungsdaten beim
// Publizieren gespeichert und danach nie aus neueren Partien rekonstruiert.
const SP_ANLASS_FORMEN = new Set(['chemie','gegner','revanche','gipfel','rueckkehr','tagesring','zaehlwerk',
  'uhr','ueberholt','duoserie']);
function _spVisualHash(v){
  let h = 2166136261 >>> 0, s = String(v || '');
  for(let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// Ein besonderer Ausgang hat immer dasselbe Bild und geht nach seinem
// Vorrang: Zu null, Außenseitersieg, ein Tor Abstand, klarer Sieg. Ein 10:0
// ist auch ein klarer Sieg, und das Zu null trägt ihn. Es steht vorn, weil
// es Breaking ist und jedes Mal die Schlagzeile stellt: unter der Wippe des
// Außenseiters stand „Absoluter Sieger".
function _spScoreSpezial(m){
  const c = _spChance(m), diff = Math.abs(m.score_a - m.score_b);
  if(Math.min(m.score_a, m.score_b) === 0) return {key:'zunull', x:{}};
  if(c != null && c < CHANCE_UPSET) return {key:'aussenseiter', x:{c}};
  if(diff === 1) return {key:'herz', x:{}};
  if(diff >= 6) return {key:'deutlich', x:{}};
  return null;
}
// Die Grundansichten des Katalogs in seiner Reihenfolge: drei für jede
// Partie (Anzeigetafel, Elo-Pegel, Torpucks), das Spielfeld, und sechs, die
// eine Bedingung haben. Ob eine zutrifft, sagt ihre Form (`wann`); das
// Mosaik nur mit einem benannten Befund (`_spMosaikBefund`).
const SP_KOPF_GRUND = ['plakat', 'tafel', 'strom', 'balken', 'ticket', 'feld', 'tauziehen', 'kreide', 'tacho', 'muenze', 'gefaelle', 'mosaik', 'streu'];
// Drei besondere Ausgänge haben zwei Köpfe, die sich abwechseln: gemessen
// standen Band und Herzschlag auf je jeder achten Karte und sahen jedes Mal
// gleich aus.
const SP_KOPF_PAAR = {deutlich:'berge', herz:'rennen', aussenseiter:'riese'};
const _spAusgang = k => Object.keys(SP_KOPF_PAAR).find(a => SP_KOPF_PAAR[a] === k) || k;
function _spScoreKandidaten(m){
  const F = _spFakten(m);
  return SP_KOPF_GRUND.map(key => {
    let x = null;
    try { x = key === 'mosaik' ? _spMosaikBefund(F) : SP_FORM[key].wann(F); } catch(e){ x = null; }
    return x ? {key, x, rang:SP_FORM[key].rang} : null;
  }).filter(Boolean);
}
// Die Wahl des Kopfs, in einem chronologischen Durchlauf je Datenstand.
// Ein besonderer Ausgang ist selbst die Geschichte und steht oben, außer
// derselbe stand auf einer der zwei Karten davor: der klare Sieg trifft auf
// jede fünfte Partie zu und stand sonst viermal hintereinander. Zu null
// trägt sein Bild immer: über dem zweiten 10:0 eines Tages stand ein
// gewöhnlicher Kopf, und die Karte ist Breaking. Sonst kommt
// die Grundansicht, die am längsten nicht dran war, bei Gleichstand die
// erste des Katalogs. Vorher gewann ein Befund nach Gewicht und Abschlägen,
// und drei Ansichten (Tacho, Klapptafel, Band) standen auf fast der Hälfte
// der Karten; Elo-Transfer und Ergebniszeile zeigten die Verlierer links.
// „Zwei Welten" hängt am Duo und nicht an der Partie: Leon und Henry liegen
// immer 220 Elo auseinander, und „gewinnen als ungleiches Paar" stand an
// zwei Tagen dreimal über ihnen. Es zählt deshalb nur, wenn dieses Duo es
// auf den letzten dreißig Karten nicht schon hatte.
function _spScoreAuswahl(x, spur, duos, ohne){
  const duo = _spSieger(x).slice().sort().join();
  const schonDuo = k => spur.slice(-30).some((y, i, a) => y === k && duos[duos.length - a.length + i] === duo);
  const seit = k => { const i = spur.lastIndexOf(k); return i < 0 ? Infinity : spur.length - 1 - i; };
  let best = null;
  _spScoreKandidaten(x).filter(c => c.key !== ohne && !(c.key === 'gefaelle' && schonDuo('gefaelle')))
    .forEach(c => { const st = seit(c.key); if(!best || st > best.st) best = {c, st}; });
  return best ? best.c : null;
}
// ── Wo der Durchlauf anfängt ──────────────────────────────────────────
// Bei der ältesten Partie, die noch jemand braucht, und SP_SCORE_VORLAUF
// Partien davor. Er fing bei der ersten Partie der Liga an, und das bei
// jedem neuen Datenstand: der Bestand reicht nur einen Monat zurück
// (`newsAnzeigeAb`), also wählte der Generator für jede ältere Partie den
// Kopf neu, um für die neue einen zu finden. Gemessen mit vier Jahren
// Liga, 5544 Partien: 3642 Wahlen für einen Spieltag, elf von
// vierundzwanzig Sekunden des Generators, und mit jedem Monat mehr.
// Gebraucht wird die älteste veröffentlichte Karte, deren Form die Spur
// festhält, und die älteste Partie im Fenster des Generators. Die Wahl
// schaut höchstens dreißig Karten zurück (`_spScoreAuswahl`); der Vorlauf
// ist das Vierfache, damit ein kalter Anfang zur Ruhe kommt, bevor eine
// Karte zählt. Was in ihm gewählt wird, steht auf keiner Karte.
const SP_SCORE_VORLAUF = 120;
function _spScoreAb(B, pub){
  let erste = B.chrono.length;
  pub.forEach((v, id) => { const i = B.idx.get(id); if(i != null && i < erste) erste = i; });
  const seit = Date.now() - NEWS_FENSTER_TAGE * 864e5;
  let fenster = B.chrono.length;
  while(fenster > 0 && mts(B.chrono[fenster - 1]) >= seit) fenster--;
  return Math.max(0, Math.min(erste, fenster) - SP_SCORE_VORLAUF);
}
function _spScoreNeu(FB, ab){
  FB.scoreWahl = new Map(); FB.scoreSpur = []; FB.scoreDuo = [];
  FB.scoreAb = ab; FB.scoreBis = ab - 1;
}
function _spScoreWahl(m){
  const FB = _spFormBasis(), B = _spBasis();
  const roh = Array.isArray(_cache._stories) ? _cache._stories : null;
  // Die Spur muss die publizierten Formen kennen. Eine Neuberechnung mit
  // neuen Auswahlregeln zaehlte bisher fuer die alten Spielfeldkarten andere
  // Formen und waehlte deshalb auch fuer die naechste Partie das Spielfeld.
  // Ein Index pro Storybestand, danach ein chronologischer Durchlauf.
  if(FB.scoreFrom !== roh || FB.scoreVersion !== _cache.version){
    FB.scoreFrom = roh; FB.scoreVersion = _cache.version;
    FB.scorePublished = new Map();
    (roh || []).forEach(s => {
      const d = s.dataRef || {};
      if(d.type === 'spiel' && d.matchId && d.visual && d.visual.version === 2
         && d.visual.score && d.visual.score.key) FB.scorePublished.set(d.matchId, d.visual);
    });
    FB.fussWahl = new Map();
    _spScoreNeu(FB, _spScoreAb(B, FB.scorePublished));
  }
  let w = FB.scoreWahl && FB.scoreWahl.get(m.id);
  if(w) return w;
  if(!FB.scoreWahl) _spScoreNeu(FB, _spScoreAb(B, FB.scorePublished || new Map()));
  const bis = B.idx.get(m.id);
  // Wer nach einer Partie vor dem Anfang fragt, bekommt den Durchlauf
  // von der ersten Partie an, wie vor dem Vorlauf.
  if(bis != null && bis < FB.scoreAb) _spScoreNeu(FB, 0);
  for(let j = FB.scoreBis + 1; j <= bis; j++){
    const x = B.chrono[j], spezial = _spScoreSpezial(x), spur = FB.scoreSpur;
    FB.scoreBis = j;
    const publiziert = FB.scorePublished.get(x.id);
    if(publiziert) w = {key:publiziert.score.key, x:{}};
    else if(spezial && (spezial.key === 'zunull' || !spur.slice(-2).map(_spAusgang).includes(spezial.key))){
      const zwei = SP_KOPF_PAAR[spezial.key];
      w = zwei && spur.lastIndexOf(zwei) < spur.lastIndexOf(spezial.key) ? Object.assign({}, spezial, {key:zwei}) : spezial;
    }
    else w = _spScoreAuswahl(x, spur, FB.scoreDuo, spezial && spezial.key) || spezial
      || {key:'feld', x:{}, rang:SP_FORM.feld.rang};
    FB.scoreWahl.set(x.id, w);
    spur.push(w.key);
    FB.scoreDuo.push(_spSieger(x).slice().sort().join());
  }
  return FB.scoreWahl.get(m.id) || {key:'feld', x:{}, rang:SP_FORM.feld.rang};
}
function _spScoreSnapshot(m){
  const w = _spScoreWahl(m), c = _spChance(m);
  const fest = _spFormBasis().scorePublished.get(m.id);
  if(fest) return fest.score;
  if(_spAusgang(w.key) === 'aussenseiter') return {key:w.key, data:_spWippeDaten({m, c})};
  if(w.key === 'deutlich') return {key:w.key, data:_spZeileDaten(m)};

  const F = _spFakten(m);
  if(w.key === 'berge') return {key:w.key, data:_spKopfDaten(F)};
  return {key:w.key, data:SP_FORM[w.key].daten(F, w.x)};
}
// ── Der Fuß zeigt, wovon die Schlagzeile spricht ────────────────────
// Er hatte eine eigene Rangfolge, und die kannte die Rivalität nicht: über
// „Leon und Maxi treffen zum 188. Mal aufeinander" stand als Fuß Leos Wende,
// zehn Pleiten und dann ein Sieg — eine andere Geschichte als die der
// Schlagzeile. Ein Anlass mit eigener Zeichnung wiegt jetzt, was er in der
// Schlagzeile wiegt (`_leitWert` in `_consolidateStories`), und der
// schwerste zeichnet den Fuß.
// Gibt es keinen, kam der Fuß aus einer festen Reihe, und die erste
// zutreffende gewann immer: gemessen trugen 11 von 52 Partien in vierzehn
// Tagen die Wende. Jetzt stehen alle zutreffenden Zeichnungen zur Wahl, und
// was in den Partien davor schon stand, wiegt weniger — wie beim Kopf.
// Welche Meldung ein Fuß zeichnet, steht als ihr Schlüssel im Schnappschuss
// (`zeigt`), und genau diese lässt die Karte als Zeile weg (`_spZeilen`).
// Nach Art und Person geraten, galten zwei Rivalitäten oder die
// Duo-Jubiläen beider Seiten einer Partie als gezeichnet, obwohl der Fuß nur
// eine zeigt, und die andere fehlte auf der Karte.
function _spFaktId(r){
  r = r || {};
  return [r.type, r.pid || r.playerId || r.newLeader || r.victimPid || '', r.gegen || r.mit || '',
    r.a || '', r.b || '', r.badgeId || ''].join('|');
}
const SP_MARKEN = {milestone_wins:'Sieg', milestone_elo:'Elo', milestone_goals:'Tor', jubilee:'Partie'};
// Gewogen wie in der Schlagzeile (`anlassGewicht`); bei gleichem Gewicht
// gewinnt, was hier zuerst steht.
function _spFussFakten(m, fakten){
  const f = t => fakten.find(x => x.type === t), out = [];
  const nimm = (key, x, daten, ids) => out.push({w:anlassGewicht(x.type, x), a:{key, m, x:daten || x}, ids:ids || [_spFaktId(x)]});
  let x;
  if((x = f('lead_change')) && x.newLeader) nimm('spitze', x);
  if((x = fakten.find(y => y.type === 'badge_unlocked'
      && (y.rarity === 'rare' || y.rarity === 'legendary')
      && (!SP_ERGEBNIS_BADGE.has(y.badgeId) || (y.rang > 1 && _badgeTakt('rare', y.rang))))) && x.badgeId)
    // Die Medaille nennt jeden, der sie in der Partie holte, also zeichnet
    // sie jede dieser Meldungen.
    nimm('medaille', x, {pid:x.playerId, badgeId:x.badgeId, rang:x.rang},
      fakten.filter(y => y.type === 'badge_unlocked' && y.badgeId === x.badgeId).map(_spFaktId));
  if((x = f('streak_killer')) && x.victimPid) nimm('riss', x);
  // Jede runde Zahl der Partie, von jedem: das Zählwerk zeichnete nur die
  // erste Marke ihrer Art, und erreichten Leo den hundertsten Sieg und Maxi
  // die tausendste Partie, stand nur der Sieg im Fuß. Gewogen wie die
  // schwerste darunter.
  const marken = [], markenIds = [];
  fakten.forEach(y => { const label = SP_MARKEN[y.type];
    if(!label || !y.pid) return;
    const wert = y.type === 'milestone_elo' ? (Number(y.mark) || parseInt(y.milestone, 10))
      : y.type === 'jubilee' ? Number(y.total) : parseInt(y.milestone, 10);
    if(!(wert > 0)) return;
    markenIds.push(_spFaktId(y));
    if(!marken.some(z => z.pid === y.pid && z.label === label)) marken.push({pid:y.pid, wert, label, w:anlassGewicht(y.type, y)}); });
  if(marken.length) out.push({w:Math.max(...marken.map(z => z.w)), ids:markenIds, a:{key:'marken', m,
    x:marken.sort((p, q) => q.w - p.w).map(z => ({pid:z.pid, wert:z.wert, label:z.label}))}});
  if((x = f('win_streak')) && x.streak) nimm('serie', x);
  if((x = f('team_streak')) && x.streak && x.a && x.b) nimm('teamserie', x);
  // Was in der einzelnen Partie passiert, mit der Zeichnung, die es zeigt.
  if((x = f('fluch')) && x.pid && x.gegen) nimm('gegner', x);
  if((x = f('elo_hoch')) && x.pid) nimm('hoch', x);
  if((x = f('tabellensprung')) && x.pid && x.pre && x.post) nimm('rang', x, [{pid:x.pid, r:{pre:x.pre, post:x.post}}]);
  if((x = f('revanche'))) nimm('revanche', x);
  if((x = f('duo_jubilaeum')) && x.sieg) nimm('chemie', x);
  if((x = f('tagesmarathon')) && x.pid) nimm('tagesring', x);
  // Das Ende einer Pleitenserie zeichnet die Elo über die Serie, die
  // Rückkehr eines Siegers die Pause; die eines Verlierers bleibt Zeile.
  if((x = fakten.filter(y => y.type === 'pleiten_ende' && y.pid).sort((p, q) => q.n - p.n)[0])) nimm('wende', x);
  if((x = fakten.find(y => y.type === 'rueckkehr' && y.pid && y.sieg))) nimm('rueckkehr', x);
  // Die sieben Fakten des Katalogs.
  Object.keys(SP_FAKT_FUSS).forEach(t => { if((x = f(t)) && x.pid) nimm(SP_FAKT_FUSS[t], x); });
  if((x = f('rivalry_milestone')) && x.a && x.b) nimm('duell', x);
  else if((x = f('rivalry')) && x.a && x.b) nimm('duell', x);
  return out.sort((p, q) => q.w - p.w);
}
// Zustände, die über viele Partien gelten: eine Serie, die Serie eines Duos,
// eine Rivalität. Sie trafen gemessen auf jede vierte Partie zu und standen
// als Fuß, sobald sie zutrafen — die Siegesserie auf zwölf von 43 Karten in
// dreißig Tagen, an einem Tag dreimal dieselbe. Ein Ereignis (Fluch,
// Höchststand, Tabellensprung, Revanche, Jubiläum, langer Tag, Meilenstein,
// Spitzenwechsel, Auszeichnung, gerissene Serie) geschieht einmal und geht
// weiter vor allem anderen; ein Zustand tritt zurück, wenn er auf einer der
// letzten Karten schon gezeichnet war, und misst sich dann mit dem, was die
// Partie selbst zeigt.
const SP_FUSS_ZUSTAND = new Set(['serie', 'teamserie', 'duell']);
// Die Füße der Partien davor, die jüngste zuletzt: veröffentlicht oder in
// diesem Lauf gewählt. Der Generator friert die Partien deshalb in ihrer
// zeitlichen Folge ein.
function _spFussVon(id){
  const FB = _spFormBasis(), pub = FB.scorePublished && FB.scorePublished.get(id);
  const o = pub ? pub.occasion : FB.fussWahl && FB.fussWahl.get(id);
  return o && o.key ? o : null;
}
function _spFussSpur(m, n){
  const B = _spBasis(), bis = B.idx.get(m.id);
  const spur = [];
  for(let j = (bis == null ? -1 : bis - 1); j >= 0 && spur.length < n && bis - j <= 3 * n; j--){
    const id = B.chrono[j].id;
    const o = _spFussVon(id);
    if(o) spur.unshift(o.key);
  }
  return spur;
}
function _spAnlassSnapshot(m, fakten, scoreKey){
  const c = _spChance(m);
  const FB = _spFormBasis();
  if(!FB.fussWahl) FB.fussWahl = new Map();
  const merke = v => { if(v && v.key) FB.fussWahl.set(m.id, v); return v; };
  const F = _spFakten(m), kand = [];
  // Was die Karte als Zeile trägt, mit der Zeichnung dazu. Ein Ereignis
  // steht über allem, was die Partie selbst zeigt (+100); ein Zustand misst
  // sich mit ihm [SP_FUSS_ZUSTAND].
  _spFussFakten(m, fakten).forEach(({w, a, ids}) => {
    const daten = SP_FAKT_DATEN[a.key] ? () => SP_FAKT_DATEN[a.key](a) : {
      marken:() => ({liste:a.x}),
      spitze:() => _spTabelleDaten(a, true), serie:() => _spSerieDaten(a),
      duell:() => _spDuellDaten(a), riss:() => _spRissDaten(a),
      teamserie:() => _spDuoDaten(a), medaille:() => _spMedailleDaten(a),
      rang:() => _spTabelleDaten(a, false),
      gegner:() => { const g = F.gegner.find(y => y.w === a.x.pid && y.l === a.x.gegen);
        return g ? SP_FORM.gegner.daten(F, {g, fluch:true}) : null; },
      hoch:() => _spHochDaten(a.x.pid, m, a.x),
      revanche:() => F.revanche ? SP_FORM.revanche.daten(F, {}) : null,
      chemie:() => SP_FORM.chemie.daten(F, {rund:true}),
      tagesring:() => SP_FORM.tagesring.daten(F, {id:a.x.pid,
        ms:F.tag.filter(y => [y.a1, y.a2, y.b1, y.b2].includes(a.x.pid))}),
      wende:() => _spKurveDaten({key:'wende', m, x:{pid:a.x.pid, n:a.x.n}}),
      rueckkehr:() => SP_FORM.rueckkehr.daten(F, {id:a.x.pid, tage:a.x.tage})
    }[a.key];
    if(daten) kand.push({key:a.key, rang:w, data:daten, fakt:true, zustand:SP_FUSS_ZUSTAND.has(a.key), zeigt:ids});
  });

  // Alle Zeichnungen, die aus der Partie selbst zutreffen, mit ihrem Gewicht
  // und dem Satz, der über ihnen steht (`zeile`). Ohne ihn stand eine
  // Zeichnung ohne jede Erklärung im Fuß: „Zurück" über Alex, der nach 41
  // Tagen wieder spielte, ohne dass die Karte es irgendwo sagte.
  const diff = Math.abs(m.score_a - m.score_b);
  const plus = (key, rang, data, zeile) => { if(key !== scoreKey) kand.push({key, rang, data, zeile}); };
  const nl = ids => _namenListe(ids.map(_spName));
  const pz = v => Math.max(1, Math.round(v * 100));
  let x;
  if((x = _spPremiereDaten(m))){ const p = x;
    plus('premiere', 36, () => p, () => p.versuch === 1 ? `${nl([p.A, p.B])} gewinnen die erste gemeinsame Partie`
      : `${nl([p.A, p.B])} gewinnen zum ersten Mal zusammen, im ${_spZahl(p.versuch)}. Versuch`); }
  // Die Wende ab drei Niederlagen; ab fünf ist sie ein Fakt (`pleiten_ende`).
  const wende = _spSieger(m).map(pid => ({pid, n:_newsPleitenVor(pid, m)}))
    .filter(w => w.n >= 3 && w.n < 5).sort((p, q) => q.n - p.n)[0];
  if(wende && !kand.some(k => k.key === 'wende') && !fakten.some(y => y.type === 'duo_pleiten_ende'))
    plus('wende', 30, () => _spKurveDaten({key:'wende', m, x:wende}),
      () => `${_spName(wende.pid)} gewinnt nach ${_spZahl(wende.n)} Niederlagen wieder`);
  let frei = false;
  try { frei = _storyRangFrei(seasonOf(m.created_at).id, mts(m)).frei; } catch(e){}
  const sprung = frei ? _spSieger(m).map(pid => ({pid, r:_newsRankChange(pid, m.id)}))
    .filter(w => w.r && w.r.pre - w.r.post >= 2).sort((p, q) => (q.r.pre - q.r.post) - (p.r.pre - p.r.post)) : [];
  if(sprung.length && !kand.some(k => k.key === 'rang'))
    plus('rang', 34, () => _spTabelleDaten({key:'rang', m, x:sprung}, false),
      () => `${_spName(sprung[0].pid)} springt von Platz ${sprung[0].r.pre} auf Platz ${sprung[0].r.post}`);
  const rolle = _spRolleDaten(m);
  if(rolle) plus('rolle', 30, () => rolle,
    () => `${_spName(rolle.pid)} gewinnt ${rolle.r === 'atk' ? 'im Sturm' : 'in der Abwehr'}, sonst nur in ${pz(rolle.anteil)} % der Partien dort`);
  // Ein besonderer Ausgang, den der Kopf nicht zeigt, bleibt als Fuß sichtbar.
  if(c != null && c < CHANCE_UPSET && _spAusgang(scoreKey) !== 'aussenseiter')
    plus('aussenseiter', 40, () => _spWippeDaten({m, c}),
      () => `${nl(_spSieger(m))} gewinnen als Außenseiter, mit ${pz(c)} % Siegchance`);
  // Zeigt der Kopf den Ausgang schon (Herzschlag, Tor zu null), tritt der
  // Fuß dazu zurück wie unter Krimi und Band: über einem Herzschlag stand
  // sonst die Bilanz in engen Partien als zweites Bild desselben Tors.
  if(diff === 1){ const nv = _spNervenDaten({m, c}), b = nv.zeilen.slice().sort((p, q) => q.w - p.w)[0];
    plus('nerven', scoreKey === 'krimi' || _spAusgang(scoreKey) === 'herz' ? 14 : 24, () => nv,
      () => `${_spName(b.id)} gewinnt ${_spZahl(b.w)} von ${_spZahl(b.w + b.l)} Partien mit einem Tor Abstand`); }
  if(diff >= 6){ const vt = _spVerteilungDaten({m});
    plus('verteilung', _spAusgang(scoreKey) === 'deutlich' || scoreKey === 'zunull' ? 14 : 24, () => vt,
      () => `${_spZahl(vt.so)} von ${_spZahl(vt.gesamt)} Partien der Liga endeten so deutlich`); }
  // Die Zeichnungen aus dem Katalog der Formen. Das Zählwerk und die
  // Rückkehr sind Fakten geworden (Jubiläum, Siegmarke, `rueckkehr`): als
  // Form standen sie ohne Satz da.
  _spFormKand(m).filter(k => SP_ANLASS_FORMEN.has(k.key) && k.key !== 'zaehlwerk' && k.key !== 'rueckkehr')
    .forEach(k => plus(k.key, k.rang, () => SP_FORM[k.key].daten(F, k.x), () => SP_FORM[k.key].text(F, k.x).t));
  if(!kand.length) return null;
  // ── Nie dieselbe Zeichnung zweimal hintereinander [§C33] ──────────────
  // Gemeint ist das Bild, nicht der Anlass: „Julian dreht den Tag ins Plus"
  // und „Johannes kommt an diesem Tag auf +88" sind zwei Fakten und dieselbe
  // Kurve „Elo des Tages", und sie standen auf zwei Karten untereinander.
  // Ein Fakt ging vorher immer vor, auch derselbe Fuß wie davor. Jetzt fällt
  // die Familie des vorigen Fußes ganz aus der Wahl; bleibt nichts, trägt
  // die Karte keinen Fuß, und der Fakt steht als Zeile.
  const spur = _spFussSpur(m, 8), vorher = _spFussVorher(m);
  const fam = k => SP_FUSS_FAMILIE[k] || k;
  const oft = (f, n) => spur.slice(-n).filter(y => fam(y) === f).length;
  const gewertet = kand.filter(k => !vorher || fam(k.key) !== fam(vorher))
    .map(k => Object.assign({}, k, {eff:(k.fakt && !k.zustand ? k.rang + 100 : k.rang)
        - (k.zustand ? 14 * oft(fam(k.key), 2) + 5 * oft(fam(k.key), 8) : 8 * oft(fam(k.key), 2) + 3 * oft(fam(k.key), 8)),
      los:_spVisualHash(m.id + '|fuss|' + k.key)}))
    .sort((p, q) => q.eff - p.eff || q.rang - p.rang || p.los - q.los);
  for(const k of gewertet){
    const dd = k.data();
    if(!dd) continue;
    const art = _spFussArt(m, k.key, dd);
    const v = {key:k.key, data:art ? Object.assign({}, dd, {art}) : dd};
    if(k.zeigt) v.zeigt = k.zeigt;
    else if(k.zeile){ try { v.zeile = k.zeile(); } catch(e){} }
    return merke(v);
  }
  return null;
}
// Welche Füße als dieselbe Zeichnung gelten: jede Kurve ist eine Kurve,
// jede kleine Rangliste eine Rangliste, die Tabelle ist die Tabelle.
const SP_FUSS_FAMILIE = {kippt:'linie', plus:'linie', hoehe:'linie', monatsbest:'linie', halb:'linie',
  wende:'linie', hoch:'linie', woche:'rangliste', partner:'rangliste', spitze:'tabelle', rang:'tabelle',
  ueberholt:'tabelle', gipfel:'tabelle', serie:'serie', teamserie:'serie', duoserie:'serie',
  duell:'duell', gegner:'duell', nerven:'statistik', verteilung:'statistik', mosaik:'statistik',
  marken:'zahl', zaehlwerk:'zahl', tagesring:'tag', uhr:'tag'};
// Der Fuß der unmittelbar vorigen Partie, veröffentlicht oder in diesem
// Lauf gewählt; null, wenn sie keinen trug.
function _spFussVorher(m){
  const B = _spBasis(), bis = B.idx.get(m.id);
  if(bis == null || bis < 1) return null;
  const o = _spFussVon(B.chrono[bis - 1].id);
  return o && o.key;
}
// ── Die Zeilen der Partie-Karte [§C33] ──────────────────────────────
// Unter der Schlagzeile (dem Hauptanlass) steht jeder übrige Anlass einmal:
// höchstens drei, ein neues Thema zuerst, eine Pleite hinter den Siegen,
// der Rest als Zahl. Was der Fuß zeichnet, steht nicht noch einmal als
// Zeile, und ist es nicht der Hauptanlass, steht sein Satz klein unter dem
// Fuß. Eine Nebensache steht nur im Blatt. Vorher trug fast jede zweite
// Karte vier Zeilen und darunter „und 2 weitere", unter „Julian holt die
// legendäre Auszeichnung ‚Dominator‘" stand „Julian holt ‚Carry‘ zum 5. Mal"
// — dieselbe Sorte Nachricht zweimal —, und die Serie, die der Fuß
// zeichnete, stand daneben als Zeile.
const SP_THEMA = {lead_change:'tabelle', tabellensprung:'tabelle', top_clash:'tabelle',
  badge_unlocked:'auszeichnung', badge_marken:'auszeichnung',
  streak_record:'serie', streak_killer:'serie', win_streak:'serie', top_form:'serie', loss_streak:'serie',
  fluch:'duell', rivalry_milestone:'duell', rivalry:'duell', revanche:'duell', giant_slayer:'duell',
  milestone_wins:'zahl', milestone_elo:'zahl', milestone_goals:'zahl', jubilee:'zahl', elo_hoch:'zahl',
  duo_jubilaeum:'duo', team_streak:'duo', team_loss_streak:'duo', tagesmarathon:'tag',
  duell_kippt:'duell', woche_spitze:'tabelle', tag_plus:'tag', tag_hoehe:'tag',
  monat_gewinn:'monat', monat_halb:'monat', partner_best:'duo',
  pleiten_ende:'serie', duo_pleiten_ende:'duo', rueckkehr:'pause'};
// Welche Meldungen ein Fuß zeichnet, je Zeichnung: nur für Füße, die vor
// `zeigt` gespeichert wurden.
const SP_FUSS_TYP = {spitze:['lead_change'], riss:['streak_killer'], marken:Object.keys(SP_MARKEN),
  serie:['win_streak'], teamserie:['team_streak'], duell:['rivalry_milestone', 'rivalry'], gegner:['fluch'],
  hoch:['elo_hoch'], rang:['tabellensprung'], revanche:['revanche'], chemie:['duo_jubilaeum'],
  tagesring:['tagesmarathon'], medaille:['badge_unlocked']};
function _spZeilen(teile, titel, occ){
  const kt = String(titel || '').trim();
  const ty = t => String((t && (t.typ || t.type)) || '');
  const ref = t => (t && (t.ref || t.dataRef)) || {};
  const thema = t => SP_THEMA[ty(t) === 'group' ? ref(t).sub : ty(t)] || '';
  const d = (occ && occ.data) || {}, l = occ && SP_FUSS_TYP[occ.key];
  const gezeichnet = t => {
    if(Array.isArray(occ && occ.zeigt)) return occ.zeigt.indexOf(_spFaktId(ref(t))) >= 0;
    const r = ref(t), pid = r.pid || r.playerId;
    if(!l || l.indexOf(ty(t)) < 0) return false;
    if(occ.key === 'medaille') return (r.rarity === 'rare' || r.rarity === 'legendary')
      && (r.badgeName || ((typeof BADGES !== 'undefined' && BADGES.find(b => b.id === r.badgeId)) || {}).name) === d.name;
    if(occ.key === 'marken') return (d.liste || []).some(x => x.pid === pid);
    return !(d.pid && pid && d.pid !== pid);
  };
  // Eine Nebensache: die gemeinsame Pleite und eine Auszeichnung, die keiner
  // will. Sie stand als rote Zeile unter jedem zweiten Sieg.
  const neben = t => ty(t) === 'team_loss_streak' || (ty(t) === 'badge_unlocked' && ref(t).rarity === 'negative');
  // Der Serien-Rekord enthält die Serie: unter „Leon stellt mit 5 Siegen
  // den Serien-Rekord der Liga auf" stand „Leon zündet die 5er-Serie".
  const rekordVon = new Set((teile || []).filter(t => ty(t) === 'streak_record').map(t => ref(t).pid));
  const alle = (teile || []).filter(t => ty(t) !== 'spiel' && !(ty(t) === 'win_streak' && rekordVon.has(ref(t).pid)));
  const haupt = alle.find(t => String(t.titel || '').trim() === kt) || null;
  const rest = alle.filter(t => t !== haupt);
  const fuss = rest.filter(gezeichnet).concat(haupt && gezeichnet(haupt) ? [haupt] : []);
  const frei = rest.filter(t => fuss.indexOf(t) < 0);
  const themen = new Set([haupt, fuss[0]].filter(Boolean).map(thema).filter(Boolean));
  const neu = [], wieder = [];
  frei.filter(t => !neben(t) && !t.neg).forEach(t => {
    const th = thema(t);
    if(!th || !themen.has(th)){ neu.push(t); if(th) themen.add(th); } else wieder.push(t);
  });
  const zeilen = neu.concat(wieder, frei.filter(t => !neben(t) && t.neg));
  // Die Zeile des Fußes: der Fakt, den er zeichnet, oder bei einer Form ihr
  // gespeicherter Satz (`zeile`). Sie steht als letzte Zeile direkt über
  // ihm. Zeichnet er den Hauptanlass, sagt es schon die Schlagzeile.
  const ic = occ && ((SP_FORM[occ.key] || {}).ic || (SP_ANLASS[occ.key] || {}).ic);
  // Sagt die Zeile einer Form dasselbe wie die Schlagzeile, zeichnet der
  // Fuß die Schlagzeile, und sie fällt weg. Gespeicherte Karten tragen den
  // alten Wortlaut („feiern den 5. gemeinsamen Sieg"), deshalb der Vergleich
  // auf den gemeinsamen Nenner.
  const gleich = x => String(x || '').trim().replace(/feiern den (\d+)\. gemeinsamen Sieg$/, 'gewinnen zum $1. Mal zusammen');
  const unter = fuss.length ? (fuss.indexOf(haupt) < 0 ? fuss[0] : null)
    : (occ && occ.zeile && gleich(occ.zeile) !== gleich(kt) ? {titel:occ.zeile, ic:ic || 'chartBar', form:true} : null);
  // Die Nebensachen fehlen nur hier: das Blatt zeigt jedes Teil.
  return {zeilen:zeilen.filter(t => t.brk).concat(zeilen.filter(t => !t.brk)), unter};
}
function _spVisualSnapshot(m, fakten){
  const score = _spScoreSnapshot(m);
  const fest = _spFormBasis().scorePublished.get(m.id);
  if(fest) return fest;
  return {version:2, score, occasion:_spAnlassSnapshot(m, fakten || [], score.key)};
}
// ── Der Kopf zeichnet Team A links und Team B rechts ──────────────────
// Bisher wurden Daten mit Seite A und B beim Zeichnen gespiegelt, damit die
// Sieger links stehen (`_spLinks`). Jetzt bleibt jede Seite, wo sie am
// Tisch steht: Daten mit A und B zeichnen sich so, wie sie sind, und ein
// Kopf, der nach Siegern und Verlierern rechnet, wird gespiegelt, wenn B
// gewann (`sp-b`, CSS). Der Stand liest sich dabei immer A:B (`_spSt`).
// Die Namen stehen in einer Zeile für alle Köpfe darunter (`_spTeamZeile`).
function _spScoreBild(v, m){
  if(!v || !v.key) return '';
  const d = v.data && typeof v.data === 'object' ? Object.assign({}, v.data, m ? {aw:m.winner === 'A'} : {}) : null, h = _skBild(v.key, d);
  return h && m ? h + _spTeamZeile(m, d.delta) : h;
}
// ── Die Namenszeile unter dem Kopf: Team A links, Team B rechts ────────
// Wie am Tisch und bei der Eingabe, je Paar in der Reihenfolge der
// Gesichter darüber. Neben jedem Namen steht, was die Partie ihm an Elo
// brachte: unter den Gesichtern waren es vier kleine Zahlen im Bild.
function _spTeamZeile(m, delta){
  const rolle = id => m[(m.a1 === id ? 'a1' : m.a2 === id ? 'a2' : m.b1 === id ? 'b1' : 'b2') + '_pos'];
  const elo = id => { const v = delta && delta[id] != null ? delta[id] : _newsEloDelta(id, m.id); return v == null || isNaN(v) ? '' : ` <em class="num ${v >= 0 ? 'g' : 'r'}">${_spVz(v)}</em>`; };
  const seite = (s, kl) => `<span class="${kl}${m.winner === s ? ' w' : ''}">${_spTeam(m, s).slice().sort((a, b) => (rolle(a) === 'def' ? 0 : 1) - (rolle(b) === 'def' ? 0 : 1)).map(id => `<span>${_spNb(id)}${elo(id)}</span>`).join('')}</span>`;
  return `<div class="sp-nz">${seite('A', 'li')}${seite('B', 're')}</div>`;
}
// Köpfe, deren Daten schon Seite A und B tragen: sie werden nicht gespiegelt.
// Ein Fuß mit beiden Seiten steht wie der Kopf: Team A links, Team B
// rechts (`ab`), und seine Bilanz liest sich A:B. Gespeicherte Füße ohne
// `awA` behalten die Sieger links.
function _spOccasionBild(v){
  if(!v || !v.key) return '';
  const ab = !!(v.data && v.data.awA === false && ['duoserie', 'revanche', 'gegner'].includes(v.key));
  return _spFussBild(v.key, ab ? Object.assign({}, v.data, {ab:true}) : v.data);
}
function _spFussBild(key, data){
  const art = data && SP_FUSS_ART[data.art], bild = SP_FUSS_BILD[key];
  const titel = data && SP_FUSS_TITEL[key];
  return _szMitTitel((art && art.key === key && art.bild(data)) || (bild && data ? bild(data) : '') || '', titel && titel(data));
}
// Der Satz einer Partie nannte überall dieselben zwei Zahlen — „Die
// Siegchance lag vor dem Anstoß bei 73 %, für Maxi bringt der Sieg +13
// Elo" —, und an keiner Stelle sagten sie etwas über DIESE Partie. Er
// verliert sie deshalb überall (`_newsSpielSatz`); die gewöhnliche Partie
// bekommt ihren Satz aus ihrer Form, und das Blatt zeigt beide Zahlen
// gezeichnet.
const SP_ZEIGT_ALLES = {chance:true, elo:true};
// Gemerkt je Datenstand und Karte: der Feed zeichnet sich bei jedem Filter,
// jedem Zurück aus einem Blatt und jeder neuen Story neu, und die Bilder
// hängen nur an den Partien und den Namen. `matches` und `players` werden
// immer ersetzt, nie an Ort und Stelle verändert [§3 Caching].
const _spBildMemo = new WeakMap();
function _spBild(s){
  let proStand = _spBildMemo.get(matches);
  if(!proStand){ proStand = new WeakMap(); _spBildMemo.set(matches, proStand); }
  const alt = proStand.get(s);
  if(alt && alt.pl === players) return alt;
  let r = {kopf:'', fuss:'', zeigt:{}, key:'', form:'', glanz:false, pl:players};
  try {
    const basis = _newsSpielFakten(s).find(x => x.type === 'spiel') || s.dataRef || {};
    const v = basis.visual;
    if(v && v.version === 2 && v.score){
      const ok = v.occasion && v.occasion.key;
      r = {key:ok || v.score.key, form:v.score.key, occ:v.occasion || null,
        glanz:['zaehlwerk','marken','rueckkehr','transfer'].includes(ok || v.score.key),
        kopf:_spScoreBild(v.score, _spMatch(basis.matchId)), fuss:_spOccasionBild(v.occasion),
        zeigt:SP_ZEIGT_ALLES, pl:players};
      proStand.set(s, r);
      return r;
    }
    const a = _spAnlass(s);
    if(a.key === 'feld'){
      const f = _spFormBild(a.m);
      r = {key:'feld', form:f.key, glanz:f.glanz, kopf:f.html, fuss:f.fuss, zeigt:SP_ZEIGT_ALLES, pl:players};
    } else if(a.key){
      r = {key:a.key, form:'', glanz:false, kopf:a.key === 'aussenseiter' ? _spScoreBild({key:a.key, data:_spWippeDaten(a)}, a.m) : _spKopfAlt(a.m, a.key === 'krimi' || a.key === 'deutlich' ? a.key : 'zeile'),
           fuss:_spFussBild(...(SP_FUSS[a.key] ? SP_FUSS[a.key](a) : [])), zeigt:SP_ZEIGT_ALLES, pl:players};
    }
  } catch(e){
    r = {kopf:'', fuss:'', zeigt:{}, key:'', form:'', glanz:false, pl:players};
  }
  proStand.set(s, r);
  return r;
}

// ── Die Runde der Vier [§C33] ────────────────────────────────────────
// Dieselben vier, Partie auf Partie, standen als Karten untereinander, und
// dass es eine Runde war, sah man nur an den Wappen. Die Runde ist deshalb
// eine eigene Story — ZUSÄTZLICH zu den Karten ihrer Partien, die einzeln
// bleiben, mit ihrem eigenen Bild [§C33]. Sie entsteht, wenn die Runde zu
// ist: dreißig Minuten nach der letzten Partie, und dieser Zeitpunkt ist ihr
// Zeitstempel. Vorher weiß niemand, ob noch eine Partie kommt.
//
// Die Runde war zuerst eine Ableitung bei der Anzeige, die die Karten ihrer
// Partien aufnahm. Damit stand bei vier Spielern nur noch die Runde da, und
// die Bilder der einzelnen Partien — Spielfeld, Anzeigetafel, Wippe — gingen
// verloren. Jetzt ist sie eine Story wie jede andere: die ID trägt die erste
// Partie, gespeichert wird sie einmal, und was einmal dasteht, bleibt.
function _newsRundenStories(nowMs){
  const out = [];
  const seit = nowMs - NEWS_FENSTER_TAGE * 86400000;
  _spBasis().runden.forEach(r => {
    const ende = r.t + RUNDE_PAUSE_MS;
    if(ende > nowMs || r.t < seit) return;
    const st = _newsRundeStory(r, ende);
    if(st) out.push(st);
  });
  return out;
}
function _newsRundeStory(r, ende){
  const ms = r.ids.map(_spMatch).filter(Boolean);
  if(ms.length < RUNDE_MIN) return null;
  const ids = [ms[0].a1, ms[0].a2, ms[0].b1, ms[0].b2];
  const z = {};
  ids.forEach(id => { z[id] = {id, w:0, l:0, e:0}; });
  ms.forEach(m => ids.forEach(id => { _spGew(m, id) ? z[id].w++ : z[id].l++; z[id].e += _newsEloDelta(id, m.id) || 0; }));
  const spieler = ids.map(id => z[id]).sort((a, b) => b.w - a.w || b.e - a.e);
  const top = spieler[0];
  const vorn = spieler.filter(x => x.w === top.w).map(x => x.id);
  const n = ms.length;
  const paarungen = new Set(ms.map(m => paarKey([m.a1, m.a2].sort().join('+'), [m.b1, m.b2].sort().join('+')))).size;
  // Die Schlagzeile nennt, wer die Runde gewonnen hat. Spielen immer
  // dieselben zwei Teams, ist es ein Duell und kein Turnier: dann gewinnt
  // ein Team oder beide trennen sich. Wechseln die Paarungen und steht
  // niemand allein vorn, teilen sie sich die Runde — alle vier hieße, jeder
  // hat gleich oft gewonnen.
  const teamA = [ms[0].a1, ms[0].a2], teamB = [ms[0].b1, ms[0].b2];
  const zwei = t => _namenListe(t.map(_spName));
  let title;
  if(paarungen === 1){
    const wa = ms.filter(m => _spGew(m, teamA[0])).length, wb = n - wa;
    title = wa === wb
      ? `${zwei(teamA)} trennen sich von ${zwei(teamB)} ${wa}:${wb}`
      : `${zwei(wa > wb ? teamA : teamB)} gewinnen die Runde gegen ${zwei(wa > wb ? teamB : teamA)} ${Math.max(wa, wb)}:${Math.min(wa, wb)}`;
  } else if(vorn.length === 1){
    title = `${_spName(top.id)} gewinnt die Runde mit ${top.w} von ${n} Partien`;
  } else if(vorn.length === 4){
    title = `${_namenListe(vorn.map(_spName))} gewinnen je ${top.w === 1 ? 'eine Partie' : top.w + ' Partien'}`;
  } else {
    title = `${_namenListe(vorn.map(_spName))} teilen sich die Runde`;
  }
  // Die Uhrzeiten stehen im Satz: an ihnen lässt sich die Runde nachlesen.
  const desc = `${n} Partien zwischen ${datumFmt(mts(ms[0]), 'uhr')} und ${datumFmt(mts(ms[n - 1]), 'uhr')} Uhr`
    + (paarungen === 3 ? ', jede Paarung mindestens einmal.' : paarungen > 1 ? `, ${paarungen} verschiedene Paarungen.` : ', immer dieselben Teams.');
  return {
    id:'runde_' + ms[0].id, cat:'highlight', ic:'users', when:new Date(ende),
    prio:STORY_PRIO.runde, title, desc,
    dataRef:{type:'runde', matchIds:ms.map(m => m.id), playerIds:ids, spieler, paarungen}
  };
}
// Der Anlass einer Partie der Runde: aus ihrer Karte im Feed, damit die Zeile
// dasselbe Zeichen trägt wie die Karte darüber [§C27].
const _spKarteMemo = new WeakMap();
function _spKarteDerPartie(mid){
  const l = getStoriesCache();
  let m = _spKarteMemo.get(l);
  if(!m){
    m = new Map();
    l.forEach(s => { const d = s.dataRef || {};
      if(d.matchId && (d.type === 'spiel' || (d.type === 'sammel' && d.quelle === 'spiel'))) m.set(d.matchId, s); });
    _spKarteMemo.set(l, m);
  }
  return m.get(mid) || null;
}
// Die Tafel der Runde ist eine Tabelle: eine Zeile je Spieler, der Name in
// der breiten Spalte. In vier Spalten nebeneinander hatte jeder Name ein
// Viertel der Karte.
function _spRundeTafel(sp){
  if(!sp || sp.length < 2) return '';
  const allein = sp[0].w > sp[1].w;
  const maxE = Math.max(8, ...sp.map(x => Math.abs(x.e)));
  return `<div class="sp-rd-tafel">${sp.map((x, i) => `<div class="sp-rd-sp${i === 0 && allein ? ' erst' : ''}" style="--i:${i}">${_spChip(x.id)}`
    + `<span class="sp-rd-m"><span class="sp-rd-n">${_spNb(x.id)}</span>`
    + `<i class="sp-rd-e ${x.e >= 0 ? 'g' : 'r'}"><u style="width:${(Math.abs(x.e) / maxE * 100).toFixed(0)}%"></u></i></span>`
    + `<span class="sp-rd-wl num">${_spZahl(x.w)}:${_spZahl(x.l)}</span>`
    + `<em class="num ${x.e >= 0 ? 'g' : 'r'}">${_spVz(x.e)}</em></div>`).join('')}</div>`;
}
// Eine Partie der Runde in einer Zeile: Uhrzeit, Paarung, Stand und ihr
// Anlass. Im Blatt öffnet die Zeile das Blatt der Partie.
function _spRundeZeile(mid, i, imBlatt){
  const m = _spMatch(mid);
  if(!m) return '';
  const aw = m.winner === 'A';
  const t = (ids, w) => `<span class="sp-rd-t${w ? ' w' : ''}">${_spChips(ids)}</span>`;
  let an = '';
  try { const k = _spKarteDerPartie(mid); an = k ? _spAnlass(k).key : ''; } catch(e){ an = ''; }
  const a = SP_ANLASS[an];
  return `<div class="sp-rd-p" style="--i:${i}"${imBlatt ? ` data-mid="${esc(mid)}"` : ''}><span class="sp-rd-u num">${datumFmt(mts(m), 'uhr')}</span>${t(_spTeam(m, 'A'), aw)}`
    + `<b class="num">${_spStand({sa:m.score_a, sb:m.score_b, aw})}</b>${t(_spTeam(m, 'B'), !aw)}`
    + (a && a.kurz ? `<span class="sp-rd-a">${svgI(a.ic)}<span>${esc(a.kurz)}</span></span>` : '<span></span>')
    + `</div>`;
}
// Die Karte ist eine ZUSAMMENFASSUNG. Sie trug die Tabelle, die Schlagzeile
// und darunter jede Partie als Zeile mit vier Wappen — und genau diese
// Partien stehen direkt darunter als eigene Karten: wer scrollte, las jedes
// Spiel zweimal. Jetzt steht die Tabelle als eine Reihe aus vier Feldern, und
// die Partien nur noch als Streifen aus Uhrzeit und Stand — die Wappen und den
// Anlass trägt jede Partie auf ihrer eigenen Karte. Eine Kennzeile in
// Kleinschrift über der Schlagzeile („Zusammenfassung von 4 Partien am Stück,
// nur …") ist wieder weg: sie wiederholte, was Rubrik, Satz und die vier
// Felder schon sagen, und las sich als Fußnote vor der Überschrift.
// Die Fläche ist leiser und ohne Schein: die Karte erzählt nichts Neues,
// sie bündelt. Das Blatt zeigt alles.
// Die Tabelle der Runde in einer Reihe: vier Felder, der Sieger vorn. Ein
// Name steht nur, wenn er in ein Viertel der Breite passt [§C33]; sonst
// tragen die Wappen die Initialen, und das Blatt nennt alle vier.
function _spRundeKurz(sp){
  if(!sp || sp.length < 2) return '';
  const allein = sp[0].w > sp[1].w;
  const namen = _spPasst(sp.map(x => x.id), 9);
  return `<div class="sp-rq">${sp.map((x, i) => `<div class="sp-rq-f${i === 0 && allein ? ' erst' : ''}" style="--i:${i}">`
    + `${_spChip(x.id)}${namen ? `<span class="sp-rq-n">${esc(_spName(x.id))}</span>` : ''}`
    + `<span class="sp-rq-wl num">${_spZahl(x.w)}:${_spZahl(x.l)}</span>`
    + `<em class="num ${x.e >= 0 ? 'g' : 'r'}">${_spVz(x.e)}</em></div>`).join('')}</div>`;
}
function _spRundeStreifen(ids){
  return `<div class="sp-rs">${ids.map((mid, i) => {
    const m = _spMatch(mid);
    if(!m) return '';
    const hoch = Math.max(m.score_a, m.score_b), tief = Math.min(m.score_a, m.score_b);
    return `<span class="sp-rs-z" style="--i:${i}"><i class="num">${datumFmt(mts(m), 'uhr')}</i><b class="num">${_spZahl(hoch)}:${_spZahl(tief)}</b></span>`;
  }).join('')}<i class="sz-r r-streif" style="--rd:.4s"></i></div>`;
}
function _newsRundeHtml(s, isRead){
  const d = s.dataRef || {};
  const ps = d.matchIds || [];
  return `<div class="nf-card nf-s-spiel nf-runde nfc-${esc(s.cat || 'fun')}${isRead ? ' read' : ''}" data-sid="${esc(s.id)}">
    <div class="nf-top"><span class="nf-rub"><i>${svgI('users')}</i><b>Die Runde</b></span>
      <span class="nf-when">${esc(_newsUhrzeit(s.when))}${isRead ? '' : '<span class="nf-dot"></span>'}</span></div>
    <div class="nf-gr"><div class="nf-gr-r"><div class="nf-h">${esc(s.title)}</div><div class="nf-d">${_newsBetont(s.desc || '')}</div></div>
      <span class="nf-chev">${svgI('chevron')}</span></div>
    ${_spRundeKurz(d.spieler || [])}${_spRundeStreifen(ps)}</div>`;
}
// Das Blatt der Runde: die Tabelle, wer mit wem an welcher Stange stand, und
// jede Partie mit ihrer Uhrzeit. Die Aufstellung ist eine Matrix — eine
// Spalte je Partie, eine Zeile je Spieler —, in Blöcken zu acht:
// dreiundzwanzig Spalten wären auf einem Telefon Striche.
function _newsRundeBlatt(s){
  const d = s.dataRef || {};
  const ps = (d.matchIds || []).map(_spMatch).filter(Boolean);
  const ids = (d.spieler || []).map(x => x.id);
  if(!ps.length || !ids.length) return '';
  const rolle = (m, id) => m[(m.a1 === id ? 'a1' : m.a2 === id ? 'a2' : m.b1 === id ? 'b1' : 'b2') + '_pos'];
  const bloecke = [];
  for(let i = 0; i < ps.length; i += 8) bloecke.push(ps.slice(i, i + 8));
  const matrix = bloecke.map(bl => `<div class="sp-rm" style="--n:${bl.length}">`
    + `<span></span>${bl.map(m => `<span class="sp-rm-u num">${datumFmt(mts(m), 'uhr')}</span>`).join('')}`
    + ids.map(id => `${_spChip(id)}${bl.map(m => {
        const w = _spGew(m, id), r = rolle(m, id);
        return `<span class="sp-rm-z ${w ? 'w' : 'l'}">${r === 'def' ? 'A' : r === 'atk' ? 'S' : ''}</span>`;
      }).join('')}`).join('') + `</div>`).join('');
  // Die Zeilen stehen in derselben Folge wie die Tabelle darüber, mit
  // Gesicht. Eine Legende („Von oben nach unten: … S steht für Sturm, A für
  // Abwehr, grün für gewonnen …") erklärte die Zeichnung, statt sie zu zeigen.
  return `<div class="nd-section">Die Tabelle der Runde</div>${_spRundeTafel(d.spieler)}`
    + `<div class="nd-section">Wer mit wem</div><div class="sp-rms">${matrix}</div>`
    + `<div class="nd-section">Die Partien</div><div class="sp-rd-ps nd-rd">${(d.matchIds || []).map((mid, i) => _spRundeZeile(mid, i, true)).join('')}</div>`;
}
