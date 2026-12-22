import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, NetworkOnly } from 'workbox-strategies';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';

declare global {
  interface Window {
    __WB_MANIFEST: Array<{ url: string; revision: string | null } | string>;
    skipWaiting: () => Promise<void>;
  }
}

const HTML_CACHE_NAME = 'madrasa-erp-html-v3';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();

// Precache static hashed assets & icons only; index.html uses NetworkFirst + install warm-cache
const manifestEntries = (self.__WB_MANIFEST || []).filter((entry) => {
  const url = typeof entry === 'string' ? entry : entry.url;
  return !url.endsWith('index.html') && url !== '/' && url !== '/index.html';
});
precacheAndRoute(manifestEntries);

// Warm the navigation shell cache on install/activate so opening completely offline works immediately after first login
self.addEventListener('activate', (event: Event) => {
  const extendable = event as Event & { waitUntil: (promise: Promise<unknown>) => void };
  extendable.waitUntil(
    caches.open(HTML_CACHE_NAME).then(async (cache) => {
      try {
        const resp = await fetch(new Request('/', { cache: 'reload' }));
        if (resp && resp.ok) {
          await cache.put('/', resp.clone());
          await cache.put('/index.html', resp);
        }
      } catch {
        // Ignore if activated while offline
      }
    })
  );
});

// Never cache API calls or Vite dev module endpoints
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/') || url.pathname.startsWith('/@') || url.pathname.startsWith('/src/'),
  new NetworkOnly()
);

// Always try NetworkFirst for navigations (index.html) so online launches load latest UI immediately,
// while offline launches gracefully fall back to the cached app shell
const navStrategy = new NetworkFirst({
  cacheName: HTML_CACHE_NAME,
  networkTimeoutSeconds: 4,
  plugins: [new CacheableResponsePlugin({ statuses: [200] })],
});

registerRoute(
  ({ request }) => request.mode === 'navigate',
  async (options) => {
    try {
      const response = await navStrategy.handle(options);
      if (response) return response;
    } catch {
      // Fallback below
    }
    const cache = await caches.open(HTML_CACHE_NAME);
    return (await cache.match('/')) || (await cache.match('/index.html')) || Response.error();
  }
);

registerRoute(
  ({ url }) =>
    url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com',
  new CacheFirst({
    cacheName: 'google-fonts-cache',
    plugins: [
      new ExpirationPlugin({ maxEntries: 12, maxAgeSeconds: 60 * 60 * 24 * 365 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  })
);
