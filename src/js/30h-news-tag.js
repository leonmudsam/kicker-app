// ─── §11.6i — Die Bilder des Tages: Spieler des Tages, Ehrung, Tafel ───
// Drei Karten kommen an jedem Spieltag wieder, und jede war ein Kasten in
// der Karte: oben eine Kurve mit drei beschrifteten Zahlen, eine Reihe
// kleiner Gesichter oder eine Platte, bei der Ewigen Tafel darunter noch ein
// Kasten voller Chips. Sie sind jetzt Szenen aus demselben Baukasten wie
// Kopf und Fuß einer Partie (`_szene`, 30g) [§C27]: bis an die Kante der
// Karte, ein Motiv, eine Zahl. Jede hat drei oder zwei Fassungen, die sich
// von Spieltag zu Spieltag ablösen (`_spTagNr`): dieselbe Karte sieht morgen
// anders aus, aber für denselben Tag immer gleich. Bilanz, Ergebnisse und
// Klassen stehen im Text und im Blatt.

// Ein Gesicht mit seinem Zeichen in einer Szene. Das Maß wächst mit ihr;
// `px` sagt `avHtml`, wie fein es zeichnen muss.
function _szWappen(id, x, y, h, px){
  const p = pmap()[id];
  return p ? `<span class="sz-w" style="left:${_sz1(x / 3.6)}%;top:${_sz1(y / h * 100)}%;--g:${(px / 3.6).toFixed(2)}cqi">${avHtml(p, '', {ins:true, px, feuer:0})}</span>` : '';
}
const _szVz = (v, x, y, gr, an, gold) => _szT(x, y, gr, _spVz(v), v < 0 ? 'var(--red)' : _szF(gold ? 'G' : 'A'), an);
// Der wievielte Spieltag der Liga es ist. Daran hängt, welche Fassung dran
// ist: morgen eine andere, aber für denselben Tag immer dieselbe.
function _spTagNr(tag){ return [..._spFormBasis().tage.keys()].filter(k => k <= tag).length; }
function _spMitspieler(m, pid){ return (_spSeite(m, pid) === 'A' ? [m.a1, m.a2] : [m.b1, m.b2]).find(x => x !== pid); }

// ── Der Spieler des Tages ────────────────────────────────────────────
// Der Weg: die Elo des Tages Partie für Partie, am Ende steht er selbst.
// Die Fläche läuft bis an den Rand: am letzten Punkt endete sie mit einer
// senkrechten Kante neben dem Zeichen.
function _tagWeg(d){
  const pkt = [{e:0}].concat(d.partien), n = pkt.length, h = 184, lo = Math.min(...pkt.map(p => p.e)), hi = Math.max(...pkt.map(p => p.e));
  const X = i => 20 + i * 226 / Math.max(1, n - 1), Y = v => 84 + (hi - v) / Math.max(1, hi - lo) * 72, P = pkt.map((p, i) => [X(i), Y(p.e)]), linie = _szPfad(P);
  const ye = Y(pkt[n - 1].e), yw = Math.max(64, Math.min(124, ye)), auf = d.elo >= 0;
  return _szene('tagweg sp-kopf', h, _szSchein(296, yw, 104, 'G') + `<path d="${linie}L290 ${_sz1(yw)}H360V184H20Z" fill="url(#szFG)"/><path class="sz-linie" pathLength="1" d="${linie}L290 ${_sz1(yw)}" stroke="var(--gold)"/>`
    + d.partien.map((p, i) => `<circle class="sz-funke" style="--i:${i}" cx="${_sz1(P[i + 1][0])}" cy="${_sz1(P[i + 1][1])}" r="${n > 14 ? 3 : 4.5}" fill="${p.w ? 'var(--acid)' : 'var(--red)'}" stroke="var(--buehne)" stroke-width="2"/>`).join('')
    + (auf || P[Math.min(n - 1, 2)][1] > 118 ? _szVz(d.elo, 20, 56, 48) : _szVz(d.elo, 20, 172, 44)), [[d.pid, 300, yw, 102, 'ins']]);
}
// Die Partien als Säulen: nach oben gewonnen, nach unten verloren.
function _tagSaeulen(d){
  const p = d.partien, n = p.length, h = 184, mx = Math.max(1, ...p.map(x => Math.abs(x.d))), ab = p.some(x => x.d < 0), auf = p.some(x => x.d > 0);
  const y0 = !ab ? 160 : !auf ? 40 : 114, H = v => Math.max(5, (v >= 0 ? (ab ? 82 : 120) : (auf ? 50 : 110)) * Math.abs(v) / mx), b = Math.min(34, 198 / n), x0 = 244 - b * n / 2;
  return _szene('tagsaeulen sp-kopf', h, _szSchein(70, 72, 108, 'G') + `<path d="M142 ${y0}H346" stroke="#fff" stroke-opacity=".16" stroke-width="1.4"/>`
    + p.map((x, i) => { const g = H(x.d), w = x.d >= 0; return `<rect class="sz-hoch${w ? '' : ' um'}" style="--i:${i}" x="${_sz1(x0 + i * b + b * .14)}" y="${_sz1(w ? y0 - g : y0)}" width="${_sz1(b * .72)}" height="${_sz1(g)}" rx="${_sz1(Math.min(4, b * .16))}" fill="var(--${w ? 'acid' : 'red'})"/>`; }).join('')
    + _szVz(d.elo, 70, 164, 38, 'middle'), [[d.pid, 70, 72, 116, 'ins']]);
}
// Der Ring: jede Partie ein Stück um ihn herum.
function _tagRing(d){
  const p = d.partien, n = p.length, h = 184, r = 78, um = 2 * Math.PI * r, l = n > 1 ? Math.min(7, um / n * .3) : 0;
  return _szene('tagring sp-kopf', h, _szSchein(98, 92, 116, 'G')
    + p.map((x, i) => `<circle class="sz-segment" style="--i:${i}" cx="98" cy="92" r="${r}" fill="none" stroke="var(--${x.w ? 'acid' : 'red'})" stroke-width="6" stroke-dasharray="${_sz1(um / n - l)} ${_sz1(um)}" transform="rotate(${_sz1(i * 360 / n - 90)} 98 92)"/>`).join('')
    + _szVz(d.elo, 272, 112, Math.min(56, 146 / _szB(_spVz(d.elo), 1)), 'middle'), [[d.pid, 98, 92, 122, 'ins']]);
}
const SP_TAG_ART = [_tagWeg, _tagSaeulen, _tagRing];
function _spTagBild(d){
  return d && d.partien.length ? _szMitTitel(SP_TAG_ART[(d.nr || 0) % SP_TAG_ART.length](d), ['Elo an diesem Tag', 'Partie für Partie']) : '';
}

// ── Die Ehrung ───────────────────────────────────────────────────────
// Welche Fassung dran ist: Tag, Woche und Monat zählen jeweils für sich.
function _ehrungNr(d, when){
  const z = new Date(when);
  return d.periode === 'tag' ? _spTagNr(tagKey(when)) : d.periode === 'woche' ? Math.floor(+z / 6048e5) : z.getFullYear() * 12 + z.getMonth();
}
const _ehTon = k => k === 'legendary' ? 'G' : k === 'rare' ? 'V' : 'A';
const _ehN = (x, k) => (x.posten || []).filter(q => q.klasse === k).reduce((n, q) => n + (q.mal || 1), 0);
// Der Stapel: jede Auszeichnung ein Stück in der Farbe ihrer Klasse, die
// seltensten oben. Über sechzehn stehen sie im Verhältnis.
function _ehStapel(vorn, rest){
  const je = vorn.map(x => ['common', 'rare', 'legendary'].map(k => [k, _ehN(x, k)])), viel = Math.max(1, ...je.map(l => l.reduce((n, q) => n + q[1], 0))), f = Math.min(1, 14 / viel);
  const dick = viel < 5 ? 12 : 8, b = 360 / (vorn.length + (rest ? .55 : 0)), X = i => b * (i + .5), r = Math.min(26, b * .32), g = [], gr = Math.min(84, b * .96);
  const hoch = Math.max(...je.map(l => l.reduce((n, q) => n + (q[1] ? Math.max(1, Math.round(q[1] * f)) : 0), 0))), y0 = gr + 8 + hoch * dick, h = Math.round(y0 + 48);
  const svg = vorn.map((x, i) => {
    const l = je[i].flatMap(([k, n]) => Array(n ? Math.max(1, Math.round(n * f)) : 0).fill(_ehTon(k))), px = X(i);
    g.push([x.pid, px, y0 - l.length * dick - gr / 2 - 3, gr, 'ins']);
    return l.map((t, k) => `<rect class="sz-muenz" style="--i:${k}" x="${_sz1(px - r)}" y="${_sz1(y0 - (k + 1) * dick)}" width="${_sz1(2 * r)}" height="${dick - 3}" rx="${(dick - 3) / 2}" fill="${_szF(t)}"/>`).join('')
      + _szT(px, y0 + 21, i ? 17 : 20, '+' + _ehZahl(x.summe), i ? 'var(--ink)' : 'var(--gold)', 'middle') + `<text class="sz-m" x="${_sz1(px)}" y="${_sz1(y0 + 37)}" text-anchor="middle">${esc(_spName(x.pid))}</text>`;
  }).join('');
  return _szene('stapel sp-kopf', h, _szSchein(X(0), y0 - 50, 104, 'G') + svg + (rest ? _szT(360 - b * .275, y0 + 21, 17, '+' + rest, 'var(--muted)', 'middle') : ''), g);
}
// Einer vorn: groß, wer am meisten Prestige holte, daneben die anderen,
// jeder mit seinem Zeichen. Um den Ersten lag ein gezeichneter Kranz, und
// der las sich als Insignium, das es auf der Leiter nicht gibt.
function _ehVorn(vorn, rest){
  // Neben dem Ersten sind vier Plätze. Bleibt jemand übrig, gehört der vierte
  // der Zahl der übrigen: über dem vierten Gesicht lag sie darunter.
  const e = vorn[0], l = vorn.slice(1, rest || vorn.length > 5 ? 4 : 5);
  rest += vorn.length - 1 - l.length;
  const zwei = l.length > 2 || (rest && l.length > 1), h = zwei ? 222 : 200, y = zwei ? 84 : 72, ort = zwei ? [[218, 36], [306, 36], [218, 145], [306, 145]] : l.length < 2 && !rest ? [[262, 78]] : [[218, 78], [306, 78]], z = '+' + _ehZahl(e.summe), gr = zwei ? 64 : 84;
  return _szene('ehvorn sp-kopf', h, _szSchein(86, y, 116, 'G') + _szT(86, y + 101, Math.min(34, 150 / _szB(z, 1)), z, 'var(--gold)', 'middle') + `<text class="sz-m" x="86" y="${y + 118}" text-anchor="middle">${esc(_spName(e.pid))}</text>`
    + l.map((x, i) => _szT(ort[i][0], ort[i][1] + gr / 2 + 22, 15, '+' + _ehZahl(x.summe), 'var(--ink)', 'middle') + `<text class="sz-m" x="${ort[i][0]}" y="${ort[i][1] + gr / 2 + 36}" text-anchor="middle">${esc(_spName(x.pid))}</text>`).join('')
    + (rest ? _szT(ort[l.length] ? ort[l.length][0] : 306, (ort[l.length] || ort[3] || ort[1])[1] + 8, 20, '+' + rest, 'var(--muted)', 'middle') : ''),
    [[e.pid, 86, y, 128, 'ins']].concat(l.map((x, i) => [x.pid, ort[i][0], ort[i][1], gr, 'ins'])));
}
function _ehrungKompaktBild(vorn, rest, nr){ return _szMitTitel(nr % 2 === 1 && vorn.length > 1 ? _ehVorn(vorn, rest) : _ehStapel(vorn, rest), ['Prestige', 'durch Auszeichnungen']); }

// ── Die Ewige Tafel ──────────────────────────────────────────────────
// Oben, was sich änderte, unten, was es an Prestige bewegte.
// Aus einer Sammelkarte oder einem einzelnen Eintrag dieselben Zeilen; ein
// Ausbau ist kein Wechsel und steht nur da, wenn es keinen gibt.
const TAFEL_TON = {rekord:'G', marke:'O', chronik:'V', fuegung:'A', schatten:'R', insignium:'V'};
function _tafelTon(t){
  const typ = String((t && (t.typ || t.type)) || '');
  if(typ === 'insignium_stufe') return 'insignium';
  if(typ.indexOf('chronik_') === 0) return 'chronik';
  if(typ.indexOf('rekord_') !== 0) return '';
  return {mark:'marke', fuegung:'fuegung', shame:'schatten'}[t.kammer] || 'rekord';
}
// Was vorn steht: der erste Wechsel, ohne einen der erste Ausbau. Schlagzeile
// und Kopf fragen dieselbe Funktion, sonst erzählen sie zwei Einträge.
function _tafelVorn(l, typ){ return l.find(t => typ(t) !== 'rekord_gesteigert') || l[0]; }
function _tafelZuege(s){
  const d = (s && s.dataRef) || {}, pm = pmap(), da = l => (Array.isArray(l) ? l : []).filter(id => pm[id]);
  const roh = d.type === 'sammel' ? d.teile || [] : [Object.assign({}, d, {ic:s.ic, typ:d.type, titel:s.title, pids:d.playerIds})];
  const alle = roh.map(t => { const h = da(t.pids).length ? da(t.pids) : da(t.halter); return {ic:t.ic, ton:TAFEL_TON[_tafelTon(t)] || 'G', typ:t.typ || t.type, wer:h, vorher:da(t.vorher).filter(id => !h.includes(id))}; }).filter(t => t.wer.length);
  const w = alle.filter(t => t.typ !== 'rekord_gesteigert');
  return w.length ? w : alle;
}
// Ein Zeichen in seiner Medaille (`_szMuenze`), in der Farbe seiner Kammer.
function _tafelScheibe(x, y, r, ic, ton){
  const k = r * .62 / 12;
  return `<g class="sz-scheibe" style="transform-origin:${_sz1(x)}px ${_sz1(y)}px">${_szMuenze(x, y, r, ton)}<g transform="translate(${_sz1(x - 12 * k)} ${_sz1(y - 12 * k)}) scale(${k.toFixed(3)})" fill="none" stroke="${_szF(ton)}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icPfad(ic, 'trophy')}</g></g>`;
}
// Die Übergabe: der Eintrag wandert vom bisherigen Halter zum neuen.
function _tafelGabe(z, n){
  const t = z[0], h = 164, neu = t.wer.slice(0, 2), alt = t.vorher.slice(0, 2), f = _szF(t.ton), y = 78, sx = alt.length ? 168 : 116, nx = alt.length ? 300 : 252;
  const g = neu.map((id, i) => [id, neu.length > 1 ? nx - 16 + i * 36 : nx, neu.length > 1 ? 50 + i * 60 : y, neu.length > 1 ? 74 : 108, 'ins']).concat(alt.map((id, i) => [id, alt.length > 1 ? 38 + i * 26 : 46, alt.length > 1 ? 54 + i * 48 : y, 44, 'aus']));
  return _szene('gabe sp-kopf', h, _szSchein(nx, y, 100, t.ton) + (alt.length ? `<path class="sz-fall" d="M${alt.length > 1 ? 92 : 76} ${y}H116" stroke="var(--muted)"/>` : '') + `<path class="sz-pfeil" d="M${sx + 50} ${y}h20m-8 -8l8 8l-8 8" fill="none" stroke="${f}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`
    + _tafelScheibe(sx, y, 42, t.ic, t.ton) + (n > 1 ? _szT(sx, 152, 19, '+' + (n - 1), 'var(--ink2)', 'middle') : ''), g);
}
// Die Reihe: jeder Wechsel sein Zeichen, darunter, wer ihn holte.
function _tafelWand(z){
  const l = z.slice(0, 8), k = l.length > 4 ? Math.ceil(l.length / 2) : l.length, reihen = Math.ceil(l.length / k), h = reihen > 1 ? 226 : 122, b = 360 / k, g = [], y0 = i => 36 + Math.floor(i / k) * 106;
  const X = i => { const r = Math.floor(i / k), m = r ? l.length - k : k; return 180 + (i % k - (m - 1) / 2) * b; };
  return _szene('wand sp-kopf', h, l.map((t, i) => { const x = X(i), y = y0(i); g.push([t.wer[0], x, y + 54, 36, 'ring']); return _szSchein(x, y, 50, t.ton) + `<path d="M${_sz1(x)} ${y + 27}v12" stroke="${_szF(t.ton)}" stroke-opacity=".6" stroke-width="2"/>` + _tafelScheibe(x, y, 27, t.ic, t.ton); }).join(''), g);
}
// Die Zahl: wie viele Einträge wechselten, daneben, wer wie viele holte.
function _tafelZahl(z){
  const je = new Map(); z.forEach(t => t.wer.forEach(id => je.set(id, (je.get(id) || 0) + 1)));
  const l = [...je].sort((a, b) => b[1] - a[1]).slice(0, 6), n = _spZahl(z.length), k = l.length > 3 ? Math.ceil(l.length / 2) : l.length, zwei = l.length > 3, h = zwei ? 206 : 146, b = 212 / k, gr = zwei ? 66 : Math.min(86, b);
  const X = i => { const r = Math.floor(i / k), m = r ? l.length - k : k; return 246 + (i % k - (m - 1) / 2) * b; }, Y = i => zwei ? 38 + Math.floor(i / k) * 100 : 58;
  return _szene('tafelzahl sp-kopf', h, _szSchein(72, h / 2, 110, 'G') + _szT(72, h / 2 + 20, n.length > 1 ? 76 : 96, n, 'var(--gold)', 'middle', 'sz-n gross') + _szE(72, h / 2 + 46, z[0].typ === 'rekord_gesteigert' ? 'Ausbau' : 'Wechsel', 'middle')
    + l.map((x, i) => _szT(X(i), Y(i) + gr / 2 + 24, 17, _spZahl(x[1]) + '×', 'var(--ink)', 'middle')).join(''), l.map((x, i) => [x[0], X(i), Y(i), gr, 'ins']));
}
// Alles an einen: groß, wer es holte, daneben die Zeichen der Einträge.
function _tafelEiner(z){
  const l = z.slice(0, z.length > 6 ? 5 : 6), mehr = z.length - l.length, n = l.length + (mehr ? 1 : 0), k = n > 3 ? Math.ceil(n / 2) : n, zwei = n > 3, h = 156, r = zwei ? 27 : 32;
  const X = i => { const q = Math.floor(i / k), m = q ? n - k : k; return 250 + (i % k - (m - 1) / 2) * (zwei ? 68 : 74); }, Y = i => zwei ? 44 + Math.floor(i / k) * 68 : 76;
  return _szene('tafeleiner sp-kopf', h, _szSchein(82, 74, 116, 'G') + l.map((t, i) => _tafelScheibe(X(i), Y(i), r, t.ic, t.ton)).join('') + (mehr ? _szT(X(n - 1), Y(n - 1) + 8, 22, '+' + mehr, 'var(--ink2)', 'middle') : ''), [[z[0].wer[0], 82, 74, 124, 'ins']]);
}
function _tafelKopf(s){
  const z = _tafelZuege(s), nr = _spTagNr(tagKey(s.when));
  if(!z.length) return '';
  if(z.length === 1) return _tafelGabe(z, 1);
  if(new Set(z.flatMap(t => t.wer)).size === 1) return _tafelEiner(z);
  return [_tafelWand, z[0].vorher.length ? _tafelGabe : _tafelZahl, _tafelZahl][nr % 3](z, z.length);
}
// Wem die Tafel wie viel Prestige gab oder nahm: Säulen über und unter einer
// Linie, die Gewinner links.
function _tafelBilanz(s){
  const l = _tafelWirkung(s), n = l.length;
  if(!n) return '';
  // Ab zwölf Beteiligten die elf mit dem größten Betrag: die ersten elf der
  // Reihe waren alle Gewinner, und wer am meisten verlor, fehlte.
  const zeig = n > 11 ? l.slice().sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 11).sort((x, y) => y.d - x.d) : l, b = Math.min(74, 348 / zeig.length), mx = Math.max(...zeig.map(x => Math.abs(x.d))), auf = zeig.some(x => x.d > 0), ab = zeig.some(x => x.d < 0), gr = Math.min(36, b * .8), eng = b < 50;
  const H = d => 6 + 42 * Math.sqrt(Math.abs(d) / mx), raum = l => Math.max(...l.map(x => H(x.d))) + gr + 14;
  const y0 = auf ? raum(zeig.filter(x => x.d > 0)) : 46, h = Math.max(auf ? y0 + 44 : 0, ab ? y0 + raum(zeig.filter(x => x.d < 0)) : 0), X = i => 180 + (i - (zeig.length - 1) / 2) * b, g = [];
  const svg = zeig.map((x, i) => { const p = x.d > 0, k = H(x.d), px = X(i), w = Math.min(26, b * .44);
    g.push([x.pid, px, p ? y0 - k - gr / 2 - 5 : y0 + k + gr / 2 + 5, gr, p ? 'ring' : 'aus']);
    return `<rect class="sz-hoch${p ? '' : ' um'}" style="--i:${i}" x="${_sz1(px - w / 2)}" y="${_sz1(p ? y0 - k : y0)}" width="${_sz1(w)}" height="${_sz1(k)}" rx="3" fill="var(--${p ? 'gold' : 'red'})"${p ? '' : ' opacity=".8"'}/>`
      + _szT(px, p ? y0 + (eng ? 17 : 20) : y0 - (eng ? 8 : 22), eng ? 12 : 16, _spVz(x.d), p ? 'var(--gold)' : 'var(--red)', 'middle') + (eng ? '' : `<text class="sz-m" x="${_sz1(px)}" y="${_sz1(p ? y0 + 35 : y0 - 8)}" text-anchor="middle">${esc(_spName(x.pid))}</text>`); }).join('');
  return _szMitTitel(_szene('bilanz', Math.round(h), `<path d="M0 ${_sz1(y0)}H360" stroke="#fff" stroke-opacity=".14" stroke-width="1.4"/>` + svg, g), ['Prestige', 'durch die Ewige Tafel']);
}
