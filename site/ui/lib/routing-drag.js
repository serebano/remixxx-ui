// Capture only a row grip or an output port. Other pointers belong to the shared stage.
export function dragRows(self, e) {
  const { attach, commit } = e
  let drag, target
  function cancel() {
    target?.removeAttribute('data-target')
    target = null
    if (!drag) return
    const { el, pointerId, path } = drag
    drag = null
    path?.remove()
    if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId)
  }
  function down(event) {
    const el = event.target.closest('[data-port], [data-grip]')
    if (!el || event.button !== 0 || drag || !e.live || self.props.visible === false) return
    const row = el.closest('[data-row]'), doc = el.ownerDocument
    const { pointerId } = event
    el.setPointerCapture(pointerId)
    drag = { row, el, pointerId, state: self.props.state }
    if (el.dataset.port) {
      const ns = 'http://www.w3.org/2000/svg'
      const path = drag.path = doc.createElementNS(ns, 'svg')
      path.setAttribute('class', 'hc-links rubber')
      path.setAttribute('aria-hidden', 'true')
      path.appendChild(doc.createElementNS(ns, 'path'))
      self.el.appendChild(path)
    }
  }
  function move(ev) {
    if (!drag || ev.pointerId !== drag.pointerId) return
    const { row, path, el } = drag
    const { clientX: x, clientY: y } = ev
    const hit = el.ownerDocument.elementFromPoint(x, y)?.closest('[data-row]')
    target?.removeAttribute('data-target')
    target = null
    if (hit && self.el.contains(hit) && hit.dataset.group === (path ? 'destinations' : row.dataset.group)) {
      target = hit
      target.setAttribute('data-target', '')
    }
    if (path) {
      const a = el.getBoundingClientRect(), b = self.el.getBoundingClientRect()
      const scale = self.el.clientWidth / b.width
      const x0 = (a.left + a.width / 2 - b.left) * scale, y0 = (a.top + a.height / 2 - b.top) * scale
      const x1 = (x - b.left) * scale, y1 = (y - b.top) * scale, mid = (x0 + x1) / 2
      path.firstChild.setAttribute('d', `M${x0} ${y0}C${mid} ${y0} ${mid} ${y1} ${x1} ${y1}`)
    }
  }
  function up(ev) {
    if (!drag || ev.pointerId !== drag.pointerId) return
    move(ev)
    const { row, path, state } = drag, end = target
    cancel()
    if (!end || end === row || state !== self.props.state) return
    const id = row.dataset.row, index = Number(end.dataset.index)
    if (path) self.props.onChange({ type: 'set-line', id, to: end.dataset.row })
    else if (row.dataset.group === 'criteria') self.props.onChange({ type: 'move-criterion', id, index })
    else {
      const order = [...state.fallback]
      order.splice(index, 0, ...order.splice(Number(row.dataset.index), 1))
      self.props.onChange({ type: 'fallback', kind: null, order })
    }
  }
  e.attach = root => {
    const detach = attach(root)
    const handlers = { pointerdown: down, pointermove: move, pointerup: up, pointercancel: cancel, lostpointercapture: cancel }
    for (const [type, fn] of Object.entries(handlers)) root.addEventListener(type, fn)
    root.ownerDocument.addEventListener('visibilitychange', cancel)
    return () => {
      cancel()
      for (const [type, fn] of Object.entries(handlers)) root.removeEventListener(type, fn)
      root.ownerDocument.removeEventListener('visibilitychange', cancel)
      detach()
    }
  }
  e.commit = () => {
    if (drag && (drag.state !== self.props.state || !drag.el.isConnected || self.props.visible === false)) cancel()
    commit()
    if (e.refocus) {
      const again = self.el.querySelector('[data-part="' + e.refocus + '"]')
      e.refocus = null
      if (again && self.el.ownerDocument?.activeElement !== again) again.focus?.()
    }
  }
  return e
}
