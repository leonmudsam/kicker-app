// ╔═══ §11.6f ─── DIE EHRUNG ──────────────────────────────────────────╗
//     Welche Auszeichnungen in einem Zeitraum verdient wurden, von wem, und
//     was jede davon genau diesem Spieler an Prestige bringt. Eine
//     Auszeichnung stand bisher nur an ihrer Partie, und gewöhnliche nur an
//     runden Marken (die fünfte, die zehnte): wer an einem Nachmittag elf
//     holte, erfuhr von zwei. Was sie fürs Prestige wert waren, stand
//     nirgends — die Ewige Tafel zählt Rekorde und Chroniken, nicht
//     Auszeichnungen.
//
//     Tag, Woche und Monat haben je eine Ehrung, eine knappe Karte direkt
//     unter der Karte ihres Zeitraums: der Tag um 23:59 unter seinem Spieler
//     des Tages (`_ehrungDesTages`, `tagesehrung_<Tag>`), die Woche unter
//     der Wochenkarte, der Monat unter seinem Rückblick
//     (`_newsZeitraumEhrungen`). Der Tag stand als Teil der Karte seines
//     Spielers des Tages, mit einer Zeile je Geehrtem, und machte sie höher
//     als einen Bildschirm. Es gab auch eine eigene Ehrung je Runde, zwei
//     Stunden nach ihrer letzten Partie: an einem Spieltag standen so bis zu
//     drei Ehrungen und der Spieler des Tages untereinander, jede mit einem
//     Teil des Tages. Enden zwei Zeiträume zugleich, steht nur die größere
//     Ehrung (`_ehrungGroessere`).
//
//     Der Wert je Auszeichnung ist ihr Teilwert beim wievielten Mal
//     (`auszeichnungsTeilwert`): das erste und zweite Mal voll, danach eine
//     Stufe weniger [§C34]. Gezählt wird für Tag, Woche und Monat dasselbe:
//     der Unterschied zweier Prestige-Stände an den Grenzen des Zeitraums
//     (`rcpLaufbahnDaten`) [§C27].
// ╚══════════════════════════════════════════════════════════════════════╝

// Die Geehrten in ihrer Reihenfolge: je Spieler seine Posten (`{id, name,
// ic, klasse, mal, bis, p}`), die seltenste Klasse zuerst, darin der höchste
// Wert; die Spieler nach ihrer Summe. Für die Karte einer Runde, eines
// Zeitraums und die Zeilen unter dem Spieler des Tages dieselbe Ordnung.
const EH_ORD = {legendary:0, rare:1, common:2};
function _ehrungSpieler(roh){
  const r1 = x => Math.round(x * 10) / 10;
  return (roh || []).filter(j => j && j.summe > 0).map(j => ({pid:j.pid, summe:r1(j.summe),
    posten:j.posten.map(q => Object.assign({}, q, {p:r1(q.p)}))
      .sort((a, b) => (EH_ORD[a.klasse] - EH_ORD[b.klasse]) || (b.p - a.p) || a.name.localeCompare(b.name, 'de'))}))
    .sort((a, b) => (b.summe - a.summe) || pname(a.pid).localeCompare(pname(b.pid), 'de'));
}

// Die Auszeichnung, die der Satz einer Ehrung nennt: die seltenste Klasse,
// darin der höchste Wert. Eine Ehrung von Tag, Woche oder Monat steht unter
// der Karte, deren Schlagzeile der Spieler des Tages, der Woche oder das
// Podest ist: „Henry holt ‚Player of the Week' zum ersten Mal" sagte, was
// die Karte darüber schon sagte. Eine gewöhnliche nennt er nicht, die steht
// an ihrer Partie, und keine, die eine kleinere Ehrung im Zeitraum schon
// nannte (`genannt`, als `Spieler|Auszeichnung`): „Julian holt ‚Mauer' zum
// 2. Mal" stand so unter dem Tag und noch einmal unter seiner Woche. Bleibt
// nichts, nennt der Satz, wer das meiste Prestige holte (null). Die Ehrung
// einer Runde (gespeicherte Karten ohne `periode`) nennt das Wertvollste.
function _ehrungSatzSpitze(spieler, ref, genannt){
  const zeitraum = !!(ref && ref.periode);
  let top = null;
  spieler.forEach(x => x.posten.forEach(q => {
    if(zeitraum && (EHRUNG_KOPF.has(q.id) || q.klasse === 'common' || (genannt && genannt.has(x.pid + '|' + q.id)))) return;
    if(!top || EH_ORD[q.klasse] < EH_ORD[top.q.klasse] || (q.klasse === top.q.klasse && q.p > top.q.p))
      top = {pid:x.pid, q};
  }));
  return top;
}

// Die Karte aus den Geehrten. `ref` trägt, woher sie kommen — `ab` und
// `bis` einer Runde oder `periode` mit Woche oder Monat (nicht `schluss`:
// so heißt bei der Zeichen-Karte der Schluss, der sie auslöste).
function _ehrungKarte(roh, id, T, ref, o){
  const nm = pid => pname(pid);
  const spieler = _ehrungSpieler(roh);
  if(!spieler.length) return null;
  const zahl = spieler.reduce((n, x) => n + x.posten.reduce((m, q) => m + q.mal, 0), 0);
  const gesamt = Math.round(spieler.reduce((n, x) => n + x.summe, 0));
  // Ein Monat ehrt bis zu zwölf: „256 Auszeichnungen für Leon, Leo, Maxi,
  // Julian, Stefan …" wäre eine Zeile Namen, die die Säulen darüber schon
  // zeigen. Ab vier steht die Zahl.
  const wer = ref && ref.periode && spieler.length > 3 ? spieler.length + ' Spieler' : _namenKurz(spieler.map(x => nm(x.pid)));
  const title = (zahl === 1 ? 'Eine Auszeichnung' : zahl + ' Auszeichnungen') + ' für ' + wer;
  // Der Satz nennt die wertvollste Auszeichnung der Runde: die seltenste
  // Klasse, darin der höchste Wert. Die Summe nannte er nur, wenn nichts
  // Seltenes dabei war — und dieselbe Zahl stand im Fuß der Karte, je
  // Klasse. Ohne Doppelpunkt: das Blatt kürzt einen Satz mit Etikett auf
  // seinen Rest (`_ndLead`), und „Darunter eine seltene: …" stand dort als
  // Satzrest ohne Verb.
  // Ohne Klasse als Nachsatz: „…zum 17. Mal, eine seltene Auszeichnung."
  // hängte an den Satz, was der Fuß der Karte je Klasse schon zeigt.
  // Das wievielte Mal ab dem zweiten als Ziffer, wie im Blatt darunter;
  // „zum 1. Mal" las sich wie eine Zählung, das erste Mal ist ein Ereignis.
  // Eine Zahl an Prestige nennt der Satz nicht, die steht bei den Klassen.
  // Ohne „dabei": „Leon holt dabei ‚Player of the Day‘" verwies auf die
  // Schlagzeile davor und las sich allein im Blatt wie ein halber Satz.
  // Eine einmalige Auszeichnung wird freigeschaltet, nicht zum ersten Mal
  // geholt: ein zweites Mal gibt es nicht [allgemein].
  const top = _ehrungSatzSpitze(spieler, ref, o && o.genannt);
  const desc = !top ? `Das meiste Prestige ${({tag:'des Tages', woche:'der Woche', monat:'des Monats'})[ref.periode]} holt ${nm(spieler[0].pid)}.`
    : badgeEinmalig(top.q.id) ? `${nm(top.pid)} schaltet „${top.q.name}“ frei.`
    : `${nm(top.pid)} holt „${top.q.name}“ zum ${top.q.bis === 1 ? 'ersten' : top.q.bis + '.'} Mal.`;
  return {
    id, cat:'badge', ic:'medal', when:new Date(T),
    prio:STORY_PRIO.ehrung, title, desc,
    dataRef:Object.assign({type:'ehrung', playerIds:spieler.map(x => x.pid), spieler, zahl, gesamt}, ref)
  };
}

// ── Was ein Schluss vergibt ─────────────────────────────────────────
// Manche Auszeichnung entsteht ohne Partie: mit dem Schluss des Tages um
// 23:59 der Spieler des Tages und, was den ganzen Tag beschreibt
// (Unschlagbar, Comeback-Tag), dazu Allwetter, Tag der Götter und der
// Award-Sammler, die an ihm hängen; mit dem Schluss der Woche am Montag um
// 00:00 der Spieler der Woche und wieder der Award-Sammler; mit dem Schluss
// des Monats Meister, Vize-Meister, Team der Saison und Untouchable.
// Welche Auszeichnung welcher Schluss vergeben kann, steht hier fest;
// `tests/ambient` rechnet an allen Schlüssen der echten Partien nach, dass
// keine fehlt. Über alle Auszeichnungen zu zählen kostete je Schluss das
// Zehnfache. Eine Schattenseite bringt kein Prestige und steht in keiner
// Ehrung (Schwarzer Tag, Zusammenbruch).
const EHRUNG_SCHLUSS = {
  tag:['potd', 'unbeatable', 'godly_streak', 'allwetter', 'comeback_day', 'award_collector'],
  woche:['potw', 'award_collector'],
  monat:['champion', 'vice_champion', 'team_of_season', 'untouchable']
};
// Was die Karte des Schlusses selbst als Schlagzeile trägt: der Spieler des
// Tages, der Woche, das Podest des Monats. Eine legendäre Auszeichnung
// daneben, die der Schluss vergab, steht als hervorgehobene Zeile unter
// „Am Ende …" [§C33] — sie hat sonst keine eigene; die Schlagzeile nicht,
// sie steht schon oben.
const EHRUNG_KOPF = new Set(['potd', 'potw', 'champion', 'vice_champion', 'team_of_season']);

// ── Was der Schluss Legendäres vergab ───────────────────────────────
// Was der Schluss eines Tages (`art` 'tag', `ms` 23:59), einer Woche
// ('woche', `ms` Montag 00:00, mit dem Schluss ihres Sonntags, den sie
// trägt) oder eines Monats ('monat', `ms` seine letzte Millisekunde, mit dem
// Schluss seines letzten Tages und, endet er an einem Sonntag, dem seiner
// letzten Woche) an legendären Auszeichnungen vergab, die nicht seine
// Schlagzeile sind: je Spieler und Auszeichnung ein Posten. Er steht als
// hervorgehobene Zeile unter „Am Ende …" der Ehrung (`_ehrungSchlussZeilen`).
// Vorher machte er die ganze Ehrung zum Breaking: ein roter Balken über
// zwanzig Auszeichnungen, von denen eine der Grund war, und der Grund stand
// klein darunter. Eine legendäre aus einer Partie hat ihre Partie-Karte und
// steht hier nicht: gemessen am 28.10. stand „Absoluter Sieger" um 16:11 an
// der Partie und um 23:59 noch einmal, weil jede legendäre des ganzen Tages
// gefragt wurde. Je Datenstand und Schluss gemerkt: jede Ehrung im Feed
// fragt bei jedem Zeichnen.
const _ehrungGrundMemo = new WeakMap();
function _ehrungSchlussLegendaer(art, ms){
  let m = _ehrungGrundMemo.get(matches);
  if(!m || m.pl !== players){ m = {pl:players, je:new Map()}; _ehrungGrundMemo.set(matches, m); }
  const k = art + '|' + ms;
  if(m.je.has(k)) return m.je.get(k);
  let sp = [];
  try {
    if(art === 'tag') sp = _ehrungTagesSchluss(ms);
    else if(art === 'monat'){
      const tag = new Date(ms); tag.setHours(23, 59, 0, 0);
      sp = _ehrungSpieler(_ehrungSchlussPosten(ms, EHRUNG_SCHLUSS.monat)).concat(_ehrungTagesSchluss(tag.getTime()));
      if(tag.getDay() === 0) sp = sp.concat(_ehrungSpieler(_ehrungSchlussPosten(ms + 1, EHRUNG_SCHLUSS.woche)));
    } else { const so = new Date(ms - 1); so.setHours(23, 59, 0, 0);
      sp = _ehrungSpieler(_ehrungSchlussPosten(ms, EHRUNG_SCHLUSS.woche)).concat(_ehrungTagesSchluss(so.getTime())); }
  } catch(e){ sp = []; }
  const l = [];
  sp.forEach(x => (x.posten || []).forEach(q => {
    if(q.klasse === 'legendary' && !EHRUNG_KOPF.has(q.id)) l.push({pid:x.pid, id:q.id, name:q.name, ic:q.ic, bis:q.bis}); }));
  m.je.set(k, l);
  return l;
}
// Wer was holt und zum wievielten Mal, als Zeile: „Julian holt
// „Award-Sammler“ zum ersten Mal". Eine einmalige Auszeichnung
// (`badgeEinmalig`) ist freigeschaltet, nicht „zum ersten Mal" geholt. Die
// Klasse sagt die Marke daneben, nicht der Satz.
function _ehrungLegMal(q){
  const n = q.bis;
  return badgeEinmalig(q.id) ? '' : n === 1 ? ' zum ersten Mal' : n > 1 ? ` zum ${n}.\u00a0Mal` : '';
}
// Holen zwei dieselbe zum selben Mal, ist es eine Zeile mit beiden Namen:
// am Ende des Juli standen „Leon holt „Untouchable“ zum ersten Mal" und
// „Martin holt „Untouchable“ zum ersten Mal" untereinander, dieselbe Nachricht
// zweimal.
const _ehrungLegText = q => { const w = q.wer || [q.pid];
  return `${_namenKurz(w.map(pname))} ${w.length > 1 ? 'holen' : 'holt'} „${q.name}“${_ehrungLegMal(q)}`; };
// Der Schluss, den eine Ehrung trägt: der Tag einer Ehrung des Tages, der
// Montag nach einer Woche, die letzte Millisekunde eines Monats.
function _ehrungSchlussVon(s){
  const d = (s && s.dataRef) || {};
  if(d.periode === 'tag' && d.tag){ const t = new Date(d.tag + 'T00:00:00'); t.setHours(23, 59, 0, 0); return {art:'tag', ms:t.getTime()}; }
  if(d.periode === 'woche' && d.bis) return {art:'woche', ms:Number(d.bis) + 1};
  if(d.periode === 'monat' && d.sid) return {art:'monat', ms:seasonEnd(d.sid).getTime()};
  return null;
}
// Die Zeilen unter „Am Ende …" einer Ehrung: die legendären Auszeichnungen
// ihres Schlusses, dann, was der Schluss des Tages an Tafel und Leiter
// änderte (`tagesschluss`) und der der Woche am Zeichen (`wochenschluss`).
// Eine gespeicherte Ehrung von Tag oder Woche, die
// beim Speichern keine legendäre ihres Schlusses fand (`breaking` false),
// rechnet nicht nach: sonst zählte jede Ehrung im Feed bei jedem Zeichnen
// sechs Auszeichnungen für alle Spieler zweimal.
function _ehrungSchlussZeilen(s){
  const d = (s && s.dataRef) || {};
  const ts = (Array.isArray(d.tagesschluss) ? d.tagesschluss : [])
    .concat(Array.isArray(d.wochenschluss) ? d.wochenschluss : []);
  const sch = d.type === 'ehrung' && !(d.breaking === false && d.periode !== 'monat') ? _ehrungSchlussVon(s) : null;
  const leg = sch ? _ehrungSchlussLegendaer(sch.art, sch.ms) : [];
  const gruppen = [];
  leg.forEach(q => { const g = gruppen.find(x => x.id === q.id && x.bis === q.bis);
    if(g) g.wer.push(q.pid); else gruppen.push(Object.assign({}, q, {wer:[q.pid]})); });
  return gruppen.map(q => ({art:'auszeichnung', id:q.id, name:q.name, ic:q.ic, fall:'legendaer', hoch:true,
    wer:q.wer, namen:_namenKurz(q.wer.map(pname)), bis:q.bis, text:_ehrungLegText(q)})).concat(ts);
}
// Was in diesen Zeilen hervorsticht, mit einem kleinen Lichtlauf statt eines
// Breaking für die ganze Karte: eine legendäre Auszeichnung des Schlusses
// (Gold) und die erste volle Stufe des Insigniums (Violett, wie
// `_insErstStufe`). Matti stieg so am Ende eines Tages auf den Zierkranz,
// und die Zeile stand grau zwischen einem Ausbau und einem Gleichziehen.
const _ehrungZeileHoch = x => !!x && (x.hoch === true || (x.art === 'insignium' && x.fall === 'auf' && !x.wieder));

// Gezählt wird mit der Auszeichnung selbst (`count` mit Schnitt), eine
// Millisekunde vor dem Schluss gegen den Schluss: was dazwischen dazukam,
// hat er gebracht. Ein Zeitraum: wer darin stand, steht darin [§C40].
// Gebraucht für die Zeilen unter „Am Ende …" (was vergab der Schluss selbst) und für die Woche,
// die die Titel des Monats abzieht (`rcpWocheLaufbahn`).
function _ehrungSchlussPosten(schlussMs, ids){
  const vor = schlussMs - 1, msA = _partienBis(vor), msB = _partienBis(schlussMs);
  const je = {};
  BADGES.forEach(b => {
    if(!ids.includes(b.id)) return;
    const klasse = rarityOf(b.id);
    (players || []).forEach(p => {
      if(!sichtbar(p)) return;
      let a = 0, n = 0;
      try { a = b.count(p.id, msA, vor) || 0; n = b.count(p.id, msB, schlussMs) || 0; } catch(e){ return; }
      if(!(n > a)) return;
      let wert = 0, mal = 0;
      for(let i = a + 1; i <= n; i++){ wert += auszeichnungsTeilwert(b.id, i); mal++; }
      if(!(wert > 0)) return;
      const j = je[p.id] || (je[p.id] = {pid:p.id, summe:0, posten:[]});
      j.posten.push({id:b.id, name:b.name, ic:b.ic, klasse, mal, bis:n, p:wert});
      j.summe += wert;
    });
  });
  return Object.values(je);
}
// Die Geehrten aus einem Paar von Prestige-Ständen (`rcpLaufbahnDaten`):
// je Spieler die Posten seiner Auszeichnungen und ihre Summe.
const _ehrungAusLaufbahn = daten => (daten || []).map(x => ({pid:x.pid,
  summe:x.posten.reduce((n, q) => n + q.p, 0), posten:x.posten}));

// Mehrere Ehrungen zu einer: je Spieler und Auszeichnung die Male und der
// Wert zusammen, das wievielte Mal das höchste. Für gespeicherte Ehrungen,
// die zusammen den Tag ergeben (`_consolidateStories`).
function _ehrungVereint(listen){
  const je = {};
  (listen || []).forEach(l => (l || []).forEach(x => {
    if(!x || !x.pid) return;
    const j = je[x.pid] || (je[x.pid] = {});
    (x.posten || []).forEach(q => {
      const a = j[q.id] || (j[q.id] = Object.assign({}, q, {mal:0, bis:0, p:0}));
      a.mal += q.mal || 0; a.bis = Math.max(a.bis, q.bis || 0); a.p += q.p || 0;
    });
  }));
  return _ehrungSpieler(Object.keys(je).map(pid => { const posten = Object.values(je[pid]);
    return {pid, summe:posten.reduce((n, q) => n + q.p, 0), posten}; }));
}

// ── Die größere Ehrung trägt den Tag ──────────────────────────────────
// Endet mit einem Spieltag auch eine Woche (am Sonntag) oder ein Monat (an
// seinem letzten Tag), enden sie in derselben Nacht: der Spieler des Tages
// und die Woche um 23:59, der Rückblick des Monats um 00:00. Mit je einer
// Ehrung standen dort zwei oder drei untereinander, und die kleinere stand
// ganz in der größeren — die Woche zählt ihren Sonntag, der Monat seinen
// letzten Tag und, endet er an einem Sonntag, seine letzte Woche bis zu
// ihrem Schluss (`rcpMonatGrenzen`). Es steht nur die größte: der Spieler
// des Tages bleibt, ohne Ehrung, ein Tag ohne ihn hat keine Karte, und die
// Woche, die mit dem Monat endet, hat keine eigene Ehrung. 'monat', 'woche'
// oder '' für einen Tag (irgendeine Zeit in ihm).
// Die Woche trägt ihren Sonntag nur, wenn sie eine eigene Ehrung hat, also
// zwei Spieltage (`_gewerteteWochen`): sonst verlöre ein Sonntag, der der
// einzige Spieltag seiner Woche war, seine Ehrung an eine, die es nicht gibt.
function _ehrungGroessere(tagMs){
  if(tagKey(seasonEnd(seasonOf(tagMs).id).getTime()) === tagKey(tagMs)) return 'monat';
  return new Date(tagMs).getDay() === 0 && _gewerteteWochen(matches || []).has(_wochenKey(tagMs)) ? 'woche' : '';
}

// ── Die Ehrung eines Tages ────────────────────────────────────────────
// Alles, was an einem Tag geholt wurde: aus seinen Partien und mit seinem
// Schluss um 23:59, zwischen den Grenzen des Tages (`_storyTagGrenzen`).
// Er beginnt nach dem Schluss der Woche und endet vor dem des Monats: was
// diese vergeben, steht in ihrer eigenen Ehrung. Ob sie gezeigt wird,
// entscheidet `_ehrungGroessere`.
function _ehrungDesTages(tagMs){
  const g = _storyTagGrenzen(tagMs);
  if(!g) return [];
  return _ehrungSpieler(_ehrungAusLaufbahn(rcpLaufbahnDaten(g.vorMs + 1, g.nachMs)));
}
// Was der Schluss des Tages allein vergab: seine legendären stehen
// hervorgehoben unter „Am Ende des Tages". Die legendären Auszeichnungen aus
// den Partien haben ihre Zeile an der Partie und stünden sonst an jedem Tag
// mit einem „Absoluten Sieger" zweimal da.
function _ehrungTagesSchluss(rep){
  return _ehrungSpieler(_ehrungSchlussPosten(rep, EHRUNG_SCHLUSS.tag));
}

// Was die Ehrungen der Tage und, mit `mitWochen`, der Wochen zwischen `von`
// und `bis` als Satz nannten (`_ehrungSatzSpitze`), als
// `Spieler|Auszeichnung`. Ein Tag oder eine Woche, die eine größere Ehrung
// trägt (`_ehrungGroessere`), hat keine eigene und nennt nichts.
function _ehrungGenannt(von, bis, mitWochen){
  const g = new Set(), tage = new Set(), wochen = new Set();
  (matches || []).forEach(m => {
    const t = mts(m);
    if(t < von || t > bis) return;
    tage.add(tagKey(t));
    if(mitWochen) wochen.add(wochenBeginn(new Date(t)).getTime());
  });
  const nimm = (sp, periode, genannt) => {
    const top = _ehrungSatzSpitze(sp, {periode}, genannt);
    if(top) g.add(top.pid + '|' + top.q.id);
  };
  tage.forEach(k => {
    const ms = new Date(k + 'T12:00:00').getTime();
    if(!_ehrungGroessere(ms)) nimm(_ehrungDesTages(ms), 'tag');
  });
  wochen.forEach(ab => {
    const ende = new Date(ab); ende.setDate(ende.getDate() + 7);
    const S = ende.getTime();
    if(S - 1 > bis || _ehrungGroessere(S - 1) === 'monat' || !_gewerteteWochen(matches || []).has(_wochenKey(ab))) return;
    nimm(_ehrungSpieler(_ehrungAusLaufbahn(rcpWocheLaufbahn(ab, S - 1))), 'woche', _ehrungGenannt(ab, S - 1, false));
  });
  return g;
}

// ── Die Ehrung einer Woche und eines Monats ────────────────────────────
// Alle Auszeichnungen des Zeitraums, aus denselben zwei Ständen wie die
// Säulen seines Rückblicks (`rcpLaufbahnDaten`, `rcpWocheLaufbahn`) [§C27]:
// die Karte heißt „Geholt im Oktober 2026", also gehört alles hinein, was
// im Oktober geholt wurde, nicht nur, was die letzte Millisekunde vergab.
// Nur das zeigte die Ehrung des Schlusses, und neben dem Rückblick, der 256
// Auszeichnungen zählte, standen dort vier.
//
// Sie steht direkt unter der Karte ihres Zeitraums, zur selben Zeit: die
// Woche am Sonntag um 23:59:05 unter der Wochenkarte, der Monat am Ersten
// um 00:00 unter seinem Rückblick. Bei gleicher Zeit steht die wichtigere
// oben (`_storyFolge`). Vorher stand die Ehrung des Monats um 00:01 über
// dem Rückblick und die der Woche um 23:57 unter dem Spieler des Sonntags.
//
// Was der Schluss selbst an legendären Auszeichnungen vergab, die keine
// Schlagzeile sind (der Award-Sammler am Montag), steht hervorgehoben unter
// „Am Ende der Woche" (`_ehrungSchlussZeilen`), dazu, wen er am Zeichen
// weiterbrachte (`wochenschluss`); die legendären aus Partien haben ihre
// eigene Karte. Die Woche trägt ihren Sonntag
// (`_ehrungGroessere`) und fragt deshalb auch, was dessen Schluss vergab.
// `breaking` heißt im gespeicherten Schnappschuss: der Schluss vergab eine
// solche (der Name stammt aus der Zeit, als sie die Karte zum Breaking
// machte); der Monat fragt immer selbst.
function _newsZeitraumEhrungen(nowMs){
  const out = [], seit = nowMs - NEWS_FENSTER_TAGE * 864e5;
  const wochen = new Set(), monate = new Set();
  const gespeichert = new Set((Array.isArray(_cache._stories) ? _cache._stories : []).map(x => x && x.id));
  (matches || []).forEach(m => {
    const t = mts(m);
    if(t > nowMs || t < seit - 31 * 864e5) return;
    wochen.add(wochenBeginn(new Date(t)).getTime());
    const s = seasonOf(m.created_at);
    if(s && s.id) monate.add(s.id);
  });
  wochen.forEach(ab => {
    const ende = new Date(ab); ende.setDate(ende.getDate() + 7);
    const S = ende.getTime();
    if(S > nowMs || S < seit || _ehrungGroessere(S - 1) === 'monat') return;
    // Eine Woche mit einem Spieltag ehrt nichts, was der Tag nicht schon
    // ehrte: ihr Schluss vergibt nur den Spieler der Woche, und den gibt es
    // erst ab zwei Spieltagen [§C31].
    if(!_gewerteteWochen(matches || []).has(_wochenKey(ab))) return;
    const id = 'ehrung_der_woche_' + tagKey(ab);
    // Was der Schluss am Zeichen änderte (`_wochenschlussZeichen`). Eine
    // gespeicherte Ehrung ändert sich nicht [§C33]: für sie werden die zwei
    // Stände nicht noch einmal geschnitten.
    const ws = gespeichert.has(id) ? [] : _wochenschlussZeichen(S);
    const st = _ehrungKarte(_ehrungAusLaufbahn(rcpWocheLaufbahn(ab, S - 1)), id, S - 60000 + 5000,
      Object.assign({periode:'woche', woche:tagKey(ab), von:ab, bis:S - 1, breaking:_ehrungSchlussLegendaer('woche', S).length > 0},
        ws.length ? {wochenschluss:ws} : {}), {genannt:_ehrungGenannt(ab, S - 1, false)});
    if(st) out.push(st);
  });
  monate.forEach(sid => {
    const S = seasonEnd(sid).getTime(), mg = rcpMonatGrenzen(sid);
    if(S + 1 > nowMs || S + 1 < seit) return;
    const st = _ehrungKarte(_ehrungAusLaufbahn(rcpLaufbahnDaten(mg.von, mg.bis)), 'ehrung_des_monats_' + sid, S + 1,
      {periode:'monat', sid, breaking:false}, {genannt:_ehrungGenannt(mg.von, mg.bis, true)});
    if(st) out.push(st);
  });
  return out.sort((a, b) => a.when - b.when);
}

// Der Ton einer Klasse, wie überall: Gold legendär, Violett selten, Grün
// gewöhnlich [§C25].
function _ehrungTon(k){ return k === 'legendary' ? 'gold' : k === 'rare' ? 'viol' : 'gruen'; }
const EH_KLASSEN = [['legendary', 'legendär'], ['rare', 'selten'], ['common', 'gewöhnlich']];
const _ehZahl = v => komma(Math.round(v * 10) / 10).replace(',0', '');

// ── Die Säulen ──────────────────────────────────────────────────────
// Je Geehrtem eine Säule, wie im Säulenbild eines Spieltags: unten sein
// Wappen, Insignium und Gesicht wie in der Rangliste [§C27], darüber die Säule, so hoch wie das Prestige seiner Auszeichnungen
// gegen den, der am meisten bekam, darauf die Zahl und die Zeichenkachel
// seiner wertvollsten Auszeichnung [§C27]. Die Säule ist aus den
// Auszeichnungen gestapelt, die Seltenste oben, in der Farbe ihrer Klasse
// [§C25]: jede seltene und legendäre ein eigenes Stück, die gewöhnlichen
// zusammen eins — man sieht, woher das Prestige kommt, ohne eine Zahl je
// Auszeichnung. Auf der Karte stand vorher das Prestige je Spieler in Chips
// wie auf der Ewigen Tafel: dieselbe Form für eine andere Zahl las sich als
// dieselbe Nachricht. Ein Entwurf hängte Bänder mit Medaillen darunter —
// eine Zeichnung, die es sonst nirgends in der App gibt.
// `gross` ist das Blatt: dort steht der Name unter dem Gesicht. `o.still`
// lässt das Lauflicht der legendären weg: im Rückblick stehen Säulen,
// Podest und Wappen untereinander, und ein Licht je Säule wäre dort
// Schimmer ohne Aussage.
function _ehrungSaeulen(sp, gross, o){
  o = o || {};
  const pm = pmap();
  const da = sp.filter(x => pm[x.pid] && x.summe > 0);
  if(!da.length) return '';
  // Ein Wappen braucht 48 px, darunter bleibt nur das Gesicht
  // (`insAvWrap`). Die Karte ist im Feed bei 360 px nur 287 px breit: in
  // einer Reihe stehen höchstens fünf, im Blatt mit den Namen darunter vier;
  // wer mehr ehrt, teilt die Säulen auf gleich lange Reihen, die vorderen
  // für die mit dem meisten Prestige. Auf schmaleren Telefonen werden die
  // Wappen über die Breite der Bühne kleiner (`--je`, CSS), statt dass eine
  // Säule allein in die nächste Reihe bricht. Vorher standen auf der Karte
  // nackte Gesichter von 30 px — ohne das Insignium, das sie überall sonst
  // tragen.
  const WAPPEN = gross ? 52 : 48, JE_REIHE = gross ? 4 : 5;
  const reihen = Math.ceil(da.length / JE_REIHE), breite = Math.ceil(da.length / reihen);
  // Gleich lang heißt: um höchstens eine Säule verschieden, die längeren
  // vorn. Ein Umbruch nach je `breite` Säulen ließ zehn Geehrte einer Woche
  // als 4 + 4 + 2 stehen und dreizehn als 4 + 4 + 4 + 1.
  const schnitt = new Set();
  for(let r = 0, n = 0; r < reihen - 1; r++){
    n += Math.floor(da.length / reihen) + (r < da.length % reihen ? 1 : 0);
    schnitt.add(n);
  }
  const H = gross ? 96 : 52, MIN = 6, max = Math.max(...da.map(x => x.summe));
  let gold = 0;
  const saeule = (x, i) => {
    const h = Math.max(MIN, Math.round(H * x.summe / max));
    const posten = (x.posten || []).filter(q => q.p > 0);
    const gewoehnlich = posten.filter(q => q.klasse === 'common');
    const stuecke = posten.filter(q => q.klasse !== 'common')
      .map(q => ({klasse:q.klasse, p:q.p, name:q.name}))
      .concat(gewoehnlich.length ? [{klasse:'common', p:gewoehnlich.reduce((n, q) => n + q.p, 0),
        name:gewoehnlich.length === 1 ? gewoehnlich[0].name : gewoehnlich.length + ' gewöhnliche'}] : [])
      .map(q => `<i class="${q.klasse}" style="flex-grow:${q.p}" title="${esc(q.name)}"></i>`).join('');
    // Die Kachel zeigt die wertvollste Auszeichnung: die seltenste Klasse,
    // darin der höchste Wert — die Posten sind schon so geordnet.
    const top = posten[0];
    return `<span class="eh-s" data-pid="${esc(x.pid)}" style="--i:${i}">`
      + `<span class="eh-s-z" title="${esc(top ? top.name : '')}"${top ? ` data-bp="${esc(top.id)}" data-bp-pid="${esc(x.pid)}"` : ''}>${top ? _ehrungKachel(top, o.still ? null : () => gold++, gross ? '' : 'k') : ''}</span>`
      + `<em class="eh-s-w num">+${_ehZahl(x.summe)}</em>`
      + `<span class="eh-saeule" style="height:${h}px">${stuecke}</span>`
      + `<span class="eh-s-av" title="${esc(pm[x.pid].name)}">${rcpAvHtml(x.pid, WAPPEN, {})}</span>`
      + (gross ? `<b class="eh-s-n">${esc(pm[x.pid].name)}</b>` : '')
      + `</span>`
      // Der Umbruch steht ausdrücklich da: von selbst bräche die Reihe erst
      // am Rand und ließe einen allein in der zweiten.
      + (schnitt.has(i + 1) ? '<span class="eh-umbruch" aria-hidden="true"></span>' : '');
  };
  return `<div class="eh-buehne${gross ? ' gross' : breite >= 5 ? ' voll' : ''}" style="--je:${breite}">${da.map(saeule).join('')}</div>`;
}

// Die Zeichenkachel einer Auszeichnung in der Farbe ihrer Klasse [§C27].
// Eine legendäre trägt das Lauflicht wie im Profil, versetzt von Kachel zu
// Kachel (`naechste` zählt die goldenen einer Ansicht), damit es durch die
// Reihe wandert, statt überall zugleich aufzublitzen. Klein (`k`) überall
// außer auf der Bühne des Blatts. Ohne `naechste` steht sie still.
function _ehrungKachel(q, naechste, groesse){
  const z = zkHtml(q.ic, groesse == null ? 'k' : groesse, _ehrungTon(q.klasse));
  return q.klasse === 'legendary' && naechste ? z.replace(/<\/span>$/, glanzBahn(1 + naechste() * .35) + '</span>') : z;
}

// Die Klassen einer Runde: wie viele Auszeichnungen jeder Klasse und was sie
// zusammen an Prestige brachten. Nur Klassen, die vorkommen.
function _ehrungKlassen(sp){
  const k = {};
  sp.forEach(x => (x.posten || []).forEach(q => {
    const z = k[q.klasse] || (k[q.klasse] = {n:0, p:0});
    z.n += q.mal; z.p += q.p;
  }));
  return EH_KLASSEN.filter(([id]) => k[id] && k[id].p > 0).map(([id, wort]) => ({id, wort, n:k[id].n, p:k[id].p}));
}
const _ehrungKlasseHtml = z => `<span class="eh-k ${z.id}"><i></i><b class="num">${z.n}</b> ${esc(z.wort)}`
  + ` <em class="num">+${_ehZahl(z.p)}</em></span>`;

// Woher die Auszeichnungen einer Ehrung kommen, auf der Karte und im Blatt
// dieselbe Angabe [§C27]. Die Karte trug nur die Uhrzeit, zu der sie
// entstand — zwei Stunden nach der letzten Partie —, und neben „18:04" las
// sich eine Runde von 13:44 bis 15:55 wie eine Ehrung für den Abend. Heute
// und gestern als Wort, weiter zurück das Datum; über Mitternacht steht der
// zweite Tag dabei. `ab` ist die erste Partie, aus der eine Auszeichnung der
// Runde stammt — eine, die erst am Tagesende vergeben wird, kann vom Vortag
// sein.
// Zwei Teile, die zusammen einen Satz ergeben: `vor` sagt, was der Zeitraum
// bedeutet, `wann` nennt ihn. „Partien vom 06.10., 15:12 bis 08.10., 15:10"
// allein sagte nicht, wozu die Zahlen gehören, und vier Ziffern mit
// Doppelpunkt hinter einem Datum lasen sich auch als Ergebnis. Hinter JEDER
// Uhrzeit steht „Uhr": mit einem „Uhr" nur am Ende stand „vom 19.10., 17:17
// bis gestern, 16:04 Uhr" da, und die erste Zahl las sich wieder nicht als
// Uhrzeit. Die Karte setzt beide Teile untereinander, das Blatt
// hintereinander. Innerhalb eines Endes nur feste Leerzeichen, damit der
// Zeitraum nur vor dem „bis" umbricht: umbrochen stand „15:55" allein in
// der zweiten Zeile, getrennt von seinem „bis".
// Die Ehrung einer Woche oder eines Monats nennt den Zeitraum, nicht seine
// Partien: „Geholt vom 19.10. bis 25.10.", „Geholt im Oktober 2026". Ohne
// „in der Woche": das sagt die Aufschrift darüber, und mit ihm brach der
// Zeitraum der Woche auch bei 360 px in eine zweite Zeile.
function _ehrungZeitraum(d){
  const jetzt = Date.now();
  const tag = t => tagKey(t) === tagKey(jetzt) ? 'heute'
    : tagKey(t) === gesternKey(jetzt) ? 'gestern' : datumFmt(t, 'tm');
  // Eine gespeicherte Ehrung eines Tages ohne Spieler des Tages, neben dem
  // sie aufgehen könnte (`_consolidateStories`): „Geholt am 22.10.".
  if(d && d.periode === 'tag' && d.tag){
    const w = tag(new Date(d.tag + 'T12:00:00').getTime());
    return /^\d/.test(w) ? {vor:'Geholt am', wann:w} : {vor:'Geholt', wann:w};
  }
  if(d && d.periode === 'woche' && d.von && d.bis)
    return {vor:'Geholt', wann:`vom\u00a0${datumFmt(d.von, 'tm')} bis\u00a0${datumFmt(d.bis, 'tm')}`};
  if(d && d.periode === 'monat' && d.sid) return {vor:'Geholt im', wann:seasonLabel(d.sid)};
  if(!d || !d.ab || !d.bis) return null;
  const von = t => { const w = tag(t); return (/^\d/.test(w) ? 'vom' : 'von') + '\u00a0' + w; };
  const uhr = t => '\u00a0' + datumFmt(t, 'uhr') + '\u00a0Uhr';
  if(d.ab === d.bis) return {vor:'Geholt in der Partie', wann:`${von(d.ab)},${uhr(d.ab)}`};
  return {vor:'Geholt in den Partien', wann:`${von(d.ab)},${uhr(d.ab)} bis`
    + (tagKey(d.ab) === tagKey(d.bis) ? '' : '\u00a0' + tag(d.bis) + ',') + uhr(d.bis)};
}

// Die Karte: die Säulen als Bühne, darunter die Schlagzeile und, leise,
// aus welchen Partien die Auszeichnungen stammen. Ein Satz nannte das
// Seltenste, und im Fuß stand, was jede Klasse gebracht hat — beides
// Zusatztext unter einem Bild, das die Säulen, ihre Zeichenkachel und ihr
// Prestige schon zeigt, wie bei der Insignium-Karte. Satz, Klassen und was
// jeder genau geholt hat, stehen im Blatt. Mit einer legendären
// Auszeichnung trägt die Karte den Schimmer des Seltenen, wie eine einzelne
// seltene Auszeichnung im Feed [§C25]; eine seltene allein reicht nicht,
// sie steht in fast jeder Ehrung.
function _newsEhrungHtml(s, isRead){
  const d = s.dataRef || {};
  const sp = Array.isArray(d.spieler) ? d.spieler : [];
  const zr = _ehrungZeitraum(d);
  if(d.periode) return _newsEhrungKompaktHtml(s, d, sp, zr, isRead);
  const glanz = sp.some(x => (x.posten || []).some(q => q.klasse === 'legendary'));
  return `<div class="nf-card nf-s-badge nf-ehrung nfc-badge${glanz ? ' nf-glanz' : ''}${isRead ? ' read' : ''}" data-sid="${esc(s.id)}"`
    + `${glanz ? ` style="--gv:${_newsGlanzVersatz(s.id)}s"` : ''}>
    ${_newsMotiv('badge', s)}
    <div class="nf-top"><span class="nf-rub"><i>${svgI('medal')}</i><b>DIE EHRUNG</b></span>
      <span class="nf-when">${svgI('clock')}${esc(_newsUhrzeit(s.when))}${isRead ? '' : '<span class="nf-dot"></span>'}</span></div>
    ${_ehrungSaeulen(sp, false)}
    <div class="nf-gr"><div class="nf-gr-r"><div class="nf-h">${esc(s.title)}</div>${zr ? `<div class="eh-zr"><span class="eh-zr-k">${esc(zr.vor)}</span> <span class="eh-zr-t">${esc(zr.wann)}</span></div>` : ''}</div>
      <span class="nf-chev">${svgI('chevron')}</span></div></div>`;
}

// ── Die Karte eines Tages, einer Woche, eines Monats: knapp ─────────────
// Sie steht direkt unter der Karte ihres Zeitraums und ist ein Teil von
// ihr: Schlagzeile und Zeitraum, eine Reihe Gesichter mit ihrem Prestige,
// die vorderen fünf, mehr als Zahl, und ein Balken, was jede Klasse
// brachte. Säulen, Namen und jede einzelne Auszeichnung stehen im Blatt.
// Mit den Säulen und Namen aller Geehrten war die Ehrung der Woche höher
// als ein Bildschirm (61 Auszeichnungen für sieben Spieler: zwei Reihen
// Wappen, darunter zwei Zeilen Klassen) und überschattete die Wochenkarte
// darüber. Tag, Woche und Monat in Gold wie die Karte über ihnen; der Tag
// ohne Spieler des Tages mit dem härtesten Tag darunter wie auf der Karte
// des Spielers des Tages [§C27].
const EH_KOMPAKT = 5;
// Wie die Ehrung eines Zeitraums heißt, mit ihrem Zeichen: auf der Karte
// und über ihrem Blatt derselbe Name [§C27].
const EH_ART = {monat:['crown', 'Ehrung des Monats'], woche:['weekKing', 'Ehrung der Woche'], tag:['dayKing', 'Ehrung des Tages']};
// Wie das Ende ihres Zeitraums heißt, über den Zeilen ihres Schlusses, auf
// der Karte und im Blatt: „Am Ende", nie „mit dem Schluss".
const EH_ENDE = {tag:'Am Ende des Tages', woche:'Am Ende der Woche', monat:'Am Ende des Monats'};
function _newsEhrungKompaktHtml(s, d, sp, zr, isRead){
  const pm = pmap(), klassen = _ehrungKlassen(sp);
  const da = sp.filter(x => x && pm[x.pid] && x.summe > 0);
  // Nie „+1": wer als Einziger übrig bliebe, steht mit Gesicht da [§C33].
  const vorn = da.length > EH_KOMPAKT ? da.slice(0, EH_KOMPAKT - 1) : da, rest = da.length - vorn.length;
  const e = EH_ART[d.periode], art = e ? [e[0], e[1].toUpperCase()] : ['medal', 'DIE EHRUNG'];
  const gold = d.periode === 'tag' || d.periode === 'woche' || d.periode === 'monat';
  const kopf = x => `<span class="eh-kp-s ${_ehrungTon((x.posten[0] || {}).klasse)}">${_spChip(x.pid)}`
    + `<b class="num">+${_ehZahl(x.summe)}</b><small>${esc(_spName(x.pid))}</small></span>`;
  const g = d.gegenstueck;
  // Nie Breaking als ganze Karte: was ihr Schluss Seltenes brachte, steht
  // hervorgehoben in der Zeile, die es trägt (`_ehrungSchlussZeilen`). Mit dem
  // roten Balken über der ganzen Ehrung las sich eine erste Stufe wie ein
  // Rückfall und ein Award-Sammler wie ein Ereignis der ganzen Liga.
  return `<div class="nf-card nf-s-badge nf-ehrung nf-ehrung-kp${gold ? ' nf-ehrung-zr zr-' + d.periode : ''} nfc-badge${isRead ? ' read' : ''}" data-sid="${esc(s.id)}">
    ${_newsMotiv('badge', s)}
    <div class="nf-top"><span class="nf-rub"><i>${svgI(art[0])}</i><b>${art[1]}</b></span>
      <span class="nf-when">${svgI('clock')}${esc(_newsUhrzeit(s.when))}${isRead ? '' : '<span class="nf-dot"></span>'}</span></div>
    <div class="nf-gr"><div class="nf-gr-r"><div class="nf-h">${esc(s.title)}</div>${zr ? `<div class="eh-zr"><span class="eh-zr-k">${esc(zr.vor)}</span> <span class="eh-zr-t">${esc(zr.wann)}</span></div>` : ''}</div>
      <span class="nf-chev">${svgI('chevron')}</span></div>
    <div class="eh-kp">${vorn.map(kopf).join('')}${rest ? `<span class="eh-kp-s eh-kp-rest"><i class="num">+${rest}</i><small>weitere</small></span>` : ''}</div>
    ${klassen.length ? `<div class="eh-kp-k"><div class="eh-kp-l">${klassen.map(z => `<span class="eh-k ${z.id}"><i></i><b class="num">${z.n}</b> ${esc(z.wort)}</span>`).join('')}</div>`
      + `<div class="eh-kp-b">${klassen.map(z => `<i class="${z.id}" style="flex-grow:${z.p}"></i>`).join('')}</div></div>` : ''}
    ${_ehrungSchlussHtml(_ehrungSchlussZeilen(s), {max:3, kopf:EH_ENDE[d.periode] || true})}
    ${g && pm[g.pid] ? _spGegenHtml(g) : ''}</div>`;
}

// Wer an einem Tag am meisten Elo abgab, als Zeile auf der Karte, die den
// Tag zusammenfasst: auf dem Spieler des Tages und, ohne ihn, auf der
// Ehrung des Tages — dieselbe Zeile [§C27].
const _spGegenHtml = g => `<div class="nf-gegen">${_spChip(g.pid)}<span><b>${esc(_spName(g.pid))}</b> gibt am meisten ab</span>`
  + `<b class="num r">${_spVz(Number(g.delta) || 0)} Elo</b></div>`;

// ── Am Ende des Tages ───────────────────────────────────────────────
// Was der Schluss um 23:59 an Liga-Rekorden, Chroniken und Zeichen änderte
// (`tagesschluss`, `_tagesschlussTafel`). Die Tafel-Karte des Tages steht
// nach seiner letzten Partie fest; vorher schrieb der Schluss sie neu, und
// die gelesene Karte stand am Morgen wieder als ungelesen da. Auf der Karte
// dieselben Zeilen wie in der Tafel-Karte, im Ton ihrer Kammer, im Blatt
// dieselben Zeilen wie im Blatt der Tafel (`blatt`, der Tag) [§C27]. Ohne
// Marke „In der Chronik": die sagt in der Tafel, welcher Eintrag eines
// Spielers in der Chronik steht, und hier ist das nicht gerechnet [§C41].
// `max` begrenzt die Karte, das Blatt zeigt jede Zeile; `kopf` setzt die
// Überschrift in die Karte, das Blatt hat seine eigene.
// Die Überschrift hieß „Mit dem Schluss des Tages": ein Hauptwort, das man
// zweimal lesen musste, um zu sehen, dass es eine Uhrzeit meint.
function _ehrungSchlussHtml(l, o){
  o = o || {};
  // Die Wechsel vor dem Zeichen, ein Ausbau zuletzt. Auf der Karte steht wie
  // auf der Tafel-Karte kein Ausbau, solange es einen Wechsel gibt: mit vier
  // Zeilen standen dort zwei Ausbauten, und „Stefan zieht bei ‚Der
  // Wiedergänger' gleich" war eine Zahl dahinter [§C33].
  // Was hervorsticht, steht vorn: auf der Karte sind es höchstens drei.
  const rang = x => _ehrungZeileHoch(x) ? -1 : x.fall === 'gesteigert' ? 2 : x.art === 'insignium' ? 1 : 0;
  const z = (Array.isArray(l) ? l : []).filter(x => x && x.text).sort((a, b) => rang(a) - rang(b));
  if(!z.length) return '';
  if(o.blatt !== undefined) return _ehrungSchlussBlattHtml(z, o.blatt);
  const wechsel = z.filter(x => x.fall !== 'gesteigert');
  const vorn = o.max ? mitEinzelRest((wechsel.length ? wechsel : z).slice(0, o.max), z) : z, rest = z.length - vorn.length;
  const ton = x => x.art === 'auszeichnung' ? 'legendaer' : x.art === 'chronik' ? 'chronik' : x.art === 'insignium' ? 'insignium'
    : x.kammer === 'mark' ? 'marke' : x.kammer === 'fuegung' ? 'fuegung' : 'rekord';
  const satz = x => x.namen && String(x.text).indexOf(x.namen) === 0
    ? `<b>${esc(x.namen)}</b>${esc(String(x.text).slice(x.namen.length))}` : esc(x.text);
  // Eine Bewegung am Zeichen steht wie im Rückblick des Monats und unter
  // der Insignium-Karte [§C27]: links das Gesicht, rechts das alte und das
  // neue Zeichen (`_insSchrittHtml`). Vorher trug sie das Symbol einer
  // Auszeichnung, und „Henry steigt auf Volutenkranz II" zeigte nicht, wohin.
  const pm = pmap();
  const ins = x => { const pid = (x.wer || [])[0];
    return x.art === 'insignium' && pm[pid] && x.nach && INSIGNIEN[x.nach.stufe | 0] ? pid : null; };
  return `<div class="nf-sam eh-ts">${o.kopf ? `<div class="eh-ts-k">${esc(o.kopf === true ? EH_ENDE.tag : o.kopf)}</div>` : ''}`
    + vorn.map(x => { const pid = ins(x);
      return `<div class="nf-sam-z nf-sam-${ton(x)}${_ehrungZeileHoch(x) ? ' hoch' : ''}${pid ? ' eh-ins' : ''}">`
        + (pid ? rcpAvHtml(pid, 22, {}) : `<i class="nf-sam-i">${svgI(x.ic || 'award')}</i>`)
        + `<span>${satz(x)}</span>${x.art === 'auszeichnung' ? '<b class="nf-sam-kl">Legendär</b>' : ''}`
        + (pid ? _insSchrittHtml({pid, art:x.fall, vor:x.vor, nach:x.nach}) : '') + '</div>'; }).join('')
    + (rest ? `<div class="nf-sam-m">und ${rest} weitere</div>` : '') + '</div>';
}

// Im Blatt steht jede Zeile wie im Blatt der Tafel (`.nw-tz`, wie
// `_ndTafelZeileBild` [§C27]): das Zeichen des Eintrags, sein Name, darunter,
// wer was tat, rechts das Gesicht und beim Insignium das Zeichen der neuen
// Lage. Vorher standen hier die Zeilen der Karte, ein Satz mit Kante unter
// Kacheln in Kästen, und „Leon steigt auf Reif III" sah daneben aus wie
// eine Fußnote. Jede Zeile führt zu dem, wovon sie erzählt (`_ndTafelZiel`).
// Eine gespeicherte Zeile ohne `nach` kennt die neue Lage nur als Satz: sie
// wird am Ende ihres Tages nachgerechnet (`_storyStand`) und nur genommen,
// wenn ihr Name in diesem Satz steht; sonst bleibt der Satz stehen.
function _ehrungSchlussBlattHtml(z, tag){
  const pm = pmap();
  const tagMs = tag ? new Date(tag + 'T12:00:00').getTime() : 0;
  let ende = null;
  const lageVon = x => {
    if(x.nach && INSIGNIEN[x.nach.stufe | 0]) return {stufe:x.nach.stufe | 0, grad:x.nach.grad | 0};
    const pid = (x.wer || [])[0];
    if(!tagMs || !pid) return null;
    try {
      if(ende === null){ const g = _storyTagGrenzen(tagMs); ende = g ? _storyStand(g.nachMs) : false; }
      const p = ende && ende.prestige(pid);
      if(!p || !INSIGNIEN[p.stufe | 0]) return null;
      const l = {stufe:p.stufe | 0, grad:p.grad | 0};
      return String(x.text).indexOf(x.fall === 'grad' ? _insLageName(l) : INSIGNIEN[l.stufe].name) >= 0 ? l : null;
    } catch(e){ return null; }
  };
  // Wer was tat, ohne den Eintrag: der steht als Name darüber.
  const VERB = {gesteigert:['baut aus', 'bauen aus'], dazu:['zieht gleich', 'ziehen gleich'],
    allein:['hält jetzt allein', 'halten jetzt allein'], uebernommen:['übernimmt', 'übernehmen']};
  const sid = tagMs ? (seasonOf(tagMs) || {}).id : null;
  const zeile = x => {
    const ids = (x.wer || []).filter(id => pm[id]);
    if(!ids.length) return '';
    let label = x.name, was, rechts = ids.map(id => `<span class="nd-tz-f">${_spChip(id)}</span>`).join(''), t;
    if(x.art === 'insignium'){
      const l = lageVon(x);
      label = l ? (x.fall === 'grad' ? _insLageName(l) : INSIGNIEN[l.stufe].name) : '';
      was = x.fall === 'grad' ? 'steigt auf' : x.fall === 'ab' ? 'fällt zurück auf' : x.wieder ? 'trägt wieder' : 'erreicht';
      if(l) rechts += `<span class="nd-tz-z">${_insZeichen(ids[0], l, true)}</span>`;
      t = {typ:'insignium_stufe', ref:{pid:ids[0]}};
    } else if(x.art === 'auszeichnung'){
      // Das Zeichen der Auszeichnung steht links, in Gold; rechts noch einmal
      // als Kachel war es dasselbe Bild zweimal in einer Zeile.
      was = (ids.length > 1 ? 'holen' : 'holt') + _ehrungLegMal(x);
      t = null;
    } else {
      was = (VERB[x.fall] || ['holt', 'holen'])[ids.length > 1 ? 1 : 0];
      t = x.art === 'chronik' ? {typ:'chronik_geholt', ref:{titleId:x.id, sid}, pids:ids} : {typ:'rekord_' + x.fall, ref:{rekordId:x.id}, pids:ids};
    }
    const ziel = t ? _ndTafelZiel(t) : '';
    const text = label ? `<span class="nw-label">${esc(label)}</span><small>${esc((x.namen || _namenKurz(ids.map(_spName))) + ' ' + was)}</small>`
      : `<span class="nw-label">${esc(x.text)}</span>`;
    const hoch = _ehrungZeileHoch(x) ? (x.art === 'auszeichnung' ? ' hoch gold' : ' hoch') : '';
    return `<div class="nw-zeile nw-tz${hoch}"${ziel}${ziel ? ' style="cursor:pointer"' : ''}><i class="nw-ic">${svgI(x.ic || 'award')}</i>`
      + `<span class="nw-tz-t">${text}</span><span class="nw-tz-r"><span class="nd-tz-w">${rechts}</span></span></div>`;
  };
  const h = z.map(zeile).join('');
  return h ? `<div class="nw-liste eh-ts-b">${h}</div>` : '';
}

// ── Ein Zeichen am Ende, groß ───────────────────────────────────────
// Im Blatt steht eine Bewegung am Zeichen, die mit dem Ende eines Zeitraums
// kam, wie auf der Insignium-Karte (`_newsInsTagKopf`) [§C27]: Wort und
// Lage, die Verwandlung vom alten zum neuen Zeichen, die Spur der Leiter,
// darunter der Satz, das Prestige und der Weg durch die Stufe. Vorher stand
// sie als Zeile wie ein Rekord, und „Henry steigt auf Volutenkranz II“ sah
// unter den Kacheln aus wie eine Fußnote. Eine erste volle Stufe
// (`_ehrungZeileHoch`) wäre unter Tags eine eigene Breaking-Karte
// (`_insErstStufe`); hier trägt ihre Bühne dasselbe Band und denselben Rahmen
// in Violett [§C25], die Karte der Ehrung im Feed bleibt ruhig [§C33]. Eine
// gespeicherte Zeile ohne den Stand davor bleibt eine Zeile.
function _ehrungZeichenBuehnen(z){
  const pm = pmap(), zahl = v => v != null && isFinite(Number(v)) ? Number(v) : null;
  return (z || []).filter(x => x && x.art === 'insignium' && x.vor && x.nach && pm[(x.wer || [])[0]]
      && INSIGNIEN[x.vor.stufe | 0] && INSIGNIEN[x.nach.stufe | 0]).map(x => {
    const pid = x.wer[0], brk = _ehrungZeileHoch(x), p = zahl(x.nach.punkte);
    const zug = {pid, art:x.fall, vor:x.vor, nach:x.nach, ...(x.wieder ? {wieder:true} : {})};
    const weg = p !== null ? _insWegHtml(pid, p, zahl(x.vor.punkte)) : '';
    return {x, brk, html:`<div class="eh-zb${brk ? ' brk' : ''}">`
      + (brk ? '<div class="nf-brk-band"><span class="nf-brk-punkt"></span>BREAKING</div>' : '')
      + _newsInsTagKopf({dataRef:{zuege:[zug]}})
      + `<div class="eh-zb-s"><b>${esc(x.text)}</b>${p !== null ? `<span class="num">${Math.round(p)} Prestige</span>` : ''}</div>`
      + weg + '</div>'};
  });
}

// ── Das Blatt ───────────────────────────────────────────────────────
// Oben dieselben Säulen groß, mit Namen. Darunter die Summe der Runde und,
// was jede Klasse dazu beitrug, als geteilter Balken; dann je Spieler jede
// Auszeichnung mit dem wievielten Mal und ihrem Wert. Unter jeder ein
// Strich, wie viel vom vollen Wert sie beim wievielten Mal noch bringt. Der
// Satz, der ihn erklärt, steht unter der Überschrift der Kacheln: am Ende
// des Blatts, unter dem Ende des Tages, stand er weit weg von dem, was er
// erklärt, und mit „wie viel ihres vollen Werts sie diesmal brachte" in
// einem Deutsch, das man zweimal lesen musste.
//
// Seltene und legendäre stehen als eigene Zeile, die gewöhnlichen als
// Kacheln in zwei Spalten. Je eine Zeile für jede machte das Blatt einer
// Runde mit 35 Auszeichnungen fünf Bildschirme lang, und die Pflichterfüller
// und Zittersiege standen so groß da wie die „Nerven aus Stahl".
function _ndEhrungBlatt(s){
  const d = s.dataRef || {};
  const sp = Array.isArray(d.spieler) ? d.spieler : [];
  const pm = pmap();
  if(!sp.some(x => pm[x.pid])) return null;
  const kopf = `<div class="nd-buehne nd-eh">${_ehrungSaeulen(sp, true)}</div>`;
  const klassen = _ehrungKlassen(sp);
  const summe = klassen.reduce((n, z) => n + z.p, 0);
  const anteil = klassen.length ? `<div class="eh-anteil">`
    + `<div class="eh-anteil-k"><b class="num">+${_ehZahl(summe)}</b><span>Prestige für die Laufbahn</span></div>`
    + `<div class="eh-anteil-b">${klassen.map(z => `<i class="${z.id}" style="flex-grow:${z.p}"></i>`).join('')}</div>`
    + `<div class="eh-anteil-l">${klassen.map(_ehrungKlasseHtml).join('')}</div></div>` : '';
  const zeit = _ehrungZeitraum(d);
  // Ein Datum trägt seinen Punkt schon: „Geholt am 22.10.." stand doppelt.
  // Ohne Spieler des Tages trägt die Ehrung des Tages, wer am meisten abgab.
  const g = d.gegenstueck;
  const gegen = g && pm[g.pid] ? `<div class="nd-section">Der härteste Tag</div>${_spGegenHtml(g)}` : '';
  // Das Ende des Zeitraums: jedes Zeichen groß, der Rest als Zeilen. Trägt
  // es eine erste volle Stufe, steht es zuoberst — erst die Nachricht, dann
  // die Kacheln [§C45].
  const schluss = _ehrungSchlussZeilen(s), gross = _ehrungZeichenBuehnen(schluss);
  const endeHtml = gross.map(g => g.html).join('')
    + _ehrungSchlussHtml(schluss.filter(x => !gross.some(g => g.x === x)), {blatt:d.tag || null});
  const ende = endeHtml ? `<div class="nd-section">${esc(EH_ENDE[d.periode] || EH_ENDE.tag)}</div>${endeHtml}` : '';
  const vorn = gross.some(g => g.brk);
  return {kopf, mitte: (vorn ? ende : '') + anteil + (zeit ? `<div class="nw-hinweis eh-zeit">${esc(zeit.vor + ' ' + zeit.wann)}${/\.$/.test(zeit.wann) ? '' : '.'}</div>` : '')
    + `<div class="nd-section">Wer was geholt hat</div>${_ehrungBloeckeHtml(sp)}`
    + (vorn ? '' : ende) + gegen
    // Der Satz zum Strich steht auf Abruf am Ende [§C45]: unter „Wer was
    // geholt hat" stand er vor jeder Kachel, auch für den, der ihn schon
    // kannte, und schob die Namen eine Zeile tiefer.
    + regelFaltHtml({saetze:['Der Strich unter einer Auszeichnung zeigt, wie viel von ihrem Wert zählt. '
      + 'Die ersten zwei Male zählen voll, danach immer weniger.']})};
}
// Je Spieler sein Kasten, im Blatt einer Ehrung und unter dem Spieler des
// Tages derselbe [§C27].
function _ehrungBloeckeHtml(sp){
  const pm = pmap();
  // Wörter statt Ziffern mit Strich: „2.–3. Mal" las sich wie eine Spanne
  // von Werten, nicht als „diesmal zweimal, zum 2. und 3. Mal". Ohne „Zum":
  // mit ihm brach „Zum 15. bis 18. Mal" bei 320 px um, und „Mal" stand
  // allein in der zweiten Zeile. Das „Mal" hängt fest an seiner Zahl.
  const mal = q => q.mal === 1 ? (q.bis === 1 ? 'Erstes Mal' : `${q.bis}.\u00a0Mal`)
    : q.mal === 2 ? `${q.bis - 1}. und ${q.bis}.\u00a0Mal` : `${q.bis - q.mal + 1}. bis ${q.bis}.\u00a0Mal`;
  // Der volle Wert ist, was dieselbe Auszeichnung beim ersten Mal bringt,
  // so oft genommen, wie sie diesmal kam.
  const voll = q => auszeichnungsTeilwert(q.id, 1) * q.mal;
  const rest = q => { const v = voll(q); return v > 0 ? Math.min(1, q.p / v) : 1; };
  const strich = q => `<span class="eh-q-m" role="img" aria-label="${Math.round(rest(q) * 100)} % des vollen Werts">`
    + `<i style="width:${(rest(q) * 100).toFixed(1)}%"></i></span>`;
  let gold = 0;
  // Jede Zeile und jede Kachel öffnet ihre Auszeichnung für diesen Spieler
  // (`_bpBinden`): das wievielte Mal und den Wert erklärt erst sie.
  const bp = (q, pid) => ` data-bp="${esc(q.id)}" data-bp-pid="${esc(pid)}"`;
  // Oben die Zeichenkachel und der Wert, darunter der Name über die ganze
  // Breite: neben Zeichen und Wert brach „Pflichterfüller" mitten im Wort.
  const kachel = (q, pid) => `<div class="eh-g-t ${esc(q.klasse)}"${bp(q, pid)}>`
    + `<span class="eh-g-o">${_ehrungKachel(q, () => gold++)}<em class="num">+${_ehZahl(q.p)}</em></span>`
    + `<b>${esc(q.name)}</b><small>${esc(mal(q))}</small>${strich(q)}</div>`;
  // Jede Auszeichnung ist dieselbe Kachel, zwei je Zeile, die seltensten
  // zuerst (`posten` ist so geordnet); die Klasse sagt die Farbe [§C25].
  // Eine seltene und eine legendäre standen vorher als eigene Zeile über
  // die ganze Breite, mit „Selten · 1. Mal" und „+25 von 25": dieselbe
  // Angabe in einer anderen Form, und „von 25" wiederholte die Zahl daneben.
  // Vier Kacheln je Spieler, der Rest auf Abruf [§C45]: eine Woche mit
  // 58 Auszeichnungen stand als 29 Zeilen Kacheln da, und die
  // Pflichterfüller des Fünften schoben den Sechsten aus dem Bild. Die
  // seltensten stehen vorn (`posten` ist so geordnet). Bleibt nur eine
  // übrig, steht sie mit da: „1 weitere" verbirgt nichts.
  return (Array.isArray(sp) ? sp : []).filter(x => x && pm[x.pid]).map((x, i) => {
    const posten = x.posten || [];
    const vorn = posten.length > 5 ? posten.slice(0, 4) : posten, mehr = posten.slice(vorn.length);
    return `<div class="eh-p" style="--i:${i}">
      <div class="eh-p-k" data-pid="${esc(x.pid)}" style="cursor:pointer">${rcpAvHtml(x.pid, 30, {})}
        <b>${esc(pm[x.pid].name)}</b><em class="num">+${_ehZahl(x.summe)}</em></div>
      ${vorn.length ? `<div class="eh-g">${vorn.map(q => kachel(q, x.pid)).join('')}</div>` : ''}
      ${mehr.length ? `<details class="eh-mehr"><summary>${mehr.length} weitere</summary>`
        + `<div class="eh-g">${mehr.map(q => kachel(q, x.pid)).join('')}</div></details>` : ''}
    </div>`;
  }).join('');
}
