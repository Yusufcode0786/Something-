// =============================================================
// sw.js — Simple Offline Cache (Service Worker)
// =============================================================
// UI files aur core scripts cache karta hai taaki slow internet
// ya offline mein bhi lessons fast khul sakein.

const CACHE_NAME = 'yusufcode-v17';
const CORE_ASSETS = [
    './',
    './index.html',
    './style.css',
    './dashboard.css',
    './mobile.css',
    './app.js',
    './lessons.js',
    './editor.js',
    './terminal.js',
    './pyodide-worker.js',
    './search.js',
    './courses.js',
    './progress.js',
    './navigation.js',
    './settings.js',
    './chat.js',
    './genie.js',
    './genie-poses.js',
    './genie.css',
    './assets/poses/wave.webp',
    './assets/poses/explain.webp',
    './assets/poses/idea.webp',
    './assets/poses/right.webp',
    './assets/poses/left.webp',
    './assets/poses/present.webp',
    './assets/poses/thinking.webp',
    './assets/poses/celebrate.webp',
    './assets/poses/crossed.webp',
    './assets/audio/genie_welcome.mp3',
    './assets/audio/genie_checkin.mp3',
    './assets/audio/genie_reallife.mp3',
    './assets/audio/genie_step_0.mp3',
    './assets/audio/genie_step_1.mp3',
    './assets/audio/genie_step_2.mp3',
    './assets/audio/genie_step_3.mp3',
    './assets/audio/genie_step_4.mp3',
    './assets/genie.png',
    './assets/genie-half.png',
    './assets/genie-talk.png',
    './registry.js',
    './roadmap.js'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
        )
    );
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;
    const url = new URL(event.request.url);
    if (url.origin !== location.origin) return;

    event.respondWith(
        caches.match(event.request).then((cached) => {
            const networkFetch = fetch(event.request).then((res) => {
                if (res && res.status === 200) {
                    const copy = res.clone();
                    caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
                }
                return res;
            }).catch(() => cached);
            return cached || networkFetch;
        })
    );
});
