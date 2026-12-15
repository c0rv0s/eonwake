import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'

function setup(options = {}) {
  const s = E.newGame({ seed: 93, era: 'orbit', locals: 2, size: 'cluster', ...options })
  const [p, b] = s.players
  p.gold = b.gold = 200
  return { s, p, b, home: s.worlds[0], moon: s.worlds[1], next: s.stars[0].links[0] }
}
function spawn(s, p) {
  assert(E.launch(s, p, 0, true))
  return s.fleets.at(-1)
}

test('each star has six distinct sites with valid access, old saves need no site data', () => {
  const { s, p } = setup()
  const before = E.serialize(s)
  for (const star of s.stars) {
    const sites = E.orbitSites(s, star.id)
    const map = E.orbitalMap(s, star.id)
    if (star.kind === 'blackhole') {
      assert.deepEqual(sites, [])
      continue
    }
    assert.deepEqual(
      sites.map((t) => t.kind),
      ['solar', 'battery', 'mine', 'belt', 'belt', 'relic'],
    )
    assert.equal(new Set(sites.map((t) => t.node)).size, sites.length)
    for (const site of sites) {
      assert.equal(site.owner, null)
      assert(map.nodes[site.node])
      assert(Number.isFinite(site.x) && Number.isFinite(site.y))
    }
  }
  assert.equal(before, E.serialize(s))
  assert(!E.buildStation(s, p, 0, 3))
  assert(!E.buildStation(s, p, 0, 5))
  assert(!E.buildStation(s, p, 0, 10))
  const hearth = setup({ size: 'hearth' })
  assert.deepEqual(E.orbitSites(hearth.s, 0), [])
  assert(!E.buildStation(hearth.s, hearth.p, 0, 0))
})

test('Spaceflight, local presence, budget, and occupation determine station control', () => {
  const { s, p, b, home, next } = setup({ era: 'dawn' })
  assert(!E.buildStation(s, p, 0, 0))
  p.tech.push('orbit')
  b.tech.push('orbit')
  E.seeStar(s, next)
  assert(!E.buildStation(s, p, next, 0))
  const c = E.cities(home, 0)[0]
  c.city.offline = 1
  assert(!E.buildStation(s, p, 0, 0))
  c.city.offline = 0
  p.gold = 13
  assert(!E.buildStation(s, p, 0, 0))
  const f = spawn(s, p)
  const reach = () => E.orbitMoves(s, p, f).map((n) => n.id)
  const basic = reach()
  p.gold = 14
  assert(E.buildStation(s, p, 0, 0))
  assert.equal(p.gold, 0)
  assert.equal(E.orbitSpeed(s, p, next), 7)
  assert.equal(E.orbitSpeed(s, p, 0), 8)
  assert(reach().some((id) => !basic.includes(id)))
  p.gold = 100
  assert(!E.buildStation(s, p, 0, 0))
  assert.equal(p.gold, 100)
  const rival = spawn(s, b)
  assert(!E.buildStation(s, b, 0, 0))
  f.node = E.orbitalMap(s, 0).nodes.find((n) => !n.solid && n.world == null).id
  assert(E.fly(s, b, rival, E.orbitSites(s, 0)[0].node))
  b.gold = 0
  assert(E.buildStation(s, b, 0, 0))
  assert(rival.spent)
  assert.equal(E.orbitSpeed(s, p, 0), 7)
  assert.equal(E.orbitSpeed(s, b, 0), 8)
  b.alive = false
  assert.equal(E.orbitSites(s, 0)[0].owner, null)
  assert.equal(E.orbitSpeed(s, b, 0), 7)
})

test('a gate bastion hits only hostile jump arrivals, including lethal hits', () => {
  const { s, p, b, next } = setup()
  const a = spawn(s, p),
    enemy = spawn(s, b),
    weak = spawn(s, b)
  assert(E.jump(s, p, a, next))
  assert(!E.buildStation(s, p, next, 1))
  a.spent = false
  const balance = p.gold
  assert(E.buildStation(s, p, next, 1))
  assert(a.spent)
  assert.equal(p.gold, balance - 18)
  const own = spawn(s, p)
  assert(E.jump(s, p, own, next))
  assert.equal(own.hp, own.max)
  assert(E.jump(s, b, enemy, next))
  assert.equal(enemy.hp, enemy.max - 8)
  weak.hp = 8
  assert(E.jump(s, b, weak, next))
  assert.equal(weak.hp, 0)
  assert(!s.fleets.includes(weak))
  assert.match(s.events[0].msg, /Gate bastion.*destroyed/)
})

test('barren planet income persists, a mined empty world can still be settled', () => {
  const { s, p, b, home, moon } = setup()
  const before = E.income(s, p).gold
  assert(E.buildStation(s, p, 0, 2))
  assert.equal(E.income(s, p).gold, before + 3)
  const f = spawn(s, p)
  assert(!E.minePlanet(s, p, home))
  assert(!E.minePlanet(s, p, moon))
  f.node = E.orbitalMap(s, 0).planets[1].links[0]
  const balance = p.gold
  assert(E.minePlanet(s, p, moon))
  assert.equal(p.gold, balance - 12)
  assert(f.spent)
  assert.equal(E.planetMineOwner(s, moon), p.id)
  assert.equal(E.income(s, p).gold, before + 6)
  const copy = E.restore(E.serialize(s))
  assert.equal(E.orbitIncome(copy, copy.players[0]), 6)
  assert.equal(E.serialize(copy), E.serialize(s))
  const rival = spawn(s, b)
  rival.node = E.orbitalMap(s, 0).planets[1].links[3]
  assert(!E.minePlanet(s, b, moon))
  assert(E.land(s, b, rival, moon, E.dropSites(moon, b)[0]))
  assert.equal(E.planetMineOwner(s, moon), p.id)
  assert.equal(E.income(s, p).gold, before + 6)
  E.capital(moon, b, moon.tiles.find((t) => t.site === 'village'), 'Colony')
  assert.equal(E.planetMineOwner(s, moon), null)
  assert.equal(E.income(s, p).gold, before + 3)
})

test('strip mining is finite, repairs to the hull cap and discounts only the next paid local launch', () => {
  const { s, p, b, next } = setup()
  const f = spawn(s, p),
    price = E.fleetPrice(p)
  const belt = E.orbitSites(s, 0)[3]
  f.hp = 8
  assert(!E.stripBelt(s, p, f, belt.id))
  const map = E.orbitalMap(s, 0)
  f.node = map.nodes[belt.node].links.find((i) => !map.nodes[i].solid)
  assert(E.fly(s, p, f, belt.node))
  const fuel = p.fuel
  assert(E.stripBelt(s, p, f, belt.id))
  assert.equal(f.hp, 18)
  f.hp = f.max - 5
  assert.equal(p.fuel, fuel + 4)
  assert(f.spent)
  assert(!E.stripBelt(s, p, f, belt.id))
  assert.equal(E.orbitSites(s, 0)[3].remaining, 2)
  assert.equal(E.fleetPrice(b, s, 0), E.fleetPrice(b))
  assert.equal(E.fleetPrice(p, s, next), price)
  assert.equal(E.fleetPrice(p, s, 0), price - 8)
  f.spent = false
  assert(E.stripBelt(s, p, f, belt.id))
  assert.equal(f.hp, f.max)
  assert.equal(E.fleetPrice(p, s, 0), price - 8)
  f.spent = false
  p.gold = price - 9
  assert(!E.launch(s, p, 0))
  spawn(s, p)
  assert.equal(E.stripDiscount(s, p, 0), 8)
  p.gold++
  assert(E.launch(s, p, 0))
  assert.equal(p.gold, 0)
  assert.equal(E.stripDiscount(s, p, 0), 0)
  assert(E.stripBelt(s, p, f, belt.id))
  f.hp = 1
  f.spent = false
  assert(!E.stripBelt(s, p, f, belt.id))
  const restored = E.restore(E.serialize(s))
  assert.equal(E.orbitSites(restored, 0)[3].remaining, 0)
  assert.equal(E.orbitSites(restored, 0)[4].remaining, 3)
  assert.equal(E.stripDiscount(restored, restored.players[0], 0), 8)
})

test('salvaging a relic requires a full turn in an adjacent sector, once for the entire system', () => {
  const { s, p, b, next } = setup()
  const f = spawn(s, p),
    site = E.orbitSites(s, 0)[5]
  assert(!E.salvageSite(s, p, f, site.id))
  const map = E.orbitalMap(s, 0)
  f.node = map.nodes[site.node].links.find((i) => !map.nodes[i].solid)
  assert(E.fly(s, p, f, site.node))
  assert(!E.salvageSite(s, p, f, site.id))
  for (const rival of s.players.slice(1)) rival.alive = false
  E.endTurn(s)
  const before = p.gold
  assert(E.salvageSite(s, p, f, site.id))
  assert.equal(p.gold, before + 24)
  assert(f.spent && f.moved)
  assert(!E.jump(s, p, f, next))
  assert(!E.orbitMoves(s, p, f).length)
  const copy = E.restore(E.serialize(s))
  assert.equal(E.orbitSites(copy, 0)[5].remaining, 0)
  assert.equal(E.orbitSites(copy, next)[5].remaining, 1)
  b.alive = true
  f.node = map.planets[0].links[0]
  const rival = spawn(s, b)
  rival.node = site.node
  assert(!E.salvageSite(s, b, rival, site.id))
})

test('one, two, and three world layouts preserve connections, access points and arrivals', () => {
  for (const count of [1, 2, 3]) {
    const { s, p } = setup({ size: 'galaxy' })
    p.tech.push('warp', 'tesseract')
    const star = s.stars.find((a) => a.id && a.worlds.length === count)
    const map = E.orbitalMap(s, star.id)
    assert.equal(map.planets.length, count)
    assert.deepEqual(
      map.planets.map((b) => b.id),
      star.worlds,
    )
    for (const node of map.nodes) {
      assert(node.links.length > 0 && node.links.length <= 6)
      assert(node.world === null || star.worlds.includes(node.world))
      for (const j of node.links) assert(map.nodes[j].links.includes(node.id))
    }
    assert(E.orbitSites(s, star.id).every((site) => map.nodes[site.node]))
    const f = spawn(s, p)
    assert(E.jump(s, p, f, star.id))
    assert.equal(map.nodes[f.node].world, null)
    f.spent = false
    assert(E.orbitMoves(s, p, f).some((n) => n.world === star.worlds[0]))
    if (count === 3) {
      f.node = map.planets[2].links[0]
      assert(E.canLand(s, p, f, s.worlds[star.worlds[2]]))
    }
    if (count === 1) {
      f.node = map.anchors[2].node
      assert(star.worlds.every((id) => !E.canLand(s, p, f, s.worlds[id])))
    }
    assert.equal(E.restore(E.serialize(s)).fleets[0].node, f.node)
  }
})

test('black holes allow transit and fleet combat without sites or surface actions', () => {
  const { s, p, b, home } = setup()
  p.tech.push('warp')
  b.tech.push('warp')
  const star = s.stars.find((a) => a.kind === 'blackhole')
  const map = E.orbitalMap(s, star.id)
  assert.equal(map.planets.length, 0)
  assert(map.nodes.every((n) => n.world === null && n.links.length > 0))
  const f = spawn(s, p)
  const g = spawn(s, b)
  assert(E.jump(s, p, f, star.id))
  assert(E.jump(s, b, g, star.id))
  f.spent = false
  assert.deepEqual(E.orbitSites(s, star.id), [])
  assert(!E.launch(s, p, star.id, true))
  assert(!E.buildStation(s, p, star.id, 0))
  assert(!E.stripBelt(s, p, f, 3))
  assert(!E.salvageSite(s, p, f, 5))
  assert(!E.canLand(s, p, f, home))
  assert(E.orbitMoves(s, p, f).length)
  g.node = map.nodes[f.node].links[0]
  assert(E.duel(s, p, f, g))
  f.spent = false
  const copy = E.restore(E.serialize(s))
  assert(E.jump(copy, copy.players[0], copy.fleets[0], 0))
})

test('asteroid reserves and relic types vary across a galaxy and survive saving', () => {
  const { s, p } = setup({ size: 'galaxy' })
  const all = s.stars.flatMap((a) => E.orbitSites(s, a.id))
  assert.equal(new Set(all.filter((a) => a.kind === 'relic').map((a) => a.name)).size, 4)
  assert.equal(new Set(all.filter((a) => a.kind === 'belt').map((a) => a.capacity)).size, 5)
  const star = s.stars.find((a) => a.id && a.worlds.length > 0)
  const belt = E.orbitSites(s, star.id).find((a) => a.kind === 'belt' && a.capacity !== 3)
  const f = spawn(s, p)
  p.tech.push('warp', 'tesseract')
  assert(E.jump(s, p, f, star.id))
  f.node = belt.node
  f.spent = false
  assert(E.stripBelt(s, p, f, belt.id))
  const copy = E.restore(E.serialize(s))
  assert.equal(E.orbitSites(copy, star.id)[belt.id].remaining, belt.capacity - 1)
  assert.equal(E.orbitSites(copy, 0)[belt.id].remaining, 3)
})
