// Notice strip: one line under the bar of a window for what needs a look, each part a button that opens it. With no
// parts it is hidden and takes no room. One definition on core.js. Styles are in notice-strip.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { glyph } from './glyph.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

const SIGNS = { busy: 'activity', warn: 'alert', error: 'alert' }

function view(p, h, self) {
  const parts = p.parts || []
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-notice-strip', p), role: 'group', 'aria-label': p.label, hidden: !parts.length, onKeyDown: held },
    parts.map(part => {
      const typed = typedOf(part)
      return h('button', {
        key: part.id, type: 'button', className: 'ui-notice-part', 'data-part': part.id, 'data-tone': part.tone, ...(typed ? actionData(typed.action, typed.args) : null), tabIndex: 0, 'aria-label': part.name,
        onClick: event => { if (event?.detail > 1) return; part.onPress?.(event); typed ? p.onOpen?.(part.id, typed) : p.onOpen?.(part.id) },
      }, SIGNS[part.tone] ? glyph(h, SIGNS[part.tone], 14) : null, h('span', { key: 't', className: 'ui-notice-text' }, part.text))
    }))
}

export const definition = { view }
export const noticeStrip = /* @__PURE__ */ dom(definition)
