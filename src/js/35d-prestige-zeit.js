// ─── §13.10b Die Zeitleiste des Prestiges ────────────────────────────
//     „Posten für Posten" sagt, woraus eine Laufbahn besteht: 904 aus
//     Auszeichnungen, nach Wert geordnet. Wann etwas dazukam und was
//     zuletzt, stand nirgends, und ein verlorener Rekord hinterließ nur
//     eine kleinere Summe. Hier steht dasselbe Prestige nach der Zeit: je
//     Tag, was er brachte oder kostete, der jüngste zuerst [§C34].
//
//     Gerechnet wird nichts eigenes: jeder Tag ist der Unterschied zweier
//     Stände von `prestigeOf`, am Ende dieses Tages und am Ende des letzten
//     davor. Die Tage ergeben damit zusammen genau das Prestige von heute.

// So viele Tage stehen offen, und so viele bringt jedes Aufklappen dazu.
const PZ_TAGE = 5;
// Mit Namen steht eine Auszeichnung ab so viel Prestige und höchstens vier
// Posten je Tag. Ein Spieltag bringt zehn verschiedene kleine Auszeichnungen
// zu je 0,2 bis 2 Prestige; einzeln waren sie zehn Zeilen mit „+0", zwischen
// denen der eine Posten unterging, der den Tag ausmachte. Sie stehen als
// eine Zeile, die ihre Namen beim Antippen zeigt.
const PZ_EINZELN = 5, PZ_NAMEN = 4;

// Die Tage, an denen sich Prestige ändern kann, mit ihrem Schnitt, der
// jüngste zuerst: jeder Spieltag, der letzte Tag jeder gespielten Woche
// (Spieler der Woche) und jedes gespielten Monats (Meister, Untouchable, die
// Monatschronik). Fallen zwei auf denselben Tag, gilt der spätere Schnitt:
// die Woche schließt am Montag um 00:00 und gehört zum Sonntag davor. Das
// Ende eines Spieltags ist das von `_storyTagGrenzen`, damit der Schnitt im
// Gedächtnis derselbe ist wie der des Feeds.
// Der jüngste Tag endet mit `bis`, ohne Angabe jetzt: auch ein Spieltag, der
// noch läuft, und was sich seitdem ohne Partie änderte.
function _pzSchnitte(von, bis){
  const ende = bis || Date.now(), je = new Map();
  const setze = (t, T) => { const k = tagKey(t); if(T <= ende && T > (je.get(k) || 0)) je.set(k, T); };
  let tag = '';
  matches.forEach(m => {
    const t = mts(m), k = tagKey(t);
    if(t > ende || k === tag) return;
    tag = k;
    const d = new Date(t);
    setze(t, new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - 1001);
    const w = wochenBeginn(d); w.setDate(w.getDate() + 7);
    setze(w.getTime() - 1, w.getTime());
    const M = seasonEnd(seasonOf(t).id).getTime();
    setze(M, M);
  });
  if(tag && !je.has(tag)) je.set(tag, ende);
  const G = [...je].map(([k, T]) => ({k, T})).filter(g => !von || g.T > von).sort((a, b) => b.T - a.T);
  if(G.length) G[0].T = bis || 0;
  return G;
}

const _PZ_ZU = ['', 'allein', 'zu zweit', 'zu dritt', 'zu viert', 'zu fünft'];
// Was zwischen zwei Ständen dazukam oder ging, je Posten eine Zeile.
//
// Rekorde und Monatschroniken zählen im Stapel [§C34]: ein neuer Rekord
// schiebt die anderen um eine Staffel weiter, und die verlieren zusammen
// ein paar Punkte. Genannt wird nur, was sich wirklich bewegt hat — geholt,
// abgegeben, mit mehr oder weniger Haltern geteilt —, und die Verschiebung
// zählt bei ihm mit: „+26" ist, was dieser Rekord dem Spieler gebracht hat,
// und die Zeilen ergeben den Unterschied der Stände.
//
// `chronik` nennt die Monatschroniken dieses Tages mit ihrem vollen Wert,
// oder ist leer, wenn auch sie als Unterschied der Stände zählen.
function _pzPosten(A, B, chronik){
  const auf = (l, art) => new Map((l || []).filter(q => q.q === art).map(q => [q.sid || q.id, q]));
  const paare = art => { const a = auf(A, art), b = auf(B, art);
    return [...new Set([...a.keys(), ...b.keys()])].map(k => { const x = a.get(k), y = b.get(k);
      return {x, y, q:y || x, d:(y ? y.p : 0) - (x ? x.p : 0)}; }); };
  const bewegt = (art, anders, text) => {
    const alle = paare(art), l = alle.filter(z => !z.x || !z.y || anders(z.x, z.y));
    const rest = alle.filter(z => !l.includes(z)).reduce((s, z) => s + z.d, 0);
    const ganz = l.reduce((s, z) => s + Math.abs(z.d), 0);
    return l.map(z => ({q:art, id:z.q.id, sid:z.q.sid, name:z.q.name, mal:1, text:text(z),
      p:z.d + (ganz ? rest * Math.abs(z.d) / ganz : rest / l.length)}));
  };
  const zeilen = paare('auszeichnung').map(z => {
    const mal = Math.max(1, ((z.y || {}).mal || 0) - ((z.x || {}).mal || 0));
    return {q:'auszeichnung', id:z.q.id, name:z.q.name, mal, p:z.d, text:'Auszeichnung' + (mal > 1 ? `, ${mal}×` : '')};
  }).filter(z => Math.abs(z.p) > 1e-9);
  zeilen.push(...bewegt('rekord', (x, y) => x.halter !== y.halter, ({x, y}) => !y ? 'Rekord abgegeben'
    : (x ? 'Rekord jetzt ' : 'Rekord geholt') + (x || y.halter > 1 ? (x ? '' : ', ') + (_PZ_ZU[y.halter] || `mit ${y.halter - 1} anderen`) : '')));
  const monat = q => 'Monatschronik ' + String(seasonLabel(q.sid)).split(' ')[0];
  if(chronik) chronik.forEach(q => zeilen.push({q:'monat', id:q.id, sid:q.sid, name:q.name, mal:1, p:q.p,
    text:monat(q) + (q.sid === currentSeason().id ? ', läuft noch' : '')}));
  else zeilen.push(...bewegt('monat', (x, y) => x.id !== y.id || x.voll !== y.voll,
    ({x, y}) => y ? monat(y) : monat(x) + ', nicht gehalten'));
  return zeilen;
}

// Die Rechnung einer Zeitleiste, Schritt für Schritt: jeder Schritt nimmt
// einen Tag dazu. Ein Stand kostet auf einem Telefon rund eine Zehntelsekunde
// und gilt für die ganze Liga; fünf Tage auf einmal hielten das Blatt an,
// während es aufgeht. Was schon gerechnet ist, liegt im Cache: das Blatt
// steht beim Zurückkommen sofort, und „Frühere anzeigen" rechnet weiter.
//
// Eine Monatschronik wird in der Laufbahn mit ihrem Monat gebucht, voll und
// mit dem Wert, den „Posten für Posten" nennt; die des laufenden Monats am
// jüngsten Tag. Im Lauf eines Monats wechselt sie mit fast jedem Spieltag
// („Die Punktlandung −96, Der Wechselhafte +47"), und davon bleibt nur die
// letzte. Über einen festen Zeitraum (`von`) zählt dagegen der Unterschied
// der beiden Stände, sonst ergäben die Zeilen nicht die Zahl der Karte.
function _pzRechnung(pid, von, bis, soll){
  const key = [pid, von, bis, soll || 0, matches.length, _cache.version].join('_');
  const topf = _cache._pz || (_cache._pz = {});
  if(topf[key]) return topf[key];
  _topfDeckel(topf, 12);
  const G = _pzSchnitte(von, bis);
  return (topf[key] = {pid, von, soll, G, i:0, tage:[], stand:null});
}
function _pzSchritt(Z){
  const g = Z.G[Z.i], davor = Z.G[Z.i + 1];
  const stand = T => prestigeOf(Z.pid, T || undefined), quellen = T => stand(T).quellen;
  const B = Z.stand || quellen(g.T);
  if(!Z.i){
    Z.jetzt = B;
    Z.ziel = stand(g.T).punkte - (Z.von ? stand(Z.von - 1).punkte : 0);
    // Die Karte rundet je Quelle, der Stand als Ganzes: ohne ihre Zahl stand
    // über der Leiste 164 und auf der Karte 165. Liegt sie weiter weg, hat
    // jemand später eine Partie geändert, und es gilt, was heute stimmt.
    if(Z.soll && Math.abs(Z.soll - Z.ziel) <= 3) Z.ziel = Z.soll;
  }
  const A = davor ? quellen(davor.T) : Z.von ? quellen(Z.von - 1) : [];
  // Die Chroniken der Monate, die an diesem Tag schließen, und am jüngsten
  // Tag die des laufenden.
  const sid = g.k.slice(0, 7), zu = tagKey(seasonEnd(sid)) === g.k;
  let zeilen = [];
  if(Z.von){
    // Der ganze Zeitraum als ein Unterschied, je Chronik an ihrem Tag.
    if(!Z.chronik){
      const nur = l => l.filter(q => q.q === 'monat');
      Z.chronik = _pzPosten(nur(quellen(Z.von - 1)), nur(Z.jetzt), null);
    }
    zeilen = _pzPosten(A, B, []).concat(Z.chronik.filter(z => z.sid === sid ? zu || !Z.i : !davor && z.sid < sid));
  } else zeilen = _pzPosten(A, B, Z.jetzt.filter(q => q.q === 'monat' && q.sid === sid && (zu || !Z.i)));
  Z.tage.push({k:g.k, zeilen});
  Z.stand = A;
  Z.i++;
}
// Die Tage mit ganzen Zahlen, ohne die, an denen sich nichts bewegt hat.
// Jede Zeile für sich gerundet ergäbe nach vierzig Tagen zwei, drei Punkte
// neben der Summe. Der Rest geht deshalb in die kleinen Auszeichnungen, die
// ohnehin als eine Zeile stehen: „Der Nachzügler" bringt hier 35 und unter
// „Posten für Posten" 35,2, und die ganze Laufbahn ergibt genau das
// Prestige. Was am Ende übrig ist, geht am ältesten Tag auf, an dem sich
// etwas bewegt hat.
function _pzTage(Z){
  let c = 0, bisher = 0;
  const tage = Z.tage.map(({k, zeilen}) => ({k, S:0, zeilen:zeilen.map(z => Object.assign({}, z, {n:Math.round(z.p)}))}));
  const setze = (t, soll, nurKlein) => {
    let rest = soll - t.zeilen.reduce((s, z) => s + z.n, 0);
    const vz = Math.sign(rest), klein = t.zeilen.filter(z => z.q === 'auszeichnung' && z.p < PZ_EINZELN);
    const wer = (klein.length || nurKlein ? klein : t.zeilen.slice()).sort((a, b) => vz * ((b.p - b.n) - (a.p - a.n)));
    for(let j = 0; rest && wer.length; j++, rest -= vz) wer[j % wer.length].n += vz;
    t.S = t.zeilen.reduce((s, z) => s + z.n, 0);
  };
  tage.forEach(t => {
    c += t.zeilen.reduce((s, z) => s + z.p, 0);
    setze(t, Math.round(c) - bisher, true);
    bisher += t.S;
  });
  const letzter = Z.i >= Z.G.length && tage.filter(t => t.zeilen.length).pop();
  if(letzter) setze(letzter, letzter.S + Z.ziel - bisher);
  tage.forEach(t => t.zeilen.sort((a, b) => Math.abs(b.p) - Math.abs(a.p)));
  return tage.filter(t => t.S || t.zeilen.some(z => z.n && z.q !== 'auszeichnung'));
}

// ── Die Zeichnung ────────────────────────────────────────────────────
function _pzZeileHtml(pid, z){
  const def = z.q === 'auszeichnung' ? BADGES.find(b => b.id === z.id) : z.q === 'monat' ? SEASON_TITLE_BY_ID[z.id] : CHRONICLE_BY_ID[z.id];
  const weg = z.q === 'auszeichnung' ? `data-bp="${esc(z.id)}" data-bp-pid="${esc(pid)}"`
    : z.q === 'monat' ? `data-pz-monat="${esc(z.sid)}"` : `data-pz-rekord="${esc(z.id)}"`;
  return `<button type="button" class="pz-z ${z.q}" ${weg}><i>${svgI((def && def.ic) || 'medal')}</i>`
    + `<span><b>${esc(z.name)}</b> <em>${esc(z.text)}</em></span><strong class="num${z.n < 0 ? ' r' : ''}">${mitVorz(z.n)}</strong></button>`;
}
function _pzZeilenHtml(pid, zeilen){
  const mit = zeilen.filter(z => z.n && (z.q !== 'auszeichnung' || Math.abs(z.n) >= PZ_EINZELN)).slice(0, PZ_NAMEN);
  const rest = zeilen.filter(z => !mit.includes(z)), summe = rest.reduce((s, z) => s + z.n, 0);
  let html = mit.map(z => _pzZeileHtml(pid, z)).join('');
  if(rest.length === 1 && summe) html += _pzZeileHtml(pid, rest[0]);
  else if(summe){
    const n = rest.reduce((s, z) => s + z.mal, 0), nur = rest.every(z => z.q === 'auszeichnung');
    html += `<div class="pz-g"><button type="button" class="pz-z auszeichnung" data-pz-g aria-expanded="false"><i>${svgI('medal')}</i>`
      + `<span><b>${n} ${mit.length ? 'weitere' : 'kleine'} ${nur ? 'Auszeichnungen' : 'Posten'}</b>${svgI('chevron')}</span>`
      + `<strong class="num${summe < 0 ? ' r' : ''}">${mitVorz(summe)}</strong></button>`
      + `<p>${rest.map(z => esc(z.name) + (z.mal > 1 ? `&nbsp;${z.mal}×` : '')).join(', ')}</p></div>`;
  }
  return html;
}
// „19. November", mit Jahr, wenn es nicht das laufende ist.
function _pzTagWort(k){
  const [monat, jahr] = String(seasonLabel(k.slice(0, 7))).split(' ');
  return `${+k.slice(8)}. ${monat}${k.slice(0, 4) === tagKey(Date.now()).slice(0, 4) ? '' : ' ' + jahr}`;
}
// Der Kopf nennt den Zeitraum, seine Summe und woraus sie besteht, mit der
// Bahn und der Legende der Laufbahn aus den Rückblicken [§C27].
function _pzKopfHtml(tage, von, bis){
  const teile = {};
  RCP_QUELLEN.forEach(([q]) => { teile[q] = 0; });
  tage.forEach(t => t.zeilen.forEach(z => { teile[z.q] += z.n; }));
  const summe = tage.reduce((s, t) => s + t.S, 0);
  const P = RCP_QUELLEN.reduce((s, [q]) => s + Math.max(0, teile[q]), 0), M = RCP_QUELLEN.reduce((s, [q]) => s + Math.max(0, -teile[q]), 0);
  const pct = v => (v / Math.max(1, P + M) * 100).toFixed(2) + '%';
  let r = M, li = M;
  const bahn = RCP_QUELLEN.map(([q]) => { const v = teile[q];
    if(v > 0){ r += v; return `<i class="${q}" style="left:${pct(r - v)};width:${pct(v)}"></i>`; }
    if(v < 0){ li += v; return `<i class="${q} weg" style="left:${pct(li)};width:${pct(-v)}"></i>`; }
    return ''; }).join('');
  const a = _pzTagWort(von), b = bis ? _pzTagWort(bis) : 'heute';
  const kurz = bis && von.slice(0, 7) === bis.slice(0, 7);
  return `<div class="pz-k"><span>${esc(von === bis ? b : `${kurz ? +von.slice(8) + '.' : a} bis ${b}`)}</span>`
    + `<strong class="num${summe < 0 ? ' r' : ''}">${mitVorz(summe)}<small>Prestige</small></strong></div>
    <div class="rcp-lb-b">${M ? `<u style="left:${pct(M)}"></u>` : ''}${bahn}</div>
    <div class="rcp-lb-leg">${RCP_QUELLEN.filter(([q]) => teile[q]).map(([q, name]) =>
      `<span class="${q}"><u></u>${name} <b class="num">${mitVorz(teile[q])}</b></span>`).join('')}</div>`;
}
function _pzHtml(pid, tage, zeigt, kopf, mehr, einTag){
  // Ein Zeitraum aus einem Tag: sein Datum steht schon im Kopf.
  return `${kopf}<ol class="pz-l${einTag ? ' ein' : ''}">${tage.slice(0, zeigt).map(t =>
      `<li class="${t.S < 0 ? 'ab' : ''}"><time datetime="${t.k}"><b class="num">${+t.k.slice(8)}.</b>${esc(String(seasonLabel(t.k.slice(0, 7))).slice(0, 3))}</time>`
      + `<div>${_pzZeilenHtml(pid, t.zeilen)}</div></li>`).join('')}</ol>`
    + (mehr ? `<button class="chron-more" type="button" data-pz-mehr><span class="tx">Frühere anzeigen</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>` : '');
}

// ── Der Platz im Blatt ───────────────────────────────────────────────
// Ohne Zeitraum die ganze Laufbahn, der jüngste Teil offen. Mit `von` und
// `bis` (Zeitpunkte) genau dieser Zeitraum: seine Summe steht im Kopf, auch
// wenn nur die jüngsten Tage offen sind.
// Ein Ruheständler hat keine [§C40]: seine Rekorde zählen vom Karriereende
// an und haben keinen Tag, an dem er sie holte, und „zuletzt" ist vorbei.
// `soll` ist die Zahl, die auf der Karte über dem Zeitraum steht.
function prestigeZeitPlatz(pid, von, bis, soll){
  if(!ligaAktiv(pid) || !matches.length) return '';
  return `<div class="pz" data-pz="${esc([pid, von || 0, bis || 0, soll || 0].join('|'))}"><div class="bl-lade"></div></div>`;
}
// `o.gemerkt`: die Zahl der offenen Tage bleibt in `laufbahnTage`, damit die
// Laufbahn beim Zurückkommen gleich lang ist. `o.weiter` führt aus einer
// Zeile in ein Blatt; aus einer Story muss die zuerst schließen.
function prestigeZeitLaden(root, o = {}){
  root.querySelectorAll('[data-pz]').forEach(box => {
    const [pid, von, bis, soll] = box.dataset.pz.split('|').map((v, i) => i ? +v : v);
    const Z = _pzRechnung(pid, von, bis, soll);
    let zeigt = (o.gemerkt && laufbahnTage) || PZ_TAGE;
    const weg = (sel, ziel) => box.querySelectorAll(sel).forEach(el => { el.onclick = () => (o.weiter || sheetNav)(() => ziel(el.dataset)); });
    const fertig = () => Z.i >= Z.G.length;
    const zeichne = () => {
      const alle = _pzTage(Z), da = von ? alle : alle.slice(0, zeigt);
      if(!alle.length){ const kopf = box.previousElementSibling; box.remove(); if(kopf && kopf.matches('.pp-sec-title, .nd-section')) kopf.remove(); return; }
      // Der Kopf nennt in der Laufbahn den ältesten Tag, der dasteht, über
      // einen festen Zeitraum dessen Grenzen.
      const ab = von ? tagKey(von) : da[da.length - 1].k, ende = bis ? tagKey(bis) : '';
      box.innerHTML = _pzHtml(pid, alle, zeigt, _pzKopfHtml(da, ab, ende), alle.length > zeigt || !fertig(), ab === ende);
      weg('[data-pz-rekord]', d => showChronicle(d.pzRekord));
      weg('[data-pz-monat]', d => showSpielerMonat(pid, d.pzMonat));
      _bpBinden(box);
      box.querySelectorAll('[data-pz-g]').forEach(k => { k.onclick = () => {
        k.setAttribute('aria-expanded', String(k.parentElement.classList.toggle('auf'))); }; });
      const mehr = box.querySelector('[data-pz-mehr]');
      if(mehr) mehr.onclick = () => { zeigt += PZ_TAGE; if(o.gemerkt) laufbahnTage = zeigt; mehr.disabled = true; weiter(); };
    };
    // Über einen Zeitraum braucht schon der Kopf alle Tage; in der Laufbahn
    // reicht es, bis so viele dastehen, wie offen sein sollen — und einer
    // mehr, damit der Knopf nur steht, wenn hinter ihm etwas kommt.
    const genug = () => fertig() || (!von && _pzTage(Z).length > zeigt);
    const weiter = () => {
      if(genug()) return zeichne();
      // Der erste Stand der Vergangenheit rechnet manches mit, was die
      // folgenden schon vorfinden: allein, nicht noch auf dem ersten Schritt.
      if(Z.warm) _pzSchritt(Z); else Z.warm = prestigeOf(pid, Z.G[1] ? Z.G[1].T : undefined);
      setTimeout(() => { if(box.isConnected) weiter(); }, 0);
    };
    // Schon gerechnet oder nur ein Tag, dessen zwei Stände die Karte selbst
    // gerade gelesen hat: sofort, sonst stünde das Blatt nach dem Zurück an
    // einer anderen Stelle. Sonst nach dem Öffnen, wie der Verlauf eines
    // Rekords (`belegVerlaufLaden`).
    if(!Z.i && Z.G.length === 1) _pzSchritt(Z);
    if(genug()) zeichne();
    else setTimeout(() => { if(box.isConnected) weiter(); }, 360);
  });
}
