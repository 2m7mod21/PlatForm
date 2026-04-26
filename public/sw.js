// Empty Service Worker to prevent registration errors
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', () => {
  // Empty
});
