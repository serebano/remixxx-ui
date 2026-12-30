// Sliders, avatars, brand marks and file drop, without a browser: node --test site/ui-four-parts.test.mjs
// The DOM is jsdom, found as in ui-status.test.mjs. jsdom has no layout, no drag and no file chooser: events are made by hand.
// Real layout, the engines, colours, real keys, touch and speech are checked in a browser before a release.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const sleep = ms => new Promise(done => setTimeout(done, ms))
const tick = () => sleep(0)
const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const SHEETS = ['slider.css', 'range-slider.css', 'avatar.css', 'file-drop.css']

let lib, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-four-parts-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w),
    MutationObserver: w.MutationObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w), IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['index', 'slider', 'range-slider', 'avatar', 'brand-mark', 'file-drop', 'form-field', 'react-shell', 'react-dialogs']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
const $ = (el, selector) => el.querySelector(selector)
const $$ = (el, selector) => [...el.querySelectorAll(selector)]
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
/** Moves a range input as the user does. */
function move(input, value) {
  input.value = String(value)
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
}
const inForm = view => { const form = root().appendChild(doc.createElement('form')); form.append(view); made.push(view); return form }
const file = (name, type, size = 4) => new w.File(['x'.repeat(size)], name, { type })
/** A drag event with files, as jsdom has no DragEvent. */
function drag(el, type, files, data = { types: ['Files'], files, dropEffect: '' }) {
  const event = new w.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'dataTransfer', { value: data })
  el.dispatchEvent(event)
  return event
}

test('slider: a native range input with its value in words, which moves by itself and reports', { skip }, async () => {
  const seen = []
  const view = put(lib.slider.slider({ id: 'budget', label: 'Page budget', defaultValue: 200, min: 20, max: 500, step: 10, name: 'pages', format: value => value + ' pages', marks: ['20', '500'], onChange: value => seen.push(value) }))
  const [input, output, marks] = view.children
  assert.deepEqual([view.className, input.type, input.id, input.name, input.min, input.max, input.step, input.value, input.getAttribute('aria-label'), input.getAttribute('aria-valuetext')],
    ['ui-slider', 'range', 'budget', 'pages', '20', '500', '10', '200', 'Page budget', '200 pages'])
  assert.deepEqual([output.className, output.getAttribute('aria-hidden'), output.textContent, marks.getAttribute('aria-hidden'), marks.textContent], ['ui-slider-value', 'true', '200 pages', 'true', '20500'])
  move(input, 320)
  await tick()
  assert.deepEqual([seen, input.value, output.textContent, input.getAttribute('aria-valuetext'), view.children[0]], [[320], '320', '320 pages', '320 pages', input])
  // A value of the host wins, and is not reported back.
  view.update({ value: 60, readout: false, disabled: true, invalid: true })
  await tick()
  assert.deepEqual([seen, input.value, $(view, '.ui-slider-value'), input.disabled, input.getAttribute('aria-invalid'), view.hasAttribute('data-disabled'), view.hasAttribute('data-invalid')], [[320], '60', null, true, 'true', true, true])
})

test('slider: the value of a form, and a reset brings the first value back and reports it', { skip }, async () => {
  const seen = []
  const view = lib.slider.slider({ label: 'Delay', defaultValue: 2, min: 1, max: 10, name: 'delay', onChange: value => seen.push(value) }), form = inForm(view), input = $(view, 'input')
  assert.deepEqual([input.defaultValue, new w.FormData(form).get('delay')], ['2', '2'])
  move(input, 7)
  await tick()
  assert.equal(new w.FormData(form).get('delay'), '7')
  form.reset()
  assert.equal(new w.FormData(form).get('delay'), '2')
  await sleep(5)
  assert.deepEqual([seen, input.value, $(view, '.ui-slider-value').textContent], [[7, 2], '2', '2'])
  // A reset that a listener cancels changes nothing.
  move(input, 5)
  form.addEventListener('reset', event => event.preventDefault())
  form.reset()
  await sleep(5)
  assert.deepEqual([seen, input.value], [[7, 2, 5], '5'])
  // After dispose the document is no longer listened to.
  view.dispose()
})

test('slider: the look with steps is the effort slider of ui.css, and a form field names and describes the input', { skip }, async () => {
  const steps = put(lib.slider.slider({ label: 'Care', look: 'steps', min: 0, max: 5, defaultValue: 1, format: value => ['Least', 'Low', 'Medium', 'High', 'Higher', 'Most'][value] }))
  const input = $(steps, 'input')
  assert.deepEqual([steps.dataset.look, input.className, input.style.getPropertyValue('--rp-at'), input.style.getPropertyValue('--rp-steps'), input.getAttribute('aria-valuetext')], ['steps', 'ui-slider-input rp-range', '0.2', '5', 'Low'])
  move(input, 5)
  await tick()
  assert.deepEqual([input.style.getPropertyValue('--rp-at'), $(steps, '.ui-slider-value').textContent], ['1', 'Most'])
  const field = put(lib['form-field'].formField({ label: 'Page budget', hint: 'About 5 minutes', control: () => lib.slider.slider({ value: 200, min: 20, max: 500 }) }))
  await tick()
  const range = $(field, 'input[type=range]'), label = $(field, 'label')
  assert.ok(range.id && label.htmlFor === range.id)
  assert.equal(doc.getElementById(range.getAttribute('aria-describedby')).textContent, 'About 5 minutes')
})

test('range slider: two named thumbs that stop at each other, two values in a form, and the one moved last on top', { skip }, async () => {
  const seen = []
  const view = lib['range-slider'].rangeSlider({ label: 'Awake', labels: ['Earliest hour', 'Latest hour'], defaultValue: [8, 22], min: 0, max: 24, name: 'hour', format: value => value + ':00', onChange: value => seen.push(value) })
  const form = inForm(view), [low, high, output] = view.children
  assert.deepEqual([view.className, view.getAttribute('role'), view.getAttribute('aria-label'), low.getAttribute('aria-label'), high.getAttribute('aria-label'), low.value, high.value, low.getAttribute('aria-valuetext'), output.textContent],
    ['ui-slider ui-range-slider', 'group', 'Awake', 'Earliest hour', 'Latest hour', '8', '22', '8:00', '8:00 – 22:00'])
  assert.deepEqual([view.style.getPropertyValue('--ui-range-from'), view.style.getPropertyValue('--ui-range-to'), new w.FormData(form).getAll('hour'), high.hasAttribute('data-top')], [String(8 / 24), String(22 / 24), ['8', '22'], true])
  move(low, 23)
  await tick()
  assert.deepEqual([seen, low.value, high.value, low.hasAttribute('data-top'), high.hasAttribute('data-top'), output.textContent], [[[22, 22]], '22', '22', true, false, '22:00 – 22:00'])
  move(high, 3)
  await tick()
  assert.deepEqual([seen.length, high.value], [1, '22'])
  move(high, 24)
  move(low, 24)
  await tick()
  // Both at the end: the lower one, which can still move, is on top.
  move(high, 24)
  await tick()
  assert.deepEqual([seen.at(-1), low.hasAttribute('data-top'), high.hasAttribute('data-top')], [[24, 24], true, false])
  form.reset()
  await sleep(5)
  assert.deepEqual([seen.at(-1), low.value, high.value, new w.FormData(form).getAll('hour')], [[8, 22], '8', '22', ['8', '22']])
  const named = put(lib['range-slider'].rangeSlider({ label: 'Price', labels: ['Lowest', 'Highest'], name: ['from', 'to'], formatRange: (from, to) => from + ' to ' + to }))
  assert.deepEqual([$$(named, 'input').map(input => input.name + '=' + input.value), $(named, '.ui-slider-value').textContent], [['from=0', 'to=100'], '0 to 100'])
})

test('avatar: initials, a colour that stays with its key, a picture that leaves when it fails, and a spoken name only when asked', { skip }, async () => {
  const { avatar, hueOf, initialsOf } = lib.avatar
  assert.deepEqual(['Mira Kovač', 'mira_k', ' ana maria de sousa ', 'é', '', undefined].map(initialsOf), ['MK', 'MI', 'AS', 'É', '', ''])
  assert.equal(hueOf('mira_k'), hueOf('mira_k'))
  assert.ok(new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(hueOf)).size > 4)
  for (const key of ['a', 'mira_k', 42]) assert.ok((hueOf(key) - 152 + 360) % 30 === 0, String(key))
  const plain = put(avatar({ name: 'Mira Kovač' }))
  assert.deepEqual([plain.outerHTML], ['<span class="r-avatar ui-avatar" aria-hidden="true">MK</span>'])
  const keyed = put(avatar({ name: 'Mira Kovač', colorKey: 'mira_k', size: 48, label: 'Mira Kovač', src: 'data:image/png;base64,AAAA', className: 'mine' }))
  const picture = $(keyed, 'img')
  assert.deepEqual([keyed.className, keyed.getAttribute('role'), keyed.getAttribute('aria-label'), keyed.hasAttribute('aria-hidden'), keyed.style.getPropertyValue('--ui-avatar'), keyed.style.getPropertyValue('--ui-avatar-hue'), keyed.hasAttribute('data-keyed'), keyed.hasAttribute('data-large')],
    ['r-avatar ui-avatar mine', 'img', 'Mira Kovač', false, '48px', String(hueOf('mira_k')), true, true])
  assert.deepEqual([picture.alt, picture.getAttribute('loading'), keyed.firstChild.data], ['', 'lazy', 'MK'])
  picture.dispatchEvent(new w.Event('error'))
  assert.ok(picture.hidden)
  // Another picture is another element, so it shows again. A fill of the host wins over the key.
  keyed.update({ src: 'data:image/png;base64,BBBB', fill: '#345', initials: 'M' })
  await tick()
  assert.deepEqual([$(keyed, 'img') === picture, $(keyed, 'img').hidden, keyed.style.getPropertyValue('--ui-avatar-fill'), keyed.hasAttribute('data-keyed'), keyed.firstChild.data], [false, false, '#345', false, 'M'])
  // The older form of the main entry is as it was.
  assert.equal(lib.index.avatar('EF', 20).outerHTML, '<span class="r-avatar" style="--ui-avatar: 20px;" data-component="Avatar">EF</span>')
})

test('BrandMark shares a grid cell with its fallback and ignores late events in DOM and React', { skip }, async () => {
  const initial = { src: 'first.svg', label: 'Sample mark', background: 'teal', padding: 0 }
  const dom = put(lib['brand-mark'].brandMark(initial))
  const react = props => h(lib['react-shell'].BrandMark, props)
  const mounted = await mount(react(initial))
  const style = doc.head.appendChild(doc.createElement('style'))
  style.textContent = css('brand-mark.css')
  try {
    for (const [mark, update] of [
      [dom, async props => { dom.update(props); await tick() }],
      [mounted.host.firstChild, props => mounted.render(react(props))],
    ]) {
      const image = $(mark, 'img')
      const fallback = $(mark, '.ui-brand-mark-fallback')
      assert.equal(mark.getAttribute('aria-label'), 'Sample mark')
      assert.equal(mark.getAttribute('role'), 'img')
      assert.equal(image.alt, '')
      assert.equal($(mark, '[tabindex]'), null)
      for (const layer of [image, fallback]) assert.equal(getComputedStyle(layer).gridArea, '1 / 1')
      image.dispatchEvent(new w.Event('load'))
      assert.equal(getComputedStyle(fallback).visibility, 'hidden')
      await update({ ...initial, src: 'next.svg' })
      const next = $(mark, 'img')
      assert.notEqual(next, image)
      image.dispatchEvent(new w.Event('load'))
      assert.equal(next.hasAttribute('data-ready'), false)
      assert.notEqual(getComputedStyle($(mark, '.ui-brand-mark-fallback')).visibility, 'hidden')
      next.dispatchEvent(new w.Event('load'))
      assert.equal(next.hasAttribute('data-ready'), true)
      next.dispatchEvent(new w.Event('error'))
      assert.equal(next.hasAttribute('data-ready'), false)
      assert.notEqual(getComputedStyle($(mark, '.ui-brand-mark-fallback')).visibility, 'hidden')
      await update({ src: undefined, label: undefined })
      assert.equal($(mark, 'img'), null)
      assert.ok($(mark, '.ui-brand-mark-fallback'))
      assert.equal(mark.getAttribute('aria-hidden'), 'true')
      assert.equal(mark.hasAttribute('role'), false)
    }
  } finally { style.remove() }
})

test('file drop: files by a drop, a paste and the button reach the host, and nothing of them is drawn', { skip }, async () => {
  const got = [], refused = []
  const view = put(lib['file-drop'].fileDrop({ label: 'Key file', text: 'Drop the key file here', action: 'Choose a file', hint: 'PEM or JSON, up to 64 KB', accept: '.pem,application/json,image/*', maxSize: 64, onFiles: files => got.push(files), onRefuse: items => refused.push(items) }))
  const button = $(view, 'button'), input = $(view, 'input'), error = $(view, '[role=alert]'), status = $(view, '[role=status]')
  assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), button.textContent, button.type, input.type, input.hidden, input.tabIndex, input.accept, input.multiple, error.textContent, status.textContent],
    ['group', 'Key file', 'Choose a file', 'button', 'file', true, -1, '.pem,application/json,image/*', false, '', ''])
  assert.deepEqual(button.getAttribute('aria-describedby').split(' ').map(id => doc.getElementById(id)?.textContent), ['Drop the key file here', 'PEM or JSON, up to 64 KB', ''])
  // The button opens the chooser of the system: Enter and Space are a click on a button.
  let opened = 0
  input.click = () => { opened++ }
  button.click()
  assert.equal(opened, 1)
  // Held over the part: the browser is stopped from opening the file, and the part shows it.
  assert.ok(drag(view, 'dragenter', []).defaultPrevented && drag(button, 'dragenter', []).defaultPrevented)
  const over = drag(view, 'dragover', [])
  await tick()
  assert.deepEqual([over.defaultPrevented, over.dataTransfer.dropEffect, view.hasAttribute('data-over')], [true, 'copy', true])
  drag(button, 'dragleave', [])
  await tick()
  assert.ok(view.hasAttribute('data-over'))
  const key = file('SECRET-NAME.pem', 'application/x-pem-file')
  assert.ok(drag(view, 'drop', [key]).defaultPrevented)
  await tick()
  assert.deepEqual([got, refused, view.hasAttribute('data-over'), view.hasAttribute('data-invalid')], [[[key]], [], false, false])
  assert.doesNotMatch(view.outerHTML, /SECRET|\.pem"|x-pem/)
  // A drag of text is not ours.
  assert.ok(!drag(view, 'dragover', [], { types: ['text/plain'], files: [] }).defaultPrevented)
  // Refused in words: another kind, too large, and several where one is taken. None of them reaches onFiles.
  const exe = file('SECRET.exe', 'application/octet-stream'), big = file('SECRET.json', 'application/json', 65), picture = file('SECRET.PNG', 'image/png')
  drag(view, 'drop', [exe])
  await tick()
  assert.deepEqual([error.textContent, view.hasAttribute('data-invalid'), refused.at(-1), got.length], ['This kind of file is not taken here.', true, [{ file: exe, reason: 'kind' }], 1])
  drag(view, 'drop', [big])
  await tick()
  assert.deepEqual([error.textContent, refused.at(-1)[0].reason], ['The file is too large.', 'size'])
  drag(view, 'drop', [key, picture])
  await tick()
  assert.deepEqual([error.textContent, refused.at(-1).map(item => item.reason), got.length], ['Only one file is taken here.', ['count', 'count'], 1])
  assert.doesNotMatch(view.outerHTML, /SECRET/)
  // A paste of copied files, and the chooser. A good file takes the error away.
  const paste = new w.Event('paste', { bubbles: true, cancelable: true })
  Object.defineProperty(paste, 'clipboardData', { value: { files: [picture] } })
  button.dispatchEvent(paste)
  await tick()
  assert.deepEqual([paste.defaultPrevented, got.at(-1), error.textContent], [true, [picture], ''])
  Object.defineProperty(input, 'files', { value: [key], configurable: true })
  input.dispatchEvent(new w.Event('change', { bubbles: true }))
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  await tick()
  assert.deepEqual([got.length, got.at(-1)], [3, [key]])
  // What happens with the files is said by the host.
  view.update({ status: 'Key received. It is sent when you join.' })
  await tick()
  assert.deepEqual([status.textContent, $(view, '[role=status]')], ['Key received. It is sent when you join.', status])
})

test('file drop: several files, words of the host, disabled, and a reset of the form', { skip }, async () => {
  const got = []
  const view = lib['file-drop'].fileDrop({ label: 'Pictures', action: 'Choose pictures', multiple: true, accept: 'image/*', name: 'pictures', labels: { fileKind: 'Only pictures.' }, onFiles: files => got.push(files) })
  const form = inForm(view), error = $(view, '[role=alert]'), input = $(view, 'input')
  assert.deepEqual([input.multiple, input.name], [true, 'pictures'])
  const a = file('a.png', 'image/png'), b = file('b.jpg', 'image/jpeg'), c = file('c.txt', 'text/plain')
  drag(view, 'drop', [a, c, b])
  await tick()
  assert.deepEqual([got, error.textContent], [[[a, b]], 'Only pictures.'])
  form.reset()
  await sleep(5)
  assert.equal(error.textContent, '')
  view.update({ error: 'The store is full.', disabled: true })
  await tick()
  assert.deepEqual([error.textContent, $(view, 'button').disabled, input.disabled, view.hasAttribute('data-disabled')], ['The store is full.', true, true, true])
  // Disabled: nothing is taken, and the browser still does not open the file.
  const over = drag(view, 'dragover', []), drop = drag(view, 'drop', [a])
  await tick()
  assert.deepEqual([over.defaultPrevented, over.dataTransfer.dropEffect, drop.defaultPrevented, got.length, view.hasAttribute('data-over')], [true, 'none', true, 1, false])
  const { fits } = lib['file-drop']
  assert.deepEqual([fits(a, ''), fits(a, ' .PNG , text/plain'), fits(c, 'text/plain'), fits(c, 'image/*'), fits(a, 'image/jpeg')], [true, true, true, false, false])
})

/** Markup without the order of attributes, the value attribute React keeps, and the way a style is written. */
const same = html => html.replace(/<(\w+)((?: [\w:-]+(?:="[^"]*")?)*)\/?>/g, (_, tag, attrs) => '<' + tag + [...attrs.matchAll(/ ([\w:-]+)(?:="([^"]*)")?/g)]
  .filter(([, name]) => name !== 'value').map(([, name, value = '']) => ' ' + name + '="' + (name === 'style' ? value.replace(/[; ]/g, '') : value) + '"').sort().join('') + '>')

test('React: the same markup as the DOM forms, on the server too, and a form field hands its links to the input', { skip }, async () => {
  const { Slider, RangeSlider, FileDrop, FormField } = lib['react-dialogs'], { Avatar } = lib['react-shell']
  const pairs = [
    [lib.slider.slider, Slider, { id: 'b', label: 'Page budget', value: 200, min: 20, max: 500, marks: ['20', '500'], className: 'mine' }],
    [lib.slider.slider, Slider, { label: 'Care', look: 'steps', max: 5, value: 2, readout: false }],
    [lib['range-slider'].rangeSlider, RangeSlider, { label: 'Awake', labels: ['Earliest hour', 'Latest hour'], value: [8, 22], max: 24, name: 'hour' }],
    [lib.avatar.avatar, Avatar, { name: 'Mira Kovač', colorKey: 'mira_k', size: 32, label: 'Mira Kovač' }],
  ]
  for (const [factory, Component, props] of pairs) {
    const { host } = await mount(h(Component, props)), view = put(factory(props))
    assert.equal(same(host.firstElementChild.outerHTML), same(view.outerHTML), props.label)
    assert.deepEqual($$(host, 'input').map(input => input.value), $$(view, 'input').map(input => input.value))
    assert.equal(same(server.renderToStaticMarkup(h(Component, props))), same(view.outerHTML), 'server ' + props.label)
  }
  // File drop: the IDs differ (useId), the rest is the same.
  const props = { label: 'Key file', text: 'Drop the key file here', action: 'Choose a file', hint: 'Up to 64 KB', accept: '.pem' }
  const { host } = await mount(h(FileDrop, props)), view = put(lib['file-drop'].fileDrop(props)), ids = html => same(html.replace(/(id|aria-describedby)="[^"]*"/g, '$1=""'))
  assert.equal(ids(host.firstElementChild.outerHTML), ids(view.outerHTML))
  assert.match(server.renderToStaticMarkup(h(FileDrop, props)), /^<div class="ui-file-drop" role="group" aria-label="Key file"><span id="[^"]+" class="ui-file-drop-text">Drop the key file here<\/span><button type="button" class="r-button" data-tone="neutral"/)
  // The slider moves in React too, and a host that keeps the value is followed.
  const seen = []
  const live = await mount(h(Slider, { label: 'Delay', defaultValue: 2, max: 10, onChange: value => seen.push(value) })), input = $(live.host, 'input')
  await act(async () => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(input, '7'); input.dispatchEvent(new w.Event('input', { bubbles: true })) })
  assert.deepEqual([seen, input.value, $(live.host, '.ui-slider-value').textContent], [[7], '7', '7'])
  await live.render(h(Slider, { label: 'Delay', value: 4, max: 10 }))
  assert.deepEqual([input.value, $(live.host, '.ui-slider-value').textContent], ['4', '4'])
  // The label of a form field points at the range input, and its hint describes it.
  const field = await mount(h(FormField, { label: 'Page budget', hint: 'About 5 minutes', control: link => h(Slider, { ...link, value: 200, min: 20, max: 500 }) }))
  const range = $(field.host, 'input[type=range]')
  assert.equal($(field.host, 'label').htmlFor, range.id)
  assert.equal(doc.getElementById(range.getAttribute('aria-describedby')).textContent, 'About 5 minutes')
})

test('the styles: a host wins with one class, motion is opacity only and stops with reduced motion, and every mode has its rules', () => {
  for (const name of SHEETS) {
    const sheet = css(name).replace(/\/\*[^]*?\*\//g, '')
    assert.doesNotMatch(sheet, /:has\(/, name)
    assert.doesNotMatch(sheet, /@keyframes|animation:/, name)
    for (const [, property] of sheet.matchAll(/transition: ([\w-]+)/g)) assert.match(property, /^(opacity|transform|none)$/, name)
    // Outside :where() a selector has at most two classes and no ID, as the rules of ui.css it stands beside.
    for (const [, selector] of sheet.matchAll(/(?:^|[;{}])\s*([^@{};]+)\{/g)) {
      let bare = selector, before
      do { before = bare; bare = bare.replace(/:where\((?:[^()]|\([^()]*\))*\)/g, '') } while (bare !== before)
      assert.ok((bare.match(/[.[#]/g) ?? []).length <= 2 && !bare.includes('#'), name + ': ' + selector.trim())
    }
  }
  const slider = css('slider.css'), range = css('range-slider.css'), avatar = css('avatar.css'), drop = css('file-drop.css')
  for (const sheet of [slider, avatar, drop]) for (const mode of ['(prefers-contrast: more)', '(forced-colors: active)']) assert.ok(sheet.includes('@media ' + mode), mode)
  for (const sheet of [slider, drop]) assert.ok(sheet.includes('@media (pointer: coarse)'))
  assert.match(slider, /^:where\(\.ui-slider:dir\(rtl\)\) \{ --ui-slider-to: to left \}$/m)
  assert.match(slider, /::-webkit-slider-thumb \{[^}]*inline-size: var\(--ui-slider-thumb\)[^}]*border-radius: 50%; background: #fff/)
  assert.match(slider, /background: linear-gradient\(var\(--ui-slider-to\), var\(--ui-slider-off\), var\(--ui-slider-on\)\) center \/ calc\(100% - 2 \* var\(--ui-slider-bleed\)\) 2px no-repeat/)
  assert.match(range, /^@import "\.\/slider\.css";/)
  assert.match(range, /::-webkit-slider-thumb \{ pointer-events: auto/)
  assert.match(drop, /transition: opacity var\(--ui-motion-fast\)/)
  assert.match(drop, /@media \(prefers-reduced-motion: reduce\) \{ :where\(\.ui-file-drop\)::before \{ transition: none \} \}/)
  assert.match(drop, /min-block-size: 104px; padding: 16px;\n  border: 1px solid var\(--ui-hairline\); border-radius: 10px/)
})

// Five faults of the first proposal, one test each. Colours, boxes and real keys are checked in a browser as well.
/** The declarations of the first rule whose selector is written so. */
const rule = (sheet, selector) => sheet.split('\n').find(line => line.includes(selector + ' {'))?.split(selector + ' {')[1].split('}')[0] ?? ''

test('avatar on a neutral ground: the ordinary text colour of that ground, not the white letters of a coloured disc', { skip }, async () => {
  const view = put(lib.avatar.avatar({ initials: '+3', tone: 'neutral', colorKey: 'user-1' }))
  assert.deepEqual([view.dataset.tone, view.hasAttribute('data-keyed'), view.style.getPropertyValue('--ui-avatar-hue')], ['neutral', false, ''])
  const sheet = css('avatar.css')
  assert.match(rule(sheet, '\n.ui-avatar[data-tone=neutral]'.trim()), /color: var\(--ui-ink\)/)
  assert.match(rule(sheet, ':where(.ui-avatar[data-tone=neutral])'), /--ui-avatar-fill: var\(--ui-segment\)/)
  // It stands after the rule for more contrast, which darkens the disc of white letters.
  assert.ok(sheet.indexOf('[data-tone=neutral]') > sheet.indexOf('@media (prefers-contrast: more)'))
})

test('avatar with an icon: it stands in place of the letters and takes its size from the disc', { skip }, async () => {
  const view = put(lib.avatar.avatar({ icon: lib.index.icon('plus'), name: 'Mira Kovac', tone: 'neutral', size: 36 }))
  assert.deepEqual([view.childNodes.length, view.firstChild.localName, view.getAttribute('aria-hidden')], [1, 'svg', 'true'])
  view.update({ icon: undefined })
  await tick()
  assert.equal(view.textContent, 'MK')
  assert.match(rule(css('avatar.css'), ':where(.ui-avatar) > svg'), /inline-size: calc\(var\(--ui-avatar, 18px\) \* 5 \/ 12\)/)
  assert.match(css('settings.css'), /\.pf-lead > \.ui-avatar\[data-tone=neutral\]:has\(> svg\) \{ --ui-avatar-fill: var\(--pf-shade, var\(--ui-segment\)\) \}/)
})

test('avatar from a key: the deeper colour of the light theme in both themes, under white letters', () => {
  const fill = rule(css('avatar.css'), ':where(.ui-avatar[data-keyed])')
  assert.equal(fill.trim(), '--ui-avatar-fill: oklch(61.4% .15 var(--ui-avatar-hue))')
  // The measured green without a key is as it was.
  assert.match(css('ui.css'), /background: var\(--ui-avatar-fill, light-dark\(#1f9d55, #2fcc71\)\); color: #fff/)
})

test('file drop: the button keeps the focus ring of every button (a guard: the library had it, the first picture lacked the state)', () => {
  assert.match(css('ui.css'), /\.rx2 :where\(button\):focus-visible[^{]*\{\n {2}outline: 2px solid var\(--ui-ring, var\(--rx-link\)\);/)
  assert.doesNotMatch(css('file-drop.css'), /outline: (none|0)/)
})

test('sliders: the value keeps room for the longest text there can be, so the track does not move while a thumb does', { skip }, async () => {
  const room = view => $(view, '.ui-slider-value').dataset.room.split('\n')
  // Numbers: the digits are tabular, so one line stands for all texts of one shape. The longest is there from the start.
  const plain = put(lib.slider.slider({ label: 'A', defaultValue: 5 }))
  assert.deepEqual(room(plain).map(text => text.length), [3, 2, 1])
  const before = $(plain, '.ui-slider-value').dataset.room
  move($(plain, 'input'), 100)
  await tick()
  assert.equal($(plain, '.ui-slider-value').dataset.room, before)
  // Words: each of them, as the host words them; new words of the host are taken.
  const words = ['Least', 'Low', 'Medium', 'High', 'Most']
  const care = put(lib.slider.slider({ label: 'B', max: 4, format: value => words[value] }))
  assert.deepEqual(room(care).sort(), [...words].sort())
  care.update({ format: value => words[value] + '!' })
  await tick()
  assert.ok(room(care).includes('Medium!'))
  // Steps that are fractions have no tail of digits, and a long range is asked for a few of its values only.
  assert.ok(room(put(lib.slider.slider({ label: 'C', max: 1, step: .1 }))).every(text => text.length <= 3))
  let asked = 0
  const wide = put(lib.slider.slider({ label: 'D', max: 1000000, format: value => { asked++; return value + ' B' } }))
  assert.ok(room(wide).includes('1000000 B') && asked < 500)
  const pair = put(lib['range-slider'].rangeSlider({ label: 'E', labels: ['a', 'b'], defaultValue: [1, 2], max: 4, format: value => words[value] }))
  assert.ok(room(pair).includes('Medium – Medium'))
  const own = put(lib['range-slider'].rangeSlider({ label: 'F', labels: ['a', 'b'], defaultValue: [1, 2], max: 4, formatRange: (from, to) => from === 0 && to === 4 ? 'All of the levels' : from + ' to ' + to }))
  assert.equal(room(own)[0], 'All of the levels')
  assert.match(css('slider.css'), /:where\(\.ui-slider-value\)::after \{ content: attr\(data-room\);[^}]*block-size: 0;[^}]*visibility: hidden; white-space: pre/)
})

test('a finger: thumbs on 44 by 44, and two thumbs on one value each take their own side', { skip }, async () => {
  const view = put(lib['range-slider'].rangeSlider({ label: 'Price', labels: ['Lowest', 'Highest'], defaultValue: [45, 45] }))
  assert.ok(view.hasAttribute('data-tied'))
  assert.deepEqual($$(view, 'input').map(input => input.getAttribute('aria-label')), ['Lowest', 'Highest'])
  // At an end one thumb alone can move and lies on top, so it keeps the whole place; apart they need no sides.
  for (const value of [[0, 0], [100, 100], [20, 60]]) {
    view.update({ value })
    await tick()
    assert.ok(!view.hasAttribute('data-tied'), String(value))
  }
  const slider = css('slider.css'), coarse = slider.slice(slider.lastIndexOf('@media (pointer: coarse)')), range = css('range-slider.css')
  assert.match(coarse, /--ui-slider-hit: max\(44px, var\(--ui-slider-thumb\)\)/)
  assert.match(coarse, /::-webkit-slider-thumb \{ inline-size: var\(--ui-slider-hit\); block-size: var\(--ui-slider-hit\)/)
  assert.match(range, /data-tied[^\n]*::-webkit-slider-thumb \{ transform: translateX/)
  assert.match(range, /@media not \(pointer: coarse\) \{[^@]*data-tied[^\n]*clip-path: inset/)
})

// What the reader of 224ef6fe found, one test each.
/** React hears a move of a range input through the value setter of the platform. */
const drag2 = (input, value) => act(async () => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(input, String(value)); input.dispatchEvent(new w.Event('input', { bubbles: true })) })
const shown = view => [$$(view, 'input').map(input => input.value).join(), $(view, '.ui-slider-value').textContent]

test('slider: with value the host owns it, and may correct or refuse a move', { skip }, async () => {
  const seen = []
  const view = put(lib.slider.slider({ label: 'n', value: 2, max: 10, onChange: x => { seen.push(x); view.update({ value: Math.min(x, 5) }) } }))
  for (const to of [7, 8]) { move($(view, 'input'), to); await tick(); assert.deepEqual(shown(view), ['5', '5']) }
  assert.deepEqual(seen, [7, 8])
  const still = put(lib.slider.slider({ label: 'n', value: 2, max: 10 }))
  move($(still, 'input'), 7)
  await tick()
  assert.deepEqual(shown(still), ['2', '2'])
  const pair = put(lib['range-slider'].rangeSlider({ label: 'p', labels: ['a', 'b'], value: [2, 4], max: 10 }))
  move($$(pair, 'input')[1], 9)
  await tick()
  assert.deepEqual(shown(pair), ['2,4', '2 – 4'])
  function Capped() {
    const [value, set] = React.useState(2)
    return h(lib['react-dialogs'].Slider, { label: 'n', value, max: 10, onChange: x => set(Math.min(x, 5)) })
  }
  const live = await mount(h(Capped))
  for (const to of [7, 8]) { await drag2($(live.host, 'input'), to); assert.deepEqual(shown(live.host), ['5', '5']) }
})

test('slider: one truth for the value, inside min and max and otherwise as given', { skip }, async () => {
  const state = view => [...shown(view), $(view, 'input').getAttribute('aria-valuetext')]
  assert.deepEqual(state(put(lib.slider.slider({ label: 'n', defaultValue: 150 }))), ['100', '100', '100'])
  const narrowed = put(lib.slider.slider({ label: 'n', defaultValue: 80 }))
  narrowed.update({ max: 50 })
  await tick()
  assert.deepEqual(state(narrowed), ['50', '50', '50'])
  const seen = [], stepped = lib.slider.slider({ label: 'n', value: 100, step: 30, name: 's', onChange: x => seen.push(x) }), form = inForm(stepped)
  assert.deepEqual([...state(stepped), new w.FormData(form).get('s')], ['100', '100', '100', '100'], 'a max that is no step is shown')
  assert.deepEqual(state(put(lib.slider.slider({ label: 'n', value: .15, max: 1, step: .1 }))), ['0.15', '0.15', '0.15'], 'a value between steps is shown as it is')
  const { snap } = lib.slider
  assert.deepEqual([snap({ min: 0, max: 100, step: 30 }, 75), snap({ min: 5, max: 1, step: 1 }, 3), snap({ min: 0, max: 100, step: 0 }, 2.4), snap({ min: 0, max: 100, step: 1 }, NaN)], [90, 5, 2, 50])
})

test('range slider in a form field: the group takes the name of the label, each thumb keeps its own', { skip }, async () => {
  const names = view => { const group = $(view, '[role=group]'); return [doc.getElementById(group.getAttribute('aria-labelledby'))?.textContent, ...$$(group, 'input').map(input => input.getAttribute('aria-label'))] }
  const labels = ['Earliest hour', 'Latest hour']
  const field = put(lib['form-field'].formField({ label: 'Awake', control: link => lib['range-slider'].rangeSlider({ ...link, labels }) }))
  await tick()
  assert.deepEqual(names(field), ['Awake', ...labels])
  const { RangeSlider, FormField } = lib['react-dialogs']
  const live = await mount(h(FormField, { label: 'Awake', control: link => h(RangeSlider, { ...link, labels }) }))
  assert.deepEqual(names(live.host), ['Awake', ...labels])
})

test('a finger: the input of a line slider is 44 high and grows at its ends only', () => {
  const slider = css('slider.css'), coarse = slider.slice(slider.lastIndexOf('@media (pointer: coarse)'))
  assert.match(coarse, /:where\(\.ui-slider-input\) \{\n[^}]*block-size: var\(--ui-slider-hit\); margin-inline:/)
  assert.doesNotMatch(coarse, /block-size: calc|margin: calc/)
})

/** jsdom has no DataTransfer and its file input takes no list: both are stood in for. */
function chooser(view) {
  const input = $(view, 'input')
  Object.defineProperty(input, 'files', { value: [], writable: true, configurable: true })
  globalThis.DataTransfer = class { files = []; items = { add: file => this.files.push(file) } }
  return { input, held: () => [...input.files].map(f => f.name), choose: files => { input.files = files; input.dispatchEvent(new w.Event('input', { bubbles: true })) } }
}

test('file drop: a refused file leaves the accepted one, and nothing not accepted stays in the input', { skip }, async () => {
  const view = put(lib['file-drop'].fileDrop({ label: 'Key', action: 'Choose', name: 'key', accept: '.pem' }))
  const { held, choose } = chooser(view), error = $(view, '[role=alert]'), pem = file('a.pem', ''), exe = file('b.exe', '')
  drag(view, 'drop', [pem])
  drag(view, 'drop', [exe])
  await tick()
  assert.deepEqual([held(), error.textContent], [['a.pem'], 'This kind of file is not taken here.'])
  choose([exe])
  assert.deepEqual(held(), ['a.pem'])
  // The chooser was open while the part became disabled.
  view.update({ disabled: true })
  await tick()
  choose([exe])
  assert.deepEqual(held(), ['a.pem'])
  choose([])
  assert.deepEqual(held(), ['a.pem'])
})

test('file drop: a folder is refused, the same error is told again, and empty lines stay for speech', { skip }, async () => {
  const got = [], view = put(lib['file-drop'].fileDrop({ label: 'Key', action: 'Choose', onFiles: files => got.push(files) })), error = $(view, '[role=alert]')
  const folder = file('keys', ''), items = [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }]
  drag(view, 'drop', [], { types: ['Files'], files: [folder], items })
  await tick()
  const first = error.textContent
  drag(view, 'drop', [], { types: ['Files'], files: [folder], items })
  await tick()
  assert.deepEqual([got, first, error.textContent !== first, error.textContent.replace('\u200b', '')], [[], 'This kind of file is not taken here.', true, first])
  assert.doesNotMatch(css('file-drop.css'), /:empty\) \{ display: none/)
})

test('avatar: a flag or a joined emoji is one sign, and a picture that came covers the initials', { skip }, async () => {
  const { avatar, initialsOf } = lib.avatar, family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', flag = '\u{1F1E7}\u{1F1EC}'
  assert.deepEqual([initialsOf(flag + ' Sofia'), initialsOf(family + 'a')], [flag + 'S', family + 'A'])
  const view = put(avatar({ name: 'A B', src: 'data:image/png;base64,AAAA' })), img = $(view, 'img')
  img.dispatchEvent(new w.Event('load'))
  assert.equal(img.style.backgroundColor, 'inherit')
})

test('sliders: a host formatRange given inline is not asked for hundreds of pairs on each render', { skip }, async () => {
  let asked = 0
  const view = put(lib['range-slider'].rangeSlider({ label: 'p', labels: ['a', 'b'], formatRange: (a, b) => { asked++; return a + ' to ' + b } }))
  asked = 0
  view.update({ formatRange: (a, b) => { asked++; return a + ' to ' + b } })
  await tick()
  assert.ok(asked < 10, String(asked))
})

test('forced colours and a finger: the edge of the step look stays on the track, not around the larger input', () => {
  const both = css('slider.css').split('@media (forced-colors: active) and (pointer: coarse) {')[1] ?? ''
  assert.match(both, /\.ui-slider > \.rp-range \{ border: 0 \}/)
  assert.match(both, /::-webkit-slider-runnable-track \{ outline: 1px solid ButtonText \}/)
})

test('a finger: the thumb of the step look reaches both ends of its track, also right to left', () => {
  const coarse = css('slider.css').split('@media (pointer: coarse) {').at(-1).split('@media (forced-colors')[0]
  assert.match(coarse, /\.rp-range::-webkit-slider-thumb \{ transform: translateX\(calc\(\(var\(--rp-at\) - \.5\) \* 2 \* var\(--ui-slider-bleed\)\)\) \}/)
  assert.match(coarse, /\.rp-range:dir\(rtl\)::-webkit-slider-thumb \{ transform: translateX\(calc\(\(\.5 - var\(--rp-at\)\)/)
})

test('focus ring: one colour token; on the edge or inside a row only in the normal look', () => {
  const tokens = css('tokens.css'), ui = css('ui.css')
  assert.match(tokens, /--ui-ring: light-dark\(var\(--rx-link\), #3983f7\);/)
  assert.match(tokens, /\.rx2, \.rx2\[data-theme\] \{ --ui-ring: var\(--rx-link\) \}/, 'more contrast keeps the link colour')
  const normal = ui.slice(ui.indexOf('@media (prefers-contrast: no-preference) {\n  .rx2 :where(button):focus-visible'))
  assert.ok(normal.length > 1)
  assert.match(normal, /\.rx2 :where\(\.r-nav\):focus-visible \{ outline-offset: -2px \}/)
  assert.match(normal, /\.rx2 :where\(input, textarea\)\.r-field:focus-visible \{ outline-width: 1px; outline-offset: -1px \}/)
  assert.match(css('thread.css'), /\.ui-thread \.ui-tools-head:not\(\.z\):focus-visible \{ outline-offset: -2px \}/)
})
