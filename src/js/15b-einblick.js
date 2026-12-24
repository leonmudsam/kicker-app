// ─── §5.9 — Der Einblick: eine Grafik über einer Rangliste [§C27] ────
// Positionen und Teams tragen je eine Grafik, die die Liste darunter nicht
// zeigen kann: die Rollen-Landkarte aus Sturm und Abwehr und das Netz der
// Duos. Im Liga-Reiter gibt es keinen: das Titelrennen der Saison war
// dieselbe Frage wie der Positionsverlauf, der darunter schon als Kachel
// steht — zwei Bauteile für dieselbe Aussage sind eins zu viel [§C27]. Als volle Karte nahm jede davon den
// halben Bildschirm über der Rangliste weg, und die Rangliste ist der Grund,
// warum man den Reiter öffnet. Der Einblick ist deshalb eine schmale Zeile,
// die aufklappt — und gezeichnet wird erst beim Aufklappen: zu ist er eine
// Zeile Markup und kostet keine Rechnung.
//
// Offen bleibt er, bis der Reiter gewechselt wird (`einblickOffen`,
// 01-update.js): ein Neuzeichnen nach einer neuen Partie oder einem anderen
// Zeitraum klappt ihn nicht zu, ein neuer Reiter beginnt geschlossen.
//
// Die Ruheständler stehen in derselben Zeile [§C40]: unter Gesamt, unter den
// Positionen und unter den Teams, zu und am Ende. Sie gehören nicht in die
// Rangliste der aktiven Liga, aber ihre Laufbahn ist nicht weg. Weil ein
// Reiter damit zwei Einblicke tragen kann, merkt `einblickOffen` jeden
// offenen; mit einem einzigen Wert klappte der zweite den ersten im Zustand
// zu, und nach dem nächsten Neuzeichnen stand er geschlossen da.
const EINBLICK = {
  rollen:{titel:'Die Rollen-Landkarte', ic:'sideSwap', inhalt:() => _einblickRollen()},
  netz:{titel:'Das Netz der Duos', ic:'duo', inhalt:() => _einblickNetz(), nach:i => _netzBinden(i)},
  ruhe_liga:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => ruhestandTafelHtml()},
  ruhe_pos:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => positionenRuheHtml()},
  ruhe_teams:{titel:'Duos mit Karriereende', ic:'hourglass', ruhestand:true, inhalt:() => vTeams(true).ruhe},
  // Die Chronik-Matrix trägt eigene Knöpfe (Monat, Spieler, Zelle), die erst
  // mit ihrem Inhalt entstehen — `nach` verdrahtet sie, wenn er aufgeht.
  ruhe_chronik:{titel:'Karriere beendet', ic:'hourglass', ruhestand:true, inhalt:() => ruhestandChronikHtml(),
    nach:i => { _bindChronikClicks(i); chronikMatrixScrollen(i); }}
};
function _einblickAuf(key){ return einblickOffen.split(' ').includes(key); }
function einblickHtml(key, rechts){
  const e = EINBLICK[key];
  if(!e) return '';
  const auf = _einblickAuf(key);
  let inhalt = '';
  if(auf){ try { inhalt = e.inhalt() || ''; } catch(err){ inhalt = ''; } }
  // `data-ruhestand` ist die eine Erlaubnis, in einer Ansicht der aktiven
  // Liga einen Ruheständler zu zeigen [§C40]; `tests/ruheliga` sucht ihn
  // überall sonst.
  return einblickRahmen(`data-einblick="${key}"${e.ruhestand ? ' data-ruhestand' : ''}`, e.ic, e.titel, rechts, auf, inhalt);
}
// Die Zeile mit ihrem Inhalt, ohne Katalog: auch ein Blatt, dessen
// Abschnitte von einem Spieler abhängen, klappt so auf wie ein Reiter
// [§C27]. `attr` sagt, wer die Zeile bindet.
function einblickRahmen(attr, ic, titel, rechts, auf, inhalt){
  return `<div class="einblick${auf ? ' auf' : ''}" ${attr}>
    <button class="einblick-k" type="button" aria-expanded="${auf}">${svgI(ic)}<span>${esc(titel)}</span>`
    + `${rechts ? `<em>${esc(rechts)}</em>` : ''}<i class="einblick-pf">${svgI('chevron')}</i></button>
    <div class="einblick-i">${inhalt || ''}</div></div>`;
}
// Aufklappen ohne die ganze Ansicht neu zu zeichnen: die Liste darunter
// bleibt stehen, nur der Inhalt des Einblicks entsteht.
function einblickBinden(wurzel){
  (wurzel || document).querySelectorAll('[data-einblick] > .einblick-k').forEach(k => {
    // Wer schon offen gezeichnet wird (nach einer neuen Partie, einem anderen
    // Zeitraum), geht nicht noch einmal auf: sein Inhalt wird hier verdrahtet,
    // sonst ließ sich im Netz danach kein Gesicht mehr antippen.
    if(k.parentElement.dataset.einblick === 'netz' && k.parentElement.classList.contains('auf')) _netzBinden(k.parentElement);
    k.onclick = () => {
      const box = k.parentElement, key = box.dataset.einblick;
      const auf = !_einblickAuf(key);
      const offen = einblickOffen.split(' ').filter(k => k && k !== key);
      if(auf) offen.push(key);
      einblickOffen = offen.join(' ');
      const i = box.querySelector('.einblick-i');
      if(auf && !i.innerHTML.trim()){
        try { i.innerHTML = EINBLICK[key].inhalt() || ''; } catch(err){ i.innerHTML = ''; }
        bindDetailLinks(i);
        if(EINBLICK[key].nach) EINBLICK[key].nach(i);
      }
      box.classList.toggle('auf', auf);
      k.setAttribute('aria-expanded', String(auf));
    };
  });
}
function bindDetailLinks(el){
  el.querySelectorAll('[data-detail]').forEach(x => {
    x.onclick = () => sheetNav(() => showPlayer(x.dataset.detail));
  });
  // Die Duos eines Einblicks entstehen erst beim Aufklappen und waren damit
  // nach dem Binden der Ansicht gar nicht mehr erreichbar.
  el.querySelectorAll('[data-team]').forEach(x => {
    x.onclick = () => { const [a, b] = x.dataset.team.split('|'); if(a && b) showTeam(a, b); };
  });
}


// Die Rollen-Landkarte: wo jemand spielt und wo er besser ist — das
// Positionsprofil [§C44], nicht die Positions-Rangliste. Waagerecht der
// Anteil der Partien im Sturm, senkrecht die Leistung je Partie im Sturm
// gegen die in der Abwehr (`rA − rD`), beides aus `positionsLage`: eine
// Rechnung für jede Frage nach der Position eines Spielers.
//
// Vorher kreuzten sich hier die Werte der Positions-Rangliste vorn und
// hinten (`positionsListe`). Beide fragen, wer auf einer Position der Beste
// der Liga ist, und wachsen mit der Gesamtstärke: das Bild war eine
// Diagonale, die Starken oben rechts, die Schwachen unten links „auf beiden
// unter der Mitte" — über die Rolle sagte es nichts, und wer schwächer
// spielt, stand immer schlecht da. `rA − rD` misst jeden gegen den eigenen
// Schnitt; ein schwacher Spieler, der vorn besser ist als hinten, steht so
// hoch wie ein starker.
//
// Die senkrechte Achse ist um null symmetrisch und reicht mindestens zehn
// Prozentpunkte: bei kleinen Abständen hätte eine Achse vom größten Betrag
// aus drei Prozentpunkte über den halben Kasten gezogen. Das Band um null
// ist `staerker` 'beide' — dieselbe Grenze wie die hell gezeichnete Rolle
// im Profil, sonst stünde dort „gleichauf" und hier „im Sturm stärker".
// Eine Mindestzahl an Partien gibt es nicht: wenige Partien zieht die
// Rechnung schon zum eigenen Schnitt, also nahe an die Mitte; das Gesicht
// ist dann kleiner.
//
// Der Name steht unter jedem Gesicht: Initialen allein reichen nicht (Leo
// und Leon, Jane und Jannik). Zwei Gesichter samt Namen, die aufeinander
// fielen, werden auseinandergeschoben, und nie in die Zeilen der
// Feldnamen oben und unten.
// Wer im Bild steht: die ganze Liga, solange sie hineinpasst, sonst die
// vierzehn mit den meisten Partien. Mit neunundzwanzig Spielern lagen
// Gesichter und Namen auf dem Kreis und in der Landkarte übereinander, und
// zu lesen war keiner. Die Rangliste darunter nennt weiter alle.
const EINBLICK_KOEPFE = 14;
function _einblickKoepfe(){
  const da = activePlayers();
  if(da.length <= EINBLICK_KOEPFE) return da;
  const n = p => matchesOfPlayer(p.id, matches).length;
  const oben = new Set(da.slice().sort((a, b) => n(b) - n(a)).slice(0, EINBLICK_KOEPFE).map(p => p.id));
  return da.filter(p => oben.has(p.id));
}
function _einblickNur(){
  return activePlayers().length > EINBLICK_KOEPFE
    ? `<p class="rk-n">Im Bild stehen die ${EINBLICK_KOEPFE} Spieler mit den meisten Partien.</p>` : '';
}

// Wie viele Reihen die Gesichter eines Bands brauchen: je Hälfte die Summe
// ihrer Breiten durch die Breite der Hälfte.
function _einblickReihen(liste, halb){
  const summe = r => liste.filter(x => x.rechts === r).reduce((a, x) => a + x.b, 0);
  return Math.ceil(Math.max(summe(true), summe(false)) / halb);
}
// Schiebt Gesichter mit Namen auseinander, die übereinander liegen. Jedes
// bleibt in seinem Kasten (`x0`, `x1`, `y0`, `y1`). `ueber` sagt, wie weit
// zwei sich überdecken. Zuerst die kürzere Richtung; hält der Kasten dort
// dagegen, dann die andere. Auf genau demselben Punkt entscheidet die
// Reihenfolge, sonst gab es keine Richtung. Steht einer am Rand, nimmt der
// andere den ganzen Weg: sonst ging es quer weiter, in den nächsten
// Nachbarn, und zurück. Die Antwort sagt, ob am Ende alle frei stehen; ein
// halbes Pixel zählt nicht, sonst galt eine Karte, die längst passte, als voll.
function _einblickSchieben(lage, ueber){
  const halten = p => { p.x = Math.max(p.x0, Math.min(p.x1, p.x)); p.y = Math.max(p.y0, Math.min(p.y1, p.y)); };
  lage.forEach(halten);
  for(let n = 0; n < 160; n++){
    let bewegt = false;
    for(let i = 0; i < lage.length; i++) for(let j = i + 1; j < lage.length; j++){
      const p = lage[i], q = lage[j];
      let {ox, oy} = ueber(p, q);
      if(ox <= .5 || oy <= .5) continue;
      bewegt = true;
      const schieben = (achse, um) => {
        const s = (q[achse] - p[achse] || (j - i)) > 0 ? 1 : -1, vor = Math.abs(q[achse] - p[achse]);
        p[achse] -= s * um / 2; q[achse] += s * um / 2; halten(p); halten(q);
        for(const [x, v] of [[q, s], [p, -s]]){
          const rest = um - Math.abs(Math.abs(q[achse] - p[achse]) - vor);
          if(rest > .01){ x[achse] += v * rest; halten(x); }
        }
      };
      schieben(oy < ox ? 'y' : 'x', Math.min(ox, oy));
      ({ox, oy} = ueber(p, q));
      if(ox > 0 && oy > 0) schieben(oy < ox ? 'x' : 'y', oy < ox ? ox : oy);
    }
    if(!bewegt) return true;
  }
  return false;
}
// Wo jeder auf der Karte steht. `mehr` macht sie um so viele Reihen höher;
// der Platz geht dorthin, wo die meisten Reihen stehen: in das Band der
// Gleichstarken oder in die Felder darüber und darunter.
function _einblickLage(pkt, mehr){
  // So breit, wie sie auf dem Telefon steht: gerechnet mit 300 px, rückten auf
  // einem schmalen Namen und Gesichter wieder übereinander.
  const W = Math.max(220, Math.min(300, (window.innerWidth || 360) - 56)), H = 270 + mehr * 50, ZEILE = 20, NAME = 12, MX = W / 2, MY = H / 2;
  const skala = Math.max(.10, ...pkt.map(p => Math.abs(p.d)));
  const halb = MY - ZEILE - 16 - NAME;
  // Das Band der Gleichstarken ist so hoch, wie seine Gesichter Reihen
  // brauchen, je Hälfte gezählt: mit den Jahren gleichen sich Sturm und
  // Abwehr an, und dann lagen dort zehn Namen in einer Zeile übereinander.
  // Darüber und darunter teilt sich der Rest der Skala den übrigen Platz.
  const reihen = st => _einblickReihen(pkt.filter(p => p.st === st).map(p => ({rechts:p.a >= .5, b:Math.max(30, pname(p.id).length * 6.6 + 4) + 3})), MX);
  const eng = reihen('beide'), gleich = eng + (eng >= Math.max(reihen('atk'), reihen('def')) ? mehr : 0);
  const band = Math.max(.03 / skala * halb, Math.min(halb * .75, gleich * (30 + NAME) / 2));
  const X = a => 26 + a * (W - 52), Y = d => MY - (Math.abs(d) <= .03 ? d / .03 * band
    : Math.sign(d) * (band + (Math.abs(d) - .03) / (skala - .03) * (halb - band)));
  const o = MY - band, u = MY + band;
  // Die Breite des Namens aus der Schrift, die ihn zeichnet; ohne Leinwand
  // (Rechentests ohne Browser) geschätzt.
  let stift = null;
  try { stift = document.createElement('canvas').getContext('2d'); stift.font = `600 11px ${getComputedStyle(document.body).fontFamily}`; } catch(e){ stift = null; }
  const breite = t => Math.ceil((stift ? stift.measureText(t).width : t.length * 6.8) * 1.08) + 4;
  // Das eigene Feld als Kasten: rechts oder links der Mitte, über, in oder
  // unter dem Band. Johannes, knapp unter dem Band, rutschte beim Schieben
  // sonst auf die Nulllinie und las sich als „gleichauf", während die Liste
  // darunter ihn in der Abwehr stärker nannte.
  const lage = pkt.map((p, i) => {
    const px = Math.round(22 + 8 * Math.min(1, Math.sqrt(p.g / 200)));
    const r = px / 2, hw = Math.max(r, breite(pname(p.id)) / 2), rechts = p.a >= .5;
    const oben = ZEILE + r + 2, unten = H - ZEILE - NAME - r - 2;
    return {id:p.id, px, r, hw, x:X(p.a), y:Y(p.d), i, a:p.a, st:p.st,
      x0:rechts ? Math.max(MX + 2, hw + 1) : hw + 1, x1:rechts ? W - hw - 1 : Math.min(MX - 2, W - hw - 1),
      y0:p.st === 'atk' ? oben : p.st === 'def' ? u + 2 : o, y1:p.st === 'atk' ? o - 2 : p.st === 'def' ? unten : u};
  });
  const ueber = (p, q) => ({ox:p.hw + q.hw + 2 - Math.abs(q.x - p.x),
    oy:Math.min(p.y + p.r + NAME, q.y + q.r + NAME) - Math.max(p.y - p.r, q.y - q.r) + 2});
  return {frei:_einblickSchieben(lage, ueber), W, H, MX, ZEILE, o, u, lage};
}
function _einblickRollen(){
  const pkt = _einblickKoepfe().map(p => {
    const L = positionsLage(posPerfFrom(p.id, matches));
    return {id:p.id, g:L.aG + L.dG, a:L.anteil, d:L.rA - L.rD, st:L.staerker};
  }).filter(p => p.g > 0).sort((p, q) => q.g - p.g);
  if(!pkt.length) return `<p class="einblick-leer">Die Landkarte füllt sich mit der ersten Partie</p>`;
  // Passen nicht alle nebeneinander, wird die Karte höher: vierzehn lange
  // Namen in derselben Hälfte haben in der flachen keinen Platz.
  let bild;
  for(let mehr = 0; mehr <= 10; mehr++){ bild = _einblickLage(pkt, mehr); if(bild.frei) break; }
  const {W, H, MX, ZEILE, o, u, lage} = bild;
  // Die Felder: oben rechts und unten links spielt jemand meist dort, wo er
  // besser ist; diese beiden sind getönt. Was sie bedeuten, steht darunter
  // mit den Namen. In den Ecken der Karte stand es noch einmal, zweimal
  // „stärkeren" und zweimal „schwächeren", und keiner gehörte sichtbar dazu.
  const feld = p => p.st === 'beide' ? 'b' : p.st === 'atk' ? (p.a >= .5 ? 'pv' : 'sv') : (p.a < .5 ? 'ph' : 'sh');
  const gruppen = {pv:[], ph:[], sv:[], sh:[], b:[]};
  pkt.forEach(p => gruppen[feld(p)].push(pname(p.id)));
  const WO = {pv:'Öfter im Sturm, dort auch stärker', ph:'Öfter in der Abwehr, dort auch stärker',
    sv:'Öfter in der Abwehr, im Sturm stärker', sh:'Öfter im Sturm, in der Abwehr stärker', b:'Auf beiden Positionen gleich stark'};
  const liste = ['pv', 'ph', 'sv', 'sh', 'b'].filter(k => gruppen[k].length)
    .map(k => `<span class="f-${k}"><small>${esc(WO[k])}</small><b>${esc(_namenListe(gruppen[k]))}</b></span>`).join('');
  return `<div class="rk" style="--b:${W};--h:${H}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="rkO" x1="1" y1="0" x2="0" y2="1"><stop offset="0"/><stop offset="1" stop-opacity=".15"/></linearGradient>
      <linearGradient id="rkU" x1="0" y1="1" x2="1" y2="0"><stop offset="0"/><stop offset="1" stop-opacity=".15"/></linearGradient></defs>
      <rect class="rk-q" x="${MX}" y="0" width="${MX}" height="${o.toFixed(1)}" fill="url(#rkO)"/>
      <rect class="rk-q" x="0" y="${u.toFixed(1)}" width="${MX}" height="${(H - u).toFixed(1)}" fill="url(#rkU)"/>
      <rect class="rk-b" x="0" y="${o.toFixed(1)}" width="${W}" height="${(u - o).toFixed(1)}"/>
      <line class="rk-m" x1="${MX}" x2="${MX}" y1="${ZEILE}" y2="${H - ZEILE}"/>
    </svg>
    <span class="rk-f o">im Sturm stärker</span><span class="rk-f u">in der Abwehr stärker</span>
    ${lage.map(p => `<span class="rk-p" data-detail="${esc(p.id)}" style="left:${(p.x / W * 100).toFixed(2)}%;top:${(p.y / H * 100).toFixed(2)}%;--r:${p.r}px;--i:${p.i}">${rcpAvHtml(p.id, p.px, {})}<b>${esc(pname(p.id))}</b></span>`).join('')}</div>
    <div class="rk-ax"><span>← öfter in der Abwehr</span><span>öfter im Sturm →</span></div>
    <div class="rk-l">${liste}</div>${_einblickNur()}`;
}

// Das Netz der Duos: jede Linie ein Duo ab `DUOS_AB` Partien, so dick, wie
// oft es zusammen gespielt hat, und gefärbt danach, ob es zusammen besser
// oder schlechter spielt, als die Elo der vier erwarten lässt [§C25].
//
// Vorher färbte die rohe Siegquote (ab 60 % grün, bis 40 % rot): zwei
// schwächere Spieler waren zusammen immer rot, auch wenn sie weit besser
// spielten, als ihre Elo erwarten ließ, und zwei Starke immer grün. Jetzt
// dieselbe Leistung wie im Positionsprofil [§C44]: Sieg und Tore gegen die
// Erwartung der Partie (`exp_a`), je zur Hälfte, als Summe zum Schnitt null
// gezogen (`POS_SCHRUMPF`) — wenige gemeinsame Partien sagen wenig. Bis drei
// Prozentpunkte steht ein Duo grau, wie die Grenze von `staerker`; darüber
// wächst die Deckkraft mit dem Betrag, gemessen am größten im Bild und
// mindestens zehn Prozentpunkten.
//
// Gezeichnet ist jedes Duo der Liste darunter. Eine Weile standen nur die
// achtzehn meistgespielten da, weil alle zusammen ein Knäuel waren: das Netz
// nannte „ab 4 Partien" und ließ die Hälfte weg. Jetzt hält sich zurück, wer
// nichts zu sagen hat — was wie erwartet spielt, ist ein Haar, darüber
// liegen die Duos mit einer Aussage, das stärkste zuoberst. Auf dem Kreis stehen häufige Partner
// nebeneinander (gierig, vom Spieler mit den meisten Partien aus, je der
// mit den meisten gemeinsamen Partien mit dem zuletzt gesetzten): in der
// Reihenfolge der Spielerliste kreuzten die Linien wild über die Mitte.
// Die Linien biegen sich leicht zur Mitte, damit sie sich an den Gesichtern
// nicht überdecken. Der Name steht unter jedem Gesicht; vorher stand eine
// Liste „Im Uhrzeigersinn ab oben" darunter, und die Gesichter waren mit
// gleichen Initialen nicht zuzuordnen. Ein Tippen auf eine Linie öffnet das
// Duo, auf ein Gesicht hebt es dessen Linien hervor (`_netzBinden`).
function _einblickNetz(){
  const ids = _einblickKoepfe().map(p => p.id);
  const leer = `<p class="einblick-leer">Ein Duo erscheint hier ab ${DUOS_AB} gemeinsamen Partien</p>`;
  if(ids.length < 2) return leer;
  const dabei = new Set(ids), spiele = {}, duo = {};
  ids.forEach(id => { spiele[id] = 0; });
  matches.forEach(m => {
    const e = m.exp_a != null ? m.exp_a : .5;
    [[m.a1, m.a2, m.winner === 'A', m.score_a, m.score_b, e], [m.b1, m.b2, m.winner === 'B', m.score_b, m.score_a, 1 - e]]
      .forEach(([x, y, w, gf, ga, ex]) => {
        if(dabei.has(x)) spiele[x]++;
        if(dabei.has(y)) spiele[y]++;
        if(!dabei.has(x) || !dabei.has(y)) return;
        const k = paarKey(x, y), d = duo[k] = duo[k] || {g:0, s:0};
        d.g++; d.s += ((w ? 1 : 0) - ex + posTorLeistung(gf, ga, ex)) / 2;
      });
  });
  // Dieselbe Schwelle wie die Liste darunter: die Zeile des Netzes nennt sie.
  const ks = Object.keys(duo).filter(k => duo[k].g >= DUOS_AB);
  if(!ks.length) return leer;
  const mit = (a, b) => (duo[paarKey(a, b)] || {g:0}).g;
  const rest = ids.slice().sort((a, b) => spiele[b] - spiele[a]), ring = [rest.shift()];
  while(rest.length){
    const z = ring[ring.length - 1];
    let bi = 0;
    rest.forEach((id, i) => { if(mit(z, id) > mit(z, rest[bi])) bi = i; });
    ring.push(rest.splice(bi, 1)[0]);
  }
  // Der Name steht außen am Kreis: über dem Gesicht in der oberen Hälfte,
  // darunter in der unteren. Unter jedem Gesicht lag er in der oberen Hälfte
  // mitten in den Linien, die dort zusammenlaufen.
  const n = ring.length, W = 300, H = 290, RX = 120, RY = 108, cx = 150, cy = 145, lage = {};
  ring.forEach((id, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; lage[id] = [cx + Math.cos(a) * RX, cy + Math.sin(a) * RY, Math.sin(a) < -.01]; });
  const wert = k => duo[k].s / (duo[k].g + POS_SCHRUMPF);
  ks.sort((a, b) => Math.abs(wert(a)) - Math.abs(wert(b)));
  const skala = Math.max(.10, ...ks.map(k => Math.abs(wert(k))));
  const gmax = Math.max(1, ...ks.map(k => duo[k].g));
  const mitLinie = new Set();
  const bogen = k => {
    const [x, y] = k.split('|'), [x1, y1] = lage[x], [x2, y2] = lage[y];
    const qx = (x1 + x2) / 2 + (cx - (x1 + x2) / 2) * .35, qy = (y1 + y2) / 2 + (cy - (y1 + y2) / 2) * .35;
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}Q${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };
  const linien = ks.map((k, i) => {
    const v = wert(k), cls = v > .03 ? 'w' : v < -.03 ? 'l' : 'm';
    k.split('|').forEach(id => mitLinie.add(id));
    const kraft = Math.min(1, Math.abs(v) / skala), deck = cls === 'm' ? .16 : .28 + .72 * kraft * kraft;
    return `<path class="netz-l ${cls}" style="--i:${i}" data-duo="${esc(k)}" d="${bogen(k)}" stroke-width="${(cls === 'm' ? .8 : 1 + duo[k].g / gmax * 2.6).toFixed(1)}" stroke-opacity="${deck.toFixed(2)}"/>`;
  }).join('');
  // Die Trefferfläche liegt über allen Linien und ist breiter als die
  // dünnste: eine Linie von einem Pixel war mit dem Finger nicht zu treffen.
  const treffer = ks.map(k => `<path class="netz-t" data-team="${esc(k)}" data-v="${(wert(k) * 100).toFixed(1)}" d="${bogen(k)}" role="button" aria-label="${esc(_namenListe(k.split('|').map(pname)))}"/>`).join('');
  const gesichter = ring.map(id => `<span class="netz-p${lage[id][2] ? ' oben' : ''}${mitLinie.has(id) ? '' : ' still'}" data-netz="${esc(id)}" style="left:${(lage[id][0] / W * 100).toFixed(2)}%;top:${(lage[id][1] / H * 100).toFixed(2)}%">${rcpAvHtml(id, 28, {})}<b>${esc(pname(id))}</b></span>`).join('');
  return `<div class="netz"><svg viewBox="0 0 ${W} ${H}"><ellipse class="netz-r" cx="${cx}" cy="${cy}" rx="${RX}" ry="${RY}"/>${linien}${treffer}</svg>${gesichter}</div>
    <div class="netz-leg"><span class="w">besser als erwartet</span><span class="m">wie erwartet</span><span class="l">schlechter</span><span class="d">je dicker, desto öfter</span></div>
    <div class="netz-i">${_netzTafel(ks.map(k => [k, wert(k) * 100]))}</div>
    <p class="rk-n">Die Zahl sagt, wie weit ein Duo bei Siegen und Toren über oder unter der Erwartung liegt, in %-Punkten.</p>${_einblickNur()}`;
}
// Was unter dem Netz steht: zuerst das stärkste und das schwächste Duo, nach
// dem Tippen auf ein Gesicht jeder Partner dieses Spielers. Vorher blieb es
// beim Bild: welche Linie die beste war, musste man suchen, und
// ein Tippen auf ein Gesicht führte vom Netz weg ins Profil. Dorthin geht es
// jetzt aus der Tafel, auf ein Duo aus ihr oder von seiner Linie.
function _netzTafel(duos, id){
  const nach = duos.slice().sort((a, b) => b[1] - a[1]);
  const zahl = v => `<b class="num ${v > 3 ? 'w' : v < -3 ? 'l' : 'm'}">${mitVorz(v, 1)}</b>`;
  if(id) return `<div class="netz-k" data-detail="${esc(id)}"><b>${esc(pname(id))}</b><small>Zum Profil</small>${svgI('chevron')}</div>`
    + `<div class="netz-d">${nach.map(([k, v]) => { const p = k.split('|').find(x => x !== id);
      return `<span data-team="${esc(k)}">${rcpAvHtml(p, 20, {})}<i>${esc(pname(p))}</i>${zahl(v)}</span>`; }).join('')}</div>`;
  const kachel = (d, titel) => `<span class="netz-e" data-team="${esc(d[0])}"><small>${titel}</small>`
    + `<span class="sp-chips">${d[0].split('|').map(x => rcpAvHtml(x, 24, {})).join('')}${zahl(d[1])}</span><i>${esc(_namenListe(d[0].split('|').map(pname)))}</i></span>`;
  const o = nach[0], u = nach[nach.length - 1];
  return (o[1] > 3 ? kachel(o, 'Stärkstes Duo') : '') + (u[1] < -3 ? kachel(u, 'Schwächstes Duo') : '');
}
// Ein Gesicht antippen hebt seine Linien hervor, noch einmal nimmt es zurück.
function _netzBinden(wurzel){
  const netz = wurzel && wurzel.querySelector('.netz');
  if(!netz) return;
  const duos = [...netz.querySelectorAll('.netz-t')].map(t => [t.dataset.team, +t.dataset.v]), tafel = wurzel.querySelector('.netz-i');
  netz.querySelectorAll('.netz-p').forEach(p => { p.onclick = () => {
    const id = netz.dataset.wahl === p.dataset.netz ? '' : p.dataset.netz, seine = duos.filter(d => d[0].split('|').includes(id));
    if(id) netz.dataset.wahl = id; else delete netz.dataset.wahl;
    const mit = new Set(seine.flatMap(d => d[0].split('|')).concat(id));
    netz.querySelectorAll('.netz-l').forEach(l => l.classList.toggle('weg', !!id && !l.dataset.duo.split('|').includes(id)));
    netz.querySelectorAll('.netz-p').forEach(q => q.classList.toggle('weg', !!id && !mit.has(q.dataset.netz)));
    tafel.innerHTML = _netzTafel(id ? seine : duos, id);
    bindDetailLinks(tafel);
  }; });
}
