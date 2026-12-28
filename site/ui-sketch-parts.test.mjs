// The parts of a drawing dialog and the shade picker, without a browser: node --test site/ui-sketch-parts.test.mjs
// jsdom has no layout: the pointer gets a made box. Real layout, engines, colours and touch are checked in a browser.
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

let lib, w, doc, React, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-sketch-parts-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body class="rx2"></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { window: w, document: doc, ResizeObserver: w.ResizeObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal, MutationObserver: w.MutationObserver, getComputedStyle: w.getComputedStyle.bind(w), Event: w.Event, Node: w.Node, CSS: { supports: () => false }, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w) })
  React = need('react'); server = need('react-dom/server')
  lib = {}
  for (const name of ['shade-picker', 'slider', 'segment-bar', 'dialog', 'inputs', 'icons', 'react-shell', 'react-dialogs']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const put = el => doc.body.appendChild(el)
const all = (el, selector) => [...el.querySelectorAll(selector)]
const drawn = () => new Promise(done => queueMicrotask(done))
const key = (el, name, more) => el.dispatchEvent(new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))

test('shade picker: hex and back, and grey keeps the hue it was given', { skip }, () => {
  const { hexOf, hsvOf } = lib['shade-picker']
  assert.deepEqual([hexOf(0, 1, 1), hexOf(120, 1, 1), hexOf(240, 1, 1), hexOf(360, 1, 1), hexOf(0, 0, 0)], ['#FF0000', '#00FF00', '#0000FF', '#FF0000', '#000000'])
  for (const hex of ['#181818', '#2C68C7', '#FFFFFF', '#C9D41C']) assert.equal(hexOf(...hsvOf(hex)), hex)
})

test('shade picker: two named sliders that move by keys and report a colour', { skip }, async () => {
  const seen = [], view = put(lib['shade-picker'].shadePicker({ label: 'Text colour', defaultValue: '#f00', onChange: value => seen.push(value) }))
  const [area, hue] = all(view, '[role=slider]')
  assert.deepEqual([view.getAttribute('aria-label'), area.getAttribute('aria-label'), hue.getAttribute('aria-label'), area.getAttribute('aria-valuetext'), area.tabIndex, area.hasAttribute('data-autofocus')],
    ['Text colour', 'Color', 'Hue', 'Saturation 100%, brightness 100%', 0, true])
  key(area, 'ArrowLeft', { shiftKey: true })
  key(area, 'ArrowDown')
  assert.deepEqual(seen, ['#FF1919', '#FC1919'])
  key(area, 'Home')
  // White has no hue: the bar keeps the one it had, and moving it changes nothing that can be reported.
  key(area, 'ArrowUp', { shiftKey: true })
  key(hue, 'End')
  await drawn()
  assert.deepEqual([seen.at(-1), hue.getAttribute('aria-valuenow')], ['#FFFFFF', '360'])
  view.dispose(); view.remove()
})

test('shade picker: a press and a drag set the colour from the place, and a disabled one stays', { skip }, async () => {
  const seen = [], view = put(lib['shade-picker'].shadePicker({ defaultValue: '#FF0000', onChange: value => seen.push(value) }))
  const [area, hue] = all(view, '[role=slider]')
  for (const el of [area, hue]) el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100 })
  const pointer = (el, type, x, y) => {
    const event = new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true, cancelable: true, button: 0 })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    el.dispatchEvent(event)
  }
  pointer(area, 'pointerdown', 100, 0)
  pointer(area, 'pointermove', 400, 400) // past the corner: the corner
  pointer(area, 'pointerup', 400, 400)
  pointer(area, 'pointermove', 0, 0) // released: nothing follows
  assert.deepEqual(seen, ['#FF8080', '#000000'])
  view.update({ disabled: true })
  await drawn()
  pointer(area, 'pointerdown', 100, 0)
  key(hue, 'ArrowRight')
  assert.deepEqual([seen.length, area.tabIndex, area.getAttribute('aria-disabled')], [2, -1, 'true'])
  view.dispose(); view.remove()
})

test('shade picker: a host that owns the colour and keeps it has its way', { skip }, async () => {
  const view = put(lib['shade-picker'].shadePicker({ value: '#00FF00', onChange() {} }))
  const [area] = all(view, '[role=slider]')
  key(area, 'ArrowDown', { shiftKey: true })
  await drawn()
  assert.equal(area.getAttribute('aria-valuetext'), 'Saturation 100%, brightness 100%')
  view.dispose(); view.remove()
})

test('vertical slider: the same native input, upright, without the words of a track', { skip }, async () => {
  const view = put(lib.slider.slider({ label: 'Stroke width', vertical: true, min: 1, max: 24, defaultValue: 4, readout: false, marks: ['1', '24'] }))
  const input = view.querySelector('input')
  assert.deepEqual([view.dataset.vertical, input.type, input.value, input.getAttribute('aria-orientation'), view.querySelector('.ui-slider-marks')], ['', 'range', '4', 'vertical', null])
  view.update({ vertical: false })
  await drawn()
  assert.deepEqual(['vertical' in view.dataset, input.hasAttribute('aria-orientation'), !!view.querySelector('.ui-slider-marks')], [false, false, true])
  view.dispose(); view.remove()
})

test('tool pill: a radio group of icons with the drawings of pen, shapes and eraser', { skip }, () => {
  for (const name of ['penStroke', 'shapes', 'eraser']) assert.match(lib.icons.iconPath(name), /^M/)
  const view = put(lib['segment-bar'].segmentBar({ label: 'Tool', pill: true, value: 'pen', items: ['penStroke', 'eraser'].map(glyph => ({ value: glyph === 'eraser' ? 'eraser' : 'pen', label: glyph, glyph, only: true })) }))
  assert.deepEqual([view.getAttribute('role'), view.dataset.pill, all(view, '[role=radio]').map(el => el.getAttribute('aria-checked'))], ['radiogroup', '', ['true', 'false']])
  view.dispose(); view.remove()
})

test('bare dialog: the title names it and is not seen, and there is no footer', { skip }, () => {
  const view = lib.dialog.dialog({ title: 'Sketch editor', surface: 'bare', open: false, content: 'x' })
  const title = view.querySelector('.ui-dialog-title')
  assert.deepEqual([view.dataset.surface, view.getAttribute('aria-labelledby'), title.textContent, title.hasAttribute('data-spoken'), view.querySelector('.ui-dialog-foot'), !!view.querySelector('.ui-dialog-close')],
    ['bare', title.id, 'Sketch editor', true, null, true])
  view.dispose()
})

test('colour picker: compact swatches with a wheel that is chosen for a colour no mark shows', { skip }, () => {
  const seen = [], view = put(lib.inputs.colorPicker({ label: 'Colour', value: '#FFFFFF', swatches: ['#FFFFFF', '#6B7280'], swatchesOnly: true, compact: true, custom: 'Custom colour', onChange: value => seen.push(value) }))
  const [wheel, white, grey] = view.querySelector('.ri-swatches').children
  assert.deepEqual([view.dataset.compact, wheel.type, wheel.getAttribute('aria-label'), white.getAttribute('aria-pressed'), wheel.hasAttribute('data-on'), wheel.hasAttribute('aria-pressed')], ['', 'color', 'Custom colour', 'true', false, false])
  wheel.value = '#123456'
  wheel.oninput()
  assert.deepEqual([seen, wheel.hasAttribute('data-on'), white.getAttribute('aria-pressed')], [['#123456'], true, 'false'])
  grey.click()
  assert.deepEqual([seen.at(-1), wheel.hasAttribute('data-on'), grey.getAttribute('aria-pressed')], ['#6B7280', false, 'true'])
  // Without the two words the picker is as it was.
  const plain = lib.inputs.colorPicker({ label: 'Colour', swatches: ['#FFFFFF'], swatchesOnly: true })
  assert.deepEqual([plain.dataset.compact, plain.querySelector('input')], [undefined, null])
  view.remove()
})

test('React: the new forms render the markup of the DOM forms on the server', { skip }, () => {
  const h = React.createElement, html = (C, props) => server.renderToStaticMarkup(h(C, props))
  assert.match(html(lib['react-shell'].ShadePicker, { label: 'Text colour', value: '#181818' }), /class="ui-shade"[^]*aria-label="Color"[^]*aria-label="Hue"/)
  assert.match(html(lib['react-shell'].SegmentBar, { label: 'Tool', pill: true, value: 'a', items: [{ value: 'a', label: 'A' }] }), /data-pill="/)
  assert.match(html(lib['react-dialogs'].Slider, { label: 'Width', vertical: true, value: 4 }), /data-vertical=""[^]*aria-orientation="vertical"/)
})

test('shade picker: a host that hands the colour back late keeps the hue on grey and black, in DOM and React', { skip }, async () => {
  const { shadePicker } = lib['shade-picker'], { ShadePicker } = lib['react-shell']
  const { createRoot } = createRequire(join(temp, 'package.json'))('react-dom/client')
  const forms = {
    dom(props) {
      const view = put(shadePicker(props))
      return { el: view, give: async value => { view.update({ ...props, value }); await drawn() }, gone: () => { view.dispose(); view.remove() } }
    },
    react(props) {
      const host = put(doc.createElement('div')), root = createRoot(host)
      const give = async value => { await React.act(async () => root.render(React.createElement(ShadePicker, { ...props, value }))) }
      return { el: host, give, gone: () => { React.act(() => root.unmount()); host.remove() } }
    },
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  for (const [form, make] of Object.entries(forms)) {
    const seen = [], view = make({ value: '#2C68C7', onChange: value => seen.push(value) })
    await view.give('#2C68C7')
    const [area, hue] = all(view.el, '[role=slider]')
    const press = async name => { await React.act(async () => { key(area, name); await drawn() }) }
    await press('Home') // grey, and the host hands it back
    await view.give(seen.at(-1))
    await press('End')
    assert.equal(seen.at(-1), '#004DC7', form + ' grey')
    await view.give(seen.at(-1))
    // Black, from a host that never heard of this picker's input, keeps hue and strength too.
    await view.give('#000000')
    assert.deepEqual([area.getAttribute('aria-valuenow'), hue.getAttribute('aria-valuenow')], ['100', '217'], form + ' black')
    // A new colour of the host still wins.
    await view.give('#00FF00')
    assert.equal(hue.getAttribute('aria-valuenow'), '120', form + ' new colour')
    // After it, grey and black of the host keep its hue, not that of the input before.
    for (const none of ['#808080', '#000000']) {
      await view.give(none)
      assert.equal(hue.getAttribute('aria-valuenow'), '120', form + ' ' + none)
    }
    // Echoes that come late and one by one do not end the memory: the last input's hue stays.
    await view.give('#2C68C7')
    const before = seen.length
    await press('ArrowLeft'); await press('Home')
    for (const late of seen.slice(before)) await view.give(late)
    assert.equal(hue.getAttribute('aria-valuenow'), '217', form + ' late echoes')
    view.gone()
  }
  delete globalThis.IS_REACT_ACT_ENVIRONMENT
})

test('compact swatches: a focused chosen mark has a rule of its own for both rings, in DOM and React', { skip }, () => {
  const { readFileSync } = createRequire(import.meta.url)('node:fs')
  const css = readFileSync(join(temp, 'lib', 'inputs.css'), 'utf8')
  const rules = [...css.matchAll(/^\s*([^{}\n]*:focus-visible[^{}\n]*)\{ outline(: 6px double|-color: Highlight)/gm)]
  assert.equal(rules.length, 2, 'plain and forced colours')
  const view = put(lib.inputs.colorPicker({ label: 'Colour', value: '#ffffff', compact: true, custom: 'Own colour', swatchesOnly: true, swatches: ['#ffffff', '#2c68c7'] }))
  const chosen = view.querySelector('[aria-pressed=true]')
  assert.ok(rules.some(rule => chosen.matches(rule[1].trim().replaceAll(':focus-visible', ''))))
  view.remove()
})
