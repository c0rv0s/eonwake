import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

// Use an audio clock without a device. Every sound source must have a finite
// lifetime, and the title screen must not retrigger the theme on every click.
function mixer() {
  const voices = []
  const fades = []
  const noop = () => {}
  const param = () => ({
    setValueAtTime: noop,
    exponentialRampToValueAtTime: noop,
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

test('menu theme plays once per visit, responds to settings, and ends on its own', () => {
  const { scope, voices, fades } = mixer()
  scope.titleAudio(true)
  scope.enableSound()
  assert.equal(voices.length, 0)
  scope.configure({ music: true, effects: false })
  const size = voices.length
  assert(size > 0)
  scope.enableSound()
  scope.titleAudio(true)
  scope.play('orbital')
  assert.equal(voices.length, size)
  assert(voices.every((v) => v.endTime > v.startTime && v.endTime < 10))
  scope.configure({ music: false, effects: true })
  assert.deepEqual(fades, [0])
  scope.configure({ music: true, effects: true })
  assert.equal(voices.length, size * 2)
  scope.titleAudio(false)
  assert.deepEqual(fades, [0, 0])
})

test('era phrases and field effects play independently and never loop', () => {
  const { scope, voices } = mixer()
  scope.enableSound()
  for (const age of [0, 5, 8, 10]) scope.theme(age)
  assert.equal(voices.length, 0)
  for (const kind of [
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
