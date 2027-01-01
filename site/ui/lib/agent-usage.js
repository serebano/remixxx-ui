import { text } from './agent-labels.js'
// Formatting only. In particular, never infer an account window, a price or a model capability.
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

// The four built-in routes have fixed places. Program identities and providers belong to the host.
export const kindOf = s => s.kind ?? (['auto', 'mac', 'hub', 'api'].includes(s.id) ? s.id : 'agent')
export const isAgent = s => kindOf(s) === 'agent'
export function destination(s) {
  if (isAgent(s)) return s.provider ? ' (' + s.provider + ')' : ''
  const place = kindOf(s) === 'hub' ? s.run?.mac : s.provider
  return place ? ' · ' + place : ''
}
export const fullName = s => s.name + destination(s)
export const join = (...parts) => parts.filter(x => x != null && x !== '').join(' · ')
export const modelOf = s => s.models?.find(m => m.id === s.model)
export const compact = (n, p) => n >= 999500 ? +(n / 1e6).toFixed(1) + text(p, 'million') : n >= 1000 ? +(n / 1000).toFixed(n >= 1e5 ? 0 : 1) + text(p, 'thousand') : String(n)
const reported = n => Number.isFinite(n) && n >= 0
// Only derived percentages are rounded. Do not cross a warning threshold by rounding.
function ratio(n, total) {
  if (!reported(n) || !reported(total) || !total) return null
  const value = n / total * 100, rounded = Math.round(value)
  return level(rounded) === level(value) ? rounded : Math.floor(value)
}
const percent = (n, p) => text(p, 'percent', n)
const warning = (p, sign) => sign && text(p, {
  'limit reached': 'limitReached', 'almost used': 'almostUsed', 'near limit': 'nearLimit',
}[sign])
export const level = n => n >= 100 ? 'limit reached' : n >= 95 ? 'almost used' : n >= 80 ? 'near limit' : ''
const missing = (by, p) => by ? text(p, 'notReportedBy', by) : text(p, 'notReported')
const by = s => kindOf(s) === 'api' && s.provider || s.name
export const contextText = (s, p) => {
  const c = s.context
  return ratio(c?.used, c?.size) == null ? null : text(p, 'contextOf', compact(c.used, p), compact(c.size, p))
}
// Configured windows may differ from the usable size reported for this conversation.
export function contextReading(s, p) {
  const { used, size } = s.context || {}
  const ids = new Set()
  const options = (s.contexts || []).filter(o => {
    if (!o.id || !o.name || ids.has(o.id) || !(o.tokens === null || Number.isSafeInteger(o.tokens) && o.tokens > 0)) return false
    ids.add(o.id)
    return true
  })
  const current = options.find(o => o.id === (s.context_choice ?? s.default_context))
  const selectable = options.length > 1
  const value = ratio(used, size)
  const percentUsed = value == null ? null : Math.min(100, value)
  const detail = value == null ? join(reported(used) ? null : text(p, 'unknownUsed'),
    reported(size) && size ? null : text(p, 'unknownSize'))
    : text(p, 'quantity', used.toLocaleString('en-US'), size.toLocaleString('en-US'), text(p, 'tokenUnit'))
  const words = value == null ? text(p, 'unknownPercent') : percent(percentUsed, p)
  const tip = join(text(p, 'context'), selectable ? current?.name : null, value == null ? null : words, detail)
  return { options, current, selectable, value: percentUsed, detail, words, tip }
}

export function usage(s, p) {
  const limits = (s.limits || []).filter(l => reported(l.used_percent))
  const own = kindOf(s) === 'api' && limits.find(l => l.id === 'own')
  const top = own || limits.reduce((a, l) => !a || a.used_percent < l.used_percent ? l : a, null)
  const context = contextText(s, p)
  const value = top?.used_percent ?? null
  const title = top ? own ? text(p, 'yourLimit') : top.name : null
  const words = value == null ? missing(by(s), p) : join(percent(value, p), warning(p, level(value)))
  const label = title ? title + ' ' + words : words
  const tip = join(...limits.map(l => join(l.name + ' ' + percent(l.used_percent, p), warning(p, level(l.used_percent)), l.resets_at && text(p, 'resets', l.resets_at))),
    context, s.plan, !limits.length ? label : null)
  return { value, title, words, label, tip, warning: warning(p, level(value)), level: level(value), reset: top?.resets_at }
}

export function factView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-row', p) },
    h('span', null, p.label), h('span', null, p.value ?? missing(p.by, p)))
}

export function meterTrack(h, size, attrs) {
  return h('span', { className: 'ui-agent-bar', ...attrs },
    h('i', { style: { width: size + '%' } }))
}

export function meterView(p, h, self) {
  const { label, value, detail, reset } = p
  if (!reported(value)) return factView({ ...p, value: null }, h, self)
  const sign = p.capacity ? '' : level(value), description = join(detail, text(p, 'used', percent(value, p)), warning(p, sign), reset && text(p, 'resets', reset))
  const size = Math.min(100, value)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-meter', p), 'data-level': sign || undefined },
    h('div', null, h('span', null, label), h('span', null, sign && glyph(h, 'alert', 16), p.detailOnly ? detail : description)),
    meterTrack(h, size, { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': size, 'aria-valuetext': description }))
}

export function ringIcon(h, r) {
  if (r.value == null) return glyph(h, 'info', 16)
  if (r.value >= 100) return glyph(h, 'circleAlert', 16)
  const circle = { cx: 8, cy: 8, r: 6 }
  return h('svg', { 'aria-hidden': 'true', viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 2 },
    h('circle', { ...circle, className: 'ui-agent-track' }),
    h('circle', { ...circle, transform: 'rotate(-90 8 8)', style: { strokeDasharray: (r.value ? Math.max(3, r.value) : 0) * 0.377 + ' 37.7' } }),
    r.level && h('path', { d: 'M8 5.7v2.5M8 10.5v.01', style: { strokeLinecap: 'round', strokeWidth: 1.5 } }))
}

export const costText = (spend, p) => reported(spend?.cost) ? [spend.cost.toFixed(2), spend.currency, spend.estimate ? text(p, 'estimated') : null].filter(Boolean).join(' ') : null
export function usageRows(h, s, part = 'all', p = {}) {
  const all = part === 'all', result = []
  const add = (key, view, props) => result.push(h('div', { key }, view({ labels: p.labels, by: by(s), ...props }, h)))
  const row = (label, value) => add(result.length, factView, { label, value })
  const pair = (label, a, b, unit, format = String, capacity = false) => {
    const value = ratio(a, b)
    if (value != null) add(result.length, meterView, { label, value, capacity, detail: text(p, 'quantity', format(a), format(b), unit) })
    else row(label, reported(a) ? format(a) + ' ' + unit : null)
  }
  if (all || part === 'plan') {
    for (const l of s.limits || []) add('limit:' + l.id, meterView, { label: l.name, value: l.used_percent, reset: l.resets_at })
    if (isAgent(s) || s.plan != null || s.credits != null) {
      if (isAgent(s) && !s.limits?.length) row(text(p, 'accountLimits'))
      row(text(p, 'plan'), s.plan)
      if (s.credits != null) row(text(p, 'credits'), s.credits)
    }
  }
  if ((all || part === 'cost') && (kindOf(s) === 'api' || s.spend)) {
    const t = s.spend
    row(text(p, 'tokensIn'), t?.tokens_in)
    row(text(p, 'tokensOut'), t?.tokens_out)
    row(text(p, 'thisConversation'), costText(t, p))
    if (kindOf(s) === 'api' && !s.limits?.some(l => l.id !== 'own')) row(text(p, 'accountLimit'))
  }
  const r = s.run || {}
  if ((all || part === 'load' || part === 'queue') && (kindOf(s) === 'hub' || r.busy != null || r.waiting != null)) {
    row(text(p, 'answersFrom'), r.mac)
    pair(text(p, 'loadOfThatMac'), r.busy, r.places, text(p, 'placesBusy'), String, true)
    row(text(p, 'queue'), r.waiting == null ? null : r.waiting ? text(p, 'waiting', r.waiting) : text(p, 'nobodyWaiting'))
  }
  if ((all || part === 'memory') && (kindOf(s) === 'mac' || r.loaded != null || r.memory_used != null)) {
    pair(text(p, 'memoryOfThisMac'), r.memory_used, r.memory_total, text(p, 'gigabytes'), String, true)
    row(text(p, 'state'), r.loaded == null ? null : r.loaded ? text(p, 'loaded') : text(p, 'notLoaded'))
  }
  if ((all || part === 'speed') && (kindOf(s) === 'mac' || kindOf(s) === 'hub' || s.run)) {
    row(text(p, 'speed'), reported(r.speed) ? text(p, 'tokensPerSecond', r.speed) : null)
    row(text(p, 'quantization'), r.quantization)
  }
  if (all || part === 'context') {
    pair(text(p, 'contextOfThisConversation'), s.context?.used, s.context?.size, text(p, 'tokenUnit'), n => compact(n, p))
    if (part === 'context' && reported(s.context?.size)) row(text(p, 'size'), text(p, 'tokens', s.context.size.toLocaleString('en-US')))
  }
  if (part === 'abilities') {
    const m = modelOf(s)
    for (const key of ['pictures', 'files', 'tools', 'thinking', 'web']) {
      const value = m?.abilities?.[key]
      row(text(p, key), value == null ? null : value ? text(p, 'yes') : text(p, 'no'))
    }
    if (reported(m?.context)) row(text(p, 'contextSize'), text(p, 'tokens', compact(m.context, p)))
  }
  if (all && s.read_at) row(text(p, 'lastReported'), s.read_at)
  return result
}

export function usageView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-usage', p) },
    h('div', { className: 'ui-agent-heading' }, text(p, 'usage'), h('span', null, fullName(p.source))),
    usageRows(h, p.source, 'all', p), p.note && h('div', { className: 'ui-agent-note' }, p.note))
}
