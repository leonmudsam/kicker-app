// ─── §3.1b Der letzte Stand des Geräts ─────────────────────────────────
// Ohne ihn zeigte die App beim Start nichts, bis Supabase alle Spieler und
// alle Partien geschickt hatte — auf dem Telefon eine leere Seite mit
// „verbinde…", jedes Mal. Nach jedem Live-Abruf liegt der Stand jetzt in
// IndexedDB: die vier Antworten, wie sie aus der Datenbank kamen, der
// Story-Bestand und ein Fingerabdruck. Beim nächsten Start zeichnet die App
// zuerst daraus, und der Live-Abruf ersetzt ihn, sobald er da ist — hat sich
// nichts geändert, bleibt die Ansicht einfach stehen [§C42].
//
// Der Stand ZEIGT nur. Er schreibt nichts: kein Archiv, keine Stories, kein
// Karriereende, kein Rückblick, der von selbst aufgeht — das alles hängt am
// Live-Abruf, denn es veröffentlicht, und veröffentlicht wird nur, was die
// Datenbank gerade sagt. `tests/start` liest das Schreibprotokoll mit.
// Von einem Stand einer anderen Fassung gelten nur die Antworten der Datenbank:
// die sind in jeder dieselben. Was der Code daraus rechnet und zeichnet, und
// die Stories, kommen neu. Vorher galt er gar nicht, und nach jedem Update
// stand die Liga leer, bis das Netz antwortete.
const STAND_DB = 'kicker-stand', STAND_TOPF = 'stand', STAND_SCHLUESSEL = 'liga';
// Öffnet IndexedDB nicht in dieser Zeit, wartet der Start nicht weiter
// (privater Modus in manchen Browsern antwortet nie).
const STAND_WARTEN_MS = 400;
let _standOffen = true;        // nur der erste Durchlauf darf ihn zeigen
let _standGezeigt = null;      // Fingerabdruck des gezeigten Stands, bis der Live-Abruf kommt
let _standRest = null;         // der gelesene, nicht gezeigte Stand, bis der Live-Abruf ihn nimmt

// Ein kurzer Fingerabdruck über den Text der vier Antworten (cyrb53, 53 Bit).
// Der ganze Text stünde sonst ein zweites Mal im Speicher des Geräts.
function _standHash(text){
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for(let i = 0; i < text.length; i++){
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return text.length + ':' + (4294967296 * (2097151 & h2) + (h1 >>> 0));
}

function _standDb(){
  return new Promise((ja, nein) => {
    if(typeof indexedDB === 'undefined' || !indexedDB) return nein(new Error('kein IndexedDB'));
    const r = indexedDB.open(STAND_DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STAND_TOPF);
    r.onsuccess = () => ja(r.result);
    r.onerror = () => nein(r.error);
    r.onblocked = () => nein(new Error('blockiert'));
  });
}

async function _standLesen(){
  try {
    const lesen = (async () => {
      const db = await _standDb();
      try {
        return await new Promise((ja, nein) => {
          const q = db.transaction(STAND_TOPF, 'readonly').objectStore(STAND_TOPF).get(STAND_SCHLUESSEL);
          q.onsuccess = () => ja(q.result || null);
          q.onerror = () => nein(q.error);
        });
      } finally { db.close(); }
    })();
    const rec = await Promise.race([lesen, new Promise(ja => setTimeout(() => ja(null), STAND_WARTEN_MS))]);
    if(!rec || !rec.roh || !Array.isArray(rec.roh.p) || !Array.isArray(rec.roh.m)) return null;
    return rec.version === BUILD_VERSION ? rec : {roh:rec.roh, fp:rec.fp};
  } catch(e){ return null; }
}

// Der Tag, an dem eine Antwort gilt: zweimal am Tag ändert sich etwas ohne
// neue Partie — um 23:59 geht der Tag zu (`_tagZu`), um Mitternacht beginnt
// der nächste. Der Abruf und das Ergebnis im Stand fragen dasselbe.
function _standTag(){
  return new Date().toDateString() + (_tagZu(tagKey(Date.now())) ? '|zu' : '');
}

// ── Das Ergebnis im Stand ───────────────────────────────────────────────
// Der Schnellstart zeichnete die Rangliste aus den rohen Antworten und
// rechnete dafür das Prestige jedes Spielers und die Tafel des laufenden
// Monats neu: gemessen 450 ms bei vierfach gedrosselter CPU, mehr als die
// Hälfte des ersten Zeichnens, und bei jedem Start dasselbe Ergebnis wie
// beim letzten. Beides hängt nur an den Antworten und am Tag; es liegt
// deshalb mit ihnen im Stand und gilt nur, solange Fassung, Antworten,
// Tag und Monat dieselben sind. Mitgenommen wird nur, was zu genau den
// gespeicherten Antworten gerechnet ist: `version` ist der Stand der Töpfe
// nach dem Zeichnen; hat ein späterer Abruf sie seitdem ersetzt, gehört
// das Ergebnis nicht mehr zu `roh`.
function _standAbgeleitet(version){
  if(_cache.version !== version) return null;
  const n = matches.length, sid = currentSeason().id, a = {tag:_standTag(), saison:sid};
  if(_cache._prestigeKey === n + '_' + version && _cache._prestige) a.prestige = _cache._prestige;
  const t = _cache._seasonTitles && _cache._seasonTitles[sid + '_' + n + '_' + version];
  if(t) a.titel = t;
  return a.prestige || a.titel ? a : null;
}
function _standAbgeleitetEinsetzen(a){
  if(!a || a.tag !== _standTag() || a.saison !== currentSeason().id) return false;
  // Dieselben Schlüssel wie `prestigeTabelle` und `seasonTitles`.
  if(a.prestige){ _cache._prestige = a.prestige; _cache._prestigeKey = matches.length + '_' + _cache.version; }
  if(a.titel){
    if(!_cache._seasonTitles) _cache._seasonTitles = {};
    _cache._seasonTitles[a.saison + '_' + matches.length + '_' + _cache.version] = a.titel;
  }
  return true;
}

async function _standSchreiben(roh, fp, version){
  try {
    const abgeleitet = _standAbgeleitet(version);
    // Die Zeichnungen des Insigniums hängen nur am Code, nicht an der Liga.
    const bilder = _izBilderText();
    const db = await _standDb();
    try {
      await new Promise((ja, nein) => {
        const tx = db.transaction(STAND_TOPF, 'readwrite');
        tx.objectStore(STAND_TOPF).put({version:BUILD_VERSION, fp, roh, abgeleitet, bilder,
          stories:Array.isArray(_cache._stories) ? _cache._stories : null, zeit:Date.now()}, STAND_SCHLUESSEL);
        tx.oncomplete = () => ja();
        tx.onerror = () => nein(tx.error);
        tx.onabort = () => nein(tx.error);
      });
    } finally { db.close(); }
  } catch(e){ /* kein Speicher, voll oder nicht klonbar: der nächste Start lädt wie früher */ }
}

// Zeichnet den gespeicherten Stand, solange der Live-Abruf noch läuft.
// `abrufFertig` sagt, ob er schon da ist — dann ist der Stand überflüssig.
// Gibt zurück, ob gezeichnet wurde.
async function _standZeigen(abrufFertig){
  const rec = await _standLesen();
  // Kein Stand: bis die Datenbank antwortet, steht das Gerüst [§C43].
  if(!rec && !abrufFertig() && !_lastLoadFingerprint) _startGeruest();
  // Kam die Datenbank zuerst, zeigt der Stand nichts mehr, aber sein
  // Ergebnis gilt noch, wenn die Antwort dieselbe ist (`_standRestEinsetzen`):
  // sonst rechnete gerade das schnelle Netz alles neu.
  if(rec && (abrufFertig() || _lastLoadFingerprint)) _standRest = rec;
  if(!rec || abrufFertig() || _lastLoadFingerprint) return false;
  _datenEinbauen(rec.roh);
  invalidateCache(LADEN_TOEPFE);
  _standAbgeleitetEinsetzen(rec.abgeleitet);
  _izBilderEinsetzen(rec.bilder);
  if(Array.isArray(rec.stories)) _cache._stories = rec.stories;
  _standGezeigt = rec.fp;
  if(!_eingabeOffen()) render();
  // Die Pille „News" steht mit der Liga, nicht erst nach dem Abgleich mit
  // der Datenbank: ihre Stories hat der Stand schon [§C43]. Geschrieben wird
  // dabei nichts; der Hinweis wartet ohnehin die Schonfrist ab.
  if(Array.isArray(rec.stories) && window.newsBadgeRefresh) window.newsBadgeRefresh();
  _vorwaermen();
  return true;
}

// Der Live-Abruf nach einem Stand, der nicht gezeigt wurde: dieselbe
// Antwort bekommt das Ergebnis des Stands, jede die Zeichnungen.
function _standRestEinsetzen(fp){
  const rec = _standRest;
  _standRest = null;
  if(!rec) return;
  _izBilderEinsetzen(rec.bilder);
  if(rec.fp === fp) _standAbgeleitetEinsetzen(rec.abgeleitet);
}
