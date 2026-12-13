import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { execFileSync as run } from 'node:child_process'
const base = 'Native/Assets.xcassets/',
  dir = base + 'AppIcon.appiconset/',
  info = { author: 'xcode', version: 1 }
run('magick', [
  '-background',
  '#122541',
  'Native/Icon.svg',
  '-alpha',
  'off',
  '-depth',
  '8',
  '-resize',
  '1024x1024',
  'PNG24:' + dir + 'Eonwake.png',
])
const chunks = [],
  codes = ['icp4', 'ic11', 'icp5', 'ic12', 'ic07', 'ic13', 'ic08', 'ic14', 'ic09', 'ic10']
function chunk(type, body) {
  const header = Buffer.alloc(8)
  header.write(type, 'ascii')
  header.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([header, body])
}
let images = [{ idiom: 'universal', platform: 'ios', size: '1024x1024', filename: 'Eonwake.png' }]
mkdirSync('build/Eonwake.iconset', { recursive: true })
for (let n of [16, 32, 128, 256, 512])
  for (let scale of [1, 2]) {
    let size = n + 'x' + n,
      filename = 'icon_' + size + (scale === 2 ? '@2x' : '') + '.png'
    let tmp = 'build/Eonwake.iconset/' + filename
    run('magick', [dir + 'Eonwake.png', '-resize', String(n * scale), 'PNG24:' + tmp])
    run('cp', [tmp, dir + filename])
    chunks.push(chunk(codes.shift(), readFileSync(tmp)))
    images.push({ size, idiom: 'mac', scale: scale + 'x', filename })
  }
writeFileSync('Native/Eonwake.icns', chunk('icns', Buffer.concat(chunks)))
writeFileSync(base + 'Contents.json', JSON.stringify({ info }, null, 2))
writeFileSync(dir + 'Contents.json', JSON.stringify({ images, info }, null, 2))

mkdirSync('docs', { recursive: true })
for (const size of [180, 192, 512]) {
  run('magick', [dir + 'Eonwake.png', '-resize', String(size), '-strip', 'PNG24:docs/icon-' + size + '.png'])
}
run('magick', [
  dir + 'Eonwake.png',
  '-resize',
  '384',
  '-background',
  '#122541',
  '-gravity',
  'center',
  '-extent',
  '512x512',
  '-strip',
  'PNG24:docs/maskable.png',
])
