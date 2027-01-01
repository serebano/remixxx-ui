// Link lines: columns of things of the host, and lines between the ones that belong together, as from who asks over a hub
// to who answers. The host marks each thing with data-node and names the pairs. One definition on core.js. The lines are
// measured after each render and when the size changes; they are drawn once and stand still. Styles are in link-lines.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const SVG = 'http://www.w3.org/2000/svg'
const round = n => Math.round(n * 10) / 10

/** The curve between two boxes, in the coordinates of `base`: side to side, or bottom to top when they lie one above the other. */
export function linkPath(a, b, base) {
  if (a.right > b.left) {
    const x1 = a.left + a.width / 2 - base.left, y1 = a.bottom - base.top
    const x2 = b.left + b.width / 2 - base.left, y2 = b.top - base.top, my = (y1 + y2) / 2
    return 'M' + round(x1) + ',' + round(y1) + ' C' + round(x1) + ',' + round(my) + ' ' + round(x2) + ',' + round(my) + ' ' + round(x2) + ',' + round(y2)
  }
  const x1 = a.right - base.left, y1 = a.top + a.height / 2 - base.top
  const x2 = b.left - base.left, y2 = b.top + b.height / 2 - base.top, mx = (x1 + x2) / 2
  return 'M' + round(x1) + ',' + round(y1) + ' C' + round(mx) + ',' + round(y1) + ' ' + round(mx) + ',' + round(y2) + ' ' + round(x2) + ',' + round(y2)
}

function make(self) {
  let watch = null
  const draw = () => {
    const root = self.el, lines = root?.querySelector(':scope > .ui-links-lines')
    if (!lines) return
    const base = root.getBoundingClientRect(), found = new Map
    for (const el of root.querySelectorAll('[data-node]')) if (!found.has(el.dataset.node)) found.set(el.dataset.node, el)
    const paths = []
    for (const edge of self.props.edges || []) {
      const from = found.get(edge.from), to = found.get(edge.to)
      if (!from || !to) continue
      const path = root.ownerDocument.createElementNS(SVG, 'path')
      path.setAttribute('d', linkPath(from.getBoundingClientRect(), to.getBoundingClientRect(), base))
      if (edge.active) path.setAttribute('data-active', '')
      if (edge.dashed) path.setAttribute('data-dashed', '')
      paths.push(path)
    }
    lines.replaceChildren(...paths)
  }
  return {
    attach(root) {
      const view = root.ownerDocument.defaultView
      if (view.ResizeObserver) { watch = new view.ResizeObserver(draw); watch.observe(root) }
      return () => { watch?.disconnect(); watch = null }
    },
    commit: draw,
  }
}

function view(p, h, self) {
  return h('div', {
    ref: rootRef(p, self), id: p.id, className: cls('ui-links', p), role: p.label ? 'group' : undefined, 'aria-label': p.label,
    style: p.template ? { gridTemplateColumns: p.template } : undefined,
  },
    // The lines lie under the columns and say nothing: what belongs together is said by the things themselves.
    h('svg', { key: 'l', className: 'ui-links-lines', 'aria-hidden': 'true', focusable: 'false' }),
    (p.columns || []).map((column, i) => h('div', { key: i, className: 'ui-links-column' }, column)))
}

export const definition = { view, make }
export const linkLines = /* @__PURE__ */ dom(definition)
