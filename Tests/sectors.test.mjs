import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { pos } from '../Game/art.mjs'
import { sectorDistance, advanceOrbits } from '../Game/sectors.mjs'
import { watchSpace } from '../Game/playback.mjs'
import { pickSystem, systemPoint, systemView } from '../Game/system.mjs'

function campaign() {
  const s = E.newGame({ size: 'galaxy', systems: 6, locals: 2, seed: 93, era: 'orbit' })
  const [p, b] = s.players
  p.gold = b.gold = 500
  E.launch(s, p, 0, true)
  const [f] = s.fleets
  const map = E.orbitalMap(s, 0)
  return { s, p, b, f, map }
}

test('free flight follows the highlighted route, never crossing a fleet or a solid body', () => {
  const { s, p, f, map } = campaign()
  p.fuel = 0
  f.node = map.nodes.find((n) => n.q === -9 && n.r === 5).id
  const go = E.orbitMoves(s, p, f)
  assert(go.length > 40)
  const far = map.nodes.find((n) => n.q === -2 && n.r === 5)
  const direct = E.flightPath(s, p, f, far.id)
  assert.equal(direct.length, 8)
  assert(E.launch(s, p, 0, true))
  const other = s.fleets.at(-1)
  other.node = direct[1].id
  assert(!E.fly(s, p, f, far.id))
  const target = direct[6]
  const path = E.flightPath(s, p, f, target.id)
  assert.equal(path.length, 8)
  for (const [i, n] of path.entries()) {
    assert(!n.solid && n.id !== other.node)
    if (i) assert(path[i - 1].links.includes(n.id))
  }
  assert(E.fly(s, p, f, target.id))
  assert.equal(p.fuel, 0)
  assert(!E.fly(s, p, f, far.id))
})

const screens = [
  [1280, 800],
  [768, 1024],
  [402, 812],
  [390, 844],
  [844, 390],
  [320, 568],
]

test('system axes match the surface and circular orbits stay level across screen rotations', () => {
  for (const [w, h] of screens) {
    const v = systemView(w, h)
    for (const [q, r] of [
      [1, 0],
      [0, 1],
    ]) {
      const [dx, dy] = pos({ q, r })
      const [x, y] = systemPoint(v, { x: q, y: r })
      assert((x - v.x) * dx > 0)
      assert(Math.abs((y - v.y) / (x - v.x) - dy / dx) < 1e-10)
    }
    const [right, horizon] = systemPoint(v, { x: 100, y: -100 })
    const [center, front] = systemPoint(v, { x: 100, y: 100 })
    assert.equal(horizon, v.y)
    assert.equal(center, v.x)
    assert(right - v.x > front - v.y && front > v.y)
  }
})

test('the system overview includes fleets at the outer edge of the playable area', () => {
  const { map } = campaign()
  for (const [w, h] of screens) {
    const v = systemView(w, h)
    for (const n of map.nodes) {
      const [x, y] = systemPoint(v, n)
      assert(x >= 15 && x <= w - 15 && y >= 15 && y <= h - 15)
    }
  }
})

test('every reachable sector accepts taps at overview and after panning and zooming', () => {
  const { s, p, f, map } = campaign()
  for (const [w, h] of screens) {
    const overview = systemView(w, h)
    const close = { ...overview, k: overview.k * 2.35 }
    const [fx, fy] = systemPoint(close, map.nodes[f.node])
    close.x += overview.x - fx
    close.y += overview.y - fy
    for (const v of [overview, close]) {
      for (const n of E.orbitMoves(s, p, f)) {
        const [x, y] = systemPoint(v, n)
        assert.equal(pickSystem(s, v, 0, f.id, x + v.k * 2, y + v.k * 2), 'fly:' + n.id)
      }
      const [x, y] = systemPoint(v, map.planets[0])
      assert.equal(pickSystem(s, v, 0, f.id, x, y), 'planet:0:map')
    }
  }
})

test('planetary defenses and gate bastions stop flight, and respect peace or disruption', () => {
  const { s, p, b, f, map } = campaign()
  const home = s.worlds[0],
    city = E.cities(home, b.id)[0].city
  const world = map.planets[0]
  const near = map.nodes[world.links[3]],
    outer = map.nodes.find((n) => n.q === world.q - 2 && n.r === world.r)
  f.node = map.nodes.find((n) => n.q === world.q - 3 && n.r === world.r).id
  city.sentries = true
  let zones = E.interceptionZones(s, p, 0)
  assert(zones.has(near.id) && !zones.has(outer.id))
  city.lances = true
  zones = E.interceptionZones(s, p, 0)
  assert(zones.has(outer.id))
  assert(E.orbitMoves(s, p, f).includes(outer))
  assert(!E.orbitMoves(s, p, f).includes(near))
  city.offline = 2
  assert(E.orbitMoves(s, p, f).includes(near))
  assert(!E.buildStation(s, b, 0, 1))
  city.offline = 0
  assert(E.buildStation(s, b, 0, 1))
  const gate = E.orbitSites(s, 0)[1]
  assert(gate.access.every((i) => E.interceptionZones(s, p, 0).has(i)))
  p.peace = [b.id]
  assert(!E.interceptionZones(s, p, 0).size)
})

test('a shared fuel reserve is paid on departure once and supplied by worlds, mines and spheres', () => {
  const { s, p, f, map } = campaign()
  assert.equal(p.fuel, 3)
  assert.equal(E.fuelIncome(s, p), 1)
  const city = E.cities(s.worlds[0], 0)[0].city
  city.offline = 1
  assert.equal(E.fuelIncome(s, p), 0)
  delete city.offline
  assert(E.buildStation(s, p, 0, 0))
  assert(E.buildStation(s, p, 0, 2))
  assert.equal(E.fuelIncome(s, p), 6)
  f.node = map.planets[1].links[2]
  assert(E.minePlanet(s, p, s.worlds[1]))
  assert.equal(E.fuelIncome(s, p), 8)
  for (const ai of s.players.slice(1)) ai.alive = false
  E.endTurn(s)
  assert.equal(p.fuel, 11)
  const dest = s.stars[0].links[0]
  s.stars[dest].x = s.stars[0].x + 8
  s.stars[dest].y = s.stars[0].y
  const cost = E.jumpTurns(s, p, 0, dest)
  assert.equal(cost, 3)
  assert(E.jump(s, p, f, dest))
  assert.equal(p.fuel, 8)
  const copy = E.restore(E.serialize(s))
  for (let i = 0; i < 2; i++) E.endTurn(copy)
  assert.equal(copy.fleets[0].star, dest)
  assert.equal(copy.players[0].fuel, 24)
  assert.equal(E.orbitalMap(copy, dest).nodes[copy.fleets[0].node].world, null)
})

test('all docked ships keep their bearings and free ships keep their sector during a revolution', () => {
  const { s, map } = campaign()
  const bodies = [...map.planets, map.anchors[2]]
  const placements = bodies.flatMap((b, index) =>
    (b.access ?? b.links).map((i) => {
      const n = map.nodes[i]
      return { node: i, index, q: n.q - b.q, r: n.r - b.r }
    }),
  )
  const fixed = map.nodes.find((n) => n.r === 0 && n.q === 13)
  s.fleets = placements.map(({ node }, i) => ({ star: 0, id: i + 1, node }))
  s.fleets.push({ star: 0, id: 100, node: fixed.id })
  for (let i = 1; i <= 52; i++) {
    s.turn++
    advanceOrbits(s)
    const next = E.orbitalMap(s, 0)
    const current = [...next.planets, next.anchors[2]]
    for (const [j, { index, q, r }] of placements.entries()) {
      const n = next.nodes[s.fleets[j].node]
      assert.equal(n.q - current[index].q, q)
      assert.equal(n.r - current[index].r, r)
      assert(!n.solid)
    }
    for (const [j, b] of bodies.entries())
      assert.equal(sectorDistance(b, current[j]) === 0, i % b.period === 0)
    assert.equal(s.fleets.at(-1).node, fixed.id)
    assert.equal(new Set(s.fleets.map((f) => f.node)).size, s.fleets.length)
  }
})

test('moving orbits preserve distinct arrivals, displaced ships, and the visible turn replay', () => {
  const { s, p, f, map } = campaign()
  const next = E.orbitalMap(s, 0, 2)
  const first = map.planets[0],
    second = next.planets[0]
  const pair = first.links
    .map((n, i) => [n, second.links[i]])
    .find(([, id]) => map.nodes[id].world === null && !map.nodes[id].solid)
  f.node = pair[0]
  E.launch(s, p, 0, true)
  const parked = s.fleets.at(-1)
  parked.node = pair[1]
  const incoming = {
    ...f,
    id: s.next++,
    star: 1,
    transit: {
      to: 0,
      remaining: 3,
      node: second.links.find((n) => n !== parked.node && !map.nodes[n].solid && map.nodes[n].world == null),
    },
  }
  s.fleets.push(incoming)
  const log = watchSpace(s, 0)
  s.turn++
  advanceOrbits(s, log)
  assert.equal(f.node, pair[1])
  assert.equal(new Set([f.node, parked.node, incoming.transit.node]).size, 3)
  assert.equal(next.nodes[incoming.transit.node].world, null)
  const [frame] = log.frames
  assert.equal(frame.kind, 'revolve')
  assert.equal(frame.before.turn, 1)
  assert.equal(frame.after.turn, 2)
  assert.equal(frame.before.fleets[0].node, pair[0])
  assert.equal(frame.after.fleets[0].node, pair[1])
})

test('legacy rings, spent orders, fuel and long journeys survive conversion and a second restore', () => {
  const { s, p, f } = campaign()
  s.rules = 4
  delete p.fuel
  f.node = 12
  f.spent = true
  s.fleets.push(
    { ...f, id: s.next++, node: 11 },
    { ...f, id: s.next++, transit: { to: 1, node: 18, remaining: 2, turns: 3 } },
  )
  const copy = E.restore(E.serialize(s))
  assert.equal(copy.players[0].fuel, 3)
  assert.equal(copy.rules, 7)
  const m = E.orbitalMap(copy, 0)
  assert(copy.fleets.slice(0, 2).every((a) => m.nodes[a.node].world === 1 && a.spent))
  assert.notEqual(copy.fleets[0].node, copy.fleets[1].node)
  assert.equal(E.orbitalMap(copy, 1).nodes[copy.fleets[2].transit.node].world, null)
  assert.equal(E.serialize(E.restore(E.serialize(copy))), E.serialize(copy))
})

test('ship classes have separate deployment, armament, travel time and research rules', () => {
  const { s, p, map, f } = campaign()
  assert.equal(E.fleetPrice(p), 100)
  const startGold = p.gold
  assert.equal(E.fleetPrice(p, s, 0, 'lander'), 45)
  assert.equal(f.kind, 'cruiser')
  assert(!E.launch(s, p, 0, true, 0, 'hexeract'))
  assert(!E.launch(s, p, 0, true, 0, 'unknown'))
  assert(E.launch(s, p, 0, false, 0, 'lander'))
  const lander = s.fleets.at(-1)
  assert.equal(p.gold, startGold - 45)
  lander.spent = false
  assert(E.canLand(s, p, lander, s.worlds[0]))
  assert(!E.canStrike(s, p, lander, s.worlds[0]))
  assert.equal(E.orbitSpeed(s, p, 0, lander), 11)
  assert.equal(E.orbitSpeed(s, p, 0, f), 7)
  assert(E.shipPower(p, f) > E.shipPower(p, lander))
  p.quantum = true
  p.tech.push('fold')
  assert(E.launch(s, p, 0, false, 0, 'hexeract'))
  const h = s.fleets.at(-1)
  h.spent = false
  assert.equal(E.orbitSpeed(s, p, 0, h), 9)
  assert.equal(p.gold, startGold - 245)
  assert(h.hp > f.hp && f.hp > lander.hp)
  assert(E.strikeDamage(p, h) > E.strikeDamage(p, f))
  assert(E.shipPower(p, h) > E.shipPower(p, f))
  const dest = s.stars.find((a) => a.id && !s.stars[0].links.includes(a.id))
  dest.x = s.stars[0].x + 24
  assert.equal(E.jumpBlock(s, p, [h, f], dest.id), 'No direct route')
  assert.equal(E.jumpCost(s, p, [h], dest.id), 1)
  assert(E.jump(s, p, h, dest.id))
  assert.equal(h.star, dest.id)
  assert(!h.transit)
  assert.equal(p.fuel, 2)
})

test('a city fires at once on entry, only once per turn, and again at ships that remain', () => {
  const { s, p, b, f, map } = campaign()
  const w = s.worlds[0],
    city = E.cities(w, b.id)[0]
  const home = map.planets[0]
  f.node = map.nodes.find((n) => n.q === home.q - 2 && n.r === home.r).id
  b.tech.push('sentries')
  assert(E.installDefense(s, b, w, city, 'sentries'))
  assert(E.fly(s, p, f, home.links[3]))
  assert.equal(f.hp, f.max - 4)
  assert.equal(city.city.droneTurn, s.turn)
  assert(E.launch(s, p, 0, true))
  const other = s.fleets.at(-1)
  assert.equal(other.hp, other.max)
  const copy = E.restore(E.serialize(s))
  assert.equal(E.cities(copy.worlds[0], b.id)[0].city.droneTurn, s.turn)
  b.gold = 0
  for (const a of s.players.slice(2)) a.alive = false
  E.endTurn(s)
  assert.equal(f.hp, f.max - 8)
  assert.equal(other.hp, other.max)
  assert.equal(city.city.droneTurn, 2)
})

test('the Aegis protects friendly ground troops and reduces city disruption while online', () => {
  const { s, p, b, f } = campaign()
  const w = s.worlds[0],
    city = E.cities(w, b.id)[0]
  b.tech.push('shields')
  assert(E.installDefense(s, b, w, city, 'shields'))
  const u = E.unitAt(w, city)
  const hp = u.hp
  assert.equal(E.strikeDamage(p, f, w, city), 8)
  assert(E.strike(s, p, f, w, city))
  assert.equal(u.hp, hp - 8)
  assert.equal(city.city.offline, 2)
  assert.equal(E.strikeDamage(p, f, w, city), 16)
  f.spent = false
  assert(E.strike(s, p, f, w, city))
  assert(!w.units.includes(u))
})
test('lander evasion is repeatable, spends the shot and avoids most drone hits', () => {
  const { s, p, b, f, map } = campaign()
  const w = s.worlds[0],
    t = E.cities(w, b.id)[0]
  t.city.sentries = true
  f.kind = 'lander'
  const home = map.planets[0]
  f.node = map.nodes.find((n) => n.q === home.q - 2 && n.r === home.r).id
  let skipped = 0
  for (let seed = 1; seed <= 60; seed++) {
    s.seed = seed
    const outcomes = []
    for (let k = 0; k < 2; k++) {
      const copy = E.restore(E.serialize(s)),
        a = copy.fleets[0]
      assert(E.fly(copy, copy.players[0], a, home.links[3]))
      outcomes.push(a.hp)
      assert.equal(copy.worlds[0].tiles[t.i].city.droneTurn, s.turn)
    }
    assert.equal(outcomes[0], outcomes[1])
    if (outcomes[0] === f.hp) skipped++
  }
  assert(skipped > 30 && skipped < 60)
})
