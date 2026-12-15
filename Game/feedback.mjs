import { inputs, workLevel } from './economy.mjs'

function industryLevel(w, t) {
  if (!t.seen) return
  if (!inputs[t.work] && t.work !== 'market') return 0
  if (w.tiles[t.parent]?.seen) return workLevel(w, t)
}
// Compare the same visible tiles across an order, including second-ring markets.
export function industryLevels(w) {
  return w.tiles.map((t) => industryLevel(w, t))
}
export function industryGains(w, before) {
  const gains = []
  for (const t of w.tiles) {
    const from = before[t.i]
    if (from == null || !t.work) continue
    const level = industryLevel(w, t)
    if (level > from) gains.push({ tile: t.i, from, level })
  }
  return gains
}

// Only the most important report gets a banner. Every destination stays
// available in the Chronicle, including when animations were skipped.
const styles = {
  elimination: ['Tribe defeated', 'crown', 'milestone', 11],
  quantum: ['Quantum era unlocked', 'portal', 'milestone', 10],
  conquest: ['World conquered', 'crown', 'milestone', 10],
  age: ['New era', 'spark', 'milestone', 9],
  invasion: ['Invasion', 'flag', 'danger', 9],
  bombardment: ['Orbital strike', 'fleet', 'danger', 8],
  fleetLost: ['Fleet lost', 'fleet', 'danger', 8],
  loss: ['Unit lost', 'shield', 'danger', 8],
  cyber: ['Cyber attack', 'hack', 'interference', 8],
  raid: ['Enemy raid', 'eye', 'danger', 7],
  incoming: ['Incoming fleet', 'fleet', 'danger', 7],
  disconnected: ['Trade interrupted', 'route', 'danger', 7],
  damage: ['Under attack', 'attack', 'danger', 6],
  fleetHit: ['Fleet under fire', 'fleet', 'danger', 6],
  connected: ['Trade established', 'route', 'gain', 5],
  arrival: ['Fleet arrived', 'fleet', 'gain', 5],
  restored: ['Production restored', 'castle', 'gain', 4],
  veteran: ['Promotion ready', 'star', 'gain', 3],
  power: ['Power recharged', 'spark', 'gain', 3],
  temple: ['Temple upgraded', 'star', 'gain', 2],
}
export function reportStyle(event) {
  return styles[event.kind]
}
export function importantReports(events, alreadyShown) {
  return events
    .filter((e) => styles[e.kind] && !alreadyShown(e))
    .sort((a, b) => styles[b.kind][3] - styles[a.kind][3])
}

// A stack of auto-orders moves on the board at the same time. Keep the
// actual path, including a rider's second move, without saving snapshots.
export function watchOrders(viewedWorld) {
  const moves = new Map()
  const counts = new Map()
  const moved = new Set()
  const verbs = {
    move: 'moved',
    attack: 'attacks',
    capture: 'captured',
    explore: 'explored',
    heal: 'healed',
    mission: 'raids',
    contact: 'contacts',
  }
  return {
    moves,
    action(w, kind, t, u, route) {
      if (!verbs[kind]) return
      if (kind === 'move') {
        const old = moves.get(u)
        if (w === viewedWorld) {
          if (old) old.path.push(...route.slice(1))
          else moves.set(u, { u, path: route.slice() })
        }
        if (moved.has(u)) return
        moved.add(u)
      }
      counts.set(kind, (counts.get(kind) || 0) + 1)
    },
    summary() {
      const labels = []
      for (const [kind, count] of counts) {
        const verb = count === 1 ? verbs[kind].replace(/s$/, '') : verbs[kind]
        labels.push(count + ' ' + verb)
      }
      return labels.join(' · ') || 'No available orders'
    },
  }
}

// Short turns keep their original timing. The budget covers the entire
// sequence, including orbital motion. No effects add time to a player's turn.
export function replayTiming(frames) {
  const duration = frames.reduce((sum, f) => sum + f.duration, 0)
  const limit = frames[0]?.kind === 'scout' ? 1450 : 1900
  return { speed: Math.min(1, limit / duration), limit }
}
