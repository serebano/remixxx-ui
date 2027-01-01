import './held-key.js'
import { focusOptions } from './focus-ring.js'
import { arrange, beside, curve, fit, labels, nearest, paths, restore, zoom } from './cluster-geometry.js'

const floats = '.hc-top, .hc-foot, .hc-pop, .hc-panel'
const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
const px = value => value + 'px'
function place(el, point) {
  el.style.left = px(point.x)
  el.style.top = px(point.y)
}
const index = (root, name) => new Map(Array.from(root.querySelectorAll('[data-' + name + ']'), el => [el.dataset[name], el]))
const flag = (el, name, value) => value ? el.setAttribute(name, '') : el.removeAttribute(name)
const bounds = (el, origin) => {
  const r = el.getBoundingClientRect()
  return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }
}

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
    const { line, head } = paths(edge)
    const [halo, stroke, tip, run] = lines.get(link.id).children
    for (const el of [halo, stroke, run]) el.setAttribute('d', line)
    tip.setAttribute('d', head)
    const el = words.get(link.id)
    if (overlay || !flows.length) captions.push({ edge, el, overlay, width: el.offsetWidth })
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

export function engine(self) {
  let root, doc, win, world, previous, opener, listChoice, narrow = false
  let saved, manual, positions = new Map(), boxes, parts, space, view, wheelFrame
  let gesture, suppress = false
  const pointers = new Map()
  const visible = () => e.live && !doc.hidden && self.props.visible !== false
  const ready = () => visible() && root.isConnected && root.clientWidth > 0 && root.clientHeight > 0
  const focus = el => el?.focus(focusOptions())
  function choose(id, event) {
    if (!visible() || (event?.detail && suppress)) return
    if (id != null) opener = event?.target.closest('button')
    if (self.props.selected === undefined) {
      e.selected = id
      self.render()
    }
    self.props.onSelect?.(id)
  }
  function toggle() {
    if (!visible()) return
    listChoice = !e.list
    if (e.scene.active) choose(null)
    self.render()
    self.flush()
    focus(root.querySelector('.hc-switch'))
  }
  function apply() {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`
    root.style.setProperty('--hc-x', px(view.x))
    root.style.setProperty('--hc-y', px(view.y))
    root.style.setProperty('--hc-grid', px(view.k * 24))
    root.querySelector('.hc-zoom').textContent = Math.round(view.k * 100) + '%'
  }
  function cancelWheel() {
    if (wheelFrame != null) win.cancelAnimationFrame(wheelFrame)
    wheelFrame = undefined
  }
  function notify() {
    cancelWheel()
    if (!visible()) return
    const nodes = Object.fromEntries([...positions].map(([id, p]) => [id, { ...p }]))
    const layout = { version: 1, nodes, view: { ...view } }
    manual = { ...view }
    self.props.onLayout?.(layout)
  }
  function layout() {
    if (!ready()) return
    const { nodes, active, list } = e.scene
    const width = root.clientWidth, height = root.clientHeight
    narrow = width < 600
    if (list !== e.list) return self.render()
    flag(root, 'data-compact', width <= 760)
    world = root.querySelector('.hc-world')
    const panel = root.querySelector('[role="dialog"]')
    const all = index(root, 'part'), anchor = all.get(active?.id)
    const start = 20 + root.querySelector('.hc-top').offsetHeight
    const foot = root.querySelector('.hc-foot').offsetHeight
    const end = foot ? foot + 20 : 12
    space = { left: 32, top: start + 12, bottom: height - (foot ? foot + 32 : 20), right: width - 32 }
    parts = [...index(world, 'part').values()].filter(el => el.dataset.dim !== 'gone')

    const sheet = list || width <= 760
    const room = { left: 12, top: start, right: width - 12, bottom: height - end }
    let bottom = end
    if (panel) {
      panel.style.maxHeight = px(Math.max(48, (room.bottom - start) * (sheet ? .54 : 1)))
      if (sheet) {
        bottom += panel.offsetHeight + 12
        place(panel, { x: 12, y: room.bottom - panel.offsetHeight })
        space.bottom -= panel.offsetHeight + 12
      }
    }
    root.style.setProperty('--hc-start', px(start))
    root.style.setProperty('--hc-end', px(bottom))
    if (list || !nodes.length) {
      cancelWheel()
      if (gesture) finish()
      view = undefined
      world.style.transform = ''
      if (panel && !sheet) place(panel, { x: panel.dataset.side === 'end' ? room.right - panel.offsetWidth : 12, y: start })
    } else {
      const cards = index(root, 'box')
      const top = nodes.find(n => n.id === self.props.anchor) || nodes[0]
      const others = nodes.filter(n => n !== top && !n.slot).map(n => cards.get(n.id))
      for (const el of others) el.style.minHeight = ''
      const max = Math.max(0, ...others.map(el => el.offsetHeight))
      for (const el of others) el.style.minHeight = px(max)
      const spots = arrange(nodes, top, cards.get(top.id).offsetHeight, positions)
      boxes = new Map()
      function put(id, el, point) {
        boxes.set(id, { ...point, el, width: el.offsetWidth, height: el.offsetHeight })
      }
      for (const n of nodes) {
        const point = spots.get(n.id)
        put(n.id, cards.get(n.id), point)
        n.satellites?.forEach((s, i) => put(s.id, all.get(s.id),
          { x: point.x + i % 2 * 122, y: point.y - (Math.floor(i / 2) + 1) * 44 }))
      }
      for (const b of boxes.values()) place(b.el, b)
      const captions = drawEdges(root, e.scene, boxes, top.id)
      const auto = () => fit([...boxes.values()], space)
      view = manual || auto()
      if (panel && !sheet && anchor) {
        const right = panel.dataset.side !== 'start'
        const dock = () => {
          place(panel, { x: right ? room.right - panel.offsetWidth : 12, y: start })
          if (right) space.right -= panel.offsetWidth + 12
          else space.left += panel.offsetWidth + 12
          view = auto()
        }
        if (panel.dataset.side) dock()
        else {
          apply()
          const origin = root.getBoundingClientRect()
          const rect = el => bounds(el, origin)
          const occupied = [...boxes.values(), ...captions].map(b => rect(b.el))
          const spot = beside(rect(anchor.closest('[data-box]') || anchor), occupied, panel.offsetWidth, panel.offsetHeight, room)
          if (spot) place(panel, spot)
          else dock()
        }
      } else if (panel) view = auto()
      apply()
    }
    if (active?.id !== previous) {
      if (active) {
        opener = opener?.isConnected && opener.dataset.tool === 'target' ? opener : anchor
        focus(panel)
      } else if (previous != null) {
        focus(opener?.isConnected ? opener : root)
        opener = null
      }
      previous = active?.id
    }
  }
  function refresh() {
    if (!e.live) return
    flag(root, 'data-visible', visible())
    const { nodes, active } = e.scene
    if (!active) e.selected = null
    if (gesture && (saved !== self.props.layout || !nodes.length || (gesture.id && !nodes.some(n => n.id === gesture.id)))) finish()
    if (saved !== self.props.layout) {
      saved = self.props.layout
      const next = restore(saved, nodes)
      positions = next.positions
      manual = next.view
    }
    for (const id of positions.keys()) if (!nodes.some(n => n.id === id)) positions.delete(id)
    if (!visible()) {
      cancelWheel()
      cancel()
      return
    }
    layout()
  }
  function reset(clear) {
    if (!ready() || e.list || !e.scene.nodes.length) return
    if (clear) positions.clear()
    manual = undefined
    layout()
    notify()
  }
  function scale(by) {
    if (!ready() || e.list || !view) return
    view = zoom(view, by, root.clientWidth / 2, root.clientHeight / 2)
    apply()
    notify()
  }
  function move(id, x, y) {
    positions.set(id, { x, y })
    const node = boxes.get(id)
    if (!node) return
    const dx = x - node.x, dy = y - node.y
    for (const box of boxes.values()) {
      if (box !== node && box.el.dataset.owner !== id) continue
      box.x += dx
      box.y += dy
      place(box.el, box)
    }
    const nodes = e.scene.nodes
    const top = nodes.find(n => n.id === self.props.anchor) || nodes[0]
    drawEdges(root, e.scene, boxes, top.id)
  }
  function key(event) {
    if (!ready() || event.ctrlKey || event.metaKey) return
    const { target, key } = event
    if (key === 'Escape' && e.scene.active) {
      event.preventDefault()
      event.stopPropagation()
      choose(null)
      return
    }
    if (target.closest(floats)) return
    const dir = directions[key], part = target.closest('[data-part]')
    if (dir && part) {
      event.preventDefault()
      const id = part.closest('[data-box]')?.dataset.box
      if (event.altKey && id && !e.list) {
        const b = boxes.get(id), step = event.shiftKey ? 64 : 16
        move(id, b.x + dir[0] * step, b.y + dir[1] * step)
        notify()
        return
      }
      // Tab visits every control. Arrows on a heading move directly between nodes.
      const headings = parts.filter(el => el.closest('.hc-pick, .hc-slot'))
      const candidates = headings.includes(part) ? headings : parts
      const next = e.list ? candidates[candidates.indexOf(part) + dir[0] + dir[1]] : nearest(candidates, part, ...dir)
      next?.focus({ preventScroll: !e.list })
    } else if (!e.list && view) {
      if (dir) {
        view = { ...view, x: view.x - dir[0] * 40, y: view.y - dir[1] * 40 }
        apply()
        notify()
      } else if (key === '+' || key === '=') scale(1.2)
      else if (key === '-') scale(1 / 1.2)
      else if (key === '0') reset(false)
      else return
      event.preventDefault()
    }
  }

  // The stage clips overflow. Keep keyboard focus visible after zoom or pan.
  function reveal(event) {
    if (!visible() || !view || e.list || gesture || !parts.includes(event.target)) return
    const b = bounds(event.target, root.getBoundingClientRect())
    const dx = Math.max(0, space.left - b.x) - Math.max(0, b.x + b.width - space.right)
    const dy = Math.max(0, space.top - b.y) - Math.max(0, b.y + b.height - space.bottom)
    if (dx || dy) {
      view = { ...view, x: view.x + dx, y: view.y + dy }
      apply()
    }
  }

  function wheel(event) {
    if (!visible() || e.list || !view || event.target.closest(floats)) return
    event.preventDefault()
    const box = root.getBoundingClientRect()
    if (event.ctrlKey || event.metaKey) view = zoom(view, Math.exp(-event.deltaY * .01), event.clientX - box.left, event.clientY - box.top)
    else view = { ...view, x: view.x - event.deltaX, y: view.y - event.deltaY }
    apply()
    // Wheel events have no portable end event. Commit after a quiet frame.
    cancelWheel()
    wheelFrame = win.requestAnimationFrame(() => {
      if (visible()) wheelFrame = win.requestAnimationFrame(notify)
    })
  }
  function pair() {
    const [a, b] = pointers.values(), box = root.getBoundingClientRect()
    return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1,
      x: (a.x + b.x) / 2 - box.left, y: (a.y + b.y) / 2 - box.top }
  }
  function down(event) {
    if (!pointers.size) suppress = false
    if (!visible() || e.list || !view || event.button !== 0 || pointers.size >= 2 || event.target.closest(floats)) return
    const { clientX: x, clientY: y, pointerId } = event
    const button = event.target.closest('button')
    const capture = button || root
    capture.setPointerCapture?.(pointerId)
    pointers.set(pointerId, { x, y, capture })
    if (pointers.size === 2) {
      gesture.pinch = pair()
      gesture.start = view
      return
    }
    const id = event.target.closest('[data-box]')?.dataset.box
    gesture = { id, box: id ? { ...boxes.get(id) } : undefined, start: view, initial: view, old: positions.get(id), x, y, button }
  }
  function drag(event) {
    const p = pointers.get(event.pointerId)
    if (!p || !gesture || !visible()) return
    p.x = event.clientX
    p.y = event.clientY
    const { box, start, pinch } = gesture
    const dx = p.x - gesture.x, dy = p.y - gesture.y
    if (!suppress && !pinch && Math.hypot(dx, dy) < 4) return
    suppress = true
    if (pinch) {
      const now = pair()
      view = zoom(start, now.distance / pinch.distance, pinch.x, pinch.y)
      view.x += now.x - pinch.x
      view.y += now.y - pinch.y
    } else if (box) {
      box.el.setAttribute('data-dragging', '')
      move(gesture.id, box.x + dx / start.k, box.y + dy / start.k)
      return
    } else {
      root.setAttribute('data-panning', '')
      view = { ...start, x: start.x + dx, y: start.y + dy }
    }
    apply()
  }
  function finish() {
    gesture?.box?.el.removeAttribute('data-dragging')
    root.removeAttribute('data-panning')
    gesture = null
    for (const [id, { capture }] of pointers) if (capture.hasPointerCapture?.(id)) capture.releasePointerCapture(id)
    pointers.clear()
  }
  function cancel() {
    if (!gesture) return
    const { id, old, initial } = gesture
    if (old) positions.set(id, old)
    else positions.delete(id)
    view = initial
    finish()
    if (visible()) {
      layout()
      view = initial
      apply()
    }
  }
  function up(event) {
    if (!gesture || !pointers.has(event.pointerId)) return
    const { button, pinch } = gesture
    finish()
    if (suppress) notify()
    else if (!pinch && !button && e.scene.active) choose(null)
  }
  function attach(el) {
    root = el
    doc = root.ownerDocument
    win = doc.defaultView
    e.live = true
    const observer = win.ResizeObserver && new win.ResizeObserver(layout)
    observer?.observe(root)
    const listeners = { wheel, focusin: reveal, pointerdown: down, pointermove: drag, pointerup: up, pointercancel: cancel, lostpointercapture: cancel }
    for (const [name, fn] of Object.entries(listeners)) root.addEventListener(name, fn, { passive: false })
    doc.addEventListener('visibilitychange', refresh)
    return () => {
      e.live = false
      observer?.disconnect()
      cancelWheel()
      finish()
      root.removeAttribute('data-visible')
      for (const [name, fn] of Object.entries(listeners)) root.removeEventListener(name, fn)
      doc.removeEventListener('visibilitychange', refresh)
    }
  }
  const e = {
    attach, commit: refresh, choose, key, toggle, scale, fit: () => reset(false), arrange: () => reset(true),
    get list() { return listChoice ?? narrow },
  }
  return e
}
