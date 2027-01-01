import { canvasEngine, drawWire, index, place } from './canvas-engine.js'
import { arrange, curve, labels } from './cluster-geometry.js'

function drawEdges(root, scene, boxes, top) {
  const lines = index(root, 'edge'), words = index(root, 'word'), slots = new Map(), captions = []
  const { links, flows } = scene
  for (const [id, svg] of index(root, 'tie')) {
    const b = boxes.get(id), owner = boxes.get(b.el.dataset.owner)
    svg.firstElementChild.setAttribute('d', `M${b.x + b.width / 2} ${b.y + b.height}V${owner.y}`)
  }
  function draw(link, share, overlay) {
    const a = boxes.get(link.from), b = boxes.get(link.to), down = link.from === top, up = link.to === top
    const shift = !overlay ? 0 : down ? -28 : up ? 28 : a.x < b.x ? -12 : 12
    const edge = curve(a, b, down ? share : .5, up ? share : .5, shift)
    drawWire(lines.get(link.id), edge, (overlay || !flows.length) && words.get(link.id), captions, overlay)
  }
  links.forEach((link, i) => {
    const share = (i + 1) / (links.length + 1)
    slots.set(link.from === top ? link.to : link.from, share)
    draw(link, share, false)
  })
  for (const flow of flows) draw(flow, slots.get(flow.from === top ? flow.to : flow.from) ?? .5, true)
  labels(captions)
  for (const caption of captions) place(caption.el, caption)
  return captions
}

function clusterBoxes(nodes, top, cards, positions, all) {
  const others = nodes.filter(n => n !== top && !n.slot).map(n => cards.get(n.id))
  for (const el of others) el.style.minHeight = ''
  const max = Math.max(0, ...others.map(el => el.offsetHeight))
  for (const el of others) el.style.minHeight = max + 'px'
  const spots = arrange(nodes, top, cards.get(top.id).offsetHeight, positions)
  const boxes = new Map()
  function put(id, el, point) {
    boxes.set(id, { ...point, el, width: el.offsetWidth, height: el.offsetHeight })
  }
  for (const n of nodes) {
    const point = spots.get(n.id)
    put(n.id, cards.get(n.id), point)
    n.satellites?.forEach((s, i) => put(s.id, all.get(s.id),
      { x: point.x + i % 2 * 122, y: point.y - (Math.floor(i / 2) + 1) * 44 }))
  }
  return boxes
}

export const engine = self => canvasEngine(self, { boxes: clusterBoxes, drawEdges })
