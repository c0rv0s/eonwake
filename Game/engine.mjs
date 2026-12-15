import { atPeace, hostile, embassyGold } from './diplomacy.mjs'
import {
  monuments,
  monumentForTech,
  initMonuments,
  checkMonument,
  recordKill,
  breakPeace,
  finishPeaceTurn,
} from './monuments.mjs'
import {
  workGold as tileGold,
  workFits as tileFits,
  fitsHere,
  isCoast,
  workPopulation,
  syncProcessors,
  templePoints,
  matureTemples,
  landscape,
  canShape,
  bridgeSpan,
  bridgePrice,
} from './economy.mjs'
import { createOrbits } from './orbit.mjs'
import {
  tribes,
  assignLiveries,
  ages,
  treeFor,
  cultureOf,
  boats,
  airborne,
  unitName,
  eliteOf,
  rewardInfo,
  expeditionSteps,
  techById,
  troops,
  works,
  starNames,
  worldNames,
  towns,
  settings,
  bonusChoices,
} from './content.mjs'
import { createCultures } from './cultures.mjs'
import { createEspionage } from './espionage.mjs'

export function random(seed) {
  let x = seed | 0
  return () => {
    x |= 0
    x = (x + 0x6d2b79f5) | 0
    let a = Math.imul(x ^ (x >>> 15), 1 | x)
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296
  }
}
export function shuffle(xs, rng) {
  let a = xs.slice()
  for (let j = a.length - 1; j > 0; j--) {
    let i = Math.floor(rng() * (j + 1))
    ;[a[j], a[i]] = [a[i], a[j]]
  }
  return a
}
export const distance = (a, b) => Math.max(Math.abs(a.q - b.q), Math.abs(a.r - b.r))
export const has = (p, key) => !key || p.tech.includes(key)
export const faction = (p) => (p.livery ? { ...tribes[p.tribe], ...p.livery } : tribes[p.tribe])
export const trait = (p, i) => p.tribe % 10 === i
export const human = (s) => s.players[0]
export const cities = (w, id) => w.tiles.filter((t) => t.city && t.city.owner === id)
export function controlled(w) {
  let owners = new Set(w.tiles.filter((t) => t.city).map((t) => t.city.owner))
  return owners.size === 1 ? [...owners][0] : owners.size === 0 ? -1 : -2
}
export function starOwner(s, star) {
  let holders = new Set(star.worlds.map((i) => controlled(s.worlds[i])).filter((i) => i !== -1))
  return holders.size === 1 ? [...holders][0] : holders.size === 0 ? -1 : -2
}
const distStar = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
]
export const at = (w, q, r) =>
  q < -w.radius || q >= w.radius || r < -w.radius || r >= w.radius
    ? undefined
    : w.tiles[(r + w.radius) * w.diameter + q + w.radius]
export const around = (w, t) => t.n.map((i) => w.tiles[i])
export const unitAt = (w, t) => w.units.find((u) => u.tile === t.i)
const espionage = createEspionage({
  airborne,
  around,
  distance,
  has,
  unitAt,
  recruit,
  logEvent,
  choose,
  costsTo,
  moves,
  move,
  survey,
})
export const canSeeUnit = espionage.canSeeUnit
export const visibleUnitAt = espionage.visibleUnitAt
const native = createCultures({
  syncTrade,
  around,
  sightTiles,
  distance,
  influence,
  cities,
  unitAt,
  visibleUnitAt,
  has,
  grow,
  recruit,
  survey,
})
export const nativeOptions = native.nativeOptions
export const nativeAction = native.nativeAction
export const mission = espionage.mission
export const missionBlock = espionage.missionBlock
export const spyTargets = espionage.spyTargets
export const raid = espionage.raid
// Claims belong to a city tile and follow it through conquest. Village
// centers are reserved for their own future city.
function claimRing(w, seat, radius) {
  for (const t of sightTiles(w, seat, radius)) {
    if (t.site === 'village' || (t !== seat && (t.city || w.tiles[t.claim]?.city))) continue
    t.claim = seat.i
  }
}
export function capital(w, p, t, name, level = 1, home = false) {
  delete w.mineOwner
  delete t.road
  delete t.bridge
  delete t.builder
  Object.assign(t, {
    type: 'plain',
    res: null,
    work: null,
    site: null,
    city: { owner: p.id, name, level, pop: 0, home, offline: 0, bonuses: [] },
  })
  if (home) t.city.founder = p.id
  claimRing(w, t, 1)
}
export function recruit(s, w, p, t, type, ready = false) {
  if (!t || unitAt(w, t)) return
  let max = recruitHealth(p, type)
  let u = {
    id: s.next++,
    owner: p.id,
    tile: t.i,
    type,
    facing: p.id ? 3 : 1,
    hp: max,
    max,
    moved: !ready,
    acted: !ready,
    rank: 0,
    kills: 0,
  }
  w.units.push(u)
  if (!p.id) survey(s, w, t, sight(u, t))
  return u
}
export const forms = {
  mixed: 'Random',
  basin: 'Great lakes',
  continents: 'Continents',
  islands: 'Archipelago',
  steppes: 'Drylands',
  ridge: 'Highlands',
  atoll: 'Ring sea',
}
export const diameters = [10, 16, 20, 24, 32, 40]
export const openingSight = 2
// Two expanded cities have two rings each, leaving four tiles between centers.
// Budget roughly one capital and one potential village per starting tribe.
const citySpacing = 5
export function localCapacity(diameter) {
  return Math.max(2, Math.min(16, Math.floor(diameter ** 2 / (2 * citySpacing ** 2))))
}
export function localCount(diameter, requested) {
  return Math.max(2, Math.min(Math.trunc(requested) || 2, localCapacity(diameter)))
}
export function campaignPopulation(size, locals, systems = settings[size]?.systems ?? 6) {
  if (size === 'hearth' || systems === 1) return locals
  if (systems === 32) return 100
  return Math.min(100, Math.max(Math.round(systems * 2.7), locals + Math.ceil((systems - 1) * 1.6)))
}
export const climateNames = [
  'Orchard hills',
  'Spore heath',
  'Thunder mesa',
  'Emerald woods',
  'Moonstone',
  'Palm coast',
  'Cinder fields',
  'Violet glade',
  'Frostwood',
  'Savanna',
]
export function reconnect(w) {
  for (let t of w.tiles) t.n = dirs.map(([q, r]) => at(w, t.q + q, t.r + r)?.i).filter((i) => i !== undefined)
}
function noise(seed, x, y) {
  const q = Math.floor(x),
    r = Math.floor(y),
    smooth = (u) => u * u * (3 - 2 * u)
  const f = (a, b) => random(Math.imul(a, 238147) ^ Math.imul(b, 451303) ^ seed)()
  let a = smooth(x - q),
    b = smooth(y - r)
  return (f(q, r) * (1 - a) + f(q + 1, r) * a) * (1 - b) + (f(q, r + 1) * (1 - a) + f(q + 1, r + 1) * a) * b
}
function mapTiles(w, seed, rng) {
  const { radius: r, diameter: n, form } = w
  const angle = rng() * Math.PI,
    lean = Math.cos(angle),
    tilt = Math.sin(angle)
  let land = []
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5 - r) / r,
        v = (y + 0.5 - r) / r,
        d = Math.hypot(u, v)
      const a = u * lean + v * tilt,
        b = u * tilt - v * lean
      const rough = noise(seed + 31, x / 2.35, y / 2.35) - 0.5
      const coast = noise(seed, 2.8 * a, 2.8 * b) - 0.5
      const inland = noise(seed + 48, x / 4.3, y / 4.3) - 0.5
      const valley = Math.abs(a + 0.23 * Math.sin(b * 4) + rough * 0.34)
      const z =
        {
          basin: inland * 0.5 + coast * 0.62 + 0.17,
          continents: Math.min(valley - 0.15, 1.04 - d) + coast * 0.55,
          islands: noise(seed + 47, 4.1 * u, 4.1 * v) - 0.51 + coast * 0.42 - 0.19 * Math.max(0, d - 0.68),
          steppes: inland * 0.31 + coast * 0.64 + 0.35,
          ridge: Math.min(1.2 - d, 0.28 + inland * 0.56) + coast * 0.62,
          atoll: 0.29 - Math.abs(d - 0.65) + coast * 0.4,
        }[form] +
        rough * 0.36
      let tile = { i: w.tiles.length, q: x - r, r: y - r, type: z < 0 ? 'water' : 'plain', seen: false }
      w.tiles.push(tile)
      if (z >= 0) land.push(tile)
    }
  reconnect(w)
  return land
}
function edgeDistance(w, t) {
  return w.radius - 0.5 - Math.max(Math.abs(t.q + 0.5), Math.abs(t.r + 0.5))
}
// Search outward in walking order. Among equally short paths prefer
// existing land, and never cut through a capital or its special resources.
function openingVillage(w, home, sites, rng) {
  const routes = new Map([[home, { steps: 0, cost: 0 }]])
  let village,
    best = -Infinity
  for (const [t, route] of routes) {
    // Search beyond the usual seven steps only if the coast or other
    // capitals prevent a closer village. Rivals can share a destination.
    if (route.steps > citySpacing + 2 && village) break
    const steps = route.steps + 1
    for (const next of around(w, t)) {
      const known = routes.get(next)
      if (next.city || known?.steps < steps) continue
      const blocked = next.type === 'water' || next.type === 'peak'
      if (blocked && next.claim != null) continue
      const cost = route.cost + (blocked ? 1 : 0)
      if (!known || cost < known.cost) routes.set(next, { from: t, steps, cost })
    }

    const d = distance(home, t)
    if (d < citySpacing - 1) continue
    const space = t.site === 'village' ? citySpacing : Math.min(...sites.map((a) => distance(a, t)))
    if (space < citySpacing - 1) continue
    const edge = edgeDistance(w, t)
    const score =
      Math.min(space, citySpacing) * 10 -
      Math.abs(d - citySpacing) -
      Math.max(0, route.steps - citySpacing - 1) * 5 -
      route.cost * 3 -
      (edge === 0 ? 2 : 0) +
      Math.min(2, edge) * 2.5 +
      rng() * 3
    if (score > best) {
      best = score
      village = t
    }
  }
  if (!village) return
  for (let t = routes.get(village).from; t !== home; t = routes.get(t).from) {
    if (t.type === 'water' || t.type === 'peak') Object.assign(t, { type: 'plain', res: null })
  }
  return village
}
function board(id, star, owners, s) {
  const seed = (s.seed + Math.imul(id, 1597334677)) | 0,
    rng = random(seed)
  const shapeKeys = Object.keys(forms).slice(1)
  const form = !id && s.land !== 'mixed' ? s.land : shapeKeys[Math.floor(rng() * shapeKeys.length)]
  // Keep the galaxy's population while giving crowded remote planets enough land.
  const sizes = [10, 12, 14, 16, 16, 16, 18, 20, 22, 24].filter((n) => localCapacity(n) >= owners.length)
  const diameter = id ? sizes[Math.floor(rng() * sizes.length)] : s.diameter
  let w = {
    id,
    star,
    name: worldNames[id],
    diameter,
    form,
    tiles: [],
    units: [],
    radius: diameter / 2,
    known: !id,
  }
  let land = mapTiles(w, seed, rng)
  // Find well-separated mainland sites without imposing a repeated spawn pattern.
  const interior = w.tiles.filter((t) => t.n.length === 8)
  const starts = []
  const sites = []
  // With little room per tribe, leave the middle open for shared villages.
  const crowded = owners.length * (2 * citySpacing) ** 2 >= diameter ** 2
  const goal = w.radius * (crowded && diameter < 4 * citySpacing ? 0.7 : 0.39)
  const spread = Math.max(diameter * 0.52, crowded ? citySpacing * 2 : 0)
  for (let j = 0; j < owners.length; j++) {
    const margin = owners[j].id === 0 ? openingSight : 1
    const rate = (t) => {
      let d = starts.length ? Math.min(...starts.map((a) => distance(a, t))) : Infinity
      if (d < 3) return -Infinity
      let water = around(w, t).filter((a) => a.type === 'water').length
      let space = starts.length
        ? Math.min(d, spread) * 2.7
        : -Math.hypot(t.q + goal, t.r - goal * 0.55) * 1.54
      return (
        space -
        Math.max(0, citySpacing - d) * 100 -
        water * 0.51 -
        (t.type === 'water' ? 6 : 0) -
        Math.max(0, Math.hypot(t.q + 0.5, t.r + 0.5) - w.radius * 0.82) * 2 +
        rng() * 2.1
      )
    }
    const best = choose(interior, (t) => {
      // Score every candidate to preserve the seeded map sequence.
      const score = rate(t)
      const edge = edgeDistance(w, t)
      return edge >= margin ? score - (crowded && edge < 2 ? 4 : 0) : -Infinity
    })
    starts.push(best)
  }
  // A tribe's homeland is geological memory. Capturing the city changes its flag, not the biome.
  let origins = starts.map((a, i) => ({ t: a, tribe: owners[i].tribe }))
  if (origins.length < 2) {
    let extra = choose(land.length ? land : interior, (t) =>
      origins.length ? distance(t, origins[0].t) + rng() : rng(),
    )
    origins.push({ t: extra, tribe: Math.floor(rng() * 100) })
  }
  for (let t of w.tiles) {
    let origin = choose(
      origins,
      (o) =>
        -Math.hypot(t.q - o.t.q, t.r - o.t.r) + (noise(seed + o.tribe + 37, t.q / 3, t.r / 3) - 0.5) * 2.8,
    )
    t.zone = origin.tribe
    if (t.type !== 'water') {
      let kind = Math.floor(t.zone / 10)
      let altitude = noise(seed + 711, t.q / 2.7, t.r / 2.7) * 0.7 + rng() * 0.3
      let moisture = noise(seed + 821, t.q / 2.33, t.r / 2.33) * 0.58 + rng() * 0.42
      if (altitude > (form === 'ridge' ? 0.63 : [2, 6].includes(kind) ? 0.65 : 0.736)) t.type = 'peak'
      else if (moisture > ([1, 3, 8].includes(kind) ? 0.46 : kind === 9 ? 0.61 : 0.56)) t.type = 'forest'
    }
    if (rng() < (t.type === 'water' ? 0.117 : 0.228))
      t.res = { plain: 'fruit', peak: 'ore', forest: 'game', water: 'fish' }[t.type]
  }
  const set = (t, type, res = null) => Object.assign(t, { type, res })
  for (let j = 0; j < starts.length; j++) {
    let t = starts[j],
      p = owners[j]
    let ring = around(w, t)
    for (let a of [t, ...ring]) a.zone = p.tribe
    set(at(w, t.q + 1, t.r - 1), 'plain')
    set(at(w, t.q - 1, t.r + 1), 'plain')
    set(at(w, t.q + 1, t.r), 'plain', 'fruit')
    set(at(w, t.q, t.r - 1), 'forest', 'game')
    const bonus = at(w, t.q - 1, t.r)
    if (faction(p).f === 5) set(bonus, 'water', 'fish')
    else if (faction(p).f === 8) set(bonus, 'water')
    else if ([6, 2].includes(faction(p).f)) set(bonus, 'peak', 'ore')
    else set(bonus, 'forest')
    if (ring.filter((a) => ['plain', 'forest'].includes(a.type)).length < 6) set(at(w, t.q, t.r + 1), 'plain')
    capital(w, p, t, p.id === 0 ? 'Sunspire' : faction(p).name, 1, true)
    sites.push(t)
    recruit(s, w, p, t, 'guard', true)
    if (!p.id) survey(s, w, t, openingSight)
  }
  const suitable = (t, d) => !t.city && !unitAt(w, t) && sites.every((a) => distance(a, t) >= d)
  const place = (t, k) => {
    set(t, 'plain')
    t.site = k
    sites.push(t)
  }
  for (const home of starts) {
    const v = openingVillage(w, home, sites, rng)
    if (v && !v.site) place(v, 'village')
  }
  let candidates = shuffle(
    w.tiles.filter((t) => t.type === 'plain' || t.type === 'forest'),
    rng,
  )
  // Sample natural land in a seeded, irregular order. Spacing limits
  // density directly, including on planets without founding tribes.
  for (const v of candidates) {
    if (v.n.length === 8 && suitable(v, citySpacing)) place(v, 'village')
  }
  const count = sites.length
  for (let v of candidates) {
    if (sites.length >= count + Math.ceil((diameter * diameter) / 53)) break
    if (suitable(v, 2)) place(v, 'ruin')
  }
  seedWheat(w, s.seed)
  return w
}
function seedWheat(w, seed) {
  const rng = random(seed + 71263 + w.id * 7919)
  const vacant = (t) => t.type === 'plain' && !t.res && !t.work && !t.city && !t.site && !t.road
  const open = new Set()
  for (const home of w.tiles)
    if (home.city) {
      const meadow = shuffle(
        around(w, home).filter((t) => vacant(t) && !open.has(t.i)),
        rng,
      )
      if (meadow.length > 1) meadow.pop().res = 'wheat'
      if (meadow.length) open.add(meadow[0].i)
    }
  for (const t of w.tiles) if (vacant(t) && !open.has(t.i) && rng() < 0.21) t.res = 'wheat'
}
// Keep a guaranteed inhabited neighbor and an open home moon. Six-star
// blocks average two worlds per system, including black holes.
function planetCounts(count, rng) {
  if (count === 1) return [2]
  const tail = [[], [2], [3, 0], [3, 3, 0], [2, 3, 3, 0], [1, 3, 3, 3, 0]]
  const rest = count - 1
  const pool = Array(Math.floor(rest / 6))
    .fill([0, 1, 2, 3, 3, 3])
    .flat()
  return [2, ...shuffle([...pool, ...tail[rest % 6]], rng)]
}
function chartStars(stars, seed) {
  // Sample separated points, then build a minimum spanning tree and
  // a few local shortcuts. The home system is an ordinary sample.
  const rng = random(seed ^ 0x36c21)
  const width = Math.sqrt(stars.length) * 3.35
  const placed = []
  for (const a of stars) {
    do {
      a.x = (rng() - 0.5) * width
      a.y = (rng() - 0.5) * width * 0.8
    } while (placed.some((b) => distStar(a, b) < 1.9))
    placed.push(a)
  }
  // A broad gap between regions creates occasional multi-turn crossings.
  // Build the links after moving the stars so distances match the chart.
  if (stars.length >= 7 && rng() < 0.75) {
    const axis = rng() < 0.5 ? 'x' : 'y'
    const sorted = placed.slice().sort((a, b) => a[axis] - b[axis])
    const split = Math.floor(stars.length * (0.3 + rng() * 0.4))
    const gap = 6.5 + rng() * 2
    const shift = gap - (sorted[split][axis] - sorted[split - 1][axis])
    for (const star of sorted.slice(split)) star[axis] += Math.max(0, shift)
  }
  const link = (a, b) => {
    a.links.push(b.id)
    b.links.push(a.id)
  }
  const reached = new Set([stars[0]])
  while (reached.size < stars.length) {
    let from,
      to,
      length = Infinity
    for (const a of reached)
      for (const b of stars)
        if (!reached.has(b) && distStar(a, b) < length) {
          length = distStar(a, b)
          from = a
          to = b
        }
    link(from, to)
    reached.add(to)
  }
  for (const a of stars) {
    const near = stars
      .filter((b) => a !== b && !a.links.includes(b.id))
      .sort((b, c) => distStar(a, b) - distStar(a, c))[0]
    if (near && stars.length > 3 && a.links.length < 3 && distStar(a, near) < 5 && rng() < 0.47) link(a, near)
  }
}
export function newGame({
  seed = 9347,
  size,
  systems,
  tribe = 0,
  era = 'dawn',
  difficulty = 1,
  diameter = 16,
  land = 'mixed',
  locals = 4,
} = {}) {
  const rng = random(seed)
  if (!size || size === 'cluster') {
    size = 'galaxy'
    systems ??= 6
  }
  systems =
    size === 'hearth' ? 1 : Math.max(1, Math.min(32, Math.trunc(systems ?? settings[size].systems) || 1))
  locals = localCount(diameter, locals)
  const total = campaignPopulation(size, locals, systems)
  let pool = shuffle(
    tribes.map((v) => v.id).filter((i) => i !== tribe),
    rng,
  )
  let used = new Set([Math.floor(tribe / 10)])
  for (let j = 0; j < Math.min(locals - 1, 9); j++) {
    let index = pool.findIndex((k) => !used.has(Math.floor(k / 10)))
    ;[pool[j], pool[index]] = [pool[index], pool[j]]
    used.add(Math.floor(pool[j] / 10))
  }
  if (seed === 9347 && tribe === 0 && locals === 4) pool = [...new Set([10, 86, 54, 63, 39, ...pool])]
  const s = {
    version: 2,
    rules: 7,
    turn: 1,
    next: 1,
    seed,
    size,
    systems,
    locals,
    land,
    diameter,
    difficulty,
    era,
    players: [],
    worlds: [],
    stars: [],
    fleets: [],
    events: [],
    rewards: [],
    outcome: null,
  }
  for (let id = 0; id < total; id++) {
    const k = id === 0 ? tribe : pool[id - 1],
      family = tribes[k]
    const advanced =
      era === 'orbit'
        ? id < locals
          ? 8
          : Math.floor(5 + rng() * 5)
        : id < locals
          ? 0
          : id % 9 === 0
            ? 5
            : id % 4 === 0
              ? 3
              : Math.floor(rng() * 3)
    const p = {
      id,
      tribe: k,
      gold:
        (era === 'orbit' && size !== 'hearth' ? 100 : era === 'orbit' ? 50 : 12) +
        (family.trait === 2 ? 5 : 0),
      rate: id === 0 ? 1 : (0.56 + rng() * 0.53) * [0.62, 1, 1.22][difficulty],
      tech: [],
      age: 0,
      power: 0,
      home: 0,
      met: id === 0,
      alive: true,
    }
    const grant = (k) => {
      let t = techById[k]
      if (has(p, k)) return
      t.need.forEach(grant)
      p.tech.push(k)
      p.age = Math.max(t.age, p.age)
    }
    grant(family.tech)
    if (cultureOf(p)) grant(cultureOf(p).path[0].id)
    if (advanced)
      // Keep counterintelligence a strategic choice, including in advanced starts.
      for (const t of treeFor(p))
        if (
          t.id !== 'security' &&
          (t.age < advanced ||
            (t.age === advanced && t.age < 8) ||
            (t.id === 'orbit' && advanced >= 8 && size !== 'hearth'))
        )
          grant(t.id)
    p.fuel = has(p, 'orbit') ? 3 : 0
    s.players.push(p)
  }
  let order = shuffle(s.players.slice(locals), rng)
  // Preserve each campaign's total planet budget. Only the home system is
  // fixed. Keep the nearest neighbor landable for a first expedition.
  const distribution = random(seed ^ 0x662add)
  const sizes = size === 'hearth' ? [1] : planetCounts(systems, distribution)
  const stars = Array.from({ length: systems }, (_, id) => ({
    id,
    name: starNames[id],
    links: [],
    worlds: [],
    known: !id,
  }))
  chartStars(stars, seed)
  // Put a landable star at the first link, regardless of its bearing.
  const first = stars[0].links[0]
  if (sizes[first] === 0) {
    const j = sizes.findIndex((n, i) => i && n > 0)
    ;[sizes[first], sizes[j]] = [sizes[j], sizes[first]]
  }
  const remote = sizes.flatMap((count, i) => (i && count ? [i] : []))
  const empty = new Set(
    shuffle(
      remote.filter((id) => id !== first),
      distribution,
    ).slice(0, Math.ceil(remote.length / 6)),
  )
  // Some systems are pristine, some are crowded, and others have open moons.
  const populations = sizes.map((n, i) =>
    !i ? 1 : empty.has(i) || !n ? 0 : n === 3 && distribution() < 0.45 ? 2 : n,
  )
  let remaining = populations.reduce((sum, n) => sum + n, 0) - 1
  for (const star of stars) {
    const j = star.id
    star.kind = sizes[j] ? 'star' : 'blackhole'
    s.stars.push(star)
    for (let slot = 0; slot < sizes[j]; slot++) {
      const n = s.worlds.length
      let settlers = []
      if (n === 0) settlers = s.players.slice(0, locals)
      else if (slot < populations[j]) {
        settlers = order.splice(0, Math.ceil(order.length / remaining))
        remaining--
      }
      star.worlds.push(n)
      settlers.forEach((p) => (p.home = n))
      s.worlds.push(board(n, j, settlers, s))
      // Independent local development speeds keep remote worlds in different eras.
      for (let p of settlers)
        if (p.id >= locals && era === 'dawn') {
          p.rate *= n % 7 === 0 ? 0.17 : n % 4 === 2 ? 0.33 : n % 3 === 1 ? 0.6 : 0.93
          p.style = ['builder', 'raider', 'scholar', 'warden'][(p.tribe + n) % 4]
        }
    }
  }
  assignLiveries(s.players)
  findContacts(s)
  initMonuments(s)
  return s
}

export function serialize(s) {
  // Adjacency is derived. Omitting it keeps 64-world autosaves within mobile quotas.
  return JSON.stringify(s, (key, value) => (key === 'n' ? undefined : value))
}
// Preserve damage, rank, tribe and hull bonuses on troops in older campaigns.
const healthIncrease = {
  gunner: 2,
  dragoon: 3,
  bombard: 2,
  infantry: 6,
  artillery: 3,
  tank: 12,
  plane: 10,
  drone: 9,
  robot: 22,
}
export function restore(data) {
  const s = typeof data === 'string' ? JSON.parse(data) : data
  s.rewards ??= []
  s.systems ??= s.stars.length
  if (s.size === 'cluster') s.size = 'galaxy'
  // Normalize pre-expansion saves by discovery id. The new Medieval age
  // shifts later ages, but earned technology and all existing orders survive.
  for (const p of s.players) {
    // Older campaigns used two wallets. Merge the saved balance exactly
    // once, including on repeated save/restore and undo.
    if ('science' in p) {
      p.gold += Math.max(0, Number(p.science) || 0)
      delete p.science
    }
    if (!s.rules)
      p.tech = [
        ...new Set(
          p.tech.flatMap((k) =>
            k === 'patrol' ? ['diplomacy'] : k === 'diplomacy' ? ['diplomacy', 'startrade'] : [k],
          ),
        ),
      ]
    p.fuel ??= has(p, 'orbit') ? 3 : 0
    delete p.hack
    const innate = cultureOf(p)?.path[0].id
    if (innate && !has(p, innate)) p.tech.push(innate)
    p.age = Math.max(0, ...p.tech.map((k) => techById[k]?.age ?? 0))
  }
  for (let w of s.worlds) {
    reconnect(w)
    if (!s.rules) seedWheat(w, s.seed)
    for (const u of w.units) {
      if (w.tiles[u.tile].type === 'water' && !airborne(u)) u.boat ??= 'raft'
      if (!s.rules && healthIncrease[u.type]) {
        const max = u.max + healthIncrease[u.type]
        u.hp = Math.max(1, Math.round((max * u.hp) / u.max))
        u.max = max
      }
      if (u.type === 'spy') delete u.cooldown
      u.kills ??= 0
      if ((s.rules || 0) < 5 && u.kills >= 3 && regularTroop(u)) u.promotion ??= 'ready'
      if (!u.owner) survey(s, w, w.tiles[u.tile], sight(u, w.tiles[u.tile]), false)
      if (u.facing !== 1 && u.facing !== 3) {
        // Older saves stored all eight compass directions.
        u.facing = [3, 4, 5].includes(u.facing) ? 3 : [0, 1, 7].includes(u.facing) ? 1 : u.owner ? 3 : 1
      }
    }
    let removedRoad = false
    for (const t of w.tiles) {
      // Older saves granted the outer ring at level three. Keep that territory.
      if (t.city) t.city.bonuses ??= t.city.level >= 3 ? ['borders'] : []
      if (t.road && t.type === 'peak') {
        const builder = s.players[t.builder]
        if (builder) builder.gold += roadPrice
        delete t.road
        delete t.builder
        removedRoad = true
      }
    }
    if ((s.rules || 0) < 4) {
      const seats = w.tiles.filter((v) => v.city)
      for (const t of w.tiles) {
        if (t.city?.home)
          t.city.founder ??= s.players.find((p) => p.home === w.id && p.tribe === t.zone)?.id ?? t.city.owner
        const home = w.tiles[t.parent] || influence(w, t, seats)
        if (home) t.claim = home.i
      }
    }
    if (removedRoad || (s.rules || 0) < 7) syncTrade(s, w)
  }
  assignLiveries(s.players)
  orbits.restoreOrbit(s)
  initMonuments(s)
  s.rules = 7
  return s
}
export function logEvent(s, msg, world = null, star = null, details = {}) {
  // A second report can arrive after the Chronicle was read on the same turn.
  const id = (s.events[0]?.id ?? 0) + 1
  s.events.unshift({ id, turn: s.turn, msg, world, star, ...details })
  if (s.events.length > 70) s.events.pop()
}
export function sightTiles(w, t, radius) {
  if (radius === 1) return [t, ...around(w, t)]
  const tiles = []
  for (let r = Math.max(-w.radius, t.r - radius); r <= Math.min(w.radius - 1, t.r + radius); r++)
    for (let q = Math.max(-w.radius, t.q - radius); q <= Math.min(w.radius - 1, t.q + radius); q++)
      tiles.push(at(w, q, r))
  return tiles
}
// City points already reflect territory, growth, gardens and temples.
export function contactReward(s, discoverer, rival) {
  const own = cityPoints(s, discoverer)
  const lead = Math.max(0, cityPoints(s, rival) - own)
  return 3 + Math.min(9, Math.floor((4 * lead) / Math.max(100, own)))
}
function meet(s, p, w, star) {
  if (!p || !p.id || p.met || !p.alive) return
  p.met = true
  const bonus = contactReward(s, human(s), p)
  // Keep the original award even if scores change or a large survey fills the event log.
  p.contactBonus = bonus
  human(s).gold += bonus
  logEvent(s, 'First contact with ' + faction(p).name + ' · +' + bonus + ' crowns.', w?.id ?? null, star, {
    contactBonus: bonus,
  })
}
function findContacts(s, worlds = s.worlds) {
  for (const w of worlds) {
    if (!w.known) continue
    for (const t of w.tiles) if (t.seen && t.city) meet(s, s.players[t.city.owner], w)
    for (const u of w.units)
      if (w.tiles[u.tile].seen && canSeeUnit(w, human(s), u)) meet(s, s.players[u.owner], w)
  }
  for (const f of s.fleets) if (!f.transit && s.stars[f.star].known) meet(s, s.players[f.owner], null, f.star)
}
export function survey(s, w, t, r, contact = true) {
  w.known = true
  for (const a of sightTiles(w, t, r)) {
    a.seen = true
    if (!contact || s.worlds[w.id] !== w) continue
    const u = visibleUnitAt(w, human(s), a)
    if (u) meet(s, s.players[u.owner], w)
    if (a.city) meet(s, s.players[a.city.owner], w)
  }
}
export function seeStar(s, id) {
  s.stars[id].known = true
  for (let world of s.stars[id].worlds) {
    let w = s.worlds[world]
    w.known = true
    for (let t of w.tiles) t.seen = true
  }
  findContacts(
    s,
    s.stars[id].worlds.map((i) => s.worlds[i]),
  )
}
export function influence(w, t, seats = w.tiles) {
  if (t.city) return t
  if (t.site === 'village') return null
  const seat = w.tiles[t.claim]
  if (seat?.city) return seat
  // Reconstruct previously unsaved borders on import.
  let owner = null,
    best = 99
  for (let a of seats) {
    if (!a.city) continue
    let d = distance(t, a)
    if (d < best && d <= (a.city.bonuses.includes('borders') ? 2 : 1)) {
      best = d
      owner = a
    }
  }
  return owner
}
export function cityGold(c, p) {
  if (c.offline) return 0
  return (
    c.level +
    Number(c.home) +
    Number(c.home && has(p, 'writing')) +
    Number(c.level >= 3 && has(p, 'press')) +
    (c.level >= 5 && has(p, 'mirrors') ? 2 : 0) +
    c.bonuses.filter((b) => b === 'workshop' || b === 'park').length
  )
}
export function cityPoints(s, p) {
  let points = 0
  for (const w of s.worlds)
    for (const { city } of cities(w, p.id))
      points += 100 + (city.level - 1) * 50 + 250 * city.bonuses.filter((b) => b === 'park').length
  for (const w of s.worlds)
    for (const t of w.tiles)
      if (t.work === 'temple' && w.tiles[t.parent]?.city?.owner === p.id) points += templePoints(t)
  return points
}
export const workGold = tileGold
export function income(s, p) {
  let gold = trait(p, 1) ? 2 : 0
  for (const id of p.embassies || []) if (s.players[id]?.alive) gold += embassyGold(p, id)
  let count = 0
  for (const w of s.worlds)
    for (const t of w.tiles) {
      if (t.city?.owner === p.id) {
        count++
        gold += cityGold(t.city, p)
      }
      if (t.work) {
        const city = w.tiles[t.parent]?.city
        if (city?.owner === p.id && !city.offline) gold += workGold(p, t.work, w, t)
      }
    }
  return { gold: Math.floor(gold * (has(p, 'fusion') ? 1.25 : 1)) + orbitIncome(s, p), count }
}
export function researchPrice(s, p, t, count = s.worlds.reduce((n, w) => n + cities(w, p.id).length, 0)) {
  const extra = Math.min(12, Math.max(1, count)) - 1
  return t.cost + Math.ceil((t.cost * extra) / 4)
}
export function research(s, p, key) {
  const t = techById[key]
  if (
    !t ||
    (s.size === 'hearth' && t.age >= 8) ||
    (t.age === 10 && !p.quantum) ||
    (t.lineage != null && t.lineage !== faction(p).f) ||
    has(p, key) ||
    researchPrice(s, p, t) > p.gold ||
    !t.need.every((k) => has(p, k))
  )
    return false
  p.gold -= researchPrice(s, p, t)
  return unlock(s, p, t)
}
function unlock(s, p, t) {
  const key = t.id
  p.tech.push(key)
  if (t.age > p.age) {
    p.age = t.age
    if (!p.id) logEvent(s, ages[p.age] + ' age', null, null, { kind: 'age' })
  }
  if (!p.id && key === 'satellite')
    for (const w of s.worlds) for (const c of cities(w, p.id)) survey(s, w, c, 4)
  if (!p.id && key === 'beacon') for (let star of s.stars) seeStar(s, star.id)
  if (key === 'navigation') for (const w of s.worlds) syncTrade(s, w)
  if (key === 'orbit') p.fuel += 3
  if (!p.id && key === 'orbit') for (let w of s.worlds) if (cities(w, 0).length) seeStar(s, w.star)
  if (!p.id && monumentForTech[key]) checkMonument(s, monumentForTech[key])
  return true
}
export const capacity = (c) => c.level + 1
export function grow(s, w, t, value) {
  let c = t.city
  const total = c.pop + value - (c.deficit || 0)
  c.pop = Math.max(0, total)
  if (total < 0) c.deficit = -total
  else delete c.deficit
  while (c.pop >= capacity(c)) {
    c.pop -= capacity(c)
    c.level++
    if (!c.owner) {
      s.rewards.push({ world: w.id, tile: t.i, level: c.level })
      logEvent(s, c.name + ' grew to level ' + c.level + '.', w.id)
      if (c.level === 5) checkMonument(s, 'spire')
    } else {
      const p = s.players[c.owner]
      const threatened = w.units.some(
        (u) => hostile(p, u.owner) && canSeeUnit(w, p, u) && distance(w.tiles[u.tile], t) <= 3,
      )
      const bonus =
        c.level === 2
          ? 'workshop'
          : c.level === 3
            ? threatened
              ? 'wall'
              : 'resources'
            : c.level === 4
              ? canExpand(w, t)
                ? 'borders'
                : 'population'
              : (threatened || !c.bonuses.includes('colossus')) && spawnTile(w, p, t)
                ? 'colossus'
                : 'park'
      award(s, w, t, bonus)
    }
  }
}
// Expeditions have one ring of vision except on peaks. Replay the exact same footprint.
export const scoutSight = (w, t) => sightTiles(w, t, t.type === 'peak' ? 2 : 1)
// Find fresh views, following trails and bending toward new frontiers. A seeded
// tie-breaker keeps a particular route stable across undo and reload.
function expedition(s, w, p, origin) {
  const route = [],
    scout = { type: 'scout' },
    rng = random(s.seed ^ Math.imul(origin.i + 1, 7919) ^ Math.imul(w.id + 1, 9173) ^ s.turn),
    visited = new Set([origin])
  let here = origin,
    bearing,
    straight = 0
  while (route.length < expeditionSteps(p)) {
    const parent = new Map([[here, null]])
    let frontier = [here],
      goal
    while (frontier.length && !goal) {
      const next = []
      for (const a of frontier)
        for (const tile of shuffle(around(w, a), rng)) {
          if (parent.has(tile) || !enters(p, scout, tile, w, a)) continue
          parent.set(tile, a)
          next.push(tile)
        }
      goal = choose(next, (v) => {
        const gain = scoutSight(w, v).filter((a) => !a.seen).length
        if (!gain) return -Infinity
        const same = v.i - here.i === bearing
        const interest = v.site || v.city ? 2 : v.road ? 1.5 : 0
        return gain + interest + rng() * 3 - (visited.has(v) ? 4 : 0) - (same ? straight * 2 : 0)
      })
      frontier = next
    }
    if (!goal) break
    // Cross known ground toward the frontier without oscillating between ties.
    while (parent.get(goal) !== here) goal = parent.get(goal)
    const direction = goal.i - here.i
    straight = direction === bearing ? straight + 1 : 1
    bearing = direction
    here = goal
    visited.add(here)
    route.push(here.i)
    for (const t of scoutSight(w, here)) t.seen = true
  }
  findContacts(s, [w])
  return route
}
function canExpand(w, t) {
  return (
    !t.city.bonuses.includes('borders') &&
    w.tiles.some((a) => distance(a, t) === 2 && a.site !== 'village' && !influence(w, a))
  )
}
function spawnTile(w, p, t) {
  if (!unitAt(w, t)) return t
  return around(w, t).find(
    (a) => (p.id || a.seen) && !a.site && !a.city && !unitAt(w, a) && enters(p, { type: eliteOf(p) }, a),
  )
}
export function rewardBlock(w, t, p, key) {
  if (key === 'borders' && !canExpand(w, t)) return 'No unclaimed tiles in range.'
  if (key === 'colossus' && !spawnTile(w, p, t)) return 'No room in or beside this city.'
  if (key === 'explorer' && w.tiles.every((v) => v.seen)) return 'This world is fully explored.'
  return ''
}
function award(s, w, t, key) {
  const c = t.city,
    p = s.players[c.owner]
  c.bonuses.push(key)
  switch (key) {
    case 'explorer':
      return expedition(s, w, p, t)
    case 'resources':
      p.gold += 5
      break
    case 'borders':
      claimRing(w, t, 2)
      syncTrade(s, w)
      if (!p.id) survey(s, w, t, 2)
      break
    case 'population':
      grow(s, w, t, 3)
      break
    case 'colossus':
      recruit(s, w, p, spawnTile(w, p, t), eliteOf(p))
      break
  }
  return []
}
export function claimReward(s, key) {
  const pending = s.rewards[0]
  if (!pending || !bonusChoices(pending.level).includes(key)) return false
  const w = s.worlds[pending.world],
    t = w.tiles[pending.tile]
  if (t.city?.owner !== 0 || rewardBlock(w, t, human(s), key)) return false
  s.rewards.shift()
  const route = award(s, w, t, key)
  logEvent(s, t.city.name + ' · Level ' + pending.level + ' · ' + rewardInfo(human(s), key)[0], w.id)
  return { w, t, route }
}
// Roads are an overlay. A route can run through a resource, farm or village
// without replacing it or assigning neutral territory to the builder.
export const roadPrice = 2
const supportsRoad = (t) => t.type !== 'water' && t.type !== 'peak'
export function roadSite(w, p, t, holder = t && influence(w, t)) {
  return !!(
    t &&
    has(p, 'riding') &&
    (p.id || t.seen) &&
    !t.city &&
    !t.road &&
    supportsRoad(t) &&
    (!holder || holder.city.owner === p.id)
  )
}
export function buildRoad(s, w, p, t) {
  if (
    s.outcome ||
    !p.alive ||
    s.players[p.id] !== p ||
    s.worlds[w.id] !== w ||
    !t ||
    w.tiles[t.i] !== t ||
    !roadSite(w, p, t) ||
    p.gold < roadPrice
  )
    return false
  p.gold -= roadPrice
  t.road = true
  t.builder = p.id
  syncTrade(s, w)
  return true
}
// Cities connect for free. Check both endpoints against current borders so
// capture and expansion take effect without rewriting the network.
export function roadAccess(w, p, t, seats) {
  if (t.city) return t.city.owner === p.id
  if (!t.road || !supportsRoad(t)) return false
  const holder = influence(w, t, seats)
  return !holder || holder.city.owner === p.id
}
// A road can carry a unit onto the first hostile road or city. A final
// half-step can also leave the network for any legal destination.
function travelCost(w, p) {
  const access = []
  return (from, to, lastHalf = false) => {
    const connected = (access[from.i] ??= roadAccess(w, p, from))
    return connected && (lastHalf || (to.road && supportsRoad(to)) || to.city) ? 0.5 : 1
  }
}

export const harborRange = 5

// Each connected harbor starts a fresh crossing. Only harbors join the road network.
function linkHarbors(w, p, start, harbor, network) {
  const navigation = has(p, 'navigation')
  const seen = new Set([start])
  let frontier = [start]
  for (let step = 0; step < harborRange && frontier.length; step++) {
    const next = []
    for (const t of frontier) {
      for (const i of t.n) {
        const v = w.tiles[i]
        if (seen.has(v)) continue
        seen.add(v)
        if (v.type !== 'ice') {
          if (v.type !== 'water' && !v.bridge) continue
          if (!navigation && !isCoast(w, v)) continue
        }
        if (harbor(v)) network.add(v)
        next.push(v)
      }
    }
    frontier = next
  }
}

function tradeNetwork(w, p, capital, seats) {
  const harbor = (t) =>
    t.work === 'port' && w.tiles[t.parent]?.city?.owner === p.id && (has(p, 'navigation') || isCoast(w, t))
  const network = new Set([capital])
  for (const tile of network) {
    if (harbor(tile)) linkHarbors(w, p, tile, harbor, network)
    for (const v of around(w, tile)) {
      if (network.has(v)) continue
      if (!roadAccess(w, p, v, seats) && !harbor(v)) continue
      network.add(v)
    }
  }
  return network
}

// Keep a net grant per city so loops and reconnecting never farm rewards.
export function syncTrade(s, w) {
  const seats = w.tiles.filter((t) => t.city)
  const grants = new Map()
  for (const capital of seats) {
    const c = capital.city
    if (!c.home || c.owner !== c.founder) continue
    const p = s.players[c.owner]
    if (!seats.some((t) => t !== capital && t.city.owner === p.id)) continue
    for (const tile of tradeNetwork(w, p, capital, seats)) {
      if (tile.city && tile !== capital) {
        grants.set(tile, 1)
        grants.set(capital, (grants.get(capital) || 0) + 1)
      }
    }
  }
  const changes = []
  for (const t of seats) {
    const amount = grants.get(t) || 0
    const delta = amount - (t.city.trade || 0)
    if (!delta) continue
    t.city.trade = amount
    grow(s, w, t, delta)
    if (!t.city.owner) changes.push({ tile: t.i, delta })
  }
  if (changes.length) {
    checkMonument(s, 'exchange')
    const capital = seats.find((t) => t.city.home && t.city.founder === 0 && !t.city.owner)
    const label = changes.map(
      ({ tile, delta }) => w.tiles[tile].city.name + ' ' + (delta > 0 ? '+' : '') + delta,
    )
    const target = changes.find((a) => a.tile !== capital?.i) || changes[0]
    logEvent(s, label.join(' · ') + ' population', w.id, null, {
      kind: target.delta > 0 ? 'connected' : 'disconnected',
      tile: target.tile,
      capital: capital?.i,
      changes,
    })
  }
}
export const harvestPrice = () => 2
export function workPrice(p, k) {
  if (monuments[k] || k === 'temple') return works[k][1]
  return Math.max(
    1,
    works[k][1] -
      (trait(p, 8) ? 2 : 0) -
      (has(p, 'matter') ? 2 : 0) -
      (k === 'market' && has(p, 'banking') ? 2 : 0),
  )
}
export const workFits = tileFits
function unlockedWork(w, p, t, key, home) {
  if (home?.city.owner !== p.id || (!p.id && !t.seen) || !fitsHere(w, p, t, key, home)) return false
  return key === 'gather' || has(p, works[key][2])
}
export function canDevelop(w, p, t, key, home = influence(w, t)) {
  return (
    unlockedWork(w, p, t, key, home) &&
    !home.city.offline &&
    p.gold >= (key === 'gather' ? harvestPrice(p) : workPrice(p, key))
  )
}
const workKeys = Object.keys(works)
const cityOrders = ['gather', ...workKeys.filter((key) => !monuments[key])]
// A map hint is a planning aid. The action itself checks the treasury.
export function developmentHint(s, w, p, t, home = influence(w, t)) {
  if (!t.seen || t.city || t.site || home?.city.owner !== p.id) return null
  if (unlockedWork(w, p, t, 'gather', home)) return 'harvest'
  if (workKeys.some((key) => unlockedWork(w, p, t, key, home))) return 'build'
  if (Object.keys(landscape).some((k) => canShape(p, t, home, k))) return 'build'
  if (cultureOf(p) && nativeOptions(s, w, p, t).some((o) => o.eligible)) return 'magic'
  return null
}
export function selectableTile(s, w, p, t) {
  if (!t?.seen) return false
  if (t.city || t.site || t.res || t.work || t.road || visibleUnitAt(w, p, t)) return true
  const home = influence(w, t)
  if (roadSite(w, p, t, home) || bridgeSpan(w, p, t, home)) return true
  if (home) return !!developmentHint(s, w, p, t, home)
  // Some lineages can change wilderness outside their territory.
  return !!cultureOf(p) && nativeOptions(s, w, p, t).some((o) => o.eligible)
}
function validOrder(s, w, p, t) {
  return (
    !s.outcome &&
    p.alive &&
    s.players[p.id] === p &&
    s.worlds[w.id] === w &&
    !!t &&
    w.tiles[t.i] === t &&
    (p.id || t.seen)
  )
}
export function buildBridge(s, w, p, t) {
  if (!validOrder(s, w, p, t) || p.gold < bridgePrice) return false
  const axis = bridgeSpan(w, p, t, influence(w, t))
  if (!axis) return false
  p.gold -= bridgePrice
  Object.assign(t, { bridge: axis, type: 'bridge', road: true, builder: p.id })
  syncTrade(s, w)
  return true
}
export function shape(s, w, p, t, key) {
  if (!validOrder(s, w, p, t) || !canShape(p, t, influence(w, t), key) || p.gold < landscape[key][1])
    return false
  p.gold -= landscape[key][1]
  t.type = key === 'plant' ? 'forest' : 'plain'
  t.res = key === 'burn' ? 'wheat' : null
  return true
}
export function canDemolish(w, p, t) {
  if (t.work) return w.tiles[t.parent]?.city?.owner === p.id
  if (!t.road || (t.bridge && unitAt(w, t))) return false
  const home = influence(w, t)
  return home ? home.city.owner === p.id : t.builder === p.id
}
export function demolish(s, w, p, t) {
  if (!validOrder(s, w, p, t) || !canDemolish(w, p, t)) return false
  if (!t.work) {
    if (t.bridge) t.type = 'water'
    delete t.bridge
    delete t.road
    delete t.builder
    syncTrade(s, w)
    return true
  }
  grow(s, w, w.tiles[t.parent], -(t.grant ?? works[t.work][4]))
  if (t.work === 'mine') t.res = 'ore'
  if (t.work === 'farm') t.res = 'wheat'
  for (const k of ['work', 'parent', 'templeLevel', 'templeTurns', 'grant']) delete t[k]
  syncProcessors(s, w, grow)
  syncTrade(s, w)
  return true
}
export function develop(s, w, p, t, key) {
  if (!validOrder(s, w, p, t)) return false
  let a = influence(w, t)
  if (!canDevelop(w, p, t, key, a)) return false
  if (key === 'gather') {
    p.gold -= harvestPrice(p)
    t.res = null
    grow(s, w, a, 1 + (trait(p, 5) ? 1 : 0))
  } else {
    p.gold -= workPrice(p, key)
    if (monuments[key]) p.monuments.earned[key] = 'placed'
    if (key === 'mine' || key === 'farm') t.res = null
    if (key === 'temple') Object.assign(t, { templeLevel: 1, templeTurns: 0 })
    t.work = key
    t.parent = a.i
    t.grant = workPopulation(w, t, key, p.id)
    if (t.grant) grow(s, w, a, t.grant)
    syncProcessors(s, w, grow)
    if (key === 'port') syncTrade(s, w)
    if (!p.id && key === 'farm') checkMonument(s, 'harvest')
  }
  return true
}
export const recruitHealth = (p, k) =>
  troops[k][2] + (trait(p, 3) ? 3 : 0) + (has(p, 'rescue') && troops[k][8] !== 'air' ? 3 : 0)
export const recruitPrice = (p, k) =>
  Math.max(1, troops[k][1] - (has(p, 'logistics') ? 1 : 0) - (k === 'robot' && has(p, 'fabrication') ? 5 : 0))
export function train(s, w, p, t, type) {
  let b = troops[type]
  if (
    !b ||
    b[1] === null ||
    !t.city ||
    t.city.owner !== p.id ||
    t.city.offline ||
    unitAt(w, t) ||
    p.gold < recruitPrice(p, type) ||
    !has(p, b[6])
  )
    return false
  p.gold -= recruitPrice(p, type)
  recruit(s, w, p, t, type).cost = recruitPrice(p, type)
  return true
}
export function refund(u) {
  return Math.floor(((u.cost ?? troops[u.type][1] ?? 0) + (boats[u.boat]?.cost || 0)) / 2)
}
export function disband(s, w, p, u) {
  if (
    !u ||
    u.owner !== p.id ||
    !w.units.includes(u) ||
    !has(p, 'logistics') ||
    !validOrder(s, w, p, w.tiles[u.tile])
  )
    return false
  p.gold += refund(u)
  w.units.splice(w.units.indexOf(u), 1)
  return true
}
export const role = (u) => (u.boat ? 'ship' : troops[u.type][8])
export function stationary(u) {
  if (u.boat) return u.boat === 'battleship'
  if (role(u) === 'elite') return u.type !== 'queen'
  return ['mindbender', 'catapult', 'bombard'].includes(u.type)
}
const canCounter = (u) => !['siege', 'support'].includes(role(u)) && u.boat !== 'battleship'
const canRefresh = (u) => !stationary(u) && role(u) !== 'siege'
export function mobile(p, u) {
  if (u.boat)
    return (
      boats[u.boat].move +
      Number(has(p, 'navigation')) +
      (u.type === 'leviathan' && u.boat === 'raft' ? 2 : 0)
    )
  const normal = !['elite', 'siege', 'air'].includes(role(u))
  return (
    troops[u.type][4] +
    Number(normal && has(p, 'rail')) +
    Number((trait(p, 0) && u.type === 'scout') || (trait(p, 4) && u.type === 'rider')) +
    Number(has(p, 'levitation') && ['rider', 'knight', 'dragoon'].includes(u.type)) +
    (has(p, 'airlift') && u.type === 'plane' ? 2 : 0)
  )
}
export const range = (u) => (u.boat ? boats[u.boat].range : troops[u.type][5])
// Spies keep their scouting ability when traveling by raft.
export function sight(u, t) {
  if (u.type === 'spy') return 2
  if (u.boat) return u.boat === 'skiff' ? 2 : 1
  return t?.type === 'peak' || airborne(u) || ['scout', 'wasp', 'sprite'].includes(u.type) ? 2 : 1
}
export function upgradeBoat(s, w, p, u, key) {
  const hull = boats[key]
  if (
    !hull?.tech ||
    !u ||
    u.owner !== p.id ||
    u.acted ||
    u.frozen ||
    u.type === 'spy' ||
    u.boat !== 'raft' ||
    !w.units.includes(u) ||
    w.tiles[u.tile].type !== 'water' ||
    !has(p, hull.tech) ||
    p.gold < hull.cost
  )
    return false
  p.gold -= hull.cost
  const max = u.max + hull.hp
  u.hp = Math.max(1, Math.round((u.hp * max) / u.max))
  u.max = max
  u.boat = key
  u.moved = false
  if (!p.id) survey(s, w, w.tiles[u.tile], sight(u, w.tiles[u.tile]))
  return true
}
function changeShore(u, t) {
  if (airborne(u)) return
  if (t.type === 'water') u.boat ??= 'raft'
  else if (u.boat) {
    // Disembark with the original troop, retaining rank and damage.
    const max = u.max - boats[u.boat].hp
    u.hp = Math.max(1, Math.round((u.hp * max) / u.max))
    u.max = max
    delete u.boat
  }
}
// A ground unit on water is already aboard, including units in older campaigns.
// Spawning has no previous tile, so it can never bypass boarding at a friendly port.
export function enters(p, u, t, w, from) {
  if (atPeace(p, t.city?.owner)) return false
  if (airborne(u)) return true
  if (t.type !== 'water')
    return t.type !== 'peak' || ['robot', 'paradox', 'golem', 'titan'].includes(u.type) || has(p, 'mining')
  if (!from || (!has(p, 'navigation') && !isCoast(w, t))) return false
  if (from.type === 'water') return true
  if (t.work !== 'port' || !has(p, 'sailing')) return false
  const city = w.tiles[t.parent]?.city
  return city?.owner === p.id && !city.offline
}
export const awaitingMove = (p, u) =>
  !!u && u.owner === p.id && !u.frozen && ((!u.moved && !u.acted) || u.followUp === 'retreat')
export function moves(w, p, u, previous) {
  if (!awaitingMove(p, u)) return []
  // Buckets of half-steps give a shortest route even when a longer road
  // beats a direct cross-country path. Only settle each square once.
  const start = w.tiles[u.tile],
    budget = 2 * mobile(p, u),
    cost = travelCost(w, p)
  // A hostile force stops movement on entry to any neighboring tile.
  // Scouts in disguise and airborne units can slip through. Hidden units
  // never reveal their position by changing the visible movement area.
  const blocked = new Set()
  if (u.type !== 'spy' && !airborne(u)) {
    for (const enemy of w.units) {
      if (!hostile(p, enemy.owner) || enemy.frozen || enemy.type === 'spy' || airborne(enemy)) continue
      const tile = w.tiles[enemy.tile]
      if (!p.id && !tile.seen) continue
      for (const i of tile.n) blocked.add(i)
    }
  }
  const queue = Array.from({ length: budget + 1 }, () => [])
  const best = new Map([[start, 0]]),
    dest = []
  queue[0].push(start)
  for (let spent = 0; spent <= budget; spent++) {
    for (const t of queue[spent]) {
      if (spent !== best.get(t)) continue
      if (t !== start) {
        const other = visibleUnitAt(w, p, t)
        if (!other) dest.push(t)
        if (blocked.has(t.i)) continue
        if (
          !airborne(u) &&
          ((other && other.owner !== p.id) ||
            t.site ||
            (t.city && t.city.owner !== p.id) ||
            t.type === 'peak' ||
            (start.type === 'water') !== (t.type === 'water'))
        )
          continue
      }
      if (spent === budget) continue
      for (const i of t.n) {
        const v = w.tiles[i]
        if ((!p.id && !v.seen) || !enters(p, u, v, w, t)) continue
        if (u.type === 'spy' && (v.site === 'village' || (v.city && v.city.owner !== p.id))) continue
        const total = spent + 2 * cost(t, v, spent === budget - 1)
        if (total > budget || total >= (best.get(v) ?? Infinity)) continue
        best.set(v, total)
        previous?.set(v, t)
        queue[total].push(v)
      }
    }
  }
  return dest
}
function armedUnit(w, p, u) {
  return u?.owner === p.id && range(u) > 0 && w.units.includes(u)
}
function visibleEnemy(w, p, u) {
  return hostile(p, u.owner) && canSeeUnit(w, p, u) && (p.id !== 0 || w.tiles[u.tile].seen)
}
export function targets(w, p, u) {
  if (!armedUnit(w, p, u) || u.acted || u.frozen || (stationary(u) && u.moved)) return []
  return w.units.filter(
    (a) => visibleEnemy(w, p, a) && distance(w.tiles[u.tile], w.tiles[a.tile]) <= range(u),
  )
}
// The two front diagonals face the player even while sliding up the board.
// A vertical move in screen space keeps the piece on its previous side.
export function heading(from, to, previous = 1) {
  const dx = to.q - to.r - (from.q - from.r)
  return dx === 0 ? previous : dx < 0 ? 3 : 1
}
export function move(s, w, p, u, t, journeys) {
  const previous = new Map()
  if (!moves(w, p, u, previous).includes(t)) return false
  const route = []
  for (let step = t; step; step = previous.get(step)) route.unshift(step)
  for (let i = 1; i < route.length; i++) u.facing = heading(route[i - 1], route[i], u.facing)
  delete u.captureTile
  delete u.followUp
  // Do not give away a concealed unit with a missing move marker. Contact
  // reveals it without stacking units or taking the attacker's action.
  const hidden = unitAt(w, t)
  if (hidden) {
    hidden.exposed = 2
    if (!p.id || !hidden.owner) meet(s, p.id ? p : s.players[hidden.owner], w)
    u.moved = true
    if (!p.id || !hidden.owner)
      logEvent(s, p.id ? 'Your spy was discovered.' : 'A hidden spy blocked the move.', w.id)
    journeys?.action?.(w, 'contact', t, u)
    return true
  }
  if (journeys?.world === w && journeys.paths) {
    const first = journeys.paths.get(u)
    journeys.paths.set(u, first ? first.concat(route.slice(1)) : route)
  }
  arrive(s, w, p, u, t)
  journeys?.action?.(w, 'move', t, u, route)
  return true
}
function arrive(s, w, p, u, t) {
  changeShore(u, t)
  u.tile = t.i
  u.moved = true
  if (!p.id) survey(s, w, t, sight(u, t))
  if (!p.id && occupation(t, u))
    logEvent(s, 'At ' + (t.city?.name || 'a village') + '. Choose Capture next turn to take control.', w.id)
}
// Only a unit that began its owner's turn on this exact square can capture it.
// An ability that restores movement cannot waive the occupation requirement.
export function occupation(t, u, p) {
  return (
    !!u &&
    !airborne(u) &&
    !u.boat &&
    u.type !== 'spy' &&
    (t.site === 'village' || !!(t.city && t.city.owner !== u.owner && (!p || !atPeace(p, t.city.owner))))
  )
}
const vaultCrowns = 10
export const atRuin = (t, u) => t?.site === 'ruin' && !!u && !airborne(u) && !u.boat && u.type !== 'spy'
function heldSinceTurnStart(w, p, u) {
  if (
    !u ||
    !p.alive ||
    u.owner !== p.id ||
    u.frozen ||
    u.acted ||
    u.moved ||
    u.claimed ||
    u.captureTile !== u.tile
  )
    return false
  const t = w.tiles[u.tile]
  return !!t && unitAt(w, t) === u
}
export const canCapture = (w, p, u) => heldSinceTurnStart(w, p, u) && occupation(w.tiles[u.tile], u, p)
export const canExplore = (w, p, u) => heldSinceTurnStart(w, p, u) && atRuin(w.tiles[u.tile], u)
function spendTurn(u) {
  delete u.captureTile
  u.acted = u.moved = u.claimed = true
}
export function explore(s, w, p, u) {
  if (s.outcome || s.worlds[w.id] !== w || s.players[p.id] !== p || !canExplore(w, p, u)) return false
  const t = w.tiles[u.tile]
  spendTurn(u)
  t.site = null
  // Tie the discovery to the vault, so undo and reload can't reroll it.
  const roll = random(s.seed ^ Math.imul(w.id + 1, 17411) ^ Math.imul(t.i + 1, 7919))
  const result = { kind: 'crowns', name: '+' + vaultCrowns + ' crowns', tile: t.i, route: [] }
  switch (Math.floor(roll() * 4)) {
    case 0: {
      // Only the human player has a fog map. A scout must find new terrain.
      if (!p.id) {
        const seen = w.tiles.filter((v) => v.seen).length
        const route = expedition(s, w, p, t)
        if (w.tiles.filter((v) => v.seen).length > seen)
          Object.assign(result, { kind: 'scout', name: 'Scout expedition', route })
      }
      break
    }
    case 1: {
      const spot = around(w, t).find(
        (v) => (p.id || v.seen) && !v.city && !v.site && !unitAt(w, v) && enters(p, { type: 'sword' }, v),
      )
      if (spot) {
        recruit(s, w, p, spot, 'sword')
        Object.assign(result, { kind: 'sword', name: troops.sword[0], tile: spot.i })
      }
      break
    }
    case 2: {
      const options = treeFor(p).filter(
        (v) => (s.size !== 'hearth' || v.age < 8) && !has(p, v.id) && v.need.every((key) => has(p, key)),
      )
      if (options.length) {
        const tech = options[Math.floor(roll() * options.length)]
        unlock(s, p, tech)
        Object.assign(result, { kind: 'tech', name: tech.name, tech: tech.id })
      }
      break
    }
  }
  // A blocked spawn, unreachable fog or completed tree still yields treasure.
  if (result.kind === 'crowns') p.gold += vaultCrowns
  if (!p.id) {
    p.monuments.vaults++
    checkMonument(s, 'compass')
    logEvent(s, 'Ancient vault · ' + result.name, w.id)
  }
  return result
}
export function capture(s, w, p, u) {
  if (s.outcome || s.worlds[w.id] !== w || s.players[p.id] !== p || !canCapture(w, p, u)) return false
  const t = w.tiles[u.tile]
  spendTurn(u)
  if (t.site === 'village') {
    let name = towns[1 + ((t.i + w.id * 11 + s.seed) % (towns.length - 1))]
    const names = new Set(w.tiles.filter((v) => v.city).map((v) => v.city.name))
    if (names.has(name)) name = towns.find((n) => !names.has(n)) || name + ' ' + (1 + names.size)
    capital(w, p, t, name)
    if (!p.id) logEvent(s, name + ' joined your empire.', w.id)
  } else {
    const old = t.city.owner
    if (!p.id || !old)
      logEvent(s, (p.id ? faction(p).name : 'You') + ' captured ' + t.city.name + '.', w.id, null, {
        kind: p.id ? 'invasion' : 'capture',
        tile: t.i,
      })
    t.city.owner = p.id
    t.city.offline = 0
    if (!p.id) {
      breakPeace(s, p)
      checkMonument(s, 'spire')
      checkMonument(s, 'harvest')
      checkMonument(s, 'flame')
    }
    if (!p.id) survey(s, w, t, 3)
    if (!cities(w, old).length) w.units = w.units.filter((a) => a.owner !== old)
    if (!p.id && controlled(w) === 0)
      logEvent(s, w.name + ' secured', w.id, null, { kind: 'conquest', tile: t.i })
    if (!s.worlds.some((x) => x.tiles.some((a) => a.city?.owner === old))) {
      s.players[old].alive = false
      // A remote uprising may have left troops on a world without a base.
      for (const planet of s.worlds) planet.units = planet.units.filter((a) => a.owner !== old)
      s.fleets = s.fleets.filter((f) => f.owner !== old)
      const name = faction(s.players[old]).name
      if (!p.id) logEvent(s, 'You defeated ' + name + '!', w.id, null, { kind: 'elimination', tile: t.i })
      else if (s.players[old].met) logEvent(s, name + ' has fallen.', w.id)
    }
  }
  syncProcessors(s, w, grow)
  syncTrade(s, w)
  checkEnd(s)
  return true
}
export function attackValue(p, u) {
  if (!range(u) || role(u) === 'support') return 0
  if (u.boat)
    return (
      boats[u.boat].attack +
      (u.boat === 'skiff' && has(p, 'radar') ? 2 : 0) +
      (u.boat === 'skiff' && has(p, 'intercept') ? 2 : 0) +
      (u.rank || 0)
    )
  return (
    troops[u.type][3] +
    (u.rank || 0) +
    (u.forged ? 2 : 0) +
    Number(trait(p, 7)) +
    Number(has(p, 'steam')) +
    (airborne(u) && has(p, 'radar') ? 2 : 0) +
    (u.type === 'robot' && has(p, 'plasma') ? 8 : 0) +
    (has(p, 'robots') && (airborne(u) || u.type === 'robot') ? 3 : 0) +
    (has(p, 'ascend') ? 3 : 0)
  )
}
const baseDefense = (u) => (u.boat ? boats[u.boat].armor : troops[u.type][9])
export function defenseBonus(p, u, t) {
  if (u.boat) return Number(has(p, 'sonar'))
  let bonus = 0
  if (u.type === 'robot' && has(p, 'carapace')) bonus += 6
  if (u.type === 'tank' && has(p, 'armor')) bonus += 2
  if (role(u) === 'line' && has(p, 'weaving')) bonus += 2
  if (!t || airborne(u)) return bonus
  if (t.type === 'forest' || t.type === 'peak') bonus++
  if (t.city?.owner === p.id) {
    bonus += 1 + (has(p, 'masonry') ? 2 : 0) + Number(has(p, 'security'))
    if (t.city.bonuses.includes('wall') && ['guard', 'line'].includes(role(u))) bonus += 3
  }
  return bonus
}
export const defenseValue = (p, u, t) => baseDefense(u) + defenseBonus(p, u, t)
// Attack bonuses are shown in the preview. The same rules resolve the order.
export function matchup(a, b) {
  const left = role(a),
    right = role(b)
  if (a.boat === 'rammer' && b.boat === 'battleship') return 6
  if (a.boat === 'battleship' && b.boat === 'skiff') return 4
  if (a.boat === 'skiff' && b.boat === 'rammer') return 3
  if (left === 'guard' && right === 'fast') return 5
  if (left === 'fast' && ['ranged', 'siege'].includes(right)) return 4
  if (left === 'line' && right === 'guard') return 3
  if (left === 'ranged' && right === 'line') return 2
  if (left === 'siege' && right === 'guard') return 3
  return 0
}
export function damage(s, w, a, b) {
  if (!range(a) || role(a) === 'support') return 0
  const attacker = s.players[a.owner],
    defender = s.players[b.owner]
  const t = w.tiles[b.tile]
  const pierces = !a.boat && ['mage', 'sprite'].includes(a.type)
  // Comparable attack and defense should still wound each other. Base
  // protection absorbs half its rating, while situational bonuses apply in full.
  const armor = pierces
    ? 0
    : Math.ceil(baseDefense(b) / 2) + defenseBonus(defender, b, role(a) === 'siege' ? null : t)
  const power = attackValue(attacker, a) + matchup(a, b)
  return Math.max(1, Math.round(power * (0.58 + (0.42 * a.hp) / a.max)) - armor)
}
function regularTroop(u) {
  return !['elite', 'air', 'spy', 'support'].includes(troops[u.type][8])
}
export const earnsVeterancy = (u) => !!u && !u.boat && regularTroop(u)
export function canPromote(w, p, u) {
  return (
    earnsVeterancy(u) &&
    u.owner === p.id &&
    w.units.includes(u) &&
    !u.veteran &&
    u.kills >= 3 &&
    u.promotion === 'ready'
  )
}
export function promote(s, w, p, u) {
  if (s.outcome || s.worlds[w.id] !== w || s.players[p.id] !== p || !canPromote(w, p, u)) return false
  u.veteran = true
  delete u.promotion
  u.max += 5
  u.hp = u.max
  if (!p.id) logEvent(s, unitName(u) + ' promoted to Veteran. +5 maximum health.', w.id)
  return true
}
function wound(s, w, a, b, n) {
  b.hp -= n
  if (!b.owner && n > 0) {
    const msg =
      b.hp > 0
        ? unitName(b) + ' lost ' + n + ' HP on ' + w.name + ' · ' + b.hp + '/' + b.max + ' HP'
        : 'Lost a ' + unitName(b) + ' to the ' + faction(s.players[a.owner]).name + '.'
    logEvent(s, msg, w.id, null, { kind: b.hp > 0 ? 'damage' : 'loss', tile: b.tile, unit: b.id })
  }
  if (b.hp > 0) return false
  w.units.splice(w.units.indexOf(b), 1)
  recordKill(s, a.owner)
  // Counterattacks also count. The owner's next turn is the only point
  // at which an earned promotion becomes available, even for chain kills.
  if (earnsVeterancy(a) && ++a.kills === 3 && !a.veteran) a.promotion = 'pending'
  return true
}
export function combatPreview(s, w, p, u, enemy) {
  if (!armedUnit(w, p, u) || !w.units.includes(enemy) || !visibleEnemy(w, p, enemy)) return null
  return combatResult(s, w, p, u, enemy)
}
function combatResult(s, w, p, u, enemy) {
  if (role(u) === 'support') return { convert: true, dealt: 0, taken: 0, freezes: false }
  const dealt = Math.min(enemy.hp, damage(s, w, u, enemy))
  const remaining = enemy.hp - dealt
  const freezes = remaining > 0 && !u.boat && ['frostling', 'wyrm'].includes(u.type)
  // For distant previews, close just enough to strike. Keep current terrain bonuses.
  const reach = Math.min(distance(w.tiles[u.tile], w.tiles[enemy.tile]), range(u))
  const counters =
    remaining > 0 && !freezes && !enemy.frozen && canCounter(enemy) && reach <= range(enemy)
  const taken = counters ? Math.min(u.hp, damage(s, w, { ...enemy, hp: remaining }, u)) : 0
  const result = { dealt, taken, freezes }
  if (u.boat === 'battleship') {
    result.splash = w.units
      .filter(
        (b) =>
          b !== enemy &&
          hostile(p, b.owner) &&
          canSeeUnit(w, p, b) &&
          distance(w.tiles[enemy.tile], w.tiles[b.tile]) === 1,
      )
      .map((b) => ({ unit: b, dealt: Math.min(3, b.hp) }))
  }
  return result
}
export function fight(s, w, p, u, enemy) {
  if (!targets(w, p, u).includes(enemy)) return false
  const result = combatResult(s, w, p, u, enemy)
  breakPeace(s, p)
  const from = w.tiles[u.tile],
    to = w.tiles[enemy.tile]
  const melee = range(u) === 1
  const landType = !u.boat && u.type
  u.facing = heading(from, to, u.facing)
  if (result.taken) enemy.facing = heading(to, from, enemy.facing)
  delete u.captureTile
  delete u.followUp
  u.acted = u.moved = true
  if (result.convert) {
    if (!p.id || !enemy.owner)
      logEvent(s, faction(p).name + ' converted a ' + unitName(enemy) + '.', w.id, null, {
        kind: p.id ? 'loss' : 'conversion',
        tile: enemy.tile,
      })
    enemy.owner = p.id
    spendTurn(enemy)
    delete enemy.followUp
    if (!p.id) survey(s, w, to, sight(enemy, to))
    return true
  }
  const killed = wound(s, w, u, enemy, result.dealt)
  for (const { unit, dealt } of result.splash || []) wound(s, w, u, unit, dealt)
  if (result.freezes) enemy.frozen = 2
  if (result.taken && wound(s, w, enemy, u, result.taken)) return true
  // An attacking melee unit takes the ground, but never bypasses a harbor,
  // mountain restriction, or the full turn needed to claim a settlement.
  if (
    killed &&
    melee &&
    enters(p, u, to, w, from) &&
    !(u.type === 'spy' && (to.site === 'village' || (to.city && to.city.owner !== p.id)))
  ) {
    arrive(s, w, p, u, to)
  }
  if (killed && landType === 'queen') {
    const egg = around(w, w.tiles[u.tile]).find(
      (a) => !a.city && !a.site && !unitAt(w, a) && ['plain', 'forest'].includes(a.type),
    )
    if (egg) recruit(s, w, p, egg, 'beetle')
  }
  if (landType === 'rider' && !u.boat) {
    // Retreat is a move only. Keep the attack spent, even after contact.
    u.followUp = 'retreat'
  } else if (landType === 'knight' && killed && !u.boat) {
    u.acted = false
    if (targets(w, p, u).length) u.followUp = 'chain'
    else u.acted = true
  }
  return true
}
export function rest(s, w, p, u) {
  if (u.owner !== p.id || (u.acted && !u.followUp) || u.frozen) return false
  delete u.captureTile
  delete u.followUp
  if (!u.moved)
    u.hp = Math.min(
      u.max,
      u.hp + (w.tiles[u.tile].city?.owner === p.id ? 5 : 3) + (has(p, 'medicine') ? 4 : 0),
    )
  u.acted = u.moved = true
  return true
}
export function power(s, w, p, t) {
  if (p.power || !t || !(t.city?.owner === p.id || unitAt(w, t)?.owner === p.id)) return false
  let allies = w.units.filter((u) => u.owner === p.id),
    foes = w.units.filter(
      (u) => hostile(p, u.owner) && canSeeUnit(w, p, u) && distance(t, w.tiles[u.tile]) <= 3,
    )
  const near = cities(w, p.id).sort((a, b) => distance(a, t) - distance(b, t))[0]
  switch (faction(p).f) {
    case 0:
      for (let u of allies) u.hp = Math.min(u.max, u.hp + 5)
      break
    case 1:
      if (!near) return false
      for (let a of around(w, near)
        .filter((a) => a.type === 'plain' && !a.city && !a.site && !a.work && !a.res)
        .slice(0, 2))
        a.type = 'forest'
      grow(s, w, near, 2)
      break
    case 2:
      if (foes.length) breakPeace(s, p)
      for (let u of foes) u.hp = Math.max(1, u.hp - 5)
      break
    case 3:
      for (let u of allies) if (w.tiles[u.tile].type === 'forest') u.hp = u.max
      p.gold += Math.min(
        18,
        3 * w.tiles.filter((a) => a.type === 'forest' && influence(w, a)?.city.owner === p.id).length,
      )
      break
    case 4:
      if (!p.id) survey(s, w, t, 50)
      p.gold += 8
      break
    case 5:
      for (let u of allies) if (!u.acted && !u.followUp && canRefresh(u)) u.moved = false
      break
    case 6: {
      let u = allies
        .filter((a) => !a.forged)
        .sort((a, b) => distance(t, w.tiles[a.tile]) - distance(t, w.tiles[b.tile]))[0]
      if (u) u.forged = true
      p.gold += 12
      break
    }
    case 7: {
      let a = around(w, t).find((a) => !unitAt(w, a) && !a.site && !a.city && enters(p, { type: 'mage' }, a))
      if (!a) return false
      recruit(s, w, p, a, 'mage', true)
      break
    }
    case 8:
      if (foes.length) breakPeace(s, p)
      for (let u of foes) u.frozen = 2
      break
    case 9:
      for (let u of allies)
        if (!u.claimed && canRefresh(u) && distance(t, w.tiles[u.tile]) <= 2) {
          delete u.followUp
          u.moved = u.acted = false
        }
      break
  }
  p.power = trait(p, 9) ? 4 : 6
  return true
}
export function sabotage(s, w, p, t) {
  return mission(s, w, p, t, 'sabotage')
}
const orbits = createOrbits({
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
  choose,
  distance,
  distStar,
})
export const orbitalMap = orbits.orbitalMap
export const fuelIncome = orbits.fuelIncome
export const jumpCost = orbits.jumpCost
export const interceptionZones = orbits.interceptionZones
export const flightPath = orbits.flightPath
export const approachSector = orbits.approachSector
export const orbitDistance = orbits.orbitDistance
export const orbitSites = orbits.orbitSites
export const buildStation = orbits.buildStation
export const stationBlock = orbits.stationBlock
export const stripBelt = orbits.stripBelt
export const stripBlock = orbits.stripBlock
export const stripDiscount = orbits.stripDiscount
export const orbitIncome = orbits.orbitIncome
export const orbitSpeed = orbits.orbitSpeed
export const salvageBlock = orbits.salvageBlock
export const salvageSite = orbits.salvageSite
export const planetMineBlock = orbits.planetMineBlock
export const minePlanet = orbits.minePlanet
export const planetMineOwner = orbits.planetMineOwner
export const orbitMoves = orbits.orbitMoves
export const fly = orbits.fly
export const canDuel = orbits.canDuel
export const duel = orbits.duel
export const canStrike = orbits.canStrike
export const strike = orbits.strike
export const canInstallDefense = orbits.canInstallDefense
export const installDefense = orbits.installDefense
export const defensePrice = orbits.defensePrice
export const defenseRange = orbits.defenseRange
export const canFire = orbits.canFire
export const fire = orbits.fire
export const canLand = orbits.canLand
export const land = orbits.land
export const dropSites = orbits.dropSites
export const canResupply = orbits.canResupply
export const resupply = orbits.resupply
export const launch = orbits.launch
export const jump = orbits.jump
export const jumpReady = orbits.jumpReady
export const hasJumpRoute = orbits.hasJumpRoute
export const jumpTurns = orbits.jumpTurns
export const jumpBlock = orbits.jumpBlock
export const jumpGroup = orbits.jumpGroup
export const strikeDamage = orbits.strikeDamage
export const fleetPrice = orbits.fleetPrice
export const fleetAt = orbits.fleetAt
export const shipPower = orbits.shipPower
export const hullHealth = orbits.hullHealth

function begin(s, p, journeys) {
  if (!p.alive) return
  if (!p.id && p.power === 1) logEvent(s, faction(p).power + ' is ready', null, null, { kind: 'power' })
  p.power = Math.max(0, p.power - 1)
  delete p.operations
  for (let w of s.worlds) {
    // Combine rest, cloning and nearby Ancients into the actual capped gain.
    const health = journeys?.recover && new Map(w.units.filter((u) => u.owner === p.id).map((u) => [u, u.hp]))
    for (let u of w.units)
      if (u.owner === p.id) {
        let t = w.tiles[u.tile]
        if (u.promotion === 'pending') {
          u.promotion = 'ready'
          if (!p.id && canPromote(w, p, u))
            logEvent(s, unitName(u) + ' · ' + w.name, w.id, null, { kind: 'veteran', tile: t.i, unit: u.id })
        }
        if (p.id && canPromote(w, p, u) && promote(s, w, p, u)) {
          health?.delete(u)
          journeys?.action?.(w, 'promote', t, u)
        }
        if (!u.acted && !u.moved && !u.frozen && u.hp < u.max) rest(s, w, p, u)
        if (has(p, 'cloning')) u.hp = Math.min(u.max, u.hp + 2)
        if (u.type === 'ancient' && !u.boat)
          for (const ally of w.units)
            if (ally !== u && ally.owner === p.id && distance(t, w.tiles[ally.tile]) <= 1)
              ally.hp = Math.min(ally.max, ally.hp + 3)
        u.moved = u.acted = false
        if (u.frozen) u.frozen--
        if (u.exposed) u.exposed--
        delete u.followUp
        delete u.claimed
        if (occupation(t, u, p) || atRuin(t, u)) u.captureTile = t.i
        else delete u.captureTile
      }
    if (health)
      for (const [u, hp] of health)
        if (u.hp > hp && w.known && w.tiles[u.tile].seen && canSeeUnit(w, human(s), u))
          journeys.recover(w, u, u.hp - hp)
    matureTemples(s, w, p, logEvent)
    for (const t of w.tiles) {
      if (t.city?.owner !== p.id || !t.city.offline) continue
      t.city.offline--
      if (!p.id && !t.city.offline)
        logEvent(s, t.city.name + ' is back online', w.id, null, { kind: 'restored', tile: t.i })
    }
  }
  orbits.refresh(s, p, journeys)
  let budget = income(s, p)
  p.gold += budget.gold
  p.fuel += fuelIncome(s, p)
  if (!p.id) journeys?.income?.(budget.gold)
}
function choose(xs, score) {
  let best = -Infinity,
    out
  for (let x of xs) {
    let v = score(x)
    if (v > best) {
      out = x
      best = v
    }
  }
  return out
}
// A reverse flood field gives every reachable square a cost to the objective.
// Path selection and the actual order share passability rules.
function costsTo(w, p, u, goal) {
  const d = new Float32Array(w.tiles.length),
    cost = travelCost(w, p)
  d.fill(999)
  d[goal.i] = 0
  let queue = [goal.i]
  for (let i = 0; i < queue.length; i++) {
    let a = w.tiles[queue[i]]
    for (const id of a.n) {
      if (d[id] <= d[a.i] + 0.5) continue
      const tile = w.tiles[id]
      // Walk backwards, relaxing the cost of the forward edge.
      if (!enters(p, u, a, w, tile)) continue
      const next = d[a.i] + cost(tile, a)
      if (next >= d[id]) continue
      d[id] = next
      queue.push(id)
    }
  }
  return d
}
function deploy(s, w, p, u, opening = false, journeys) {
  if (u.frozen) return
  if (u.followUp === 'retreat') return withdraw(s, w, p, u, journeys)
  if (u.acted) return
  if (canCapture(w, p, u) && capture(s, w, p, u)) {
    journeys?.action?.(w, 'capture', w.tiles[u.tile], u)
    return
  }
  if (canExplore(w, p, u) && explore(s, w, p, u)) {
    journeys?.action?.(w, 'explore', w.tiles[u.tile], u)
    return
  }
  if (p.id && u.boat === 'raft' && u.type !== 'spy') {
    const heavy = w.units.some((b) => hostile(p, b.owner) && b.boat === 'battleship')
    const preference =
      heavy || p.style === 'raider' ? ['rammer', 'battleship', 'skiff'] : ['battleship', 'skiff', 'rammer']
    if (preference.some((k) => upgradeBoat(s, w, p, u, k))) {
      journeys?.action?.(w, 'upgrade', w.tiles[u.tile], u)
    }
  }
  if (u.type === 'spy' && (!u.boat || u.boat === 'raft')) return espionage.deploySpy(s, w, p, u, journeys)
  let t = w.tiles[u.tile],
    foes = w.units.filter((b) => hostile(p, b.owner) && canSeeUnit(w, p, b) && (p.id || w.tiles[b.tile].seen))
  let homes = cities(w, p.id),
    raiding = !airborne(u)
  let threatened = homes.filter((c) => foes.some((b) => distance(w.tiles[b.tile], c) <= (opening ? 1 : 2)))
  let urgent = threatened.filter((c) => foes.some((b) => b.tile === c.i))
  const ownerOf = (v) => v.city?.owner
  const objective = (v) => {
    if (urgent.includes(v)) return 150
    if (v.site === 'village' && raiding) return 37
    if (atRuin(v, u)) return p.style === 'scholar' ? 25 : 14
    if (v.city && hostile(p, ownerOf(v)) && raiding)
      return (opening ? -100 : 29) + (p.style === 'raider' ? 7 : 0) + (visibleUnitAt(w, p, v) ? 0 : 7)
    return 0
  }
  const goals = w.tiles.filter((a) => (p.id || a.seen) && (a.site || (a.city && hostile(p, ownerOf(a)))))
  const needsDefense =
    urgent.length ||
    (threatened.length &&
      w.units.filter((b) => b.owner === p.id && distance(w.tiles[b.tile], threatened[0]) < 2).length < 2)
  let goal =
    urgent[0] ?? (needsDefense ? threatened[0] : choose(goals, (v) => objective(v) - distance(v, t) * 4))
  const enemy = choose(
    foes,
    (b) => (w.tiles[b.tile].city?.owner === p.id ? 50 : 0) - distance(w.tiles[b.tile], t),
  )
  if (!goal && enemy) goal = w.tiles[enemy.tile]
  if (!goal) return
  const holding = occupation(t, u, p) || atRuin(t, u)
  const defender = ownerOf(t) === p.id && threatened.includes(t)
  const field = costsTo(w, p, u, goal)
  // Prefer safe shots, finishing wounded units, retaking cities and joint advances.
  function targetScore(b, v) {
    const tile = w.tiles[b.tile],
      d = distance(v, tile)
    if (d > range(u) || (stationary(u) && v !== t)) return -Infinity
    if (role(u) === 'support') return 55 + b.hp + attackValue(s.players[b.owner], b)
    const harm = damage(s, w, u, b),
      lethal = harm >= b.hp
    const counter = lethal || b.frozen || !canCounter(b) || range(b) < d ? 0 : damage(s, w, b, u)
    return (
      (ownerOf(tile) === p.id ? 145 : 0) +
      (lethal ? 43 : 0) +
      Math.min(harm, b.hp) * 2 -
      counter * 0.8 +
      (b.hp < b.max ? 6 : 0) +
      (b.type === 'plane' ? 4 : 0)
    )
  }
  let opts = holding ? [t] : [t, ...moves(w, p, u)]
  if (opening)
    opts = opts.filter((v) => v === t || !goals.some((g) => g.city?.owner === 0 && distance(g, v) < 2))
  const choice = choose(opts, (v) => {
    let progress = field[v.i] === 999 ? distance(v, goal) + 4 : field[v.i]
    let score = -progress * 4
    if (v === t) score += 0.5
    if (raiding && v.site === 'village') score += 41
    if (atRuin(v, u)) score += 16
    if (raiding && v.city && hostile(p, ownerOf(v))) score += 62
    if (v.city && ownerOf(v) === p.id) score += threatened.includes(v) ? 31 : 1
    if (defender && t === v) score += 26
    if (v.type === 'forest' || v.type === 'peak') score += 1.6
    let a = choose(foes, (b) => targetScore(b, v))
    if (a) score += targetScore(a, v)
    if (s.difficulty > 0 || !p.id) {
      let danger = 0
      for (let b of foes) {
        if (b.frozen || (b === a && damage(s, w, u, b) >= b.hp)) continue
        const d = distance(v, w.tiles[b.tile])
        if (d <= range(b)) danger += attackValue(s.players[b.owner], b)
        else if (d <= range(b) + 1) danger += 2
      }
      if (!v.city && !v.site) score -= Math.min(16, danger) * (s.difficulty === 2 ? 1.1 : 0.58)
      if (u.hp < u.max * 0.45 && t === v && !a) score += 10
      if (u.hp < u.max * 0.7 && t === v && v.city && !a) score += 12
    }
    return score
  })
  if (choice && choice !== t) move(s, w, p, u, choice, journeys)
  let victim = choose(targets(w, p, u), (b) => targetScore(b, w.tiles[u.tile]))
  if (!victim && !u.moved && u.hp < u.max && rest(s, w, p, u))
    journeys?.action?.(w, 'heal', w.tiles[u.tile], u)
  while (victim && fight(s, w, p, u, victim)) {
    journeys?.action?.(w, 'attack', w.tiles[victim.tile], u)
    if (u.followUp !== 'chain') break
    victim = choose(targets(w, p, u), (b) => targetScore(b, w.tiles[u.tile]))
  }
  if (u.followUp === 'retreat') withdraw(s, w, p, u, journeys)
}
function withdraw(s, w, p, u, journeys) {
  const here = w.tiles[u.tile]
  // A horseman will hold a settlement or a vault rather than give it up.
  if (!occupation(here, u) && !atRuin(here, u)) {
    const threats = w.units.filter(
      (b) =>
        hostile(p, b.owner) && !b.frozen && range(b) && (p.id || w.tiles[b.tile].seen) && canSeeUnit(w, p, b),
    )
    const safer = choose([here, ...moves(w, p, u)], (v) => {
      if (v.type === 'water') return -Infinity
      let score = defenseBonus(p, u, v) - distance(v, here) * 0.4
      for (const b of threats) {
        const d = distance(w.tiles[b.tile], v) - range(b)
        if (d <= 0) score -= 12
        else if (d === 1 && canCounter(b)) score -= 3
      }
      return score
    })
    if (safer && safer !== here && move(s, w, p, u, safer, journeys)) return
  }
  rest(s, w, p, u)
}
export function autoWorld(s, w, p, opening = false, journeys) {
  // Long-range units soften defenders before the faster capture units move.
  let own = w.units
    .filter((a) => a.owner === p.id)
    .sort((a, b) => range(b) - range(a) || mobile(p, b) - mobile(p, a))
  for (let u of own) if (w.units.includes(u)) deploy(s, w, p, u, opening, journeys)
}
const critical = (
  'writing mining forestry math press masonry watch steel powder electric steam sailing cultivation ' +
  'archery boatcraft trade ramming optics navigation radio flight computing ai fusion orbit sentries espionage warp plasma lances gates ascend ' +
  'irrigation guilds shipyards cyber robots medicine industry logistics shields'
).split(' ')
const strategies = {
  raider:
    'forestry archery cultivation riding sailing boatcraft mining masonry watch steel chivalry powder writing math press steam rail motor',
  builder:
    'cultivation writing sailing trade mining irrigation forestry math press masonry watch steel guilds ramming shipyards powder steam industry',
  scholar:
    'writing math press electric radio computing ai robots mining masonry watch steel powder steam flight',
  warden:
    'mining masonry watch forestry archery lore writing math siege espionage diplomacy steel powder press steam electric medicine',
}
function trainingChoice(p, army, enemies, foreign, exposed, rng) {
  const counter = {
    fast: 'guard',
    ranged: 'fast',
    siege: 'fast',
    line: 'ranged',
    guard: 'line',
  }
  const wanted = enemies.map((u) => counter[role(u)])
  const available = Object.keys(troops).filter(
    (k) => troops[k][1] !== null && has(p, troops[k][6]) && p.gold >= recruitPrice(p, k),
  )
  const deployed = (k) => army.some((u) => u.type === k)
  if (
    army.length > 1 &&
    enemies.length &&
    available.includes('mindbender') &&
    !deployed('mindbender') &&
    rng() < 0.2
  )
    return 'mindbender'
  if (
    !exposed &&
    foreign.length &&
    army.length >= 2 &&
    !deployed('spy') &&
    available.includes('spy') &&
    rng() < 0.3
  )
    return 'spy'
  return choose(
    available.filter((k) => k !== 'spy' && (troops[k][8] !== 'air' || army.some((a) => !airborne(a)))),
    (k) => {
      const b = troops[k],
        kind = b[8]
      const score = b[3] + b[9] + b[2] / 5 + b[4] + b[5] + rng() * 6
      return (
        score +
        (wanted.includes(kind) ? 3 : 0) +
        (exposed && kind === 'guard' ? 5 : 0) -
        (deployed(k) ? 4 : 0) -
        (exposed && kind === 'siege' ? 6 : 0)
      )
    },
  )
}
// Link cities a tile at a time. Grow from the existing road network and
// only spend if there's a complete land route to another friendly city.
function connectCities(s, w, p, homes, journeys) {
  if (homes.length < 2 || !has(p, 'riding') || p.gold < roadPrice + 10) return
  const seats = w.tiles.filter((t) => t.city)
  const linked = new Set([homes[0]])
  for (const t of linked) {
    for (const v of around(w, t)) {
      if (!linked.has(v) && roadAccess(w, p, v, seats)) linked.add(v)
    }
  }
  if (homes.every((t) => linked.has(t))) return
  const path = new Map([...linked].map((t) => [t, null]))
  for (const [t, first] of path) {
    for (const v of around(w, t)) {
      if (path.has(v) || !supportsRoad(v)) continue
      if (v.city?.owner === p.id) {
        if (first && buildRoad(s, w, p, first)) journeys?.action?.(w, 'build', first)
        return
      }
      if (roadAccess(w, p, v, seats) || roadSite(w, p, v, influence(w, v, seats))) path.set(v, first ?? v)
    }
  }
}
function think(s, p, journeys) {
  let rng = random(s.seed + p.id * 17411 + s.turn * 271)
  let style = p.style || ['raider', 'builder', 'scholar', 'warden'][p.tribe % 4]
  let path = [...strategies[style].split(' '), ...critical]
  if (p.quantum) path.unshift('phase', 'entangle', 'paradox', 'tesseract', 'nova')
  const lineage = cultureOf(p)
  if (lineage) {
    const ids = lineage.path.slice(1).map((t) => t.id)
    path.splice(2, 0, ...ids.slice(0, 2))
    path.splice(10, 0, ...ids.slice(2, 4))
    path.splice(24, 0, ...ids.slice(4))
  }
  if (s.size === 'hearth')
    path = path.filter((k) => !['orbit', 'warp', 'plasma', 'gates', 'ascend'].includes(k))
  // Research competes with recruitment and development. Keep enough for
  // a defender and let slower civilizations attempt fewer purchases.
  const studies = Math.min(2, Math.floor((p.rate ?? 1) + rng()))
  for (let j = 0; j < studies; j++) {
    let options = treeFor(p).filter(
      (t) => (s.size !== 'hearth' || t.age < 8) && !has(p, t.id) && t.need.every((k) => has(p, k)),
    )
    let key = path.find((k) => options.some((t) => t.id === k))
    if (!key || rng() < 0.14) key = options[Math.floor(rng() * options.length)]?.id
    if (!key || p.gold < researchPrice(s, p, techById[key]) + 4 || !research(s, p, key)) break
  }
  for (let w of s.worlds) {
    let homes = cities(w, p.id)
    if (!homes.length) {
      if (w.units.some((u) => u.owner === p.id)) autoWorld(s, w, p, false, journeys)
      continue
    }
    if (lineage) native.nativeAI(s, w, p, journeys)
    let foreign = w.tiles.filter((t) => hostile(p, t.city?.owner))
    let army = w.units.filter((u) => u.owner === p.id),
      enemies = w.units.filter((u) => hostile(p, u.owner) && canSeeUnit(w, p, u))
    const exposed = (c) => enemies.some((b) => distance(c, w.tiles[b.tile]) <= 2)
    const alert = homes.some(exposed)
    const opening =
      w.id === 0 &&
      s.turn <= [9, 6, 2][s.difficulty] &&
      !enemies.some((u) => !u.owner && homes.some((c) => distance(w.tiles[u.tile], c) <= 1))
    let kind = faction(p).f
    const pulse = () => {
      if (p.power || !army.length) return
      let spot = choose(
        army,
        (u) => enemies.filter((a) => distance(w.tiles[u.tile], w.tiles[a.tile]) <= 3).length,
      )
      let inRange = enemies.some((a) => distance(w.tiles[a.tile], w.tiles[spot.tile]) <= 3)
      if (kind === 0 && !army.some((a) => a.hp + 3 <= a.max)) return
      if ([2, 8, 9].includes(kind) && !inRange) return
      if (kind === 7 && army.length >= 7) return
      if (power(s, w, p, w.tiles[spot.tile])) journeys?.action?.(w, 'power', w.tiles[spot.tile], spot)
    }
    if (![5, 9].includes(kind)) pulse()
    const targetsForCyber = foreign.filter((t) => t.city.owner || p.met)
    if (targetsForCyber.length && has(p, 'cyber') && rng() < 0.32)
      espionage.autoMission(
        s,
        w,
        p,
        choose(targetsForCyber, (t) => (t.city.offline ? -100 : t.city.level)),
        journeys,
      )
    if (foreign.length || w.tiles.some((t) => t.site)) {
      autoWorld(s, w, p, opening, journeys)
      if ([5, 9].includes(kind) && !p.power) {
        pulse()
        if (p.power) autoWorld(s, w, p, opening, journeys)
      }
    }
    army = w.units.filter((u) => u.owner === p.id)
    for (let c of homes.sort((a, b) => Number(exposed(b)) - Number(exposed(a)))) {
      let cap = foreign.length ? Math.min(8, homes.length + [0, 1, 2][s.difficulty] + (alert ? 1 : 0)) : 1
      if (
        !unitAt(w, c) &&
        army.length < cap &&
        (!opening || army.length < homes.length) &&
        (exposed(c) || rng() < [0.38, 0.59, 0.81][s.difficulty])
      ) {
        let type = trainingChoice(p, army, enemies, foreign, exposed(c), rng)
        if (has(p, 'ai') && p.gold < 20 && army.length && !exposed(c) && s.size !== 'hearth') type = null
        if (type && train(s, w, p, c, type)) {
          const unit = unitAt(w, c)
          army.push(unit)
          journeys?.action?.(w, 'recruit', c, unit)
        }
      }
      if (p.gold > 3 && rng() < (style === 'builder' ? 0.82 : 0.54)) {
        const nearby = shuffle(c.city.bonuses.includes('borders') ? sightTiles(w, c, 2) : around(w, c), rng)
        const options = []
        for (const v of nearby) {
          if (v.work || v.site || v.city || influence(w, v) !== c) continue
          for (const k of cityOrders) {
            if (!canDevelop(w, p, v, k, c)) continue
            let score
            if (k === 'gather') score = 3
            else if (k === 'temple') score = p.gold > 42 ? 0.5 : 0
            else
              score =
                workGold(p, k, w, v) * 3 +
                (workPopulation(w, v, k, p.id) * 3) / workPrice(p, k) +
                (k === 'port' && !nearby.some((a) => a.work === 'port') ? 2 : 0)
            if (score > 0) options.push({ v, k, score })
          }
        }
        const best = choose(options, (o) => o.score)
        if (best && develop(s, w, p, best.v, best.k))
          journeys?.action?.(w, best.k === 'gather' ? 'harvest' : 'build', best.v)
      }
    }
    connectCities(s, w, p, homes, journeys)
  }
  orbits.plan(s, p, rng, journeys)
}
export function checkEnd(s) {
  let who = starOwner(s, s.stars[0])
  if (!human(s).alive) s.outcome = 'defeat'
  else if (who === 0 && s.stars.every((a) => [-1, 0].includes(starOwner(s, a)))) s.outcome = 'victory'
  return s.outcome
}
export function endTurn(s, journeys) {
  if (s.outcome || s.rewards.length) return
  finishPeaceTurn(s)
  s.turn++
  orbits.advanceOrbits(s, journeys)
  for (let p of s.players.slice(1)) {
    if (!p.alive) continue
    // Observers record actions in initiative order, including repeat moves.
    journeys?.start?.(p)
    begin(s, p, journeys)
    think(s, p, journeys)
  }
  journeys?.start?.(human(s))
  begin(s, human(s), journeys)
  findContacts(s)
  checkEnd(s)
}
