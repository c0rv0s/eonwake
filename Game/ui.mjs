import { negotiate, atPeace, hasContact, embassyPrice, embassyGold } from './diplomacy.mjs'
import {
  workName,
  workLevel,
  workPopulation,
  fitsHere,
  landscape,
  canShape,
  bridgeSpan,
  bridgePrice,
  templeSteps,
  templeCap,
  templePoints,
} from './economy.mjs'
import {
  families,
  tribes,
  ages,
  treeFor,
  cultureOf,
  boats,
  techById,
  troops,
  works,
  resources,
  settings,
  airborne,
  unitName,
  eliteOf,
  rewardInfo,
  bonusChoices,
} from './content.mjs'
import {
  researchPrice,
  buildBridge,
  shape,
  canDemolish,
  demolish,
  forms,
  diameters,
  openingSight,
  maxRivals,
  campaignPopulation,
  cityGold,
  cityPoints,
  rewardBlock,
  claimReward,
  restore,
  serialize,
  newGame,
  random,
  human,
  faction,
  has,
  endTurn,
  heading,
  checkEnd,
  controlled,
  starOwner,
  cities,
  unitAt,
  visibleUnitAt,
  around,
  distance,
  income,
  capacity,
  influence,
  moves,
  targets,
  range,
  mobile,
  attackValue,
  defenseValue,
  awaitingMove,
  recruitPrice,
  recruitHealth,
  upgradeBoat,
  nativeOptions,
  nativeAction,
  combatPreview,
  workFits,
  develop,
  canDevelop,
  selectableTile,
  workPrice,
  roadPrice,
  roadSite,
  buildRoad,
  workGold,
  harvestPrice,
  research,
  train,
  capture,
  canCapture,
  atRuin,
  canExplore,
  explore,
  occupation,
  move,
  fight,
  rest,
  power,
  mission,
  missionBlock,
  spyTargets,
  raid,
  autoWorld,
  launch,
  land,
  jump,
  orbitalMap,
  orbitSites,
  buildStation,
  minePlanet,
  stripBelt,
  salvageSite,
  orbitIncome,
  fly,
  canLand,
  canStrike,
  strike,
  resupply,
  installDefense,
  fire,
  duel,
  dropSites,
  fleetAt,
  fleetPrice,
  shipPower,
  logEvent,
} from './engine.mjs'
import { watchSurface, watchSpace, scoutFrames } from './playback.mjs'
import { remoteFee, missionTurns } from './espionage.mjs'
import {
  pos,
  unitScale,
  elevation,
  tilePortrait,
  targetOffset,
  garrison,
  titleScene,
  paintBoard,
  paintGalaxy,
  sky,
  portrait,
  paintMover,
} from './art.mjs'
import {
  systemView,
  systemPoint,
  paintSystem,
  paintFlight,
  pickSystem,
  systemControls,
  defenseControls,
} from './system.mjs'
import { icon, techArt } from './icons.mjs'
import { configure, enableSound, play } from './sound.mjs'

const by = (id) => document.getElementById(id)
const scene = by('map'),
  gfx = by('fx'),
  hud = by('hud'),
  popup = by('modal')
const ctx = scene.getContext('2d'),
  fx = gfx.getContext('2d')
const key = 'eonwake-v2'
let prefs = {
  effects: true,
  music: false,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  hints: true,
}
let onTitle = true,
  plan = false,
  state,
  worldId = 0,
  space = false,
  star = 0,
  chosen = null,
  tileOnly = false,
  ship = null,
  landing = null,
  bombing = null,
  focusWorld = 0,
  planetId = null,
  contactId = null,
  siteId = null,
  defenseCity = null,
  layerChange = -1000,
  lastScroll = -1000,
  undoStack = [],
  readTurn = 0
let width,
  height,
  dpi,
  view,
  moveAnim = null,
  jumpAnim = null,
  draft,
  activeTech = 'writing',
  page = '',
  tab = 0,
  busy = false
let toastId,
  raf,
  particles = [],
  flares = [],
  sequence = null,
  cityPulse = null,
  effectPending = false,
  lastUnit = 0,
  showSide = true
const player = () => human(state),
  world = () => state.worlds[worldId]
const selected = () => world().tiles[chosen],
  fleet = () => state.fleets.find((a) => a.id === ship)
const gold = (n) => `<span class="cost">${icon('gold', 17)}${n}</span>`
const btn = (action, txt, cls = '', disabled = false, title = '') =>
  `<button type="button" class="${cls}" data-a="${action}" ${disabled ? 'disabled' : ''} ${title ? 'aria-label="' + title + '" title="' + title + '"' : ''}>${txt}</button>`
const cmd = (action, k, label, cls = 'round', disabled = false) => btn(action, icon(k), cls, disabled, label)
const avatar = (id, type = 'guard', owner = '') =>
  `<canvas class="face" width="120" height="130" data-owner="${owner}" data-face="${id}" data-unit="${type}"></canvas>`
function faces(root) {
  root
    .querySelectorAll('canvas[data-face]')
    .forEach((el) =>
      portrait(
        el.getContext('2d'),
        el.dataset.owner ? faction(state.players[el.dataset.owner]) : tribes[el.dataset.face],
        el.dataset.unit,
        1.64,
      ),
    )
}
function load() {
  try {
    const raw = window.gameArchive
      ? new TextDecoder().decode(Uint8Array.from(atob(window.gameArchive), (x) => x.charCodeAt(0)))
      : window.gameArchive === undefined
        ? localStorage.getItem(key)
        : null
    const old = raw && JSON.parse(raw)
    if (old?.prefs) prefs = { ...prefs, ...old.prefs }
    if (old?.state?.version === 2) {
      state = restore(old.state)
      worldId = old.worldId || 0
      space = old.layer === 'orbit' ? 'orbit' : old.layer === true
      star = old.star ?? world().star
      focusWorld = state.stars[star]?.kind === 'blackhole' ? null : (old.focusWorld ?? worldId)
      ship = old.ship ?? null
      readTurn = old.readTurn || 0
    }
  } catch {}
  configure(prefs)
  document.body.classList.toggle('reduce', prefs.reduced)
}
function save() {
  try {
    const str = serialize({ state, prefs, worldId, readTurn, layer: space, star, focusWorld, ship })
    if (window.webkit?.messageHandlers?.saveGame) window.webkit.messageHandlers.saveGame.postMessage(str)
    else localStorage.setItem(key, str)
  } catch {
    toast('Save unavailable. Keep the game open to continue.')
  }
}
function toast(msg, ms = 2750) {
  clearTimeout(toastId)
  by('notice').replaceChildren()
  if (!msg) return
  const div = document.createElement('div')
  div.className = 'notice'
  div.textContent = msg
  by('notice').appendChild(div)
  toastId = setTimeout(() => div.remove(), ms)
}
function defaults(overview = false) {
  if (space === 'orbit') {
    view = systemView(width, height)
    return
  }
  let narrow = width < 610,
    short = height < 500
  const w = world(),
    center = w.tiles.find((t) => t.city?.owner === 0)
  let k = Math.min(width / (w.diameter * 100 + 30), height / (w.diameter * 64 + 70))
  let x = width * 0.5,
    y = height * 0.5 + 32 * k
  if (!overview && (narrow || short || w.diameter > 16)) {
    k = Math.max(k, narrow ? 0.85 : short ? 0.72 : 0.86)
    if (center) {
      let a = pos(center)
      x -= a[0] * k
      y -= a[1] * k
    }
  }
  const openingSpan = 2 * openingSight + 1
  if (
    !overview &&
    !space &&
    center &&
    state.turn === 1 &&
    w.tiles.filter((t) => t.seen).length <= openingSpan ** 2
  ) {
    k = Math.max(
      0.55,
      Math.min(1.65, width / (openingSpan * 100 + 38), (height - 148) / (openingSpan * 64 + 42)),
    )
    const [u, v] = pos(center)
    x = width / 2 - u * k
    y = height * 0.51 + (17 - v) * k
  }
  if (space) {
    let xs = state.stars.map((a) => a.x),
      ys = state.stars.map((a) => a.y)
    const dim = (v) => Math.max(...v) - Math.min(...v)
    const mid = (v) => (Math.max(...v) + Math.min(...v)) / 2
    let wide = width - (narrow || !showSide ? 0 : 335),
      high = height - (narrow && showSide ? height * 0.33 : 0)
    k = Math.min((wide - 125) / dim(xs), (high - 273) / dim(ys))
    k = Math.max(k, state.size === 'galaxy' ? (narrow || short ? 65 : 36) : 70)
    if (!Number.isFinite(k)) k = 105
    x = wide / 2 - mid(xs) * k
    y = high / 2 - mid(ys) * k
    if (narrow || short) {
      x = wide / 2 - state.stars[star].x * k
      y = high / 2 - state.stars[star].y * k
    }
  }
  view = { x, y, k, base: k, dest: new Set(), victims: new Set(), selected: chosen, star }
}
function resize(event) {
  const nextWidth = innerWidth,
    nextHeight = innerHeight,
    nextDpi = Math.min(2, devicePixelRatio || 1)
  if (event && nextWidth === width && nextHeight === height && nextDpi === dpi) return
  cancelGesture()
  width = nextWidth
  height = nextHeight
  dpi = nextDpi
  if (!width || !height) return
  for (let el of [scene, gfx, by('sky')]) {
    el.width = Math.floor(width * dpi)
    el.height = Math.floor(height * dpi)
    el.getContext('2d').setTransform(dpi, 0, 0, dpi, 0, 0)
  }
  if (onTitle) titleScene(by('sky').getContext('2d'), width, height)
  else fit()
  if (page === 'tech') researchPanel(activeTech)
}
function fit(overview = false) {
  defaults(overview)
  sky(by('sky').getContext('2d'), width, height, space)
  redraw()
}
function draw() {
  if (onTitle) return
  ctx.clearRect(0, 0, width, height)
  view.plan = plan
  view.star = star
  view.selected = chosen
  view.tileOnly = tileOnly
  const frame = sequence?.frame
  const snapshot = frame ? (sequence.hit ? frame.after : frame.before) : state
  view.bounce = cityPulse
  view.moving = new Set()
  if (moveAnim) view.moving.add(moveAnim.u.id)
  if (frame && !sequence.hit) {
    if (frame.ship) view.moving.add(frame.ship.id)
    if (frame.u && !frame.u.expedition && (frame.path || !frame.ranged)) view.moving.add(frame.u.id)
  }
  if (space === 'orbit') {
    if (frame) paintSystem(ctx, snapshot, view, star, null, null, null)
    else paintSystem(ctx, state, view, star, activeShip(), planetId, contactId, siteId)
  } else if (space) paintGalaxy(ctx, snapshot, view)
  else paintBoard(ctx, snapshot, snapshot.worlds[worldId], view)
}
function activeShip() {
  return planetId == null && siteId == null && contactId == null ? ship : null
}
function orders() {
  let t = selected(),
    u = t && !tileOnly && visibleUnitAt(world(), player(), t),
    p = player()
  view.dropping = !!landing
  if (bombing) {
    const w = world(),
      f = fleet()
    view.dest = new Set()
    view.victims = new Set(w.tiles.filter((t) => canStrike(state, p, f, w, t)).map((t) => t.i))
    return
  }
  view.dest = new Set((landing ? dropSites(world(), p) : moves(world(), p, u)).map((v) => v.i))
  const raids = spyTargets(world(), p, u)
  view.victims = new Set(
    landing ? [] : raids.length ? raids.map((t) => t.i) : targets(world(), p, u).map((a) => a.tile),
  )
}
function redraw() {
  // A harvest or a strike can remove the last selectable thing on a square.
  if (!space && chosen !== null && !selectableTile(state, world(), player(), selected())) chosen = null
  if (chosen === null) tileOnly = false
  orders()
  draw()
  drawHUD()
  requestEffects()
}
const point = (t) => {
  let [x, y] = pos(t)
  return [view.x + x * view.k, view.y + (y - 15) * view.k]
}
const starPoint = (q) => [view.x + state.stars[q].x * view.k, view.y + state.stars[q].y * view.k]
function center(t) {
  let [x, y] = pos(t)
  view.x = width * 0.5 - x * view.k
  view.y = height * (width < 810 ? 0.39 : 0.46) - y * view.k
}
function changeLayer() {
  cancelGesture()
  layerChange = performance.now()
}
function zoom(n, x = width / 2, y = height / 2) {
  if (busy || performance.now() - layerChange < 620) return
  n = Math.min(1.25, Math.max(0.8, n))
  const w = world(),
    scale = view.k * n
  if (state.size !== 'hearth' && !landing && !bombing) {
    const boardFit = Math.min(width / (w.diameter * 100 + 30), height / (w.diameter * 64 + 70))
    if (!space && n < 1 && scale < boardFit * 0.56) {
      changeLayer()
      return enterSystem(w.star, w.id)
    }
    if (space === 'orbit') {
      if (n < 1 && scale < view.base * 0.58) {
        changeLayer()
        return chart(star)
      }
      if (n > 1 && scale > view.base * 2.85) {
        const body = orbitalMap(state, star).planets.find((q) => {
          const [u, v] = systemPoint(view, q)
          return Math.hypot(x - u, y - v) < view.k * 135
        })
        const id = body?.id ?? focusWorld
        if (state.stars[star].worlds.includes(id) && state.worlds[id]?.tiles.some((t) => t.seen)) {
          changeLayer()
          return visit(id)
        }
      }
    } else if (space && n > 1 && scale > view.base * 2.6) {
      const body = state.stars.find((q) => {
        const [u, v] = starPoint(q.id)
        return Math.hypot(x - u, y - v) < 45
      })
      const id = body?.id ?? star
      if (state.stars[id].known) {
        changeLayer()
        return enterSystem(id)
      }
    }
  }
  let next =
    space === 'orbit'
      ? Math.min(view.base * 3.8, scale)
      : Math.max(space ? 26 : 0.03, Math.min(space ? Math.max(320, view.base * 3.4) : 3.6, scale))
  view.x = x + ((view.x - x) * next) / view.k
  view.y = y + ((view.y - y) * next) / view.k
  view.k = next
  draw()
}
function burst(pt, text = '', color = '#ffda7e', count = 22) {
  if (prefs.reduced) return
  let [x, y] = pt
  for (let i = 0; i < count; i++) {
    let a = Math.random() * Math.PI * 2,
      v = 18 + Math.random() * 58
    particles.push({
      x,
      y,
      dx: Math.cos(a) * v,
      dy: Math.sin(a) * v - 35,
      color: i % 4 ? color : '#fff8d2',
      r: Math.random() * 3 + 1,
      start: performance.now(),
    })
  }
  flares.push({ x, y, text, color, start: performance.now() })
  requestEffects()
}
function signalCity(tile) {
  cityPulse = null
  if (prefs.reduced || !tile || space) return
  const city = influence(world(), tile)
  if (city?.city.owner !== player().id) return
  cityPulse = { tile: city.i, start: performance.now(), lift: 0 }
  requestEffects()
}
function replayPoint(t) {
  return !space ? point(t) : space === 'orbit' ? systemPoint(view, t) : starPoint(t.id)
}
function onScreen(t) {
  const [x, y] = replayPoint(t)
  return x >= -12 && y >= -12 && x <= width + 12 && y <= height + 28
}
function replay(frames, done) {
  if (!frames?.length || prefs.reduced) return done()
  clearEffects()
  toast('')
  busy = true
  chosen = null
  tileOnly = false
  orders()
  // Quiet turns have no delay. Speed up crowded turns without overlapping
  // consecutive orders or grouping separate moves by the same unit.
  const speed = frames[0].kind === 'scout' ? 1 : Math.max(0.52, Math.min(1, 15 / frames.length))
  sequence = { frames, index: -1, speed, done }
  nextFrame(performance.now())
}
function finishReplay() {
  const done = sequence.done
  sequence = null
  busy = false
  fx.clearRect(0, 0, width, height)
  done()
}
function nextFrame(time) {
  const seq = sequence,
    prev = seq.frame
  const frame = (seq.frame = seq.frames[++seq.index])
  if (!frame) return finishReplay()
  seq.start = time
  seq.hit = false
  if (frame.kind === 'scout') {
    const [x, y] = point(frame.path[1])
    const dx = Math.min(width * 0.72, Math.max(width * 0.28, x)) - x
    const dy = Math.min(height * 0.71, Math.max(height * 0.34, y)) - y
    seq.pan = { x: view.x, y: view.y, dx, dy }
  }
  if (!prev || prev.owner !== frame.owner) drawHUD()
  draw()
  requestEffects()
}
function replayMark(target, progress, color, amount) {
  const [x, y] = replayPoint(target)
  fx.save()
  fx.globalAlpha = Math.min(1, 3 * (1 - progress))
  fx.beginPath()
  fx.arc(x, y, 7 + progress * 18, 0, 2 * Math.PI)
  fx.lineWidth = 2.5
  fx.strokeStyle = color
  fx.stroke()
  if (amount > 0) {
    fx.font = '800 16px system-ui'
    fx.textAlign = 'center'
    fx.strokeStyle = '#13223d'
    fx.lineWidth = 4
    fx.fillStyle = '#ff927d'
    const top = y - 24 - progress * 18
    fx.strokeText('−' + amount, x, top)
    fx.fillText('−' + amount, x, top)
  }
  fx.restore()
}
function animateReplay(time) {
  const seq = sequence,
    frame = seq.frame
  const progress = Math.max(0, (time - seq.start) / (frame.duration * seq.speed))
  const scout = frame.kind === 'scout'
  const slide = Math.min(1, progress / frame.impact)
  let dirty = false
  if (scout) {
    const { x, y, dx, dy } = seq.pan
    const ease = slide * slide * (3 - 2 * slide)
    if (dx || dy) {
      view.x = x + ease * dx
      view.y = y + ease * dy
      dirty = true
    }
  }
  if (progress >= 1) return nextFrame(time)
  const attack = ['attack', 'strike', 'duel', 'defense'].includes(frame.kind)
  if (!seq.hit && progress >= frame.impact) {
    seq.hit = true
    dirty = true
    if (attack) play('strike')
  }
  if (dirty) draw()
  if (frame.path) {
    paintRoute(frame, Math.min(0.99999, slide))
    return
  }
  const to = replayPoint(frame.to)
  if (frame.from && !seq.hit) {
    const from = replayPoint(frame.from)
    const x = from[0] + (to[0] - from[0]) * slide
    const y = from[1] + (to[1] - from[1]) * slide
    if (frame.ship) paintFlight(fx, state, view, frame.ship, x, y)
    else if (frame.u && !frame.ranged) {
      paintMover(
        fx,
        state,
        world(),
        view,
        frame.u,
        frame.from,
        frame.to,
        frame.advance ? slide : Math.sin(slide * Math.PI) * 0.34,
      )
    } else {
      fx.save()
      fx.beginPath()
      fx.moveTo(...from)
      fx.lineTo(x, y)
      fx.strokeStyle = attack ? '#ffba83' : '#8ef4ff'
      fx.lineWidth = 3
      fx.stroke()
      fx.restore()
    }
  }
  if (seq.hit) {
    const f = (progress - frame.impact) / (1 - frame.impact)
    const tint = attack ? '#ff8872' : frame.kind === 'heal' ? '#66ffd0' : '#ffe395'
    replayMark(frame.to, f, tint, frame.loss)
    if (frame.counter) replayMark(frame.from, f, tint, frame.counter)
  }
}

// Keep the map still between orders. Schedule frames only for action feedback.
function requestEffects() {
  if (effectPending || !(moveAnim || jumpAnim || particles.length || flares.length || sequence || cityPulse))
    return
  effectPending = true
  requestAnimationFrame(animate)
}
function paintRoute(order, progress) {
  const { u, path } = order
  const step = progress * (path.length - 1)
  const index = Math.floor(step)
  let facing = order.startFacing ?? u.facing
  for (let i = 0; i < index; i++) facing = heading(path[i], path[i + 1], facing)
  paintMover(fx, state, world(), view, u, path[index], path[index + 1], step - index, facing)
}
function animate(time) {
  effectPending = false
  fx.clearRect(0, 0, width, height)
  if (onTitle || !view) return
  if (sequence) animateReplay(time)
  if (cityPulse) {
    const f = Math.max(0, (time - cityPulse.start) / 310)
    if (f >= 1) cityPulse = null
    else cityPulse.lift = Math.sin(f * Math.PI) * (1 - f) * 10
    draw()
  }
  if (moveAnim) {
    let a = moveAnim,
      f = Math.max(0, (time - a.start) / a.duration)
    if (f < 1) {
      if (a.lunge) paintMover(fx, state, world(), view, a.u, a.from, a.to, Math.sin(f * Math.PI) * 0.35)
      else paintRoute(a, f)
    } else {
      moveAnim = null
      draw()
    }
  }
  if (jumpAnim) {
    let a = jumpAnim,
      f = (time - a.start) / a.duration
    if (f < 1) {
      let pos = (t) => [a.x + (a.u - a.x) * t, a.y + (a.v - a.y) * t]
      fx.beginPath()
      fx.moveTo(...pos(Math.max(0, f - 0.18)))
      fx.lineTo(...pos(f))
      fx.strokeStyle = a.color
      fx.lineWidth = 3
      fx.stroke()
      fx.beginPath()
      fx.arc(...pos(f), 5, 0, 7)
      fx.fillStyle = '#fffce4'
      fx.fill()
    } else {
      jumpAnim = null
      burst([a.u, a.v], '', a.color)
    }
  }
  particles = particles.filter((a) => {
    let f = (time - a.start) / 685
    if (f >= 1) return false
    fx.fillStyle = a.color
    fx.globalAlpha = 1 - Math.max(f, 0)
    fx.fillRect(a.x + f * a.dx, a.y + f * a.dy + 47 * f * f, a.r, a.r)
    return true
  })
  flares = flares.filter((a) => {
    let f = (time - a.start) / 1050
    if (f >= 1) return false
    fx.globalAlpha = Math.max(0, 1 - f * 1.9)
    fx.strokeStyle = a.color
    fx.lineWidth = 2
    fx.beginPath()
    fx.ellipse(a.x, a.y, 8 + Math.abs(f) * 64, 5 + Math.abs(f) * 33, 0, 0, 7)
    fx.stroke()
    fx.font = 'bold 17px system-ui'
    fx.textAlign = 'center'
    fx.globalAlpha = Math.min(1, (1 - f) * 3)
    fx.lineWidth = 4
    fx.strokeStyle = '#0f203d'
    fx.fillStyle = a.color
    fx.strokeText(a.text, a.x, a.y - 37 - 42 * f)
    fx.fillText(a.text, a.x, a.y - 37 - 42 * f)
    return true
  })
  fx.globalAlpha = 1
  requestEffects()
}
function beam(src, dst, color = '#8ef4ff', duration = 370) {
  if (!prefs.reduced)
    jumpAnim = { x: src[0], y: src[1], u: dst[0], v: dst[1], color, duration, start: performance.now() }
  requestEffects()
}
function activeUnits() {
  return world().units.filter(
    (u) =>
      !u.owner &&
      !u.frozen &&
      (awaitingMove(player(), u) ||
        (!u.acted &&
          ((u.boat === 'raft' &&
            u.type !== 'spy' &&
            Object.values(boats).some(
              (b) =>
                b.tech &&
                (has(player(), b.tech) || statusOf(player(), techById[b.tech]) === 'ready') &&
                b.cost <= player().gold,
            )) ||
            targets(world(), player(), u).length ||
            spyTargets(world(), player(), u).length))),
  )
}
function drawHUD() {
  if (sequence) {
    const { owner, kind } = sequence.frame
    const active = state.players[owner],
      f = faction(active)
    const status = kind === 'scout' ? 'Scouting' : owner ? 'Rival turn' : 'Defenses'
    hud.innerHTML = `<div class="top split">
      <div class="pill line brand"><span class="crest" style="--cl:${f.color};--dk:${f.dark}">${avatar(active.tribe, kind === 'scout' ? 'scout' : 'guard', owner)}</span>
      <span><b>${f.name}</b><span class="over" style="color:${f.color}">${status}</span></span></div>
      ${cmd('skip', 'next', 'Skip animation')}</div>`
    faces(hud)
    return
  }
  let w = world(),
    p = player(),
    f = faction(p),
    g = income(state, p),
    st = state.stars[star],
    orbit = space === 'orbit'
  let ready = treeFor(p).some((t) => statusOf(p, t, g.count) === 'ready')
  let unread = state.events.some((e) => e.turn > readTurn)
  let nav = (a, k, name, dot = false) => btn(a, icon(k, 30) + name + (dot ? '<i class="pip"></i>' : ''))
  const card = orbit
    ? systemControls(state, star, ship, planetId, contactId, btn, gold, siteId)
    : space
      ? ''
      : infoCard()
  const readyFleets = state.fleets.filter((f) => f.owner === p.id && !f.spent)
  const allMoved =
    !busy &&
    !readyFleets.some((f) => !f.moved) &&
    !state.worlds.some((planet) =>
      planet.units.some(
        (u) => awaitingMove(p, u) || (u.followUp === 'chain' && targets(planet, p, u).length),
      ),
    )
  const navBar = `<div class="dock">
      ${nav('tech', 'research', 'Research', ready)}
      ${nav('empire', 'empire', 'Empire', unread)}
      ${
        space
          ? nav('surface', 'planet', 'Surface')
          : state.size === 'hearth'
            ? nav('space', 'galaxy', 'Galaxy')
            : nav('system', 'galaxy', 'System')
      }
    </div>
    <div class="end line">
      ${space === true && readyFleets.length ? btn('fleetNext', icon('fleet', 25) + 'Fleets', 'hudbtn', false, 'Select next fleet') : ''}
      ${btn('end', icon('arrow', 30), 'round finish' + (allMoved ? ' yellow' : ''), busy, 'End turn')}
    </div>`
  const layer = orbit
    ? btn('space', icon('galaxy', 28) + '<span class="label">Galaxy</span>', 'pill place', false, 'Galaxy')
    : space
      ? btn(
          'surface',
          icon('galaxy', 28) + '<span class="label">Star chart</span>',
          'pill place',
          false,
          'Return to surface',
        )
      : btn(
          'worlds',
          icon('planet', 28) +
            '<span class="label">' +
            w.name +
            '</span><span class="arrow">' +
            icon('down', 15) +
            '</span>',
          'pill place',
          false,
          'Worlds and travel',
        )
  hud.innerHTML = `<div class="top split" ${orbit ? 'role="group" aria-label="Star system" aria-description="' + st.name + (st.kind === 'blackhole' ? ' · Black hole' : '') + '"' : ''}>
    <div class="line">
      ${btn('tribe', `<span class="crest" style="--cl:${f.color};--dk:${f.dark}">${avatar(p.tribe)}</span><span class="label"><b>${f.name}</b><span class="over" style="color:${f.color}">${ages[p.age]} age</span></span>`, 'pill brand', false, 'Your civilization')}
      <div class="pill line stats">
      ${btn('economy', icon('gold', 27) + p.gold + '<small>+' + g.gold + '</small>', 'flat stat', false, 'Crowns and income')}
      </div>
    </div>
    <div class="line">
      ${layer}
      ${cmd('menu', 'menu', 'Game menu')}
    </div></div>
    ${card || navBar}
    ${space === true && showSide ? systemPanel() : ''}`
  faces(hud)
  hud.querySelectorAll('.tileFace').forEach((el) => tilePortrait(el.getContext('2d'), state, w, selected()))
}
function earlyTip() {
  const w = world()
  if (!prefs.hints || state.turn > 5 || worldId !== 0) return ''
  if (
    state.turn === 1 &&
    state.size !== 'hearth' &&
    has(player(), 'orbit') &&
    !state.fleets.some((f) => !f.owner)
  )
    return '<small>Open System and tap your planet to launch a fleet.</small>'
  const towns = cities(w, 0)
  if (towns.some((t) => t.city.level > 1)) return '<small>Spend crowns on research.</small>'
  if (towns.length > 1) return '<small>Harvest fruit inside your border to grow a city.</small>'
  return w.tiles.some((t) => t.seen && t.site === 'village')
    ? '<small>Move onto the cottages. Choose Capture next turn.</small>'
    : '<small>Select your warrior, then a glowing dot.</small>'
}
function infoCard() {
  const t = selected(),
    w = world(),
    p = player()
  if (landing || bombing)
    return `<div class="orders split"><h3>${bombing ? 'Orbital strike' : 'Land troops'} · ${w.name}</h3>${btn('cancelDrop', 'Cancel')}</div>`
  if (!t?.seen) return ''
  const occupant = visibleUnitAt(w, p, t)
  const u = !tileOnly && occupant,
    c = t.city
  const holder = influence(w, t),
    own = holder?.city.owner === p.id
  let title = '',
    detail = '',
    picture = '',
    actions = '',
    tag = ''
  const power = () => {
    const f = faction(p)
    return btn(
      'ability',
      icon('spark', 16) + f.power + (p.power ? ' · ' + p.power : ''),
      'mint',
      !!p.power,
      f.effect,
    )
  }
  if (u) {
    const pl = state.players[u.owner],
      f = faction(pl)
    picture = avatar(pl.tribe, u.boat || u.type, pl.id)
    title = unitName(u) + (u.rank ? ' ' + u.rank + '★' : '')
    tag = f.name
    const stat = (k, label, n) =>
      `<span title="${label}" aria-label="${label} ${n}">${icon(k, 15)}${n}</span>`
    const stats = [
      stat('heart', 'Health', u.hp + '/' + u.max),
      stat('attack', 'Attack', attackValue(pl, u)),
      stat('shield', 'Defense', defenseValue(pl, u, t)),
      stat('aim', 'Range', range(u)),
      stat('steps', 'Movement', mobile(pl, u)),
    ]
    detail = `<div class="unitStats">${stats.join('')}</div>`
    if (u.frozen) tag = 'Frozen'
    if (!u.owner) {
      if (u.followUp === 'retreat') tag = 'Move again'
      else if (u.followUp === 'chain' && view.victims.size) tag = 'Strike again'
      else if (u.acted) tag = 'Orders complete'
      else if (u.moved && !u.frozen) tag = view.victims.size ? 'Can attack' : 'Moved'
      if ((!u.acted || u.followUp) && !u.frozen) {
        if (atRuin(t, u)) {
          const ready = canExplore(w, p, u)
          actions += btn(
            'explore',
            icon('aim', 16) + (ready ? 'Explore' : 'Explore next turn'),
            'yellow',
            !ready,
          )
        }
        if (occupation(t, u, p)) {
          const ready = canCapture(w, p, u)
          actions += btn(
            'capture',
            icon('flag', 16) + (ready ? 'Capture ' + (c?.name || 'village') : 'Capture next turn'),
            'yellow',
            !ready,
          )
        }
        if (u.boat === 'raft' && u.type !== 'spy')
          actions += btn('refit', icon('sail', 17) + 'Upgrade raft', 'yellow')
        if (u.type === 'spy' && !u.boat) {
          tag = u.exposed ? 'Exposed' : 'Undercover'
          if (view.victims.size)
            detail =
              '<div class="tileStats">Tap a red city to sacrifice this spy, steal crowns and raise dissidents.</div>'
        }
        if (!u.moved || u.followUp || view.victims.size || actions)
          actions += btn('rest', icon(u.moved ? 'check' : 'heart', 16) + (u.moved ? 'Wait' : 'Rest'))
      }
      if (!p.power) actions += power()
    }
    if (u.boat) title += ' · ' + troops[u.type][0]
  } else {
    picture = '<canvas class="face tileFace" width="128" height="132"></canvas>'
    if (c) {
      title = c.name
      tag = (c.home ? icon('crown', 14) : '') + ' Level ' + c.level
      if (!c.owner) {
        detail = `<div class="cityMeter"><div class="progress">${Array.from({ length: capacity(c) }, (_, j) => '<i class="' + (j < c.pop ? 'full' : '') + '"></i>').join('')}</div>${c.pop}/${capacity(c)}</div>`
        if (c.deficit) detail += '<small>Restore ' + c.deficit + ' population to resume growth</small>'
        if (c.offline) tag = 'Offline'
        if (!occupant) actions += btn('train', icon('shield', 17) + 'Recruit', 'yellow', !!c.offline)
        actions += btn('town', icon('castle', 16) + 'Develop')
        if (!p.power) actions += power()
        if (state.size !== 'hearth') {
          if (has(p, 'orbit'))
            actions += btn(
              'launch:' + w.star + ':' + w.id,
              'Launch ' + gold(fleetPrice(p, state, w.star)),
              'cyan',
              !!c.offline || p.gold < fleetPrice(p, state, w.star),
            )
          if (has(p, 'orbit') || c.sentries || c.lances)
            actions += btn('defense:' + t.i + ':' + w.id, icon('shield', 15) + 'Orbital defenses')
        }
      } else {
        tag = faction(state.players[c.owner]).name + ' · ' + c.level
        actions += btn('empire:rivals', atPeace(p, c.owner) ? 'At peace' : 'Diplomacy')
        if (!atPeace(p, c.owner) && has(p, 'cyber'))
          actions += btn('remoteOps:' + w.id + ':' + t.i, icon('hack', 16) + 'Cyber Warfare', 'cyan')
      }
    } else {
      const terrain = {
        water: 'Ocean',
        ice: 'Frozen sea',
        peak: 'Mountain',
        forest: 'Forest',
        plain: 'Meadow',
        bridge: 'Bridge',
      }[t.type]
      title =
        resources[t.res] || workName(t) || { village: 'Village', ruin: 'Ancient vault' }[t.site] || terrain
      const area = holder?.seen ? holder.city.name : 'Wilderness'
      let notes = title === terrain ? [area] : [terrain, area]
      if (t.site === 'ruin') notes = ['Unexplored']
      if (t.site === 'village') notes = ['Unclaimed']
      if (t.work) {
        const home = w.tiles[t.parent],
          owner = state.players[home.city.owner]
        const amount = home.seen && !home.city.offline ? workGold(owner, t.work, w, t) : 0
        const level = home.seen && workLevel(w, t)
        notes = [home.seen ? home.city.name : area, amount ? gold('+' + amount) + ' / turn' : '']
        if (owner.id === p.id && t.grant) notes.push('+' + t.grant + ' pop')
        if (level) tag = 'Level ' + level
        if (t.work === 'temple') {
          notes.push(templePoints(t) + ' pts')
          if (level < templeCap) notes.push('+100 in ' + (templeSteps - t.templeTurns) + ' turns')
        }
        if (t.work === 'port' && own) notes.push('Embark here')
      }
      if (cultureOf(p)) {
        for (const a of nativeOptions(state, w, p, t)) {
          actions += btn(
            'native:' + a.key,
            icon('spark', 15) + a.name + (a.cost ? ' ' + gold(a.cost) : ''),
            'mint',
            !!a.blocked,
            a.blocked || a.desc,
          )
        }
      }
      if (own && workFits(t, 'gather')) {
        notes = [area, '+' + (p.tribe % 10 === 5 ? 2 : 1) + ' population']
        actions += btn(
          'work:gather',
          'Harvest ' + gold(harvestPrice(p)),
          'yellow',
          !canDevelop(w, p, t, 'gather', holder),
        )
      } else if (own) {
        for (const [id, b] of Object.entries(works)) {
          if (!fitsHere(w, p, t, id)) continue
          const pop = workPopulation(w, t, id, p.id),
            cash = workGold(p, id, w, t)
          const yieldText =
            id === 'temple'
              ? ' · +100 pts'
              : (pop ? ' · +' + pop + ' pop' : '') + (cash ? ' · +' + cash + '/turn' : '')
          if (has(p, b[2]))
            actions += btn(
              'work:' + id,
              icon(b[6], 16) + workName(t, id) + yieldText + ' ' + gold(workPrice(p, id)),
              ['farm', 'mine', 'camp'].includes(id) ? 'yellow' : '',
              !canDevelop(w, p, t, id, holder),
            )
          else if (id !== 'temple' || !actions)
            actions += btn('tech:' + b[2], icon('lock', 14) + techById[b[2]].name)
        }
        for (const [key, [name, cost, , glyph]] of Object.entries(landscape)) {
          if (canShape(p, t, holder, key))
            actions += btn('shape:' + key, icon(glyph, 15) + name + ' ' + gold(cost), '', p.gold < cost)
        }
      }
      if (bridgeSpan(w, p, t, holder))
        actions += btn(
          'bridge',
          icon('route', 16) + 'Bridge ' + gold(bridgePrice),
          'cyan',
          p.gold < bridgePrice,
        )
      if (canDemolish(w, p, t))
        actions += btn('demolish', 'Remove ' + (t.work ? workName(t) : t.bridge ? 'bridge' : 'road'), '')
      if (t.road) notes.push(own || !holder ? 'Road · 2× movement' : 'Enemy road')
      else if (roadSite(w, p, t, holder)) {
        actions += btn(
          'road',
          icon('route', 16) + 'Road ' + gold(roadPrice),
          'cyan',
          p.gold < roadPrice,
          'Build a road for ' + roadPrice + ' crowns. Double movement between roads and cities.',
        )
      }
      detail = '<div class="tileStats">' + notes.filter(Boolean).join(' · ') + '</div>'
    }
  }
  return `<section class="orders ${u ? 'unitCard' : 'tileCard'}" aria-label="${u ? 'Unit' : 'Tile'}">
    <div class="headerInfo">${picture}<div class="grow">
      <div class="cardTitle"><h2>${title}</h2>${tag ? '<small>' + tag + '</small>' : ''}</div>
      ${detail}
    </div>${cmd('deselect', 'down', 'Deselect', 'round fold')}</div>
    ${actions ? '<div class="row">' + actions + '</div>' : ''}
  </section>`
}
function systemPanel() {
  let a = state.stars[star],
    p = player(),
    f = fleet(),
    here = fleetAt(state, star),
    friendly = here.filter((v) => !v.owner),
    enemies = here.filter((v) => v.owner),
    ready = f && !f.spent && !f.moved
  let home = a.worlds.some((i) => cities(state.worlds[i], 0).length)
  let status = starOwner(state, a)
  let label = !a.known
    ? 'Uncharted'
    : a.kind === 'blackhole'
      ? 'Black hole'
      : status === -1
        ? 'Unsettled'
        : status === -2
          ? 'Contested'
          : faction(state.players[status]).name + ' territory'
  let travel = ''
  if (f && f.star !== star) {
    let valid = state.stars[f.star].links.includes(star) || has(p, 'warp')
    travel = btn(
      'jump',
      icon('rocket', 17) +
        (!ready ? 'Fleet resting' : valid ? 'Jump from ' + state.stars[f.star].name : 'No direct route'),
      'yellow',
      !ready || !valid,
    )
  } else if (f)
    travel = `<p>${f.spent ? 'Fleet resting. End the turn to issue orders.' : enemies.length ? 'Enter the system to intercept enemy fleets.' : 'Select a linked star to jump.'}</p>`
  let worlds = a.known
    ? a.worlds
        .map((i) => {
          let w = state.worlds[i],
            c = w.tiles.filter((t) => t.city && t.seen),
            owned = c.filter((t) => !t.city.owner).length,
            owner = w.tiles.every((t) => t.seen) ? controlled(w) : null
          let detail =
            owner === null
              ? 'Partly explored'
              : owner === -2
                ? 'Contested'
                : owner === -1
                  ? 'Uninhabited'
                  : faction(state.players[owner]).name
          let surveyed = w.tiles.some((t) => t.seen)
          return `<div class="card col"><div class="line">${icon('planet', 24)}<div class="grow"><h3>${w.name}</h3><small>${surveyed ? w.diameter + '×' + w.diameter + ' · ' + detail + ' · ' + (owner === null ? c.length + ' known cities' : owned + '/' + c.length + ' cities') : 'Needs orbital survey'}</small></div></div><div class="row">${btn('visit:' + i, 'View', '', !surveyed)}</div></div>`
        })
        .join('')
    : '<p>Send a fleet here to reveal the star’s worlds and civilizations.</p>'
  return `<div class="side col"><div class="split"><div><div class="over">${label}</div><h2>${a.known ? a.name : 'Unknown star'}</h2></div>${cmd('hideSide', 'close', 'Close', 'flat sq')}</div>
    ${state.size === 'hearth' ? '<p>This campaign ends when you control your homeworld.</p>' : !has(p, 'orbit') ? btn('tech:orbit', 'Research Spaceflight', 'cyan') : home ? btn('launch:' + a.id, icon('fleet', 18) + 'Launch fleet ' + gold(fleetPrice(p, state, a.id)), 'mint', p.gold < fleetPrice(p, state, a.id)) : ''}
    ${travel}
    ${state.size !== 'hearth' && a.known ? btn('system', icon('planet', 19) + ' Enter system', 'yellow') : ''}
    ${a.known && enemies.length ? '<div class="over warn">' + enemies.length + ' hostile fleet' + (enemies.length === 1 ? '' : 's') + '</div>' : ''}
    ${worlds}
    ${friendly.length ? '<div class="over">Your fleets</div>' : ''}
    ${friendly.map((v) => btn('fleet:' + v.id, icon('fleet', 17) + 'Fleet ' + v.id + ' · ' + v.hp + ' HP · ' + shipPower(p) + ' ATK' + (v.spent ? ' · Resting' : ''), v.id === ship ? 'active' : '')).join('')}
    ${a.known && !friendly.length ? enemies.map((v) => '<small>' + faction(state.players[v.owner]).name + ' · ' + v.hp + ' HP</small>').join('') : ''}
    </div>`
}
const closeBtn = () => cmd('close', 'close', 'Close', 'sq')
function modal(id, sub, title, content, footer = '', style = '', tabs = '') {
  page = id
  hud.inert = true
  toast('')
  popup.innerHTML = `<div class="modal ${style}" role="dialog" aria-modal="true" aria-label="${title}"><header class="split"><div><div class="over gold">${sub}</div><h2>${title}</h2></div>${['result', 'reward'].includes(id) ? '' : closeBtn()}</header>${tabs}<div class="scroll">${content}</div>${footer ? '<footer class="split">' + footer + '</footer>' : ''}</div>`
  faces(popup)
}
function close() {
  hud.inert = false
  page = ''
  popup.replaceChildren()
}

function home() {
  onTitle = true
  draft = null
  pointers.clear()
  clearEffects()
  close()
  toast('')
  view = null
  const current = state && !state.outcome
  hud.innerHTML = `<section class="home" aria-label="Main menu">
    <div class="start">
      <h1>Eonwake</h1>
      <div class="flourish">${icon('spark', 22)}</div>
      <div class="startActions col">
        ${current ? btn('continue', avatar(player().tribe) + `<span class="grow">Continue<small>${faction(player()).name} · ${settings[state.size].name} · Turn ${state.turn}</small></span>` + icon('arrow', 23), 'resume yellow') : ''}
        ${state?.outcome ? btn('continue', icon('empire', 24) + 'Last result · Turn ' + state.turn) : ''}
        ${btn('new', icon('flag', 23) + 'New game', current ? 'begin' : 'begin yellow')}
        <div class="pair">${btn('help', icon('book', 18) + 'Field guide') + btn('options', icon('gear', 18) + 'Settings')}</div>
      </div>
      <small class="gameVersion">v__GAME_VERSION__</small>
    </div>
  </section>`
  faces(hud)
  resize()
  window.applyGameUpdate?.()
}
function resume() {
  if (!state) return
  onTitle = false
  close()
  toast('')
  fit()
  if (state.outcome) outcome()
  else if (state.rewards.length) rewardPanel()
}
function options() {
  const tog = (k, label) =>
    btn('toggle:' + k, label + ' · ' + (prefs[k] ? 'On' : 'Off'), prefs[k] ? 'active' : '')
  return `<div class="over">Audio</div><div class="choice">${tog('effects', 'Sound effects')}${tog('music', 'Music')}</div>
    <div class="over">Display</div><div class="choice">${tog('reduced', 'Reduced motion')}${tog('hints', 'Early hints')}</div>`
}
function preferences() {
  modal(
    'options',
    'Eonwake',
    'Settings',
    `<div class="col">${options()}</div>`,
    btn('close', 'Done', 'yellow'),
  )
}
function menu() {
  modal(
    'menu',
    'Eonwake  /  ' + settings[state.size].name,
    'Campaign menu',
    `<div class="col">
    <div class="split card"><div><h3>${faction(player()).name} · Turn ${state.turn}</h3><small>${world().name} · ${world().diameter}×${world().diameter} · ${forms[world().form]} · ${['Relaxed', 'Standard', 'Expert'][state.difficulty]} · Autosave</small></div>${btn('close', 'Resume', 'yellow')}</div>
    ${btn('home', icon('left') + 'Main menu') + btn('new', icon('flag') + 'New game') + btn('help', icon('book') + 'Field guide')}
    <div class="line mapTools">${btn('undo', 'Undo last order', '', !undoStack.length) + btn('fit', 'Center map') + (!space ? btn('plan', plan ? 'Show terrain' : 'Show territory') : '')}</div>
    ${earlyTip()}
    ${options()}<small>Seed ${state.seed}</small></div>`,
  )
}
function fieldGuide() {
  modal(
    'help',
    'Eonwake',
    'Field guide',
    `<div class="col">
    <h3>${icon('flag', 17)} Win the campaign</h3><p>${onTitle ? 'Control every inhabited planet. Empty systems and black holes are optional.' : state.size === 'hearth' ? 'Capture every rival city on Asterra.' : 'Capture all rival cities. Empty planets, uninhabited systems and black holes are optional.'} Losing your last city ends the game.</p>
    <h3>Take your first turn</h3><p>You start with one warrior on your capital. You own the surrounding 3×3 area and can see one tile beyond its border. Select your warrior, then a glowing dot to explore. Look for cottages to find villages. Move onto a ruin and choose Explore on your next turn. It costs your unit’s turn. Discover a scout expedition, a Swordsman, crowns or a technology. Move your warrior off the capital to recruit another unit. New units act next turn.</p>
    <h3>On the map</h3><p>Ready units have a pale outline. Moved units turn gray. Tap a unit again to see the tile beneath it. Tap empty ground or the down arrow to close. The turn arrow turns gold once all your units and fleets have moved or waited. You can end early.</p>
    <h3>Move and fight</h3><p>Research Riding to build roads on your land or neutral ground for 2 crowns per tile. Moving between connected roads and cities costs half a step outside enemy territory. Mountains, flying units and Scout ships reveal two rings. Most units see one. Hold a red target to preview damage to both units. A skull means defeat. Release to cancel or tap to attack. Most units can move and attack. Survivors can counterattack in range. A shield marks extra defense.</p>
    <h3>Close combat</h3><p>Melee attackers advance into a defeated enemy’s tile when they can enter it. Horsemen can move once more after attacking. Knights can keep hitting adjacent enemies until one survives. Siege units and Battleships have to stay still to fire. Guards stop cavalry. Cavalry hunts archers and siege units. Archers beat line troops, who in turn break guards. Units that stay still recover health. Every two kills promotes a veteran.</p>
    <p>Move a ground unit onto a village or enemy city. On your next turn, select the unit and choose Capture. This takes its entire turn. Moving away ends the occupation. Defend occupied cities before ending your turn. Mountains stop movement after entry. Research Mining for mountains.</p>
    <h3>Cross the ocean</h3><p>Research Sailing, harvest any fish, then build a Harbor on water in your territory. Step onto your active Harbor to board an unarmed raft. Upgrade it to a ranged Scout ship, melee Rammer or armored Battleship after researching the corresponding hull. Scouts outrange Rammers, Rammers break Battleships, and Battleships outrange Scouts. Landing trades the ship for its original passenger.</p>
    <h3>Diplomacy</h3><p>Open Empire → Rivals to make peace with a known tribe or end a treaty. You can change each treaty once per turn. Embassies earn two crowns per turn, doubled during peace.</p>
    <h3>Espionage</h3><p>Move a Spy beside a rival city and tap the city to raid it. The spy is lost. Take up to 18 crowns and raise up to two dissidents who act next turn. Only ending a move on a spy’s tile reveals it. Cyber Warfare lets you choose sabotage, theft or an uprising remotely from Empire or a discovered rival city. Encryption blocks remote missions. You can still send a spy.</p>
    <h3>Build an economy</h3><p>Usable resources glow even while you save up crowns. Harvest fruit, fish or wildlife. Research Mining to build mines on mountains with Crystal deposits. Farm wheat and log forests. Place windmills by farms, sawmills by lumber mills, and forges by mines. Markets earn a crown per adjacent processing level. Temples gain 100 points every three turns up to level five. Growth raises income. Pick a bonus each time a city grows. Choose income or scouting at level 2, five crowns or city walls at level 3, and a second ring or three population at level 4. From level 5 on, take a Garden for income and 250 points or summon a Giant. Starred lineages have a unique guardian instead. Crowns pay for research, construction, troops and fleets. Tap the crown counter to review income.</p>
    <h3>Lineage powers</h3><p>Tap one of your units or cities and choose the sparkling action. Each civilization combines a special power with a permanent tradition. Starred lineages have a separate research branch. Select resources and terrain for their special actions.</p>
    <h3>Reach the stars</h3><p>In multi-world campaigns, research Spaceflight and launch at a city. Zoom out or press O for System. Zoom out again or press G for Galaxy. Select a ready fleet and a linked star to jump. Launches and jumps spend a turn.</p>
    <p>Tap a planet to launch a fleet. Tap a ship, then a lit point to fly. Tap an enemy ship to attack. Ships can attack from two links away. Adjacent enemies return fire and block landings. Gold dots show loaded ships. Enter a planet’s ring and land a single cohort, or strike a surface target. Reload in friendly orbit. Star gates allow reloading anywhere.</p>
    <p>Install drones in a city to automatically hit orbiting ships. Sky lances let you target ships up to one link past the ring. Capturing the city transfers its defenses.</p>
    <h3>System sites</h3><p>Build a solar array for one extra flight link, a gate bastion to hit incoming fleets for 8 damage or a mine for 3 crowns per turn. A fleet in orbit can mine an uninhabited planet until settlement. Tap an enemy station and choose Approach to bring a ship close enough to capture it.</p>
    <p>Strip mine within one link of an asteroid for 10 hull repairs and 8 off the next local launch. Reach a megastructure and spend the next turn salvaging it for 24 crowns. Black holes are transit systems with no landing sites.</p>
    <h3>Research</h3><p>Drag to explore the whole web. Tap an age to jump to it. Gold dots mark ages where you can learn something now. Select a locked discovery and follow its requirements to earlier ages. Some tribes have a separate path marked with a star.</p>
    <h3>Read the map</h3><p>Ground color and forests reflect each founding tribe. The thick outline marks current territory. Open the campaign menu to highlight territory, center the map or undo an order.</p>
    <h3>Controls</h3><p>Drag to pan. Pinch or scroll to zoom. Undo is available until you end the turn. On a keyboard use N for the next unit, R for research, G for the star chart and Return to end your turn.</p>
    </div>`,
    btn('close', onTitle ? 'Main menu' : 'Back to game', 'yellow'),
  )
}
function civilization(f) {
  const path = cultureOf({ tribe: f.id })
  const elite = path?.elite || 'colossus'
  const research = path ? '★ ' + path.name + ' · ' : ''
  return `<section class="card dossier" style="--accent:${f.color}">
    <div class="line">
      ${avatar(f.id)}
      <div class="grow"><small class="over">${f.kind} · ${f.tradition}</small><h2>${f.name}</h2><small>${research}Starts with ${techById[f.tech].name}</small></div>
      <div class="guardian">${avatar(f.id, elite)}<small>Lv 5 · ${troops[elite][0]}</small></div>
    </div>
    <div class="traits">
      <p><b>${f.power}</b> · ${f.effect}${path ? ' ' + f.bonus : ''}</p>
      <p><b>${path?.title || f.tradition}</b> · ${path?.bio || f.bonus}</p>
    </div>
  </section>`
}

function gameModes() {
  const modes = {
    hearth: ['planet', '1 planet', 'Capture every city on your homeworld.', '2–16 tribes'],
    cluster: [
      'rocket',
      '12 planets',
      'Expand across six systems and capture all rival cities.',
      '16–24 tribes',
    ],
    galaxy: ['galaxy', '64 planets', 'Explore 32 systems and rule every inhabited world.', '100 tribes'],
  }
  modal(
    'mode',
    'New game  /  1 of 3',
    'Choose a game mode',
    '<div class="modes">' +
      Object.entries(modes)
        .map(([k, [symbol, count, desc, tribes]]) =>
          btn(
            'mode:' + k,
            `<span class="planet-art">${icon(symbol, 60)}</span><span><b>${settings[k].name}</b>
        <small>${count} · ${tribes}</small><span class="mode-desc">${desc}</span></span>${icon('right', 19)}`,
            'mode ' + k,
          ),
        )
        .join('') +
      '</div>',
    btn('close', icon('left', 16) + 'Back'),
    'medium',
  )
}
function picker() {
  let f = tribes[draft.tribe]
  const list = tribes.filter((a) => a.f === f.f)
  const columns = (label, rows) =>
    `<div class="over">${label}</div><div class="tribes">${rows.join('')}</div>`
  modal(
    'picker',
    settings[draft.size].name + '  /  2 of 3',
    'Choose your tribe',
    `<div class="col">
    ${columns(
      'Lineage · ★ Unique research',
      families.map((a, i) =>
        btn(
          'family:' + i,
          avatar(i * 10) + a.name + (cultureOf({ tribe: i * 10 }) ? ' ★' : ''),
          'lineage' + (i === f.f ? ' active' : ''),
        ),
      ),
    )}
    ${civilization(f)}
    ${columns(
      f.kind + ' tribes',
      list.map((a) =>
        btn(
          'pick:' + a.id,
          avatar(a.id) + `<span>${a.name}<small>${a.tradition}</small></span>`,
          'variant' + (a.id === f.id ? ' active' : ''),
        ),
      ),
    )}
    </div>`,
    btn('modes', icon('left', 16) + 'Back') +
      btn('picked', 'Play as ' + f.name + icon('arrow', 17), 'yellow'),
    'medium tribePicker',
  )
}
const sizeLabels = ['Tiny', 'Small', 'Medium', 'Large', 'XLarge', 'Massive']
function mapSummary() {
  return `${draft.diameter}×${draft.diameter} · ${draft.diameter ** 2} squares`
}
function rivalSummary() {
  return campaignPopulation(draft.size, draft.locals) + ' tribes total'
}
// Scroll only this strip, never the dialog or its other settings.
function revealChoice(row) {
  const selected = row.querySelector('.active')
  if (!selected) return
  const left = selected.offsetLeft,
    right = left + selected.offsetWidth
  if (left < row.scrollLeft) row.scrollLeft = left
  else if (right > row.scrollLeft + row.clientWidth) row.scrollLeft = right - row.clientWidth
}
function newPanel() {
  const choices = (key, label, entries, summary = '') =>
    `<div class="over">${label}${summary ? ' · <span data-summary="' + key + '">' + summary + '</span>' : ''}</div>
     <div class="choice" role="group" aria-label="${label}" data-choice="${key}">${entries
       .map(([value, text]) => {
         const active = draft[key] === value
         return `<button type="button" data-a="set:${key}:${value}" aria-pressed="${active}" class="${active ? 'active' : ''}">${text}</button>`
       })
       .join('')}</div>`
  const f = tribes[draft.tribe]
  modal(
    'new',
    settings[draft.size].name + '  /  3 of 3',
    'Set up your world',
    `<div class="col">
      <div class="line">${avatar(f.id)}<div class="grow"><h3 style="color:${f.color}">${f.name}</h3><small>${f.kind} · ${f.tradition}</small></div>${btn('picker', 'Change tribe')}</div>
      ${choices('difficulty', 'Difficulty', [
        [0, 'Relaxed'],
        [1, 'Standard'],
        [2, 'Expert'],
      ])}
      ${choices('era', 'Starting era', [
        ['dawn', 'Dawn age'],
        ['orbit', 'Spaceflight'],
      ])}
      ${choices(
        'diameter',
        'Homeworld',
        diameters.map((n, i) => [n, sizeLabels[i]]),
        mapSummary(),
      )}
      ${choices(
        'locals',
        draft.size === 'hearth' ? 'Rivals' : 'Local rivals',
        Array.from({ length: maxRivals }, (_, i) => [i + 2, i + 1]),
        rivalSummary(),
      )}
      ${choices('land', 'Geography', Object.entries(forms))}
    </div>`,
    btn('picker', icon('left', 16) + 'Back') + btn('start', 'Start game ' + icon('arrow', 18), 'yellow'),
    'medium worldSetup',
  )
  popup.querySelectorAll('.worldSetup .choice').forEach(revealChoice)
}
function selectWorldOption(key, value) {
  draft[key] = ['difficulty', 'locals', 'diameter'].includes(key) ? Number(value) : value
  // Updating just the pressed state preserves focus, momentum and both scroll axes.
  for (const row of popup.querySelectorAll(`[data-choice="${key}"]`)) {
    for (const button of row.querySelectorAll('button')) {
      const active = button.dataset.a === 'set:' + key + ':' + value
      button.classList.toggle('active', active)
      button.setAttribute('aria-pressed', String(active))
    }
    revealChoice(row)
  }
  if (key === 'diameter') popup.querySelector('[data-summary="diameter"]').textContent = mapSummary()
  if (key === 'locals') popup.querySelector('[data-summary="locals"]').textContent = rivalSummary()
}
function beginCampaign() {
  if (!draft) return
  state = newGame({ ...draft, seed: Math.floor(Math.random() * 1e7) })
  draft = null
  onTitle = false
  undoStack = []
  readTurn = 0
  activeTech = 'writing'
  lastUnit = 0
  plan = false
  visit(0)
  play('age')
  toast(faction(player()).name + '  ·  ' + settings[state.size].name)
  save()
}
function setupAction(a, arg, more) {
  const previous = page
  switch (a) {
    case 'home':
      home()
      break
    case 'continue':
      resume()
      break
    case 'options':
      preferences()
      break
    case 'help':
      fieldGuide()
      break
    case 'toggle':
      prefs[arg] = !prefs[arg]
      configure(prefs)
      document.body.classList.toggle('reduce', prefs.reduced)
      save()
      if (onTitle) preferences()
      else menu()
      break
    case 'close':
      if (!onTitle && state.outcome && previous !== 'replace') home()
      else if (previous === 'replace') newPanel()
      else if (previous === 'mode' || previous === 'picker' || previous === 'new') {
        draft = null
        close()
      } else close()
      break
    case 'new':
      draft = state
        ? {
            diameter: state.diameter,
            land: state.land,
            locals: state.locals,
            size: state.size,
            tribe: player().tribe,
            era: state.era,
            difficulty: state.difficulty,
          }
        : { diameter: 16, land: 'mixed', locals: 4, size: 'hearth', tribe: 0, era: 'dawn', difficulty: 1 }
      gameModes()
      break
    case 'modes':
      gameModes()
      break
    case 'mode':
      draft.size = arg
      picker()
      break
    case 'picker':
      picker()
      break
    case 'picked':
      newPanel()
      break
    case 'set':
      if (previous === 'new') selectWorldOption(arg, more)
      break
    case 'family':
    case 'pick': {
      const scroll = popup.querySelector('.scroll').scrollTop
      draft.tribe = a === 'family' ? Number(arg) * 10 + (draft.tribe % 10) : Number(arg)
      picker()
      popup.querySelector('.scroll').scrollTop = scroll
      break
    }
    case 'start':
      if (previous !== 'new') break
      if (state && !state.outcome)
        modal(
          'replace',
          'One save slot',
          'Replace saved game?',
          `<p>Starting as ${tribes[draft.tribe].name} will replace your ${faction(player()).name} campaign on turn ${state.turn}.</p>`,
          btn('close', 'Go back') + btn('replace', 'Replace and start', 'yellow'),
        )
      else beginCampaign()
      break
    case 'replace':
      if (previous === 'replace') beginCampaign()
      break
    default:
      return false
  }
  return true
}

function rewardPanel() {
  const { world: wid, tile, level } = state.rewards[0],
    w = state.worlds[wid],
    t = w.tiles[tile]
  modal(
    'reward',
    w.name + '  /  Level ' + level,
    t.city.name + ' grew!',
    `<div class="col"><p>Choose one reward for your city.</p><div class="prizes">${bonusChoices(level)
      .map((k) => {
        const [name, description, symbol] = rewardInfo(player(), k),
          reason = rewardBlock(w, t, player(), k)
        const art =
          k === 'colossus'
            ? avatar(player().tribe, eliteOf(player()))
            : k === 'explorer'
              ? avatar(player().tribe, 'scout')
              : icon(symbol, 42)
        return btn(
          'reward:' + k,
          `<span class="medal">${art}</span><span><b>${name}</b><small>${reason || description}</small></span>`,
          'prize',
          !!reason,
        )
      })
      .join('')}</div></div>`,
  )
}
function showExpedition(w, t, route, seen, done) {
  if (worldId !== w.id || space) visit(w.id)
  const frames = prefs.reduced ? [] : scoutFrames(state, w, t, route, seen)
  if (frames.length && !onScreen(t)) center(t)
  replay(frames, () => {
    if (!onScreen(w.tiles[route.at(-1)])) center(w.tiles[route.at(-1)])
    redraw()
    done()
  })
}
function takeReward(key) {
  const home = state.worlds[state.rewards[0].world]
  const seen = key === 'explorer' && home.tiles.map((t) => t.seen)
  const result = claimReward(state, key)
  if (!result) return
  const { w, t, route } = result
  close()
  play('age')
  save()
  const name = rewardInfo(player(), key)[0]
  function complete() {
    if (state.rewards.length) rewardPanel()
    else toast(t.city.name + ' · ' + name + (route.length ? ' · ' + route.length + ' steps' : ''))
  }
  if (route.length) return showExpedition(w, t, route, seen, complete)
  if (worldId === w.id && !space) burst(point(t), name, '#ffe694', 42)
  redraw()
  complete()
}

function cyberDesk() {
  const p = player()
  if (!has(p, 'cyber')) return
  const rows = state.worlds.flatMap((w) =>
    w.tiles
      .filter((t) => t.seen && t.city?.owner && !atPeace(p, t.city.owner))
      .map((t) => {
        const enemy = state.players[t.city.owner]
        const status = has(enemy, 'security')
          ? 'Encrypted'
          : t.city.offline
            ? 'Disrupted'
            : 'Level ' + t.city.level
        return btn(
          'remoteOps:' + w.id + ':' + t.i,
          icon('castle', 25) +
            '<div class="grow"><h3>' +
            t.city.name +
            '</h3><small>' +
            w.name +
            ' · ' +
            faction(enemy).name +
            '</small></div>' +
            '<small>' +
            status +
            '</small>' +
            icon('right', 15),
          'line card',
        )
      }),
  )
  modal(
    'cyberDesk',
    'Empire · ' + p.gold + ' crowns',
    'Cyber Warfare',
    '<div class="col"><p>' +
      (p.hack
        ? 'Remote missions recharge in ' + missionTurns(p.hack) + '.'
        : 'Choose a discovered enemy city on any world. Encryption blocks remote missions.') +
      '</p>' +
      (rows.join('') || '<small>No rival cities discovered yet.</small>') +
      '</div>',
    btn('empire:cities', 'Back to empire'),
  )
}

function missionPanel(w, t) {
  const p = player()
  if (!t?.seen || !t.city?.owner || atPeace(p, t.city.owner) || !has(p, 'cyber')) return
  const operations = [
    ['sabotage', 'Sabotage', 'Stop production for two turns.', 'bolt'],
    ['steal', 'Steal crowns', 'Take up to 18 crowns from the rival treasury.', 'gold'],
    [
      'dissidents',
      'Rally dissidents',
      'Raise up to two allied dissidents on nearby open land. They act next turn.',
      'flag',
    ],
  ]
  const cards = operations
    .map(([key, name, desc, symbol]) => {
      const reason = missionBlock(state, w, p, t, key)
      const fee = remoteFee(key)
      return btn(
        'mission:' + key + ':' + [w.id, t.i].join(','),
        icon(symbol, 24) +
          '<div class="grow"><h3>' +
          name +
          '</h3><small>' +
          (reason || desc) +
          '</small></div>' +
          (fee ? gold(fee) : icon('right', 16)),
        'line card',
        !!reason,
      )
    })
    .join('')
  const cost = 'One remote mission every four turns across your empire. You have ' + p.gold + ' crowns.'
  modal(
    'operations',
    'Cyber Warfare · ' + w.name,
    t.city.name,
    '<div class="col"><p>' + cost + '</p>' + cards + '</div>',
    btn('cyberDesk', 'All rival cities'),
  )
}

function empire(id = 'cities') {
  let worlds = state.worlds.filter((w) => cities(w, 0).length),
    p = player(),
    g = income(state, p)
  let count = state.stars.filter((a) => starOwner(state, a) === 0).length
  let metrics = `<div class="row"><span class="metric">${icon('empire')}${g.count} cities</span><span class="metric">${icon('star')}${cityPoints(state, p)} city points</span><span class="metric">${icon('galaxy')}${count} / ${state.stars.filter((a) => starOwner(state, a) !== -1).length} inhabited systems</span><span class="metric">${icon('shield')}${state.players.filter((v) => v.alive).length} alive</span></div>`
  const tabs = [
    ['cities', 'Cities'],
    ['events', 'Chronicle'],
    ['rivals', 'Rivals'],
    ['budget', 'Income'],
  ]
  let content = ''
  if (id === 'cities')
    content =
      (worlds.length > 1 ? btn('coordinate', 'Auto-order troops on all worlds', 'mint') : '') +
      worlds
        .map(
          (w) =>
            `<div class="card col"><div class="split"><h3>${w.name}</h3><small>${state.stars[w.star].name} · ${controlled(w) === 0 ? 'Secured' : 'Contested'}</small></div><div class="row">${cities(
              w,
              0,
            )
              .map((t) => {
                let inv = visibleUnitAt(w, p, t)
                return btn(
                  'locate:' + w.id + ':' + t.i,
                  (inv && inv.owner ? '⚠ ' : '') + t.city.name + ' · ' + t.city.level,
                  inv && inv.owner ? 'warn' : '',
                )
              })
              .join('')}</div>${btn('auto:' + w.id, 'Auto-order troops here')}</div>`,
        )
        .join('')
  if (id === 'events') {
    readTurn = state.turn
    drawHUD()
    save()
    content =
      state.events
        .map((e) =>
          btn(
            e.world !== null ? 'visit:' + e.world : 'star:' + (e.star ?? 0),
            `<span class="gold">${e.turn}</span><span class="grow">${e.msg}</span>${icon('right', 15)}`,
            'line',
          ),
        )
        .join('') || '<p>Discoveries, battles and invasions appear here.</p>'
  }
  if (id === 'rivals') {
    const known = state.players.slice(1).filter((a) => hasContact(state, p, a))
    content =
      known
        .map((a) => {
          const peace = atPeace(p, a.id),
            embassy = p.embassies?.includes(a.id),
            order = 'diplomat:' + a.id + ':'
          const options = !a.alive
            ? ''
            : !has(p, 'diplomacy')
              ? btn('tech:diplomacy', icon('lock', 14) + 'Diplomacy')
              : btn(
                  order + (peace ? 'break' : 'peace'),
                  peace ? 'Break peace' : 'Make peace',
                  peace ? '' : 'mint',
                  p.treatyTurn?.[a.id] === state.turn,
                ) +
                (embassy
                  ? '<span class="mint">Embassy ' + gold('+' + embassyGold(p, a.id)) + ' / turn</span>'
                  : btn(
                      order + 'embassy',
                      'Embassy · +' + embassyGold(p, a.id) + '/turn ' + gold(embassyPrice),
                      '',
                      p.gold < embassyPrice,
                    ))
          return (
            '<div class="card col"><div class="line">' +
            avatar(a.tribe, 'guard', a.id) +
            '<div class="grow"><h3>' +
            faction(a).name +
            '</h3><small>' +
            faction(a).kind +
            ' · ' +
            faction(a).tradition +
            '</small></div><b>' +
            (!a.alive ? 'Fallen' : peace ? 'At peace' : ages[a.age] + ' age') +
            '</b></div><div class="row">' +
            options +
            '</div></div>'
          )
        })
        .join('') || '<p>No contacts yet.</p>'
  }
  if ((id === 'cities' || id === 'rivals') && has(p, 'cyber'))
    content =
      btn(
        'cyberDesk',
        icon('hack', 18) + 'Cyber Warfare' + (p.hack ? ' · ' + missionTurns(p.hack) : ''),
        'cyan',
      ) + content
  if (id === 'budget')
    content =
      `<div class="card col"><h3>${gold(g.gold)} crowns per turn</h3><p>Research, units, construction and fleets share your treasury. Each active city earns its level in crowns. Capitals, Workshops and Gardens add one each. Research costs rise 25% of the base price per additional city, up to 12 cities.</p>${orbitIncome(state, p) ? '<small>Orbital mines · +' + orbitIncome(state, p) + ' crowns per turn</small>' : ''}</div>` +
      btn('tech', 'Open research')
  modal(
    'empire',
    faction(p).name + ' · Turn ' + state.turn,
    'Empire',
    `<div class="col">${metrics}${content}</div>`,
    '',
    '',
    `<div class="tabrow">${tabs.map(([k, l]) => btn('empire:' + k, l, id === k ? 'active' : '')).join('')}</div>`,
  )
}

// Ages are navigation shortcuts within one continuous graph.
const chapterOf = (t) => (t.lineage == null ? t.age : ages.length)
const statusOf = (p, t, count) =>
  has(p, t.id)
    ? 'have'
    : !t.need.every((k) => has(p, k))
      ? 'locked'
      : researchPrice(state, p, t, count) <= p.gold
        ? 'ready'
        : 'saving'
function recommendedTech(p, list) {
  return (
    list.find((t) => statusOf(p, t) === 'ready') ||
    list.find((t) => statusOf(p, t) === 'saving') ||
    list.find((t) => !has(p, t.id)) ||
    list[0]
  )
}
// Keep the same coordinates across turns and tribes. Each column is
// one step of dependency depth, with open lanes for long connections.
const researchColumns = [
  'forestry - cultivation - mining - writing - sailing',
  'archery lore forage riding masonry - math - trade boatcraft',
  'longbow irrigation pikes watch siege press espionage optics guilds ramming',
  '- - - steel - electric - navigation banking shipyards',
  '- - chivalry powder - medicine radio telegraph - diplomacy',
  '- dragoon rifles cannon steam rescue computing radar signals sonar',
  'motor industry artillery rail flight weaving cloning ai security cyber intercept',
  'armor logistics airlift satellite fusion levitation - robots fabrication',
  '- - drone reactors orbit vacuum - - - startrade',
  'shields sentries warp plasma beacon carapace mirrors matter',
  '- lances gates - - - gravity docks',
  '- - ascend',
]
const dx = 152,
  dy = 116
function researchLayout(culture) {
  const places = { home: [70, dy * 5.5] }
  researchColumns.forEach((column, x) =>
    column.split(' ').forEach((id, y) => {
      if (id !== '-') places[id] = [200 + x * dx, 54 + y * dy]
    }),
  )
  if (culture)
    culture.path.forEach((t, i) => {
      const [x, y] = [
        [0, 10],
        [1, 9],
        [1, 10],
        [1, 11],
        [2, 9],
        [2, 10],
        [2, 11],
        [3, 10],
      ][i]
      places[t.id] = [200 + x * dx, 54 + (y + 1) * dy]
    })
  return places
}
function researchLine(x, y, a, b) {
  const mid = (x + a) / 2
  if (a - x <= dx + 1)
    return 'M' + x + ' ' + y + ' C' + mid + ' ' + y + ' ' + mid + ' ' + b + ' ' + a + ' ' + b
  // Long branches use the gap between rows, clear of the names and emblems.
  const lane = y + (b >= y ? 76 : -40)
  return (
    'M' +
    x +
    ' ' +
    y +
    ' Q' +
    (x + 62) +
    ' ' +
    y +
    ' ' +
    (x + 76) +
    ' ' +
    lane +
    ' H' +
    (a - 76) +
    ' C' +
    (a - 54) +
    ' ' +
    lane +
    ' ' +
    (a - 74) +
    ' ' +
    b +
    ' ' +
    a +
    ' ' +
    b
  )
}
let techZoom = 1
function navigateWeb(stage, x, y, pan, scrollX, scrollY) {
  const extent = stage.querySelector?.('.webExtent'),
    web = stage.querySelector?.('.constellation')
  if (!extent || !web) return
  const W = web.offsetWidth,
    H = web.offsetHeight
  function zoom(scale, cx = stage.clientWidth / 2, cy = stage.clientHeight / 2) {
    const focusX = (stage.scrollLeft + cx - extent.offsetLeft) / techZoom
    const focusY = (stage.scrollTop + cy - extent.offsetTop) / techZoom
    techZoom = Math.max(Math.min(stage.clientWidth / W, stage.clientHeight / H, 0.5), Math.min(1.7, scale))
    extent.style.width = W * techZoom + 'px'
    extent.style.height = H * techZoom + 'px'
    web.style.transform = 'scale(' + techZoom + ')'
    stage.scrollLeft = extent.offsetLeft + focusX * techZoom - cx
    stage.scrollTop = extent.offsetTop + focusY * techZoom - cy
  }
  zoom(techZoom)
  stage.scrollLeft = pan ? x * techZoom - stage.clientWidth / 2 : scrollX
  stage.scrollTop = pan ? y * techZoom - stage.clientHeight / 2 : scrollY
  popup.querySelectorAll('[data-zoom]').forEach(
    (b) =>
      (b.onclick = (e) => {
        e.stopPropagation()
        const key = b.dataset.zoom
        zoom(key === 'all' ? Math.min(stage.clientWidth / W, stage.clientHeight / H) : techZoom * Number(key))
      }),
  )
  stage.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      const box = stage.getBoundingClientRect()
      zoom(techZoom * Math.exp(-e.deltaY * 0.008), e.clientX - box.left, e.clientY - box.top)
    },
    { passive: false },
  )
  const points = new Map()
  let dragged = false
  stage.onpointerdown = (e) => {
    if (!points.size) dragged = false
    points.set(e.pointerId, e)
  }
  stage.onpointerleave = (e) => {
    if (!stage.hasPointerCapture(e.pointerId)) points.delete(e.pointerId)
  }
  stage.onpointermove = (e) => {
    const old = points.get(e.pointerId)
    if (!old) return
    if (!dragged && Math.hypot(e.clientX - old.clientX, e.clientY - old.clientY) < 4) return
    dragged = true
    stage.setPointerCapture(e.pointerId)
    const other = [...points.values()].find((q) => q !== old)
    if (other) {
      const d = (v) => Math.hypot(other.clientX - v.clientX, other.clientY - v.clientY)
      const box = stage.getBoundingClientRect()
      zoom(
        (techZoom * d(e)) / Math.max(1, d(old)),
        (e.clientX + other.clientX) / 2 - box.left,
        (e.clientY + other.clientY) / 2 - box.top,
      )
    } else {
      stage.scrollLeft += old.clientX - e.clientX
      stage.scrollTop += old.clientY - e.clientY
    }
    points.set(e.pointerId, e)
  }
  stage.onpointerup = stage.onpointercancel = (e) => points.delete(e.pointerId)
  stage.onlostpointercapture = (e) => {
    if (e.target === stage) points.delete(e.pointerId)
  }
  stage.addEventListener(
    'click',
    (e) => {
      if (dragged && e.detail) e.stopPropagation()
    },
    true,
  )
}
function researchArt(p, t) {
  if (t.lineage != null && !t.need.length) return avatar(p.tribe)
  const recruit = Object.keys(troops).find((k) => troops[k][6] === t.id)
  const ship = Object.keys(boats).find((k) => boats[k].tech === t.id)
  return recruit || ship ? avatar(p.tribe, recruit || ship) : techArt(t)
}
function researchPanel(id, pan = false) {
  const p = player(),
    tree = treeFor(p),
    culture = cultureOf(p)
  const budget = income(state, p),
    price = (t) => researchPrice(state, p, t, budget.count)
  const status = (t) => statusOf(p, t, budget.count)
  const oldMap = page === 'tech' && popup.querySelector('.starfield')
  const scrollX = oldMap?.scrollLeft,
    scrollY = oldMap?.scrollTop
  const stripOffset = oldMap && popup.querySelector('.ageStrip')?.scrollLeft
  const oldChapter = chapterOf(techById[activeTech])
  const focus = popup.getRootNode?.().activeElement?.dataset?.a
  const selected = tree.find((t) => t.id === (id || activeTech))
  const tech = selected && (id || status(selected) === 'ready') ? selected : recommendedTech(p, tree)
  activeTech = tech.id
  const index = chapterOf(tech),
    onPath = index === ages.length
  const chapters = ages.map((_, i) => tree.filter((t) => chapterOf(t) === i))
  if (culture) chapters.push(culture.path)
  const nodes = tree,
    positions = researchLayout(culture)
  const place = (k) => 'left:' + positions[k][0] + 'px;top:' + positions[k][1] + 'px'
  if (!oldMap) techZoom = width < 550 ? 0.83 : 1
  const trail = new Set()
  const trace = (k) => {
    if (trail.has(k)) return
    trail.add(k)
    for (const n of techById[k].need) trace(n)
  }
  trace(activeTech)
  const links = [],
    points = []
  for (const t of nodes) {
    for (const parent of t.need.length ? t.need : ['home']) {
      const [x1, y1] = positions[parent],
        [x2, y2] = positions[t.id]
      const cls = trail.has(t.id)
        ? 'trace'
        : parent === activeTech
          ? 'future'
          : has(p, t.id)
            ? 'have'
            : status(t) !== 'locked'
              ? 'open'
              : ''
      links.push(`<path data-edge="${parent}-${t.id}" d="${researchLine(x1, y1, x2, y2)}" class="${cls}"/>`)
    }
    const tag = status(t),
      active = t === tech
    const stamp = tag === 'have' ? icon('check', 13) : tag === 'locked' ? icon('lock', 12) : price(t)
    const hint = { have: 'Learned', ready: 'Available', locked: 'Locked', saving: 'More crowns needed' }[tag]
    points.push(`<button type="button" data-a="node:${t.id}" aria-label="${t.name}, ${hint}, ${price(t)} crowns" aria-pressed="${active}" class="node ${tag} ${active ? 'focus' : ''}" style="${place(t.id)}">
      <span class="orb">${researchArt(p, t)}<i>${stamp}</i></span><span class="nodeName">${t.name}</span>
      </button>`)
  }
  const need = tech.need.filter((k) => !has(p, k))
  const nav = need.length ? need.map((k) => techById[k]) : tree.filter((t) => t.need.includes(tech.id))
  const statusLabel = { have: 'Learned', locked: 'Locked', saving: 'Cost', ready: 'Research' }[status(tech)]
  const pathName = (i) => (i === ages.length ? culture.name : ages[i])
  const facts = nav.length
    ? `<div class="related"><span>${need.length ? 'Requires' : 'Unlocks'}</span>${nav
        .map((t) =>
          btn(
            'goto:' + t.id,
            t.name + (chapterOf(t) !== index ? `<small>${pathName(chapterOf(t))}</small>` : ''),
            'need',
          ),
        )
        .join('')}</div>`
    : ''
  const chapterButton = (i) => {
    const list = chapters[i],
      name = pathName(i),
      special = i === ages.length
    const known = list.filter((t) => has(p, t.id)).length
    const available = list.filter((t) => status(t) === 'ready').length
    const hint = `${name}, ${known} of ${list.length} learned, ${available} available`
    const mark = available ? '<i class="discovery"></i>' : known === list.length ? icon('check', 13) : ''
    return `<button type="button" data-a="chapter:${i}" class="eraBtn ${special ? 'culturePath' : ''} ${index === i ? 'active' : ''}" aria-label="${hint}" title="${hint}" aria-pressed="${i === index}">${special ? icon('spark', 16) : ''}${name}${mark}</button>`
  }
  const learned = tree.filter((t) => has(p, t.id)).length
  const turnGold = budget.gold
  page = 'tech'
  hud.inert = true
  toast('')
  popup.innerHTML = `<div class="atlas" role="dialog" aria-modal="true" aria-label="Research" style="--glow:${faction(p).color}">
    <header>
      <div class="split">
        <div class="line researchTitle">${icon('research', 30)}<div><h2>Research</h2><small>${learned} of ${tree.length} learned</small></div></div>
        ${culture ? chapterButton(ages.length) : ''}
        <div class="line"><div class="balance">${gold(p.gold)}<small class="mint">+${turnGold} / turn</small></div>${closeBtn()}</div>
      </div>
      <nav class="epochs" aria-label="Research ages">
        ${cmd('stepAge:' + (onPath ? ages.length - 1 : index - 1), 'left', 'Previous age', 'eraStep', index === 0)}
        <div class="ageStrip">${ages.map((_, i) => chapterButton(i)).join('')}</div>
        ${cmd('stepAge:' + (onPath ? 0 : index + 1), 'right', 'Next age', 'eraStep', index === ages.length - 1)}
      </nav>
    </header>
    <div class="starfield" aria-label="Research web"><div class="webExtent"><div class="constellation" style="width:${200 + dx * 11 + 80}px;height:${dy * (culture ? 13 : 11)}px">
      <svg aria-hidden="true" class="paths">${links.join('')}</svg>
      <div class="core" style="${place('home')}">${avatar(p.tribe)}</div>
      ${points.join('')}
    </div></div></div>
    <div class="webZoom"><button data-zoom="0.8" aria-label="Zoom out">−</button><button data-zoom="all">Fit all</button><button data-zoom="1.25" aria-label="Zoom in">+</button></div>
    <div class="legend"><span>Learned</span><span>Available</span><span>Need crowns</span><span>Locked</span></div>
    <footer><div class="details"><div aria-live="polite"><h3>${tech.name} <small>${pathName(index)}</small></h3><p>${tech.desc}</p></div>
      ${btn('learn:' + tech.id, statusLabel + ' ' + (has(p, tech.id) ? icon('check', 16) : gold(price(tech))), 'yellow', status(tech) !== 'ready')}
      </div>${facts}</footer></div>`
  faces(popup)
  const strip = popup.querySelector('.ageStrip')
  const current = strip.querySelector?.('.active')
  if (oldMap && oldChapter === index) strip.scrollLeft = stripOffset
  else if (current) strip.scrollLeft = current.offsetLeft - (strip.clientWidth - current.offsetWidth) / 2
  navigateWeb(popup.querySelector('.starfield'), ...positions[activeTech], pan || !oldMap, scrollX, scrollY)
  if (focus) {
    const nextFocus = /^(chapter|stepAge):/.test(focus) ? 'chapter:' + index : 'node:' + tech.id
    popup.querySelector(`[data-a="${nextFocus}"]`)?.focus?.({ preventScroll: true })
  }
}

function cityPanel() {
  if (selected()?.city?.owner !== player().id) return
  const w = world(),
    t = selected(),
    c = t.city
  const special = new Map()
  const neighbors = w.tiles.filter((a) => {
    if (!a.seen || a.city || a.site || influence(w, a) !== t) return false
    if (cultureOf(player())) {
      const options = nativeOptions(state, w, player(), a)
      if (options.length)
        special.set(
          a,
          options.map((o) => o.name),
        )
    }
    return (
      special.has(a) ||
      bridgeSpan(w, player(), a, t) ||
      roadSite(w, player(), a, t) ||
      workFits(a, 'gather') ||
      Object.keys(works).some((k) => fitsHere(w, player(), a, k))
    )
  })
  modal(
    'town',
    'Level ' + c.level + ' · ' + c.pop + ' / ' + capacity(c) + ' population',
    c.name,
    `<div class="col">
    <p>Grow by harvesting and developing nearby squares. Each level offers two rewards.</p>
    <h3>${cityGold(c, player())} crowns per turn</h3>
    ${state.size !== 'hearth' && c.owner === 0 ? btn('defense:' + t.i + ':' + w.id, icon('shield', 17) + 'Orbital defenses', 'cyan') : ''}
    ${c.bonuses.length ? '<small>Rewards · ' + c.bonuses.map((k) => rewardInfo(player(), k)[0]).join(' · ') + '</small>' : ''}
    ${
      neighbors
        .map((v) =>
          btn(
            'tile:' + v.i + ':ground',
            icon(
              v.res
                ? 'wheat'
                : v.type === 'water'
                  ? 'sail'
                  : v.type === 'peak'
                    ? 'peak'
                    : v.type === 'forest'
                      ? 'tree'
                      : 'flag',
            ) +
              `<div class="grow">${resources[v.res] || works[v.work]?.[0] || { plain: 'Meadow', peak: 'Highlands', forest: 'Forest', water: 'Ocean', ice: 'Frozen sea', bridge: 'Bridge' }[v.type]}<small>${[
                ...(special.get(v) || []),
                ...(roadSite(w, player(), v, t) ? ['Road'] : []),
                ...(bridgeSpan(w, player(), v, t) ? ['Bridge'] : []),
                ...(workFits(v, 'gather')
                  ? ['Harvest']
                  : Object.keys(works)
                      .filter((k) => fitsHere(w, player(), v, k))
                      .map((k) => works[k][0])),
              ].join(' or ')}</small></div>${icon('right')}`,
            'line',
          ),
        )
        .join('') || '<small>No free squares nearby.</small>'
    }
    </div>`,
    btn('train', unitAt(w, t) ? 'City occupied' : 'Recruit', 'yellow', !!unitAt(w, t) || !!c.offline),
  )
}
function summaryStats(p, u, hp) {
  return (
    hp +
    ' HP · ' +
    attackValue(p, u) +
    ' ATK · ' +
    defenseValue(p, u) +
    ' DEF · ' +
    mobile(p, u) +
    ' move · ' +
    range(u) +
    ' range'
  )
}
function refitPanel(u) {
  if (u?.boat !== 'raft') return
  const p = player()
  const cards = Object.entries(boats)
    .filter(([, b]) => b.tech)
    .map(([k, b]) => {
      const locked = !has(p, b.tech)
      const summary = summaryStats(p, { ...u, boat: k }, u.max + b.hp)
      return btn(
        locked ? 'tech:' + b.tech : 'upgrade:' + k,
        avatar(p.tribe, k) +
          '<div class="grow"><h3>' +
          b.name +
          '</h3><small>' +
          summary +
          '</small><small>' +
          b.desc +
          '</small>' +
          (locked ? '<small>' + icon('lock', 13) + ' Research ' + techById[b.tech].name + ' →</small>' : '') +
          '</div>' +
          gold(b.cost),
        'line card',
        !locked && p.gold < b.cost,
      )
    })
    .join('')
  modal(
    'refit',
    troops[u.type][0] + ' aboard · ' + p.gold + ' crowns',
    'Upgrade raft',
    '<div class="col">' +
      cards +
      '<p>Upgrading uses this turn. Land to recover the original unit and leave the ship behind.</p></div>',
  )
}
function trainPanel() {
  const p = player()
  const cards = Object.entries(troops)
    .filter(([, b]) => b[1] !== null && has(p, b[6]))
    .reverse()
    .map(([k, b]) => {
      const cost = recruitPrice(p, k)
      return btn(
        'hire:' + k,
        avatar(p.tribe, k) +
          '<div class="grow"><h3>' +
          b[0] +
          '</h3><small>' +
          summaryStats(p, { type: k }, recruitHealth(p, k)) +
          '</small><small>' +
          b[7] +
          '</small></div>' +
          gold(cost),
        'line card',
        p.gold < cost,
      )
    })
    .join('')
  modal(
    'train',
    selected().city.name + ' · ' + p.gold + ' crowns',
    'Recruit a unit',
    '<div class="col">' + cards + '<p>New recruits act next turn. Research unlocks more units.</p></div>',
    btn('tech', 'Research', 'cyan'),
  )
}
function outcome() {
  const won = state.outcome === 'victory'
  play(won ? 'victory' : 'defeat')
  modal(
    'result',
    'Turn ' + state.turn,
    won ? 'Victory' : 'Your empire has fallen',
    `<div class="col">${icon(won ? 'empire' : 'planet', 74)}<p>${won ? 'Every inhabited world flies your banner.' : 'Your last city has been taken.'} You learned ${player().tech.length} technologies and reached the ${ages[player().age]} age. City points earned · ${cityPoints(state, player())}.</p></div>`,
    btn('home', 'Main menu') + btn('new', 'New game', 'yellow'),
  )
}
function doOrder(fn, sound = 'tap', onSuccess = () => {}) {
  let before = serialize(state)
  if (!fn()) {
    toast('That order is unavailable here.')
    return false
  }
  undoStack.push({
    before,
    worldId,
    space,
    star,
    chosen,
    tileOnly,
    ship,
    focusWorld,
    planetId,
    contactId,
    siteId,
  })
  if (undoStack.length > 12) undoStack.shift()
  if (page !== 'tech') close()
  play(sound)
  window.webkit?.messageHandlers?.tap?.postMessage(1)
  onSuccess()
  checkEnd(state)
  redraw()
  save()
  if (state.outcome) outcome()
  else if (state.rewards.length) rewardPanel()
  return true
}
function clearEffects() {
  moveAnim = null
  jumpAnim = null
  particles = []
  flares = []
  cityPulse = null
  fx.clearRect(0, 0, width, height)
}
function visit(id, tile) {
  close()
  clearEffects()
  space = false
  worldId = focusWorld = id
  chosen = tile ?? null
  tileOnly = chosen !== null && !!world().tiles[chosen]?.city
  landing = bombing = contactId = siteId = planetId = null
  ship = null
  star = world().star
  fit()
  if (chosen !== null) {
    center(selected())
    redraw()
  }
}
function localShip(id, preferred) {
  const here = fleetAt(state, id).filter((q) => !q.owner)
  return (here.find((q) => q.id === preferred) || here.find((q) => !q.spent) || here[0])?.id ?? null
}
function chart(id) {
  close()
  clearEffects()
  space = true
  star = id ?? world().star
  showSide = true
  chosen = landing = bombing = contactId = siteId = planetId = null
  ship = localShip(star, ship)
  fit()
}
function enterSystem(id, focus, preferred) {
  if (state.size === 'hearth') return chart(id)
  if (!state.stars[id]?.known) return toast('Send a fleet to survey this star first.')
  close()
  clearEffects()
  space = 'orbit'
  star = id
  chosen = landing = bombing = contactId = siteId = planetId = null
  ship = localShip(star, preferred ?? ship)
  const node = fleet() && orbitalMap(state, id).nodes[fleet().node]
  focusWorld = focus ?? node?.world ?? state.stars[id].worlds[0] ?? null
  fit()
}
function systemLocation(f) {
  return systemPoint(view, orbitalMap(state, f.star).nodes[f.node])
}
function defensePanel(w, t) {
  if (!w || t?.city?.owner !== 0 || state.size === 'hearth') return
  defenseCity = { w, t }
  modal(
    'defense',
    w.name + ' · ' + t.city.name,
    'Orbital defenses',
    defenseControls(state, w, t, btn, gold),
    btn('visit:' + w.id, icon('planet', 18) + 'Surface') +
      btn('system:' + w.star + ':' + w.id, icon('galaxy', 18) + 'System', 'yellow'),
  )
}
function nextUnit() {
  let list = activeUnits()
  if (!list.length) {
    toast('No ready units on ' + world().name + '.')
    return
  }
  let u = list.find((a) => a.id > lastUnit) ?? list[0]
  lastUnit = u.id
  chosen = u.tile
  tileOnly = false
  center(selected())
  redraw()
}
function selectTile(index) {
  let w = world(),
    t = w.tiles[index],
    p = player(),
    a = selected(),
    u = a && !tileOnly && visibleUnitAt(w, p, a)
  if (bombing) {
    if (!view.victims.has(index)) return toast('Select a hostile unit or city marked in red.')
    doOrder(
      () => strike(state, p, fleet(), w, t),
      'strike',
      () => {
        bombing = ship = null
        chosen = t.i
        const dst = point(t)
        beam([dst[0] - 80, 0], dst, '#ffbd79')
        burst(dst, 'Orbital strike', '#ff904e', 38)
        toast(state.events[0].msg)
      },
    )
    return
  }
  if (landing) {
    if (!view.dest.has(index)) {
      toast('Choose an open square marked in green.')
      return
    }
    let f = fleet()
    doOrder(
      () => land(state, p, f, w, t),
      'jump',
      () => {
        if (f.cargo) return toast(state.events[0].msg)
        landing = null
        ship = null
        chosen = t.i
        burst(point(t), 'Landed', '#78ffe4', 52)
      },
    )
    return
  }
  if (view.dest.has(index)) {
    const startFacing = u.facing
    const journeys = prefs.reduced ? null : { world: w, paths: new Map() }
    doOrder(
      () => move(state, w, p, u, t, journeys),
      'move',
      () => {
        if (u.tile !== t.i) {
          chosen = u.tile
          toast('Spy revealed. Your unit stopped short.')
          return
        }
        chosen = t.i
        if (journeys) {
          const path = journeys.paths.get(u)
          moveAnim = {
            path,
            u,
            startFacing,
            start: performance.now(),
            duration: 155 + 110 * (path.length - 1),
          }
        }
        if (!airborne(u) && a.type !== 'water' && t.type === 'water')
          toast('Boarded a raft · Upgrade or sail next turn')
        if (occupation(t, u, p)) toast('Stay here and choose Capture next turn.')
      },
    )
  } else if (view.victims.has(index)) {
    if (u.type === 'spy' && !u.boat) {
      doOrder(
        () => raid(state, w, p, u, t),
        'coin',
        () => {
          chosen = null
          burst(point(t), 'Raid', '#ffd770', 24)
          toast(state.events[0].msg)
        },
      )
      return
    }
    let b = unitAt(w, t),
      hp = b.hp,
      ownHP = u.hp
    doOrder(
      () => fight(state, w, p, u, b),
      'strike',
      () => {
        const advanced = u.tile === t.i
        chosen = u.hp > 0 ? u.tile : null
        if (!prefs.reduced && u.hp > 0)
          moveAnim = advanced
            ? { path: [a, t], u, start: performance.now(), duration: 205 }
            : { from: a, to: t, u, lunge: true, start: performance.now(), duration: 300 }
        if (!advanced && range(u) > 1) beam(point(a), point(t), '#ffdd79', 185)
        burst(point(t), b.hp <= 0 ? 'Defeated' : '−' + (hp - b.hp), '#ff8362', 33)
        if (ownHP > u.hp) burst(point(a), '−' + (ownHP - u.hp), '#ffa784', 9)
      },
    )
  } else {
    if (!selectableTile(state, w, p, t)) {
      if (chosen !== null) {
        chosen = null
        redraw()
      }
      return
    }
    // A second tap inspects the ground without issuing an order. Tapping
    // the same occupied square again restores the unit and its targets.
    const same = index === chosen
    const troop = visibleUnitAt(w, p, t)
    tileOnly = same && !!troop && !tileOnly
    chosen = same && !troop ? null : index
    signalCity(selected())
    if (chosen !== null) {
      let a = t.seen && visibleUnitAt(w, p, t)
      if (a && !a.owner) lastUnit = a.id
      let [x, y] = point(t)
      if (y > height - Math.min(height * 0.44, 168) || y < 106 || x < 52 || x > width - 52) center(t)
    }
    play('tap')
    redraw()
  }
}
function finishTurn() {
  if (state.outcome || state.rewards.length || busy) return
  busy = true
  close()
  clearEffects()
  undoStack = []
  chosen = null
  tileOnly = false
  landing = bombing = contactId = null
  if (!space) siteId = null
  play('turn')
  redraw()
  const w = world()
  setTimeout(() => {
    const journeys = prefs.reduced
      ? null
      : space
        ? watchSpace(state, space === 'orbit' ? star : null, onScreen)
        : watchSurface(state, w, onScreen)
    endTurn(state, journeys)
    if (space && (space === true || ship != null)) ship = localShip(star, ship)
    save()
    replay(journeys?.frames, () => {
      busy = false
      const p = player()
      const siteOrder = !space && w.units.find((u) => canCapture(w, p, u) || canExplore(w, p, u))
      if (siteOrder) chosen = siteOrder.tile
      redraw()
      if (state.outcome) return outcome()
      const reports = state.events.filter((e) => e.turn === state.turn)
      const msg =
        reports.find(
          (e) => e.msg.includes('Incoming') || e.msg.includes('captured') || e.msg.includes('landed'),
        ) || reports[0]
      toast(
        'Turn ' +
          state.turn +
          '  ·  ' +
          (siteOrder
            ? selected().site === 'ruin'
              ? 'Explore available'
              : 'Capture available · ' + (selected().city?.name || 'Village')
            : msg
              ? msg.msg
              : '+' + income(state, p).gold + ' crowns'),
      )
    })
  }, 0)
}
function act(action) {
  if (sequence && (action === 'skip' || (action === 'undo' && sequence.frame.kind === 'scout'))) {
    finishReplay()
    if (action === 'skip' || page) return
  }
  if (busy) return
  if (pointers.size) cancelGesture()
  let [a, arg, more] = action.split(':'),
    i = Number(arg)
  if (page === 'reward') {
    if (a === 'reward') takeReward(arg)
    return
  }
  if (setupAction(a, arg, more) || onTitle) return
  let w = world(),
    p = player(),
    t = selected(),
    f = fleet(),
    u = t && !tileOnly && visibleUnitAt(w, p, t)
  if (state.outcome) {
    outcome()
    return
  }
  switch (a) {
    case 'menu':
      menu()
      break
    case 'plan':
      close()
      plan = !plan
      redraw()
      toast(plan ? 'Territory view' : 'Terrain view')
      break
    case 'tribe':
      modal(
        'tribe',
        'Your civilization',
        'Lineage and tradition',
        civilization(faction(p)) +
          '<p>Power ' +
          (p.power ? 'ready in ' + p.power + ' turns.' : 'ready. Select a city or unit to use it.') +
          '</p>',
        btn('new', 'New game') + btn('close', 'Continue', 'yellow'),
      )
      break
    case 'undo': {
      let last = undoStack.pop()
      if (!last) break
      close()
      state = restore(last.before)
      worldId = last.worldId
      chosen = last.chosen
      tileOnly = last.tileOnly
      space = last.space
      star = last.star
      ship = last.ship
      focusWorld = last.focusWorld
      planetId = last.planetId
      contactId = last.contactId
      siteId = last.siteId
      landing = bombing = null
      clearEffects()
      fit()
      save()
      toast('Order undone.')
      break
    }
    case 'fit':
      close()
      fit(true)
      break
    case 'plus':
      zoom(1.2)
      break
    case 'minus':
      zoom(1 / 1.2)
      break
    case 'end':
      finishTurn()
      break
    case 'next':
      if (landing || bombing) return toast('Choose a marked tile or cancel the order.')
      nextUnit()
      break
    case 'deselect':
      if (space === 'orbit') ship = siteId = planetId = contactId = null
      chosen = null
      redraw()
      break
    case 'rest':
      doOrder(
        () => rest(state, w, p, u),
        'tap',
        () => {
          chosen = null
        },
      )
      break
    case 'ability':
      modal(
        'ability',
        faction(p).kind,
        faction(p).power,
        '<p>' +
          faction(p).effect +
          '</p><small>Recharges in ' +
          (p.tribe % 10 === 9 ? 4 : 6) +
          ' turns.</small>',
        btn('close', 'Cancel') + btn('cast', 'Use power', 'yellow'),
      )
      break
    case 'cast':
      doOrder(
        () => power(state, w, p, t),
        'power',
        () => burst(point(t), faction(p).power, faction(p).color, 52),
      )
      break
    case 'cyberDesk':
      cyberDesk()
      break
    case 'remoteOps':
      missionPanel(state.worlds[i], state.worlds[i]?.tiles[Number(more)])
      break
    case 'mission': {
      const [wid, tile] = more.split(',').map(Number)
      const destination = state.worlds[wid],
        target = destination?.tiles[tile]
      if (!target) break
      doOrder(
        () => mission(state, destination, p, target, arg),
        arg === 'steal' ? 'coin' : 'power',
        () => {
          if (destination === w && !space) burst(point(target), '', '#c595ff')
          toast(state.events[0].msg)
        },
      )
      break
    }
    case 'road':
      doOrder(
        () => buildRoad(state, w, p, t),
        'build',
        () => {
          burst(point(t), 'Road', '#ffe595', 10)
          chosen = null
        },
      )
      break
    case 'bridge':
      doOrder(() => buildBridge(state, w, p, t), 'build')
      break
    case 'shape':
      doOrder(() => shape(state, w, p, t, arg), 'build')
      break
    case 'demolish':
      doOrder(
        () => demolish(state, w, p, t),
        'build',
        () => {
          if (!selectableTile(state, w, p, t)) chosen = null
        },
      )
      break
    case 'diplomat':
      if (doOrder(() => negotiate(state, p, state.players[i], more), 'coin')) empire('rivals')
      break
    case 'work': {
      let holder = influence(w, t),
        old = holder.city.level
      doOrder(
        () => develop(state, w, p, t, arg),
        arg === 'gather' ? 'coin' : 'build',
        () => {
          burst(point(t), arg === 'gather' ? '+ Population' : workName(t))
          if (holder.city.level > old) toast(holder.city.name + ' reached level ' + holder.city.level + '!')
        },
      )
      break
    }
    case 'explore': {
      const seen = w.tiles.map((a) => a.seen)
      let prize
      doOrder(
        () => (prize = explore(state, w, p, u)),
        'coin',
        () => {
          const label =
            prize.kind === 'tech'
              ? 'Learned ' + prize.name
              : prize.kind === 'sword'
                ? 'Free ' + prize.name
                : prize.name
          const reveal = () => toast('Vault · ' + label)
          if (prize.route.length) showExpedition(w, t, prize.route, seen, reveal)
          else {
            burst(point(w.tiles[prize.tile]), prize.name, '#ffda7e')
            reveal()
          }
        },
      )
      break
    }
    case 'capture':
      doOrder(
        () => capture(state, w, p, u),
        'build',
        () => {
          burst(point(t), t.city.name)
          toast(t.city.name + ' joins your empire.')
        },
      )
      break
    case 'town':
      cityPanel()
      break
    case 'tile':
      close()
      chosen = selectableTile(state, w, p, w.tiles[i]) ? i : null
      tileOnly = more === 'ground'
      signalCity(selected())
      if (chosen !== null) center(selected())
      redraw()
      break
    case 'native': {
      const label = nativeOptions(state, w, p, t).find((o) => o.key === arg)?.name
      doOrder(
        () => nativeAction(state, w, p, t, arg),
        'build',
        () => burst(point(t), label),
      )
      break
    }
    case 'refit':
      refitPanel(u)
      break
    case 'upgrade':
      doOrder(
        () => upgradeBoat(state, w, p, u, arg),
        'build',
        () => burst(point(t), boats[arg].name),
      )
      break
    case 'train':
      trainPanel()
      break
    case 'hire':
      doOrder(
        () => train(state, w, p, t, arg),
        'build',
        () => burst(point(t), troops[arg][0]),
      )
      break
    case 'tech':
      researchPanel(arg)
      break
    case 'goto':
      researchPanel(arg, true)
      break
    case 'node':
      researchPanel(arg)
      break
    case 'stepAge':
    case 'chapter': {
      const list = treeFor(p).filter((t) => chapterOf(t) === i)
      if (list.length) researchPanel(recommendedTech(p, list).id, true)
      break
    }
    case 'learn': {
      const old = p.age
      doOrder(
        () => research(state, p, arg),
        techById[arg].age > old ? 'age' : 'tech',
        () => {
          if (p.age > old) toast('Welcome to the ' + ages[p.age] + ' age!')
          else toast(techById[arg].name + ' researched.')
          burst([width / 2, height * 0.48], techById[arg].name, '#8ceeff', 46)
        },
      )
      if (page === 'tech') researchPanel(arg)
      break
    }
    case 'empire':
      empire(arg)
      break
    case 'economy':
      empire('budget')
      break
    case 'coordinate':
      doOrder(
        () => {
          for (let a of state.worlds) if (cities(a, 0).length) autoWorld(state, a, p)
          return true
        },
        'move',
        () => {
          chosen = null
          toast('Orders issued across your empire.')
        },
      )
      break
    case 'auto':
      doOrder(
        () => {
          autoWorld(state, state.worlds[i], p)
          return true
        },
        'move',
        () => {
          chosen = null
          toast('Orders issued on ' + state.worlds[i].name)
        },
      )
      break
    case 'locate':
      visit(i, Number(more))
      break
    case 'visit':
      visit(i)
      break
    case 'space':
      play('space')
      chart(space ? star : w.star)
      break
    case 'system':
      play('space')
      enterSystem(
        arg === undefined ? (space ? star : w.star) : i,
        more !== undefined ? Number(more) : space ? undefined : w.id,
      )
      break
    case 'surface':
      visit(space === 'orbit' && state.worlds[focusWorld]?.tiles.some((t) => t.seen) ? focusWorld : worldId)
      break
    case 'worlds':
      modal(
        'worlds',
        'Planetary atlas',
        'Surveyed worlds',
        `<div class="col">${state.worlds
          .filter((a) => a.known && a.tiles.some((t) => t.seen))
          .map((a) =>
            btn(
              'visit:' + a.id,
              icon('planet', 23) +
                '<span class="grow">' +
                a.name +
                '<small>' +
                state.stars[a.star].name +
                ' · ' +
                a.diameter +
                '×' +
                a.diameter +
                ' · ' +
                forms[a.form] +
                ' · ' +
                cities(a, 0).length +
                ' cities</small></span>' +
                icon('right', 16),
              'line',
            ),
          )
          .join('')}</div>`,
        (state.size === 'hearth' ? '' : btn('system', 'Star system', 'cyan')) +
          btn('space', 'Star chart', 'yellow'),
      )
      break
    case 'star':
      chart(i)
      break
    case 'hideSide':
      showSide = false
      fit()
      break
    case 'launch':
      doOrder(
        () => launch(state, p, i, false, more === undefined ? undefined : Number(more)),
        'jump',
        () => {
          const launched = state.fleets.at(-1)
          enterSystem(i, undefined, launched.id)
          burst(systemLocation(launched), 'Launched', '#66edff')
        },
      )
      break
    case 'site':
      if (space !== 'orbit' || !orbitSites(state, star)[i]) break
      siteId = siteId === i ? null : i
      contactId = planetId = null
      if (siteId !== null && !f) ship = localShip(star)
      redraw()
      break
    case 'station':
    case 'strip':
    case 'salvage': {
      if (space !== 'orbit' || siteId !== i) break
      const site = orbitSites(state, star)[i]
      const order =
        a === 'station'
          ? () => buildStation(state, p, star, i)
          : a === 'strip'
            ? () => stripBelt(state, p, f, i)
            : () => salvageSite(state, p, f, i)
      doOrder(order, a === 'station' ? 'build' : 'coin', () => {
        const at = systemPoint(view, site)
        burst(at, a === 'station' ? 'Online' : a === 'strip' ? 'Salvaged' : '+24')
        toast(state.events[0].msg)
      })
      break
    }
    case 'worldMine':
      if (space === 'orbit' && state.worlds[i]?.star === star)
        doOrder(
          () => minePlanet(state, p, state.worlds[i]),
          'build',
          () => toast('Mining outpost · +3 crowns per turn'),
        )
      break
    case 'fleet': {
      const q = fleetAt(state, star).find((q) => !q.owner && q.id === i)
      if (!q) break
      ship = i
      planetId = siteId = contactId = null
      if (space === 'orbit') focusWorld = orbitalMap(state, star).nodes[q.node].world ?? focusWorld
      redraw()
      break
    }
    case 'planet':
      if (space !== 'orbit' || state.worlds[i]?.star !== star) break
      if (planetId === i && more === 'map' && state.worlds[i].tiles.some((t) => t.seen)) return visit(i)
      planetId = focusWorld = i
      siteId = contactId = null
      redraw()
      break
    case 'contact':
      planetId = siteId = null
      contactId = contactId === i ? null : i
      redraw()
      break
    case 'fly': {
      if (!f || space !== 'orbit') break
      const start = systemLocation(f)
      doOrder(
        () => fly(state, p, f, i),
        'jump',
        () => {
          contactId = null
          focusWorld = orbitalMap(state, star).nodes[i].world ?? focusWorld
          beam(start, systemLocation(f))
        },
      )
      break
    }
    case 'supply':
      doOrder(
        () => resupply(state, p, f),
        'build',
        () => {
          burst(systemLocation(f), 'Loaded', '#ffd872')
        },
      )
      break
    case 'defenses': {
      const planet = state.worlds[i]
      if (space !== 'orbit' || planetId !== i || planet?.star !== star) break
      const own = cities(planet, 0)
      if (own.length === 1) return defensePanel(planet, own[0])
      modal(
        'defenses',
        planet.name,
        'City defenses',
        '<div class="col">' +
          own
            .map((t) =>
              btn(
                'defense:' + t.i + ':' + i,
                icon('shield', 16) +
                  t.city.name +
                  '<small>' +
                  (t.city.offline
                    ? 'Offline'
                    : [t.city.sentries ? 'Drones' : '', t.city.lances ? 'Lance' : '']
                        .filter(Boolean)
                        .join(' · ')) +
                  '</small>',
              ),
            )
            .join('') +
          '</div>',
      )
      break
    }
    case 'defense':
      defensePanel(state.worlds[Number(more)], state.worlds[Number(more)]?.tiles[i])
      break
    case 'install': {
      if (page !== 'defense') break
      const seat = defenseCity
      doOrder(
        () => installDefense(state, p, seat.w, seat.t, arg),
        'build',
        () => defensePanel(seat.w, seat.t),
      )
      break
    }
    case 'fire': {
      if (page !== 'defense') break
      const seat = defenseCity
      const rival = state.fleets.find((q) => q.id === i)
      doOrder(
        () => fire(state, p, seat.w, seat.t, rival),
        'strike',
        () => {
          contactId = null
          if (space !== 'orbit' || star !== seat.w.star) enterSystem(seat.w.star, seat.w.id)
          const source = orbitalMap(state, star).planets.find((q) => q.id === seat.w.id)
          beam(systemPoint(view, source), systemLocation(rival), '#9aefff')
          burst(systemLocation(rival), rival.hp ? '−8' : 'Destroyed', '#ff9157')
          toast(state.events[0].msg)
        },
      )
      break
    }
    case 'fleetNext': {
      let list = state.fleets.filter((b) => !b.owner && !b.spent)
      let next = list.find((a) => a.id > ship) ?? list[0]
      if (!next) {
        toast('No fleets ready.')
        break
      }
      if (space === 'orbit') return enterSystem(next.star, undefined, next.id)
      ship = next.id
      star = next.star
      showSide = true
      fit()
      let [x, y] = starPoint(star)
      view.x += width * (width > 600 ? 0.36 : 0.5) - x
      view.y += height * (width > 600 ? 0.5 : 0.32) - y
      draw()
      break
    }
    case 'jump': {
      const before = f?.hp
      doOrder(
        () => jump(state, p, f, star),
        'jump',
        () => {
          enterSystem(star, undefined, f.hp ? f.id : undefined)
          burst(
            systemLocation(f),
            f.hp ? (f.hp < before ? '−8' : 'Arrived') : 'Lost',
            f.hp < before ? '#ff8175' : '#abf8ff',
          )
          toast(f.hp < before ? state.events[0].msg : 'Surveyed ' + state.stars[star].name + '.')
        },
      )
      break
    }
    case 'duel': {
      if (!f || space !== 'orbit') break
      const rival = state.fleets.find((q) => q.id === i)
      const before = rival?.hp,
        health = f.hp
      doOrder(
        () => duel(state, p, f, rival),
        'strike',
        () => {
          contactId = null
          beam(systemLocation(f), systemLocation(rival), '#ffbc80')
          burst(systemLocation(rival), rival.hp ? '−' + (before - rival.hp) : 'Destroyed', '#ff9452', 32)
          if (f.hp < health) burst(systemLocation(f), f.hp ? '−' + (health - f.hp) : 'Lost', '#ff8474')
          if (!f.hp) ship = localShip(star)
        },
      )
      break
    }
    case 'bombard':
    case 'drop': {
      const ground = state.worlds[i]
      if (a === 'drop' ? !canLand(state, p, f, ground) : !canStrike(state, p, f, ground)) break
      visit(i)
      ship = f.id
      toast('')
      if (a === 'drop') landing = f.id
      else bombing = f.id
      fit(true)
      break
    }
    case 'cancelDrop':
      enterSystem(w.star, w.id, ship)
      break
  }
}
function mapTap(x, y) {
  if (space === 'orbit') {
    const order = pickSystem(state, view, star, activeShip(), x, y)
    if (order) act(order)
    else act('deselect')
    return
  }
  if (space) {
    let hit = state.stars.find((q) => {
      let [u, v] = starPoint(q.id)
      return Math.hypot(u - x, v - y) < 29 || (Math.abs(u - x) < 31 && Math.abs(v - y + 34) < 13)
    })
    if (hit) {
      if (hit.id === star && showSide && hit.known && state.size !== 'hearth') return enterSystem(star)
      star = hit.id
      showSide = true
      play('tap')
      if (!fleet() || fleet().spent) ship = fleetAt(state, star).find((v) => !v.owner && !v.spent)?.id ?? ship
      if (width <= 600 || height < 500) {
        let [a, b] = starPoint(star)
        view.x += width * (width <= 600 ? 0.5 : 0.3) - a
        view.y += height * (width <= 600 ? 0.31 : 0.5) - b
      }
      redraw()
    } else {
      showSide = false
      drawHUD()
    }
    return
  }
  const best = surfacePick(x, y)
  if (best) selectTile(best.i)
  else if (!landing && !bombing && chosen !== null) {
    chosen = null
    redraw()
  }
}
// Share the hit test for quick taps and holds, including garrisons and badges.
function surfacePick(x, y) {
  let w = world(),
    best,
    err = Infinity
  x = (x - view.x) / view.k
  y = (y - view.y) / view.k
  if (!bombing && !landing) {
    for (const index of view.dest) {
      const t = w.tiles[index],
        [u, v] = pos(t)
      if (Math.hypot(x - u, y - v + elevation(t)) < 11) return t
    }
  }
  const candidates = landing ? view.dest : view.victims
  let radius = Math.max(13 / view.k, 10)
  for (const index of candidates) {
    const t = w.tiles[index],
      [u, v] = pos(t)
    const d = Math.hypot(
      x - u,
      y - v + elevation(t) + (landing ? 0 : targetOffset(t, visibleUnitAt(w, player(), t))),
    )
    if (d < radius) {
      radius = d
      best = t
    }
  }
  if (best) return best
  for (let t of w.tiles) {
    let [u, v] = pos(t)
    v -= elevation(t)
    let dx = x - u,
      dy = y - v
    let score = Math.abs(dx) / 50 + Math.abs(dy) / 32
    if (t.seen && !landing) {
      const troop = visibleUnitAt(w, player(), t)
      const size = troop ? unitScale(troop) : 0
      const offset = garrison(t)
      if (
        troop &&
        Math.abs(dx - (offset ? 17 : 0)) < Math.max(17, 22 * size) &&
        dy >= -60 * size &&
        dy < (offset ? 11 : 4)
      )
        score = -0.6
      else if (t.city && Math.abs(dx) < 33 && dy >= -44 && dy < 26) score = -0.4
      else if ((t.site || t.res) && Math.abs(dx) < 18 && dy >= -35 && dy < 0) score = Math.min(score, 0.24)
    }
    if (score < err && score < 1.24) {
      err = score
      best = t
    }
  }
  return best
}
const pointers = new Map()
const holdTime = 400
let drag = false,
  span = 0,
  holdTimer
function forecast(attacker, enemy, result) {
  const mark = (unit, loss) => {
    const t = world().tiles[unit.tile],
      [x, y] = pos(t)
    const left = view.x + (x + (garrison(t) ? 17 : 0)) * view.k
    const top = view.y + (y - elevation(t) - targetOffset(t, unit)) * view.k
    return { left, top, loss, dead: loss >= unit.hp, name: unitName(unit) }
  }
  const a = mark(attacker, result.taken),
    b = mark(enemy, result.dealt)
  for (const m of [a, b]) {
    m.left = Math.min(width - 34, Math.max(34, m.left))
    m.top = Math.min(height - 24, Math.max(86, m.top))
  }
  if (Math.abs(a.left - b.left) < 64 && Math.abs(a.top - b.top) < 39) {
    const upper = a.top < b.top ? a : b
    const lower = upper === a ? b : a
    if (upper.top > 128) upper.top = lower.top - 42
    else lower.top = upper.top + 42
  }
  view.preview = enemy.tile
  draw()
  by('forecast').innerHTML = [a, b]
    .map(
      (m) =>
        `<span class="loss" style="left:${m.left}px;top:${m.top}px" aria-label="${m.name} loses ${m.loss} health${m.dead ? ', defeated' : ''}">${m.loss ? '−' + m.loss : '0'}${m.dead ? icon('skull', 18) : ''}</span>`,
    )
    .join('')
}
function clearHold() {
  clearTimeout(holdTimer)
  holdTimer = undefined
  if (view?.preview == null) return
  delete view.preview
  by('forecast').innerHTML = ''
  draw()
}
function cancelGesture() {
  pointers.clear()
  clearHold()
}
function mapPoint(e) {
  const rect = scene.getBoundingClientRect()
  return { x: e.clientX - rect.left, y: e.clientY - rect.top }
}
scene.addEventListener('contextmenu', (e) => e.preventDefault())
scene.addEventListener('pointerdown', (e) => {
  if (busy || page || onTitle || e.button !== 0) return
  enableSound()
  clearHold()
  scene.setPointerCapture(e.pointerId)
  const { x, y } = mapPoint(e)
  const record = { x, y, ox: x, oy: y }
  pointers.set(e.pointerId, record)
  drag = pointers.size > 1
  span = 0
  if (drag || space || bombing || landing || !view.victims.size) return
  const target = surfacePick(x, y)
  if (!target || !view.victims.has(target.i)) return
  const w = world(),
    p = player()
  const attacker = unitAt(w, selected()),
    enemy = unitAt(w, target)
  record.started = performance.now()
  holdTimer = setTimeout(() => {
    if (pointers.get(e.pointerId) !== record || drag || busy || page || onTitle) return
    record.held = true
    if (attacker?.type === 'spy' && !attacker.boat) {
      toast(
        'Raid ' +
          target.city.name +
          ' · Spy consumed · Up to ' +
          (has(p, 'signals') ? 24 : 18) +
          ' crowns and 2 dissidents',
      )
      return
    }
    const result = combatPreview(state, w, p, attacker, enemy)
    if (result) forecast(attacker, enemy, result)
  }, holdTime)
})
scene.addEventListener('pointermove', (e) => {
  let a = pointers.get(e.pointerId)
  if (!a || busy || page || onTitle) return
  const { x, y } = mapPoint(e)
  let dx = x - a.x,
    dy = y - a.y
  a.x = x
  a.y = y
  if (pointers.size === 2) {
    let [u, v] = [...pointers.values()]
    let len = Math.hypot(u.x - v.x, u.y - v.y)
    if (span > 0) zoom(len / span, (u.x + v.x) / 2, (u.y + v.y) / 2)
    span = len
  } else if (drag || Math.hypot(a.x - a.ox, a.y - a.oy) > 6) {
    if (!drag) clearHold()
    drag = true
    view.x += dx
    view.y += dy
    if (!raf)
      raf = requestAnimationFrame(() => {
        raf = 0
        draw()
      })
  }
})
scene.addEventListener('pointerup', (e) => {
  const a = pointers.get(e.pointerId)
  if (!pointers.delete(e.pointerId)) return
  clearHold()
  if (a.held || drag || busy || page || onTitle) return
  // A busy frame can delay the timer past release. A hold must never attack.
  if (a.started !== undefined && performance.now() - a.started >= holdTime) return
  const { x, y } = mapPoint(e)
  if (Math.hypot(x - a.ox, y - a.oy) <= 6) mapTap(x, y)
})
for (const type of ['pointercancel', 'lostpointercapture'])
  scene.addEventListener(type, (e) => {
    if (pointers.delete(e.pointerId)) clearHold()
  })
window.addEventListener('blur', cancelGesture)
scene.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    if (onTitle || page) return
    cancelGesture()
    // Trackpad inertia is still part of the old gesture. Wait for a pause
    // before letting it zoom the next layer.
    const now = performance.now()
    const coast = lastScroll <= layerChange && now - lastScroll < 180
    lastScroll = now
    if (coast) {
      layerChange = now
      return
    }
    const { x, y } = mapPoint(e)
    const pixels = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 240 : 1)
    zoom(Math.exp(-pixels * (e.ctrlKey ? 0.0065 : 0.0012)), x, y)
  },
  { passive: false },
)
document.addEventListener('click', (e) => {
  enableSound()
  if (e.target === popup) {
    act('close')
    return
  }
  let b = e.target.closest('button')
  if (!b || b.disabled) return
  play('tap')
  act(b.dataset.a)
})
window.gameSaveFailed = () => toast('Unable to save. Keep the game open and check free storage.', 6000)
window.gameCommand = (a) => {
  if (!page && (!onTitle || a === 'help' || a === 'new')) act(a)
}
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey) return
  enableSound()
  if (sequence && (e.key === 'Escape' || e.key === ' ')) {
    e.preventDefault()
    return finishReplay()
  }
  if (e.key === 'Escape') {
    if (page) act({ new: 'picker', picker: 'modes' }[page] || 'close')
    else if (!onTitle)
      act(
        landing || bombing
          ? 'cancelDrop'
          : chosen !== null ||
              (space === 'orbit' && [ship, planetId, contactId, siteId].some((v) => v != null))
            ? 'deselect'
            : 'menu',
      )
  } else if (!page && !onTitle) {
    let a = {
      n: space ? 'fleetNext' : 'next',
      r: 'tech',
      o: space === 'orbit' ? 'surface' : 'system',
      g: space === true ? 'surface' : 'space',
      e: 'empire',
      enter: 'end',
      z: 'undo',
      '+': 'plus',
      '-': 'minus',
    }[e.key.toLowerCase()]
    if (a) {
      e.preventDefault()
      act(a)
    }
  }
})
window.addEventListener('resize', resize)
load()
home()
