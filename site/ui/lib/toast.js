// Toasts. One store per document, shared by the DOM form (toaster) and the React form (Toaster in
// react-dialogs.js). The store owns the region, the toast elements, the timers and the queue, so a
// toaster that takes over finds everything as it was. Styles are in toast.css.
import './held-key.js'
import { icon } from './icons.js'
import { finish, mark } from './mark.js'
import { labelsFor } from './labels.js'

const GLYPH = { info: 'info', success: 'circleCheck', warning: 'alert', error: 'stopSign' }
const now = () => performance.now()
const frame = fn => (globalThis.requestAnimationFrame || setTimeout)(fn)
const shown = [], waiting = [], claims = [], watchers = new Set
let seq = 0, version = 0, region = null, list, polite, urgent, listening = false
let hover = false, inside = false, before = null, queued = false, saying = 0, order = []

const active = () => claims[0]
const options = () => active()?.options
const held = () => hover || inside || !active() || document.hidden
const el = (tag, className, ...kids) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  node.append(...kids)
  return node
}
function changed() {
  version++
  for (const fn of watchers) fn()
}

// Time. A toast keeps what is left of its time while the stack is held.
function arm(item) {
  clearTimeout(item.timer)
  item.timer = 0
  if (held() || !Number.isFinite(item.left)) return
  item.at = now()
  item.timer = setTimeout(dismiss, Math.max(0, item.left), item.id)
}
function hold(item) {
  if (!item.timer) return
  clearTimeout(item.timer)
  item.timer = 0
  item.left = Math.max(0, item.left - (now() - item.at))
}
function clock() {
  for (const item of shown) held() ? hold(item) : item.timer || arm(item)
}

// A slot holds a string or a node. Anything else is content for React, which fills the slot itself.
function slot(node, content, old) {
  if (old !== content && old?.nodeType) old.dispose?.()
  if (typeof content === 'string' || content?.nodeType) { node.replaceChildren(content); node.removeAttribute('data-slot') }
  else if (content == null || content === false) node.replaceChildren()
  else { if (old !== content && (typeof old === 'string' || old?.nodeType)) node.replaceChildren(); node.setAttribute('data-slot', '') }
  node.hidden = content == null || content === false
}
function button(className, text, name, press) {
  const node = el('button', className, text)
  node.type = 'button'
  node.tabIndex = 0
  if (name) node.setAttribute('aria-label', name)
  node.addEventListener('click', press)
  return node
}
function fill(item, old) {
  const o = item.o, words = labelsFor(options()?.labels)
  if (!item.el) {
    item.titleEl = el('div', 'ui-toast-title')
    item.textEl = el('div', 'ui-toast-text')
    item.el = el('div', 'ui-toast', el('span', 'ui-toast-glyph'), el('div', 'ui-toast-body', item.titleEl, item.textEl))
    item.el.dataset.toast = item.id
    item.el.dataset.component = 'Toast'
  }
  const root = item.el, focused = root.contains(document.activeElement) ? document.activeElement.className : ''
  root.dataset.tone = o.tone
  // Work that runs shows the waiting mark of the library, which is the mark at work.
  // When the work ends the words change at once; the mark forms the icon before the glyph of the result takes its place.
  const box = root.firstChild, was = box.firstChild, busy = o.glyph === 'loader'
  if (was?.matches?.('.ui-mark')) {
    item.after = busy ? null : () => icon(o.glyph || GLYPH[o.tone], 16)
    if (busy) was.update({ state: 'working' })
    else finish(was, o.tone !== 'error' && o.tone !== 'warning').then(() => {
      if (!item.after || box.firstChild !== was) return
      was.dispose()
      box.replaceChildren(item.after())
    })
  } else box.replaceChildren(busy ? mark({ size: 16, state: 'working', className: 'ui-spin' }) : icon(o.glyph || GLYPH[o.tone], 16))
  slot(item.titleEl, o.title, old?.title)
  slot(item.textEl, o.text, old?.text)
  while (root.childNodes.length > 2) root.lastChild.remove()
  if (o.action) root.append(button('ui-toast-action', o.action.label, '', () => { const run = item.o.action.run; dismiss(item.id); run() }))
  if (o.dismissible) root.append(button('ui-toast-dismiss', icon('close', 14), words.dismiss, () => dismiss(item.id)))
  if (focused) root.getElementsByClassName(focused)[0]?.focus({ preventScroll: true })
}

// Speech. Two elements that exist as long as the region: one polite, one an alert. Only the words of
// title and text go there, after the region has found its place, so a toast is announced once.
function say() {
  saying = 0
  if (!region || !active()) return
  place()
  for (const item of shown) {
    const words = (item.titleEl.textContent + ' ' + item.textEl.textContent).trim(), key = item.o.tone + '\n' + words
    if (item.said === key) continue
    item.said = key
    if (words) (item.o.tone === 'error' ? urgent : polite).replaceChildren(el('div', '', words))
  }
}
const announce = () => { saying ||= setTimeout(say, 50) }

// Movement of what stays when something else changes: from where it was to where it is, by transform only.
// The places are read once before and once after the change, never during the motion.
const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function glide(nodes, change) {
  const from = region?.isConnected && !still() ? nodes.map(node => node.getBoundingClientRect()) : null
  change()
  if (!from) return
  const style = getComputedStyle(region), duration = parseFloat(style.getPropertyValue('--ui-motion')) * 1000 || 0, easing = style.getPropertyValue('--ui-ease').trim() || 'ease'
  nodes.forEach((node, i) => {
    if (!node.isConnected || node.dataset.leaving != null || !node.animate) return
    const to = node.getBoundingClientRect(), x = from[i].left - to.left, y = from[i].top - to.top
    if ((x || y) && from[i].width) node.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration, easing })
  })
}
const flow = change => shown.length > 1 ? glide(shown.map(item => item.el), change) : change()
function leave(item) {
  const node = item.el
  clearTimeout(item.timer)
  for (const content of [item.o.title, item.o.text, node?.firstChild?.firstChild]) if (content?.nodeType) content.dispose?.()
  if (!node?.isConnected) return void node?.remove()
  if (node.contains(document.activeElement)) {
    const next = shown.find(other => other !== item)?.el.querySelector('button')
    const back = next || (before?.isConnected ? before : null)
    back ? back.focus({ preventScroll: true }) : document.activeElement.blur()
  }
  node.dataset.leaving = ''
  node.inert = true
  const gone = () => node.remove()
  node.addEventListener('transitionend', event => { if (event.target === node && event.propertyName === 'opacity') gone() })
  setTimeout(gone, 250)
}
function show(item) {
  shown.push(item)
  fill(item)
  list.append(item.el)
  item.left = item.o.duration ?? options().duration ?? 5000
  if (!(item.left > 0)) item.left = Infinity
  arm(item)
}
function promote() {
  const o = options()
  if (!o || !list) return
  while (waiting.length && shown.length < o.max) show(waiting.shift())
  while (waiting.length > o.queue) {
    const spare = waiting.findIndex(item => item.o.tone !== 'error')
    leave(waiting.splice(spare < 0 ? 0 : spare, 1)[0])
  }
}

export function toast(given) {
  const id = given.id ?? 'toast-' + ++seq
  if (typeof document === 'undefined') return id
  const o = { tone: 'info', dismissible: true }
  for (const key in given) if (given[key] !== undefined) o[key] = given[key]
  o.id = id
  o.tone in GLYPH || (o.tone = 'info')
  const item = shown.find(it => it.id === id) || waiting.find(it => it.id === id)
  if (item) {
    const old = item.o
    item.o = o
    if (item.el) {
      fill(item, old)
      item.left = o.duration ?? options()?.duration ?? 5000
      if (!(item.left > 0)) item.left = Infinity
      arm(item)
    }
  } else {
    waiting.push({ id, o, el: null, timer: 0, left: 0, at: 0, said: '' })
    ready()
    flow(promote)
  }
  changed()
  announce()
  return id
}
toast.dismiss = dismiss
function dismiss(id) {
  if (typeof document === 'undefined') return
  flow(() => {
    for (const from of [shown, waiting]) {
      for (let i = from.length; i--;) if (id == null || from[i].id === id) leave(from.splice(i, 1)[0])
    }
    promote()
  })
  changed()
  announce()
}

// The region and its place. While a modal dialog is open everything outside it is inert, also in the
// top layer, so the region lives inside the topmost modal dialog and is shown last, above its backdrop.
function build() {
  list = el('div', 'ui-toaster-list')
  polite = el('div', 'ui-toaster-say')
  urgent = el('div', 'ui-toaster-say')
  polite.setAttribute('aria-live', 'polite')
  urgent.setAttribute('role', 'alert')
  region = el('section', 'ui-toaster', list, polite, urgent)
  region.setAttribute('role', 'region')
  region.dataset.component = 'Toaster'
  region.popover = 'manual'
  // The height of the stack, for the style sheet: it decides whether the toasts fit under a dialog.
  if (globalThis.ResizeObserver) (heights = new ResizeObserver(([entry]) => region.style.setProperty('--ui-toast-stack', (entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height) + 'px'))).observe(list)
  region.addEventListener('pointerenter', () => { hover = true; clock() })
  region.addEventListener('pointerleave', () => { hover = false; clock() })
  region.addEventListener('focusin', event => {
    if (!inside) before = event.relatedTarget
    inside = true
    clock()
  })
  region.addEventListener('focusout', event => {
    if (region.contains(event.relatedTarget)) return
    inside = false
    clock()
  })
  region.addEventListener('keydown', event => {
    const id = event.key === 'Escape' && !event.isComposing && event.target.closest?.('.ui-toast')?.dataset.toast
    if (!id) return
    event.preventDefault()
    event.stopPropagation()
    dismiss(id)
  })
}
function topModal() {
  const open = [...document.querySelectorAll('dialog[open]')].filter(dialog => dialog.matches(':modal'))
  order = order.filter(dialog => open.includes(dialog)).concat(open.filter(dialog => !order.includes(dialog)))
  return order.at(-1) || null
}
function place() {
  queued = false
  const claim = active()
  if (!region || !claim) return
  const o = claim.options, words = labelsFor(o.labels), home = claim.home
  region.dataset.position = o.position || 'bottom-end'
  region.setAttribute('aria-label', words.notifications)
  claim.id ? region.id = claim.id : region.removeAttribute('id')
  region.className = 'ui-toaster' + (region.classList.contains('rx2') ? ' rx2' : '') + (claim.className ? ' ' + claim.className : '')
  const parent = home.isConnected ? topModal() || home : null
  if (region.parentNode === parent) return void (parent && !isOpen() && region.showPopover?.())
  if (!parent) { if (isOpen()) region.hidePopover(); return void region.remove() }
  // Toasts that are on screen do not jump when a dialog or a drawer changes their place.
  shown.length && isOpen() ? glide([region], () => move(parent, home)) : move(parent, home)
}
function move(parent, home) {
  const focused = region.contains(document.activeElement) ? document.activeElement : null
  if (isOpen()) region.hidePopover()
  // Outside a themed root the region carries the tokens itself, with the scheme and density of its home.
  const root = parent === home || parent.closest('.rx2') ? null : home.closest('.rx2')
  region.classList.toggle('rx2', !!root)
  for (const key of ['theme', 'density']) root?.dataset[key] ? region.dataset[key] = root.dataset[key] : delete region.dataset[key]
  polite.replaceChildren()
  urgent.replaceChildren()
  region.dataset.moving = ''
  parent.append(region)
  region.showPopover?.()
  focused?.focus({ preventScroll: true })
  frame(() => { delete region.dataset.moving })
}
const isOpen = () => { try { return region.matches(':popover-open') } catch { return false } }
const replace = () => { queued ||= (queueMicrotask(place), true) }
// A dialog that opens or closes changes its `open` attribute. That is seen in every engine, also where
// dialogs have no toggle events, and at the end of the task, when the dialog is modal.
let watcher = null, heights = null
function listen(on) {
  if (on === listening) return
  listening = on
  document[on ? 'addEventListener' : 'removeEventListener']('visibilitychange', clock)
  if (!on) return void watcher.disconnect()
  watcher ||= new MutationObserver(records => { if (records.some(record => record.target.localName === 'dialog')) place() })
  watcher.observe(document, { attributes: true, attributeFilter: ['open'], subtree: true })
}
/** After any change of claims: the first one is active. Toasts, time and queue stay as they are. */
function ready() {
  if (!active()) {
    listen(false)
    if (region) { clock(); if (isOpen()) region.hidePopover(); region.remove() }
    return
  }
  region || build()
  listen(true)
  place()
  replace()
  promote()
  clock()
  announce()
}

/**
 * For the two forms. A claim asks to be the toaster: the first one is active, the others stand by in
 * the order they came. `home` is the element of the claimant in the page.
 */
export const store = {
  claim(kind, home, given) {
    const claim = { kind, home, options: given, id: '', className: '' }
    claims.push(claim)
    ready()
    changed()
    return {
      get active() { return active() === claim },
      set(next, id, className) {
        Object.assign(claim, { options: next, id: id || '', className: className || '' })
        if (active() !== claim) return
        ready()
        for (const item of shown) fill(item, item.o)
      },
      release() {
        const at = claims.indexOf(claim)
        if (at < 0) return
        claims.splice(at, 1)
        ready()
        if (active()) for (const item of shown) fill(item, item.o)
        changed()
      },
    }
  },
  /** 'dom', 'react' or undefined: what shows the toasts now. */
  kind: () => active()?.kind,
  place: replace,
  subscribe(fn) { watchers.add(fn); return () => watchers.delete(fn) },
  version: () => version,
  /** The slots React fills: [key, element, content] for each title and text that is no string and no node. */
  slots() {
    const out = []
    for (const item of shown) for (const [name, node] of [['title', item.titleEl], ['text', item.textEl]]) {
      const content = item.o[name]
      if (content != null && content !== false && typeof content !== 'string' && !content.nodeType) out.push([item.id + ':' + name, node, content])
    }
    return out
  },
}

export function toaster(given) {
  if (claims.some(claim => claim.kind === 'dom') || active()?.kind === 'react') throw new Error('A toaster is already mounted in this document')
  const stop = new AbortController, home = el('div', 'ui-toaster-home')
  let current = { ...given }
  const claim = store.claim('dom', home, current)
  // The host appends the element after this call.
  queueMicrotask(() => stop.signal.aborted || ready())
  return Object.assign(home, {
    update(next) {
      current = { ...current, ...next }
      for (const key in current) if (current[key] === undefined) delete current[key]
      claim.set(current)
    },
    signal: stop.signal,
    dispose() {
      if (stop.signal.aborted) return
      stop.abort()
      claim.release()
    },
  })
}

const same = (a, b) => { for (const key in { ...a, ...b }) if (a[key] !== b[key] && key !== 'labels') return false; return JSON.stringify(a.labels) === JSON.stringify(b.labels) }
/**
 * The React form of the toaster. Pass the React module and createPortal of react-dom: this file
 * imports neither. The first one mounted shows the toasts, any other stands by and takes over later.
 */
export function toasterFor(React, createPortal) {
  return function Toaster({ id, className, ...options }) {
    const home = React.useRef(null), claim = React.useRef(null), last = React.useRef(null)
    React.useSyncExternalStore(store.subscribe, store.version, () => 0)
    React.useLayoutEffect(() => {
      const mine = claim.current = store.claim('react', home.current, options)
      last.current = null
      return () => { claim.current = null; mine.release() }
    }, [])
    React.useLayoutEffect(() => {
      const next = { ...options, id, className }
      if (last.current && same(last.current, next)) return
      last.current = next
      claim.current?.set(options, id, className)
    })
    return [
      React.createElement('div', { key: 'home', ref: home, className: 'ui-toaster-home' }),
      claim.current?.active ? store.slots().map(([key, node, content]) => createPortal(content, node, key)) : null,
    ]
  }
}
