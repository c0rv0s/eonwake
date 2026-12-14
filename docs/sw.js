// Every deployed game is one self-contained page. Cache only its files and
// leave other projects hosted on this origin alone.
const root = self.registration.scope
const prefix = 'eonwake:' + root + ':'
const cacheName = prefix + '627051965c323e7e'
const files = ["index.html","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png","maskable.png"].map((name) => new URL(name, root).href)
const entry = new URL('index.html', root).href

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      await cache.addAll(files.map((url) => new Request(url, { cache: 'reload' })))
      await self.skipWaiting()
    })(),
  )
})
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name)
      }
      await self.clients.claim()
    })(),
  )
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  url.search = url.hash = ''
  const file = url.href === root ? entry : url.href
  if (!files.includes(file)) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName)
      // Prefer the deployed single-file game on launch. Keep the last
      // complete install for offline, slow, and failed navigations.
      if (file === entry) {
        const abort = new AbortController()
        const timer = setTimeout(() => abort.abort(), 4000)
        try {
          const live = await fetch(request, { cache: 'no-store', signal: abort.signal })
          if (live.ok && !live.redirected && live.headers.get('content-type')?.includes('text/html'))
            return live
        } catch {
        } finally {
          clearTimeout(timer)
        }
      }
      return (await cache.match(file)) || fetch(request)
    })(),
  )
})
