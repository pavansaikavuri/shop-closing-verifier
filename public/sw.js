const CACHE_NAME = 'shop-closing-v2';
const BASE_SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/icon.svg'];

async function precacheShellAndAssets(cache) {
  await cache.addAll(BASE_SHELL_URLS);
  try {
    const res = await fetch('/index.html', { cache: 'no-cache' });
    if (!res.ok) return;
    const html = await res.text();
    const assetUrls = new Set();
    const attrRegex = /(?:src|href)=["'](\/assets\/[^"']+)["']/g;
    let match;
    while ((match = attrRegex.exec(html)) !== null) {
      assetUrls.add(match[1]);
    }
    if (assetUrls.size > 0) {
      await cache.addAll([...assetUrls]);
    }
  } catch {
    // Base shell URLs remain cached even if asset discovery fails
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => precacheShellAndAssets(cache))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
