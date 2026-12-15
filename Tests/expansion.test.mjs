import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { quantum, treeFor, troops } from '../Game/content.mjs'

function setup() {
  const s = E.newGame({ size: 'hearth', locals: 2, seed: 123 })
  const w = s.worlds[0],
    [p, enemy] = s.players
  const at = (q, r = 0) => E.at(w, q, r)
  w.units = []
  for (const t of w.tiles) {
    delete t.claim
    Object.assign(t, { city: null, type: 'plain', seen: true, site: null, res: null })
  }
  const capital = at(0)
  E.capital(w, p, capital, 'Citadel', 1, true)
  E.capital(w, enemy, at(6), 'Reach', 1, true)
  p.gold = 200
  enemy.met = true
  return { s, w, p, enemy, at, capital }
}

test('the last half-step works off road for giants and warriors, even into hostile territory', () => {
  const { s, w, p, at, capital } = setup()
  p.tech.push('riding')
  const u = E.recruit(s, w, p, capital, 'colossus', true)
  assert(!E.moves(w, p, u).includes(at(2)))
  assert(E.buildRoad(s, w, p, at(1)))
  assert(E.moves(w, p, u).includes(at(2)))
  assert(E.buildRoad(s, w, p, at(3)))
  assert(E.buildRoad(s, w, p, at(4)))
  u.tile = at(3).i
  for (const type of ['guard', 'colossus']) {
    u.type = type
    assert(E.moves(w, p, u).includes(at(5)))
    assert(!E.moves(w, p, u).includes(at(6)))
    at(5).road = true
    assert(E.moves(w, p, u).includes(at(5)))
    delete at(5).road
  }
})

test('Mining allows entering and mining mountains but never paving them', () => {
  const { s, w, p, at, capital } = setup()
  p.tech.push('riding', 'mining')
  const u = E.recruit(s, w, p, capital, 'rider', true)
  for (let r = -3; r <= 3; r++) at(1, r).type = 'peak'
  const peak = at(1)
  peak.res = 'ore'
  const before = E.serialize(s)
  assert(!E.roadSite(w, p, peak))
  assert(!E.buildRoad(s, w, p, peak))
  assert.equal(E.serialize(s), before)
  assert(E.moves(w, p, u).includes(peak))
  assert(!E.moves(w, p, u).includes(at(2)))
  assert(E.develop(s, w, p, peak, 'mine'))
  assert(!E.buildRoad(s, w, p, peak))
})

test('loading a mountain road refunds its builder once and updates trade without losing the mine', () => {
  const { s, w, p, at, capital } = setup()
  p.tech.push('riding')
  E.capital(w, p, at(3), 'Haven')
  assert(E.buildRoad(s, w, p, at(1)))
  assert(E.buildRoad(s, w, p, at(2)))
  assert.equal(capital.city.trade, 1)
  Object.assign(at(1), { type: 'peak', work: 'mine', parent: capital.i })
  assert(!E.roadAccess(w, p, at(1)))
  const restored = E.restore(E.serialize(s))
  const tiles = restored.worlds[0].tiles, peak = tiles[at(1).i]
  assert(!peak.road && peak.builder == null)
  assert.equal(peak.work, 'mine')
  assert(tiles[at(2).i].road)
  assert.equal(restored.players[0].gold, p.gold + E.roadPrice)
  assert.equal(tiles[capital.i].city.trade, 0)
  assert.equal(tiles[at(3).i].city.trade, 0)
  assert.equal(E.serialize(E.restore(E.serialize(restored))), E.serialize(restored))
})

test('forest harvest, one processor per type, and disband refunds use the real treasury', () => {
  const { s, w, p, at, capital } = setup()
  const t = at(1)
  t.type = 'forest'
  p.tech.push('forestry', 'guilds', 'trade')
  assert(E.shape(s, w, p, t, 'chop'))
  assert.equal(t.type, 'plain')
  assert.equal(p.gold, 201)
  assert(!E.shape(s, w, p, t, 'chop'))
  t.type = 'forest'
  assert(E.develop(s, w, p, t, 'camp'))
  assert(E.develop(s, w, p, at(1, 1), 'sawmill'))
  assert(!E.develop(s, w, p, at(1, -1), 'sawmill'))
  assert(E.demolish(s, w, p, at(1, 1)))
  assert(E.develop(s, w, p, at(1, -1), 'sawmill'))
  assert(E.train(s, w, p, capital, 'guard'))
  const u = E.unitAt(w, capital)
  assert(!E.disband(s, w, p, u))
  p.tech.push('logistics')
  const gold = p.gold
  assert(E.disband(s, w, p, u))
  assert.equal(p.gold, gold + 2)
  assert(!E.disband(s, w, p, u))
  assert(E.train(s, w, p, capital, 'guard'))
  assert.equal(E.refund(E.unitAt(w, capital)), 1)
})

test('a new city and a change of flags cannot take the first city’s outer ring', () => {
  const { s, w, p, enemy, at, capital } = setup()
  capital.city.level = 4
  s.rewards.push({ world: 0, tile: capital.i, level: 4 })
  assert(E.claimReward(s, 'borders'))
  const site = at(3)
  site.site = 'village'
  const u = E.recruit(s, w, p, site, 'guard', true)
  u.captureTile = site.i
  assert(E.capture(s, w, p, u))
  assert.equal(E.influence(w, at(2)), capital)
  w.units = []
  const foe = E.recruit(s, w, enemy, site, 'guard', true)
  foe.captureTile = site.i
  assert(E.capture(s, w, enemy, foe))
  assert.equal(E.influence(w, at(2)), capital)
  assert.equal(E.influence(w, at(4)), site)
  const copy = E.restore(E.serialize(s)).worlds[0]
  assert.equal(E.influence(copy, copy.tiles[at(2).i]).i, capital.i)
})

test('outer-ring harbors need a route at both ends, including in old campaigns', () => {
  const { s, w, p, at, capital } = setup()
  const town = at(-6)
  E.capital(w, p, town, 'Haven')
  p.tech.push('riding', 'sailing')
  for (const [seat, port] of [[capital, at(-2)], [town, at(-4)]]) {
    seat.city.bonuses.push('borders')
    port.claim = seat.i
    port.type = 'water'
  }
  at(-3).type = 'water'
  assert(E.develop(s, w, p, at(-2), 'port'))
  assert(E.develop(s, w, p, at(-4), 'port'))
  const trade = () => [capital, town].map(t => t.city.trade || 0)
  assert.deepEqual(trade(), [0, 0])
  assert(E.buildRoad(s, w, p, at(-1)))
  assert.deepEqual(trade(), [0, 0])
  assert(E.buildRoad(s, w, p, at(-5)))
  assert.deepEqual(trade(), [1, 1])

  const old = JSON.parse(E.serialize(s))
  old.rules = 5
  delete old.worlds[0].tiles[at(-1).i].road
  const restored = E.restore(old)
  for (const seat of [capital, town]) {
    const city = restored.worlds[0].tiles[seat.i].city
    assert.equal(city.trade, 0)
    assert.equal(city.pop, seat.city.pop - 1)
  }

  assert(E.demolish(s, w, p, at(-1)))
  assert.deepEqual(trade(), [0, 0])
  assert(E.buildRoad(s, w, p, at(-1, 1)))
  assert.deepEqual(trade(), [1, 1])
})

for (const sea of [false, true])
  test(
    (sea ? 'Harbors' : 'Roads') + ' grant one trade population at each end, even across reconnections',
    () => {
      const { s, w, p, at, capital } = setup()
      const town = at(4)
      E.capital(w, p, town, 'Haven')
      p.tech.push('riding', 'sailing')
      if (sea) {
        for (let i = 1; i <= 3; i++) at(i).type = 'water'
        assert(E.develop(s, w, p, at(1), 'port'))
        assert(E.develop(s, w, p, at(3), 'port'))
      } else {
        for (let i = 1; i <= 3; i++) assert(E.buildRoad(s, w, p, at(i)))
      }
      for (const seat of [capital, town]) {
        assert.equal(seat.city.pop, 1)
        assert.equal(seat.city.trade, 1)
      }
      E.syncTrade(s, w)
      assert.equal(capital.city.pop, 1)
      const copy = E.restore(E.serialize(s))
      assert.equal(copy.worlds[0].tiles[town.i].city.pop, 1)
      if (!sea) {
        assert(E.demolish(s, w, p, at(2)))
        assert.equal(capital.city.pop, 0)
        assert.equal(town.city.pop, 0)
        assert(E.buildRoad(s, w, p, at(2)))
        assert.equal(capital.city.pop, 1)
      }
    },
  )

test('Mindbenders convert once while stationary and neither participant can act again', () => {
  const { s, w, p, enemy, at } = setup()
  const u = E.recruit(s, w, p, at(0), 'mindbender', true)
  const v = E.recruit(s, w, enemy, at(2), 'colossus', true)
  assert(E.move(s, w, p, u, at(1)))
  assert(!E.fight(s, w, p, u, v))
  u.moved = false
  v.captureTile = v.tile
  assert(E.combatPreview(s, w, p, u, v).convert)
  assert(E.fight(s, w, p, u, v))
  assert.equal(v.owner, p.id)
  assert.equal(v.hp, v.max)
  assert(!E.canCapture(w, p, v))
  assert(v.acted && u.acted && !E.moves(w, p, v).length)
})

test('battleship splash spares allies and peaceful tribes, and no naval kill earns a promotion', () => {
  const { s, w, p, enemy, at } = setup()
  const ship = E.recruit(s, w, p, at(-1), 'guard', true)
  Object.assign(ship, { boat: 'battleship', hp: 5, kills: 1 })
  const victim = E.recruit(s, w, enemy, at(1), 'guard', true)
  victim.hp = 1
  const adjacent = E.recruit(s, w, enemy, at(2), 'guard', true)
  const ally = E.recruit(s, w, p, at(1, 1), 'guard', true)
  const neutral = E.recruit(s, w, p, at(1, -1), 'guard', true)
  neutral.owner = 2
  p.peace = [2]
  assert.deepEqual(E.combatPreview(s, w, p, ship, victim).splash, [{ unit: adjacent, dealt: 3 }])
  assert(E.fight(s, w, p, ship, victim))
  assert.equal(ship.rank, 0)
  assert.equal(ship.kills, 1)
  assert.equal(ship.hp, 5)
  assert.equal(adjacent.hp, adjacent.max - 3)
  assert.equal(ally.hp, ally.max)
  assert.equal(neutral.hp, neutral.max)
})

test('first contact compares city scores once, independent of era and reloads', () => {
  for (const [mine, theirs, reward] of [
    [2, 1, 3],
    [1, 1, 3],
    [1, 2, 5],
    [1, 3, 7],
    [3, 5, 5],
    [1, 25, 12],
  ]) {
    const { s, w, p, enemy, at } = setup()
    enemy.met = false
    at(0).city.level = mine
    at(6).city.level = theirs
    for (const age of [0, 5, 9]) {
      enemy.age = age
      assert.equal(E.contactReward(s, p, enemy), reward)
    }
    E.survey(s, w, at(6), 1)
    assert.equal(p.gold, 200 + reward)
    const copy = E.restore(E.serialize(s))
    E.seeStar(copy, 0)
    assert.equal(copy.players[0].gold, 200 + reward)
  }
})

test('every galaxy size is connected, seeded, and assigns every tribe a capital', () => {
  const origins = new Set(),
    durations = new Set()
  for (let systems = 1; systems <= 32; systems++) {
    const s = E.newGame({ size: 'galaxy', systems, locals: 2, seed: systems * 31 })
    assert.equal(s.stars.length, systems)
    origins.add(s.stars[0].x)
    const seen = new Set([0])
    for (const i of seen)
      for (const j of s.stars[i].links) {
        assert(s.stars[j].links.includes(i))
        seen.add(j)
        durations.add(E.jumpTurns(s, s.players[0], i, j))
      }
    assert.equal(seen.size, systems)
    for (const p of s.players) assert.equal(E.cities(s.worlds[p.home], p.id).length, 1)
    if (systems >= 3) assert(s.stars.some((a) => a.kind === 'blackhole'))
    if (systems > 8) assert(s.stars[0].links.length < systems - 1)
  }
  assert.equal(origins.size, 32)
  for (const n of [1, 2, 3]) assert(durations.has(n))
})

test('group jumps are atomic, reserve distinct slots, and unlock Quantum only on black hole arrival', () => {
  let s = E.newGame({ size: 'galaxy', systems: 6, era: 'orbit', seed: 93, locals: 2 })
  let p = s.players[0]
  p.tech.push('warp')
  p.gold = 10000
  const hole = s.stars.find((a) => a.kind === 'blackhole')
  Object.assign(hole, { x: s.stars[0].x + 15, y: s.stars[0].y })
  E.seeStar(s, hole.id)
  assert(!treeFor(p).includes(quantum[0]))
  assert(!E.research(s, p, 'phase'))
  for (let i = 0; i < 3; i++) assert(E.launch(s, p, 0, true))
  const group = s.fleets.slice()
  group[1].moved = true
  assert(!E.jumpGroup(s, p, group, hole.id))
  assert(group.every((f) => !f.spent))
  group[1].moved = false
  assert(!E.jumpGroup(s, p, [group[0], group[0]], hole.id))
  assert.equal(E.jumpTurns(s, p, 0, hole.id), 3)
  assert.equal(E.jumpCost(s, p, group, hole.id), 9)
  assert(!E.jumpGroup(s, p, group, hole.id))
  assert.equal(p.fuel, 3)
  assert(group.every((f) => !f.transit && !f.spent))
  p.fuel = 9
  assert(E.jumpGroup(s, p, group, hole.id))
  assert.equal(p.fuel, 0)
  assert(!E.fleetAt(s, 0).length && !E.fleetAt(s, hole.id).length)
  assert.equal(new Set(group.map((f) => f.transit.node)).size, 3)
  assert(!E.canStrike(s, p, group[0], s.worlds[0]))
  s = E.restore(E.serialize(s))
  p = s.players[0]
  E.endTurn(s)
  assert(!p.quantum)
  E.endTurn(s)
  assert(p.quantum)
  assert.equal(E.fleetAt(s, hole.id).filter((f) => !f.owner).length, 3)
  assert(E.research(s, p, 'phase'))
  assert.equal(E.jumpTurns(s, p, 0, hole.id), 2)
  assert(E.research(s, p, 'plasma'))
  for (const t of quantum.slice(1)) assert(E.research(s, p, t.id))
  assert.equal(E.jumpTurns(s, p, 0, hole.id), 1)
  assert.equal(E.strikeDamage(p), 24)
  assert(troops.paradox[3] > troops.robot[3])
  assert(E.shipPower(p) > 20)
})

test('map interception and jamming share the same per-city limit and global surcharge', () => {
  const { s, w, p, enemy, at } = setup()
  const first = at(6),
    second = at(-5)
  E.capital(w, enemy, second, 'Port')
  p.tech.push('cyber')
  const unit = E.recruit(s, w, enemy, second, 'guard', true)
  const ally = E.recruit(s, w, p, at(-4), 'guard', true)
  at(5).seen = false
  assert(E.mission(s, w, p, first, 'scan'))
  assert(at(5).seen)
  assert(!E.mission(s, w, p, first, 'steal'))
  assert.equal(p.gold, 196)
  assert(E.mission(s, w, p, second, 'jam'))
  assert.equal(p.gold, 180)
  assert.equal(unit.frozen, 2)
  assert(!ally.frozen)
  assert(!E.mission(s, w, p, second, 'sabotage'))
})

test('a landing on fully claimed ground cannot replace another city’s territory', () => {
  const s = E.newGame({ size: 'galaxy', systems: 1, locals: 2, diameter: 10, era: 'orbit' })
  const w = s.worlds[0],
    p = s.players[0],
    rival = s.players[1]
  assert(E.launch(s, p, 0, true))
  const f = s.fleets[0]
  for (const t of E.cities(w, 0)) t.city.owner = rival.id
  // Populate the rest of the planet explicitly, including neutral villages.
  const seat = E.cities(w, rival.id)[0]
  for (const t of w.tiles) {
    if (t.site === 'village') E.capital(w, rival, t, 'Outpost')
    if (t.claim == null) t.claim = seat.i
  }
  assert(w.tiles.every((t) => E.influence(w, t)))
  const target = E.dropSites(w, p)[0],
    original = E.influence(w, target)
  assert(E.land(s, p, f, w, target))
  assert.equal(E.influence(w, target), original)
  assert(!target.city)
  assert.equal(E.unitAt(w, target).owner, p.id)
})

test('legacy Frontier imports freeze existing borders without reseeding the galaxy', () => {
  const s = E.newGame({ size: 'galaxy', systems: 6 })
  s.size = 'cluster'
  delete s.systems
  s.rules = 3
  for (const w of s.worlds)
    for (const t of w.tiles) {
      delete t.claim
      if (t.city) delete t.city.founder
    }
  const copy = E.restore(E.serialize(s))
  assert.equal(copy.size, 'galaxy')
  assert.equal(copy.systems, 6)
  assert.deepEqual(copy.stars, s.stars)
  for (const w of copy.worlds)
    for (const t of w.tiles) {
      if (t.city) assert.equal(t.city.founder, t.city.owner)
      if (E.influence(w, t)) assert.equal(t.claim, E.influence(w, t).i)
    }
  const packed = E.serialize(copy)
  assert.equal(E.serialize(E.restore(packed)), packed)
})

function crossing(length, ocean = false) {
  const { s, w, p, at, capital } = setup()
  const town = at(-length - 2)
  E.capital(w, p, town, 'Haven')
  for (let x = 1; x <= length + 1; x++) {
    at(-x).type = 'water'
    if (ocean) for (let y = -3; y <= 3; y++) at(-x, y).type = 'water'
  }
  p.tech.push('sailing')
  for (const x of [-1, -length - 1]) assert(E.develop(s, w, p, at(x), 'port'))
  return { s, w, p, at, capital, town }
}

test('trade counts five water moves per friendly harbor and never crosses a longer gap', () => {
  assert.equal(crossing(5).town.city.trade, 1)
  const { s, w, p, at, town, capital } = crossing(6)
  p.tech.push('navigation')
  E.syncTrade(s, w)
  assert(!town.city.trade)
  E.capital(w, p, at(-4, 1), 'Relay')
  assert(E.develop(s, w, p, at(-4), 'port'))
  assert.equal(town.city.trade, 1)
  assert.equal(capital.city.trade, 2)
  assert(E.demolish(s, w, p, at(-4)))
  assert(!town.city.trade)
})

test('Navigation immediately opens ocean trade and old saves lose inaccessible routes once', () => {
  const { s, w, p, capital, town } = crossing(5, true)
  assert(!town.city.trade)
  p.tech.push('optics', 'ramming')
  assert(E.research(s, p, 'navigation'))
  assert.equal(town.city.trade, 1)
  assert.equal(capital.city.trade, 1)
  s.rules = 6
  p.tech = p.tech.filter(k => k !== 'navigation')
  const copy = E.restore(E.serialize(s))
  assert.equal(copy.worlds[0].tiles[town.i].city.trade, 0)
  assert.equal(E.serialize(E.restore(E.serialize(copy))), E.serialize(copy))
})

test('a coastal detour counts against the five-move budget', () => {
  const { s, w, p, at, town } = crossing(5)
  at(-3).type = 'plain'
  at(-3, 1).type = 'water'
  E.syncTrade(s, w)
  assert.equal(town.city.trade, 1)
  at(-3, 1).type = 'plain'
  for (const [x, y] of [[-2, 1], [-2, 2], [-3, 3], [-4, 2], [-4, 1]]) at(x, y).type = 'water'
  E.syncTrade(s, w)
  assert.equal(town.city.trade, 0)
})
