// Slider: one number on a track, as a native range input, so keys, touch and the value in a form are the
// platform's. One definition on core.js; `engine` and `range` also make the two thumbs of range-slider.js.
// The look 'steps' is the effort slider of the message field (rp-range, ui.css). Styles are in slider.css.
import { dom } from './core.js'
import { onReset } from './form-reset.js'
import { cls } from './spinner.js'

const share = (value, p) => p.max > p.min ? (value - p.min) / (p.max - p.min) : 0
export const say = p => p.format || String

// One truth for the value: as it was given, inside min and max, and used for the input, the words, the form and
// onChange. Only a move puts it on a step. Steps count from min.
const stride = p => p.step > 0 ? p.step : 1
const last = p => Math.floor((Math.max(p.min, p.max) - p.min) / stride(p) + 1e-9)
const places = x => { const [digits, exponent = 0] = String(x).split('e'); return Math.min(100, Math.max(0, (digits.split('.')[1] ?? '').length - exponent)) }
/** The step nearest to a value, inside min and max. Of two as near, the higher one. With step 'any' the value itself. */
export function snap(p, value) {
  const step = stride(p), max = Math.max(p.min, p.max), v = Number.isFinite(+value) ? Math.min(max, Math.max(p.min, +value)) : p.min + (max - p.min) / 2
  return p.step === 'any' ? v : at(p, Math.min(last(p), Math.round((v - p.min) / step + 1e-9)))
}
const at = (p, k) => +(p.min + k * stride(p)).toFixed(Math.max(places(p.min), places(stride(p))))

// A given value is kept as it is, only inside min and max: a stored 12 stays 12 on a step of 5. Steps are what a move lands on.
const exact = (p, value) => {
  if (!Number.isFinite(+value)) return snap(p, value)
  const v = Math.min(Math.max(p.min, p.max), Math.max(p.min, +value))
  // The dust of a sum, such as .1 + .2, is no value between two steps.
  return p.step !== 'any' && !apart(p, snap(p, v), v) ? snap(p, v) : v
}
const apart = (p, a, b) => Math.abs(a - b) > 1e-9 * stride(p)
// A range input rounds what it holds to its step. So the input of a value between two steps, and of a track whose max is
// between two, takes any number, and the part does the steps itself.
const loose = (p, value) => p.step !== 'any' && (apart(p, snap(p, value), value) || apart(p, snap(p, p.max), Math.max(p.min, p.max)))
/** Where a pointer on such a track lands: the nearest step, or max. */
function land(p, value) {
  const step = snap(p, value), max = Math.max(p.min, p.max)
  return p.step !== 'any' && Math.abs(max - value) < Math.abs(step - value) ? max : step
}
/** `count` steps from a value, up or down: the first one is the next step that way. */
function walk(p, value, count) {
  const k = (value - p.min) / stride(p), to = count > 0 ? Math.floor(k + 1e-9) + count : Math.ceil(k - 1e-9) + count
  return Math.min(Math.max(p.min, p.max), Math.max(p.min, at(p, to)))
}
const ENDS = ['pointermove', 'pointerup', 'pointercancel']
const WAY = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 1, PageDown: -1 }

// The text after the track takes the room of the longest one there can be, so the track keeps its width while a thumb moves.
// The texts come from min, max, step and the words of the host; nothing is measured. CSS lays them out unseen (data-room).
/** The values a thumb can stand on: all of up to `most` steps, else the first and last ones and some between. */
export function stops(p, most) {
  const n = last(p)
  if (!(n > 0)) return [snap(p, p.min)]
  const at = n <= most ? [...Array(n + 1).keys()] : [1, 2, n - 2, n - 1, ...[...Array(most - 3).keys()].map(k => Math.round(n * k / (most - 4)))]
  return [...new Set(at.map(i => snap(p, p.min + i * stride(p))))]
}
/** One line for each text that can be the widest. Digits are tabular, so texts that differ in digits only are equally wide. */
function lines(texts) {
  const seen = new Map
  for (const text of texts) seen.set(String(text).replace(/\d/g, '0'), String(text))
  return [...seen.values()].sort((a, b) => b.length - a.length).slice(0, 48).join('\n')
}

/**
 * The values of the part, `pair` for two thumbs. With `value` the host owns them: the part shows what it is
 * given, hands each move to onChange and waits for the host. Without it the part keeps its own.
 */
export const engine = pair => self => {
  let own, key, room, top = 1, told = false, held = false, grip
  const inputs = [], out = list => pair ? list : list[0]
  function set(i, value) {
    const now = e.values(self.props)
    // A thumb stops at the other one.
    const next = pair ? (i ? Math.max(value, now[0]) : Math.min(value, now[1])) : value
    // The view is made again also when the host keeps the value, so the input goes back to it.
    self.render()
    if (next === now[i]) return
    // The end nobody moved goes back exactly as it was given, also outside min and max or in a reversed pair.
    const list = pair ? own.slice() : now.slice()
    list[top = i] = next
    if (self.props.value === undefined) own = out(list)
    self.props.onChange?.(out(list))
  }
  const drop = () => { grip?.end(); grip = undefined }
  const e = {
    /** The lines that keep the room, worked out again when the numbers or the words at the ends and the middle change. */
    room(p, texts, shown) {
      const [low, mid, high] = [p.min, (p.min + p.max) / 2, p.max].map(value => snap(p, value)), pairs = p.formatRange
      const next = [p.min, p.max, p.step, ...[low, mid, high].map(value => say(p)(value)), ...pairs ? [pairs(low, high), pairs(low, mid), pairs(mid, high)] : [], shown].join('\n')
      // A value between two steps can be worded longer than every step.
      if (next !== key) { key = next; room = lines([...texts(), ...shown ? [shown] : []]) }
      return room
    },
    values(p) {
      const given = p.value ?? own ?? p.defaultValue ?? (pair ? [p.min, p.max] : p.min)
      // Kept in the shape it has: two numbers as a copy, one number bare.
      own = pair ? [...given] : given
      const list = (pair ? own : [own]).map(value => exact(p, value))
      if (pair && list[1] < list[0]) list[1] = list[0]
      return list
    },
    // Where both thumbs stand on one value, the one moved last is on top, and at an end the one that can still move.
    top(now, p) { return now[0] < now[1] ? top : now[0] >= p.max ? 0 : now[0] <= p.min ? 1 : top },
    on: [0, 1].map(i => event => {
      if (told) return
      const p = self.props, input = event.target, raw = input.valueAsNumber, now = e.values(p)[i]
      if (raw === now) return
      // A press on the thumb that has not moved is no move, also where the engine sets the thumb under the pointer.
      if (grip && Math.abs(raw - now) / (p.max - p.min) * grip.travel <= grip.reach) { input.value = now; return }
      drop()
      let to = land(p, raw)
      // Without a pointer a small move of the platform, as of a wheel or a screen reader, is never rounded away or turned round.
      if (!held && loose(p, now) && Math.sign(to - now) !== Math.sign(raw - now)) to = walk(p, now, Math.sign(raw - now))
      set(i, to)
    }),
    // Until the pointer has travelled 3, what the engine does under the thumb is given back. Both thumbs of a range slider
    // are all that takes its pointer; one thumb is told from its track by how far the engine would take the value.
    press(event) {
      held = true
      drop()
      const p = self.props, input = event.target, doc = input.ownerDocument, view = doc.defaultView
      const box = input.getBoundingClientRect(), set = parseFloat(view.getComputedStyle(input).getPropertyValue('--ui-slider-thumb')) || 20
      const thumb = view.matchMedia?.('(pointer: coarse)').matches ? Math.max(44, set) : p.look === 'steps' ? 28 : set
      const travel = (p.vertical ? box.height : box.width) - thumb, x = event.clientX, y = event.clientY
      if (!(travel > 0)) return
      const watch = next => { if (next.type !== 'pointermove' || Math.hypot(next.clientX - x, next.clientY - y) >= 3) drop() }
      grip = { travel, reach: pair ? Infinity : thumb / 2 + 1, end() { for (const type of ENDS) doc.removeEventListener(type, watch, true) } }
      for (const type of ENDS) doc.addEventListener(type, watch, true)
    },
    release() { held = false; drop() },
    // The keys of a track that takes any number, the same in every engine: an arrow goes to the next step that way, a Page
    // key a tenth of the track in whole steps, Home and End to the ends.
    keys: [0, 1].map(i => event => {
      const p = self.props, input = event.target, value = e.values(p)[i]
      if (!loose(p, value) || event.altKey || event.ctrlKey || event.metaKey || p.disabled) return
      let to
      if (event.key === 'Home') to = p.min
      else if (event.key === 'End') to = Math.max(p.min, p.max)
      else if (WAY[event.key]) {
        const side = /Left|Right/.test(event.key) && getComputedStyle(input).direction === 'rtl' ? -1 : 1
        to = walk(p, value, side * WAY[event.key] * (event.key[0] === 'P' ? Math.max(1, Math.round((p.max - p.min) / 10 / stride(p))) : 1))
      } else return
      event.preventDefault()
      if (to === value) return
      // What listens at the input or at its form hears the move as it hears the platform's.
      input.value = to
      told = true
      for (const type of ['input', 'change']) input.dispatchEvent(new input.ownerDocument.defaultView.Event(type, { bubbles: true }))
      told = false
      set(i, to)
    }),
    // The first value is what a reset of the form goes back to, natively too.
    hold: [0, 1].map(i => el => { inputs[i] = el; if (el) el.defaultValue = first[i] }),
    // After every render: the step first, then the value, so that the input does not round what it was given.
    commit() {
      const p = self.props, now = e.values(p)
      now.forEach((value, i) => {
        const input = inputs[i], step = String(loose(p, value) ? 'any' : p.step)
        if (!input) return
        if (input.getAttribute('step') !== step) input.setAttribute('step', step)
        if (input.valueAsNumber !== value) input.value = value
      })
    },
    attach: el => onReset(el, () => el.querySelector('input'), () => {
      const back = first.map(value => exact(self.props, value))
      if (String(e.values(self.props)) === String(back)) return
      if (self.props.value === undefined) own = out(back)
      self.render()
      self.props.onChange?.(out(back))
    }),
  }
  const first = e.values(self.props)
  return e
}

/** One native range input. */
export const range = (h, p, e, i, value, more) => h('input', {
  key: i, ref: e.hold[i], type: 'range', className: 'ui-slider-input', min: p.min, max: p.max, step: loose(p, value) ? 'any' : p.step, value, onKeyDown: e.keys[i],
  disabled: p.disabled || undefined, 'aria-describedby': p['aria-describedby'], 'aria-invalid': p.invalid || p['aria-invalid'] ? 'true' : undefined,
  'aria-valuetext': say(p)(value), onChange: e.on[i], onPointerDown: e.press, onPointerUp: e.release, onPointerCancel: e.release, onBlur: e.release, ...more,
})
export const root = (p, self, name, more) => ({
  ref: self.root, className: cls(name, p), 'data-width': p.width, 'data-disabled': p.disabled ? '' : undefined,
  'data-invalid': p.invalid || p['aria-invalid'] ? '' : undefined, ...more,
})
// The value is read from the input, so the text beside it is for the eye only.
export const readout = (h, p, text, room) => p.readout === false ? null : h('span', { key: 'o', className: 'ui-slider-value', 'aria-hidden': 'true', 'data-room': room() }, text)
const marks = (h, p) => p.marks?.length ? h('span', { key: 'm', className: 'ui-slider-marks', 'aria-hidden': 'true' }, p.marks.map((mark, i) => h('span', { key: i }, mark))) : null

export function view(p, h, self) {
  const e = self.e, [value] = e.values(p), steps = p.look === 'steps'
  return h('div', root(p, self, 'ui-slider', { 'data-look': steps ? 'steps' : undefined, 'data-vertical': p.vertical ? '' : undefined }),
    range(h, p, e, 0, value, {
      id: p.id, name: p.name, 'aria-label': p.label, 'aria-labelledby': p['aria-labelledby'], 'aria-orientation': p.vertical ? 'vertical' : undefined,
      ...(steps ? { className: 'ui-slider-input rp-range', style: { '--rp-at': String(share(value, p)), '--rp-steps': String(Math.max(1, Math.round((p.max - p.min) / stride(p)))) } } : null),
    }),
    readout(h, p, say(p)(value), () => e.room(p, () => stops(p, 200).map(value => say(p)(value)), snap(p, value) === value && p.step !== 'any' ? '' : String(say(p)(value)))),
    p.vertical ? null : marks(h, p))
}

export const defaults = { min: 0, max: 100, step: 1 }
export const definition = { view, make: /* @__PURE__ */ engine(false), defaults }
export const slider = /* @__PURE__ */ dom(definition)
export { share }
