// Turn processing stays synchronous. Only the visible part of the current map
// gets a short-lived history. The save always contains the resolved order.
import {
  human,
  heading,
  canSeeUnit,
  visibleUnitAt,
  range,
  fleetAt,
  orbitalMap,
  scoutSight,
} from './engine.mjs'

function withWorld(s, w) {
  const worlds = s.worlds.slice()
  worlds[w.id] = w
  return { ...s, worlds }
}

export function scoutFrames(s, w, origin, route, seen) {
  // Rebuild the visible area as each step lands, leaving the actual survey
  // untouched. A scout is a temporary piece, never a second unit on a tile.
  const tiles = w.tiles.map((t) => (seen[t.i] ? t : { ...t, seen: false }))
  let board = { ...w, tiles }
  let from = origin,
    facing = 1
  return route.map((index) => {
    const to = w.tiles[index]
    const next = board.tiles.slice()
    for (const t of scoutSight(w, to)) next[t.i] = t
    facing = heading(from, to, facing)
    const before = withWorld(s, board)
    board = { ...board, tiles: next }
    const frame = {
      kind: 'scout',
      owner: 0,
      before,
      after: withWorld(s, board),
      path: [from, to],
      u: { type: 'scout', owner: 0, facing, expedition: true },
      duration: 160,
      impact: 0.85,
    }
    from = to
    return frame
  })
}

function copyTile(t) {
  return t.city ? { ...t, city: { ...t.city, bonuses: [...t.city.bonuses] } } : { ...t }
}

function damageAt(before, after, t, viewer) {
  if (!t?.seen) return 0
  const victim = visibleUnitAt(before, viewer, t)
  if (!victim) return 0
  const survivor = after.units.find((v) => v.id === victim.id)
  return Math.max(0, victim.hp - (survivor?.hp ?? 0))
}

export function watchSurface(s, world, inView = () => true) {
  const frames = [],
    viewer = human(s)
  // Movement and combat change pieces only. Share the terrain between them.
  let tiles = world.tiles.map(copyTile)
  const snapshot = () => {
    const board = { ...world, tiles, units: world.units.map((u) => ({ ...u })) }
    const shot = withWorld(s, board)
    shot.players = s.players.map((p) => ({ ...p }))
    return shot
  }
  let current = snapshot(),
    owner
  function action(w, kind, t, unit, route) {
    if (w !== world) return
    const before = current,
      last = before.worlds[w.id]
    if (!['move', 'attack', 'recruit', 'heal', 'upgrade', 'contact'].includes(kind))
      tiles = w.tiles.map(copyTile)
    const after = (current = snapshot())
    const frame = { kind, owner, before, after, to: tiles[t.i], duration: 180, impact: 0.28 }
    const u = unit && last.units.find((v) => v.id === unit.id)
    const from = u && last.tiles[u.tile]
    const shown = from?.seen && canSeeUnit(last, viewer, u)
    if (kind === 'move') {
      const arrives = t.seen && canSeeUnit(w, viewer, unit)
      // Never draw a route through unexplored squares or expose a land spy
      // just because it was detected at the end of its move.
      if (shown && arrives && route.every((a) => a.seen && (u.type !== 'spy' || a.type === 'water'))) {
        if (!route.some(inView)) return
        frame.u = u
        frame.path = route.map((a) => tiles[a.i])
        frame.duration = 145 + 48 * (route.length - 2)
        frame.impact = 1
      } else if (arrives && inView(t)) frame.kind = 'arrive'
      else if (shown && inView(from)) {
        frame.kind = 'depart'
        frame.to = from
      } else return
    } else if (kind === 'attack' || kind === 'strike') {
      if (t.seen && inView(t)) {
        frame.loss = damageAt(last, w, t, viewer)
        if (shown) {
          frame.u = u
          frame.from = from
          frame.ranged = range(u) > 1
          frame.advance = unit.tile === t.i
          frame.counter = damageAt(last, w, from, viewer)
        }
      } else if (shown && inView(from)) {
        // Only show the visible side of a fight across the fog boundary.
        frame.to = from
        frame.loss = damageAt(last, w, from, viewer)
      } else return
      frame.duration = 305
      frame.impact = 0.38
    } else {
      if (!t.seen || !inView(t) || (unit && !canSeeUnit(w, viewer, unit))) return
      if (kind === 'capture') frame.duration = 260
    }
    frames.push(frame)
  }
  return {
    frames,
    action,
    start: (p) => {
      owner = p.id
    },
  }
}

// Systems show individual fleets. The galaxy only shows fleet counts and
// travel between surveyed systems. No flight reveals an unknown star.
export function watchSpace(s, system, inView = () => true) {
  const frames = [],
    galaxy = system == null
  let map = galaxy ? null : orbitalMap(s, system)
  function snapshot() {
    const fleets = (galaxy ? s.fleets : fleetAt(s, system)).map((f) => ({ ...f }))
    const stars = s.stars.slice()
    if (!galaxy) {
      const a = s.stars[system]
      stars[system] = { ...a, stations: { ...a.stations }, deposits: { ...a.deposits } }
    }
    return { ...s, stars, fleets }
  }
  let current = snapshot(),
    owner
  function orbit(kind, f, other) {
    const jump = kind === 'jump'
    const here = !f.transit && (galaxy ? s.stars[f.star].known : f.star === system)
    const left = jump && (galaxy ? other.known : other.id === system)
    if (!here && !left) return
    if (galaxy && !jump && kind !== 'launch' && !['defense', 'duel'].includes(kind)) return
    const before = current,
      after = (current = snapshot())
    const previous = before.fleets.find((b) => b.id === f.id)
    const frame = { before, after, kind, owner, duration: 180, impact: 0.35 }
    if (galaxy) {
      if (!jump && before.fleets.length === after.fleets.length) return
      frame.to = here ? s.stars[f.star] : other
      if (left && here) frame.from = other
    } else {
      frame.to = map.nodes[here ? f.node : previous?.node]
      if (kind === 'fly' && previous) {
        frame.ship = previous
        if (Array.isArray(other)) frame.flight = other
        frame.from = map.nodes[previous.node]
        frame.duration = 185
        frame.impact = 1
      } else if (['duel', 'defense', 'strike', 'land'].includes(kind)) {
        const planet = map.planets.find((n) => n.id === other.id)
        if (kind === 'duel') frame.from = map.nodes[other.node]
        else if (kind === 'defense') frame.from = planet
        else {
          frame.from = frame.to
          frame.to = planet
        }
        frame.loss = previous ? previous.hp - f.hp : 0
        frame.duration = 280
      } else if (['station', 'harvest', 'explore'].includes(kind)) frame.to = other
    }
    if (frame.to && (inView(frame.to) || (frame.from && inView(frame.from)))) frames.push(frame)
  }
  return {
    frames,
    orbit,
    revolve() {
      if (galaxy || !map.planets.length) return
      const before = current,
        after = (current = snapshot())
      map = orbitalMap(s, system)
      frames.push({ kind: 'revolve', owner: 0, before, after, duration: 620, impact: 1 })
    },
    start: (p) => {
      owner = p.id
    },
  }
}
