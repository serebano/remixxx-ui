// The list of a select and the select of a settings row, without a browser: node --test site/ui-select.test.mjs
// jsdom, React 19 and react-dom come from UI_DEPS or node_modules. Without them these tests are skipped with a note.
// jsdom has no popovers, so the test brings the few calls the list makes. Layout and both engines are checked in a browser.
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
let w, doc, React, createRoot, hydrateRoot, server, ui, R, D
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-select-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body class="rx2"></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  const matches = w.Element.prototype.matches
  Object.assign(w.HTMLElement.prototype, {
    showPopover() { this._shown = true }, scrollIntoView() {},
    hidePopover() { this._shown = false; this.dispatchEvent(Object.assign(new w.Event('beforetoggle'), { newState: 'closed' })) },
  })
  w.Element.prototype.matches = function (selector) { return selector === ':popover-open' ? !!this._shown && this.isConnected : matches.call(this, selector) }
  Object.assign(globalThis, { window: w, document: doc, Option: w.Option, Event: w.Event, AbortController: w.AbortController, AbortSignal: w.AbortSignal, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement, ResizeObserver: w.ResizeObserver, getComputedStyle: w.getComputedStyle.bind(w), CSS: { supports: () => true }, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react'); ({ createRoot, hydrateRoot } = need('react-dom/client')); server = need('react-dom/server')
  ui = await import(pathToFileURL(join(temp, 'lib/index.js')).href)
  R = await import(pathToFileURL(join(temp, 'lib/react.js')).href)
  D = await import(pathToFileURL(join(temp, 'lib/react-dialogs.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const h = (...args) => React.createElement(...args), act = fn => React.act(async () => fn())
const click = el => act(() => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })))
const press = (el, key) => act(() => el.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
const list = input => input.parentNode.querySelector('[role=listbox]')
const shown = input => list(input).matches(':popover-open')
const active = input => list(input).querySelector('[data-active] .r-option-name')?.textContent
const names = input => [...list(input).querySelectorAll('[role=option]')].map(row => row.textContent)
const options = deps ? [['a', 'Model'], ['b', 'Moderator'], ['c', 'Admin']].map(([value, text]) => h('option', { key: value, value }, text)) : []
async function mount(element) {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  await act(() => root.render(element))
  return { host, input: host.querySelector('select'), render: next => act(() => root.render(next)), leave: async () => { await act(() => root.unmount()); host.remove() } }
}

test('the setting select has the markup of select(), and a list of the same part', { skip }, async () => {
  const dom = doc.body.appendChild(ui.select('Role', [{ label: 'Model', value: 'a' }, { label: 'Moderator', value: 'b' }, { label: 'Admin', value: 'c' }], 'b'))
  const { host, input, leave } = await mount(h(R.RXSettingSelect, { 'aria-label': 'Role', value: 'b', onChange() {} }, options))
  const plain = el => { const copy = el.cloneNode(true); copy.removeAttribute('data-width'); return copy.outerHTML.replace(/ (style|class)="[^"]*"|rx-options-\d+|=""/g, '').replace(/ ?\/>/g, '>') }
  await click(input); await click(dom.firstChild)
  assert.deepEqual([names(input), active(input)], [names(dom.firstChild), 'Moderator'])
  assert.equal(host.firstChild.className, dom.className)
  assert.equal(plain(list(input)), plain(list(dom.firstChild)))
  dom.remove(); await leave()
})

test('keys: arrows, Home, End, typed letters, Escape, and one change with the select as its target', { skip }, async () => {
  const seen = []
  function App() {
    const [value, set] = React.useState('b')
    return h('form', null, h(R.RXSettingSelect, { name: 'role', 'aria-label': 'Role', value, onChange: e => { seen.push([e.target.value, e.currentTarget.value, e.target.name]); set(e.target.value) } }, options))
  }
  const { host, input, leave } = await mount(h(App))
  await press(input, 'ArrowDown')
  assert.deepEqual([shown(input), doc.activeElement === list(input), input.getAttribute('aria-expanded'), list(input).getAttribute('aria-label')], [true, true, 'true', 'Role options'])
  for (const [key, want] of [['Home', 'Model'], ['ArrowUp', 'Admin'], ['ArrowDown', 'Model'], ['End', 'Admin'], ['m', 'Model'], ['o', 'Model'], ['d', 'Model'], ['e', 'Model'], ['r', 'Moderator']]) {
    await press(list(input), key)
    assert.equal(active(input), want, key)
  }
  await press(list(input), 'Escape')
  assert.deepEqual([shown(input), doc.activeElement === input, seen.length], [false, true, 0])
  await press(input, 'Enter'); await press(list(input), 'End'); await press(list(input), 'Enter')
  assert.deepEqual([seen, input.value, new w.FormData(host.firstChild).get('role'), doc.activeElement === input], [[['c', 'c', 'role']], 'c', 'c', true])
  await leave()
})

test('groups, disabled and hidden options, and options that change while the list is open', { skip }, async () => {
  const view = (tick, more) => h(R.RXSettingSelect, { 'aria-label': 'Workspace', value: 'w1', onChange() {}, ...more },
    h('optgroup', { label: 'Model' }, h('option', { value: 'w1' }, 'Main · ' + tick), h('option', { value: 'w2', disabled: true }, 'Closed')),
    h('optgroup', { label: 'Old', disabled: true }, h('option', { value: 'o' }, 'Old')), h('option', { value: 'x', hidden: true }, 'Hidden'),
    h('optgroup', { label: 'Sites' }, h('option', { value: 's' }, 'Shop'), tick > 1 && h('option', { value: 't' }, 'Tea')))
  const { input, render, leave } = await mount(view(0))
  await click(input)
  assert.deepEqual([...list(input).querySelectorAll('[role=group]')].map(el => el.getAttribute('aria-label')), ['Model', 'Old', 'Sites'])
  assert.deepEqual([...list(input).querySelectorAll('[role=option]')].map(el => [el.textContent, el.getAttribute('aria-disabled')]), [['Main · 0', null], ['Closed', 'true'], ['Old', 'true'], ['Shop', null]])
  const row = list(input).querySelector('[role=option]')
  await render(view(1))
  assert.ok(shown(input) && row.isConnected && row.textContent === 'Main · 1', 'a text is written in its row')
  await press(list(input), 'ArrowDown')
  assert.equal(active(input), 'Shop')
  await render(view(2))
  assert.deepEqual([shown(input), names(input).at(-1), active(input)], [true, 'Tea', 'Shop'])
  await render(view(2, { disabled: true }))
  assert.equal(shown(input), false)
  await click(input)
  assert.equal(shown(input), false)
  await leave()
})

test('a value without an option is shown as it is and leaves once another is chosen', { skip }, async () => {
  const view = (value, more) => h(R.RXSettingSelect, { 'aria-label': 'Role', value, onChange() {} }, options, more)
  const { input, render, leave } = await mount(view('gone'))
  assert.deepEqual([input.value, input.selectedOptions[0].text], ['gone', 'gone'])
  await click(input)
  assert.deepEqual([names(input), active(input)], [['Model', 'Moderator', 'Admin'], undefined])
  await press(list(input), 'ArrowUp')
  assert.equal(active(input), 'Admin')
  await render(view('gone', h('option', { key: 'g', value: 'gone' }, 'Came later')))
  assert.deepEqual([input.selectedOptions[0].text, input.options.length], ['Came later', 4])
  await render(view('a')); assert.deepEqual([input.value, input.options.length], ['a', 3])
  await leave()
})

test('ref, label, className, style and a list box of the system', { skip }, async () => {
  const ref = React.createRef(), calls = []
  const { host, leave } = await mount(h(React.StrictMode, null,
    h('label', { htmlFor: 'one' }, 'Points at it'), h(R.RXSettingSelect, { id: 'one', ref, className: 'h-7 w-auto! shadow-none', defaultValue: 'c' }, options),
    h('label', null, 'Around ', h(R.RXSettingSelect, { id: 'two', ref: node => { calls.push(node?.id ?? null) }, className: 'min-w-0 shadow-none', title: 'Hint' }, options)),
    h(R.RXSettingSelect, { id: 'many', multiple: true, defaultValue: ['a'] }, options)))
  const [one, two, many] = host.querySelectorAll('select')
  assert.deepEqual([ref.current, one.value, one.className, one.parentNode.dataset.width, two.parentNode.dataset.width, two.title], [one, 'c', 'r-field h-7 w-auto! shadow-none', 'own', 'full', 'Hint'])
  assert.deepEqual([list(one).getAttribute('aria-label'), list(two).getAttribute('aria-label'), host.querySelectorAll('[role=listbox]').length], ['Points at it options', 'Around options', 2])
  assert.ok(!many.closest('.r-select') && many.className.startsWith('r-field'))
  await click(one)
  await leave()
  assert.deepEqual([ref.current, calls.at(-1)], [null, null])
})

test('the server draws the select with its options, and the browser takes it over without a difference', { skip }, async () => {
  const view = h(R.RXSettingSelect, { 'aria-label': 'Role', value: 'b', onChange() {} }, options), html = server.renderToString(view)
  assert.match(html, /^<span class="r-select" data-component="Select" data-width="full"><select class="r-field " aria-label="Role"><option value="a">Model<\/option><option value="b" selected="">/)
  assert.doesNotMatch(html, /listbox|aria-expanded/)
  const host = doc.body.appendChild(doc.createElement('div')), wrong = []
  host.innerHTML = html
  let root
  await act(() => { root = hydrateRoot(host, view, { onRecoverableError: error => wrong.push(error) }) })
  await click(host.querySelector('select'))
  assert.deepEqual([wrong, active(host.querySelector('select'))], [[], 'Moderator'])
  await act(() => root.unmount())
})

test('in a React settings card every select has the height of the fields, and a finger gets the size for it', () => {
  const css = readFileSync(new URL('./ui/lib/react.css', import.meta.url), 'utf8')
  assert.match(css, /:is\(input,select\)\.r-field \{[^}]*height: 26px/)
  assert.match(css, /\.r-setting \.r-select > select\.r-field \{ height: 26px; line-height: 18px \}/)
  assert.match(css, /@media \(pointer: coarse\) \{\n[^\n]*:is\(input,select\)\.r-field[^\n]*\.r-select > select\.r-field \{ height: var\(--ui-field\) \}/)
})

test('react: a form field links its label, hint and error to the select', { skip }, async () => {
  const { host, input, leave } = await mount(h(D.FormField, { label: 'Kind', hint: 'A hint', error: 'Choose one', control: link => h(R.RXSettingSelect, { ...link, name: 'kind', defaultValue: 'b' }, options) }))
  assert.deepEqual([host.querySelector('label').htmlFor, input.getAttribute('aria-invalid')], [input.id, 'true'])
  assert.ok(input.id && input.getAttribute('aria-describedby').split(' ').every(id => doc.getElementById(id)))
  await click(input)
  assert.deepEqual([list(input).getAttribute('aria-label'), active(input)], ['Kind options', 'Moderator'])
  await leave()
})
