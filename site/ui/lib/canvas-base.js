import { cls, rootRef } from './spinner.js'
import { iconPath, iconFill, iconStroke } from './icons.js'
import { held } from './held-key.js'
import { addLabels, labelsFor } from './labels.js'

addLabels({ fullScreen: 'Full screen', exitFullScreen: 'Exit full screen' })

// Keep the full 24-unit drawing even in the small badges.
const drawings = {
  mini: 'M5.25 9h13.5q2.25 0 2.25 2.25v2.25q0 2.25-2.25 2.25H5.25Q3 15.75 3 13.5v-2.25Q3 9 5.25 9Zm.75 6.75v1.5m12-1.5v1.5m-1.5-4.875h.75',
  question: 'M3.75 12a8.25 8.25 0 1 0 16.5 0a8.25 8.25 0 1 0 -16.5 0ZM9.75 9.9a2.25 2.25 0 1 1 3.4 1.93c-.7.42-1.15.87-1.15 1.8m0 2.55v.07',
}
export function icon(h, name, size = 16) {
  if (!name) return null
  const local = Object.hasOwn(drawings, name)
  return h('svg', { className: 'hc-icon', width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true',
    focusable: 'false', fill: 'none', stroke: 'currentColor', strokeWidth: iconStroke, style: { strokeLinecap: 'round', strokeLinejoin: 'round' } },
    h('path', { d: local ? drawings[name] : iconPath(name), style: local ? undefined : iconFill(name) }))
}


export function toolButton(h) {
  return function tool(id, glyph, label, press, attrs) {
    return h('button', { key: id, type: 'button', className: 'hc-only', 'data-tool': id, 'aria-label': label, title: label,
      onClick: press, ...attrs }, icon(h, glyph))
  }
}

function screenTool(labels, full) {
  const words = labelsFor(labels)
  return full ? ['shrink', words.exitFullScreen] : ['expand', words.fullScreen]
}

// Like the zoom readout, change just the control. A render would rewrite a draft
// which the host may still be processing.
export function showScreenState(root, labels, full) {
  const button = root.querySelector('[data-tool="full-screen"]')
  const [glyph, label] = screenTool(labels, full)
  button.setAttribute('aria-label', label)
  button.setAttribute('title', label)
  button.setAttribute('aria-pressed', String(full))
  button.querySelector('path').setAttribute('d', iconPath(glyph))
  const bar = root.querySelector('.hc-top')
  if (full) bar.setAttribute('data-tauri-drag-region', '')
  else bar.removeAttribute('data-tauri-drag-region')
}

export function viewTools(h, e, tool, extra, labels = {}) {
  const list = e.list
  return [
      h('button', { type: 'button', className: 'hc-only hc-switch', 'aria-label': list ? labels.canvas ?? 'Canvas view' : labels.list ?? 'List view',
        title: list ? labels.canvas ?? 'Canvas view' : labels.list ?? 'List view', onClick: e.toggle }, icon(h, list ? 'network' : 'list')),
      extra,
      !list && [h('span', { className: 'hc-sep' }), tool('arrange', 'layout', labels.arrange ?? 'Arrange', e.arrange), tool('fit', 'condense', labels.fit ?? 'Fit', e.fit),
        tool('out', 'minus', labels.out ?? 'Zoom out', () => e.scale(1 / 1.2)), h('output', { className: 'hc-zoom', 'aria-label': labels.zoom ?? 'Zoom' }, '100%'),
        tool('in', 'plus', labels.in ?? 'Zoom in', () => e.scale(1.2))],
      tool('full-screen', ...screenTool(labels, e.fullScreen), e.toggleScreen, {
        'aria-pressed': String(e.fullScreen), 'aria-keyshortcuts': 'F', onKeyDown: held,
        onMouseDown: event => event.preventDefault(),
      })
  ]
}

export function wire(h, edge, attrs, on, overlay, dim) {
  return h('svg', { key: 'line-' + edge.id, className: 'hc-links', 'data-edge': edge.id, 'aria-hidden': 'true', focusable: 'false' },
        h('path', { className: 'hc-halo', visibility: on && !overlay ? 'visible' : 'hidden' }),
        h('path', { ...attrs, className: 'hc-link' }), h('path', { ...attrs, className: 'hc-head' }),
        h('path', { className: edge.moving === true && !dim ? 'hc-run' : undefined, pathLength: 1, fill: 'none' }))
}

export function stage(h, self, keys, topBar, world, panels, foot, attrs) {
  const { props: p, e } = self, list = e.list
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('hc-stage', p), 'data-list': list ? '' : undefined, tabIndex: list ? -1 : 0,
    role: 'group', 'aria-label': p.label, 'aria-describedby': self.id + '-keys', onKeyDown: e.key, ...attrs },
    h('span', { id: self.id + '-keys', className: 'hc-hide' }, keys),
    h('div', { className: 'hc-ground', 'aria-hidden': 'true' }), topBar, world, panels,
    h('div', { key: 'foot', className: 'hc-foot' }, foot))
}
