import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as E from '../Game/engine.mjs'
import { importantReports, replayTiming, watchOrders, industryLevels, industryGains } from '../Game/feedback.mjs'
import { inputs } from '../Game/economy.mjs'

function game() {
  const s = E.newGame({ size: 'hearth', locals: 2, seed: 123, diameter: 16 })
  const w = s.worlds[0],
    [p, rival] = s.players
  const at = (x, y = 0) => E.at(w, x, y)
  w.units = []
  for (const t of w.tiles) {
    delete t.claim
    Object.assign(t, { city: null, type: 'plain', seen: true, site: null, res: null })
  }
  E.capital(w, p, at(0), 'Citadel', 1, true)
  E.capital(w, rival, at(6), 'Reach', 1, true)
  p.gold = 200
  rival.met = true
  rival.gold = 0
  s.events = []
  return { s, w, p, rival, at }
}

test('all processors grow once for each matching neighbor, including corners', () => {
  for (const [work, sources] of Object.entries(inputs)) {
    const { w, at } = game()
    const hub = Object.assign(at(2), { work, parent: at(0).i })
    for (const [i, t] of E.around(w, hub).entries()) {
      const before = industryLevels(w)
      Object.assign(t, { work: sources[i % sources.length], parent: at(0).i })
      assert.deepEqual(industryGains(w, before), [{ tile: hub.i, from: i, level: i + 1 }], work)
    }
  }
})

test('a new source grows a mill and its market, but removal and revealing fog give no cue', () => {
  const { s, w, p, at } = game()
  const home = at(0), camp = at(-1), mill = at(0, 1), market = at(1, 1)
  p.tech.push('forestry', 'guilds', 'trade')
  at(-1, 1).type = camp.type = 'forest'
  assert(E.develop(s, w, p, at(-1, 1), 'camp'))
  const empty = industryLevels(w)
  assert(E.develop(s, w, p, mill, 'sawmill'))
  assert.deepEqual(industryGains(w, empty), [{ tile: mill.i, from: 0, level: 1 }])
  assert(E.develop(s, w, p, market, 'market'))
  const before = industryLevels(w)
  assert(E.develop(s, w, p, camp, 'camp'))
  assert.deepEqual(industryGains(w, before), [mill, market].map((t) => ({ tile: t.i, from: 1, level: 2 })))
  const grown = industryLevels(w)
  assert(E.demolish(s, w, p, camp))
  assert.deepEqual(industryGains(w, grown), [])
  home.seen = false
  const hidden = industryLevels(w)
  home.seen = true
  assert.deepEqual(industryGains(w, hidden), [])
})

test('one trade report carries both ends, including losses and multiple changes in the same turn', () => {
  const { s, w, p, at } = game()
  E.capital(w, p, at(4), 'Haven')
  p.tech.push('riding')
  for (let i = 1; i <= 3; i++) assert(E.buildRoad(s, w, p, at(i)))
  assert(E.demolish(s, w, p, at(2)))
  assert.equal(s.events.length, 2)
  for (const [i, delta] of [
    [0, -1],
    [1, 1],
  ]) {
    const event = s.events[i]
    assert.equal(event.kind, i ? 'connected' : 'disconnected')
    assert.equal(event.tile, at(4).i)
    assert.equal(event.capital, at(0).i)
    assert.deepEqual(event.changes, [
      { tile: at(0).i, delta },
      { tile: at(4).i, delta },
    ])
  }
  assert(s.events[0].id > s.events[1].id)
})

test('city selection traces only surveyed trade links back to the original capital', () => {
  const { s, w, p, rival, at } = game()
  const home = at(0), bay = at(-5), fort = at(3)
  E.capital(w, p, bay, 'Bay')
  E.capital(w, p, fort, 'Fort')
  for (const t of [at(1), at(2), at(1, 1)]) t.road = true
  for (let x = -4; x < 0; x++) at(x).type = 'water'
  Object.assign(at(-1), { work: 'port', parent: home.i })
  Object.assign(at(-4), { work: 'port', parent: bay.i })
  E.syncTrade(s, w)
  assert.equal(home.city.trade, 2)
  const trace = (t) => E.tradeRoutes(w, p, t).map((link) => link.path.map((v) => v.q))
  assert.deepEqual(trace(fort), [[3, 2], [2, 1], [1, 0]])
  assert.deepEqual(trace(bay), [[-5, -4], [-4, -3, -2, -1], [-1, 0]])
  assert.equal(trace(home).length, 6)
  assert.equal(E.tradeRoutes(w, p, home).filter((l) => l.sea).length, 1)
  assert.deepEqual(E.tradeRoutes(w, rival, home), [])
  at(-3).seen = false
  assert.deepEqual(trace(bay), [])
  assert.equal(trace(home).length, 3)
  assert.equal(home.city.trade, 2)
  at(-3).seen = true
  at(-3).type = 'plain'
  assert.deepEqual(trace(bay), [])
  home.city.owner = rival.id
  assert.deepEqual(trace(fort), [])
})

test('the turn reports capped healing, actual income, a promotion, restored production, a temple and a recharged power once', () => {
  const { s, w, p, at } = game()
  const u = E.recruit(s, w, p, at(0), 'guard', true)
  Object.assign(u, { hp: u.max - 2, kills: 3, promotion: 'pending' })
  E.capital(w, p, at(4), 'Haven')
  Object.assign(at(3), { work: 'temple', parent: at(4).i, templeLevel: 1, templeTurns: 2 })
  at(0).city.offline = 1
  p.power = 1
  const gains = []
  const quiet = E.restore(E.serialize(s))
  const initial = p.gold
  E.endTurn(s, {
    recover(w, u, amount) {
      gains.push([w.id, u.id, amount])
    },
    income(amount) {
      gains.push(amount)
    },
  })
  E.endTurn(quiet)
  assert.deepEqual(gains, [[0, u.id, 2], p.gold - initial])
  assert.deepEqual(s.events.map((e) => e.kind).sort(), ['power', 'restored', 'temple', 'veteran'])
  assert.equal(s.events.find((e) => e.kind === 'temple').tile, at(3).i)
  assert.equal(s.events.find((e) => e.kind === 'veteran').unit, u.id)
  assert.deepEqual(s.events, quiet.events)
  E.endTurn(s)
  assert(
    !s.events.some((e) => e.turn === s.turn && ['power', 'restored', 'temple', 'veteran'].includes(e.kind)),
  )
})

test('passive repairs describe the HP actually restored, and a full ship is silent', () => {
  const s = E.newGame({ size: 'galaxy', systems: 1, locals: 2, seed: 93, era: 'orbit' })
  const p = s.players[0]
  p.gold = 500
  assert(E.launch(s, p, 0, true))
  for (const enemy of s.players.slice(1)) enemy.alive = false
  const f = s.fleets[0]
  f.hp = f.max - 3
  f.moved = f.spent = false
  const gains = []
  for (let i = 0; i < 2; i++)
    E.endTurn(s, {
      repair(f, n) {
        gains.push([f.id, n])
      },
    })
  assert.deepEqual(gains, [[f.id, 3]])
})

test('a successful enemy operation names the target and its effect, a failed repeat adds nothing', () => {
  const { s, w, rival, at } = game()
  rival.gold = 100
  rival.tech.push('cyber')
  assert(E.mission(s, w, rival, at(0), 'sabotage'))
  assert(!E.mission(s, w, rival, at(0), 'steal'))
  assert.equal(s.events.length, 1)
  const e = s.events[0]
  assert.equal(e.kind, 'cyber')
  assert.equal(e.tile, at(0).i)
  assert.match(e.msg, /Citadel disrupted for 2 turns/)
})

test('only reaching a new age creates a milestone when buying technology', () => {
  const { s, p } = game()
  assert(E.research(s, p, 'mining'))
  assert.deepEqual(s.events, [])
  assert(E.research(s, p, 'masonry'))
  assert(E.research(s, p, 'writing'))
  assert.deepEqual(
    s.events.map((e) => e.kind),
    ['age'],
  )
})

test('urgent alerts lead while shown hits and ordinary log entries do not create banners', () => {
  const events = ['temple', 'connected', 'cyber', 'loss', 'damage', 'age', undefined].map((kind) => ({
    kind,
  }))
  const alerts = importantReports(events, (e) => e.kind === 'damage')
  assert.deepEqual(
    alerts.map((e) => e.kind),
    ['age', 'cyber', 'loss', 'connected', 'temple'],
  )
  assert.equal(events[0].kind, 'temple')
})

test('simultaneous auto-orders count riders once, join real paths and leave other worlds out of view', () => {
  const w = {},
    other = {},
    rider = {},
    remote = {}
  const orders = watchOrders(w)
  for (const [map, u] of [
    [w, rider],
    [other, remote],
  ]) {
    orders.action(map, 'move', 1, u, [0, 1])
    orders.action(map, 'attack', 4, u)
    orders.action(map, 'move', 2, u, [1, 2])
  }
  assert.equal(orders.moves.size, 1)
  assert.deepEqual(orders.moves.get(rider).path, [0, 1, 2])
  assert.equal(orders.summary(), '2 moved · 2 attacks')
})

test('replay pace preserves short turns and limits busy turns including scouts', () => {
  assert.equal(replayTiming([{ duration: 310 }]).speed, 1)
  for (const [kind, limit] of [
    ['attack', 1900],
    ['scout', 1450],
  ]) {
    const frames = Array(90).fill({ kind, duration: 240 })
    assert(Math.abs(90 * 240 * replayTiming(frames).speed - limit) < 0.001)
  }
})
