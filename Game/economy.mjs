import { works } from './content.mjs'
import { monuments, checkMonument } from './monuments.mjs'

// Level counts neighboring sources, not their population. Three mines
// support a level-three forge even though it provides six population.
export const inputs = {
  windmill: ['farm'],
  sawmill: ['camp'],
  forge: ['mine'],
  shipyard: ['port'],
  factory: ['forge', 'sawmill'],
  university: ['school'],
}
export function workName(t, key = t.work) {
  if (key !== 'temple') return works[key]?.[0]
  return (
    { forest: 'Forest temple', peak: 'Mountain temple', water: 'Ocean temple', ice: 'Ocean temple' }[
      t.type
    ] || 'Temple'
  )
}
export function workLevel(w, t, key = t.work, owner = w.tiles[t.parent]?.city?.owner) {
  if (key === 'temple') return t.templeLevel || 1
  if (!inputs[key] && key !== 'market') return 0
  let level = 0
  for (const i of t.n) {
    const v = w.tiles[i]
    if (!v.work || w.tiles[v.parent]?.city?.owner !== owner) continue
    if (key === 'market') {
      if (inputs[v.work]) level += workLevel(w, v)
    } else if (inputs[key].includes(v.work)) level++
  }
  return level
}
export function workPopulation(w, t, key, owner) {
  return works[key][4] * (inputs[key] ? workLevel(w, t, key, owner) : 1)
}
export function workGold(p, key, w, t) {
  if (key === 'school' && p.tech.includes('electric')) return 1
  const boost = { university: 'reactors', shipyard: 'telegraph', forge: 'vacuum' }[key]
  if (key === 'market' || (boost && p.tech.includes(boost))) return w && t ? workLevel(w, t, key, p.id) : 0
  return works[key][5]
}

// Derive the shoreline from current terrain so canals and raised islands update it.
export function isCoast(w, t) {
  if (t.type !== 'water' && !t.bridge) return false
  return t.n.some((i) => {
    const a = w.tiles[i]
    return !a.bridge && a.type !== 'water' && a.type !== 'ice'
  })
}

export function workFits(t, key) {
  if (t.city || t.work || t.site || t.bridge) return false
  if (monuments[key]) return !t.res && (t.type === 'plain' || t.type === 'water')
  if (key === 'gather') return ['fruit', 'game', 'fish'].includes(t.res)
  if (key === 'mine') return t.type === 'peak' && t.res === 'ore'
  if (key === 'farm') return t.type === 'plain' && t.res === 'wheat'
  if (key === 'temple') return !t.res
  return !t.res && works[key]?.[3] === t.type
}
export function fitsHere(w, p, t, key, home = w.tiles[t.claim]) {
  if (!workFits(t, key)) return false
  if (monuments[key]) {
    const status = p.monuments?.earned[key]
    return (status === 'new' || status === 'ready') && (t.type === 'plain' || isCoast(w, t))
  }
  if (key === 'port') return isCoast(w, t)
  if (!inputs[key] && key !== 'market') return true
  return workLevel(w, t, key, p.id) > 0 && !w.tiles.some((v) => v.parent === home?.i && v.work === key)
}

// A harvested resource is gone. A demolished improvement releases its
// underlying wheat or ore. Preserve earned level rewards across rebuilds.
export function syncProcessors(s, w, grow) {
  for (const t of w.tiles) {
    if (!inputs[t.work]) continue
    const home = w.tiles[t.parent]
    const amount = workPopulation(w, t, t.work, home.city.owner)
    const change = amount - (t.grant ?? 0)
    t.grant = amount
    if (change) grow(s, w, home, change)
  }
}
export const templeSteps = 3
export const templeCap = 5
export const templePoints = (t) => 100 * (t.templeLevel || 1)
export function matureTemples(s, w, p, logEvent) {
  for (const t of w.tiles) {
    if (t.work !== 'temple' || t.templeLevel >= templeCap) continue
    const home = w.tiles[t.parent]?.city
    if (home?.owner !== p.id || home.offline) continue
    if (++t.templeTurns < templeSteps) continue
    t.templeTurns = 0
    t.templeLevel++
    if (!p.id && t.templeLevel === templeCap) checkMonument(s, 'flame')
    if (!p.id)
      logEvent(
        s,
        home.name + ' · ' + workName(t) + ' reached level ' + t.templeLevel + ' · +100 points.',
        w.id,
        null,
        { kind: 'temple', tile: t.i },
      )
  }
}
export const landscape = {
  plant: ['Grow forest', 3, 'forage', 'tree'],
  chop: ['Chop forest', -1, 'forestry', 'tree'],
  burn: ['Burn forest', 2, 'steel', 'burst'],
}
export function canShape(p, t, home, key) {
  return !!(
    landscape[key] &&
    home?.city?.owner === p.id &&
    !home.city.offline &&
    (p.id || t.seen) &&
    !t.city &&
    !t.work &&
    !t.site &&
    !t.res &&
    !t.bridge &&
    p.tech.includes(landscape[key][2]) &&
    t.type === (key === 'plant' ? 'plain' : 'forest')
  )
}
export const bridgePrice = 5
export function bridgeSpan(w, p, t, home) {
  if (
    !t ||
    t.type !== 'water' ||
    t.work ||
    t.res ||
    t.site ||
    (!p.id && !t.seen) ||
    !p.tech.includes('masonry') ||
    (home && home.city.owner !== p.id) ||
    w.units.some((u) => u.tile === t.i)
  )
    return null
  const bank = (a) => a && (p.id || a.seen) && !a.bridge && a.type !== 'water'
  for (const axis of ['q', 'r']) {
    const low = t.n.find(
      (i) =>
        w.tiles[i][axis] === t[axis] - 1 &&
        w.tiles[i][axis === 'q' ? 'r' : 'q'] === t[axis === 'q' ? 'r' : 'q'],
    )
    const high = t.n.find(
      (i) =>
        w.tiles[i][axis] === t[axis] + 1 &&
        w.tiles[i][axis === 'q' ? 'r' : 'q'] === t[axis === 'q' ? 'r' : 'q'],
    )
    if (bank(w.tiles[low]) && bank(w.tiles[high])) return axis
  }
  return null
}
