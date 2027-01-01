// Preview frame, pin, anchored card, segment bar and the strip of the status block, without a browser:
// node --test site/ui-preview.test.mjs
// The DOM is jsdom, found as in ui-status.test.mjs. jsdom has no layout: the bed of a frame is given 664 by 500 px
// and a card 320 by 100 px. Real layout, the engines, colours and real keys are checked in a browser before a release.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { placeCard } from './ui/lib/preview.js'
import { labels } from './ui/lib/labels.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const sleep = ms => new Promise(done => setTimeout(done, ms))

const watched = new Set
let lib, w, doc, React, act, createRoot, server, temp
const SIZE = { 'ui-preview-bed': [664, 500], 'ui-anchor-card': [320, 100], room: [500, 300], 'ui-preview-caption': [0, 16] }
const sized = (el, at) => { for (const name in SIZE) if (el.classList.contains(name)) return SIZE[name][at]; return 0 }
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-preview-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { constructor(report) { this.report = report } observe(el) { watched.add(el); queueMicrotask(() => this.report([{ target: el }], this)) } unobserve(el) { watched.delete(el) } disconnect() {} }
  for (const [name, at] of [['clientWidth', 0], ['clientHeight', 1], ['offsetWidth', 0], ['offsetHeight', 1]]) Object.defineProperty(w.HTMLElement.prototype, name, { get() { return sized(this, at) } })
  Object.defineProperty(w.HTMLElement.prototype, 'offsetParent', { get() { return this.parentElement } })
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), ResizeObserver: w.ResizeObserver,
    AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w), IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['preview', 'segment-bar', 'status-block', 'react-shell', 'react-status']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
async function mount(element) {
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  await act(async () => view.render(element))
  made.push({ dispose: () => act(async () => view.unmount()) })
  return { host, render: next => act(async () => view.render(next)) }
}
if (deps) test.afterEach(async () => {
  for (const view of made.splice(0)) await view.dispose()
  root().replaceChildren()
})
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }))
const key = (el, name) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
const $ = (el, selector) => el.querySelector(selector)
const $$ = (el, selector) => [...el.querySelectorAll(selector)]
function shape(node) {
  if (node.nodeType === 3) return node.data
  const attrs = {}
  for (const { name, value } of node.attributes) attrs[name] = name === 'style' ? value.replace(/\s+/g, '').replace(/;$/, '') : name === 'id' || name === 'aria-labelledby' ? '#' : value
  return [node.localName, Object.fromEntries(Object.entries(attrs).sort()), ...[...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)]
}

test('placeCard: right of the anchor, else below, else above, else over it, and never outside the room', () => {
  const card = () => ({ offsetWidth: 320, offsetHeight: 100, style: {}, dataset: {} }), room = { width: 500, height: 300 }
  const at = anchor => { const el = card(); placeCard(el, anchor, room); return [el.dataset.side, el.style.transform] }
  assert.deepEqual(at({ x: 20, y: 30, width: 80, height: 20 }), ['right', 'translate(108px,30px)'])
  assert.deepEqual(at({ x: 300, y: 30, width: 80, height: 20 }), ['below', 'translate(180px,58px)'])
  assert.deepEqual(at({ x: 300, y: 250, width: 80, height: 20 }), ['above', 'translate(180px,142px)'])
  assert.deepEqual(at({ x: 0, y: 0, width: 500, height: 300 }), ['inside', 'translate(0px,200px)'])
  // An anchor that left the room: the card stays at the nearest edge.
  assert.deepEqual(at({ x: 20, y: -400, width: 80, height: 20 }), ['right', 'translate(108px,0px)'])
  assert.deepEqual(at({ x: 300, y: 900, width: 80, height: 20 }), ['above', 'translate(180px,200px)'])
  assert.deepEqual(at({ x: -900, y: 30, width: 80, height: 20 }), ['right', 'translate(0px,30px)'])
  const gap = card(); placeCard(gap, { x: 20, y: 30, width: 80, height: 20 }, room, 20)
  assert.equal(gap.style.transform, 'translate(120px,30px)')
  // A place that did not change writes nothing.
  const el = card(); placeCard(el, { x: 20, y: 30, width: 80, height: 20 }, room)
  let writes = 0
  const watched = { offsetWidth: 320, offsetHeight: 100, dataset: el.dataset, style: { get transform() { return el.style.transform }, set transform(v) { writes++ } } }
  placeCard(watched, { x: 20, y: 30, width: 80, height: 20 }, room)
  assert.equal(writes, 0)
  assert.equal(labels().shownAt('Desktop · 1280 px wide', 39), 'Desktop · 1280 px wide, shown at 39%')
  assert.equal(labels().shownAt(undefined, 39), 'Shown at 39%')
})

const pins = [
  { id: 'a', n: 1, name: 'Note 1. Open it', rect: { x: 100, y: 200, width: 400, height: 40 } },
  { id: 'b', n: 2, look: 'sent', name: 'Note 2, sent', rect: { x: 1200, y: 10, width: 80, height: 40 } },
  { id: 'c', n: 3, look: 'gone', name: 'Note 3', rect: { x: 0, y: 0, width: 10, height: 10 } },
  { id: 'd', n: 4, name: 'Note 4', rect: { x: 0, y: 5000, width: 10, height: 10 } },
  { id: 'e', n: 5, name: 'Note 5' },
]
test('preview frame: scales the page to its room, says the scale, reports the place and puts the pins on their elements', { skip }, async () => {
  const places = [], pressed = []
  const page = doc.createElement('iframe')
  const view = put(lib.preview.previewFrame({ label: 'Preview of a site', width: 1280, caption: 'Desktop · 1280 px wide', page, pins, toolbar: doc.createElement('button'),
    outline: { rect: { x: 0, y: 0, width: 100, height: 50 }, tag: 'h2.title' }, onPin: id => pressed.push(id), onPlace: place => places.push(place) }))
  await sleep(10)
  const k = 664 / 1280, tall = Math.floor((500 - 16) / k)
  assert.equal(view.getAttribute('aria-label'), 'Preview of a site')
  assert.equal($(view, '.ui-preview-caption').textContent, 'Desktop · 1280 px wide, shown at 52%')
  const fit = $(view, '.ui-preview-fit'), box = $(view, '.ui-preview-page')
  assert.equal(fit.style.inlineSize, '664px')
  assert.equal(parseFloat(fit.style.blockSize), tall * k)
  assert.deepEqual([box.style.inlineSize, box.style.blockSize, box.style.transform], ['1280px', tall + 'px', 'scale(' + k + ')'])
  assert.equal(box.firstChild, page)
  assert.equal(places.length, 1)
  assert.deepEqual({ ...places[0] }, { x: 0, y: 0, width: 0, height: 0, scale: k, pageWidth: 1280, pageHeight: tall })
  assert.deepEqual(view.place(), places[0])
  // Ready and sent pins in view are buttons after the page; gone, out of view and without a rectangle are not drawn.
  const marks = $$(view, 'button.ui-pin')
  assert.deepEqual(marks.map(mark => [mark.textContent, mark.dataset.look, mark.getAttribute('aria-label')]), [['1', undefined, 'Note 1. Open it'], ['2', 'sent', 'Note 2, sent']])
  assert.equal(marks[0].style.transform, 'translate(' + Math.round(500 * k - 4) + 'px,' + Math.round(200 * k - 20) + 'px)')
  // At the end of the page the pin stays inside it, and at its top too.
  assert.equal(marks[1].style.transform, 'translate(' + (664 - 24) + 'px,0px)')
  assert.ok(page.compareDocumentPosition(marks[0]) & w.Node.DOCUMENT_POSITION_FOLLOWING)
  assert.equal($$(view, '.ui-preview-ring').length, 2)
  assert.equal($(view, '.ui-preview-marks').getAttribute('aria-hidden'), 'true')
  assert.equal($(view, '.ui-preview-tag').textContent, 'h2.title')
  assert.equal($(view, '.ui-preview-outline').dataset.low, '')
  press(marks[1])
  assert.deepEqual(pressed, ['b'])
  // A narrower page fits: no transform, no percent, and the new place is reported once.
  view.update({ width: 390, caption: 'Phone · 390 px wide' })
  await sleep(10)
  assert.equal($(view, '.ui-preview-caption').textContent, 'Phone · 390 px wide')
  assert.deepEqual([box.style.inlineSize, box.style.transform, fit.style.inlineSize], ['390px', 'none', '390px'])
  assert.equal(places.length, 2)
  assert.equal(places[1].scale, 1)
  assert.equal($(view, '.ui-preview-page').firstChild, page, 'the page element is kept')
  // A height of its own.
  view.update({ height: 844 })
  await sleep(10)
  assert.equal(box.style.blockSize, '844px')
  assert.equal($(view, '.ui-preview-bed').dataset.fixed, '')
  // In the place of the page.
  const off = doc.createElement('p')
  view.update({ place: off })
  await sleep(10)
  assert.equal($(view, '.ui-preview-place').firstChild, off)
  assert.equal($(view, '.ui-preview-fit'), null)
  assert.equal(places.at(-1), null)
  assert.equal(view.place(), null)
  assert.ok($(view, '.ui-preview-bar > button'))
})

test('preview frame: the card follows its element and the scale; Escape asks to close', { skip }, async () => {
  let closed = 0
  const note = doc.createElement('textarea')
  const card = rect => ({ rect, label: 'Note 1 on the title', content: note, onClose: () => closed++ })
  const view = put(lib.preview.previewFrame({ label: 'Preview', width: 1280, card: card({ x: 100, y: 200, width: 200, height: 40 }) }))
  await sleep(10)
  const k = 664 / 1280, el = $(view, '.ui-anchor-card')
  assert.deepEqual([el.getAttribute('role'), el.getAttribute('aria-label'), el.dataset.side], ['group', 'Note 1 on the title', 'right'])
  assert.equal(el.style.transform, 'translate(' + Math.round(300 * k + 8) + 'px,' + Math.round(200 * k) + 'px)')
  note.value = 'kept'
  view.update({ card: card({ x: 100, y: 100, width: 200, height: 40 }) })
  await sleep(10)
  assert.equal(el.style.transform, 'translate(' + Math.round(300 * k + 8) + 'px,' + Math.round(100 * k) + 'px)')
  assert.equal($(view, '.ui-anchor-card textarea'), note)
  assert.equal(note.value, 'kept')
  view.update({ width: 390 })
  await sleep(10)
  // No room beside it at full size: below.
  assert.deepEqual([el.dataset.side, el.style.transform], ['below', 'translate(70px,148px)'])
  key(note, 'Escape')
  assert.equal(closed, 1)
})

test('preview frame: the place follows a scroll of a parent and a moved window, and is none in a hidden pane', { skip }, async () => {
  const places = [], pane = root().appendChild(doc.createElement('div')), other = root().appendChild(doc.createElement('div'))
  const view = lib.preview.previewFrame({ label: 'Preview', width: 1280, onPlace: place => places.push(place) })
  made.push(view)
  pane.append(view)
  await sleep(10)
  let y = 100, reads = 0
  $(view, '.ui-preview-fit').getBoundingClientRect = () => { reads++; return { x: 5, y, width: 664, height: 484 } }
  pane.dispatchEvent(new w.Event('scroll'))
  assert.deepEqual([places.length, places.at(-1).y], [2, 100])
  y = 60
  w.dispatchEvent(new w.Event('resize'))
  assert.equal(places.at(-1).y, 60)
  // A list beside it that scrolls costs nothing.
  const before = reads
  other.dispatchEvent(new w.Event('scroll'))
  assert.equal(reads, before)
  const wide = SIZE['ui-preview-bed'][0]
  try {
    SIZE['ui-preview-bed'][0] = 0
    view.measure()
    assert.deepEqual([places.at(-1), view.place()], [null, null])
  } finally { SIZE['ui-preview-bed'][0] = wide }
  view.measure()
  assert.equal(places.at(-1).y, 60)
  // Removed: nothing is heard any more.
  const count = places.length
  view.dispose()
  y = 0
  pane.dispatchEvent(new w.Event('scroll'))
  w.dispatchEvent(new w.Event('resize'))
  assert.equal(places.length, count)
})

test('preview frame: React reports a scale only with the box that is drawn at it', { skip }, async () => {
  const scales = [], drawn = []
  const { render } = await mount(h(React.StrictMode, null, h(lib['react-shell'].PreviewFrame, { label: 'Preview', width: 1280, onPlace: see })))
  function see(place) { scales.push(place.scale); drawn.push($(root(), '.ui-preview-page').style.transform) }
  await sleep(10)
  await render(h(React.StrictMode, null, h(lib['react-shell'].PreviewFrame, { label: 'Preview', width: 768, onPlace: see })))
  await sleep(10)
  assert.ok(scales.length >= 2)
  assert.deepEqual(drawn, scales.map(k => 'scale(' + k + ')'))
})

test('preview frame: a card whose element is gone stays, its own size is watched, and an input method keeps its Escape', { skip }, async () => {
  let closed = 0
  const note = doc.createElement('textarea'), card = rect => ({ rect, label: 'Note 1', content: note, onClose: () => closed++ })
  const view = put(lib.preview.previewFrame({ label: 'Preview', width: 1280, card: card({ x: 100, y: 200, width: 200, height: 40 }) }))
  await sleep(10)
  const el = $(view, '.ui-anchor-card'), at = el.style.transform
  assert.ok(watched.has(el))
  note.value = 'kept'
  view.update({ card: card(undefined) })
  await sleep(10)
  assert.deepEqual([el.isConnected, el.style.transform, note.value], [true, at, 'kept'])
  note.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, isComposing: true }))
  assert.equal(closed, 0)
  view.update({ card: undefined })
  await sleep(10)
  assert.ok(!watched.has(el))
  const { host } = await mount(h(lib['react-shell'].AnchorCard, { label: 'Note', anchor: { x: 0, y: 0, width: 1, height: 1 }, content: h('textarea'), onClose: () => closed++ }))
  $(host, 'textarea').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, isComposing: true }))
  assert.equal(closed, 0)
  key($(host, 'textarea'), 'Escape')
  assert.equal(closed, 1)
})

test('preview styles: the scrollbar of a page with a height never comes and goes, and a card scrolls in a low room', () => {
  const css = readFileSync(new URL('./ui/lib/preview.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-preview-bed\[data-fixed\] \{ overflow: hidden scroll \}/)
  assert.match(css, /\.ui-anchor-card \{[^}]*max-block-size: 100%; overflow: auto/)
})

test('anchor card: stands in the room of its container and follows a new anchor', { skip }, async () => {
  const room = root().appendChild(doc.createElement('div'))
  room.className = 'room'
  const view = lib.preview.anchorCard({ label: 'A card', anchor: { x: 10, y: 10, width: 50, height: 20 }, content: 'Text' })
  made.push(view)
  room.append(view)
  await sleep(30)
  assert.deepEqual([view.dataset.side, view.style.transform, view.textContent], ['right', 'translate(68px,10px)', 'Text'])
  view.update({ anchor: { x: 400, y: 250, width: 50, height: 20 } })
  await sleep(10)
  assert.deepEqual([view.dataset.side, view.style.transform], ['above', 'translate(180px,142px)'])
})

test('pin: three looks, a button with onPress and a named mark without', { skip }, () => {
  let pressed = 0
  const button = put(lib.preview.pin({ n: 1, name: 'Note 1. Open it', onPress: () => pressed++ }))
  assert.deepEqual([button.localName, button.type, button.textContent, button.getAttribute('aria-label'), button.dataset.look, button.tabIndex], ['button', 'button', '1', 'Note 1. Open it', undefined, 0])
  press(button)
  assert.equal(pressed, 1)
  const mark = put(lib.preview.pin({ n: 12, look: 'gone', name: 'Note 12, its element is gone' }))
  assert.deepEqual([mark.localName, mark.getAttribute('role'), mark.dataset.look, mark.dataset.size, mark.textContent], ['span', 'img', 'gone', 'small', '12'])
  mark.update({ look: 'sent' })
  return sleep(5).then(() => {
    assert.equal(mark.dataset.look, 'sent')
    assert.equal(put(lib.preview.pin({ n: 2 })).getAttribute('role'), null)
  })
})

const items = () => [
  { value: 'preview', label: 'Preview' },
  { value: 'console', label: 'Console', count: 2, tone: 'error', name: 'Console, 2 errors', action: 'pane.show', args: { view: 'console' } },
  { value: 'network', label: 'Network', disabled: true },
  { value: 390, label: 'Phone, 390 px wide', glyph: 'smartphone', only: true },
]
test('pin and anchor card: the id and the class of the host, at first and after an update', { skip }, async () => {
  for (const [view, own] of [[lib.preview.pin({ id: 'a', className: 'host', n: 1 }), 'ui-pin'], [lib.preview.anchorCard({ id: 'a', className: 'host', label: 'Note', anchor: { x: 0, y: 0, width: 1, height: 1 } }), 'ui-anchor-card']]) {
    assert.deepEqual([view.id, view.className], ['a', own + ' host'])
    view.update({ className: 'other' })
    await sleep(5)
    assert.equal(view.className, own + ' other')
    view.dispose()
  }
})

test('segment bar: radio buttons that speak their value, a sign with a count, arrows that skip a locked one', { skip }, async () => {
  const seen = []
  const view = put(lib['segment-bar'].segmentBar({ label: 'What the pane shows', value: 'preview', items: items(), onChange: (...got) => { seen.push(got); view.update({ value: got[0] }) } }))
  const radios = () => $$(view, '[role=radio]')
  assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.className], ['radiogroup', 'What the pane shows', 'r-segments ui-segment-bar'])
  assert.deepEqual(radios().map(el => [el.getAttribute('aria-checked'), el.tabIndex]), [['true', 0], ['false', -1], ['false', -1], ['false', -1]])
  const [, second, locked, phone] = radios()
  assert.deepEqual([second.getAttribute('aria-label'), second.dataset.action, second.dataset.args], ['Console, 2 errors', 'pane.show', '{"view":"console"}'])
  assert.deepEqual([$(second, '.ui-segment-count').textContent, $(second, '.ui-segment-count').dataset.tone, !!$(second, '.ui-segment-count svg')], ['2', 'error', true])
  assert.deepEqual([phone.getAttribute('aria-label'), phone.title, phone.textContent, phone.classList.contains('r-only')], ['Phone, 390 px wide', 'Phone, 390 px wide', '', true])
  assert.equal(locked.getAttribute('aria-disabled'), 'true')
  press(locked)
  press(radios()[0])
  assert.deepEqual(seen, [], 'a locked segment and the chosen one report nothing')
  press(second)
  await sleep(5)
  assert.deepEqual(seen, [['console', { action: 'pane.show', args: { view: 'console' } }]])
  assert.deepEqual(radios().map(el => el.getAttribute('aria-checked')), ['false', 'true', 'false', 'false'])
  assert.equal(radios()[1], second, 'the segment keeps its element')
  second.focus()
  key(second, 'ArrowRight')
  await sleep(5)
  assert.deepEqual([seen.at(-1), doc.activeElement], [[390], phone])
  key(phone, 'ArrowRight')
  await sleep(5)
  assert.equal(seen.at(-1)[0], 'preview')
  key(doc.activeElement, 'End')
  await sleep(5)
  assert.equal(seen.at(-1)[0], 390)
  key(doc.activeElement, 'Home')
  await sleep(5)
  assert.equal(seen.at(-1)[0], 'preview')
  key(doc.activeElement, 'ArrowUp')
  await sleep(5)
  assert.equal(seen.at(-1)[0], 390)
  // A new count keeps the element; a count of 0 is drawn, none is not.
  view.update({ items: items().map(item => item.value === 'console' ? { ...item, count: 0, tone: undefined } : item) })
  await sleep(5)
  assert.equal(radios()[1], second)
  assert.deepEqual([$(second, '.ui-segment-count').textContent, !!$(second, '.ui-segment-count svg')], ['0', false])
  view.update({ items: items().map(({ count, tone, ...item }) => item) })
  await sleep(5)
  assert.equal($(second, '.ui-segment-count'), null)
  // Locked as a whole: one Tab stop stays, nothing is reported.
  const before = seen.length
  view.update({ disabled: true })
  await sleep(5)
  assert.equal(view.getAttribute('aria-disabled'), 'true')
  assert.equal(radios().filter(el => el.tabIndex === 0).length, 1)
  press(radios()[0])
  key(radios()[3], 'ArrowLeft')
  assert.equal(seen.length, before)
})

test('status block: a strip is one line above or below a pane, in plain weight, with small buttons', { skip }, () => {
  const pressed = []
  const view = put(lib['status-block'].statusBlock({ strip: true, tone: 'error', title: '2 errors: 1 on the page, 1 on the server.', actions: [{ id: 'show', label: 'Show them' }], log: { lines: ['a'] }, onAction: id => pressed.push(id) }))
  assert.deepEqual([view.localName, view.dataset.compact, view.dataset.strip, view.getAttribute('role')], ['div', '', 'above', 'group'])
  assert.deepEqual([$(view, '.ui-status-title').localName, $(view, '.ui-status-say').getAttribute('role'), $(view, '.ui-action').dataset.size, $(view, '.ui-log')], ['span', 'alert', 'small', null])
  press($(view, '.ui-action'))
  assert.deepEqual(pressed, ['show'])
  const below = put(lib['status-block'].statusBlock({ strip: 'below', tone: 'info', glyph: 'pointer', title: 'Click an element.' }))
  assert.deepEqual([below.dataset.strip, $(below, '.ui-status-say').getAttribute('role'), $(below, '.ui-status-mark').dataset.mark], ['below', 'status', 'pointer'])
  // Compact alone is as it was.
  const compact = put(lib['status-block'].statusBlock({ compact: true, title: 'Stopped' }))
  assert.deepEqual([compact.dataset.strip, $(compact, '.ui-status-title').localName], [undefined, 'strong'])
})

test('React forms give the same elements as the DOM forms, and render on a server', { skip }, async () => {
  const R = lib['react-shell'], S = lib['react-status']
  const frame = { label: 'Preview', width: 1280, caption: 'Desktop · 1280 px wide', pins: pins.slice(0, 2), outline: { rect: { x: 10, y: 300, width: 100, height: 50 }, tag: 'p' } }
  const pairs = [
    [lib.preview.previewFrame({ ...frame, toolbar: doc.createElement('b'), page: doc.createElement('iframe'), card: { rect: pins[0].rect, label: 'Note 1', content: doc.createElement('i') } }),
      h(R.PreviewFrame, { ...frame, toolbar: h('b'), page: h('iframe'), card: { rect: pins[0].rect, label: 'Note 1', content: h('i') } })],
    [lib.preview.previewFrame({ label: 'Preview', width: 390, place: doc.createElement('p') }), h(R.PreviewFrame, { label: 'Preview', width: 390, place: h('p') })],
    [lib.preview.pin({ n: 3, look: 'sent', name: 'Note 3', onPress() {} }), h(R.Pin, { n: 3, look: 'sent', name: 'Note 3', onPress() {} })],
    [lib.preview.pin({ n: 3, look: 'gone' }), h(R.Pin, { n: 3, look: 'gone' })],
    [lib['segment-bar'].segmentBar({ label: 'Views', value: 'console', items: items() }), h(R.SegmentBar, { label: 'Views', value: 'console', items: items() })],
    [lib['segment-bar'].segmentBar({ label: 'Views', value: 'console', fill: true, items: items() }), h(R.SegmentBar, { label: 'Views', value: 'console', fill: true, items: items() })],
    [lib['status-block'].statusBlock({ strip: 'below', tone: 'warning', title: 'Empty', actions: [{ id: 'fix', label: 'Fix in chat' }] }), h(S.StatusBlock, { strip: 'below', tone: 'warning', title: 'Empty', actions: [{ id: 'fix', label: 'Fix in chat' }] })],
  ]
  for (const [node, element] of pairs) {
    put(node)
    const { host } = await mount(element)
    await sleep(10)
    assert.deepEqual(shape(host.firstElementChild), shape(node), node.className)
  }
  const places = []
  let ref
  const { host, render } = await mount(h(R.PreviewFrame, { ...frame, ref: el => { ref = el }, onPlace: place => places.push(place) }))
  await sleep(10)
  assert.equal($(host, '.ui-preview-caption').textContent, 'Desktop · 1280 px wide, shown at 52%')
  assert.equal(places.at(-1).scale, 664 / 1280)
  assert.equal(ref.place().scale, 664 / 1280)
  await render(h(R.PreviewFrame, { ...frame, width: 390, caption: 'Phone', onPlace: place => places.push(place) }))
  await sleep(10)
  assert.deepEqual([$(host, '.ui-preview-caption').textContent, places.at(-1).scale], ['Phone', 1])
  // On a server the page is drawn at its own size: nothing is measured.
  const html = server.renderToStaticMarkup(h(R.PreviewFrame, { ...frame, page: h('iframe', { title: 'Site' }) }))
  assert.match(html, /<section class="ui-preview" aria-label="Preview">[^]*inline-size:1280px[^]*<iframe title="Site">[^]*<button[^>]*class="ui-pin"[^]*>Desktop · 1280 px wide<\/p>/)
  assert.doesNotMatch(html, /shown at/)
  assert.match(server.renderToStaticMarkup(h(R.AnchorCard, { label: 'Note', anchor: { x: 0, y: 0, width: 1, height: 1 }, content: 'Text' })), /^<div class="ui-anchor-card" role="group" aria-label="Note">Text<\/div>$/)
})

test('the bar of a preview has one gap between neighbours and an address as high as its buttons', () => {
  const css = readFileSync(new URL('./ui/lib/preview.css', import.meta.url), 'utf8')
  const bar = css.split('\n').find(line => line.startsWith('.ui-preview-bar {')), field = css.split('\n').find(line => line.startsWith('.rx2 .ui-preview-bar > .r-field:not(textarea) {'))
  assert.match(bar, /align-items: center; gap: var\(--ui-unit\);/)
  assert.match(field, /block-size: var\(--ui-control\); min-block-size: 0;/)
  assert.doesNotMatch(field, /margin/)
})
