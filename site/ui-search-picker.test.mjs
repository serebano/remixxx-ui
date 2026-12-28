// Search picker, without a browser: node --test site/ui-search-picker.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then node_modules next to this file, then the
// dashboard of the Tauri worktree. Without them only the tests that need no document run.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 0))

let lib, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-picker-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // jsdom has no layout, so nothing scrolls.
  w.Element.prototype.scrollIntoView = () => {}
  Object.assign(globalThis, { window: w, document: doc, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['search-picker', 'react-shell', 'spotlight', 'labels']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
if (deps) test.afterEach(async () => {
  for (const view of made.splice(0)) await view.dispose()
  root().replaceChildren()
})
const key = (el, name, more) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }); el.dispatchEvent(event); return event }
const type = (input, text) => { input.value = text; input.dispatchEvent(new w.Event('input', { bubbles: true })) }
const texts = (el, selector) => [...el.querySelectorAll(selector)].map(node => node.textContent)
const sites = [
  { id: 'garden', label: 'Garden notes', detail: 'garden.example' }, { id: 'recipes', label: 'Recipe box', detail: 'recipes.example' },
  { id: 'trails', label: 'Trail maps', detail: 'trails.example' }, { id: 'cafe', label: 'Café Élan', detail: 'cafe.example' },
]
const commands = [{ id: 'all', label: 'All 4 sites', current: false }, { id: 'new', label: 'New site…' }]
const active = view => view.querySelector('[data-active]')

test('package: the picker has its entry, its style sheet, its types and a pure factory', () => {
  const pkg = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.exports['./search-picker'], { types: './search-picker.d.ts', default: './search-picker.js' })
  assert.equal(pkg.exports['./search-picker.css'], './search-picker.css')
  for (const file of ['search-picker.js', 'search-picker.d.ts', 'search-picker.css']) assert.ok(existsSync(new URL('./ui/lib/' + file, import.meta.url)), file)
  assert.match(readFileSync(new URL('./ui/lib/search-picker.js', import.meta.url), 'utf8'), /^export const searchPicker = \/\* @__PURE__ \*\/ dom\(definition\)$/m)
  assert.match(readFileSync(new URL('./ui/lib/react-shell.js', import.meta.url), 'utf8'), /^export const SearchPicker = \/\* @__PURE__ \*\/ react\(searchPicker, React\);$/m)
  assert.match(readFileSync(new URL('./ui/lib/react-shell.d.ts', import.meta.url), 'utf8'), /export declare function SearchPicker\(props: SearchPickerProps\): JSX\.Element/)
})

test('picker: a combobox over a list of options, the item in use first and marked', { skip }, async () => {
  const view = put(lib['search-picker'].searchPicker({ label: 'Choose a site', placeholder: 'Find among 4 sites', heading: 'Recent', items: sites, recent: sites.slice(0, 3), value: 'recipes', commands }))
  const input = view.querySelector('input'), list = view.querySelector('[role=listbox]')
  assert.deepEqual([input.getAttribute('role'), input.getAttribute('aria-label'), input.placeholder, input.getAttribute('aria-controls'), input.getAttribute('aria-expanded')], ['combobox', 'Choose a site', 'Find among 4 sites', list.id, 'true'])
  assert.ok(input.hasAttribute('data-autofocus'), 'a pop-up gives the field the focus')
  assert.equal(input.classList.contains('r-field'), true, 'the field of the library, not a second one')
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['Garden notes', 'Recipe box', 'Trail maps'], 'the recent rows, not all')
  assert.deepEqual(texts(view, '.ui-picker-commands [role=option]'), ['All 4 sites', 'New site…'])
  assert.equal(view.querySelector('.ui-picker-caption').textContent, 'Recent')
  assert.equal(view.querySelector('.ui-picker-found').getAttribute('aria-labelledby'), view.querySelector('.ui-picker-caption').id)
  const chosen = view.querySelectorAll('[aria-selected=true]')
  assert.deepEqual([chosen.length, chosen[0].textContent, !!chosen[0].querySelector('.ui-picker-check')], [1, 'Recipe box', true])
  assert.equal(active(view), chosen[0], 'the list opens on the item in use')
  assert.equal(input.getAttribute('aria-activedescendant'), chosen[0].id)
  assert.equal(chosen[0].title, 'recipes.example')
  assert.equal(view.hasAttribute('data-keys'), false, 'no ring before a key moved')
})

test('picker: typing searches all items without accents, Return takes the first one found', { skip }, async () => {
  const chosen = [], asked = []
  const view = put(lib['search-picker'].searchPicker({ label: 'Site', heading: 'Recent', items: sites, recent: sites.slice(0, 2), value: 'garden', commands, onSelect: (id, item) => chosen.push([id, item.label]), onQuery: text => asked.push(text) }))
  const input = view.querySelector('input')
  type(input, 'cafe elan')
  await tick()
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['Café Élan'], 'found outside the recent rows, by folded text')
  assert.equal(view.querySelector('.ui-picker-caption').textContent, 'Results')
  assert.equal(view.querySelector('[role=status]').textContent, '1 result')
  assert.deepEqual(asked, ['cafe elan'])
  assert.equal(active(view).textContent, 'Café Élan')
  type(input, 'trails.ex')
  await tick()
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['Trail maps'], 'the detail is searched too')
  assert.equal(key(input, 'Enter').defaultPrevented, true)
  assert.deepEqual(chosen, [['trails', 'Trail maps']])
  type(input, 'zzz')
  await tick()
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), [])
  assert.equal(view.querySelector('.ui-picker-caption').textContent, 'No match for “zzz”')
  assert.equal(view.querySelector('[role=status]').textContent, 'No match for “zzz”')
  assert.deepEqual(texts(view, '.ui-picker-commands [role=option]'), ['All 4 sites', 'New site…'], 'the commands stay')
  assert.equal(active(view).textContent, 'All 4 sites', 'and the first of them is marked')
  view.clear()
  await tick()
  assert.equal(input.value, '')
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['Garden notes', 'Recipe box'])
})

test('picker: Down and Up go through rows and commands and round, with the ring, and a pointer takes it away', { skip }, async () => {
  const chosen = [], ran = []
  const view = put(lib['search-picker'].searchPicker({ label: 'Site', items: sites.slice(0, 2), value: 'garden', commands, onSelect: id => chosen.push(id), onCommand: id => ran.push(id) }))
  const input = view.querySelector('input')
  const walk = []
  for (let i = 0; i < 4; i++) { assert.equal(key(input, 'ArrowDown').defaultPrevented, true); await tick(); walk.push(active(view).textContent) }
  assert.deepEqual(walk, ['Recipe box', 'All 4 sites', 'New site…', 'Garden notes'])
  assert.equal(view.hasAttribute('data-keys'), true)
  assert.equal(input.getAttribute('aria-activedescendant'), active(view).id)
  key(input, 'ArrowUp')
  await tick()
  assert.equal(active(view).textContent, 'New site…')
  key(input, 'Enter')
  assert.deepEqual([chosen, ran], [[], ['new']], 'a command reports as a command')
  assert.equal(key(input, 'ArrowDown', { metaKey: true }).defaultPrevented, false, 'keys with a modifier are left alone')
  const row = view.querySelector('.ui-picker-found [role=option]:nth-of-type(2)') || view.querySelectorAll('.ui-picker-found [role=option]')[1]
  row.dispatchEvent(new w.MouseEvent('pointermove', { bubbles: true }))
  await tick()
  assert.equal(active(view).textContent, 'Recipe box')
  assert.equal(view.hasAttribute('data-keys'), false)
  const down = new w.MouseEvent('mousedown', { bubbles: true, cancelable: true })
  row.dispatchEvent(down)
  assert.equal(down.defaultPrevented, true, 'a press keeps the focus in the field')
  row.dispatchEvent(new w.MouseEvent('click', { bubbles: true }))
  assert.deepEqual(chosen, ['recipes'])
})

test('picker: results of the host, a busy mark, a limit with the number left, a disabled row', { skip }, async () => {
  const many = Array.from({ length: 30000 }, (_, i) => ({ id: 's' + i, label: 'Site ' + i, detail: 'site-' + i + '.example' }))
  const chosen = []
  const view = put(lib['search-picker'].searchPicker({ label: 'Site', items: many, recent: many.slice(0, 5), limit: 20, onSelect: id => chosen.push(id) }))
  const input = view.querySelector('input')
  const start = performance.now()
  type(input, 'site 12')
  await tick()
  const took = performance.now() - start
  assert.equal(view.querySelectorAll('.ui-picker-found [role=option]').length, 20, 'never more rows than the limit')
  const all = many.filter(item => item.label.includes('12')).length
  assert.equal(all, 1877)
  assert.equal(view.querySelectorAll('.ui-picker-caption')[1].textContent, '1,857 more. Type more to narrow the list.')
  assert.equal(view.querySelector('[role=status]').textContent, '1,877 results')
  assert.ok(took < 500, '30,000 rows are searched and drawn in ' + took.toFixed(0) + ' ms')
  view.update({ results: [{ id: 'x', label: 'From the host' }, { id: 'y', label: 'Not allowed', disabled: true }], busy: true })
  await tick()
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['From the host', 'Not allowed'], 'the host found these for the typed text')
  assert.equal(view.querySelector('[role=listbox]').getAttribute('aria-busy'), 'true')
  assert.ok(view.querySelector('.ui-picker-find > .ui-spin'))
  key(input, 'ArrowDown')
  await tick()
  assert.equal(active(view).getAttribute('aria-disabled'), 'true')
  key(input, 'Enter')
  assert.deepEqual(chosen, [], 'a disabled row is not chosen')
  view.update({ results: undefined, busy: false })
  await tick()
  assert.equal(view.querySelectorAll('.ui-picker-found [role=option]').length, 20)
  assert.equal(view.querySelector('.ui-spin'), null)
})

test('picker: the React form gives the same tree, on the server too, and keeps typed text across renders', { skip }, async () => {
  const h = React.createElement, { SearchPicker } = lib['react-shell']
  const props = { label: 'Choose a site', heading: 'Recent', items: sites, recent: sites.slice(0, 2), value: 'garden', commands }
  const html = server.renderToStaticMarkup(h(SearchPicker, props))
  assert.match(html, /role="combobox"[^]*role="listbox"[^]*Recent[^]*aria-selected="true"[^]*Garden notes[^]*New site…/)
  const host = root().appendChild(doc.createElement('div')), app = createRoot(host), chosen = []
  await act(async () => app.render(h(SearchPicker, { ...props, onSelect: id => chosen.push(id) })))
  made.push({ dispose: () => act(async () => app.unmount()) })
  const view = host.firstChild, plain = put(lib['search-picker'].searchPicker(props))
  // Tags, attributes and text, without the IDs each form makes for itself and the order of the attributes.
  const shape = node => node.nodeType === 3 ? node.data : [node.localName, [...node.attributes].filter(({ name, value }) => !(name === 'value' && value === ''))
    .map(({ name, value }) => name + '=' + (/^(id|aria-controls|aria-labelledby|aria-activedescendant)$/.test(name) ? '#' : value.replace(/\s+/g, '').replace(/;$/, ''))).sort().join(' '), ...[...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)]
  assert.deepEqual(shape(view), shape(plain), 'one definition, two forms')
  const input = view.querySelector('input')
  // React listens to the native setter of the value.
  await act(async () => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(input, 'recipe'); input.dispatchEvent(new w.Event('input', { bubbles: true })) })
  assert.deepEqual(texts(view, '.ui-picker-found [role=option]'), ['Recipe box'])
  await act(async () => app.render(h(SearchPicker, { ...props, onSelect: id => chosen.push(id) })))
  assert.equal(input.value, 'recipe', 'a render of the host keeps the text')
  await act(async () => { key(input, 'Enter') })
  assert.deepEqual(chosen, ['recipes'])
})

test('command menu: the row a key moved to carries the ring, a pointer takes it away; the search words are shared', { skip }, async () => {
  const menu = lib.spotlight.spotlight({ items: [{ label: 'New chat', value: 'new' }, { label: 'Open folder', value: 'open' }] })
  root().append(menu)
  made.push({ dispose() { menu.remove() } })
  const input = menu.querySelector('input')
  assert.equal(menu.hasAttribute('data-keys'), false)
  key(input, 'ArrowDown')
  assert.equal(menu.hasAttribute('data-keys'), true)
  assert.equal(menu.querySelector('[aria-selected=true]').textContent, 'Open folder')
  menu.querySelector('.r-spot-row').dispatchEvent(Object.assign(new w.MouseEvent('pointermove', { bubbles: true }), { pointerType: 'mouse' }))
  assert.equal(menu.hasAttribute('data-keys'), false)
  assert.equal(lib.labels.searchable('Café Élan'), 'cafe elan')
  const css = readFileSync(new URL('./ui/lib/spotlight.css', import.meta.url), 'utf8')
  assert.match(css, /\.r-spotlight\[data-keys\] \.r-spot-row\[aria-selected="true"\] \{ outline: 2px solid var\(--rx-link\)/)
})

test('styles found by review: facts stack in a narrow settings page, a hidden legend stays in its group', () => {
  const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
  const facts = css('fact-list.css'), wide = facts.slice(facts.indexOf('@container (min-width: 520px)'), facts.indexOf('@container (max-width'))
  assert.equal(facts.split('.pf-section').length, wide.split('.pf-section').length, 'every rule for a settings section is inside the wide container')
  // The rule belongs to the row over it, so every text stands 18 under the top of its row. The last row keeps its place without one.
  assert.match(wide, /\.ui-fact > \* \{ border-block-end: 1px solid var\(--pf-line\) \}\s*\.pf-section \.ui-fact:last-child > \* \{ border-block-end: 0; padding-block-end: 1px \}/)
  assert.match(css('inputs.css'), /\.ri-control:has\(> \.ri-spoken\) \{ position: relative \}/)
})

test('a command may have the ID of a row: the arrow keys reach every option', { skip }, async () => {
  const view = put(lib['search-picker'].searchPicker({ label: 'P', items: [{ id: 'new', label: 'New item' }, { id: 'b', label: 'B' }], commands: [{ id: 'new', label: 'Create' }, { id: 'all', label: 'Show all' }] }))
  const input = view.querySelector('input'), seen = []
  for (let i = 0; i < 4; i++) {
    key(input, 'ArrowDown')
    await tick()
    seen.push(active(view).textContent)
  }
  assert.deepEqual(seen, ['B', 'Create', 'Show all', 'New item'])
})

test("look: 'menu' is made of the parts of a menu, and the picker keeps its roles and keys", { skip }, async () => {
  const chosen = [], options = { label: 'Project', placeholder: 'Search projects', items: sites.slice(0, 2), value: 'garden', commands: [{ id: 'new', label: 'New project', glyph: 'plus' }], onSelect: id => chosen.push(id), onCommand: id => chosen.push(id) }
  const plain = put(lib['search-picker'].searchPicker(options)), view = put(lib['search-picker'].searchPicker({ ...options, look: 'menu' }))
  assert.equal(plain.querySelector('[class*="ui-menu-"]'), null, 'the usual look has none of them')
  assert.equal(plain.hasAttribute('data-look'), false)
  const field = view.querySelector('.ui-menu-search > .ui-menu-input'), rows = [...view.querySelectorAll('[role=option]')]
  for (const name of ['role', 'aria-autocomplete', 'aria-expanded', 'aria-label', 'placeholder', 'data-autofocus']) assert.equal(field.getAttribute(name), plain.querySelector('input').getAttribute(name), name)
  assert.ok(rows.length === 3 && rows.every(row => row.classList.contains('ui-menu-item')))
  assert.ok(view.querySelector('.ui-menu-sep'))
  const press = key => field.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  press('ArrowDown'); press('ArrowDown'); press('Enter'); await tick()
  assert.equal(chosen.length, 1)
  assert.equal(view.querySelector('[data-active]').id, field.getAttribute('aria-activedescendant'))
})

test("look: 'menu' has the rows of a menu, not those of a form", { skip: false }, () => {
  const css = readFileSync(new URL('./ui/lib/search-picker.css', import.meta.url), 'utf8'), rule = name => css.split('\n').find(line => line.startsWith('.ui-picker[data-look=menu]' + name + ' {'))
  assert.match(rule(''), /; gap: 0;/)
  assert.match(rule(' .ui-picker-caption'), / min-block-size: 28px;/, 'rows that scroll do not squeeze the heading')
  for (const [what, token] of [['gap', 'gap'], ['min-block-size', ''], ['padding-inline', 'pad'], ['border-radius', 'radius']]) assert.ok(rule(' .ui-picker-row').includes(what + ': var(--ui-menu-item' + (token && '-' + token) + ')'), what)
})

test('a command above the rows, a note after a name, and rows that cannot be chosen', { skip }, async () => {
  const log = [], items = [{ id: 'a', label: 'Garden', note: 'Dec 20', disabled: true }, { id: 'b', label: 'Recipes', note: 'Dec 21' }]
  const view = put(lib['search-picker'].searchPicker({ label: 'Chat', look: 'menu', line: 'flush', heading: 'Notes', items, commands: [{ id: 'new', label: 'New chat', above: true }, { id: 'all', label: 'All' }], onSelect: id => log.push('row ' + id), onCommand: id => log.push('command ' + id) }))
  const names = () => [...view.querySelectorAll('[role=option]')].map(node => node.textContent), on = () => view.querySelector('[data-active]')?.textContent, field = view.querySelector('input')
  const press = async key => { field.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); await tick() }
  assert.deepEqual([names(), on(), view.dataset.search], [['New chat', 'Garden Dec 20', 'Recipes Dec 21', 'All'], 'New chat', 'flush'])
  await press('Enter'); await press('ArrowDown'); await press('Enter')
  assert.deepEqual([on(), log], ['Garden Dec 20', ['command new']], 'a pale row is not chosen')
  await press('ArrowDown'); await press('Enter'); await press('ArrowDown'); await press('Enter'); await press('ArrowDown')
  assert.deepEqual([on(), log], ['New chat', ['command new', 'row b', 'command all']])
  field.value = 'rec'; field.dispatchEvent(new w.Event('input', { bubbles: true })); await tick()
  assert.deepEqual([names(), on()], [['New chat', 'Recipes Dec 21', 'All'], 'Recipes Dec 21'], 'after typing the first row found')
  view.update({ value: 'b' }); view.clear(); await tick()
  assert.equal(on(), 'Recipes Dec 21', 'the item in use')
})
