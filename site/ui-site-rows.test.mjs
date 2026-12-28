// Errors in front of a log list, the result line of a field and of a setting row, the second control of a row
// and the code check, without a browser: node --test site/ui-site-rows.test.mjs
// The DOM is jsdom, found as in ui-status.test.mjs. jsdom has no layout: the list of lines is given 600 by 300 px.
// Real layout, the engines, colours, real keys and speech are checked in a browser before a release.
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

let lib, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-site-rows-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { constructor(report) { this.report = report } observe(el) { queueMicrotask(() => this.report([{ target: el, contentRect: { width: 600, height: 300 }, borderBoxSize: [{ inlineSize: 600, blockSize: 300 }], contentBoxSize: [{ inlineSize: 600, blockSize: 300 }] }], this)) } unobserve() {} disconnect() {} }
  Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return this.classList.contains('ui-virtual-list') ? 300 : 0 } })
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return this.classList.contains('ui-virtual-list') ? 600 : 0 } })
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), ResizeObserver: w.ResizeObserver,
    MutationObserver: w.MutationObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w), IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['log-list', 'form-field', 'settings', 'code-check', 'react-shell', 'react-dialogs', 'react-settings', 'react-status']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
const $ = (el, selector) => el.querySelector(selector)
const $$ = (el, selector) => [...el.querySelectorAll(selector)]
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }))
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

const LINES = Array.from({ length: 60 }, (_, i) => ({ id: 'l' + i, time: '14:31:' + String(i).padStart(2, '0'), part: i % 2 ? 'Server' : 'Page', level: i === 7 ? 'error' : 'info', text: 'Line ' + i }))
const ERRORS = [
  { id: 'e2', text: 'TypeError: menu.items is undefined', part: 'Page', note: 'last at 14:31:07 · src/Menu.svelte:14', count: 14 },
  { id: 'e1', text: 'Could not resolve \'./parts/Drawer.svelte\'', part: 'Server', note: '14:31:02', count: 1 },
]

test('log list: errors stand in a block of their own before the lines, each with part, note, count and one button', { skip }, async () => {
  const seen = []
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, errors: ERRORS, errorAction: { label: 'Ask to fix', action: 'context.attach', args: { thread: 't1' } }, onErrorAction: (...args) => seen.push(args) }))
  await sleep(40)
  const block = $(view, '.ui-log-errors'), rows = $$(block, '.ui-log-error'), title = $(block, '.ui-log-errors-title')
  // Before the lines and outside the list that scrolls: it stays while they move.
  assert.equal(view.firstElementChild, block)
  assert.equal(block.nextElementSibling, $(view, '.ui-log-rows'))
  assert.equal(block.contains($(view, '.ui-virtual-list')), false)
  assert.deepEqual([block.localName, block.getAttribute('aria-labelledby'), title.textContent], ['section', title.id, '2 errors'])
  assert.deepEqual(rows.map(row => $(row, 'small').textContent), ['Page · last at 14:31:07 · src/Menu.svelte:14 · 14 times', 'Server · 14:31:02'])
  assert.deepEqual(rows.map(row => $(row, '.ui-log-error-what').textContent), ['Error: TypeError: menu.items is undefined', 'Error: Could not resolve \'./parts/Drawer.svelte\''])
  assert.ok(rows.every(row => $(row, '.ui-log-sign').getAttribute('aria-hidden') === 'true' && $(row, '.ui-log-sign svg')))
  const buttons = $$(block, 'button')
  assert.deepEqual(buttons.map(b => [b.textContent, b.getAttribute('aria-label'), b.dataset.action, b.dataset.args, b.dataset.size]), [
    ['Ask to fix', 'Ask to fix: TypeError: menu.items is undefined', 'context.attach', '{"thread":"t1","error":"e2"}', 'small'],
    ['Ask to fix', 'Ask to fix: Could not resolve \'./parts/Drawer.svelte\'', 'context.attach', '{"thread":"t1","error":"e1"}', 'small'],
  ])
  // With buttons the list is no Tab stop of its own.
  assert.equal($(block, 'ul').hasAttribute('tabindex'), false)
  press(buttons[1])
  assert.deepEqual(seen, [['e1', { action: 'context.attach', args: { thread: 't1', error: 'e1' } }]])

  // A filter gives fewer lines: the block and its rows are the same elements.
  view.update({ lines: LINES.filter(line => line.part === 'Server') })
  await sleep(40)
  assert.deepEqual([$(view, '.ui-log-errors'), ...$$(view, '.ui-log-error')], [block, ...rows])
  // The same error again changes its row in place; a new one comes first.
  view.update({ errors: [{ id: 'e3', text: 'New' }, { ...ERRORS[0], count: 15 }, ERRORS[1]] })
  await tick()
  const next = $$(view, '.ui-log-error')
  assert.deepEqual([next.length, next[1], next[2], $(next[1], 'small').textContent, title.textContent, $(next[0], 'small').textContent],
    [3, rows[0], rows[1], 'Page · last at 14:31:07 · src/Menu.svelte:14 · 15 times', '3 errors', ''])
  view.update({ errors: [] })
  await tick()
  assert.deepEqual([$(view, '.ui-log-errors'), view.firstElementChild], [null, $(view, '.ui-log-rows')])
})

test('log list: without errors nothing changes, and errors without a button can be scrolled by keys', { skip }, async () => {
  const plain = put(lib['log-list'].logList({ label: 'Lines', lines: LINES }))
  await sleep(40)
  assert.deepEqual([$(plain, '.ui-log-errors'), plain.firstElementChild.className], [null, 'ui-log-rows'])
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, errors: ERRORS, labels: { logErrors: n => n + ' errors, newest first' } }))
  const list = $(view, '.ui-log-error-list')
  assert.deepEqual([list.tabIndex, list.getAttribute('role'), $(view, '.ui-log-errors button'), $(view, '.ui-log-errors-title').textContent], [0, 'list', null, '2 errors, newest first'])
  // A locked button keeps its place and does nothing.
  const seen = []
  view.update({ errorAction: { label: 'Ask to fix', disabled: true }, onErrorAction: id => seen.push(id) })
  await tick()
  const button = $(view, '.ui-log-errors button')
  press(button)
  assert.deepEqual([button.getAttribute('aria-disabled'), list.hasAttribute('tabindex'), seen], ['true', false, []])
})

test('LogList: the React form draws the same block, on the server too', { skip }, async () => {
  const { LogList } = lib['react-shell'], seen = []
  const props = { label: 'Lines', lines: LINES, errors: ERRORS, errorAction: { label: 'Ask to fix' }, onErrorAction: (...args) => seen.push(args) }
  const html = server.renderToString(h(LogList, props))
  assert.match(html, /class="ui-log-errors"[^>]*>.*2 errors.*14 times/s)
  const { host } = await mount(h(LogList, props))
  const view = put(lib['log-list'].logList(props))
  const strip = el => el.outerHTML.replace(/ (id|aria-labelledby)="[^"]*"/g, '')
  assert.equal(strip($(host, '.ui-log-errors')), strip($(view, '.ui-log-errors')))
  await act(async () => press($$(host, '.ui-log-errors button')[0]))
  assert.deepEqual(seen, [['e2']])
})

test('log list: when an error leaves with the focus, the next button has it, then the lines; a focus elsewhere stays', { skip }, async () => {
  const { LogList } = lib['react-shell'], three = [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }]
  const props = { label: 'Lines', lines: LINES, errors: three, errorAction: { label: 'Ask to fix' } }
  const strict = errors => h(React.StrictMode, null, h(LogList, { ...props, errors }))
  const dom = put(lib['log-list'].logList(props)), react = await mount(strict(three))
  const forms = [[dom, async errors => { dom.update({ errors }); await sleep(20) }], [react.host, errors => react.render(strict(errors))]]
  for (const [view, set] of forms) {
    await sleep(40)
    const name = () => doc.activeElement.getAttribute('aria-label')
    $$(view, '.ui-log-error > button')[1].focus()
    await set([three[0], three[2]])
    assert.equal(name(), 'Ask to fix: C')
    await set([three[0]])
    assert.equal(name(), 'Ask to fix: A')
    await set([])
    assert.ok(doc.activeElement.closest('.ui-log-rows') && view.contains(doc.activeElement))
    doc.activeElement.blur()
    await set(three)
    await set([three[0]])
    assert.equal(doc.activeElement, doc.body)
  }
})

test('log list: a line and an error that arrive together do not stop the log from following', { skip }, async () => {
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, live: true, errors: [] }))
  await sleep(40)
  const box = $(view, '.ui-virtual-list'), scrolled = async () => { box.dispatchEvent(new w.Event('scroll')); await tick() }
  // The block took 120 of the 300 px, and the list scrolled for the new line before it was told of its new height.
  Object.defineProperty(box, 'scrollHeight', { configurable: true, value: 1440 })
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 180 })
  box.scrollTop = 1140
  await scrolled()
  assert.equal(view.hasAttribute('data-paused'), false)
  // The same place in a list of the known height is a reader who scrolled up.
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 300 })
  box.scrollTop = 900
  await scrolled()
  assert.equal(view.hasAttribute('data-paused'), true)
})

test('log list: a reader who comes back to the end by hand and scrolls up at once is away again', { skip }, async () => {
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, live: true }))
  await sleep(40)
  const box = $(view, '.ui-virtual-list'), paused = () => view.hasAttribute('data-paused')
  const to = async y => { box.scrollTop = y; box.dispatchEvent(new w.Event('scroll')); await tick() }
  let height = 1440
  Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => height })
  await to(600)
  assert.equal(paused(), true)
  view.update({ lines: [...LINES, ...LINES.map(line => ({ ...line, id: 'more' + line.id }))] })
  height = 2880
  await sleep(20)
  await to(2580)
  assert.equal(paused(), false)
  await to(2000)
  assert.equal(paused(), true)
})

test('log list: when the errors leave, the higher list is still at its end and the next line is followed', { skip }, async () => {
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, live: true, errors: ERRORS }))
  await sleep(40)
  const box = $(view, '.ui-virtual-list')
  // 420 px high now, scrolled to the end of its 1440 by the engine; the observer has reported 300 so far.
  Object.defineProperty(box, 'clientHeight', { configurable: true, value: 420 })
  box.scrollTop = 1020
  box.dispatchEvent(new w.Event('scroll'))
  view.update({ errors: [], lines: [...LINES, { ...LINES[0], id: 'new' }] })
  await sleep(20)
  assert.equal(box.scrollTop, 61 * 24 - 300)
})

test('log list: a key held down on an error is one press, and without lines the block has all the room', { skip }, async () => {
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: LINES, errors: ERRORS, errorAction: { label: 'Ask to fix' } }))
  const button = $(view, '.ui-log-error > button'), block = $(view, '.ui-log-errors')
  const stopped = repeat => {
    const event = new w.KeyboardEvent('keydown', { key: 'Enter', repeat, bubbles: true, cancelable: true })
    button.dispatchEvent(event)
    return event.defaultPrevented
  }
  assert.deepEqual([stopped(false), stopped(true)], [false, true])
  assert.equal(block.hasAttribute('data-only'), false)
  view.update({ lines: [] })
  await tick()
  assert.deepEqual([$(view, '.ui-log-errors'), block.hasAttribute('data-only')], [block, true])
  assert.match(css('log-list.css'), /\.ui-log-errors\[data-only\] \{ max-block-size: none \}/)
})

test('log list: the styles keep the block in view and let long texts wrap', () => {
  const sheet = css('log-list.css')
  assert.match(sheet, /\.ui-log-errors \{[^}]*max-block-size: 45%/)
  assert.match(sheet, /\.ui-log-error-list \{[^}]*overflow: hidden auto/)
  assert.match(sheet, /\.ui-log-error-what \{[^}]*overflow-wrap: anywhere/)
  // The spoken word is positioned: its row holds it, or the page around the list would grow.
  assert.match(sheet, /\.ui-log-error-what \{ position: relative;/)
  assert.match(sheet, /@import "\.\/spinner\.css"/)
})

const PASSED = { tone: 'passed', text: 'Read and write passed · it answers in 3 ms' }
const WORKING = { tone: 'working', text: 'Testing the store…' }
const FAILED = { tone: 'failed', text: 'The store did not answer.' }

test('form field: a result lies over the hint under the control, describes the control and is a polite live region', { skip }, async () => {
  const { formField } = lib['form-field']
  // Without the option nothing is added.
  const plain = put(formField({ label: 'File', hint: 'Ends in .sqlite' }))
  assert.deepEqual([$(plain, '.ui-result'), $(plain, '.ui-under'), $(plain, '.ui-field-hint').id, $(plain, 'input').getAttribute('aria-describedby')], [null, null, $(plain, '.ui-field-hint').id, $(plain, '.ui-field-hint').id])
  assert.ok($(plain, '.ui-field-hint').id)

  const view = put(formField({ label: 'File', hint: 'Ends in .sqlite', result: null }))
  const input = $(view, 'input'), hint = $(view, '.ui-field-hint'), line = $(view, '.ui-result'), text = $(hint, '.ui-under-text')
  // The line is there before its text, inside the cell of the hint, and the hint still describes the control.
  assert.deepEqual([line.parentNode, line.getAttribute('role'), line.childNodes.length, hint.classList.contains('ui-under'), text.textContent, input.getAttribute('aria-describedby')], [hint, 'status', 0, true, 'Ends in .sqlite', text.id])
  view.update({ result: WORKING })
  await tick()
  assert.deepEqual([$(view, '.ui-result'), line.dataset.tone, $(line, '.ui-result-text').textContent, !!$(line, '.ui-result-mark .ui-spin'), $(line, '.ui-result-mark').getAttribute('aria-hidden'), input.getAttribute('aria-describedby')],
    [line, 'working', 'Testing the store…', true, 'true', line.id])
  // The hint stays in the document: it keeps the room.
  assert.equal($(hint, '.ui-under-text'), text)
  view.update({ result: PASSED })
  await tick()
  assert.deepEqual([$(view, '.ui-result'), line.dataset.tone, line.textContent, $(line, '.ui-spin'), !!$(line, '.ui-result-mark svg')], [line, 'passed', PASSED.text, null, true])
  // An error of the value is still an alert of its own and is read after the result.
  view.update({ result: FAILED, error: 'A file name has no slash.' })
  await tick()
  assert.deepEqual([line.dataset.tone, input.getAttribute('aria-describedby'), input.getAttribute('aria-invalid'), $(view, '.ui-field-error').getAttribute('role')], ['failed', line.id + ' ' + $(view, '.ui-field-error').id, 'true', 'alert'])
  view.update({ result: null, error: '' })
  await tick()
  assert.deepEqual([$(view, '.ui-result'), line.childNodes.length, line.hasAttribute('data-tone'), input.getAttribute('aria-describedby')], [line, 0, false, text.id])
})

test('form field: with the hint above, or without one, the result is a line of its own; a custom control is kept in step', { skip }, async () => {
  const { formField } = lib['form-field']
  const above = put(formField({ label: 'File', hint: 'Ends in .sqlite', hintPlace: 'above', result: PASSED }))
  const hint = $(above, '.ui-field-hint'), line = $(above, '.ui-result')
  assert.deepEqual([line.parentNode, line.previousElementSibling, hint.classList.contains('ui-under'), $(above, 'input').getAttribute('aria-describedby')], [above, hint, false, hint.id + ' ' + line.id])
  const bare = put(formField({ label: 'File', result: PASSED }))
  assert.deepEqual([$(bare, '.ui-field-hint'), $(bare, '.ui-result').parentNode, $(bare, 'input').getAttribute('aria-describedby')], [null, bare, $(bare, '.ui-result').id])
  const select = doc.createElement('select')
  const custom = put(formField({ label: 'Store', hint: 'Where posts are kept', result: null, control: () => select }))
  assert.equal(select.getAttribute('aria-describedby'), $(custom, '.ui-under-text').id)
  custom.update({ result: WORKING })
  await tick()
  assert.equal(select.getAttribute('aria-describedby'), $(custom, '.ui-result').id)
})

test('FormField: the React form gives the same line, on the server too', { skip }, async () => {
  const { FormField } = lib['react-dialogs'], props = { label: 'File', hint: 'Ends in .sqlite', result: PASSED }
  assert.match(server.renderToString(h(FormField, props)), /class="ui-field-hint ui-under".*class="ui-under-text".*role="status".*data-tone="passed".*Read and write passed/s)
  const { host, render } = await mount(h(FormField, props))
  const view = put(lib['form-field'].formField(props))
  const strip = el => el.outerHTML.replace(/ (id|for|aria-describedby|aria-labelledby)="[^"]*"/g, '')
  assert.equal(strip($(host, '.ui-field')), strip(view))
  const line = $(host, '.ui-result')
  assert.equal($(host, 'input').getAttribute('aria-describedby'), line.id)
  await render(h(FormField, { ...props, result: null }))
  assert.deepEqual([$(host, '.ui-result'), line.childNodes.length, $(host, 'input').getAttribute('aria-describedby')], [line, 0, $(host, '.ui-under-text').id])
})

test('settings row: a result lies over the hint in the same small element and describes the controls of the row', { skip }, async () => {
  const { settingsRow } = lib.settings
  const control = () => { const el = doc.createElement('select'); el.setAttribute('aria-label', 'Store'); el.setAttribute('aria-describedby', 'own'); return el }
  const plain = put(settingsRow({ title: 'Store', hint: 'Where posts are kept', control: control() }))
  assert.deepEqual([$(plain, 'small').outerHTML, $(plain, 'select').getAttribute('aria-describedby')], ['<small>Where posts are kept</small>', 'own'])

  const select = control(), test = doc.createElement('button')
  const row = put(settingsRow({ title: 'Store', hint: 'Where posts are kept', control: [select, test], result: null }))
  const small = $(row, '.r-setting-label > small'), line = $(small, '.ui-result')
  assert.deepEqual([small.className, $(small, '.ui-under-text').textContent, line.localName, line.getAttribute('role'), line.childNodes.length, select.getAttribute('aria-describedby'), test.hasAttribute('aria-describedby')],
    ['ui-under', 'Where posts are kept', 'span', 'status', 0, 'own', false])
  row.update({ result: WORKING })
  await tick()
  assert.deepEqual([$(row, '.ui-result'), line.dataset.tone, line.textContent, select.getAttribute('aria-describedby'), test.getAttribute('aria-describedby')], [line, 'working', WORKING.text, 'own ' + line.id, line.id])
  row.update({ result: PASSED })
  await tick()
  assert.deepEqual([line.dataset.tone, !!$(line, 'svg'), select.getAttribute('aria-describedby')], ['passed', true, 'own ' + line.id])
  row.update({ result: null })
  await tick()
  assert.deepEqual([$(row, '.ui-result'), line.childNodes.length, select.getAttribute('aria-describedby'), test.hasAttribute('aria-describedby')], [line, 0, 'own', false])
  assert.equal($(small, '.ui-under-text').hasAttribute('data-covered'), false)
  // Without a hint the small element holds the result alone.
  const bare = put(settingsRow({ title: 'Store', control: control(), result: FAILED }))
  assert.deepEqual([$(bare, 'small > .ui-under-text'), $(bare, 'small > .ui-result').dataset.tone], [null, 'failed'])
})

test('SettingsRow: the React form gives the same row, ties its controls and still hands out its element', { skip }, async () => {
  const { SettingsRow } = lib['react-settings'], ref = { current: null }
  const props = { title: 'Store', hint: 'Where posts are kept', result: PASSED }
  const control = h('button', { type: 'button', 'aria-describedby': 'own' }, 'Test')
  assert.match(server.renderToString(h(SettingsRow, { ...props, control })), /<small class="ui-under"><span class="ui-under-text" data-covered="">Where posts are kept<\/span><span[^>]*role="status"[^>]*data-tone="passed"/)
  const { host, render } = await mount(h(SettingsRow, { ...props, control, ref }))
  const line = $(host, '.ui-result'), button = $(host, 'button')
  assert.deepEqual([ref.current, button.getAttribute('aria-describedby')], [$(host, '.r-setting'), 'own ' + line.id])
  await render(h(SettingsRow, { ...props, result: null, control, ref }))
  assert.deepEqual([$(host, '.ui-result'), button.getAttribute('aria-describedby')], [line, 'own'])
  // A row without the option is the markup it was.
  assert.equal(server.renderToStaticMarkup(h(SettingsRow, { title: 'Store', hint: 'Where posts are kept' })), '<div class="r-setting" data-component="Setting"><div class="r-setting-label">Store<small>Where posts are kept</small></div></div>')
})

test('settings row: a field that writes its own descriptions is tied to the result of the row again when it is reached', { skip }, async () => {
  const file = lib['form-field'].formField({ label: 'File', labelHidden: true, value: 'a' })
  const row = put(lib.settings.settingsRow({ title: 'Store', hint: 'Where', result: PASSED, control: file }))
  const input = $(file, 'input'), line = $(row, '.ui-result'), error = $(file, '.ui-field-error')
  file.update({ error: 'A file name has no slash.' })
  await tick()
  input.focus()
  assert.deepEqual(input.getAttribute('aria-describedby').split(' '), [error.id, line.id])
  row.update({ result: null })
  await tick()
  assert.equal(input.getAttribute('aria-describedby'), error.id)
})

test('result line: both lie in one cell, the hint keeps its room, and the two style sheets bring the rules', () => {
  const sheet = css('result-line.css')
  assert.match(sheet, /\.ui-under > \.ui-under-text \{ grid-area: 1 \/ 1 \}/)
  assert.match(sheet, /\.ui-under > \.ui-result \{ grid-area: 1 \/ 1 \}/)
  // Not by :has(:empty): WebKit 17.4 does not show the hint again when the result has gone.
  assert.match(sheet, /\.ui-under-text\[data-covered\] \{ visibility: hidden \}/)
  assert.doesNotMatch(sheet.replace(/\/\*[^]*?\*\//g, ''), /:has\(/)
  // The waiting line takes no room and stays a live region that a reader knows: display: none would hide it from speech.
  assert.match(sheet, /\.ui-result:empty \{ position: absolute \}/)
  assert.doesNotMatch(sheet, /\.ui-result[^{]*\{[^}]*display: none/)
  for (const file of ['form-field.css', 'settings.css']) assert.match(css(file), /^@import "\.\/result-line\.css";/)
})

test('settings row: a second control stands under the first, each in a named group, and comes and goes without touching the first', { skip }, async () => {
  const { settingsRow } = lib.settings
  const select = doc.createElement('select'), test = doc.createElement('button'), file = doc.createElement('input')
  let disposed = 0
  select.dispose = () => disposed++
  const row = put(settingsRow({ title: 'Store', hint: 'Where posts are kept', control: [select, test], controlLabel: 'Store', controlBelow: file, controlBelowLabel: 'File name of the store', result: null }))
  const box = $(row, ':scope > .pf-control'), [first, second] = box.children
  assert.deepEqual([box.dataset.stack, box.children.length, first.className, first.getAttribute('role'), first.getAttribute('aria-label'), [...first.children], second.getAttribute('role'), second.getAttribute('aria-label'), [...second.children]],
    ['', 2, 'pf-control-part', 'group', 'Store', [select, test], 'group', 'File name of the store', [file]])
  // Another store needs no file name: the second part leaves, the first one and its controls are the same elements.
  row.update({ controlBelow: null })
  await tick()
  assert.deepEqual([$(row, ':scope > .pf-control'), [...box.children], [...first.children], disposed], [box, [first], [select, test], 0])
  row.update({ controlBelow: file, result: { tone: 'working', text: 'Testing…' } })
  await tick()
  const id = $(row, '.ui-result').id
  assert.deepEqual([box.children.length, box.children[0], box.children[1].firstChild, [select, test, file].map(el => el.getAttribute('aria-describedby'))], [2, first, file, [id, id, id]])
  // Without the option the control is the one box it was, and without names there are no groups.
  const plain = put(settingsRow({ title: 'Store', control: doc.createElement('select') }))
  assert.deepEqual([$(plain, '.pf-control').hasAttribute('data-stack'), $(plain, '.pf-control-part')], [false, null])
  const bare = put(settingsRow({ title: 'Store', control: doc.createElement('select'), controlBelow: doc.createElement('input') }))
  assert.deepEqual($$(bare, '.pf-control-part').map(el => [el.hasAttribute('role'), el.hasAttribute('aria-label')]), [[false, false], [false, false]])
})

test('SettingsRow: the React form stacks the same way, and the styles put the second control under the first', { skip }, async () => {
  const { SettingsRow } = lib['react-settings']
  const props = { title: 'Store', control: h('select', { 'aria-label': 'Store' }), controlLabel: 'Store', controlBelow: h('input', { 'aria-label': 'File name' }), controlBelowLabel: 'File name of the store' }
  assert.equal(server.renderToStaticMarkup(h(SettingsRow, props)),
    '<div class="r-setting" data-component="Setting"><div class="r-setting-label">Store</div><div class="pf-control" data-stack=""><div class="pf-control-part" role="group" aria-label="Store"><select aria-label="Store"></select></div><div class="pf-control-part" role="group" aria-label="File name of the store"><input aria-label="File name"/></div></div></div>')
  const { host, render } = await mount(h(SettingsRow, props))
  const select = $(host, 'select')
  await render(h(SettingsRow, { ...props, controlBelow: null }))
  assert.deepEqual([$(host, 'select'), $$(host, '.pf-control-part').length, $(host, 'input')], [select, 1, null])
  const sheet = css('settings.css')
  assert.match(sheet, /\.rx2 \.pf-control\[data-stack\] \{ flex-direction: column; align-items: flex-end; gap: var\(--ui-unit\) \}/)
  assert.match(sheet, /@container pf \(max-width: 580px\) \{[^@]*\.rx2 \.pf-control\[data-stack\] \{ align-items: flex-start \}/)
})

test('code check: one word to see and to select, each character by itself to hear, and a slot for the answers', { skip }, async () => {
  const { codeCheck } = lib['code-check']
  const refuse = doc.createElement('button'), allow = doc.createElement('button')
  const view = put(codeCheck({ label: 'Check on the other Mac', code: '7F3A', actions: [refuse, allow] }))
  const [label, code, said, answers] = view.children
  assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), label.textContent, label.getAttribute('aria-hidden')], ['group', 'Check on the other Mac', 'Check on the other Mac', 'true'])
  // One text node, hidden from speech and kept out of translation; the spoken form stands beside it.
  assert.deepEqual([code.childNodes.length, code.textContent, code.getAttribute('aria-hidden'), code.getAttribute('translate'), said.className, said.textContent], [1, '7F3A', 'true', 'no', 'ui-spoken', '7, F, 3, A'])
  assert.deepEqual([answers.className, [...answers.children]], ['ui-code-check-actions', [refuse, allow]])
  view.update({ code: 'K2🙂9', actions: undefined })
  await tick()
  assert.deepEqual([view.children.length, view.children[1], code.textContent, said.textContent, $(view, '.ui-code-check-actions')], [3, code, 'K2🙂9', 'K, 2, 🙂, 9', null])
})

test('CodeCheck: the React form is the same markup, and the styles select the word as one and give the host the width', { skip }, async () => {
  const { CodeCheck } = lib['react-status'], ref = { current: null }
  const props = { label: 'Check on the other Mac', code: '7F3A' }
  const html = server.renderToStaticMarkup(h(CodeCheck, { ...props, actions: h('button', { type: 'button' }, 'Allow') }))
  assert.equal(html, '<div class="ui-code-check" role="group" aria-label="Check on the other Mac"><span class="ui-code-check-label" aria-hidden="true">Check on the other Mac</span><span class="ui-code-check-code" aria-hidden="true" translate="no">7F3A</span><span class="ui-spoken">7, F, 3, A</span><div class="ui-code-check-actions"><button type="button">Allow</button></div></div>')
  const { host } = await mount(h(CodeCheck, { ...props, ref, className: 'mine' }))
  const view = put(lib['code-check'].codeCheck({ ...props, className: 'mine' }))
  assert.deepEqual([$(host, '.ui-code-check').outerHTML, ref.current], [view.outerHTML, $(host, '.ui-code-check')])
  const sheet = css('code-check.css')
  assert.match(sheet, /^:where\(\.ui-code-check\) \{ inline-size: 100% \}$/m)
  assert.match(sheet, /\.ui-code-check-code \{[^}]*font: 590 40px\/48px var\(--ui-code\)[^}]*user-select: all; -webkit-user-select: all \}/)
  assert.match(sheet, /\.ui-code-check > \.ui-spoken \{ user-select: none; -webkit-user-select: none \}/)
})
