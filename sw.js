// ランダム配置ダーツ：オフライン用のキャッシュ
// 中身が変わるたびに VERSION が変わり、次に開いたときに新しい版へ入れ替わる
const VERSION = '3bd9cf154e';
const CACHE = 'rld-' + VERSION;
const FONT_CACHE = 'rld-fonts';
const APP = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('rld-') && k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // フォント（Google Fonts）：一度読めたら保存しておき、オフラインでも使う
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONT_CACHE).then(async c => {
      const hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  // ページ本体：つながるときは最新を取りに行き（3秒まで）、だめならキャッシュ。更新がすぐ反映される
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await Promise.race([fetch(req, { cache: 'no-store' }), new Promise((_, ng) => setTimeout(() => ng(0), 3000))]);
        if (r.ok) { c.put('./index.html', r.clone()); return r; }
      } catch (er) {}
      return (await c.match('./index.html')) || (await caches.match('./index.html')) || fetch(req);
    })());
    return;
  }
  // アイコンなど：キャッシュを先に使う
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
});
