// The one view of a glyph: an svg element through h, the same in the DOM form, in React and on the server.
// Drawings, stroke and view box live in icons.js. Colour comes from the text colour of the parent.
import { iconAttrs, iconFill, iconPath, iconStroke } from './icons.js'

/** The attributes of iconAttrs with the line from the token. It is an attribute and no style, so a rule of the host wins. */
export const glyphAttrs = size => {
  const { style: { strokeWidth, ...style }, ...attrs } = iconAttrs(size)
  return { ...attrs, strokeWidth: iconStroke, style }
}
export const glyph = (h, name, size) => h('svg', glyphAttrs(size), h('path', { d: iconPath(name), style: iconFill(name) }))
