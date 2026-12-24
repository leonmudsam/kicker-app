// ─── §13.5 Anzeigen ──────────────────────────────────────────────────
// Eine Plakette. `hero` = die große Meister-Variante ganz oben auf der Tafel.
function _titlePlateHtml(a, opts){
  const o = opts || {};
  const t = chronikTon(a);
  const p = pmap()[a.pid];
  // Die Maße stehen in .tplate-w .av — im style-Attribut waren sie das
  // einzige, was man nicht im CSS fand, wenn die Plakette zu eng aussah.
  const av = p ? avHtml(p) : '';
  const zeig = a.titleId && !o.keinDetail;
  const cls = 'tplate' + (o.hero ? ' hero' : '') + (zeig || a.pid ? ' clickable' : '');
  // Die Klasse sagt, wie schwer der Eintrag zu holen war [§C39], und steht
  // deshalb auf der Plakette. Sie kommt aus dem Katalog von HEUTE und fehlt
  // still, wenn ein eingefrorener Monat eine Chronik zeigt, die es nicht mehr
  // gibt — eine Plakette ohne Klasse ist besser als eine mit falscher.
  const kl = _chronKlasse(a.titleId);
  return `<div class="${cls}" style="--tt:${t.c};--ttr:${t.rgb}"${
    kl ? ` data-kl="${esc(kl)}"` : ''}${
    zeig ? ` data-tdisz="${esc(a.titleId)}" data-tsid="${esc(o.sid || '')}"`
         : (a.pid ? ` data-tplayer="${esc(a.pid)}"` : '')}>
    <div class="tplate-ic">${svgI(a.ic)}</div>
    <div class="tplate-b">
      <div class="tplate-t">${esc(a.name)}${
        kl ? `<span class="tplate-kl">${esc(CHRONIK_KLASSE_NAME[kl])}</span>` : ''}</div>
      ${o.ohneName ? '' : `<div class="tplate-w">${av}<span>${esc(p ? p.name : '?')}</span></div>`}
      ${/* Mit einem Blatt dahinter der Kern des Belegs, das Blatt nennt
            ihn ganz; ohne (im Profil) der ganze [§C45]. */
        a.ev ? `<div class="tplate-e num">${esc(String(zeig ? belegKern(a.ev) : a.ev).replace(/(\d) %/g, '$1\u00a0%'))}</div>` : ''}
      ${/* Eine überschattete Chronik steht weiter in der Tafel [§C39], und
            ohne diese Zeile sähe sie aus wie eine, die zählt. */
        o.schatten ? `<div class="tplate-e">überschattet von „${esc(o.schatten.name)}“</div>` : ''}
    </div>
    ${o.prestige ? `<div class="tplate-p num">+${o.prestige}<small>Prestige</small></div>` : ''}
  </div>`;
}

// Die Stufe einer Monatschronik, oder leer. Ein eingefrorener Monat kann
// eine Chronik zeigen, die der Katalog nicht mehr kennt [§13.3a].
function _chronKlasse(tid){ return tid ? chronikStufe(tid) : ''; }

// Klasse, Art und Prestige einer Monatschronik als Zahlenreihe — dasselbe
// Bauteil wie in den Rückblicken [§C27]. Eine vierte Kachel nannte die
// Seltenheit der Schwelle („1 von 650"): eine Rechnung über die Verteilung,
// die niemand nachprüfen konnte, und mit vier Kacheln lief „legendär" aus
// seiner Zelle. Die drei stehen gleich hoch und mittig (`.chron-fakten`).
//
// `wert` ist die Größe des Halters. Mit ihm steht unter dem Prestige die
// Rechnung aus Grundwert und Bonus [§C39]: „+116" allein ließ offen, warum
// dieselbe Chronik im Vormonat 103 brachte; ohne Bonus steht nichts darunter
// („50 + 0" sagte nichts). Ohne Halter steht der Grundwert da, und dass ein
// Bonus dazukommen kann.
// `schatten` ist die Schattenseite, die den Halter in diesem Monat
// überschattet (`chronikUeberschattet`): dann steht die Null da, die er
// bekommt, und nicht der Wert, den die Chronik sonst hätte.
// Ob eine Schattenseite eine besondere Chronik desselben Monats
// überschattet [§C39], sagt die Notiz unter den Kacheln in Worten; eine
// Zahl für ihren Abstand steht hier nicht.
function _chronFaktenHtml(def, wert, schatten, tage){
  if(!def || !CHRONIK_KLASSE_NAME[def.klasse]) return '';
  const p = schatten ? 0 : chronikPunkte(def.id, wert, tage);
  const z = chronikUeber(def.id, wert);
  // Bei einer Schattenseite heißen Klasse und Art gleich: „Schattenseite"
  // stand zweimal nebeneinander und lief bei 390 px aus beiden Kacheln.
  const klasse = CHRONIK_KLASSE_NAME[def.klasse], art = CHRONIK_ART_NAME[def.kunst] || '—';
  const bonus = z == null ? null : chronikBonus(def.id, wert, tage);
  return `<div class="chron-fakten">${rcpZahlenHtml([
    {v:klasse, l:'Klasse'},
    art !== klasse ? {v:art, l:'Art'} : null,
    p > 0 ? {v:'+' + p, l:'Prestige', ton:'gold',
             d:bonus == null ? 'plus Bonus' : bonus > 0 ? CHRONIK_GRUNDWERT + ' + ' + bonus + ' Bonus' : null}
          : {v:'0', l:'Prestige', d:schatten ? 'überschattet' : null},
  ])}</div>`;
}

// Die Saison-Tafel als Sheet. Öffnet aus der Chronik, der Liga-Chronik und
// aus dem News-Detail des Saison-Abschlusses.
function showSeasonTable(sid){
  if(!sid) sid = currentSeason().id;
  _sheetSetReopen(()=>showSeasonTable(sid));
  const T = seasonTitles(sid);
  if(!T.awarded.length && !T.champ){
    openSheet(`${blattKopfHtml({ic:'scroll', ton:'gold', titel:seasonLabel(sid), unter:'Noch keine Chronik-Einträge'})}
      ${emptyState('trophy', T.live ? 'Die Saison läuft, noch erfüllt niemand eine Bedingung' : 'Kein Eintrag in dieser Saison')}`);
    return;
  }
  const emptyNames = T.empty.map(pname).filter(Boolean);
  // Wer im Monat gespielt hat, aber unter fünfzehn Partien blieb, ist nicht
  // gewertet [§C39]. In der Matrix steht dort nichts, und ohne diese Zeile
  // läse sich das wie ein Fehler.
  const zuWenigNames = (T.zuWenig || []).filter(id => sichtbar(id)).map(pname).filter(Boolean);
  // „Nicht vergeben" nur für die laufende Saison. Eine eingefrorene Tafel
  // ist gegen den Katalog von DAMALS gelaufen; sie gegen den von heute zu
  // halten würde Einträge als verpasst zeigen, die es damals nicht gab.
  const unawarded = T.live
    ? SEASON_TITLES.filter(t => !T.awarded.some(a => a.titleId === t.id))
    : [];
  // Der Meister steht als eigene Zeile über der Chronik, nicht IN ihr: Platz 1
  // der Elo ist eine Tabellen-Aussage, kein Chronik-Eintrag — und er würde dem
  // Ersten sonst seinen einen Chronik-Platz wegnehmen.
  // Offen steht, was zählt: je Spieler der wertvollste Eintrag
  // (`chronikEintragVon`) [§C32] — der Eintrag, den Matrix, Profil und
  // Prestige zeigen. Die übrigen klappen darunter auf. Alle offen
  // untereinander waren bei Leon zwölf Plaketten, von denen elf nichts
  // zählten; ganz weg, hinter „Alle anzeigen · 9 weitere" auf einem anderen
  // Blatt, fehlte die halbe Tafel.
  const zaehlt = new Set([...new Set(T.awarded.map(a => a.pid))].map(pid => chronikEintragVon(T, pid)));
  // Nicht `sichtbar`: so heißt die Prüfung des Karriereendes [§C40], die
  // weiter oben für die Nicht-Gewerteten gebraucht wird.
  const offen = T.awarded.filter(a => zaehlt.has(a)), weitere = T.awarded.filter(a => !zaehlt.has(a));
  const gt = titleTone('gold');
  const ch = T.champ;
  openSheet(`
    ${blattKopfHtml({ic:'scroll', ton:'gold', titel:'Die Chronik der Saison',
      unter:T.label + ' · ' + T.matches + ' Partien an ' + T.days + ' Spieltag' + (T.days===1?'':'en') + (T.live ? ' · läuft noch' : '')})}
    ${T.live ? `<div class="tnote">Stand von heute, bis zum Monatsende kann sich alles noch ändern.</div>` : ''}
    ${ch ? `<div class="chron-one" style="--tt:${gt.c};--ttr:${gt.rgb}" data-tplayer="${esc(ch.pid)}">
        <span class="ic">${svgI('crown')}</span>
        <span class="tx"><span class="n">${esc(pname(ch.pid))} ${T.live ? 'führt die Saison an' : 'ist Meister'}</span>
          <span class="e num">${ch.elo} Elo · ${ch.wins} Siege aus ${ch.games} Partien</span></span>
      </div><div style="height:14px"></div>` : ''}
    <div class="tplates">${offen.map(a => _titlePlateHtml(a, {sid, schatten:chronikUeberschattet(T, a)})).join('')}</div>
    ${_chronRestHtml('tplates', weitere.map(a => _titlePlateHtml(a, {sid, schatten:chronikUeberschattet(T, a)})).join(''), weitere.length)}
    ${/* Die Abschnitte eines Blatts sind `blattAbschnittHtml` [§C27]; hier
         stand die Überschrift des Profils (`.pp-sec-title h4`) in einer
         anderen Schrift, Größe und Laufweite als die Abschnitte daneben. */''}${emptyNames.length ? `${blattAbschnittHtml('', 'Ohne Eintrag')}
      <div class="tempty">${esc(emptyNames.join(', '))}<span>Keine Bedingung erfüllt, die Saison zählt trotzdem.</span></div>` : ''}
    ${zuWenigNames.length ? `${blattAbschnittHtml('', 'Nicht gewertet')}
      <div class="tempty">${esc(zuWenigNames.join(', '))}<span>Eine Monatschronik gibt es ab ${CHRONIK_MIN_SPIELE} eigenen Partien im Monat.</span></div>` : ''}
    ${unawarded.length ? `${blattAbschnittHtml('', 'Nicht vergeben')}
      <div class="tunawarded">${unawarded.map(t => {
        // Wer der Bedingung am naechsten kommt. Vorher stand hier nur die
        // Bedingung, und acht der siebenundzwanzig Eintraege ueberhaupt: der
        // Rest war eine Zeile „und 19 weitere". Damit war nicht zu sehen, was
        // in diesem Monat noch zu holen ist und wer davor steht.
        const n = _stNahDef(sid, t.id);
        return `<div class="tun"><span class="i">${svgI(t.ic)}</span>`
          + `<span class="n">${esc(t.name)}</span>`
          + `<span class="c">${esc(t.cond)}</span>`
          + (n ? `<span class="w" data-tplayer="${esc(n.pid)}">Am nächsten dran: `
                 + `<b>${esc(pname(n.pid))}</b> · ${esc(belegKern(n.ev))}</span>` : '')
          + `</div>`;
      }).join('')}</div>` : ''}
  `);
  _bindChronikClicks(document.getElementById('sheet'));
}

// „zu 3. gehalten" stand da, eine Ordnungszahl, wo ein Zahlwort hingehört.
function _zuMehreren(n){
  const w = {2:'zu zweit', 3:'zu dritt', 4:'zu viert', 5:'zu fünft', 6:'zu sechst'}[n];
  return w || `zu ${n}`;
}

// Die Monate eines Spielers als Streifen: im Profil und über dem Blatt eines
// Monats, dort mit dem gezeigten hervorgehoben (`hier`). Nur Monate mit
// Eintrag: ein leeres Kästchen mit Strich sagt nichts, was der Zähler
// daneben nicht schon sagt — es macht den Streifen nur länger und lenkt vom
// Erreichten ab.
function _chronStreifenHtml(pid, hier){
  const da = seasonTitleHistory(pid).filter(r => r.title);
  if(hier && da.length < 2) return '';
  // Neueste Saison links: der Streifen wird von links gelesen, und was gerade
  // läuft ist interessanter als der erste Monat der Liga-Geschichte.
  return `<div class="chron-strip">${(hier ? da : da.slice(-12)).reverse().map(r => {
    const t = r.title;
    // Dieselbe Farbe wie das Feld der Liga-Chronik: die höchste Klasse des
    // Monats, nicht die des Eintrags, der zählt [§C39].
    const kl = chronikZellStufe(seasonTitles(r.sid), pid);
    const tone = titleTone(CHRONIK_STUFE_TON[kl] || t.tone);
    const mon = String(r.label).split(' ')[0].slice(0,3);
    return `<div class="chron-cell${r.live ? ' live' : ''}${r.sid === hier ? ' hier' : ''}"
      style="--tt:${tone.c};--ttr:${tone.rgb}"${kl ? ` data-kl="${esc(kl)}"` : ''}
      data-season-table="${esc(r.sid)}" data-lcvon="${esc(pid)}">
      <div class="m">${esc(mon)}</div>
      <div class="i">${svgI(t.ic)}</div>
      <div class="n">${esc(t.short || t.name)}</div>
    </div>`;
  }).join('')}</div>`;
}

// Chronik fürs Profil: EINE Karte. Nicht mehr eine Liste — genau die eine
// Auszeichnung, die diesen Spieler von allen anderen unterscheidet. Darunter
// der Saison-Streifen: was er Monat für Monat geholt hat.
function _chronStripHtml(pid, teil){
  const rows = seasonTitleHistory(pid);
  const c = chronicleOf(pid);
  if(!rows.length && !c) return '';

  let chronBlock = '';
  if(c){
    // Wer mehr als einen Rekord haelt, soll auch alle sehen koennen. Sichtbar
    // ist der wertvollste; der Rest kommt auf Tippen. Andersherum waere die
    // Karte bei Leon zehn Zeilen lang, bevor irgendetwas anderes im Profil kommt.
    // Was negativ ist, steht hinten und zaehlt nicht mit: „Die bitterste
    // Pleite" stand in Gold zwischen den Titeln und machte aus sechs Rekorden
    // sieben. Gezeigt wird sie weiter — sie gehoert ihm ja —, aber in Rot und
    // ausserhalb der Zahl [§C25].
    const alle = chroniclesOfPlayer(pid);
    const mine = alle.filter(x => !x.neg).concat(alle.filter(x => x.neg));
    const zaehlt = alle.filter(x => !x.neg).length;
    // Wer NUR eine Schattenseite hält, bekommt keine Überschrift „Liga-Rekord"
    // darüber: „Das Scheunentor" ist keiner, und die Zahl daneben wäre null.
    const nurNeg = zaehlt === 0;
    // Ein gehaltener Rekord ist Gold und trägt das Lauflicht [§C25, §C27];
    // es wandert von Karte zu Karte. Eine Schattenseite trägt keins.
    let lauf = 0;
    const card = (x) => {
      const tt = titleTone(x.tone);
      return `<div class="chron-one${x.neg ? ' schatten' : ''}" style="--tt:${tt.c};--ttr:${tt.rgb}" data-chron="${esc(x.id)}">
      <span class="ic">${svgI(x.ic)}</span>
      <span class="tx">
        <span class="n">${esc(x.name)}${x.shared
          ? `<span class="shared">${_zuMehreren(x.pids.length)} gehalten</span>` : ''}</span>
        <span class="e num">${esc(x.ev)}</span>
      </span>
      <span class="go"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2.5" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg></span>${x.neg ? '' : glanzBahn(2.2 + (lauf++) * .45)}
    </div>`;
    };
    // Zwei Rekorde stehen offen, der Rest klappt an Ort und Stelle auf, und
    // der Knopf nennt die genaue Zahl. Alle offen untereinander waren bei
    // zehn Rekorden zehn Karten, bevor im Profil irgendetwas anderes kam;
    // hinter „Mehr anzeigen · 4 weitere" nach dem ersten verschwieg es
    // dagegen die meisten.
    const liste = mine.length ? mine : [c];
    // Neben der Überschrift stand die Zahl der gehaltenen Rekorde, „5“ über
    // zwei Karten und „6 weitere anzeigen“: die Schattenseiten zählten nicht
    // mit, die Karten schon, und keine der beiden Zahlen ergab die andere
    // [§C45]. Wie viele es sind, sagt der Knopf, der sie aufklappt.
    const rest = liste.slice(2);
    chronBlock = `
    <div class="pp-sec-title">
      <div class="l"><span class="ic svg-ic">${svgI(nurNeg ? 'ghost' : 'trophyStar')}</span>
        <h4>${nurNeg ? (alle.length === 1 ? 'Schattenseite' : 'Schattenseiten')
                     : (zaehlt === 1 ? 'Liga-Rekord' : 'Liga-Rekorde')}</h4></div>
    </div>
    <div class="chron-alle">${liste.slice(0, 2).map(card).join('')}</div>
    ${_chronRestHtml('chron-alle', rest.map(card).join(''), rest.length)}`;
  } else {
    // Kein Rekord? Dann zeigt die Karte, welcher am nächsten liegt und was
    // dafür noch fehlt. Eine leere Zeile motiviert niemanden, eine Zahl schon.
    const nx = nextRecordFor(pid);
    if(nx){
      const t = titleTone(nx.tone);
      const pct = nx.target ? Math.max(3, Math.min(100, Math.round(nx.have / nx.target * 100))) : 0;
      chronBlock = `
    <div class="pp-sec-title">
      <div class="l"><span class="ic svg-ic">${svgI('rekord')}</span><h4>Liga-Rekord</h4></div>
      <div class="m">noch keiner</div>
    </div>
    <div class="chron-one next" style="--tt:${t.c};--ttr:${t.rgb}" data-chron="${esc(nx.id)}">
      <span class="ic">${svgI(nx.ic)}</span>
      <span class="tx">
        <span class="n">${esc(nx.name)}</span>
        <span class="e num">${esc(nx.txt)}</span>
        <span class="bar"><i style="width:${pct}%"></i></span>
      </span>
      <span class="go"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="2.5" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg></span>
    </div>`;
    } else {
      chronBlock = `
    <div class="pp-sec-title">
      <div class="l"><span class="ic svg-ic">${svgI('rekord')}</span><h4>Liga-Rekord</h4></div>
    </div>
    <div class="chrows-empty">Noch keinen Rekord gehalten.</div>`;
    }
  }

  const earned = rows.filter(r => r.title);
  const stripBlock = rows.length ? `
    <div class="pp-sec-title" style="margin-top:18px">
      <div class="l"><span class="ic svg-ic">${svgI('scroll')}</span><h4>Chronik</h4></div>
      <div class="m num">${earned.length}</div>
    </div>
    ${earned.length
      ? _chronStreifenHtml(pid)
      : `<div class="chrows-empty">Noch kein Monat mit Eintrag.</div>`}` : '';

  // Im Profil stehen beide Teile an verschiedenen Stellen: die Chronik
  // unter dem Kopf (jeden Monat neu erreichbar, das ist das Spannende), die
  // Liga-Rekorde bei den Titeln. Direkt unter der Chronik schoben zehn
  // Rekordkarten Statistik, Auszeichnungen und Titel aus dem Bild.
  if(teil === 'chronik') return stripBlock;
  if(teil === 'rekorde') return chronBlock;
  return stripBlock + (stripBlock ? '<div style="height:18px"></div>' : '') + chronBlock;
}

// Eine einzelne Chronik ligaweit: wer hält sie, wer hielte sie sonst.
// ─── §13.5b Eine Monatswertung im Detail ─────────────────────────────
// Ein Klick auf eine Chronik-Karte führte ins Spielerprofil. Dort steht dann
// alles über den Spieler und nichts über die Wertung — nicht, was die Zahl
// daneben bedeutet, und nicht, wer sonst noch nah dran war. Diese Ansicht
// beantwortet genau das: die Bedingung, die Rechnung dahinter und das
// Podest des Monats.
// Das Podest der ersten drei — dasselbe Bauteil im Monats- und im
// Rekord-Blatt [§C27]. Erwartet wird eine Reihenfolge aus {pid, wert, zeit};
// wer weniger als drei hat, bekommt leere Plaetze statt einer Luecke.
// Der Platz kommt aus dem Wert (`v`), nicht aus der Reihenfolge: Martin und
// Julian halten „Der Unaufhaltsame" mit 13 punktgleich, das Blatt sagt es
// darunter, und das Podest zeigte Julian als 02 — die Reihenfolge bricht
// Gleichstand nur, damit sie feststeht. Wer gleich viel hat, steht auf
// demselben Platz und trägt dasselbe Metall.
function _chronPlatz(reihe, r){
  if(r == null || r.v == null) return null;
  return 1 + reihe.filter(x => x.v != null && x.v - r.v > 1e-9).length;
}
function _chronPodestHtml(reihe){
  const METALL = ['gold', 'silber', 'bronze'];
  const platz = (i) => {
    const r = reihe[i];
    const p = r && pmap()[r.pid];
    if(!p) return '<div class="pod-leer"></div>';
    const n = _chronPlatz(reihe, r) || i + 1;
    return `<div class="pod-karte ${METALL[Math.min(n, 3) - 1]}${i === 0 ? ' erster' : ''}" data-tplayer="${esc(r.pid)}">
      <div class="pod-platz num">${n}</div>
      ${avHtml(p, '', {ins:true, px:(i === 0 ? 84 : 70), klasse:'pod-av'})}
      <div class="pod-name">${esc(p.name)}</div>
      <div class="pod-sub"><span>${esc(r.wert || '')}</span>${
        r.zeit ? `<span>${esc(String(r.zeit))}</span>` : ''}</div>
    </div>`;
  };
  return `<div class="podest">${platz(1)}${platz(0)}${platz(2)}</div>`;
}

function showDisziplin(tid, sid){
  const def = SEASON_TITLE_BY_ID[tid];
  if(!def) return;
  if(!sid) sid = currentSeason().id;
  _sheetSetReopen(()=>showDisziplin(tid, sid));
  const t = titleTone(def.tone);
  const T = seasonTitles(sid);
  const eigene = T.awarded.filter(a => a.titleId === tid);

  // Ein eingefrorener Monat wird NICHT nachgerechnet [§13.3a]: er lief gegen
  // den Katalog von damals, und die heutige Bedingung ergäbe dort ein
  // anderes Podest als die Tafel daneben zeigt.
  let rang = [], evFuer = null, wertVon = null;
  if(!T.frozen){
    try {
      const r = def.pick(_seasonTitleCtx(sid), new Set());
      if(r && r.rang){ rang = r.rang; evFuer = r.evFuer; wertVon = r.wert; }
    } catch(e){ rang = []; }
  }

  const reihe = rang.map(pid => {
    let wert = '';
    try { wert = evFuer ? evFuer(pid) : ''; } catch(e){ wert = ''; }
    return {pid, wert, v: wertVon ? wertVon(pid) : null};
  });
  const podest = _chronPodestHtml(reihe);
  // Der Beleg [§C27] aus derselben Reihenfolge wie das Podest. Einen
  // Verlauf hat ein Monat nicht — er ist die Zeitachse selbst.
  const halterM = new Set(eigene.map(a => a.pid));
  // Überschattet wird je Halter; das Blatt nennt es, wenn es einen einzigen
  // Halter gibt und der überschattet ist.
  const schattenM = eigene.length === 1 ? chronikUeberschattet(T, eigene[0]) : null;
  // Und umgekehrt: das Blatt einer Schattenseite nennt, was sie bei ihrem
  // Halter überschattet. Sonst stand das nur im Blatt der anderen Chronik.
  // Ob Schattenseite, steht an der Disziplin (`_chronikMonat`), nicht am
  // Eintrag der Saison: `def.monat` gibt es dort nicht, und der Kopf eines
  // Schattenseiten-Blatts stand deshalb in Gold statt in Rot.
  const mon = _chronikMonat(tid), monatSchatten = !!(mon && mon.art === 'schatten');
  const loescht = eigene.length === 1 && monatSchatten
    ? T.awarded.filter(a => a.pid === eigene[0].pid && chronikUeberschattet(T, a) === eigene[0]) : [];
  const zweitM = reihe.find(r => !halterM.has(r.pid)) || null;
  const zweitMA = zweitM ? belegAnteil(zweitM.wert) : null;
  // Unter den Zellen steht nur „2 von 8" (`kurz`): der ganze Satz steht im
  // Podest darüber, und im Blatt stand er dreimal untereinander [§C45].
  const beleg = reihe.length ? belegHtml({kurz:true,
    name: eigene[0] ? pname(eigene[0].pid) : reihe[0] ? pname(reihe[0].pid) : '',
    ev: (eigene[0] && eigene[0].ev) || (reihe[0] && reihe[0].wert) || '',
    zweiter: zweitMA && _belegIstQuote(zweitM.wert, zweitMA) ? {name:pname(zweitM.pid), q:zweitMA.k / zweitMA.n, n:zweitMA.n} : null
  }) : '';

  // Was der Eintrag bringt, steht an seiner Zeile; Klasse, Art, die
  // Rechnung des Prestiges und warum ein Eintrag nichts bringt, auf Abruf
  // [§C45]. Vorher standen sie als Zahlenreihe und bis zu drei Absätze
  // zwischen Bedingung und Podest.
  const punkteVon = a => {
    const sch = chronikUeberschattet(T, a);
    return sch ? 0 : chronikPunkte(def.id, a.wert, a.tage);
  };
  const halterHtml = eigene.length ? `<div class="rek-halt${monatSchatten ? ' schatten' : ''}">${eigene.map(a => {
    const pk = punkteVon(a);
    // Ohne den Satz des Eintrags: ihn trägt das Podest darüber.
    return `<div class="rek-halt-z" data-tplayer="${esc(a.pid)}"><b>${esc(pname(a.pid))}</b>`
      + (pk > 0 ? `<span class="rek-pp num">+${pk} Prestige</span>` : monatSchatten ? '' : `<span class="rek-pp aus">kein Prestige</span>`)
      + `</div>`;
  }).join('')}</div>` : '';
  const klasse = CHRONIK_KLASSE_NAME[def.klasse], art = CHRONIK_ART_NAME[def.kunst];
  const w0 = eigene.length ? eigene[0].wert : undefined, t0 = eigene.length ? eigene[0].tage : undefined;
  const pz = schattenM ? 0 : chronikPunkte(def.id, w0, t0);
  const bonus = chronikUeber(def.id, w0) == null ? null : chronikBonus(def.id, w0, t0);
  // Warum der Bonus kleiner ist als bei gleichem Abstand im Vormonat: er
  // zählt erst ab fünf eigenen Spieltagen voll [§C39]. Nur, wenn es hier
  // greift; sonst wäre es eine Regel ohne Fall.
  const wenigTage = !schattenM && bonus > 0 && t0 > 0 && t0 < CHRONIK_VOLL_TAGE
    && bonus < chronikBonus(def.id, w0) ? t0 : 0;
  const regel = regelFaltHtml({
    saetze:[def.wie ? esc(def.wie) : '',
      wenigTage ? `Der Bonus zählt voll ab ${_zahlwortDe(CHRONIK_VOLL_TAGE)} eigenen Spieltagen im Monat. `
        + `${esc(pname(eigene[0].pid))} hat ${wenigTage === 1 ? 'einen' : _zahlwortDe(wenigTage)}, darum zählt er zu ${Math.round(100 * Math.sqrt(wenigTage / CHRONIK_VOLL_TAGE))}\u00a0%.` : '',
      schattenM ? `„${esc(schattenM.name)}“ zählt in diesem Monat stärker. Diese Chronik bleibt stehen, bringt aber kein Prestige.` : '',
      loescht.length ? `Wiegt in diesem Monat schwerer als ${esc(_namenListe(loescht.map(a => '„' + a.name + '“')))}. ${
        loescht.length === 1 ? 'Sie bleibt' : loescht.length === 2 ? 'Beide bleiben' : 'Alle bleiben'} in der Tafel, ${esc(pname(eigene[0].pid))} bekommt dafür aber kein Prestige.` : ''],
    zeilen:[klasse ? ['Klasse', esc(klasse)] : null,
      art && art !== klasse ? ['Art', esc(art)] : null,
      klasse ? ['Prestige', pz > 0 ? `<b class="num">+${pz}</b>${bonus > 0 ? `<small>${CHRONIK_GRUNDWERT} + ${bonus} Bonus</small>` : ''}`
        : `<b class="num">0</b>${schattenM ? '<small>überschattet</small>' : ''}`] : null]
  });
  const rest = reihe.slice(3);
  // Die Frage mit dem Beinamen, das Podest des Monats mit allen, die die
  // Bedingung erfüllen, der Beleg, die Regel [§C45]. Über dem Podest stand
  // „Dieser Monat · 5 erfüllen die Bedingung", und wer nach dem dritten
  // kam, stand nirgends.
  openSheet(`
    ${blattKopfHtml({ic:def.ic, ton:monatSchatten ? 'rot' : 'gold', titel:def.name,
      unter:'Monatschronik · ' + seasonLabel(sid) + (T.live ? ' · läuft noch' : '')})}
    <div class="chron-hero" style="--tt:${t.c};--ttr:${t.rgb}">
      <span class="c">${bedingungHtml(def.cond)}</span>
      ${/* Der Beiname gehört zur Wertung und nicht zu ihren Zahlen [§C39]:
            er steht bei der Bedingung. Er heißt nie wie die Wertung. */
        def.beiname ? `<span class="chron-kose"><i>Beiname im Profil</i>`
        + `<b>${esc(def.beiname)}</b></span>` : ''}
    </div>
    ${rang.length
      ? podest + halterHtml + (rest.length ? `<div class="rek-verfolger">${rest.map(r => {
          const p = pmap()[r.pid];
          return `<div class="rvf" data-tplayer="${esc(r.pid)}">
            <span class="p num">${_chronPlatz(reihe, r) || ''}</span>
            ${p ? avGr(p, 21) : ''}
            <span class="n">${esc(p ? p.name : '?')}</span>
            <span class="w num">${esc(_chronKurz(r.wert))}</span>
          </div>`;
        }).join('')}</div>` : '')
      : (eigene.length
          ? `<div class="tplates">${eigene.map(a => _titlePlateHtml(a, {keinDetail:true})).join('')}</div>`
          : emptyState('scroll', T.live
              ? 'Diese Bedingung erfüllt in diesem Monat noch niemand.'
              : 'Diese Bedingung hat in diesem Monat niemand erfüllt.'))}
    ${beleg}
    ${regel}
  `);
  _bindChronikClicks(document.getElementById('sheet'));
}

function showChronicle(cid){
  const def = CHRONICLE_BY_ID[cid];
  if(!def) return;
  _sheetSetReopen(()=>showChronicle(cid));
  const t = titleTone(def.tone);
  // Ein Rekord ist ein Wettstreit, also zeigt sein Blatt ein Podest —
  // `.podest`/`.pod-karte` wie in der Ewigen Tafel [§C27]. Vorher stand hier
  // nur der Halter, und wer wie nah dran ist, stand nirgends.
  const rang = chronicleRang(cid);
  const h = chronicleHolders()[cid] || null;
  const halterN = h ? (h.pids || [h.pid]).length : 0;
  const verfolger = rang.slice(3);
  // Was der Rekord bringt, als Satz und nicht als Rechengröße. Hier standen
  // zwei Kacheln „40 P Grundwert" und „+40 P Beitrag" und darunter eine
  // Tabelle mit „Mindestbasis" und „Für die Laufbahn: Grundwert 40" — drei
  // Wörter aus der Rechnung, die auf dem Bildschirm niemand braucht. Die
  // Zahl ist der Stand des ersten Halters aus derselben Rechnung wie das
  // Laufbahnblatt [§C34]: geteilt durch die Halter und, ab dem zweiten
  // Rekord eines Spielers, kleiner gestaffelt. Steht dort weniger als der
  // Grundwert, sagt die Zeile darunter, warum.
  const q = h ? rekordQuelleVon(h.pid, cid) : null;
  const prestige = def.basis <= 0 ? 'Keins. Eine Schattenseite bringt nichts und zieht nichts ab.'
    : !q ? `<b class="num">${def.basis}</b> für den, der ihn aufstellt`
    : (() => {
        const n = esc(pname(h.pid)), warum = [];
        if(q.halter > 1) warum.push(`${def.basis}, geteilt durch ${q.halter} Halter`);
        if(q.staffel > 1) warum.push(`zählt als ${q.rang}. Rekord von ${n} zu ${Math.round(100 / Math.sqrt(q.staffel))}\u00A0%`);
        return `<b class="num">+${Math.round(q.p)}</b> für ${n}`
          + (warum.length ? `<small>${warum.join(' · ')}</small>` : '');
      })();
  // Der Beleg jedes Halters steht als Zeile unter dem Podest, mit dem
  // Prestige, das er ihm bringt [§C45]. Vorher stand der Halter in einer
  // eigenen Karte über dem Podest und darin noch einmal als Platz 1, und
  // zwischen beiden eine Tabelle aus Prestige, Zeitraum und Mindestzahl.
  const halter = h ? (h.holders && h.holders.length ? h.holders : [{pid:h.pid, ev:h.ev, zeit:h.zeit}]) : [];
  const halterHtml = halter.length ? `<div class="rek-halt${def.neg ? ' schatten' : def.kind === 'fuegung' ? ' fuegung' : ''}">${
    halter.map(x => {
      const qx = def.basis > 0 ? rekordQuelleVon(x.pid, cid) : null;
      return `<div class="rek-halt-z" data-tplayer="${esc(x.pid)}"><b>${esc(pname(x.pid))}</b>`
        + `<span class="rek-ev">${esc(String(x.ev || ''))}</span>`
        + (qx && qx.p > 0 ? `<span class="rek-pp num">+${Math.round(qx.p)} Prestige</span>` : '') + `</div>`;
    }).join('')}</div>` : '';
  // Was gezählt wird, über welchen Zeitraum und ab wann, steht auf Abruf
  // am Ende [§C45]; die Rechnung des Prestiges mit.
  const regel = regelFaltHtml({
    saetze:[def.wie ? esc(def.wie) : '',
      halterN > 1 ? `${halterN} Spieler halten diesen Rekord gemeinsam und teilen sich sein Prestige, bis einer ihn überbietet.` : ''],
    zeilen:[['Prestige', prestige],
      def.zeitraum ? ['Zeitraum', esc(def.zeitraum)] : null,
      def.mind ? ['Gewertet ab', esc(def.mind)] : null]
  });
  // Der Beleg [§C27]: woraus der Bestwert besteht, wo er im Feld liegt, wie
  // knapp der Abstand ist und wie es dazu kam — aus chronicleRang und dem
  // Beleg des Katalogs, ohne zweite Rechnung.
  const halterSet = new Set(h ? (h.pids || [h.pid]) : []);
  const zweit = rang.find(r => !halterSet.has(r.pid)) || null;
  const zweitA = zweit ? belegAnteil(zweit.ev) : null;
  // Den ganzen Satz trägt die Zeile des Halters; unter den Zellen „k von n".
  const beleg = rang.length ? belegHtml({kurz:true, name: h ? (h.pids || [h.pid]).map(pname).join(' & ') : '',
    ev: h ? h.ev : '',
    zweiter: zweitA && _belegIstQuote(zweit.ev, zweitA) ? {name:pname(zweit.pid), q:zweitA.k / zweitA.n, n:zweitA.n} : null,
    verlauf: cid
  }) : '';
  // Der Weg weiter: ins Profil des Halters, mit seinem Namen auf dem Knopf.
  // Daneben stand „Direkter Vergleich" und öffnete die Bilanz von Halter und
  // Zweitem gegeneinander — eine Frage, die mit dem Rekord nichts zu tun hat,
  // und der Knopf sagte nicht einmal, wer mit wem verglichen wird. Die
  // Verfolger darunter führen ohnehin in ihr Profil.
  const fussRek = h ? blattFussHtml([
    {label:'Profil von ' + pname(h.pid), ic:'user', prim:true, attr:`data-tplayer="${esc(h.pid)}"`}]) : '';
  // Gold für Können, Form und Bestmarke, Metall für die Fügung, Rot für
  // die Kehrseite [§C25].
  const rekTon = def.neg ? 'rot' : def.kind === 'fuegung' ? '' : 'gold';
  // Vor dem Tor der Liga hieß es auch nach vierzehn Siegen in Folge nur
  // „noch niemand", und woran es lag, stand nirgends.
  const tor = rekordTor();
  const leer = tor.offen ? 'Diesen Rekord hat noch niemand erreicht'
    : `Rekorde gibt es, sobald die Liga ${CHRON_MIN_GAMES} Partien gespielt hat. Bisher sind es ${tor.n}.`;
  // Die Frage, dann die Antwort als Podest, darunter der Beleg des Halters
  // und wer dahinter liegt [§C45]. Die Überschrift „Die Tafel" mit „11 von
  // 11 in der Wertung" fällt weg: das Podest ist die Tafel.
  openSheet(`
    ${blattKopfHtml({ic:def.ic, ton:rekTon, titel:def.name, unter:'Liga-Rekord · ' + CHRON_KINDS[def.kind].label})}
    <div class="chron-hero" style="--tt:${t.c};--ttr:${t.rgb}">
      <span class="c">${bedingungHtml(def.cond)}</span>
    </div>
    ${rang.length
      ? _chronPodestHtml(rang.map(r => ({pid:r.pid, wert:_chronKurz(r.ev), zeit:r.zeit, v:r.wert})))
        + halterHtml
        + (verfolger.length ? `<div class="rek-verfolger">${verfolger.map((r, i) => {
          const p = pmap()[r.pid];
          return `<div class="rvf" data-tplayer="${esc(r.pid)}">
            <span class="p num">${_chronPlatz(rang.map(x => ({v:x.wert})), {v:r.wert}) || i + 4}</span>
            ${p ? avGr(p, 21) : ''}
            <span class="n">${esc(p ? p.name : '?')}</span>
            <span class="w num">${esc(_chronKurz(r.ev))}</span>
          </div>`;
        }).join('')}</div>` : '')
      : emptyState('scroll', leer)}
    ${beleg}
    ${regel}
    ${fussRek}
  `);
  _bindChronikClicks(document.getElementById('sheet'));
  belegVerlaufLaden(document.getElementById('sheet'));
}

// Keine Marken „Neu" und „Ueberarbeitet" mehr. Sie sagten, was sich mit
// dieser FASSUNG DER APP geaendert hat — fuer den Leser einer Rekordkarte ist
// das nichts: er will wissen, was der Rekord misst und wer ihn haelt. Dieselbe
// Regel wie „Das Blatt erklaert nicht die App" [§C33].

// Die Zeile unter dem Beleg: wann er gelang und ueber welche Strecke
// gerechnet wird — das, was die Bedingung nicht sagt. Der Grundwert steht
// nur im Blatt: auf der Karte hiess er „40 P Basis", ohne Erklaerung, und
// schob die Zeile bei jedem Rekord mit Datum in eine zweite.
function _rekordMeta(d, h){
  const pillen = [];
  if(h && h.zeit) pillen.push(`<span class="rek-p zeit">${esc(String(h.zeit))}</span>`);
  if(d.zeitraum) pillen.push(`<span class="rek-p">${esc(d.zeitraum)}</span>`);
  return pillen.length ? `<div class="rek-meta">${pillen.join('')}</div>` : '';
}

// Der Beleg als Zahl: auf dem Podest ist neben einem 44-px-Wappen kein Platz
// für „27 von 49 Spielen um den letzten Ball · 55 %". Genommen wird das erste
// Zahlwort — dieselbe Zahl, die auch die Karte in der Liste groß zeigt.
// Ein Abstand zwischen zwei Quoten heißt „%-Punkte" und bleibt so stehen:
// gekürzt auf „+12 %" las er sich als zwölf Prozent mehr, und „Vorher waren
// es +58 %" stand unter einem Rekord, der Prozentpunkte zählt.
function _chronKurz(ev){
  const s = String(ev || '').trim();
  const m = s.match(/^([+\u2212\u00b1-]?\d[^\s]*(?:\s?%(?:-Punkte)?)?)/);
  return m ? m[1] : s;
}

// Titel-Pille unter dem Namen im Profilkopf.
function _titlePillHtml(pid){
  const b = playerTitleBadge(pid);
  if(!b) return '';
  const t = titleTone(b.tone);
  // Ein Banner statt einer Pille: der Beiname ist ein Titel, und die
  // gestrichelte Pille sah aus wie ein Knopf, der noch lädt. Eine
  // Schattenseite steht hier nie (`playerTitleBadge`), das Band ist immer
  // Gold [§C25].
  // Woher der Beiname kommt, steht erst nach einem Tippen darunter [§C45]:
  // der Monat stand immer da und las sich als Datum des Profils. Dass sich
  // das Band aufklappen lässt, zeigt kein Pfeil und keine Zeile; nur
  // Bedienhilfen erfahren es (`aria-expanded`).
  return `<div class="pp-title-row">
    <button type="button" class="pp-banner${b.live ? ' live' : ''}" data-band aria-expanded="false" style="--tt:${t.c};--ttr:${t.rgb}">
      <span class="pp-title-pill"><span class="i">${svgI(b.ic)}</span>${esc(b.name)}</span></button>
    <div class="pp-title-auf" aria-hidden="true"><div>
      <span class="pp-title-sub num">Chronik aus ${esc(b.monat)}</span>
      <span class="pp-title-quelle">„${esc(b.titel)}“${b.live ? ', der Monat läuft noch' : ''}</span>
    </div></div>
  </div>`;
}
function _bandBinden(root){
  const b = root.querySelector('[data-band]');
  if(!b) return;
  b.onclick = e => {
    e.stopPropagation();
    const auf = b.parentNode.classList.toggle('open');
    b.setAttribute('aria-expanded', String(auf));
    b.nextElementSibling.setAttribute('aria-hidden', String(!auf));
  };
}

// Liga-Chronik: oben die Rekorde (wer hält was), darunter die Saison-Titel
// als Spieler × Saison-Matrix. Zwei Ebenen derselben Geschichte — Laufbahn
// und Monat — bewusst getrennt statt vermischt.
// ── Chronik-Bausteine ────────────────────────────────────────────────
// Beide Blöcke gab es nur im Chronik-Blatt. Seit der Awards-Tab eigene
// Reiter für Rekorde und Chronik hat, brauchen zwei Orte dasselbe HTML —
// also steht es einmal hier und nicht zweimal fast gleich.

// ── Die Säulen der Halter [§C27] ────────────────────────────────────
// Eine Säule je Halter, unten Gold für die Leistung, darüber Silber für die
// Fügung [§C35]; bis zwölf Säulen (dreizehn, wenn sonst einer allein übrig
// bliebe), die übrigen als Zeile darunter. Der
// Reiter zeichnet sie aus dem Stand von heute, die Karte der Eröffnung aus
// dem Stand ihres Tages — beide mit diesem Bauteil, sonst stünden zwei
// Leisten derselben Frage verschieden da. `tippen` macht jede Säule zum
// Weg ins Profil; in einer Karte des Feeds öffnet ein Tippen die Karte.
function rekordSaeulenHtml(zaehlAlle, tippen){
  const alle = zaehlAlle || [];
  // Ein dreizehnter Halter steht als Säule da, nicht als „1 weitere".
  const zaehl = mitEinzelRest(alle.slice(0, 12), alle), zRest = alle.slice(zaehl.length);
  if(!zaehl.length) return '';
  const maxN = Math.max(1, ...zaehl.map(z => z.n));
  const restLo = Math.min(...zRest.map(z => z.n)), restHi = Math.max(...zRest.map(z => z.n));
  const h = n => (n / maxN * 38).toFixed(1);
  return `<div class="rek-saeulen">${zaehl.map(z => {
      const p = pmap()[z.pid];
      return `<span class="rek-sl"${tippen ? ` data-tplayer="${esc(z.pid)}"` : ''}>
        <span class="z num">${z.n}</span>
        <span class="b">${z.fueg ? `<i class="f" style="height:${h(z.fueg)}px"></i>` : ''}${
          z.n > z.fueg ? `<i class="l" style="height:${h(z.n - z.fueg)}px"></i>` : ''}</span>
        ${p ? avHtml(p, '') : ''}
      </span>`;
    }).join('')}</div>
    <div class="rek-leg"><span><i class="l"></i>Leistung</span><span><i class="f"></i>Fügung</span>${
      zRest.length ? `<span class="rest num">${zRest.length} weitere mit ${
        restLo === restHi ? restLo : restLo + '–' + restHi} ${restHi === 1 ? 'Rekord' : 'Rekorden'}</span>` : ''}</div>`;
}

// Die Liga-Rekorde als Liste. `weit` schaltet auf die große Form für den
// Reiter: eigene Kachel je Rekord mit Beleg und Halter statt einer Zeile.
function ligaRekordeHtml(weit){
  const holders = chronicleHolders();
  const recs = CHRONICLES.filter(d => holders[d.id]);
  // Vor dem Tor der Liga zeigt der Reiter trotzdem jede Karte und darüber,
  // wie weit die Liga ist; danach heißt eine leere Tafel, dass niemand eine
  // Bedingung erfüllt.
  if(!recs.length && (!weit || rekordTor().offen)) return '';
  if(!weit) return `
    <div class="pp-sec-title" style="margin-top:20px">
      <div class="l"><span class="ic svg-ic">${svgI('rekord')}</span><h4>Liga-Rekorde</h4></div>
      <div class="m">${recs.length} von ${CHRONICLES.length}</div>
    </div>
    <div class="chlist">${recs.map(d => {
      const h = holders[d.id];
      const t = titleTone(d.tone);
      return `<div class="chline" style="--tt:${t.c};--ttr:${t.rgb}" data-chron="${esc(d.id)}">
        <span class="ic">${svgI(d.ic)}</span>
        <span class="n">${esc(d.name)}</span>
        <span class="hd">${esc(_chronHolderNames(h))}</span>
      </div>`;
    }).join('')}</div>
    <div class="tnote">Ein Tippen zeigt, wie ein Rekord gezählt wird.</div>`;
  // Die große Form: ein Rekord ist ein Besitz, also bekommt er eine Karte
  // mit Halter-Gesicht und Beleg — nicht nur einen Namen am Zeilenende.
  //
  // Fünf Kammern statt einer Spalte. Fünfundsechzig Karten sahen alle gleich
  // aus, und „Der Fels" stand neben „Das Scheunentor", als wären es
  // dieselbe Aussage. CHRON_KINDS trennt sie:
  //
  //   BESTMARKEN    Ein Ereignis. Eine Serie, ein Elo-Tag, ein Gipfel —
  //                 an einem Datum passiert, und das steht dabei.
  //   KÖNNEN        Ein Schnitt, eine Quote über die ganze Laufbahn.
  //                 Er hat keinen Zeitpunkt, er gilt heute.
  //   AKTUELLE FORM Ein festes Endfenster: die letzten 20, 25, 40 oder 50
  //                 eigenen Partien. Sie stand vorher im Können, und
  //                 damit stand „Höchste Siegquote in den letzten 20
  //                 Partien" neben einem Laufbahnwert — zwei Zeitachsen in
  //                 einer Kammer, und wer die Tafel liest, kann so nicht
  //                 sehen, was gerade gilt und was für immer.
  //   FÜGUNGEN      Auslosung und letzter Ball [§C35]. Sie zeichnen
  //                 niemanden aus, sie gehören jemandem.
  //   SCHATTENSEITEN Dasselbe, nur andersherum.
  //
  // Deshalb trägt auch nicht jede Karte einen Zeitpunkt: ein Karrieren-
  // schnitt hat keinen. Eine erfundene Jahreszahl unter jedem Rekord wäre
  // schlechter als keine.
  const karte = (d) => {
    const h = holders[d.id];
    // Ein Rekord, den noch niemand geholt hat, wird GESTRICHELT gezeigt und
    // nicht weggelassen: weggelassen ist er unsichtbar, halbdurchsichtig
    // liest er sich als Fehler.
    if(!h) return `<div class="rek offen" data-chron="${esc(d.id)}" data-kammer="${esc(d.kind)}">
      <div class="rek-ic">${svgI(d.ic)}</div>
      <div class="rek-b">
        <div class="rek-z1"><span class="rek-nt">${esc(d.name)}</span>
          <span class="rek-h"><span class="rek-hn">noch niemand</span></span></div>
        <div class="rek-ev">${esc(d.cond)}</div>
        ${_rekordMeta(d, null)}
      </div>
    </div>`;
    const pids = (h.pids || [h.pid]).slice(0, 3);
    // Vier Töne statt der vollen Katalogpalette. Gold gehört Titeln und
    // Rekorden [§C25] — wenn aber fünfunddreißig Karten golden sind, sagt
    // Gold nichts mehr. Eine Fügung trägt deshalb Metall: sie ist kein
    // Können. Eine Schattenseite bleibt rot, die Richtung [§C25].
    const kl = d.neg ? ' schatten' : d.kind === 'fuegung' ? ' fuegung' : '';
    const meta = _rekordMeta(d, h);
    // Der Beleg beginnt fast immer mit seiner Zahl. Sie ist die Aussage der
    // Karte und stand bisher klein und grau unter dem Namen — als Letztes,
    // was man liest. Jetzt trägt sie die Karte, der Rest bleibt Metall.
    // Die Zahl und ihr Prozentzeichen bleiben zusammen: „47 statt 10“ stand
    // am Ende der Zeile und „% sonst“ allein in der nächsten.
    const ev = String(h.ev || '').replace(/(\d) %/g, '$1\u00a0%');
    const m = ev.match(/^([+\u2212\u00b1-]?\d[^\s]*(?:\s?%)?)\s+(.*)$/);
    // Der Wert steht groß und links, der Rest des Belegs daneben: „6 %"
    // war fett in 13 px und damit nicht größer als der Name darüber.
    const beleg = m ? `<span class="rek-w num">${esc(m[1])}</span><span class="rek-ev">${esc(m[2])}</span>`
                    : `<span class="rek-ev">${esc(ev)}</span>`;
    // Die Kammer steht als Datum an der Karte, nicht als Farbklasse: eine
    // Fuegung, die von einer Niederlage erzaehlt, traegt Rot und bleibt
    // trotzdem eine Fuegung. Ueber die Klasse waeren Kammer und Farbe
    // dasselbe, und dann kann die eine die andere nicht ueberstimmen.
    return `<div class="rek${kl}" data-chron="${esc(d.id)}" data-kammer="${esc(d.kind)}">
      <div class="rek-ic">${svgI(d.ic)}</div>
      <div class="rek-b">
        <div class="rek-z1"><span class="rek-nt">${esc(d.name)}</span>
          <span class="rek-h">
            ${pids.map(pid => { const p = pmap()[pid];
              return p ? avGr(p, 21) : ''; }).join('')}
            <span class="rek-hn">${esc(_chronHolderNames(h))}</span>
          </span></div>
        <div class="rek-wz">${beleg}</div>
        ${_rekFeldHtml(d, h)}
        ${meta}
      </div>
    </div>`;
  };

  // ── Wer die Tafel hält ────────────────────────────────────────────
  // Die Frage, für die dieser Reiter da ist. Eine Säule je Halter, unten
  // Gold, was er durch Leistung hält, darüber Silber, was ihm die Fügung
  // gab: in einer Säule zusammen stand ein Spieler mit fünf Fügungen neben
  // den Besten, als hielte er die Tafel durch sein Spiel. Bei mehr als
  // zwölf Säulen wird jede auf dem Telefon schmaler als ein Gesicht;
  // die übrigen Halter stehen dann als Zeile darunter.
  const zaehl = rekordZaehlung();
  // ── Bis die Liga so weit ist ──────────────────────────────────────
  // Bis CHRON_MIN_GAMES Partien steht in der Leiste, wie weit die Liga ist:
  // eine Zelle je Partie wie der Kalender eines Monats [§C27], gespielt hell.
  const tor = rekordTor();
  const torHtml = tor.offen ? '' : `<div class="rek-tor">
      <div class="rek-tor-s">Die Rekorde werden vergeben, sobald die Liga <b>${CHRON_MIN_GAMES} Partien</b> gespielt hat.</div>
      <div class="rek-tor-zellen" style="--n:${CHRON_MIN_GAMES}">${
        Array.from({length:CHRON_MIN_GAMES}, (_, i) => `<i${i < tor.n ? ' class="an"' : ''}></i>`).join('')}</div>
      <div class="rek-tor-z num"><span><b>${tor.n}</b> gespielt</span><span>noch ${CHRON_MIN_GAMES - tor.n}</span></div>
    </div>`;
  // Rechts steht, wie viele Rekorde vergeben sind. „60 Haltungen" verstand
  // niemand ohne Erklärung, und die Padel-Liga trug beide Zahlen, womit der
  // Titel bei 360 px in zwei Zeilen brach.
  const leiste = zaehl.length || !tor.offen ? `<div class="rek-besitz">
    <div class="rek-bk"><span class="l">Wer die Tafel hält</span>
      <span class="r num">${zaehl.length ? `${recs.length} von ${CHRONICLES.length} vergeben` : ''}</span></div>
    ${rekordSaeulenHtml(zaehl, true)}
    ${torHtml}
  </div>` : '';

  const gruppen = Object.keys(CHRON_KINDS)
    .sort((a, b) => CHRON_KINDS[a].ord - CHRON_KINDS[b].ord)
    .map(k => ({k, def:CHRON_KINDS[k], liste:CHRONICLES.filter(d => d.kind === k)}))
    .filter(g => g.liste.length);
  // Jedes Feld nennt seine Zahl. Ohne sie war nicht zu sehen, ob eine Kammer
  // ueberhaupt gefuellt ist, und „Alle" sagte nicht, wie viele Rekorde es
  // gibt — die Frage, mit der jeder auf diesen Reiter kommt.
  const chip = (k, lab, n, an) => `<button data-rekkammer="${esc(k)}"
      class="${an ? 'on' : ''}">${esc(lab)}<span class="n num">${n}</span></button>`;
  // Sechs Felder in zwei Reihen statt einer gescrollten Leiste: dort standen
  // sechs Wörter in 11,5 px eng aneinander, und „Fügungen" und „Schatten"
  // lagen halb hinter dem Rand. Ein Feld je Kammer ist ein Ziel, das man
  // trifft, und alle sechs sind ohne Wischen zu sehen.
  const filter = `<div class="rek-kammern">
    ${chip('', 'Alle', CHRONICLES.length, !rekKammer)}
    ${gruppen.map(g => chip(g.k, g.def.kurz, g.liste.length, rekKammer === g.k)).join('')}
  </div>`;
  const sicht = gruppen.filter(g => !rekKammer || g.k === rekKammer);
  // ── Der Kopf einer Kammer sagt, was sie misst und wem sie gehört ──
  // „Fügungen" stand über zwölf Karten, und warum „Der Rückenwind" dort
  // steht und nicht im Können, sagte erst das Blatt. Darunter die drei, die
  // in der Kammer am meisten halten: die Säulen oben zählen die ganze Tafel,
  // und wer die Form hält, ist nicht zwingend der, der das Können hält.
  const kopfVon = g => {
    const n = {};
    g.liste.forEach(d => { const h = holders[d.id];
      if(h) (h.pids || [h.pid]).forEach(pid => { n[pid] = (n[pid] || 0) + 1; }); });
    const vorn = Object.keys(n).filter(pid => pmap()[pid])
      .sort((a, b) => n[b] - n[a] || pname(a).localeCompare(pname(b))).slice(0, 3);
    const vergeben = g.liste.filter(d => holders[d.id]).length;
    return `<div class="rek-gruppe ${esc(g.k)}">
      <span class="rek-g-ic">${svgI(g.def.ic)}</span>
      <span class="rek-g-n">${esc(g.def.pl)}</span>
      <span class="rek-g-z num">${g.liste.length}</span>
    </div>
    <div class="rek-g-sub ${esc(g.k)}">
      <span class="rek-g-satz">${esc(g.def.satz || '')}${vergeben < g.liste.length
        ? ` · ${g.liste.length - vergeben} offen` : ''}</span>
      ${vorn.length ? `<span class="rek-g-vorn">${vorn.map(pid =>
        `<span data-tplayer="${esc(pid)}">${avGr(pmap()[pid], 20)}<b class="num">${n[pid]}</b></span>`).join('')}</span>` : ''}
    </div>`;
  };
  return leiste + filter + sicht.map(g => kopfVon(g)
    + `<div class="rek-liste">${g.liste.map(karte).join('')}</div>`).join('');
}

// ── Wo der Halter im Feld steht ─────────────────────────────────────
// Eine Karte nannte den Wert des Halters und sonst nichts: ob der Zweite
// knapp dahinter liegt oder weit weg, stand erst im Blatt. Der Streifen ist
// das Bauteil „Wo im Feld" des Belegs [§C27] — jeder im Rennen ein Punkt,
// der Halter groß am rechten Ende —, daneben der Erste, der ihn nicht hält,
// mit seinem Wert. Gelesen wird dieselbe Reihenfolge, aus der Podest und
// Verfolger des Blatts kommen (`chronicleRang`); keine zweite Rechnung.
//
// Drei Belege haben ein eigenes Bild, weil sie etwas anderes erzählen
// (`_rekBildHtml`); für alle übrigen bleibt der Streifen. Vorher trug jede
// der rund sechzig Karten denselben Streifen, und beim Durchscrollen war ein
// Lauf von dreizehn Siegen nicht von einer Quote zu unterscheiden.
function _rekBildHtml(ev, zweiter){
  const t = String(ev || ''), zahl = s => {
    const m = String(s || '').match(/^[+\u2212\u00b1-]?(\d+(?:,\d+)?)/);
    return m ? parseFloat(m[1].replace(',', '.')) : null; };
  const w = zahl(t), z = zahl(zweiter);
  // Ein Lauf: so viele Glieder wie er lang ist. Matt, was der Zweite auch
  // geschafft hat, hell der Vorsprung. Über dreißig wären sie Striche.
  if(/ in Folge| im ständigen Wechsel/.test(t) && w >= 2 && w <= 30)
    return `<div class="rek-kette" aria-hidden="true">${Array.from({length:w}, (_, i) =>
      `<i${z != null && i < z && z < w ? ' class="z"' : ''}></i>`).join('')}</div>`;
  // Ein Unterschied: von dem Wert, der sonst gilt, zu dem dieses Rekords.
  // Alle auf derselben Strecke von 0 bis 100 %, sonst sähen acht Punkte
  // so weit aus wie dreiunddreißig.
  const st = t.match(/(\d+)(?:\s?%)?[^·,%\d]*(?:\d+ )?statt (\d+)\s?%/) || t.match(/(\d+) % in [^·,]*, sonst (\d+) %/);
  const vl = t.match(/(\d+) von (\d+) gewonnen, sonst (\d+) %/);
  const paar = vl ? [Math.round(100 * vl[1] / vl[2]), +vl[3]] : st ? [+st[1], +st[2]] : null;
  if(paar && paar[0] !== paar[1]){
    const [x, y] = paar;
    return `<div class="rek-weg" aria-hidden="true" style="--a:${Math.min(x, y)};--b:${Math.max(x, y)};--v:${y};--n:${x}">`
      + `<span class="rek-weg-b${x < y ? ' ab' : ''}"></span><span class="rek-weg-v"></span><i></i></div>`;
  }
  // Ein Anteil: ein Balken bis 100 %, der Strich ist der Zweite.
  if(/^\d+ %(?!-)/.test(t))
    return `<div class="rek-anteil" aria-hidden="true" style="--n:${w}"><i></i>${
      z != null && /^\d+ %(?!-)/.test(String(zweiter)) ? `<span class="rek-anteil-z" style="--v:${z}"></span>` : ''}</div>`;
  return '';
}
function _rekFeldHtml(d, h){
  try {
    const rang = chronicleRang(d.id) || [];
    const wer = new Set(h.pids || [h.pid]), nach = Array.isArray(rang) && rang.find(r => !wer.has(r.pid));
    const bild = _rekBildHtml(h.ev, nach && nach.ev);
    if(!bild && (!Array.isArray(rang) || rang.length < 3)) return '';
    const feld = bild || belegFeldHtml(rang.map(r => ({v:r.wert, t:'', er:wer.has(r.pid)})));
    if(!feld) return '';
    const p = nach && pmap()[nach.pid];
    return `<div class="rek-feld">${feld}${p
      ? `<span class="rek-zw">vor ${esc(p.name)} <b class="num">${esc(_chronKurz(nach.ev))}</b></span>` : ''}</div>`;
  } catch(e){ return ''; }
}

// Die Saison-Matrix: Zeilen sind Spieler, Spalten Monate, Zellen Titel.
// Zeilen sind die aktive Liga; wer seine Karriere beendet hat, steht in
// einer eigenen Karte am Ende, zu, wie unter Gesamt, Positionen und Teams
// [§C40] — dieselbe Tabelle, nur mit seinen Zeilen. In der Matrix der
// aktiven Liga stand er sonst zwischen denen, die um die nächste Chronik
// spielen, und konnte nie mehr eine Zelle dazubekommen.
// Die Spalten: die letzten acht Monate oder alle Monate des gewählten Jahres
// (`chronikJahr`), älteste links, wie eine Zeitleiste. Vorher endete die
// Tabelle beim achten Monat zurück, und ein älterer war in ihr nicht mehr zu
// finden: nach neun Monaten fehlte der erste, nach zwei Jahren sechzehn.
const LCHRON_SPALTEN = 8;
function _lchronSpalten(){
  const all = allSeasonTitles();           // neueste zuerst
  const imJahr = chronikJahr ? all.filter(T => String(T.sid).slice(0, 4) === chronikJahr) : [];
  return (imJahr.length ? imJahr : all.slice(0, LCHRON_SPALTEN)).reverse();
}
// Die Wahl steht erst da, wenn es mehr Monate gibt, als die Tabelle zeigt.
// Sie sieht aus wie die Saisonleiste, denn sie tut dasselbe [§C27].
function _lchronJahreHtml(){
  const all = allSeasonTitles();
  if(all.length <= LCHRON_SPALTEN) return '';
  const jahre = [...new Set(all.map(T => String(T.sid).slice(0, 4)))];
  const wahl = jahre.includes(chronikJahr) ? chronikJahr : '';
  return `<div class="saisonwahl" role="tablist" aria-label="Jahr der Chronik wählen">${[''].concat(jahre).map(j =>
    `<button type="button" role="tab" class="${j === wahl ? 'on' : ''}" aria-selected="${j === wahl}" data-chronikjahr="${esc(j)}">${esc(j || 'Zuletzt')}</button>`).join('')}</div>`;
}
function ligaChronikMatrixHtml(){
  const cols = _lchronSpalten();
  if(!cols.length) return '';
  const rows = _lchronZeilen(cols);
  const aktiv = rows.filter(pid => ligaAktiv(pid));
  const ruhe = rows.length - aktiv.length;
  return `${_lchronJahreHtml()}${_lchronBilanzHtml(cols, aktiv)}${_lchronTabelle(cols, aktiv)}`
    + (ruhe ? `<div class="ruhe-ende">${einblickHtml('ruhe_chronik', ruhe === 1 ? 'ein Spieler' : ruhe + ' Spieler')}</div>` : '');
}
// Die vier Stufen über der Tabelle, jede in der Farbe ihrer Felder,
// mit der Zahl der Felder, die sie trägt. Sie sind Legende und Wähler in
// einem: ein Tippen hebt die Felder dieser Stufe hervor, noch einmal zeigt
// wieder alle. Vorher stand die Legende klein unter der Tabelle, brach auf
// dem Telefon in zwei Zeilen und erklärte die Farben erst, nachdem man sie
// gelesen hatte.
function _lchronBilanzHtml(cols, rows){
  const je = {};
  rows.forEach(pid => cols.forEach(T => {
    const st = chronikEintragVon(T, pid) ? chronikZellStufe(T, pid) : '';
    if(st) je[st] = (je[st] || 0) + 1;
  }));
  return `<div class="lc-bilanz" role="group" aria-label="Stufe hervorheben">${LC_STUFEN.map(st =>
    `<button type="button" data-kl="${st}" data-lcnur="${st}" aria-pressed="${chronikNur === st}"${je[st] ? '' : ' disabled'}>`
    + `<span>${esc(CHRONIK_KLASSE_NAME[st])}</span><b class="num">${je[st] || 0}</b></button>`).join('')}</div>`;
}
// Was ein Eintrag für den Platz in der Tabelle wiegt, nach seiner Stufe. Eine
// Schattenseite bringt niemanden nach vorn.
const LC_GEWICHT = {legendaer:5, selten:2, besonders:1};
// Die Zeilen der Matrix: alle, die in einer der sichtbaren Spalten einen
// Eintrag halten. Vorn steht, wer viele und wertvolle hält: jeder Eintrag
// zählt, nach seiner Stufe gewichtet, drei legendäre also mehr als sechs
// besondere. Geordnet war sie nach dem Prestige der Felder. Das zählt fast
// nur die Monate, weil jede Chronik denselben Grundwert bringt [§C39]: wer
// sechsmal grau stand, lag vor dem, der dreimal Gold trug. Bei Gleichstand
// entscheidet das Prestige der Felder, dann der Name.
function _lchronZeilen(cols){
  const seen = {}, rang = {}, wert = {};
  cols.forEach(T => T.awarded.forEach(a => {
    seen[a.pid] = (seen[a.pid] || 0) + 1;
    rang[a.pid] = (rang[a.pid] || 0) + (LC_GEWICHT[chronikStufe(a.titleId)] || 0);
  }));
  Object.keys(seen).forEach(pid => { wert[pid] = cols.reduce((s, T) => {
    const a = chronikEintragVon(T, pid);
    return s + (a ? chronikPunkte(a.titleId, a.wert, a.tage) : 0); }, 0); });
  // Nur wer in einer der Spalten einen Eintrag hält. Wer gewertet wurde und
  // leer ausging, stand als Zeile aus lauter Strichen da — wie in der Leiste
  // der Rekorde zählt nur, wer etwas hält.
  return Object.keys(seen)
    .filter(pid => pmap()[pid] && seen[pid] > 0)
    .sort((a,b) => rang[b] - rang[a]
                || wert[b] - wert[a]
                || pname(a).localeCompare(pname(b)));
}
// Die Tabelle selbst. Der Kopf jeder Spalte ist eine Säule: so hoch, wie der
// Monat Einträge trägt, geteilt nach den vier Stufen, die Zahl darüber; die
// Köpfe nebeneinander sind damit ein Diagramm. Die laufende Spalte ist
// getönt, weil ihre Felder bis zum Monatsende noch wechseln können. Ein
// leeres Feld sagt zweierlei: ein stiller Platz mit Strich heißt gewertet
// ohne Eintrag, gar nichts heißt in diesem Monat nicht gewertet — vorher
// stand in beiden Fällen derselbe Strich, und wer einen Monat ausgesetzt
// hatte, sah aus wie einer, der leer ausging.
//
// Das Feld trägt die Farbe seiner Stufe [§C39] und, wenn der
// Spieler im selben Monat mehr hält, deren Zahl („+2"). Unter dem Namen
// stehen seine Monate als schmaler Streifen (`.lc-zug`), einer je Spalte in
// der Farbe seines Felds: die Namen stehen, die Monate laufen durch, und wer
// nach links wischt, sieht weiter, was rechts liegt. Kein Prestige daneben:
// die Zahlen liefen gegen die Reihenfolge und lasen sich als Fehler.
const LC_STUFEN = ['legendaer', 'selten', 'besonders', 'schatten'];
function _lchronTabelle(cols, rows){
  if(!rows.length) return '';
  const gewertet = cols.map(T => new Set((T.awarded || []).map(a => a.pid).concat(T.empty || [])));
  const hoch = Math.max(1, ...cols.map(T => T.awarded.length));
  const saeule = T => {
    const je = {};
    (T.awarded || []).forEach(a => { const st = chronikStufe(a.titleId); if(st) je[st] = (je[st] || 0) + 1; });
    const n = LC_STUFEN.reduce((x, st) => x + (je[st] || 0), 0);
    return n ? `<span class="lc-st" style="height:${Math.max(n > 3 ? 14 : 8, Math.round(T.awarded.length / hoch * 30))}px">${LC_STUFEN.filter(st => je[st]).map(st =>
      `<i data-kl="${st}" style="flex-grow:${je[st]}"></i>`).join('')}</span>` : '';
  };
  const live = cols.some(T => T.live);
  return `
    <div class="lc-leiste" role="group" aria-label="Zu einem Monat springen" hidden><i></i>${cols.map(T => `<button type="button">${esc(String(T.label).slice(0, 3))}</button>`).join('')}</div>
    <div class="lchron-wrap"${chronikNur ? ` data-nur="${esc(chronikNur)}"` : ''}>
      <table class="lchron" style="--n:${cols.length}">
        <thead><tr><th>Spieler</th>${cols.map((T, k) =>
          // Der Monat trägt sein Jahr: nach dem zweiten Oktober stünden sonst
          // zwei Spalten „OKT" nebeneinander, und welche welche ist, sagte
          // erst ein Tipp auf den Kopf.
          `<th class="${T.live ? 'live' : ''}" data-season-table="${esc(T.sid)}" style="--s:${k}"><span class="lc-sl"><span class="lc-z num">${T.awarded.length}</span>${saeule(T)}</span>`
          + `<span class="lc-m">${esc(String(T.label).split(' ')[0].slice(0,3))}<span class="lc-j">’${esc(String(T.sid).slice(2, 4))}</span></span></th>`
        ).join('')}</tr></thead>
        <tbody>
          ${rows.map((pid, z) => {
            // Die Zeile ist Geschichte bis zum Ende des letzten Monats, in dem
            // sie einen Eintrag trägt (`data-bis`, [§C40]): ein Ruheständler
            // darf in ihr stehen, solange dieser Monat vor seinem
            // Karriereende zu war.
            const bis = Math.max(...cols.filter(T => T.awarded.some(x => x.pid === pid)).map(T => seasonEnd(T.sid).getTime()));
            const zellen = cols.map(T => chronikEintragVon(T, pid));
            // Die Stufe des FELDS, nicht die seines Eintrags [§C39]: die
            // höchste Klasse, die der Spieler im Monat hält. Der Streifen
            // unter dem Namen trägt dieselben Farben, die man in der Zeile
            // sieht.
            const stufen = cols.map((T, k) => zellen[k] ? chronikZellStufe(T, pid) : '');
            return `<tr${isFinite(bis) ? ` data-bis="${bis}"` : ''} style="--z:${z}">
            <td class="who" data-tplayer="${esc(pid)}"><div class="w">${avHtml(pmap()[pid])}`
              + `<span class="wt"><span>${esc(pname(pid))}</span><span class="lc-zug" aria-hidden="true">${
                  stufen.map(st => `<i${st ? ` data-kl="${st}"` : ''}></i>`).join('')}</span></span></div></td>
            ${cols.map((T, k) => {
              const a = zellen[k];
              if(!a) return `<td class="${T.live ? 'live' : ''}">${gewertet[k].has(pid) ? '<span class="lc-dash">–</span>' : ''}</td>`;
              const kl = stufen[k];
              const t = titleTone(CHRONIK_STUFE_TON[kl] || a.tone);
              const mehr = T.awarded.filter(x => x.pid === pid).length - 1;
              return `<td class="${T.live ? 'live' : ''}"><span class="lc-cell${T.live?' live':''}" style="--tt:${t.c};--ttr:${t.rgb};--s:${k}"${
                kl ? ` data-kl="${esc(kl)}"` : ''}
                data-season-table="${esc(T.sid)}" data-lcvon="${esc(pid)}">
                <span class="i">${svgI(a.ic)}</span>
                <span class="n">${esc(a.short || a.name)}</span>${mehr > 0 ? `<i class="lc-mehr num">+${mehr}</i>` : ''}</span></td>`;
            }).join('')}
          </tr>`; }).join('')}
        </tbody>
      </table>
    </div>
    <div class="lc-fuss">${live ? '<span class="live">läuft noch</span>' : ''}<span class="ohne">ohne Eintrag</span></div>`;
}
// Die Karte der Ruheständler: dieselben Spalten, nur ihre Zeilen [§C40].
function ruhestandChronikHtml(){
  const cols = _lchronSpalten();
  return _lchronTabelle(cols, _lchronZeilen(cols).filter(pid => !ligaAktiv(pid)));
}

// Ans rechte Ende scrollen: die jüngste Saison interessiert am meisten,
// ältere holt man sich durch Wischen nach rechts. Ein gewähltes Jahr beginnt
// im Januar: dort will man es von vorn lesen.
//
// Die Spalten sind so breit, dass immer ganze ins Bild passen
// (11-chronik.css). Gewischt wird frei: eine Weile rasteten sie an der
// Namensspalte ein, und jede Bewegung endete woanders, als der Finger sie
// losließ. Über der Tabelle steht jeder Monat in einer Leiste, ein Fenster
// darin zeigt, welche im Bild sind: ein Tippen springt hin, ein Ziehen fährt
// durch. Vorher sagte ein Strich unter der Tabelle nur, dass es mehr gibt.
function chronikMatrixScrollen(root){
  (root || document).querySelectorAll('.lchron-wrap').forEach(lw => {
    const vor = lw.previousElementSibling, leiste = vor && vor.classList.contains('lc-leiste') ? vor : null;
    if(!leiste) return;
    const fenster = leiste.firstElementChild, monate = [...leiste.querySelectorAll('button')];
    let bild = 0, von = -1, amEnde = true, breite = lw.clientWidth;
    // Jedes Mal neu gemessen: wer das Telefon dreht, bekommt andere Spalten.
    const mass = () => { const nb = lw.querySelector('th').offsetWidth, weg = lw.scrollWidth - lw.clientWidth;
      return {weg, spalte:(lw.scrollWidth - nb) / monate.length, anteil:(lw.clientWidth - nb) / Math.max(1, lw.scrollWidth - nb)}; };
    const stand = () => {
      bild = 0;
      const {weg, spalte, anteil} = mass(), x = lw.scrollLeft, erster = Math.round(x / spalte), sicht = Math.round(anteil * monate.length);
      amEnde = weg - x < 3;
      lw.classList.toggle('links', x > 3);
      leiste.hidden = weg < 8;
      fenster.style.width = (anteil * 100).toFixed(2) + '%';
      fenster.style.transform = `translateX(${(Math.min(1, Math.max(0, x / Math.max(1, weg))) * (1 / anteil - 1) * 100).toFixed(1)}%)`;
      if(erster !== von){ von = erster; monate.forEach((b, k) => b.classList.toggle('on', k >= erster && k < erster + sicht)); }
    };
    lw.onscroll = () => { if(!bild) bild = requestAnimationFrame(stand); };
    // Ziehen in der Leiste fährt die Tabelle unter dem Finger mit; ohne Weg
    // ist es ein Tippen und holt den Monat in die Mitte.
    let ab = null;
    leiste.onpointerdown = e => { ab = {x:e.clientX, zieht:false}; };
    leiste.onpointermove = e => {
      if(!ab || !e.buttons || (!ab.zieht && Math.abs(e.clientX - ab.x) < 6)) return;
      ab.zieht = true;
      const r = leiste.getBoundingClientRect(), {weg, anteil} = mass();
      lw.scrollLeft = weg * ((e.clientX - r.left) / r.width - anteil / 2) / (1 - anteil);
    };
    monate.forEach((b, k) => { b.onclick = () => {
      if(ab && ab.zieht) return;
      const {spalte, anteil} = mass();
      lw.scrollTo({left:(k + .5 - anteil * monate.length / 2) * spalte, behavior:matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
    }; });
    if(!chronikJahr) lw.scrollLeft = lw.scrollWidth;
    stand();
    // Beim Drehen des Telefons werden die Spalten anders breit, und derselbe
    // Weg in Pixeln stand auf einer halben. Es bleibt der erste Monat im Bild.
    if(typeof ResizeObserver === 'function') new ResizeObserver(() => {
      if(!lw.clientWidth || lw.clientWidth === breite) return;
      const {weg, spalte} = mass();
      breite = lw.clientWidth;
      lw.scrollLeft = amEnde ? weg : von * spalte;
      stand();
    }).observe(lw);
  });
}

// Ein Feld der Tabelle: was ein Spieler in einem Monat hält. Oben der
// Eintrag, der zählt, mit seinem Prestige, darunter die übrigen. Ein Tippen
// auf ein Feld öffnete den ganzen Monat mit allen Spielern, und was hinter
// „+9" steckt, musste man sich dort zusammensuchen. Der Streifen oben führt
// durch seine Monate, der Knopf am Ende zum ganzen Monat.
function showSpielerMonat(pid, sid){
  const T = seasonTitles(sid), a = chronikEintragVon(T, pid);
  if(!a) return showSeasonTable(sid);
  _sheetSetReopen(()=>showSpielerMonat(pid, sid));
  const punkte = x => chronikUeberschattet(T, x) ? 0 : chronikPunkte(x.titleId, x.wert, x.tage);
  const alle = T.awarded.filter(x => x.pid === pid), p = punkte(a);
  const rest = alle.filter(x => x !== a).sort((x, y) => punkte(y) - punkte(x));
  const platte = x => _titlePlateHtml(x, {sid, ohneName:true, schatten:chronikUeberschattet(T, x), prestige:x === a ? p : null});
  openSheet(`
    <div class="lc-kopf">${avHtml(pmap()[pid])}<div class="blatt-kopf-t"><h3>${esc(pname(pid))}</h3>
      <div class="sheet-sub">${esc(T.label)} · ${alle.length === 1 ? 'ein Eintrag' : alle.length + ' Einträge'}</div></div></div>
    ${_chronStreifenHtml(pid, sid)}
    <div class="tplates">${platte(a)}</div>
    ${rest.length ? blattAbschnittHtml('', 'Außerdem in diesem Monat') + `<div class="tplates">${rest.map(platte).join('')}</div>` : ''}
    ${blattFussHtml([{label:'Ganzer Monat', prim:true, attr:`data-season-table="${esc(sid)}"`}, {label:'Schließen', zu:true, attr:'id="lcZu"'}])}
  `);
  const sh = document.getElementById('sheet');
  _bindChronikClicks(sh);
  document.getElementById('lcZu').onclick = () => closeSheet();
  const hier = sh.querySelector('.chron-cell.hier'), streifen = hier && hier.parentElement;
  if(streifen) streifen.scrollLeft = hier.offsetLeft - (streifen.clientWidth - hier.offsetWidth) / 2;
}

function showLigaChronik(){
  _sheetSetReopen(()=>showLigaChronik());
  const cols = _lchronSpalten();
  const holders = chronicleHolders();
  const recs = CHRONICLES.filter(d => holders[d.id]);
  const recHtml = ligaRekordeHtml(false);
  const matrix = ligaChronikMatrixHtml();

  if(!matrix){
    openSheet(`${blattKopfHtml({ic:'scroll', ton:'gold', titel:'Liga-Chronik',
      unter:recs.length ? recs.length + ' Liga-Rekorde · noch keine Saison mit Chronik' : 'Noch keine Saison mit Chronik'})}
      ${recHtml || emptyState('scroll','Sobald ein Monat gespielt ist, füllt sich die Chronik')}`);
    _bindChronikClicks(document.getElementById('sheet'));
    return;
  }
  const total = cols.reduce((n,T) => n + T.awarded.length, 0);
  openSheet(`
    ${blattKopfHtml({ic:'scroll', ton:'gold', titel:'Liga-Chronik',
      unter:cols.length + ' Saison' + (cols.length===1?'':'s') + ' · ' + total + ' Einträge · ' + recs.length + ' Rekorde'})}
    ${matrix}
    ${recHtml}
  `);
  chronikMatrixScrollen(document.getElementById('sheet'));
  _bindChronikClicks(document.getElementById('sheet'));
  einblickBinden(document.getElementById('sheet'));
}

// Klick-Verdrahtung für Chronik-Elemente. `data-tplayer` statt `data-detail`,
// damit die globalen [data-detail]-Handler die Zellen nicht doppelt belegen.
function _bindChronikClicks(root){
  if(!root) return;
  root.querySelectorAll('[data-season-table]').forEach(el => {
    // Ein Feld gehört einem Spieler und öffnet seinen Monat, der Kopf der
    // Spalte den ganzen.
    const von = el.dataset.lcvon, sid = el.dataset.seasonTable;
    el.onclick = (e) => { e.stopPropagation(); sheetNav(()=> von ? showSpielerMonat(von, sid) : showSeasonTable(sid)); };
  });
  // Eine Stufe hervorheben: nur ein Merkmal an der Tabelle, nichts wird neu
  // gezeichnet, und die Tabelle bleibt, wo man sie hingewischt hat.
  root.querySelectorAll('[data-lcnur]').forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      chronikNur = chronikNur === el.dataset.lcnur ? '' : el.dataset.lcnur;
      root.querySelectorAll('[data-lcnur]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lcnur === chronikNur)));
      root.querySelectorAll('.lchron-wrap').forEach(w => { if(chronikNur) w.dataset.nur = chronikNur; else delete w.dataset.nur; });
    };
  });
  root.querySelectorAll('[data-chronikjahr]').forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      if(el.dataset.chronikjahr === chronikJahr) return;
      chronikJahr = el.dataset.chronikjahr;
      if(root.id === 'sheet') showLigaChronik(); else _renderNachEingabe();
    };
  });
  root.querySelectorAll('[data-tplayer]').forEach(el => {
    el.onclick = (e) => { e.stopPropagation(); sheetNav(()=>showPlayer(el.dataset.tplayer)); };
  });
  root.querySelectorAll('[data-tdisz]').forEach(el => {
    el.onclick = (e) => { e.stopPropagation();
      sheetNav(()=>showDisziplin(el.dataset.tdisz, el.dataset.tsid || null)); };
  });
  root.querySelectorAll('[data-chron]').forEach(el => {
    el.onclick = (e) => { e.stopPropagation(); sheetNav(()=>showChronicle(el.dataset.chron)); };
  });
  _chronMehrBinden(root);
  // Das Insignium im Profilkopf ist selbst der Knopf zur Laufbahn [§13.10].
  root.querySelectorAll('[data-prestige]').forEach(el => {
    el.style.cursor = 'pointer';
    el.onclick = (e) => { e.stopPropagation(); sheetNav(()=>showLaufbahn(el.dataset.prestige)); };
  });
}

// Was hinter „N weitere anzeigen" steht, klappt dort auf, wo es steht: die
// Liga-Rekorde im Profil, die Einträge einer Monatstafel, die nicht zählen.
// Der Knopf trägt im Datensatz seine Aufschrift für den geschlossenen Zustand.
function _chronMehrBinden(root){
  root.querySelectorAll('[data-chron-more]').forEach(el => {
    el.onclick = (e) => {
      e.stopPropagation();
      const rest = el.previousElementSibling;
      if(!rest) return;
      const auf = rest.classList.toggle('open');
      el.classList.toggle('open', auf);
      el.setAttribute('aria-expanded', String(auf));
      const tx = el.querySelector('.tx');
      if(tx) tx.textContent = auf ? 'Weniger anzeigen' : el.dataset.chronMore;
    };
  });
}
// Der Rest mit seinem Knopf: `cls` ist die Hülle der Einträge (`tplates`,
// `chron-alle`, …), `inner` sind sie, `n` ist ihre Zahl. Ein einzelner Rest
// steht offen da, ohne Knopf: „1 weiteren anzeigen" war eine Zeile, so hoch
// wie der Eintrag dahinter, die ihn nur versteckte. Ab zwei zählt der Knopf.
function _chronRestHtml(cls, inner, n){
  if(!n) return '';
  if(n === 1) return `<div class="${cls} chron-rest open">${inner}</div>`;
  const zu = n + ' weitere anzeigen';
  return `<div class="${cls} chron-rest">${inner}</div>
    <button class="chron-more" type="button" data-chron-more="${esc(zu)}" aria-expanded="false">
      <span class="tx">${esc(zu)}</span>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"
        stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg>
    </button>`;
}

// ─── §13.6 Marken neben dem Namen (Rangliste) ────────────────────────
// Genau zwei Dinge stehen neben einem Namen, und beide sagen etwas, das
// sonst nirgends in der Zeile steht:
//   1. Meistertitel mit Anzahl — das Lebenswerk. Gold, massiv.
//   2. Der Saisontitel, den er GERADE in dieser Saison hält — gestrichelt,
//      weil er bis zum Monatsende noch kippen kann.
// Die Chronik kommt hier bewusst NICHT vor: sie steht im Profil, und in
// einer 12er-Liga trüge sonst jeder eine Marke — das unterscheidet nichts.
function _playerRankMarks(pid){
  const out = [];
  let rows = [];
  try { rows = seasonTitleHistory(pid) || []; } catch(e){ rows = []; }
  // Meistertitel kommen seit v9.18 direkt aus der Rangliste (seasonChampion),
  // nicht mehr aus der Chronik: Platz 1 ist keine Chronik-Bedingung mehr.
  const champLabels = [];
  rows.forEach(r => { if(!r.live && seasonChampion(r.sid) === pid) champLabels.push(r.label); });
  if(champLabels.length){
    out.push({ic:'crown', tone:'gold', kind:'champ', n:champLabels.length, live:false,
              label: champLabels.length > 1 ? `${champLabels.length}× Meister` : 'Der Meister',
              sub: champLabels.join(', ')});
  }
  const cur = rows.find(r => r.live && r.title);
  if(cur) out.push({ic:cur.title.ic, tone:cur.title.tone, kind:'season', n:1, live:true,
                    label:cur.title.name, sub:`${cur.label} · Stand heute`});
  return out;
}
// Rendert die Marken: nur Icons im Ton der Auszeichnung, mit leichtem Schein
// und optionaler Anzahl. Kein Kasten, kein Rahmen — neben einem Namen soll das
// wie eine Auszeichnung wirken, nicht wie ein Button. Der laufende Titel
// bekommt einen gestrichelten Ring: noch nicht entschieden.
// opts.ohneChamp — die Meistertitel stehen seit [§C26] als Sterne am Avatar.
// Wo das Zeichen läuft, wäre die Krone daneben dieselbe Aussage zweimal.
// In einer Rangliste steht die Marke ohne Beschriftung neben dem Namen. Dort
// heißt sie nur „hält gerade einen Titel" — und das ist nach dem Farbgesetz
// [§C25] Gold. Der Disziplinton hilft erst dort, wo der Name danebensteht:
// in der Chronik und im Profil. `einfarbig` unterscheidet die beiden Fälle.
function _titleMarkHtml(pid, size, opts){
  let marks = _playerRankMarks(pid);
  if(opts && opts.ohneChamp) marks = marks.filter(b => b.kind !== 'champ');
  if(!marks.length) return '';
  return marks.map(b => {
    // `einfarbig` heißt zwei Töne, nicht einer: in der Rangliste steht kein
    // Name neben der Marke, dort soll sie nur sagen „hält gerade einen
    // Titel". Was für ein Titel, verrät erst das Profil — außer es ist eine
    // Schattenseite. Die trägt Rot, sonst hieße eine Flaute dasselbe wie ein
    // Meistertitel. Der Katalog gibt Schattenseiten durchweg tone:'red'.
    const t = (opts && opts.einfarbig)
      ? (b.tone === 'red' ? TITLE_TONES.red : TITLE_TONES.gold)
      : titleTone(b.tone);
    const cls = 'tmark' + (b.live ? ' live' : '') + (b.n > 2 ? ' honor' : '')
              + (size === 'lg' ? ' lg' : '') + (b.tone === 'red' ? ' schatten' : '');
    const cnt = b.n > 1 ? `<i>${b.n}</i>` : '';
    return `<span class="${cls}" style="--tt:${t.c};--ttr:${t.rgb}" title="${esc(b.label + ' · ' + b.sub)}">${svgI(b.ic)}${cnt}</span>`;
  }).join('');
}

// ─── §13.7 Avatar-Ring: der Zustand von JETZT ────────────────────────
//     Ein farbiger Ring um den Avatar sagt in der Liste sofort, wer gerade
//     brennt, wer abstürzt, wer amtierender Meister ist. Anders als Titel
//     und Chroniken ist er FLÜCHTIG — er kann nächste Woche weg sein, und
//     genau das macht ihn spannend.
//
//     Jeder Spieler hat EINEN Ring, aber so viele Zeichen daran, wie er
//     gerade Zustände trägt — nach Priorität geordnet. Vorher stand nur der
//     erste: wer Player of the Week, Team of the Season und Player of the
//     Day zugleich war, zeigte eins davon, und die anderen beiden gab es im
//     Profil nirgends. Die Liste kommt in einem Rutsch für die ganze Liga
//     und wird gecacht.
// Der Ring hatte fuenf Farben fuer sieben Zustaende — Gold, Orange, Rot,
// Lila, Blau — und damit keine Aussage: man musste die Legende kennen, um
// ihn zu lesen. Nach dem Farbgesetz [§C25] gibt es hier nur drei:
//   Gold  — eine Auszeichnung, die derjenige HEUTE traegt
//   Gruen — ein Lauf, der gerade gut geht
//   Rot   — ein Lauf, der gerade schlecht geht
// Damit sagt schon die Farbe, ob der Ring ein Lob oder eine Warnung ist.
const AV_RINGS = {
  champ: {prio:92, tone:'gold', ic:'crown',       label:'Titelverteidiger'},
  blaze: {prio:88, tone:'acid', ic:'flameTriple', label:'Siegesserie'},
  abyss: {prio:86, tone:'red',  ic:'dropTriple',  label:'Niederlagenserie'},
  potw:  {prio:80, tone:'gold', ic:'weekKing',    label:'Player of the Week'},
  hot:   {prio:74, tone:'acid', ic:'flame',       label:'Siegesserie'},
  cold:  {prio:72, tone:'red',  ic:'drop',        label:'Niederlagenserie'},
  potd:  {prio:68, tone:'gold', ic:'dayKing',     label:'Player of the Day'},
  tots:  {prio:64, tone:'gold', ic:'handshake',         label:'Team of the Season'},
};
function avatarRings(){
  // Woche und Tag gehören in den Schlüssel: um 23:59 wird ein Spieler des
  // Tages fertig, am Montag einer der Woche — ohne neue Partie, und ohne
  // sie hielt der Ring den alten bis zur nächsten.
  const jetzt = new Date(), heute = tagKey(jetzt);
  const key = matches.length + '_' + _cache.version + '_' + _wochenKey(jetzt)
    + '_' + heute + (_tagZu(heute) ? 'z' : '');
  if(_cache._avRingKey === key) return _cache._avRing;
  const out = {};
  const put = (pid, kind, sub) => {
    if(!pid) return;
    const def = AV_RINGS[kind];
    if(!def) return;
    (out[pid] = out[pid] || []).push({kind, prio:def.prio, tone:def.tone, ic:def.ic, label:def.label, sub});
  };
  try {
    const gSim = getGlobalSim();
    const pm = pmap();
    const curSid = currentSeason().id;

    // Amtierender Meister = Meistertitel der letzten abgeschlossenen Saison.
    const prevSid = _prevSeasonId(curSid);
    if(prevSid && matchesInSeason(prevSid).length){
      const champPid = seasonChampion(prevSid);
      if(champPid) put(champPid, 'champ', 'Meister ' + seasonLabel(prevSid));
    }

    // Team of the Season der laufenden Saison — beide Hälften.
    const team = _seasonTeamRanking(matchesInSeason(curSid), curSid)[0];
    if(team) team.ids.forEach(id => put(id, 'tots',
      'mit ' + pname(team.ids.find(x => x !== id) || id)));

    // Player of the Week und Player of the Day: je Spieler aus SEINER
    // letzten abgeschlossenen Woche und SEINEM letzten abgeschlossenen
    // Spieltag mit eigenen Partien. Wer dort gewann, trägt das Zeichen, bis
    // ein Zeitraum zu Ende geht, in dem er wieder gespielt und nicht gewonnen
    // hat. Gezählt wurde der letzte Zeitraum der LIGA: Leon war am 21.10.
    // Spieler des Tages, am 22., 23. und 24. spielte die Liga ohne ihn, und
    // sein Zeichen ging an Spieltage, an denen er gar nicht angetreten war.
    // Mehrere tragen es so zugleich, jeder für seinen letzten Spieltag; der
    // Titelverteidiger bleibt einer, die Vorsaison hat nur einen Meister.
    // Ein Zeitraum ohne Sieger nimmt es auch: wer an seinem letzten Tag nicht
    // gewann, trug sonst den Sieg eines älteren, als wäre er es noch.
    // Nach der Zeit der Partie, nicht nach dem Schlüssel: „2027-W10" steht
    // als Text vor „2027-W9", und so trug im März der Sieger der neunten
    // Woche das Zeichen bis in die dreizehnte.
    const laufendeWoche = _wochenKey(Date.now()), tagZu = {}, letzte = {};
    matches.forEach(m => {
      const t = mts(m), w = _wochenKey(m.created_at), d = mdayKey(m);
      if(tagZu[d] === undefined) tagZu[d] = _tagZu(d);
      [m.a1, m.a2, m.b1, m.b2].forEach(pid => {
        if(!pid) return;
        const l = letzte[pid] || (letzte[pid] = {wkT:-Infinity, tgT:-Infinity, wk:null, tg:null});
        if(w !== laufendeWoche && t > l.wkT){ l.wkT = t; l.wk = w; }
        if(tagZu[d] && t > l.tgT){ l.tgT = t; l.tg = d; }
      });
    });
    const wk = _periodWinnerMap(matches, 'week'), tg = _periodWinnerMap(matches, 'day');
    Object.keys(letzte).forEach(pid => {
      const l = letzte[pid];
      if(l.wk && wk[l.wk] === pid) put(pid, 'potw', 'Woche ' + l.wk.split('-W')[1]);
      if(l.tg && tg[l.tg] === pid) put(pid, 'potd', 'Spieltag ' + datumFmt(new Date(l.tg + 'T12:00:00Z'), 'tm'));
    });

    // Serien zuletzt. Eine Siegesserie und eine Niederlagenserie schließen
    // sich aus, neben allem anderen steht die Serie als eigenes Zeichen.
    Object.keys(pm).forEach(id => {
      if(!ligaAktiv(pm[id])) return;
      const cs = gSim.curStreak[id] || 0;
      if(cs >= 8)      put(id, 'blaze', cs + ' Siege in Folge');
      else if(cs >= 5) put(id, 'hot',   cs + ' Siege in Folge');
      else if(cs <= -8) put(id, 'abyss', (-cs) + ' Niederlagen in Folge');
      else if(cs <= -5) put(id, 'cold',  (-cs) + ' Niederlagen in Folge');
    });
  } catch(e){ /* Ring ist Zierde — er darf die Rangliste nie kippen. */ }
  Object.values(out).forEach(l => l.sort((a, b) => b.prio - a.prio));
  _cache._avRingKey = key;
  _cache._avRing = out;
  return out;
}
// Alle Zustände, die jemand gerade trägt, der wichtigste zuerst.
function avRingeOf(pid){
  if(imRuhestand(pid)) return [];
  try { return avatarRings()[pid] || []; } catch(e){ return []; }
}
// Der wichtigste — er färbt den Avatar in Listen und steht im Profil vorn.
function avRingOf(pid){
  return avRingeOf(pid)[0] || null;
}

// Zusatz-Attribute für einen Avatar mit Ring — von avHtml() eingesetzt.
// Der Ring liegt als box-shadow auf dem Avatar selbst: kein zusätzliches
// Element, kein Einfluss auf das Layout der Zeile.
function _avRingAttrs(pid){
  const r = avRingOf(pid);
  if(!r) return null;
  const t = titleTone(r.tone);
  return {
    cls: ' avring r-' + r.kind,
    style: `--tt:${t.c};--ttr:${t.rgb};`,
    attr: ` title="${esc(r.label + ' · ' + r.sub)}"`
  };
}

// [§C25] Eine Seite, eine Farbe: die Siegesserie trägt im Profil die
// Rangfarbe, weil dort schon die Flamme in ihr brennt. Gold bleibt den
// Titeln, Rot der Niederlagenserie — beides sind eigene Aussagen.
function _avRingTon(r){
  return (r.kind === 'blaze' || r.kind === 'hot')
    ? {c:'var(--ak)', rgb:'var(--ak-rgb)'} : titleTone(r.tone);
}

// Die Plätze der Zeichen am Ring, im Uhrzeigersinn von oben, in Grad. Oben
// rechts steht der wichtigste, wo vorher der einzige stand; der zweite
// spiegelt ihn nach links, die nächsten folgen an den Seiten. Oben in der
// Mitte sitzt die Krone der hohen Stufen, unten der Schild mit dem Platz —
// beide bleiben frei. Fünf Plätze, weil es höchstens fünf Zustände zugleich
// gibt: Titelverteidiger, Woche, Tag, Team und eine Serie.
const AV_RING_PLAETZE = [45, -45, 100, -100, 145];
function _avRingMarkenHtml(pid){
  return avRingeOf(pid).slice(0, AV_RING_PLAETZE.length).map((r, i) => {
    const t = _avRingTon(r), w = AV_RING_PLAETZE[i] * Math.PI / 180;
    const x = Math.round(Math.sin(w) * 58), y = Math.round(-Math.cos(w) * 58);
    return `<span class="pp-av-mark" style="--tt:${t.c};--ttr:${t.rgb};--i:${i};`
      + `left:calc(50% + ${x}px);top:calc(50% + ${y}px)" title="${esc(r.label + ' · ' + r.sub)}"><span class="d">${svgI(r.ic)}</span></span>`;
  }).join('');
}

// Erklär-Zeile für den Profilkopf: welcher Ring, warum. Sie nennt den
// wichtigsten Zustand; trägt jemand mehrere, klappt sie auf und nennt jeden
// in derselben Form. Mehrere Zeilen von Anfang an schoben die Elo-Werte
// unter den Rand des ersten Bilds.
function _avRingChipHtml(pid){
  const l = avRingeOf(pid);
  if(!l.length) return '';
  const chip = (r, tag, attr, stil) => {
    const t = _avRingTon(r);
    return `<${tag} class="pp-ring-chip"${attr} style="--tt:${t.c};--ttr:${t.rgb}${stil}">
    <span class="i">${svgI(r.ic)}</span>
    <b>${esc(r.label)}</b><span class="s num">${esc(r.sub)}</span>`;
  };
  if(l.length === 1) return chip(l[0], 'div', '', '') + '\n  </div>';
  return `<div class="pp-ringe">
    ${chip(l[0], 'button', ' type="button" data-ringe aria-expanded="false"', '')}
    <span class="pp-ring-mehr num">+${l.length - 1}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-width="2.5" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></span>
    </button>
    <div class="pp-ring-rest">${l.slice(1).map((r, i) => chip(r, 'div', '', ';--i:' + i) + '</div>').join('')}</div>
  </div>`;
}
function _avRingBinden(root){
  const b = root.querySelector('[data-ringe]');
  if(!b) return;
  b.onclick = (e) => {
    e.stopPropagation();
    const auf = b.parentNode.classList.toggle('open');
    b.setAttribute('aria-expanded', String(auf));
  };
}

