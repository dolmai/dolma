const CACHE_NAME = 'dolma-shell-react-v2';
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
          (url.pathname.endsWith('/account/') ? await caches.match('./account/index.html') : null) ||
          (url.pathname.endsWith('/admin-inbox/') ? await caches.match('./admin-inbox/index.html') : null) ||
          (await caches.match('./')) ||
          (await caches.match('./index.html'));
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => cached || fetch(request).then(response => {
      if (!response || !response.ok) return response;
      const copy = response.clone();
      return caches.open(CACHE_NAME)
        .then(cache => cache.put(request, copy))
        .then(() => response)
        .catch(() => response);
    }))
  );
});
