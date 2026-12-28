// The search field at the head of a list: an icon and a plain field on one line. menu.js and the menu look of
// search-picker.js draw it. Its styles are in menu.css.
import { glyph } from './glyph.js'

export const searchField = (h, field, end) => h('div', { key: 'q', className: 'ui-menu-search' }, glyph(h, 'search', 12), // captured 22 x 22 device pixels: the sign at 12; menu.css keeps its room of 14
  h('input', { className: 'ui-menu-input', type: 'text', autoComplete: 'off', autoCapitalize: 'off', spellCheck: 'false', ...field }), end)
