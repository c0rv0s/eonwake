import { shipClasses } from './content.mjs'
import { hostile as isRival, atPeace } from './diplomacy.mjs'
import { orbitalMap, sectorDistance, advanceOrbits } from './sectors.mjs'

const sites = [
  { kind: 'solar', name: 'Dyson sphere', price: 14 },
  { kind: 'battery', name: 'Gate bastion', price: 18 },
  { kind: 'mine', price: 12 },
  { kind: 'belt', name: 'Aster', price: 0, remaining: 3 },
  { kind: 'belt', name: 'Bryn', price: 0, remaining: 3 },
  { kind: 'relic', name: 'Axiom Gate', price: 0, remaining: 1 },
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
  meet,
  influence,
  syncTrade,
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
  const hull = (f) => shipClasses[f?.kind ?? 'cruiser']
  const fleetPrice = (p, s, starId, kind = 'cruiser') =>
    shipClasses[kind].cost - (trait(p, 6) ? 8 : 0) - (has(p, 'docks') ? 10 : 0) - stripDiscount(s, p, starId)
  const fleetAt = (s, id) => s.fleets.filter((f) => !f.transit && f.star === id)
  const shipPower = (p, f) =>
    hull(f).attack + (has(p, 'plasma') ? 6 : 0) + (has(p, 'gravity') ? 3 : 0) + (has(p, 'entangle') ? 8 : 0)
  const shield = (p, f) =>
    (f.kind === 'hexeract' ? 4 : 0) + (has(p, 'shields') ? 3 : 0) + (has(p, 'fold') ? 2 : 0)
  const defensePrice = (key) =>
    key === 'sentries' ? 10 : key === 'lances' ? 14 : key === 'shields' ? 20 : Infinity
  const onWorld = (s, w, t) => !!w && s.worlds[w.id] === w && !!t && w.tiles[t.i] === t
  const active = (s, p, f) =>
    !!f && !f.transit && f.owner === p.id && !f.spent && f.hp > 0 && s.fleets.includes(f)
  const base = (w, p) => w.tiles.some((t) => t.city?.owner === p.id && !t.city.offline)
  const nodeOf = (s, f) => orbitalMap(s, f.star).nodes[f.node]
  const close = (s, f, w) =>
    !!w && !!f && !f.transit && w.star === f.star && s.worlds[w.id] === w && nodeOf(s, f)?.world === w.id
  const orbitDistance = (s, a, b) =>
    a.transit || b.transit || a.star !== b.star ? Infinity : sectorDistance(nodeOf(s, a), nodeOf(s, b))
  const danger = (s, f) =>
    s.fleets.some((b) => isRival(s.players[f.owner], b.owner) && orbitDistance(s, f, b) <= 1)
  const free = (s, star) => {
    const occupied = new Set(fleetAt(s, star).map((f) => f.node))
    for (const f of s.fleets) if (f.transit?.to === star) occupied.add(f.transit.node)
    return orbitalMap(s, star).nodes.filter((n) => !n.solid && !occupied.has(n.id))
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
      return {
        ...site,
        ...orbitalMap(s, starId).anchors[id],
        id,
        name: site.kind === 'relic' ? ruins[variant] : (site.name ?? barren[starId % barren.length]),
        owner: stationOwner(s, star, site.kind),
        variant,
        capacity,
        remaining: star.deposits?.[id] ?? capacity,
      }
    })
  }
  const orbitSpeed = (s, p, starId, f) =>
    hull(f).move + Number(stationOwner(s, s.stars[starId], 'solar') === p.id) + Number(has(p, 'phase'))
  function planetMineOwner(s, w) {
    return s.players[w?.mineOwner]?.alive && !w.tiles.some((t) => t.city) ? w.mineOwner : null
  }
  function orbitIncome(s, p) {
    let income = 0
    for (const star of s.stars) if (stationOwner(s, star, 'mine') === p.id) income += 3
    for (const w of s.worlds) if (planetMineOwner(s, w) === p.id) income += 3
    return income
  }
  // A shared reserve lets a remote expedition refuel from its home economy.
  function fuelIncome(s, p) {
    if (s.size === 'hearth' || !p.alive || !has(p, 'orbit')) return 0
    let total = 0
    for (const w of s.worlds) {
      if (base(w, p)) total++
      else if (planetMineOwner(s, w) === p.id) total += 2
    }
    for (const star of s.stars) {
      if (stationOwner(s, star, 'solar') === p.id) total += 3
      if (stationOwner(s, star, 'mine') === p.id) total += 2
    }
    return total
  }
  function stationAccess(s, p, starId) {
    if (s.outcome || !p?.alive || s.players[p.id] !== p || s.size === 'hearth' || !s.stars[starId])
      return 'Unavailable'
    if (s.stars[starId].kind === 'blackhole') return 'Transit only'
    if (!has(p, 'orbit')) return 'Research Spaceflight'
    if (!p.id && !s.stars[starId].known) return 'Survey this system'
    return ''
  }
  const builder = (s, p, starId, site) =>
    s.fleets.find(
      (f) =>
        !f.transit &&
        f.star === starId &&
        (!site || site.access.includes(f.node)) &&
        f.owner === p.id &&
        !f.spent &&
        f.hp > 0,
    )
  const localBase = (s, p, starId) => s.stars[starId].worlds.some((id) => base(s.worlds[id], p))
  function stationBlock(s, p, starId, siteId) {
    const block = stationAccess(s, p, starId)
    if (block) return block
    const site = orbitSites(s, starId)[siteId]
    if (!site?.price) return 'Choose a station'
    if (atPeace(p, site.owner)) return 'Peace treaty'
    if (site.owner === p.id) return 'Already built'
    if (site.owner != null) return builder(s, p, starId, site) ? '' : 'Approach with a ready fleet'
    if (!localBase(s, p, starId) && !builder(s, p, starId)) return 'Needs a base or ready fleet'
    return p.gold < site.price ? 'Need ' + site.price + ' crowns' : ''
  }
  function buildStation(s, p, starId, siteId) {
    if (stationBlock(s, p, starId, siteId)) return false
    const star = s.stars[starId],
      site = orbitSites(s, starId)[siteId]
    const capture = site.owner != null
    if (capture) builder(s, p, starId, site).spent = true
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
    const within = site.access.includes(f.node)
    if (kind === 'relic') {
      if (!within) return 'Approach the ruins'
      if (f.moved) return 'Salvage next turn'
    } else {
      if (!within) return 'Move within one sector'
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
    p.fuel += 4
    f.hp = Math.min(f.hp + 10, f.max)
    star.salvage ??= {}
    star.salvage[p.id] = true
    if (!p.id)
      logEvent(
        s,
        site.name + ' mined. +4 fuel. Next launch in ' + star.name + ' costs 8 fewer crowns.',
        null,
        f.star,
      )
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

  // Legacy IDs 0–7, 8–15 and 16–23 were planetary parking rings.
  // Migrate each ring once, spilling crowded orbits into nearby open space.
  function restoreOrbit(s) {
    const used = new Map()
    for (const f of s.fleets) {
      f.kind ??= 'cruiser'
      f.cargo ??= 1
      f.moved ??= false
      const id = f.transit?.to ?? f.star
      const piece = f.transit ?? f
      const map = orbitalMap(s, id)
      if (!used.has(id)) used.set(id, new Set())
      const occupied = used.get(id)
      const open = (n) =>
        n && !n.solid && !occupied.has(n.id) && (!f.transit || (n.world == null && !n.barren))
      if ((s.rules || 0) < 5 || !open(map.nodes[piece.node])) {
        const old = piece.node
        const body =
          !f.transit &&
          (old == null
            ? map.planets.find((b) => base(s.worlds[b.id], s.players[f.owner]))
            : map.planets[Math.floor(old / 8)])
        const options = map.nodes.filter(open)
        const target = body
          ? choose(options, (n) => -sectorDistance(n, body))
          : options.find((n) => n.world == null) || options[0]
        piece.node = target.id
      }
      occupied.add(piece.node)
    }
  }

  function hullHealth(p, kind = 'cruiser') {
    return (
      (shipClasses[kind].hp + (trait(p, 6) ? 4 : 0) + (has(p, 'carapace') ? 10 : 0)) *
        (has(p, 'ascend') ? 2 : 1) +
      (has(p, 'synthesis') ? 16 : 0)
    )
  }
  function launch(s, p, star, gift = false, worldId, kind = 'cruiser', journeys) {
    if (!Object.hasOwn(shipClasses, kind) || (kind === 'hexeract' && (!p.quantum || !has(p, 'fold'))))
      return false
    const price = fleetPrice(p, s, star, kind)
    if (!s.stars[star] || s.size === 'hearth' || !has(p, 'orbit') || (!gift && p.gold < price)) return false
    const open = free(s, star).filter(
      (n) => n.world !== null && (worldId == null || worldId === n.world) && base(s.worlds[n.world], p),
    )
    if (!open.length) return false
    // Start on the outer side of the globe, then fill adjacent sectors.
    const body = orbitalMap(s, star).planets.find((n) => n.id === open[0].world)
    const node = body.links
      .slice(3)
      .concat(body.links.slice(0, 3))
      .find((i) => open.some((n) => n.id === i))
    if (!gift) {
      p.gold -= price
      if (stripDiscount(s, p, star)) delete s.stars[star].salvage[p.id]
    }
    const max = hullHealth(p, kind)
    const fleet = {
      kind,
      id: s.next++,
      owner: p.id,
      star,
      node,
      hp: max,
      max,
      cargo: 1,
      moved: false,
      spent: !gift,
    }
    s.fleets.push(fleet)
    if (!p.id) seeStar(s, star)
    journeys?.orbit?.('launch', fleet)
    onEntry(s, fleet, journeys)
    return true
  }

  const dimensional = (group) => group?.length && group.every((f) => f.kind === 'hexeract')
  function jumpTurns(s, p, from, to, group) {
    if (has(p, 'tesseract') || dimensional(group)) return 1
    const speed =
      3.1 *
      (group?.length && group.every((f) => f.kind !== 'cruiser') ? 1.5 : 1) *
      (has(p, 'warp') ? 2 : 1) *
      (has(p, 'phase') ? 2 : 1)
    return Math.max(1, Math.ceil(distStar(s.stars[from], s.stars[to]) / speed))
  }
  function jumpCost(s, p, group, id) {
    return group.length ? jumpTurns(s, p, group[0].star, id, group) * group.length : 0
  }
  function jumpBlock(s, p, group, id) {
    const from = group[0]?.star
    if (
      s.outcome ||
      !p.alive ||
      s.players[p.id] !== p ||
      !s.stars[id] ||
      id === from ||
      !group.length ||
      new Set(group).size !== group.length ||
      group.some((f) => !active(s, p, f) || f.moved || f.star !== from)
    )
      return 'Select ready fleets'
    if (!dimensional(group) && !has(p, 'warp') && !s.stars[from].links.includes(id)) return 'No direct route'
    const cost = jumpCost(s, p, group, id)
    if (p.fuel < cost) return 'Need ' + cost + ' fuel · Have ' + p.fuel
    if (free(s, id).filter((n) => n.world == null && !n.barren).length < group.length)
      return 'No arrival space'
    return ''
  }
  function jumpGroup(s, p, group, id) {
    if (jumpBlock(s, p, group, id)) return false
    const turns = jumpTurns(s, p, group[0].star, id, group)
    p.fuel -= jumpCost(s, p, group, id)
    for (const f of group) depart(s, p, f, id, turns)
    if (!p.id && turns > 1)
      logEvent(
        s,
        group.length +
          (group.length === 1 ? ' fleet' : ' fleets') +
          ' bound for ' +
          s.stars[id].name +
          ' · ' +
          turns +
          ' turns.',
        null,
        id,
      )
    return true
  }
  function jump(s, p, f, id) {
    return jumpGroup(s, p, [f], id)
  }
  function depart(s, p, f, id, turns) {
    // Enter in open space near the inner world. Reserve a separate sector
    // for every fleet even when several convoys arrive on the same turn.
    const map = orbitalMap(s, id)
    const dest = map.planets[0] ?? map.sun
    const open = free(s, id).filter((n) => n.world == null && !n.barren)
    const target = choose(
      open,
      (n) => -Math.abs(3 - sectorDistance(n, dest)) * 10 - Math.abs(n.r - dest.r) - (n.q > dest.q ? 1 : 0),
    )
    const node = target.id
    f.spent = true
    // A one-turn jump uses today's order. Each additional turn is
    // spent in transit with its berth reserved at the destination.
    if (turns === 1) arrive(s, p, f, id, node)
    else f.transit = { to: id, node, remaining: turns - 1, turns }
  }
  function arrive(s, p, f, id, node) {
    delete f.transit
    f.node = node
    f.star = id
    const discovered = s.stars[id].kind === 'blackhole' && !p.quantum
    if (discovered) p.quantum = true
    if (!p.id) {
      seeStar(s, id)
      logEvent(
        s,
        'Arrived at ' +
          s.stars[id].name +
          (s.stars[id].kind === 'blackhole' ? '. Black hole transit.' : '. Planetary survey complete.'),
        null,
        id,
        { kind: 'arrival', fleet: f.id, node },
      )
      if (discovered)
        logEvent(s, 'Beyond the horizon · Quantum research unlocked.', null, id, {
          kind: 'quantum',
          fleet: f.id,
          node,
        })
    } else if (s.stars[id].worlds.some((w) => cities(s.worlds[w], 0).length)) {
      meet(s, p, null, id)
      logEvent(s, 'Incoming ' + faction(p).name + ' fleet at ' + s.stars[id].name + '!', null, id, {
        kind: 'incoming',
        node,
      })
    }
    const owner = stationOwner(s, s.stars[id], 'battery')
    if (isRival(p, owner)) {
      hit(s, f, 8)
      if (!p.id || !owner) {
        meet(s, p.id ? p : s.players[owner], null, id)
        logEvent(
          s,
          'Gate bastion at ' +
            s.stars[id].name +
            (f.hp ? ' hit Fleet ' + f.id + ' for 8.' : ' destroyed Fleet ' + f.id + '.'),
          null,
          id,
          { kind: f.owner ? 'defense' : f.hp ? 'fleetHit' : 'fleetLost', fleet: f.id, node },
        )
      }
    }
    return true
  }

  // The first sector inside enemy control is a legal destination, never
  // a shortcut. Combat and bombardment are still available after stopping.
  function interceptionZones(s, p, id) {
    const map = orbitalMap(s, id)
    const stop = new Set()
    function cover(n, range) {
      stop.add(n.id)
      if (range) for (const j of n.links) cover(map.nodes[j], range - 1)
    }
    for (const b of fleetAt(s, id)) if (isRival(p, b.owner)) cover(map.nodes[b.node], 1)
    for (const body of map.planets) {
      let reach = 0
      for (const t of s.worlds[body.id].tiles) {
        if (!hostileCity(p, t)) continue
        if (t.city.lances) {
          reach = 2
          break
        }
        if (t.city.sentries) reach = 1
      }
      if (reach) cover(map.nodes[body.center], reach)
    }
    if (isRival(p, stationOwner(s, s.stars[id], 'battery')))
      for (const i of map.anchors[1].access) stop.add(i)
    return stop
  }
  function orbitMoves(s, p, f, previous, zones) {
    if (!active(s, p, f) || f.moved) return []
    const { nodes } = orbitalMap(s, f.star)
    const stop = zones ?? interceptionZones(s, p, f.star)
    const seen = new Set(fleetAt(s, f.star).map((a) => a.node))
    for (const a of s.fleets) if (a.transit?.to === f.star) seen.add(a.transit.node)
    const out = []
    let frontier = [f.node]
    const speed = orbitSpeed(s, p, f.star, f)
    for (let step = 0; step < speed; step++) {
      const next = []
      for (const i of frontier)
        for (const j of nodes[i].links) {
          if (seen.has(j) || nodes[j].solid) continue
          seen.add(j)
          previous?.set(j, i)
          out.push(nodes[j])
          if (!stop.has(j)) next.push(j)
        }
      frontier = next
    }
    return out
  }
  function flightPath(s, p, f, id) {
    const previous = new Map()
    orbitMoves(s, p, f, previous)
    if (!previous.has(id)) return []
    const route = []
    const { nodes } = orbitalMap(s, f.star)
    for (let k = id; k != null; k = previous.get(k)) route.unshift(nodes[k])
    return route
  }
  function fly(s, p, f, nodeId, journeys) {
    const route = flightPath(s, p, f, nodeId)
    if (!route.length) return false
    const oldWorld = nodeOf(s, f).world
    f.node = nodeId
    f.moved = true
    journeys?.orbit?.('fly', f, route)
    if (nodeOf(s, f).world !== oldWorld) onEntry(s, f, journeys)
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
    const ours = p.id ? b : f
    const before = ours.hp,
      targetHealth = b.hp
    hit(s, b, Math.max(1, shipPower(p, f) - shield(other, b)))
    if (b.hp && orbitDistance(s, f, b) === 1)
      hit(s, f, Math.max(1, Math.ceil(shipPower(other, b) * 0.65) - shield(p, f)))
    f.spent = true
    if (!p.id || !other.id) {
      meet(s, p.id ? p : other, null, f.star)
      const battle = 'Orbital battle at ' + s.stars[f.star].name
      const outcome = !ours.hp
        ? 'Fleet ' + ours.id + ' destroyed'
        : !f.hp || !b.hp
          ? 'Enemy fleet destroyed'
          : before === ours.hp
            ? 'Enemy fleet −' + (targetHealth - b.hp) + ' HP'
            : 'Fleet ' + ours.id + ' −' + (before - ours.hp) + ' HP'
      logEvent(s, battle + ' · ' + outcome, null, f.star, {
        kind: !ours.hp ? 'fleetLost' : p.id ? 'fleetHit' : 'duel',
        fleet: ours.id,
        node: ours.node,
      })
    }
    return true
  }

  function dropSites(w, p) {
    // Favor an open plain. A dense world must remain conquerable, so use a
    // platform on an empty water tile if there is no land left.
    const founding = p && !cities(w, p.id).length
    const vacant = w.tiles.filter(
      (t) => !t.city && !t.site && !t.work && !(p ? visibleUnitAt(w, p, t) : unitAt(w, t)),
    )
    // On a fully claimed planet a landing deploys infantry without
    // establishing a base. The player must capture a city instead.
    const empty = founding ? vacant.filter((t) => !influence(w, t)) : vacant
    const options = empty.length ? empty : vacant.filter((t) => t.type !== 'water')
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
    if (!cities(w, p.id).length && !influence(w, t)) {
      delete w.mineOwner
      capital(w, p, t, w.name + ' Base')
      syncTrade(s, w)
    } else if (t.type === 'water') {
      Object.assign(t, { type: 'plain', res: null })
      syncTrade(s, w)
    }
    recruit(s, w, p, t, has(p, 'paradox') ? 'paradox' : 'robot')
    f.cargo = 0
    f.spent = true
    if (!p.id) seeStar(s, w.star)
    if (!p.id || cities(w, 0).length) {
      meet(s, p, w)
      logEvent(s, (p.id ? faction(p).name : 'Your fleet') + ' landed on ' + w.name + '.', w.id, null, {
        kind: p.id ? 'invasion' : 'landing',
        tile: t.i,
      })
    }
    return true
  }
  function canResupply(s, p, f, w) {
    if (!active(s, p, f) || f.cargo !== 0) return false
    if (has(p, 'continuum')) return true
    if (p.gold < 8) return false
    if (has(p, 'gates')) return true
    const planet = w ?? s.worlds[nodeOf(s, f)?.world]
    return close(s, f, planet) && base(planet, p)
  }
  function resupply(s, p, f, w) {
    if (!canResupply(s, p, f, w)) return false
    if (!has(p, 'continuum')) p.gold -= 8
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
    if (!active(s, p, f) || !hull(f).strike || !close(s, f, w)) return false
    return t === undefined ? w.tiles.some((v) => target(w, p, v)) : onWorld(s, w, t) && target(w, p, t)
  }
  function protectedTile(w, p, t) {
    const city = influence(w, t)?.city
    const unit = hostileUnit(w, p, t)
    return !!(
      city?.shields &&
      !city.offline &&
      isRival(p, city.owner) &&
      (!unit || unit.owner === city.owner)
    )
  }
  function strikeDamage(p, f, w, t) {
    const base = hull(f).strike * (has(p, 'nova') ? 1.5 : 1)
    return w && t && protectedTile(w, p, t) ? base / 2 : base
  }
  function strike(s, p, f, w, t) {
    if (!t || !canStrike(s, p, f, w, t)) return false
    const u = hostileUnit(w, p, t)
    const city = hostileCity(p, t)
    const damage = strikeDamage(p, f, w, t)
    const shielded = city && t.city.shields
    if (city) t.city.offline = shielded ? 2 : 3
    if (u) {
      u.hp = Math.max(0, u.hp - damage)
      if (!u.hp) w.units.splice(w.units.indexOf(u), 1)
    }
    f.spent = true
    if (!p.id || u?.owner === 0 || (city && t.city.owner === 0)) {
      meet(s, p, w)
      logEvent(
        s,
        'Orbital strike on ' +
          w.name +
          '. ' +
          (city ? t.city.name + (shielded ? ' disabled for one turn. ' : ' disabled for two turns. ') : '') +
          (u ? (u.hp ? 'Ground unit hit for ' + damage + '.' : 'Ground unit lost.') : ''),
        w.id,
        null,
        { kind: p.id ? 'bombardment' : 'strike', tile: t.i },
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
    if (!f || f.transit || !w || f.star !== w.star || !Number.isFinite(defensePrice(key))) return false
    if (key === 'shields') return false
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
  // Resolve evasion deterministically for a particular shot. Undo and save
  // reloads cannot reroll the result. A missed shot still uses the defense.
  function evades(s, w, t, f, key) {
    if (f.kind !== 'lander') return false
    let seed =
      s.seed ^
      Math.imul(f.id, 73856093) ^
      Math.imul(t.i, 19349663) ^
      Math.imul(s.turn, 83492791) ^
      (w.id << 8) ^
      key.length
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b)
    return ((seed ^ (seed >>> 16)) >>> 0) % 3 !== 0
  }
  function onEntry(s, f, journeys) {
    const w = s.worlds[nodeOf(s, f).world]
    if (!w) return
    for (const t of w.tiles) {
      if (!f.hp) break
      const c = t.city
      if (!c?.sentries || c.offline || c.droneTurn === s.turn || !isRival(s.players[f.owner], c.owner))
        continue
      respond(s, s.players[c.owner], w, t, f, 'sentries')
      journeys?.orbit?.('defense', f, w)
    }
  }
  function respond(s, p, w, t, f, key) {
    if (key === 'sentries') t.city.droneTurn = s.turn
    if (evades(s, w, t, f, key)) {
      if (!p.id || !f.owner)
        logEvent(s, 'Swift lander #' + f.id + ' evaded ' + t.city.name + ' defenses.', w.id, f.star, {
          kind: 'evaded',
          fleet: f.id,
          node: f.node,
        })
      return
    }
    const amount = key === 'sentries' ? 4 : 8
    hit(s, f, amount)
    if (!p.id || !f.owner) {
      meet(s, p.id ? p : s.players[f.owner], w)
      logEvent(
        s,
        t.city.name +
          (key === 'sentries' ? ' drones' : ' orbital array') +
          (f.hp ? ' hit Fleet ' + f.id + ' for ' + amount + '.' : ' destroyed Fleet ' + f.id + '.'),
        w.id,
        f.star,
        { kind: f.owner ? 'defense' : f.hp ? 'fleetHit' : 'fleetLost', fleet: f.id, node: f.node },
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
    for (const f of s.fleets.slice())
      if (f.owner === p.id) {
        if (f.transit) {
          if (--f.transit.remaining === 0) {
            const from = s.stars[f.star]
            arrive(s, p, f, f.transit.to, f.transit.node)
            journeys?.orbit?.('jump', f, from)
          }
          continue
        }
        if (!f.spent && !f.moved) {
          const dock = s.worlds[nodeOf(s, f).world]
          const before = f.hp
          f.hp = Math.min(f.max, f.hp + (dock && base(dock, p) ? 5 : 2))
          if (f.hp > before && s.stars[f.star].known) journeys?.repair?.(f, f.hp - before)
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
          if (t.city.sentries && t.city.droneTurn !== s.turn) {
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
      const kill = shipPower(p, f) - shield(s.players[b.owner], b) >= b.hp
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
    if (best !== current) fly(s, p, f, best.id, journeys)
    const b = target(f)
    if (!duel(s, p, f, b)) return false
    journeys?.orbit?.('duel', b, f)
    return true
  }
  // Both the Approach action and the AI choose a reachable waypoint.
  function approachSector(s, p, f, dest) {
    if (!f || !dest) return
    const from = nodeOf(s, f)
    const access = dest.access ?? dest.links
    if (access.includes(from.id)) return
    const zones = interceptionZones(s, p, f.star)
    return choose(
      orbitMoves(s, p, f, null, zones),
      (n) =>
        (access.includes(n.id) ? 100 : 0) -
        sectorDistance(n, dest) * 10 -
        Number(zones.has(n.id)) * 2 -
        Math.hypot(n.x - dest.x, n.y - dest.y) / 100,
    )
  }
  function approach(s, p, f, w, journeys) {
    const body = orbitalMap(s, w.star).planets.find((n) => n.id === w.id)
    const best = approachSector(s, p, f, body)
    if (best) fly(s, p, f, best.id, journeys)
  }
  function support(s, p, f, w, journeys) {
    if (!f.hp || !hull(f).strike || !close(s, f, w)) return false
    const candidates = w.tiles.filter((t) => target(w, p, t))
    const tile = choose(candidates, (t) => {
      const u = hostileUnit(w, p, t)
      let score = u ? (u.hp <= strikeDamage(p, f, w, t) ? 16 : 8) : 0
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
    const docks = bases.filter((a) => p.gold >= fleetPrice(p, s, a.id, 'lander'))
    if (docks.length && mine.length < Math.min(7, bases.length + 1) && rng() < 0.33 + s.difficulty * 0.1) {
      const home = choose(docks, (b) => hostile(b).length * 3 + rng())
      if (home) {
        const kind =
          p.quantum && has(p, 'fold') && p.gold >= fleetPrice(p, s, home.id, 'hexeract')
            ? 'hexeract'
            : p.gold >= fleetPrice(p, s, home.id)
              ? 'cruiser'
              : 'lander'
        launch(s, p, home.id, false, undefined, kind, journeys)
      }
    }
    if (has(p, 'sentries') || has(p, 'lances') || has(p, 'shields')) {
      for (const a of bases)
        for (const id of a.worlds) {
          const w = s.worlds[id],
            underAttack = hostile(a).length > 0
          if (!underAttack && rng() > 0.08) continue
          const city = choose(
            cities(w, p.id).filter(
              (t) => !t.city.offline && (!t.city.sentries || !t.city.lances || !t.city.shields),
            ),
            (t) => t.city.level,
          )
          if (!city) continue
          for (const key of ['lances', 'sentries', 'shields'])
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
      const local = bases.find((a) => mine.some((f) => !f.transit && f.star === a.id) && !hostile(a).length)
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
      const takeover = nearby.find((site) => site.access.includes(f.node) && isRival(p, site.owner))
      if (takeover && buildStation(s, p, f.star, takeover.id)) {
        journeys?.orbit?.('station', f, takeover)
        continue
      }
      const relic = nearby.find(
        (site) => site.kind === 'relic' && site.remaining && site.access.includes(f.node),
      )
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
      const potential = s.stars.filter(
        (b) =>
          b !== star && (has(p, 'warp') || star.links.includes(b.id)) && jumpCost(s, p, [f], b.id) <= p.fuel,
      )
      const option = choose(potential, (b) => {
        const priority =
          b.kind === 'blackhole' && !p.quantum
            ? 6
            : bases.includes(b) && hostile(b).length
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
    hullHealth,
    advanceOrbits,
    fuelIncome,
    jumpCost,
    interceptionZones,
    approachSector,
    flightPath,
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
    jumpTurns,
    jumpBlock,
    jumpGroup,
    strikeDamage,
    fleetPrice,
    fleetAt,
    shipPower,
    restoreOrbit,
    refresh,
    plan,
  }
}
