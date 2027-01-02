// Charts with one definition for both forms: bar list, heatmap, funnel and histogram. charts.js draws them inside chart(), react-charts.js
// as components. A part says how much there is, what one mark reads and how it is drawn. The reading is the same for
// all: one tab stop, arrow keys, the pointer, and a tooltip with the full name and the values. Styles are in charts.css.
const numbers = {}
const number = (n, digits = 2) => (numbers[digits] ??= new Intl.NumberFormat('en-US', {maximumFractionDigits: digits})).format(n)
export const format = (n, unit = '', digits) => unit === '$' ? '$' + number(n, digits) : number(n, digits) + unit
export const sum = values => values.reduce((a, b) => a + b, 0)
const peak = values => values.reduce((a, b) => Math.max(a, b), 1)
/** The end of a scale: a round number at or over the largest value. `even` keeps its middle a whole number. */
export function ceiling(top, even) {
  const base = 10 ** Math.floor(Math.log10(top)) / 2, end = Math.ceil(top / base) * base
  return Math.min(Number.MAX_VALUE, even ? 2 * Math.ceil(end / 2) : end)
}
const clamp = (n, max) => Math.max(0, Math.min(max, n))
/** A share of a whole. What is there is never written as nothing, and a part never as the whole. */
export function share(part, whole) {
  const ratio = whole > 0 ? part / whole : 0
  return ratio > 0 && ratio < .005 ? '<1%' : ratio > .995 && ratio < 1 ? '>99%' : number(Math.round(ratio * 100)) + '%'
}

export function check(condition, detail) {
  if (!condition) throw new RangeError('Invalid chart ' + detail)
}
export function list(items, name, length) {
  check(Array.isArray(items) && (length === undefined ? items.length : items.length === length), name + ' length')
  return items
}
export function samples(items, name, length, max = Infinity) {
  for (const v of list(items, name, length)) check(Number.isFinite(v) && v >= 0 && v <= max, name === 'values' ? 'value' : name + ' value')
}
const words = (items, name) => {
  check(Array.isArray(items), name + ' length')
  for (const v of items) check(typeof v === 'string' && v.trim(), name)
}
function series(p) {
  words(p.labels, 'labels')
  samples(p.values, 'values', p.labels.length)
}

// Where a key leads: along a list or a row of columns, or through the cells of a matrix without leaving its row.
function target(event, at, rows, cols) {
  const rtl = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1, last = rows * cols - 1
  const side = event.key === 'ArrowRight' ? rtl : event.key === 'ArrowLeft' ? -rtl : 0
  const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0
  const ends = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : -1
  if (rows === 1 || cols === 1) return ends >= 0 ? ends * last : side || down ? clamp(at + (side || (rows === 1 ? -down : down)), last) : -1
  const row = Math.floor(at / cols), col = at % cols
  if (ends >= 0) return event.ctrlKey ? ends * last : row * cols + ends * (cols - 1)
  return side ? row * cols + clamp(col + side, cols - 1) : down ? clamp(row + down, rows - 1) * cols + col : -1
}

/** The reading of one instance: which mark, and whether it is shown. */
export function make(self) {
  let old, marks
  const e = {
    at: 0, on: false,
    show(at, on) {
      if (at === e.at && on === e.on) return
      e.at = at
      e.on = on
      self.render()
    },
    // The marks stay as they are while only the reading moves.
    marks(p, draw) {
      if (!old || Object.keys({ ...old, ...p }).some(key => !Object.is(old[key], p[key]))) { old = p; marks = draw() }
      return marks
    },
  }
  return e
}

// A place on the grid for what lies over it. Its ends are written out: auto would reach to the edge of the plot.
const line = (row, from = 1, to = -1) => `${row} / ${from} / ${row + 1} / ${to}`
// The one tab stop. `lines` are the marks, `place` gives the grid area of a mark and of its tooltip.
function reading(part, p, h, self, name, style) {
  const e = self.e, [rows, cols] = part.size(p), at = clamp(e.at, rows * cols - 1), [title, ...values] = part.read(p, at)
  const under = event => { const mark = event.target.closest?.('[data-at]'); if (mark) e.show(+mark.getAttribute('data-at'), true) }
  const { mark, tip, side } = part.place(p, at)
  return h('div', {
    key: 'read', className: 'rc-read ' + name, style, role: 'slider', tabIndex: 0, 'aria-label': p.cursorLabel || p.label,
    'aria-valuemin': 0, 'aria-valuemax': rows * cols - 1, 'aria-valuenow': at, 'aria-valuetext': [title, ...values].join(', '),
    onPointerMove: under, onPointerDown: under,
    onPointerLeave(event) { if (event.currentTarget !== event.currentTarget.ownerDocument.activeElement) e.show(at, false) },
    onFocus() { e.show(at, true) }, onBlur() { e.show(at, false) },
    onKeyDown(event) {
      if (event.altKey || event.metaKey) return
      const next = event.key === 'Escape' && e.on ? at : target(event, at, rows, cols)
      if (next < 0) return
      event.preventDefault()
      // Escape closes the tooltip and not the dialog around the chart.
      if (event.key === 'Escape') event.stopPropagation()
      e.show(next, event.key !== 'Escape')
    },
  },
  ...e.marks(p, () => part.marks(p, h)),
  e.on ? h('i', { key: 'on', className: 'rc-on', style: { gridArea: mark } }) : null,
  e.on ? h('span', { key: 'tip', className: 'rc-tip', 'data-side': side, style: { gridArea: tip } },
    h('strong', null, title), ...values.map(text => h('span', null, text))) : null)
}

/** The plot of a part, or its empty text. */
export const plot = part => (p, h, self) => {
  const [rows, cols] = part.size(p), some = rows * cols > 0, name = [p.label, p.note].filter(Boolean).join(' · ')
  return h('div', { key: 'plot', className: 'rc-plot', 'data-kind': p.kind || part.kind, role: 'group', 'aria-label': name },
    some ? part.draw(p, h, (...rest) => reading(part, p, h, self, ...rest)) : h('div', { className: 'rc-pending', role: 'status' }, p.empty ?? 'No data yet'))
}
export function table(p, h) {
  const tr = (row, head) => h('tr', null, ...row.map((v, i) => h(head || !i ? 'th' : 'td', head || !i ? { scope: head ? 'col' : 'row' } : null, String(v))))
  return h('div', { className: 'rc-scroll', tabIndex: 0 }, h('table', { className: 'rc-table', 'aria-label': p.label },
    h('thead', null, tr(p.headers, true)), h('tbody', null, ...p.rows.map(row => tr(row)))))
}
/** The React form: the plot with its data table, without the headline of chart(). */
export const figure = part => ({
  // What is not drawn keeps no state: data that comes back starts with a closed table and without a tooltip.
  make: self => Object.assign(make(self), { open: false, commit() {
    const p = self.props, [rows, cols] = part.size(p), some = rows * cols > 0
    if (!some) self.e.on = false
    if (!some || p.table === false) self.e.open = false
  } }),
  view(p, h, self) {
    part.check(p)
    const [rows, cols] = part.size(p), e = self.e
    const flip = event => { e.open = event.currentTarget.open; self.render() }
    return h('figure', { ref: self.root, id: p.id, className: 'rc-chart' + (p.className ? ' ' + p.className : ''), 'data-component': part.name },
      plot(part)(p, h, self),
      rows * cols && p.table !== false ? h('details', { key: 'data', className: 'rc-details', onToggle: flip },
        h('summary', null, e.open ? 'Hide data' : 'View data'), e.open ? table({ label: p.label, ...part.table(p) }, h) : null) : null)
  },
})

export const bars = {
  kind: 'ranked', name: 'BarList',
  check(p) {
    series(p)
    check(p.tone === undefined || p.tone === 'neutral', 'bar tone')
  },
  size: p => [p.values.length, 1],
  read: (p, i) => [p.labels[i], format(p.values[i], p.unit), share(p.values[i], sum(p.values)) + ' of the total'],
  place: (p, i) => ({ mark: line(i + 1), tip: line(i + 1), side: (i < p.values.length / 2 ? 'below' : 'above') + ' end' }),
  table: p => ({ headers: ['Label', 'Value', 'Share'], rows: p.labels.map((label, i) => [label, format(p.values[i], p.unit), share(p.values[i], sum(p.values))]) }),
  draw: (p, h, read) => read(p.tone === 'neutral' ? 'rc-bars rc-neutral' : 'rc-bars', p.share ? { gridTemplateColumns: 'fit-content(45%) minmax(0,1fr) max-content max-content' } : undefined),
  marks(p, h) {
    const max = peak(p.values), total = sum(p.values)
    return p.labels.flatMap((label, i) => {
      const at = { 'data-at': i }
      return [
        h('span', { key: 'l' + i, className: 'rc-name', ...at }, label),
        h('div', { key: 't' + i, className: 'rc-track', ...at }, h('span', { className: 'rc-fill', style: { width: p.values[i] / max * 100 + '%' } })),
        h('span', { key: 'v' + i, className: 'rc-value', ...at }, format(p.values[i], p.unit)),
        p.share ? h('span', { key: 's' + i, className: 'rc-value rc-share', ...at }, share(p.values[i], total)) : null,
      ]
    })
  },
}

// The narrowest figure, in the steps of charts.css, in which something this wide has room.
const room = width => width <= 310 ? undefined : width <= 480 ? 's' : width <= 640 ? 'm' : width <= 900 ? 'l' : 'xl'
export const cells = {
  kind: 'heatmap', name: 'Heatmap',
  check(p) {
    words(p.rows, 'rows')
    words(p.columns, 'columns')
    list(p.matrix, 'matrix', p.rows.length)
    for (const row of p.matrix) samples(row, 'matrix row', p.columns.length)
    check(p.columnNames === undefined || p.columnNames === 'all' || (Number.isInteger(p.columnNames) && p.columnNames > 1), 'column names')
  },
  size: p => [p.rows.length, p.columns.length],
  read: (p, i) => [p.columns[i % p.columns.length] + ' · ' + p.rows[Math.floor(i / p.columns.length)], format(p.matrix[Math.floor(i / p.columns.length)][i % p.columns.length], p.unit)],
  place(p, i) {
    const n = p.columns.length, row = Math.floor(i / n), col = i % n, end = col >= n / 2
    return { mark: line(row + 2, col + 2, col + 3), tip: end ? line(row + 2, 1, col + 3) : line(row + 2, col + 2), side: (row < p.rows.length / 2 ? 'below' : 'above') + (end ? ' end' : '') }
  },
  table: p => ({ headers: ['Period', ...p.rows], rows: p.columns.map((label, j) => [label, ...p.matrix.map(row => format(row[j], p.unit))]) }),
  draw(p, h, read) {
    const max = peak(p.matrix.flat())
    return [
      read('rc-matrix', { gridTemplateColumns: 'fit-content(34%) repeat(' + p.columns.length + ', minmax(0,1fr))' }),
      h('div', { key: 'ramp', className: 'rc-ramp', 'aria-hidden': 'true' }, p.numbers ? format(0, p.unit) : 'Less',
        ...[0, 25, 50, 75, 100].map(v => h('div', { className: 'rc-cell', style: { '--rc-intensity': v + '%' } })), p.numbers ? format(max, p.unit) : 'More'),
    ]
  },
  marks(p, h) {
    const n = p.columns.length, max = peak(p.matrix.flat()), wanted = p.columnNames === 'all' ? n : p.columnNames ?? 2
    const side = Math.min(100, 8 + 6.5 * p.rows.reduce((a, row) => Math.max(a, row.length), 0))
    const name = (key, text, area, more) => h('span', { key, className: 'rc-column-name', style: { gridArea: area }, ...more }, text)
    // First and last name as drawn; more names stand where they have room, else only these two.
    const step = wanted > 2 ? Math.ceil(n / wanted) : 0, out = []
    if (step) {
      const need = side + n / step * (10 + 6.5 * p.columns.reduce((a, label) => Math.max(a, label.length), 0))
      for (let j = 0; j + step <= n; j += step) out.push(name('n' + j, p.columns[j], `1 / ${j + 2} / auto / span ${step}`, { 'data-room': room(need), 'data-each': step === 1 ? '' : undefined }))
      if (room(need)) out.push(...ends(room(need)))
    } else out.push(...ends())
    function ends(less) {
      const half = Math.max(1, Math.floor(n / 2))
      return [name('first', p.columns[0], n > 1 ? `1 / 2 / auto / span ${half}` : '1 / 2 / auto / -1', { 'data-less': less }),
        n > 1 ? name('last', p.columns[n - 1], `1 / ${half + 2} / auto / -1`, { 'data-less': less, 'data-end': '' }) : null]
    }
    const shown = p.numbers ? p.matrix.map(row => row.map(v => format(v))) : null
    const fits = shown && room(side + n * (9 + 6.5 * shown.flat().reduce((a, text) => Math.max(a, text.length), 0)))
    p.rows.forEach((row, i) => {
      out.push(h('span', { key: 'r' + i, className: 'rc-day', style: { gridRow: String(i + 2), gridColumn: '1' } }, row))
      p.matrix[i].forEach((v, j) => {
        const deep = v ? 18 + v / max * 82 : 0
        out.push(h('div', { key: i + '.' + j, className: 'rc-cell', 'data-at': i * n + j, 'data-deep': shown && deep > 58 ? deep >= 88 ? 'full' : 'half' : undefined, style: { gridArea: `${i + 2} / ${j + 2}`, '--rc-intensity': deep + '%' } },
          shown ? h('span', { className: 'rc-number', 'data-room': fits }, shown[i][j]) : null))
      })
    })
    return out
  },
}

// A step against the first one and against the one before it. The first step has nothing to be compared with.
const kept = (p, i) => i ? p.values[0] > 0 ? share(p.values[i], p.values[0]) : '—' : ''
const passed = (p, i) => i ? p.values[i - 1] > 0 ? share(p.values[i], p.values[i - 1]) : '—' : ''
export const steps = {
  kind: 'funnel', name: 'Funnel', check: series,
  size: p => [p.values.length, 1],
  read: (p, i) => [p.labels[i], format(p.values[i], p.unit), ...(i ? [kept(p, i) + ' of ' + p.labels[0]] : []), ...(i > 1 ? [passed(p, i) + ' of ' + p.labels[i - 1]] : [])],
  place: (p, i) => ({ mark: line(i + 1), tip: line(i + 1), side: i < p.values.length / 2 ? 'below' : 'above' }),
  table: p => ({ headers: ['Step', 'Value', 'Of the first', 'Of the one before'], rows: p.labels.map((label, i) => [label, format(p.values[i], p.unit), kept(p, i), passed(p, i)]) }),
  draw: (p, h, read) => read('rc-steps'),
  marks(p, h) {
    const n = p.values.length, scale = 99 / peak(p.values)
    return p.values.flatMap((v, i) => {
      const a = scale * v, b = scale * (p.values[i + 1] ?? v), at = { 'data-at': i }
      return [
        h('svg', { key: 's' + i, ...at, viewBox: '0 0 200 40', preserveAspectRatio: 'none', 'aria-hidden': 'true', style: { gridArea: line(i + 1, 1, 2) } },
          h('polygon', { points: [[100 - a, 0], [100 + a, 0], [100 + b, 37], [100 - b, 37]].map(point => point.join(',')).join(' '), fill: 'var(--rc-blue)', opacity: String(1 - .52 * i / n) })),
        h('div', { key: 'm' + i, className: 'rc-metric', ...at, style: { gridArea: line(i + 1, 2, 3) } }, h('span', { className: 'rc-name' }, p.labels[i]),
          h('span', { className: 'rc-amount' }, h('strong', null, format(v, p.unit)), h('span', { className: 'rc-value rc-share' }, kept(p, i)))),
      ]
    })
  },
}

// Two digits, or as many as keep an edge apart from its neighbours.
function edge(p, i, unit) {
  const v = p.edges[i], gap = Math.min(v - (p.edges[i - 1] ?? -Infinity), (p.edges[i + 1] ?? Infinity) - v)
  return p.formatEdge ? p.formatEdge(v) : format(v, unit, Math.max(2, Math.min(20, 1 - Math.floor(Math.log10(gap)))))
}
// Columns of one width, one for each range, on the frame of the column chart. The words under them stand at the edges.
export const ranges = {
  kind: 'histogram', name: 'Histogram',
  check(p) {
    samples(p.values, 'values', p.values?.length ? undefined : 0)
    if (!p.values.length) return
    list(p.edges, 'edges', p.values.length + 1)
    check(p.edges.every((v, i) => Number.isFinite(v) && (!i || v > p.edges[i - 1])), 'edge value')
  },
  size: p => [1, p.values.length],
  read: (p, i) => [edge(p, i, p.rangeUnit === '$' ? '$' : '') + ' to ' + edge(p, i + 1, p.rangeUnit), format(p.values[i], p.unit), share(p.values[i], sum(p.values)) + ' of the total'],
  place(p, i) {
    const n = p.values.length, end = i >= n / 2
    return { mark: line(1, i + 1, i + 2), tip: n < 3 ? line(1) : end ? line(1, 1, i + 1) : line(1, i + 2), side: 'inside' + (end ? ' end' : '') }
  },
  table: p => ({ headers: ['Range', 'Value', 'Share'], rows: p.values.map((_, i) => ranges.read(p, i).map((text, j) => j === 2 ? share(p.values[i], sum(p.values)) : text)) }),
  draw(p, h, read) {
    const n = p.values.length, top = ceiling(peak(p.values), p.values.every(Number.isInteger)), names = p.edges.map((_, i) => edge(p, i, p.rangeUnit))
    // As many edges as have room at 320 px, evenly, and always the last one.
    const most = Math.max(1, Math.floor(250 / (12 + 6.5 * names.reduce((a, text) => Math.max(a, text.length), 0))))
    const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000].find(step => n / step <= most) ?? n
    return h('div', { key: 'graph', className: 'rc-graph' },
      h('div', { className: 'rc-scale', 'aria-hidden': 'true' }, ...[top, top / 2, 0].map(v => h('span', null, format(v, p.unit)))),
      h('div', { className: 'rc-frame' },
        h('svg', { viewBox: '0 0 320 132', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
          ...[0, 33, 66, 99, 132].map(y => h('line', { x1: 0, x2: 320, y1: y, y2: y, stroke: 'var(--rx-border)', vectorEffect: 'non-scaling-stroke' }))),
        read('rc-columns', { gridTemplateColumns: `repeat(${n}, minmax(0,1fr))` }),
        h('div', { className: 'rc-axis', 'aria-hidden': 'true' }, ...names.flatMap((text, i) => i === n || (i % step === 0 && n - i >= step)
          ? [h('span', { key: i, className: 'rc-tick', style: { left: i / n * 100 + '%' }, 'data-end': i === n ? '' : undefined }, text)] : []))))
  },
  marks(p, h) {
    const top = ceiling(peak(p.values), p.values.every(Number.isInteger))
    return p.values.map((v, i) => h('div', { key: i, className: 'rc-column', 'data-at': i }, h('span', { style: { height: v / top * 100 + '%' } })))
  },
}
