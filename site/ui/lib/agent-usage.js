// Formatting only. In particular, never infer an account window, a price or a model capability.
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

// The four built-in routes have fixed places. Program identities and providers belong to the host.
export const isAgent = s => !['auto', 'mac', 'hub', 'api'].includes(s.id)
export function destination(s) {
  if (isAgent(s)) return s.provider ? ' (' + s.provider + ')' : ''
  const place = s.id === 'hub' ? s.run?.mac : s.provider
  return place ? ' · ' + place : ''
}
export const fullName = s => s.name + destination(s)
export const join = (...parts) => parts.filter(x => x != null && x !== '').join(' · ')
export const modelOf = s => s.models?.find(m => m.id === s.model)
export const compact = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1000 ? +(n / 1000).toFixed(n >= 1e5 ? 0 : 1) + 'k' : String(n)
const reported = n => Number.isFinite(n) && n >= 0
// Only derived percentages are rounded. Do not cross a warning threshold by rounding.
function ratio(n, total) {
  if (!reported(n) || !reported(total) || !total) return null
  const value = n / total * 100, rounded = Math.round(value)
  return level(rounded) === level(value) ? rounded : Math.floor(value)
}
const percent = n => n + ' %'
export const level = n => n >= 100 ? 'limit reached' : n >= 95 ? 'almost used' : n >= 80 ? 'near limit' : ''
const missing = by => by ? 'Not reported by ' + by : 'Not reported'
const by = s => s.id === 'api' && s.provider || s.name
export const contextText = s => {
  const c = s.context
  return ratio(c?.used, c?.size) == null ? null : 'Context ' + compact(c.used) + ' of ' + compact(c.size)
}
export function usage(s) {
  const limits = (s.limits || []).filter(l => reported(l.used_percent))
  const own = s.id === 'api' && limits.find(l => l.id === 'own')
  const top = own || limits.reduce((a, l) => !a || a.used_percent < l.used_percent ? l : a, null)
  const context = contextText(s)
  const value = top ? top.used_percent : ratio(s.context?.used, s.context?.size)
  const title = top ? own ? 'Your limit' : top.name : context && context + ' ·'
  const words = value == null ? missing(by(s)) : join(percent(value), level(value))
  const label = title ? title + ' ' + words : words
  const tip = join(...limits.map(l => join(l.name + ' ' + percent(l.used_percent), level(l.used_percent), l.resets_at && 'resets ' + l.resets_at)),
    context, s.plan, !limits.length && !context ? label : null)
  return { value, title, words, label, tip, level: level(value), reset: top?.resets_at }
}

export function factView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-row', p) },
    h('span', null, p.label), h('span', null, p.value ?? missing(p.by)))
}

export function meterView(p, h, self) {
  const { label, value, detail, reset } = p
  if (!reported(value)) return factView({ ...p, value: null }, h, self)
  const sign = p.capacity ? '' : level(value), text = join(detail, percent(value) + ' used', sign, reset && 'resets ' + reset)
  const size = Math.min(100, value)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-meter', p), 'data-level': sign || undefined },
    h('div', null, h('span', null, label), h('span', null, sign && glyph(h, 'alert', 16), text)),
    h('div', { role: 'meter', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': size, 'aria-valuetext': text },
      h('i', { style: { width: size + '%' } })))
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

export const costText = spend => reported(spend?.cost) ? [spend.cost.toFixed(2), spend.currency, spend.estimate ? 'estimated' : null].filter(Boolean).join(' ') : null
export function usageRows(h, s, part = 'all') {
  const all = part === 'all', result = []
  const add = (key, view, props) => result.push(h('div', { key }, view({ by: by(s), ...props }, h)))
  const row = (label, value) => add(label, factView, { label, value })
  const pair = (label, a, b, unit, format = String, capacity = false) => {
    const value = ratio(a, b)
    if (value != null) add(label, meterView, { label, value, capacity, detail: format(a) + ' of ' + format(b) + ' ' + unit })
    else row(label, reported(a) ? format(a) + ' ' + unit : null)
  }
  if (all || part === 'plan') {
    for (const l of s.limits || []) add('limit:' + l.id, meterView, { label: l.name, value: l.used_percent, reset: l.resets_at })
    if (isAgent(s) || s.plan != null || s.credits != null) {
      if (isAgent(s) && !s.limits?.length) row('Account limits')
      row('Plan', s.plan)
      if (s.credits != null) row('Credits', s.credits)
    }
  }
  if ((all || part === 'cost') && (s.id === 'api' || s.spend)) {
    const t = s.spend
    row('Tokens in', t?.tokens_in)
    row('Tokens out', t?.tokens_out)
    row('This conversation', costText(t))
    if (s.id === 'api' && !s.limits?.some(l => l.id !== 'own')) row('Account limit')
  }
  const r = s.run || {}
  if ((all || part === 'load' || part === 'queue') && (s.id === 'hub' || r.busy != null || r.waiting != null)) {
    row('Answers from', r.mac)
    pair('Load of that Mac', r.busy, r.places, 'places busy', String, true)
    row('Queue', r.waiting == null ? null : r.waiting ? r.waiting + ' waiting' : 'Nobody waiting')
  }
  if ((all || part === 'memory') && (s.id === 'mac' || r.loaded != null || r.memory_used != null)) {
    pair('Memory of this Mac', r.memory_used, r.memory_total, 'GB', String, true)
    row('State', r.loaded == null ? null : r.loaded ? 'Loaded' : 'Not loaded')
  }
  if ((all || part === 'speed') && (s.id === 'mac' || s.id === 'hub' || s.run)) {
    row('Speed', reported(r.speed) ? r.speed + ' tokens/s' : null)
    row('Quantization', r.quantization)
  }
  if (all || part === 'context') {
    pair('Context of this conversation', s.context?.used, s.context?.size, 'tokens', compact)
    if (part === 'context' && reported(s.context?.size)) row('Size', s.context.size.toLocaleString('en-US') + ' tokens')
  }
  if (part === 'abilities') {
    const m = modelOf(s)
    for (const key of ['pictures', 'files', 'tools', 'thinking', 'web']) {
      const value = m?.abilities?.[key]
      row(key[0].toUpperCase() + key.slice(1), value == null ? null : value ? 'Yes' : 'No')
    }
    if (reported(m?.context)) row('Context size', compact(m.context) + ' tokens')
  }
  if (all && s.read_at) row('Last reported', s.read_at)
  return result
}

export function usageView(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-agent-usage', p) },
    h('div', { className: 'ui-agent-heading' }, 'Usage', h('span', null, fullName(p.source))),
    usageRows(h, p.source), p.note && h('div', { className: 'ui-agent-note' }, p.note))
}
