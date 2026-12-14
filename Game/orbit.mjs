import { hostile as isRival, atPeace } from './diplomacy.mjs'
// Fleet positions are slots, not pixels. The view and both players use the
// same graph. The geometry is derived, never written into a campaign save.
const maps = new WeakMap()
// Reflect planets, sites and their fleet positions together without changing
// the node IDs used by saved fleets or the distances used by the AI.
function orient(id, point) {
  if (id & 1) point.x = 800 - point.x
  if (id & 2) point.y = 500 - point.y
  return point
}
function orbitalMap(s, starId) {
  const star = s.stars[starId]
  if (maps.has(star)) return maps.get(star)
  const planets = [],
    nodes = []
  const add = (x, y, world = null, gate = true) =>
    nodes.push({ id: nodes.length, x, y, world, gate, links: [] })
  const link = (a, b) => {
    nodes[a].links.push(b)
    nodes[b].links.push(a)
  }
  const ring = (id, x, y, radius, ry = radius, gate = false) => {
    const first = nodes.length
    if (id != null) planets.push({ id, x, y, radius })
    for (let j = 0; j < 8; j++) {
      const angle = (j * Math.PI) / 4
      add(Math.round(x + radius * Math.cos(angle)), Math.round(y + ry * Math.sin(angle)), id, gate)
      if (j) link(first + j - 1, first + j)
    }
    link(first + 7, first)
  }
  if (star.kind === 'blackhole') {
    ring(null, 400, 250, 220, 145, true)
  } else {
    ring(star.worlds[0], 152, 289, 106)
    // A single habitable planet shares its system with a mining orbit.
    // This ring permits maneuvers but never a landing or a jump arrival.
    ring(star.worlds[1] ?? null, 659, 157, 106)
    if (star.worlds.length === 3) {
      ring(star.worlds[2], 395, 118, 76)
      link(7, 20)
      link(0, 19)
      link(13, 16)
      link(12, 17)
    }
    for (const side of planets.length === 3 ? [1] : [-1, 1]) {
      const i = nodes.length
      // Route around the sun and the sites while keeping the same slots
      // and link distances for current campaigns.
      if (side === 1) {
        add(319, 297)
        add(413, 414)
        add(509, planets.length === 3 ? 286 : 344)
      } else {
        add(303, 187)
        add(396, 98)
        add(470, 208)
      }
      link(i, i + 1)
      link(i + 1, i + 2)
      link(i, 0)
      link(i, side < 0 ? 7 : 1)
      link(i + 2, 12)
      link(i + 2, side < 0 ? 13 : 11)
    }
  }
  // Pre-slot campaigns could stack unlimited fleets. Put any excess in
  // high orbit, one link outside each ring. Keep this layout after departures.
  if (star.extraBerths) {
    const anchors = planets.length ? planets : [{ x: 400, y: 250 }]
    for (const [side, planet] of anchors.entries()) {
      const count = Math.ceil((star.extraBerths - side) / anchors.length)
      for (let j = 0; j < count; j++) {
        const arc = Math.PI * ((j + 1) / (count + 1) - 0.5)
        const angle = side ? arc : Math.PI - arc
        const i = nodes.length
        add(planet.x + Math.round(152 * Math.cos(angle)), planet.y + Math.round(188 * Math.sin(angle)))
        link(i, side * 8 + ((Math.round((angle * 4) / Math.PI) + 8) % 8))
      }
    }
  }
  for (const item of [...planets, ...nodes]) orient(starId, item)
  const distances = nodes.map((n) => {
    const steps = Array(nodes.length).fill(Infinity),
      queue = [n.id]
    steps[n.id] = 0
    for (const id of queue)
      for (const k of nodes[id].links)
        if (steps[k] === Infinity) {
          steps[k] = steps[id] + 1
          queue.push(k)
        }
    return steps
  })
  const layout = { width: 800, height: 500, nodes, planets, sun: { x: 400, y: 250 }, distances }
  maps.set(star, layout)
  return layout
}

// Site coordinates are decorative. The access node is the actual destination
// for an extraction or takeover, preserving all existing fleet slot IDs.
const sites = [
  { kind: 'solar', name: 'Solar array', x: 400, y: 250, node: 0, price: 14 },
  { kind: 'battery', name: 'Gate bastion', x: 320, y: 71, node: 18, price: 18 },
  { kind: 'mine', x: 307, y: 377, node: 19, price: 12 },
  { kind: 'belt', name: 'Aster', x: 132, y: 83, node: 6, price: 0, remaining: 3 },
  { kind: 'belt', name: 'Bryn', x: 661, y: 420, node: 10, price: 0, remaining: 3 },
  { kind: 'relic', name: 'Axiom Gate', x: 490, y: 143, node: 12, price: 0, remaining: 1 },
]
const ruins = ['Axiom Gate', 'Echo Vault', 'Halo Forge', 'Prism Array']
const barren = 'Nix Ersa Ceto Rhea Eris Pallas Oberon Dione Sinope Callan Sora Neve'.split(' ')

export function createOrbits({
  has,
  trait,
  cities,
  faction,
  logEvent,
  seeStar,
  around,
  unitAt,
  visibleUnitAt,
  recruit,
  capital,
  choose,
  distance,
  distStar,
}) {
  const stripDiscount = (s, p, starId) => (s?.stars[starId]?.salvage?.[p.id] ? 8 : 0)
  const fleetPrice = (p, s, starId) =>
    (trait(p, 6) ? 20 : 28) - (has(p, 'docks') ? 10 : 0) - stripDiscount(s, p, starId)
  const fleetAt = (s, id) => s.fleets.filter((f) => f.star === id)
  const shipPower = (p) => 10 + (has(p, 'plasma') ? 6 : 0) + (has(p, 'gravity') ? 3 : 0)
  const shield = (p) => (has(p, 'shields') ? 3 : 0)
  const defensePrice = (key) => (key === 'sentries' ? 10 : key === 'lances' ? 14 : Infinity)
  const onWorld = (s, w, t) => !!w && s.worlds[w.id] === w && !!t && w.tiles[t.i] === t
  const active = (s, p, f) => !!f && f.owner === p.id && !f.spent && f.hp > 0 && s.fleets.includes(f)
  const base = (w, p) => w.tiles.some((t) => t.city?.owner === p.id && !t.city.offline)
  const nodeOf = (s, f) => orbitalMap(s, f.star).nodes[f.node]
  const close = (s, f, w) =>
    !!w && !!f && w.star === f.star && s.worlds[w.id] === w && nodeOf(s, f)?.world === w.id
  const orbitDistance = (s, a, b) =>
    a.star !== b.star ? Infinity : (orbitalMap(s, a.star).distances[a.node]?.[b.node] ?? Infinity)
  const danger = (s, f) =>
    s.fleets.some((b) => isRival(s.players[f.owner], b.owner) && orbitDistance(s, f, b) <= 1)
  const free = (s, star) => {
    const occupied = new Set(fleetAt(s, star).map((f) => f.node))
    return orbitalMap(s, star).nodes.filter((n) => !occupied.has(n.id))
  }

  function stationOwner(s, star, kind) {
    if (star?.kind === 'blackhole') return null
    const id = star?.stations?.[kind]
    return s.players[id]?.alive ? id : null
  }
  function orbitSites(s, starId) {
    const star = s.stars[starId]
    if (!star || star.kind === 'blackhole' || s.size === 'hearth') return []
    return sites.map((site, id) => {
      const capacity =
        site.kind === 'belt' && starId
          ? 1 + (Math.abs((s.seed ?? 0) + starId * 7 + id * 3) % 5)
          : site.remaining
      const variant = starId % ruins.length
      return orient(starId, {
        ...site,
        id,
        ...(site.kind === 'mine' && star.worlds.length === 1 ? { x: 659, y: 157, node: 8 } : {}),
        ...(site.kind === 'mine' && star.worlds.length === 3 ? { node: 24 } : {}),
        ...(site.kind === 'battery' && star.worlds.length === 3 ? { x: 523, y: 71, node: 13 } : {}),
        ...(site.kind === 'relic' && star.worlds.length === 3 ? { x: 503, y: 378 } : {}),
        name: site.kind === 'relic' ? ruins[variant] : (site.name ?? barren[starId % barren.length]),
        owner: stationOwner(s, star, site.kind),
        variant,
        capacity,
        remaining: star.deposits?.[id] ?? capacity,
      })
    })
  }
  const orbitSpeed = (s, p, starId) => (stationOwner(s, s.stars[starId], 'solar') === p.id ? 3 : 2)
  function planetMineOwner(s, w) {
    return s.players[w?.mineOwner]?.alive && !w.tiles.some((t) => t.city) ? w.mineOwner : null
  }
  function orbitIncome(s, p) {
    let income = 0
    for (const star of s.stars) if (stationOwner(s, star, 'mine') === p.id) income += 3
    for (const w of s.worlds) if (planetMineOwner(s, w) === p.id) income += 3
    return income
  }
  function stationAccess(s, p, starId) {
    if (s.outcome || !p?.alive || s.players[p.id] !== p || s.size === 'hearth' || !s.stars[starId])
      return 'Unavailable'
    if (s.stars[starId].kind === 'blackhole') return 'Transit only'
    if (!has(p, 'orbit')) return 'Research Spaceflight'
    if (!p.id && !s.stars[starId].known) return 'Survey this system'
    return ''
  }
  const builder = (s, p, starId, node) =>
    s.fleets.find(
      (f) =>
        f.star === starId && (node == null || node === f.node) && f.owner === p.id && !f.spent && f.hp > 0,
    )
  const localBase = (s, p, starId) => s.stars[starId].worlds.some((id) => base(s.worlds[id], p))
  function stationBlock(s, p, starId, siteId) {
    const block = stationAccess(s, p, starId)
    if (block) return block
    const site = orbitSites(s, starId)[siteId]
    if (!site?.price) return 'Choose a station'
    if (atPeace(p, site.owner)) return 'Peace treaty'
    if (site.owner === p.id) return 'Already built'
    if (site.owner != null) return builder(s, p, starId, site.node) ? '' : 'Approach with a ready fleet'
    if (!localBase(s, p, starId) && !builder(s, p, starId)) return 'Needs a base or ready fleet'
    return p.gold < site.price ? 'Need ' + site.price + ' crowns' : ''
  }
  function buildStation(s, p, starId, siteId) {
    if (stationBlock(s, p, starId, siteId)) return false
    const star = s.stars[starId],
      site = orbitSites(s, starId)[siteId]
    const capture = site.owner != null
    if (capture) builder(s, p, starId, site.node).spent = true
    else {
      if (!localBase(s, p, starId)) builder(s, p, starId).spent = true
      p.gold -= site.price
    }
    star.stations ??= {}
    star.stations[site.kind] = p.id
    if (!p.id || site.owner === 0)
      logEvent(
        s,
        (p.id ? faction(p).name : 'You') +
          (capture ? ' captured ' : ' built ') +
          site.name +
          (site.kind === 'mine' ? ' mine' : '') +
          ' · ' +
          star.name,
        null,
        starId,
      )
    return true
  }
  const surveyFleet = (s, p, w) =>
    s.fleets.find((f) => f.owner === p.id && !f.spent && f.hp > 0 && close(s, f, w))
  function planetMineBlock(s, p, w) {
    const block = stationAccess(s, p, w?.star)
    if (block) return block
    if (s.worlds[w.id] !== w || w.tiles.some((t) => t.city)) return 'Needs an uninhabited planet'
    if (planetMineOwner(s, w) != null) return 'Already mined'
    if (!surveyFleet(s, p, w)) return 'Needs a ready fleet in orbit'
    return p.gold < 12 ? 'Need 12 crowns' : ''
  }
  function minePlanet(s, p, w) {
    if (planetMineBlock(s, p, w)) return false
    surveyFleet(s, p, w).spent = true
    p.gold -= 12
    w.mineOwner = p.id
    if (!p.id) logEvent(s, 'Mining outpost built on ' + w.name + '.', w.id, w.star)
    return true
  }
  function extractionBlock(s, p, f, siteId, kind) {
    if (!f) return 'Select a ready fleet'
    const block = stationAccess(s, p, f?.star)
    if (block) return block
    if (!active(s, p, f)) return 'Select a ready fleet'
    const site = orbitSites(s, f.star)[siteId]
    if (site?.kind !== kind) return 'Choose a site'
    if (!site.remaining) return kind === 'belt' ? 'Depleted' : 'Salvaged'
    const steps = orbitalMap(s, f.star).distances[f.node]?.[site.node] ?? Infinity
    if (kind === 'relic') {
      if (steps !== 0) return 'Approach the ruins'
      if (f.moved) return 'Salvage next turn'
    } else {
      if (steps > 1) return 'Move within one link'
      if (f.hp >= f.max && stripDiscount(s, p, f.star)) return 'Launch discount already active'
    }
    return ''
  }
  const stripBlock = (s, p, f, siteId) => extractionBlock(s, p, f, siteId, 'belt')
  const salvageBlock = (s, p, f, siteId) => extractionBlock(s, p, f, siteId, 'relic')
  function extract(s, f, siteId) {
    const star = s.stars[f.star]
    star.deposits ??= {}
    const site = orbitSites(s, f.star)[siteId]
    star.deposits[siteId] = site.remaining - 1
    f.spent = true
    return site
  }
  function stripBelt(s, p, f, siteId) {
    if (stripBlock(s, p, f, siteId)) return false
    const star = s.stars[f.star]
    const site = extract(s, f, siteId)
    f.hp = Math.min(f.hp + 10, f.max)
    star.salvage ??= {}
    star.salvage[p.id] = true
    if (!p.id)
      logEvent(s, site.name + ' mined. Next launch in ' + star.name + ' costs 8 fewer crowns.', null, f.star)
    return true
  }
  function salvageSite(s, p, f, siteId) {
    if (salvageBlock(s, p, f, siteId)) return false
    const site = extract(s, f, siteId)
    f.moved = true
    p.gold += 24
    if (!p.id) logEvent(s, site.name + ' salvaged. +24 crowns.', null, f.star)
    return true
  }

  // Lift legacy fleets into distinct local slots. Leave valid positions,
  // spent actions and empty transports intact on every subsequent restore.
  function restoreOrbit(s) {
    const used = new Map()
    for (const id of new Set(s.fleets.map((f) => f.star))) {
      const star = s.stars[id]
      const extra = fleetAt(s, star.id).length - orbitalMap(s, star.id).nodes.length
      if (extra > 0) {
        star.extraBerths = (star.extraBerths || 0) + extra
        maps.delete(star)
      }
    }
    for (const f of s.fleets) {
      f.cargo ??= 1
      f.moved ??= false
      const map = orbitalMap(s, f.star)
      if (!used.has(f.star)) used.set(f.star, new Set())
      const occupied = used.get(f.star)
      if (!map.nodes[f.node] || occupied.has(f.node)) {
        const safe = (n) => n.world !== null && base(s.worlds[n.world], s.players[f.owner])
        f.node = (
          map.nodes.find((n) => !occupied.has(n.id) && safe(n)) || map.nodes.find((n) => !occupied.has(n.id))
        ).id
      }
      occupied.add(f.node)
    }
  }

  function launch(s, p, star, gift = false, worldId) {
    const price = fleetPrice(p, s, star)
    if (!s.stars[star] || s.size === 'hearth' || !has(p, 'orbit') || (!gift && p.gold < price)) return false
    const open = free(s, star).filter(
      (n) => n.world !== null && (worldId == null || worldId === n.world) && base(s.worlds[n.world], p),
    )
    if (!open.length) return false
    const node = open[0].id
    if (!gift) {
      p.gold -= price
      if (stripDiscount(s, p, star)) delete s.stars[star].salvage[p.id]
    }
    const max = (24 + (trait(p, 6) ? 4 : 0) + (has(p, 'carapace') ? 10 : 0)) * (has(p, 'ascend') ? 2 : 1)
    s.fleets.push({
      id: s.next++,
      owner: p.id,
      star,
      node,
      hp: max,
      max,
      cargo: 1,
      moved: false,
      spent: !gift,
    })
    if (!p.id) seeStar(s, star)
    return true
  }

  function jump(s, p, f, id) {
    if (
      !active(s, p, f) ||
      f.moved ||
      !s.stars[id] ||
      f.star === id ||
      (!has(p, 'warp') && !s.stars[f.star].links.includes(id))
    )
      return false
    const open = free(s, id)
    if (!open.length) return false
    // Prefer the middle of each corridor. A standard flight can then reach
    // either inner orbit, and the arrival itself is outside landing range.
    const gates = open.filter((n) => n.gate)
    const middle = gates.filter((n) => n.links.length === 2)
    const arrivals = middle.length ? middle : gates.length ? gates : open
    f.node = arrivals[(f.id + s.turn) % arrivals.length].id
    f.star = id
    f.spent = true
    if (!p.id) {
      seeStar(s, id)
      logEvent(
        s,
        'Arrived at ' +
          s.stars[id].name +
          (s.stars[id].kind === 'blackhole' ? '. Black hole transit.' : '. Planetary survey complete.'),
        null,
        id,
      )
    } else if (s.stars[id].worlds.some((w) => cities(s.worlds[w], 0).length)) {
      p.met = true
      logEvent(s, 'Incoming ' + faction(p).name + ' fleet at ' + s.stars[id].name + '!', null, id)
    }
    const owner = stationOwner(s, s.stars[id], 'battery')
    if (isRival(p, owner)) {
      hit(s, f, 8)
      if (!p.id || !owner) {
        p.met = s.players[owner].met = true
        logEvent(
          s,
          'Gate bastion at ' +
            s.stars[id].name +
            (f.hp ? ' hit Fleet ' + f.id + ' for 8.' : ' destroyed Fleet ' + f.id + '.'),
          null,
          id,
        )
      }
    }
    return true
  }

  function orbitMoves(s, p, f) {
    if (!active(s, p, f) || f.moved) return []
    const { nodes } = orbitalMap(s, f.star)
    const seen = new Set(fleetAt(s, f.star).map((a) => a.node)),
      out = []
    let frontier = [f.node]
    const speed = orbitSpeed(s, p, f.star)
    for (let step = 0; step < speed; step++) {
      const next = []
      for (const i of frontier)
        for (const j of nodes[i].links) {
          if (seen.has(j)) continue
          seen.add(j)
          out.push(nodes[j])
          // Entering an interception zone ends the flight but allows combat.
          if (!danger(s, { ...f, node: j })) next.push(j)
        }
      frontier = next
    }
    return out
  }
  function fly(s, p, f, nodeId) {
    if (!orbitMoves(s, p, f).some((n) => n.id === nodeId)) return false
    f.node = nodeId
    f.moved = true
    return true
  }
  function hit(s, f, amount) {
    f.hp = Math.max(0, f.hp - amount)
    if (!f.hp) s.fleets.splice(s.fleets.indexOf(f), 1)
  }
  function canDuel(s, p, f, b) {
    return (
      active(s, p, f) && !!b && isRival(p, b.owner) && s.fleets.includes(b) && orbitDistance(s, f, b) <= 2
    )
  }
  function duel(s, p, f, b) {
    if (!canDuel(s, p, f, b)) return false
    const other = s.players[b.owner]
    hit(s, b, shipPower(p) - shield(other))
    if (b.hp && orbitDistance(s, f, b) === 1) hit(s, f, Math.ceil(shipPower(other) * 0.65) - shield(p))
    f.spent = true
    if (!p.id || !other.id) {
      p.met = other.met = true
      logEvent(
        s,
        'Orbital battle at ' + s.stars[f.star].name + (!b.hp || !f.hp ? ' destroyed a fleet.' : '.'),
        null,
        f.star,
      )
    }
    return true
  }

  function dropSites(w, p) {
    // Favor an open plain. A dense world must remain conquerable, so use a
    // platform on an empty water tile if there is no land left.
    const options = w.tiles.filter(
      (t) => !t.city && !t.site && !t.work && !(p ? visibleUnitAt(w, p, t) : unitAt(w, t)),
    )
    const open = options.filter((t) => !around(w, t).some((a) => a.city))
    const dry = open.filter((t) => t.type === 'plain')
    if (dry.length) return dry
    const solid = open.filter((t) => t.type !== 'water')
    return solid.length ? solid : open.length ? open : options
  }
  function canLand(s, p, f, w) {
    return active(s, p, f) && f.cargo > 0 && close(s, f, w) && !danger(s, f) && dropSites(w, p).length > 0
  }
  function land(s, p, f, w, t) {
    if (!canLand(s, p, f, w) || !dropSites(w, p).includes(t)) return false
    const blocker = unitAt(w, t)
    if (blocker) {
      blocker.exposed = 2
      if (!p.id || !blocker.owner)
        logEvent(s, 'Spy revealed on ' + w.name + '. Cargo retained. Choose another landing site.', w.id)
      return true
    }
    if (!cities(w, p.id).length) {
      delete w.mineOwner
      capital(w, p, t, w.name + ' Base')
    } else if (t.type === 'water') Object.assign(t, { type: 'plain', res: null })
    recruit(s, w, p, t, 'robot')
    f.cargo = 0
    f.spent = true
    if (!p.id) seeStar(s, w.star)
    if (!p.id || cities(w, 0).length) {
      p.met = true
      logEvent(s, (p.id ? faction(p).name : 'Your fleet') + ' landed on ' + w.name + '.', w.id)
    }
    return true
  }
  function canResupply(s, p, f, w) {
    if (!active(s, p, f) || f.cargo !== 0 || p.gold < 8) return false
    if (has(p, 'gates')) return true
    const planet = w ?? s.worlds[nodeOf(s, f)?.world]
    return close(s, f, planet) && base(planet, p)
  }
  function resupply(s, p, f, w) {
    if (!canResupply(s, p, f, w)) return false
    p.gold -= 8
    f.cargo = 1
    f.spent = true
    return true
  }

  const hostileCity = (p, t) => isRival(p, t.city?.owner) && !t.city.offline
  function hostileUnit(w, p, t) {
    const u = visibleUnitAt(w, p, t)
    return u && isRival(p, u.owner) ? u : null
  }
  const target = (w, p, t) => (p.id || t.seen) && !!(hostileCity(p, t) || hostileUnit(w, p, t))
  function canStrike(s, p, f, w, t) {
    if (!active(s, p, f) || !close(s, f, w)) return false
    return t === undefined ? w.tiles.some((v) => target(w, p, v)) : onWorld(s, w, t) && target(w, p, t)
  }
  function strike(s, p, f, w, t) {
    if (!t || !canStrike(s, p, f, w, t)) return false
    const u = hostileUnit(w, p, t)
    const city = hostileCity(p, t)
    if (city) t.city.offline = 2
    if (u) {
      u.hp = Math.max(0, u.hp - 8)
      if (!u.hp) w.units.splice(w.units.indexOf(u), 1)
    }
    f.spent = true
    if (!p.id || u?.owner === 0 || (city && t.city.owner === 0)) {
      p.met = true
      logEvent(
        s,
        'Orbital strike on ' +
          w.name +
          '. ' +
          (city ? t.city.name + ' disabled for one turn. ' : '') +
          (u ? (u.hp ? 'Ground unit hit.' : 'Ground unit lost.') : ''),
        w.id,
      )
    }
    return true
  }
  function canInstallDefense(s, p, w, t, key) {
    return (
      s.size !== 'hearth' &&
      Number.isFinite(defensePrice(key)) &&
      onWorld(s, w, t) &&
      t.city?.owner === p.id &&
      !t.city.offline &&
      !t.city[key] &&
      has(p, key) &&
      p.gold >= defensePrice(key)
    )
  }
  function installDefense(s, p, w, t, key) {
    if (!canInstallDefense(s, p, w, t, key)) return false
    p.gold -= defensePrice(key)
    t.city[key] = true
    return true
  }
  function defenseRange(s, w, f, key) {
    if (!f || !w || f.star !== w.star || !Number.isFinite(defensePrice(key))) return false
    if (close(s, f, w)) return true
    if (key !== 'lances') return false
    const { nodes } = orbitalMap(s, w.star)
    return !!nodes[f.node]?.links.some((i) => nodes[i].world === w.id)
  }
  function canFire(s, p, w, t, f) {
    return (
      onWorld(s, w, t) &&
      t.city?.owner === p.id &&
      !!t.city.lances &&
      !t.city.offline &&
      t.city.firedTurn !== s.turn &&
      !!f &&
      isRival(p, f.owner) &&
      s.fleets.includes(f) &&
      defenseRange(s, w, f, 'lances')
    )
  }
  function respond(s, p, w, t, f, key) {
    const amount = key === 'sentries' ? 4 : 8
    hit(s, f, amount)
    if (!p.id || !f.owner) {
      s.players[f.owner].met = p.met = true
      logEvent(
        s,
        t.city.name +
          (key === 'sentries' ? ' drones' : ' orbital array') +
          (f.hp ? ' hit Fleet ' + f.id + ' for ' + amount + '.' : ' destroyed Fleet ' + f.id + '.'),
        w.id,
      )
    }
  }
  function fire(s, p, w, t, f) {
    if (!canFire(s, p, w, t, f)) return false
    t.city.firedTurn = s.turn
    respond(s, p, w, t, f, 'lances')
    return true
  }
  function refresh(s, p, journeys) {
    if (!s.fleets.length) return
    for (const f of s.fleets)
      if (f.owner === p.id) {
        if (!f.spent && !f.moved) {
          const dock = s.worlds[nodeOf(s, f).world]
          f.hp = Math.min(f.max, f.hp + (dock && base(dock, p) ? 5 : 2))
        }
        f.spent = false
        f.moved = false
      }
    // Defenses live on the city, so controlling the ground immediately changes
    // whom they protect. A disrupted city cannot fire, launch or resupply.
    const stars = new Set(s.fleets.filter((f) => isRival(p, f.owner)).map((f) => f.star))
    for (const star of stars)
      for (const id of s.stars[star].worlds) {
        const w = s.worlds[id]
        for (const t of w.tiles) {
          if (t.city?.owner !== p.id || t.city.offline) continue
          if (t.city.sentries) {
            const b = choose(
              s.fleets.filter((f) => isRival(p, f.owner) && close(s, f, w)),
              (f) => -f.hp,
            )
            if (b) {
              respond(s, p, w, t, b, 'sentries')
              journeys?.orbit?.('defense', b, w)
            }
          }
          if (p.id && t.city.lances) {
            const b = choose(
              s.fleets.filter((f) => canFire(s, p, w, t, f)),
              (f) => -f.hp,
            )
            if (b && fire(s, p, w, t, b)) journeys?.orbit?.('defense', b, w)
          }
        }
      }
  }

  // Fleets try to keep a standoff position, deny nearby landing slots and
  // protect a system that is under attack before seeking other systems.
  function intercept(s, p, f, enemies, journeys) {
    const rank = (from, b) => {
      const d = orbitDistance(s, from, b)
      const kill = shipPower(p) - shield(s.players[b.owner]) >= b.hp
      return (
        (d <= 2 ? 40 : 0) +
        (kill ? 10 : 0) +
        (b.cargo ? 2 : 0) -
        Math.abs(2 - d) * 6 -
        (d === 1 && !kill ? 5 : 0) -
        b.hp * 0.08
      )
    }
    const target = (from) => choose(enemies, (b) => rank(from, b))
    const current = nodeOf(s, f)
    const best = choose([current, ...orbitMoves(s, p, f)], (n) => {
      const from = { ...f, node: n.id }
      return rank(from, target(from)) - (n === current ? 0 : 0.2)
    })
    if (best !== current && fly(s, p, f, best.id)) journeys?.orbit?.('fly', f)
    const b = target(f)
    if (!duel(s, p, f, b)) return false
    journeys?.orbit?.('duel', b, f)
    return true
  }
  function approach(s, p, f, w, journeys) {
    if (close(s, f, w)) return
    const map = orbitalMap(s, w.star)
    const destinations = map.nodes.filter((n) => n.world === w.id)
    const best = choose(
      orbitMoves(s, p, f),
      (n) =>
        -Math.min(...destinations.map((t) => map.distances[n.id][t.id])) -
        (danger(s, { ...f, node: n.id }) ? 0.4 : 0),
    )
    if (best && fly(s, p, f, best.id)) journeys?.orbit?.('fly', f)
  }
  function support(s, p, f, w, journeys) {
    if (!close(s, f, w)) return false
    const candidates = w.tiles.filter((t) => target(w, p, t))
    const tile = choose(candidates, (t) => {
      const u = hostileUnit(w, p, t)
      let score = u ? (u.hp <= 8 ? 12 : 8) : 0
      if (hostileCity(p, t)) score += t.city.sentries || t.city.lances ? 15 : 1
      return score
    })
    if (!tile || !strike(s, p, f, w, tile)) return false
    journeys?.action?.(w, 'strike', tile)
    journeys?.orbit?.('strike', f, w)
    return true
  }
  function invade(s, p, f, w, rng, journeys) {
    if (!canLand(s, p, f, w)) return false
    const best = choose(dropSites(w, p), (t) => {
      const count = w.units.filter(
        (a) =>
          isRival(p, a.owner) && distance(t, w.tiles[a.tile]) <= 2 && visibleUnitAt(w, p, w.tiles[a.tile]),
      ).length
      return -count * 4 + around(w, t).filter((a) => a.res).length + rng()
    })
    if (!land(s, p, f, w, best)) return false
    journeys?.action?.(w, 'land', best)
    journeys?.orbit?.('land', f, w)
    return true
  }
  function plan(s, p, rng, journeys) {
    if (!has(p, 'orbit') || s.size === 'hearth') return
    const mine = s.fleets.filter((f) => f.owner === p.id)
    const bases = s.stars.filter((a) => a.worlds.some((i) => base(s.worlds[i], p)))
    const hostile = (a) => fleetAt(s, a.id).filter((f) => isRival(p, f.owner))
    const docks = bases.filter((a) => p.gold >= fleetPrice(p, s, a.id))
    if (docks.length && mine.length < Math.min(7, bases.length + 1) && rng() < 0.33 + s.difficulty * 0.1) {
      const home = choose(docks, (b) => hostile(b).length * 3 + rng())
      if (home && launch(s, p, home.id)) journeys?.orbit?.('launch', s.fleets.at(-1))
    }
    if (has(p, 'sentries') || has(p, 'lances')) {
      for (const a of bases)
        for (const id of a.worlds) {
          const w = s.worlds[id],
            underAttack = hostile(a).length > 0
          if (!underAttack && rng() > 0.08) continue
          const city = choose(
            cities(w, p.id).filter((t) => !t.city.offline && (!t.city.sentries || !t.city.lances)),
            (t) => t.city.level,
          )
          if (!city) continue
          for (const key of ['lances', 'sentries'])
            if (installDefense(s, p, w, city, key)) {
              if (key === 'lances') {
                const b = choose(
                  hostile(a).filter((f) => canFire(s, p, w, city, f)),
                  (f) => -f.hp,
                )
                if (b && fire(s, p, w, city, b)) journeys?.orbit?.('defense', b, w)
              }
              break
            }
        }
    }
    // Invest surplus crowns after launch and defense needs are covered.
    if (s.turn > 4 && mine.length && p.gold >= fleetPrice(p) + 12) {
      const local = bases.find((a) => mine.some((f) => f.star === a.id) && !hostile(a).length)
      if (local) {
        const site = orbitSites(s, local.id).find(
          (site) => site.price && site.owner == null && p.gold >= fleetPrice(p) + site.price,
        )
        if (site && buildStation(s, p, local.id, site.id))
          journeys?.orbit?.('station', { star: local.id }, site)
      }
    }
    for (const f of mine) {
      if (!active(s, p, f)) continue
      const star = s.stars[f.star],
        worlds = star.worlds.map((i) => s.worlds[i]),
        enemies = hostile(star)
      if (enemies.length) {
        if (!intercept(s, p, f, enemies, journeys)) {
          const w = s.worlds[nodeOf(s, f).world]
          if (w) support(s, p, f, w, journeys)
        }
        continue
      }
      const nearby = orbitSites(s, f.star)
      const takeover = nearby.find((site) => site.node === f.node && isRival(p, site.owner))
      if (takeover && buildStation(s, p, f.star, takeover.id)) {
        journeys?.orbit?.('station', f, takeover)
        continue
      }
      const relic = nearby.find((site) => site.kind === 'relic' && site.remaining && site.node === f.node)
      if (relic && salvageSite(s, p, f, relic.id)) {
        journeys?.orbit?.('explore', f, relic)
        continue
      }
      if (f.hp <= f.max - 8) {
        const ore = nearby.find((site) => site.kind === 'belt' && !stripBlock(s, p, f, site.id))
        if (ore && stripBelt(s, p, f, ore.id)) {
          journeys?.orbit?.('harvest', f, ore)
          continue
        }
      }
      const foothold = worlds.find((w) => !cities(w, p.id).length && dropSites(w, p).length)
      const contested = worlds.find((w) => w.tiles.some((t) => isRival(p, t.city?.owner)))
      const station = worlds.find((w) => base(w, p))
      if (f.hp < 10 && station) {
        approach(s, p, f, station, journeys)
        continue
      }
      if (!f.cargo && (foothold || !contested)) {
        if (canResupply(s, p, f)) {
          resupply(s, p, f)
          continue
        }
        if (station) {
          approach(s, p, f, station, journeys)
          resupply(s, p, f, station)
          continue
        }
      }
      // Ships that have lost their last base need to return for cargo.
      const objective = f.cargo ? foothold || contested : station && contested
      if (objective) {
        approach(s, p, f, objective, journeys)
        if (!close(s, f, objective)) continue
        const defended = objective.tiles.some((t) => hostileCity(p, t) && (t.city.sentries || t.city.lances))
        const opening = objective.tiles.some((t) => isRival(p, t.city?.owner) && t.city.offline)
        if (defended && (!f.cargo || !opening) && support(s, p, f, objective, journeys)) continue
        if (f.cargo && (objective === foothold || rng() < 0.34) && invade(s, p, f, objective, rng, journeys))
          continue
        if (support(s, p, f, objective, journeys)) continue
        if (!f.cargo && resupply(s, p, f, objective)) continue
      }
      if (!f.cargo && resupply(s, p, f)) continue
      const potential = s.stars.filter((b) => b !== star && (has(p, 'warp') || star.links.includes(b.id)))
      const option = choose(potential, (b) => {
        const priority =
          bases.includes(b) && hostile(b).length
            ? 8
            : !f.cargo && bases.includes(b)
              ? 7
              : b.worlds.some((i) => !cities(s.worlds[i], p.id).length)
                ? 5
                : 0
        return priority + rng() * 2 - distStar(b, star) * 0.21 - (b.id === 0 && s.turn < 22 ? 1 : 0)
      })
      if (option && jump(s, p, f, option.id)) journeys?.orbit?.('jump', f, star)
    }
  }
  return {
    orbitSites,
    orbitIncome,
    orbitSpeed,
    stationBlock,
    buildStation,
    stripBlock,
    stripBelt,
    stripDiscount,
    salvageBlock,
    salvageSite,
    planetMineBlock,
    minePlanet,
    planetMineOwner,
    orbitalMap,
    orbitDistance,
    orbitMoves,
    fly,
    canDuel,
    duel,
    canStrike,
    strike,
    canInstallDefense,
    installDefense,
    defensePrice,
    defenseRange,
    canFire,
    fire,
    canLand,
    land,
    dropSites,
    canResupply,
    resupply,
    launch,
    jump,
    fleetPrice,
    fleetAt,
    shipPower,
    restoreOrbit,
    refresh,
    plan,
  }
}
