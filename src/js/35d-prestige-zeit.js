// ─── §13.10b Die Zeitleiste des Prestiges ────────────────────────────
//     „Posten für Posten" sagt, woraus eine Laufbahn besteht: 904 aus
//     Auszeichnungen, nach Wert geordnet. Was zuletzt dazukam, stand
//     nirgends, und ein verlorener Rekord hinterließ nur eine kleinere
//     Summe. Hier steht dasselbe Prestige der Reihe nach: jede
//     Auszeichnung, Chronik und jeder Rekord mit dem, was sie brachten oder
//     kosteten, das Jüngste zuerst [§C34].
//
//     Gerechnet wird nichts eigenes: was ein Tag brachte, ist der Unterschied
//     zweier Stände von `prestigeOf`, am Ende dieses Tages und am Ende des
//     letzten davor. Alle Ereignisse ergeben damit genau das Prestige von heute.

// So viele Ereignisse stehen zuerst da, und so viele holt „Mehr anzeigen".
const PZ_JE = 20;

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
// Kleiner als ein halbes Zehntel stünde als „+0" da.
const _pzSichtbar = z => Math.abs(z.p) >= .05;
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
// oder ist leer, wenn auch sie als Unterschied der Stände zählen. `text` steht
// unter dem Namen: nur, was er nicht schon sagt.
function _pzPosten(A, B, chronik){
  const auf = (l, art) => new Map((l || []).filter(q => q.q === art).map(q => [q.sid || q.id, q]));
  const paare = art => { const a = auf(A, art), b = auf(B, art);
    return [...new Set([...a.keys(), ...b.keys()])].map(k => { const x = a.get(k), y = b.get(k);
      return {x, y, q:y || x, d:(y ? y.p : 0) - (x ? x.p : 0)}; }); };
  const bewegt = (art, anders, text) => {
    const alle = paare(art), l = alle.filter(z => !z.x || !z.y || anders(z.x, z.y));
    const rest = alle.filter(z => !l.includes(z)).reduce((s, z) => s + z.d, 0);
    const ganz = l.reduce((s, z) => s + Math.abs(z.d), 0);
    return l.map(z => ({q:art, id:z.q.id, sid:z.q.sid, name:z.q.name, text:text(z),
      p:z.d + (ganz ? rest * Math.abs(z.d) / ganz : rest / l.length)}));
  };
  const zeilen = paare('auszeichnung').map(z => {
    const mal = Math.max(1, ((z.y || {}).mal || 0) - ((z.x || {}).mal || 0));
    return {q:'auszeichnung', id:z.q.id, name:z.q.name, p:z.d, text:mal > 1 ? `${mal}×` : ''};
  }).filter(z => Math.abs(z.p) > 1e-9);
  zeilen.push(...bewegt('rekord', (x, y) => x.halter !== y.halter, ({x, y}) => !y ? 'Rekord abgegeben'
    : !x ? 'Rekord geholt' : 'Rekord jetzt ' + (_PZ_ZU[y.halter] || `mit ${y.halter - 1} anderen`)));
  if(chronik) chronik.forEach(q => zeilen.push({q:'monat', id:q.id, sid:q.sid, name:q.name, p:q.p, text:'Chronik'}));
  else zeilen.push(...bewegt('monat', (x, y) => x.id !== y.id || x.voll !== y.voll, ({y}) => y ? 'Chronik' : 'Chronik abgegeben'));
  return zeilen;
}

// Wann ein Spieler eine Auszeichnung zuletzt an einem Tag holte, aus der
// Partie, die sie auslöste. Was erst mit dem Schluss des Tages, der Woche
// oder des Monats kommt, hat keine und steht darüber, wie Rekorde und Chronik.
function _pzWann(pid){
  const map = getBadgeEarnedCache(), je = new Map();
  matches.forEach(m => (map[m.id] || []).forEach(e => {
    if(e.playerId !== pid) return;
    const t = mts(m), k = tagKey(t) + '|' + e.badge.id;
    if(t > (je.get(k) || 0)) je.set(k, t); }));
  return je;
}

// Die Rechnung einer Zeitleiste, Schritt für Schritt: jeder Schritt nimmt
// einen Tag dazu. Ein Stand kostet auf einem Telefon rund eine Zehntelsekunde
// und gilt für die ganze Liga; fünf Tage auf einmal hielten das Blatt an,
// während es aufgeht. Was schon gerechnet ist, liegt im Cache: das Blatt
// steht beim Zurückkommen sofort, und „Mehr anzeigen" rechnet dort weiter.
//
// Eine Monatschronik wird in der Laufbahn mit ihrem Monat gebucht, voll und
// mit dem Wert, den „Posten für Posten" nennt; die des laufenden Monats am
// jüngsten Tag. Im Lauf eines Monats wechselt sie mit fast jedem Spieltag
// („Die Punktlandung −96, Der Wechselhafte +47"), und davon bleibt nur die
// letzte. Über einen festen Zeitraum (`von`) zählt dagegen der Unterschied
// der beiden Stände, sonst ergäben die Zeilen nicht die Zahl der Karte.
function _pzRechnung(pid, von, bis){
  const key = [pid, von, bis, matches.length, _cache.version].join('_');
  const topf = _cache._pz || (_cache._pz = {});
  if(topf[key]) return topf[key];
  _topfDeckel(topf, 12);
  const G = _pzSchnitte(von, bis);
  return (topf[key] = {pid, von, G, i:0, tage:[], stand:null});
}
function _pzSchritt(Z){
  const g = Z.G[Z.i], davor = Z.G[Z.i + 1];
  const quellen = T => prestigeOf(Z.pid, T || undefined).quellen;
  const B = Z.stand || quellen(g.T);
  if(!Z.i){ Z.jetzt = B; Z.wann = _pzWann(Z.pid); }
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
  // Die Reihenfolge des Tages: erst, was mit seinem Schluss kam, das Größte
  // vorn, dann die Auszeichnungen von der letzten Partie zur ersten.
  const wann = z => (z.q === 'auszeichnung' && (Z.wann || (Z.wann = _pzWann(Z.pid))).get(g.k + '|' + z.id)) || Infinity;
  zeilen.forEach(z => { z.t = wann(z); });
  zeilen.sort((a, b) => a.t === b.t ? Math.abs(b.p) - Math.abs(a.p) : b.t - a.t);
  Z.tage.push({k:g.k, zeilen});
  Z.stand = A;
  Z.i++;
}
// Alles, was bisher gerechnet ist, der Reihe nach.
const _pzAlle = Z => Z.tage.flatMap(t => t.zeilen.filter(_pzSichtbar));
// Reicht es für die Anzeige? Eines mehr als gezeigt: dann ist bekannt, ob
// „Mehr anzeigen" noch etwas bringt.
const _pzGenug = (Z, zeigt) => Z.i >= Z.G.length || _pzAlle(Z).length > zeigt;
// Gerechnet wird im Worker des Generators. Auf dem Hauptthread kostete ein
// Tag auf einem Telefon 100 bis 200 ms, fünf Tage also eine Sekunde, in der
// ein Wisch hängt. Der Worker hat die Stände der letzten Spieltage meist
// schon, aus seinem letzten Lauf oder vom Gerät. Dies läuft DORT und schickt
// nur, was die Zeichnung braucht.
function _pzFern({pid, von, bis, zeigt}){
  const Z = _pzRechnung(pid, von, bis);
  while(!_pzGenug(Z, zeigt)) _pzSchritt(Z);
  return {i:Z.i, tage:Z.tage, jetzt:(Z.jetzt || []).filter(q => q.q === 'monat')};
}
// Und dies holt es ab. Kommt nichts (kein Worker, ein Fehler, der Stand hat
// sich geändert), bleibt `Z`, wie es ist, und der Hauptthread rechnet selbst.
// Sagt „ja", wenn es zu lange dauert: gleich nach dem Start rechnet der
// Worker noch an den Stories. Dann beginnt der Hauptthread, und was der
// Worker später bringt, überholt ihn, sobald es weiter ist.
const PZ_WARTEN = 4000;
function _pzHolen(Z, bis, zeigt){
  let uhr;
  const da = _storiesImWorker({pid:Z.pid, von:Z.von, bis, zeigt}).then(r => {
    if(r && r.tage && r.i > Z.i) Object.assign(Z, r, {stand:null}); });
  return Promise.race([da, new Promise(ja => { uhr = setTimeout(ja, PZ_WARTEN, true); })])
    .then(spaet => { clearTimeout(uhr); return !!spaet; });
}
// ── Die Zeichnung ────────────────────────────────────────────────────
// Ein Strahl zum Schieben, links das Jüngste: je Ereignis ein Zeichen, die
// Punkte und der Name. Mehr nicht. Davor standen Tage da, mit Datum, Summe
// und Posten zum Aufklappen; man las Zahlen, um zu sehen, was zuletzt kam.
//
// Das Zeichen trägt die Farbe seiner Klasse, wie bei den Auszeichnungen im
// Profil und in der Chronik [§C25]: Gold auch für einen Rekord, Rot für
// alles, was Punkte kostete.
const PZ_TON = {legendary:'gold', rare:'purple', common:'silver', negative:'red'};
function _pzHtml(z, i){
  const def = z.q === 'auszeichnung' ? BADGES.find(b => b.id === z.id) : z.q === 'monat' ? SEASON_TITLE_BY_ID[z.id] : CHRONICLE_BY_ID[z.id];
  const t = z.p < 0 ? titleTone('red') : z.q === 'rekord' ? titleTone('gold') : z.q === 'monat' ? chronikTon({titleId:z.id}) : titleTone(PZ_TON[rarityOf(z.id)]);
  // Unter einem Punkt mit Zehntel, sonst ganz: „+0,3", „+10".
  const zahl = mitVorz(z.p, Math.abs(z.p) < .95 ? 1 : 0);
  return `<li><button type="button" class="pz-t" data-pz-nr="${i}" style="--tt:${t.c};--ttr:${t.rgb}"><i>${svgI((def && def.ic) || 'medal')}</i>`
    + `<strong class="num ${vorzTon(z.p, 'g', 'r')}">${zahl}&nbsp;P</strong><b>${esc(z.name)}</b>${z.text ? `<em>${esc(z.text)}</em>` : ''}</button></li>`;
}

// ── Der Platz im Blatt ───────────────────────────────────────────────
// Ohne Zeitraum die ganze Laufbahn. Mit `von` und `bis` (Zeitpunkte) genau
// dieser Zeitraum.
// Ein Ruheständler hat keine [§C40]: seine Rekorde zählen vom Karriereende
// an und haben keinen Tag, an dem er sie holte, und „zuletzt" ist vorbei.
function prestigeZeitPlatz(pid, von, bis){
  if(!ligaAktiv(pid) || !matches.length) return '';
  return `<div class="pz" data-pz="${esc([pid, von || 0, bis || 0].join('|'))}"><div class="bl-lade"></div></div>`;
}
// Im Profil, zwischen Liga-Rekorden und Beziehungen. Kopf und Strahl führen
// in die Laufbahn: bis dahin kam man dorthin nur über das Wappen im Kopf, und
// dass man es antippen kann, sagte nichts.
function laufbahnProfilHtml(pid){
  const platz = prestigeZeitPlatz(pid), P = platz && prestigeOf(pid);
  return P && P.insignie ? `<div class="pp-sec-title pp-lb"><div class="l">${svgI('leiterAuf')}<h4>Laufbahn</h4></div>
      <div class="m">${tausender(String(P.punkte))} Prestige</div><button type="button" data-prestige="${esc(pid)}" aria-label="Laufbahn öffnen">${svgI('chevron')}</button></div>
    ${platz}` : '';
}
// `o.ort` (laufbahn, profil, story): wer aus einem Blatt darüber zurückkommt,
// findet die Leiste, wo er sie verließ (`Z.sicht`); ein neues Öffnen beginnt
// links. Ein Tippen öffnet die Laufbahn, und dort das Ereignis selbst.
// `o.weiter` führt in ein Blatt; aus einer Story muss die zuerst schließen.
// Im Profil wird erst gerechnet, wenn der Abschnitt in die Nähe kommt — die
// meisten Profile werden geöffnet und geschlossen, ohne dass jemand so weit
// scrollt [§C43].
function prestigeZeitLaden(root, o = {}){
  root.querySelectorAll('[data-pz]').forEach(box => {
    const [pid, von, bis] = box.dataset.pz.split('|').map((v, i) => i ? +v : v);
    let Z = _pzRechnung(pid, von, bis), fern = 2, alle = [], stand = null;
    const s = (_sheetPopping && Z.sicht && Z.sicht[o.ort]) || {n:PZ_JE, x:0};
    const l = document.createElement('ol');
    l.className = 'pz-l';
    l.addEventListener('scroll', () => { s.x = l.scrollLeft; }, {passive:true});
    l.onclick = e => {
      const b = e.target.closest('.pz-t'), z = b && alle[b.dataset.pzNr];
      if(!b) return;
      if(!z){ b.disabled = true; fern = 2; s.n += PZ_JE; weiter(); return; }
      if(o.ort !== 'laufbahn') (o.weiter || sheetNav)(() => showLaufbahn(pid));
      else if(z.q === 'auszeichnung') showBadgePopover(z.id, pid);
      else sheetNav(() => z.q === 'monat' ? showSpielerMonat(pid, z.sid) : showChronicle(z.id));
    };
    const zeichne = () => {
      alle = _pzAlle(Z);
      if(!alle.length){ const k = box.previousElementSibling; box.remove(); if(k && k.matches('.pp-sec-title, .nd-section')) k.remove(); return; }
      if(stand !== Z){ l.replaceChildren(); stand = Z; }
      const mehr = l.querySelector('.pz-mehr'), da = l.querySelectorAll('[data-pz-nr]').length;
      if(mehr) mehr.parentElement.remove();
      l.insertAdjacentHTML('beforeend', alle.slice(da, s.n).map((z, i) => _pzHtml(z, da + i)).join('')
        + (alle.length > s.n ? `<li><button type="button" class="pz-t pz-mehr"><i>${svgI('chevron')}</i><b>Mehr anzeigen</b></button></li>` : ''));
      if(!l.isConnected){ const x = s.x; box.replaceChildren(l); l.scrollLeft = x; }
    };
    // Gezeichnet wird nach dem Öffnen, wie der Verlauf eines Rekords
    // (`belegVerlaufLaden`).
    const offen = new Promise(ja => setTimeout(ja, 360));
    const weiter = async () => {
      // Kam inzwischen eine Partie dazu, beginnt sie von vorn, statt an einen
      // Stand von vorhin anzuschließen.
      Z = _pzRechnung(pid, von, bis);
      (Z.sicht || (Z.sicht = {}))[o.ort] = s;
      if(!_pzGenug(Z, s.n) && fern-- > 0){
        if((await Promise.all([_pzHolen(Z, bis, s.n), offen]))[0]) fern = 0;
        return box.isConnected && weiter();
      }
      if(_pzGenug(Z, s.n)) return zeichne();
      // Ohne Worker Schritt für Schritt. Der erste Stand der Vergangenheit
      // rechnet manches mit, was die folgenden schon vorfinden: allein, nicht
      // noch auf dem ersten Schritt.
      if(Z.warm) _pzSchritt(Z); else Z.warm = prestigeOf(pid, Z.G[1] ? Z.G[1].T : undefined);
      dann();
    };
    // Solange das Blatt oder die Leiste sich bewegt, wartet der nächste Schritt.
    const ruht = () => root.scrollTop + '_' + l.scrollLeft;
    const dann = (ms = 40) => { const vor = ruht(); setTimeout(() => {
      if(box.isConnected) ruht() !== vor ? dann(120) : weiter(); }, ms); };
    // Schon gerechnet oder nur ein Tag, dessen zwei Stände die Karte selbst
    // gerade gelesen hat: sofort, sonst stünde das Blatt nach dem Zurück an
    // einer anderen Stelle.
    if(!Z.i && Z.G.length === 1) _pzSchritt(Z);
    if(_pzGenug(Z, s.n) || o.ort !== 'profil' || typeof IntersectionObserver !== 'function') weiter();
    else {
      const io = new IntersectionObserver(e => { if(e.some(x => x.isIntersecting)){ io.disconnect(); weiter(); } }, {root, rootMargin:'600px 0px'});
      io.observe(box);
    }
  });
}
