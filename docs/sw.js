'use strict';
importScripts('store.js');
const CACHE = 'shell-v1', SHELL = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'main.js', 'config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// 画面の部品は端末から即表示し、裏で新しいものに入れ替える。日報データは store.js が別に保存する
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('reports.enc.json')) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
// 朝の通知が届いた時点で日報を端末に保存する。通知の本文は {"date":"YYYY-MM-DD","label":"12/26(土)"}
self.addEventListener('push', e => e.waitUntil((async () => {
  let m = {}; try { m = e.data.json(); } catch { /* 本文なし */ }
  let ok = true; try { await sync(m.date); } catch { ok = false; }
  for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage('synced');
  const name = m.label ? m.label + 'の日報' : '日報';
  await self.registration.showNotification(ok ? name + 'が届きました' : name + 'はまだ保存できていません', { body: ok ? '端末に保存しました。圏外でも読めます。' : '電波のある所でアプリを開いてください。', icon: 'icon-192.png', tag: 'asakan' });
})()));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(w => { if (!w[0]) return self.clients.openWindow('./'); w[0].postMessage('latest'); return w[0].focus(); })); });
