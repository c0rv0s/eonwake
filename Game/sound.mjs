// Synthesized effects. Schedule notes on the audio clock so frame rate cannot shift the beat.
let ctx,
  master,
  score,
  noise,
  bar = 0,
  loop
let settings = { effects: true, music: false }
export function configure(prefs) {
  settings = prefs
  if (!ctx) return
  if (!settings.music && loop) {
    clearInterval(loop)
    loop = null
    score.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
  }
  if (settings.music && !loop) {
    score.gain.setTargetAtTime(0.65, ctx.currentTime, 0.12)
    measure()
    loop = setInterval(measure, 4000)
  }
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
      score = ctx.createGain()
      score.connect(master)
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
  osc.start(t)
  osc.stop(t + secs + 0.01)
}
function rush(freq, secs, vol = 0.15, start = 0) {
  let src = ctx.createBufferSource(),
    g = ctx.createGain(),
    f = ctx.createBiquadFilter(),
    t = ctx.currentTime + start
  src.buffer = noise
  f.type = 'lowpass'
  f.frequency.setValueAtTime(freq, t)
  f.frequency.exponentialRampToValueAtTime(90, t + secs)
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + secs)
  src.connect(f)
  f.connect(g)
  g.connect(master)
  src.start(t)
  src.stop(t + secs)
}
function measure() {
  if (document.hidden || ctx.state !== 'running') return
  let seq = [
    [146.83, 220, 277.18, 329.63],
    [110, 164.81, 246.94, 277.18],
    [123.47, 185, 220, 293.66],
    [98, 146.83, 220, 246.94],
  ][bar++ % 4]
  seq.forEach((hz, i) => tone(hz, 0, 6.1, 0.084, 'sine', hz * 0.999, score, 0.72))
  for (let i of [0, 2, 3, 5, 7]) {
    let hz = seq[(i + bar) % 4] * 2
    tone(hz, i * 0.5, 2.7, 0.045, 'triangle', hz, score, 0.023)
    tone(hz, i * 0.5 + 0.215, 2.4, 0.025, 'sine', hz, score, 0.04)
  }
}
export function play(kind) {
  if (!ctx || !settings.effects) return
  let notes = (list, d = 0.08, v = 0.16) => list.forEach((h, i) => tone(h, i * d, 0.65, v, 'sine'))
  switch (kind) {
    case 'tap':
      tone(510, 0, 0.105, 0.16, 'sine', 290)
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
    case 'strike':
      rush(3200, 0.28, 0.42)
      tone(224, 0, 0.34, 0.5, 'triangle', 48)
      tone(1200, 0.04, 0.15, 0.1, 'sine', 550)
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
