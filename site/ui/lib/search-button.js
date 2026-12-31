// Search button: the look of a search field in the bar of a window. A press, or its key, opens the search of
// the host. One definition on core.js. Styles are in search-button.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

function view(p, h, self) {
  const typed = typedOf(p), key = p.shortcut, locked = p.disabled === true
  return h('button', {
    ref: rootRef(p, self), id: p.id, type: 'button', className: cls('ui-search-button', p), 'data-compact': p.compact ? '' : undefined, ...(typed ? actionData(typed.action, typed.args) : null),
    tabIndex: 0, disabled: locked, 'aria-label': p.label, 'aria-keyshortcuts': p.keys, title: key ? p.label + ' (' + key + ')' : p.label,
    onClick: event => { if (!locked && !(event?.detail > 1)) typed ? p.onPress?.(typed) : p.onPress?.() },
  },
  glyph(h, 'search', p.compact ? 16 : 12),
  p.compact ? null : h('span', { key: 't', className: 'ui-search-button-text' }, p.label),
  p.compact || !key ? null : h('kbd', { key: 'k', className: 'ui-search-button-key', dir: 'ltr', 'aria-hidden': 'true' }, key))
}

export const definition = { view, defaults: { label: 'Search or jump to…', shortcut: '⌘K' } }
export const searchButton = /* @__PURE__ */ dom(definition)
