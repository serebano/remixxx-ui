// Command line: one short line in the code font, to select or to copy with its button. One definition on
// core.js. The engine holds what was said after a copy. Styles are in command-line.css.
import { dom } from './core.js'
import { labelsFor } from './labels.js'
import { actionButton, held } from './action-bar.js'
import { cls } from './spinner.js'

export function make(self) {
  let said = '', timer = 0, attached = false
  const note = text => {
    said = text
    clearTimeout(timer)
    timer = text && attached ? setTimeout(() => note(''), 2000) : 0
    self.render()
  }
  return {
    said: () => said,
    copy() {
      const p = self.props, text = String(p.text ?? ''), words = labelsFor(p.labels)
      new Promise(done => done(p.onCopy ? p.onCopy(text, p.source) : navigator.clipboard.writeText(text))).then(() => note(words.copied), () => note(words.failed))
    },
    attach() {
      attached = true
      return () => {
        attached = false
        clearTimeout(timer)
        timer = 0
      }
    },
  }
}

export function view(p, h, self) {
  const e = self.e, words = labelsFor(p.labels), said = e.said(), done = said === words.copied
  // The line scrolls sideways where it is longer than its place, so it is a Tab stop: the arrow keys move it.
  // A stop needs a role and a name: it is a field that is only read, called as the part is.
  return h('div', { ref: self.root, id: p.id, className: cls('ui-command', p), role: 'group', 'aria-label': p.label, 'data-look': p.look === 'plain' ? 'plain' : undefined, 'data-source': p.source, onKeyDown: held },
    h('code', { key: 'c', className: 'ui-command-text', dir: 'ltr', translate: 'no', tabIndex: 0, role: 'textbox', 'aria-readonly': 'true', 'aria-label': p.label }, String(p.text ?? '')),
    actionButton(h, { id: 'copy', label: done ? words.copied : words.copyText, glyph: done ? 'check' : 'copy', name: done ? undefined : p.copyName }, e.copy, { size: 'small', tone: 'ghost' }),
    h('span', { key: 'n', className: 'ui-spoken', role: 'status' }, said || null))
}

export const definition = { view, make }
export const commandLine = /* @__PURE__ */ dom(definition)
