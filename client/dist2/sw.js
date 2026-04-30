const CACHE_NAME = 'weather-flare-v15';
const STATIC_CACHE = 'weather-flare-static-v14';
const API_CACHE = 'weather-flare-api-v1';

const STATIC_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png'
];

const API_CACHE_DURATION = 10 * 60 * 1000;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.log('Cache addAll failed, continuing anyway:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== STATIC_CACHE && name !== API_CACHE)
          .map((name) => caches.delete(name))
      );
    }).then(() => clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleApiRequest(event.request));
    return;
  }
  
  if (url.origin !== location.origin) return;
  
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      
      return fetch(event.request).then((response) => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        
        return response;
      }).catch(() => {
        if (event.request.destination === 'document') {
          return caches.match('/');
        }
      });
    })
  );
});

async function handleApiRequest(request) {
  const cache = await caches.open(API_CACHE);
  const cacheKey = request.url;
  
  try {
    const response = await fetch(request);
    
    if (response.ok) {
      const responseWithTimestamp = response.clone();
      const headers = new Headers(responseWithTimestamp.headers);
      headers.set('sw-cached-at', Date.now().toString());
      
      const body = await responseWithTimestamp.blob();
      const cachedResponse = new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers: headers
      });
      
      cache.put(cacheKey, cachedResponse);
    }
    
    return response;
  } catch (error) {
    const cachedResponse = await cache.match(cacheKey);
    
    if (cachedResponse) {
      const cachedAt = cachedResponse.headers.get('sw-cached-at');
      const age = cachedAt ? Date.now() - parseInt(cachedAt) : Infinity;
      
      if (age < API_CACHE_DURATION) {
        console.log('[SW] Serving cached API response:', cacheKey);
        return cachedResponse;
      }
    }
    
    throw error;
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow('/');
      }
    })
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  const data = event.data.json();
  const options = {
    body: data.body || 'Weather conditions have changed',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Weather Flare', options)
  );
});
