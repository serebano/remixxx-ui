// Two small rows of a sidebar list: the words shown where a list is empty, and the button that shows the rest.
// One definition each on core.js: the DOM forms are here, the React forms in react-shell.js.
import { dom } from './core.js'

const cls = (base, extra) => extra ? base + ' ' + extra : base

/** Words in place of rows, such as "No chats". */
export const emptyDefinition = {
  view: (p, h) => h('div', { id: p.id, className: cls('r-nav-empty', p.className), 'data-component': 'NavEmpty' }, p.text),
}
/** A text button after a shortened list. */
export const moreDefinition = {
  defaults: { label: 'Show more' },
  view: (p, h) => h('button', { id: p.id, type: 'button', className: cls('r-nav-more', p.className), 'data-component': 'NavMore',
    'aria-expanded': p.expanded == null ? undefined : String(!!p.expanded), disabled: p.disabled || undefined, onClick: p.onPress }, p.label),
}
const empty = /* @__PURE__ */ dom(emptyDefinition), more = /* @__PURE__ */ dom(moreDefinition)
export const navEmpty = text => empty({ text })
export const navMore = (label, onPress, options) => more({ ...options, label, onPress })
