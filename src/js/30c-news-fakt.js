// ═══════════════════════════════════════════════════════════════════════
// [§C33] DAS BILD EINES FUN FACTS
// ═══════════════════════════════════════════════════════════════════════
// Jeder Fun Fact trug dieselbe Form: eine große Zahl links, der Satz rechts.
// „3 Tage ohne Spiel", „41 Awards", „3830 Prestige" und „7:2 Duelle" standen
// untereinander und sahen gleich aus — die Pause wie die Vitrine, das Duell
// wie das Prestige. Jede Vorlage legt jetzt die Daten ihres Bilds in
// `dataRef.bild` [28-news-ambient], und hier wird daraus der Kopf ihres
// Anlasses: das Rennen der ersten drei, das Tauziehen zweier Spieler, der Lauf
// eines Duos, die Tage der Pause, die Vitrine, die Stufe der Leiter, die zwei
// Rollen, die Verteilung der Ergebnisse, die Säulen der Spieltage, der Platz
// im Feld, die Tafel des Monats und das Zählwerk.
//
// Gezeichnet wird nur, was gespeichert ist — ein Fun Fact ist eine Ziehung
// und erzählt vom Tag, an dem er stand. Eine ältere Karte ohne `bild` behält
// ihre Zahl links. Die Bilder sind leise wie die Karte [§C25]: Metall, die
// Farbe ihrer Familie (`--story`) nur am Ersten und an dem, worum es geht.
//
// Die Karte trägt Titel und Bild, keinen Satz [§C33]; das Bild belegt den
// Titel und nennt keine seiner Zahlen noch einmal als Beschriftung — es darf
// sie als Größe zeigen (Balken, Bogen, Lage). „+7 Siege mehr als erwartet"
// stand unter „gewinnen sieben Partien mehr als erwartet". Beschriftungen
// sind Achsen und Namen, keine Sätze, und nicht unter 9 px.
//
// Jedes Bild nennt die Namen seiner Spieler im Text, nicht nur als Gesicht:
// wer den Feed überfliegt, will wissen, wer gemeint ist, und ein Gesicht mit
// zwei Buchstaben sagt das nicht [§C33]. Kein Name wird gekürzt; er bricht um.

function _ffChip(pid){ const p = pmap()[pid]; return p ? avHtml(p, '', {}) : ''; }
function _ffNm(pid){ return `<span class="ff-nm">${esc(_spName(pid))}</span>`; }
function _ffPct(x){ return Math.max(0, Math.min(100, Math.round((Number(x) || 0) * 1000) / 10)); }

function _faktBild(s, gross){
  const d = (s && s.dataRef) || {};
  // Die Pause ist kein Fun Fact aus dem Slot, sie trägt ihre Zahlen aber
  // schon im `dataRef` [27-news-generator].
  if(d.type === 'dry_spell') return _ffPause(d);
  const b = d.bild;
  if(!b || typeof b !== 'object') return '';
  const f = _FF_FORM[b.f];
  if(!f) return '';
  let h = '';
  try { h = f(b, d) || ''; } catch(e){ h = ''; }
  // Nach unten (`neg`) zeichnet dasselbe Bild in Rot [§C25]: die Klasse
  // gilt auch im Blatt und in der Übersicht, wo keine Karte darum liegt.
  const [was, wie] = FF_TITEL[b.f] || [];
  return h ? `<div class="ff ff-${esc(b.f)}${d.neg ? ' neg' : ''}${gross ? ' gross' : ''}">${was ? `<div class="sz-ti"><b>${was}</b>${wie ? `<span>${wie}</span>` : ''}</div>` : ''}${h}<i class="sz-r r-${_spVisualHash(b.f) % 2 ? 'streif' : 'sterne'}" style="--rd:${(_spVisualHash(b.f) % 20) / 10}s"></i></div>` : '';
}
// Was ein Bild misst, wenn es das nicht selbst sagt: dieselbe Aufschrift wie
// über einem Fuß (`_szMitTitel`) [§C33]. „+18" neben zwei Achsen war die
// Siegquote, „98 · 98 · 60" waren Siege, und die Karte nannte keins davon.
// Bilder mit eigener Legende oder Einheit stehen nicht hier.
const FF_TITEL = {
  steigung:['Siegquote'], saisons:['Platz je Monat'], berge:['Elo je Monat'], gipfel:['Elo im Monat'], aufwind:['Elo über acht Wochen'],
  duoringe:['Siegquote als Duo'], posv:['Platz nach jedem Spieltag'], achterbahn:['Elo nach jedem Spieltag'],
  tempolauf:['Siege nach gleich vielen Partien'], halbzeit:['Siegquote im Monat'], quellen:['Prestige in 14 Tagen'],
  partnernetz:['Partien als Duo', 'dicke Linie: viele'], duonetz:['Partner der beiden'], karriere:['Elo der Laufbahn'],
  chronik:['Eintrag je Monat'], insleiter:['Insignien nach Prestige'], anzeige:['Siege und Niederlagen']
};

// ── Das Rennen: die ersten drei als Balken ──────────────────────────────
// Die Breite rechnet die Vorlage aus; hier steht nur, wie lang.
function _ffRennen(b){
  const r = (b.r || []).filter(x => pmap()[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => `<div class="ff-r${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x.p)}`
    + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-bar"><i style="width:${_ffPct(x.w)}%"></i></span></span>`
    + `<b class="num">${esc(String(x.t))}</b></div>`).join('');
}

// ── Das Podest: Platz zwei, eins, drei, die Höhe nach dem Platz ─────────
// Für einen Bestwert der Liga: wer ihn hält, steht oben, und die beiden
// dahinter stehen daneben. Wie bei jedem Podest der App [§C27] ist die Höhe
// der Platz und nicht der Wert; den nennt die Zahl im Sockel. Mit `ins` trägt
// jeder sein Wappen — beim Prestige ist das Zeichen die Aussage.
function _ffPodest(b){
  const pm = pmap(), r = (b.r || []).filter(x => pm[x.p]);
  if(!r.length) return '';
  const folge = r.length >= 3 ? [1, 0, 2] : r.length === 2 ? [1, 0] : [0];
  return `<div class="ff-pd">` + folge.map(k => `<span class="ff-pd-s p${k + 1}" style="--k:${k}">`
    + (b.ins ? avHtml(pm[r[k].p], '', {ins:true, px:48, feuer:0}) : _ffChip(r[k].p))
    + `${_ffNm(r[k].p)}<em><b class="num">${esc(String(r[k].t))}</b><small class="num">${k + 1}</small></em></span>`).join('') + `</div>`;
}

// ── Die Sammlung: jeder Titel ein Feld ──────────────────────────────────
// Eine Anzahl ist keine Quote: sie wächst mit jedem Titel, und genau das
// zeigt die Reihe — siebzehn Felder sind siebzehn Tage.
function _ffSammlung(b){
  const r = (b.r || []).filter(x => pmap()[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => {
    const n = Math.max(0, x.n | 0), z = Math.min(n, 30);
    return `<div class="ff-sm${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x.p)}<span class="ff-r-m">${_ffNm(x.p)}`
      + `<span class="ff-zl">${'<i class="w"></i>'.repeat(z)}${n > z ? '<i class="mehr"></i>' : ''}</span></span>`
      + `<b class="num">${esc(String(x.t))}</b></div>`;
  }).join('');
}

// ── Die Meistertitel: wer die meisten hat, im ganzen Zeichen ───────────
// Sterne gibt es nur an einem Wappen [§C26]: der Erste steht mit Avatar,
// Insignium und seinen Sternen, die übrigen als Avatar mit ihrer Zahl. In
// der Liste standen lose Sterne neben nackten Gesichtern, und es sah aus,
// als fehlte das Wappen.
function _ffSterne(b){
  const pm = pmap(), r = (b.r || []).filter(x => pm[x.p]);
  if(!r.length) return '';
  return r.map((x, k) => {
    const n = Math.max(0, x.n | 0), z = Math.min(n, 12);
    return `<div class="ff-sn${k === 0 ? ' eins' : ''}" style="--k:${k}">${k === 0 ? avHtml(pm[x.p], '', {ins:true, px:54, feuer:0}) : _ffChip(x.p)}`
      + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-zl">${'<i class="w"></i>'.repeat(z)}${n > z ? '<i class="mehr"></i>' : ''}</span></span>`
      + `<b class="num">${n}</b></div>`;
  }).join('');
}

// ── Das Zählwerk einer Summe: die Ziffern des Ersten, der Zweite dahinter
function _ffZahl(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const z = b.zweiter && pm[b.zweiter.p] ? b.zweiter : null;
  return `<div class="ff-zw"><span class="ff-zw-z">${String(b.n | 0).split('').map((c, i) => `<i class="num" style="--k:${i}">${c}</i>`).join('')}</span>`
    + `<span class="ff-zw-m"><span class="ff-zw-p">${_ffChip(b.p)}${_ffNm(b.p)}</span>`
    + (z ? `<small class="num">+${(b.n | 0) - (z.n | 0)} vor <b>${esc(_spName(z.p))}</b> mit ${z.n | 0}</small>` : '') + `</span></div>`;
}

// ── Das Tauziehen zweier Spieler ────────────────────────────────────────
function _ffDuell(b){
  const pm = pmap();
  if(!pm[b.a] || !pm[b.b]) return '';
  const n = (b.wa | 0) + (b.wb | 0);
  const pa = n ? Math.round((b.wa | 0) / n * 100) : 50;
  return `<div class="ff-dl"><span class="ff-dl-s${b.wa >= b.wb ? ' vorn' : ''}">${_ffChip(b.a)}<b class="num">${b.wa | 0}</b></span>`
    + `<span class="ff-dl-bar"><i style="width:${pa}%"></i></span>`
    + `<span class="ff-dl-s re${b.wb > b.wa ? ' vorn' : ''}"><b class="num">${b.wb | 0}</b>${_ffChip(b.b)}</span></div>`
    + `<div class="ff-dl-n">${_ffNm(b.a)}<small class="num">${n} Duelle</small>${_ffNm(b.b)}</div>`;
}

// ── Ein Duo: zwei Gesichter, darunter jede gemeinsame Partie oder der Lauf
function _ffDuo(b){
  const pm = pmap();
  if(!pm[b.a] || !pm[b.b]) return '';
  let zellen = '', zahl = '';
  if(b.g){
    const g = Math.min(40, b.g | 0), w = Math.round((b.w | 0) / (b.g | 0) * g);
    zellen = Array.from({length:g}, (_, i) => `<i class="${i < w ? 'w' : ''}"></i>`).join('');
    zahl = `${b.w | 0} von ${b.g | 0}`;
  } else if(b.lauf){
    const best = Math.max(b.lauf | 0, b.best | 0), zeig = Math.min(20, best);
    zellen = Array.from({length:zeig}, (_, i) => `<i class="${i < Math.min(zeig, b.lauf | 0) ? 'w' : 'ziel'}"></i>`).join('');
    zahl = (b.lauf | 0) >= best ? `${b.lauf | 0} in Serie` : `${b.lauf | 0} von ${best}`;
  }
  return `<div class="ff-duo"><span class="ff-duo-k">${_ffChip(b.a)}${_ffChip(b.b)}</span>`
    + `<span class="ff-duo-m"><span class="ff-duo-n">${_ffNm(b.a)}<i>und</i>${_ffNm(b.b)}</span>`
    + `<span class="ff-zl">${zellen}</span></span><b class="num">${esc(zahl)}</b></div>`;
}

// ── Die Pause: ein Feld je Tag seit der letzten Partie ──────────────────
// Wie in einem Kalender: der Spieltag voll, die stillen Tage danach mit
// ihrem Datum, dahinter leer, was bis zur längsten Pause der Liga fehlt. Eine
// kurze Reihe leerer Kästchen stand links in der Karte, und welcher Tag
// welcher war, stand nirgends.
function _ffPause(d){
  const n = Math.max(0, d.daysSince | 0), rek = Math.max(0, d.maxGapDays | 0);
  if(!n) return '';
  const len = Math.min(28, Math.max(n, rek) + 1), sp = len <= 14 ? len : Math.ceil(len / 2);
  const m = d.lastMatchId ? _spMatch(d.lastMatchId) : null, ab = m ? new Date(m.created_at) : null;
  const tag = i => ab ? new Date(ab.getFullYear(), ab.getMonth(), ab.getDate() + i).getDate() : '';
  const zellen = Array.from({length:len}, (_, i) =>
    `<i class="${i === 0 ? 'sp' : i <= n ? 'still' : 'frei'}${i === rek && rek < len ? ' pz-max' : ''}" style="--k:${i}">${tag(i)}</i>`).join('');
  const fehlt = rek - n;
  return `<div class="ff ff-pause"><span class="ff-pz" style="--n:${sp}">${zellen}</span>`
    + `<div class="ff-pz-l"><span class="a">letzte Partie</span>`
    + (rek ? `<span class="e">${fehlt > 0 ? `<b class="num">${fehlt}</b> ${fehlt === 1 ? 'Tag' : 'Tage'} bis zum Rekord` : fehlt ? 'neuer Rekord' : 'Rekord eingestellt'}</span>` : '') + `</div><i class="sz-r r-streif" style="--rd:0s"></i></div>`;
}

// ── Die Vitrine: jede Auszeichnung des Katalogs als Feld ────────────────
// Neue Karten zählen jedes Mal (`gesamt`, je Auszeichnung `n`): ein Feld
// leuchtet so stark, wie oft sie geholt wurde, und die große Zahl ist die
// Summe. Gespeicherte Karten ohne `gesamt` zeigen weiter „41 von 50".
function _ffVitrine(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const hat = new Set(b.hat || []), n = b.n || {};
  const kat = b.gold ? BADGES.filter(x => rarityOf(x.id) === 'legendary') : BADGES;
  const max = Math.max(1, ...kat.map(x => Number(n[x.id]) || 0));
  const st = x => b.gesamt && hat.has(x.id)
    ? ` style="--a:${(0.45 + 0.55 * Math.log1p(Number(n[x.id]) || 1) / Math.log1p(max)).toFixed(2)}"` : '';
  const felder = kat.map(x => `<i class="${hat.has(x.id) ? 'hat ' + rarityOf(x.id) : ''}"${st(x)}>${svgI(x.ic || 'trophy')}</i>`).join('');
  const zahl = b.gesamt ? `${_spZahl(b.gesamt)}<small> geholt</small>` : `${hat.size}<small> von ${kat.length}</small>`;
  return `<div class="ff-vt-k">${_ffChip(b.p)}${_ffNm(b.p)}<b class="num">${zahl}</b></div>`
    + `<span class="ff-vt${b.gold ? ' gold' : ''}">${felder}</span>`;
}

// ── Die Medaille: die zuletzt vergebene goldene Auszeichnung ────────────
function _ffMedaille(b){
  const pm = pmap(), x = BADGES.find(y => y.id === b.b);
  if(!pm[b.p] || !x) return '';
  const alle = Object.keys(pm).filter(id => sichtbar(pm[id])).length;
  const n = Math.max(1, Math.min(alle, b.n | 0));
  return `<div class="ff-md"><span class="ff-md-z">${zkHtml(x.ic || 'trophyStar', 'g', 'viol')}${_ffChip(b.p)}</span>`
    + `<span class="ff-md-m"><b>${esc(x.name)}</b>${_ffNm(b.p)}`
    + `<span class="ff-pk">${Array.from({length:alle}, (_, i) => `<i class="${i < n ? 'hat' : ''}"></i>`).join('')}</span>`
    + `<small class="num">${n} von ${alle} tragen sie</small></span></div>`;
}

// ── Die Stufe: das Zeichen von jetzt, der Weg, das nächste ──────────────
function _ffStufe(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const rang = (getPlayerRank(b.p) || {}).label;
  const z = k => { try { return insigniumStufeSvg(k, rang, 0, {bild:true}) || ''; } catch(e){ return ''; } };
  const sp = Math.max(1, (b.nachMin | 0) - (b.vonMin | 0));
  const anteil = Math.max(0, Math.min(1, ((b.punkte | 0) - (b.vonMin | 0)) / sp));
  const name = k => ((INSIGNIEN.find(x => x.key === k) || {}).name || '');
  return `<div class="ff-st"><span class="ff-st-z">${z(b.von)}<small>${esc(name(b.von))}</small></span>`
    + `<span class="ff-st-m">${_ffNm(b.p)}<span class="ff-bar"><i style="width:${(anteil * 100).toFixed(1)}%"></i></span>`
    + `<small class="num">${b.punkte | 0} von ${b.nachMin | 0}</small></span>`
    + `<span class="ff-st-z naechst">${z(b.nach)}<small>${esc(name(b.nach))}</small></span></div>`;
}

// ── Das Ziel: der eigene Stand gegen den Bestwert ───────────────────────
function _ffZiel(b){
  const pm = pmap();
  if(!pm[b.p]) return '';
  const halter = (b.halter || []).filter(id => pm[id]);
  return `<div class="ff-zi">${zkHtml(b.ic || 'trophy', '', '')}<span class="ff-zi-m">`
    + `<span class="ff-zi-r">${_ffChip(b.p)}${_ffNm(b.p)}<b class="num">${esc(b.mein || '')}</b><span class="ff-bar"><i style="width:${_ffPct(b.nah)}%"></i></span></span>`
    + (halter.length ? `<span class="ff-zi-r halter"><span class="sp-chips">${halter.map(_ffChip).join('')}</span><span class="ff-nms">${halter.map(_ffNm).join('')}</span>`
      + `<b class="num">${esc(b.stand || '')}</b><span class="ff-bar"><i style="width:100%"></i></span></span>` : '')
    + `</span></div>`;
}

// ── Die Rollen: Sturm links, Abwehr rechts, um eine gemeinsame Mitte ────
function _ffRolle(b){
  if(!pmap()[b.p]) return '';
  const s = Math.max(0, Math.min(100, b.s | 0)), a = Math.max(0, Math.min(100, b.a | 0));
  const stark = Math.abs(s - a) < 10 ? '' : s > a ? 's' : 'a';
  return `<div class="ff-rl-k">${_ffChip(b.p)}${_ffNm(b.p)}</div>`
    + `<div class="ff-rl${stark ? ' st-' + stark : ''}"><span class="ff-rl-l"><b class="num">${s} %</b><small>Sturm · ${b.gs | 0} Partien</small></span>`
    + `<span class="ff-rl-b"><span><i class="s" style="width:${s}%"></i></span><span><i class="a" style="width:${a}%"></i></span></span>`
    + `<span class="ff-rl-r"><b class="num">${a} %</b><small>Abwehr · ${b.ga | 0} Partien</small></span></div>`;
}

// ── Die Verteilung der Ergebnisse 10:0 bis 10:9 ─────────────────────────
function _ffVerteilung(b){
  const je = (b.je || []).map(x => x | 0);
  if(je.length !== 10) return '';
  const max = Math.max(1, ...je), hl = new Set(b.hl || []);
  return `<span class="ff-vs">${je.map((n, i) => `<span class="${hl.has(i) ? 'hl' : ''}" style="--k:${i}">`
    + `<b class="num">${n}</b><em><i style="height:${Math.max(n ? 4 : 0, n / max * 100).toFixed(1)}%"></i></em><small class="num">:${i}</small></span>`).join('')}</span>`;
}

// ── Säulen der Spieltage oder Wochen, die gemeinte hervorgehoben ─────────
function _ffSaeulen(b){
  const v = (b.v || []).map(x => x | 0);
  if(v.length < 2) return '';
  const max = Math.max(1, ...v), hl = new Set(b.hl || []);
  return `<span class="ff-sa${b.still ? ' still' : ''}">${v.map((n, i) => `<i class="${hl.has(i) ? 'hl' : ''}" style="height:${Math.max(6, n / max * 100).toFixed(1)}%;--k:${i}"></i>`).join('')}</span>`
    + `<div class="ff-sa-l"><span>${esc(b.l || '')}</span><span>die letzten ${v.length}</span></div>`;
}

// ── Der Platz im Feld: ein Punkt je Spieler, das eigene Gesicht an seinem
function _ffPlatz(b){
  if(!pmap()[b.p]) return '';
  const von = Math.max(1, Math.min(30, b.von | 0)), pl = Math.max(1, Math.min(von, b.platz | 0));
  return `<div class="ff-pl">${Array.from({length:von}, (_, i) => i + 1 === pl
      ? `<span class="ich">${_ffChip(b.p)}</span>` : `<i class="${i + 1 < pl ? 'vor' : ''}"></i>`).join('')}</div>`
    + `<div class="ff-pl-l">${_ffNm(b.p)}<span><b class="num">Platz ${pl}</b> von ${von}${b.t ? ' · ' + esc(b.t) : ''}</span></div>`;
}

// ── Die Tafel des Monats: jeder Eintrag ein Feld, die Träger daneben ────
function _ffTafel(b){
  const alle = Math.max(1, b.alle | 0), voll = Math.max(0, Math.min(alle, b.voll | 0));
  const tr = (b.traeger || []).filter(x => pmap()[x[0]]);
  return `<div class="ff-tf"><span class="ff-zl dicht">${Array.from({length:alle}, (_, i) => `<i class="${i < voll ? 'w' : ''}"></i>`).join('')}</span>`
    + `<span class="ff-tf-l"><b class="num">${voll}</b><small>von ${alle} vergeben</small></span></div>`
    + (tr.length ? `<div class="ff-tf-t">${tr.map(x => `<span>${_ffChip(x[0])}${_ffNm(x[0])}<b class="num">${x[1]}</b></span>`).join('')}</div>` : '');
}

// ── Die Halbzeit: Sturm und Abwehr des Monats nebeneinander ────────────
// Je Position die drei mit der besten Siegquote im Monat, dieselbe Zeile
// wie das Rennen [§C27]: Gesicht, Name, Balken der Quote, die Quote. Der
// Erste jeder Seite in der Farbe der Karte.
function _ffHalbzeit(b){
  const seite = (l, ic, wort) => {
    const z = (l || []).filter(x => pmap()[x[0]]);
    if(!z.length) return '';
    return `<div class="ff-hz-s"><div class="ff-hz-k">${svgI(ic)}<b>${wort}</b></div>`
      + z.map((x, k) => { const q = x[2] ? Math.round(x[1] / x[2] * 100) : 0;
        return `<div class="ff-r${k === 0 ? ' eins' : ''}" style="--k:${k}">${_ffChip(x[0])}`
          + `<span class="ff-r-m">${_ffNm(x[0])}<span class="ff-bar"><i style="width:${q}%"></i></span></span>`
          + `<b class="num">${q}\u00a0%</b></div>`; }).join('') + `</div>`;
  };
  const s = seite(b.sturm, 'bolt', 'Sturm'), a = seite(b.abwehr, 'shield', 'Abwehr');
  return s && a ? `<div class="ff-hz">${s}${a}</div>` : '';
}

// ── Das Zählwerk: die runde Partie, wer sie gewonnen hat ───────────────
// Gespeicherte Karten der runden Partie („Die 450. Partie der Liga") trugen
// die Marke ein zweites Mal als Ziffern und daneben Sieger und Ergebnis ohne
// Bezug, wie die Liga-Marke [§C33]. Sie bekommen deren Zeitleiste, aus den
// Partien bis zu ihrer; nur wo die nicht zu bilden ist, bleibt das Zählwerk,
// dann ohne Sieger und Ergebnis.
function _ffZaehler(b){
  const n = b.n | 0, l = matches || [];
  if(n > 0 && n <= l.length){
    // Der Abstand ihrer Zeit: bis 300 jede fünfzigste, bis 1.000 jede
    // hundertste, dann jede fünfhundertste Partie.
    const mk = _ligaMarken('partien', n, l.slice(0, n), n >= 1000 ? 500 : n >= 300 ? 100 : 50);
    if(mk.length >= 2) return _FF_FORM.liga({art:'partien', n, mk});
  }
  const ziffern = String(n).split('').map((z, i) => `<i class="num" style="--k:${i}">${z}</i>`).join('');
  return `<div class="ff-zw"><span class="ff-zw-z">${ziffern}</span></div>`;
}

// ── Die laufende Serie: derselbe Lauf wie auf der Karte einer Serie [§C27]
function _ffLauf(b){
  if(!pmap()[b.p]) return '';
  return `<div class="ff-lf">${_ffChip(b.p)}${_ffNm(b.p)}</div>${_newsSerienBand(b.n | 0, false, true)}`;
}

// ── Die Zeichner ─────────────────────────────────────────────────────
// Die Formen oben zeichnen Karten aus der Zeit, als ein Fun Fact einen
// Stand nannte (Podest, Rennen, Strichliste, Vitrine …). Keine Vorlage
// erzeugt sie mehr, aber gespeicherte Karten tragen sie als Snapshot
// [§C33], und ohne ihren Zeichner stünden sie leer im Feed. Die acht
// Formen der Fragen [28-news-ambient] stehen hier in der Tabelle selbst:
// sie teilen sich ein paar Helfer, die sonst auf der obersten Ebene neben
// den Bezeichnern der ganzen App lägen.
const _FF_FORM = (() => {
  const pm = () => pmap();
  // Ein Gesicht trägt seinen Spieler, damit es im Blatt das Profil öffnet
  // wie jedes andere Gesicht dort [§C33].
  const mitPid = (html, pid) => String(html || '').replace(/^<(\w+) /, `<$1 data-pid="${esc(pid)}" `);
  const chip = pid => mitPid(_ffChip(pid), pid);
  // Eine Zahl ab fünf Stellen mit Tausenderpunkt, darunter ohne [§C27]: das
  // Bild steht neben einem Satz, der „1301 Tore" schreibt.
  const zahl = n => tausender(String(Math.round(Number(n) || 0)));
  const vz = n => (n > 0 ? '+' : n < 0 ? '−' : '±') + String(Math.abs(n)).replace('.', ',');
  const prozent = (x, von) => Math.max(0, Math.min(100, von > 0 ? x / von * 100 : 0)).toFixed(1);
  // Das Gesicht als Wappen ab 48 px, darunter als Gesicht [allgemein].
  const gesicht = (pid, px) => px >= 48 ? mitPid(avHtml(pm()[pid], '', {ins:true, px, feuer:0}), pid)
    : `<span class="ff-av" style="--av:${px}px">${chip(pid)}</span>`;

  // ── Der Aufwind: die Kurve der Elo über acht Wochen ───────────────
  // Die Kurve ist `_spLinie` [§C27] mit der Bezugslinie am Beginn der
  // vierzehn Tage. Die Wochen davor stehen in Metall, die vierzehn Tage
  // darüber in Grün, mit ihrer Fläche bis zur Bezugslinie: Grün zeigt hier
  // die Richtung [§C25]. Mit `zwei` stand jeder Abschnitt unter der
  // Bezugslinie rot da, auch der Anstieg davor — ein Plus von 215 las sich
  // als Absturz. Das Gesicht sitzt dort, wo die Linie endet; Lage und
  // Punkte nimmt der Zeichner aus seiner eigenen Zeichnung, damit beides
  // nie auseinanderläuft.
  const aufwind = b => {
    const v = (b.v || []).map(Number);
    if(!pm()[b.p] || v.length < 3) return '';
    const n = v.length - 1, k = Math.max(0, Math.min(n - 1, b.k | 0));
    // Das Stück seit `k` zeichnet der Zeichner selbst (`ab`), auf derselben
    // glatten Kurve; vorher las es hier die Strecken aus dem Pfad zurück.
    const svg = _spLinie(v, {ref:v[k], fmt:_spVz, ende:'', x:b.x || [], ab:{k, kl:'ff-af'}});
    const p = /<circle class="sp-ln-p[^"]*" cx="([\d.]+)" cy="([\d.]+)"/.exec(svg);
    const face = p ? `<span class="ff-af-p" style="left:${(Number(p[1]) / 244 * 100).toFixed(2)}%;top:${(Number(p[2]) / 80 * 100).toFixed(2)}%">${chip(b.p)}</span>` : '';
    // Kein „+124 · Elo in 14 Tagen" im Kopf: die Zahl steht im Titel, und
    // die Kurve zeigt sie als Höhe über der Bezugslinie.
    return `<div class="ff-af-k">${_ffNm(b.p)}<span class="ff-leg"><span class="g">zuletzt</span><span class="m">davor</span></span></div>`
      + `<div class="sp-ln metall ff-af"><div class="ff-af-l">${svg}${face}</div></div>`;
  };

  // ── Über der Erwartung: geholte Siege gegen die erwarteten ─────────
  // Je Spieler eine Bahn so lang wie seine Partien: der Balken die Siege,
  // der Strich die Erwartung. Der Abstand zwischen beiden ist die Aussage,
  // die Zahl rechts nennt ihn. Die Farbe der Karte trägt die Zeile dessen,
  // von dem die Karte handelt (`hell`), nicht zwingend die erste.
  const erwartung = b => {
    const r = (b.z || []).filter(x => pm()[x.p] && x.g > 0);
    if(!r.length) return '';
    return r.map((x, i) => `<div class="ff-ew-z${x.hell ? ' eins' : ''}" style="--k:${i}">${chip(x.p)}`
      + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-ew-b"><i style="width:${prozent(x.w, x.g)}%"></i>`
      + `<u style="left:${prozent(x.e, x.g)}%"></u></span></span>`
      // Rechts die Siege aus den Partien; den Abstand zur Erwartung zeigt
      // die Bahn, und für den Genannten nennt ihn der Titel.
      + `<span class="ff-ew-w"><b class="num">${x.w | 0}</b><small class="num">von ${x.g | 0}</small></span></div>`).join('')
      + `<div class="ff-leg"><span class="g">Siege</span><span class="e">erwartet</span></div>`;
  };

  // ── Form gegen Laufbahn: die Hantel ────────────────────────────────
  // Links der Punkt der Laufbahn davor, rechts der der vierzehn Tage, die
  // Stange dazwischen ist der Sprung. Eine Achse für alle, 0 bis 100 %,
  // sonst sähe ein Sprung von 40 auf 53 so groß aus wie einer von 60 auf 89.
  const hantel = b => {
    const r = (b.z || []).filter(x => pm()[x.p]);
    if(!r.length) return '';
    return r.map((x, i) => {
      const lo = Math.min(x.v, x.j), hi = Math.max(x.v, x.j);
      return `<div class="ff-ht-z${x.hell ? ' eins' : ''}" style="--k:${i}">${chip(x.p)}`
        + `<span class="ff-r-m">${_ffNm(x.p)}<span class="ff-ht-b"><s style="left:${lo}%;width:${hi - lo}%"></s>`
        + `<i class="v" style="left:${x.v}%"></i><i class="j" style="left:${x.j}%"></i></span></span>`
        // Rechts der Sprung; die Quote der vierzehn Tage steht im Titel und
        // als Punkt auf der Achse.
        + `<span class="ff-ew-w"><b class="num">${esc(vz(x.j - x.v))}</b></span></div>`;
    }).join('') + `<div class="ff-ht-z ax" aria-hidden="true"><span></span><span class="ff-ht-b">`
      + `<em style="left:0">0</em><em style="left:50%">50</em><em style="left:100%">100\u00a0%</em></span><span></span></div>`
      + `<div class="ff-leg"><span class="v">Laufbahn davor</span><span class="j">14 Tage</span></div>`;
  };

  // ── Eine Marke in Sicht: der Ring von der letzten runden Zahl zur nächsten
  const MARKE_WORT = {siege:['Sieg', 'Siege', 'zum'], partien:['Partie', 'Partien', 'zur'], tore:['Tor', 'Tore', 'zum']};
  const marke = b => {
    if(!pm()[b.p]) return '';
    const sp = Math.max(1, (b.ziel | 0) - (b.vorher | 0)), q = Math.max(0, Math.min(1, ((b.ist | 0) - (b.vorher | 0)) / sp));
    const R = 33, U = 2 * Math.PI * R;
    const ring = `<svg viewBox="0 0 80 80" aria-hidden="true"><circle class="ff-mk-t" cx="40" cy="40" r="${R}"/>`
      + `<circle class="ff-mk-f" cx="40" cy="40" r="${R}" stroke-dasharray="${(U * q).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 40 40)"/>`
      // Die Marke selbst: ein Strich oben, wo der Ring sich schließt.
      + `<line class="ff-mk-ziel" x1="40" y1="${40 - R - 5}" x2="40" y2="${40 - R + 5}"/></svg>`;
    const pr = b.art === 'prestige';
    const w = MARKE_WORT[b.art] || ['', '', ''];
    let neben = '';
    if(pr && b.stufe){
      const rang = (getPlayerRank(b.p) || {}).label;
      try { neben = `<span class="ff-mk-z">${insigniumStufeSvg(b.stufe, rang, 0, {bild:true}) || ''}</span>`; } catch(e){ neben = ''; }
    }
    // Rest und Ziel stehen im Titel; das Bild zeigt den Stand und das Tempo
    // der vierzehn Tage (`z14`), der Ring den Weg von der letzten Marke.
    // Gespeicherte Karten ohne `z14` zeigen nur den Stand.
    return `<div class="ff-mk"><span class="ff-mk-r${pr ? ' ins' : ''}">${ring}<span class="ff-mk-g">${gesicht(b.p, pr ? 48 : 40)}</span></span>`
      + `<span class="ff-mk-m">${_ffNm(b.p)}<span class="ff-mk-n"><b class="num">${zahl(b.ist)}</b>`
      + `<em>${esc(pr ? 'Prestige' : w[1])}</em></span>`
      // Ist das Tempo so groß wie der Rest des Titels, steht es nicht da:
      // „fehlen 4 Partien" über „+4 in 14 Tagen".
      + (b.z14 > 0 && b.z14 !== (b.rest | 0) ? `<small class="num">+${zahl(b.z14)} in 14 Tagen</small>` : '') + `</span>${neben}</div>`;
  };

  // ── Die Chronik einer Laufbahn: die Monatsreihe als Zellen ─────────
  // Dieselbe Zelle wie in der Matrix der Chronik [§C27]: Farbe und Gewicht
  // der Stufe, das Zeichen des Eintrags, der laufende Monat gestrichelt.
  // Ein Strich heißt gewertet ohne Eintrag, ein leeres Feld nicht gewertet.
  // Der Name steht im Blatt darunter: in der schmalen Zelle war er „Wec…".
  const chronik = b => {
    const z = (b.z || []);
    if(!pm()[b.p] || !z.length) return '';
    const zellen = z.map((c, i) => {
      const [sid, kl, ic, , offen] = c;
      const mon = `<small>${esc(String(seasonLabel(sid)).split(' ')[0].slice(0, 3))}</small>`;
      if(kl == null) return `<span class="ff-cr-c" style="--k:${i}"><span class="ff-cr-leer"></span>${mon}</span>`;
      if(!kl) return `<span class="ff-cr-c" style="--k:${i}"><span class="ff-cr-leer gewertet"><span class="lc-dash">—</span></span>${mon}</span>`;
      const t = titleTone(CHRONIK_STUFE_TON[kl] || 'silver');
      return `<span class="ff-cr-c" style="--k:${i}"><span class="lc-cell${offen ? ' live' : ''}" data-kl="${esc(kl)}" style="--tt:${t.c};--ttr:${t.rgb};--k:${i}">`
        + `<span class="i">${svgI(ic || 'trophy')}</span></span>${mon}</span>`;
    }).join('');
    // Wie viele Monate in Folge, sagt der Titel; die Zellen zeigen sie.
    return `<div class="ff-cr-k">${chip(b.p)}${_ffNm(b.p)}</div>`
      // Mehr als acht Monate stehen in Zeilen zu acht.
      + `<div class="ff-cr" style="--n:${Math.min(8, z.length)}">${zellen}</div>`;
  };

  // ── Die Chemie eines Duos: zwei Gesichter und ihr Bogen ───────────
  // Der Bogen ist die Linie aus dem Netz der Duos [§C27], gefärbt wie
  // dort: Grün, wo mehr gewonnen wurde als erwartet. Die Zahl sind die
  // Siege mehr als nach Elo erwartet: „+6 über der Erwartung" in
  // Prozentpunkten las niemand. Gespeicherte Karten tragen Siege und
  // Erwartung (`w`, `e`) und zeigen dieselbe Zahl.
  // Darunter die Bahn der Erwartung, wie bei „mehr Siege als erwartet":
  // der Balken die Siege, der Strich die Erwartung. Hier stand ein zweites
  // Duo mit seinen Partien („Julian und Henry · 18 Partien"); was es mit
  // der Karte zu tun hatte, sagte nichts, und eine Karte über ein Duo
  // zeigte zwei.
  const chemie = b => {
    if(!pm()[b.a] || !pm()[b.b]) return '';
    const dick = (1.6 + Math.min(1, (b.g | 0) / 60) * 4.4).toFixed(1);
    const mehr = b.m != null ? b.m : Math.round((b.w | 0) - (Number(b.e) || 0));
    return `<div class="ff-cm"><span class="ff-cm-p">${gesicht(b.a, 36)}${_ffNm(b.a)}</span>`
      + `<span class="ff-cm-m"><svg viewBox="0 0 120 34" preserveAspectRatio="none" aria-hidden="true"><path class="netz-l ${mehr < 0 ? 'l' : 'w'}" d="M4 32Q60 -8 116 32" stroke-width="${dick}"/></svg>`
      // Unter dem Bogen die gemeinsamen Partien; wie viele Siege mehr, sagt
      // der Titel, und die Bahn zeigt es als Abstand zwischen Balken und
      // Strich. Gespeicherte Karten ohne `g` tragen die Zahl im Bogen.
      + (b.g > 0 ? `<b class="num">${b.g | 0}</b><small>Partien zusammen</small>` : `<b class="num">${esc(vz(mehr | 0))}</b><small>Siege mehr</small>`) + `</span>`
      + `<span class="ff-cm-p">${gesicht(b.b, 36)}${_ffNm(b.b)}</span></div>`
      + (b.g > 0 ? `<div class="ff-cm-ew"><span class="ff-ew-b"><i style="width:${prozent(b.w | 0, b.g)}%"></i>`
        + `<u style="left:${prozent(Number(b.e) || 0, b.g)}%"></u></span></div>`
        + `<div class="ff-leg"><span class="g">Siege</span><span class="e">erwartet</span></div>` : '');
  };

  // ── Die Rolle: die Stangen von Sturm und Abwehr ────────────────────
  // Die Karte war ein Ausschnitt der Rollen-Landkarte: ein leeres Viereck,
  // ein Gesicht darin und blasse Feldnamen, und wo jemand stärker ist, las
  // man erst nach dem Satz im Blatt. Jetzt steht er auf beiden Stangen,
  // so groß wie sein Anteil der Partien dort; daneben der Anteil und die
  // Leistung gegen den eigenen Schnitt [§C44], Grün darüber, Rot darunter
  // [§C25]. Die stärkere Stange trägt die Farbe der Karte. Beim Wechsel
  // steht unter dem Anteil, wie viel es davor waren. Die Rollen-Landkarte
  // der App bleibt, wie sie ist; gespeicherte Karten mit diesem Bild
  // zeichnen sich ebenso.
  const ROLLE = [['atk', 'bolt', 'Sturm'], ['def', 'shield', 'Abwehr']];
  const landkarte = b => {
    if(!pm()[b.p]) return '';
    const a = Math.max(0, Math.min(1, Number(b.a) || 0)), a0 = b.a0 == null ? null : Math.max(0, Math.min(1, Number(b.a0)));
    const st = b.st === 'atk' || b.st === 'def' ? b.st : null;
    const leist = v => v == null || !isFinite(v) ? '' : `<i class="ff-ro-l ${v > 0 ? 'auf' : v < 0 ? 'ab' : ''}">${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(Math.round(v))}</i>`;
    const stange = ([pos, ic, wort]) => {
      const q = pos === 'atk' ? a : 1 - a, q0 = a0 == null ? null : pos === 'atk' ? a0 : 1 - a0;
      const px = Math.round(18 + q * 20), r = pos === 'atk' ? b.rA : b.rD;
      // Zwei Figuren aus Metall links und rechts, das Gesicht in der Mitte:
      // eine Stange am Tisch.
      const figur = x => `<i class="ff-ro-f" style="left:${x}%"></i>`;
      return `<div class="ff-ro-z${st === pos ? ' st' : ''}${q >= .5 ? ' meist' : ''}">`
        + `<span class="ff-ro-k">${svgI(ic)}<b>${wort}</b>${st === pos ? '<small>stärker</small>' : ''}</span>`
        + `<span class="ff-ro-s"><i class="ff-ro-g"></i>${figur(16)}${figur(84)}`
        + `<span class="ff-ro-p"><span class="ff-av" style="--av:${px}px">${chip(b.p)}</span></span></span>`
        + `<span class="ff-ro-w"><b class="num">${Math.round(q * 100)}\u00a0%</b>`
        + (q0 != null ? `<small class="num">davor ${Math.round(q0 * 100)}\u00a0%</small>` : '') + `</span>`
        + `<span class="ff-ro-e">${leist(r)}</span></div>`;
    };
    return `<div class="ff-ro-n">${_ffNm(b.p)}</div><div class="ff-ro">${ROLLE.map(stange).join('')}</div>`
      + `<div class="ff-leg"><span>Anteil der Partien</span><span>Leistung zum Schnitt</span></div>`;
  };

  // ── Die Liga in Zahlen: die runden Marken auf einer Zeitleiste ──────
  // Jeder Punkt eine Marke an dem Tag, an dem sie fiel; die neue in der
  // Farbe der Karte, ohne Zahl, denn die steht im Titel. Stehen die Punkte
  // enger, kam die Liga schneller voran. Vorher stand hier oben die Partie,
  // die die Marke riss („Stefan und Leo 10:9 02.12."), ohne dass die Karte
  // sagte, wofür, und darunter je Monat eine Säule: die des laufenden Monats
  // war zwei Tage alt und sah wie ein Einbruch aus. Über Jahre wurden es
  // zudem zu viele Monate, und „MAI … MAI" sagte nicht, welcher Mai.
  //
  // Unter dem Monat steht das Jahr am ersten Punkt und dort, wo es wechselt.
  // Die Punkte stehen nach der Zeit, aber nie enger, als ihre Zahlen breit
  // sind: in einer Woche mit vielen Partien fielen zwei Marken an einem Tag.
  // Gespeicherte Karten tragen statt der Marken die Monate (`m`); für sie
  // entstehen die Marken beim Zeichnen aus den Partien bis zu ihrer.
  const liga = b => {
    let mk = Array.isArray(b.mk) ? b.mk.filter(x => Array.isArray(x) && isFinite(x[0]) && isFinite(x[1])) : null;
    if(!mk || mk.length < 2){
      const bis = b.mid ? (matches || []).findIndex(x => x.id === b.mid) : -1;
      mk = bis >= 0 ? _ligaMarken(b.art, b.n | 0, matches.slice(0, bis + 1)) : [];
    }
    if(!(b.n > 0) || mk.length < 2) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const t0 = mk[0][1], t1 = mk[mk.length - 1][1], k = mk.length;
    // Lage zwischen 9 und 91 %, damit die Zahl am Rand nicht hinausragt;
    // der Mindestabstand hält „100.000" neben „90.000" lesbar, auch im
    // Blatt bei 288 px (mit 85 % des gleichen Abstands überlappten sie dort).
    const g = .92 / (k - 1);
    const x = mk.map(m => t1 > t0 ? (m[1] - t0) / (t1 - t0) : 0);
    for(let i = 1; i < k; i++) x[i] = Math.max(x[i], x[i - 1] + g);
    x[k - 1] = Math.min(x[k - 1], 1);
    for(let i = k - 2; i >= 0; i--) x[i] = Math.min(x[i], x[i + 1] - g);
    const lage = i => (9 + Math.max(0, x[i]) * 82).toFixed(2);
    let jahrVor = null;
    const punkte = mk.map((m, i) => {
      const d = new Date(m[1]), neu = i === k - 1, j = d.getFullYear();
      const jahr = j !== jahrVor ? j : '';
      jahrVor = j;
      // `h` hebt jede zweite Zahl eine Zeile an, wenn der Platz nicht reicht
      // (im Blatt bei 288 px standen „140.000" und „150.000" ineinander).
      return `<span class="ff-lz-p${neu ? ' neu' : ''}${(k - 1 - i) % 2 ? ' h' : ''}" style="left:${lage(i)}%;--k:${i}">`
        + `<b class="num">${neu ? '' : m[0] ? esc(zahl(m[0])) : 'Start'}</b><i></i>`
        + `<small>${MON[d.getMonth()]}</small><small class="j num">${jahr}</small></span>`;
    }).join('');
    return `<div class="ff-lzw"><div class="ff-lz"><i class="ff-lz-a"></i><i class="ff-lz-n" style="left:${lage(k - 2)}%;right:${(100 - lage(k - 1)).toFixed(2)}%"></i>${punkte}</div></div>`
      + `<div class="ff-leg"><span class="v">${b.art === 'tore' ? 'frühere Marken der Tore' : 'frühere Marken der Partien'}</span><span class="j">diese</span></div>`;
  };

  // ══ Die Bilder der zweiten Runde [28-news-ambient] ════════════════════
  // Wie die acht davor: Metall, die Farbe der Karte (`--story`) an dem,
  // worum es geht, Gold nur am Titel, Grün und Rot nur für eine Richtung
  // [§C25]. Ein Name steht unter oder neben jedem Gesicht [§C33].

  // Ein Podest mit Wert und Unterzeile, Platz zwei, eins, drei; die Höhe ist
  // der Platz [§C27]. `ins` trägt das Wappen, `u` je Stufe eine Zeile unter
  // dem Sockel (der Platz vor vierzehn Tagen, der Platz von jetzt).
  const podest = (l, o) => {
    const r = (l || []).filter(x => pm()[x.p]).slice(0, 3);
    if(!r.length) return '';
    const hl = new Set(o.hl || []);
    const folge = r.length >= 3 ? [1, 0, 2] : r.length === 2 ? [1, 0] : [0];
    return `<div class="ff-pd ff-pd2">` + folge.map(k => { const x = r[k];
      return `<span class="ff-pd-s p${k + 1}${hl.has(x.p) ? ' hl' : ''}" style="--k:${k}">`
        + (o.ins ? gesicht(x.p, 48) : `<span class="ff-av" style="--av:${k ? 30 : 36}px">${chip(x.p)}</span>`)
        + `${_ffNm(x.p)}<em><b class="num">${esc(String(x.t))}</b>${o.ohnePlatz ? '' : `<small class="num">${k + 1}</small>`}</em>`
        + (o.u ? `<i class="ff-pd-u">${o.u(x, k)}</i>` : '') + `</span>`; }).join('') + `</div>`;
  };
  const bewegung = (jetzt, vorher) => !vorher ? `<i class="ff-bw neu">neu</i>`
    : vorher > jetzt ? `<i class="ff-bw auf">▲${vorher - jetzt}</i>`
    : vorher < jetzt ? `<i class="ff-bw ab">▼${jetzt - vorher}</i>` : `<i class="ff-bw">–</i>`;

  // ── Die Tabelle des Monats mit der Bewegung seit der Vorwoche ─────
  // Platz, Gesicht, Name, Elo, und wie viele Plätze es in sieben Tagen
  // waren. Die Zeilen, um die es geht, in der Farbe der Karte.
  const tabelle = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(z.length < 3) return '';
    const hl = new Set(b.hl || []);
    return `<div class="ff-tb">` + z.map((x, i) => `<div class="ff-tb-z${hl.has(x[0]) ? ' hl' : ''}" style="--k:${i}">`
      + `<b class="num ff-tb-p">${i + 1}</b>${chip(x[0])}${_ffNm(x[0])}`
      + `<span class="ff-tb-e num">${zahl(x[1])}<small> Elo</small></span>${bewegung(i + 1, x[2])}</div>`).join('')
      + `</div><div class="ff-leg"><span>Bewegung seit dem ${esc(b.seit || '')}</span></div>`;
  };

  // ── Der Stand des Monats als Verlauf der Plätze ───────────────────
  // Dieselbe Vorschau wie unter der Rangliste (`posvMiniSvg`) [§C27], aus
  // dem Stand des Tages der Karte. Die Tabelle stand hier vorher noch
  // einmal, und die sieht man beim Öffnen der App als Erstes; der Verlauf
  // zeigt, wie es zu ihr kam. Der Platz steht nicht in der Legende: der
  // Titel nennt ihn, und die Linie zeigt ihn.
  const posv = b => {
    const r = (b.r || []).filter(x => pm()[x[0]] && Array.isArray(x[1]));
    if(r.length < 2 || !(b.D > 0)) return '';
    return posvMiniSvg({N:b.N, D:b.D, st:b.st, r, hl:b.hl, nummern:false});
  };

  // ── Die Ewige Tafel: das Podest der Karriere-Elo mit Wappen ───────
  // Unter jeder Stufe die Bewegung in vierzehn Tagen, wie in der Tabelle
  // des Monats; hat sich oben nichts bewegt, steht keine.
  const mitBewegung = (b, o) => {
    const l = (b.pd || []).slice(0, 3), still = l.every((x, k) => x.v === k + 1);
    const h = podest(b.pd, Object.assign({hl:b.hl}, o, still ? {} : {u:(x, k) => bewegung(k + 1, x.v)}));
    // Die Ewige Tafel vergleicht mit dem Tag ihrer letzten Karte (`seit`);
    // gespeicherte Karten ohne ihn mit vierzehn Tagen.
    return h && !still ? h + `<div class="ff-leg"><span>Bewegung ${b.seit ? 'seit dem ' + esc(b.seit) : 'in 14 Tagen'}</span></div>` : h;
  };
  const karriere = b => mitBewegung(b, {ins:true});

  // ── Die Aufholjagd: zwei Bahnen auf einer gezoomten Achse ──────────
  // Bei 300 gegen 290 Partien wären zwei volle Balken gleich lang. Die
  // Achse beginnt deshalb knapp unter dem kleinsten der vier Stände, und
  // der Strich auf jeder Bahn ist der Stand vor dreißig Tagen.
  const AUF_WORT = {siege:'Siege', partien:'Partien', tore:'Tore'};
  const aufholjagd = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(z.length !== 2) return '';
    const werte = z.flatMap(x => [x[1], x[2]]), lo0 = Math.min(...werte), hi = Math.max(...werte);
    const lo = Math.max(0, lo0 - Math.max(1, (hi - lo0) * .15)), sp = Math.max(1, hi - lo);
    const w = v => ((v - lo) / sp * 100).toFixed(1);
    return `<div class="ff-aj"><div class="ff-hz-k">${svgI(b.art === 'tore' ? 'ball' : b.art === 'siege' ? 'trophy' : 'spielfeld')}<b>${esc(AUF_WORT[b.art] || '')} der Laufbahn</b></div>`
      + z.map((x, i) => `<div class="ff-aj-z${x[0] === b.hl ? ' hl' : ''}" style="--k:${i}">${chip(x[0])}`
      + `<span class="ff-r-m">${_ffNm(x[0])}<span class="ff-aj-b"><i style="width:${w(x[1])}%"></i><u style="left:${w(x[2])}%"></u></span></span>`
      + `<b class="num">${zahl(x[1])}</b></div>`).join('')
      // Der Abstand von heute stand hier und im Titel („nur noch 5
      // hinter"); Bahn und Strich zeigen beide Abstände als Länge.
      + `</div>`
      + `<div class="ff-leg"><span class="g">heute</span><span class="e">vor 30 Tagen</span></div>`;
  };

  // ── Die Meister: je Monat das Gesicht und der Abstand ─────────────
  // Gold, denn es ist ein Titel [§C25]; wer sie gesammelt hat, steht hell.
  // Ein goldener Ring statt eines Sterns: Sterne trägt nur ein Wappen
  // [§C26], und für sechs Wappen nebeneinander ist hier kein Platz.
  const meister = b => {
    const m = (b.m || []).filter(x => pm()[x[1]]);
    if(m.length < 2) return '';
    // Die Monate vor den gezeigten in einem Satz: nach Jahren der Liga
    // stand darüber „holte fünf der vierzig Meistertitel“, und von den
    // übrigen vierunddreißig Monaten war nichts zu sehen.
    const a = b.alt, wer = b.hl && pm()[b.hl] ? pm()[b.hl].name : null;
    const davor = a && a[0] > 0 ? `<span>Davor ${a[0] === 1 ? 'ein Monat' : a[0] + ' Monate'}`
      + (wer ? `, ${a[1] ? (a[1] === 1 ? 'ein Titel' : a[1] + ' Titel') : 'kein Titel'} für ${esc(wer)}` : '') + `</span>` : '';
    return `<div class="ff-ms" style="--n:${m.length}">` + m.map((x, i) => `<span class="ff-ms-c${!b.hl || x[1] === b.hl ? ' hl' : ''}" style="--k:${i}">`
      + `<small>${esc(String(seasonLabel(x[0])).split(' ')[0].slice(0, 3))}</small>${gesicht(x[1], 32)}${_ffNm(x[1])}`
      + `<b class="num">${zahl(x[2])}</b>${x[4] != null ? `<i class="num">+${zahl(x[2] - x[4])}</i>` : ''}</span>`).join('') + `</div>`
      + `<div class="ff-leg"><span>Elo zum Monatsende und Vorsprung</span>${davor}</div>`;
  };

  // ── Die Leiter: Bahnen des Prestiges mit den Stufen als Sprossen ──
  // Jede Bahn reicht bis zu den Punkten, die Sprossen stehen an den
  // Grenzen der Stufen des Insigniums; über der ersten Bahn das Zeichen
  // jeder Stufe, die eine Bahn erreicht oder als nächste vor sich hat.
  const leiter = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]), st = (b.st || []);
    if(z.length < 3 || !st.length) return '';
    // Die Achse beginnt an der Stufe des Hintersten: von null an lagen
    // Schildring und Volutenkranz übereinander, und alle Bahnen begannen
    // im selben leeren Stück.
    const max = Math.max(...z.map(x => x[1])), min = Math.min(...z.map(x => x[1]));
    const naechste = st.find(s => s[1] > max), unten = st.filter(s => s[1] <= min).pop();
    const lo = unten ? unten[1] : 0, ende = naechste ? naechste[1] : max * 1.08;
    const w = v => Math.max(0, Math.min(100, (v - lo) / Math.max(1, ende - lo) * 100)).toFixed(2);
    const sichtbarSt = st.filter(s => s[1] >= lo && s[1] <= ende);
    const hl = new Set(b.hl || []);
    const rang = pid => (getPlayerRank(pid) || {}).label;
    const zeichen = s => { try { return insigniumStufeSvg(s[0], rang(z[0][0]), 0, {bild:true}) || ''; } catch(e){ return ''; } };
    const sprossen = sichtbarSt.map(s => `<u style="left:${w(s[1])}%"></u>`).join('');
    return `<div class="ff-lt"><div class="ff-lt-z ax" aria-hidden="true"><span></span><span class="ff-lt-b">`
      // Ein Name steht nur, wo er Platz hat; das Zeichen steht immer. Auf
      // 288 px lagen Volutenkranz und Zierkranz übereinander.
      + (() => { let letzt = -100; return sichtbarSt.map((s, i) => { const x = Number(w(s[1])), mitName = x - letzt >= 45 || i === sichtbarSt.length - 1;
        if(mitName) letzt = x;
        return `<em class="${i === 0 ? 'li' : i === sichtbarSt.length - 1 ? 're' : ''}" style="left:${x}%">${zeichen(s)}<small${mitName ? '' : ' class="still"'}>${mitName ? esc(s[2]) : '&nbsp;'}</small></em>`; }).join(''); })()
      + `</span><span></span></div>`
      + z.map((x, i) => `<div class="ff-lt-z${hl.has(x[0]) ? ' hl' : ''}" style="--k:${i}">${chip(x[0])}`
        + `<span class="ff-r-m">${_ffNm(x[0])}<span class="ff-lt-b"><i style="width:${w(x[1])}%"></i>${sprossen}</span></span>`
        + `<b class="num">${zahl(x[1])}</b></div>`).join('') + `</div>`;
  };

  // ── Die Ausbeute des Monats: je Spieler eine Bahn aus drei Klassen ─
  // Legendär Gold, selten Violett, gewöhnlich Metall — die Farben der
  // Klassen überall [§C25]; die Länge ist die Zahl der Auszeichnungen.
  const ausbeute = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(!z.length) return '';
    const max = Math.max(1, ...z.map(x => x[1]));
    return z.map((x, i) => `<div class="ff-ab-z${x[0] === b.hl ? ' hl' : ''}" style="--k:${i}">${chip(x[0])}`
      + `<span class="ff-r-m">${_ffNm(x[0])}<span class="ff-ab-b" style="width:${(x[1] / max * 100).toFixed(1)}%">`
      + [['legendary', x[2]], ['rare', x[3]], ['common', x[4]]].filter(q => q[1] > 0).map(q => `<i class="${q[0]}" style="flex-grow:${q[1]}"></i>`).join('')
      + `</span></span><b class="num">${zahl(x[1])}</b></div>`).join('')
      + `<div class="ff-leg ff-ab-leg"><span class="legendary">legendär</span><span class="rare">selten</span><span class="common">gewöhnlich</span></div>`;
  };

  // ── Die Serie: je Sieg ein Feld, dahinter die Bestmarken ───────────
  // Die Felder der Serie in der Farbe der Karte, gestrichelt bis zur
  // eigenen Bestmarke, der Strich die längste Serie der Liga.
  // Ein Duo in Serie zeichnet sich gleich, mit zwei Gesichtern (`a`, `b`).
  const serie = b => {
    const duo = b.a && b.b;
    if(duo ? !(pm()[b.a] && pm()[b.b]) : !pm()[b.p]) return '';
    const n = b.n | 0, best = b.best | 0, liga = b.liga | 0, len = Math.min(24, Math.max(n, best, liga));
    const felder = Array.from({length:len}, (_, i) => `<i class="${i < n ? 'w' : i < best ? 'ziel' : 'leer'}${i + 1 === liga && liga > n ? ' liga' : ''}" style="--k:${i}"></i>`).join('');
    const wer = duo ? `<span class="sp-chips">${chip(b.a)}${chip(b.b)}</span><span class="ff-nms ff-und">${_ffNm(b.a)}${_ffNm(b.b)}</span>`
      : `${gesicht(b.p, 30)}${_ffNm(b.p)}`;
    // Die Länge der Serie steht im Titel; die Felder zeigen sie.
    return `<div class="ff-se-k">${wer}</div>`
      + `<span class="ff-se">${felder}</span>`
      + `<div class="ff-leg"><span class="g">seit dem ${esc(b.seit || '')}</span>`
      + (best > n ? `<span class="z">${duo ? 'beste der beiden' : 'eigene Bestmarke'} ${best}</span>` : '')
      + (liga > n ? `<span class="l">${duo ? 'längste eines Duos' : 'längste der Liga'} ${liga}</span>` : '') + `</div>`;
  };

  // ── Der Gipfel: die Elo des Monats gegen den höchsten Stand davor ──
  // Dieselbe Kurve wie der Aufwind (`_spLinie`), die Bezugslinie ist der
  // höchste Stand eines Monats davor; was darüber liegt, ist neu.
  const gipfel = b => {
    const v = (b.v || []).map(Number);
    if(!pm()[b.p] || v.length < 3) return '';
    // Ohne `zwei`: unter der Bezugslinie läge sonst der ganze Monat rot,
    // und der Weg zum Gipfel las sich als Absturz [§C25].
    const svg = _spLinie(v, {ref:b.peak != null ? b.peak : undefined, fmt:y => (y < 0 ? '−' : '') + _spZahl(y), ende:'', x:b.x || []});
    const p = /<circle class="sp-ln-p[^"]*" cx="([\d.]+)" cy="([\d.]+)"/.exec(svg);
    const face = p ? `<span class="ff-af-p" style="left:${(Number(p[1]) / 244 * 100).toFixed(2)}%;top:${(Number(p[2]) / 80 * 100).toFixed(2)}%">${chip(b.p)}</span>` : '';
    // Die Elo von jetzt nennt der Titel oder zeigt das Ende der Kurve.
    return `<div class="ff-af-k">${_ffNm(b.p)}<span class="ff-leg"><span>Elo im ${esc(b.mon || '')}</span></span></div>`
      + `<div class="sp-ln metall ff-af ff-gp"><div class="ff-af-l">${svg}${face}</div></div>`
      + (b.peak != null ? `<div class="ff-leg"><span class="r">${b.neu ? 'bester Monat davor' : 'eigener Höchststand'}</span></div>` : '');
  };

  // ── Die Saisons: der Platz Monat für Monat ─────────────────────────
  // Platz 1 oben, eine Linie durch die Monate wie im Positionsverlauf
  // [§C27]; der laufende Monat in der Farbe der Karte, die Plätze des
  // Podests in ihrem Metall.
  const saisons = b => {
    // Die Monate stehen unter `mo`, nicht unter `r`: `r` ist überall sonst
    // eine Rangliste von Spielern ({p, w}), und eine Reihe von Monaten unter
    // demselben Namen las jede Prüfung als Rennen.
    const r = (b.mo || []).filter(x => x[1] > 0);
    if(!pm()[b.p] || r.length < 2) return '';
    const W = 244, H = 92, n = r.length, unten = Math.max(4, ...r.map(x => x[1]));
    const X = i => 34 + i * (W - 50) / Math.max(1, n - 1), Y = p => 14 + (p - 1) / Math.max(1, unten - 1) * (H - 45);
    const d = glattPfad(r.map((x, i) => [X(i), Y(x[1])]));
    const metall = p => p === 1 ? 'm1' : p === 2 ? 'm2' : p === 3 ? 'm3' : '';
    // Ein Platz, den der Titel nennt, steht auch an einem früheren Monat nicht.
    const genannt = new Set(r.slice(-2).map(x => x[1]));
    // Die beiden letzten Plätze stehen nicht in ihren Punkten: der Titel
    // nennt sie („von Platz 8 im Juli auf Platz 3"), die Höhe zeigt sie. Die
    // Monate davor tragen ihren Platz, die Achse den ersten. Jeder Platz
    // steht im Blatt.
    return `<div class="ff-ss-k">${gesicht(b.p, 30)}${_ffNm(b.p)}</div><div class="ff-ss"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + `<line class="ff-ss-g" x1="30" x2="${W - 8}" y1="${Y(1).toFixed(1)}" y2="${Y(1).toFixed(1)}"/>`
      + `<text class="ax" x="2" y="${(Y(1) + 3.6).toFixed(1)}">1.</text>`
      + `<path class="ff-ss-l" d="${d}"/>`
      + r.map((x, i) => `<g class="ff-ss-p ${metall(x[1])}${i === n - 1 ? ' jetzt' : ''}"><circle cx="${X(i).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="${i < n - 2 ? 9 : 6}"/>`
        + (i < n - 2 && !genannt.has(x[1]) ? `<text x="${X(i).toFixed(1)}" y="${(Y(x[1]) + 3.1).toFixed(1)}">${x[1]}</text>` : '')
        + `<text class="m" x="${X(i).toFixed(1)}" y="${H - 3}">${esc(x[0])}</text></g>`).join('') + `</svg></div>`;
  };

  // ── Der Monat davor: sein Podest und der Platz von jetzt ───────────
  const vormonat = b => podest(b.pd, {ins:true, u:x => x.j ? `im ${esc(b.mon || '')} <b class="num">${x.j}.</b>` : `im ${esc(b.mon || '')} ohne Partie`});

  // ── Eine Position: ihr Zeichen, das Podest mit dem Wert ────────────
  const position = b => {
    const pd = mitBewegung(b, {});
    return pd ? `<div class="ff-hz-k ff-po-k">${svgI(b.pos === 'atk' ? 'bolt' : 'shield')}<b>${b.pos === 'atk' ? 'Sturm' : 'Abwehr'}</b><small>Wert der Rangliste</small></div>${pd}` : '';
  };

  // ── Das Netz eines Spielers: jeder Partner auf einem Kreis ─────────
  // Die Linie so stark wie die gemeinsamen Partien, wie im Netz der Duos
  // [§C27]; wer fehlt, steht ohne Linie und gestrichelt, wer neu dazukam,
  // in der Farbe der Karte. Jeder Name klein unter seinem Gesicht.
  const partnernetz = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(!pm()[b.p] || z.length < 4) return '';
    const fehlt = new Set(b.fehlt || []), max = Math.max(1, ...z.map(x => x[1]));
    const n = z.length, pos = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [50 + 41 * Math.cos(a), 50 + 38 * Math.sin(a)]; };
    const linien = z.map((x, i) => { if(!x[1]) return ''; const [px, py] = pos(i);
      return `<line class="netz-l${x[0] === b.neu ? ' neu' : ''}" x1="50" y1="50" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke-width="${(.8 + x[1] / max * 3.4).toFixed(2)}"/>`; }).join('');
    return `<div class="ff-pn"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${linien}</svg>`
      + z.map((x, i) => { const [px, py] = pos(i);
        return `<span class="ff-pn-p${fehlt.has(x[0]) ? ' fehlt' : ''}${x[0] === b.neu ? ' neu' : ''}" style="left:${px.toFixed(1)}%;top:${py.toFixed(1)}%">${chip(x[0])}<b>${esc(_spName(x[0]))}</b></span>`; }).join('')
      + `<span class="ff-pn-m">${gesicht(b.p, 40)}${_ffNm(b.p)}</span></div>`;
  };

  // ── Die Duos: ein Podest aus Paaren ────────────────────────────────
  // Ein Duo hat keinen Rang und kein Wappen [allgemein]: zwei Gesichter,
  // die Höhe der Stufe ist die Reihenfolge der Teams-Liste, im Sockel die
  // Siegquote, darunter die gemeinsamen Partien.
  const duopodest = b => {
    const r = (b.pd || []).filter(x => pm()[x[0]] && pm()[x[1]]).slice(0, 3);
    if(!r.length) return '';
    const folge = r.length >= 3 ? [1, 0, 2] : r.length === 2 ? [1, 0] : [0];
    return `<div class="ff-pd ff-pd2 ff-dp">` + folge.map(k => { const x = r[k], key = paarKey(x[0], x[1]);
      return `<span class="ff-pd-s p${k + 1}${key === b.hl ? ' hl' : ''}" style="--k:${k}"><span class="sp-chips">${chip(x[0])}${chip(x[1])}</span>`
        + `<span class="ff-nms">${_ffNm(x[0])}${_ffNm(x[1])}</span>`
        + `<em><b class="num">${Math.round(x[2] / Math.max(1, x[3]) * 100)}&nbsp;%</b><small class="num">${x[2]} von ${x[3]}</small></em></span>`; }).join('') + `</div>`;
  };

  // ── Das Rennen um das Team der Saison: Paare als Bahnen ────────────
  const duorennen = b => {
    const z = (b.z || []).filter(x => pm()[x[0]] && pm()[x[1]]);
    if(!z.length) return '';
    const max = Math.max(1, ...z.map(x => x[2]));
    return z.map((x, i) => `<div class="ff-dr-z${paarKey(x[0], x[1]) === b.hl ? ' hl' : ''}" style="--k:${i}"><span class="sp-chips">${chip(x[0])}${chip(x[1])}</span>`
      + `<span class="ff-r-m"><span class="ff-nms">${_ffNm(x[0])}${_ffNm(x[1])}</span><span class="ff-bar"><i style="width:${(Math.max(0, x[2]) / max * 100).toFixed(1)}%"></i></span></span>`
      + `<span class="ff-ew-w"><b class="num">${esc(vz(x[2]))}</b><small class="num">${x[3]} Partien</small></span></div>`).join('')
      + `<div class="ff-leg"><span>Elo zusammen im Monat</span></div>`;
  };

  // ── Das Duell: das Tauziehen, darunter die letzten Begegnungen ─────
  // Jede Begegnung ein Feld auf der Seite ihres Siegers, links der eine,
  // rechts der andere, die jüngste zuletzt.
  const rivale = b => {
    // Ohne „N Duelle" unter dem Tauziehen: nach so vielen Duellen fragt der
    // Titel eines Gleichstands, und die Summe zeigt die Bahn.
    const t = _ffDuell(b).replace(/<small class="num">\d+ Duelle<\/small>/, '<span></span>');
    if(!t) return '';
    const z = String(b.z || '').split('').filter(c => c === 'a' || c === 'b');
    // Oben die Siege dessen, von dem die Karte handelt (`h`), unten die
    // des anderen; ohne ihn der Linke oben.
    const h = b.h === 'b' ? 'b' : 'a';
    return t + (z.length ? `<div class="ff-rv">${z.map((c, i) => `<i class="${c === h ? 'o' : 'u'}" style="--k:${i}"></i>`).join('')}</div>`
        // Ohne die Zahl der Felder: „die letzten 12" stand unter „gewinnt
        // 12 Duelle in Folge".
        + `<div class="ff-leg ff-rv-l"><span>jüngstes Duell rechts</span></div>` : '');
  };

  // ══ Die Bilder der vierten Runde [28-news-ambient] ════════════════════
  // Vier Fragen trugen ein Podest, sieben Bahnen, zwei dieselbe Kurve und
  // zwei dieselben Felder, und im Feed stand dasselbe Bild an zwei Tagen
  // hintereinander, obwohl die Frage eine andere war. Jede Frage zeichnet
  // jetzt ihre Sache: die Stange der Position, die Leiter des Insigniums,
  // die Berge der Monate, den Kalender des Monats, die Kette eines Duos.
  // Die Formen der Runden davor bleiben für gespeicherte Karten [§C33].
  // Gesichter, Punkte und Beschriftungen stehen als HTML über der Zeichnung,
  // weil eine gedehnte Zeichnung (`preserveAspectRatio="none"`) einen Kreis
  // und eine Schrift verzerrt; die Linien dehnen sich mit, ohne dicker zu
  // werden (`vector-effect`).
  const pc = v => (Math.round(v * 100) / 100).toFixed(2) + '%';

  // ── Form gegen Laufbahn: zwei Achsen, die Linie ist der Sprung ─────
  // Links die Siegquote der Laufbahn davor, rechts die der vierzehn Tage;
  // je Spieler eine Linie, die steigt, wenn er über sich hinauswächst.
  // Rechts stehen die Namen in der Folge der vierzehn Tage, jeder mit
  // seinem Sprung, und eine feine Linie führt von der Achse zu ihm. Die
  // Quote der vierzehn Tage nennt der Titel; hier ist sie die Höhe.
  const steigung = b => {
    const r = (b.z || []).filter(x => pm()[x.p]);
    if(!r.length) return '';
    const werte = r.flatMap(x => [x.v, x.j]);
    const lo = Math.max(0, Math.floor((Math.min(...werte) - 4) / 10) * 10), hi = Math.min(100, Math.ceil((Math.max(...werte) + 4) / 10) * 10);
    const XL = 8, XR = 40, Y = q => 10 + (hi - q) / Math.max(1, hi - lo) * 80;
    const folge = r.slice().sort((a, c) => c.j - a.j || (a.hell ? -1 : 1));
    const slot = i => folge.length === 1 ? Y(folge[0].j) : 14 + i * 72 / (folge.length - 1);
    const linien = r.map(x => `<line class="ff-sg-l${x.hell ? ' hl' : ''}" x1="${XL}" y1="${Y(x.v).toFixed(1)}" x2="${XR}" y2="${Y(x.j).toFixed(1)}"/>`).join('')
      + folge.map((x, i) => `<line class="ff-sg-v${x.hell ? ' hl' : ''}" x1="${XR}" y1="${Y(x.j).toFixed(1)}" x2="45" y2="${slot(i).toFixed(1)}"/>`).join('');
    const punkte = r.map(x => [[XL, x.v, 'v'], [XR, x.j, 'j']].map(([px, q, k]) =>
      `<i class="ff-sg-p ${k}${x.hell ? ' hl' : ''}" style="left:${px}%;top:${pc(Y(q))}"></i>`).join('')).join('');
    return `<div class="ff-sg"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="ff-sg-a" x1="${XL}" x2="${XL}" y1="6" y2="94"/><line class="ff-sg-a" x1="${XR}" x2="${XR}" y1="6" y2="94"/>`
      + (lo < 50 && hi > 50 ? `<line class="ff-sg-h" x1="${XL}" x2="${XR}" y1="${Y(50).toFixed(1)}" y2="${Y(50).toFixed(1)}"/>` : '') + `${linien}</svg>${punkte}`
      // Eine Bezugslinie bei der Hälfte statt Ziffern an den Enden: die
      // Enden der gezoomten Achse waren runde Zahlen, die in der Erklärung
      // als Mindestmenge standen („10 %" über „ab 10 Partien").
      + (lo < 50 && hi > 50 ? `<em class="ff-sg-t num" style="top:${pc(Y(50))}">50\u00a0%</em>` : '')
      + folge.map((x, i) => `<span class="ff-sg-n${x.hell ? ' hl' : ''}" style="top:${pc(slot(i))}">${chip(x.p)}${_ffNm(x.p)}<b class="num">${esc(vz(x.j - x.v))}</b></span>`).join('')
      + `</div><div class="ff-sg-x"><span>davor</span><span>14 Tage</span></div>`;
  };

  // ── Die Aufholjagd: eine Strecke, zwei Läufer ───────────────────────
  // Beide stehen auf derselben Bahn, gezoomt auf das Stück, auf dem sie
  // laufen; der Ring ist, wo jeder vor dreißig Tagen stand, der Pfeil sein
  // Weg seitdem. Der Abstand von heute ist das helle Stück dazwischen. Der
  // Führende steht über der Bahn, der Verfolger darunter, damit sich zwei
  // nahe Gesichter nicht decken.
  const strecke = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(z.length !== 2) return '';
    const werte = z.flatMap(x => [x[1], x[2]]), lo0 = Math.min(...werte), hi = Math.max(...werte);
    const lo = Math.max(0, lo0 - Math.max(1, (hi - lo0) * .12)), sp = Math.max(1, hi - lo);
    const X = v => 6 + (v - lo) / sp * 88;
    const [vorn, hinten] = z;
    const a = X(vorn[1]), c = X(hinten[1]);
    const lauf = (x, k) => `<i class="ff-sr-w${x[0] === b.hl ? ' hl' : ''}" style="left:${pc(Math.min(X(x[2]), X(x[1])))};width:${pc(Math.abs(X(x[1]) - X(x[2])))}"></i>`
      + `<i class="ff-sr-g" style="left:${pc(X(x[2]))}"></i>`;
    const laeufer = (x, k) => { const px = X(x[1]), re = px > 55;
      return `<span class="ff-sr-p ${k ? 'u' : 'o'}${x[0] === b.hl ? ' hl' : ''}" style="left:${pc(px)}">${chip(x[0])}</span>`
        + `<span class="ff-sr-n ${k ? 'u' : 'o'}${re ? ' re' : ''}${x[0] === b.hl ? ' hl' : ''}" style="${re ? 'right:' + pc(100 - px) : 'left:' + pc(px)}">${_ffNm(x[0])}<b class="num">${zahl(x[1])}</b></span>`; };
    return `<div class="ff-hz-k">${svgI(b.art === 'tore' ? 'ball' : b.art === 'siege' ? 'trophy' : 'spielfeld')}<b>${esc(AUF_WORT[b.art] || '')} der Laufbahn</b></div>`
      + `<div class="ff-sr"><i class="ff-sr-b"></i><i class="ff-sr-d" style="left:${pc(Math.min(a, c))};width:${pc(Math.abs(a - c))}"></i>`
      + z.map(lauf).join('') + z.map(laeufer).join('') + `</div>`
      + `<div class="ff-leg"><span class="j">heute</span><span class="v">vor 30 Tagen</span></div>`;
  };

  // ── Die Leiter des Insigniums: wer auf welcher Stufe steht ─────────
  // Die Stufen stehen übereinander, oben die nächste, die noch keiner der
  // fünf erreicht hat, gestrichelt als Ziel; auf jeder Stufe ihr Zeichen
  // und, wer dort steht, der Vordere zuerst [§C30]. Die Punkte stehen im
  // Blatt; hier zählt die Stufe.
  const insleiter = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]), st = (b.st || []).slice().sort((x, y) => x[1] - y[1]);
    if(z.length < 3 || !st.length) return '';
    const stufe = p => { let k = 0; st.forEach((s, i) => { if(p >= s[1]) k = i; }); return k; };
    const ks = z.map(x => stufe(x[1])), oben = Math.min(st.length - 1, Math.max(...ks) + 1), unten = Math.min(...ks);
    const hl = new Set(b.hl || []);
    const rang = (getPlayerRank(z[0][0]) || {}).label;
    const zeichen = s => { try { return insigniumStufeSvg(s[0], rang, 0, {bild:true}) || ''; } catch(e){ return ''; } };
    let h = '';
    for(let i = oben; i >= unten; i--){
      const da = z.filter((x, j) => ks[j] === i);
      h += `<div class="ff-il-z${da.length ? '' : ' ziel'}" style="--k:${oben - i}"><span class="ff-il-s">${zeichen(st[i])}<small>${esc(st[i][2])}</small></span>`
        + `<span class="ff-il-p">${da.map(x => `<span class="ff-il-w${hl.has(x[0]) ? ' hl' : ''}">${chip(x[0])}${_ffNm(x[0])}`
          + `<small class="num ff-il-pt">${zahl(x[1])}</small></span>`).join('')}</span></div>`;
    }
    return `<div class="ff-il">${h}</div>`;
  };

  // ── Die Auszeichnungen des Monats: je Spieler ein Stapel ───────────
  // Dieselbe Säule wie in der Ehrung [§C27]: gestapelt aus den Klassen,
  // legendär oben in Gold, selten in Violett, gewöhnlich in Metall
  // [§C25], so hoch wie die Zahl; darunter Gesicht und Name.
  const stapel = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(!z.length) return '';
    const max = Math.max(1, ...z.map(x => x[1]));
    return `<div class="ff-sk">` + z.map((x, i) => `<span class="ff-sk-s${x[0] === b.hl ? ' hl' : ''}" style="--k:${i}">`
      + `<b class="num">${zahl(x[1])}</b><span class="ff-sk-t" style="height:${Math.max(8, Math.round(x[1] / max * 66))}px">`
      + [['legendary', x[2]], ['rare', x[3]], ['common', x[4]]].filter(q => q[1] > 0).map(q => `<i class="${q[0]}" style="flex-grow:${q[1]}"></i>`).join('')
      + `</span>${gesicht(x[0], 26)}${_ffNm(x[0])}</span>`).join('') + `</div>`
      + `<div class="ff-leg ff-ab-leg"><span class="legendary">legendär</span><span class="rare">selten</span><span class="common">gewöhnlich</span></div>`;
  };

  // ── So hoch wie nie: je Monat ein Berg ─────────────────────────────
  // Der höchste Stand jedes Monats als Gipfel, der laufende in der Farbe
  // der Karte und mit dem Gesicht auf seiner Spitze; die gestrichelte Linie
  // ist der höchste Stand davor. Ob der Berg darüber hinausragt, ist die
  // Aussage; die Zahl steht im Titel.
  const berge = b => {
    const mp = (b.mp || []).map(x => [String(x[0] || ''), Number(x[1]) || 0]);
    if(!pm()[b.p] || mp.length < 2) return '';
    const n = mp.length, basis = Math.min(cfg.start_elo, ...mp.map(x => x[1])), top = Math.max(...mp.map(x => x[1]), b.peak || 0);
    const Y = e => 96 - (e - basis) / Math.max(1, top - basis) * 84;
    const cx = i => (i + .5) / n * 100, hw = 100 / n * .78;
    // Der Fuß eines Bergs am Rand endet am Rand: über ihn hinaus lief die
    // Zeichnung aus der Karte.
    const rand = v => Math.max(0, Math.min(100, v)).toFixed(1);
    // Ein Hügel mit runder Kuppe statt eines Dreiecks: die Spitze ist der
    // höchste Stand, die Flanken laufen weich aus [`glattPfad`].
    const berg = (x, i) => { const c = cx(i), y = Y(x[1]).toFixed(1), l = rand(c - hw), r = rand(c + hw);
      return `<path class="ff-bg-m${i === n - 1 ? ' jetzt' : ''}" d="M${l} 100C${rand(c - hw * .45)} 100 ${rand(c - hw * .4)} ${y} ${c.toFixed(1)} ${y}`
        + `C${rand(c + hw * .4)} ${y} ${rand(c + hw * .45)} 100 ${r} 100Z"/>`; };
    const vorher = b.peak != null ? Y(b.peak) : null;
    return `<div class="ff-af-k ff-bg-k">${_ffNm(b.p)}${vorher != null ? `<span class="ff-leg"><span class="r">${b.neu ? 'bester Monat davor' : 'eigener Höchststand'}</span></span>` : ''}</div>`
      + `<div class="ff-bg"><div class="ff-bg-f"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${mp.map(berg).join('')}`
      + (vorher != null ? `<line class="ff-bg-r" x1="0" x2="100" y1="${vorher.toFixed(1)}" y2="${vorher.toFixed(1)}"/>` : '') + `</svg>`
      + `<span class="ff-bg-p" style="left:${pc(cx(n - 1))};top:${pc(Y(mp[n - 1][1]))}">${chip(b.p)}</span></div>`
      + `<div class="ff-bg-x" style="--n:${n}">${mp.map((x, i) => `<small class="${i === n - 1 ? 'jetzt' : ''}">${esc(x[0])}</small>`).join('')}</div></div>`;
  };

  // ── Ein Rekord in Reichweite: der Zeiger vor der Marke ─────────────
  // Der Bogen reicht von null bis zum Wert des Rekords, die goldene Marke
  // am Ende ist er; der Zeiger steht, wo der Spieler jetzt ist. Links er
  // mit seinem Wert, rechts, wer den Rekord hält [§C25: Gold heißt ein
  // heute gehaltener Rekord].
  const tacho = b => {
    if(!pm()[b.p]) return '';
    const halter = (b.halter || []).filter(id => pm()[id]);
    const q = Math.max(0, Math.min(1, Number(b.nah) || 0)), R = 40, CX = 50, CY = 48;
    const P = t => [CX - R * Math.cos(Math.PI * t), CY - R * Math.sin(Math.PI * t)];
    const [nx, ny] = P(q).map((v, i) => i ? CY + (v - CY) * .78 : CX + (v - CX) * .78);
    const bogen = t => { const [x, y] = P(t); return `M${CX - R} ${CY}A${R} ${R} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`; };
    const svg = `<svg viewBox="0 0 100 56" aria-hidden="true"><path class="ff-tc-t" d="${bogen(1)}"/>`
      + (q > 0 ? `<path class="ff-tc-f" d="${bogen(q)}"/>` : '')
      + `<line class="ff-tc-z" x1="${CX + R - 7}" y1="${CY}" x2="${CX + R + 5}" y2="${CY}"/>`
      + `<line class="ff-tc-n" x1="${CX}" y1="${CY}" x2="${nx.toFixed(2)}" y2="${ny.toFixed(2)}"/><circle class="ff-tc-c" cx="${CX}" cy="${CY}" r="3.5"/></svg>`;
    return `<div class="ff-tc"><span class="ff-tc-s">${chip(b.p)}${_ffNm(b.p)}<b class="num">${esc(b.mein || '')}</b></span>`
      + `<span class="ff-tc-g">${svg}<span class="ff-tc-k">${zkHtml(b.ic || 'trophy', '', '')}</span></span>`
      + `<span class="ff-tc-s re">${halter.length ? `<span class="sp-chips">${halter.map(chip).join('')}</span><span class="ff-nms">${halter.map(_ffNm).join('')}</span>` : ''}`
      + `<b class="num">${esc(b.stand || '')}</b></span></div>`;
  };

  // ── Der Monat danach als Kalender ──────────────────────────────────
  // Oben das Podest des Vormonats, jeder im Ring seines Metalls; darunter
  // jeder Tag des neuen Monats, an einem Spieltag mit dem Gesicht dessen,
  // der die Tabelle am Abend anführte — im Ring seines Metalls, wenn er auf
  // dem Podest des Vormonats stand. So sieht man, ob das alte Podest den
  // neuen Monat trägt, ohne ein zweites Podest.
  const KAL_WT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const kalender = b => {
    const pd = (b.pd || []).filter(x => pm()[x.p]), kal = (b.kal || []);
    if(!pd.length || !kal.length) return '';
    const metall = {}; (b.pd || []).forEach((x, i) => { metall[x.p] = 'm' + (i + 1); });
    const kopf = `<div class="ff-kl-k">${(b.pd || []).map((x, i) => pm()[x.p] ? `<span class="ff-kl-a m${i + 1}">${chip(x.p)}${_ffNm(x.p)}</span>` : '').join('')}</div>`;
    const leer = Array.from({length:Math.max(0, b.wd | 0)}, () => '<span class="ff-kl-c aus"></span>').join('');
    const zellen = kal.map((c, i) => { const [d, p] = c, last = i === kal.length - 1;
      if(!p || !pm()[p]) return `<span class="ff-kl-c${last ? ' heute' : ''}"><small class="num">${d}</small></span>`;
      return `<span class="ff-kl-c sp ${metall[p] || 'fremd'}${last ? ' heute' : ''}">${chip(p)}</span>`; }).join('');
    return kopf + `<div class="ff-kl">${KAL_WT.map(w => `<small class="ff-kl-w">${w}</small>`).join('')}${leer}${zellen}</div>`
      + `<div class="ff-leg"><span>Spitze nach jedem Spieltag</span></div>`;
  };

  // ── Eine Position: die Stange auf dem halben Feld ──────────────────
  // Die Abwehr steht vor dem eigenen Tor links, der Sturm vor dem Tor
  // gegenüber rechts. Auf der Stange der Erste der Rangliste, dahinter die
  // nächsten, je kleiner, je kleiner ihr Wert; wer gemeint ist, in der
  // Farbe der Karte.
  const stange = b => {
    const r = (b.pd || []).filter(x => pm()[x.p]).slice(0, 4);
    if(r.length < 2) return '';
    const sturm = b.pos === 'atk', hl = new Set(b.hl || []);
    const max = Math.max(1, ...r.map(x => Number(x.t) || 0)), min = Math.min(...r.map(x => Number(x.t) || 0));
    const gr = x => Math.round(22 + 10 * ((Number(x.t) || 0) - min) / Math.max(1, max - min));
    const XS = sturm ? 78 : 22, xs = [XS].concat([0, 1, 2].map(i => sturm ? 56 - i * 20 : 44 + i * 20));
    const ys = [50, 30, 70, 30];
    const feld = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<rect class="ff-fd-r" x="1" y="2" width="98" height="96" rx="6"/>`
      + (sturm ? `<rect class="ff-fd-t" x="95" y="34" width="4" height="32"/><path class="ff-fd-r" d="M1 30A20 20 0 0 1 1 70"/>`
        : `<rect class="ff-fd-t" x="1" y="34" width="4" height="32"/><path class="ff-fd-r" d="M99 30A20 20 0 0 0 99 70"/>`)
      + `<line class="ff-fd-s" x1="${XS}" x2="${XS}" y1="0" y2="100"/></svg>`;
    const fig = (x, i) => `<span class="ff-fd-p${i ? '' : ' eins'}${hl.has(x.p) ? ' hl' : ''}" style="left:${xs[i]}%;top:${ys[i]}%">`
      + `<span class="ff-av" style="--av:${i ? gr(x) : 34}px">${chip(x.p)}</span>${_ffNm(x.p)}</span>`;
    return `<div class="ff-hz-k ff-po-k ff-fd-k">${svgI(sturm ? 'bolt' : 'shield')}<b>${sturm ? 'Sturm' : 'Abwehr'}</b><small>Wert der Rangliste</small></div>`
      + `<div class="ff-fd${sturm ? ' st' : ''}">${feld}${r.map(fig).join('')}</div>`;
  };

  // ── Die Rangliste der Duos: drei Ringe ─────────────────────────────
  // Je Duo seine beiden Gesichter im Ring seiner Siegquote, in der Folge
  // der Liste; das gemeinte in der Farbe der Karte. Ein Duo hat keinen
  // Rang und kein Wappen [allgemein]: kein Sockel, keine Platzziffer.
  const duoringe = b => {
    const r = (b.pd || []).filter(x => pm()[x[0]] && pm()[x[1]]).slice(0, 3);
    if(!r.length) return '';
    const U = 2 * Math.PI * 25;
    return `<div class="ff-dg">` + r.map((x, i) => { const q = x[2] / Math.max(1, x[3]), key = paarKey(x[0], x[1]);
      return `<span class="ff-dg-d${key === b.hl ? ' hl' : ''}" style="--k:${i}"><span class="ff-dg-r"><svg viewBox="0 0 60 60" aria-hidden="true">`
        + `<circle class="ff-dg-t" cx="30" cy="30" r="25"/><circle class="ff-dg-f" cx="30" cy="30" r="25" stroke-dasharray="${(U * q).toFixed(1)} ${U.toFixed(1)}" transform="rotate(-90 30 30)"/></svg>`
        + `<span class="sp-chips">${chip(x[0])}${chip(x[1])}</span></span>`
        + `<span class="ff-nms">${_ffNm(x[0])}${_ffNm(x[1])}</span><b class="num">${Math.round(q * 100)} %</b></span>`; }).join('') + `</div>`;
  };

  // ── Ein Duo in Serie: die Kette zwischen zwei Gesichtern ───────────
  // Jeder gemeinsame Sieg ein Glied; gestrichelt bis zur besten Serie der
  // beiden, der Strich die längste eines anderen Duos — wie die Serie
  // eines Spielers, aber als Kette, die die beiden verbindet.
  const kette = b => {
    if(!pm()[b.a] || !pm()[b.b]) return '';
    const n = b.n | 0, best = b.best | 0, liga = b.liga | 0, len = Math.min(24, Math.max(n, best, liga, 2));
    const glieder = Array.from({length:len}, (_, i) => { const k = i < n ? 'w' : i < best ? 'ziel' : 'leer', x = 6 + i * 9;
      return i % 2 ? `<rect class="ff-kt-g ${k}" x="${x - 4.5}" y="5.5" width="9" height="5" rx="2.5"/>`
        : `<rect class="ff-kt-g ${k}" x="${x - 6}" y="3" width="12" height="10" rx="5"/>`; }).join('')
      + (liga > n && liga <= len ? `<line class="ff-kt-l" x1="${(6 + (liga - 1) * 9 + 6).toFixed(1)}" x2="${(6 + (liga - 1) * 9 + 6).toFixed(1)}" y1="0" y2="16"/>` : '');
    return `<div class="ff-kt"><span class="ff-kt-p">${gesicht(b.a, 30)}${_ffNm(b.a)}</span>`
      + `<svg viewBox="0 0 ${len * 9 + 3} 16" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${glieder}</svg>`
      + `<span class="ff-kt-p">${gesicht(b.b, 30)}${_ffNm(b.b)}</span></div>`
      + `<div class="ff-leg"><span class="g">seit dem ${esc(b.seit || '')}</span>`
      + (best > n ? `<span class="z">beste der beiden ${best}</span>` : '')
      + (liga > n ? `<span class="l">längste eines Duos ${liga}</span>` : '') + `</div>`;
  };

  // ── Ein neues Duo: das Netz der beiden ─────────────────────────────
  // Die Linie zwischen den beiden in der Farbe der Karte, dahinter je die
  // drei Partner, mit denen jeder vorher am häufigsten stand, die Linie so
  // stark wie die gemeinsamen Partien: so sieht man, dass die Verbindung
  // neu ist. Dasselbe Bild wie in der Padel-Liga [§C27].
  const duonetz = b => {
    if(!pm()[b.a] || !pm()[b.b]) return '';
    const W = 260, H = 96, A = [98, 46], B = [162, 46], f = x => x.toFixed(1);
    const max = Math.max(1, ...[].concat(b.pa || [], b.pb || []).map(x => x[1] | 0));
    const pc = (x, y) => `left:${(x / W * 100).toFixed(2)}%;top:${(y / H * 100).toFixed(2)}%`;
    const kreis = (l, o, links) => (l || []).filter(x => pm()[x[0]]).slice(0, 3).map((x, k, all) => {
      const t = all.length === 1 ? 0 : (k / (all.length - 1) - .5) * 1.7;
      return {x:o[0] + (links ? -1 : 1) * 64 * Math.cos(t), y:o[1] + 40 * Math.sin(t), id:x[0], d:(1 + 2.5 * (x[1] | 0) / max).toFixed(1), o};
    });
    const pk = kreis(b.pa, A, true).concat(kreis(b.pb, B, false));
    return `<div class="ff-nz"><svg viewBox="0 0 ${W} ${H}" aria-hidden="true">`
      + pk.map(q => `<path class="ff-nz-alt" d="M${f(q.o[0])} ${f(q.o[1])}L${f(q.x)} ${f(q.y)}" style="stroke-width:${q.d}"/>`).join('')
      + `<path class="ff-nz-gl" d="M${A[0]} ${A[1]}L${B[0]} ${B[1]}"/><path class="ff-nz-l" d="M${A[0]} ${A[1]}L${B[0]} ${B[1]}"/></svg>`
      + pk.map(q => `<span class="ff-nz-o" data-pid="${esc(q.id)}" style="${pc(q.x, q.y)}">${_ffChip(q.id)}</span>`).join('')
      + [[b.a, A], [b.b, B]].map(([id, o]) => `<span class="ff-nz-p" data-pid="${esc(id)}" style="${pc(o[0], o[1])}">${rcpAvHtml(id, 32, {})}</span>`).join('')
      + `</div><div class="ff-nz-n">${_ffNm(b.a)}<i>und</i>${_ffNm(b.b)}</div>`;
  };

  // ── Das Tempo der Liga: ein Tacho der Partien je Spieltag ──────────
  // Der Bogen reicht vom langsamsten bis knapp über den schnellsten Monat
  // im Bild; die Nadel steht beim laufenden, die Punkte am Rand sind die
  // Monate davor, der schnellste davon mit seinem Namen. Dasselbe Bild wie
  // in der Padel-Liga [§C27]; `tacho` ist hier der Rekord in Reichweite
  // gespeicherter Karten und behält seinen Namen.
  const tempo = b => {
    const mon = (b.mon || []).filter(x => x && x[0]);
    if(mon.length < 2) return '';
    const MON = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const hl = Math.max(0, Math.min(mon.length - 1, b.hl | 0)), v = mon.map(x => (x[1] | 0) / 10);
    const lo = Math.max(0, Math.floor(Math.min(...v) * .8)), hi = Math.ceil(Math.max(...v) * 1.1 + .01);
    const CX = 100, CY = 92, R = 74, f = x => x.toFixed(1);
    const P = (val, rr) => { const t = Math.max(0, Math.min(1, (val - lo) / Math.max(.1, hi - lo)));
      return [CX - rr * Math.cos(Math.PI * t), CY - rr * Math.sin(Math.PI * t)]; };
    const bog = (a, z) => { const [x0, y0] = P(a, R), [x1, y1] = P(z, R); return `M${f(x0)} ${f(y0)}A${R} ${R} 0 0 1 ${f(x1)} ${f(y1)}`; };
    const vor = v.map((x, i) => [x, i]).filter(([, i]) => i !== hl);
    const schnell = vor.slice().sort((a, c) => c[0] - a[0])[0];
    const [ex, ey] = P(v[hl], R), [sx, sy] = schnell ? P(schnell[0], R + 19) : [0, 0];
    return `<div class="ff-tm"><svg viewBox="0 0 200 104" aria-hidden="true">`
      + `<path class="ff-tm-h" d="${bog(lo, hi)}"/><path class="ff-tm-v" d="${bog(lo, v[hl])}"/>`
      + vor.map(([x]) => { const [px, py] = P(x, R + 7); return `<circle class="ff-tm-o" cx="${f(px)}" cy="${f(py)}" r="2.2"/>`; }).join('')
      + `<circle class="ff-tm-e" cx="${f(ex)}" cy="${f(ey)}" r="6"/></svg>`
      + (schnell ? `<span class="ff-tm-m" style="left:${f(sx / 2)}%;top:${f(sy / 104 * 100)}%">${esc(MON[Number(mon[schnell[1]][0].slice(5, 7)) - 1] || '')}</span>` : '')
      + `<span class="ff-tm-z"><b class="num">${esc(komma(v[hl], 1))}</b><small>Partien je Spieltag</small></span></div>`;
  };

  // ── Das Rennen um das Team der Saison: der Verlauf des Monats ──────
  // Je Duo seine Elo zusammen nach jedem Spieltag, an dem es spielte, als
  // Kurve über die Tage des Monats; das gemeinte in der Farbe der Karte,
  // die übrigen in Metall, das dritte gestrichelt. Darunter die Duos mit
  // dem Stand von heute in derselben Linie.
  const teamrennen = b => {
    const z = (b.z || []).filter(x => pm()[x[0]] && pm()[x[1]]);
    if(!z.length) return '';
    const tage = Math.max(2, b.tag | 0);
    const alle = z.flatMap(x => (x[4] || []).map(e => e[1])).concat([0]);
    const lo = Math.min(...alle), hi = Math.max(1, ...alle);
    const X = d => 2 + (d - 1) / (tage - 1) * 96, Y = e => 92 - (e - lo) / Math.max(1, hi - lo) * 84;
    const andere = z.filter(x => paarKey(x[0], x[1]) !== b.hl);
    const art = x => paarKey(x[0], x[1]) === b.hl ? 'hl' : andere.indexOf(x) ? 'm2' : 'm1';
    // Glatt von Spieltag zu Spieltag [`glattPfad`], vom ersten Tag des
    // Monats bis heute. Als Treppe las sich jeder Spieltag als Sprung und
    // jede Pause als Kante. Spielte das Duo am ersten, beginnt die Linie
    // dort mit seinem Stand statt senkrecht von null.
    const linie = x => { const l = x[4] || [];
      const pts = (l.length && l[0][0] <= 1 ? [] : [[X(1), Y(0)]]).concat(l.map(e => [X(e[0]), Y(e[1])]));
      const z = l.length ? l[l.length - 1][1] : 0;
      if(!l.length || l[l.length - 1][0] < tage) pts.push([X(tage), Y(z)]);
      return `<path class="ff-tr-l ${art(x)}" d="${glattPfad(pts)}"/>`; };
    const svg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line class="ff-tr-0" x1="0" x2="100" y1="${Y(0).toFixed(1)}" y2="${Y(0).toFixed(1)}"/>`
      + andere.concat(z.filter(x => andere.indexOf(x) < 0)).map(linie).join('') + `</svg>`;
    return `<div class="ff-tr">${svg}</div>`
      + z.map((x, i) => `<div class="ff-tr-z ${art(x)}" style="--k:${i}"><i class="ff-tr-m"></i><span class="sp-chips">${chip(x[0])}${chip(x[1])}</span>`
        + `<span class="ff-nms ff-und">${_ffNm(x[0])}${_ffNm(x[1])}</span><b class="num">${esc(vz(x[2]))}</b></div>`).join('')
      + `<div class="ff-leg"><span>Elo zusammen im Monat</span></div>`;
  };

  // ── Woher das Prestige kam: die Bahn der Laufbahn ──────────────────
  // Dieselbe Bahn wie in der Laufbahn eines Rückblicks [§C27]: je Spieler
  // die Stücke aus Auszeichnungen, Monatschroniken und Rekorden in ihren
  // Farben, rechts der Null, was dazukam, links, was verloren ging, und
  // daneben der Zuwachs. Die Legende ohne Summen: sie wären die Summe der
  // drei Zeilen, nicht die der Liga.
  const quellen = b => {
    const z = (b.z || []).filter(x => pm()[x[0]]);
    if(!z.length) return '';
    return rcpLaufbahnHtml(z.map(x => ({pid:x[0], delta:x[1] | 0,
      teile:{auszeichnung:x[2] | 0, monat:x[3] | 0, rekord:x[4] | 0}})), {summe:false});
  };

  // ── Das Tempo der Laufbahn: Siege über die ersten N Partien ────────
  // Die Form der Steigung [§C27]: links die Zeichnung, rechts die Namen in
  // der Folge der Siege nach N, jeder mit einer feinen Linie zum Ende seiner
  // Kurve. Die Kurven beginnen bei null und enden bei N; wer steiler läuft,
  // sammelt schneller. Die Zahl rechts sind die Siege nach N, auch die des
  // Genannten, denn der Titel nennt nur den Rang.
  // Die Achse trägt keine Beschriftung: „200 Partien" unter den Kurven
  // wiederholte die Zahl des Titels [§C33].
  const tempolauf = b => {
    const r = (b.z || []).filter(x => pm()[x[0]] && (x[2] || []).length > 1);
    if(r.length < 2) return '';
    const hi = Math.max(1, ...r.map(x => x[1]));
    const XL = 8, XR = 40, Y = w => 10 + (1 - w / hi) * 80;
    const pfad = v => glattPfad(v.map((w, k) => [XL + k / (v.length - 1) * (XR - XL), Y(w)]));
    const folge = r.slice().sort((a, c) => c[1] - a[1] || (a[0] === b.hl ? -1 : 1));
    const slot = i => 14 + i * 72 / Math.max(1, folge.length - 1);
    const hl = x => x[0] === b.hl ? ' hl' : '';
    // Der Genannte zuletzt: seine Kurve liegt über den anderen.
    const linien = r.slice().sort((a, c) => (a[0] === b.hl) - (c[0] === b.hl))
      .map(x => `<path class="ff-sg-l ff-tp-l${hl(x)}" d="${pfad(x[2])}"/>`).join('')
      + folge.map((x, i) => `<line class="ff-sg-v${hl(x)}" x1="${XR}" y1="${Y(x[1]).toFixed(1)}" x2="45" y2="${slot(i).toFixed(1)}"/>`).join('');
    const punkte = r.map(x => `<i class="ff-sg-p j${hl(x)}" style="left:${XR}%;top:${pc(Y(x[1]))}"></i>`).join('');
    return `<div class="ff-sg ff-tp"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="ff-sg-a" x1="${XL}" x2="${XL}" y1="6" y2="94"/><line class="ff-sg-a" x1="${XR}" x2="${XR}" y1="6" y2="94"/>`
      + `<line class="ff-sg-h" x1="${XL}" x2="${XR}" y1="90" y2="90"/>${linien}</svg>${punkte}`
      + folge.map((x, i) => `<span class="ff-sg-n${hl(x)}" style="top:${pc(slot(i))}">${chip(x[0])}${_ffNm(x[0])}<b class="num">${zahl(x[1])}</b></span>`).join('')
      + `</div>`;
  };

  // ── Der Weg durch die Leiter: das Prestige seit der ersten Partie ──
  // Die Fläche ist das Prestige von der ersten Partie bis heute, die
  // waagrechten Linien sind die Stufen der Leiter mit ihrem Zeichen [§C30],
  // die oberste gestrichelt, wenn sie noch vor dem Spieler liegt. Das
  // Gesicht sitzt am Ende der Kurve; links unten der erste Tag, rechts
  // heute.
  const weg = b => {
    const v = (b.v || []).map(Number), st = (b.st || []).slice().sort((x, y) => x[1] - y[1]);
    if(!pm()[b.p] || v.length < 3 || !st.length) return '';
    const n = v.length - 1, ende = v[n];
    const top = Math.max(1, ...v, st[st.length - 1][1]) * 1.06;
    const X = i => 2 + i / n * 90, Y = p => 94 - p / top * 86;
    const d = glattPfad(v.map((p, i) => [X(i), Y(p)]));
    const rang = (getPlayerRank(b.p) || {}).label;
    const zeichen = s => { try { return insigniumStufeSvg(s[0], rang, 0, {bild:true}) || ''; } catch(e){ return ''; } };
    const stufen = st.filter(s => s[1] > 0);
    const ziel = s => s[1] > ende;
    return `<div class="ff-wg"><div class="ff-wg-f"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + stufen.map(s => `<line class="ff-wg-s${ziel(s) ? ' ziel' : ''}" x1="0" x2="100" y1="${Y(s[1]).toFixed(1)}" y2="${Y(s[1]).toFixed(1)}"/>`).join('')
      + `<path class="ff-wg-fl" d="${d}L${X(n).toFixed(1)} 94L${X(0).toFixed(1)} 94Z"/><path class="ff-wg-l" d="${d}"/></svg>`
      + stufen.map(s => `<span class="ff-wg-t${ziel(s) ? ' ziel' : ''}" style="top:${pc(Y(s[1]))}">${zeichen(s)}<small>${esc(s[2])}</small></span>`).join('')
      + `<span class="ff-wg-p" style="left:${pc(X(n))};top:${pc(Y(ende))}">${chip(b.p)}</span></div>`
      + `<div class="ff-wg-x"><span>${esc(b.ab || '')}</span>${_ffNm(b.p)}<span>heute</span></div></div>`;
  };

  // ── Die knappen Partien: zwei Anzeigetafeln ────────────────────────
  // Links die knappen Partien, rechts die übrigen, je die Bilanz und
  // darunter die Quote als Balken; die knappen in der Farbe der Karte,
  // nach unten rot (`.ff.neg`). Dasselbe Bild wie in der Padel-Liga.
  const anzeige = b => {
    if(!pm()[b.p] || !(b.kn > 0) || !(b.on > 0)) return '';
    const tafel = (wort, w, n, hl) => { const q = Math.round((w | 0) / (n | 0) * 100);
      return `<span class="ff-az-t${hl ? ' hl' : ''}"><small>${wort}</small><b class="num">${w | 0}<em>:</em>${(n | 0) - (w | 0)}</b>`
        + `<span class="ff-bar"><i style="width:${q}%"></i></span></span>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${chip(b.p)}${_ffNm(b.p)}</span></div>`
      + `<div class="ff-az">${tafel('knapp', b.kw, b.kn, true)}${tafel('übrige', b.ow, b.on, false)}</div>`;
  };

  // ── Die knappen der dreißig Tage: Balken und Kacheln ────────────────
  // Oben der Anteil der knappen an allen Siegen der dreißig Tage (nach
  // unten an allen Niederlagen), der Strich der Anteil knapper Partien in
  // der Liga: so vergleicht das Bild selbst. Darunter die knappen
  // Ergebnisse als Kacheln mit ihrem Tag. Zuerst stand je Sieg ein Feld da,
  // wie in der Serie — bei 45 Siegen in dreißig Tagen eine Reihe, die
  // niemand mehr zählt.
  const knappreihe = b => {
    const n = b.n | 0, k = b.k | 0;
    if(!pm()[b.p] || !(n > 0)) return '';
    const q = Math.min(100, k / n * 100), liga = Math.min(100, Math.max(0, b.liga | 0));
    return `<div class="ff-se-k">${gesicht(b.p, 30)}${_ffNm(b.p)}</div>`
      + `<div class="ff-kr-bar"><i style="width:${q.toFixed(1)}%"></i><b style="left:${liga}%"></b></div>`
      + `<div class="ff-kr">${(b.kn || []).map((x, i) => `<span style="--k:${i}"><b class="num">${esc(x[1] || '')}</b><small class="num">${esc(x[0] || '')}</small></span>`).join('')}</div>`
      + `<div class="ff-leg"><span class="g">${b.neg ? 'knappe Niederlagen' : 'knappe Siege'}</span><span class="l">Anteil in der Liga</span></div>`;
  };

  // ── Die Stelle im Spieltag: vier Punkte auf der Höhe ihrer Quote ───
  // Von der ersten Partie bis zur vierten und späteren von links nach rechts,
  // verbunden wie ein Tag, der Strich die Quote insgesamt. Die Zahl steht
  // im Punkt, der gemeinte ist hell. Die Höhe reicht nur über den Bereich
  // der vier Quoten: zwischen null und hundert lägen sie auf einer Linie.
  const tageslauf = b => {
    const z = (b.z || []).map(x => x[0] ? x[1] / x[0] * 100 : 0);
    if(!pmap()[b.p] || z.length < 4) return '';
    const alle = z.concat(b.q | 0), mitte = (Math.min(...alle) + Math.max(...alle)) / 2, halb = Math.max(10, (Math.max(...alle) - Math.min(...alle)) / 2);
    const X = i => 12.5 + i * 25, Y = v => 50 - (v - mitte) / halb * 30, f = v => v.toFixed(1);
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote</small></div>`
      + `<div class="ff-tl"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<line class="ff-tl-q" x1="0" x2="100" y1="${f(Y(b.q | 0))}" y2="${f(Y(b.q | 0))}"/><path class="ff-tl-l" d="${glattPfad(z.map((v, i) => [X(i), Y(v)]))}"/></svg>`
      + z.map((v, i) => `<b class="num${i === b.hl ? ' hl' : ''}" style="left:${X(i)}%;top:${f(Y(v))}%;--k:${i}">${Math.round(v)}<i>%</i></b>`).join('') + `</div>`
      + `<div class="ff-tl-x">${['1. Partie', '2.', '3.', 'ab der 4.'].map((t, i) => `<small${i === b.hl ? ' class="hl"' : ''}>${t}</small>`).join('')}</div>`
      + `<div class="ff-gl"><span class="r">insgesamt ${b.q | 0} %</span></div>`;
  };

  // ── Die Wochentage: je Tag eine Säule ──────────────────────────────
  // Nur die Tage, an denen die Liga spielt. Die Säule steht in ihrer
  // Bahn von null bis hundert, die Quote darüber; ein Tag ohne Partie
  // bleibt leer.
  const wochentage = b => {
    const z = b.z || [], TAGE = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
    if(!pmap()[b.p] || !z.length) return '';
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote in %</small></div>`
      + `<div class="ff-wt">${z.map((x, i) => { const q = x[1] ? Math.round(x[2] / x[1] * 100) : null;
        return `<span class="${x[0] === b.hl ? 'hl' : q == null ? 'leer' : ''}" style="--k:${i}"><b class="num">${q == null ? '–' : q}</b><i><u style="height:${q || 0}%"></u></i><small>${TAGE[x[0]]}</small></span>`; }).join('')}</div>`;
  };

  // ── Nach Niederlagen und nach Siegen: je zehn Punkte ───────────────
  // So viele von zehn nächsten Partien wurden gewonnen. Zehn Punkte liest
  // man als Menge, und beide Zeilen stehen untereinander.
  const zehner = b => {
    if(!pmap()[b.p] || !b.n || !b.s || !b.n[0] || !b.s[0]) return '';
    const zeile = (wort, z, art, hl) => { const q = z[1] / z[0], voll = Math.round(q * 10);
      return `<div class="ff-zr-z ${art}${hl ? ' hl' : ''}"><small>${wort}</small><span>${Array.from({length:10}, (_, i) => `<i${i < voll ? ' class="w"' : ''} style="--k:${i}"></i>`).join('')}</span><b class="num">${Math.round(q * 100)} %</b></div>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>gewinnt danach</small></div>`
      + `<div class="ff-zr">${zeile('nach Niederlagen', b.n, 'n', b.hl === 0)}${zeile('nach Siegen', b.s, 's', b.hl === 1)}</div>`;
  };

  // ── Die Partner auf einer Skala ────────────────────────────────────
  // Über der Linie die beiden Genannten mit Name und Quote, darunter die
  // übrigen Partner an ihrer Stelle, in Reihen, damit sich keine zwei
  // Gesichter verdecken. Die Skala reicht vom schwächsten zum besten.
  const skala = b => {
    const pm = pmap(), z = (b.z || []).filter(x => pm[x[0]]).map(x => ({id:x[0], q:x[1] ? x[2] / x[1] * 100 : 0}));
    const A = z.find(x => x.id === b.a), B = z.find(x => x.id === b.b);
    if(!pm[b.p] || !A || !B) return '';
    const lo = Math.min(...z.map(x => x.q)), hi = Math.max(...z.map(x => x.q)), X = q => 6 + (q - lo) / Math.max(1, hi - lo) * 88;
    const reihen = [];
    const unten = z.filter(x => x !== A && x !== B).sort((x, y) => x.q - y.q).map(x => { const p = X(x.q);
      let r = reihen.findIndex(e => p - e >= 10); if(r < 0) r = reihen.length;
      reihen[r] = p; return {id:x.id, p, r}; });
    const oben = x => { const p = X(x.q), seite = p > 70 ? 're' : p < 30 ? 'li' : '';
      return `<span class="ff-qs-o hl ${seite}" style="left:${p.toFixed(1)}%" data-pid="${esc(x.id)}">${_ffNm(x.id)}<b class="num">${Math.round(x.q)} %</b>${rcpAvHtml(x.id, 28, {})}</span>`; };
    return `<div class="ff-kopf"><span class="ff-kopf-p" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 24, {})}${_ffNm(b.p)}</span><small>Siegquote je Partner</small></div>`
      + `<div class="ff-qs" style="--r:${reihen.length}">${oben(B)}${oben(A)}<i class="ff-qs-l"></i>`
      + unten.map(x => `<span class="ff-qs-u" style="left:${x.p.toFixed(1)}%;--i:${x.r}" data-pid="${esc(x.id)}">${rcpAvHtml(x.id, 22, {})}</span>`).join('') + `</div>`;
  };

  // ── Die Achterbahn: die Elo von Spieltag zu Spieltag ───────────────
  // Eine Bahn auf Stützen, eine je Spieltag, das Gesicht im Wagen am Ende.
  // Der beste und der schwächste Tag tragen ihre Elo; die Bahn beginnt bei
  // null, weil die Elo jeden Monat neu beginnt und die Tage zählen.
  const achterbahn = b => {
    const t = (b.t || []).filter(x => x && x.length > 1);
    if(!pmap()[b.p] || t.length < 3) return '';
    const v = t.reduce((l, x) => l.concat(l[l.length - 1] + Number(x[1])), [0]), n = v.length - 1;
    const lo = Math.min(...v), hi = Math.max(...v), X = i => 3 + i / n * 88, Y = w => 68 - (w - lo) / Math.max(1, hi - lo) * 48, f = w => w.toFixed(1);
    const gut = t.reduce((k, x, i) => x[1] > t[k][1] ? i : k, 0), schwach = t.reduce((k, x, i) => x[1] < t[k][1] ? i : k, 0);
    const d = glattPfad(v.map((w, i) => [X(i), Y(w)]));
    // Auf dem Weg hinauf steht die Zahl über der Bahn, hinunter darunter:
    // an zwei Tagen hintereinander verdeckten sie sich, und am letzten Tag
    // stand sie hinter dem Gesicht.
    const tag = (i, kl) => t[i][1] ? `<b class="num ${kl}" style="left:${f(Math.max(9, Math.min(78, (X(i) + X(i + 1)) / 2)))}%;top:${f((Y(v[i]) + Y(v[i + 1])) / 2)}%">${t[i][1] > 0 ? '+' : '−'}${Math.abs(t[i][1])}</b>` : '';
    return `<div class="ff-ac"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + v.map((w, i) => `<line class="ff-ac-s" x1="${f(X(i))}" x2="${f(X(i))}" y1="${f(Y(w))}" y2="94"/>`).join('')
      + `<line class="ff-ac-b" x1="0" x2="100" y1="94" y2="94"/><path class="ff-ac-u" d="${d}"/><path class="ff-ac-l" d="${d}"/></svg>`
      + tag(gut, 'auf') + tag(schwach, 'ab') + `<span class="ff-ac-p hl" style="left:${f(X(n))}%;top:${f(Y(v[n]))}%" data-pid="${esc(b.p)}">${rcpAvHtml(b.p, 26, {})}</span></div>`
      + `<div class="ff-ac-x"><small>${esc(t[0][0])}</small>${_ffNm(b.p)}<small>${esc(t[t.length - 1][0])}</small></div>`;
  };

  // ── Der Abstand vorn: dieser Monat gegen die Monate davor ──────────
  // Je Monat hängen Zweiter und Dritter so tief unter dem Ersten, wie ihnen
  // am selben Tag Elo fehlten; die Monate davor als Punkte, der laufende mit
  // den Gesichtern. Die Zahl darunter ist der Abstand, um den es geht: bis
  // zum Dritten, wenn es eng ist, bis zum Zweiten, wenn einer weit vorn ist.
  // Eng stehen die Gesichter als Stufen nebeneinander, sonst verdeckten sie
  // sich.
  const abstand = b => {
    const mon = (b.mon || []).filter(x => x && x[0]), pm = pmap(), hl = (b.hl || []).filter(id => pm[id]);
    if(mon.length < 2 || hl.length < 3) return '';
    const KURZ = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'], jahr = String(mon[mon.length - 1][0]).slice(0, 4);
    const max = Math.max(1, ...mon.map(x => x[2])), Y = e => (e / max * 100).toFixed(1), eng = b.art === 'eng';
    const name = k => (KURZ[Number(String(k).slice(5, 7)) - 1] || '') + (String(k).slice(0, 4) === jahr ? '' : ' ' + String(k).slice(2, 4));
    return `<div class="ff-eg" style="--n:${mon.length - 1}">${mon.map((x, i) => { const jetzt = i === mon.length - 1, ab = [0, x[1], x[2]];
        return `<span class="ff-eg-m${jetzt ? ' jetzt' : ''}" style="--k:${i}"><span class="ff-eg-f"><u style="height:${Y(eng ? x[2] : x[1])}%"></u>`
          + ab.map((e, k) => jetzt ? `<span class="ff-eg-p${eng || !k ? ' hl' : ''}" style="top:${Y(e)}%;--x:${eng ? k - 1 : k >> 1}" data-pid="${esc(hl[k])}">${rcpAvHtml(hl[k], 24, {})}</span>` : `<i class="p${k + 1}" style="top:${Y(e)}%"></i>`).join('')
          + `</span><b class="num">${eng ? x[2] : x[1]}</b><small>${esc(name(x[0]))}</small></span>`; }).join('')}</div>`
      + `<div class="ff-gl"><span class="u">Elo vom Ersten zum ${eng ? 'Dritten' : 'Zweiten'}</span><span class="ff-eg-n">${(eng ? hl : hl.slice(0, 2)).map(id => _ffNm(id)).join(', ')}</span></div>`;
  };

  // ── Die Ergebnisse der Liga: ein Hügel von 10:0 bis 10:9 ───────────
  // Wie oft jedes Ergebnis vorkam, als eine Kurve; das gemeinte trägt den
  // Punkt und steht unten hell. Ohne Zahlen: die Höhe sagt, was öfter ist.
  const huegel = b => {
    const e = b.e || [], je = e.map(x => x[1] | 0), n = je.length, hl = b.hl || [];
    if(!n) return '';
    const max = Math.max(1, ...je), f = v => v.toFixed(1);
    const X = i => 50 / n + i * 100 / n, Y = v => 92 - v / max * 76, d = glattPfad(je.map((v, i) => [X(i), Y(v)]));
    return `<div class="ff-hg"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">`
      + `<path class="ff-hg-f" d="${d}L${f(X(n - 1))} 100L${f(X(0))} 100Z"/><path class="ff-hg-l" d="${d}"/>`
      + hl.map(i => `<line class="ff-hg-s" x1="${f(X(i))}" x2="${f(X(i))}" y1="${f(Y(je[i] | 0))}" y2="100"/>`).join('') + `</svg>`
      + je.map((v, i) => `<i class="${hl.includes(i) ? 'hl' : ''}" style="left:${f(X(i))}%;top:${f(Y(v))}%;--k:${i}"></i>`).join('') + `</div>`
      + `<div class="ff-hg-x">${e.map((x, i) => `<small class="num${hl.includes(i) ? ' hl' : ''}">${esc(x[0])}</small>`).join('')}</div>`;
  };

  // ── Vier Wochen als Kalender: ein Punkt je Spieltag ────────────────
  // Die Spalten sind die Wochentage, beginnend mit dem des ersten Tages;
  // der Punkt wächst mit der Zahl der Partien. Der Wochentag des Titels ist
  // hell, der letzte Tag des Kalenders umrandet.
  const wochen = b => {
    const v = (b.v || []).map(x => x | 0), TAGE = KAL_WT;
    if(v.length !== 28) return '';
    const max = Math.max(1, ...v), hl = b.hl == null ? -1 : b.hl | 0;
    return `<div class="ff-wo">${v.slice(0, 7).map((_, i) => `<small class="${i === hl ? 'hl' : ''}">${TAGE[((b.w | 0) + i) % 7]}</small>`).join('')}`
      + v.map((n, i) => `<span class="${i % 7 === hl ? 'hl' : ''}${i === 27 ? ' ende' : ''}">${n ? `<i style="--g:${(.42 + .58 * n / max).toFixed(2)};--k:${i % 7 + (i / 7 | 0)}"></i>` : ''}</span>`).join('') + `</div>`
      + `<div class="ff-wo-x"><small class="num">${esc(b.von || '')}</small><small>größer heißt mehr Partien</small><small class="num">${esc(b.bis || '')}</small></div>`;
  };

  // ── Wer schon mit wem: das Dreieck aller Duos ──────────────────────
  // Je zwei Spieler ein Feld. Das Gesicht steht am Ende seiner Zeile und
  // über seiner Spalte, sein Name daneben im freien Dreieck. Je heller das
  // Feld, desto öfter spielten die zwei zusammen; ein leeres ist umrandet.
  const paarfeld = b => {
    const pm = pmap(), p = b.p || [], n = p.length, v = (b.v || []).map(x => x | 0);
    if(n < 3 || p.some(id => !pm[id]) || v.length < n * (n - 1) / 2) return '';
    const max = Math.max(1, ...v); let k = 0;
    return `<div class="ff-pf" style="--n:${n}">${p.map((id, i) => `<div class="ff-pf-z">`
      + Array.from({length:i}, () => { const x = v[k++]; return `<i class="${x ? 'w' : ''}" style="--o:${x ? (.28 + .72 * Math.sqrt(x / max)).toFixed(2) : 0};--k:${i}"></i>`; }).join('')
      + `<span class="ff-pf-p" data-pid="${esc(id)}">${rcpAvHtml(id, 16, {})}${_ffNm(id)}</span></div>`).join('')}</div>`;
  };

  // ── Wer dabei war: je Spieltag ein Feld ────────────────────────────
  // Die ersten vier nach ihrer Zahl, der jüngste Spieltag rechts.
  const dabei = b => {
    const pm = pmap(), r = (b.r || []).filter(x => pm[x[0]] && (x[1] || []).length);
    if(!r.length) return '';
    return `<div class="ff-da">${r.map((x, i) => `<div class="ff-da-z${i ? '' : ' hl'}"><span class="ff-kopf-p" data-pid="${esc(x[0])}">${rcpAvHtml(x[0], 24, {})}${_ffNm(x[0])}</span>`
      + `<span class="ff-da-t">${x[1].map((w, k) => `<i class="${w ? 'w' : ''}" style="--k:${k + i}"></i>`).join('')}</span></div>`).join('')}</div>`
      + `<div class="ff-wo-x"><small></small><small>die letzten ${r[0][1].length} Spieltage</small></div>`;
  };

  return {
    tageslauf, wochentage, zehner, skala, achterbahn, abstand, huegel, wochen, paarfeld, dabei,
    anzeige, knappreihe, steigung, strecke, insleiter, stapel, berge, tacho, kalender, stange, duoringe, kette, teamrennen, duonetz, tempo,
    rennen:_ffRennen, podest:_ffPodest, sammlung:_ffSammlung, sterne:_ffSterne, zahl:_ffZahl, duell:_ffDuell, duo:_ffDuo, vitrine:_ffVitrine, medaille:_ffMedaille,
    stufe:_ffStufe, ziel:_ffZiel, rolle:_ffRolle, verteilung:_ffVerteilung, saeulen:_ffSaeulen,
    platz:_ffPlatz, tafel:_ffTafel, zaehler:_ffZaehler, lauf:_ffLauf, halbzeit:_ffHalbzeit,
    aufwind, erwartung, hantel, marke, chronik, chemie, landkarte, liga,
    tabelle, posv, karriere, aufholjagd, meister, leiter, ausbeute, serie, duoserie:serie, gipfel, saisons, vormonat, position,
    partnernetz, duopodest, duorennen, rivale, quellen, tempolauf, weg
  };
})();

// ── Die Familien der Bildformen [§C33] ─────────────────────────────────
// Formen, die gleich aussehen, gehören zu einer Familie; die Ziehung sperrt
// die Familie der Karte davor (28-news-ambient.js), und tests/ambient liest
// dieselbe Tafel. Alte Formen stehen dabei, weil gespeicherte Karten sie
// tragen.
const FF_FAMILIE = {
  aufwind:'kurve', teamrennen:'kurve', gipfel:'kurve',
  erwartung:'bahnen', halbzeit:'bahnen', hantel:'bahnen', ausbeute:'bahnen', duorennen:'bahnen', aufholjagd:'bahnen', leiter:'bahnen', ziel:'bahnen', rennen:'bahnen',
  karriere:'podest', position:'podest', vormonat:'podest', duopodest:'podest', podest:'podest',
  serie:'felder', duoserie:'felder', sammlung:'felder', lauf:'felder', duo:'felder',
  chronik:'matrix', tafel:'matrix',
  marke:'ring', duoringe:'ring',
  liga:'zeitleiste', zaehler:'zeitleiste', saeulen:'saeulen', verteilung:'saeulen',
  rivale:'tauziehen', duell:'tauziehen',
  chemie:'bogen', landkarte:'stangen', partnernetz:'netz', tabelle:'tabelle', posv:'plaetze', meister:'sterne', sterne:'sterne',
  saisons:'plaetze', platz:'plaetze', steigung:'steigung', tempolauf:'steigung', strecke:'strecke', quellen:'quellen', weg:'weg', insleiter:'leiter', stufe:'leiter',
  stapel:'stapel', vitrine:'stapel', berge:'berge', tacho:'tacho', kalender:'kalender', stange:'feld', kette:'kette', duonetz:'netz', tempo:'tacho', anzeige:'anzeige', knappreihe:'kacheln',
  tageslauf:'tageslauf', wochentage:'saeulen', zehner:'zehner', skala:'skala', achterbahn:'achterbahn', abstand:'abstand',
  huegel:'berge', wochen:'kalender', paarfeld:'matrix', dabei:'felder'};
