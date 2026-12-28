// The busy mark. `spin` is the mark alone, for parts that have their own text beside it. `spinner` adds the name.
import { dom } from './core.js'
import { glyph } from './glyph.js'

/** The ref of a view without an engine: React passes it as a prop, the DOM form has none. */
export const rootRef = (p, self) => self ? self.root : p.ref
export const cls = (name, p) => p.className ? name + ' ' + p.className : name
export const spin = (h, size = 16) => h('span', { key: ' spin', className: 'ui-spin', 'aria-hidden': 'true' }, glyph(h, 'loader', size))

function view(p, h, self) {
  return h('span', { ref: rootRef(p, self), id: p.id, className: cls('ui-spinner', p), role: 'status' },
    spin(h, p.size),
    h('span', { className: p.showLabel ? 'ui-spinner-label' : 'ui-spinner-label ui-spoken' }, p.label))
}

export const definition = { view, defaults: { size: 16, showLabel: false } }
export const spinner = /* @__PURE__ */ dom(definition)

/** What a button or a Stop says about its typed action: the attributes for a host or a test that looks at the element. */
export const actionData = (action, args) => {
  let json
  try { if (args) json = JSON.stringify(args) } catch (error) { throw new TypeError('The args of the action "' + action + '" must be plain JSON: ' + error.message) }
  return { 'data-action': action, 'data-args': json }
}
/** What a press on something with a typed action hands to the callback, after its own arguments. Null without one. */
export const typedOf = a => a.action || a.args ? { action: a.action || a.id, args: a.args } : null
