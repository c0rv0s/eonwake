// Lineage companions and guardians share the board projection with their riders.
export function creature(type, kit) {
  switch (type) {
    case 'stag':
      mount(type, kit)
      break
    case 'queen':
    case 'beetle':
    case 'wasp':
      brood(type, kit)
      break
    case 'sprite':
    case 'frostling':
      spirit(type, kit)
      break
    case 'ancient':
      grove(kit)
      break
    case 'golem':
    case 'colossus':
    case 'titan':
      giant(type, kit)
      break
    case 'leviathan':
    case 'wyrm':
      serpent(type, kit)
      break
    default:
      return false
  }
  return true
}

export function mount(type, { a, b, sides, ink, snow, steel, gold, wire, block, relief, stride }) {
  const stag = type === 'stag',
    barded = type === 'knight'
  const coat = stag ? '#e69046' : type === 'dragoon' ? '#605276' : barded ? '#8196b6' : '#b7663b'
  const mane = stag ? '#964530' : barded ? b : '#54313c'
  const step = 4 * stride
  for (const d of sides) {
    for (const x of [-12, 12]) {
      const foot = x + Math.sign(x) * (3 + step * d)
      const lift = Math.max(0, stride * d * Math.sign(x) * 5)
      wire(mane, 5, [x, 6 * d, 17], [x - 2, d * 7, 9], [foot, d * 7, lift + 2])
      block(foot, d * 7, lift, 6, 5, 4, ink, mane, 1)
    }
  }
  const { face, edge, oval, gem, crest } = relief([0, 0, 0])
  face(mane, [-13, 25], [-27, 28], [-37, 16 + step], [-30, 17 + step], [-30, 9 + step], [-20, 14])
  face(coat, [-20, 24], [-30, 21], [-37, 16 + step], [-27, 27])
  block(0, 0, 12, 42, 19, 15, coat, stag ? '#ffd598' : '#eba064', 6)
  if (!stag) {
    block(-5, 0, 23, 24, 24, 5, b, a, 3)
    face(b, [-21, 24], [-3, 19], [-7, 9], [-19, 12])
    edge(gold, 2, [-20, 15], [-7, 12])
  }
  const h = stag ? 12 : 0
  face(coat, [5, 11], [9, 31 + h], [13, 44 + h], [25, 41 + h], [19, 13], [11, 8])
  face(mane, [5, 15], [2, 34 + h], [13, 46 + h], [12, 28 + h])
  face('#ffdda4', [13, 10], [18, 31 + h], [23, 29 + h], [19, 14])
  face(mane, [14, 38 + h], [9, 51 + h], [19, 44 + h])
  face(coat, [17, 41 + h], [24, 50 + h], [24, 40 + h])
  face(coat, [10, 37 + h], [16, 45 + h], [26, 42 + h], [39, 29 + h], [33, 22 + h], [15, 28 + h])
  face(barded ? snow : '#ffd6a2', [16, 45 + h], [26, 42 + h], [35, 32 + h], [25, 34 + h])
  face(mane, [29, 30 + h], [37, 33 + h], [40, 27 + h], [34, 21 + h], [28, 23 + h])
  if (barded) {
    face(steel, [10, 39], [19, 48], [27, 43], [30, 34], [23, 30], [13, 31])
    edge(gold, 2.4, [13, 42], [22, 45], [29, 39])
    gem(17, 43, 4, 6, a)
  }
  oval(23, 36 + h, 3, 3.8, ink)
  oval(24, 37 + h, 1.2, 1.4, snow)
  oval(35, 27 + h, 1.6, 1.2, ink)
  if (stag) {
    for (const d of [-1, 1]) {
      const x = 16 + 7 * d
      edge(gold, 4, [x, 55], [x + d * 4, 67], [x + d * 8, 78])
      edge('#fff4bb', 3.2, [x + d * 3, 65], [x + d * 12, 68], [x + d * 14, 74])
      edge('#fff4bb', 3, [x + d * 6, 71], [x + d * 1, 77])
    }
    for (const x of [-12, -3, 5]) gem(x, 21, 2, 2, snow)
    crest(4, 28, 8)
  } else {
    edge(a, 3, [14, 41], [20, 28], [31, 25])
    edge('#4a2d31', 1.8, [4, 30], [15, 24], [29, 27])
    gem(18, 30, 2.8, 3, gold)
  }
}

function wings({ relief, both, a, snow }, high, wide) {
  const { face, edge } = relief([-5, 0, 18])
  for (const d of both) {
    const tip = wide * d
    face(a, [0, 3], [tip, high], [tip * 0.9, high * 0.36], [tip * 0.56, 5], [tip * 0.74, -6], [6 * d, 0])
    face('#acfbff', [7 * d, 8], [tip * 0.92, high - 5], [tip * 0.8, high * 0.42], [tip * 0.48, 10])
    face('#61cbdc', [7 * d, 8], [tip * 0.92, high - 5], [tip * 0.48, 10])
    edge(snow, 1.8, [8 * d, 8], [tip * 0.95, high - 3])
  }
}

function brood(type, kit) {
  const { a, b, ink, snow, gold, wire, stone, sides, relief, shard, stride } = kit
  const queen = type === 'queen',
    wasp = type === 'wasp',
    z = wasp ? 12 : queen ? 6 : 0
  if (queen || wasp) wings(kit, queen ? 44 : 39 + stride * 5, queen ? 39 : 36)
  for (const d of sides)
    for (const x of [-14, 0, 14]) {
      const foot = x * 1.38 + stride * (x === 0 ? 4 : -4)
      wire(ink, 4, [x * 0.7, 0, z + 14], [x, d * 21, z + 20], [foot, d * 25, z + 4])
      stone([x, d * 21, z + 20], 3, 3, b)
    }
  stone([-11, 0, z + 19], 19, 15, b)
  stone([-11, 0, z + 23], 17, 12, a)
  if (wasp) {
    shard([-19, 0, z + 19], [-38, 0, z + 13], 5, ink)
    for (const x of [-14, -5]) wire(gold, 3, [x, -13, z + 18], [x, 0, z + 30], [x, 13, z + 18])
  } else for (const d of sides) stone([-12, d * 7, z + 26], 4, 3, snow)
  stone([7, 0, z + 17], 13, 12, ink)
  const { face, edge, oval, gem, crest } = relief([9, 0, 36 + z], queen ? 1.13 : 1)
  gem(0, 0, 19, 16, ink)
  for (const d of sides) {
    edge(ink, 2.6, [6 * d, 10], [13 * d, 22])
    gem(13 * d, 22, 3.5, 3.5, gold)
    oval(3 + d * 8, 1, 6.5, 8, queen ? gold : wasp ? '#ff9234' : a)
    oval(1 + d * 8, 3, 2.6, 3.3, snow)
    face(snow, [4 + 10 * d, -8], [3 + 7 * d, -18], [3 + 3 * d, -10])
  }
  if (queen) {
    face(gold, [-16, 11], [-19, 27], [-6, 19], [0, 32], [7, 20], [19, 26], [15, 11], [2, 8])
    face('#ff8b32', [-16, 11], [0, 18], [15, 11], [2, 8])
    gem(1, 16, 4, 6, a)
    crest(0, -21, 8)
  } else if (wasp) edge(gold, 3, [-8, -16], [2, -20], [11, -15])
}

function spirit(type, kit) {
  const { a, b, gold, ink, trim, both, stone, shard, relief, stride } = kit
  const frost = type === 'frostling'
  if (!frost) wings(kit, 46 + stride * 5, 36)
  for (const d of both) {
    if (frost) shard([0, 12 * d, 11], [0, 25 * d, 35], 9, '#62b8ee')
    else stone([0, d * 14, 18], 5, 6, trim)
  }
  const { face, oval, gem, crest } = relief([0, 0, 39])
  face(b, [-9, -6], [12, -9], [16, -26], [0, -36], [-18, -24])
  face(frost ? '#9defff' : a, [-9, -6], [2, -10], [0, -36], [-18, -24])
  gem(0, 1, 19, 18, frost ? '#356eaf' : '#ffdc9b')
  for (const d of both) {
    face(frost ? '#c2ffff' : a, [d * 4, 13], [d * 25, 23], [d * 17, 0], [d * 4, 5])
    oval(4 + d * 6, -1, 2.7, 5, frost ? '#a7ffff' : ink)
  }
  if (frost) {
    for (let i = -1; i <= 1; i++) shard([0, i * 10, 47], [0, i * 20, i ? 61 : 73], 8, i ? a : '#bffaff')
    face('#e7ffff', [-12, -9], [14, -10], [3, -26])
  } else {
    oval(0, 26, 15, 4, null, gold, 3)
    crest(0, -20, 7)
  }
}

function grove({ a, b, gold, wood, wire, stone, relief, block, sides }) {
  for (const d of sides) {
    for (const x of [-1, 1]) wire('#6e402e', 8, [0, 0, 16], [x * 15, d * 10, 6], [x * 21, d * 14, 2])
    wire(wood, 9, [2, 0, 23], [0, 24 * d, 26], [-2, 28 * d, 46])
    stone([-2, d * 27, 43], 10, 9, b)
  }
  block(0, 0, 7, 26, 27, 39, '#884634', '#ce823a', 5)
  const { face, edge, gem, crest } = relief([0, 0, 26])
  for (const d of sides) {
    edge('#542d2a', 2.6, [d * 14, 10], [d * 10, -5], [d * 13, -15])
    face('#fff57c', [2 + d * 15, 9], [2 + d * 3, 3], [2 + d * 4, -1], [2 + d * 11, 1])
  }
  crest(3, -13, 8)
  for (const [x, y, r, col] of [
    [-17, 18, 17, b],
    [16, 17, 18, b],
    [0, 29, 21, a],
    [-21, 26, 13, '#81bc45'],
    [20, 27, 13, '#b5dd53'],
    [-6, 36, 15, '#a2d54e'],
    [6, 28, 15, a],
  ])
    gem(x, y, r, r * 0.88, col)
  gem(3, 19, 5, 9, gold)
}

function giant(type, { a, b, ink, snow, gold, steel, stone, block, sides, relief, stride }) {
  const titan = type === 'titan',
    king = type === 'colossus'
  const core = titan ? '#ff7834' : king ? gold : '#72f4ff'
  const rock = king ? '#526382' : '#423956'
  if (titan)
    for (const d of sides) {
      block(-9, d * 14, 25, 9, 9, 31, rock, core, 2)
      stone([-9, d * 14, 59], 5, 8, '#ff773e')
      stone([-9, d * 14, 58], 3, 6, '#fff69b')
    }
  for (const d of sides) block(3 + 4 * d * stride, d * 10, 0, 19, 15, 13, ink, rock, 3)
  block(0, 0, 11, 23, 32, 24, rock, a, 6)
  for (const d of sides) {
    const x = 3 - d * stride * 4
    stone([x, d * 23, 20], 13, 17, rock)
    stone([x + 4, d * 24, 13], 10, 11, ink)
    stone([x, d * 23, 31], 14, 9, core)
    stone([x, d * 23, 35], 14, 11, king ? gold : a)
    if (!king) stone([x, d * 22, 40], 8, 9, b)
  }
  const { face, edge, oval, gem, crest } = relief([0, 0, 45])
  gem(0, 1, 20, 17, king ? steel : b)
  face(ink, [-17, 5], [3, 8], [17, 5], [15, -9], [4, -14], [-15, -10])
  for (const d of sides) {
    face(core, [3 + d * 13, 4], [3 + d * 4, 1], [3 + d * 4, -4], [3 + d * 11, -2])
    oval(3 + d * 7, 0, 2.3, 1.6, snow)
  }
  if (king) {
    face(gold, [-20, 6], [-23, 23], [-9, 15], [1, 30], [11, 15], [22, 22], [19, 7], [3, 4])
    face('#fff3ad', [-20, 6], [-23, 23], [-9, 15], [1, 30], [2, 11])
    gem(2, 12, 5, 6, a)
    crest(2, -22, 10)
  } else {
    face(a, [-20, 6], [-14, 17], [0, 21], [17, 17], [20, 5], [1, 3])
    edge(core, 3, [-18, 8], [1, 5], [18, 8])
    gem(1, 18, 6, 11, core)
    gem(1, -23, 11, 11, b)
    gem(1, -22, 6, 7, core)
    if (titan) for (const d of sides) face(core, [d * 13, 12], [d * 17, 28], [d * 7, 18])
  }
}

function serpent(type, { a, b, snow, ink, trim, stone, shard, relief, sides }) {
  const ice = type === 'wyrm',
    scale = ice ? '#74ceff' : a,
    spine = ice ? '#cefaff' : trim
  // Coil and fins trail the neck, keeping the whole base on one tile.
  for (const d of sides) shard([-18, 11 * d, 12], [-27, 23 * d, ice ? 51 : 38], 9, scale)
  for (let i = 0; i < 10; i++) {
    const ang = i * 0.55 - 2.1,
      x = Math.cos(ang) * 19,
      y = Math.sin(ang) * 18
    stone([x, y, 8 + i * 0.49], 6 + i * 0.66, 6 + i * 0.55, i % 3 ? b : scale)
  }
  for (let i = 0; i < 5; i++) {
    const x = i * 4 - 10
    stone([x, 0, 17 + i * 7], 14, 13, scale)
    stone([x + 6, 0, 16 + i * 7], 9, 8, spine)
  }
  const { face, edge, gem, oval } = relief([8, 0, 50])
  face(ice ? '#95f7ff' : b, [-10, -11], [-3, -27], [-12, -40], [-26, -36], [-37, -14], [-29, -20], [-17, -25])
  face(spine, [-37, -14], [-30, -33], [-26, -36], [-29, -24])
  for (const d of sides) {
    edge(spine, 2.6, [d * 12, -9], [d * 14, -17], [d * 23, -16])
  }
  for (const d of sides) {
    face(b, [d * 12, 1], [d * 31, 22], [d * 25, -10], [d * 9, -7])
    face(scale, [d * 14, 1], [d * 29, 18], [d * 21, -2])
    face(spine, [d * 7, 8], [d * 19, 27], [d * 18, 6])
  }
  gem(1, 2, 20, 16, scale)
  for (const d of sides) {
    face(ink, [2 + 15 * d, 7], [2 + 3 * d, 1], [2 + 5 * d, -5], [2 + 12 * d, -2])
    oval(3 + d * 7, 0, 2, 2, spine)
  }
  gem(7, -10, 16, 9, ice ? '#b7f2ff' : b)
  for (const d of sides) {
    oval(8 + d * 6, -9, 2, 2, ink)
    face(snow, [8 + d * 10, -13], [8 + d * 8, -24], [8 + d * 5, -15])
  }
  gem(1, 14, 5, ice ? 14 : 9, spine)
}
