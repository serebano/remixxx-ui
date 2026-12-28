// Card grid: pictures with a name to choose from, such as templates or models. One definition on core.js.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

function view(p, h, self) {
  // In a frame the word on its kind is a part of the button: the whole card is pressed.
  const framed = p.look === 'frame', note = item => item.note != null && h('span', { key: 'n', className: 'ui-card-note' }, item.note)
  return h('ul', { ref: rootRef(p, self), id: p.id, className: cls('ui-cards', p), 'data-look': p.look, role: 'list', 'aria-label': p.label, style: p.min || p.max ? { ...(p.min && { '--ui-card-min': p.min + 'px' }), ...(p.max && { '--ui-card-max': p.max + 'px' }) } : undefined },
    p.items.map(item => h('li', { key: item.id, className: 'ui-card' },
      h('button', { key: 'b', type: 'button', className: 'ui-card-main', tabIndex: 0, disabled: item.disabled || undefined, 'aria-current': item.current ? 'true' : undefined, onClick: () => p.onSelect(item.id) },
        h('span', { className: 'ui-card-picture', 'aria-hidden': 'true' }, item.picture),
        h('span', { className: 'ui-card-label' }, item.label), framed && note(item)),
      !framed && note(item),
      item.actions != null && h('span', { key: 'a', className: 'ui-card-actions' }, item.actions))))
}

export const definition = { view, defaults: { items: [] } }
export const cardGrid = /* @__PURE__ */ dom(definition)
