import './held-key.js'
import { focusOptions } from './focus-ring.js'
import { showScreenState } from './canvas-base.js'
import { beside, fit, paths, nearest, restore, zoom } from './cluster-geometry.js'

const floats = '.hc-top, .hc-foot, .hc-pop, .hc-panel'
const directions = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }
const px = value => value + 'px'
export function place(el, point) {
  el.style.left = px(point.x)
  el.style.top = px(point.y)
}
export const index = (root, name) => new Map(Array.from(root.querySelectorAll('[data-' + name + ']'), el => [el.dataset[name], el]))
const flag = (el, name, value) => value ? el.setAttribute(name, '') : el.removeAttribute(name)
const bounds = (el, origin) => {
  const r = el.getBoundingClientRect()
  return { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height }
}

export function drawWire(svg, edge, word, captions, overlay) {
  const { line, head } = paths(edge)
  const [halo, stroke, tip, run] = svg.children
  for (const el of [halo, stroke, run]) el.setAttribute('d', line)
  tip.setAttribute('d', head)
  if (word) captions.push({ edge, el: word, overlay, width: word.offsetWidth })
}

// A manual popover enters the top layer without changing the stage's parent.
// Unlike a modal dialog it leaves the rest of the document interactive.
function isolate(root) {
  const blocked = new Set()
  const block = el => {
    if (el.hasAttribute('inert') || el.contains(root)) return
    el.setAttribute('inert', '')
    blocked.add(el)
  }
  const Observer = root.ownerDocument.defaultView.MutationObserver
  const observer = Observer && new Observer(records => {
    for (const record of records) for (const el of record.addedNodes) if (el.nodeType === 1) block(el)
  })
  for (let el = root; el.parentNode && el !== root.ownerDocument.body; el = el.parentNode) {
    for (const sibling of el.parentNode.children) if (sibling !== el) block(sibling)
    observer?.observe(el.parentNode, { childList: true })
  }
  return () => {
    observer?.disconnect()
    for (const el of blocked) el.removeAttribute('inert')
  }
}

export function canvasEngine(self, geometry) {
  let root, doc, win, world, previous, opener, listChoice, narrow = false
  let saved, manual, positions = new Map(), boxes, parts, space, view, wheelFrame
  let gesture, suppress = false
  let screen, restoring = false, measuredWidth, measuredHeight
  const pointers = new Map()
  const visible = () => e.live && !doc.hidden && self.props.visible !== false
  const ready = () => visible() && root.isConnected && root.clientWidth > 0 && root.clientHeight > 0
  const focus = el => el?.focus(focusOptions())
  function enterScreen() {
    if (!ready() || !root.showPopover) return
    if (!world) {
      layout()
      self.flush()
    }
    cancelWheel()
    cancel()
    const active = doc.activeElement
    const button = root.querySelector('[data-tool="full-screen"]')
    const before = { view, manual, list: e.list, listChoice, scroll: world.scrollTop,
      focus: active && active !== doc.body ? active : button, opener }
    root.setAttribute('popover', 'manual')
    root.showPopover()
    if (!root.matches(':popover-open')) {
      root.removeAttribute('popover')
      return
    }
    screen = { ...before, release: isolate(root) }
    showScreenState(root, self.props.labels, true)
    manual = undefined
    layout()
    focus(root.contains(before.focus) ? before.focus : button)
    self.props.onFullScreen?.(true)
  }
  function exitScreen() {
    if (!screen) return
    cancelWheel()
    finish()
    const before = screen
    screen = undefined
    restoring = true
    if (root.isConnected && root.matches(':popover-open')) root.hidePopover()
    root.removeAttribute('popover')
    before.release()
    showScreenState(root, self.props.labels, false)
    listChoice = before.listChoice
    manual = before.view ?? before.manual
    if (ready()) {
      layout()
      self.flush()
      world.scrollTop = before.scroll
      focus(before.focus.isConnected ? before.focus : before.opener?.isConnected ? before.opener : root)
    }
    manual = before.manual
    restoring = false
    self.props.onFullScreen?.(false)
  }
  function toggleScreen() {
    if (screen) exitScreen()
    else enterScreen()
  }
  function choose(id, event) {
    if (!visible() || (event?.detail && suppress)) return
    if (id != null && !event?.target.closest('.hc-panel')) opener = event?.target.closest('button')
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
    e.scene.overlay?.(root)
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
    if (screen) screen.moved = true
    self.props.onLayout?.(layout)
  }
  function layout() {
    if (!ready()) return
    const { nodes, active, list } = e.scene
    const width = root.clientWidth, height = root.clientHeight
    // A window that changes size in full screen fits again, until the person moves the view.
    if (screen && !screen.moved && measuredWidth && (width !== measuredWidth || height !== measuredHeight)) manual = undefined
    measuredWidth = width
    measuredHeight = height
    narrow = width < (geometry.narrow ?? 600)
    if (list !== e.list) return self.render()
    flag(root, 'data-compact', width <= 760)
    world = root.querySelector('.hc-world')
    const panel = e.scene.overlay ? null : root.querySelector('[role="dialog"]')
    const all = index(root, 'part'), anchor = all.get(e.scene.returnTo ?? active?.id)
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
      e.scene.overlay?.(root)
      if (panel && !sheet) place(panel, { x: panel.dataset.side === 'end' ? room.right - panel.offsetWidth : 12, y: start })
    } else {
      const cards = index(root, 'box')
      const top = nodes.find(n => n.id === self.props.anchor) || nodes[0]
      boxes = geometry.boxes(nodes, top, cards, positions, all, width)
      for (const b of boxes.values()) place(b.el, b)
      const captions = geometry.drawEdges(root, e.scene, boxes, top.id)
      const auto = () => (geometry.fit || fit)([...boxes.values()], space)
      const fitPanel = !restoring && !(screen && manual && active?.id === previous)
      // A floating question may open before the last wheel frame commits.
      view = e.scene.overlay && wheelFrame != null && view ? view : manual || auto()
      if (panel && !sheet && (anchor || panel.dataset.side)) {
        const right = panel.dataset.side !== 'start'
        const dock = () => {
          place(panel, { x: right ? room.right - panel.offsetWidth : 12, y: start })
          if (right) space.right -= panel.offsetWidth + 12
          else space.left += panel.offsetWidth + 12
          if (fitPanel) view = auto()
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
      } else if (panel && fitPanel) view = auto()
      if (screen && wheelFrame == null) manual = view
      apply()
    }
    if (active?.id !== previous) {
      if (active) {
        opener = opener?.isConnected && (!anchor || opener.dataset.tool === 'target') ? opener : anchor
        focus(e.scene.overlay ? root.querySelector('dialog') : panel)
      } else if (previous != null) {
        focus(opener?.isConnected ? opener : root)
        opener = null
      }
      previous = active?.id
    }
  }
  function refresh() {
    if (!e.live) return
    if (self.props.visible === false) exitScreen()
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
    geometry.drawEdges(root, e.scene, boxes, top.id)
  }
  function key(event) {
    if (!ready() || event.ctrlKey || event.metaKey || event.defaultPrevented || event.isComposing) return
    const { target, key } = event
    if (key === 'Escape' && (e.scene.active || screen)) {
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) {
        if (e.scene.active) choose(null)
        else exitScreen()
      }
      return
    }
    if (target.isContentEditable || target.closest('input, textarea, select, [contenteditable], [role="textbox"]')) return
    if ((key === 'f' || key === 'F') && !event.altKey) {
      event.preventDefault()
      event.stopPropagation()
      if (!event.repeat) toggleScreen()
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
    if (restoring || !visible() || !view || e.list || gesture || !parts.includes(event.target)) return
    const b = bounds(event.target, root.getBoundingClientRect())
    const room = geometry.focusRoom?.(space) ?? space
    const dx = Math.max(0, room.left - b.x) - Math.max(0, b.x + b.width - room.right)
    const dy = Math.max(0, room.top - b.y) - Math.max(0, b.y + b.height - room.bottom)
    if (dx || dy) {
      view = { ...view, x: view.x + dx, y: view.y + dy }
      // Preserve a manual routing pan when a focused control opens its menu.
      if (manual && geometry.focusRoom) manual = view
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
    if (geometry.handles?.(event.target)) return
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
    // Promotion and restoration measure synchronously. Do not fit again when
    // the observer delivers that same size, especially with a docked panel.
    const observer = win.ResizeObserver && new win.ResizeObserver(() => {
      if (visible() && (root.clientWidth !== measuredWidth || root.clientHeight !== measuredHeight)) layout()
    })
    observer?.observe(root)
    function closed(event) {
      if (screen && event.target === root && event.newState === 'closed' && !root.matches(':popover-open')) exitScreen()
    }
    // WebKit can drop focus to the body after a pointer press on a button.
    function unfocused(event) {
      if (screen && event.target === doc.body) key(event)
    }
    const listeners = { wheel, toggle: closed, focusin: reveal, pointerdown: down, pointermove: drag, pointerup: up, pointercancel: cancel, lostpointercapture: cancel }
    for (const [name, fn] of Object.entries(listeners)) root.addEventListener(name, fn, { passive: false })
    doc.addEventListener('visibilitychange', refresh)
    doc.addEventListener('keydown', unfocused)
    return () => {
      e.live = false
      exitScreen()
      observer?.disconnect()
      cancelWheel()
      finish()
      root.removeAttribute('data-visible')
      for (const [name, fn] of Object.entries(listeners)) root.removeEventListener(name, fn)
      doc.removeEventListener('visibilitychange', refresh)
      doc.removeEventListener('keydown', unfocused)
    }
  }
  const e = {
    attach, commit: refresh, choose, key, toggle, scale, fit: () => reset(false), arrange: () => reset(true),
    toggleScreen, get fullScreen() { return !!screen },
    // Keep a list when its host expands, but still respond to a narrowing window.
    get list() { return listChoice ?? (narrow || !!screen?.list) },
  }
  return e
}
