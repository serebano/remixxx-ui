// Code check: a few large characters that a person compares with those on another device. One definition on
// core.js. Styles are in code-check.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const list = content => content == null || content === false || content === '' ? [] : Array.isArray(content) ? content : [content]

export function view(p, h, self) {
  const code = String(p.code ?? ''), answers = list(p.actions)
  // What is seen is one word, so a double click or a drag takes all of it. What is read is each character by itself:
  // a reader would say the word as a word, or as a number.
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-code-check', p), role: 'group', 'aria-label': p.label },
    h('span', { key: 'l', className: 'ui-code-check-label', 'aria-hidden': 'true' }, p.label),
    h('span', { key: 'c', className: 'ui-code-check-code', 'aria-hidden': 'true', translate: 'no' }, code),
    h('span', { key: 's', className: 'ui-spoken' }, [...code].join(', ')),
    answers.length ? h('div', { key: 'a', className: 'ui-code-check-actions' }, ...answers) : null)
}

export const definition = { view }
export const codeCheck = /* @__PURE__ */ dom(definition)
