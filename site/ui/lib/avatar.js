// Avatar: the picture of a person or a thing, or initials on a disc whose colour comes from a key.
// One definition on core.js. The disc is that of ui.css (r-avatar); avatar.css adds the picture and the colours.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

// A flag or a joined emoji is one sign of several code points.
const signs = word => Intl.Segmenter ? Array.from(new Intl.Segmenter().segment(word), part => part.segment) : [...word]
/** Two letters of a name: the first of its first and last word, or the first two of one word. */
export function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  return (words.length > 1 ? [words[0], words.at(-1)].map(word => signs(word)[0]) : signs(words[0] ?? '').slice(0, 2)).join('').toLocaleUpperCase()
}
/** One of twelve hues for a key, always the same for the same key. */
export function hueOf(key) {
  let sum = 0
  for (const char of String(key)) sum = (sum * 31 + char.codePointAt(0)) >>> 0
  return (152 + sum % 12 * 30) % 360
}
// A picture that does not load leaves, and the initials under it show.
const gone = event => { event.currentTarget.hidden = true }
// A picture that came covers the initials, also where it is see-through: it takes the fill of the disc under it.
const came = event => { event.currentTarget.style.backgroundColor = 'inherit' }

export function view(p, h, self) {
  const size = p.size, style = {}
  if (size !== 18) style['--ui-avatar'] = size + 'px'
  if (p.fill) style['--ui-avatar-fill'] = p.fill
  else if (p.colorKey != null && !p.tone) style['--ui-avatar-hue'] = String(hueOf(p.colorKey))
  return h('span', {
    ref: rootRef(p, self), id: p.id, className: cls('r-avatar ui-avatar', p), style, 'data-keyed': !p.fill && p.colorKey != null && !p.tone ? '' : undefined, 'data-tone': p.tone, 'data-large': size >= 40 ? '' : undefined,
    role: p.label ? 'img' : undefined, 'aria-label': p.label || undefined, 'aria-hidden': p.label ? undefined : 'true',
  },
    ...(p.icon ? [].concat(p.icon) : [p.initials ?? initialsOf(p.name)]),
    p.src ? h('img', { key: p.src, className: 'ui-avatar-picture', src: p.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', onLoad: came, onError: gone }) : null)
}

export const definition = { view, defaults: { size: 18 } }
export const avatar = /* @__PURE__ */ dom(definition)
