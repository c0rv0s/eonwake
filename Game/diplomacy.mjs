import { breakPeace } from './monuments.mjs'

// Treaties are reciprocal. Embassies are paid for by one tribe and can
// continue operating when a peace agreement ends.
export const atPeace = (p, id) => !!p.peace?.includes(id)
export const hostile = (p, id) => id != null && id !== p.id && !atPeace(p, id)
export const embassyPrice = 8
export function embassyGold(p, id) {
  return (atPeace(p, id) ? 4 : 2) + Number(p.tech.includes('radio')) + (p.tech.includes('startrade') ? 2 : 0)
}
export function hasContact(s, p, other) {
  if (!other || other.id === p.id) return false
  return (
    other.met ||
    s.worlds.some(
      (w) =>
        w.known &&
        (w.tiles.some((t) => t.seen && t.city?.owner === other.id) ||
          w.units.some(
            (u) => u.owner === other.id && w.tiles[u.tile].seen && (u.type !== 'spy' || u.exposed),
          )),
    )
  )
}
export function negotiate(s, p, other, order) {
  if (
    s.outcome ||
    !p.alive ||
    !other?.alive ||
    s.players[p.id] !== p ||
    s.players[other.id] !== other ||
    !p.tech.includes('diplomacy') ||
    !hasContact(s, p, other)
  )
    return false
  const id = other.id
  if (order === 'embassy') {
    if (p.gold < embassyPrice || p.embassies?.includes(id)) return false
    p.gold -= embassyPrice
    ;(p.embassies ??= []).push(id)
  } else {
    if (p.treatyTurn?.[id] === s.turn) return false
    if (order === 'peace' && !atPeace(p, id)) {
      ;(p.peace ??= []).push(id)
      ;(other.peace ??= []).push(p.id)
    } else if (order === 'break' && atPeace(p, id)) {
      breakPeace(s, p)
      p.peace = p.peace.filter((v) => v !== id)
      other.peace = other.peace.filter((v) => v !== p.id)
    } else return false
    ;(p.treatyTurn ??= {})[id] = s.turn
    ;(other.treatyTurn ??= {})[p.id] = s.turn
  }
  if (!p.id) other.met = true
  return true
}
