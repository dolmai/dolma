const CACHE_NAME = 'dolma-shell-react-v4';
const APP_SHELL = [
  './',
  './index.html',
  './account/',
  './account/index.html',
  './admin-inbox/',
  './admin-inbox/index.html',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith('dolma-shell-') && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then(response => {
        if (!response || !response.ok) return response;
        const copy = response.clone();
        return caches.open(CACHE_NAME)
          .then(cache => cache.put(request, copy))
          .then(() => response)
          .catch(() => response);
      }).catch(async () => {
        return (await caches.match(request)) ||
          ((url.pathname === '/account' || url.pathname.endsWith('/account/')) ? await caches.match('./account/index.html') : null) ||
          ((url.pathname === '/admin-inbox' || url.pathname.endsWith('/admin-inbox/')) ? await caches.match('./admin-inbox/index.html') : null) ||
          (await caches.match('./')) ||
          (await caches.match('./index.html'));
      })
    );
    return;
  }

  const isAppAsset = ['script', 'style', 'image', 'font'].includes(request.destination) ||
    /\.(?:m?js|css|woff2?|ttf|otf|svg|png|jpe?g|webp|avif)(?:\?.*)?$/i.test(url.pathname + url.search);

  event.respondWith(
    caches.match(request).then(async cached => {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (!response || !response.ok) return response;
        if (isAppAsset) {
          const copy = response.clone();
          await caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      } catch (error) {
        if (isAppAsset) {
          const fallback = await caches.match(request);
          if (fallback) return fallback;
        }
        throw error;
      }
    })
  );
});
