import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import {
  ages,
  techs,
  quantum,
  techById,
  boats,
  unitName,
  troops,
  rewardInfo,
  eliteOf,
  bonusChoices,
} from '../Game/content.mjs'

function coast(type = 'guard', tribe = 0) {
  const s = E.newGame({ size: 'hearth', locals: 2, seed: 148, diameter: 10, tribe })
  const w = s.worlds[0],
    [p, rival] = s.players
  const point = (x, y = 0) => E.at(w, x, y)
  for (const t of w.tiles)
    Object.assign(t, {
      seen: true,
      city: null,
      res: null,
      work: null,
      site: null,
      type: t.q === 0 || t.q === 1 ? 'water' : 'plain',
    })
  w.units = []
  const home = point(-1),
    port = point(0)
  E.capital(w, p, home, 'Westbank')
  E.capital(w, rival, point(3), 'Eastbank')
  const u = E.recruit(s, w, p, home, type, true)
  p.gold = 100
  return { s, w, p, rival, point, home, port, u }
}
function embark(type = 'guard') {
  const board = coast(type)
  const { s, w, p, port, u } = board
  p.tech.push('sailing')
  assert(E.develop(s, w, p, port, 'port'))
  assert(E.move(s, w, p, u, port))
  assert.equal(u.boat, 'raft')
  return board
}

test('ten public ages and one hidden age have eight discoveries each', () => {
  assert.equal(ages.length, 11)
  assert.equal(ages[2], 'Medieval')
  assert.equal(techs.length, 80)
  assert.equal(Object.keys(techById).length, 128)
  for (const i of ages.keys()) assert.equal(techs.concat(quantum).filter((t) => t.age === i).length, 8)
  const s = E.newGame({ size: 'galaxy', systems: 6 }),
    p = s.players[0]
  p.gold = 20000
  for (const t of techs) if (!E.has(p, t.id)) assert(E.research(s, p, t.id))
  assert.equal(p.tech.length, 80)
  for (const boat of Object.values(boats)) assert(E.has(p, boat.tech))
})
test('even the fastest land troops cannot hop water or board a foreign or disabled harbor', () => {
  for (const type of ['rider', 'robot', 'knight', 'scout', 'colossus', 'spy', 'titan']) {
    const { s, w, p, u, port, home, point } = coast(type)
    p.tech.push('rail', 'levitation')
    const blocked = () =>
      assert(
        E.moves(w, p, u).every((t) => t.q < 0),
        type,
      )
    blocked()
    assert(!E.develop(s, w, p, port, 'port'))
    p.tech.push('sailing')
    blocked()
    assert(E.develop(s, w, p, port, 'port'))
    home.city.owner = 1
    blocked()
    home.city.owner = 0
    home.city.offline = 2
    blocked()
    home.city.offline = 0
    assert(E.moves(w, p, u).includes(port))
    assert(!E.moves(w, p, u).includes(point(1)))
    assert(!E.enters(p, u, port, w))
  }
  for (const type of ['plane', 'drone']) {
    const { w, u, p } = coast(type)
    assert(E.moves(w, p, u).some((t) => t.q > 1))
  }
})
test('a raft carries its passenger but cannot fight or keep moving on boarding', () => {
  const { s, w, p, rival, point, u } = embark('rider')
  assert.equal(E.range(u), 0)
  assert.equal(E.attackValue(p, u), 0)
  assert.deepEqual(E.moves(w, p, u), [])
  const target = E.recruit(s, w, rival, point(-1, 1), 'guard', true)
  assert(!E.fight(s, w, p, u, target))
  assert.equal(E.damage(s, w, u, target), 0)
  assert.equal(unitName(u), 'Raft')
  assert.equal(E.upgradeBoat(s, w, p, u, 'raft'), false)
  assert(!E.upgradeBoat(s, w, p, u, 'skiff'))
})
for (const k of ['skiff', 'rammer', 'battleship']) {
  test(
    boats[k].name + ' requires research and payment, then can immediately land the original passenger',
    () => {
      const { s, w, p, u, point } = embark('sword')
      const hull = boats[k],
        max = u.max
      u.rank = 2
      assert(!E.upgradeBoat(s, w, p, u, k))
      p.tech.push(hull.tech)
      p.gold = hull.cost - 1
      assert(!E.upgradeBoat(s, w, p, u, k))
      p.gold = hull.cost
      assert(E.upgradeBoat(s, w, p, u, k))
      assert.equal(p.gold, 0)
      assert.equal(u.boat, k)
      assert.equal(u.max, max + hull.hp)
      assert.equal(E.range(u), hull.range)
      assert.equal(E.mobile(p, u), hull.move)
      assert.equal(E.attackValue(p, u), hull.attack + 2)
      assert(!u.acted && !u.moved)
      const restored = E.restore(E.serialize(s))
      assert.equal(restored.worlds[0].units[0].boat, k)
      p.gold = 80
      assert(!E.upgradeBoat(s, w, p, u, k))
      u.hp = Math.ceil(u.max / 2)
      assert(E.move(s, w, p, u, point(-1)))
      assert(!u.boat)
      assert.equal(u.type, 'sword')
      assert.equal(u.rank, 2)
      assert.equal(u.max, max)
      assert(Math.abs(u.hp - u.max / 2) <= 1)
      assert.deepEqual(E.moves(w, p, u), [])
    },
  )
}
test('a loaded old campaign places swimmers aboard rafts but leaves aircraft alone', () => {
  const { s, w, u, port, point, p } = coast()
  u.tile = port.i
  E.recruit(s, w, p, point(1), 'plane', true)
  const [infantry, air] = E.restore(E.serialize(s)).worlds[0].units
  assert.equal(infantry.boat, 'raft')
  assert.equal(air.boat, undefined)
})
test('the three ship types and four ground roles have asymmetric matchups', () => {
  const onLand = (k) => ({ type: k })
  const atSea = (boat) => ({ type: 'guard', boat })
  for (const [a, b] of [
    ['sword', 'defender'],
    ['defender', 'rider'],
    ['knight', 'archer'],
    ['rider', 'catapult'],
    ['archer', 'infantry'],
  ]) {
    assert(E.matchup(onLand(a), onLand(b)) > 0)
    assert.equal(E.matchup(onLand(b), onLand(a)), 0)
  }
  for (const [a, b] of [
    ['skiff', 'rammer'],
    ['rammer', 'battleship'],
    ['battleship', 'skiff'],
  ]) {
    assert(E.matchup(atSea(a), atSea(b)) > 0)
    assert.equal(E.matchup(atSea(b), atSea(a)), 0)
  }
})
test('Slow super units, Mindbenders, Catapults and Bombards must wait until next turn after moving', () => {
  for (const kind of ['colossus', 'ancient', 'leviathan', 'titan', 'wyrm', 'mindbender', 'catapult', 'bombard']) {
    for (const tribe of [50, 90]) {
      const { s, w, p, rival, point, u } = coast(kind, tribe)
      const enemy = E.recruit(s, w, rival, point(-3, 1), 'guard', true)
      assert(E.move(s, w, p, u, point(-2, 1)))
      assert.deepEqual(E.targets(w, p, u), [], kind)
      const preview = E.combatPreview(s, w, p, u, enemy)
      assert(kind === 'mindbender' ? preview.convert : preview.dealt > 0, kind)
      assert(!E.fight(s, w, p, u, enemy))
      assert(E.power(s, w, p, point(-2, 1)))
      assert(!E.fight(s, w, p, u, enemy))
      enemy.frozen = 2
      rival.power = 5
      E.endTurn(s)
      assert(E.fight(s, w, p, u, enemy), kind)
      if (kind === 'mindbender') assert.equal(enemy.owner, p.id)
      else assert(enemy.hp < enemy.max)
    }
  }
})

test('the Brood Queen can move, attack and hatch a Broodling in one turn', () => {
  const { s, w, p, rival, point, u } = coast('queen', 10)
  const enemy = E.recruit(s, w, rival, point(-3, 1), 'guard', true)
  enemy.hp = 1
  assert(E.move(s, w, p, u, point(-2, 1)))
  assert(E.fight(s, w, p, u, enemy))
  assert(w.units.some((a) => a.owner === p.id && a.type === 'beetle'))
})

test('Artillery and mobile ranged units can move and fire in one turn', () => {
  for (const kind of ['artillery', 'archer', 'longbow', 'gunner']) {
    const { s, w, p, rival, point, u } = coast(kind)
    const enemy = E.recruit(s, w, rival, point(-3, 1), 'guard', true)
    assert(E.move(s, w, p, u, point(-2, 1)))
    assert(E.fight(s, w, p, u, enemy), kind)
    assert(enemy.hp < enemy.max)
  }
})

test('a battleship can move or fire and a rammer can do both', () => {
  for (const boat of ['battleship', 'rammer']) {
    const { s, w, p, rival, u, point } = embark()
    p.tech.push(boats[boat].tech)
    assert(E.upgradeBoat(s, w, p, u, boat))
    u.moved = u.acted = false
    const enemy = E.recruit(s, w, rival, point(2), 'guard', true)
    assert(E.move(s, w, p, u, point(1)))
    assert.equal(E.fight(s, w, p, u, enemy), boat === 'rammer')
  }
})
test('the wall bonus only applies to line infantry and guards', () => {
  for (const type of [
    'guard',
    'sword',
    'defender',
    'infantry',
    'rider',
    'archer',
    'catapult',
    'spy',
    'plane',
    'colossus',
  ]) {
    const { u, p, home } = coast(type)
    const armor = E.defenseValue(p, u, home)
    home.city.bonuses.push('wall')
    assert.equal(
      E.defenseValue(p, u, home) - armor,
      ['guard', 'sword', 'defender', 'infantry'].includes(type) ? 3 : 0,
    )
  }
})
test('the first four upgrades offer the requested reward pairs and each lineage gets its own guardian', () => {
  const pairs = [
    ['workshop', 'explorer'],
    ['resources', 'wall'],
    ['population', 'borders'],
    ['park', 'colossus'],
  ]
  for (let level = 2; level <= 8; level++)
    assert.deepEqual(new Set(bonusChoices(level)), new Set(pairs[Math.min(level - 2, 3)]))
  const unique = new Set()
  for (let tribe = 0; tribe < 100; tribe += 10) {
    const { s, w, p, home } = coast('guard', tribe)
    E.grow(s, w, home, 14)
    for (const key of ['workshop', 'resources', 'population', 'colossus']) assert(E.claimReward(s, key))
    assert.equal(w.units.length, 2)
    const u = w.units[1]
    assert.equal(u.type, eliteOf(p))
    assert.equal(E.stationary(u), u.type !== 'queen')
    assert.equal(E.stationary({ ...u, boat: 'rammer' }), false)
    assert.equal(unitName(u), rewardInfo(p, 'colossus')[0])
    assert.equal(E.mobile(p, u), 1)
    assert(u.max >= 37 && troops[u.type][1] === null)
    unique.add(u.type)
  }
  assert.equal(unique.size, 6)
})
test('Spaceflight gives access to espionage and leaves encryption an optional counter', () => {
  const s = E.newGame({ size: 'cluster', era: 'orbit' })
  const w = s.worlds[0],
    p = s.players[0],
    rival = s.players[1],
    target = E.cities(w, rival.id)[0]
  assert(E.has(p, 'cyber'))
  assert(!E.has(rival, 'security'))
  target.seen = true
  assert(E.mission(s, w, p, target, 'steal'))
  assert(E.research(s, rival, 'security'))
  delete p.operations
  assert(!E.mission(s, w, p, target, 'sabotage'))
})
