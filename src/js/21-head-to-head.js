// ╔═══ §9.2 ─── HEAD-TO-HEAD PROFIL SHEET ──────────────────────────────╗
//     Vergleich zweier Spieler in direkten Begegnungen.
// ╚═════════════════════════════════════════════════════════════════════════╝
// ── Das Paar: Kopf, Leiste, Zeile [§C27] ─────────────────────────────
// Duo-Blatt und direkter Vergleich handeln beide von zwei Leuten und trugen
// jedes seine eigene Fassung derselben Teile, gebaut aus Inline-Styles:
// zwei Köpfe, zwei Leisten, zwei Zeilen einer Partie, jede in einem eigenen
// Kasten. Ein Duo mit zehn Spielen war eine Wand aus dreißig Kästen. Jetzt
// steht jedes Teil hier einmal, und je Frage gibt es eine Karte (`rcpKarte`).
// Der Schein hinter den Zeichen hat die Farbe der beiden Gesichter.
function paarKopfHtml(o){
  const wer = p => `<button type="button" class="paar-wer" data-detail="${esc(p.id)}" aria-label="${esc(p.name)}">${avHtml(p, '', {ins:true, px:96})}</button>`;
  return `<div class="paar-kopf" style="--fa:${avColor(o.a.id)};--fb:${avColor(o.b.id)}">
    <div class="paar-marke">${esc(o.marke)}</div>
    <div class="paar-reihe">${wer(o.a)}<span class="paar-z">${o.gegen ? svgI('crossedSwords') : '&amp;'}</span>${wer(o.b)}</div>
    <div class="paar-namen">${esc(o.a.name)} <i>${o.gegen ? 'gegen' : '&amp;'}</i> ${esc(o.b.name)}</div>
    ${o.unter ? `<div class="paar-unter num">${esc(o.unter)}</div>` : ''}
  </div>`;
}
// Gewonnen gegen verloren als eine Leiste: links Grün, rechts Rot, dazwischen
// ein Spalt. Wer nichts gewonnen hat, hat auch kein grünes Stück.
function paarLeisteHtml(plus, minus){
  return `<span class="paar-leiste" aria-hidden="true">${plus ? `<i class="auf" style="flex-grow:${plus}"></i>` : ''}${minus ? `<i class="ab" style="flex-grow:${minus}"></i>` : ''}</span>`;
}
// Dieselbe Leiste groß, mit den beiden Zahlen über ihren Enden.
function paarBilanzHtml(l, r, mitte){
  return `<div class="paar-bilanz"><div class="paar-bilanz-z"><span class="auf"><b class="num">${l.z}</b>${esc(l.t)}</span>${
    mitte ? `<span class="paar-bilanz-m num">${mitte}</span>` : ''}<span class="ab"><b class="num">${r.z}</b>${esc(r.t)}</span></div>${paarLeisteHtml(l.z, r.z)}</div>`;
}
// Eine gespielte Partie als flache Zeile: Haken oder Kreuz, worum es ging, der
// Tag und der Stand aus eigener Sicht, rechtsbündig untereinander.
function paarZeileHtml(o){
  const zeichen = o.won ? '<polyline points="4,12 10,18 20,6"/>' : '<path d="M6 6L18 18M6 18L18 6"/>';
  return `<div class="rcp-zeile klick paar-zeile" data-match="${esc(o.m.id)}">
    <span class="paar-e ${o.won ? 'auf' : 'ab'}">${o.ic ? svgI(o.ic) : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${zeichen}</svg>`}</span>
    <span class="rcp-zeile-tx"><span class="rcp-zeile-n">${o.name}</span><span class="rcp-zeile-s">${esc(o.sub)}</span></span>
    <span class="paar-st num${o.ton ? ' ' + o.ton : ''}">${esc(o.stand)}</span>
  </div>`;
}
// Wohin ein Tipp im Blatt führt: Gesicht, Duo und Partie überall gleich.
function paarBinden(){
  const s = document.getElementById('sheet'); if(!s) return;
  s.querySelectorAll('[data-detail]').forEach(el => { el.onclick = () => sheetNav(() => showPlayer(el.dataset.detail)); });
  s.querySelectorAll('[data-match]').forEach(el => { el.onclick = () => sheetNav(() => showMatchDetail(el.dataset.match)); });
  s.querySelectorAll('[data-team]').forEach(el => { el.onclick = () => { const [a, b] = el.dataset.team.split('|'); if(a && b) sheetNav(() => showTeam(a, b)); }; });
}

// Zwei-Spieler-Bilanz: zusammen (als Teamkollegen) UND gegen (als Gegner).
// Aus Sicht von Spieler A; tauscht man die Reihenfolge der Args, dreht sich
// die Gegner-Perspektive um. Aufgebaut wie das Duo-Blatt (`showTeam`).
function showH2H(idA, idB){
  const pm = pmap();
  const pA = pm[idA], pB = pm[idB];
  if(!pA || !pB) return;
  _sheetSetReopen(()=>showH2H(idA, idB));
  if(idA === idB) return;
  const d = h2hDetail(idA, idB);
  const kopf = unter => paarKopfHtml({marke:'Direkter Vergleich', a:pA, b:pB, gegen:true, unter});
  if(d.total === 0){
    openSheet(`${kopf('')}${emptyState('crossedSwords','Noch keine gemeinsamen Partien')}`);
    paarBinden();
    return;
  }
  const vn = p => p.name.split(' ')[0];
  const ton = v => v > 0 ? 'gruen' : v < 0 ? 'rot' : '';
  const zahlen = (s, eloWort) => { const gd = s.gf - s.ga, elo = Math.round(s.eloDelta);
    return rcpZahlenHtml([{v:mitVorz(gd), l:'Torbilanz', ton:ton(gd)}, {v:mitVorz(elo), l:eloWort, ton:ton(elo)}]); };

  // ─── ALS TEAM ───
  const t = d.asTeam, tl = t.g - t.w;
  const teamBlock = !t.g ? '' : rcpKarte('Als Team',
    paarBilanzHtml({z:t.w, t:t.w === 1 ? 'Sieg' : 'Siege'}, {z:tl, t:tl === 1 ? 'Niederlage' : 'Niederlagen'}, Math.round(t.w / t.g * 100) + '\u00A0%')
    + zahlen(t, 'Elo zusammen')
    + `<button type="button" class="paar-weiter" data-team="${esc(paarKey(idA, idB))}">${svgI('handshake')}Zum Duo</button>`, {klasse:'blau'});

  // ─── ALS GEGNER (aus Sicht von A) ───
  // Die Karte nannte beide Namen ein zweites Mal unter dem Kopf des Blatts,
  // der genau das trägt, und unter der Leiste drei Zahlen, von denen man
  // erst wissen musste, für wen sie gelten. An jedem Ende der Leiste steht
  // der Name mit seinen Siegen, und die Leiste ist der Anteil [§C45].
  const g = d.asOppForA;
  const oppBlock = !g.g ? '' : rcpKarte('Als Gegner',
    paarBilanzHtml({z:g.w, t:vn(pA)}, {z:g.g - g.w, t:vn(pB)}) + zahlen(g, 'Elo für ' + vn(pA)), {klasse:'lila'});

  // ─── DIE LETZTEN ───
  const letzte = d.lastEncounters.map(e => paarZeileHtml({m:e.m, won:e.wonForA,
    name:`<em class="paar-art ${e.type === 'team' ? 'team' : 'gegen'}">${svgI(e.type === 'team' ? 'handshake' : 'crossedSwords')}${e.type === 'team' ? 'Team' : 'Gegner'}</em>`,
    sub:datumFmt(e.m.created_at, 'tmx'), stand:standFuer(e.m, e.wonForA)})).join('');

  openSheet(`${kopf(`${d.total} ${d.total === 1 ? 'Partie' : 'Partien'} miteinander und gegeneinander`)}
    ${teamBlock}${oppBlock}${h2hBegegnungenHtml(idA, idB)}
    ${rcpKarte('Letzte Partien', letzte && `<div class="rcp-liste">${letzte}</div>`)}`);
  paarBinden();
}

// ── Jede Begegnung als Balken [§C27] ─────────────────────────────────
// Die Bilanz gegeneinander war zwei Zahlen und eine Liste der letzten
// Spiele. Ob einer früher klar vorn lag und der andere aufgeholt hat, sah
// man nicht. Jede Begegnung als Gegner steht als Balken, nach oben für A,
// nach unten für B, so hoch wie das Ergebnis deutlich war, in der
// Reihenfolge, in der gespielt wurde. Höchstens die letzten vierzig: bei
// hundertzehn Begegnungen wäre ein Balken schmaler als ein Pixel. Die
// Namen stehen über und unter der Zeichnung und brechen um.
function h2hBegegnungenHtml(a, b){
  const alle = matchesOfPlayer(a, matches).filter(m => [m.a1, m.a2, m.b1, m.b2].includes(b)
    && ((m.a1 === a || m.a2 === a) !== (m.a1 === b || m.a2 === b)));
  if(alle.length < 2) return '';
  const ms = alle.slice(-40);
  const W = 320, H = 110, mitte = 55, n = ms.length;
  const bw = Math.min(14, (W - 16) / n - 2);
  const sieg = m => (m.a1 === a || m.a2 === a) ? m.winner === 'A' : m.winner === 'B';
  const balken = ms.map((m, i) => {
    const w = sieg(m), h = 8 + Math.abs(m.score_a - m.score_b) * 4.2;
    const x = 8 + (i + .5) * (W - 16) / n - bw / 2;
    return `<rect class="${w ? 'w' : 'l'}" style="--i:${i}" x="${x.toFixed(1)}" y="${(w ? mitte - h : mitte).toFixed(1)}" width="${Math.max(1, bw).toFixed(1)}" height="${h.toFixed(1)}" rx="2"/>`;
  }).join('');
  const aw = ms.filter(sieg).length;
  // Zeigt die Zeichnung jede Partie, stünden an ihren Enden dieselben zwei
  // Zahlen wie an der Leiste „Als Gegner“ darüber. Nur über die letzten
  // vierzig sagen sie etwas Eigenes: wie es zuletzt stand [§C45].
  const zahl = k => alle.length > n ? `<b class="num">${k}</b>` : '';
  return rcpKarte(alle.length > n ? 'Die letzten ' + n + ' Partien gegeneinander' : 'Jede Partie gegeneinander', `<div class="h2h-bg">
    <div class="h2h-bg-n"><span>${esc(pname(a))}</span>${zahl(aw)}</div>
    <svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><line class="h2h-bg-0" x1="0" x2="${W}" y1="${mitte}" y2="${mitte}"/>${balken}</svg>
    <div class="h2h-bg-n re"><span>${esc(pname(b))}</span>${zahl(n - aw)}</div></div>`);
}
