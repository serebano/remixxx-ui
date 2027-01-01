// Segment bar: one choice among a few, as words, as icons, or with a sign and a count. One definition on
// core.js. It has the look of `segmented` (r-segments and r-button, ui.css); segment-bar.css adds the count.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { typedOf } from './action-bar.js'
import { actionData, cls, rootRef } from './spinner.js'

// One shape per tone, so the sign never depends on colour.
const SIGN = { error: 'stopSign', warning: 'alert', done: 'circleCheck' }
const STEP = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

export function view(p, h, self) {
  const items = p.items, chosen = items.findIndex(item => item.value === p.value)
  const locked = item => !!(p.disabled || item.disabled)
  // The first one that can be chosen is the Tab stop while nothing is chosen.
  const stop = chosen >= 0 && !items[chosen].disabled ? chosen : items.findIndex(item => !item.disabled)
  const choose = item => {
    if (locked(item) || item.value === p.value) return
    const typed = typedOf(item)
    typed ? p.onChange?.(item.value, typed) : p.onChange?.(item.value)
  }
  // The arrows move the choice, as in a group of radio buttons. Home and End go to the first and the last.
  const move = event => {
    if (p.disabled || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
    const all = [...event.currentTarget.children], at = all.indexOf(event.target.closest('[role=radio]'))
    let step = STEP[event.key]
    if (at < 0 || (!step && event.key !== 'Home' && event.key !== 'End')) return
    event.preventDefault()
    if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && getComputedStyle(event.currentTarget).direction === 'rtl') step = -step
    let next = step ? at : event.key === 'Home' ? -1 : items.length
    step ||= event.key === 'Home' ? 1 : -1
    do next = (next + step + items.length) % items.length
    while (items[next].disabled && next !== at)
    all[next].focus({ preventScroll: true })
    choose(items[next])
  }
  return h('div', {
    ref: rootRef(p, self), id: p.id, className: cls('r-segments ui-segment-bar', p), role: 'radiogroup', 'aria-label': p.label,
    'aria-disabled': p.disabled ? 'true' : undefined, 'data-fill': p.fill ? '' : undefined, 'data-track': p.track && !p.fill && !p.pill ? '' : undefined, 'data-pill': p.pill ? '' : undefined, onKeyDown: move,
  }, items.map((item, i) => {
    const typed = typedOf(item), sign = SIGN[item.tone], marked = item.count != null || sign
    return h('button', {
      key: String(item.value), type: 'button', role: 'radio', className: item.only ? 'r-button r-only' : 'r-button', 'data-tone': 'ghost', 'data-size': 'normal',
      'aria-checked': i === chosen ? 'true' : 'false', 'aria-label': item.name || (item.only ? item.label : undefined), title: item.only ? item.label : undefined,
      'aria-disabled': locked(item) ? 'true' : undefined, tabIndex: i === stop ? 0 : -1, ...(typed ? actionData(typed.action, typed.args) : null),
      onClick: () => choose(item),
    },
      item.glyph ? glyph(h, item.glyph, 16) : null,
      item.only ? null : item.label,
      marked ? h('span', { key: 'n', className: 'ui-segment-count', 'data-tone': item.tone },
        sign ? glyph(h, sign, 12) : null, item.count != null ? String(item.count) : null) : null)
  }))
}

export const definition = { view }
export const segmentBar = /* @__PURE__ */ dom(definition)
