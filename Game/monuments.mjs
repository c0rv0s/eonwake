// Each campaign awards one of each monument to the human player.
export const monuments = {
  spire: {
    name: 'Crown Spire',
    tech: 'masonry',
    goal: 'Have a level 5 city',
    target: 5,
    progress: (s) => bestLevel(s, 'city'),
  },
  exchange: {
    name: 'Grand Exchange',
    tech: 'trade',
    goal: 'Connect 5 cities to your capital',
    target: 5,
    progress: (s) => s.worlds[0].tiles.find((t) => t.city?.founder === 0 && !t.city.owner)?.city.trade || 0,
  },
  flame: {
    name: 'Eternal Flame',
    tech: 'lore',
    goal: 'Have a level 5 temple',
    target: 5,
    progress: (s) => bestLevel(s, 'temple'),
  },
  arch: {
    name: 'Victory Arch',
    tech: 'steel',
    goal: 'Defeat 10 enemy units',
    target: 10,
    progress: (s) => s.players[0].monuments.kills,
  },
  bell: {
    name: 'Stillwater Bell',
    tech: 'diplomacy',
    goal: 'Go 5 turns without starting hostilities',
    target: 5,
    progress: (s) => s.players[0].monuments.peace,
  },
  harvest: {
    name: 'Sun Granary',
    tech: 'irrigation',
    goal: 'Own 6 farms',
    target: 6,
    progress(s) {
      let count = 0
      for (const w of s.worlds)
        for (const t of w.tiles) if (t.work === 'farm' && w.tiles[t.parent]?.city?.owner === 0) count++
      return count
    },
  },
  compass: {
    name: 'Star Compass',
    tech: 'optics',
    goal: 'Explore 3 ancient vaults',
    target: 3,
    progress: (s) => s.players[0].monuments.vaults,
  },
}
function bestLevel(s, kind) {
  let level = 0
  for (const w of s.worlds)
    for (const t of w.tiles) {
      if (kind === 'city') {
        if (t.city?.owner === 0) level = Math.max(level, t.city.level)
      } else if (t.work === 'temple' && w.tiles[t.parent]?.city?.owner === 0)
        level = Math.max(level, t.templeLevel || 1)
    }
  return level
}
export const monumentIds = Object.keys(monuments)
export const monumentForTech = Object.fromEntries(monumentIds.map((id) => [monuments[id].tech, id]))
export function initMonuments(s) {
  const p = s.players[0]
  if (p.monuments) return
  p.monuments = { kills: 0, peace: 0, vaults: 0, earned: {} }
  for (const id of monumentIds) checkMonument(s, id)
}
export function checkMonument(s, id) {
  const p = s.players[0]
  if (!p.monuments || p.monuments.earned[id]) return
  const m = monuments[id]
  if (p.tech.includes(m.tech) && m.progress(s) >= m.target) p.monuments.earned[id] = 'new'
}
export function recordKill(s, owner) {
  if (owner !== 0) return
  const m = s.players[0].monuments
  if (m.earned.arch) return
  m.kills++
  checkMonument(s, 'arch')
}
export function breakPeace(s, p) {
  if (p.id || p.monuments.earned.bell) return
  p.monuments.peace = 0
  p.monuments.lastHostility = s.turn
}
export function finishPeaceTurn(s) {
  const m = s.players[0].monuments
  if (m.earned.bell || m.lastHostility === s.turn || !s.players[0].tech.includes(monuments.bell.tech)) return
  m.peace++
  checkMonument(s, 'bell')
}
