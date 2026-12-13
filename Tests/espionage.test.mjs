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

test('spies vanish from the board and target lists until spotted by scouts or watchtowers', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  const guard = E.recruit(s, w, rival, target, 'guard', true)
  assert.equal(E.visibleUnitAt(w, p, at(1)), spy)
  assert.equal(E.visibleUnitAt(w, rival, at(1)), undefined)
  assert.deepEqual(E.targets(w, rival, guard), [])
  assert.equal(E.fight(s, w, rival, guard, spy), false)
  const scout = E.recruit(s, w, rival, at(0, 1), 'scout', true)
  assert.deepEqual(E.targets(w, rival, guard), [spy])
  scout.tile = at(-1).i
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  rival.tech.push('patrol')
  assert.equal(E.canSeeUnit(w, rival, spy), true)
  target.city.offline = 1
  assert.equal(E.canSeeUnit(w, rival, spy), false)
  spy.boat = 'raft'
  assert.equal(E.canSeeUnit(w, rival, spy), true)
  assert.equal(E.mission(s, w, p, target, 'steal', spy), false)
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

test('spies require research and travel openly by raft until they disembark', () => {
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
  assert(E.canSeeUnit(w, rival, spy))
  spy.moved = false
  assert(E.move(s, w, p, spy, at(-1)))
  assert(!spy.boat && !E.canSeeUnit(w, rival, spy))
})

test('no orders can be sent as an opposing, frozen or absent spy', () => {
  const { s, w, p, rival, at, target } = board()
  const agent = E.recruit(s, w, rival, at(1), 'spy', true)
  const treasury = p.gold
  assert(!E.mission(s, w, p, target, 'steal', agent))
  agent.owner = p.id
  assert(!E.mission(s, w, p, target, 'steal', { ...agent }))
  agent.frozen = 1
  assert(!E.mission(s, w, p, target, 'steal', agent))
  agent.frozen = 0
  assert(!E.mission(s, w, p, target, 'steal'))
  assert.equal(p.gold, treasury)
  assert(!p.hack && !agent.acted)
})

test('field agent can move then steal crowns, cannot capture a village or city, and saves cooldown and exposure', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(0), 'spy', true)
  at(1, 1).site = 'village'
  const dest = E.moves(w, p, spy)
  assert(!dest.includes(at(1, 1)) && !dest.includes(target))
  assert(!E.mission(s, w, p, target, 'steal', spy))
  assert(E.move(s, w, p, spy, at(1)))
  rival.gold = 11
  rival.tech.push('security')
  const treasury = p.gold
  assert(E.mission(s, w, p, target, 'steal', spy))
  assert.equal(rival.gold, 0)
  assert.equal(p.gold, treasury + 11)
  assert.equal(p.hack, 0)
  assert(spy.acted && E.canSeeUnit(w, rival, spy))
  assert(!E.mission(s, w, p, target, 'sabotage', spy))
  const restored = E.restore(E.serialize(s))
  const agent = restored.worlds[0].units[0]
  assert.equal(agent.cooldown, 3)
  assert.equal(agent.exposed, 2)
})

test('signals shortens recovery and sabotage disables income for two rival turns', () => {
  const { s, w, p, rival, target, at } = board()
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  p.tech.push('signals')
  rival.gold = 26
  const treasury = p.gold
  assert(E.mission(s, w, p, target, 'sabotage', spy))
  assert.equal(p.gold, treasury)
  assert.equal(rival.gold, 26)
  assert.equal(spy.cooldown, 2)
  E.endTurn(s)
  assert.equal(target.city.offline, 2)
  assert.equal(spy.cooldown, 1)
  assert(!E.mission(s, w, p, target, 'steal', spy))
  E.endTurn(s)
  assert.equal(target.city.offline, 1)
  assert.equal(spy.cooldown, 0)
  assert(!E.canSeeUnit(w, rival, spy))
  E.endTurn(s)
  assert.equal(target.city.offline, 0)
})

test('dissidents need free land, never displace allies and wait before acting', () => {
  const { s, w, p, target, at } = board()
  const spy = E.recruit(s, w, p, at(1), 'spy', true)
  for (const t of E.around(w, target)) if (t !== at(1)) t.type = 'water'
  assert(!E.mission(s, w, p, target, 'dissidents', spy))
  assert(!spy.acted)
  at(2, 1).type = 'forest'
  assert(E.mission(s, w, p, target, 'dissidents', spy))
  const dissident = E.unitAt(w, at(2, 1))
  assert.equal(w.units.length, 2)
  assert.equal(dissident.type, 'dissident')
  assert.equal(dissident.owner, p.id)
  assert(dissident.acted && dissident.moved)
})

test('Cyber Warfare needs discovery, respects encryption and shares one cooldown across worlds', () => {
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
  assert(!E.mission(s, w, p, target, 'sabotage'))
  rival.tech.push('security')
  for (const kind of ['steal', 'dissidents', 'sabotage']) assert(!E.mission(s, w, p, target, kind))
  rival.tech = rival.tech.filter((t) => t !== 'security')
  assert(E.mission(s, w, p, target, 'steal'))
  assert.equal(p.gold, 18)
  assert.equal(rival.gold, 32)
  assert.equal(p.hack, 4)
  const local = E.cities(s.worlds[0], 1)[0]
  E.survey(s, s.worlds[0], local, 1)
  assert(!E.sabotage(s, s.worlds[0], p, local))
  p.hack = 0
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
  assert(spy.acted && spy.exposed)
})
