// ╔═══ §10.5 ─── DAS FENSTER „APP INSTALLIEREN“ ───────────────────────╗
// Wer die Liga im Browser öffnet, sieht einmal, wie sie als App auf den
// Startbildschirm kommt [§C47]. Auf Android genügt ein Knopf, auf dem iPhone
// gibt es keinen: Apple lässt keine Seite sich selbst speichern, dort zeigt
// ein kleiner Film die Schritte in Safari (36b-installieren-film.js).
//
// Vorher musste man es jedem einzeln sagen, und wer die Seite nur im
// Browser kannte, sah die Liga zwischen Adressleiste und Tabs.
const INST_NAME = 'Kicker Liga';
const INST_LS = 'install_stand';
// Wer die Seite jedes Mal verlässt, ohne den Knopf zu drücken, sieht das
// Fenster höchstens so oft.
const INST_HOECHSTENS = 3;
// So lange wartet ein Start auf Android auf die Freigabe des Browsers. Sie
// kommt gemessen eine halbe Sekunde nach dem Laden.
const INST_FRIST_MS = 1500;
// Danach steht der Aufbau der Liga, und ein Rückblick darf kommen.
const INST_AUFBAU_MS = 1700;

// ── Welches Gerät ──────────────────────────────────────────────────────
// Safari nennt seine Fassung hinter „Version/“, sie ist so hoch wie die von
// iOS. Die Angabe hinter „iPhone OS“ steht seit iOS 26 still und taugt dafür
// nicht. Eine Fassung, die es noch nicht gibt, bekommt die neuesten Schritte.
// Auf dem iPhone speichert nur Safari eine Seite als App so, wie der Film es
// zeigt; jeder andere Browser und jedes Fenster in einer App bekommt den Weg
// dorthin. Auf Android kann ein Fenster in einer App (`; wv)`) gar nichts
// installieren, Firefox nur über sein Menü. Der Browser von Samsung kann es,
// aber Android hält seine Installation als unsicher an; von dort geht es nach
// Chrome. Das iPad und der Computer bekommen kein Fenster: dort stört die
// Adressleiste niemanden.
function _instGeraet(n){
  const u = n.userAgent || '';
  if(/iPhone|iPod/.test(u)){
    const f = +(u.match(/Version\/(\d+)/) || [])[1] || 0;
    if(!f || !/Safari\//.test(u) || /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|OPX\/|DuckDuckGo|YaBrowser|GSA\//.test(u)) return 'safari';
    return f >= 27 ? 'ios27' : f === 26 ? 'ios26' : 'ios18';
  }
  if(/Android/.test(u)) return /; wv\)/.test(u) ? 'chrome' : /SamsungBrowser/.test(u) ? 'samsung' : /Firefox/.test(u) ? 'menue' : 'knopf';
  return '';
}
// Der Generator im Worker und die Rechentests laufen ohne Bildschirm.
const _instAlsApp = _bewegungDa() && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
const _instArt = _bewegungDa() && !_instAlsApp ? _instGeraet(navigator) : '';

// ── Der Merkzettel des Geräts ──────────────────────────────────────────
// „zu“, sobald ein Knopf das Fenster geschlossen hat, „da“, wenn die App
// installiert ist, sonst „Starts.gezeigt“. Die Fassung der App steht nicht
// darin: nach einem Update käme das Fenster sonst jedes Mal wieder.
function _instMerkzettel(){
  try { return localStorage.getItem(INST_LS) || '0.0'; } catch(e){ return 'zu'; }
}
function _instMerken(stand){
  try { localStorage.setItem(INST_LS, stand); return localStorage.getItem(INST_LS) === stand; } catch(e){ return false; }
}

// ── Der Start wartet ───────────────────────────────────────────────────
// `_instLage` sagt, was gerade ist: leer, „erwartet“ (Android: gibt der
// Browser frei?), „start“ (das Fenster steht, die Liga dahinter ist noch
// nicht zu sehen), „baut“ (es ist zu, und die Liga baut sich auf) oder
// „offen“ (aus den Einstellungen geöffnet).
//
// Ohne das liefen Aufbau, Licht und Rückblick unter dem Fenster ab, und wer
// es schloss, stand vor einer Liga, die schon fertig war, oder hatte einen
// Wochenrückblick über den Schritten liegen.
let _instLage = '';
let _instRuf = null;          // die Freigabe des Browsers (Android)
let _instUhr = 0;
let _instFilmLauf = null;     // der Film im offenen Fenster
let _instVorher = null;       // was vor dem Öffnen den Fokus hatte
const _instNachher = new Set();
function _instVorLiga(){ return _instLage === 'erwartet' || _instLage === 'start'; }
// Fragt jeder Rückblick, der sich von selbst öffnen will [§C31]: jetzt nicht,
// aber gleich nach dem Aufbau. Vorgemerkt wird nur, wer selbst gefragt hat —
// das tut er erst nach dem Live-Abruf [§C42].
function _instHaelt(rueckblick){
  if(!_instLage || _instLage === 'offen') return false;
  _instNachher.add(rueckblick);
  return true;
}
// Wer aus dem Browser von Samsung nach Chrome geschickt wird, bringt `?app` in
// der Adresse mit. Das Merkmal verschwindet sofort daraus, sonst käme das
// Fenster bei jedem Neuladen und mit jedem weitergegebenen Link.
const _instChromeWeg = () => `intent://${location.host}${location.pathname}?app#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;end`;
function _instGeschickt(){
  const u = new URL(location.href);
  if(!u.searchParams.has('app')) return false;
  u.searchParams.delete('app');
  history.replaceState(history.state, '', u.toString());
  return true;
}
// Aus 37-boot.js, vor dem ersten `loadAll`.
function _instStart(){
  if(_instAlsApp) _instMerken('da');
  if(!_instArt) return;
  // Er will installieren und zählt deshalb wie beim dritten Start: das Fenster
  // kommt auch, wenn die Freigabe ausbleibt oder es hier schon einmal zu war.
  // Gefragt erst hier: der Worker und die Rechentests haben keine Adresse.
  if(_instGeschickt() && _instMerkzettel() !== 'da') _instMerken('2.0');
  const [starts, gezeigt] = _instMerkzettel().split('.').map(Number);
  if(!(gezeigt < INST_HOECHSTENS)) return;
  // Merkt sich das Gerät nichts, käme das Fenster bei jedem Öffnen. Dann
  // steht es nur in den Einstellungen.
  if(!_instMerken((starts + 1) + '.' + gezeigt)) return;
  document.documentElement.classList.add('inst-wartet');
  _instLage = 'erwartet';
  if(_instArt !== 'knopf' || _instRuf) return _instZeigen('start');
  // Gibt der Browser zweimal nichts frei, zeigt der dritte Start den Weg
  // über sein Menü.
  _instUhr = setTimeout(() => starts >= 2 ? _instZeigen('start') : _instWeiter(), INST_FRIST_MS);
}
// Jetzt erst beginnt, was sonst das Öffnen ist: die Liga baut sich auf,
// danach kommen Rückblicke und der Hinweis auf neue Stories. Steht die Liga
// noch nicht, tut es ihr erstes Zeichnen (`_bewegungNachRender`).
function _instWeiter(){
  clearTimeout(_instUhr);
  _instLage = 'baut';
  document.documentElement.classList.remove('inst-wartet');
  const main = document.getElementById('main');
  if(main._renderTab) _oeffnungZeigen(main.firstElementChild);
  setTimeout(() => {
    _instLage = '';
    // Der Saison-Rückblick zuerst, die übrigen 0,9 s später: dieselbe Folge
    // wie nach einem Abruf (06-db.js).
    _instNachher.forEach(f => setTimeout(f, f === autoShowSeasonRecap ? 0 : 900));
    _instNachher.clear();
    _newsBootGuardUntil = Date.now() + NEWS_BOOT_GRACE_MS;
    setTimeout(_processDeferredNewsToast, NEWS_BOOT_GRACE_MS + 100);
  }, INST_AUFBAU_MS);
}

// ── Das Fenster ────────────────────────────────────────────────────────
// Mittig und fest: ein Blatt schließt mit einem Wisch, und dann ist der
// Hinweis weg, bevor ihn jemand gelesen hat. Daneben tippen schließt es
// deshalb nicht, es gibt nur kurz nach.
function _instOeffnen(){ if(_instArt && !_instLage) _instZeigen('offen'); }
function _instZeigen(lage){
  clearTimeout(_instUhr);
  _instLage = lage;
  if(lage === 'start'){
    const [starts, gezeigt] = _instMerkzettel().split('.').map(Number);
    _instMerken(starts + '.' + (gezeigt + 1));
  }
  _instVorher = document.activeElement;
  const bg = document.createElement('div');
  bg.className = 'inst-bg'; bg.id = 'instBg';
  bg.innerHTML = '<div class="inst" role="dialog" aria-modal="true" aria-labelledby="instTitel" tabindex="-1"></div>';
  bg.onclick = _instKlick;
  document.body.appendChild(bg);
  _instFuellen();
  _instSperren(true);
  void bg.offsetWidth; bg.classList.add('show');
  bg.firstElementChild.focus({preventScroll:true});
  _zurueckAbgleichen();
}
// Was dahinter liegt, ist weder mit der Tastatur noch mit einem Vorleser zu
// erreichen, solange das Fenster steht.
function _instSperren(an){
  ['app', 'botnav', 'fab'].forEach(id => { const e = document.getElementById(id); if(e) e.inert = an; });
}
function _instFuellen(){
  const kasten = document.querySelector('#instBg .inst');
  if(!kasten) return;
  if(_instFilmLauf){ _instFilmLauf.ende(); _instFilmLauf = null; }
  const art = _instArt === 'knopf' && !_instRuf ? 'menue' : _instArt;
  // Die Zeile sagt, was man davon hat, nicht wohin es geht: das steht im Knopf.
  const browser = {safari:'Safari', chrome:'Chrome'}[art], samsung = art === 'samsung', ios = art.startsWith('ios');
  kasten.innerHTML = `<div class="inst-kopf"><i class="inst-symbol" aria-hidden="true"></i><div>
      <h3 id="instTitel">${browser ? 'In ' + browser + ' öffnen' : ios ? 'Als App speichern' : 'App installieren'}</h3>
      <p>${browser ? 'Link kopieren, dort einfügen.' : 'Ohne Adressleiste und Tabs.'}</p></div></div>
    ${ios ? '<div class="inst-film"></div>' : ''}
    ${art === 'menue' ? `<p class="inst-weg">Im Menü ${INST_Z.hoch} auf „Installieren“</p>` : ''}
    ${browser ? '<button type="button" class="btn" data-inst="kopie">Link kopieren</button><button type="button" class="btn ghost" data-inst="zu">Schließen</button>'
      : samsung ? `<a class="btn" data-inst="chrome" href="${_instChromeWeg()}">In Chrome öffnen</a>
        <div class="btn-row"><button type="button" class="btn ghost" data-inst="kopie">Link kopieren</button><button type="button" class="btn ghost" data-inst="zu">Schließen</button></div>`
      : art === 'knopf' ? '<button type="button" class="btn" data-inst="los">Installieren</button><button type="button" class="btn ghost" data-inst="zu">Nicht jetzt</button>'
      : '<button type="button" class="btn" data-inst="zu">Verstanden</button>'}`;
  if(ios) _instFilmLauf = _instFilm(kasten.querySelector('.inst-film'), art);
}
function _instKlick(e){
  const knopf = e.target.closest('[data-inst]');
  if(!knopf){
    if(e.target.id !== 'instBg') return;
    const w = e.target.firstElementChild;
    w.classList.remove('inst-fest'); void w.offsetWidth; w.classList.add('inst-fest');
    // Der Tipp daneben hat den Fokus mitgenommen.
    w.focus({preventScroll:true});
    return;
  }
  if(knopf.dataset.inst === 'zu') return _instZu(true);
  if(knopf.dataset.inst === 'los') return _instInstallieren(knopf);
  // Den Weg geht der Link selbst. Das Fenster bleibt stehen: fehlt Chrome oder
  // fragt Android erst nach, steht „Link kopieren“ noch da.
  if(knopf.dataset.inst === 'chrome') return _instMerken('zu');
  _instKopieren(knopf);
}
// Mit seinem Knopf geschlossen, kommt es auf diesem Gerät nicht wieder. Die
// Zurück-Taste schließt, was oben liegt [§4.3], merkt es sich aber nicht: sie
// ist schnell aus Versehen gedrückt.
function _instZu(mitKnopf){
  const bg = document.getElementById('instBg');
  if(!bg || !bg.classList.contains('show')) return;
  if(mitKnopf && _instMerkzettel() !== 'da') _instMerken('zu');
  const film = _instFilmLauf; _instFilmLauf = null;
  if(film) film.stopp();
  // Ohne Kennung, solange es ausblendet: ein neues Fenster wäre sonst das
  // zweite mit derselben.
  bg.classList.remove('show'); bg.id = '';
  _instSperren(false);
  setTimeout(() => { if(film) film.ende(); bg.remove(); }, 240);
  if(_instVorher && _instVorher.isConnected && _instVorher !== document.body) _instVorher.focus({preventScroll:true});
  _instVorher = null;
  _zurueckAbgleichen();
  if(_instLage === 'start') setTimeout(_instWeiter, 240);
  else { _instLage = ''; _processDeferredNewsToast(); }
}

// ── Android: der Browser fragt selbst nach ─────────────────────────────
// Der Knopf öffnet die Frage des Browsers, die Antwort gehört ihm. Eine
// Freigabe gilt für genau eine Frage; sagt jemand dort nein, schickt er die
// nächste, und die Einstellungen haben den Knopf wieder. Das Fenster bleibt
// stehen, bis geantwortet ist: sonst baute sich die Liga hinter der Frage auf.
async function _instInstallieren(knopf){
  const ruf = _instRuf;
  if(!ruf) return _instFuellen();
  _instRuf = null; knopf.disabled = true;
  try { await ruf.prompt(); await ruf.userChoice; }
  catch(e){ return _instFuellen(); }
  _instZu(true);
}
if(_instArt === 'knopf' || _instArt === 'samsung'){
  addEventListener('beforeinstallprompt', e => {
    // Sonst schiebt der Browser seinen eigenen Balken über die Liga, und der
    // von Samsung führt in die Installation, die Android anhält.
    e.preventDefault();
    if(_instArt === 'samsung') return;
    _instRuf = e;
    // Er gibt nur frei, was nicht installiert ist: die App ist wieder weg.
    if(_instMerkzettel() === 'da') _instMerken('zu');
    if(_instLage === 'erwartet') _instZeigen('start');
    // Kam sie erst, als schon der Weg über das Menü dastand: der Knopf ist
    // einfacher.
    else if(document.querySelector('#instBg .inst-weg')) _instFuellen();
  });
  addEventListener('appinstalled', () => {
    _instRuf = null; _instMerken('da');
    // Der Eintrag, aus dem heraus installiert wurde, hat ausgedient.
    if(tab === 'settings') render();
  });
}
// ── In einem Browser, der es nicht kann ────────────────────────────────
async function _instKopieren(knopf){
  const link = location.origin + location.pathname;
  let da = false;
  try { await navigator.clipboard.writeText(link); da = true; } catch(e){
    // Ein Fenster in einer App gibt die Zwischenablage oft nicht her; der
    // alte Weg über ein markiertes Feld geht dort noch.
    const feld = document.createElement('textarea');
    feld.value = link; feld.className = 'inst-ton'; knopf.after(feld); feld.select();
    try { da = document.execCommand('copy'); } catch(f){}
    feld.remove();
  }
  // Wer kopiert hat, wechselt den Browser und kommt hierher nicht zurück.
  if(da) _instMerken('zu');
  knopf.textContent = da ? 'Kopiert' : link.replace(/^https?:\/\//, '');
}
// ── Der Eintrag in den Einstellungen ───────────────────────────────────
// Nur, wo es etwas zu installieren gibt.
function _instKarteHtml(){
  return !_instArt || _instMerkzettel() === 'da' ? '' : `
    <div class="card" style="margin-top:14px">
      <div class="mini-label">Als App</div>
      <p class="cfg-satz" style="margin-top:10px">Die Liga mit eigenem Symbol öffnen, ohne Adressleiste und Tabs.</p>
      <button type="button" class="btn" id="instBtn" style="margin-top:12px">App installieren</button>
    </div>`;
}
