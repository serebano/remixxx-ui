// Route flow: where the work of one source goes. A box for the source, a curve to each route as wide as its share,
// and a row per route that opens it. One definition on core.js. Styles are in route-flow.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { glyph } from './glyph.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

const TINTS = ['ram', 'gpu', 'cpu', 'orange']
// A row is 54 high and rows are 12 apart: the curve of row i ends at the middle of its row.
const STEP = 66, ROW = 54, WIDTH = 100
const tintOf = (route, index) => route.tint || TINTS[index % TINTS.length]
const colour = tint => TINTS.includes(tint) ? 'var(--rx-' + tint + ')' : tint

// The words of a row as a tooltip, only while some of them are cut: whole, they are on the row already.
function hint(row, route) {
  const cut = [...row.querySelectorAll('.ui-route-title, .ui-route-detail, .ui-route-value-text')].some(el => el.scrollWidth > el.clientWidth)
  if (cut) row.title = [route.title, route.detail, route.value].filter(Boolean).join(' · ')
  else row.removeAttribute('title')
}

function view(p, h, self) {
  const routes = p.routes || [], height = Math.max(ROW, routes.length * STEP - 12), middle = height / 2
  const most = Math.max(1, ...routes.map(route => Number(route.weight) || 0))
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-routes', p), role: 'group', 'aria-label': p.label, 'data-still': p.still ? '' : undefined, onKeyDown: held },
    h('div', { className: 'ui-routes-flow' },
      h('div', { key: 's', className: 'ui-routes-source' },
        h('strong', { key: 't', className: 'ui-routes-source-title' }, p.source.title),
        p.source.detail ? h('span', { key: 'd', className: 'ui-routes-source-detail' }, p.source.detail) : null),
      h('svg', { key: 'l', className: 'ui-routes-lines', width: String(WIDTH), height: String(height), viewBox: '0 0 ' + WIDTH + ' ' + height, 'aria-hidden': 'true', focusable: 'false' },
        routes.map((route, index) => {
          const y = index * STEP + ROW / 2, d = 'M0 ' + middle + 'C44 ' + middle + ' 56 ' + y + ' ' + WIDTH + ' ' + y, stroke = colour(tintOf(route, index))
          const wide = 5 + 12 * Math.sqrt(Math.max(0, Number(route.weight) || 0) / most)
          return h('g', { key: route.id, style: { color: stroke } },
            h('path', { key: 'w', className: 'ui-routes-band', d, style: { strokeWidth: String(Math.round(wide * 100) / 100) } }),
            h('path', { key: 'd', className: 'ui-routes-dash', d }))
        })),
      h('div', { key: 'r', className: 'ui-routes-rows' }, routes.map((route, index) => {
        const typed = typedOf(route)
        return h('button', {
          key: route.id, type: 'button', className: 'ui-route', 'data-route': route.id, style: { '--ui-route-tint': colour(tintOf(route, index)) }, tabIndex: 0,
          'aria-label': route.name, onMouseEnter: event => hint(event.currentTarget, route), ...(typed ? actionData(typed.action, typed.args) : null),
          onClick: event => { if (!(event?.detail > 1)) typed ? p.onSelect?.(route.id, typed) : p.onSelect?.(route.id) },
        },
        h('span', { key: 'm', className: 'ui-route-main' },
          h('span', { key: 't', className: 'ui-route-text' },
            h('span', { key: 't', className: 'ui-route-title' }, route.title),
            route.detail ? h('span', { key: 'd', className: 'ui-route-detail' }, route.detail) : null),
          route.amount ? h('span', { key: 'a', className: 'ui-route-amount' }, route.amount) : null),
        h('span', { key: 'j', className: 'ui-route-joint', 'aria-hidden': 'true' }),
        h('span', { key: 'v', className: 'ui-route-value' }, h('span', { className: 'ui-route-value-text' }, route.value), glyph(h, 'chevronRight', 14)))
      }))))
}

export const definition = { view }
export const routeFlow = /* @__PURE__ */ dom(definition)
