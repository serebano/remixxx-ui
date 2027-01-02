import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { screenTests } from './ui-checks/canvas-screen.mjs'
import { clusterCanvas } from './ui/lib/cluster-canvas.js'

const read = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
const nodes = [{ id: 'a', label: '<img>', state: null, details: { facts: [['Count', null], ['Known', 0]],
  actions: [{ id: 'open', label: 'Open' }, { id: 'blocked', label: 'Blocked', disabled: true }] } },
{ id: 'b', label: 'B', state: 'Ready', satellites: [{ id: 'c', label: 'Child' }] }]

// Supply just the selectors and measured sizes this control needs to the shared, layout-free document.
function mount(t, options = {}, width = 1100) {
  const env = tinyDom(), doc = env.document, old = globalThis.document
  globalThis.document = doc
  const proto = Object.getPrototypeOf(doc.body)
  const matches = (el, selector) => selector.split(', ').some(s => {
    if (s.startsWith('.')) return el.getAttribute('class')?.split(' ').includes(s.slice(1))
    if (s.startsWith('[')) {
      const [, key, value] = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/)
      return value == null ? el.hasAttribute(key) : el.getAttribute(key) === value
    }
    return s === el.localName
  })
  proto.closest = function(s) { return matches(this, s) ? this : this.parentNode?.closest(s) }
  proto.querySelectorAll = function(s) { return this.children.flatMap(el => [...(matches(el, s) ? [el] : []), ...el.querySelectorAll(s)]) }
  proto.querySelector = function(s) { return this.querySelectorAll(s)[0] || null }
  doc.removeEventListener = proto.removeEventListener = function(name, fn) {
    const list = this.listeners.get(name)
    list.splice(list.indexOf(fn), 1)
  }
  let reads = 0
  for (const [name, size] of Object.entries({ clientWidth: width, clientHeight: 760, offsetWidth: 236, offsetHeight: 184 })) {
    Object.defineProperty(proto, name, { get() { reads++; return size } })
  }
  const root = clusterCanvas({ label: 'Graph', nodes, links: [{ id: 'ab', from: 'a', to: 'b', label: 'Link' }], ...options })
  doc.body.append(root)
  env.resize([root, 760, width])
  const fire = (target, type, props = {}) => target.dispatchEvent({ type, preventDefault() {}, stopPropagation() {}, ...props })
  t.after(() => { root.dispose(); globalThis.document = old })
  return { ...env, root, fire, reads: () => reads, get: s => root.querySelector(s), part: id => root.querySelector('[data-part="' + id + '"]') }
}

screenTests('cluster', (t, width) => mount(t, {}, width))

test('own typed entries with no global load, storage, timer or product actions', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.deepEqual(pkg.exports['./cluster-canvas'], { types: './cluster-canvas.d.ts', default: './cluster-canvas.js' })
  assert.equal(pkg.exports['./cluster-canvas.css'], './cluster-canvas.css')
  for (const file of ['ui.css', 'index.js', 'components.js']) assert.doesNotMatch(read(file), /cluster-canvas/)
  for (const file of ['cluster-canvas.js', 'cluster-geometry.js', 'cluster-engine.js']) {
    assert.doesNotMatch(read(file), /localStorage|fetch\(|setTimeout|setInterval|innerHTML|\bHub\b|\bMac\b|hub\.cluster/)
  }
  assert.match(read('cluster-canvas.css'), /prefers-reduced-motion: no-preference/)
})

test('arrow keys, dialog, text-only data, actions, update and focus return', async t => {
  const actions = [], choices = []
  const { root, part, get, fire, document } = mount(t, { onAction: (...args) => actions.push(args), onSelect: id => choices.push(id) })
  const a = part('a'), b = part('b')
  a.rect = { left: 40, top: 50, width: 200, height: 40 }
  b.rect = { ...a.rect, top: 400 }
  a.focus()
  fire(a, 'keydown', { key: 'ArrowDown' })
  assert.equal(document.activeElement, b)
  fire(b, 'keydown', { key: 'ArrowUp' })
  assert.equal(document.activeElement, a)
  assert.match(a.outerHTML, /&lt;img&gt;.*not known/)
  fire(a, 'click')
  await Promise.resolve()
  const dialog = get('[role="dialog"]')
  assert.equal(document.activeElement, dialog)
  assert.match(dialog.textContent, /Countnot knownKnown0/)
  fire(get('[data-action="open"]'), 'click')
  fire(get('[data-action="blocked"]'), 'click')
  assert.deepEqual(actions, [['open', 'a']])
  root.update({ message: 'Changed' })
  await Promise.resolve()
  assert.equal(document.activeElement, dialog)
  fire(dialog, 'keydown', { key: 'Escape' })
  await Promise.resolve()
  assert.equal(document.activeElement, a)
  assert.deepEqual(choices, ['a', null])
  assert.equal(get('[role="dialog"]'), null)
})

test('drag and pinch commit once at the end, arrange forgets manual positions', async t => {
  const saved = []
  const { root, part, get, fire } = mount(t, { onLayout: layout => saved.push(layout) })
  const pointer = (el, type, x, id = 1) => fire(el, 'pointer' + type, { button: 0, clientX: x, clientY: 35, pointerId: id })
  pointer(part('a'), 'down', 20)
  pointer(root, 'move', 45)
  pointer(root, 'move', 54)
  assert.equal(saved.length, 0)
  pointer(root, 'up', 54)
  assert.equal(saved.length, 1)
  assert.deepEqual(saved[0].nodes, { a: { x: 34 / saved[0].view.k, y: 0 } })
  fire(part('a'), 'click', { detail: 1 })
  root.update({ message: 'Placed' })
  await Promise.resolve()
  assert.equal(get('[role="dialog"]'), null)
  assert.equal(get('[data-box="a"]').style.left, saved[0].nodes.a.x + 'px')
  pointer(root, 'down', 100)
  pointer(root, 'down', 200, 2)
  pointer(root, 'move', 250, 2)
  pointer(root, 'up', 250, 2)
  pointer(root, 'up', 100)
  assert.equal(saved.length, 2)
  assert.equal(saved[1].view.k, saved[0].view.k * 1.5)
  fire(get('[data-tool="arrange"]'), 'click')
  assert.deepEqual(saved[2].nodes, {})
  assert.equal(saved[2].version, 1)
})

test('hidden and disposed instances ignore measurements, input and pending wheel frames', async t => {
  const saved = []
  const { root, reads, resize, document, frame, fire, observers } = mount(t, { onLayout: x => saved.push(x) })
  const visibility = hidden => {
    document.hidden = hidden
    for (const fn of document.listeners.get('visibilitychange')) fn()
  }
  fire(root, 'wheel', { deltaY: 5, deltaX: 0 })
  const before = reads()
  visibility(true)
  frame()
  root.update({ nodes: [...nodes] })
  await Promise.resolve()
  resize([root, 760])
  fire(root, 'keydown', { key: '+' })
  assert.equal(reads(), before)
  assert.deepEqual(saved, [])
  visibility(false)
  assert.ok(reads() > before)
  root.dispose()
  assert.equal(observers.size, 0)
  assert.equal(document.listeners.get('visibilitychange').length, 0)
  assert.equal(root.signal.aborted, true)
})

test('narrow list keeps endpoints, actions and controlled selection without SVG routes', async t => {
  const chosen = []
  const { root, get, part, fire } = mount(t, { selected: null, onSelect: id => chosen.push(id) }, 320)
  await Promise.resolve()
  assert.ok(get('[role="list"]'))
  assert.ok(get('[role="listitem"]'))
  assert.equal(get('[data-edge]'), null)
  assert.match(part('ab').textContent, /<img> → B/)
  fire(part('a'), 'click')
  await Promise.resolve()
  assert.deepEqual(chosen, ['a'])
  assert.equal(get('[role="dialog"]'), null)
  root.update({ selected: 'a' })
  await Promise.resolve()
  assert.ok(get('[role="dialog"]'))
  fire(get('.hc-switch'), 'click')
  assert.ok(get('[data-edge]'))
})

test('a wheel burst saves once and cancelling a drag restores both node and satellites', t => {
  const saved = []
  const { root, part, get, frame, fire } = mount(t, { onLayout: x => saved.push(x) })
  const wheel = () => fire(root, 'wheel', { ctrlKey: true, deltaY: -10, clientX: 300, clientY: 300 })
  wheel()
  frame()
  wheel()
  frame()
  assert.equal(saved.length, 0)
  frame()
  assert.equal(saved.length, 1)
  const before = get('[data-box="b"]').style.left, child = part('c').style.left
  fire(part('b'), 'pointerdown', { button: 0, pointerId: 1, clientX: 50, clientY: 70 })
  fire(root, 'pointermove', { pointerId: 1, clientX: 150, clientY: 70 })
  assert.notEqual(part('c').style.left, child)
  fire(root, 'pointercancel', { pointerId: 1 })
  assert.equal(get('[data-box="b"]').style.left, before)
  assert.equal(part('c').style.left, child)
  assert.equal(saved.length, 1)
})

test('motion needs an explicit transfer and host visibility, and stops on update', async t => {
  const link = { id: 'link', from: 'a', to: 'b', label: 'Transfer' }
  const { root, get, reads, resize } = mount(t, { links: [link] })
  assert.ok(get('.hc-head').getAttribute('d'))
  assert.equal(get('.hc-run'), null)
  root.update({ links: [{ ...link, moving: true }] })
  await Promise.resolve()
  assert.ok(get('.hc-run'))
  const before = reads()
  root.update({ visible: false })
  await Promise.resolve()
  resize([root, 720])
  assert.equal(root.hasAttribute('data-visible'), false)
  assert.equal(reads(), before)
  root.update({ visible: true, links: [link] })
  await Promise.resolve()
  assert.equal(get('.hc-run'), null)
  assert.ok(reads() > before)
  root.update({ nodes: [nodes[0]] })
  await Promise.resolve()
  assert.equal(get('[data-edge]'), null)
})

test('a canvas has the ground of the page, never the sidebar ground', () => {
  for (const file of ['canvas-base.css', 'routing-canvas.css']) {
    const css = readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
    assert.doesNotMatch(css.replace(/button:disabled \{[^}]*\}/, ''), /--rx-side/, file)
  }
  assert.match(readFileSync(new URL('./ui/lib/canvas-base.css', import.meta.url), 'utf8'), /\.rx2 \.hc-stage \{[^}]*background-color: var\(--rx-bg\)/)
})

test('a route of the host draws the line, and a route with a broken number falls back to the curve', async t => {
  const link = { id: 'ab', from: 'a', to: 'b', label: 'Link' }, asked = []
  const plain = mount(t, { links: [link] })
  const curve = plain.get('.hc-head').getAttribute('d')
  const route = { p0: [10, 20], c0: [10, 60], c1: [300, 60], p1: [300, 120] }
  const routed = mount(t, { links: [link], edgeRoute: (edge, boxes) => { asked.push([edge.id, [...boxes.keys()].sort().join(), Object.keys(boxes.get('a')).sort().join()]); return route } })
  assert.deepEqual(asked[0], ['ab', 'a,b,c', 'height,width,x,y'], 'the link and plain boxes, no elements')
  const paths = () => routed.root.querySelectorAll('path').map(path => path.getAttribute('d') ?? '').join(' ')
  assert.match(paths(), /M10,20 C10,60 300,60 300,1[12]0/)
  assert.notEqual(routed.get('.hc-head').getAttribute('d'), curve)
  for (const broken of [{ ...route, c1: [NaN, 60] }, { ...route, p1: [300] }, { p0: [1, 2] }, null]) {
    const view = mount(t, { links: [link], edgeRoute: () => broken })
    assert.equal(view.get('.hc-head').getAttribute('d'), curve)
    assert.doesNotMatch(view.root.querySelectorAll('path').map(path => path.getAttribute('d') ?? '').join(' '), /NaN|undefined/)
  }
})

test('a card has a place for content of the host, and the legend stays at the foot', async t => {
  const extra = t => Object.assign(t.document.createElement('b'), { textContent: '3 of 5' })
  const first = mount(t, {})
  const own = extra(first)
  first.root.update({ nodes: [{ ...nodes[0], content: own }, nodes[1]], legend: [['site', 'Site link'], ['hub', 'Hub link']] })
  await new Promise(done => setTimeout(done, 0))
  const box = id => first.root.querySelector('[data-box="' + id + '"]')
  const content = box('a').querySelector('.hc-content')
  assert.equal(content.firstChild ?? content.children[0], own)
  assert.equal(box('b').querySelector('.hc-content'), null, 'no content, no empty element')
  const key = first.get('.hc-key')
  assert.deepEqual([key.getAttribute('role'), key.getAttribute('aria-label'), key.querySelectorAll('span').map(el => el.textContent), key.querySelectorAll('i').map(el => el.getAttribute('data-kind'))],
    ['group', 'Legend', ['Site link', 'Hub link'], ['site', 'hub']])
  assert.equal(mount(t, {}).get('.hc-key'), null, 'no legend unless the host gives one')
  assert.equal(mount(t, { legend: [['site', 'Site']], labels: { legend: 'Key' } }).get('.hc-key').getAttribute('aria-label'), 'Key')
  assert.match(read('cluster-canvas.css'), /\.rx2 \.hc-key \{/)
  assert.match(read('cluster-canvas.css'), /\.rx2 \.hc-content \{/)
})
