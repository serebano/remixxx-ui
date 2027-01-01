// Machine panel: what the app does and this Mac, as in the panel under the icon of the menu bar and in a small
// monitor. A card for the thing that needs a look, with one button; then the meters, each with the part of the app
// solid and the part of other apps lighter, their legend, and lines of plain words. One definition on core.js.
// Nothing here moves. Styles are in machine-panel.css; the sizes and shares of the bars are tokens.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const share = value => Math.min(1, Math.max(0, Number(value) || 0))

function card(h, c, p) {
  const details = [].concat(c.detail ?? []).filter(Boolean)
  return h('div', { key: ' card', className: 'ui-panel-card', 'data-tone': c.tone || undefined, role: 'group', 'aria-label': c.title },
    h('strong', { key: 't', className: 'ui-panel-card-title' }, c.title),
    c.progress == null ? null : h('span', { key: 'p', className: 'ui-panel-bar', 'data-size': 'small', role: 'progressbar', 'aria-label': c.title,
      'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(share(c.progress) * 100)), style: { '--ui-panel-own': String(share(c.progress)), '--ui-panel-used': String(share(c.progress)) } }),
    details.length ? h('span', { key: 'd', className: 'ui-panel-card-detail' }, details.join('\n')) : null,
    c.action ? h('button', { key: 'a', type: 'button', className: 'ui-panel-button', disabled: c.disabled === true, onClick: () => p.onAction?.() }, c.action) : null)
}

function meter(h, m) {
  // Without a split everything in use is drawn solid.
  const used = share(m.fraction), own = m.own == null ? used : Math.min(share(m.own), used)
  return h('div', { key: m.id, className: 'ui-panel-meter', 'data-tint': m.tint || 'ram', role: 'img', 'aria-label': m.name || m.label + ', ' + m.reading, title: m.title },
    h('span', { key: 'l', className: 'ui-panel-meter-label', 'aria-hidden': 'true' }, m.label),
    h('span', { key: 'b', className: 'ui-panel-bar', 'aria-hidden': 'true', style: { '--ui-panel-own': String(own), '--ui-panel-used': String(used) } }),
    h('span', { key: 'r', className: 'ui-panel-reading', 'aria-hidden': 'true' }, m.reading))
}

export function view(p, h, self) {
  const meters = p.meters || [], legend = p.legend === undefined ? ['Remixxx', 'Other apps'] : p.legend, lines = p.lines || []
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-panel', p), role: 'group', 'aria-label': p.label },
    p.card ? card(h, p.card, p) : null,
    meters.length && p.title ? h('div', { key: ' title', className: 'ui-panel-title', role: 'heading', 'aria-level': '3' }, p.title) : null,
    meters.map(m => meter(h, m)),
    meters.length && legend ? h('div', { key: ' legend', className: 'ui-panel-legend', 'aria-hidden': 'true' },
      h('span', { key: 'o', className: 'ui-panel-key' }, legend[0]),
      h('span', { key: 'x', className: 'ui-panel-key', 'data-other': '' }, legend[1])) : null,
    p.note ? h('div', { key: ' note', className: 'ui-panel-note', title: p.note }, p.note) : null,
    lines.map(line => h('div', { key: 'line ' + line.id, className: 'ui-panel-line', 'data-tone': line.tone || undefined, title: line.title },
      h('span', { key: 's', className: 'ui-panel-line-start' }, line.start),
      line.end ? h('span', { key: 'e', className: 'ui-panel-line-end' }, line.end) : null)))
}

export const definition = { view }
export const machinePanel = /* @__PURE__ */ dom(definition)
