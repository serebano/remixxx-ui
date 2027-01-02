// The wizard without a browser: node --test site/ui-wizard.test.mjs
// It runs on the small counting document of ui-checks/tiny-dom.mjs. The React test needs React 19 and
// react-dom, found as in ui-shell.test.mjs, and is skipped with a note when none is there. Pixels, both
// engines and timings are on the page named in ui-shell.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { wizard, definition } from './ui/lib/wizard.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'react/package.json')) && existsSync(join(dir, 'react-dom/package.json')))
const page = () => { const env = tinyDom(); globalThis.document = env.document; return env }
const tick = () => new Promise(done => setTimeout(done, 0))
const labels = { back: 'Back', continue: 'Continue', retry: 'Try again', cancel: 'Cancel', close: 'Close', done: 'done', skipped: 'skipped' }
const part = (el, action) => el.querySelector(`[data-action="${action}"]`)
const all = (el, name, out = []) => { for (const kid of el.children) { if (kid.getAttribute('class') === name) out.push(kid); all(kid, name, out) } return out }
const one = (el, name) => all(el, name)[0]
const press = (el, action) => part(el, action).dispatchEvent({ type: 'click' })
const content = (name, log) => Object.assign(document.createElement('form'), { dispose: () => log.push(name) })
const three = (extra = {}) => [
  { id: 'check', label: 'System check', content: 'Seven parts are checked.', continueLabel: 'Install', ...extra.check },
  { id: 'install', label: 'Installing', hint: 'This can take a few minutes.', content: 'Engine, Studio and Autopilot.', cancelLabel: 'Stop', ...extra.install },
  { id: 'ready', label: 'Ready', content: 'Everything is installed.', back: false, ...extra.ready },
]

test('the list groups steps into entries and marks them', async () => {
  page()
  const steps = Array.from({ length: 11 }, (_, i) => ({ id: 's' + i, label: 'Page ' + i, section: i < 4 ? 'System check' : i < 9 ? 'Models' : 'Hub', content: 'Text ' + i }))
  const el = wizard({ label: 'Set up', steps, step: 's5', labels, onContinue() {} })
  const entries = () => all(el, 'ui-wizard-step').map(li => [li.textContent, li.getAttribute('aria-current'), li.getAttribute('data-status')])
  assert.equal(el.getAttribute('role'), 'group')
  assert.equal(el.getAttribute('aria-label'), 'Set up')
  assert.deepEqual(entries(), [['System check, done', null, 'done'], ['2Models', 'step', null], ['3Hub', null, null]], 'eleven pages show as three entries')
  assert.equal(one(el, 'ui-wizard-heading').textContent, 'Page 5')
  el.update({ step: 's9', steps: steps.map((step, i) => i < 4 ? { ...step, status: 'skipped' } : i === 6 ? { ...step, status: 'skipped' } : step) })
  await tick()
  assert.deepEqual(entries(), [['System check, skipped', null, 'skipped'], ['2Models', null, null], ['3Hub', 'step', null]], 'skipped when none is done, unmarked when only some are done')
  el.update({ steps: steps.map((step, i) => i === 10 ? { ...step, status: 'done' } : step) })
  await tick()
  assert.equal(entries()[2][1], 'step', 'the entry with the current step is never marked done')
  assert.equal(entries()[1][2], 'done')
})

test('buttons report presses with the step, keep their elements and lock without losing focus', async () => {
  const env = page(), log = []
  const on = name => id => log.push(name + ' ' + id)
  const el = wizard({ label: 'Set up', steps: three(), step: 'check', labels, onContinue: on('continue'), onBack: on('back'), onSkip: on('skip'), onCancel: on('cancel'), onClose: on('close') })
  document.body.append(el)
  const names = ['back', 'cancel', 'close', 'skip', 'continue'], buttons = names.map(name => part(el, name)), listeners = env.count.listeners
  const shown = () => names.filter(name => part(el, name).getAttribute('hidden') == null).join(' ')
  const locked = () => names.filter(name => part(el, name).getAttribute('hidden') == null && part(el, name).getAttribute('aria-disabled') === 'true').join(' ')
  assert.deepEqual([...one(el, 'ui-wizard-actions').children].map(kid => kid.getAttribute('data-action') ?? 'text'), ['back', 'text', 'cancel', 'close', 'skip', 'continue'], 'Back at the start, Cancel and Close away from it, the main button last. Cancel comes and goes with the work, so nothing but the text stands before it')
  assert.ok(buttons.every(button => button.getAttribute('tabindex') === '0' && button.getAttribute('type') === 'button' && button.getAttribute('disabled') == null))
  assert.equal(shown(), 'close continue', 'Back is never shown on the first step, Skip needs a label, Cancel needs work')
  assert.equal(part(el, 'continue').textContent, 'Install')
  press(el, 'continue'); press(el, 'back'); press(el, 'skip'); press(el, 'cancel'); press(el, 'close')
  assert.deepEqual(log.splice(0), ['continue check', 'close check'], 'a hidden button does nothing')

  el.update({ step: 'install', state: { status: 'pending', progress: 10, hint: 'Engine' }, onContinue: on('again') })
  await tick()
  assert.equal(shown(), 'back cancel close continue')
  assert.equal(locked(), 'back close continue', 'work that holds the user locks everything but Cancel')
  assert.equal(part(el, 'cancel').textContent, 'Stop')
  assert.equal(part(el, 'continue').textContent, 'Continue')
  assert.equal(el.getAttribute('aria-busy'), null, 'a screen reader may hold back the spoken hint inside a busy element')
  press(el, 'continue'); press(el, 'back'); press(el, 'close'); press(el, 'cancel')
  assert.deepEqual(log.splice(0), ['cancel install'])
  el.update({ state: { status: 'pending', progress: 10, cancellable: false } })
  await tick()
  press(el, 'cancel')
  assert.equal(locked(), 'back cancel close continue')
  assert.deepEqual(log.splice(0), [])

  el.update({ steps: three({ install: { background: true, skipLabel: 'Not now', backLabel: 'Back to System check' } }), state: { status: 'pending' } })
  await tick()
  assert.equal(locked(), '', 'background work locks nothing')
  assert.equal(shown(), 'back cancel close skip continue')
  assert.equal(part(el, 'back').textContent, 'Back to System check')
  press(el, 'continue'); press(el, 'back'); press(el, 'skip'); press(el, 'close')
  assert.deepEqual(log.splice(0), ['again install', 'back install', 'skip install', 'close install'], 'handlers are read when they are called')

  el.update({ state: { status: 'error', message: 'The download stopped.' }, steps: three({ install: { invalid: 'Free 2 GB first.' } }) })
  await tick()
  const main = part(el, 'continue'), invalid = one(el, 'ui-wizard-invalid')
  assert.equal(main.textContent, 'Try again')
  assert.equal(locked(), 'continue', 'invalid text locks the main button, also when it reads Retry')
  assert.equal(invalid.textContent, 'Free 2 GB first.')
  assert.equal(invalid.getAttribute('role'), 'status')
  assert.equal(main.getAttribute('aria-describedby'), invalid.id)
  assert.deepEqual(all(el, 'ui-wizard-error').map(p => [p.getAttribute('role'), p.textContent]), [['alert', 'The download stopped.']], 'the message is shown once, as an alert')
  assert.equal(shown(), 'back close continue')
  press(el, 'continue')
  assert.deepEqual(log.splice(0), [])
  el.update({ steps: three({ install: { invalid: true } }), state: undefined })
  await tick()
  assert.equal(locked(), 'continue', 'true locks without a message')
  assert.equal(invalid.textContent, '')
  assert.equal(main.getAttribute('aria-describedby'), null)
  assert.equal(all(el, 'ui-wizard-error').length, 0)
  assert.equal(el.getAttribute('data-status'), 'idle', 'undefined restores the idle state')

  el.update({ step: 'ready', steps: three() })
  await tick()
  assert.equal(shown(), 'close continue', 'back: false hides Back')
  assert.deepEqual(names.map(name => part(el, name)), buttons, 'every button is the element it was')
  assert.equal(env.count.listeners, listeners, 'no handler was attached again')

  el.dispose()
  press(el, 'continue'); press(el, 'close')
  assert.deepEqual(log.splice(0), [], 'nothing is reported after dispose, also while the element is still on screen')

  const bare = wizard({ label: 'Join', steps: three(), step: 'install', state: { status: 'pending' }, labels: { back: 'Back', continue: 'Continue', retry: 'Try again', done: 'done', skipped: 'skipped' }, onContinue() {} })
  assert.deepEqual(names.map(name => !!part(bare, name)), [false, false, false, false, true], 'an event that is left out leaves its button out')
})

test('content is mounted when its step is first shown, kept while hidden and disposed when it leaves', async () => {
  page()
  const log = [], nodes = { check: content('check', log), install: content('install', log), ready: content('ready', log), extra: content('extra', log), swap: content('swap', log) }
  const steps = (more = {}) => [...three({ check: { content: nodes.check }, install: { content: nodes.install }, ready: { content: nodes.ready } }), { id: 'extra', label: 'Extra', content: nodes.extra }].map(step => ({ ...step, ...more[step.id] }))
  const el = wizard({ label: 'Set up', steps: steps(), step: 'check', labels, onContinue() {}, onBack() {} })
  document.body.append(el)
  const body = one(el, 'ui-wizard-body'), mounted = () => body.children.map(box => [box.firstChild, box.getAttribute('hidden') != null])
  assert.deepEqual(mounted(), [[nodes.check, false]], 'only the first step is mounted')
  el.update({ step: 'install' })
  await tick()
  assert.deepEqual(mounted(), [[nodes.check, true], [nodes.install, false]], 'the step that was left stays, hidden')
  const kept = body.children[0]
  el.update({ step: 'check' })
  await tick()
  assert.deepEqual(mounted(), [[nodes.check, false], [nodes.install, true]])
  assert.equal(body.children[0], kept, 'going back shows the same element')
  el.update({ steps: steps({ extra: { content: nodes.swap } }) })
  await tick()
  assert.deepEqual(log.splice(0), ['extra'], 'content replaced before its step was shown is disposed')
  el.update({ steps: steps({ extra: { content: nodes.swap } }).filter(step => step.id !== 'install') })
  await tick()
  assert.deepEqual(log.splice(0), ['install'], 'the content of a step that is removed is disposed')
  assert.deepEqual(mounted(), [[nodes.check, false]])
  el.dispose()
  el.dispose()
  assert.deepEqual(log.sort(), ['check', 'ready', 'swap'], 'dispose reaches shown and never shown content, once')
  assert.equal(el.signal.aborted, true)

  const late = [], [a, b, c, d] = ['a', 'b', 'c', 'd'].map(name => content(name, late)), pair = (one, two) => [{ id: 'one', label: 'One', content: one }, { id: 'two', label: 'Two', content: two }]
  const short = wizard({ label: 'Set up', steps: pair(a, b), step: 'one', labels, onContinue() {} })
  short.update({ steps: pair(c, d) })
  short.dispose()
  assert.deepEqual(late.sort(), ['a', 'b', 'c', 'd'], 'content passed in the same task as dispose is disposed too')
})

test('a double click is one press, and the keyboard scrolls a page of plain text from outside it', () => {
  page()
  const log = [], el = wizard({ label: 'Set up', steps: three(), step: 'check', labels, onContinue: id => log.push(id) })
  document.body.append(el)
  for (const detail of [1, 2, 3]) part(el, 'continue').dispatchEvent({ type: 'click', detail })
  assert.deepEqual(log, ['check'])
  part(el, 'continue').dispatchEvent({ type: 'click', detail: 0 })
  assert.deepEqual(log, ['check', 'check'], 'a press from the keyboard counts')
  const body = one(el, 'ui-wizard-body')
  Object.defineProperties(body, { clientHeight: { value: 400 }, scrollHeight: { value: 1600 } })
  body.scrollTop = 0
  const key = (target, key, more) => { const event = { type: 'keydown', key, preventDefault() { this.defaultPrevented = true }, ...more }; target.dispatchEvent(event); return [body.scrollTop, !!event.defaultPrevented] }
  const heading = one(el, 'ui-wizard-heading')
  assert.deepEqual(key(heading, 'PageDown'), [350, true])
  assert.deepEqual(key(part(el, 'continue'), 'ArrowDown'), [390, true])
  assert.deepEqual(key(heading, 'End'), [1600, true])
  assert.deepEqual(key(heading, 'Home'), [0, true])
  assert.deepEqual(key(heading, 'End', { metaKey: true }), [0, false], 'shortcuts of the host pass')
  assert.deepEqual(key(one(el, 'ui-wizard-content'), 'PageDown'), [0, false], 'keys in the content stay there')
})

test('a new page starts at its top, a held key is one press, and buttons in the content are left alone', async () => {
  page()
  const log = [], own = document.createElement('button'), fields = content('fields', [])
  own.setAttribute('data-action', 'continue')
  fields.append(own)
  const el = wizard({ label: 'Set up', steps: three({ install: { content: fields } }), step: 'check', labels, onContinue: id => log.push('continue ' + id), onBack() {}, onCancel: id => { log.push('cancel ' + id); el.update({ state: { status: 'idle' } }) } })
  document.body.append(el)
  const body = one(el, 'ui-wizard-body'), main = one(el, 'ui-wizard-actions').children.at(-1), cancel = part(one(el, 'ui-wizard-actions'), 'cancel')
  body.scrollTop = 700
  el.update({ state: { status: 'pending' } })
  await tick()
  assert.equal(body.scrollTop, 700, 'a report leaves the page where it is')
  el.update({ step: 'install' })
  await tick()
  assert.equal(body.scrollTop, 0, 'the pages share one scroll area')
  cancel.focus()
  const enter = repeat => { const event = { type: 'keydown', key: 'Enter', repeat, preventDefault() { this.defaultPrevented = true } }; document.activeElement.dispatchEvent(event); if (!event.defaultPrevented) document.activeElement.dispatchEvent({ type: 'click' }) }
  enter(false)
  await tick()
  assert.equal(document.activeElement, main, 'focus goes to the main button of the wizard, not to the button of the page')
  enter(true); enter(true)
  assert.deepEqual(log, ['cancel install'], 'Enter held on Cancel does not start the work again')
  own.focus()
  own.setAttribute('hidden', '')
  el.update({ state: { status: 'done' } })
  own.dispatchEvent({ type: 'focusout' })
  await tick()
  assert.equal(document.activeElement, own, 'what the host hides in its page is the business of the host')
  el.dispose()
})

test('a node that moves to another step stays where it is and is not disposed', async () => {
  page()
  const log = [], node = content('node', log), b = content('b', log), steps = (...list) => list.map(([id, content]) => ({ id, label: id, content }))
  const el = wizard({ label: 'Set up', steps: steps(['a', node], ['b', b]), step: 'a', labels, onContinue() {} })
  document.body.append(el)
  const body = one(el, 'ui-wizard-body'), box = node.parentNode, shown = () => body.children.filter(kid => kid.getAttribute('hidden') == null).map(kid => kid.firstChild)
  el.update({ steps: steps(['renamed', node], ['b', b]), step: 'renamed' })
  await tick()
  assert.ok(node.parentNode === box && box.parentNode === body, 'the step has another ID, its element is the same')
  el.update({ steps: steps(['first', 'Text'], ['later', node], ['b', b]), step: 'first' })
  await tick()
  assert.deepEqual([log, node.parentNode === box, shown()[0].data], [[], true, 'Text'], 'also in a step that was not shown yet')
  el.update({ step: 'later' })
  await tick()
  assert.deepEqual([log, shown()], [[], [node]])
  el.update({ steps: steps(['first', 'Text'], ['b', b]), step: 'first' })
  await tick()
  assert.deepEqual(log, ['node'], 'it is disposed when no step holds it')
  el.dispose()
  assert.deepEqual(log, ['node', 'b'])

  log.length = 0
  const same = content('same', log), shared = wizard({ label: 'Set up', steps: steps(['a', same], ['b', same]), step: 'a', labels, onContinue() {} })
  for (const step of ['b', 'a', 'b']) {
    shared.update({ step })
    await tick()
    assert.deepEqual(one(shared, 'ui-wizard-body').children.map(kid => [kid.getAttribute('hidden'), kid.firstChild]), [[null, same]], 'a node that two steps share is always in the one that is shown')
  }
  shared.dispose()
  assert.deepEqual(log, ['same'])
})

test('a button whose event is taken away hands its focus to the main button', async () => {
  page()
  const el = wizard({ label: 'Set up', steps: three(), step: 'install', state: { status: 'pending' }, labels, onContinue() {}, onCancel() {} })
  document.body.append(el)
  const cancel = part(el, 'cancel'), other = document.createElement('input')
  cancel.focus()
  el.update({ state: undefined, onCancel: undefined })
  await tick()
  assert.equal(document.activeElement, part(el, 'continue'))
  el.update({ state: { status: 'pending' }, onCancel() {} })
  await tick()
  document.body.append(other)
  part(el, 'cancel').focus()
  other.focus()
  el.update({ state: undefined, onCancel: undefined })
  await tick()
  assert.equal(document.activeElement, other, 'focus outside the wizard stays')
  el.dispose()
})

test('the list of steps scrolls to the current entry, when it gets its size and when the step changes', async () => {
  const env = page(), steps = Array.from({ length: 60 }, (_, i) => ({ id: 's' + i, label: 'Page ' + i, content: 'Text' }))
  const el = wizard({ label: 'Set up', steps, step: 's50', labels, onContinue() {} }), list = one(el, 'ui-wizard-steps')
  document.body.append(el)
  // Entries of 30 px in a list of 300 px.
  list.rect = { top: 0, bottom: 300, height: 300 }
  list.children.forEach((entry, i) => Object.defineProperty(entry, 'rect', { get: () => ({ top: i * 30 - list._top, bottom: i * 30 + 30 - list._top, height: 30 }) }))
  env.resize([list, 300])
  assert.equal(list._top, 51 * 30 + 30 - 300, 'the current entry and the next one are in view')
  el.update({ step: 's52' })
  await tick()
  assert.equal(list._top, 53 * 30 + 30 - 300)
  el.update({ step: 's10' })
  await tick()
  assert.equal(list._top, 9 * 30, 'and the one before it on the way back')
  const reads = env.count.scrollReads
  el.update({ steps: steps.map(step => ({ ...step })), state: { status: 'pending', progress: 5 } })
  await tick()
  assert.equal(env.count.scrollReads, reads, 'a report leaves the list where the user scrolled it')
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('progress twenty times a second changes the bar and its hint only', async () => {
  const env = page(), fields = content('fields', [])
  let views = 0
  const counted = (await import('./ui/lib/core.js')).dom({ ...definition, view: (p, h, self) => (views++, definition.view(p, h, self)) })
  const el = counted({ label: 'Set up', steps: three({ install: { content: fields } }), step: 'install', state: { status: 'pending', progress: 0, hint: 'Engine 0 MB' }, labels, onContinue() {}, onCancel() {} })
  document.body.append(el)
  await tick()
  const bar = one(el, 'ui-wizard-bar'), fill = bar.firstChild, task = one(el, 'ui-wizard-task'), box = fields.parentNode
  const made = env.count.created, inserted = env.count.inserted, listeners = env.count.listeners, before = views
  const writes = { fields: 0, box: 0 }
  for (const [name, node] of [['fields', fields], ['box', box]]) for (const method of ['setAttribute', 'removeAttribute', 'insertBefore']) {
    const real = node[method]
    node[method] = function (...args) { writes[name]++; return real.apply(this, args) }
  }
  assert.equal(bar.getAttribute('role'), 'progressbar')
  assert.equal(bar.getAttribute('aria-labelledby'), one(el, 'ui-wizard-heading').id)
  for (let i = 1; i <= 20; i++) {
    el.update({ state: { status: 'pending', progress: i * 5, hint: `Engine ${i * 9} MB` } })
    el.update({ state: { status: 'pending', progress: i * 5, hint: `Engine ${i * 9} MB of 180 MB` } })
    await tick()
    assert.equal(fill.css.get('--ui-wizard-value'), i * 5 + '%')
    assert.equal(bar.getAttribute('aria-valuenow'), String(i * 5))
    assert.equal(task.textContent, `Engine ${i * 9} MB of 180 MB`)
  }
  assert.equal(views - before, 20, 'several updates in one task give one run of the view')
  assert.deepEqual(writes, { fields: 0, box: 0 }, 'the content of the step and its box are not written to')
  assert.equal(env.count.created, made, 'no element is made')
  assert.equal(env.count.inserted, inserted, 'no node is inserted or moved')
  assert.equal(env.count.listeners, listeners)
  assert.ok(bar.firstChild === fill && fields.parentNode === box)
  el.update({ state: { status: 'pending', progress: 250 } })
  await tick()
  assert.equal(fill.css.get('--ui-wizard-value'), '100%', 'a value is kept between 0 and 100')
  el.update({ state: { status: 'pending', progress: null } })
  await tick()
  assert.equal(bar.getAttribute('data-unknown'), '')
  assert.equal(bar.getAttribute('aria-valuenow'), null, 'an unknown length has no value')
  el.update({ state: { status: 'done' } })
  await tick()
  assert.ok(bar.getAttribute('hidden') != null && task.getAttribute('hidden') != null && task.textContent === '', 'done looks like idle')
  el.dispose()
})

test('focus moves to the heading of a new step and never stays on a hidden button', async () => {
  page()
  const el = wizard({ label: 'Set up', steps: three(), step: 'check', labels, onContinue() {}, onBack() {}, onCancel() {} })
  document.body.append(el)
  await tick()
  const heading = one(el, 'ui-wizard-heading')
  assert.equal(heading.getAttribute('tabindex'), '-1')
  assert.notEqual(document.activeElement, heading, 'mounting takes no focus')
  part(el, 'continue').focus()
  el.update({ state: { status: 'pending' } })
  await tick()
  assert.equal(document.activeElement, part(el, 'continue'), 'a locked button keeps focus')
  el.update({ step: 'install' })
  await tick()
  assert.equal(document.activeElement, heading, 'a new step puts focus on its heading')
  assert.equal(heading.textContent, 'Installing')
  part(el, 'cancel').focus()
  el.update({ state: { status: 'idle' } })
  await tick()
  assert.equal(document.activeElement, part(el, 'continue'), 'when Cancel leaves, focus goes to the main button')
  el.dispose()
})

test('a changed hint is spoken at once, then at most once in four seconds, and no timer is left', async t => {
  page()
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e6 })
  const turn = async () => { for (let i = 0; i < 4; i++) await Promise.resolve() }
  const el = wizard({ label: 'Set up', steps: three(), step: 'install', labels, onContinue() {} })
  document.body.append(el)
  const live = all(el, 'ui-wizard-spoken').find(node => node.getAttribute('role') === 'status'), task = one(el, 'ui-wizard-task')
  const hint = text => el.update({ state: { status: 'pending', progress: 5, hint: text } })
  hint('Downloading the engine')
  await turn()
  assert.equal(live.textContent, 'Downloading the engine', 'the first hint is spoken at once')
  hint('Unpacking')
  await turn()
  t.mock.timers.tick(1000)
  hint('Checking the signature')
  await turn()
  assert.equal(task.textContent, 'Checking the signature', 'the visible hint changes at once')
  assert.equal(live.textContent, 'Downloading the engine', 'speech waits')
  t.mock.timers.tick(2999)
  await turn()
  assert.equal(live.textContent, 'Downloading the engine')
  t.mock.timers.tick(1)
  await turn()
  assert.equal(live.textContent, 'Checking the signature', 'after four seconds the newest hint is spoken, and the one between is not')
  hint('Starting')
  await turn()
  el.update({ state: { status: 'idle' } })
  await turn()
  assert.equal(live.textContent, '', 'nothing is left to speak when the work ends')
  hint('Again')
  await turn()
  hint('And again')
  await turn()
  el.dispose()
  t.mock.timers.tick(10000)
  await turn()
  assert.notEqual(live.textContent, 'And again', 'dispose stops the timer')

  const other = wizard({ label: 'Set up', steps: three(), step: 'install', labels, onContinue() {} }), said = all(other, 'ui-wizard-spoken').find(node => node.getAttribute('role') === 'status')
  other.update({ state: { status: 'pending', hint: 'First' } })
  await turn()
  t.mock.method(Date, 'now', () => 0)
  other.update({ state: { status: 'pending', hint: 'Second' } })
  await turn()
  t.mock.timers.tick(4000)
  await turn()
  assert.equal(said.textContent, 'Second', 'a clock that is set back does not silence the hints')
  other.dispose()
})

test('React: the wizard renders on the server and matches the DOM form', { skip: deps ? false : 'React 19 not found: set UI_DEPS to a node_modules folder with react and react-dom' }, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-wizard-'))
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json')), React = need('react'), { renderToStaticMarkup, renderToString } = need('react-dom/server')
    const shell = await import(pathToFileURL(join(temp, 'lib/react-shell.js')))
    const plain = text => text.replace(/(id|aria-labelledby|aria-describedby)="[^"]*-(heading|invalid)"/g, '$1="$2"')
      // What only the script of a living mark sets: the wait before it shows, and the pose of its drawings.
      .replace(/ data-wait="[^"]*"/g, '').replace(/(<svg[^>]*?) style="[^"]*"/g, '$1')
      // The page of this test writes style names as the script gave them; a browser and the server write them with hyphens.
      .replace(/ style="stroke-?linecap[^"]*"/gi, '')
    const cases = {
      idle: { label: 'Set up', steps: three({ check: { skipLabel: 'Not now', hint: 'Seven parts.' } }), step: 'check', labels, onContinue() {}, onBack() {}, onSkip() {}, onCancel() {}, onClose() {} },
      pending: { label: 'Set up', steps: three(), step: 'install', state: { status: 'pending', progress: 42.5, hint: 'Engine' }, labels, onContinue() {}, onBack() {}, onCancel() {} },
      unknown: { label: 'Set up', steps: three({ install: { background: true } }), step: 'install', state: { status: 'pending' }, labels, onContinue() {} },
      error: { label: 'Set up', steps: three({ ready: { invalid: 'Choose a model first.', status: 'skipped' }, check: { status: 'skipped' } }), step: 'install', state: { status: 'error', message: 'The download stopped.' }, labels, onContinue() {}, onClose() {} },
    }
    for (const [name, options] of Object.entries(cases)) {
      delete globalThis.document
      const server = renderToStaticMarkup(React.createElement(shell.Wizard, options))
      page()
      assert.equal(plain(server), plain(wizard(options).outerHTML), name + ': the React form and the DOM form give the same markup')
    }
    delete globalThis.document
    const strict = renderToString(React.createElement(React.StrictMode, null, React.createElement(shell.Wizard, { ...cases.pending, id: 'setup', className: 'mine' })))
    assert.match(strict, /^<section id="setup" class="ui-wizard mine" role="group" aria-label="Set up" data-status="pending"><ol class="ui-wizard-steps" role="list">/)
    assert.match(strict, /role="progressbar" aria-labelledby="[^"]+" aria-valuemin="0" aria-valuemax="100" aria-valuenow="43"><span style="--ui-wizard-value:42.5%">/)
    assert.equal((strict.match(/class="ui-wizard-content"/g) ?? []).length, 1, 'the server renders the current step only')
  } finally {
    rmSync(temp, { recursive: true, force: true })
    delete globalThis.document
  }
})

test('the wizard entries exist and import nothing but the core', () => {
  const pkg = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.exports['./wizard'], { types: './wizard.d.ts', default: './wizard.js' })
  assert.equal(pkg.exports['./wizard.css'], './wizard.css')
  const read = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
  assert.deepEqual([...read('wizard.js').matchAll(/from\s+["']([^"']+)["']/g)].map(match => match[1]), ['./core.js', './spinner.js'], 'the core, and the one waiting mark')
  assert.match(read('react-shell.js'), /export const Wizard = (\/\* @__PURE__ \*\/ )?react\(wizard, React\)/)
  const css = read('wizard.css'), rule = selector => css.slice(css.indexOf('\n' + selector + ' {')).split('}')[0]
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgb\(/i, 'colours come from tokens')
  // Layout is checked in the browsers, on the page named in ui-shell.md. These are the rules that long text, 320 px and right to left rest on.
  assert.match(rule('.ui-wizard-page'), /grid-template: [^;]+ \/ minmax\(0, 1fr\);/, 'the page never gets wider than the wizard')
  assert.match(rule('.ui-wizard-actions'), /flex-wrap: wrap;/, 'buttons that do not fit go to the next line')
  assert.match(rule('.ui-wizard-step'), /position: relative;/, 'spoken text stays inside a list that scrolls')
  assert.match(rule('.ui-wizard-status'), /position: relative;/)
  assert.match(css, /:dir\(rtl\) \{ --ui-wizard-way: -1 \}/)
  assert.ok([...css.matchAll(/translateX\([^;]+/g)].every(([move]) => move.includes('--ui-wizard-way')), 'every movement of the bar follows the direction of the text')
})
