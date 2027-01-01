import test from 'node:test'
import assert from 'node:assert/strict'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { screenTests } from './ui-checks/canvas-screen.mjs'
import { routingCanvas } from './ui/lib/routing-canvas.js'
import { scenario, scenarios } from './ui/routing-samples.js'
import { sampleHost } from './ui/routing-host.js'
import { widths } from './ui/lib/routing-geometry.js'

const state = {
  cards: Object.fromEntries(Object.keys(widths).map(id => [id, { label: id }])),
  kinds: [{ id: 'code', label: '<Code>', to: 'a' }], difficulty: [{ id: 'hard', label: 'Hard', to: null }],
  thresholds: [{ type: 'threshold', id: 'cut', label: 'From', min: 5, max: 95, value: 70 }],
  rules: [], criteria: [{ id: 'one', label: 'First', enabled: true }, { id: 'two', label: 'Second', enabled: false }],
  groups: [{ label: 'Group', destinations: [{ id: 'a', label: 'Local' },
    { id: 'b', label: 'Remote', permission: { allowed: false, warning: 'Leaves here' } }] }],
  fallback: ['a', 'b'], presets: [{ id: 'p', label: 'Preset P', ready: true }], preset: 'p', counts: 'Test',
  defaultPreset: 'p', projects: [{ id: 'garden', label: 'Garden', preset: null }], project: 'garden',
  samples: [{ id: 'sample', label: 'Sample', text: 'Hello' }], whatIf: [], draft: 'Trial', picture: false,
}

function mount(t, width = 1440) {
  const env = tinyDom(), doc = env.document, old = globalThis.document
  globalThis.document = doc
  const proto = Object.getPrototypeOf(doc.body)
  const matches = (el, selector) => selector.split(', ').some(s => {
    if (s.startsWith('.')) return el.getAttribute('class')?.split(' ').includes(s.slice(1))
    if (s.startsWith('[')) {
      const [, key, value] = s.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/)
      return value == null ? el.hasAttribute(key) : el.getAttribute(key) === value
    }
    return s === el.localName
  })
  proto.closest = function(s) { return matches(this, s) ? this : this.parentNode?.closest(s) }
  proto.querySelectorAll = function(s) { return this.children.flatMap(el => [...(matches(el, s) ? [el] : []), ...el.querySelectorAll(s)]) }
  proto.querySelector = function(s) { return this.querySelectorAll(s)[0] || null }
  doc.removeEventListener = proto.removeEventListener = function(name, fn) {
    const list = this.listeners.get(name)
    list.splice(list.indexOf(fn), 1)
  }
  proto.setPointerCapture = () => {}
  let reads = 0
  for (const [name, size] of Object.entries({ clientWidth: width, clientHeight: 760, offsetTop: 60, offsetWidth: 236, offsetHeight: 184 })) {
    Object.defineProperty(proto, name, { get() { reads++; return size } })
  }
  const changes = []
  const root = routingCanvas({ label: 'Routes', state, onChange: change => changes.push(change) })
  doc.body.append(root)
  env.resize([root, 760, width])
  const fire = async (el, type = 'click', fields = {}) => {
    assert.ok(el)
    el.dispatchEvent({ type, preventDefault() {}, stopPropagation() {}, ...fields })
    await Promise.resolve()
  }
  const get = s => root.querySelector(s)
  t.after(() => { root.dispose(); globalThis.document = old })
  return { ...env, root, get, changes, fire, part: id => get('[data-part="' + id + '"]'),
    named: label => get('[aria-label="' + label + '"]') }
}

screenTests('routing', mount)

test('line, permission and fallback are independent requests and Escape returns focus', async t => {
  const { root, changes, fire, get, part, named, document } = mount(t)
  assert.match(root.outerHTML, /&lt;Code&gt;/)
  assert.equal(root.querySelectorAll('[data-box]').length, 9)
  assert.ok(get('.hc-link').getAttribute('d'))
  await fire(part('line/code'))
  await fire(get('.panel').querySelector('[aria-label="Remote · Off"]'))
  assert.deepEqual(changes, [{ type: 'set-line', id: 'code', to: 'b' }])
  assert.equal(document.activeElement, part('line/code'))
  await fire(part('b'))
  assert.match(get('.panel').textContent, /Leaves here/)
  await fire(named('Allow in Auto · Remote'))
  assert.deepEqual(changes.at(-1), { type: 'toggle', target: 'permission', id: 'b', value: true })
  assert.equal(named('Allow in Auto · Remote').getAttribute('aria-checked'), 'false')
  await fire(get('.panel'), 'keydown', { key: 'Escape' })
  assert.equal(document.activeElement, part('b'))
  await fire(part('code'))
  await fire(named('Use a separate order'))
  assert.deepEqual(changes.at(-1), { type: 'fallback', kind: 'code', order: ['a', 'b'] })
})

test('keyboard, range and drag edits work in the single column', async t => {
  const { root, changes, fire, get, part, document } = mount(t, 640)
  await Promise.resolve()
  assert.equal(get('[data-edge]'), null)
  assert.equal(root.querySelectorAll('[role="listitem"]').length, 9)
  await fire(part('one'), 'keydown', { key: 'ArrowDown', altKey: true })
  assert.deepEqual(changes.pop(), { type: 'move-criterion', id: 'one', index: 1 })
  document.elementFromPoint = () => part('fallback/b')
  const grip = get('[data-row="fallback/a"]').querySelector('.grip')
  await fire(grip, 'pointerdown', { button: 0, pointerId: 4 })
  await fire(grip, 'pointerup', { pointerId: 4 })
  assert.deepEqual(changes.pop(), { type: 'fallback', kind: null, order: ['b', 'a'] })
  await fire(part('hard'))
  get('[type="range"]').value = '82'
  await fire(get('[type="range"]'), 'input')
  assert.deepEqual(changes.pop(), { type: 'threshold', id: 'cut', value: 82 })
})

test('preset dialogs, project, rules, samples, trial and disposal', async t => {
  const { root, changes, fire, part, get, named, observers } = mount(t)
  await fire(part('preset'))
  await fire(named('Preset P'))
  await fire(named('Use · Garden'))
  assert.deepEqual(changes.pop(), { type: 'preset', action: 'use', project: 'garden', id: 'p' })
  await fire(part('more'))
  await fire(named('Save as…'))
  get('.inp').value = 'New'
  await fire(get('.inp'), 'keydown', { key: 'Enter' })
  assert.deepEqual(changes.pop(), { type: 'preset', action: 'saveAs', id: 'p', name: 'New' })
  await fire(part('addRule'))
  await fire(get('.panel').querySelector('.primary'))
  assert.deepEqual(changes.pop(), { type: 'rule', action: 'add', kind: 'code', difficulty: null, to: 'a' })
  await fire(named('Sample'))
  await fire(named('Try'))
  assert.deepEqual(changes, [{ type: 'try', text: 'Hello', sample: 'sample' }, { type: 'try', text: 'Trial' }])
  root.dispose()
  await fire(named('Try'))
  assert.equal(changes.length, 2)
  assert.equal(observers.size, 0)
})

test('all picture snapshots and every inspector render through the controlled entry', async t => {
  const { root, get } = mount(t)
  assert.equal(Object.keys(scenarios).length, 15)
  for (const key of Object.keys(scenarios)) {
    const options = scenario(key)
    root.update(options)
    await Promise.resolve()
    assert.equal(root.querySelectorAll('[data-box]').length, 9, key)
    if (options.selected) assert.ok(get('.panel'), key)
    for (const path of root.querySelectorAll('.hc-link')) assert.doesNotMatch(path.getAttribute('d'), /NaN|undefined/)
    if (key !== 'fallback') continue
    for (const el of root.querySelectorAll('[data-part]')) {
      if (el.getAttribute('role') === 'switch') {
        assert.ok(el.getAttribute('aria-label'))
        assert.match(el.getAttribute('aria-checked'), /^(true|false)$/)
        continue
      }
      assert.equal(el.getAttribute('aria-haspopup'), 'dialog')
      root.update({ selected: el.dataset.part })
      await Promise.resolve()
      assert.ok(get('.panel'), el.dataset.part)
    }
  }
  assert.match(root.textContent, /Not allowed yet/)
})

test('gallery snapshots include both projects, both fallbacks, two steps, blocked and exhausted routes', () => {
  const steps = key => scenario(key, 'Codex').state.trial.steps
  assert.equal(steps('hard')[0].answer, 'Codex answers')
  assert.equal(steps('garden')[0].winner, 'atlas')
  assert.equal(steps('harbour')[0].winner, 'studio')
  assert.equal(steps('fallback')[0].winner, 'claude')
  assert.deepEqual(steps('two').map(x => x.winner), ['aster', 'claude'])
  assert.equal(steps('mid')[0].attempts.length, 3)
  assert.equal(steps('blocked')[0].attempts[0].outcome, 'blocked')
  assert.equal(steps('none')[0].winner, null)
})

test('sample host keeps grants out of presets, undo and redo', () => {
  const update = sampleHost(scenario('start').state)
  const allowed = s => s.groups[2].destinations[0].permission.allowed
  assert.equal(allowed(update({ type: 'preset', action: 'open', id: 'example' })), false)
  update({ type: 'set-line', id: 'web', to: 'qwen4' })
  update({ type: 'toggle', target: 'permission', id: 'atlas', value: true })
  const undo = update({ type: 'undo' })
  assert.equal(allowed(undo), true)
  assert.equal(undo.kinds[2].to, 'claude')
  assert.equal(update({ type: 'redo' }).kinds[2].to, 'qwen4')
  update({ type: 'preset', action: 'saveAs', id: 'example', name: 'Edited' })
  update({ type: 'toggle', target: 'permission', id: 'atlas', value: false })
  assert.equal(allowed(update({ type: 'preset', action: 'revert', id: 'copy-1' })), false)
})

test('a proposed gated line requires explicit acceptance, cancellation requests no grant', async t => {
  const { root, get, named, fire, changes } = mount(t)
  const options = scenario('connect')
  root.update({ state: options.state, onSelect: selected => root.update({ selected }) })
  await Promise.resolve()
  const open = () => root.update({ selected: 'allowLine' })
  open()
  await Promise.resolve()
  assert.match(get('.panel').textContent, /leave this Mac/)
  assert.ok(get('[data-edge="pending"]'))
  await fire(named('Not now'))
  assert.deepEqual(changes, [])
  assert.equal(get('.panel'), null)
  open()
  await Promise.resolve()
  await fire(named('Allow'))
  assert.deepEqual(changes, [{ type: 'confirm-line', id: 'web', to: 'claude' }])
  assert.equal(options.state.groups[2].destinations[1].permission.allowed, false)
})

test('a port drag emits one assignment, cancellation and visibility changes discard drafts', async t => {
  const { root, document, get, fire, part, changes } = mount(t)
  document.elementFromPoint = () => part('b')
  const drag = (event, el = root) => fire(el, 'pointer' + event, { button: 0, pointerId: 1, clientX: 100, clientY: 110 })
  root.rect = { top: 0, left: 0, width: 1440, height: 760 }
  const port = get('[data-port="code"]')
  await drag('down', port)
  await drag('move')
  assert.ok(get('.rubber'))
  await drag('cancel')
  assert.equal(get('.rubber'), null)
  await drag('down', port)
  root.update({ visible: false })
  await Promise.resolve()
  await drag('up')
  assert.equal(get('.rubber'), null)
  assert.deepEqual(changes, [])
  root.update({ visible: true })
  await Promise.resolve()
  await drag('down', port)
  await drag('up')
  assert.deepEqual(changes, [{ type: 'set-line', id: 'code', to: 'b' }])
})

test('steps with no extra marks still show the host reason on the destination', async t => {
  const { root, part } = mount(t)
  root.update({ state: { ...state, trial: { id: 'run', status: 'Stopped', steps: [{
    line: 'code', title: 'Example', answer: 'No one', winner: null, attempts: [
      { destination: 'a', outcome: 'blocked', reason: 'Project limit reached' },
    ],
  }] } } })
  await Promise.resolve()
  assert.match(part('a').textContent, /Project limit reached/)
})

test('trial footer emphasizes the answers and explains every skip in order', async t => {
  const { root, get } = mount(t)
  for (const [key, status, answer] of [
    ['hard', 'Codex answers · hard code. Nothing was sent.', 'Codex answers'],
    ['fallback', 'Codex skipped: 95 % of week used. Claude Code answers · Codex could not. Nothing was sent.', 'Claude Code answers'],
    ['mid', 'Codex skipped: 95 % of week used; Claude Code skipped: signed out. Qwen4 27B answers · Codex could not. Nothing was sent.', 'Qwen4 27B answers'],
  ]) {
    root.update(scenario(key, 'Codex'))
    await Promise.resolve()
    assert.equal(get('.said').textContent, status)
    assert.equal(get('.said').querySelector('b').textContent, answer)
  }
  root.update(scenario('two'))
  await Promise.resolve()
  assert.equal(get('.said').querySelectorAll('b').length, 2)
})

test('permission waits beside the destination without disturbing a trial or manual zoom', async t => {
  const { root, get, fire, part, document } = mount(t)
  const { state } = scenario('blocked')
  state.pendingLine = scenario('connect').state.pendingLine
  root.update({ state, onSelect: selected => root.update({ selected }) })
  await Promise.resolve()
  root.rect = { left: 10, top: 20, width: 1440, height: 760 }
  part('line/web').rect = { left: 540, top: 320, width: 80, height: 22 }
  get('[data-row="claude"]').rect = { left: 970, top: 400, right: 1230, bottom: 430 }
  await fire(get('[data-tool="in"]'))
  const before = get('.hc-world').style.transform
  root.update({ selected: 'allowLine' })
  await Promise.resolve()
  assert.equal(get('.hc-world').style.transform, before)
  assert.equal(get('.panel').style.left, '716px')
  assert.equal(get('.panel').style.top, '372px')
  assert.equal(get('[data-edge="pending"]').querySelector('.hc-link').dataset.t, 'plan')
  assert.ok(get('[data-box="answer"]').textContent.includes('answers'))
  await fire(get('.panel'), 'keydown', { key: 'Escape' })
  assert.equal(document.activeElement, part('line/web'))
  assert.equal(get('.hc-world').style.transform, before)
})

test('Preset drops below the trigger and offers both saves with the project count', async t => {
  const { root, get, part, fire, changes, document } = mount(t)
  const snapshot = scenario('saveAs', 'Codex')
  assert.equal(snapshot.selected, 'preset')
  root.update({ state: snapshot.state })
  await Promise.resolve()
  part('preset').rect = { left: 17, bottom: 45, top: 17 }
  await fire(get('[data-tool="out"]'))
  const transform = get('.hc-world').style.transform
  await fire(part('preset'))
  const pop = get('.panel')
  assert.equal(pop.style.left, '17px')
  assert.equal(pop.style.top, '51px')
  assert.match(pop.textContent, /Yours.*Workshop.*changed.*Ready sets.*SaveTakes effect in 1 project.*Save as…/)
  assert.equal(get('.hc-world').style.transform, transform)
  await fire(pop.querySelector('[aria-label="Save as…"]'))
  assert.ok(get('.inp'))
  assert.equal(get('.hc-world').style.transform, transform)
  await fire(get('.panel'), 'keydown', { key: 'Escape' })
  assert.equal(document.activeElement, part('preset'))
  await fire(part('preset'))
  await fire(get('.panel').querySelector('[aria-label="Save · Takes effect in 1 project"]'))
  assert.deepEqual(changes, [{ type: 'preset', action: 'save', id: 'workshop' }])
  for (const id of ['counts', 'more', 'project', 'line/web', 'help']) {
    await fire(part(id))
    assert.equal(get('.hc-world').style.transform, transform, id)
  }
})

test('preview traces proposed lines, marks the fallback order and keeps live grants', async t => {
  const { root, get, part, changes } = mount(t)
  const options = scenario('preview', 'Codex')
  const before = structuredClone(options.state)
  root.update(options)
  await Promise.resolve()
  for (const id of ['in/web', 'out/claude', 'in/hard-code', 'out/atlas']) {
    assert.equal(get('[data-edge="' + id + '"]')?.querySelector('.hc-link').dataset.t, 'plan', id)
  }
  assert.deepEqual(root.querySelectorAll('[data-plan]').map(el => el.dataset.row),
    ['web', 'hard-code', 'fallback/claude', 'fallback/qwen4', 'fallback/studio'])
  for (const id of ['atlas', 'claude']) assert.match(part(id).getAttribute('aria-label'), /Not allowed yet/)
  assert.match(get('.panel').textContent, /Claude Code and Codex: not allowed yet on this Mac.*Until you allow it, the path goes to the next in order\.CountsNow: not in use\./)
  assert.match(get('.said').textContent, /Qwen4 27B answers · code/)
  assert.deepEqual(options.state, before)
  root.update({ selected: null })
  await Promise.resolve()
  assert.equal(part('hard-code'), null)
  assert.equal(get('[data-edge="out/atlas"]'), null)
  assert.equal(part('line/web').textContent, 'Qwen4 27B')
  assert.deepEqual(changes, [])
  const update = sampleHost(options.state)
  const allowed = update({ type: 'toggle', target: 'permission', id: 'claude', value: true })
  root.update({ ...options, state: allowed })
  await Promise.resolve()
  assert.doesNotMatch(part('claude').getAttribute('aria-label'), /Not allowed yet/)
  assert.match(get('.leave').textContent, /^Codex: not allowed yet/)
})

test('the list marks each arrow on a trial path even without optional card marks', async t => {
  const { root, get } = mount(t, 640)
  const options = scenario('narrow')
  delete options.state.trial.marks
  root.update(options)
  await Promise.resolve()
  for (const id of ['reading', 'kinds', 'criteria', 'destinations', 'answer', 'fallback']) {
    assert.ok(get('[data-box="' + id + '"]').hasAttribute('data-path'), id)
  }
  root.update(scenario('hard'))
  await Promise.resolve()
  assert.equal(get('[data-box="fallback"]').hasAttribute('data-path'), false)
})

test('opening a line menu keeps the view that revealed its focused button', async t => {
  const { get, part, fire } = mount(t)
  await fire(get('[data-tool="in"]'))
  const trigger = part('line/code')
  trigger.rect = { left: 120, top: 100, width: 80, height: 22 }
  trigger.focus()
  const revealed = get('.hc-world').style.transform
  await fire(trigger)
  assert.equal(get('.hc-world').style.transform, revealed)
})
