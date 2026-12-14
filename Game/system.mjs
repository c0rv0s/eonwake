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
  orbitDistance,
  canLand,
  canStrike,
  canDuel,
  canResupply,
  canInstallDefense,
  defensePrice,
  defenseRange,
  canFire,
  fleetPrice,
  fleetAt,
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
const suns = ['#ff9a3e', '#55caff', '#ff584f', '#cd71ff', '#ffd862']
const spheres = [
  ['#195bc1', '#61e1f4', '#1d9993', '#b1ed74'],
  ['#b04555', '#ffc67e', '#77334d', '#ff9150'],
  ['#4839a5', '#c2abff', '#694aa0', '#fb99dc'],
  ['#2a82ce', '#cffdfe', '#74d6e6', '#eefaff'],
  ['#356058', '#8cf8c0', '#2d8978', '#d4d863'],
]

export function systemView(width, height) {
  // Reserve space for the largest order card even when nothing is selected.
  // Opening a card should never shift a planet out from under the pointer.
  const short = height <= 500
  const top = height <= 600 || width <= 810 ? 65 : 95
  const foot = short ? 90 : width < 601 ? 143 : 151
  const w = width - 16,
    h = Math.max(120, height - top - foot)
  const portrait = h > w
  const wide = (portrait ? h : w) / 790,
    high = (portrait ? w : h) / 466
  const k = Math.min(wide, high)
  // Spread orbits into unused space without stretching the objects or labels.
  return {
    width,
    height,
    x: width / 2,
    y: top + h / 2,
    k,
    base: k,
    portrait,
    sx: Math.min(1.42, (portrait ? high : wide) / k),
    sy: Math.min(1.42, (portrait ? wide : high) / k),
    dest: new Set(),
    victims: new Set(),
  }
}
export function systemPoint(v, n) {
  const dx = n.x - 400,
    dy = n.y - 250
  return [v.x + (v.portrait ? dy : dx) * v.k * v.sx, v.y + (v.portrait ? dx : dy) * v.k * v.sy]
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
  c.drawImage(dust.el, 0, 0, v.width, v.height)
  const rng = random(3184 + seed)
  for (let i = 0; i < 260; i++) {
    const x = rng() * v.width,
      y = rng() * v.height
    if (i % 11 === 0) aura(c, x, y, 6, i % 2 ? '#9fedffab' : '#ffe3b38d')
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
function orbitalTracks(c, v, map, sites, seed) {
  c.save()
  c.translate(v.x, v.y)
  const k = v.k,
    rng = random(seed * 143 + 982)
  c.scale(v.sx, v.sy)
  if (v.portrait) c.transform(0, 1, 1, 0, 0, 0)
  for (const body of [sites.find((s) => s.kind === 'mine'), ...map.planets]) {
    if (!body) continue
    const radius = Math.hypot(body.x - 400, (body.y - 250) * 1.55) * k
    ellipse(c, radius, radius / 1.55, 0, tau, '#78dbdf40', 0.94)
  }
  for (const r of [106, 446]) ellipse(c, r * k, r * k * 0.646, 0, tau, '#69b2be2b', 0.85)
  // Small flecks and larger faceted boulders share one tilted orbital belt.
  const tones = ['#cfbea4b0', '#ffc87f83', '#c9c2b389', '#aeb6c274', '#fff2c8ce']
  for (let i = 0; i < 760; i++) {
    const angle = rng() * tau
    const j = (rng() + rng() + rng() - 1.5) * 33
    const x = Math.cos(angle) * (365 + j) * k,
      y = Math.sin(angle) * (243 + j) * k
    const r = Math.max(0.35, (0.35 + Math.pow(rng(), 5) * 2.4) * Math.min(1.35, k))
    if (i % 18 === 0) {
      shape(c, '#b5aa92bf', [x - r * 2, y], [x, y - r], [x + r, y + r * 1.5], [x - r, y + r])
      shape(c, '#615548', [x - r, y + r], [x + r, y + r * 1.5], [x + r * 2, y], [x, y - r])
    } else {
      c.fillStyle = tones[i % tones.length]
      c.fillRect(x, y, r * 1.18, r)
    }
  }
  c.restore()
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
function shipToken(c, x, y, r, f, p, focused, attackable, target, facing) {
  const side = f.owner ? danger : ready
  const { color, dark } = faction(p)
  c.save()
  c.translate(x, y)
  if (focused || target) aura(c, 0, 0, r * 2, focused ? '#ffdb75a9' : '#ff514b97')
  if (attackable) {
    c.setLineDash([r * 0.45, r * 0.25])
    disc(c, 0, 0, r + 3, null, danger, 2)
    c.setLineDash([])
  }
  disc(c, 0, 0, r * 0.96, '#09112a', focused ? gold : side, focused ? 2.8 : 1.6)
  c.save()
  c.rotate(facing)
  c.scale(r / 22, r / 22)
  if (f.spent) c.globalAlpha = 0.68
  shape(c, '#88f5ff', [-12, -5], [-19, 0], [-12, 5])
  shape(c, dark, [16, 0], [-10, -14], [-6, -4], [-15, 0], [-6, 4], [-10, 14])
  shape(c, color, [17, 0], [-10, -14], [-3, -1])
  shape(c, color, [17, 0], [-6, 4], [-10, 14])
  shape(c, '#c5eeff', [-13, 0], [-7, -6], [17, 0], [-7, 6])
  shape(c, '#4f77a1', [-7, 6], [17, 0], [-9, 0])
  shape(c, '#122c53', [7, 0], [0, -3], [-5, 0], [0, 2])
  c.restore()
  line(c, -r * 0.68, r + 3, r * 0.68, r + 3, '#070e22', 4)
  line(c, -r * 0.68, r + 3, -r * 0.68 + (r * 1.36 * f.hp) / f.max, r + 3, f.hp < 8 ? danger : side, 2.6)
  if (f.cargo) disc(c, r * 0.7, -r * 0.73, Math.max(3, r * 0.18), gold, '#342338', 1)
  c.restore()
}
export function paintFlight(c, s, v, f, x, y) {
  const size = Math.max(12, 21 * Math.min(1.28, Math.max(0.39, v.k)))
  shipToken(
    c,
    x,
    y,
    size,
    f,
    s.players[f.owner],
    false,
    false,
    false,
    (v.portrait ? Math.PI / 2 : 0) + (f.owner ? Math.PI : 0) - 0.3,
  )
}
// Keep names clear of fleets and touchable destinations. The rendered
// rectangles double as hit regions even when the orbits rotate on a phone.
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

export function paintSystem(c, s, v, starId, shipId, planetId, enemyId, siteId = null) {
  const map = orbitalMap(s, starId),
    p = human(s)
  const fleets = fleetAt(s, starId)
  const active = fleets.find((f) => !f.owner && f.id === shipId)
  const reachable = new Set(active ? orbitMoves(s, p, active).map((n) => n.id) : [])
  const points = map.nodes.map((n) => systemPoint(v, n))
  const [sx, sy] = systemPoint(v, map.sun)
  const scale = v.k
  const sun = suns[starId % suns.length]
  const size = Math.min(1.28, Math.max(0.39, scale))
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const sites = orbitSites(s, starId)
  skyDust(c, v, starId)
  const blackHole = s.stars[starId].kind === 'blackhole'
  if (blackHole) {
    singularity(c, sx, sy, size)
    label(c, sx, sy + 87 * size, s.stars[starId].name, '#ffdaba', 12)
  } else orbitalTracks(c, v, map, sites, starId)
  const localDefense = new Map(),
    hostileArrays = []
  for (const body of map.planets) {
    const [x, y] = systemPoint(v, body)
    const w = s.worlds[body.id]
    const towers = w.tiles.filter((t) => t.seen && t.city && !t.city.offline)
    const enemy = towers.some((t) => t.city.owner && !atPeace(p, t.city.owner) && t.city.sentries)
    const own = towers.some((t) => !t.city.owner && !atPeace(p, t.city.owner) && t.city.sentries)
    const sentries = enemy || own,
      lances = towers.some((t) => t.city.lances)
    if (towers.some((t) => t.city.owner && !atPeace(p, t.city.owner) && t.city.lances)) hostileArrays.push(w)
    localDefense.set(body.id, { sentries, lances, enemy })
    aura(c, x, y, 194 * scale, (w.id % 2 ? '#503074' : '#1a6374') + '95')
    if (sentries && active) {
      c.setLineDash([4, 5])
      c.save()
      c.translate(x, y)
      c.scale(v.sx, v.sy)
      disc(
        c,
        0,
        0,
        (body.radius + 15) * scale,
        enemy ? '#f570570d' : '#34f0c817',
        enemy ? '#ff74648b' : '#43edcf7e',
        1.2,
      )
      c.restore()
      c.setLineDash([])
    }
  }
  // Move targets are drawn above the map. Connections remain in the
  // movement graph so routes never obscure objects or their labels.
  if (!blackHole) starCore(c, sx, sy, 34 * size, sun)
  const names = [],
    obstacles = []
  for (const site of sites) {
    const [x, y] = systemPoint(v, site)
    const focus = site.id === siteId
    const solar = site.kind === 'solar'
    const r = (solar ? 34 : site.kind === 'relic' ? 21 : site.kind === 'mine' ? 23 : 18) * size
    siteArt(c, site, x, y, r, focus, sx, sy)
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
    if (focus || scale >= 0.46 || solar)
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
  for (const body of map.planets) {
    const w = s.worlds[body.id],
      [x, y] = systemPoint(v, body)
    const { sentries, lances } = localDefense.get(body.id)
    const focused = body.id === planetId && siteId == null
    const radius = size * ((body.radius ?? 106) / 106) * (w.id % 2 ? 30 : 35)
    worldGlobe(c, w, x, y, radius, focused, sentries, lances, sx, sy)
    const mine = planetMineOwner(s, w)
    if (mine != null) {
      c.save()
      c.translate(x + radius * 0.3, y - radius * 0.4)
      c.scale(size, size)
      panel(c, mine ? danger : ready)
      c.restore()
    }
    obstacles.push({ x, y, r: radius })
    names.unshift({
      x,
      y,
      r: radius,
      name: w.name,
      color: focused ? gold : '#def2ff',
      font: Math.max(10, Math.min(15, 14 * size)),
      order: 'planet:' + body.id + ':map',
    })
  }
  for (const n of map.nodes) {
    const [x, y] = points[n.id]
    if (!reachable.has(n.id)) continue
    const risky =
      localDefense.get(n.world)?.enemy ||
      hostileArrays.some((w) => defenseRange(s, w, { star: starId, node: n.id }, 'lances'))
    obstacles.push({ x, y, r: 12 * size })
    aura(c, x, y, 22 * size, risky ? '#ff856cad' : '#58ffdcc7')
    disc(c, x, y, 11 * size, '#112541', risky ? danger : ready, 1.7)
    disc(c, x, y, 5.1 * size, risky ? '#ffa070' : '#a1fff0')
  }
  for (const f of fleets) {
    if (v.moving?.has(f.id)) continue
    const [x, y] = points[f.node]
    obstacles.push({ x, y, r: Math.max(12, 21 * size) + 3 })
    const attackable = !!(active && f.owner && canDuel(s, p, active, f))
    shipToken(
      c,
      x,
      y,
      Math.max(12, 21 * size),
      f,
      s.players[f.owner],
      f === active,
      attackable,
      enemyId === f.id,
      (v.portrait ? Math.PI / 2 : 0) + (f.owner ? Math.PI : 0) - 0.3,
    )
  }
  placeNames(c, v, names, obstacles)
  c.restore()
}
export function pickSystem(s, v, starId, shipId, x, y) {
  const map = orbitalMap(s, starId),
    fleets = fleetAt(s, starId)
  const active = fleets.find((f) => !f.owner && f.id === shipId)
  const allowed = active ? orbitMoves(s, human(s), active) : []
  const dist = (n) => {
    const [u, w] = systemPoint(v, n)
    return Math.hypot(u - x, w - y)
  }
  const sites = orbitSites(s, starId)
  const size = Math.min(1.28, Math.max(0.39, v.k))
  const best = (list) => list.reduce((a, n) => (!a || dist(n) < dist(a) ? n : a), null)
  const site = best(sites),
    node = best(map.nodes)
  const body = best(map.planets)
  const object = best([body, site].filter(Boolean))
  if (!node) return ''
  if (dist(node) <= Math.max(17, 22 * size) && (!object || dist(node) < dist(object))) {
    const piece = fleets.find((f) => f.node === node.id)
    if (piece) return (piece.owner ? 'contact:' : 'fleet:') + piece.id
    if (allowed.some((n) => n.id === node.id)) return 'fly:' + node.id
  }
  const labelHit = v.labels?.find((q) => Math.abs(q.x - x) < q.half && Math.abs(q.y - y) < 8)
  if (labelHit) return labelHit.order
  if (site && object === site && dist(site) <= Math.max(19, (site.kind === 'solar' ? 42 : 31) * size))
    return 'site:' + site.id
  if (body && body === object && dist(body) <= Math.max(20, 46 * size)) return 'planet:' + body.id + ':map'
  const hit = node
  if (dist(hit) > Math.max(22, Math.min(37, 36 * v.k))) return ''
  const f = fleets.find((f) => f.node === hit.id)
  if (f) return (f.owner ? 'contact:' : 'fleet:') + f.id
  if (allowed.some((n) => n.id === hit.id)) return 'fly:' + hit.id
  return ''
}

// The objects on the map are the selectors. One order card replaces the
// bottom dock. Only an explicit planet selection shows surface actions.
function fleetName(s, f) {
  return faction(s.players[f.owner]).name + ' #' + f.id
}
const siteIcon = { solar: 'sun', battery: 'shield', mine: 'peak', belt: 'gear', relic: 'portal' }
function orbitCard(button, glyph, name, tag, detail, actions) {
  return `<section class="orders orbitOrders" aria-label="${name}">
    <div class="headerInfo">
      <span class="orbitSymbol">${icon(glyph, 26)}</span>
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
    solar: '+1 flight range in this system',
    battery: '−8 HP to incoming enemy fleets',
    mine: 'Barren planet · +3 crowns per turn',
    belt: '+10 HP · −8 crowns on the next launch',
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
      // Advance only to a reachable slot, and never spend a move when the
      // fleet is already within working range. No destination line needed.
      let approach
      if (block && f && (extract || owner != null)) {
        const distance = orbitalMap(s, id).distances[site.node]
        let best = distance[f.node]
        if (best > (kind === 'belt' ? 1 : 0))
          for (const n of orbitMoves(s, p, f)) {
            if (distance[n.id] < best) {
              approach = n
              best = distance[n.id]
            }
          }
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
      enemy.hp + '/' + enemy.max + ' HP · ' + shipPower(s.players[enemy.owner]) + ' ATK',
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
    if (known) actions += button('visit:' + w.id, icon('eye', 16) + 'Surface')
    if (!has(p, 'orbit')) actions += button('tech:orbit', icon('research', 17) + 'Spaceflight', 'cyan')
    else if (own.length) {
      const free = map.nodes.some((n) => n.world === w.id && !here.some((q) => q.node === n.id))
      const cost = fleetPrice(p, s, id)
      if (stripDiscount(s, p, id)) detail += ' · −8 launch cost'
      actions += button(
        'launch:' + id + ':' + w.id,
        icon('fleet', 16) + (free ? 'Launch ' + price(cost) : 'Orbit full'),
        'cyan',
        !free || !own.some((t) => !t.city.offline) || p.gold < cost,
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
      if (owner != null) detail += ' · ' + faction(s.players[owner]).name + ' mine +3'
      else
        actions += button(
          'worldMine:' + w.id,
          icon('peak', 16) + 'Mine ' + price(12),
          'mint',
          !!blocked,
          blocked || 'Mine for 3 crowns per turn',
        )
    }
    return orbitCard(button, 'planet', w.name, '', detail, actions)
  }
  if (!f) return ''
  const adjacent = s.worlds[map.nodes[f.node].world]
  const info = f.spent
    ? 'Resting'
    : f.moved
      ? 'One action left'
      : orbitMoves(s, p, f).length
        ? orbitSpeed(s, p, id) + ' links'
        : 'Blocked'
  const stat = (key, n) => '<span>' + icon(key, 15) + n + '</span>'
  const stats =
    stat('heart', f.hp + '/' + f.max) +
    stat('attack', shipPower(p)) +
    stat('rocket', f.cargo ? '1 troop' : 'Empty')
  if (!f.spent) {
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
        icon('burst', 16) + 'Strike',
        'warn',
        false,
        'Strike ' + adjacent.name,
      )
    if (!f.cargo)
      actions += button(
        'supply',
        icon('fleet', 17) + 'Load troop ' + price(8),
        'cyan',
        !canResupply(s, p, f, adjacent),
      )
  }
  return orbitCard(
    button,
    'fleet',
    'Fleet ' + f.id,
    info,
    '<span class="unitStats">' + stats + '</span>',
    actions,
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
    ${detail('sentries', 'Orbital drones', 'Automatically deal 4 damage to a hostile ship in this planet’s ring each turn.')}
    ${detail('lances', 'Sky lances', 'Choose one hostile fleet each turn. Deal 8 damage in this planet’s ring or one link beyond it.')}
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
