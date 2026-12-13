// The player sees a spy's transport at sea, but the agent travels under
// cover on land. Terrain visibility is checked separately by the board.
export function createEspionage({
  airborne,
  around,
  distance,
  has,
  unitAt,
  recruit,
  survey,
  logEvent,
  choose,
  costsTo,
  moves,
  move,
}) {
  function canSeeUnit(w, p, u) {
    if (!u) return false
    if (u.type !== 'spy' || p.id === u.owner || u.boat || u.exposed > 0) return true
    const here = w.tiles[u.tile]
    for (const a of w.units) {
      if (a.owner !== p.id) continue
      const scout = a.boat === 'skiff' || (a.type === 'scout' && !a.boat)
      const radar = has(p, 'radar') && (a.boat === 'skiff' || airborne(a))
      if ((radar || scout) && distance(here, w.tiles[a.tile]) <= (radar ? 2 : 1)) return true
    }
    return (
      has(p, 'patrol') &&
      w.tiles.some((t) => t.city?.owner === p.id && !t.city.offline && distance(here, t) <= 2)
    )
  }

  function visibleUnitAt(w, p, t) {
    const u = unitAt(w, t)
    return canSeeUnit(w, p, u) ? u : undefined
  }

  function rallyTiles(w, t) {
    return around(w, t)
      .filter((v) => !v.city && !v.site && !unitAt(w, v) && (v.type === 'plain' || v.type === 'forest'))
      .slice(0, 2)
  }

  function missionBlock(s, w, p, t, kind, agent) {
    if (!['sabotage', 'steal', 'dissidents'].includes(kind)) return 'Unknown mission.'
    if (
      s.outcome ||
      !p.alive ||
      s.players[p.id] !== p ||
      s.worlds[w.id] !== w ||
      !t?.city ||
      w.tiles[t.i] !== t ||
      t.city.owner === p.id ||
      (!p.id && !t.seen)
    )
      return 'Choose a discovered rival city.'
    const enemy = s.players[t.city.owner]
    if (agent) {
      if (agent.owner !== p.id || agent.type !== 'spy' || !w.units.includes(agent) || !has(p, 'espionage'))
        return 'Select one of your spies.'
      if (agent.boat || distance(w.tiles[agent.tile], t) !== 1) return 'Move onto land beside the city.'
      if (agent.cooldown) return 'Spy ready in ' + missionTurns(agent.cooldown) + '.'
      if (agent.frozen || agent.acted) return 'Spy unavailable this turn.'
    } else {
      if (!has(p, 'cyber')) return 'Research Cyber Warfare.'
      if (has(enemy, 'security')) return 'Encryption blocks remote missions.'
      if (p.hack) return 'Remote missions ready in ' + missionTurns(p.hack) + '.'
      if (p.gold < remoteFee(kind)) return 'Need ' + remoteFee(kind) + ' crowns.'
    }
    if (kind === 'sabotage' && t.city.offline) return 'City already disrupted.'
    if (kind === 'steal' && enemy.gold < 1) return 'The treasury is empty.'
    if (kind === 'dissidents' && !rallyTiles(w, t).length) return 'No free meadow or forest beside the city.'
    return ''
  }

  function mission(s, w, p, t, kind, agent) {
    if (missionBlock(s, w, p, t, kind, agent)) return false
    const enemy = s.players[t.city.owner]
    if (agent) {
      agent.acted = agent.moved = true
      agent.exposed = 2
      agent.cooldown = has(p, 'signals') ? 2 : 3
    } else {
      p.gold -= remoteFee(kind)
      p.hack = 4
    }
    let report
    if (kind === 'sabotage') {
      t.city.offline = 3
      report = t.city.name + ' disrupted for 2 turns.'
    } else if (kind === 'steal') {
      const take = Math.min(18, enemy.gold)
      enemy.gold -= take
      p.gold += take
      report = take + ' crowns stolen from ' + t.city.name + '.'
    } else {
      const recruits = rallyTiles(w, t)
      for (const tile of recruits) {
        recruit(s, w, p, tile, 'dissident')
        if (!p.id) survey(s, w, tile, 1)
      }
      report =
        recruits.length +
        (recruits.length === 1 ? ' dissident' : ' dissidents') +
        ' rallied near ' +
        t.city.name +
        '.'
    }
    if (!p.id || !enemy.id) logEvent(s, report, w.id)
    return true
  }

  function autoMission(s, w, p, t, agent, journeys) {
    const enemy = s.players[t.city.owner]
    const options = []
    if (p.gold < 10 && enemy.gold > 6) options.push('steal')
    if (t.city.level >= 3 || (s.turn + p.id) % 3 === 0) options.push('sabotage')
    options.push('dissidents', 'sabotage', 'steal')
    if (!options.some((kind) => mission(s, w, p, t, kind, agent))) return false
    journeys?.action?.(w, 'mission', t)
    return true
  }

  function deploySpy(s, w, p, u, journeys) {
    const start = w.tiles[u.tile]
    const goals = w.tiles.filter((t) => t.city && t.city.owner !== p.id && (p.id || t.seen))
    const target = choose(goals, (t) => -10 * distance(start, t) + Math.min(t.city.level, 8))
    if (!target) return
    // A spy's objective is the ring around the settlement, never its center.
    const field = costsTo(w, p, u, target)
    const destination = choose([start, ...moves(w, p, u)], (t) => {
      let score = field[t.i] === 999 ? -100 - distance(t, target) : -field[t.i]
      if (distance(t, target) === 1 && t.type !== 'water') score += 50
      return score
    })
    if (destination !== start) move(s, w, p, u, destination, journeys)
    if (!u.cooldown && !u.boat) {
      for (const t of goals)
        if (distance(w.tiles[u.tile], t) === 1 && autoMission(s, w, p, t, u, journeys)) break
    }
  }
  return { canSeeUnit, visibleUnitAt, missionBlock, mission, autoMission, deploySpy }
}

export const remoteFee = (kind) => (kind === 'steal' ? 0 : 8)
export const missionTurns = (n) => n + (n === 1 ? ' turn' : ' turns')
