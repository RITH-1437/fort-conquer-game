/**
 * Minimal PWA service worker (valid plain JS — copied verbatim by Vite).
 * - Navigation (HTML): network-first so desktop/mobile PWAs always get the
 *   latest deployed version on first open, with offline fallback.
 * - API / Supabase / OAuth: network-only (never cached).
 * - Static assets (sprites, hashed bundles): cache-first with background refresh.
 */
const CACHE = 'fc-rebuild-v2';
const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/favicon.png',
  '/manifest.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(SHELL_ASSETS);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept cross-origin APIs, Supabase, Google OAuth, or Vercel Insights.
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/_vercel/')
  ) {
    return;
  }

  // HTML navigations: network-first so installed desktop PWAs auto-update immediately.
  if (request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const fresh = await fetch(request, { cache: 'no-cache' });
          if (fresh.ok) cache.put(request, fresh.clone());
          return fresh;
        } catch {
          return (await cache.match(request)) ?? (await cache.match('/index.html')) ?? new Response('Offline', { status: 503 });
        }
      })(),
    );
    return;
  }

  // Static same-origin assets: serve cached immediately, refresh in background.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        })
        .catch(() => cached);
      return cached ?? network;
    })(),
  );
});
