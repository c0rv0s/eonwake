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
  wood = '#995137'
const both = [-1, 1]
export function miniature({ poly, line, disk, facet, seal, tint }, f, type, bearing, tilt) {
  const [dx, dy] = directions[bearing]
  const point = ([x, y, z]) => [x * dx + y * dy, (x * dy - y * dx) * tilt - z]
  const paint = (color, ...points) => poly(points.map(point), color)
  const wire = (color, width, ...points) => line(points.map(point), color, width)
  const dot = (where, r, color, h = r) => disk(...point(where), r, h, color)
  const stone = (where, r, h, color) => facet(...point(where), r, h, color, 8)
  const a = f.color,
    b = f.dark,
    trim = f.trim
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
  const wings = (col, high = 40) => {
    for (const d of both) {
      paint(col, [-7, 0, 21], [-22, d * 31, high], [-18, d * 33, high - 11], [-6, d * 18, 13])
      paint(trim, [-6, 0, 19], [-22, d * 31, high], [-9, d * 19, 23])
      paint(tint(col, -28), [-5, 0, 18], [-9, d * 27, 19], [-12, d * 19, 6])
    }
  }
  // Decks, prows and wakes share the heading of the embarked unit.
  if (['raft', 'skiff', 'rammer', 'battleship'].includes(type)) {
    const heavy = type === 'battleship',
      assault = type === 'rammer'
    for (const d of both) wire('#cefaff', 2.2, [-27, 18 * d, 0], [-11, d * 15, 0], [14, d * 12, 0])
    if (type === 'raft') {
      for (const d of [-2, -1, 0, 1, 2])
        block(0, d * near * 6, 0, 39, 5.7, 6, wood, d % 2 ? '#eca85f' : '#ffc37a')
      for (const x of [-11, 10]) wire('#724232', 2, [x, -15, 7], [x, 15, 7])
      wire(wood, 3, [-6, 0, 7], [-6, 0, 37])
      paint(a, [-6, 0, 37], [-23, 0, 32], [-6, 0, 26])
      paint(b, [-6, 0, 37], [-10, near * 6, 32], [-6, 0, 26])
      block(14, 0, 6, 7, 11, 3, b, a)
      return
    }
    const len = heavy ? 33 : 28,
      width = heavy ? 15 : 12
    const hull = [
      [-len + 3, -width + 3],
      [len * 0.45, -width],
      [len, 0],
      [len * 0.45, width],
      [-len + 3, width - 3],
    ]
    solid(hull, 0, 13, heavy ? '#3d547b' : '#703d36', wood, 0.75)
    solid(hull, 12, 4, a, heavy ? '#a5bdd5' : '#ffd687')
    if (heavy) {
      block(-6, 0, 16, 21, 20, 15, b, a)
      block(-6, 0, 31, 16, 16, 6, steel, snow)
      block(-9, 0, 37, 6, 7, 8, ink, steel)
      for (const x of [-19, 14]) {
        block(x, 0, 16, 11, 15, 9, steel, snow)
        for (const d of both) wire(ink, 3, [x, d * 3, 22], [x + 15, d * 3, 26])
      }
    } else if (assault) {
      for (const d of both) {
        for (const x of [-14, -4, 6]) wire('#f5b260', 3, [x, d * 9, 17], [x - 8, d * 21, 1])
        paint(gold, [14, d * 10, 15], [38, 0, 17], [16, 0, 7])
      }
      block(-7, 0, 16, 13, 16, 7, b, a)
      shard([3, 0, 15], [9, 0, 43], 8, trim)
    } else {
      wire('#653c36', 3, [-5, 0, 16], [-5, 0, 54])
      for (const d of sides) {
        paint(snow, [-5, 0, 53], [-5, 13 * d, 49], [3, 15 * d, 24], [6, 0, 22])
        paint(d === near ? a : b, [-5, 0, 53], [6, 0, 22], [5, 7 * d, 23], [-5, 6 * d, 51])
        paint('#eed4ac', [-5, 13 * d, 49], [3, 15 * d, 24], [6, 0, 22])
        // Keep the curved sail visible in profile.
        if (!dy && d === near)
          paint(snow, [-5, 13 * d, 49], [4, 12 * d, 45], [8, 13 * d, 33], [3, 15 * d, 24])
      }
      block(16, 0, 16, 8, 8, 4, b, gold)
    }
    return
  }
  if (type === 'plane' || type === 'drone') {
    const drone = type === 'drone'
    for (const d of both) {
      paint(snow, [19, 0, 22], [-14, 33 * d, 23], [-18, 32 * d, 24], [-14, 0, 24])
      paint(a, [2, 15 * d, 23], [-14, 33 * d, 23], [-17, 24 * d, 24])
      if (drone)
        for (const x of [-14, 14]) {
          wire(ink, 4, [0, 0, 21], [x, d * 21, 22])
          disk(...point([x, d * 21, 23]), 10, 6, b, trim, 2)
          dot([x, d * 21, 25], 4, snow, 2)
        }
    }
    solid(
      [
        [-26, -6],
        [9, -7],
        [35, 0],
        [9, 7],
        [-26, 6],
      ],
      19,
      9,
      b,
      a,
    )
    block(9, 0, 28, 14, 9, 5, ink, '#aaeaff', 3)
    paint(trim, [-26, 0, 27], [-29, 0, 44], [-20, 0, 41], [-10, 0, 27])
    return
  }
  if (['catapult', 'bombard', 'artillery', 'tank'].includes(type)) {
    const cat = type === 'catapult',
      tank = type === 'tank'
    for (const d of sides) block(0, d * 12, 0, 43, 10, 14, ink, steel, 4)
    block(0, 0, 9, 39, 27, 10, cat ? wood : b, cat ? '#ecad61' : a)
    if (cat) {
      for (const d of both) paint(wood, [-15, d * 10, 18], [0, d * 10, 36], [12, d * 10, 18])
      wire('#71402d', 7, [14, 0, 14], [-21, 0, 44])
      stone([-21, 0, 48], 10, 9, ink)
      wire(a, 4, [0, -13, 31], [0, 13, 31])
    } else {
      block(-4, 0, 18, 22, 20, 13, b, a, 3)
      wire(ink, 8, [0, 0, 28], [32, 0, tank ? 29 : 42])
      wire(steel, 4, [0, 0, 31], [32, 0, tank ? 32 : 45])
    }
    for (const x of [-13, 0, 13]) dot([x, near * 17, 8], 4, steel)
    return
  }
  const mounted = ['rider', 'knight', 'dragoon'].includes(type)
  if (mounted || type === 'stag') {
    const stag = type === 'stag',
      coat = stag ? '#db8940' : '#ab623c'
    for (const d of sides) for (const x of [-12, 11]) block(x, d * 6, 0, 7, 6, 17, '#674035', coat)
    wire('#573041', 6, [-17, 0, 20], [-25, 0, 19], [-30, 0, 8])
    block(0, 0, 12, 39, 18, 15, coat, '#dd9256', 4)
    block(15, 0, 18, 12, 14, 17, coat, coat)
    block(22, 0, 28, 21, 14, 12, type === 'knight' ? steel : coat, trim, 3)
    for (const d of both) {
      shard([15, d * 5, 39], [13, d * 8, 48], 4, coat)
      dot([23, d * 7, 34], 2, ink)
      if (stag) wire(gold, 3, [19, d * 5, 38], [15, d * 14, 52], [16, d * 19, 61])
    }
    if (stag) {
      for (const d of both) wire(trim, 3, [18, d * 12, 48], [23, d * 16, 55])
      dot([32, 0, 32], 3, ink)
      seal(...point([7, near * 9, 22]), 7, f)
      return
    }
  }
  const insect = ['queen', 'beetle', 'wasp'].includes(type)
  const dragon = type === 'leviathan' || type === 'wyrm'
  const giant = ['colossus', 'golem', 'titan', 'ancient'].includes(type)
  const spy = type === 'spy'
  const family =
    spy || type === 'mindbender'
      ? 7
      : insect
        ? 1
        : type === 'sprite' || type === 'ancient'
          ? 3
          : type === 'frostling' || type === 'wyrm'
            ? 8
            : type === 'leviathan'
              ? 5
              : type === 'robot' || type === 'paradox' || type === 'titan' || type === 'golem'
                ? 6
                : f.f
  const frost = family === 8
  const mantle = spy ? '#2e3652' : giant ? '#606682' : a
  // Mounted heads and raised weapons stay upright above the saddle.
  const rise = mounted ? 12 : insect && type === 'wasp' ? 7 : 0
  const z = rise + (giant ? 31 : 26)
  const crown = z + 23
  const crest = type === 'colossus' || type === 'queen'
  if (insect) {
    if (type !== 'beetle') wings('#93eeff', 46)
    for (const d of both)
      for (const x of [-14, 0, 14])
        wire(ink, 4, [x, 0, 15 + rise], [x, d * 22, 16 + rise], [x - 2, d * 26, rise])
    stone([-12, 0, 17 + rise], 19, 13, b)
    stone([4, 0, 18 + rise], 15, 13, mantle)
  } else if (dragon) {
    wings(a, 56)
    for (let i = 4; i >= 0; i--) stone([-6 * i, 8 * Math.sin(i), 5 + 20 / (i + 1)], 13 - i, 10, b)
    block(0, 0, 13, 20, 17, 21, a, trim, 5)
  } else {
    if (family === 3) wings(type === 'ancient' ? '#81bd51' : '#adfcfc', type === 'ancient' ? 61 : 46)
    if (family === 5 || family === 9 || family === 7)
      wire(b, 6, [-7, 0, 12], [-24, 0, 7], [-28, near * 7, 16], [-25, near * 10, 23])
    if (!mounted) for (const d of sides) block(1, d * 8, 0, giant ? 19 : 14, giant ? 14 : 10, 10, ink, b, 2)
    if (!mounted && (spy || family === 7))
      solid(
        [
          [-16, -15],
          [8, -13],
          [8, 13],
          [-16, 15],
        ],
        3,
        20,
        spy ? ink : b,
        mantle,
        1.2,
      )
    block(-1, 0, 7 + rise, giant ? 24 : 18, giant ? 31 : 23, z - rise - 4, mantle, trim, 2)
    if (!mounted) {
      block(-1, 0, 11, giant ? 25 : 19, giant ? 32 : 24, 4, b, trim, 2)
      if (dy < 0) block(-11, 0, 8, 6, 19, 16, b, trim, 2)
    }
    for (const d of sides) {
      const y = d * (giant ? 21 : 14)
      block(2, y, 10 + rise, giant ? 14 : 10, giant ? 13 : 8, 14, b, mantle, 2)
      block(-1, y, 20 + rise, giant ? 18 : 12, giant ? 18 : 10, 6, mantle, trim, 3)
    }
  }

  // The face and the back of each helmet occupy different physical planes.
  // A visible side gets its own ear plate, so a profile still reads at 30px.
  const pale = [1, 3, 9].includes(family) && !insect
  const skin = pale ? (family === 9 ? a : '#ffe1a2') : ink
  const eyes = pale ? ink : frost ? '#8ef7ff' : family === 6 ? '#ffe167' : snow
  const helm = spy
    ? '#33374f'
    : family === 4
      ? '#e0edff'
      : frost
        ? '#99edff'
        : family === 6
          ? '#494360'
          : mantle
  const fan = () => {
    for (let i = -3; i <= 3; i++) {
      const h = crown + 20 - 3 * Math.abs(i)
      shard([-9, i * 3, crown - 11], [-14 - Math.abs(i), i * 8, h], 6, i % 2 ? helm : gold)
    }
  }
  if (family === 0 && dy >= 0 && !crest) fan()
  if (frost) stone([0, 0, z], 22, 8, '#f4ffff')
  block(0, 0, z, 28, 33, 23, helm, tint(helm, 34), 4)
  if (dy > 0) {
    paint(skin, [14, -12, z + 2], [14, 12, z + 2], [14, 12, z + 17], [14, -12, z + 17])
    for (const d of both) {
      dot([14, d * 6, z + 9], 2.5, eyes, 3.8)
      paint(
        family === 0 ? gold : trim,
        [15, 0, z + 13],
        [15, d * 13, z + 19],
        [15, d * 12, z + 14],
        [15, 0, z + 10],
      )
    }
  }
  if (dx !== 0) {
    paint(
      b,
      [-10, near * 16.6, z + 1],
      [7, near * 16.6, z + 1],
      [9, near * 16.6, z + 16],
      [-10, near * 16.6, z + 16],
    )
    if (dy === 0) {
      paint(
        skin,
        [3, near * 17, z + 3],
        [11, near * 17, z + 3],
        [11, near * 17, z + 15],
        [3, near * 17, z + 15],
      )
      dot([8, near * 17, z + 9], 2.3, eyes, 3.6)
    }
    stone([-3, near * 17, z + 9], 5, 6, trim)
  }
  if (dy < 0) {
    block(-10, 0, z + 3, 10, 23, 9, b, trim)
    // A band across the nape reads differently from the eye slit.
    paint(trim, [-15, -6, z + 13], [-15, 0, z + 8], [-15, 6, z + 13], [-15, 0, z + 5])
  }
  if (crest) {
    block(0, 0, crown - 3, 30, 35, 6, gold, '#fff4a5', 4)
    for (const i of [-1, 0, 1]) shard([5, i * 13, crown], [6, i * 17, crown + (i ? 12 : 18)], 6, gold)
  } else if (insect) {
    for (const d of both) {
      wire(ink, 2.5, [7, d * 8, crown], [12, d * 13, crown + 10])
      dot([12, d * 13, crown + 10], 3, trim)
    }
  } else
    switch (family) {
      case 0:
        if (dy < 0) fan()
        stone([9, 0, crown], 5, 5, gold)
        if (dy >= 0) {
          paint('#fff2a4', [15, -6, z + 9], [15, 0, z + 14], [25, 0, z + 6], [18, 0, z - 2])
          paint('#ffaf35', [15, 6, z + 9], [15, 0, z + 14], [25, 0, z + 6], [18, 0, z - 2])
        }
        break
      case 1:
        disk(...point([0, 0, crown - 5]), 28, 11, '#ffde98', b, 2)
        stone([-3, 0, crown], 26, 15, a)
        for (const d of [-1, 0, 1]) dot([4, d * 14, crown + 8], 4, snow, 2.8)
        break
      case 2:
        for (const i of [-1, 1, 0]) stone([0, i * 14, crown + (i ? -3 : 6)], 14, 12, i ? trim : snow)
        shard([3, 0, crown], [16, 0, crown + 17], 6, gold)
        break
      case 3:
        for (const d of both) {
          shard([2, d * 12, z + 8], [0, d * 29, z + 19], 5, '#ffe7a3')
          shard([0, d * 4, crown - 3], [-12, d * 18, crown + 11], 7, b)
        }
        shard([7, 0, crown], [-1, 0, crown + 17], 6, trim)
        break
      case 4:
        disk(...point([0, 0, z + 12]), 24, 23, '#87dfff35', '#b4faff', 2.3)
        disk(...point([6, 7, crown + 2]), 7, 3, snow)
        for (const d of both) stone([0, d * 18, z + 10], 6, 9, b)
        break
      case 5:
        for (const d of sides)
          for (const i of [0, 1]) shard([0, d * 14, z + 11], [-10, d * 26, z + 13 + 13 * i], 5, i ? trim : a)
        for (const i of [-1, 0, 1]) shard([i * 9, 0, crown - 2], [i * 9 - 5, 0, crown + 12], 5, trim)
        break
      case 6:
        for (const d of sides) {
          block(0, d * 14, crown - 2, 23, 6, 6, b, trim)
          shard([-6, d * 13, crown], [-10, d * 19, crown + 14], 4, '#ff8b37')
        }
        block(4, 0, crown, 12, 6, 3, a, trim)
        break
      case 7:
        stone([-5, 0, crown - 4], 18, 12, helm)
        shard([-5, 0, crown], [-17, 0, crown + 10], 7, helm)
        if (!spy) {
          dot([7, 0, crown + 9], 8, gold)
          dot([9, 0, crown + 12], 6, b)
        }
        break
      case 8:
        for (let i = -2; i <= 2; i++)
          shard([0, i * 6, crown - 4], [-4, i * 11, crown + 21 - 5 * Math.abs(i)], 6, i % 2 ? a : '#c9ffff')
        break
      case 9:
        for (const d of both) {
          shard([0, d * 11, crown - 3], [-5, d * 18, crown + 13], 7, b)
          shard([15, d * 9, z + 6], [18, d * 8, z - 4], 3, snow)
          paint(b, [-10, d * 9, crown], [4, d * 9, crown], [0, d * 5, crown])
        }
        break
    }
  // Class equipment sits on the leading or near flank. Project its grip
  // separately from the head so a side view never tilts the soldier.
  const grip = near * 16
  if (type === 'guard' || type === 'defender') {
    const big = type === 'defender',
      color = big ? steel : b
    const [x, y] = point([6, near * 18, 17])
    const radius = big ? 15 : 11
    const half = radius * (dx === 0 ? 0.77 : 1)
    if (big || [3, 6, 8].includes(f.trait)) {
      poly(
        [
          [x - half, y - radius],
          [x + half, y - radius],
          [x + half * 0.88, y + 4],
          [x, y + radius],
          [x - half * 0.88, y + 4],
        ],
        color,
        trim,
        2,
      )
    } else if ([1, 2, 9].includes(f.trait)) disk(x, y, half, radius, color, trim, 2)
    else facet(x, y, half, radius, b, 6)
    if (big) seal(x, y, radius * 0.67, f)
    else {
      poly(
        [
          [x - half * 0.77, y - 2],
          [x, y - 7],
          [x + half * 0.77, y - 2],
          [x, y + 6],
        ],
        trim,
      )
      poly(
        [
          [x, y - 7],
          [x + half * 0.77, y - 2],
          [x, y + 6],
        ],
        tint(trim, -40),
      )
    }
    if (dy >= 0) {
      wire(wood, 4, [12, -grip, 9], [16, -grip, 19])
      shard([14, -grip, 16], [24, -grip, 34], 4, snow)
    }
  } else if (type === 'mindbender') {
    wire(gold, 4, [10, grip, 3], [17, grip, 57])
    stone([17, grip, 57], 11, 10, '#bb57ff')
    dot([17, grip, 57], 8, '#acfaff', 5)
    dot([17, grip, 57], 2.5, ink, 5)
    disk(...point([0, 0, crown + 17]), 23, 6, null, '#a6ffff', 3)
  } else if (type === 'paradox') {
    for (const d of both) {
      stone([1, d * 18, 31], 10, 15, '#ab53ff')
      shard([1, d * 18, 40], [-10, d * 21, 61], 7, '#aeffff')
    }
    stone([17, 0, 29], 10, 11, '#622cb7')
    stone([17, 0, 29], 6, 7, '#92ffff')
  } else if (type === 'archer' || type === 'longbow') {
    const h = type === 'longbow' ? 30 : 21
    const x = type === 'longbow' ? 31 : 26
    wire(trim, 1.6, [16, grip, 23 - h], [16, grip, 23 + h])
    wire(wood, 4, [16, grip, 23 - h], [x, grip, 15], [x, grip, 30], [16, grip, 23 + h])
    wire(snow, 2, [7, grip, 22], [x + 7, grip, 22])
  } else if (['gunner', 'dragoon', 'infantry'].includes(type)) {
    wire(ink, 6, [0, grip, 14 + rise], [33, grip, 31 + rise])
    wire(steel, 2.5, [9, grip, 21 + rise], [34, grip, 34 + rise])
  } else if (['spear', 'tideguard', 'mage', 'dissident'].includes(type)) {
    wire(wood, 3.5, [10, grip, 3], [15, grip, 59])
    if (type === 'mage') stone([15, grip, 61], 7, 8, trim)
    else if (type === 'dissident')
      paint('#ff4e53', [15, grip, 60], [-18, grip, 64], [-10, grip, 50], [14, grip, 46])
    else
      for (const offset of type === 'spear' ? [0] : [-6, 0, 6])
        shard([15, grip, 51], [17 + offset, grip, 69], 4, type === 'spear' ? snow : gold)
  } else if (['knight', 'sword', 'spy'].includes(type)) {
    wire(gold, 4, [5, grip, 21 + rise], [19, grip, 15 + rise])
    shard([12, grip, 18 + rise], [24, grip, (spy ? 32 : 52) + rise], 5, snow)
  }
}
