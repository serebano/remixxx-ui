// Fact list: rows of label and value, with an optional small button. One definition on core.js.
import { dom } from './core.js'
import { actionButton, held } from './action-bar.js'
import { cls, rootRef } from './spinner.js'

function view(p, h, self) {
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-facts', p), 'data-columns': p.columns ? '' : undefined, style: p.columns ? { '--ui-fact-label': p.columns + 'px' } : undefined, onKeyDown: held },
    h('dl', { className: 'ui-facts-list', 'aria-label': p.label }, p.facts.map(fact => h('div', { key: fact.id, className: 'ui-fact' },
      h('dt', { className: 'ui-fact-label' }, fact.label),
      h('dd', { key: 'v', className: 'ui-fact-value' }, fact.value),
      fact.action ? h('dd', { key: 'a', className: 'ui-fact-action' }, actionButton(h, fact.action, (...pressed) => p.onAction?.(fact.id, ...pressed), { size: 'small' })) : null))))
}

export const definition = { view }
export const factList = /* @__PURE__ */ dom(definition)
