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
const suns = ['#ffb639', '#55caff', '#ff584f', '#cd71ff', '#ffd862']
const sunRadius = 35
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

function disc(c, x, y, r, fill, edge, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}
function line(c, x, y, u, v, color, width = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
function shape(c, color, ...pts) {
  c.beginPath()
  for (const [i, p] of pts.entries()) c[i ? 'lineTo' : 'moveTo'](...p)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
function aura(c, x, y, r, tint) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, tint)
  glow.addColorStop(1, tint.slice(0, 7) + '00')
  disc(c, x, y, r, glow)
}
// Static value noise gives the dust clouds depth without adding animation.
// Keep only the latest texture in memory. No map state lives on this canvas.
let dust
function skyDust(c, v, seed) {
  const doc = c.canvas.ownerDocument
  if (!doc) return
  if (dust?.seed !== seed) {
    const el = doc.createElement('canvas')
    const w = (el.width = 480),
      h = (el.height = 300)
    const paint = el.getContext('2d'),
      img = paint.createImageData(w, h),
      rng = random(132 + seed * 131)
    const field = Float32Array.from({ length: 65536 }, rng)
    const mix = (a, b, f) => a + (b - a) * f * f * (3 - 2 * f)
    const noise = (x, y) => {
      const ix = Math.floor(x),
        iy = Math.floor(y),
        i = ix + iy * 256
      const row = (k) => mix(field[k & 65535], field[(k + 1) & 65535], x - ix)
      return mix(row(i), row(i + 256), y - iy)
    }
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const a = x / 58,
          b = y / 49 + Math.sin(a * 0.9) * 0.65
        let n = 0
        for (let f = 1; f <= 32; f *= 2) n += noise(a * f, b * f) / Math.pow(f, 0.7)
        const d = Math.max(0, n - 0.83),
          t = noise(a * 0.35, b * 0.48)
        img.data[i] = 6 + 38 * t * d
        img.data[i + 1] = 12 + 112 * d * (1 - t * 0.8)
        img.data[i + 2] = 29 + 88 * d
        img.data[i + 3] = 138 + 50 * d
      }
    paint.putImageData(img, 0, 0)
    dust = { seed, el }
  }
  // Crop the dust cloud to the frame so a tall display keeps its texture.
  const scale = Math.max(v.width / dust.el.width, v.height / dust.el.height)
  const w = dust.el.width * scale,
    h = dust.el.height * scale
  c.drawImage(dust.el, (v.width - w) / 2, (v.height - h) / 2, w, h)
  const rng = random(3184 + seed)
  for (let i = 0; i < (v.width * v.height) / 3450; i++) {
    const x = rng() * v.width,
      y = rng() * v.height
    if (i % 11 === 0) aura(c, x, y, 4, i % 2 ? '#9fedff73' : '#ffe3b369')
    disc(c, x, y, 0.3 + rng() * 0.7, i % 3 ? '#f8f9ff99' : '#8fd0ffaa')
  }
}
function ellipse(c, r, w, start, end, color, stroke) {
  c.beginPath()
  c.ellipse(0, 0, r, w, 0, start, end)
  c.strokeStyle = color
  c.lineWidth = stroke
  c.stroke()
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

function starCore(c, x, y, r, color) {
  c.save()
  c.translate(x, y)
  aura(c, 0, 0, r * 6.1, color + '39')
  aura(c, 0, 0, r * 2.8, color + '99')
  aura(c, 0, 0, r * 1.5, '#fff2b4bc')
  const rng = random(2077)
  for (let i = 0; i < 97; i++) {
    c.rotate(tau / 97)
    const h = 1.06 + Math.pow(rng(), 3) * 0.38
    shape(
      c,
      i % 5 ? color + '59' : '#fffacf63',
      [-r * 0.09, r * 0.93],
      [0.05 * r, r * h],
      [r * 0.08, r * 0.95],
    )
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, '#fffbd2')
  g.addColorStop(0.65, '#ffe677')
  g.addColorStop(0.91, color)
  g.addColorStop(1, '#fffcc4')
  disc(c, 0, 0, r, g, '#fffbd5', 1.5)
  for (let i = 0; i < 410; i++) {
    const a = rng() * tau,
      d = Math.sqrt(rng()) * r * 0.985
    disc(c, Math.cos(a) * d, Math.sin(a) * d, r * (0.007 + rng() * 0.031), i % 3 ? '#ffffde8c' : color + 'ae')
  }
  c.restore()
}
// Each globe faces the actual location of the sun, including in portrait.
function globe(c, id, x, y, r, sx, sy, barren = false) {
  const [deep, lit, shadow, land] = barren
    ? ['#665148', '#fed5a3', '#a17b66', '#ad8f76']
    : spheres[id ? (id + 1) % spheres.length : 0]
  const ringed = !barren && id % 2 === 1
  const rng = random(1632 + 177 * id)
  c.save()
  c.translate(x, y)
  aura(c, 0, 0, r * 1.96, lit + '4a')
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
    c.rotate(-0.22)
    for (const [cx, cy, size] of [
      [-0.54, -0.4, 0.59],
      [0.62, 0.37, 0.51],
      [0.52, -0.46, 0.36],
      [-0.32, 0.57, 0.32],
    ]) {
      const edge = []
      for (let n = 0; n < 17; n++) {
        const a = (n * tau) / 17,
          rad = (0.32 + 0.84 * rng()) * size
        edge.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
      }
      for (let n = 0; n < edge.length; n++)
        shape(c, n % 3 ? land : shadow, edge[n], edge[(n + 1) % edge.length], [cx, cy])
    }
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
    for (let i = 0; i < 19; i++) {
      const u = rng() * 2 - 1,
        v = rng() * 1.75 - 0.87
      shape(c, '#f2ffff80', [u - 0.22, v], [u + 0.32, v], [u + 0.13, v - 0.072], [u - 0.11, v - 0.044])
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
  c.restore()
  ellipse(c, r, r, a - 1.15, a + 1.15, lit, 1.4)
  if (ringed) rings(0)
  c.restore()
}
function worldGlobe(c, w, x, y, r, focus, drones, lances, sx, sy) {
  globe(c, w.id, x, y, r, sx, sy)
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
function singularity(c, x, y, size) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.19)
  c.scale(size, size)
  const rng = random(944)
  aura(c, 0, 0, 192, '#874acd8a')
  aura(c, 0, 0, 109, '#ffab5df2')
  // The far side of the disk bends up over the silhouette.
  for (let i = 0; i < 40; i++) {
    const r = 38 + rng() * 92
    ellipse(c, r, r * 0.18, 0, tau, '#ffab5534', 2)
    ellipse(c, 50 + i * 0.68, 40 + i * 0.43, Math.PI, tau, '#ffb97833', 2)
  }
  for (let i = 0; i < 260; i++) {
    const r = 46 + rng() * 95,
      a = rng() * tau
    ellipse(c, r, r * 0.15, a, a + rng() * 0.55, i % 3 ? '#ffb45295' : '#f7e3ca91', 0.52 + rng())
  }
  aura(c, 0, 0, 64, '#ffab4a')
  disc(c, 0, 0, 38, '#010107', '#fff4d1', 2.4)
  for (let i = 0; i < 17; i++)
    ellipse(c, 65 + i * 3, 7 + i * 0.44, 0, Math.PI, i % 3 ? '#ffbd5ba9' : '#ffebc7bb', 2)
  c.restore()
}
function panel(c, col) {
  c.save()
  c.translate(14, -11)
  c.rotate(0.35)
  for (let d of [-1, 1]) {
    c.fillStyle = '#40699f'
    c.fillRect(6 * d, -4, 9 * d, 8)
    line(c, 5 * d, -4, 15 * d, -4, col, 1.8)
    line(c, 5 * d, 4, 15 * d, 4, '#193752', 1.8)
    line(c, 10 * d, -4, 10 * d, 4, '#bdd2fa', 0.8)
  }
  disc(c, 0, 0, 5, '#24436a', col, 2)
  c.restore()
}
function siteArt(c, site, x, y, r, focus, sx, sy) {
  const built = site.owner != null
  const col = built ? (site.owner === 0 ? ready : danger) : '#c3daed'
  c.save()
  c.translate(x, y)
  if (focus) {
    aura(c, 0, 0, r * 2.7, '#ffb44381')
    disc(c, 0, 0, r + 6, null, gold, 1.7)
  }
  if (site.kind === 'mine') globe(c, site.id, 0, 0, r, sx - x, sy - y, true)
  c.scale(r / 20, r / 20)
  if (site.kind === 'relic') {
    const tint = site.remaining ? ['#af9afd', '#4fe9fa', '#ff944d', '#7affe2'][site.variant] : '#6b718a'
    c.rotate(-0.52 + site.variant * 0.65)
    aura(c, 0, 0, 38, tint + '7a')
    if (site.variant === 1) shape(c, '#324b78', [0, -21], [18, -2], [0, 17], [-16, -3])
    if (site.variant === 2) ellipse(c, 23, 8, 0, tau, tint, 3)
    if (site.variant === 3) for (let j = -1; j <= 1; j++) line(c, j * 7, -22, j * 7, 22, tint, 2)
    for (const angle of [0.18, 1.11, 1.94, 2.75, 4.13, 5.18]) {
      ellipse(c, 13, 21, angle, angle + 0.72, '#445578', 7)
      ellipse(c, 12, 20, angle, angle + 0.72, '#8896b7', 4)
      ellipse(c, 10, 18, angle, angle + 0.69, tint, 1.8)
    }
    if (site.remaining) {
      aura(c, 0, 0, 13, '#c293ffcf')
      disc(c, 0, 0, 3, '#e9d4ff')
    }
    for (let i = 0; i < 6; i++) disc(c, 16 + (i % 2) * 4, -14 + i * 4, i % 2 ? 1 : 2, '#9eabc9')
  } else if (site.kind === 'belt') {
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
  } else if (site.kind === 'battery') {
    aura(c, 0, 0, 32, col + '65')
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3)
      shape(c, '#476489', [-8, 8], [-4, 19], [4, 19], [8, 8])
      line(c, -3, 18, 3, 18, col, 3)
      line(c, 0, 12, 0, 6, '#a2aec3', 3)
    }
    disc(c, 0, 0, 11, '#132546', '#93b3d5', 2)
    shape(c, col, [-6, -5], [0, -7], [6, -5], [5, 3], [0, 8], [-5, 3])
  }
  if (built && site.kind !== 'battery') panel(c, col)
  c.restore()
}
// A faceted hull floats above its footprint. The two engine plumes and
// the keel remain readable against the planet and the nebula at map scale.
function shipToken(c, x, y, r, f, p, focused, attackable, target, facing) {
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
  if (f.spent) c.globalAlpha = 0.72
  if (f.kind === 'hexeract') {
    aura(c, 0, 0, 36, '#982fffcc')
    // Three projections of a folded hull around a bright central core.
    for (let i = 0; i < 3; i++) {
      c.rotate(tau / 3)
      shape(c, '#49329d', [0, -7], [24, 0], [0, 7], [-8, 0])
      shape(c, '#b895ff', [0, -7], [24, 0], [-8, 0])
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
    for (const d of [-1, 1]) {
      shape(c, side + 'a0', [-10, 4 * d], [-36, 10 * d], [-12, 12 * d])
      shape(c, dark, [17, 0], [-17, 14 * d], [-8, 0])
      shape(c, '#ffc360', [17, 0], [-13, 10 * d], [-6, 0])
      line(c, -10, 9 * d, -5, 3 * d, '#fff7bb', 2)
    }
    shape(c, '#d6efff', [-8, -4], [21, 0], [-8, 4])
    disc(c, 0, 0, 3.5, dark, side, 1)
  } else {
    shape(c, '#040e20d9', [-20, -13], [24, 2], [-16, 14], [-10, 4])
    for (const sign of [-1, 1]) {
      c.save()
      c.scale(1, sign)
      const trail = f.spent ? 20 : 33
      shape(c, side + '6f', [-11, 3], [-trail, 7], [-12, 9])
      shape(c, '#dcffff', [-11, 5], [-trail + 6, 7], [-11, 8])
      shape(c, dark, [-18, 13], [-8, 1], [12, 0], [2, 6])
      shape(c, color, [-18, 11], [-9, 1], [13, 0], [-4, 6])
      shape(c, '#a6e5ff', [-17, 10], [-10, 3], [1, 3])
      line(c, -13, 6, -16, 10, side, 2)
      c.restore()
    }
    shape(c, '#35507a', [-12, 4], [-9, -6], [23, 0], [-4, 7])
    shape(c, '#e2f7ff', [-14, -1], [-7, -7], [23, 0], [-8, 2])
    shape(c, '#88adcd', [-8, 2], [23, 0], [-5, 5])
    shape(c, dark, [11, 0], [-3, -4], [-8, 0])
    line(c, -5, -1, 3, -1, side, 1.8)
  }
  c.restore()
  if (f.max) {
    line(c, -r * 0.64, r * 0.81, r * 0.64, r * 0.81, '#071129', 4)
    line(c, -r * 0.64, r * 0.81, r * ((1.28 * f.hp) / f.max - 0.64), r * 0.81, f.hp < 8 ? danger : side, 2)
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
const hullSize = (v) => Math.max(7, Math.min(28, 13 * v.k))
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
    singularity(c, sx, sy, size * 0.78)
    label(c, sx, sy + 69 * size, s.stars[starId].name, '#ffdaba', 12)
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
      const id = sectorAt(v, map, v.pointer.x, v.pointer.y)?.id
      if (previous.has(id)) {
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
  if (!hole) starCore(c, sx, sy, sunRadius * size, suns[starId % suns.length])
  for (const site of sites) {
    const [x, y] = systemPoint(v, site)
    const focus = site.id === siteId
    const solar = site.kind === 'solar'
    const r = (solar ? sunRadius : site.kind === 'relic' ? 19 : site.kind === 'mine' ? 18 : 16) * size
    siteArt(c, site, x, y, r, focus, sx, sy)
    if (solar && site.owner != null) {
      c.save()
      c.translate(x, y)
      c.setLineDash([r * 0.32, 3])
      for (const a of [-0.55, 1.1]) {
        c.rotate(a)
        ellipse(c, 1.4 * r, r * 0.39, 0, tau, '#81e7ff', 2.8 * size)
      }
      c.restore()
    }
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
      r,
      name,
      color,
      font: Math.max(10, Math.min(13, 12 * size)),
      order: 'site:' + site.id,
    })
  }
  for (const body of bodies) {
    const w = s.worlds[body.id],
      [x, y] = systemPoint(v, body)
    const cities = w.tiles.filter((t) => t.seen && t.city && !t.city.offline)
    const focused = body.id === planetId && siteId == null
    const radius = size * (w.id % 2 ? 17 : 19)
    worldGlobe(
      c,
      w,
      x,
      y,
      radius,
      focused,
      cities.some((t) => t.city.sentries),
      cities.some((t) => t.city.lances),
      sx,
      sy,
    )
    const mine = planetMineOwner(s, w)
    if (mine != null) {
      c.save()
      c.translate(x + radius * 0.3, y - radius * 0.4)
      c.scale(size, size)
      panel(c, mine ? danger : ready)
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
  for (const f of fleets) {
    if (v.moving?.has(f.id)) continue
    const [x, y] = systemPoint(v, pointForFleet(f))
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
    )
    if (v.jumpPicker) c.restore()
  }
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
export function pickSystem(s, v, starId, shipId, x, y) {
  const map = orbitalMap(s, starId),
    fleets = fleetAt(s, starId)
  const active = fleets.find((f) => !f.owner && f.id === shipId)
  const node = sectorAt(v, map, x, y)
  let closest = null
  function consider(n, r, order) {
    const [u, w] = systemPoint(v, n)
    const d = Math.hypot(u - x, w - y)
    if (d <= r && (!closest || d < closest.d)) closest = { d, order }
  }
  const size = Math.max(0.55, Math.min(1.65, v.k))
  for (const f of fleets)
    consider(map.nodes[f.node], Math.max(15, hullSize(v) * 1.1), (f.owner ? 'contact:' : 'fleet:') + f.id)
  if (v.jumpPicker) return closest?.order ?? ''
  for (const body of map.planets) consider(body, Math.max(16, 20 * size), 'planet:' + body.id + ':map')
  for (const site of orbitSites(s, starId))
    consider(site, Math.max(15, (site.id ? 18 : sunRadius) * size), 'site:' + site.id)
  if (closest && closest.d < Math.min(9, 10 * v.k)) return closest.order
  const canFly = active && node && orbitMoves(s, human(s), active).includes(node)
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
const siteIcon = { solar: 'sun', battery: 'shield', mine: 'peak', belt: 'gear', relic: 'portal' }
function orbitCard(button, glyph, name, tag, detail, actions, focus = false) {
  return `<section class="orders orbitOrders" aria-label="${name}">
    <div class="headerInfo">
      ${focus ? button('focusFleet', icon('aim', 22), 'round focusFleet', false, 'Zoom to fleet or fit system') : '<span class="orbitSymbol">' + icon(glyph, 26) + '</span>'}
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
  return orbitCard(button, siteIcon[kind], site.name, status, details[kind], order)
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
      'fleet',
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
    return orbitCard(button, 'planet', w.name, body.period + ' turn orbit', detail, actions)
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
    'fleet',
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
