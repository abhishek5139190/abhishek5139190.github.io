// Offline support: the whole app is cached and served from cache,
// refreshed in the background (bump SHELL_VERSION on big changes).

const SHELL_VERSION = 'v2';
const SHELL_CACHE = `speak30-shell-${SHELL_VERSION}`;

const SHELL = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/app.js',
  './js/analyzer.js',
  './js/audio.js',
  './js/recorder-worklet.js',
  './js/storage.js',
  './js/speech.js',
  './js/topics.js',
  './js/lang/en.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('speak30-') || k === 'transformers-cache') && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const scope = new URL(self.registration.scope);
  if (!url.pathname.startsWith(scope.pathname)) return;
  e.respondWith(staleWhileRevalidate(req));
});

async function staleWhileRevalidate(req) {
  const cache = await caches.open(SHELL_CACHE);
  const isNav = req.mode === 'navigate';
  const hit = await cache.match(isNav ? './index.html' : req, { ignoreSearch: true });
  const network = fetch(req)
    .then((res) => { if (res.ok) cache.put(isNav ? './index.html' : req, res.clone()); return res; })
    .catch(() => null);
  if (hit) { network; return hit; }
  return (await network) || new Response('Offline', { status: 503, statusText: 'Offline' });
}
