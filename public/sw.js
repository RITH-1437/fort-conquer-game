/**
 * Minimal PWA service worker (shell + network-first for API).
 * Generated inline to avoid a build plugin dependency.
 * Version bump here clears old caches.
 */
const CACHE = 'fc-rebuild-v1';
const ASSETS = [
  '/',
  '/index.html',
  '/favicon.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event: ExtendableEvent) => {
  (event as ExtendableEvent & { waitUntil: (p: Promise<unknown>) => void }).waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(ASSETS);
      self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  (event as ExtendableEvent & { waitUntil: (p: Promise<unknown>) => void }).waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  const url = new URL(request.url);

  // API / Supabase / auth: network-first, no cache.
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase')) {
    event.respondWith(
      fetch(request).catch(() => new Response('Offline', { status: 503 })),
    );
    return;
  }

  // Static assets: cache-first, update in background.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const network = fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      }).catch(() => cached);
      return cached ?? network;
    })(),
  );
});
