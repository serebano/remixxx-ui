import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { config, examples, pages, prompts, resolve, transition, snippet } from './ui/catalog.mjs'
import * as ui from './ui/lib/index.js'
import { releases } from './ui/lib/releases.js'

const read = name => readFileSync(new URL('./ui/' + name, import.meta.url), 'utf8')
test('published ESM, declarations and explorer enumerate the same library', () => {
  const pkg = JSON.parse(read('lib/package.json'))
  assert.equal(config.version, pkg.version)
  assert.equal(config.build, pkg.build)
  assert.ok(read('index.html').includes('remixxx-ui-' + pkg.version + '.tgz'))
  // Apps read this file to learn of a new version.
  const latest = JSON.parse(read('latest.json'))
  assert.deepEqual([latest.name, latest.version, latest.build, latest.changes], [pkg.name, pkg.version, pkg.build, releases[0].changes])
  assert.ok(latest.package.endsWith('/remixxx-ui-' + pkg.version + '.tgz'))
  const utilities = ['applyPreferences', 'validPreference', 'tabPanel']
  const methods = Object.keys(ui).filter(name => !['names', 'preferenceDefaults', ...utilities].includes(name))
  const demonstrated = Object.values(examples).map(text => text.match(/^ui\.(\w+)\(/)[1])
  assert.deepEqual(demonstrated.sort(), methods.sort())
  assert.deepEqual(new Set(pages.flatMap(p => p.parts)), new Set(Object.keys(examples)))
  const types = ['index', 'preferences', 'prompt', 'spotlight', 'split', 'desktop'].map(part => read('lib/' + part + '.d.ts')).join('\n')
  for (const key of [...methods, ...utilities]) assert.ok(types.includes('export function ' + key))
  for (const name of ui.names) assert.ok(types.includes("'" + name + "'"))
  assert.equal(ui.names.length, new Set(ui.names).size)
  for (const name in examples) assert.ok(snippet(name).includes(examples[name]))
})
test('shared palette, brand mark and self-contained, script-free package manifest', () => {
  assert.ok(read('lib/remixxx.css').includes('Remixxx macOS · shared review system'))
  // An app loads the tokens of the reviewed base, word for word, and none of its rules for review pages.
  const base = read('lib/remixxx.css'), tokens = [base.slice(base.indexOf(':root{'), base.indexOf('}') + 1), base.match(/^@media\(pointer:coarse\).*$/m)[0]]
  assert.equal(read('lib/base.css').replace(/^\/\*.*\*\/\n/, '').trim(), tokens.join('\n'))
  for (const file of readdirSync(new URL('./ui/lib/', import.meta.url))) if (file.endsWith('.css')) assert.doesNotMatch(read('lib/' + file), /@import[^;]*remixxx\.css/, file)
  assert.equal(createHash('sha256').update(readFileSync(new URL('ui/mark.png', import.meta.url))).digest('hex'), '90aa5d094aba3057267571d16e729f26167f67898ccbc594f8dba45610f04a30')
  assert.equal(JSON.parse(read('lib/package.json')).scripts, undefined)
  for (const file of readdirSync(new URL('./ui/lib/', import.meta.url))) {
    assert.match(file, /\.(js|ts|css|md|json)$/)
    if (/\.(js|css)$/.test(file)) assert.doesNotMatch(read('lib/' + file), /https:\/\/|innerHTML|\beval\(|fetch\(/)
  }
})
test('typed and dictated commands resolve to the same actions as controls', () => {
  const state = { page: 'playground', density: 'compact', theme: 'light', icons: false }
  for (const [list, type] of [[config.themes, 'theme'], [config.densities, 'density'], [config.scenes, 'scene'], [pages, 'page']]) {
    for (const item of list) {
      const value = item.id ?? item.value
      const typed = resolve('Open ' + (item.label ?? item.title))
      const speech = resolve('Please open ' + (item.label ?? item.title) + '.')
      for (const action of [typed, speech]) {
        assert.deepEqual(action, { type, value })
        assert.deepEqual(transition(state, action), transition(state, { type, value }))
      }
    }
  }
  assert.ok(transition(state, resolve('Show sidebar icons')).icons)
  for (const text of prompts) assert.notEqual(resolve(text).type, 'help')
  assert.deepEqual(transition(state, resolve('Reset appearance')), { ...state, theme: 'system', density: 'default', icons: true })
  assert.equal(transition(state, resolve('<script>')), state)
  assert.throws(() => transition(state, { type: 'theme', value: 'other' }))
  assert.throws(() => transition(state, { type: 'publish' }))
})

test('scoped dashboard scheme values follow the reviewed base even after CSS transforms', () => {
  const declarations = text => [...text.matchAll(/--rx-[\w-]+:(?:light-dark|color-mix)\([^;]+;/g)].map(m => m[0])
  const palette = declarations(read('lib/remixxx.css').split('}')[0])
  const local = read('lib/tokens.css').split('.rx2[data-theme="dark"], .rx2[data-theme="light"] {')[1].split('}')[0]
  assert.ok(palette.length >= 14)
  assert.deepEqual(declarations(local), palette)
})

test('the window body and its service surface share the reviewed corner radius', () => {
  const css = read('lib/ui.css')
  assert.match(css, /\.r-window-body\[data-docked\][^{]*\{[^}]*border-radius: var\(--rx-radius\)/)
  assert.match(css, /html\[data-rx-shell="true"\]\[data-rx-docked\]::after\s*\{[^}]*pointer-events: none[^}]*width: var\(--rx-radius\)/)
  // Keep this a local import. PostCSS leaves url() after earlier inlined rules, where CSS parsers discard it.
  assert.match(read('lib/tokens.css'), /@import "\.\/base\.css" layer\(remixxx-base\);/)
})

// A minimal element, enough for factories that build without icons.
function withDocument(run) {
  const node = tag => ({ tag, className: '', dataset: {}, attrs: {}, children: [], listeners: {},
    append(...kids) { this.children.push(...kids) }, setAttribute(k, v) { this.attrs[k] = v }, addEventListener(k, f) { this.listeners[k] = f } })
  const before = globalThis.document
  globalThis.document = { createElement: node }
  try { return run() } finally { globalThis.document = before }
}
test('navRow is a flex row apps can restyle, with optional second line, end mark and name', () => {
  const css = read('lib/ui.css'), rule = css.match(/\.rx2 \.r-nav \{([^}]+)\}/)[1]
  // Apps set gap and order and let rows grow: the row must be a flex container without a fixed height.
  assert.match(rule, /display: flex/)
  assert.match(rule, /min-height: var\(--ui-row\)/)
  assert.doesNotMatch(rule, /[^-]height:|line-height|overflow/)
  assert.doesNotMatch(css, /\.rx2 \.r-nav > svg \{[^}]*margin/)
  // Only inside the library's own lists a plain row is a block line that cuts its bare text.
  assert.match(css, /\.rx2 :is\(\.r-nav-list, \.r-nav-item\) > \.r-nav:not\(\[data-parts\]\) \{\n  display: block; height: var\(--ui-row\); line-height: var\(--ui-row\); overflow: hidden; text-overflow: ellipsis;/)
  withDocument(() => {
    const plain = ui.navRow('Inbox')
    assert.equal(plain.tag, 'button')
    // A plain row is the button and its text node: no label element, no marks.
    assert.deepEqual(plain.children, ['Inbox'])
    assert.equal(plain.attrs['aria-label'], undefined)
    assert.equal(plain.dataset.parts, undefined)
    assert.deepEqual(ui.navRow('Inbox', null, false, null, { label: 'Open inbox' }).children, ['Inbox'])
    // The old way: no text, the app appends its own content.
    assert.deepEqual(ui.navRow('').children, [])
    const full = ui.navRow('Report.pdf', null, true, null, { detail: 'Documents', end: '2.4 MB' })
    assert.deepEqual(full.children.map(c => c.className), ['r-nav-lines', 'r-nav-after'])
    assert.deepEqual(full.children[0].children.map(c => c.className), ['r-nav-text', 'r-nav-detail'])
    assert.equal(full.attrs['aria-label'], 'Report.pdf, Documents, 2.4 MB')
    assert.equal(full.attrs['aria-current'], 'page')
    assert.equal(full.dataset.parts, 'lines')
    const mark = { tag: 'svg' }
    const marked = ui.navRow('Folder', null, false, null, { end: mark })
    assert.equal(marked.attrs['aria-label'], undefined)
    assert.deepEqual(marked.children.map(c => c.className), ['r-nav-text', 'r-nav-after'])
    assert.equal(marked.dataset.parts, 'end')
    assert.equal(marked.children[1].children[0], mark)
    assert.equal(ui.navRow('Folder', null, false, null, { end: mark, label: 'Open folder' }).attrs['aria-label'], 'Open folder')
  })
})
test('space for the window buttons is stated by the window shell, never by a sidebar on its own', () => {
  const css = read('lib/ui.css')
  const using = css.split('\n').filter(line => /padding-inline-start: [^;]*var\(--ui-window-controls\)/.test(line))
  // Four rules use the reserve, all under the window's own attribute: the sidebar's first bar, the body's first bar for the part
  // of the space that the sidebar does not cover (without a sidebar, or while it is hidden or sliding), and a bar
  // deeper in a body without a sidebar that carries the attribute itself. ui-window-row.test.mjs measures where they put the signs.
  assert.equal(using.length, 4)
  assert.ok(using[0].startsWith('.rx2 .r-window[data-window-controls] > .r-sidebar > .r-toolbar:first-child {'))
  assert.ok(using[1].startsWith('.rx2 .r-window[data-window-controls] > .r-window-body:first-child:not(:last-child) > .r-toolbar:first-child {'))
  assert.match(using[2], /padding-inline-start: max\(var\(--r-bar-start, var\(--ui-pad\)\), calc\(var\(--ui-window-controls\) - \(100cqw - 100%\)\)\);/)
  assert.ok(using[3].startsWith('.rx2 .r-window[data-window-controls] > .r-window-body:only-child .r-toolbar[data-window-controls] {'))
  // No sidebar reserves anything on its own.
  for (const line of css.split('\n').filter(line => line.includes('--ui-window-'))) assert.ok(line.includes('data-window-controls') || !line.startsWith('.rx2'), line)
  assert.match(css, /\.rx2 \.r-window\[data-window-controls\] \{ container-type: inline-size \}/)
  assert.match(read('lib/tokens.css'), /--ui-window-controls: 90px;/)
  assert.match(read('lib/index.d.ts'), /data-window-controls/)
})
test('text position is set once, in a rule that older engines skip whole', () => {
  // The rule itself, its @supports test, and the large text-only button that becomes a block to be trimmed.
  assert.equal(read('lib/ui.css').match(/text-box:/g).length, 3)
  // A sheet of its own may trim the text of its buttons, inside the same test, and then as blocks: a flex button has no line to trim.
  for (const file of readdirSync(new URL('./ui/lib/', import.meta.url)).filter(file => file.endsWith('.css') && file !== 'ui.css')) {
    const outside = read('lib/' + file).replace(/@supports \(text-box: trim-both cap alphabetic\) \{\n([^]*?)\n\}/g, (_, body) => {
      for (const line of body.split('\n').filter(line => line.includes('text-box:'))) assert.match(line, /display: inline-block/, file)
      return ''
    })
    assert.doesNotMatch(outside, /text-box:/, file)
  }
  assert.match(read('lib/ui.css'), /\.rx2 \.r-button\[data-size=large\]:not\(:has\(> \*\)\) \{ text-align: center; text-box: trim-both cap alphabetic \}/)
  const rule = read('lib/ui.css').match(/@supports \(text-box: trim-both cap alphabetic\) \{\n([^]*?)\n\}\n/)[1]
  // Trim and the space that replaces the half-leading travel together, so the box keeps its size.
  assert.match(rule, /text-box: trim-both cap alphabetic; padding-block: calc\(\.5lh \+ 5em \/ 14 - 1cap\) calc\(\.5lh - 5em \/ 14\)/)
  // The one text with a lower padding of its own: a message with code in it.
  assert.match(read('lib/thread.css'), /p:has\(code\)[^{]*\{ padding-block-end: calc\(\.5lh - 5em \/ 14 \+ \.5px\) \}/)
  // A global offset moved Settings descriptions and conversation text by a device pixel in WebKit.
  assert.doesNotMatch(read('lib/ui.css'), /--ui-trim-rest/)
  assert.match(rule, /\.r-nav-text/)
  assert.match(rule, /:where\(:not\(:empty, \.r-nav-section\[data-rows=small\] \*\)\)/)
})
test('the gap under a menu or a select list is added by one path only', () => {
  const css = read('lib/ui.css'), js = read('lib/select-list.js') + read('lib/index.js')
  // The margin gives the gap with and without CSS anchors, so the measuring path must place the list without one.
  assert.match(css.match(/\.rx2 \.r-menu \{([^}]+)\}/)[1], /margin-block: 4px/)
  assert.match(css.match(/\.rx2 \.r-select \.r-options \{([^}]+)\}/)[1], /margin-block: 4px/)
  const placed = js.split('\n').filter(line => /style\.top = |top: y/.test(line))
  assert.equal(placed.length, 2)
  assert.ok(placed[0].includes("(up ? r.top - list.offsetHeight - 8 : r.bottom) + 'px'"))
  assert.ok(placed[1].includes("top: y - gap + 'px'"))
})
test('menu and select take an alignment that both placing paths follow', () => {
  const css = read('lib/ui.css'), js = read('lib/select-list.js') + read('lib/index.js'), types = read('lib/index.d.ts')
  assert.match(js, /export function menu\(trigger, items, onSelect, \{ align \} = \{\}\)/)
  assert.match(js, /export function select\(name, items, value, onChange, \{ align, fit \} = \{\}\)/)
  // Anchored path: logical areas, so 'end' grows towards the start, and turning upwards is tried before changing side.
  assert.match(css, /\[data-align=end\] \{ position-area: block-end span-inline-start \}/)
  assert.match(css, /\[data-align=start\] \{ position-area: block-end span-inline-end \}/)
  for (const name of ['r-menu', 'r-select .r-options']) {
    const rule = css.match(new RegExp('\\.rx2 \\.' + name.replace('.', '\\.') + ' \\{([^}]+)\\}'))[1]
    assert.match(rule, /position-try-fallbacks: flip-block, flip-inline/)
  }
  // Measuring path: both functions ask the same helper. Without the option nothing is marked.
  assert.equal(js.match(/towardsStart\((trigger|input), align\)/g).length, 2)
  assert.equal(js.match(/if \(align\) list\.dataset\.align = align/g).length, 2)
  assert.match(types, /align\?: 'start' \| 'end'/)
  assert.equal(types.match(/options\?: ListOptions/g).length, 1)
  assert.match(types, /interface SelectOptions extends ListOptions/)
  assert.match(types, /options\?: SelectOptions/)
  assert.match(read('lib/react.js'), /list = useList\(own, align\)/)
})
test('a row without an icon is indented only inside the library lists', () => {
  const css = read('lib/ui.css'), rules = css.split('\n').filter(line => line.includes('[data-bare]') && line.includes('{'))
  assert.deepEqual(rules, ['.rx2 :is(.r-nav-list, .r-nav-item) > .r-nav[data-bare] { padding-inline-start: var(--r-row-bare, 32px) }'])
})
test('page tabs keep their height when the menu replaces them, so the observer never resizes what it measures', () => {
  assert.match(read('lib/desktop.css'), /\.rd-page-tabs > \.r-select select \{ min-height: 0; height: var\(--ui-control\) \}/)
})
