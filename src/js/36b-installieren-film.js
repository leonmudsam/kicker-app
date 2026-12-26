// ╔═══ §10.6 ─── DER FILM: SCHRITT FÜR SCHRITT IN SAFARI ──────────────╗
// Ein kleines iPhone, das still steht [§C47]. Lesbar ist nur, worauf man
// tippt, alles andere ist eine graue Fläche: im ersten Entwurf stand jede
// Zeile von Safari da, und niemand fand die eine, um die es ging.
//
// Alles hängt an einer einzigen Zeitachse, und bewegt werden nur Verschiebung
// und Deckkraft. Vorher schaltete jeder Schritt einen Zustand um und wartete
// dann; das wirkte abgehackt, und zurück ging es nur mit einem Sprung.
const _instZeichen = p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
// Die Zeichen von Safari, nicht die der App [§C41]: man soll sie dort
// wiedererkennen.
const INST_Z = {
  teilen:_instZeichen('<path d="M12 15V3.5M8 7l4-3.8L16 7"/><path d="M8 10.5H6.5A1.5 1.5 0 005 12v7a1.5 1.5 0 001.5 1.5h11A1.5 1.5 0 0019 19v-7a1.5 1.5 0 00-1.5-1.5H16"/>'),
  punkte:_instZeichen('<path stroke-width="3" d="M5 12h.01M12 12h.01M19 12h.01"/>'),
  hoch:_instZeichen('<path stroke-width="3" d="M12 5v.01M12 12v.01M12 19v.01"/>'),
  menue:_instZeichen('<path d="M4 7h16M4 12h16M4 17h10"/>'),
  plus:_instZeichen('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>'),
  zurueck:_instZeichen('<path d="M15 5l-7 7 7 7"/>'),
  vor:_instZeichen('<path d="M9 5l7 7-7 7"/>'),
  buch:_instZeichen('<path d="M12 6c-2-1.5-5-1.5-8-1v13c3-.5 6-.5 8 1 2-1.5 5-1.5 8-1V5c-3-.5-6-.5-8 1zM12 6v13"/>'),
  tabs:_instZeichen('<rect x="4" y="8" width="12" height="12" rx="2.5"/><path d="M8 5.5A1.5 1.5 0 019.5 4H18a2 2 0 012 2v8.5a1.5 1.5 0 01-1.5 1.5"/>'),
  neu:_instZeichen('<path d="M18.5 9A7.2 7.2 0 1 0 19.2 13M19 4.5V9h-4.5"/>'),
  runter:_instZeichen('<path d="M5.5 9l6.5 6.5L18.5 9"/>'),
  weg:_instZeichen('<path d="M6 6l12 12M18 6L6 18"/>'),
  haken:_instZeichen('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  start:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4.8v14.4a1 1 0 001.5.85l11.6-7.2a1 1 0 000-1.7L9.5 3.95A1 1 0 008 4.8z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
  spiel:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5v17l15-8.5z"/></svg>',
  nochmal:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V1L6 6l6 5V7.5a5.5 5.5 0 11-5.5 5.5H4a8 8 0 108-8z"/></svg>'
};
// Die Schritte je Fassung von iOS: das Bild, das Ziel des Fingers und das
// Wort, das man im Telefon sucht. iOS 27 hat Teilen ins Menü links in der
// Adressleiste gelegt, iOS 26 hatte es rechts hinter den drei Punkten, davor
// stand es in der Leiste.
const INST_WEGE = (() => {
  const ende = [['dialog', 'dazu', 'Hinzufügen'], ['home', 'symbol', 'App öffnen']];
  const neu = [['menu', 'teilen', 'Teilen'], ['teilen', 'mehr', 'Mehr anzeigen'], ['mehr', 'home', 'Zum Home-Bildschirm'], ...ende];
  return {
    ios27:[['web', 'leiste', `Auf ${INST_Z.menue} tippen`, 'das Seitenmenü'], ...neu],
    ios26:[['web', 'leiste', `Auf ${INST_Z.punkte} tippen`, 'die drei Punkte'], ...neu],
    ios18:[['web', 'leiste', `Auf ${INST_Z.teilen} tippen`, 'Teilen'], ['teilen', 'home', 'Zum Home-Bildschirm'], ...ende]
  };
})();
// Ein Schritt in Millisekunden: erst kommt das Bild zur Ruhe, dann der
// Rahmen, dann der Finger, dann der Druck.
const INST_TAKT = {rahmen:440, finger:720, ruhe:1240, druck:1700, los:1900};
// Erst hebt der Finger ab, dann bewegt sich das Bild. Gleichzeitig lag der
// Rahmen kurz über dem nächsten Fenster.
const INST_LUFT = 90;
// So weit wischt man für einen Schritt.
const INST_WISCH = 150;

function _instSzene(art, W){
  const alt = art === 'ios18', s26 = art === 'ios26';
  const grau = (...b) => b.map(w => `<div class="fi-grau"><i></i><b style="width:${w}px"></b></div>`).join('');
  const zeile = (k, z, wort) => `<div class="fi-zeile fi-ziel" data-ziel="${k}">${z}${wort}</div>`;
  const rund = (z, ziel) => `<span class="fi-rund${ziel ? ' fi-ziel" data-ziel="leiste' : ''}">${z}</span>`;
  const leiste = alt
    ? rund(INST_Z.zurueck) + rund(INST_Z.vor) + rund(INST_Z.teilen, true) + rund(INST_Z.buch) + rund(INST_Z.tabs)
    : rund(INST_Z.zurueck) + `<div class="fi-adresse">${rund(INST_Z.menue, !s26)}<b></b>${rund(INST_Z.neu)}</div>` + rund(s26 ? INST_Z.punkte : INST_Z.tabs, s26);
  const name = `<div>${INST_NAME}<b></b></div>`;
  return `<div class="fi-iphone${alt ? ' fi-alt' : s26 ? ' fi-26' : ''}" inert aria-hidden="true">
    <div class="fi-heim"><div class="fi-raster">${'<i></i>'.repeat(9)}<div class="fi-neu"><div class="fi-ziel" data-ziel="symbol"><span>${INST_NAME}</span></div></div></div>
      <div class="fi-dock">${'<i></i>'.repeat(4)}</div></div>
    <div class="fi-safari"><div class="fi-seite"><i></i><i></i><i></i><i></i><i></i></div>
      <div class="fi-leiste">${leiste}</div><div class="fi-dunkel"></div>
      <div class="fi-menu"><div>${zeile('teilen', INST_Z.teilen, 'Teilen')}${grau(84, 62, 96)}</div></div>
      <div class="fi-teilen"><div class="fi-kopf"><i class="fi-bild"></i>${name}</div><div class="fi-apps">${'<i></i>'.repeat(5)}</div>
        <div class="fi-kreise">${'<div><i></i><b></b></div>'.repeat(3)}<div class="fi-ziel" data-ziel="mehr"><i>${INST_Z.runter}</i>Mehr anzeigen</div></div>
        <div class="fi-liste">${grau(92, 70)}${zeile('home', INST_Z.plus, 'Zum Home-Bildschirm')}${grau(80)}</div></div>
      <div class="fi-dialog">${alt ? '' : `<div class="fi-schliessen">${INST_Z.weg}</div>`}<div class="fi-dazu"><div class="fi-ziel" data-ziel="dazu">Hinzufügen</div></div>
        <div class="fi-karte"><i class="fi-bild"></i>${name}</div>${alt ? '' : '<div class="fi-karte fi-schalter">Als Web-App öffnen<i></i></div>'}</div></div>
    <div class="fi-app"><div class="fi-app-kopf"><i class="fi-bild"></i>${INST_NAME}</div><div class="fi-app-wahl"></div>
      ${'<div class="fi-app-zeile"><i></i><b></b></div>'.repeat(4)}<div class="fi-app-leiste">${'<i></i>'.repeat(5)}</div></div>
    <i class="fi-insel"></i><i class="fi-strich"></i>
    ${W.map(() => '<i class="fi-rahmen"><b></b></i><i class="fi-finger"></i>').join('')}</div>`;
}

function _instFilm(box, art){
  const W = INST_WEGE[art], N = W.length, alt = art === 'ios18', ruhig = _bewegungRuhig(), bahnen = [];
  box.innerHTML = `<div class="inst-buehne">${_instSzene(art, W)}<button type="button" class="inst-los" aria-label="Schritte abspielen">${INST_Z.start}</button></div>
    <div class="inst-striche">${W.map((w, i) => `<button type="button" aria-label="Schritt ${i + 1} von ${N}"><span><i></i></span></button>`).join('')}</div>
    <div class="inst-wort"><div class="inst-worte" aria-hidden="true">${W.map((w, i) => `<div><i>${i + 1}</i><span>${w[2]}</span></div>`).join('')}<div><i>${INST_Z.haken}</i><span>Fertig</span></div></div>
      <span class="inst-ton" aria-live="polite"></span><button type="button" class="inst-halt"></button></div>`;
  const eins = q => box.querySelector(q), alle = q => [...box.querySelectorAll(q)];
  const telefon = eins('.fi-iphone'), buehne = eins('.inst-buehne'), halt = eins('.inst-halt'), ton = eins('.inst-ton'), striche = alle('.inst-striche button');

  // ── Wann was beginnt ──
  // Der Weg zum Home-Bildschirm hat zwei Bewegungen und bekommt mehr Zeit,
  // der erste Schritt keine: sein Bild steht schon.
  const vorlauf = i => W[i][0] === 'home' ? 700 : i ? 0 : -260, T = [0];
  W.forEach((w, i) => T.push(T[i] + vorlauf(i) + INST_TAKT.los));
  // Vor dem Abspielen ist Schritt 1 schon markiert, nur der Finger fehlt.
  // Von dort läuft der Film los.
  const ANFANG = vorlauf(0) + INST_TAKT.finger, ENDE = T[N] + 760;
  const RUHE = [...W.map((w, i) => T[i] + vorlauf(i) + INST_TAKT.ruhe), ENDE];

  // Eine Eigenschaft eines Elements über den ganzen Film, je Teil
  // [Beginn, Dauer, Wert, Kurve].
  const WEICH = 'cubic-bezier(.32,.72,0,1)', SANFT = 'cubic-bezier(.4,0,.2,1)', RAUS = 'cubic-bezier(.4,0,1,1)';
  const bahn = (el, eig, wert, teile) => {
    const k = [{offset:0, [eig]:wert}];
    for(const [ab, dauer, neu, kurve] of teile){
      k.push({offset:ab / ENDE, [eig]:wert, easing:kurve || WEICH}, {offset:Math.min(1, (ab + dauer) / ENDE), [eig]:neu});
      wert = neu;
    }
    k.push({offset:1, [eig]:wert});
    const a = el.animate(k, {duration:ENDE, fill:'both'});
    a.pause(); a.currentTime = 0; bahnen.push(a);
  };
  // Teile, die mit einem Bild beginnen: [Bild, später, Dauer, Wert, Kurve].
  // Ein Bild, das diese Fassung nicht hat, fällt weg.
  const ab = bild => bild === 'app' ? T[N] : T[W.findIndex(w => w[0] === bild)];
  const mit = (...l) => l.filter(x => ab(x[0]) !== undefined).map(([bild, spaeter, ...rest]) => [ab(bild) + INST_LUFT + spaeter, ...rest]);
  // Die Lage eines Elements im Telefon, ohne die laufenden Verschiebungen.
  const flaeche = el => {
    let x = 0, y = 0;
    for(let e = el; e && e !== telefon; e = e.offsetParent){ x += e.offsetLeft; y += e.offsetTop; }
    return {x, y, b:el.offsetWidth, h:el.offsetHeight};
  };

  // ── Safari ──
  bahn(eins('.fi-menu'), 'opacity', 0, mit(['menu', 0, 140, 1, SANFT], ['teilen', 0, 150, 0, SANFT]));
  bahn(eins('.fi-menu'), 'transform', 'scale(.24)', mit(['menu', 0, 480, 'scale(1)'], ['teilen', 0, 260, 'scale(.94)', SANFT]));
  bahn(eins('.fi-menu > div'), 'opacity', 0, mit(['menu', 90, 260, 1, SANFT]));
  bahn(eins('.fi-dunkel'), 'opacity', 0, mit(['teilen', 0, 440, .5, SANFT], ['dialog', 0, 440, .64, SANFT], ['home', 0, 380, 0, SANFT]));
  bahn(eins('.fi-teilen'), 'transform', 'translateY(280px) scale(1)', mit(['teilen', 0, 600, `translateY(${alt ? 0 : 62}px) scale(1)`],
    ['mehr', 0, 560, 'translateY(0px) scale(1)'], ['dialog', 0, 600, 'translateY(-9px) scale(.93)'], ['home', 0, 340, 'translateY(280px) scale(.93)', RAUS]));
  if(!alt){
    bahn(eins('.fi-kreise'), 'opacity', 1, mit(['mehr', 0, 170, 0, SANFT]));
    bahn(eins('.fi-liste'), 'opacity', 0, mit(['mehr', 130, 300, 1, SANFT]));
    bahn(eins('.fi-liste'), 'transform', 'translateY(34px)', mit(['mehr', 60, 520, 'translateY(0px)']));
  }
  bahn(eins('.fi-dialog'), 'transform', 'translateY(280px)', mit(['dialog', 0, 600, 'translateY(0px)'], ['home', 0, 380, 'translateY(280px)', RAUS]));
  // ── Der Home-Bildschirm ──
  // Er liegt schon darunter: Safari zieht sich nach unten zusammen, dann
  // setzt sich das Symbol, und aus ihm öffnet sich die App.
  bahn(eins('.fi-safari'), 'transform', 'translateY(0px) scale(1)', mit(['home', 330, 520, 'translateY(-26px) scale(.16)', SANFT]));
  bahn(eins('.fi-safari'), 'opacity', 1, mit(['home', 600, 210, 0, SANFT]));
  bahn(eins('.fi-heim'), 'transform', 'scale(1.12)', mit(['home', 330, 640, 'scale(1)'], ['app', 0, 560, 'scale(1.07)']));
  bahn(eins('.fi-neu'), 'opacity', 0, mit(['home', 760, 200, 1, SANFT]));
  bahn(eins('.fi-neu'), 'transform', 'scale(.5)', mit(['home', 760, 460, 'scale(1)', 'cubic-bezier(.3,1.3,.5,1)']));
  const symbol = flaeche(eins('[data-ziel=symbol]')), app = eins('.fi-app');
  app.style.transformOrigin = (symbol.x + symbol.b / 2) + 'px ' + (symbol.y + symbol.h / 2) + 'px';
  bahn(app, 'opacity', 0, mit(['app', 0, 130, 1, SANFT]));
  bahn(app, 'transform', 'scale(.166)', mit(['app', 0, 620, 'scale(1)']));

  // ── Rahmen, Finger, Wort und Strich je Schritt ──
  const rahmen = alle('.fi-rahmen'), finger = alle('.fi-finger'), worte = alle('.inst-worte > div'), balken = alle('.inst-striche i');
  W.forEach(([bild, z], i) => {
    const ziel = eins(`[data-ziel="${z}"]`), f = flaeche(ziel), r = rahmen[i], fi = finger[i], a = T[i] + vorlauf(i), los = T[i + 1];
    if(bild === 'teilen' && !alt) f.y += 62;
    const eng = `scale(${1 - 4 / f.b},${1 - 4 / f.h})`, weit = g => `scale(${1 + g / f.b},${1 + g / f.h})`;
    r.style.cssText = `left:${f.x}px;top:${f.y}px;width:${f.b}px;height:${f.h}px;border-radius:${getComputedStyle(ziel).borderTopLeftRadius}`;
    bahn(r, 'opacity', 0, [[a + INST_TAKT.rahmen, 280, 1, SANFT], [los, 190, 0, SANFT]]);
    bahn(r, 'transform', weit(20), [[a + INST_TAKT.rahmen, 460, 'scale(1,1)'], [a + INST_TAKT.druck, 150, eng, SANFT], [los, 300, weit(16)]]);
    bahn(r.firstElementChild, 'opacity', 0, [[a + INST_TAKT.druck, 130, .2, SANFT], [los, 220, 0, SANFT]]);
    bahn(ziel, 'transform', 'scale(1,1)', [[a + INST_TAKT.druck, 150, eng, SANFT], [los, 320, 'scale(1,1)']]);
    // Der Finger kommt von schräg unten, drückt und hebt genau dort wieder
    // ab. Er trifft die untere rechte Ecke: in der Mitte verdeckte er das
    // Zeichen, das man suchen soll.
    const [dx, dy] = f.b > 120 ? [f.b - 20, f.h / 2] : z === 'dazu' ? [f.b - 14, f.h - 4] : z === 'mehr' ? [f.b / 2 + 12, 33] : [f.b / 2 + 11, f.h / 2 + 12];
    fi.style.left = f.x + dx + 'px'; fi.style.top = f.y + dy + 'px';
    bahn(fi, 'opacity', 0, [[a + INST_TAKT.finger, 240, 1, SANFT], [los + 30, 190, 0, SANFT]]);
    bahn(fi, 'transform', 'translate(12px,20px) scale(1.3)', [[a + INST_TAKT.finger, 460, 'translate(0px,0px) scale(1)'],
      [a + INST_TAKT.druck, 150, 'translate(0px,0px) scale(.76)', SANFT], [los, 220, 'translate(0px,0px) scale(1.16)', SANFT]]);
    const von = i ? T[i] : ANFANG;
    bahn(balken[i], 'transform', 'translateX(-106%)', [[von, los - von, 'translateX(0%)', 'linear']]);
  });
  worte.forEach((e, i) => {
    bahn(e, 'opacity', i ? 0 : 1, [...(i ? [[T[i] + 110, 240, 1, SANFT]] : []), ...(i < N ? [[T[i + 1], 130, 0, SANFT]] : [])]);
    bahn(e, 'transform', i ? 'translateY(9px)' : 'translateY(0px)', [...(i ? [[T[i] + 110, 380, 'translateY(0px)']] : []), ...(i < N ? [[T[i + 1], 150, 'translateY(-7px)', SANFT]] : [])]);
  });

  // ── Abspielen, anhalten, an eine Stelle gleiten ──
  let zeit = 0, beginn = 0, laeuft = false, uhr = 0, bild = 0, dabei = -1;
  const jetzt = () => laeuft ? Math.min(ENDE, document.timeline.currentTime - beginn) : zeit;
  const schritt = x => { let i = 0; while(i < N && x >= T[i + 1]) i++; return i; };
  const setze = x => { zeit = Math.max(0, Math.min(ENDE, x)); bahnen.forEach(a => { a.currentTime = zeit; }); };
  const melde = () => {
    const n = schritt(jetzt()), am = jetzt() >= ENDE;
    // Der Knopf zum Abspielen liegt nur vor dem Start auf dem Bild; danach
    // steht er neben dem Schritt und verdeckt nichts.
    box.classList.toggle('inst-bereit', !laeuft && !ruhig && zeit <= ANFANG);
    if(n !== dabei){
      dabei = n;
      ton.textContent = n < N ? `Schritt ${n + 1}: ${W[n][3] ? `Auf ${W[n][3]} tippen` : W[n][2]}` : 'Fertig';
      striche.forEach((e, k) => k === n ? e.setAttribute('aria-current', 'step') : e.removeAttribute('aria-current'));
    }
    const wort = laeuft ? 'Anhalten' : am ? 'Noch einmal' : 'Abspielen';
    if(halt.getAttribute('aria-label') === wort) return;
    halt.setAttribute('aria-label', wort);
    halt.innerHTML = laeuft ? INST_Z.pause : am ? INST_Z.nochmal : INST_Z.spiel;
  };
  const plan = () => {
    clearTimeout(uhr); melde();
    if(!laeuft) return;
    const x = jetzt();
    if(x >= ENDE) return stopp();
    uhr = setTimeout(plan, Math.max(20, (T.find(y => y > x + 5) ?? ENDE) - x + 5));
  };
  function stopp(){
    cancelAnimationFrame(bild); clearTimeout(uhr);
    const x = jetzt(); laeuft = false;
    bahnen.forEach(a => a.pause()); setze(x); melde();
  }
  // Alle Bahnen bekommen denselben Beginn, sonst laufen Finger und Bild
  // auseinander.
  function spiel(){
    cancelAnimationFrame(bild);
    if(zeit >= ENDE) setze(ANFANG);
    beginn = document.timeline.currentTime - zeit;
    bahnen.forEach(a => { a.play(); a.startTime = beginn; });
    laeuft = true; plan();
  }
  function gleite(ziel, dauer, dann){
    stopp();
    if(ruhig){ setze(ziel); melde(); return; }
    const von = zeit, t0 = performance.now();
    const f = n => {
      const p = Math.min(1, Math.max(0, (n - t0) / dauer));
      setze(von + (ziel - von) * (1 - (1 - p) ** 3)); melde();
      if(p < 1) bild = requestAnimationFrame(f); else if(dann) dann();
    };
    bild = requestAnimationFrame(f);
  }
  // Wer weniger Bewegung wünscht, bekommt die Schritte als stehende Bilder.
  striche.forEach((e, k) => { e.onclick = () => ruhig ? gleite(RUHE[k]) : gleite(T[k] + Math.max(0, vorlauf(k)) + INST_TAKT.rahmen, 420, spiel); });
  eins('.inst-los').onclick = spiel;
  halt.onclick = () => laeuft ? stopp() : ruhig ? gleite(RUHE[(schritt(zeit) + 1) % (N + 1)]) : spiel();

  // ── Wischen ──
  // Der Film folgt dem Finger, losgelassen gleitet er zum nächsten Schritt.
  const lage = x => {
    if(x <= RUHE[0]) return 0;
    for(let i = 0; i < N; i++) if(x <= RUHE[i + 1]) return i + (x - RUHE[i]) / (RUHE[i + 1] - RUHE[i]);
    return N;
  };
  const zurZeit = l => { l = Math.max(0, Math.min(N, l)); const i = Math.min(N - 1, Math.floor(l)); return RUHE[i] + (l - i) * (RUHE[i + 1] - RUHE[i]); };
  let g = null;
  buehne.addEventListener('pointerdown', e => {
    if(e.button || g) return;
    g = {id:e.pointerId, ab:e.clientX, x:e.clientX, y:e.clientY, zuletzt:e.clientX, um:e.timeStamp, tempo:0, lief:laeuft, zieht:false};
  });
  buehne.addEventListener('pointermove', e => {
    if(!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if(!g.zieht){
      if(Math.abs(dx) < 7 || Math.abs(dx) < Math.abs(dy)) return;
      g.zieht = true; stopp(); g.von = lage(zeit); g.x = e.clientX;
      try { buehne.setPointerCapture(e.pointerId); } catch(f){}
      return;
    }
    g.tempo = .6 * g.tempo + .4 * (e.clientX - g.zuletzt) / Math.max(1, e.timeStamp - g.um);
    g.zuletzt = e.clientX; g.um = e.timeStamp;
    setze(zurZeit(g.von - dx / INST_WISCH)); melde();
  });
  const lass = e => {
    if(!g || e.pointerId !== g.id) return;
    const x = g; g = null;
    if(!x.zieht){ if(e.type === 'pointerup' && !e.target.closest('.inst-los')) halt.click(); return; }
    // Gemessen ab der Berührung: unter Last kommen von einem kurzen Wisch nur
    // ein oder zwei Meldungen an, und das Tempo allein erkannte ihn nicht.
    const l = lage(zeit), weg = e.clientX - x.ab, schnell = Math.abs(x.tempo) > .35 && e.timeStamp - x.um < 90;
    const nach = e.type === 'pointercancel' ? Math.round(l) : !schnell && Math.abs(weg) <= 28 ? Math.round(x.von)
      : weg < 0 || (schnell && x.tempo < 0) ? Math.max(Math.ceil(l - .001), Math.floor(x.von) + 1) : Math.min(Math.floor(l + .001), Math.ceil(x.von) - 1);
    gleite(RUHE[Math.max(0, Math.min(N, nach))], 380, x.lief && nach < N ? spiel : null);
  };
  buehne.addEventListener('pointerup', lass);
  buehne.addEventListener('pointercancel', lass);
  // Im Hintergrund liefe er weiter und wäre beim Zurückkommen vorbei.
  const weg = () => { if(document.hidden) stopp(); };
  document.addEventListener('visibilitychange', weg);

  setze(ruhig ? RUHE[0] : ANFANG); melde();
  return {
    stopp, jetzt, takt:{T, RUHE, ENDE, ANFANG},
    ende(){ stopp(); document.removeEventListener('visibilitychange', weg); bahnen.forEach(a => a.cancel()); }
  };
}
