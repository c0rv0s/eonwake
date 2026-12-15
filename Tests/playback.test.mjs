import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { treeFor, techById } from '../Game/content.mjs'
import { scoutFrames, watchSurface, watchSpace } from '../Game/playback.mjs'
import { cityLabelOffset, citySize, paintAmbient, paintBoard, paintMover, tilePortrait } from '../Game/art.mjs'

function field(seed = 342) {
  const s = E.newGame({ size: 'hearth', locals: 3, diameter: 16, seed, tribe: 0 })
  const w = s.worlds[0],
    [p, one, two] = s.players
  const at = (x, y) => E.at(w, x, y)
  w.units = []
  for (const t of w.tiles)
    Object.assign(t, { city: null, site: null, seen: false, type: 'plain', work: null, res: null })
  const city = at(0, 0)
  E.capital(w, p, city, 'Sunspire', 1, true)
  E.capital(w, one, at(-6, -6), 'Farbank')
  E.capital(w, two, at(6, 6), 'Cold Harbor')
  E.survey(s, w, city, 3)
  one.power = two.power = 10
  return { s, w, p, one, two, at, city }
}
function vault(seed) {
  const result = field(seed)
  const { s, w, p, at } = result
  // Isolate the vault payout from survey contact bonuses.
  for (const rival of s.players) rival.met = true
  const t = at(2, 0)
  t.site = 'ruin'
  const u = E.recruit(s, w, p, t, 'guard', true)
  u.captureTile = t.i
  p.gold = 0
  return { ...result, t, u }
}

test('each vault grants one surprise, stable across saves, with no costs or duplicate rewards', () => {
  for (const [i, kind] of ['crowns', 'sword', 'tech', 'scout'].entries()) {
    const { s, w, p, u, t } = vault([7, 1, 2, 8][i])
    const copy = E.restore(E.serialize(s)),
      other = copy.worlds[0]
    const before = p.tech.slice(),
      seen = w.tiles.map((t) => t.seen)
    const result = E.explore(s, w, p, u)
    assert.equal(result.kind, kind)
    assert.deepEqual(E.explore(copy, other, copy.players[0], other.units[0]), result)
    assert(!t.site && u.acted && u.moved && !E.explore(s, w, p, u))
    assert.equal(p.gold, kind === 'crowns' ? 10 : 0)
    assert.equal(w.units.length, kind === 'sword' ? 2 : 1)
    assert.equal(p.tech.length, before.length + Number(kind === 'tech'))
    if (kind === 'tech') {
      assert(!before.includes(result.tech))
      assert(p.tech.includes(result.tech))
      assert(techById[result.tech].need.every((k) => before.includes(k)))
      assert.equal(s.rewards.length, 0)
    }
    if (kind === 'sword') {
      const recruit = w.units.at(-1)
      assert.equal(recruit.type, 'sword')
      assert.equal(E.distance(w.tiles[recruit.tile], t), 1)
      assert.equal(recruit.tile, result.tile)
      assert(recruit.acted && recruit.moved && !p.tech.includes('steel'))
    }
    if (kind === 'scout') {
      assert(result.route.length > 0)
      assert(w.tiles.some((t) => t.seen && !seen[t.i]))
    }
  }
})
test('blocked vault rewards give crowns, with no fog reveal for a computer player', () => {
  for (const seed of [1, 2, 8]) {
    const { s, w, p, u, t } = vault(seed)
    if (seed === 1) for (const v of E.around(w, t)) v.type = 'water'
    if (seed === 2) p.tech = treeFor(p).map((v) => v.id)
    if (seed === 8) E.survey(s, w, t, 50)
    assert.equal(E.explore(s, w, p, u).kind, 'crowns')
    assert.equal(p.gold, 10)
  }
  const { s, w, u, one } = vault(8)
  u.owner = one.id
  const before = w.tiles.map((t) => t.seen)
  assert.equal(E.explore(s, w, one, u).kind, 'crowns')
  assert.deepEqual(
    w.tiles.map((t) => t.seen),
    before,
  )
})
test('both kinds of expedition uncover exactly one neighboring ring per arrival without placing a unit', () => {
  for (const reward of [false, true]) {
    const { s, w, p, u, t, city } = vault(8)
    const seen = w.tiles.map((v) => v.seen)
    if (reward) E.grow(s, w, city, 2)
    const { route } = reward ? E.claimReward(s, 'explorer') : E.explore(s, w, p, u)
    const save = E.serialize(s)
    const origin = reward ? city : t
    const frames = scoutFrames(s, w, origin, route, seen)
    assert.equal(frames.length, route.length)
    assert(frames.length > 1)
    for (const [i, frame] of frames.entries()) {
      const [from, to] = frame.path
      assert.equal(from.i, i ? route[i - 1] : origin.i)
      assert.equal(to.i, route[i])
      assert.equal(E.distance(from, to), 1)
      assert(frame.u.expedition && [1, 3].includes(frame.u.facing))
      assert.deepEqual(
        frame.before.worlds[0].tiles.map((v) => v.seen),
        seen,
      )
      for (const j of [to.i, ...to.n]) seen[j] = true
      assert.deepEqual(
        frame.after.worlds[0].tiles.map((v) => v.seen),
        seen,
      )
    }
    assert.deepEqual(
      seen,
      w.tiles.map((v) => v.seen),
    )
    assert.equal(w.units.length, 1)
    assert.equal(E.serialize(s), save)
  }
})

test('the first rival can remove a later rival before it acts and a capture changes the board only at impact', () => {
  const { s, w, p, one, two, at } = field()
  const seat = E.cities(w, 2)[0]
  E.survey(s, w, seat, 2)
  E.recruit(s, w, one, seat, 'guard', true)
  const doomed = E.recruit(s, w, two, at(5, 6), 'guard', true)
  E.recruit(s, w, p, at(0, 1), 'guard', true)
  const log = watchSurface(s, w)
  E.endTurn(s, log)
  const capture = log.frames.find((f) => f.kind === 'capture')
  assert(capture && !two.alive)
  assert.equal(capture.before.worlds[0].tiles[seat.i].city.owner, 2)
  assert.equal(capture.after.worlds[0].tiles[seat.i].city.owner, 1)
  assert(capture.before.worlds[0].units.some((u) => u.id === doomed.id))
  assert(!capture.after.worlds[0].units.some((u) => u.id === doomed.id))
  assert(!log.frames.some((f) => f.owner === 2))
})
test('move, attack, damage and a second player play in order with no change to simulation', () => {
  const s = E.newGame({ size: 'hearth', seed: 342, tribe: 90, diameter: 20, locals: 8, era: 'orbit' })
  E.seeStar(s, 0)
  const w = s.worlds[0]
  // Start a skirmish explicitly now that new capitals have space to expand.
  const home = E.cities(w, 1)[0]
  const approach = E.at(w, home.q + 2, home.r)
  Object.assign(approach, { type: 'plain', site: null })
  Object.assign(
    w.units.find((u) => u.owner === 0),
    { tile: approach.i, hp: 1 },
  )
  const log = watchSurface(s, w)
  const copy = structuredClone(s)
  E.endTurn(s, log)
  E.endTurn(copy)
  assert.deepEqual(s, copy)
  const owners = log.frames.map((f) => f.owner)
  assert.deepEqual(
    owners,
    owners.slice().sort((a, b) => a - b),
  )
  assert(new Set(owners).size >= 4)
  const i = log.frames.findIndex(
    (f, i) => f.kind === 'attack' && log.frames[i - 1]?.kind === 'move' && log.frames[i - 1].u.id === f.u.id,
  )
  assert(i > 0)
  const attack = log.frames[i],
    move = log.frames[i - 1]
  assert.equal(move.path.at(-1).i, attack.from.i)
  assert.equal(move.u.tile, move.path[0].i)
  const defender = E.unitAt(attack.before.worlds[0], attack.to)
  const after = attack.after.worlds[0].units.find((u) => u.id === defender.id)
  assert.equal(defender.hp - (after?.hp ?? 0), attack.loss)
  assert(attack.loss > 0)
  assert(log.frames.some((f) => f.kind === 'build' || f.kind === 'harvest'))
})
test('unseen movement, land spies and offscreen activity never produce a visible route', () => {
  const { s, w, one, at } = field()
  const spy = E.recruit(s, w, one, at(-2, 1), 'spy', true)
  const walker = E.recruit(s, w, one, at(5, 0), 'guard', true)
  const log = watchSurface(s, w)
  log.start(one)
  assert(E.move(s, w, one, spy, at(-1, 1), log))
  assert(E.move(s, w, one, walker, at(4, 0), log))
  assert.equal(log.frames.length, 0)
  walker.moved = false
  assert(E.move(s, w, one, walker, at(3, 0), log))
  assert.equal(log.frames[0].kind, 'arrive')
  assert(!log.frames[0].path)
  const offscreen = watchSurface(s, w, () => false)
  E.endTurn(s, offscreen)
  assert.equal(offscreen.frames.length, 0)
})
test('fleet movement and fire are separate steps in the system that is open', () => {
  const s = E.newGame({ size: 'cluster', era: 'orbit', locals: 2, seed: 8702 })
  E.seeStar(s, 0)
  const log = watchSpace(s, 0),
    other = watchSpace(s, 1),
    bot = s.players[1]
  log.start(bot)
  other.start(bot)
  const f = { id: 202, star: 0, node: 0, owner: bot.id, hp: 24, max: 24 }
  const target = { ...f, id: 203, node: 3, owner: 0 }
  s.fleets.push(f, target)
  log.orbit('launch', f)
  f.node = 1
  log.orbit('fly', f)
  target.hp -= 10
  log.orbit('duel', target, f)
  other.orbit('duel', target, f)
  assert.equal(other.frames.length, 0)
  assert.deepEqual(
    log.frames.map((a) => a.kind),
    ['launch', 'fly', 'duel'],
  )
  assert.equal(log.frames[1].ship.node, 0)
  assert.equal(log.frames[1].after.fleets[1].hp, 24)
  assert.equal(log.frames[2].loss, 10)
})

function boardRecorder() {
  const operations = []
  const ctx = new Proxy(
    {
      canvas: { width: 900, height: 600 },
      measureText: () => ({ width: 55 }),
      createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
    },
    {
      get: (self, key) => self[key] ?? ((...args) => operations.push([key, ...args])),
    },
  )
  const v = { x: 450, y: 300, k: 1, dest: new Set(), victims: new Set() }
  return { ctx, operations, v }
}

test('only completed trade marks both friendly nameplates without tracing the selected route', () => {
  const { s, w, p, one, city, at } = field()
  const town = at(3, 0)
  E.capital(w, p, town, 'Starling')
  at(1, 0).road = true
  const { ctx, v } = boardRecorder()
  const strokes = []
  ctx.stroke = () => strokes.push(ctx.strokeStyle)
  const arrows = (selected) => {
    strokes.length = 0
    paintBoard(ctx, s, w, { ...v, selected: selected?.i })
    assert(!strokes.includes('#ffde56') && !strokes.includes('#ccffff'))
    return strokes.filter((color) => color === '#65ffd0').length
  }
  E.syncTrade(s, w)
  assert.equal(arrows(town), 0)
  at(2, 0).road = true
  E.syncTrade(s, w)
  for (const selected of [undefined, city, town]) assert.equal(arrows(selected), 4)
  town.seen = false
  assert.equal(arrows(), 2)
  town.seen = true
  at(2, 0).road = false
  E.syncTrade(s, w)
  assert.equal(arrows(city), 0)
  Object.assign(town.city, { owner: one.id, trade: 1 })
  assert.equal(arrows(town), 0)
})

test('a harbor reveals neither an unseen bank nor a hidden passenger', () => {
  const { s, w, at, city, one } = field()
  const port = Object.assign(at(1, 0), { type: 'water', work: 'port', parent: city.i })
  const bank = Object.assign(at(2, 0), { seen: false, type: 'water' })
  const render = () => {
    const { ctx, operations, v } = boardRecorder()
    paintBoard(ctx, s, w, v)
    return JSON.stringify(operations)
  }
  const empty = render()
  bank.type = 'plain'
  assert(render() === empty)
  const spy = E.recruit(s, w, one, port, 'spy')
  spy.boat = 'raft'
  assert(render() === empty)
  spy.exposed = 1
  assert(render() !== empty)
})

test('each temple terrain and level has a distinct portrait that survives reloading', () => {
  const { s, w, at, city } = field()
  const t = Object.assign(at(1, 0), { work: 'temple', parent: city.i })
  const portrait = (state) => {
    const { ctx, operations } = boardRecorder()
    const map = state.worlds[w.id]
    tilePortrait(ctx, state, map, map.tiles[t.i])
    return JSON.stringify(operations)
  }
  const portraits = new Set()
  for (const type of ['plain', 'forest', 'water', 'peak']) {
    t.type = type
    for (let level = 1; level <= 5; level++) {
      t.templeLevel = level
      const art = portrait(s)
      assert(!portraits.has(art))
      assert(portrait(E.restore(E.serialize(s))) === art)
      portraits.add(art)
    }
  }
})

test('each modern lineage has a distinct silhouette and city growth favors height', () => {
  const { s, w, p, city } = field()
  p.age = 5
  delete p.livery
  const silhouettes = new Set()
  for (let family = 0; family < 10; family++) {
    p.tribe = family * 10
    for (const level of [1, 4, 8]) {
      city.city.level = level
      const { ctx, operations } = boardRecorder()
      tilePortrait(ctx, s, w, city)
      silhouettes.add(JSON.stringify(operations))
    }
  }
  assert.equal(silhouettes.size, 30)
  for (let i = 1; i < 16; i++) {
    const a = citySize(i), b = citySize(i + 1)
    assert(b.width > a.width && b.width <= 1.07)
    assert(b.height / a.height > b.width / a.width)
    assert(b.rise > a.rise)
  }
})

test('ambient pieces follow visibility, occupancy, level, zoom and reduced motion', () => {
  const { s, w, at, city, p } = field()
  const port = Object.assign(at(1, 0), { type: 'water', work: 'port', parent: city.i })
  const mill = Object.assign(at(0, 1), { work: 'windmill', parent: city.i })
  const source = Object.assign(at(1, 1), { work: 'farm', parent: city.i })
  const vault = Object.assign(at(-2, 1), { site: 'ruin' })
  const { ctx, operations, v } = boardRecorder()
  const render = (options = {}) => {
    const view = { ...v, animate: true, ...options }
    paintBoard(ctx, s, w, view)
    return view
  }
  const view = render()
  assert.equal(view.ambient.length, 3)
  const atTime = (time) => {
    operations.length = 0
    paintAmbient(ctx, view, time)
    return JSON.stringify(operations)
  }
  assert.notEqual(atTime(100), atTime(700))
  assert.equal(render({ reduced: true }).ambient, null)
  assert.equal(render({ plan: true }).ambient, null)
  assert.equal(render({ k: 0.25 }).ambient, null)
  assert.equal(render({ dest: new Set([mill.i]) }).ambient.length, 2)
  E.recruit(s, w, p, port, 'guard', true).boat = 'raft'
  assert.equal(render().ambient.length, 2)
  source.work = null
  assert.equal(render().ambient.length, 1)
  vault.seen = false
  assert.equal(render().ambient.length, 0)
})

test('unit effects follow visibility, movement and reduced motion', () => {
  const { s, w, p, at } = field()
  const { ctx, v, operations } = boardRecorder()
  const tile = at(1, 0)
  const unit = E.recruit(s, w, p, tile, 'drone', true)
  const render = (options = {}) => {
    const view = { ...v, animate: true, ...options }
    paintBoard(ctx, s, w, view)
    return view
  }
  const view = render()
  assert.equal(view.ambient.length, 1)
  function frame(time) {
    operations.length = 0
    paintAmbient(ctx, view, time)
    return JSON.stringify(operations)
  }
  assert.notEqual(frame(100), frame(430))
  assert.equal(render({ reduced: true }).ambient, null)
  assert.equal(render({ moving: new Set([unit.id]) }).ambient.length, 0)
  unit.frozen = 1
  assert.equal(render().ambient.length, 0)
  unit.frozen = 0
  tile.seen = false
  assert.equal(render().ambient.length, 0)
})

test('selecting a city adds one solid yellow line and keeps the tribal fade', () => {
  const { s, w, city, p } = field()
  const { ctx, v } = boardRecorder()
  const strokes = []
  ctx.stroke = () => strokes.push({ color: ctx.strokeStyle, width: ctx.lineWidth, alpha: ctx.globalAlpha })
  for (const plan of [false, true]) {
    const render = (selected) => {
      strokes.length = 0
      paintBoard(ctx, s, w, { ...v, selected, plan })
      return strokes.filter((s) => s.color === E.faction(p).color)
    }
    const tribe = render(null)
    assert(tribe.some((s) => s.alpha < 1))
    assert(!strokes.some((s) => s.color === '#fff13b'))
    assert.deepEqual(render(city.i), tribe)
    const yellow = strokes.filter((s) => s.color === '#fff13b')
    assert.equal(yellow.length, 1)
    assert.equal(yellow[0].alpha, 1)
    assert.equal(yellow[0].width, 2.5)
  }
})

test('an explored border appears before its city, without revealing the city', () => {
  const { s, w, city, at, one } = field()
  city.city.owner = one.id
  for (const t of w.tiles) t.seen = false
  const { ctx, operations, v } = boardRecorder()
  const color = E.faction(one).color
  const border = () => operations.some(([op, ink]) => op === 'stop' && ink === color)
  ctx.createLinearGradient = () => ({ addColorStop: (_, ink) => operations.push(['stop', ink]) })
  paintBoard(ctx, s, w, v)
  assert(!border())
  at(1, 0).seen = true
  operations.length = 0
  paintBoard(ctx, s, w, v)
  assert(border())
  assert(!city.seen)
  assert(!operations.some(([op, text]) => op === 'fillText' && String(text).includes(city.city.name)))
})

test('labels clear loot beside a unit, rival growth never paints and a slide stays on the tile plane', () => {
  const { s, w, p, one, at, city } = field()
  const u = E.recruit(s, w, p, at(0, 1), 'guard', true)
  at(1, 0).res = 'fruit'
  assert.deepEqual(cityLabelOffset(city, w, p, 80, new Set()), [1.5, 21, 49])
  w.units = []
  assert(cityLabelOffset(city, w, p, 80, new Set())[0] < 0)
  const { ctx, operations, v } = boardRecorder()
  const meters = () => operations.filter(([op, , , , h]) => op === 'roundRect' && h === 3.6).length
  paintBoard(ctx, s, w, v)
  assert(meters() > 0)
  city.city.owner = one.id
  operations.length = 0
  paintBoard(ctx, s, w, v)
  assert.equal(meters(), 0)
  const y = (progress) => {
    operations.length = 0
    paintMover(ctx, s, w, v, u, at(0, 1), at(1, 0), progress)
    return operations.find(([op]) => op === 'translate')[2]
  }
  assert.equal(y(0), y(0.5))
  assert.equal(y(0.5), y(1))
})
