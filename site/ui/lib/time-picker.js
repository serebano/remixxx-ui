// Time picker: a field that takes a typed time, with an arrow button for the list of times. One definition on core.js.
// The value is always 'HH:MM' of 24 hours. What is shown and what may be typed follow the language. The list has the
// look of a menu and is a list of options for the field, which keeps the focus. Styles are in time-picker.css.
import { dateFormat, pad } from './calendar.js'
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labelsFor, locale } from './labels.js'
import { cls } from './spinner.js'

const DAY = 1440, EDGE = 5
const write = minutes => pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
const read = value => {
  const [, h, m] = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value) || []
  if (!h) throw new RangeError('Expected a time as HH:MM')
  return h * 60 + +m
}
const formatOf = (tag, hour12) => dateFormat(tag, { timeStyle: 'short', ...(hour12 === undefined ? null : { hourCycle: hour12 ? 'h12' : 'h23' }) })
const at = minutes => new Date(minutes * 60000)

/** 'HH:MM' as people write it in a language. */
export const timeText = (value, tag = locale(), hour12) => formatOf(tag, hour12).format(at(read(value))).replace(/[\u202f\u00a0]/g, ' ')

/**
 * A typed time as 'HH:MM', or null. Takes the form of the language and the short ones: 9, 930, 9:30, 9.30, 9h30, 9pm.
 * On a clock of 12 hours a time without morning or afternoon keeps the half of the day of `near`, and 12 is noon.
 */
export function parseTime(text, { locale: tag = locale(), hour12, near } = {}) {
  const format = formatOf(tag, hour12), twelve = format.resolvedOptions().hour12
  const digits = [...new Intl.NumberFormat(tag, { useGrouping: false }).format(9876543210)].reverse()
  let s = [...text].map(c => digits.indexOf(c) < 0 ? c : digits.indexOf(c)).join('').normalize('NFKC').toLowerCase().trim()
  // The names of the parts of the day, by hour: two in most languages, up to seven in some.
  const half = formatOf(tag, true), names = Array.from({ length: 24 }, (_, hour) => half.formatToParts(at(hour * 60)).find(part => part.type === 'dayPeriod')?.value.normalize('NFKC').toLowerCase())
  const name = names.filter(one => one && s.includes(one)).sort((a, b) => b.length - a.length)[0]
  let late = -1
  if (name) { s = s.replace(name, ' '); late = names.indexOf(name) < 12 ? 0 : 1 }
  else s = s.replace(/^(\D*\d.*?)\s*([ap])(\.?\s?m\.?|\.)?$/, (_, time, letter) => { late = letter === 'p' ? 1 : 0; return time })
  // Only the signs this language writes between and around the numbers may be left, and the common ones.
  const signs = format.formatToParts(at(570)).filter(part => part.type === 'literal').map(part => part.value).join('').normalize('NFKC').toLowerCase()
  if ([...s.replace(/\d+/g, '')].some(c => !/[\s:.h]/.test(c) && !signs.includes(c))) return null
  const found = s.match(/\d+/g) || [], one = found.length === 1 && found[0]
  let h, m
  if (one && one.length < 3) [h, m] = [one, '0']
  else if (one && one.length < 5) [h, m] = [one.slice(0, -2), one.slice(-2)]
  else if (found.length === 2 && found[0].length < 3 && found[1].length === 2) [h, m] = found
  else return null
  const zero = h[0] === '0'
  h = +h; m = +m
  if (h > 23 || m > 59 || late === 0 && h > 12) return null
  if (late >= 0 && h < 13) {
    const hour = names.findIndex((one, i) => one === name && i % 12 === h % 12)
    h = name && hour >= 0 ? hour : h % 12 + late * 12
  }
  else if (late < 0 && twelve && !zero && h < 12 && near) h += read(near) < DAY / 2 ? 0 : 12
  return write(h * 60 + m)
}

// A time is one word when its field gets narrow, so a note beside it gives way first.
const word = text => text.replace(/ /g, '\u00a0')
// The longest time of a clock, once for each part of the day: digits are equally wide in the text that measures.
const widths = new Map
function longest(text, key) {
  if (!widths.has(key)) {
    const parts = new Map
    for (let hour = 0; hour < 24; hour++) {
      const time = text(write(hour * 60)), part = time.replace(/\p{Nd}+/gu, '')
      if (!(parts.get(part)?.length >= time.length)) parts.set(part, time)
    }
    widths.set(key, [...parts.values()].map(word))
  }
  return widths.get(key)
}

function make(self) {
  // `text` is what is being typed, or null. `on` is the marked time of the list, which the keys chose when `keys`.
  let own = self.props.defaultValue ?? '', open = false, focused = false, text = null, on = null, keys = false, bad = false
  let shown = false, reveal = '', select = false, memo = [], drop = null
  const given = () => self.dom ? self.props : e.p
  const value = () => given().value !== undefined ? given().value || '' : own
  const tag = () => given().locale || locale()
  const write12 = v => timeText(v, tag(), given().hour12)
  const show = () => { self.render(); self.flush() }
  const times = () => {
    const { step, min, max } = given(), key = [step, min, max].join()
    if (memo[0] !== key) {
      const low = min ? read(min) : 0, high = max ? read(max) : DAY - 1, list = []
      for (let t = low; t <= high + (high < low ? DAY : 0); t += step) list.push(write(t % DAY))
      memo = [key, list]
    }
    return memo[1]
  }
  // With a first time later than the last one the range goes over midnight.
  const overnight = () => { const { min, max } = given(); return !!min && !!max && min > max }
  const allowed = time => {
    const { min, max } = given()
    return overnight() ? time >= min || time <= max : !(min && time < min) && !(max && time > max)
  }
  // A bare hour keeps the half of the day there was. Where that one cannot be used, it is the other half.
  const typed = () => {
    for (const near of [value(), '00:00', '12:00']) {
      const time = parseTime(text, { locale: tag(), hour12: given().hour12, near })
      if (time && allowed(time)) return time
    }
    // On a clock of 12 hours a bare 12 is noon, or midnight where only that one can be used.
    const night = formatOf(tag(), given().hour12).resolvedOptions().hour12 && parseTime(text + ' am', { locale: tag(), hour12: true })
    return night && allowed(night) ? night : null
  }
  // The time of the list a time is nearest to: where the list opens and the keys start.
  const near = time => {
    const list = times()
    if (!time) return list.find(one => one >= '09:00') || list[0]
    const far = one => { const by = Math.abs(read(one) - read(time)); return overnight() ? Math.min(by, DAY - by) : by }
    return list.reduce((best, one) => far(one) < far(best) ? one : best, list[0])
  }
  const start = () => {
    if (open || given().disabled || !self.el?.isConnected || !times().length) return
    open = true
    on = near(text !== null && typed() || value())
    keys = false
    reveal = 'middle'
    watch(true)
  }
  const close = () => {
    if (!open) return
    open = keys = false
    watch(false)
  }
  const set = time => {
    text = null
    bad = false
    if (time === value()) return
    own = time
    given().onChange?.(time)
  }
  /** Takes the typed text. False when it is no time that may be chosen. Nothing typed leaves the time as it is. */
  const take = () => {
    if (text !== null && text.trim()) {
      const time = typed()
      if (!time) return false
      set(time)
    }
    text = null
    bad = false
    return true
  }
  const place = () => {
    const root = self.el, pop = root.lastElementChild, list = pop.firstElementChild, view = root.ownerDocument.defaultView
    const box = root.getBoundingClientRect(), style = view.getComputedStyle(list), gap = parseFloat(style.marginTop) || 0
    pop.style.setProperty('--ui-time-width', box.width + 'px')
    list.style.maxBlockSize = ''
    const height = list.offsetHeight, width = list.offsetWidth, across = root.ownerDocument.documentElement.clientWidth
    const below = view.innerHeight - box.bottom - 2 * gap, above = box.top - 2 * gap, up = height > below && above > below
    const tall = Math.min(height, Math.max(64, up ? above : below))
    list.style.maxBlockSize = tall + 'px'
    const left = style.direction === 'rtl' ? box.left : box.right - width
    list.style.left = Math.max(EDGE, Math.min(left, across - width - EDGE)) - gap + 'px'
    list.style.top = (up ? box.top - tall - 2 * gap : box.bottom) + 'px'
    const row = reveal && list.querySelector('[data-active]')
    if (row) {
      // The part the rows are seen through: without the border that cuts them, see time-picker.css.
      const low = row.offsetTop, high = low + row.offsetHeight, inner = list.clientHeight || tall, room = parseFloat(style.paddingTop) || 0
      // Whole points: WebKit drops a half, and the rows would stand lower there.
      if (reveal === 'middle') list.scrollTop = Math.ceil((low + high - inner) / 2)
      else if (low < list.scrollTop + room) list.scrollTop = low - room
      else if (high > list.scrollTop + inner - room) list.scrollTop = high - inner + room
    }
    reveal = ''
  }
  // What the field stands in may still move: a dialog that opens is a little smaller at first. When it stands, the list takes its place again.
  const settle = () => {
    const again = () => { if (open && shown) place() }
    // Each by itself: one without an end does not hold up the others.
    for (let node = self.el; node; node = node.parentElement || node.getRootNode().host) for (const one of node.getAnimations?.() ?? []) one.finished.then(again, () => {})
  }
  const moved = event => { if (open && (event.type !== 'scroll' || !self.el.lastElementChild.contains(event.target))) place() }
  const outside = event => { if (!self.el.contains(event.target)) { close(); show() } }
  function watch(yes) {
    drop?.abort()
    drop = null
    if (!yes) return
    drop = new AbortController
    const page = self.el.ownerDocument, view = page.defaultView, signal = drop.signal
    page.addEventListener('pointerdown', outside, { capture: true, signal })
    page.addEventListener('scroll', moved, { capture: true, passive: true, signal })
    view.addEventListener('resize', moved, { signal })
  }
  const field = () => self.el.querySelector('input')
  const move = by => {
    const list = times(), from = list.indexOf(on), to = Math.abs(by) === 1 ? (from + by + list.length) % list.length : Math.max(0, Math.min(list.length - 1, from + by))
    on = list[to]
    keys = true
    reveal = 'near'
  }

  // The event does not leave a shadow root, so it is heard at the root the field is in after each change.
  let heard = null
  const hear = root => {
    if (root === heard) return
    heard?.removeEventListener('reset', reset)
    heard = root
    heard?.addEventListener('reset', reset)
  }
  // The form empties its fields after this event. The default comes back in the text and in what the form sends.
  const reset = event => {
    if (event.defaultPrevented || !field() || field().form !== event.target) return
    own = given().defaultValue ?? ''
    text = null
    bad = false
    close()
    show()
  }

  const e = {
    p: self.props, value, longest: () => longest(e.text, tag() + given().hour12), times, text: write12,
    state: () => ({ open, on, bad, focused, keys, shown: text ?? (value() ? write12(value()) : '') }),
    type(event) {
      text = event.target.value
      bad = keys = false
      const time = typed()
      if (open && time) { on = near(time); reveal = 'middle' }
      show()
    },
    focus(event) {
      if (event.target !== field() || focused) return
      focused = select = true
      show()
    },
    blur(event) {
      if (event.relatedTarget && self.el.contains(event.relatedTarget) || !focused) return
      focused = false
      // What is no time goes: the field shows the time there is.
      if (!take()) { text = null; bad = false }
      close()
      show()
    },
    // The field keeps the focus. Around its text a press reaches it too.
    down(event) {
      if (event.target === field() || event.button) return
      event.preventDefault()
      if (!event.target.closest('button, [role=listbox]') && !given().disabled) field().focus()
    },
    press() {
      if (open) close()
      else {
        start()
        // On a touch screen the field would bring up the keyboard over the list.
        if (!self.el.ownerDocument.defaultView.matchMedia?.('(pointer: coarse)').matches) field().focus()
      }
      show()
    },
    choose(time) {
      set(time)
      close()
      select = focused
      show()
    },
    over(time) {
      if (on === time && !keys) return
      on = time
      keys = false
      show()
    },
    key(event) {
      if (event.isComposing || event.nativeEvent?.isComposing || event.metaKey || event.ctrlKey) return
      const step = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[event.key]
      if (step) {
        if (event.key[0] === 'P' && !open) return
        event.preventDefault()
        if (event.altKey) event.key === 'ArrowUp' ? close() : start()
        else if (!open) { start(); keys = open }
        else move(event.key[0] === 'P' ? step * Math.max(1, Math.round(60 / given().step)) : step)
      } else if (event.altKey) return
      else if (event.key === 'Enter') {
        // With nothing typed and no list, Return belongs to the form.
        if (!open && text === null) return
        event.preventDefault()
        if (keys && on) set(on)
        else if (!take()) { bad = true; return show() }
        close()
        select = focused
      } else if (event.key === 'Escape') {
        if (!open && text === null) return
        event.preventDefault()
        event.stopPropagation()
        text = null
        bad = false
        close()
        select = focused
      } else return
      show()
    },
    commit() {
      const root = self.el, pop = root?.lastElementChild
      if (!root) return
      hear(root.getRootNode())
      // A form is not sent with a text that is no time. What a reset of the form puts back is the text there is.
      field().setCustomValidity?.(bad ? root.querySelector('[role=alert]').textContent : '')
      field().defaultValue = field().value
      if (open && given().disabled) { close(); return void show() }
      if (open) {
        const first = !shown
        if (first) try { pop.showPopover?.() } catch {}
        shown = true
        place()
        if (first) settle()
      } else if (shown) {
        shown = false
        try { pop.hidePopover?.() } catch {}
      }
      if (select) { select = false; if (field() === root.ownerDocument.activeElement) field().select() }
    },
    attach() { return () => { open = shown = false; watch(false); hear(null) } },
    handle: {
      focus(options) { field()?.focus(options) },
      open() { start(); show() },
      close() { close(); show() },
    },
  }
  return e
}

export function view(p, h, self) {
  const e = self.e
  e.p = p
  if (!(p.step >= 1 && p.step <= 720 && Number.isInteger(p.step))) throw new RangeError('Expected a step of 1 to 720 minutes')
  for (const time of [e.value(), p.min, p.max]) if (time) read(time)
  const { open, on, bad, focused, keys, shown } = e.state(), words = labelsFor(p.labels), id = self.id, list = id + '-l', wrong = bad || p['aria-invalid'] && p['aria-invalid'] !== 'false'
  const note = p.note && e.value() ? ' ' + p.note : '', rest = e.value() ? word(e.text(e.value())) + note : p.placeholder || ''
  const times = open ? e.times() : []
  return h('div', {
    ref: self.root, className: cls('ui-time', p), 'data-open': open ? '' : undefined, 'data-invalid': wrong ? '' : undefined, 'data-disabled': p.disabled ? '' : undefined,
    onMouseDown: e.down, onKeyDown: e.key, onFocus: e.focus, onBlur: e.blur,
  },
    h('span', { key: 'v', className: 'ui-time-value' },
      // As wide as its longest time, in every engine: these two give the width and the field lies over them.
      h('span', { key: 's', className: 'ui-time-size', 'aria-hidden': 'true' }, rest.length > shown.length ? rest : word(shown) || '\u00a0'),
      h('span', { key: 'w', className: 'ui-time-size ui-time-longest', 'aria-hidden': 'true' }, [...e.longest().map(time => time + (p.note ? ' ' + p.note : '')), p.placeholder || ''].join('\n')),
      h('input', {
        key: 'i', id: p.id, className: 'ui-time-input', type: 'text', size: 1, role: 'combobox', value: focused ? shown : shown && shown + note, placeholder: p.placeholder,
        autoComplete: 'off', spellCheck: 'false', 'aria-label': p.label, 'aria-autocomplete': 'none', 'aria-haspopup': 'listbox', 'aria-expanded': String(open), 'aria-controls': list,
        'aria-activedescendant': open && on ? id + '-' + on : undefined, 'aria-invalid': wrong ? 'true' : undefined, 'aria-required': p.required || p['aria-required'] ? 'true' : undefined,
        'aria-describedby': p['aria-describedby'], 'aria-errormessage': bad ? id + '-e' : undefined, required: p.required || undefined, disabled: p.disabled || undefined, onChange: e.type,
      })),
    // A form gets the value, not the text of a language.
    p.name ? h('input', { key: 'n', type: 'hidden', name: p.name, value: e.value(), disabled: p.disabled || undefined }) : null,
    h('button', {
      key: 'b', type: 'button', className: 'ui-time-arrow', tabIndex: -1, 'aria-label': p.label, 'aria-haspopup': 'listbox', 'aria-expanded': String(open), 'aria-controls': list,
      disabled: p.disabled || undefined, onClick: e.press,
    }, glyph(h, 'chevronDown', 14)),
    h('span', { key: 'e', id: id + '-e', className: 'ui-spoken', role: 'alert' }, bad ? words.timeInvalid(e.text(e.value() || '09:30')) : ''),
    h('div', { key: 'p', className: 'ui-menu-root ui-time-pop', popover: 'manual' },
      h('div', { key: 'l', id: list, className: 'ui-menu', role: 'listbox', 'aria-label': p.label, 'data-keys': keys ? '' : undefined },
        ...times.map(time => h('div', {
          key: time, id: id + '-' + time, className: 'ui-menu-item', role: 'option', 'aria-selected': String(time === e.value()), 'data-time': time, 'data-active': time === on ? '' : undefined,
          onPointerMove: () => e.over(time), onClick: () => e.choose(time),
        },
          h('span', { key: 't', className: 'ui-menu-text' }, e.text(time)),
          time === e.value() ? h('span', { key: 'c', className: 'ui-menu-mark', 'data-mark': 'check', 'aria-hidden': 'true' }, glyph(h, 'check', 14)) : null)))))
}

export const defaults = { step: 15 }
export const definition = { view, make, defaults }
export const timePicker = /* @__PURE__ */ dom(definition)
