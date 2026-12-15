import { creature, mount } from './creatures.mjs'
import { vehicle } from './vehicles.mjs'

// Board pieces use local coordinates [forward, lateral, height]. Rotate in
// the tile plane, then use the same foreshortening as the board. Portraits,
// shadows, status marks and health labels keep their own camera.
const directions = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4
  const snap = (n) => (Math.abs(n) < 1e-6 ? 0 : n)
  return [snap(Math.cos(a)), snap(Math.sin(a))]
})

const ink = '#17253e',
  snow = '#fffbed',
  gold = '#ffcb4c',
  steel = '#859ab7',
  night = '#12233b',
  silver = '#dae9fa',
  wood = '#995137'
const both = [-1, 1]
export function miniature(
  { poly, line, disk, facet, seal, tint },
  f,
  type,
  bearing,
  tilt,
  veteran = false,
  stride = 0,
) {
  const [dx, dy] = directions[bearing]
  const point = ([x, y, z]) => [x * dx + y * dy, (x * dy - y * dx) * tilt - z]
  const paint = (color, ...points) => poly(points.map(point), color)
  const wire = (color, width, ...points) => line(points.map(point), color, width)
  const dot = (where, r, color, h = r) => disk(...point(where), r, h, color)
  const stone = (where, r, h, color) => facet(...point(where), r, h, color, 8)
  const a = f.color,
    b = f.dark,
    trim = veteran ? gold : f.trim
  const near = dx < 0 ? 1 : -1,
    sides = [-near, near]
  // Extrude a footprint. Its projected edge order tells us which faces are
  // visible. Shading stays fixed relative to the board as the piece turns.
  function solid(plan, z, height, color, lid = tint(color, 32), taper = 1) {
    const base = plan.map(([x, y]) => point([x * taper, y * taper, z]))
    const top = plan.map(([x, y]) => point([x, y, z + height]))
    for (let i = 0; i < plan.length; i++) {
      const j = (i + 1) % plan.length
      if (top[i][0] >= top[j][0]) continue
      const shade = tint(color, Math.sign(top[j][1] - top[i][1]) * 21 - 7)
      poly([base[i], base[j], top[j], top[i]], shade, shade, 0.55)
    }
    poly(top, lid, lid, 0.5)
  }
  function block(x, y, z, depth, width, h, col, top, bevel = 0) {
    const l = x - depth / 2,
      r = x + depth / 2,
      u = y - width / 2,
      v = y + width / 2,
      k = bevel
    solid(
      k
        ? [
            [l + k, u],
            [r - k, u],
            [r, u + k],
            [r, v - k],
            [r - k, v],
            [l + k, v],
            [l, v - k],
            [l, u + k],
          ]
        : [
            [l, u],
            [r, u],
            [r, v],
            [l, v],
          ],
      z,
      h,
      col,
      top,
    )
  }
  function shard(base, tip, r, col) {
    const p = point(base),
      q = point(tip)
    const m = [p[0] * 0.6 + q[0] * 0.4, p[1] * 0.6 + q[1] * 0.4]
    poly([[m[0] - r, m[1]], q, p], tint(col, 30))
    poly([p, q, [m[0] + r, m[1]]], col)
  }
  // The relief on a helmet, sail or shield stays legible from either diagonal.
  function relief(anchor, scale = 1) {
    const [cx, cy] = point(anchor)
    const at = ([x, h]) => [cx + x * scale * -near, cy - h * scale]
    return {
      face: (col, ...pts) => poly(pts.map(at), col),
      edge: (col, w, ...pts) => line(pts.map(at), col, w * scale),
      oval: (x, h, w, r, col, rim, weight = 1) =>
        disk(...at([x, h]), w * scale, r * scale, col, rim, weight * scale),
      gem: (x, h, w, r, col) => facet(...at([x, h]), w * scale, r * scale, col, 7),
      crest: (x, h, r) => seal(...at([x, h]), r * scale, f),
    }
  }
  const kit = {
    a,
    b,
    trim,
    ink,
    steel,
    gold,
    wood,
    snow,
    near,
    sides,
    both,
    dx,
    dy,
    paint,
    wire,
    dot,
    stone,
    solid,
    block,
    shard,
    relief,
    tint,
    stride,
  }
  if (veteran) {
    const { face, edge, gem } = relief([0, 0, 0])
    edge('#603c38', 3, [-16, 9], [-25, 55])
    face('#b72f47', [-25, 54], [-42, 58], [-39, 48], [-43, 40], [-22, 39])
    face('#ffcb4c', [-25, 54], [-42, 58], [-37, 54], [-25, 51])
    gem(-32, 48, 4.7, 5, gold)
    gem(-25, 56, 3.3, 4.8, gold)
  }
  if (vehicle(type, kit) || creature(type, kit)) return
  const mounted = ['rider', 'knight', 'dragoon'].includes(type)
  if (mounted) mount(type, kit)
  const armored = ['knight', 'sword', 'defender'].includes(type)
  const hood = ['archer', 'longbow', 'spy', 'mindbender'].includes(type)
  const machine = type === 'robot' || type === 'paradox'
  const leather = '#683a37'
  const fabric = type === 'spy' ? '#373451' : type === 'mage' || type === 'mindbender' ? '#69439b' : b
  const rise = mounted ? 15 : 0
  const mountX = mounted ? -6 : 0
  const strideLift = Math.abs(stride) * 2
  const z = rise + strideLift
  const boot = mounted ? 14 : 0
  const family = type === 'tideguard' ? 5 : f.f
  const cloak = hood || type === 'mage' || armored || type === 'scout' || type === 'rider'
  if (cloak) {
    const tail = type === 'scout' ? -33 : -24
    for (const d of sides) {
      paint(fabric, [-8, 0, 26 + z], [-7, 13 * d, 24 + z], [tail, 17 * d, 6 + z], [-20, 0, 10 + z])
      paint(a, [-7, 13 * d, 24 + z], [tail, 17 * d, 6 + z], [-13, 14 * d, 9 + z])
    }
  }
  for (const d of sides) {
    const x = mountX + d * (3 + stride * 6)
    const foot = boot + (mounted ? 0 : Math.max(0, d * stride * 5))
    const y = d * (mounted ? 11 : 8)
    block(x, y, foot, 15, 10, 7, night, leather, 2)
    block(x - 1, y, foot + 6, 10, 9, mounted ? 7 : 6, armored ? steel : leather, armored ? silver : wood, 1)
    if (mounted) wire(gold, 2, [x - 4, y * 1.3, foot + 4], [x + 3, y * 1.3, foot + 4], [x + 5, y, foot + 11])
  }
  const tunic = machine ? '#434b70' : armored ? steel : type === 'spy' ? night : b
  if (type === 'mage' || type === 'mindbender' || type === 'spy')
    solid(
      [
        [-14, -11],
        [9, -11],
        [9, 11],
        [-14, 11],
      ],
      3,
      18,
      fabric,
      a,
      1.36,
    )
  block(mountX, 0, z + 9, 19, 24, 15, tunic, trim, 3)
  block(mountX, 0, z + 11, 20, 25, 4, leather, trim, 3)
  block(mountX, 0, z + 17, 22, 27, 10, a, armored ? silver : trim, 4)
  if (dy > 0) {
    wire(armored ? silver : fabric, 4, [11 + mountX, -9, 25 + z], [11 + mountX, 8, 13 + z])
    dot([11 + mountX, 0, z + 15], 2.8, trim)
  }
  for (const d of sides) {
    const y = d * (machine ? 18 : 15)
    const x = mountX + 4 - 4 * d * stride
    block(x, y, z + 13, 10, 9, 11, night, fabric, 3)
    stone([x + 4, y, z + 15], 5, 5, armored ? silver : leather)
    block(mountX, y, z + 21, 14, armored || machine ? 13 : 10, 6, armored ? b : fabric, veteran ? gold : a, 3)
    if (armored || veteran)
      block(mountX, y, z + 26, 11, 11, 3, veteran ? gold : silver, veteran ? '#fff7bc' : snow, 2)
  }
  headdress(type, kit, { z, mountX, mounted, armored, hood, machine, fabric, family })
  equipment(type, kit, { z, front: dy >= 0, mounted })
}

function headdress(type, kit, { z, mountX, mounted, armored, hood, machine, fabric, family }) {
  const { a, b, snow, both, dx, dy, block, shard, relief, tint, trim } = kit
  const plume = type === 'knight' || type === 'sword'
  const head = [mountX, 0, z + 39],
    size = mounted ? 0.89 : 1.09
  const { face, edge, oval, gem, crest } = relief(head, size)
  const front = dy >= 0,
    look = dx === 0 ? 0 : dy === 0 ? 7 : 4
  const cheek = family === 1 || family === 3
  const eyes = cheek && !machine && !hood && !armored ? night : family === 8 ? '#78faff' : '#fff9ce'
  const helm = machine
    ? '#303259'
    : hood
      ? fabric
      : armored
        ? '#94aec8'
        : family === 4
          ? silver
          : family === 8
            ? '#96f1ff'
            : a
  const sun = family === 0
  const guard = type === 'guard'
  const signature = guard || type === 'spear' || type === 'rider' || type === 'tideguard'
  const cap = (col) => {
    face(col, [-19, 1], [-16, 12], [-6, 17], [9, 17], [18, 10], [20, 2], [4, 6])
    face(tint(col, 38), [-16, 12], [-6, 17], [9, 17], [2, 11], [-19, 1])
    face(tint(col, -28), [2, 11], [18, 10], [20, 2], [4, 6])
  }
  if (signature) {
    if (sun) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 6 - 4,
          h = 31 - Math.abs(i) * 4,
          tone = i % 2 ? a : trim
        face(tone, [x - 5, 7], [x + i * 3, h - 6], [x + i * 3 + 3, h], [x + 5, 12])
        face(tint(tone, -33), [x, 8], [x + i * 3 + 3, h], [x + 5, 12])
      }
    } else if (family === 3 || family === 5) {
      for (const d of both) {
        face(b, [d * 10, 6], [d * 32, 16], [d * 25, -4], [d * 12, -10])
        face(family === 3 ? '#faffb2' : '#8af8ff', [d * 13, 2], [d * 30, 13], [d * 23, -2])
        if (family === 5) face(trim, [d * 12, -5], [d * 27, 0], [d * 19, -11])
      }
    } else if (family === 9) {
      for (const d of both) {
        face(b, [d * 4, 11], [d * 21, 25], [d * 17, -3])
        face('#ffce93', [d * 8, 9], [d * 18, 19], [d * 15, 3])
      }
    }
  }
  // Chamfered helmet, recessed mask and cheek guards.
  block(mountX, 0, z + (mounted ? 29 : 27), 26 * size, 31 * size, 22 * size, helm, tint(helm, 36), 6)
  face(tint(helm, -32), [-20, 5], [-17, -9], [2, -16], [17, -10], [20, 4], [3, 1])
  if (front) {
    const skin = cheek && !machine && !hood && !armored ? '#ffe3a2' : night
    face(skin, [look - 15, 5], [look + 13, 5], [look + 13, -7], [look + 2, -13], [look - 13, -9])
    for (const d of both) {
      if (dy === 0 && d > 0) continue
      const x = look + d * 6
      if (type === 'scout') {
        oval(x, -2, 7, 7, night, gold, 2)
        oval(x, -2, 4.7, 4.7, '#2287a6')
        oval(x - 1, -0.5, 2.4, 2.4, snow)
      } else if (machine || type === 'infantry') {
        face('#80fcff', [look - 12, 1], [look + 12, 1], [look + 10, -4], [look, -6], [look - 11, -3])
        edge(snow, 1.4, [look - 8, 0], [look + 5, -1])
      } else {
        oval(x, -2, 2.6, 4.2, eyes)
        if (!cheek) oval(x - 0.5, -0.6, 1.5, 1.7, '#ffffff')
      }
    }
    if (sun && signature) {
      face('#fff493', [look - 4, -3], [look + 2, 1], [look + 9, -5], [look + 3, -14])
      face('#ff9a28', [look + 2, 1], [look + 9, -5], [look + 3, -14])
    }
    if (family === 9 && signature) {
      face('#fff5cd', [look - 10, -5], [look + 11, -5], [look + 3, -15], [look - 4, -13])
      face(ink, [look - 3, -4], [look + 6, -4], [look + 2, -8])
    }
    if (type === 'scout') {
      face(b, [-11, -8], [-22, 0], [-36, -3], [-29, -8], [-36, -12], [-22, -13])
      edge(trim, 1.7, [-31, -5], [-22, -4], [-15, -8])
    }
    if (hood || type === 'scout' || type === 'infantry') {
      face(type === 'spy' ? a : trim, [-17, -6], [look, -9], [18, -6], [14, -13], [2, -18], [-12, -12])
      face(b, [-17, -6], [look, -9], [2, -18], [-12, -12])
    }
    if (armored) {
      face(silver, [look - 12, -7], [look, -5], [look + 12, -7], [look + 2, -15], [look - 8, -12])
      face(steel, [look, -5], [look + 12, -7], [look + 2, -15])
    }
  } else crest(-2, -3, 8)
  cap(helm)
  if (hood) {
    face(tint(fabric, -20), [-21, -6], [-17, 12], [-4, 23], [11, 18], [20, 3], [look, 9], [-9, 2], [-13, -12])
    face(tint(fabric, 30), [-17, 12], [-4, 23], [11, 18], [-4, 14], [-21, -6])
    edge(type === 'spy' ? a : trim, 2.5, [-16, -6], [-8, 4], [look, 9], [18, 3])
  } else if (type === 'mage') {
    oval(-2, 5, 25, 6, '#38286c', gold, 1.8)
    face('#6741b1', [-19, 6], [-10, 24], [-21, 28], [-6, 29], [16, 6], [4, 3])
    face('#a585fa', [-19, 6], [-10, 24], [-6, 29], [-3, 13])
    edge(a, 4, [-16, 9], [0, 6], [12, 9])
    gem(-20, 27, 3.5, 3.5, gold)
  } else if (type === 'gunner' || type === 'dragoon') {
    face('#253453', [-23, 13], [-10, 10], [-1, 21], [11, 12], [23, 16], [16, 4], [2, 2], [-17, 4])
    edge(trim, 2.8, [-23, 13], [-9, 9], [-1, 18], [11, 10], [22, 15])
    gem(-11, 9, 4, 4, a)
  } else if (machine) {
    face(silver, [-20, 3], [-11, 15], [7, 19], [20, 8], [20, 2], [3, 7])
    face(a, [-11, 15], [-4, 7], [6, 5], [7, 19])
    for (const d of both) gem(d * 17, 0, 4, 7, b)
    if (type === 'robot') {
      edge(ink, 2.4, [-14, 10], [-19, 22])
      oval(-19, 22, 3.5, 3.5, '#7effff')
    }
  } else if (signature) {
    switch (family) {
      case 0:
        edge(gold, 4, [-18, 7], [look, 3], [18, 7])
        gem(look, 7, 5, 5, '#ffed8a')
        for (const d of both) face(trim, [d * 18, 8], [d * 14, 3], [d * 16, -12], [d * 21, -10])
        break
      case 1:
        oval(-1, 7, 25, 7, '#fff4ba', b, 1.6)
        face(a, [-26, 8], [-13, 21], [2, 24], [13, 21], [24, 8], [8, 5], [-11, 6])
        face(tint(a, 36), [-26, 8], [-13, 21], [2, 24], [-7, 11])
        face(b, [2, 24], [13, 21], [24, 8], [11, 9])
        for (const [x, h, r] of [
          [-12, 13, 3],
          [2, 17, 4.5],
          [13, 11, 2.7],
        ])
          oval(x, h, r, r * 0.7, snow)
        break
      case 2:
        for (const [x, y, r] of [
          [-14, 11, 10],
          [13, 12, 9],
          [-2, 16, 12],
        ])
          gem(x, y, r, r * 0.82, x === 13 ? snow : '#e2e6ff')
        face(gold, [6, 26], [-7, 12], [1, 12], [-4, 1], [14, 17], [6, 17])
        break
      case 3:
        for (const d of both) face(b, [-1, 4], [d * 20, 22], [d * 17, 7], [4, 2])
        face('#d1ff71', [-9, 9], [-2, 27], [8, 11], [2, 3])
        face(a, [-2, 27], [8, 11], [2, 3])
        break
      case 4:
        oval(0, 1, 22, 21, '#61dfff22', '#e9fbff', 3)
        oval(-8, 13, 6, 2.5, snow)
        edge(steel, 2, [-16, 13], [-22, 23])
        gem(-22, 23, 3, 3, trim)
        break
      case 5:
        for (const d of both) face(trim, [1, 4], [d * 14, 17], [d * 12, 5], [3, 0])
        gem(1, 14, 6, 11, '#fff490')
        break
      case 6:
        for (const d of both) face('#ff743d', [d * 12, 12], [d * 20, 23], [d * 20, 5], [d * 13, 4])
        edge('#523451', 4, [-17, 8], [3, 4], [18, 7])
        gem(-15, -3, 6, 6, steel)
        break
      case 7:
        gem(-5, 14, 15, 10, b)
        oval(2, 20, 9, 9, gold)
        oval(5, 22, 8, 8, b)
        break
      case 8:
        for (let i = -2; i <= 2; i++)
          shard([0, i * 7, z + 45], [-3, i * 13, z + 68 - 5 * Math.abs(i)], 6, i % 2 ? a : '#ebffff')
        break
      case 9:
        for (const d of both) face(b, [0, 6], [d * 13, 12], [d * 10, 5], [d * 4, 2])
    }
  } else if (armored) {
    edge(trim, 4, [-19, 5], [2, 3], [19, 6])
    if (plume) {
      face(a, [-3, 12], [-6, 23], [-20, 27], [-30, 22], [-34, 10], [-21, 17], [-12, 17])
      face(b, [-6, 20], [-20, 22], [-34, 10], [-17, 15], [-6, 12])
      gem(-3, 14, 5, 5, gold)
    } else edge(a, 6, [-11, 13], [0, 17], [10, 11])
  } else if (type === 'dissident') edge('#ff4747', 5, [-19, 7], [1, 4], [19, 8])
  else if (type === 'infantry') {
    edge('#33435d', 4, [-19, 5], [6, 3], [19, 5])
    gem(-13, 4, 7, 8, b)
  }
  if (type === 'archer' || type === 'longbow') {
    face(type === 'archer' ? snow : gold, [-12, 7], [-22, 16], [-24, 25], [-15, 21], [-11, 15])
    edge(trim, 1.6, [-10, 7], [-20, 21])
  }
  // A smaller lineage detail leaves room for the class silhouette.
  if (!signature && !machine && !['spy', 'mindbender'].includes(type)) {
    switch (family) {
      case 0:
        if (!plume) face(gold, [-15, 0], [-22, 12], [-15, 9], [-11, 3])
        gem(-15, 0, 3.7, 3.7, trim)
        break
      case 1:
        for (const [x, y] of [
          [-15, 5],
          [-9, 10],
          [-17, 12],
        ])
          oval(x, y, 2.7, 2, snow)
        break
      case 2:
        face(gold, [-14, 12], [-23, 2], [-17, 3], [-23, -9], [-10, 5], [-16, 5])
        break
      case 3:
        face('#ffdf96', [-13, -3], [-30, 8], [-23, -3], [-15, -8])
        break
      case 4:
        oval(0, 0, 22, 19, null, '#bcfaff', 2)
        oval(-13, 10, 4, 1.8, snow)
        break
      case 5:
        for (const h of [-3, 3]) face(a, [-15, h + 5], [-29, h + 9], [-22, h - 3], [-14, h - 4])
        break
      case 6:
        gem(-16, 1, 6, 7, steel)
        oval(-16, 1, 3, 3, '#ffaf4e')
        break
      case 7:
        oval(-14, 2, 6, 6, trim)
        oval(-12, 4, 5, 5, b)
        break
      case 8:
        face('#bffbff', [-16, -8], [-27, 12], [-19, 9], [-16, 18], [-12, 3])
        break
      case 9:
        face(b, [-15, 1], [-23, 18], [-9, 8])
        face('#ffba80', [-15, 3], [-20, 13], [-12, 7])
    }
  }
}

function equipment(type, kit, { z, front, mounted }) {
  const { relief, a, b, trim, ink, wood, gold, steel, snow, both } = kit
  const { face, edge, oval, gem, crest } = relief([0, 0, z])
  const metal = '#e9f6ff',
    h = mounted ? 22 : 15
  if (type === 'guard' || type === 'defender' || type === 'sword' || type === 'tideguard') {
    const big = type === 'defender',
      round = type === 'sword' || type === 'tideguard'
    const x = -13,
      y = 14,
      r = big ? 17 : 12,
      rim = big ? metal : gold
    if (round) {
      oval(x, y, r, r, b, rim, 2.6)
      crest(x, y, 7.5)
    } else {
      const shield = (k, col) =>
        face(
          col,
          [x - r * k, y + r * 0.67 * k],
          [x, y + r * k],
          [x + r * k, y + r * 0.67 * k],
          [x + r * 0.82 * k, y - r * 0.4 * k],
          [x, y - r * k],
          [x - r * 0.82 * k, y - r * 0.4 * k],
        )
      shield(1.09, ink)
      shield(1, rim)
      shield(0.82, b)
      face(
        a,
        [x, y + r * 0.82],
        [x + r * 0.82, y + r * 0.57],
        [x + r * 0.63, y - r * 0.33],
        [x, y - r * 0.83],
      )
      crest(x, y + 1, big ? 10 : 7)
    }
    if (!big && type !== 'tideguard' && front) {
      const tip = type === 'sword' ? 51 : 36
      edge(wood, 4, [16, 11], [20, 20])
      face(metal, [20, 17], [18, 24], [28, tip], [28, tip - 10], [23, 20])
      face(steel, [20, 17], [28, tip], [28, tip - 10], [23, 20])
      edge(gold, 3.5, [15, 23], [26, 18])
    }
  }
  if (type === 'knight') {
    edge(wood, 3.5, [-20, -5], [-22, 44])
    face(a, [-22, 44], [-39, 46], [-35, 39], [-40, 32], [-21, 29])
    face(trim, [-22, 44], [-39, 46], [-26, 41], [-21, 29])
    crest(-14, 9, 9)
  } else if (type === 'rider') crest(-13, 10, 8)
  if (['mage', 'mindbender', 'spear', 'tideguard'].includes(type)) {
    edge(ink, 5, [19, 1], [25, 52])
    edge(type === 'mindbender' ? gold : wood, 3, [19, 1], [25, 52])
    edge(trim, 5, [24, 43], [25, 49])
    if (type === 'spear') {
      face(metal, [25, 48], [19, 56], [27, 70], [32, 55])
      face(steel, [25, 48], [27, 70], [32, 55])
      face(a, [23, 47], [10, 42], [21, 40])
    } else if (type === 'tideguard') {
      edge(gold, 4, [18, 60], [18, 50], [25, 46], [32, 50], [32, 60])
      for (const d of [-1, 0, 1]) gem(25 + 7 * d, d ? 60 : 65, 3.8, 7, gold)
    } else if (type === 'mage') {
      gem(25, 55, 9, 12, '#fc7dff')
      face('#fff4ff', [25, 66], [19, 54], [25, 50])
      oval(30, 67, 2.7, 2.7, snow)
    } else {
      oval(25, 55, 12, 10, '#4b318c', gold, 2.8)
      oval(25, 55, 9, 5, '#89ffff')
      oval(25, 55, 3, 5, ink)
      oval(-1, 65, 21, 5, null, '#89ffff', 2.7)
    }
    gem(21, 16, 4, 5, b)
  }
  if (type === 'dissident') {
    edge(ink, 4, [-17, 4], [-22, 62])
    face('#ff3e4e', [-22, 61], [-42, 58], [-36, 51], [-43, 42], [-20, 46])
    face('#fd9b57', [-22, 61], [-28, 53], [-42, 58])
    gem(-22, 63, 3, 3, gold)
  }
  if (type === 'archer' || type === 'longbow') {
    const big = type === 'longbow',
      h = big ? 28 : 21,
      y = big ? 28 : 22
    edge('#ffe8af', 1.5, [16, y - h], [22, y], [16, y + h])
    const arc = [
      [16, y - h],
      [25, y - h * 0.6],
      [30, y],
      [25, y + h * 0.6],
      [16, y + h],
    ]
    edge(ink, 5, ...arc)
    edge(big ? gold : '#cf7941', 3.4, ...arc)
    edge(snow, 2, [11, y], [33, y])
    face(metal, [30, y + 4], [39, y], [30, y - 4])
    if (big) for (let i = 0; i < 3; i++) edge('#ffc358', 3, [-16 - i * 3, 31], [-19 - i * 3, 40 + i * 3])
  }
  if (type === 'gunner' || type === 'dragoon' || type === 'infantry') {
    const modern = type === 'infantry'
    edge(ink, 8, [-10, h - 7], [7, h + 1], [30, h + 14])
    edge(modern ? steel : wood, 4, [-10, h - 6], [8, h + 3])
    edge(metal, 2.2, [7, h + 5], [30, h + 16])
    gem(2, h - 1, 4, 4, b)
    if (modern) for (let j = 0; j < 3; j++) edge(gold, 2.7, [-14 + 4 * j, 13], [-14 + 4 * j, 20])
  }
  if (type === 'paradox') {
    for (const d of both) {
      gem(d * 20, 24, 10, 16, '#9443df')
      face('#90fcff', [d * 24, 30], [d * 32, 60], [d * 19, 42])
    }
    oval(0, 63, 24, 6, null, '#c383ff', 3)
    gem(0, 19, 9, 10, '#4a2891')
    gem(0, 20, 5, 6, '#79fbff')
  }
  if (type === 'spy') {
    face(b, [-18, 30], [-36, 34], [-30, 25], [-40, 21], [-15, 19])
    oval(17, 15, 8, 8, '#4094bd', gold, 2.7)
    oval(19, 17, 3, 3, snow)
    edge(gold, 3.5, [12, 10], [8, 4])
  }
}
