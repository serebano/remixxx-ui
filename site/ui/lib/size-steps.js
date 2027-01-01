// Size steps: a few sizes of one thing as bars that grow, the chosen one in the ink of the page. One choice, as a
// group of radio buttons: the arrows move it. One definition on core.js. Nothing moves. Styles are in size-steps.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

export function view(p, h, self) {
  const steps = p.steps, chosen = steps.findIndex(step => step.value === p.value), stop = chosen < 0 ? 0 : chosen
  const choose = step => { if (!p.disabled && step.value !== p.value) p.onChange?.(step.value) }
  const move = event => {
    if (p.disabled || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const all = [...event.currentTarget.children], at = all.indexOf(event.target.closest('[role=radio]'))
    let step = STEP[event.key]
    if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return
    event.preventDefault()
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && getComputedStyle(event.currentTarget).direction === 'rtl') step = -step
    const next = step ? (at + step + steps.length) % steps.length : event.key === 'Home' ? 0 : steps.length - 1
    all[next].focus({ preventScroll: true })
    choose(steps[next])
  }
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-size-steps', p), role: 'radiogroup', 'aria-label': p.label, 'aria-disabled': p.disabled ? 'true' : undefined, onKeyDown: move },
    steps.map((step, i) => h('button', {
      key: String(step.value), type: 'button', role: 'radio', className: 'ui-size-step', 'aria-checked': i === chosen ? 'true' : 'false',
      'aria-label': step.name || step.label, title: step.label, tabIndex: i === stop ? 0 : -1, 'aria-disabled': p.disabled ? 'true' : undefined,
      // The first bar is 4 high and each next one 4 higher, up to the 12 of the third.
      style: { '--ui-size-step': String(Math.min(i, 2)) }, onClick: () => choose(step),
    })))
}

export const definition = { view }
export const sizeSteps = /* @__PURE__ */ dom(definition)
