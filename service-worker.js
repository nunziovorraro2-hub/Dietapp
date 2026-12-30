const CACHE_NAME = 'mate-demo-v1';
const APP_SHELL = ['./', 'index.html', 'style.css', 'data.js', 'app.js', 'manifest.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(APP_SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('mate-demo-') && n !== CACHE_NAME).map(n => caches.delete(n))))));
self.addEventListener('fetch', e => e.respondWith(fetch(e.request).catch(() => caches.match(e.request))));
