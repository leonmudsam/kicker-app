const SW_FASSUNG = '2026.12.25.1b8ace2c';
const SEITE = 'kicker-seite-' + SW_FASSUNG;
const FREMD = 'kicker-fremd';
const FREMDE_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'];
const SEITE_FRIST_MS = 5000, FREMD_FRIST_MS = 10000;
const bisFrist = (p, ms) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('keine Antwort')), ms))]);
const gemerkt = topf => caches.match(self.registration.scope, {cacheName:topf}).catch(() => undefined);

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
function seiteAusTopf(e){
  const holen = fetch(self.registration.scope, {cache:'no-cache'}).then(seiteMerken);
  e.waitUntil(holen.catch(() => {}));
  return gemerkt(SEITE).then(treffer => treffer || holen);
}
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
