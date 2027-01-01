// Tooltip. Attached to a target, nothing is wrapped. All tooltips of a document share one element in
// the top layer and one clock, so one is open at a time and the next one opens at once. Styles in tooltip.css.
const GRACE = 300
let tip = null, open = null, timer = 0, closedAt = -Infinity, watch = null
const now = () => performance.now()
const isOpen = () => { try { return tip.matches(':popover-open') } catch { return !!tip?.isConnected } }

function nameOf(target) {
  const by = target.getAttribute('aria-labelledby')
  return (target.getAttribute('aria-label') || (by && by.split(/\s+/).map(id => target.ownerDocument.getElementById(id)?.textContent).join(' ')) ||
    target.labels?.[0]?.textContent || target.getAttribute('alt') || target.textContent || '').trim()
}
function place(target, side) {
  // One check: with CSS anchor positioning the style sheet places it. Without, the place is set here, when it opens.
  if (globalThis.CSS?.supports?.('position-area: block-start')) return
  const box = target.getBoundingClientRect(), own = tip.getBoundingClientRect(), gap = 6
  const up = side !== 'bottom' && box.top - own.height - gap >= 4 || box.bottom + own.height + gap > innerHeight
  const x = side === 'start' ? box.left - own.width - gap : side === 'end' ? box.right + gap : box.left + (box.width - own.width) / 2
  const y = side === 'start' || side === 'end' ? box.top + (box.height - own.height) / 2 : up ? box.top - own.height - gap : box.bottom + gap
  tip.style.left = Math.max(4, Math.min(x, innerWidth - own.width - 4)) + 'px'
  tip.style.top = Math.max(4, Math.min(y, innerHeight - own.height - 4)) + 'px'
}
function fill(o) {
  tip.replaceChildren(o.text)
  if (o.shortcut) {
    const keys = document.createElement('kbd')
    keys.textContent = o.shortcut
    tip.append(keys)
  }
  tip.dataset.side = o.side || 'top'
}
function show(state) {
  clearTimeout(timer)
  const { target, o } = state
  if (!target.isConnected || open === state) return
  const instant = !!open || now() - closedAt < GRACE
  hide(true)
  if (!tip) {
    tip = document.createElement('div')
    tip.className = 'ui-tooltip'
    tip.setAttribute('role', 'tooltip')
    tip.popover = 'manual'
    tip.addEventListener('pointerenter', () => clearTimeout(timer))
    tip.addEventListener('pointerleave', () => hide())
  }
  fill(o)
  tip.toggleAttribute('data-instant', instant)
  // Inside a modal dialog everything outside it is inert, so the tooltip lives where its target does.
  const parent = target.closest('dialog[open]') || target.closest('.rx2') || document.body
  if (tip.parentNode !== parent) parent.append(tip)
  // A focus that a closing popover hands back arrives while that popover is still hiding: nothing can be shown then.
  try { tip.showPopover?.({ source: target }) } catch { return }
  place(target, o.side)
  open = state
  watch = new AbortController
  document.addEventListener('scroll', () => hide(), { capture: true, passive: true, signal: watch.signal })
  const gone = new MutationObserver(() => target.isConnected || hide())
  gone.observe(document, { childList: true, subtree: true })
  watch.signal.addEventListener('abort', () => gone.disconnect())
}
function hide(quiet) {
  clearTimeout(timer)
  if (!open) return
  open = null
  watch.abort()
  if (!quiet) closedAt = now()
  if (isOpen()) tip.hidePopover?.()
  if (!tip.showPopover) tip.remove()
}

export function tooltip(target, options) {
  const stop = new AbortController, on = { signal: stop.signal }
  const state = { target, o: { ...options } }
  let pressed = false
  const describe = () => {
    const name = nameOf(target), text = state.o.text
    if (!name && !state.warned) { state.warned = true; console.error('@remixxx/ui tooltip: the target has no accessible name of its own', target) }
    if (!text || text.trim().toLowerCase() === name.toLowerCase()) target.removeAttribute('aria-description')
    else target.setAttribute('aria-description', text)
  }
  describe()
  target.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || pressed) return
    clearTimeout(timer)
    if (open === state) return
    const wait = open || now() - closedAt < GRACE ? 0 : state.o.delay ?? 500
    if (wait > 0) timer = setTimeout(show, wait, state)
    else show(state)
  }, on)
  target.addEventListener('pointerleave', () => {
    pressed = false
    clearTimeout(timer)
    // Time to reach the tooltip itself, which may hold the pointer.
    if (open === state) timer = setTimeout(hide, 80)
  }, on)
  target.addEventListener('pointerdown', () => { pressed = true; if (open === state) hide(); else clearTimeout(timer) }, on)
  target.addEventListener('click', () => { if (open === state) hide() }, on)
  target.addEventListener('focus', () => { if (target.matches(':focus-visible')) show(state) }, on)
  target.addEventListener('blur', () => { if (open === state) hide() }, on)
  target.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || open !== state) return
    event.preventDefault()
    event.stopPropagation()
    hide()
  }, on)
  return {
    update(next) {
      for (const key in next) next[key] === undefined ? delete state.o[key] : state.o[key] = next[key]
      describe()
      if (open === state) { fill(state.o); place(target, state.o.side) }
    },
    signal: stop.signal,
    dispose() {
      if (stop.signal.aborted) return
      if (open === state) hide(true)
      else if (!open) clearTimeout(timer)
      target.removeAttribute('aria-description')
      stop.abort()
    },
  }
}
