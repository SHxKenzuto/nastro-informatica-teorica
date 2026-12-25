// Uso offline. VERSION è calcolata dai file: dopo ogni modifica esegui  node build-sw.mjs
const VERSION = '000dc596d8';
const FILES = ['./', 'style.css', 'engine.js', 'ui.js', 'labs.js', 'content.js', 'app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];
// Altre app condividono questo dominio: si toccano solo le cache che iniziano con "nastro-"
const APP = 'nastro-app-' + VERSION, FONTS = 'nastro-font-1';
const isFont = u => u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com';

// I caratteri sono facoltativi: se mancano l'app usa quelli di sistema
async function saveFonts() {
  const html = await (await (await caches.open(APP)).match('./')).text();
  const css = html.match(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)[1].replace(/&amp;/g, '&');
  const c = await caches.open(FONTS); if (await c.match(css)) return;
  const r = await fetch(css); if (!r.ok) return;
  const files = new Set([...(await r.clone().text()).matchAll(/\/\* latin \*\/[^}]*?url\((https:[^)]+)\)/g)].map(m => m[1]));
  await c.addAll([...files]); await c.put(css, r);
}
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(APP)).addAll(FILES.map(f => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('nastro-') && k !== APP && k !== FONTS) await caches.delete(k);
  await self.clients.claim();
  await saveFonts().catch(() => {});
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (u.origin === location.origin && u.href.startsWith(self.registration.scope)) e.respondWith((async () => {
    const c = await caches.open(APP);
    return (await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })) || fetch(r);
  })());
  else if (isFont(u)) e.respondWith((async () => {
    const c = await caches.open(FONTS), hit = await c.match(r.url, { ignoreVary: true }); if (hit) return hit;
    const res = await fetch(r); if (res.ok) e.waitUntil(c.put(r.url, res.clone())); return res;
  })());
});
