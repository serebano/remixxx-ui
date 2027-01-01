// The tab strip without a browser: node --test site/ui-tab-strip.test.mjs
// It runs on the small counting document of ui-checks/tiny-dom.mjs. Sizes come from the test: widths through
// ResizeObserver entries, rectangles through a `rect` the test puts on an element. What needs real layout and
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { tabStrip, definition } from './ui/lib/tab-strip.js'
import { panelId } from './ui/lib/tab-panel.js'
import { icon } from './ui/lib/icons.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'react/package.json')) && existsSync(join(dir, 'react-dom/package.json')))
const sizes = { '--ui-tab-min': '88px', '--ui-tab-gap': '2px', '--ui-tab-button': '28px' }

// The document, with what the strip uses beyond the list: custom events, the sizes from tab-strip.css, rectangles.
function page() {
  const env = tinyDom(), view = env.document.defaultView, proto = Object.getPrototypeOf(env.document.body)
  env.rects = 0
  view.CustomEvent = class { constructor(type, init = {}) { Object.assign(this, init, { type }) } preventDefault() { this.defaultPrevented = true } }
  view.getComputedStyle = () => ({ getPropertyValue: name => sizes[name] })
  proto.getBoundingClientRect = function () { env.rects++; return this.rect ?? { left: 0, right: 0, top: 0, bottom: 0 } }
  proto.cloneNode = function () { // attributes and elements, which is all a tab has
    const copy = env.document.createElement(this.localName)
    for (const [name, value] of this.attributes) copy.setAttribute(name, value)
    for (const kid of this.children) copy.appendChild(kid.cloneNode())
    return copy
  }
  // What the menu of menu.js asks of a page: its items by class, a window that is listened to, sizes.
  const fits = (node, one) => one[0] === '.' ? cls(one.slice(1))(node) : one[0] === '[' ? (([, name, value]) => node.getAttribute(name) === value)(one.match(/^\[([\w-]+)="(.*)"\]$/)) : node.localName === one
  proto.closest = function (one) { for (let node = this; node?.nodeType; node = node.parentNode) if (fits(node, one)) return node; return null }
  proto.querySelector = function (one) { return all(this, node => fits(node, one))[0] ?? null }
  proto.matches = function (one) { return false }
  Object.defineProperty(proto, 'classList', { get() { return { contains: name => cls(name)(this) } } })
  // Listeners without a signal are those of the view, which leave with their element. Capture comes first, and an event can be stopped.
  const listen = proto.addEventListener, early = new WeakSet
  proto.addEventListener = function (type, fn, options) {
    if (options?.capture) early.add(fn)
    listen.call(this, type, fn, options)
    if (!options?.signal) env.count.listeners--
  }
  proto.dispatchEvent = function (event) {
    event.target ??= this
    const path = [], stop = event.stopPropagation
    let ended = false
    event.stopPropagation = () => { ended = true; stop?.() }
    for (let node = this; node; node = node.parentNode) path.push(node)
    if (this.isConnected) path.push(env.document)
    const run = (nodes, first) => { for (const node of nodes) { if (ended) return; event.currentTarget = node; for (const fn of [...node.listeners?.get(event.type) ?? []]) if (early.has(fn) === first) fn.call(node, event) } }
    run([...path].reverse(), true)
    run(path, false)
    return !event.defaultPrevented
  }
  // As in a browser, an element that leaves the page leaves the focus to the body.
  let held = null
  Object.defineProperty(env.document, 'activeElement', { get: () => held?.isConnected ? held : env.document.body, set: node => { held = node } })
  proto.offsetLeft = proto.offsetTop = 0
  proto.offsetWidth = 200
  proto.offsetHeight = 150
  view.innerWidth = 1000
  view.innerHeight = 800
  view.addEventListener = (type, fn, options) => { env.count.listeners++; options.signal.addEventListener('abort', () => env.count.listeners--) }
  globalThis.document = env.document
  return env
}
const tick = () => new Promise(done => setTimeout(done, 0))
const all = (node, pass, out = []) => { for (const kid of node.children) { if (pass(kid)) out.push(kid); all(kid, pass, out) } return out }
const cls = name => node => (node.getAttribute('class') ?? '').split(' ').includes(name)
const part = name => node => node.getAttribute('data-part') === name
const order = strip => all(strip, cls('ui-tab-item')).map(item => item.getAttribute('data-tab'))
const tab = (strip, id) => all(strip, part('tab')).find(node => node.parentNode.getAttribute('data-tab') === id)
const fire = (target, type, more = {}) => { const event = { type, button: 0, pointerId: 1, preventDefault() { this.defaultPrevented = true }, stopPropagation() {}, ...more }; target.dispatchEvent(event); return event }
const key = (key, more) => fire(document.activeElement, 'keydown', { key, ...more })
const pressTab = target => {
  fire(target, 'pointerdown')
  fire(target, 'pointerup')
  fire(target, 'click')
}
const menuOf = strip => all(strip, node => node.getAttribute('role') === 'menu')[0]
const items = strip => all(strip, node => node.getAttribute('role') === 'menuitem')
/** The fade of a closing menu has no transition here: its timer ends it. */
const faded = () => new Promise(done => setTimeout(done, 260))
const labels = { more: 'More tabs', add: 'New tab', close: name => 'Close ' + name, moved: (name, position, count) => name + ', ' + position + ' of ' + count, pending: 'working' }
const sample = n => Array.from({ length: n }, (_, i) => ({ id: 't' + (i + 1), label: 'Tab ' + (i + 1), glyph: 'file' }))

// A host as an app would write it: its own tabs and selection, and the strip told about each change.
function host(env, options = {}) {
  const st = { tabs: options.tabs ?? sample(3), selected: options.selected ?? 't1', log: [], made: [], disposed: [] }
  const strip = tabStrip({
    label: 'Open tabs', labels, tabs: st.tabs, selected: st.selected,
    renderPanel: id => { st.made.push(id); return Object.assign(document.createElement('section'), { dispose: () => st.disposed.push(id) }) },
    onSelect: id => { st.log.push('select ' + id); strip.update({ selected: st.selected = id }) },
    onClose: id => { st.log.push('close ' + id); strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== id) }) },
    onAdd: button => { st.log.push('add'); st.button = button },
    onReorder: (id, index) => {
      st.log.push('reorder ' + id + ' ' + index)
      const moved = st.tabs.find(item => item.id === id), rest = st.tabs.filter(item => item.id !== id)
      strip.update({ tabs: st.tabs = [...rest.slice(0, index), moved, ...rest.slice(index)] })
    },
    ...options.more,
  })
  for (const name in options.more) if (options.more[name] === undefined) strip.update({ [name]: undefined })
  env.document.body.append(strip)
  return { strip, st, fit: all(strip, cls('ui-tab-fit'))[0], width: async width => { env.resize([all(strip, cls('ui-tab-fit'))[0], 28, width]); await tick() } }
}
// Rectangles as a row of equal tabs would have them.
function lay(strip, left = 8, width = 100, top = 0) {
  const items = all(strip, cls('ui-tab-item'))
  items.forEach((item, i) => { item.rect = { left: left + i * (width + 2), right: left + i * (width + 2) + width, top: top + 9, bottom: top + 37 } })
  all(strip, cls('ui-tab-row'))[0].rect = { left: 0, right: 576, top, bottom: top + 46 }
  all(strip, cls('ui-tab-fit'))[0].rect = { left, right: 500, top: top + 9, bottom: top + 37 }
}

test('roles, names and the one Tab stop', () => {
  const env = page(), { strip } = host(env)
  const list = all(strip, node => node.getAttribute('role') === 'tablist')[0], tabs = all(strip, part('tab')), panels = all(strip, node => node.getAttribute('role') === 'tabpanel')
  assert.equal(list.getAttribute('aria-label'), 'Open tabs')
  assert.deepEqual(tabs.map(node => [node.localName, node.getAttribute('role'), node.getAttribute('aria-selected'), node.getAttribute('tabindex')]), [['button', 'tab', 'true', '0'], ['button', 'tab', 'false', '-1'], ['button', 'tab', 'false', '-1']])
  assert.equal(panels.length, 1, 'only the selected tab has content yet')
  assert.equal(panels[0].getAttribute('aria-labelledby'), tabs[0].id)
  assert.equal(tabs[0].getAttribute('aria-controls'), panels[0].id)
  assert.equal(tabs[1].getAttribute('aria-controls'), null)
  const close = all(strip, part('close'))
  assert.deepEqual(close.map(node => [node.getAttribute('aria-label'), node.getAttribute('tabindex'), node.parentNode === tabs[close.indexOf(node)].parentNode]), [['Close Tab 1', '-1', true], ['Close Tab 2', '-1', true], ['Close Tab 3', '-1', true]], 'the close button stands next to its tab, not inside it')
  assert.equal(all(strip, part('add'))[0].getAttribute('aria-label'), 'New tab')
  assert.equal(all(strip, part('more')).length, 0)
  assert.equal(all(strip, node => node.getAttribute('tabindex') === '0' && node.getAttribute('role') !== 'tabpanel').length, 1)
})

test('content is made once per tab, kept while hidden, and disposed when its tab leaves', async () => {
  const env = page(), { strip, st } = host(env)
  const panel = id => all(strip, node => node.getAttribute('role') === 'tabpanel').find(node => node.id.endsWith('-p-' + id))
  const first = panel('t1'), content = first.firstChild, made = env.count.created
  pressTab(tab(strip, 't2'))
  await tick()
  assert.deepEqual(st.made, ['t1', 't2'], 'content is asked for when the tab is first selected')
  assert.ok(panel('t1') === first && first.firstChild === content, 'the first panel is the same element with the same content')
  assert.deepEqual([first.getAttribute('hidden'), first.getAttribute('inert'), first.getAttribute('tabindex')], ['', '', null], 'hidden and inert')
  assert.deepEqual([panel('t2').getAttribute('hidden'), panel('t2').getAttribute('tabindex')], [null, '0'])
  assert.equal(env.count.created - made, 2, 'one panel and its content, nothing else was made')
  pressTab(tab(strip, 't1'))
  pressTab(tab(strip, 't2'))
  await tick()
  assert.deepEqual(st.made, ['t1', 't2'], 'selecting again asks for nothing')
  const before = [...first.parentNode.childNodes]
  strip.update({ tabs: st.tabs = [st.tabs[2], st.tabs[1], st.tabs[0]] })
  await tick()
  assert.deepEqual(order(strip), ['t3', 't2', 't1'])
  assert.deepEqual([...first.parentNode.childNodes], before, 'a new order of the tabs does not move their content')
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't1') })
  await tick()
  assert.deepEqual(st.disposed, ['t1'], 'content of a tab that left is disposed')
  assert.equal(panel('t1'), undefined)
  strip.dispose()
  strip.dispose()
  assert.deepEqual(st.disposed, ['t1', 't2'], 'content still held is disposed once with the strip')
  assert.ok(strip.signal.aborted)
})

test('update changes in place, and several updates give one view run', async () => {
  const env = page()
  let views = 0
  const strip = (await import('./ui/lib/core.js')).dom({ ...definition, view: (...args) => (views++, definition.view(...args)) })({ label: 'Open tabs', labels, tabs: sample(3), selected: 't1', onSelect() {} })
  env.document.body.append(strip)
  const nodes = all(strip, cls('ui-tab-item')), made = env.count.created, listeners = env.count.listeners
  strip.update({ selected: 't2' })
  strip.update({ tabs: [...sample(3), { id: 't4', label: 'Tab 4' }] })
  strip.update({ onSelect() {} })
  assert.equal(views, 1)
  await tick()
  assert.equal(views, 2)
  assert.deepEqual(all(strip, cls('ui-tab-item')).slice(0, 3), nodes, 'tabs that stay are the same elements')
  assert.equal(env.count.created - made, 3, 'one tab: its item, its button and its label')
  assert.equal(env.count.listeners, listeners, 'no listener was added')
  assert.equal(tab(strip, 't2').getAttribute('aria-selected'), 'true')
  assert.equal(all(strip, part('close')).length, 0, 'no close button without onClose')
  assert.equal(all(strip, part('add')).length, 0, 'no add button without onAdd')
  assert.equal(all(strip, cls('ui-tab-place'))[0].getAttribute('data-tab'), 't2', 'without renderPanel the strip only gives the place')
  assert.equal(tab(strip, 't4').getAttribute('aria-controls'), panelId('t4'), 'and points at the content the group holds')
  strip.dispose()
})

test('fit: tabs that do not fit leave the row, from sizes that are observed and never read', async () => {
  const env = page(), { strip, st, width } = host(env, { tabs: sample(9), selected: 't8' })
  assert.equal(order(strip).length, 9, 'before the row is measured every tab is rendered')
  await width(454)
  assert.deepEqual(order(strip), ['t1', 't2', 't3', 't8'], 'four of 88 fit beside the two buttons, and the selected tab is one of them')
  const more = all(strip, part('more'))[0]
  assert.deepEqual([more.getAttribute('aria-label'), more.getAttribute('aria-haspopup'), more.getAttribute('aria-expanded')], ['More tabs', 'menu', 'false'])
  const kept = all(strip, cls('ui-tab-item'))
  let views = env.count.created
  for (const size of [452, 440, 430, 424, 420, 418]) await width(size)
  assert.ok(all(strip, cls('ui-tab-item')).every((item, i) => item === kept[i]) && env.count.created === views, 'a resize that changes no count changes nothing')
  await width(300)
  assert.deepEqual(order(strip), ['t1', 't8'])
  await width(2000)
  assert.equal(order(strip).length, 9)
  assert.equal(all(strip, part('more')).length, 0)
  assert.equal(env.rects, 0, 'no rectangle was read')
  // the menu of the rest
  await width(454)
  fire(all(strip, part('more'))[0], 'pointerdown')
  await tick()
  assert.deepEqual(items(strip).map(item => item.textContent), ['Tab 4', 'Tab 5', 'Tab 6', 'Tab 7', 'Tab 9'])
  assert.deepEqual([menuOf(strip).getAttribute('aria-label'), all(strip, part('more'))[0].getAttribute('aria-expanded')], ['More tabs', 'true'])
  assert.equal(document.activeElement, menuOf(strip), 'after a press focus is in the menu and no item is marked')
  key('ArrowDown')
  key('ArrowDown')
  key('Enter')
  await tick()
  assert.equal(st.selected, 't5')
  assert.deepEqual(order(strip), ['t1', 't2', 't3', 't5'])
  assert.equal(document.activeElement, tab(strip, 't5'), 'the chosen tab has focus')
  assert.equal(all(strip, part('more'))[0].getAttribute('aria-expanded'), 'false')
  await faded()
  assert.equal(menuOf(strip), undefined)
  strip.dispose()
})

test('fit: a row narrower than one tab lets that tab give way, and under 44 sends it to the list', async () => {
  const env = page(), { strip, fit, width } = host(env, { tabs: sample(3), selected: 't1' })
  const css = readFileSync(new URL('./ui/lib/tab-strip.css', import.meta.url), 'utf8')
  await width(200)
  assert.deepEqual([order(strip), fit.hasAttribute('data-tight')], [['t1'], false], 'one tab of 88 and two buttons fit in 200')
  // 150 holds 88 + 2 + 28 + 2 + 28 = 148, so the tab keeps its least width; 140 does not
  await width(140)
  assert.deepEqual([order(strip), fit.hasAttribute('data-tight')], [['t1'], true], 'the one tab stays and the row says it is tight')
  assert.match(css, /\.ui-tab-fit\[data-tight\] \.ui-tab-item \{[^}]*min-inline-size: 0/, 'a tight row takes the least width off its tab')
  assert.match(css, /\.ui-tab-fit\[data-tight\] > \.ui-tab-button \{ flex: none \}/, 'and its buttons keep theirs')
  // 44 + 2 + 28 + 2 + 28 = 104
  await width(104)
  assert.deepEqual(order(strip), ['t1'], 'a tab of 44 still has room')
  await width(103)
  assert.deepEqual([order(strip), fit.hasAttribute('data-tight')], [[], false], 'under 44 the tab leaves the row')
  assert.deepEqual([all(strip, part('more')).length, all(strip, part('add')).length], [1, 1], 'both buttons stay')
  assert.equal(all(strip, part('more'))[0].tabIndex, 0, 'the list of the rest is the one Tab stop now')
  fire(all(strip, part('more'))[0], 'pointerdown')
  await tick()
  assert.deepEqual(items(strip).map(item => item.textContent), ['Tab 1', 'Tab 2', 'Tab 3'], 'every tab is in the list')
  await width(200)
  assert.deepEqual([order(strip), fit.hasAttribute('data-tight')], [['t1'], false], 'with room again the tab is back')
  strip.dispose()
})

test('keyboard: arrows, Home and End move focus, Delete closes, Option and an arrow reorders', async () => {
  const env = page(), { strip, st } = host(env, { tabs: [...sample(3), { id: 'pin', label: 'Pinned', draggable: false }] })
  tab(strip, 't1').focus()
  key('ArrowRight')
  await tick()
  assert.equal(document.activeElement, tab(strip, 't2'))
  assert.equal(st.selected, 't1', 'focus moved, the selection did not')
  assert.deepEqual(all(strip, part('tab')).map(node => node.getAttribute('tabindex')), ['-1', '0', '-1', '-1'])
  key('End')
  assert.equal(document.activeElement, tab(strip, 'pin'))
  key('ArrowRight')
  assert.equal(document.activeElement, all(strip, part('add'))[0], 'the add button follows the last tab')
  key('ArrowRight')
  assert.equal(document.activeElement, tab(strip, 't1'))
  fire(document.activeElement, 'click')
  assert.deepEqual(st.log, [], 'Enter on the selected tab does nothing')
  key('ArrowRight', { altKey: true })
  await tick()
  assert.deepEqual(order(strip), ['t2', 't1', 't3', 'pin'])
  assert.equal(st.log.at(-1), 'reorder t1 1')
  assert.equal(document.activeElement, tab(strip, 't1'), 'the moved tab keeps focus')
  assert.equal(all(strip, node => node.getAttribute('role') === 'status')[0].textContent, 'Tab 1, 2 of 4')
  key('ArrowRight', { altKey: true })
  await tick()
  key('ArrowRight', { altKey: true })
  await tick()
  assert.deepEqual(order(strip), ['t2', 't3', 't1', 'pin'], 'a tab that cannot be dragged is not passed')
  key('ArrowLeft')
  key('Delete')
  await tick()
  assert.equal(st.log.at(-1), 'close t3')
  assert.equal(document.activeElement, tab(strip, 't1'), 'focus is on the tab that took its place')
  key('ArrowRight')
  fire(document.activeElement, 'click')
  await tick()
  assert.equal(st.selected, 'pin', 'a click without a press selects')
  key('Backspace')
  await tick()
  assert.deepEqual(order(strip), ['t2', 't1'])
  assert.equal(document.activeElement, tab(strip, 't1'), 'after the last tab, the one before')
  strip.update({ tabs: st.tabs = [{ id: 'keep', label: 'Keep', closable: false }] })
  await tick()
  tab(strip, 'keep').focus()
  key('Delete')
  assert.equal(st.log.at(-1), 'close pin', 'a tab that is not closable stays')
  strip.dispose()
})

test('a draggable tab selects once on release, while Add still acts on press', async () => {
  const env = page(), { strip, st } = host(env)
  const add = all(strip, part('add'))[0]
  fire(tab(strip, 't2'), 'pointerdown')
  assert.deepEqual(st.log, [])
  fire(tab(strip, 't2'), 'pointerup')
  assert.deepEqual(st.log, ['select t2'])
  fire(tab(strip, 't2'), 'click')
  fire(add, 'pointerdown')
  assert.ok(st.button === add, 'onAdd receives its button')
  fire(add, 'click')
  assert.deepEqual(st.log, ['select t2', 'add'])
  fire(add, 'click')
  assert.deepEqual(st.log, ['select t2', 'add', 'add'], 'a click without a press is a press')
  fire(all(strip, part('close'))[0], 'pointerdown')
  assert.equal(st.log.length, 3, 'the close button waits for the release')
  fire(all(strip, part('close'))[0], 'click')
  assert.equal(st.log.at(-1), 'close t1')
  fire(tab(strip, 't3'), 'pointerdown', { button: 2 })
  assert.equal(st.selected, 't2', 'only the main button selects')
  fire(tab(strip, 't3'), 'auxclick', { button: 1 })
  assert.equal(st.log.at(-1), 'close t3', 'the middle button closes')
  strip.dispose()
})

test('cancelling a tab gesture preserves selection, order, focus, draft and unread state', async () => {
  for (const id of ['t1', 't2']) for (const dragKind of [undefined, 'tab']) {
    const env = page(), tabs = sample(3)
    tabs[1].state = { status: 'unread' }
    const { strip, st } = host(env, { tabs, more: { dragKind, onDrop: () => assert.fail('unexpected drop') } })
    lay(strip)
    const draft = all(strip, node => node.getAttribute('role') === 'tabpanel')[0].firstChild
    draft.textContent = 'Unsent'
    tab(strip, 't1').focus()
    for (const cancel of ['Escape', 'pointercancel', 'lostpointercapture', 'outside', 'above', 'below', 'right', 'before drag']) {
      const start = { clientX: id === 't1' ? 58 : 160, clientY: 23 }
      const end = { clientX: cancel === 'right' ? 576 : 270, clientY: ({ outside: 240, above: -1, below: 46 })[cancel] ?? 23 }
      fire(tab(strip, id), 'pointerdown', start)
      if (cancel !== 'before drag') fire(strip, 'pointermove', end)
      if (cancel === 'Escape' || cancel === 'before drag') fire(env.document.body, 'keydown', { key: 'Escape' })
      if (cancel === 'pointercancel' || cancel === 'lostpointercapture') fire(strip, cancel)
      fire(strip, 'pointerup', end)
      // A compatibility click can land on the tab now underneath the pointer.
      fire(tab(strip, 't3'), 'click', { detail: 1 })
      await tick()
      assert.deepEqual(st.log, [], cancel)
      assert.equal(st.selected, 't1')
      assert.deepEqual(st.made, ['t1'])
      assert.equal(document.activeElement, tab(strip, 't1'))
      assert.deepEqual(order(strip), ['t1', 't2', 't3'])
      assert.equal(tab(strip, 't2').getAttribute('data-state'), 'unread')
      assert.equal(draft.textContent, 'Unsent')
      assert.ok(draft.isConnected)
    }
    strip.dispose()
  }
})

test('a drag reorders once at the top of the strip and leaves the next pixel below for a pane', async () => {
  const env = page(), { strip, st } = host(env, { more: { dragKind: 'tab' } })
  const ends = []
  env.document.addEventListener('ui-dragend', e => ends.push([e.detail.home, e.detail.dropped]))
  for (const y of [46, 0]) {
    lay(strip)
    fire(tab(strip, 't2'), 'pointerdown', { clientX: 160, clientY: 23 })
    fire(strip, 'pointermove', { clientX: 270, clientY: y })
    fire(strip, 'pointerup', { clientX: 270, clientY: y })
    fire(tab(strip, 't2'), 'click')
    await tick()
    assert.deepEqual(st.log, y === 46 ? [] : ['reorder t2 2'])
    assert.equal(st.selected, 't1')
  }
  assert.deepEqual(ends, [[undefined, true], [true, false]])
  strip.dispose()
})

test('dragging: rectangles are read once, neighbours slide with transforms, the release reports the place', async () => {
  const env = page(), { strip, st } = host(env, { tabs: [...sample(4), { id: 'pin', label: 'Pinned', draggable: false }], more: { dragKind: 'tab' } }), seen = []
  for (const type of ['ui-dragstart', 'ui-dragmove', 'ui-dragend']) env.document.addEventListener(type, event => seen.push([type, event.detail.item.kind + ':' + event.detail.item.id, event.detail.at.x, event.detail.dropped, event.detail.home]))
  lay(strip)
  const items = all(strip, cls('ui-tab-item')), moves = () => items.map(item => item.style.transform)
  fire(tab(strip, 't1'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 60, clientY: 23 })
  assert.equal(env.rects, 0, 'a press that has not moved far is not a drag')
  fire(strip, 'pointermove', { clientX: 100, clientY: 23 })
  const read = env.rects
  assert.equal(read, 6, 'five tabs and the row, once')
  assert.deepEqual(moves(), ['', '', '', '', ''], 'nothing is written before the frame')
  env.frame()
  assert.deepEqual(moves(), ['translate(42px,0px)', '', '', '', ''])
  assert.ok(strip.getAttribute('data-dragging') === '' && items[0].getAttribute('data-drag') === '')
  for (const x of [120, 140, 170, 230]) fire(strip, 'pointermove', { clientX: x, clientY: 23 })
  env.frame()
  assert.deepEqual(moves(), ['translate(172px,0px)', 'translateX(-102px)', 'translateX(-102px)', '', ''], 'two neighbours made room')
  fire(strip, 'pointermove', { clientX: 540, clientY: 23 })
  env.frame()
  assert.deepEqual(moves(), ['translate(306px,0px)', 'translateX(-102px)', 'translateX(-102px)', 'translateX(-102px)', ''], 'the tab stops before one that cannot be dragged')
  fire(strip, 'pointermove', { clientX: 230, clientY: 23 })
  env.frame()
  assert.equal(env.rects, read, 'no rectangle is read while dragging')
  assert.deepEqual(order(strip), ['t1', 't2', 't3', 't4', 'pin'], 'and nothing is reordered')
  assert.deepEqual(seen.map(event => event[0]), ['ui-dragstart', 'ui-dragmove', 'ui-dragmove', 'ui-dragmove', 'ui-dragmove'], 'one move event per frame')
  fire(strip, 'pointerup', { clientX: 230, clientY: 23 })
  assert.equal(st.log.at(-1), 'reorder t1 2', 'the place among the other tabs')
  assert.deepEqual(seen.at(-1), ['ui-dragend', 'tab:t1', 230, false, true], 'a release in its own row is not offered to other targets, and they are told so while it is there')
  assert.equal(strip.getAttribute('data-dragging'), null)
  await tick()
  assert.deepEqual(order(strip), ['t2', 't3', 't1', 't4', 'pin'])
  assert.deepEqual(all(strip, cls('ui-tab-item')).slice().sort((a, b) => items.indexOf(a) - items.indexOf(b)), items, 'the same elements')
  assert.deepEqual(moves(), ['translateX(-32px)', '', '', '', ''], 'the tab starts where it was let go, in its new place')
  assert.equal(strip.getAttribute('data-settle'), '')
  env.frame()
  assert.deepEqual(moves(), ['', '', '', '', ''])
  assert.ok(strip.getAttribute('data-settle') === null && items[0].getAttribute('data-drag') === null)
  // Escape, and a tab that may not move
  lay(strip)
  seen.length = 0
  fire(tab(strip, 't2'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 200, clientY: 23 })
  env.frame()
  const escape = fire(env.document.body, 'keydown', { key: 'Escape' })
  assert.ok(escape.defaultPrevented)
  assert.deepEqual(seen.at(-1), ['ui-dragend', 'tab:t2', 200, false, true])
  assert.equal(st.log.filter(line => line.startsWith('reorder')).length, 1)
  assert.deepEqual(all(strip, cls('ui-tab-item')).map(item => item.style.transform), ['', '', '', '', ''])
  fire(strip, 'pointermove', { clientX: 300, clientY: 23 })
  fire(strip, 'pointerup', { clientX: 300, clientY: 23 })
  assert.equal(st.log.filter(line => line.startsWith('reorder')).length, 1, 'the drag is over')
  fire(tab(strip, 'pin'), 'pointerdown', { clientX: 400, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 100, clientY: 23 })
  assert.equal(strip.getAttribute('data-dragging'), null, 'draggable: false keeps the tab where it is')
  fire(strip, 'pointerup', { clientX: 100, clientY: 23 })
  // out of the row: both axes, and the release is offered to the targets
  lay(strip)
  fire(tab(strip, 't2'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 80, clientY: 300 })
  env.frame()
  const copy = all(strip, cls('ui-tab-fit'))[0].children.find(node => node.getAttribute('popover'))
  assert.deepEqual(all(strip, cls('ui-tab-item')).filter(item => item !== copy).map(item => item.style.transform), ['translate(22px,277px)', '', '', '', ''])
  assert.deepEqual([copy.style.transform, copy.style.left, copy.style.top, copy.style.width], ['translate(22px,277px)', '8px', '9px', '100px'], 'a copy in the top layer stands over it, where no pane cuts it off')
  assert.deepEqual([copy.getAttribute('data-tab'), copy.getAttribute('aria-hidden'), copy.children[0].getAttribute('id')], [null, 'true', null], 'and is not a second tab')
  fire(strip, 'pointerup', { clientX: 80, clientY: 300 })
  assert.deepEqual(seen.at(-1), ['ui-dragend', 'tab:t2', 80, true, undefined])
  assert.equal(copy.parentNode, null, 'the copy goes with the release')
  assert.equal(st.log.filter(line => line.startsWith('reorder')).length, 1)
  const listeners = env.count.listeners
  strip.dispose()
  assert.ok(env.count.listeners < listeners)
})

test('a tab dropped on another strip: the target marks the place and takes the drop', async () => {
  const env = page(), drops = []
  const a = host(env, { more: { dragKind: 'tab' } }), b = host(env, { tabs: [{ id: 'b1', label: 'One' }, { id: 'b2', label: 'Two' }], selected: 'b1', more: { renderPanel: undefined, accepts: ['tab'], onDrop: (item, index) => drops.push([item.kind, item.id, index]) } })
  const told = [], ends = []
  env.document.addEventListener('ui-tabs', event => told.push(event.detail))
  env.document.addEventListener('ui-dragend', event => ends.push(event.defaultPrevented))
  await b.width(400)
  assert.deepEqual(told.map(detail => [detail.tabs.join(), detail.selected, detail.place === all(b.strip, cls('ui-tab-place'))[0]]), [['b1,b2', 'b1', true]], 'a strip without renderPanel tells the group where the content goes')
  lay(a.strip)
  lay(b.strip, 8, 100, 500)
  const marker = all(b.strip, cls('ui-tab-marker'))[0], reads = () => env.rects
  fire(tab(a.strip, 't3'), 'pointerdown', { clientX: 262, clientY: 23 })
  fire(a.strip, 'pointermove', { clientX: 262, clientY: 60 })
  const atStart = reads()
  fire(a.strip, 'pointermove', { clientX: 70, clientY: 520 })
  env.frame()
  assert.deepEqual([marker.getAttribute('data-on'), marker.style.transform], ['', 'translateX(101px)'], 'between the two tabs')
  fire(a.strip, 'pointermove', { clientX: 300, clientY: 520 })
  env.frame()
  assert.equal(marker.style.transform, 'translateX(203px)', 'after the last tab')
  fire(a.strip, 'pointermove', { clientX: 300, clientY: 700 })
  env.frame()
  assert.equal(marker.getAttribute('data-on'), null, 'no mark outside the row')
  assert.equal(reads(), atStart, 'the target read its rectangles once, at the start')
  fire(a.strip, 'pointermove', { clientX: 20, clientY: 520 })
  env.frame()
  fire(a.strip, 'pointerup', { clientX: 20, clientY: 520 })
  assert.deepEqual(drops, [['tab', 't3', 0]])
  assert.deepEqual(ends, [true], 'the strip took the drop, so a pane around it leaves it alone')
  assert.equal(marker.getAttribute('data-on'), null)
  assert.deepEqual(a.st.log.filter(line => line.startsWith('reorder')), [])
  pressTab(tab(b.strip, 'b2'))
  await tick()
  assert.deepEqual(told.map(detail => detail.selected), ['b1', 'b2'], 'and tells it again when the selection changes')
  a.strip.dispose()
  b.strip.dispose()
  assert.equal(env.observers.size, 0, 'no observer is left')
})

test('focus stays where the user went when the host refuses or answers late', async () => {
  const env = page(), waiting = []
  const { strip, st, width } = host(env, { tabs: sample(9), more: { onReorder() {}, onClose: id => waiting.push(id), onSelect: id => waiting.push(id) } }), field = env.document.createElement('input')
  env.document.body.append(field)
  await width(454)
  const pending = () => strip.update({ tabs: st.tabs = st.tabs.map((item, i) => i ? item : { ...item, state: { status: 'pending' } }) })
  tab(strip, 't1').focus()
  key('ArrowRight', { altKey: true })
  field.focus()
  await tick()
  pending()
  await tick()
  assert.equal(document.activeElement, field, 'after a refused move')
  tab(strip, 't2').focus()
  key('Delete')
  field.focus()
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't2') })
  await tick()
  assert.equal(document.activeElement, field, 'after a close that is answered late')
  tab(strip, 't1').focus()
  key('Delete')
  key('End')
  const last = document.activeElement
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't1') })
  await tick()
  assert.equal(document.activeElement, last, 'or on the tab the user went to meanwhile')
  all(strip, part('more'))[0].focus()
  key('ArrowDown')
  await tick()
  key('End')
  key('Enter')
  await tick()
  assert.deepEqual([waiting.at(-1), document.activeElement], ['t9', all(strip, part('more'))[0]], 'the button holds the focus until the host selects')
  field.focus()
  const id = 't9'
  strip.update({ selected: id })
  await tick()
  assert.ok(tab(strip, id) && document.activeElement === field, 'a choice that is answered late')
  // The host closes the focused tab itself, for example with a key binding of its own.
  tab(strip, 't4').focus()
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't4') })
  await tick()
  assert.equal(document.activeElement, tab(strip, 't5'))
  strip.dispose()
})

test('tabs that come or go during a drag', async () => {
  const env = page(), { strip, st } = host(env, { tabs: sample(4) }), items = () => all(strip, cls('ui-tab-item')), log = () => st.log.filter(line => line.startsWith('reorder'))
  let captured = 0
  strip.setPointerCapture = () => { captured++ }
  lay(strip)
  fire(tab(strip, 't1'), 'pointerdown', { clientX: 58, clientY: 23 })
  assert.equal(captured, 1, 'the pointer is captured with the press, so a quick move out of the row is seen')
  fire(strip, 'pointermove', { clientX: 230, clientY: 23 })
  env.frame()
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't4') })
  await tick()
  assert.deepEqual(items().map(item => item.style.transform), ['translate(172px,0px)', 'translateX(-102px)', 'translateX(-102px)'], 'the drag goes on')
  fire(strip, 'pointerup', { clientX: 230, clientY: 23 })
  assert.deepEqual(log(), ['reorder t1 2'], 'never an index of a tab that is gone')
  await tick()
  assert.equal(all(strip, node => node.getAttribute('role') === 'status')[0].textContent, 'Tab 1, 3 of 3', 'a drag is spoken like a move with the keys')
  env.frame()
  lay(strip)
  fire(tab(strip, 't2'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 230, clientY: 23 })
  env.frame()
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't2') })
  await tick()
  assert.equal(strip.getAttribute('data-dragging'), null, 'the drag ends when its tab is gone')
  fire(strip, 'pointerup', { clientX: 230, clientY: 23 })
  assert.equal(log().length, 1)
  assert.deepEqual(items().map(item => item.style.transform), ['', ''])
  // A release the strip never heard of
  fire(tab(strip, 't3'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 230, clientY: 23, buttons: 0 })
  assert.equal(strip.getAttribute('data-dragging'), null, 'no drag without a button held down')
  strip.dispose()
})

test('a row from right to left: places grow to the left', async () => {
  const env = page(), { strip, st } = host(env, { tabs: sample(3) })
  strip.matches = selector => selector === ':dir(rtl)'
  lay(strip)
  all(strip, cls('ui-tab-item')).forEach((item, i) => { item.rect = { left: 400 - i * 102, right: 500 - i * 102, top: 9, bottom: 37 } })
  fire(tab(strip, 't1'), 'pointerdown', { clientX: 450, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 330, clientY: 23 })
  env.frame()
  assert.deepEqual(all(strip, cls('ui-tab-item')).map(item => item.style.transform), ['translate(-120px,0px)', 'translateX(102px)', ''])
  fire(strip, 'pointerup', { clientX: 330, clientY: 23 })
  assert.equal(st.log.at(-1), 'reorder t1 1')
  tab(strip, 't1').focus()
  strip.dispose()
})

test('the menu of the rest: focus, held keys, the pointer and its place', async () => {
  const env = page(), { strip, st, width } = host(env, { tabs: sample(9) }), before = env.count.listeners
  await width(454)
  const button = () => all(strip, part('more'))[0]
  button().rect = { left: 150, right: 178, top: 9, bottom: 37, width: 28 }
  const press = fire(button(), 'mousedown')
  assert.ok(press.defaultPrevented && fire(all(strip, part('add'))[0], 'mousedown').defaultPrevented, 'the press does not take focus back from what it opened')
  assert.equal(fire(tab(strip, 't1'), 'mousedown').defaultPrevented, undefined)
  button().focus()
  assert.ok(!key('Enter', { repeat: false }).defaultPrevented)
  fire(button(), 'click')
  await tick()
  const first = items(strip)[0], over = (item, x, y) => fire(item, 'pointermove', { clientX: x, clientY: y, pointerType: 'mouse' })
  assert.equal(document.activeElement, first, 'opened by a key: focus is on the first item')
  assert.equal(all(strip, node => node.getAttribute('tabindex') === '0' && part('more')(node)).length, 1, 'the button keeps the Tab stop')
  assert.ok(key('Enter', { repeat: true }).defaultPrevented)
  assert.deepEqual(st.log, [], 'the key that opened the menu does not choose while it is held')
  assert.deepEqual([menuOf(strip).style.left, menuOf(strip).style.top], ['0px', '37px'], 'under the button, and inside the window')
  over(items(strip)[2], 10, 80)
  assert.equal(document.activeElement, first, 'a menu that a key opened under a resting pointer keeps its mark')
  over(items(strip)[2], 10, 90)
  assert.equal(document.activeElement, items(strip)[2])
  key('ArrowUp')
  over(items(strip)[2], 10, 90)
  assert.equal(document.activeElement, items(strip)[1], 'a list that scrolls under a resting pointer keeps the focus of the keys')
  const tabKey = key('Tab')
  assert.ok(document.activeElement === button() && !tabKey.defaultPrevented, 'Tab goes on from the button')
  await tick()
  assert.equal(button().getAttribute('aria-expanded'), 'false')
  key('ArrowDown')
  await tick()
  assert.equal(document.activeElement, items(strip)[0], 'opened again while it fades')
  key('Escape')
  await tick()
  assert.equal(document.activeElement, button(), 'Escape gives focus to the button')
  key('ArrowDown')
  await tick()
  // the focused item leaves, and then every tab fits: the menu, its listeners and its button go, focus does not
  strip.update({ tabs: st.tabs = st.tabs.filter(item => item.id !== 't5') })
  await tick()
  assert.ok(menuOf(strip).contains(document.activeElement), 'focus stays in the menu')
  await width(2000)
  await faded()
  assert.equal(menuOf(strip), undefined)
  assert.equal(document.activeElement, tab(strip, 't1'))
  assert.equal(env.count.listeners, before, 'the listeners of the open menu are gone')
  assert.deepEqual(st.log, [])
  strip.dispose()
})

test('states: signs in the row and in the menu, spoken, and the heaviest hidden one on the button', async () => {
  const env = page(), state = { t2: { status: 'error', message: 'could not load' }, t3: { status: 'asks' }, t4: { status: 'unread' }, t5: { status: 'pending' }, t6: { status: 'unread' }, t7: { status: 'asks', message: 'may it delete?' }, t8: { status: 'asks' } }
  const { strip, width } = host(env, { tabs: sample(9).map(tab => ({ ...tab, state: state[tab.id] })), more: { labels: { ...labels, asks: 'needs an answer', unread: 'something new', hidden: (kind, count) => count + ' ' + kind } } })
  await width(454)
  const seen = id => [tab(strip, id).textContent, tab(strip, id).getAttribute('data-state'), all(tab(strip, id), cls('ui-tab-dot')).length], drawn = id => all(tab(strip, id), node => node.localName === 'path')[0].getAttribute('d')
  assert.deepEqual(['t1', 't2', 't3', 't4'].map(seen), [['Tab 1', null, 0], ['Tab 2could not load', 'error', 0], ['Tab 3needs an answer', 'asks', 0], ['Tab 4something new', 'unread', 1]])
  assert.equal(new Set(['t1', 't2', 't3'].map(drawn)).size, 3, 'a shape of its own for each sign')
  assert.equal(drawn('t4'), drawn('t1'), 'unread keeps the glyph')
  const more = all(strip, part('more'))[0]
  assert.deepEqual([more.getAttribute('aria-label'), more.getAttribute('data-state'), all(more, cls('ui-tab-dot')).length], ['More tabs, 2 asks', 'asks', 1])
  fire(more, 'pointerdown')
  await tick()
  assert.deepEqual(items(strip).map(item => [item.textContent, all(item, cls('ui-menu-sign'))[0]?.getAttribute('data-sign')]),
    [['Tab 5, working', 'pending'], ['Tab 6, something new', 'unread'], ['Tab 7, may it delete?', 'asks'], ['Tab 8, needs an answer', 'asks'], ['Tab 9', undefined]])
  assert.equal(menuOf(strip).getAttribute('aria-label'), 'More tabs')
  strip.dispose()
})

test('the menu of a tab: a right click gives the point, the keyboard the tab', async () => {
  const env = page(), heard = [], { strip, st } = host(env, { tabs: sample(3), more: { onMenu: (...args) => heard.push(args) } })
  fire(tab(strip, 't2'), 'pointerdown', { button: 2 })
  assert.ok(fire(tab(strip, 't2'), 'contextmenu', { button: 2, clientX: 40, clientY: 20 }).defaultPrevented)
  assert.deepEqual(heard.pop(), ['t2', { x: 40, y: 20 }])
  assert.equal(document.activeElement, tab(strip, 't2'), 'the tab has focus, so the menu gives it back to the tab')
  for (const [name, more] of [['F10', { shiftKey: true }], ['ContextMenu', {}]]) {
    assert.ok(key(name, more).defaultPrevented)
    assert.deepEqual(heard.pop(), ['t2', tab(strip, 't2')])
  }
  key('F10')
  fire(tab(strip, 't3'), 'pointerdown', { ctrlKey: true })
  assert.deepEqual([heard, st.log], [[], []], 'F10 alone and a press with Control do nothing')
  assert.equal(fire(all(strip, part('add'))[0], 'contextmenu').defaultPrevented, undefined)
  strip.update({ onMenu: undefined })
  await tick()
  assert.equal(fire(tab(strip, 't2'), 'contextmenu').defaultPrevented, undefined, 'without onMenu the menu of the browser stays')
  strip.dispose()
})

test('a right click during a drag ends the drag and opens nothing', async () => {
  const env = page(), heard = [], { strip, st } = host(env, { tabs: sample(4), more: { onMenu: id => heard.push(id) } })
  lay(strip)
  fire(tab(strip, 't1'), 'pointerdown', { clientX: 50, clientY: 20 })
  fire(strip, 'pointermove', { clientX: 200, clientY: 20, buttons: 1 })
  assert.equal(strip.getAttribute('data-dragging'), '')
  // The strip has captured the pointer, so the event names the strip and not a tab.
  assert.ok(fire(strip, 'contextmenu', { button: 2, clientX: 200, clientY: 20 }).defaultPrevented, 'no menu of the browser')
  fire(strip, 'pointerup', { clientX: 200, clientY: 20 })
  assert.deepEqual([strip.getAttribute('data-dragging'), heard, st.log], [null, [], []])
  strip.dispose()
})

test('one press is one action, however long the key is held', async () => {
  const env = page(), { strip, st } = host(env, { tabs: sample(4) })
  tab(strip, 't2').focus()
  key('Delete')
  await tick()
  assert.ok(key('Delete', { repeat: true }).defaultPrevented)
  await tick()
  assert.deepEqual(st.log, ['close t2'])
  all(strip, part('add'))[0].focus()
  assert.ok(key('Enter', { repeat: true }).defaultPrevented, 'no second click from the browser')
  strip.dispose()
})

test('IDs of the host, content of the host in the row, and a row that is hidden', async () => {
  const env = page(), id = 'My notes #1.md', own = env.document.createElement('button')
  own.setAttribute('data-part', 'add')
  own.setAttribute('data-tab', 't1')
  const { strip, st, width } = host(env, { tabs: [{ id, label: 'Notes' }, ...sample(3)], selected: id, more: { trailing: own } })
  const panel = all(strip, node => node.getAttribute('role') === 'tabpanel')[0], link = tab(strip, id)
  assert.ok(!/\s/.test(link.getAttribute('aria-controls')) && !/\s/.test(panel.getAttribute('aria-labelledby')), 'lists of IDs are separated by spaces')
  assert.deepEqual([link.getAttribute('aria-controls'), panel.getAttribute('aria-labelledby')], [panel.id, link.id])
  fire(own, 'click')
  fire(own, 'keydown', { key: 'Delete' })
  assert.deepEqual(st.log, [], 'a control of the host is not taken for a part of the strip')
  await width(454)
  await width(0)
  assert.equal(order(strip).length, 4, 'a hidden row keeps its tabs')
  strip.dispose()
})

test('icon() and the shared glyph draw the same element', () => {
  page()
  const strip = tabStrip({ label: 'Open tabs', labels, tabs: [{ id: 'a', label: 'Chat', glyph: 'message' }], selected: 'a', onSelect() {} })
  const drawn = all(strip, node => node.localName === 'svg')[0], made = icon('message')
  // The line is an attribute in both forms: a rule of the host wins over it, in a layer or not. It reads the token, and 1.5 without a theme.
  const line = ([name]) => name === 'stroke-linecap' || name === 'stroke-linejoin'
  assert.deepEqual([...drawn.attributes], [...made.attributes].filter(entry => !line(entry)))
  assert.deepEqual([...drawn.css].map(([name, value]) => [name.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()), value]), [...made.attributes].filter(line))
  const sheet = name => readFileSync(new URL('./ui/' + name, import.meta.url), 'utf8')
  assert.match(sheet('lib/tokens.css'), /\n  --ui-icon-stroke: 1\.5;\n/)
  assert.doesNotMatch(sheet('lib/tokens.css'), /stroke-width:/, 'no rule that would beat a layer of the host')
  for (const size of [12, 24]) assert.equal(icon('check', size).getAttribute('stroke-width'), 'var(--ui-icon-stroke, 1.5)')
  assert.equal(icon('check').firstChild.getAttribute('stroke-width'), '1.8', 'the check mark keeps its own line')
  assert.match(sheet('lib/thread.css'), /\.ui-thread-icon \{[^}]*stroke-width: var\(--ui-icon-stroke, 1\.5\)/)
  for (const name of ['lib/spotlight.css', 'lib/thread.css', 'workspace.css', 'workbench.css']) assert.doesNotMatch(sheet(name), /stroke-width:\s*1\.5\b/, name + ' repeats no line of its own')
  assert.equal(drawn.firstChild.getAttribute('d'), made.firstChild.getAttribute('d'))
  assert.equal(made.outerHTML, '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" overflow="visible" stroke-width="var(--ui-icon-stroke, 1.5)" stroke-linecap="round" stroke-linejoin="round"><path d="' + made.firstChild.getAttribute('d') + '"></path></svg>', 'the element of 2.6.0, with the token as its line')
  assert.throws(() => tabStrip({ label: 'Open tabs', labels, tabs: [{ id: 'a', label: 'Chat', glyph: 'no such icon' }], selected: 'a', onSelect() {} }), RangeError)
})

test('no listener, observer or frame is left after dispose', async () => {
  const env = page(), before = env.count.listeners
  const { strip, width } = host(env, { tabs: sample(9), more: { dragKind: 'tab', accepts: ['tab'], onDrop() {} } })
  await width(454)
  fire(all(strip, part('more'))[0], 'pointerdown')
  await tick()
  lay(strip)
  fire(tab(strip, 't1'), 'pointerdown', { clientX: 58, clientY: 23 })
  fire(strip, 'pointermove', { clientX: 200, clientY: 23 })
  strip.dispose()
  assert.equal(env.count.listeners, before)
  assert.equal(env.observers.size, 0)
  assert.equal(env.count.frames.filter(Boolean).length, 0)
  assert.equal(strip.getAttribute('data-dragging'), null)
})

test('React: cancelling keeps the draft, a release selects once and a drag has one destination', {
  skip: deps && existsSync(join(deps, 'jsdom/package.json')) ? false : 'Set UI_DEPS to the locked checks dependencies',
}, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'rmx-tabs-'))
  const saved = { window: globalThis.window, document: globalThis.document, AbortController: globalThis.AbortController,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT }
  let w, root, act
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json'))
    w = new (need('jsdom').JSDOM)('<main></main>', { pretendToBeVisual: true }).window
    w.ResizeObserver = class { observe() {} disconnect() {} }
    Object.assign(globalThis, { window: w, document: w.document, AbortController: w.AbortController, IS_REACT_ACT_ENVIRONMENT: true })
    const React = need('react'), { TabStrip } = await import(pathToFileURL(join(temp, 'lib/react-shell.js')))
    act = React.act
    const log = [], tabs = sample(3)
    tabs[1].state = { status: 'unread' }
    const props = { label: 'Files', labels, tabs, selected: 't1', dragKind: 'tab',
      renderPanel: id => React.createElement('textarea', { defaultValue: id }),
      onSelect: id => log.push(['select', id]), onReorder: (id, index) => log.push(['move', id, index]) }
    root = need('react-dom/client').createRoot(document.querySelector('main'))
    await act(async () => root.render(React.createElement(React.Fragment, null,
      React.createElement(TabStrip, props),
      React.createElement(TabStrip, { ...props, label: 'Destination', tabs: [{ id: 'other', label: 'Other' }],
        selected: 'other', accepts: ['tab'], onDrop: (item, index) => log.push(['drop', item.id, index]) }))))
    const [strip, target] = document.querySelectorAll('.ui-tab-strip')
    for (const [el, top] of [[strip, 0], [target, 100]]) {
      const box = (left, right) => () => ({ top, bottom: top + 46, left, right })
      for (const node of el.querySelectorAll('.ui-tab-row, .ui-tab-fit')) node.getBoundingClientRect = box(0, 400)
      el.querySelectorAll('.ui-tab-item').forEach((item, i) => { item.getBoundingClientRect = box(100 * i, 100 * i + 100) })
    }
    const [a, b, c] = strip.querySelectorAll('[role=tab]')
    const draft = strip.querySelector('textarea')
    draft.value = 'Unsent draft'
    draft.focus()
    function pointer(node, type, x, y) {
      const event = new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, buttons: 1 })
      Object.defineProperty(event, 'pointerId', { value: 3 })
      node.dispatchEvent(event)
      return event
    }
    for (const [x, y, end, expected] of [
      [250, 23, 'Escape', []], [250, 23, 'pointercancel', []], [250, 300, 'pointerup', []],
      [250, 46, 'pointerup', []], [250, 146, 'pointerup', []],
      [250, 23, 'pointerup', [['move', 't2', 2]]], [5, 100, 'pointerup', [['drop', 't2', 0]]],
    ]) {
      await act(async () => {
        pointer(b, 'pointerdown', 150, 23)
        assert.equal(pointer(b, 'mousedown', 150, 23).defaultPrevented, true)
        pointer(strip, 'pointermove', x, y)
        if (end === 'Escape') draft.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        pointer(strip, end === 'Escape' ? 'pointerup' : end, x, y)
        pointer(c, 'click', x, y)
      })
      assert.deepEqual(log.splice(0), expected, end)
      assert.equal(a.getAttribute('aria-selected'), 'true')
      assert.equal(b.dataset.state, 'unread')
      assert.equal(document.activeElement, draft)
      assert.equal(draft.value, 'Unsent draft')
    }
    await act(async () => {
      pointer(b, 'pointerdown', 150, 23)
      pointer(b, 'mousedown', 150, 23)
      pointer(strip, 'pointerup', 151, 23)
      pointer(b, 'click', 151, 23)
    })
    assert.deepEqual(log.splice(0), [['select', 't2']])
    assert.equal(document.activeElement, b)
    await act(async () => {
      b.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', altKey: true, bubbles: true }))
      b.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      b.click()
    })
    assert.deepEqual(log, [['move', 't2', 2], ['select', 't2']])
  } finally {
    if (root) await act(async () => root.unmount())
    w?.close()
    Object.assign(globalThis, saved)
    rmSync(temp, { recursive: true, force: true })
  }
})

test('React: the same definition renders on the server and matches the DOM form', { skip: deps ? false : 'React 19 not found: set UI_DEPS to a node_modules folder with react and react-dom' }, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-tabs-'))
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json')), React = need('react'), { renderToStaticMarkup, renderToString } = need('react-dom/server')
    const shell = await import(pathToFileURL(join(temp, 'lib/react-shell.js')))
    const tabs = [{ id: 'a', label: 'Chat', glyph: 'message', state: { status: 'pending' } }, { id: 'b', label: 'Terminal', glyph: 'terminal', closable: false }, { id: 'c', label: 'Failed', state: { status: 'error', message: 'could not load' } }]
    const options = { label: 'Open tabs', labels, tabs, selected: 'b', onSelect() {}, onClose() {}, onAdd() {}, onReorder() {}, accepts: ['tab'], onDrop() {} }
    delete globalThis.document
    const strict = renderToString(React.createElement(React.StrictMode, null, React.createElement(shell.TabStrip, { ...options, id: 'tabs', className: 'mine', renderPanel: id => React.createElement('p', null, 'Content of ' + id), leading: React.createElement('b', null, 'Lead') })))
    assert.match(strict, /^<div id="tabs" class="ui-tab-strip mine"><div class="ui-tab-row"><div class="ui-tab-side"><b>Lead<\/b><\/div>/)
    assert.equal((strict.match(/role="tab"/g) ?? []).length, 3, 'the server renders every tab, without a document or a size')
    assert.equal((strict.match(/role="tabpanel"/g) ?? []).length, 1)
    assert.match(strict, /<p>Content of b<\/p>/)
    const server = renderToStaticMarkup(React.createElement(shell.TabStrip, { ...options, renderPanel: id => 'Content of ' + id }))
    page()
    const strip = tabStrip({ ...options, renderPanel: id => 'Content of ' + id }), kebab = text => text.replace(/style="[^"]*"/g, style => style.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()))
    const plain = text => kebab(text).replace(/(id|aria-controls|aria-labelledby)="[^"]*-([tp]-\w+)"/g, '$1="$2"')
    assert.equal(plain(server), plain(strip.outerHTML), 'the React form and the DOM form give the same markup')
    assert.match(plain(server), /<button type="button" class="ui-tab" role="tab" id="t-a" data-part="tab" aria-selected="false" tabindex="-1" data-state="pending"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" overflow="visible" stroke-width="var\(--ui-icon-stroke, 1.5\)" style="stroke-linecap:round;stroke-linejoin:round"><path d="[^"]+"><\/path><\/svg><span class="ui-tab-label">Chat<\/span><span class="ui-tab-said">working<\/span><\/button>/)
    strip.dispose()
  } finally {
    rmSync(temp, { recursive: true, force: true })
    delete globalThis.document
  }
})

test('the entries exist and import nothing but the core, the shared glyph, the menu and the panel ID', () => {
  const pkg = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.exports['./tab-strip'], { types: './tab-strip.d.ts', default: './tab-strip.js' })
  assert.equal(pkg.exports['./tab-strip.css'], './tab-strip.css')
  const imports = file => [...readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8').matchAll(/from\s+["']([^"']+)["']/g)].map(match => match[1])
  assert.deepEqual(imports('tab-strip.js'), ['./core.js', './glyph.js', './menu.js', './tab-panel.js'])
  assert.deepEqual(imports('glyph.js'), ['./icons.js'])
  assert.ok(imports('react-shell.js').includes('./tab-strip.js'))
  const css = readFileSync(new URL('./ui/lib/tab-strip.css', import.meta.url), 'utf8')
  for (const name in sizes) assert.match(css, new RegExp(name + ': '), 'the engine reads ' + name + ' from the styles')
  assert.doesNotMatch(css, /visibility: hidden/, 'the close button of a tab at rest is not drawn, but a screen reader finds it')
  assert.match(css, /outline-offset: -2px/, 'the ring is inside, where the row does not cut it')
})
