import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mark, definition, shape as measures, timing } from './ui/lib/mark.js'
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
      // One that holds nothing after its end is over by itself.
      if (animation.fill !== 'both') active.delete(animation)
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
  assert.match(outline.getAttribute('d'), /A11 11 0 0 1 .*A17\.5 17\.5 0 0 0 /, 'the filled outline of the Dock icon: arms 22 wide, cut by the ring')
  assert.deepEqual([measures.stroke, measures.dot * 2, measures.hole, measures.extent, measures.thin], [22, 22, 17.5, 53, 7], 'the arms are as thick as the dot is wide')
  assert.ok(measures.hole - measures.dot >= 6, 'the ring around the dot stays open')
  const cut = el.querySelector('clipPath')
  assert.match(cut.firstChild.getAttribute('d'), /a17\.5 17\.5 /, 'the ring of the Dock icon')
  assert.equal(ray.style.clipPath, `url("#${cut.id}")`)
  assert.equal(layer.getAttribute('width'), '32')
  const shape = ray.getAttribute('d')
  assert.equal(ray.getAttribute('stroke-width'), '22')
  el.update({ label: '  Saving  ', size: 16 })
  await Promise.resolve()
  assert.equal(el.firstChild, layer)
  assert.equal(layer.getAttribute('width'), '16')
  assert.equal(ray.getAttribute('d'), shape, 'one shape at every size')
  assert.equal(el.querySelector('circle').getAttribute('r'), '11')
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
    [[200, undefined, 'rotate(30deg)'], [200, undefined, 'rotate(60deg)'], [200, undefined, 'rotate(90deg)']], 'from the icon it opens in 200 ms')
  assert.deepEqual(of('strokeWidth').map(a => a.frames.strokeWidth), Array(3).fill(['22px', '7px']))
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
  assert.deepEqual(of('transform').map(a => [a.duration, a.delay]), Array(3).fill([270, undefined]), 'the lines run together in 270 ms')
  assert.deepEqual(of('strokeWidth').map(a => [a.frames.strokeWidth[0], a.frames.strokeWidth.at(-1), a.delay, a.delay + a.duration, a.frames.strokeDasharray.at(-1)]),
    Array(3).fill(['11px', '22px', 120, 350, '36px 100px']), 'they grow thick from 120 to 350 ms, and end at the same outer edge')
  assert.deepEqual(of('opacity').map(a => [a.frames.opacity.at(-1), a.duration]), Array(3).fill([1, 90]), 'full brightness in 90 ms')
  const landing = [...active].find(a => Array.isArray(a.frames)), scales = landing.frames.map(frame => +frame.transform.slice(6, -1))
  assert.deepEqual([landing.target, landing.duration, landing.frames[0].opacity, scales.at(-1)], [el.lastChild, 400, .5, 1], 'the dot goes on from what was seen and lands')
  assert.ok(landing.frames.find(frame => frame.opacity === 1).offset >= 215 / 400 && Math.max(...scales) > 1 && Math.max(...scales) < 1.2, 'it appears from 215 ms with a small overshoot')
  assert.equal(Math.max(...[...active].map(a => (a.delay || 0) + a.duration)), 400, 'the closing takes 400 ms in all')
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
  t.mock.timers.tick(206)
  assert.deepEqual(lights(), ['1', '1', '1'])
  t.mock.timers.tick(1)
  assert.deepEqual(lights(), ['1', '0.69', '0.69'], 'three steps a turn of 620 ms')
  t.mock.timers.tick(207)
  t.mock.timers.tick(207)
  assert.deepEqual(lights(), ['0.38', '0.69', '1'])
  t.mock.timers.tick(207)
  assert.deepEqual(lights(), ['1', '0.38', '0.69'], 'the light walks on, clockwise')
  hide(true)
  t.mock.timers.tick(10000)
  assert.deepEqual(lights(), ['1', '0.38', '0.69'], 'a hidden page stands still')
  hide(false)
  t.mock.timers.tick(207)
  assert.deepEqual(lights(), ['0.69', '1', '0.38'])
  el.update({ state: 'rest' })
  await Promise.resolve()
  assert.equal(active.size, 10)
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
  assert.deepEqual([...active].map(a => [a.target, a.iterations, Math.round(a.delay), a.duration, Object.keys(a.frames[0])[0]]),
    [[large.children[0], Infinity, 207, 620, 'opacity'], [large.children[1], Infinity, 413, 620, 'opacity'], [large.children[2], Infinity, 0, 620, 'opacity']], 'the wave takes 620 ms')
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
      assert.deepEqual([...active].map(a => +(a.delay / 620 + a.iterations).toFixed(6)), [1, 1, 1], 'the light goes around once')
      finish()
    }
    assert.equal(active.size, 10)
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
  assert.equal(active.size, 10)
  finish()
  assert.equal(active.size, 0)
  await render('working')
  assert.equal(active.size, 7)
  await React.act(async () => root.unmount())
  assert.equal(active.size, 0)
})

// The waiting mark of the library is this mark at work.
// Timers by hand: `run(ms)` fires those that wait that long. `turn` lets the page finish what it started.
async function bench(t, reduced) {
  const made = setup(t, reduced)
  const lib = await import('./ui/lib/spinner.js')
  const pending = new Map()
  let ids = 0
  const timers = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout }
  globalThis.setTimeout = (fn, ms) => { pending.set(++ids, [fn, ms]); return ids }
  globalThis.clearTimeout = id => { pending.delete(id) }
  t.after(() => Object.assign(globalThis, timers))
  const run = ms => { for (const [id, [fn, wait]] of [...pending]) if (wait === ms) { pending.delete(id); fn() } }
  const turn = () => new Promise(done => setImmediate(done))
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
  // What is left: animations, timers, listeners of the page.
  const left = () => [made.active.size, pending.size, heard.size]
  // A part whose slot shows the mark while it is busy and the glyph of its result after.
  const { dom } = await import('./ui/lib/core.js')
  const part = dom({
    view: (p, h) => h('div', { className: 'part', 'data-state': p.failed ? 'error' : undefined },
      ...Array.from({ length: p.count }, (_, i) => h('span', { key: 's' + i, className: 'slot' }, p.busy ? lib.spin(h, 14) : h('i', { className: 'result' }), 'Save'))),
    defaults: { count: 1, busy: true },
  })
  return { ...made, ...lib, pending, run, turn, see, heard, main, left, part }
}

test('Every spinner is the mark at work: a hundred share one delay and one clock, and one out of sight or gone does nothing', async t => {
  const { active, finish, spinner, definition: spinnerDefinition, pending, run, turn, see, main, left } = await bench(t)
  const lights = el => [...el.firstChild.children].slice(0, 3).map(layer => layer.style.opacity).join()

  for (const count of [1, 20, 100]) {
    const all = Array.from({ length: count }, () => main.appendChild(spinner({ label: 'Working' })))
    assert.ok(all.every(el => el.firstChild.className === 'ui-spin ui-mark' && el.firstChild.children.length === 5 && el.getAttribute('role') === 'status'))
    assert.equal(new Set(all.map(el => el.querySelector('clipPath').id)).size, count, 'each has its own ring')
    // Work that has just begun shows nothing, and all of them wait on one timer.
    await turn()
    assert.deepEqual([left(), [...pending.values()].map(([, ms]) => ms), all.every(el => el.firstChild.hasAttribute('data-wait'))], [[0, 1, 0], [300], true])
    run(300)
    assert.ok(all.every(el => !el.firstChild.hasAttribute('data-wait')))
    assert.deepEqual(left(), [0, 1, count], count + ' marks are thin lines at work at once: no opening, no animation and one timer')
    run(207)
    run(207)
    assert.equal(new Set(all.map(lights)).size, 1, 'all show the same step')
    assert.equal(pending.size, 1)
    // Out of sight: it leaves the clock and stops hearing the page. The others go on.
    const before = lights(all[0])
    see(all[0].firstChild, false)
    run(207)
    assert.deepEqual([lights(all[0]), left()], [before, [0, count > 1 ? 1 : 0, count - 1]])
    see(all[0].firstChild, true)
    assert.deepEqual(left(), [0, 1, count])
    // Removed by force with the page around it, with no one to end it: the next step finds it gone.
    main.replaceChildren()
    run(207)
    assert.deepEqual(left(), [0, 0, 0], count + ' marks gone: nothing runs and nothing is held')
    // One that comes back into the page and into view works again.
    main.append(all[0])
    see(all[0].firstChild, true)
    assert.deepEqual(left(), [0, 1, 1])
    all[0].remove()
    run(207)
    assert.deepEqual(left(), [0, 0, 0])
  }

  // Work shorter than the delay: no mark was seen, so nothing stays and nothing is left.
  for (let i = 0; i < 50; i++) {
    const el = main.appendChild(spinner({ label: 'Working' }))
    el.dispose()
    el.remove()
  }
  await turn()
  assert.deepEqual([left(), main.childNodes.length], [[0, 0, 0], 0])

  // A spinner that stays gathers into the x, says when the icon stands, and then runs nothing.
  const { settle, finished } = await import('./ui/lib/mark.js')
  const stay = main.appendChild(spinner({ label: 'Publishing', size: 16 }))
  run(300)
  run(207)
  stay.update({ state: 'done' })
  await turn()
  assert.ok(active.size > 0 && pending.size === 0, 'it closes with animations, off the clock')
  let stands = false
  finished(stay).then(() => { stands = true })
  await turn()
  assert.equal(stands, false)
  finish()
  await turn()
  assert.deepEqual([stands, left()], [true, [0, 0, 0]])
  assert.deepEqual([...stay.firstChild.children].map(part => part.style.visibility + part.style.opacity), ['', '', '', '', ''], 'the pose of rest is no style')
  assert.equal(await Promise.race([finished(stay), settle(stay, 'done'), turn().then(() => 'late')]), undefined, 'at rest the promise is kept at once')
  stay.update({ state: 'working' })
  await turn()
  assert.deepEqual(left(), [0, 1, 1], 'it works again at once')
  // Disposed and removed while it works, after it was seen: it forms the icon where it stood, without its words.
  stay.dispose()
  stay.remove()
  await turn()
  const ghost = main.firstChild
  assert.deepEqual([main.childNodes.length, ghost.className, ghost.getAttribute('role'), ghost.getAttribute('aria-hidden'), ghost.hasAttribute('data-leaving'), ghost.textContent], [1, 'ui-spinner', null, 'true', true, ''])
  finish()
  await turn()
  finish()
  await turn()
  assert.deepEqual([main.childNodes.length, left()], [0, [0, 0, 0]])

  // On the server and without script: the still x, no pose and no second drawing.
  const { renderToString } = require('react-dom/server')
  const sent = renderToString(React.createElement(react(spinnerDefinition, React), { label: 'Working' }))
  assert.match(sent, /^<span class="ui-spinner" role="status"><span class="ui-spin ui-mark" aria-hidden="true">(<svg width="16" height="16" viewBox="-64 -64 128 128" aria-hidden="true">.*?<\/svg>){5}<\/span>/)
  assert.doesNotMatch(sent, /visibility|opacity|transform:|data-wait/)

  // The sign of a page or an area: 32 px in the middle of its space. A given size wins, and a sign in a line stays small.
  const Sign = react(spinnerDefinition, React), edge = props => renderToString(React.createElement(Sign, { label: 'Loading', ...props })).match(/^<span class="ui-spinner" role="status"( data-area="")?>.*?<svg width="(\d+)"/).slice(1, 3)
  assert.deepEqual([edge({ area: true }), edge({ area: true, size: 48 }), edge({}), edge({ size: 14 })], [[' data-area=""', '32'], [' data-area=""', '48'], [undefined, '16'], [undefined, '14']])
  const { readFileSync } = await import('node:fs')
  assert.match(readFileSync(new URL('./ui/lib/spinner.css', import.meta.url), 'utf8'), /\.ui-spinner\[data-area\] \{ display: flex; justify-content: center; flex-direction: column;[^}]*inline-size: 100%; block-size: 100%/)
})

test('A mark that was seen never leaves before the icon is formed, and what takes its place waits for the icon', async t => {
  const { active, finish, hide, of, pending, run, turn, see, main, left, part } = await bench(t)
  const slot = el => el.querySelector('.slot'), marks = el => el.querySelectorAll('.ui-spin').length
  const shown = async options => {
    const el = main.appendChild(part(options))
    await turn()
    run(300)
    return el
  }
  // The end of work in the middle of the light.
  let el = await shown()
  run(207)
  el.update({ busy: false })
  await turn()
  let ghost = slot(el).querySelector('.ui-spin'), result = slot(el).querySelector('.result')
  assert.deepEqual([ghost.className, ghost.hasAttribute('data-leaving'), ghost.previousSibling === result, result.hasAttribute('data-behind-mark'), slot(el).textContent, pending.size],
    ['ui-spin ui-mark', true, true, true, 'Save', 0], 'the result and its words are in the page at once; only the glyph waits behind the mark')
  assert.equal(Math.max(...[...active].map(animation => (animation.delay || 0) + animation.duration)), 400, 'the closing takes 400 ms')
  finish()
  await turn()
  assert.deepEqual([marks(el), result.hasAttribute('data-behind-mark'), [...active].map(animation => animation.duration)], [1, true, [timing.hold]], 'the icon stands for a moment, and the result still waits')
  finish()
  await turn()
  assert.deepEqual([marks(el), result.hasAttribute('data-behind-mark'), result.isConnected, [...active].map(animation => [animation.target, animation.duration, animation.frames.opacity])],
    [0, false, true, [[result, 120, [0, 1]]]], 'then the result takes the place with a short fade')
  finish()
  assert.deepEqual(left(), [0, 0, 0])

  // An end in the moment it appears goes straight on to the closing.
  el.update({ busy: true })
  await turn()
  run(300)
  assert.equal(active.size, 0, 'it appears as thin lines at work, with no opening')
  el.update({ busy: false })
  await turn()
  assert.deepEqual([marks(el), of('transform').filter(animation => animation.frames.transform[1] === 'rotate(90deg)').length], [1, 3])
  // Busy again while the icon forms: the new mark takes the place at once. Then the end, twice.
  el.update({ busy: true })
  await turn()
  assert.deepEqual([marks(el), slot(el).firstChild.hasAttribute('data-wait'), !!slot(el).querySelector('.result')], [1, true, false])
  el.update({ busy: false })
  el.update({ busy: false })
  await turn()
  assert.deepEqual([marks(el), left()], [0, [0, 0, 0]], 'the second work was never seen')

  // A failure shows at once: nothing was completed, so no icon.
  el.update({ busy: true })
  await turn()
  run(300)
  el.update({ busy: false, failed: true })
  await turn()
  assert.deepEqual([marks(el), !!slot(el).querySelector('.result'), left()], [0, true, [0, 0, 0]])
  el.dispose()
  el.remove()

  // Removed by force while the icon forms.
  el = await shown()
  el.update({ busy: false })
  await turn()
  ghost = slot(el).querySelector('.ui-spin')
  el.remove()
  see(ghost, false)
  await turn()
  assert.deepEqual([ghost.isConnected, left()], [false, [0, 0, 0]])
  el.dispose()

  // A hidden page: nothing can be seen, so the mark leaves at once.
  el = await shown()
  hide(true)
  el.update({ busy: false })
  await turn()
  assert.deepEqual([marks(el), left()], [0, [0, 0, 0]])
  hide(false)
  // Hidden while the icon forms: the promise is kept and the mark leaves.
  el.update({ busy: true })
  await turn()
  run(300)
  el.update({ busy: false })
  await turn()
  assert.equal(marks(el), 1)
  hide(true)
  await turn()
  assert.deepEqual([marks(el), left()], [0, [0, 0, 0]])
  hide(false)
  el.dispose()
  el.remove()

  // A hundred at once.
  el = await shown({ count: 100 })
  assert.deepEqual([marks(el), left()], [100, [0, 1, 100]])
  el.update({ count: 100, busy: false })
  await turn()
  assert.deepEqual([marks(el), el.querySelectorAll('[data-behind-mark]').length, pending.size], [100, 100, 0])
  finish()
  await turn()
  assert.equal(pending.size, 0, 'the moment of standing needs no timer')
  finish()
  await turn()
  assert.deepEqual([marks(el), el.querySelectorAll('[data-behind-mark]').length, el.querySelectorAll('.result').length, left()], [0, 0, 100, [100, 0, 0]])
  finish()
  assert.deepEqual(left(), [0, 0, 0])
  // The whole part leaves with its marks: nothing stays.
  el.update({ count: 100, busy: true })
  await turn()
  run(300)
  el.dispose()
  el.remove()
  await turn()
  assert.deepEqual([main.childNodes.length, left()], [0, [0, 0, 0]])

  // Content that arrives is seen and answers in the same turn: the mark forms the icon over it, out of the flow, where it stood.
  const { dom } = await import('./ui/lib/core.js'), { spin } = await import('./ui/lib/spinner.js')
  const page = dom({ view: (p, h) => h('section', null, p.busy ? spin(h, 24) : h('div', { className: 'content' }, h('button', { type: 'button' }, 'Open'))), defaults: { busy: true } })
  el = main.appendChild(page())
  await turn()
  run(300)
  // The page has no layout here: the mark stood at 40, 60 and the new content pushes it to 40, 200.
  const sign = el.querySelector('.ui-spin')
  let asked = 0
  sign.getBoundingClientRect = () => ({ left: 40, top: asked++ ? 200 : 60, width: 24, height: 24 })
  Object.defineProperties(sign, { offsetWidth: { value: 24 }, offsetHeight: { value: 24 } })
  el.update({ busy: false })
  await turn()
  const content = el.querySelector('.content'), press = content.firstChild
  let clicks = 0
  press.onclick = () => clicks++
  press.focus()
  press.click()
  run(0) // the page's own turn after a focus, not a timer of the library
  assert.deepEqual([content.hasAttribute('data-behind-mark'), el.querySelectorAll('[data-behind-mark]').length, clicks, marks(el), document.activeElement === press], [false, 0, 1, 1, true],
    'what arrived is in the page, unhidden, and takes a click in the first turn')
  ghost = el.querySelector('.ui-spin')
  assert.deepEqual([ghost.getAttribute('data-leaving'), ghost.getAttribute('aria-hidden'), ghost.style.width, ghost.style.height, ghost.style.translate], ['over', 'true', '24px', '24px', '0px -140px'],
    'the mark is out of the flow, of its own size, and back where it stood')
  const sheet = (await import('node:fs')).readFileSync(new URL('./ui/lib/mark.css', import.meta.url), 'utf8')
  assert.match(sheet, /\[data-leaving="over"\] \{ position: absolute !important;[^}]*pointer-events: none !important/)
  finish()
  await turn()
  assert.deepEqual([marks(el), [...active].map(animation => animation.duration)], [1, [timing.hold]], 'the icon stands for a moment over the content')
  finish()
  await turn()
  assert.deepEqual([marks(el), content.isConnected, document.activeElement === press, left()], [0, true, true, [0, 0, 0]], 'then nothing of the mark is left, and the content gets no fade')
  // One sign replaced by another in the same part, in the same turn: it goes on, with no second delay and no closing.
  const steps = dom({ view: (p, h) => h('section', null, p.step > 1 ? h('p', null, 'Ready') : h('div', { key: 'step' + p.step, className: 'step' + p.step }, spin(h, 24))), defaults: { step: 0 } })
  const flow = main.appendChild(steps())
  await turn()
  run(300)
  const idle = left()
  flow.update({ step: 1 })
  await turn()
  assert.deepEqual([flow.querySelectorAll('.step1 .ui-spin:not([data-wait])').length], [1], 'the second sign is seen in the same turn')
  assert.deepEqual([marks(flow), flow.querySelectorAll('[data-wait], [data-leaving]').length, left()], [1, 0, idle], 'one sign, at work, and nothing waits for a delay')
  flow.update({ step: 2 })
  await turn()
  assert.deepEqual([flow.querySelector('.step1').getAttribute('data-leaving'), flow.querySelector('p').textContent], ['over', 'Ready'], 'the part around the sign leaves with it, over what arrived')
  finish()
  await turn()
  finish()
  await turn()
  flow.dispose()
  flow.remove()
  assert.deepEqual([marks(flow), left()], [0, [0, 0, 0]])
  // A failure shows such content at once.
  el.update({ busy: true })
  await turn()
  run(300)
  el.dataset.state = 'error'
  el.update({ busy: false })
  await turn()
  assert.deepEqual([el.querySelector('.content').hasAttribute('data-behind-mark'), marks(el), left()], [false, 0, [0, 0, 0]])
})

test('With reduced motion the mark that leaves only fades into the icon', async t => {
  const { active, finish, run, turn, main, left, part } = await bench(t, true)
  const el = main.appendChild(part())
  await turn()
  run(300)
  el.update({ busy: false })
  await turn()
  assert.deepEqual([el.querySelectorAll('.ui-spin').length, [...active].map(animation => Object.keys(animation.frames).join())], [1, ['opacity']])
  finish()
  finish()
  await turn()
  finish()
  await turn()
  finish()
  assert.deepEqual([el.querySelectorAll('.ui-spin').length, left()], [0, [0, 0, 0]])
  // Over content that arrived nothing plays: the mark is gone at once.
  const { dom } = await import('./ui/lib/core.js'), { spin } = await import('./ui/lib/spinner.js')
  const page = main.appendChild(dom({ view: (p, h) => h('section', null, p.busy ? spin(h, 24) : h('p', null, 'Ready')), defaults: { busy: true } })())
  await turn()
  run(300)
  page.update({ busy: false })
  await turn()
  assert.deepEqual([page.querySelectorAll('.ui-spin').length, page.textContent, left()], [0, 'Ready', [0, 0, 0]])
})

test('In React the spinner ends the same way: a button keeps its mark until the icon stands, in StrictMode too', async t => {
  const { active, finish, run, turn, main, left, spin, definition: spinnerDefinition } = await bench(t)
  const { createRoot } = require('react-dom/client')
  const Spinner = react(spinnerDefinition, React), h = React.createElement
  const host = main.appendChild(document.createElement('div')), root = createRoot(host)
  const render = (busy, plain) => React.act(async () => root.render(h(React.StrictMode, null,
    h('button', { type: 'button' }, busy ? spin(h, 14) : h('i', { className: 'result' }), 'Save'),
    plain ? null : h('p', null, busy ? h(Spinner, { label: 'Publishing' }) : 'Published'))))
  await render(true)
  await turn()
  assert.deepEqual([host.querySelectorAll('.ui-spin[data-wait]').length, left()], [2, [0, 1, 0]], 'StrictMode mounts twice; one mark each, one delay')
  run(300)
  assert.deepEqual(left(), [0, 1, 2])
  await render(false)
  await turn()
  const button = host.querySelector('button'), words = host.querySelector('p')
  assert.deepEqual([button.querySelectorAll('.ui-spin[data-leaving]').length, button.querySelector('.result').hasAttribute('data-behind-mark'), button.textContent, words.textContent, words.querySelectorAll('.ui-spinner[data-leaving] .ui-spin').length, words.querySelector('[role=status]')],
    [1, true, 'Save', 'Published', 1, null])
  finish()
  await turn()
  finish()
  await turn()
  finish()
  assert.deepEqual([host.querySelectorAll('.ui-spin').length, host.querySelectorAll('[data-behind-mark]').length, left()], [0, 0, [0, 0, 0]])
  // The tree is taken away while the icon forms: React does not trip over the mark that it did not put there.
  await render(true)
  await turn()
  run(300)
  await render(false, true)
  await turn()
  assert.equal(host.querySelectorAll('.ui-spin').length, 1)
  await React.act(async () => root.unmount())
  host.remove()
  finish()
  await turn()
  assert.deepEqual([main.childNodes.length, left(), active.size], [0, [0, 0, 0], 0])
})

test('The app icon is one drawing in three palettes, equal to its files', async () => {
  const { readFileSync } = await import('node:fs')
  const { appIcon } = await import('./ui/lib/mark.js')
  const folder = new URL('../assets/mark/', import.meta.url), fills = {}
  for (const app of ['remixxx', 'model', 'studio']) {
    const { name, svg } = appIcon(app)
    assert.equal(svg, readFileSync(new URL(name, folder), 'utf8'), name)
    fills[app] = [...svg.matchAll(/(?:fill|stroke)="(#[^"]+)"/g)].map(m => m[1]).join(' ')
  }
  assert.deepEqual(fills, { remixxx: '#fff #000 #111014 #fff #ff2056', model: '#111014 #fff #fff9f3 #111014 #ff2056', studio: '#ff2056 #fff #111014 #ff2056 #fff9f3' }, 'ground, edge, arms, ring, dot')
  assert.deepEqual([appIcon().name, appIcon('model').name, appIcon('studio').name, appIcon('other').name], ['Mark.svg', 'Mark-model.svg', 'Mark-studio.svg', 'Mark.svg'])
  const script = readFileSync(new URL('make-icons.sh', folder), 'utf8')
  assert.match(script, /model\|studio\) mark="\$source_dir\/Mark-\$2\.svg"/, 'the script takes the palette')
  assert.equal(readFileSync(new URL('./ui/favicon.svg', import.meta.url), 'utf8').includes('fill="#fff"/>'), true, 'the favicon of the library follows Remixxx, on white')
})

test('The calligraphic alternative is one drawing for every tone and shape, equal to its files, and never moves', async t => {
  const { active } = setup(t)
  const { readdirSync, readFileSync } = await import('node:fs')
  const { calligraphic } = await import('./ui/lib/mark.js')
  const folder = new URL('../assets/mark/calligraphic/', import.meta.url), seen = new Set()
  const all = [['ink', 'none'], ['ivory', 'none'], ['rose', 'none']]
  for (const tone of ['ink', 'ivory', 'rose', 'mono']) for (const shape of ['rounded', 'square', 'circle', 'maskable']) all.push([tone, shape])
  for (const [tone, shape] of all) for (const small of [false, true]) {
    const { name, svg } = calligraphic({ tone, shape, small })
    assert.equal(svg, readFileSync(new URL(name, folder), 'utf8'), name)
    seen.add(name)
  }
  assert.deepEqual(readdirSync(folder).sort(), [...seen].sort(), 'every file is drawn, and nothing else is there')
  assert.equal(calligraphic().name, 'ink-rounded.svg')

  const el = mark({ art: 'calligraphic', tone: 'rose', shape: 'circle', size: 64, state: 'working', label: 'Remixxx' })
  assert.deepEqual([el.children.length, el.dataset.art, el.getAttribute('role'), el.querySelector('rect').getAttribute('fill'), el.querySelector('rect').getAttribute('rx'), el.querySelector('circle').getAttribute('fill'), active.size],
    [1, 'calligraphic', 'img', '#ff2056', '64', '#fff9f3', 0])
  el.update({ art: 'calligraphic', tone: 'current', shape: 'none', size: 16 })
  await Promise.resolve()
  assert.deepEqual([el.querySelector('rect'), el.querySelector('g').getAttribute('fill'), el.querySelector('circle').getAttribute('r'), el.querySelector('circle').getAttribute('fill'), active.size],
    [null, 'currentColor', '11.5', '#ff2056', 0])
  el.dispose()
  // The mark itself is unchanged by the option: without it, the five drawings.
  assert.equal(mark({ size: 16 }).children.length, 5)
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
