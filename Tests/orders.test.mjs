import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { fogRim, elevation, pos, borderGeometry, cityLabelOffset, citySize, unitScale } from '../Game/art.mjs'
import { boats, expeditionSteps, tribes, troops } from '../Game/content.mjs'
import { miniature } from '../Game/miniatures.mjs'

function arena(tribe = 0) {
  const s = E.newGame({ size: 'hearth', locals: 2, diameter: 16, seed: 342, tribe })
  const w = s.worlds[0],
    [p, rival] = s.players,
    at = (x, y) => E.at(w, x, y)
  w.units = []
  for (const t of w.tiles)
    Object.assign(t, { type: 'plain', seen: true, city: null, site: null, res: null, work: null })
  const home = at(0, 0),
    site = at(2, 0)
  E.capital(w, p, home, 'Sunspire', 1, true)
  E.capital(w, rival, at(-6, -6), 'Farbank')
  rival.power = 10
  site.site = 'village'
  const u = E.recruit(s, w, p, at(1, 0), 'guard', true)
  return { s, w, p, u, site, home, at, rival }
}

test('a Horseman has 6 attack, 1 base defense and 3 movement before terrain or bonuses', () => {
  const { s, w, p, home } = arena()
  p.tech.push('riding')
  assert(E.train(s, w, p, home, 'rider'))
  const rider = E.unitAt(w, home)
  assert.equal(E.attackValue(p, rider), 6)
  assert.equal(E.defenseValue(p, rider), 1)
  assert.equal(E.mobile(p, rider), 3)
  assert.equal(E.defenseValue(p, rider, { type: 'forest' }), 2)
})

test('scouts are expeditions, never city purchases, with an extra step for Pathfinders', () => {
  for (const tribe of [0, 1, 20, 78]) {
    const { s, w, p, home } = arena(tribe)
    p.gold = 999
    assert(!E.train(s, w, p, home, 'scout'))
    assert.equal(expeditionSteps(p), tribe % 10 === 0 ? 16 : 15)
  }
})

test('occupation survives a save and can wait a turn, capture spends both actions even after a rally', () => {
  const { s, w, p, u, site } = arena(90)
  assert(E.move(s, w, p, u, site))
  assert(!E.capture(s, w, p, u))
  assert(E.power(s, w, p, site))
  assert(!u.moved)
  assert(!E.capture(s, w, p, u))
  E.endTurn(s)
  assert(E.canCapture(w, p, u))
  E.endTurn(s)
  assert.equal(site.site, 'village')
  const copy = E.restore(E.serialize(s)),
    map = copy.worlds[0],
    player = copy.players[0],
    square = map.tiles[site.i],
    troop = E.unitAt(map, square)
  assert(E.canCapture(map, player, troop))
  assert(!E.capture(copy, map, player, { ...troop }))
  assert(E.capture(copy, map, player, troop))
  assert.equal(square.city.owner, 0)
  assert(!square.site)
  assert(!E.capture(copy, map, player, troop))
  player.power = 0
  assert(E.power(copy, map, player, square))
  assert(troop.acted && troop.moved)
  assert.deepEqual(E.moves(map, player, troop), [])
  const foe = E.recruit(copy, map, copy.players[1], E.at(map, 3, 0), 'guard', true)
  assert(!E.fight(copy, map, player, troop, foe))
  E.endTurn(copy)
  assert(!troop.acted && !troop.moved)
})

test('a defended city and its upgrades stay with the former owner until explicit capture', () => {
  const { s, w, p, u, site, rival } = arena()
  E.capital(w, rival, site, 'Darkwater', 4)
  Object.assign(site.city, { pop: 2, bonuses: ['wall', 'workshop'], offline: 3, sentries: true })
  assert(E.move(s, w, p, u, site))
  assert(!E.capture(s, w, p, u))
  E.endTurn(s)
  assert.equal(site.city.owner, 1)
  assert(E.capture(s, w, p, u))
  assert.equal(site.city.owner, 0)
  assert.equal(site.city.level, 4)
  assert.equal(site.city.name, 'Darkwater')
  assert(site.city.sentries && site.city.bonuses.includes('wall'))
  assert.equal(site.city.offline, 0)
  assert(rival.alive)
  assert(u.moved && u.acted)
})

test('a fresh occupation is required after moving or resting, and spies, aircraft and frozen troops cannot capture', () => {
  const { s, w, p, u, site, at } = arena(90)
  u.tile = site.i
  E.endTurn(s)
  assert(E.canCapture(w, p, u))
  for (const type of ['spy', 'plane']) {
    u.type = type
    assert(!E.canCapture(w, p, u))
  }
  u.type = 'guard'
  u.frozen = 1
  assert(!E.canCapture(w, p, u))
  u.frozen = 0
  assert(E.rest(s, w, p, u))
  E.power(s, w, p, site)
  assert(!E.canCapture(w, p, u))
  E.endTurn(s)
  const second = at(3, 0)
  second.site = 'village'
  assert(E.move(s, w, p, u, second))
  p.power = 0
  E.power(s, w, p, second)
  assert(!E.capture(s, w, p, u))
  assert(!site.city && !second.city)
})

test('harvest and construction availability ignores cost until ordering', () => {
  const { s, w, p, home, at } = arena()
  const tile = at(-1, 0),
    hint = () => E.developmentHint(s, w, p, tile)
  p.tech = []
  p.gold = 0
  for (const [res, type, key, tech] of [
    ['fruit', 'plain', 'farm', 'cultivation'],
    ['game', 'forest', 'camp', 'forestry'],
    ['fish', 'water', 'port', 'sailing'],
  ]) {
    Object.assign(tile, { res, type })
    assert.equal(hint(), 'harvest')
    assert(!E.develop(s, w, p, tile, 'gather'))
    tile.res = key === 'farm' ? 'wheat' : null
    assert.equal(hint(), null)
    p.tech.push(tech)
    assert.equal(hint(), 'build')
    assert(!E.develop(s, w, p, tile, key))
    p.gold = 100
    assert.equal(hint(), 'build')
    assert(E.canDevelop(w, p, tile, key))
    p.gold = 0
  }
  home.city.owner = 1
  assert.equal(hint(), null)
  tile.res = 'fish'
  assert.equal(hint(), null)
  home.city.owner = 0
  tile.seen = false
  assert.equal(hint(), null)
  Object.assign(tile, { seen: true, res: null, work: 'port' })
  assert.equal(hint(), null)
  assert.equal(E.developmentHint(s, w, p, at(5, 5)), null)
})

test('unlocked lineage actions are selectable at zero crowns', () => {
  const { s, w, p, at } = arena(80)
  const t = at(0, -1)
  t.type = 'water'
  p.gold = 0
  p.tech = p.tech.filter((k) => k !== 'sailing')
  assert.equal(E.developmentHint(s, w, p, t), 'magic')
  assert(E.selectableTile(s, w, p, t))
  assert(E.nativeOptions(s, w, p, t).some((o) => o.eligible && o.blocked))
  p.tech = []
  assert.equal(E.developmentHint(s, w, p, t), null)
})

test('borders stay on the same plane across water, peaks and partial rival frontiers', () => {
  const { w, home, at } = arena()
  const dom = w.tiles.map((t) => (E.distance(home, t) <= 1 ? { owner: 0 } : null))
  const flat = borderGeometry(w.tiles, w, dom).get(0)
  at(-1, 0).type = 'water'
  at(-1, -1).type = 'peak'
  at(1, 1).type = 'water'
  dom[at(2, 0).i] = { owner: 1 }
  const { vertices, edges } = borderGeometry(w.tiles, w, dom).get(0)
  assert.deepEqual(edges, flat.edges)
  assert.equal(edges.length, 12)
  assert.equal(vertices.size, 12)
  for (const v of vertices.values()) {
    assert.equal(v.n, 2)
    assert.equal(edges.flat().filter((a) => a === v).length, 2)
  }
})

test('borders follow the tile axes and meet at a single diagonal corner', () => {
  const { w, at } = arena()
  const dom = []
  for (const tile of [at(2, 2), at(2, 3), at(3, 2), at(4, 3)]) dom[tile.i] = { owner: 0 }
  const { vertices, edges } = borderGeometry(w.tiles, w, dom).get(0)
  assert.equal(vertices.size, 11)
  assert.equal([...vertices.values()].filter((v) => v.n === 4).length, 1)
  assert.equal(edges.length, 12)
  const [dx, dy] = pos({ q: 1, r: 0 })
  for (const [a, b] of edges) {
    assert.equal(Math.abs(b.x - a.x), dx)
    assert.equal(Math.abs(b.y - a.y), dy)
  }
})

test('rival borders and the selected city share the very same shoreline', () => {
  const { w, home, at } = arena()
  const dom = w.tiles.map((t) => (E.distance(home, t) <= 1 ? { owner: 0 } : null))
  const focus = dom.map((own) => own && { owner: 'selectedCity' })
  at(1, 0).type = 'water'
  dom[at(2, 0).i] = { owner: 1 }
  const groups = borderGeometry(w.tiles, w, dom)
  const city = borderGeometry(w.tiles, w, focus).get('selectedCity')
  assert.deepEqual(city.edges, groups.get(0).edges)
  const shared = groups.get(1).edges.filter(([a, b]) =>
    city.edges.some(([u, v]) => u.x === b.x && u.y === b.y && v.x === a.x && v.y === a.y),
  )
  assert.equal(shared.length, 1)
})

test('ordinary map pieces shrink while giants stay full size, cities grow and names move clear of units', () => {
  const { s, w, p, home, at } = arena()
  for (const type of ['guard', 'archer', 'rider']) assert.equal(unitScale({ type }), 0.53)
  assert.equal(unitScale({ type: 'colossus' }), 1)
  for (let i = 1; i <= 10; i++) {
    assert(citySize(i).width < citySize(i + 1).width)
    assert(citySize(i).height < citySize(i + 1).height)
  }
  assert(cityLabelOffset(home, w, p, 115, new Set())[0] < 0)
  E.recruit(s, w, p, at(0, 1), 'guard', true)
  assert.deepEqual(cityLabelOffset(home, w, p, 115, new Set()), [0, 21, 46])
  E.recruit(s, w, p, at(1, 1), 'guard', true)
  assert.deepEqual(cityLabelOffset(home, w, p, 115, new Set()), [0, 15, 46])
})

test('only visible objects or real orders make a square selectable', () => {
  const { s, w, p, at, home, site, rival } = arena()
  p.tech = []
  p.gold = 0
  const t = at(-1, 0)
  assert(E.selectableTile(s, w, p, home))
  assert(E.selectableTile(s, w, p, site))
  assert(!E.selectableTile(s, w, p, t))
  t.seen = false
  t.res = 'fruit'
  assert(!E.selectableTile(s, w, p, t))
  t.seen = true
  assert(E.selectableTile(s, w, p, t))
  t.res = null
  p.tech.push('cultivation')
  assert(!E.selectableTile(s, w, p, t))
  t.res = 'wheat'
  assert(E.selectableTile(s, w, p, t))
  const away = at(4, 4)
  const spy = E.recruit(s, w, rival, away, 'spy', true)
  assert(!E.selectableTile(s, w, p, away))
  spy.exposed = 1
  assert(E.selectableTile(s, w, p, away))
})

test('a mine needs a deposit plus Mining, and leaves the mountain in place', () => {
  const { s, w, p, at } = arena()
  const t = at(-1, 0),
    hint = () => E.developmentHint(s, w, p, t)
  t.type = 'peak'
  p.tech = ['mining']
  assert(!hint() && !E.develop(s, w, p, t, 'mine'))
  t.res = 'ore'
  p.tech = []
  assert(!hint() && !E.develop(s, w, p, t, 'mine'))
  assert(!E.develop(s, w, p, t, 'gather'))
  p.tech = ['mining']
  p.gold = 0
  assert.equal(hint(), 'build')
  assert(!E.develop(s, w, p, t, 'mine'))
  p.gold = 5
  assert(E.develop(s, w, p, t, 'mine'))
  assert.deepEqual([p.gold, t.type, t.work, t.res, hint()], [0, 'peak', 'mine', null, null])
  assert.equal(E.workGold(p, 'mine'), 0)
  assert.equal(t.grant, 2)
})

test('ruin exploration requires an entire new turn and pays exactly once across a save', () => {
  const { s, w, p, u, site } = arena(90)
  site.site = 'ruin'
  const balance = p.gold
  assert(E.move(s, w, p, u, site))
  assert.equal(p.gold, balance)
  assert(!E.explore(s, w, p, u))
  assert(E.power(s, w, p, site))
  assert(!E.explore(s, w, p, u))
  E.endTurn(s)
  const next = E.restore(E.serialize(s)),
    map = next.worlds[0],
    tile = map.tiles[site.i],
    unit = E.unitAt(map, tile),
    player = next.players[0]
  assert(E.canExplore(map, player, unit))
  assert(!E.canCapture(map, player, unit))
  assert(!E.explore(next, map, player, { ...unit }))
  const savedGold = player.gold
  assert(E.explore(next, map, player, unit))
  assert(unit.acted && unit.moved && !tile.site)
  assert(!E.explore(next, map, player, unit))
  assert(!E.awaitingMove(player, unit))
  assert.equal(player.gold, savedGold + 10)
})

test('attack previews resolve identically including casualties, siege, and freezing', () => {
  for (const [attacker, defender, health, enemyHealth, counter] of [
    ['guard', 'guard', 10, 10, true],
    ['guard', 'guard', 10, 1, false],
    ['guard', 'sword', 1, 10, true],
    ['guard', 'catapult', 10, 10, false],
    ['guard', 'artillery', 10, 20, false],
    ['guard', 'colossus', 10, 40, true],
    ['guard', 'ancient', 10, 40, true],
    ['guard', 'leviathan', 10, 38, true],
    ['guard', 'titan', 10, 46, true],
    ['guard', 'wyrm', 10, 39, true],
    ['frostling', 'guard', 10, 10, false],
  ]) {
    const { s, w, p, u, site, rival } = arena()
    u.type = attacker
    u.hp = health
    const target = E.recruit(s, w, rival, site, defender, true)
    target.hp = enemyHealth
    const before = E.serialize(s)
    const preview = E.combatPreview(s, w, p, u, target)
    assert.equal(E.serialize(s), before)
    assert.equal(preview.taken > 0, counter)
    assert.equal(preview.freezes, attacker === 'frostling')
    assert(E.fight(s, w, p, u, target))
    assert.equal(health - u.hp, preview.taken)
    assert.equal(enemyHealth - target.hp, preview.dealt)
    assert.equal(w.units.includes(u), preview.taken < health)
    assert.equal(w.units.includes(target), preview.dealt < enemyHealth)
    assert.equal(!!E.combatPreview(s, w, p, u, target), u.hp > 0 && target.hp > 0)
    assert(!E.fight(s, w, p, u, target))
  }
})

test('distant previews close to attack range without granting an order or moving either unit', () => {
  for (const type of ['guard', 'archer']) {
    const { s, w, p, u, at, rival } = arena()
    u.type = type
    const enemy = E.recruit(s, w, rival, at(5, 0), 'guard', true)
    const before = E.serialize(s)
    const preview = E.combatPreview(s, w, p, u, enemy)
    assert(preview.dealt > 0)
    assert.equal(preview.taken > 0, type === 'guard')
    assert.deepEqual(E.targets(w, p, u), [])
    assert(!E.fight(s, w, p, u, enemy))
    assert.equal(E.serialize(s), before)

    u.tile = at(5 - E.range(u), 0).i
    assert.deepEqual(E.combatPreview(s, w, p, u, enemy), preview)
    assert(E.rest(s, w, p, u))
    const spent = E.serialize(s)
    assert.deepEqual(E.combatPreview(s, w, p, u, enemy), preview)
    assert(!E.fight(s, w, p, u, enemy))
    assert.equal(E.serialize(s), spent)
  }
})

test('previews require a friendly combat unit and a visible hostile opponent on the board', () => {
  const { s, w, p, u, at, rival } = arena()
  const spy = E.recruit(s, w, rival, at(4, 0), 'spy', true)
  const preview = () => E.combatPreview(s, w, p, u, spy)
  assert.equal(preview(), null)
  spy.exposed = 1
  assert(preview())
  at(4, 0).seen = false
  assert.equal(preview(), null)
  at(4, 0).seen = true
  assert.equal(E.combatPreview(s, w, p, u, u), null)
  assert.equal(E.combatPreview(s, w, p, spy, u), null)
  assert.equal(E.combatPreview(s, w, p, u, { ...spy }), null)
  p.peace = [rival.id]
  assert.equal(preview(), null)
  p.peace = []
  u.boat = 'raft'
  assert.equal(preview(), null)
})

test('ordinary units reveal only their immediate neighbors, including at the edge of the opening view', () => {
  const { s, w, p, u, home, site } = arena()
  for (const t of w.tiles) t.seen = false
  E.survey(s, w, home, E.openingSight)
  u.tile = home.i
  const start = new Set(w.tiles.filter((t) => t.seen))
  assert.equal(start.size, 25)
  assert(E.move(s, w, p, u, E.at(w, 1, 0)))
  assert.deepEqual(new Set(w.tiles.filter((t) => t.seen)), start)
  u.moved = false
  assert(E.move(s, w, p, u, site))
  const revealed = w.tiles.filter((t) => t.seen && !start.has(t))
  assert.equal(revealed.length, 3)
  assert(revealed.every((t) => t.q === 3 && Math.abs(t.r) <= 1))
  assert([...start].every((t) => t.seen))
})

test('sight follows the unit or the current hull and never stacks with late technology', () => {
  for (const [type, boat, radius] of [
    ['guard', null, 1],
    ['spy', null, 2],
    ['spy', 'raft', 2],
    ['rider', null, 1],
    ['colossus', null, 1],
    ['archer', null, 1],
    ['drone', null, 2],
    ['plane', null, 2],
    ['wasp', null, 2],
    ['sprite', null, 2],
    ['scout', null, 2],
    ['guard', 'raft', 1],
    ['guard', 'rammer', 1],
    ['guard', 'battleship', 1],
    ['guard', 'skiff', 2],
    ['scout', 'raft', 1],
  ]) {
    const { s, w, p, u, site, at } = arena()
    site.site = null
    p.tech.push('optics', 'radar')
    for (const t of w.tiles) t.seen = false
    Object.assign(u, { type, boat })
    const src = at(1, 0)
    src.seen = site.seen = true
    if (boat) site.type = src.type = 'water'
    assert(E.move(s, w, p, u, site), type + ' ' + boat)
    assert.deepEqual(
      w.tiles.filter((t) => t.seen).map((t) => t.i),
      w.tiles.filter((t) => E.distance(t, site) <= radius).map((t) => t.i),
      type + ' ' + boat,
    )
  }
})

test('Scout ship refits reveal two rings, and neither scouts nor Radar detect spies', () => {
  const { s, w, p, u, rival, at } = arena()
  const src = w.tiles[u.tile]
  src.type = 'water'
  u.boat = 'raft'
  p.gold = 50
  p.tech.push('boatcraft')
  for (const t of w.tiles) t.seen = false
  E.survey(s, w, src, 1)
  assert(E.upgradeBoat(s, w, p, u, 'skiff'))
  assert.equal(w.tiles.filter((t) => t.seen).length, 25)
  const spy = E.recruit(s, w, rival, at(3, 0), 'spy', true)
  assert(!E.canSeeUnit(w, p, spy))
  const steps = expeditionSteps(p)
  const attack = E.attackValue(p, u)
  p.tech.push('radar', 'optics')
  assert.equal(E.attackValue(p, u), attack + 2)
  assert.equal(expeditionSteps(p), steps + 3)
  assert(!E.canSeeUnit(w, p, spy))
  u.boat = 'rammer'
  assert(!E.canSeeUnit(w, p, spy))
  delete u.boat
  u.type = 'plane'
  assert(!E.canSeeUnit(w, p, spy))
  spy.tile = at(4, 0).i
  assert(!E.canSeeUnit(w, p, spy))
})

test('all eight moves face down-left or down-right and vertical steps preserve the last side', () => {
  const { s, w, p, u, home, at } = arena()
  const directions = [
    [1, -1],
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
  ]
  const expected = [1, 1, 1, 3, 3, 3, 3, 1]
  for (const [i, [q, r]] of directions.entries()) {
    u.tile = home.i
    u.moved = false
    assert(E.move(s, w, p, u, at(q, r)))
    assert.equal(u.facing, expected[i])
    assert.equal(E.restore(E.serialize(s)).worlds[0].units[0].facing, expected[i])
    assert(!E.move(s, w, p, u, home))
    assert.equal(u.facing, expected[i])
  }
  u.type = 'rider'
  u.tile = home.i
  u.moved = false
  at(1, 0).type = at(1, -1).type = 'water'
  const journeys = { world: w, paths: new Map() }
  assert(E.move(s, w, p, u, at(2, 0), journeys))
  assert.deepEqual(
    journeys.paths.get(u).map((t) => t.i),
    [home.i, at(1, 1).i, at(2, 0).i],
  )
  assert.equal(u.facing, 1)
  u.moved = false
  u.tile = home.i
  assert(E.move(s, w, p, u, at(2, 0)))
  assert.equal(u.facing, 1)
})

test('the cloud edge follows every visible side at its actual grass, sea or peak height', () => {
  const { w, at } = arena()
  const t = at(0, 0)
  t.seen = false
  const corners = [
    [0, -32],
    [50, 0],
    [0, 32],
    [-50, 0],
  ]
  const neighbors = [at(0, -1), at(1, 0), at(0, 1), at(-1, 0)]
  for (const colors of [
    ['peak', 'water', 'forest', 'plain'],
    ['water', 'plain', 'peak', 'water'],
  ]) {
    neighbors.forEach((n, i) => (n.type = colors[i]))
    const rim = fogRim(w, t)
    for (const [i, n] of neighbors.entries()) {
      assert.deepEqual(
        rim[i],
        [corners[i], corners[(i + 1) % 4]].map(([x, y]) => [x, y - elevation(n)]),
      )
    }
  }
  // Two fog tiles share their sloping side when only a diagonal neighbor is visible.
  for (const n of w.tiles) n.seen = false
  at(1, -1).seen = true
  const globalSide = (n, i) => fogRim(w, n)[i].map(([x, y]) => [x + pos(n)[0], y + pos(n)[1]])
  assert.deepEqual(globalSide(t, 1), globalSide(at(1, 0), 3).reverse())
})

test('combat turns both the attacker and the counterattacker, and older saves get a diagonal stance', () => {
  const { s, w, p, u, rival, at } = arena()
  const enemy = E.recruit(s, w, rival, at(1, -1), 'guard', true)
  assert(E.combatPreview(s, w, p, u, enemy).taken > 0)
  assert(E.fight(s, w, p, u, enemy))
  assert.equal(u.facing, 1)
  assert.equal(enemy.facing, 3)
  for (const old of [0, 1, 2, 3, 4, 5, 6, 7]) {
    u.facing = enemy.facing = old
    const saved = E.restore(E.serialize(s)).worlds[0].units
    assert(saved.every((v) => [1, 3].includes(v.facing)))
  }
  delete u.facing
  delete enemy.facing
  const restored = E.restore(E.serialize(s)).worlds[0].units
  assert.deepEqual(
    restored.map((q) => q.facing),
    [1, 3],
  )
})

test('all map pieces project finite geometry and turn with their heading', () => {
  let trace
  function record(...args) {
    for (let x of args.flat(2)) if (typeof x === 'number') assert(Number.isFinite(x))
    trace.push(args)
  }
  const tools = { poly: record, line: record, disk: record, facet: record, seal: record, tint: (col) => col }
  function shapes(f, type) {
    const frames = new Set()
    for (let i = 0; i < 8; i++) {
      trace = []
      miniature(tools, f, type, i, 32 / 50)
      assert(trace.length > 0)
      frames.add(JSON.stringify(trace))
    }
    assert.equal(frames.size, 8, f.name + ' ' + type)
    return frames.values().next().value
  }
  const roster = [...Object.keys(troops), ...Object.keys(boats)]
  const silhouettes = new Set(roster.map((type) => shapes(tribes[0], type)))
  assert.equal(silhouettes.size, roster.length)
  for (const tribe of tribes.filter((t) => !t.trait)) shapes(tribe, 'guard')
})
