// Both forms share the composer markup, the fitting engine and the controlled source snapshot.
import { composerFrame } from './grow.js'
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'
import { overlays } from './agent-overlays.js'
import { actionFor, effortOf, iconFor, pending, permissions, selection, states } from './agent-choices.js'
import { contextText, costText, destination, factView, fullName, isAgent, meterView, modelOf, ringIcon, usage, usageView } from './agent-usage.js'

const button = { type: 'button', tabIndex: 0, 'data-tone': 'ghost', 'data-component': 'Button' }
function trigger(self, key, label, leave, popup = 'menu') {
  const open = event => self.e.open(event.currentTarget, key)
  return { ...button, key, className: 'r-button ui-agent-fact', 'aria-label': label, 'aria-haspopup': popup,
    'aria-expanded': 'false', 'data-fact': key, 'data-leave': leave, onClick: open,
    onKeyDown(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        if (!event.repeat) open(event)
      }
    } }
}

function sourceView(p, h, self) {
  const { chosen, explanation } = selection(p)
  const text = chosen ? fullName(chosen) : 'Choose source'
  return h('div', { ref: self.root, id: p.id, className: cls('ui-agent-source', p), 'data-fit-row': '' },
    h('button', { ...trigger(self, 'source', 'Source: ' + text + (explanation ? ' · ' + explanation : '')), className: 'r-button' },
      chosen && glyph(h, iconFor(p, chosen), 16),
      h('span', null, chosen?.name || text,
        chosen && destination(chosen) && h('span', { 'data-leave': 8 }, destination(chosen)),
        explanation && h('span', { 'data-leave': 4 }, ' · ' + explanation)),
      glyph(h, 'chevronDown', 16)))
}

function ring(p, h, self) {
  const r = usage(p.source)
  return h('button', { ...trigger(self, 'usage', r.label + '. Show usage', undefined, 'dialog'),
    'data-summary': r.tip, 'data-level': r.level || undefined },
    h('span', { 'data-leave': r.level ? undefined : 7 },
      r.title && h('span', { 'data-leave': r.level ? 9 : undefined }, r.title + ' '), r.words), ringIcon(h, r))
}

function ringView(p, h, self) {
  return h('div', { ref: self.root, id: p.id, className: cls('ui-agent-facts', p), 'data-fit-row': '' }, ring(p, h, self))
}

function extras(s) {
  const facts = [], r = s.run, cost = costText(s.spend), reset = s.state === 'limit' && usage(s).reset
  if (reset || s.plan) facts.push(['plan', reset ? 'resets ' + reset : 'Plan ' + s.plan])
  if (r?.speed != null) facts.push(['speed', r.speed + ' tokens/s'])
  if (r?.loaded === false) facts.push(['memory', 'Not loaded'])
  else if (r?.memory_used != null) facts.push(['memory', r.memory_used + ' GB'])
  if (r?.busy != null && r.places != null) facts.push(['load', r.busy + ' of ' + r.places + ' busy'])
  if (r?.waiting != null) facts.push(['queue', r.waiting + ' waiting'])
  if (cost) facts.push(['cost', cost + ' this chat'])
  return facts
}

function factsView(p, h, self) {
  const s = selection(p).effective
  const wrap = (...children) => h('div', { ref: self.root, id: p.id, className: cls('ui-agent-facts', p),
    'data-fit-row': '', role: 'group', 'aria-label': 'About the model', 'aria-description': p.next ? pending : undefined }, ...children)
  if (s?.id === 'auto') return wrap(h('span', null, 'Auto chooses when you send'))
  if (!s || !['ready', 'limit'].includes(s.state)) {
    const action = s && actionFor(s)
    return wrap(h('span', { role: 'status', title: s?.message, 'aria-description': s?.message }, glyph(h, 'alert', 16), states[s?.state] || states.unknown),
      action && p.onAction && h('button', { ...button, className: 'r-button ui-agent-fact', onClick: event => {
        self.e.replacing(event.currentTarget)
        p.onAction(action === 'Sign in' ? 'sign_in' : 'setup', s.id)
      } }, action))
  }
  const m = modelOf(s), model = m?.name || s.model || 'Model', effort = effortOf(s)
  const ctx = contextText(s), perm = permissions[s.permissions?.value]?.[0]
  const info = (key, label, leave) => h('button', trigger(self, key, label, leave, 'dialog'), label)
  const down = () => glyph(h, 'chevronDown', 16)
  return wrap(
    h('button', trigger(self, 'model', 'Model: ' + model), h('b', null, model), down()),
    m?.efforts?.length ? h('button', trigger(self, 'effort', 'Effort: ' + (effort?.name || 'Not reported'), 6), effort?.name || 'Effort', down()) : null,
    ctx && !['mac', 'hub'].includes(s.id) && info('context', ctx, 5),
    s.permissions && h('button', trigger(self, 'permissions', 'Permissions: ' + (perm || 'Not reported'), 3), perm || 'Permissions'),
    info('abilities', 'Abilities', 2),
    ...extras(s).map(([key, label]) => info(key, label, 1)),
    p.next && h('span', { role: 'status', 'data-leave': 7 }, pending),
    ring({ source: s }, h, self))
}

function chipView(p, h, self) {
  function remove(event) {
    if (event.detail > 1 || event.repeat) return
    self?.e?.removing(event.currentTarget)
    p.onRemove?.()
  }
  return h('span', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-chip', p) },
    glyph(h, p.kind === 'image' ? 'image' : 'file', 16),
    h('span', null, p.name, p.warning && h('span', { role: 'status' }, ' · ' + p.warning)),
    p.onRemove && h('button', { ...button, className: 'r-button r-only', 'aria-label': 'Remove ' + p.name, 'data-remove': '',
      onClick: remove, onKeyDown(event) {
        if (event.key === 'Backspace' || event.key === 'Delete') { event.preventDefault(); remove(event) }
      } }, glyph(h, 'close', 16)))
}

function composerView(p, h, self) {
  const { chosen, effective } = selection(p), model = effective && modelOf(effective)
  const rows = p.attachments || [], stop = !!p.onStop, ready = p.canSend !== false && (!!p.value.trim() || !!rows.length)
  const child = { root: undefined, e: self.e }
  const options = { ...p, id: undefined, className: undefined }
  const make = (tag, className, ...children) => h(tag, tag === 'form' ? {
    className, 'data-component': 'Composer',
    onSubmit(event) { event.preventDefault(); send() },
  } : { className }, ...children)
  function send() {
    if (!stop && ready) p.onSend(p.value.trim())
  }
  function key(event) {
    if ((event.nativeEvent || event).isComposing || event.keyCode === 229 || event.defaultPrevented) return
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (!event.repeat) send()
    }
    if (event.key === 'Backspace' && !p.value && rows.length && p.onRemove && !event.repeat && !event.metaKey && !event.altKey && !event.ctrlKey) {
      event.preventDefault()
      event.currentTarget.form.querySelectorAll('[data-remove]')[rows.length - 1].focus()
    }
  }
  return h('div', { ref: self.root, id: p.id, className: cls('ui-agent-field', p), 'data-component': 'AgentComposer' },
    composerFrame(make,
      h('div', { className: 'ui-agent-attachments' }, rows.map(a => {
        const can = model?.abilities?.[a.kind === 'image' ? 'pictures' : 'files']
        const warning = a.warning ?? (can === false ? 'not read by ' + model.name : can == null ? 'reading not reported' : null)
        return h('span', { key: a.id }, chipView({ ...a, id: undefined, warning, onRemove: p.onRemove && (() => p.onRemove(a.id)) }, h, child))
      })),
      h('textarea', { rows: 1, tabIndex: 0, value: p.value, 'aria-label': p.label || 'Message',
        placeholder: p.placeholder || (chosen && isAgent(chosen) ? 'Message ' + chosen.name : 'Message your model'),
        onChange: event => p.onInput(event.currentTarget.value), onKeyDown: key }),
      p.onAdd && h('button', { ...trigger(self, 'add', 'Add files or pictures'), className: 'r-button r-only' }, glyph(h, 'plus', 16)),
      sourceView(options, h, child),
      h('button', { ...button, className: 'r-button r-only', 'data-tone': 'solid', 'aria-label': stop ? 'Stop' : 'Send',
        disabled: !stop && !ready, onClick: event => {
          if (event.detail > 1) return
          event.currentTarget.form.querySelector('textarea').focus()
          if (stop) p.onStop()
          else send()
        } }, glyph(h, stop ? 'stop' : 'arrowUp', 16))),
    factsView(options, h, child))
}

export const sourceDefinition = { view: sourceView, make: overlays }
export const factsDefinition = { view: factsView, make: overlays }
export const ringDefinition = { view: ringView, make: overlays }
export const panelDefinition = { view: usageView }
export const meterDefinition = { view: meterView }
export const factDefinition = { view: factView }
export const chipDefinition = { view: chipView }
export const definition = { view: composerView, make: overlays }

export const sourceButton = /* @__PURE__ */ dom(sourceDefinition)
export const factsLine = /* @__PURE__ */ dom(factsDefinition)
export const usageRing = /* @__PURE__ */ dom(ringDefinition)
export const usagePanel = /* @__PURE__ */ dom(panelDefinition)
export const meterRow = /* @__PURE__ */ dom(meterDefinition)
export const factRow = /* @__PURE__ */ dom(factDefinition)
export const attachmentChip = /* @__PURE__ */ dom(chipDefinition)
export const agentComposer = /* @__PURE__ */ dom(definition)
