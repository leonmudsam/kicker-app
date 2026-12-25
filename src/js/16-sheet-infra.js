// ╔═══ §6.1 ─── DETAIL-SHEET-INFRASTRUKTUR ─────────────────────────────╗
//     Bottom-Sheet-System mit Swipe-to-close. openSheet()/closeSheet().
// ╚═════════════════════════════════════════════════════════════════════════╝
// ── Sheet-Navigations-Stack (v9.2) ──────────────────────────────────
// Ermöglicht ÜBERLAPPENDE Sheets: ein Kind-Sheet (z.B. Spielerprofil aus dem
// Recap) legt sich „über" das aktuelle. closeSheet() — egal ob Button, Swipe
// oder Backdrop — geht dann Schritt für Schritt EINE Ebene zurück, statt alles
// zu schließen. Kein zweites DOM-Sheet nötig: pro Ebene merken wir uns eine
// reopen-Funktion und bauen das Eltern-Sheet frisch auf (Handler werden korrekt
// neu gebunden). Das einzelne #sheet + die Swipe-Geste bleiben unverändert.
let _sheetStack = [];      // {fn, scroll, hoehen, titel} der darunterliegenden Sheets (unten→oben)
let _sheetReopen = null;   // wie das AKTUELL sichtbare Sheet neu gebaut wird
let _sheetPopping = false; // true, während closeSheet ein Eltern-Sheet wiederherstellt
// Jeder stapelbare Sheet-Builder meldet zu Beginn, wie er sich neu öffnen lässt.
function _sheetSetReopen(fn){ _sheetReopen = (typeof fn === 'function') ? fn : null; }
// Aktuelles Sheet (samt Scroll-Position) auf den Stack legen. `ueber`
// öffnet, was beim Weitergehen über dem Blatt lag und dafür zuging: die
// Story, die Auszeichnung. Ohne das kam man aus einem Profil, das man aus
// einer Story geöffnet hatte, in den Feed zurück und suchte die Story unter
// zweihundert Karten neu.
//
// Die Abschnitte des Profils außerhalb des Bilds haben nur eine geschätzte
// Höhe (`content-visibility`, 06-misc.css). Wer nach einer Viertelsekunde
// zurückging, stand deshalb im Profil an einer anderen Stelle: der Browser
// glich die Schätzung aus, während man schon hinsah. Der Stapel merkt sich
// deshalb auch die Höhen, wie sie waren.
const _blattTeile = sheet => sheet ? [...sheet.querySelectorAll('.pp-player>.pp-sec')] : [];
function _pushCurrentSheet(ueber){
  if(!_sheetReopen) return;
  const sheet = document.getElementById('sheet');
  const fn = _sheetReopen;
  _sheetStack.push({ fn: typeof ueber === 'function' ? () => { fn(); try { ueber(); } catch(e){} } : fn,
    scroll: sheet ? sheet.scrollTop : 0, hoehen: _blattTeile(sheet).map(t => t.getBoundingClientRect().height), titel: _blattTitel(sheet) });
}
// Die Überschrift eines Blatts, wie die Leiste sie nennt: oben als Titel,
// sobald der Kopf weggescrollt ist, und im Blatt darüber neben dem Pfeil
// zurück. Der erste Kopf im Blatt gilt — ein Blatt hat genau einen
// (`blattKopfHtml`, Rückblick, Profil, Duo).
const BLATT_TITEL = '.blatt-kopf h3, .rcp-month, .pp-name, h3';
function _blattTitel(root){
  const h = root && root.querySelector(BLATT_TITEL);
  return h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
}
// Der Titel kommt in die Leiste, wenn der Kopf unter ihr verschwindet —
// wie in den Blättern des Telefons. Vorher stand in einem langen Blatt,
// etwa dem Wochenrückblick, nach dem ersten Wischen nirgends mehr, wessen
// Woche oder wessen Profil man gerade liest. Ein Beobachter statt eines
// Scroll-Lauschers: er meldet sich zweimal, nicht in jedem Bild, und
// liest keine Geometrie, die das frische Blatt erst ausrechnen müsste.
function _titelBeobachten(sheet){
  if(sheet._titelBeob){ sheet._titelBeob.disconnect(); sheet._titelBeob = null; }
  const leiste = sheet.querySelector('.sheet-leiste');
  const t = leiste && leiste.querySelector('.sheet-titel');
  const h = sheet.querySelector(BLATT_TITEL);
  if(!t || !h || typeof IntersectionObserver === 'undefined') return;
  t.textContent = _blattTitel(sheet);
  const io = new IntersectionObserver(e => {
    const x = e[e.length - 1];
    // Nur nach oben weg: unter dem Rand steht er noch vor einem.
    leiste.classList.toggle('titel-an', !x.isIntersecting && x.boundingClientRect.top < (x.rootBounds ? x.rootBounds.top : 0));
  }, {root:sheet, rootMargin:'-46px 0px 0px 0px'});
  io.observe(h);
  sheet._titelBeob = io;
}
// Der Tag des Feeds in der Leiste, klein oben links: im Feed stand nach dem
// ersten Wischen unter zwanzig Karten nirgends mehr, von welchem Tag die
// Karte vor einem ist, und der Kopf „Gestern 09.12.26" lag drei Bildschirme
// weiter oben. Es gilt der letzte Tageskopf, der unter der Leiste
// verschwunden ist; kommt er zurück, gilt wieder der davor. Wie der Titel
// des Profils über einen Beobachter, nicht in jedem Bild. Die Köpfe kommen
// mit den Karten nach und nach dazu, jeder Aufruf beobachtet die neuen.
// Beobachtet wird alles von weit oben bis unter die Leiste, nicht das
// Fenster: ein Sprung über einen Kopf hinweg (zurück aus einer Story an die
// alte Stelle) ließ ihn vorher und nachher außerhalb des Fensters, der
// Beobachter meldete nichts, und oben stand noch der Tag davor.
function _feedTagOben(liste){
  const sheet = liste && liste.closest('.sheet');
  const leiste = sheet && sheet.querySelector('.sheet-leiste');
  if(!leiste || typeof IntersectionObserver === 'undefined') return;
  let tag = leiste.querySelector('.sheet-tag');
  if(!tag){
    tag = document.createElement('div');
    tag.className = 'sheet-tag'; tag.setAttribute('aria-hidden', 'true');
    leiste.insertBefore(tag, leiste.firstChild);
  }
  if(!liste._tagBeob){
    const weg = liste._tagWeg = new Set();
    liste._tagBeob = new IntersectionObserver(e => {
      e.forEach(x => { if(x.isIntersecting) weg.add(x.target); else weg.delete(x.target); });
      let letzter = null;
      liste.querySelectorAll('.nf-tag').forEach(k => { if(weg.has(k)) letzter = k; });
      if(letzter){
        const t = s => { const el = letzter.querySelector(s); return el ? el.textContent.trim() : ''; };
        tag.innerHTML = `<b>${esc(t('.nf-tag-wt'))}</b> ${esc(t('.nf-tag-dt'))}`;
      }
      leiste.classList.toggle('tag-an', !!letzter);
    }, {root:sheet, rootMargin:`100000px 0px ${46 - Math.round(sheet.clientHeight)}px 0px`});
  }
  liste.querySelectorAll('.nf-tag').forEach(k => {
    if(k._tagBeobachtet) return;
    k._tagBeobachtet = true; liste._tagBeob.observe(k);
  });
}
// Sauberer Übergang beim Stapeln/Zurückgehen: aktuelles Sheet nach unten
// „schließen", Inhalt tauschen, neues Sheet hochschieben — genau wie beim
// normalen Öffnen/Schließen (kein hartes Aufpoppen). swapFn ersetzt den Inhalt
// (ruft intern openSheet + ggf. Scroll-Restore).
let _sheetAnimating = false;
// Einmal auf das ENDE einer Transition warten, mit Timer als Rückfall.
// Ein reiner `setTimeout(200)` ist nicht dasselbe wie „die Animation ist
// fertig": der Timer läuft ab dem Aufruf, die CSS-Transition erst ab dem
// nächsten Style-Flush. Der Rückstand ist klein, aber er reicht — der
// Inhaltstausch fiel damit zuverlässig in die letzten Bilder des
// Zuschiebens und fror sie ein. Gemessen kostet der Umbau des Feeds 86 ms
// Hauptthread; mitten in einer laufenden Transition sind das rund fünf
// verlorene Bilder, und genau das sieht man als Hänger.
// Der Timer bleibt als Rückfall: `transitionend` kommt nicht, wenn die
// Transition gar nicht startet (gleicher Wert, `prefers-reduced-motion`,
// Element im Hintergrund-Tab), und dann dürfte das Sheet nie mehr zurück.
function _afterTransition(el, prop, ms, fn){
  // Derselbe Knoten wird für jedes Blatt und jeden Snap wiederverwendet.
  // Ein neuer Übergang besitzt daher nur EINEN Abschluss je Eigenschaft:
  // alte Listener und Rückfall-Timer dürfen nicht bis zum nächsten Öffnen
  // mitlaufen und dessen transitionend als ihren eigenen Abschluss nehmen.
  const wartend = el._transitionAb || (el._transitionAb = {});
  if(wartend[prop]) wartend[prop]();
  let fertig = false;
  let rueckfall;
  const ab = () => {
    if(fertig) return;
    fertig = true;
    el.removeEventListener('transitionend', los);
    clearTimeout(rueckfall);
    if(wartend[prop] === ab) delete wartend[prop];
  };
  const los = (e) => {
    if(e && e.target !== el) return;              // Kinder animieren mit
    if(e && e.propertyName && e.propertyName !== prop) return;
    if(fertig) return;
    ab();
    fn();
  };
  wartend[prop] = ab;
  el.addEventListener('transitionend', los);
  rueckfall = setTimeout(los, ms + 60);
  return ab;
}
function _animateSheetSwap(swapFn){
  const sheet = document.getElementById('sheet');
  const bg = document.getElementById('sheetBg');
  // Kein sichtbares Sheet oder schon eine Animation aktiv → sofort tauschen.
  if(!sheet || !bg || !bg.classList.contains('show') || _sheetAnimating
    || window.matchMedia('(prefers-reduced-motion:reduce)').matches){ swapFn(); return; }
  const auf = sheet._auf;
  _sheetAnimating = true;
  if(sheet._swipeCleanup){ sheet._swipeCleanup(); sheet._swipeCleanup=null; }
  sheet.classList.remove('is-dragging');
  // 1) aktuelles Sheet nach unten (schließen)
  sheet.style.transition = 'transform .2s cubic-bezier(.4,0,1,1)';
  sheet.style.transform = 'translateY(100%)';
  _afterTransition(sheet, 'transform', 200, () => {
    // Ein direkt geöffnetes oder geschlossenes Blatt gehört nicht mehr zu
    // diesem Übergang. Auch das nächste Bild muss den Besitzer nachsehen.
    if(sheet._auf !== auf) return;
    // 2) Der geparkte Zustand wird ZUERST gezeichnet, dann getauscht. Ohne
    //    das eigene Bild liegt der Block des Umbaus noch im Bild, in dem das
    //    Sheet unten ankommt, und der Sprung nach unten ruckelt am Ende.
    sheet.style.transition = 'none';
    requestAnimationFrame(() => {
      if(sheet._auf !== auf) return;
      try { swapFn(); } catch(e){}
      const neuAuf = sheet._auf;
      _sheetAnimating = true;
      sheet.style.transform = 'translateY(100%)';
      void sheet.offsetWidth; // Reflow, damit die Aufwärts-Transition greift
      // 3) hochschieben (öffnen)
      sheet.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1)';
      sheet.style.transform = 'translateY(0)';
      _afterTransition(sheet, 'transform', 300, () => {
        if(sheet._auf !== neuAuf) return;
        sheet.style.transition=''; sheet.style.transform=''; _sheetAnimating=false;
      });
    });
  });
}
// Vorwärts-Navigation: aktuelles Sheet stapeln, dann Kind sauber „öffnen".
// Ersetzt das frühere Schließen-und-neu-öffnen-Muster bei Navigationen.
function sheetNav(openChild, ueber){
  const sheet = document.getElementById('sheet');
  const stacking = sheet && sheet.classList.contains('show') && _sheetReopen && !_sheetPopping;
  if(stacking){
    _pushCurrentSheet(ueber);
    _animateSheetSwap(() => { try { openChild(); } catch(e){ _sheetStack.pop(); } });
  } else {
    try { openChild(); } catch(e){ _sheetStack.pop(); }
  }
}
window.sheetNav = sheetNav;

// Der Kopf eines Abschnitts im Blatt [§C27]: ein leises Zeichen und der
// Name. Jedes Blatt baute ihn selbst — als Inline-Style im
// Duo-Blatt, als `.pp-sec-title` im Rekord-Blatt, als `.aw-list-label` im
// Award-Blatt — und kein zweites sah aus wie das erste.
// Eine Zahl daneben nimmt er nicht an [§C45]: „Liga-Titel · 2 Titel“ über
// zwei Pokalen und „Nicht vergeben · 19“ über neunzehn Zeilen zählten, was
// darunter schon stand, und wer eine Zahl rechts sah, las sie als Wert.
function blattAbschnittHtml(ic, titel){
  return `<div class="blatt-abschn">${ic ? svgI(ic) : ''}<span>${esc(titel)}</span></div>`;
}

// Die Regel auf Abruf [§C45]: was gezählt wird, über welchen Zeitraum, ab
// wann jemand in die Wertung kommt und was es an Prestige bringt. Es stand
// als Tabelle und Absatz zwischen Halter und Grafik, und ein Blatt las sich
// wie eine Anleitung, bevor es sagte, wer vorn liegt. Zugeklappt am Ende
// steht es dort, wo man nachsieht, und nicht im Weg. Ein `<details>`: es
// öffnet ohne Skript und ohne Warten [§C43].
//   o.saetze  Erklärungen als HTML, schon maskiert
//   o.zeilen  [[Aufschrift, Wert als HTML]]
function regelFaltHtml(o){
  const saetze = (o.saetze || []).filter(Boolean);
  const zeilen = (o.zeilen || []).filter(z => z && z[1]);
  if(!saetze.length && !zeilen.length) return '';
  return `<details class="bl-regel"><summary>${svgI('info')}<span>So wird gezählt</span></summary>`
    + `<div class="bl-regel-in">${saetze.map(x => `<p>${x}</p>`).join('')}${zeilen.length
      ? `<dl>${zeilen.map(([l, v]) => `<dt>${esc(l)}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}</div></details>`;
}

// ── Die Bedingung mit ihrer Zahl [§C45] ──────────────────────────────
// Die Bedingung steht groß im Blatt, und die eine Zahl, an der sie hängt,
// ging im Satz unter: „Siegquote mindestens 20 Prozentpunkte unter der des
// Vormonats, ab 8 Partien im Vormonat" las man zweimal, um zu sehen, dass
// die 20 zählt und die 8 nur die Teilnahme ist. Fett ist genau eine Stelle,
// die nach „mindestens" oder „höchstens", sonst die erste Zahl; ein Rekord
// ohne Zahl („Längste Siegesserie …") bleibt, wie er ist. Der Katalog trägt
// keine Auszeichnung im Text: er steht auch in Listen und wird maskiert.
// Das Prozentzeichen bleibt an seiner Zahl: „mindestens 75" stand am
// Zeilenende und „%" allein am Anfang der nächsten.
function bedingungHtml(cond){
  const zahl = '(?:\\d[\\d.,:]*|(?:zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)(?:mal)?(?![a-zäöüß]))'
    + '(?:\u00A0%|(?: [a-zäöü]+en)? [A-ZÄÖÜ][\\wäöüß]*)?';
  const s = esc(cond || '').replace(/ %/g, '\u00A0%');
  const m = s.match(new RegExp('((?:[Mm]indestens|[Hh]öchstens) )(' + zahl + ')')) || s.match(new RegExp('()((?=\\d)' + zahl + ')'));
  if(!m) return s;
  const i = m.index + m[1].length;
  return s.slice(0, i) + '<b>' + m[2] + '</b>' + s.slice(i + m[2].length);
}

// Der Kopf eines Blatts [§C27]: die Zeichenkachel in der Farbe der Rolle,
// der Titel, darunter Zeitraum und Art. Blätter hatten fünf Köpfe — ein
// leuchtender Kreis über der Mitte im Award-Blatt, ein nackter Titel im
// Rekord-Blatt, ein Kasten mit Zeichen darunter im Chronik-Blatt, ein
// 48-px-Gesicht neben „Awards" im Profil, und im Partie-Blatt der Stand als
// Überschrift. Wer zwei nacheinander öffnete, fand nichts an derselben
// Stelle. Ein Blatt über einen Menschen (Profil, Duo, Rückblick, Story)
// behält seinen Heldenkopf: dort ist das Gesicht die Überschrift.
function blattKopfHtml(o){
  return `<div class="blatt-kopf">${o.ic ? zkHtml(o.ic, 'g', o.ton || '') : ''}
    <div class="blatt-kopf-t"><h3>${esc(o.titel)}</h3>${
      o.unter ? `<div class="sheet-sub">${esc(o.unter)}</div>` : ''}</div></div>`;
}
// Der Fuß: der Weg weiter, höchstens zwei Knöpfe, der wichtigere gefüllt.
// Vorher führten Namen irgendwo im Blatt weiter, und nicht jedes Blatt
// hatte einen Weg in die Partie oder das Profil, von dem es handelt.
// Schließen (`zu`) steht immer zuletzt, rechts, wo der Daumen ist, und
// neben ihm steht EIN Weg: der gefüllte, sonst der erste. Ein Fun Fact trug
// „Zur Ewigen Tafel", „Zum Profil" und ein rundes Kreuz — drei Knöpfe, zwei
// Formen von Schließen in der App, und die Wörter brachen bei 390 px. Am
// Ende eines Blatts, einer Story oder eines Popovers schwebt der Fuß [§C27]
// (`.sheet > .blatt-fuss:last-of-type`).
//   knoepfe  [{label, ic, attr, prim, zu}]
function blattFussHtml(knoepfe){
  const alle = (knoepfe || []).filter(Boolean);
  const zu = alle.find(b => b.zu);
  const wege = alle.filter(b => !b.zu);
  const k = zu ? [wege.find(b => b.prim) || wege[0], zu].filter(Boolean) : wege.slice(0, 2);
  if(!k.length) return '';
  // `data-zu` markiert den Weg hinaus: trägt ihn der Fuß am Ende, weicht
  // das Kreuz oben in der Leiste (05-nav-sheet.css). Zwei Knöpfe, die
  // dasselbe tun, oben und unten, ließen fragen, ob sie Verschiedenes tun.
  return `<div class="blatt-fuss${k.length === 1 ? ' eins' : ''}">${k.map(b =>
    `<button type="button" class="btn${b.prim ? '' : ' ghost'}"${b.zu ? ' data-zu' : ''} ${b.attr || ''}>${
      b.ic ? svgI(b.ic) : ''}${esc(b.label)}</button>`).join('')}</div>`;
}
// Die Partie als Bühne [§C27]: die Sieger links und hell, die Verlierer
// rechts und leiser, der Stand groß in der Mitte, darunter Zeit, Abstand
// und Siegchance. Ein Bauteil für das Award-Blatt einer Partie und das
// Blatt der Partie selbst. Im Award-Blatt standen die Teams als volle
// Farbbalken mit Initialen — `.aw-mini-av` hatte keine einzige Regel —,
// im Partie-Blatt als zwei graue Kästen neben einem Stand als Überschrift.
//   m        die Partie, o.zeile der Satz darunter, o.marke das Wort über den
//            Siegern (Standard „Sieger"), o.gleich keiner liegt vorn
function buehneHtml(m, o){
  o = o || {};
  // `gleich`: keiner liegt vorn (Erzfeinde mit gleich vielen Siegen) — dann
  // steht keine Seite zurück und keine trägt eine Marke.
  const siegA = m.winner === 'A';
  const marke = o.gleich ? '' : (o.marke != null ? o.marke : 'Sieger');
  const seite = (ids, sieg) => `<div class="buehne-s${sieg || o.gleich ? ' sieg' : ' nied'}" data-team="${esc(ids.slice().sort().join('|'))}">
      <span class="buehne-marke">${sieg ? esc(marke) : ''}</span>
      <span class="buehne-paar">${ids.map(id => { const p = pmap()[id]; return p ? avHtml(p, '', {}) : ''; }).join('')}</span>
      <span class="buehne-n">${ids.map(id => esc(pname(id))).join('<br>')}</span></div>`;
  const a = seite([m.a1, m.a2], siegA), b = seite([m.b1, m.b2], !siegA);
  // Der Stand steht in der Reihenfolge der Seiten: links A, rechts B.
  return `<div class="buehne">${a}<div class="buehne-stand num">${m.score_a}<i>:</i>${m.score_b}</div>${b}${
    o.zeile ? `<div class="buehne-zeile num">${esc(o.zeile)}</div>` : ''}</div>`;
}

// ── Die Tastatur ─────────────────────────────────────────────────────
// Auf dem Telefon legt sie sich über den unteren Teil des Fensters; was sie
// verdeckt, zeigt der sichtbare Ausschnitt (visualViewport) nicht mehr. Unter
// 80 px ist es keine Tastatur, sondern die Adressleiste, die ein- und
// ausfährt. Ein Blatt und eine Frage (`.dlg-bg`) rücken um ihre Höhe nach
// oben, sonst läge das Namensfeld eines neuen Spielers darunter. Die Höhe
// steht deshalb an genau diesen Elementen (`--tastatur`) und nicht am
// Wurzelknoten: dort rechnete jede Änderung den Stil der ganzen Seite neu,
// die Seite wurde während der Fahrt der Tastatur in jedem Schritt höher, und
// das geschlossene Blatt fuhr als leerer Balken hinter ihr mit nach oben.
let _tastaturHoch = 0, _tastaturMerk = 0, _tastaturKommt = false;
function _sheetTastatur(){
  const vv = window.visualViewport; if(!vv) return;
  const zu = window.innerHeight - vv.height, hoch = zu > 80 ? Math.round(zu) : 0;
  if(hoch) _tastaturMerk = hoch;
  if(!!hoch !== !!_tastaturHoch) document.getElementById('botnav').classList.toggle('tippt', !!hoch);
  _tastaturHoch = hoch;
  const wert = (hoch ? Math.max(0, Math.round(zu - vv.offsetTop)) : 0) + 'px';
  document.querySelectorAll('#sheet, .dlg-bg').forEach(e => {
    if((e.style.getPropertyValue('--tastatur') || '0px') !== wert) e.style.setProperty('--tastatur', wert);
  });
}
if(window.visualViewport){
  // Nachgesehen wird nur, wenn sich die Tastatur selbst ändert: fährt die
  // Adressleiste ein, während jemand scrollt, bleibt die Seite in seiner Hand.
  window.visualViewport.addEventListener('resize', () => {
    const vor = _tastaturHoch; _sheetTastatur(); if(vor !== _tastaturHoch) _feldPlanen(140);
  });
  window.visualViewport.addEventListener('scroll', _sheetTastatur);
}
// ── Jedes Textfeld über der Tastatur [§C27] ─────────────────────────
// Das Blatt rückt hoch (oben), aber ein Feld auf der Seite selbst oder tief
// in einem langen Blatt lag trotzdem unter der Tastatur oder hinter der
// Leiste oben: der Browser schiebt nur so weit, dass der Cursor irgendwo im
// Fenster steht. `_feldSichtbar` holt das Feld in den Teil, den man sieht,
// und lässt es stehen, wenn es dort schon steht.
// Geschoben wird höchstens einmal je Feld: auf der Seite mit der Tastatur
// zusammen, nach ihrer letzten Höhe (`_tastaturMerk`), sonst, wenn sie steht.
// Vorher fuhr die Seite bei jedem Schritt der Tastatur neu an und beim
// Wechsel zwischen zwei Feldern noch einmal: beim Aufstellen rutschte sie bei
// jedem Spieler ein Stück.
const _FELD_TEXT = /^(text|search|password|email|number|tel|url)$/;
function _textfeld(){
  const el = document.activeElement;
  return el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && _FELD_TEXT.test(el.type || 'text'))) ? el : null;
}
// Wohin die Seite gerade fährt. Wer währenddessen misst, rechnet mit dem
// Ziel, nicht mit dem Stand mitten in der Fahrt.
let _seiteZiel = null;
const _seiteRest = () => _seiteZiel == null ? 0 : _seiteZiel - window.scrollY;
// Der Teil, den man sieht: unter der Leiste oben, über der Tastatur — auch
// über der, die gerade erst kommt.
function _sichtbereich(){
  const vv = window.visualViewport || {height:window.innerHeight, offsetTop:0}, leiste = document.querySelector('.appbar');
  const hoch = _tastaturKommt && !_tastaturHoch ? window.innerHeight - (_tastaturMerk || Math.round(window.innerHeight * .47)) : vv.height;
  return {oben:Math.max(vv.offsetTop, leiste ? leiste.getBoundingClientRect().bottom : 0) + 8, unten:vv.offsetTop + hoch - 8};
}
// Beim Aufstellen steht die ganze Aufstellung an einem Platz, solange die
// Tastatur offen ist: alle vier Felder zwischen der Leiste und ihr, dann
// verschiebt kein Feld die Seite mehr. Ist das Telefon zu klein dafür, stehen
// die beiden Felder des Teams oben, in dem man gerade ist.
function _aufstellungSchub(el, oben, unten){
  const bau = el.closest('.builder'), felder = [...bau.querySelectorAll('[data-combo]')].map(f => f.getBoundingClientRect());
  const top = bau.getBoundingClientRect().top, erst = felder[0].top, letzt = felder[felder.length - 1].bottom;
  const passt = letzt - erst <= unten - oben;
  if(!passt) return el.closest('.team-block').querySelector('[data-combo]').getBoundingClientRect().top - oben;
  return Math.max(top - oben, letzt - unten);
}
function _feldSichtbar(sofort){
  const el = _textfeld(); if(!el || !window.visualViewport || el.closest('.dlg-bg')) return;
  // „Sofort“ wartet auch nicht auf eine Fahrt, die schon läuft.
  if(sofort && _seiteZiel != null){ window.scrollTo({top:_seiteZiel, behavior:'instant'}); _seiteZiel = null; }
  const blatt = el.closest('#sheet'), rest = blatt ? 0 : _seiteRest(), r = el.getBoundingClientRect();
  const {oben, unten} = blatt ? {oben:visualViewport.offsetTop + 12, unten:visualViewport.offsetTop + visualViewport.height - 16} : _sichtbereich();
  const steht = r.top - rest >= oben && r.bottom - rest <= unten, aufstellung = el.closest('.builder');
  // Die Aufstellung geht mit der Tastatur an ihren Platz, auch wenn das eine
  // Feld schon zu sehen wäre: das nächste wäre es nicht.
  if(steht && !(aufstellung && _tastaturKommt && !_tastaturHoch)) return;
  const d = Math.round(aufstellung ? _aufstellungSchub(el, oben, unten) : r.top - Math.max(oben, (oben + unten - r.height) / 2));
  const wie = sofort || _bewegungRuhig() ? 'auto' : 'smooth';
  if(blatt){ blatt.scrollBy({top:d, behavior:wie}); return; }
  const ziel = Math.max(0, window.scrollY + d);
  if(Math.abs(ziel - (_seiteZiel ?? window.scrollY)) < 3) return;
  _seitePlatz(ziel);
  _seiteZiel = ziel;
  window.scrollTo({top:ziel, behavior:wie});
  if(wie === 'auto') _seiteZiel = null;
}
// Ein Feld am Ende der Seite ließe sich nicht über die Tastatur schieben:
// dort ist die Seite zu Ende. Sie bekommt genau den Platz, der fehlt, und
// gibt ihn zurück, wenn die Tastatur zu ist.
let _seitePolster = false;
function _seitePlatz(ziel){
  const fehlt = ziel - (document.documentElement.scrollHeight - window.innerHeight);
  if(fehlt <= 0) return;
  const app = document.getElementById('app');
  app.style.paddingBottom = Math.ceil(parseFloat(getComputedStyle(app).paddingBottom) + fehlt) + 'px';
  _seitePolster = true;
}
// Steht die Tastatur, wird einmal nachgesehen: liegt das Feld frei, bewegt
// sich nichts. Ist sie zu, geht der Platz am Ende der Seite wieder.
let _feldPlan = 0;
function _feldPlanen(ms){ clearTimeout(_feldPlan); _feldPlan = setTimeout(_tastaturSteht, ms); }
function _tastaturSteht(){
  if(_seiteZiel != null && Math.abs(_seiteRest()) > 1 && !_tastaturSteht.wartete){ _tastaturSteht.wartete = true; _feldPlanen(420); return; }
  _tastaturSteht.wartete = false; _tastaturKommt = false; _seiteZiel = null;
  _feldSichtbar();
  document.querySelectorAll('.combo-list.show').forEach(_listePlatz);
  if(_seitePolster && !_tastaturHoch && !_textfeld()){ _seitePolster = false; document.getElementById('app').style.paddingBottom = ''; }
}
// Mit dem Finger angetippt kommt eine Tastatur, mit der Maus nicht: nur dann
// fährt die Seite schon mit ihr zusammen.
let _mitFinger = false;
document.addEventListener('pointerdown', e => { _mitFinger = e.pointerType === 'touch'; }, {capture:true, passive:true});
function _feldKommt(){
  const el = _textfeld(); if(!el) return;
  _sheetTastatur();
  _tastaturKommt = _mitFinger && !_tastaturHoch;
  if(!el.closest('#sheet, .dlg-bg') && (_tastaturKommt || _tastaturHoch)) _feldSichtbar();
  _feldPlanen(_tastaturKommt ? 700 : 320);
}
document.addEventListener('focusin', _feldKommt);
document.addEventListener('focusout', () => _feldPlanen(320));
// Die Vorschläge stehen ganz im sichtbaren Teil: unter dem Feld, und wo
// darunter zu wenig Platz ist, darüber. Sie waren hinter der Tastatur
// abgeschnitten.
const LISTE_HOCH = 252, LISTE_KNAPP = 150;
function _listePlatz(liste){
  const feld = liste.parentElement.querySelector('input'), r = feld.getBoundingClientRect(), rest = _seiteRest(), {oben, unten} = _sichtbereich();
  const drunter = unten - (r.bottom - rest) - 4, drueber = r.top - rest - oben - 4, auf = drunter < LISTE_KNAPP && drueber > drunter;
  liste.classList.toggle('auf', auf);
  liste.style.maxHeight = Math.max(96, Math.min(LISTE_HOCH, Math.floor(auf ? drueber : drunter))) + 'px';
}
function openSheet(html, opts){
  opts = opts || {};
  const sheet=document.getElementById('sheet');
  const bg=document.getElementById('sheetBg');
  // Frischer Root-Open (kein Sheet war offen, kein Pop läuft) → Stack leeren.
  // Bei Navigation/Pop bleibt das Sheet sichtbar → Stack unangetastet.
  if(!bg.classList.contains('show') && !_sheetPopping){ _sheetStack.length = 0; }
  // Falls bereits ein Sheet offen war (openSheet direkt nach openSheet, ohne
  // closeSheet dazwischen), zuerst dessen Swipe-Listener aufräumen — sonst
  // stapeln sich window-mousemove/mouseup-Listener und lecken.
  if(sheet._swipeCleanup){ sheet._swipeCleanup(); sheet._swipeCleanup=null; }
  if(sheet._transitionAb) Object.values(sheet._transitionAb).forEach(ab => ab());
  sheet.classList.remove('sheet-nudge');
  // Zurücksetzen, solange der bisherige Inhalt noch gültig gezeichnet ist.
  // Nach innerHTML erzwingt selbst scrollTop=0 das komplette neue Layout,
  // bevor das Blatt überhaupt sichtbar ist. Das neue Blatt übernimmt null;
  // beim Zurückgehen setzt closeSheet anschließend ausdrücklich den alten
  // Stand. Keine spätere Aufgabe darf einen vom Nutzer gesetzten Stand nullen.
  sheet.scrollTop = 0;
  _vorstellungAus(sheet);
  // Griff und Schließen stehen in einer Leiste, die beim Scrollen oben
  // bleibt. Geschlossen wurde bisher nur durch Wischen, einen Tipp neben
  // das Blatt oder einen Knopf, den jedes Blatt selbst baute oder nicht —
  // am Ende eines langen Blatts war kein Weg hinaus zu sehen [§C27].
  // Jedes Öffnen bekommt eine Nummer. Was beim Schließen später erledigt
  // wird — das Leeren, das Zuziehen per Wisch —, prüft sie und lässt ein
  // Blatt in Ruhe, das inzwischen neu aufgegangen ist.
  sheet._auf = (sheet._auf || 0) + 1;
  _sheetAnimating = false;
  sheet.style.transition=''; sheet.style.transform='';
  bg.style.transition=''; bg.style.opacity='';
  // Das Kreuz geht eine Ebene zurück: liegt ein Blatt darunter, kommt es
  // wieder, sonst schließt es. Wischen und die Zurück-Taste tun dasselbe.
  // Oben links stand dafür ein Pfeil mit dem Namen des Blatts darunter, und
  // das Kreuz schloss den ganzen Stapel: zwei Knöpfe, von denen einer
  // immer genau dorthin führte, wohin man ohnehin wollte, und einer, der
  // mehr tat, als man erwartete.
  // Hat das Blatt selbst eine Aktion (das Profil: Bearbeiten), steht sie
  // links neben dem Kreuz (`opts.aktion`). Sie stand vorher als eckiger
  // Knopf oben rechts in der Karte, eine Handbreit unter dem Kreuz: zwei
  // Knöpfe in derselben Ecke, verschieden geformt, auf zwei Höhen, und
  // man sah nicht, welcher zum Blatt gehörte und welcher zur Karte.
  sheet.innerHTML=`<div class="sheet-leiste">`
    + `<div class="sheet-grab" id="sheetGrab"></div><div class="sheet-titel" aria-hidden="true"></div>`
    + (opts.aktion || '')
    + `<button type="button" class="sheet-zu" id="sheetZu" aria-label="Schließen">${svgI('x')}</button></div>${html}`;
  document.getElementById('sheetZu').onclick = () => closeSheet();
  _titelBeobachten(sheet);
  schlittenFahren(sheet);
  bg.classList.add('show');
  sheet.classList.add('show');
  _zurueckAbgleichen();
  // Der Inhalt kommt gestaffelt, ein Rückblick als Vorstellung, und was das
  // Blatt verdeckt, steht still [§C43]. Zurück aus einem Blatt darüber
  // stellt nichts vor: wer ein Profil angesehen hat, will nicht noch einmal
  // zwei Sekunden auf den Meister warten.
  if(opts.vorstellung && !_sheetPopping) _vorstellung(sheet, opts.vorstellung);
  else _blattStaffeln(sheet);
  _verdecken('blatt', true);
  // ⚠ Schutz-Phase: für auto-getriggerte Pop-Ups (Saison-/POTW-/POTD-Recap)
  // wird der Backdrop-Click für protectMs ms unterdrückt — verhindert
  // versehentliches Schließen bei direkt-nach-App-Start-Scroll-Aktionen.
  // Swipe-down und der Knopf „Schließen" bleiben jederzeit aktiv.
  if(opts.protectMs && opts.protectMs > 0){
    sheet._protectedUntil = Date.now() + opts.protectMs;
  } else {
    sheet._protectedUntil = 0;
  }
  bindSheetSwipe();
}

// closeSheet(force):
//   • Standard: EINE Ebene zurück, falls der Stack noch Eltern-Sheets enthält
//     (Button/Swipe/Backdrop wirken so als „Zurück").
//   • force=true: hart komplett schließen + Stack leeren (für terminale Aktionen
//     wie Löschen/Anlegen/Neuberechnen/Home, nach denen render() ohnehin greift).
function closeSheet(force){
  const sheet=document.getElementById('sheet');
  const bg=document.getElementById('sheetBg');
  if(!force && _sheetStack.length){
    // Zurück zum Eltern-Sheet — mit sauberer Schließen/Öffnen-Animation.
    bg.style.transition=''; bg.style.opacity='';
    const entry = _sheetStack.pop();
    _animateSheetSwap(() => {
      _sheetPopping = true;
      try {
        entry.fn();
        // Scroll-Position des Eltern-Sheets wiederherstellen (openSheet setzt 0).
        try { if(entry.scroll){
          _blattTeile(sheet).forEach((t, i) => { if(entry.hoehen[i]) t.style.containIntrinsicHeight = 'auto ' + entry.hoehen[i] + 'px'; });
          sheet.scrollTop = entry.scroll;
        } } catch(e){}
      }
      catch(e){ _sheetForceClose(sheet,bg); }
      _sheetPopping = false;
    });
    return;
  }
  _sheetForceClose(sheet,bg);
}
function _sheetForceClose(sheet,bg,schonUnten){
  _sheetStack.length = 0; _sheetReopen = null;
  // Das Popover kann auch allein über der Hauptansicht stehen. Home soll
  // es weiterhin schließen, selbst wenn für das Blatt nichts mehr zu tun ist.
  const bpBg = document.getElementById('bpBg');
  if(bpBg && bpBg.classList.contains('show')) closeBadgePopover();
  _verdecken('blatt', false);
  _vorstellungAus(sheet);
  // Ein zweiter Schließknopf während des Zuschiebens darf dessen einzigen
  // Abschluss nicht ersetzen und den Inhalt mitten in der Bewegung leeren.
  const warOffen = sheet.classList.contains('show');
  if(warOffen || bg.classList.contains('show')){
    // Schließen entzieht auch noch wartenden Navigations-/Wischabschlüssen
    // den Besitz. Sie dürfen das zugeschobene Blatt nicht wieder öffnen.
    sheet._auf = (sheet._auf || 0) + 1;
    _sheetAnimating = false;
    // Swipe-Listener aufräumen
    if(sheet._swipeCleanup){ sheet._swipeCleanup(); sheet._swipeCleanup=null; }
    if(sheet._transitionAb) Object.values(sheet._transitionAb).forEach(ab => ab());
    // Ein Knopf kann während eines Snap/Swap schließen. Er übernimmt nicht
    // dessen Inline-Dauer; insbesondere ein alter Bounce darf die Bewegung
    // nach unten nicht noch einmal mit translateY(0) überlagern.
    sheet.style.transition='';
    bg.style.transition='';
    sheet.classList.remove('show','is-dragging','sheet-nudge');
    // Ist es unten, wird es geleert. Ein geschlossenes Blatt liegt nur unter
    // dem Bildschirmrand, in einer eigenen Schicht — und behielt seinen
    // Inhalt: nach dem Feed 5400 Knoten, die jede Stilberechnung der Seite
    // mitlief, bis das nächste Blatt sie ersetzte. Geleert wird erst am Ende
    // des Zuschiebens, sonst führe es leer hinunter, und nur, wenn in der
    // Zwischenzeit kein neues Blatt aufgegangen ist.
    const auf = sheet._auf;
    if(warOffen){
      const leeren = () => {
        if(sheet._auf === auf && !sheet.classList.contains('show')) sheet.innerHTML = '';
      };
      // Der root-Wisch wartet bereits bis ganz unten. Noch einmal auf die
      // unveränderte Zielposition zu warten erzeugte keine Transition, nur
      // einen weiteren 400-ms-Rückfall mit allen unsichtbaren Blattknoten.
      if(schonUnten || window.matchMedia('(prefers-reduced-motion:reduce)').matches) leeren();
      else _afterTransition(sheet, 'transform', 340, leeren);
    }
    sheet.style.transform='';
    bg.style.opacity='';
    bg.classList.remove('show');
  }
  // v8.2: gequeuten News-Toast nachholen, falls beim Boot ein Recap
  // ihn blockiert hat. Verzögerung kommt aus _processDeferredNewsToast.
  try { if(window._processDeferredNewsToast) window._processDeferredNewsToast(); } catch(e){}
  _zurueckAbgleichen();
}

function bindSheetSwipe(){
  const sheet=document.getElementById('sheet');
  const bg=document.getElementById('sheetBg');
  let startY=0, startX=0, startScrollTop=0, dragging=false;
  // Waagerecht oder senkrecht? Einmal je Berührung entschieden.
  let richtung='';
  // Ein Zug kann schneller eintreffen als der Bildschirm zeichnet. Sein
  // jüngster Stand wird nur einmal je Bild angewendet, niemals nach einem
  // neuen Öffnen. Eingabe/Schließentscheidung bleiben sofort synchron.
  const auf = sheet._auf;
  let bild=0, zugWeg=0, proben=[], geste=0;
  const bildAb = () => { if(bild){ cancelAnimationFrame(bild); bild=0; } };
  const zugBild = (dy) => {
    zugWeg=Math.max(0,dy)*0.88;
    if(bild) return;
    bild=requestAnimationFrame(()=>{
      bild=0;
      if(sheet._auf!==auf || !dragging) return;
      sheet.style.transform=`translateY(${zugWeg}px)`;
      bg.style.opacity=1-Math.min(zugWeg/300,1)*0.6;
    });
  };
  const probe = (y) => {
    const t=performance.now();
    proben.push({y,t});
    while(proben.length>2 && proben[1].t<t-100) proben.shift();
    if(proben.length>32) proben.shift();
  };
  const tempo = (y) => {
    const t=performance.now();
    // Nur die letzte kurze Strecke zählt, nicht der Gesamtweg geteilt durch
    // die Millisekunden seit touchmove. Letzteres schloss selbst langsame
    // kurze Züge als angeblich schnellen Wisch; ein Abbruch schließt nie.
    const p=proben.find(p=>p.t>=t-100);
    return p ? Math.max(0,(y-p.y)/Math.max(1,t-p.t)) : 0;
  };
  // Sheet-Close-Schwellen (kalibriert für versehentliche Touches vs echte Geste):
  // - CLOSE_THRESHOLD: lange, langsame Geste schließt erst nach 200 px Wegstrecke
  // - VELOCITY_THRESHOLD: 1.2 px/ms = echter Wisch (≈1200 px/s)
  // - MIN_DY_FOR_VEL_CLOSE: ein schneller Wisch braucht zusätzlich min. 60 px Strecke,
  //   damit kurze Flicks nicht ungewollt schließen
  // - DRAG_INTENT_THRESHOLD: ab dieser Strecke wird das Sheet visuell mitgezogen
  const CLOSE_THRESHOLD=200;
  const VELOCITY_THRESHOLD=1.2;
  const MIN_DY_FOR_VEL_CLOSE=60;
  const DRAG_INTENT_THRESHOLD=12;

  // ── TOUCH (Smartphone) ──
  const onTouchStart=(e)=>{
    onTouchCancel();geste++;
    if(e.touches.length!==1 || (e.target.closest
      && e.target.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]'))) return;
    const touch=e.touches[0];
    startY=touch.clientY;
    startX=touch.clientX;
    richtung='';
    // ── Inner-Scroll-Tracking (Bugfix v8.1) ──────────────────────────
    // Häufige UX-Falle: Sheet enthält INNERE Scroll-Container (eine Liste
    // mit max-height + overflow-y:auto). Wenn der User
    // dort scrollt, bleibt sheet.scrollTop=0, und ein Hochziehen aus
    // einer Liste, die unten gescrollt war, wird fälschlich als Sheet-
    // Schließen interpretiert.
    //
    // Lösung: beim touchstart innersten scrollbaren Vorfahr finden und
    // dessen scrollTop tracken. Der Sheet-Swipe darf NUR greifen, wenn
    // sowohl Sheet als auch innerer Container am Top sind.
    let scrollEl = e.target;
    while(scrollEl && scrollEl !== sheet && scrollEl !== document.body){
      const cs = window.getComputedStyle(scrollEl);
      if((cs.overflowY === 'auto' || cs.overflowY === 'scroll')
         && scrollEl.scrollHeight > scrollEl.clientHeight){
        break;
      }
      scrollEl = scrollEl.parentElement;
    }
    if(!scrollEl || scrollEl === document.body) scrollEl = sheet;
    sheet._innerScrollEl = scrollEl;
    sheet._innerScrollTopStart = scrollEl.scrollTop;
    startScrollTop = sheet.scrollTop;
    proben=[];probe(startY);
    // Der Zug-Lauscher kommt nur, wenn diese Geste das Blatt überhaupt
    // schließen kann: oben, ohne gescrollten Inhalt. Er ist nicht passiv,
    // weil er beim Ziehen `preventDefault` ruft, und ein nicht passiver
    // `touchmove` lässt den Browser vor JEDEM Scrollbild auf JavaScript
    // warten. Er hing dauerhaft am Blatt — auch wer weit unten in einem
    // langen Blatt scrollte, scrollte damit über den Hauptthread, und wenn
    // dort gerade ein Verlauf nachgerechnet wurde, stand das Blatt still.
    if(startScrollTop <= 0 && sheet._innerScrollTopStart <= 0) zugAn();
  };
  let zugHaengt = false;
  const zugAn = () => { if(!zugHaengt){ sheet.addEventListener('touchmove',onTouchMove,{passive:false}); zugHaengt = true; } };
  const zugAb = () => { if(zugHaengt){ sheet.removeEventListener('touchmove',onTouchMove); zugHaengt = false; } };

  const onTouchMove=(e)=>{
    if(e.touches.length!==1){ onTouchCancel(); return; }
    const touch=e.touches[0];
    const dy=touch.clientY-startY;
    const dx=touch.clientX-startX;
    probe(touch.clientY);
    // (0) Wer quer wischt, meint nicht das Blatt. Ohne diese Sperre riss der
    //     Blatt-Zug jede waagerechte Bewegung an sich, sobald sie zwölf
    //     Pixel nach unten driftete — und weil er dabei preventDefault ruft,
    //     kam das waagerechte Scrollen gar nicht erst zustande. In der
    //     Laufbahn-Vitrine sah das aus, als spränge sie zurück: je weiter die
    //     Karte, desto länger der Wisch und desto sicherer die zwölf Pixel
    //     Drift — die letzte Stufe war so gar nicht zu erreichen.
    //     Entschieden wird bei der ersten wirklichen Bewegung, nicht beim
    //     ersten Pixel: die ersten paar Pixel einer Geste zeigen in jede
    //     Richtung.
    if(!dragging && !richtung && (Math.abs(dx)>6 || Math.abs(dy)>6))
      richtung = Math.abs(dx) > Math.abs(dy) ? 'quer' : 'hoch';
    if(richtung==='quer'){ zugAb(); return; }
    // (1) Wenn das äußere Sheet bereits gescrollt war → kein Swipe
    if(startScrollTop>0) return;
    // (2) Wenn ein INNERER Scroll-Container bereits gescrollt war → kein Swipe
    if(sheet._innerScrollTopStart > 0) return;
    // (3) Wenn der innere Container WÄHREND der Geste runterscrollt (= User
    //     hat innen hochgezogen, Browser scrollt die Liste runter) → auch
    //     kein Sheet-Swipe. Verhindert "Scroll-Ende → Sheet zieht mit".
    if(sheet._innerScrollEl && sheet._innerScrollEl !== sheet
       && sheet._innerScrollEl.scrollTop > 0){ zugAb(); return; }
    if(dy<0 && !dragging){ zugAb(); return; }
    if(dy<DRAG_INTENT_THRESHOLD && !dragging) return;
    if(!dragging){ dragging=true; sheet.classList.add('is-dragging'); bg.style.transition='none'; }
    if(e.cancelable) e.preventDefault();
    zugBild(dy);
  };

  const onTouchEnd=(e)=>{
    bildAb();
    zugAb();
    if(!dragging){ sheet.classList.remove('is-dragging'); return; }
    dragging=false;
    sheet.classList.remove('is-dragging');
    const touch=e.changedTouches[0];
    if(!touch){ snapOrClose(0,0); return; }
    const dy=touch.clientY-startY;
    snapOrClose(dy,tempo(touch.clientY));
  };
  const onTouchCancel=()=>{
    bildAb();zugAb();
    const gezogen=dragging;
    dragging=false;sheet.classList.remove('is-dragging');
    if(gezogen) snapOrClose(0,0);
  };

  // ── MOUSE (Desktop) ──
  const onMouseDown=(e)=>{
    // Nur auf dem Grab-Handle reagieren, nicht auf das gesamte Sheet
    const grab=document.getElementById('sheetGrab');
    if(!grab||!grab.contains(e.target)) return;
    onTouchCancel();geste++;
    startY=e.clientY;
    startScrollTop=sheet.scrollTop;
    bildAb();proben=[];probe(startY);
    dragging=true;
    sheet.classList.add('is-dragging');
    bg.style.transition='none';
    e.preventDefault();
  };

  const onMouseMove=(e)=>{
    if(!dragging) return;
    const dy=e.clientY-startY;
    probe(e.clientY);zugBild(dy);
  };

  const onMouseUp=(e)=>{
    if(!dragging) return;
    bildAb();
    dragging=false;
    sheet.classList.remove('is-dragging');
    const dy=e.clientY-startY;
    snapOrClose(dy,tempo(e.clientY));
  };

  // ── GEMEINSAME SNAP/CLOSE LOGIK ──
  function snapOrClose(dy,velocity){
    if(window.matchMedia('(prefers-reduced-motion:reduce)').matches){
      sheet.style.transform='';bg.style.opacity='';
      if(dy>CLOSE_THRESHOLD || (velocity>VELOCITY_THRESHOLD && dy>=MIN_DY_FOR_VEL_CLOSE)) closeSheet();
      return;
    }
    if(dy>CLOSE_THRESHOLD || (velocity>VELOCITY_THRESHOLD && dy>=MIN_DY_FOR_VEL_CLOSE)){
      // Gibt es ein Eltern-Sheet? → NICHT hart schließen, sondern animiert eine
      // Ebene zurück (closeSheet → _animateSheetSwap übernimmt den Übergang).
      if(_sheetStack.length){ closeSheet(); return; }
      sheet.style.transition='transform .28s cubic-bezier(.4,0,1,1)';
      sheet.style.transform='translateY(100%)';
      bg.style.transition='opacity .28s';
      bg.style.opacity='0';
      // Am Ende der Transition, nicht auf Zuruf eines Timers: `closeSheet`
      // räumt auf und kann dabei einen Umbau auslösen [§C27]. Ist in der
      // Zwischenzeit ein neues Blatt aufgegangen, gehört es nicht dazu.
      const auf = sheet._auf;
      const eigeneGeste = geste;
      _afterTransition(sheet,'transform',280,()=>{
        if(sheet._auf !== auf || geste !== eigeneGeste) return;
        _sheetForceClose(sheet,bg,true);
        sheet.style.transition='';
        bg.style.transition='';
      });
    } else {
      sheet.style.transition='transform .32s cubic-bezier(.2,.8,.2,1)';
      sheet.style.transform='translateY(0)';
      bg.style.transition='opacity .32s';
      bg.style.opacity='1';
      const auf = sheet._auf;
      const eigeneGeste = geste;
      _afterTransition(sheet,'transform',320,()=>{
        if(sheet._auf !== auf || geste !== eigeneGeste) return;
        sheet.style.transition='';
        bg.style.transition='';
      });
    }
  }

  // Events registrieren
  sheet.addEventListener('touchstart',onTouchStart,{passive:true});
  sheet.addEventListener('touchend',onTouchEnd,{passive:true});
  sheet.addEventListener('touchcancel',onTouchCancel,{passive:true});

  // Mouse nur auf dem Grab-Handle
  sheet.addEventListener('mousedown',onMouseDown);
  window.addEventListener('mousemove',onMouseMove);
  window.addEventListener('mouseup',onMouseUp);

  // Cleanup wenn Sheet geschlossen wird
  const cleanup=()=>{
    bildAb();dragging=false;geste++;
    sheet.classList.remove('is-dragging');
    sheet.removeEventListener('touchstart',onTouchStart);
    zugAb();
    sheet.removeEventListener('touchend',onTouchEnd);
    sheet.removeEventListener('touchcancel',onTouchCancel);
    sheet.removeEventListener('mousedown',onMouseDown);
    window.removeEventListener('mousemove',onMouseMove);
    window.removeEventListener('mouseup',onMouseUp);
  };
  sheet._swipeCleanup=cleanup;
}

// Hintergrund-Klick schließt Sheet
document.getElementById('sheetBg').onclick=()=>{
  // Schutz-Phase respektieren (auto-getriggerte Recap-Pop-Ups).
  // Während der Schutz-Phase gibt es leichtes haptisches Feedback via
  // CSS-Klassen-Toggle, damit der User merkt: "hier passiert was, aber
  // ich muss bewusst schließen".
  const sheet=document.getElementById('sheet');
  if(sheet && sheet._protectedUntil && Date.now() < sheet._protectedUntil){
    // Optisches Mini-Bounce-Feedback statt schließen
    sheet.classList.remove('sheet-nudge');
    void sheet.offsetWidth; // Re-trigger Animation
    sheet.classList.add('sheet-nudge');
    return;
  }
  closeSheet();
};

// Badge-Popover: Backdrop-Click (außerhalb der Karte) schließt Popover.
// ESC schließt ebenfalls. Sheet darunter bleibt offen.
document.getElementById('bpBg').addEventListener('click', (e) => {
  // Nur schließen, wenn direkt der Backdrop geklickt wurde — nicht die Karte
  if(e.target.id === 'bpBg') closeBadgePopover();
});
document.addEventListener('keydown', (e) => {
  // Escape geht denselben Schritt zurück wie die Zurück-Taste [§4.3], was
  // oben liegt zuerst. Vorher schloss es nur Story und Auszeichnung; ein
  // Blatt oder eine Frage blieb am Rechner einfach stehen. Den Reiter
  // wechselt es nicht, und ein Feld, das Escape selbst braucht, behält es.
  if(e.key === 'Escape' && !e.defaultPrevented && _fensterOffen()) _zurueckSchritt();
});

