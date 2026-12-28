// Time picker: node --test site/ui-time-picker.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then node_modules next to this file, then the
// dashboard of the Tauri worktree. Without them only the reading of times runs. The place of the list, its scrolling
// and the top layer are checked in browsers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseTime, timeText } from './ui/lib/time-picker.js'

test('times: the short forms, and what is no time', () => {
  const us = text => parseTime(text, { locale: 'en-US', near: '09:00' })
  assert.deepEqual(['9', '930', '9:30', '9.30', '9h30', '9pm', '9 p.m.', '9:30 PM', '12', '12am', '0:15', '21:30', '21 pm'].map(us),
    ['09:00', '09:30', '09:30', '09:30', '09:30', '21:00', '21:00', '21:30', '12:00', '00:00', '00:15', '21:30', '21:00'])
  for (const bad of ['', '25', '9:7', '9:60', 'abc', '9x', '13 am', '9:00 AM Moldova', '12345']) assert.equal(us(bad), null, bad)
})

test('times: a bare hour keeps the half of the day on a clock of 12 hours only', () => {
  const at = (text, near, locale = 'en-US', hour12) => parseTime(text, { locale, near, hour12 })
  assert.deepEqual([at('9', '21:00'), at('9', '09:00'), at('09', '21:00'), at('12', '21:00'), at('9', '')], ['21:00', '09:00', '09:00', '12:00', '09:00'])
  assert.deepEqual([at('9', '21:00', 'ro'), at('9', '21:00', 'en-US', false), at('9', '21:00', 'ro', true)], ['09:00', '09:00', '21:00'])
})

test('times: what a language writes it also reads, on both clocks', () => {
  assert.deepEqual([timeText('09:05', 'en-US'), timeText('00:00', 'en-US', false), timeText('21:05', 'ro')], ['9:05 AM', '00:00', '21:05'])
  for (const locale of ['ro', 'de', 'fr', 'fr-CA', 'da', 'fi', 'bg', 'ru', 'el', 'tr', 'es-MX', 'ja', 'ko', 'zh', 'zh-TW', 'ar-EG', 'fa', 'he', 'hi', 'bn', 'th', 'my', 'en-US', 'en-GB'])
    for (const hour12 of [undefined, true, false]) for (let m = 0; m < 1440; m += 45) {
      const time = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), text = timeText(time, locale, hour12)
      assert.equal(parseTime(text, { locale, hour12, near: '09:00' }), time, locale + ' ' + text)
    }
})

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 0))

let lib, w, doc, React, act, createRoot, server
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-times-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  Object.assign(globalThis, { window: w, document: doc, getComputedStyle: w.getComputedStyle.bind(w), AbortController: w.AbortController, AbortSignal: w.AbortSignal, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['time-picker', 'form-field', 'react-dialogs']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
if (deps) test.afterEach(async () => { for (const view of made.splice(0)) await view.dispose?.(); root().replaceChildren() })
const base = { label: 'Time', locale: 'en-US', defaultValue: '09:00' }
const make = more => { const seen = []; const view = put(lib['time-picker'].timePicker({ ...base, onChange: time => seen.push(time), ...more })); return { view, seen, input: view.querySelector('input'), arrow: view.querySelector('button') } }
const key = async (el, name, more) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }); el.dispatchEvent(event); await tick(); return event }
const type = async (el, text) => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, text); el.dispatchEvent(new w.Event('input', { bubbles: true })); await tick() }
const options = view => [...view.querySelectorAll('[role=option]')]
const marked = view => view.querySelector('[role=option][data-active]')?.dataset.time

test('time picker: names, roles and the marked time for a screen reader', { skip }, async () => {
  const { view, input, arrow } = make({ note: 'Moldova Time' })
  assert.deepEqual([input.getAttribute('role'), input.getAttribute('aria-label'), input.getAttribute('aria-expanded'), input.value], ['combobox', 'Time', 'false', '9:00 AM Moldova Time'])
  assert.deepEqual([arrow.getAttribute('aria-label'), arrow.tabIndex, options(view).length], ['Time', -1, 0])
  arrow.click(); await tick()
  const list = view.querySelector('[role=listbox]')
  assert.deepEqual([input.getAttribute('aria-expanded'), input.getAttribute('aria-controls'), options(view).length], ['true', list.id, 96])
  assert.equal(doc.activeElement, input)
  assert.equal(input.value, '9:00 AM', 'the note leaves while the time is edited')
  const chosen = view.querySelector('[aria-selected=true]')
  assert.deepEqual([chosen.textContent, input.getAttribute('aria-activedescendant')], ['9:00 AM', chosen.id])
  assert.ok(chosen.querySelector('[data-mark=check]'))
})

test('time picker: typing marks the row, Return takes the time, a wrong one is said', { skip }, async () => {
  const { view, seen, input } = make({ min: '08:00', max: '20:00' })
  input.focus(); await tick()
  assert.equal((await key(input, 'Enter')).defaultPrevented, false, 'with nothing typed Return belongs to the form')
  await key(input, 'ArrowDown')
  assert.deepEqual([options(view)[0].dataset.time, options(view).at(-1).dataset.time, marked(view)], ['08:00', '20:00', '09:00'])
  await type(input, '10:07')
  assert.equal(marked(view), '10:00')
  assert.equal((await key(input, 'Enter')).defaultPrevented, true)
  assert.deepEqual([seen, input.value, options(view).length], [['10:07'], '10:07 AM', 0])
  for (const wrong of ['99', '9 pm']) {
    await type(input, wrong); await key(input, 'Enter')
    assert.deepEqual([input.value, input.getAttribute('aria-invalid')], [wrong, 'true'])
    assert.match(view.querySelector('[role=alert]').textContent, /10:07 AM/)
    assert.equal(input.getAttribute('aria-errormessage'), view.querySelector('[role=alert]').id)
  }
  input.blur(); await tick()
  assert.deepEqual([input.value, input.hasAttribute('aria-invalid'), seen.length], ['10:07 AM', false, 1])
})

test('time picker: the keys go through the list, Escape gives the time back before a dialog gets it', { skip }, async () => {
  const { view, seen, input } = make()
  input.focus()
  await key(input, 'ArrowDown'); await key(input, 'ArrowDown')
  assert.equal(marked(view), '09:15')
  await key(input, 'PageDown'); assert.equal(marked(view), '10:15')
  await key(input, 'ArrowUp'); assert.equal(marked(view), '10:00')
  let out = 0
  root().addEventListener('keydown', () => out++, { once: true })
  const escape = await key(input, 'Escape')
  assert.deepEqual([escape.defaultPrevented, out, options(view).length, seen.length], [true, 0, 0, 0])
  await type(input, '7'); await key(input, 'Escape')
  assert.deepEqual([input.value, seen.length], ['9:00 AM', 0])
  assert.equal((await key(input, 'Escape')).defaultPrevented, false)
  await key(input, 'ArrowUp'); await key(input, 'ArrowUp'); await key(input, 'Enter')
  assert.deepEqual([seen, input.value], [['08:45'], '8:45 AM'])
})

test('time picker: a press takes a row, a press outside and leaving close the list', { skip }, async () => {
  const { view, seen, input, arrow } = make()
  arrow.click(); await tick()
  view.querySelector('[data-time="13:30"]').click(); await tick()
  assert.deepEqual([seen, input.value, options(view).length], [['13:30'], '1:30 PM', 0])
  arrow.click(); await tick()
  doc.body.dispatchEvent(new w.Event('pointerdown', { bubbles: true })); await tick()
  assert.equal(options(view).length, 0)
  await type(input, '2'); input.blur(); await tick()
  assert.deepEqual([seen, input.value], [['13:30', '14:00'], '2:00 PM'])
})

test('time picker: a value of the host stays until the host changes it, and wrong options are refused', { skip }, async () => {
  const { seen, input } = make({ value: '09:00' })
  input.focus(); await type(input, '10'); await key(input, 'Enter')
  assert.deepEqual([seen, input.value], [['10:00'], '9:00 AM'])
  const off = make({ disabled: true })
  off.arrow.click(); await tick()
  assert.equal(options(off.view).length, 0)
  assert.throws(() => lib['time-picker'].timePicker({ ...base, step: 0 }), RangeError)
  assert.throws(() => lib['time-picker'].timePicker({ ...base, defaultValue: '9:00' }), RangeError)
})

test('time picker: a form gets HH:MM, and formField names it and keeps its hint', { skip }, async () => {
  const form = root().appendChild(doc.createElement('form')), view = lib['time-picker'].timePicker({ ...base, name: 'at', note: 'Moldova Time', 'aria-invalid': 'false' })
  form.append(view)
  assert.deepEqual([...new w.FormData(form)], [['at', '09:00']])
  assert.equal(view.querySelector('[role=combobox]').hasAttribute('aria-invalid'), false)
  const input = view.querySelector('[role=combobox]')
  input.focus(); await type(input, '21:15'); await key(input, 'Enter')
  assert.deepEqual([...new w.FormData(form)], [['at', '21:15']])
  await view.dispose?.()
  const field = put(lib['form-field'].formField({ label: 'Start', hint: 'Every day', control: link => lib['time-picker'].timePicker({ ...base, id: link.id }) }))
  const inner = field.querySelector('[role=combobox]')
  assert.equal(field.querySelector('label').htmlFor, inner.id)
  const hint = inner.getAttribute('aria-describedby')
  assert.ok(hint)
  inner.focus(); await type(inner, 'x'); await key(inner, 'Enter')
  assert.deepEqual([inner.getAttribute('aria-invalid'), inner.getAttribute('aria-describedby')], ['true', hint])
})

test('time picker: a reset of the form brings the default back, in the text and in what is sent', { skip }, async () => {
  for (const [defaultValue, text] of [['09:00', '9:00 AM'], [undefined, '']]) {
    const form = put(doc.createElement('form')), view = lib['time-picker'].timePicker({ ...base, defaultValue, name: 'at' }), input = view.querySelector('input')
    form.append(view)
    input.focus(); await type(input, '10'); await key(input, 'Enter')
    assert.deepEqual([input.value, new w.FormData(form).get('at')], ['10:00 AM', '10:00'])
    form.reset()
    assert.deepEqual([input.value, new w.FormData(form).get('at')], [text, defaultValue || ''], 'at once')
    await tick(); assert.deepEqual([input.value, new w.FormData(form).get('at')], [text, defaultValue || ''])
    await type(input, '99'); await key(input, 'Enter'); form.reset(); await tick()
    assert.deepEqual([input.value, input.getAttribute('aria-invalid'), input.checkValidity()], [text, null, true])
    // A host that stops the reset keeps everything.
    await type(input, '11'); await key(input, 'Enter')
    form.addEventListener('reset', event => event.preventDefault(), { once: true })
    form.reset(); await tick(); assert.deepEqual([input.value, new w.FormData(form).get('at')], ['11:00 AM', '11:00'])
    view.dispose()
  }
  // In a shadow root the event does not reach the document.
  const shade = put(doc.createElement('div')).attachShadow({ mode: 'open' }), inner = doc.createElement('form'), deep = lib['time-picker'].timePicker({ ...base, defaultValue: '09:00', name: 'at' })
  shade.append(inner); inner.append(deep)
  await type(deep.querySelector('input'), '10'); await key(deep.querySelector('input'), 'Enter'); await tick()
  assert.equal(new w.FormData(inner).get('at'), '10:00'); inner.reset(); await tick()
  assert.deepEqual([deep.querySelector('input').value, new w.FormData(inner).get('at')], ['9:00 AM', '09:00'])
  deep.dispose()
  const form = put(doc.createElement('form')), held = lib['time-picker'].timePicker({ ...base, defaultValue: undefined, value: '08:00', name: 'at' })
  form.append(held); form.reset(); await tick()
  assert.deepEqual([held.querySelector('input').value, new w.FormData(form).get('at')], ['8:00 AM', '08:00'])
  held.dispose()
})

test('time picker: as wide as its longest time, whatever the width of an input is', { skip }, async () => {
  const lines = options => make(options).view.querySelector('.ui-time-longest').textContent.split('\n').map(line => line.replaceAll('\u00a0', '_'))
  assert.deepEqual(lines({ placeholder: 'No time' }), ['12:00_AM', '12:00_PM', 'No time'])
  assert.deepEqual(lines({ hour12: false, note: 'Local Time' }), ['00:00 Local Time', ''], 'a note can break off, a time cannot')
  for (const locale of ['de-DE', 'ar-EG', 'zh-TW', 'vi-VN', 'hu-HU']) for (const hour12 of [true, false]) {
    const all = lines({ locale, hour12 }).map(line => line.length), most = Math.max(...Array.from({ length: 96 }, (_, n) => lib['time-picker'].timeText(String(n >> 2).padStart(2, '0') + ':' + String(n % 4 * 15).padStart(2, '0'), locale, hour12).length))
    assert.equal(Math.max(...all), most, locale + ' ' + hour12)
  }
  const { view, input } = make(), width = () => view.querySelector('.ui-time-longest').textContent, before = width()
  assert.equal(input.size, 1, 'an input is 20 letters wide by itself')
  input.focus(); await type(input, '9'); assert.equal(width(), before, 'the field does not move while typing')
  const css = readFileSync(new URL('./ui/lib/time-picker.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css.match(/^\.ui-time \{[^]*?\n\}/m)[0], /min-inline-size/, 'the automatic least width of a row keeps the time')
  assert.match(css, /^\.ui-time-value \{ position: relative; display: block;/m, 'in a grid a clipped text does not count for the least width')
  assert.match(css, /^:where\(\.ui-dialog[^{]*\) > \.ui-time \{ flex/m, 'a width of the host wins')
})

test('time picker: a range over midnight', { skip }, async () => {
  const { view, seen, input } = make({ min: '22:00', max: '02:00', step: 60, defaultValue: '23:00' })
  input.focus(); await key(input, 'ArrowDown')
  assert.deepEqual([options(view).map(row => row.dataset.time), marked(view)], [['22:00', '23:00', '00:00', '01:00', '02:00'], '23:00'])
  await key(input, 'ArrowDown'); await key(input, 'ArrowDown'); assert.equal(marked(view), '01:00')
  await type(input, '1:40 am'); assert.equal(marked(view), '02:00')
  await type(input, '23:50'); assert.equal(marked(view), '00:00', 'the nearest time is on the other side of midnight')
  await key(input, 'Escape')
  for (const [text, time] of [['1', '01:00'], ['22:00', '22:00'], ['2 am', '02:00'], ['12', '00:00'], ['12:01', '00:01']]) { await type(input, text); await key(input, 'Enter'); assert.equal(seen.at(-1), time, text) }
  for (const wrong of ['2:01 am', '21:59', '12 pm']) { await type(input, wrong); await key(input, 'Enter'); assert.equal(input.getAttribute('aria-invalid'), 'true', wrong) }
  assert.equal(seen.length, 5)
  const day = make({ min: '09:00', max: '18:00' }); day.input.focus(); await type(day.input, '12'); await key(day.input, 'Enter'); assert.deepEqual(day.seen, ['12:00'])
  const long = make({ min: '22:00', max: '02:00', locale: 'de-DE' }); long.input.focus(); await type(long.input, '12'); await key(long.input, 'Enter'); assert.equal(long.seen.length, 0, 'on a clock of 24 hours 12 is only noon')
})

test('time picker: required and a wrong text do not pass the check of the form', { skip }, async () => {
  const { input } = make({ required: true, defaultValue: undefined })
  assert.deepEqual([input.checkValidity(), input.validity.valueMissing], [false, true])
  input.focus(); await type(input, '10'); await key(input, 'Enter')
  assert.equal(input.checkValidity(), true)
  await type(input, '99'); await key(input, 'Enter')
  assert.deepEqual([input.validity.customError, /10:00 AM/.test(input.validationMessage)], [true, true])
  await type(input, '9'); assert.equal(input.checkValidity(), true)
  assert.equal(make({ defaultValue: undefined }).input.checkValidity(), true, 'only with required')
})

test('time picker: what is typed wins over a new value of the host, and Escape shows the host its own', { skip }, async () => {
  const { view, seen, input } = make({ value: '09:00' })
  input.focus(); await type(input, '10'); view.update({ value: '12:00' }); await tick()
  assert.equal(input.value, '10')
  await key(input, 'Escape'); assert.equal(input.value, '12:00 PM')
  view.update({ value: '13:00' }); await tick(); assert.equal(input.value, '1:00 PM', 'nothing typed')
  await type(input, '10 am'); view.update({ value: '14:00' }); await key(input, 'Enter')
  assert.deepEqual(seen, ['10:00'])
})

test('time picker: React gives the same markup, takes times and cleans up', { skip }, async () => {
  const { TimePicker } = lib['react-dialogs'], h = React.createElement
  assert.match(server.renderToStaticMarkup(h(TimePicker, base)), /<input[^>]*role="combobox"[^>]*aria-label="Time"/)
  const place = root().appendChild(doc.createElement('div')), view = createRoot(place), seen = []
  const Host = () => { const [value, set] = React.useState('09:00'); return h(TimePicker, { ...base, defaultValue: undefined, value, onChange: time => { seen.push(time); set(time) } }) }
  await act(async () => view.render(h(React.StrictMode, null, h(Host))))
  const input = place.querySelector('input')
  await act(async () => { input.focus(); await key(input, 'ArrowDown') })
  await act(async () => { await key(input, 'ArrowDown') })
  await act(async () => { await key(input, 'Enter') })
  assert.deepEqual([seen, input.value, options(place).length], [['09:15'], '9:15 AM', 0])
  await act(async () => { await type(input, '21:40') })
  await act(async () => { await key(input, 'Enter') })
  assert.deepEqual([seen, input.value], [['09:15', '21:40'], '9:40 PM'])
  await act(async () => view.render(h('form', null, h(TimePicker, { ...base, key: 'own', name: 'at', required: true }))))
  const form = place.querySelector('form'), own = form.querySelector('input')
  await act(async () => { own.focus(); await type(own, '10') })
  await act(async () => { await key(own, 'Enter') })
  assert.deepEqual([own.value, new w.FormData(form).get('at'), own.required], ['10:00 AM', '10:00', true])
  await act(async () => { form.reset(); await tick() })
  assert.deepEqual([own.value, new w.FormData(form).get('at')], ['9:00 AM', '09:00'])
  await act(async () => view.unmount())
})

test('in a bar the field has the height of the bar', () => {
  const css = readFileSync(new URL('./ui/lib/time-picker.css', import.meta.url), 'utf8')
  assert.match(css, /\.r-toolbar > \.ui-time \{ --ui-field-h: var\(--ui-bar-h, 0px\);/)
  assert.match(css, /min-block-size: max\(var\(--ui-field-h, 0px\), var\(--ui-field\)\)/)
})

test('the list opened in a dialog that is still opening takes its place again when the dialog stands, and not once it is closed', { skip }, async () => {
  const box = root().appendChild(doc.createElement('div')), view = box.appendChild(lib['time-picker'].timePicker({ label: 'Time', defaultValue: '09:00', locale: 'en-US' }))
  const list = view.querySelector('.ui-time-pop > .ui-menu'), at = () => [list.style.left, list.style.top]
  Object.defineProperty(doc.documentElement, 'clientWidth', { value: 1024, configurable: true })
  Object.defineProperty(list, 'offsetWidth', { value: 160 })
  let ends, right = 591.5, bottom = 426.5
  view.getBoundingClientRect = () => ({ left: right - 174, right, top: bottom - 40, bottom, width: 174, height: 40 })
  box.getAnimations = () => [{ finished: new Promise(() => {}) }, { finished: new Promise(done => { ends = done }) }]
  await tick()
  view.open()
  await tick()
  assert.deepEqual(at(), ['431.5px', '426.5px'], 'at once, where the field is now')
  ;[right, bottom] = [600, 429]
  ends()
  await tick()
  assert.deepEqual(at(), ['440px', '429px'], 'then where it stands')
  view.close()
  await tick()
  view.open()
  await tick()
  view.close()
  await tick()
  right = 900
  ends()
  await tick()
  assert.deepEqual(at(), ['440px', '429px'], 'a closed list is left alone')
  delete doc.documentElement.clientWidth
  view.dispose()
  box.remove()
})

test('the chosen time opens on the middle of the list, at a whole point', { skip }, async () => {
  const view = root().appendChild(lib['time-picker'].timePicker({ label: 'Time', defaultValue: '09:00', locale: 'en-US' })), list = view.querySelector('.ui-time-pop > .ui-menu')
  Object.defineProperty(list, 'offsetHeight', { value: 300 })
  const sizes = { offsetTop: 1034, offsetHeight: 29 }, was = Object.getOwnPropertyDescriptor(w.HTMLElement.prototype, 'offsetHeight'), top = Object.getOwnPropertyDescriptor(w.HTMLElement.prototype, 'offsetTop')
  for (const name in sizes) Object.defineProperty(w.HTMLElement.prototype, name, { configurable: true, get() { return this.matches('[data-active]') ? sizes[name] : 0 } })
  view.open()
  await tick()
  assert.equal(list.scrollTop, 899, '898.5, which WebKit would cut to 898')
  // The list cuts its rows 6 inside its edge: they are seen through 288 of its 300, counted from there.
  Object.defineProperty(list, 'clientHeight', { value: 288 })
  const key = name => view.querySelector('input').dispatchEvent(new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
  sizes.offsetTop = 1300
  key('ArrowDown')
  await tick()
  assert.equal(list.scrollTop, 1041, 'the row the keys reach ends where the rows are cut')
  sizes.offsetTop = 900
  key('ArrowUp')
  await tick()
  assert.equal(list.scrollTop, 900, 'and begins there')
  const css = readFileSync(new URL('./ui/lib/time-picker.css', import.meta.url), 'utf8')
  assert.match(css, /forced-colors: none\) \{ \.ui-time-pop > \.ui-menu \{ border: 0 solid transparent; border-block-width: var\(--ui-menu-pad\); padding-block: 0/, 'no border that forced colours would paint')
  view.close()
  await tick()
  Object.defineProperty(w.HTMLElement.prototype, 'offsetHeight', was)
  Object.defineProperty(w.HTMLElement.prototype, 'offsetTop', top)
  view.dispose()
  view.remove()
})
