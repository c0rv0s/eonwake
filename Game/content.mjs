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
    'Move again with units that have not acted, except siege units and Battleships.',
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
    'Refresh your units within 2 tiles, except siege units and Battleships.',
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
]
export const techs = [
  ['forestry', 'Forestry', 0, 4, '', 'Build lumber camps in forests.', 'tree'],
  ['mining', 'Mining', 0, 5, '', 'Cross mountains. Build mines on Crystal deposits.', 'peak'],
  ['sailing', 'Sailing', 0, 5, '', 'Build harbors. Enter a friendly one to board a raft.', 'sail'],
  ['cultivation', 'Agriculture', 0, 4, '', 'Plant farms on meadows.', 'wheat'],
  ['archery', 'Archery', 0, 5, 'forestry', 'Recruit ranged archers.', 'eye'],
  ['boatcraft', 'Seamanship', 0, 6, 'sailing', 'Upgrade a raft to a fast ranged Scout ship.', 'sail'],
  ['writing', 'Writing', 0, 5, '', 'Each active capital earns 1 extra crown per turn.', 'book'],
  ['forage', 'Foraging', 0, 5, 'cultivation', 'Harvest resources for 1 crown.', 'wheat'],

  ['riding', 'Riding', 1, 7, 'cultivation', 'Recruit swift horsemen.', 'horse'],
  ['masonry', 'Masonry', 1, 8, 'mining', 'Cities grant +2 defense.', 'castle'],
  ['trade', 'Commerce', 1, 9, 'sailing', 'Each city produces 1 more crown.', 'gold'],
  ['math', 'Mathematics', 1, 8, 'writing', 'Build academies on meadows for 2 crowns per turn.', 'flask'],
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
  ['lore', 'Mysticism', 1, 8, 'forestry', 'Recruit spellbinders.', 'spark'],
  ['pikes', 'Pike drill', 1, 7, 'riding', 'Recruit spearmen to counter fast attackers.', 'shield'],

  ['steel', 'Steel', 2, 10, 'watch', 'Recruit balanced swordsmen. Strong against guards.', 'shield'],
  ['siege', 'Siegecraft', 2, 11, 'masonry math', 'Deploy catapults to break city defenses.', 'castle'],
  ['guilds', 'Guilds', 2, 12, 'trade', 'Receive 2 crowns per harbor or mine.', 'crown'],
  ['espionage', 'Espionage', 2, 10, 'math', 'Recruit hidden spies to infiltrate rival cities.', 'eye'],
  [
    'chivalry',
    'Chivalry',
    2,
    12,
    'steel riding',
    'Recruit knights to chase down ranged and siege units.',
    'horse',
  ],
  ['longbow', 'Fletching', 2, 11, 'archery', 'Recruit longbows with three tiles of reach.', 'tree'],
  ['patrol', 'Watchtowers', 2, 10, 'espionage', 'Detect spies within two tiles of your cities.', 'eye'],
  ['irrigation', 'Irrigation', 2, 9, 'cultivation', 'New farms provide 1 extra population.', 'wheat'],

  ['powder', 'Gunpowder', 3, 13, 'steel', 'Recruit musketeers.', 'burst'],
  ['press', 'Printing', 3, 12, 'math', 'Cities at level 3 or higher earn 1 extra crown per turn.', 'book'],
  ['optics', 'Optics', 3, 12, 'math', 'Scout expeditions travel up to 3 extra tiles.', 'eye'],
  ['shipyards', 'Shipyards', 3, 16, 'ramming guilds', 'Refit a raft as a durable ranged Battleship.', 'sail'],
  ['dragoon', 'Dragoons', 3, 15, 'powder riding', 'Recruit mobile mounted marksmen.', 'horse'],
  ['navigation', 'Navigation', 3, 14, 'optics', 'Ships and rafts move one extra tile.', 'route'],
  ['banking', 'Banking', 3, 14, 'guilds', 'Earn 2 extra crowns per active city.', 'gold'],
  ['cannon', 'Field guns', 3, 15, 'powder siege', 'Build bombards to break hardened defenses.', 'burst'],

  ['steam', 'Steam power', 4, 18, 'powder press', '+1 attack for all ground units.', 'gear'],
  ['electric', 'Electricity', 4, 20, 'press', '+1 crown per academy per turn.', 'bolt'],
  ['industry', 'Factories', 4, 21, 'steam', '+2 crowns per developed tile.', 'factory'],
  ['rifles', 'Infantry drill', 4, 17, 'powder', 'Recruit infantry to hold the front line.', 'shield'],
  ['rail', 'Railways', 4, 18, 'steam', 'Gain 1 movement on land except for giants and siege.', 'route'],
  ['telegraph', 'Telegraph', 4, 18, 'electric', 'Add 1 crown per harbor per turn.', 'signal'],
  ['logistics', 'Logistics', 4, 20, 'industry', 'Recruits cost 1 less crown.', 'fleet'],
  ['artillery', 'Artillery', 4, 20, 'cannon', 'Build artillery with four tiles of reach.', 'burst'],

  ['flight', 'Flight', 5, 26, 'steam electric', 'Recruit wings that fly over terrain.', 'plane'],
  ['motor', 'Motorization', 5, 24, 'steam', 'Recruit armored crawlers.', 'shield'],
  ['radio', 'Radio', 5, 28, 'electric', 'Gain 2 crowns per turn.', 'signal'],
  ['medicine', 'Medicine', 5, 24, 'electric', 'Rest heals 4 more health.', 'heart'],
  ['airlift', 'Jet engines', 5, 27, 'flight', 'Skywings move two additional tiles.', 'plane'],
  ['armor', 'Composite armor', 5, 28, 'motor', 'Crawlers gain 2 armor.', 'shield'],
  ['radar', 'Radar', 5, 25, 'radio', 'Scout ships and aircraft detect spies within 2 tiles.', 'eye'],
  ['rescue', 'Field hospitals', 5, 24, 'medicine', 'New ground troops start with 3 extra health.', 'heart'],

  ['computing', 'Computing', 6, 34, 'radio', 'Gain 1 crown per city per turn.', 'chip'],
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
    'Spies recover one turn sooner between missions.',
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
    'Run spy missions remotely in any discovered rival city.',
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
  ['reactors', 'Reactors', 7, 49, 'fusion', 'Add 3 crowns per academy.', 'factory'],
  ['levitation', 'Maglev', 7, 48, 'weaving', 'Mounted units gain 1 movement.', 'route'],
  ['fabrication', 'Fabrication', 7, 50, 'ai', 'AI cohorts cost 5 fewer crowns.', 'bot'],

  ['orbit', 'Spaceflight', 8, 65, 'fusion ai', 'Launch fleets, colonize worlds and invade.', 'rocket'],
  ['vacuum', 'Vacuum foundries', 8, 55, 'fusion', 'Each mine provides 4 more crowns.', 'factory'],
  [
    'sentries',
    'Orbital drones',
    8,
    58,
    'orbit',
    'Install automatic orbital defenders in your cities.',
    'bot',
  ],
  ['diplomacy', 'Star commerce', 8, 54, 'fusion banking', 'Earn 4 extra crowns per city.', 'gold'],
  ['shields', 'Force fields', 8, 58, 'orbit', 'Fleets take 3 less damage in space duels.', 'shield'],
  ['carapace', 'Ceramic hulls', 8, 57, 'vacuum', 'New space fleets start with 10 more health.', 'fleet'],
  ['lances', 'Sky lances', 8, 65, 'sentries', 'Install city batteries to hit enemy ships in orbit.', 'bolt'],
  ['beacon', 'Observatories', 8, 54, 'orbit', 'Reveal every system and its occupants.', 'eye'],

  ['warp', 'Warp drives', 9, 84, 'orbit', 'Jump between any two stars in a turn.', 'galaxy'],
  ['plasma', 'Star cruisers', 9, 86, 'orbit', 'All fleets gain 6 attack.', 'fleet'],
  ['mirrors', 'Starlight', 9, 88, 'orbit', 'Gain 2 crowns per city per turn.', 'sun'],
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
export const treeFor = (p) => (cultureOf(p) ? techs.concat(cultureOf(p).path) : techs)
export const techById = Object.fromEntries(
  [...techs, ...Object.values(cultures).flatMap((c) => c.path)].map((t) => [t.id, t]),
)
export const boats = {
  raft: {
    name: 'Raft',
    cost: 0,
    move: 1,
    range: 0,
    attack: 0,
    armor: 0,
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
    armor: 0,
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
    desc: '+4 attack against Scout ships. Stay still to fire.',
  },
}
export const troops = {
  // Name, cost, health, attack, movement, reach, technology, effect, role, armor.
  guard: ['Warrior', 4, 12, 5, 1, 1, null, 'Balanced front line. Benefits from walls.', 'line', 1],
  scout: ['Scout', null, 8, 3, 2, 1, null, 'Reveals extra terrain and detects spies.', 'fast', 0],
  archer: ['Archer', 6, 8, 4, 1, 2, 'archery', 'Cheap ranged support. Vulnerable to cavalry.', 'ranged', 0],
  rider: [
    'Horseman',
    8,
    10,
    6,
    3,
    1,
    'riding',
    'Fast flanker. Strong against ranged and siege units.',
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
    4,
  ],
  spear: ['Spearman', 6, 12, 5, 1, 1, 'pikes', 'Bonus against cavalry. Vulnerable to swordsmen.', 'guard', 1],
  mage: ['Spellbinder', 9, 10, 6, 2, 2, 'lore', 'Ignores armor and terrain.', 'ranged', 0],
  sword: ['Swordsman', 10, 17, 8, 1, 1, 'steel', 'Balanced heavy foot soldier. Counters guards.', 'line', 2],
  longbow: ['Longbow', 10, 9, 6, 1, 3, 'longbow', 'Three-tile reach, light protection.', 'ranged', 0],
  knight: ['Knight', 13, 15, 9, 3, 1, 'chivalry', 'Fast charge against ranged and siege units.', 'fast', 1],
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
    0,
  ],
  spy: ['Spy', 10, 6, 0, 2, 0, 'espionage', 'Hidden on land. Operate from beside an enemy city.', 'spy', 0],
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
    0,
  ],
  gunner: ['Musketeer', 11, 14, 8, 2, 2, 'powder', 'Mobile ranged attacker.', 'ranged', 0],
  dragoon: ['Dragoon', 14, 12, 7, 3, 2, 'dragoon', 'Mounted flanker with a ranged attack.', 'fast', 0],
  bombard: ['Bombard', 16, 13, 14, 1, 3, 'cannon', 'Siege unit. Must stay still to attack.', 'siege', 1],
  infantry: [
    'Infantry',
    15,
    20,
    10,
    2,
    1,
    'rifles',
    'Armored front line. Strong in walled cities.',
    'line',
    3,
  ],
  artillery: [
    'Artillery',
    21,
    14,
    16,
    1,
    4,
    'artillery',
    'Long siege reach. Must stay still to attack.',
    'siege',
    1,
  ],
  tank: ['Crawler', 17, 22, 10, 2, 1, 'motor', 'Armored assault unit.', 'line', 3],
  plane: ['Skywing', 20, 13, 9, 5, 3, 'flight', 'Flies over obstacles. Cannot claim settlements.', 'air', 0],
  drone: ['Drone', 17, 10, 8, 4, 2, 'drone', 'Fast aircraft. Cannot capture settlements.', 'air', 0],
  robot: ['AI cohort', 22, 22, 12, 3, 2, 'ai', 'Crosses mountains, boards at a harbor.', 'line', 3],
  beetle: ['Broodling', null, 8, 5, 2, 1, null, 'Hatched at a brood nest.', 'fast', 0],
  stag: ['Enchanted stag', null, 15, 8, 3, 1, null, 'Enchanted from wildlife.', 'fast', 1],
  wasp: ['Needle wasp', 10, 9, 6, 3, 2, 'wings', 'Swift ranged attacker.', 'ranged', 0],
  sprite: ['Sprite', 10, 9, 6, 2, 2, 'glamour', 'Pierces armor with faerie light.', 'ranged', 0],
  tideguard: ['Tide Guard', 10, 15, 7, 1, 2, 'trident', 'Armored coast defender.', 'guard', 2],
  golem: ['Golem', 12, 21, 7, 1, 1, 'basalt', 'Mountain walker with thick armor.', 'guard', 4],
  frostling: ['Frostling', 12, 9, 4, 1, 2, 'shards', 'Freezes a target for one turn.', 'ranged', 0],
  colossus: ['Giant', null, 40, 12, 1, 1, null, 'Slow, strong guardian.', 'elite', 2],
  queen: ['Brood Queen', null, 37, 11, 1, 1, null, 'Hatches a broodling after a kill.', 'elite', 2],
  ancient: ['Grove Ancient', null, 40, 11, 1, 1, null, 'Heals neighboring allies each turn.', 'elite', 2],
  leviathan: [
    'Leviathan',
    null,
    38,
    11,
    1,
    2,
    null,
    'Ranged tide giant. Rafts move two extra tiles.',
    'elite',
    2,
  ],
  titan: ['Forge Titan', null, 46, 13, 1, 1, null, 'Armored mountain walker.', 'elite', 4],
  wyrm: ['Glacier Wyrm', null, 39, 11, 1, 1, null, 'Freezes targets it strikes.', 'elite', 2],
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
  hive: ['Brood nest', 0, 'brood', 'native', 1, 1, 'wheat'],
  reef: ['Living reef', 0, 'coral', 'native', 2, 3, 'sail'],
  farm: ['Farm', 4, 'cultivation', 'plain', 2, 1, 'wheat'],
  camp: ['Lumber camp', 4, 'forestry', 'forest', 1, 2, 'tree'],
  mine: ['Mine', 5, 'mining', 'peak', 2, 3, 'peak'],
  port: ['Harbor', 6, 'sailing', 'water', 2, 2, 'sail'],
  school: ['Academy', 7, 'math', 'plain', 1, 2, 'book'],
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
export const resources = { fruit: 'Sunfruit', ore: 'Crystal', fish: 'Shoal', game: 'Wildlife' }
export const settings = {
  hearth: { name: 'Homeworld', desc: 'Unite a single planet.', systems: 1, players: 3 },
  cluster: { name: 'Frontier', desc: 'Six systems and twelve worlds.', systems: 6, players: 16 },
  galaxy: { name: 'Galaxy', desc: 'Thirty-two systems and sixty-four worlds.', systems: 32, players: 100 },
}
