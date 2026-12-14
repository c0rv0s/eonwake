import { pathToFileURL } from 'node:url'
import { ages, troops, techById } from '../Game/content.mjs'
import { newGame, at, recruit, combatPreview, fight, damage } from '../Game/engine.mjs'

// Isolate the roster from tribe traits, earned ranks, and optional research.
// Use real units on a level plain and resolve every pair in both directions.
export function balance() {
  const s = newGame({ size: 'hearth', locals: 2, seed: 751 })
  const w = s.worlds[0],
    [p, rival] = s.players
  for (const player of s.players) Object.assign(player, { tribe: 0, tech: [] })
  const start = at(w, 0, 0),
    target = at(w, 1, 0)
  for (const t of [start, target])
    Object.assign(t, { city: null, type: 'plain', seen: true, work: null, site: null })
  const fights = [],
    eras = []
  for (const [type, unit] of Object.entries(troops)) {
    if (!unit[5] || unit[8] === 'support') continue
    const tech = techById[unit[6]]
    if (unit[1] !== null && tech?.lineage == null) {
      const i = tech?.age || 0
      const group = (eras[i] ??= { age: ages[i], count: 0, attack: 0, health: 0 })
      group.count++
      group.attack += unit[3]
      group.health += unit[2]
    }
    for (const enemy of Object.keys(troops)) {
      w.units = []
      const a = recruit(s, w, p, start, type, true),
        b = recruit(s, w, rival, target, enemy, true)
      if (enemy === 'spy') b.exposed = 1
      const preview = combatPreview(s, w, p, a, b)
      const power = damage(s, w, a, b)
      if (!fight(s, w, p, a, b) || a.max - a.hp !== preview.taken || b.max - b.hp !== preview.dealt)
        throw new Error('Incorrect preview for ' + type + ' vs ' + enemy)
      fights.push({ type, enemy, damage: power, hits: Math.ceil(b.max / power), counter: preview.taken })
    }
  }
  return {
    fights,
    eras: eras.filter(Boolean).map((e) => ({
      ...e,
      attack: +(e.attack / e.count).toFixed(2),
      health: +(e.health / e.count).toFixed(2),
    })),
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { fights, eras } = balance()
  console.table(eras)
  console.table(
    fights.filter(
      (f) =>
        ['guard', 'sword', 'longbow', 'gunner', 'infantry', 'tank', 'drone', 'robot', 'paradox'].includes(
          f.type,
        ) && ['guard', 'longbow', 'tank'].includes(f.enemy),
    ),
  )
  console.log(
    fights.length + ' attack previews verified against combat. Hits assume unchanged attack strength.',
  )
}
