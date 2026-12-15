import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { eliteOf, treeFor, troops, techs, quantum, techById } from '../Game/content.mjs'
import { cultures, cultureOf, createCultures } from '../Game/cultures.mjs'

function setup(tribe) {
  const s = E.newGame({ size: 'hearth', seed: 342, tribe, locals: 2, diameter: 16 })
  const w = s.worlds[0],
    p = s.players[0],
    c = E.cities(w, 0)[0]
  const at = (x, y) => E.at(w, c.q + x, c.r + y)
  const act = (t, key) => E.nativeAction(s, w, p, t, key)
  const options = (t) => E.nativeOptions(s, w, p, t)
  const learn = () => {
    p.gold = 1000
    for (const t of cultureOf(p).path.slice(1)) assert(E.research(s, p, t.id), t.id)
  }
  return { s, w, p, c, at, act, options, learn }
}

test('each path starts unlocked, has a unique unit and can only be learned by its lineage', () => {
  const all = techs.concat(
    quantum,
    Object.values(cultures).flatMap((c) => c.path),
  )
  assert.equal(Object.keys(techById).length, all.length)
  for (const [lineage, culture] of Object.entries(cultures)) {
    const { s, w, p, c, options, learn } = setup(Number(lineage) * 10)
    assert.equal(culture.path.length, 8)
    assert.equal(treeFor(p).length, techs.length + 8)
    assert(culture.path.every((t) => t.lineage === Number(lineage)))
    assert.equal(culture.path[0].cost, 0)
    assert(E.has(p, culture.path[0].id))
    assert(E.around(w, c).some((t) => options(t).some((a) => a.key === culture.path[0].id && !a.blocked)))
    assert.equal(eliteOf(p), culture.elite)
    assert.equal(troops[culture.unit][6], culture.path[2].id)
    assert(!E.has(p, troops[culture.unit][6]))
    p.gold = 1000
    assert(!E.research(s, p, culture.path.at(-1).id))
    learn()
    assert(E.has(p, troops[culture.unit][6]))
  }
  const { s, p, at, options } = setup(0)
  assert.equal(treeFor(p).length, techs.length)
  p.gold = 1000
  for (const { path } of Object.values(cultures)) assert(!E.research(s, p, path[0].id))
  assert.deepEqual(options(at(1, 0)), [])
})

test('hives earn income and hatch only into open, explored land', () => {
  const { s, w, p, c, at, act, learn } = setup(10)
  const t = at(1, 0),
    before = E.income(s, p)
  assert(act(t, 'brood'))
  assert.equal(t.work, 'hive')
  assert.equal(t.parent, c.i)
  assert.equal(t.res, null)
  assert.equal(c.city.pop, 1)
  assert.equal(E.income(s, p).gold, before.gold + 1)
  const brood = () => w.units.filter((u) => u.type === 'beetle')
  assert.equal(brood().length, 2)
  assert(brood().every((u) => w.tiles[u.tile].seen && w.tiles[u.tile].type !== 'water' && u.acted))
  learn()
  assert(!act(t, 'broodcall'))
  s.turn++
  E.survey(s, w, t, 1)
  assert(act(t, 'broodcall'))
  assert(!act(t, 'broodcall'))
  assert(brood().length > 2)
  assert.equal(brood().at(-1).max, troops.beetle[2] + 5)
  assert.equal(new Set(w.units.map((u) => u.tile)).size, w.units.length)
})

test('fairies charm Wildlife and can grow new woodland for stronger stags and sprites', () => {
  const { w, p, c, at, act, learn } = setup(30)
  const t = at(0, -1),
    meadow = at(1, -1)
  assert(act(t, 'charm'))
  assert.equal(t.res, null)
  assert.equal(E.unitAt(w, t).type, 'stag')
  assert(E.unitAt(w, t).moved)
  learn()
  p.gold = 100
  assert(act(meadow, 'wildwood'))
  assert.equal(meadow.type, 'forest')
  assert.equal(meadow.res, 'game')
  assert.equal(c.city.pop, 1)
  assert(act(meadow, 'charm'))
  const stag = E.unitAt(w, meadow)
  assert(!stag.moved && !stag.acted)
  assert.equal(stag.hp, troops.stag[2] + 6)
  assert(w.units.some((u) => u.type === 'sprite'))
})

test('harvesting and enchanting are paid alternatives that consume the same Wildlife', () => {
  for (const enchant of [true, false]) {
    const { s, w, p, c, at, act, options } = setup(30)
    const t = at(0, -1)
    p.gold = 2
    assert.equal(options(t)[0].cost, 3)
    assert(options(t)[0].blocked)
    assert(!act(t, 'charm'))
    assert.equal(t.res, 'game')
    assert.equal(p.gold, 2)
    p.gold = 10
    const harvest = () => E.develop(s, w, p, t, 'gather')
    if (enchant) {
      assert(act(t, 'charm'))
      assert(!harvest())
      assert.equal(E.unitAt(w, t).type, 'stag')
      assert.equal(c.city.pop, 0)
      assert.equal(p.gold, 7)
    } else {
      assert(harvest())
      assert(!act(t, 'charm'))
      assert(!E.unitAt(w, t))
      assert.equal(c.city.pop, 1)
      assert.equal(p.gold, 8)
    }
    assert.equal(t.res, null)
  }
})

test('nearby troops and Animal calls cannot enchant unclaimed Wildlife until the border expands', () => {
  const { s, w, p, c, at, act, options, learn } = setup(30)
  const wild = Object.assign(at(0, -2), { type: 'forest', res: 'game', site: null, seen: true })
  const guard = E.unitAt(w, c)
  assert.equal(E.influence(w, wild), null)
  function outside() {
    const gold = p.gold
    assert.deepEqual(options(wild), [])
    assert(!act(wild, 'charm'))
    assert.equal(p.gold, gold)
    assert.equal(wild.res, 'game')
    assert(!E.unitAt(w, wild))
  }
  guard.tile = at(0, -1).i
  outside()
  learn()
  outside()
  guard.tile = c.i
  outside()
  E.grow(s, w, c, 9)
  for (const reward of ['workshop', 'resources', 'borders']) assert(E.claimReward(s, reward))
  assert.equal(E.influence(w, wild), c)
  guard.tile = at(0, 1).i
  assert.equal(options(wild)[0].cost, 3)
  guard.tile = c.i
  assert.equal(options(wild)[0].cost, 2)
  p.gold = 2
  assert(act(wild, 'charm'))
  assert.equal(p.gold, 0)
  assert.equal(E.unitAt(w, wild).type, 'stag')
})

test('Sylvan rivals also need to claim Wildlife, even beside their troops', () => {
  const { nativeAI } = createCultures(E)
  const { s, w } = setup(0)
  const ai = s.players[1]
  Object.assign(ai, { tribe: 30, tech: ['charm', 'sympathy'], gold: 10 })
  const home = E.cities(w, ai.id)[0]
  for (const t of E.sightTiles(w, home, 2)) t.res = null
  const wild = E.at(w, home.q, home.r + 2)
  Object.assign(wild, { type: 'forest', res: 'game' })
  E.unitAt(w, home).tile = E.at(w, home.q, home.r + 1).i
  assert.equal(E.influence(w, wild), null)
  assert(!nativeAI(s, w, ai))
  assert(!E.nativeAction(s, w, ai, wild, 'charm'))
  assert.equal(ai.gold, 10)
  home.city.bonuses.push('borders')
  wild.claim = home.i
  assert(nativeAI(s, w, ai))
  assert.equal(E.unitAt(w, wild).type, 'stag')
  assert.equal(ai.gold, 8)
})

test('enchanting respects fog, disabled cities, rival ownership and invisible spies', () => {
  const { s, w, p, c, at, act, options, learn } = setup(30)
  const wild = at(0, -1)
  learn()
  wild.seen = false
  assert.deepEqual(options(wild), [])
  assert(!act(wild, 'charm'))
  wild.seen = true
  c.city.offline = 2
  assert(!act(wild, 'charm'))
  c.city.offline = 0
  c.city.owner = 1
  assert.deepEqual(options(wild), [])
  assert(!act(wild, 'charm'))
  c.city.owner = 0
  const preview = options(wild),
    gold = p.gold
  assert(preview.some((a) => a.key === 'charm' && !a.blocked))
  const spy = E.recruit(s, w, s.players[1], wild, 'spy')
  assert.deepEqual(options(wild), preview)
  assert(!act(wild, 'charm'))
  assert.equal(p.gold, gold)
  assert.equal(E.unitAt(w, wild), spy)
  assert.equal(wild.res, 'game')
})

test('reef income, healing and island raising share the same shoal', () => {
  const { s, w, p, c, at, act, learn } = setup(50)
  learn()
  p.gold = 100
  const t = at(-1, 0),
    before = p.gold
  assert(act(t, 'coral'))
  assert.equal(t.work, 'reef')
  assert.equal(t.parent, c.i)
  assert.equal(c.city.level, 2)
  assert.equal(p.gold, before + 6 - 3)
  assert(w.tiles.filter((t) => t.seen).length > 25)
  assert(!act(t, 'atoll'))
  assert(E.claimReward(s, 'workshop'))
  const ship = E.recruit(s, w, p, t, 'guard')
  ship.boat = 'raft'
  ship.hp -= 7
  assert(act(t, 'lagoon'))
  assert.equal(ship.hp, ship.max - 1)
  assert(!act(t, 'lagoon'))
  assert(!act(t, 'clearReef'))
  assert(!act(t, 'atoll'))
  const open = at(1, -1)
  assert(act(open, 'canals'))
  ship.tile = open.i
  const income = E.income(s, p)
  assert(act(t, 'atoll'))
  assert.equal(t.type, 'plain')
  assert(!t.work)
  assert.equal(E.income(s, p).gold, income.gold - 3)
})

test('living minerals can regrow crystals to heal squads and awaken a Golem', () => {
  const { s, w, p, c, at, act, learn } = setup(60)
  const u = E.unitAt(w, c),
    t = at(-1, 0)
  u.hp = 1
  assert(act(t, 'devour'))
  assert.equal(u.hp, 5)
  assert.equal(c.city.level, 2)
  assert.equal(c.city.pop, 1)
  assert(E.claimReward(s, 'workshop'))
  learn()
  assert(!act(t, 'deepveins'))
  s.turn++
  assert(act(t, 'deepveins'))
  const before = p.gold
  assert(act(t, 'devour'))
  assert.equal(E.unitAt(w, t).type, 'golem')
  assert.equal(p.gold, before + 8 - 2)
  assert.equal(u.hp, Math.min(13, u.max))
})

test('winter court makes walkable ice but cannot strand a unit or flood a harbor', () => {
  const { s, w, p, c, at, act } = setup(80)
  const u = E.unitAt(w, c),
    t = at(-1, 0)
  assert(!E.move(s, w, p, u, t))
  p.gold = 1
  assert(!act(t, 'frost'))
  assert.equal(p.gold, 1)
  assert.equal(t.type, 'water')
  p.gold = 2
  assert(act(t, 'frost'))
  assert.equal(p.gold, 0)
  assert(E.move(s, w, p, u, t))
  assert(!u.boat)
  assert(!act(t, 'thaw'))
  assert.equal(t.type, 'ice')
  const port = Object.assign(at(1, -1), { type: 'water', work: 'port', parent: c.i })
  p.gold = 10
  assert(!act(port, 'frost'))
})

test('frozen shoals survive a save and return intact on thawing', () => {
  const { s, w, p, at, act, learn } = setup(80)
  const t = at(-1, 0)
  t.res = 'fish'
  assert(!act(t, 'frost'))
  learn()
  const gold = p.gold
  assert(act(t, 'frost'))
  assert.equal(p.gold, gold - 1)
  assert.equal(t.res, null)
  assert(!act(t, 'icepeak'))
  assert(w.tiles.filter((t) => t.seen).length > 25)
  const save = E.restore(E.serialize(s))
  const world = save.worlds[0],
    ice = world.tiles[t.i]
  assert(E.nativeAction(save, world, save.players[0], ice, 'thaw'))
  assert.equal(ice.type, 'water')
  assert.equal(ice.res, 'fish')
  assert(!ice.frozenCatch)
})

test('AI uses its own terrain powers without granting the player free vision', () => {
  const { nativeAI } = createCultures(E)
  for (const [tribe, type, res] of [
    [10, 'plain', 'fruit'],
    [30, 'forest', 'game'],
    [50, 'water', 'fish'],
    [60, 'peak', 'ore'],
    [80, 'water', null],
  ]) {
    const { s, w } = setup(0)
    const ai = s.players[1],
      home = E.cities(w, 1)[0]
    const tiles = E.around(w, home)
    Object.assign(tiles[0], { type, res })
    if (tribe === 50) Object.assign(tiles[1], { type: 'water', res: null })
    ai.tribe = tribe
    ai.tech = cultureOf(ai).path.map((t) => t.id)
    ai.gold = 100
    const seen = w.tiles.filter((t) => t.seen).length
    assert(nativeAI(s, w, ai), tribe.toString())
    if (tribe === 50) assert.equal(ai.gold, 103)
    else if (tribe === 60) assert.equal(ai.gold, 106)
    else assert(ai.gold < 100)
    assert.equal(w.tiles.filter((t) => t.seen).length, seen)
    assert.equal(new Set(w.units.map((u) => u.tile)).size, w.units.length)
  }
})

test('a farmed resource can be harvested immediately, then replanted on later turns', () => {
  for (const [tribe, prepare, plant, resource] of [
    [10, null, 'fruiting', 'fruit'],
    [30, null, 'wildwood', 'game'],
    [50, 'canals', 'shoals', 'fish'],
    [60, null, 'uplift', 'ore'],
  ]) {
    const { s, w, p, at, act, learn } = setup(tribe)
    p.gold = 100
    const t = at(1, -1)
    assert(!act(t, plant))
    learn()
    // Leave the new peak vacant so Crystal can regrow after Stone feast.
    if (tribe === 60) p.tech = p.tech.filter((tech) => tech !== 'heartforge')
    if (prepare) assert(act(t, prepare))
    assert(act(t, plant))
    assert.equal(t.res, resource)
    assert(resource === 'ore' ? act(t, 'devour') : E.develop(s, w, p, t, 'gather'))
    if (s.rewards.length) assert(E.claimReward(s, 'workshop'))
    const replant = tribe === 60 ? 'deepveins' : plant
    const gold = p.gold
    assert(!act(t, replant))
    assert.equal(p.gold, gold)
    s.turn++
    assert(act(t, replant))
    assert.equal(t.res, resource)
  }
})

test('a full swarm hatches a wasp, but blocked nest sites cost nothing', () => {
  const { s, w, p, c, at, act, learn } = setup(10)
  learn()
  const t = at(1, 0),
    before = p.gold
  E.survey(s, w, t, 1)
  const sites = [t, ...E.around(w, t).filter((a) => !a.city)]
  for (const tile of sites) tile.type = 'water'
  t.type = 'plain'
  E.recruit(s, w, p, t, 'guard')
  assert(!act(t, 'brood'))
  assert.equal(p.gold, before)
  assert.equal(t.res, 'fruit')
  for (const tile of sites) tile.type = 'plain'
  assert(act(t, 'brood'))
  assert.equal(c.city.level, 2)
  assert.equal(w.units.filter((u) => u.type === 'beetle').length, 3)
  assert.equal(w.units.filter((u) => u.type === 'wasp').length, 1)
})

test('mountains and glaciers can only be raised after removing the road', () => {
  for (const [tribe, type, order] of [[60, 'plain', 'uplift'], [80, 'ice', 'icepeak']]) {
    const { s, w, p, at, act, learn } = setup(tribe)
    learn()
    p.tech.push('riding')
    const tile = Object.assign(at(1, -1), { type, res: null })
    assert(E.buildRoad(s, w, p, tile))
    assert(!act(tile, order))
    assert(E.demolish(s, w, p, tile))
    assert(act(tile, order))
    assert.equal(tile.type, 'peak')
  }
})

test('unoccupied ice can become a glacier or a Frostling outpost', () => {
  const { w, p, at, act, learn } = setup(80)
  p.gold = 100
  learn()
  const glacier = at(-1, 0)
  assert(act(glacier, 'frost'))
  assert(act(glacier, 'icepeak'))
  assert.equal(glacier.type, 'peak')
  assert.equal(glacier.res, 'ore')
  assert(!act(glacier, 'thaw'))
  const outpost = Object.assign(at(1, -1), { type: 'water' })
  assert(act(outpost, 'frost'))
  assert(act(outpost, 'coldcall'))
  assert.equal(E.unitAt(w, outpost).type, 'frostling')
  assert(!act(outpost, 'thaw'))
  assert(!act(outpost, 'icepeak'))
})
