// Synthesized effects. Schedule notes on the audio clock so frame rate cannot shift the beat.
let ctx, master, score, noise, ambience
let settings = { effects: true, music: false }
export function configure(prefs) {
  settings = { ...prefs }
  if (!settings.music) fadeTheme()
}
export function fadeTheme() {
  if (!score) return
  score.gain.setTargetAtTime(0, ctx.currentTime, 0.09)
  score = null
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
      wet.gain.value = 0.13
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
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
function tone(hz, start, secs, vol = 0.18, type = 'sine', end = hz, channel = master, attack = 0.008, glide = secs, hold = 0) {
  let osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime + start
  osc.type = type
  osc.frequency.setValueAtTime(hz, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + glide)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + attack)
  if (hold > attack) gain.gain.exponentialRampToValueAtTime(vol * 0.8, t + hold)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  osc.connect(gain)
  gain.connect(channel)
  if (channel === master) gain.connect(ambience)
  osc.start(t)
  osc.stop(t + secs + 0.01)
}
function rush(freq, secs, vol = 0.15, start = 0, end = 90, rise = 0.005, filter = 'lowpass', channel = master) {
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
  g.connect(channel)
  if (channel === master) g.connect(ambience)
  src.start(t, Math.random() * Math.max(0, noise.duration - secs))
  src.stop(t + secs)
}
// The skin settles in the first few milliseconds. Higher modes die away first.
function drum(hz, t, level, channel = master) {
  const pitch = hz * (0.98 + Math.random() * 0.04)
  const length = hz < 110 ? 0.62 : 0.32
  tone(pitch * 1.65, t, length, level, 'sine', pitch, channel, 0.002, 0.032)
  tone(pitch * 2.08, t, length * 0.55, level * 0.48, 'sine', pitch * 1.59, channel, 0.002, 0.021)
  rush(2600, 0.094, level * 0.86, t, 470, 0.002, 'lowpass', channel)
}

function wood(hz, t, level, channel = master, length = 0.15) {
  tone(hz, t, length, level, 'sine', hz, channel, 0.002)
  tone(hz * 2.76, t, length * 0.38, level * 0.48, 'sine', hz * 2.76, channel, 0.001)
  rush(3900, 0.055, level, t, 970, 0.001, 'bandpass', channel)
}

function startScore() {
  fadeTheme()
  score = ctx.createGain()
  score.gain.value = 0.7
  score.connect(master)
  score.connect(ambience)
}

// Two-beat motifs. Repeat the pickup and resolve on the last beat.
const greetings = [
  // Sunfolk — doubled lute strings and shaker.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => {
      drum(strong ? 104 : 198, t, 0.26, score)
      air(t, 6200, 3000, 0.17, 0.2)
    }, t => air(t, 5700, 2600, 0.12, 0.14))
    motif([[0, 294], [2, 311], [3, 370], [4, 440], [6, 370]], (t, hz, end) => {
      note(t, hz, end ? 0.87 : 0.48, 0.3, 'triangle')
      note(t + 0.008, hz * 1.008, 0.38, 0.16)
      note(t, hz * 3, 0.16, 0.09)
    })
  },
  // Sporekin — shell clicks over a pulsing wing buzz.
  ({ motif, pulse, note }) => {
    pulse((t, strong) => wood(strong ? 196 : 294, t, 0.35, score, 0.35),
      t => note(t, 196, 0.19, 0.09, 'sawtooth', 202, 0.018, 0.055))
    motif([[0, 588], [1, 784], [3, 588], [4, 392], [5, 392]], (t, hz, end) => {
      wood(hz, t, 0.29, score, end ? 0.48 : 0.19)
    })
  },
  // Stormborn — rolling toms with a thunder backbeat.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => {
      drum(strong ? 76 : 98, t, 0.42, score)
      if (!strong) {
        air(t, 5800, 420, 0.26, 0.4, 0.002)
        note(t, 128, 0.67, 0.25, 'triangle', 45)
      }
    })
    motif([[0, 147], [2, 220], [3, 220], [4, 110], [6, 165], [7, 196]],
      (t, hz) => drum(hz, t, 0.32, score))
  },
  // Sylvans — wooden flute over hollow log taps.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => wood(strong ? 196 : 294, t, 0.31, score, 0.4),
      t => air(t, 4600, 1300, 0.22, 0.17))
    motif([[0, 587], [2, 659], [4, 880], [7, 784]], (t, hz, end, step) => {
      const length = end ? 0.72 : step === 7 ? 0.15 : 0.32
      air(t, 3100, 1600, length, 0.13)
      note(t, hz * 0.976, length, 0.19, 'sine', hz, 0.016, length * 0.5, 0.048)
      note(t, hz * 2, length, 0.044)
    })
  },
  // Starfarers — octave bass and syncopated fifths.
  ({ motif, pulse, note }) => {
    pulse((t, strong) => note(t, strong ? 98 : 147, 0.42, 0.32, 'triangle'),
      t => note(t, 392, 0.24, 0.12))
    motif([[0, 392], [3, 587], [4, 784], [6, 1175]], (t, hz, end) => {
      note(t, hz, end ? 0.95 : 0.44, 0.21, 'sine', hz, 0.012, 0.064)
      note(t, hz * 1.5, 0.54, 0.08, 'sine', hz * 1.51, 0.03)
    })
  },
  // Tidecallers — conch and offbeat water drops.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => {
      drum(strong ? 82 : 123, t, 0.33, score)
      air(t, 1100, 3600, 0.44, 0.26, 0.065)
    }, t => note(t, 330, 0.15, 0.17, 'sine', 920))
    motif([[0, 165], [3, 220], [4, 247]], (t, hz, end, step) => {
      const length = end ? 0.76 : step === 3 ? 0.17 : 0.43
      for (const [i, level] of [0.21, 0.13, 0.08].entries()) {
        const pitch = hz * (i + 1)
        note(t, pitch * 0.91, length, level, 'sine', pitch, 0.024, length * 0.46, 0.078)
      }
    })
  },
  // Ironclad — hammer and anvil.
  ({ motif, pulse, note, air }) => {
    pulse(t => {
      air(t, 5900, 740, 0.13, 0.43, 0.002)
      note(t, 172, 0.43, 0.47, 'triangle', 71)
    })
    motif([[0, 389], [2, 389], [4, 519], [6, 389], [7, 519]], (t, hz, end) => {
      for (const [i, ratio] of [1, 2.39, 3.96, 6.14].entries()) {
        note(t, hz * ratio, (end ? 1 : 0.56) - i * 0.1, 0.21 / (i + 1))
      }
    })
  },
  // Veilborn — whispered echoes between low string accents.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => note(t, strong ? 110 : 165, 0.52, 0.29, 'triangle'),
      t => air(t, 620, 3100, 0.28, 0.23, 0.085))
    motif([[0, 440], [2, 415], [4, 330], [6, 247]], (t, hz, end) => {
      for (const ratio of [1, 1.008]) {
        note(t, hz * ratio, end ? 0.8 : 0.38, 0.14, 'triangle', hz * ratio, 0.035, 0.09)
      }
      note(t + 0.144, hz / 2, 0.3, 0.11)
    })
  },
  // Rimewalkers — ice fractures and descending glass chimes.
  ({ motif, pulse, note, air }) => {
    pulse((t, strong) => {
      air(t, 8100, 3400, 0.1, 0.34, 0.001)
      wood(strong ? 196 : 294, t, 0.23, score, 0.37)
    })
    motif([[0, 784], [1, 1568], [2, 1175], [4, 587], [6, 392]], (t, hz, end) => {
      note(t, hz, end ? 1.04 : 0.53, 0.17)
      note(t, hz * 1.004, 0.54, 0.11)
      note(t, hz * 3.8, 0.21, 0.038)
    })
  },
  // Beastfolk — galloping hides and a low horn.
  ({ motif, pulse, note }) => {
    pulse(t => drum(81, t, 0.42, score), t => drum(143, t, 0.29, score))
    motif([[0, 110], [3, 165], [4, 147], [7, 165]], (t, hz, end, step) => {
      const length = end ? 0.74 : step % 4 ? 0.16 : 0.4
      drum(182, t, 0.19, score)
      note(t, hz, length, 0.19, 'triangle', hz * 0.97, 0.018, length * 0.38)
      note(t, hz * 2, length, 0.085, 'sawtooth', hz * 1.94, 0.023, length * 0.38)
    })
  },
]

export function contactMusic(lineages) {
  if (!ctx || !settings.music || document.hidden) return
  const calls = [...new Set(lineages)].map(id => greetings[id]).filter(Boolean)
  if (!calls.length) return
  startScore()
  const steps = calls.length <= 2 ? 16 : calls.length <= 5 ? 8 : 4
  const tick = 60 / 104 / 4
  const note = (t, hz, length, level, wave = 'sine', end = hz, attack = 0.003, hold = 0, glide = length) =>
    tone(hz, t, length, level, wave, end, score, attack, glide, hold)
  const air = (t, hz, end, length, level, rise = 0.012) =>
    rush(hz, length, level, t, end, rise, 'bandpass', score)
  for (const [i, call] of calls.entries()) {
    const time = step => 0.035 + (i * steps + step) * tick
    const pulse = (beat, offbeat) => {
      for (let step = 0; step < steps; step += 4) {
        beat(time(step), step % 8 === 0)
        if (step + 4 < steps) offbeat?.(time(step + 2))
      }
    }
    const motif = (notes, strike) => {
      for (let bar = 0; bar < steps; bar += 8) {
        for (const [step, hz] of notes) {
          if (bar + step >= steps) break
          const end = bar === 8 && step === 4
          strike(time(bar + step), end ? notes[0][1] : hz, end, step)
          if (end) break
        }
      }
    }
    call({ motif, pulse, note, air })
  }
}

export function theme(age) {
  if (!ctx || !settings.music || document.hidden) return
  startScore()
  const base = ([130.81, 146.83, 164.81, 174.61, 146.83, 196, 164.81, 130.81, 146.83, 164.81, 196][age] ?? 146.83)
  const beat = 60 / (106 + age * 1.4)
  const bars = 2
  // Interlock the 3-3-2 bass pattern with offbeat slaps and a swung shaker.
  for (let bar = 0; bar < bars; bar++) {
    const at = (step) => 0.025 + (bar * 4 + step / 4) * beat
    const last = bar === bars - 1
    for (const step of [0, 6, 12]) drum(base / 2, at(step), step ? 0.36 : 0.49, score)
    for (const step of last ? [3, 7, 9, 10] : [3, 8, 11, 14]) {
      drum(step % 2 ? 213 : 158, at(step) + 0.009, step === 3 ? 0.22 : 0.3, score)
    }
    for (let i = 0; i < (last ? 7 : 8); i++) {
      const off = i % 2
      rush(6600, 0.14, off ? 0.125 : 0.065, at(i * 2) + off * 0.015, 3200, 0.018, 'bandpass', score)
    }
    const call = [[0, 12], [3, 15], [6, 19], [10, 15], [12, 22], [15, 19]]
    const answer = [[2, 19], [5, 17], [8, 15], [10, 7], [12, 12]]
    for (const [step, semi] of bar % 2 ? answer : call) {
      const hz = base * 2 ** (semi / 12)
      wood(hz, at(step), 0.29, score, step === 12 ? 0.82 : 0.46)
      if (step === 12) wood(hz / 2, at(step) + 0.017, 0.21, score, 0.65)
      if (age >= 7) tone(hz * 3.02, at(step), 0.42, 0.05, 'sine', hz * 3, score)
    }
  }
}
export function play(kind, level = 1) {
  if (!ctx || !settings.effects) return
  let notes = (list, d = 0.08, v = 0.16) => list.forEach((h, i) => wood(h, i * d, v * 1.3, master, 0.42))
  switch (kind) {
    case 'tap':
      wood(405 + Math.random() * 38, 0, 0.19)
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
        drum([148, 182, 115][i], i * 0.092, i === 1 ? 0.14 : 0.23)
      }
      break
    case 'build':
      drum(89, 0, 0.41)
      wood(235, 0.12, 0.29)
      rush(3100, 0.16, 0.14, 0.12)
      notes([440, 660, 880])
      break
    case 'grow': {
      const pitch = [262, 294, 330, 392, 440, 523, 587, 659][Math.min(8, level) - 1]
      wood(172, 0, 0.25)
      rush(340, 0.38, 0.18, 0, 3400, 0.16, 'bandpass')
      tone(pitch / 2, 0, 0.45, 0.21, 'triangle', pitch, master, 0.055, 0.19, 0.16)
      tone(pitch, 0.07, 0.43, 0.15, 'sine', pitch * 1.5, master, 0.06, 0.15, 0.14)
      tone(pitch * 2, 0.23, 0.51, 0.14)
      tone(pitch * 3, 0.26, 0.32, 0.055)
      break
    }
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
      drum(94, 0, 0.36)
      notes([392, 523, 659, 784, 1046], 0.06, 0.13)
      tone(262, 0, 0.74, 0.14, 'triangle', 392)
      break
    case 'tech':
      drum(136, 0, 0.36)
      notes([493.88, 659.26, 987.77, 1318.51], 0.09)
      break
    case 'age':
    case 'victory':
      drum(82, 0, 0.36)
      notes([220, 329.63, 440, 554.36, 659.26, 880, 1108.73], 0.115, 0.23)
      break
    case 'defeat':
      drum(74, 0, 0.36)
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
      drum(89, 0.25, 0.36)
      rush(3300, 0.51, 0.28, 0, 340, 0.13)
      tone(650, 0, 0.38, 0.125, 'sine', 64)
      tone(137, 0.25, 0.47, 0.34, 'triangle', 41)
      rush(920, 0.5, 0.4, 0.25)
      break
    case 'promote':
      drum(98, 0, 0.36)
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
      drum(104, 0, 0.36)
      rush(3200, 0.28, 0.42)
      tone(224, 0, 0.34, 0.5, 'triangle', 48)
      const clang = 1110 + Math.random() * 180
      tone(clang, 0.04, 0.15, 0.1, 'sine', 550)
      tone(clang * 1.42, 0.045, 0.31, 0.036, 'sine')
      break
    case 'power':
      drum(114, 0, 0.36)
      notes([329, 493, 659, 987, 1318], 0.052)
      tone(120, 0, 0.65, 0.15, 'triangle', 875)
      break
    case 'jump':
      rush(3200, 1, 0.4)
      tone(128, 0, 0.9, 0.24, 'triangle', 1600)
      tone(960, 0.24, 0.8, 0.15, 'sine', 120)
      break
    case 'turn':
      drum(162, 0, 0.31)
      drum(215, 0.096, 0.24)
      drum(82, 0.24, 0.46)
      wood(491, 0.24, 0.25, master, 0.47)
      break
    case 'space':
      notes([293.66, 440, 659.25], 0.12)
      break
    default:
      notes([520, 660], 0.05, 0.085)
  }
}
