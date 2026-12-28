/** A keyboard and pointer separator. Host owns the layout and measured size. */
export function splitter({ label, axis = 'x', reverse = false, min, max, get, set, reset }) {
  const el = document.createElement('div')
  el.className = 'r-splitter'
  el.dataset.component = 'Splitter'
  el.tabIndex = 0
  el.setAttribute('role', 'separator')
  el.setAttribute('aria-label', label)
  el.setAttribute('aria-orientation', axis === 'x' ? 'vertical' : 'horizontal')
  const direction = reverse ? -1 : 1
  const value = v => typeof v === 'function' ? v() : v
  function update(size) {
    const low = value(min), high = Math.max(low, value(max))
    const actual = Math.max(low, Math.min(Math.round(size), high))
    if (size !== undefined && Number.isFinite(actual)) set(actual)
    for (const [key, number] of [['min', low], ['max', high], ['now', get()]]) {
      el.setAttribute('aria-value' + key, String(Math.round(number)))
    }
  }
  update()
  el.onfocus = () => update()
  const point = e => axis === 'x' ? e.clientX : e.clientY
  el.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    e.preventDefault()
    el.focus({ preventScroll: true })
    el.setPointerCapture(e.pointerId)
    const initial = get(), start = point(e)
    el.dataset.dragging = ''
    el.onpointermove = move => {
      if (move.pointerId === e.pointerId) update(initial + (point(move) - start) * direction)
    }
  }
  el.onlostpointercapture = () => {
    delete el.dataset.dragging
    el.onpointermove = null
  }
  el.ondblclick = () => update(value(reset))
  el.onkeydown = e => {
    const keys = axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
    const delta = keys.indexOf(e.key)
    const size = delta >= 0 ? get() + direction * (delta ? 1 : -1) * (e.shiftKey ? 40 : 8)
      : e.key === 'Home' ? value(min) : e.key === 'End' ? value(max) : e.key === 'Enter' ? value(reset) : undefined
    if (size == null) return
    e.preventDefault()
    update(size)
  }
  return el
}
