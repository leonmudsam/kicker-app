// ─── §11.6g — Köpfe mit eigenem Aufbau und die zweite Zeichnung der Füße [§C33] ───
// Der Katalog der Köpfe war richtig gemischt und sah trotzdem gleich aus:
// vier gleich große Gesichter, in der Mitte der Stand, immer auf demselben
// dunklen Kasten. Sechs Köpfe hier bauen das Bild anders auf (Plakat,
// Ticket, Tafel mit Kreide, Berge, Rennen, Riese), und jeder Kopf hat
// seinen eigenen Grund (`16b-kulissen.css`). Ein klarer Sieg, ein knapper
// und eine Überraschung haben je zwei Zeichnungen, die sich abwechseln
// (`SP_KOPF_PAAR`); dasselbe gilt für die häufigsten Füße (`SP_FUSS_ART`).

// Beide Seiten, Team A zuerst: wer, wie viele Tore, gewonnen oder nicht.
function _spSeitenAB(d){
  const aw = d.aw !== false;
  return [{ids:aw ? d.W : d.L, n:aw ? d.hoch : d.tief, w:aw}, {ids:aw ? d.L : d.W, n:aw ? d.tief : d.hoch, w:!aw}];
}
// Das Plakat: zwei Lager, getrennt von einem Schnitt quer durch die Bühne,
// die Gesichter groß, die Zahl des Siegers oben auf ihrer Seite.
function _spPlakatBild(d){
  const [A, B] = _spSeitenAB(d), dl = d.delta || {};
  const lager = (s, re) => `<span class="sp-pl-s${s.w ? ' w' : ''}${re ? ' re' : ''}">${s.ids.map((id, i) =>
    `<span class="sp-pl-g" style="--i:${i}">${_spChip(id)}<em class="num ${(dl[id] || 0) >= 0 ? 'g' : 'r'}">${_spVz(dl[id] || 0)}</em></span>`).join('')}</span>`;
  return `<div class="sp-fk sp-pl">${lager(A)}<b class="sp-st num sp-pl-z" aria-label="${A.n}:${B.n}"><em class="${A.w ? 'w' : ''}">${_spZahl(A.n)}</em> `
    + `<em class="${B.w ? 'w' : ''}">${_spZahl(B.n)}</em></b>${lager(B, true)}</div>`;
}
// Das Ticket: die wievielte Partie der Liga und des Tages, wann sie endete,
// am Abriss die Nummer und ein Strichcode aus ihr.
function _spTicketBild(d){
  const z = new Date(d.zeit), h = _spVisualHash('ticket' + d.nr);
  let x = 0;
  const code = Array.from({length:15}, (_, i) => { const b = 1 + ((h >>> i) & 1) + ((h >>> (i + 9)) & 1), r = `<rect x="${x}" width="${b}" height="16"/>`;
    x += b + 1.4; return r; }).join('');
  const [A, B] = _spSeitenAB(d);
  return `<div class="sp-fk sp-ti"><div class="sp-ti-h"><span class="sp-ti-t">${z.toLocaleDateString('de-DE', {weekday:'long'})}, <b class="num">${datumFmt(z, 'uhr')}</b> Uhr</span>`
    + `<span class="sp-ti-r">${_spSeiteBild(d, A.ids, A.w)}${_spSt(d)}${_spSeiteBild(d, B.ids, B.w)}</span></div>`
    + `<div class="sp-ti-a"><small>Partie</small><b class="num${d.nr > 9999 ? ' lang' : ''}">${_spZahl(d.nr)}</b><svg viewBox="0 0 ${x.toFixed(1)} 16" preserveAspectRatio="none" aria-hidden="true">${code}</svg>`
    + `<small>${_spZahl(d.tag)}. des Tages</small></div></div>`;
}
// Striche wie auf der Tafel hinter dem Tisch: fünf Tore ein Bündel. Die
// Striche stehen nicht ganz gerade, jeder ein wenig anders.
function _spStrichliste(n, wo){
  const teile = [];
  for(let r = n; r > 0; r -= 5){
    const k = Math.min(5, r), i0 = teile.length, dx = j => ((_spVisualHash(wo + i0 + j) % 7) - 3) * .45;
    teile.push(`<svg viewBox="0 0 30 26" style="--i:${i0}" aria-hidden="true">`
      + Array.from({length:Math.min(4, k)}, (_, j) => `<path d="M${(5 + j * 6 + dx(j)).toFixed(1)} 3L${(5 + j * 6 - dx(j + 4)).toFixed(1)} 23"/>`).join('')
      + (k === 5 ? `<path d="M1 20L29 ${(6 + dx(9)).toFixed(1)}"/>` : '') + `</svg>`);
  }
  return `<span class="sp-kr-l">${teile.join('')}</span>`;
}
function _spKreideBild(d){
  const [A, B] = _spSeitenAB(d);
  const seite = (s, k) => `<span class="sp-kr-s${s.w ? ' w' : ''}">${_spSeiteBild(d, s.ids, s.w)}${_spStrichliste(s.n, k)}</span>`;
  return `<div class="sp-fk sp-kr">${seite(A, 'a')}<span class="sp-kr-m">${_spSt(d)}</span>${seite(B, 'b')}</div>`;
}
// Die Berge: jeder so hoch wie die Tore seines Teams, auf dem höheren die
// Fahne. Der Stand steht über dem kleineren, dort ist der Himmel frei.
function _spBergeBild(d){
  const [A, B] = _spSeitenAB(d), mx = Math.max(d.hoch, d.tief, 1), diff = d.hoch - d.tief;
  const berg = (cx, s) => { const h = 12 + 74 * s.n / mx, w = 40 + 46 * s.n / mx, y = t => (108 - h * t).toFixed(1), x = t => (cx + w * t).toFixed(1);
    const p = `M${x(-1)} 108L${x(-.62)} ${y(.42)}L${x(-.44)} ${y(.36)}L${x(0)} ${y(1)}L${x(.3)} ${y(.55)}L${x(.46)} ${y(.6)}L${x(1)} 108Z`;
    return `<g class="sp-be-b${s.w ? ' w' : ''}"><path class="sp-be-f" d="${p}"/><path class="sp-be-h" d="M${x(0)} ${y(1)}L${x(.3)} ${y(.55)}L${x(.46)} ${y(.6)}L${x(1)} 108H${x(.12)}L${x(-.06)} ${y(.5)}Z"/>`
      + (s.w ? `<path class="sp-be-s" d="M${x(0)} ${y(1)}L${x(-.17)} ${y(.75)}L${x(-.07)} ${y(.79)}L${x(.01)} ${y(.71)}L${x(.08)} ${y(.8)}L${x(.15)} ${y(.775)}Z"/>`
        + `<g class="sp-be-w"><path class="sp-be-m" d="M${cx} ${y(1)}V${(108 - h - 16).toFixed(1)}"/><path class="sp-be-t" d="M${cx} ${(108 - h - 16).toFixed(1)}l12 3.6l-12 3.6z"/></g>` : '') + `</g>`; };
  return `<div class="sp-fk sp-be"><svg viewBox="0 0 314 108" preserveAspectRatio="none" aria-hidden="true">${berg(80, A)}${berg(234, B)}</svg>`
    + `<span class="sp-be-z${A.w ? ' re' : ''}">${_spSt(d)}<small class="num">+${_spZahl(diff)} ${diff === 1 ? 'Tor' : 'Tore'}</small></span>`
    + `<span class="sp-be-p">${_spSeiteBild(d, A.ids, A.w)}${_spSeiteBild(d, B.ids, B.w)}</span></div>`;
}
// Das Rennen: zwei Bahnen, jedes Tor ein Stück Weg. Die Sieger sind über
// die Ziellinie, die Verlierer ein Tor davor.
function _spRennenBild(d){
  const [A, B] = _spSeitenAB(d);
  const bahn = s => `<span class="sp-rn-l${s.w ? ' w' : ''}" style="--p:${(s.n / Math.max(1, d.hoch)).toFixed(3)}"><span class="sp-rn-g">${s.ids.map(_spChip).join('')}</span></span>`;
  return `<div class="sp-fk sp-rn"><div class="sp-rn-k"><small>Ein Tor Abstand</small>${_spSt(d)}`
    + `${d.pct == null ? '' : `<small class="re"><b class="num">${_spZahl(d.pct)} %</b> Chance vorher</small>`}</div>`
    + `<div class="sp-rn-b">${bahn(A)}${bahn(B)}<i class="sp-rn-z"></i></div></div>`;
}
// Klein gegen groß: beide Seiten als Kugel, so groß wie ihre Siegchance.
function _spRieseBild(d){
  const seite = (ids, pct, eloWert, w) => `<span class="sp-ri-s${w ? ' w' : ''}"><i class="num" style="--g:${Math.round(38 + pct * .62)}px">${_spZahl(pct)} %</i>`
    + `<span class="sp-ri-p">${ids.map(_spChip).join('')}</span><small>Ø ${eloWert < 0 ? '−' : ''}${_spZahl(eloWert)} Elo</small></span>`;
  const dog = seite(d.dog, d.pct, d.eloDog, true), fav = seite(d.fav, 100 - d.pct, d.eloFav, false), aw = d.aw !== false;
  return `<div class="sp-fk sp-ri">${aw ? dog : fav}<span class="sp-ri-m"><b class="sp-st gross num">${_spStand(d)}</b><small>Siegchance vorher</small></span>${aw ? fav : dog}</div>`;
}

// ── Die zweite Zeichnung eines Fußes ──────────────────────────────────
// Dieselben Daten, ein anderes Bild. Sieben Anlässe tragen gemessen die
// Hälfte aller Füße, und jeder sah jedes Mal gleich aus: dreimal am Tag
// dieselbe Reihe Gesichter unter „Leon führt". Die Art steht mit im
// Schnappschuss (`art`), damit eine Karte ihr Bild behält; eine Art, die die
// Seite nicht kennt oder die nicht passt, zeichnet das erste Bild.

// Das Treppchen: die ersten drei nach dieser Partie, dahinter ihr Platz davor.
function _spPodestBild(d){
  const auf = p => (d.zeilen || []).find(z => z.q === p);
  if(d.von !== 1 || !auf(1) || !auf(2) || !auf(3)) return '';
  const stufe = p => { const z = auf(p);
    return `<span class="sp-po-s p${p}">${p === 1 ? svgI('crown') : ''}${_spChip(z.id)}<span class="sp-po-b"><b class="num">${p}</b>`
      + `<small class="num${z.p > p ? ' g' : z.p < p ? ' r' : ''}">${z.p === p ? 'wie vorher' : `vorher ${_spZahl(z.p)}.`}</small></span></span>`; };
  return `<div class="sp-fk sp-po">${stufe(2)}${stufe(1)}${stufe(3)}</div>`;
}
// Die Treppe: jeder Sieg der Serie eine Stufe, oben steht, wer sie hat. Bis
// zum Bestwert und zum Rekord sind die Stufen noch leer.
function _spTreppeBild(d){
  const max = Math.max(d.laenge, d.eig, d.liga, 1);
  if(max > 16 || d.laenge < 3) return '';
  const h = i => 8 + 50 * (i + 1) / max, selbst = d.ligaWer === d.pid && d.liga === d.eig;
  const stufen = Array.from({length:max}, (_, i) => `<i class="${i < d.laenge ? 'w' : ''}${i + 1 === d.liga ? ' liga' : i + 1 === d.eig ? ' eig' : ''}" style="--i:${i};height:${h(i).toFixed(1)}px"></i>`).join('');
  return `<div class="sp-fk sp-tr2"><div class="sp-tr2-k"><b class="num">${_spZahl(d.laenge)}</b><span>in Folge</span></div>`
    + `<div class="sp-tr2-r">${stufen}<span class="sp-tr2-g" style="left:${((d.laenge - .5) / max * 100).toFixed(2)}%;bottom:${(h(d.laenge - 1) + 3).toFixed(1)}px">${_spChip(d.pid)}</span></div>`
    + `<div class="sp-sl-ms">${d.eig ? `<span class="eig">eigener Bestwert ${_spZahl(d.eig)}${selbst ? ', zugleich Liga-Rekord' : ''}</span>` : ''}`
    + `${!selbst && d.liga ? `<span class="liga">Liga-Rekord ${_spZahl(d.liga)}${d.ligaWer ? ` von ${_spNb(d.ligaWer)}` : ''}</span>` : ''}</div></div>`;
}
// Die Kette: zwei Leute, dazwischen ihre letzten gemeinsamen Partien als
// Perlen an einer Schnur, die jüngste zuletzt.
function _spKetteBild(d){
  const l = (d.folge || []).slice(-15), n = l.length;
  if(n < 3) return '';
  const P = t => [6 + 188 * t, 8 + 116 * t * (1 - t)];
  const pfad = Array.from({length:21}, (_, i) => P(i / 20).map(v => v.toFixed(1)).join(' ')).join('L');
  return `<div class="sp-fk sp-ke">${_spWappen(d.A, 48)}<span class="sp-ke-m"><svg viewBox="0 0 200 46" aria-hidden="true"><path d="M${pfad}"/>`
    + l.map((w, i) => { const [x, y] = P((i + 1) / (n + 1)); return `<circle class="${w ? 'w' : 'l'}${i === n - 1 ? ' jetzt' : ''}" style="--i:${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === n - 1 ? 6 : 4.4}"/>`; }).join('')
    + `</svg><span class="sp-ke-t"><b class="num">${_spZahl(d.s)}.</b> <small>Sieg als Duo</small></span></span>${_spWappen(d.B, 48)}</div>`;
}
// Die Dominosteine: jede Niederlage ein umgefallener Stein, der Sieg steht.
function _spDominoBild(d){
  // Jeder liegt auf dem nächsten; die Reihe steht in der Mitte.
  const n = Math.min(12, d.n), dx = 16, x0 = (300 - (n * dx + 62)) / 2 + 22;
  const stein = i => `<rect class="sp-do-l" style="--i:${i}" x="${(x0 + i * dx).toFixed(1)}" y="8" width="10" height="40" rx="2.5"/>`;
  return `<div class="sp-fk sp-do">`
    + _spFussKopf({ids:[d.pid], zahl:_spZahl(d.n), wort:'Pleiten in Folge', klein:'dann dieser Sieg', rechts:`<b class="num g">${_spVz(d.d)}</b>`})
    + `<svg viewBox="0 0 300 56" aria-hidden="true"><path class="sp-do-0" d="M2 48.8H298"/>${Array.from({length:n}, (_, i) => stein(n - 1 - i)).join('')}`
    + `<rect class="sp-do-w" x="${(x0 + n * dx + 26).toFixed(1)}" y="6" width="12" height="42" rx="3"/></svg></div>`;
}
// Der Anteil: alle Duelle dieser zwei als ein Balken, geteilt nach Siegen.
function _spAnteilBild(d){
  const l = d.n - d.s, w = {id:d.w, n:d.s, k:' w'}, o = {id:d.l, n:l, k:''}, [A, B] = d.ab ? [o, w] : [w, o];
  const teil = s => `<span class="sp-an-t${s.k}" style="flex-grow:${Math.max(s.n, d.n * .14).toFixed(2)}"><b class="num">${_spZahl(s.n)}</b></span>`;
  return `<div class="sp-fk sp-an"><div class="sp-an-k">${_spChip(A.id)}<span class="sp-an-w"><em>${d.fluch ? 'Fluch gebrochen' : 'Lieblingsgegner'}</em><small class="num">${_spZahl(d.n)} Duelle</small></span>${_spChip(B.id)}</div>`
    + `<div class="sp-an-b">${teil(A)}${teil(B)}</div></div>`;
}
// Der Lorbeer: eine runde Zahl zwischen zwei Zweigen.
const _spZweig = (() => { let b = '<path d="M23 57C9 50 3 34 9 14"/>';
  for(let i = 0; i < 6; i++){ const t = i / 5, x = 20 - 15 * Math.sin(Math.PI * (.12 + t * .62)), y = 54 - 48 * t, w = -62 + t * 88;
    b += `<ellipse cx="${(x - 3.5).toFixed(1)}" cy="${(y - 2).toFixed(1)}" rx="6" ry="2.5" transform="rotate(${(w - 26).toFixed(0)} ${(x - 3.5).toFixed(1)} ${(y - 2).toFixed(1)})"/>`
      + `<ellipse cx="${(x + 4).toFixed(1)}" cy="${(y - 1).toFixed(1)}" rx="5" ry="2.1" transform="rotate(${(w + 34).toFixed(0)} ${(x + 4).toFixed(1)} ${(y - 1).toFixed(1)})"/>`; }
  return b; })();
function _spLorbeerBild(d){
  const l = ((d && d.liste) || []).filter(x => pmap()[x.pid]);
  if(l.length !== 1) return '';
  const x = l[0], zweig = re => `<svg class="sp-lo-z${re ? ' re' : ''}" viewBox="0 0 30 60" aria-hidden="true">${_spZweig}</svg>`;
  return `<div class="sp-fk sp-lo"><span class="sp-lo-k">${zweig()}<span><b class="num${String(x.wert).length > 4 ? ' lang' : ''}">${_spZahl(x.wert)}</b><small>${esc(SP_MEHRZAHL[x.label] || x.label)}</small></span>${zweig(true)}</span>`
    + `<span class="sp-lo-w">${_spChip(x.pid)}<b>${esc(_spName(x.pid))}</b></span></div>`;
}
// Der Meilenstein: die runde Zahl als Stein am Weg, davor die Marken, die
// schon hinter jemandem liegen, dahinter die nächste.
function _spMeilensteinBild(d){
  const l = ((d && d.liste) || []).filter(x => pmap()[x.pid]);
  if(l.length !== 1) return '';
  const x = l[0], art = _markenArt(Object.keys(SP_MARKEN).find(t => SP_MARKEN[t] === x.label));
  const um = art ? _markenUm(x.wert, ...art.slice(1)) : [];
  if(um.length < 3) return '';
  return `<div class="sp-fk sp-me"><div class="sp-me-w">${um.map(v => v === x.wert
      ? `<span class="jetzt">${_spChip(x.pid)}<i><b class="num">${_spZahl(v)}</b><small>${esc(SP_MEHRZAHL[x.label] || x.label)}</small></i><em>${esc(_spName(x.pid))}</em></span>`
      : `<span class="${v < x.wert ? 'da' : 'naechst'}"><i></i><small class="num">${_spZahl(v)}</small></span>`).join('')}</div></div>`;
}
// Der Sonnenlauf: der Tag als Bogen über dem Horizont, jede Partie ein Punkt,
// das Gesicht steht dort, wo die Sonne gerade ist.
function _spSonnenlaufBild(d){
  const n = d.folge.length, s = d.folge.filter(Boolean).length;
  const p = i => { const w = Math.PI * (1 - (i + .6) / (n + .5)); return [150 + 122 * Math.cos(w), 96 - 78 * Math.sin(w)]; };
  const [gx, gy] = p(n - 1), bogen = 'M28 96A122 78 0 0 1 272 96';
  return `<div class="sp-fk sp-so"><div class="sp-so-b"><svg viewBox="0 0 300 100" aria-hidden="true"><path class="sp-so-0" d="${bogen}"/><path class="sp-so-h" d="M6 96H294"/>`
    + `${d.folge.slice(0, -1).map((w, i) => { const [x, y] = p(i); return `<circle class="${w ? 'w' : 'l'}" style="--i:${i}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${n > 14 ? 4 : 5.5}"/>`; }).join('')}</svg>`
    + `<span class="sp-so-g" style="left:${(gx / 3).toFixed(2)}%;top:${gy.toFixed(1)}%">${_spChip(d.id)}</span>`
    + `<span class="sp-so-t"><b class="num">${_spZahl(s)}</b><small>von ${_spZahl(n)} gewonnen</small></span></div></div>`;
}
const SP_FUSS_ART = {
  podest:{key:'spitze', bild:_spPodestBild}, treppe:{key:'serie', bild:_spTreppeBild},
  kette:{key:'chemie', bild:_spKetteBild}, domino:{key:'wende', bild:_spDominoBild},
  anteil:{key:'gegner', bild:_spAnteilBild}, lorbeer:{key:'marken', bild:_spLorbeerBild},
  meilenstein:{key:'marken', bild:_spMeilensteinBild}, sonnenlauf:{key:'tagesring', bild:_spSonnenlaufBild}
};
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

// ── Der Tag: drei Bilder für den Spieler des Tages ────────────────────
// Der wievielte Spieltag der Liga es ist. Daran hängt, welches Bild dran
// ist: morgen ein anderes, aber für denselben Tag immer dasselbe.
function _spTagNr(tag){ return [..._spFormBasis().tage.keys()].filter(k => k <= tag).length; }
function _spMitspieler(m, pid){ return (_spSeite(m, pid) === 'A' ? [m.a1, m.a2] : [m.b1, m.b2]).find(x => x !== pid); }
// Die Zeile über Kurve und Säulen: Siege, Niederlagen, Elo.
function _spTagZeile(d){
  const w = d.partien.filter(p => p.w).length, l = d.partien.length - w;
  return `<div class="sp-tg-z"><span><b class="num">${_spZahl(w)}</b> ${w === 1 ? 'Sieg' : 'Siege'}</span>`
    + `<span><b class="num">${_spZahl(l)}</b> ${l === 1 ? 'Niederlage' : 'Niederlagen'}</span>`
    + `<span class="re"><b class="num ${d.elo >= 0 ? 'g' : 'r'}">${_spVz(d.elo)}</b> Elo</span></div>`;
}
// Die Säulen: jede Partie mit ihren Punkten, nach oben gewonnen, nach unten
// verloren. Ab neun Partien ist für die Zahlen kein Platz mehr.
function _spTagSaeulen(d){
  const mx = Math.max(1, ...d.partien.map(p => Math.abs(p.d))), auf = d.partien.some(p => p.d > 0), ab = d.partien.some(p => p.d < 0);
  const voll = d.partien.length <= 8, hoch = v => Math.max(4, Math.round((ab && auf ? 38 : 48) * Math.abs(v) / mx));
  // Über und unter der Linie nur so viel Platz, wie die höchste Säule braucht.
  const raum = l => Math.max(0, ...l.map(p => hoch(p.d))) + (voll ? 16 : 0), oben = raum(d.partien.filter(p => p.d >= 0)), unten = raum(d.partien.filter(p => p.d < 0));
  return `<div class="sp-fk sp-tg sp-ts">${_spTagZeile(d)}<div class="sp-ts-r${voll ? '' : ' eng'}" style="--o:${auf ? oben : 0}px;--u:${unten}px">${d.partien.map((p, i) => {
    const h = hoch(p.d), z = voll ? `<em class="num">${_spVz(p.d)}</em>` : '';
    return `<span class="sp-ts-s ${p.d >= 0 ? 'w' : 'l'}" style="--i:${i}"><span class="o">${p.d >= 0 ? z + `<i style="height:${h}px"></i>` : ''}</span>`
      + (ab ? `<span class="u">${p.d < 0 ? `<i style="height:${h}px"></i>` + z : ''}</span>` : '') + `${voll ? `<small class="num">${esc(p.st)}</small>` : ''}</span>`; }).join('')}</div></div>`;
}
// Der Ring: jede Partie ein Stück des Kreises, in der Mitte die Elo, daneben
// die Partie, die am meisten brachte.
function _spTagRing(d){
  const n = d.partien.length, w = d.partien.filter(p => p.w).length, l = n - w, um = 2 * Math.PI * 40, luecke = n > 1 ? Math.min(6, um / n * .3) : 0;
  const stueck = (p, i) => `<circle class="${p.w ? 'w' : 'l'}" cx="48" cy="48" r="40" stroke-dasharray="${(um / n - luecke).toFixed(1)} ${um.toFixed(1)}" transform="rotate(${(i * 360 / n - 90).toFixed(1)} 48 48)" style="--i:${i}"/>`;
  const b = d.partien.reduce((x, p) => p.d > x.d ? p : x), mit = b.mit && pmap()[b.mit];
  return `<div class="sp-fk sp-tg sp-tr3"><span class="sp-tr3-k"><svg viewBox="0 0 96 96" aria-hidden="true">${d.partien.map(stueck).join('')}</svg>`
    + `<span><b class="num ${d.elo >= 0 ? 'g' : 'r'}">${_spVz(d.elo)}</b><small>Elo</small></span></span>`
    + `<span class="sp-tr3-t"><span class="sp-tr3-z"><span><b class="num">${_spZahl(w)}</b> ${w === 1 ? 'Sieg' : 'Siege'}</span><span><b class="num">${_spZahl(l)}</b> ${l === 1 ? 'Niederlage' : 'Niederlagen'}</span></span>`
    + (b.d > 0 ? `<span class="sp-tr3-b"><small>Beste Partie</small><span><b class="num">${esc(b.st)}</b>${mit ? ` mit ${esc(_spName(b.mit))}` : ''} <em class="num g">${_spVz(b.d)}</em></span></span>` : '') + `</span></div>`;
}
const SP_TAG_ART = [_spTagKurve, _spTagSaeulen, _spTagRing];

// ── Die Ehrung: eine Reihe oder der Erste groß ────────────────────────
// Auch die Ehrung kommt an jedem Spieltag. Einmal stehen alle in einer
// Reihe, einmal steht vorn groß, wer am meisten Prestige holte. Tag, Woche
// und Monat zählen jeweils für sich weiter.
function _ehrungNr(d, when){
  const z = new Date(when);
  return d.periode === 'tag' ? _spTagNr(tagKey(when)) : d.periode === 'woche' ? Math.floor(+z / 6048e5) : z.getFullYear() * 12 + z.getMonth();
}
function _ehrungKompaktBild(vorn, rest, nr){
  const kopf = (x, i) => `<span class="eh-kp-s ${_ehrungTon((x.posten[0] || {}).klasse)}" style="--i:${i}">${_spChip(x.pid)}`
    + `<b class="num">+${_ehZahl(x.summe)}</b><small>${esc(_spName(x.pid))}</small></span>`;
  const mehr = rest ? `<span class="eh-kp-s eh-kp-rest"><i class="num">+${rest}</i><small>weitere</small></span>` : '';
  const gross = nr % 2 === 1 && vorn.length > 1;
  return gross ? `<div class="eh-kp eins">${kopf(vorn[0], 0)}<span class="eh-kp-n">${vorn.slice(1).map((x, i) => kopf(x, i + 1)).join('')}${mehr}</span></div>`
    : `<div class="eh-kp">${vorn.map(kopf).join('')}${mehr}</div>`;
}
