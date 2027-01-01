// Provider row: an agent or a provider in one row. Its icon, its name with a small tag, one more line, its state with a dot,
// one action of a fixed width and a menu. While it works, the progress stands where the state was, with one percentage.
// One definition on core.js; styles in provider-row.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const kids = content => content == null || content === false ? [] : Array.isArray(content) ? content : [content]
const percent = value => Math.round(Math.min(1, Math.max(0, value)) * 100)

function row(h, p, key) {
  const work = p.progress, action = p.action
  // One line says the state or the work, never both: the same words are not written twice.
  const state = work
    ? h('span', { key: 'w', className: 'ui-provider-work', role: 'progressbar', 'aria-label': work.label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': work.value == null ? undefined : percent(work.value) },
        h('span', { key: 'l', className: 'ui-provider-work-label' }, work.label),
        h('span', { key: 't', className: 'ui-provider-track', 'aria-hidden': 'true' }, h('span', { className: 'ui-provider-bar', style: { inlineSize: (work.value == null ? 0 : percent(work.value)) + '%' } })),
        work.value == null ? null : h('span', { key: 'n', className: 'ui-provider-percent', 'aria-hidden': 'true' }, percent(work.value) + '%'))
    : p.state ? h('span', { key: 's', className: 'ui-provider-state', 'data-tone': p.state.tone },
        h('span', { className: 'ui-provider-dot', 'aria-hidden': 'true' }), p.state.label) : null
  return h(p.item ? 'li' : 'div', { key, ref: p.item ? undefined : p.ref, id: p.id, className: cls('ui-provider-row', p), 'data-busy': work ? '' : undefined },
    h('span', { key: 'i', className: 'ui-provider-icon', 'aria-hidden': 'true' }, ...kids(p.icon)),
    h('div', { key: 'x', className: 'ui-provider-text' },
      h('div', { key: 'n', className: 'ui-provider-name' },
        h('span', { key: 't', className: 'ui-provider-title' }, p.name),
        p.tag ? h('span', { key: 'g', className: 'ui-provider-tag' }, p.tag) : null),
      p.detail ? h('div', { key: 'd', className: 'ui-provider-detail', title: typeof p.detail === 'string' ? p.detail : undefined }, p.detail) : null),
    state,
    action ? h('button', { key: 'a', type: 'button', tabIndex: 0, className: 'r-button ui-provider-action', 'data-tone': action.tone || 'outline', 'data-size': 'normal',
      'aria-label': action.name, 'aria-disabled': action.disabled ? 'true' : undefined, onClick: action.disabled ? undefined : action.onPress }, action.label) : null,
    p.menu ? h('span', { key: 'm', className: 'ui-provider-menu' }, ...kids(p.menu)) : null)
}

function rowView(p, h, self) { return row(h, { ...p, ref: rootRef(p, self) }) }
function listView(p, h, self) {
  return h('ul', { ref: rootRef(p, self), id: p.id, className: cls('ui-provider-list', p), role: 'list', 'aria-label': p.label },
    p.rows.map(item => row(h, { ...item, item: true, id: undefined }, item.id)))
}

export const rowDefinition = { view: rowView }
export const listDefinition = { view: listView, defaults: { rows: [] } }
/** The definition of the list, for `react(definition, React)`. */
export const definition = listDefinition
export const providerRow = /* @__PURE__ */ dom(rowDefinition)
export const providerList = /* @__PURE__ */ dom(listDefinition)
