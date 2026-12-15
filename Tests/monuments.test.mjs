import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { monuments, monumentIds } from '../Game/monuments.mjs'
import { workName } from '../Game/economy.mjs'
import { negotiate } from '../Game/diplomacy.mjs'

function board() {
  const s = E.newGame({ size: 'hearth', locals: 2, seed: 109 })
  const [p, rival] = s.players,
    w = s.worlds[0]
  w.units = []
  for (const t of w.tiles) {
    delete t.claim
    Object.assign(t, { type: 'plain', seen: true, city: null, res: null, site: null, work: null })
  }
  const at = (q, r = 0) => E.at(w, q, r)
  const home = at(0)
  E.capital(w, p, home, 'Haven', 1, true)
  E.capital(w, rival, at(-7, -7), 'Reach', 1, true)
  p.gold = 1000
  p.tech = ['mining', 'riding', 'sailing', 'forestry', 'cultivation', 'watch', 'writing', 'math']
  rival.power = 50
  rival.gold = 0
  rival.rate = 0
  return { s, p, rival, w, home, at }
}

test('seven distinct technologies gate seven monuments, including the level 5 guardian milestone', () => {
  const { s, w, p, home } = board()
  assert.equal(monumentIds.length, 7)
  assert.equal(new Set(monumentIds.map((id) => monuments[id].tech)).size, 7)
  E.grow(s, w, home, 14)
  assert.equal(home.city.level, 5)
  assert.deepEqual(Object.keys(p.monuments.earned), [])
  assert(E.research(s, p, 'masonry'))
  assert.deepEqual(Object.keys(p.monuments.earned), ['spire'])
  for (const key of ['workshop', 'wall', 'borders', 'park']) assert(E.claimReward(s, key))
  assert.equal(p.monuments.earned.spire, 'new')
  delete p.monuments
  const legacy = E.restore(E.serialize(s))
  assert.deepEqual(Object.keys(legacy.players[0].monuments.earned), ['spire'])
  assert.equal(legacy.players[0].monuments.kills, 0)
  assert.equal(legacy.players[0].monuments.peace, 0)
})

test('Grand Exchange requires five simultaneous capital routes and survives disconnection', () => {
  const { s, w, p, at, home } = board()
  assert(E.research(s, p, 'trade'))
  for (const [q, r] of [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ]) {
    E.capital(w, p, at(q * 2, r * 2), 'Port')
    assert(!p.monuments.earned.exchange)
    assert(E.buildRoad(s, w, p, at(q, r)))
  }
  assert.equal(home.city.trade, 4)
  assert(!p.monuments.earned.exchange)
  E.capital(w, p, at(4), 'Bay')
  assert(E.buildRoad(s, w, p, at(3)))
  assert.equal(home.city.trade, 5)
  assert.equal(p.monuments.earned.exchange, 'new')
  assert(E.demolish(s, w, p, at(3)))
  assert.equal(monuments.exchange.progress(s), 4)
  assert.deepEqual(Object.keys(p.monuments.earned), ['exchange'])
})

test('the kill count includes every defender and survives losses and research', () => {
  const { s, w, p, rival, at, home } = board()
  const defender = E.recruit(s, w, p, home, 'colossus', true)
  for (let i = 0; i < 10; i++) {
    const enemy = E.recruit(s, w, rival, at(1), 'guard', true)
    enemy.hp = 1
    assert(E.fight(s, w, rival, enemy, defender))
    assert(!w.units.includes(enemy))
    assert.equal(p.monuments.kills, i + 1)
  }
  assert(!p.monuments.earned.arch)
  w.units = []
  const save = E.restore(E.serialize(s))
  assert(E.research(save, save.players[0], 'steel'))
  assert.deepEqual(Object.keys(save.players[0].monuments.earned), ['arch'])
  assert.equal(save.players[0].monuments.kills, 10)
})

test('peace begins with Diplomacy, ignores retaliation and resets on a hostile order', () => {
  const { s, w, p, rival, home, at } = board()
  E.endTurn(s)
  assert.equal(p.monuments.peace, 0)
  assert(E.research(s, p, 'trade'))
  assert(E.research(s, p, 'diplomacy'))
  const u = E.recruit(s, w, p, home, 'colossus', true)
  const enemy = E.recruit(s, w, rival, at(1), 'guard', true)
  enemy.hp = 1
  assert(E.fight(s, w, rival, enemy, u))
  E.endTurn(s)
  assert.equal(p.monuments.peace, 1)
  const other = E.recruit(s, w, rival, at(1), 'guard', true)
  assert(E.fight(s, w, p, u, other))
  assert.equal(p.monuments.peace, 0)
  E.endTurn(s)
  assert.equal(p.monuments.peace, 0)
  assert(negotiate(s, p, rival, 'peace'))
  for (let i = 1; i <= 5; i++) {
    assert(!p.monuments.earned.bell)
    E.endTurn(s)
    assert.equal(p.monuments.peace, i)
  }
  assert.equal(p.monuments.earned.bell, 'new')
})

test('owning six farms, maturing a temple and exploring three vaults grant separate awards', () => {
  const { s, w, p, at } = board()
  for (const x of [-1, 0, 1]) {
    at(x, 1).res = 'wheat'
    assert(E.develop(s, w, p, at(x, 1), 'farm'))
  }
  assert(!p.monuments.earned.harvest)
  assert(E.research(s, p, 'irrigation'))
  assert(E.claimReward(s, 'workshop'))
  assert(E.claimReward(s, 'wall'))
  for (const x of [-1, 0, 1]) {
    assert(!p.monuments.earned.harvest)
    at(x, -1).res = 'wheat'
    assert(E.develop(s, w, p, at(x, -1), 'farm'))
  }
  assert.equal(p.monuments.earned.harvest, 'new')
  assert(E.claimReward(s, 'borders'))
  assert(E.research(s, p, 'lore'))
  assert(E.develop(s, w, p, at(1), 'temple'))
  Object.assign(at(1), { templeLevel: 4, templeTurns: 2 })
  assert(!p.monuments.earned.flame)
  E.endTurn(s)
  assert.equal(p.monuments.earned.flame, 'new')
  assert(E.research(s, p, 'optics'))
  for (const x of [2, 5, -5]) {
    assert(!p.monuments.earned.compass)
    at(x).site = 'ruin'
    const unit = E.recruit(s, w, p, at(x), 'guard', true)
    unit.captureTile = unit.tile
    assert(E.explore(s, w, p, unit))
    assert(!E.explore(s, w, p, unit))
  }
  assert.equal(p.monuments.earned.compass, 'new')
  assert.deepEqual(Object.keys(p.monuments.earned).sort(), ['compass', 'flame', 'harvest'])
})

test('a saved monument is a free improvement on a clear meadow or coast, once per campaign', () => {
  for (const type of ['plain', 'water']) {
    const { s, p, rival, w, home, at } = board()
    const site = at(1)
    site.type = type
    assert(E.research(s, p, 'masonry'))
    assert(!E.develop(s, w, p, site, 'spire'))
    home.city.level = 4
    E.grow(s, w, home, 5)
    assert(E.claimReward(s, 'colossus'))
    E.endTurn(s)
    const other = at(4)
    E.capital(w, p, other, 'Port')
    const target = at(5)
    target.type = type
    const saved = E.restore(E.serialize(s))
    const world = saved.worlds[0],
      player = saved.players[0],
      t = world.tiles[target.i]
    player.gold = 0
    assert(!E.develop(saved, world, player, target, 'spire'))
    assert(!E.develop(s, w, rival, target, 'spire'))
    assert(E.selectableTile(saved, world, player, t))
    assert(E.canDevelop(world, player, t, 'spire'))
    assert(E.develop(saved, world, player, t, 'spire'))
    assert.equal(player.gold, 0)
    assert.equal(workName(t), 'Crown Spire')
    assert.equal(t.parent, other.i)
    assert.equal(t.grant, 3)
    const city = world.tiles[other.i].city
    assert.equal(city.level, 2)
    assert.equal(city.pop, 1)
    assert.equal(world.tiles[home.i].city.pop, 0)
    assert.deepEqual(saved.rewards, [{ world: 0, tile: other.i, level: 2 }])
    assert(E.claimReward(saved, 'workshop'))
    assert(!E.develop(saved, world, player, world.tiles[site.i], 'spire'))
    assert(E.demolish(saved, world, player, t))
    assert.equal(city.deficit, 2)
    E.grow(saved, world, world.tiles[home.i], 6)
    const again = E.restore(E.serialize(saved))
    assert.equal(again.players[0].monuments.earned.spire, 'placed')
    assert(!E.canDevelop(again.worlds[0], again.players[0], again.worlds[0].tiles[t.i], 'spire'))
  }
})

test('invalid sites leave the improvement available, including ocean inside expanded borders', () => {
  const { s, p, w, home, at } = board()
  p.tech.push('masonry')
  home.city.level = 4
  E.grow(s, w, home, 5)
  assert(E.claimReward(s, 'park'))
  const tile = at(1)
  for (const change of [
    { type: 'peak' },
    { type: 'forest' },
    { type: 'ice' },
    { type: 'bridge', bridge: 'r' },
    { work: 'farm' },
    { site: 'ruin' },
    { site: 'village' },
    { res: 'fruit' },
    { seen: false },
    { type: 'water', res: 'fish' },
    { type: 'water', work: 'port' },
  ]) {
    const before = { ...tile }
    Object.assign(tile, change)
    assert(!E.develop(s, w, p, tile, 'spire'))
    for (const k of Object.keys(change)) delete tile[k]
    Object.assign(tile, before)
  }
  for (const t of [home, at(5), at(-6, -6)]) assert(!E.develop(s, w, p, t, 'spire'))
  home.city.offline = 1
  assert(!E.develop(s, w, p, tile, 'spire'))
  home.city.offline = 0
  home.city.bonuses.push('borders')
  const ocean = at(2)
  for (const t of [ocean, ...E.around(w, ocean)]) t.type = 'water'
  assert.equal(E.influence(w, ocean), home)
  assert(!E.develop(s, w, p, ocean, 'spire'))
  assert(E.develop(s, w, p, tile, 'spire'))
})

test('a monument can trigger a second achievement and a city choice in a single build', () => {
  const { s, w, p, home, at } = board()
  p.tech.push('masonry')
  p.monuments.kills = 10
  assert(E.research(s, p, 'steel'))
  Object.assign(home.city, { level: 4, pop: 3 })
  assert(E.develop(s, w, p, at(1), 'arch'))
  assert.equal(home.city.level, 5)
  assert.equal(home.city.pop, 1)
  assert.deepEqual(p.monuments.earned, { arch: 'placed', spire: 'new' })
  assert(E.claimReward(s, 'park'))
  assert(!E.develop(s, w, p, at(1), 'spire'))
  assert(E.develop(s, w, p, at(-1), 'spire'))
  assert.equal(home.city.pop, 4)
})

test('orbital combat shares the kill count and peace streak with the surface', () => {
  const s = E.newGame({ seed: 93, size: 'galaxy', era: 'orbit', systems: 2, locals: 2 })
  const [p, rival] = s.players
  assert(E.launch(s, p, 0, true, 0))
  assert(E.launch(s, rival, 0, true, 0))
  const [fleet, enemy] = s.fleets
  const map = E.orbitalMap(s, 0)
  enemy.node = map.nodes[fleet.node].links.find((i) => !map.nodes[i].solid)
  enemy.hp = 1
  Object.assign(p.monuments, { kills: 9, peace: 4 })
  assert(E.duel(s, p, fleet, enemy))
  assert.equal(p.monuments.earned.arch, 'new')
  assert.equal(p.monuments.peace, 0)
  assert(!E.duel(s, p, fleet, enemy))
  assert.equal(p.monuments.kills, 10)
})

test('the same improvement cannot be built on another planet after losing its city', () => {
  const s = E.newGame({ seed: 93, size: 'galaxy', era: 'orbit', systems: 2, locals: 2 })
  const [p, rival] = s.players
  const [w, moon] = s.worlds
  const [home] = E.cities(w, 0)
  const city = E.at(moon, 0, 0)
  E.capital(moon, p, city, 'Farshore')
  E.survey(s, moon, city, 2)
  const tile = Object.assign(E.at(moon, 1, 0), { type: 'plain', res: null, site: null })
  home.city.level = 4
  E.grow(s, w, home, 5)
  assert(E.claimReward(s, 'park'))
  assert(E.develop(s, moon, p, tile, 'spire'))
  assert(E.claimReward(s, 'workshop'))
  const invader = E.recruit(s, moon, rival, city, 'guard', true)
  invader.captureTile = invader.tile
  assert(E.capture(s, moon, rival, invader))
  assert.equal(tile.work, 'spire')
  assert.equal(moon.tiles[tile.parent].city.owner, rival.id)
  assert(!E.around(w, home).some((t) => E.canDevelop(w, p, t, 'spire')))
  assert.equal(p.monuments.earned.spire, 'placed')
})
