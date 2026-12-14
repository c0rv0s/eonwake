// A fixed axial coordinate identifies a patch of space for the whole campaign.
// The star, planets and stations occupy space. Only their surroundings are navigable.
const cells = [],
  byCoord = new Map()
const directions = [
  [1, 0],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [0, -1],
  [1, -1],
]
export const pitch = 36
export const systemRadius = 13.1 * pitch
const root = Math.sqrt(3) / 2
const key = (q, r) => q * 64 + r
const lookup = (q, r) => byCoord.get(key(q, r))
export function sectorDistance(a, b) {
  if (!a || !b) return Infinity
  const q = a.q - b.q,
    r = a.r - b.r
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))
}
const sun = { q: 0, r: 0, x: 0, y: 0 }
for (let r = -15; r <= 15; r++) {
  for (let q = -15; q <= 15; q++) {
    const x = pitch * (q + r / 2),
      y = pitch * r * root
    if (Math.hypot(x, y) > systemRadius || sectorDistance({ q, r }, sun) < 2) continue
    const cell = { id: cells.length, q, r, x, y, world: null }
    cells.push(cell)
    byCoord.set(key(q, r), cell)
  }
}
for (const n of cells)
  n.links = directions.flatMap(([q, r]) => {
    const b = lookup(n.q + q, n.r + r)
    return b ? [b.id] : []
  })

// Each track has its own period. A turn uses an exact phase, so save/load
// and opening a previously unseen system never accumulate rounding errors.
const tracks = [
  { radius: 3.85, period: 16, start: 2.82 },
  { radius: 7.1, period: 32, start: 1.18 },
  { radius: 10.35, period: 52, start: -0.46 },
]
const orbitalBody = (track, angle) => {
  const x = track.radius * Math.cos(angle),
    y = track.radius * Math.sin(angle)
  // Round all three cube coordinates and correct the largest residual.
  const r = y / root,
    q = x - r / 2,
    t = -q - r
  let a = Math.round(q),
    b = Math.round(r),
    d = Math.round(t)
  if (Math.abs(q - a) > Math.max(Math.abs(r - b), Math.abs(t - d))) a = -b - d
  else if (Math.abs(r - b) > Math.abs(t - d)) b = -a - d
  return { ...lookup(a, b), radius: track.radius * pitch, period: track.period, angle }
}
const layouts = new WeakMap()
export function orbitalMap(s, starId, turn = s.turn) {
  const star = s.stars[starId]
  const cached = layouts.get(star)
  if (cached?.turn === turn) return cached
  const nodes = cells.slice()
  const planets = [],
    anchors = []
  const solid = (n) => {
    nodes[n.id] = { ...n, solid: true }
  }
  if (star.kind !== 'blackhole') {
    const body = (index, offset = 0) => {
      const track = tracks[index]
      const angle =
        track.start + starId * 2.4 + offset + (((turn - 1) % track.period) * Math.PI * 2) / track.period
      return orbitalBody(track, angle)
    }
    for (const [index, id] of star.worlds.entries()) {
      const center = body([0, 2, 1][index])
      solid(center)
      planets.push({ ...center, center: center.id, id })
      for (const i of center.links) nodes[i] = { ...nodes[i], world: id }
    }
    // The barren mining world shares the middle track, half a revolution
    // from the middle planet. Outer stations never intersect a planet.
    const rock = body(1, Math.PI)
    for (const i of rock.links) nodes[i] = { ...nodes[i], barren: true }
    const sites = [sun, lookup(4, -14), rock, lookup(-13, 2), lookup(13, -2), lookup(-4, 14)]
    for (const site of sites.slice(1)) solid(site)
    for (const site of sites) {
      const access =
        site === sun
          ? cells.filter((n) => sectorDistance(n, sun) === 2).map((n) => n.id)
          : site.links.filter((i) => !nodes[i].solid)
      const approach = access.find((i) => nodes[i].world === null) ?? access[0]
      anchors.push({
        x: site.x,
        y: site.y,
        q: site.q,
        r: site.r,
        node: approach,
        access,
        radius: site.radius,
        period: site.period,
      })
    }
  }
  const map = { turn, nodes, planets, sun, anchors }
  layouts.set(star, map)
  return map
}

// Keep each escort's relative bearing. Allocate their new positions together
// before resolving rare encounters with passing ships or reserved arrivals.
export function advanceOrbits(s, journeys) {
  const ids = new Set()
  for (const f of s.fleets) ids.add(f.transit?.to ?? f.star)
  for (const id of ids) {
    if (!s.stars[id].worlds.length) continue
    const before = orbitalMap(s, id, s.turn - 1),
      after = orbitalMap(s, id)
    const claimed = new Set(),
      displaced = []
    const local = s.fleets.filter((f) => (f.transit?.to ?? f.star) === id)
    const claim = (piece, n) => {
      if (!n || n.solid || claimed.has(n.id)) return false
      piece.node = n.id
      claimed.add(n.id)
      return true
    }
    const drifting = []
    for (const f of local) {
      if (f.transit) continue
      const cell = before.nodes[f.node]
      if (cell.world == null && !cell.barren) {
        drifting.push(f)
        continue
      }
      const a = cell.barren ? before.anchors[2] : before.planets.find((p) => p.id === cell.world)
      const b = cell.barren ? after.anchors[2] : after.planets.find((p) => p.id === cell.world)
      const target = lookup(cell.q + b.q - a.q, cell.r + b.r - a.r)
      if (!claim(f, after.nodes[target?.id])) displaced.push([f, b])
    }
    for (const f of drifting) {
      const n = after.nodes[f.node]
      if (!claim(f, n)) displaced.push([f, n])
    }
    for (const f of local)
      if (f.transit) {
        const n = after.nodes[f.transit.node]
        if (n.world != null || n.barren || !claim(f.transit, n)) displaced.push([f.transit, n])
      }
    for (const [piece, point] of displaced) {
      const open = after.nodes.filter((n) => !n.solid && n.world == null && !n.barren && !claimed.has(n.id))
      claim(piece, open.sort((a, b) => sectorDistance(a, point) - sectorDistance(b, point))[0])
    }
  }
  journeys?.revolve?.()
}
