// ─── §11.6h — Die Szenen unter der Schlagzeile [§C33] ───
// Ein Bild ist zum Hinsehen da. Die Füße waren kleine Tabellen: ein Kasten
// im Kasten, darin Überschrift, Legende, Achsen und drei Nebenzahlen, und
// was los war, musste man lesen. Jeder ist jetzt eine Szene bis an den Rand
// der Karte: EIN Motiv, die Gesichter, höchstens eine große Zahl mit ihrer
// Einheit und klein daneben, woran sie sich misst (`_szNeben`). Alles
// Genauere steht im Blatt.
// Eine Szene ist 360 Einheiten breit und so hoch, wie sie es braucht. Sie
// wächst als Ganzes mit der Karte (`_szene`, 16b-szenen.css): was auf
// 360 px nebeneinander passt, passt auch auf 288.

const _sz1 = v => (Math.round(v * 10) / 10).toString();
// `g`: Gesichter als [Id, x, y, Größe, Klasse]; `mehr`: Markup darüber. Die
// Zeichnung hat ihr eigenes Maß (`.sz-b`): darüber passt eine Aufschrift
// (`_szMitTitel`), ohne dass ein Gesicht verrutscht.
// WIE HOCH [§C33]: `h` ist die Höhe oder der Ausschnitt `[oben, unten]`. Jede
// Szene endet knapp über und unter ihrem Motiv: zwischen Aufschrift, Bild und
// Kartenrand lagen je zehn bis zwanzig Einheiten Leere, und Kopf und Fuß
// machten zusammen über die Hälfte einer Partie-Karte aus. `SZ_RAND` ist die
// Luft links und rechts; was von Kante zu Kante läuft, zeichnet über sie
// hinaus.
const SZ_RAND = 14;
// Lage und Größe eines Teils über der Zeichnung, in denselben Einheiten.
function _szOrt(x, y, h, gr){
  const [o, u] = Array.isArray(h) ? h : [0, h], b = 360 + 2 * SZ_RAND;
  return `left:${_sz1((x + SZ_RAND) / b * 100)}%;top:${_sz1((y - o) / (u - o) * 100)}%;--g:${(gr / b * 100).toFixed(2)}cqi`;
}
// ── Was nach dem Aufbau weiterlebt [§C43] ────────────────────────────
// Ein Bild baute sich einmal auf und stand dann still. Jede Zeichnung trägt
// deshalb eine leise Bewegung, die zu ihr passt: am Kickertisch gleiten die
// Figuren, beim Tauziehen ruckt das Seil, über Glas zieht Licht, um eine
// Serie steigen Funken. Gezeichnet als EIN Teil neben dem SVG, nicht darin:
// nur so bewegt es die Grafikkarte, und Safari zeichnet das SVG nicht in
// jedem Bild neu. Die Art der Gesichter (`schweb`, `waage`, `zerren`) steht
// als Klasse an der Szene. Ohne Eintrag geht ein Ring vom Sieger aus.
const SZ_RUHE = {
  tafel:'streif', strom:'zerren', perlen:'streif', balken:'atem', ticket:'streif', feld:'schweb', tauziehen:'zerren', kreide:'ring', tacho:'atem',
  muenze:'streif', gefaelle:'schweb', schnuppe:'sterne', lampen:'atem', berge:'sterne', herz:'schlag', rennen:'zerren', welle2:'ring', riese:'atem',
  wippe:'waage', zunull:'selbst', zeile:'ring',
  thron:'funken', podest:'streif', treppe:'funken', komet:'funken', riss:'schlag', umlauf:'funken', schub:'zerren', morgen:'atem', domino:'ring',
  welle:'waage', fluss:'atem', fluch:'schlag', duelle:'ring', revanche:'selbst', gipfel:'sterne', ueberholt:'zerren', wasser:'schweb', hang:'atem',
  stadt:'sterne', halb:'atem', sterne:'sterne', medaille:'streif', medgross:'sterne', sockel:'streif', saeulen:'funken', skala:'streif', stein:'atem',
  zaehler:'streif', woche:'streif', licht:'schweb', puzzle:'schlag', strang:'atem', lichter:'sterne', seil:'waage', front:'ring', rolle:'schweb',
  tuer:'atem', sonne:'atem', uhr:'ring', laufbahn:'sterne', bahnen:'streif', sprung:'atem',
  tagweg:'atem', tagsaeulen:'streif', tagring:'schlag', stapel:'streif', ehvorn:'funken', gabe:'ring', wand:'streif', tafelzahl:'sterne',
  tafeleiner:'funken', bilanz:'atem'
};
const SZ_RUHE_GESICHT = new Set(['schweb', 'waage', 'zerren']);
// [Klasse an der Szene, das Teil]. Der Einsatz liegt je Karte woanders,
// damit Kopf und Fuß nicht im Gleichschritt laufen.
function _szRuhe(cls, h, g){
  const name = cls.split(' ')[0], l = (g || []).filter(Boolean), z = l.find(x => ['w', 'ins', 'gold', 'ring', 'viol'].includes(x[4])) || l[0];
  let art = SZ_RUHE[name] || 'ring';
  const beginn = `--rd:${(_spVisualHash(name + (z ? z[0] : '')) % 24) / 10}s`;
  // Der letzte Ball bei zu null und das Pendel der Revanche bewegen sich selbst.
  if(art === 'selbst') return ['', ''];
  if(SZ_RUHE_GESICHT.has(art)){ if(l.some(x => x[4] === 'w')) return [` r-${art}" style="${beginn}`, '']; art = 'streif'; }
  if(art === 'streif' || art === 'sterne' || !z) return ['', `<i class="sz-r r-${z ? art : 'streif'}" style="${beginn}"></i>`];
  // Um ein Zeichen statt eines nackten Gesichts geht kein Ring: er schnitte
  // durch seinen Kranz.
  if(art === 'ring' && z[4] === 'ins') art = 'atem';
  return ['', `<i class="sz-r r-${art}" style="${_szOrt(z[1], z[2], h, z[3])};${beginn}"></i>`];
}
function _szene(cls, h, svg, g, mehr){
  const pm = pmap(), [o, u] = Array.isArray(h) ? h : [0, h], b = 360 + 2 * SZ_RAND;
  const [an, ruhe] = _szRuhe(cls, h, g);
  return `<div class="sp-fk sz szk-${cls}${an}"><div class="sz-b" style="aspect-ratio:${b}/${_sz1(u - o)}"><svg viewBox="${-SZ_RAND} ${_sz1(o)} ${b} ${_sz1(u - o)}" aria-hidden="true">${svg}</svg>${ruhe}`
    + (g || []).filter(x => x && pm[x[0]]).map(([id, x, y, gr, kl], i) => kl === 'ins' ? _szWappen(id, x, y, h, gr) :
      `<span class="sz-g${kl ? ' ' + kl : ''}" style="${_szOrt(x, y, h, gr)};--i:${i}">${_spChip(id)}</span>`).join('')
    + (mehr || '') + `</div></div>`;
}
// Eine Lage über der Szene, im selben Maß wie ihre Zeichnung: was sich als
// Ganzes bewegt (ein Netz) oder vor etwas Bewegtem steht (der Stand). Das
// SVG steckt in einem HTML-Teil, und nur dieses bewegt sich [§C43].
function _szLage(kl, [o, u], svg){
  return `<i class="sz-lage ${kl}"><svg viewBox="${-SZ_RAND} ${_sz1(o)} ${360 + 2 * SZ_RAND} ${_sz1(u - o)}" aria-hidden="true">${svg}</svg></i>`;
}
// DIE AUFSCHRIFT [§C33]: links, was das Bild zeigt, rechts, was ihm fehlt.
// Ein geteiltes Feld mit „14" und „6" war die Bilanz zweier Spieler, eine
// Zahl mit Balken die Elo eines Monats, und keins von beiden sagte es. Jeder
// Fuß trägt sie an derselben Stelle, auch der einer alten Karte: gespeichert
// sind nur Daten, die Worte kommen beim Zeichnen dazu.
function _szMitTitel(html, titel){
  const [t, z] = titel || [];
  return html && t ? html.replace(/^<div class="sp-fk sz[^>]*>/, x => x + `<div class="sz-ti"><b>${esc(t)}</b>${z ? `<span>${esc(z)}</span>` : ''}</div>`) : html;
}
// Eine Zahl oder ein kurzes Wort in der Szene: x, Grundlinie, Größe, Farbe.
function _szT(x, y, gr, text, f, an, kl){
  return `<text class="${kl || 'sz-n'}" x="${_sz1(x)}" y="${_sz1(y)}" font-size="${_sz1(gr)}"${an ? ` text-anchor="${an}"` : ''} fill="${f || 'var(--ink)'}">${text}</text>`;
}
// Die Einheit unter der Zahl, das einzige Wort einer Szene; `_szZE` setzt
// beide nebeneinander in einen Text: so bleibt der Abstand bei jeder Zahl.
function _szE(x, y, text, an){ return _szT(x, y, 13.6, text, 'var(--ink2)', an, 'sz-e'); }
function _szZE(x, y, gr, z, wort, f, an){
  return `<text x="${_sz1(x)}" y="${_sz1(y)}"${an ? ` text-anchor="${an}"` : ''}><tspan class="sz-n" font-size="${gr}" fill="${f}">${z}</tspan><tspan class="sz-e" dx="6" font-size="13" fill="var(--ink2)">${wort}</tspan></text>`;
}
// Der Vergleich zur großen Zahl: klein und leise, nie die Hauptsache. „+18"
// ohne Einheit, eine Quote ohne ihre Partien und Säulen ohne Namen ließen
// jeden raten; zu jeder Zahl steht jetzt, was sie zählt und woran sie sich
// misst [§C33].
function _szNeben(x, y, text, an){ return _szT(x, y, 12, text, 'var(--muted)', an, 'sz-e'); }
const _szElo = v => (v < 0 ? '−' : '') + _spZahl(v);
// Wie breit eine Zahl in Archivo Black steht, damit ihre Einheit danebenpasst.
function _szB(text, gr){ return [...String(text)].reduce((s, c) => s + (/[.,:]/.test(c) ? .34 : c === '1' ? .56 : /[+−±]/.test(c) ? .66 : .7), 0) * gr; }
function _szSchein(x, y, r, ton, o){ return `<circle cx="${_sz1(x)}" cy="${_sz1(y)}" r="${_sz1(r)}" fill="url(#szL${ton})"${o ? ` opacity="${o}"` : ''}/>`; }
// Der Ton einer Szene als Farbe der App [§C25].
const SZ_FARBE = {A:'acid', G:'gold', O:'orange', R:'red', S:'ink2', V:'purple', B:'blue', M:'silber', Z:'bronze'};
const _szF = ton => `var(--${SZ_FARBE[ton]})`;
// Ein Körper der Szene: durchscheinende Fläche, oben eine Kante in ihrer
// Farbe. Säule, Stufe, Sockel und Podest sind alle dieser eine.
function _szSaeule(x, y, b, h, ton, an, i, kl){
  return `<g class="sz-hoch${kl ? ' ' + kl : ''}" style="--i:${i || 0}"><rect x="${_sz1(x)}" y="${_sz1(y)}" width="${_sz1(b)}" height="${_sz1(h)}" fill="url(#szB${ton === 'M' ? 'S' : ton === 'Z' ? 'O' : ton})"${an ? '' : ' opacity=".6"'}/><path d="M${_sz1(x)} ${_sz1(y)}h${_sz1(b)}" stroke="${_szF(ton)}" stroke-width="2.4"${an ? '' : ' stroke-opacity=".45"'}/></g>`;
}
// Der Stand als Schrift der Szene, Team A zuerst, die Zahl der Sieger in Acid.
function _szStand(x, y, gr, a, b, aw){
  return `<text class="sz-n" x="${x}" y="${y}" font-size="${gr}" text-anchor="middle"><tspan fill="var(--${aw ? 'acid' : 'ink2'})">${_spZahl(a)}</tspan><tspan fill="var(--muted)">:</tspan><tspan fill="var(--${aw ? 'ink2' : 'acid'})">${_spZahl(b)}</tspan></text>`;
}
function _szPunkte(v, x0, x1, y0, y1, lo, hi){
  const n = Math.max(1, v.length - 1), sp = Math.max(1e-6, hi - lo);
  return v.map((w, i) => [x0 + (x1 - x0) * i / n, y1 - (y1 - y0) * (w - lo) / sp]);
}
const _szPfad = p => p.length > 2 ? glattPfad(p) : `M${p.map(q => q.map(_sz1).join(' ')).join('L')}`;

// ── Die Tabelle: Thron, Podest, Sprung ───────────────────────────────
// Neu vorn: die Eins, daneben der Neue mit seinem Zeichen, der Alte fällt weg.
function _szThron(d){
  const z = d.zeilen || [], neu = z.find(x => x.q === 1), alt = z.find(x => x.p === 1 && x.q !== 1);
  if(!neu) return _szSprung(d);
  return _szene('thron', [10, 126], _szSchein(206, 67, 100, 'G') + (neu.p > 1 ? _szT(44, 95, 98, '1', 'var(--gold)', '', 'sz-n gross') + _szNeben(74, 118, `davor Platz ${_spZahl(neu.p)}`, 'middle') : _szT(36, 110, 116, '1', 'var(--gold)', '', 'sz-n gross'))
    + (alt ? `<path class="sz-fall" d="M258 50C292 45 312 54 317 70" stroke="var(--red)"/>` + _szNeben(318, 122, `Platz ${_spZahl(alt.q)}`, 'middle') : ''),
    [[neu.id, 206, 67, 102, 'ins'], alt && [alt.id, 318, 91, 34, 'aus']]);
}
// Das Podest nach dieser Partie; der Pfeil sagt, wer kam und ging.
function _szPodest(d){
  const auf = p => (d.zeilen || []).find(z => z.q === p);
  if(d.von !== 1 || !auf(1) || !auf(2) || !auf(3)) return '';
  const block = (p, x, b, y) => { const z = auf(p), m = x + b / 2, f = ['', 'gold', 'silber', 'bronze'][p];
    const pf = z.p === p ? '' : `<path d="M${m + 18} ${y + (p === 1 ? 34 : 31) - (z.p > p ? 0 : 9)}h14l-7 ${z.p > p ? -10 : 10}z" fill="${z.p > p ? 'var(--acid)' : 'var(--red)'}"/>`;
    return _szSaeule(x, y, b, 170 - y, ['', 'G', 'M', 'Z'][p], true, 3 - p) + _szT(m, y + (p === 1 ? 42 : 36), p === 1 ? 34 : 28, p, `var(--${f})`, 'middle') + pf; };
  return _szene('podest', [0, 136], _szSchein(180, 40, 90, 'G') + block(2, 24, 100, 85) + block(3, 236, 100, 95) + block(1, 128, 104, 74),
    [[auf(2).id, 74, 56, 56, 'ins'], [auf(1).id, 180, 37, 70, 'ins'], [auf(3).id, 286, 66, 56, 'ins']]);
}
// Der Sprung: ein Bogen über alle, an denen jemand vorbeikam.
function _szSprung(d){
  const z = d.zeilen || [], held = z.slice().sort((a, b) => (b.p - b.q) - (a.p - a.q))[0];
  if(!held) return '';
  const lo = held.q, hi = Math.max(held.p, lo + 1), alle = z.filter(x => x.q >= Math.max(1, lo - 1) && x.q <= hi + 1).sort((a, b) => a.q - b.q).slice(0, 7);
  const n = alle.length, X = i => n < 2 ? 180 : 40 + 280 * i / (n - 1), i0 = alle.indexOf(held), i1 = Math.max(i0 + 1, alle.findIndex(x => x.q === hi)), gr = n < 2 ? 66 : Math.min(66, 2 * (280 / (n - 1) - 20));
  const a = X(i0), b = X(Math.min(n - 1, i1)), top = Math.max(12, 44 - (b - a) * .16);
  return _szene('sprung', [8, 134], _szSchein(a, 70, 74, 'A')
    + `<path class="sz-zug" pathLength="1" d="M${_sz1(b)} 62C${_sz1(b - 8)} ${_sz1(top)} ${_sz1(a + 40)} ${_sz1(top - 4)} ${_sz1(a + gr * .3)} ${_sz1(70 - gr * .42)}" stroke="url(#szAq)"/>`
    + alle.map((x, i) => _szT(X(i), 125, x === held ? 24 : 13, _spZahl(x.q), x === held ? 'var(--acid)' : 'var(--muted)', 'middle')).join(''),
    alle.map((x, i) => [x.id, X(i), x === held ? 70 : 82, x === held ? gr : 32, x === held ? 'ins' : 'aus']));
}

// ── Serien ───────────────────────────────────────────────────────────
// Der Komet: jeder Sieg ein Funke, der jüngste der heißeste. Reicht die
// Serie an den Rekord der Liga, ist sie Gold.
function _szKomet(d){
  const n = Math.min(14, d.laenge), T = t => [30 + 250 * t, 116 - 58 * Math.pow(t, 1.5)], rek = d.liga && d.laenge >= d.liga;
  const oben = [], unten = [];
  for(let i = 0; i <= 12; i++){ const t = i / 12, [x, y] = T(t), b = 1 + 22 * t * t; oben.push([x, y - b]); unten.unshift([x, y + b]); }
  const z = _spZahl(d.laenge), ton = rek ? 'G' : 'O', f = _szF(ton);
  // Fünf Siege sind für den einen viel, für die andere wenig.
  const eigen = rek || !d.eig ? '' : _szNeben(24, 82, d.eig > d.laenge ? `eigener Rekord: ${_spZahl(d.eig)}` : 'eigener Rekord');
  return _szene('komet', [8, 124], _szSchein(296, 58, 92, ton) + `<path d="${_szPfad(oben)}L${_szPfad(unten).slice(1)}Z" fill="url(#sz${ton}q)" opacity=".28"/>`
    + Array.from({length:n}, (_, i) => { const t = n < 2 ? 1 : i / n + .02, [x, y] = T(t); return `<circle class="sz-funke" style="--i:${i}" cx="${_sz1(x)}" cy="${_sz1(y)}" r="${_sz1(2.4 + 3.6 * t)}" fill="${f}" opacity="${(.35 + .65 * t).toFixed(2)}"/>`; }).join('')
    + _szZE(22, 62, 56, z, 'Siege', f) + eigen, [[d.pid, 298, 58, 92, 'ins']]);
}
// Die Treppe: jeder Sieg eine Stufe; bis zum Rekord der Liga sind sie leer.
function _szTreppe(d){
  const max = Math.max(d.laenge, d.eig, d.liga, 1);
  if(max > 16 || d.laenge < 3) return '';
  const b = 336 / max, x = i => 12 + b * i, y = i => 122 - 62 * (i + 1) / max, i = d.laenge - 1;
  const stufe = k => { const an = k < d.laenge, rek = k + 1 === d.liga; return _szSaeule(x(k) + 1, y(k), b - 2, 150 - y(k), rek ? 'G' : an ? 'O' : 'S', an || rek, k); };
  const cx = Math.min(328, x(i) + b / 2);
  return _szene('treppe', [3, 131], _szSchein(x(i) + b / 2, y(i) - 28, 76, 'O') + Array.from({length:max}, (_, k) => stufe(k)).join('')
    + _szZE(cx < 150 ? cx + 44 : 20, 50, 46, _spZahl(d.laenge), 'Siege', 'var(--orange)'), [[d.pid, cx, y(i) - 27, 54, 'ins']]);
}
// Der Riss: die Zahl der Serie bricht entzwei.
function _szRiss(d){
  const z = _spZahl(d.laenge), gr = [114, 98, 74][z.length - 1] || 58, zahl = _szT(180, 104, gr, z, 'var(--orange)', 'middle', 'sz-n gross'), br = (d.brecher || []).slice(0, 2);
  return _szene('riss', [12, 120], _szSchein(180, 66, 110, 'R') + `<g class="sz-bl"><g clip-path="url(#szCl)">${zahl}</g></g><g class="sz-br"><g clip-path="url(#szCr)">${zahl}</g></g>`
    + `<path class="sz-blitz" pathLength="1" d="M188 0L172 30L192 52L168 78L186 104L174 132"/>`,
    [[d.opfer, 56, 66, 54, 'aus']].concat(br.map((id, i) => [id, br.length > 1 ? 288 + i * 30 : 304, br.length > 1 ? 48 + i * 38 : 66, br.length > 1 ? 42 : 54, 'w'])));
}
// Zwei, um die ihre Siege kreisen.
function _szUmlauf(d){
  const n = Math.min(16, d.laenge), z = _spZahl(d.laenge);
  const pt = i => { const w = Math.PI * (.95 - 1.9 * (i + .5) / n); return [132 + 116 * Math.cos(w), 66 + 41 * Math.sin(w) + 10 * Math.cos(w)]; };
  return _szene('umlauf', [8, 124], _szSchein(132, 66, 96, 'O') + `<ellipse cx="132" cy="66" rx="116" ry="41" transform="rotate(4.9 132 66)" fill="none" stroke="var(--orange)" stroke-opacity=".3" stroke-width="1.4"/>`
    + Array.from({length:n}, (_, i) => { const [x, y] = pt(i); return `<circle class="sz-funke" style="--i:${i}" cx="${_sz1(x)}" cy="${_sz1(y)}" r="5" fill="var(--orange)"/>`; }).join('')
    + _szT(338, 80, 60, z, 'var(--orange)', 'end') + _szE(338, 102, 'Siege', 'end'), [[d.A, 100, 66, 60, 'ins'], [d.B, 164, 66, 60, 'ins']]);
}
// Zwei Duos: die Pfeile schieben, einer je Sieg in Folge; darunter die
// Bilanz der vier und ihre Partien als Spur.
function _szSchub(d){
  const n = Math.min(6, d.k), folge = (d.folge || []).slice(-24), re = d.ab, b = 320 / Math.max(8, folge.length), m = 180 - b * folge.length / 2;
  const pf = i => { const u = (i - (n - 1) / 2) * 22, s = re ? -1 : 1; return `<path class="sz-schub" style="--i:${re ? n - 1 - i : i}" d="M${_sz1(180 + u - 7 * s)} 30L${_sz1(180 + u + 7 * s)} 50L${_sz1(180 + u - 7 * s)} 70" stroke-opacity="${(.35 + .65 * (re ? n - i : i + 1) / n).toFixed(2)}"/>`; };
  const W = d.W || [], L = d.L || [], paar = (ids, x, k) => ids.map((id, i) => [id, x + (i ? 25 : -25), 50, 46, k]);
  const X = re ? 288 : 72, u = d.n ? 14 : 0, bilanz = d.n ? _szSiege(X, 92, d.s, true) + _szSiege(360 - X, 92, d.n - d.s) : '';
  return _szene('schub', [20, 112 + u], bilanz + _szSchein(re ? 288 : 72, 50, 84, 'A') + Array.from({length:n}, (_, i) => pf(i)).join('')
    + folge.map((w, i) => `<rect class="sz-spur" style="--i:${i}" x="${_sz1(m + i * b + 1.5)}" y="${(w ? 88 : 96) + u}" width="${_sz1(b - 3)}" height="${w ? 16 : 8}" rx="3" fill="${w ? 'var(--acid)' : 'var(--red)'}" opacity="${i === folge.length - 1 ? 1 : .5}"/>`).join(''),
    re ? paar(L, 72, 'aus').concat(paar(W, 288, 'w')) : paar(W, 72, 'w').concat(paar(L, 288, 'aus')));
}

// ── Pleiten und die Wende ────────────────────────────────────────────
// Die Linie fällt, dann geht die Sonne auf. Ihr höchster Punkt liegt bei 42:
// dort sitzt das Gesicht, und bei 26 ragte es in die Aufschrift.
function _szMorgen(d){
  const v = (d.werte || []).map(w => w.v);
  if(v.length < 3) return '';
  const p = _szPunkte(v, -SZ_RAND, 300, 42, 98, Math.min(...v), Math.max(...v)), e = p[p.length - 1], z = _spVz(d.d), v1 = p[p.length - 2];
  return _szene('morgen', [4, 130], _szSchein(e[0], e[1], 92, 'A') + `<path d="${_szPfad(p.slice(0, -1))}L${_sz1(v1[0])} 146H${-SZ_RAND}Z" fill="url(#szFR)"/><path class="sz-linie" pathLength="1" d="${_szPfad(p.slice(0, -1))}" stroke="var(--red)"/>`
    + `<path class="sz-linie auf" pathLength="1" d="M${_sz1(v1[0])} ${_sz1(v1[1])}L${_sz1(e[0])} ${_sz1(e[1])}" stroke="var(--acid)"/>` + _szZE(20, 122, 36, z, 'Elo', 'var(--acid)'), [[d.pid, e[0] + 12, Math.min(92, e[1]), 72, 'ins']]);
}
// Jede Niederlage ein umgefallener Stein, der Sieg bleibt stehen.
function _szDomino(d){
  const n = Math.min(12, d.n), dx = Math.min(24, 190 / n), breit = n * dx + 64, x0 = (360 - breit - 30) / 2 + 4, xs = x0 + n * dx + 58;
  const stein = i => `<g class="sz-stein" style="--i:${i};transform-origin:${_sz1(x0 + i * dx + 11)}px 124px"><rect transform="rotate(62 ${_sz1(x0 + i * dx + 11)} 124)" x="${_sz1(x0 + i * dx)}" y="82" width="11" height="42" rx="3" fill="var(--red)" fill-opacity=".22" stroke="var(--red)" stroke-width="1.6" opacity="${(.45 + .55 * (i + 1) / n).toFixed(2)}"/></g>`;
  return _szene('domino', [14, 132], _szSchein(xs + 7, 76, 84, 'A') + `<path d="M${-SZ_RAND} 124.800H${360 + SZ_RAND}" stroke="rgba(255,255,255,.14)" stroke-width="1.4"/>`
    + Array.from({length:n}, (_, i) => stein(n - 1 - i)).join('') + `<rect class="sz-steht" x="${_sz1(xs)}" y="82" width="14" height="42" rx="3" fill="var(--acid)"/>`, [[d.pid, xs + 7, 50, 62, 'ins']]);
}

// ── Zwei gegeneinander ───────────────────────────────────────────────
// Alle Duelle als Welle: nach oben die einen, nach unten die anderen.
function _szWelle(d){
  const l = (d.spiele || []).slice(-30), n = l.length;
  if(!n) return '';
  const b = 332 / n, mx = Math.max(1, ...l.map(s => s.diff)), an = _spZahl(d.aw), bn = _spZahl(d.gesamt - d.aw), vorn = d.aw >= d.gesamt - d.aw;
  return _szene('welle', [4, 130], _szSchein(180, 90, 170, vorn ? 'A' : 'S', .5) + `<path d="M14 90H346" stroke="rgba(255,255,255,.14)" stroke-width="1.2"/>`
    + l.map((s, i) => { const h = 6 + 27 * s.diff / mx, x = 14 + b * (i + .5), w = Math.min(9, b * .62);
      return `<rect class="sz-welle ${s.a ? 'o' : 'u'}${s.jetzt ? ' jetzt' : ''}" style="--i:${i}" x="${_sz1(x - w / 2)}" y="${_sz1(s.a ? 88 - h : 92)}" width="${_sz1(w)}" height="${_sz1(h)}" rx="${_sz1(w / 2)}" fill="${s.a ? 'var(--acid)' : 'var(--ink2)'}"/>`; }).join('')
    + [[62, d.aw, an, vorn], [298, d.gesamt - d.aw, bn, !vorn]].map(([x, k, t, v], i) => _szZE(x, 42, Math.min(36, _sz1(76 / _szB(t, 1))), t, k === 1 ? 'Sieg' : 'Siege', v ? 'var(--acid)' : 'var(--ink2)', i ? 'end' : '')).join(''),
    [[d.A, 34, 30, 42, vorn ? 'w' : ''], [d.B, 326, 30, 42, vorn ? '' : 'w']]);
}
// Die Bilanz als Fluss zwischen zwei Ufern; am Ende liegt er drüben.
function _szFluss(d){
  const v = d.verlauf || [], mx = Math.max(1, ...v.map(Math.abs));
  if(v.length < 3) return '';
  const p = _szPunkte(v, 62, 222, 20, 104, -mx, mx), e = p[p.length - 1], pf = _szPfad(p), l = d.n - d.s;
  // Die Linie in der Mitte ist der Gleichstand; das Wort steht nur, wo die
  // Kurve ihm Platz lässt.
  const gleich = v.slice(0, Math.ceil(v.length * .45)).every(w => w <= 0) ? _szNeben(66, 57, 'gleichauf') : '';
  return _szene('fluss', [5, 119], _szSchein(e[0], e[1], 70, 'A') + `<path d="${pf}L222 62L62 62Z" fill="url(#szFA)" opacity=".8"/><path d="M62 62H222" stroke="rgba(255,255,255,.16)" stroke-width="1.2" stroke-dasharray="3 5"/>`
    + `<path class="sz-linie" pathLength="1" d="${pf}" stroke="url(#szRA)"/><circle class="sz-ziel" cx="${_sz1(e[0])}" cy="${_sz1(e[1])}" r="7" fill="var(--acid)"/>`
    + gleich + _szT(344, 74, 34, `${_spZahl(d.s)}:${_spZahl(l)}`, 'var(--acid)', 'end'), [[d.w, 32, 34, 42, 'w'], [d.l, 32, 90, 42, 'aus']]);
}
// Unter dem Gesicht steht, was die Zahl zählt: „14 | 6" auf zwei Flächen
// ließ jeden raten, wovon.
function _szSiege(x, y, n, w){ return _szZE(x, y, 17, _spZahl(n), n === 1 ? 'Sieg' : 'Siege', w ? 'var(--acid)' : 'var(--ink2)', 'middle'); }
// Angstgegner: jede Niederlage ein Glied der Kette, das letzte ist auf.
function _szGegner(d){
  if(!d.fluch) return _szDuelle(d);
  const X = x => d.ab ? x : 360 - x, n = Math.min(10, d.fluch), b = Math.min(34, 176 / n + 5), s = (184 - b) / Math.max(1, n - 1);
  const glied = i => { const auf = i === n - 1, x = 70 + i * Math.min(s, b - 7), m = X(x + b / 2);
    return `<g class="sz-spur" style="--i:${i}"><rect x="${_sz1(m - b / 2)}" y="45" width="${_sz1(b)}" height="18" rx="9" transform="rotate(${auf ? (d.ab ? -24 : 24) : 0} ${_sz1(X(x))} 54)"/></g>`; };
  const ende = 70 + (n - 1) * Math.min(s, b - 7) + b, k = X(Math.min(272, ende + 16));
  return _szene('fluch', [18, 112], _szSchein(X(318), 50, 84, 'A') + `<g fill="none" stroke="var(--red)" stroke-opacity=".8" stroke-width="3">${Array.from({length:n}, (_, i) => glied(i)).join('')}</g>`
    + `<g class="sz-knall" stroke="var(--acid)" stroke-width="2.6" stroke-linecap="round" transform="translate(${_sz1(k)} 50)"><path d="M0 -12V-21M9 -8L15 -15M-9 -8L-15 -15M0 12V21M9 8L15 15M-9 8L-15 15"/></g>`
    + _szSiege(X(38), 102, d.n - d.s) + _szSiege(X(318), 102, d.s, true), [[d.l, X(38), 52, 50, 'aus'], [d.w, X(318), 50, 60, 'w']]);
}
// Die letzten Duelle der zwei als Weg: oben gewonnen, unten verloren, am
// Ende das Gesicht, das diesmal gewann. Vorher lagen hier zwei schräg
// geteilte Flächen mit je einer Zahl: keine sagte, was sie zählt, und von
// fünf Niederlagen in Folge war nichts zu sehen.
function _szDuelle(d){
  // Eine Pechsträhne steht ganz da, bis zwölf Niederlagen: die Schlagzeile
  // nennt ihre Zahl, und acht Kreuze unter „12 Niederlagen" zählen sich falsch.
  const l = (d.folge || []).slice(-Math.max(9, Math.min(13, (d.fluch || 0) + 1))), n = l.length;
  if(!n) return '';
  const X = x => d.ab ? x : 360 - x, s = Math.min(24, 184 / Math.max(1, n - 1)), x0 = 268 - (n - 1) * s, r = Math.min(9, s * .4);
  const p = l.slice(0, -1).map((w, i) => [X(x0 + i * s), w ? 38 : 70, w]), e = [X(290), 46], v = p[p.length - 1];
  const zug = q => q.map(([x, y]) => `${_sz1(x)} ${_sz1(y)}`).join('L');
  const kreuz = r * .38, marke = ([x, y, w], i) => `<g class="sz-spur" style="--i:${i}"><circle cx="${_sz1(x)}" cy="${y}" r="${_sz1(r)}" fill="var(--${w ? 'acid' : 'red'})"/><path d="${w
    ? `M${_sz1(x - kreuz)} ${_sz1(y + .1)}L${_sz1(x - kreuz * .2)} ${_sz1(y + kreuz * .8)}L${_sz1(x + kreuz * 1.1)} ${_sz1(y - kreuz * .8)}`
    : `M${_sz1(x - kreuz)} ${_sz1(y - kreuz)}L${_sz1(x + kreuz)} ${_sz1(y + kreuz)}M${_sz1(x + kreuz)} ${_sz1(y - kreuz)}L${_sz1(x - kreuz)} ${_sz1(y + kreuz)}`}" fill="none" stroke="#12160f" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  return _szene('duelle', [14, 112], _szSchein(X(318), 50, 84, 'A') + (p.length > 1 ? `<path d="M${zug(p)}" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="2"/>` : '')
    + (v ? `<path class="sz-linie" pathLength="1" d="M${zug([v, e])}" stroke="var(--acid)"/>` : '') + p.map(marke).join('')
    + _szSiege(X(38), 102, d.n - d.s) + _szSiege(X(318), 102, d.s, true), [[d.l, X(38), 52, 50, 'aus'], [d.w, X(318), 50, 60, 'w']]);
}
// Die Revanche: das Pendel schlägt zurück. Es hing beim letzten Duell auf der
// Seite derer, die damals gewannen, und schwingt jetzt herüber, je Tor
// Vorsprung ein Strich weiter. In der Mitte stand hier einmal groß der Stand
// dieser Partie, den der Kopf schon zeigt; jetzt steht er klein darunter,
// und das Bild sagt, was der Kopf nicht sagt: wie hoch es zuletzt ausging.
const SZ_PENDEL = {feld:[-2, 132], y:4, r:65};
function _szRevanche(d){
  const {feld, y, r} = SZ_PENDEL, s = d.ab ? 1 : -1, neu = Math.max(1, d.hoch - d.tief), alt = Math.max(1, d.vHoch - d.vTief), mx = Math.max(5, neu, alt);
  const grad = n => 15 + 58 * (n - 1) / (mx - 1), ort = (g, l) => [180 + l * Math.sin(g * Math.PI / 180), y + l * Math.cos(g * Math.PI / 180)].map(_sz1).join(' ');
  const wA = -s * grad(alt), wN = s * grad(neu), [nx, ny] = ort(wN, r).split(' ').map(Number), [ax, ay] = ort(wA, r).split(' ');
  // Die Skala: ein Strich je Tor Vorsprung, links und rechts der Mitte.
  const strich = (v, i, n, f) => `<path${i < n ? ` class="sz-spur" style="--i:${v * s > 0 ? alt + i : alt - i}"` : ''} d="M${ort(v * grad(i + 1), r + 15)}L${ort(v * grad(i + 1), r + 23)}" stroke="${i < n ? f : 'rgba(255,255,255,.14)'}"/>`;
  const skala = Array.from({length:mx}, (_, i) => strich(-s, i, alt, 'var(--red)') + strich(s, i, neu, 'var(--acid)')).join('');
  // Beide Ergebnisse klein auf festen Plätzen: am Ausschlag selbst liefen sie
  // in die Striche und standen auf jeder Karte woanders.
  const folge = (h, l) => (d.ab ? [l, h] : [h, l]), n = folge(d.hoch, d.tief), xA = 180 - s * 56, xN = 180 + s * 56;
  const paar = (ids, v, gr, kl) => (ids || []).map((id, i) => [id, 180 + v * 148, 61 + (i ? 1 : -1) * (gr / 2 + 2.6), gr, kl]), W = paar(d.W, s, 46, 'w'), L = paar(d.L, -s, 40, 'aus');
  return _szene('revanche', feld, _szSchein(nx, Math.max(56, ny), 58, 'A') + `<g fill="none" stroke-width="3" stroke-linecap="round">${skala}</g>`
    + `<path d="M180 ${y}L${ax} ${ay}" stroke="#fff" stroke-opacity=".22" stroke-width="1.4" stroke-dasharray="3 5"/><circle cx="${ax}" cy="${ay}" r="9" fill="var(--buehne)" stroke="var(--red)" stroke-width="1.8" stroke-dasharray="3.1 3"/>`
    + _szT(xA, 108, 17, folge(d.vTief, d.vHoch).map(_spZahl).join(':'), 'var(--ink2)', 'middle') + _szNeben(xA, 120.5, d.seit ? `vor ${_spZahl(d.seit.n)} ${d.seit.e}` : 'zuletzt', 'middle')
    + _szStand(xN, 108, 17, n[0], n[1], !d.ab) + _szNeben(xN, 120.5, 'jetzt', 'middle'),
    d.ab ? L.concat(W) : W.concat(L),
    `<i class="sz-lage sz-schwing" style="--von:${_sz1(wN - wA)}deg">${_szLage('sz-schwingt', feld, `<path d="M180 ${y}L${nx} ${ny}" stroke="var(--ink2)" stroke-width="2.2"/><circle cx="180" cy="${y}" r="3.8" fill="var(--ink2)"/>` + _skBall(nx, ny, 10, true))}</i>`);
}
// Platz 1 und 2 am selben Tisch: zwei Gipfel, der Sieger steht im Licht.
function _szGipfel(d){
  const z = (d.zeilen || []).slice().sort((a, b) => (a.pre || 99) - (b.pre || 99)).slice(0, 2);
  if(z.length < 2) return '';
  const berg = (cx, y, b, x, w, i) => `<g class="sz-hoch" style="--i:${i * 3}">${_szBerg(cx, y, b, 150, w)}</g>` + _szT(cx, 122, 28, _spZahl(x.pre || i + 1), w ? 'var(--acid)' : 'var(--ink2)', 'middle');
  return _szene('gipfel', [6, 131], _szSchein(z[0].w ? 104 : 262, 50, 90, 'A') + berg(262, 78, 112, z[1], z[1].w, 1) + berg(104, 64, 124, z[0], z[0].w, 0),
    [[z[0].id, 104, 36, 48, z[0].w ? 'w' : 'aus'], [z[1].id, 262, 50, 48, z[1].w ? 'w' : 'aus']]);
}
// Ein Berg als Linie: der Grat in der Farbe seines Teams, darunter sein Hang.
function _szBerg(cx, y, b, u, w){
  const p = [[-1, u], [-.56, y + (u - y) * .52], [-.42, y + (u - y) * .46], [0, y], [.3, y + (u - y) * .38], [.42, y + (u - y) * .34], [1, u]].map(([x, v]) => `${_sz1(cx + x * b)} ${_sz1(v)}`).join('L');
  return `<path d="M${p}Z" fill="url(#szB${w ? 'A' : 'S'})"/><path d="M${p}" fill="none" stroke="var(--${w ? 'acid' : 'ink2'})" stroke-opacity="${w ? 1 : .5}" stroke-width="${w ? 2.6 : 1.8}" stroke-linejoin="round"/>`;
}
// Sterne am Himmel einer Szene, immer dieselben.
function _szSterne(n, h){
  return `<g fill="#dfe9f5">${Array.from({length:n}, (_, i) => `<circle cx="${(i * 137 + 23) % 380 - 10}" cy="${(i * 61 + 11) % h + 4}" r="${i % 4 ? .7 : 1.2}" opacity="${(.14 + (i * 7 % 10) / 26).toFixed(2)}"/>`).join('')}</g>`;
}
// Zwei Bahnen, einer zieht vorbei.
function _szUeberholt(d){
  const bahn = (p, q, y) => _szT(26, y, 15, _spZahl(p), 'var(--muted)', 'middle');
  return _szene('ueberholt', [8, 121], `<path d="M${-SZ_RAND} 94H0C96 94 120 40 214 40H${360 + SZ_RAND}" fill="none" stroke="rgba(var(--acid-rgb),.13)" stroke-width="46"/><path d="M${-SZ_RAND} 40H0C96 40 120 94 214 94H${360 + SZ_RAND}" fill="none" stroke="rgba(255,255,255,.055)" stroke-width="46"/>`
    + _szSchein(262, 40, 70, 'A') + `<path class="sz-zug" pathLength="1" d="M46 94C116 94 128 40 214 40H238" stroke="url(#szAz)"/><path class="sz-zug l" pathLength="1" d="M46 40C116 40 128 94 196 94" stroke="url(#szSz)"/>`
    + bahn(d.wPre, 0, 99) + bahn(d.lPre, 0, 45) + _szT(338, 54, 40, _spZahl(d.wPost), 'var(--acid)', 'end') + _szT(338, 103, 24, _spZahl(d.lPost), 'var(--muted)', 'end'),
    [[d.w, 262, 40, 54, 'w'], [d.l, 214, 94, 42, 'aus']]);
}

// ── Der Weg der Elo ──────────────────────────────────────────────────
// Den Tag über unter Wasser, am Ende wieder oben.
function _szWasser(d){
  const v = d.verlauf || [];
  if(v.length < 3) return '';
  const lo = Math.min(0, ...v), hi = Math.max(1, ...v), s = 66, k = Math.min(40 / Math.max(1, -lo), 3), p = v.map((w, i) => [20 + 268 * i / (v.length - 1), w <= 0 ? s - w * k : s - 14 * w / hi]), e = p[p.length - 1], t = p[v.indexOf(lo)];
  // Wie tief es an dem Tag ging, steht am tiefsten Punkt.
  const tief = lo < 0 ? _szNeben(Math.max(32, Math.min(250, t[0])), t[1] + 14, _spVz(lo), 'middle') : '';
  return _szene('wasser', [10, 128], `<g class="sz-woge"><path d="M-80 66S-40 72 -20 66C0 60 20 60 40 66S80 72 100 66S140 60 160 66S200 72 220 66S260 60 280 66S320 72 340 66S370 62 390 66V146H-20Z" fill="url(#szFB)"/><path d="M-80 66S-40 72 -20 66C0 60 20 60 40 66S80 72 100 66S140 60 160 66S200 72 220 66S260 60 280 66S320 72 340 66S370 62 390 66" fill="none" stroke="var(--blue)" stroke-opacity=".55" stroke-width="1.6"/></g>`
    + `<path class="sz-linie" pathLength="1" d="${_szPfad(p)}" stroke="url(#szWA)"/>` + _szSchein(e[0] + 10, e[1] - 8, 70, 'A') + tief + _szZE(20, 44, 38, _spVz(v[v.length - 1]), 'Elo', 'var(--acid)'), [[d.pid, e[0] + 14, Math.max(50, e[1] - 6), 72, 'ins']]);
}
// Der beste Tag: der Verlauf ist der Hang, oben steht, wer ihn ging.
function _szHang(d){
  const v = d.verlauf || [];
  if(v.length < 3) return '';
  const lo = Math.min(...v), hi = Math.max(...v), p = _szPunkte(v, -SZ_RAND, 288, 48, 112, lo, hi), e = p[p.length - 1], ab = `C${_sz1(e[0] + 14)} ${_sz1(e[1] + 4)} 326 88 ${360 + SZ_RAND} 116`;
  return _szene('hang', [2, 122], _szSchein(e[0] + 4, e[1] - 6, 88, 'A') + `<path d="${_szPfad(p)}${ab}V150H${-SZ_RAND}Z" fill="url(#szBA)"/><path d="M${_sz1(e[0])} ${_sz1(e[1])}${ab}" fill="none" stroke="var(--acid)" stroke-opacity=".3" stroke-width="1.8"/>`
    + `<path class="sz-linie" pathLength="1" d="${_szPfad(p)}" stroke="var(--acid)"/>` + _szZE(20, 46, 38, _spVz(v[v.length - 1]), 'Elo', 'var(--acid)'), [[d.pid, e[0] + 4, Math.max(40, e[1] - 8), 72, 'ins']]);
}
// Der höchste Stand des Monats: der jüngste Balken ist der höchste.
function _szStadt(d){
  const v = (d.verlauf || []).slice(-22), n = v.length;
  if(n < 3) return '';
  const lo = Math.min(...v), hi = Math.max(...v), b = 344 / n, H = w => 32 + 50 * (w - lo) / Math.max(1, hi - lo), z = _szElo(v[n - 1]), top = 150 - H(v[n - 1]), gx = 8 + b * (n - .5);
  return _szene('stadt', [2, 128], _szSchein(gx, top, 84, 'A') + v.map((w, i) => { const h = H(w), l = i === n - 1;
    return `<rect class="sz-hoch" style="--i:${i}" x="${_sz1(9.5 + b * i)}" y="${_sz1(150 - h)}" width="${_sz1(b - 3)}" height="${_sz1(h + 6)}" rx="3" fill="${l ? 'var(--acid)' : 'url(#szBA)'}"/>`; }).join('')
    + _szZE(20, 48, 42, z, 'Elo', 'var(--acid)'), [[d.pid, Math.min(324, gx - 2), top - 33, 62, 'ins']]);
}
// Halb und halb: der Bogen steht genau in der Mitte.
function _szHalb(d){
  const B = (r, a, b) => { const p = w => `${_sz1(180 + r * Math.cos(Math.PI * (1 + w)))} ${_sz1(120 + r * Math.sin(Math.PI * (1 + w)))}`; return `M${p(a)}A${r} ${r} 0 0 1 ${p(b)}`; };
  return _szene('halb', [10, 132], _szSchein(180, 90, 96, 'A') + `<path d="${B(92, 0, 1)}" stroke="rgba(255,255,255,.1)" stroke-width="8" stroke-linecap="round" fill="none"/><path class="sz-bogen" pathLength="1" d="${B(92, 0, .5)}" stroke="var(--acid)" stroke-width="8" stroke-linecap="round" fill="none"/>`
    + `<path d="M180 17V38" stroke="var(--ink)" stroke-width="2.6" stroke-linecap="round"/>` + _szT(16, 44, 30, '50 %', 'var(--acid)'), [[d.pid, 180, 88, 78, 'ins']]);
}
// Der höchste Stand überhaupt: hinauf zu den Sternen.
function _szSternenweg(d){
  const v = d.kurve || [];
  if(v.length < 3) return '';
  const p = _szPunkte(v, -SZ_RAND, 290, 46, 110, Math.min(...v), Math.max(...v)), e = p[p.length - 1], z = _szElo(d.elo);
  return _szene('sterne', [4, 124], _szSterne(30, 120) + _szSchein(e[0] + 8, e[1], 92, 'V') + `<path d="${_szPfad(p)}L${_sz1(e[0])} 150H${-SZ_RAND}Z" fill="url(#szFV)"/><path class="sz-linie" pathLength="1" d="${_szPfad(p)}" stroke="url(#szVA)"/>`
    + _szZE(20, 50, 44, z, 'Elo', 'var(--acid)'), [[d.pid, e[0] + 12, e[1], 78, 'ins']]);
}

// ── Auszeichnungen ───────────────────────────────────────────────────
// Die Medaille selbst, dreimal anders in Szene gesetzt: sie pendelt am
// Band, sie füllt das Bild, sie steht auf dem Sockel im Licht. Wie sie heißt
// und wer sie schon trägt, sagen die Zeile und das Blatt.
function _szMedLeute(d){
  return (Array.isArray(d.alle) && d.alle.length ? d.alle : d.wer ? [{pid:d.wer, rang:d.rang}] : []).filter(x => pmap()[x.pid]).slice(0, 4);
}
const _szMedTon = d => d.klasse === 'legendary' ? 'G' : 'V';
// Die Medaille: dunkler Grund, der Ring in ihrer Farbe. So sehen die
// Zeichen der Auszeichnungen auch im Profil und in den Awards aus.
function _szMuenze(x, y, r, ton){
  const f = _szF(ton), k = (q, mehr) => `<circle cx="${_sz1(x)}" cy="${_sz1(y)}" r="${_sz1(q)}" ${mehr}/>`;
  return k(r, 'fill="var(--buehne)"') + k(r, `fill="${f}" fill-opacity=".12" stroke="${f}" stroke-width="${_sz1(Math.max(1.8, r * .055))}"`) + k(r * .82, `fill="none" stroke="${f}" stroke-opacity=".32" stroke-width="1.2"`);
}
function _szMedZeichen(d, x, y, gr, h, kl){
  return `<span class="sz-z ${_szMedTon(d) === 'G' ? 'gold' : 'viol'}${kl ? ' ' + kl : ''}" style="${_szOrt(x, y, h, gr)}"><svg viewBox="0 0 24 24" aria-hidden="true">${icPfad(d.ic, 'trophy')}</svg></span>`;
}
// Die Leute neben der Medaille; ab dem zweiten Mal steht, das wievielte.
function _szMedReihe(d, x0, x1, y){
  const l = _szMedLeute(d), n = l.length, gr = [0, 88, 68, 46, 38][n], b = (x1 - x0) / n, ton = _szMedTon(d) === 'G' ? 'gold' : 'viol';
  const mal = l.some(x => x.rang > 1), Y = mal ? y - 14 : y;
  return {g:l.map((x, i) => [x.pid, x0 + b * (i + .5), Y, gr, n < 3 ? 'ins' : ton]),
    t:l.map((x, i) => x.rang > 1 ? _szT(x0 + b * (i + .5), Y + gr / 2 + (n > 2 ? 24 : 20), n > 2 ? 16 : 20, _spZahl(x.rang) + '×', `var(--${ton === 'gold' ? 'gold' : 'purple'})`, 'middle') : '').join('')};
}
function _szMedaille(d){
  if(!d) return '';
  const ton = _szMedTon(d), r = _szMedReihe(d, 186, 344, 64);
  return _szene('medaille', [0, 122], _szSchein(104, 76, 100, ton) + `<g class="sz-pendel"><path d="M74 -4H96L112 44H98Z" fill="url(#szB${ton})"/><path d="M134 -4H112L96 44H110Z" fill="url(#szB${ton})"/>${_szMuenze(104, 76, 39, ton)}</g>` + r.t,
    r.g, _szMedZeichen(d, 104, 76, 38, [0, 122], 'pendel'));
}
function _szMedGross(d){
  if(!d || !_szMedLeute(d).length) return '';
  const ton = _szMedTon(d), r = _szMedReihe(d, 192, 344, 64);
  return _szene('medgross', [5, 122], _szSchein(82, 90, 150, ton) + _szMuenze(82, 96, 84, ton) + r.t, r.g, _szMedZeichen(d, 82, 72, 64, [5, 122]));
}
function _szMedSockel(d){
  const l = d ? _szMedLeute(d) : [];
  if(!l.length || l.length > 2) return '';
  const ton = _szMedTon(d), f = _szF(ton), seite = [[l[0], 64], l[1] && [l[1], 296]].filter(Boolean);
  return _szene('sockel', [16, 138], _szSchein(180, 66, 110, ton) + _szSaeule(122, 118, 116, 34, ton, true) + _szMuenze(180, 66, 44, ton)
    + (l.length === 1 && l[0].rang > 1 ? _szT(296, 80, 34, _spZahl(l[0].rang) + '×', f, 'middle') : seite.map(([x, X]) => x.rang > 1 ? _szT(X, 132, 18, _spZahl(x.rang) + '×', f, 'middle') : '').join('')),
    seite.map(([x, X]) => [x.pid, X, 66, 82, 'ins']), _szMedZeichen(d, 180, 66, 42, [16, 138]));
}

// ── Runde Zahlen ─────────────────────────────────────────────────────
function _szMarkenListe(d){ return ((d && d.liste) || []).filter(x => pmap()[x.pid]).slice(0, 4); }
const _szEinheit = x => esc(SP_MEHRZAHL[x.label] || x.label);
// Das Zählwerk: Walzen aus Metall, die auf der runden Zahl stehen bleiben.
// Erreichen mehrere eine, hat jeder seine Säule.
function _szWalzen(wert, x0, x1, y, h){
  const z = _spZahl(wert).split(''), br = z.map(c => /\d/.test(c) ? 1 : .34), sum = br.reduce((s, v) => s + v, 0), b = Math.min(h * .74, (x1 - x0) / sum);
  let x = x0 + (x1 - x0 - b * sum) / 2;
  return z.map((c, i) => { const w = b * br[i], X = x; x += w;
    if(br[i] < 1) return _szT(X + w / 2, y + h * .74, b * .7, c, 'var(--gold)', 'middle');
    return `<g class="sz-walze" style="--i:${i}"><rect x="${_sz1(X + 2.5)}" y="${_sz1(y)}" width="${_sz1(w - 5)}" height="${h}" rx="${_sz1(b * .18)}" fill="url(#szW)" stroke="var(--gold)" stroke-opacity=".28" stroke-width="1.2"/><path d="M${_sz1(X + 3)} ${_sz1(y + h / 2)}h${_sz1(w - 6)}" stroke="var(--buehne)" stroke-width="1.6"/>${_szT(X + w / 2, y + h / 2 + b * .34, b * .96, c, 'var(--gold)', 'middle')}</g>`; }).join('');
}
function _szMarken(d){
  const l = _szMarkenListe(d);
  if(!l.length) return '';
  if(l.length === 1) return _szene('zaehler', [12, 119], _szSchein(58, 63, 96, 'G') + _szWalzen(l[0].wert, 116, 342, 18, 68) + _szE(229, 110, _szEinheit(l[0]), 'middle'), [[l[0].pid, 58, 63, 88, 'ins']]);
  const b = 336 / l.length, gr = [0, 0, 62, 56, 50][l.length], zg = x => Math.min(34, (b - 14) / Math.max(1, _szB(_spZahl(x.wert), 1)));
  return _szene('saeulen', [14, 141], l.map((x, i) => { const X = 12 + b * (i + .5);
    return _szSchein(X, 42, b * .5, 'G') + _szSaeule(X - b / 2 + 4, 82, b - 8, 66, 'G', true, i) + _szT(X, 114, zg(x), _spZahl(x.wert), 'var(--gold)', 'middle') + _szE(X, 130, _szEinheit(x), 'middle'); }).join(''),
    l.map((x, i) => [x.pid, 12 + b * (i + .5), 80 - gr / 2, gr, 'ins']));
}
function _szZaehler(d){
  const label = d.label || (d.wer ? (d.sieg ? 'Sieg' : 'Partie') : 'Partie der Liga');
  if(d.wer) return _szMarken({liste:[{pid:d.wer, wert:d.wert, label}]});
  return _szene('zaehler', [8, 118], _szSchein(180, 56, 150, 'G') + _szWalzen(d.wert, 40, 320, 16, 72) + _szE(180, 112, _szEinheit({label}), 'middle'));
}
// Die Skala: die runde Zahl, darunter der Weg zu ihr, der letzte Strich in
// voller Farbe. Hier lag ein Lorbeerkranz um das Gesicht, und er sah aus wie
// ein Insignium, das es nicht gibt; wer gemeint ist, trägt sein Zeichen.
function _szSkala(d){
  const l = _szMarkenListe(d);
  if(l.length !== 1) return '';
  const x = l[0], z = _spZahl(x.wert), gr = Math.min(62, 196 / _szB(z, 1));
  return _szene('skala', [16, 128], _szSchein(62, 70, 98, 'G') + _szT(232, 70, gr, z, 'var(--gold)', 'middle', 'sz-n gross') + _szE(232, 90, _szEinheit(x), 'middle')
    + Array.from({length:21}, (_, i) => { const e = i === 20, g = i % 5 === 0; return `<path class="sz-funke" style="--i:${_sz1(i * .6)}" d="M${132 + i * 10} 122V${e ? 100 : g ? 110 : 115}" stroke="var(--gold)" stroke-opacity="${e ? 1 : (.25 + i * .02).toFixed(2)}" stroke-width="${e ? 4 : 2.2}" stroke-linecap="round"/>`; }).join(''), [[x.pid, 62, 71, 94, 'ins']]);
}
// Der Stein am Weg: die Linie führt zu ihm, auf ihm steht die Zahl.
function _szStein(d){
  const l = _szMarkenListe(d);
  if(l.length !== 1) return '';
  const x = l[0], z = _spZahl(x.wert), gr = Math.min(42, 108 / _szB(z, 1));
  return _szene('stein', [17, 140], _szSchein(256, 80, 120, 'G') + `<path d="M${-SZ_RAND} 134H${360 + SZ_RAND}" stroke="var(--gold)" stroke-opacity=".3" stroke-width="1.6"/><path class="sz-linie" pathLength="1" d="M${-SZ_RAND} 134H194" stroke="var(--gold)"/>`
    + `<path class="sz-steht" d="M194 134V66Q194 22 256 22T318 66V134Z" fill="url(#szBG)" stroke="var(--gold)" stroke-width="2.2"/>` + _szT(256, 88, gr, z, 'var(--gold)', 'middle') + _szE(256, 112, _szEinheit(x), 'middle'), [[x.pid, 88, 76, 94, 'ins']]);
}

// ── Ein Zeitraum ─────────────────────────────────────────────────────
// Die Woche: drei Säulen, so hoch wie die Siegquote.
function _szWoche(d){
  if(!d || !d.liste || d.liste.length < 2) return '';
  const l = d.liste.slice(0, 3), ord = l.length > 2 ? [1, 0, 2] : [0, 1], b = l.length > 2 ? 108 : 130, x0 = 180 - ord.length * b / 2, mx = Math.max(...l.map(q => q.q), 1), y = q => 102 - 38 * Math.pow(q.q / mx, 2);
  return _szene('woche', [0, 140], ord.map((k, i) => { const q = l[k], X = x0 + b * i + 5, w = b - 10, an = q.id === d.pid;
    return (an ? _szSchein(X + w / 2, y(q) - 28, 84, 'A') : '') + _szSaeule(X, y(q), w, 164 - y(q), an ? 'A' : 'S', an, k) + _szT(X + w / 2, y(q) + 25, an ? 24 : 18, _spZahl(q.q) + ' %', an ? 'var(--acid)' : 'var(--ink2)', 'middle')
      + (q.n ? _szNeben(X + w / 2, y(q) + 40, `${_spZahl(q.s)} von ${_spZahl(q.n)}`, 'middle') : ''); }).join(''),
    ord.map((k, i) => { const an = l[k].id === d.pid, gr = an ? 62 : 54; return [l[k].id, x0 + b * (i + .5), y(l[k]) - gr / 2, gr, 'ins']; }));
}
// Der beste Partner: der beste am nächsten, die anderen weiter draußen.
function _szUmlaufbahn(d){
  if(!d || !d.liste || !d.liste.length) return '';
  const best = d.liste.find(q => q.id === d.mit) || d.liste[0], rest = d.liste.filter(q => q !== best).slice(0, 4), ort = [[250, 30], [276, 90], [314, 42], [336, 96]];
  return _szene('bahnen', [13, 132], `<g fill="none" stroke="#fff" stroke-opacity=".07" stroke-width="1.2">${[112, 188, 230, 276].map(r => `<circle cx="64" cy="62" r="${r}"/>`).join('')}</g>` + _szSchein(120, 62, 110, 'A')
    + `<path class="sz-strahlband" d="M104 62H140" stroke="var(--acid)" stroke-width="3" stroke-linecap="round"/>` + _szZE(176, 121, 28, _spZahl(best.q) + ' %', best.n ? `${_spZahl(best.s)} von ${_spZahl(best.n)}` : '', 'var(--acid)', 'middle')
    + rest.map((q, i) => _szNeben(ort[i][0], ort[i][1] + 28.5, _spZahl(q.q) + ' %', 'middle')).join(''),
    [[d.pid, 64, 62, 88, 'ins'], [best.id, 176, 62, 68, 'ins']].concat(rest.map((q, i) => [q.id, ort[i][0], ort[i][1], 28, 'aus'])));
}

// ── Zwei zusammen ────────────────────────────────────────────────────
// Der erste gemeinsame Sieg: zwei Teile, die ineinandergreifen.
function _szPuzzle(d){
  const n = d.versuch || 1;
  return _szene('puzzle', [7, n > 1 ? 136 : 109], _szSchein(180, 58, 110, 'A') + `<path class="sz-von-l" d="M58 12H180V42C190 32 208 40 208 58S190 84 180 74V104H58Q48 104 48 94V22Q48 12 58 12Z" fill="url(#szBA)" stroke="var(--acid)" stroke-width="2"/>`
    + `<path class="sz-von-r" d="M302 12H184V36C196 30 214 38 214 58S196 86 184 80V104H302Q312 104 312 94V22Q312 12 302 12Z" fill="url(#szBS)" stroke="var(--ink2)" stroke-opacity=".5" stroke-width="2"/>`
    + (n > 1 ? _szZE(180, 129, 24, `${_spZahl(n)}.`, 'Versuch', 'var(--acid)', 'middle') : ''), [[d.A, 104, 58, 78, 'ins'], [d.B, 264, 58, 78, 'ins']]);
}
const _szVon = d => d.p ? `von ${_spZahl(d.p)} gewonnen` : 'Siege';
// Die Chemie als Doppelstrang: jede gemeinsame Partie eine Sprosse.
function _szStrang(d){
  const l = (d.folge || []).slice(-18), n = l.length;
  if(!n) return '';
  const Y = (x, s) => 56 + s * 26 * Math.sin((x - 86) / 188 * Math.PI * 3), z = _spZahl(d.s);
  const strang = s => `<path class="sz-linie" pathLength="1" d="${_szPfad(Array.from({length:37}, (_, i) => { const x = 86 + 188 * i / 36; return [x, Y(x, s)]; }))}" stroke="var(--${s > 0 ? 'acid' : 'ink2'})" stroke-opacity="${s > 0 ? 1 : .55}"/>`;
  return _szene('strang', [14, 127], _szSchein(180, 56, 120, 'A') + l.map((w, i) => { const x = 86 + 188 * (i + .5) / n; return `<path class="sz-sprosse" style="--i:${i}" d="M${_sz1(x)} ${_sz1(Y(x, 1))}V${_sz1(Y(x, -1))}" stroke="${w ? 'var(--acid)' : 'var(--red)'}" stroke-opacity="${w ? .45 : .6}"/>`; }).join('')
    + strang(-1) + strang(1) + _szZE(180, 116, 30, z, _szVon(d), 'var(--acid)', 'middle'), [[d.A, 44, 60, 78, 'ins'], [d.B, 316, 60, 78, 'ins']]);
}
// Die Lichterkette: jede gemeinsame Partie ein Punkt, Siege leuchten.
function _szLichter(d){
  const l = (d.folge || []).slice(-13), n = l.length, z = _spZahl(d.s);
  if(n < 3) return '';
  const P = t => [82 + 196 * t, 34 + 4 * 32 * t * (1 - t)];
  return _szene('lichter', [10, 124], `<path d="${_szPfad(Array.from({length:17}, (_, i) => P(i / 16)))}" fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="1.6"/>`
    + l.map((w, i) => { const [x, y] = P((i + .7) / (n + .4)), j = i === n - 1; return `<g class="sz-lampe" style="--i:${i}">${w ? _szSchein(x, y, j ? 26 : 17, j ? 'A' : 'G') : ''}<circle cx="${_sz1(x)}" cy="${_sz1(y)}" r="${j ? 7 : 5}" fill="${w ? `var(--${j ? 'acid' : 'gold'})` : 'var(--surface3)'}"/></g>`; }).join('')
    + _szZE(180, 113, 30, z, _szVon(d), 'var(--gold)', 'middle'), [[d.A, 42, 56, 76, 'ins'], [d.B, 318, 56, 76, 'ins']]);
}

// ── Einer fällt auf ──────────────────────────────────────────────────
// Enge Partien: beide auf dem Seil, jeder mit einer Stange, an der links die
// Siege und rechts die Niederlagen hängen; sie neigt sich zu dem, was mehr
// ist. Vorher war die Stange leer und die Bilanz stand unter dem Seil: zwei
// schräge Striche hinter den Gesichtern, bei denen niemand wusste, was sie
// sind.
function _szSeil(d){
  const l = (d.zeilen || []).filter(r => pmap()[r.id]).slice(0, 2);
  if(!l.length) return '';
  const X = l.length > 1 ? [92, 268] : [180], arm = l.length > 1 ? 58 : 78, Y = x => 74 + 18 * (1 - Math.pow((x - 180) / 180, 2));
  const last = (x, y, z, sieg) => { const b = Math.max(30, _szB(z, 17) + 14);
    return `<rect x="${_sz1(x - b / 2)}" y="${_sz1(y - 13)}" width="${_sz1(b)}" height="26" rx="13" fill="${sieg ? 'var(--acid)' : 'var(--surface3)'}"/>${_szT(x, y + 6, 17, z, sieg ? '#12160a' : 'var(--ink)', 'middle')}`; };
  const stange = (r, i) => { const w = Number(r.w) || 0, n = Number(r.l) || 0, x = X[i], y = 56;
    const th = Math.max(-1, Math.min(1, (w - n) / Math.max(1, w + n) * 3)) * 9 * Math.PI / 180, dx = arm * Math.cos(th), dy = arm * Math.sin(th);
    return _szSchein(x, y, 62, 'O') + `<g class="sz-stange" style="transform-origin:${x}px ${y}px"><path d="M${_sz1(x - dx)} ${_sz1(y + dy)}L${_sz1(x + dx)} ${_sz1(y - dy)}" fill="none" stroke="var(--ink2)" stroke-width="3" stroke-linecap="round"/>`
      + last(x - dx, y + dy, _spZahl(w), true) + last(x + dx, y - dy, _spZahl(n), false) + `</g>`; };
  const seil = `M${-SZ_RAND} 71.100Q180 112.900 ${360 + SZ_RAND} 71.100`;
  return _szene('seil', [16, 112], `<path d="${seil}V124H${-SZ_RAND}Z" fill="url(#szFO)" opacity=".6"/><path d="${seil}" fill="none" stroke="var(--orange)" stroke-width="2.2"/>`
    + l.map(stange).join(''), l.map((r, i) => [r.id, X[i], Y(X[i]) - 34, 62, 'ins']));
}
// Wie selten ein Ergebnis ist: alle als Fenster einer Front, eins leuchtet.
// Unter jedem Fenster steht das Ergebnis, darüber, wie oft es vorkam: hell
// war nur eins beschriftet, und die anderen sagten nichts.
function _szFront(d){
  const l = _szFrontListe(d), n = l.length, mx = Math.max(1, ...l.map(x => x.n)), b = 328 / Math.max(1, n), ix = l.findIndex(x => x.an);
  if(ix < 0) return '';
  const H = x => 8 + 50 * x.n / mx, X = i => 16 + b * i, Y = 100;
  const oben = (x, i) => { const z = _spZahl(x.n), br = _szB(z, 1), gr = Math.min(x.an ? 24 : 12, (b + (x.an ? 6 : -3)) / br); return _szT(X(i) + b / 2, Y - H(x) - 5, gr, z, x.an ? 'var(--acid)' : 'var(--ink2)', 'middle'); };
  const unten = (x, i) => { const t = x.t || 'andere'; return _szT(X(i) + b / 2, Y + 15, x.an ? 13.5 : 12, esc(t), x.an ? 'var(--acid)' : 'var(--ink2)', 'middle', 'sz-e'); };
  return _szene('front', [12, 123], _szSchein(X(ix) + b / 2, Y - H(l[ix]), 74, 'A') + l.map((x, i) => `<rect class="sz-hoch" style="--i:${i}" x="${_sz1(X(i) + 3)}" y="${_sz1(Y - H(x))}" width="${_sz1(b - 6)}" height="${_sz1(H(x))}" rx="4" fill="${x.an ? 'var(--acid)' : 'url(#szBS)'}"/>${oben(x, i)}${unten(x, i)}`).join(''));
}
// Klein gegen Groß: die Wippe. Oben sitzt, wer leichter war und gewann.
function _szWippe(d, kopf){
  const re = d.aw === false, th = 11 * Math.PI / 180 * (re ? 1 : -1), O = [180, 92], pt = a => [O[0] + a * Math.cos(th), O[1] - a * Math.sin(th) - 4];
  const paar = (ids, s, k) => ids.map((id, i) => { const [x, y] = pt(s * (82 + (s > 0 ? i : 1 - i) * 50)); return [id, x, y - 25, 44, k]; });
  const [a, b] = [pt(-156), pt(156)];
  return _szene('wippe', [9, 131], _szSchein(re ? 288 : 72, 40, 92, 'A') + `<path d="M180 94L152 144H208Z" fill="url(#szBS)"/><path class="sz-balken" d="M${_sz1(a[0])} ${_sz1(a[1])}L${_sz1(b[0])} ${_sz1(b[1])}"/><circle cx="180" cy="90" r="7" fill="var(--ink2)"/>`
    + _szT(re ? 282 : 78, 123, 32, `${_spZahl(d.pct)} %`, 'var(--acid)', 'middle') + (kopf ? _szStand(180, 46, 38, d.sa, d.sb, !re) : ''), paar(d.dog || [], re ? 1 : -1, 'w').concat(paar(d.fav || [], re ? -1 : 1, 'aus')));
}
// Lange weg: die Tür geht auf, Licht fällt heraus.
function _szTuer(d){
  const z = _spZahl(d.tage);
  return _szene('tuer', [8, 138], `<path d="M206 124V20H306V124Z" fill="url(#szBG)"/><path class="sz-kegel" d="M206 124H306L360 138H70Z" fill="url(#szLT)"/><path d="M206 20L174 11V135L206 124Z" fill="url(#szBS)" stroke="var(--ink2)" stroke-opacity=".4" stroke-width="1.6" stroke-linejoin="round"/><circle cx="180" cy="76" r="2.6" fill="var(--gold)"/><path d="M206 124V20H306V124" fill="none" stroke="var(--gold)" stroke-width="2.2" stroke-linejoin="round"/>`
    + _szT(20, 76, 54, z, 'var(--gold)') + _szE(22, 99, d.tage === 1 ? 'Tag Pause' : 'Tage Pause'), [[d.id, 256, 72, 84, 'ins']]);
}

// ── Der Tag ──────────────────────────────────────────────────────────
// Jede Partie des Tages ein Stück des Rings um das Gesicht.
function _szTagring(d){
  const n = (d.folge || []).length, s = d.folge.filter(Boolean).length, U = 2 * Math.PI * 54, l = U / Math.max(1, n), z = _spZahl(s);
  return _szene('tagring', [12, 134], _szSchein(108, 73, 100, 'A') + d.folge.map((w, k) => `<circle class="sz-ring" style="--i:${k}" cx="108" cy="73" r="54" fill="none" stroke="var(--${w ? 'acid' : 'red'})" stroke-width="6" stroke-dasharray="${_sz1(Math.max(1, l - 5))} ${_sz1(U)}" transform="rotate(${_sz1(-90 + 360 * k / n)} 108 73)"/>`).join('')
    + _szZE(202, 94, 58, z, `von ${_spZahl(n)}`, 'var(--acid)'), [[d.id, 108, 73, 86, 'ins']]);
}
// Der Tag als Bogen: jede Partie ein Punkt, das Zeichen steht am jüngsten.
function _szSonnenlauf(d){
  const n = (d.folge || []).length, s = d.folge.filter(Boolean).length;
  const p = i => { const w = Math.PI * (1 - (i + .55) / (n + .45)); return [180 + 138 * Math.cos(w), 118 - 74 * Math.sin(w)]; }, [gx, gy] = p(n - 1), z = `${_spZahl(s)}`;
  return _szene('sonne', [8, 128], _szSchein(gx, gy, 96, 'G') + `<path d="M42 118A138 74 0 0 1 318 118" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width="1.6"/><path d="M${-SZ_RAND} 118H${360 + SZ_RAND}" stroke="var(--gold)" stroke-opacity=".35" stroke-width="1.6"/>`
    + d.folge.slice(0, -1).map((w, i) => { const [x, y] = p(i); return `<circle class="sz-funke" style="--i:${i}" cx="${_sz1(x)}" cy="${_sz1(y)}" r="${n > 14 ? 4 : 5.5}" fill="var(--${w ? 'acid' : 'red'})"/>`; }).join('')
    + _szZE(180, 107, 38, z, `von ${_spZahl(n)}`, 'var(--acid)', 'middle'), [[d.id, gx, Math.max(44, Math.min(gy, 92)), 66, 'ins']]);
}

// ── Was nur hier so aussieht: Tisch, Stangen, Tore ───────────────────
function _szFrontListe(d){ return Array.from({length:10}, (_, i) => ({t:`10:${i}`, n:d.n[10 - i] || 0, an:10 - i === d.diff})); }
// Die Uhr: der Bogen reicht von der ersten Partie des Tages bis zu dieser.
function _szUhr(d){
  const w = mi => (mi % 720) / 720 * 2 * Math.PI - Math.PI / 2, P = (r, a) => `${_sz1(92 + r * Math.cos(a))} ${_sz1(68 + r * Math.sin(a))}`, t = d.zeiten || [], a = w(t[0] || 0), b = w(t[t.length - 1] || 0), z = _spZahl(d.n) + '.';
  const lang = ((b - a + 2 * Math.PI) % (2 * Math.PI)) > Math.PI ? 1 : 0;
  return _szene('uhr', [9, 127], _szSchein(92, 68, 100, 'V') + `<circle cx="92" cy="68" r="52" fill="url(#szBV)" stroke="var(--purple)" stroke-width="2.4"/><g stroke="var(--ink2)" stroke-width="2" stroke-linecap="round" opacity=".5">${Array.from({length:12}, (_, k) => `<path d="M${P(k % 3 ? 45 : 41, k * Math.PI / 6)}L${P(47, k * Math.PI / 6)}"/>`).join('')}</g>`
    + (t.length > 1 ? `<path class="sz-bogen" pathLength="1" d="M${P(35, a)}A35 35 0 ${lang} 1 ${P(35, b)}" fill="none" stroke="var(--acid)" stroke-width="5" stroke-linecap="round"/>` : '')
    + `<path d="M92 68L${P(20, b)}M92 68L${P(31, (t[t.length - 1] || 0) % 60 / 60 * 2 * Math.PI - Math.PI / 2)}" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><circle cx="92" cy="68" r="4" fill="var(--ink)"/>`
    + _szT(174, 62, 50, z, 'var(--acid)') + _szE(177, 83, SZ_UHR_WORT), (d.W || []).slice(0, 2).map((id, i) => [id, 290 + i * 40, 100, 36, '']));
}
const SZ_UHR_WORT = 'Partie des Tages';
// Unter jedem Platz steht, wie oft jemand sonst dort steht.
function _szRolleTeil(d, x, wort, heute){
  const q = d.alle ? Math.round(100 * d.dort / d.alle) : null, t = q == null ? wort : `${wort} ${_spZahl(heute ? q : 100 - q)} %`;
  return heute ? _szE(x, 119, t, 'middle') : _szT(x, 119, 13.6, t, 'var(--muted)', 'middle', 'sz-e');
}
// Heute an der anderen Stange: der gewohnte Platz ist leer.
function _szRolle(d){
  const st = d.r === 'atk', von = st ? 92 : 268, nach = st ? 268 : 92, s = st ? 1 : -1;
  return _szene('rolle', [2, 124], `<path d="M16 10H344V102H16Z" fill="url(#szTi)" stroke="var(--line2)" stroke-width="1.8"/><path d="M180 10V102" stroke="#fff" stroke-opacity=".14" stroke-width="1.6"/><circle cx="180" cy="56" r="20" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.6"/>`
    + [44, 134, 226, 316].map(x => `<path d="M${x} 6V106" stroke="var(--ink2)" stroke-opacity=".35" stroke-width="2.2" stroke-linecap="round"/>`).join('') + _szSchein(nach, 56, 72, 'A')
    + `<circle cx="${von}" cy="56" r="23" fill="var(--buehne)" fill-opacity=".6" stroke="var(--ink2)" stroke-opacity=".5" stroke-width="1.8" stroke-dasharray="4 5"/><path class="sz-zug" pathLength="1" d="M${von + s * 18} 38C${von + s * 48} 14 ${nach - s * 66} 12 ${nach - s * 38} 34" stroke="url(#${st ? 'szAz' : 'szAzr'})"/>`
    + _szRolleTeil(d, nach, st ? 'Sturm' : 'Abwehr', true) + _szRolleTeil(d, von, st ? 'Abwehr' : 'Sturm'), [[d.pid, nach, 56, 76, 'ins']]);
}

// ── Welche Szene zu welchem Anlass gehört ────────────────────────────
// Die zweite und dritte Zeichnung eines Fußes [§C33]: dieselben Daten, ein
// anderes Bild. Die häufigsten Anlässe tragen gemessen die Hälfte aller
// Füße, und jeder sah jedes Mal gleich aus. Die Art steht mit im
// Schnappschuss (`art`), damit eine Karte ihr Bild behält; eine Art, die die
// Seite nicht kennt oder die nicht passt, zeichnet das erste Bild.
const SP_FUSS_BILD = {
  spitze:_szThron, rang:_szSprung, serie:_szKomet, riss:_szRiss, teamserie:_szUmlauf, duoserie:_szSchub,
  wende:_szMorgen, duell:_szWelle, kippt:_szFluss, gegner:_szGegner, revanche:_szRevanche, gipfel:_szGipfel, ueberholt:_szUeberholt,
  plus:_szWasser, hoehe:_szHang, monatsbest:_szStadt, halb:_szHalb, hoch:_szSternenweg,
  medaille:_szMedaille, marken:_szMarken, zaehlwerk:_szZaehler, woche:_szWoche, partner:_szUmlaufbahn,
  premiere:_szPuzzle, chemie:_szStrang, nerven:_szSeil, verteilung:_szFront, aussenseiter:_szWippe, rolle:_szRolle,
  rueckkehr:_szTuer, tagesring:_szTagring, uhr:_szUhr
};
const SP_FUSS_ART = {
  podest:{key:'spitze', bild:_szPodest}, treppe:{key:'serie', bild:_szTreppe}, kette:{key:'chemie', bild:_szLichter},
  domino:{key:'wende', bild:_szDomino}, lorbeer:{key:'marken', bild:_szSkala}, meilenstein:{key:'marken', bild:_szStein},
  anteil:{key:'gegner', bild:d => d && d.fluch ? _szDuelle(d) : ''},
  sonnenlauf:{key:'tagesring', bild:_szSonnenlauf}, gross:{key:'medaille', bild:_szMedGross}, sockel:{key:'medaille', bild:_szMedSockel}
};

// ── Was über jedem Fuß steht ─────────────────────────────────────────
// [was es zeigt, was dem Bild fehlt], je Zeichnung eine Zeile. Die Schlagzeile
// und die Zeile darüber sagen, was los war; hier steht nur, was gezeichnet
// ist. Das Zweite, rechts und leise, gibt es nur, wenn es etwas sagt, das man
// nicht sieht: eine Zahl, einen Vergleich, eine Einheit. „Letztes Duell und
// dieses“ stand über einem Bild mit „vor 4 Monaten“ und „jetzt“. Kein Fuß ohne Eintrag: `tests/rueckblick` geht die Tafel durch.
// WEN ER MEINT [§C33]: ein Ereignis steht oft nur im Fuß, ohne Zeile darüber.
// Unter „Henry holt den 8. Sieg" stand „Elo an diesem Tag, +85", und die 85
// gehörten Leon; „Auszeichnung" sagte nicht, welche. Ein Fuß über eine
// Person, ein Duo oder ein Paar von Gegnern nennt sie, eine Medaille ihren
// Namen. Fehlt jemand im Bestand, bleibt die Aufschrift ohne Namen.
const _szDa = (...ids) => ids.every(id => id && pmap()[id]);
const _szVonWem = (id, t) => _szDa(id) ? `${t} von ${_spName(id)}` : t;
const _szZwei = (a, b, wort, sonst) => _szDa(a, b) ? `${_spName(a)} ${wort} ${_spName(b)}` : sonst;
const _szMonat = sid => sid ? String(seasonLabel(sid)).split(' ')[0] : '';
const _szSerieMass = d => !d.liga ? '' : d.laenge >= d.liga ? 'Rekord der Liga' : `Rekord der Liga: ${_spZahl(d.liga)}`;
const _szZeit = z => `${String(Math.floor(z / 60) % 24).padStart(2, '0')}:${String(z % 60).padStart(2, '0')}`;
// Wie viele Partien die Linie eines Tages zeigt; ihr erster Punkt ist die Null.
const _szTagN = d => { const n = (d.verlauf || []).length - 1; return n > 0 ? `${_spZahl(n)} ${n === 1 ? 'Partie' : 'Partien'}` : ''; };
const SP_FUSS_TITEL = {
  spitze:d => { const neu = (d.zeilen || []).find(z => z.q === 1); return neu && _szDa(neu.id) ? [`${_spName(neu.id)} ${neu.p > 1 ? 'neu ' : ''}auf Platz 1`, 'Saison-Rangliste'] : ['Saison-Rangliste']; },
  rang:() => ['Saison-Rangliste'],
  ueberholt:() => ['Saison-Rangliste'],
  gipfel:() => ['Saison-Rangliste', 'vor dieser Partie'],
  serie:d => [_szVonWem(d.pid, 'Serie'), _szSerieMass(d)],
  riss:d => [_szDa(d.opfer) ? `Serie von ${_spName(d.opfer)} gerissen` : 'Gerissene Serie'],
  teamserie:d => [_szDa(d.A, d.B) ? `Serie von ${_spNl([d.A, d.B])}` : 'Laufende Serie als Duo', d.w ? `${_spZahl(d.w)} von ${_spZahl(d.w + (d.l || 0))} gewonnen` : ''],
  duoserie:() => ['Duo gegen Duo'],
  wende:d => d.art === 'domino' ? [_szDa(d.pid) ? `${_spName(d.pid)} vor diesem Sieg` : 'Vor diesem Sieg', `${_spZahl(d.n)} Niederlagen in Folge`] : [_szVonWem(d.pid, 'Elo'), d.n ? `nach ${_spZahl(d.n)} Niederlagen in Folge` : ''],
  duell:d => [_szZwei(d.A, d.B, 'gegen', 'Direkter Vergleich'), 'Höhe: Abstand in Toren'],
  kippt:d => [_szZwei(d.w, d.l, 'gegen', 'Direkter Vergleich'), 'Siege'],
  gegner:d => d.fluch && d.art !== 'anteil' ? [_szZwei(d.w, d.l, 'schlägt', 'Der erste Sieg'), `nach ${_spZahl(d.fluch)} Niederlagen in Folge`]
    : [_szZwei(d.w, d.l, 'gegen', 'Letzte Duelle'), d.ab ? '' : 'jüngstes Duell links'],
  revanche:() => ['Tore Vorsprung'],
  plus:d => [_szVonWem(d.pid, 'Elo') + ' an diesem Tag', _szTagN(d)],
  hoehe:d => [_szVonWem(d.pid, 'Elo') + ' an diesem Tag', _szTagN(d)],
  monatsbest:d => [`${_szVonWem(d.pid, 'Elo')}${d.sid ? ' im ' + _szMonat(d.sid) : ''}`, (d.verlauf || []).length > 1 ? `davor ${_szElo(d.verlauf[d.verlauf.length - 2])}` : ''],
  halb:d => { const n = (d.verlauf || []).length; return [`${_szVonWem(d.pid, 'Siegquote')}${d.sid ? ' im ' + _szMonat(d.sid) : ''}`, n > 1 ? `${_spZahl(Math.round(n / 2))} von ${_spZahl(n)} Partien` : '']; },
  hoch:d => [_szVonWem(d.pid, 'Höchster Elo-Stand'), d.alt != null ? `zuvor ${_szElo(d.alt)}${d.monat ? ' im ' + d.monat : ''}` : ''],
  medaille:d => { const k = (d.traeger || []).length, n = (d.ids || []).length;
    const wer = _szMedLeute(d).map(x => x.pid);
    return [(d.name || 'Auszeichnung') + (wer.length && wer.length < 3 ? ` für ${_spNl(wer)}` : ''), [d.klasse === 'legendary' ? 'Legendär' : d.klasse === 'rare' ? 'Selten' : '', k && n >= k ? `${_spZahl(k)} von ${_spZahl(n)} ${k === 1 ? 'trägt' : 'tragen'} sie` : ''].filter(Boolean).join(', ')]; },
  marken:d => { const l = _szMarkenListe(d); return [l.length === 1 ? `Runde Zahl für ${_spName(l[0].pid)}` : 'Runde Zahl']; },
  zaehlwerk:d => [_szDa(d.wer) ? `Runde Zahl für ${_spName(d.wer)}` : d.wer ? 'Runde Zahl' : 'Runde Zahl der Liga'],
  woche:d => _szDa(d.pid) ? [`${_spName(d.pid)} vorn in dieser Woche`] : ['Siegquote der Woche'],
  partner:d => [_szVonWem(d.pid, 'Bester Partner')],
  premiere:d => _szDa(d.A, d.B) ? [_spNl([d.A, d.B]), 'erster gemeinsamer Sieg'] : ['Erster gemeinsamer Sieg'],
  chemie:d => [_szZwei(d.A, d.B, 'mit', 'Gemeinsame Partien')],
  nerven:() => ['Ein Tor Unterschied', 'Siege und Niederlagen'],
  verteilung:() => ['Ergebnisse der Liga'],
  aussenseiter:() => ['Siegchance vor dieser Partie'],
  rolle:d => [_szDa(d.pid) ? `${_spName(d.pid)} auf ungewohnter Position` : 'Ungewohnte Position'],
  rueckkehr:d => [`${_szVonWem(d.id, 'Erste Partie')} nach der Pause`],
  tagesring:d => [`${_szVonWem(d.id, 'Siege')} an diesem Tag`],
  uhr:d => ['Partien an diesem Tag', (d.zeiten || []).length > 1 ? `${_szZeit(d.zeiten[0])} bis ${_szZeit(d.zeiten[d.zeiten.length - 1])}` : '']
};
