import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { boats, troops } from '../Game/content.mjs'
import { borderGeometry } from '../Game/art.mjs'
import { scoutFrames, watchSurface } from '../Game/playback.mjs'

function board(type = 'guard', seed = 127) {
  const s = E.newGame({ size: 'hearth', locals: 2, seed, diameter: 24, tribe: 0 })
  const w = s.worlds[0],
    [p, rival] = s.players
  const at = (q, r = 0) => E.at(w, q, r)
  for (const t of w.tiles)
    Object.assign(t, { type: 'plain', city: null, site: null, res: null, work: null, seen: true })
  w.units = []
  const home = at(0)
  E.capital(w, p, home, 'Haven')
  E.capital(w, rival, at(-10, 10), 'Ridge')
  p.gold = 100
  rival.gold = 0
  rival.power = 8
  const u = E.recruit(s, w, p, home, type, true)
  const foe = (q, r = 0, hp = 1, kind = 'guard') => {
    const a = E.recruit(s, w, rival, at(q, r), kind, true)
    a.hp = hp
    return a
  }
  return { s, w, p, rival, at, u, home, foe }
}

test('roads coexist with improvements, respect borders and survive reload', () => {
  const { s, w, p, rival, u, at, home } = board()
  assert(!E.buildRoad(s, w, p, at(1)))
  p.tech.push('riding')
  at(1).res = 'wheat'
  assert(E.develop(s, w, p, at(1), 'farm'))
  const balance = p.gold
  const population = home.city.pop
  assert(E.buildRoad(s, w, p, at(1)))
  assert.equal(at(1).work, 'farm')
  assert.equal(home.city.pop, population)
  assert(!E.buildRoad(s, w, p, at(1)))
  assert(!E.buildRoad(s, w, p, home))
  assert(!E.influence(w, at(2)))
  assert(E.selectableTile(s, w, p, at(2)))
  assert(E.buildRoad(s, w, p, at(2)))
  assert.equal(p.gold, balance - 2 * E.roadPrice)
  assert(E.moves(w, p, u).includes(at(2)))
  const copy = E.restore(E.serialize(s))
  assert(E.moves(copy.worlds[0], copy.players[0], copy.worlds[0].units[0]).some((t) => t.i === at(2).i))
  E.capital(w, rival, at(3), 'Outpost')
  assert(!E.roadAccess(w, p, at(2)))
  assert(E.moves(w, p, u).includes(at(2)))
  assert(E.roadAccess(w, rival, at(2)))
  assert(!E.buildRoad(s, w, p, at(4)))
  at(3).city.owner = p.id
  assert(E.moves(w, p, u).includes(at(2)))
  at(4).seen = false
  at(5).type = 'water'
  assert(!E.buildRoad(s, w, p, at(4)))
  assert(!E.buildRoad(s, w, p, at(5)))
  p.gold = 1
  assert(!E.buildRoad(s, w, p, at(6)))
  assert.equal(p.gold, 1)
})

test('mixed road routes take the cheapest path, with legal turns and no skipped obstacles', () => {
  const { s, w, p, u, at, foe } = board('rider')
  p.tech.push('riding')
  // A three-step detour costs less than two ordinary steps through (1, 0).
  const trail = [at(0, 1), at(1, 2), at(2, 1), at(3), at(4), at(5)]
  for (const t of trail) assert(E.buildRoad(s, w, p, t))
  const previous = new Map()
  const options = E.moves(w, p, u, previous)
  assert(options.includes(at(5)))
  assert(!options.includes(at(6)))
  assert(options.includes(at(4, 1)))
  assert(options.includes(at(5, 1)))
  assert.equal(previous.get(at(3)), at(2, 1))
  const blocker = foe(1, 2)
  assert(!E.moves(w, p, u).includes(at(5)))
  blocker.owner = p.id
  assert(E.moves(w, p, u).includes(at(5)))
  assert(!E.moves(w, p, u).includes(at(1, 2)))
  const paths = new Map()
  assert(E.move(s, w, p, u, at(5), { world: w, paths }))
  assert.deepEqual(paths.get(u).slice(1), trail)
})

test('all units can leave a friendly road at double speed but cannot chain hostile roads', () => {
  const { w, u, at, p, rival } = board('rider')
  for (let i = 1; i <= 8; i++) at(i).road = true
  assert(E.moves(w, p, u).includes(at(6)))
  assert(!E.moves(w, p, u).includes(at(7)))
  u.type = 'plane'
  assert(E.moves(w, p, u).includes(at(6)))
  u.type = 'guard'
  E.capital(w, rival, at(2, 1), 'Enemy')
  assert(E.moves(w, p, u).includes(at(2)))
  u.tile = at(3).i
  assert(!E.moves(w, p, u).includes(at(5)))
})

test('melee advance reveals the new position but never captures in the same turn', () => {
  const { s, w, p, u, at, foe } = board()
  at(1).site = 'village'
  const b = foe(1)
  for (const t of w.tiles) t.seen = t.q <= 1
  assert(E.fight(s, w, p, u, b))
  assert.equal(E.unitAt(w, at(1)), u)
  assert(at(2, 1).seen && !at(3).seen)
  assert(!E.capture(s, w, p, u))
  E.endTurn(s)
  assert(E.capture(s, w, p, u))
})

test('ranged attacks and impassable terrain prevent advances, while rammers can take sea tiles', () => {
  for (const [type, ground, boat, advances] of [
    ['archer', 'plain', null, false],
    ['guard', 'peak', null, false],
    ['guard', 'water', null, false],
    ['sword', 'plain', null, true],
    ['guard', 'water', 'rammer', true],
    ['rider', 'water', 'skiff', false],
  ]) {
    const { s, w, p, u, at, foe, home } = board(type)
    const b = foe(1)
    at(1).type = ground
    if (boat) {
      u.boat = boat
      delete home.city
      home.type = 'water'
    }
    if (ground === 'water') b.boat = 'raft'
    assert(E.fight(s, w, p, u, b))
    assert.equal(u.tile, advances ? at(1).i : home.i)
    assert(!u.followUp)
  }
})

test('a surviving Horseman can move once after a hit or kill but cannot attack or heal again', () => {
  for (const hp of [1, 12]) {
    const { s, w, p, u, at, foe, home } = board('rider')
    const b = foe(3, 0, hp)
    const second = foe(3, 1)
    assert(E.move(s, w, p, u, at(2)))
    assert(E.fight(s, w, p, u, b))
    assert.equal(u.tile, at(hp === 1 ? 3 : 2).i)
    assert(E.awaitingMove(p, u))
    assert(!E.fight(s, w, p, u, second))
    const copy = E.restore(E.serialize(s))
    const a = copy.worlds[0].units[0]
    assert(E.moves(copy.worlds[0], copy.players[0], a).some((t) => t.i === home.i))
    const health = a.hp
    assert(E.rest(copy, copy.worlds[0], copy.players[0], a))
    assert.equal(a.hp, health)
    assert(!a.followUp)
    assert(E.move(s, w, p, u, home))
    assert(!E.moves(w, p, u).length && !E.targets(w, p, u).length)
    assert(!E.awaitingMove(p, u))
  }
  const { s, w, p, u, foe } = board('rider')
  u.hp = 1
  assert(E.fight(s, w, p, u, foe(1, 0, 17, 'sword')))
  assert(!w.units.includes(u) && !E.awaitingMove(p, u))
})

test('a Knight can chain past the veteran limit into newly revealed enemies until the first survivor', () => {
  const { s, w, p, u, at, foe } = board('knight')
  const line = Array.from({ length: 9 }, (_, i) => foe(i + 1))
  const survivor = foe(10, 0, 40, 'colossus')
  for (const t of w.tiles) t.seen = t.q <= 1
  for (const [i, b] of line.entries()) {
    assert.deepEqual(E.targets(w, p, u), [b])
    assert(E.fight(s, w, p, u, b))
    assert.equal(u.tile, at(i + 1).i)
    assert.equal(u.followUp, 'chain')
    assert(!E.moves(w, p, u).length)
  }
  assert.equal(u.kills, 9)
  assert(E.fight(s, w, p, u, survivor))
  assert(survivor.hp > 0 && survivor.hp < 40)
  assert(u.acted && !u.followUp && !E.fight(s, w, p, u, survivor))
  assert.equal(u.tile, at(9).i)
})

test('computer Knights advance and replay attacks in order without an extra movement', () => {
  const { s, w, rival, at, p } = board()
  w.units = []
  E.recruit(s, w, p, at(1), 'guard', true).hp = 1
  E.recruit(s, w, p, at(2), 'guard', true).hp = 1
  const knight = E.recruit(s, w, rival, at(3), 'knight', true)
  knight.moved = true
  const log = watchSurface(s, w)
  log.start(rival)
  E.autoWorld(s, w, rival, false, log)
  assert.equal(knight.tile, at(1).i)
  assert.deepEqual(
    log.frames.map((f) => [f.kind, f.from.i, f.to.i, f.advance]),
    [
      ['attack', at(3).i, at(2).i, true],
      ['attack', at(2).i, at(1).i, true],
    ],
  )
  assert(knight.acted && !knight.followUp)
})

test('base protection is positive and terrain, walls and technology add the shield bonus', () => {
  for (const [type, v] of Object.entries(troops)) assert(v[9] >= 1, type)
  for (const hull of Object.values(boats)) assert(hull.armor >= 1)
  const { p, home, at } = board()
  for (const type of ['guard', 'spear', 'sword', 'infantry']) {
    const a = { type }
    assert(Math.abs(E.attackValue(p, a) - E.defenseValue(p, a)) <= 2)
    assert.equal(E.defenseBonus(p, a, at(1)), 0)
    assert.equal(E.defenseBonus(p, a, { type: 'forest' }), 1)
    home.city.bonuses = ['wall']
    assert.equal(E.defenseBonus(p, a, home), 4)
    assert.equal(E.defenseValue(p, a, home), E.defenseValue(p, a) + 4)
  }
  assert.equal(E.defenseBonus(p, { type: 'plane' }, home), 0)
  p.tech.push('sonar')
  assert.equal(E.defenseBonus(p, { type: 'spear', boat: 'raft' }, at(0)), 1)
})

test('new units reveal their full view instantly and enemy arrivals never expose fog', () => {
  const { s, w, p, rival, at } = board()
  for (const t of w.tiles) t.seen = false
  E.recruit(s, w, rival, at(8), 'plane')
  assert(!w.tiles.some((t) => t.seen))
  for (const [q, type, ground, radius] of [
    [-8, 'guard', 'plain', 1],
    [0, 'golem', 'peak', 2],
    [8, 'sprite', 'plain', 2],
  ]) {
    const spot = at(q, 4)
    spot.type = ground
    E.recruit(s, w, p, spot, type)
    for (const t of w.tiles.filter((a) => Math.abs(a.q - q) < 4))
      assert.equal(t.seen, E.distance(t, spot) <= radius)
  }
})

test('a mountain gives two rings on arrival without stacking on other vision bonuses', () => {
  const { s, w, p, u, at } = board()
  for (const t of w.tiles) t.seen = false
  p.tech.push('mining')
  at(1).type = 'peak'
  at(0).seen = at(1).seen = true
  assert(E.move(s, w, p, u, at(1)))
  assert.equal(w.tiles.filter((t) => t.seen).length, 25)
  assert(at(3, -2).seen && !at(4).seen)
})

test('expeditions bend toward unexplored land, repeat on undo and reveal mountains in sync with playback', () => {
  const runs = []
  for (const seed of [235, 235, 188]) {
    const { s, w, p, home } = board('guard', seed)
    for (const t of w.tiles) t.seen = E.distance(t, home) <= 2
    p.tech.push('mining')
    for (const v of E.around(w, home)) v.type = 'peak'
    const seen = w.tiles.map((t) => t.seen)
    E.grow(s, w, home, 2)
    const { route } = E.claimReward(s, 'explorer')
    assert.equal(route.length, 16)
    const directions = route.map((v, i) => v - (route[i - 1] ?? home.i))
    assert(new Set(directions).size >= 3)
    assert(new Set(route).size > 12)
    const frames = scoutFrames(s, w, home, route, seen)
    for (const frame of frames) {
      const [a, b] = frame.path
      assert.equal(E.distance(a, b), 1)
      for (const t of w.tiles) if (E.distance(t, b) <= (b.type === 'peak' ? 2 : 1)) seen[t.i] = true
      assert.deepEqual(
        frame.after.worlds[0].tiles.map((t) => t.seen),
        seen,
      )
    }
    assert.deepEqual(
      w.tiles.map((t) => t.seen),
      seen,
    )
    runs.push(route)
  }
  assert.deepEqual(runs[0], runs[1])
  assert.notDeepEqual(runs[0], runs[2])
})

test('a half-hidden enemy territory has open ends at the fog and keeps its real boundary', () => {
  const { w, rival, at } = board()
  E.capital(w, rival, at(5), 'Outpost')
  for (const t of w.tiles) t.seen = t.q <= 5
  const dom = w.tiles.map((t) => (t.seen && E.influence(w, t)?.city.owner === 1 ? { owner: 1 } : null))
  const group = borderGeometry(w.tiles, w, dom).get(1)
  // Exclude the original rival capital.
  const frontier = borderGeometry(
    w.tiles.filter((t) => t.q >= 4),
    w,
    dom,
  ).get(1)
  assert.equal(frontier.edges.length, 7)
  assert.equal([...frontier.vertices.values()].filter((v) => v.n === 1).length, 2)
  assert.equal(group.edges.length, 19)
  for (const t of w.tiles) t.seen = t.q <= 6
  const all = w.tiles.map((t) => (t.seen && E.influence(w, t)?.city.owner === 1 ? { owner: 1 } : null))
  assert.equal(
    borderGeometry(
      w.tiles.filter((t) => t.q >= 4),
      w,
      all,
    ).get(1).edges.length,
    12,
  )
})

test('entering hostile control stops a road march, without trapping a withdrawing unit', () => {
  const { w, p, u, at, foe, rival } = board('rider')
  for (let i = 1; i <= 6; i++) at(i).road = true
  const guard = foe(2, 1)
  const options = E.moves(w, p, u)
  assert(options.includes(at(1)))
  assert(!options.includes(at(4)))
  assert(!options.includes(at(6)))
  u.tile = at(1).i
  assert(E.moves(w, p, u).includes(at(-1)))
  u.tile = at(0).i
  p.peace = [rival.id]
  assert(E.moves(w, p, u).includes(at(6)))
  delete p.peace
  guard.frozen = 1
  assert(E.moves(w, p, u).includes(at(6)))
})

test('aircraft and spies ignore zones and hidden spies never give away their location', () => {
  const { w, p, u, at, foe } = board('spy')
  const blocker = foe(1, 1)
  const unseen = foe(2, -1, 1, 'spy')
  assert(E.moves(w, p, u).includes(at(2)))
  u.type = 'plane'
  assert(E.moves(w, p, u).includes(at(2)))
  u.type = 'rider'
  for (let i = 1; i <= 6; i++) at(i).road = true
  assert(!E.moves(w, p, u).includes(at(6)))
  blocker.type = 'spy'
  assert(E.moves(w, p, u).includes(at(6)))
  assert(!unseen.exposed)
})

test('the third ground kill unlocks one free Veteran action on the next owner turn', () => {
  const { s, w, p, u, foe, rival } = board('knight')
  const army = Array.from({ length: 4 }, (_, i) => foe(i + 1))
  u.hp = 8
  const max = u.max
  for (const [i, enemy] of army.entries()) {
    assert(E.fight(s, w, p, u, enemy))
    assert.equal(u.kills, i + 1)
    assert.equal(u.hp, 8)
    assert.equal(u.max, max)
    assert(!E.promote(s, w, p, u))
    assert.equal(u.promotion, i < 2 ? undefined : 'pending')
  }
  rival.alive = false
  const copy = E.restore(E.serialize(s))
  const a = copy.worlds[0],
    q = copy.players[0],
    knight = a.units.find((v) => v.id === u.id)
  assert(!E.canPromote(a, q, knight))
  E.endTurn(copy)
  assert(E.canPromote(a, q, knight))
  const fresh = E.restore(E.serialize(copy))
  const k = fresh.worlds[0].units.find((v) => v.id === u.id)
  assert(E.promote(fresh, fresh.worlds[0], fresh.players[0], k))
  assert(!k.acted && !k.moved)
  assert(E.move(copy, a, q, knight, E.at(a, 5, 0)))
  const victim = E.recruit(copy, a, copy.players[1], E.at(a, 6, 0), 'guard', true)
  victim.hp = 1
  assert(E.fight(copy, a, q, knight, victim))
  assert(knight.moved && knight.acted)
  assert(E.promote(copy, a, q, knight))
  assert.equal(knight.max, max + 5)
  assert.equal(knight.hp, max + 5)
  assert(knight.acted && knight.moved && knight.veteran)
  assert(!E.promote(copy, a, q, knight))
  E.endTurn(copy)
  assert(!E.canPromote(a, q, knight))
})
test('elite guardians, aircraft, spies and embarked units are excluded even with prior kills', () => {
  for (const type of [
    'plane',
    'drone',
    'spy',
    'colossus',
    'wyrm',
    'leviathan',
    'titan',
    'queen',
    'ancient',
    'guard',
  ]) {
    const { s, w, p, u } = board(type)
    if (type === 'guard') u.boat = 'rammer'
    Object.assign(u, { kills: 3, promotion: 'ready' })
    assert(!E.promote(s, w, p, u), type)
  }
})
test('a defensive kill queues promotion until the defending tribe next acts', () => {
  const { s, w, p, u, foe } = board('sword')
  u.kills = 2
  const attacker = foe(1)
  assert(E.fight(s, w, s.players[1], attacker, u))
  assert.equal(u.kills, 3)
  assert.equal(u.promotion, 'pending')
  assert(!E.promote(s, w, p, u))
  E.endTurn(s)
  assert(E.canPromote(w, p, u))
})
