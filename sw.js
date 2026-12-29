/* Guarda la app en el equipo para que abra sin internet. Los dibujos de las cartas y tus datos no pasan por acá. */
const CAJA = 'holocron-22';  // el mismo número que VERSION en js/app.js
const APP = ['./', 'estilo.css', 'manifest.webmanifest', 'iconos/holocron.svg', 'iconos/holocron-192.png',
  ...['saira-600', 'saira-700', 'barlow-500', 'barlow-600', 'barlow-700'].map(f => `fuentes/${f}.woff2`),
  ...['inicio', 'cartas-base', 'rasgos', 'meta', 'partidas', 'nucleo', 'memoria', 'cartas', 'word', 'swudb', 'cuentas', 'equipo', 'replay', 'aprender', 'mazo', 'cruce', 'gustos', 'vistas', 'hyper', 'vueltas', 'agentes', 'hojas', 'dojo', 'side', 'mesa', 'practica', 'batallas', 'chat', 'charla', 'evolucion', 'como', 'qr', 'conexion', 'app'].map(f => `js/${f}.js`), ...['obrero', 'arbitro', 'ia'].map(f => `dojo/${f}.mjs`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CAJA).then(c => c.addAll(APP.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('holocron-') && k !== CAJA).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope) || u.pathname.endsWith('/sw.js')) return;  // este archivo dice qué versión hay: siempre de la red
  const clave = e.request.mode === 'navigate' ? './' : e.request;
  /* primero la red, para que una versión nueva entre apenas se publica; si tarda, no hay o GitHub contesta con un error, lo guardado.
     GitHub le dice al navegador que cada archivo vale diez minutos: con «no-cache», acá y en lo que se devuelve, siempre se pregunta si cambió */
  e.respondWith((async () => {
    const c = await caches.open(CAJA), guardado = await c.match(clave, { ignoreSearch: true });
    const red = fetch(e.request.url, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(clave, r.clone()); return r.ok || !guardado ? r : guardado; });
    red.catch(() => { });
    const r = guardado ? await Promise.race([red.catch(() => guardado), new Promise(s => setTimeout(() => s(guardado), 2500))]) : await red;
    const h = new Headers(r.headers); h.set('cache-control', 'no-cache'); return new Response(await r.blob(), { status: r.status, headers: h });
  })());
});
