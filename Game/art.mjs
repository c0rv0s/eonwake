// Orthographic diorama. Geometry is drawn back to front in local world units.
// A tile is 100 units wide. The camera foreshortens north/south by 0.64.
import {
  random,
  around,
  at,
  heading,
  distance,
  controlled,
  starOwner,
  faction,
  human,
  visibleUnitAt,
  canSeeUnit,
  influence,
  has,
  range,
  attackValue,
  defenseBonus,
  fleetAt,
  capacity,
  developmentHint,
  awaitingMove,
  canPromote,
  occupation,
} from './engine.mjs'
import { skyDust, starCore, suns, singularity } from './cosmos.mjs'
import { isCoast, workLevel } from './economy.mjs'
import { monuments } from './monuments.mjs'
import { miniature } from './miniatures.mjs'
import { tribes, boats, airborne, troops } from './content.mjs'
let c
const tau = 2 * Math.PI
const halfWidth = 50
export const step = 32
export const surfaceTilt = step / halfWidth
export const pos = (t) => [(t.q - t.r) * halfWidth, (t.q + t.r) * step]
const corners = [
  [0, -step],
  [halfWidth, 0],
  [0, step],
  [-halfWidth, 0],
]
const dark = '#142740'
// Ground, woodland, light and dark foliage, accent, fruit, mountain.
const palettes = [
  ['#b1df43', '#93c738', '#4eaa23', '#136d36', '#ff9626', '#f55132', '#777380'],
  ['#ef996e', '#d17361', '#f76b47', '#a42c37', '#ffd684', '#c13742', '#a04951'],
  ['#8282b5', '#625497', '#ffee5b', '#4d2e9d', '#e29aff', '#a570ff', '#504365'],
  ['#62c84c', '#31994d', '#07813a', '#07523e', '#d6ec49', '#f68f13', '#667e69'],
  ['#d2accf', '#b08db1', '#72eeed', '#434293', '#b9ffe8', '#28e8dc', '#777296'],
  ['#ffda69', '#e8bd51', '#3dbe5e', '#00815b', '#fff3a2', '#ef4827', '#ba7839'],
  ['#795048', '#573c41', '#fb6433', '#993222', '#ffcf3e', '#ff6832', '#50363d'],
  ['#c496e8', '#aa79c2', '#f89cd2', '#902b91', '#ffdae5', '#ff69be', '#7b5188'],
  ['#f1fafb', '#d4e8ef', '#75b3aa', '#24716e', '#91c4d8', '#527c94', '#63839d'],
  ['#e7bb47', '#c39a3c', '#9fad28', '#598125', '#ff782a', '#bc4e25', '#b26d36'],
]
const tones = new Map()
function localPalette(zone) {
  if (tones.has(zone)) return tones.get(zone)
  const base = palettes[Math.floor(zone / 10)]
  let value = base.map((v, i) =>
    tint(v, [0, 9, -6, -17, 15, -10, 3, 20, -22, 6][zone % 10] + (i === 4 ? 3 : 0)),
  )
  tones.set(zone, value)
  return value
}
const landHeight = 11
const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]]

export function borderGeometry(visible, w, dom) {
  const groups = new Map()
  const seats = w.tiles.filter((v) => v.city)
  for (const t of visible) {
    const own = dom[t.i]
    if (!own || !t.seen) continue
    let g = groups.get(own.owner)
    if (!g) {
      g = { own, tiles: [], vertices: new Map(), edges: [] }
      groups.set(own.owner, g)
    }
    const [x, y] = pos(t)
    g.tiles.push([x, y - landHeight])
    function joint([a, b]) {
      const key = x + a + ',' + (y + b)
      if (!g.vertices.has(key)) g.vertices.set(key, { x: x + a, y: y + b - landHeight, n: 0 })
      const v = g.vertices.get(key)
      v.n++
      return v
    }
    for (const [i, [dq, dr]] of sides.entries()) {
      const adj = at(w, t.q + dq, t.r + dr)
      // Check continuity across fog without revealing the neighboring tribe.
      const other = adj?.seen ? dom[adj.i] : null
      if (adj && (other?.owner ?? influence(w, adj, seats)?.city.owner) === own.owner) continue
      g.edges.push([joint(corners[i]), joint(corners[(i + 1) % 4])])
    }
  }
  return groups
}

function borderPath(tiles) {
  c.beginPath()
  for (const [x, y] of tiles) {
    c.moveTo(x, y - step)
    c.lineTo(x + halfWidth, y)
    c.lineTo(x, y + step)
    c.lineTo(x - halfWidth, y)
    c.closePath()
  }
}

function borderStroke(edges, ink, width, fadeInward = false) {
  function stroke() {
    // Build a smooth falloff without stacking extra color at the corners.
    if (fadeInward) {
      for (let i = 8; i > 0; i--) {
        c.globalAlpha = 1 / (i + 1)
        c.lineWidth = width + i * 1.45
        c.stroke()
      }
      c.globalAlpha = 1
    }
    c.lineWidth = width
    c.stroke()
  }
  c.beginPath()
  for (const [a, b] of edges) {
    if (a.n === 1 || b.n === 1) continue
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
  }
  c.strokeStyle = ink
  stroke()
  // Taper open ends at the fog line.
  for (const [a, b] of edges) {
    if (a.n !== 1 && b.n !== 1) continue
    const fade = c.createLinearGradient(a.x, a.y, b.x, b.y)
    fade.addColorStop(0, a.n === 1 ? ink + '00' : ink)
    fade.addColorStop(0.32, ink)
    fade.addColorStop(0.68, ink)
    fade.addColorStop(1, b.n === 1 ? ink + '00' : ink)
    c.beginPath()
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    c.strokeStyle = fade
    stroke()
  }
}

function drawBorders(visible, w, dom, territory, seat, { plan, k }) {
  const groups = borderGeometry(visible, w, dom)
  const width = Math.max(1.8, Math.min(3, 1.95 / k))
  const seams = []
  for (const g of groups.values()) {
    seams.push(...g.edges)
    c.save()
    borderPath(g.tiles)
    if (plan) {
      c.fillStyle = g.own.color + '69'
      c.fill()
    }
    // Each side of a shared edge only colors its own tiles.
    c.clip()
    borderStroke(g.edges, g.own.color, width * 2, true)
    c.restore()
  }
  borderStroke(seams, '#162339', width * 0.5)
  if (seat?.seen && seat.city) {
    const selected = { owner: 'selectedCity' }
    const area = territory.map((t) => (t === seat ? selected : null))
    const focus = borderGeometry(visible, w, area).get(selected.owner)
    if (focus) borderStroke(focus.edges, '#fff13b', Math.min(4, 2.5 / k))
  }
}
function palm(x, y, s, pal) {
  group(x, y, s, () => {
    disk(1, 0, 9, 3, '#48270f57')
    line(
      [
        [-3, 0],
        [-2, -12],
        [2, -27],
      ],
      '#76432a',
      4,
    )
    line(
      [
        [-5, 0],
        [-4, -13],
        [1, -27],
      ],
      '#d99746',
      2,
    )
    for (let j of [-1, 1]) {
      poly(
        [
          [0, -26],
          [10 * j, -33],
          [19 * j, -25],
          [10 * j, -28],
        ],
        pal[3],
      )
      poly(
        [
          [1, -26],
          [10 * j, -26],
          [14 * j, -15],
          [6 * j, -21],
        ],
        pal[2],
      )
      poly(
        [
          [1, -27],
          [6 * j, -38],
          [9 * j, -37],
          [7 * j, -30],
        ],
        tint(pal[2], 18),
      )
    }
    disk(0, -24, 3, 3, '#97451a')
  })
}
function localForest(t, pal, rng) {
  let kind = Math.floor(t.zone / 10)
  if (kind === 1) {
    for (let [a, b, z] of [
      [-18, -4, 1],
      [0, -8, 1.25],
      [18, 1, 0.8],
      [-6, 8, 0.6],
    ]) {
      group(a, b, z, () => {
        box(0, 0, 6, 16, 5, '#fff2c6')
        cone(0, -14, 13, 13, pal[3])
        poly(
          [
            [-13, -17],
            [0, -27],
            [0, -14],
          ],
          pal[2],
        )
        disk(-4, -19, 2, 1.5, '#fff7cb')
        disk(5, -18, 2, 1.5, '#fff7cb')
      })
    }
  } else if ([2, 4, 6].includes(kind)) {
    for (let [a, b, z] of [
      [-19, 0, 1.24],
      [2, -4, 1.88],
      [15, 4, 1.34],
      [-7, 5, 0.82],
    ])
      crystal(a, b, z * (0.88 + 0.28 * rng()), a === 2 ? pal[4] : pal[2])
  } else if (kind === 5) {
    palm(-17, 2, 0.83, pal)
    palm(4, -6, 1.14, pal)
    palm(17, 6, 0.79, pal)
  } else {
    for (let [u, v] of [
      [-17, -6],
      [4, -11],
      [20, -2],
      [-6, 0],
      [-21, 8],
      [12, 10],
    ]) {
      if (t.res && v > 5 && u > 0) continue
      let color = rng() < 0.2 ? pal[4] : rng() < 0.44 ? pal[2] : pal[3]
      if (kind === 8) {
        pine(u, v, 0.7 + rng() * 0.52, pal[3])
        cone(u, v - 24, 7, 12, '#faffff')
      } else if (kind === 9) {
        if (v > 4) continue
        box(u, v, 3, 18, 5, '#894126')
        facet(u, v - 18, 14, 6, color, 6)
      } else if (kind === 0 || (kind === 3 && rng() < 0.42)) pine(u, v, 0.65 + rng() * 0.51, color)
      else broad(u, v, 0.78 + rng() * 0.42, color)
    }
  }
}
const cache = new Map()
function tint(col, k = 0) {
  if (!k) return col
  let key = col + ':' + Math.round(k)
  if (cache.has(key)) return cache.get(key)
  let val = parseInt(col.slice(1), 16),
    m = (n) => Math.max(0, Math.min(255, Math.round((n & 255) + k)))
  let out = '#' + [val >> 16, val >> 8, val].map((n) => m(n).toString(16).padStart(2, '0')).join('')
  if (cache.size < 4000) cache.set(key, out)
  return out
}
function path(pts, closed = true) {
  c.beginPath()
  for (let i = 0; i < pts.length; i++) c[i ? 'lineTo' : 'moveTo'](pts[i][0], pts[i][1])
  if (closed) c.closePath()
}
function poly(pts, col, stroke, line = 0.6) {
  path(pts)
  if (col) {
    c.fillStyle = col
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = line
    c.stroke()
  }
}
function line(pts, col, width = 1) {
  path(pts, false)
  c.strokeStyle = col
  c.lineWidth = width
  c.stroke()
}
function disk(x, y, rx, ry, col, stroke, width = 1) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, tau)
  if (col) {
    c.fillStyle = col
    c.fill()
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke()
  }
}
function group(x, y, s, fn) {
  c.save()
  c.translate(x, y)
  c.scale(s, s)
  fn()
  c.restore()
}
function facet(x, y, w, h, col, sides = 6, offset = 0.25) {
  let pts = []
  for (let i = 0; i < sides; i++)
    pts.push([x + Math.cos((i * tau) / sides + offset) * w, y + Math.sin((i * tau) / sides + offset) * h])
  poly(pts, col)
  for (let i = 0; i < sides; i++)
    poly(
      [pts[i], pts[(i + 1) % sides], [x - 0.23 * w, y - 0.21 * h]],
      tint(col, Math.round(-Math.cos(((i + 0.5) * tau) / sides + offset - 1) * 25)),
    )
}
function box(x, y, w, h, z, col, top) {
  let l = [x - w * 0.54, y - z * 0.38],
    b = [x - w * 0.04, y],
    r = [x + w * 0.54, y - z * 0.48],
    a = [x + w * 0.04, y - z * 0.86]
  let up = ([u, v]) => [u, v - h]
  poly([l, b, up(b), up(l)], col)
  poly([b, r, up(r), up(b)], tint(col, -31))
  poly([up(l), up(b), up(r), up(a)], top || tint(col, 22))
}
function cone(x, y, w, h, col, lean = 0) {
  let a = [x + lean, y - h],
    l = [x - w, y - w * 0.28],
    m = [x - w * 0.31, y + w * 0.15],
    n = [x + w * 0.48, y],
    r = [x + w, y - w * 0.38]
  poly([l, a, r, n, m], col)
  poly([l, a, m], tint(col, 25))
  poly([n, a, r], tint(col, -33))
  poly([a, m, n], col)
}
function pine(x, y, s, col) {
  group(x, y, s, () => {
    disk(3, -1, 10, 3.7, '#24513752')
    box(0, 0, 4, 12, 3, '#905f46')
    cone(0, -7, 12, 23, tint(col, -9))
    cone(0, -16, 9.4, 19, col)
    cone(0, -24, 6.3, 16, tint(col, 18))
  })
}
function broad(x, y, s, col) {
  group(x, y, s, () => {
    disk(4, 0, 12, 4, '#25493755')
    box(0, 1, 4, 17, 4, '#865145')
    facet(0, -18, 13, 13, col, 7)
    facet(-6, -15, 7, 7, tint(col, 10))
    facet(6, -21, 7, 8, tint(col, -6))
  })
}
function rock(x, y, s, col = '#a2a7a4') {
  group(x, y, s, () => {
    disk(2, 1, 6, 2.5, '#31495044')
    facet(0, -2, 6, 4, col, 5)
  })
}
function mountain(x, y, s, stone = '#85879c') {
  group(x, y, s, () => {
    let l = [-32, -4],
      p = [-6, -53],
      r = [33, -5],
      b = [-9, 10],
      m = [13, 8]
    poly([l, p, r, m, b], stone)
    poly([l, p, b], tint(stone, 34))
    poly([m, p, r], tint(stone, -32))
    poly([l, [-15, -15], b], tint(stone, 17))
    poly([b, [0, -9], m], tint(stone, -15))
    poly([r, [12, -24], m], tint(stone, -45))
    poly([[-18, -30], p, [12, -31], [6, -33], [3, -27], [-4, -34], [-8, -26], [-12, -32]], '#f8faff')
    poly(
      [
        [-6, -53],
        [12, -31],
        [6, -33],
        [3, -27],
        [-4, -34],
      ],
      '#bcd9ed',
    )
    poly(
      [
        [-6, -53],
        [-4, -34],
        [-8, -26],
      ],
      '#dce8ff',
    )
  })
}
function crystal(x, y, s, col) {
  group(x, y, s, () => {
    poly(
      [
        [-5, -4],
        [-4, -15],
        [0, -20],
        [5, -14],
        [5, -5],
        [0, 0],
      ],
      col,
    )
    poly(
      [
        [-4, -15],
        [0, -20],
        [0, -11],
        [-1, 0],
        [-5, -4],
      ],
      tint(col, 35),
    )
    poly(
      [
        [0, -20],
        [0, -11],
        [5, -14],
      ],
      '#e1fcff',
    )
    poly(
      [
        [0, -11],
        [5, -14],
        [5, -5],
        [0, 0],
      ],
      tint(col, -30),
    )
  })
}
function flag(x, y, s, col) {
  group(x, y, s, () => {
    line(
      [
        [0, 1],
        [0, -30],
      ],
      '#653e33',
      1.7,
    )
    poly(
      [
        [0, -29],
        [10, -28],
        [20, -25],
        [15, -21],
        [18, -17],
        [8, -20],
        [0, -19],
      ],
      col,
    )
    poly(
      [
        [8, -28],
        [8, -20],
        [13, -19],
        [12, -28],
      ],
      tint(col, -14),
    )
    poly(
      [
        [2, -28],
        [7, -24],
        [2, -21],
      ],
      '#fff3aa',
    )
    disk(0, -30, 1.8, 1.8, '#ffe08b')
  })
}
function house(x, y, s, col, roof, high = false) {
  group(x, y, s, () => {
    let z = high ? 26 : 13
    box(0, 0, 20, z, 13, col)
    box(0, -z + 2, 22, 2, 14, '#cba46d')
    if (high) cone(0, -z - 3, 12, 25, roof)
    else {
      poly(
        [
          [-12, -z - 4],
          [0, -z - 11],
          [12, -z - 6],
          [0, -z + 1],
        ],
        tint(roof, -15),
      )
      poly(
        [
          [-12, -z - 4],
          [-3, -z - 14],
          [0, -z + 1],
        ],
        tint(roof, 28),
      )
      poly(
        [
          [-3, -z - 14],
          [6, -z - 19],
          [12, -z - 6],
          [0, -z + 1],
        ],
        roof,
      )
      poly(
        [
          [6, -z - 19],
          [12, -z - 6],
          [5, -z - 3],
        ],
        tint(roof, -18),
      )
    }
    poly(
      [
        [-7, -2],
        [-7, -9],
        [-5, -11],
        [-3, -8],
        [-3, -1],
      ],
      '#665062',
    )
    if (high)
      for (let k of [-6, 4])
        line(
          [
            [k, -21],
            [k, -16],
          ],
          '#536080',
          2,
        )
    line(
      [
        [5, -10],
        [5, -7],
      ],
      '#f7bd52',
      2.6,
    )
  })
}
// Add real storeys behind the historic quarter. Width stays inside one tile.
export function citySize(level) {
  const growth = (level - 1) / (level + 7)
  return { width: 0.82 + 0.25 * growth, height: 0.82 + 0.42 * growth, rise: 96 * growth }
}
function crown(f, central) {
  const { color, dark: shade, trim } = f
  switch (f.f) {
    case 0: // Sun terraces
      for (let i = 0; i < 3; i++) box(0, 4 - i * 4, 30 - i * 6, 4, 12 - i * 2, color, trim)
      if (central) {
        disk(0, -15, 9.8, 9.8, '#ffc038', shade, 1.5)
        disk(0, -15, 5, 5, '#fff8b1')
      } else cone(0, -6, 9, 13, trim)
      break
    case 1: // Lantern caps
      disk(0, -3, 19, 6, '#ffbd68', '#873853', 2)
      poly([[-20, -4], [-13, -15], [-4, -21], [7, -20], [16, -12], [20, -4], [5, 0], [-8, -1]], color)
      poly([[-20, -4], [-13, -15], [-4, -21], [-9, -9], [-8, -1]], tint(color, 33))
      for (const [x, y] of [[-9, -10], [1, -16], [9, -7]]) disk(x, y, 3.3, 2.6, '#fff4be')
      break
    case 2: // Conductor fins
      for (const d of [-1, 1]) {
        poly([[d * 14, 4], [d * 15, -18], [d * 6, -4], [d * 6, 6]], shade)
        line([[d * 14, -17], [d * 8, -4]], '#aaffff', 2)
      }
      if (central) group(0, 24, 0.7, () => landmark(f))
      else crystal(0, 0, 1.14, color)
      break
    case 3: // Hanging grove
      for (const [x, y, r] of [[-10, -5, 9], [10, -6, 9], [0, -13, 11]]) {
        facet(x, y, r, r * 0.91, x < 0 ? '#76d54e' : x ? shade : color, 7)
        line([[x - 3, y], [x - 3, y + r + 4]], '#318941', 2.4)
      }
      break
    case 4: // Orbital observatory
      disk(0, -8, 12, 12, shade, color, 2.4)
      disk(-4, -13, 5, 3, '#c3ffff')
      if (central) group(0, -7, 1, () => {
        c.rotate(-0.37)
        disk(0, 0, 19, 5.7, null, trim, 2.6)
        disk(18, 1, 3, 3, '#fff8e4')
      })
      break
    case 5: // Fluted shell
      for (const d of [-1, 1]) {
        poly([[0, 3], [d * 17, -4], [d * 14, -14], [d * 6, -19], [0, -22]], d < 0 ? color : shade, '#eeffff', 1.5)
        line([[0, 3], [d * 8, -17]], '#ceffff', 2)
        line([[0, 3], [d * 14, -11]], '#efffff', 1.5)
      }
      disk(0, 1, 4.8, 4.8, '#fff1bd')
      break
    case 6: // Foundry stacks
      for (const x of [-8, 7]) {
        box(x, 3, 11, 15, 8, '#493346', '#ff8137')
        box(x, -9, 14, 4, 10, color, '#ffa52f')
        cone(x, -14, 5, x < 0 ? 10 : 7, '#ff6325', 2)
      }
      break
    case 7:
      cone(0, 0, 15, 15, color, -6)
      if (central) group(-4, -8, 0.47, () => landmark(f))
      else disk(-6, -15, 3, 3, '#fff1ad')
      break
    case 8:
      for (const x of [-9, 9, 0]) crystal(x, 3, x ? 0.94 : 1.44, x ? shade : color)
      break
    case 9:
      cone(0, 0, 15, 19, color)
      for (const d of [-1, 1])
        poly([[d * 5, 1], [d * 13, -4], [d * 18, -22], [d * 8, -10]], '#fff3c4', '#b76931', 1.2)
      break
  }
}
function spire(f, modern, x, base, top, size) {
  const { color, dark: shade, trim } = f
  group(x, base, size, () => {
    const h = (top + base) / size - 22
    const glass = modern ? tint(shade, -20) : '#ffe6bd'
    const ribs = modern ? '#e4f5ff' : '#bf8659'
    if (f.f === 0) {
      for (let y = 0; y > -h; y -= 12) {
        const w = 24 + 18 * (1 + y / h)
        box(0, y, w, Math.min(h + y, 12), w * 0.52, modern ? color : '#ffde96', trim)
        line([[-w / 2, y - 4 - w * 0.2], [0, y - 4], [w / 2, y - 4 - w * 0.24]], shade, 2.7)
      }
    } else if (f.f === 1 || f.f === 4) {
      box(0, 0, 15, h, 11, ribs, color)
      for (let y = -3; y > -h; y -= 14) {
        const r = (f.f === 1 ? 13 : 9) + (y > -h / 2 ? 3 : 0)
        disk(0, y, r, 7, glass)
        disk(0, y - 4, r, 5.6, color)
        disk(-5, y - 4, 3, 2.4, '#ffffff')
      }
    } else {
      box(0, 0, 24, h, 15, glass, color)
      for (let y = -5, i = 0; y > -h + 4; y -= 7, i++) {
        if (f.f === 3 && i % 2 === 0) {
          const edge = i % 4 ? -5 : 5
          box(edge, y + 3, 32, 4, 16, '#299752', '#8cdb5c')
          facet(3 * edge, y - 10, 6, 6, color)
          line([[3 * edge, y - 7], [3 * edge, y + 3]], '#207944', 2)
        } else if (f.f === 6) {
          if (i % 3 === 0) box(0, y, 31, 5, 17, shade, color)
          else for (const dx of [-7, 0, 7]) box(dx, y, 3, 5, 3, '#ffbc47')
        } else {
          for (const d of [-1, 1])
            line([[d * 3, y - 1], [d * 11, y - 4]], modern ? (i % 3 ? color : trim) : shade, modern ? 3 : 2.3)
        }
      }
      for (const d of [-1, 1]) {
        if (f.f === 2 || f.f === 8) {
          const dx = f.f === 2 ? 5 : -5
          poly([[d * 17, -4], [d * (12 + dx), -h - 10], [d * 5, -12]], d < 0 ? '#f4ffff' : color)
        } else if (f.f === 5) {
          poly([[d * 5, -5], [d * 19, -h * 0.35], [d * 16, -h * 0.73], [d * 4, -h]], d < 0 ? color : shade, '#dcffff', 2)
        } else if (f.f === 7) {
          box(d * 12, -4, 3, h - 3, 3, ribs)
        } else if (f.f === 9) {
          poly([[d * 9, -7], [d * 20, -0.78 * h], [d * 9, -0.55 * h]], '#ffebba')
        }
      }
    }
    if (f.f === 7) cone(0, -h * 0.52, 17, 11, color, 5)
    box(0, -h + 5, 28, 5, 15, color, trim)
    group(0, -h - 3, 1, () => crown(f, !x))
  })
}
const towerHeights = [
  [0.57, 0.57], [0.55, 0.74], [0.8, 0.66], [0.63, 0.75], [0.67, 0.54],
  [0.68, 0.68], [0.85, 0.54], [0.51, 0.8], [0.71, 0.78], [0.64, 0.64],
]
function skyline(t, f, age, pal, growth) {
  const level = t.city.level
  const progress = growth?.level === level ? growth.progress : 1
  const ease = progress * progress * (3 - 2 * progress)
  const stage = progress === 1 ? level : growth.from + (level - growth.from) * ease
  const { width, height, rise } = citySize(stage)
  const modern = age >= 5
  c.save()
  c.scale(width, height * (1 + 0.065 * Math.sin(progress * Math.PI)))
  disk(3, 1, 41, 19, '#1f42445c')
  if (modern) box(0, 12, 69, 7, 34, '#8499b3', '#def3fb')
  const top = (modern ? 63 : 55) + rise
  if (stage > 1 || modern) spire(f, modern, 0, -6, top, 1)
  const [left, right] = towerHeights[f.f]
  if (modern || stage > 2) spire(f, modern, -22, -2, top * left, 0.66)
  if (modern || stage > 3) spire(f, modern, 22, 1, top * right, 0.7)
  town(t, f, age, pal, Math.round(stage))
  c.restore()
}
function town(t, f, age, pal, lvl) {
  const upgrades = t.city.bonuses
  if (upgrades.includes('park')) {
    broad(-31, -8, 0.95, '#76e779')
    broad(-21, -16, 0.82, '#f292a0')
  }
  if (upgrades.includes('workshop')) {
    box(26, -8, 10, 29, 10, '#bd6446')
    box(26, -35, 12, 4, 12, '#ffd074')
  }
  const roof = f.color,
    accent = f.trim,
    shade = f.dark
  let stone = '#ffe3a7'
  // Each skyline repeats a shape from its people.
  if (age >= 5) {
    const podium = 10 + Math.min(8, lvl) * 1.6
    if ([1, 4, 5].includes(f.f)) {
      for (const [x, y, r] of [[-12, 3, 12], [11, 4, 13], [0, 10, 10]]) {
        box(x, y, r * 1.7, podium * 0.6, r, shade, accent)
        disk(x, y - podium * 0.6 - 5, r, r * 0.75, roof, '#e0ffff', 1.8)
        disk(x - 4, y - podium * 0.6 - 8, 3.4, 2.1, '#fffee9')
      }
    } else {
      for (const [x, y, h] of [[-12, 8, podium], [10, 9, podium * 1.35], [-1, 14, podium * 0.66]]) {
        box(x, y, 22, h, 14, '#dce7ef', roof)
        for (let i = 4; i < h; i += 6)
          line([[x - 10, y - i - 4], [x, y - i], [x + 11, y - i - 5]], shade, 2.8)
      }
    }
    if (age >= 8) rocket(-27, 4, 0.74, roof)
    orbitalWorks(t.city, f)
    return
  }
  switch (f.f) {
    case 0:
      broad(-29, -6, 0.82, pal[2])
      pine(29, -6, 0.8, pal[3])
      box(0, 14, 61, 8, 33, '#f4c989', '#ebbd78')
      for (let i = 0; i < 3; i++) box(0, 4 - i * 10, 48 - i * 12, 11, 22 - i * 4, stone, roof)
      if (lvl === 1) landmark(f)
      else {
        for (let j = 0; j < 5; j++) box(0, 13 - j * 4, 12, 5, 6, '#c27d40', '#fff2bc')
        disk(0, -23, 4, 4, accent, shade, 1.4)
      }
      house(21, 5, 0.77, stone, roof, lvl > 1)
      house(-23, 7, 0.68, stone, roof)
      break
    case 1:
      for (let [x, y, z] of [
        [-17, -5, 0.84],
        [13, -4, 1.22],
        [1, 5, 0.68],
        [-24, 6, 0.54],
        [24, 6, 0.58],
      ]) {
        group(x, y, z, () => {
          box(0, 0, 14, 22, 12, stone)
          cone(0, -22, 20, 16, roof)
          disk(-6, -28, 2.7, 2, '#fff6c1')
          disk(6, -26, 2.3, 1.6, '#fff6c1')
          line(
            [
              [-2, -1],
              [-2, -9],
            ],
            '#693a58',
            4,
          )
        })
      }
      break
    case 2:
      box(0, 11, 55, 13, 28, '#dedbf7')
      for (let [x, y, k] of [
        [-19, 3, 1.4],
        [15, 6, 1.7],
        [2, -2, 2.4],
        [-5, 9, 1.35],
      ])
        crystal(x, y, k, roof)
      if (lvl === 1) landmark(f)
      break
    case 3:
      for (const d of [-1, 1]) {
        pine(d * 25, -5, 1.21, shade)
        line(
          [
            [0, -5],
            [d * 23, -23],
            [d * 22, -32],
          ],
          '#85452b',
          8,
        )
      }
      box(0, 5, 18, 41, 18, '#754328')
      broad(0, -14, 1.55, roof)
      for (let x of [-19, 19, 0]) house(x, x === 0 ? 9 : -13, 0.7, stone, roof)
      break
    case 4:
      box(0, 9, 63, 8, 24, '#788ca7', '#eeeeff')
      for (const x of [-20, 18, 0]) {
        let y = x ? 4 : -9,
          r = x ? 12 : 17
        box(x, y, 1.8 * r, 11, r, '#eaf7ff', shade)
        disk(x, y - 15, r, r * 0.86, shade, roof, 3)
        disk(x - 3, y - 19, r * 0.67, r * 0.46, roof)
        disk(x - 6, y - 22, 3, 2, '#f3ffff')
      }
      line(
        [
          [0, -37],
          [0, -55],
        ],
        '#ecfaff',
        3,
      )
      disk(0, -54, 5, 5, accent)
      break
    case 5:
      for (let i = -2; i <= 2; i++) box(i * 12, 8 - Math.abs(i) * 4, 6, 18, 6, '#875445')
      box(0, 0, 63, 5, 22, '#cd905c')
      for (let x of [-22, -3, 19]) {
        const h = x === -3 ? 52 : 36
        line(
          [
            [x, -6],
            [x, -h],
          ],
          '#764134',
          2.6,
        )
        poly(
          [
            [x, -h],
            [x + 16, -16],
            [x, -10],
          ],
          roof,
          shade,
          1.6,
        )
        poly(
          [
            [x - 2, -h + 6],
            [x - 11, -16],
            [x - 2, -13],
          ],
          '#fff6c9',
        )
      }
      break
    case 6:
      box(0, 13, 63, 23, 30, '#523646', roof)
      for (const x of [-21, -6, 9, 24]) {
        let h = x === -6 ? 45 : 29
        box(x, 1, 13, h, 13, shade)
        box(x, 1 - h, 16, 6, 16, roof)
        cone(x, -6 - h, 5, x < 0 ? 13 : 9, '#ff733e', 3)
        line(
          [
            [x, -9],
            [x, -18],
          ],
          '#ffce52',
          4,
        )
      }
      break
    case 7:
      for (let x of [-21, 18, 1]) {
        const y = x === 1 ? -10 : 5
        box(x, y, 18, 23, 15, '#4b3568', accent)
        cone(x, y - 23, 15, 23, roof, x === 1 ? -6 : 4)
        disk(x, y - 16, 3, 6, accent)
      }
      disk(-5, -57, 8, 8, accent)
      disk(-2, -60, 6, 6, shade)
      break
    case 8:
      for (let [x, y, k] of [
        [-17, -3, 2.2],
        [3, -9, 2.9],
        [20, 3, 1.8],
      ])
        crystal(x, y, k, roof)
      for (let x of [-11, 11]) {
        facet(x, -3, 15, 13, '#e7faff', 8)
        box(x, 6, 8, 9, 6, shade, accent)
      }
      break
    case 9:
      for (let x of [-21, 20, 0]) {
        let y = x === 0 ? -7 : 7,
          k = x === 0 ? 1.36 : 0.89
        group(x, y, k, () => {
          box(0, 0, 29, 14, 19, '#754132')
          cone(0, -14, 19, 23, roof)
          for (const d of [-1, 1])
            poly(
              [
                [d * 11, -24],
                [d * 21, -38],
                [d * 19, -19],
                [d * 13, -13],
              ],
              '#ffefba',
            )
          poly(
            [
              [-6, 0],
              [0, -18],
              [6, 0],
            ],
            '#322538',
          )
        })
      }
      break
  }
  if (lvl > 2) house(-14, 14, 0.62, stone, roof, true)
  orbitalWorks(t.city, f)
}
function orbitalWorks(city, f) {
  if (city.sentries) group(-31, -44, 0.43, () => droneModel(f))
  if (city.lances) {
    group(29, -3, 1, () => {
      box(0, 0, 17, 26, 14, '#485b80', '#a7d2fb')
      box(0, -12, 18, 4, 15, f.color)
      poly(
        [
          [-9, -35],
          [-5, -47],
          [0, -36],
          [6, -47],
          [9, -35],
          [0, -26],
        ],
        f.color,
        dark,
        2,
      )
      poly(
        [
          [0, -60],
          [5, -49],
          [0, -39],
          [-5, -49],
        ],
        city.offline ? '#5d6380' : '#ff87b5',
        '#fff0cd',
        2,
      )
    })
  }
}
function landmark(f) {
  const a = f.color,
    b = f.dark,
    g = f.trim
  switch (f.f) {
    case 0:
      disk(0, -42, 12, 12, g, b, 2)
      disk(0, -42, 6, 6, '#fff2af')
      break
    case 1:
      cone(0, -16, 24, 23, a)
      disk(-6, -24, 4, 3, g)
      break
    case 2:
      poly(
        [
          [8, -66],
          [-14, -47],
          [-3, -47],
          [-9, -33],
          [12, -54],
          [2, -54],
        ],
        g,
        b,
        1.3,
      )
      break
    case 3:
      pine(0, 0, 1.2, a)
      break
    case 4:
      disk(0, -15, 20, 18, b, a, 4)
      disk(-6, -22, 8, 4, g)
      break
    case 5:
      poly(
        [
          [-16, 0],
          [-16, -43],
          [16, -4],
        ],
        a,
        g,
        3,
      )
      break
    case 6:
      for (let x of [-10, 10]) box(x, 0, 14, x === 10 ? 23 : 39, 13, b, a)
      break
    case 7:
      disk(0, -17, 18, 18, g)
      disk(7, -22, 14, 14, b)
      break
    case 8:
      for (let x of [-12, 0, 12]) crystal(x, 0, x === 0 ? 2.4 : 1.6, a)
      break
    case 9:
      cone(0, 0, 20, 37, a)
      break
  }
}
function rocket(x, y, s, col) {
  group(x, y, s, () => {
    poly(
      [
        [0, -48],
        [-7, -31],
        [-6, -9],
        [-14, 0],
        [0, -6],
        [14, 0],
        [6, -9],
        [7, -31],
      ],
      '#fbf2df',
    )
    poly(
      [
        [0, -48],
        [7, -31],
        [6, -9],
        [0, -6],
      ],
      '#b2c9d8',
    )
    poly(
      [
        [0, -48],
        [-5, -36],
        [5, -36],
      ],
      col,
    )
    disk(0, -26, 4, 4, '#21344d', col, 1)
  })
}
// Processing buildings share the board's projection. Keep new wings inside the tile.
// Moving pieces retain their local transform on the effects canvas.
function movingPart(motion, draw) {
  if (!motion) return draw(0)
  const matrix = c.getTransform()
  motion.parts.push((seconds) => {
    c.setTransform(matrix)
    draw(seconds + motion.phase)
  })
}
function chimney(motion, x, y) {
  if (!motion) return
  movingPart(motion, (time) => {
    for (let i = 0; i < 4; i++) {
      const p = (time * 0.39 + i / 4) % 1
      const r = 2 + 4.5 * p
      c.globalAlpha = 0.59 * (1 - p)
      disk(x + 12 * p * p + Math.sin(time * 2 + p * 5) * 1.2, y - 26 * p, r, r * 0.87, '#fff2de')
    }
  })
}
function windmill(level, motion) {
  function mill(x, y, size, h, roof) {
    group(x, y, size, () => {
      poly([[-13, -4], [-8, -h], [8, -h], [13, -5], [0, 0]], '#fff0c7')
      poly([[0, 0], [0, -h], [8, -h], [13, -5]], '#d19869')
      box(-4, -1, 5, 9, 3, '#764136')
      if (level >= 2) box(6, -10, 4, 5, 3, '#62404a')
      if (level >= 4) box(0, -h + 10, 23, 3, 13, '#a25a34', '#ffcb6a')
      cone(0, -h, 12, 13, roof)
      if (level >= 6) disk(0, -h - 13, 2.2, 2.2, '#ffdf67')
      group(-2, 5 - h, 1, () => movingPart(level && motion, (time) => {
        c.rotate(-0.56 + time * 0.68 / size)
        for (let i = 0; i < 4; i++) {
          c.rotate(tau / 4)
          line([[0, 0], [0, -21]], '#74351f', 2.8)
          poly([[0, -6], [0, -21], [6, -21], [4, -6]], '#fffce4', '#b0723c', 0.8)
          if (level >= 5) line([[1, -19], [5, -19]], roof, 2.7)
        }
        disk(0, 0, 3.5, 3.5, '#ffcf4c', '#8b4124', 1.6)
      }))
    })
  }
  if (level >= 3) mill(24, 6, 0.61, 27, '#eb8d22')
  if (level >= 5) mill(-24, 6, 0.61, 27, '#eb8d22')
  mill(0, 6, 1, 24 + 3.2 * level, '#d54733')
  if (level >= 8) flag(0, -56, 0.44, '#e6411c')
  for (const [x, y] of [[13, 9], [-14, 11], [6, 15]].slice(0, level >= 7 ? 3 : level >= 2 ? 2 : 1)) {
    box(x, y, 10, 7, 8, '#ea9624', '#ffeb71')
    line([[x - 3, y - 1], [x - 3, y - 8], [x + 2, y - 11]], '#a76125', 1.5)
  }
}
function sawmill(level, motion) {
  const h = 13 + level * 2.6
  if (level >= 3) house(21, 1, 1.04, '#ffc884', '#ad3826', level >= 7)
  if (level >= 5) house(-17, -3, 0.93, '#ffe0a2', '#ad3826', level >= 8)
  group(4, 3, 1.28, () => {
    if (level >= 4) {
      box(9, -h, 4, 17, 4, '#8d4637')
      box(9, -h - 16, 5, 2, 5, '#ffc07e', '#49272a')
      chimney(motion, 9, -h - 21)
    }
    box(0, 0, 20, h, 13, '#ffe2a4')
    for (const x of [-9, -1, 9]) box(x, x === -1 ? 0 : -4, 1.8, h - 2, 1, '#96532e')
    for (let k = 1; k <= Math.floor((h - 3) / 9); k++) {
      const y = -k * 9
      line([[-11, y - 5], [-1, y], [11, y - 6]], '#a44c2d', 2)
      for (const x of [-5, 4]) line([[x, y - 5], [x, y - 8]], '#45354a', 3.7)
    }
    box(4, -1, 6, 9, 3, '#582e22')
    poly([[-12, -h - 4], [-3, -h - 14], [0, -h + 1]], '#ff7642')
    poly([[-3, -h - 14], [6, -h - 19], [12, -h - 5], [0, -h + 1]], '#cb3826')
    line([[-3, -h - 14], [6, -h - 19]], '#ffb24f', 1.8)
  })
  if (level >= 6) flag(0, -h * 1.28 - 13, 0.49, '#ffb225')
  const teeth = Array.from({ length: 24 }, (_, i) => {
    const angle = (i * tau) / 24, r = i % 2 ? 13 : 9.6
    return [-11 + Math.cos(angle) * r, -4 + Math.sin(angle) * r]
  })
  poly(teeth, '#edffff', '#405568', 1.3)
  disk(-11, -4, 7, 7, '#90abc0')
  disk(-11, -4, 3.4, 3.4, '#ffbe45', '#4d4956', 1.6)
  const logs = [[-3, 13], [3, 16], [0, 10], [14, 13], [-22, 9]]
  for (const [x, y] of logs.slice(0, level >= 6 ? 5 : level >= 2 ? 4 : 3)) {
    line([[x, y], [x + 15, y - 6]], '#773719', 6.5)
    line([[x, y - 2], [x + 15, y - 8]], '#bc6029', 1.6)
    disk(x, y, 2.9, 3.1, '#ffd679')
  }
}
function forge(level, motion) {
  function kiln(x, y, size, h) {
    group(x, y, size, () => {
      const top = -14 - h
      box(0, 0, 32, 16, 21, '#604152', '#dd7941')
      box(0, -13, 35, 4, 22, '#a55237', '#ffb04a')
      poly([[-14, -22], [-6, top - 3], [6, top - 3], [14, -23], [-1, -17]], '#9e7880')
      poly([[-1, -17], [0, top], [6, top - 3], [14, -23]], '#513844')
      const bands = Math.min(Math.floor(level / 2), Math.floor(h / 9))
      for (let i = 1; i <= bands; i++) {
        const r = i / (bands + 1), y = top + (h - 3) * r, w = 6.5 + 8 * r
        line([[-w, y - 4], [-r, y], [w, y - 5]], '#8a3631', 3.8)
        line([[-w, y - 5], [-r, y - 1], [w, y - 6]], '#ffab42', 1.8)
      }
      box(0, top, 15, 4, 11, '#da723e', '#ffce72')
      box(0, top - 6, 10, 0.5, 7, '#50283a', '#652536')
      if (level) {
        disk(0, top - 8.5, 3.9, 1.5, '#ff6816')
        if (motion && !x) movingPart(motion, (time) => {
          disk(0, top - 9, 3.3, 1.7 + Math.sin(12 * time) * 0.7, '#ffe867')
          for (let i = 0; i < 5; i++) {
            const p = (time * 0.86 + i / 5) % 1
            c.globalAlpha = 1 - p * p
            const u = Math.sin(i * 5 + p * 4) * (2 + 4 * p) + p * p * 5
            const v = top - 10 - p * (15 + i * 2)
            disk(u, v, 1.4 - p, 2 - p, i % 2 ? '#ff731d' : '#ffdf49', '#dc451c', 0.6)
          }
        })
      }
      for (const side of [-1, 1]) {
        const x = side * 8
        disk(x, -8, 6.5, 7.6, '#321f32')
        if (!level) continue
        disk(x, -7, 4.9, 5.8, '#ff631e')
        poly([[x - 4, -4], [x - 2, -9], [x, -7], [x + 2, -12], [x + 4, -4]], '#ffed6a')
      }
    })
  }
  if (level >= 3) kiln(23, 3, 0.63, level >= 7 ? 36 : 23)
  if (level >= 4) kiln(-23, 3, 0.63, level >= 8 ? 36 : 23)
  kiln(0, 5, 1, 17 + 3.1 * level)
  if (level >= 5) {
    for (const side of [-1, 1]) box(side * 12, 12, 10, 5, 7, '#492c43', '#a4bece')
    if (level >= 6) box(0, 16, 12, 6, 8, '#943423', '#ffbd38')
  }
}
function factory(level, motion) {
  const h = 27 + 3.6 * level
  const stacks = [[-9, h], [5, h - 8], [18, h - 14], [-22, h - 11]]
  for (const [x, height] of stacks.slice(0, 1 + Math.floor(level / 2))) {
    box(x, -2, 9, height, 7, '#6985a2')
    for (let i = 0; i < (level >= 5 ? 3 : 1); i++) {
      const y = 4 - height + i * 8
      line([[x - 4, y - 2], [x, y], [x + 4, y - 3]], '#ff8041', 3.2)
    }
    box(x, -height - 2, 12, 3, 9, '#d7eef4', '#23334d')
    if (level && x === -9) chimney(motion, x, -height - 10)
  }
  if (level >= 3) box(21, 3, 19, 10 + level * 2, 15, '#58779c', '#bce3fe')
  if (level >= 7) box(-23, 3, 18, 21, 14, '#557698', '#bce3fe')
  const roof = -6 - level * 1.6
  box(0, 10, 38, 10 - roof, 22, '#789bc0', '#abc4de')
  for (const x of [-17, -6, 5]) {
    const y = roof - Math.abs(x + 5) * 0.32
    poly([[x, y], [x, y - 7], [x + 11, y - 2]], '#e3ffff')
    poly([[x, y - 7], [x + 7, y - 12], [x + 18, y - 7], [x + 11, y - 2]], '#345077')
  }
  for (const x of [-15, -9, 8, 14])
    for (let i = 0; i < 1 + Math.floor(level / 4); i++)
      box(x, 6 - Math.abs(x) * 0.4 - i * 7, 4, 5, 3, '#85fffa')
  box(0, 10, 11, 10, 7, '#26374d')
  group(0, 0, level >= 8 ? 1.3 : 1, () => {
    c.fillStyle = '#ffbc43'
    for (let i = 0; i < 8; i++) {
      c.rotate(tau / 8)
      c.fillRect(-2, -9, 4, 5)
    }
  })
  disk(0, 0, 6.5, 6.5, '#ffbc43')
  disk(0, 0, 3.3, 3.3, '#344764')
}
function shipyard(level) {
  const h = 25 + 3.5 * level
  function crane(x, y, s, height) {
    group(x, y, s, () => {
      line([[-4, 0], [0, -height], [5, 0]], '#9a5620', 4)
      line([[0, 0], [0, -height], [30, -height]], '#ffc041', 5)
      line([[0, 12 - height], [14, -height]], '#f58a21', 3.5)
      line([[4, -height], [4, -height - 8], [27, -height]], '#714032', 2)
      line([[28, -height], [28, -height * 0.55], [24, -height * 0.55 - 2]], '#2d3951', 2)
      box(-4, -height + 3, 9, 7, 6, '#bc5632')
      if (level >= 4) box(1, -height + 14, 9, 8, 7, '#1e547d', '#93eff9')
    })
  }
  box(0, 13, 46 + level * 1.8, 6, 27, '#815238', '#eba95b')
  if (level >= 5) crane(9, -5, 0.8, 36 + level)
  crane(-15, 0, 1, h)
  if (level >= 6) flag(-11, -h - 7, 0.42, '#eb462d')
  if (level >= 2) box(1, 1, 16, 11, 11, '#fff1ce', '#ed5a35')
  if (level >= 7) box(-3, -11, 7, 8, 5, '#b4392b', '#283856')
  poly([[-17, -4], [22, -10], [15, 4], [-9, 9]], '#215389', '#ecfcff', 2)
  line([[-11, 7], [15, 2]], '#ee4d30', 3)
  for (let i = 0; i < 4; i++) disk(-8 + i * 6, 1 - i * 1.15, 1.5, 1.5, '#ffdb74')
  if (level >= 3) box(-21, 6, 10, 8, 7, '#be5c31', '#ffcc68')
  if (level >= 8) box(24, 5, 11, 12, 8, '#227b88', '#70f4df')
}
function university(level) {
  const h = 16 + 2.7 * level
  function hall(x, y, s, height) {
    group(x, y, s, () => {
      box(0, 0, 27, height, 18, '#987650')
      for (const dx of [-12, -6, 0, 6, 12])
        box(dx, -Math.abs(dx) * 0.42, 4, height, 3, '#fff6df')
      box(0, -height, 30, 4, 20, '#ffce79', '#fff6d8')
      const top = -height - 11
      disk(0, top, 13, 11, '#334a99')
      disk(-3, top - 2, 9, 9, '#4879d3')
      disk(-6, top - 5, 3, 3, '#91e3ff')
      disk(0, top + 6, 14, 4, '#ffc254')
      if (level >= 2) disk(0, top - 12, 2.5, 2.5, '#ffcc43')
    })
  }
  if (level >= 3) hall(-21, 4, 0.72, level >= 7 ? 31 : 19)
  if (level >= 4) hall(21, 4, 0.72, level >= 8 ? 31 : 19)
  hall(0, 7, 1, h)
  if (level >= 5) {
    line([[0, -h - 14], [0, -h - 23]], '#bf7123', 2.5)
    crystal(0, -h - 17, 0.6, '#ffc02f')
  }
  for (let i = 0; i < (level >= 6 ? 4 : 2); i++) box(0, 9 + i * 3, 17 + 2 * i, 3, 9, '#d4b586', '#fff5d7')
}
function market(level) {
  function stall(x, y, s, color) {
    group(x, y, s, () => {
      box(0, 0, 23, 9, 13, '#955632', '#ffe47d')
      for (const side of [-10, 10]) line([[side, -4], [side, -19]], '#69344a', 2.5)
      for (let i = 0; i < 5; i++) {
        const a = -15 + 5 * i, cloth = i % 2 ? '#fff6db' : color
        poly([[a, -14], [a + 5, -14], [a + 12, -23], [a + 7, -23]], cloth)
        disk(a + 2.5, -14, 2.55, 2.8, tint(cloth, -24))
      }
      for (let i = 0; i < 3; i++) disk(-6 + 5 * i, -12, 2.7, 2.7, i % 2 ? '#88d94c' : '#ff9728')
    })
  }
  if (level >= 2) {
    // Markets can exceed eight. Taper extra storeys to protect the next row.
    const h = 14 + Math.min(level, 8) * 2.7 + 17 * (1 - Math.exp(-Math.max(0, level - 8) / 14))
    for (const side of [-1, 1]) {
      if (level < (side < 0 ? 9 : 10)) continue
      const x = side * 19, top = Math.min(h - 5, 24 + (level - 9) * 1.6)
      box(x, -3, 13, top, 8, '#ffd585')
      for (let i = 0; i < (top - 21) / 6; i++) box(x, -top + 3 + i * 6, 4, 4, 3, '#164f61')
      cone(x, -top - 3, 9, 11, '#10ab8a')
      if (level >= 12) disk(x, -top - 14, 2, 2, '#ffde65')
    }
    box(0, -2, 26, h, 17, '#e9ad60', '#fff5c0')
    for (let i = 0; i < Math.floor((h - 8) / 7); i++) {
      const y = 5 - h + i * 7
      line([[-14, y - 7], [-1, y], [14, y - 8]], '#ffdf98', 2)
      for (const x of [-7, 6]) line([[x, y - 6], [x, y - 8]], '#26536b', 3.2)
    }
    cone(0, -h - 4, 17, 15, '#098a72')
    if (level >= 4) disk(0, -h - 4, 5, 5, '#ffb428', '#fff69b', 1.7)
    if (level >= 6) flag(0, -h - 16, 0.43, '#ff5b35')
  }
  if (level >= 5) stall(-22, 4, 0.85, '#08aa87')
  if (level >= 7) stall(22, 1, 0.92, '#ff9f25')
  stall(10, level >= 7 ? 10 : 4, 1, '#1496d3')
  stall(-7, 13, 1, '#ed4334')
  if (level >= 3) box(14, 11, 10, 8, 7, '#c77a26', '#ffe04a')
  if (level >= 8) box(8, 16, 9, 7, 6, '#dd8a23', '#fff37d')
}
const industries = { windmill, sawmill, forge, factory, shipyard, university, market }
const glint = [[0, -7], [1.5, -2], [5, 0], [1.5, 2], [0, 7], [-1.5, 2], [-5, 0], [-1.5, -2]]

function industry(work, level, growth, motion) {
  const f = growth?.level === level ? growth.progress : 1
  const rise = Math.min(1, f / 0.54)
  const stage = f === 1 ? level : Math.max(1, Math.round(growth.from + (level - growth.from) * rise))
  const size = stage ? 0.78 + Math.min(stage, 8) * 0.036 : 0.64
  group(0, 0, size, () => {
    if (f < 1) {
      const spring = Math.sin(f * Math.PI * 2) * (1 - f)
      c.scale(1 - 0.1 * spring, 1 + spring * 0.35 - (growth.from ? 0.12 : 0.68) * (1 - rise) ** 2)
    }
    disk(1, 3, 23 + Math.min(stage, 8) * 1.2, 12, '#422c3d55')
    industries[work](stage, motion)
  })
  if (f < 1) {
    const flash = Math.sin(f * Math.PI)
    for (let i = 0; i < 8; i++) {
      const a = tau * i / 8
      const x = Math.cos(a) * (21 + f * 21)
      const y = Math.sin(a) * 12 - f * (i % 2 ? 55 : 30)
      group(x, y, flash * (i % 2 ? 1 : 0.68), () => poly(glint, '#fffdea', '#ffbd31', 1.3))
    }
  }
}
// Tile-local ground coordinates. A full edge runs from -25 to 25.
function groundPoint(u, v, height = 0) {
  return [u - v, (u + v) * surfaceTilt - height]
}
function farm(t, home) {
  // Keep the barn clear of a city in the row ahead.
  const besideCity = home?.seen && home.q + home.r === t.q + t.r + 1
  if (besideCity ? home.r > t.r : (t.q - t.r) & 2) c.scale(-1, 1)
  poly([[-38, 0], [0, -24], [38, 0], [0, 24]], '#90502b')
  poly([[-38, 0], [0, -24], [38, 0], [0, 21]], '#c78037')
  for (let i = 0; i < 4; i++) {
    const u = -1 + 5.1 * i
    const a = groundPoint(u, -17), b = groundPoint(u, 17)
    const top = groundPoint(u, -17, 4), end = groundPoint(u, 17, 4)
    line([a, b], '#a65821', 4.7)
    line([top, end], i % 2 ? '#ffc123' : '#ffdf38', 4.5)
    for (let j = -15; j <= 16; j += 4) {
      const [x, y] = groundPoint(u, j, 4)
      const tip = y - 3 - ((i + j + t.i) & 1)
      poly([[x - 1, y], [x, tip], [x + 1, tip + 2], [x + 3, tip + 1], [x + 1, y]], '#ffef81')
    }
  }
  // Granary and gambrel barn.
  group(3, -11, 1, () => {
    box(0, 0, 11, 24, 8, '#fff4ce')
    for (const h of [6, 16]) line([[-5, -h - 2], [0, -h], [5, -h - 2]], '#c48a54', 1.6)
    cone(0, -24, 7, 8, '#5f839e')
  })
  group(-12, 5, 1, () => {
    poly([[-15, -8], [-15, -21], [-11, -27], [-7, -28], [-2, -22], [0, -14], [0, 0]], '#e54528')
    poly([[0, 0], [0, -15], [14, -23], [14, -8]], '#a82724')
    for (const x of [4, 10]) box(x, -8 - x * 0.52, 3.2, 4.5, 2, '#ffda76')
    line([[-15, -8], [-15, -21]], '#ffeac4', 2)
    line([[0, 0], [0, -14]], '#ffeac4', 2)
    poly([[-12, -6], [-12, -16], [-3, -11], [-3, -1]], '#9f271f', '#fff6d9', 1.4)
    line([[-12, -6], [-3, -11]], '#ffe6be', 1.2)
    line([[-12, -16], [-3, -1]], '#ffe6be', 1.2)
    disk(-7.5, -20, 2.1, 2.5, '#622333', '#ffdd92', 1)
    poly([[-7, -29], [7, -37], [13, -31], [-2, -22]], '#556284')
    poly([[-2, -22], [13, -31], [16, -21], [1, -12]], '#344464')
    line([[-17, -20], [-12, -28], [-7, -29], [-2, -22], [1, -12]], '#ffedc2', 2.2)
    line([[-7, -29], [7, -37]], '#a1b6ca', 1.6)
  })
  line([[-27, 2], [-7, 15]], '#ffe59e', 2.6)
  for (const x of [-27, -17, -7]) box(x, 7 + (x + 27) * surfaceTilt, 3.2, 9, 3, '#8a4725', '#fff3b2')
}
function harbor(w, t, occupied, motion) {
  // Connect only to a visible bank. A diagonal coast gets a free-standing pier.
  const shore = around(w, t).find((a) =>
    a.seen && (a.q === t.q || a.r === t.r) && !a.bridge && a.type !== 'water' && a.type !== 'ice',
  )
  if (shore && shore.q - t.q > shore.r - t.r) c.scale(-1, 1)
  const front = shore && shore.q + shore.r > t.q + t.r
  disk(0, 1, 33, 13, '#16769980')
  for (const [x, y, r] of [[-20, 9, 6], [18, 10, 6], [2, 21, 5], [32, -3, 5]]) {
    if (!front || x > 0) disk(x, y, r, 1, '#d6ffff')
  }
  function pier(start, end, offset, cross, ramp) {
    const plank = (a, b) => {
      const rise = ramp ? (elevation(shore) - 7) * (end - a) / (end - start) : 0
      return cross ? groundPoint(offset + b, a, 7 + rise) : groundPoint(a, offset + b, 7 + rise)
    }
    const low = Math.min(start, end), high = Math.max(start, end)
    const left = plank(low, 7), near = plank(high, 7), right = plank(high, -7)
    const down = ([x, y]) => [x, y + 4]
    poly([left, near, right, down(right), down(near), down(left)], '#714125')
    poly([plank(low, -7), right, near, left], '#ebb262', '#915032', 1.4)
    for (let a = low + 4; a < high; a += 4) line([plank(a, -7), plank(a, 7)], '#b37138', 1.1)
  }
  if (front) pier(25, 0, 0, true, true)
  pier(shore && !front ? -25 : -16, 16, 0, false, shore && !front)
  pier(-18, 7, 9, true, false)
  for (const [x, y] of [[-11, 10], [9, 16], [31, -1]]) {
    box(x, y, 4.4, 13, 4, '#754027', '#ffe697')
    box(x, y - 8, 5, 2, 4, '#ffdb91')
  }
  box(21, -8, 10, 8, 8, '#b3542a', '#ffbe58')
  line([[17, -11], [17, -17], [22, -21]], '#ffe5a8', 1.8)
  group(-17, 0, 0.92, () => {
    box(0, 0, 20, 7, 14, '#56718a', '#a5bed0')
    poly([[-9, -11], [-5, -37], [5, -37], [9, -11], [0, -7]], '#fffae5')
    poly([[0, -7], [0, -35], [5, -37], [9, -11]], '#c0dae5')
    poly([[-8, -17], [-7, -25], [0, -22], [7, -25], [8, -17], [0, -14]], '#ec3f31')
    poly([[0, -14], [0, -22], [7, -25], [8, -17]], '#b4222d')
    line([[-3, -10], [-3, -12]], '#22365a', 3.5)
    box(0, -32, 16, 3, 11, '#22365a', '#617496')
    box(0, -36, 11, 9, 7, '#ffbe2b', '#ffea86')
    for (const x of [-5, 0, 5]) line([[x, -37], [x, -45]], '#453756', 1.6)
    disk(-2.6, -41, 1.7, 2.7, '#fffeda')
    cone(0, -45, 9, 8, '#eb4028')
    disk(0, -53, 1.6, 1.6, '#ffce53')
  })
  if (occupied) return
  group(2, 14, 0.9, () => movingPart(motion, (time) => {
    c.translate(0.8 * Math.sin(time * 1.5), 1.65 * Math.sin(time * 2))
    c.rotate(0.065 * Math.sin(time * 2 + 0.5))
    poly([[-13, -11], [-7, -12], [11, -3], [14, 4], [5, 6], [-11, -2]], '#163e64')
    poly([[-13, -11], [-5, -12], [13, -3], [14, 1], [7, 1], [-10, -7]], '#764432', '#fff4ce', 1.8)
    for (const x of [-4, 3]) line([[x - 2, x * 0.5 - 4], [x + 2, x * 0.5 - 8]], '#ed9b4d', 2)
  }))
}
function lumberMill(pal) {
  disk(1, 3, 30, 12, '#49302359')
  pine(21, -2, 0.94, pal[3])
  pine(9, -8, 0.75, pal[2])
  // Open timber shed with a braced gable.
  group(-9, 6, 1, () => {
    box(0, 0, 31, 4, 20, '#7c3d24', '#e69f52')
    box(0, -4, 27, 12, 18, '#51302a')
    for (const x of [-14, -1, 13]) box(x, x === -1 ? -3 : -9, 3, 15, 3, '#d98a42')
    for (let i = 0; i < 3; i++)
      line([[4, -7 - i * 3], [11, -10 - i * 3]], '#b15b2a', 2)
    poly([[-18, -23], [-10, -32], [0, -15]], '#99502b')
    poly([[-10, -32], [9, -41], [18, -25], [0, -15]], '#176966')
    line([[-18, -23], [-10, -32], [0, -15], [18, -25]], '#ffbc64', 2.5)
    line([[-10, -32], [9, -41]], '#53b59b', 2.4)
    line([[-15, -23], [0, -16]], '#dd8441', 2.5)
    line([[-10, -31], [-10, -21]], '#ffbc64', 2)
  })
  for (const [x, y] of [[2, 12], [10, 15], [6, 7]]) {
    line([[x, y], [x + 17, y - 10]], '#65351f', 8)
    line([[x + 1, y - 2], [x + 17, y - 11]], '#ae5c27', 3.5)
    disk(x, y, 3.8, 3.9, '#ffcd76', '#753719', 1)
    disk(x, y, 1.4, 1.5, '#dc862f')
  }
  line([[-20, 8], [-20, 4]], '#874621', 9)
  disk(-20, 3, 5, 3, '#ffce7d', '#753719')
  disk(-20, 3, 2, 1, '#c9792b')
}
function academy() {
  box(0, 13, 45, 5, 27, '#ab917b', '#ffecc1')
  house(-12, 4, 1.06, '#fff1c7', '#376cbf')
  group(6, 5, 1, () => {
    box(0, 0, 26, 24, 17, '#fff0cb')
    for (const x of [-8, 6]) {
      line([[x, -14], [x, -20]], '#3e4672', 4)
      line([[x, -13], [x, -15]], '#ffbc49', 4)
    }
    line([[-14, -15], [-1, -9], [14, -17]], '#cd8847', 2)
    poly([[-6, -3], [-6, -9], [-1, -12], [4, -9], [4, -3], [-1, 0]], '#343259')
    box(0, -23, 29, 4, 19, '#dfa150', '#fff1c7')
    cone(0, -28, 16, 14, '#346ec8')
    line([[0, -41], [0, -48]], '#75422b', 2.2)
    group(0, -47, 1, () => {
      c.rotate(-0.43)
      disk(0, 0, 10, 3.5, null, '#88532b', 2.5)
      disk(0, 0, 6.4, 6.4, '#ffb32c')
      disk(-1, -1, 5, 5, '#ffe260')
      line([[-10, 0], [-6, 3], [5, 3], [10, 0]], '#fff4a3', 2)
    })
  })
  for (let i = 0; i < 3; i++) box(5, 8 + i * 3, 12 + i * 2, 3, 7, '#be9458', '#fff3d2')
}
function temple(t, pal) {
  const level = t.templeLevel || 1
  const peak = t.type === 'peak', forest = t.type === 'forest'
  const sea = t.type === 'water' || t.type === 'ice'
  const roof = peak ? '#cf4026' : forest ? '#16724e' : sea ? '#156fb2' : '#7840b5'
  const stone = sea ? '#d9faff' : '#ffefc8'
  const gold = '#ffc74b'
  const size = 0.75 + level * 0.055
  group(0, peak ? -17 : 5, peak ? size * 0.82 : size, () => {
    const floor = 1 - level * 3
    const eaves = floor - 14 - level
    if (sea) disk(0, 0, 35, 14, '#1ba4bd', '#bbfcff', 1.8)
    if (peak) {
      box(0, 15, 55, 7, 29, '#764948', '#ddad76')
      for (let i = 0; i < 5; i++) box(-2 * i, 17 + i * 4, 12, 4, 8, '#925744', '#eeba7d')
    }
    for (const d of [-1, 1]) {
      const x = d * 23
      const h = 7 + 4 * level
      if (forest) {
        pine(x, 0, 0.76 + level * 0.09, pal[3])
        if (level >= 3) {
          line([[0, -h], [x, -h - 7], [x, -h + 4]], '#7a4427', 2.5)
          disk(x, -h + 5, 4, 5, '#fc5554', '#ffcc61', 1.4)
        }
      } else if (sea) {
        box(x, 4, 13, 6, 10, '#33789c', stone)
        crystal(x, -2, h / 14, '#47ecff')
        if (level >= 3) crystal(d * 30, 3, h / 25, '#3caeff')
      } else if (level >= 3) {
        box(x, 3, 10, h, 8, stone)
        box(x, 3 - h, 13, 3, 10, gold)
        if (peak) crystal(x, -h, 0.63, '#ff8c20')
        else cone(x, -h, 8, 11, roof)
      }
    }
    box(0, 7, 42, 6, 26, sea ? '#438bba' : '#b48a60', stone)
    for (let i = 0; i < level; i++) box(0, 1 - i * 3, 36 - 2 * i, 4, 21 - i, roof, gold)
    box(0, floor, 21, floor - eaves, 11, tint(roof, -54))
    for (const d of [-1, 1]) {
      box(10 * d, floor, 5, floor - eaves, 5, stone)
      box(10 * d, floor, 6, 3, 5, gold)
      if (level >= 2) {
        box(16 * d, 10, 6, 10, 5, stone)
        disk(16 * d, -3, 3.5, 3.5, '#ffe475', '#c27723')
      }
    }
    crystal(0, floor, 0.74, sea ? '#6df8ff' : '#ffb92f')
    box(0, eaves, 32, 3, 19, '#e69834', '#ffea76')
    const tiers = forest ? 1 + Math.floor(level / 2) : level >= 4 ? 2 : 1
    for (let i = 0; i < tiers; i++) {
      const y = eaves - 4 - i * 9, r = 20 - i * 4
      cone(0, y, r, 14, roof)
      line([[-r, y - r * 0.28], [-r * 0.31, y + r * 0.15], [r * 0.48, y], [r, y - r * 0.38]], gold, 1.8)
    }
    crystal(0, eaves - 16 - (tiers - 1) * 9, level === 5 ? 0.77 : 0.46, '#ffd436')
    for (let i = 0; i <= level; i++) box(0, floor + 3 + i * 4, 11 + i * 1.6, 4, 7, '#c79766', stone)
    if (forest) for (const d of [-1, 1]) broad(d * 24, 7, 0.39, '#fb737f')
  })
}
function village(t, pal) {
  const kind = Math.floor(t.zone / 10)
  const snow = kind === 8, coast = kind === 5, dry = kind === 9 || kind === 6
  const roof = ['#ce6b37', '#dd5040', '#7252b3', '#428e41', '#5075cb',
    '#f2a938', '#bb4224', '#bd4887', '#d7f6ff', '#cd5530'][kind]
  disk(0, 1, 33, 14, '#30424254')
  if (coast) palm(-22, -2, 0.86, pal)
  else if (dry) {
    box(-21, -4, 4, 15, 4, '#794927')
    facet(-21, -19, 12, 5, '#7d9230')
  } else if (kind === 3 || kind === 7) broad(-21, -3, 0.87, pal[2])
  else {
    pine(-21, -3, 0.87, pal[3])
    if (snow) cone(-21, -22, 8, 14, '#ffffff')
  }
  for (const [x, y, k] of [[3, -3, 1], [18, 7, 0.7], [-11, 10, 0.78]]) {
    group(x, y, k, () => {
      if (coast) for (const dx of [-8, 0, 8]) box(dx, 1 - Math.abs(dx) * 0.4, 3, 7, 3, '#8c5032')
      if (dry) {
        box(0, 0, 25, 16, 17, '#ffdc99')
        box(0, -13, 27, 4, 18, '#bf6338', '#fff0c4')
        disk(0, -24, 8, 6.5, roof)
        box(3, -1, 5, 8, 3, '#763c2c')
        box(-6, -7, 4, 5, 2, '#754034')
      } else if (kind === 1 || kind === 7) {
        box(0, 0, 17, 17, 12, '#ffe3ad')
        box(-3, -1, 5, 8, 3, '#794135')
        group(0, -16, 0.8, () => crown({ f: 1, color: roof }))
      } else {
        const base = coast ? -5 : 0
        house(0, base, 1, snow ? '#8e5336' : '#ffe8b6', roof)
        if (snow) {
          box(7, -20, 4, 13, 4, '#884634', '#fffaff')
          line([[-11, -16], [0, -12], [12, -18]], '#ffffff', 3.4)
        }
        if (coast) line([[-11, -9], [0, -5], [11, -10]], '#82402a', 3)
        box(5, base - 6, 4, 5, 2, '#ffbd38', '#fff39e')
      }
    })
  }
  for (const x of [-24, 23]) {
    line([[x - 5, 4], [x + 5, 9]], '#93552c', 2.3)
    for (const d of [-1, 1]) box(x + 5 * d, 11 + 2 * d, 2.5, 9, 3, '#b67239')
  }
  flag(2, -29, 0.62, '#fffef2')
}
function vaultGem(y, size) {
  group(0, y, size, () => {
    const halo = c.createRadialGradient(0, -11, 1, 0, -11, 19)
    halo.addColorStop(0, '#fffaffed')
    halo.addColorStop(0.54, '#e15dff99')
    halo.addColorStop(1, '#b936ff00')
    disk(0, -11, 19, 19, halo)
    poly([[-8, -12], [0, -23], [8, -12], [0, 0]], '#b237ed', '#fff0ff', 1.7)
    poly([[-8, -12], [0, -23], [0, -9]], '#ffcefa')
    poly([[0, -9], [0, -23], [8, -12]], '#ff6fff')
    poly([[-8, -12], [0, -9], [0, 0]], '#e45cff')
  })
}
function vault(pal, motion, opening) {
  const open = opening ?? 0
  c.save()
  if (open) c.globalAlpha = 1 - open
  disk(0, 4, 29, 12, '#36204d69')
  for (let i = 0; i < 3; i++)
    box(0, 18 - i * 4, 39 - i * 6, 5, 18, '#716688', '#c6b9ac')
  for (const d of [-1, 1]) {
    group(d * (15 + open * 18), 6 + open * 8, 1, () => {
      c.rotate(d * open * 0.4)
      box(0, 0, 16, 7, 12, '#766489', '#c5b5a6')
      box(0, -6, 11, 24, 9, '#a693a4')
      box(0, -21, 12, 3, 11, '#66517a', '#ffd472')
      box(0, -29, 16, 5, 12, '#857797', '#ffe09d')
      poly([[-d * 9, -34], [-d * 13, -44], [-d * 5, -48], [d * 8, -38],
        [d * 7, -31]], '#dfcaa4', '#705674', 1.4)
      line([[-d * 5, -39], [d * 3, -34]], '#fff29f', 2.4)
      for (const [x, y, r] of [[4, -34, 6], [8, -29, 4], [6, -24, 3], [9, -7, 6]]) {
        if (d < 0 && y === -24) continue
        facet(d * x, y, r, r * 0.92, y === -34 ? pal[2] : pal[3])
      }
      rock(d * 8, 1, 0.95, '#786584')
    })
  }
  c.restore()
  if (opening == null) movingPart(motion, (time) => {
    vaultGem(-7 + 1.9 * Math.sin(2.1 * time), 1.1)
    group(8, -31, 0.45 + 0.18 * Math.sin(time * 3), () => poly(glint, '#fffaff'))
  })
}
export function paintVault(ctx, view, t, progress) {
  c = ctx
  const [x, y] = ground(t)
  const rise = Math.min(progress / 0.58, 1)
  const open = rise * rise * (3 - 2 * rise)
  const split = Math.max(0, (progress - 0.56) / 0.44)
  group(view.x + x * view.k, view.y + y * view.k, view.k, () => {
    c.lineJoin = c.lineCap = 'round'
    vault(localPalette(t.zone), null, open)
    if (split === 0) vaultGem(-7 - open * 43, 1.1 + open * 0.8)
    else {
      const r = Math.sqrt(split)
      c.globalAlpha = 1 - split
      disk(0, -70, r * 42, r * 35, '#ffedff66', '#fff3bb', 4 * (1 - split))
      for (let i = 0; i < 12; i++) {
        const a = tau * i / 12, d = r * (i % 2 ? 42 : 28)
        group(Math.cos(a) * d, -70 + Math.sin(a) * d + 27 * split * split, 1 - 0.5 * split, () => {
          c.rotate(a + r)
          poly(glint, i % 2 ? '#ffed74' : '#ff76fc', '#fffaff', 1.3)
        })
      }
    }
  })
}
function monument(id) {
  const gold = '#ffc044', ivory = '#fff3c5', bronze = '#a45727', jade = '#138783', ink = '#303761'
  disk(2, 5, 33, 13, '#22304e63')
  box(0, 16, 60, 6, 31, ink, '#7985ae')
  box(0, 10, 56, 3, 28, bronze, gold)
  box(0, 7, 48, 5, 24, '#ceb691', ivory)
  const jewel = (x, y, r, color = '#42eee3') => {
    facet(x, y, r, r * 1.2, color, 4, 0)
    disk(x - r * 0.26, y - r * 0.4, r * 0.22, r * 0.21, '#ffffec')
  }
  const column = (x, y, h, color) => {
    box(x, y, 13, 4, 9, bronze, gold)
    box(x, y - 4, 9, h, 7, color)
    box(x, y - h - 3, 13, 4, 9, gold, ivory)
  }
  if (id === 'spire') {
    for (const d of [-1, 1]) {
      column(d * 15, -3, 15, jade)
      cone(d * 15, -25, 7, 10, gold)
    }
    box(0, 1, 26, 8, 14, ink, gold)
    poly([[-10, -12], [-6, -48], [6, -49], [10, -13], [0, -8]], ivory, bronze, 1)
    poly([[0, -8], [0, -46], [6, -49], [10, -13]], '#b7987f')
    cone(0, -44, 7, 18, gold)
    line([[-11, -45], [0, -41], [11, -46]], bronze, 5)
    poly([[-14, -55], [-5, -48], [0, -56], [6, -48], [14, -55], [10, -44], [0, -40], [-10, -44]], gold, ivory, 1.3)
    jewel(0, -44, 4)
    jewel(0, -21, 5, jade)
  } else if (id === 'exchange') {
    column(0, -13, 19, ink)
    for (const d of [-1, 1]) column(d * 17, -4, 20, ivory)
    column(0, 2, 20, ivory)
    box(0, -24, 52, 5, 26, jade, gold)
    cone(0, -31, 29, 19, jade, 3)
    for (const d of [-1, 1]) line([[d * 29, -40], [3, -50], [d * 7, -31]], gold, 2)
    disk(2, -51, 9, 9, bronze, ivory, 1)
    disk(0, -52, 7.6, 7.6, gold, ivory, 1.4)
    jewel(0, -52, 3, bronze)
  } else if (id === 'bell') {
    for (const d of [-1, 1]) column(d * 17, -3, 29, '#c8563a')
    disk(0, -10, 4, 5, bronze)
    disk(0, -30, 8, 8, gold)
    poly([[-8, -30], [-10, -20], [-14, -15], [14, -15], [10, -20], [8, -30]], gold)
    poly([[3, -36], [8, -30], [10, -20], [14, -15], [6, -15]], '#d87725')
    disk(0, -15, 14, 3.3, bronze, '#ffe678', 2)
    line([[-5, -31], [-7, -21]], ivory, 2.7)
    box(0, -38, 46, 5, 10, ink, gold)
    poly([[-30, -49], [-15, -48], [0, -57], [15, -48], [30, -49], [23, -41], [0, -39], [-23, -41]], jade, gold, 1.6)
    jewel(0, -55, 5, gold)
  } else if (id === 'arch') {
    for (const d of [-1, 1]) {
      const x = d * 15
      column(x, -1, 27, ivory)
      poly([[x - 4, -29], [x + 4, -29], [x + 4, -15], [x, -11], [x - 4, -15]], '#be3152', gold, 1)
    }
    poly([[-20, -29], [-20, -42], [20, -42], [20, -29], [10, -19], [7, -25], [0, -28], [-7, -25], [-10, -19]], '#edd5a4')
    box(0, -33, 49, 9, 12, ink, gold)
    for (const d of [-1, 1])
      for (let i = 0; i < 3; i++)
        poly([[0, -35], [d * (14 + i * 4), -56 + i * 5], [d * (12 + i * 4), -48 + i * 5]], gold, ivory, 0.8)
    disk(0, -42, 10, 10, '#bd3048', gold, 3)
    group(0, -42, 1, () => poly(glint, ivory))
  } else if (id === 'harvest') {
    box(0, 0, 34, 13, 17, '#b65430', '#ffd372')
    cone(0, -14, 21, 15, jade)
    for (const d of [-1, 0, 1]) group(0, -7, d ? 0.88 : 1, () => {
      c.rotate(d * 0.48)
      line([[0, 0], [0, -46]], bronze, 5)
      line([[0, 0], [0, -46]], gold, 2)
      for (let j = 0; j < 4; j++)
        for (const sign of [-1, 1]) {
          const y = -17 - 6 * j
          poly([[0, y], [sign * 6, y - 4], [sign * 7, y - 11], [0, y - 6]], sign < 0 ? '#ffed78' : gold, bronze, 0.8)
        }
      jewel(0, -46, 5, gold)
    })
    jewel(0, -13, 6)
  } else if (id === 'compass') {
    box(0, 0, 28, 9, 16, ink, gold)
    disk(0, -33, 21, 21, '#15496e', bronze, 6)
    disk(0, -34, 21, 21, null, gold, 3)
    for (let i = 0; i < 8; i++) group(0, -34, i % 2 ? 0.56 : 1, () => {
      c.rotate(i * tau / 8)
      poly([[-6, -5], [0, -28], [6, -5], [0, 0]], ivory)
      poly([[0, -28], [6, -5], [0, 0]], gold)
    })
    jewel(0, -34, 6)
  } else if (id === 'flame') {
    column(0, -1, 12, ink)
    poly([[-21, -28], [0, -20], [21, -28], [10, -14], [0, -10], [-10, -14]], ink, gold, 2)
    disk(0, -27, 21, 6, bronze, gold, 3)
    poly([[-14, -29], [-17, -46], [-10, -39], [1, -63], [7, -40], [15, -49], [14, -31], [4, -23], [-6, -24]], '#ff5033', '#ffae27', 2)
    poly([[-8, -25], [-11, -38], [-4, -33], [2, -49], [8, -31], [5, -23], [-2, -22]], '#ffdf37')
    jewel(0, -28, 5, ivory)
    for (const x of [-16, 13]) group(x, -54 + x * 0.3, 0.57, () => poly(glint, gold))
  }
}
export function monumentPortrait(context, id) {
  c = context
  group(c.canvas.width / 2, c.canvas.height * 0.76, c.canvas.width / 92, () => {
    c.lineJoin = c.lineCap = 'round'
    monument(id)
  })
}
function structure(t, pal, motion) {
  if (monuments[t.work]) return monument(t.work)
  if (t.site === 'village') return village(t, pal)
  if (t.site === 'ruin') return vault(pal, motion)
  if (t.work === 'temple') temple(t, pal)
  if (t.work === 'camp') lumberMill(pal)
  if (t.work === 'hive') {
    disk(0, 3, 29, 11, '#39203266')
    for (const d of [-1, 1]) {
      poly(
        [
          [0, 7],
          [d * 30, 3],
          [d * 17, -7],
          [d * 14, -24],
        ],
        '#76443d',
      )
      poly(
        [
          [0, 7],
          [d * 27, 9],
          [d * 18, 4],
          [d * 12, -12],
        ],
        '#a95139',
      )
    }
    for (const [x, y] of [
      [0, -29],
      [-9, -23],
      [9, -23],
      [-18, -17],
      [18, -17],
      [0, -17],
      [-9, -11],
      [9, -11],
      [0, -5],
    ]) {
      facet(x, y, 7, 7, '#ffb735', 6, 0)
      facet(x, y, 4.7, 4.7, y === -11 || y === -29 ? '#fff49e' : '#753043', 6, 0)
    }
    for (const x of [-8, 9, 14]) {
      disk(x, 4, 3.1, 4.4, '#fff7cf')
      disk(x + 1, 6, 2.6, 2.4, '#e9ad6d')
    }
  }
  if (t.work === 'reef') {
    disk(0, 4, 31, 10, '#4eecdd99', '#c1ffff', 1.6)
    for (const [x, y] of [
      [-12, 0],
      [12, -3],
      [2, 5],
    ])
      facet(x, y, 14, 9, '#118da5')
    for (const [x, y, scale, col] of [
      [10, -4, 1.05, '#e34467'],
      [-15, 3, 0.8, '#ff7042'],
      [4, 9, 0.63, '#c956bb'],
    ]) {
      group(x, y, scale, () => {
        line(
          [
            [0, 0],
            [-2, -13],
            [3, -25],
            [1, -35],
          ],
          col,
          5,
        )
        line(
          [
            [0, -9],
            [11, -16],
            [11, -25],
          ],
          col,
          5,
        )
        line(
          [
            [0, -16],
            [-11, -22],
            [-11, -31],
          ],
          col,
          5,
        )
        for (const [u, v] of [
          [-11, -31],
          [11, -25],
          [1, -35],
        ])
          disk(u, v, 3, 3, '#ffcf94')
      })
    }
    for (const [x, y] of [
      [-13, 5],
      [16, 6],
      [21, 4],
    ])
      disk(x, y, 3.4, 3.4, '#fffced', '#7ae9ed', 1)
  }
  if (t.work === 'mine') {
    // A timber adit on the near slope. The original peaks are still behind it.
    group(-4, 5, 1, () => {
      poly(
        [
          [-10, 1],
          [-9, -15],
          [1, -21],
          [11, -15],
          [12, 1],
        ],
        '#3e2832',
      )
      poly(
        [
          [-7, 1],
          [-7, -11],
          [0, -16],
          [7, -11],
          [7, 1],
        ],
        '#171b31',
      )
      for (const d of [-1, 1]) {
        box(9 * d, 1, 4, 15, 4, '#ab5d33', '#ffc078')
        line(
          [
            [d * 9, -12],
            [d * 4, -17],
          ],
          '#e39754',
          2,
        )
      }
      box(0, -13, 25, 4, 5, '#a86138', '#ffce83')
      disk(0, -11, 2, 2.5, '#fff5a7', '#e28927', 1)
      for (let i = 0; i < 4; i++) {
        const x = i * 3,
          y = i * 3
        line(
          [
            [x - 6, y + 2],
            [x + 5, y - 2],
          ],
          '#703f2a',
          2.8,
        )
      }
      for (const d of [-1, 1])
        line(
          [
            [d * 3, -1],
            [10 + d * 4, 10],
          ],
          '#d9e3e3',
          1.4,
        )
      for (const x of [10, 18]) disk(x, 9, 2.4, 2.4, '#252539', '#a9afbf', 1)
      box(14, 7, 14, 6, 7, '#566078', '#212944')
      crystal(12, 0, 0.46, '#7ff4ff')
      crystal(17, 0, 0.34, '#33bcf0')
    })
  }
  if (t.work === 'school') academy()
}
function wildlife(kind) {
  const boar = kind === 1 || kind === 6
  const bison = kind === 9 || kind === 2
  const antelope = kind === 5 || kind === 4
  const snow = kind === 8
  const coat = boar ? '#914530' : bison ? '#925333' : snow ? '#c99776' : antelope ? '#efad53' : '#cc6b31'
  const fur = tint(coat, -45)
  const cream = '#fff1cc'
  for (const x of [-11, 1, -7, 6]) {
    const lean = x < 0 ? -2 : 1
    line([[x, -10], [x + lean, -5], [x + lean, -1]], x === 1 || x === -11 ? '#452834' : fur, 2.7)
    line([[x + lean, -2], [x + lean, 0]], '#392536', 2.8)
  }
  facet(-4, -12, 13, boar || bison ? 8 : 6.7, coat, 8)
  if (boar) {
    poly([[-13, -17], [-2, -23], [7, -20], [10, -14]], fur)
    facet(8, -12, 8, 7, '#713834')
    poly([[6, -17], [3, -23], [10, -19]], '#54243a')
    box(15, -7, 7, 5, 4, '#ff9782')
    poly([[10, -6], [13, -8], [11, -13], [8, -7]], cream)
    disk(10, -14, 1.45, 1.45, dark)
    disk(-17, -14, 2.3, 2.7, null, fur, 1.6)
  } else if (bison) {
    facet(2, -16, 11, 11, '#5b3431', 8)
    facet(10, -13, 8, 9, '#48273a', 7)
    facet(14, -9, 5, 4, '#ac664d')
    for (const x of [6, 16]) poly([[x - 2, -16], [x - 5, -25], [x + 3, -18]], cream)
    disk(12, -15, 1.2, 1.2, '#fff0aa')
    line([[-15, -14], [-18, -7]], '#562f2e', 2.4)
  } else {
    poly([[-13, -16], [-4, -11], [4, -11], [5, -6], [-7, -7]], cream)
    poly([[0, -12], [5, -23], [11, -24], [8, -11], [4, -8]], coat)
    poly([[8, -11], [5, -16], [9, -23], [11, -21]], cream)
    for (const d of [-1, 1]) {
      const x = 8 + 3 * d
      const horn = snow ? cream : '#573338'
      if (antelope) line([[x, -24], [x - 5, -31], [x - 8, -37]], horn, 2.2)
      else {
        line([[x, -24], [x + d * 5, -30], [x + d * 5, -35]], horn, 2.3)
        line([[x + d * 4, -29], [x, -31], [x, -33]], horn, 2)
      }
    }
    facet(10, -22, 7, 5, coat)
    poly([[7, -24], [-1, -28], [1, -22]], fur)
    poly([[10, -19], [16, -23], [19, -19], [15, -17]], cream)
    disk(18, -20, 1.9, 1.5, dark)
    disk(12, -23, 1.4, 1.5, '#231832')
    disk(-15, -14, 2.6, 3.6, cream)
    if (!antelope) for (const x of [-10, -5, 0]) disk(x, -15, 1.3, 1.1, cream)
  }
}
function orchard(kind, pal) {
  const fruit = ['#ec3934', '#f9516b', '#ffad37', '#ff7e17', '#8157ef',
    '#ff742b', '#ffb931', '#cb2068', '#e42c3c', '#ee4e26'][kind]
  const leaves = kind === 8 ? '#407e77' : kind === 7 ? '#783569' : '#238346'
  box(0, 6, 6, 18, 5, '#9b4929')
  for (const d of [-1, 1]) line([[0, -3], [d * 12, -13]], '#793c23', 4.4)
  for (const [x, y] of [[-11, -12], [1, -21], [12, -11], [0, -9]]) {
    facet(x, y, 11, kind === 9 ? 7 : 9, x ? leaves : tint(leaves, 18), 7)
    if (kind === 8) facet(x - 1, y - 6, 8, 4.5, '#f7ffff')
    if (kind === 5) poly([[x, y], [x + 3, y - 14], [x + 10, y - 6]], pal[2])
  }
  for (const [x, y] of [[-4, -22], [6, -17], [-13, -10], [12, -6], [-2, -7]]) {
    facet(x, y, 5, 5.1, fruit, 7)
    disk(x - 1.4, y - 1.8, 1.4, 1.1, '#ffe8a3')
    poly([[x, y - 4], [x + 3, y - 9], [x + 6, y - 8]], '#add93f')
  }
}
function goods(t, silhouette = false) {
  const kind = Math.floor(t.zone / 10)
  if (t.res === 'wheat') {
    if (!silhouette) disk(0, 7, 20, 7, '#80562259')
    for (const [x, y, scale] of [[-11, 5, 0.74], [11, 6, 0.8], [-5, 7, 1], [5, 10, 0.93], [0, 6, 1.17]]) {
      group(x, y, scale, () => {
        c.rotate(x * 0.042)
        line([[0, 0], [0, -26]], '#a95a13', 2.6)
        for (const d of [-1, 1]) {
          poly([[0, -1], [d * 7, -5], [d * 9, -13], [0, -5]], d < 0 ? '#bd8b14' : '#e6b32a')
          for (let i = 0; i < 3; i++) {
            const a = -8 - i * 4.5
            poly([[0, a], [d * 4.8, a - 3], [d * 5.4, a - 9], [0, a - 5]],
              d > 0 ? '#ffae16' : '#ffea65', '#b55c0e', 1)
          }
        }
        facet(0, -26, 2.7, 5.8, '#ffdf47')
      })
    }
  } else if (t.res === 'fruit') {
    if (!silhouette) disk(1, 6, 15, 5, '#1c492966')
    orchard(kind, localPalette(t.zone))
  } else if (t.res === 'ore') {
    for (const [x, y, k] of [[-2, 11, 0.84], [8, 13, 1.46], [17, 15, 1.05], [3, 16, 0.65]])
      crystal(x, y, k, kind === 8 ? '#3995ff' : '#27defc')
    group(10, -8, 0.59, () => poly(glint, '#ffffff'))
  } else if (t.res === 'game') {
    if (!silhouette) disk(6, 12, 18, 5, '#0c392966')
    group(6, 13, 1.07, () => wildlife(kind))
  } else if (t.res === 'fish') {
    const back = kind === 5 || kind === 9 ? '#fd7139' : kind === 8 ? '#5764bb' : '#1868a7'
    for (const [x, y, size] of [[-8, -3, 1.02], [9, 10, 0.77]]) {
      group(x, y, size, () => {
        if (!silhouette) disk(0, 4, 18, 4.7, '#13559055', '#c7fcffbb', 1.4)
        c.rotate(-0.27)
        poly([[7, -2], [16, -9], [15, -2], [17, 4], [6, 1]], back, '#e5ffff', 1.3)
        poly([[-6, -6], [1, -12], [5, -5]], '#ffd66b')
        poly([[-16, -1], [-9, -7], [-1, -8], [11, -2], [3, 4], [-9, 5]], '#edffff')
        poly([[-16, -1], [-9, -7], [-1, -8], [11, -2], [-4, 0]], back)
        poly([[-3, -1], [3, 0], [3, 5]], '#ffbb44')
        disk(-9, -2, 2.6, 2.6, '#ffffff')
        disk(-10, -2, 1.65, 1.65, '#14213d')
      })
    }
  }
}
// The same ten marks appear on shields and sails. They are
// geometry, so they stay legible without relying on a symbol font.
function seal(x, y, r, f) {
  group(x, y, r / 10, () => {
    const ink = f.trim
    disk(0, 0, 10, 10, '#152139', ink, 1.5)
    const mark = (...coords) => line(coords, ink, 2.2)
    switch (f.trait) {
      case 0:
        poly(
          [
            [0, -8],
            [6, 6],
            [0, 3],
            [-6, 6],
          ],
          ink,
        )
        break
      case 1:
        disk(0, 0, 5, 5, null, ink, 3)
        break
      case 2:
        poly(
          [
            [0, -8],
            [2, -2],
            [8, 0],
            [2, 2],
            [0, 8],
            [-2, 2],
            [-8, 0],
            [-2, -2],
          ],
          ink,
        )
        break
      case 3:
        poly(
          [
            [-5, -5],
            [5, -5],
            [5, 5],
            [-5, 5],
          ],
          ink,
        )
        break
      case 4:
        for (let y of [-3, 2]) mark([-5, y + 2], [0, y - 2], [5, y + 2])
        break
      case 5:
        for (let d of [-1, 1]) disk(d * 3.5, -2, 2.7, 3, ink)
        disk(0, 4, 2.7, 2.7, ink)
        break
      case 6:
        poly(
          [
            [0, -8],
            [6, 2],
            [0, 2],
          ],
          ink,
        )
        mark([-6, 3], [0, 6], [6, 3])
        break
      case 7:
        poly(
          [
            [1, -8],
            [-6, 1],
            [-1, 1],
            [-3, 8],
            [6, -2],
            [1, -2],
          ],
          ink,
        )
        break
      case 8:
        mark([0, -6], [6, 0], [0, 6], [-6, 0], [0, -6])
        break
      case 9:
        disk(0, 0, 6, 6, ink)
        disk(2.5, -2, 5, 5, '#152139')
        break
    }
  })
}

function standard(x, y, f) {
  group(x, y, 1, () => {
    line(
      [
        [0, 2],
        [0, -28],
      ],
      '#503248',
      2.8,
    )
    disk(0, -29, 2.6, 2.6, f.trim)
    poly(
      [
        [0, -27],
        [22, -24],
        [17, -16],
        [22, -8],
        [0, -10],
      ],
      f.color,
      f.dark,
      1.4,
    )
    seal(9, -18, 6.7, f)
  })
}
// Make the profile carry the role, with the colors and crest carrying allegiance.
// These figures are also used for the small roster portraits.
function wings(f, wide = false) {
  for (const d of [-1, 1]) {
    group(0, 0, 1, () => {
      c.scale(d, 1)
      const y = wide ? -59 : -41
      poly(
        [
          [3, -16],
          [19, y + 3],
          [35, y],
          [31, -25],
          [17, -16],
        ],
        '#b1fff3',
        f.dark,
        1.5,
      )
      poly(
        [
          [6, -17],
          [31, y + 4],
          [21, -23],
        ],
        '#82c7f2',
      )
      poly(
        [
          [7, -18],
          [24, -24],
          [33, -12],
          [22, -8],
        ],
        '#fff1af',
        f.dark,
        1.3,
      )
      poly(
        [
          [9, -18],
          [25, -20],
          [22, -10],
        ],
        f.color,
      )
    })
  }
}

function siegeModel(f, type) {
  const wooden = type === 'catapult'
  const heavy = type === 'artillery'
  const rim = wooden ? '#995436' : '#334662'
  const metal = '#a6bed0'
  const wheel = (x, y, r) => {
    disk(x, y, r, r, rim, '#152538', 2)
    disk(x, y, r * 0.67, r * 0.67, f.dark, wooden ? '#ffce7f' : metal, 2)
    disk(x, y, 2.8, 2.8, f.trim)
  }
  if (wooden) {
    line(
      [
        [-19, -9],
        [-10, -39],
        [15, -10],
      ],
      '#70422f',
      8,
    )
    poly(
      [
        [-25, -16],
        [-27, -24],
        [11, -21],
        [15, -15],
      ],
      '#bf7942',
    )
    line(
      [
        [-21, -17],
        [11, -53],
      ],
      '#693b24',
      8,
    )
    line(
      [
        [-22, -19],
        [10, -54],
      ],
      '#ffd391',
      4,
    )
    facet(15, -54, 12, 12, '#657694', 8)
    poly(
      [
        [0, -51],
        [26, -45],
        [19, -38],
        [6, -41],
      ],
      '#a25a2d',
      '#663c22',
      1.5,
    )
    line(
      [
        [-14, -12],
        [-6, -37],
        [13, -14],
      ],
      '#eb9b44',
      6,
    )
    disk(-6, -36, 4, 4, f.trim, rim, 2)
  } else {
    const tip = heavy ? [28, -43] : [20, -38]
    const width = heavy ? 12 : 19
    line([[-9, -24], tip], '#1a2d48', width + 4)
    line([[-9, -24], tip], '#687991', width)
    line(
      [
        [-12, -26],
        [tip[0] - 3, tip[1] - 3],
      ],
      '#b2cdde',
      4,
    )
    disk(...tip, width * 0.47, width * 0.63, dark, heavy ? f.color : '#ffba59', 3)
    facet(-10, -24, heavy ? 16 : 14, 12, f.dark, 8)
    if (heavy) {
      box(-14, -25, 14, 10, 12, f.color)
      line(
        [
          [-20, -28],
          [-21, -57],
        ],
        '#263751',
        3,
      )
      disk(-21, -57, 3, 3, '#ff8b69')
      poly(
        [
          [-20, -53],
          [-4, -49],
          [-20, -44],
        ],
        f.color,
      )
    }
  }
  box(0, -7, 48, 10, 15, rim, f.color)
  if (heavy) {
    line(
      [
        [-24, -9],
        [24, -9],
      ],
      dark,
      15,
    )
    for (let x = -21; x <= 21; x += 14) wheel(x, -7, 6)
  } else {
    wheel(-15, -11, wooden ? 10 : 12)
    wheel(17, -10, 9)
  }
  seal(0, -19, 7, f)
}

function droneModel(f) {
  for (const d of [-1, 1]) {
    for (const e of [-1, 1]) {
      const x = d * (e > 0 ? 25 : 18),
        y = -31 + e * 13
      line(
        [
          [0, -28],
          [x, y],
        ],
        f.dark,
        6,
      )
      line(
        [
          [0, -30],
          [x, y - 1],
        ],
        f.color,
        2,
      )
      disk(x, y, 10, 5, '#2c435d', f.color, 2)
      disk(x, y - 1, 6, 2, '#a8fcff')
      disk(x, y, 2, 2, '#0c2036')
    }
  }
  facet(0, -29, 16, 12, f.color, 7)
  disk(0, -25, 9, 8, dark, '#d1f0ff', 2)
  disk(0, -25, 4, 4, '#70fff8')
  seal(0, -42, 5, f)
}

function spyModel(f) {
  poly(
    [
      [-17, -30],
      [-33, -5],
      [-24, -9],
      [-25, -2],
      [3, -7],
      [27, -1],
      [16, -32],
    ],
    '#0f1427',
    f.color,
    1.5,
  )
  poly(
    [
      [-15, -28],
      [3, -15],
      [-7, -6],
      [-29, -6],
    ],
    f.dark,
  )
  poly(
    [
      [-21, -32],
      [-15, -54],
      [0, -65],
      [17, -55],
      [23, -33],
      [8, -20],
      [-14, -22],
    ],
    '#354767',
    f.color,
    2,
  )
  poly(
    [
      [0, -64],
      [17, -55],
      [22, -32],
      [8, -41],
    ],
    '#1c2742',
  )
  poly(
    [
      [-18, -39],
      [0, -51],
      [19, -37],
      [9, -27],
      [-12, -28],
    ],
    '#090f20',
  )
  for (const d of [-1, 1])
    poly(
      [
        [3 * d, -37],
        [13 * d, -41],
        [9 * d, -35],
        [4 * d, -34],
      ],
      '#fff1a6',
    )
  poly(
    [
      [-20, -31],
      [-7, -35],
      [17, -31],
      [8, -20],
      [-12, -18],
    ],
    f.dark,
  )
  line(
    [
      [-15, -30],
      [10, -25],
      [19, -30],
    ],
    f.color,
    3.5,
  )
  seal(-10, -16, 6.5, f)
  line(
    [
      [11, -6],
      [21, -19],
    ],
    '#ffda82',
    5,
  )
  disk(24, -23, 8.5, 8.5, '#376889', '#ffda82', 2.6)
  disk(22, -25, 3, 3, '#d7ffff')
}

// Hatchlings, familiars and the creatures called by special cities.
function insect(f, type) {
  const queen = type === 'queen',
    wasp = type === 'wasp'
  if (wasp || queen) wings(f, true)
  group(0, queen ? -3 : wasp ? -10 : 1, queen ? 1.06 : wasp ? 0.81 : 0.88, () => {
    for (const d of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const x = d * (29 - i * 4),
          y = -20 + i * 7
        line(
          [
            [d * 10, y],
            [x, y - 5],
            [x + d * 2, y + 5],
          ],
          '#232338',
          3.8,
        )
      }
    facet(0, -18, 20, 17, f.dark, 8)
    if (wasp) {
      for (let y of [-20, -11])
        line(
          [
            [-15, y - 6],
            [0, y],
            [15, y - 6],
          ],
          '#ffce41',
          5,
        )
      poly(
        [
          [-5, -6],
          [5, -6],
          [0, 4],
        ],
        '#ffe098',
      )
    } else {
      for (const d of [-1, 1]) {
        facet(10 * d, -17, 10, 14, f.color, 6)
        disk(10 * d, -19, 4, 5, '#ffe5ad')
      }
    }
    for (const d of [-1, 1]) {
      line(
        [
          [9 * d, -39],
          [15 * d, -53],
          [23 * d, -57],
        ],
        '#33263d',
        3.7,
      )
      disk(23 * d, -57, 3.4, 3.4, f.trim)
    }
    facet(0, -36, 20, 16, '#2a2645', 8)
    for (const d of [-1, 1]) {
      disk(d * 9, -36, 6.7, 8, wasp ? '#ffac44' : f.color)
      disk(d * 9 - 1.5, -39, 2.7, 3, '#fff8dd')
      poly(
        [
          [d * 10, -26],
          [d * 8, -18],
          [d * 2, -21],
        ],
        '#fff6da',
      )
    }
    if (queen) {
      poly(
        [
          [-14, -46],
          [-18, -61],
          [-6, -55],
          [0, -64],
          [6, -55],
          [18, -61],
          [14, -46],
        ],
        '#ffca5f',
        '#ac6038',
        1.1,
      )
      crystal(0, -45, 0.6, f.color)
      seal(0, -13, 7, f)
    }
  })
}

function stag(f) {
  for (const d of [-1, 1]) {
    line(
      [
        [d * 13, -16],
        [d * 15, -3],
      ],
      '#724035',
      6,
    )
    line(
      [
        [d * 5, -15],
        [d * 8, -1],
      ],
      '#a86239',
      4,
    )
  }
  facet(-3, -18, 22, 12, '#ad6237', 8)
  poly(
    [
      [-22, -14],
      [-31, -28],
      [-16, -24],
    ],
    '#ffeab9',
  )
  poly(
    [
      [2, -10],
      [7, -36],
      [18, -37],
      [16, -16],
    ],
    '#ffce81',
  )
  group(10, -33, 0.93, () => {
    for (const d of [-1, 1]) {
      line(
        [
          [d * 3, -3],
          [d * 16, -20],
          [d * 16, -34],
        ],
        '#ffd354',
        4,
      )
      line(
        [
          [d * 13, -16],
          [d * 23, -21],
          [d * 26, -28],
        ],
        '#fff4ad',
        3.5,
      )
      line(
        [
          [d * 16, -22],
          [d * 9, -29],
        ],
        '#fff4ad',
        3.5,
      )
      poly(
        [
          [d * 6, 0],
          [d * 20, -6],
          [d * 16, 3],
        ],
        f.color,
      )
    }
    facet(0, 0, 13, 14, '#c98448', 7)
    for (const d of [-1, 1]) disk(d * 6, -1, 1.9, 3, dark)
    disk(0, 7, 6, 4, '#ffecba')
    disk(0, 6, 3, 1.8, dark)
    crystal(0, -3, 0.76, f.color)
  })
  seal(-8, -18, 8, f)
}

function spirit(f, type) {
  const ice = type === 'frostling'
  if (ice) {
    for (let x of [-21, -10, 0, 10, 21]) crystal(x, -22, 2.36 - Math.abs(x) * 0.047, x % 2 ? f.dark : f.color)
    poly(
      [
        [-9, -25],
        [0, 0],
        [10, -25],
      ],
      '#d8ffff',
    )
    for (let d of [-1, 1]) crystal(d * 23, -7, 1.15, f.color)
  } else {
    wings(f, true)
    poly(
      [
        [-6, -28],
        [-13, -5],
        [0, -10],
        [13, -4],
        [6, -28],
      ],
      f.color,
      f.dark,
      1.6,
    )
    for (let d of [-1, 1]) disk(d * 12, -18, 3, 3, '#fffabe')
    disk(0, -61, 13, 5, null, '#ffdf67', 2.5)
  }
  facet(0, -35, 17, 16, ice ? f.dark : '#ffe0ad', 8)
  for (const d of [-1, 1]) disk(d * 6, -34, 2.2, 3.5, ice ? '#ceffff' : '#51283c')
  if (ice)
    poly(
      [
        [-18, -42],
        [0, -48],
        [18, -42],
        [0, -39],
      ],
      '#fff',
    )
  else
    for (let d of [-1, 1])
      poly(
        [
          [0, -41],
          [d * 17, -60],
          [d * 14, -43],
          [d * 6, -40],
        ],
        f.color,
      )
  seal(0, -18, 6, f)
}

function elderTree(f) {
  for (const d of [-1, 1]) {
    line(
      [
        [d * 5, -11],
        [d * 18, -6],
        [d * 25, 0],
      ],
      '#583126',
      9,
    )
    line(
      [
        [0, -21],
        [d * 24, -23],
        [d * 27, -45],
      ],
      '#834d29',
      9,
    )
    facet(d * 26, -43, 9, 11, f.dark)
    facet(d * 21, -39, 8, 8, f.color)
  }
  poly(
    [
      [-18, 0],
      [-12, -18],
      [-18, -49],
      [18, -49],
      [12, -16],
      [18, 0],
      [2, -4],
      [-8, -1],
    ],
    '#91562f',
  )
  poly(
    [
      [0, -42],
      [15, -36],
      [12, -15],
      [17, -2],
      [3, -8],
    ],
    '#61402b',
  )
  for (const d of [-1, 1]) {
    poly(
      [
        [d * 2, -29],
        [d * 13, -35],
        [d * 10, -28],
        [d * 4, -26],
      ],
      '#ffe44f',
    )
    facet(d * 14, -48, 15, 12, f.dark)
    facet(d * 17, -54, 14, 11, f.color)
  }
  facet(0, -56, 16, 14, tint(f.color, 20), 8)
  crystal(0, -37, 1.15, '#ffda67')
  seal(0, -14, 8, f)
}

function earthborn(f, type) {
  const titan = type === 'titan'
  const ember = titan ? '#ff612e' : '#ffb142'
  group(0, 0, titan ? 1 : 0.82, () => {
    for (const d of [-1, 1]) {
      box(d * 11, 1, 16, 14, 13, '#3d3751')
      if (titan)
        poly(
          [
            [d * 13, -37],
            [d * 22, -65],
            [d * 32, -32],
          ],
          f.color,
        )
      facet(d * 24, -19, 10, 15, '#584865')
      facet(d * 24, -33, 11, 11, f.dark)
      line(
        [
          [d * 17, -33],
          [d * 26, -28],
          [d * 33, -31],
        ],
        ember,
        3.4,
      )
    }
    facet(0, -25, 20, 21, '#39354d', 8)
    facet(0, -43, 16, 13, f.dark, 7)
    poly(
      [
        [-15, -47],
        [0, -42],
        [15, -47],
        [12, -40],
        [0, -37],
        [-12, -40],
      ],
      '#fff781',
    )
    if (titan) {
      for (let x of [-11, 0, 11]) crystal(x, -47, x ? 0.8 : 1.16, ember)
      line(
        [
          [-13, -27],
          [0, -17],
          [13, -27],
        ],
        ember,
        5,
      )
    } else crystal(0, -48, 0.93, f.color)
    seal(0, -22, 8, f)
  })
}

function seaDragon(f, type) {
  const frost = type === 'wyrm'
  const accent = frost ? '#e8ffff' : '#fbd170'
  if (frost) {
    for (const d of [-1, 1]) {
      poly(
        [
          [d * 7, -16],
          [d * 29, -56],
          [d * 35, -25],
          [d * 23, -30],
          [d * 21, -19],
        ],
        f.color,
        f.dark,
        1.5,
      )
      poly(
        [
          [d * 7, -16],
          [d * 28, -51],
          [d * 23, -30],
        ],
        accent,
      )
    }
  }
  line(
    [
      [-30, -21],
      [-21, -10],
      [7, -8],
      [15, -22],
      [10, -41],
    ],
    f.dark,
    14,
  )
  line(
    [
      [-29, -23],
      [-19, -13],
      [5, -12],
      [12, -22],
      [7, -39],
    ],
    f.color,
    8,
  )
  poly(
    [
      [-28, -16],
      [-35, -33],
      [-25, -29],
      [-18, -34],
      [-21, -18],
    ],
    accent,
    f.dark,
    1.7,
  )
  for (let x of [-14, -3, 8])
    poly(
      [
        [x, -13],
        [x - 3, -25],
        [x + 6, -16],
      ],
      accent,
    )
  group(5, -43, 1, () => {
    for (const d of [-1, 1]) {
      poly(
        [
          [d * 10, 1],
          [d * 27, -18],
          [d * 25, 2],
          [d * 15, 7],
        ],
        f.dark,
      )
      poly(
        [
          [d * 5, -3],
          [d * 17, -26],
          [d * 18, -5],
        ],
        accent,
      )
    }
    facet(0, -2, 19, 16, f.color, 8)
    facet(0, 7, 16, 9, accent, 7)
    for (const d of [-1, 1]) {
      poly(
        [
          [d * 4, -4],
          [d * 15, -10],
          [d * 12, -3],
          [d * 6, -1],
        ],
        dark,
      )
      disk(d * 4, 6, 1.7, 2, f.dark)
      poly(
        [
          [d * 8, 10],
          [d * 13, 9],
          [d * 10, 19],
        ],
        '#fffcde',
      )
    }
    if (frost) crystal(0, -8, 1, '#8fe9ff')
  })
  seal(12, -18, 6.6, f)
}

const creatures = {
  drone: droneModel,
  spy: spyModel,
  beetle: insect,
  wasp: insect,
  queen: insect,
  stag,
  ancient: elderTree,
  sprite: spirit,
  frostling: spirit,
  titan: earthborn,
  golem: earthborn,
  leviathan: seaDragon,
  wyrm: seaDragon,
  bombard: siegeModel,
  artillery: siegeModel,
  catapult: siegeModel,
}

function model(f, u) {
  if (boats[u.type]) return transport(f, u.type, false)
  if (creatures[u.type]) return creatures[u.type](f, u.type)

  if (u.type === 'colossus') {
    // Stone shoulders, tribal sigil, and a gold diadem.
    const a = f.color,
      b = f.dark
    for (const d of [-1, 1]) {
      box(d * 9, 0, 15, 18, 13, '#667394')
      facet(d * 21, -22, 9, 14, b)
      facet(d * 20, -37, 13, 10, '#ffd37e')
    }
    box(0, -12, 32, 27, 17, '#445573', a)
    seal(0, -27, 10, f)
    facet(0, -48, 18, 13, '#233554', 8)
    for (const d of [-1, 1]) disk(d * 7, -48, 3.1, 2.4, '#fffba2')
    poly(
      [
        [-18, -51],
        [-21, -68],
        [-9, -59],
        [0, -72],
        [9, -59],
        [21, -68],
        [18, -51],
        [0, -55],
      ],
      '#ffd26a',
    )
    return
  }
  let a = f.color,
    b = f.dark,
    white = '#f9f6de'
  let blue = '#1b3048'
  if (u.type === 'plane') {
    group(0, -18, 1.12, () => {
      poly(
        [
          [-30, 7],
          [-6, -9],
          [5, -28],
          [11, -11],
          [31, 16],
          [6, 7],
          [-4, 19],
          [-9, 6],
        ],
        white,
      )
      poly(
        [
          [-30, 7],
          [-6, -9],
          [-4, 2],
        ],
        a,
      )
      poly(
        [
          [11, -11],
          [31, 16],
          [9, 6],
        ],
        a,
      )
      poly(
        [
          [5, -28],
          [9, 4],
          [-4, 19],
        ],
        '#92adc0',
      )
      facet(3, -7, 5, 10, b, 5)
      seal(-10, 0, 5, f)
    })
    return
  }
  if (u.type === 'tank') {
    box(0, 1, 45, 14, 26, blue)
    box(0, -10, 36, 13, 21, b)
    box(0, -20, 22, 10, 17, a)
    seal(-10, -21, 6, f)
    for (let i of [-16, -6, 6, 16]) disk(i, -6 - Math.abs(i) / 3, 4, 4, '#516580')
    line(
      [
        [4, -25],
        [27, -21],
      ],
      blue,
      5,
    )
    return
  }
  if (['rider', 'knight', 'dragoon'].includes(u.type)) {
    facet(0, -12, 21, 11, '#a46644')
    facet(16, -18, 9, 12, '#c4844a')
    line(
      [
        [-13, -12],
        [-14, 0],
        [10, -3],
        [12, -9],
      ],
      '#683c35',
      4,
    )
    poly(
      [
        [12, -24],
        [24, -35],
        [26, -26],
        [33, -20],
        [27, -14],
        [17, -16],
      ],
      u.type === 'knight' ? '#9dabca' : '#ad6745',
    )
    line(
      [
        [23, -30],
        [21, -19],
        [30, -14],
      ],
      f.trim,
      2,
    )
    disk(26, -23, 2, 2, blue)
    poly(
      [
        [-16, -18],
        [-31, -22],
        [-33, -7],
        [-23, -14],
      ],
      '#573645',
    )
    if (u.type === 'knight') box(12, -6, 15, 10, 11, '#7597b2', a)
    c.translate(-5, -18)
    c.scale(0.73, 0.73)
  }
  // The lineage determines the whole outline, down to the feet. Keep the
  // large, high-contrast shapes readable when a pawn is only 30px tall.
  const trim = f.trim,
    night = '#162139',
    gold = '#ffcb4e'
  const pair = (fn) => {
    for (let d of [-1, 1])
      group(0, 0, 1, () => {
        c.scale(d, 1)
        fn()
      })
  }
  const eyes = (y, col = white, x = 6, rx = 2, ry = 3.2) => pair(() => disk(x, y, rx, ry, col))
  const boots = (color, w = 10) => pair(() => box(8, 1, w, 9, 9, color))
  const shape = (color, ...pts) => poly(pts, color)
  const pane = (x, y, w, h, col) =>
    poly(
      [
        [x - w, y],
        [x, y - h],
        [x + w, y],
        [x, y + h],
      ],
      col,
    )
  const gem = (x, y, col) => {
    pane(x, y, 4, 5, col)
    pane(x - 1, y - 1, 1.8, 2.2, white)
  }
  const face = (y, col = night) => {
    facet(0, y, 15, 12, col, 8, 0.38)
    eyes(y, white)
  }
  const hood = () => {
    shape(b, [-16, -20], [-22, -3], [0, 0], [21, -4], [14, -20], [0, -29])
    shape(a, [-13, -22], [-11, -4], [0, -1], [4, -24])
  }
  // Siblings share a face, with the tools and dress of their own tradition.
  switch (f.trait) {
    case 1:
      for (let y of [-8, -15, -22]) disk(18, y, 10, 5, gold, '#995332', 1.5)
      break
    case 2:
      c.save()
      c.translate(0, -50)
      c.rotate(-0.35)
      disk(0, 0, 33, 11, null, trim, 2)
      disk(31, -4, 4, 4, gold)
      c.restore()
      break
    case 3:
      pair(() => box(21, -6, 17, 17, 17, b, a))
      break
    case 4:
      shape(a, [0, -24], [33, -34], [28, -24], [34, -19], [1, -15])
      shape(trim, [4, -20], [32, -29], [28, -24])
      break
    case 5:
      for (let i = 0; i < 3; i++) {
        const x = 19 + i * 5,
          y = -44 + i * 8
        line(
          [
            [15, -8],
            [x, y],
          ],
          '#c8892e',
          2,
        )
        pane(x, y, 4, 9, '#ffdf6d')
      }
      break
    case 6:
      line(
        [
          [17, -5],
          [17, -60],
        ],
        b,
        3,
      )
      shape(white, [18, -59], [34, -27], [18, -21])
      shape(a, [18, -44], [29, -30], [18, -27])
      break
    case 7:
      pair(() => shape('#ff4758', [9, -12], [31, -2], [25, -17], [33, -11], [28, -35], [18, -29]))
      break
    case 8:
      pair(() => crystal(24, -9, 1.4, trim))
      break
    case 9:
      disk(0, -38, 29, 29, null, trim, 2.4)
      pair(() => pane(29, -38, 5, 9, gold))
      break
  }
  if (u.type === 'scout') {
    shape(trim, [-9, -26], [-30, -31], [-24, -23], [-32, -15], [-8, -18])
    box(-14, -7, 13, 17, 10, '#944b38', trim)
  }
  switch (f.f) {
    case 0: {
      // Solar falcon: gilded fan and hooked ivory beak.
      pair(() => shape(b, [0, -30], [27, -26], [22, -21], [27, -19], [16, -10], [7, -11]))
      boots('#783c2c')
      box(0, -6, 23, 21, 13, a, trim)
      for (let i = -3; i <= 3; i++) {
        c.save()
        c.translate(0, -38)
        c.rotate(i * 0.42)
        const len = 32 - Math.abs(i) * 2.3
        shape(i % 2 ? a : gold, [-5, -11], [-5, -len + 7], [0, -len], [5, -len + 7], [5, -12])
        shape(i % 2 ? b : '#e47b2a', [0, -len], [5, -len + 7], [5, -12], [0, -12])
        c.restore()
      }
      facet(0, -37, 20, 18, b, 8, 0.4)
      face(-36)
      pair(() => {
        shape(gold, [0, -43], [19, -48], [17, -41], [0, -38])
        shape(trim, [16, -41], [18, -30], [10, -23], [12, -39])
      })
      gem(0, -43, a)
      shape('#fff6bc', [-5, -34], [1, -38], [7, -33], [0, -24])
      shape('#f8a543', [1, -38], [7, -33], [0, -24])
      break
    }
    case 1: {
      // Chitinous colony dwellers with feelers sprouting from spotted caps.
      boots('#8c493c')
      facet(0, -17, 17, 13, b)
      facet(0, -27, 16, 20, '#ffebbe', 9)
      eyes(-27, '#471e35', 6, 2.6, 3.8)
      pair(() => disk(11, -23, 3, 1.8, '#ed956c'))
      disk(0, -38, 31, 7, '#ffe09b', b, 1.8)
      for (let i = -3; i <= 3; i++)
        line(
          [
            [i * 6, -38],
            [i * 8, -34],
          ],
          '#cd845f',
          1.8,
        )
      shape(a, [-32, -38], [-25, -54], [-12, -63], [3, -66], [21, -58], [32, -38], [16, -35], [-8, -36])
      shape(b, [3, -66], [21, -58], [32, -38], [17, -36], [12, -54])
      shape(tint(a, 35), [-32, -38], [-25, -54], [-12, -63], [3, -66], [-13, -51], [-17, -39])
      for (let [x, y, r] of [
        [-16, -51, 5],
        [0, -55, 6],
        [7, -43, 4],
        [20, -46, 4],
        [-24, -42, 3],
      ])
        disk(x, y, r, 0.75 * r, white)
      pair(() => {
        line(
          [
            [13, -49],
            [21, -66],
            [27, -68],
          ],
          night,
          3.5,
        )
        disk(27, -68, 3.5, 3.5, trim)
        for (let i = 0; i < 2; i++)
          line(
            [
              [13, -17 - i * 6],
              [22, -19 - i * 6],
              [24, -15 - i * 6],
            ],
            b,
            3.2,
          )
      })
      shape(a, [-14, -16], [-4, -11], [15, -17], [13, -10], [7, -6], [-11, -8])
      break
    }
    case 2: {
      // A living thunderhead balancing on a lightning bolt.
      shape(gold, [-7, -30], [11, -26], [1, -17], [12, -17], [-6, 2], [-1, -11], [-12, -11])
      pair(() => {
        shape(a, [7, -28], [27, -35], [21, -25], [30, -24], [14, -9], [17, -20], [7, -18])
        shape(trim, [12, -28], [24, -33], [18, -25], [24, -23], [15, -18])
      })
      for (let [x, y, r] of [
        [-17, -43, 12],
        [1, -49, 16],
        [17, -39, 13],
        [-3, -36, 19],
      ])
        facet(x, y, r, r, a, 8, 0.3)
      shape(b, [-26, -41], [-5, -49], [22, -43], [26, -35], [9, -23], [-17, -24])
      shape(night, [-18, -38], [-3, -42], [18, -39], [11, -28], [-11, -27])
      pair(() => shape('#fffa83', [3, -35], [15, -38], [10, -32], [4, -32]))
      shape('#fff285', [7, -70], [-9, -49], [-1, -49], [-5, -38], [13, -56], [4, -56])
      break
    }
    case 3: {
      // A small faerie with opal wings and a carved birch mask.
      wings(f)
      pair(() => {
        line(
          [
            [5, -8],
            [12, -3],
            [17, -4],
          ],
          '#592f1f',
          7,
        )
        line(
          [
            [12, -33],
            [23, -48],
            [23, -63],
          ],
          '#744126',
          4.5,
        )
        line(
          [
            [22, -49],
            [30, -54],
            [31, -59],
          ],
          '#935126',
          3,
        )
        pane(22, -61, 4, 8, a)
        pane(29, -53, 4, 6, trim)
      })
      facet(0, -22, 15, 19, '#884632')
      for (const x of [-14, 0, 14]) facet(x, -20, 10, 10, b)
      facet(0, -37, 16, 18, '#ffd99b', 7)
      pair(() => shape(night, [3, -34], [12, -39], [9, -31], [5, -30]))
      for (let i = -2; i <= 2; i++) {
        c.save()
        c.translate(0, -42)
        c.rotate(i * 0.65)
        shape(i % 2 ? b : a, [0, 4], [-9, -15], [0, -29], [8, -12])
        shape(tint(a, 30), [0, 4], [-9, -15], [0, -29])
        c.restore()
      }
      gem(0, -41, trim)
      break
    }
    case 4: {
      // Bubble helmet, star reflections and life support packs.
      boots('#859abe', 13)
      pair(() => {
        box(14, -9, 12, 21, 11, b, a)
        disk(15, -17, 6, 6, white)
      })
      box(0, -8, 21, 14, 13, white, a)
      line(
        [
          [-14, -15],
          [13, -15],
        ],
        a,
        4,
      )
      line(
        [
          [16, -48],
          [22, -63],
        ],
        b,
        3,
      )
      disk(22, -63, 4, 4, trim)
      disk(0, -40, 24, 23, '#f2fbfa', b, 2)
      pair(() => box(22, -31, 8, 13, 11, a, white))
      disk(1, -40, 20, 17, night, a, 3.7)
      shape(b, [-18, -40], [-14, -50], [-6, -54], [10, -53], [-1, -47])
      disk(-9, -49, 5, 2.5, white)
      eyes(-37, '#88fff5', 6, 2, 3.7)
      shape(trim, [12, -51], [14, -47], [18, -46], [14, -45], [12, -41], [11, -45], [7, -46], [11, -47])
      break
    }
    case 5: {
      // Wide coral fins, round eyes and a curled tail.
      shape(b, [-11, -28], [12, -27], [12, -11], [23, -8], [22, -1], [3, 0], [-11, -10])
      shape(a, [10, -10], [17, -11], [23, -24], [26, -13], [34, -13], [28, -5], [18, -4])
      facet(0, -17, 12, 11, '#fff4bb')
      pair(() => {
        shape(b, [13, -43], [32, -56], [30, -39], [34, -34], [16, -24])
        shape(a, [14, -41], [32, -56], [25, -40], [30, -36], [16, -29])
        line(
          [
            [15, -36],
            [29, -46],
          ],
          trim,
          2,
        )
      })
      shape(a, [-15, -46], [-12, -67], [-1, -59], [4, -70], [10, -58], [20, -60], [13, -42])
      shape(trim, [-12, -67], [-1, -59], [4, -70], [4, -55], [10, -58], [17, -58], [9, -49])
      facet(0, -38, 20, 17, a, 9)
      facet(0, -29, 15, 8, '#c6ffe5', 8)
      pair(() => {
        disk(9, -38, 6.8, 7, white)
        disk(8, -38, 4.8, 5, night)
        disk(7, -40, 1.7, 1.7, white)
      })
      line(
        [
          [-4, -29],
          [0, -27],
          [5, -29],
        ],
        b,
        1.8,
      )
      break
    }
    case 6: {
      // Heavy square forge guardian with burning seams.
      boots('#474157', 14)
      pair(() => {
        box(22, -10, 14, 32, 14, '#373447', a)
        box(22, -30, 16, 6, 15, b, trim)
        box(22, -9, 15, 7, 15, a)
        shape('#ff723b', [17, -48], [18, -62], [23, -56], [26, -66], [28, -48])
      })
      box(0, -6, 32, 23, 17, b, a)
      box(0, -24, 38, 23, 22, '#373346', a)
      box(0, -29, 36, 10, 17, '#ff632c', '#ffcd38')
      box(0, -38, 39, 11, 19, a, trim)
      shape('#342a41', [-19, -46], [0, -42], [20, -47], [18, -39], [0, -35], [-18, -38])
      pair(() => shape('#fff6a1', [3, -40], [14, -42], [12, -38], [3, -37]))
      for (let x = -1; x <= 1; x++)
        line(
          [
            [x * 5, -31],
            [x * 5, -25],
          ],
          '#312b40',
          2.6,
        )
      box(0, -13, 22, 5, 11, a)
      break
    }
    case 7: {
      // Floating veil with a crescent and two separate ribbon tails.
      pair(() => shape(b, [10, -28], [27, -16], [20, -15], [29, -4], [8, -10]))
      shape(a, [-9, -28], [-17, -7], [-6, -11], [0, 1], [12, -9], [15, -23])
      shape(b, [0, 1], [12, -9], [15, -23], [4, -21])
      shape(b, [-27, -23], [-22, -44], [-6, -62], [17, -63], [9, -55], [23, -36], [25, -21], [0, -15])
      shape(a, [-27, -23], [-22, -44], [-6, -62], [17, -63], [0, -52], [-14, -35])
      shape(night, [-19, -31], [-10, -42], [0, -49], [15, -38], [19, -27], [0, -20])
      line(
        [
          [-23, -26],
          [-11, -42],
          [0, -50],
          [15, -39],
          [22, -25],
        ],
        trim,
        2.5,
      )
      eyes(-34, '#ffef97', 6, 2.4, 4.2)
      disk(-5, -60, 9, 9, trim)
      disk(-1.5, -63, 7.5, 7.5, b)
      break
    }
    case 8: {
      // Ice spires and a broad white fur ruff.
      hood()
      pair(() => {
        crystal(20, -10, 1.5, b)
        shape('#b7e5ff', [12, -27], [26, -60], [23, -29])
        shape(a, [11, -32], [14, -65], [21, -50], [16, -34])
      })
      shape(a, [-19, -35], [0, -71], [20, -34], [0, -21])
      shape(b, [-18, -36], [0, -71], [0, -22])
      shape(white, [0, -72], [9, -47], [0, -38], [-5, -47])
      face(-34, '#1a3458')
      eyes(-35, '#85f8ff', 6, 2.3, 2.9)
      for (let i = -2; i <= 2; i++) facet(i * 8, -18 - Math.abs(i) * 3, 8, 7, '#eefbff', 6)
      gem(0, -19, b)
      break
    }
    case 9: {
      // A striped wildcat with a mane, ivory tusks and a ringed tail.
      boots('#563042', 13)
      line(
        [
          [10, -12],
          [23, -8],
          [29, -12],
          [29, -24],
        ],
        b,
        8,
      )
      line(
        [
          [29, -23],
          [29, -28],
        ],
        trim,
        8,
      )
      facet(0, -18, 17, 13, b)
      pair(() => {
        shape(b, [7, -50], [27, -67], [24, -40], [29, -34], [19, -32], [23, -25], [9, -18])
        shape(a, [10, -50], [24, -63], [21, -43])
        shape('#7d3642', [12, -49], [21, -58], [18, -45])
      })
      facet(0, -37, 22, 19, a, 8, 0.38)
      pair(() => {
        shape(b, [21, -41], [12, -38], [21, -35])
        shape(night, [4, -37], [15, -42], [11, -34], [6, -33])
        disk(9, -37, 1.7, 2.2, '#fff683')
        facet(6, -28, 8, 6, '#ffe2ad')
        shape(white, [7, -27], [12, -27], [9, -17])
      })
      shape(b, [-5, -55], [5, -55], [0, -42])
      shape(night, [-5, -32], [5, -32], [0, -27])
      break
    }
  }
  // Preserve the class silhouette alongside each tribe's identifying features.
  const eyeLine = [-36, -27, -35, -34, -37, -38, -39, -34, -35, -37][f.f]
  if (u.type === 'spear' || u.type === 'tideguard') {
    const guard = u.type === 'tideguard'
    line(
      [
        [22, -1],
        [25, -56],
      ],
      '#72412e',
      4,
    )
    shape(trim, [23, -47], [4, -54], [23, -58])
    if (guard) {
      for (let x of [16, 25, 34])
        line(
          [
            [25, -46],
            [x, -54],
            [x, -63],
          ],
          gold,
          3,
        )
    }
    shape(white, [25, -70], [19, -57], [25, -52], [31, -57])
    shape('#81a7d3', [25, -70], [25, -52], [31, -57])
    disk(-14, -13, 11, 11, guard ? '#53e5ea' : b, gold, 2)
    seal(-14, -13, 7, f)
  } else if (u.type === 'defender') {
    group(-2, 0, 1, () => {
      c.scale(1, f.f === 1 ? 0.76 : 0.92)
      poly(
        [
          [-26, -26],
          [-9, -35],
          [11, -28],
          [10, -5],
          [-10, 1],
          [-26, -5],
        ],
        b,
        '#e1eeff',
        3,
      )
      shape(a, [-9, -32], [10, -27], [9, -7], [-9, -1])
      line(
        [
          [-24, -22],
          [-9, -27],
          [10, -22],
        ],
        trim,
        3,
      )
      seal(-8, -16, 9, f)
    })
    box(18, -6, 11, 14, 11, '#6c8099', trim)
  } else if (u.type === 'sword' || u.type === 'knight') {
    group(17, -12, 1, () => {
      c.rotate(0.3)
      poly(
        [
          [-5, -7],
          [-5, -36],
          [0, -46],
          [5, -36],
          [5, -7],
        ],
        white,
        night,
        1.2,
      )
      shape('#96c3eb', [0, -46], [5, -36], [5, -7], [0, -7])
      line(
        [
          [0, 0],
          [0, -8],
        ],
        '#744527',
        5,
      )
      line(
        [
          [-9, -9],
          [9, -9],
        ],
        gold,
        4,
      )
    })
    if (u.type === 'knight') {
      shape('#ff6541', [-6, -58], [-30, -71], [-26, -54], [-32, -55], [-18, -45])
      gem(-16, -47, gold)
    }
    disk(-14, -16, 12, 12, b, white, 2.3)
    seal(-14, -16, 7.5, f)
  } else if (u.type === 'longbow') {
    line(
      [
        [13, -59],
        [26, -49],
        [32, -36],
        [32, -22],
        [26, -12],
        [14, -2],
      ],
      night,
      7,
    )
    line(
      [
        [13, -59],
        [26, -49],
        [32, -36],
        [32, -22],
        [26, -12],
        [14, -2],
      ],
      '#ffb645',
      4.5,
    )
    line(
      [
        [13, -59],
        [15, -2],
      ],
      white,
      1.7,
    )
    line(
      [
        [-2, -23],
        [33, -31],
      ],
      white,
      2.8,
    )
    shape(trim, [35, -32], [25, -36], [27, -24])
    seal(-10, -13, 6.5, f)
  } else if (u.type === 'infantry') {
    pair(() => box(16, -6, 14, 15, 13, '#506947', a))
    poly(
      [
        [-15, -25],
        [16, -25],
        [13, -8],
        [0, -4],
        [-12, -8],
      ],
      '#394d46',
      '#91a874',
      2,
    )
    for (let i = -2; i <= 2; i++) box(i * 5, -10 - i, 4, 7, 4, trim)
    line(
      [
        [6, -10],
        [29, -38],
      ],
      night,
      6,
    )
    line(
      [
        [13, -18],
        [24, -32],
      ],
      '#a1b9cb',
      3,
    )
    seal(-8, -23, 6, f)
  } else if (u.type === 'dissident') {
    line(
      [
        [24, -3],
        [19, -65],
      ],
      '#643134',
      3,
    )
    shape('#e94745', [18, -64], [-16, -66], [-9, -59], [-28, -49], [19, -53])
    shape('#ffe39f', [8, -61], [-1, -59], [5, -55])
    shape('#ff6553', [-18, -21], [-6, -26], [16, -20], [7, -11], [-22, -4], [-14, -15])
    seal(1, -17, 6.5, f)
  } else if (u.type === 'guard') {
    if ([1, 2, 9].includes(f.trait)) disk(-17, -16, 13, 13, b, trim, 2)
    else if ([3, 6, 8].includes(f.trait)) box(-17, -2, 24, 22, 9, b, a)
    else
      poly(
        [
          [-27, -23],
          [-17, -28],
          [-6, -23],
          [-7, -10],
          [-17, -2],
          [-26, -10],
        ],
        b,
        trim,
        2,
      )
    seal(-17, -16, 8.5, f)
  } else if (u.type === 'mindbender') {
    disk(0, eyeLine - 14, 23, 7, null, '#a3ffff', 2.5)
    line(
      [
        [20, -2],
        [24, -45],
      ],
      '#ffde97',
      3,
    )
    disk(24, -46, 10, 8, '#692b97', '#ffce85', 2)
    disk(24, -46, 7, 4, '#aeffff')
    disk(24, -46, 2, 4, night)
  } else if (u.type === 'mage') {
    line(
      [
        [21, -3],
        [26, -46],
      ],
      '#663344',
      3.8,
    )
    crystal(26, -38, 1.14, '#ef8bff')
    pane(26, -48, 3, 6, white)
  } else if (u.type === 'archer') {
    line(
      [
        [18, -36],
        [27, -25],
        [27, -15],
        [18, -4],
      ],
      '#ffc867',
      3.6,
    )
    line(
      [
        [18, -36],
        [18, -4],
      ],
      white,
      1.4,
    )
  } else if (u.type === 'gunner' || u.type === 'dragoon') {
    line(
      [
        [-10, -7],
        [19, -30],
      ],
      '#6b3c27',
      7,
    )
    line(
      [
        [6, -20],
        [28, -37],
      ],
      '#3d405a',
      5,
    )
    line(
      [
        [16, -27],
        [21, -31],
      ],
      trim,
      5,
    )
  } else if (u.type === 'paradox') {
    pair(() => facet(21, -20, 10, 18, '#9348df', 6))
    facet(0, -20, 11, 11, '#413691', 4)
    facet(0, -20, 6, 6, '#8bfff9', 4)
    line(
      [
        [-16, eyeLine],
        [0, eyeLine + 4],
        [16, eyeLine],
      ],
      '#96ffff',
      4,
    )
    disk(0, eyeLine - 13, 24, 6, null, '#fa97ff', 2)
  } else if (u.type === 'robot') {
    pair(() => box(20, -4, 14, 21, 15, '#667998', a))
    box(0, -4, 24, 14, 14, '#596480', trim)
    line(
      [
        [-14, eyeLine - 1],
        [0, eyeLine + 1],
        [14, eyeLine - 1],
      ],
      night,
      9,
    )
    line(
      [
        [-12, eyeLine - 1],
        [0, eyeLine + 1],
        [12, eyeLine - 1],
      ],
      '#89ffff',
      3,
    )
    seal(0, -16, 6, f)
  } else if (u.type === 'scout') {
    pair(() => {
      disk(6, eyeLine, 6, 6, night, trim, 2)
      disk(5, eyeLine - 1, 2.3, 2.3, '#a7efff')
    })
    seal(-12, -15, 6, f)
  } else seal(-9, -13, 6, f)
}
export function portrait(context, f, type = 'guard', scale = 1) {
  c = context
  c.save()
  c.translate(c.canvas.width / 2, c.canvas.height * 0.91)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.scale(scale * 0.97, scale * 0.97)
  if (type === 'raft') c.translate(0, -10)
  model(f, { type })
  c.restore()
}
export const elevation = (t) => (!t.seen ? landHeight : t.type === 'water' ? 0 : t.type === 'peak' ? 16 : landHeight)
// Reuse irregular triangle fans so the ground stays fixed while panning and zooming.
const groundPatterns = Array.from({ length: 128 }, (_, i) => {
  const rng = random(9587 + i)
  const center = [(rng() - 0.5) * 32, (rng() - 0.5) * 20]
  const rim = []
  for (const [j, a] of corners.entries()) {
    rim.push(a)
    if (rng() < 0.45) {
      const b = corners[(j + 1) % 4]
      const f = 0.25 + rng() * 0.5
      rim.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
    }
  }
  const light = rng() * 6 - 3
  return rim.map((a, j) => ({
    points: [a, rim[(j + 1) % rim.length], center],
    shade: Math.round(light + rng() * 13 - 6.5),
  }))
})

const shallows = ['#66c9ee', '#70d2f2', '#7bdaf6']
const ocean = ['#398adb', '#449ce5', '#54acec']

// Each bit marks an edge facing land or shallower water.
const shelves = Array.from({ length: 16 }, (_, mask) => {
  const point = (q, r) => [(q - r) * halfWidth, (q + r - 1) * step]
  return [0.12, 0.27].map(depth => {
    const top = mask & 1 ? depth : 0
    const right = mask & 2 ? 1 - depth : 1
    const bottom = mask & 4 ? 1 - depth : 1
    const left = mask & 8 ? depth : 0
    return [point(left, top), point(right, top), point(right, bottom), point(left, bottom)]
  })
})

function waterSurface(w, t, overlap) {
  const coast = isCoast(w, t)
  const colors = coast ? shallows : ocean
  let mask = 0
  for (const i of t.n) {
    const a = w.tiles[i]
    if (!a.seen || (a.q !== t.q && a.r !== t.r)) continue
    if ((a.type === 'water' || a.bridge) && (coast || !isCoast(w, a))) continue
    if (a.r < t.r) mask |= 1
    else if (a.q > t.q) mask |= 2
    else if (a.r > t.r) mask |= 4
    else mask |= 8
  }
  if (!mask) return poly(corners, colors[0], colors[0], overlap)
  poly(corners, colors[2], colors[2], overlap)
  poly(shelves[mask][0], colors[1], colors[1], overlap)
  poly(shelves[mask][1], colors[0], colors[0], overlap)
}

function terrain(w, t, pal, zoom) {
  let water = t.seen && (t.type === 'water' || !!t.bridge),
    ice = t.seen && t.type === 'ice',
    // Keep the hidden base at sea level so it cannot paint over a surveyed coast.
    h = t.seen ? elevation(t) : 0
  let [x, y] = pos(t)
  const exposed = !t.seen
  const col = exposed ? '#d4e4f3' : ice ? '#a0e5fa' : pal[0]
  let basecol = water ? '#245599' : ice ? '#529cd1' : exposed ? '#a1bbd7' : '#c58b57'
  let base = h + 29
  group(x, y - h, 1, () => {
    for (let i = 1; i <= 2; i++) {
      let a = corners[i],
        b = corners[i + 1],
        down = (v, k) => [v[0], v[1] + k]
      poly([a, b, down(b, base), down(a, base)], tint(basecol, i === 1 ? -21 : 4), tint(basecol, -19), 0.72)
      if (water) {
        poly([a, b, down(b, 4), down(a, 4)], i === 1 ? '#277bc4' : '#3791c9')
        line([down(a, base), down(b, base)], '#488cd4', 1)
      } else if (ice) {
        poly([a, b, down(b, 10), down(a, 10)], i === 1 ? '#53b7e8' : '#82dbf9')
        poly([a, b, down(b, 3), down(a, 3)], '#e9fdff')
      } else {
        poly([a, b, down(b, 9), down(a, 9)], exposed ? '#ccdeef' : i === 1 ? '#d89a5b' : '#ffd080')
        poly([a, b, down(b, 3.8), down(a, 3.8)], tint(col, i === 1 ? -60 : -36))
      }
    }
    if (exposed) {
      poly(corners, '#d0e1f2', '#c2d8ed', 1)
      return
    }
    const overlap = 1.3 / (zoom || 1)
    if (water) return waterSurface(w, t, overlap)
    poly(corners, col, col, overlap)
    const pattern = groundPatterns[Math.imul(t.i + 1, 0x9e3779b1) >>> 25]
    for (const { points, shade } of pattern) poly(points, tint(col, shade))
  })
}
// Low-poly cumulus with an icy underside, a sunlit cap and a soft shadow.
// Only seed and tile index participate, never the hidden terrain.
function cloudPuff(x, y, w, h, light) {
  const rim = [
    [-1, 0.06],
    [-0.86, -0.5],
    [-0.49, -0.87],
    [0.02, -1],
    [0.64, -0.77],
    [0.96, -0.24],
    [1, 0.24],
    [0.63, 0.65],
    [0.08, 0.8],
    [-0.56, 0.68],
    [-0.9, 0.42],
  ]
  const pts = rim.map(([a, b]) => [x + a * w, y + b * h])
  const top = [x - 0.25 * w, y - 0.26 * h]
  const low = [x + 0.31 * w, y + 0.24 * h]
  poly(pts, light ? '#f1f8ff' : '#e9f4ff')
  poly([pts[4], pts[5], pts[6], pts[7], low, top], light ? '#e5f0fc' : '#daeafb')
  poly([pts[6], pts[7], pts[8], pts[9], pts[10], low], light ? '#d6e7f8' : '#cadaef')
  poly([pts[9], pts[10], pts[0], pts[1], top, low], light ? '#edf7ff' : '#e6f2ff')
  poly([pts[0], pts[1], pts[2], pts[3], pts[4], top], light ? '#ffffff' : '#f7fbff')
}
// Every cloud shares its rim with the next tile. At the frontier the rim
// rests on the surveyed surface. Only the interior of the fog bank rises.
const fogSides = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export function fogRim(w, t) {
  const heights = fogSides.map(([q, r]) => {
    const n = at(w, t.q + q, t.r + r)
    return n?.seen ? elevation(n) : null
  })
  const levels = corners.map(([x, y], i) => {
    // A diagonal contact changes the height of this vertex on all three
    // hidden tiles, even when neither of this tile's edges touches land.
    const n = at(w, t.q + Math.sign(x + y), t.r + Math.sign(y - x))
    return Math.min(heights[i] ?? 22, heights[(i + 3) % 4] ?? 22, n?.seen ? elevation(n) : 22)
  })
  const point = (i, h) => [corners[i][0], corners[i][1] - (h ?? levels[i])]
  return heights.map((h, i) => [point(i, h), point((i + 1) % 4, h)])
}
const interiorRim = corners.map(([x, y], i) => {
  const [u, v] = corners[(i + 1) % 4]
  return [
    [x, y - 22],
    [u, v - 22],
  ]
})
function fog(w, t, rng) {
  const [x, y] = pos(t)
  const rim = t.n.some((i) => w.tiles[i].seen) ? fogRim(w, t) : interiorRim
  group(x, y, 1, () => {
    // Clip only the walked surface. A cloud in front meets the grass at
    // its top edge and covers the exposed dirt below it, even on a coast.
    for (const i of t.n) {
      const a = w.tiles[i]
      if (!a.seen) continue
      const [u, v] = pos(a)
      const dx = u - x,
        dy = v - y - elevation(a)
      c.beginPath()
      c.rect(-72, -80, 144, 136)
      c.moveTo(dx, dy - step)
      c.lineTo(dx + 50, dy)
      c.lineTo(dx, dy + step)
      c.lineTo(dx - 50, dy)
      c.closePath()
      c.clip('evenodd')
    }
    const boundary = rim.flat()
    const top = Math.max(rim[0][0][1], rim[3][1][1])
    const z = Math.min(24 + rng() * 3, -top - 16)
    // Fill down to the board only on the outer edge, never between tiles.
    for (const i of [1, 2]) {
      const [q, r] = fogSides[i]
      if (!at(w, t.q + q, t.r + r))
        poly([...rim[i], corners[i + 1], corners[i]], i === 1 ? '#c4d9ee' : '#d1e5f6')
    }
    poly(boundary, '#eaf4ff', '#eaf4ff', 1.15)
    const crest = [rng() * 8 - 4, -z]
    const inner = boundary.map(([a, b]) => [a * 0.52, (b - z) * 0.5 - 4])
    for (let i = 0; i < 4; i++) {
      const [a, b] = rim[i],
        m = inner[2 * i],
        n = inner[2 * i + 1]
      poly([a, b, n, m], ['#f7fbff', '#d4e5fa', '#e2efff', '#fff'][i])
      poly([m, n, crest], ['#fff', '#e3efff', '#f4faff', '#f4f9ff'][i])
    }
    path(boundary)
    c.clip()
    const flip = rng() < 0.5 ? -1 : 1
    cloudPuff(-flip * 21, 1 - z, 23 + rng() * 5, 11 + rng() * 5, false)
    cloudPuff(flip * 19, 1 - z, 23 + rng() * 6, 13 + rng() * 6, true)
    cloudPuff(5 - rng() * 10, -5 - z, 22 + rng() * 6, 16 + rng() * 8, true)
    cloudPuff(flip * (rng() * 11), 14 - z, 17 + rng() * 6, 10 + rng() * 4, rng() < 0.5)
  })
}
// Render whole silhouettes once, with no ground shadows or water ripples.
// Bound the cache across campaigns and keep the original vector art at high zoom.
const sprites = new Map()
function sprite(key, x, y, size, draw, effect) {
  if (!sprites.has(key)) {
    const board = c
    const makeLayer = () => {
      const layer = board.canvas.ownerDocument.createElement('canvas')
      layer.width = layer.height = size * 3
      return layer
    }
    const mask = makeLayer()
    try {
      c = mask.getContext('2d')
      c.scale(3, 3)
      c.translate(-x, -y)
      c.lineJoin = c.lineCap = 'round'
      draw()
      if (effect === 'spent') {
        c.globalCompositeOperation = 'source-atop'
        c.fillStyle = '#78829299'
      } else {
        c.globalCompositeOperation = 'source-in'
        c.fillStyle = effect === 'ready' ? '#eaffff' : '#fffbd0'
      }
      c.fillRect(x, y, size, size)
    } finally {
      c = board
    }
    let layer = mask
    if (effect !== 'spent') {
      layer = makeLayer()
      const glow = layer.getContext('2d')
      const ready = effect === 'ready'
      glow.shadowColor = ready ? '#46efffc9' : '#ffd445'
      glow.shadowBlur = ready ? 10 : 12
      for (let i = 0; i < 8; i++) {
        const angle = (i * tau) / 8,
          d = ready ? 3.6 : 3.5
        glow.drawImage(mask, d * Math.cos(angle), d * Math.sin(angle))
      }
    }
    if (sprites.size >= 48) sprites.delete(sprites.keys().next().value)
    sprites.set(key, layer)
  }
  c.drawImage(sprites.get(key), x, y, size, size)
}
function ripples(time) {
  for (const side of [-1, 1]) {
    const u = 13 * side + 5 * Math.sin(time * 1.4)
    const y = 7 * side + Math.sin(time * 2.1)
    const r = 5 + 3.5 * Math.sin(time * 2 + side)
    c.globalAlpha = 0.25 + 0.22 * Math.cos(1.75 * time + side)
    line([[u - r, y], [u, y - 1.4], [u + r * 0.5, y], [u + r, y - 0.4]], '#e1ffff', 1.7)
    line([[u - 1, y + 3], [u + 3, y + 3]], '#a1faff', 1.3)
  }
}
const waveTile = (t) => t.type === 'water' && !t.res && t.i % 3 === 1
const animatedWorks = new Set(['port', 'windmill', 'forge', 'sawmill', 'factory'])
function tileMotion(s, w, t, view, front) {
  if (!view?.ambient || view.dest.has(t.i)) return
  if (!animatedWorks.has(t.work) && t.site !== 'ruin' && !waveTile(t)) return
  if (visibleUnitAt(w, human(s), t)) return
  if (front?.seen && (front.city || industries[front.work] || front.type === 'peak')) return
  return { parts: view.ambient, phase: (t.i * 3.71) % 20 }
}
function feature(s, w, t, pal, harvestable, view) {
  let [x, y] = pos(t)
  if (!t.seen) return
  group(x, y - elevation(t), 1, () => {
    if (t.city) return
    if (t.bridge) {
      const d = t.bridge === 'q' ? 1 : -1
      const span = (s, a) => [d * (s - a), 0.64 * (s + a)]
      for (let i = -25; i < 25; i += 5)
        poly([span(i, -9), span(i + 5, -9), span(i + 5, 9), span(i, 9)], '#deb177', '#754735', 1)
      for (const side of [-10, 10]) {
        line([span(-25, side), span(25, side)], '#694027', 3)
        for (const j of [-23, 0, 23]) {
          const [x, y] = span(j, side)
          box(x, y, 4, 8, 4, '#864726', '#fac675')
        }
      }
      return
    }
    if (t.work === 'farm') return farm(t, w.tiles[t.parent])
    const front = view && at(w, t.q + 1, t.r + 1)
    const motion = tileMotion(s, w, t, view, front)
    // Leave a chimney or roof visible beside the higher city in front.
    if (front?.seen && front.city?.level >= 3 && view.selected !== t.i && t.type !== 'water' &&
        (industries[t.work] || t.site || t.work === 'school' || monuments[t.work])) {
      c.translate(-19, -6)
      c.scale(0.86, 0.86)
    }
    if (t.work === 'port') return harbor(w, t, view && visibleUnitAt(w, human(s), t), motion)
    if (industries[t.work])
      return industry(t.work, w.tiles[t.parent]?.seen ? workLevel(w, t) : 1, view?.growth?.get(t.i), motion)
    if ((t.work && t.type !== 'peak') || t.site) return structure(t, pal, motion)
    if (motion && waveTile(t)) movingPart(motion, ripples)
    const rng = random(s.seed + 73 * t.i)
    if (t.type === 'peak') {
      mountain(10, -6, 0.89, tint(pal[6], -17))
      mountain(-8, 1, 0.78 + rng() * 0.46, pal[6])
      if (t.work) return structure(t, pal)
    } else if (t.type === 'forest') {
      localForest(t, pal, rng)
    }
    if (harvestable && c.canvas.ownerDocument)
      sprite(t.res + Math.floor(t.zone / 10), -38, -43, 76, () => goods(t, true), 'resource')
    goods(t)
  })
}
// A tile portrait uses the same terrain, structure and seed as its map square.
export function tilePortrait(context, s, w, t) {
  c = context
  const [x, y] = pos(t),
    pal = localPalette(t.zone)
  const landmark = industries[t.work] || t.work === 'temple' || monuments[t.work]
  let [baseline, scale] = landmark ? [0.68, 1] : [0.63, 1.16]
  if (t.city) {
    const size = citySize(t.city.level)
    const top = ((s.players[t.city.owner].age >= 5 ? 70 : 67) + size.rise) * size.height
    scale = Math.min(1.16, (c.canvas.height - 8) / (top + 36))
    baseline = 1 - (36 * scale + 4) / c.canvas.height
  }
  group(c.canvas.width / 2, c.canvas.height * baseline, scale, () => {
    c.lineJoin = c.lineCap = 'round'
    c.translate(-x, elevation(t) - y)
    terrain(w, t, pal)
    if (t.city) {
      const p = s.players[t.city.owner]
      group(x, y - elevation(t), 1, () => skyline(t, faction(p), p.age, pal))
    } else feature(s, w, t, pal, false)
  })
}
// Keep the plate on the front edge, even with units on all three adjacent tiles.
export function cityLabelOffset(t, w, viewer, span, dest) {
  let left = 50,
    right = 50,
    y = 21
  for (const i of t.n) {
    const a = w.tiles[i]
    if (!a.seen || a.q + a.r <= t.q + t.r) continue
    const unit = visibleUnitAt(w, viewer, a)
    if (a.q !== t.q && a.r !== t.r) {
      if (unit || a.city || a.site || a.type === 'peak') y = 15
      continue
    }
    const margin = unit ? 27 : a.city || a.site || a.work ? 31 : a.res ? 24 : dest.has(i) ? 12 : 0
    if (a.q === t.q) left -= margin
    else right -= margin
  }
  const width = Math.min(span, left + right, 2 * (Math.min(left, right) + 10))
  const x = Math.max(width / 2 - left, Math.min(0, right - width / 2))
  return [x, y, width]
}
const cityFont = '600 11.5px -apple-system, BlinkMacSystemFont, sans-serif'
const tradeSpace = (city) => (city?.owner === 0 && city.trade > 0 ? 14 : 0)
const cityLabelWidth = (text, city) => c.measureText(text).width + (city.home ? 24 : 12) + tradeSpace(city)
function cityNameplate(s, w, t, x, y, k, dest) {
  const city = t.city
  const zoom = Math.min(1.15, Math.max(0.64, 1 / k))
  const name = k < 0.55 ? city.name.slice(0, 3) : city.name
  let text = name + ' ' + city.level
  c.font = cityFont
  const measure = () => cityLabelWidth(text, city) * zoom
  let span = measure()
  const [dx, dy, width] = cityLabelOffset(t, w, human(s), span, dest)
  if (span > width * 1.4) {
    text = name.slice(0, 3) + ' ' + city.level
    span = measure()
  }
  const squeeze = Math.min(1, width / span)
  group(x + dx, y + dy, zoom, () => {
    c.scale(squeeze, 1)
    label(0, 0, text, faction(s.players[city.owner]).color, 11.5, '#10223cdd', city.home, city)
  })
}
function label(x, y, text, color, size = 13, bg = '#13253ddd', emblem = false, city = null) {
  c.save()
  c.translate(x, y)
  c.font = city ? cityFont : 'bold ' + size + 'px -apple-system, BlinkMacSystemFont, sans-serif'
  const width = city ? cityLabelWidth(text, city) : c.measureText(text).width + (emblem ? 34 : 19),
    h = city ? 17 : size + 10
  c.shadowColor = '#091b3e74'
  c.shadowBlur = city ? 2 : 5
  c.shadowOffsetY = city ? 1 : 3
  c.beginPath()
  c.roundRect(-width / 2, -h / 2, width, h, h * 0.42)
  c.fillStyle = bg
  c.fill()
  c.shadowColor = 'transparent'
  c.lineWidth = city ? 0.9 : 1.35
  c.strokeStyle = color
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = '#fffce9'
  const trade = tradeSpace(city)
  c.fillText(text, (emblem ? (city ? 6 : 7) : 0) - trade / 2, 0.3)
  if (trade) {
    const x = width / 2 - 10
    for (const d of [-1, 1])
      line([[x - 4.5 * d, -2 * d], [x + 4.5 * d, -2 * d], [x + 2 * d, -4.5 * d]], '#65ffd0', 1.8)
  }
  if (emblem)
    group(-width / 2 + (city ? 9 : 14), -0.6, city ? 0.57 : 0.76, () =>
      poly(
        [
          [-8, -5],
          [-4, -1],
          [0, -7],
          [4, -1],
          [8, -5],
          [6, 5],
          [-6, 5],
        ],
        '#ffd162',
      ),
    )
  if (city?.owner === 0) {
    const total = capacity(city)
    const w = Math.min(69, width - 8),
      left = -w / 2,
      top = h / 2 + 1
    c.beginPath()
    c.roundRect(left, top, w, 3.6, 1.8)
    c.fillStyle = '#d7e2f0'
    c.fill()
    c.save()
    c.clip()
    c.fillStyle = '#23e2b0'
    c.fillRect(left, top, (w * city.pop) / total, 3.6)
    if (w / total > 4)
      for (let i = 1; i < total; i++) {
        const x = left + (w * i) / total
        line(
          [
            [x, top],
            [x, top + 3.6],
          ],
          '#203650',
          1,
        )
      }
    c.restore()
    c.beginPath()
    c.roundRect(left, top, w, 3.6, 1.8)
    c.strokeStyle = '#10223c'
    c.stroke()
  }
  c.restore()
}
function badge(x, y, col, symbol) {
  disk(x, y, 10, 10, dark, col, 1.6)
  c.font = '800 13px -apple-system,sans-serif'
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.fillStyle = col
  c.fillText(symbol, x, y)
}
function ground(t) {
  const [x, y] = pos(t)
  return [x, y - elevation(t)]
}
function drawRoads(s, w, visible, territory) {
  const paths = [[], [], []]
  const junction = (t) => t?.seen && (t.road || t.city || t.work === 'port')
  const era = (t) => {
    const age = s.players[territory[t.i]?.city.owner ?? t.builder]?.age ?? 0
    return age >= 4 ? 2 : age >= 2 ? 1 : 0
  }
  for (const t of visible) {
    if (!t.seen || !t.road) continue
    const start = ground(t), style = era(t)
    let linked = false
    for (const v of around(w, t)) {
      if (!junction(v)) continue
      linked = true
      if (v.road && v.i < t.i) continue
      if (v.q !== t.q && v.r !== t.r && junction(at(w, v.q, t.r)) && junction(at(w, t.q, v.r))) continue
      const end = ground(v)
      if (v.road && style !== era(v)) {
        const mid = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2]
        paths[style].push([start, mid])
        paths[era(v)].push([mid, end])
      } else paths[style].push([start, end])
    }
    if (!linked) {
      const [x, y] = start
      paths[style].push([[x - 14, y + 9], [x + 14, y - 9]])
    }
  }
  const styles = [
    [['#895335', 9], ['#f6ca84', 6.7], ['#c98b54', 1.5, [1, 5]]],
    [['#665462', 11], ['#e5d7bc', 8.6], ['#a39693', 6.5], ['#e8e2d5', 5.6, [1, 6]]],
    [['#25354d', 12], ['#d9e3e2', 10], ['#506076', 8], ['#ffe28e', 1.5, [6, 6]]],
  ]
  c.save()
  for (const [i, segments] of paths.entries()) {
    if (!segments.length) continue
    c.beginPath()
    for (const [a, b] of segments) {
      c.moveTo(...a)
      c.lineTo(...b)
    }
    for (const [ink, width, dash = []] of styles[i]) {
      c.setLineDash(dash)
      c.strokeStyle = ink
      c.lineWidth = width
      c.stroke()
    }
  }
  c.restore()
}
function flames(x, y, time) {
  group(x, y, 1, () => {
    glow(0, -8, 28, '#ff5722cb')
    for (let i = -1; i <= 1; i++) {
      const height = 24 - Math.abs(i) * 8 + Math.sin(time * 9 + i * 4) * 4
      const x = i * 8,
        tip = x + 3 * Math.cos(time * 6 + i)
      poly(
        [
          [x - 7, -6],
          [tip, -height],
          [x + 7, -5],
          [x, 2],
        ],
        '#ff5317',
        '#912826',
        1.4,
      )
      poly(
        [
          [x - 5, -5],
          [tip, -height * 0.68],
          [x + 4, -4],
          [x, 0],
        ],
        '#ffda44',
      )
      disk(x, -4, 2.5, 4, '#fffbc3')
      const spark = (time * 19 + (i + 1) * 8) % 24
      disk(tip + spark * 0.3, -15 - spark, 1.6, 2, '#ffe57c')
    }
  })
}
export function paintAmbient(ctx, view, time) {
  c = ctx
  c.save()
  c.lineJoin = c.lineCap = 'round'
  for (const part of view.ambient) {
    c.save()
    part(time / 1000, ctx)
    c.restore()
  }
  c.restore()
}
export function paintFires(ctx, view, time) {
  c = ctx
  c.save()
  c.translate(view.x, view.y)
  c.scale(view.k, view.k)
  for (const { x, y, seed } of view.fires) flames(x, y, time / 1000 + seed)
  c.restore()
}
// Fade the entire skyline as one object so the selected tile shows through.
let cityLayer
function drawSkyline(t, p, pal, behind, growth) {
  const draw = () => skyline(t, faction(p), p.age, pal, growth)
  if (!behind || !c.canvas.ownerDocument) return draw()
  if (!cityLayer) {
    cityLayer = c.canvas.ownerDocument.createElement('canvas')
    cityLayer.width = 300
    cityLayer.height = 690
  }
  const board = c
  try {
    c = cityLayer.getContext('2d')
    c.setTransform(3, 0, 0, 3, 150, 600)
    c.clearRect(-50, -200, 100, 230)
    c.lineJoin = c.lineCap = 'round'
    draw()
  } finally {
    c = board
  }
  c.save()
  c.globalAlpha = 0.25
  c.drawImage(cityLayer, -50, -200, 100, 230)
  c.restore()
}
export function paintBoard(ctx, s, w, view) {
  c = ctx
  const { x, y, k, selected, dest, victims, dropping, moving } = view
  let seats = w.tiles.filter((v) => v.city)
  const territory = []
  let dom = w.tiles.map((t) => {
    if (!t.seen) return
    let holder = influence(w, t, seats)
    territory[t.i] = holder
    if (holder) return { ...faction(s.players[holder.city.owner]), owner: holder.city.owner }
  })
  c.save()
  c.translate(x, y)
  c.scale(k, k)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  const visible = w.tiles.filter((t) => {
    let [u, v] = pos(t)
    return (
      x + (u + 65) * k >= 0 &&
      x + (u - 65) * k < (view.width ?? c.canvas.width) &&
      y + (v + 80) * k >= 0 &&
      y + (v - (t.city && t.seen ? 230 : 120)) * k < (view.height ?? c.canvas.height)
    )
  })
  const sorted = visible.slice().sort((a, b) => a.q + a.r - (b.q + b.r))
  for (let t of sorted) terrain(w, t, localPalette(t.zone), k)
  drawRoads(s, w, visible, territory)
  // Mist sits behind every explored landmark, border and interaction marker.
  for (const t of sorted) if (!t.seen) fog(w, t, random(s.seed + 73 * t.i))
  for (let t of w.tiles) {
    let [u, v] = pos(t),
      active = t.seen && t.i === selected,
      on = dest.has(t.i),
      hurt = victims.has(t.i)
    if (!active && !on && !hurt) continue
    group(u, v - elevation(t), 0.94, () => {
      let col = active ? '#fff3ac' : hurt ? '#ff6657' : dropping ? '#d5ff5f' : '#f1ffff'
      if (active || hurt) {
        poly(corners, active ? '#fff5b053' : '#ff553440', active ? '#80542c' : '#5b182c', 6)
        poly(corners, null, col, active ? 3 : 2)
      }
    })
  }
  // The warm key light comes from the upper left. Ground contact stays visible at any zoom.
  for (let t of sorted) {
    if (!t.seen) continue
    const [u, v] = pos(t),
      h = elevation(t)
    let size = t.city
      ? 40
      : t.type === 'peak'
        ? 37
        : t.type === 'forest'
          ? 34
          : t.site
            ? 29
            : t.work
              ? 23
              : t.res
                ? 18
                : 0
    if (size)
      group(u, v - h, 1, () => {
        c.save()
        c.rotate(0.24)
        let a = c.createRadialGradient(7, 0, 0, 7, 0, size * 1.37)
        a.addColorStop(0, '#10253f81')
        a.addColorStop(0.64, '#10254245')
        a.addColorStop(1, '#10234100')
        c.scale(1, 0.52)
        disk(9, 0, size * 1.42, size * 1.42, a)
        c.restore()
      })
  }
  const seat = w.tiles[selected]
  drawBorders(visible, w, dom, territory, seat, view)
  view.fires = []
  view.ambient = view.animate && !view.reduced && !view.plan && k >= 0.48 ? [] : null
  for (let row = -2 * w.radius; row <= 2 * w.radius; row++) {
    for (let t of visible)
      if (t.r + t.q === row) {
        let pal = localPalette(t.zone)
        let [u, v] = pos(t)
        if (view.plan && t.seen && !t.city && !t.site) c.globalAlpha = 0.31
        if (t.city && t.seen) {
          let p = s.players[t.city.owner]
          const occupied = visibleUnitAt(w, human(s), t)
          if (occupation(t, occupied, s.players[occupied?.owner])) {
            view.fires.push({ x: u - 24, y: v - elevation(t) - 12, seed: t.i })
          }
          group(u - (occupied ? 10 : 0), v - elevation(t), occupied ? 0.87 : 1, () => {
            if (view.bounce?.tile === t.i) {
              const lift = view.bounce.lift
              c.translate(0, -lift)
              c.scale(1 - lift * 0.003, 1 + lift * 0.006)
            }
            const behind = at(w, t.q - 1, t.r - 1)
            const focus = behind?.seen && (behind === seat || view.growth?.has(behind.i))
            drawSkyline(t, p, pal, focus, view.growth?.get(t.i))
            if (t.city.bonuses.includes('wall')) {
              for (let i = -4; i <= 4; i++) {
                const h = i % 2 === 0 ? 17 : 12
                box(i * 9, 21 - Math.abs(i) * 4, 11, h, 9, '#a6b3bf', '#f3ece1')
              }
            }
          })
          if (view.reduced && occupation(t, occupied, s.players[occupied?.owner]))
            flames(u - 24, v - elevation(t) - 12, 0)
        } else if (t.seen) {
          const harvestable = t.res && developmentHint(s, w, human(s), t, territory[t.i] || null)
          feature(s, w, t, pal, harvestable, view)
        }
        c.globalAlpha = 1
      }
  }
  // Keep small pieces legible behind the trees and rooftops one row ahead.
  for (const t of sorted) {
    if (!t.seen) continue
    const unit = visibleUnitAt(w, human(s), t)
    if (unit && !moving?.has(unit.id)) {
      const active = t.i === selected && !view.tileOnly
      drawUnit(s, w, t, unit, active, k)
      if (view.ambient && k >= 0.72 && !unit.frozen) unitMotion(t, unit, view, active)
    }
  }
  for (let t of w.tiles) {
    if (!t.seen) continue
    let [u, v] = pos(t)
    v -= elevation(t)
    if (t.city) cityNameplate(s, w, t, u, v, k, dest)
    if (victims.has(t.i) && view.preview !== t.i)
      badge(u, v - targetOffset(t, visibleUnitAt(w, human(s), t)), '#ff6357', '!')
  }
  for (const i of dest) {
    const t = w.tiles[i]
    let [u, v] = pos(t)
    v -= elevation(t)
    disk(u, v, 9.2, 7.6, '#131725', '#fffdf4', 1.8)
    disk(u, v, 5.2, 4.3, dropping ? '#d9ff42' : '#79efff')
  }
  c.restore()
}
function transport(f, boat, active) {
  const rim = active ? '#fff9a5' : '#302449'
  disk(0, 1, 35, 9, '#7af4ff8c')
  line(
    [
      [-31, 3],
      [-9, 6],
      [18, 4],
      [32, 0],
    ],
    '#d2fbff',
    2.5,
  )
  if (boat === 'raft' || !boat) {
    // Flat log deck and a single pennant, without a rider.
    for (let i = -2; i <= 2; i++) {
      const x = i * 8,
        y = i * 3.4
      line(
        [
          [x + 13, y - 14],
          [x - 13, y - 2],
        ],
        rim,
        9,
      )
      line(
        [
          [x + 13, y - 14],
          [x - 13, y - 2],
        ],
        i % 2 ? '#c3743a' : '#e39b4a',
        6,
      )
      disk(x - 13, y - 2, 3.6, 3.3, '#ffd395', '#723921', 1)
    }
    for (let d of [-1, 1])
      line(
        [
          [-19 + 7 * d, -17 - 3 * d],
          [18 + 7 * d, 0 - 3 * d],
        ],
        '#f6d694',
        2,
      )
    standard(-5, -9, f)
    return
  }
  if (boat === 'skiff') {
    line(
      [
        [-5, -10],
        [-5, -65],
      ],
      '#56324d',
      3.3,
    )
    poly(
      [
        [-7, -60],
        [-31, -22],
        [-7, -24],
      ],
      '#fff9cb',
      rim,
      1.6,
    )
    poly(
      [
        [-3, -58],
        [26, -23],
        [-3, -25],
      ],
      f.color,
      f.dark,
      2,
    )
    poly(
      [
        [-3, -58],
        [26, -23],
        [13, -25],
      ],
      f.dark,
    )
    seal(5, -33, 6.5, f)
    poly(
      [
        [-5, -67],
        [14, -63],
        [-5, -57],
      ],
      f.trim,
    )
    poly(
      [
        [-33, -18],
        [-11, -12],
        [15, -12],
        [34, -24],
        [26, -6],
        [10, 1],
        [-20, -1],
      ],
      f.dark,
      rim,
      2.5,
    )
    line(
      [
        [-30, -15],
        [-15, -11],
        [17, -11],
        [32, -20],
      ],
      f.color,
      4,
    )
  } else if (boat === 'rammer') {
    for (let x = -21; x <= 12; x += 8)
      line(
        [
          [x, -10],
          [x - 9, 5],
        ],
        '#6d3a23',
        4.5,
      )
    poly(
      [
        [-32, -25],
        [-20, -17],
        [12, -17],
        [23, -37],
        [29, -36],
        [25, -17],
        [32, -13],
        [17, -2],
        [-20, -3],
      ],
      f.dark,
      rim,
      2,
    )
    poly(
      [
        [16, -11],
        [35, -18],
        [21, -4],
      ],
      '#ffce6b',
      rim,
      1.6,
    )
    poly(
      [
        [12, -18],
        [23, -37],
        [29, -36],
        [32, -27],
        [23, -26],
      ],
      f.color,
    )
    disk(25, -31, 2, 2, '#fffaac')
    standard(-21, -19, f)
    for (const x of [-19, -7, 5]) disk(x, -12, 5.4, 5.4, f.color, f.trim, 1.6)
    seal(-7, -12, 6.8, f)
  } else {
    box(-6, -17, 22, 21, 14, f.dark, f.color)
    box(-5, -30, 29, 7, 12, '#657696', '#d1ebfb')
    for (let x of [-14, -8, -2, 4]) disk(x, -36, 1.8, 1.8, '#fffdb1')
    standard(-10, -40, f)
    for (let x of [-22, 17]) {
      box(x, -14, 16, 10, 10, f.color, '#9bb4d3')
      line(
        [
          [x + 3, -24],
          [x + 15, -31],
        ],
        '#20334d',
        5.5,
      )
      disk(x + 15, -31, 2.4, 2.4, f.trim)
    }
    poly(
      [
        [-35, -21],
        [10, -18],
        [35, -24],
        [22, -4],
        [1, 1],
        [-28, -5],
      ],
      '#34455c',
      rim,
      2,
    )
    line(
      [
        [-33, -18],
        [11, -15],
        [32, -21],
      ],
      f.color,
      4,
    )
    for (let x = -23; x < 21; x += 7) disk(x, -9, 1.8, 1.8, '#ffe6a2')
    seal(-8, -15, 7, f)
  }
}
// The engine removes the hull as soon as a landing is ordered. Retain its
// appearance for the water portion of that move, without changing save data.
const lastHull = new WeakMap()
// Map scale is independent of portrait and research art.
export function unitScale(u) {
  if (u.boat) return u.boat === 'battleship' ? 0.9 : 0.79
  return troops[u.type][8] === 'elite' ? 1 : 0.53
}
export const targetOffset = (t, u) => (t.city ? 76 : u ? 14 + 64 * unitScale(u) : 61)
export const garrison = (t) => !!t.city || t.site === 'village'

// Single-color glyphs have deliberately open shapes at small map sizes.
const unitMarks = {
  guard: 'M3 2L14 13M2 5L5 2M13 2L2 13M11 2L14 5M1 10L5 14M11 14L15 10',
  scout: 'M1 8Q8 -2 15 8Q8 18 1 8ZM6 8A2 2 0 1 0 10 8A2 2 0 1 0 6 8',
  archer: 'M3 2Q14 1 14 13L3 2M2 14L12 4M8 4H12V8',
  rider: 'M4 14L6 9L2 8L6 4L6 1L10 3Q15 5 13 14ZM7 6H8',
  defender: 'M2 4L8 1L14 4V8Q13 12 8 15Q3 12 2 8ZM8 4V11',
  spear: 'M2 14L12 4M8 5L14 2L11 8ZM2 10L6 14',
  mindbender: 'M1 8Q8 -2 15 8Q8 18 1 8ZM8 5V11M4 2L8 1L12 2',
  paradox: 'M8 1L15 5V11L8 15L1 11V5ZM1 5L8 9L15 5M8 9V15',
  mage: 'M2 14L9 7M11 1V9M7 5H15M2 2V5M1 3H4',
  sword: 'M2 14L6 10L6 7L12 1H15L14 5L8 11H5M2 7L9 14',
  longbow: 'M4 1Q16 8 4 15ZM1 8H15M12 5L15 8L12 11',
  knight: 'M3 14L6 9H2L4 5L7 3V1L13 4L14 14ZM6 5H11L13 8',
  catapult: 'M2 11H14M4 11L8 4L12 11M3 2L13 9M4 13V14M12 13V14',
  spy: 'M2 6H14L11 2H5ZM1 9L7 10Q4 16 1 9M15 9L9 10Q12 16 15 9',
  dissident: 'M3 15V2L13 3L11 6L14 9L3 8',
  gunner: 'M1 12L12 3M5 12L15 3M2 14L5 10M8 7L10 10',
  dragoon: 'M3 14L6 9L2 8L6 3L12 5L14 13M10 2L15 1',
  bombard: 'M2 11L1 8L13 2L15 6L5 10M5 12A2 2 0 1 0 9 12A2 2 0 1 0 5 12',
  infantry: 'M2 7L8 2L14 7M2 13L8 8L14 13',
  artillery: 'M1 11L4 14H13L15 11ZM4 10L6 6L15 1M8 6L13 9',
  tank: 'M1 9H15L13 13H3ZM4 8V5H10L12 8M9 5L15 3',
  plane: 'M8 1L10 6L15 9L10 9L11 14L8 12L5 14L6 9L1 9L6 6Z',
  drone: 'M3 3L13 13M3 13L13 3M1 3H5M11 3H15M1 13H5M11 13H15',
  robot: 'M2 5H14V13H2ZM8 2V5M5 8V10M11 8V10',
  beetle: 'M5 3L3 1M11 3L13 1M3 9A5 6 0 1 0 13 9A5 6 0 1 0 3 9M8 4V14M1 7H15',
  stag: 'M5 9L3 2M1 5L5 7M11 9L13 2M15 5L11 7M5 9H11L8 15Z',
  wasp: 'M8 13Q-4 1 4 3L8 8L12 3Q20 1 8 13ZM8 3V14',
  sprite: 'M8 13Q-3 -4 7 5Q18 -4 8 13M3 13L8 9L13 13',
  tideguard: 'M8 1V15M3 3V7Q8 11 13 7V3',
  golem: 'M2 5L8 1L14 5V11L8 15L2 11ZM2 5L8 9L14 5M8 9V15',
  frostling: 'M8 1V15M2 5L14 11M2 11L14 5M5 2L8 5L11 2M5 14L8 11L11 14',
  elite: 'M2 5L5 8L8 2L11 8L14 5L12 13H4ZM4 10H12',
  raft: 'M2 10H14M3 13H13M8 10V2L13 4L8 6',
  skiff: 'M2 11L5 14H12L15 11ZM8 1V9H2ZM11 4L14 9H11Z',
  rammer: 'M1 9L15 7L11 13H4ZM3 4L8 8M9 3L12 7',
  battleship: 'M1 10H15L12 14H4ZM4 10V6H12V10M7 5V2H10V5',
}
const glyphs = new Map()
const promotionStar = Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5
  const r = i % 2 ? 4.3 : 9
  return [Math.sin(a) * r, -Math.cos(a) * r]
})
function unitMark(u, f, x, y, size) {
  const type = u.boat || u.type
  const spent = !u.owner && !u.followUp && (u.acted || u.moved)
  const ink = u.frozen ? '#aff5ff' : spent ? '#c2cbd6' : '#fff'
  const border = u.frozen ? '#95ddff' : spent ? '#a6b2c7' : u.owner ? '#ff746e' : f.color
  disk(x, y, size, size, '#102039', border, 1.5)
  if (typeof Path2D === 'undefined') return
  const symbol = u.frozen ? 'frostling' : type
  if (!glyphs.has(symbol)) glyphs.set(symbol, new Path2D(unitMarks[symbol] || unitMarks.elite))
  group(x, y, size / 11.8, () => {
    c.translate(-8, -8)
    c.strokeStyle = ink
    c.lineWidth = 2.15
    c.stroke(glyphs.get(symbol))
  })
}
const pieceTools = { poly, line, disk, facet, seal, tint }
const tallPieces = new Set(['rider', 'knight', 'dragoon', 'stag'])

// Orders, recruitment and refits use the board model.
export function piecePortrait(context, f, type, veteran = false) {
  c = context
  c.save()
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.lineCap = c.lineJoin = 'round'
  const tall = tallPieces.has(type)
  const low = ['bombard', 'tank', 'drone', 'plane', 'raft', 'rammer'].includes(type)
  const k = tall ? 1.1 : 1.22
  c.translate(c.canvas.width / 2, low ? 87 : 99)
  c.scale(k, k)
  disk(0, 2, 26, 9, '#0c19288a')
  miniature(pieceTools, f, type, 1, surfaceTilt, veteran)
  c.restore()
}
// Animate highlights without redrawing the board.
const sparks = {
  titan: '#ff9d47',
  mage: '#ffa1ff',
  mindbender: '#bffff9',
  sprite: '#fff496',
  paradox: '#cebaff',
  frostling: '#bcfaff',
  wyrm: '#94efff',
  ancient: '#deff85',
}
function unitMotion(t, unit, view, active) {
  const type = unit.boat || unit.type
  const light = sparks[type]
  const wake = unit.boat && type !== 'raft'
  if (!light && !wake && type !== 'drone') return
  const [x, y] = pos(t)
  const occupied = garrison(t)
  const u = view.x + (x + (occupied ? 17 : 0)) * view.k
  const v = view.y + (y - elevation(t) + (occupied ? 7 : 0)) * view.k
  const k = view.k * unitScale(unit) * (active ? 1.08 : 1)
  const facing = unit.facing ?? (unit.owner ? 3 : 1)
  view.ambient.push((time) =>
    group(u, v, k, () => {
      if (facing === 3) c.scale(-1, 1)
      const clock = time + unit.id * 0.57
      if (wake) {
        for (const side of [-1, 1]) {
          const phase = (clock * 0.55 + (side + 1) * 0.25) % 1
          c.globalAlpha = 0.7 * Math.sin(phase * Math.PI)
          const x = -14 - 13 * phase + side * 10,
            y = -5 - phase * 6 - side * 9
          line(
            [
              [x, y],
              [x - 7, y - 1],
              [x - 10, y - 4],
            ],
            '#d8ffff',
            1.9,
          )
        }
      } else if (type === 'drone') {
        for (const x of [-18, 18])
          for (const y of [-19, 19]) {
            const angle = clock * 8 + x * y
            const dx = 8 * Math.cos(angle),
              dy = 4 * Math.sin(angle)
            const a = (x + y) * Math.SQRT1_2,
              b = (x - y) * Math.SQRT1_2 * surfaceTilt - 28
            line(
              [
                [a - dx, b - dy],
                [a + dx, b + dy],
              ],
              '#e8ffffbf',
              1.7,
            )
          }
      } else {
        const staff = type === 'mage' || type === 'mindbender'
        for (let i = 0; i < 3; i++) {
          const phase = (clock * 0.61 + i / 3) % 1
          const x = staff
            ? 24 + 9 * Math.cos(i * 2 + clock)
            : (i % 2 ? 1 : -1) * (14 + 6 * Math.sin(i * 3 + clock))
          const y = -46 - phase * 29
          c.globalAlpha = Math.sin(phase * Math.PI)
          glow(x, y, 6, light + 'ad')
          disk(x, y, 1.55, 1.8, '#fffade')
        }
      }
    }),
  )
}
function drawUnit(
  s,
  w,
  t,
  unit,
  active,
  zoom,
  sailing = t.type === 'water' && !airborne(unit),
  facing = unit.facing ?? (unit.owner ? 3 : 1),
  progress = null,
) {
  const f = faction(s.players[unit.owner])
  let [u, v] = pos(t)
  v -= elevation(t)
  const occupied = !unit.expedition && garrison(t)
  if (occupied) {
    u += 17
    v += 7
  }
  const hull = sailing ? unit.boat || lastHull.get(unit) || 'raft' : null
  const scale = unitScale(hull ? { boat: hull } : { type: unit.type }) * (active ? 1.08 : 1)
  const traveling = progress != null
  const veteran = !!unit.veteran && !hull
  group(u, v, scale, () => {
    disk(6, 3, 30, 12, '#1c28385f')
    disk(0, 2, 22, 8, '#101a3242')
    if (unit.frozen) c.globalAlpha = 0.6
    const ready = awaitingMove(human(s), unit) || (!unit.owner && unit.followUp === 'chain')
    const spent = !unit.owner && !ready && !unit.frozen
    if (hull) lastHull.set(unit, hull)
    else {
      if (unit.owner) disk(0, -3, 24.5, 12, '#c33d4b')
      disk(0, 0, 22, 10, spent ? '#596171' : f.dark)
      disk(
        0,
        -3,
        22,
        10,
        '#20394b',
        active ? '#fff9aa' : spent ? '#a3acbc' : veteran ? '#ffce54' : f.color,
        3.2,
      )
    }
    const stride = traveling ? Math.sin(progress * tau) : 0
    if (traveling) {
      const lift = Math.sin(progress * Math.PI)
      const flies = airborne(unit) || ['wasp', 'sprite', 'frostling'].includes(unit.type)
      const direction = facing === 3 ? -1 : 1
      if (hull || flies) {
        c.translate(0, -lift * (hull ? 2 : 7))
        c.rotate((hull ? 0.04 : -0.1) * stride * direction)
      } else {
        for (const d of [-1, 1]) {
          const x = -direction * (15 + 20 * progress)
          disk(x, d * 5, 8 * lift, 3 * lift, '#ffebbd9c')
        }
      }
    }
    const drawPiece = () => miniature(pieceTools, f, hull || unit.type, facing, surfaceTilt, veteran, stride)
    if (!traveling && (ready || spent) && c.canvas.ownerDocument) {
      const mode = ready ? 'ready' : 'spent'
      const key = [mode, f.id, f.color, f.dark, f.trim, hull || unit.type, facing, veteran].join('/')
      sprite(key, -58, -90, 116, drawPiece, mode)
      if (spent) return
    }
    drawPiece()
    if (unit.frozen) {
      c.globalAlpha = 0.86
      for (const d of [-1, 1]) {
        poly(
          [
            [d * 5, 4],
            [d * 24, 0],
            [d * 26, -26],
          ],
          '#98eaff',
          '#e3ffff',
          1.5,
        )
        poly(
          [
            [d * 12, 2],
            [d * 24, 0],
            [d * 26, -26],
          ],
          '#5cbaff',
        )
      }
    }
  })
  if (unit.expedition || (zoom < 0.43 && !active)) return
  const read = Math.max(0.82, Math.min(1.23, 1 / zoom))
  if (!unit.owner && unit.promotion === 'ready' && canPromote(w, human(s), unit)) {
    group(u - 32 * scale, v - 60 * scale, read, () => {
      disk(0, 0, 10, 10, '#352247', '#fff0ab', 1.1)
      poly(promotionStar, '#ffca44', '#fff8bb', 1)
    })
  }
  const side = occupied ? 1 : -1
  group(u + side * scale * (hull ? 37 : 33), v - 7 * scale, read, () =>
    unitMark(hull ? { ...unit, boat: hull } : unit, f, 0, 0, 7.5),
  )
  const healthX = occupied ? 25 : 36
  const tall = tallPieces.has(unit.type)
  const healthY = hull === 'raft' || unit.type === 'tank' ? 40 : occupied || (tall && !hull) ? 69 : 58
  group(u + scale * healthX, v - scale * healthY, read, () => {
    if (defenseBonus(s.players[unit.owner], unit, t) > 0) {
      const x = unit.hp < 10 ? 8 : 11
      const shield = [
        [0, -11],
        [x, -8],
        [x, 3],
        [x - 3, 7],
        [0, 12],
        [3 - x, 7],
        [-x, 3],
        [-x, -8],
      ]
      poly(shield, '#142946', '#122039', 3)
      poly(shield, null, '#c5f6ff', 1.6)
    }
    c.font = '750 13px -apple-system, BlinkMacSystemFont, sans-serif'
    c.textBaseline = 'middle'
    c.textAlign = 'center'
    c.lineWidth = 3.5
    c.strokeStyle = '#10203bea'
    c.strokeText(String(unit.hp), 0, 0)
    c.fillStyle = unit.hp <= unit.max * 0.35 ? '#ff9586' : unit.hp <= unit.max * 0.6 ? '#ffe2a0' : '#ffffff'
    c.fillText(String(unit.hp), 0, 0)
  })
}
export function paintMover(ctx, s, w, view, u, src, dst, percent, facing = u.facing) {
  c = ctx
  percent = Math.max(0, Math.min(1, percent))
  let [x, y] = pos(src),
    [a, b] = pos(dst),
    t = percent * percent * (3 - 2 * percent)
  const sailing = !airborne(u) && (t < 0.5 ? src : dst).type === 'water'
  const offset = u.expedition ? 0 : Number(garrison(src)) - Number(garrison(dst))
  group(
    view.x + view.k * (x - a + offset * 17) * (1 - t),
    view.y + view.k * (y - b + elevation(dst) - elevation(src) + offset * 7) * (1 - t),
    view.k,
    () => {
      c.lineJoin = 'round'
      c.lineCap = 'round'
      drawUnit(s, w, dst, u, true, view.k, sailing, heading(src, dst, facing), view.reduced ? null : percent)
    },
  )
}
function glow(x, y, r, col) {
  let g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, col)
  g.addColorStop(1, col.slice(0, 7) + '00')
  disk(x, y, r, r, g)
}
export function sky(ctx, w, h, space) {
  c = ctx
  c.fillStyle = '#000000'
  c.fillRect(0, 0, w, h)
  let rng = random(652)
  for (let j = 0; j < (w * h) / (space ? 980 : 2300); j++) {
    let x = rng() * w,
      y = rng() * h,
      r = 0.27 + rng() * 0.86
    disk(x, y, r, r, rng() < 0.21 ? '#fff9eb' : '#e7e8ed87')
    if (r > 1.11) {
      line(
        [
          [x - 2.7, y],
          [x + 2.7, y],
        ],
        '#fffffc8c',
        0.75,
      )
      line(
        [
          [x, y - 2.7],
          [x, y + 2.7],
        ],
        '#fffffc8c',
        0.75,
      )
    }
  }
}
// Bound each surveyed system's influence by the bisectors to its neighbors.
function territory(pts, owners, s, v) {
  const radius = Math.min(144, v.k * 1.72)
  for (const [id, owner] of owners.entries()) {
    if (owner === -1) continue
    const [x, y] = pts[id]
    const tint = owner === -2 ? '#ff9b60' : faction(s.players[owner]).color
    let edge = Array.from({ length: 24 }, (_, i) => [
      Math.cos((i * tau) / 24) * radius,
      Math.sin((i * tau) / 24) * radius,
    ])
    for (const [u, w] of pts) {
      const dx = u - x,
        dy = w - y
      const limit = (dx * dx + dy * dy) / 2
      if (!limit || limit > radius * radius * 2) continue
      const dist = ([a, b]) => a * dx + b * dy - limit
      const next = []
      for (let i = 0; i < edge.length; i++) {
        const a = edge[i],
          b = edge[(i + 1) % edge.length]
        const h = dist(a),
          k = dist(b)
        if (h <= 0) next.push(a)
        if (h <= 0 !== k <= 0)
          next.push([a[0] + ((b[0] - a[0]) * h) / (h - k), a[1] + ((b[1] - a[1]) * h) / (h - k)])
      }
      edge = next
    }
    group(x, y, 0.97, () => {
      const fill = c.createRadialGradient(0, 0, 0, 0, 0, radius)
      fill.addColorStop(0, tint + '63')
      fill.addColorStop(0.68, tint + '26')
      fill.addColorStop(1, tint + '10')
      c.beginPath()
      for (const p of edge) c.lineTo(...p)
      c.closePath()
      c.fillStyle = fill
      c.fill()
      c.strokeStyle = tint + '80'
      if (owner === -2) c.setLineDash([4, 5])
      c.lineWidth = 1.25
      c.stroke()
    })
  }
}
export function galaxyPoint(v, star) {
  const [x, y] = v.rotated ? [-star.y, star.x] : [star.x, star.y]
  return [v.x + x * v.k, v.y + y * v.k]
}
export function paintGalaxy(ctx, s, v) {
  c = ctx
  v.jumpLabels = v.jumpPicker ? new Set() : null
  const pts = s.stars.map((star) => galaxyPoint(v, star))
  skyDust(c, v, -1)
  const owners = s.stars.map((star) => star.known ? starOwner(s, star) : -1)
  territory(pts, owners, s, v)
  for (let star of s.stars) {
    for (let i of star.links)
      if (i > star.id) {
        const highlight = star.id === v.star || i === v.star
        const owner = owners[i]
        if (owner >= 0 && owner === owners[star.id]) {
          c.setLineDash([])
          line([pts[star.id], pts[i]], faction(s.players[owner]).color + '57', 5)
        }
        c.setLineDash(highlight ? [6, 5] : [3, 6])
        line([pts[star.id], pts[i]], highlight ? '#a1ffefaf' : '#b6bcf252', highlight ? 1.75 : 1.3)
      }
  }
  c.setLineDash([])
  const routes = new Map()
  for (const f of s.fleets)
    if (!f.owner && f.transit) {
      const key = [f.star, f.transit.to, f.transit.remaining].join('/')
      if (!routes.has(key)) routes.set(key, { f, count: 0 })
      routes.get(key).count++
    }
  for (const { f, count } of routes.values()) {
    const { to, remaining, turns } = f.transit
    const [x, y] = pts[f.star],
      [u, v] = pts[to]
    const progress = 1 - remaining / turns
    line(
      [
        [x, y],
        [u, v],
      ],
      '#78ffe797',
      2,
    )
    group(x + (u - x) * progress, y + (v - y) * progress, 1, () => {
      group(0, 0, 0.3, () => {
        c.rotate(Math.atan2(v - y, u - x))
        shipShape('#58ffe4', '#906bff', 1)
      })
      badge(9, -10, '#8effe8', count)
    })
  }
  for (let star of s.stars) {
    let [x, y] = pts[star.id],
      selected = v.star === star.id
    const route = v.jumpPicker?.routes[star.id]
    c.save()
    if (route?.block && !selected) c.globalAlpha = 0.42
    let owner = owners[star.id],
      known = star.known
    let col = known ? suns[star.id % 5] : ['#6c83bc', '#ac9cdb', '#689bca', '#987abd'][star.id % 4],
      size = s.size === 'galaxy' ? 10 : 18
    if (selected) size += 3
    let fleets = fleetAt(s, star.id)
    let n = fleets.filter((a) => !a.owner).length
    let hostile = known ? fleets.length - n : 0
    let color =
      known && owner >= 0 ? faction(s.players[owner]).color : known && owner === -2 ? '#ffb28c' : '#7486af'
    glow(x, y, size * 3.8, col + '73')
    if (known && owner === -2) {
      const holders = new Set()
      for (const id of star.worlds)
        for (const t of s.worlds[id].tiles)
          if (t.seen && t.city && !t.city.offline) holders.add(t.city.owner)
      let i = 0
      for (const id of holders) {
        const start = tau * i++ / holders.size
        c.beginPath()
        c.arc(x, y, size + 11, start, start + tau / holders.size - 0.16)
        c.strokeStyle = faction(s.players[id]).color
        c.lineWidth = 2.5
        c.stroke()
      }
    }
    if (selected) disk(x, y, size + 14, size + 14, null, '#ffe6a4', 2.1)
    if (route && !route.block) disk(x, y, size + 13, size + 13, '#60fbd525', '#72fce1', 2)
    if (known) glow(x, y, size * 2.65, col + 'a2')
    const hole = star.kind === 'blackhole'
    if (hole) singularity(c, v, x, y, size / 40)
    else if (known) starCore(c, v, x, y, size, star.id)
    else facet(x, y, size, size, col, 10)
    if (known && !hole) {
      c.save()
      c.translate(x, y)
      c.rotate(-0.4)
      disk(0, 0, size * 1.83, size * 0.92, null, '#fffffb77', 1.1)
      for (let j = 0; j < star.worlds.length; j++)
        disk(
          (j === 2 ? 0 : j ? 1 : -1) * size * 1.8,
          j === 2 ? size * 0.92 : 0,
          size * 0.29,
          size * 0.29,
          ['#84ead7', '#b78ff4', '#ffd08c'][j],
        )
      c.restore()
    }
    label(
      x,
      y + size + 20,
      known ? star.name : route ? (hole ? 'Black hole' : '? ' + (star.id + 1)) : '?',
      color,
      s.size === 'galaxy' ? 11 : 13,
      '#0c1c3b',
      known && owner === 0,
    )
    if (n) {
      badge(x - size - 9, y - size - 6, '#6ef9e7', n)
      group(x - size - 19, y + 5, 0.31, () => shipShape('#43eaca', '#2585bd', 1))
    }
    if (hostile) badge(x + size + 9, y - size - 6, '#ff7b68', hostile)
    if (route && !route.block && !pts.some(([u, v]) => Math.abs(u - x) < 63 && Math.abs(v - y - 52) < 40)) {
      label(x, y + size + 42, route.turns + 't · ' + route.cost + ' fuel', '#72fce1', 10, '#102a35')
      v.jumpLabels.add(star.id)
    }
    c.restore()
  }
}
// Faceted ships share a beveled prow and colored engine trails.
function shipShape(a, b, facing) {
  c.save()
  c.scale(facing, 1)
  poly(
    [
      [-29, -10],
      [-58, 0],
      [-28, 10],
    ],
    '#6aebff6a',
  )
  poly(
    [
      [-29, -4],
      [-48, 0],
      [-28, 4],
    ],
    '#c7ffff',
  )
  poly(
    [
      [-8, -10],
      [-38, -25],
      [-28, -6],
      [-36, 7],
      [-41, 26],
      [14, 8],
    ],
    b,
  )
  poly(
    [
      [-37, -25],
      [-7, -17],
      [28, -4],
      [-16, 1],
    ],
    a,
  )
  poly(
    [
      [-32, -12],
      [51, 0],
      [-32, 14],
      [-22, 0],
    ],
    '#ebe9dc',
  )
  poly(
    [
      [51, 0],
      [-32, 14],
      [-22, 0],
    ],
    '#8ba5c5',
  )
  poly(
    [
      [-19, 0],
      [10, -6],
      [27, 0],
      [-5, 5],
    ],
    '#243a66',
  )
  poly(
    [
      [10, -6],
      [27, 0],
      [-9, 0],
    ],
    '#8eedff',
  )
  poly(
    [
      [-32, 14],
      [15, 8],
      [-42, 26],
    ],
    a,
  )
  poly(
    [
      [-39, 23],
      [-22, 17],
      [-30, 12],
    ],
    '#f6fff9',
  )
  line(
    [
      [-26, -10],
      [-29, 8],
    ],
    '#82fbfc',
    3,
  )
  c.restore()
}
export function orbitScene(ctx, left, right, prog = 0) {
  c = ctx
  let w = c.canvas.width,
    h = c.canvas.height
  let rng = random(72)
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.fillStyle = '#000000'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 110; i++) disk(rng() * w, rng() * h, rng() * 2, 1, '#ebf4ffa8')
  glow(w * 0.6, h * 1.4, h * 1.1, '#eea35666')
  disk(w * 0.65, h * 2.7, w * 0.56, w * 0.56, '#38497e', '#85b9ff', 4)
  let f = Math.sin(Math.PI * prog)
  group(w * 0.23 + 17 * f, h * 0.48 + 8 * f, 1.65, () => shipShape(left.color, left.dark, 1))
  if (right) {
    group(w * 0.78 - 9 * f, h * 0.48 - f * 9, 1.61, () => shipShape(right.color, right.dark, -1))
    if (prog > 0 && prog < 0.56) {
      let x = (0.39 + 0.45 * prog) * w
      line(
        [
          [x - 42, h * 0.48],
          [x, h * 0.48],
        ],
        '#7ffcff',
        6,
      )
    }
    let radius = 60 * Math.max(0, Math.sin((prog - 0.42) * Math.PI * 1.78))
    if (radius > 0) {
      glow(w * 0.68, h * 0.49, radius * 1.8, '#ffc35cf5')
      for (let j = 0; j < 31; j++) {
        let a = rng() * tau,
          r = radius * rng()
        disk(w * 0.68 + Math.cos(a) * r, h * 0.49 + Math.sin(a) * r, 4, 3, j % 2 ? '#ffad42' : '#ffe4a2')
      }
    }
  } else {
    group(w * 0.65, h * 0.69, 0.82, () => shipShape(left.color, left.dark, 1))
    group(w * 0.54, h * 0.28, 0.79, () => shipShape(left.color, left.dark, 1))
  }
  c.restore()
}

// A self-contained title diorama. No game is created until setup is complete.
export function titleScene(ctx, w, h) {
  sky(ctx, w, h, true)
  const tall = w <= h
  const cx = w * (tall ? 0.5 : 0.718),
    cy = h * (tall ? 0.265 : 0.505)
  const scale = Math.min(w / (tall ? 370 : 710), h / (tall ? 757 : 440))
  glow(cx, cy, Math.max(w, h) * 0.91, '#243263')
  glow(w * 0.21, h * 0.4, w * 0.58, '#12395495')
  const rng = random(124)
  group(cx, cy, scale, () => {
    c.lineJoin = 'round'
    c.lineCap = 'round'
    glow(5, -50, 220, '#3669c799')
    for (let i = 0; i < 76; i++) {
      let x = rng() * 415 - 207,
        y = rng() * 400 - 200
      disk(x, y, 0.8, 0.8, '#dee9ff91')
      if (i % 6 === 0) {
        const d = rng() * 3 + 2
        poly(
          [
            [x, y - d],
            [x + 0.8, y - 0.7],
            [x + d * 0.7, y],
            [x + 0.9, y + 0.6],
            [x, y + d],
            [x - 0.9, y + 0.6],
            [x - d * 0.7, y],
            [x - 0.8, y - 0.7],
          ],
          '#fff4b7',
        )
      }
    }
    c.save()
    c.rotate(-0.32)
    disk(0, 0, 197, 54, null, '#a6e3ff45', 0.6)
    disk(0, 0, 181, 69, null, '#a6e3ff39', 0.6)
    disk(-177, -14, 3, 3, '#e5faff')
    c.restore()
    glow(12, -60, 137, '#ff8243dc')
    disk(12, -60, 71, 71, '#ffb240', '#ffedaf', 1)
    for (let y = -126; y < -32; y += 6) {
      const d = Math.sqrt(71 ** 2 - (y + 60) ** 2)
      line(
        [
          [12 - d, y],
          [12 + d, y],
        ],
        y < -87 ? '#ffec8e4f' : '#ff784944',
        3,
      )
    }
    group(117, -102, 1, () => {
      c.rotate(-0.38)
      facet(0, 0, 17, 17, '#8c74e6', 12)
      c.beginPath()
      c.ellipse(0, 0, 30, 6, 0, -0.47, 3.6)
      c.strokeStyle = '#f5cdff'
      c.lineWidth = 2.3
      c.stroke()
    })
    group(-119, -66, 0.71, () => {
      c.rotate(0.49)
      poly(
        [
          [-4, -1],
          [0, 38],
          [4, -1],
        ],
        '#ffa22b',
      )
      poly(
        [
          [-3, -4],
          [0, 21],
          [3, -4],
        ],
        '#fff2b8',
      )
      rocket(0, 0, 1, '#52e3d6')
    })
    const tiles = []
    for (let r = -1; r <= 1; r++)
      for (let q = -1; q <= 1; q++)
        tiles.push({ q, r, i: tiles.length, seen: true, type: q === 1 && r === 0 ? 'water' : 'plain' })
    for (const t of tiles) t.n = tiles.filter((a) => a !== t && distance(t, a) === 1).map((a) => a.i)
    const ordered = tiles.slice().sort((a, b) => a.q + a.r - b.q - b.r)
    for (const t of ordered) terrain({ tiles }, t, palettes[0])
    mountain(-11, -69, 1.26, '#7f7290')
    mountain(22, -68, 0.82)
    for (const [x, y, k] of [
      [-70, -38, 0.87],
      [-52, -31, 1.19],
      [-32, -42, 0.77],
      [45, -46, 1.17],
      [62, -39, 0.72],
      [-116, -12, 0.88],
      [-100, -18, 1.18],
      [-87, -4, 0.81],
    ])
      pine(x, y, k, '#1f9a73')
    broad(104, -4, 1.12, '#f78142')
    broad(83, -13, 0.92, '#eb5e32')
    skyline({ city: { level: 3, bonuses: [] } }, tribes[0], 1, palettes[0])
    for (const [x, y, k] of [
      [-74, 20, 0.7],
      [-58, 26, 0.84],
    ])
      broad(x, y, k, '#5abc34')
    crystal(-29, 24, 0.98, '#49f0ef')
    group(2, 55, 1.17, () => {
      disk(2, 1, 25, 10, '#13467780')
      model(tribes[0], { type: 'guard' })
    })
    for (const [x, y, k] of [
      [-120, 81, 0.78],
      [98, 79, 1.1],
      [131, 43, 0.52],
      [-46, 135, 0.48],
    ]) {
      facet(x, y, 8 * k, 6 * k, '#576897', 5)
      facet(x - 9, y + 8, 2 * k, 2 * k, '#90a0c2')
    }
  })
}
