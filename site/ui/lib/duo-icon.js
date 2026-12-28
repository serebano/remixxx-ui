// Signs whose second colour is their meaning: the red and green bars of a split diff, the dot of something unread
// on the sidebar. An icon of the set is one path in one colour, so these are a part of their own. One definition
// on core.js; the React form is DuoIcon in react-shell.js. Colours are in duo-icon.css.
import { dom } from './core.js'
import { glyphAttrs } from './glyph.js'

// The line in the colour of the text, then the coloured parts: [tone, path].
const SIGNS = {
  diffTile: ['M6.75 3.75h10.5Q21 3.75 21 7.5v9q0 3.75-3.75 3.75H6.75Q3 20.25 3 16.5v-9q0-3.75 3.75-3.75Z', ['remove', 'M6.75 9.4h10.5'], ['add', 'M6.75 14.6h10.5']],
  panelLeftDot: ['M14.25 4.5H7.5q-3.75 0-3.75 3.75v7.5q0 3.75 3.75 3.75h9q3.75 0 3.75-3.75V10.5m-12-2.25v7.5', ['accent', 'M19.5 5.25h0']],
  eraserDot: ['M8.75 19.25 3 13.5q-1-1.25 0-2.5l8-8q1.25-1 2.5 0l7.25 7.25q1 1.25 0 2.5L16 17.5M7 7l7.5 7.5', ['accent', 'M17.25 19.5h0']],
}
export const duoNames = /* @__PURE__ */ Object.freeze(Object.keys(SIGNS))

export const definition = {
  view(p, h, self) {
    if (!Object.hasOwn(SIGNS, p.name)) throw new RangeError('Unknown two-colour sign')
    const [line, ...parts] = SIGNS[p.name], named = p.label ? { role: 'img', 'aria-label': p.label, 'aria-hidden': undefined } : null
    return h('svg', { ...glyphAttrs(p.size), ...named, ref: self ? self.root : p.ref, id: p.id, className: p.className ? 'ui-duo-icon ' + p.className : 'ui-duo-icon', 'data-sign': p.name },
      h('path', { key: 'line', d: line }),
      parts.map(([tone, d]) => h('path', { key: tone, className: 'ui-duo-' + tone, d })))
  },
  defaults: { size: 16 },
}
export const duoIcon = /* @__PURE__ */ dom(definition)
