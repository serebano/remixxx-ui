// Status block, progress, log block, step list, action bar, spinner and fact list, without a browser:
// node --test site/ui-status.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then node_modules next to this file, then the
// dashboard of the Tauri worktree. Without them only the tests that need no document run, and the others are
// skipped with a note. Real layout, both engines, colours and the keyboard are checked by the page named in SHELL.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as words from './ui/lib/labels.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const sleep = ms => new Promise(done => setTimeout(done, ms))
const tick = () => sleep(0)
const frame = () => sleep(40)

let lib, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-status-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // What jsdom lacks for the virtual list: it has no layout, so the list is given a view of 300 px.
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
  for (const name of ['labels', 'status-block', 'progress', 'log-block', 'step-list', 'action-bar', 'spinner', 'fact-list', 'list-foot', 'log-list', 'react-status', 'react-shell']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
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
const press = (el, more) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, ...more }))
const text = (el, selector) => [...el.querySelectorAll(selector)].map(node => node.textContent)
const $ = (el, selector) => el.querySelector(selector)
// The same tree from both forms: tags, attributes and text, without the IDs each form makes for itself.
function shape(node) {
  if (node.nodeType === 3) return node.data
  const attrs = {}
  for (const { name, value } of node.attributes) {
    if (name === 'value' && value === '') continue // React writes the empty value of a field as an attribute
    if (name === 'style') { attrs.style = value.replace(/\s+/g, '').replace(/;$/, ''); continue }
    attrs[name] = ['id', 'aria-labelledby', 'aria-controls', 'aria-describedby'].includes(name) ? '#' : value
  }
  const kids = [...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)
  return [node.localName, Object.fromEntries(Object.entries(attrs).sort()), ...kids]
}
const steps = [
  { id: 'files', label: 'Checked the files', state: 'done' },
  { id: 'load', label: 'Loading the model', detail: 'Part 2 of 4', state: 'running' },
  { id: 'check', label: 'Checking the result', state: 'waiting' },
]
const lines = count => Array.from({ length: count }, (_, i) => 'line ' + i)

test('labels: the words of this batch are built in and can be replaced', () => {
  const all = words.labels()
  assert.deepEqual([all.stop, all.stopping, all.copyLog, all.copied, all.searchLog], ['Stop', 'Stopping…', 'Copy log', 'Copied', 'Search the log'])
  assert.equal(all.progressOf('58', '99', 'MB'), '58 of 99 MB')
  assert.equal(all.progressOf('3', '5', ''), '3 of 5')
  assert.equal(all.timeLeft('40 seconds'), 'about 40 seconds left')
  assert.deepEqual([all.logLines(1), all.logLines(42)], ['Log · 1 line', 'Log · 42 lines'])
  assert.deepEqual(Object.keys(all.stepStates), ['done', 'ok', 'running', 'waiting', 'failed', 'missing', 'skipped', 'stopped', 'planned'])
  words.setLabels({ stop: 'Anhalten' })
  assert.equal(words.labels().stop, 'Anhalten')
  words.setLabels({ stop: undefined })
  assert.equal(words.labels().stop, 'Stop')
})

test('package: every part has its entry, its style sheet and its types', () => {
  const pkg = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  for (const name of ['status-block', 'progress', 'log-block', 'step-list', 'action-bar', 'spinner', 'fact-list']) {
    assert.deepEqual(pkg.exports['./' + name], { types: `./${name}.d.ts`, default: `./${name}.js` })
    assert.equal(pkg.exports[`./${name}.css`], `./${name}.css`)
    for (const file of [name + '.js', name + '.d.ts', name + '.css']) assert.ok(existsSync(new URL('./ui/lib/' + file, import.meta.url)), file)
  }
  assert.deepEqual(pkg.exports['./react-status'], { types: './react-status.d.ts', default: './react-status.js' })
  assert.equal(pkg.dependencies, undefined, 'no runtime dependency')
})

test('sources: factories are marked pure, and only the log block asks for the virtual list, at run time', () => {
  for (const name of ['status-block', 'progress', 'log-block', 'step-list', 'action-bar', 'spinner', 'fact-list', 'react-status']) {
    const source = readFileSync(new URL(`./ui/lib/${name}.js`, import.meta.url), 'utf8')
    for (const made of source.match(/^export const \w+ = .*\b(dom|react)\(.*$/gm) || []) assert.match(made, /\/\* @__PURE__ \*\//, name + ': ' + made)
    assert.doesNotMatch(source, /^import .*virtual-list/m, name + ' must not import the virtual list statically')
  }
  assert.match(readFileSync(new URL('./ui/lib/log-block.js', import.meta.url), 'utf8'), /import\('\.\/virtual-list\.js'\)/)
})

test('status block: a failure is an alert with a heading, three lines, buttons and a closed log', { skip }, async () => {
  const pressed = []
  const view = put(lib['status-block'].statusBlock({
    title: 'Engine did not start', what: 'The file is incomplete.', safe: 'Nothing was changed.', next: 'Starting again takes 4 minutes.',
    actions: [{ id: 'start', label: 'Start engine', tone: 'primary' }, { id: 'logs', label: 'Open Logs', tone: 'ghost', disabled: true }],
    onAction: id => pressed.push(id), log: { lines: ['one', 'two'], source: 'engine' },
  }))
  assert.equal(view.localName, 'section')
  assert.equal(view.dataset.tone, 'error')
  const say = $(view, '.ui-status-say'), title = $(view, 'h2.ui-status-title')
  assert.equal(say.getAttribute('role'), 'alert')
  assert.deepEqual([...say.children].map(node => node.textContent), ['Engine did not start', 'The file is incomplete.'], 'only the headline and what happened are live')
  assert.equal(view.getAttribute('aria-labelledby'), title.id)
  assert.equal(title.tabIndex, -1)
  assert.deepEqual(text(view, '.ui-status-line'), ['The file is incomplete.', 'Nothing was changed.', 'Starting again takes 4 minutes.'])
  assert.equal($(view, '.ui-status-mark').dataset.mark, 'stopSign')
  view.focus()
  assert.equal(doc.activeElement, title, 'focus() puts the focus on the headline')
  const [start, logs] = view.querySelectorAll('.ui-status-actions > button')
  press(start); press(logs)
  assert.deepEqual(pressed, ['start'], 'a locked button reports nothing')
  assert.deepEqual([logs.getAttribute('aria-disabled'), logs.tabIndex, logs.disabled], ['true', 0, false], 'locked, but still a Tab stop')
  const log = $(view, '.ui-log')
  assert.equal($(log, '.ui-log-summary').textContent, 'Log · 2 lines')
  assert.equal($(log, '.ui-log-summary').getAttribute('aria-expanded'), 'false')
  assert.equal(log.dataset.source, 'engine')
  view.appendLog('three')
  await frame()
  assert.equal($(log, '.ui-log-summary').textContent, 'Log · 3 lines')
})

test('status block: every tone has its mark and its role, and the heading level is the host\'s', { skip }, async () => {
  const view = put(lib['status-block'].statusBlock({ title: 'State', tone: 'warning', level: 3 }))
  const seen = {}
  for (const tone of ['error', 'warning', 'question', 'running', 'paused', 'stopped', 'unknown', 'off', 'done', 'info']) {
    view.update({ tone })
    await tick()
    seen[tone] = [$(view, '.ui-status-say').getAttribute('role'), $(view, '.ui-status-mark').dataset.mark ?? ($(view, '.ui-status-mark > .ui-spin') ? 'busy' : 'none')]
  }
  assert.deepEqual(seen, {
    error: ['alert', 'stopSign'], warning: ['status', 'alert'], question: ['status', 'message'], running: ['status', 'busy'],
    paused: ['status', 'pause'], stopped: ['status', 'stop'], unknown: ['status', 'clock'], off: ['status', 'unlink'],
    done: ['status', 'circleCheck'], info: ['status', 'info'],
  })
  assert.equal($(view, '.ui-status-title').localName, 'h3')
  view.update({ tone: 'running', glyph: 'download' })
  await tick()
  assert.equal($(view, '.ui-status-mark').dataset.mark, 'download', 'a glyph of the host replaces the busy mark')
  view.update({ tone: undefined, glyph: undefined, level: undefined })
  await tick()
  assert.deepEqual([view.dataset.tone, $(view, '.ui-status-title').localName], ['error', 'h2'], 'undefined restores the defaults')
})

test('status block: an update changes in place and leaves the live part alone', { skip }, async () => {
  const list = lib['step-list'].stepList({ label: 'Steps', steps })
  const view = put(lib['status-block'].statusBlock({
    tone: 'running', title: 'Installing', what: 'Two parts.', content: list,
    progress: { label: 'Part 1', done: 1, total: 4, onStop() {} },
  }))
  const say = $(view, '.ui-status-say'), title = $(view, '.ui-status-title'), bar = $(view, '.ui-progress-bar'), stop = $(view, '.ui-progress-stop'), row = list.children[1]
  let spoken = 0
  new w.MutationObserver(records => { spoken += records.length }).observe(say, { subtree: true, childList: true, characterData: true, attributes: true })
  stop.focus()
  view.update({ progress: { label: 'Part 1', done: 2, total: 4, onStop() {}, stopping: true }, next: 'It ends by itself.' })
  list.update({ steps: steps.map(step => step.id === 'load' ? { ...step, state: 'done' } : step) })
  await tick()
  assert.equal(spoken, 0, 'progress, steps and the other lines do not touch the live part')
  assert.deepEqual([$(view, '.ui-status-say'), $(view, '.ui-status-title'), $(view, '.ui-progress-bar'), $(view, '.ui-progress-stop'), list.children[1]], [say, title, bar, stop, row], 'every element is the one from before')
  assert.equal(bar.getAttribute('aria-valuenow'), '50')
  assert.equal(doc.activeElement, stop, 'Stop keeps the focus while it turns into Stopping…')
  assert.deepEqual([stop.textContent, stop.getAttribute('aria-disabled')], ['Stopping…', 'true'])
  assert.equal($(view, '.ui-progress > [role=status]').textContent, 'Stopping…')
  assert.equal(row.dataset.state, 'done')
  view.update({ title: 'Installed', tone: 'done', progress: undefined })
  await tick()
  assert.ok(spoken > 0, 'a new headline is a change of the live part')
  assert.equal($(view, '.ui-progress'), null)
  assert.equal(list.isConnected, true, 'the content of the host stays')
})

test('status block: compact is one row without a heading or a log, with small buttons', { skip }, () => {
  const view = put(lib['status-block'].statusBlock({ compact: true, tone: 'warning', title: 'Its store does not answer', what: 'Posts are kept.', safe: 'Nothing is lost.', actions: [{ id: 'retry', label: 'Try now', name: 'Try now: Recipe box' }], log: { lines: ['x'] } }))
  assert.equal(view.localName, 'div')
  assert.equal(view.getAttribute('role'), 'group')
  assert.equal($(view, '.ui-status-title').localName, 'strong')
  assert.equal($(view, '.ui-status-what').localName, 'span')
  assert.equal($(view, '.ui-log'), null)
  const button = $(view, '.ui-status-actions > button')
  assert.deepEqual([button.dataset.size, button.getAttribute('aria-label'), button.textContent], ['small', 'Try now: Recipe box', 'Try now'])
  assert.equal(view.getAttribute('aria-labelledby'), $(view, '.ui-status-title').id)
})

test('status block: the log follows its options, and leaves with them', { skip }, async () => {
  const view = put(lib['status-block'].statusBlock({ title: 'Failed', log: { lines: ['a'], source: 'one', defaultOpen: true } }))
  const log = $(view, '.ui-log')
  assert.deepEqual(text(log, '.ui-log-line'), ['a'])
  view.update({ log: { lines: ['a', 'b'] } })
  await tick(); await tick()
  assert.equal($(view, '.ui-log'), log, 'the same log element')
  assert.equal(log.dataset.source, undefined, 'an option that is no longer passed goes back to its default')
  assert.deepEqual(text(log, '.ui-log-line'), ['a', 'b'])
  view.update({ log: undefined })
  await tick()
  assert.equal($(view, '.ui-log'), null)
  assert.equal(log.signal.aborted, true, 'the log that leaves is disposed')
  view.appendLog('late')
})

test('progress: amounts, time left, percent and a bar of unknown length', { skip }, async () => {
  const view = put(lib.progress.progress({ label: 'Engine, part 2 of 4', done: 58, total: 99, unit: 'MB', secondsLeft: 40 }))
  const bar = $(view, '[role=progressbar]'), line = () => $(view, '.ui-progress-text').textContent
  assert.equal(line(), '58 of 99 MB · about 40 seconds left')
  assert.deepEqual([bar.getAttribute('aria-label'), bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuetext')], ['Engine, part 2 of 4', '59', line()])
  assert.match(bar.firstChild.style.getPropertyValue('--ui-progress-value'), /^58\.58\d*%$/)
  assert.equal($(view, 'button'), null, 'no Stop without onStop')
  const shown = {}
  for (const [name, next] of Object.entries({
    minutes: { secondsLeft: 200 }, hours: { secondsLeft: 9000 }, detail: { detail: 'Garden notes', secondsLeft: undefined },
    percent: { done: undefined, total: undefined, detail: undefined, value: 39.4 }, unknown: { value: null }, over: { value: 250 },
    soFar: { value: undefined, done: 212, unit: 'pages' }, wait: { secondsLeft: null }, both: { total: 400 },
  })) {
    view.update(next)
    await tick()
    shown[name] = [line(), bar.getAttribute('aria-valuenow'), bar.hasAttribute('data-unknown')]
  }
  assert.deepEqual(shown, {
    minutes: ['58 of 99 MB · about 3 minutes left', '59', false], hours: ['58 of 99 MB · about 3 hours left', '59', false],
    detail: ['Garden notes · 58 of 99 MB', '59', false], percent: ['39%', '39', false], unknown: ['Working…', null, true], over: ['100%', '100', false],
    soFar: ['212 pages', null, true], wait: ['212 pages · working out the time left', null, true], both: ['212 of 400 pages · working out the time left', '53', false],
  })
})

test('progress: Stop reports once, then waits as Stopping…', { skip }, async () => {
  let stops = 0
  const view = put(lib.progress.progress({ label: 'Download', value: 10, stopName: 'Stop the download', onStop: () => stops++ }))
  const stop = $(view, 'button')
  assert.deepEqual([stop.textContent, stop.getAttribute('aria-label'), stop.dataset.tone], ['Stop', 'Stop the download', 'outline'])
  press(stop)
  view.update({ stopping: true })
  await tick()
  press(stop)
  assert.equal(stops, 1)
  assert.deepEqual([stop.textContent, stop.getAttribute('aria-label'), stop.getAttribute('aria-disabled'), stop.tabIndex], ['Stopping…', null, 'true', 0])
  view.update({ labels: { stop: 'Halt', stopping: 'Halting' }, stopping: false })
  await tick()
  assert.equal(stop.textContent, 'Halt')
})

test('log block: closed with its number, open with Copy log, the host\'s action and the lines', { skip }, async () => {
  const seen = []
  const view = put(lib['log-block'].logBlock({
    lines: ['14:20:00  Asked the engine', '', 'a'.repeat(400)], source: 'engine',
    actions: [{ id: 'reveal', label: 'Show in Finder', glyph: 'folderOpen', tone: 'ghost' }], onAction: (...args) => seen.push(args), onOpenChange: open => seen.push(['open', open]),
  }))
  const summary = $(view, '.ui-log-summary'), body = $(view, '.ui-log-body')
  assert.deepEqual([summary.textContent, summary.getAttribute('aria-expanded'), summary.getAttribute('aria-controls'), body.hidden], ['Log · 3 lines', 'false', body.id, true])
  assert.equal(view.querySelectorAll('.ui-log-line, .ui-log-tools, input').length, 0, 'closed: no lines, no tools, no search field')
  press(summary)
  await tick()
  assert.deepEqual([summary.getAttribute('aria-expanded'), body.hidden, view.hasAttribute('data-open')], ['true', false, true])
  assert.deepEqual(text(view, '.ui-log-tools > button'), ['Copy log', 'Show in Finder'])
  assert.equal($(view, 'input'), null, 'no search field unless asked for')
  const box = $(view, '.ui-log-lines')
  assert.deepEqual([box.getAttribute('role'), box.getAttribute('aria-label'), box.tabIndex], ['list', 'Log · 3 lines', 0])
  assert.deepEqual(text(view, '.ui-log-line').map(line => line.length), [26, 1, 400], 'an empty line keeps its height, a long line is whole')
  press(view.querySelectorAll('.ui-log-tools > button')[1])
  press(summary)
  await tick()
  assert.deepEqual(seen, [['open', true], ['reveal', 'engine'], ['open', false]])
  assert.equal(body.hidden, true)
})

test('log block: the host can own the open state', { skip }, async () => {
  const asked = []
  const view = put(lib['log-block'].logBlock({ lines: ['a'], open: false, onOpenChange: open => asked.push(open) }))
  press($(view, '.ui-log-summary'))
  await tick()
  assert.deepEqual([asked, $(view, '.ui-log-body').hidden], [[true], true], 'nothing changes until the host passes the value')
  view.update({ open: true })
  await tick()
  assert.equal($(view, '.ui-log-body').hidden, false)
})

test('log block: Copy log copies every line and says so, through the host or the clipboard', { skip }, async () => {
  const copied = []
  const view = put(lib['log-block'].logBlock({ lines: ['a', 'b'], source: 'setup', defaultOpen: true, search: true, onCopy: (...args) => { copied.push(args) } }))
  const input = $(view, 'input')
  input.value = 'b'
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  await tick()
  assert.deepEqual(text(view, '.ui-log-line'), ['b'])
  const copy = $(view, '.ui-log-tools > button')
  press(copy)
  await tick(); await tick()
  assert.deepEqual(copied, [['a\nb', 'setup']], 'also the lines the search hides')
  assert.deepEqual([copy.textContent, $(view, '.ui-log-body > [role=status]').textContent], ['Copied', 'Copied'])
  assert.equal($(view, '.ui-log-tools > button'), copy, 'the same button')
  view.update({ onCopy: () => Promise.reject(new Error('no')) })
  await tick()
  press(copy)
  await tick(); await tick()
  assert.equal($(view, '.ui-log-body > [role=status]').textContent, 'That didn’t work.')
  const wrote = []
  Object.defineProperty(w.navigator, 'clipboard', { configurable: true, value: { writeText: async value => { wrote.push(value) } } })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: w.navigator })
  view.update({ onCopy: undefined })
  await tick()
  press(copy)
  await tick(); await tick()
  assert.deepEqual(wrote, ['a\nb'])
})

test('log block: lines arrive through append, one change per frame, and the oldest go beyond the limit', { skip }, async () => {
  const view = put(lib['log-block'].logBlock({ lines: ['0', '1'], maxLines: 5, defaultOpen: true }))
  let changes = 0
  new w.MutationObserver(() => { changes++ }).observe(view, { subtree: true, childList: true, characterData: true })
  const first = view.querySelectorAll('.ui-log-line')[1]
  for (const line of ['2', '3', '4', '5']) view.append(line)
  assert.deepEqual(text(view, '.ui-log-line'), ['0', '1'], 'not before the frame')
  await frame()
  assert.equal(changes, 1, 'four appends, one change on screen')
  assert.deepEqual(text(view, '.ui-log-line'), ['1', '2', '3', '4', '5'])
  assert.equal(view.querySelector('.ui-log-line'), first, 'a line that stays keeps its element')
  assert.equal($(view, '.ui-log-summary').textContent, 'Log · 5 lines')
  view.update({ lines: ['0', '1'].slice() })
  await tick()
  assert.equal($(view, '.ui-log-summary').textContent, 'Log · 5 lines', 'an equal array is not a new log')
  view.update({ lines: ['new'] })
  await tick()
  assert.deepEqual(text(view, '.ui-log-line'), ['new'])
})

test('log block: a closed log draws no lines, and a long one uses the virtual list only once it is open', { skip }, async () => {
  const view = put(lib['log-block'].logBlock({ lines: lines(3000), search: true }))
  view.append('last')
  await frame()
  assert.equal($(view, '.ui-log-summary').textContent, 'Log · 3,001 lines')
  assert.equal(view.querySelectorAll('.ui-log-line, .ui-virtual-list').length, 0)
  press($(view, '.ui-log-summary'))
  await sleep(60)
  const list = $(view, '.ui-virtual-list')
  assert.ok(list, 'the virtual list took over')
  assert.equal(view.querySelectorAll('.ui-log-line').length, 0)
  assert.equal(list.getAttribute('aria-label'), 'Log · 3,001 lines')
  await sleep(60)
  const rows = view.querySelectorAll('.ui-virtual-row').length
  assert.ok(rows > 0 && rows < 200, `only rows near the view are mounted (${rows})`)
  const input = $(view, 'input')
  input.value = 'line 299'
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  await sleep(60)
  assert.deepEqual(text(view, '.ui-log-line'), ['line 299', ...Array.from({ length: 10 }, (_, i) => 'line 299' + i)], 'few hits are drawn as they are')
  assert.equal(list.signal.aborted, true, 'the list that leaves is disposed')
  press($(view, '.ui-log-summary'))
  await tick()
  assert.equal(view.querySelectorAll('.ui-log-line, .ui-virtual-list').length, 0)
})

test('step list: every state has a mark and a word, and a reason stands in place of the word', { skip }, () => {
  const all = ['done', 'ok', 'running', 'waiting', 'failed', 'missing', 'skipped', 'stopped']
  const view = put(lib['step-list'].stepList({ label: 'Checks', steps: all.map(state => ({ id: state, label: 'Step ' + state, state, ...(state === 'failed' ? { reason: 'Stopped at 9.2 of 17 GB', detail: 'No disk space' } : {}) })) }))
  assert.deepEqual([view.localName, view.getAttribute('role'), view.getAttribute('aria-label')], ['ol', 'list', 'Checks'])
  assert.deepEqual([...view.children].map(row => row.dataset.state), all, 'rows keep their order')
  assert.deepEqual(text(view, '.ui-step-word'), ['Done', 'OK', 'In progress', 'Waiting', 'Failed, ', 'Missing', 'Not run', 'Stopped'])
  assert.deepEqual([...view.children].map(row => $(row, '.ui-step-mark').dataset.mark ?? ($(row, '.ui-spin') ? 'busy' : 'ring')), ['circleCheck', 'circleCheck', 'busy', 'ring', 'stopSign', 'alert', 'ring', 'stop'])
  const failed = view.children[4]
  assert.equal(failed.textContent, 'Step failedNo disk spaceFailed, Stopped at 9.2 of 17 GB', 'label, detail, state word, reason')
  assert.ok($(failed, '.ui-step-word').classList.contains('ui-spoken'), 'the word is still read')
  assert.deepEqual([...view.children].map(row => row.getAttribute('aria-current')), [null, null, 'step', null, null, null, null, null])
  assert.ok([...view.querySelectorAll('.ui-step-mark')].every(mark => mark.getAttribute('aria-hidden') === 'true'))
})

test('step list: a plan has numbers, a step can hold something under it, and a stopped one is a square', { skip }, async () => {
  const link = Object.assign(doc.createElement('a'), { href: 'https://example.com/', textContent: 'What changes' })
  const plan = [{ id: 'a', label: 'Stop', state: 'done' }, { id: 'b', label: 'Copy', state: 'planned', reason: '224 KB', content: link }, { id: 'c', label: 'Switch', state: 'planned', content: 'Under it' }]
  const view = put(lib['step-list'].stepList({ label: 'Plan', steps: plan }))
  assert.deepEqual(text(view, '.ui-step-number'), ['2.', '3.'])
  assert.equal(view.querySelectorAll('.ui-step-ring').length, 0)
  assert.deepEqual([...view.querySelectorAll('.ui-step-word')].map(word => [word.textContent, word.classList.contains('ui-spoken')]), [['Done', false], ['Planned, ', true], ['Planned', true]])
  assert.deepEqual([...view.children].map(row => $(row, ':scope > .ui-step-more')?.textContent ?? null), [null, 'What changes', 'Under it'])
  assert.equal($(view, '.ui-step-more a'), link)
  view.update({ steps: plan.map(step => ({ ...step, state: 'running' })) })
  await tick()
  assert.deepEqual([$(view, '.ui-step-more a'), view.querySelectorAll('.ui-step-number').length], [link, 0], 'what is under a step stays when its state changes')
  // A host that gave its own words for the states before there was 'planned'.
  const { done, ok, running, waiting, failed, missing, skipped, stopped } = words.labels().stepStates
  const older = put(lib['step-list'].stepList({ label: 'Plan', steps: [plan[2]], labels: { stepStates: { done, ok, running, waiting, failed, missing, skipped, stopped } } }))
  assert.equal($(older, '.ui-step-word').textContent, 'Planned')
  assert.match(readFileSync(new URL('./ui/lib/step-list.css', import.meta.url), 'utf8'), /\[data-mark=stop\] path \{ fill: currentColor \}/)
})

test('step list: an update keeps every row, and the host can change the words', { skip }, async () => {
  const view = put(lib['step-list'].stepList({ label: 'Steps', steps }))
  const rows = [...view.children]
  view.update({ steps: [{ ...steps[0] }, { ...steps[1], state: 'failed', reason: 'No answer' }, { ...steps[2], state: 'skipped' }, { id: 'more', label: 'One more', state: 'waiting' }], labels: { stepStates: { skipped: 'Left out' } } })
  await tick()
  assert.deepEqual([...view.children].slice(0, 3), rows)
  assert.deepEqual(text(view, '.ui-step-word'), ['Done', 'Failed, ', 'Left out', 'Waiting'])
  assert.equal($(rows[1], '.ui-step-reason').textContent, 'No answer')
})

test('action bar: start, a reason and end, with one main button', { skip }, async () => {
  const pressed = []
  const view = put(lib['action-bar'].actionBar({
    label: 'Connect a store', start: [{ id: 'back', label: 'Back', glyph: 'chevronLeft', tone: 'ghost' }],
    end: [{ id: 'skip', label: 'Not now', tone: 'primary' }, { id: 'go', label: 'Connect', tone: 'primary', disabled: true }], reason: 'Enter the address.', onAction: id => pressed.push(id),
  }))
  assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.hasAttribute('data-pinned')], ['group', 'Connect a store', true])
  assert.deepEqual([...view.querySelectorAll('button')].map(button => [button.dataset.action, button.dataset.tone]), [['back', 'ghost'], ['skip', 'primary'], ['go', 'outline']], 'only the first primary button is primary')
  const why = $(view, '.ui-actions-reason'), [back, skipButton, go] = view.querySelectorAll('button')
  assert.deepEqual([why.textContent, why.getAttribute('role')], ['Enter the address.', 'status'])
  assert.deepEqual([go.getAttribute('aria-disabled'), go.getAttribute('aria-describedby'), go.tabIndex, go.disabled], ['true', why.id, 0, false], 'locked, focusable, and it gives its reason')
  assert.equal(skipButton.getAttribute('aria-describedby'), null)
  go.focus()
  assert.equal(doc.activeElement, go)
  for (const button of [back, go, skipButton]) press(button)
  assert.deepEqual(pressed, ['back', 'skip'])
  const repeat = new w.KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true, cancelable: true }), once = new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  skipButton.dispatchEvent(repeat); skipButton.dispatchEvent(once)
  assert.deepEqual([repeat.defaultPrevented, once.defaultPrevented], [true, false], 'a key that is held down is one press')
  view.update({ end: [{ id: 'skip', label: 'Not now', hidden: true }, { id: 'go', label: 'Connect', tone: 'primary' }], reason: undefined, pinned: false })
  await tick()
  assert.deepEqual([$(view, '.ui-actions-reason'), view.querySelectorAll('button')[2], doc.activeElement], [why, go, go], 'the reason and the buttons keep their elements, and the focus stays')
  assert.deepEqual([why.textContent, go.getAttribute('aria-disabled'), go.getAttribute('aria-describedby'), go.dataset.tone, skipButton.hidden, view.hasAttribute('data-pinned')], ['', null, null, 'primary', true, false])
  press(go)
  assert.deepEqual(pressed, ['back', 'skip', 'go'])
})

test('action bar: a busy button shows the busy mark and is locked', { skip }, () => {
  const pressed = []
  const view = put(lib['action-bar'].actionBar({ label: 'Save', end: [{ id: 'save', label: 'Saving', busy: true, glyph: 'check' }], onAction: id => pressed.push(id) }))
  const save = $(view, 'button')
  press(save)
  assert.deepEqual([pressed, save.getAttribute('aria-disabled'), !!$(save, '.ui-spin.ui-mark'), save.querySelectorAll('.ui-spin > svg').length, save.querySelectorAll('svg').length], [[], 'true', true, 5, 5])
})

const logLines = (from, to) => Array.from({ length: to - from }, (_, i) => ({ id: 'l' + (from + i), time: '14:' + (from + i), part: 'Hub', level: (from + i) % 5 ? 'info' : 'error', text: 'line ' + (from + i) }))

test('list foot: the count first, then buttons that carry their typed action', { skip }, async () => {
  const seen = []
  const view = put(lib['list-foot'].listFoot({ text: '10 of 23', actions: [{ id: 'more', label: 'Show 13 more', action: 'logs.problems', args: { after: 10 } }], onAction: (...args) => seen.push(args) }))
  const button = $(view, 'button'), count = $(view, '[role=status]')
  assert.deepEqual([view.firstChild, count.textContent, button.dataset.size, button.dataset.action, button.dataset.args], [count, '10 of 23', 'small', 'logs.problems', '{"after":10}'])
  press(button)
  assert.deepEqual(seen, [['more', { action: 'logs.problems', args: { after: 10 } }]])
  view.update({ text: '23 of 23', actions: [] })
  await tick()
  assert.deepEqual([$(view, '[role=status]'), count.textContent, $(view, 'button')], [count, '23 of 23', null])
})

test('log list: a line has its time, level, part and text, and only the lines in view are built', { skip }, async () => {
  const picked = []
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: logLines(0, 500), onSelect: id => picked.push(id) }))
  await frame()
  const rows = view.querySelectorAll('.ui-virtual-row')
  assert.ok(rows.length > 0 && rows.length < 100, 'rows in view only: ' + rows.length)
  const last = [...rows].find(row => row.dataset.index === '499')
  assert.ok(last, 'it opens at its newest line')
  assert.deepEqual([...last.firstChild.children].map(node => node.className + ':' + node.textContent), ['ui-log-time:14:499', 'ui-log-sign:', 'ui-log-part:Hub', 'ui-log-text:line 499'])
  const failed = [...rows].find(row => row.dataset.index === '495')
  assert.equal(failed.getAttribute('aria-label'), '14:495 Hub Error line 495', 'the level is said, not only drawn')
  assert.ok($(failed, '.ui-log-sign svg'))
  assert.equal($(view, '.ui-virtual-list').getAttribute('role'), 'listbox')
  assert.equal($(view, '.ui-list-foot'), null, 'no foot without live or a text')
  press(failed.firstChild)
  assert.deepEqual(picked, ['l495'])
})

test('log list: the five levels have their sign and their word, and a fault stands out', { skip }, async () => {
  const levels = ['info', 'notice', 'warn', 'error', 'fault']
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: levels.map((level, i) => ({ id: 'l' + i, time: '14:0' + i, level, text: 'line ' + i })) }))
  await frame()
  const rows = [...view.querySelectorAll('.ui-log-row')]
  assert.deepEqual(rows.map(row => [row.dataset.level, !!row.querySelector('.ui-log-sign svg'), row.closest('[aria-label]').getAttribute('aria-label')]),
    [['info', false, '14:00 line 0'], ['notice', true, '14:01 Notice line 1'], ['warn', true, '14:02 Warning line 2'], ['error', true, '14:03 Error line 3'], ['fault', true, '14:04 Fault line 4']])
  const sheet = readFileSync(new URL('./ui/lib/log-list.css', import.meta.url), 'utf8')
  assert.match(sheet, /\.ui-log-row:is\(\[data-level=error\], \[data-level=fault\]\) \.ui-log-sign \{ color: var\(--rx-danger\) \}/)
  assert.match(sheet, /\.ui-log-row\[data-level=fault\] \.ui-log-text \{ color: var\(--rx-danger\); font-weight: 510 \}/)
  assert.match(sheet, /\.ui-log-row\[data-level=notice\] \.ui-log-sign \{ color: var\(--rx-link\) \}/)
  view.remove()
})

test('log list: with wrap the rows are measured and a long line is shown whole; without, one row per line', { skip }, async () => {
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: logLines(0, 50) }))
  await frame()
  const list = () => $(view, '.ui-virtual-list')
  assert.deepEqual([view.hasAttribute('data-wrap'), list().hasAttribute('data-measured')], [false, false])
  view.update({ wrap: true })
  await frame()
  assert.deepEqual([view.hasAttribute('data-wrap'), list().hasAttribute('data-measured')], [true, true], 'the same list, now with rows of their own height')
  assert.ok($(view, '.ui-log-text'), 'the lines stay')
  view.update({ wrap: false })
  await frame()
  assert.deepEqual([view.hasAttribute('data-wrap'), list().hasAttribute('data-measured')], [false, false])
  const css = readFileSync(new URL('./ui/lib/log-list.css', import.meta.url), 'utf8')
  assert.match(css, /^\.ui-log-list\[data-wrap\] \.ui-log-row \{ align-items: start; block-size: auto; min-block-size: 24px \}$/m)
  assert.match(css, /^\.ui-log-list\[data-wrap\] \.ui-log-text \{ overflow: visible; white-space: pre-wrap; overflow-wrap: anywhere \}$/m)
  assert.match(css, /^\.ui-log-text \{[^}]*text-overflow: ellipsis; white-space: pre \}$/m, 'unwrapped, a line is cut with an ellipsis')
})

test('log list: paused, new lines are counted, and a press follows again', { skip }, async () => {
  const seen = []
  const view = put(lib['log-list'].logList({ label: 'Lines', lines: logLines(0, 50), live: true, foot: '50 lines today', followAction: 'logs.follow', onPausedChange: value => seen.push(value) }))
  await frame()
  const foot = () => $(view, '.ui-list-foot-text').textContent, follow = () => $(view, '[data-action="logs.follow"]')
  assert.deepEqual([foot(), follow().textContent, follow().dataset.args, $(view, '.ui-log-fresh')], ['Live · 50 lines today', 'Pause', '{"on":false}', null])
  press(follow())
  await tick()
  assert.deepEqual([foot(), follow().textContent, follow().dataset.args, view.hasAttribute('data-paused'), seen], ['Paused · 50 lines today', 'Continue', '{"on":true}', true, [true]])
  view.update({ lines: logLines(0, 264) })
  await frame()
  assert.equal($(view, '.ui-log-fresh').textContent, '214 new lines')
  view.update({ lines: logLines(10, 265) })
  await frame()
  assert.equal($(view, '.ui-log-fresh').textContent, '215 new lines', 'old lines that left are not new ones')
  press($(view, '.ui-log-fresh'))
  await frame()
  assert.deepEqual([$(view, '.ui-log-fresh'), view.hasAttribute('data-paused'), seen], [null, false, [true, false]])
})

test('log list: a host that owns paused decides', { skip }, async () => {
  const seen = [], R = lib['react-shell'], props = { label: 'Lines', lines: logLines(0, 3), live: true, paused: true, onPausedChange: value => seen.push(value) }
  const view = await mount(h(R.LogList, props))
  const el = view.host.firstChild, follow = () => $(el, '.ui-list-foot button')
  await act(async () => press(follow()))
  assert.deepEqual([seen, follow().textContent], [[false], 'Continue'])
  await view.render(h(R.LogList, { ...props, lines: logLines(0, 5) }))
  assert.equal($(el, '.ui-log-fresh').textContent, '2 new lines')
  await view.render(h(R.LogList, { ...props, lines: logLines(0, 5), paused: false }))
  assert.deepEqual([follow().textContent, $(el, '.ui-log-fresh')], ['Pause', null])
})

// A log list in either form, 300 lines and live, with a scroll height as a layout would give it.
async function liveLog(form, more) {
  let props = { label: 'Lines', lines: logLines(0, 300), live: true, foot: '300 lines today', onSelect() {}, ...more }, el, set
  if (form === 'dom') {
    el = put(lib['log-list'].logList(props))
    set = async next => { el.update(next); await frame() }
  } else {
    const { LogList } = lib['react-shell'], view = await mount(h(LogList, props))
    el = view.host.firstChild
    set = async next => { props = { ...props, ...next }; await view.render(h(LogList, props)); await act(frame) }
  }
  await act(frame)
  const box = $(el, '.ui-virtual-list')
  Object.defineProperty(box, 'scrollHeight', { configurable: true, get: () => parseFloat(box.firstChild.style.height) })
  return {
    el, box, set,
    go: async top => { box.scrollTop = top; await act(async () => { box.dispatchEvent(new w.Event('scroll')); await frame() }) },
    click: async node => { await act(async () => press(node)); await act(frame) },
  }
}
for (const form of ['dom', 'react']) {
  test('log list ' + form + ': a list that does not follow stays where it is, with lines to choose', { skip }, async () => {
    const log = await liveLog(form)
    await log.click($(log.el, '[data-action=follow]'))
    const paused = log.box.scrollTop
    await log.set({ lines: logLines(0, 320) })
    assert.equal(log.box.scrollTop, paused, 'paused by the button')
    await log.click($(log.el, '[data-action=follow]'))
    await log.go(2400)
    await log.set({ lines: logLines(0, 340) })
    assert.equal(log.box.scrollTop, 2400, 'scrolled up')
    await log.set({ lines: logLines(50, 390) })
    assert.equal(log.box.scrollTop, 2400 - 50 * 24, 'old lines left: the lines in view stay')
  })
  test('log list ' + form + ': the focus stays on its line while lines arrive', { skip }, async () => {
    const log = await liveLog(form), row = $(log.el, '.ui-virtual-row[tabindex="0"]'), name = row.getAttribute('aria-label')
    row.focus()
    for (let i = 1; i <= 3; i++) await log.set({ lines: logLines(0, 300 + i) })
    assert.equal(doc.activeElement.getAttribute('aria-label'), name)
    await log.set({ lines: logLines(20, 323) })
    assert.deepEqual([doc.activeElement === row, row.getAttribute('aria-label'), row.tabIndex], [true, name, 0], 'the same element after old lines left')
  })
  test('log list ' + form + ': a live log announces Live and Paused and nothing else', { skip }, async () => {
    const log = await liveLog(form), said = () => text(log.el, '[role=status]')
    assert.deepEqual(said(), ['Live'])
    await log.set({ foot: '301 lines today' })
    assert.deepEqual([said(), $(log.el, '.ui-list-foot-text').textContent], [['Live'], 'Live · 301 lines today'])
    await log.click($(log.el, '[data-action=follow]'))
    assert.deepEqual(said(), ['Paused'])
  })
  test('log list ' + form + ': the focus of the button for the new lines goes to the button that pauses', { skip }, async () => {
    const log = await liveLog(form)
    await log.go(2400)
    await log.set({ lines: logLines(0, 305) })
    const fresh = $(log.el, '.ui-log-fresh')
    fresh.focus()
    await log.click(fresh)
    assert.equal($(log.el, '.ui-log-fresh'), null)
    assert.ok(doc.activeElement === $(log.el, '[data-action=follow]'), 'focus is on ' + doc.activeElement.localName)
  })
  test('log list ' + form + ': a row that old lines move up keeps its element, so a text selection holds', { skip }, async () => {
    const log = await liveLog(form)
    await log.go(2400)
    const row = $(log.el, '.ui-virtual-row[aria-label*="line 105"]')
    await log.set({ lines: logLines(90, 390) })
    assert.deepEqual([row.isConnected, row.dataset.index], [true, '15'])
  })
}
test('typed actions: args that are not JSON and step content that is false', { skip }, () => {
  const bar = args => lib['action-bar'].actionBar({ label: 'Bar', end: [{ id: 'x', label: 'X', args }] })
  const loop = {}
  loop.self = loop
  for (const args of [loop, { n: 1n }]) assert.throws(() => bar(args), /args of the action "x" must be plain JSON/)
  const steps = put(lib['step-list'].stepList({ label: 'Steps', steps: [{ id: 'a', label: 'A', state: 'planned', content: false }] }))
  assert.equal($(steps, '.ui-step-more'), null)
})

test('typed actions: a button that names one carries it and hands it to the callback', { skip }, () => {
  const seen = [], note = (...args) => seen.push(args)
  const stop = { action: 'jobs.stop', args: { job: 'j1' } }
  const bar = put(lib['action-bar'].actionBar({ label: 'Bar', end: [{ id: 'go', label: 'Go', ...stop }, { id: 'only', label: 'Args', args: { n: 1 } }, { id: 'plain', label: 'Plain' }], onAction: note }))
  const facts = put(lib['fact-list'].factList({ facts: [{ id: 'a', label: 'A', value: '1', action: { id: 'copy', label: 'Copy', action: 'clipboard.copy' } }], onAction: note }))
  const bare = put(lib.progress.progress({ label: 'A', onStop: note })), named = put(lib.progress.progress({ label: 'B', onStop: note, stopAction: stop }))
  const block = put(lib['status-block'].statusBlock({ title: 'T', actions: [{ id: 'go', label: 'Go', ...stop }], log: { lines: ['a'], source: 'engine', defaultOpen: true, actions: [{ id: 'show', label: 'Show', action: 'logs.reveal' }], onAction: note }, onAction: note }))
  const data = button => [button.dataset.action, button.dataset.args]
  assert.deepEqual([...bar.querySelectorAll('button')].map(data), [['jobs.stop', '{"job":"j1"}'], ['only', '{"n":1}'], ['plain', undefined]])
  assert.deepEqual([data($(bare, 'button')), data($(named, 'button'))], [['stop', undefined], ['jobs.stop', '{"job":"j1"}']])
  for (const button of [...bar.querySelectorAll('button'), $(facts, 'button'), $(bare, 'button'), $(named, 'button'), $(block, '.ui-status-actions > button'), $(block, '[data-action="logs.reveal"]')]) press(button)
  assert.deepEqual(seen, [
    ['go', stop], ['only', { action: 'only', args: { n: 1 } }], ['plain'],
    ['a', 'copy', { action: 'clipboard.copy', args: undefined }], [], [stop], ['go', stop], ['show', 'engine', { action: 'logs.reveal', args: undefined }],
  ])
})

test('spinner: no visible label, but an accessible name', { skip }, async () => {
  const view = put(lib.spinner.spinner({ label: 'Checking' }))
  assert.deepEqual([view.getAttribute('role'), view.textContent], ['status', 'Checking'])
  assert.ok($(view, '.ui-spinner-label').classList.contains('ui-spoken'))
  assert.equal($(view, '.ui-spin').getAttribute('aria-hidden'), 'true')
  assert.equal($(view, 'svg').getAttribute('width'), '16')
  view.update({ showLabel: true, size: 20, label: 'Installing' })
  await tick()
  assert.deepEqual([$(view, '.ui-spinner-label').classList.contains('ui-spoken'), $(view, 'svg').getAttribute('width'), view.textContent], [false, '20', 'Installing'])
})

test('fact list: label, value or node, and an action that names its fact', { skip }, async () => {
  const seen = [], link = Object.assign(doc.createElement('a'), { href: 'https://example.com/', textContent: 'example.com' })
  const view = put(lib['fact-list'].factList({
    label: 'The store', onAction: (...args) => seen.push(args),
    facts: [{ id: 'address', label: 'Address', value: link, action: { id: 'copy', label: 'Copy', name: 'Copy the address' } }, { id: 'size', label: 'Size', value: '224 KB' }],
  }))
  const list = $(view, 'dl')
  assert.equal(list.getAttribute('aria-label'), 'The store')
  assert.deepEqual([...list.children].map(row => [...row.children].map(cell => cell.localName + ':' + cell.textContent)), [['dt:Address', 'dd:example.com', 'dd:Copy'], ['dt:Size', 'dd:224 KB']])
  const button = $(view, 'button')
  assert.deepEqual([button.dataset.size, button.getAttribute('aria-label')], ['small', 'Copy the address'])
  press(button)
  assert.deepEqual(seen, [['address', 'copy']])
  view.update({ facts: [{ id: 'address', label: 'Address', value: link }, { id: 'size', label: 'Size', value: '1 MB' }] })
  await tick()
  assert.deepEqual([link.isConnected, $(view, 'button'), list.children[1].textContent], [true, null, 'Size1 MB'])
  assert.equal(view.dataset.columns, undefined)
  view.update({ columns: 112 })
  await tick()
  assert.deepEqual([view.dataset.columns, view.style.getPropertyValue('--ui-fact-label')], ['', '112px'])
})

test('react: the server renders the markup of the DOM form', { skip }, () => {
  const R = lib['react-status']
  const status = {
    tone: 'warning', title: 'Image posts are waiting', what: 'Only 7 GB is free.', safe: 'Text posts still go out.', next: 'It tries again every minute.',
    progress: { label: 'Writing posts', done: 8, total: 20, secondsLeft: 360, stopName: 'Stop writing posts', onStop() {} },
    actions: [{ id: 'unload', label: 'Unload', tone: 'primary', glyph: 'refresh' }, { id: 'logs', label: 'Open Logs', tone: 'ghost', disabled: true }],
    log: { lines: ['a', 'b'], source: 'engine', defaultOpen: true, search: true, actions: [{ id: 'reveal', label: 'Show in Finder' }] },
  }
  const pairs = [
    [lib['status-block'].statusBlock(status), h(R.StatusBlock, status)],
    [lib['status-block'].statusBlock({ compact: true, tone: 'running', title: 'Working', what: 'One moment.' }), h(R.StatusBlock, { compact: true, tone: 'running', title: 'Working', what: 'One moment.' })],
    [lib['step-list'].stepList({ label: 'Steps', steps: [...steps, { id: 'x', label: 'X', state: 'failed', reason: 'No' }] }), h(R.StepList, { label: 'Steps', steps: [...steps, { id: 'x', label: 'X', state: 'failed', reason: 'No' }] })],
    [lib['step-list'].stepList({ label: 'Plan', steps: [{ id: 'a', label: 'A', state: 'planned', content: 'More' }] }), h(R.StepList, { label: 'Plan', steps: [{ id: 'a', label: 'A', state: 'planned', content: 'More' }] })],
    [lib['action-bar'].actionBar({ label: 'Bar', start: [{ id: 'back', label: 'Back' }], end: [{ id: 'go', label: 'Go', tone: 'primary', disabled: true }], reason: 'Why' }), h(R.ActionBar, { label: 'Bar', start: [{ id: 'back', label: 'Back' }], end: [{ id: 'go', label: 'Go', tone: 'primary', disabled: true }], reason: 'Why' })],
    [lib.progress.progress({ label: 'Unknown', value: null }), h(R.Progress, { label: 'Unknown', value: null })],
    [lib.spinner.spinner({ label: 'Checking' }), h(R.Spinner, { label: 'Checking' })],
    [lib['fact-list'].factList({ label: 'Facts', facts: [{ id: 'a', label: 'A', value: 'one', action: { id: 'copy', label: 'Copy' } }] }), h(R.FactList, { label: 'Facts', facts: [{ id: 'a', label: 'A', value: 'one', action: { id: 'copy', label: 'Copy' } }] })],
  ]
  for (const [fromDom, element] of pairs) {
    made.push(fromDom)
    const holder = doc.createElement('div')
    holder.innerHTML = server.renderToStaticMarkup(element)
    assert.deepEqual(shape(holder.firstChild), shape(fromDom), fromDom.className)
  }
})

test('react: on the server, and until the virtual list has arrived, a long open log shows its last 200 lines', { skip }, () => {
  const holder = doc.createElement('div')
  holder.innerHTML = server.renderToStaticMarkup(h(lib['react-status'].LogBlock, { lines: lines(1000), defaultOpen: true }))
  const shown = text(holder, '.ui-log-line')
  assert.deepEqual([shown.length, shown[0], shown[199], holder.querySelectorAll('.ui-virtual-list').length], [200, 'line 800', 'line 999', 0])
  assert.equal(holder.querySelector('.ui-log-summary').textContent, 'Log · 1,000 lines')
})

test('react: a status block updates in place, reports presses and gives its handle', { skip }, async () => {
  const R = lib['react-status'], pressed = [], ref = { current: null }
  const props = { ref, tone: 'running', title: 'Installing', what: 'Two parts.', actions: [{ id: 'open', label: 'Open' }], onAction: id => pressed.push(id), log: { lines: ['a'] },
    progress: { label: 'Part 1', value: 10, onStop: () => pressed.push('stop') }, content: h(R.StepList, { label: 'Steps', steps }) }
  const view = await mount(h(R.StatusBlock, props))
  const el = view.host.firstChild, title = $(el, '.ui-status-title'), stop = $(el, '.ui-progress-stop'), row = $(el, '.ui-step')
  assert.equal(ref.current, el)
  stop.focus()
  await act(async () => { press(stop); press($(el, '.ui-status-actions > button')) })
  assert.deepEqual(pressed, ['stop', 'open'])
  await view.render(h(R.StatusBlock, { ...props, progress: { ...props.progress, value: 60, stopping: true } }))
  assert.deepEqual([$(el, '.ui-status-title'), $(el, '.ui-progress-stop'), $(el, '.ui-step'), doc.activeElement], [title, stop, row, stop], 'the same elements, and the focus stays on Stop')
  assert.deepEqual([stop.textContent, $(el, '[role=progressbar]').getAttribute('aria-valuenow')], ['Stopping…', '60'])
  await act(async () => { ref.current.focus() })
  assert.equal(doc.activeElement, title)
  await act(async () => { ref.current.appendLog('b', 'c'); await frame() })
  assert.equal($(el, '.ui-log-summary').textContent, 'Log · 3 lines')
  await view.render(h(R.StatusBlock, { ...props, tone: 'error', title: 'Failed' }))
  assert.deepEqual([$(el, '.ui-status-say').getAttribute('role'), title.textContent], ['alert', 'Failed'])
})

test('react: a log block opens, appends through its ref and loads the virtual list for a long log', { skip }, async () => {
  const R = lib['react-status'], ref = { current: null }, all = lines(1000)
  const view = await mount(h(React.StrictMode, null, h(R.LogBlock, { ref, lines: all, source: 'job' })))
  const el = view.host.firstChild
  assert.equal($(el, '.ui-log-summary').textContent, 'Log · 1,000 lines')
  await act(async () => { press($(el, '.ui-log-summary')) })
  await act(async () => { await sleep(60) })
  assert.ok($(el, '.ui-virtual-list'), 'the virtual list took over')
  await act(async () => { ref.current.append('x', 'y'); await frame() })
  assert.equal($(el, '.ui-log-summary').textContent, 'Log · 1,002 lines')
  await view.render(h(React.StrictMode, null, h(R.LogBlock, { ref, lines: all.slice(), source: 'job' })))
  assert.equal($(el, '.ui-log-summary').textContent, 'Log · 1,002 lines', 'an equal array on a new render keeps the appended lines')
  await view.render(h(React.StrictMode, null, h(R.LogBlock, { ref, lines: ['only'], source: 'job' })))
  assert.deepEqual(text(el, '.ui-log-line'), ['only'])
})

test('showMark false leaves out the sign at the start, in a step list and in a status block', { skip }, () => {
  const steps = [{ id: 'a', label: 'One', state: 'done' }, { id: 'b', label: 'Two', state: 'running', detail: 'Half way' }]
  const list = put(lib['step-list'].stepList({ label: 'Plan', steps, showMark: false }))
  assert.deepEqual([list.getAttribute('data-marks'), list.querySelectorAll('.ui-step-mark').length, list.children.length], ['none', 0, 2])
  assert.deepEqual(text(list, '.ui-step-word'), ['Done', 'In progress'], 'the words of the states stay')
  const marked = put(lib['step-list'].stepList({ label: 'Plan', steps }))
  assert.deepEqual([marked.getAttribute('data-marks'), marked.querySelectorAll('.ui-step-mark').length], [null, 2], 'by default every step has its mark')
  const block = put(lib['status-block'].statusBlock({ title: 'Working', tone: 'working', what: 'Copying.', showMark: false }))
  assert.deepEqual([block.getAttribute('data-marks'), block.querySelector('.ui-status-mark'), block.getAttribute('data-tone')], ['none', null, 'working'])
  assert.equal(put(lib['status-block'].statusBlock({ title: 'Working', tone: 'working' })).querySelectorAll('.ui-status-mark').length, 1)
  const css = name => readFileSync(new URL(`./ui/lib/${name}.css`, import.meta.url), 'utf8')
  assert.match(css('step-list'), /\.ui-steps\[data-marks=none\] > \.ui-step \{ grid-template-columns: minmax\(0, 1fr\) auto/)
  assert.match(css('status-block'), /\.ui-status\[data-marks=none\] \{ grid-template-columns: minmax\(0, 1fr\)/)
  const html = server.renderToStaticMarkup(React.createElement(lib['react-status'].StepList, { label: 'Plan', steps, showMark: false }))
  assert.match(html, /^<ol class="ui-steps" data-marks="none"/)
  assert.doesNotMatch(html, /ui-step-mark/)
})
