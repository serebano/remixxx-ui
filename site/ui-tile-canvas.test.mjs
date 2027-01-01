import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tileCanvas } from './ui/lib/tile-canvas.js'

const need = createRequire(process.env.UI_DEPS ? join(process.env.UI_DEPS, 'fixture.cjs') : new URL('./ui-checks/package.json', import.meta.url))
const { JSDOM } = need('jsdom')

function setup(t, count, options = {}) {
  const { window: win } = new JSDOM('<body class="rx2" data-theme="light">', { pretendToBeVisual: true })
  const doc = win.document, old = globalThis.document
  globalThis.document = doc
  let resize, draws = 0, fills = 0, labels = 0, strokes = 0
  win.ResizeObserver = class {
    constructor(fn) { resize = fn }
    observe() {}
    disconnect() { resize = null }
  }
  // Measure the actual component and draw calls, excluding browser rasterization.
  const ctx = {
    clearRect() { draws++; fills = labels = strokes = 0 },
    setTransform() {}, fillRect() { fills++ }, fillText() { labels++ }, strokeRect() { strokes++ },
  }
  win.HTMLCanvasElement.prototype.getContext = () => ctx
  const tiles = Array.from({ length: count }, (_, i) => ({ id: String(i), label: 'Tile ' + i, detail: i % 2 ? 'Odd' : 'Even' }))
  const start = performance.now()
  const grid = doc.body.appendChild(tileCanvas({ label: 'Library', tiles, ...options }))
  t.after(() => { grid.dispose(); win.close(); globalThis.document = old })
  const canvas = grid.querySelector('canvas'), viewport = grid.querySelector('.ui-tile-viewport')
  Object.defineProperties(viewport, { clientWidth: { value: 532 }, clientHeight: { value: 360 } })
  canvas.getBoundingClientRect = () => ({ left: 24, top: 50, width: 532, height: 360 })
  resize()
  const elapsed = performance.now() - start
  const list = grid.querySelector('[role=listbox]'), search = grid.querySelector('input')
  const key = async (key, props) => {
    list.dispatchEvent(new win.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...props }))
    await Promise.resolve()
  }
  const click = async (x, y, shiftKey = false) => {
    canvas.dispatchEvent(new win.MouseEvent('click', { clientX: x + 24, clientY: y + 50, shiftKey }))
    await Promise.resolve()
  }
  return { grid, doc, list, search, key, click, win, viewport, elapsed, resize: () => resize?.(),
    stats: () => ({ draws, fills, labels, strokes }), detached: () => !resize }
}

for (const count of [2000, 10000]) test(count + ' tiles in a 760px frame have one bitmap and a bounded option window', async t => {
  const { grid, list, stats, elapsed, key, click, doc, resize } = setup(t, count)
  const elements = grid.querySelectorAll('*').length
  assert.equal(grid.querySelectorAll('canvas').length, 1)
  assert.equal(list.children.length, 10)
  assert.equal(list.firstChild.getAttribute('aria-setsize'), String(count))
  assert.ok(elements < 32)
  assert.deepEqual(stats(), { draws: 1, fills: count, labels: 0, strokes: 1 })
  // Keep the cold mount separate from a repeatable full-viewport redraw.
  const times = []
  for (let i = 0; i < 13; i++) {
    const start = performance.now()
    resize()
    if (i >= 2) times.push(performance.now() - start)
    assert.equal(stats().fills, count)
  }
  assert.equal(stats().draws, 14)
  const median = times.sort((a, b) => a - b)[5]
  await click(1, 1)
  assert.equal(list.firstChild.getAttribute('aria-selected'), 'true')
  assert.equal(doc.activeElement, list)
  await key('End')
  assert.equal(doc.getElementById(list.getAttribute('aria-activedescendant')).getAttribute('aria-posinset'), String(count))
  await key('+')
  const visible = stats().labels
  assert.ok(visible > 0 && visible <= 60)
  await key('+')
  assert.ok(stats().labels > 0 && stats().labels <= 50)
  await key('0')
  const start = performance.now()
  await key('a', { metaKey: true })
  const selectMs = performance.now() - start
  assert.equal(stats().strokes, count)
  assert.equal(grid.querySelectorAll('*').length, elements)
  t.diagnostic('Recording context, ms. Mount and overview ' + elapsed.toFixed(2) + ', median overview redraw ' + median.toFixed(2) + ', select all and redraw ' + selectMs.toFixed(2) + ', DOM elements ' + elements)
})

test('search keeps positions, range and point selection share state, hidden and disposed views do no drawing', async t => {
  let ids
  const { grid, list, search, doc, key, click, stats, win, resize, detached } = setup(t, 20, { onSelectionChange: next => { ids = next } })
  search.value = 'Odd'
  search.dispatchEvent(new win.Event('input'))
  await Promise.resolve()
  assert.equal(list.children.length, 10)
  assert.equal(list.firstChild.textContent, 'Tile 1 · Odd')
  search.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Enter' }))
  assert.equal(doc.activeElement, list)
  await click(2, 2)
  assert.equal(ids, undefined)
  await click(94, 2)
  assert.deepEqual(ids, ['1'])
  await key('ArrowDown', { shiftKey: true })
  assert.deepEqual(ids, ['1', '3'])
  await key(' ')
  assert.deepEqual(ids, ['1'])
  await key('Escape')
  assert.deepEqual(ids, [])
  const before = stats().draws
  doc.body.dataset.theme = 'dark'
  await Promise.resolve()
  assert.equal(stats().draws, before + 1)
  grid.update({ visible: false })
  await Promise.resolve()
  resize()
  await new Promise(done => win.requestAnimationFrame(done))
  assert.equal(stats().draws, before + 1)
  grid.update({ visible: true })
  await Promise.resolve()
  assert.equal(stats().draws, before + 2)
  grid.dispose()
  assert.ok(detached())
  doc.body.dataset.theme = 'light'
  await Promise.resolve()
  assert.equal(stats().draws, before + 2)
})

test('controlled selection follows the host and survives reorder by id', async t => {
  let next
  const { grid, list, key } = setup(t, 12, { selected: [], onSelectionChange: ids => { next = ids } })
  await key('End')
  await key(' ')
  assert.deepEqual(next, ['11'])
  assert.equal(list.lastChild.getAttribute('aria-selected'), 'false')
  grid.update({ selected: next, tiles: [{ id: '11', label: 'Last' }] })
  await Promise.resolve()
  assert.equal(list.firstChild.getAttribute('aria-selected'), 'true')
  grid.update({ tiles: [], selected: [] })
  await Promise.resolve()
  assert.equal(list.children.length, 0)
  assert.equal(list.hasAttribute('aria-activedescendant'), false)
})
