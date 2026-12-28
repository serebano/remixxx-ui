// Sort list: rows that can be switched on and off and moved to another place, for example the rows of a
// sidebar while the user customizes it. One definition on core.js. A row follows the pointer with a
// transform, the others make room with a transform, and the host hears the new order once, at the end.
import { dom } from './core.js'
import { glyph } from './glyph.js'

const words = { done: 'Done', move: name => 'Move ' + name, moved: (name, place, count) => name + ', ' + place + ' of ' + count }
const place = (items, from, to) => {
  const next = items.slice()
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

function make(self) {
  let drag = null, frame = 0, held = null, until = 0
  const win = () => self.el.ownerDocument.defaultView
  const rows = () => [...self.el.querySelectorAll('.ui-sort-row')]
  const order = items => self.props.onChange?.(items)
  const tiles = () => self.props.look === 'tiles'
  // How many tiles stand in one line: a tile moves up or down by that many places.
  const across = () => { const tops = rows().map(node => node.offsetTop); return Math.max(1, tops.filter(top => top === tops[0]).length) }
  const e = {
    said: '',
    check(id, checked) { order(self.props.items.map(item => item.id === id ? { ...item, checked } : item)) },
    say(item, to) {
      e.said = { ...words, ...self.props.labels }.moved(item.label, to + 1, self.props.items.length)
      self.render()
    },
    // The handle moves its row with the arrow keys, Home and End. It keeps the focus, because rows are matched by their ID.
    key(event, id) {
      if (drag) return
      const items = self.props.items, from = items.findIndex(item => item.id === id), last = items.length - 1
      const line = tiles() ? across() : 1, ahead = tiles() && win().getComputedStyle(self.el).direction === 'rtl' ? -1 : 1
      const step = { ArrowUp: -line, ArrowDown: line, ...(tiles() && { ArrowLeft: -ahead, ArrowRight: ahead }) }[event.key]
      // Above a last line that is shorter, down goes to its end.
      const below = step === line && Math.floor(from / line) < Math.floor(last / line) ? last : from
      const to = step ? (items[from + step] ? from + step : below) : { Home: 0, End: last }[event.key]
      if (to === undefined || event.metaKey || event.ctrlKey || event.altKey) return
      event.preventDefault()
      if (to === from) return
      held = event.currentTarget
      until = performance.now() + 1000
      order(place(items, from, to))
      // The host may take the list away when it hears the order, or before the next frame.
      if (!self.el) return
      e.say(items[from], to)
      win().requestAnimationFrame(() => { if (self.el) rows()[to]?.scrollIntoView({ block: 'nearest' }) })
    },
    // Heard on the window during a drag: an engine that gives no focus to a pressed button sends the key to the page.
    escape(event) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      e.end(false)
    },
    // A row that moves in the document loses the focus. Its handle gets it back, unless something else took it.
    commit() {
      if (held?.isConnected && performance.now() < until && held.ownerDocument.activeElement === held.ownerDocument.body) held.focus({ preventScroll: true })
    },
    down(event, id) {
      if (event.button || drag) return
      const list = rows(), from = self.props.items.findIndex(item => item.id === id), row = list[from], handle = event.currentTarget
      if (!row) return
      handle.setPointerCapture?.(event.pointerId)
      const boxes = list.map(node => node.getBoundingClientRect()), step = boxes.length > 1 ? boxes[1].top - boxes[0].top : boxes[0].height
      const scroller = row.parentElement
      drag = { list, row, handle, from, to: from, step, y: event.clientY, at: event.clientY, x: event.clientX, atX: event.clientX, boxes, scroller, scroll: scroller.scrollTop, moved: false }
      win().addEventListener('keydown', e.escape, true)
    },
    move(event) {
      if (!drag) return
      drag.at = event.clientY
      drag.atX = event.clientX
      frame ||= win().requestAnimationFrame(e.draw)
    },
    draw() {
      frame = 0
      if (!drag) return
      const { list, row, from, step, y, at, scroller, scroll } = drag, last = list.length - 1
      if (!drag.moved) {
        if (Math.abs(at - y) < 3 && !(tiles() && Math.abs(drag.atX - drag.x) >= 3)) return
        drag.moved = true
        row.dataset.dragging = ''
        scroller.dataset.sorting = ''
      }
      // Near an edge of a list that scrolls, it scrolls along.
      const box = scroller.getBoundingClientRect(), near = at < box.top + 16 ? -6 : at > box.bottom - 16 ? 6 : 0, before = scroller.scrollTop
      if (near) scroller.scrollTop += near
      if (tiles()) {
        // The tile follows the pointer both ways, not past the outer places, and takes the place that its middle is nearest to.
        // The others go to the place beside.
        const { boxes, x, atX } = drag, within = (side, by) => {
          const all = boxes.map(box => box[side] - boxes[from][side])
          return Math.min(Math.max(...all), Math.max(Math.min(...all), by))
        }
        const right = within('left', atX - x), down = within('top', at - y + scroller.scrollTop - scroll)
        const far = box => Math.hypot(box.left - boxes[from].left - right, box.top - boxes[from].top - down)
        const to = boxes.reduce((best, box, i) => far(box) < far(boxes[best]) ? i : best, from)
        row.style.transform = 'translate(' + right + 'px, ' + down + 'px)'
        list.forEach((node, i) => {
          const next = i > from && i <= to ? i - 1 : i < from && i >= to ? i + 1 : i
          if (node !== row) node.style.transform = next === i ? '' : 'translate(' + (boxes[next].left - boxes[i].left) + 'px, ' + (boxes[next].top - boxes[i].top) + 'px)'
        })
        drag.to = to
        if (scroller.scrollTop !== before) frame = win().requestAnimationFrame(e.draw)
        return
      }
      const by = Math.min((last - from) * step, Math.max(-from * step, at - y + scroller.scrollTop - scroll)), to = from + Math.round(by / step)
      row.style.transform = 'translateY(' + by + 'px)'
      list.forEach((node, i) => { if (node !== row) node.style.transform = i > from && i <= to ? 'translateY(' + -step + 'px)' : i < from && i >= to ? 'translateY(' + step + 'px)' : '' })
      drag.to = to
      if (scroller.scrollTop !== before) frame = win().requestAnimationFrame(e.draw)
    },
    end(keep) {
      if (!drag) return
      win().cancelAnimationFrame(frame)
      win().removeEventListener('keydown', e.escape, true)
      frame = 0
      const { list, row, handle, from, to, scroller, moved } = drag
      drag = null
      // The rows are at their new places in the same frame, so the transforms go without a transition.
      delete row.dataset.dragging
      delete scroller.dataset.sorting
      for (const node of list) node.style.transform = ''
      if (!keep || !moved || to === from) return
      const items = self.props.items
      held = handle
      until = performance.now() + 1000
      order(place(items, from, to))
      e.say(items[from], to)
    },
    up() { if (drag) { e.draw(); e.end(true) } },
    cancel() { e.end(false) },
    attach: () => () => e.end(false),
  }
  return e
}

function view(p, h, self) {
  const e = self.e, label = { ...words, ...p.labels }
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-sort ' + p.className : 'ui-sort', role: 'group', 'aria-label': p.label, 'data-look': p.look },
    (p.title || p.onDone) && h('div', { key: 'h', className: 'ui-sort-head' },
      h('span', { className: 'ui-sort-title' }, p.title),
      p.onDone && h('button', { type: 'button', className: 'ui-sort-done', tabIndex: 0, 'aria-label': label.doneLabel, onClick: () => p.onDone() }, label.done)),
    h('div', { key: 'l', className: 'ui-sort-list', role: 'list' }, p.items.map(item =>
      h('div', { key: item.id, className: 'ui-sort-row', role: 'listitem' },
        h('label', { className: 'ui-sort-item' },
          h('input', { type: 'checkbox', className: 'ui-sort-check', checked: !!item.checked, disabled: item.disabled || undefined, tabIndex: 0, onChange: event => e.check(item.id, event.target.checked) }),
          item.glyph && p.look !== 'tiles' && glyph(h, item.glyph, 16),
          h('span', { className: 'ui-sort-label' }, item.label)),
        h('button', { type: 'button', className: 'ui-sort-handle', tabIndex: 0, 'aria-label': label.move(item.label), onKeyDown: event => e.key(event, item.id), onPointerDown: event => e.down(event, item.id), onPointerMove: e.move, onPointerUp: e.up, onPointerCancel: e.cancel, onLostPointerCapture: e.cancel })))),
    h('div', { key: 's', className: 'ui-sort-status', role: 'status' }, e.said))
}

export const definition = { view, make, defaults: { items: [] } }
export const sortList = /* @__PURE__ */ dom(definition)
