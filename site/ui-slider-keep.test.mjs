// A stored value off a step is shown as it is and stays until the person moves it: node --test site/ui-slider-keep.test.mjs
// jsdom rounds the value of a range input to its step, as the engines do. Real keys and a drag are checked in a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 0))

let lib, w, doc, React, act, createRoot, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-slider-keep-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), MutationObserver: w.MutationObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w), IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react'); act = React.act; createRoot = need('react-dom/client').createRoot
  lib = {}
  for (const name of ['slider', 'range-slider', 'react-dialogs']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const inForm = view => { const form = doc.createElement('form'); form.append(view); doc.querySelector('main').replaceChildren(form); return form }
const inputs = view => [...view.querySelectorAll('input')]
const state = view => inputs(view).map(input => [input.value, input.getAttribute('aria-valuetext')])
const sent = form => [...new w.FormData(form)].map(pair => pair.join('='))
const press = (input, key) => { const event = new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }); input.dispatchEvent(event); return event.defaultPrevented }
const drag = (input, value) => { input.value = String(value); input.dispatchEvent(new w.Event('input', { bubbles: true })) }
const words = view => view.querySelector('.ui-slider-value').textContent

test('a value off a step is shown, said and sent as it is, and nothing is written until it moves', { skip }, async () => {
  const seen = [], view = lib.slider.slider({ label: 'A', name: 'a', value: 12, max: 40, step: 5, onChange: v => seen.push(v) }), form = inForm(view)
  assert.deepEqual([state(view), words(view), sent(form)], [[['12', '12']], '12', ['a=12']])
  const input = inputs(view)[0]
  input.focus(); press(input, 'Tab'); input.blur()
  view.update({ label: 'B' }); await tick()
  view.update({ value: 17 }); await tick()
  assert.deepEqual([state(view), words(view), sent(form), seen], [[['17', '17']], '17', ['a=17'], []])
})

test('a key from a value off a step goes to the next step that way; Home and End reach the ends', { skip }, async () => {
  for (const [key, to] of [['ArrowRight', 15], ['ArrowUp', 15], ['ArrowLeft', 10], ['ArrowDown', 10], ['PageUp', 15], ['PageDown', 10], ['Home', 0], ['End', 40]]) {
    const seen = [], view = lib.slider.slider({ label: 'A', defaultValue: 12, max: 40, step: 5, onChange: v => seen.push(v) })
    inForm(view)
    assert.equal(press(inputs(view)[0], key), true, key); await tick()
    assert.deepEqual([seen, inputs(view)[0].value, words(view), inputs(view)[0].step], [[to], String(to), String(to), '5'], key)
  }
})

test('a drag from a value off a step lands on a step', { skip }, async () => {
  const seen = [], view = lib.slider.slider({ label: 'A', defaultValue: 12, max: 40, step: 5, onChange: v => seen.push(v) })
  inForm(view)
  drag(inputs(view)[0], 23.4); await tick()
  assert.deepEqual([seen, inputs(view)[0].value], [[25], '25'])
})

test('max off the steps is shown and can be reached', { skip }, async () => {
  const seen = [], view = lib.slider.slider({ label: 'A', value: 10, max: 10, step: 3, onChange: v => seen.push(v) })
  inForm(view)
  assert.deepEqual([state(view), seen], [[['10', '10']], []])
  view.update({ value: 9 }); await tick()
  assert.equal(press(inputs(view)[0], 'ArrowRight'), true)
  drag(inputs(view)[0], 9.8)
  assert.deepEqual(seen, [10, 10])
})

test('step any shows the value it is given', { skip }, () => {
  const view = lib.slider.slider({ label: 'A', value: 2.37, max: 10, step: 'any' })
  inForm(view)
  assert.deepEqual([state(view), words(view)], [[['2.37', '2.37']], '2.37'])
})

test('range: only the thumb that moves changes, also off a step and where the thumbs meet', { skip }, async () => {
  const seen = [], view = lib['range-slider'].rangeSlider({ label: 'R', labels: ['L', 'H'], name: ['l', 'h'], defaultValue: [12, 33], max: 40, step: 5, onChange: v => seen.push(v) }), form = inForm(view)
  assert.deepEqual([words(view), sent(form), seen], ['12 – 33', ['l=12', 'h=33'], []])
  const [low, high] = inputs(view)
  press(high, 'ArrowRight'); await tick()
  assert.deepEqual([seen.at(-1), low.value, high.value], [[12, 35], '12', '35'])
  press(low, 'ArrowLeft'); await tick()
  assert.deepEqual(seen.at(-1), [10, 35])
  view.update({ value: [12, 33] }); await tick()
  drag(high, 3); await tick()
  assert.deepEqual([seen.at(-1), words(view)], [[12, 12], '12 – 33'], 'the host owns the value: it is reported and not taken')
})

test('on a step nothing is new: the step stays on the input and the keys are those of the engine', { skip }, () => {
  const view = lib.slider.slider({ label: 'A', value: 10, max: 40, step: 5 })
  inForm(view)
  assert.equal(inputs(view)[0].step, '5')
  assert.equal(press(inputs(view)[0], 'ArrowRight'), false)
})

test('React: the same value, and no callback from mounting or rendering again', { skip }, async () => {
  const seen = [], host = doc.createElement('main'), root = createRoot(host), { Slider, RangeSlider } = lib['react-dialogs'], h = React.createElement
  doc.body.append(host)
  const show = async (value, step = 5) => act(async () => root.render(h('form', null, h(Slider, { label: 'A', name: 'a', value, max: 40, step, onChange: v => seen.push(v) }), h(RangeSlider, { label: 'R', labels: ['L', 'H'], defaultValue: [12, 33], max: 40, step: 5, onChange: v => seen.push(v) }))))
  const read = () => inputs(host).map(input => input.value)
  await show(10); assert.deepEqual(read(), ['10', '12', '33'])
  await show(12); assert.deepEqual([read(), words(host)], [['12', '12', '33'], '12'])
  await show(20); assert.deepEqual(read(), ['20', '12', '33'])
  await show(2.37, 'any'); assert.deepEqual(read(), ['2.37', '12', '33'])
  assert.deepEqual(seen, [])
  await act(async () => { press(inputs(host)[2], 'ArrowLeft') })
  assert.deepEqual([seen, read().slice(1)], [[[12, 30]], ['12', '30']])
  await act(async () => root.unmount())
})

test('a small move without a pointer is never rounded away or turned round', { skip }, async () => {
  for (const [options, raw, to] of [[{ value: 30, max: 100, step: 30 }, 35, 60], [{ value: 3, max: 10, step: 3 }, 3.5, 6], [{ value: 12, max: 40, step: 5 }, 12.4, 15], [{ value: 12, max: 40, step: 5 }, 11.6, 10]]) {
    const seen = [], view = lib.slider.slider({ label: 'A', ...options, onChange: v => seen.push(v) })
    inForm(view)
    drag(inputs(view)[0], raw)
    assert.deepEqual(seen, [to], options.value + ' to ' + raw)
  }
  const seen = [], view = lib.slider.slider({ label: 'A', value: 12, max: 40, step: 5, onChange: v => seen.push(v) })
  inForm(view)
  inputs(view)[0].dispatchEvent(new w.Event('pointerdown', { bubbles: true }))
  drag(inputs(view)[0], 12.4)
  assert.deepEqual(seen, [10], 'a pointer lands on the nearest step')
})

test('the dust of a sum is the step, and a move leaves an end outside the track as it was given', { skip }, async () => {
  const view = lib.slider.slider({ label: 'A', value: .1 + .2, max: 1, step: .1 })
  assert.equal(words(view), '0.3')
  const seen = [], pair = lib['range-slider'].rangeSlider({ label: 'R', labels: ['L', 'H'], value: [12, 150], step: 1, onChange: v => seen.push(v) })
  inForm(pair)
  drag(inputs(pair)[0], 20)
  assert.deepEqual(seen, [[20, 150]])
})

test('the end nobody moved comes back as given, outside the track or reversed', { skip }, async () => {
  for (const [value, thumb, to, expected] of [[[12, 150], 0, 20, [20, 150]], [[-5, 40], 1, 60, [-5, 60]], [[30, 12], 1, 35, [30, 35]], [[30, 12], 0, 20, [20, 12]]]) {
    const seen = [], view = lib['range-slider'].rangeSlider({ label: 'R', labels: ['L', 'H'], value, onChange: v => seen.push(v) })
    inForm(view)
    drag(inputs(view)[thumb], to)
    assert.deepEqual(seen, [expected], value + ' thumb ' + thumb)
  }
  const seen = [], own = lib['range-slider'].rangeSlider({ label: 'R', labels: ['L', 'H'], defaultValue: [12, 150], onChange: v => seen.push(v) })
  inForm(own)
  drag(inputs(own)[0], 20); await tick()
  drag(inputs(own)[0], 30)
  assert.deepEqual(seen, [[20, 150], [30, 150]], 'also where the part keeps the value')
})

test('a small move as of a wheel or a screen reader goes a step, also upright', { skip }, () => {
  for (const [value, raw, to] of [[12, 12.4, 15], [12, 11.6, 10], [12, 14, 15], [12, 13, 15]]) {
    const seen = [], view = lib.slider.slider({ label: 'A', vertical: true, value, max: 40, step: 5, onChange: v => seen.push(v) })
    inForm(view)
    drag(inputs(view)[0], raw)
    assert.deepEqual(seen, [to], value + ' to ' + raw)
  }
})

test('many renders of a slider that keeps its own value leave it one number', { skip }, async () => {
  const seen = [], view = lib.slider.slider({ label: 'A', defaultValue: 12, max: 40, step: 5, onChange: v => seen.push(v) })
  inForm(view)
  for (let i = 0; i < 5000; i++) { view.update({ label: 'A' + i }); await null }
  await tick()
  assert.deepEqual([inputs(view)[0].value, words(view), seen], ['12', '12', []])
  press(inputs(view)[0], 'ArrowRight'); await tick()
  view.update({ label: 'B' }); await tick()
  assert.deepEqual([inputs(view)[0].value, seen], ['15', [15]])
})

// jsdom has no layout: a track of 220 with its thumb of 20 leaves a travel of 200.
const lay = input => { input.getBoundingClientRect = () => ({ x: 0, y: 0, width: 220, height: 20 }) }
const point = (input, type, x) => { const event = new w.MouseEvent(type, { clientX: x, clientY: 10, bubbles: true }); input.dispatchEvent(event) }

test('a press on the thumb writes nothing until the pointer has moved, also where the engine jumps to it', { skip }, async () => {
  for (const [more, start, near, far] of [[{ defaultValue: 12, max: 40, step: 5 }, 12, 11.77, 31], [{ defaultValue: 50, max: 100, step: 1 }, 50, 52, 90]]) {
    const seen = [], view = lib.slider.slider({ label: 'A', name: 'a', onChange: v => seen.push(v), ...more }), form = inForm(view), input = inputs(view)[0]
    lay(input)
    point(input, 'pointerdown', 60); drag(input, near); await tick()
    point(input, 'pointermove', 61); drag(input, near); await tick()
    point(input, 'pointerup', 61); await tick()
    assert.deepEqual([seen, input.value, sent(form), words(view)], [[], String(start), ['a=' + start], String(start)])
    // Moved, it follows the pointer.
    point(input, 'pointerdown', 60); point(input, 'pointermove', 66); drag(input, far); await tick()
    point(input, 'pointerup', 66)
    assert.equal(seen.length, 1)
    // A move without a pointer afterwards is not held back.
    drag(input, seen[0] - 6); await tick()
    assert.equal(seen.length, 2)
  }
})

test('a press on the track, away from the thumb, still jumps at once', { skip }, async () => {
  const seen = [], view = lib.slider.slider({ label: 'A', defaultValue: 12, max: 40, step: 5, onChange: v => seen.push(v) })
  inForm(view)
  const input = inputs(view)[0]
  lay(input); point(input, 'pointerdown', 170); drag(input, 31); await tick()
  assert.deepEqual([seen, input.value], [[30], '30'])
})

test('a press on a thumb of a range slider writes nothing, however far the engine jumps', { skip }, async () => {
  const seen = [], view = lib['range-slider'].rangeSlider({ label: 'A', labels: ['Low', 'High'], defaultValue: [12, 33], max: 40, step: 5, onChange: v => seen.push(v) })
  inForm(view)
  for (const [i, raw] of [[0, 9], [1, 37]]) {
    const input = inputs(view)[i]
    lay(input); point(input, 'pointerdown', 60); drag(input, raw); await tick(); point(input, 'pointerup', 60)
  }
  assert.deepEqual([seen, inputs(view).map(input => input.value)], [[], ['12', '33']])
})
