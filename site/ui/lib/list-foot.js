// The foot of a list: how much of it is shown, and the button for more. One definition on core.js.
import { dom } from './core.js'
import { actionButton, held } from './action-bar.js'
import { cls, rootRef } from './spinner.js'

export function view(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-list-foot', p), onKeyDown: held },
    h('span', { key: 't', className: 'ui-list-foot-text', role: p.quiet ? undefined : 'status' }, p.text),
    (p.actions || []).map(a => actionButton(h, a, p.onAction, { size: 'small' })))
}

export const definition = { view }
export const listFoot = /* @__PURE__ */ dom(definition)
