// Synthesized effects. Schedule notes on the audio clock so frame rate cannot shift the beat.
let ctx, master, score, noise, ambience
let settings = { effects: true, music: false }
let menu = false,
  heardMenu = false
export function configure(prefs) {
  settings = { ...prefs }
  if (!settings.music) {
    heardMenu = false
    fadeTheme()
  } else if (menu) theme('menu')
}
function fadeTheme() {
  if (!score) return
  score.gain.setTargetAtTime(0, ctx.currentTime, 0.09)
  score = null
}
export function titleAudio(open) {
  menu = open
  if (!open) {
    heardMenu = false
    fadeTheme()
  } else theme('menu')
}
export function enableSound() {
  if (!ctx) {
    try {
      ctx = new AudioContext()
      master = ctx.createGain()
      master.gain.value = 0.46
      let limiter = ctx.createDynamicsCompressor()
      master.connect(limiter)
      limiter.connect(ctx.destination)
      // A short stereo impulse gives flybys, bells and impacts a tail.
      // The dry mix stays local so rapid orders remain distinct.
      ambience = ctx.createConvolver()
      const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.86), ctx.sampleRate)
      for (let channel = 0; channel < 2; channel++) {
        const data = room.getChannelData(channel)
        for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 4
      }
      ambience.buffer = room
      const wet = ctx.createGain()
      wet.gain.value = 0.21
      ambience.connect(wet)
      wet.connect(master)
      noise = ctx.createBuffer(1, ctx.sampleRate * 1.1, ctx.sampleRate)
      let data = noise.getChannelData(0)
      for (let n = 0; n < data.length; n++) data[n] = Math.random() * 2 - 1
      configure(settings)
    } catch {
      ctx = null
      return
    }
  }
  if (menu) theme('menu')
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
function tone(hz, start, secs, vol = 0.18, type = 'sine', end = hz, channel = master, attack = 0.008) {
  let osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime + start
  osc.type = type
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + secs)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  osc.connect(gain)
  gain.connect(channel)
  if (channel === master) gain.connect(ambience)
  osc.start(t)
  osc.stop(t + secs + 0.01)
}
function rush(freq, secs, vol = 0.15, start = 0, end = 90, rise = 0.005, filter = 'lowpass') {
  let src = ctx.createBufferSource(),
    g = ctx.createGain(),
    f = ctx.createBiquadFilter(),
    t = ctx.currentTime + start
  src.buffer = noise
  f.type = filter
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(end, t + secs)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + rise)
  g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  src.connect(f)
  f.connect(g)
  g.connect(master)
  g.connect(ambience)
  src.start(t, Math.random() * Math.max(0, noise.duration - secs))
  src.stop(t + secs)
}
// A finite phrase, never a backing loop. The same intervals reappear
// with new harmony, tempo and instrumentation as a civilization advances.
export function theme(age) {
  if (!ctx || !settings.music || document.hidden) return
  const title = age === 'menu'
  if (title && heardMenu) return
  if (title) heardMenu = true
  fadeTheme()
  score = ctx.createGain()
  score.gain.value = 0.7
  score.connect(master)
  score.connect(ambience)
  const base = title
    ? 146.83
    : ([130.81, 146.83, 164.81, 174.61, 146.83, 196, 164.81, 130.81, 146.83, 164.81, 196][age] ?? 146.83)
  const beat = title ? 0.49 : 0.39 - age * 0.009
  const future = !title && age >= 7
  const freq = (semi) => base * 2 ** (semi / 12)
  const harmony = title ? [0, -5, -3, -7] : [0, age % 2 ? -3 : -5, 0]
  for (const [i, n] of harmony.entries()) {
    const start = i * 4 * beat
    for (const interval of [-12, 0, 7, 14]) {
      const hz = freq(n + interval)
      tone(hz, start, beat * 6.8, interval < 0 ? 0.17 : 0.072, 'sine', hz * 1.002, score, beat * 0.85)
    }
  }
  const phrase = title
    ? [
        [0, 7],
        [1, 14],
        [2.5, 16],
        [3.5, 19],
        [5, 14],
        [7, 9],
        [8, 12],
        [9.5, 19],
        [11, 21],
        [12, 16],
        [13, 14],
        [15, 12],
      ]
    : [
        [0, 0],
        [1, 7],
        [2, 12],
        [3.5, 14],
        [5, 9],
        [6, 7],
        [8, 12],
        [9, future ? 26 : 19],
      ]
  for (const [count, semi] of phrase) {
    const t = beat * count,
      hz = freq(semi)
    tone(hz, t, 2.1, 0.176, future ? 'sine' : 'triangle', hz, score, 0.022)
    tone(hz * (future ? 3.01 : 2.001), t, 1.28, 0.046, 'sine', hz * 2, score, 0.008)
    tone(hz * 0.998, t + beat * 0.75, 1.46, 0.056, 'sine', hz, score, 0.065)
  }
}
export function play(kind) {
  if (!ctx || !settings.effects) return
  let notes = (list, d = 0.08, v = 0.16) => list.forEach((h, i) => tone(h, i * d, 0.65, v, 'sine'))
  switch (kind) {
    case 'tap':
      tone(510, 0, 0.105, 0.16, 'sine', 290)
      break
    case 'sail':
      rush(440, 0.74, 0.26, 0, 1500, 0.12, 'bandpass')
      rush(1850, 0.65, 0.15, 0.16, 220, 0.12)
      tone(122, 0.1, 0.48, 0.1, 'sine', 76)
      break
    case 'flight':
      rush(210, 0.7, 0.23, 0, 2400, 0.18, 'bandpass')
      tone(53, 0, 0.6, 0.26, 'sine', 157, master, 0.14)
      tone(295, 0.055, 0.52, 0.08, 'triangle', 70, master, 0.1)
      break
    case 'forest':
      rush(5300, 0.37, 0.13, 0, 900, 0.04, 'bandpass')
      rush(4600, 0.22, 0.1, 0.125, 800, 0.048, 'bandpass')
      tone(125, 0, 0.15, 0.22, 'triangle', 66)
      tone(163, 0.14, 0.16, 0.14, 'triangle', 75)
      break
    case 'move':
      for (let i = 0; i < 3; i++) {
        rush(1200, 0.16, 0.25, i * 0.092)
        tone(128 + i * 23, i * 0.092, 0.15, 0.23, 'triangle', 72)
      }
      break
    case 'build':
      tone(180, 0, 0.21, 0.32, 'triangle', 84)
      rush(3100, 0.16, 0.14, 0.12)
      notes([440, 660, 880])
      break
    case 'coin':
      notes([784, 1174, 1568], 0.062, 0.12)
      break
    case 'heal':
      tone(440, 0, 0.24, 0.085, 'sine', 660)
      tone(880, 0.065, 0.36, 0.075, 'sine', 990)
      break
    case 'repair':
      rush(2400, 0.14, 0.08, 0, 630, 0.008, 'bandpass')
      tone(490, 0.06, 0.25, 0.085, 'triangle', 980)
      break
    case 'ready':
      notes([659, 988, 1318], 0.07, 0.11)
      tone(1976, 0.14, 0.55, 0.045)
      break
    case 'interference':
      for (const t of [0, 0.075, 0.15]) {
        rush(3600, 0.058, 0.15, t, 430, 0.005, 'bandpass')
        tone(900 - t * 3000, t, 0.065, 0.065, 'square', 175)
      }
      break
    case 'milestone':
      notes([392, 523, 659, 784, 1046], 0.06, 0.13)
      tone(262, 0, 0.74, 0.14, 'triangle', 392)
      break
    case 'tech':
      notes([493.88, 659.26, 987.77, 1318.51], 0.09)
      break
    case 'age':
    case 'victory':
      notes([220, 329.63, 440, 554.36, 659.26, 880, 1108.73], 0.115, 0.23)
      break
    case 'defeat':
      notes([293, 220, 164.81, 146.83], 0.22)
      break
    case 'zap':
      tone(1450, 0, 0.165, 0.155, 'triangle', 94)
      tone(985, 0.048, 0.22, 0.13, 'sine', 63)
      rush(5700, 0.16, 0.13, 0.09)
      tone(103, 0.13, 0.32, 0.25, 'sine', 45)
      break
    case 'orbital':
      for (const hz of [2050, 1610, 835]) tone(hz, 0, 0.37, 0.108, 'sine', 88, master, 0.086)
      rush(6500, 0.84, 0.52, 0.21, 115, 0.012)
      tone(170, 0.21, 0.89, 0.54, 'triangle', 34)
      tone(75, 0.235, 1.05, 0.36, 'sine', 38)
      break
    case 'launch':
      rush(170, 1, 0.32, 0, 2800, 0.34)
      tone(38, 0, 0.9, 0.3, 'triangle', 206, master, 0.21)
      tone(162, 0.08, 0.97, 0.09, 'sine', 1320, master, 0.17)
      break
    case 'land':
      rush(3300, 0.51, 0.28, 0, 340, 0.13)
      tone(650, 0, 0.38, 0.125, 'sine', 64)
      tone(137, 0.25, 0.47, 0.34, 'triangle', 41)
      rush(920, 0.5, 0.4, 0.25)
      break
    case 'promote':
      notes([392, 587.33, 783.99, 987.77], 0.102, 0.14)
      tone(196, 0, 0.88, 0.18, 'sine')
      break
    case 'bow':
      // A plucked string, the passing arrow, then a short wooden knock.
      tone(435, 0, 0.115, 0.23, 'triangle', 185)
      tone(876, 0, 0.09, 0.11, 'sine', 372)
      rush(4100, 0.24, 0.18, 0.025, 1250, 0.08, 'bandpass')
      tone(210, 0.19, 0.18, 0.29, 'triangle', 86)
      rush(1800, 0.12, 0.33, 0.19)
      break
    case 'salvo':
      rush(5400, 0.18, 0.46)
      tone(184, 0, 0.51, 0.44, 'triangle', 43)
      rush(810, 0.67, 0.5, 0.08, 135, 0.045)
      tone(91, 0.18, 0.55, 0.26, 'sine', 42)
      break
    case 'strike':
      rush(3200, 0.28, 0.42)
      tone(224, 0, 0.34, 0.5, 'triangle', 48)
      const clang = 1110 + Math.random() * 180
      tone(clang, 0.04, 0.15, 0.1, 'sine', 550)
      tone(clang * 1.42, 0.045, 0.31, 0.036, 'sine')
      break
    case 'power':
      notes([329, 493, 659, 987, 1318], 0.052)
      tone(120, 0, 0.65, 0.15, 'triangle', 875)
      break
    case 'jump':
      rush(3200, 1, 0.4)
      tone(128, 0, 0.9, 0.24, 'triangle', 1600)
      tone(960, 0.24, 0.8, 0.15, 'sine', 120)
      break
    case 'turn':
      notes([392, 493.88, 587.33], 0.115, 0.16)
      tone(110, 0, 0.6, 0.24, 'triangle', 80)
      break
    case 'space':
      notes([293.66, 440, 659.25], 0.12)
      break
    default:
      notes([520, 660], 0.05, 0.085)
  }
}
