const buildId = new URL(self.location.href).searchParams.get('v') || 'local';
const CACHE_NAME = `campuspulse-app-shell-${buildId}`;
const APP_SHELL = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.webmanifest',
  '/precache-manifest.json',
  '/campuspulse-logo.jpeg',
  '/app-icon-180.png',
  '/app-icon-192.png',
  '/app-icon-512.png',
  '/app-icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const manifestResponse = await fetch('/precache-manifest.json', { cache: 'no-store' });
    if (!manifestResponse.ok) throw new Error('Could not load the CampusPulse static asset manifest.');
    const assets = await manifestResponse.json();
    if (!Array.isArray(assets) || assets.some((asset) =>
      typeof asset !== 'string' || !asset.startsWith('/assets/') || asset.startsWith('//')
    )) {
      throw new Error('The CampusPulse static asset manifest is invalid.');
    }
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...APP_SHELL, ...assets]);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith('campuspulse-app-shell-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname === '/api' ||
    url.pathname.startsWith('/api/')
  ) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(async (response) => {
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put('/index.html', response.clone());
        }
        return response;
      }).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match('/offline.html')) ||
          (await cache.match('/index.html')) ||
          Response.error();
      })
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);
        if (cached) return cached;
        const response = await fetch(request);
        if (response.ok) await cache.put(request, response.clone());
        return response;
      })()
    );
  }
});
