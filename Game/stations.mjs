import { disc, line, shape, aura, ellipse } from './cosmos.mjs'

const tau = Math.PI * 2
const steel = '#89a9c7',
  light = '#e8fbff',
  shade = '#35496b',
  dark = '#162641'

// Project segmented collector bands on three inclined great circles.
// The star is painted between the far and near hemispheres.
export function dyson(c, x, y, r, tint, progress, front) {
  c.save()
  c.translate(x, y)
  c.scale(r / 20, r / 20)
  const panels = []
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI) / 3 - 0.34
    const cos = Math.cos(angle),
      sin = Math.sin(angle)
    function point(a, w) {
      const u = Math.cos(a) * 26,
        v = Math.sin(a) * 9 + w
      return [u * cos - v * sin, u * sin + v * cos]
    }
    for (let j = 0; j < 24; j++) {
      if (j < 12 !== front || ((j % 12) + 2 * i) / 16 >= progress) continue
      const a = (j * tau) / 24,
        b = a + tau / 24
      panels.push({ point, a, b, j, z: Math.sin((a + b) / 2) })
    }
  }
  for (const { point, a, b, j, z } of panels.sort((p, q) => p.z - q.z)) {
    const d = 1.4 + Math.abs(z) * 0.6
    const [x, y] = point(a, -d),
      [u, v] = point(b, -d)
    shape(c, dark, [x, y], [u, v], point(b, d), point(a, d))
    shape(
      c,
      front ? shade : '#213455',
      point(a + 0.015, -d),
      point(b - 0.015, -d),
      point(b - 0.015, 0.6),
      point(a + 0.015, 0.6),
    )
    line(c, x, y, u, v, front ? light : steel, 0.85)
    line(c, ...point(a, d - 0.6), ...point(b, d - 0.6), tint, 0.86)
    if (j % 3 === 0) {
      line(c, x, y, ...point(a, d), steel, 1.5)
      disc(c, ...point(a, 0), 1.12, light)
    }
  }
  c.restore()
}

function tower(c, x, y, w, h, col, trim) {
  const z = y - h,
    d = w * 0.47
  shape(c, col, [x - w, z], [x, z + d], [x, y + d], [x - w, y])
  shape(c, shade, [x, z + d], [x + w, z], [x + w, y], [x, y + d])
  shape(c, light, [x - w, z], [x, z - d], [x + w, z], [x, z + d])
  line(c, x - w, z + 1.5, x, z + d + 1.5, trim, 1.4)
  line(c, x, z + d + 1.5, x + w, z + 1.5, trim, 1.4)
}

export function extractor(c, tint, progress) {
  c.save()
  c.translate(12, -11)
  c.scale(progress, progress)
  line(c, -10, 12, -5, 0, dark, 5)
  line(c, -10, 12, -5, 0, '#ffb33d', 2)
  tower(c, 0, 6, 16, 6, '#c37b37', tint)
  for (const i of [-1, 1]) {
    line(c, i * 9, -2, i * 19, 4, dark, 5)
    line(c, i * 9, -3, i * 19, 3, '#ffc75d', 2)
    tower(c, i * 17, 6, 3, 6, steel, tint)
  }
  tower(c, 0, 0, 8, 7, steel, dark)
  for (const i of [-1, 1]) {
    tower(c, i * 6, -2, 3.8, i === -1 ? 14 : 10, '#f7a43d', dark)
    tower(c, i * 6, 5, 3, 6, '#ffce77', shade)
  }
  tower(c, 0, 1, 4, 8, steel, tint)
  line(c, 0, -8, 0, -19, dark, 1.7)
  disc(c, 0, -19, 1.7, tint)
  c.restore()
}

export function bastion(c, tint, built, progress) {
  c.save()
  c.rotate(-0.13)
  aura(c, 0, 0, 33, tint + '55')
  ellipse(c, 13, 16, 0, tau, dark, 7)
  ellipse(c, 12, 16, 0, tau, steel, 4)
  ellipse(c, 10, 14, 0, tau, tint, 1.4)
  if (built) {
    aura(c, 0, 0, 16, tint + 'bf')
    for (let i = 0; i < 3; i++) ellipse(c, 3 + i * 2, 5 + i * 3, 0, tau, tint + '8d', 1)
    shape(c, light, [0, -11], [2, 0], [0, 11], [-2, 0])
    c.scale(progress, progress)
    for (const side of [-1, 1]) {
      tower(c, side * 14, 9, 6, 19, steel, tint)
      tower(c, side * 14, -10, 4, 8, shade, tint)
      tower(c, side * 10, 14, 5, 8, shade, '#ffb04d')
    }
    tower(c, 0, 19, 10, 6, shade, tint)
  } else {
    for (const i of [-1, 1]) tower(c, i * 12, 6, 4, 9, shade, steel)
  }
  c.restore()
}

export function relic(c, site) {
  const tint = site.remaining ? ['#bf95ff', '#67f5ff', '#ff9947', '#7affe2'][site.variant] : '#79859a'
  aura(c, 0, 0, 39, tint + '82')
  c.rotate([-0.46, 0.14, 0.38, -0.1][site.variant])
  if (site.variant === 1 || site.variant === 3) {
    for (const i of site.variant === 1 ? [0] : [-1, 1, 0]) {
      const x = i * 13,
        size = i ? 12 : 21,
        w = site.variant === 1 ? 15 : 6
      shape(c, shade, [x - w, 0], [x, -size], [x + w, 0], [x, size])
      shape(c, steel, [x - w, 0], [x, -size], [x, 4])
      shape(c, dark, [x - w, 0], [x, size], [x, 4])
      line(c, x, -size, x + w, 0, tint, 1.8)
      line(c, x - w, 0, x, 4, tint, 1.7)
    }
  }
  const wide = site.variant === 2
  if (wide) c.rotate(-0.65)
  for (let i = 0; i < 10; i++) {
    if ((site.variant === 3 && i % 2) || (!site.remaining && i % 3 === 1)) continue
    const a = (i * tau) / 10,
      b = a + 0.54
    const rx = wide ? 24 : 15,
      ry = wide ? 9 : 23
    ellipse(c, rx + 1, ry + 1, a, b, dark, 7)
    ellipse(c, rx, ry, a, b, steel, 4.6)
    ellipse(c, rx - 2, ry - 2, a, b, shade, 3)
    ellipse(c, rx - 3, ry - 3, a, b, tint, 1.4)
    if (i % 2 === 0) disc(c, rx * Math.cos(a), ry * Math.sin(a), 1.6, light)
  }
  if (wide) {
    ellipse(c, 13, 17, 0, tau, shade, 4)
    ellipse(c, 12, 16, 0, tau, tint, 1.9)
  }
  if (site.remaining) {
    aura(c, 0, 0, 14, tint)
    shape(c, light, [0, -10], [2, -2], [7, 0], [2, 2], [0, 10], [-2, 2], [-7, 0], [-2, -2])
  }
}
