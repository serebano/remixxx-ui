import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mark, definition } from './ui/lib/mark.js'
import { react } from './ui/lib/core.js'

const require = createRequire(new URL('./ui-checks/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const React = require('react')
const Mark = react(definition, React)

// Drive native animation boundaries explicitly. No wall clock sleeps.
function setup(t, reduced = false) {
  const { window } = new JSDOM('<main></main>', { pretendToBeVisual: true })
  const doc = window.document
  Object.assign(globalThis, { window, document: doc, IS_REACT_ACT_ENVIRONMENT: true })
  t.after(() => {
    window.close()
    delete globalThis.window
    delete globalThis.document
    delete globalThis.IS_REACT_ACT_ENVIRONMENT
  })
  window.matchMedia = query => ({ matches: reduced && query.includes('reduced-motion') })
  const active = new Set()
  window.Element.prototype.animate = function (frames, timing) {
    const animation = {
      target: this, frames, ...timing, playState: 'running',
      cancel() { active.delete(this) },
      pause() { this.playState = 'paused' },
      play() { this.playState = 'running' },
    }
    active.add(animation)
    return animation
  }
  function finish() {
    const animations = [...active]
    assert.ok(animations.length)
    for (const animation of animations) {
      assert.equal(animation.playState, 'running')
      animation.playState = 'finished'
      animation.onfinish?.()
    }
  }
  function hide(hidden) {
    Object.defineProperty(doc, 'hidden', { configurable: true, value: hidden })
    doc.dispatchEvent(new window.Event('visibilitychange'))
  }
  // What the screen shows in the middle of a movement, when a test says so.
  const shown = { value: null }
  const real = window.getComputedStyle.bind(window)
  window.getComputedStyle = el => shown.value || real(el)
  const of = (property, list = [...active]) => list.filter(a => a.frames[property])
  return { active, finish, hide, shown, of }
}

test('Mark rests without motion, keeps one shape at every size and only speaks a supplied label', async t => {
  const { active } = setup(t)
  const el = mark()
  const layer = el.firstChild, ray = layer.lastChild
  assert.equal(el.getAttribute('aria-hidden'), 'true')
  assert.equal(el.tabIndex, -1)
  assert.equal(el.dataset.state, 'rest')
  assert.equal(el.children.length, 5)
  assert.equal(el.querySelectorAll('svg > path[stroke]').length, 3, 'one x of lines in each of the three layers')
  const outline = el.children[3].firstChild
  assert.equal(outline.getAttribute('fill'), 'currentColor')
  assert.match(outline.getAttribute('d'), /A8 8 0 0 1 .*A21 21 0 0 0 /, 'the filled outline of the Dock icon: arms 16 wide, cut by the ring')
  const cut = el.querySelector('clipPath')
  assert.match(cut.firstChild.getAttribute('d'), /a21 21 /, 'the ring of the Dock icon')
  assert.equal(ray.style.clipPath, `url("#${cut.id}")`)
  assert.equal(layer.getAttribute('width'), '32')
  const shape = ray.getAttribute('d')
  assert.equal(ray.getAttribute('stroke-width'), '16')
  el.update({ label: '  Saving  ', size: 16 })
  await Promise.resolve()
  assert.equal(el.firstChild, layer)
  assert.equal(layer.getAttribute('width'), '16')
  assert.equal(ray.getAttribute('d'), shape, 'one shape at every size')
  assert.equal(el.querySelector('circle').getAttribute('r'), '13.5')
  assert.equal(el.getAttribute('role'), 'img')
  assert.equal(el.getAttribute('aria-label'), 'Saving')
  assert.equal(active.size, 0)
  for (const part of el.children) assert.equal(part.getAttribute('style'), null, 'rest writes no style')
  el.dispose()
})

test('A stop during opening goes on from where the rays are, then joins and lands just once', async t => {
  const { active, finish, hide, shown, of } = setup(t)
  const el = mark({ state: 'working', size: 64 })
  const opening = [...active]
  assert.equal(opening.length, 7)
  assert.deepEqual(of('transform').filter(a => a.target !== el.lastChild).map(a => [a.duration, a.delay, a.frames.transform[1]]),
    [[600, 110, 'rotate(30deg)'], [600, 110, 'rotate(60deg)'], [600, 110, 'rotate(90deg)']])
  assert.deepEqual(of('strokeWidth').map(a => a.frames.strokeWidth), Array(3).fill(['16px', '7px']))
  hide(true)
  assert.ok(opening.every(a => a.playState === 'paused'))
  // The screen shows every layer 12 degrees on its way, with rays 11 wide and the dot half gone.
  shown.value = { transform: 'matrix(0.978148, 0.207912, -0.207912, 0.978148, 0, 0)', opacity: '0.5', strokeWidth: '11px' }
  el.update({ state: 'done', label: 'Saved' })
  await Promise.resolve()
  shown.value = null
  assert.ok(opening.every(a => !active.has(a)), 'the opening is left at once')
  assert.ok([...active].every(a => a.playState === 'paused'))
  hide(false)
  assert.deepEqual(of('transform').filter(a => a.target !== el.lastChild).map(a => a.frames.transform),
    Array(3).fill(['rotate(12deg)', 'rotate(90deg)']))
  assert.deepEqual(of('strokeWidth').map(a => a.frames.strokeWidth), Array(3).fill(['11px', '16px']))
  assert.deepEqual(of('opacity').map(a => a.frames.opacity.at(-1)), [0, 0, 1, 1], 'two x leave, one stays, the dot lands')
  assert.equal(of('opacity').at(-1).frames.opacity[0], .5, 'the dot goes on from what was seen')
  assert.equal(el.lastChild.style.opacity, '0')
  finish()
  assert.equal(active.size, 0)
  for (const part of el.children) assert.equal(part.getAttribute('style'), '', 'rest leaves no style')
  el.update({ state: 'done', size: 48 })
  await Promise.resolve()
  assert.equal(active.size, 0)
  el.dispose()
})

test('Working alone repeats: in steps on a timer below 32 px, as one endless light above', async t => {
  const { active, finish, hide } = setup(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const el = mark({ size: 18, state: 'working' })
  const lights = () => [...el.children].slice(0, 3).map(layer => layer.style.opacity)
  assert.deepEqual([...el.children].map(part => part.style.visibility), ['visible', 'visible', 'visible', 'hidden', ''])
  finish()
  assert.equal(active.size, 0, 'no animation runs between two steps')
  assert.deepEqual(lights(), ['1', '1', '1'])
  t.mock.timers.tick(180)
  assert.deepEqual(lights(), ['1', '0.58', '0.58'])
  t.mock.timers.tick(180)
  t.mock.timers.tick(180)
  assert.deepEqual(lights(), ['0.3', '0.58', '1'])
  t.mock.timers.tick(180)
  assert.deepEqual(lights(), ['1', '0.3', '0.58'], 'the light walks on, clockwise')
  hide(true)
  t.mock.timers.tick(10000)
  assert.deepEqual(lights(), ['1', '0.3', '0.58'], 'a hidden page stands still')
  hide(false)
  t.mock.timers.tick(180)
  assert.deepEqual(lights(), ['0.58', '1', '0.3'])
  el.update({ state: 'rest' })
  await Promise.resolve()
  assert.equal(active.size, 11)
  t.mock.timers.tick(10000)
  finish()
  assert.equal(active.size, 0)
  assert.deepEqual(lights(), ['', '', ''])
  el.update({ state: 'working' })
  await Promise.resolve()
  finish()
  el.dispose()
  t.mock.timers.tick(10000)
  assert.equal(active.size, 0)
  assert.deepEqual(lights(), ['', '', ''])

  const large = mark({ size: 64, state: 'working' })
  finish()
  assert.deepEqual([...active].map(a => [a.target, a.iterations, a.delay, Object.keys(a.frames[0])[0]]),
    [[large.children[0], Infinity, 350, 'opacity'], [large.children[1], Infinity, 700, 'opacity'], [large.children[2], Infinity, 0, 'opacity']])
  t.mock.timers.tick(10000)
  assert.deepEqual([...large.children].map(layer => layer.style.willChange), ['', '', '', '', ''])
  large.dispose()
  assert.equal(active.size, 0)
})

test('Intro and done play once without a timer, including when mounted hidden', t => {
  const { active, finish, hide } = setup(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const state of ['intro', 'done']) {
    hide(true)
    const el = mark({ state, size: 18 })
    assert.ok(active.size && [...active].every(a => a.playState === 'paused'))
    hide(false)
    if (state === 'intro') {
      assert.equal(active.size, 7)
      finish()
      assert.deepEqual([...active].map(a => +(a.delay / 1050 + a.iterations).toFixed(6)), [1, 1, 1], 'the light goes around once')
      finish()
    }
    assert.equal(active.size, 11)
    assert.deepEqual([...active].filter(a => a.frames.transform && a.target !== el.lastChild).map(a => a.frames.transform[0]),
      ['rotate(30deg)', 'rotate(60deg)', 'rotate(90deg)'])
    finish()
    assert.equal(active.size, 0)
    t.mock.timers.tick(60000)
    assert.equal(active.size, 0)
    el.dispose()
  }
})

test('Reduced intro and done use only fades and settle without another turn', t => {
  const { active, finish } = setup(t, true)
  for (const state of ['intro', 'done']) {
    const el = mark({ state })
    for (let n = state === 'intro' ? 5 : 2; n; n--) {
      assert.ok([...active].every(a => (a.frames.opacity || a.frames[0].opacity) && !a.frames.transform && !a.frames.strokeWidth))
      finish()
    }
    assert.equal(active.size, 0)
    assert.ok([...el.children].every(layer => !layer.style.transform))
    el.dispose()
  }
})

test('React keeps the current turn through rerenders and cancels it on unmount', async t => {
  const { active, finish } = setup(t)
  const { createRoot } = require('react-dom/client')
  const root = createRoot(document.querySelector('main'))
  const ref = React.createRef()
  const render = state => React.act(async () => root.render(React.createElement(React.StrictMode, null,
    React.createElement(Mark, { ref, state, label: 'Remixxx' }))))
  await render('intro')
  const initial = [...active]
  assert.equal(initial.length, 7)
  const cut = ref.current.querySelector('clipPath')
  assert.equal(ref.current.children[2].firstChild.style.clipPath, `url("#${cut.id}")`)
  await render('working')
  assert.deepEqual([...active], initial)
  assert.equal(ref.current.dataset.state, 'working')
  finish()
  assert.deepEqual([...active].map(a => a.iterations), [Infinity, Infinity, Infinity])
  await render('done')
  assert.equal(active.size, 11)
  finish()
  assert.equal(active.size, 0)
  await render('working')
  assert.equal(active.size, 7)
  await React.act(async () => root.unmount())
  assert.equal(active.size, 0)
})

// The waiting mark of the library is this mark at work.
test('Every spinner is the mark at work: a hundred share one clock, and one out of sight or gone does nothing', async t => {
  const { active, finish } = setup(t)
  const { spinner, definition: spinnerDefinition } = await import('./ui/lib/spinner.js')
  const pending = new Map()
  let ids = 0
  const timers = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  globalThis.setTimeout = fn => { pending.set(++ids, fn); return ids }
  globalThis.clearTimeout = id => { pending.delete(id) }
  t.after(() => Object.assign(globalThis, timers))
  const tick = () => { for (const [id, fn] of [...pending]) { pending.delete(id); fn() } }
  const told = new Map()
  window.IntersectionObserver = class {
    constructor(tell) { this.tell = tell }
    observe(el) { told.set(el, this.tell) }
    unobserve(el) { told.delete(el) }
  }
  const see = (el, seen) => told.get(el)?.([{ target: el, isIntersecting: seen }])
  const heard = new Set()
  const add = document.addEventListener.bind(document), remove = document.removeEventListener.bind(document)
  document.addEventListener = (type, fn) => { if (type === 'visibilitychange') heard.add(fn); add(type, fn) }
  document.removeEventListener = (type, fn) => { if (type === 'visibilitychange') heard.delete(fn); remove(type, fn) }
  const main = document.querySelector('main')
  const lights = el => [...el.firstChild.children].slice(0, 3).map(layer => layer.style.opacity).join()

  for (const count of [1, 20, 100]) {
    const all = Array.from({ length: count }, () => main.appendChild(spinner({ label: 'Working' })))
    assert.ok(all.every(el => el.firstChild.className === 'ui-spin ui-mark' && el.firstChild.children.length === 5 && el.getAttribute('role') === 'status'))
    assert.equal(new Set(all.map(el => el.querySelector('clipPath').id)).size, count, 'each has its own ring')
    finish()
    assert.deepEqual([active.size, pending.size, heard.size], [0, 1, count], count + ' marks: no animation and one timer')
    tick()
    tick()
    assert.equal(new Set(all.map(lights)).size, 1, 'all show the same step')
    assert.equal(pending.size, 1)
    // Out of sight: it leaves the clock and stops hearing the page. The others go on.
    const before = lights(all[0])
    see(all[0].firstChild, false)
    tick()
    assert.deepEqual([lights(all[0]), heard.size, pending.size], [before, count - 1, count > 1 ? 1 : 0])
    see(all[0].firstChild, true)
    assert.deepEqual([heard.size, pending.size], [count, 1])
    // Removed with the page around it, with no one to dispose it: the next step finds it gone.
    main.replaceChildren()
    tick()
    assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0], count + ' marks gone: nothing runs and nothing is held')
    tick()
    assert.equal(pending.size, 0)
    // One that comes back into the page and into view works again.
    main.append(all[0])
    see(all[0].firstChild, true)
    finish()
    assert.deepEqual([active.size, pending.size, heard.size], [0, 1, 1])
    all[0].remove()
    tick()
    assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0])
  }

  // Mounted and removed many times.
  for (let i = 0; i < 50; i++) {
    const el = main.appendChild(spinner({ label: 'Working' }))
    if (i % 2) finish()
    el.remove()
    see(el.firstChild, false)
  }
  tick()
  assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0])

  // Made first and put in the page later, after the observer has already said it is nowhere.
  const late = spinner({ label: 'Working' })
  see(late.firstChild, false)
  assert.deepEqual([active.size, heard.size], [0, 0])
  main.append(late)
  see(late.firstChild, true)
  finish()
  assert.deepEqual([active.size, pending.size, heard.size], [0, 1, 1])
  late.dispose()
  late.remove()
  tick()
  assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0])

  // A spinner that stays gathers into the x and then runs nothing.
  const stay = main.appendChild(spinner({ label: 'Publishing', size: 16 }))
  finish()
  tick()
  stay.update({ state: 'done' })
  await Promise.resolve()
  assert.ok(active.size > 0 && pending.size === 0, 'it closes with animations, off the clock')
  finish()
  assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0])
  assert.deepEqual([...stay.firstChild.children].map(part => part.style.visibility + part.style.opacity), ['', '', '', '', ''], 'the pose of rest is no style')
  stay.update({ state: 'working' })
  await Promise.resolve()
  assert.ok(active.size > 0 && heard.size === 1)
  stay.remove()
  see(stay.firstChild, false)
  assert.deepEqual([active.size, pending.size, heard.size], [0, 0, 0])

  // On the server and without script: the still x, no pose and no second drawing.
  const { renderToString } = require('react-dom/server')
  const sent = renderToString(React.createElement(react(spinnerDefinition, React), { label: 'Working' }))
  assert.match(sent, /^<span class="ui-spinner" role="status"><span class="ui-spin ui-mark" aria-hidden="true">(<svg width="16" height="16" viewBox="-64 -64 128 128" aria-hidden="true">.*?<\/svg>){5}<\/span>/)
  assert.doesNotMatch(sent, /visibility|opacity|transform:/)
})

test('No part draws a waiting mark of its own', async () => {
  const { readdirSync, readFileSync } = await import('node:fs')
  const lib = new URL('./ui/lib/', import.meta.url)
  const own = []
  for (const name of readdirSync(lib)) {
    if (name.endsWith('.d.ts')) continue
    const text = readFileSync(new URL(name, lib), 'utf8')
    if (name.endsWith('.js') && /(glyph\(h, |icon\(|name: ?|name=)['"]loader['"]/.test(text)) own.push(name)
    if (name.endsWith('.css') && /@keyframes [\w-]*(spin|rotate|turn)\b/.test(text) && name !== 'ui.css') own.push(name)
  }
  assert.deepEqual(own, [])
})
