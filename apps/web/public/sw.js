/* Noyta service worker: makes repeat visits on phones fast and light on data.
 *
 * What it caches (GET, same origin unless noted):
 *  - /_next/static/*  (content-hashed build files: JS, CSS, fonts)      cache first, kept until evicted
 *  - design thumbnails, painted art, landing shots, icons, /_next/image  stale-while-revalidate
 *  - Google Fonts CSS + files (CORS, never opaque)                       stale-while-revalidate
 * What it never touches: pages (HTML), /api, uploads, range requests (audio/video), other origins.
 * So a deploy is never hidden behind a stale page, and signed-in data is never stored.
 *
 * Kill switch: replace this file with one that calls self.registration.unregister() and deletes
 * every cache; browsers re-check /sw.js on navigation (it is served with no-cache).
 */
const VERSION = 'v1';
const STATIC = `noyta-static-${VERSION}`;
const MEDIA = `noyta-media-${VERSION}`;
const LIMITS = { [STATIC]: 400, [MEDIA]: 300 };

/* Never on a local machine: `next dev` (or another app on the same port) serves /_next/static files
 * whose names are not content-hashed, so a worker left behind by a local `next start` would keep
 * serving stale code. There it clears its caches and unregisters itself. */
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(self.location.hostname) || self.location.hostname.endsWith('.localhost');

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      if (LOCAL) {
        for (const key of await caches.keys()) if (key.startsWith('noyta-')) await caches.delete(key);
        await self.registration.unregister();
        return;
      }
      const keep = new Set([STATIC, MEDIA]);
      for (const key of await caches.keys()) if (key.startsWith('noyta-') && !keep.has(key)) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

const MEDIA_PATHS = ['/_next/image', '/showcase/', '/art/', '/landing/', '/og-scenes/', '/icons/', '/brand/', '/icon.svg', '/favicon.ico'];
const FONT_HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com']);

function strategyFor(request) {
  if (LOCAL || request.method !== 'GET' || request.headers.has('range')) return null;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith('/_next/static/')) return 'static';
    if (MEDIA_PATHS.some((p) => url.pathname.startsWith(p))) return 'media';
    return null;
  }
  if (FONT_HOSTS.has(url.hostname)) return 'media';
  return null;
}

/** Keeps a cache to roughly its limit by dropping the oldest entries (insertion order). */
async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  const extra = keys.length - LIMITS[name];
  for (let i = 0; i < extra; i++) await cache.delete(keys[i]);
}

const cacheable = (res) => res && res.ok && res.type !== 'opaque' && !/no-store/i.test(res.headers.get('cache-control') || '');

/** The cache, or null where storage is unavailable (private mode, quota): then it's plain network. */
const openCache = (name) => caches.open(name).catch(() => null);

async function cacheFirst(request) {
  const cache = await openCache(STATIC);
  const hit = cache && (await cache.match(request).catch(() => undefined));
  if (hit) return hit;
  const res = await fetch(request);
  if (cache && cacheable(res)) cache.put(request, res.clone()).then(() => trim(STATIC)).catch(() => {});
  return res;
}

async function staleWhileRevalidate(request, event) {
  const cache = await openCache(MEDIA);
  const hit = cache && (await cache.match(request).catch(() => undefined));
  const refresh = fetch(request).then((res) => {
    if (cache && cacheable(res)) cache.put(request, res.clone()).then(() => trim(MEDIA)).catch(() => {});
    return res;
  });
  if (hit) {
    // Background refresh: a network failure just keeps the cached copy.
    event.waitUntil(refresh.catch(() => {}));
    return hit;
  }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const strategy = strategyFor(event.request);
  if (!strategy) return; // the browser handles it as if there were no worker
  // Cache trouble already falls back to the network inside each strategy, so a rejection here is
  // the network itself failing: pass that on rather than asking again.
  event.respondWith(strategy === 'static' ? cacheFirst(event.request) : staleWhileRevalidate(event.request, event));
});
