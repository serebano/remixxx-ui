// Capacity cards: what each of several things holds and how much of it is in use. One bar shows the share of each in the
// whole; under it each has a card with its name, its reading, its own bar and a few facts. A card can be pressed to open
// the thing. One definition on core.js. Nothing moves: the bars are drawn once for each set of numbers. Styles are in
// capacity-cards.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

// The colours of the series of a chart, in turn.
const COLORS = ['var(--color-chart-1, var(--rx-link))', 'var(--color-chart-4, var(--rx-warn))', 'var(--color-chart-3, var(--rx-ok))',
  'var(--color-chart-2, var(--rx-muted))', 'var(--color-chart-5, var(--rx-danger))', 'var(--rx-action)']
const plain = n => n.toLocaleString('en-US', { maximumFractionDigits: 0 })
const part = (value, whole) => whole > 0 ? Math.max(0, Math.min(100, 100 * value / whole)) : 0

function view(p, h, self) {
  const items = p.items || [], unit = p.unit ?? 'GB', say = p.format || plain
  const whole = items.reduce((sum, item) => sum + (item.total > 0 ? item.total : 0), 0)
  const color = (item, i) => item.color || COLORS[i % COLORS.length]
  const reading = item => say(item.used) + ' / ' + say(item.total) + (unit ? ' ' + unit : '')
  const card = (item, i) => {
    const body = [
      h('span', { key: 'h', className: 'ui-capacity-head' },
        h('span', { key: 'd', className: 'ui-capacity-dot', style: { background: color(item, i) } }),
        h('span', { key: 't', className: 'ui-capacity-title' }, item.title),
        h('span', { key: 'r', className: 'ui-capacity-reading' }, reading(item))),
      // The reading beside the name says the numbers; the bar only shows them.
      h('span', { key: 'm', className: 'ui-capacity-meter', 'aria-hidden': 'true' },
        h('span', { style: { inlineSize: part(item.used, item.total) + '%', background: color(item, i) } })),
      item.facts?.length || item.alert ? h('span', { key: 'f', className: 'ui-capacity-facts' },
        (item.facts || []).map((fact, n) => h('span', { key: n }, fact)),
        item.alert ? h('span', { key: 'a', className: 'ui-capacity-alert' }, item.alert) : null) : null,
    ]
    return h('li', { key: item.id }, p.onOpen
      ? h('button', { type: 'button', className: 'ui-capacity-card', tabIndex: 0, 'data-id': item.id, 'aria-label': item.openLabel, onClick: () => p.onOpen(item.id) }, body)
      : h('div', { className: 'ui-capacity-card', 'data-id': item.id }, body))
  }
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-capacity', p), role: 'group', 'aria-label': p.label },
    items.length > 1 || p.whole === true ? h('div', {
      key: 'w', className: 'ui-capacity-whole', role: 'img',
      'aria-label': items.map(item => item.title + ': ' + say(item.total) + (unit ? ' ' + unit : '')).join(', '),
    }, items.map((item, i) => h('span', { key: item.id, title: item.title + ': ' + say(item.total) + (unit ? ' ' + unit : ''), style: { inlineSize: part(item.total, whole) + '%', background: color(item, i) } }))) : null,
    h('ul', { key: 'l', className: 'ui-capacity-list' }, items.map(card)))
}

export const definition = { view }
export const capacityCards = /* @__PURE__ */ dom(definition)
