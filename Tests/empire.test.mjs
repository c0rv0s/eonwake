import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../Game/engine.mjs'
import { tribes, techs, troops, works, techById } from '../Game/content.mjs'

const setup = (options = {}) => {
  const s = E.newGame(options)
  return [s, s.worlds[0], s.players[0]]
}
function valid(s) {
  const seen = new Set()
  for (const w of s.worlds) {
    assert.equal(new Set(w.units.map((u) => u.tile)).size, w.units.length)
    for (let u of w.units) {
      assert(!seen.has(u.id))
      seen.add(u.id)
      assert(u.hp > 0 && u.hp <= u.max)
      assert(s.players[u.owner].alive)
      assert(w.tiles[u.tile])
    }
    for (let t of w.tiles) {
      if (t.city) assert(s.players[t.city.owner].alive)
      if (t.work) assert(w.tiles[t.parent].city)
    }
  }
  for (const f of s.fleets) {
    assert(!seen.has(f.id))
    seen.add(f.id)
    assert(f.hp > 0 && f.hp <= f.max && s.players[f.owner].alive)
    assert(s.stars[f.star])
  }
  for (const p of s.players) {
    assert(Number.isFinite(p.gold) && p.gold >= 0 && !('science' in p))
    assert.equal(p.alive, E.income(s, p).count > 0)
  }
}
test('100 unique combinations spawn across 64 planets with a connected square grid and star chart', () => {
  let [s, w] = setup({ size: 'galaxy', tribe: 58 })
  assert.equal(s.players.length, 100)
  assert.equal(new Set(s.players.map((p) => p.tribe)).size, 100)
  assert.equal(new Set(tribes.map((p) => p.name)).size, 100)
  assert.equal(s.worlds.length, 64)
  for (const world of s.worlds) {
    assert(world.tiles.filter((t) => t.city).length <= E.localCapacity(world.diameter))
  }
  assert.equal(w.tiles.length, 256)
  assert.equal(E.at(w, 0, 0).n.length, 8)
  assert.equal(E.at(w, -8, 7).n.length, 3)
  for (let a of E.around(w, E.at(w, 0, 0))) assert.equal(E.distance(E.at(w, 0, 0), a), 1)
  let stars = new Set([0])
  for (let i of stars)
    for (let j of s.stars[i].links) {
      assert(s.stars[j].links.includes(i))
      stars.add(j)
    }
  assert.equal(stars.size, 32)
  valid(s)
})
test('seeded generation and saved turns are reproducible', () => {
  let [a] = setup({ seed: 76 }),
    [b] = setup({ seed: 76 })
  E.endTurn(a)
  E.endTurn(b)
  assert.deepEqual(a, b)
  let restored = JSON.parse(JSON.stringify(b))
  E.endTurn(a)
  E.endTurn(restored)
  assert.deepEqual(a, restored)
})
test('a legacy scout reveals fog and can capture a village on the following turn', () => {
  const [s, w, p] = setup(),
    u = w.units[0],
    village = w.tiles.find((t) => t.site === 'village')
  const start = E.around(w, village).find((t) => !E.unitAt(w, t) && !t.city && !t.site)
  // Keep rival frost powers out of the movement test.
  for (const rival of s.players.slice(1)) rival.power = 2
  u.type = 'scout'
  u.tile = start.i
  E.survey(s, w, start, 1)
  const count = w.tiles.filter((t) => t.seen).length
  assert(E.move(s, w, p, u, village))
  assert(!village.city)
  assert.equal(village.site, 'village')
  assert(!E.capture(s, w, p, u))
  assert(w.tiles.filter((t) => t.seen).length > count)
  assert(!E.move(s, w, p, u, start))
  assert.equal(E.income(s, p).count, 1)
  E.endTurn(s)
  assert(!u.moved)
  assert(!village.city)
  assert(E.capture(s, w, p, u))
  assert.equal(village.city.owner, 0)
  assert(u.moved && u.acted)
  assert.equal(E.income(s, p).count, 2)
})
test('harvest, farm, level up, train and respect resource gates', () => {
  let [s, w, p] = setup(),
    c = E.cities(w, 0)[0]
  const a = E.around(w, c).find((t) => t.res === 'fruit')
  assert(E.develop(s, w, p, a, 'gather'))
  assert(!E.develop(s, w, p, a, 'gather'))
  assert(!E.develop(s, w, p, a, 'farm'))
  const field = E.around(w, c).find((t) => t.res === 'wheat') ?? Object.assign(a, { res: 'wheat' })
  assert(E.develop(s, w, p, field, 'farm'))
  assert.equal(c.city.level, 2)
  assert.equal(p.gold, 6)
  assert(!E.train(s, w, p, c, 'robot'))
  assert(!E.train(s, w, p, c, 'guard'))
  assert(E.claimReward(s, 'workshop'))
  const warrior = E.unitAt(w, c)
  assert(E.move(s, w, p, warrior, E.moves(w, p, warrior)[0]))
  assert(E.train(s, w, p, c, 'guard'))
  assert(!E.train(s, w, p, c, 'guard'))
  assert(E.unitAt(w, c).acted)
  valid(s)
})
test('all standard ages and units are reachable through research with prerequisites', () => {
  let [s, w, p] = setup()
  p.gold = 10000
  assert(!E.research(s, p, 'orbit'))
  for (let t of techs) if (!E.has(p, t.id)) assert(E.research(s, p, t.id), t.name)
  for (let data of Object.values(troops))
    if (!techById[data[6]]?.lineage && techById[data[6]]?.age !== 10) assert(E.has(p, data[6]))
  for (let data of Object.values(works)) if (!techById[data[2]]?.lineage) assert(E.has(p, data[2]))
  assert.equal(p.age, 9)
  assert(s.worlds.every((w) => w.tiles.every((t) => t.seen)))
  assert(!E.research(s, p, 'ai'))
})
test('all 100 civilizations can use their power, with cooldown enforced', () => {
  for (let f of tribes) {
    let [s, w, p] = setup({ tribe: f.id, size: 'hearth' })
    let a = w.tiles[w.units[0].tile]
    assert(E.power(s, w, p, a), f.name)
    assert(!E.power(s, w, p, a))
    assert.equal(p.power, f.trait === 9 ? 4 : 6)
  }
})
test('a military victory requires occupation until the next turn', () => {
  let [s, w, p] = setup({ size: 'hearth', locals: 3 })
  w.units = w.units.filter((a) => !a.owner)
  E.recruit(s, w, p, E.around(w, E.cities(w, 0)[0])[0], 'guard', true)
  for (let j of [1, 2]) {
    let target = E.cities(w, j)[0]
    w.units[j - 1].tile = target.i
  }
  assert.equal(E.checkEnd(s), null)
  E.endTurn(s)
  assert.equal(E.checkEnd(s), null)
  for (const u of w.units.filter((u) => u.owner === 0)) assert(E.capture(s, w, p, u))
  assert.equal(s.outcome, 'victory')
  valid(s)
})
test('ranged attacks, retaliation and distinct activation costs', () => {
  let [s, w, p] = setup(),
    a = w.units[0],
    b = w.units[2]
  a.type = 'archer'
  a.tile = E.at(w, 0, 1).i
  E.survey(s, w, w.tiles[a.tile], 2)
  b.type = 'guard'
  b.tile = E.at(w, 2, 1).i
  assert(E.fight(s, w, p, a, b))
  assert.equal(a.hp, a.max)
  assert(b.hp < b.max)
  assert(!E.fight(s, w, p, a, b))
  b.hp = b.max
  a.acted = false
  b.tile = E.at(w, 1, 1).i
  assert(E.fight(s, w, p, a, b))
  assert(a.hp < a.max)
})
test('defenders clear an occupied capital before chasing neutral villages', () => {
  let [s, w, p] = setup({ difficulty: 2 }),
    home = E.cities(w, 0)[0]
  let invader = w.units.find((u) => u.owner === 1)
  E.unitAt(w, home).tile = E.around(w, home)[0].i
  invader.tile = home.i
  invader.hp = 3
  E.autoWorld(s, w, p)
  assert(!w.units.includes(invader))
  assert.equal(E.unitAt(w, home)?.owner, p.id)
})
test('network raids disrupt production and encryption blocks the next one', () => {
  let [s, w, p] = setup(),
    city = E.cities(w, 1)[0]
  E.survey(s, w, city, 1)
  p.tech.push('cyber')
  let old = p.gold
  assert(E.sabotage(s, w, p, city))
  assert(p.gold === old - 8 && city.city.offline > 0)
  p.gold = 100
  delete p.operations
  city.city.offline = 0
  s.players[1].tech.push('security')
  assert(!E.sabotage(s, w, p, city))
})
test('orbital combat, jumping, surface invasion, and first contact', () => {
  const [s, w, p] = setup({ era: 'orbit' })
  // Keep the destination pre-spaceflight while the local blockade develops.
  for (const rival of s.players.slice(s.locals)) {
    rival.gold = 0
    rival.tech = rival.tech.filter((k) => !['orbit', 'sentries', 'lances'].includes(k))
  }
  assert.equal(s.fleets.length, 0)
  assert(E.launch(s, p, 0, true))
  assert(E.launch(s, s.players[1], 0, true))
  let f = s.fleets.find((a) => !a.owner),
    b = s.fleets.find((a) => a.owner && a.star === 0)
  let empty = s.worlds[1],
    site = E.dropSites(empty)[0]
  assert.equal(E.orbitDistance(s, f, b), 1)
  assert(!E.canLand(s, p, f, w))
  assert(!E.land(s, p, f, empty, site))
  assert(E.duel(s, p, f, b))
  assert(b.hp < b.max && f.hp < f.max && f.spent)
  assert(s.players[b.owner].met)
  assert(!E.duel(s, p, f, b))
  assert(E.launch(s, p, 0))
  f = s.fleets.at(-1)
  const next = s.stars[0].links[0]
  assert(!E.jump(s, p, f, next))
  E.endTurn(s)
  assert(E.jump(s, p, f, next))
  let planet = s.worlds[s.stars[next].worlds[0]]
  assert(planet.known)
  assert(planet.tiles.every((t) => t.seen))
  E.endTurn(s)
  assert(!E.canLand(s, p, f, planet))
  const approach = E.orbitMoves(s, p, f).find((n) => n.world === planet.id)
  assert(approach && E.fly(s, p, f, approach.id))
  const beachhead = E.dropSites(planet, p)[0]
  assert(E.land(s, p, f, planet, beachhead))
  assert.equal(E.cities(planet, 0).length, 0)
  assert(!beachhead.city)
  assert.equal(E.unitAt(planet, beachhead).owner, p.id)
  assert(s.fleets.includes(f) && f.spent && f.cargo === 0)
  valid(s)
})
test('a developed planet always retains a viable drop site', () => {
  let [s, w, p] = setup({ era: 'orbit' })
  assert(E.launch(s, p, 0, true))
  const f = s.fleets[0]
  w = s.worlds[1]
  for (let t of w.tiles) if (!t.site) t.type = 'water'
  assert(!E.canLand(s, p, f, w))
  for (const bot of s.players.slice(1)) bot.alive = false
  for (let i = 0; i < 10 && !E.orbitMoves(s, p, f).some((n) => n.world === w.id); i++) {
    const next = E.approachSector(s, p, f, E.orbitalMap(s, 0).planets[1])
    assert(next && E.fly(s, p, f, next.id))
    E.endTurn(s)
  }
  const approach = E.orbitMoves(s, p, f).find((n) => n.world === w.id)
  assert(approach && E.fly(s, p, f, approach.id))
  let site = E.dropSites(w, p)[0]
  assert.equal(site.type, 'water')
  assert(E.land(s, p, f, w, site))
  assert.equal(site.type, 'plain')
  assert(!site.city)
  assert.equal(E.unitAt(w, site).owner, p.id)
  assert.equal(f.cargo, 0)
})
test('first incoming fleet in an isolated system comes from an independently developing rival', () => {
  let [s, w] = setup()
  for (let enemy of s.players.slice(1, s.locals)) {
    enemy.alive = false
    for (let t of E.cities(w, enemy.id)) delete t.city
    w.units = w.units.filter((u) => u.owner !== enemy.id)
  }
  for (let n = 0; n < 85 && !s.outcome && !s.events.some((e) => e.msg.includes('Incoming')); n++) E.endTurn(s)
  assert(s.events.some((e) => e.msg.includes('Incoming')))
  assert(!E.has(s.players[0], 'orbit'))
})
test('32-star victory requires every inhabited star, while empty planets are optional', () => {
  let [s, w, p] = setup({ size: 'galaxy' })
  for (let world of s.worlds) for (let t of world.tiles) if (t.city) t.city.owner = 0
  const last = s.worlds.flatMap((w) => E.cities(w, 0)).at(-1)
  last.city.owner = 1
  assert.equal(E.checkEnd(s), null)
  last.city.owner = 0
  assert.equal(E.checkEnd(s), 'victory')
})
test('stress test full campaigns for collisions, negative budgets and missing owners', () => {
  for (let seed of [35, 106, 482]) {
    let [s] = setup({ seed, size: 'galaxy', era: seed === 35 ? 'orbit' : 'dawn' })
    for (let i = 0; i < 30 && !s.outcome; i++) {
      E.endTurn(s)
      if (i % 3 === 0) valid(s)
    }
    valid(s)
  }
})
test('packed saves reproduce an entire 64-world game and its following turn', () => {
  let [s] = setup({ size: 'galaxy', diameter: 40, locals: 16, era: 'orbit' })
  E.endTurn(s)
  const packed = E.serialize(s)
  assert(packed.length < 2500000)
  const copy = E.restore(packed)
  assert.equal(E.serialize(copy), packed)
  E.endTurn(copy)
  E.endTurn(s)
  assert.equal(E.serialize(copy), E.serialize(s))
})
test('six map families, six sizes and distinct native regions', () => {
  let footprints = new Set()
  for (let [k, diameter] of E.diameters.entries()) {
    for (let land of Object.keys(E.forms).slice(1)) {
      const [s, w] = setup({ size: 'hearth', diameter, land, seed: 927 + k })
      assert.equal(w.tiles.length, diameter * diameter)
      assert.equal(w.form, land)
      assert(w.tiles.every((t) => tribes[t.zone]))
      const starts = w.tiles.filter((a) => a.city)
      for (let a of starts) {
        assert.equal(a.zone, s.players[a.city.owner].tribe)
        assert(E.around(w, a).every((v) => v.zone === a.zone))
        assert(E.around(w, a).some((v) => v.res === 'fruit'))
      }
      footprints.add(w.tiles.map((t) => (t.type === 'water' ? 0 : 1)).join(''))
    }
  }
  assert.equal(footprints.size, 36)
})
test('map capacity limits new starts without shrinking existing campaigns', () => {
  assert.deepEqual(E.diameters.map(E.localCapacity), [2, 5, 8, 11, 16, 16])
  for (const diameter of E.diameters) {
    const capacity = E.localCapacity(diameter)
    for (let locals = 1; locals <= capacity + 1; locals++) {
      const [s, w] = setup({ size: 'hearth', diameter, locals, seed: 730 + locals })
      const expected = Math.max(2, Math.min(locals, capacity))
      assert.equal(s.locals, expected)
      assert.equal(s.players.length, expected)
      assert.equal(w.tiles.filter((t) => t.city).length, expected)
      assert.equal(w.units.length, expected)
      assert.equal(w.tiles.filter((t) => t.seen).length, 25)
      assert.equal(w.diameter, diameter)
      valid(s)
    }
  }
  const [old] = setup({ size: 'hearth', diameter: 32, locals: 16 })
  old.diameter = 16 // Simulate settings recorded before the size limits.
  const restored = E.restore(E.serialize(old))
  assert.equal(restored.locals, 16)
  assert.equal(restored.players.length, 16)
  assert.equal(restored.worlds[0].units.length, 16)
})
test('capitals and villages leave about four clear tiles between neighbors on varied maps', () => {
  for (const diameter of E.diameters) {
    const gaps = []
    const layouts = new Set()
    for (const land of Object.keys(E.forms).slice(1)) {
      for (let seed = 1; seed <= 5; seed++) {
        const [s, w] = setup({ seed, land, diameter, locals: 16, size: 'hearth' })
        const sites = w.tiles.filter((t) => t.city || t.site === 'village')
        layouts.add(sites.map((t) => t.i).join(','))
        assert(sites.length > s.locals)
        for (const site of sites) {
          const nearest = Math.min(...sites.filter((v) => v !== site).map((v) => E.distance(site, v)))
          assert(nearest >= 4, [diameter, land, seed, site.i].join(' '))
          gaps.push(nearest - 1)
          if (!site.city) continue
          const ring = E.around(w, site)
          assert.equal(ring.length, 8)
          assert(ring.every((t) => t.zone === site.zone && E.influence(w, t) === site))
          assert(ring.some((t) => t.res === 'fruit'))
          assert(ring.some((t) => t.res === 'game'))
          const reached = new Set([site])
          for (const t of reached) {
            if (t.site === 'village') break
            for (const v of E.around(w, t))
              if (!v.city && (v.type === 'plain' || v.type === 'forest')) reached.add(v)
          }
          assert([...reached].some((t) => t.site === 'village'))
        }
      }
    }
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
    assert(mean >= 3.6 && mean <= 4.4, diameter + ' mean gap ' + mean)
    assert(gaps.filter((gap) => gap === 4).length > gaps.length / 2)
    assert(layouts.size >= 15)
  }
})
test('planet sizes vary and local geography survives a change of flag', () => {
  let [s, w] = setup({ size: 'galaxy', seed: 203 })
  assert(new Set(s.worlds.map((a) => a.diameter)).size >= 5)
  assert(s.worlds.every((a) => a.tiles.length === a.diameter ** 2))
  let c = E.cities(w, 0)[0],
    zone = c.zone
  c.city.owner = 1
  assert.equal(E.influence(w, c).city.owner, 1)
  assert.equal(c.zone, zone)
})

test('research uses the same crown balance and legacy insight is credited exactly once', () => {
  const [s, , p] = setup({ size: 'hearth', tribe: 0 })
  p.tech = []
  assert(!('science' in p || 'science' in E.income(s, p)))
  p.gold = techById.mining.cost - 1
  assert(!E.research(s, p, 'mining'))
  p.science = 1
  const imported = E.restore(E.serialize(s))
  const reloaded = E.restore(E.serialize(imported)),
    player = reloaded.players[0]
  assert.equal(player.gold, techById.mining.cost)
  assert(!('science' in player))
  assert(E.research(reloaded, player, 'mining'))
  assert.equal(player.gold, 0)
  assert(!E.research(reloaded, player, 'mining'))
})

test('new galaxies vary from black holes to three-world systems with empty frontiers', () => {
  for (const size of ['cluster', 'galaxy'])
    for (const seed of [42, 97, 804, 9347]) {
      const [s] = setup({ size, seed })
      const ids = s.stars.flatMap((a) => a.worlds)
      assert.equal(ids.length, size === 'cluster' ? 12 : 64)
      assert.equal(new Set(ids).size, ids.length)
      assert.deepEqual([...new Set(s.stars.map((a) => a.worlds.length))].sort(), [0, 1, 2, 3])
      for (const star of s.stars) {
        assert.equal(star.kind === 'blackhole', star.worlds.length === 0)
        for (const id of star.worlds) assert.equal(s.worlds[id].star, star.id)
      }
      assert(
        s.stars.some((a) => a.worlds.length && a.worlds.every((i) => !s.worlds[i].tiles.some((t) => t.city))),
      )
      assert(s.players.every((p) => E.cities(s.worlds[p.home], p.id).length === 1))
    }
})
