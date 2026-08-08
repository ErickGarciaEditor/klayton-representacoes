const CACHE_NAME = 'klayton-shell-2026-08-08-5'
const OFFLINE_DOCUMENT_KEY = '/__klayton-offline-document__'
const STABLE_ASSETS = [
  '/favicon-public-20260808.svg',
  '/favicon-admin-20260808.svg',
  '/pwa/icon.svg',
  '/pwa/icon-maskable.svg',
  '/pwa/icon-192.png',
  '/pwa/icon-512.png',
  '/pwa/icon-maskable-192.png',
  '/pwa/icon-maskable-512.png',
  '/pwa/apple-touch-icon.png',
  '/pwa/admin-icon.svg',
  '/pwa/admin-icon-maskable.svg',
  '/pwa/admin-icon-192.png',
  '/pwa/admin-icon-512.png',
  '/pwa/admin-icon-maskable-192.png',
  '/pwa/admin-icon-maskable-512.png',
  '/pwa/admin-apple-touch-icon.png',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(STABLE_ASSETS))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('klayton-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  )
})

async function networkFirstNavigation(request) {
  try {
    const response = await fetch(request, { cache: 'no-store' })
    const contentType = response.headers.get('content-type') ?? ''

    if (response.ok && contentType.includes('text/html')) {
      const cache = await caches.open(CACHE_NAME)
      await cache.put(OFFLINE_DOCUMENT_KEY, response.clone())
    }

    return response
  } catch {
    const cachedDocument = await caches.match(OFFLINE_DOCUMENT_KEY)

    return cachedDocument ?? new Response(
      '<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width"><title>Sem conexão</title><body><main><h1>Sem conexão</h1><p>Conecte-se à internet para carregar o site.</p></main></body></html>',
      {
        status: 503,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      },
    )
  }
}

async function networkOnlyAsset(request) {
  const response = await fetch(request)
  const contentType = response.headers.get('content-type') ?? ''

  if (contentType.includes('text/html')) {
    return new Response('Asset indisponível.', {
      status: 502,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  return response
}

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstNavigation(request))
    return
  }

  if (url.pathname === '/manifest.webmanifest' || url.pathname === '/manifest-admin.webmanifest') {
    event.respondWith(fetch(request, { cache: 'no-store' }))
    return
  }

  const isVersionedAsset = url.pathname.startsWith('/assets/')
  const isExecutableAsset = ['script', 'style', 'worker'].includes(request.destination)

  if (isVersionedAsset || isExecutableAsset) {
    event.respondWith(networkOnlyAsset(request))
    return
  }

  if (!STABLE_ASSETS.includes(url.pathname)) return

  event.respondWith(
    caches.match(request).then((cached) => cached ?? fetch(request).then((response) => {
      if (response.ok) {
        void caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()))
      }
      return response
    })),
  )
})
