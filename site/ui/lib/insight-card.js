// Insight card: one finding of a page on a dark picture card, with a single button. One definition on core.js.
// Styles are in insight-card.css.
import { dom } from './core.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

function view(p, h, self) {
  const a = p.action, typed = a && typedOf(a), Title = 'h' + (p.level || 3)
  return h('section', { ref: rootRef(p, self), id: p.id, className: cls('ui-insight', p), 'aria-label': p.label },
    p.art ? h('img', { key: 'a', className: 'ui-insight-art', src: p.art, alt: '', 'aria-hidden': 'true', draggable: 'false' }) : null,
    h('div', { key: 's', className: 'ui-insight-shade', 'aria-hidden': 'true' }),
    h('div', { key: 'c', className: 'ui-insight-body' },
      p.kicker ? h('p', { key: 'k', className: 'ui-insight-kicker' }, p.kicker) : null,
      h(Title, { key: 'h', className: 'ui-insight-headline' }, p.headline),
      p.caption ? h('p', { key: 'p', className: 'ui-insight-caption' }, p.caption) : null,
      a ? h('button', { key: 'b', type: 'button', className: 'ui-insight-action', tabIndex: 0, 'aria-label': a.name, ...(typed ? actionData(typed.action, typed.args) : null),
        onClick: event => { if (!(event?.detail > 1)) typed ? a.onPress?.(typed) : a.onPress?.() } }, a.label) : null))
}

export const definition = { view }
export const insightCard = /* @__PURE__ */ dom(definition)
