import test from 'node:test'
import assert from 'node:assert/strict'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { sampleSources } from './ui/agent-field-example.js'
import { agentComposer, attachmentChip, factsLine, factRow, meterRow, sourceButton, usagePanel, usageRing } from './ui/lib/agent-field.js'
import { choices, selection } from './ui/lib/agent-choices.js'
import { usage } from './ui/lib/agent-usage.js'
import { fit } from './ui/lib/agent-overlays.js'

const sources = () => sampleSources().map(s => s.id === 'atlas' ? { ...s, id: 'codex', name: 'Codex', provider: 'OpenAI' }
  : s.id === 'studio' ? { ...s, id: 'claude', name: 'Claude Code', provider: 'Anthropic' } : s)
const options = () => ({ sources: sources(), chosen: 'codex', value: '', onInput() {}, onSend() {}, onAdd() {}, onChange() {} })
const fact = (el, key) => el.querySelector('[data-fact="' + key + '"]')
const children = el => el.children.flatMap(child => [child, ...children(child)])
const key = (el, name, attrs = {}) => el.dispatchEvent({ type: 'keydown', currentTarget: el, key: name, preventDefault() {}, ...attrs })

// Only the selectors used by the field. Layout comes from the explicit width fixtures below.
function mount() {
  const t = tinyDom()
  globalThis.document = t.document
  const proto = Object.getPrototypeOf(document.body)
  proto.querySelectorAll = function (selector) {
    const names = { '[data-fit-row]': 'data-fit-row', '[data-leave]': 'data-leave', '[data-remove]': 'data-remove' }
    if (selector === 'button[data-fact][hidden]') return children(this).filter(x => x.hidden && x.hasAttribute('data-fact'))
    assert.ok(names[selector], selector)
    return children(this).filter(x => x.hasAttribute(names[selector]))
  }
  const query = proto.querySelector
  proto.querySelector = function (selector) {
    return selector === 'textarea' ? children(this).find(x => x.localName === selector) : query.call(this, selector)
  }
  return t
}

test('one shared reading gives the source, individual facts and ordered groups, without changing the host', async () => {
  const t = mount(), p = options(), copy = structuredClone(p.sources)
  const el = agentComposer(p)
  document.body.append(el)
  assert.equal(t.observers.size, 1)
  assert.equal(fact(el, 'source').textContent, 'Codex (OpenAI)')
  assert.equal(fact(el, 'usage').textContent, 'Week 41 %')
  assert.deepEqual(children(el).map(x => x.dataset.fact).filter(Boolean),
    ['add', 'source', 'model', 'effort', 'context', 'permissions', 'abilities', 'plan', 'usage'])
  const groups = choices(p, 'source').items
  assert.deepEqual(groups.map(g => g.label), [undefined, 'This Mac', 'Hub', 'API connections', 'Agents on this Mac'])
  assert.deepEqual(groups.at(-1).items.map(x => x.label), ['Codex (OpenAI)', 'Claude Code (Anthropic)'])
  assert.equal(groups.at(-1).items[0].trailing.label, 'Model and effort of Codex')
  const field = el.querySelector('textarea')
  el.update({ chosen: 'mac' })
  await t.tick()
  assert.equal(field, el.querySelector('textarea'))
  assert.equal(fact(el, 'effort'), null)
  assert.equal(fact(el, 'speed').textContent, '42 tokens/s')
  assert.equal(fact(el, 'memory').textContent, '18.2 GB')
  assert.equal(fact(el, 'context'), null)
  assert.match(fact(el, 'usage').textContent, /^Context 14.2k of 131k/)
  assert.deepEqual(p.sources, copy)
  el.dispose()
  assert.equal(t.observers.size, 0)
})

test('source, model, effort, permission and add callbacks emit only host changes', () => {
  const log = [], p = { ...options(), onChange: delta => log.push(delta), onAdd: kind => log.push(kind) }
  const source = choices(p, 'source')
  source.actions.get(source.items[1].items[1].id)()
  const model = choices(p, 'model')
  assert.match(model.items[0].items[0].hint, /astra-01/)
  assert.ok(!model.actions.has('astra'))
  model.actions.get('mini')()
  choices(p, 'effort').actions.get('high')()
  choices(p, 'permissions').actions.get('project')()
  choices(p, 'add').actions.get('image')()
  assert.deepEqual(log, [{ source: 'mac', model: 'small' }, { model: 'mini' }, { effort: 'high' }, { permissions: 'project' }, 'image'])
  assert.equal(selection(p).effective.model, 'astra')
})

test('all unavailable states explain the source and never offer selection', () => {
  mount()
  const log = [], p = { ...options(), onAction: (...args) => log.push(args) }
  for (const state of ['signed_out', 'missing', 'too_old', 'limit', 'offline', 'off', 'unknown']) {
    p.sources[1].state = state
    const menu = choices(p, 'source'), item = menu.items[4].items[0]
    assert.equal(item.disabled, true)
    assert.ok(item.detail)
    assert.equal(menu.actions.has(item.id), false)
    if (item.trailing) menu.actions.get(item.trailing.id)()
    const line = factsLine(p)
    assert.equal(!!fact(line, 'model'), state === 'limit')
    line.dispose()
  }
  assert.deepEqual(log, [['sign_in', 'codex'], ['setup', 'codex'], ['setup', 'codex']])
})

test('Auto previews and committed choices are supplied by the host. A queued change keeps the running reading', () => {
  mount()
  const p = { ...options(), chosen: 'auto' }
  const answering = { source: 'codex', model: 'astra', effort: 'medium' }
  assert.equal(factsLine(p).textContent, 'Auto chooses when you send')
  for (const mode of ['would', 'chose']) {
    const b = sourceButton({ ...p, auto: { ...answering, mode } })
    assert.equal(b.textContent, 'Auto · ' + (mode === 'would' ? 'would choose' : 'chose') + ' Codex (OpenAI)')
    b.dispose()
  }
  const next = { source: 'claude', model: 'opus', effort: 'max' }
  const queued = { ...p, chosen: 'codex', answering: Object.freeze(answering), next }
  const field = agentComposer(queued)
  assert.equal(fact(field, 'source').textContent, 'Claude Code (Anthropic)')
  assert.equal(fact(field, 'model').textContent, 'Opus 5.6')
  assert.equal(fact(field, 'effort').textContent, 'Max')
  assert.match(field.textContent, /Counts from the next message/)
  for (const key of ['source', 'model', 'effort', 'permissions', 'add'])
    assert.equal(choices(queued, key).items.at(-1).label, 'Counts from the next message')
  assert.equal(answering.model, 'astra')
})

test('levels, marks and accessible meter values use reported data, including zero and overage', () => {
  mount()
  for (const [value, label] of [[0, ''], [79.9, ''], [80, 'near limit'], [94.9, 'near limit'], [95, 'almost used'], [100, 'limit reached'], [102, 'limit reached']]) {
    const s = { ...sources()[2], limits: [{ id: 'one', name: 'Window', used_percent: value }, { id: 'two', name: 'Other', used_percent: 0 }] }
    const ring = fact(usageRing({ source: s }), 'usage'), row = meterRow({ label: 'Window', value })
    assert.equal(ring.getAttribute('data-level'), label || null)
    assert.ok(ring.getAttribute('aria-label').includes(value + ' %' + (label ? ' · ' + label : '')))
    assert.equal(row.querySelector('[role="meter"]').getAttribute('aria-valuenow'), String(Math.min(100, value)))
    assert.ok(row.textContent.includes(label))
    assert.equal(usage(s).title, 'Window')
  }
  const api = sources()[5]
  api.limits.push({ id: 'account', name: 'Account', used_percent: 76 })
  assert.equal(usage(api).title, 'Your limit')
  assert.equal(usagePanel({ source: api }).outerHTML.match(/role="meter"/g).length, 3)
  assert.equal(usagePanel({ source: sources()[1] }).outerHTML.match(/role="meter"/g).length, 2)
  assert.match(usagePanel({ source: sources()[2] }).textContent, /Not reported by Claude Code/)
  assert.equal(factRow({ label: 'Balance', value: 0 }).textContent, 'Balance0')
  assert.equal(meterRow({ label: 'Balance', by: 'the service', value: null }).textContent, 'BalanceNot reported by the service')
  const unknown = { id: 'codex', name: 'Codex', state: 'ready', context: { used: null, size: 100 }, limits: [{ id: 'week', name: 'Week', used_percent: null }] }
  assert.doesNotMatch(usagePanel({ source: unknown }).outerHTML, /role="meter"|0 %/)
  assert.equal(usageRing({ source: unknown }).textContent, 'Not reported by Codex')
})

test('attachment warnings distinguish unsupported from unknown. Send, composition and removal stay controlled', async () => {
  const t = mount(), log = []
  const el = agentComposer({ ...options(), chosen: 'mac', attachments: [{ id: 'a', name: '<picture>', kind: 'image' }],
    onSend: text => log.push(text), onRemove: id => log.push(id) })
  const area = el.querySelector('textarea')
  area.form = el.firstChild
  assert.match(el.outerHTML, /&lt;picture&gt;.*not read by Qwen4 27B/)
  key(area, 'Enter', { isComposing: true })
  key(area, 'Enter', { shiftKey: true })
  key(area, 'Enter')
  key(area, 'Backspace')
  assert.equal(document.activeElement.getAttribute('aria-label'), 'Remove <picture>')
  key(document.activeElement, 'Delete')
  el.update({ chosen: 'claude', onStop: () => log.push('stop') })
  await t.tick()
  assert.match(el.textContent, /reading not reported/)
  key(area, 'Enter')
  el.update({ attachments: [] })
  await t.tick()
  assert.equal(document.activeElement, area)
  const single = attachmentChip({ name: 'note', kind: 'file', onRemove: () => log.push('note') })
  key(single.lastChild, 'Backspace')
  assert.deepEqual(log, ['', 'a', 'note'])
})

test('fractional widths drop whole facts in order, restore on resize and keep warning words', () => {
  const t = mount(), el = factsLine(options())
  document.body.append(el)
  globalThis.getComputedStyle = () => ({ columnGap: '4px' })
  const [model, effort, context, perm, abilities, plan, ring] = el.children
  for (const x of el.children) x.rect = { width: 40.25 }
  ring.getBoundingClientRect = () => ({ width: ring.firstChild.hidden ? 16 : 40.25 })
  const visible = () => el.children.filter(x => !x.hidden)
  for (const [width, expected] of [[305, 6], [260, 5], [216, 4], [172, 3], [128, 2], [70, 2], [320, 7]]) {
    el.rect = { width }
    t.resize([el, 28, width])
    assert.deepEqual(visible(), [model, effort, context, perm, abilities, plan].slice(0, expected - 1).concat(ring))
    assert.equal(ring.firstChild.hidden, width === 70)
  }
  const warn = usageRing({ source: { ...sources()[1], limits: [{ id: 'w', name: 'Week', used_percent: 96 }] } })
  warn.rect = { width: 60 }
  warn.firstChild.rect = { width: 70 }
  fit(warn)
  assert.ok(warn.firstChild.firstChild.firstChild.hidden)
  assert.ok(!warn.firstChild.firstChild.hidden)
  assert.match(warn.textContent, /almost used/)
})

test('the usage popover follows host readings, Escape restores the trigger and disposal removes the panel', async () => {
  const t = mount(), root = document.body
  const proto = Object.getPrototypeOf(root)
  // The tiny document has neither a top layer nor a viewport.
  document.defaultView.requestAnimationFrame = null
  globalThis.innerWidth = 800
  globalThis.innerHeight = 600
  Object.defineProperty(proto, 'id', { get() { return this.getAttribute('id') }, set(v) { this.setAttribute('id', v) } })
  proto.closest = () => root
  proto.showPopover = function () { this.open = true }
  proto.hidePopover = function () { this.open = false }
  proto.matches = function (selector) { return selector === ':popover-open' && this.open }
  const field = agentComposer(options())
  root.append(field)
  const ring = fact(field, 'usage')
  const click = () => ring.dispatchEvent({ type: 'click', currentTarget: ring })
  click()
  const panel = root.lastChild
  assert.equal(panel.getAttribute('role'), 'dialog')
  assert.equal(document.activeElement, panel)
  assert.equal(ring.getAttribute('aria-expanded'), 'true')
  assert.match(panel.textContent, /41 % used/)
  const next = sources()
  next[1].limits[0].used_percent = 95
  field.update({ sources: next })
  await t.tick()
  assert.match(panel.textContent, /95 % used · almost used/)
  key(panel, 'Escape', { stopPropagation() {} })
  assert.equal(document.activeElement, ring)
  assert.equal(ring.getAttribute('aria-expanded'), 'false')
  assert.equal(panel.isConnected, false)
  click()
  field.dispose()
  assert.equal(root.children.length, 1)
})

test('a zoomed source drops its provider and restores it without losing the accessible name', () => {
  const t = mount(), el = sourceButton(options())
  const button = fact(el, 'source'), [provider] = el.querySelectorAll('[data-leave]')
  globalThis.getComputedStyle = () => ({ width: '100px', columnGap: '4px' })
  button.getBoundingClientRect = () => ({ width: provider.hidden ? 90 : 160 })
  el.rect = { width: 150 }
  t.resize([el, 28, 100])
  assert.equal(provider.hidden, true)
  assert.equal(button.getAttribute('aria-label'), 'Source: Codex (OpenAI)')
  el.rect = { width: 180 }
  t.resize([el, 28, 120])
  assert.equal(provider.hidden, false)
})
