const CACHE_NAME = 'miidt-repositorio-cdn-v1';

// Archivos locales + Enlaces CDN externos
const RECURSOS_A_GUARDAR = [
    './',
    './index.html',
    './Construcción.html',
    './Geomatica.html',
    './TICS.html',
    '../miidt/uagro.png',
    '../miidt/banner.png',
    '../miidt/banner1.0.png',
    '../miidt/banner2.0.png',
    '../miidt/banner3.0.png',
    '../miidt/banner4.0.png',
    '../miidt/Sismo-Resistente.png',
    '../miidt/Geomatica.png',
    '../miidt/Tecnologías_Información.png',
    // Librerías CDN (se descargan a la caché automáticamente la 1ra vez)
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/css/bootstrap.min.css',
    'https://cdn.jsdelivr.net/npm/bootstrap@5.3.2/dist/js/bootstrap.bundle.min.js',
    'https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css',
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
    'https://code.jquery.com/jquery-3.7.1.min.js'
];

// 1. Instalación: guarda en caché los archivos y las librerías CDN
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(RECURSOS_A_GUARDAR);
        })
    );
    self.skipWaiting();
});

// 2. Activación: elimina cachés antiguas
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

// 3. Intercepción de red (Cache First para librerías y Network First para páginas)
self.addEventListener('fetch', event => {
    // No intentar cachear enlaces de Google Drive
    if (event.request.url.includes('drive.google.com')) {
        return;
    }

    event.respondWith(
        caches.match(event.request).then(cachedResponse => {
            // Si ya está en caché (como Bootstrap, fuentes de iconos o imágenes), lo entrega al instante
            if (cachedResponse) {
                return cachedResponse;
            }

            // Si no está en caché, lo busca en internet y guarda una copia automáticamente
            return fetch(event.request).then(networkResponse => {
                if (!networkResponse || networkResponse.status !== 200) {
                    return networkResponse;
                }
                const responseClone = networkResponse.clone();
                caches.open(CACHE_NAME).then(cache => {
                    cache.put(event.request, responseClone);
                });
                return networkResponse;
            }).catch(() => {
                // Si no hay internet y el recurso no estaba guardado
                console.warn('Recurso no disponible sin conexión:', event.request.url);
            });
        })
    );
});