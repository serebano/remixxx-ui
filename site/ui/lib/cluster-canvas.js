import { dom } from './core.js'
import { icon, stage, toolButton, viewTools, wire } from './canvas-base.js'
import { engine } from './cluster-engine.js'

const words = value => value == null || value === '' ? 'not known' : String(value)
const flag = yes => yes ? '' : undefined
const defaultKeys = 'Drag or scroll to pan. Pinch or use Control or Command with scroll to zoom. Use arrows between nodes, Alt and arrows to move a node, Enter for details and Escape to close. Plus and minus zoom, 0 fits. F toggles full screen.'

function view(p, h, self) {
  const keys = p.labels?.keys ?? defaultKeys
  const e = self.e, nodes = p.nodes || [], byId = new Map(nodes.map(n => [n.id, n]))
  const list = e.list, selected = p.selected === undefined ? e.selected : p.selected
  const dialog = self.id + '-details'
  let active
  function pick(item, className, label, attrs, ...children) {
    const on = item.id === selected
    if (on) active = item
    return h('button', { key: item.id, type: 'button', className, 'data-part': item.id, 'data-on': flag(on),
      'aria-haspopup': 'dialog', 'aria-expanded': String(on), 'aria-controls': on ? dialog : undefined,
      'aria-label': label, title: label, onClick: event => e.choose(on ? null : item.id, event), ...attrs }, ...children)
  }
  function action(a, id = null, size = 14) {
    const disabled = !!a.disabled || !p.onAction
    return h('button', { key: a.id, type: 'button', 'data-action': a.id, disabled, title: a.reason || a.label,
      'aria-label': a.label, 'aria-description': a.reason, className: a.main ? 'hc-main' : a.danger ? 'hc-danger' : undefined,
      onClick: () => { if (!disabled && e.live) self.props.onAction?.(a.id, id) } }, icon(h, a.icon, size), a.label)
  }
  const tool = toolButton(h)
  function chip(item, secondary) {
    if (!item) return null
    const text = [words(item.label), item.value === undefined ? '' : words(item.value)].filter(Boolean).join(' · ')
    return pick(item, 'hc-status' + (secondary ? ' hc-secondary' : ''), text, { 'data-tone': item.tone || 'off' },
      secondary ? icon(h, item.icon) : h('i'), h('b', null, words(item.label)), item.value !== undefined && h('span', null, words(item.value)))
  }
  function panel(item) {
    const d = item.details || {}, aside = item === p.status || item === p.secondary || item === p.help
    return h('div', { key: 'details', id: dialog, role: 'dialog', 'aria-labelledby': dialog + '-title', tabIndex: -1,
      className: aside ? 'hc-panel' : 'hc-pop', 'data-side': item === p.help ? 'end' : aside ? 'start' : undefined },
      h('header', null, h('h2', { id: dialog + '-title' }, words(d.title ?? item.label)),
        h('button', { type: 'button', className: 'hc-x', 'aria-label': 'Close', onClick: () => e.choose(null) }, icon(h, 'close', 14))),
      d.text && h('p', null, d.text),
      !!d.facts?.length && h('dl', null, d.facts.map(([key, value, tone]) => [
        h('dt', null, key), h('dd', { 'data-tone': tone }, words(value))])),
      d.groups?.map(group => [h('h3', null, group.title), h('ul', { className: 'hc-rows' },
        group.rows.map(([name, value, note]) => h('li', null, h('span', null, name), h('span', null, words(value)), note && h('small', null, note))))]),
      item === p.help && h('p', null, keys),
      d.legend && h('div', { className: 'hc-legend' }, d.legend.map(([kind, text]) => [h('i', { 'data-kind': kind }), h('span', null, text)])),
      (!!d.actions?.length || item === p.help) && h('div', { className: 'hc-acts' }, d.actions?.map(a => action(a, item.id)),
        item === p.help && h('button', { type: 'button', onClick: e.toggle }, list ? p.labels?.canvas ?? 'Canvas view' : p.labels?.list ?? 'List view')),
      d.note && h('p', { className: 'hc-why' }, d.note))
  }
  function card(n) {
    const name = words(n.label), summary = n.summary
    if (n.slot) return pick(n, 'hc-slot', name, { 'data-box': n.id }, icon(h, 'plus'), name)
    return h('div', { key: n.id, className: 'hc-node', 'data-box': n.id, 'data-role': n.style, 'data-on': flag(n.id === selected) },
      pick(n, 'hc-pick', [name, n.badge?.label, words(n.state)].filter(Boolean).join(', '), {},
        icon(h, n.icon || 'monitor', 18), h('span', { className: 'hc-name' }, name),
        n.badge ? h('span', { className: 'hc-role', 'data-role': n.style }, icon(h, n.badge.icon, 12), n.badge.label) : h('span'),
        h('span', { className: 'hc-state' }, h('i', { className: 'hc-dot', 'data-tone': n.tone || 'off' }), h('span', null, words(n.state)))),
      !!n.services?.length && h('div', { className: 'hc-services' }, n.services.map(s =>
        pick(s, 'hc-service', [words(s.label), name, words(s.value)].join(', '), {}, icon(h, s.icon, 14),
          h('span', null, words(s.label)), h('i', { 'data-tone': s.tone || 'off' })))),
      summary && h('div', { className: 'hc-summaryrow' },
        pick(summary, 'hc-summary', [name, words(summary.label), words(summary.value)].join(', '), {},
          h('span', null, words(summary.label)), h('b', null, words(summary.value)))),
      // The host's own content, under the rest of the card: the card grows with it and the lines follow.
      n.content != null && n.content !== false && n.content !== '' && h('div', { key: 'content', className: 'hc-content' }, n.content))
  }
  function satellite(n, s) {
    const count = s.value === undefined ? '' : words(s.value)
    return pick(s, 'hc-site', [words(s.label), words(n.label), count].filter(Boolean).join(', '), { 'data-owner': n.id },
      icon(h, s.icon, 14), h('span', null, words(s.label)), count && h('b', null, count))
  }
  const valid = edge => edge.from !== edge.to && byId.has(edge.from) && byId.has(edge.to)
  const links = (p.links || []).filter(valid), flows = (p.flows || []).filter(f => valid(f) && f.showFor.includes(selected))
  function arrow(edge, overlay) {
    const from = words(byId.get(edge.from).label), to = words(byId.get(edge.to).label)
    const label = from + ' → ' + to + ' · ' + words(edge.label)
    const on = overlay || edge.id === selected || edge.highlightFor?.includes(selected)
    const dim = !overlay && !!flows.length
    const attrs = { 'data-kind': overlay ? 'work' : edge.kind || 'idle', 'data-on': flag(on), 'data-dim': flag(dim) }
    return [
      !list && wire(h, edge, attrs, on, overlay, dim),
      overlay ? h('span', { key: edge.id, className: 'hc-overlay', 'data-word': edge.id }, list ? label : words(edge.label)) :
        pick(edge, 'hc-word', label, { 'data-word': edge.id, 'data-kind': attrs['data-kind'], 'data-dim': dim && !list ? 'gone' : undefined },
          list ? label : words(edge.label)),
    ]
  }
  function plan(bar) {
    const dots = group => h('span', { className: 'hc-dots', 'aria-hidden': 'true' },
      group.map(kind => h('i', { 'data-new': flag(kind === 'new'), 'data-gone': flag(kind === 'gone') })))
    return h('section', { className: 'hc-plan', 'aria-label': bar.title },
      h('div', { className: 'hc-plantext' }, h('h2', null, bar.title),
        h('span', { className: 'hc-ba' }, bar.before && bar.after && [dots(bar.before), icon(h, 'arrowRight', 14), dots(bar.after)], bar.text),
        bar.warning && h('strong', { className: 'hc-stops' }, icon(h, 'alert', 14), bar.warning)),
      h('div', { className: 'hc-acts' }, bar.actions.map(a => action(a)),
        byId.has(bar.target) && tool('target', 'target', 'Show on canvas', event => e.choose(bar.target, event))))
  }
  const topBar = h('div', { key: 'top', className: 'hc-top' },
    h('div', { className: 'hc-chips' }, chip(p.status), chip(p.secondary, true)),
    h('div', { className: 'hc-tools', role: 'group', 'aria-label': 'View controls' },
      viewTools(h, e, tool, p.tools?.map(a => action(a, null, 16)), p.labels),
      p.help && [h('span', { key: 'help-sep', className: 'hc-sep' }), pick(p.help, 'hc-only', words(p.help.label), {}, icon(h, 'question'))]))
  const world = h('div', { key: 'world', className: 'hc-world', role: list ? 'list' : 'group', 'aria-label': p.label },
    nodes.map(n => h('div', { key: n.id, role: list ? 'listitem' : undefined },
      card(n), n.satellites?.map(s => [!list && h('svg', { key: 'tie-' + s.id, className: 'hc-links', 'data-tie': s.id, 'aria-hidden': 'true' },
        h('path', { className: 'hc-link', 'data-kind': 'site' })), satellite(n, s)]))),
    [...links, ...flows].map((edge, i) => h('div', { key: 'edge-' + edge.id, role: list ? 'listitem' : undefined }, arrow(edge, i >= links.length))))
  e.scene = { nodes, links, flows, active, list, route: p.edgeRoute }
  return stage(h, self, keys, topBar, world, [
    !nodes.length && h('div', { className: 'hc-empty' }, words(p.empty)), active && panel(active)
  ], [h('p', { className: 'hc-said', role: 'status' }, p.message),
    // What the lines mean, always at the foot: not only inside the details of Help.
    !!p.legend?.length && h('div', { key: 'key', className: 'hc-legend hc-key', role: 'group', 'aria-label': p.labels?.legend ?? 'Legend' },
      p.legend.map(([kind, text]) => [h('i', { key: kind + '-i', 'data-kind': kind, 'aria-hidden': 'true' }), h('span', { key: kind }, text)])),
    p.plan && plan(p.plan)])
}

export const definition = { view, make: engine }
export const clusterCanvas = /* @__PURE__ */ dom(definition)
