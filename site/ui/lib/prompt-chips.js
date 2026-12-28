// Chips of the message field: what goes with the next message, as a note on a page or an error of a console.
// Each chip is a body to press and its own cross. One definition on core.js. The buttons have the look of
// `button` (r-button, ui.css); prompt-chips.css adds the row, the cut of a long name and the sign.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { held } from './action-bar.js'
import { labelsFor } from './labels.js'
import { actionData, cls } from './spinner.js'

// One shape per tone, so the sign never depends on colour.
const SIGN = { error: 'stopSign', warning: 'alert' }
const typed = (action, args) => action || args ? { action, args } : null

export function make(self) {
  // `at`: the chip that had the focus when the last view was made. `asked`: the labels of the chips the person
  // asked to remove, by ID: a host may take a while, and a second cross can be pressed before the first chip is gone.
  const asked = new Map
  let root = null, shown = [], at
  const now = () => e.p
  const has = id => now().chips.some(chip => String(chip.id) === id)
  const field = () => {
    const given = now().field
    return (given && 'current' in given ? given.current : given) || root?.closest('form')?.querySelector('textarea')
  }
  // The cross of a chip, or its body where there is no cross. Nothing for a chip that cannot be pressed at all.
  const control = chip => chip?.querySelector('button:last-of-type')
  const e = {
    p: self.props,
    // Before the chips change: the one that holds the focus now.
    look() {
      const on = root?.ownerDocument.activeElement
      at = on && root.contains(on) ? on.closest('.ui-prompt-chip')?.dataset.id : undefined
    },
    press(chip, event) {
      if (event?.detail > 1) return
      const run = typed(chip.action, chip.args)
      run ? now().onPress?.(chip.id, run) : now().onPress?.(chip.id)
    },
    remove(chip, event) {
      // The second click of a double click would hit the chip that moved under the pointer.
      if (event?.detail > 1) return
      asked.set(String(chip.id), chip.label)
      const run = typed(chip.removeAction, chip.removeArgs)
      run ? now().onRemove?.(chip.id, run) : now().onRemove?.(chip.id)
    },
    // Backspace and Delete on a chip remove it, as its cross does. A key that is held down is one press.
    key(event) {
      held(event)
      if (event.key !== 'Backspace' && event.key !== 'Delete' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || !now().onRemove) return
      const id = event.target.closest('.ui-prompt-chip')?.dataset.id, chip = now().chips.find(chip => String(chip.id) === id)
      if (!chip) return
      event.preventDefault()
      e.remove(chip)
    },
    attach(el) {
      root = el
      return () => { root = null }
    },
    commit() {
      const chips = now().chips, before = shown, was = at
      shown = chips
      at = undefined
      if (!root) return
      const gone = before.map(chip => String(chip.id)).filter(id => !has(id)), labels = gone.filter(id => asked.has(id)).map(id => asked.get(id))
      for (const id of gone) asked.delete(id)
      // Chips that leave together with others the person did not remove were taken away by the host, as on sending.
      if (gone.length && labels.length === gone.length) {
        // Said once, by the one live line of the row. A second chip with the same name is said again.
        const line = root.querySelector('.ui-prompt-chips-said'), said = labelsFor(now().labels), words = labels.map(label => said.chipRemoved(label)).join(', ')
        line.textContent = line.textContent === words ? words + '\u00a0' : words
      }
      if (was === undefined || has(was)) return
      // The chip with the focus left: the one in its place takes it, else the one before, else the field.
      const all = root.querySelectorAll('.ui-prompt-chip'), ahead = before.slice(0, before.findIndex(chip => String(chip.id) === was)).filter(chip => has(String(chip.id))).length
      const next = control(all[Math.min(ahead, all.length - 1)]) || field()
      next?.focus({ preventScroll: !all.length })
    },
    handle: {
      /**
       * Give it the keydown events of the field. Backspace in an empty field moves the focus to the cross of
       * the last chip, where a second Backspace removes it. True when it took the key.
       */
      fieldKey(event) {
        // React hands its own event: the one of the browser says whether a composition runs.
        event = event.nativeEvent || event
        // WebKit ends an input method before its last key arrives: only the code 229 tells that key apart.
        const input = event.target, text = input.value ?? input.textContent
        if (event.key !== 'Backspace' || event.repeat || event.isComposing || event.keyCode === 229 || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || text) return false
        const last = control(root?.lastElementChild)
        if (!last) return false
        event.preventDefault()
        last.focus()
        return true
      },
    },
  }
  return e
}

// The cross keeps the caret where it is: a press with the pointer does not take the focus out of the field.
const stay = event => event.preventDefault()

export function view(p, h, self) {
  const e = self.e, words = labelsFor(p.labels), chips = p.chips
  e.p = p
  e.look()
  return h('div', { ref: self.root, id: p.id, className: cls('ui-prompt-chips', p), role: 'group', 'aria-label': p.label, 'data-empty': chips.length ? undefined : '', onKeyDown: e.key },
    h('span', { key: ' said', className: 'ui-prompt-chips-said ui-spoken', role: 'status' }),
    chips.map(chip => {
      const sign = SIGN[chip.tone], mark = sign || chip.glyph, cross = words.chipRemove(chip.label), run = typed(chip.action, chip.args), off = typed(chip.removeAction, chip.removeArgs)
      const body = [mark ? glyph(h, mark, 14) : null, h('span', { key: 't', className: 'ui-prompt-chip-text' }, chip.label)]
      return h('span', { key: chip.id, className: 'ui-prompt-chip', 'data-id': String(chip.id), 'data-sign': sign ? chip.tone : undefined },
        p.onPress
          ? h('button', {
            key: 'b', type: 'button', className: 'r-button ui-prompt-chip-body', 'data-tone': 'outline', 'data-size': 'small', tabIndex: 0, 'aria-label': chip.name, title: chip.name || chip.label,
            ...(run ? actionData(run.action, run.args) : null), onClick: event => e.press(chip, event),
          }, ...body)
          : h('span', { key: 's', className: 'r-button ui-prompt-chip-body', 'data-tone': 'outline', 'data-size': 'small', title: chip.label }, ...body),
        p.onRemove ? h('button', {
          key: 'x', type: 'button', className: 'r-button r-only ui-prompt-chip-remove', 'data-tone': 'ghost', 'data-size': 'small', tabIndex: 0, 'aria-label': chip.removeLabel || cross, title: chip.removeLabel || cross,
          ...(off ? actionData(off.action, off.args) : null), onMouseDown: stay, onClick: event => e.remove(chip, event),
        }, glyph(h, 'close', 14)) : null)
    }))
}

export const definition = { view, make }
export const promptChips = /* @__PURE__ */ dom(definition)
