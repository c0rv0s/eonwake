export function vehicle(type, kit) {
  switch (type) {
    case 'raft':
    case 'skiff':
    case 'rammer':
    case 'battleship':
      boat(type, kit)
      break
    case 'drone':
    case 'plane':
      aircraft(type, kit)
      break
    case 'tank':
    case 'catapult':
    case 'bombard':
    case 'artillery':
      carriage(type, kit)
      break
    default:
      return false
  }
  return true
}

function pennant(kit, anchor, high) {
  const { a, b, gold, wire, stone, relief, stride } = kit
  const top = [anchor[0], anchor[1], anchor[2] + high]
  wire('#542d32', 2.7, anchor, top)
  const { face, edge } = relief(top)
  face(b, [0, -1], [-21, 2 + stride], [-15, -5], [-20, -11], [0, -12])
  face(a, [0, -1], [-21, 2 + stride], [-12, -3], [0, -9])
  edge(gold, 1.7, [0, -1], [-20, 2 + stride])
  stone(top, 2.8, 2.8, gold)
}

function boat(type, kit) {
  const { a, b, gold, steel, snow, ink, wood, sides, near, wire, block, solid, relief, paint, dot, stride } =
    kit
  const heavy = type === 'battleship',
    assault = type === 'rammer'
  for (const d of sides) {
    const end = -28 - 6 * Math.abs(stride)
    wire('#8be9ff', 4, [end, 20 * d, 0], [-12, d * 14, 0], [12, d * 12, 0])
    wire('#f0ffff', 1.7, [end - 6, 23 * d, 0], [-21, d * 18, 0], [-15, d * 17, 0])
    dot([-22, d * 24, 0], 2, '#ebffff', 1)
  }
  if (type === 'raft') {
    for (let j = -2; j <= 2; j++) {
      const d = j * near
      block(0, d * 6, 0, 43, 5.5, 7, wood, j % 2 ? '#f4a14e' : '#ffd087', 1)
      dot([kit.dy < 0 ? -22 : 22, d * 6, 3], 2.8, '#ffcc79')
    }
    for (const x of [-13, 10]) wire('#754131', 2.6, [x, -15, 7], [x, 15, 7])
    block(9, 0, 7, 11, 15, 6, b, a, 2)
    wire(gold, 2.2, [9, -8, 14], [9, 8, 14])
    pennant(kit, [-8, 0, 7], 31)
    return
  }
  const len = heavy ? 34 : 29,
    w = heavy ? 15 : 13
  const hull = [
    [-len + 2, 4 - w],
    [-len + 9, -w],
    [len * 0.5, -w],
    [len, 0],
    [len * 0.5, w],
    [-len + 9, w],
    [-len + 2, w - 4],
  ]
  solid(hull, 0, 5, ink, b, 0.8)
  solid(hull, 5, 8, heavy ? '#405474' : b, a, 0.9)
  solid(hull, 13, 3, a, heavy ? '#bfd4e3' : '#ffc479')
  for (const x of [-14, -6, 2, 10]) dot([x, near * w, 9], 1.7, '#fff49b')
  if (heavy) {
    block(-6, 0, 17, 23, 20, 14, '#667e9f', snow, 3)
    block(-5, 0, 26, 23, 21, 5, ink, a, 3)
    for (const x of [-12, -6, 0]) dot([x, near * 11, 29], 1.7, '#aaffff')
    block(-5, 0, 31, 17, 15, 6, b, snow, 3)
    for (const x of [-11, -2]) {
      block(x, 0, 37, 6, 8, 10, ink, steel, 2)
      block(x, 0, 44, 7, 9, 3, a, ink, 2)
    }
    for (const x of [-21, 16]) {
      block(x, 0, 16, 13, 15, 8, steel, snow, 3)
      for (const d of sides) wire(ink, 3.4, [x, 3 * d, 22], [x + 15, 3 * d, 26])
    }
    pennant(kit, [-14, 0, 34], 23)
  } else if (assault) {
    for (const d of sides) {
      for (const x of [-14, -4, 6]) wire('#ffb35b', 3.5, [x, d * 9, 17], [x - 9, d * 23, 1])
      paint('#ffae37', [15, d * 11, 18], [39, 0, 17], [17, 0, 6])
      paint('#fff395', [15, d * 11, 18], [39, 0, 17], [20, 0, 19])
    }
    const { face, oval } = relief([18, 0, 12])
    face(b, [-8, 3], [1, 24], [11, 30], [18, 20], [9, 18], [7, 6])
    face(a, [1, 24], [11, 30], [18, 20], [8, 22], [4, 7])
    face(gold, [7, 26], [3, 35], [12, 29])
    oval(11, 25, 2.4, 2.4, snow)
    for (const x of [-13, -2, 9]) {
      const shield = relief([x, near * 13, 15])
      shield.oval(0, 0, 6, 6, b, gold, 1.5)
      shield.gem(0, 0, 3, 3, a)
    }
    pennant(kit, [-18, 0, 16], 23)
  } else {
    pennant(kit, [-6, 0, 16], 48)
    const { face, edge, crest } = relief([-6, 0, 18])
    face('#d0e5eb', [-3, 39], [-23, 3], [-3, 5])
    face(snow, [-3, 39], [-18, 10], [-3, 5])
    face(a, [0, 40], [17, 31], [26, 5], [0, 1])
    face(b, [17, 31], [26, 5], [0, 1], [14, 11])
    face('#efffff', [0, 40], [17, 31], [20, 24], [1, 34])
    edge(gold, 2.1, [-1, 1], [26, 5])
    crest(9, 15, 7)
  }
}

function aircraft(type, { a, b, snow, ink, trim, steel, sides, wire, solid, paint, block, relief, stride }) {
  const z = 25 + Math.abs(stride) * 3
  if (type === 'drone') {
    for (const d of sides)
      for (const x of [-18, 18]) {
        const y = d * 19
        wire(ink, 5, [0, 0, z], [x, y, z])
        wire(a, 2, [0, 0, z + 2], [x, y, z + 2])
        const { oval, edge } = relief([x, y, z + 2])
        oval(0, 0, 12, 7, ink, b, 2)
        oval(0, 1, 11, 6, null, '#a1faff', 2.6)
        edge(steel, 2.3, [-8, 2 * stride], [8, -2 * stride])
        oval(0, 1, 3, 2, snow)
      }
    block(0, 0, z - 4, 21, 19, 12, b, a, 6)
    const { oval, gem } = relief([10, 0, z])
    oval(0, 0, 9, 8, ink, snow, 2.3)
    gem(1, 0, 5, 5, '#4feaff')
    oval(2, 1, 2, 2, snow)
    return
  }
  for (const d of sides) {
    wire('#bffbff', 3, [-17, 6 * d, z], [-34, 6 * d, z - 1])
    paint(steel, [22, 0, z], [-14, 39 * d, z], [-22, 35 * d, z], [-15, 0, z])
    paint(snow, [22, 0, z], [-14, 39 * d, z], [-5, 9 * d, z + 3])
    paint(a, [0, 21 * d, z + 1], [-14, 39 * d, z], [-22, 35 * d, z], [-7, 19 * d, z])
    paint(b, [-8, 9 * d, z], [-30, 17 * d, z + 2], [-22, 0, z + 1])
  }
  solid(
    [
      [-26, -7],
      [10, -8],
      [39, 0],
      [10, 8],
      [-26, 7],
    ],
    z - 4,
    9,
    b,
    a,
  )
  paint(snow, [-22, 1, z + 5], [7, -5, z + 6], [39, 0, z + 5], [7, 5, z + 7])
  block(9, 0, z + 5, 19, 10, 5, ink, '#66daff', 4)
  wire('#e6ffff', 2.4, [3, 2, z + 11], [11, 2, z + 11])
  for (const d of sides) {
    paint(b, [-26, 6 * d, z], [-31, 11 * d, z + 20], [-23, 11 * d, z + 18], [-12, 6 * d, z + 3])
    paint(trim, [-31, 11 * d, z + 20], [-23, 11 * d, z + 18], [-20, 9 * d, z + 13], [-29, 10 * d, z + 15])
  }
}

function carriage(type, kit) {
  const { a, b, gold, steel, snow, ink, wood, near, sides, wire, dot, block, relief, stone, paint } = kit
  const cat = type === 'catapult',
    tank = type === 'tank',
    bomb = type === 'bombard'
  const wheels = cat || bomb
  for (const d of sides) {
    if (!wheels) block(0, d * 13, 0, 51, 11, 15, ink, steel, 4)
    for (const x of wheels ? [-14, 13] : [-17, -6, 5, 16]) {
      const { oval, edge } = relief([x, d * (wheels ? 16 : 19), wheels ? 10 : 7])
      oval(0, 0, wheels ? 9 : 4.5, wheels ? 10 : 5.2, wheels ? wood : steel, ink, 2.4)
      if (wheels) {
        oval(0, 0, 6, 7, ink, gold, 1.8)
        edge(wood, 2.5, [0, 6], [0, -6])
        edge(wood, 2.5, [-5, 0], [5, 0])
      }
      oval(0, 0, wheels ? 3 : 2, wheels ? 3 : 2, wheels ? gold : b)
    }
  }
  block(0, 0, 11, 44, 29, 9, wheels ? wood : b, wheels ? '#ebb477' : a, 4)
  if (cat) {
    for (const d of sides) {
      wire('#774232', 6, [-17, d * 11, 19], [0, d * 11, 38], [13, d * 11, 19])
      wire('#ffbd65', 2.5, [-17, d * 11, 20], [0, d * 11, 39], [13, d * 11, 20])
    }
    wire(wood, 7, [15, 0, 15], [-23, 0, 48])
    wire('#ffe192', 2, [15, 0, 18], [-23, 0, 51])
    wire(b, 6, [0, -14, 34], [0, 14, 34])
    for (const d of sides) dot([0, d * 14, 34], 4, gold)
    stone([-23, 0, 51], 11, 11, '#374761')
    const { edge } = relief([-23, 0, 50])
    edge(a, 4, [-11, 0], [-6, -9], [6, -9], [10, 0])
  } else if (bomb) {
    wire(ink, 20, [-12, 0, 24], [24, 0, 40])
    wire('#7c97ae', 11, [-12, 0, 28], [24, 0, 44])
    const { oval } = relief([24, 0, 41])
    oval(0, 0, 9, 12, ink, gold, 4)
    stone([-12, 0, 24], 9, 8, b)
    pennant(kit, [-15, 8, 21], 20)
  } else {
    block(-3, 0, 19, 32, 26, tank ? 9 : 7, b, a, 5)
    if (tank) {
      block(-6, 0, 27, 24, 20, 10, ink, b, 5)
      block(-8, 0, 36, 13, 13, 4, steel, snow, 4)
      for (const d of sides) wire(gold, 3, [10, d * 13, 22], [-11, d * 13, 22])
    } else {
      for (const d of sides) {
        paint(b, [3, d * 16, 23], [0, d * 16, 43], [15, d * 14, 37], [19, d * 14, 23])
        wire(a, 4, [0, d * 16, 43], [15, d * 14, 37])
      }
      pennant(kit, [-17, 3, 24], 26)
    }
    const h = tank ? 33 : 56
    wire(ink, 9, [-1, 0, 30], [37, 0, h])
    wire(steel, 4, [-1, 0, 33], [37, 0, h + 3])
    stone([36, 0, h], 5.3, 5.3, b)
    dot([38, 0, h], 3.4, ink)
  }
  relief([0, near * 16, 18]).crest(0, 0, 6.5)
}
