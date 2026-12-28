// Resource card: one thing that came out of the work or that can be opened, such as a file, a site or a page
// of the browser. One definition on core.js. Styles are in resource-card.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

const sign = (h, value, size) => typeof value === 'string' ? glyph(h, value, size) : value

function view(p, h, self) {
  const media = p.picture != null ? 'picture' : p.glyph != null ? p.tile ? 'tile' : 'glyph' : undefined
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-resource', p), 'data-media': media, 'data-wide': p.wide ? '' : undefined, role: 'group', 'aria-label': p.title },
    // The button lies under the text and the actions, so no button stands inside a button.
    p.onOpen && h('button', { key: 'b', type: 'button', className: 'ui-resource-open', tabIndex: 0, disabled: p.disabled || undefined, 'aria-label': p.openLabel ?? p.title, onClick: () => p.onOpen() }),
    media && h('span', { key: 'm', className: 'ui-resource-media', 'aria-hidden': 'true', style: p.color ? { color: p.color } : undefined }, media === 'picture' ? p.picture : sign(h, p.glyph, media === 'tile' ? 24 : 20)),
    h('span', { key: 't', className: 'ui-resource-text' },
      h('span', { className: 'ui-resource-title' }, p.title),
      p.note != null && h('span', { key: 'n', className: 'ui-resource-note' }, p.noteGlyph != null && sign(h, p.noteGlyph, media === 'picture' ? 12 : 14), h('span', null, p.note))),
    p.actions != null && h('span', { key: 'a', className: 'ui-resource-actions' }, p.actions))
}

export const definition = { view }
export const resourceCard = /* @__PURE__ */ dom(definition)
