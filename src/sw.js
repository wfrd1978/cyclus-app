// Service worker: de app werkt ook zonder internet. Bij het bouwen vult vite.config.js de lijst met
// bestanden en het versienummer in. Een nieuwe versie wordt eerst compleet klaargezet en gaat pas
// draaien als de app is afgesloten of iemand op 'Vernieuwen' tikt.
const VERSIE = '__SW_VERSIE__';
const BESTANDEN = ['__SW_BESTANDEN__'];
const CACHE = `cyclus-${VERSIE}`;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(BESTANDEN.map((b) => new Request(b, { cache: 'reload' })))));
});

self.addEventListener('activate', (event) => {
  // Alleen de eigen oude versies opruimen: de andere apps op dit webadres hebben ook een cache.
  event.waitUntil(
    caches
      .keys()
      .then((namen) => Promise.all(namen.filter((n) => n.startsWith('cyclus-') && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'nu') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const bewaard = await cache.match(request.mode === 'navigate' ? './' : request, { ignoreVary: true });
      return bewaard ?? fetch(request);
    })
  );
});
