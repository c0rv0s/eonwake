import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { techById, troops } from '../Game/content.mjs'
import { workLevel, workName, templeSteps, templeCap } from '../Game/economy.mjs'
import { negotiate, atPeace } from '../Game/diplomacy.mjs'
import { balance } from '../Tools/balance.mjs'

function board() {
  const s = E.newGame({ size: 'hearth', tribe: 0, locals: 2, diameter: 16, seed: 90210 })
  const w = s.worlds[0],
    [p, b] = s.players
  const at = (x, y = 0) => E.at(w, x, y)
  for (const t of w.tiles)
    Object.assign(t, { type: 'plain', res: null, city: null, site: null, work: null, seen: true })
  w.units = []
  const home = at(0, 2),
    enemy = at(-7, -7)
  E.capital(w, p, home, 'Hill', 1, true)
  E.capital(w, b, enemy, 'Light')
  home.city.bonuses.push('borders')
  p.gold = 1000
  p.tech = [
    'cultivation',
    'mining',
    'forestry',
    'riding',
    'masonry',
    'sailing',
    'guilds',
    'irrigation',
    'steel',
    'trade',
    'lore',
    'forage',
  ]
  return { s, w, p, b, at, home, enemy }
}
function total(c) {
  return (c.level * (c.level + 1)) / 2 - 1 + c.pop - (c.deficit || 0)
}
test('plain harvest costs 2 for 1 and no empty meadow can be farmed', () => {
  const { s, w, p, at, home } = board()
  for (const [i, type, res] of [
    [-1, 'plain', 'fruit'],
    [0, 'forest', 'game'],
    [1, 'water', 'fish'],
  ]) {
    const tile = Object.assign(at(i), { type, res })
    const g = p.gold,
      n = total(home.city)
    assert(E.develop(s, w, p, tile, 'gather'))
    assert.equal(p.gold, g - 2)
    assert.equal(total(home.city), n + 1)
    assert(!E.develop(s, w, p, tile, 'gather'))
    assert(!E.develop(s, w, p, tile, 'farm'))
  }
})
test('two mills and three mines power a +5 market, including after demolition and rebuild', () => {
  const { s, w, p, at, home } = board()
  const build = (x, y, key) => assert(E.develop(s, w, p, at(x, y), key), key)
  const lumber = (y) => {
    at(-2, y).type = 'forest'
    build(-2, y, 'camp')
  }
  const mine = (y) => {
    Object.assign(at(2, y), { type: 'peak', res: 'ore' })
    build(2, y, 'mine')
  }
  lumber(0)
  build(-1, 1, 'sawmill')
  build(0, 1, 'market')
  const money = () => E.income(s, p).gold - E.cityGold(home.city, p)
  assert.equal(money(), 1)
  mine(0)
  build(1, 1, 'forge')
  mine(1)
  mine(2)
  lumber(1)
  assert.equal(workLevel(w, at(-1, 1)), 2)
  assert.equal(workLevel(w, at(1, 1)), 3)
  assert.equal(money(), 5)
  assert.equal(total(home.city), 2 + 2 + 6 + 6)
  const earned = s.rewards.length
  assert(E.demolish(s, w, p, at(2, 1)))
  assert.equal(at(2, 1).res, 'ore')
  assert.equal(total(home.city), 12)
  assert.equal(money(), 4)
  build(2, 1, 'mine')
  assert.equal(total(home.city), 16)
  assert.equal(s.rewards.length, earned)
  assert.equal(money(), 5)
  assert(E.demolish(s, w, p, at(1, 1)))
  assert.equal(total(home.city), 10)
  assert.equal(money(), 2)
})
test('a windmill can reach level eight, counts corners and gives one per adjacent farm', () => {
  const { s, w, p, at, home } = board()
  const hub = at(0, 1)
  E.capital(w, p, at(0, 3), 'Hill')
  at(0, 3).city.bonuses.push('borders')
  home.city = null
  E.capital(w, p, at(0, -1), 'Coast')
  at(0, -1).city.bonuses.push('borders')
  assert(!E.develop(s, w, p, hub, 'windmill'))
  for (const t of E.around(w, hub)) {
    assert(E.shape(s, w, p, t, 'plant'))
    assert(E.shape(s, w, p, t, 'burn'))
    assert.equal(t.res, 'wheat')
    assert(!E.develop(s, w, p, t, 'gather'))
    assert(E.develop(s, w, p, t, 'farm'))
  }
  assert(E.develop(s, w, p, hub, 'windmill'))
  assert.equal(hub.grant, 8)
  assert(E.demolish(s, w, p, at(1, 1)))
  assert.equal(hub.grant, 7)
  assert.equal(at(1, 1).res, 'wheat')
})
test('planting and burning require ownership, research, bare terrain and funds', () => {
  const { s, w, p, at } = board()
  p.tech = []
  assert(!E.shape(s, w, p, at(0), 'plant'))
  p.tech.push('forage')
  assert(!E.shape(s, w, p, at(-5), 'plant'))
  p.gold = 2
  assert(!E.shape(s, w, p, at(0), 'plant'))
  p.gold = 20
  assert(E.shape(s, w, p, at(0), 'plant'))
  assert(!E.shape(s, w, p, at(0), 'burn'))
  p.tech.push('steel')
  assert(E.shape(s, w, p, at(0), 'burn'))
  assert(!E.shape(s, w, p, at(0), 'plant'))
})
test('temples mature on owner turns, pause offline and stop at 500 points', () => {
  const { s, w, p, at, home } = board()
  const start = E.cityPoints(s, p)
  p.tech.push('matter', 'diplomacy')
  assert(negotiate(s, p, s.players[1], 'peace'))
  for (const [x, type, name] of [
    [-2, 'plain', 'Temple'],
    [-1, 'forest', 'Forest temple'],
    [0, 'water', 'Ocean temple'],
    [1, 'peak', 'Mountain temple'],
  ]) {
    const v = at(x)
    v.type = type
    const before = p.gold
    assert(E.develop(s, w, p, v, 'temple'))
    assert.equal(workName(v), name)
    assert.equal(before - p.gold, 20)
  }
  while (s.rewards.length) assert(E.claimReward(s, 'workshop'))
  const extra = () => E.cityPoints(s, p) - start - (home.city.level - 1) * 50
  assert.equal(extra(), 400)
  home.city.offline = 1
  for (let n = 0; n < templeSteps; n++) E.endTurn(s)
  assert.equal(extra(), 400)
  E.endTurn(s)
  assert.equal(extra(), 800)
  for (let n = 0; n < templeSteps * templeCap; n++) E.endTurn(s)
  assert.equal(extra(), 2000)
  const copy = E.restore(E.serialize(s))
  assert.equal(E.cityPoints(copy, copy.players[0]), E.cityPoints(s, p))
  assert(E.demolish(s, w, p, at(0)))
  assert.equal(extra(), 1500)
})
test('a bridge spans one water tile, carries a road, and cannot vanish under a unit', () => {
  const { s, w, p, at, home } = board()
  const t = at(0, 1)
  t.type = 'water'
  for (const v of E.around(w, t)) if (v !== home) v.type = 'water'
  assert(!E.buildBridge(s, w, p, t))
  at(0).type = 'plain'
  const u = E.recruit(s, w, p, home, 'guard', true)
  assert(!E.moves(w, p, u).includes(t))
  assert(E.buildBridge(s, w, p, t))
  assert.equal(t.bridge, 'r')
  assert(E.buildRoad(s, w, p, at(0)))
  assert(E.moves(w, p, u).includes(at(0)))
  assert(E.move(s, w, p, u, t))
  assert(!u.boat)
  assert(!E.demolish(s, w, p, t))
  u.tile = home.i
  assert(E.demolish(s, w, p, t))
  assert.equal(t.type, 'water')
  assert(!t.road)
})
test('price is based on all owned cities and stops rising at twelve', () => {
  const { s, w, p, at } = board()
  const t = techById.writing
  assert.equal(E.researchPrice(s, p, t), t.cost)
  for (let i = 1; i <= 14; i++) {
    E.capital(w, p, at(i - 7, 5), 'Annex')
    assert.equal(E.researchPrice(s, p, t), Math.ceil(t.cost * (1 + Math.min(i, 11) / 4)))
  }
  p.gold = E.researchPrice(s, p, t) - 1
  assert(!E.research(s, p, t.id))
  p.gold++
  assert(E.research(s, p, t.id))
  assert.equal(p.gold, 0)
})
test('a treaty protects both sides, including raids, cyber missions, city captures, fleets, and AI', () => {
  const { s, w, p, b, at, enemy } = board()
  const u = E.recruit(s, w, p, at(-6, -6), 'guard', true)
  const v = E.recruit(s, w, b, enemy, 'guard', true)
  const spy = E.recruit(s, w, p, at(-6, -7), 'spy', true)
  const fleet = { owner: 0, star: 0, node: 0, hp: 20 },
    other = { ...fleet, node: 1, owner: 1 }
  s.fleets = [fleet, other]
  assert(E.canDuel(s, p, fleet, other))
  assert(!negotiate(s, p, b, 'peace'))
  p.tech.push('diplomacy', 'cyber', 'espionage')
  const base = E.income(s, p).gold
  assert(negotiate(s, p, b, 'embassy'))
  assert(!negotiate(s, p, b, 'embassy'))
  assert.equal(E.income(s, p).gold, base + 2)
  assert(negotiate(s, p, b, 'peace'))
  assert(atPeace(b, p.id))
  assert.equal(E.income(s, p).gold, base + 4)
  assert(!E.canDuel(s, p, fleet, other))
  assert(!E.canDuel(s, b, other, fleet))
  assert(!E.fight(s, w, p, u, v))
  assert(!E.fight(s, w, b, v, u))
  assert(!E.raid(s, w, p, spy, enemy))
  assert(!E.mission(s, w, p, enemy, 'steal'))
  assert(!negotiate(s, p, b, 'break'))
  E.autoWorld(s, w, b)
  assert.equal(u.hp, u.max)
  v.tile = at(-7, -6).i
  u.tile = enemy.i
  u.captureTile = enemy.i
  assert(!E.capture(s, w, p, u))
  s.turn++
  assert(negotiate(s, p, b, 'break'))
  assert(!atPeace(b, p.id))
  assert(E.canDuel(s, p, fleet, other))
  assert(E.raid(s, w, p, spy, enemy))
  assert.equal(E.income(s, p).gold, base + 2)
})
test('old campaigns retain earned technology without migrating twice', () => {
  const { s, p, w, at } = board()
  const tank = E.recruit(s, w, p, at(1), 'tank')
  tank.max = 22
  tank.hp = 11
  delete s.rules
  p.tech = ['diplomacy', 'patrol']
  const once = E.restore(E.serialize(s))
  assert.deepEqual(once.players[0].tech, ['diplomacy', 'startrade'])
  assert.equal(once.worlds[0].units[0].max, 34)
  assert.equal(once.worlds[0].units[0].hp, 17)
  assert.equal(E.serialize(E.restore(E.serialize(once))), E.serialize(once))
})
test('attack increases by era and modern units decisively outclass older ones on open ground', () => {
  const { fights, eras } = balance()
  const hit = (a, b) => fights.find((v) => v.type === a && v.enemy === b)
  for (const [k, unit] of Object.entries(troops)) assert(unit[9] >= 1, k)
  for (let i = 1; i < eras.length; i++) assert(eras[i].attack > eras[i - 1].attack, eras[i].age)
  for (const k of ['gunner', 'infantry', 'tank'])
    for (const target of ['guard', 'longbow']) assert.equal(hit(k, target).hits, 1)
  assert.equal(hit('guard', 'tank').damage, 1)
  assert(hit('tank', 'tank').hits > 1)
  assert(hit('spear', 'rider').damage > hit('guard', 'rider').damage)
  assert(hit('knight', 'longbow').damage > hit('sword', 'longbow').damage)
})
