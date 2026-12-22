// ╔═══ §11.0e ─── DIE FAKTEN EINER STORY ───────────────────────────────╗
//     Karte, Sammelband, Detailblatt und Punktewirkung entstanden bisher an
//     drei verschiedenen Stellen aus drei verschiedenen Rechnungen. Deshalb
//     stand auf einer Karte „Julian holt einen Liga-Rekord: +100 Prestige",
//     im Blatt daneben eine andere Zahl und in der Laufbahn eine dritte: 100
//     ist der GRUNDWERT, und was ankommt, entscheidet erst die Halterzahl und
//     die Wurzeldämpfung über alle heute gehaltenen Rekorde [§C34].
//
//     Diese Datei ist die eine Wahrheit dazwischen. Sie rechnet selbst
//     nichts nach: sie fragt `allChronicles`, `seasonTitleHalter`,
//     `seasonTitleOf` und `prestigeTabelle` — und zwar mit EINEM Zeitschnitt
//     je Stand. Zwei sichtbare Sätze aus zwei verschiedenen Zeitschnitten
//     sind der Fehler, den die ganze Datei verhindert.
//
//     Sieben Dinge stehen hier:
//       _storyStand(bisMs)      ein Stand der Liga zu EINEM Zeitpunkt
//       _storyTagGrenzen(ms)    der Spieltag als Paar aus Vorher und Nachher
//       _prestigeWirkung(…)     was eine Änderung wirklich gebracht hat
//       _insZuegeZwischen(…)    die Bewegungen auf der Leiter dazwischen
//       _tagesschlussTafel(ms)  was der Schluss des Tages an Tafel und Leiter ändert
//       _wochenschlussZeichen(ms) was der Schluss der Woche an der Leiter ändert
//       _storyRangFrei(sid)     ist die Rangliste dieser Saison belastbar
// ╚═════════════════════════════════════════════════════════════════════════╝

// ─── Ein Stand der Liga ──────────────────────────────────────────────
// Kein eigener Zwischenspeicher: die vier zentralen Funktionen merken ihr
// Ergebnis selbst, und ein zweiter Topf daneben wäre eine zweite Wahrheit.
// Der Stand ist nur die Klammer, die den Zeitschnitt festhält — wer ihn
// weiterreicht, kann ihn nicht mehr verwechseln.
//
// `bisMs === 0` heißt „jetzt". Das ist wichtig für die Kosten: ohne Schnitt
// treffen alle vier Funktionen ihren heißen Cache, mit Schnitt rechnen sie
// (gemessen ~60 ms für `prestigeTabelle`). Ein Generatorlauf braucht genau
// zwei Stände, und `_schnitt` wirft einen Schnitt hinter der letzten Partie
// ohnehin weg [§3].
function _storyStand(bisMs){
  const ms = bisMs || 0;
  const schnitt = ms || undefined;
  return {
    bisMs: ms,
    // Die Liga-Rekorde als {id: {pids, val, ev}}.
    rekorde(){
      try { return (allChronicles(schnitt) || {}).byId || {}; } catch(e){ return {}; }
    },
    // Die vollständige Monatstafel: ein Spieler kann mehrere Disziplinen
    // anführen. `null` heißt „dieser Monat ist noch nicht gewertet" und ist
    // etwas anderes als „gewertet, aber niemand hält sie" [§C32].
    chronik(sid){
      try { return seasonTitleHalter(sid, schnitt); } catch(e){ return null; }
    },
    // Der EINE Monatseintrag, der im Profil steht und fürs Prestige zählt.
    // Wer drei Disziplinen anführt, hat trotzdem genau einen [§C32].
    profil(pid, sid){
      try { return seasonTitleOf(pid, sid, schnitt) || null; } catch(e){ return null; }
    },
    // Punkte, Stufe, Grad und jede einzelne Quelle mit Rang und Staffel.
    prestige(pid){
      try { return prestigeOf(pid, schnitt) || null; } catch(e){ return null; }
    }
  };
}

// ─── Der Spieltag als Paar ───────────────────────────────────────────
// Für eine Match-Geschichte ist der Vergleich die Partie. Für die Ewige
// Tafel, die Monatstafel und das Insignium ist er der TAG: ein Halterfeld
// wird im Lauf eines Nachmittags enger und wieder weiter, und wer am Abend
// nachsieht, will nicht drei Karten über denselben Rekord lesen. Verglichen
// wird deshalb der Stand vor der ersten Partie des Tages mit dem nach der
// letzten — ein Wechsel, der am selben Abend zurückgedreht wurde, ist keine
// Nachricht mehr. Welche Partie die endgültige Änderung ausgelöst hat, steht
// trotzdem im Detail.
//
// `nachMs` ist das Ende des Tages, `letzte` seine letzte Partie. Die Ewige
// Tafel und die Insignium-Karte rechnen bis `letzte` und stehen damit fest,
// sobald die letzte Partie gespielt ist: mit `nachMs` schrieb der Schluss um
// 23:59 sie neu — mit dem Prestige des Spielers des Tages, das die Ehrung
// schon zeigt, und mit Bestmarken, die erst der geschlossene Tag vergibt —,
// und die Karte von 16:31 stand am Morgen wieder als ungelesen da. Was der
// Schluss ändert, steht in der Ehrung des Tages (`_tagesschlussTafel`). Ein
// Schnitt bei `letzte` sieht den Tag offen, vor und nach 23:59 (`_schnitt`).
// Die Ehrung des Tages rechnet bis `nachMs`: nach dem Wechsel der Woche oder
// des Monats trug die Karte des letzten Spieltags sonst den Spieler der
// Woche und die Titel des Monats mit, die ihre eigenen Karten haben.
//
// Beide Grenzen lassen die Abschlüsse draußen, die nicht dem Tag gehören.
// Der Monat schließt in der letzten Millisekunde (`seasonEnd`), deshalb endet
// der Tag eine Sekunde davor; die Woche schließt am Montag um 00:00, deshalb
// beginnt der Tag dort und nicht eine Millisekunde davor. Gemessen trug die
// Karte des 30.06. sonst Martins neuen Grad, den erst Vize-Titel und Team
// der Saison brachten, und die des 15.06. Julians Grad aus dem Spieler der
// Woche davor, an seiner ersten Partie des Montags — beide gehören in die
// Karte ihres Abschlusses. Eine Partie um Punkt Mitternacht zählte damit zum
// Tag davor; die späteste der Liga hat um 18 Uhr begonnen.
function _storyTagGrenzen(ms){
  if(!ms) return null;
  const d = new Date(ms); d.setHours(0, 0, 0, 0);
  // Das Ende ist die nächste Mitternacht des Kalenders: an den Tagen der
  // Zeitumstellung hat ein Tag 23 oder 25 Stunden, und mit 24 endete der
  // 25. Oktober um 23 Uhr — sein Spieler des Tages um 23:59 fiel aus der
  // Karte —, und der 29. März reichte in den Montag und nahm den Abschluss
  // der Woche mit.
  const von = d.getTime(), bis = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - 1;
  let letzte = 0, erste = 0, n = 0;
  (matches || []).forEach(m => {
    const t = mts(m);
    if(t < von || t > bis) return;
    n++;
    if(!erste || t < erste) erste = t;
    if(t > letzte) letzte = t;
  });
  if(!n) return null;
  const juengste = matches.length ? mts(matches[matches.length - 1]) : 0;
  return {tag: tagKey(von), vonMs: von, erste, letzte, partien: n,
          vorMs: von,
          nachMs: bis - 1000,
          istHeute: letzte >= juengste};
}

// ─── Was eine Änderung wirklich gebracht hat ─────────────────────────
// Nie den rohen Grundwert als erhaltene Punkte zeigen. Ein zehnter Rekord
// gibt nicht 100 Prestige: er wird durch die Zahl seiner Halter geteilt,
// landet auf einem Rang im Rekordstapel und wird dort durch die Wurzel
// seiner Staffel geteilt — und weil er die anderen Rekorde mit verschiebt,
// ist der Nettozuwachs am Ende noch eine dritte Zahl. Gemessen stand auf
// einer Karte „+100", während die Laufbahn um 34 Punkte stieg.
//
// Gefragt werden deshalb zwei Stände, und der Unterschied IST die Antwort.
// `quellen` nennt für jede Rekord- und Monatsquelle des NEUEN Stands, was
// sie im Stapel wirklich wiegt; damit kann das Blatt die Rechnung zeigen,
// ohne sie ein zweites Mal aufzuschreiben.
function _prestigeWirkung(pid, vorStand, nachStand){
  const a = (vorStand && vorStand.prestige(pid)) || null;
  const b = (nachStand && nachStand.prestige(pid)) || null;
  const p = x => (x && isFinite(x.punkte)) ? x.punkte : 0;
  const t = (x, k) => (x && x.teile && isFinite(x.teile[k])) ? x.teile[k] : 0;
  const quellen = {};
  ((b && b.quellen) || []).forEach(q => {
    if(q.q !== 'rekord' && q.q !== 'monat') return;
    quellen[q.q + ':' + q.id] = {
      art: q.q, id: q.id, name: q.name || '',
      grundwert: Math.round(q.basis || q.grundwert || q.voll || 0),
      halter: q.halter || 1,
      rang: q.rang || 0,
      staffel: q.staffel || 1,
      wert: Math.round((q.p || 0) * 10) / 10
    };
  });
  const zahl = k => ((b && b.quellen) || []).filter(q => q.q === k).length;
  return {
    vor: Math.round(p(a)), nach: Math.round(p(b)),
    delta: Math.round(p(b) - p(a)),
    stufeVor: a ? a.stufe : 0, stufeNach: b ? b.stufe : 0,
    gradVor: a ? a.grad : 0,   gradNach: b ? b.grad : 0,
    rekordVor: Math.round(t(a, 'rekord')), rekordNach: Math.round(t(b, 'rekord')),
    rekordDelta: Math.round(t(b, 'rekord') - t(a, 'rekord')),
    monatVor: Math.round(t(a, 'monat')),   monatNach: Math.round(t(b, 'monat')),
    monatDelta: Math.round(t(b, 'monat') - t(a, 'monat')),
    rekordZahl: zahl('rekord'), monatZahl: zahl('monat'),
    quellen
  };
}

// ─── Der höchste Platz auf der Leiter vor einem Tag ──────────────────
// Die Leiter schwankt: Rekord-Prestige wird unter den Haltern geteilt und
// fällt mit einem verlorenen Rekord [§C34]. Gemessen pendelte ein Spieler
// drei Spieltage in Folge zwischen Zierkranz III und Lorbeerreif I, und an
// fast jedem Spieltag gingen zwei bis sechs Grade hin und her. Ob ein Grad
// eine Nachricht ist und ob eine Stufe „wieder" erreicht wird, sagt deshalb
// der höchste Platz davor (`insigniumPos`).
//
// Er kommt nur aus dem Bestand: aus dem `best` der letzten Insignium-Karte
// und aus alten Stufen-Zeilen (`insignium_stufe`). Die Stände jedes
// Spieltags davor nachzurechnen kostete rund anderthalb Sekunden und
// verdrängte die Rechnungen, die das Vorwärmen für die Awards bereitgelegt
// hatte. Ohne Beleg weiß die Karte nichts über früher und behauptet nichts:
// sie schreibt „erreicht", nie „zum ersten Mal".
//
// Nur wer in der Liga antritt [§C40 Regel 2]: ein Ruheständler in `best`
// hielte jede spätere Karte an seinem Namen fest, und das Tor nach dem
// Abschied nähme sie aus dem Feed.
function _insBestVor(vonMs, bestand){
  const tag = tagKey(vonMs);
  const aktiv = new Set((players || []).filter(p => ligaAktiv(p)).map(p => p.id));
  const best = {};
  const merk = (pid, pos) => { if(aktiv.has(pid) && isFinite(pos) && (best[pid] == null || pos > best[pid])) best[pid] = pos; };
  // Von einem Tag nur seine jüngste Fassung: der höchste Platz wächst über
  // den Tag, und eine ältere kennt den Abend noch nicht. Gelesen wird jede
  // Karte davor, nicht nur die letzte: die Karte des Wochenschlusses trägt
  // den Tag, an dem er kam, wie die Karte dieses Tages, und welche von
  // beiden „die letzte" war, entschied die Sortierung.
  const l = Array.isArray(bestand) ? _tafelFassungen(bestand) : [];
  l.forEach(x => {
    const d = (x && x.dataRef) || {};
    if(d.type === 'insignium_tag' && d.best && String(d.tag) < tag)
      Object.keys(d.best).forEach(pid => merk(pid, Number(d.best[pid])));
  });
  l.forEach(x => {
    const d = (x && x.dataRef) || {};
    if(d.type !== 'insignium_stufe' || !d.pid || tagKey(x.when) >= tag) return;
    merk(d.pid, (Number(d.punkte) ? insigniumStufeVon(Number(d.punkte)) : (d.stufe | 0)) * INSIGNIUM_GRADE);
  });
  // Wer aus einer Karrierepause kommt: was er davor trug, steht dort [§C40].
  (players || []).forEach(p => { const z = ruheZeichenVor(p, vonMs + 864e5); if(z >= 0) merk(p.id, z); });
  return best;
}

// ─── Die Bewegungen auf der Leiter zwischen zwei Ständen ─────────────
// Die Karte eines Spieltags und die Schlüsse von Tag und Woche [§C30, §C33]
// fragen dieselbe Rechnung; eine zweite daneben hätte irgendwann einen Grad anders
// gezählt als die erste. Gemeldet wird, was sich am Zeichen ablesen lässt,
// ohne Spam: jede neue Stufe (neu oder, mit Beleg, wieder), jeder Rückfall
// auf eine tiefere Stufe und ein Grad nur, wenn der Spieler über seinem
// höchsten bekannten Platz steht (`best`, aus `_insBestVor`). Ein Grad, der
// innerhalb derselben Stufe zurückkommt oder wieder geht, ist das Hin und
// Her geteilter Rekorde; das Prestige dazu zeigt die Tafel.
//
// `wann(pid, art, platz)` sagt, wann und an welcher Partie die neue Lage
// stand. Laufbahn mit der Liga von heute: nur, wer antritt [§C40].
function _insZuegeZwischen(vor, nach, best, wann){
  const aktiv = (players || []).filter(p => ligaAktiv(p));
  const lage = P => ({stufe:P.stufe | 0, grad:P.grad | 0, punkte:Math.round(P.punkte || 0)});
  const zuege = [], bestNeu = {};
  aktiv.forEach(p => {
    const a = vor.prestige(p.id), b = nach.prestige(p.id);
    if(!a || !b) return;
    const pa = insigniumPos(a), pb = insigniumPos(b);
    const bp = best[p.id] != null ? best[p.id] : pa;
    bestNeu[p.id] = Math.max(bp, pa, pb);
    let art = '';
    if(b.stufe > a.stufe) art = 'auf';
    else if(b.stufe < a.stufe) art = 'ab';
    else if(pb > pa && pb > bp) art = 'grad';
    if(!art) return;
    const w = wann(p.id, art, pb) || {};
    // „wieder" nur mit Beleg: der höchste bekannte Platz lag schon in
    // dieser Stufe. Ohne Beleg heißt es „erreicht", nie „zum ersten Mal".
    zuege.push({pid:p.id, art, vor:lage(a), nach:lage(b), ms:w.ms, matchId:w.matchId || null,
      wieder:art === 'auf' && best[p.id] != null && best[p.id] >= b.stufe * INSIGNIUM_GRADE,
      // Wie viele jetzt so hoch oder höher stehen: das sagt, was die
      // Stufe in dieser Liga bedeutet.
      traeger:aktiv.filter(q => { const x = nach.prestige(q.id); return x && x.stufe >= b.stufe; }).length,
      von:aktiv.length});
  });
  zuege.sort(_insZugVor);
  return {zuege, best:bestNeu,
    // Die Wirkung je Beteiligtem, für das Blatt [§C34] — für alle, nicht
    // nur vier wie in der Tafel.
    laufbahn:zuege.reduce((o, z) => { const w = _prestigeWirkung(z.pid, vor, nach);
      o[z.pid] = {vor:w.vor, nach:w.nach, delta:w.delta, stufeVor:w.stufeVor, stufeNach:w.stufeNach,
        rek:w.rekordDelta, mon:w.monatDelta}; return o; }, {}),
    // Die Leiter der Liga danach: wie viele je Stufe stehen.
    leiter:INSIGNIEN.map((_, i) => aktiv.filter(q => { const x = nach.prestige(q.id);
      return x && x.stufe === i; }).length)};
}

// ─── Eine Stufe zum ersten Mal [§C30, §C33] ──────────────────────────
// Ein Aufstieg in eine Stufe, die der Spieler nie zuvor trug — kein Grad,
// kein belegtes „wieder". Er ist Breaking und hat eine eigene Karte, die
// übrigen Bewegungen des Tages bleiben auf der Insignium-Karte des Tages.
// Vorher war nur der erste Aufstieg in die oberen zwei Stufen Breaking, und
// der erste Zierkranz stand still auf derselben Karte wie ein Volutenkranz,
// der zum dritten Mal wiederkam.
function _insErstStufe(z){
  return !!z && z.art === 'auf' && !z.wieder;
}
// Die Karten eines Schnitts der Leiter: die erstmals erreichten Stufen für
// sich, der Rest zusammen. Je Karte nur die Wirkung ihrer Spieler.
function _insKartenTeile(L){
  const lb = zuege => zuege.reduce((o, z) => { if(L.laufbahn && L.laufbahn[z.pid]) o[z.pid] = L.laufbahn[z.pid]; return o; }, {});
  const erst = L.zuege.filter(_insErstStufe), sonst = L.zuege.filter(z => !_insErstStufe(z));
  return [{erst:true, zuege:erst}, {erst:false, zuege:sonst}].filter(x => x.zuege.length)
    .map(x => Object.assign(x, {laufbahn:lb(x.zuege)}));
}

// ─── Was der Schluss des Tages an der Tafel ändert ───────────────────
// Die Tafel eines Tages steht nach seiner letzten Partie fest (`letzte`,
// `_storyTagGrenzen`). Um 23:59 schließt der Tag, und was ihn als Ganzes
// beschreibt, zählt erst dann (`_tagZu`): „Der Wiedergänger", „Der letzte
// Ball", „Der Endspurt", dazu das Prestige der Auszeichnungen des Schlusses,
// das eine Stufe oder einen Grad bewegen kann. Diese Wechsel stehen in der
// Ehrung des Tages, die um 23:59 ohnehin erscheint — als Zeilen unter dem
// Spieler des Tages und in seinem Blatt. Gemessen am 12.11.: Stefan zog bei
// „Der Wiedergänger" gleich, Johannes baute „Der letzte Ball" aus und holte
// „Der Endspurt", und die Tafel-Karte von 16:31 stand am Morgen neu da.
//
// Dieselben Regeln wie in der Tafel [§C33]: keine Schattenseite, kein
// „ausgebaut" auf einem gleitenden Fenster, beim Dazukommen nur die Neuen,
// und genannt wird nur, wer an diesem Tag gespielt hat. Der Tag ist ein
// Zeitraum [§C40]: wer an ihm spielte, steht darin; die Leiter vergleicht
// mit der Liga von heute (`_insZuegeZwischen`, `ligaAktiv`).
//
// Vor 23:59 leer. Je Datenstand und Tag gemerkt: der Generator fragt jeden
// Tag des Fensters bei jedem Lauf, und zwei Stände je Tag kosten gemessen
// rund 120 ms.
const _tagesschlussMemo = new WeakMap();
function _tagesschlussTafel(tagMs){
  const g = _storyTagGrenzen(tagMs);
  if(!g || !_tagZu(g.tag)) return [];
  let m = _tagesschlussMemo.get(matches);
  if(!m || m.pl !== players){ m = {pl:players, je:new Map()}; _tagesschlussMemo.set(matches, m); }
  if(m.je.has(g.tag)) return m.je.get(g.tag);
  const A = _storyStand(g.letzte), B = _storyStand(g.nachMs);
  const amTag = new Set();
  (matches || []).forEach(x => { const t = mts(x);
    if(t >= g.vonMs && t <= g.letzte) [x.a1, x.a2, x.b1, x.b2].forEach(p => { if(p) amTag.add(p); }); });
  const nm = pid => pname(pid);
  const satz = (fall, wer, name) => {
    const n = _namenKurz(wer.map(nm)), mz = wer.length > 1;
    return fall === 'gesteigert' ? `${n} ${mz ? 'bauen' : 'baut'} „${name}“ aus`
      : fall === 'dazu' ? `${n} ${mz ? 'ziehen' : 'zieht'} bei „${name}“ gleich`
      : fall === 'allein' ? `${n} ${mz ? 'halten' : 'hält'} „${name}“ jetzt allein`
      : fall === 'uebernommen' ? `${n} ${mz ? 'übernehmen' : 'übernimmt'} „${name}“`
      : `${n} ${mz ? 'holen' : 'holt'} „${name}“`;
  };
  const zeilen = [];
  const zeile = (art, def, a, n, fall) => {
    const alt = (a && a.pids) || [];
    const wer = (fall === 'dazu' || fall === 'uebernommen' ? n.pids.filter(id => alt.indexOf(id) < 0) : n.pids)
      .filter(pid => sichtbar(pid));
    if(!wer.length || !wer.some(p => amTag.has(p))) return;
    zeilen.push({art, id:def.id, name:def.name, ic:def.ic || '', kammer:def.kind || '', fall, wer:wer.slice(0, 4),
      namen:_namenKurz(wer.map(nm)), text:satz(fall, wer, def.name)});
  };
  try {
    const ra = A.rekorde(), rb = B.rekorde();
    CHRONICLES.forEach(def => {
      if(def.kind === 'shame') return;
      const a = ra[def.id], n = rb[def.id], art = _rekordArt(a, n);
      if(!art || (art === 'gesteigert' && def.fenster)) return;
      zeile('rekord', def, a, n, art === 'geholt' ? _halterFall((a && a.pids) || [], n.pids) : art);
    });
  } catch(e){}
  try {
    const sid = seasonOf(g.vonMs).id, ca = A.chronik(sid) || {}, cb = B.chronik(sid) || {};
    SEASON_TITLES.forEach(t => {
      if(t.kunst === 'schatten') return;
      const a = ca[t.id], n = cb[t.id];
      if(!n || (a && a.pids.slice().sort().join(',') === n.pids.slice().sort().join(','))) return;
      zeile('chronik', t, a, n, _halterFall((a && a.pids) || [], n.pids));
    });
  } catch(e){}
  try {
    const schluss = new Date(g.vonMs); schluss.setHours(23, 59, 0, 0);
    const L = _insZuegeZwischen(A, B, _insBestVor(g.vonMs, _cache._stories), () => ({ms:schluss.getTime()}));
    _insSchlussZeilen(L.zuege).forEach(z => zeilen.push(z));
  } catch(e){}
  m.je.set(g.tag, zeilen);
  return zeilen;
}

// Die Bewegungen auf der Leiter als Zeilen unter „Am Ende …" einer Ehrung
// oder eines Spielers des Tages. Die neue Lage mit: das Blatt zeichnet ihr
// Zeichen und nennt sie als Eintrag (`_ehrungSchlussBlattHtml`). Ohne sie
// stand dort nur der Satz. Der Schluss des Tages, der der Woche und eine
// gespeicherte Zeichen-Karte eines Wochenschlusses (`_consolidateStories`)
// bilden dieselben Zeilen [§C27].
function _insSchlussZeilen(zuege){
  return (zuege || []).filter(z => z && z.pid && z.nach).map(z => ({art:'insignium', id:'ins_' + z.pid, name:'', ic:'award',
    kammer:'', fall:z.art, wer:[z.pid], namen:pname(z.pid), text:_insTagTexte([z], z.schluss).title,
    nach:{stufe:z.nach.stufe, grad:z.nach.grad, punkte:z.nach.punkte},
    ...(z.vor ? {vor:{stufe:z.vor.stufe, grad:z.vor.grad, punkte:z.vor.punkte}} : {}), ...(z.wieder ? {wieder:true} : {})}));
}

// ─── Was der Schluss der Woche an der Leiter ändert ──────────────────
// Der Spieler der Woche und der Award-Sammler kommen am Montag um 00:00,
// ohne Partie. Wer durch sie einen Grad oder eine Stufe weiter stand, stand
// in keiner Karte: die des Sonntags endet davor, die des Montags beginnt
// danach (`_storyTagGrenzen`). Gemessen stieg Julian so am 15.06. mit dem
// Spieler der Woche um einen Grad, und das Zeichen im Profil hatte sich
// still verändert.
//
// Die Bewegung steht als Zeile unter „Am Ende der Woche" in der Ehrung der
// Woche (`wochenschluss`), wie die des Tages in der Ehrung des Tages. Sie
// hatte eine eigene Zeichen-Karte am Montag um 00:00, eine Minute über der
// Wochenkarte und ihrer Ehrung, mit einer Zeile „holt ‚Player of the Week'
// zum ersten Mal" als Grund — den nannte die Wochenkarte direkt darunter
// schon in ihrer Schlagzeile. Eine Bewegung ohne Partie gehört zu dem
// Schluss, der sie brachte [§C33].
//
// Laufbahn mit der Liga von heute (`_insZuegeZwischen`, `ligaAktiv`) [§C40].
// Je Datenstand und Schluss gemerkt, im Topf des Tagesschlusses.
function _wochenschlussZeichen(schlussMs){
  let m = _tagesschlussMemo.get(matches);
  if(!m || m.pl !== players){ m = {pl:players, je:new Map()}; _tagesschlussMemo.set(matches, m); }
  const k = 'woche|' + schlussMs;
  if(m.je.has(k)) return m.je.get(k);
  let zeilen = [];
  try {
    const L = _insZuegeZwischen(_storyStand(schlussMs - 1), _storyStand(schlussMs),
      _insBestVor(schlussMs, _cache._stories), () => ({ms:schlussMs}));
    zeilen = _insSchlussZeilen(L.zuege.map(z => Object.assign({}, z, {schluss:'woche'})));
  } catch(e){ zeilen = []; }
  m.je.set(k, zeilen);
  return zeilen;
}

// ─── Ist die Rangliste belastbar? ────────────────────────────────────
// Am ersten Tag einer Saison steht jeder bei null, und die erste Partie
// macht ihren Sieger zum Tabellenführer. Gemessen ergab das nach jedem
// Monatswechsel eine Kette von Breaking-Karten über eine Tabelle, die es
// noch gar nicht gibt: „Neuer Spitzenreiter" dreimal an einem Vormittag,
// dazu jeder neue Elo-Bestwert als eigene Meldung.
//
// Belastbar heißt deshalb: genug Partien UND genug Spieler, die wirklich
// dabei waren. Die gebrauchte Spielerzahl wächst mit der Liga, bleibt aber
// zwischen vier und sechs — in einer Liga aus zwölf Leuten sind sechs
// regelmäßige Spieler eine Tabelle, in einer aus fünf sind es vier.
const STORY_RANG_MIN_PARTIEN = 15;
const STORY_RANG_MIN_EINSAETZE = 4;
function _storyRangFrei(sid, bisMs){
  let ms = [];
  try { ms = matchesInSeason(sid) || []; } catch(e){ ms = []; }
  if(bisMs) ms = ms.filter(m => mts(m) <= bisMs);
  const je = {};
  ms.forEach(m => [m.a1, m.a2, m.b1, m.b2].forEach(x => {
    if(x) je[x] = (je[x] || 0) + 1; }));
  const aktiv = Object.keys(je).length;
  const gebraucht = Math.max(4, Math.min(6, Math.ceil(aktiv * 0.75)));
  const genug = Object.keys(je).filter(x => je[x] >= STORY_RANG_MIN_EINSAETZE).length;
  return {frei: ms.length >= STORY_RANG_MIN_PARTIEN && genug >= gebraucht,
          partien: ms.length, aktiv, genug, gebraucht};
}

// ─── Die Gruppe entsteht vor dem Breaking ────────────────────────────
// Breaking war einmal eine Eigenschaft der einzelnen Meldung, und damit riss
// es zusammen, was zusammengehört: „Neuer Spitzenreiter: Maxi" stand als
// eigene Karte neben „Maxi und Henry: Absoluter Sieger" aus demselben 10:0.
// Die Reihenfolge ist deshalb verbindlich — erst der Gruppenschlüssel, dann
// die Darstellungsstufe [§C33].
//
// Der Schlüssel sagt, WARUM zwei Fakten zusammengehören. Nur zeitliche Nähe
// reicht nicht: „Johannes und Anton verlieren zusammen alles" trug einmal
// „Maxi: Nerven aus Stahl" als zweite Zeile, weil beide in derselben Minute
// entstanden sind.
const STORY_GRUPPE = {
  match:  'match',    // dieselbe Partie, Ursache und Wirkung
  leader: 'leader',   // derselbe Rangverlauf an einem Tag
  table:  'table',    // dieselbe dauerhafte Tafel am Tagesabschluss
  form:   'form',     // dieselbe Formtafel am Tagesabschluss
  awards: 'awards',   // niedrige Auszeichnungen ohne eigene Matchgeschichte
  recap:  'recap'     // feste Rückblicke
};
function _storyGruppeKey(art, schluessel){
  if(!STORY_GRUPPE[art] || !schluessel) return '';
  return art + ':' + schluessel;
}

// Ein einzelner belegbarer Fakt. Die ID ist deterministisch: dieselbe Lage
// ergibt auf jedem Gerät dieselbe ID, sonst legen zwei Telefone zwei Zeilen
// für dasselbe Ereignis an. Gespeichert werden die IDs und die WERTE, nicht
// nur der fertige Satz — Karte und Blatt bauen daraus dieselbe Aussage.
function _storyEreignis(o){
  const akt = (o.actorIds || []).filter(Boolean).slice().sort();
  return {
    id: [o.type, o.matchId || tagKey(o.occurredAt || Date.now()),
         o.subjectKey || '', akt.join('-')].join('|'),
    type: o.type,
    occurredAt: o.occurredAt || null,
    matchId: o.matchId || null,
    actorIds: (o.actorIds || []).filter(Boolean),
    subjectKey: o.subjectKey || '',
    title: o.title || '',
    text: o.text || '',
    evidence: o.evidence || '',
    importance: o.importance || 0,
    detail: o.detail || null
  };
}
