import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'

const file = (name) => readFileSync(new URL('../docs/' + name, import.meta.url))
const manifest = JSON.parse(file('manifest.webmanifest'))
const scope = 'https://example.test/eonwake/'
const url = (name) => new URL(name, scope).href

test('the installable game uses the same bundle and all icons fit the declared sizes', () => {
  const html = file('index.html').toString()
  const offline = readFileSync(new URL('../Native/Eonwake.html', import.meta.url), 'utf8')
  assert.equal(html.slice(html.indexOf('<title>')), offline.slice(offline.indexOf('<title>')))
  assert.match(html, /rel="manifest" href="\.\/manifest.webmanifest"/)
  assert.match(html, /serviceWorker.register\('\.\/sw.js'/)
  assert.equal(url(manifest.start_url), scope)
  assert.equal(url(manifest.scope), scope)
  assert.equal(manifest.display, 'standalone')
  assert(manifest.icons.some((item) => item.purpose === 'maskable'))
  const icons = [...manifest.icons, { src: './icon-180.png', sizes: '180x180' }]
  for (const { src, sizes } of icons) {
    const data = file(src)
    assert.equal(data.toString('ascii', 1, 4), 'PNG')
    assert.equal(data.readUInt32BE(16) + 'x' + data.readUInt32BE(20), sizes)
  }
})

test('the Pages worker starts offline under its project path and leaves other apps alone', async () => {
  const events = {}
  const unrelated = 'eonwake:https://example.test/other/:old'
  const buckets = new Map([
    [unrelated, null],
    ['eonwake:' + scope + ':old', null],
  ])
  const worker = {
    registration: { scope },
    addEventListener(name, fn) {
      events[name] = fn
    },
    clients: { claim() {} },
    skipWaiting() {},
  }
  const cache = new Map()
  const storage = {
    keys: async () => [...buckets.keys()],
    delete: async (key) => buckets.delete(key),
    async open(key) {
      buckets.set(key, cache)
      return {
        addAll(requests) {
          for (const req of requests) {
            assert(req.url.startsWith(scope))
            assert.equal(req.cache, 'reload')
            cache.set(req.url, file(req.url.slice(scope.length)))
          }
        },
        match: async (key) => cache.get(key),
      }
    },
  }
  const run = (name, payload = {}) => {
    let job
    const track = (promise) => {
      job = promise
    }
    events[name]({ ...payload, waitUntil: track, respondWith: track })
    return job
  }
  let online = false
  const fetch = async (req, options) => {
    assert.equal(options.cache, 'no-store')
    if (!online) throw new Error('offline')
    return new Response('new deployment', { headers: { 'content-type': 'text/html' } })
  }
  vm.runInNewContext(file('sw.js').toString(), {
    self: worker,
    URL,
    Request,
    caches: storage,
    fetch,
    AbortController,
    setTimeout,
    clearTimeout,
  })
  await run('install')
  await run('activate')
  assert.equal(buckets.size, 2)
  assert(buckets.has(unrelated))
  assert(!buckets.has('eonwake:' + scope + ':old'))
  const get = (name, method = 'GET') => run('fetch', { request: new Request(url(name), { method }) })
  for (const name of [
    'index.html',
    'manifest.webmanifest',
    'icon-180.png',
    ...manifest.icons.map((i) => i.src),
  ])
    assert.deepEqual(await get(name), file(name))
  assert.deepEqual(await get('./?launch=offline'), file('index.html'))
  online = true
  assert.equal(await (await get('./')).text(), 'new deployment')
  assert.equal(await (await get('index.html?from=pwa')).text(), 'new deployment')
  assert.equal(get('../index.html'), undefined)
  assert.equal(get('https://other.test/eonwake/'), undefined)
  assert.equal(get('./', 'POST'), undefined)
})

test('PWA checks on return and reconnect, and applies an update only at the menu', async () => {
  const code = file('index.html').toString().split('<script>')[1].split('</script>')[0]
  const events = {}
  const listen = (name, fn) => (events[name] = fn)
  let updates = 0,
    reloads = 0,
    home = false
  const workers = {
    controller: null,
    addEventListener: listen,
    register: async () => ({
      update: async () => {
        updates++
      },
    }),
  }
  const window = { isSecureContext: true, addEventListener: listen }
  const document = {
    hidden: false,
    addEventListener: listen,
    querySelector: (q) => q === '#hud .home' && home,
  }
  const location = { protocol: 'https:', reload: () => reloads++ }
  vm.runInNewContext(code, {
    navigator: { serviceWorker: workers },
    document,
    window,
    location,
    setInterval: (fn) => (events.tick = fn),
  })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(updates, 1)
  await events.online()
  await events.visibilitychange()
  await events.pageshow()
  await events.tick()
  assert.equal(updates, 5)
  document.hidden = true
  await events.tick()
  assert.equal(updates, 5)
  events.controllerchange()
  home = true
  window.applyGameUpdate()
  assert.equal(reloads, 0)
  home = false
  events.controllerchange()
  assert.equal(reloads, 0)
  home = true
  window.applyGameUpdate()
  window.applyGameUpdate()
  assert.equal(reloads, 1)
})
