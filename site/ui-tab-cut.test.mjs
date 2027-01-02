// Tab strip: a title that fits is shown whole, and the tabs have widths in whole pixels.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
let JSDOM
try { ({ JSDOM } = require(process.env.UI_DEPS ? process.env.UI_DEPS + '/jsdom' : 'jsdom')) } catch { /* the deps of the checks are not installed */ }
const skip = JSDOM ? false : 'jsdom is not installed'
const css = readFileSync(new URL('./ui/lib/tab-strip.css', import.meta.url), 'utf8')
const labels = { more: 'More', add: 'New tab', close: tab => 'Close ' + tab }

// A page where a letter is 7 wide, a tab gives its label 80, and the row is measured by a ResizeObserver the test drives.
async function page(width) {
  const dom = new JSDOM('<!doctype html><body class="rx2"></body>', { pretendToBeVisual: true }), w = dom.window
  for (const key of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'AbortController']) globalThis[key] = key === 'window' ? w : w[key]
  const seen = []
  w.ResizeObserver = class { constructor(fn) { this.fn = fn } observe(node) { seen.push(this); this.fn([{ target: node, contentRect: { width } }]) } disconnect() {} }
  const real = w.getComputedStyle.bind(w), sizes = { '--ui-tab-min': '88px', '--ui-tab-max': '238px', '--ui-tab-gap': '2px', '--ui-tab-button': '28px' }
  w.getComputedStyle = node => { const style = real(node); return new Proxy(style, { get: (to, key) => key === 'getPropertyValue' ? name => sizes[name] ?? to.getPropertyValue(name) : to[key] }) }
  let ranges = 0
  w.Range.prototype.getBoundingClientRect = function () { ranges++; return { width: this.commonAncestorContainer.textContent.length * 7 } }
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.classList.contains('ui-tab-label') ? 80 : 0 } })
  const { tabStrip } = await import('./ui/lib/tab-strip.js?cut=' + width)
  return { w, doc: w.document, tabStrip, seen, ranges: () => ranges }
}
const flush = () => new Promise(done => setTimeout(done, 20))

test('a label is marked only where its words do not fit, at rest and under the close button, and ends in three dots', { skip }, async () => {
  const { doc, tabStrip, ranges } = await page(560)
  const tabs = [{ id: 'a', label: 'New chat', closable: true }, { id: 'b', label: 'Harbour launch plan', closable: true }, { id: 'c', label: 'Ten letter', closable: true }]
  const el = tabStrip({ label: 'Open chats', tabs, selected: 'a', labels, onSelect() {}, onClose() {}, onAdd() {} })
  doc.body.append(el)
  await flush()
  const marks = () => [...el.querySelectorAll('.ui-tab-label')].map(label => [label.textContent, label.hasAttribute('data-cut'), label.hasAttribute('data-cut-close')])
  // 'New chat' is selected, so its label already has the close button over its end: 56 of words in 80. 'Ten letter' has 70 in 80
  // at rest and 57 of room with the button; 'Harbour launch plan' has 133 and never fits.
  assert.deepEqual(marks(), [['New chat', false, false], ['Harbour launch plan', true, true], ['Ten letter', false, true]])
  const before = ranges()
  el.update({ label: 'Open chats', tabs, selected: 'a', labels, onSelect() {}, onClose() {}, onAdd() {} })
  await flush()
  assert.equal(ranges(), before, 'nothing is measured again while labels, selection and room are the same')
  el.update({ label: 'Open chats', tabs: [tabs[0], { ...tabs[1], label: 'Plan' }, tabs[2]], selected: 'a', labels, onSelect() {}, onClose() {}, onAdd() {} })
  await flush()
  assert.deepEqual(marks()[1], ['Plan', false, false])
  assert.match(css, /\.ui-tab-label \{[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;[^}]*white-space: nowrap/, 'words that do not fit end in three dots')
  assert.doesNotMatch(css, /mask-image/, 'no label is cut by a fade, which says nothing about the missing words')
  assert.match(css, /\.ui-tab-close \{[^}]*inset-block: 0;[^}]*inline-size: 24px;[^}]*padding: calc\(\(var\(--ui-control, 28px\) - 20px\) \/ 2\) 2px/, 'the close button has the height of its tab and a disc of 20')
  el.remove()
})

test('the tabs of a measured row have one width in whole pixels, so the lines between them are all as thick', { skip }, async () => {
  for (const [width, count, want] of [[560, 5, '104px'], [733, 6, '115px'], [900, 3, '238px'], [522.4, 5, '96px'], [480, 6, '103px']]) {
    const { doc, tabStrip } = await page(width)
    const tabs = Array.from({ length: count }, (_, i) => ({ id: 't' + i, label: 'Tab ' + i }))
    const el = tabStrip({ label: 'Open chats', tabs, selected: 't0', labels, onSelect() {}, onAdd() {} })
    doc.body.append(el)
    await flush()
    // 560 less the Add button and its gap, less four gaps, shared by five: 104.4, so 104 each and the rest at the end of the row.
    assert.equal(el.querySelector('.ui-tab-fit').style.getPropertyValue('--ui-tab-size'), want, width + ' with ' + count)
    el.remove()
  }
  assert.ok(css.includes('inline-size: var(--ui-tab-size, var(--ui-tab-max));'))
  assert.ok(css.includes('.ui-tab-fit[style*="--ui-tab-size"] .ui-tab-item { flex: 0 1 auto }'))
})
