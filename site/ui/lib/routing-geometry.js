import { drawWire, index, place } from './canvas-engine.js'
import { fit, labels } from './cluster-geometry.js'

export const widths = { message: 196, reading: 176, kinds: 236, difficulty: 236, rules: 236,
  criteria: 212, destinations: 272, fallback: 212, answer: 212 }

export function boxes(nodes, top, cards, positions, parts, width) {
  const compact = width < 1240
  const columns = [...(compact ? [['message', 'reading']] : [['message'], ['reading']]),
    ['kinds', 'difficulty', 'rules'], ['criteria'], ['destinations'], ['answer', 'fallback']]
  const gaps = compact ? [56, 64, 64, 64] : [48, 56, 64, 64, 64]
  const result = new Map(nodes.map(({ id }) => {
    const el = cards.get(id)
    return [id, { el, width: widths[id], height: el.offsetHeight }]
  }))
  const gap = col => col[0] === 'kinds' ? 16 : 46
  const heights = columns.map(col => col.reduce((sum, id) => sum + result.get(id).height, (col.length - 1) * gap(col)))
  const max = Math.max(...heights)
  let x = 0
  columns.forEach((col, i) => {
    let y = Math.round((max - heights[i]) / 2)
    for (const id of col) {
      const box = result.get(id)
      Object.assign(box, positions.get(id) || { x, y })
      y += box.height + gap(col)
    }
    x += Math.max(...col.map(id => widths[id])) + (gaps[i] || 0)
  })
  return result
}

// Row anchors are relative to the card, independent of the current world transform.
export function path(link, cards, rows) {
  const a = cards.get(link.from), b = cards.get(link.to)
  const mid = box => box.y + box.height / 2
  const row = (box, key) => {
    const el = rows.get(key)
    return el ? box.y + el.offsetTop + el.offsetHeight / 2 : mid(box)
  }
  if (link.from === 'fallback' || link.from === 'message' && b.x < a.x + a.width) {
    const down = mid(a) < mid(b)
    const p0 = [a.x + a.width / 2, a.y + (down ? a.height : 0)]
    const p1 = [b.x + b.width / 2, b.y + (down ? 0 : b.height)]
    const y = (p0[1] + p1[1]) / 2
    return { p0, p1, c0: [p0[0], y], c1: [p1[0], y] }
  }
  const y = link.header ? b.y + 28 : row(b, link.end)
  const start = link.align ? Math.max(a.y + 16, Math.min(y, a.y + a.height - 16)) : row(a, link.start)
  const x = a.x + a.width, bend = Math.max(20, (b.x - x) / 2)
  return { p0: [x, start], p1: [b.x, y], c0: [x + bend, start], c1: [b.x - bend, y] }
}

function drawEdges(root, scene, cards) {
  const lines = index(root, 'edge'), words = index(root, 'word'), rows = index(root, 'row')
  const captions = []
  for (const link of scene.links) {
    const edge = path(link, cards, rows)
    drawWire(lines.get(link.id), edge, words.get(link.id), captions)
  }
  labels(captions)
  for (const caption of captions) place(caption.el, caption)
  return captions
}

// Nonmodal menus are positioned after applying the world transform. They
// never take space from the graph, including on a manually panned canvas.
export function overlay(root) {
  const pop = root.querySelector('dialog')
  const side = pop.dataset.pop === 'allowLine'
  const anchor = side ? root.querySelector('[data-target]') : index(root, 'part').get(pop.dataset.anchor)
  const origin = root.getBoundingClientRect()
  const scale = origin.width ? root.clientWidth / origin.width : 1
  const a = anchor?.getBoundingClientRect() || origin
  const right = root.clientWidth - 8, bottom = root.clientHeight - 8
  pop.style.maxHeight = (bottom - 8) + 'px'
  const w = pop.offsetWidth, h = pop.offsetHeight
  const left = (a.left - origin.left) * scale, top = (a.top - origin.top) * scale
  let x = side ? (a.right - origin.left) * scale + 8 : left
  if (side && x + w > right) x = left - w - 8
  let y = side ? top - 8 : (a.bottom - origin.top) * scale + 6
  if (!side && y + h > bottom && top - 6 - h >= 8) y = top - 6 - h
  place(pop, { x: Math.max(8, Math.min(right - w, x)), y: Math.max(8, Math.min(bottom - h, y)) })
}

const focusRoom = room => ({
  left: room.left - 16, right: room.right + 16, top: room.top - 8, bottom: room.bottom + 4,
})

export const geometry = {
  narrow: 760, boxes, drawEdges, focusRoom,
  handles: target => target.closest('[data-row], .add'),
  fit(bounds, room) {
    // The routing bar ends 12px above the graph. Leave the open band visible
    // above the dock in the reference frames, giving it up in short embeds.
    const reserve = Math.min(86, Math.max(0, room.bottom - room.top - 300))
    const area = focusRoom(room)
    area.bottom -= reserve
    const view = fit(bounds, area)
    const top = Math.min(...bounds.map(b => b.y))
    const bottom = Math.max(...bounds.map(b => b.y + b.height))
    view.x = Math.round(view.x)
    view.y = Math.round(Math.max(area.top - top * view.k, (area.top + area.bottom - (top + bottom) * view.k) / 2))
    return view
  },
}
