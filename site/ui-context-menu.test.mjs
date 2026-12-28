// contextMenu() opens at the press and stays after the release: the order of events. node --test site/ui-context-menu.test.mjs
// jsdom comes from UI_DEPS or node_modules. The popover here does what WebKit does: at a release it light-dismisses an auto
// popover that was shown during the press.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom/package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS'

let w, doc, contextMenu, pressing = false
if (deps) {
  w = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<!doctype html><body></body>', { pretendToBeVisual: true }).window
  doc = w.document
  const proto = w.HTMLElement.prototype, matches = w.Element.prototype.matches
  const hide = el => { if (!el._open) return; el._open = false; if (el.contains(doc.activeElement)) doc.activeElement.blur() }
  proto.showPopover = function () { this._open = true; this._during = pressing }
  proto.hidePopover = function () { hide(this) }
  proto.matches = function (selector) { return selector === ':popover-open' ? !!this._open : matches.call(this, selector) }
  Object.defineProperty(proto, 'popover', { get() { return this.getAttribute('popover') }, set(value) { if (value !== this.popover) hide(this); this.setAttribute('popover', value) } })
  Object.assign(globalThis, { window: w, document: doc, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement, AbortController: w.AbortController, MutationObserver: w.MutationObserver, getComputedStyle: w.getComputedStyle.bind(w), innerWidth: 900, innerHeight: 700 })
  ;({ contextMenu } = await import('./ui/lib/surfaces.js'))
  test.after(() => w.close())
}

const later = () => new Promise(ok => setTimeout(ok, 5))
function make() {
  doc.body.replaceChildren()
  const trigger = doc.createElement('button'), elsewhere = doc.createElement('button'), chosen = []
  const root = contextMenu(trigger, [{ label: 'Pin', value: 'pin' }, { label: 'Copy', value: 'copy' }], value => chosen.push(value))
  doc.body.append(root, elsewhere)
  elsewhere.focus() // jsdom says the window blurred when the first element takes the focus
  const list = root.querySelector('.rs-menu'), [pin, copy] = list.children
  let now = 0 // the time of the events: a test says how long a button is held
  const send = (el, type, { x = 40, y = 40, after = 0, ...more } = {}) => {
    if (type === 'pointerdown') pressing = true
    const event = new w.MouseEvent(type, { bubbles: true, composed: true, cancelable: true, clientX: x, clientY: y, ...more })
    Object.defineProperty(event, 'timeStamp', { value: now += after })
    el.dispatchEvent(event)
    // The light dismiss of WebKit, after the listeners.
    if (type === 'pointerup') { pressing = false; if (list.popover === 'auto' && list._open && list._during) list.hidePopover() }
  }
  return { trigger, elsewhere, list, pin, copy, chosen, send, press: () => { send(trigger, 'pointerdown'); send(trigger, 'contextmenu') } }
}
const open = m => [!!m.list._open, m.list.popover]

test('context menu: it stands at the press and stays after the release', { skip }, async () => {
  const m = make()
  m.press()
  assert.deepEqual([...open(m), doc.activeElement === m.pin], [true, 'manual', true])
  m.send(m.trigger, 'pointerup')
  await later()
  assert.deepEqual([...open(m), doc.activeElement === m.pin, m.chosen], [true, 'auto', true, []])
})

test('context menu: a release on a row after a drag chooses it, at the place of the press it chooses nothing', { skip }, async () => {
  const m = make()
  m.press()
  m.send(m.pin, 'pointerup', { x: 42, y: 41 })
  await later()
  assert.deepEqual([m.chosen, ...open(m)], [[], true, 'auto'])
  m.press()
  m.send(m.copy, 'pointerup', { x: 60, y: 90, after: 300 })
  await later()
  assert.deepEqual([m.chosen, ...open(m), doc.activeElement === m.trigger], [['copy'], false, 'auto', true])
})

test('context menu: a quick click that drifts chooses nothing, a held and dragged one does', { skip }, async () => {
  for (const [after, chosen] of [[80, []], [299, []], [300, ['copy']]]) {
    const m = make()
    m.press()
    m.send(m.copy, 'pointerup', { x: 47, y: 40, after })
    await later()
    assert.deepEqual([m.chosen, !!m.list._open], [chosen, !chosen.length], after + ' ms')
  }
})

test('context menu: a release that never comes leaves nothing behind', { skip }, async () => {
  for (const [name, end] of [['pointercancel', m => m.send(m.trigger, 'pointercancel')], ['blur of the window', () => w.dispatchEvent(new w.Event('blur'))], ['a press in the menu', m => m.send(m.copy, 'pointerdown')]]) {
    const m = make()
    m.press()
    end(m)
    await later()
    assert.deepEqual(open(m), [true, 'auto'], name)
  }
  for (const where of ['elsewhere', 'trigger']) {
    const m = make()
    m.press()
    m.send(m[where], 'pointerdown')
    assert.deepEqual(open(m), [false, 'auto'], 'a press outside the menu closes it, as it would have')
  }
})

test('context menu: a second right press moves it, a Ctrl-click does not close it, a click still toggles', { skip }, async () => {
  const m = make()
  m.press()
  m.send(m.trigger, 'pointerup')
  await later()
  m.send(m.trigger, 'pointerdown', { x: 200 })
  m.send(m.trigger, 'contextmenu', { x: 200 })
  m.send(m.trigger, 'pointerup', { x: 200 })
  m.send(m.trigger, 'click', { detail: 1, ctrlKey: true })
  await later()
  assert.deepEqual([...open(m), m.list.style.left], [true, 'auto', '200px'])
  m.send(m.trigger, 'pointerdown')
  m.send(m.trigger, 'pointerup')
  m.send(m.trigger, 'click', { detail: 1 })
  assert.deepEqual(open(m), [false, 'auto'])
  m.trigger.click()
  assert.deepEqual(open(m), [true, 'auto'], 'a click from a key opens it')
})

test('context menu: without a press it opens as before: the menu key, Shift+F10, an event after the release', { skip }, () => {
  for (const act of [m => m.trigger.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ContextMenu' })), m => m.trigger.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'F10', shiftKey: true })), m => m.send(m.trigger, 'contextmenu')]) {
    const m = make()
    act(m)
    assert.deepEqual([...open(m), doc.activeElement === m.pin], [true, 'auto', true])
  }
})

test('context menu: the web view shows no menu of its own over it', { skip }, () => {
  const m = make()
  assert.equal(m.pin.dispatchEvent(new w.MouseEvent('contextmenu', { bubbles: true, cancelable: true })), false)
})

test('context menu: the page hears a press only while it goes on', { skip }, async () => {
  const m = make(), live = new Set, add = doc.addEventListener, win = w.addEventListener
  const count = target => function (type, fn, options) { const key = {}; live.add(key); options?.signal?.addEventListener('abort', () => live.delete(key)); return target.call(this, type, fn, options) }
  doc.addEventListener = count(add); w.addEventListener = count(win)
  try {
    for (let i = 0; i < 3; i++) { m.press(); assert.equal(live.size, 4); m.send(m.trigger, 'pointerup'); await later(); assert.equal(live.size, 0) }
  } finally { doc.addEventListener = add; w.addEventListener = win }
})
