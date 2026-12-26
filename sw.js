// Офлайн-работа: сохраняет само приложение на устройстве.
// Модель ИИ хранит отдельно библиотека WebLLM, гороскоп берётся из сети, когда она есть.
const V = 'diary-v7';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/db.js', 'js/ai.js', 'js/fallback.js', 'js/audio.js', 'js/sync.js', 'js/config.js', 'js/spheres.js', 'js/goals.js', 'js/wallet.js', 'js/llm-worker.js',
  'vendor/web-llm.js', 'vendor/zxing.min.js', 'vendor/jsbarcode.min.js', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('diary-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/horoscope.json')) {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
    return r;
  })).catch(() => caches.match('index.html')));
});
