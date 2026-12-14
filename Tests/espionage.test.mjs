import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'

function board() {
  const s = E.newGame({ size: 'hearth', locals: 2, diameter: 10, seed: 321 })
  const w = s.worlds[0],
    [p, rival] = s.players
  const at = (q, r = 0) => E.at(w, q, r)
  for (const t of w.tiles)
    Object.assign(t, { type: 'plain', seen: true, site: null, res: null, city: null, work: null })
  w.units = []
  const target = at(2)
  E.capital(w, p, at(-3), 'Haven')
  E.capital(w, rival, target, 'Highbank')
  p.tech.push('espionage')
  return { s, w, p, rival, target, at }
}

test('scouts, legacy watchtowers, radar and embarkation never passively reveal spies', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  const guard = E.recruit(s, w, rival, target, 'guard', true)
  assert.equal(E.visibleUnitAt(w, p, at(1)), spy)
  assert.equal(E.visibleUnitAt(w, rival, at(1)), undefined)
  assert.deepEqual(E.targets(w, rival, guard), [])
  assert.equal(E.fight(s, w, rival, guard, spy), false)
  const scout = E.recruit(s, w, rival, at(0, 1), 'scout', true)
  assert.deepEqual(E.targets(w, rival, guard), [])
  scout.tile = at(-1).i
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  rival.tech.push('patrol', 'radar')
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  target.city.offline = 1
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  spy.boat = 'raft'
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  assert.equal(E.raid(s, w, p, spy, target), false)
})

test('movement into a concealed agent exposes it without stacking or revealing it in previews', () => {
  const { s, w, p, rival, at } = board()
  const spy = E.recruit(s, w, rival, at(0), 'spy', true)
  const guard = E.recruit(s, w, p, at(-1), 'guard', true)
  assert(E.moves(w, p, guard).includes(at(0)))
  assert(E.move(s, w, p, guard, at(0)))
  assert.equal(guard.tile, at(-1).i)
  assert(guard.moved && !guard.acted)
  assert.equal(E.visibleUnitAt(w, p, at(0)), spy)
  assert.deepEqual(E.targets(w, p, guard), [spy])
})

test('spies require research and travel under cover by raft', () => {
  const { s, w, p, rival, at } = board()
  p.tech = p.tech.filter((id) => id !== 'espionage')
  assert(!E.train(s, w, p, at(-3), 'spy'))
  assert(!E.train(s, w, p, at(-3), 'dissident'))
  p.tech.push('espionage', 'sailing')
  assert(E.train(s, w, p, at(-3), 'spy'))
  const spy = E.unitAt(w, at(-3))
  spy.acted = spy.moved = false
  const port = at(-2)
  port.type = 'water'
  assert(!E.move(s, w, p, spy, port))
  Object.assign(port, { work: 'port', parent: at(-3).i })
  assert(E.move(s, w, p, spy, port))
  assert.equal(spy.boat, 'raft')
  assert(!E.canSeeUnit(w, rival, spy))
  spy.moved = false
  assert(E.move(s, w, p, spy, at(-1)))
  assert(!spy.boat && !E.canSeeUnit(w, rival, spy))
})

test('no orders can be sent as an opposing, frozen or absent spy', () => {
  const { s, w, p, rival, at, target } = board()
  const agent = E.recruit(s, w, rival, at(1), 'spy', true)
  const treasury = p.gold
  assert(!E.raid(s, w, p, agent, target))
  agent.owner = p.id
  assert(!E.raid(s, w, p, { ...agent }, target))
  agent.frozen = 1
  assert(!E.raid(s, w, p, agent, target))
  agent.frozen = 0
  assert(!E.mission(s, w, p, target, 'steal'))
  assert.equal(p.gold, treasury)
  assert(!p.operations && !agent.acted)
})

test('a spy can move and raid a defended city in one turn, even against Encryption', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(0), 'spy', true)
  const garrison = E.recruit(s, w, rival, target, 'guard', true)
  at(1, 1).site = 'village'
  const dest = E.moves(w, p, spy)
  assert(!dest.includes(at(1, 1)) && !dest.includes(target))
  assert(!E.raid(s, w, p, spy, target))
  assert(E.move(s, w, p, spy, at(1)))
  rival.gold = 11
  rival.tech.push('security')
  const treasury = p.gold
  assert.deepEqual(E.spyTargets(w, p, spy), [target])
  assert(E.raid(s, w, p, spy, target))
  assert.equal(rival.gold, 0)
  assert.equal(p.gold, treasury + 11)
  assert(!p.operations)
  assert(!w.units.includes(spy))
  assert(!E.raid(s, w, p, spy, target))
  assert.equal(target.city.owner, rival.id)
  assert.equal(E.unitAt(w, target), garrison)
  assert.equal(garrison.hp, garrison.max)
  const saved = E.restore(E.serialize(s)).worlds[0].units
  assert(!saved.some((a) => a.id === spy.id))
  assert.equal(saved.filter((a) => a.type === 'dissident' && a.owner === 0).length, 2)
})

test('a raid can reuse the vacated spy tile, never stacks and respects the enhanced theft cap', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  const guard = E.recruit(s, w, p, at(2, 1), 'guard', true)
  for (const t of E.around(w, target)) if (t !== at(1) && t !== at(2, 1)) t.type = 'water'
  p.tech.push('signals')
  rival.gold = 29
  assert(E.raid(s, w, p, spy, target))
  assert.equal(rival.gold, 5)
  assert.equal(E.unitAt(w, at(2, 1)), guard)
  assert.equal(w.units.length, 2)
  const ally = E.unitAt(w, at(1))
  assert.equal(ally.type, 'dissident')
  assert(ally.acted && ally.moved)
  E.endTurn(s)
  assert(E.awaitingMove(p, ally))
})

test('spy raids on empty treasuries reveal the dissidents’ surroundings, with no remote cooldown', () => {
  const { s, w, p, rival, target, at } = board()
  for (const t of w.tiles) t.seen = false
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  rival.gold = 0
  assert(!at(4).seen)
  const money = p.gold
  assert(E.raid(s, w, p, spy, target))
  assert.equal(p.gold, money)
  assert(!p.operations)
  assert.equal(w.units.length, 2)
  assert(at(4).seen)
  for (const a of w.units) {
    assert.equal(a.type, 'dissident')
    assert(E.around(w, w.tiles[a.tile]).every((v) => v.seen))
  }
})

test('sabotage remains a remote option and disables income for two rival turns', () => {
  const { s, w, p, target } = board()
  p.tech.push('cyber')
  assert(E.mission(s, w, p, target, 'sabotage'))
  for (const turns of [2, 1, 0]) {
    E.endTurn(s)
    assert.equal(target.city.offline, turns)
  }
})

test('Cyber Warfare needs discovery, respects encryption and charges escalating fees across worlds', () => {
  const s = E.newGame({ size: 'cluster', locals: 2, diameter: 10, seed: 321 })
  const p = s.players[0],
    w = s.worlds[2],
    target = w.tiles.find((t) => t.city)
  const rival = s.players[target.city.owner]
  assert.equal(E.cities(w, p.id).length, 0)
  p.tech.push('cyber')
  p.gold = 0
  rival.gold = 50
  assert(!E.mission(s, w, p, target, 'steal'))
  E.survey(s, w, target, 1)
  p.gold = 0
  assert(!E.mission(s, w, p, target, 'sabotage'))
  rival.tech.push('security')
  for (const kind of ['steal', 'dissidents', 'sabotage']) assert(!E.mission(s, w, p, target, kind))
  rival.tech = rival.tech.filter((t) => t !== 'security')
  assert(E.mission(s, w, p, target, 'steal'))
  assert.equal(p.gold, 18)
  assert.equal(rival.gold, 32)
  assert.equal(p.operations.length, 1)
  assert(!E.mission(s, w, p, target, 'sabotage'))
  const local = E.cities(s.worlds[0], 1)[0]
  E.survey(s, s.worlds[0], local, 1)
  const balance = p.gold
  assert(E.sabotage(s, s.worlds[0], p, local))
  assert.equal(p.gold, balance - 12)
  const copy = E.restore(E.serialize(s))
  assert(!E.mission(copy, copy.worlds[w.id], copy.players[0], copy.worlds[w.id].tiles[target.i], 'steal'))
  E.endTurn(s)
  assert(!p.operations)
  p.gold = 18
  for (const t of E.around(w, target)) Object.assign(t, { type: 'plain', site: null })
  assert(E.mission(s, w, p, target, 'dissidents'))
  assert.equal(p.gold, 10)
  assert.equal(w.units.filter((u) => u.owner === p.id && u.type === 'dissident').length, 2)
})

test('AI uses a spy from the perimeter without occupying the enemy city', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, rival, at(0), 'spy', true)
  rival.tech.push('espionage')
  rival.gold = 0
  p.gold = 30
  E.autoWorld(s, w, rival)
  assert.equal(E.distance(w.tiles[spy.tile], at(-3)), 1)
  assert.equal(at(-3).city.owner, p.id)
  assert.equal(target.city.owner, rival.id)
  assert.equal(rival.gold, 18)
  assert(!w.units.includes(spy))
  assert.equal(w.units.filter((a) => a.owner === rival.id && a.type === 'dissident').length, 2)
})
