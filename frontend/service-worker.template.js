/*
 * Elemental Fights - service worker network-only.
 *
 * Este worker no guarda respuestas en Cache Storage. Su unica funcion es
 * controlar la version desplegada y migrar a los clientes que todavia tienen
 * el service worker de Angular. Todas las peticiones van a la red y, si no
 * hay conexion, fallan (no hay modo offline).
 *
 * SW_VERSION lo inyecta scripts/build-service-worker.mjs en cada build.
 */
const SW_VERSION = '__SW_VERSION__';
const LEGACY_CACHE_PREFIXES = ['ngsw:', 'element-fights-'];

self.__ELEMENT_FIGHTS_SW_VERSION__ = SW_VERSION;

function hasLegacyCaches(cacheNames) {
  return cacheNames.some((name) =>
    LEGACY_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix)),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const migratingFromAngular = hasLegacyCaches(cacheNames);

      // Primera instalacion y migracion desde el SW de Angular: activar ya.
      // Actualizacion normal: esperar a que el usuario acepte el aviso.
      if (migratingFromAngular || !self.registration.active) {
        await self.skipWaiting();
      }
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      const migratingFromAngular = cacheNames.some((name) => name.startsWith('ngsw:'));

      await Promise.all(cacheNames.map((name) => caches.delete(name)));
      await self.clients.claim();

      if (migratingFromAngular) {
        // La app antigua no conoce el aviso de actualizacion: recargar las
        // pestanas abiertas para que carguen esta version desde la red.
        const clients = await self.clients.matchAll({ type: 'window' });
        await Promise.all(
          clients.map((client) =>
            'navigate' in client ? client.navigate(client.url).catch(() => undefined) : undefined,
          ),
        );
      }
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Socket.IO gestiona su propia conexion (incluido el polling).
  if (url.pathname.startsWith('/socket.io')) return;

  event.respondWith(fetch(request, { cache: 'no-store' }));
});
