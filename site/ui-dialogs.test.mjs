// Dialog, confirmation, form field, toasts and tooltip, without a browser: node --test site/ui-dialogs.test.mjs
// The DOM is jsdom, with the parts it lacks added below: showModal, close, :modal, popovers. jsdom, React 19
// and react-dom come from UI_DEPS, then node_modules next to this file, then the dashboard of the Tauri
// worktree. Without them only the tests that need no document run, and the others are skipped with a note.
// Real layout, both engines, the top layer and inertness are checked by the page named in ui-shell.md.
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
// Waits for the fact, not for a number of milliseconds: a busy machine fires timers late.
const until = async (seen, limit = 4000) => { for (const end = Date.now() + limit; !seen() && Date.now() < end;) await sleep(20) }

let lib, w, doc, React, act, createRoot, server, temp, opened = []
const uncaught = []
const load = name => import(pathToFileURL(join(temp, 'lib', name)).href)
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-dialogs-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // jsdom only prints what a callback throws, and the test it belongs to passes: collected here, and the last hook fails.
  w.addEventListener('error', event => uncaught.push(event.error?.stack || event.message))
  // What jsdom lacks. Events come in the order of the platform: beforetoggle at once, toggle and close in a later task.
  const fire = (el, type, more) => el.dispatchEvent(Object.assign(new w.Event(type, { cancelable: type === 'cancel' }), more))
  Object.assign(w.HTMLDialogElement.prototype, {
    showModal() {
      if (this.open) throw new Error('InvalidStateError: the dialog is already open')
      if (!this.isConnected) throw new Error('InvalidStateError: the dialog is not in the document')
      fire(this, 'beforetoggle', { oldState: 'closed', newState: 'open' })
      this._back = doc.activeElement
      this.setAttribute('open', '')
      this._modal = true
      opened.push(this)
      setTimeout(() => fire(this, 'toggle', { oldState: 'closed', newState: 'open' }))
    },
    close() {
      if (!this.open) return
      fire(this, 'beforetoggle', { oldState: 'open', newState: 'closed' })
      this.removeAttribute('open')
      this._modal = false
      opened = opened.filter(dialog => dialog !== this)
      if (this._back?.isConnected) this._back.focus()
      setTimeout(() => { fire(this, 'toggle', { oldState: 'open', newState: 'closed' }); fire(this, 'close') })
    },
  })
  Object.assign(w.HTMLElement.prototype, {
    showPopover() {
      if (this.matches(':popover-open')) throw new Error('InvalidStateError: the popover is already shown')
      if (!this.isConnected) throw new Error('InvalidStateError: the popover is not in the document')
      this._shown = this.parentNode
      w.shows = (w.shows || 0) + 1
    },
    hidePopover() {
      if (!this.matches(':popover-open')) throw new Error('InvalidStateError: the popover is not shown')
      this._shown = null
    },
  })
  Object.defineProperty(w.HTMLElement.prototype, 'popover', { set(value) { this.setAttribute('popover', value) }, get() { return this.getAttribute('popover') } })
  const matches = w.Element.prototype.matches
  w.Element.prototype.matches = function (selector) {
    if (selector === ':modal') return !!this._modal && this.isConnected
    // A popover that is removed or moved is hidden by the platform.
    if (selector === ':popover-open') return !!this._shown && this.isConnected && this._shown === this.parentNode
    if (selector === ':focus-visible') return w.keyboard === true && doc.activeElement === this
    return matches.call(this, selector)
  }
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), MutationObserver: w.MutationObserver, getComputedStyle: w.getComputedStyle.bind(w), AbortController: w.AbortController, AbortSignal: w.AbortSignal, innerWidth: 1024, innerHeight: 768, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['labels', 'dialog', 'confirm', 'form-field', 'toast', 'tooltip', 'sort-list', 'card-grid', 'resource-card', 'react-dialogs', 'react-shell']) lib[name] = await load(name + '.js')
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close(); assert.deepEqual(uncaught, [], 'nothing threw outside a test') })
}
const root = () => doc.querySelector('main')
const el = (tag, props, ...kids) => { const node = Object.assign(doc.createElement(tag), props); node.append(...kids); return node }
const key = (target, name) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }); target.dispatchEvent(event); return event }
const pointer = (target, type, pointerType = 'mouse') => target.dispatchEvent(Object.assign(new w.Event(type, { bubbles: type === 'pointerdown' }), { pointerType }))
const region = () => doc.querySelector('.ui-toaster')
const titles = () => [...doc.querySelectorAll('.ui-toast:not([data-leaving]) .ui-toast-title')].map(node => node.textContent)
const spoken = () => [...doc.querySelectorAll('.ui-toaster-say')].map(node => node.textContent)
const made = []
/** A DOM toaster in the page, placed. */
async function toasters(options) {
  const view = root().appendChild(lib.toast.toaster(options))
  made.push(view)
  await tick()
  return view
}
/** Leaves the document as a test found it. */
async function clean() {
  for (const view of made.splice(0)) await (view.dispose ? view.dispose() : view.unmount())
  lib.toast.toast.dismiss()
  for (const dialog of [...opened]) dialog.close()
  await sleep(280)
  root().replaceChildren()
  doc.body.querySelectorAll('body > :not(main)').forEach(node => node.remove())
  w.keyboard = false
}
const h = (...args) => React.createElement(...args)
if (deps) test.afterEach(clean)
async function mount(element) {
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  await act(async () => view.render(element))
  let gone = false
  const unmount = async () => { if (!gone) { gone = true; await act(async () => view.unmount()) } }
  made.push({ unmount })
  return { host, render: next => act(async () => view.render(next)), unmount }
}

test('a button has its fill while its menu or popover is open, and only then', { skip }, async () => {
  const ui = await load('index.js'), { popover } = await load('surfaces.js'), css = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8')
  const rule = css.match(/^(\.rx2 \.r-button\[aria-haspopup\].*) \{\n[^}]*var\(--ui-open\)/m)[1], main = doc.querySelector('.rx2')
  // The browser says so before it shows or hides a popover. The stand-in above does not.
  const kept = globalThis.CSS, fire = (node, type, more) => node.dispatchEvent(Object.assign(new w.Event(type), more))
  globalThis.CSS = { supports: () => true }
  try {
    for (const [name, make] of [['menu', b => ui.menu(b, [{ label: 'Copy', value: 'copy' }])], ['popover', b => popover(b, 'Details', 'Text')]]) {
      const button = ui.button('More', { tone: 'ghost' }), root = make(button), panel = root.lastElementChild
      main.append(root)
      const filled = () => button.matches(rule)
      assert.deepEqual([button.getAttribute('aria-expanded'), filled()], ['false', false], name + ' closed')
      fire(panel, 'beforetoggle', { newState: 'open' })
      assert.deepEqual([button.getAttribute('aria-expanded'), filled()], ['true', true], name + ' open')
      button.dataset.tone = 'solid'
      assert.equal(filled(), false, 'a solid button keeps its colour')
      button.dataset.tone = 'ghost'
      fire(panel, 'beforetoggle', { newState: 'closed' }) // also after Escape and a press outside
      assert.deepEqual([button.getAttribute('aria-expanded'), filled()], ['false', false], name + ' closed again')
      root.remove()
    }
    const fold = ui.button('Section')
    fold.setAttribute('aria-expanded', 'true')
    main.append(fold)
    assert.equal(fold.matches(rule), false, 'what unfolds a section is not filled')
    fold.remove()
  } finally { kept ? globalThis.CSS = kept : delete globalThis.CSS }
})

test('labels: one setting, English by default, and undefined restores a word', () => {
  assert.equal(words.labels().close, 'Close')
  assert.equal(words.labels().typePhrase('revoke'), 'Type “revoke” to confirm.')
  words.setLabels({ close: 'Schliessen', cancel: 'Abbrechen', unknown: 'x' })
  assert.deepEqual([words.labels().close, words.labels().cancel, words.labels().dismiss, 'unknown' in words.labels()], ['Schliessen', 'Abbrechen', 'Dismiss', false])
  assert.equal(words.labelsFor({ close: 'Zu' }).close, 'Zu', 'the option of a component wins')
  words.setLabels({ close: undefined, cancel: undefined })
  assert.equal(words.labels().close, 'Close')
  words.setLocale('de-CH')
  assert.equal(words.locale(), 'de-CH')
  words.setLocale(undefined)
  assert.equal(words.locale(), deps ? 'en' : new Intl.DateTimeFormat().resolvedOptions().locale, 'the document language, or without a document the language of the runtime')
})

test('labels: the locale follows the document language', { skip }, () => {
  assert.equal(lib.labels.locale(), 'en')
  doc.documentElement.lang = 'fr-CA'
  assert.equal(lib.labels.locale(), 'fr-CA', 'read at each use')
  lib.labels.setLocale('ja')
  assert.equal(lib.labels.locale(), 'ja')
  lib.labels.setLocale(undefined)
  doc.documentElement.lang = 'en'
})

test('toasts wait without a toaster, then show up to max, and the queue is bounded', { skip }, async () => {
  const { toast, toaster } = lib.toast
  toast({ title: 'One' })
  toast({ title: 'Two', tone: 'error' })
  assert.equal(region(), null, 'nothing is made before a toaster exists')
  const view = await toasters({ max: 2, queue: 2 })
  assert.equal(region().parentNode, view)
  assert.equal(region().getAttribute('aria-label'), 'Notifications')
  assert.ok(region().matches(':popover-open'), 'the region is in the top layer')
  assert.deepEqual(titles(), ['One', 'Two'])
  toast({ id: 'c', title: 'Three' })
  toast({ id: 'd', title: 'Four', tone: 'error' })
  toast({ id: 'e', title: 'Five' })
  assert.deepEqual(titles(), ['One', 'Two'], 'the others wait')
  toast.dismiss(doc.querySelector('.ui-toast').dataset.toast)
  assert.deepEqual(titles(), ['Two', 'Four'], 'the oldest waiting toast that is no error was dropped, and the next one moved up')
  toast.dismiss()
  assert.deepEqual(titles(), [])
  assert.throws(() => toaster({ max: 1, queue: 1 }), /already mounted/)
  view.dispose()
  await until(() => !region())
  assert.ok(!region())
})

test('a toast with a known ID is replaced in place, and only new words are announced', { skip }, async () => {
  const { toast, toaster } = lib.toast
  const view = await toasters({ max: 3, queue: 5, labels: { dismiss: 'Weg' } })
  const [polite, urgent] = doc.querySelectorAll('.ui-toaster-say')
  assert.deepEqual([polite.getAttribute('aria-live'), urgent.getAttribute('role'), polite.textContent], ['polite', 'alert', ''], 'both exist from the start, empty')
  const id = toast({ title: 'Syncing', glyph: 'loader', duration: 0, dismissible: false })
  toast({ title: 'Other', text: 'Detail' })
  const node = doc.querySelector('.ui-toast')
  assert.equal(node.querySelector('button'), null, 'no Dismiss button')
  assert.deepEqual(spoken(), ['', ''], 'nothing is said in the task that adds the toast')
  await until(() => spoken()[0])
  assert.deepEqual(spoken(), ['Other Detail', ''])
  toast({ id, tone: 'error', title: 'The sync failed', text: 'No route', action: { label: 'Try again', run() { toast({ id: 'again', title: 'Again' }) } } })
  assert.equal(doc.querySelector('.ui-toast'), node, 'the same element, in the same place')
  assert.deepEqual(titles(), ['The sync failed', 'Other'])
  assert.equal(node.dataset.tone, 'error')
  assert.equal(node.querySelector('.ui-toast-dismiss').getAttribute('aria-label'), 'Weg', 'options left out are defaults again, words come from labels')
  await until(() => spoken()[1])
  assert.deepEqual(spoken(), ['Other Detail', 'The sync failed No route'], 'an error is an alert, and button names are not said')
  const said = urgent.firstChild
  toast({ id, tone: 'error', title: 'The sync failed', text: 'No route', duration: 1e4, action: { label: 'Try again', run() { toast({ id: 'again', title: 'Again' }) } } })
  await sleep(80)
  assert.equal(urgent.firstChild, said, 'the same words are not said again')
  node.querySelector('.ui-toast-action').click()
  assert.deepEqual(titles(), ['Other', 'Again'], 'the action runs and removes its toast')
  view.dispose()
})

test('time stops on hover, on focus and without a toaster, and goes on with what was left', { skip }, async () => {
  // Real time, with half a second to spare at each step: on a busy machine a sleep ends late.
  const { toast } = lib.toast
  const view = await toasters({ max: 3, queue: 5, duration: 1200 })
  toast({ title: 'Short' })
  toast({ title: 'Stays', duration: Infinity })
  await sleep(500)
  pointer(region(), 'pointerenter')
  await sleep(1300)
  assert.deepEqual(titles(), ['Short', 'Stays'], 'held by the pointer')
  pointer(region(), 'pointerleave')
  doc.querySelector('.ui-toast-dismiss').focus()
  await sleep(1300)
  assert.deepEqual(titles(), ['Short', 'Stays'], 'held by the focus')
  doc.activeElement.blur()
  const from = performance.now()
  await sleep(100)
  assert.deepEqual(titles(), ['Short', 'Stays'], 'about 700 ms were left, not 0')
  while (titles().length > 1 && performance.now() - from < 5000) await sleep(20)
  assert.deepEqual(titles(), ['Stays'])
  assert.ok(performance.now() - from < 1180, 'and not 1200 again')
  view.dispose()
})

test('Escape in a toast dismisses that toast only, and the focus goes to the next one or back', { skip }, async () => {
  const { toast, toaster } = lib.toast
  const outside = root().appendChild(el('button', {}, 'Outside'))
  const view = await toasters({ max: 3, queue: 5 })
  outside.focus()
  toast({ title: 'A', duration: 0 })
  toast({ title: 'B', duration: 0 })
  assert.equal(doc.activeElement, outside, 'a toast never takes the focus')
  const [a, b] = doc.querySelectorAll('.ui-toast-dismiss')
  a.focus()
  const event = key(a, 'Escape')
  assert.ok(event.defaultPrevented, 'so a dialog underneath does not close')
  assert.deepEqual(titles(), ['B'])
  assert.equal(doc.activeElement, b, 'the next toast')
  key(b, 'Escape')
  assert.equal(doc.activeElement, outside, 'back to where the focus was')
  view.dispose()
})

test('the region lives in the topmost modal dialog, also one the host opened with showModal()', { skip }, async () => {
  const { toast, toaster } = lib.toast
  const view = await toasters({ max: 3, queue: 5 })
  const first = doc.body.appendChild(el('dialog', {}, el('button', {}, 'In first')))
  const second = doc.body.appendChild(el('dialog', {}, 'Second'))
  toast({ id: 'kept', title: 'Kept', duration: 0 })
  await until(() => spoken()[0])
  const node = doc.querySelector('.ui-toast'), [polite] = doc.querySelectorAll('.ui-toaster-say'), shows = w.shows
  first.showModal()
  toast({ id: 'same', title: 'Same task', duration: 0 })
  assert.equal(region().parentNode, first, 'a toast finds the dialog that opened in the same task')
  assert.ok(region().matches(':popover-open') && w.shows === shows + 1, 'shown again, so it is last in the top layer')
  assert.ok(region().classList.contains('rx2') && region().dataset.theme === 'dark', 'outside a themed root it carries the tokens of its home')
  assert.equal(doc.querySelector('.ui-toast'), node, 'the toasts are the same elements')
  assert.equal(polite.textContent, '', 'nothing is said before the move')
  await until(() => polite.textContent)
  assert.equal(polite.textContent, 'Same task', 'said once, after the move')
  second.showModal()
  await tick()
  assert.equal(region().parentNode, second)
  first.close()
  await tick()
  assert.equal(region().parentNode, second, 'a dialog underneath that closes changes nothing')
  second.close()
  await tick()
  assert.equal(region().parentNode, view, 'back home')
  assert.ok(!region().classList.contains('rx2'))
  assert.deepEqual(titles(), ['Kept', 'Same task'])
  // A dialog that is removed while open takes the region with it. It comes back with the next toast.
  const third = doc.body.appendChild(el('dialog', {}, 'Third'))
  third.showModal()
  await tick()
  third.remove()
  opened = []
  toast({ title: 'After' })
  assert.equal(region().parentNode, view)
  view.dispose()
})

test('100 toasters leave no listener, no element and no timer behind', { skip }, async () => {
  const { toast, toaster } = lib.toast
  const live = new Set, add = doc.addEventListener, remove = doc.removeEventListener, Observer = globalThis.MutationObserver
  doc.addEventListener = function (type, fn, options) { live.add(type); return add.call(this, type, fn, options) }
  doc.removeEventListener = function (type, fn, options) { live.delete(type); return remove.call(this, type, fn, options) }
  globalThis.MutationObserver = class extends Observer { observe(...args) { live.add(this); return super.observe(...args) } disconnect() { live.delete(this); return super.disconnect() } }
  let seen = 0
  try {
    for (let i = 0; i < 100; i++) {
      const view = root().appendChild(toaster({ max: 2, queue: 2 }))
      seen += live.size
      toast({ title: 'T' + i })
      toast.dismiss()
      view.dispose()
      view.remove()
    }
  } finally { Object.assign(doc, { addEventListener: add, removeEventListener: remove }); globalThis.MutationObserver = Observer }
  assert.ok(seen >= 100, 'the toaster listens on the document while mounted')
  assert.equal(live.size, 0, 'every listener and observer on the document was removed')
  await until(() => !doc.querySelector('.ui-toaster, .ui-toast, .ui-toaster-home'))
  assert.equal(doc.querySelectorAll('.ui-toaster, .ui-toast, .ui-toaster-home').length, 0)
})

test('React: Toaster in StrictMode shows each toast once, and content of React fills its slot', { skip }, async () => {
  const { Toaster, toast } = lib['react-dialogs']
  const view = await mount(h(React.StrictMode, null, h(Toaster, { max: 3, queue: 5, id: 'notes', className: 'mine' })))
  await act(async () => { toast({ id: 'r', title: 'Failed', tone: 'error', text: h('em', null, 'A report'), duration: 0 }) })
  assert.equal(doc.querySelectorAll('.ui-toaster').length, 1, 'one region')
  assert.equal(doc.querySelectorAll('.ui-toaster-say').length, 2, 'one pair of live elements')
  assert.deepEqual([region().id, region().className], ['notes', 'ui-toaster mine'])
  assert.equal(doc.querySelectorAll('.ui-toast').length, 1)
  assert.equal(doc.querySelector('.ui-toast-text').innerHTML, '<em>A report</em>')
  await until(() => spoken()[1])
  assert.deepEqual(spoken(), ['', 'Failed A report'])
  await view.unmount()
  assert.equal(region(), null, 'without a toaster the region leaves the document')
  const again = await mount(h(Toaster, { max: 3, queue: 5 }))
  assert.equal(doc.querySelector('.ui-toast-text').innerHTML, '<em>A report</em>', 'the toast waited and is shown again')
  await again.unmount()
})

for (const order of ['the old layout leaves after the new one has mounted', 'the standing-by layout leaves first']) {
  test('React: two Toasters, ' + order, { skip }, async () => {
    const { Toaster, toast } = lib['react-dialogs']
    const a = await mount(h(Toaster, { max: 1, queue: 5, duration: 1000, position: 'top-start' }))
    await act(async () => {
      toast({ id: 'on', title: 'On screen', text: h('b', null, 'rich') })
      toast({ id: 'wait', title: 'Waiting' })
    })
    await until(() => spoken()[0])
    const b = await mount(h(React.StrictMode, null, h(Toaster, { max: 2, queue: 5, position: 'bottom-end' })))
    assert.equal(doc.querySelectorAll('.ui-toaster').length, 1, 'the second one stands by: no second region')
    assert.equal(doc.querySelectorAll('.ui-toaster-say').length, 2)
    assert.equal(region().parentNode, a.host.querySelector('.ui-toaster-home'))
    assert.equal(region().dataset.position, 'top-start', 'the options of the active one count')
    assert.deepEqual(titles(), ['On screen'])
    const node = doc.querySelector('.ui-toast'), [polite] = doc.querySelectorAll('.ui-toaster-say'), said = polite.firstChild
    pointer(region(), 'pointerenter')
    await sleep(120)
    if (order.startsWith('the old')) {
      await a.unmount()
      assert.equal(region().parentNode, b.host.querySelector('.ui-toaster-home'), 'the one that waited longest took over')
      assert.equal(region().dataset.position, 'bottom-end')
      assert.equal(doc.querySelector('.ui-toast'), node, 'the toast on screen is the same element')
      assert.equal(doc.querySelector('.ui-toast-text').innerHTML, '<b>rich</b>')
      assert.deepEqual(titles(), ['On screen', 'Waiting'], 'max is 2 now, so the waiting one is shown')
      assert.equal(polite.firstChild, null, 'nothing is left to be read again after the move')
      await until(() => polite.textContent)
      assert.equal(polite.textContent, 'Waiting', 'only the new toast is said')
    } else {
      await b.unmount()
      assert.equal(region().parentNode, a.host.querySelector('.ui-toaster-home'))
      assert.deepEqual(titles(), ['On screen'])
      assert.equal(polite.firstChild, said, 'nothing was touched')
    }
    await sleep(1000)
    assert.ok(titles().includes('On screen'), 'still held by the pointer, as before the change')
    pointer(region(), 'pointerleave')
    await sleep(200)
    assert.ok(titles().includes('On screen'), 'it goes on with the time that was left')
    await (order.startsWith('the old') ? b : a).unmount()
    await clean()
  })
}

test('React: a Toaster takes over while a modal dialog is open', { skip }, async () => {
  const { Toaster, toast } = lib['react-dialogs']
  const a = await mount(h(Toaster, { max: 1, queue: 5 }))
  const b = await mount(h(Toaster, { max: 1, queue: 5 }))
  const modal = doc.body.appendChild(el('dialog', {}, 'Modal'))
  await act(async () => {
    toast({ id: 'on', title: 'On screen', duration: 0 })
    toast({ id: 'wait', title: 'Waiting', duration: 0 })
    modal.showModal()
  })
  await until(() => spoken()[0])
  assert.equal(region().parentNode, modal)
  const node = doc.querySelector('.ui-toast'), [polite] = doc.querySelectorAll('.ui-toaster-say'), said = polite.firstChild
  await a.unmount()
  assert.equal(region().parentNode, modal, 'it stays in the dialog')
  assert.ok(region().matches(':popover-open'))
  assert.equal(doc.querySelector('.ui-toast'), node)
  assert.equal(polite.firstChild, said, 'not moved, so nothing changed for a screen reader')
  assert.deepEqual(titles(), ['On screen'])
  modal.close()
  await tick()
  assert.equal(region().parentNode, b.host.querySelector('.ui-toaster-home'), 'home is the new toaster')
  await act(async () => toast.dismiss('on'))
  assert.deepEqual(titles(), ['Waiting'])
  await b.unmount()
})

test('DOM and React toasters together: React stands by, and toaster() refuses while React is active', { skip }, async () => {
  const { Toaster, toast } = lib['react-dialogs'], { toaster } = lib.toast
  const view = await toasters({ max: 3, queue: 5 })
  const react = await mount(h(Toaster, { max: 3, queue: 5 }))
  await act(async () => { toast({ title: 'Text', duration: 0 }) })
  assert.equal(region().parentNode, view, 'the DOM toaster shows the toasts')
  const node = doc.querySelector('.ui-toast')
  view.dispose()
  await act(async () => {})
  assert.equal(region().parentNode, react.host.querySelector('.ui-toaster-home'), 'the React one takes over')
  assert.equal(doc.querySelector('.ui-toast'), node)
  assert.throws(() => toaster({ max: 1, queue: 1 }), /already mounted/)
  await react.unmount()
})

test('dialog: opens modal, links its parts, gives the first focus and reports every way of closing', { skip }, async () => {
  const { dialog } = lib.dialog, { formField } = lib['form-field']
  const opener = root().appendChild(el('button', {}, 'Open'))
  opener.focus()
  const closes = []
  const body = el('div', {}, el('button', { id: 'first' }, 'First'), formField({ label: 'Name', autofocus: true }))
  const box = dialog({ title: 'New rule', description: 'A rule of this store.', content: body, footer: el('button', {}, 'Add'), open: true, onClose: () => closes.push(1) })
  assert.equal(box.parentNode, root(), 'it mounted itself in the themed root of its opener')
  assert.ok(box.matches(':modal'))
  const title = box.querySelector('.ui-dialog-title')
  assert.deepEqual([box.getAttribute('aria-labelledby'), box.getAttribute('aria-describedby'), box.getAttribute('role')], [title.id, box.querySelector('.ui-dialog-description').id, null])
  assert.equal(doc.activeElement, box.querySelector('.ui-field-input'), 'the element marked for the first focus wins')
  const close = box.querySelector('.ui-dialog-close')
  assert.equal(close.getAttribute('aria-label'), 'Close')
  assert.equal(box.querySelector('.ui-dialog-panel').lastChild, close, 'Close is last in the tab order')
  close.click()
  assert.ok(key(body, 'Escape').defaultPrevented)
  const cancel = new w.Event('cancel', { cancelable: true })
  box.dispatchEvent(cancel)
  assert.ok(cancel.defaultPrevented, 'the platform never closes it by itself')
  pointer(box, 'pointerdown')
  box.click()
  assert.equal(closes.length, 4, 'Close, Escape, a close request and a press outside')
  pointer(body, 'pointerdown')
  box.click()
  assert.equal(closes.length, 4, 'a press that began inside is not a press outside')
  assert.ok(box.open, 'the host owns the state')
  box.update({ busy: true })
  await tick()
  close.click()
  key(body, 'Escape')
  pointer(box, 'pointerdown')
  box.click()
  assert.deepEqual([closes.length, box.getAttribute('aria-busy'), close.getAttribute('aria-disabled')], [4, 'true', 'true'], 'busy: nothing leaves')
  box.close()
  await until(() => box.open)
  assert.ok(box.open, 'a busy dialog that the platform closed opens again')
  box.update({ busy: false, open: false })
  await tick()
  assert.ok(!box.open)
  assert.equal(doc.activeElement, opener, 'focus is back on the opener')
  assert.equal(box.parentNode, root(), 'still there while it fades')
  box.update({ open: true })
  await tick()
  assert.ok(box.open, 'opened again during the fade')
  box.update({ open: false })
  await until(() => !box.parentNode)
  assert.ok(!box.parentNode, 'it removed itself')
  box.dispose()
  // Without a mark the first control of the content gets the focus, without controls the heading.
  const plain = dialog({ title: 'Plain', content: el('p', {}, 'Text'), open: true, onClose() {}, side: 'end', size: 'lg', labels: { close: 'Zu' } })
  assert.equal(doc.activeElement, plain.querySelector('.ui-dialog-title'))
  assert.deepEqual([plain.dataset.side, plain.dataset.size, plain.querySelector('.ui-dialog-close').getAttribute('aria-label')], ['end', 'lg', 'Zu'])
  plain.dispose()
  assert.ok(!plain.isConnected && !plain.open, 'dispose closes and removes at once')
})

test('confirm: first focus, exact phrase, busy, a refused action and every result', { skip }, async () => {
  const { confirm } = lib.confirm
  const opener = root().appendChild(el('button', {}, 'Ask'))
  const box = () => doc.querySelector('.ui-confirm[open]'), action = () => box().querySelector('.ui-confirm-action'), cancel = () => box().querySelector('.ui-confirm-cancel')
  opener.focus()
  let result = confirm({ title: 'Send?', action: 'Send' })
  assert.equal(box().getAttribute('role'), 'alertdialog')
  assert.equal(box().querySelector('.ui-dialog-close'), null, 'no Close button')
  assert.ok(doc.activeElement === cancel(), 'Cancel has the focus, also when nothing is destroyed: a second Enter does not confirm')
  pointer(box(), 'pointerdown')
  box().click()
  assert.ok(box(), 'a press outside does nothing')
  action().click()
  assert.equal(await result, true)
  assert.equal(doc.activeElement, opener, 'focus was back before the promise resolved')

  result = confirm({ title: 'Remove?', text: 'It is gone for good.', action: 'Remove', danger: true })
  assert.equal(doc.activeElement, cancel(), 'destructive: Cancel has the focus, so Enter alone never confirms')
  assert.deepEqual([action().dataset.tone, cancel().textContent, box().getAttribute('aria-describedby') !== null], ['danger', 'Cancel', true])
  key(cancel(), 'Escape')
  assert.equal(await result, false)

  result = confirm({ title: 'Again?', action: 'Show again', focus: 'action' })
  assert.ok(doc.activeElement === action(), 'a host may ask for the action, for a harmless question')
  action().click()
  assert.equal(await result, true)
  result = confirm({ title: 'Remove?', action: 'Remove', danger: true, focus: 'action' })
  assert.ok(doc.activeElement === cancel(), 'never when the action destroys')
  cancel().click()
  assert.equal(await result, false)
  const own = el('input')
  own.setAttribute('data-autofocus', '')
  result = confirm({ title: 'How much?', action: 'Pay', content: own, focus: 'action' })
  assert.ok(doc.activeElement === own, 'an element of the content that asks for the focus keeps it')
  cancel().click()
  assert.equal(await result, false)

  const first = el('input')
  first.setAttribute('autofocus', '')
  result = confirm({ title: 'Which?', action: 'Remove', typed: 'yes', content: first })
  assert.ok(doc.activeElement === first, 'and it comes before the phrase field, which stands under it')
  cancel().click()
  assert.equal(await result, false)

  let fail = true, runs = 0
  result = confirm({ title: 'Revoke', action: 'Revoke', danger: true, typed: 'Revoke', content: el('b', {}, 'check word'),
    run: async () => { runs++; await sleep(30); if (fail) throw new Error('Not allowed') } })
  const input = box().querySelector('.ui-confirm-input'), type = text => { input.value = text; input.dispatchEvent(new w.Event('input', { bubbles: true })) }
  assert.equal(doc.activeElement, input, 'the phrase field has the focus')
  assert.match(box().querySelector('.ui-confirm-phrase').textContent, /Type “Revoke” to confirm\./)
  assert.equal(action().getAttribute('aria-disabled'), 'true')
  type('revoke')
  await tick()
  assert.equal(action().getAttribute('aria-disabled'), 'true', 'case counts')
  key(input, 'Enter')
  assert.equal(runs, 0)
  type('  Revoke ')
  await tick()
  assert.equal(action().getAttribute('aria-disabled'), null, 'spaces around it do not')
  key(input, 'Enter')
  await tick()
  assert.equal(runs, 1, 'Enter in the field confirms once the phrase matches')
  assert.deepEqual([action().getAttribute('aria-disabled'), cancel().getAttribute('aria-disabled'), action().textContent, box().querySelector('.ui-confirm-status').textContent, box().getAttribute('aria-busy')],
    ['true', 'true', 'Revoke', 'Working…', 'true'], 'busy: locked, same text, announced')
  cancel().click()
  key(input, 'Escape')
  action().click()
  await until(() => box().querySelector('.ui-confirm-error')?.textContent)
  assert.equal(runs, 1, 'a second press while busy does nothing')
  const error = box().querySelector('.ui-confirm-error')
  assert.deepEqual([error.textContent, error.getAttribute('role'), action().getAttribute('aria-describedby'), input.value, action().getAttribute('aria-disabled')],
    ['Not allowed', 'alert', error.id, '  Revoke ', null], 'refused: it stays open with the message, the phrase stays, the buttons unlock')
  fail = false
  action().click()
  await tick()
  assert.equal(error.textContent, '', 'the next try clears the message')
  assert.equal(await result, true)
  assert.equal(runs, 2)

  result = confirm({ title: 'Empty', action: 'Go', run: () => Promise.reject(new Error('')) })
  action().click()
  await until(() => box().querySelector('.ui-confirm-error')?.textContent)
  assert.equal(box().querySelector('.ui-confirm-error').textContent, 'That didn’t work.', 'an error without a message gets the built-in one')
  cancel().click()
  assert.equal(await result, false)

  const view = new AbortController
  result = confirm({ title: 'View', action: 'Go', signal: view.signal, run: () => new Promise(() => {}) })
  action().click()
  await tick()
  view.abort()
  assert.equal(await result, false, 'the signal closes it, also while busy')
  assert.equal(await confirm({ title: 'Late', action: 'Go', signal: view.signal }), false)
  await until(() => !doc.querySelector('.ui-confirm'))
  assert.equal(doc.querySelectorAll('.ui-confirm').length, 0, 'every confirmation removed itself')
})

test('confirm over a drawer: it stacks, Escape reaches the top one, and toasts follow', { skip }, async () => {
  const { dialog } = lib.dialog, { confirm } = lib.confirm, { toast, toaster } = lib.toast
  const view = await toasters({ max: 3, queue: 5 })
  let closed = 0
  const remove = el('button', {}, 'Remove')
  const drawer = dialog({ title: 'Post', side: 'end', content: remove, open: true, onClose: () => closed++ })
  await tick()
  assert.equal(region().parentNode, drawer)
  const result = confirm({ title: 'Remove this post?', action: 'Remove', danger: true })
  await tick()
  const box = doc.querySelector('.ui-confirm')
  assert.ok(drawer.open && box.open)
  assert.equal(region().parentNode, box, 'the toasts are in the confirmation')
  toast({ tone: 'error', title: 'Failed' })
  key(doc.activeElement, 'Escape')
  assert.equal(await result, false)
  assert.equal(closed, 0, 'the drawer stays open')
  await tick()
  assert.equal(region().parentNode, drawer, 'and has the toasts again')
  assert.equal(doc.activeElement, remove, 'focus returned into the drawer')
  assert.deepEqual(titles(), ['Failed'])
  drawer.dispose()
  view.dispose()
})

test('a field tells the system what to do to typed words, only when asked', async () => {
  const { formField } = lib['form-field']
  const set = root().appendChild(formField({ label: 'Code', autoCapitalize: 'characters', autoCorrect: false, spellCheck: false })).querySelector('input')
  assert.deepEqual(['autocapitalize', 'autocorrect', 'spellcheck'].map(name => set.getAttribute(name)), ['characters', 'off', 'false'])
  const on = root().appendChild(formField({ label: 'Note', autoCorrect: true, spellCheck: true })).querySelector('input')
  assert.deepEqual(['autocapitalize', 'autocorrect', 'spellcheck'].map(name => on.getAttribute(name)), [null, 'on', 'true'])
  const plain = root().appendChild(formField({ label: 'Name' })).querySelector('input')
  assert.deepEqual(['autocapitalize', 'autocorrect', 'spellcheck'].map(name => plain.hasAttribute(name)), [false, false, false], 'left out, the platform decides')
  const ui = await import('./ui/lib/index.js')
  const small = ui.field('Code', { autoCapitalize: 'none', autoCorrect: false, spellCheck: false })
  assert.deepEqual(['autocapitalize', 'autocorrect', 'spellcheck'].map(name => small.getAttribute(name)), ['none', 'off', 'false'])
  assert.deepEqual(['autocapitalize', 'autocorrect', 'spellcheck'].map(name => ui.field('Code').hasAttribute(name)), [false, false, false])
})

test('form field: label, hint, error and required are linked, and the platform knows the error', { skip }, async () => {
  const { formField } = lib['form-field']
  const seen = []
  const field = root().appendChild(formField({ label: 'Email', type: 'email', name: 'email', hint: 'For sign-in.', required: true, autocomplete: 'email', placeholder: 'you@example.com', prefix: '@', suffix: el('button', {}, 'Show'), value: 'a', onChange: value => seen.push(value) }))
  const input = field.querySelector('input'), label = field.querySelector('label'), hint = field.querySelector('.ui-field-hint'), error = field.querySelector('.ui-field-error')
  assert.deepEqual([label.htmlFor, label.textContent, input.type, input.name, input.required, input.autocomplete, input.placeholder, input.value], [input.id, 'Email *', 'email', 'email', true, 'email', 'you@example.com', 'a'])
  assert.deepEqual([input.getAttribute('aria-describedby'), input.getAttribute('aria-invalid'), error.getAttribute('role'), error.textContent], [hint.id, null, 'alert', ''], 'the element for the error exists from the start')
  assert.deepEqual([...field.querySelectorAll('.ui-field-affix')].map(node => node.textContent), ['@', 'Show'])
  input.value = 'ab'
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.deepEqual(seen, ['ab'])
  field.update({ value: 'ab', error: 'Enter a full address.' })
  await tick()
  assert.equal(field.querySelector('input'), input, 'changed in place')
  assert.deepEqual([input.getAttribute('aria-describedby'), input.getAttribute('aria-invalid'), error.textContent, field.dataset.invalid, hint.isConnected], [hint.id + ' ' + error.id, 'true', 'Enter a full address.', '', true])
  assert.ok(input.validity.customError && !input.checkValidity(), 'checkValidity agrees with the host')
  const invalid = new w.Event('invalid', { cancelable: true })
  input.dispatchEvent(invalid)
  assert.ok(invalid.defaultPrevented, 'the bubble of the browser is suppressed')
  field.update({ error: undefined })
  await tick()
  assert.deepEqual([input.getAttribute('aria-invalid'), input.validity.customError, error.textContent], [null, false, ''])

  // Without `value` the field keeps its own text: a secret is read once from the form.
  const form = root().appendChild(el('form'))
  const secret = form.appendChild(formField({ label: 'API key', name: 'key', type: 'password' }))
  secret.querySelector('input').value = 'sk-1'
  secret.update({ hint: 'Sent once.' })
  await tick()
  assert.equal(new w.FormData(form).get('key'), 'sk-1', 'an update leaves the text alone')
  assert.ok(!secret.outerHTML.includes('sk-1'), 'the text is in no attribute')

  // A control of the host. The field finds the element to link, or names the returned element as a group.
  let calls = 0
  const select = el('span', {}, el('select', {}, el('option', {}, 'Helper')))
  const role = root().appendChild(formField({ label: 'Role', hint: 'A Manager works on its own sites.', required: true, control: () => (calls++, select) }))
  const inner = select.firstChild
  assert.deepEqual([role.querySelector('label').htmlFor, inner.getAttribute('aria-describedby'), inner.getAttribute('aria-required')], [inner.id, role.querySelector('.ui-field-hint').id, 'true'])
  role.update({ error: 'Choose one.' })
  await tick()
  assert.deepEqual([calls, inner.getAttribute('aria-invalid'), inner.getAttribute('aria-describedby').split(' ').length], [1, 'true', 2], 'called once, then kept in step')
  const own = root().appendChild(formField({ label: 'Own', control: link => el('div', {}, el('span', { id: link.id, tabIndex: 0 }, 'x')) }))
  assert.equal(own.querySelector('label').htmlFor, own.querySelector('span[tabindex]').id, 'the id the host placed is used')
  const group = root().appendChild(formField({ label: 'Days', control: () => el('div', {}, 'Mon Tue') }))
  const days = group.querySelector('.ui-field-frame > div')
  assert.deepEqual([days.getAttribute('role'), days.getAttribute('aria-labelledby')], ['group', group.querySelector('label').id])
  for (const each of [field, secret, role, own, group]) each.dispose()
})

test('tooltip: delay, the next one at once, keyboard, touch, Escape and the description', { skip }, async () => {
  const { tooltip } = lib.tooltip
  const errors = [], error = console.error
  console.error = (...args) => errors.push(args[0])
  try {
    const a = root().appendChild(el('button', { ariaLabel: 'Inspector' }))
    a.setAttribute('aria-label', 'Inspector')
    const b = root().appendChild(el('button', {}, 'Copy'))
    const bare = root().appendChild(el('button'))
    const first = tooltip(a, { text: 'Show details', shortcut: '⌥⌘I', delay: 120, side: 'bottom' })
    const second = tooltip(b, { text: 'copy', delay: 120 })
    const third = tooltip(bare, { text: 'Only a hint', delay: 120 })
    const tip = () => doc.querySelector('.ui-tooltip'), shown = () => !!tip()?.matches(':popover-open')
    assert.equal(root().children.length, 3, 'nothing is wrapped and nothing is added')
    assert.equal(a.getAttribute('aria-description'), 'Show details', 'the text is the description')
    assert.equal(b.getAttribute('aria-description'), null, 'not when it repeats the name')
    assert.equal(bare.getAttribute('aria-label'), null, 'never the name')
    assert.equal(errors.length, 1, 'a target without a name is reported')
    const from = performance.now()
    pointer(a, 'pointerenter')
    assert.ok(!shown())
    await until(shown)
    assert.ok(shown() && performance.now() - from > 110, 'not before the delay')
    assert.deepEqual([tip().textContent, tip().getAttribute('role'), tip().dataset.side, tip().querySelector('kbd').textContent, tip().parentNode], ['Show details⌥⌘I', 'tooltip', 'bottom', '⌥⌘I', root()])
    pointer(a, 'pointerleave')
    pointer(tip(), 'pointerenter')
    await sleep(120)
    assert.ok(shown(), 'the pointer may rest on the tooltip')
    pointer(tip(), 'pointerleave')
    assert.ok(!shown())
    pointer(b, 'pointerenter')
    assert.ok(shown() && tip().textContent === 'copy' && tip().hasAttribute('data-instant'), 'the next one opens at once')
    pointer(b, 'pointerdown')
    assert.ok(!shown(), 'a press closes it')
    pointer(b, 'pointerleave')
    await sleep(340)
    pointer(a, 'pointerenter', 'touch')
    await sleep(160)
    assert.ok(!shown(), 'a touch never opens it')
    pointer(b, 'pointerenter')
    await tick()
    pointer(b, 'pointerleave')
    await sleep(140)
    assert.ok(!shown(), 'leaving before the delay opens nothing')
    w.keyboard = true
    a.focus()
    assert.ok(shown(), 'keyboard focus opens it at once')
    first.update({ text: 'Hide details' })
    assert.deepEqual([tip().textContent, a.getAttribute('aria-description')], ['Hide details⌥⌘I', 'Hide details'])
    let reached = 0
    root().addEventListener('keydown', () => reached++)
    assert.ok(key(a, 'Escape').defaultPrevented && !shown() && reached === 0, 'Escape closes the tooltip and nothing else')
    key(a, 'Escape')
    assert.equal(reached, 1, 'the second Escape goes on')
    a.blur()
    w.keyboard = false
    b.focus()
    assert.ok(!shown(), 'focus from a press does not open it')
    w.keyboard = true
    a.focus()
    a.remove()
    await tick()
    assert.ok(!shown(), 'it closes when its target leaves the document')
    for (const each of [first, second, third]) { each.dispose(); each.dispose() }
    assert.ok(first.signal.aborted && a.getAttribute('aria-description') === null)
    pointer(b, 'pointerenter')
    await sleep(160)
    assert.ok(!shown(), 'nothing listens after dispose')
  } finally { console.error = error }
})

test('React: Dialog, ConfirmDialog, FormField and Tooltip in StrictMode', { skip }, async () => {
  const { Dialog, ConfirmDialog, FormField, Tooltip } = lib['react-dialogs']
  const results = [], closes = []
  let fail = true
  const App = ({ open, asking, error }) => h(React.StrictMode, null,
    h(Tooltip, { text: 'Opens the drawer', delay: 0 }, h('button', { id: 'opener', 'aria-label': 'Open' })),
    h(Dialog, { id: 'drawer', className: 'mine', title: 'Post', side: 'end', open, onClose: () => closes.push(1), footer: h('button', null, 'Save'),
      content: h(React.Fragment, null,
        h(FormField, { label: 'Title', value: 'Hello', onChange() {}, error, hint: 'Shown on the site.' }),
        h(FormField, { label: 'Role', control: link => h('select', { ...link, defaultValue: 'a' }, h('option', { value: 'a' }, 'A')) }),
        h(ConfirmDialog, { open: asking, title: 'Remove?', action: 'Remove', danger: true, onResult: result => results.push(result), run: async () => { await sleep(20); if (fail) throw new Error('No') } })) }))
  doc.body.focus()
  const view = await mount(h(App, { open: false, asking: false }))
  assert.equal(doc.querySelector('dialog'), null, 'a closed dialog renders nothing')
  const opener = doc.getElementById('opener')
  assert.deepEqual([opener.parentNode, opener.getAttribute('aria-description')], [view.host, 'Opens the drawer'], 'the tooltip added no wrapper')
  opener.focus()
  await view.render(h(App, { open: true, asking: false, error: 'Too short.' }))
  const drawer = doc.getElementById('drawer')
  assert.ok(drawer.open && drawer.matches(':modal') && drawer.className === 'ui-dialog mine')
  assert.equal(doc.querySelectorAll('dialog').length, 1, 'StrictMode made one dialog')
  const input = drawer.querySelector('.ui-field-input'), select = drawer.querySelector('select')
  assert.equal(doc.activeElement, input, 'the first control of the content has the focus')
  assert.deepEqual([input.value, input.getAttribute('aria-invalid'), input.getAttribute('aria-describedby').split(' ').length, input.validity.customError], ['Hello', 'true', 2, true])
  assert.deepEqual([drawer.querySelector('label[for="' + select.id + '"]').textContent, select.getAttribute('aria-describedby')], ['Role', null])
  await view.render(h(App, { open: true, asking: true }))
  const box = doc.querySelector('.ui-confirm')
  assert.ok(box.open && drawer.open && drawer.contains(box), 'the confirmation is rendered inside the drawer and lies above it')
  assert.equal(doc.activeElement, box.querySelector('.ui-confirm-cancel'))
  await act(async () => { key(doc.activeElement, 'Escape') })
  assert.deepEqual([results, closes], [[false], []], 'Escape reached the confirmation only')
  await view.render(h(App, { open: true, asking: false }))
  await view.render(h(App, { open: true, asking: true }))
  await act(async () => { doc.querySelector('.ui-confirm-action').click() })
  await act(() => until(() => doc.querySelector('.ui-confirm-error')?.textContent))
  assert.equal(doc.querySelector('.ui-confirm-error').textContent, 'No')
  fail = false
  await act(async () => { doc.querySelector('.ui-confirm-action').click() })
  await act(() => until(() => results.length > 1))
  assert.deepEqual(results, [false, true], 'onResult once per opening')
  await view.render(h(App, { open: true, asking: false }))
  await act(() => until(() => !doc.querySelector('.ui-confirm')))
  assert.ok(!doc.querySelector('.ui-confirm'), 'unmounted after the fade')
  await act(async () => { drawer.querySelector('.ui-dialog-close').click() })
  assert.deepEqual(closes, [1])
  await view.render(h(App, { open: false, asking: false }))
  assert.equal(doc.activeElement, opener, 'focus is back on the opener')
  await act(() => until(() => !doc.querySelector('dialog')))
  assert.ok(!doc.querySelector('dialog'))
  // 100 mounts leave nothing behind.
  for (let i = 0; i < 100; i++) {
    await view.render(h(App, { open: true, asking: true }))
    await view.render(null)
  }
  assert.equal(doc.querySelectorAll('dialog, .ui-tooltip:not(:empty) ~ .ui-tooltip').length, 0)
  assert.equal(opened.length, 0, 'no dialog was left open')
  await view.unmount()
})

test('React: a confirmation that opens in the same step as the dialog around it ends on top', { skip }, async () => {
  const { Dialog, ConfirmDialog } = lib['react-dialogs']
  await mount(h(Dialog, { title: 'Post', side: 'end', open: true, onClose() {}, content: h(ConfirmDialog, { open: true, title: 'Remove?', action: 'Remove', danger: true, onResult() {} }) }))
  assert.deepEqual(opened.map(dialog => dialog.className), ['ui-dialog', 'ui-dialog ui-confirm'], 'React runs the effects of the inner one first: it was opened again, above')
  assert.equal(doc.activeElement, doc.querySelector('.ui-confirm-cancel'), 'and it has the focus')
})

test('React: server render, and one definition gives the same markup in both forms', { skip }, async () => {
  const { Dialog, ConfirmDialog, FormField, Toaster, Tooltip } = lib['react-dialogs'], { formField } = lib['form-field'], { dialog } = lib.dialog
  const html = server.renderToString(h(React.StrictMode, null,
    h(Toaster, { max: 3, queue: 5 }),
    h(Dialog, { title: 'Closed', content: 'x', open: false, onClose() {} }),
    h(ConfirmDialog, { title: 'Closed', action: 'Go', open: false, onResult() {} }),
    h(Tooltip, { text: 'Tip' }, h('button', { 'aria-label': 'B' }))))
  assert.equal(html, '<div class="ui-toaster-home"></div><button aria-label="B"></button>', 'closed dialogs render nothing, the toaster only its home')
  // The same elements, attributes and text. IDs differ by design, and each form writes attributes in its own order.
  const strip = text => {
    const box = doc.createElement('template')
    box.innerHTML = text
    const write = node => node.nodeType !== 1 ? node.data : '<' + node.localName + [...node.attributes].map(a => ' ' + a.name + (/^(id|for|aria-describedby|aria-labelledby)$/.test(a.name) ? '' : '=' + a.value)).sort().join('') + '>' + [...node.childNodes].map(write).join('')
    return [...box.content.childNodes].map(write).join('')
  }
  const field = { label: 'Email', type: 'email', name: 'email', hint: 'For sign-in.', error: 'Wrong.', required: true, placeholder: 'you@example.com', prefix: '@' }
  assert.equal(strip(server.renderToStaticMarkup(h(FormField, { ...field, className: 'mine' }))), strip(formField({ ...field, className: 'mine' }).outerHTML))
  const open = { title: 'Open on the server', description: 'About', content: 'Body', footer: 'Foot', open: true, onClose() {} }
  const box = dialog(open), markup = server.renderToStaticMarkup(h(Dialog, open))
  // In the browser the open dialog also carries the sizes it publishes for the toasts.
  assert.match(box.getAttribute('style'), /--ui-dialog-foot: \d+px; --ui-dialog-height: \d+px/)
  assert.equal(strip(markup), strip(box.outerHTML.replace(' open=""', '').replace(/ style="[^"]*"/, '')), 'an open dialog is rendered closed on the server, and opens in the browser')
  box.dispose()
})

test('no dialog is a Tab stop itself: where the engine can focus a dialog, every form takes that stop away', { skip }, async () => {
  globalThis.HTMLElement ??= w.HTMLElement
  w.HTMLElement.prototype.scrollIntoView ??= () => {}
  const proto = w.HTMLDialogElement.prototype, range = { label: 'Period', locale: 'en-US', defaultValue: { from: '2026-12-01', to: '2026-12-02' } }
  // A copy of the library for each engine: it asks once. `can` stands for newer WebKit and Chrome, where a dialog takes the focus without a tabindex.
  for (const can of [true, false]) {
    const folder = can ? 'lib-can' : 'lib-cannot'
    cpSync(join(temp, 'lib'), join(temp, folder), { recursive: true })
    const names = ['index', 'dialog', 'confirm', 'date-range', 'spotlight', 'surfaces', 'react-dialogs', 'react-overlays', 'react-navigation']
    const [index, box, ask, dates, spotlight, surfaces, dialogs, overlays, navigation] = await Promise.all(names.map(name => import(pathToFileURL(join(temp, folder, name + '.js')).href)))
    if (can) proto.focus = function (options) {
      const own = this.hasAttribute('tabindex')
      if (!own) this.setAttribute('tabindex', '0')
      w.HTMLElement.prototype.focus.call(this, options)
      if (!own) this.removeAttribute('tabindex')
    }
    try {
      const seen = () => [...doc.querySelectorAll('dialog')].map(dialog => dialog.getAttribute('tabindex')), want = can ? '-1' : null
      const own = root().appendChild(index.dialog('Own', 'x'))
      own.tabIndex = 0
      own.showModal()
      assert.equal(own.getAttribute('tabindex'), '0', 'the value of a host stays, and says nothing about the engine: the forms below are read as before')
      await clean()
      const hosted = make => () => { const view = make(); root().append(view); view.showModal(); return view }
      const forms = {
        dialog: () => box.dialog({ title: 'A', content: el('input', { autofocus: true }), open: true, onClose() {} }),
        confirm: () => { const stop = new AbortController; ask.confirm({ title: 'A', action: 'Go', signal: stop.signal }); made.push({ unmount: () => stop.abort() }) },
        dates: () => { const view = root().appendChild(dates.dateRange(range)); view.open(); return view },
        'plain dialog': hosted(() => index.dialog('A', 'x')),
        spotlight: hosted(() => spotlight.spotlight()),
        drawer: () => { const button = el('button'), view = root().appendChild(surfaces.drawer(button, 'A', 'x')); button.click(); return view },
      }
      for (const [name, make] of Object.entries(forms)) {
        const view = make()
        if (view && !view.isConnected) root().append(view)
        await tick()
        assert.deepEqual(seen(), [want], name + (can ? '' : ': WebKit 17.4 stays as it is, a press would take the keys from the text'))
        assert.notEqual(doc.activeElement?.localName, name === 'dialog' || name === 'confirm' || name === 'dates' ? 'dialog' : '', name + ': the first focus is on what it holds')
        if (name === 'dialog') assert.equal(doc.activeElement.localName, 'input', 'autofocus stays')
        await view?.dispose?.()
        await clean()
      }
      await mount(h(React.StrictMode, null, h(dialogs.Dialog, { title: 'A', content: 'x', open: true, onClose() {} }), h(dialogs.ConfirmDialog, { title: 'B', action: 'Go', open: true, onResult() {} }),
        h(overlays.Drawer, { isOpen: true, onOpenChange() {}, 'aria-label': 'C' }, 'x'), h(navigation.CommandPalette, { label: 'D', value: '', onChange() {}, items: [], onClose() {} })))
      assert.deepEqual(seen(), [want, want, want, want], 'and in React')
      await clean()
    } finally { delete proto.focus }
  }
})

test('focus returns to a button that was pressed with the mouse where the engine did not focus it, without a ring', { skip }, async () => {
  const { dialog } = lib.dialog, other = root().appendChild(el('button', {}, 'Other')), opener = root().appendChild(el('button', {}, 'Open')), asked = []
  const find = w.Document.prototype.querySelectorAll, proto = w.HTMLDialogElement.prototype, close = proto.close
  opener.focus = function (options) { asked.push(options); w.HTMLElement.prototype.focus.call(this, options) }
  // jsdom has no pointer and gives no activation. The platform gives the focus back only to what had it.
  let over = opener, active = true, stays = false
  w.Document.prototype.querySelectorAll = function (selector) { return selector.includes(':hover') ? [over].filter(Boolean) : find.call(this, selector) }
  Object.defineProperty(w.navigator, 'userActivation', { configurable: true, get: () => ({ isActive: active }) })
  proto.close = function () { const none = this._back === doc.body; close.call(this); if (stays) this.querySelector('.ui-dialog-close').focus(); else if (none) doc.activeElement?.blur?.() }
  // The platform tells of the closing in a task of its own.
  const told = view => new Promise(done => view.addEventListener('close', () => setTimeout(done), { once: true }))
  const round = async before => {
    doc.activeElement?.blur?.()
    before?.()
    const view = root().appendChild(dialog({ title: 'A', content: 'x', open: true, onClose() {} }))
    await tick()
    const heard = told(view)
    view.update({ open: false })
    await heard
    const at = doc.activeElement
    view.dispose()
    view.remove()
    return at
  }
  try {
    assert.equal((await round()) === opener, true, 'the button under the pointer')
    assert.deepEqual(asked, [{ preventScroll: true, focusVisible: false }])
    stays = true
    assert.equal((await round()) === opener, true, 'the engine left the focus on a control of the closed dialog')
    stays = false
    assert.equal((await round(() => other.focus())) === other, true, 'what had the focus gets it, wherever the pointer rests')
    active = false
    assert.equal((await round()) === opener, false, 'opened by itself, not by a press: nothing')
    active = true
    over = null
    assert.equal((await round()) === opener, false, 'nothing under the pointer')
    // Busy, and closed by the platform: it opens again and still knows its button.
    over = opener
    doc.activeElement?.blur?.()
    const busy = root().appendChild(dialog({ title: 'B', content: 'x', open: true, busy: true, onClose() {} }))
    await tick()
    over = null
    let heard = told(busy)
    busy.close()
    await heard
    assert.equal(busy.open, true)
    heard = told(busy)
    busy.update({ busy: false, open: false })
    await heard
    assert.equal(doc.activeElement === opener, true, 'opened again while busy')
    busy.dispose()
    busy.remove()
    // In a shadow root a focus outside it is not lost: a field of the page keeps it.
    const inner = root().appendChild(el('div')).attachShadow({ mode: 'open' }), button = inner.appendChild(el('button', {}, 'Open')), field = root().appendChild(el('input'))
    inner.querySelectorAll = selector => selector.includes(':hover') ? [button] : w.DocumentFragment.prototype.querySelectorAll.call(inner, selector)
    for (const [from, want] of [[field, () => doc.activeElement === field], [null, () => inner.activeElement === button]]) {
      doc.activeElement?.blur?.()
      from?.focus()
      const view = inner.appendChild(dialog({ title: 'C', content: 'x', onClose() {} }))
      view.update({ open: true })
      await tick()
      heard = told(view)
      view.update({ open: false })
      view.querySelector('.ui-dialog-close').blur()
      from?.focus()
      await heard
      assert.equal(want(), true, from ? 'the field of the page keeps the focus' : 'the button in the shadow root gets it')
      view.dispose()
      view.remove()
    }
  } finally {
    w.Document.prototype.querySelectorAll = find
    delete w.navigator.userActivation
    proto.close = close
  }
})

test('dialog: the keys scroll a text from its title and its buttons, and leave fields and open menus alone', { skip }, async () => {
  const { dialog } = lib.dialog, field = el('input'), menu = el('button')
  menu.addEventListener('keydown', event => event.preventDefault())
  const save = el('button'), view = dialog({ title: 'About', content: [el('p', {}, 'Text'), field], footer: [save, menu], open: true, onClose() {} }), body = view.querySelector('.ui-dialog-body')
  Object.defineProperties(body, { scrollHeight: { value: 2000 }, clientHeight: { value: 400 } })
  const after = (target, name) => { body.scrollTop = 100; return [key(target, name).defaultPrevented, body.scrollTop] }
  const title = view.querySelector('.ui-dialog-title')
  assert.deepEqual(['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].map(name => after(title, name)[1]), [450, -250, 140, 60, 0, 2000])
  assert.deepEqual([after(view.querySelector('.ui-dialog-close'), 'PageDown'), after(save, 'PageDown'), after(view, 'PageDown')], [[true, 450], [true, 450], [true, 450]])
  assert.deepEqual([after(field, 'PageDown'), after(menu, 'ArrowDown'), after(title, 'Tab')], [[false, 100], [true, 100], [false, 100]])
  view.dispose()
})

// ---- The look of the dialogs. Colours and sizes are compared with the reference by tools/pixel.mjs; here: each option reaches the markup and has its rule.
const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
test('dialog look: the dim is named by its purpose and falls back to the page dim', { skip }, async () => {
  const { dialog } = lib.dialog
  const box = dialog({ title: 'Schedule', content: 'x', open: true, onClose() {} })
  assert.equal(box.getAttribute('data-dim'), null, 'no mark by default: the existing markup is unchanged')
  box.update({ dim: 'task' })
  await tick()
  assert.equal(box.getAttribute('data-dim'), 'task')
  box.update({ dim: undefined })
  await tick()
  assert.equal(box.getAttribute('data-dim'), null)
  box.dispose()
  const tokens = css('tokens.css'), rules = css('dialog.css')
  assert.match(tokens, /--ui-backdrop: #00000022;/)
  assert.match(tokens, /--ui-backdrop-task: #00000080;/)
  assert.match(tokens, /--ui-backdrop-viewer: var\(--ui-solid-black, #000000e5\);/)
  for (const dim of ['task', 'viewer']) assert.ok(rules.includes(`.ui-dialog[data-dim=${dim}] { background: var(--ui-backdrop-${dim}) }`))
})

test('dialog look: size, a width and a height from the host, and the place near the top', { skip }, async () => {
  const { dialog } = lib.dialog, { Dialog } = lib['react-dialogs']
  const box = dialog({ title: 'Shortcuts', content: 'x', footer: 'Foot', open: true, onClose() {}, size: 'xl', width: '600px', height: '560px', place: 'top' })
  assert.deepEqual([box.dataset.size, box.dataset.place, box.dataset.side], ['xl', 'top', 'center'])
  assert.deepEqual([box.style.getPropertyValue('--ui-dialog-w'), box.style.getPropertyValue('--ui-dialog-h')], ['600px', '560px'])
  assert.match(box.getAttribute('style'), /--ui-dialog-foot: \d+px/, 'what the dialog publishes for the toasts stays beside them')
  box.update({ width: undefined, place: undefined })
  await tick()
  assert.deepEqual([box.style.getPropertyValue('--ui-dialog-w'), box.style.getPropertyValue('--ui-dialog-h'), box.dataset.place], ['', '560px', undefined])
  assert.match(box.getAttribute('style'), /--ui-dialog-foot: \d+px/)
  box.update({ height: undefined })
  await tick()
  assert.equal(box.style.getPropertyValue('--ui-dialog-h'), '')
  box.dispose()
  const plain = dialog({ title: 'Plain', content: 'x', open: true, onClose() {} })
  assert.equal(plain.getAttribute('style'), null, 'no lengths, no style attribute')
  plain.dispose()
  assert.match(server.renderToStaticMarkup(h(Dialog, { title: 'T', content: 'x', open: true, onClose() {}, width: '30rem', place: 'top' })), /data-place="top" style="--ui-dialog-w:30rem"/)
  const rules = css('dialog.css'), tokens = css('tokens.css')
  for (const size of ['sm', 'lg', 'xl']) assert.ok(rules.includes(`.ui-dialog[data-size=${size}] > .ui-dialog-panel { inline-size: min(100%, var(--ui-dialog-w, var(--ui-dialog-${size}))) }`), size + ' stays inside a narrow window')
  assert.match(tokens, /--ui-dialog-xl: 960px;/)
  assert.match(tokens, /--ui-dialog-tall: 760px;/)
  assert.match(rules, /max-block-size: min\(100%, var\(--ui-dialog-tall\)\)/)
})

test('dialog look: three surfaces, set on the panel so a dialog inside keeps its own', { skip }, async () => {
  const { dialog } = lib.dialog
  const box = dialog({ title: 'Edit task', content: 'x', open: true, onClose() {}, surface: 'form' })
  assert.equal(box.dataset.surface, 'form')
  box.update({ surface: undefined })
  await tick()
  assert.equal(box.dataset.surface, undefined)
  box.dispose()
  const rules = css('dialog.css'), tokens = css('tokens.css')
  for (const kind of ['form', 'gallery']) {
    assert.ok(rules.includes(`.ui-dialog[data-surface=${kind}] > .ui-dialog-panel { --ui-dialog-corner: var(--ui-dialog-radius-${kind}); --ui-dialog-fill: var(--ui-dialog-surface-${kind})`), kind)
    assert.ok(!rules.includes(`[data-surface=${kind}] { --ui-dialog-`), 'nothing is redefined on the dialog itself, where a dialog inside would inherit it: ' + kind)
  }
  assert.ok(rules.indexOf('[data-surface=gallery] > .ui-dialog-panel') < rules.indexOf('--ui-dialog-corner: var(--ui-card)'), 'a drawer keeps its own corner and shadow')
  assert.ok(tokens.includes('--ui-dialog-surface: light-dark(#fff, #2b2a2a);'))
  for (const line of ['--ui-dialog-radius: 20px;', '--ui-dialog-radius-form: 24px;', '--ui-dialog-radius-gallery: 16px;']) assert.ok(tokens.includes(line), line)
  assert.ok(rules.includes('(prefers-contrast: more) { .ui-dialog[data-side] > .ui-dialog-panel {'), 'the contrast ring wins over every surface')
  // The longer selector would win over the red edge of an error, so it leaves out such a field.
  const quiet = rules.indexOf('[data-height="48"]:not([data-invalid]) > .ui-field-frame:has('), at = rules.lastIndexOf('@media', quiet)
  assert.ok(quiet > 0)
  assert.ok(rules.slice(at, quiet).startsWith('@media (prefers-contrast: no-preference) and (forced-colors: none) {'), 'the tall field of a form has no blue edge, but keeps it with more contrast and forced colours')
})

test('dialog look: mark, tools and head in the heading area, a heading that is only spoken, and the first focus', { skip }, async () => {
  const { dialog } = lib.dialog, { Dialog } = lib['react-dialogs']
  const search = el('input', { 'aria-label': 'Search' }), inBody = el('button', {}, 'Row'), menu = el('button', { 'aria-label': 'More' })
  const options = { title: 'Plan', mark: el('span', {}, 'P'), tools: menu, head: search, content: inBody, footer: el('button', { class: 'r-button', 'data-tone': 'solid' }, 'Try'), open: true, onClose() {} }
  const box = dialog(options), panel = box.querySelector('.ui-dialog-panel')
  assert.deepEqual([...panel.children].map(node => node.className), ['ui-dialog-mark', 'ui-dialog-title', 'ui-dialog-head', 'ui-dialog-body', 'ui-dialog-foot', 'ui-dialog-tools', 'ui-dialog-close'])
  assert.equal(panel.lastChild, box.querySelector('.ui-dialog-close'), 'Close stays last in the tab order, the tools before it')
  assert.equal(doc.activeElement, search, 'a control in the head comes before one in the body, and the tools never take the first focus')
  assert.match(panel.style.getPropertyValue('--ui-dialog-tools'), /^\d+(\.\d+)?px$/, 'the heading learns the room of the tools')
  assert.equal(box.style.getPropertyValue('--ui-dialog-tools'), '', 'on the panel, so a dialog inside does not inherit it')
  const title = box.querySelector('.ui-dialog-title')
  assert.equal(title.hasAttribute('data-spoken'), false)
  box.update({ titleHidden: true, tools: undefined, mark: undefined, head: undefined })
  await tick()
  assert.equal(title, box.querySelector('.ui-dialog-title'), 'the same heading element')
  assert.deepEqual([title.hasAttribute('data-spoken'), box.getAttribute('aria-labelledby'), title.textContent], [true, title.id, 'Plan'], 'hidden from the eye, still the name')
  assert.deepEqual([...panel.children].map(node => node.className), ['ui-dialog-title', 'ui-dialog-body', 'ui-dialog-foot', 'ui-dialog-close'])
  box.dispose()
  const strip = text => text.replace(/ (id|aria-labelledby|style|open)="[^"]*"/g, '').replace(/<\/?(input|button|span)[^>]*>/g, '')
  const same = { title: 'Plan', titleHidden: true, mark: 'M', tools: 'T', head: 'H', content: 'B', open: true, onClose() {} }, twin = dialog(same)
  assert.equal(strip(server.renderToStaticMarkup(h(Dialog, same))).split('<').sort().join('<'), strip(twin.outerHTML).split('<').sort().join('<'), 'React renders the same parts')
  twin.dispose()
  const rules = css('dialog.css')
  assert.ok(rules.includes('.ui-dialog-title[data-spoken] { position: absolute; inline-size: 1px; block-size: 1px;'))
  assert.ok(rules.includes('.r-button[data-tone=solid]:is(:disabled, [aria-disabled=true]) { opacity: 1;'), 'a disabled main button is solid')
  assert.ok(rules.includes('[data-surface=form] > .ui-dialog-panel > .ui-dialog-foot .r-button { min-block-size: max(36px, var(--ui-field)); border-radius: 18px; font-weight: 500 }'))
  assert.ok(css('tokens.css').includes('--ui-dialog-title: 600 20px/28px var(--ui-font);'))
})

test('form field look: a label that is only spoken and the measured heights', { skip }, async () => {
  const { formField } = lib['form-field'], { FormField } = lib['react-dialogs']
  const field = formField({ label: 'Project name', placeholder: 'Project name', labelHidden: true, height: 40 })
  root().append(field)
  const label = field.querySelector('label'), input = field.querySelector('input')
  assert.deepEqual([field.dataset.label, field.dataset.height, label.textContent, label.htmlFor], ['spoken', '40', 'Project name', input.id], 'the label is still the label of the input')
  field.update({ labelHidden: undefined, height: undefined })
  await tick()
  assert.deepEqual([field.dataset.label, field.dataset.height, field.querySelector('label')], [undefined, undefined, label], 'back to the visible label, the same element')
  field.dispose()
  assert.match(server.renderToStaticMarkup(h(FormField, { label: 'Name', labelHidden: true, height: 48 })), /^<div class="ui-field" data-label="spoken" data-height="48">/)
  const rules = css('form-field.css'), inDialog = css('dialog.css')
  for (const [height, radius] of [[36, 8], [40, 12], [48, 16]]) assert.ok(rules.includes(`.ui-field[data-height="${height}"] { --ui-field-h: ${height}px; --ui-field-r: ${radius}px`), String(height))
  assert.ok(rules.includes('min-block-size: max(var(--ui-field-h, 0px), var(--ui-field));'), 'a coarse pointer and the density still set the least height')
  assert.ok(inDialog.includes('.ui-dialog[data-surface=form] > .ui-dialog-panel { --ui-dialog-row: 48px }'), 'rows of 48 in a form')
  assert.ok(inDialog.includes('@media (prefers-contrast: no-preference) {\n  .ui-dialog .ui-field-frame:has(.ui-field-input:focus-visible) { border-color: var(--ui-blue); outline: none }'), 'the thin focus edge only without a wish for more contrast')
})

test('dialog look: the body leaves room for the focus ring of its first and last control', () => {
  const rules = css('dialog.css'), at = rules.indexOf('\n.ui-dialog-body {'), body = rules.slice(at, rules.indexOf('}', at))
  assert.match(body, /--ui-dialog-ring-room: 4px;/, 'an outline of 2 at an offset of 2')
  assert.match(body, /margin: calc\(var\(--ui-dialog-gap, var\(--ui-dialog-body-gap, var\(--ui-pad\)\)\) - var\(--ui-dialog-ring-room\)\) calc\(-1 \* var\(--ui-dialog-pad\)\) calc\(-1 \* var\(--ui-dialog-ring-room\)\);/, 'the room is taken back outside, so nothing moves')
  assert.match(body, /padding: var\(--ui-dialog-ring-room\) var\(--ui-dialog-pad\);/)
  // Under a bar the body starts at its line and has the room as part of its larger padding.
  assert.ok(!/\.ui-dialog-body \{ margin-block-start:/.test(rules.replace(/^\.ui-dialog\[data-bar\].*$/gm, '')), 'other rules change the gap, never the margin that holds the room')
  assert.match(rules, /data-bar\] > \.ui-dialog-panel > \.ui-dialog-body \{ margin-block-start: 0; padding-block-start: var\(--ui-dialog-gap, var\(--ui-pad\)\) \}/)
})

test('viewer: a dialog without a panel, closed by Escape and a press on the dim, with zoom the host owns', { skip }, async () => {
  const { viewer } = await load('viewer.js'), { Viewer } = lib['react-dialogs']
  const closes = [], zooms = [], steps = []
  const picture = el('img', { alt: 'Sample' }), save = el('button', { ariaLabel: 'Save' })
  save.setAttribute('aria-label', 'Save')
  const view = viewer({ title: 'Picture', content: picture, actions: save, open: true, zoom: 1, onClose: () => closes.push(1), onZoom: z => zooms.push(z), onNext: () => steps.push('next'),
    labels: { zoom: 'Zoom', zoomIn: 'Zoom in', zoomOut: 'Zoom out', next: 'Next picture' } })
  assert.ok(view.matches('dialog.ui-dialog.ui-viewer') && view.matches(':modal'), 'it is the dialog')
  assert.deepEqual([view.dataset.dim, view.dataset.side], ['viewer', 'center'])
  const title = view.querySelector('.ui-dialog-title')
  assert.deepEqual([title.hasAttribute('data-spoken'), title.textContent, view.getAttribute('aria-labelledby')], [true, 'Picture', title.id], 'named, with no heading drawn')
  const stage = view.querySelector('.ui-viewer-stage'), content = view.querySelector('.ui-viewer-content')
  assert.equal(content.firstChild, picture)
  assert.deepEqual([...view.querySelectorAll('button')].map(b => b.getAttribute('aria-label')), ['Zoom out', 'Zoom in', 'Next picture', 'Save', 'Close'], 'tab order: zoom, next, the host, Close last')
  assert.equal(view.querySelector('.ui-viewer-zoom').getAttribute('aria-label'), 'Zoom')
  assert.equal(view.querySelector('.ui-viewer-level').textContent, '100%')
  // A press on the picture does nothing. One that starts on the picture and ends on the dim does nothing either.
  const press = (down, up) => { down.dispatchEvent(new w.Event('pointerdown', { bubbles: true })); up.dispatchEvent(new w.MouseEvent('click', { bubbles: true })) }
  press(picture, picture)
  press(picture, stage)
  assert.equal(closes.length, 0)
  press(stage, stage)
  assert.equal(closes.length, 1, 'a press on the dim around the content')
  assert.ok(key(picture, 'Escape').defaultPrevented)
  view.querySelector('.ui-dialog-close').click()
  assert.equal(closes.length, 3, 'Escape and Close, as in every dialog')
  // Zoom: the host owns the value. Buttons and keys ask, the limits hold.
  const [out, into] = view.querySelectorAll('.ui-viewer-zoom button')
  into.click()
  assert.deepEqual(zooms, [1.25])
  assert.equal(view.querySelector('.ui-viewer-level').textContent, '100%', 'nothing changes until the host says so')
  view.update({ zoom: 1.25 })
  await tick()
  assert.deepEqual([view.querySelector('.ui-viewer-level').textContent, content.style.zoom || content.getAttribute('style')], ['125%', content.style.zoom ? '1.25' : content.getAttribute('style')])
  key(picture, '-'); key(picture, '+'); key(picture, '0')
  assert.deepEqual(zooms, [1.25, 1, 1.5, 1])
  const typing = content.appendChild(el('input', {}))
  key(typing, '-')
  assert.equal(zooms.length, 4, 'a key typed into a field of the content is not a zoom')
  view.update({ zoom: 4 })
  await tick()
  assert.equal(into.getAttribute('aria-disabled'), 'true')
  into.click(); key(picture, '+')
  assert.equal(zooms.length, 4, 'not past the largest zoom')
  view.update({ zoom: .25 })
  await tick()
  assert.deepEqual([out.getAttribute('aria-disabled'), into.getAttribute('aria-disabled')], ['true', null])
  view.querySelector('[data-kind=next]').click()
  assert.deepEqual(steps, ['next'])
  // Without zoom and steps there is no footer, and a card frame is marked.
  view.update({ onZoom: undefined, onNext: undefined, frame: 'card' })
  await tick()
  // The room of the picture is what the stage and the card around it leave.
  const card = view.querySelector('.ui-viewer-content')
  stage.style.padding = '48px 32px 96px'; card.style.padding = '32px'; card.style.border = '1px solid'
  Object.defineProperties(view, { clientWidth: { configurable: true, value: 1000 }, clientHeight: { configurable: true, value: 700 } })
  const had = globalThis.ResizeObserver
  globalThis.ResizeObserver ??= class { observe() {} disconnect() {} }
  view.update({ zoom: 1 })
  await tick()
  assert.deepEqual(['--ui-viewer-w', '--ui-viewer-h'].map(name => stage.style.getPropertyValue(name)), ['870px', '490px'])
  // Buttons of the host on a second line: the content starts below them, and where it was when they fit again.
  const extra = view.querySelector('.ui-dialog-tools'), size = (node, value) => Object.defineProperty(node, 'offsetHeight', { configurable: true, value })
  Object.defineProperty(extra, 'offsetTop', { value: 12 }); size(extra.firstChild, 40)
  const starts = []
  for (const high of [40, 84, 40]) { size(extra, high); view.update({ zoom: high / 40 }); await tick(); starts.push(stage.style.paddingBlockStart) }
  assert.deepEqual(starts, ['', '104px', ''])
  if (!had) delete globalThis.ResizeObserver
  stage.style.padding = card.style.padding = card.style.border = ''
  assert.deepEqual([view.querySelector('.ui-dialog-foot'), stage.dataset.frame, view.querySelector('.ui-viewer-stage')], [null, 'card', stage])
  key(picture, '+')
  assert.equal(zooms.length, 4)
  view.dispose()
  assert.equal(view.isConnected, false)
  // React: the same markup, nothing while closed.
  assert.equal(server.renderToStaticMarkup(h(Viewer, { title: 'Table', content: 'x', open: false, onClose() {} })), '')
  const markup = server.renderToStaticMarkup(h(Viewer, { title: 'Table', frame: 'card', content: 'Rows', open: true, onClose() {}, zoom: 2, onZoom() {}, labels: { zoom: 'Zoom', zoomIn: 'In', zoomOut: 'Out' } }))
  assert.match(markup, /^<dialog class="ui-dialog ui-viewer" data-side="center" data-dim="viewer"/)
  assert.match(markup, /<div class="ui-viewer-stage" data-frame="card"><div class="ui-viewer-content" style="zoom:2">Rows<\/div><\/div>/)
  assert.match(markup, /<output class="ui-viewer-level">200%<\/output>/)
  const mounted = await mount(h(React.StrictMode, null, h(Viewer, { title: 'Table', content: h('p', null, 'Rows'), open: true, onClose: () => closes.push('react') })))
  const live = doc.querySelector('dialog.ui-viewer[open]')
  assert.ok(live && live.matches(':modal'))
  press(live.querySelector('.ui-viewer-stage'), live.querySelector('.ui-viewer-stage'))
  assert.equal(closes.at(-1), 'react')
  await mounted.unmount()
})

test('viewer: its own entry, so a dialog does not load it, and it moves with opacity and transform only', () => {
  const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
  assert.ok(!/viewer/.test(read('dialog.js')) && !/viewer/.test(read('confirm.js')) && !/viewer/.test(read('index.js')), 'no import of the viewer in the dialog, the confirmation or the main entry')
  const pack = JSON.parse(read('package.json')).exports
  assert.deepEqual([pack['./viewer'], pack['./viewer.css']], [{ types: './viewer.d.ts', default: './viewer.js' }, './viewer.css'])
  const rules = read('viewer.css')
  assert.ok(!/transition|animation|@keyframes/.test(rules), 'the only motion is the fade and the scale of the dialog, which stops with reduced motion')
  assert.ok(read('tokens.css').includes('--ui-backdrop-viewer: var(--ui-solid-black, #000000e5);'))
  assert.ok(rules.includes('max-inline-size: var(--ui-viewer-w, calc(100vw - 24px))'), 'a picture fits a narrow window')
  assert.match(rules.slice(rules.indexOf('@media (max-width: 480px)')), /:has\(\.ui-viewer-zoom\) \.ui-viewer-stage\[data-frame=card\] \{ padding-inline: 12px \}/, 'a card that zooms fits a narrow window too')
  assert.match(rules.slice(rules.indexOf('@media (max-width: 480px)')), /\.ui-dialog-tools \{ flex-wrap: wrap;[^}]*max-inline-size: calc\(100% - 2 \* var\(--ui-viewer-edge\)/, 'the buttons of the host stay in a narrow window')
  assert.match(rules, /has\(\.ui-viewer-zoom\) \.ui-viewer-stage\[data-frame=card\] \{ padding: 48px 32px 96px \}/, 'a card that zooms has the room of the buttons and the zoom bar')
  assert.match(rules, /button\.r-button:not\(\.r-only\),[^{}]*\{ inline-size: auto;/, 'a button with words is as wide as its words')
  assert.match(rules, /> a\.r-button:not\(\.r-only\) \{ inline-size: auto;/, 'and so is a link')
})

test('what the dialogs of Settings need: help above a field, 36 by default in a dialog, a grouped radio list, a notice without icon', { skip }, async () => {
  const { formField } = lib['form-field']
  const field = formField({ label: 'Username', hint: 'Use 3 to 20 letters.', hintPlace: 'above' })
  assert.equal(field.dataset.hint, 'above')
  assert.deepEqual([...field.children].map(node => node.className), ['ui-field-label', 'ui-field-frame', 'ui-field-hint', 'ui-field-error'], 'the order for a reader is unchanged')
  assert.equal(field.querySelector('input').getAttribute('aria-describedby'), field.querySelector('.ui-field-hint').id)
  assert.equal(formField({ label: 'Name', hintPlace: 'above' }).dataset.hint, undefined, 'no mark without a hint')
  const fields = css('form-field.css'), rules = css('dialog.css')
  assert.ok(fields.includes('.ui-field[data-hint=above] > .ui-field-hint { order: -1 }'))
  assert.ok(rules.includes('.ui-dialog .ui-field:not([data-height], [data-rows]) { --ui-field-h: 36px; --ui-field-r: 8px;'))
  assert.ok(fields.includes('.ui-field[data-height="32"] { --ui-field-h: 32px; --ui-field-r: var(--ui-radius) }'), 'a host can still ask for 32 in a dialog')
  assert.ok(rules.includes('.ui-dialog .ui-dialog-foot .r-button[data-tone=neutral] { background: var(--ui-segment) }'))
  const g = globalThis, had = g.document
  g.document = doc
  try {
    const { radioGroup } = await load('inputs.js'), { notice } = await load('index.js')
    const picked = []
    const list = radioGroup({ label: 'Voice', items: [{ label: 'First', value: 'a' }, { label: 'Second', value: 'b' }], value: 'a', grouped: true, onChange: v => picked.push(v) })
    const box = list.querySelector('.ri-choices')
    assert.deepEqual([box.hasAttribute('data-grouped'), box.children.length, list.querySelectorAll('input[type=radio]').length], [true, 2, 2])
    assert.equal(box.children[1].localName, 'label', 'the whole row is the target of its radio')
    assert.equal(radioGroup({ label: 'Voice', items: [] }).querySelector('.ri-choices').hasAttribute('data-grouped'), false)
    const plain = notice('Your old link stops working.', 'warning', { plain: true }), usual = notice('Saved', 'success')
    assert.deepEqual([plain.hasAttribute('data-plain'), plain.querySelector('svg'), plain.textContent, plain.dataset.tone, plain.getAttribute('role')], [true, null, 'Your old link stops working.', 'warning', 'status'])
    assert.deepEqual([usual.hasAttribute('data-plain'), !!usual.querySelector('svg'), usual.lastChild.nodeType], [false, true, 3], 'the notice as it was')
  } finally { g.document = had }
  const inputs = css('inputs.css')
  assert.ok(inputs.includes('.ri-control .ri-choices[data-grouped] > .ri-choice { position: relative; align-items: center; box-sizing: border-box; min-block-size: 42.57px;'))
  assert.ok(inputs.includes('.ri-control .ri-choices[data-grouped] .ri-radio { appearance: none; -webkit-appearance: none; position: absolute; inset: 0; inline-size: 100%; block-size: 100%;'), 'the radio button covers its row')
  assert.ok(inputs.includes('.ri-control .ri-choices[data-grouped] .ri-radio:focus-visible { outline-offset: -2px }'), 'the ring stays inside the box, which cuts what is outside it')
})

test('dialog: a note beside the heading, a picture above it, a bar, the middle, and lengths from the host', { skip }, async () => {
  const { dialog } = lib.dialog, { Dialog } = lib['react-dialogs']
  const box = dialog({ title: 'Plan', note: 'Skill', description: 'Think first.', cover: el('img', { alt: '' }), align: 'center', padding: 24, gap: 12, headGap: 15, footGap: 32, content: el('input'), open: true, onClose() {} })
  const panel = box.firstElementChild, title = box.querySelector('.ui-dialog-title'), note = box.querySelector('.ui-dialog-note')
  assert.deepEqual([panel.firstElementChild.className, title.parentElement.className, note.textContent], ['ui-dialog-cover', 'ui-dialog-line', 'Skill'])
  assert.equal(title.textContent, 'Plan', 'the note is not part of the name')
  assert.equal(box.getAttribute('aria-labelledby'), title.id)
  assert.deepEqual(box.getAttribute('aria-describedby').split(' ').map(id => doc.getElementById(id)?.textContent).sort(), ['Skill', 'Think first.'])
  assert.deepEqual([box.dataset.align, box.style.getPropertyValue('--ui-dialog-inset'), box.style.getPropertyValue('--ui-dialog-gap'), box.style.getPropertyValue('--ui-dialog-head-gap'), box.style.getPropertyValue('--ui-dialog-foot-gap')], ['center', '24px', '12px', '15px', '32px'])
  box.update({ note: undefined, cover: undefined, align: undefined, padding: undefined, gap: undefined, headGap: undefined, footGap: undefined, bar: true })
  await tick()
  assert.deepEqual([box.querySelector('.ui-dialog-line').children.length, box.querySelector('.ui-dialog-cover'), box.dataset.align, box.style.getPropertyValue('--ui-dialog-inset'), box.hasAttribute('data-bar')], [1, null, undefined, '', true])
  box.dispose()
  assert.match(server.renderToStaticMarkup(h(Dialog, { title: 'T', note: 'App', content: 'x', open: true, onClose() {}, gap: 12 })), /<div class="ui-dialog-line"><h2 [^>]*class="ui-dialog-title"[^>]*>T<\/h2><span [^>]*class="ui-dialog-note"[^>]*>App<\/span><\/div>/)
  const rules = css('dialog.css')
  for (const name of ['w', 'h', 'inset', 'gap', 'head-gap', 'foot-gap']) assert.ok(rules.includes(`  --ui-dialog-${name}: initial;`), 'a dialog inside does not take the ' + name + ' of the one around it')
  assert.match(rules, /@media \(prefers-contrast: no-preference\) \{\n  \.ui-dialog\[data-side=center\][^\n]*-webkit-backdrop-filter: var\(--ui-dialog-glass-filter\)/, 'more contrast makes it solid')
})

test('dialog over a part of the page: at its place and width, also after the window changes, without a Close button', { skip }, async () => {
  const { dialog } = lib.dialog
  let at = { left: 5, top: 127, width: 401 }
  const closes = [], box = dialog({ title: 'Customize sidebar', titleHidden: true, over: () => at, content: el('button', { textContent: 'Done' }), open: true, onClose: () => closes.push('x') })
  const place = () => ['x', 'y', 'w'].map(name => box.style.getPropertyValue('--ui-over-' + name))
  assert.deepEqual([box.hasAttribute('data-over'), box.querySelector('.ui-dialog-close'), ...place()], [true, null, '5px', '127px', '401px'])
  at = { left: 5, top: 90, width: 300 }
  w.dispatchEvent(new w.Event('resize'))
  assert.deepEqual(place(), ['5px', '90px', '300px'])
  key(box.querySelector('button'), 'Escape')
  assert.deepEqual(closes, ['x'], 'Escape still closes it')
  box.dispose()
  // An element is watched, so the dialog moves with it when its size changes.
  const had = w.ResizeObserver, seen = []
  w.ResizeObserver = class { constructor(call) { this.call = call } observe(node) { seen.push([node, this.call]) } unobserve() {} disconnect() { seen.push('off') } }
  try {
    const side = el('aside')
    let width = 200
    side.getBoundingClientRect = () => ({ left: 0, top: 0, width })
    const on = dialog({ title: 'T', over: side, content: 'x', open: true, onClose() {} })
    const watch = seen.find(entry => entry[0] === side)
    width = 240
    watch[1]()
    assert.equal(on.style.getPropertyValue('--ui-over-w'), '240px')
    on.dispose()
    assert.equal(seen.at(-1), 'off')
  } finally { w.ResizeObserver = had }
  assert.ok(css('dialog.css').includes('  grid-template: minmax(0, 1fr) / minmax(0, 1fr);'), 'a tall dialog stays in the window and its body scrolls')
  at = { left: 0, top: 0, width: 1 }
  w.dispatchEvent(new w.Event('resize'))
  assert.deepEqual(place(), ['5px', '90px', '300px'], 'a removed dialog listens no longer')
})

test('sort list: checks, the handle with the keyboard and the pointer, Escape, and the same in React', { skip }, async () => {
  const { sortList } = lib['sort-list'], { SortList } = lib['react-dialogs']
  const items = ['One', 'Two', 'Three'].map((label, i) => ({ id: label.toLowerCase(), label, glyph: 'folder', checked: i === 0 }))
  const heard = [], names = list => [...list.querySelectorAll('.ui-sort-label')].map(node => node.textContent).join(' ')
  const list = sortList({ label: 'Rows', title: 'Customize', items, onDone: () => heard.push('done'), onChange: next => { heard.push(next.map(item => item.id + (item.checked ? '+' : '')).join(' ')); list.update({ items: next }) } })
  root().append(list)
  assert.deepEqual([list.getAttribute('role'), list.getAttribute('aria-label'), list.querySelector('.ui-sort-list').getAttribute('role'), list.querySelectorAll('[role=listitem]').length], ['group', 'Rows', 'list', 3])
  const handle = i => list.querySelectorAll('.ui-sort-handle')[i], check = i => list.querySelectorAll('.ui-sort-check')[i]
  assert.deepEqual([handle(0).getAttribute('aria-label'), check(0).checked, check(1).checked, check(1).closest('label').textContent], ['Move One', true, false, 'Two'])
  check(1).checked = true
  check(1).dispatchEvent(new w.Event('input', { bubbles: true }))
  await tick()
  assert.equal(heard.pop(), 'one+ two+ three')
  const moving = handle(0)
  moving.focus()
  assert.equal(key(moving, 'ArrowDown').defaultPrevented, true)
  await tick()
  assert.deepEqual([heard.pop(), names(list), doc.activeElement === moving, list.querySelector('[role=status]').textContent], ['two+ one+ three', 'Two One Three', true, 'One, 2 of 3'])
  key(moving, 'End')
  await tick()
  assert.equal(names(list), 'Two Three One')
  key(moving, 'End')
  assert.equal(heard.length, 1, 'at the end nothing moves')
  heard.length = 0
  // The pointer. Rows of 30, 31 apart.
  const rows = () => [...list.querySelectorAll('.ui-sort-row')]
  rows().forEach((row, i) => { row.getBoundingClientRect = () => ({ top: i * 31, bottom: i * 31 + 30, height: 30 }) })
  list.querySelector('.ui-sort-list').getBoundingClientRect = () => ({ top: -100, bottom: 400 })
  const send = (target, type, y) => target.dispatchEvent(Object.assign(new w.Event(type, { bubbles: true, cancelable: true }), { button: 0, clientY: y, pointerId: 1 }))
  const first = handle(0)
  send(first, 'pointerdown', 10)
  send(first, 'pointermove', 45)
  await until(() => rows()[0].style.transform)
  assert.deepEqual([rows()[0].style.transform, rows()[1].style.transform, rows()[2].style.transform, heard.length], ['translateY(35px)', 'translateY(-31px)', '', 0], 'nothing is told before the end')
  key(first, 'Escape')
  assert.deepEqual([rows().map(row => row.style.transform).join(''), names(list), heard.length], ['', 'Two Three One', 0], 'Escape puts the row back')
  send(first, 'pointerdown', 10)
  send(first, 'pointermove', 90)
  send(first, 'pointerup', 90)
  await tick()
  assert.deepEqual([heard.length, names(list), rows().map(row => row.style.transform).join('')], [1, 'Three One Two', ''])
  send(handle(0), 'pointerdown', 10)
  send(handle(0), 'pointerup', 11)
  assert.equal(heard.length, 1, 'a press is no move')
  list.querySelector('.ui-sort-done').click()
  assert.equal(heard.pop(), 'done')
  const markup = server.renderToStaticMarkup(h(SortList, { label: 'Rows', items }))
  assert.match(markup, /^<div class="ui-sort" role="group" aria-label="Rows"><div class="ui-sort-list" role="list"><div class="ui-sort-row" role="listitem">/)
  const moved = []
  const view = await mount(h(SortList, { label: 'Rows', items, onChange: next => moved.push(next.map(item => item.id).join(' ')) }))
  await act(async () => { key(view.host.querySelectorAll('.ui-sort-handle')[2], 'Home') })
  assert.deepEqual(moved, ['three one two'])
  await view.unmount()
  // Its frame comes after the list is gone. A host may also take the list away as soon as it hears the order.
  const before = uncaught.length
  await new Promise(done => w.requestAnimationFrame(() => done()))
  let gone = 0
  const host = root().appendChild(doc.createElement('div')), closed = createRoot(host)
  await act(async () => closed.render(h(SortList, { label: 'Rows', items, onChange: () => { closed.unmount(); gone++ } })))
  await act(async () => { key(host.querySelectorAll('.ui-sort-handle')[2], 'Home') })
  await new Promise(done => w.requestAnimationFrame(() => done()))
  assert.deepEqual([gone, host.childElementCount, uncaught.slice(before)], [1, 0, []])
})

test('sort list as tiles: dragged both ways, arrow keys go by place and by line, and the old list has no mark', { skip }, async () => {
  const { sortList } = lib['sort-list'], items = ['One', 'Two', 'Three', 'Four', 'Five'].map(label => ({ id: label, label, glyph: 'folder' }))
  const heard = [], list = sortList({ label: 'Tiles', look: 'tiles', items, onChange: next => { heard.push(next.map(item => item.id).join(' ')); list.update({ items: next }) } })
  root().append(list)
  assert.deepEqual([list.dataset.look, list.querySelectorAll('svg').length, sortList({ label: 'Rows', items }).dataset.look], ['tiles', 0, undefined])
  // Four in a line, 136 and 96 apart.
  const place = i => ({ left: i % 4 * 136, top: Math.floor(i / 4) * 96, width: 128, height: 88 })
  const rows = () => [...list.querySelectorAll('.ui-sort-row')], handle = i => list.querySelectorAll('.ui-sort-handle')[i]
  const lay = () => rows().forEach((row, i) => { row.getBoundingClientRect = () => place(i); Object.defineProperty(row, 'offsetTop', { configurable: true, value: place(i).top }) })
  lay()
  list.querySelector('.ui-sort-list').getBoundingClientRect = () => ({ top: -100, bottom: 400 })
  for (const [i, press, order] of [[0, 'ArrowRight', 'Two One Three Four Five'], [1, 'ArrowLeft', 'One Two Three Four Five'], [0, 'ArrowDown', 'Two Three Four Five One'], [4, 'ArrowUp', 'One Two Three Four Five']]) {
    key(handle(i), press)
    await tick()
    assert.equal(heard.pop(), order, press)
    lay()
  }
  key(handle(1), 'ArrowDown')
  await tick()
  assert.equal(heard.pop(), 'One Three Four Five Two', 'above a shorter last line, down goes to its end')
  list.update({ items })
  await tick()
  lay()
  key(handle(4), 'ArrowDown'); key(handle(0), 'ArrowUp'); key(handle(0), 'ArrowLeft'); key(handle(4), 'ArrowRight')
  assert.equal(heard.length, 0, 'no place there, nothing moves')
  const send = (target, type, x, y) => target.dispatchEvent(Object.assign(new w.Event(type, { bubbles: true, cancelable: true }), { button: 0, clientX: x, clientY: y, pointerId: 1 }))
  const last = handle(4)
  doc.activeElement.blur() // as in an engine that gives no focus to a pressed button
  send(last, 'pointerdown', 100, 120)
  send(last, 'pointermove', 230, 30)
  await sleep(40)
  assert.deepEqual(rows().map(row => row.style.transform), ['', 'translate(136px, 0px)', 'translate(136px, 0px)', 'translate(-408px, 96px)', 'translate(130px, -90px)'])
  send(last, 'pointerup', 230, 30)
  await tick()
  assert.equal(heard.pop(), 'One Five Two Three Four')
  assert.equal(rows().map(row => row.style.transform).join(''), '')
  assert.equal(doc.activeElement?.closest('.ui-sort-row')?.textContent, 'Five', 'the handle that was dragged has the focus')
  // A tile stays inside the outer places, however far the pointer goes.
  lay()
  const second = handle(1)
  send(second, 'pointerdown', 200, 20)
  for (const [x, y, at] of [[2000, 2000, 'translate(272px, 96px)'], [-2000, -2000, 'translate(-136px, 0px)']]) {
    send(second, 'pointermove', x, y)
    await sleep(40)
    assert.equal(rows()[1].style.transform, at)
  }
  // Escape ends it also where a press gives the button no focus, so the key goes to the page.
  doc.activeElement.blur()
  const escape = Object.assign(new w.Event('keydown', { bubbles: true, cancelable: true }), { key: 'Escape' })
  doc.body.dispatchEvent(escape)
  assert.deepEqual([escape.defaultPrevented, rows().map(row => row.style.transform).join('')], [true, ''])
  send(second, 'pointerup', -2000, -2000)
  await tick()
  assert.equal(heard.length, 0)
  const later = Object.assign(new w.Event('keydown', { bubbles: true, cancelable: true }), { key: 'Escape' })
  doc.body.dispatchEvent(later)
  assert.equal(later.defaultPrevented, false, 'without a drag the key belongs to the page')
})

test('form field: several lines, code, an input as large as its frame, and a button as the prefix', { skip }, async () => {
  const { formField } = lib['form-field'], { FormField } = lib['react-dialogs']
  const field = formField({ label: 'Instructions', rows: 4, value: 'One\nTwo' }), area = field.querySelector('textarea')
  assert.deepEqual([area.rows, area.value, area.id === field.querySelector('label').htmlFor, field.dataset.rows], [4, 'One\nTwo', true, '4'])
  assert.equal(formField({ label: 'Theme', code: true }).hasAttribute('data-code'), true)
  assert.match(server.renderToStaticMarkup(h(FormField, { label: 'Instructions', rows: 2 })), /<textarea[^>]*rows="2"/)
  const rules = css('form-field.css')
  assert.ok(rules.includes('.ui-field-frame > .ui-field-input:only-child { margin: -1px calc(-1px - var(--ui-field-pad, 8px));'))
})

test('number with a fraction, a time of day, and a text of several lines with its hint and error', { skip }, async () => {
  const g = globalThis, had = g.document, { formField } = lib['form-field']
  g.document = doc
  try {
    const desktop = await load('desktop.js'), labels = await load('labels.js'), seen = []
    labels.setLocale('de')
    const input = desktop.numberField('Temperature', { decimal: true, value: 0.7, min: 0, max: 2, step: 0.1, onChange: n => seen.push(n) })
    assert.deepEqual([input.type, input.inputMode, input.value, input.getAttribute('role'), input.getAttribute('aria-valuenow'), input.getAttribute('aria-label')], ['text', 'decimal', '0,7', 'spinbutton', '0.7', 'Temperature'])
    const type = text => { input.value = text; input.dispatchEvent(new w.Event('input')) }
    for (const text of ['0,', '1.25', '9', 'x', '1,5']) type(text)
    assert.deepEqual(seen, [1.25, 1.5], 'a point or a comma, inside the bounds, and nothing half typed')
    input.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }))
    assert.deepEqual([input.value, seen.at(-1)], ['1,6', 1.6])
    type('7'); input.dispatchEvent(new w.Event('blur'))
    assert.equal(input.value, '1,6', 'what was not taken goes back')
    assert.equal(desktop.numberField('Count', { value: 2, min: 0, max: 5 }).type, 'number', 'without decimal it is the number field as before')
    // The minus of the language, direction marks, no minus zero, and a field that is only read.
    const signed = []
    for (const language of ['sv', 'fa', 'he']) {
      labels.setLocale(language)
      const field = desktop.numberField('Offset', { decimal: true, value: -1.5, min: -5, max: 5, onChange: n => signed.push(n) })
      const shown = field.value
      field.value = shown.replace('5', '7'); field.dispatchEvent(new w.Event('input'))
      assert.equal(signed.pop(), -1.7, language + ' takes what it shows: ' + JSON.stringify(shown))
    }
    labels.setLocale('en')
    const zero = desktop.numberField('Offset', { decimal: true, value: -0, min: -1, max: 1, step: 0.1, onChange: n => signed.push(n) })
    const arrow = key => zero.dispatchEvent(new w.KeyboardEvent('keydown', { key, cancelable: true }))
    assert.equal(zero.value, '0')
    zero.value = '1'; zero.dispatchEvent(new w.Event('input'))
    zero.value = '-0'; zero.dispatchEvent(new w.Event('input'))
    zero.dispatchEvent(new w.Event('blur'))
    assert.deepEqual([zero.value, Object.is(signed.at(-1), 0)], ['0', true])
    zero.readOnly = true
    const before = signed.length
    arrow('ArrowUp'); arrow('ArrowDown')
    assert.deepEqual([zero.value, signed.length], ['0', before])
    labels.setLocale(undefined)
  } finally { g.document = had }
  const times = [], time = root().appendChild(formField({ label: 'Start', type: 'time', value: '09:30', onChange: value => times.push(value) })), clock = time.querySelector('input')
  assert.deepEqual([clock.type, clock.value, clock.id === time.querySelector('label').htmlFor], ['time', '09:30', true])
  clock.value = '14:00'; clock.dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.deepEqual(times, ['14:00'])
  const area = root().appendChild(formField({ label: 'Notes', rows: 3, hint: 'At most 500 words.', error: 'Too long.' }))
  const text = area.querySelector('textarea'), hint = area.querySelector('.ui-field-hint'), error = area.querySelector('.ui-field-error')
  assert.deepEqual([hint.textContent, error.textContent, text.getAttribute('aria-describedby'), text.getAttribute('aria-invalid')], ['At most 500 words.', 'Too long.', hint.id + ' ' + error.id, 'true'])
  assert.doesNotMatch(css('form-field.css'), /data-invalid[^{]*\.ui-field-hint/, 'no rule hides the hint beside an error')
})

test('parts inside a dialog: stack, plain chips, a table with elements and spoken columns, a range without its number, a callout without an icon', { skip }, async () => {
  const g = globalThis, had = g.document
  g.document = doc
  try {
    const ui = await load('index.js'), more = await load('components.js')
    const column = ui.stack({ gap: 20, align: 'center' }, 'One', el('b', {}, 'Two'), null)
    assert.deepEqual([[...column.children].map(node => node.localName + ':' + node.textContent), column.style.gap, column.dataset.align], [['div:One', 'b:Two'], '20px', 'center'], 'a text is a block of its own')
    assert.equal(ui.stack({}, 'x').style.gap, '', 'the usual gap comes from the sheet')
    const link = text => el('a', { href: '#x' }, text), drop = () => el('button', { 'aria-label': 'Delete' })
    const columns = [{ label: 'Name', width: '50%' }, 'Type', { label: 'Actions', spoken: true }]
    const table = ui.dataTable('Links', columns, [[link('Beta'), 'Chat', drop()], [link('Alpha'), 'Post', drop()]])
    const heads = [...table.querySelectorAll('th')], names = () => [...table.querySelectorAll('td a')].map(node => node.textContent).join(' ')
    assert.deepEqual([heads.map(node => node.textContent), heads[0].style.width, heads.map(node => !!node.querySelector('button'))], [['Name', 'Type', 'Actions'], '50%', [true, true, false]], 'a column of buttons is named and does not sort')
    heads[0].querySelector('button').click()
    assert.equal(names(), 'Alpha Beta', 'an element sorts by its text')
    assert.equal(ui.dataTable('Links', columns, [], false).querySelector('th button'), null)
    const range = { value: 25, min: 0, max: 100 }
    assert.deepEqual([ui.rangeField('Size', range).textContent, ui.rangeField('Size', { ...range, readout: false }).textContent], ['25', ''])
    const bare = ui.callout({ glyph: false, text: el('i', {}, 'Old version') }), usual = ui.callout({ title: 'News' })
    assert.deepEqual([bare.querySelector('svg'), bare.querySelector('h4'), bare.querySelector('p i').textContent, !!usual.querySelector('svg'), usual.querySelector('h4').textContent], [null, null, 'Old version', true, 'News'])
  } finally { g.document = had }
})

test('card grid: names, the menu beside the button, the one in use, a press, and the same in React', { skip }, async () => {
  const { cardGrid } = lib['card-grid'], { CardGrid } = lib['react-dialogs'], chosen = []
  const items = [{ id: 'a', label: 'Portfolio', note: 'Site', picture: el('img', { alt: '' }), actions: el('button', { 'aria-label': 'Actions for Portfolio' }) }, { id: 'b', label: 'Notes', current: true }, { id: 'c', label: 'Report', disabled: true }]
  const grid = cardGrid({ label: 'Templates', items, onSelect: id => chosen.push(id) })
  doc.body.append(grid)
  const [first, second, third] = grid.children, press = card => card.querySelector('.ui-card-main')
  assert.deepEqual([grid.localName, grid.getAttribute('aria-label'), grid.children.length, press(first).textContent, press(first).querySelector('.ui-card-picture').getAttribute('aria-hidden')], ['ul', 'Templates', 3, 'Portfolio', 'true'])
  assert.equal(press(first).contains(first.querySelector('[aria-label="Actions for Portfolio"]')), false, 'no button inside a button')
  assert.deepEqual([first.querySelector('.ui-card-note').textContent, second.querySelector('.ui-card-note'), second.querySelector('.ui-card-actions')], ['Site', null, null])
  assert.deepEqual([press(first).hasAttribute('aria-current'), press(second).getAttribute('aria-current'), press(third).disabled], [false, 'true', true])
  press(first).click()
  first.querySelector('.ui-card-actions button').click()
  press(third).click()
  assert.deepEqual(chosen, ['a'], 'the menu does not choose the card')
  grid.update({ items: items.map(item => ({ ...item, current: item.id === 'a' })), min: 160 })
  await null
  assert.deepEqual([press(grid.children[0]).getAttribute('aria-current'), grid.children[0] === first, grid.style.getPropertyValue('--ui-card-min')], ['true', true, '160px'], 'the same elements')
  grid.remove()
  const framed = cardGrid({ label: 'Voices', look: 'frame', items: items.slice(0, 1), onSelect() {} })
  assert.deepEqual([framed.dataset.look, press(framed.children[0]).textContent, framed.children[0].children.length], ['frame', 'PortfolioSite', 2], 'in a frame the note is a part of the button')
  const markup = server.renderToStaticMarkup(h(CardGrid, { label: 'Templates', items: items.slice(1), onSelect() {} }))
  assert.match(markup, /^<ul class="ui-cards" role="list" aria-label="Templates"><li class="ui-card"><button [^>]*aria-current="true"[^>]*><span class="ui-card-picture" aria-hidden="true"><\/span><span class="ui-card-label">Notes<\/span><\/button><\/li>/)
  assert.match(css('card-grid.css'), /@media \(hover: none\) \{ \.ui-card-actions \{ opacity: 1 \} \}/, 'on a touch screen the menu always shows')
})

test('resource card: its name, its button under the text, buttons beside it, and the same in React', { skip }, async () => {
  const { resourceCard } = lib['resource-card'], { ResourceCard } = lib['react-shell'], opened = []
  const download = el('button', { 'aria-label': 'Download' }), options = { title: 'plan.md', note: 'Document', glyph: 'file', openLabel: 'Open preview of plan.md' }
  const card = resourceCard({ ...options, onOpen: () => opened.push('open'), actions: download })
  doc.body.append(card)
  const press = card.querySelector('.ui-resource-open')
  assert.deepEqual([card.getAttribute('role'), card.getAttribute('aria-label'), press.getAttribute('aria-label'), card.dataset.media], ['group', 'plan.md', 'Open preview of plan.md', 'glyph'])
  assert.equal(press.contains(download), false, 'no button inside a button')
  press.click()
  download.click()
  assert.deepEqual(opened, ['open'], 'its buttons do not open the card')
  card.update({ disabled: true, picture: el('img', { alt: '' }) })
  await null
  assert.deepEqual([press.disabled, card.dataset.media, card.querySelector('.ui-resource-media').getAttribute('aria-hidden')], [true, 'picture', 'true'])
  card.update({ onOpen: undefined })
  await null
  card.remove()
  assert.equal(resourceCard(options).querySelector('button'), null, 'without onOpen it is no button')
  const markup = server.renderToStaticMarkup(h(ResourceCard, { ...options, tile: true, wide: true, onOpen() {} }))
  assert.match(markup, /^<div class="ui-resource" data-media="tile" data-wide="" role="group" aria-label="plan\.md"><button type="button" class="ui-resource-open"/)
  assert.match(css('resource-card.css'), /@media \(hover: hover\) \{\s*\[data-media=glyph\] > \.ui-resource-actions \{ opacity: 0/, 'on a touch screen its button always shows')
})

test('page tabs of a panel are tabs, and without one they stay pressed buttons', { skip }, async () => {
  const had = globalThis.ResizeObserver
  globalThis.ResizeObserver = class { observe() {} disconnect() {} }
  globalThis.Option = w.Option
  globalThis.CSS = { supports: () => false }
  try {
    const { pageTabs } = await load('index.js'), panel = el('div'), picked = []
    const items = [{ label: 'All', value: 'all' }, { label: 'Pages', value: 'pages', separated: true }]
    const tabs = pageTabs('Kinds', items, 'all', value => picked.push(value), { panel })
    doc.body.append(tabs, panel)
    const [all, pages] = tabs.querySelector('.r-segments').children, state = () => [all, pages].map(tab => [tab.getAttribute('aria-selected'), tab.getAttribute('aria-pressed'), tab.tabIndex].join())
    assert.deepEqual([all.parentNode.getAttribute('role'), all.getAttribute('role'), all.getAttribute('aria-controls'), panel.getAttribute('role'), panel.getAttribute('aria-labelledby')], ['tablist', 'tab', panel.id, 'tabpanel', all.id])
    assert.deepEqual([state(), pages.hasAttribute('data-separated'), all.hasAttribute('data-separated')], [['true,,0', 'false,,-1'], true, false])
    pages.click()
    assert.deepEqual([state(), panel.getAttribute('aria-labelledby'), picked], [['false,,-1', 'true,,0'], pages.id, ['pages']])
    tabs.dispose()
    tabs.remove()
    panel.remove()
    const plain = pageTabs('Kinds', items, 'all')
    assert.deepEqual([...plain.querySelector('.r-segments').children].map(tab => [tab.getAttribute('role'), tab.getAttribute('aria-pressed')]), [[null, 'true'], [null, 'false']])
    plain.dispose()
  } finally { globalThis.ResizeObserver = had; delete globalThis.Option; delete globalThis.CSS }
})

test('accordion: framed is an option, and the frame is off without it', { skip }, async () => {
  const { accordion } = await load('components.js'), items = [{ label: 'Write', content: el('table'), expanded: true }]
  assert.deepEqual([accordion(items, { framed: true }).hasAttribute('data-framed'), accordion(items).hasAttribute('data-framed')], [true, false])
})

test('a button in the panel of a form dialog is one row: the name says what it opens, the detail can be an element', { skip }, async () => {
  const ui = await load('index.js'), detail = doc.createDocumentFragment()
  detail.append('Schedule', ui.icon('clock', 16))
  const row = ui.button('Trigger', { detail, after: 'chevronDown', popup: true, label: 'Trigger' })
  assert.deepEqual([row.getAttribute('aria-label'), row.querySelector('.r-button-detail').textContent, row.querySelectorAll('.r-button-detail > svg').length, row.lastElementChild.localName], ['Trigger', 'Schedule', 1, 'svg'])
  assert.match(css('dialog.css'), /:is\(\.r-panel, \.r-panel > \.r-menu-root\) > \.r-button:not\([^{]*\) \{[^}]*inline-size: calc\(100% \+ 40px\)/)
})

test('a field of several lines with a button stays within a narrow window, and under a bar it is a pill', { skip }, async () => {
  assert.match(css('form-field.css'), /\.ui-field-frame \{[^}]*min-inline-size: 0/)
  assert.match(css('dialog.css'), /\[data-bar\] > \.ui-dialog-panel > \.ui-dialog-foot \.ui-field\[data-rows\] > \.ui-field-frame \{[^}]*border-radius: 28px/)
  assert.match(css('dialog.css'), /\[data-rows\]:not\(\[data-invalid\]\) > \.ui-field-frame:not\(:has\(\.ui-field-input:focus-visible\)\) \{ border-color/, 'its quiet edge must not hide the focus ring or an error')
})

test('radio group: its label can be a heading, and stays a plain legend without a level', { skip }, async () => {
  const { radioGroup } = await load('inputs.js'), legend = level => radioGroup({ label: 'Seasonal', value: 'a', items: [{ value: 'a', label: 'A' }], level }).querySelector('legend')
  assert.deepEqual([legend(3).firstElementChild.localName, legend(3).textContent, legend().childElementCount], ['h3', 'Seasonal', 0])
})

test('the label of a row in a dialog does not take the tighter letters of a page', { skip }, async () => {
  for (const rule of [/> \.r-setting > \.r-setting-label \{[^}]*letter-spacing: 0/, /\.r-panel \.r-setting-label \{[^}]*letter-spacing: 0/]) assert.match(css('dialog.css'), rule)
})

test('in a form dialog a solid or primary button is neither a value nor a row', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8')
  const rules = css.split('\n').filter(line => /^\.ui-dialog\[data-surface=form\][^{]*(\.r-setting|\.r-menu-root\)) > \.r-button/.test(line))
  assert.equal(rules.length, 8)
  for (const rule of rules) assert.ok(rule.includes('> .r-button:not(:where([data-tone=solid], [data-tone=primary]))'), rule.slice(0, 160))
})

test('a section in a dialog has the heading of a settings page, and its text the lines of a conversation', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8')
  assert.doesNotMatch(css, /\.pf-section[^{]*h3 \{[^}]*(font|margin-block-end)/, 'no size or space of its own')
  assert.match(css, /\.r-panel > \.r-message \{[^}]*font: 430 13px\/1\.625/)
  assert.match(css, /\.r-panel > \.r-message > p,[^{]*\{ margin: 0 0 1em \}/)
})

test('a row of a dialog: a solid sign keeps its colour, and a quiet value is stronger under the pointer', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8')
  assert.match(css, /\.r-stack\) > \.r-setting > \.r-only:not\(:where\(\[data-tone=solid\], \[data-tone=primary\]\)\) \{ color/)
  assert.match(css, /\.r-setting > \.r-button[^{\n]*:not\(\[aria-haspopup\]\):hover \{ color: var\(--ui-secondary\) \}/)
})

test('in a form dialog a button with a colour keeps it while its menu is open', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8')
  const rules = css.split('\n').filter(line => line.includes('[aria-expanded=true]') && line.includes('background-color: transparent'))
  assert.equal(rules.length, 1)
  assert.match(rules[0], /:not\(\[data-tone=inline\], \[data-tone=solid\], \[data-tone=primary\]\)/)
})

test('popover: the control that asks for the focus and can have it gets it, else the close button, else the popover', { skip }, async () => {
  const { popover } = await load('components.js')
  const target = (content, options) => {
    const box = doc.createElement('div'), button = doc.createElement('button')
    box.innerHTML = content
    const root = popover(button, 'Rename', box, options)
    doc.querySelector('main').append(root)
    button.click()
    const panel = root.querySelector('.rs-card'), el = doc.activeElement
    root.remove()
    return el === panel ? 'popover' : (el.id || el.getAttribute('aria-label')) + (el.selectionEnd ? ' ' + el.value.slice(el.selectionStart, el.selectionEnd) : '')
  }
  const off = '<input id="off" data-autofocus disabled>'
  assert.deepEqual([target(off + '<input id="name" value="Notes" data-autofocus>'), target(off), target(off, { header: false }), target('<input>', { header: false })], ['name Notes', 'Dismiss', 'popover', 'popover'])
})

test('popover: gap is the room above its button too, where there is none under it', { skip }, async () => {
  const { popover } = await load('components.js')
  for (const [gap, top] of [[undefined, '444px'], [5, '445px']]) {
    const button = Object.assign(doc.createElement('button'), { getBoundingClientRect: () => ({ left: 400, right: 500, top: innerHeight - 100, bottom: innerHeight - 72, width: 100, height: 28 }) })
    const card = popover(button, 'Chats', 'Text', { header: false, gap }), panel = card.querySelector('.rs-card'), height = innerHeight - 100 - 450
    panel.getBoundingClientRect = () => ({ width: 300, height })
    doc.querySelector('main').append(card)
    button.click()
    assert.equal(panel.style.top, top)
    card.remove()
  }
})

test('popover: placed again when its size, its anchor or the window changes, once a frame, and only while open', { skip }, async () => {
  const { popover } = await load('components.js'), had = [w.ResizeObserver, w.requestAnimationFrame, w.cancelAnimationFrame]
  let frames = [], observer, ran = 0
  w.ResizeObserver = class { constructor(call) { this.call = call; this.seen = []; observer = this } observe(node) { this.seen.push(node) } disconnect() { this.off = true } }
  w.requestAnimationFrame = call => frames.push(call)
  w.cancelAnimationFrame = () => { frames = [] }
  const frame = () => { const due = frames; frames = []; ran += due.length; due.forEach(call => call()) }
  try {
    const at = { left: 400, right: 500, top: 500, bottom: 528, width: 100, height: 28 }
    const button = Object.assign(doc.createElement('button'), { getBoundingClientRect: () => at })
    const card = popover(button, 'Chats', 'Text', { header: false }), panel = card.querySelector('.rs-card')
    let height = 50, placed = 0
    panel.getBoundingClientRect = () => { placed++; return { width: 300, height } }
    Object.defineProperties(panel, { offsetWidth: { get: () => 300 }, offsetHeight: { get: () => height } })
    root().append(card)
    button.click()
    const toggle = () => panel.dispatchEvent(new w.Event('toggle'))
    toggle()
    assert.ok(observer.seen.includes(panel) && observer.seen.includes(button) && observer.seen.includes(card), 'the panel, the anchor and what it stands in are watched')
    assert.equal(panel.style.top, '534px', 'it opens under its button')
    // What is loaded later makes it too high for the room under the button.
    let before = placed, moved = 0
    panel.addEventListener('scroll', () => moved++)
    height = 300; panel.scrollTop = 7
    observer.call(); observer.call(); w.dispatchEvent(new w.Event('resize'))
    assert.equal(frames.length, 1, 'one frame for all that was said')
    frame()
    assert.deepEqual([panel.style.top, placed - before, moved, panel.scrollTop], ['194px', 1, 1, 7])
    // Placing does not ask for another one: what reports the same size places nothing.
    for (let i = 0; i < 3; i++) { observer.call(); frame() }
    assert.deepEqual([placed - before, frames.length], [1, 0])
    // The side stays while it fits, though under the button there is room again.
    height = 60; observer.call(); frame()
    assert.equal(panel.style.top, '434px')
    // No jump while the pointer is held in it.
    panel.dispatchEvent(new w.Event('pointerdown', { bubbles: true }))
    height = 100; observer.call(); frame()
    assert.equal(panel.style.top, '434px')
    w.dispatchEvent(new w.Event('pointerup')); frame()
    assert.equal(panel.style.top, '394px')
    // The anchor moves by a scroll of the page; a scroll inside the panel says nothing.
    panel.dispatchEvent(new w.Event('scroll'))
    assert.equal(frames.length, 0)
    at.top = 50; at.bottom = 78
    doc.dispatchEvent(new w.Event('scroll')); frame()
    assert.equal(panel.style.top, '84px', 'it no longer fits above')
    Object.assign(at, { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 })
    observer.call(); frame()
    assert.equal(panel.style.top, '84px', 'a button that is hidden takes it nowhere')
    panel.hidePopover(); toggle()
    before = placed
    height = 200; observer.call(); w.dispatchEvent(new w.Event('resize')); doc.dispatchEvent(new w.Event('scroll'))
    assert.ok(observer.off, 'nothing is watched')
    frame()
    assert.equal(placed, before, 'no work while closed')
    card.remove()
  } finally { [w.ResizeObserver, w.requestAnimationFrame, w.cancelAnimationFrame] = had }
})

test('popover: in a document without frames it opens and closes', { skip }, async () => {
  const { popover } = await load('components.js'), had = [w.requestAnimationFrame, w.cancelAnimationFrame]
  delete w.requestAnimationFrame; delete w.cancelAnimationFrame
  const heard = [], hear = event => { heard.push(event.message); event.preventDefault() }
  w.addEventListener('error', hear)
  try {
    const button = doc.createElement('button'), card = popover(button, 'Chats', 'Text'), panel = card.querySelector('.rs-card')
    root().append(card)
    button.click()
    panel.dispatchEvent(new w.Event('toggle'))
    w.dispatchEvent(new w.Event('resize'))
    panel.hidePopover(); panel.dispatchEvent(new w.Event('toggle'))
    assert.deepEqual(heard, [])
    card.remove()
  } finally { [w.requestAnimationFrame, w.cancelAnimationFrame] = had; w.removeEventListener('error', hear) }
})

test('popover, tooltip: near the right edge they are measured at their full width', { skip }, async () => {
  const { popover, tooltip } = await load('components.js'), text = 'A long explanation of what this does'
  const make = () => Object.assign(doc.createElement('button'), { getBoundingClientRect: () => ({ left: 980, right: 1008, top: 100, bottom: 128, width: 28, height: 28 }) })
  const wide = panel => { panel.getBoundingClientRect = () => ({ width: panel.style.left === '0px' ? 300 : 40, height: 50 }); return panel }
  const button = make(), card = popover(button, 'Marker', text, { header: false }), help = make(), tip = tooltip(help, text)
  doc.querySelector('main').append(card, tip)
  const panels = [wide(card.querySelector('.rs-card')), wide(tip.querySelector('.rs-tip'))]
  button.click()
  help.dispatchEvent(new w.Event('pointerenter'))
  assert.deepEqual(panels.map(panel => panel.style.left), ['716px', '716px'])
  card.remove(); tip.remove()
})

test('a cover that only holds a place leaves the Close button as it is', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-dialog-cover:where\(:not\(:has\(> svg:empty\)\)\) ~ \.ui-dialog-close \{ inset-block-start: 17px/)
})

test('under a mark the text of the body has the measured size, on the line it had', () => {
  const css = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8'), rule = '.ui-dialog-mark ~ .ui-dialog-body > .r-stack > .r-stack-text { font: 430 14px/18.57px var(--ui-font) }'
  assert.ok(css.includes(rule))
})

test('the line of an outlined foot button keeps its share of the ink, whatever the shared line is', () => {
  const css = name => readFileSync(new URL(`./ui/lib/${name}.css`, import.meta.url), 'utf8')
  const [, dark] = css('tokens').match(/--ui-strong-stroke: light-dark\(.*?, color-mix\(in srgb, var\(--ui-ink\) ([\d.]+)%, transparent\)\)/)
  const [, share] = css('dialog').match(/\.ui-dialog-foot \.r-button\[data-tone=outline\].*?var\(--ui-strong-stroke\) ([\d.]+)%/)
  assert.ok(Math.abs(dark * share / 100 - 7.8) < .15, `${dark * share / 100}% of the ink`)
})

test('a dialog in the middle is centred by the grid alone, so its edges stay on whole pixels', () => {
  const rules = readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '')
  assert.match(rules, /\n\.ui-dialog \{[^}]*place-items: center;/)
  for (const [, selector, body] of rules.matchAll(/([^{}]*\.ui-dialog-panel)\s*\{([^{}]*)/g)) assert.doesNotMatch(body, /(^|[;\s])translate:/, selector.trim())
  assert.doesNotMatch(rules, /--ui-dialog-pixel/)
})

test('confirm: the host changes the action and locks it with a reason while it is open', { skip }, async () => {
  const { confirm } = lib.confirm
  const box = () => doc.querySelector('.ui-confirm[open]'), action = () => box().querySelector('.ui-confirm-action'), why = () => box().querySelector('.ui-confirm-why')
  let handle
  const result = confirm({ title: 'Take the posts along?', action: 'Take 3 Posts Along', focus: 'action', onReady: api => { handle = api } })
  const button = action()
  assert.equal(typeof handle.update, 'function')
  assert.deepEqual([button.textContent, button.getAttribute('aria-disabled'), why().textContent, doc.activeElement === button], ['Take 3 Posts Along', null, '', true])
  // Another text: the same element, still focused, still the last one of the footer.
  handle.update({ action: 'Go On Without Posts' })
  await new Promise(done => setTimeout(done))
  assert.deepEqual([action() === button, button.textContent, doc.activeElement === button, button.parentNode.lastElementChild === button], [true, 'Go On Without Posts', true, true])
  // Locked with a reason: a press does nothing, the reason is linked, Cancel still works.
  handle.update({ action: 'Take 9 Posts Along', disabled: true, why: 'The ticked posts do not fit.' })
  await new Promise(done => setTimeout(done))
  assert.deepEqual([button.textContent, button.getAttribute('aria-disabled'), why().textContent, button.getAttribute('aria-describedby') === why().id, doc.activeElement === button],
    ['Take 9 Posts Along', 'true', 'The ticked posts do not fit.', true, true])
  button.click()
  await new Promise(done => setTimeout(done))
  assert.ok(box(), 'a locked action does not confirm')
  handle.update({ disabled: false })
  await new Promise(done => setTimeout(done))
  assert.deepEqual([button.getAttribute('aria-disabled'), why().textContent, button.textContent], [null, '', 'Take 9 Posts Along'])
  button.click()
  assert.equal(await result, true)
  handle.update({ action: 'Too late' })
  assert.match(readFileSync(new URL('./ui/lib/dialog.css', import.meta.url), 'utf8'), /\.ui-confirm-why:empty \{ display: none \}/)
})
