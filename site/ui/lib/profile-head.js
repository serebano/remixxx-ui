// The head of a conversation with one party, or of that party's profile: a picture with the name under it, as one button.
// One definition on core.js: the DOM form is here, the React form in react-shell.js. Styles are in ui.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'

export const definition = {
  view(p, h) {
    const large = p.size === 'large'
    return h('button', { id: p.id, type: 'button', className: p.className ? 'r-profile-head ' + p.className : 'r-profile-head', 'data-component': 'ProfileHead', 'data-size': large ? 'large' : undefined,
      'aria-label': p.label, 'aria-expanded': p.expanded == null ? undefined : String(!!p.expanded), disabled: p.disabled || undefined, onClick: p.onPress },
      // The picture is the host's own. Without one, the first letter of the name stands in the disc.
      h('span', { className: 'r-profile-picture', 'aria-hidden': p.picture == null ? 'true' : undefined }, p.picture ?? [...String(p.name).trim()][0]),
      h('span', { className: 'r-profile-name' }, h('span', null, p.name), large ? null : glyph(h, 'chevronRight', 10)))
  },
}
const make = /* @__PURE__ */ dom(definition)
/** `name` is shown under the picture. `picture` is the host's own element; `label` says what a press does. */
export const profileHead = (name, { picture, label, size, expanded, onPress, ...rest } = {}) => make({ ...rest, name, picture, label, size, expanded, onPress })
