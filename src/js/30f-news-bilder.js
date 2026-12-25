// ─── §11.6g — Die Köpfe der Partie-Karten [§C33] ───
// Ein Kopf zeigt, wer gegen wen wie gespielt hat, und zwar auf einen Blick:
// vier Gesichter, der Stand, ein Motiv. Er ist eine Szene wie der Fuß
// (`_szene`, 30g) und reicht bis an die Kanten der Karte. Was früher in ihm
// stand (Siegchance, Überschrift, Zähler, Elo unter jedem Gesicht), steht in
// der Namenszeile darunter, in der Beschreibung oder im Blatt.
// Ein klarer Sieg, ein knapper und eine Überraschung haben je zwei
// Zeichnungen, die sich abwechseln (`SP_KOPF_PAAR`).

// Die Lage eines Kopfs, aus jeder Form seiner Daten: Team A links, Team B
// rechts, wie am Tisch und bei der Eingabe; `X` spiegelt, was für die Sieger
// links gezeichnet ist.
function _skLage(d){
  const aw = d.aw !== false, teil = w => (d.slots || []).filter(s => !!s.w === w).map(s => s.id);
  const W = d.slots ? teil(true) : Array.isArray(d.A) && Array.isArray(d.B) ? (aw ? d.A : d.B) : d.W || d.dog || [];
  const L = d.slots ? teil(false) : Array.isArray(d.A) && Array.isArray(d.B) ? (aw ? d.B : d.A) : d.L || d.fav || [];
  const [a, b] = d.sa != null ? [d.sa, d.sb] : aw ? [d.hoch, d.tief] : [d.tief, d.hoch];
  return {aw, W, L, a, b, hoch:Math.max(a, b), tief:Math.min(a, b), X:x => aw ? x : 360 - x};
}
// Zwei Gesichter: `o` ist der Versatz des zweiten gegen das erste. Die
// Sieger leuchten, die Verlierer treten zurück.
function _skPaar(l, w, x, y, gr, dx, dy, kl){
  return (w ? l.W : l.L).slice(0, 2).map((id, i) => [id, l.X(x + i * dx), y + i * dy, gr, kl || (w ? 'w' : 'aus')]);
}
const _skStand = (l, x, y, gr) => _szStand(x, y, gr, l.a, l.b, l.aw);

// Die Zähler am Tisch: jedes Tor eine Perle auf der Stange, was den
// Verlierern zum Stand der Sieger fehlt, bleibt leer. Er heißt weiter
// `plakat`, denn so steht er in gespeicherten Karten: dort lag vorher ein
// schräger Schnitt zwischen den Zahlen, der nichts zeigte.
function _skPerlen(d, l){
  const n = Math.max(1, l.hoch), s = Math.min(26, 178 / n), r = Math.min(8.4, s * .43);
  // Team A steht links und zählt nach rechts, Team B rechts und zählt nach
  // links: so steht jedes über seinen Namen. Die Zahl steht bei ihren
  // Gesichtern, nicht am Ende der Stange: dort stand die von Team A genau
  // über den Gesichtern von Team B.
  const von = 106 + _szB(_spZahl(l.hoch), 40);
  const reihe = (A, y) => { const w = A === l.aw, z = w ? l.hoch : l.tief, luft = z < n ? 16 : 0, X = x => A ? x : 360 - x;
    return `<path d="M${_sz1(X(von - 6))} ${y}H${_sz1(X(von + n * s + 22))}" stroke="#fff" stroke-opacity=".22" stroke-width="2.4" stroke-linecap="round"/>`
      + Array.from({length:n}, (_, i) => `<circle class="sz-spur" style="--i:${i}" cx="${_sz1(X(von + i * s + s / 2 + (i < z ? 0 : luft)))}" cy="${y}" r="${_sz1(i < z ? r : r - 1)}" ${i < z ? `fill="var(--${w ? 'acid' : 'ink2'})"` : 'fill="var(--buehne)" stroke="var(--red)" stroke-width="1.8"'}/>`).join('')
      + _szT(X(94), y + 14.5, 40, _spZahl(z), w ? 'var(--acid)' : 'var(--ink2)', A ? 'start' : 'end'); };
  const paar = (A, y) => (A === l.aw ? l.W : l.L).slice(0, 2).map((id, i) => [id, A ? 20 + i * 43 : 340 - i * 43, y, 40, A === l.aw ? 'w' : 'aus']);
  return _szene('perlen', [10, 120], _szSchein(l.X(150), l.aw ? 38 : 92, 120, 'A', .5) + reihe(true, 38) + reihe(false, 92), paar(true, 38).concat(paar(false, 92)));
}
// Das Ticket: Abriss, laufende Nummer und Strichcode.
function _skTicket(d, l){
  const nr = d.nr || 0, h = _spVisualHash('ticket' + nr);
  let x = 276;
  const code = Array.from({length:14}, (_, i) => { const b = 1.4 + ((h >>> i) & 1) * 1.8, r = `<rect x="${_sz1(x)}" y="92" width="${_sz1(b)}" height="26"/>`; x += b + 2.2; return x < 337 ? r : ''; }).join('');
  const z = _spZahl(nr), W = l.aw ? l.W : l.L, L = l.aw ? l.L : l.W, kw = l.aw ? 'w' : 'aus', kl = l.aw ? 'aus' : 'w';
  return _szene('ticket', [8, 138], `<g class="sz-steht"><path d="M24 14H252A8 8 0 0 0 268 14H336Q346 14 346 24V122Q346 132 336 132H268A8 8 0 0 0 252 132H24Q14 132 14 122V24Q14 14 24 14Z" fill="url(#szW)" stroke="var(--line2)" stroke-width="1.6"/><path d="M260 30V118" stroke="var(--line2)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`
    + _skStand(l, 137, 88, 40) + `<text class="sz-e" x="307" y="46" font-size="13" text-anchor="middle" fill="var(--ink2)">${SK_WORT.eins}</text>` + _szT(307, 74, Math.min(26, 66 / _szB(z, 1)), z, 'var(--gold)', 'middle') + `<g fill="var(--muted)">${code}</g></g>`,
    [[W[0], 44, 50, 42, kw], [W[1], 62, 97, 42, kw], [L[0], 230, 50, 42, kl], [L[1], 212, 97, 42, kl]]);
}
// Die Strichliste: fünf Striche ein Bündel, keiner ganz gerade.
function _skKreide(d, l){
  const liste = (n, x0, x1, w) => { const g = Math.max(1, Math.ceil(n / 5)), b = Math.min(56, (x1 - x0) / g), s0 = (x0 + x1 - g * b) / 2, wk = i => ((_spVisualHash('k' + x0 + i) % 7) - 3) * .5;
    return Array.from({length:n}, (_, i) => { const k = Math.floor(i / 5), j = i % 5, X = s0 + k * b, u = (b - 12) / 4; return `<path class="sz-strich" style="--i:${i}" pathLength="1" d="${j < 4 ? `M${_sz1(X + 5 + j * u + wk(i))} 90L${_sz1(X + 5 + j * u - wk(i + 9))} 122` : `M${_sz1(X - 2)} ${_sz1(117 + wk(i))}L${_sz1(X + b - 9)} ${_sz1(95 + wk(i))}`}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? 1 : .5}"/>`; }).join(''); };
  return _szene('kreide', [18, 131], `<path d="M180 88V126" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + _skStand(l, 180, 64, 44) + liste(l.a, 18, 164, l.aw) + liste(l.b, 196, 342, !l.aw), _skPaar(l, true, 38, 50, 48, 54, 0).concat(_skPaar(l, false, 322, 50, 48, -54, 0)));
}
// Zwei Berge, jeder so hoch wie die Zahl seines Teams. Die Unterlegenen
// stehen am Hang: auf dem Gipfel schoben sie bei einem 10:9 die Zahl aus dem
// Bild.
function _skBerge(d, l){
  const X = l.X, g = Math.max(1, l.hoch), y = n => 154 - 88 * Math.max(.16, n / g), yw = y(l.hoch), yl = y(l.tief);
  return _szene('berge', [18, 152], _szSchein(X(104), yw, 100, 'A') + `<g class="sz-hoch">${_szBerg(X(280), yl, 96, 166, false)}</g><g class="sz-hoch" style="--i:3">${_szBerg(X(104), yw, 128, 166, true)}</g>`
    + _skStand(l, X(256), Math.min(62, yl - 10), 44), _skPaar(l, true, 76, yw + 38, 48, 56, 12).concat(_skPaar(l, false, 262, Math.min(122, yl + 24), 38, 44, 6)));
}
// Das Rennen: jedes Team bleibt auf seiner Seite, die Sieger sind knapp über
// der Linie. Beide liefen von links nach rechts, und gewann Team A, standen
// seine Gesichter rechts im Ziel, während sein Name links darunter stand.
function _skRennen(d, l){
  // Gezeichnet für einen Sieg von Team B, das rechts steht.
  const X = x => l.aw ? 360 - x : x, bahn = (y, w) => { const x = w ? 226 : 108; return `<path class="sz-zug" pathLength="1" d="M${X(-4)} ${y}H${X(x)}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? .8 : .5}" style="stroke-width:${w ? 4 : 3}"/>` + [-9, 9].map((v, i) => `<path class="sz-zug" pathLength="1" d="M${X(18 + i * 22)} ${y + v}H${X(x - 22)}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity=".3" style="stroke-width:1.8"/>`).join(''); };
  const paar = (w, y) => (w ? l.W : l.L).slice(0, 2).map((id, i) => [id, X((w ? 285 : 166) - i * 43), y, 40, w ? 'w' : 'aus']);
  const yA = 71, yB = 118;
  return _szene('rennen', [4, 143], _szSchein(X(264), l.aw ? yA : yB, 90, 'A', .6) + `<path d="M${-SZ_RAND} 48H${360 + SZ_RAND}M${-SZ_RAND} 94H${360 + SZ_RAND}" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + bahn(l.aw ? yA : yB, true) + bahn(l.aw ? yB : yA, false)
    + `<g class="sz-flagge" fill="var(--ink2)" opacity=".75">${Array.from({length:32}, (_, i) => (i % 2 ^ Math.floor(i / 2) % 2) ? `<rect x="${_sz1(X(204) - 6 + (i % 2) * 6)}" y="${_sz1(48 + Math.floor(i / 2) * 6)}" width="6" height="6"/>` : '').join('')}</g>` + _skStand(l, 180, 40, 38),
    paar(true, l.aw ? yA : yB).concat(paar(false, l.aw ? yB : yA)));
}
// David gegen Goliath: so groß wie die Chance vorher.
function _skRiese(d, l){
  const X = l.X;
  return _szene('riese', [10, 140], _szSchein(X(66), 110, 90, 'A') + _skStand(l, X(142), 56, 44) + _szT(X(66), 82, 28, `${_spZahl(d.pct)} %`, 'var(--acid)', 'middle'), _skPaar(l, false, 318, 50, 70, -58, 50).concat(_skPaar(l, true, 40, 112, 42, 48, 0)));
}
// Klappziffern auf einer Anzeigetafel.
function _skTafel(d, l){
  const karte = (n, x, w) => { const z = _spZahl(n), gr = Math.min(56, 56 / _szB(z, 1)); return `<g class="sz-klapp" style="transform-origin:${x + 36}px 70px"><rect x="${x}" y="26" width="72" height="88" rx="12" fill="url(#szW)" stroke="var(--${w ? 'acid' : 'line2'})"${w ? ' stroke-opacity=".6"' : ''} stroke-width="1.6"/><path d="M${x + 1} 70h70" stroke="var(--buehne)" stroke-width="2"/>${_szT(x + 36, 70 + gr * .36, gr, z, w ? 'var(--acid)' : 'var(--ink2)', 'middle')}</g>`; };
  return _szene('tafel', [14, 126], _szSchein(l.X(141), 70, 100, 'A') + karte(l.a, 104, l.aw) + karte(l.b, 184, !l.aw), _skPaar(l, true, 34, 48, 44, 34, 44).concat(_skPaar(l, false, 326, 48, 44, -34, 44)));
}
// Zwei Strahlen treffen aufeinander, der stärkere drückt den anderen weg.
function _skStrom(d, l){
  const X = l.X, c = 192 + 40 * (1 - l.tief / Math.max(1, l.hoch)), y = 90;
  const strahl = (a, b, r, f, o) => `<path class="sz-flut" d="M${X(a)} ${y}L${_sz1(X(b))} ${y - r}V${y + r}Z" fill="${f}" opacity="${o}"/>`;
  return _szene('strom', [8, 122], _szSchein(X(c), y, 88, 'A') + strahl(84, c, 20, 'var(--acid)', .2) + strahl(84, c, 8, 'var(--acid)', .9) + strahl(276, c, 13, 'var(--ink2)', .18) + strahl(276, c, 4, 'var(--ink2)', .6)
    + `<path class="sz-knall" d="M${_sz1(X(c))} ${y - 30}V${y + 30}" stroke="var(--ink)" stroke-width="3.4" stroke-linecap="round"/>` + _skStand(l, 180, 48, 44), _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Der letzte Schlag: oben die Balken, der eine leer, der andere nicht.
function _skBalken(d, l){
  const X = l.X, rest = Math.max(.1, 1 - l.tief / Math.max(1, l.hoch)), p = (a, b, s) => `M${X(a)} 14L${X(b)} 14L${X(b - s)} 26L${X(a - s)} 26Z`;
  return _szene('balken', [6, 130], _szSchein(X(60), 78, 100, 'A') + `<path d="${p(24, 166, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(24, 24 + 142 * rest, 6)}" fill="var(--acid)"/><path d="${p(200, 342, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(334, 342, 6)}" fill="var(--red)"/>`
    + _skStand(l, 180, 94, 50), _skPaar(l, true, 38, 60, 50, 46, 38).concat(_skPaar(l, false, 322, 60, 46, -46, 38)));
}
// Das Seil: der Knoten ist auf der Seite der Sieger.
function _skSeil(d, l){
  const X = l.X, k = 180 - 16 - 34 * (1 - l.tief / Math.max(1, l.hoch)), y = 88;
  return _szene('tauziehen', [8, 118], _szSchein(X(60), y, 80, 'A') + `<path d="M180 62V114" stroke="#fff" stroke-opacity=".25" stroke-width="1.8" stroke-dasharray="3 5"/>`
    + `<g class="sz-zieht" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} ${y}H${X(k)}" stroke="var(--acid)" stroke-width="4" stroke-linecap="round"/><path d="M${X(k)} ${y}H${X(336)}" stroke="var(--ink2)" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="${_sz1(X(k))}" cy="${y}" r="9" fill="var(--buehne)" stroke="var(--acid)" stroke-width="3"/></g>` + _skStand(l, 180, 48, 44),
    _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Die Siegchance als Bogen über dem Stand.
function _skTacho(d, l){
  const pct = Math.max(2, Math.min(98, d.pct || 50)), w = l.aw ? Math.PI * (1 + pct / 100) : Math.PI * (2 - pct / 100), P = (r, a) => `${_sz1(180 + r * Math.cos(a))} ${_sz1(112 + r * Math.sin(a))}`, A0 = l.aw ? Math.PI : 2 * Math.PI, [ex, ey] = P(86, w).split(' ');
  return _szene('tacho', [14, 134], _szSchein(180, 102, 110, 'A') + `<path d="M${P(86, Math.PI)}A86 86 0 0 1 ${P(86, 2 * Math.PI)}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8" stroke-linecap="round"/><path class="sz-bogen" pathLength="1" d="M${P(86, A0)}A86 86 0 0 ${l.aw ? 1 : 0} ${ex} ${ey}" fill="none" stroke="var(--acid)" stroke-width="8" stroke-linecap="round"/>`
    + `<circle class="sz-ziel" cx="${ex}" cy="${ey}" r="8" fill="var(--ink)" stroke="var(--buehne)" stroke-width="3"/>` + _skStand(l, 180, 98, 42) + _szT(180, 126, 18, `${_spZahl(d.pct)} %`, 'var(--ink2)', 'middle'), _skPaar(l, true, 34, 52, 44, 8, 50).concat(_skPaar(l, false, 326, 52, 44, -8, 50)));
}
// Die Münze: es hätte so oder so ausgehen können.
function _skMuenze(d, l){
  return _szene('muenze', [15, 133], _szSchein(180, 74, 120, 'G') + `<g class="sz-wurf" style="transform-origin:180px 74px">${_szMuenze(180, 74, 53, 'G')}${_skStand(l, 180, 86, 33)}</g>`,
    _skPaar(l, true, 34, 52, 48, 42, 44).concat(_skPaar(l, false, 326, 52, 48, -42, 44)));
}
// Zwei Welten in einem Team: jeder auf einer Säule, so hoch wie seine Elo.
function _skGefaelle(d, l){
  const e = d.elo || {}, ids = l.W.concat(l.L), lo = Math.min(...ids.map(i => e[i] || 0)), hi = Math.max(...ids.map(i => e[i] || 0)), Y = id => 116 - 62 * ((e[id] || 0) - lo) / Math.max(1, hi - lo);
  const team = (t, x, dx, w) => t.map((id, i) => _szSaeule(l.X(x + i * dx) - 22, Y(id), 44, 156 - Y(id), w ? 'A' : 'S', w, i * 3)).join('');
  const g = (t, x, dx, w) => t.map((id, i) => [id, l.X(x + i * dx), Y(id) - 25, 44, w ? 'w' : 'aus']);
  return _szene('gefaelle', [2, 134], team(l.W, 36, 54, true) + team(l.L, 324, -54, false) + _skStand(l, 180, 84, 44), g(l.W, 36, 54, true).concat(g(l.L, 324, -54, false)));
}
// Eine Sternschnuppe: so ein Ausgang fällt aus der Reihe.
function _skSchnuppe(d, l){
  const X = l.X;
  return _szene('schnuppe', [4, 132], _szSterne(28, 132) + `<g class="sz-schnuppe" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} 8L${X(236)} 35.500L${X(234)} 41Z" fill="url(#sz${l.aw ? 'Az' : 'Azr'})" opacity=".8"/>${_szSchein(X(236), 38, 40, 'A')}<circle cx="${X(236)}" cy="38" r="6" fill="var(--acid)"/></g>` + _skStand(l, 180, 100, 46),
    _skPaar(l, true, 34, 72, 44, 40, 34).concat(_skPaar(l, false, 326, 72, 44, -40, 34)));
}
// Der Herzschlag: bei den Siegern schlägt er noch.
function _skHerz(d, l){
  const zug = [[0, 0], [30, 0], [40, -8], [48, 0], [58, 0], [66, 10], [78, -30], [90, 22], [98, 0], [112, 0], [122, -10], [132, 0], [150, 0]], X = l.X, y = 100;
  const w = zug.map(([x, v]) => `${_sz1(X(x * 1.2))} ${y + v}`).join('L'), v = [[360, 0], [306, 0], [298, -5], [291, 4], [284, 0], [180, 0]].map(([x, u]) => `${X(x)} ${y + u}`).join('L');
  return _szene('herz', [12, 129], _szSchein(X(94), y, 90, 'A') + `<path class="sz-linie" pathLength="1" d="M${v}" stroke="var(--red)" stroke-opacity=".7"/><path class="sz-linie" pathLength="1" d="M${w}" stroke="var(--acid)"/><circle class="sz-ziel" cx="180" cy="${y}" r="5" fill="var(--acid)"/>` + _skStand(l, 180, 60, 44),
    _skPaar(l, true, 32, 42, 44, 52, 0).concat(_skPaar(l, false, 328, 42, 44, -52, 0)));
}
// Der klare Sieg: eine Welle, die fast die ganze Karte nimmt.
function _skWelle(d, l){
  const X = l.X, k = 256, a = 22, w = `C${X(k + a)} 34 ${X(k - a)} 58 ${X(k)} 84S${X(k + a)} 128 ${X(k - 6)} 150`;
  return _szene('welle2', [10, 138], `<path class="sz-flut" d="M${X(-SZ_RAND)} 0H${X(k)}${w}H${X(-SZ_RAND)}Z" fill="url(#szBA)"/><path class="sz-linie" pathLength="1" d="M${X(k)} 0${w}" stroke="var(--acid)"/>`
    + _skStand(l, X(176), 94, l.hoch > 9 ? 52 : 60), _skPaar(l, true, 36, 48, 52, 38, 50).concat(_skPaar(l, false, 332, 50, 38, -8, 48)));
}
// Ohne Anlass: vier Gesichter, der Stand, das Licht bei den Siegern.
function _skLicht(d, l){
  return _szene('licht', [8, 109], _szSchein(l.X(60), 60, 110, 'A') + _skStand(l, 180, 78, 54), _skPaar(l, true, 36, 36, 46, 38, 44).concat(_skPaar(l, false, 324, 36, 46, -38, 44)));
}
// ── Was nur hier so aussieht: Tisch, Tor, zehn Ausgänge ──────────────
const SK_WORT = {eins:'Partie'};
// Der Tisch von oben: vier Stangen, an jeder, wer dort stand.
function _skFeld(d, l){
  const s = (d.slots || []).slice(0, 4), x = [58, 138, 222, 302];
  if(s.length < 4) return _skLicht(d, l);
  return _szene('feld', [2, 140], `<path d="M14 50H346V132H14Z" fill="url(#szTi)" stroke="var(--line2)" stroke-width="1.8"/><g fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.6"><path d="M180 50V132"/><circle cx="180" cy="91" r="22"/><path d="M14 74H32V108H14M346 74H328V108H346"/></g>`
    + x.map((X, i) => `<path d="M${X} 44V138" stroke="var(--ink2)" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>`).join('') + _skStand(l, 180, 38, 38),
    s.map((p, i) => [p.id, x[i], 91, 46, p.w ? 'w' : 'aus']));
}
// Zu null: alle Bälle liegen im selben Tor, für jedes Tor einer, zum
// Nachzählen. [x, y, Radius] für Sieger links; der erste ist der, der in den
// Winkel fliegt und dort herunterfällt, wo er liegt.
const SK_BAELLE = [[247, 126, 6.4], [118, 126.5, 6.4], [131, 125.5, 6.4], [162, 127, 6.4], [197, 126, 6.4], [210, 127, 6.4],
  [144, 116.5, 5.4], [174, 117, 5.4], [185, 116, 5.4], [228, 117, 5.4], [155, 115.5, 5.2], [214, 115.5, 5.2]];
// Ein Ball mit seinem Schatten am Boden. Der letzte hat beides getrennt
// (`nur`): der Ball fliegt, und der Schatten kommt, wenn er landet.
function _skBall(x, y, R, nur){
  return (nur === true ? '' : `<ellipse cx="${_sz1(x)}" cy="${_sz1(y + R)}" rx="${_sz1(R * 1.05)}" ry="${_sz1(R * .28)}" fill="#000" opacity=".55"/>`) + (nur === false ? '' : `<circle cx="${_sz1(x)}" cy="${y}" r="${R}" fill="url(#szBu)"/>`);
}
function _skZunull(d, l){
  // Das Tor von vorn mit Tiefe: vorn der Rahmen aus Metall, dahinter Dach,
  // Seiten und Rückwand des Netzes, unten der Rasen. Der Ball lag einmal
  // allein neben dem Pfosten und prallte daran ab: draußen lag ein Ball, der
  // zu keinem Tor gehörte, und das Netz, in dem zehn waren, war leer.
  const F = [98, 25, 262, 134], H = [125, 43, 235, 114], q = (a, b, t) => a + (b - a) * t, r = _sz1, feld = [6, 152];
  const pf = (n, f) => Array.from({length:n + 1}, (_, i) => f(i / n)).join('');
  const rueck = pf(9, t => `M${r(q(H[0], H[2], t))} ${H[1]}V${H[3]}`) + pf(6, t => { const y = q(H[1], H[3], t); return `M${H[0]} ${r(y)}Q180 ${r(y + 5 * (1 - t))} ${H[2]} ${r(y)}`; });
  const dach = pf(9, t => `M${r(q(F[0], F[2], t))} ${F[1]}L${r(q(H[0], H[2], t))} ${H[1]}`) + pf(2, t => `M${r(q(F[0], H[0], t))} ${r(q(F[1], H[1], t))}H${r(q(F[2], H[2], t))}`);
  const seite = (v, h) => pf(6, t => `M${v} ${r(q(F[1], F[3], t))}L${h} ${r(q(H[1], H[3], t))}`) + pf(3, t => { const x = r(q(v, h, t)); return `M${x} ${r(q(F[1], H[1], t))}V${r(q(F[3], H[3], t))}`; });
  // Netz und Stand liegen auf eigenen Lagen über dem Grund: das Netz zittert
  // beim Einschlag, der Ball fällt hinter der Zahl herunter, und Safari
  // zeichnet dafür nichts neu.
  const pfosten = x => `<rect x="${x - 4}" y="23" width="8" height="113" rx="3" fill="url(#szMg)"/>`, um = l.aw ? '' : ' um', [bx, by, bR] = SK_BAELLE[0];
  const strahlen = Array.from({length:8}, (_, i) => { const w = Math.PI + (i + .5) * Math.PI / 8, z = v => `${r(180 + 230 * Math.cos(v))} ${r(82 + 230 * Math.sin(v))}`; return `M180 82L${z(w - .09)}L${z(w + .09)}Z`; }).join('');
  // Der Stand: die Zahl der Sieger als Körper, die Null als leerer Umriss, der
  // Doppelpunkt zwischen beiden, das Ganze auf der Mitte des Tors.
  const gr = 58, bA = _szB(_spZahl(l.a), gr), bB = _szB(_spZahl(l.b), gr), m = 180 + (bA - bB) / 2;
  const ziffer = (n, w, x, seite) => `<text class="sz-n ${w ? 'voll' : 'leer'}" x="${r(x)}" y="101" font-size="${gr}" text-anchor="${seite}">${_spZahl(n)}</text>`;
  return _szene('zunull', feld, `<path class="sz-kegel" d="${strahlen}" fill="url(#szSt)"/>` + _szSchein(l.X(44), 70, 104, 'A', .8)
    + `<path d="M-14 118H374V152H-14Z" fill="url(#szRa)"/><path d="M${F[0]} ${F[1]}H${F[2]}V${F[3]}H${F[0]}Z" fill="var(--buehne)" fill-opacity=".82"/><path d="M${F[0]} ${F[3]}H${F[2]}L${H[2]} ${H[3]}H${H[0]}Z" fill="url(#szRa)"/>`
    + `<path class="sz-kegel" d="M146 29H214L254 134H106Z" fill="url(#szKG)" opacity=".5"/>` + _szSchein(180, 82, 74, 'G')
    + `<path d="M-14 136H${F[0]}M${F[2]} 136H374M66 136L36 152M294 136L324 152" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5"/><path d="M${F[0] - 4} 138h8v14h-8ZM${F[2] - 4} 138h8v14h-8Z" fill="url(#szSp)"/>`
    + `<g class="sz-rahmen">${pfosten(F[0])}${pfosten(F[2])}<rect x="${F[0] - 4}" y="21" width="${F[2] - F[0] + 8}" height="8" rx="4" fill="url(#szMq)"/></g>`
    + SK_BAELLE.slice(1, Math.min(SK_BAELLE.length, l.hoch)).map(([x, y, R], i) => `<g class="sz-schuss${um}" style="--i:${i}">${_skBall(l.X(x), y, R)}</g>`).join(''),
    _skPaar(l, true, 27, 48, 50, 33, 45).concat(_skPaar(l, false, 340, 38, 42, -31, 38)),
    _szLage('sz-netz' + um, feld, `<path d="${rueck}" stroke-opacity=".2"/><path d="${dach + seite(F[0], H[0]) + seite(F[2], H[2])}" stroke-opacity=".3"/>`)
    + `<i class="sz-treffer" style="${_szOrt(l.X(240), 46, feld, 34)}"></i>` + _szLage('sz-schatten' + um, feld, _skBall(l.X(bx), by, bR, false))
    + `<i class="sz-ball${um}" style="${_szOrt(l.X(bx), by, feld, 2 * bR)}"><svg viewBox="${-4 * bR} ${-4 * bR} ${8 * bR} ${8 * bR}" aria-hidden="true">${_skBall(0, 0, bR, true)}</svg></i>`
    + _szLage('sz-ziel', feld, ziffer(l.a, l.aw, m - 9, 'end') + ziffer(l.b, !l.aw, m + 9, 'start') + `<g fill="var(--ink2)"><circle cx="${r(m)}" cy="72" r="4"/><circle cx="${r(m)}" cy="94" r="4"/></g>`));
}
// Zehn Ausgänge, zehn Punkte, so hell wie oft es sie gab. Einer leuchtet.
function _skLampen(d, l){
  const n = d.n || [], mx = Math.max(1, ...n.slice(1)), x = k => 36 + (10 - k) * 32, j = Math.max(1, Math.min(10, d.diff));
  return _szene('lampen', [10, 134], `<path d="M36 24H324" stroke="#fff" stroke-opacity=".12" stroke-width="1.6"/><path class="sz-kegel" d="M${x(j) - 6} 30H${x(j) + 6}L232 124H128Z" fill="url(#szKG)"/>` + Array.from({length:10}, (_, i) => { const k = 10 - i, an = k === j; return `<g class="sz-lampe" style="--i:${i}">${an ? _szSchein(x(k), 24, 40, 'G') : ''}<circle cx="${x(k)}" cy="24" r="8" fill="var(--buehne)"/><circle cx="${x(k)}" cy="24" r="${an ? 9 : 7}" fill="var(--gold)" opacity="${an ? 1 : (.1 + .35 * (n[k] || 0) / mx).toFixed(2)}"/></g>`; }).join('')
    + _skStand(l, 180, 104, 46), _skPaar(l, true, 34, 70, 44, 40, 38).concat(_skPaar(l, false, 326, 70, 44, -40, 38)));
}

// Welche Zeichnung zu welcher Form gehört. `krimi`, `zeile`, `abstand`,
// `weste`, `transfer` und `pucks` stehen nur noch in alten Karten und
// bekommen die nächste Verwandte.
const SK_BILD = {
  plakat:_skPerlen, ticket:_skTicket, kreide:_skKreide, berge:_skBerge, rennen:_skRennen, riese:_skRiese,
  tafel:_skTafel, strom:_skStrom, balken:_skBalken, feld:_skFeld, tauziehen:_skSeil, tacho:_skTacho, muenze:_skMuenze,
  gefaelle:_skGefaelle, streu:_skSchnuppe, herz:_skHerz, zunull:_skZunull, deutlich:_skWelle,
  aussenseiter:d => _szWippe(d, true), mosaik:_skLampen,
  krimi:_skHerz, zeile:_skLicht, abstand:_skWelle, weste:_skZunull, transfer:_skStrom, pucks:_skTafel
};
function _skBild(key, d){ return d && SK_BILD[key] ? SK_BILD[key](d, _skLage(d)).replace('class="sp-fk sz', 'class="sp-fk sz sp-kopf') : ''; }

// Welche Zeichnung ein Fuß bekommt: reihum die nächste nach der, die dieser
// Anlass beim letzten Mal trug; `null` ist seine erste. Was zu den Daten
// nicht passt (ein Platz fehlt, zwei runde Zahlen auf einmal), fällt aus.
function _spFussArt(m, key, data){
  const arten = [null].concat(Object.keys(SP_FUSS_ART).filter(a => SP_FUSS_ART[a].key === key && SP_FUSS_ART[a].bild(data)));
  if(arten.length < 2) return null;
  const B = _spBasis(), bis = B.idx.get(m.id);
  for(let j = (bis == null ? 0 : bis) - 1, n = 0; j >= 0 && n < 150; j--, n++){
    const o = _spFussVon(B.chrono[j].id);
    if(o && o.key === key) return arten[(arten.indexOf((o.data && o.data.art) || null) + 1) % arten.length];
  }
  return null;
}
