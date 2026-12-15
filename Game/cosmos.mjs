import { random } from './engine.mjs'

const tau = 2 * Math.PI
export function disc(c, x, y, r, fill, edge, width = 1) {
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (edge) {
    c.strokeStyle = edge
    c.lineWidth = width
    c.stroke()
  }
}
export function line(c, x, y, u, v, color, width = 1) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.lineWidth = width
  c.strokeStyle = color
  c.stroke()
}
export function shape(c, color, ...pts) {
  c.beginPath()
  for (const [i, p] of pts.entries()) c[i ? 'lineTo' : 'moveTo'](...p)
  c.closePath()
  c.fillStyle = color
  c.fill()
}
export function aura(c, x, y, r, tint) {
  const glow = c.createRadialGradient(x, y, 0, x, y, r)
  glow.addColorStop(0, tint)
  glow.addColorStop(1, tint.slice(0, 7) + '00')
  disc(c, x, y, r, glow)
}
// Static value noise gives the dust clouds depth without adding animation.
// Keep only the latest texture in memory. No map state lives on this canvas.
let dust
export function skyDust(c, v, seed) {
  const doc = c.canvas?.ownerDocument
  if (!doc) return
  if (dust?.seed !== seed) {
    const el = doc.createElement('canvas')
    const w = (el.width = 480),
      h = (el.height = 300)
    const paint = el.getContext('2d'),
      img = paint.createImageData(w, h),
      rng = random(132 + seed * 131)
    const field = Float32Array.from({ length: 65536 }, rng)
    const mix = (a, b, f) => a + (b - a) * f * f * (3 - 2 * f)
    const noise = (x, y) => {
      const ix = Math.floor(x),
        iy = Math.floor(y),
        i = ix + iy * 256
      const row = (k) => mix(field[k & 65535], field[(k + 1) & 65535], x - ix)
      return mix(row(i), row(i + 256), y - iy)
    }
    for (let y = 0, i = 0; y < h; y++)
      for (let x = 0; x < w; x++, i += 4) {
        const a = x / 64,
          b = y / 57 + Math.sin(a * 0.94) * 0.83
        const bend = noise(a + 31, b + 7) * 1.65
        let n = 0
        for (let f = 1; f <= 64; f *= 2)
          n += noise((a + bend * 0.43) * f, (b - bend * 0.56) * f) / Math.pow(f, 0.76)
        const d = Math.max(0, n - 0.85) ** 1.55
        const t = noise(a * 0.63 + 19, b * 0.74)
        const warm = Math.max(0, t - 0.44) * 2.2,
          cool = 1 - warm
        const edge = 1 - Math.min(1, Math.abs(n - 1.42) * 16)
        const bright = seed === -1 ? 1.18 : 0.76
        img.data[i] = 6 + (22 + 165 * warm) * d * bright + edge * 11
        img.data[i + 1] = 10 + (34 + 100 * cool * cool) * d * bright + edge * 9
        img.data[i + 2] = 29 + (136 + 51 * Math.sin(t * 3.14)) * d * bright + edge * 20
        img.data[i + 3] = 154 + 52 * d
      }
    paint.putImageData(img, 0, 0)
    dust = { seed, el }
  }
  // Crop the dust cloud to the frame so a tall display keeps its texture.
  const scale = Math.max(v.width / dust.el.width, v.height / dust.el.height)
  const w = dust.el.width * scale,
    h = dust.el.height * scale
  c.drawImage(dust.el, (v.width - w) / 2, (v.height - h) / 2, w, h)
  const rng = random(3184 + seed)
  for (let i = 0; i < (v.width * v.height) / 2230; i++) {
    const x = rng() * v.width,
      y = rng() * v.height
    if (i % 11 === 0) aura(c, x, y, 6, i % 2 ? '#9fedff73' : '#ffe3b369')
    if (i % 37 === 0) {
      line(c, x - 2, y, x + 2, y, '#cffaff9f', 0.65)
      line(c, x, y - 3, x, y + 3, '#cffaff9f', 0.65)
    }
    disc(c, x, y, 0.3 + rng() * 0.7, i % 3 ? '#f8f9ff99' : '#8fd0ffaa')
  }
  v.ambient?.push((time, fx) => {
    const phase = time / 6.7 + seed * 0.23 + 1
    const t = (phase % 1) * 7
    if (t >= 1) return
    const rng = random(1417 + Math.floor(phase))
    const x = (0.28 + rng() * 0.62) * v.width - 196 * t
    const y = (0.08 + rng() * 0.66) * v.height + 84 * t
    fx.globalAlpha = Math.sin(t * Math.PI) * 0.78
    const trail = fx.createLinearGradient(x, y, x + 70, y - 30)
    trail.addColorStop(0, '#e1fbff')
    trail.addColorStop(1, '#72ceff00')
    line(fx, x, y, x + 70, y - 30, trail, 1.4)
    aura(fx, x, y, 7, '#afffffbd')
    disc(fx, x, y, 1.4, '#ffffff')
  })
}
export function ellipse(c, r, w, start, end, color, stroke) {
  c.beginPath()
  c.ellipse(0, 0, r, w, 0, start, end)
  c.strokeStyle = color
  c.lineWidth = stroke
  c.stroke()
}

export const suns = ['#ffac36', '#46caff', '#ff553a', '#bf70ff', '#ffdc70']
const cores = ['#ffe453', '#a8f6ff', '#ff9060', '#ffbeff', '#fff6b8']
export function starCore(c, v, x, y, radius, id) {
  const type = id % suns.length
  const color = suns[type]
  const r = radius * [1, 0.83, 1.12, 0.79, 0.95][type]
  c.save()
  c.translate(x, y)
  aura(c, 0, 0, r * 6.1, color + '39')
  aura(c, 0, 0, r * 2.8, color + '99')
  aura(c, 0, 0, r * 1.5, cores[type] + 'bc')
  const rng = random(2077 + id)
  if (type === 1 || type === 3) {
    c.save()
    c.rotate(type === 1 ? 0.2 : -1.15)
    for (const sign of [-1, 1]) {
      shape(c, color + '88', [0, -r * 0.48], [sign * r * 3.6, 0], [0, r * 0.48])
      shape(c, '#ffffffbb', [0, -r * 0.13], [sign * r * 2.8, 0], [0, r * 0.13])
    }
    c.restore()
  }
  for (let i = 0; i < 97; i++) {
    c.rotate(tau / 97)
    const h = 1.06 + Math.pow(rng(), 3) * 0.38
    shape(
      c,
      i % 5 ? color + '59' : '#fffacf63',
      [-r * 0.09, r * 0.93],
      [0.05 * r, r * h],
      [r * 0.08, r * 0.95],
    )
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
  g.addColorStop(0, '#fffff6')
  g.addColorStop(0.58, cores[type])
  g.addColorStop(0.91, color)
  g.addColorStop(1, '#fffcc4')
  disc(c, 0, 0, r, g, '#fffbd5', 1.5)
  for (let i = 0; i < (r < 16 ? 38 : 310); i++) {
    const a = rng() * tau,
      d = Math.sqrt(rng()) * r * 0.985
    disc(c, Math.cos(a) * d, Math.sin(a) * d, r * (0.007 + rng() * 0.031), i % 3 ? '#ffffde8c' : color + 'ae')
  }
  c.restore()
  v.ambient?.push((time, fx) => {
    fx.translate(x, y)
    fx.scale(r, r)
    for (let j = 0; j < 3; j++) {
      const t = (time * 0.26 + j * 0.33) % 1
      const rise = Math.sin(t * Math.PI)
      fx.rotate(2.19 + id + time * 0.036)
      fx.globalAlpha = rise * 0.85
      fx.beginPath()
      fx.moveTo(0.96, -0.24)
      fx.bezierCurveTo(1 + rise * 0.69, -0.74, 1 + rise * 0.62, 0.45, 0.97, 0.19)
      fx.strokeStyle = color + '77'
      fx.lineWidth = 0.14
      fx.stroke()
      fx.strokeStyle = cores[type]
      fx.lineWidth = 0.053
      fx.stroke()
      aura(fx, 1 + rise * 0.42, -0.19, 0.41, color + 'ac')
    }
  })
}

export function singularity(c, v, x, y, size) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.19)
  c.scale(size, size)
  const rng = random(944)
  aura(c, 0, 0, 265, '#874acd8a')
  for (let i = 0; i < 80; i++) {
    const a = rng() * tau,
      r = 62 + rng() * 105
    ellipse(c, r, r * 0.89, a, a + rng() * 0.23, '#dfa7ff49', 0.75)
  }
  aura(c, 0, 0, 109, '#ffab5df2')
  // The far side of the disk bends up over the silhouette.
  for (let i = 0; i < 40; i++) {
    const r = 38 + rng() * 92
    ellipse(c, r, r * 0.18, 0, tau, '#ffab5534', 2)
    const start = Math.PI + rng() * 1.1
    const end = tau - rng() * 1.1
    ellipse(c, 48 + i * 0.86, 41 + i * 0.53, start, end, i % 3 ? '#ff9b426d' : '#ffefd180', 0.5 + rng())
    ellipse(c, 43 + i * 0.34, 42 + i * 0.18, 0.25, Math.PI - 0.25, '#ff8e5447', 0.5)
  }
  for (let i = 0; i < 260; i++) {
    const r = 46 + rng() * 95,
      a = rng() * tau
    ellipse(c, r, r * 0.15, a, a + rng() * 0.55, i % 3 ? '#ffb45295' : '#f7e3ca91', 0.52 + rng())
  }
  aura(c, 0, 0, 64, '#ffab4a')
  disc(c, 0, 0, 41, '#05010f', '#ff6d33', 3)
  disc(c, 0, 0, 38, '#010107', '#fff4d1', 2.4)
  for (let i = 0; i < 17; i++)
    ellipse(c, 65 + i * 3, 7 + i * 0.44, 0, Math.PI, i % 3 ? '#ffbd5ba9' : '#ffebc7bb', 2)
  v.ambient?.push((time, fx) => {
    fx.translate(x, y)
    fx.rotate(-0.19)
    fx.scale(size, size)
    for (let i = 0; i < (size < 0.5 ? 14 : 53); i++) {
      const r = 48 + ((i * 41) % 96)
      const a = (i * 2.4 + time * (57 / r) ** 1.5) % tau
      if (Math.sin(a) < 0 && Math.abs(Math.cos(a + 0.12) * r) < 44 + r * 0.12) continue
      ellipse(
        fx,
        r,
        r * 0.13,
        a,
        Math.min(a + 0.24, a > Math.PI ? tau : Math.PI),
        i % 4 ? '#fff6bcc2' : '#ff803da0',
        0.6 + (i % 3) * 0.65,
      )
      if (i % 6 === 0) aura(fx, r * Math.cos(a), r * 0.13 * Math.sin(a), 9, '#fff8d798')
    }
    for (let i = 0; i < 8; i++) {
      const a = (time * 1.2 + i * 2.2) % Math.PI
      ellipse(fx, 47 + i, 43 + i, Math.PI + a, Math.min(tau, Math.PI + a + 0.36), '#ffedba97', 1.7)
    }
  })
  c.restore()
}

// A long jump fades into the lane. Only an actual arrival lights the far gate.
export function hyperspace(c, [x, y], [u, v], t, jump) {
  const d = Math.hypot(u - x, v - y)
  const f = Math.min(1, Math.max(0, (t - 0.15) / 0.67))
  const head = (jump.transit ? 0.58 : 1) * d * f * f * (3 - 2 * f)
  c.save()
  c.translate(x, y)
  c.rotate(Math.atan2(v - y, u - x))
  const portal = (offset, progress) => {
    if (progress <= 0 || progress >= 1) return
    c.save()
    c.translate(offset, 0)
    c.globalAlpha = Math.sin(progress * Math.PI)
    const r = 10 + progress * 34
    aura(c, 0, 0, r * 1.35, jump.color + 'c9')
    ellipse(c, r * 0.52, r, 0, tau, '#deffff', 2.2)
    ellipse(c, r * 0.65, r * 1.15, 0, tau, jump.color, 1.3)
    c.restore()
  }
  portal(0, t * 2.2)
  if (!jump.transit) portal(d, (t - 0.62) / 0.38)
  c.globalAlpha = Math.min(1, (1 - t) * 5, jump.transit ? (1 - f) * 5 : 1)
  const tail = Math.max(0, head - d * 0.6)
  const stream = c.createLinearGradient(tail, 0, head + 1, 0)
  stream.addColorStop(0, jump.color + '00')
  stream.addColorStop(0.8, jump.color)
  stream.addColorStop(1, '#ffffff')
  for (let i = 0; i < Math.min(jump.count, 6); i++) {
    const offset = Math.ceil(i / 2) * (i % 2 ? -5 : 5)
    const h = head - Math.abs(offset) * Math.sin(f * Math.PI) * 1.8
    line(c, tail, offset, h, offset, stream, 2.4)
    disc(c, h, offset, 2, '#fff')
  }
  aura(c, head, 0, 23, jump.color + 'c8')
  c.restore()
}
