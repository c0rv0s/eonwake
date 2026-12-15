import { disc, line, shape, aura, ellipse, skyDust, starCore, singularity } from './cosmos.mjs'
import { dyson, extractor, bastion, relic } from './stations.mjs'
import { shipClasses } from './content.mjs'
import { pitch, systemRadius } from './sectors.mjs'
import { surfaceTilt } from './art.mjs'
import { atPeace } from './diplomacy.mjs'
// A system is a real movement graph. Map art, touch targets and commands all
// use the same projected coordinates, including the portrait orientation.
import {
  orbitalMap,
  orbitSites,
  planetMineOwner,
  orbitSpeed,
  stripDiscount,
  stationBlock,
  stripBlock,
  salvageBlock,
  planetMineBlock,
  orbitMoves,
  approachSector,
  orbitDistance,
  canLand,
  canStrike,
  strikeDamage,
  canDuel,
  canResupply,
  canInstallDefense,
  defensePrice,
  defenseRange,
  canFire,
  fleetAt,
  jumpReady,
  shipPower,
  cities,
  has,
  faction,
  human,
  random,
} from './engine.mjs'
import { icon } from './icons.mjs'

const tau = Math.PI * 2
const gold = '#ffdc7b',
  ready = '#72fce1',
  danger = '#ff7363'
const sunRadius = 35
const siteRadius = { solar: sunRadius, relic: 29, mine: 18, belt: 18, battery: 22 }
const spheres = [
  ['#195bc1', '#61e1f4', '#1d9993', '#b1ed74'],
  ['#b04555', '#ffc67e', '#77334d', '#ff9150'],
  ['#4839a5', '#c2abff', '#694aa0', '#fb99dc'],
  ['#2a82ce', '#cffdfe', '#74d6e6', '#eefaff'],
  ['#356058', '#8cf8c0', '#2d8978', '#d4d863'],
]

// Use the same orthographic view as the surface. Rotate the world 45°
// before foreshortening it so every orbit stays level at any aspect ratio.
export function systemView(width, height) {
  const top = height <= 600 || width <= 810 ? 65 : 87
  const h = Math.max(120, height - top - (height <= 500 ? 108 : 157))
  // Keep every fleet in frame on narrow screens. In landscape the outer
  // planet (10.35 sectors plus rounding) fits between the two control bars.
  const k = Math.min((width / 2 - 15) / systemRadius, h / (22 * pitch * surfaceTilt))
  return {
    width,
    height,
    x: width / 2,
    y: top + h / 2,
    k,
    base: k,
    dest: new Set(),
    victims: new Set(),
  }
}
export function systemPoint(v, n) {
  const k = v.k * Math.SQRT1_2
  return [v.x + (n.x - n.y) * k, v.y + (n.x + n.y) * k * surfaceTilt]
}
function unproject(v, x, y) {
  const dx = ((x - v.x) * Math.SQRT1_2) / v.k
  const dy = ((y - v.y) * Math.SQRT1_2) / (v.k * surfaceTilt)
  return { x: dx + dy, y: dy - dx }
}

function orbitalTracks(c, v, bodies, sites, seed) {
  c.save()
  c.translate(v.x, v.y)
  c.scale(v.k, v.k * surfaceTilt)
  c.rotate(Math.PI / 4)
  const rng = random(seed * 143 + 982)
  const radii = new Set()
  for (const body of [...bodies, sites.find((s) => s.kind === 'mine')]) {
    if (!body) continue
    const r = body.radius
    if (!radii.has(r)) ellipse(c, r, r, 0, tau, '#8bceec3d', 1 / v.k)
    radii.add(r)
    const a = Math.atan2(body.y, body.x)
    for (let i = 0; i < 14; i++)
      ellipse(
        c,
        r,
        r,
        a - (i + 1) * 0.041,
        a - i * 0.041,
        'rgba(133,224,255,' + (0.65 - i * 0.04) + ')',
        2 / v.k,
      )
  }
  ellipse(c, 13.55 * pitch, 13.55 * pitch, 0, tau, '#78caee30', 1 / v.k)
  const tones = ['#cfbea4b0', '#ffc87f83', '#c9c2b389', '#aeb6c274', '#fff2c8ce']
  for (let i = 0; i < 1360; i++) {
    const angle = rng() * tau
    const j = (rng() + rng() + rng() - 1.5) * 21
    const x = Math.cos(angle) * (452 + j),
      y = Math.sin(angle) * (452 + j)
    const r = 0.75 + Math.pow(rng(), 7) * 2.5
    if (i % 15 === 0) {
      shape(c, '#b5aa92bf', [x - r * 2, y], [x, y - r], [x + r, y + r * 1.5], [x - r, y + r])
      shape(c, '#615548', [x - r, y + r], [x + r, y + r * 1.5], [x + r * 2, y], [x, y - r])
    } else {
      c.fillStyle = tones[i % tones.length]
      c.fillRect(x, y, r * 1.18, r * 1.9)
    }
  }
  c.restore()
  const rocks = (time, fx) => {
    for (let i = 0; i < 92; i++) {
      const d = 432 + ((i * 37) % 41)
      const angle = i * 2.4 + time * 0.023 * (452 / d) ** 1.5
      const x = v.x + Math.cos(angle) * d * v.k,
        y = v.y + Math.sin(angle) * d * v.k * surfaceTilt
      if (x < -10 || y < -10 || x > v.width + 10 || y > v.height + 10) continue
      if (v.labels?.some((q) => Math.abs(q.x - x) < q.half && Math.abs(q.y - y) < 9)) continue
      const r = Math.max(0.8, Math.min(v.k, 1.5) * (1.4 + (i % 5) * 0.72))
      fx.save()
      fx.translate(x, y)
      fx.rotate(i + time * (0.14 + (i % 4) * 0.21))
      shape(fx, '#a08e7b', [-r, 0], [-0.65 * r, -r], [r, -0.7 * r], [1.3 * r, 0], [0, r])
      shape(fx, '#ffe5bebb', [-r, 0], [-0.65 * r, -r], [r, -0.7 * r], [0, 0])
      shape(fx, '#514764', [0, 0], [1.3 * r, 0], [0, r])
      fx.restore()
    }
  }
  if (v.ambient) v.ambient.push(rocks)
  else rocks(0, c)
}

// Cancel shared edges in integer coordinates. Trace the remaining contours
// with quadratic curves, including holes. No hexes or parking dots are drawn.
function patch(c, v, sectors, fill, stroke) {
  const edges = new Map()
  const corners = [
    [1, 1],
    [0, 2],
    [-1, 1],
    [-1, -1],
    [0, -2],
    [1, -1],
  ]
  for (const n of sectors) {
    const ids = corners.map(([x, y]) => (2 * n.q + n.r + x + 64) * 128 + 3 * n.r + y + 64)
    for (let j = 0; j < 6; j++) {
      const a = ids[j],
        b = ids[(j + 1) % 6]
      if (!edges.delete(b * 16384 + a)) edges.set(a * 16384 + b, [a, b])
    }
  }
  const next = new Map(edges.values())
  const screen = (id) =>
    systemPoint(v, {
      x: ((Math.floor(id / 128) - 64) * pitch) / 2,
      y: (((id % 128) - 64) * pitch) / Math.sqrt(12),
    })
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  c.beginPath()
  while (next.size) {
    let i = next.keys().next().value
    const nextStart = next.get(i)
    c.moveTo(...mid(screen(i), screen(next.get(i))))
    while (next.has(i)) {
      const j = next.get(i)
      next.delete(i)
      c.quadraticCurveTo(...screen(j), ...mid(screen(j), screen(next.get(j) ?? nextStart)))
      i = j
    }
    c.closePath()
  }
  c.fillStyle = fill
  c.fill('evenodd')
  c.strokeStyle = stroke
  c.lineWidth = 1.45
  c.stroke()
}

// Each globe faces the actual location of the sun, including in portrait.
function globe(c, id, x, y, r, sx, sy, biome, cities = [], ambient) {
  const barren = biome == null
  const [deep, lit, shadow, land] = barren ? ['#665148', '#fed5a3', '#a17b66', '#ad8f76'] : spheres[biome]
  const ringed = !barren && id % 2 === 1
  const rng = random(1632 + 177 * id)
  c.save()
  c.translate(x, y)
  aura(c, 0, 0, r * 1.96, lit + '54')
  aura(c, 0, 0, r * 1.33, lit + 'd7')
  const rings = (a) => {
    c.save()
    c.rotate(-0.31)
    for (const [d, w, color] of [
      [1.2, 0.09, '#ffdab581'],
      [1.4, 0.17, '#ecc596b5'],
      [1.56, 0.035, '#fff4cce0'],
    ])
      ellipse(c, r * d, r * d * 0.25, a, a + Math.PI, color, r * w)
    c.restore()
  }
  if (ringed) rings(Math.PI)
  c.save()
  c.scale(r, r)
  disc(c, 0, 0, 1, deep)
  c.clip()
  if (barren) {
    for (let i = 0; i < 31; i++) {
      const a = rng() * 2 - 1,
        b = rng() * 2 - 1,
        size = 0.02 + rng() * 0.15
      disc(c, a, b, size, land)
      disc(c, a - size * 0.24, b - size * 0.26, size * 0.95, '#483b32')
    }
  } else {
    c.save()
    c.rotate(id * 1.71 - 0.22)
    const islands = biome === 3 ? 14 : biome === 4 ? 9 : 6
    for (let i = 0; i < islands; i++) {
      const axis = i * 2.4,
        d = 0.2 + rng() * 0.92
      const cx = Math.cos(axis) * d,
        cy = Math.sin(axis) * d
      const size = (biome === 3 ? 0.19 : biome === 1 ? 0.62 : 0.43) * (0.71 + rng())
      const edge = []
      for (let n = 0; n < 14; n++) {
        const a = (n * tau) / 14,
          rad = (0.4 + 0.72 * rng()) * size
        edge.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad * 0.85])
      }
      shape(c, shadow, ...edge)
      for (let n = 0; n < edge.length; n++)
        if (rng() < 0.71) shape(c, land, edge[n], edge[(n + 1) % edge.length], [cx, cy])
    }
    c.restore()
    c.rotate(-0.22)
    if (biome !== 1)
      shape(
        c,
        '#dbfaffed',
        [-1, -0.93],
        [-0.35, -0.77],
        [0.06, -0.82],
        [0.52, -0.7],
        [1, -0.89],
        [0.2, -1.4],
        [-0.4, -1.4],
      )
    const clouds = (time, fx) => {
      const rng = random(92 + id)
      for (let i = 0; i < 14; i++) {
        const u = ((rng() * 2.8 + time * (0.045 + 0.02 * (i % 3))) % 2.8) - 1.4
        const h = rng() * 1.66 - 0.83
        const lit = (u * (sx - x) + h * (sy - y)) / Math.hypot(sx - x, sy - y)
        fx.globalAlpha = Math.max(0.08, 0.38 + lit * 0.44)
        shape(
          fx,
          biome === 1 ? '#ffe4a6' : '#eeffff',
          [u - 0.25, h],
          [u + 0.31, h],
          [u + 0.09, h - 0.054],
          [u, h - 0.097],
          [u - 0.12, h - 0.056],
        )
      }
    }
    if (ambient) {
      ambient.push((time, fx) => {
        fx.translate(x, y)
        fx.scale(r, r)
        disc(fx, 0, 0, 0.98)
        fx.clip()
        fx.rotate(-0.22)
        clouds(time, fx)
      })
    } else {
      c.save()
      clouds(0, c)
      c.restore()
    }
    c.rotate(0.22)
  }
  const a = Math.atan2(sy - y, sx - x),
    dx = Math.cos(a),
    dy = Math.sin(a)
  const night = c.createRadialGradient(dx * 0.7, dy * 0.7, 0, dx * 0.7, dy * 0.7, 1.68)
  night.addColorStop(0, '#fff6dc85')
  night.addColorStop(0.36, '#fff9f414')
  night.addColorStop(0.55, '#040c2344')
  night.addColorStop(0.71, '#030915de')
  night.addColorStop(1, '#020819fa')
  disc(c, 0, 0, 1, night)
  const rim = c.createRadialGradient(0, 0, 0.8, 0, 0, 1)
  rim.addColorStop(0, lit + '00')
  rim.addColorStop(1, lit + '52')
  disc(c, 0, 0, 1, rim)
  c.rotate(a)
  for (const { i, city } of cities) {
    const rng = random(i * 51 + id + 13)
    const lat = rng() * 2.2 - 1.1
    const d = 0.54 + rng() * 0.22
    const u = -Math.cos(lat) * d,
      h = Math.sin(lat) * d
    aura(c, u, h, Math.min(0.6, 0.19 + city.level * 0.058), '#ffa92b99')
    for (let j = 0; j < Math.min(28, 2 + city.level * 3); j++) {
      const angle = j * 2.4,
        distance = rng() * Math.sqrt(j) * 0.08
      const size = (j ? 0.57 : 1) * Math.max(0.04, 0.95 / r)
      disc(
        c,
        u + Math.cos(angle) * distance,
        h + Math.sin(angle) * distance,
        size,
        j % 3 ? '#ffad48' : '#fff8ad',
      )
    }
  }
  c.restore()
  ellipse(c, r, r, a - 1.15, a + 1.15, lit, 1.4)
  const development = cities.reduce((n, t) => n + t.city.level, 0)
  if (development >= 3) {
    c.save()
    c.rotate(a + Math.PI)
    for (let i = 0; i < Math.min(11, development - 1); i++) {
      c.save()
      c.rotate((i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.17)
      const h = 1.09 + Math.min(0.26, development * 0.032) * (i % 3 ? 0.4 : 1)
      c.scale(r, r)
      shape(c, '#879ec9', [0.94, -0.085], [h, -0.074], [h, 0], [0.93, 0.02])
      shape(c, '#243556', [0.93, 0.02], [h, 0], [h - 0.04, 0.067], [0.96, 0.076])
      shape(c, '#e2ffff', [h, -0.074], [h, 0], [h - 0.04, 0.067], [h - 0.04, -0.023])
      for (let j = 1; j < h - 0.055; j += 0.061)
        line(c, j, -0.062, j, 0.03, j < 1.05 ? gold : '#77ecff', 0.027)
      if (i % 3 === 0) {
        line(c, h - 0.02, -0.02, h + 0.076, -0.02, '#c6ecff', 0.025)
        disc(c, h + 0.076, -0.02, 0.028, gold)
      }
      c.restore()
    }
    c.restore()
  }
  if (ringed) rings(0)
  c.restore()
}
function worldGlobe(c, v, w, x, y, r, focus, sx, sy) {
  const cities = w.tiles.filter((t) => t.seen && t.city && !t.city.offline)
  const drones = cities.some((t) => t.city.sentries),
    lances = cities.some((t) => t.city.lances)
  const water = w.tiles.filter((t) => t.type === 'water').length / w.tiles.length
  const biome = !w.id ? 0 : water > 0.46 ? 3 : water < 0.19 ? 1 : (w.id + 1) % spheres.length
  globe(c, w.id, x, y, r, sx, sy, biome, cities, v.ambient)
  c.save()
  c.translate(x, y)
  if (focus) {
    for (let n = 0; n < 4; n++) ellipse(c, r + 5, r + 5, (n * tau) / 4 + 0.29, (n * tau) / 4 + 0.86, gold, 2)
  }
  // Installed defenses remain visible at map scale.
  if (lances) {
    const b = r * 0.68
    line(c, -b, -b, -1.22 * b, -1.22 * b, '#ffffff', 2.1)
    disc(c, -1.22 * b, -1.22 * b, 4, '#99eaff', '#1a477e', 1.4)
  }
  if (drones)
    for (const angle of [-0.8, -0.3, 0.2]) {
      const d = r + 5,
        sx = d * Math.cos(angle),
        sy = d * Math.sin(angle)
      disc(c, sx, sy, 3, '#b2fff2', '#116270', 1)
    }
  c.restore()
}
function assembly(c, v, x, y, r, kind, id) {
  const progress = v.construction?.[kind] === id ? v.construction.progress : 1
  if (progress >= 1) return 1
  const ring = (0.7 + progress) * r
  c.save()
  c.translate(x, y)
  c.rotate(progress * 2)
  c.globalAlpha = Math.sin(progress * Math.PI)
  for (let i = 0; i < 6; i++) {
    c.rotate(tau / 6)
    ellipse(c, ring, ring, 0, 0.73, '#a1fffa', 2)
    line(c, ring, 0, r * (2.4 - progress), 0, '#b8fffa', 1)
    disc(c, ring, 0, 2, '#ffffff')
  }
  c.restore()
  return 1 - (1 - progress) ** 2
}
function solarArt(c, v, x, y, radius, id, owner, progress) {
  const tint = owner ? danger : ready
  if (owner != null) dyson(c, x, y, radius, tint, progress, false)
  starCore(c, v, x, y, radius, id)
  if (owner != null) dyson(c, x, y, radius, tint, progress, true)
}
function siteArt(c, site, x, y, r, focus, sx, sy, progress) {
  const built = site.owner != null
  const col = built ? (site.owner === 0 ? ready : danger) : '#c3daed'
  c.save()
  c.translate(x, y)
  if (focus) {
    aura(c, 0, 0, r * 2.7, '#ffb44381')
    disc(c, 0, 0, r + 6, null, gold, 1.7)
  }
  if (site.kind === 'mine') globe(c, site.id, 0, 0, r, sx - x, sy - y)
  c.scale(r / 20, r / 20)
  if (site.kind === 'relic') relic(c, site)
  else if (site.kind === 'belt') {
    const tone = site.remaining ? '#ffe49b' : '#8694a9'
    const points = [
      [-19, 0],
      [-13, -13],
      [2, -18],
      [14, -12],
      [19, 0],
      [12, 14],
      [-6, 17],
      [-17, 11],
    ]
    c.rotate(Math.atan2(sy - y, sx - x) + Math.PI * 0.5)
    for (let n = 0; n < 8; n++)
      shape(
        c,
        ['#99856d', '#b7aa92', '#dccaaa', '#a58a66', '#6e5d50', '#554944', '#393343', '#695346'][n],
        points[n],
        points[(n + 1) % 8],
        [0, -3],
      )
    for (const [a, b] of [
      [-6, 0],
      [6, 5],
      [5, -10],
    ]) {
      disc(c, a, b, 3, '#5b4d40')
      if (site.remaining) shape(c, tone, [a - 3, b], [a, b - 6], [a + 3, b - 1], [a, b + 2])
    }
  } else if (site.kind === 'battery') bastion(c, col, built, progress)
  else if (built && site.kind === 'mine') extractor(c, col, progress)
  c.restore()
}
function jets(c, f, tint, time) {
  if (f.kind === 'hexeract') {
    c.rotate(time * 0.48)
    for (let j = 0; j < 3; j++) {
      c.rotate(tau / 3)
      ellipse(c, 22, 22, 0, 1.25, tint, 1.05)
      disc(c, 22, 0, 1.7, '#ffffff')
    }
    return
  }
  const pod = f.kind === 'lander' ? 11 : 7
  const x = f.kind === 'lander' ? -10 : -14
  for (const side of [-1, 1]) {
    const y = pod * side
    const trail = f.spent ? 3 : 11 + 2 * Math.sin(10 * time + side + (f.id ?? 0))
    const fire = f.hp < f.max * 0.45 && side === 1 ? '#ff793c' : tint
    aura(c, x - 2, y, 10, fire + 'b0')
    shape(c, fire + 'ba', [x, y - 3.3], [x - trail * 1.4, y], [x, y + 3.3])
    shape(c, '#eeffff', [x, y - 1.7], [x - trail * 0.9, y], [x, y + 1.7])
  }
}
function shipToken(c, x, y, r, f, p, focused, attackable, target, facing, ambient) {
  const side = f.owner ? danger : ready
  const { color, dark } = faction(p)
  c.save()
  c.translate(x, y)
  const ring = focused ? gold : side
  if (focused || attackable || target) {
    aura(c, 0, 0, r * 2.1, focused ? '#ffdb7596' : '#ff514b97')
    if (attackable) c.setLineDash([4, 3])
    ellipse(c, r * 1.2, r * 0.78, 0, tau, ring, 1.5)
    c.setLineDash([])
  }
  c.save()
  c.rotate(facing)
  c.scale(r / 20, r / 20)
  const damaged = f.hp < f.max * 0.75
  const critical = f.hp < f.max * 0.45
  if (f.spent) c.globalAlpha *= 0.72
  if (ambient)
    ambient.push((time, fx) => {
      fx.translate(x, y)
      fx.rotate(facing)
      fx.scale(r / 20, r / 20)
      jets(fx, f, side, time)
      if (critical) {
        for (let i = 0; i < 5; i++) {
          const k = (time * 1.3 + 0.2 * i) % 1
          fx.globalAlpha = 1 - k
          disc(fx, -6 - k * 22, 5 - k * (5 + 3 * i), 1.4 + k * 3, i % 2 ? '#fbb052' : '#472e46')
        }
      }
    })
  else {
    c.save()
    jets(c, f, side, 0)
    c.restore()
  }
  if (f.kind === 'hexeract') {
    aura(c, 0, 0, 36, '#982fffcc')
    // Three projections of a folded hull around a bright central core.
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3)
      shape(c, dark, [0, -7], [24, 0], [0, 7], [-8, 0])
      shape(c, color, [0, -7], [24, 0], [-8, 0])
      shape(c, '#503884', [0, -5], [15, 0], [-7, 0])
      line(c, 7, 3, 22, 0, '#5dffff', 1.6)
      ellipse(c, 21, 8, 0, tau, '#bcadffcc', 1)
    }
    for (const [radius, col] of [
      [13, '#7ce9ff'],
      [10, '#210d60'],
      [6, '#bc86ff'],
    ]) {
      const pts = Array.from({ length: 6 }, (_, i) => [
        Math.cos((i * tau) / 6) * radius,
        Math.sin((i * tau) / 6) * radius,
      ])
      shape(c, col, ...pts)
    }
    disc(c, 0, 0, 3.6, '#fff')
  } else if (f.kind === 'lander') {
    // A short cargo fuselage cradled by two gold landing pods.
    shape(c, '#0a1530', [-13, -9], [6, -11], [19, -5], [19, 5], [6, 11], [-13, 9])
    for (const d of [-1, 1]) {
      c.save()
      c.scale(1, d)
      shape(c, dark, [-12, 4], [12, 5], [6, 15], [-10, 16])
      shape(c, '#f09037', [-11, 9], [4, 7], [13, 11], [6, 15], [-10, 15])
      shape(c, '#ffde77', [-11, 8], [6, 6], [13, 11], [-11, 11])
      shape(c, '#334465', [-12, 8], [-6, 8], [-6, 14], [-12, 14])
      line(c, -11, 9, -11, 13, side, 2)
      line(c, 4, 9, 8, 11, '#fffadd', 1.6)
      c.restore()
    }
    shape(c, dark, [-10, -7], [13, -6], [19, -3], [19, 4], [10, 8], [-10, 7])
    shape(c, '#eafaff', [-11, -7], [8, -8], [19, -3], [10, 3], [-11, 4])
    shape(c, color, [-8, -7], [1, -8], [1, 3], [-8, 4])
    line(c, -5, -6, -5, 3, dark, 1.4)
    shape(c, '#152c50', [7, -6], [14, -4], [16, 0], [6, 2])
    line(c, 8, -4, 13, -3, '#8affff', 1.8)
    line(c, -8, 5, 0, 5, color, 2.3)
  } else {
    // Split swept wings, recessed nacelles and a long armored bow.
    for (const d of [-1, 1]) {
      c.save()
      c.scale(1, d)
      shape(c, '#071427', [14, 2], [-16, 17], [-11, 7], [-16, 4], [1, 0])
      shape(c, dark, [12, 3], [-16, 15], [-7, 3], [0, 1])
      shape(c, color, [10, 3], [-15, 13], [-5, 3])
      shape(c, '#b4d4ef', [-14, 11], [-8, 3], [1, 4])
      shape(c, '#e4f3ff', [-16, 15], [-10, 9], [-5, 10])
      shape(c, '#2b4260', [-16, 4], [-5, 3], [1, 7], [-16, 10])
      shape(c, color, [-14, 4], [-6, 3], [3, 6], [-14, 7])
      line(c, -15, 5, -15, 9, side, 2)
      c.restore()
    }
    shape(c, '#344666', [-12, 4], [-8, -6], [24, 0], [2, 7], [-6, 7])
    shape(c, '#f2fcff', [-13, 0], [-6, -7], [24, 0], [-5, 2])
    shape(c, '#98bcdc', [-5, 2], [24, 0], [1, 5])
    shape(c, color, [-4, -6], [21, 0], [4, -1], [-10, 2])
    shape(c, '#122441', [11, 0], [-2, -4], [-7, 0], [-2, 2])
    line(c, -3, -1, 3, -1, '#94faff', 1.9)
    line(c, 12, 1, 21, 0, '#fff', 1.3)
  }
  if (damaged) {
    shape(c, '#262238', [-9, 4], [-1, 2], [-3, 7], [-8, 9])
    line(c, -7, 7, -4, 4, '#ff883d', 1.6)
    if (critical) {
      shape(c, '#221e31', [-6, -5], [5, -3], [-1, 0], [-10, -1])
      aura(c, -6, 5, 10, '#ff6c25ef')
      disc(c, -6, 5, 2, '#ffde65')
    }
  }
  c.restore()
  if (f.max) {
    const y = r * (f.kind === 'lander' ? 1.03 : 0.88)
    line(c, -r * 0.64, y, r * 0.64, y, '#071129', 4)
    line(c, -r * 0.64, y, r * ((1.28 * f.hp) / f.max - 0.64), y, critical ? danger : damaged ? gold : side, 2)
  }
  if (f.cargo) disc(c, r * 0.67, -r * 0.77, Math.max(2.5, r * 0.18), gold, '#342338', 1)
  c.restore()
}
export function paintHull(canvas, p, kind) {
  const r = kind === 'hexeract' ? 48 : 54
  shipToken(
    canvas.getContext('2d'),
    kind === 'hexeract' ? 90 : 103,
    64,
    r,
    { kind, owner: 0 },
    p,
    false,
    false,
    false,
    -0.34,
  )
}
const hullSize = (v) => Math.max(10, Math.min(34, 16 * v.k, 10 + v.k * 5))
const heading = (f) => (f.owner ? Math.PI : 0) - Math.atan(surfaceTilt)
export function paintFlight(c, s, v, f, x, y, facing = heading(f)) {
  shipToken(c, x, y, hullSize(v), f, s.players[f.owner], false, false, false, facing)
}
// Keep names clear of fleets and touchable destinations. The rendered
// rectangles double as hit regions as the planets move along their orbits.
function placeNames(c, v, entries, obstacles) {
  v.labels = []
  for (const { x, y, r, name, color, font, order } of entries) {
    c.font = '700 ' + font + 'px system-ui'
    const half = c.measureText(name).width / 2 + 3
    for (const [dx, dy] of [
      [0, r + 12],
      [0, -r - 12],
      [r + half + 4, 0],
      [-r - half - 4, 0],
    ]) {
      const u = x + dx,
        b = y + dy
      if (u - half < 0 || u + half > v.width || b < 12 || b > v.height - 12) continue
      if (obstacles.some((q) => Math.abs(q.x - u) < half + q.r && Math.abs(q.y - b) < q.r + 8)) continue
      if (v.labels.some((q) => Math.abs(q.x - u) < half + q.half && Math.abs(q.y - b) < 16)) continue
      label(c, u, b, name, color, font)
      v.labels.push({ x: u, y: b, half, order })
      break
    }
  }
}
function label(c, x, y, name, color, size) {
  c.font = '700 ' + size + 'px system-ui'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineWidth = 4
  c.strokeStyle = '#071022'
  c.strokeText(name, x, y)
  c.fillStyle = color
  c.fillText(name, x, y)
}

// The overview keeps small pips on occupied sectors. Zooming separates the
// ships at their real positions, so orders still use the same hex grid.
export function focusFormation(v, center) {
  v.formationZoom = true
  v.k = Math.max(2.2, v.base * 2.35)
  const [x, y] = systemPoint(v, center)
  v.x += v.x - x
  v.y += v.y - y
}
function formations(v, map, fleets, obstacles, active, enemyId) {
  v.groups = []
  const packed = new Map()
  if (v.k >= 1.85) return packed
  const orbits = new Map()
  for (const f of fleets) {
    const n = map.nodes[f.node]
    const center = n.barren ? map.anchors[2] : map.planets.find((q) => q.id === n.world)
    if (!center || v.moving?.has(f.id)) continue
    if (!orbits.has(center)) orbits.set(center, [])
    orbits.get(center).push(f)
  }
  for (const [center, members] of orbits) {
    if (members.length < 2) continue
    const [cx, cy] = systemPoint(v, center)
    const r = Math.min(21, 14 + v.k * 5)
    const offset = 23 + 26 * v.k
    const angle = Math.atan2(cy - v.y, cx - v.x)
    let best
    for (let i = 0; i < 16; i++) {
      const a = angle + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * tau) / 16
      const x = cx + offset * Math.cos(a),
        y = cy + offset * Math.sin(a)
      let score = Math.min(x, v.width - x - 8, y - 60, v.height - y - 82, 34)
      for (const q of obstacles)
        if (q.r > 4 && (q.x !== cx || q.y !== cy)) score = Math.min(score, Math.hypot(x - q.x, y - q.y) - q.r)
      score -= i * 0.6
      if (!best || score > best.score) best = { x, y, score }
    }
    const leader =
      members.find((f) => f === active || f.id === enemyId) ??
      members.find((f) => !f.owner && !f.spent) ??
      members[0]
    const group = { ...best, r, members, leader, center, cx, cy }
    v.groups.push(group)
    for (const f of members) packed.set(f, group)
    obstacles.push({ x: group.x, y: group.y, r: r + 7 })
  }
  return packed
}
function groupMarker(c, s, v, group, active, enemyId) {
  const { x, y, cx, cy, r, members, leader } = group
  const selected = v.jumpPicker
    ? members.filter((f) => v.jumpPicker.ids.has(f.id)).length
    : members.some((f) => f === active || f.id === enemyId)
  const hostile = members.filter((f) => f.owner).length
  const tint = selected ? gold : hostile ? danger : ready
  const a = Math.atan2(y - cy, x - cx)
  line(c, cx + Math.cos(a) * 24 * v.k, cy + Math.sin(a) * 24 * v.k, x, y, tint + 'af', 1.5)
  disc(c, x, y, r + 3, '#0a1936f5', tint, 1.7)
  shipToken(
    c,
    x,
    y,
    r * 0.85,
    leader,
    s.players[leader.owner],
    false,
    false,
    false,
    heading(leader),
    v.ambient,
  )
  const count = (dx, n, col) => {
    disc(c, x + dx, y - r * 0.8, 10, '#0a1c32', col, 1.5)
    label(c, x + dx, y - r * 0.8, n, col, 12)
  }
  if (hostile) count(-r * 0.86, hostile, danger)
  if (members.length > hostile) count(r * 0.86, members.length - hostile, ready)
}

// Ease bodies along their orbital arcs, with each escort keeping its offset.
function arc(a, b, t) {
  const angle = Math.atan2(a.y, a.x)
  const delta = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y)
  const radius = Math.hypot(a.x, a.y) * (1 - t) + Math.hypot(b.x, b.y) * t
  return { x: radius * Math.cos(angle + delta * t), y: radius * Math.sin(angle + delta * t) }
}

export function paintSystem(c, s, v, starId, shipId, planetId, enemyId, siteId = null, motion = null) {
  const map = orbitalMap(s, starId),
    p = human(s)
  const fleets = fleetAt(s, starId)
  const active = fleets.find((f) => !f.owner && f.id === shipId)
  const [sx, sy] = systemPoint(v, map.sun)
  const size = Math.min(1.65, Math.max(0.55, v.k))
  const sites = orbitSites(s, starId)
  const destinations = motion && orbitalMap(motion.after, starId)
  const bodies = motion
    ? map.planets.map((n, i) => ({ ...n, ...arc(n, destinations.planets[i], motion.t) }))
    : map.planets
  if (motion && sites[2]) Object.assign(sites[2], arc(sites[2], destinations.anchors[2], motion.t))
  const pointForFleet = (f) => {
    const n = map.nodes[f.node]
    if (!motion) return n
    if (n.barren) return { x: n.x + sites[2].x - map.anchors[2].x, y: n.y + sites[2].y - map.anchors[2].y }
    if (n.world != null) {
      const i = map.planets.findIndex((a) => a.id === n.world)
      return { x: n.x + bodies[i].x - map.planets[i].x, y: n.y + bodies[i].y - map.planets[i].y }
    }
    const to = destinations.nodes[motion.after.fleets.find((q) => q.id === f.id)?.node]
    return to ? { x: n.x + (to.x - n.x) * motion.t, y: n.y + (to.y - n.y) * motion.t } : n
  }
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  skyDust(c, v, starId)
  const hole = s.stars[starId].kind === 'blackhole'
  if (hole) {
    singularity(c, v, sx, sy, size * 1.14)
    label(c, sx, sy + 85 * size, s.stars[starId].name, '#ffdaba', 12)
  } else orbitalTracks(c, v, bodies, sites, starId)
  const names = [],
    obstacles = []
  for (const body of bodies) {
    const [x, y] = systemPoint(v, body)
    aura(c, x, y, 115 * size, (body.id % 2 ? '#503074' : '#1a6374') + '95')
    c.save()
    c.translate(x, y)
    const r = pitch * v.k
    ellipse(c, r, r * surfaceTilt, 0, tau, body.id === planetId ? gold : '#b6edff63', 1)
    c.restore()
  }
  if (active && !active.moved && !active.spent) {
    const previous = new Map()
    const reachable = orbitMoves(s, p, active, previous)
    // A name should never turn a tap on a flight destination into a planet order.
    for (const n of reachable) {
      const [x, y] = systemPoint(v, n)
      obstacles.push({ x, y, r: 4 })
    }
    if (reachable.length) patch(c, v, [map.nodes[active.node], ...reachable], '#37ebcd29', '#75ffe1bc')
    if (v.pointer) {
      const hover = pickSystem(s, v, starId, shipId, v.pointer.x, v.pointer.y, reachable)
      if (hover.startsWith('fly:')) {
        const id = Number(hover.slice(4))
        c.beginPath()
        for (let k = id; k != null; k = previous.get(k)) {
          const pos = systemPoint(v, map.nodes[k])
          if (k === id) c.moveTo(...pos)
          else c.lineTo(...pos)
        }
        c.setLineDash([4, 4])
        c.strokeStyle = '#defff9'
        c.lineWidth = 1.8
        c.stroke()
        c.setLineDash([])
        const [x, y] = systemPoint(v, map.nodes[id])
        disc(c, x, y, 6, '#0b1e32', ready, 2)
        disc(c, x, y, 2, '#fff')
      }
    }
  }
  if (!hole) {
    const radius = sunRadius * size
    solarArt(c, v, sx, sy, radius, starId, sites[0]?.owner, assembly(c, v, sx, sy, radius, 'site', 0))
  }
  for (const site of sites) {
    const [x, y] = systemPoint(v, site)
    const focus = site.id === siteId
    const solar = site.kind === 'solar'
    const r = siteRadius[site.kind] * size
    const progress = solar ? 1 : assembly(c, v, x, y, r, 'site', site.id)
    siteArt(c, site, x, y, r, focus, sx, sy, progress)
    const name = solar ? s.stars[starId].name : site.name
    const color = focus
      ? gold
      : site.owner != null
        ? site.owner
          ? danger
          : ready
        : solar
          ? '#ffe5af'
          : '#dbe7ef'
    obstacles.push({ x, y, r })
    names.push({
      x,
      y,
      r: solar && site.owner != null ? r * 1.35 : site.kind === 'relic' ? r * 1.25 : r,
      name,
      color,
      font: Math.max(10, Math.min(13, 12 * size)),
      order: 'site:' + site.id,
    })
  }
  for (const body of bodies) {
    const w = s.worlds[body.id],
      [x, y] = systemPoint(v, body)
    const focused = body.id === planetId && siteId == null
    const radius = size * (w.id % 2 ? 18 : 20)
    worldGlobe(c, v, w, x, y, radius, focused, sx, sy)
    const mine = planetMineOwner(s, w)
    if (mine != null) {
      c.save()
      const progress = assembly(c, v, x, y, radius, 'world', w.id)
      c.translate(x, y)
      c.scale(size, size)
      extractor(c, mine ? danger : ready, progress)
      c.restore()
    }
    obstacles.push({ x, y, r: radius })
    const docked = active && map.nodes[active.node].world === body.id
    names.unshift({
      x,
      y,
      r: radius,
      name: w.name,
      color: focused ? gold : docked ? ready : '#def2ff',
      font: Math.max(11, Math.min(15, 14 * size)),
      order: 'planet:' + body.id + ':map',
    })
  }
  const packed = formations(v, map, motion ? [] : fleets, obstacles, active, enemyId)
  for (const f of fleets) {
    if (v.moving?.has(f.id)) continue
    const [x, y] = systemPoint(v, pointForFleet(f))
    if (packed.has(f)) {
      const tint = f === active || v.jumpPicker?.ids.has(f.id) ? gold : f.owner ? danger : ready
      disc(c, x, y, Math.max(2.1, v.k * 3.4), tint, '#061226', 1)
      continue
    }
    const r = hullSize(v)
    obstacles.push({ x, y, r: r + 4 })
    const selected = v.jumpPicker?.ids.has(f.id)
    if (v.jumpPicker) {
      c.save()
      if (!jumpReady(s, p, f)) c.globalAlpha = 0.28
      else disc(c, x, y, r + 3, selected ? '#ffcf5833' : null, selected ? gold : ready, selected ? 2.5 : 1)
    }
    shipToken(
      c,
      x,
      y,
      r,
      f,
      s.players[f.owner],
      selected || f === active,
      !!(active && f.owner && canDuel(s, p, active, f)),
      enemyId === f.id,
      heading(f),
      v.jumpPicker && !jumpReady(s, p, f) ? null : v.ambient,
    )
    if (v.jumpPicker) c.restore()
  }
  for (const group of v.groups) groupMarker(c, s, v, group, active, enemyId)
  placeNames(c, v, names, obstacles)
  c.restore()
}

// Hit test in the orbital plane so every sector matches the shaded area.
function sectorAt(v, map, x, y) {
  const point = unproject(v, x, y)
  let best,
    dist = Infinity
  for (const n of map.nodes) {
    const d = (point.x - n.x) ** 2 + (point.y - n.y) ** 2
    if (d < dist) {
      best = n
      dist = d
    }
  }
  if (dist <= (pitch * pitch) / 3) return best
}
export function pickSystem(s, v, starId, shipId, x, y, reachable) {
  const map = orbitalMap(s, starId),
    fleets = fleetAt(s, starId)
  const active = fleets.find((f) => !f.owner && f.id === shipId)
  const node = sectorAt(v, map, x, y)
  let closest = null
  function consider(n, r, order, fleet) {
    const [u, w] = systemPoint(v, n)
    const d = Math.hypot(u - x, w - y)
    if (d <= r && (!closest || d < closest.d)) closest = { d, order, fleet }
  }
  const size = Math.max(0.55, Math.min(1.65, v.k))
  for (const f of fleets)
    consider(map.nodes[f.node], Math.max(15, hullSize(v) * 1.1), (f.owner ? 'contact:' : 'fleet:') + f.id, f)
  for (const g of v.groups ?? []) {
    if (
      Math.hypot(g.x - x, g.y - y) <= g.r + 7 ||
      (Math.abs(g.x - x) <= g.r + 9 && Math.abs(g.y - g.r * 0.8 - y) <= 10)
    )
      return 'formation:' + g.leader.id
  }
  if (v.jumpPicker) return closest?.order ?? ''
  for (const body of map.planets) consider(body, Math.max(16, 20 * size), 'planet:' + body.id + ':map')
  for (const site of orbitSites(s, starId))
    consider(site, Math.max(15, siteRadius[site.kind] * size), 'site:' + site.id)
  if (closest?.fleet) {
    const [u, w] = node ? systemPoint(v, node) : [Infinity, Infinity]
    const centered = Math.hypot(u - x, w - y) <= 3 * v.k
    // A deliberate tap at the center of a neighboring sector can still fly.
    if (!centered || closest.d < Math.min(19 * v.k, hullSize(v))) {
      const group = v.groups?.find((g) => g.members.includes(closest.fleet))
      return group ? 'formation:' + group.leader.id : closest.order
    }
  }
  if (closest && closest.d < Math.min(9, 10 * v.k)) return closest.order
  const canFly = active && node && (reachable ?? orbitMoves(s, human(s), active)).includes(node)
  const label = v.labels?.find((q) => Math.abs(q.x - x) < q.half && Math.abs(q.y - y) < 8)
  if (label) return label.order
  if (canFly) return 'fly:' + node.id
  return closest?.order ?? ''
}

// The objects on the map are the selectors. One order card replaces the
// bottom dock. Only an explicit planet selection shows surface actions.
function fleetName(s, f) {
  return faction(s.players[f.owner]).name + ' #' + f.id
}
export function paintOrbitPortrait(c, s, id, planetId, siteId, shipId) {
  c.save()
  c.lineCap = c.lineJoin = 'round'
  c.translate(48, 48)
  const site = orbitSites(s, id)[siteId]
  const w = s.worlds[planetId]
  const f = fleetAt(s, id).find((f) => f.id === shipId)
  if (site?.kind === 'solar') solarArt(c, {}, 0, 0, 31, id, site.owner, 1)
  else if (site) siteArt(c, site, 0, 0, site.kind === 'mine' ? 28 : 33, false, -90, -60, 1)
  else if (w) worldGlobe(c, {}, w, 0, 0, w.id % 2 ? 29 : 36, false, -90, -60)
  else if (f) shipToken(c, 0, 0, 29, f, s.players[f.owner], false, false, false, heading(f))
  c.restore()
}
function orbitCard(button, name, tag, detail, actions, focus = false) {
  const portrait = '<canvas class="orbitPortrait" width="96" height="96" aria-hidden="true"></canvas>'
  return `<section class="orders orbitOrders" aria-label="${name}">
    <div class="headerInfo">
      ${focus ? button('focusFleet', portrait + icon('aim', 15), 'round focusFleet', false, 'Zoom to fleet or fit system') : '<span class="orbitSymbol">' + portrait + '</span>'}
      <div class="grow"><div class="cardTitle"><h2>${name}</h2>${tag ? '<small>' + tag + '</small>' : ''}</div>${detail ? '<div class="tileStats">' + detail + '</div>' : ''}</div>
      ${button('deselect', icon('down'), 'round fold', false, 'Deselect')}
    </div>
    ${actions ? '<div class="row">' + actions + '</div>' : ''}
  </section>`
}
function sitePanel(s, id, site, f, button, price) {
  const p = human(s),
    { kind, owner, remaining } = site
  const extract = kind === 'belt' || kind === 'relic'
  const details = {
    solar: '+3 fuel per turn · +1 local flight range',
    battery: 'Stops nearby enemies · −8 HP on arrival',
    mine: '+3 crowns and +2 fuel per turn',
    belt: '+4 fuel · +10 HP · −8 on next launch',
    relic: 'Ancient structure · One full turn',
  }
  let status =
    owner != null
      ? faction(s.players[owner]).name
      : kind === 'belt'
        ? remaining + '/' + site.capacity
        : kind === 'relic'
          ? remaining
            ? 'Intact'
            : 'Salvaged'
          : ''
  let order = ''
  if (owner !== p.id && remaining !== 0) {
    if (!has(p, 'orbit')) order = button('tech:orbit', icon('research', 17) + 'Spaceflight', 'cyan')
    else {
      const block = extract
        ? !f
          ? 'Select a fleet'
          : (kind === 'belt' ? stripBlock : salvageBlock)(s, p, f, site.id)
        : stationBlock(s, p, id, site.id)
      const action = kind === 'belt' ? 'strip' : kind === 'relic' ? 'salvage' : 'station'
      const label =
        kind === 'belt'
          ? 'Strip mine'
          : kind === 'relic'
            ? 'Salvage ' + price('+24')
            : owner != null
              ? 'Capture'
              : (kind === 'mine' ? 'Build mine ' : 'Build ') + price(site.price)
      let approach
      if (block && f && (extract || owner != null)) {
        approach = approachSector(s, p, f, site)
      }
      if (approach) order = button('fly:' + approach.id, icon('fleet', 16) + 'Approach', 'mint')
      else if (block) order = button(action + ':' + site.id, block, '', true)
      else order = button(action + ':' + site.id, label, 'yellow')
    }
  }
  return orbitCard(button, site.name, status, details[kind], order)
}
export function systemControls(s, id, ship, planetId, contact, button, price, siteId = null) {
  const p = human(s),
    map = orbitalMap(s, id),
    here = fleetAt(s, id)
  const f = here.find((q) => !q.owner && q.id === ship)
  const site = siteId == null ? null : orbitSites(s, id)[siteId]
  if (site) return sitePanel(s, id, site, f, button, price)
  let actions = ''
  const enemy = here.find((q) => q.owner && q.id === contact)
  if (enemy) {
    const d = f && orbitDistance(s, f, enemy)
    const hint = atPeace(p, enemy.owner)
      ? 'At peace'
      : !f
        ? ''
        : f.spent
          ? 'Resting'
          : d > 2
            ? 'Out of range'
            : d === 1
              ? 'Counterfire'
              : 'No return fire'
    if (canDuel(s, p, f, enemy)) actions = button('duel:' + enemy.id, icon('burst', 18) + 'Attack', 'warn')
    return orbitCard(
      button,
      fleetName(s, enemy),
      hint,
      shipClasses[enemy.kind].name +
        ' · ' +
        enemy.hp +
        '/' +
        enemy.max +
        ' HP · ' +
        shipPower(s.players[enemy.owner], enemy) +
        ' ATK',
      actions,
    )
  }
  const w = s.worlds[planetId]
  if (w && w.star === id) {
    const own = cities(w, 0),
      known = w.tiles.some((t) => t.seen)
    const seenCities = w.tiles.filter((t) => t.seen && t.city)
    const hostile = seenCities.filter((t) => t.city.owner && !atPeace(p, t.city.owner) && !t.city.offline)
    const risk = hostile.filter((t) => t.city.sentries).length,
      reach = hostile.filter((t) => t.city.lances).length
    let detail = !known
      ? 'Unsurveyed'
      : !w.tiles.every((t) => t.seen)
        ? 'Partly explored'
        : !seenCities.length
          ? 'Uninhabited'
          : own.length + ' / ' + seenCities.length + ' cities'
    if (risk || reach) detail += ' · ' + risk + ' drones · ' + reach + ' lances'
    if (hostile.some((t) => t.city.shields)) detail += ' · Shielded'
    const body = map.planets.find((b) => b.id === w.id)
    const approach = approachSector(s, p, f, body)
    if (approach)
      actions += button(
        'fly:' + approach.id,
        icon('fleet', 16) + (approach.world === w.id ? 'Enter orbit' : 'Approach'),
        'mint',
      )
    if (known) actions += button('visit:' + w.id, icon('eye', 16) + 'Surface')
    if (!has(p, 'orbit')) actions += button('tech:orbit', icon('research', 17) + 'Spaceflight', 'cyan')
    else if (own.length) {
      const free = map.nodes.some((n) => n.world === w.id && !here.some((q) => q.node === n.id))
      if (stripDiscount(s, p, id)) detail += ' · −8 launch cost'
      actions += button(
        'launch:' + id + ':' + w.id,
        icon('fleet', 16) + (free ? 'Launch' : 'Orbit full'),
        'cyan',
        !free || !own.some((t) => !t.city.offline),
      )
      const fire = own.some((t) => here.some((q) => q.owner && canFire(s, p, w, t, q)))
      actions += button(
        'defenses:' + w.id,
        icon('shield', 16) + (fire ? 'Fire lance' : 'Defenses'),
        fire ? 'warn' : '',
      )
    } else if (known && !w.tiles.some((t) => t.city)) {
      const owner = planetMineOwner(s, w),
        blocked = planetMineBlock(s, p, w)
      if (owner != null) detail += ' · ' + faction(s.players[owner]).name + ' mine · +3 crowns · +2 fuel'
      else
        actions += button(
          'worldMine:' + w.id,
          icon('peak', 16) + 'Mine ' + price(12),
          'mint',
          !!blocked,
          blocked || 'Mine for 3 crowns and 2 fuel per turn',
        )
    }
    return orbitCard(button, w.name, body.period + ' turn orbit', detail, actions)
  }
  if (!f) return ''
  const adjacent = s.worlds[map.nodes[f.node].world]
  const orbitName = adjacent?.name ?? (map.nodes[f.node].barren ? orbitSites(s, id)[2].name : null)
  const info = f.spent
    ? 'Resting'
    : f.moved
      ? 'One action left'
      : orbitMoves(s, p, f).length
        ? orbitSpeed(s, p, id, f) + ' sectors'
        : 'Blocked'
  const stat = (key, n) => '<span>' + icon(key, 15) + n + '</span>'
  const stats =
    stat('heart', f.hp + '/' + f.max) +
    stat('attack', shipPower(p, f)) +
    stat('rocket', f.cargo ? '1 troop' : 'Empty')
  if (!f.spent) {
    if (s.stars.length > 1 && jumpReady(s, p, f))
      actions += button('jumpTo', icon('galaxy', 17) + 'Jump', 'yellow', false, 'Jump to new system')
    if (adjacent && f.cargo) {
      const land = canLand(s, p, f, adjacent)
      actions += button(
        'drop:' + adjacent.id,
        icon('rocket', 16) + (land ? 'Land troop' : 'Landing blocked'),
        'mint',
        !land,
        'Land on ' + adjacent.name,
      )
    }
    if (adjacent && canStrike(s, p, f, adjacent))
      actions += button(
        'bombard:' + adjacent.id,
        icon('burst', 16) + 'Strike · ' + strikeDamage(p, f),
        'warn',
        false,
        'Strike ' + adjacent.name,
      )
    if (!f.cargo)
      actions += button(
        'supply',
        icon('fleet', 17) + 'Load troop ' + (p.tech.includes('continuum') ? 'free' : price(8)),
        'cyan',
        !canResupply(s, p, f, adjacent),
      )
  }
  return orbitCard(
    button,
    shipClasses[f.kind].name + ' · Fleet ' + f.id,
    info,
    '<span class="unitStats">' +
      stats +
      '</span>' +
      (orbitName ? '<div>In orbit · ' + orbitName + '</div>' : '') +
      (!f.moved && !f.spent ? '<div class="flightHint">Tap the shaded area to fly</div>' : ''),
    actions,
    true,
  )
}
export function defenseControls(s, w, t, button, price) {
  const p = human(s),
    c = t.city
  const detail = (key, title, text) => {
    let action = c[key]
      ? '<b class="mint">Installed</b>'
      : has(p, key)
        ? button(
            'install:' + key,
            'Build ' + price(defensePrice(key)),
            'mint',
            !canInstallDefense(s, p, w, t, key),
          )
        : button('tech:' + key, icon('research', 18) + ' Research', 'cyan')
    return `<div class="card col"><div class="split"><h3>${title}</h3>${action}</div><p>${text}</p></div>`
  }
  const enemies = fleetAt(s, w.star).filter((f) => f.owner && !atPeace(p, f.owner))
  return `<div class="col">
    ${c.offline ? '<b class="warn">City disabled for this turn.</b>' : ''}
    ${detail('sentries', 'Orbital drones', 'Automatically fire for 4 damage on entry or at an orbiting enemy each turn. One shot per city per turn.')}
    ${detail('shields', 'Aegis shield', 'While online, halves strike damage to your troops within this city’s borders and cuts disruption to one turn.')}
    ${detail('lances', 'Sky lances', 'Choose one hostile fleet each turn. Deal 8 damage in this planet’s ring or one sector beyond it.')}
    ${
      c.lances
        ? '<h3>' +
          (c.firedTurn === s.turn ? 'Lance recharging' : 'Lance targets') +
          '</h3>' +
          (enemies
            .map((q) => {
              const within = defenseRange(s, w, q, 'lances')
              return button(
                'fire:' + q.id,
                icon('burst', 18) +
                  (within ? 'Fire at ' : 'Out of range · ') +
                  fleetName(s, q) +
                  ' · ' +
                  q.hp +
                  ' HP',
                'warn',
                !canFire(s, p, w, t, q),
              )
            })
            .join('') || '<small>No hostile fleets in this system.</small>')
        : ''
    }
  </div>`
}
