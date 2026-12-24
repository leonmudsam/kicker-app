// ╔═══ §3.7 ─── SAISON-POSITIONSVERLAUF (§C21 UI) ──────────────────────╗
//     Blatt mit den Tabellenplätzen einer Saison: eine Spalte je Spieltag,
//     eine Linie je Spieler. Ein Tippen auf Linie, Gesicht oder Zeile hebt
//     einen Spieler hervor und zeigt ihn darunter im Einzelnen; die Linien
//     bleiben dabei stehen, nur Klassen wechseln.
// ╚═════════════════════════════════════════════════════════════════════════╝

// Avatar-Helper für SVG: liefert ein <g>-Element mit Emoji ODER Initialen-Kreis.
// transform="translate(cx, cy)" wird vom Caller gesetzt; hier nur der innere Markup.
function _posvAvSvg(player, color, dataPid){
  const r = 11;
  if(!player){
    return `<g class="posv-end-av" data-pid="${esc(dataPid)}">
      <circle r="${r}" fill="var(--surface3)" stroke="${color}" stroke-width="1.5"/>
      <text text-anchor="middle" dominant-baseline="central" fill="var(--muted)" font-size="13" font-family="'Archivo Black',sans-serif">?</text>
    </g>`;
  }
  const em = player.avatar_id ? avatarEmoji(player.avatar_id) : null;
  if(em){
    return `<g class="posv-end-av" data-pid="${esc(dataPid)}">
      <circle r="${r}" fill="var(--surface3)" stroke="${color}" stroke-width="1.5"/>
      <text text-anchor="middle" dominant-baseline="central" font-size="14"
        font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji','Twemoji Mozilla',sans-serif">${em}</text>
    </g>`;
  }
  return `<g class="posv-end-av" data-pid="${esc(dataPid)}">
    <circle r="${r}" fill="${avColor(player.id)}" stroke="${color}" stroke-width="1.5"/>
    <text text-anchor="middle" dominant-baseline="central" fill="#0a0c0b" font-size="10"
      font-family="'Archivo Black',sans-serif">${esc(initials(player.name))}</text>
  </g>`;
}

// Wie sich der Platz eines Spielers vom vorletzten zum letzten Spieltag
// bewegt hat: positiv heißt aufwärts. `null` vor seinem ersten Spieltag.
function _posvBewegung(data, pid){
  const st = data.spielTage || [];
  const arr = data.positionsByDay[pid] || [];
  const jetzt = st.length ? arr[st[st.length - 1] - 1] : null;
  const vorher = st.length > 1 ? arr[st[st.length - 2] - 1] : null;
  if(jetzt == null) return null;
  if(vorher == null) return {neu:true, d:0};
  return {neu:false, d:vorher - jetzt};
}
function _posvJetzt(data, pid){
  const arr = data.positionsByDay[pid] || [];
  for(let i = arr.length - 1; i >= 0; i--) if(arr[i] !== null) return arr[i];
  return null;
}

// ── Die Farbe einer Linie ist die des Gesichts ───────────────────────
// Vorher verteilte eine eigene Liste zwölf Farben nach der Kennung: Leon
// trug ein magentafarbenes Gesicht und eine türkise Linie, und die
// magentafarbene Linie daneben gehörte Maxi. Wer der Farbe folgte, folgte
// dem Falschen. Teilen sich zwei Spieler eine Gesichtsfarbe, trägt der
// zweite sie heller, der dritte dunkler: die Linie bleibt in der Farbe des
// Gesichts, und die zwei sind auseinanderzuhalten. Nach der sortierten
// Kennung, damit niemand die Farbe wechselt, wenn sich die Tabelle dreht.
function posvFarben(ids){
  const mal = {}, farben = {};
  const misch = (hex, ziel, t) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (ziel - v) * t).toString(16).padStart(2, '0');
  }).join('');
  ids.slice().sort().forEach(id => {
    const c = avColor(id), k = mal[c] = (mal[c] || 0) + 1;
    farben[id] = k === 1 ? c : k % 2 === 0 ? misch(c, 255, Math.min(.8, .3 + k * .12)) : misch(c, 0, Math.min(.6, .1 + k * .1));
  });
  return farben;
}

// Der Platz an jedem Spieltag statt an jedem Kalendertag. Die Tabelle
// bewegt sich nur, wo gespielt wird: über den Dezember mit fünf Spieltagen
// liefen zwölf Tage gerade Linien, und die fünf Tage, um die es ging,
// drängten sich links. `null` vor dem ersten eigenen Spieltag.
function _posvPlaetze(data, pid){
  const arr = data.positionsByDay[pid] || [];
  return (data.spielTage || []).map(d => arr[d - 1] == null ? null : arr[d - 1]);
}
// Wer an welchem Spieltag am Tisch stand, mit Siegen und Niederlagen in
// der Folge der Partien: {Kennung: {Tag: [true, false, …]}}.
function _posvEinsaetze(data){
  const o = {};
  matchesInSeason(data.seasonId).slice().sort((a, b) => mts(a) - mts(b)).forEach(m => {
    const tag = new Date(mts(m)).getDate();
    [[m.a1, 'A'], [m.a2, 'A'], [m.b1, 'B'], [m.b2, 'B']].forEach(([id, seite]) => {
      if(!id) return;
      const je = o[id] || (o[id] = {});
      (je[tag] || (je[tag] = [])).push(m.winner === seite);
    });
  });
  return o;
}

// Die Zeichnung: eine Spalte je Spieltag, darunter sein Datum, eine Kurve
// je Spieler und am Ende sein Gesicht mit der Bewegung seit dem letzten
// Spieltag. Ein Punkt steht, wo der Spieler gespielt hat; läuft die Linie
// ohne Punkt durch eine Spalte, haben andere ihn bewegt. Auf Platz eins
// trägt der Punkt Gold. Die ersten drei laufen voll, der Rest leiser, wie
// in der Vorschau unter der Rangliste: elf gleich starke Linien waren ein
// Knäuel, in dem keine zu verfolgen war. Zwei Einheiten Luft bleiben
// zwischen zwei Gesichtern, auch bei einundzwanzig Spielern.
function _buildPositionChartSvg(data, einsaetze){
  const N = data.activeIds.length, st = data.spielTage || [], S = st.length;
  const ML = N >= 10 ? 28 : 24, MR = 62, MT = 16, MB = 34;
  const VB_W = 360, VB_H = Math.max(236, MT + MB + (N - 1) * 25);
  const PW = VB_W - ML - MR, PH = VB_H - MT - MB;
  const xOf = i => ML + (S <= 1 ? PW - 8 : 6 + i / (S - 1) * (PW - 14));
  const yOf = pos => MT + (N <= 1 ? PH / 2 : (pos - 1) / (N - 1) * PH);
  const f = v => v.toFixed(1);

  const spalten = st.map((d, i) => `<line x1="${f(xOf(i))}" x2="${f(xOf(i))}" y1="${MT - 8}" y2="${f(MT + PH + 10)}"/>`).join('');
  let yTicks = '';
  for(let p = 1; p <= N; p++) yTicks += `<text class="posv-y-tick${p === 1 ? ' eins' : ''}" x="${ML - 12}" y="${f(yOf(p))}">${p}</text>`;
  // Die Daten von rechts: der letzte Spieltag trägt seins immer, davor
  // jedes, das noch Platz hat. Von links gezählt standen „25" und „26" als
  // „2526" übereinander.
  let xTicks = '', frei = Infinity;
  for(let i = S - 1; i >= 0; i--){
    if(frei - xOf(i) < 22) continue;
    frei = xOf(i);
    xTicks = `<text class="posv-x-tick" x="${f(xOf(i))}" y="${f(MT + PH + 25)}">${st[i]}.</text>` + xTicks;
  }

  const folge = data.activeIds
    .map(id => ({id, lastPos:_posvJetzt(data, id)}))
    .filter(o => o.lastPos !== null)
    .sort((a, b) => a.lastPos - b.lastPos);
  const pm = pmap(), rp = S > 14 ? 2.3 : 3.1;
  let lines = '', hits = '', dots = '', ends = '';
  // Von hinten nach vorn: die Linie des Ersten liegt oben.
  folge.slice().reverse().forEach(o => {
    const pid = o.id, k = folge.indexOf(o), leise = k > 2 ? ' leise' : '';
    const color = data.colorOf[pid] || '#888', plaetze = _posvPlaetze(data, pid);
    const war = (einsaetze || {})[pid] || {};
    const pts = [];
    plaetze.forEach((p, i) => { if(p !== null) pts.push({x:xOf(i), y:yOf(p), p, tag:st[i]}); });
    if(!pts.length) return;
    const d = _posvPfad(pts);
    lines += `<path class="posv-line${leise}" data-pid="${esc(pid)}" d="${d}" stroke="${color}" pathLength="1" style="--k:${k}"/>`;
    hits += `<path class="posv-line-hit" data-pid="${esc(pid)}" d="${d}"/>`;
    pts.forEach(q => {
      if(!war[q.tag]) return;
      dots += `<circle class="posv-dot${leise}${q.p === 1 ? ' eins' : ''}" data-pid="${esc(pid)}" cx="${f(q.x)}" cy="${f(q.y)}" r="${q.p === 1 ? rp + .7 : rp}" fill="${color}"/>`;
    });
    const e = pts[pts.length - 1], avX = VB_W - 42;
    if(avX - e.x > 14) lines += `<path class="posv-line zum${leise}" data-pid="${esc(pid)}" d="M${f(e.x)} ${f(e.y)}L${f(avX - 11)} ${f(e.y)}" stroke="${color}" pathLength="1" style="--k:${k}"/>`;
    ends += `<g transform="translate(${f(avX)},${f(e.y)})">${_posvAvSvg(pm[pid], color, pid)}</g>`;
    const bw = _posvBewegung(data, pid);
    const txt = !bw ? '' : bw.neu ? 'neu' : bw.d > 0 ? '▲' + bw.d : bw.d < 0 ? '▼' + Math.abs(bw.d) : '';
    if(txt) ends += `<text class="posv-end-d ${!bw || bw.neu ? '' : bw.d > 0 ? 'auf' : 'ab'}" data-pid="${esc(pid)}" x="${f(avX + 16)}" y="${f(e.y)}">${txt}</text>`;
  });

  return `<svg class="posv-svg" viewBox="0 0 ${VB_W} ${f(VB_H)}" preserveAspectRatio="xMinYMin meet" xmlns="http://www.w3.org/2000/svg">
    <g class="posv-grid">${spalten}</g>
    ${yTicks}
    ${xTicks}
    <g>${hits}</g>
    <g>${lines}</g>
    <g>${dots}</g>
    <g class="posv-wahl-g" data-ml="${ML}"></g>
    <g>${ends}</g>
  </svg>`;
}

// Die Kurve eines Spielers von Tag zu Tag. Sie steht an EINER Stelle, weil
// Blatt und Vorschau dieselbe Linie zeichnen [§C27]: zwei Formeln für die
// Kurve hätten in der Karte unter der Rangliste einen anderen Verlauf
// gezeigt als im Blatt, das sie öffnet.
function _posvPfad(pts){
  if(pts.length === 1){
    return `M ${(pts[0].x-2).toFixed(1)} ${pts[0].y.toFixed(1)} L ${(pts[0].x+2).toFixed(1)} ${pts[0].y.toFixed(1)}`;
  }
  // Dieselbe Kurve wie jede Grafik der App [`glattPfad`]: hier stand eine
  // eigene, die an jedem Tag waagrecht ansetzte und so jeden Platz als
  // kleine Stufe zeigte.
  return glattPfad(pts.map(p => [p.x, p.y]));
}

// Die Vorschau unter der Rangliste: derselbe Verlauf wie im Blatt, nur
// vereinfacht — jede Linie, aber ohne Gesichter, ohne Achsen und ohne
// Bewegung am Ende. Sie zeigte vorher die Elo der ersten drei, also eine
// andere Grafik als das Blatt, das sie öffnet: wer tippte, sah etwas
// anderes, als die Karte versprochen hatte. Die ersten drei tragen ihre
// Linie voll, alle übrigen leise; darunter stehen sie mit Platz und Farbe,
// weil die Grafik keine Namen trägt.
function posvVorschauHtml(sid){
  const data = getSeasonPositionHistory(sid);
  if(data.empty || !data.activeIds.length || !data.lastDay) return '';
  const ids = data.activeIds.filter(id => _posvJetzt(data, id) !== null)
    .sort((a, b) => _posvJetzt(data, a) - _posvJetzt(data, b));
  if(ids.length < 2) return '';
  return posvMiniSvg({N:data.activeIds.length, D:data.lastDay, st:data.spielTage || [],
    r:ids.map(id => [id, (data.positionsByDay[id] || []).map(p => p === null ? 0 : p), data.colorOf[id] || '#888'])});
}

// Die Zeichnung der Vorschau, aus Zahlen statt aus der Liga: so zeichnet
// ein Fun Fact „Stand des Monats" denselben Verlauf wie die Karte unter der
// Rangliste [§C27], aus dem Stand seines Tages und nicht aus dem von heute.
// `o.r` ist nach dem Platz am letzten Tag geordnet: [id, Plätze je Tag ab
// dem ersten (0 = noch nicht gespielt), Farbe]; gezeichnet werden davon nur
// die Spieltage (`o.st`), eine Spalte je Tag wie im Blatt. `o.hl` hebt
// Spieler hervor, die übrigen der ersten drei bleiben voll, der Rest leise.
// `o.nummern` stellt den Platz vor den Namen der Legende; ein Fun Fact lässt
// ihn weg, weil sein Titel den Platz schon nennt.
function posvMiniSvg(o){
  const N = Math.max(1, o.N | 0), D = Math.max(1, o.D | 0), r = o.r || [];
  const st = (o.st || []).filter(d => d >= 1 && d <= D);
  if(!st.length) st.push(D);
  // Links steht die letzte Platzzahl: „12" ragte bei 16 Pixeln Rand aus
  // der Grafik, sobald die Liga zweistellig wurde.
  const W = 320, H = 132, ML = N >= 10 ? 24 : 18, MR = 8, MT = 8, MB = 8, S = st.length;
  const PW = W - ML - MR, PH = H - MT - MB;
  const xOf = i => ML + (S <= 1 ? PW / 2 : i / (S - 1) * PW);
  const yOf = pos => MT + (N <= 1 ? PH / 2 : (pos - 1) / (N - 1) * PH);
  const hl = new Set(o.hl || []), platz = id => r.findIndex(z => z[0] === id) + 1;
  const vorn = id => hl.size ? hl.has(id) || platz(id) <= 3 : platz(id) <= 3;
  let linien = '', punkte = '';
  // Von hinten nach vorn gezeichnet: die Linie des Ersten liegt oben.
  r.slice().reverse().forEach(([id, arr, c]) => {
    const pts = [];
    st.forEach((d, i) => { const p = (arr || [])[d - 1]; if(p > 0) pts.push({x:xOf(i), y:yOf(p)}); });
    if(!pts.length) return;
    const v = vorn(id), k = v ? '' : ' leise';
    linien += `<path class="posv-mini-l${k}${hl.has(id) ? ' hl' : ''}" d="${_posvPfad(pts)}" stroke="${c}"/>`;
    const e = pts[pts.length - 1];
    punkte += `<circle class="posv-mini-p${k}" cx="${e.x.toFixed(1)}" cy="${e.y.toFixed(1)}" r="${v ? 3.4 : 2.2}" fill="${c}"/>`;
  });
  const raster = st.map((_, i) => `<line x1="${xOf(i).toFixed(1)}" x2="${xOf(i).toFixed(1)}" y1="2" y2="${H - 2}"/>`).join('');
  const pm = pmap();
  // Höchstens vier Namen; die Genannten zuerst gewählt, dann die ersten
  // drei, gezeigt in der Reihenfolge der Plätze: mit drei vorn und zwei
  // Genannten auf Platz 6 und 7 fiel sonst ein Genannter aus der Legende.
  const vl = r.filter(z => vorn(z[0]));
  const legende = vl.filter(z => hl.has(z[0])).concat(vl.filter(z => !hl.has(z[0]))).slice(0, 4)
    .sort((a, b) => platz(a[0]) - platz(b[0])).map(([id, , c]) => `<span style="--c:${c}"><i></i>`
    + (o.nummern === false ? '' : `<b class="num">${platz(id)}.</b>`) + `${esc((pm[id] || {}).name || '?')}</span>`).join('');
  return `<span class="posv-mini"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
    + `<g class="posv-mini-r">${raster}</g>`
    + `<text class="posv-mini-y eins" x="${ML - 9}" y="${yOf(1).toFixed(1)}">1</text>`
    + `<text class="posv-mini-y" x="${ML - 9}" y="${yOf(N).toFixed(1)}">${N}</text>`
    + `${linien}${punkte}</svg><span class="posv-mini-lg">${legende}</span></span>`;
}

// Der Verlauf eines Spielers in einer Zeile der Tabelle, so klein wie ein
// Wort: eine Säule je Spieltag, so hoch wie sein Platz, golden, wo er vorn
// lag, leise, wo er nicht gespielt hat. Eine zweite Linie sagte dasselbe wie
// die Grafik darüber und war mit 56 Pixeln Breite nur ein Strich mit Knick.
function _posvSaeulen(data, pid, war){
  const N = Math.max(1, data.activeIds.length), pl = _posvPlaetze(data, pid), S = pl.length;
  if(!S) return '<svg class="posv-sl" viewBox="0 0 72 22" aria-hidden="true"></svg>';
  const schritt = 72 / Math.max(S, 6), b = Math.max(1.6, Math.min(7, schritt - 2)), x0 = 72 - S * schritt;
  const f = v => v.toFixed(1);
  return `<svg class="posv-sl" viewBox="0 0 72 22" aria-hidden="true">${pl.map((p, i) => {
    const x = f(x0 + i * schritt + (schritt - b));
    if(p === null) return `<rect class="leer" x="${x}" y="20" width="${f(b)}" height="2" rx="1"/>`;
    const h = 4 + (N <= 1 ? 18 : (N - p) / (N - 1) * 18);
    return `<rect class="${p === 1 ? 'eins' : ''}${war[data.spielTage[i]] ? '' : ' still'}" x="${x}" y="${f(22 - h)}" width="${f(b)}" height="${f(h)}" rx="${f(Math.min(2, b / 2))}"/>`;
  }).join('')}</svg>`;
}
function _posvBwHtml(bw){
  return !bw ? '' : bw.neu ? '<span class="posv-bw neu">neu</span>'
    : bw.d > 0 ? `<span class="posv-bw auf num">▲${bw.d}</span>`
    : bw.d < 0 ? `<span class="posv-bw ab num">▼${Math.abs(bw.d)}</span>` : '<span class="posv-bw num">–</span>';
}

// Die Tabelle des letzten Stands: Platz, Gesicht, Name, Verlauf, Bewegung
// und Elo. Sie ist zugleich die Wahl des Spielers — ein Hinweis „Linie
// antippen" erklärte vorher, wie man die Grafik bedient.
function _posvTabelle(data, einsaetze){
  const pm = pmap();
  const ids = data.activeIds.filter(id => _posvJetzt(data, id) !== null)
    .sort((a, b) => _posvJetzt(data, a) - _posvJetzt(data, b));
  return `<div class="posv-tab">${ids.map((id, k) => {
    const elo = data.finalElo[id];
    return `<div class="posv-row${_posvJetzt(data, id) === 1 ? ' eins' : ''}" data-pid="${esc(id)}" style="--k:${k};--c:${data.colorOf[id] || '#888'}">`
      + `<b class="posv-pl num">${_posvJetzt(data, id)}.</b>${pm[id] ? avHtml(pm[id], '', {px:28}) : ''}`
      + `<span class="posv-nm">${esc((pm[id] || {}).name || '?')}</span>${_posvSaeulen(data, id, einsaetze[id] || {})}${_posvBwHtml(_posvBewegung(data, id))}`
      + `<span class="posv-elo num">${elo === undefined ? '–' : mitMinus(Math.round(elo))}</span></div>`;
  }).join('')}</div>`;
}

// Der größte Sprung und der tiefste Fall von einem Spieltag auf den
// nächsten. In elf Linien sucht man sie; hier stehen sie mit Gesicht, und
// ein Tippen hebt die Linie hervor. Ein einzelner Platz ist kein Sprung,
// und wer an seinem ersten Spieltag einsteigt, ist nicht gesprungen. Bei
// Gleichstand der jüngere.
function _posvSpruenge(data){
  let auf = null, ab = null;
  data.activeIds.forEach(pid => {
    const pl = _posvPlaetze(data, pid);
    for(let i = 1; i < pl.length; i++){
      if(pl[i] === null || pl[i - 1] === null) continue;
      const z = {pid, von:pl[i - 1], zu:pl[i], tag:data.spielTage[i], d:pl[i - 1] - pl[i]};
      if(z.d >= 2 && (!auf || z.d > auf.d || (z.d === auf.d && z.tag > auf.tag))) auf = z;
      if(z.d <= -2 && (!ab || z.d < ab.d || (z.d === ab.d && z.tag > ab.tag))) ab = z;
    }
  });
  return {auf, ab};
}
function _posvSprungHtml(data){
  const {auf, ab} = _posvSpruenge(data), pm = pmap();
  const monat = String(seasonLabel(data.seasonId)).split(' ')[0];
  const karte = (z, cls, titel) => !z || !pm[z.pid] ? '' : `<button type="button" class="posv-zug ${cls}" data-pid="${esc(z.pid)}">
      <span class="posv-zug-k">${titel}</span>
      <span class="posv-zug-m">${avHtml(pm[z.pid], '', {px:30})}<span class="posv-zug-t"><b>${esc(pm[z.pid].name)}</b>
        <small>am ${z.tag}. ${esc(monat)}</small></span></span>
      <span class="posv-zug-w num"><i>${z.von}.</i><svg viewBox="0 0 24 10" aria-hidden="true"><path d="M1 5h20M17 1l4 4-4 4"/></svg><b>${z.zu}.</b></span>
    </button>`;
  const html = karte(auf, 'auf', 'Größter Sprung') + karte(ab, 'ab', 'Tiefster Fall');
  return html ? `<div class="posv-zuege">${html}</div>` : '';
}

// Der gewählte Spieler: Wappen und Name führen in sein Profil, daneben die
// vier Zahlen der Saison, darunter ein Feld je Spieltag mit Platz, Datum
// und seinen Siegen und Niederlagen dieses Tages. Vorher standen „Platz" und
// „Platz 2 von 8" zweimal da, der Platz an jedem Kalendertag füllte den
// halben Bildschirm mit Tagen ohne Spiel, und die Partien der Saison liefen
// darunter als Reihe, ohne Bezug zu dem Tag, an dem sie gespielt wurden.
function _renderPosvDetail(el, data, hlId, einsaetze){
  if(!hlId){ el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  const p = pmap()[hlId], war = (einsaetze || {})[hlId] || {};
  const s = getSeasonPlayerStats(data.seasonId)[hlId] || {wins:0, losses:0, games:0};
  const pl = _posvPlaetze(data, hlId), da = pl.filter(x => x !== null);
  const jetzt = _posvJetzt(data, hlId), elo = data.finalElo[hlId];
  const vorn = pl.filter(x => x === 1).length;
  const zellen = pl.map((pos, i) => {
    const sp = war[data.spielTage[i]] || [];
    return `<span class="posv-tag${pos === null ? ' leer' : pos === 1 ? ' eins' : ''}${sp.length ? ' gespielt' : ''}" style="--k:${i}">`
      + `<small class="num">${data.spielTage[i]}.</small><b class="num">${pos === null ? '–' : pos}</b>`
      + `<em>${sp.map(w => `<i class="${w ? 'w' : 'l'}"></i>`).join('')}</em></span>`;
  }).join('');
  el.style.setProperty('--c', data.colorOf[hlId] || '#888');
  el.innerHTML = `<button type="button" class="posv-dk" title="Profil öffnen">${p ? avHtml(p, '', {ins:true, px:48, feuer:0}) : ''}
      <span class="posv-dk-t"><b>${esc(p ? p.name : '?')}</b><small>Platz ${jetzt} von ${data.activeIds.length}${
        vorn ? ' · ' + (vorn === 1 ? 'ein Spieltag' : vorn + ' Spieltage') + ' vorn' : ''}</small></span>${svgI('chevron')}</button>`
    + rcpZahlenHtml([
        {v:elo === undefined ? '–' : mitMinus(Math.round(elo)), l:'Elo'},
        {v:s.wins + '–' + s.losses, l:'Bilanz'},
        {v:s.games ? Math.round(s.wins / s.games * 100) + '\u00A0%' : '–', l:'Siegquote'},
        {v:da.length ? Math.min(...da) + '.' : '–', l:'Bester Platz', ton:vorn ? 'gold' : ''}
      ])
    + `<div class="nd-section">Spieltag für Spieltag</div><div class="posv-tz">${zellen}</div>`;
  const kopf = el.querySelector('.posv-dk');
  if(kopf && p) kopf.onclick = () => sheetNav(() => showPlayer(hlId));
}

// Die gewählte Linie trägt ihren Platz in jedem Punkt, an dem er sich
// geändert hat, dazu am ersten und am letzten Spieltag: die Achse steht
// links, und am rechten Rand musste man sie über die ganze Breite
// zurückverfolgen. Ist es enger als ein Punkt, fällt die Zahl weg.
function _posvWahlPunkte(g, data, pid, svg){
  if(!g) return;
  if(!pid){ g.innerHTML = ''; return; }
  const linie = svg.querySelector(`.posv-line[data-pid="${CSS.escape(pid)}"]`);
  const pl = _posvPlaetze(data, pid), S = pl.length, N = data.activeIds.length;
  if(!linie || !S){ g.innerHTML = ''; return; }
  const vb = svg.viewBox.baseVal, ML = +g.dataset.ml, PW = vb.width - ML - 62, PH = vb.height - 16 - 34;
  const c = data.colorOf[pid] || '#888', erster = pl.findIndex(x => x !== null);
  let frei = -99, out = '';
  pl.forEach((p, i) => {
    if(p === null || !(i === erster || i === S - 1 || p !== pl[i - 1])) return;
    const x = ML + (S <= 1 ? PW - 8 : 6 + i / (S - 1) * (PW - 14)), y = 16 + (N <= 1 ? PH / 2 : (p - 1) / (N - 1) * PH);
    if(x - frei < 17) return;
    frei = x;
    out += `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})"><circle r="8" fill="${c}"/><text>${p}</text></g>`;
  });
  g.innerHTML = out;
}

// Highlight-Logik: zentraler Click-Handler auf das Sheet-Root via Event-Delegation,
// damit wir keine pro-Element-Listener leaken müssen und SVG-Elemente innerhalb
// nachträglich gewechselt werden können. Die Zeilen der Tabelle, Sprung und
// Fall wählen denselben Spieler wie Linie und Gesicht.
function _attachPosvHighlight(rootEl, data, einsaetze){
  const chartHost = rootEl.querySelector('.posv-chart-host');
  const detailEl  = rootEl.querySelector('#posvDetail');
  let curHl = null;

  function applyHl(pid){
    if(pid && pid === curHl) pid = null; // gleiche Linie nochmal → reset
    curHl = pid;
    chartHost.classList.toggle('posv-dim', !!pid);
    rootEl.querySelectorAll('.posv-chart-host .hl, .posv-row.hl, .posv-zug.hl').forEach(el => el.classList.remove('hl'));
    if(pid){
      const q = `[data-pid="${CSS.escape(pid)}"]`;
      rootEl.querySelectorAll(`.posv-chart-host ${q}, .posv-row${q}, .posv-zug${q}`)
        .forEach(el => el.classList.add('hl'));
    }
    _posvWahlPunkte(chartHost.querySelector('.posv-wahl-g'), data, pid, chartHost.querySelector('.posv-svg'));
    _renderPosvDetail(detailEl, data, pid, einsaetze);
    // Aus der Tabelle gewählt steht die Grafik samt Einzelheiten oft über
    // dem Rand: ohne das änderte ein Tippen auf Platz neun nichts, was man sah.
    if(pid && chartHost.getBoundingClientRect().bottom < 120)
      chartHost.scrollIntoView({behavior:_bewegungRuhig() ? 'auto' : 'smooth', block:'start'});
  }

  rootEl.addEventListener('click', (e) => {
    // Das Detail selbst führt nicht weiter: ein Wappen darin ist kein Wechsel.
    if(detailEl.contains(e.target)) return;
    let target = e.target;
    let pid = null;
    while(target && target !== rootEl){
      if(target.dataset && target.dataset.pid && (chartHost.contains(target) || target.classList.contains('posv-row') || target.classList.contains('posv-zug'))){ pid = target.dataset.pid; break; }
      target = target.parentNode;
    }
    if(pid){
      e.stopPropagation();
      applyHl(pid);
      return;
    }
    if(curHl && chartHost.contains(e.target)) applyHl(null);
  });
}

// Hauptfunktion: öffnet das Sheet. Saison-Argument optional (default: aktuelle).
// Die Karte der Saison ist ein Knopf: sie klappt den Wähler der Saisons auf
// [§C27], und eine andere Saison zeichnet das Blatt an derselben Stelle neu,
// mit offenem Wähler (`wahlOffen`). Vorher zeigte das Blatt nur die
// laufende Saison, und eine vergangene war nur über ihren Rückblick zu
// erreichen, der den Verlauf gar nicht zeigt.
function showPositionHistory(seasonId, wahlOffen){
  if(!seasonId) seasonId = currentSeason().id;
  _sheetSetReopen(()=>showPositionHistory(seasonId));
  const data = getSeasonPositionHistory(seasonId);
  const sLabel = seasonLabel(seasonId);
  const wahl = saisonWaehlerHtml('posvSaisonwahl', seasonId, {attr:'posvsaison'});
  const wahlBinden = () => {
    const sheet = document.getElementById('sheet');
    const karte = sheet.querySelector('.posv-info-pill.wahl'), feld = sheet.querySelector('.posv-wahl');
    // Über das Attribut, nicht über die Eigenschaft gleichen Namens: die
    // liest sich wie die Frage nach einem Ruheständler, und die gibt es nur
    // über `sichtbar` und `ligaAktiv` [§C40].
    if(karte && feld) karte.onclick = () => {
      const auf = feld.hasAttribute('hidden');
      feld.toggleAttribute('hidden', !auf);
      karte.setAttribute('aria-expanded', String(auf));
      if(auf) saisonWaehlerZeigen(feld);
    };
    if(feld && !feld.hasAttribute('hidden')) saisonWaehlerZeigen(feld);
    sheet.querySelectorAll('[data-posvsaison]').forEach(b => b.onclick = () => {
      if(b.dataset.posvsaison !== seasonId) showPositionHistory(b.dataset.posvsaison, true);
    });
  };

  // Auch eine Saison ohne Verlauf trägt den Wähler: am Monatsanfang stand
  // sonst nur „Noch kein Verlauf", und der Vormonat war nicht zu erreichen.
  if(data.empty || data.activeIds.length === 0 || data.lastDay === 0){
    openSheet(`
      ${wahl ? `<div class="posv-wahl">${wahl}</div>` : ''}
      <div class="posv-empty">
        <div class="posv-empty-title">Noch kein Verlauf</div>
        <div>Sobald in dieser Saison die ersten Partien gespielt sind,<br>steht hier die Entwicklung der Tabellenplätze.</div>
      </div>
    `);
    wahlBinden();
    return;
  }

  const n = (data.spielTage || []).length;
  // Der Monat steht als Titel und nicht im Kleingedruckten: „Aktuelle
  // Saison" darüber und „Dezember 2026, Tag 22 von 31" in zwei Zeilen
  // darunter nannten zuerst, was der Name des Monats schon sagt.
  const subInfo = data.isCurrent ? `läuft, Tag ${data.lastDay} von ${data.totalDays}` : 'abgeschlossen';
  // Die Tage an der Spitze als Balken — dasselbe Bauteil wie im
  // Saison-Rückblick und auf der Meisterbühne [§C27].
  const podium = data.activeIds.filter(id => _posvJetzt(data, id) !== null)
    .sort((a, b) => _posvJetzt(data, a) - _posvJetzt(data, b)).slice(0, 3);
  const spitze = saisonSpitzeHtml(seasonId, podium), einsaetze = _posvEinsaetze(data);

  openSheet(`
    <div style="padding:0 0 8px">
      ${blattKopfHtml({ic:'trendUp', titel:'Positionsverlauf', unter:'Tabellenplätze während der Saison'})}
      <div style="height:12px"></div>

      <${wahl ? `button type="button" class="posv-info-pill wahl" aria-expanded="${!!wahlOffen}" aria-controls="posvSaisonwahl"` : 'div class="posv-info-pill"'}>
        <div class="posv-info-ic">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
        </div>
        <div class="posv-info-text">
          <div class="posv-info-title">${esc(sLabel)}</div>
          <div class="posv-info-sub">${esc(subInfo)}</div>
        </div>
        <div class="posv-info-n"><b class="num">${n}</b><small>${n === 1 ? 'Spieltag' : 'Spieltage'}</small></div>
        ${wahl ? `<span class="posv-info-chev">${svgI('chevron')}</span>` : ''}
      </${wahl ? 'button' : 'div'}>
      ${wahl ? `<div class="posv-wahl"${wahlOffen ? '' : ' hidden'}>${wahl}</div>` : ''}

      <div class="posv-chart-host" id="posvChartHost">
        <div class="posv-chart-axislabel"><span>Platz je Spieltag</span><span class="p"><i></i>gespielt</span></div>
        ${_buildPositionChartSvg(data, einsaetze)}
      </div>

      <div class="posv-detail" id="posvDetail" hidden></div>
      ${_posvSprungHtml(data)}

      <div class="nd-section">Die Tabelle</div>
      ${_posvTabelle(data, einsaetze)}
      ${spitze ? `<div class="nd-section">Tage an der Spitze</div><div class="posv-spitze">${spitze}</div>` : ''}
    </div>
  `);

  _attachPosvHighlight(document.getElementById('sheet'), data, einsaetze);
  wahlBinden();
}
