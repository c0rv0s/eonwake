import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tribes, troops, airborne, assignLiveries } from '../Game/content.mjs'
import { isCoast } from '../Game/economy.mjs'
import * as E from '../Game/engine.mjs'

// A strip of coastal water separates the starting city from a single village.
function coast(tribe = 50, owner = 0) {
  const s = E.newGame({ tribe, diameter: 10, size: 'hearth', locals: 2, seed: 342 })
  const w = s.worlds[0],
    p = s.players[owner]
  w.units = []
  for (const t of w.tiles)
    Object.assign(t, { type: 'water', seen: true, res: null, work: null, city: null, site: null })
  const [city, port, sea, shore] = [-2, -1, 0, 1].map((x) => E.at(w, x, 0))
  E.capital(w, p, city, 'Cliff')
  Object.assign(shore, { type: 'plain', site: 'village' })
  const u = E.recruit(s, w, p, city, 'guard', true)
  return { s, w, p, city, port, sea, shore, u }
}
test('Sailing alone never puts troops on water, even Tidecallers, robots and fast riders', () => {
  for (const tribe of [0, 50, 54, 94]) {
    const { s, w, p, port, city, u } = coast(tribe)
    p.tech.push('sailing', 'rail')
    for (const type of Object.keys(troops)) {
      u.type = type
      assert.equal(E.moves(w, p, u).includes(port), airborne(u), type)
      if (!airborne(u)) {
        assert.equal(E.move(s, w, p, u, port), false)
        assert.equal(u.tile, city.i)
      }
    }
  }
})
test('Entry requires a vacant, functioning, friendly harbor and the Sailing technology', () => {
  const { s, w, p, city, port, u } = coast()
  assert.ok(E.develop(s, w, p, port, 'port'))
  const legal = () => E.moves(w, p, u).includes(port)
  assert.ok(legal())
  const old = p.tech
  p.tech = []
  assert.ok(!legal())
  p.tech = old
  city.city.offline = 1
  assert.ok(!legal())
  city.city.offline = 0
  city.city.owner = 1
  assert.ok(!legal())
  city.city.owner = 0
  const other = E.recruit(s, w, p, port, 'guard')
  assert.ok(!legal())
  w.units = w.units.filter((v) => v !== other)
  assert.ok(legal())
  assert.ok(!E.enters(p, { type: 'colossus' }, port))
})
test('Boarding and landing each end movement, and a saved sea crossing resumes in a boat', () => {
  const { s, w, p, port, sea, shore, u } = coast()
  u.type = 'rider'
  assert.ok(E.develop(s, w, p, port, 'port'))
  assert.ok(E.claimReward(s, 'workshop'))
  assert.deepEqual(
    E.moves(w, p, u).map((t) => t.i),
    [port.i],
  )
  assert.ok(E.move(s, w, p, u, port))
  assert.ok(!E.move(s, w, p, u, sea))
  u.moved = false
  assert.ok(E.move(s, w, p, u, sea))
  const copy = E.restore(E.serialize(s)),
    map = copy.worlds[0],
    player = copy.players[0],
    rider = map.units[0]
  rider.moved = false
  const land = map.tiles[shore.i],
    back = E.at(map, 2, 0)
  // With continuous land there is no route around the village by boat.
  for (const t of map.tiles) if (t.q >= shore.q) t.type = 'plain'
  map.tiles[shore.i].site = null
  assert.ok(!E.moves(map, player, rider).includes(back))
  land.site = 'village'
  assert.ok(E.move(copy, map, player, rider, land))
  assert(!land.city)
  assert(!E.capture(copy, map, player, rider))
  E.capital(map, copy.players[1], E.at(map, 4, 4), 'Remote')
  E.endTurn(copy)
  assert(E.capture(copy, map, player, rider))
  assert.equal(land.city.owner, 0)
  E.endTurn(copy)
  assert(!rider.acted && !rider.moved)
  assert.ok(!E.move(copy, map, player, rider, map.tiles[sea.i]))
})
test('Automated orders take the harbor route in the correct direction for either player', () => {
  for (let owner of [0, 1]) {
    const { s, w, p, city, port, sea, shore, u } = coast(50, owner)
    p.tech = ['sailing']
    E.autoWorld(s, w, p)
    assert.equal(u.tile, city.i)
    assert.ok(E.develop(s, w, p, port, 'port'))
    E.autoWorld(s, w, p)
    assert.equal(u.tile, port.i)
    u.moved = false
    E.autoWorld(s, w, p)
    assert.equal(E.distance(w.tiles[u.tile], shore), 1)
    assert.equal(w.tiles[u.tile].q, sea.q)
    u.moved = false
    E.autoWorld(s, w, p)
    assert.equal(u.tile, shore.i)
    if (!owner) assert(E.claimReward(s, 'workshop'))
    assert(!shore.city)
    assert(!E.canCapture(w, p, u))
    E.capital(w, s.players[1 - owner], E.at(w, 4, 4), 'Remote')
    E.endTurn(s)
    if (!owner) E.autoWorld(s, w, p)
    assert.equal(shore.city.owner, p.id)
    assert(u.acted && u.moved)
  }
})
test('Each tribe has a distinct color and a crest for its tradition', () => {
  assert.equal(new Set(tribes.map((t) => t.color)).size, 100)
  for (const t of tribes) {
    for (const c of [t.color, t.dark, t.trim]) assert.match(c, /^#[0-9a-f]{6}$/)
    assert.equal(t.trait, t.id % 10)
  }
})

test('near-matching teal rivals get contrasting colors in new and existing campaigns', () => {
  const s = E.newGame({ size: 'hearth', seed: 102, locals: 2, tribe: 0 })
  const [player, rival] = s.players
  assert.equal(rival.tribe, 66)
  assert.equal(E.faction(player).color, tribes[0].color)
  const color = E.faction(rival).color
  assert(parseInt(color.slice(1, 3), 16) > 200)
  assert.notEqual(E.faction(rival).dark, tribes[66].dark)
  assert.equal(E.faction(rival).trim, tribes[66].trim)
  const saved = E.serialize(s)
  delete rival.livery
  assert.equal(E.serialize(E.restore(E.serialize(s))), saved)
  assert.equal(E.serialize(E.restore(saved)), saved)
})

test('a full galaxy keeps distinct colors and an existing player livery', () => {
  const players = tribes.map(({ id }) => ({ id, tribe: id, home: Math.floor(id / 4) }))
  players[0].livery = { color: '#43cfce', dark: '#127e91' }
  assignLiveries(players)
  const colors = players.map((p) => E.faction(p).color)
  assert.equal(colors[0], '#43cfce')
  assert.equal(new Set(colors).size, 100)
  assignLiveries(players)
  assert.deepEqual(players.map((p) => E.faction(p).color), colors)
})

test('a fast land unit follows the route around a water tile instead of jumping over it', () => {
  const { s, w, p, city, port, sea, u } = coast(0)
  const detour = E.at(w, -1, 1)
  detour.type = 'plain'
  sea.type = 'plain'
  u.type = 'rider'
  const journeys = { world: w, paths: new Map() }
  assert.ok(E.move(s, w, p, u, sea, journeys))
  assert.deepEqual(journeys.paths.get(u), [city, detour, sea])
  assert.equal(port.type, 'water')
})

test('only water touching land supports harbors, even with Navigation and expanded borders', () => {
  const { s, w, p, city, port, sea, shore } = coast()
  p.tech.push('navigation')
  city.city.bonuses.push('borders')
  sea.claim = city.i
  Object.assign(shore, { type: 'water', site: null })
  assert(isCoast(w, port))
  assert(isCoast(w, E.at(w, -1, 1)))
  assert(!isCoast(w, sea))
  const gold = p.gold
  assert(!E.canDevelop(w, p, sea, 'port'))
  assert(!E.develop(s, w, p, sea, 'port'))
  assert.equal(p.gold, gold)
  Object.assign(shore, { type: 'bridge', bridge: 'q' })
  assert(!isCoast(w, sea))
  delete shore.bridge
  shore.type = 'plain'
  assert(isCoast(w, sea))
  assert(E.develop(s, w, p, sea, 'port'))
})

test('Navigation opens ocean to every hull without restricting coastal movement or flight', () => {
  for (const boat of ['raft', 'skiff', 'rammer', 'battleship']) {
    const { s, w, p, u, port, sea, shore } = coast()
    Object.assign(shore, { type: 'water', site: null })
    Object.assign(u, { tile: port.i, boat })
    p.tech.push('boatcraft', 'trade', 'ramming', 'shipyards')
    p.gold = 100
    assert(E.moves(w, p, u).includes(E.at(w, -1, 1)))
    assert(!E.moves(w, p, u).includes(sea))
    assert(!E.move(s, w, p, u, sea))
    assert(E.enters(p, { type: 'plane' }, sea, w, port))
    assert(!E.research(s, p, 'navigation'))
    p.tech.push('optics')
    assert(E.research(s, p, 'navigation'))
    assert(E.move(s, w, p, u, sea))
  }
})

test('frozen coast and ocean form one walkable path until thawed', () => {
  const { s, w, p, u, port, sea, shore } = coast()
  Object.assign(shore, { type: 'water', site: null })
  port.type = sea.type = 'ice'
  u.type = 'rider'
  assert(E.move(s, w, p, u, sea))
  assert(!u.boat)
  u.moved = false
  assert(E.move(s, w, p, u, port))
  sea.type = 'water'
  assert(!isCoast(w, sea))
  assert(!E.enters(p, { type: 'guard', boat: 'raft' }, sea, w, shore))
})
