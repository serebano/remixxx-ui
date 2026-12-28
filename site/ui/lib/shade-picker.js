// Shade picker: any colour from an area (how strong, how bright) and a hue bar. Each is a slider for keys, pointer and touch.
// It stands where the host puts it, in a popover as a rule. One definition on core.js; styles are in shade-picker.css.
import { dom } from './core.js'
import { cls } from './spinner.js'

const HEX = /^#?(?:[\da-f]{3}){1,2}$/i
/** '#ABC', 'abc' and '#aabbcc' as '#AABBCC'; anything else is black. */
const clean = text => {
  if (!HEX.test(text)) return '#000000'
  const s = text.replace('#', '')
  return '#' + (s.length === 3 ? s.replace(/./g, '$&$&') : s).toUpperCase()
}
/** Hue 0 to 360, saturation and brightness 0 to 1, as '#RRGGBB'. */
export function hexOf(h, s, v) {
  return '#' + [5, 3, 1].map(n => {
    const k = (n + h / 60) % 6
    return Math.round((v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255).toString(16).padStart(2, '0')
  }).join('').toUpperCase()
}
export function hsvOf(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const v = Math.max(r, g, b), d = v - Math.min(r, g, b)
  const h = !d ? 0 : v === r ? ((g - b) / d + 6) % 6 : v === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, v ? d / v : 0, v]
}

const unit = x => Math.min(1, Math.max(0, x))
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }

export function make(self) {
  // The hue and the strength are kept beside the colour: black and grey name neither, and the thumbs must not jump.
  // own is the last input made here: a host may hand its colour back late, and grey or black alone would lose the hue.
  let at, shown, came, own, drag = null
  const sent = new Set() // colours handed out that have not come back
  const e = {
    read(p) {
      const given = clean(String(p.value ?? shown ?? p.defaultValue ?? ''))
      const news = given !== came
      came = given
      if (given !== shown) {
        const to = hsvOf(shown = given)
        // A colour of the host's own that has a hue ends the memory of the input made here.
        if (news && to[1] && to[2] && given !== own?.hex && !sent.delete(given)) { own = null; sent.clear() }
        const [h, s] = own?.at ?? at ?? to
        at = given === own?.hex ? own.at : [to[1] && to[2] ? to[0] : h, to[2] ? to[1] : s, to[2]]
      }
      return at
    },
    set(next) {
      if (self.props.disabled || String(next) === String(at)) return
      const hex = hexOf(...next), moved = hex !== shown
      at = next
      shown = hex
      own = { hex, at: next }
      if (moved) { sent.add(hex); self.props.onChange?.(hex) }
      self.render()
    },
    point(event, part) {
      const box = event.currentTarget.getBoundingClientRect()
      const x = unit((event.clientX - box.left) / box.width), y = unit((event.clientY - box.top) / box.height)
      e.set(part ? [x * 360, at[1], at[2]] : [at[0], x, 1 - y])
    },
    down: [0, 1].map(part => event => {
      if (event.button > 0 || self.props.disabled) return
      event.preventDefault()
      drag = event.pointerId
      event.currentTarget.focus({ preventScroll: true })
      event.currentTarget.setPointerCapture?.(drag)
      e.point(event, part)
    }),
    move: [0, 1].map(part => event => { if (drag === event.pointerId) e.point(event, part) }),
    up(event) { if (drag === event.pointerId) drag = null },
    key: [0, 1].map(part => event => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const [h, s, v] = at, far = event.shiftKey || event.key === 'PageUp' || event.key === 'PageDown'
      const arrow = event.key === 'PageUp' ? [part ? 1 : 0, 1] : event.key === 'PageDown' ? [part ? -1 : 0, -1] : ARROWS[event.key]
      const end = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : null
      if (!arrow && end === null) return
      event.preventDefault()
      const step = far ? .1 : .01, round = x => Math.round(x * 1000) / 1000
      if (part) e.set([end !== null ? end * 360 : Math.min(360, Math.max(0, h + (arrow[0] || arrow[1]) * (far ? 10 : 1))), s, v])
      else e.set([h, end ?? unit(round(s + arrow[0] * step)), end !== null ? v : unit(round(v + arrow[1] * step))])
    }),
  }
  return e
}

export function view(p, h, self) {
  const e = self.e, [hue, s, v] = e.read(p), words = { color: 'Color', hue: 'Hue', shade: (s, v) => 'Saturation ' + s + '%, brightness ' + v + '%', ...p.labels }
  const colour = hexOf(hue, s, v), pure = hexOf(hue, 1, 1)
  const part = (i, name, more, x, y, fill) => h('div', {
    key: i, className: i ? 'ui-shade-hue' : 'ui-shade-area', role: 'slider', tabIndex: p.disabled ? -1 : 0, 'aria-label': name,
    'aria-disabled': p.disabled ? 'true' : undefined, ...more,
    onPointerDown: e.down[i], onPointerMove: e.move[i], onPointerUp: e.up, onPointerCancel: e.up, onKeyDown: e.key[i],
  }, h('span', { className: 'ui-shade-thumb', style: { left: x, top: y, background: fill } }))
  const percent = x => Math.round(x * 100)
  return h('div', {
    ref: self.root, id: p.id, className: cls('ui-shade', p), role: 'group', 'aria-label': p.label, 'data-disabled': p.disabled ? '' : undefined,
    style: { '--ui-shade-hue': pure },
  },
    // The area takes the focus when the picker opens in a popover or a dialog.
    part(0, words.color, { 'data-autofocus': '', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent(s), 'aria-valuetext': words.shade(percent(s), percent(v)) }, s * 100 + '%', (1 - v) * 100 + '%', colour),
    part(1, words.hue, { 'aria-valuemin': 0, 'aria-valuemax': 360, 'aria-valuenow': Math.round(hue) }, hue / 3.6 + '%', '50%', pure))
}

export const definition = { view, make }
export const shadePicker = /* @__PURE__ */ dom(definition)
