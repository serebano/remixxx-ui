// The second file of signs: node --test site/ui-icons-more.test.mjs
// Names, the declared list, where the file is loaded, and that every drawing stays on the 24-unit grid. How a sign looks is judged from pictures.
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { iconFill, iconPath, names as first } from './ui/lib/icons.js'
import { names } from './ui/lib/icons-more.js'
import { h } from './ui/lib/core.js'
import { definition, duoNames } from './ui/lib/duo-icon.js'

const read = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
const added = names.slice(first.length)
const COUNT = { M: 2, L: 2, H: 1, V: 1, Q: 4, T: 2, C: 6, S: 4, A: 7, Z: 0 }

/** The end points and control points of a path, which bound everything but an arc that swings past them. */
function points(d) {
  const out = []
  let x = 0, y = 0, start = [0, 0]
  for (const [, letter, rest] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const kind = letter.toUpperCase(), relative = letter !== kind, size = COUNT[kind]
    assert.ok(size !== undefined, 'command ' + letter)
    const numbers = (rest.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number)
    if (kind === 'Z') { [x, y] = start; continue }
    assert.ok(numbers.length && numbers.length % size === 0, letter + rest)
    for (let i = 0; i < numbers.length; i += size) {
      const n = numbers.slice(i, i + size)
      if (kind === 'H') x = relative ? x + n[0] : n[0]
      else if (kind === 'V') y = relative ? y + n[0] : n[0]
      else {
        const from = kind === 'A' ? 5 : 0
        for (let k = from; k < size; k += 2) out.push([relative ? x + n[k] : n[k], relative ? y + n[k + 1] : n[k + 1]])
        x = relative ? x + n[size - 2] : n[size - 2]
        y = relative ? y + n[size - 1] : n[size - 1]
        if (kind === 'M' && i === 0) start = [x, y]
      }
      out.push([x, y])
    }
  }
  return out
}

test('the second file adds its signs to the set, and the declared list is the set', () => {
  assert.equal(added.length, 26)
  assert.equal(new Set(names).size, names.length)
  const declared = read('index.d.ts').match(/export const names: readonly \[([^\]]+)\]/)[1].match(/'\w+'/g).map(name => name.slice(1, -1))
  assert.deepEqual([...declared].sort(), [...names].sort())
  for (const name of added) {
    assert.match(name, /^[a-z][a-zA-Z]+$/)
    assert.equal(iconFill(name), undefined, name + ' is a line')
    assert.ok(read('icons-more.d.ts').includes(name), name + ' is named in the declarations')
  }
})

test('every new drawing and every redrawn one stays on the grid', () => {
  for (const name of [...added, 'laptop', 'bell', 'clock', 'paperclip', 'pin']) {
    const d = iconPath(name)
    assert.match(d, /^[MmLlHhVvQqTtCcSsAaZz\d\s.-]+$/, name)
    for (const [x, y] of points(d)) assert.ok(x >= .75 && x <= 23.25 && y >= .75 && y <= 23.25, name + ' reaches ' + x + ',' + y)
  }
})

test('the small parts do not carry the second file: only the main entry and the React entry load it', () => {
  const loads = file => /^(?:import|export)[^\n]*['"]\.\/icons-more\.js['"]/m.test(read(file))
  assert.ok(loads('index.js') && loads('react.js'))
  for (const file of ['glyph.js', 'icons.js', 'thread.js', 'toast.js', 'spotlight.js', 'prompt.js', 'select-list.js']) assert.ok(!loads(file), file)
  // The first file has none of the new drawings, and a bundler keeps the second one for its effect.
  for (const name of added) assert.ok(!new RegExp('\\b' + name + ':').test(read('icons.js')), name)
  const pkg = JSON.parse(read('package.json'))
  // The main entry only hands names on, so a bundler would skip it and never load the second file: it counts as an effect too.
  for (const file of ['./icons-more.js', './index.js']) assert.ok(pkg.sideEffects.includes(file), file)
  assert.equal(pkg.exports['./icons-more'].default, './icons-more.js')
})

const esbuild = [process.env.ESBUILD, fileURLToPath(new URL('./ui-checks/node_modules/.bin/esbuild', import.meta.url))].find(file => file && existsSync(file))
test('a host that takes only icon from the main entry gets the second file from its bundler', { skip: esbuild ? false : 'esbuild not found: npm ci in site/ui-checks, or set ESBUILD' }, () => {
  const out = execFileSync(esbuild, ['--bundle', '--minify', '--format=esm'], { input: "import { icon } from './index.js'\nconsole.log(icon)", cwd: fileURLToPath(new URL('./ui/lib/', import.meta.url)), encoding: 'utf8', maxBuffer: 2 ** 26 })
  for (const name of added) assert.ok(out.includes(name), name)
})

test('duoIcon: the line in the colour of the text and its coloured parts by class, a spoken name only when asked', () => {
  const tree = definition.view({ name: 'diffTile', size: 16 }, h, null), [line, parts] = tree.k
  assert.deepEqual([tree.t, tree.p.className, tree.p['data-sign'], tree.p['aria-hidden'], tree.p.viewBox, line.p.className, parts.map(part => part.p.className)],
    ['svg', 'ui-duo-icon', 'diffTile', 'true', '0 0 24 24', undefined, ['ui-duo-remove', 'ui-duo-add']])
  const named = definition.view({ name: 'panelLeftDot', size: 20, label: 'Sidebar, unread', className: 'mine' }, h, null)
  assert.deepEqual([named.p.role, named.p['aria-label'], named.p['aria-hidden'], named.p.className, named.k[1].map(part => part.p.className)], ['img', 'Sidebar, unread', undefined, 'ui-duo-icon mine', ['ui-duo-accent']])
  assert.deepEqual([...duoNames], ['diffTile', 'panelLeftDot', 'eraserDot'])
  assert.throws(() => definition.view({ name: 'thumbs', size: 16 }, h, null), RangeError)
  const sheet = read('duo-icon.css')
  assert.match(sheet, /^:where\(\.ui-duo-add\) \{ stroke: var\(--ui-add\)/m)
  assert.match(sheet, /^:where\(\.ui-duo-remove\) \{ stroke: var\(--ui-remove\)/m)
  assert.match(sheet, /^:where\(\.ui-duo-accent\) \{ stroke: var\(--ui-blue\)/m)
  assert.ok(sheet.includes('@media (forced-colors: active)'))
  for (const [x, y] of [...tree.k[0].p.d ? points(tree.k[0].p.d) : [], ...points(named.k[0].p.d)]) assert.ok(x >= 1 && x <= 23 && y >= 1 && y <= 23)
})
