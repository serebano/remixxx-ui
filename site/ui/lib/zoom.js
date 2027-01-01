// Zoom: the size of the whole interface in steps, and the short control that shows it. zoomState holds the step,
// listens for the keys and hands each change to one place that applies it: the page itself, or the host of an
// app. zoomControl is the view alone. One definition on core.js. Nothing moves. Styles are in zoom.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

const STEPS = [80, 90, 100, 110, 120, 130, 140, 150]
const WORDS = { out: 'Zoom Out', in: 'Zoom In', reset: 'Actual Size' }

/** The steps, in percent, from the smallest. */
export function zoomSteps() { return STEPS.slice() }

/** The step nearest to a size in percent; halfway goes up, so 125 is 130. */
export function zoomStep(percent) {
  const size = Number(percent)
  if (!Number.isFinite(size)) return 100
  return STEPS.reduce((best, step) => Math.abs(step - size) <= Math.abs(best - size) ? step : best)
}

/** The step after (`by` 1) or before (`by` -1) a size. At the last step it is that step. */
export function zoomNext(percent, by) {
  const at = STEPS.indexOf(zoomStep(percent))
  return STEPS[Math.min(STEPS.length - 1, Math.max(0, at + (by < 0 ? -1 : 1)))]
}

const KEYS = { '+': 1, '=': 1, '-': -1, _: -1, 0: 0 }

/**
 * The size and what changes it. Without `apply` the page is zoomed here, on `root`, and --ui-zoom says by how much;
 * with it the host does both, once.
 */
export function zoomState(options = {}) {
  const root = options.root ?? globalThis.document?.documentElement, heard = new Set
  const own = percent => {
    if (!root) return
    if (percent === 100) { root.style.removeProperty('zoom'); root.style.removeProperty('--ui-zoom') }
    else { root.style.setProperty('zoom', String(percent / 100)); root.style.setProperty('--ui-zoom', String(percent / 100)) }
  }
  const apply = options.apply || own
  let percent = zoomStep(options.percent ?? 100), target = null
  const tell = () => { const change = { percent, atLimit: percent === STEPS[0] || percent === STEPS[STEPS.length - 1] }; for (const fn of [...heard]) fn(change); return change }
  const move = (next, applied) => {
    const step = zoomStep(next)
    if (step === percent) return false
    percent = step
    if (!applied) apply(step)
    tell()
    if (!applied) options.onChange?.(step)
    return true
  }
  const key = event => {
    if (!(event.metaKey || event.ctrlKey) || event.altKey || event.isComposing || !(event.key in KEYS)) return
    event.preventDefault()
    const by = KEYS[event.key]
    move(by ? zoomNext(percent, by) : 100)
  }
  const state = {
    get percent() { return percent },
    get atLimit() { return percent === STEPS[0] || percent === STEPS[STEPS.length - 1] },
    /** To a size; false where nothing changed, as at the last step. */
    set: next => move(next, false),
    in: () => move(zoomNext(percent, 1), false),
    out: () => move(zoomNext(percent, -1), false),
    reset: () => move(100, false),
    /** The host changed the size itself, as from its menu: take it over without applying it again. */
    sync: next => move(next, true),
    subscribe(fn) { heard.add(fn); return () => heard.delete(fn) },
    /** Command or Control with +, = , - and 0 on `where`. A host with a menu for these keeps `keys` false. */
    listen(where = globalThis.document) { state.unlisten(); target = where; target?.addEventListener('keydown', key); return state.unlisten },
    unlisten() { target?.removeEventListener('keydown', key); target = null },
    destroy() { state.unlisten(); heard.clear() },
  }
  if (!options.apply && percent !== 100) own(percent)
  if (options.keys !== false) state.listen(options.keysOn)
  return state
}

export function view(p, h, self) {
  const words = { ...WORDS, ...p.labels }, percent = zoomStep(p.percent ?? 100), locked = Boolean(p.disabled)
  const first = percent === STEPS[0], last = percent === STEPS[STEPS.length - 1], plain = percent === 100
  const button = (id, name, off, next, content, more) => h('button', {
    key: id, type: 'button', className: 'r-button ui-zoom-' + id + (more ? '' : ' r-only'), 'data-tone': 'ghost', 'data-size': 'small', 'data-zoom': id, tabIndex: 0,
    'aria-label': name, title: more ? name : undefined, 'aria-disabled': off || locked ? 'true' : undefined,
    onClick: () => { if (!off && !locked) p.onChange?.(next) },
  }, content)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-zoom', p), role: 'group', 'aria-label': p.label || 'Zoom', 'aria-disabled': locked ? 'true' : undefined },
    button('out', words.out, first, zoomNext(percent, -1), glyph(h, 'minus', 14)),
    button('reset', words.reset + ', ' + percent + '%', plain, 100, h('span', { key: 't', dir: 'ltr' }, percent + '%'), true),
    button('in', words.in, last, zoomNext(percent, 1), glyph(h, 'plus', 14)))
}

export const definition = { view }
export const zoomControl = /* @__PURE__ */ dom(definition)
