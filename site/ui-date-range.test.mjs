// Date range and the days of the calendar: node --test site/ui-date-range.test.mjs
// The DOM is jsdom, with showModal and close added below. jsdom, React 19 and react-dom come from UI_DEPS, then
// node_modules next to this file, then the dashboard of the Tauri worktree. Without them only the math runs.
// Real layout, the top layer, the place of the pop-up and the trap of Tab are checked in browsers.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { addDays, addMonths, daysFrom, keyDay, monthEnd, monthStart, parse, weekday, weekStartOf } from './ui/lib/calendar.js'

test('days: month ends, leap years and years', () => {
  assert.equal(addDays('2026-02-28', 1), '2026-03-01')
  assert.equal(addDays('2028-02-28', 1), '2028-02-29')
  assert.equal(addDays('2026-01-01', -1), '2025-12-31')
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28')
  assert.equal(addMonths('2028-02-29', 12), '2029-02-28')
  assert.equal(addMonths('2026-03-31', -1), '2026-02-28')
  assert.deepEqual([monthStart('2026-12-22'), monthEnd('2026-12-22'), monthEnd('2028-02-03')], ['2026-12-01', '2026-12-31', '2028-02-29'])
  assert.deepEqual([daysFrom('2026-03-01', '2026-03-01'), daysFrom('2025-01-01', '2026-01-01'), daysFrom('2026-01-02', '2026-01-01')], [0, 365, -1])
  for (const bad of ['2026-02-29', '2026-13-01', '2026-1-01', '', '0999-01-01', undefined]) assert.throws(() => parse(bad), RangeError, String(bad))
})

test('days: a change of clocks moves no day, in any time zone', () => {
  const url = new URL('./ui/lib/calendar.js', import.meta.url).href
  const code = `import { addDays, daysFrom, today } from ${JSON.stringify(url)}
    let day = '2011-01-01', steps = 0
    while (day < '2027-01-01') { const next = addDays(day, 1); if (next <= day || daysFrom(day, next) !== 1) throw new Error(day); day = next; steps++ }
    const real = Date
    globalThis.Date = class extends real { constructor(...a) { a.length ? super(...a) : super(real.UTC(2026, 2, 29, 0, 30)) } }
    console.log(steps + ' ' + today())`
  // Europe changes its clocks on 29 March 2026, Havana and Santiago at midnight, Apia left out a whole day in 2011.
  const seen = ['Europe/Bucharest', 'America/Havana', 'America/Santiago', 'Pacific/Apia', 'America/Los_Angeles'].map(TZ =>
    execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TZ } }).trim())
  assert.deepEqual(seen, ['5844 2026-03-29', '5844 2026-03-28', '5844 2026-03-28', '5844 2026-03-29', '5844 2026-03-28'])
})

test('days: the first day of the week comes from the language, and the keys follow it', () => {
  assert.deepEqual(['ro-RO', 'en-GB', 'en-US', 'de', 'pt-BR'].map(weekStartOf), [1, 1, 0, 1, 0])
  assert.deepEqual([weekday('2026-12-22', 1), weekday('2026-12-22', 0)], [1, 2])
  const go = (key, shiftKey, start) => keyDay('2026-12-22', { key, shiftKey }, start)
  assert.deepEqual(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].map(key => go(key)),
    ['2026-12-21', '2026-12-23', '2026-12-15', '2026-12-29', '2026-11-22', '2027-01-22'])
  assert.deepEqual([go('Home', false, 1), go('End', false, 1), go('Home', false, 0), go('End', false, 0)], ['2026-12-21', '2026-12-27', '2026-12-20', '2026-12-26'])
  assert.deepEqual([go('PageUp', true), go('PageDown', true), go('a'), go('Enter')], ['2025-12-22', '2027-12-22', null, null])
  assert.equal(keyDay('9999-12-31', { key: 'ArrowRight' }), null)
})

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 0))

let lib, w, doc, React, act, createRoot, server, temp, wide = false, listeners = new Set
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-dates-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(w.HTMLDialogElement.prototype, {
    showModal() {
      if (this.open || !this.isConnected) throw new Error('InvalidStateError')
      this.setAttribute('open', '')
    },
    close() {
      if (!this.open) return
      this.removeAttribute('open')
      setTimeout(() => this.dispatchEvent(new w.Event('close')))
    },
  })
  w.matchMedia = () => ({ get matches() { return wide }, addEventListener: (_, fn) => listeners.add(fn), removeEventListener: (_, fn) => listeners.delete(fn) })
  Object.assign(globalThis, { window: w, document: doc, getComputedStyle: w.getComputedStyle.bind(w), AbortController: w.AbortController, AbortSignal: w.AbortSignal, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['labels', 'date-range', 'react-dialogs', 'inputs']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}

const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
if (deps) test.afterEach(async () => {
  for (const view of made.splice(0)) await view.dispose?.()
  root().replaceChildren()
  wide = false
})
const $ = (el, selector) => el.querySelector(selector)
const all = (el, selector) => [...el.querySelectorAll(selector)]
const press = el => { el.click(); return tick() }
const key = async (el, name, more) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }); el.dispatchEvent(event); await tick(); return event }
const day = (view, value) => $(view, `[data-day="${value}"]`)
const summary = view => $(view, '.ui-date-summary').textContent
const titles = view => all(view, '.ui-date-title').map(node => node.textContent)
const marked = view => all(view, 'td[data-in] > button').map(node => node.dataset.day)
const presets = [
  { id: 'today', label: 'Today', from: '2026-12-22', to: '2026-12-22' },
  { id: 'week', label: 'Last 7 days', from: '2026-12-16', to: '2026-12-22' },
  { id: 'year', label: 'Last year', from: '2025-12-23', to: '2026-12-22' },
]
const base = { label: 'Period', locale: 'en-GB', today: '2026-12-22', min: '2026-10-05', max: '2026-12-22', maxDays: 30, presets }

test('button: the preset name or the dates, and a full name', { skip }, () => {
  const view = put(lib['date-range'].dateRange(base)), button = $(view, '.ui-date-button')
  assert.equal(button.textContent, 'Choose dates')
  assert.deepEqual([button.getAttribute('aria-haspopup'), button.getAttribute('aria-expanded'), button.getAttribute('aria-label')], ['dialog', 'false', 'Period: Choose dates'])
  assert.equal($(view, 'dialog').childNodes.length, 0, 'nothing of the calendar exists while closed')
  const named = put(lib['date-range'].dateRange({ ...base, value: { from: '2026-12-16', to: '2026-12-22' } }))
  assert.equal($(named, '.ui-date-button').textContent, 'Last 7 days')
  assert.match($(named, '.ui-date-button').getAttribute('aria-label'), /^Period: Last 7 days, 16.+22 Dec 2026$/)
  const plain = put(lib['date-range'].dateRange({ ...base, value: { from: '2026-11-30', to: '2026-12-02' } }))
  assert.match($(plain, '.ui-date-button').textContent, /^30 Nov.+2 Dec 2026$/)
})

test('choosing two days with the keys, and Apply', { skip }, async () => {
  const seen = [], opened = []
  const view = put(lib['date-range'].dateRange({ ...base, action: 'stats.period.set', onChange: (...args) => seen.push(args), onOpenChange: open => opened.push(open) }))
  await press($(view, '.ui-date-button'))
  assert.equal($(view, 'dialog').open, true)
  assert.equal(doc.activeElement, day(view, '2026-12-22'), 'today has the focus')
  assert.deepEqual(titles(view), ['December 2026'])
  assert.deepEqual(all(view, 'th').map(th => th.getAttribute('abbr'))[0], 'Monday')
  assert.equal($(view, '.ui-date-apply').getAttribute('aria-disabled'), 'true')
  assert.equal(summary(view), 'Choose the first day.')
  const grid = () => $(view, '.ui-date-grid')
  await key(grid(), 'ArrowUp'); await key(grid(), 'ArrowUp')
  assert.equal(doc.activeElement.dataset.day, '2026-12-08')
  await press(doc.activeElement)
  assert.equal(summary(view), 'Choose the last day.')
  await key(grid(), 'End')
  assert.deepEqual(marked(view), ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'], 'the days up to the keys are marked')
  await press(doc.activeElement)
  assert.match(summary(view), /^8.+13 Dec 2026 · 6 days$/)
  assert.equal(day(view, '2026-12-08').parentNode.getAttribute('aria-selected'), 'true')
  assert.match(day(view, '2026-12-08').getAttribute('aria-label'), /8 December 2026, first day$/)
  assert.match(day(view, '2026-12-13').getAttribute('aria-label'), /13 December 2026, last day$/)
  assert.equal($(view, '.ui-date-apply').getAttribute('data-action'), 'stats.period.set')
  await press($(view, '.ui-date-apply'))
  assert.equal($(view, 'dialog').open, false)
  assert.equal(doc.activeElement, $(view, '.ui-date-button'), 'the focus is back on the button')
  assert.deepEqual(seen, [[{ from: '2026-12-08', to: '2026-12-13' }, { action: 'stats.period.set', args: { from: '2026-12-08', to: '2026-12-13' } }]])
  assert.match($(view, '.ui-date-button').textContent, /^8.+13 Dec 2026$/, 'uncontrolled: it keeps the period')
  assert.deepEqual(opened, [true, false])
})

test('an earlier second day swaps the ends, the same day twice is one day', { skip }, async () => {
  const seen = []
  const view = put(lib['date-range'].dateRange({ ...base, onChange: value => seen.push(value) }))
  await press($(view, '.ui-date-button'))
  await press(day(view, '2026-12-10')); await press(day(view, '2026-12-03'))
  await press($(view, '.ui-date-apply'))
  await press($(view, '.ui-date-button'))
  await press(day(view, '2026-12-15')); await press(day(view, '2026-12-15'))
  assert.match(summary(view), /15 Dec 2026 · 1 day$/)
  await press($(view, '.ui-date-apply'))
  assert.deepEqual(seen, [{ from: '2026-12-03', to: '2026-12-10' }, { from: '2026-12-15', to: '2026-12-15' }])
})

test('limits: a day outside stays reachable, says why and is not taken', { skip }, async () => {
  const seen = []
  const view = put(lib['date-range'].dateRange({ ...base, max: '2026-12-20', today: '2026-12-20', onChange: value => seen.push(value) }))
  await press($(view, '.ui-date-button'))
  const late = day(view, '2026-12-21')
  assert.equal(late.getAttribute('aria-disabled'), 'true')
  assert.equal(late.disabled, false)
  assert.match(late.getAttribute('aria-label'), /21 December 2026, Not available: the last day that can be chosen is 20 December 2026\.$/)
  await key($(view, '.ui-date-grid'), 'ArrowRight')
  assert.equal(doc.activeElement, late)
  assert.equal($(view, '.ui-date-why').textContent, 'Not available: the last day that can be chosen is 20 December 2026.')
  await press(late)
  assert.equal(summary(view), 'Not available: the last day that can be chosen is 20 December 2026.', 'a press says it in the live line')
  assert.deepEqual(marked(view), [])
  // Back to the first month of the limits, and no further.
  for (let i = 0; i < 4; i++) await press($(view, '.ui-date-arrow[data-by="-1"]'))
  assert.deepEqual(titles(view), ['October 2026'])
  assert.equal($(view, '.ui-date-arrow[data-by="-1"]').getAttribute('aria-disabled'), 'true')
  assert.match(day(view, '2026-10-04').getAttribute('aria-label'), /the first day that can be chosen is 5 October 2026\./)
  await key($(view, '.ui-date-grid'), 'PageUp', { shiftKey: true })
  assert.equal(doc.activeElement.dataset.day, '2026-10-01', 'the keys stop at the first month of the limits')
  // The longest period, from a first day, in both directions.
  await press(day(view, '2026-10-05'))
  assert.equal(day(view, '2026-11-03'), null, 'another month')
  await press($(view, '.ui-date-arrow[data-by="1"]'))
  assert.equal(day(view, '2026-11-03').getAttribute('aria-disabled'), null, 'the 30th day can end it')
  assert.match(day(view, '2026-11-04').getAttribute('aria-label'), /a period can have 30 days at most\./)
  await press(day(view, '2026-11-04'))
  assert.equal($(view, '.ui-date-apply').getAttribute('aria-disabled'), 'true')
  await press(day(view, '2026-11-03'))
  assert.match(summary(view), /· 30 days$/)
  assert.equal(day(view, '2026-11-04').getAttribute('aria-disabled'), null, 'a whole period: the next press starts a new one')
  await press($(view, '.ui-date-apply'))
  assert.deepEqual(seen, [{ from: '2026-10-05', to: '2026-11-03' }])
})

test('presets: chosen into the calendar, locked with a reason where they do not fit', { skip }, async () => {
  const seen = []
  const view = put(lib['date-range'].dateRange({ ...base, onChange: value => seen.push(value) }))
  await press($(view, '.ui-date-button'))
  assert.equal($(view, '.ui-date-presets').getAttribute('aria-label'), 'Presets')
  const [today, week, year] = all(view, '.ui-date-preset')
  assert.equal(year.getAttribute('aria-disabled'), 'true')
  assert.match(year.getAttribute('aria-label'), /^Last year, Not available: the first day/)
  await press(year)
  assert.match(summary(view), /^Not available/)
  await press(week)
  assert.deepEqual([today, week].map(b => b.getAttribute('aria-pressed')), ['false', 'true'])
  assert.equal(marked(view).length, 7)
  await press($(view, '.ui-date-apply'))
  assert.deepEqual(seen, [{ from: '2026-12-16', to: '2026-12-22', preset: 'week' }])
  assert.equal($(view, '.ui-date-button').textContent, 'Last 7 days')
})

test('Cancel, Escape and a press outside take nothing', { skip }, async () => {
  const seen = []
  const view = put(lib['date-range'].dateRange({ ...base, value: { from: '2026-12-01', to: '2026-12-02' }, onChange: value => seen.push(value) }))
  const open = async () => { await press($(view, '.ui-date-button')); await press(day(view, '2026-12-10')); await press(day(view, '2026-12-12')) }
  await open()
  await press($(view, '.ui-date-cancel'))
  assert.equal($(view, 'dialog').open, false)
  await open()
  const event = await key(doc.activeElement, 'Escape')
  assert.deepEqual([event.defaultPrevented, $(view, 'dialog').open, doc.activeElement === $(view, '.ui-date-button')], [true, false, true])
  await open()
  const pop = $(view, 'dialog')
  pop.dispatchEvent(new w.Event('pointerdown', { bubbles: true }))
  await press(pop)
  assert.equal(pop.open, false)
  assert.deepEqual(seen, [])
  await press($(view, '.ui-date-button'))
  assert.deepEqual(marked(view), ['2026-12-01', '2026-12-02'], 'a new opening starts from the period, not from what was left')
})

test('two months when the window is wide, and it follows a change', { skip }, async () => {
  wide = true
  const view = put(lib['date-range'].dateRange(base))
  await press($(view, '.ui-date-button'))
  assert.deepEqual(titles(view), ['November 2026', 'December 2026'])
  assert.equal(all(view, '.ui-date-arrow').length, 2)
  assert.equal($(view, '.ui-date-arrow[data-by="1"]').getAttribute('aria-disabled'), 'true')
  assert.equal(all(view, '[tabindex="0"].ui-date-day').length, 1)
  wide = false
  for (const fn of listeners) fn()
  await tick()
  assert.deepEqual(titles(view), ['December 2026'])
  view.close()
  await tick()
  assert.equal(listeners.size, 0)
})

test('Romanian: names, the week and the words of the host', { skip }, async () => {
  const view = put(lib['date-range'].dateRange({
    ...base, label: 'Perioada', locale: 'ro-RO', presets: [], value: { from: '2026-12-01', to: '2026-12-07' },
    labels: { apply: 'Aplică', cancel: 'Renunță', dayCount: n => n + ' zile', firstDay: 'prima zi', afterLastDate: date => 'Ultima zi este ' + date + '.' },
  }))
  await press($(view, '.ui-date-button'))
  assert.deepEqual(titles(view), ['decembrie 2026'])
  assert.equal($(view, 'th').getAttribute('abbr'), 'luni')
  assert.equal($(view, '.ui-date-apply').textContent, 'Aplică')
  assert.match(summary(view), /dec\. 2026 · 7 zile$/)
  assert.match(day(view, '2026-12-01').getAttribute('aria-label'), /^marți, 1 decembrie 2026, prima zi$/)
  assert.match(day(view, '2026-12-23').getAttribute('aria-label'), /Ultima zi este 22 decembrie 2026\.$/)
})

test('a disabled or detached one does not open', { skip }, async () => {
  const off = put(lib['date-range'].dateRange({ ...base, disabled: true }))
  off.open()
  await tick()
  assert.equal($(off, 'dialog').open, false)
  const loose = lib['date-range'].dateRange(base)
  loose.open()
  assert.equal($(loose, 'dialog').open, false)
})

test('monthCalendar works on the same days as before', { skip }, async () => {
  const seen = []
  const view = put(lib.inputs.monthCalendar({ value: '2026-03-31', onChange: value => seen.push(value) }))
  assert.equal($(view, '.ri-label').textContent, 'March 2026')
  assert.equal(all(view, '.ri-day').length, 42)
  await key($(view, '.ri-day[tabindex="0"]'), 'PageUp')
  assert.equal($(view, '.ri-label').textContent, 'February 2026')
  assert.match(doc.activeElement.getAttribute('aria-label'), /February 28, 2026$/)
  await key(doc.activeElement, 'Home'); await press(doc.activeElement)
  assert.deepEqual(seen, ['2026-02-23'])
})

test('React: the server draws the button, the browser opens, chooses and applies', { skip }, async () => {
  const h = React.createElement, seen = []
  const html = server.renderToStaticMarkup(h(lib['react-dialogs'].DateRange, { ...base, value: { from: '2026-12-16', to: '2026-12-22' } }))
  assert.match(html, /aria-label="Period: Last 7 days, [^"]+"/)
  assert.match(html, /<dialog[^>]*><\/dialog>/)
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host), ref = React.createRef()
  await act(async () => view.render(h(React.StrictMode, null, h(lib['react-dialogs'].DateRange, { ...base, ref, onChange: value => seen.push(value) }))))
  await act(async () => press($(host, '.ui-date-button')))
  assert.equal($(host, 'dialog').open, true)
  assert.equal(doc.activeElement, day(host, '2026-12-22'))
  await act(async () => key($(host, '.ui-date-grid'), 'ArrowLeft'))
  assert.equal(doc.activeElement, day(host, '2026-12-21'))
  await act(async () => press(day(host, '2026-12-21')))
  await act(async () => press(day(host, '2026-12-22')))
  await act(async () => press($(host, '.ui-date-apply')))
  assert.equal($(host, 'dialog').open, false)
  assert.equal(doc.activeElement, $(host, '.ui-date-button'))
  assert.deepEqual(seen, [{ from: '2026-12-21', to: '2026-12-22' }])
  await act(async () => ref.current.open())
  assert.equal($(host, 'dialog').open, true)
  await act(async () => view.unmount())
})

test('React: a period the host owns shows in the same render as its change', { skip }, async () => {
  const h = React.createElement, host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  const Host = () => {
    const [value, set] = React.useState(null)
    return h(lib['react-dialogs'].DateRange, { ...base, value, onChange: set })
  }
  await act(async () => view.render(h(React.StrictMode, null, h(Host))))
  await act(async () => press($(host, '.ui-date-button')))
  await act(async () => press($(host, '[data-preset="week"]')))
  await act(async () => press($(host, '.ui-date-apply')))
  assert.equal($(host, '.ui-date-button').textContent, 'Last 7 days')
  await act(async () => view.unmount())
})

test('a preset is marked and named only while it has the days of the period', { skip }, async () => {
  const seen = [], pressed = view => all(view, '.ui-date-preset[aria-pressed="true"]').map(node => node.textContent)
  // Kept since yesterday: the preset has moved on.
  const old = put(lib['date-range'].dateRange({ ...base, value: { from: '2026-12-15', to: '2026-12-21', preset: 'week' }, onChange: value => seen.push(value) }))
  await press($(old, '.ui-date-button'))
  assert.deepEqual(pressed(old), [])
  await press($(old, '.ui-date-apply'))
  assert.deepEqual(seen, [{ from: '2026-12-15', to: '2026-12-21' }])
  const plain = put(lib['date-range'].dateRange({ ...base, value: { from: '2026-12-16', to: '2026-12-22' } }))
  await press($(plain, '.ui-date-button'))
  assert.deepEqual(pressed(plain), ['Last 7 days'], 'the button names it, so the pop-up marks it')
})

test('days of the options: the last year works, a wrong day or order throws at once', { skip }, async () => {
  assert.equal(monthEnd('9999-12-05'), '9999-12-31')
  const open = put(lib['date-range'].dateRange({ ...base, max: '9999-12-31' }))
  await press($(open, '.ui-date-button'))
  assert.equal(doc.activeElement.dataset.day, '2026-12-22')
  for (const bad of [{ min: '2026-1-1' }, { max: '2026-02-30' }, { today: 'now' }, { value: { from: '2026-12-16', to: '2026-12-03' } }, { presets: [{ id: 'x', label: 'X', from: '2026-12-16', to: '2026-12-03' }] }]) {
    assert.throws(() => lib['date-range'].dateRange({ ...base, ...bad }), RangeError, JSON.stringify(bad))
  }
})

test('from right to left the arrow keys follow the picture', { skip }, async () => {
  const view = put(lib['date-range'].dateRange({ ...base, locale: 'ar-EG' }))
  view.style.direction = 'rtl'
  await press($(view, '.ui-date-button'))
  await key($(view, '.ui-date-grid'), 'ArrowRight')
  assert.equal(doc.activeElement.dataset.day, '2026-12-21')
  await key($(view, '.ui-date-grid'), 'ArrowLeft')
  assert.equal(doc.activeElement.dataset.day, '2026-12-22')
})

test('a day shows its number alone, and a window that widens shows the month before', { skip }, async () => {
  const view = put(lib['date-range'].dateRange({ ...base, locale: 'ja-JP' }))
  await press($(view, '.ui-date-button'))
  assert.equal(day(view, '2026-12-16').textContent, '16')
  wide = true
  for (const fn of listeners) fn()
  await tick()
  assert.ok(day(view, '2026-11-01') && !day(view, '2027-01-01'))
})

test('the page scrolls behind the open pop-up: it follows the button and stays in the window', { skip }, async () => {
  const view = put(lib['date-range'].dateRange(base)), button = $(view, '.ui-date-button'), pop = $(view, 'dialog')
  let top = 100
  button.getBoundingClientRect = () => ({ left: 20, right: 120, top, bottom: top + 28 })
  await press(button)
  assert.equal(pop.style.top, '132px')
  top = -300
  doc.dispatchEvent(new w.Event('scroll'))
  assert.equal(pop.style.top, '8px')
  w.dispatchEvent(new w.Event('resize'))
  view.close()
  await tick()
  top = 50
  doc.dispatchEvent(new w.Event('scroll'))
  assert.equal(pop.style.top, '8px', 'nothing listens once it is closed')
})

test('fields: a typed day changes the period by the rules of the calendar, a wrong one is not taken', { skip }, async () => {
  const seen = []
  const view = put(lib['date-range'].dateRange({ ...base, onChange: range => seen.push(range) }))
  await press($(view, '.ui-date-button'))
  const field = end => $(view, `.ui-date-input[data-end="${end}"]`)
  const type = async (end, text, how = 'Enter') => {
    const input = field(end)
    input.focus(); input.value = text
    input.dispatchEvent(new w.Event('input', { bubbles: true })); await tick()
    if (how === 'Enter') await key(field(end), 'Enter')
    else { field(end).blur(); await tick() }
  }
  assert.deepEqual(all(view, '.ui-date-field-name').map(node => node.textContent), ['First day', 'Last day'])
  assert.deepEqual([field('from').value, field('to').value, field('from').placeholder], ['', '', '22/12/2026'])
  assert.equal(doc.activeElement, day(view, '2026-12-22'), 'the focus still opens on the day')

  await type('to', '10/12/2026')
  assert.equal(summary(view), 'Choose the first day.', 'a last day needs a first one')
  assert.equal(field('to').value, '10/12/2026', 'what was typed stays to be corrected')
  assert.equal(field('to').getAttribute('aria-invalid'), 'true')
  await type('to', '')

  await type('from', '8/12/26')
  assert.equal(field('from').value, '08/12/2026', 'day first in en-GB, a year of two figures')
  assert.equal(summary(view), 'Choose the last day.')
  assert.equal(day(view, '2026-12-08').parentNode.getAttribute('aria-selected'), 'true')
  await type('to', '2026-12-13', 'blur')
  assert.match(summary(view), /^8.+13 Dec 2026 · 6 days$/)
  assert.deepEqual(marked(view), ['2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'])
  assert.equal($(view, '.ui-date-apply').hasAttribute('aria-disabled'), false)

  for (const [end, text, says] of [
    ['to', '31/11/2026', /^This is not a day\. Type it like 22\/12\/2026\.$/], ['to', 'soon', /^This is not a day/], ['to', '12/2026', /^This is not a day/],
    ['to', '07/12/2026', /^Not available: the last day is before the first\.$/], ['to', '25/12/2026', /the last day that can be chosen is 22 December 2026/],
    ['from', '01/10/2026', /the first day that can be chosen is 5 October 2026/], ['to', '20/01/2027', /the last day that can be chosen/],
  ]) {
    await type(end, text)
    assert.match(summary(view), says, text)
    assert.equal(field(end).value, text, 'kept in the field: ' + text)
    assert.deepEqual(marked(view).length, 6, 'the period did not change: ' + text)
    await type(end, '')
    assert.equal(field(end).value, end === 'to' ? '13/12/2026' : '08/12/2026', 'an emptied field shows the day again')
    assert.equal(field(end).hasAttribute('aria-invalid'), false)
  }

  // A day chosen in the calendar shows in the fields, and a typed day moves the months.
  // A first day that the last day does not fit (after it, or too far before it) starts a new period.
  await type('from', '10/11/2026')
  assert.deepEqual([field('to').value, summary(view)], ['', 'Choose the last day.'])
  await type('to', '12/12/2026')
  assert.match(summary(view), /30 days at most/); await type('to', '')
  await type('to', '12/11/2026')
  assert.deepEqual(titles(view), ['November 2026'])
  await press(day(view, '2026-11-20'))
  assert.deepEqual([field('from').value, field('to').value], ['20/11/2026', ''])
  await press(day(view, '2026-11-18'))
  assert.deepEqual([field('from').value, field('to').value], ['18/11/2026', '20/11/2026'])

  // Typed and then Apply, without Return: leaving the field takes the day first.
  await type('to', '21.11.2026', 'blur')
  await press($(view, '.ui-date-apply'))
  assert.deepEqual(seen, [{ from: '2026-11-18', to: '2026-11-21' }])
  assert.equal($(view, 'dialog').open, false)

  // A preset fills both, and the order of the figures is that of the language.
  await press($(view, '.ui-date-button'))
  await press($(view, '[data-preset="week"]'))
  assert.deepEqual([field('from').value, field('to').value], ['16/12/2026', '22/12/2026'])
  const us = put(lib['date-range'].dateRange({ ...base, locale: 'en-US' }))
  await press($(us, '.ui-date-button'))
  const from = $(us, '.ui-date-input[data-end="from"]')
  from.value = '12/8/2026'; from.dispatchEvent(new w.Event('input', { bubbles: true })); await tick()
  await key($(us, '.ui-date-input[data-end="from"]'), 'Enter')
  assert.equal($(us, '.ui-date-input[data-end="from"]').value, '12/08/2026')
  assert.equal(day(us, '2026-12-08').parentNode.getAttribute('aria-selected'), 'true', 'month first in en-US')

  const without = put(lib['date-range'].dateRange({ ...base, fields: false }))
  await press($(without, '.ui-date-button'))
  assert.equal($(without, '.ui-date-fields'), null)
})
