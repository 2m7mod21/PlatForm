// ─── Manasa Platform — Production Service Worker ──────────────────────────
// Strategies:
//  • Cache First    : fonts, images, icons, SVGs (long-lived)
//  • SWR            : /_next/static JS & CSS chunks
//  • Network First  : Supabase API / all other requests
// ──────────────────────────────────────────────────────────────────────────

const CACHE_VERSION = 'v3';
const STATIC_CACHE  = `manasa-static-${CACHE_VERSION}`;
const IMAGE_CACHE   = `manasa-images-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `manasa-dynamic-${CACHE_VERSION}`;

// Assets to pre-cache on install
const PRECACHE_URLS = [
  '/',
  '/manifest.json',
];

// ── Install ───────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

// ── Activate: clean up old caches ─────────────────────────────────────────
self.addEventListener('activate', (event) => {
  const validCaches = [STATIC_CACHE, IMAGE_CACHE, DYNAMIC_CACHE];
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => !validCaches.includes(key))
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// ── Fetch: route to the correct strategy ─────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET and cross-origin requests we don't control
  if (request.method !== 'GET') return;
  if (url.origin !== self.location.origin &&
      !url.hostname.endsWith('supabase.co') &&
      !url.hostname.endsWith('googleapis.com') &&
      !url.hostname.endsWith('gstatic.com')) return;

  // ① Supabase API → Network First
  if (url.hostname.endsWith('supabase.co')) {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE, 4000));
    return;
  }

  // ② Next.js static JS/CSS chunks → Stale While Revalidate
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(staleWhileRevalidate(request, STATIC_CACHE));
    return;
  }

  // ③ Next.js optimised images → Cache First (long-lived)
  if (url.pathname.startsWith('/_next/image')) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, 2592000)); // 30 days
    return;
  }

  // ④ Static assets: fonts, images, SVG, icons → Cache First
  if (/\.(woff2?|ttf|otf|eot|png|jpg|jpeg|gif|webp|avif|svg|ico)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, IMAGE_CACHE, 2592000));
    return;
  }

  // ⑤ Google Fonts stylesheets/files → Cache First
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, STATIC_CACHE, 31536000)); // 1 year
    return;
  }

  // ⑥ HTML pages → Network First with offline fallback
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(networkFirst(request, DYNAMIC_CACHE, 3000));
    return;
  }

  // ⑦ Everything else → Network First
  event.respondWith(networkFirst(request, DYNAMIC_CACHE, 5000));
});

// ── Strategy: Cache First ─────────────────────────────────────────────────
async function cacheFirst(request, cacheName, maxAgeSeconds) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) {
    const cachedDate = cached.headers.get('sw-cached-at');
    if (cachedDate) {
      const age = (Date.now() - parseInt(cachedDate, 10)) / 1000;
      if (age < maxAgeSeconds) return cached;
    } else {
      return cached;
    }
  }
  try {
    const response = await fetch(request);
    if (response.ok) {
      const headers = new Headers(response.headers);
      headers.set('sw-cached-at', String(Date.now()));
      const cloned = new Response(await response.clone().arrayBuffer(), {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
      cache.put(request, cloned);
    }
    return response;
  } catch {
    return cached || new Response('Offline', { status: 503 });
  }
}

// ── Strategy: Stale While Revalidate ────────────────────────────────────
async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  }).catch(() => null);
  return cached || await fetchPromise;
}

// ── Strategy: Network First ──────────────────────────────────────────────
async function networkFirst(request, cacheName, timeoutMs) {
  const cache = await caches.open(cacheName);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    clearTimeout(timeoutId);
    const cached = await cache.match(request);
    return cached || new Response('Offline', { status: 503, headers: { 'Content-Type': 'text/plain' } });
  }
}

