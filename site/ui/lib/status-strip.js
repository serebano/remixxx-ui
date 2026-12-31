// Status strip: one line at the lower edge of a window with the state of its parts, each a button that opens
// the page behind it. One definition on core.js. Styles are in status-strip.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

const share = value => Math.min(1, Math.max(0, Number(value) || 0))

function segment(p, h, item) {
  const typed = typedOf(item), tone = item.tone || 'neutral', meter = item.fraction != null, locked = !(p.onOpen || item.onPress) || item.disabled === true
  // A bar says it all until its part runs short: then the dot comes back.
  const dot = item.dot ?? !(meter && tone === 'neutral')
  return h('button', {
    key: item.id, type: 'button', className: 'ui-strip-part', 'data-part': item.id, 'data-tone': tone, 'data-end': item.end ? '' : undefined, ...(typed ? actionData(typed.action, typed.args) : null),
    tabIndex: 0, disabled: locked, 'aria-label': item.name || item.title + ', ' + item.detail,
    onClick: event => { if (locked || event?.detail > 1) return; item.onPress?.(event); typed ? p.onOpen?.(item.id, typed) : p.onOpen?.(item.id) },
  },
  dot ? h('span', { key: 'd', className: 'ui-strip-dot', 'aria-hidden': 'true' }) : null,
  h('span', { key: 't', className: 'ui-strip-title' }, item.title),
  meter ? h('span', { key: 'm', className: 'ui-strip-meter', 'aria-hidden': 'true', style: { '--ui-strip-share': String(share(item.fraction)) } }) : null,
  h('span', { key: 'v', className: 'ui-strip-detail' }, item.detail))
}

export function view(p, h, self) {
  const parts = p.segments || [], lead = parts.filter(item => !item.end), end = parts.filter(item => item.end)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-strip', p), role: 'group', 'aria-label': p.label, onKeyDown: held },
    h('div', { key: ' lead', className: 'ui-strip-lead' }, lead.map(item => segment(p, h, item))),
    end.map(item => segment(p, h, item)))
}

export const definition = { view }
export const statusStrip = /* @__PURE__ */ dom(definition)
