// Everything is precached, so the app works with no connection at all.
const VERSION = 'tenkey-6';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'icons/180.png', 'icons/192.png', 'icons/512.png',
  ...['barlow-semi-condensed-latin-500', 'barlow-semi-condensed-latin-600', 'open-sans-latin-500', 'open-sans-latin-600'].map(f => `fonts/${f}-normal.woff2`),
  ...['main', 'unit', 'dom', 'guide', 'graph', 'graphpage', 'install', 'machine', 'faces', 'labels', 'lcd', 'mathview', 'editor', 'eval', 'num', 'format', 'solve', 'program', 'tables', 'formulas'].map(f => `src/${f}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).some(n => n.startsWith('tenkey-') && n !== VERSION); // open pages still show the old version, so reload them once
  await caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('tenkey-') && n !== VERSION).map(n => caches.delete(n)))).then(() => self.clients.claim());
  if (old) for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('#/programs/')) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
