import { paintBoard } from '../Game/art.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { tribes, troops } from '../Game/content.mjs'

function setup(options = {}) {
  const s = E.newGame({ size: 'hearth', ...options }),
    w = s.worlds[0],
    p = s.players[0]
  return [s, w, p, E.cities(w, 0)[0]]
}
test('all 100 tribes and all starting eras have one capital, one warrior and a 5×5 view', () => {
  for (const { id } of tribes) {
    const [s, w, p, c] = setup({
      tribe: id,
      era: id % 2 ? 'orbit' : 'dawn',
      seed: id + 960,
      diameter: E.diameters[id % 6],
      size: id % 8 ? 'hearth' : id === 0 ? 'galaxy' : 'cluster',
      locals: id % 5 === 0 ? 16 : 3,
    })
    assert.equal(s.fleets.length, 0)
    assert.equal(s.worlds.flatMap((v) => v.tiles.filter((a) => a.seen)).length, 25)
    for (const t of w.tiles) {
      assert.equal(t.seen, E.distance(t, c) <= 2)
      assert.equal(E.influence(w, t) === c, E.distance(t, c) <= 1)
    }
    assert(E.moves(w, p, E.unitAt(w, c)).length > 0)
    for (const v of s.worlds) {
      assert.equal(v.units.length, v.tiles.filter((t) => t.city).length)
      for (const u of v.units) {
        assert.equal(v.tiles[u.tile].city.owner, u.owner)
        assert.equal(troops[u.type][0], 'Warrior')
        assert(!u.moved && !u.acted)
      }
    }
  }
})
test('unseen terrain blocks movement previews until the warrior explores', () => {
  const [s, w, p, c] = setup({ tribe: 4 }),
    u = E.unitAt(w, c)
  const adjacent = E.moves(w, p, u)[0]
  assert(E.move(s, w, p, u, adjacent))
  assert.equal(w.tiles.filter((a) => a.seen).length, 25)
  const before = p.gold
  assert(!E.train(s, w, p, c, 'scout'))
  assert.equal(p.gold, before)
  assert.equal(E.unitAt(w, c), undefined)
  // Preserve the movement check for a Scout in a pre-update save.
  E.recruit(s, w, p, c, 'scout')
  const scout = E.unitAt(w, c)
  scout.acted = scout.moved = false
  assert(E.moves(w, p, scout).every((t) => t.seen))
  assert.equal(E.mobile(p, { type: 'rider' }), 4)
})
test('city rewards persist across a save and cannot be skipped or claimed twice', () => {
  const [s, w, p, c] = setup()
  E.grow(s, w, c, 2)
  E.endTurn(s)
  assert.equal(s.turn, 1)
  assert.equal(E.claimReward(s, 'wall'), false)
  const loaded = E.restore(E.serialize(s))
  const before = E.income(loaded, loaded.players[0]).gold
  assert(E.claimReward(loaded, 'workshop'))
  assert.equal(E.income(loaded, loaded.players[0]).gold, before + 1)
  assert.equal(E.claimReward(loaded, 'workshop'), false)
  assert.equal(loaded.rewards.length, 0)
  E.endTurn(loaded)
  assert.equal(loaded.turn, 2)
})
test('explorer charts a route, treasury pays once and borders require level four', () => {
  const [s, w, p, c] = setup()
  E.grow(s, w, c, 5)
  const before = p.gold
  let result = E.claimReward(s, 'explorer')
  assert(result.route.length > 0 && result.route.length <= 16)
  assert(result.route.every((i) => w.tiles[i].seen))
  assert.equal(w.units.filter((u) => u.owner === 0).length, 1)
  assert(E.claimReward(s, 'resources'))
  assert.equal(p.gold, before + 5)
  let v = w.tiles.find((a) => E.distance(a, c) === 2 && !E.influence(w, a))
  assert(v)
  E.grow(s, w, c, 4)
  assert.equal(E.influence(w, v), null)
  assert(E.claimReward(s, 'borders'))
  assert.equal(E.influence(w, v), c)
  assert(v.seen)
})
test('walls reduce damage, population chains to level five, parks stack, elite units use a free square', () => {
  const [s, w, p, c] = setup()
  E.grow(s, w, c, 11)
  assert(E.claimReward(s, 'workshop'))
  const a = w.units.find((u) => u.owner === 1),
    b = E.unitAt(w, c)
  a.type = 'tank'
  const damage = E.damage(s, w, a, b)
  assert(E.claimReward(s, 'wall'))
  assert.equal(E.damage(s, w, a, b), damage - 3)
  assert(E.claimReward(s, 'population'))
  assert.equal(c.city.level, 5)
  assert.equal(s.rewards[0].level, 5)
  const points = E.cityPoints(s, p),
    gold = E.income(s, p).gold
  assert(E.claimReward(s, 'park'))
  assert.equal(E.cityPoints(s, p), points + 250)
  assert.equal(E.income(s, p).gold, gold + 1)
  E.grow(s, w, c, 13)
  assert(E.claimReward(s, 'park'))
  assert.equal(E.cityPoints(s, p), points + 600)
  assert(E.claimReward(s, 'colossus'))
  const elite = w.units.find((u) => u.type === 'colossus')
  assert(elite && elite.max === 40 && elite.acted)
  assert.equal(E.unitAt(w, c), b)
  assert.equal(E.distance(c, w.tiles[elite.tile]), 1)
  w.units = w.units.filter((u) => u !== b)
  assert(!E.train(s, w, p, c, 'colossus'))
})
test('old saves keep their existing borders and do not create new pending rewards', () => {
  const [s, w, p, c] = setup()
  delete s.rewards
  for (const t of w.tiles) if (t.city) delete t.city.bonuses
  c.city.level = 3
  const restored = E.restore(E.serialize(s))
  assert.deepEqual(restored.rewards, [])
  assert.deepEqual(restored.worlds[0].tiles[c.i].city.bonuses, ['borders'])
})
test('AI upgrades never expose terrain or queue a human reward', () => {
  const [s, w, p, c] = setup(),
    enemy = E.cities(w, 1)[0]
  E.grow(s, w, enemy, 20)
  assert(enemy.city.bonuses.length >= 5)
  assert.equal(s.rewards.length, 0)
  assert.equal(w.tiles.filter((t) => t.seen).length, 25)
})

test('the fog renders land and water identically, including coastlines', () => {
  const [s, w] = setup({ tribe: 50, diameter: 10 })
  function render(type) {
    for (const t of w.tiles) if (!t.seen) t.type = type
    const output = []
    const paint = new Proxy(
      {
        canvas: { width: 1400, height: 1000 },
        measureText: () => ({ width: 52 }),
        createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }),
      },
      {
        get(target, k) {
          return target[k] ?? ((...args) => output.push([k, ...args]))
        },
        set(target, k, v) {
          output.push([k, v])
          target[k] = v
          return true
        },
      },
    )
    paintBoard(paint, s, w, { x: 700, y: 500, k: 1, selected: null, dest: new Set(), victims: new Set() })
    return JSON.stringify(output)
  }
  const water = render('water')
  assert(render('peak') === water)
  assert(render('forest') === water)
})
