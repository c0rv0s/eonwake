import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Use an audio clock without a device. Every sound source must have a finite
// lifetime, and menu interactions must never start music.
function mixer() {
  const voices = []
  const fades = []
  const noop = () => {}
  const param = () => ({
    setValueAtTime: noop,
    exponentialRampToValueAtTime(value) {
      this.target = value
    },
    setTargetAtTime: (value) => fades.push(value),
  })
  const source = () => {
    const voice = {
      connect: noop,
      frequency: param(),
      start: (t) => (voice.startTime = t),
      stop: (t) => (voice.endTime = t),
    }
    voices.push(voice)
    return voice
  }
  const context = {
    currentTime: 0,
    sampleRate: 8000,
    createBuffer: (_, samples) => ({
      getChannelData: () => new Float32Array(samples),
      duration: samples / 8000,
    }),
    createGain: () => ({ gain: param(), connect: noop }),
    createDynamicsCompressor: () => ({ connect: noop }),
    createConvolver: () => ({ connect: noop }),
    createBiquadFilter: () => ({ frequency: param(), connect: noop }),
    createOscillator: source,
    createBufferSource: source,
  }
  const scope = {
    AudioContext: function () {
      return context
    },
    document: { hidden: false },
  }
  const code = readFileSync(new URL('../Game/sound.mjs', import.meta.url), 'utf8')
  vm.runInNewContext(code.replaceAll('export ', ''), scope)
  return { scope, voices, fades }
}

test('enabling audio stays silent and returning to the menu fades gameplay music', () => {
  const { scope, voices, fades } = mixer()
  scope.configure({ music: true, effects: false })
  scope.enableSound()
  scope.enableSound()
  scope.configure({ music: true, effects: false })
  scope.play('tap')
  assert.equal(voices.length, 0)
  scope.theme(0)
  const count = voices.length
  assert(count > 0)
  scope.fadeTheme()
  scope.enableSound()
  assert.deepEqual(fades, [0])
  assert.equal(voices.length, count)
})

test('era phrases and field effects play independently and never loop', () => {
  const { scope, voices } = mixer()
  scope.enableSound()
  for (const age of [0, 5, 8, 10]) scope.theme(age)
  assert.equal(voices.length, 0)
  for (const kind of [
    'tap',
    'turn',
    'build',
    'grow',
    'coin',
    'tech',
    'victory',
    'move',
    'forest',
    'sail',
    'flight',
    'strike',
    'bow',
    'salvo',
    'zap',
    'launch',
    'orbital',
    'land',
    'promote',
    'heal',
    'repair',
    'ready',
    'interference',
    'milestone',
  ]) {
    scope.play(kind)
    const cue = voices.splice(0)
    assert(cue.length >= 2 && cue.every((v) => v.endTime > v.startTime && v.endTime < 2), kind)
  }
  scope.configure({ music: true, effects: false })
  for (let age = 0; age <= 10; age++) {
    scope.theme(age)
    const phrase = voices.splice(0)
    assert(phrase.length && phrase.every((v) => v.endTime > v.startTime && v.endTime < 6), age)
  }
})

test('growth climbs with the level, including high markets, and follows the effects setting', () => {
  const { scope, voices } = mixer()
  scope.enableSound()
  let previous = 0
  for (const level of [1, 2, 3, 4, 5, 6, 7, 8, 14]) {
    scope.play('grow', level)
    const highest = Math.max(...voices.splice(0).map((v) => v.frequency.target).filter(Number.isFinite))
    assert(level > 8 ? highest === previous : highest > previous)
    previous = highest
  }
  scope.configure({ effects: false, music: true })
  scope.play('grow', 5)
  assert.equal(voices.length, 0)
})

test('first contact plays one distinct greeting per lineage and respects music settings', () => {
  const { scope, voices, fades } = mixer()
  const ids = Array.from({ length: 10 }, (_, i) => i)
  scope.enableSound()
  scope.contactMusic(ids)
  assert.equal(voices.length, 0)
  scope.configure({ music: true, effects: false })
  const rhythms = new Set()
  for (const id of ids) {
    scope.contactMusic([id, id])
    const cue = voices.splice(0)
    assert(cue.length && cue.every(v => v.endTime > v.startTime && v.endTime < 3))
    const tick = 60 / 104 / 4
    const start = Math.min(...cue.map(v => v.startTime))
    const onsets = cue.map(v => Math.round((v.startTime - start) / tick))
    for (const beat of [0, 4, 8, 12]) assert(onsets.includes(beat), id)
    assert.deepEqual(onsets.filter(t => t < 4), onsets.filter(t => t >= 8 && t < 12).map(t => t - 8))
    rhythms.add(onsets.join())
  }
  assert.equal(rhythms.size, ids.length)
  scope.contactMusic(ids)
  assert(voices.some(v => v.startTime > 5))
  assert(voices.every(v => v.endTime < 7))
  scope.configure({ music: false, effects: true })
  assert.equal(fades.length, 11)
})
