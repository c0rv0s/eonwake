import { hostile } from './diplomacy.mjs'
import { breakPeace } from './monuments.mjs'
export function createEspionage({
  airborne,
  around,
  distance,
  has,
  unitAt,
  recruit,
  logEvent,
  choose,
  costsTo,
  moves,
  move,
  survey,
}) {
  function canSeeUnit(w, p, u) {
    return !!u && (u.type !== 'spy' || p.id === u.owner || u.exposed > 0)
  }

  function visibleUnitAt(w, p, t) {
    const u = unitAt(w, t)
    return canSeeUnit(w, p, u) ? u : undefined
  }

  function rallyTiles(w, t, p, agent) {
    return around(w, t)
      .filter(
        (v) =>
          !v.city &&
          !v.site &&
          (!unitAt(w, v) || v.i === agent?.tile) &&
          (v.type === 'plain' ||
            v.type === 'forest' ||
            v.type === 'ice' ||
            (v.type === 'peak' && has(p, 'mining'))),
      )
      .slice(0, 2)
  }

  function raise(s, w, p, tiles) {
    for (const v of tiles) recruit(s, w, p, v, 'dissident')
    return tiles.length + (tiles.length === 1 ? ' dissident' : ' dissidents')
  }

  function steal(p, enemy, limit) {
    const take = Math.min(limit, enemy.gold)
    enemy.gold -= take
    p.gold += take
    return take
  }

  // A raid targets the city itself, whether or not a defender stands on it.
  function spyTargets(w, p, u) {
    if (
      u?.type !== 'spy' ||
      u.owner !== p.id ||
      u.boat ||
      u.frozen ||
      u.acted ||
      !p.alive ||
      !has(p, 'espionage') ||
      !w.units.includes(u)
    )
      return []
    return around(w, w.tiles[u.tile]).filter((t) => (p.id || t.seen) && hostile(p, t.city?.owner))
  }

  function raid(s, w, p, u, t) {
    if (s.outcome || s.players[p.id] !== p || s.worlds[w.id] !== w || !spyTargets(w, p, u).includes(t))
      return false
    const enemy = s.players[t.city.owner]
    const tiles = rallyTiles(w, t, p, u)
    breakPeace(s, p)
    u.moved = u.acted = true
    w.units.splice(w.units.indexOf(u), 1)
    const take = steal(p, enemy, has(p, 'signals') ? 24 : 18)
    const rallied = raise(s, w, p, tiles)
    if (!p.id || !enemy.id)
      logEvent(
        s,
        t.city.name + ' raided · ' + take + ' crowns stolen · ' + rallied + ' rallied.',
        w.id,
        null,
        { kind: p.id ? 'raid' : 'mission', tile: t.i },
      )
    return true
  }

  // The target limit is local, the surcharge applies across the empire.
  function missionBlock(s, w, p, t, kind) {
    if (!Object.keys(missionCosts).includes(kind)) return 'Unknown mission.'
    if (
      s.outcome ||
      !p.alive ||
      s.players[p.id] !== p ||
      s.worlds[w.id] !== w ||
      !t?.city ||
      w.tiles[t.i] !== t ||
      !hostile(p, t.city.owner) ||
      (!p.id && !t.seen)
    )
      return 'Choose a discovered rival city.'
    const enemy = s.players[t.city.owner]
    if (!has(p, 'cyber')) return 'Research Cyber Warfare.'
    if (has(enemy, 'security')) return 'Encryption blocks remote missions.'
    if (targeted(p, w, t)) return 'Already targeted this turn.'
    if (p.gold < remoteFee(kind, p)) return 'Need ' + remoteFee(kind, p) + ' crowns.'
    if (kind === 'scan' && !w.tiles.some((v) => !v.seen && distance(t, v) <= 5)) return 'Area already mapped.'
    if (kind === 'jam' && !guards(w, t).length) return 'No active defenders in range.'
    if (kind === 'sabotage' && t.city.offline) return 'City already disrupted.'
    if (kind === 'steal' && enemy.gold < 1) return 'The treasury is empty.'
    if (kind === 'dissidents' && !rallyTiles(w, t, p).length) return 'No free land beside the city.'
    return ''
  }

  function guards(w, t) {
    return w.units.filter(
      (u) => u.owner === t.city.owner && !u.frozen && u.type !== 'spy' && distance(t, w.tiles[u.tile]) <= 1,
    )
  }
  function mission(s, w, p, t, kind) {
    if (missionBlock(s, w, p, t, kind)) return false
    if (kind !== 'scan') breakPeace(s, p)
    const enemy = s.players[t.city.owner]
    p.gold -= remoteFee(kind, p)
    ;(p.operations ??= []).push(w.id + '/' + t.i)
    let report
    if (kind === 'scan') {
      survey(s, w, t, 5)
      report = 'Mapped the region around ' + t.city.name + '.'
    } else if (kind === 'jam') {
      for (const u of guards(w, t)) u.frozen = 2
      report = 'Defenders around ' + t.city.name + ' disabled for one turn.'
    } else if (kind === 'sabotage') {
      t.city.offline = 3
      report = t.city.name + ' disrupted for 2 turns.'
    } else if (kind === 'steal') {
      report = steal(p, enemy, 18) + ' crowns stolen from ' + t.city.name + '.'
    } else {
      report = raise(s, w, p, rallyTiles(w, t, p)) + ' rallied near ' + t.city.name + '.'
    }
    if (!p.id || !enemy.id) logEvent(s, report, w.id, null, { kind: p.id ? 'cyber' : 'mission', tile: t.i })
    return true
  }

  function autoMission(s, w, p, t, journeys) {
    const enemy = s.players[t.city.owner]
    const options = []
    if (p.gold < 10 && enemy.gold > 6) options.push('steal')
    if (t.city.level >= 3 || (s.turn + p.id) % 3 === 0) options.push('sabotage')
    options.push('dissidents', 'sabotage', 'steal')
    if (!options.some((kind) => mission(s, w, p, t, kind))) return false
    journeys?.action?.(w, 'mission', t)
    return true
  }

  function deploySpy(s, w, p, u, journeys) {
    const start = w.tiles[u.tile]
    const goals = w.tiles.filter((t) => hostile(p, t.city?.owner) && (p.id || t.seen))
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
    const city = choose(spyTargets(w, p, u), (v) => s.players[v.city.owner].gold)
    if (city && raid(s, w, p, u, city)) journeys?.action?.(w, 'mission', city)
  }
  return { canSeeUnit, visibleUnitAt, spyTargets, raid, missionBlock, mission, autoMission, deploySpy }
}

const missionCosts = { steal: 0, sabotage: 8, dissidents: 8, scan: 4, jam: 12 }
export const targeted = (p, w, t) => !!p.operations?.includes(w.id + '/' + t.i)
export const remoteFee = (kind, p) => missionCosts[kind] + 4 * (p?.operations?.length || 0)
