// One rule for the focus ring: none after the pointer, also when the focus comes back to an opener; one by keys.
// jsdom has no :focus-visible of its own: the state the rule reads and the rule itself are checked here, the drawing in a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')].find(dir => dir && existsSync(join(dir, 'jsdom', 'package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS to a node_modules folder with jsdom'
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

test('the pointer and the keys say how the last thing was done, and Escape, Enter and Space do not', { skip }, async () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const { window } = new JSDOM('<main class="rx2"><button id="row">Row</button><button id="close">Close</button></main>', { pretendToBeVisual: true })
  const old = Object.fromEntries(['document', 'window'].map(key => [key, globalThis[key]]))
  try {
    Object.assign(globalThis, { document: window.document, window })
    const ring = await import('./ui/lib/focus-ring.js'), root = document.documentElement
    const key = name => document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true }))
    const press = (el, type = 'pointerdown') => el.dispatchEvent(new window.Event(type, { bubbles: true }))
    const row = document.querySelector('#row'), close = document.querySelector('#close')
    // Nothing done yet: a ring is allowed, as for a person who starts with the keys.
    assert.deepEqual([root.dataset.uiInput, ring.byKeys(), ring.focusOptions()], [undefined, true, { preventScroll: true }])
    // Opened with the pointer and closed with X: the focus goes back to the row without a ring.
    press(row)
    press(close)
    row.focus(ring.focusOptions())
    assert.deepEqual([root.dataset.uiInput, ring.byKeys(), ring.focusOptions(), document.activeElement], ['pointer', false, { preventScroll: true, focusVisible: false }, row])
    // Closed with Escape, or by a press outside: still no ring. Enter and Space press what has the focus and change nothing.
    for (const name of ['Escape', 'Enter', ' ']) { key(name); assert.equal(root.dataset.uiInput, 'pointer', name) }
    press(document.body, 'mousedown')
    assert.equal(root.dataset.uiInput, 'pointer')
    // The next Tab shows the ring again; opened and closed by keys it stays.
    key('Tab')
    assert.deepEqual([root.dataset.uiInput, ring.byKeys()], ['keys', true])
    for (const name of ['Enter', 'Escape']) key(name)
    assert.deepEqual([root.dataset.uiInput, ring.focusOptions()], ['keys', { preventScroll: true }])
    for (const name of ['ArrowDown', 'Home', 'PageUp']) { press(row, 'touchstart'); key(name); assert.equal(root.dataset.uiInput, 'keys', name) }
    // A shortcut is not a move by keys.
    press(row)
    document.body.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowLeft', metaKey: true, bubbles: true }))
    assert.equal(root.dataset.uiInput, 'pointer')
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
})

test('ui.css draws no ring after the pointer, except in fields a person types into', () => {
  const css = read('ui.css')
  const rule = css.split('\n').find(line => line.startsWith(':root[data-ui-input=pointer] :focus-visible')) ?? assert.fail('the rule')
  assert.match(rule, /\{ outline-color: transparent !important \}$/)
  for (const kept of [':not(textarea)', ':not(select)', ':not([contenteditable])', ':not(input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]))']) assert.ok(rule.includes(kept), kept)
  // The parts whose ring is a shadow follow the same state.
  for (const part of ['.ui-markdown-page:focus-visible', '.ui-thread:focus-visible', '.ui-virtual-list:focus-visible', '.ui-virtual-row:focus-visible', '.pf-main:focus-visible > .pf-top']) {
    assert.ok(css.includes(':root[data-ui-input=pointer] ' + part), part)
  }
  // Every part gets the state: core.js and the main entry load held-key.js, which loads focus-ring.js.
  assert.match(read('held-key.js'), /^import '\.\/focus-ring\.js'$/m)
  for (const file of ['core.js', 'index.js']) assert.match(read(file), /from '\.\/held-key\.js'|import '\.\/held-key\.js'/, file)
  // No part keeps a rule of its own for how the last thing was done.
  for (const file of readdirSync(new URL('./ui/lib/', import.meta.url)).filter(name => name.endsWith('.js') && name !== 'focus-ring.js')) {
    assert.doesNotMatch(read(file), /dataset\.uiInput|data-ui-input/, file)
  }
})

test('a bundler keeps the file that hears the pointer and the keys', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.ok(pkg.sideEffects.includes('./focus-ring.js'))
})
