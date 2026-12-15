// Local resources only. Each module keeps its own private scope in the packaged build.
import { createHash } from 'node:crypto'
import { readFileSync as read, writeFileSync as write } from 'node:fs'
const { version } = JSON.parse(read('package.json', 'utf8'))
const raw = (k) => read('Game/' + k, 'utf8')
function module(name) {
  const exports = []
  let js = raw(name + '.mjs')
    .replace(
      /^import \{([\w,\s]+)\} from '.\/(\w+)\.mjs'/gm,
      (_, names, mod) => 'const {' + names.replace(/\s+as\s+/g, ': ') + '} = ' + mod + 'Module',
    )
    .replace(/export (const|function|class) (\w+)/g, (_, kind, key) => {
      exports.push(key)
      return kind + ' ' + key
    })
  return 'const ' + name + 'Module=(()=>{\n' + js + '\nreturn {' + exports.join(',') + '}\n})();'
}
let js = [
  'cultures',
  'monuments',
  'content',
  'diplomacy',
  'economy',
  'espionage',
  'sectors',
  'orbit',
  'engine',
  'playback',
  'feedback',
  'vehicles',
  'creatures',
  'miniatures',
  'cosmos',
  'art',
  'icons',
  'sound',
  'stations',
  'system',
  'ui',
]
  .map(module)
  .join('\n')
let html = raw('shell.html')
  .replace('/*CSS*/', () => raw('game.css') + '\n' + raw('system.css'))
  .replace('/*JS*/', () => js)
  .replace('__GAME_VERSION__', version)
new Function(js)
write('Native/Eonwake.html', html)

// Keep the local HTML self-contained, and generate the installable edition
// under docs/ so Pages serves only the game with repo-relative URLs.
const web = html
  .replace(
    'img-src data:;',
    "img-src 'self' data:; manifest-src 'self'; worker-src 'self'; connect-src 'self';",
  )
  .replace('<title>', () => raw('web-head.html') + '<title>')
write('docs/index.html', web)
const offline = [
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'maskable.png',
]
const hash = createHash('sha256').update(raw('worker.js'))
for (const file of offline) hash.update(file).update(read('docs/' + file))
const revision = hash.digest('hex').slice(0, 16)
write(
  'docs/sw.js',
  raw('worker.js').replace('__REVISION__', revision).replace('__FILES__', JSON.stringify(offline)),
)
