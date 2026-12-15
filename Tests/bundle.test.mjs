import * as E from '../Game/engine.mjs'
import { pos, elevation, targetOffset } from '../Game/art.mjs'
import { systemView, systemPoint, pickSystem, paintSystem, focusFormation } from '../Game/system.mjs'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { test } from 'node:test'
import assert from 'node:assert/strict'

const noop = () => {}
const fakePaint = (canvas) =>
  new Proxy(
    {
      canvas,
      clearRect() { canvas.clears = (canvas.clears || 0) + 1 },
      measureText: () => ({ width: 55 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop: noop }),
    },
    {
      get(target, key) {
        return target[key] ?? noop
      },
    },
  )
function runGame(saved, width = 1280, height = 800) {
  const handlers = {},
    store = {},
    elements = {}
  for (const id of [
    'sky',
    'viewport',
    'map',
    'fx',
    'hud',
    'notice',
    'honors',
    'introductions',
    'briefing',
    'modal',
    'forecast',
  ]) {
    elements[id] = {
      style: {},
      innerHTML: '',
      getContext() {
        return fakePaint(this)
      },
      remove: noop,
      querySelector: () => ({ scrollTop: 0 }),
      querySelectorAll: () => [],
      appendChild: noop,
      replaceChildren() {
        this.innerHTML = ''
      },
      getBoundingClientRect: () => ({ left: 0, top: 0 }),
      setPointerCapture: noop,
      addEventListener(k, f) {
        handlers[id + '-' + k] = f
      },
    }
  }
  const game = {
    performance: { now: () => 300 },
    window: null,
    devicePixelRatio: 1,
    innerWidth: width,
    innerHeight: height,
    document: {
      getElementById: (k) => elements[k],
      body: { style: {}, classList: { toggle: noop } },
      createElement: () => ({ remove: noop }),
      addEventListener(k, f) {
        handlers[k] = f
      },
    },
    localStorage: {
      getItem: () => saved,
      setItem: (k, v) => {
        store.save = v
      },
    },
    requestAnimationFrame: noop,
    matchMedia: () => ({ matches: false }),
    setTimeout: (fn) => fn(),
    clearTimeout: noop,
    addEventListener: (event, listener) => (handlers['window-' + event] = listener),
  }
  game.window = game
  let code = readFileSync(new URL('../Native/Eonwake.html', import.meta.url), 'utf8')
    .split('<script>')[1]
    .split('</script>')[0]
  vm.runInNewContext(code, game)
  return {
    game,
    store,
    elements,
    handlers,
    windowEvent: (event) => handlers['window-' + event]({ type: event }),
    pointer: (type, clientX, clientY, pointerId = 1) =>
      handlers['map-pointer' + type]({ button: 0, clientX, clientY, pointerId, preventDefault: noop }),
    wheel: (deltaY) => handlers['map-wheel']({ clientX: 640, clientY: 400, deltaY, preventDefault: noop }),
    action: (key) => handlers.click({ target: { closest: () => ({ dataset: { a: key } }) } }),
  }
}
test('iPhone Home Screen controls and taps fit inside the visible window even with a taller sky', () => {
  const { game, elements, windowEvent, action, pointer } = runGame(undefined, 402, 812)
  game.screen = { width: 402, height: 874 }
  game.navigator = { standalone: true }
  elements.sky.clientHeight = 874
  windowEvent('pageshow')
  const checkHeight = (h) => {
    assert.equal(elements.viewport.style.maxHeight, h + 'px')
    assert.equal(elements.map.height, h)
    assert.equal(elements.fx.height, h)
  }
  assert.equal(elements.sky.height, 874)
  assert(!game.document.body.style.height)
  checkHeight(812)
  for (const key of ['new', 'mode:galaxy']) action(key)
  assert.match(elements.modal.innerHTML, /Play as/)
  game.innerHeight = 874
  game.visualViewport = { height: 812 }
  windowEvent('resize')
  checkHeight(812)
  for (const key of ['picked', 'start']) action(key)
  for (const event of ['down', 'up']) pointer(event, 201, 414)
  assert.match(elements.hud.innerHTML, /unitCard/)
  game.visualViewport.height = 874
  windowEvent('resize')
  checkHeight(874)
  for (const [width, height] of [
    [874, 402],
    [320, 812],
    [402, 540],
  ]) {
    game.innerWidth = width
    game.innerHeight = game.visualViewport.height = elements.sky.clientHeight = height
    windowEvent('resize')
    checkHeight(height)
  }
})
test('opening the menu neither creates nor changes a campaign', () => {
  const { elements, action, store, game } = runGame()
  assert.match(elements.hud.innerHTML, /Main menu/)
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  assert(elements.hud.innerHTML.includes('class="gameVersion">v' + version + '<'))
  assert.doesNotMatch(elements.hud.innerHTML, /Continue|End turn/)
  game.gameCommand('end')
  assert.equal(store.save, undefined)
  action('help')
  assert.match(elements.modal.innerHTML, /warrior/)
  assert.match(elements.modal.innerHTML, /choose Capture/)
  assert.doesNotMatch(elements.modal.innerHTML, /marked [⁺+?]|join you immediately/)
  action('close')
  action('new')
  assert.match(elements.modal.innerHTML, /Choose a game mode/)
  action('mode:hearth')
  action('family:1')
  action('pick:14')
  action('picked')
  action('set:diameter:10')
  action('set:difficulty:0')
  action('start')
  const first = JSON.parse(store.save).state
  assert.equal(first.size, 'hearth')
  assert.equal(first.players[0].tribe, 14)
  assert.equal(first.diameter, 10)
  assert.equal(first.difficulty, 0)
  assert.equal(first.turn, 1)
  assert.match(elements.hud.innerHTML, /age<\/span><span class="turnCount">Turn 1</)
  assert.match(elements.hud.innerHTML, /data-a="end"/)
  action('next')
  assert.match(elements.hud.innerHTML, /Warrior/)
  action('end')
  const copy = runGame(store.save, 393, 778)
  assert.match(copy.elements.hud.innerHTML, /Continue/)
  assert.equal(copy.store.save, undefined)
  for (const key of ['new', 'mode:galaxy', 'picked', 'start']) copy.action(key)
  assert.match(copy.elements.modal.innerHTML, /Replace saved game/)
  assert.equal(copy.store.save, undefined)
  copy.action('close')
  copy.action('close')
  copy.action('continue')
  assert.equal(JSON.parse(store.save).state.turn, 2)
  assert.match(copy.elements.hud.innerHTML, /class="turnCount">Turn 2</)
  assert.match(copy.elements.hud.innerHTML, /data-a="end"/)
  copy.action('space')
  assert.doesNotMatch(copy.elements.hud.innerHTML, /Star chart|data-a="system"/)
  copy.action('surface')
  assert.match(copy.elements.hud.innerHTML, /Asterra/)
  copy.action('menu')
  copy.action('home')
  assert.match(copy.elements.hud.innerHTML, /Main menu/)
  for (const key of ['new', 'mode:galaxy', 'picked', 'set:systems:6', 'start', 'replace']) copy.action(key)
  assert.equal(JSON.parse(copy.store.save).state.size, 'galaxy')
  assert.equal(JSON.parse(copy.store.save).state.stars.length, 6)
})
test('a power can trigger a non-skippable reward, including across restarts', () => {
  const a = runGame()
  for (const key of ['new', 'mode:hearth', 'family:1', 'picked', 'start', 'next', 'ability', 'cast'])
    a.action(key)
  assert.match(a.elements.modal.innerHTML, /Choose one reward/)
  a.action('close')
  a.game.gameCommand('end')
  assert.match(a.elements.modal.innerHTML, /reward:workshop/)
  const copy = runGame(a.store.save)
  copy.action('continue')
  assert.match(copy.elements.modal.innerHTML, /reward:explorer/)
  copy.action('reward:workshop')
  assert.equal(JSON.parse(copy.store.save).state.rewards.length, 0)
  a.action('reward:explorer')
  a.action('undo')
  const s = JSON.parse(a.store.save).state
  assert.equal(s.rewards.length, 0)
  assert.equal(s.worlds[0].tiles.filter((t) => t.seen).length, 25)
  assert.equal(s.worlds[0].tiles.find((t) => t.city?.owner === 0).city.level, 1)
})
test('all research nodes can be inspected on the compact and wide maps', () => {
  for (const [width, height] of [
    [393, 778],
    [1280, 800],
  ]) {
    const a = runGame(undefined, width, height)
    for (const key of ['new', 'mode:galaxy', 'picked', 'start', 'tech']) a.action(key)
    const modal = a.elements.modal,
      ids = new Set()
    {
      assert.equal([...modal.innerHTML.matchAll(/data-a="node:/g)].length, 80)
      assert.match(modal.innerHTML, /data-edge="press-steam"/)
      assert.match(modal.innerHTML, /data-edge="plasma-ascend"/)
      assert.match(modal.innerHTML, /class="paths"/)
      assert.doesNotMatch(modal.innerHTML, /NaN|undefined/)
      for (const [, id] of modal.innerHTML.matchAll(/data-a="node:(\w+)"/g)) {
        ids.add(id)
        a.action('node:' + id)
        assert(modal.innerHTML.includes('data-a="learn:' + id + '"'))
      }
    }
    assert.equal(ids.size, 80)
    a.action('node:steam')
    assert.match(modal.innerHTML, /goto:press/)
    a.action('goto:press')
    assert.match(modal.innerHTML, /learn:press/)
    a.action('node:writing')
    a.action('learn:writing')
    assert(JSON.parse(a.store.save).state.players[0].tech.includes('writing'))
    assert.match(modal.innerHTML, /Writing, Learned/)
  }
})

test('a fresh raft can research Seamanship, refit, undo and refit again on a phone', () => {
  const state = E.newGame({ size: 'hearth', tribe: 50 })
  const w = state.worlds[0],
    p = state.players[0],
    seat = E.cities(w, 0)[0],
    warrior = E.unitAt(w, seat)
  const tile = E.around(w, seat).find((t) => !t.site && !t.city)
  Object.assign(tile, { type: 'water', work: 'port', parent: seat.i, res: null })
  assert(E.move(state, w, p, warrior, tile))
  const a = runGame(E.serialize({ state, worldId: 0 }), 393, 778)
  const savedUnit = () => JSON.parse(a.store.save).state.worlds[0].units.find((u) => !u.owner)
  for (const key of ['continue', 'next', 'refit']) a.action(key)
  assert.match(a.elements.modal.innerHTML, /tech:boatcraft/)
  for (const k of ['tech:boatcraft', 'learn:boatcraft']) a.action(k)
  assert.match(a.elements.modal.innerHTML, /Seamanship, Learned/)
  for (const k of ['close', 'refit', 'upgrade:skiff']) a.action(k)
  assert.equal(savedUnit().boat, 'skiff')
  assert.match(a.elements.hud.innerHTML, /Scout ship/)
  a.action('undo')
  assert.equal(savedUnit().boat, 'raft')
  assert(!savedUnit().acted)
  a.action('refit')
  assert.match(a.elements.modal.innerHTML, /upgrade:skiff/)
  a.action('upgrade:skiff')
  assert.equal(savedUnit().boat, 'skiff')
})
test('the five unique paths expose all eight discoveries and a starting action on the map', () => {
  for (const tribe of [10, 30, 50, 60, 80]) {
    const state = E.newGame({ size: 'hearth', tribe, seed: 4567 })
    const w = state.worlds[0],
      p = state.players[0]
    const a = runGame(E.serialize({ state, worldId: 0 }))
    a.action('continue')
    a.action('tech')
    a.action('chapter:11')
    const nodes = [...a.elements.modal.innerHTML.matchAll(/data-a="node:(\w+)"/g)]
    assert.equal(nodes.length, 72)
    assert.doesNotMatch(a.elements.modal.innerHTML, /Quantum|node:orbit/)
    a.action('close')
    const tile = w.tiles.find((t) => t.seen && E.nativeOptions(state, w, p, t).some((o) => !o.blocked))
    const order = E.nativeOptions(state, w, p, tile).find((o) => !o.blocked)
    a.action('tile:' + tile.i)
    assert(a.elements.hud.innerHTML.includes('data-a="native:' + order.key + '"'))
    a.action('native:' + order.key)
    assert.equal(JSON.parse(a.store.save).state.players[0].gold, p.gold - order.cost)
  }
})
test('the Wildlife card offers paid choices only inside Sylvan territory', () => {
  const state = E.newGame({ size: 'hearth', tribe: 30, seed: 342, locals: 2, diameter: 16 })
  const w = state.worlds[0],
    home = E.cities(w, 0)[0],
    inside = E.at(w, home.q, home.r - 1),
    outside = E.at(w, home.q, home.r - 2)
  Object.assign(outside, { seen: true, type: 'forest', res: 'game' })
  state.players[0].tech.push('sympathy')
  const a = runGame(E.serialize({ state }), 390, 844)
  a.action('continue')
  a.action('tile:' + outside.i)
  assert.doesNotMatch(a.elements.hud.innerHTML, /native:charm|work:gather/)
  a.action('tile:' + inside.i)
  assert.match(a.elements.hud.innerHTML, /native:charm/)
  assert.match(a.elements.hud.innerHTML, /work:gather/)
  assert.match(a.elements.hud.innerHTML, /Harvest for \+1 population or enchant for a stag/)
})

test('first contact names each new tribe and its reward once, including with reduced motion', () => {
  for (const locals of [2, 4]) {
    const state = E.newGame({ size: 'hearth', tribe: 40, seed: 342, locals, diameter: 16 })
    const w = state.worlds[0]
    E.cities(w, 1)[0].city.level = 4
    const a = runGame(E.serialize({ state, prefs: { reduced: locals === 4 } }), 390, 844)
    const panel = a.elements.introductions
    const timers = []
    a.game.setTimeout = (fn, ms) => (ms > 4000 ? timers.push(fn) : fn())
    a.action('continue')
    assert.equal(panel.innerHTML, '')
    a.action('tile:' + E.cities(w, 0)[0].i)
    a.action('ability')
    a.action('cast')
    const rivals = state.players.slice(1)
    assert.equal(panel.innerHTML.match(/class="line encounter"/g).length, rivals.length)
    for (const rival of rivals) {
      assert(panel.innerHTML.includes(E.faction(rival).name))
      assert(panel.innerHTML.includes('data-owner="' + rival.id + '"'))
      assert(panel.innerHTML.includes('+' + E.contactReward(state, state.players[0], rival) + '</span>'))
    }
    if (locals === 2) timers.pop()()
    else a.action('dismissContacts')
    assert.equal(panel.innerHTML, '')
    a.action('fit')
    assert.equal(panel.innerHTML, '')
    const resumed = runGame(a.store.save)
    resumed.game.setTimeout = noop
    resumed.action('continue')
    assert.equal(resumed.elements.introductions.innerHTML, '')
    a.action('undo')
    assert.equal(panel.innerHTML, '')
    a.action('cast')
    assert(panel.innerHTML.includes(E.faction(rivals[0]).name))
  }
})

test('discoveries during Research wait for the map and keep the original award', () => {
  const state = E.newGame({ size: 'galaxy', era: 'orbit', seed: 93, systems: 4, locals: 2 })
  const a = runGame(E.serialize({ state, prefs: { reduced: true } }))
  a.game.setTimeout = noop
  a.action('continue')
  a.action('tech')
  a.action('learn:beacon')
  assert.equal(a.elements.introductions.innerHTML, '')
  a.action('close')
  const met = JSON.parse(a.store.save).state.players.filter((p) => p.contactBonus && !state.players[p.id].met)
  assert(met.length > 0)
  for (const p of met) assert(a.elements.introductions.innerHTML.includes(E.faction(p).name))
})

test('a new contact on a rival turn appears after the replay', () => {
  const state = E.newGame({ size: 'hearth', tribe: 0, seed: 342, locals: 2 })
  const w = state.worlds[0],
    rival = state.players[1]
  E.cities(w, 1)[0].seen = true
  assert(!rival.met)
  const a = runGame(E.serialize({ state }))
  a.game.setTimeout = (fn, ms) => (ms ? undefined : fn())
  a.action('continue')
  a.action('end')
  if (a.elements.hud.innerHTML.includes('data-a="skip"')) {
    assert.equal(a.elements.introductions.innerHTML, '')
    a.action('skip')
  }
  assert(a.elements.introductions.innerHTML.includes('You met ' + E.faction(rival).name))
})
test('a lineage guardian reward and its picture survive opening the saved selection', () => {
  const state = E.newGame({ size: 'hearth', tribe: 30 })
  const w = state.worlds[0],
    home = E.cities(w, 0)[0]
  E.grow(state, w, home, 14)
  for (const k of ['workshop', 'resources', 'population']) assert(E.claimReward(state, k))
  const a = runGame(E.serialize({ state, worldId: 0 }))
  a.action('continue')
  assert.match(a.elements.modal.innerHTML, /Garden/)
  assert.match(a.elements.modal.innerHTML, /Grove Ancient/)
  assert.match(a.elements.modal.innerHTML, /data-unit="ancient"/)
  a.action('reward:colossus')
  assert(JSON.parse(a.store.save).state.worlds[0].units.some((u) => u.type === 'ancient'))
})
test('reduced motion keeps the surface still and map tools live in the campaign menu', () => {
  const a = runGame()
  a.action('toggle:reduced')
  a.action('close')
  let frames = 0
  a.game.requestAnimationFrame = () => {
    frames++
  }
  for (const k of ['new', 'mode:hearth', 'family:5', 'picked', 'start', 'next']) a.action(k)
  assert.equal(frames, 0)
  assert.doesNotMatch(a.elements.hud.innerHTML, /data-a="(plus|minus|fit|undo|plan|help)"/)
  a.action('menu')
  for (const k of ['fit', 'undo', 'plan', 'help'])
    assert.ok(a.elements.modal.innerHTML.includes('data-a="' + k + '"'))
  a.action('plan')
  assert.equal(a.elements.modal.innerHTML, '')
  assert.equal(frames, 0)
})
test('research can be purchased twice in a row without dismissing the panel or losing scroll', () => {
  const a = runGame(undefined, 320, 520)
  for (const k of ['new', 'mode:hearth', 'picked', 'start']) a.action(k)
  const save = JSON.parse(a.store.save)
  save.state.players[0].gold = 30
  const b = runGame(JSON.stringify(save), 320, 520),
    modal = b.elements.modal
  b.action('continue')
  b.action('tech')
  let closed = 0
  const scroll = { scrollTop: 48, scrollLeft: 13 }
  modal.querySelector = () => scroll
  modal.replaceChildren = () => {
    closed++
  }
  for (const id of ['writing', 'math']) {
    b.action('node:' + id)
    b.action('learn:' + id)
    assert.equal(closed, 0)
    assert.equal(b.elements.hud.inert, true)
    assert.ok(modal.innerHTML.includes('data-a="learn:' + id + '"'))
    assert.ok(JSON.parse(b.store.save).state.players[0].tech.includes(id))
    assert.equal(scroll.scrollTop, 48)
    assert.equal(scroll.scrollLeft, 13)
  }
  b.action('close')
  assert.equal(closed, 1)
})

test('the capture command appears next turn, spends the action and can be undone', () => {
  const state = E.newGame({ tribe: 1, locals: 2, size: 'hearth', seed: 342 })
  const w = state.worlds[0],
    u = w.units[0],
    c = E.cities(w, 0)[0]
  const v = E.around(w, c).find((t) => !t.city && !E.unitAt(w, t))
  Object.assign(v, { type: 'plain', site: 'village', res: null, work: null })
  u.tile = v.i
  u.moved = true
  state.players[1].power = 3
  const a = runGame(E.serialize({ state, worldId: 0 }))
  a.action('continue')
  a.action('tile:' + v.i)
  const hud = () => a.elements.hud.innerHTML
  assert.match(hud(), /Capture next turn/)
  a.action('end')
  assert.match(hud(), /data-a="capture"/)
  assert.match(hud(), /Capture village/)
  a.action('capture')
  assert.match(hud(), /Orders complete/)
  const read = () => E.restore(JSON.parse(a.store.save).state).worlds[0]
  assert.equal(read().tiles[v.i].city.owner, 0)
  a.action('undo')
  assert.equal(read().tiles[v.i].site, 'village')
  assert.match(hud(), /Capture village/)
})
test('horsemen display their base armor and city training omits land scouts', () => {
  const state = E.newGame({ tribe: 1, locals: 2, size: 'hearth', seed: 342 })
  const w = state.worlds[0],
    u = w.units[0],
    c = E.cities(w, 0)[0]
  const t = E.around(w, c).find((t) => !t.city)
  t.type = 'plain'
  u.tile = t.i
  u.type = 'rider'
  const a = runGame(E.serialize({ state, worldId: 0 }))
  a.action('continue')
  a.action('tile:' + t.i)
  assert.match(a.elements.hud.innerHTML, /aria-label="Attack 6".*aria-label="Defense 1"/s)
  a.action('tile:' + c.i)
  a.action('town')
  a.action('train')
  assert.match(a.elements.modal.innerHTML, /hire:guard/)
  assert.doesNotMatch(a.elements.modal.innerHTML, /hire:scout|>Scout</)
})

function playBoard(enemy = false, orbital = false) {
  const state = E.newGame({
    size: orbital ? 'cluster' : 'hearth',
    era: orbital ? 'orbit' : 'dawn',
    tribe: 0,
    locals: 2,
    diameter: 16,
    seed: 342,
  })
  const w = state.worlds[0],
    c = E.cities(w, 0)[0],
    t = E.at(w, c.q - 1, c.r + 1)
  if (orbital) for (const a of state.stars) E.seeStar(state, a.id)
  else state.players[0].tech = []
  Object.assign(t, { type: 'plain', work: null, site: null, res: null })
  if (enemy) E.recruit(state, w, state.players[1], t, 'guard', true).hp = 2
  const a = runGame(
    E.serialize({ state, worldId: 0, prefs: { effects: false, music: false, reduced: true, hints: false } }),
  )
  a.action('continue')
  const tap = (x, y) => {
    a.pointer('down', x, y)
    a.pointer('up', x, y)
  }
  return { ...a, tap, state, c, t, hud: () => a.elements.hud.innerHTML }
}

test('tap switches unit to city, inert ground clears it, movement lights the turn arrow', () => {
  const { tap, hud, c, t, store } = playBoard()
  const idle = () => assert(hud().includes('data-a="end"') && !hud().includes('data-a="next"'))
  idle()
  assert(!hud().includes('round finish yellow'))
  tap(640, 418)
  assert(hud().includes('unitCard') && !hud().includes('tileCard'))
  assert.match(hud(), /aria-label="Movement 1\/1"/)
  assert(!/data-a="end"|class="dock"/.test(hud()))
  tap(640, 418)
  assert(!hud().includes('unitCard') && hud().includes('tileCard') && hud().includes(c.city.name))
  assert(!/data-a="end"|class="dock"/.test(hud()))
  tap(475, 418)
  idle()
  tap(640, 418)
  tap(640, 418)
  tap(640, 100)
  idle()
  tap(640, 418)
  tap(475, 418)
  assert.match(hud(), /aria-label="Movement 0\/1"/)
  const w = JSON.parse(store.save).state.worlds[0]
  assert(w.units.some((u) => u.owner === 0 && u.tile === t.i && u.moved))
  tap(640, 100)
  idle()
  assert(hud().includes('round finish yellow'))
})
test('holding an enemy forecasts both losses and a skull without issuing a strike', () => {
  const { game, elements, tap, pointer, store, hud, t } = playBoard(true)
  tap(640, 418)
  assert(hud().includes('unitCard'))
  const before = store.save,
    prior = game.setTimeout
  let hold
  game.setTimeout = (fn) => {
    hold = fn
    return 123
  }
  game.clearTimeout = () => {
    hold = null
  }
  pointer('down', 475, 418)
  assert.equal(typeof hold, 'function')
  hold()
  const result = elements.forecast.innerHTML
  assert.equal(result.match(/class="loss"/g).length, 2)
  assert(result.includes('defeated') && result.includes('−2'))
  pointer('up', 475, 418)
  assert.equal(elements.forecast.innerHTML, '')
  assert.equal(store.save, before)
  tap(475, 418)
  game.setTimeout = prior
  const occupants = JSON.parse(store.save).state.worlds[0].units.filter((u) => u.tile === t.i)
  assert.equal(occupants.length, 1)
  assert.equal(occupants[0].owner, 0)
  assert(hud().includes('Warrior'))
})
test('the system interface can build a Dyson sphere, undo and visit a planetless black hole', () => {
  const { hud, state, action, store } = playBoard(false, true)
  action('system')
  action('site:0')
  assert(hud().includes('data-a="station:0"'))
  action('station:0')
  const saved = JSON.parse(store.save).state
  assert.equal(saved.stars[0].stations.solar, 0)
  assert.equal(saved.players[0].gold, state.players[0].gold - 14)
  action('undo')
  assert.equal(JSON.parse(store.save).state.stars[0].stations?.solar, undefined)
  action('space')
  action('system:' + state.stars.find((a) => a.kind === 'blackhole').id)
  assert(hud().includes('Black hole') && !hud().includes('data-a="site:'))
  action('surface')
  assert(hud().includes('data-a="system"'))
})
test('wide zoom ranges and continuous wheel inertia keep each layer stable until the next gesture', () => {
  const { hud, game, wheel } = playBoard(false, true)
  let now = 1000
  game.performance.now = () => now
  const scroll = (ticks, delta = 200) => {
    for (let i = 0; i < ticks; i++) {
      now += 50
      wheel(delta)
    }
  }
  const system = () => hud().includes('aria-label="Star system"')
  const galaxy = () => hud().includes('class="side col"')
  scroll(2)
  assert(!system() && !galaxy())
  scroll(35)
  assert(system())
  now += 800
  scroll(2)
  assert(system())
  scroll(30)
  assert(galaxy())
  now += 800
  scroll(4, -200)
  assert(galaxy())
  scroll(30, -200)
  assert(system())
  now += 800
  scroll(4, -200)
  assert(system())
  scroll(20, -200)
  assert(!system() && !galaxy())
})

test('a continuous pinch cannot skip the system even over several seconds', () => {
  const { pointer, game, hud } = playBoard(false, true)
  let now = 1000
  game.performance.now = () => now
  pointer('down', 105, 400, 1)
  pointer('down', 1175, 400, 2)
  for (let r = 510; r > 5; r *= 0.8) {
    now += 185
    pointer('move', 640 - r, 400, 1)
    pointer('move', 640 + r, 400, 2)
  }
  pointer('up', 635, 400, 1)
  pointer('up', 645, 400, 2)
  assert(hud().includes('aria-label="Star system"'))
})

test('the UI offers Explore only after the arrival turn and the order can be undone', () => {
  const state = E.newGame({ size: 'hearth', tribe: 0, locals: 2, seed: 342 })
  const w = state.worlds[0],
    c = E.cities(w, 0)[0],
    t = E.at(w, c.q - 1, c.r + 1)
  Object.assign(t, { type: 'plain', work: null, site: 'ruin', res: null })
  state.players[1].power = 3
  const a = runGame(
    E.serialize({ state, worldId: 0, prefs: { effects: false, music: false, reduced: true, hints: false } }),
  )
  a.action('continue')
  const tap = (x, y) => {
    a.pointer('down', x, y)
    a.pointer('up', x, y)
  }
  tap(640, 418)
  tap(475, 418)
  const read = () => JSON.parse(a.store.save).state
  assert(a.elements.hud.innerHTML.includes('Explore next turn'))
  a.action('explore')
  assert.equal(read().worlds[0].tiles[t.i].site, 'ruin')
  a.action('end')
  assert(a.elements.hud.innerHTML.includes('data-a="explore"'))
  assert.doesNotMatch(a.elements.hud.innerHTML, /\+10|10 crowns|Swordsman/)
  const before = read().players[0].gold
  a.action('explore')
  assert.equal(read().players[0].gold, before + 10)
  assert.equal(read().worlds[0].tiles[t.i].site, null)
  a.action('undo')
  assert.equal(read().worlds[0].tiles[t.i].site, 'ruin')
  assert.equal(read().players[0].gold, before)
})

test('idle animation leaves the board intact and vault rewards survive skip, reload and undo', () => {
  const state = E.newGame({ size: 'hearth', tribe: 0, locals: 2, seed: 342 })
  const w = state.worlds[0], p = state.players[0], c = E.cities(w, 0)[0]
  const t = E.at(w, c.q - 1, c.r + 1)
  Object.assign(t, { type: 'plain', site: 'ruin', res: null })
  Object.assign(E.at(w, c.q, c.r - 1), { type: 'water', work: 'port', parent: c.i })
  E.recruit(state, w, p, t, 'guard', true).captureTile = t.i
  const a = runGame(E.serialize({ state, prefs: { reduced: false, effects: false, hints: false } }))
  const queue = []
  a.game.requestAnimationFrame = (fn) => queue.push(fn)
  a.action('continue')
  const start = a.elements.map.clears
  const tick = (time) => queue.splice(0).forEach((fn) => fn(time))
  tick(350)
  const effects = a.elements.fx.clears
  tick(450)
  assert(a.elements.fx.clears > effects)
  assert.equal(a.elements.map.clears, start)
  a.action('tile:' + t.i)
  a.action('explore')
  assert.match(a.elements.hud.innerHTML, /Opening vault/)
  const snapshot = a.store.save
  const saved = E.restore(JSON.parse(snapshot).state)
  assert.equal(saved.worlds[w.id].tiles[t.i].site, null)
  assert.equal(saved.players[0].gold, p.gold + 10)
  tick(700)
  a.action('skip')
  assert.equal(a.store.save, snapshot)
  assert.doesNotMatch(a.elements.hud.innerHTML, /Opening vault/)
  a.action('undo')
  assert.equal(JSON.parse(a.store.save).state.worlds[w.id].tiles[t.i].site, 'ruin')
  a.action('explore')
  tick(1140)
  assert.doesNotMatch(a.elements.hud.innerHTML, /Opening vault/)
  assert.equal(a.store.save, snapshot)
})

test('a mill grows before its city reward opens, with immediate saves and reduced motion', () => {
  const state = E.newGame({ size: 'hearth', locals: 2, diameter: 16, seed: 342, tribe: 0 })
  const w = state.worlds[0], home = E.cities(w, 0)[0]
  const [camp, mill, newCamp] = [-1, 0, 1].map((x) => E.at(w, home.q + x, home.r + 1))
  Object.assign(camp, { type: 'forest', work: 'camp', grant: 1, parent: home.i, res: null })
  Object.assign(mill, { type: 'plain', work: 'sawmill', grant: 1, parent: home.i, res: null })
  Object.assign(newCamp, { type: 'forest', res: null, site: null })
  home.city.level = 2
  home.city.pop = 1
  state.players[0].tech.push('forestry')
  state.players[0].gold = 20
  for (const reduced of [false, true]) {
    const ui = runGame(E.serialize({ state, prefs: { reduced } }))
    ui.action('continue')
    ui.action('tile:' + newCamp.i)
    let reward
    ui.game.setTimeout = (fn) => { reward = fn }
    ui.action('work:camp')
    const saved = JSON.parse(ui.store.save).state
    assert.equal(saved.worlds[0].tiles[mill.i].grant, 2)
    assert.equal(saved.rewards.length, 1)
    if (!reduced) {
      assert(!ui.elements.modal.innerHTML)
      ui.action('end')
      assert.equal(JSON.parse(ui.store.save).state.turn, 1)
      reward()
    }
    assert.match(ui.elements.modal.innerHTML, /reward:resources/)
    ui.action('reward:resources')
    ui.action('undo')
    assert.equal(JSON.parse(ui.store.save).state.worlds[0].tiles[mill.i].grant, 1)
  }
})

function animatedBoard(reduced = false) {
  const state = E.newGame({ size: 'hearth', era: 'orbit', diameter: 20, locals: 7, seed: 342, tribe: 90 })
  E.seeStar(state, 0)
  const a = runGame(E.serialize({ state, worldId: 0, prefs: { reduced, effects: false, hints: false } }))
  const queue = []
  let now = 300
  a.game.performance.now = () => now
  a.game.requestAnimationFrame = (fn) => queue.push(fn)
  a.action('continue')
  function tick(ms) {
    now += ms
    for (const fn of queue.splice(0)) fn(now)
  }
  return { ...a, tick, queue, world: state.worlds[0], hud: () => a.elements.hud.innerHTML }
}

test('skipping and watching a rival sequence produce the same saved turn and lock out extra orders', () => {
  const a = animatedBoard()
  a.action('end')
  assert.match(a.hud(), /data-a="skip"/)
  const resolved = a.store.save
  assert.equal(JSON.parse(resolved).state.turn, 2)
  a.action('end')
  a.action('skip')
  a.tick(200)
  assert.equal(a.store.save, resolved)
  assert.match(a.hud(), /data-a="end"/)
  const b = animatedBoard()
  b.action('end')
  b.tick(100)
  assert.match(b.hud(), /data-a="skip"/)
  for (let i = 0; i < 120 && b.queue.length; i++) b.tick(100)
  assert.match(b.hud(), /data-a="end"/)
  assert.equal(b.store.save, resolved)
  const c = animatedBoard(true)
  c.action('end')
  assert.match(c.hud(), /data-a="end"/)
  assert.deepEqual(JSON.parse(c.store.save).state, JSON.parse(resolved).state)
})

test('own tile selection pulses its city once and rival cities keep their growth private', () => {
  const a = animatedBoard()
  const own = E.cities(a.world, 0)[0],
    rival = E.cities(a.world, 1)[0]
  const select = (t) => a.action('tile:' + t.i + ':ground')
  select(own)
  assert.match(a.hud(), /cityMeter/)
  assert.equal(a.queue.length, 1)
  a.tick(110)
  assert.equal(a.queue.length, 1)
  a.tick(215)
  const painted = a.elements.map.clears
  a.tick(90)
  assert.equal(a.elements.map.clears, painted)
  select(rival)
  assert(a.hud().includes(rival.city.name))
  assert.doesNotMatch(a.hud(), /cityMeter|data-a="town"/)
  const rivalPainted = a.elements.map.clears
  a.tick(90)
  assert.equal(a.elements.map.clears, rivalPainted)
  const quiet = animatedBoard(true)
  quiet.action('tile:' + own.i + ':ground')
  assert.equal(quiet.queue.length, 0)
})

test('a fleet with movement keeps the arrow neutral even if the whole army has waited', () => {
  const state = E.newGame({ size: 'cluster', era: 'orbit', seed: 95 })
  const p = state.players[0]
  for (const u of state.worlds[0].units) if (!u.owner) u.moved = u.acted = true
  assert(E.launch(state, p, 0, true))
  const a = runGame(E.serialize({ state, worldId: 0 }))
  a.action('continue')
  a.action('system')
  const hud = () => a.elements.hud.innerHTML
  const f = state.fleets[0]
  assert(hud().includes('Fleet ' + f.id))
  assert.doesNotMatch(hud(), /data-a="fleetNext"|round finish|data-a="planet:/)
  a.action('deselect')
  assert.match(hud(), /round finish(?! yellow)/)
  a.action('fleet:' + f.id)
  a.action('fly:' + E.orbitMoves(state, p, f)[0].id)
  a.action('deselect')
  assert(hud().includes('round finish yellow'))
})

test('each system object is its own selector and only the active card replaces the dock', () => {
  const { hud, state, tap, action } = playBoard(false, true)
  action('system')
  const view = systemView(1280, 800)
  const planet = E.orbitalMap(state, 0).planets[0]
  const site = E.orbitSites(state, 0).find((q) => q.kind === 'mine')
  assert.match(hud(), /class="dock"/)
  assert.doesNotMatch(hud(), /orbitOrders|data-a="(site|planet|fleet):|<aside/)
  tap(...systemPoint(view, planet))
  assert.match(hud(), /orbitOrders/)
  assert.match(hud(), /data-a="launch:0:0"/)
  assert.doesNotMatch(hud(), /class="dock"|data-a="(site|planet|fleet):|<aside/)
  tap(...systemPoint(view, site))
  assert(hud().includes(site.name))
  assert.doesNotMatch(hud(), /data-a="(launch|site|visit|planet|fleet):|<aside/)
  tap(60, 290)
  assert.match(hud(), /class="dock"/)
  assert.doesNotMatch(hud(), /orbitOrders/)
})

test('star, planet and site centers stay apart and remain tappable in portrait and landscape', () => {
  const s = E.newGame({ size: 'galaxy', era: 'orbit', seed: 9347 })
  for (const star of s.stars) {
    E.seeStar(s, star.id)
    const points = [
      ...E.orbitalMap(s, star.id).planets.map((t) => [t, 'planet:' + t.id + ':map']),
      ...E.orbitSites(s, star.id).map((t) => [t, 'site:' + t.id]),
    ]
    for (const [width, height] of [
      [1280, 720],
      [735, 610],
      [360, 700],
      [568, 320],
    ]) {
      const v = systemView(width, height)
      for (const [t, order] of points) {
        const [x, y] = systemPoint(v, t)
        assert.equal(pickSystem(s, v, star.id, null, x, y), order)
        assert(x > 15 && x < width - 15 && y > 60 && y < height - 80)
        for (const [other] of points)
          if (other !== t) {
            const [xx, yy] = systemPoint(v, other)
            assert(Math.hypot(x - xx, y - yy) > Math.max(12, 48 * v.k))
          }
      }
    }
  }
})

test('a fleet can fly by tapping open space, then select a relic without a duplicate selector', () => {
  const state = E.newGame({ size: 'cluster', era: 'orbit', seed: 9347 })
  const p = state.players[0]
  assert(E.launch(state, p, 0, true))
  const ship = state.fleets[0]
  const site = E.orbitSites(state, 0).find((q) => q.kind === 'relic')
  const v = systemView(1280, 800)
  const map = E.orbitalMap(state, 0)
  ship.node = map.nodes[site.node].links.find((i) => !map.nodes[i].solid)
  const { action, pointer, store, elements } = runGame(E.serialize({ state, worldId: 0 }))
  action('continue')
  action('system')
  function tap(body) {
    const [x, y] = systemPoint(v, body)
    pointer('down', x, y)
    pointer('up', x, y)
  }
  const hud = () => elements.hud.innerHTML
  assert.match(hud(), /Fleet [0-9]+/)
  tap(map.nodes[site.node])
  assert.equal(JSON.parse(store.save).state.fleets[0].node, site.node)
  tap(site)
  assert.match(hud(), /Axiom Gate/)
  assert.doesNotMatch(hud(), /Fleet [0-9]+|data-a="(planet|fleet|site):/)
  tap(map.nodes[site.node])
  assert.match(hud(), /Fleet [0-9]+/)
  assert.doesNotMatch(hud(), /Axiom Gate/)
})

test('setup updates the rival strip and total in place when changing homeworld size', () => {
  const { action, elements, store } = runGame(undefined, 320, 480)
  for (const op of ['new', 'mode:hearth', 'picked']) action(op)
  const modal = elements.modal
  const strip = { querySelector: () => null, querySelectorAll: () => [] }
  const summary = {}
  modal.querySelectorAll = (key) => (key === '[data-choice="locals"]' ? [strip] : [])
  modal.querySelector = (key) => (key === '[data-summary="locals"]' ? summary : {})
  action('set:diameter:40')
  action('set:locals:16')
  for (const [size, max, selected] of [
    [32, 15, 15],
    [24, 10, 10],
    [20, 7, 7],
    [16, 4, 4],
    [10, 1, 1],
    [40, 15, 1],
  ]) {
    action('set:diameter:' + size)
    assert.equal((strip.innerHTML.match(/data-a="set:locals:/g) || []).length, max)
    assert(strip.innerHTML.includes('set:locals:' + (selected + 1) + '" aria-pressed="true"'))
    assert.equal(summary.textContent, max + ' max · ' + (selected + 1) + ' tribes total')
  }
  action('set:diameter:10')
  action('start')
  const s = JSON.parse(store.save).state
  assert.equal(s.locals, 2)
  assert.equal(s.players.length, 2)
})
test('world setup carries size, geography and valid local counts into both modes', () => {
  for (const [mode, diameter, rivals, total, systems] of [
    ['hearth', 16, 4, 5],
    ['galaxy', 32, 15, 24, 6],
    ['galaxy', 40, 13, 100, 32],
    ['galaxy', 10, 1, 100, 32],
  ]) {
    const { action, elements, store } = runGame(undefined, 320, 480)
    for (const op of ['new', 'mode:' + mode, 'picked']) action(op)
    const markup = elements.modal.innerHTML
    assert.match(markup, /worldSetup/)
    assert.equal((markup.match(/data-choice=/g) || []).length, systems ? 6 : 5)
    if (systems) {
      assert.equal((markup.match(/set:systems:/g) || []).length, 32)
      action('set:systems:' + systems)
    }
    assert.deepEqual(
      [...markup.matchAll(/data-a="set:locals:(\d+)"[^>]*>(\d+)</g)].map((m) => [Number(m[1]), Number(m[2])]),
      Array.from({ length: 4 }, (_, i) => [i + 2, i + 1]),
    )
    assert.deepEqual(
      [...markup.matchAll(/data-a="set:diameter:(\d+)"[^>]*>([^<]+)</g)].map((m) => [Number(m[1]), m[2]]),
      [
        [10, 'Tiny'],
        [16, 'Small'],
        [20, 'Medium'],
        [24, 'Large'],
        [32, 'XLarge'],
        [40, 'Massive'],
      ],
    )
    for (const op of ['set:diameter:' + diameter, 'set:locals:' + (rivals + 1), 'set:land:atoll', 'start'])
      action(op)
    const s = JSON.parse(store.save).state
    assert.equal(s.worlds[0].diameter, diameter)
    assert.equal(s.worlds[0].form, 'atoll')
    assert.equal(s.worlds[0].units.length, rivals + 1)
    assert.equal(s.players.length, total)
  }
})

test('phone orders use the actual research price, reveal bridge controls and honor treaties', () => {
  const state = E.newGame({ size: 'hearth', tribe: 0, locals: 2, seed: 342 })
  const w = state.worlds[0],
    p = state.players[0],
    home = E.cities(w, 0)[0]
  p.tech.push('masonry', 'diplomacy', 'riding')
  p.gold = 100
  state.players[1].met = true
  const x = home.q,
    y = home.r,
    t = E.at(w, x + 1, y),
    field = E.at(w, x, y + 1)
  Object.assign(E.at(w, x + 2, y), { type: 'plain', seen: true })
  Object.assign(t, { type: 'water', site: null, res: null })
  Object.assign(field, { type: 'plain', site: null, res: 'wheat' })
  E.capital(
    w,
    p,
    w.tiles.find((v) => !v.city && E.distance(home, v) > 3),
    'New city',
  )
  const a = runGame(E.serialize({ state, worldId: 0 }), 393, 852)
  const order = (k) => a.action(k)
  const read = () => JSON.parse(a.store.save).state
  order('continue')
  order('tile:' + t.i)
  assert.match(a.elements.hud.innerHTML, /data-a="bridge"/)
  order('bridge')
  assert(read().worlds[0].tiles[t.i].bridge)
  order('deselect')
  order('tech')
  assert.match(a.elements.modal.innerHTML, /Writing, Available, 7 crowns/)
  order('learn:writing')
  assert.equal(read().players[0].gold, 88)
  order('close')
  order('empire:rivals')
  assert.match(a.elements.modal.innerHTML, /diplomat:1:peace/)
  order('diplomat:1:peace')
  assert.match(a.elements.modal.innerHTML, /Break peace/)
  order('diplomat:1:embassy')
  assert.equal(read().players[0].gold, 80)
  assert.deepEqual(read().players[1].peace, [0])
  order('close')
  order('tile:' + field.i)
  assert.match(a.elements.hud.innerHTML, /work:farm/)
  order('work:farm')
  order('reward:workshop')
  assert.equal(read().worlds[0].tiles[field.i].work, 'farm')
})

function jumpCampaign(distance = 2, fuel = 12) {
  const s = E.newGame({ size: 'galaxy', systems: 2, era: 'orbit', seed: 93, locals: 2 })
  const [p] = s.players
  p.fuel = fuel
  Object.assign(s.stars[0], { x: 0, y: 0 })
  Object.assign(s.stars[1], { x: distance, y: 0 })
  for (const kind of ['cruiser', 'cruiser', 'lander', 'cruiser', 'lander'])
    assert(E.launch(s, p, 0, true, 0, kind))
  s.fleets[3].moved = true
  s.fleets[4].spent = true
  assert(E.launch(s, s.players[1], 0, true))
  const ui = runGame(E.serialize({ state: s }))
  ui.action('continue')
  const tap = (x, y) => {
    ui.pointer('down', x, y)
    ui.pointer('up', x, y)
  }
  return { ...ui, tap, s, hud: () => ui.elements.hud.innerHTML, read: () => JSON.parse(ui.store.save) }
}

test('a crowded orbit opens at true sector positions without an accidental flight', () => {
  const width = 390,
    height = 844
  const s = E.newGame({ size: 'galaxy', era: 'orbit', systems: 12, locals: 2, seed: 93 })
  const p = s.players[0]
  p.gold = 350
  for (let i = 0; i < 6; i++) assert(E.launch(s, p, 0, true, 0, i % 2 ? 'lander' : 'cruiser'))
  const v = systemView(width, height),
    map = E.orbitalMap(s, 0)
  const first = s.fleets[0]
  const [x, y] = systemPoint(v, map.nodes[first.node])
  paintSystem(fakePaint({}), s, v, 0, first.id, null, null)
  assert.equal(v.groups.length, 1)
  const [g] = v.groups
  assert.equal(g.members.length, 6)
  assert.equal(pickSystem(s, v, 0, first.id, g.cx, g.cy), 'planet:0:map')
  assert.equal(pickSystem(s, v, 0, first.id, x, y - 7), 'formation:' + first.id)
  const ui = runGame(E.serialize({ state: s, worldId: 0 }), width, height)
  ui.action('continue')
  ui.action('system')
  const tap = (u, w) => {
    ui.pointer('down', u, w)
    ui.pointer('up', u, w)
  }
  tap(g.x, g.y)
  const close = systemView(width, height)
  focusFormation(close, g.center)
  const points = s.fleets.map((f) => systemPoint(close, map.nodes[f.node]))
  for (const [i, [u, w]] of points.entries()) {
    for (const [a, b] of points.slice(i + 1)) assert(Math.hypot(a - u, b - w) >= 44)
    tap(u, w)
    assert(ui.elements.hud.innerHTML.includes('Fleet ' + s.fleets[i].id))
  }
  ui.action('focusFleet')
  tap(x, y - 7)
  assert.equal(ui.store.save, undefined)
  tap(...points[0])
  const target = E.orbitMoves(s, p, first).find((n) => {
    const [x, y] = systemPoint(close, n)
    return x > 25 && x < width - 25 && y > 150 && y < height - 170
  })
  tap(...systemPoint(close, target))
  const saved = JSON.parse(ui.store.save).state
  assert.equal(saved.fleets[0].node, target.id)
  assert.equal(saved.fleets.filter((f) => f.moved).length, 1)
})

test('orbit and chart animation respects reduced motion and cancels construction on undo', () => {
  const s = E.newGame({ size: 'galaxy', era: 'orbit', systems: 6, locals: 2, seed: 93 })
  for (const reduced of [true, false]) {
    const ui = runGame(E.serialize({ state: s, worldId: 0, prefs: { reduced, effects: false } }))
    const queue = []
    ui.game.requestAnimationFrame = (fn) => queue.push(fn)
    ui.game.performance.now = () => 100
    for (const key of ['continue', 'system', 'site:0', 'station:0']) ui.action(key)
    const tick = (ms) => {
      for (const fn of queue.splice(0)) fn(ms)
    }
    tick(410)
    assert.equal(queue.length, reduced ? 0 : 1)
    assert.equal(JSON.parse(ui.store.save).state.stars[0].stations.solar, 0)
    ui.action('undo')
    tick(1100)
    assert.equal(JSON.parse(ui.store.save).state.stars[0].stations?.solar, undefined)
    ui.action('space')
    tick(1210)
    assert.equal(queue.length, reduced ? 0 : 1)
  }
})

test('repeating Send keeps the chart, zoom, destination and next ready source ship', () => {
  const { action, pointer, tap, hud, read, s } = jumpCampaign()
  action('space')
  action('destination:1')
  action('plus')
  pointer('down', 400, 400)
  pointer('move', 510, 320)
  pointer('up', 510, 320)
  for (let i = 0; i < 3; i++) {
    assert.match(hud(), /Send 1 fleet · 1 turn/)
    action('jump')
    const saved = read()
    assert.equal(saved.layer, true)
    assert.equal(saved.star, 1)
    assert.equal(saved.ship, i < 2 ? s.fleets[i + 1].id : null)
    assert.equal(saved.state.players[0].fuel, 11 - i)
    assert.equal(saved.state.fleets.filter((q) => q.star === 1).length, i + 1)
  }
  assert.match(hud(), /data-a="jump" disabled/)
  assert.doesNotMatch(hud(), /aria-label="Star system"/)
  // The source stays at the panned and zoomed position.
  tap(411, 320)
  assert.match(hud(), /<h2>Solis<\/h2>/)
  action('undo')
  assert.match(hud(), /Send 1 fleet · 1 turn/)
  assert.equal(read().state.players[0].fuel, 10)
})

test('long jumps keep the route and queue a ship that can afford the remaining fuel', () => {
  const { action, hud, read, s } = jumpCampaign(4, 3)
  action('space')
  action('destination:1')
  assert.match(hud(), /Send 1 fleet · 2 turns/)
  action('jump')
  assert.equal(read().state.fleets[0].transit.to, 1)
  assert.equal(read().ship, s.fleets[2].id)
  assert.match(hud(), /Send 1 fleet · 1 turn/)
  action('jump')
  assert.equal(read().state.players[0].fuel, 0)
  assert.equal(read().state.fleets[2].star, 1)
  assert.match(hud(), /Need 2 fuel · Have 0/)
})

test('select ships on the system map, tap a star to jump once, then undo the group', () => {
  const { action, tap, s, hud, read, store, handlers, elements } = jumpCampaign()
  const map = E.orbitalMap(s, 0)
  const tapShip = (q) => tap(...systemPoint(systemView(1280, 800), map.nodes[q.node]))
  action('system')
  assert.match(hud(), /Select ships/)
  action('chooseShips')
  for (const q of s.fleets.slice(3)) {
    assert(!hud().includes('data-a="fleet:' + q.id + '"'))
    tapShip(q)
  }
  assert.match(hud(), /1 of 3 selected/)
  tapShip(s.fleets[2])
  tap(640, 400)
  assert.match(hud(), /2 of 3 selected/)
  action('jumpTo')
  assert.match(hud(), /1 turn · 2 fuel/)
  tap(525, 340)
  assert.match(hud(), /Choose destination/)
  assert.equal(store.save, undefined)
  handlers.pointerdown({ target: elements.map, pointerType: 'touch', button: 0, pointerId: 1 })
  tap(755, 340)
  // A newly drawn Send button can receive the same touch's synthetic click.
  const button = { target: { closest: () => ({ dataset: { a: 'jump' } }) }, detail: 1 }
  handlers.click(button)
  assert.deepEqual(read().state.fleets.map((q) => q.star), [1, 0, 1, 0, 0, 0])
  assert.equal(read().state.players[0].fuel, 10)
  assert.match(hud(), /Send 1 fleet/)
  action('undo')
  assert(read().state.fleets.every((q) => q.star === 0))
  assert.equal(read().state.players[0].fuel, 12)
  assert.match(hud(), /Send 2 fleets/)
})

test('blocked jumps preserve the ship selection for edits and cancel without spending an order', () => {
  const { action, hud, read, store, s } = jumpCampaign(4, 2)
  action('system')
  action('chooseShips')
  action('selectFleets')
  assert.match(hud(), /3 of 3 selected/)
  action('jumpTo')
  assert.match(hud(), /Need 6 fuel · Have 2/)
  action('destination:1')
  action('editShips')
  assert.match(hud(), /3 of 3 selected/)
  action('selectFleets')
  assert.match(hud(), /data-a="jumpTo" disabled/)
  action('cancelJump')
  assert.equal(store.save, undefined)
  assert.match(hud(), /aria-label="Star system"/)
  action('fleet:' + s.fleets[3].id)
  assert.doesNotMatch(hud(), /data-a="jumpTo"/)
  action('fleet:' + s.fleets[0].id)
  action('jumpTo')
  action('destination:1')
  assert.equal(read().state.fleets[0].transit.remaining, 1)
  assert.equal(read().state.players[0].fuel, 0)
})

test('on a phone, send a subset of fleets to a linked black hole and undo the discovery', () => {
  const state = E.newGame({ size: 'galaxy', systems: 6, era: 'orbit', seed: 93, locals: 2 })
  const p = state.players[0]
  p.tech.push('warp')
  const hole = state.stars.find((a) => a.kind === 'blackhole')
  assert(state.stars[0].links.includes(hole.id))
  for (let i = 0; i < 3; i++) assert(E.launch(state, p, 0, true))
  const { action, elements, store } = runGame(E.serialize({ state, worldId: 0 }), 390, 844)
  action('continue')
  action('tech')
  assert.doesNotMatch(elements.modal.innerHTML, /Quantum|node:tesseract/)
  action('close')
  action('space')
  assert.match(elements.hud.innerHTML, /Select all/)
  action('selectFleets')
  action('fleet:' + state.fleets[1].id)
  assert.match(elements.hud.innerHTML, /2 selected/)
  action('destination:' + hole.id)
  assert.match(elements.hud.innerHTML, /Send 2 fleets · 1 turn/)
  assert.match(elements.hud.innerHTML, /2 fuel · 3 available/)
  action('jump')
  let saved = JSON.parse(store.save).state
  assert.equal(saved.fleets.filter((f) => f.star === hole.id).length, 2)
  assert.equal(saved.players[0].fuel, 1)
  action('tech')
  assert.match(elements.modal.innerHTML, /Quantum/)
  assert.match(elements.modal.innerHTML, /node:tesseract/)
  action('close')
  action('undo')
  saved = JSON.parse(store.save).state
  assert(saved.fleets.every((f) => !f.star && !f.spent))
  assert(!saved.players[0].quantum)
  assert.equal(saved.players[0].fuel, 3)
  action('tech')
  assert.doesNotMatch(elements.modal.innerHTML, /Quantum|node:tesseract/)
})

test('disband previews a refund, supports cancel and undo, and removes the unit on confirmation', () => {
  const state = E.newGame({ size: 'hearth', locals: 2, era: 'orbit' })
  const { action, elements, store } = runGame(E.serialize({ state, worldId: 0 }))
  const tile = state.worlds[0].units[0].tile
  action('continue')
  action('tile:' + tile)
  assert.match(elements.hud.innerHTML, /Disband/)
  action('disband')
  assert.match(elements.modal.innerHTML, /recover 2 crowns/)
  action('close')
  action('disband')
  action('confirmDisband')
  const read = () => JSON.parse(store.save).state
  assert.equal(read().players[0].gold, state.players[0].gold + 2)
  assert(!read().worlds[0].units.some((u) => !u.owner))
  action('undo')
  assert.equal(read().players[0].gold, state.players[0].gold)
  assert(read().worlds[0].units.some((u) => !u.owner))
})

test('the surface can queue successive strikes and landings and undo one drop without leaving the planet', () => {
  const state = E.newGame({ size: 'galaxy', systems: 6, era: 'orbit', diameter: 16, seed: 93, locals: 2 })
  const [p, enemy] = state.players,
    w = state.worlds[0]
  E.seeStar(state, 0)
  for (const kind of ['cruiser', 'cruiser', 'lander', 'lander']) assert(E.launch(state, p, 0, true, 0, kind))
  const targets = [E.at(w, -1, 0), E.at(w, 1, 0)]
  const sites = [E.at(w, -1, 2), E.at(w, 1, 2)]
  for (const t of [...targets, ...sites])
    Object.assign(t, { type: 'plain', site: null, work: null, res: null })
  for (const t of targets) E.recruit(state, w, enemy, t, 'guard', true)
  const width = 390,
    height = 844
  const ui = runGame(E.serialize({ state, worldId: 0, prefs: { reduced: true } }), width, height)
  const saved = () => JSON.parse(ui.store.save)
  const tap = (t) => {
    const [x, y] = pos(t),
      victim = E.unitAt(w, t)
    const scale = Math.min(width / (w.diameter * 100 + 30), height / (w.diameter * 64 + 70))
    const aim = y + 32 - elevation(t) - (victim ? targetOffset(t, victim) : 0)
    for (const event of ['down', 'up']) ui.pointer(event, width / 2 + x * scale, height / 2 + aim * scale)
  }
  ui.action('continue')
  ui.action('fit')
  ui.action('surfaceOrder:bombard')
  tap(targets[0])
  assert.match(ui.elements.hud.innerHTML, /Strike · 1/)
  tap(targets[1])
  assert.deepEqual(
    saved().state.fleets.map((f) => f.spent),
    [true, true, false, false],
  )
  ui.action('surfaceOrder:drop')
  tap(sites[0])
  assert.match(ui.elements.hud.innerHTML, /Land · 1/)
  tap(sites[1])
  assert.equal(saved().state.worlds[0].units.filter((u) => u.type === 'robot').length, 2)
  assert.equal(saved().layer, false)
  ui.action('undo')
  assert.equal(saved().state.fleets.filter((f) => f.spent).length, 3)
  assert.match(ui.elements.hud.innerHTML, /Tap a green landing site/)
  tap(sites[1])
  assert.equal(saved().state.fleets.filter((f) => f.spent).length, 4)
})

function reportCampaign() {
  const s = E.newGame({ size: 'hearth', seed: 123, locals: 2, diameter: 16 })
  const w = s.worlds[0],
    [p, rival] = s.players
  w.units = []
  for (const t of w.tiles) {
    delete t.claim
    Object.assign(t, { city: null, type: 'plain', seen: true, site: null, res: null })
  }
  const at = (x) => E.at(w, x, 0)
  E.capital(w, p, at(0), 'Citadel', 1, true)
  E.capital(w, rival, at(6), 'Reach', 1, true)
  p.gold = 200
  rival.met = true
  rival.gold = 0
  s.events = []
  return { s, w, at, p, rival }
}
function reportUI(s, reduced = false) {
  const a = runGame(E.serialize({ state: s, prefs: { reduced, hints: false } }), 402, 812)
  const timers = []
  a.game.setTimeout = (fn, ms) => (ms ? timers.push(fn) : fn())
  a.action('continue')
  return { ...a, timers, brief: () => a.elements.briefing.innerHTML, hud: () => a.elements.hud.innerHTML }
}

test('movement reflects freezing, a short move and a Horseman’s second move', () => {
  const { s, w, p, rival, at } = reportCampaign()
  const giant = E.recruit(s, w, p, at(-2), 'colossus', true)
  giant.frozen = 1
  const rider = E.recruit(s, w, p, at(0), 'rider', true)
  const foe = E.recruit(s, w, rival, at(2), 'guard', true)
  assert(E.move(s, w, p, rider, at(1)))
  const a = reportUI(s, true)
  a.action('tile:' + giant.tile)
  assert.match(a.hud(), /Frozen.*aria-label="Movement 0\/1"/s)
  a.action('tile:' + rider.tile)
  assert.match(a.hud(), /Can attack.*aria-label="Movement 0\/3"/s)
  assert(E.fight(s, w, p, rider, foe))
  const b = reportUI(s, true)
  b.action('tile:' + rider.tile)
  assert.match(b.hud(), /Move again.*aria-label="Movement 3\/3"/s)
})

test('holding an unmarked enemy previews damage while a tap still inspects it', () => {
  for (const [distance, spent] of [[1, true], [3, false], [3, true]]) {
    const { s, w, p, rival, at } = reportCampaign()
    const u = E.recruit(s, w, p, at(0), 'guard', true)
    if (spent) E.rest(s, w, p, u)
    E.recruit(s, w, rival, at(distance), 'sword', true)
    const { action, pointer, timers, elements, hud, store } = reportUI(s, true)
    action('tile:' + u.tile)
    const card = hud(), before = store.save
    const [x, y] = pos(at(distance))
    const press = (event) => pointer(event, 201 + x * 0.85, 812 * 0.39 + (y - 24) * 0.85)
    press('down')
    timers.pop()()
    assert.match(elements.forecast.innerHTML, /Warrior loses [1-9]/)
    assert.match(elements.forecast.innerHTML, /Swordsman loses [1-9]/)
    press('up')
    assert.equal(elements.forecast.innerHTML, '')
    assert.equal(hud(), card)
    press('down')
    press('up')
    assert.match(hud(), /Swordsman/)
    assert.equal(store.save, before)
  }
})

test('the unit header recenters after a pan and leaves orders and selection intact', () => {
  const { tap, pointer, action, hud, store } = playBoard()
  tap(640, 418)
  const card = hud(), before = store.save
  assert.match(card, /data-a="focusUnit"[^>]*>.*?class="face".*?class="unitStats".*?<\/button>/s)
  pointer('down', 640, 418)
  pointer('move', 950, 418)
  pointer('up', 950, 418)
  action('focusUnit')
  assert.equal(hud(), card)
  assert.equal(store.save, before)
  tap(640, 350)
  assert.match(hud(), /tileCard/)
  assert.doesNotMatch(hud(), /data-a="focusUnit"/)
})

test('a skipped battle still offers a single tap to inspect the damaged unit, even on a city', () => {
  const { s, w, p, rival, at } = reportCampaign()
  E.recruit(s, w, p, at(0), 'guard', true).acted = true
  E.recruit(s, w, rival, at(1), 'guard', true)
  for (const reduced of [false, true]) {
    const a = reportUI(s, reduced)
    a.action('end')
    if (!reduced) {
      assert.match(a.hud(), /data-a="skip"/)
      a.action('skip')
    }
    assert.match(a.brief(), /Under attack/)
    assert.match(a.brief(), /lost 3 HP/)
    assert.match(a.hud(), /data-a="end"/)
    const event = JSON.parse(a.store.save).state.events.find((e) => e.kind === 'damage')
    a.action('report:' + event.id)
    assert.equal(a.brief(), '')
    assert.match(a.hud(), /Warrior/)
    assert.match(a.hud(), /9\/12/)
  }
})

test('turn effects share one expiring banner, and the Chronicle retains each destination', () => {
  const { s, w, p, at } = reportCampaign()
  p.power = 1
  const u = E.recruit(s, w, p, at(0), 'guard', true)
  Object.assign(u, { kills: 3, promotion: 'pending', hp: 2 })
  at(0).city.offline = 1
  const a = reportUI(s, true)
  a.action('end')
  assert.match(a.brief(), /Production restored/)
  assert.match(a.brief(), /\+2</)
  assert.equal(a.brief().match(/data-a="report:/g).length, 1)
  for (const fn of a.timers) fn()
  assert.equal(a.brief(), '')
  a.action('fit')
  assert.equal(a.brief(), '')
  a.action('empire:events')
  for (const title of ['Power recharged', 'Promotion ready', 'Production restored'])
    assert(a.elements.modal.innerHTML.includes(title))
  const event = JSON.parse(a.store.save).state.events.find((e) => e.kind === 'veteran')
  a.action('report:' + event.id)
  assert.match(a.hud(), /data-a="promote"/)
  a.action('promote')
  assert.equal(a.brief(), '')
  assert(JSON.parse(a.store.save).state.worlds[0].units[0].veteran)
})

test('an event after reading the Chronicle on the same turn relights Empire and undo clears its alert', () => {
  const { s, w, p, at } = reportCampaign()
  E.capital(w, p, at(4), 'Haven')
  p.tech.push('riding')
  for (const i of [1, 3]) assert(E.buildRoad(s, w, p, at(i)))
  E.logEvent(s, 'Earlier this turn.', w.id)
  const a = reportUI(s)
  const unread = () => /data-a="empire"[^]*?Empire<i class="pip"/.test(a.hud())
  assert(unread())
  a.action('empire:events')
  a.action('close')
  assert(!unread())
  a.action('tile:' + at(2).i + ':ground')
  a.action('road')
  assert.match(a.brief(), /Trade established/)
  assert(unread())
  a.action('undo')
  assert.equal(a.brief(), '')
  a.action('deselect')
  assert(!unread())
  a.action('tile:' + at(2).i + ':ground')
  a.action('road')
  assert.match(a.brief(), /Trade established/)
  const resumed = runGame(a.store.save)
  resumed.game.setTimeout = noop
  resumed.action('continue')
  assert.equal(resumed.elements.briefing.innerHTML, '')
  assert.match(resumed.elements.hud.innerHTML, /Empire<i class="pip"/)
})

test('a busy turn yields control within 1.9 seconds even when frames are dropped', () => {
  const a = animatedBoard()
  a.action('end')
  assert.match(a.hud(), /data-a="skip"/)
  a.tick(1900)
  assert.match(a.hud(), /data-a="end"/)
  assert.doesNotMatch(a.hud(), /data-a="skip"/)
})

test('technology purchases stay quiet and only a new age is celebrated on return to the map', () => {
  const { s } = reportCampaign()
  const a = reportUI(s)
  a.action('tech')
  a.action('learn:mining')
  a.action('close')
  assert.equal(a.brief(), '')
  a.action('tech')
  a.action('learn:masonry')
  assert.equal(a.brief(), '')
  a.action('close')
  assert.match(a.brief(), /New era/)
  assert.match(a.brief(), /milestone/)
})

test('auto-orders show their result and never block undo while the pieces are moving', () => {
  const { s, w, p, at } = reportCampaign()
  E.recruit(s, w, p, at(1), 'guard', true)
  const a = reportUI(s)
  const labels = []
  a.elements.notice.appendChild = (div) => labels.push(div.textContent)
  a.action('auto:0')
  assert.match(labels.at(-1), /1 moved/)
  assert.doesNotMatch(a.hud(), /data-a="skip"/)
  assert.notEqual(JSON.parse(a.store.save).state.worlds[0].units[0].tile, at(1).i)
  a.action('undo')
  assert.equal(JSON.parse(a.store.save).state.worlds[0].units[0].tile, at(1).i)
})

test('holding End turn cycles movable units once per press and releasing never advances the turn', () => {
  const { s, w, p, at } = reportCampaign()
  E.recruit(s, w, p, at(0), 'guard', true)
  E.recruit(s, w, p, at(1), 'sword', true).moved = true
  E.recruit(s, w, p, at(2), 'archer', true)
  const a = reportUI(s, true)
  const button = { dataset: { a: 'end' }, isConnected: true }
  const event = { button: 0, pointerId: 1, detail: 1, target: { closest: () => button } }
  for (const name of ['Warrior', 'Archer', 'Warrior']) {
    a.handlers.pointerdown(event)
    a.timers.pop()()
    a.handlers.pointerup(event)
    a.handlers.click(event)
    assert(a.hud().includes(name))
    assert.match(a.hud(), /data-a="end"/)
    assert.match(a.hud(), /Turn 1</)
  }
  a.handlers.pointerdown(event)
  a.handlers.pointerup(event)
  a.handlers.click(event)
  assert.match(a.hud(), /Turn 2</)
})

test('capturing the last city announces the defeated tribe in play and on final victory', () => {
  for (const remaining of ['same tribe', 'other tribe', 'none']) {
    const { s, w, rival, p, at } = reportCampaign()
    if (remaining === 'same tribe') E.capital(w, rival, at(4), 'Other')
    if (remaining === 'other tribe') {
      const other = { ...rival, id: 2, tribe: 30 }
      s.players.push(other)
      E.capital(w, other, at(4), 'Other')
    }
    E.recruit(s, w, p, at(6), 'guard', true).captureTile = at(6).i
    const a = reportUI(s, true)
    a.action('tile:' + at(6).i)
    a.action('capture')
    const message = 'You defeated ' + E.faction(rival).name + '!'
    const result = a.elements.modal.innerHTML
    if (remaining === 'same tribe') assert(!a.brief().includes(message) && !result.includes(message))
    if (remaining === 'other tribe') assert(a.brief().includes(message))
    if (remaining === 'none') assert(result.includes('Victory') && result.includes(message))
  }
})

test('monuments wait through rewards and reload, then use the regular tile order and undo', () => {
  const { s, w, p, at } = reportCampaign()
  p.tech.push('masonry')
  at(0).city.level = 4
  at(1).type = 'water'
  E.grow(s, w, at(0), 5)
  const a = reportUI(s, true)
  assert.match(a.elements.modal.innerHTML, /reward:colossus/)
  assert.equal(a.elements.honors.innerHTML, '')
  a.action('reward:park')
  assert.equal(a.elements.modal.innerHTML, '')
  assert.match(a.elements.honors.innerHTML, /Crown Spire unlocked!/)
  for (const fn of a.timers) fn()
  assert.equal(a.elements.honors.innerHTML, '')
  a.action('end')
  const b = runGame(a.store.save, 390, 844)
  const read = () => JSON.parse(b.store.save).state
  b.action('continue')
  assert.equal(b.elements.honors.innerHTML, '')
  b.action('empire:monuments')
  assert.match(b.elements.modal.innerHTML, /Crown Spire[^]*Ready/)
  assert.match(b.elements.modal.innerHTML, /tech:optics/)
  assert.equal(b.elements.modal.innerHTML.match(/data-monument=/g).length, 7)
  b.action('close')
  b.action('tile:' + at(1).i)
  assert.match(b.elements.hud.innerHTML, /data-a="work:spire"[^]*Crown Spire · \+3 pop/)
  b.action('work:spire')
  assert.equal(read().worlds[0].tiles[at(1).i].work, 'spire')
  assert.equal(read().worlds[0].tiles[at(0).i].city.pop, 3)
  b.action('tile:' + at(-1).i)
  assert.doesNotMatch(b.elements.hud.innerHTML, /work:spire/)
  b.action('undo')
  assert.equal(read().worlds[0].tiles[at(0).i].city.pop, 0)
  assert.match(b.elements.hud.innerHTML, /work:spire/)
  b.action('tile:' + at(-1).i)
  b.action('work:spire')
  assert.equal(read().worlds[0].tiles[at(-1).i].work, 'spire')
  assert.equal(read().players[0].monuments.earned.spire, 'placed')
})

test('researching an already met goal announces it once when returning to the board', () => {
  const { s, p, at } = reportCampaign()
  p.tech.push('mining')
  at(0).city.level = 5
  const a = reportUI(s)
  a.action('tech:masonry')
  assert.match(a.elements.modal.innerHTML, /Crown Spire · Have a level 5 city/)
  a.action('learn:masonry')
  assert.equal(a.elements.honors.innerHTML, '')
  a.action('close')
  assert.match(a.elements.honors.innerHTML, /Crown Spire unlocked!/)
  a.action('dismissMonuments')
  a.action('fit')
  assert.equal(a.elements.honors.innerHTML, '')
})
