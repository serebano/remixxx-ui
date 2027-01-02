// Tab strip. One definition on core.js: the view is the markup of the row, the panels and the overflow
// menu, and the engine owns fit, focus, the keyboard and dragging. That menu is
// the one of menu.js. The DOM factory is below, the React component is in react-shell.js. Styles are in
// tab-strip.css, which also holds every size: the engine reads --ui-tab-min, --ui-tab-gap and
// --ui-tab-button from there, once.
//
// Inside a pane group the strip has no renderPanel. It then renders one empty element,
// .ui-tab-place[data-tab=<selected>], under the row and dispatches the bubbling event 'ui-tabs' with
// detail { tabs, selected, place } whenever the IDs or the selection change, so the group can lay the
// content it holds over that place.
// Drags follow DragDetail in shell-types.d.ts. As a target the strip listens on its document in the
// capture phase and calls preventDefault on a 'ui-dragmove' or 'ui-dragend' over its row, so a target
// around it (a pane) leaves that drop alone.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { SIGN, make as makeMenu, view as menuView } from './menu.js'
import { idPart, panelId } from './tab-panel.js'
import { spin } from './spinner.js'

const NONE = [], MORE = { more: 1 }, ADD = { add: 1 }
// The narrowest a single tab gets before it leaves the row: its glyph and a few letters.
const LEAST = 44
// How far a press may move before it is a drag, in CSS pixels.
const SLOP = 4
const moved = d => Math.abs(d.x - d.x0) + Math.abs(d.y - d.y0) >= SLOP
const contains = (box, x, y) => x >= box.left && x < box.right && y >= box.top && y < box.bottom
/** The states a hidden tab shows on the button of the menu, the heaviest first. */
const HEAVY = ['error', 'asks', 'unread']
/** What a tab shows and says about its state: { state, label }, or undefined when there is nothing to say. */
function markOf(tab, labels) {
  const { status, message } = tab.state ?? {}
  if (SIGN[status] || status === 'unread') return { state: status, label: message ?? labels[status] ?? '' }
}

function make(self) {
  const s = { width: -1, count: 0, shown: NONE, hidden: NONE, seen: new Map, stop: null, roving: null, menu: false, live: '' }
  let el = null, view = null, list = null, fit = null, more = null, add = null, marker = null, place = null
  let min = 0, max = 0, gap = 0, button = 0, read = false, down = null, drag = null, over = null, settle = null, observer = null, frame = 0, after = 0
  let moving = null, told = null
  // Focus: the part that had it when the view ran, the tabs shown to the host's last commit, and a tab chosen in the menu that the host has not selected yet.
  let held = null, known = NONE, chosen = null
  const refs = {
    list: node => { list = node }, fit: node => { fit = node }, more: node => { more = node }, add: node => { add = node },
    marker: node => { marker = node }, place: node => { place = node },
  }
  // The menu of the rest: an instance inside this one, drawn in the strip's own view and only while it is open.
  const rest = {
    props: { anchor: null, items: NONE }, el: null, id: self.id + '-m', dom: false, e: null, render: self.render, root: node => { rest.el = node },
    view(h, p) {
      rest.props = { label: p.labels.more, items: s.menu ? s.hidden.map(tab => ({ id: tab.id, label: tab.label, glyph: tab.glyph, shortcut: tab.shortcut, mark: markOf(tab, p.labels) })) : NONE, anchor: s.menu ? more : null, align: 'end', onSelect: choose, onClose: () => openMenu(false) }
      return menuView(rest.props, h, rest)
    },
  }
  rest.e = makeMenu(rest)
  const inMenu = node => !!node?.nodeType && !!rest.el?.contains(node)
  const closable = (p, tab) => !!p.onClose && tab.closable !== false
  const row = () => el.firstElementChild
  const rect = node => { const box = node.getBoundingClientRect(); return { left: box.left, right: box.right, top: box.top, bottom: box.bottom } }
  // Places along the row grow in reading direction: x is multiplied by way, 1 or -1, when it is read and when it is written.
  const direction = () => el.matches?.(':dir(rtl)') ? -1 : 1
  const along = (node, way) => { const box = rect(node); return way > 0 ? box : { ...box, left: -box.right, right: -box.left } }

  // How many tabs the row holds. Before the row is measured, and on the server, all of them.
  function room(p) {
    const n = p.tabs.length
    if (s.width < 0 || !min) return n
    const free = s.width - (p.onAdd ? button + gap : 0) + gap
    let count = Math.floor(free / (min + gap))
    if (count < n) count = Math.floor((free - button - gap) / (min + gap))
    // Less room than one tab: the tab gives way down to LEAST. Under that it goes to the list with the others, and the buttons stay.
    if (count < 1) return free - button - gap - gap >= LEAST ? 1 : 0
    return Math.min(n, count)
  }
  // The row is narrower than one tab of the least width with its buttons: that tab gives way, so nothing lies on anything.
  const tight = p => s.width >= 0 && min > 0 && s.shown.length === 1 && s.width < min + (s.hidden.length ? button + gap : 0) + (p.onAdd ? button + gap : 0)
  // The width of a tab in whole pixels: the tabs share the row evenly, and the lines between them fall on whole pixels, all as thick.
  // What is left, less than a pixel for each tab, stays at the end of the row. Before the row is measured the styles decide.
  function size(p) {
    const n = s.shown.length
    if (s.width < 0 || !min || !n || tight(p)) return undefined
    const free = s.width - (s.hidden.length ? button + gap : 0) - (p.onAdd ? button + gap : 0) - gap * (n - 1)
    return Math.max(min, Math.min(max || Infinity, Math.floor(free / n))) + 'px'
  }
  // The width the view last gave the tabs.
  let sized
  const sizeOf = p => (sized = size(p))
  // A label fades at its end only where its words do not fit: at rest, and with the button that closes the tab over its end.
  const CLOSE = 23
  let cutFor = ''
  function cuts(again) {
    const doc = el?.ownerDocument, p = self.props
    if (!doc?.createRange || !list?.querySelectorAll) return
    // Only when a label, the selection or the room changed: at rest nothing is measured.
    const now = s.width + '\n' + p.selected + '\n' + s.shown.map(tab => tab.id + ' ' + tab.label + ' ' + (tab.state ?? '')).join('\n')
    if (!again && now === cutFor) return
    cutFor = now
    for (const label of list.querySelectorAll('.ui-tab-label')) {
      const item = label.closest('.ui-tab-item'), short = item.matches('[data-closable]:is([data-selected], :hover, :focus-within)')
      // scrollWidth is never less than the box: the width of the words themselves is what a range over them measures.
      const range = doc.createRange()
      range.selectNodeContents(label)
      const words = Math.ceil(range.getBoundingClientRect?.().width ?? label.scrollWidth), room = label.clientWidth + (short ? CLOSE : 0)
      label.toggleAttribute('data-cut', words > room)
      label.toggleAttribute('data-cut-close', words > room - CLOSE)
    }
  }
  // Called by the view, with the props being rendered: which tabs are in the row, which panels exist, where the Tab stop is.
  function sync(p) {
    const tabs = p.tabs, n = tabs.length, ids = new Set
    let on = -1
    for (let i = 0; i < n; i++) {
      ids.add(tabs[i].id)
      if (tabs[i].id === p.selected) on = i
    }
    held = el && hit(el.ownerDocument.activeElement)
    const count = s.count = room(p)
    s.shown = count >= n ? tabs : !count ? NONE : on >= count ? [...tabs.slice(0, count - 1), tabs[on]] : tabs.slice(0, count)
    s.hidden = count >= n ? NONE : tabs.filter(tab => !s.shown.includes(tab))
    if (!s.hidden.length) s.menu = false
    if (on >= 0 && p.renderPanel && !s.seen.has(p.selected)) s.seen.set(p.selected, self.dom ? p.renderPanel(p.selected) : true)
    for (const id of s.seen.keys()) if (!ids.has(id) || !p.renderPanel) s.seen.delete(id)
    if (moving) {
      const at = tabs.findIndex(tab => tab.id === moving.id)
      if (at !== moving.from) {
        if (at >= 0) s.live = p.labels.moved?.(tabs[at].label, at + 1, n) ?? ''
        moving = null
      }
    }
    const roving = s.roving
    s.stop = (roving === MORE ? s.hidden.length : roving === ADD ? p.onAdd : s.shown.some(tab => tab.id === roving)) ? roving
      : on >= 0 && s.shown.includes(tabs[on]) ? p.selected : s.shown[0]?.id ?? (s.hidden.length ? MORE : p.onAdd ? ADD : null)
    return s
  }

  // What an event is about: { kind: 'tab' | 'close' | 'more' | 'add', id, node }, or { kind: 'menu' }, whose events are the menu's own.
  // Content of the host, in the row or in a panel, is not ours.
  function hit(node) {
    if (!el) return null
    if (inMenu(node)) return { kind: 'menu' }
    if (!fit.contains(node)) return null
    let kind
    for (; node && node !== el; node = node.parentNode) {
      kind ??= node.dataset?.part
      const id = node.dataset?.tab
      if (id !== undefined) return kind ? { kind, id, node } : null
      if (kind === 'more' || kind === 'add') return { kind, node }
    }
    return null
  }
  const itemOf = id => { for (const item of list.children) if (item.dataset.tab === id) return item }
  const targetOf = stop => stop === MORE ? more : stop === ADD ? add : itemOf(stop)?.firstElementChild
  const focus = stop => { if (stop != null) targetOf(stop)?.focus() }
  // After a commit. Focus moves only when the change took it from a part of the strip, or when the menu waits for the chosen tab.
  // A host that refuses or answers late therefore never pulls focus back from where the user went.
  function refocus() {
    const at = held, tabs = self.props.tabs, has = id => tabs.some(tab => tab.id === id), active = el.ownerDocument.activeElement
    const lost = !active || active === el.ownerDocument.body || !active.isConnected || (!s.menu && inMenu(active))
    held = null
    if (chosen !== null) {
      if (!lost && active !== more) chosen = null
      else if (itemOf(chosen)) { const id = chosen; chosen = null; return focus(id) }
    }
    if (!at || !lost) return
    let id = at.id, target = null
    // An item that left an open menu: the menu keeps the focus itself.
    if (at.kind === 'menu') { if (s.menu) return; target = more }
    else if (id !== undefined) {
      const i = known.indexOf(id)
      if (!has(id)) id = known.slice(i + 1).find(has) ?? known.slice(0, i).findLast(has)
      // A tab that went to the menu is behind its button.
      if (id !== undefined) target = itemOf(id) ? (at.kind === 'close' && id === at.id && itemOf(id).children[1]) || targetOf(id) : more
    }
    (target ?? targetOf(s.stop))?.focus()
  }

  function close(id) {
    const p = self.props, tab = p.tabs.find(tab => tab.id === id)
    if (tab && closable(p, tab)) p.onClose(id)
  }
  // Option and an arrow key: one place along the row. A tab that cannot be dragged is not passed.
  function move(id, step) {
    const p = self.props, from = p.tabs.findIndex(tab => tab.id === id), to = from + step
    if (!p.onReorder || from < 0 || to < 0 || to >= p.tabs.length || p.tabs[from].draggable === false || p.tabs[to].draggable === false) return
    moving = { id, from }
    p.onReorder(id, to)
  }

  function openMenu(open, byKey) {
    if (open === s.menu || (open && !s.hidden.length)) return
    s.menu = open
    if (open) rest.e.byKey = byKey
    self.render()
  }
  // The chosen tab takes focus once the host has selected it. Until then the button of the menu holds it.
  function choose(id) {
    more?.focus()
    chosen = id
    openMenu(false)
    self.props.onSelect(id)
  }
  // Tab goes on from the button, so into the panel. Before the menu hears it, which would keep focus on the button.
  function onTab(event) {
    if (event.key !== 'Tab' || !s.menu || !inMenu(event.target)) return
    event.stopPropagation()
    more.focus()
    openMenu(false)
  }

  // Dragging a tab. Rectangles are read once, when the press becomes a drag. After that only transforms are written, once per frame.
  function send(type, d, dropped) {
    const detail = { item: { kind: d.kind, id: d.id }, at: { x: d.x, y: d.y } }
    if (dropped !== undefined) detail.dropped = dropped
    if (d.inside) detail.home = true
    el.dispatchEvent(new view.CustomEvent(type, { bubbles: true, cancelable: true, composed: true, detail }))
  }
  // The row as it stands without the drag: also when an earlier tab is still gliding to its place, and again when tabs come or go.
  function measure(d) {
    const p = self.props, items = [...list.children], ids = s.shown.map(tab => tab.id), from = ids.indexOf(d.id)
    if (from < 0) return false
    d.ids = ids
    d.from = from
    view.cancelAnimationFrame(after)
    after = 0
    settle = null
    lower(d)
    el.setAttribute('data-settle', '')
    for (const item of items) { item.style.transform = ''; item.removeAttribute('data-drag') }
    d.items = items
    d.item = items[d.from]
    d.rects = items.map(item => along(item, d.way))
    d.band = rect(row())
    el.removeAttribute('data-settle')
    d.item.setAttribute('data-drag', '')
    d.lo = d.hi = d.to = d.from
    if (p.onReorder) {
      while (d.lo > 0 && s.shown[d.lo - 1].draggable !== false) d.lo--
      while (d.hi < items.length - 1 && s.shown[d.hi + 1].draggable !== false) d.hi++
    }
    d.step = d.rects[d.from].right - d.rects[d.from].left + gap
    return true
  }
  function startDrag() {
    const d = drag, item = itemOf(d.id)
    sizes()
    // Taken while it glides: it stays under the pointer and does not jump to its place first.
    d.way = direction()
    const seen = item?.getAnimations?.().length ? along(item, d.way).left : null
    if (!measure(d)) return endDrag(false)
    if (seen !== null) d.x0 -= d.way * (seen - d.rects[d.from].left)
    d.on = true
    d.kind = self.props.dragKind
    d.dx = 0
    d.inside = true
    el.setAttribute('data-dragging', '')
    if (d.kind) send('ui-dragstart', d)
  }
  // Out of its row the tab is drawn a second time in the top layer, over the first: a pane cuts off what leaves it.
  function lift(d) {
    const box = d.rects[d.from], copy = d.copy = d.item.cloneNode(true)
    copy.removeAttribute('data-tab')
    for (const node of copy.children) node.removeAttribute('id')
    copy.setAttribute('aria-hidden', 'true')
    copy.setAttribute('inert', '')
    copy.setAttribute('popover', 'manual')
    copy.style.left = (d.way > 0 ? box.left : -box.right) + 'px'
    copy.style.top = box.top + 'px'
    copy.style.width = box.right - box.left + 'px'
    fit.appendChild(copy)
    copy.showPopover?.()
  }
  function lower(d) {
    d.copy?.remove()
    d.copy = null
  }
  // Where the tab is drawn, and the place it would take. Inside the row it keeps to the row and its neighbours make room.
  function track(d) {
    const rects = d.rects, me = rects[d.from]
    let dx = d.way * (d.x - d.x0), dy = 0, to = d.from
    // The bottom of the row is already the top edge of the pane.
    d.inside = contains(d.band, d.x, d.y)
    if (!d.inside) {
      if (d.kind) dy = d.y - d.y0
      else dx = 0
    } else if (d.lo !== d.hi) {
      dx = Math.max(rects[d.lo].left - me.left, Math.min(rects[d.hi].right - me.right, dx))
      // A neighbour gives way when the edge of the dragged tab passes its middle.
      for (let i = d.from + 1; i <= d.hi && me.right + dx > (rects[i].left + rects[i].right) / 2; i++) to = i
      for (let i = d.from - 1; i >= d.lo && me.left + dx < (rects[i].left + rects[i].right) / 2; i--) to = i
    }
    d.dx = dx
    if (d.inside) lower(d)
    else if (d.kind && !d.copy) lift(d)
    d.item.style.transform = 'translate(' + d.way * dx + 'px,' + dy + 'px)'
    if (d.copy) d.copy.style.transform = d.item.style.transform
    if (to === d.to) return
    d.to = to
    for (let i = 0; i < d.items.length; i++) if (i !== d.from) {
      const by = i > d.from && i <= to ? -d.step : i < d.from && i >= to ? d.step : 0
      d.items[i].style.transform = by ? 'translateX(' + d.way * by + 'px)' : ''
    }
  }
  function onFrame() {
    frame = 0
    const d = drag
    if (!d?.on) return
    track(d)
    if (d.kind) send('ui-dragmove', d)
  }
  // Tabs came or went under a drag: go on from the new places, or end when the dragged tab is gone.
  function redrag() {
    const d = drag, old = d.rects[d.from].left, ids = d.ids
    if (s.shown.length === ids.length && s.shown.every((tab, i) => tab.id === ids[i])) return
    if (!measure(d)) return endDrag(false)
    d.x0 += d.way * (d.rects[d.from].left - old)
    track(d)
  }
  const home = d => {
    d.item.removeAttribute('data-drag')
    for (const item of d.items) item.style.transform = ''
  }
  function endDrag(dropped) {
    const d = drag, p = self.props
    drag = null
    if (!d) return
    // Capture can redirect the compatibility click to another tab or its close button.
    // This gesture already owns its release, including a cancelled release.
    down = { gesture: true }
    try { el.releasePointerCapture(d.pointer) } catch { /* not captured */ }
    if (!d.on) {
      if (dropped && !moved(d) && itemOf(d.id)) {
        if (d.focus) focus(d.id)
        if (d.id !== p.selected) p.onSelect(d.id)
      }
      return
    }
    view.cancelAnimationFrame(frame)
    frame = 0
    track(d)
    lower(d)
    el.removeAttribute('data-dragging')
    // A release in the row belongs to this strip. Anywhere else it is offered to the targets.
    if (d.kind) send('ui-dragend', d, dropped && !d.inside)
    if (dropped && d.inside && d.to !== d.from && p.onReorder) {
      const others = d.ids.filter(id => id !== d.id), rest = p.tabs.filter(tab => tab.id !== d.id), next = others[d.to]
      const index = next !== undefined ? rest.findIndex(tab => tab.id === next) : rest.findIndex(tab => tab.id === others[d.to - 1]) + 1
      // The host's new order arrives with the next commit. The tab then glides from where it was let go.
      settle = d
      moving = { id: d.id, from: p.tabs.findIndex(tab => tab.id === d.id) }
      d.by = d.rects[d.from].left + d.dx - d.rects[d.to].left
      view.cancelAnimationFrame(after)
      after = view.requestAnimationFrame(() => { after = 0; if (settle === d) { settle = null; home(d) } })
      p.onReorder(d.id, index)
    } else home(d)
  }
  function land() {
    const d = settle
    settle = null
    if (s.shown[d.to]?.id !== d.id) return home(d)
    el.setAttribute('data-settle', '')
    for (const item of d.items) item.style.transform = ''
    d.item.style.transform = 'translateX(' + d.way * d.by + 'px)'
    view.cancelAnimationFrame(after)
    after = view.requestAnimationFrame(() => {
      after = 0
      el?.removeAttribute('data-settle')
      home(d)
    })
  }
  function onDown(event) {
    if (drag || event.isPrimary === false) return
    const at = hit(event.target), p = self.props
    moving = null
    down = chosen = null
    // Control and a press ask for the menu of the tab on a Mac. Elsewhere the click that follows selects it.
    if (!at || event.button !== 0 || (event.ctrlKey && p.onMenu)) return
    down = at
    el.setAttribute('data-focus', 'pointer')
    // The button takes focus here and not on mousedown (onMouse), so what it opens can keep the focus it takes.
    if (at.kind === 'more' || at.kind === 'add') at.node.focus()
    if (at.kind === 'more') openMenu(!s.menu, false)
    else if (at.kind === 'add') p.onAdd?.(at.node)
    else if (at.kind === 'tab') {
      const tab = p.tabs.find(tab => tab.id === at.id)
      if (!tab || tab.draggable === false || !(p.onReorder || p.dragKind)) {
        if (tab && at.id !== p.selected) p.onSelect(at.id)
        return
      }
      drag = { id: at.id, pointer: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY, on: false }
      // From the press on, so a quick move out of the row is still ours.
      try { el.setPointerCapture(event.pointerId) } catch { /* a scripted press has no pointer to capture */ }
    }
  }
  function onMouse(event) {
    const kind = hit(event.target)?.kind
    if (kind === 'more' || kind === 'add') event.preventDefault()
    // Leave focus in the current draft until a press becomes a selection.
    if (drag && event.button === 0) { drag.focus = true; event.preventDefault() }
  }
  function onMove(event) {
    const d = drag
    if (!d || event.pointerId !== d.pointer) return
    if (event.buttons === 0) return endDrag(false) // the release went elsewhere, for example to a system menu
    d.x = event.clientX
    d.y = event.clientY
    if (!d.on) {
      if (!moved(d)) return
      startDrag()
    }
    if (drag && !frame) frame = view.requestAnimationFrame(onFrame)
  }
  function onUp(event) {
    const d = drag
    if (!d || event.pointerId !== d.pointer) return
    if (event.type === 'pointerup') { d.x = event.clientX; d.y = event.clientY }
    endDrag(event.type === 'pointerup')
  }
  // Presses already acted on down or release. A click without a press can still activate a control.
  function onClick(event) {
    const at = hit(event.target), was = down, p = self.props
    down = null
    if (!at || at.kind === 'menu') return
    if (event.type === 'auxclick') { if (event.button === 1 && at.kind === 'tab') close(at.id); return }
    if (was?.gesture && event.pointerId !== -1) return
    if (at.kind === 'close') return close(at.id)
    const acted = was && was.kind === at.kind && was.id === at.id
    if (acted) return
    if (at.kind === 'tab') { if (at.id !== p.selected) p.onSelect(at.id) }
    else if (at.kind === 'more') openMenu(!s.menu, true)
    else p.onAdd?.(at.node)
  }
  // The menu of a tab at the pointer. The tab takes focus first, so the menu gives it back to the tab.
  function onContext(event) {
    const at = hit(event.target), p = self.props
    // During a drag it only ends the drag: the strip holds the pointer, so the event names no tab.
    if (drag && (drag.on || p.onMenu)) { event.preventDefault(); return endDrag(false) }
    if (!p.onMenu || at?.id === undefined) return
    event.preventDefault()
    el.setAttribute('data-focus', 'pointer')
    focus(at.id)
    p.onMenu(at.id, { x: event.clientX, y: event.clientY })
  }
  // Which focus shows a ring. The engines guess differently when a script moves focus, as it does here with every arrow key
  // and after a close. So: none after a press in the strip, one after a key in the strip, and theirs to decide otherwise.
  function onType(event) {
    if (drag && event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      return endDrag(false)
    }
    if (event.metaKey || event.ctrlKey || event.key === 'Shift' || event.key === 'Alt') return
    if (hit(event.target)) el.setAttribute('data-focus', 'keys')
    else el.removeAttribute('data-focus')
  }
  function onKey(event) {
    const at = hit(event.target), key = event.key, p = self.props
    down = null
    if (!at || at.kind === 'menu' || event.metaKey || event.ctrlKey) return
    // A key held down is one press: it does not close tab after tab.
    if (event.repeat && (key === 'Enter' || key === ' ' || key === 'Delete' || key === 'Backspace')) return event.preventDefault()
    moving = chosen = null
    if (p.onMenu && at.id !== undefined && (key === 'ContextMenu' || (key === 'F10' && event.shiftKey))) {
      event.preventDefault()
      return p.onMenu(at.id, targetOf(at.id))
    }
    const stops = s.shown.map(tab => tab.id)
    if (s.hidden.length) stops.push(MORE)
    if (p.onAdd) stops.push(ADD)
    const here = stops.indexOf(at.kind === 'more' ? MORE : at.kind === 'add' ? ADD : at.id)
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const step = (key === 'ArrowRight') === !el.matches?.(':dir(rtl)') ? 1 : -1
      if (event.altKey) { if (at.kind === 'tab') move(at.id, step) } else focus(stops[(here + step + stops.length) % stops.length])
    } else if (event.altKey) return
    else if (key === 'Home') focus(s.shown[0]?.id)
    else if (key === 'End') focus(s.shown.at(-1)?.id)
    else if ((key === 'Delete' || key === 'Backspace') && at.kind !== 'more' && at.kind !== 'add') close(at.id)
    else if (key === 'ArrowDown' && at.kind === 'more') openMenu(true, true)
    else return
    event.preventDefault()
  }
  // The Tab stop follows focus inside the row and returns to the selected tab when focus leaves it.
  function onFocus(event) {
    const at = hit(event.target)
    let next = s.roving
    if (event.type === 'focusin') { if (at && at.kind !== 'menu' && at.kind !== 'close') next = at.kind === 'more' ? MORE : at.kind === 'add' ? ADD : at.id }
    else if (at && (event.relatedTarget ? !row().contains(event.relatedTarget) && !inMenu(event.relatedTarget) : el.ownerDocument.hasFocus())) next = null
    if (next !== s.roving) { s.roving = next; self.render() }
  }

  // An item dragged from elsewhere, for example a tab of another strip. The rectangles are read at its start, and again when tabs come or go.
  function aim() {
    const way = direction(), area = rect(fit), band = rect(row())
    over = { way, rects: [...list.children].map(item => along(item, way)), ids: s.shown.map(tab => tab.id), left: way > 0 ? area.left : -area.right,
      band: { ...band, left: Math.max(area.left, band.left), right: Math.min(area.right, band.right) }, at: -1 }
  }
  function onForeign(event) {
    const p = self.props, detail = event.detail
    if (event.target === el || !p.onDrop || !p.accepts?.includes(detail?.item?.kind)) return
    if (event.type === 'ui-dragstart') return aim()
    if (!over) return
    const x = over.way * detail.at.x, rects = over.rects, inside = !detail.home && contains(over.band, detail.at.x, detail.at.y)
    let at = -1
    if (inside) { at = 0; for (const box of rects) if ((box.left + box.right) / 2 < x) at++ }
    const done = event.type === 'ui-dragend'
    if (marker && (done || at !== over.at)) {
      over.at = at
      if (at < 0 || done) marker.removeAttribute('data-on')
      else {
        marker.style.transform = 'translateX(' + over.way * ((at < rects.length ? rects[at].left - gap / 2 : rects.length ? rects.at(-1).right + gap / 2 : over.left) - over.left) + 'px)'
        marker.setAttribute('data-on', '')
      }
    }
    if (!done) { if (inside) event.preventDefault(); return }
    const ids = over.ids
    over = null
    if (!inside || !detail.dropped || event.defaultPrevented) return
    event.preventDefault()
    p.onDrop(detail.item, at < ids.length ? p.tabs.findIndex(tab => tab.id === ids[at]) : ids.length ? p.tabs.findIndex(tab => tab.id === ids.at(-1)) + 1 : 0)
  }

  // The sizes the styles give, read once, when the strip is in the document.
  function sizes() {
    if (read) return
    const css = view.getComputedStyle?.(el), px = name => parseFloat(css?.getPropertyValue(name)) || 0
    min = px('--ui-tab-min')
    max = px('--ui-tab-max')
    gap = px('--ui-tab-gap')
    button = px('--ui-tab-button')
    read = min > 0
  }
  function onResize(entries) {
    const width = entries.at(-1).contentRect.width
    if (!width) return // hidden: the row stays as it was
    sizes()
    s.width = width
    if (room(self.props) !== s.count || tight(self.props) !== fit.hasAttribute('data-tight') || size(self.props) !== sized) self.render()
    else cuts(true)
    tell()
  }
  // For a pane group: which tabs this strip has, and where the content of the selected one goes.
  function tell() {
    const p = self.props
    if (p.renderPanel || !el?.isConnected || !view.CustomEvent) return
    const tabs = p.tabs.map(tab => tab.id), now = p.selected + '\n' + tabs.join('\n')
    if (now === told) return
    told = now
    el.dispatchEvent(new view.CustomEvent('ui-tabs', { bubbles: true, composed: true, detail: { tabs, selected: p.selected, place } }))
  }

  return {
    s, sync, refs, closable, rest, tight, size: sizeOf,
    attach(root) {
      const stop = new AbortController, options = { signal: stop.signal }, top = root.ownerDocument
      el = root
      view = root.ownerDocument.defaultView
      root.addEventListener('pointerdown', onDown, options)
      root.addEventListener('pointermove', onMove, options)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, onUp, options)
      root.addEventListener('click', onClick, options)
      root.addEventListener('auxclick', onClick, options)
      root.addEventListener('contextmenu', onContext, options)
      root.addEventListener('keydown', onKey, options)
      root.addEventListener('keydown', onTab, { capture: true, signal: stop.signal })
      root.addEventListener('focusin', onFocus, options)
      root.addEventListener('focusout', onFocus, options)
      root.addEventListener('mousedown', onMouse, options)
      top.addEventListener('keydown', onType, { capture: true, signal: stop.signal })
      for (const type of ['ui-dragstart', 'ui-dragmove', 'ui-dragend']) top.addEventListener(type, onForeign, { capture: true, signal: stop.signal })
      const detach = rest.e.attach()
      // React took the strip down with its menu open (a hidden Activity) and shows it again.
      if (s.menu) { s.menu = false; self.render() }
      observer = new view.ResizeObserver(onResize)
      observer.observe(fit)
      return () => {
        if (drag) endDrag(false)
        down = null
        if (settle) { const d = settle; settle = null; home(d) }
        drag = over = null
        detach()
        stop.abort()
        observer.disconnect()
        view.cancelAnimationFrame(frame)
        view.cancelAnimationFrame(after)
        root.removeAttribute('data-settle')
        frame = after = 0
        told = null
        el = observer = null
      }
    },
    // After the view is in the document: show the menu, land a moved tab, return focus, tell the group.
    commit() {
      if (!el) return
      rest.e.commit()
      cuts()
      if (settle) land()
      if (drag?.on) redrag()
      if (over && (over.ids.length !== s.shown.length || s.shown.some((tab, i) => tab.id !== over.ids[i]))) aim()
      refocus()
      known = self.props.tabs.map(tab => tab.id)
      tell()
    },
  }
}


function view(p, h, self) {
  const e = self.e, s = e.sync(p), labels = p.labels, tabId = self.id + '-t-', own = self.id + '-p-'
  const items = s.shown.map(tab => {
    const on = tab.id === p.selected, mark = markOf(tab, labels), state = mark?.state, shut = e.closable(p, tab)
    return h('div', { key: tab.id, className: 'ui-tab-item', role: 'presentation', 'data-tab': tab.id, 'data-selected': on ? '' : undefined, 'data-closable': shut ? '' : undefined },
      h('button', {
        type: 'button', className: 'ui-tab', role: 'tab', id: tabId + idPart(tab.id), 'data-part': 'tab', 'aria-selected': on ? 'true' : 'false',
        'aria-controls': !p.renderPanel ? panelId(tab.id) : s.seen.has(tab.id) ? own + idPart(tab.id) : undefined, tabIndex: s.stop === tab.id ? 0 : -1, 'data-state': state,
      },
        state === 'pending' ? spin(h, 16) : SIGN[state] ? glyph(h, SIGN[state]) : tab.glyph ? glyph(h, tab.glyph) : null,
        h('span', { className: 'ui-tab-label' }, tab.label),
        mark?.label ? h('span', { className: 'ui-tab-said' }, mark.label) : null,
        state === 'unread' ? h('span', { className: 'ui-tab-dot' }) : null),
      shut ? h('button', { type: 'button', className: 'ui-tab-close', 'data-part': 'close', tabIndex: -1, 'aria-label': labels.close?.(tab.label) }, glyph(h, 'close', 10)) : null)
  })
  // The heaviest state among the tabs that are out of sight is on the button that lists them.
  const states = s.hidden.map(tab => tab.state?.status), heavy = HEAVY.find(state => states.includes(state)), told = heavy && labels.hidden?.(heavy, states.filter(state => state === heavy).length)
  const body = p.renderPanel
    ? h('div', { key: 'panels', className: 'ui-tab-panels' }, [...s.seen.keys()].map(id => {
      const on = id === p.selected
      return h('div', { key: id, className: 'ui-tab-panel', role: 'tabpanel', id: own + idPart(id), 'aria-labelledby': tabId + idPart(id), tabIndex: on ? 0 : undefined, hidden: !on, inert: !on }, self.dom ? s.seen.get(id) : p.renderPanel(id))
    }))
    : h('div', { key: 'place', ref: e.refs.place, className: 'ui-tab-place', 'data-tab': s.shown.some(tab => tab.id === p.selected) ? p.selected : undefined })
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-tab-strip ' + p.className : 'ui-tab-strip' },
    h('div', { key: 'row', className: 'ui-tab-row' },
      p.leading != null ? h('div', { key: 'lead', className: 'ui-tab-side' }, p.leading) : null,
      h('div', { key: 'fit', ref: e.refs.fit, className: 'ui-tab-fit', 'data-tight': e.tight(p) ? '' : undefined, style: (size => size ? { '--ui-tab-size': size } : undefined)(e.size(p)) },
        h('div', { key: 'list', ref: e.refs.list, className: 'ui-tab-list', role: 'tablist', 'aria-label': p.label, 'aria-orientation': 'horizontal' }, items),
        s.hidden.length ? h('button', {
          key: 'more', ref: e.refs.more, type: 'button', className: 'ui-tab-button', 'data-part': 'more', 'data-state': heavy, 'aria-label': told ? labels.more + ', ' + told : labels.more,
          'aria-haspopup': 'menu', 'aria-expanded': s.menu ? 'true' : 'false', tabIndex: s.stop === MORE ? 0 : -1,
        }, glyph(h, 'chevronDown'), heavy ? h('span', { className: 'ui-tab-dot' }) : null) : null,
        p.onAdd ? h('button', { key: 'add', ref: e.refs.add, type: 'button', className: 'ui-tab-button', 'data-part': 'add', 'aria-label': labels.add, tabIndex: s.stop === ADD ? 0 : -1 }, glyph(h, 'plus')) : null,
        p.onDrop && p.accepts?.length ? h('div', { key: 'marker', ref: e.refs.marker, className: 'ui-tab-marker' }) : null),
      p.trailing != null ? h('div', { key: 'trail', className: 'ui-tab-side' }, p.trailing) : null),
    body,
    h('div', { key: 'live', className: 'ui-tab-said', role: 'status' }, s.live),
    e.rest.view(h, p))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make }
export const tabStrip = /* @__PURE__ */ dom(definition)
