// The first discovery of each culture is innate. The remaining discoveries
// form a self-contained branch. Every benefit is tied to a visible map action.
function culture(lineage, name, title, bio, unit, elite, rows) {
  const path = rows.map(([id, label, desc, icon], i) => ({
    id,
    name: label,
    desc,
    icon,
    lineage,
    age: [0, 0, 1, 1, 2, 3, 4, 6][i],
    cost: [0, 5, 9, 8, 12, 17, 24, 45][i],
    need: [[], [0], [0], [0], [1], [2], [3], [4, 5, 6]][i].map((index) => rows[index][0]),
  }))
  return { name, title, bio, unit, elite, path }
}

export const cultures = {
  1: culture(
    1,
    'Hive mind',
    'Insect colonies',
    'Turn Sunfruit into nests to hatch Broodlings. Learn Brood call to reinforce a nest.',
    'wasp',
    'queen',
    [
      [
        'brood',
        'Brood nests',
        'Turn Sunfruit into a nest, gain 1 population and hatch up to two Broodlings.',
        'wheat',
      ],
      ['fruiting', 'Fruiting', 'Grow Sunfruit on a bare meadow for 3 crowns.', 'tree'],
      ['wings', 'Glass wings', 'Recruit swift Needle Wasps.', 'spark'],
      [
        'broodcall',
        'Brood call',
        'Hatch another Broodling at a nest for 4 crowns, once per nest each turn.',
        'bot',
      ],
      ['nectar', 'Nectar', 'Founding a nest now adds 2 population instead of 1.', 'wheat'],
      ['carapaces', 'Thick shells', 'Newly hatched Broodlings have 5 more health.', 'shield'],
      ['swarming', 'Swarming', 'Each hatch can produce one more Broodling if space permits.', 'burst'],
      ['royalFlight', 'Royal flight', 'Every new nest also hatches a Needle Wasp if there is room.', 'crown'],
    ],
  ),
  3: culture(
    3,
    'Faerie circle',
    'Forest fairies',
    'Within your borders, enchant Wildlife to summon stags.',
    'sprite',
    'ancient',
    [
      ['charm', 'Wild whisper', 'Spend 3 crowns to turn Wildlife in your territory into a stag.', 'heart'],
      ['wildwood', 'Wildwood', 'Grow woodland and attract Wildlife on bare meadows or forests.', 'tree'],
      ['glamour', 'Glamour', 'Recruit Sprites whose magic pierces armor.', 'spark'],
      [
        'sympathy',
        'Animal calls',
        'Save 1 crown when enchanting Wildlife within two tiles of your troops. Spies and frozen units do not count.',
        'signal',
      ],
      ['flourish', 'Woodland homes', 'Gain 1 population when you turn a meadow into woodland.', 'wheat'],
      ['spiritBond', 'Spirit bond', 'Newly enchanted stags have 6 more health.', 'shield'],
      ['softstep', 'Lightfoot', 'Enchanted stags can move and attack immediately.', 'horse'],
      [
        'awakening',
        'Awakening',
        'Enchanting an animal also calls a Sprite to an open neighboring tile.',
        'star',
      ],
    ],
  ),
  5: culture(
    5,
    'Coral courts',
    'Ocean people',
    'Grow living reefs on shoals for income. Reserve an open water tile for your harbor.',
    'tideguard',
    'leviathan',
    [
      ['coral', 'Reef song', 'Turn a Shoal into a reef for 2 population, 3 crowns per turn.', 'sail'],
      ['shoals', 'Fish runs', 'Stock empty coastal water with a Shoal for 3 crowns.', 'sail'],
      ['trident', 'Tide guards', 'Recruit armored Tide Guards to defend the coast.', 'shield'],
      ['tidings', 'Soundings', 'Each new reef reveals the surrounding three rings.', 'eye'],
      ['canals', 'Canals', 'Flood an empty meadow to create water for a harbor or shoal.', 'route'],
      ['lagoon', 'Safe lagoons', 'Heal nearby friendly ships by 6 at a reef once per turn.', 'heart'],
      ['pearlbeds', 'Pearl beds', 'Founding a reef immediately yields 6 crowns.', 'spark'],
      ['atoll', 'Island rising', 'Raise a reef into a permanent meadow to bridge a channel.', 'planet'],
    ],
  ),
  6: culture(
    6,
    'Stone choir',
    'Living minerals',
    'Consume Crystals to grow your city and heal nearby allies, or save the rocks for mines.',
    'golem',
    'titan',
    [
      ['devour', 'Stone feast', 'Consume a Crystal for 3 population and heal adjacent allies by 4.', 'peak'],
      ['uplift', 'Uplift', 'Raise a crystal mountain on a bare meadow for 5 crowns.', 'peak'],
      ['basalt', 'Basalt', 'Recruit Golems that cross mountains and withstand heavy attacks.', 'bot'],
      ['echoes', 'Echoes', 'A stone feast also yields 4 crowns.', 'signal'],
      ['deepveins', 'Deep veins', 'Crystallize bare mountains for 4 crowns.', 'spark'],
      ['magma', 'Magma hearts', 'Stone feasts heal 8 health up to two tiles away.', 'heart'],
      ['resonance', 'Resonance', 'A stone feast now yields 8 crowns.', 'spark'],
      ['heartforge', 'Heart forge', 'A stone feast awakens a Golem in the mountain or nearby.', 'gear'],
    ],
  ),
  8: culture(
    8,
    'Winter court',
    'Ice shapers',
    'Freeze empty water near your troops or in your borders. Anyone can use the ice until you thaw it.',
    'frostling',
    'wyrm',
    [
      [
        'frost',
        'Frost bridge',
        'Freeze empty water into walkable ice for 2 crowns. Thaw unoccupied ice for free.',
        'spark',
      ],
      ['snowfall', 'Snowfall', 'Freeze and thaw within two tiles of an ally.', 'signal'],
      ['shards', 'Ice shards', 'Recruit Frostlings that freeze an enemy on a hit.', 'burst'],
      ['icefish', 'Deep freeze', 'Freeze an unoccupied Shoal. Thaw the ice to restore the fish.', 'sail'],
      ['iceways', 'Ice roads', 'Freezing water costs only 1 crown.', 'route'],
      ['coldcall', 'Frost call', 'Recruit a Frostling directly on friendly ice for 10 crowns.', 'bot'],
      ['aurora', 'Aurora', 'Freezing water reveals the surrounding two rings.', 'eye'],
      ['icepeak', 'Glaciers', 'Turn bare ice in your borders into a crystal mountain.', 'peak'],
    ],
  ),
}
export const cultureOf = (p) => cultures[Math.floor(p.tribe / 10)]

export function createCultures({
  syncTrade,
  around,
  sightTiles,
  distance,
  influence,
  cities,
  unitAt,
  visibleUnitAt,
  has,
  grow,
  recruit,
  survey,
}) {
  // Keep hidden spies out of previews. Re-evaluate occupancy on the actual
  // order, before paying, so a hidden unit can never be overwritten.
  function options(s, w, p, t, executing) {
    const culture = cultureOf(p)
    if (
      !culture ||
      s.outcome ||
      !p.alive ||
      s.players[p.id] !== p ||
      s.worlds[w.id] !== w ||
      !t ||
      w.tiles[t.i] !== t ||
      t.city ||
      t.site ||
      (!p.id && (!t.seen || s.rewards.length)) ||
      !has(p, culture.path[0].id)
    )
      return []
    const home = t.work ? w.tiles[t.parent] : influence(w, t)
    if (home && (home.city?.owner !== p.id || home.city.offline)) return []
    const near = (radius) =>
      w.units.some(
        (u) => u.owner === p.id && !u.frozen && u.type !== 'spy' && distance(t, w.tiles[u.tile]) <= radius,
      )
    if (!home && (t.work || culture.path[0].id !== 'frost')) return []
    const occupant = (tile) => (executing || !visibleUnitAt ? unitAt(w, tile) : visibleUnitAt(w, p, tile))
    const here = occupant(t)
    if (here && here.owner !== p.id) return []
    const vacant = here ? 'Move the unit off this tile first.' : ''
    const bare = !here && !t.res && !t.work
    const list = []
    const offer = (key, name, cost, desc, apply, block = '') => {
      const blocked = block || (p.gold < cost ? 'Need ' + cost + ' crowns.' : '')
      list.push({ key, name, cost, desc, blocked, eligible: !block, apply })
    }
    const healing = (radius, shipsOnly = false) =>
      w.units.filter(
        (u) =>
          u.owner === p.id &&
          (!shipsOnly || u.boat) &&
          u.hp < u.max &&
          distance(w.tiles[u.tile], t) <= radius,
      )
    const heal = (units, amount) => {
      for (const u of units) u.hp = Math.min(u.max, u.hp + amount)
    }
    // A spell cannot spawn a unit on an unseen tile, on a village, on a
    // rival's territory or on terrain it would normally need a boat to cross.
    const spawnSites = (includeCenter, allowPeak = false) => {
      const candidates = includeCenter ? [t, ...around(w, t)] : around(w, t)
      return candidates.filter((a) => {
        if ((!p.id && !a.seen) || a.city || a.site || occupant(a)) return false
        if (a.type === 'water' || (a.type === 'peak' && !allowPeak)) return false
        const holder = influence(w, a)
        return !holder || holder.city.owner === p.id
      })
    }
    const summon = (tile, type, health = 0, ready = false) => {
      const unit = recruit(s, w, p, tile, type, ready)
      unit.max += health
      unit.hp += health
    }
    const improved = (key, pop) => {
      t.res = null
      t.work = key
      t.parent = home.i
      t.grant = pop
      grow(s, w, home, pop)
    }
    const cooldown = t.nativeTurn === s.turn ? 'Available again next turn.' : ''
    // Ordinary harvesting also consumes resources. Allow the first harvest
    // immediately, but prevent repeated planting on the same turn.
    const replenish = (key, name, price, desc, resource, type = t.type, pop = 0) => {
      offer(
        key,
        name,
        price,
        desc,
        () => {
          t.res = resource
          t.type = type
          t.sownTurn = s.turn
          if (pop) grow(s, w, home, pop)
        },
        cooldown || (t.sownTurn === s.turn ? 'Available again next turn.' : ''),
      )
    }
    switch (culture.path[0].id) {
      case 'brood': {
        const nest = t.work === 'hive'
        if ((!t.work && t.res === 'fruit') || (nest && has(p, 'broodcall'))) {
          const sites = spawnSites(true)
          const count = (nest ? 1 : 2) + Number(has(p, 'swarming'))
          const pop = has(p, 'nectar') ? 2 : 1
          const brood = Math.min(sites.length, count)
          const wasp = !nest && has(p, 'royalFlight') && sites.length > brood
          const description =
            (nest ? '' : '+' + pop + ' population. ') +
            'Hatch ' +
            brood +
            (brood === 1 ? ' Broodling' : ' Broodlings') +
            (wasp ? ' and a Needle Wasp.' : '.') +
            (nest ? '' : ' +1 crown per turn.')
          offer(
            nest ? 'broodcall' : 'brood',
            nest ? 'Hatch brood' : 'Found nest',
            4,
            description,
            () => {
              t.nativeTurn = s.turn
              for (let i = 0; i < brood; i++) summon(sites[i], 'beetle', has(p, 'carapaces') ? 5 : 0)
              if (wasp) summon(sites[brood], 'wasp')
              if (!nest) improved('hive', pop)
            },
            cooldown || (brood ? '' : 'No open tile for a Broodling.'),
          )
        } else if (bare && t.type === 'plain' && has(p, 'fruiting')) {
          replenish('fruiting', 'Grow Sunfruit', 3, 'Grow fruit to harvest or turn into a new nest.', 'fruit')
        }
        break
      }
      case 'charm': {
        if (t.work) break
        if (t.res === 'game') {
          const sprite = has(p, 'awakening') && spawnSites(false)[0]
          offer(
            'charm',
            'Enchant Wildlife',
            has(p, 'sympathy') && near(2) ? 2 : 3,
            'Turn Wildlife into a stag' + (sprite ? ' and summon a Sprite.' : '.'),
            () => {
              t.res = null
              t.nativeTurn = s.turn
              summon(t, 'stag', has(p, 'spiritBond') ? 6 : 0, has(p, 'softstep'))
              if (sprite) summon(sprite, 'sprite')
            },
            vacant || cooldown,
          )
        } else if (bare && ['plain', 'forest'].includes(t.type) && has(p, 'wildwood')) {
          const growth = t.type === 'plain' && has(p, 'flourish')
          replenish(
            'wildwood',
            'Call Wildlife',
            4,
            'Grow a forest with Wildlife.' + (growth ? ' +1 population.' : ''),
            'game',
            'forest',
            growth ? 1 : 0,
          )
        }
        break
      }
      case 'coral': {
        if (t.work === 'reef') {
          if (has(p, 'lagoon')) {
            const ships = healing(1, true)
            offer(
              'lagoon',
              'Shelter ships',
              2,
              'Heal ships here and on adjacent tiles by 6.',
              () => {
                t.reefRepair = s.turn
                heal(ships, 6)
              },
              t.reefRepair === s.turn
                ? 'Available again next turn.'
                : ships.length
                  ? ''
                  : 'No damaged ships nearby.',
            )
          }
          if (has(p, 'atoll'))
            offer(
              'atoll',
              'Raise island',
              6,
              'Replace the reef with a meadow.',
              () => {
                t.type = 'plain'
                delete t.work
                delete t.parent
                delete t.grant
              },
              vacant,
            )
          offer(
            'clearReef',
            'Clear reef',
            0,
            'Lose reef income to reopen this tile for a harbor.',
            () => {
              delete t.work
              delete t.parent
              delete t.grant
            },
            vacant,
          )
        } else if (!t.work && t.res === 'fish') {
          offer(
            'coral',
            'Grow reef',
            3,
            '+2 population. Earn 3 crowns per turn.',
            () => {
              t.nativeTurn = s.turn
              improved('reef', 2)
              if (has(p, 'pearlbeds')) p.gold += 6
              if (!p.id && has(p, 'tidings')) survey(s, w, t, 3)
            },
            vacant || cooldown,
          )
        } else if (bare && t.type === 'water' && has(p, 'shoals')) {
          replenish('shoals', 'Stock Shoal', 3, 'Bring fish here for harvest or reef growth.', 'fish')
        } else if (bare && t.type === 'plain' && has(p, 'canals')) {
          offer('canals', 'Flood meadow', 5, 'Create open water for a new harbor or shoal.', () => {
            t.type = 'water'
          })
        }
        break
      }
      case 'devour': {
        if (t.work) break
        if (t.res === 'ore') {
          const range = has(p, 'magma') ? 2 : 1
          const bonus = has(p, 'resonance') ? 8 : has(p, 'echoes') ? 4 : 0
          const golem = has(p, 'heartforge') && spawnSites(true, true)[0]
          const desc =
            '+3 population. Heal allies by ' +
            range * 4 +
            '.' +
            (bonus ? ' +' + bonus + ' crowns.' : '') +
            (golem ? ' Awaken a Golem.' : '')
          offer(
            'devour',
            'Stone feast',
            2,
            desc,
            () => {
              t.res = null
              t.nativeTurn = s.turn
              heal(healing(range), range * 4)
              p.gold += bonus
              if (golem) summon(golem, 'golem')
              grow(s, w, home, 3)
            },
            cooldown,
          )
        } else if (bare && !t.road && t.type === 'plain' && has(p, 'uplift')) {
          replenish('uplift', 'Raise mountain', 5, 'Create a mountain with a Crystal deposit.', 'ore', 'peak')
        } else if (bare && t.type === 'peak' && has(p, 'deepveins')) {
          replenish('deepveins', 'Grow Crystal', 4, 'Replenish the Crystal on this mountain.', 'ore')
        }
        break
      }
      case 'frost': {
        if (t.work || (!home && !near(has(p, 'snowfall') ? 2 : 1))) break
        if (t.type === 'water' && (!t.res || (t.res === 'fish' && has(p, 'icefish')))) {
          offer(
            'frost',
            'Freeze water',
            has(p, 'iceways') ? 1 : 2,
            'All ground troops can walk across the ice.',
            () => {
              if (t.res === 'fish') t.frozenCatch = true
              t.res = null
              t.type = 'ice'
              if (!p.id && has(p, 'aurora')) survey(s, w, t, 2)
            },
            vacant,
          )
        } else if (t.type === 'ice') {
          offer(
            'thaw',
            'Thaw ice',
            0,
            t.frozenCatch ? 'Restore open water and the Shoal.' : 'Restore open water.',
            () => {
              t.type = 'water'
              delete t.road
              if (t.frozenCatch) t.res = 'fish'
              delete t.frozenCatch
            },
            vacant,
          )
          if (home && has(p, 'coldcall')) {
            offer(
              'coldcall',
              'Call Frostling',
              10,
              'Summon a Frostling here. It acts next turn.',
              () => {
                summon(t, 'frostling')
              },
              vacant,
            )
          }
          if (home && has(p, 'icepeak') && !t.frozenCatch && !t.road) {
            offer(
              'icepeak',
              'Form glacier',
              5,
              'Permanently raise a mountain with a Crystal deposit.',
              () => {
                t.type = 'peak'
                t.res = 'ore'
              },
              vacant,
            )
          }
        }
        break
      }
    }
    return list
  }

  function nativeOptions(s, w, p, t) {
    return options(s, w, p, t, false).map(({ apply, ...option }) => option)
  }

  function nativeAction(s, w, p, t, key) {
    const order = options(s, w, p, t, true).find((a) => a.key === key)
    if (!order || order.blocked) return false
    p.gold -= order.cost
    order.apply()
    if (['frost', 'thaw', 'icepeak', 'atoll', 'canals'].includes(key)) syncTrade?.(s, w)
    return true
  }

  // Try the signature resource before conventional development. Limit the AI
  // to one order per planet and keep a budget for ordinary troops and fleets.
  function nativeAI(s, w, p, journeys) {
    const culture = cultureOf(p)
    if (!p.id || !culture || !p.alive || p.gold < 6) return false
    const homes = cities(w, p.id).filter((t) => !t.city.offline)
    const army = w.units.filter((u) => u.owner === p.id)
    const growing = army.length < 3 + homes.length * 2
    const priorities = {
      brood: growing ? ['brood', 'broodcall', 'fruiting'] : [],
      charm: growing ? ['charm', 'wildwood'] : [],
      coral: ['lagoon', 'coral', 'shoals'],
      devour: ['devour', 'uplift', 'deepveins'],
      frost: growing ? ['frost', 'coldcall'] : ['frost'],
    }
    const key = culture.path[0].id
    const keys = priorities[key]
    if (!keys.length) return false
    const candidates = new Set(
      homes.flatMap((h) =>
        key === 'charm' && h.city.bonuses.includes('borders') ? sightTiles(w, h, 2) : around(w, h),
      ),
    )
    if (key === 'frost') {
      for (const u of army) for (const t of around(w, w.tiles[u.tile])) candidates.add(t)
    }
    // Keep at least one location for a harbor on coastal worlds.
    const waters =
      key === 'coral'
        ? [...candidates].filter(
            (t) =>
              t.type === 'water' && (!t.work || t.work === 'port') && influence(w, t)?.city.owner === p.id,
          )
        : []
    let best,
      score = keys.length
    for (const t of candidates) {
      if (key === 'frost' && t.type !== 'water' && t.type !== 'ice') continue
      for (const a of options(s, w, p, t, true)) {
        const rank = keys.indexOf(a.key)
        if (rank < 0 || rank >= score || a.blocked || a.cost + 3 > p.gold) continue
        if (a.key === 'coral' && waters.length < 2) continue
        best = { t, key: a.key }
        score = rank
      }
      if (score === 0) break
    }
    if (!best || !nativeAction(s, w, p, best.t, best.key)) return false
    journeys?.action?.(w, 'native', best.t)
    return true
  }
  return { nativeOptions, nativeAction, nativeAI }
}
