// Metric tiles: a few figures of a page, one of them chosen: the graph under them shows it. One definition on
// core.js. Styles are in metric-tiles.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

const TINTS = new Set(['ram', 'gpu', 'cpu', 'orange'])

function view(p, h, self) {
  const items = p.items || []
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-metrics', p), role: 'group', 'aria-label': p.label, onKeyDown: held },
    h('div', { className: 'ui-metrics-grid' }, items.map(item => {
      const typed = typedOf(item), on = item.id === p.selected, named = TINTS.has(item.tint || 'ram')
      return h('button', {
        key: item.id, type: 'button', className: 'ui-metric', 'data-metric': item.id, 'data-tint': named ? item.tint || 'ram' : undefined, style: named ? undefined : { '--ui-metric-tint': item.tint },
        ...(typed ? actionData(typed.action, typed.args) : null), tabIndex: 0, 'aria-pressed': on ? 'true' : 'false', 'aria-keyshortcuts': item.keys,
        onClick: event => { if (!(event?.detail > 1)) typed ? p.onSelect?.(item.id, typed) : p.onSelect?.(item.id) },
      },
      h('span', { key: 't', className: 'ui-metric-title' }, h('span', { className: 'ui-metric-dot', 'aria-hidden': 'true' }), item.title),
      h('span', { key: 'v', className: 'ui-metric-value' }, item.value),
      item.note ? h('span', { key: 'n', className: 'ui-metric-note' }, item.note) : null)
    })))
}

export const definition = { view }
export const metricTiles = /* @__PURE__ */ dom(definition)
