// The days of a calendar: math, names and keys, for monthCalendar in inputs.js and for date-range.js.
// A day is a 'YYYY-MM-DD' string of the local calendar. It is counted in UTC, where every day has 24 hours, so a
// change of clocks cannot move it. Only today() reads the local clock.
const DAY = 864e5
export const pad = n => String(n).padStart(2, '0')
const iso = date => date.getUTCFullYear() + '-' + pad(date.getUTCMonth() + 1) + '-' + pad(date.getUTCDate())
const at = (year, month, day) => new Date(Date.UTC(year, month, day))

/** The Date at midnight UTC of a day. Anything but a day that exists throws. */
export function parse(value) {
  const match = /^([1-9]\d{3})-(\d\d)-(\d\d)$/.exec(value)
  const date = match && at(+match[1], match[2] - 1, +match[3])
  if (!date || iso(date) !== value) throw new RangeError('Expected YYYY-MM-DD')
  return date
}
export function today() {
  const now = new Date
  return iso(at(now.getFullYear(), now.getMonth(), now.getDate()))
}
export const addDays = (value, days) => iso(new Date(parse(value).getTime() + days * DAY))
/** The same day of another month, or its last day where that month is shorter. */
export function addMonths(value, months) {
  const date = parse(value), year = date.getUTCFullYear(), month = date.getUTCMonth() + months
  return iso(at(year, month, Math.min(at(year, month + 1, 0).getUTCDate(), date.getUTCDate())))
}
export const monthStart = value => value.slice(0, 8) + '01'
export function monthEnd(value) {
  const date = parse(value)
  return iso(at(date.getUTCFullYear(), date.getUTCMonth() + 1, 0))
}
/** Days from one day to another: 0 for the same day. */
export const daysFrom = (from, to) => Math.round((parse(to) - parse(from)) / DAY)
/** The place of a day in its week: 0 for the first day. `weekStart` is 0 for Sunday, 1 for Monday. */
export const weekday = (value, weekStart = 1) => (parse(value).getUTCDay() - weekStart + 7) % 7

// Regions whose week starts on Sunday or Saturday, for an engine that cannot say it.
const SUNDAY = /^(AS|BR|BS|BT|BW|BZ|CA|CO|DM|DO|ET|GT|GU|HK|HN|ID|IL|IN|JM|JP|KE|KH|KR|LA|MH|MM|MO|MT|MX|MZ|NI|NP|PA|PE|PH|PK|PR|PT|PY|SA|SG|SV|TH|TT|TW|UM|US|VE|VI|WS|YE|ZA|ZW)$/
const SATURDAY = /^(AE|AF|BH|DJ|DZ|EG|IQ|IR|JO|KW|LY|OM|QA|SD|SY)$/
/** The first day of the week in a language tag: 0 Sunday to 6 Saturday. */
export function weekStartOf(tag) {
  const locale = new Intl.Locale(tag)
  const info = locale.getWeekInfo?.() || locale.weekInfo
  if (info) return info.firstDay % 7
  const region = locale.maximize().region
  return SUNDAY.test(region) ? 0 : SATURDAY.test(region) ? 6 : 1
}

const formats = new Map
/** A date format of a language, for the Date that parse() gives. Always the Gregorian calendar of the grid. */
export function dateFormat(tag, options) {
  const key = tag + JSON.stringify(options)
  let format = formats.get(key)
  if (!format) formats.set(key, format = new Intl.DateTimeFormat(tag, { ...options, timeZone: 'UTC', calendar: 'gregory' }))
  return format
}

/**
 * The day a key leads to in the ARIA date picker pattern, or null for another key: arrows by day and week, Home and
 * End in the week, Page keys by month and with Shift by year.
 */
export function keyDay(value, event, weekStart = 1) {
  const days = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key]
  const place = () => weekday(value, weekStart)
  const next = days ? addDays(value, days)
    : event.key === 'Home' ? addDays(value, -place())
      : event.key === 'End' ? addDays(value, 6 - place())
        : event.key === 'PageUp' || event.key === 'PageDown' ? addMonths(value, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1))
          : null
  // The years a day can be written in.
  return next && next.length === 10 && next >= '1000' ? next : null
}
