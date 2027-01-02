import { runs } from './chart-samples.js'

export function stackedMeter(label, segments, { tone } = {}) {
  const visible = segments.filter(s => Number.isFinite(s.value) && s.value > 0)
  const track = document.createElement('div')
  track.className = 'rd-stacked-meter'
  track.dataset.component = 'StackedMeter'
  track.setAttribute('aria-label', [label, ...visible.map(s => s.description)].join(', '))
  track.setAttribute('role', 'img')
  // Normalise to keep a full track even when the sum of all fractions is below one.
  const peak = visible.reduce((max, s) => Math.max(max, s.value), 0)
  for (const { value, color, description } of visible) {
    const bar = document.createElement('span')
    bar.style.flex = value / peak + ' 1 0%'
    bar.style.backgroundColor = tone === 'neutral' ? 'var(--ui-tertiary)' : color
    bar.title = description
    track.append(bar)
  }
  return track
}

const svgElement = (tag, { className, 'data-component': component, ...attributes }, ...children) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  if (className) el.setAttribute('class', className)
  for (const name in attributes) el.setAttribute(name, attributes[name])
  el.append(...children)
  if (component) el.dataset.component = component
  return el
}
export function sparkline(label, values, style = 'line', create = svgElement, options = {}) {
  if (typeof create !== 'function') { options = create; create = svgElement }
  const { partialIndex } = options
  if (style !== 'line' && style !== 'bars') throw new RangeError('Expected line or bars')
  if (!values.length || !values.every(n => n === null || Number.isFinite(n))) throw new RangeError('Expected finite samples')
  const data = values.filter(Number.isFinite), min = Math.min(...data), max = Math.max(...data)
  if (style === 'bars' && min < 0) throw new RangeError('Expected nonnegative counts')
  const step = 120 / values.length, marks = []
  if (style === 'bars') {
    values.forEach((value, i) => {
      if (value === null) return
      const height = max ? 30 * (value / max) : 0
      marks.push(create('rect', { x: String((i + 0.1) * step), width: String(step * 0.8), height: String(height),
        y: String(31 - height), fill: 'currentColor', ...(i === partialIndex ? { opacity: '.5' } : {}) }))
    })
  } else {
    const x = i => String(values.length === 1 ? 60 : 2 + i * 116 / (values.length - 1))
    const y = i => String(max === min ? 16 : 29 - 26 * ((values[i] - min) / (max - min)))
    const dot = i => create('circle', { cx:x(i), cy:y(i), r:'2', fill:'currentColor' })
    const line = (group, extra) => create('polyline', {points:group.map(i => x(i)+','+y(i)).join(' '), ...extra})
    const { groups, tail } = runs(values, partialIndex)
    for (const group of groups) {
      if (group.length > 1) marks.push(line(group))
      else if (group[0] !== partialIndex) marks.push(values.length === 1 ? create('polyline', {points:'2,16 118,16'}) : dot(group[0]))
    }
    if (tail) {
      if (tail.length === 2) marks.push(line(tail, { className:'rd-incomplete' }))
      marks.push(create('line', { x1:x(partialIndex), x2:x(partialIndex), y1:'0', y2:'32', stroke:'currentColor', className:'rd-incomplete' }), dot(partialIndex))
    }
  }
  const desc = values.map((n,i) => (n ?? 'Unknown') + (i === partialIndex ? ' so far' : '')).join(', ')
  return create('svg', { className: 'rd-trend', 'data-component': 'Sparkline', viewBox: '0 0 120 32', role: 'img', 'aria-label': label },
    create('desc', {}, desc), ...marks)
}
