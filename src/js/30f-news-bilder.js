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

// Das Plakat: ein Schnitt quer durchs Bild, auf jeder Seite ihre Zahl.
function _skPlakat(d, l){
  const X = l.X, p = a => a.map(([x, y]) => `${X(x)} ${y}`).join('L');
  return _szene('plakat', 160, `<path class="sz-flut" d="M${p([[0, 0], [222, 0], [138, 160], [0, 160]])}Z" fill="url(#szBA)"/>`
    + `<path class="sz-linie" pathLength="1" d="M${p([[222, 0], [138, 160]])}" stroke="var(--acid)"/>` + _szT(X(l.hoch > 9 ? 136 : 146), l.hoch > 9 ? 66 : 72, l.hoch > 9 ? 50 : 74, _spZahl(l.hoch), 'var(--acid)', 'middle', 'sz-n gross') + _szT(X(214), 146, 54, _spZahl(l.tief), 'var(--ink2)', 'middle'),
    _skPaar(l, true, 44, 46, 58, 34, 64).concat(_skPaar(l, false, 314, 106, 50, -42, -54)));
}
// Das Ticket: Abriss, laufende Nummer und Strichcode.
function _skTicket(d, l){
  const nr = d.nr || 0, h = _spVisualHash('ticket' + nr);
  let x = 276;
  const code = Array.from({length:14}, (_, i) => { const b = 1.4 + ((h >>> i) & 1) * 1.8, r = `<rect x="${_sz1(x)}" y="92" width="${_sz1(b)}" height="26"/>`; x += b + 2.2; return x < 337 ? r : ''; }).join('');
  const z = _spZahl(nr), W = l.aw ? l.W : l.L, L = l.aw ? l.L : l.W, kw = l.aw ? 'w' : 'aus', kl = l.aw ? 'aus' : 'w';
  return _szene('ticket', 148, `<g class="sz-steht"><path d="M24 14H252A8 8 0 0 0 268 14H336Q346 14 346 24V122Q346 132 336 132H268A8 8 0 0 0 252 132H24Q14 132 14 122V24Q14 14 24 14Z" fill="url(#szW)" stroke="var(--line2)" stroke-width="1.6"/><path d="M260 30V118" stroke="var(--line2)" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`
    + _skStand(l, 137, 88, 40) + `<text class="sz-e" x="307" y="46" font-size="13" text-anchor="middle" fill="var(--ink2)">${SK_WORT.eins}</text>` + _szT(307, 74, Math.min(26, 66 / _szB(z, 1)), z, 'var(--gold)', 'middle') + `<g fill="var(--muted)">${code}</g></g>`,
    [[W[0], 44, 50, 42, kw], [W[1], 62, 97, 42, kw], [L[0], 230, 50, 42, kl], [L[1], 212, 97, 42, kl]]);
}
// Die Strichliste: fünf Striche ein Bündel, keiner ganz gerade.
function _skKreide(d, l){
  const liste = (n, x0, x1, w) => { const g = Math.max(1, Math.ceil(n / 5)), b = Math.min(56, (x1 - x0) / g), s0 = (x0 + x1 - g * b) / 2, wk = i => ((_spVisualHash('k' + x0 + i) % 7) - 3) * .5;
    return Array.from({length:n}, (_, i) => { const k = Math.floor(i / 5), j = i % 5, X = s0 + k * b, u = (b - 12) / 4; return `<path class="sz-strich" style="--i:${i}" pathLength="1" d="${j < 4 ? `M${_sz1(X + 5 + j * u + wk(i))} 100L${_sz1(X + 5 + j * u - wk(i + 9))} 134` : `M${_sz1(X - 2)} ${_sz1(129 + wk(i))}L${_sz1(X + b - 9)} ${_sz1(105 + wk(i))}`}" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? 1 : .5}"/>`; }).join(''); };
  return _szene('kreide', 152, `<path d="M180 96V138" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + _skStand(l, 180, 66, 46) + liste(l.a, 18, 164, l.aw) + liste(l.b, 196, 342, !l.aw), _skPaar(l, true, 38, 50, 48, 54, 0).concat(_skPaar(l, false, 322, 50, 48, -54, 0)));
}
// Zwei Berge, jeder so hoch wie die Zahl seines Teams; oben stehen sie.
function _skBerge(d, l){
  const X = l.X, g = Math.max(1, l.hoch), y = n => 154 - 88 * Math.max(.16, n / g), yw = y(l.hoch), yl = y(l.tief);
  return _szene('berge', 164, _szSchein(X(104), yw, 100, 'A') + `<g class="sz-hoch">${_szBerg(X(280), yl, 96, 166, false)}</g><g class="sz-hoch" style="--i:3">${_szBerg(X(104), yw, 128, 166, true)}</g>`
    + _skStand(l, X(256), Math.min(62, yl - 58), 44), _skPaar(l, true, 76, yw + 38, 48, 56, 12).concat(_skPaar(l, false, 262, yl - 18, 38, 44, 6)));
}
// Das Rennen: die obere Bahn gehört Team A, die Sieger sind über der Linie.
function _skRennen(d, l){
  const bahn = (y, w) => { const x = w ? 268 : 168; return `<path class="sz-zug" pathLength="1" d="M10 ${y}H${x}" stroke="url(#sz${w ? 'Az' : 'Sz'})" style="stroke-width:${w ? 4 : 3}"/>` + [-10, 10].map((v, i) => `<path class="sz-zug" pathLength="1" d="M${40 + i * 30} ${y + v}H${x - 26}" stroke="url(#sz${w ? 'Az' : 'Sz'})" stroke-opacity=".45" style="stroke-width:1.8"/>`).join(''); };
  const paar = (ids, y, w) => ids.slice(0, 2).map((id, i) => [id, (w ? 285 : 160) + i * 46, y, 44, w ? 'w' : 'aus']);
  return _szene('rennen', 166, `<path d="M0 56H360M0 109H360" stroke="#fff" stroke-opacity=".12" stroke-width="1.4"/>` + bahn(83, l.aw) + bahn(136, !l.aw)
    + `<g fill="var(--ink2)" opacity=".75">${Array.from({length:32}, (_, i) => (i % 2 ^ Math.floor(i / 2) % 2) ? `<rect x="${240 + (i % 2) * 6}" y="${_sz1(56 + Math.floor(i / 2) * 6.9)}" width="6" height="6.900"/>` : '').join('')}</g>` + _skStand(l, 180, 43, 42),
    paar(l.aw ? l.W : l.L, 83, l.aw).concat(paar(l.aw ? l.L : l.W, 136, !l.aw)));
}
// David gegen Goliath: so groß wie die Chance vorher.
function _skRiese(d, l){
  const X = l.X;
  return _szene('riese', 164, _szSchein(X(66), 122, 90, 'A') + _skStand(l, X(142), 58, 44) + _szT(X(66), 92, 30, `${_spZahl(d.pct)} %`, 'var(--acid)', 'middle'), _skPaar(l, false, 314, 56, 78, -62, 60).concat(_skPaar(l, true, 40, 126, 42, 48, 0)));
}
// Klappziffern auf einer Anzeigetafel.
function _skTafel(d, l){
  const karte = (n, x, w) => { const z = _spZahl(n), gr = Math.min(56, 56 / _szB(z, 1)); return `<g class="sz-klapp" style="transform-origin:${x + 36}px 70px"><rect x="${x}" y="26" width="72" height="88" rx="12" fill="url(#szW)" stroke="var(--${w ? 'acid' : 'line2'})"${w ? ' stroke-opacity=".6"' : ''} stroke-width="1.6"/><path d="M${x + 1} 70h70" stroke="var(--buehne)" stroke-width="2"/>${_szT(x + 36, 70 + gr * .36, gr, z, w ? 'var(--acid)' : 'var(--ink2)', 'middle')}</g>`; };
  return _szene('tafel', 140, _szSchein(l.X(141), 70, 100, 'A') + karte(l.a, 104, l.aw) + karte(l.b, 184, !l.aw), _skPaar(l, true, 34, 46, 46, 32, 46).concat(_skPaar(l, false, 326, 46, 46, -32, 46)));
}
// Zwei Strahlen treffen aufeinander, der stärkere drückt den anderen weg.
function _skStrom(d, l){
  const X = l.X, c = 192 + 40 * (1 - l.tief / Math.max(1, l.hoch)), y = 98;
  const strahl = (a, b, r, f, o) => `<path class="sz-flut" d="M${X(a)} ${y}L${_sz1(X(b))} ${y - r}V${y + r}Z" fill="${f}" opacity="${o}"/>`;
  return _szene('strom', 146, _szSchein(X(c), y, 88, 'A') + strahl(84, c, 20, 'var(--acid)', .2) + strahl(84, c, 8, 'var(--acid)', .9) + strahl(276, c, 13, 'var(--ink2)', .18) + strahl(276, c, 4, 'var(--ink2)', .6)
    + `<path class="sz-knall" d="M${_sz1(X(c))} ${y - 30}V${y + 30}" stroke="var(--ink)" stroke-width="3.4" stroke-linecap="round"/>` + _skStand(l, 180, 48, 44), _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Der letzte Schlag: oben die Balken, der eine leer, der andere nicht.
function _skBalken(d, l){
  const X = l.X, rest = Math.max(.1, 1 - l.tief / Math.max(1, l.hoch)), p = (a, b, s) => `M${X(a)} 14L${X(b)} 14L${X(b - s)} 26L${X(a - s)} 26Z`;
  return _szene('balken', 150, _szSchein(X(60), 84, 100, 'A') + `<path d="${p(24, 166, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(24, 24 + 142 * rest, 6)}" fill="var(--acid)"/><path d="${p(200, 342, 6)}" fill="rgba(255,255,255,.08)"/><path class="sz-flut" d="${p(334, 342, 6)}" fill="var(--red)"/>`
    + _skStand(l, 180, 102, 50), _skPaar(l, true, 38, 66, 54, 44, 46).concat(_skPaar(l, false, 322, 66, 50, -44, 46)));
}
// Das Seil: der Knoten ist auf der Seite der Sieger.
function _skSeil(d, l){
  const X = l.X, k = 180 - 16 - 34 * (1 - l.tief / Math.max(1, l.hoch)), y = 98;
  return _szene('tauziehen', 140, _szSchein(X(60), y, 80, 'A') + `<path d="M180 72V124" stroke="#fff" stroke-opacity=".25" stroke-width="1.8" stroke-dasharray="3 5"/>`
    + `<g class="sz-zieht" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} ${y}H${X(k)}" stroke="var(--acid)" stroke-width="4" stroke-linecap="round"/><path d="M${X(k)} ${y}H${X(336)}" stroke="var(--ink2)" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/><circle cx="${_sz1(X(k))}" cy="${y}" r="9" fill="var(--buehne)" stroke="var(--acid)" stroke-width="3"/></g>` + _skStand(l, 180, 50, 46),
    _skPaar(l, true, 32, y, 46, 52, 0).concat(_skPaar(l, false, 328, y, 46, -52, 0)));
}
// Die Siegchance als Bogen über dem Stand.
function _skTacho(d, l){
  const pct = Math.max(2, Math.min(98, d.pct || 50)), w = l.aw ? Math.PI * (1 + pct / 100) : Math.PI * (2 - pct / 100), P = (r, a) => `${_sz1(180 + r * Math.cos(a))} ${_sz1(122 + r * Math.sin(a))}`, A0 = l.aw ? Math.PI : 2 * Math.PI, [ex, ey] = P(96, w).split(' ');
  return _szene('tacho', 152, _szSchein(180, 112, 120, 'A') + `<path d="M${P(96, Math.PI)}A96 96 0 0 1 ${P(96, 2 * Math.PI)}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="8" stroke-linecap="round"/><path class="sz-bogen" pathLength="1" d="M${P(96, A0)}A96 96 0 0 ${l.aw ? 1 : 0} ${ex} ${ey}" fill="none" stroke="var(--acid)" stroke-width="8" stroke-linecap="round"/>`
    + `<circle class="sz-ziel" cx="${ex}" cy="${ey}" r="8" fill="var(--ink)" stroke="var(--buehne)" stroke-width="3"/>` + _skStand(l, 180, 108, 46) + _szT(180, 138, 18, `${_spZahl(d.pct)} %`, 'var(--ink2)', 'middle'), _skPaar(l, true, 36, 68, 46, 4, 54).concat(_skPaar(l, false, 324, 68, 46, -4, 54)));
}
// Die Münze: es hätte so oder so ausgehen können.
function _skMuenze(d, l){
  return _szene('muenze', 148, _szSchein(180, 74, 120, 'G') + `<g class="sz-wurf" style="transform-origin:180px 74px">${_szMuenze(180, 74, 60, 'G')}${_skStand(l, 180, 86, 36)}</g>`,
    _skPaar(l, true, 34, 50, 50, 40, 48).concat(_skPaar(l, false, 326, 50, 50, -40, 48)));
}
// Zwei Welten in einem Team: jeder auf einer Säule, so hoch wie seine Elo.
function _skGefaelle(d, l){
  const e = d.elo || {}, ids = l.W.concat(l.L), lo = Math.min(...ids.map(i => e[i] || 0)), hi = Math.max(...ids.map(i => e[i] || 0)), Y = id => 116 - 62 * ((e[id] || 0) - lo) / Math.max(1, hi - lo);
  const team = (t, x, dx, w) => t.map((id, i) => _szSaeule(l.X(x + i * dx) - 22, Y(id), 44, 156 - Y(id), w ? 'A' : 'S', w, i * 3)).join('');
  const g = (t, x, dx, w) => t.map((id, i) => [id, l.X(x + i * dx), Y(id) - 25, 44, w ? 'w' : 'aus']);
  return _szene('gefaelle', 156, team(l.W, 36, 54, true) + team(l.L, 324, -54, false) + _skStand(l, 180, 88, 44), g(l.W, 36, 54, true).concat(g(l.L, 324, -54, false)));
}
// Eine Sternschnuppe: so ein Ausgang fällt aus der Reihe.
function _skSchnuppe(d, l){
  const X = l.X;
  return _szene('schnuppe', 156, _szSterne(28, 132) + `<g class="sz-schnuppe" style="--r:${l.aw ? 1 : -1}"><path d="M${X(24)} 8L${X(236)} 35.500L${X(234)} 41Z" fill="url(#sz${l.aw ? 'Az' : 'Azr'})" opacity=".8"/>${_szSchein(X(236), 38, 40, 'A')}<circle cx="${X(236)}" cy="38" r="6" fill="var(--acid)"/></g>` + _skStand(l, 180, 106, 48),
    _skPaar(l, true, 34, 88, 46, 34, 40).concat(_skPaar(l, false, 326, 88, 46, -34, 40)));
}
// Der Herzschlag: bei den Siegern schlägt er noch.
function _skHerz(d, l){
  const zug = [[0, 0], [30, 0], [40, -8], [48, 0], [58, 0], [66, 12], [78, -36], [90, 28], [98, 0], [112, 0], [122, -10], [132, 0], [150, 0]], X = l.X, y = 112;
  const w = zug.map(([x, v]) => `${_sz1(X(x * 1.2))} ${y + v}`).join('L'), v = [[360, 0], [306, 0], [298, -5], [291, 4], [284, 0], [180, 0]].map(([x, u]) => `${X(x)} ${y + u}`).join('L');
  return _szene('herz', 152, _szSchein(X(94), y, 90, 'A') + `<path class="sz-linie" pathLength="1" d="M${v}" stroke="var(--red)" stroke-opacity=".7"/><path class="sz-linie" pathLength="1" d="M${w}" stroke="var(--acid)"/><circle class="sz-ziel" cx="180" cy="${y}" r="5" fill="var(--acid)"/>` + _skStand(l, 180, 62, 46),
    _skPaar(l, true, 32, 44, 46, 52, 0).concat(_skPaar(l, false, 328, 44, 46, -52, 0)));
}
// Der klare Sieg: eine Welle, die fast die ganze Karte nimmt.
function _skWelle(d, l){
  const X = l.X, k = 256, a = 22, w = `C${X(k + a)} 34 ${X(k - a)} 58 ${X(k)} 84S${X(k + a)} 128 ${X(k - 6)} 150`;
  return _szene('welle2', 150, `<path class="sz-flut" d="M${X(0)} 0H${X(k)}${w}H${X(0)}Z" fill="url(#szBA)"/><path class="sz-linie" pathLength="1" d="M${X(k)} 0${w}" stroke="var(--acid)"/>`
    + _skStand(l, X(176), 94, l.hoch > 9 ? 52 : 60), _skPaar(l, true, 38, 44, 56, 34, 58).concat(_skPaar(l, false, 332, 50, 38, -8, 50)));
}
// Ohne Anlass: vier Gesichter, der Stand, das Licht bei den Siegern.
function _skLicht(d, l){
  return _szene('licht', 120, _szSchein(l.X(60), 60, 110, 'A') + _skStand(l, 180, 78, 54), _skPaar(l, true, 36, 36, 46, 38, 44).concat(_skPaar(l, false, 324, 36, 46, -38, 44)));
}
// ── Was nur hier so aussieht: Tisch, Tor, zehn Ausgänge ──────────────
const SK_WORT = {eins:'Partie'};
// Der Tisch von oben: vier Stangen, an jeder, wer dort stand.
function _skFeld(d, l){
  const s = (d.slots || []).slice(0, 4), x = [58, 138, 222, 302];
  if(s.length < 4) return _skLicht(d, l);
  return _szene('feld', 172, `<path d="M14 58H346V160H14Z" fill="url(#szTi)" stroke="var(--line2)" stroke-width="1.8"/><g fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.6"><path d="M180 58V160"/><circle cx="180" cy="109" r="26"/><path d="M14 88H34V130H14M346 88H326V130H346"/></g>`
    + x.map((X, i) => `<path d="M${X} 50V168" stroke="var(--ink2)" stroke-opacity=".45" stroke-width="2.4" stroke-linecap="round"/>`).join('') + _skStand(l, 180, 42, 42),
    s.map((p, i) => [p.id, x[i], 109, 48, p.w ? 'w' : 'aus']));
}
// Zu null: das eigene Tor blieb leer.
function _skZunull(d, l){
  return _szene('zunull', 156, _szSchein(180, 80, 120, 'G') + `<g stroke="#fff" stroke-opacity=".09" stroke-width="1">${Array.from({length:11}, (_, i) => `<path d="M${114 + i * 13.2} 30V136"/>`).join('')}${Array.from({length:8}, (_, i) => `<path d="M104 ${42 + i * 13}H256"/>`).join('')}</g><path d="M14 138H346" stroke="#fff" stroke-opacity=".14" stroke-width="1.4"/><path class="sz-steht" d="M102 138V26H258V138" fill="none" stroke="var(--gold)" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>`
    + _skStand(l, 180, 102, 50) + `<g fill="none" stroke="var(--ink2)" stroke-opacity=".6" stroke-width="1.6">${[[284, 131], [299, 131], [314, 131], [329, 131], [291.5, 118], [306.5, 118], [321.5, 118]].map(([x, y]) => `<circle cx="${l.X(x)}" cy="${y}" r="6.200"/>`).join('')}</g>`, _skPaar(l, true, 32, 48, 48, 32, 50).concat(_skPaar(l, false, 332, 38, 42, -42, 34)));
}
// Zehn Ausgänge, zehn Punkte, so hell wie oft es sie gab. Einer leuchtet.
function _skLampen(d, l){
  const n = d.n || [], mx = Math.max(1, ...n.slice(1)), x = k => 36 + (10 - k) * 32, j = Math.max(1, Math.min(10, d.diff));
  return _szene('lampen', 156, `<path d="M36 24H324" stroke="#fff" stroke-opacity=".12" stroke-width="1.6"/><path class="sz-kegel" d="M${x(j) - 6} 30H${x(j) + 6}L236 132H124Z" fill="url(#szKG)"/>` + Array.from({length:10}, (_, i) => { const k = 10 - i, an = k === j; return `<g class="sz-lampe" style="--i:${i}">${an ? _szSchein(x(k), 24, 40, 'G') : ''}<circle cx="${x(k)}" cy="24" r="8" fill="var(--buehne)"/><circle cx="${x(k)}" cy="24" r="${an ? 9 : 7}" fill="var(--gold)" opacity="${an ? 1 : (.1 + .35 * (n[k] || 0) / mx).toFixed(2)}"/></g>`; }).join('')
    + _skStand(l, 180, 114, 48), _skPaar(l, true, 34, 78, 46, 36, 46).concat(_skPaar(l, false, 326, 78, 46, -36, 46)));
}

// Welche Zeichnung zu welcher Form gehört. `krimi`, `zeile`, `abstand`,
// `weste`, `transfer` und `pucks` stehen nur noch in alten Karten und
// bekommen die nächste Verwandte.
const SK_BILD = {
  plakat:_skPlakat, ticket:_skTicket, kreide:_skKreide, berge:_skBerge, rennen:_skRennen, riese:_skRiese,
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
