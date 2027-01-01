import test from 'node:test'
import assert from 'node:assert/strict'
import { restore, arrange, fit, zoom, curve, paths, labels, beside } from './ui/lib/cluster-geometry.js'

test('arrangement is stable with partial, obsolete and special layout keys', () => {
  const nodes = ['desk', 'self', '__proto__', 'extra'].map(id => ({ id }))
  const layout = { version: 1, nodes: { ['__proto__']: { x: -10, y: 42 }, gone: { x: 1, y: 1 }, desk: { x: Infinity, y: null } },
    view: { x: 0, y: 70, k: 9 } }
  const { positions, view } = restore(layout, nodes)
  assert.deepEqual(view, { x: 0, y: 70, k: 1.6 })
  assert.equal(positions.size, 1)
  assert.deepEqual(Object.fromEntries(arrange(nodes, nodes[1], 184, positions)), {
    self: { x: 300, y: 0 }, desk: { x: 0, y: 296 }, ['__proto__']: { x: -10, y: 42 }, extra: { x: 600, y: 296 },
  })
  assert.equal(restore({ ...layout, version: 2 }, nodes).positions.size, 0)
  assert.equal(restore({ ...layout, view: { k: 0 } }, nodes).view, undefined)
})

test('fit leaves space for controls and a docked sheet, zoom keeps its anchor still', () => {
  const room = { left: 384, top: 70, right: 1068, bottom: 752 }
  const view = fit([{ x: 0, y: -44, width: 836, height: 500 }], room)
  assert.equal(view.x, 384)
  assert.equal(view.k, 684 / 836)
  const next = zoom(view, 1.2, 500, 300)
  assert.ok(Math.abs((500 - next.x) / next.k - (500 - view.x) / view.k) < 1e-8)
  const box = { x: 100, y: 100, width: 236, height: 184 }
  assert.deepEqual(beside(box, [box], 300, 400, { ...room, left: 12 }), { x: 348, y: 100 })
  assert.equal(beside(box, [box], 300, 400, { ...room, left: 12, right: 400, bottom: 500 }), undefined)
})

test('heads end on the destination even with no motion and labels separate along the curve', () => {
  const a = { x: 0, y: 0, width: 236, height: 184 }, b = { ...a, y: 296 }
  const edge = curve(a, b, .5, .5)
  assert.deepEqual(paths(edge), { line: 'M118,184 C118,240 118,240 118,286', head: 'M112 286L124 286L118,296Z' })
  assert.match(paths(curve(b, a, .5, .5)).head, /L118,184Z$/)
  const words = [{ edge, width: 100 }, { edge, width: 100 }]
  labels(words)
  assert.ok(Math.abs(words[0].y - words[1].y) >= 26)
})
