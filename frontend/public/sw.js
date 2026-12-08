/* MiMandado Service Worker — Offline-First App Shell */
const CACHE_PREFIX = 'mimandado-shell-';
const SW_BUILD_VERSION = '__SW_BUILD_VERSION__';
const FALLBACK_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

let activeCacheName = `${CACHE_PREFIX}${SW_BUILD_VERSION}`;

async function getPrecacheConfig() {
  try {
    const manifestUrl = new URL('precache-manifest.json', self.registration.scope).href;
    const res = await fetch(manifestUrl, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.files) && data.files.length > 0) {
        return {
          cacheName: `${CACHE_PREFIX}${data.version || 'v1'}`,
          files: data.files,
        };
      }
    }
  } catch {
    // En desarrollo local (vite dev) puede no existir precache-manifest.json
  }
  return { cacheName: `${CACHE_PREFIX}dev-v1`, files: FALLBACK_SHELL };
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const { cacheName, files } = await getPrecacheConfig();
      activeCacheName = cacheName;
      const cache = await caches.open(cacheName);
      const absoluteUrls = files.map((file) => new URL(file, self.registration.scope).href);

      await Promise.allSettled(
        absoluteUrls.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Ignora archivos opcionales si fallan durante precache en dev
          }
        })
      );

      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      const { cacheName } = await getPrecacheConfig();
      activeCacheName = cacheName;

      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== activeCacheName)
          .map((key) => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isApiRequest(url) {
  return url.pathname.includes('/api/') || url.pathname.includes('-api/');
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isApiRequest(url)) return;

  // Navegacion SPA: Network-First con respaldo offline a index.html en cache
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const indexUrl = new URL('index.html', self.registration.scope).href;
        const rootUrl = new URL('./', self.registration.scope).href;
        try {
          const networkResponse = await fetch(request, { cache: 'no-store' });
          if (networkResponse.ok) {
            const cache = await caches.open(activeCacheName);
            cache.put(indexUrl, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          const cached =
            (await caches.match(request)) ||
            (await caches.match(indexUrl)) ||
            (await caches.match(rootUrl));
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="es"><meta charset="utf-8"><title>Sin conexión</title><body style="font-family:sans-serif;padding:2rem;text-align:center"><h1>MiMandado — Sin conexión</h1><p>Abre la app con señal al menos una vez para precargar el modo offline.</p></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // Recursos estaticos (JS, CSS, iconos, manifest): Cache-First + guardado en runtime
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;

      try {
        const networkResponse = await fetch(request);
        if (networkResponse.ok && networkResponse.type === 'basic') {
          const cache = await caches.open(activeCacheName);
          cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      } catch {
        return new Response('', { status: 503, statusText: 'Offline' });
      }
    })()
  );
});
