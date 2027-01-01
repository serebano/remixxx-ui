// Date range: a button that shows the chosen period and a modal pop-up with the presets of the host, a calendar
// for the first and the last day, Cancel and Apply. One definition on core.js; the days, their names and the keys
// are those of calendar.js, as in monthCalendar. Styles are in date-range.css.
import { addDays, addMonths, dateFormat, daysFrom, keyDay, monthEnd, monthStart, parse, today, weekStartOf, weekday } from './calendar.js'
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labelsFor, locale } from './labels.js'
import { modal } from './modal.js'
import { actionData, cls } from './spinner.js'

/** From this width two months stand side by side. The same number is in date-range.css. */
const WIDE = '(min-width: 520px)'
const MARGIN = 8

function make(self) {
  // `draft` is what the pop-up shows and Apply takes. `cursor` is the day the keys are on, `first` the first of the
  // months shown, `point` the day under the pointer. `want` is where the focus goes after the next render.
  let own = self.props.defaultValue ?? null, open = false, wide = false, media = null, want = null, said = ''
  let draft = {}, cursor, first, point = null
  // What stands in the two fields while a person types there; null shows the day of the draft.
  let text = { from: null, to: null }
  // The options of the last view: React renders one before self.props has the new options. DOM code may act before a render.
  const given = () => self.dom ? self.props : e.p
  const value = () => given().value !== undefined ? given().value : own
  const words = () => labelsFor(given().labels)
  const tag = () => given().locale || locale()
  const start = () => given().weekStart ?? weekStartOf(tag())
  const now = () => given().today || today()
  const count = () => wide ? 2 : 1
  const full = day => dateFormat(tag(), { dateStyle: 'long' }).format(parse(day))
  // A day in figures, in the order of the language: what the fields show and read.
  const figures = () => dateFormat(tag(), { year: 'numeric', month: '2-digit', day: '2-digit', numberingSystem: 'latn' })
  const short = day => figures().format(parse(day))
  // The day a person wrote, or null: YYYY-MM-DD, or three numbers in the order of the language with anything between them.
  // A year of two figures is of this century. A day that does not exist (31 April) is no day.
  const read = written => {
    const value = written.trim()
    let parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value)?.slice(1)
    if (!parts) {
      const numbers = value.split(/\D+/).filter(Boolean)
      if (numbers.length !== 3 || /[^\d\s./\-,]/.test(value)) return null
      const order = figures().formatToParts(parse('2024-01-07')).map(part => part.type).filter(type => type === 'year' || type === 'month' || type === 'day')
      parts = ['year', 'month', 'day'].map(type => numbers[order.indexOf(type)])
      if (parts[0].length <= 2) parts[0] = String(2000 + +parts[0])
    }
    const day = parts[0].padStart(4, '0') + '-' + parts[1].padStart(2, '0') + '-' + parts[2].padStart(2, '0')
    try { parse(day) } catch { return null }
    return day
  }
  const show = () => { self.render(); self.flush() }

  // The preset with the days of a period: the one it names, else the first with these days.
  const matching = range => {
    const those = given().presets?.filter(item => item.from === range.from && item.to === range.to)
    return those?.find(item => item.id === range.preset) || those?.[0]
  }
  // Why this day is outside what there is, or ''.
  const outside = day => {
    const { min, max } = given()
    return min && day < min ? words().beforeFirstDate(full(min)) : max && day > max ? words().afterLastDate(full(max)) : ''
  }
  const tooLong = (from, to) => given().maxDays && Math.abs(daysFrom(from, to)) >= given().maxDays ? words().periodTooLong(given().maxDays) : ''
  // Why a whole period cannot be applied, or ''.
  const problem = range => outside(range.from) || outside(range.to) || tooLong(range.from, range.to)
  // Why a day cannot be chosen now. With only a first day, the longest period counts too.
  const why = day => outside(day) || (draft.from && !draft.to ? tooLong(draft.from, day) : '')

  // The keys stay in the months that hold a day of the limits.
  const lowest = () => given().min ? monthStart(given().min) : '1000-01-01'
  const highest = () => given().max ? monthEnd(given().max) : '9999-12-31'
  const clamp = day => day < lowest() ? lowest() : day > highest() ? highest() : day
  // Moves the shown months as little as it takes to hold the cursor.
  const follow = () => {
    const month = monthStart(cursor)
    if (month < first) first = month
    else if (month > addMonths(first, count() - 1)) first = addMonths(month, 1 - count())
  }
  // Shows a period: its last day in the last month, so that what lies before is in view.
  const reveal = day => {
    cursor = clamp(day)
    first = monthStart(cursor)
    if (wide && first > lowest()) first = addMonths(first, -1)
  }

  const widen = () => {
    wide = media.matches
    if (wide && first >= monthStart(highest()) && first > lowest()) first = addMonths(first, -1)
    follow()
    show()
  }
  const close = () => {
    if (!open) return
    open = false
    want = 'button'
    media?.removeEventListener('change', widen)
    show()
    given().onOpenChange?.(false)
  }
  // Under the button, else above it, else as low as the window allows. It never leaves the window, also when the page
  // behind scrolls the button out of it.
  const place = () => {
    const [button, pop] = self.el.children, view = self.el.ownerDocument.defaultView
    const from = button.getBoundingClientRect(), width = pop.offsetWidth, height = pop.offsetHeight
    const across = self.el.ownerDocument.documentElement.clientWidth, down = view.innerHeight
    const rtl = view.getComputedStyle(self.el).direction === 'rtl'
    const left = Math.max(MARGIN, Math.min(rtl ? from.right - width : from.left, across - width - MARGIN))
    let top = from.bottom + 4
    if (top + height > down - MARGIN) top = from.top - 4 - height >= MARGIN ? from.top - 4 - height : down - MARGIN - height
    top = Math.max(MARGIN, Math.min(top, down - MARGIN - height))
    pop.style.left = left + 'px'
    pop.style.top = top + 'px'
  }
  const replace = event => { if (open && (event.type !== 'scroll' || !self.el.children[1].contains(event.target))) place() }
  const watch = (root, on) => {
    const view = root.ownerDocument.defaultView, act = on ? 'addEventListener' : 'removeEventListener'
    view?.[act]('resize', replace)
    view?.[act]('scroll', replace, { capture: true, passive: true })
  }

  const e = {
    p: self.props, value, matching, words, tag, start, now, why, problem, outside, full, short, read,
    state: () => ({ open, wide, draft, cursor, first, point, said, text, lowest: lowest(), highest: highest() }),
    open() {
      // A pop-up of an element that is not on the page cannot open.
      if (open || given().disabled || !self.el?.isConnected) return
      const view = self.el.ownerDocument.defaultView, range = value()
      media = view.matchMedia?.(WIDE) || null
      wide = media ? media.matches : false
      media?.addEventListener('change', widen)
      // A preset whose days have moved on since is no longer the one chosen.
      draft = range ? { from: range.from, to: range.to, preset: matching(range)?.id === range.preset ? range.preset : undefined } : {}
      point = null
      said = ''
      text = { from: null, to: null }
      reveal(draft.to || draft.from || now())
      open = true
      want = 'day'
      show()
      given().onOpenChange?.(true)
    },
    close,
    toggle() { open ? close() : e.open() },
    pick(day) {
      cursor = day
      want = 'day'
      said = why(day)
      if (!said) {
        if (!draft.from || draft.to) draft = { from: day }
        else draft = day < draft.from ? { from: day, to: draft.from } : { from: draft.from, to: day }
        text = { from: null, to: null }
      }
      show()
    },
    // The fields. While a person types, the field keeps what they wrote.
    typing(which, written) { text = { ...text, [which]: written }; show() },
    // Leaving a field or Return there takes the day, by the rules of the calendar: the limits, the longest period, and
    // the first day before the last. A day that cannot be taken changes nothing, stays in the field and says why.
    typed(which) {
      const written = text[which]
      if (written === null) return
      const day = written.trim() ? read(written) : null
      if (!written.trim() || day === draft[which]) { text = { ...text, [which]: null }; said = ''; return void show() }
      let next = which === 'from' ? { from: day, to: draft.to } : { from: draft.from, to: day }
      // A new first day that the last day does not fit starts a new period, as a press on a day does.
      if (day && which === 'from' && next.to && (next.to < day || tooLong(day, next.to))) next = { from: day }
      said = !day ? words().dateInvalid(short(now()))
        : outside(day) || (which === 'to' && !next.from ? words().chooseFirstDay
          : next.to && next.to < next.from ? words().lastBeforeFirst : next.to ? tooLong(next.from, next.to) : '')
      if (!said) {
        draft = next.to ? next : { from: next.from }
        text = { ...text, [which]: null }
        point = null
        reveal(day)
      }
      show()
    },
    fieldKey(which, event) {
      if (event.key !== 'Enter' || event.isComposing) return
      event.preventDefault()
      if (!event.repeat) e.typed(which)
    },
    preset(item) {
      said = problem(item)
      if (!said) {
        draft = { from: item.from, to: item.to, preset: item.id }
        text = { from: null, to: null }
        reveal(item.to)
      }
      show()
    },
    month(by) {
      if (by < 0 ? first <= lowest() : addMonths(first, count() - 1) >= monthStart(highest())) return
      first = addMonths(first, by)
      // The day of the keys comes along, so that Tab lands in a month that is shown.
      cursor = clamp(addMonths(cursor, by))
      follow()
      said = ''
      show()
    },
    key(event) {
      if (event.altKey || event.metaKey || event.ctrlKey) return
      // In a page from right to left the next day stands on the left.
      const turn = self.el.ownerDocument.defaultView.getComputedStyle(self.el).direction === 'rtl' && { ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key]
      const day = keyDay(cursor, { key: turn || event.key, shiftKey: event.shiftKey }, start())
      if (!day) return
      event.preventDefault()
      cursor = clamp(day)
      point = null
      said = ''
      follow()
      want = 'day'
      show()
    },
    // The focus came here by Tab or by a screen reader: the keys start from this day.
    at(day) {
      if (cursor === day && point === null) return
      cursor = day
      point = null
      show()
    },
    over(day) {
      if (point === day) return
      point = day
      show()
    },
    apply() {
      const { from, to, preset } = draft
      if (!from || !to || problem(draft)) return
      const range = preset ? { from, to, preset } : { from, to }
      own = range
      close()
      const action = given().action
      action ? given().onChange?.(range, { action, args: range }) : given().onChange?.(range)
    },
    escape(event) {
      if (event.key !== 'Escape' || event.isComposing) return
      event.preventDefault()
      event.stopPropagation()
      close()
    },
    // The platform asked to close (a back gesture), or closed it. An event of a dialog around this one is not ours.
    cancel(event) {
      if (event.target !== self.el.children[1]) return
      event.preventDefault?.()
      if (!event.target.open || event.type === 'cancel') close()
    },
    // A press that starts and ends outside the panel is a press on the page behind: it cancels.
    down(event) { e.outer = event.target === self.el.children[1] },
    click(event) {
      if (e.outer && event.target === self.el.children[1]) close()
      e.outer = false
    },
    commit() {
      const root = self.el
      if (!root) return
      const [button, pop] = root.children
      if (open && given().disabled) return void close()
      if (open) {
        if (!pop.open) {
          modal(pop)
          watch(root, true)
        }
        place()
        if (want === 'day') pop.querySelector('.ui-date-day[tabindex="0"]')?.focus({ preventScroll: true })
      } else if (pop.open) {
        watch(root, false)
        pop.close()
        if (want === 'button') button.focus({ preventScroll: true })
      }
      want = null
    },
    attach(root) {
      return () => {
        media?.removeEventListener('change', widen)
        watch(root, false)
        const pop = root.children[1]
        open = false
        if (pop?.open) pop.close()
      }
    },
    handle: {
      open() { e.open() },
      close() { close() },
    },
  }
  return e
}

function month(h, e, state, index, of) {
  const { draft, cursor, point, lowest, highest } = state, words = e.words(), tag = e.tag(), weekStart = e.start()
  const from = addMonths(state.first, index), id = of.id + '-m' + index
  const format = options => dateFormat(tag, options)
  const long = format({ weekday: 'long' }), short = format({ weekday: 'narrow' }), spoken = format({ dateStyle: 'full' }), number = format({ day: 'numeric' })
  // Sunday 7 January 2024 is the start of a week of names.
  const names = Array.from({ length: 7 }, (_, i) => parse(addDays('2024-01-07', (weekStart + i) % 7)))
  // While only the first day is chosen, the days up to the pointed one are marked.
  const pointed = point || cursor
  const end = draft.to || (draft.from && !e.why(pointed) ? pointed : draft.from)
  const low = draft.from && (end < draft.from ? end : draft.from), high = draft.from && (end < draft.from ? draft.from : end)
  const lead = weekday(from, weekStart), length = +monthEnd(from).slice(8), now = e.now()
  const cell = i => {
    const n = i - lead + 1
    if (n < 1 || n > length) return h('td', { key: 'e' + i })
    const day = from.slice(0, 8) + String(n).padStart(2, '0'), blocked = e.why(day), marked = !!low && day >= low && day <= high
    const name = [spoken.format(parse(day)), day === draft.from ? words.firstDay : '', day === draft.to ? words.lastDay : '', blocked].filter(Boolean).join(', ')
    return h('td', {
      key: day, role: 'gridcell', 'aria-selected': marked ? 'true' : 'false', 'data-in': marked ? '' : undefined,
      'data-low': marked && day === low ? '' : undefined, 'data-high': marked && day === high ? '' : undefined,
    }, h('button', {
      type: 'button', className: 'ui-date-day', tabIndex: day === cursor ? 0 : -1, 'data-day': day, 'aria-label': name, title: blocked || undefined,
      'aria-disabled': blocked ? 'true' : undefined, 'aria-current': day === now ? 'date' : undefined,
      onClick: () => e.pick(day), onFocus: () => e.at(day), onPointerEnter: () => e.over(day),
    }, number.formatToParts(parse(day)).find(part => part.type === 'day').value))
  }
  const arrow = (by, glyphName, label, off) => h('button', {
    type: 'button', className: 'r-button r-only ui-date-arrow', 'data-tone': 'ghost', 'data-by': String(by), tabIndex: 0, 'aria-label': label,
    'aria-disabled': off ? 'true' : undefined, onClick: () => e.month(by),
  }, glyph(h, glyphName, 16))
  return h('div', { key: 'm' + index, className: 'ui-date-month' },
    h('div', { key: 'h', className: 'ui-date-head' },
      index === 0 ? arrow(-1, 'chevronLeft', words.previousMonth, state.first <= lowest) : h('span', { key: 'a' }),
      h('span', { key: 't', id, className: 'ui-date-title', 'aria-live': 'polite' }, format({ year: 'numeric', month: 'long' }).format(parse(from))),
      index === of.count - 1 ? arrow(1, 'chevronRight', words.nextMonth, from >= monthStart(highest)) : h('span', { key: 'b' })),
    h('table', { key: 'g', className: 'ui-date-grid', role: 'grid', 'aria-labelledby': id, onKeyDown: e.key },
      h('thead', { key: 'h' }, h('tr', null, ...names.map((date, i) => h('th', { key: i, scope: 'col', abbr: long.format(date), 'aria-label': long.format(date) }, short.format(date))))),
      // Always six weeks, so that the buttons under the months never move.
      h('tbody', { key: 'b' }, ...Array.from({ length: 6 }, (_, row) => h('tr', { key: row }, ...Array.from({ length: 7 }, (_, i) => cell(row * 7 + i)))))))
}

// Every day of the options is checked before anything is drawn: a wrong one never shows as another day.
function check(p, range) {
  for (const day of [p.min, p.max, p.today]) if (day) parse(day)
  for (const one of [range, ...p.presets || []]) if (one && daysFrom(one.from, one.to) < 0) throw new RangeError('The last day is before the first')
}

/** The text of the button: the name of the preset that is chosen, else the dates. */
function period(e, range) {
  if (!range) return { text: e.words().chooseDates }
  const preset = e.matching(range)
  const format = dateFormat(e.tag(), { dateStyle: 'medium' }), a = parse(range.from), b = parse(range.to)
  const dates = format.formatRange(a, b)
  return { text: preset?.label || dates, dates, preset }
}

export function view(p, h, self) {
  const e = self.e
  e.p = p
  check(p, e.value())
  const words = e.words(), state = e.state(), shown = period(e, e.value()), { draft } = state
  let panel = null
  if (state.open) {
    const of = { id: self.id, count: state.wide ? 2 : 1 }
    const whole = draft.from && draft.to, wrong = whole ? e.problem(draft) : ''
    const summary = state.said || wrong || (!draft.from ? words.chooseFirstDay : !draft.to ? words.chooseLastDay
      : dateFormat(e.tag(), { dateStyle: 'medium' }).formatRange(parse(draft.from), parse(draft.to)) + ' · ' + words.dayCount(daysFrom(draft.from, draft.to) + 1))
    const reason = e.why(state.point || state.cursor)
    const off = !whole || !!wrong, chosen = whole ? e.matching(draft) : null
    panel = h('div', { key: 'p', className: 'ui-date-panel' },
      p.presets?.length ? h('div', { key: 'r', className: 'ui-date-presets', role: 'group', 'aria-label': words.datePresets },
        ...p.presets.map(item => {
          const blocked = e.problem(item)
          return h('button', {
            key: item.id, type: 'button', className: 'r-button ui-date-preset', 'data-tone': 'ghost', tabIndex: 0, 'data-preset': item.id,
            'aria-pressed': chosen?.id === item.id ? 'true' : 'false', 'aria-disabled': blocked ? 'true' : undefined,
            'aria-label': blocked ? item.label + ', ' + blocked : undefined, title: blocked || undefined, onClick: () => e.preset(item),
          }, item.label)
        })) : null,
      h('div', { key: 'c', className: 'ui-date-main' },
        p.fields === false ? null : h('div', { key: 'f0', className: 'ui-date-fields' }, ...['from', 'to'].map(which => {
          const name = which === 'from' ? words.firstDayField : words.lastDayField, written = state.text[which]
          return h('label', { key: which, className: 'ui-date-field' },
            h('span', { key: 'n', className: 'ui-date-field-name' }, name),
            h('input', {
              key: 'i', type: 'text', className: 'r-field ui-date-input', 'data-end': which, inputMode: 'numeric', autoComplete: 'off', spellCheck: 'false',
              value: written ?? (draft[which] ? e.short(draft[which]) : ''), placeholder: e.short(e.now()),
              'aria-invalid': written !== null && state.said ? 'true' : undefined, 'aria-describedby': self.id + '-s',
              onChange: event => e.typing(which, event.target.value), onBlur: () => e.typed(which), onKeyDown: event => e.fieldKey(which, event),
            }))
        })),
        h('div', { key: 'm', className: 'ui-date-months' }, ...Array.from({ length: of.count }, (_, i) => month(h, e, state, i, of))),
        // Read with the name of the day already: this line is for the eyes.
        h('div', { key: 'w', className: 'ui-date-why', 'aria-hidden': 'true' }, reason !== summary ? reason : ''),
        h('div', { key: 'f', className: 'ui-date-foot' },
          h('div', { key: 's', id: self.id + '-s', className: 'ui-date-summary', role: 'status' }, summary),
          h('div', { key: 'b', className: 'ui-date-actions' },
            h('button', { key: 'n', type: 'button', className: 'r-button ui-date-cancel', 'data-tone': 'outline', tabIndex: 0, onClick: e.close }, words.cancel),
            h('button', {
              key: 'a', type: 'button', className: 'r-button ui-date-apply', 'data-tone': 'primary', tabIndex: 0, 'aria-disabled': off ? 'true' : undefined,
              ...actionData(p.action, p.action && !off ? { from: draft.from, to: draft.to, preset: draft.preset } : undefined), onClick: e.apply,
            }, words.apply)))))
  }
  return h('div', { ref: self.root, id: p.id, className: cls('ui-date', p) },
    h('button', {
      key: 'b', type: 'button', className: 'r-button ui-date-button', 'data-tone': 'outline', tabIndex: 0, disabled: p.disabled || undefined,
      'aria-haspopup': 'dialog', 'aria-expanded': state.open ? 'true' : 'false', title: shown.preset ? shown.dates : undefined,
      'aria-label': p.label + ': ' + shown.text + (shown.preset ? ', ' + shown.dates : ''), onClick: e.toggle,
    }, h('span', { className: 'ui-date-text' }, shown.text), glyph(h, 'chevronDown', 14)), // the arrow of a select; date-range.css keeps its room of 16
    h('dialog', {
      key: 'd', className: 'ui-date-pop', 'aria-label': p.label, onKeyDown: e.escape, onCancel: e.cancel, onClose: e.cancel, onPointerDown: e.down, onClick: e.click,
    }, panel))
}

export const definition = { view, make }
export const dateRange = /* @__PURE__ */ dom(definition)
