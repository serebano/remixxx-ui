// World coordinates before pan and zoom. Only moved nodes override automatic positions.
const point = p => Number.isFinite(p?.x) && Number.isFinite(p?.y)
const limit = k => Math.max(.3, Math.min(1.6, k))

export function restore(layout, nodes) {
  const positions = new Map()
  if (layout?.version !== 1) return { positions }
  for (const { id } of nodes) {
    const p = layout.nodes?.[id]
    if (point(p) && Object.hasOwn(layout.nodes, id)) positions.set(id, { x: p.x, y: p.y })
  }
  const v = layout.view
  return { positions, view: point(v) && Number.isFinite(v.k) && v.k > 0 ? { x: v.x, y: v.y, k: limit(v.k) } : undefined }
}

export function arrange(nodes, top, height, positions) {
  const below = nodes.filter(node => node !== top)
  const clearance = Math.max(0, ...below.map(n => Math.ceil((n.satellites?.length || 0) / 2))) * 44
  const spots = new Map([[top.id, { x: Math.max(0, (below.length - 1) * 150), y: 0 }]])
  below.forEach(({ id }, i) => spots.set(id, { x: i * 300, y: height + 112 + clearance }))
  for (const [id, spot] of positions) if (spots.has(id)) spots.set(id, spot)
  return spots
}

export function fit(bounds, room) {
  const left = Math.min(...bounds.map(r => r.x)), top = Math.min(...bounds.map(r => r.y))
  const w = Math.max(...bounds.map(r => r.x + r.width)) - left
  const h = Math.max(...bounds.map(r => r.y + r.height)) - top
  const k = Math.max(.3, Math.min(1, (room.right - room.left) / (w || 1), (room.bottom - room.top) / (h || 1)))
  return { k, x: (room.left + room.right - w * k) / 2 - left * k,
    y: Math.max(room.top, (room.bottom - h * k) / 2) - top * k }
}

export function zoom(view, by, x, y) {
  const k = limit(view.k * by), f = k / view.k
  return { x: x - (x - view.x) * f, y: y - (y - view.y) * f, k }
}

// Facing edges between rows, adjacent sides for neighbours, under the row for longer routes.
export function curve(a, b, fa, fb, shift = 0) {
  const { x: ax, y: ay, width: aw, height: ah } = a, { x: bx, y: by, width: bw, height: bh } = b
  if (ay < by + bh && by < ay + ah) {
    const right = bx > ax, gap = right ? bx - ax - aw : ax - bx - bw
    if (gap < aw) { const y = Math.max(ay, by) + Math.min(ah, bh) / 2 + shift, p0 = [right ? ax + aw : ax, y], p1 = [right ? bx : bx + bw, y], half = (p1[0] - p0[0]) / 2; return { p0, p1, c0: [p0[0] + half, y], c1: [p1[0] - half, y] } }
    const out = right ? 44 : -44, p0 = [ax + aw / 2 + out, ay + ah], p1 = [bx + bw / 2 - out, by + bh], deep = Math.max(p0[1], p1[1]) + 64 + Math.abs(shift) * 2
    return { p0, p1, c0: [p0[0], deep], c1: [p1[0], deep] }
  }
  const down = ay < by, p0 = [ax + aw * fa + shift, down ? ay + ah : ay], p1 = [bx + bw * fb + shift, down ? by : by + bh], bend = Math.max(36, Math.abs(p1[1] - p0[1]) / 2) * (down ? 1 : -1)
  return { p0, p1, c0: [p0[0], p0[1] + bend], c1: [p1[0], p1[1] - bend] }
}
const at = (e, t) => [0, 1].map(i => (1 - t) ** 3 * e.p0[i] + 3 * (1 - t) ** 2 * t * e.c0[i] + 3 * (1 - t) * t * t * e.c1[i] + t ** 3 * e.p1[i])

// Shorten the stroke by the length of the arrowhead along the final tangent.
export function paths(e) {
  const dx = e.p1[0] - e.c1[0], dy = e.p1[1] - e.c1[1], len = Math.hypot(dx, dy) || 1, tx = dx / len, ty = dy / len, end = [e.p1[0] - tx * 10, e.p1[1] - ty * 10]
  const d = `M${e.p0} C${e.c0} ${e.c1} ${end}`

  return { line: d, head: `M${end[0] - ty * 6} ${end[1] + tx * 6}L${end[0] + ty * 6} ${end[1] - tx * 6}L${e.p1}Z` }
}

export function labels(words) {
  const placed = []
  words.sort((a, b) => at(a.edge, .5)[0] - at(b.edge, .5)[0])
  for (const word of words) {
    for (const t of word.overlay ? [.5, .3, .7, .2] : [.5, .7, .32, .82]) {
      const [x, y] = at(word.edge, t)
      word.x = x
      word.y = y
      if (!placed.some(o => Math.abs(o.x - x) < (o.width + word.width) / 2 + 6 && Math.abs(o.y - y) < 26)) break
    }
    placed.push(word)
  }
}

// Try right, left, below and above. If none fits, the caller reserves a column.
export function beside(anchor, boxes, width, height, room) {
  const { x, y } = anchor
  for (const [left, top] of [[x + anchor.width + 12, y], [x - width - 12, y], [x, y + anchor.height + 12], [x, y - height - 12]]) {
    const x1 = Math.max(room.left, Math.min(left, room.right - width))
    const y1 = Math.max(room.top, Math.min(top, room.bottom - height))
    if (!boxes.some(b => b.x < x1 + width && x1 < b.x + b.width && b.y < y1 + height && y1 < b.y + b.height)) return { x: x1, y: y1 }
  }
}

export function nearest(parts, current, dx, dy) {
  const mid = el => {
    const r = el.getBoundingClientRect()
    return [r.left + r.width / 2, r.top + r.height / 2]
  }
  const [x, y] = mid(current)
  let best, least = Infinity
  for (const el of parts) {
    if (el === current) continue
    const [ex, ey] = mid(el)
    const along = (ex - x) * dx + (ey - y) * dy, across = Math.abs((ex - x) * dy - (ey - y) * dx)
    if (along > 4 && along + across * 2 < least) {
      least = along + across * 2
      best = el
    }
  }
  return best
}
