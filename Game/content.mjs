import { monuments, monumentIds } from './monuments.mjs'
import { cultures as allCultures, cultureOf as nativeCulture } from './cultures.mjs'
export const cultures = allCultures
export const cultureOf = nativeCulture
// The ten lineages determine the native power, distinctive silhouette and starting knowledge.
// Each lineage contains one culture with each of the ten economic or military traditions.
export const families = [
  [
    'Sunfolk',
    '#26dbcf',
    '#127e91',
    'Hearthlight',
    'All your units on this world recover 5 health.',
    'cultivation',
    'Aurel Veyra Talarin Heliora Orilan Merethi Solven Cadel Ashari Istral',
  ],
  [
    'Sporekin',
    '#ff8271',
    '#ad374a',
    'Bloom',
    'Grow two nearby woodlands and add 2 population to your nearest city.',
    'forestry',
    'Moru Chanterelle Velum Moreli Pomari Amanthi Capsyl Vespera Lumyc Perrin',
  ],
  [
    'Stormborn',
    '#ac93ff',
    '#6044ba',
    'Chain storm',
    'Enemies within 3 tiles of your unit lose up to 5 health.',
    'writing',
    'Voltak Thundra Ionari Raith Cindra Arclis Bolteri Veylux Teskar Nimbus',
  ],
  [
    'Sylvans',
    '#ade35b',
    '#4c9b46',
    'Wild roots',
    'Heal allies in forests and gather 3 crowns per controlled forest here, up to 18.',
    'forestry',
    'Verdel Leafsong Ossian Thornveil Willowen Bracken Mossvale Elorin Fernari Vineheart',
  ],
  [
    'Starfarers',
    '#77b8ff',
    '#3e62c3',
    'Far sight',
    'Survey the whole planet and gain 8 crowns.',
    'writing',
    'Oruun Quori Xella Elix Nocta Zenith Sideri Veilon Koru Caelan',
  ],
  [
    'Tidecallers',
    '#49e6ff',
    '#2680bd',
    'High tide',
    'Move again with units that have not acted, except Slow units, Mindbenders, siege units and Battleships.',
    'sailing',
    'Nerith Nacre Seldun Coralyn Kelpari Atollin Ossa Lyrian Pelagos Delphis',
  ],
  [
    'Ironclad',
    '#ffc75f',
    '#b66628',
    'Deep forge',
    'Gain 12 crowns and permanently grant a nearby unit +2 attack, once per unit.',
    'mining',
    'Keld Ashforge Bront Caldera Ferro Oryn Cindral Brasskin Ferran Drosk',
  ],
  [
    'Veilborn',
    '#f78cdd',
    '#99438c',
    'Echo',
    'Summon a free spellbinder near your chosen tile.',
    'lore',
    'Mistral Arcanis Vexa Wispveil Soryn Lumara Azra Nymira Mirren Umbrel',
  ],
  [
    'Rimewalkers',
    '#b6ebff',
    '#487aa4',
    'Still winter',
    'Freeze hostile units within 3 tiles of your unit for their next turn.',
    'masonry',
    'Skeld Iskar Hailen Vinter Norren Glacier Eira Tundri Froska Auvik',
  ],
  [
    'Beastfolk',
    '#ff9d52',
    '#c46325',
    'Stampede',
    'Refresh your units within 2 tiles, except Slow units, Mindbenders, siege units and Battleships.',
    'riding',
    'Rauk Fangor Tuskari Thornak Kivu Ocelin Simaru Valka Saffra Hyran',
  ],
].map(([name, color, dark, power, effect, tech, names]) => ({
  name,
  color,
  dark,
  power,
  effect,
  tech,
  names: names.split(' '),
}))
export const customs = [
  ['Pathfinders', 'Scout expeditions travel one extra tile.'],
  ['Mercantile', 'Earn 2 extra crowns each turn.'],
  ['Stargazers', 'Start with 5 extra crowns.'],
  ['Stoneborn', 'Ground units have 3 extra health.'],
  ['Trailblazers', 'Horsemen move one extra tile.'],
  ['Harvesters', 'Resource harvests give 1 extra population.'],
  ['Shipwrights', 'Fleets cost 8 fewer crowns and have 4 extra health.'],
  ['Vanguard', 'Ground units have +1 attack.'],
  ['Artisans', 'Tile improvements cost 2 fewer crowns.'],
  ['Keepers', 'Lineage powers recharge in 4 turns instead of 6.'],
]
// The nine sibling tribes share the first tribe's silhouette, but carry their own
// colors. Their contrasting trim and crest follow the tribe onto the board.
const colors = [
  'ff976c ac94ff 92ccff ffde55 a1ed74 69b6ff ff698d f7b2ec f7efb1',
  'ffd176 bb9eff 89d5d5 ff9989 92e775 65cefc f45f9d e3ae70 f5e3c2',
  'ffc462 7de5f5 b8c6ed ff7466 a8dc6b 6897ff fa77ba d6a0ff fbe576',
  'ffd952 65ebd9 aeaff9 fc8c48 78ed83 63bae6 fd6979 d6acef f3f5bc',
  'ffb65d d391fc a5e8e0 ff7aaf c0e672 66dbfc ff7974 f3e4c8 b69afe',
  'ffdba2 a394ff 96faad ff8b5e d1ec62 69affe ff759e d9b1ff e0fcff',
  'fa8b55 bc95f4 9dc7e3 fc5757 b7d85c 5ad7ec ff789a edecdb f1da6d',
  'ffb469 81afff b49aea ff7781 80eeaa 74e6ff f263af cce573 e6dbff',
  'ffc465 b685fc 74dbc9 ff9c74 b5ea68 62bfff f876a3 f9dfe7 a894ff',
  'ffe058 ce9cf9 7dd6c8 ff5f69 aee968 6cafff f777d1 f2e9c5 feac86',
].map((row) => row.split(' ').map((v) => '#' + v))
const trim = [
  '#ffce4a',
  '#ffe4ae',
  '#94f9ff',
  '#eaf8ff',
  '#ffb536',
  '#f4fc83',
  '#fff6c5',
  '#ffc0a6',
  '#7affdc',
  '#ffdc68',
]
function shadow(color) {
  const channels = color.slice(1).match(/../g)
  return (
    '#' +
    channels
      .map((v, i) =>
        Math.round(parseInt(v, 16) * 0.43 + [8, 10, 28][i])
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export const tribes = families.flatMap((family, f) =>
  family.names.map((name, i) => ({
    ...family,
    color: i ? colors[f][i - 1] : family.color,
    dark: i ? shadow(colors[f][i - 1]) : family.dark,
    trim: trim[i],
    id: 10 * f + i,
    name,
    kind: family.name,
    f,
    trait: i,
    tradition: customs[i][0],
    bonus: customs[i][1],
  })),
)

// Compare colors in OKLab so similar-looking hues stay apart on the map.
function oklab(color) {
  const [r, g, b] = color.slice(1).match(/../g).map((hex) => {
    const v = parseInt(hex, 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  const l = Math.cbrt(0.41222 * r + 0.53633 * g + 0.05145 * b)
  const m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b)
  const s = Math.cbrt(0.0883 * r + 0.28172 * g + 0.62998 * b)
  return [
    0.21045 * l + 0.79362 * m - 0.00407 * s,
    1.978 * l - 2.42859 * m + 0.45059 * s,
    0.0259 * l + 0.78277 * m - 0.80867 * s,
  ]
}
const liveries = new Map(tribes.map(({ color }) => [color, oklab(color)]))
// Extend the tribe palette for 100-player games, avoiding grays and neon.
const channels = ['40', '60', '80', 'a0', 'c0', 'e0', 'ff']
for (const r of channels)
  for (const g of channels)
    for (const b of channels) {
      const color = '#' + r + g + b
      const lab = oklab(color)
      const chroma = Math.hypot(lab[1], lab[2])
      if (lab[0] >= 0.64 && lab[0] < 0.92 && chroma >= 0.08 && chroma <= 0.21) liveries.set(color, lab)
    }

export function assignLiveries(players) {
  const used = []
  for (const p of players) {
    const original = p.livery?.color ?? tribes[p.tribe].color
    let chosen = liveries.get(original) ?? oklab(original)
    const separation = ([l, a, b]) => {
      let nearest = Infinity
      for (const other of used) {
        const d2 = (l - other.l) ** 2 + (a - other.a) ** 2 + (b - other.b) ** 2
        // Prioritize the player and tribes sharing a starting world.
        nearest = Math.min(nearest, other.id && other.home !== p.home ? 16 * d2 : d2)
      }
      return nearest
    }
    let best = separation(chosen)
    if (best < 0.15 ** 2) {
      let color = original
      for (const [candidate, lab] of liveries) {
        const score = separation(lab)
        if (score <= best) continue
        color = candidate
        chosen = lab
        best = score
      }
      if (color !== original) p.livery = { ...p.livery, color, dark: shadow(color) }
    }
    const [l, a, b] = chosen
    used.push({ id: p.id, home: p.home, l, a, b })
  }
}

export const ages = [
  'Dawn',
  'Classical',
  'Medieval',
  'Renaissance',
  'Industrial',
  'Modern',
  'Digital',
  'Synthetic',
  'Orbital',
  'Interstellar',
  'Quantum',
]
const discoveries = [
  [
    'forestry',
    'Forestry',
    0,
    4,
    '',
    'Chop a bare forest for 1 crown or build a lumber mill for 1 population.',
    'tree',
  ],
  ['mining', 'Mining', 0, 5, '', 'Cross mountains for 2 tiles of sight. Mine Crystal deposits.', 'peak'],
  ['sailing', 'Sailing', 0, 5, '', 'Build harbors on the coast. Enter a friendly one to board a raft.', 'sail'],
  ['cultivation', 'Agriculture', 0, 4, '', 'Build farms on wheat fields for 2 population.', 'wheat'],
  ['archery', 'Archery', 0, 5, 'forestry', 'Recruit ranged archers.', 'eye'],
  ['boatcraft', 'Seamanship', 0, 6, 'sailing', 'Upgrade a raft to a fast ranged Scout ship.', 'sail'],
  ['writing', 'Writing', 0, 5, '', 'Each active capital earns 1 extra crown per turn.', 'book'],
  ['forage', 'Foraging', 0, 5, 'cultivation', 'Plant a forest on an empty meadow for 3 crowns.', 'wheat'],

  [
    'riding',
    'Riding',
    1,
    7,
    'cultivation',
    'Build roads for double movement and capital trade. Horsemen move after attacking.',
    'horse',
  ],
  ['masonry', 'Masonry', 1, 8, 'mining', 'Cities grant +2 defense. Bridge a one-tile water gap.', 'castle'],
  ['trade', 'Commerce', 1, 9, 'sailing', 'Build markets beside processing buildings to earn crowns.', 'gold'],
  ['math', 'Mathematics', 1, 8, 'writing', 'Build academies on empty meadows for 1 population.', 'flask'],
  [
    'watch',
    'Shield drill',
    1,
    8,
    'masonry',
    'Recruit armored defenders to hold cities and stop cavalry.',
    'shield',
  ],
  ['ramming', 'Shipwrights', 1, 9, 'trade', 'Upgrade a raft to a melee Rammer.', 'sail'],
  [
    'lore',
    'Mysticism',
    1,
    8,
    'forestry',
    'Recruit Spellbinders and Mindbenders. Build temples that grow in value.',
    'spark',
  ],
  ['pikes', 'Pike drill', 1, 7, 'riding', 'Recruit spearmen to counter fast attackers.', 'shield'],

  [
    'steel',
    'Steel',
    2,
    10,
    'watch',
    'Recruit swordsmen. Build forges beside mines and burn forests into wheat fields.',
    'shield',
  ],
  ['siege', 'Siegecraft', 2, 11, 'masonry math', 'Deploy catapults to break city defenses.', 'castle'],
  ['guilds', 'Guilds', 2, 12, 'trade', 'Build sawmills for 1 population per adjacent lumber mill.', 'crown'],
  [
    'espionage',
    'Espionage',
    2,
    10,
    'math',
    'Spies raid rival cities once to steal crowns and raise dissidents.',
    'eye',
  ],
  ['chivalry', 'Chivalry', 2, 12, 'steel riding', 'Knights can attack again after every kill.', 'horse'],
  ['longbow', 'Fletching', 2, 11, 'archery', 'Recruit longbows with three tiles of reach.', 'tree'],
  [
    'diplomacy',
    'Diplomacy',
    2,
    10,
    'trade writing',
    'Make peace and open embassies through Empire → Rivals.',
    'flag',
  ],
  [
    'irrigation',
    'Irrigation',
    2,
    9,
    'cultivation',
    'Build windmills for 1 population per adjacent farm.',
    'wheat',
  ],

  ['powder', 'Gunpowder', 3, 13, 'steel', 'Recruit musketeers.', 'burst'],
  ['press', 'Printing', 3, 12, 'math', 'Cities at level 3 or higher earn 1 extra crown per turn.', 'book'],
  ['optics', 'Optics', 3, 12, 'math', 'Scout expeditions travel up to 3 extra tiles.', 'eye'],
  [
    'shipyards',
    'Shipyards',
    3,
    16,
    'ramming guilds',
    'Refit Battleships. Build shipyards for 2 population per adjacent harbor.',
    'sail',
  ],
  ['dragoon', 'Dragoons', 3, 15, 'powder riding', 'Recruit mobile mounted marksmen.', 'horse'],
  ['navigation', 'Navigation', 3, 14, 'optics ramming', 'Ships and rafts can enter ocean tiles and move one extra tile.', 'route'],
  ['banking', 'Banking', 3, 14, 'guilds', 'Markets cost 2 fewer crowns.', 'gold'],
  ['cannon', 'Field guns', 3, 15, 'powder siege', 'Build bombards to break hardened defenses.', 'burst'],

  ['steam', 'Steam power', 4, 18, 'powder press', '+1 attack for all ground units.', 'gear'],
  ['electric', 'Electricity', 4, 20, 'press', '+1 crown per academy per turn.', 'bolt'],
  [
    'industry',
    'Factories',
    4,
    21,
    'steam',
    'Build factories for 2 population per adjacent forge or sawmill.',
    'factory',
  ],
  ['rifles', 'Infantry drill', 4, 17, 'powder', 'Recruit infantry to hold the front line.', 'shield'],
  ['rail', 'Railways', 4, 18, 'steam', 'Gain 1 movement on land except for giants and siege.', 'route'],
  ['telegraph', 'Telegraph', 4, 18, 'electric', 'Shipyards earn 1 crown per adjacent harbor.', 'signal'],
  [
    'logistics',
    'Logistics',
    4,
    20,
    'industry',
    'Recruits cost 1 less. Disband units for half their cost.',
    'fleet',
  ],
  ['artillery', 'Artillery', 4, 20, 'cannon', 'Build artillery with four tiles of reach.', 'burst'],

  ['flight', 'Flight', 5, 26, 'steam electric', 'Recruit wings that fly over terrain.', 'plane'],
  ['motor', 'Motorization', 5, 24, 'steam', 'Recruit armored crawlers.', 'shield'],
  ['radio', 'Radio', 5, 28, 'electric', 'Embassies earn 1 extra crown per turn.', 'signal'],
  ['medicine', 'Medicine', 5, 24, 'electric', 'Rest heals 4 more health.', 'heart'],
  ['airlift', 'Jet engines', 5, 27, 'flight', 'Skywings move two additional tiles.', 'plane'],
  ['armor', 'Composite armor', 5, 28, 'motor', 'Crawlers gain 2 armor.', 'shield'],
  ['radar', 'Radar', 5, 25, 'radio', 'Scout ships and aircraft gain 2 attack.', 'eye'],
  ['rescue', 'Field hospitals', 5, 24, 'medicine', 'New ground troops start with 3 extra health.', 'heart'],

  [
    'computing',
    'Computing',
    6,
    34,
    'radio',
    'Build universities for 2 population per adjacent academy.',
    'chip',
  ],
  [
    'satellite',
    'Satellites',
    6,
    32,
    'flight radio',
    'Reveal a four-tile radius around your current cities.',
    'planet',
  ],
  ['sonar', 'Sonar', 6, 32, 'radio navigation', 'Naval units gain 1 armor.', 'sail'],
  [
    'signals',
    'Intelligence',
    6,
    32,
    'espionage radio',
    'Spies can steal up to 24 crowns per raid instead of 18.',
    'eye',
  ],
  ['security', 'Encryption', 6, 32, 'computing', 'Block network raids, +1 city defense.', 'lock'],
  ['drone', 'Drone swarms', 6, 38, 'satellite', 'Recruit fast flying drones for ranged attacks.', 'plane'],
  ['intercept', 'Interception', 6, 35, 'sonar', 'Scout ships gain 2 attack at sea.', 'signal'],
  [
    'cyber',
    'Cyber Warfare',
    6,
    36,
    'computing',
    'Run one mission per discovered city each turn. Each extra mission costs 4 more.',
    'hack',
  ],

  ['ai', 'Machine minds', 7, 48, 'computing', 'Unlock AI cohorts.', 'bot'],
  ['fusion', 'Fusion', 7, 45, 'flight computing', '+25% crown income.', 'sun'],
  ['weaving', 'Nanoweaving', 7, 45, 'computing medicine', 'Line troops gain 2 defense.', 'shield'],
  [
    'cloning',
    'Regeneration',
    7,
    44,
    'medicine computing',
    'Injured units recover 2 health every turn.',
    'heart',
  ],
  ['robots', 'Autonomy', 7, 50, 'ai', '+3 attack for AI cohorts and aircraft.', 'bolt'],
  ['reactors', 'Reactors', 7, 49, 'fusion', 'Universities earn 1 crown per adjacent academy.', 'factory'],
  ['levitation', 'Maglev', 7, 48, 'weaving', 'Mounted units gain 1 movement.', 'route'],
  ['fabrication', 'Fabrication', 7, 50, 'ai', 'AI cohorts cost 5 fewer crowns.', 'bot'],

  [
    'orbit',
    'Spaceflight',
    8,
    65,
    'fusion ai',
    'Launch fleets, gain 3 fuel and produce fuel on inhabited worlds.',
    'rocket',
  ],
  ['vacuum', 'Vacuum foundries', 8, 55, 'fusion', 'Forges earn 1 crown per adjacent mine.', 'factory'],
  [
    'sentries',
    'Orbital drones',
    8,
    58,
    'orbit',
    'Install automatic orbital defenders in your cities.',
    'bot',
  ],
  ['startrade', 'Star commerce', 8, 54, 'fusion banking', 'Embassies earn 2 extra crowns per turn.', 'gold'],
  [
    'shields',
    'Force fields',
    8,
    58,
    'orbit',
    'Fleets absorb 3 duel damage. Build city shields against strikes.',
    'shield',
  ],
  [
    'carapace',
    'Ceramic hulls',
    8,
    57,
    'vacuum',
    'New fleets gain 10 health. AI cohorts gain 6 defense.',
    'fleet',
  ],
  ['lances', 'Sky lances', 8, 65, 'sentries', 'Install city batteries to hit enemy ships in orbit.', 'bolt'],
  ['beacon', 'Observatories', 8, 54, 'orbit', 'Reveal every system and its occupants.', 'eye'],

  ['warp', 'Warp drives', 9, 84, 'orbit', 'Bypass links and travel twice as far per turn.', 'galaxy'],
  ['plasma', 'Star cruisers', 9, 86, 'orbit', 'Fleets gain 6 attack. AI cohorts gain 8 attack.', 'fleet'],
  [
    'mirrors',
    'Starlight',
    9,
    88,
    'orbit',
    'Gain 2 crowns per turn from each city at level 5 or higher.',
    'sun',
  ],
  ['matter', 'Transmutation', 9, 88, 'orbit', 'Improvements cost 2 fewer crowns.', 'spark'],
  ['gates', 'Star gates', 9, 110, 'warp', 'Resupply fleet cargo away from friendly planets.', 'portal'],
  [
    'ascend',
    'Singularity',
    9,
    145,
    'plasma gates',
    'Double new fleet health and gain +3 ground attack.',
    'spark',
  ],
  ['gravity', 'Gravity wells', 9, 92, 'mirrors', 'Space fleets gain 3 more attack.', 'planet'],
  ['docks', 'Orbital docks', 9, 90, 'matter', 'Space fleets cost 10 fewer crowns.', 'rocket'],
  [
    'phase',
    'Phase drives',
    10,
    100,
    'warp',
    'Double interstellar speed and fly one extra sector in systems.',
    'galaxy',
  ],
  ['entangle', 'Entanglement', 10, 100, 'plasma', 'Add 8 attack to every fleet.', 'bolt'],
  [
    'fold',
    'Folded armor',
    10,
    105,
    'phase',
    'Unlock the Hexeract and absorb 2 more damage in fleet duels.',
    'shield',
  ],
  [
    'paradox',
    'Paradox infantry',
    10,
    115,
    'entangle',
    'Train the Paradox Guard. New landings also deploy them.',
    'flag',
  ],
  ['nova', 'Nova beam', 10, 112, 'entangle', 'Orbital strikes deal 50% more damage.', 'sun'],
  ['tesseract', 'Tesseract', 10, 150, 'phase entangle', 'Fold any distance into a one-turn jump.', 'portal'],
  ['synthesis', 'Reconstruction', 10, 120, 'fold', 'New fleets gain 16 hull points.', 'fleet'],
  [
    'continuum',
    'Continuum',
    10,
    165,
    'tesseract paradox',
    'Load fleet cargo for free, even away from friendly worlds.',
    'spark',
  ],
].map(([id, name, age, cost, pre, desc, icon]) => ({
  id,
  lineage: null,
  name,
  age,
  cost,
  need: pre ? pre.split(' ') : [],
  desc,
  icon,
}))
export const techs = discoveries.filter((t) => t.age < 10)
export const quantum = discoveries.filter((t) => t.age === 10)
export function treeFor(p) {
  const common = p.quantum ? discoveries : techs
  return cultureOf(p) ? common.concat(cultureOf(p).path) : common
}
export const techById = Object.fromEntries(
  [...discoveries, ...Object.values(cultures).flatMap((c) => c.path)].map((t) => [t.id, t]),
)
export const shipClasses = {
  lander: {
    name: 'Swift lander',
    cost: 45,
    hp: 20,
    attack: 6,
    move: 11,
    strike: 0,
    desc: 'Delivers one troop. Evades two out of three planetary shots on average. No orbital strike.',
  },
  cruiser: {
    name: 'Star cruiser',
    cost: 100,
    hp: 48,
    attack: 16,
    move: 7,
    strike: 16,
    desc: 'Armored warship. Strike a surface target or land one troop.',
  },
  hexeract: {
    name: 'Hexeract',
    cost: 200,
    hp: 96,
    attack: 32,
    move: 9,
    strike: 32,
    desc: 'Six-dimensional dreadnought. Jumps anywhere in one turn, absorbs 4 duel damage and carries one troop.',
  },
}
export const boats = {
  raft: {
    name: 'Raft',
    cost: 0,
    move: 1,
    range: 0,
    attack: 0,
    armor: 1,
    hp: 0,
    desc: 'Unarmed. Land on a shore or upgrade at sea.',
  },
  skiff: {
    name: 'Scout ship',
    tech: 'boatcraft',
    cost: 5,
    move: 3,
    range: 2,
    attack: 6,
    armor: 1,
    hp: 2,
    desc: 'Fast, ranged and able to see farther. +3 attack against Rammers.',
  },
  rammer: {
    name: 'Rammer',
    tech: 'ramming',
    cost: 8,
    move: 2,
    range: 1,
    attack: 9,
    armor: 2,
    hp: 5,
    desc: 'Melee. +6 attack against Battleships.',
  },
  battleship: {
    name: 'Battleship',
    tech: 'shipyards',
    cost: 15,
    move: 1,
    range: 3,
    attack: 11,
    armor: 4,
    hp: 12,
    desc: 'Stay still to fire. +4 vs Scouts. Deals 3 splash damage to adjacent enemies.',
  },
}
export const troops = {
  // Name, cost, health, attack, movement, reach, technology, effect, role, armor.
  guard: ['Warrior', 4, 12, 5, 1, 1, null, 'Balanced front line. Benefits from walls.', 'line', 4],
  scout: ['Scout', null, 8, 3, 2, 1, null, 'Reveals two rings of terrain.', 'fast', 1],
  archer: ['Archer', 6, 8, 4, 1, 2, 'archery', 'Cheap ranged support. Vulnerable to cavalry.', 'ranged', 1],
  rider: [
    'Horseman',
    8,
    10,
    6,
    3,
    1,
    'riding',
    'Move again after attacking. Strong against ranged and siege units.',
    'fast',
    1,
  ],
  defender: [
    'Defender',
    7,
    17,
    4,
    1,
    1,
    'watch',
    'Heavy armor and wall protection. Stops cavalry.',
    'guard',
    7,
  ],
  spear: ['Spearman', 6, 12, 5, 1, 1, 'pikes', 'Bonus against cavalry. Vulnerable to swordsmen.', 'guard', 5],
  mindbender: [
    'Mindbender',
    10,
    9,
    0,
    1,
    1,
    'lore',
    'Stay still to convert one adjacent enemy. The convert acts next turn.',
    'support',
    1,
  ],
  mage: ['Spellbinder', 9, 10, 6, 2, 2, 'lore', 'Ignores armor and terrain.', 'ranged', 1],
  sword: ['Swordsman', 10, 17, 8, 1, 1, 'steel', 'Balanced heavy foot soldier. Counters guards.', 'line', 7],
  longbow: ['Longbow', 10, 9, 6, 1, 3, 'longbow', 'Three-tile reach, light protection.', 'ranged', 1],
  knight: [
    'Knight',
    13,
    15,
    9,
    3,
    1,
    'chivalry',
    'Each kill lets you attack another adjacent enemy.',
    'fast',
    2,
  ],
  catapult: [
    'Catapult',
    12,
    9,
    11,
    1,
    3,
    'siege',
    'Breaks city defenses. Must stay still to attack.',
    'siege',
    1,
  ],
  spy: [
    'Spy',
    10,
    6,
    0,
    2,
    0,
    'espionage',
    'Sees two rings and slips past enemy control. Hidden until bumped. Raid once for crowns and dissidents.',
    'spy',
    1,
  ],
  dissident: [
    'Dissident',
    null,
    9,
    5,
    1,
    1,
    null,
    'Insurgent raised by a spy or a remote operation.',
    'line',
    3,
  ],
  gunner: ['Musketeer', 11, 16, 15, 2, 2, 'powder', 'Mobile ranged attacker.', 'ranged', 4],
  dragoon: ['Dragoon', 14, 15, 14, 3, 2, 'dragoon', 'Mounted flanker with a ranged attack.', 'fast', 3],
  bombard: ['Bombard', 16, 15, 20, 1, 3, 'cannon', 'Siege unit. Must stay still to attack.', 'siege', 2],
  infantry: [
    'Infantry',
    15,
    26,
    20,
    2,
    1,
    'rifles',
    'Armored front line. Strong in walled cities.',
    'line',
    18,
  ],
  artillery: [
    'Artillery',
    21,
    17,
    28,
    1,
    4,
    'artillery',
    'Can move and fire up to 4 tiles in the same turn.',
    'siege',
    3,
  ],
  tank: ['Crawler', 17, 34, 28, 2, 1, 'motor', 'Armored assault unit.', 'line', 23],
  plane: ['Skywing', 20, 23, 25, 5, 3, 'flight', 'Flies over obstacles. Cannot claim settlements.', 'air', 9],
  drone: ['Drone', 17, 19, 33, 4, 2, 'drone', 'Fast aircraft. Cannot capture settlements.', 'air', 11],
  robot: ['AI cohort', 22, 44, 40, 3, 2, 'ai', 'Crosses mountains, boards at a harbor.', 'line', 31],
  paradox: [
    'Paradox Guard',
    34,
    64,
    62,
    4,
    2,
    'paradox',
    'Quantum infantry. Crosses mountains and boards at harbors.',
    'line',
    42,
  ],
  beetle: ['Broodling', null, 8, 5, 2, 1, null, 'Hatched at a brood nest.', 'fast', 1],
  stag: ['Enchanted stag', null, 15, 8, 3, 1, null, 'Enchanted from wildlife.', 'fast', 2],
  wasp: ['Needle wasp', 10, 9, 6, 3, 2, 'wings', 'Swift ranged attacker.', 'ranged', 1],
  sprite: ['Sprite', 10, 9, 6, 2, 2, 'glamour', 'Pierces armor with faerie light.', 'ranged', 1],
  tideguard: ['Tide Guard', 10, 15, 7, 1, 2, 'trident', 'Armored coast defender.', 'guard', 4],
  golem: ['Golem', 12, 21, 7, 1, 1, 'basalt', 'Mountain walker with thick armor.', 'guard', 6],
  frostling: ['Frostling', 12, 9, 4, 1, 2, 'shards', 'Freezes a target for one turn.', 'ranged', 1],
  colossus: ['Giant', null, 40, 12, 1, 1, null, 'Slow. Must stay still to attack.', 'elite', 5],
  queen: ['Brood Queen', null, 37, 11, 1, 1, null, 'Can move and attack. Hatches a Broodling after a kill.', 'elite', 5],
  ancient: ['Grove Ancient', null, 40, 11, 1, 1, null, 'Slow. Heals neighboring allies each turn.', 'elite', 5],
  leviathan: [
    'Leviathan',
    null,
    38,
    11,
    1,
    2,
    null,
    'Slow. Range 2. Rafts move two extra tiles.',
    'elite',
    4,
  ],
  titan: ['Forge Titan', null, 46, 13, 1, 1, null, 'Slow. Armored mountain walker.', 'elite', 7],
  wyrm: ['Glacier Wyrm', null, 39, 11, 1, 1, null, 'Slow. Freezes targets it strikes.', 'elite', 5],
}
export const eliteOf = (p) => cultureOf(p)?.elite || 'colossus'
export const airborne = (u) => troops[u.type][8] === 'air'
export const unitName = (u) => (u.boat ? boats[u.boat].name : troops[u.type][0])
export const expeditionSteps = (p) => 15 + Number(p.tribe % 10 === 0) + (p.tech?.includes('optics') ? 3 : 0)
export function rewardInfo(p, k) {
  if (k === 'explorer') {
    const [title, , icon] = cityBonuses.explorer
    return [title, 'Send a scout up to ' + expeditionSteps(p) + ' steps into the fog.', icon]
  }
  if (k !== 'colossus') return cityBonuses[k]
  const t = troops[eliteOf(p)]
  return [t[0], t[2] + ' HP · ' + t[3] + ' attack. ' + t[7], 'shield']
}

export const cityBonuses = {
  workshop: ['Workshop', '+1 crown per turn from this city.', 'gear'],
  explorer: ['Scout expedition', 'Send a scout into the fog.', 'eye'],
  wall: ['City walls', '+3 defense for line troops and guards in this city.', 'castle'],
  resources: ['Treasury', 'Collect 5 crowns now.', 'gold'],
  borders: ['Expand borders', 'Claim available tiles in a second ring around the city.', 'flag'],
  population: ['Population growth', 'Add 3 population toward the next level.', 'wheat'],
  park: ['Garden', '+1 crown per turn and 250 city points.', 'tree'],
  colossus: ['Giant', 'Call in an elite unit with 40 health and 12 base attack.', 'shield'],
}
export const bonusChoices = (level) =>
  level === 2
    ? ['workshop', 'explorer']
    : level === 3
      ? ['wall', 'resources']
      : level === 4
        ? ['borders', 'population']
        : ['park', 'colossus']
export const works = {
  ...Object.fromEntries(monumentIds.map((id) => [
    id, [monuments[id].name, 0, monuments[id].tech, 'monument', 3, 0, 'star'],
  ])),
  hive: ['Brood nest', 0, 'brood', 'native', 1, 1, 'wheat'],
  reef: ['Living reef', 0, 'coral', 'native', 2, 3, 'sail'],
  farm: ['Farm', 4, 'cultivation', 'plain', 2, 0, 'wheat'],
  camp: ['Lumber mill', 3, 'forestry', 'forest', 1, 0, 'tree'],
  mine: ['Mine', 5, 'mining', 'peak', 2, 0, 'peak'],
  port: ['Harbor', 6, 'sailing', 'water', 2, 0, 'sail'],
  school: ['Academy', 7, 'math', 'plain', 1, 0, 'book'],
  windmill: ['Windmill', 5, 'irrigation', 'plain', 1, 0, 'wheat'],
  sawmill: ['Sawmill', 5, 'guilds', 'plain', 1, 0, 'tree'],
  forge: ['Forge', 6, 'steel', 'plain', 2, 0, 'gear'],
  shipyard: ['Shipyard', 7, 'shipyards', 'plain', 2, 0, 'sail'],
  factory: ['Factory', 9, 'industry', 'plain', 2, 0, 'factory'],
  university: ['University', 9, 'computing', 'plain', 2, 0, 'book'],
  market: ['Market', 6, 'trade', 'plain', 0, 0, 'gold'],
  temple: ['Temple', 20, 'lore', 'any', 1, 0, 'star'],
}
export const starNames =
  'Solis Alula Mirai Caelum Osiris Vela Corvus Naos Altair Iris Carina Lyra Draconis Electra Capella Bellatrix Orion Nysa Nyx Merak Errai Acrux Merope Astrae Melia Polaris Mira Sadr Castor Virga Luma Rana Eris Delta Senna Vesper Atreus Pyxis Opal Kora'.split(
    ' ',
  )
export const worldNames =
  'Asterra Marel Hesper Ona Astra Moonfall Verdana Ixia Virel Solune Neri Aika Ossus Umbra Harth Nemora Elaia Seren Kaisa Rynn Elara Aro Theyra Tyr Dusk Erda Auster Cera Vega Kestral Mysa Icar Aema Soren Dawn Veil Pyre Ether Kiri Voss Terra Faron Solara Nix Ceris Ondra Ora Skara Lotus Roa Avra Galen Fen Lily Firn Isla Cloudfall Gale Fern Hilo Auron Laurel Thane Theia Ansel Kora Indigo Pelia Ostra Riven Fyra Eos Halo Kasra Vox Haze'.split(
    ' ',
  )
export const towns =
  'Sunspire Thornbay Amberfall Highgarden Moonwatch Goldmere Solhaven Auric Farreach Tideholm Starling Ebonreach Mayfair Brightmoor Larkspire Newleaf Seabrook Westvale Northwind Emberhold Snowbell Eastwatch Willowbay Sandhaven Glasspeak Lumen Highwater Arcadia Valehaven'.split(
    ' ',
  )
export const landscapes = ['Grassland', 'Woodland', 'Highlands', 'Ocean']
export const resources = {
  wheat: 'Wheat field',
  fruit: 'Sunfruit',
  ore: 'Crystal',
  fish: 'Shoal',
  game: 'Wildlife',
}
export const settings = {
  hearth: { name: 'Homeworld', desc: 'Unite a single planet.', systems: 1, players: 3 },
  galaxy: { name: 'Galaxy', desc: 'Choose from 1 to 32 star systems.', systems: 32, players: 100 },
}
