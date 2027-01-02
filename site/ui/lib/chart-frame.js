import './held-key.js'
import { format } from './chart-plots.js'
// Local chart primitives. All text is inserted as text, including caller data.
const colors = ['var(--rc-blue)', 'var(--rc-green)', 'var(--rc-amber)', 'var(--rc-purple)']
const color = i => colors[i % colors.length]
function el(tag, name, ...children) {
  const node = document.createElement(tag)
  if (name) node.className = 'rc-' + name
  node.append(...children)
  return node
}
const box = (name, ...content) => el('div', name, ...content)
function svg(parent, tag, attrs) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value)
  parent.append(node)
  return node
}
function canvas(parent, width, height, fixed = false) {
  return svg(parent, 'svg', { viewBox: [0, 0, width, height].join(' '),
    preserveAspectRatio: fixed ? 'xMidYMid meet' : 'none', 'aria-hidden': true })
}
function key(label, i, paint = color(i)) {
  const point = el('i', 'dot')
  point.style.backgroundColor = paint
  return el('span', 'key', point, label)
}
function grid(root, maximum, unit) {
  return graph(root, [maximum,maximum/2,0].map(v=>format(v,unit)))
}
function graph(root, left, right) {
  const frame = box('frame')
  const scale = ticks => box('scale', ...ticks.map(v=>el('span','',v)))
  const container = box('graph',scale(left),frame)
  if (right) container.append(scale(right))
  root.append(container)
  const g = canvas(frame, 320, 132)
  for (const y of [0,33,66,99,132]) {
    svg(g,'line',{x1:0,x2:320,y1:y,y2:y,stroke:'var(--rx-border)','vector-effect':'non-scaling-stroke'})
  }
  return {frame,g}
}
function axis(frame, labels) {
  frame.append(box('axis', ...labels.map(t=>el('span','',t))))
}
// The pointer chooses what is under it, not where the thumb of the range would stand. Keys stay with the range.
function point(frame, cursor, pick) {
  frame.dataset.read = ''
  const inspect = event => {
    const rect = frame.getBoundingClientRect()
    if (!rect.width || cursor.disabled) return
    const next = pick(Math.max(0, Math.min(1, (event.clientX-rect.left)/rect.width)))
    if (cursor.valueAsNumber === next) return
    cursor.value = String(next)
    cursor.oninput()
  }
  frame.addEventListener('pointermove', inspect)
  frame.addEventListener('pointerdown', e => {
    if (e.button !== 0) return
    cursor.focus({preventScroll:true})
    frame.setPointerCapture?.(e.pointerId)
    inspect(e)
  })
}

export { color, el, box, svg, canvas, key, grid, graph, axis, point }
