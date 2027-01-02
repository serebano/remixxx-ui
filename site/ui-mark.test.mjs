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
  return { active, finish, hide }
}

test('Mark rests without motion, keeps one shape at every size and only speaks a supplied label', async t => {
  const { active } = setup(t)
  const el = mark()
  const layer = el.firstChild
  assert.equal(el.getAttribute('aria-hidden'), 'true')
  assert.equal(el.tabIndex, -1)
  assert.equal(el.dataset.state, 'rest')
  assert.equal(el.querySelectorAll('path').length, 3)
  assert.equal(layer.getAttribute('width'), '32')
  const shape = layer.firstChild.getAttribute('d')
  assert.equal(layer.firstChild.getAttribute('fill'), 'currentColor')
  el.update({ label: '  Saving  ', size: 16 })
  await Promise.resolve()
  assert.equal(el.firstChild, layer)
  assert.equal(layer.getAttribute('width'), '16')
  assert.equal(layer.firstChild.getAttribute('d'), shape, 'one shape at every size')
  assert.equal(el.querySelector('circle').getAttribute('r'), '13.5')
  assert.equal(el.getAttribute('role'), 'img')
  assert.equal(el.getAttribute('aria-label'), 'Saving')
  assert.equal(active.size, 0)
  el.dispose()
})

test('A stop during opening preserves the turn, then joins and lands just once', async t => {
  const { active, finish, hide } = setup(t)
  const el = mark({ state: 'working' })
  const opening = [...active]
  assert.deepEqual(opening.slice(1).map(a => [a.duration, a.delay, a.frames.transform[1]]),
    [[700, 0, 'rotate(90deg)'], [700, 80, 'rotate(60deg)'], [700, 160, 'rotate(30deg)']])
  hide(true)
  assert.ok(opening.every(a => a.playState === 'paused'))
  el.update({ state: 'done', label: 'Saved' })
  await Promise.resolve()
  assert.deepEqual([...active], opening)
  hide(false)
  finish()
  assert.equal(el.lastChild.style.opacity, '0')
  assert.deepEqual([...active].map(a => a.frames.transform), [
    ['rotate(30deg)', 'rotate(90deg)'], ['rotate(60deg)', 'rotate(90deg)'],
  ])
  finish()
  assert.equal(active.size, 1)
  assert.equal([...active][0].target, el.lastChild)
  assert.deepEqual([...active][0].frames.opacity, [0, 1])
  finish()
  assert.equal(active.size, 0)
  assert.equal(el.lastChild.style.opacity, '')
  el.update({ state: 'done', size: 48 })
  await Promise.resolve()
  assert.equal(active.size, 0)
  el.dispose()
})

test('Working alone repeats, skips the open wait on stop and cancels on disposal', async t => {
  const { active, finish, hide } = setup(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const el = mark({ size: 18, state: 'working' })
  finish()
  hide(true)
  t.mock.timers.tick(10000)
  assert.ok([...active].every(a => a.playState === 'finished'))
  hide(false)
  t.mock.timers.tick(5000)
  assert.equal(active.size, 2)
  finish()
  assert.equal(active.size, 3)
  assert.ok([...active].every(a => a.target !== el.lastChild))
  finish()
  el.update({ state: 'rest' })
  await Promise.resolve()
  assert.equal(active.size, 2)
  finish()
  finish()
  assert.equal(active.size, 0)
  el.update({ state: 'working' })
  await Promise.resolve()
  finish()
  el.dispose()
  t.mock.timers.tick(10000)
  assert.equal(active.size, 0)
})

test('Intro and done play once without a timer, including when mounted hidden', t => {
  const { active, finish, hide } = setup(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const state of ['intro', 'done']) {
    hide(true)
    const el = mark({ state })
    assert.ok([...active].every(a => a.playState === 'paused'))
    hide(false)
    if (state === 'intro') finish()
    assert.deepEqual([...active].map(a => [a.duration, a.delay]), [[700, 0], [700, 80]])
    finish()
    finish()
    t.mock.timers.tick(60000)
    assert.equal(active.size, 0)
    el.dispose()
  }
})

test('Reduced intro and done use only fades and settle without another turn', t => {
  const { active, finish } = setup(t, true)
  for (const state of ['intro', 'done']) {
    const el = mark({ state })
    for (let n = state === 'intro' ? 3 : 2; n; n--) {
      assert.ok([...active].every(a => a.frames.opacity && !a.frames.transform))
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
  assert.equal(initial.length, 4)
  await render('working')
  assert.deepEqual([...active], initial)
  assert.equal(ref.current.dataset.state, 'working')
  finish()
  await render('done')
  finish()
  await render('working')
  assert.equal(active.size, 1)
  finish()
  assert.equal(active.size, 4)
  await React.act(async () => root.unmount())
  assert.equal(active.size, 0)
})
