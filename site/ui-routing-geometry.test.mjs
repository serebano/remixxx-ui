import test from 'node:test'
import assert from 'node:assert/strict'
import { boxes, widths, path, geometry } from './ui/lib/routing-geometry.js'

test('routing columns share a centre, stack the first two at 1024 and fit between bars', () => {
  const nodes = Object.keys(widths).map(id => ({ id }))
  const cards = new Map(nodes.map(n => [n.id, { offsetHeight: 160 }]))
  const layout = (w, pos = new Map()) => boxes(nodes, null, cards, pos, null, w)
  const wide = layout(1440), mid = layout(1024)
  assert.equal(wide.get('reading').x, 244)
  assert.equal(mid.get('reading').x, 0)
  assert.equal(mid.get('reading').y - mid.get('message').y, 206)
  assert.equal(mid.get('rules').y, 352)
  assert.equal(layout(1440, new Map([['answer', { x: -260, y: 110 }]])).get('answer').x, -260)
  const v = geometry.fit([...wide.values()], { left: 32, top: 62, right: 1408, bottom: 710 })
  assert.equal(Math.round(v.k * 100), 88)
  const edge = path({ from: 'kinds', start: 'row', to: 'criteria' }, wide,
    new Map([['row', { offsetTop: 64, offsetHeight: 30 }]]))
  assert.equal(edge.p0[1], 79)
  assert.equal(edge.p1[1], 256)
  assert.equal(path({ from: 'fallback', to: 'answer' }, mid, new Map()).p1[1], mid.get('answer').y + 160)
})

test('fit leaves the approved space above the trial dock at both canvas widths', () => {
  const view = (width, height, dock, span) => geometry.fit([{ x: 0, y: 0, width: span, height: 629 }],
    { left: 32, top: 70, right: width - 32, bottom: height - 48 - dock - 32 })
  const wide = view(1440, 900, 118, 1600)
  assert.equal(Math.round(wide.k * 100), 88)
  assert.ok(Math.abs(wide.y + 629 * wide.k / 2 - 341) <= 1)
  const mid = view(1024, 768, 152, 1376)
  assert.equal(Math.round(mid.k * 100), 62)
  assert.equal(mid.y, 62)
})
