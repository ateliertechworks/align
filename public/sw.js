/* Offline support. Keeps only the public instant check and static files: pages with project data are never stored. */
const PAGE = 'align-page-v2', FILES = 'align-files-v2';

async function keep(response) {
  const html = await response.clone().text();
  const urls = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) || [])].concat('/icons/192.png');
  const files = await caches.open(FILES);
  await Promise.all(urls.map(async (u) => { if (!(await files.match(u))) await files.add(u).catch(() => {}); }));
  // Fonts are named inside the stylesheets.
  for (const u of urls.filter((x) => /\.css/.test(x))) {
    const css = await (await files.match(u))?.text();
    const base = new URL(u, location.origin);
    await Promise.all([...(css || '').matchAll(/url\(["']?([^"')]+\.woff2)/g)].map(async (m) => { const f = new URL(m[1], base).href; if (!(await files.match(f))) await files.add(f).catch(() => {}); }));
  }
  await (await caches.open(PAGE)).put('/try', response);
}
async function instantCheck() {
  try {
    const r = await fetch('/try', { credentials: 'omit' });
    if (r.ok) { await keep(r.clone()); return r; }
  } catch { /* offline */ }
  return (await caches.match('/try')) || Response.error();
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(fetch('/try', { credentials: 'omit' }).then((r) => (r.ok ? keep(r) : undefined))); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== PAGE && k !== FILES) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (r.mode === 'navigate' && r.destination === 'document') {
    // The address may hold text shared from another app, so it is left out of the request.
    if (u.pathname === '/try') e.respondWith(instantCheck());
    else e.respondWith(fetch(r).catch(() => Response.redirect('/try', 302)));
  } else if (u.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(r).then((hit) => hit || fetch(r)));
  }
});
