import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'

function setup() {
  const s = E.newGame({ seed: 93, era: 'orbit', locals: 2, size: 'cluster' })
  const [p, b] = s.players
  const [home, moon] = s.worlds
  const [city] = E.cities(home, p.id)
  const [rival] = E.cities(home, b.id)
  p.gold = b.gold = 200
  return { s, p, b, home, moon, city, rival }
}
function spawn(s, p, worldId = 0) {
  assert.ok(E.launch(s, p, s.worlds[worldId].star, true, worldId))
  return s.fleets.at(-1)
}

test('orbital slots form two connected rings, two routes, and a real travel delay', () => {
  const { s, p, home, moon } = setup()
  const map = E.orbitalMap(s, 0)
  assert.equal(map.nodes.length, 22)
  for (const node of map.nodes) {
    for (const j of node.links) assert.ok(map.nodes[j].links.includes(node.id))
    assert.ok(map.distances[node.id].every(Number.isFinite))
  }
  const f = spawn(s, p)
  assert.ok(E.canLand(s, p, f, home))
  assert.ok(!E.canLand(s, p, f, moon))
  assert.ok(!E.fly(s, p, f, 12))
  assert.ok(E.fly(s, p, f, 17))
  assert.ok(!E.fly(s, p, f, 18))
  assert.ok(!E.jump(s, p, f, s.stars[0].links[0]))
  assert.ok(!E.canLand(s, p, f, moon))
  f.moved = false
  assert.ok(E.fly(s, p, f, 12))
  assert.ok(E.canLand(s, p, f, moon))
  assert.ok(!E.canLand(s, p, f, home))
  assert.equal(E.serialize(E.restore(E.serialize(s))), E.serialize(s))
})

test('interceptions constrain landing and flight, and close-range combat draws retaliation', () => {
  const { s, p, b, home } = setup()
  const f = spawn(s, p),
    r = spawn(s, b)
  assert.equal(E.orbitDistance(s, f, r), 1)
  assert.ok(!E.fly(s, p, f, r.node))
  assert.ok(!E.canLand(s, p, f, home))
  assert.ok(E.duel(s, p, f, r))
  assert.ok(f.hp < f.max && r.hp < r.max)
  assert.ok(!E.duel(s, p, f, r))
  f.spent = false
  r.node = 2
  assert.ok(E.canLand(s, p, f, home))
  const hp = f.hp
  assert.ok(E.duel(s, p, f, r))
  assert.equal(hp, f.hp)
  r.node = 3
  f.spent = false
  assert.ok(!E.canDuel(s, p, f, r))
  assert.ok(!E.fly(s, p, f, 3))
  // A nearby enemy stops a two-link flight when the first link enters its zone.
  r.node = 16
  assert.ok(!E.canLand(s, p, f, home))
  r.node = 19
  f.node = 2
  assert.ok(E.canLand(s, p, f, home))
  const moves = E.orbitMoves(s, p, f).map((n) => n.id)
  assert.ok(moves.includes(1) && !moves.includes(0))
})

test('enemy fleets close the distance and fire from outside retaliation range', () => {
  const { s, p, b } = setup()
  for (const ai of s.players.slice(2)) ai.alive = false
  b.gold = 0
  const f = spawn(s, p),
    g = spawn(s, b)
  g.node = 12
  assert.equal(E.orbitDistance(s, f, g), 4)
  E.endTurn(s)
  assert.equal(E.orbitDistance(s, f, g), 2)
  assert.ok(f.hp < f.max)
  assert.equal(g.hp, g.max)
  assert.ok(g.moved && g.spent)
})

test('orbital research improves new hulls, all attacks, and the cost of open docks', () => {
  const { s, p } = setup()
  const first = spawn(s, p)
  const price = E.fleetPrice(p),
    power = E.shipPower(p),
    gold = p.gold
  p.tech.push('docks', 'carapace', 'gravity')
  assert.equal(E.shipPower(p), power + 3)
  assert.equal(E.fleetPrice(p), price - 10)
  assert.ok(!E.launch(s, p, 0, false, 1))
  assert.ok(E.launch(s, p, 0, false, 0))
  assert.equal(p.gold, gold - price + 10)
  assert.equal(s.fleets.at(-1).max, first.max + 10)
  while (s.fleets.length < 8) spawn(s, p)
  assert.ok(!E.launch(s, p, 0, false, 0))
  assert.equal(p.gold, gold - price + 10)
})

test('one fleet lands one cohort, resupply costs an action, and city capture changes access', () => {
  const { s, p, home, moon } = setup()
  const f = spawn(s, p)
  const landing = E.dropSites(moon, p)[0]
  assert.ok(!E.land(s, p, f, moon, landing))
  f.node = 12
  assert.ok(E.land(s, p, f, moon, landing))
  assert.equal(landing.city.owner, p.id)
  assert.equal(moon.units.length, 1)
  assert.equal(moon.units[0].type, 'robot')
  assert.equal(f.cargo, 0)
  assert.ok(f.spent && s.fleets.includes(f))
  assert.ok(!E.resupply(s, p, f, moon))
  f.spent = false
  assert.ok(!E.land(s, p, f, moon, E.dropSites(moon, p)[0]))
  assert.ok(!E.resupply(s, p, f, home))
  const before = p.gold
  assert.ok(E.resupply(s, p, f, moon))
  assert.equal(p.gold, before - 8)
  assert.ok(f.spent && f.cargo === 1)
  assert.ok(!E.land(s, p, f, moon, E.dropSites(moon, p)[0]))
  f.spent = false
  assert.ok(E.land(s, p, f, moon, E.dropSites(moon, p)[0]))
  assert.equal(moon.units.length, 2)
  f.spent = false
  landing.city.owner = 1
  assert.ok(!E.resupply(s, p, f, moon))
  p.tech.push('gates')
  f.node = 17
  assert.ok(E.resupply(s, p, f))
  assert.ok(f.spent)
})

test('jumps arrive in transit and do not allow an instant strike or drop', () => {
  const { s, p } = setup(),
    f = spawn(s, p)
  const id = s.stars[0].links[0]
  assert.ok(E.jump(s, p, f, id))
  assert.equal(E.orbitalMap(s, id).nodes[f.node].world, null)
  assert.ok(!E.orbitMoves(s, p, f).length)
  f.spent = false
  for (const wid of s.stars[id].worlds) {
    const w = s.worlds[wid]
    assert.ok(!E.canLand(s, p, f, w))
    assert.ok(!E.canStrike(s, p, f, w))
    assert.ok(w.tiles.every((t) => t.seen))
  }
})

test('hidden spies cannot be targeted and interrupt a drop without costing a troop', () => {
  const { s, p, b, moon } = setup()
  const f = spawn(s, p)
  f.node = 12
  const t = E.dropSites(moon, p)[0]
  const spy = E.recruit(s, moon, b, t, 'spy')
  assert.ok(E.dropSites(moon, p).includes(t))
  assert.ok(!E.canStrike(s, p, f, moon, t))
  assert.ok(E.land(s, p, f, moon, t))
  assert.ok(spy.exposed && !f.spent && f.cargo)
  assert.ok(!t.city && moon.units.length === 1)
  assert.ok(E.canStrike(s, p, f, moon, t))
  assert.ok(E.land(s, p, f, moon, E.dropSites(moon, p)[0]))
  assert.equal(f.cargo, 0)
})

test('orbital fire targets only hostile forces in the local ring and disrupts the city beneath', () => {
  const { s, p, b, home, city, rival } = setup()
  const f = spawn(s, p),
    g = spawn(s, b)
  const defender = E.unitAt(home, rival),
    before = defender.hp
  b.tech.push('lances')
  assert.ok(E.installDefense(s, b, home, rival, 'lances'))
  assert.ok(E.canFire(s, b, home, rival, f))
  f.node = 12
  assert.ok(!E.canFire(s, b, home, rival, f))
  assert.ok(!E.strike(s, p, f, home, rival))
  f.node = 0
  assert.ok(!E.strike(s, p, f, home, city))
  assert.ok(E.canStrike(s, p, f, home))
  assert.ok(E.strike(s, p, f, home, rival))
  assert.equal(defender.hp, before - 8)
  assert.equal(rival.city.offline, 2)
  assert.ok(!E.strike(s, p, f, home, rival))
  assert.ok(!E.canFire(s, b, home, rival, f))
  assert.ok(!E.launch(s, b, 0, true))
  rival.city.offline = 0
  rival.city.owner = p.id
  assert.ok(!E.canFire(s, b, home, rival, f))
  assert.ok(E.fire(s, p, home, rival, g))
  assert.ok(!E.fire(s, p, home, rival, g))
  assert.equal(g.hp, g.max - 8)
})

test('defenses have separate research, costs, reach and automatic drone responses', () => {
  const { s, p, b, home, city } = setup()
  const g = spawn(s, b)
  assert.ok(!E.installDefense(s, p, home, city, 'lances'))
  p.tech.push('sentries', 'lances')
  assert.ok(!E.installDefense(s, b, home, city, 'sentries'))
  p.gold = 9
  assert.ok(!E.installDefense(s, p, home, city, 'sentries'))
  p.gold = 24
  assert.ok(E.installDefense(s, p, home, city, 'sentries'))
  assert.ok(!E.installDefense(s, p, home, city, 'sentries'))
  assert.ok(E.installDefense(s, p, home, city, 'lances'))
  assert.equal(p.gold, 0)
  g.node = 16
  assert.ok(!E.defenseRange(s, home, g, 'sentries'))
  assert.ok(E.defenseRange(s, home, g, 'lances'))
  g.node = 0
  // Keep AI input out of the way while testing player turn-start responses.
  for (const ai of s.players.slice(1)) ai.alive = false
  E.endTurn(s)
  assert.equal(g.hp, g.max - 4)
  assert.ok(E.fire(s, p, home, city, g))
  assert.equal(g.hp, g.max - 12)
  E.endTurn(s)
  assert.ok(E.fire(s, p, home, city, g))
  assert.ok(!s.fleets.includes(g))
})

test('legacy fleets receive distinct positions and cargo, with subsequent saves lossless', () => {
  const { s, p } = setup()
  const a = spawn(s, p),
    b = spawn(s, p)
  for (const f of [a, b]) {
    delete f.node
    delete f.moved
    delete f.cargo
  }
  const copy = E.restore(E.serialize(s))
  assert.equal(new Set(copy.fleets.map((f) => f.node)).size, 2)
  assert.ok(copy.fleets.every((f) => f.cargo === 1 && !f.moved))
  copy.fleets[0].cargo = 0
  assert.equal(E.serialize(E.restore(E.serialize(copy))), E.serialize(copy))
})

test('large legacy stacks gain connected overflow berths instead of losing fleets', () => {
  const { s, p } = setup()
  const f = spawn(s, p)
  delete f.node
  while (s.fleets.length < 27) s.fleets.push({ ...f, id: s.next++ })
  const copy = E.restore(E.serialize(s))
  const map = E.orbitalMap(copy, 0)
  assert.equal(new Set(copy.fleets.map((f) => f.node)).size, 27)
  assert.ok(copy.fleets.every((f) => Number.isFinite(map.distances[0][f.node])))
  copy.fleets.shift()
  assert.equal(E.serialize(E.restore(E.serialize(copy))), E.serialize(copy))
})
