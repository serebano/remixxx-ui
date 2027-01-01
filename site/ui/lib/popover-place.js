// Measure after entering the top layer. The containing panel may clip its own contents.
export function position(panel, anchor, point, above = false, { end = false, start = false, gap = 6 } = {}) {
  // Measured from the edge of the window: WebKit squeezes a tooltip near the right edge.
  panel.style.left = '0px'
  const rect = anchor.getBoundingClientRect()
  const { width, height } = panel.getBoundingClientRect()
  const x = point ? point.x : end ? rect.right - width : start ? rect.left : rect.left + (rect.width - width) / 2
  const bottom = point ? point.y : rect.bottom + gap
  const top = (point ? point.y : rect.top - gap) - height
  const y = (above || bottom + height > innerHeight - 8) && top >= 8 ? top : bottom
  const edge = 'fit' in panel.dataset ? 6 : 8
  panel.style.left = Math.max(edge, Math.min(x, innerWidth - width - edge)) + 'px'
  panel.style.top = Math.max(8, Math.min(y, innerHeight - height - 8)) + 'px'
  return y === top
}
// An open popover is placed again when its own size, its anchor's place or the window has changed: once in a frame, and not
// while the pointer is held in it. What stands in it hears of a move as of a scroll. Returns what ends this.
export function follow(panel, anchor, place) {
  const view = panel.ownerDocument.defaultView
  // Without frames, as in a test's document, it stays where it opened.
  if (!view.requestAnimationFrame) return () => {}
  const stop = new view.AbortController, { signal } = stop
  const read = () => {
    const a = anchor.getBoundingClientRect()
    return [a.left, a.top, a.width, a.height, panel.offsetWidth, panel.offsetHeight, view.innerWidth, view.innerHeight].join()
  }
  let frame = 0, pressed = false, seen = read(), sizes
  const end = () => { stop.abort(); sizes?.disconnect(); view.cancelAnimationFrame(frame) }
  const run = () => {
    frame = 0
    // It can leave the page with no toggle event.
    if (!panel.matches(':popover-open')) return end()
    // A button that is hidden or gone has no box: the popover stays where it is.
    const box = anchor.getBoundingClientRect()
    if (pressed || !box.width && !box.height || read() === seen) return
    const { left, top } = panel.style, scroll = panel.scrollTop
    place()
    panel.scrollTop = scroll
    seen = read()
    if (panel.style.left !== left || panel.style.top !== top) panel.dispatchEvent(new view.Event('scroll'))
  }
  const later = () => { frame ||= view.requestAnimationFrame(run) }
  const release = () => { if (pressed) { pressed = false; later() } }
  panel.addEventListener('pointerdown', () => { pressed = true }, { signal })
  for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, release, { capture: true, signal })
  view.addEventListener('blur', release, { signal })
  view.addEventListener('resize', later, { signal })
  // A scroll in a shadow root does not reach the window.
  for (const at of new Set([view, panel.getRootNode()])) at.addEventListener('scroll', event => { if (!panel.contains(event.target)) later() }, { capture: true, passive: true, signal })
  if (view.ResizeObserver) {
    sizes = new view.ResizeObserver(later)
    sizes.observe(panel)
    // An anchor moves with no new size of its own, so what it stands in is watched too.
    for (let at = anchor; at; at = at.parentElement) sizes.observe(at)
  }
  return end
}
