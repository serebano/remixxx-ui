// Each row uses the same coordinates. A zero-length interval is an event.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

function text(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Invalid timeline ' + field)
  return value
}

function view(p, h, self) {
  const { rows, domain, formatTime = String, formatDuration = String } = p
  const title = text(p.label, 'label')
  const props = {
    ref: rootRef(p, self), id: p.id, className: cls('ui-timeline', p),
    'data-component': 'Timeline', 'aria-label': title,
  }
  if (!Array.isArray(rows)) throw new TypeError('Invalid timeline rows')
  if (rows.length || domain !== undefined) {
    if (!Array.isArray(domain) || domain.length !== 2 || !Number.isFinite(domain[0]) ||
        !Number.isFinite(domain[1]) || !(domain[1] > domain[0]) || !Number.isFinite(domain[1] - domain[0])) {
      throw new RangeError('Invalid timeline domain')
    }
  }
  const heading = h('h2', { className: 'ui-timeline-title' }, title)
  if (!rows.length) return h('figure', props, heading,
    h('p', { className: 'ui-timeline-empty' }, text(p.empty, 'empty')))

  const [min, max] = domain
  const percent = value => value / (max - min) * 100 + '%'
  const time = value => text(formatTime(value), 'time')
  const scale = p.scale === undefined ? time(min) + ' → ' + time(max) : text(p.scale, 'scale')
  const names = p.legend ?? { phase: 'Phase', accent: 'Highlight', event: 'Event' }
  const used = new Set()
  const items = Array.from(rows, (row, index) => {
    if (!row || !Number.isFinite(row.start) || !Number.isFinite(row.end) ||
        row.start < min || row.end < row.start || row.end > max) throw new RangeError('Invalid timeline row ' + index)
    if (row.tone !== undefined && row.tone !== 'phase' && row.tone !== 'accent') throw new TypeError('Invalid timeline tone')
    const point = row.start === row.end
    const tone = point ? 'event' : row.tone ?? 'phase'
    used.add(tone)
    const length = row.end - row.start
    const style = { '--ui-timeline-start': percent(row.start - min) }
    if (!point) style['--ui-timeline-length'] = percent(length)
    return h('li', { key: index, className: 'ui-timeline-row', 'data-tone': tone },
      h('bdi', { className: 'ui-timeline-offset' }, time(row.start)),
      h('span', { className: 'ui-timeline-track' },
        h('i', { className: 'ui-timeline-bar', 'aria-hidden': 'true', style }),
        h('span', { className: 'ui-timeline-label' },
          h('bdi', null, text(row.label, 'row label')),
          h('span', { className: 'ui-spoken' }, ', ' + text(names[tone], 'legend'))),
        !point && h('bdi', { className: 'ui-timeline-duration' }, '(' + text(formatDuration(length), 'duration') + ')')))
  })
  return h('figure', props,
    h('div', { className: 'ui-timeline-heading' }, heading, h('small', null, scale)),
    h('ol', { className: 'ui-timeline-list', role: 'list' }, items),
    h('figcaption', { className: 'ui-timeline-legend' },
      ['phase', 'accent', 'event'].filter(tone => used.has(tone)).map(tone =>
        h('span', { key: tone, 'data-tone': tone }, h('i', { 'aria-hidden': 'true' }), names[tone]))))
}

export const definition = { view }
export const timeline = /* @__PURE__ */ dom(definition)
