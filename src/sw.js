// Der Service Worker der Liga [§C42]. Er hält die Seite, die Schriften und
// die Supabase-Bibliothek auf dem Gerät, damit ein Start nicht auf das Netz
// wartet: ohne ihn holte jedes Öffnen die index.html, das Skript von jsdelivr
// und die Schriften von Google, bevor überhaupt etwas zu sehen war.
//
// Was er NIE hält: die Antworten der Datenbank (die liegen im Stand der App,
// `06c-stand.js`, und gelten nur mit ihrem Fingerabdruck) und die Antwort
// auf `_cb`: damit fragt `checkForUpdate` die Seite ab, und das muss das Netz
// sehen, sonst erführe kein Gerät je von einer neuen Fassung.
//
// Die Fassung setzt `tools/build.mjs`; sie ist die BUILD_VERSION der Seite.
// Ändert sie sich, ist dies ein neuer Service Worker, und die Töpfe der
// alten Fassung werden beim Aktivieren geräumt.
const SW_FASSUNG = 'x';
const SEITE = 'kicker-seite-' + SW_FASSUNG;
const FREMD = 'kicker-fremd';
// Fremde Quellen, die sich zwischen zwei Starts praktisch nie ändern.
const FREMDE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
// Länger wartet niemand auf ein Netz, das nicht antwortet. „Neu laden" hing
// sonst, bis man die App schloss, und ohne Netz blieb die Seite leer.
const SEITE_FRIST_MS = 5000, FREMD_FRIST_MS = 10000;
const bisFrist = (p, ms) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('keine Antwort')), ms))]);
const gemerkt = topf => caches.match(self.registration.scope, {cacheName:topf}).catch(() => undefined);

// Beide frisch vom Server (`reload`): GitHub Pages lässt den Browser zehn
// Minuten lang seine alte Kopie nehmen, und die neue Fassung legte sich so die
// alte Seite in den Topf — nach dem Update stand beim nächsten Start wieder
// die alte da und lud noch einmal neu. Hat der Update-Check die Seite schon
// hingelegt (`_updBereitlegen`), bleibt sie: es ist genau diese Fassung.
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    try {
      const topf = await caches.open(SEITE), frisch = u => new Request(u, {cache:'reload'});
      if(!await topf.match(self.registration.scope)) await topf.add(frisch(self.registration.scope));
      await topf.add(frisch('icon.png'));
    } catch(err){}
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(namen => Promise.all(namen
      .filter(n => n.startsWith('kicker-seite-') && n !== SEITE)
      .map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

// Aus dem Topf, und im Hintergrund frisch nachgefüllt. Der nächste Start
// hat die neue Fassung; dieser wartet nicht auf das Netz.
function ausTopfUndNachfuellen(e, topfName, schluessel){
  const holen = fetch(e.request).then(antwort => {
    if(antwort && (antwort.ok || antwort.type === 'opaque')){
      const kopie = antwort.clone();
      caches.open(topfName).then(t => t.put(schluessel, kopie));
    }
    return antwort;
  });
  e.waitUntil(holen.catch(() => {}));
  return caches.open(topfName)
    .then(t => t.match(schluessel))
    .then(treffer => treffer || bisFrist(holen, FREMD_FRIST_MS));
}

function seiteMerken(antwort){
  if(antwort.ok){ const kopie = antwort.clone(); caches.open(SEITE).then(t => t.put(self.registration.scope, kopie)); }
  return antwort;
}
// Ein gewöhnlicher Start: die Seite aus dem Topf, dahinter nachgefragt, ob es
// eine neue gibt (`no-cache`: am Zwischenspeicher des Browsers vorbei, der
// überschrieb die neue Seite sonst mit der alten; ohne Änderung antwortet der
// Server ohne Inhalt).
function seiteAusTopf(e){
  const holen = fetch(self.registration.scope, {cache:'no-cache'}).then(seiteMerken);
  e.waitUntil(holen.catch(() => {}));
  return gemerkt(SEITE).then(treffer => treffer || holen);
}
// `forceReload`. Nach einem Update liegt die neue Seite schon da, und das Netz
// wird nicht mehr gebraucht: das Neuladen holte sie vorher ein zweites Mal und
// blieb stehen, wenn das Netz in diesem Moment fehlte. Der Knopf „Neu laden"
// fragt das Netz und nimmt die gemerkte Seite, wenn es nicht antwortet.
async function neuLaden(e, nach){
  const da = nach && await gemerkt('kicker-seite-' + nach);
  if(da) return da;
  const holen = fetch(e.request).then(seiteMerken);
  e.waitUntil(holen.catch(() => {}));
  const antwort = await bisFrist(holen, SEITE_FRIST_MS).catch(() => null);
  return antwort && antwort.ok ? antwort : (await gemerkt(SEITE)) || holen;
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if(r.method !== 'GET') return;
  const url = new URL(r.url);
  if(url.origin === self.location.origin){
    if(r.mode === 'navigate')
      return e.respondWith(url.searchParams.has('_cb') ? neuLaden(e, url.searchParams.get('_upd')) : seiteAusTopf(e));
    if(url.pathname.endsWith('/icon.png')) return e.respondWith(ausTopfUndNachfuellen(e, SEITE, r));
    return;
  }
  if(FREMDE_HOSTS.includes(url.hostname)) e.respondWith(ausTopfUndNachfuellen(e, FREMD, r));
});
