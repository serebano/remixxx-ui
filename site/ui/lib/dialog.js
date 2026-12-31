// Dialog and drawer. One definition on core.js: the view is the markup, the engine opens and closes the
// native <dialog> and moves the focus. The React component is in react-dialogs.js, styles in dialog.css.
import { focusOptions } from './focus-ring.js'
import { dom } from './core.js'
import { labelsFor } from './labels.js'
import { modal } from './modal.js'

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
const raise = new WeakMap
const modals = () => [...document.querySelectorAll('dialog[open]')].filter(dialog => dialog.matches(':modal'))

// A closed dialog is no longer modal and takes no input. It stays drawn, as a plain box, while it fades.
function fading(el, on) {
  el.toggleAttribute('data-closing', on)
  el.inert = on
}

// The first focus of a dialog with only text is on its title, beside the part that scrolls: the keys of the platform do not
// reach the text from there, nor from the buttons, and WebKit has no Tab stop on a part that scrolls. So these keys move it.
const PAGES = { PageDown: 1, PageUp: -1, ArrowDown: 0, ArrowUp: 0, Home: 0, End: 0 }
function read(event) {
  const { key, target } = event, el = target.closest('dialog'), body = el.querySelector(':scope > .ui-dialog-panel > .ui-dialog-body')
  if (!(key in PAGES) || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !body || body.scrollHeight <= body.clientHeight) return
  if (target !== el && !target.matches('.ui-dialog-title, .ui-dialog-close, .ui-dialog-foot > button')) return
  event.preventDefault()
  if (key === 'Home' || key === 'End') body.scrollTop = key === 'Home' ? 0 : body.scrollHeight
  else body.scrollTop += PAGES[key] * body.clientHeight * .875 || (key === 'ArrowDown' ? 40 : -40)
}


export function make(self) {
  let timer = 0, mounted = false, outside = false, sizes = null, place = null
  // A dialog with a footer tells the toasts how high it and its footer are, so they keep clear of the buttons:
  // see dialog.css. Read once at opening, before anything moves. Later changes arrive by themselves.
  function publish(el, on) {
    sizes?.disconnect()
    sizes = null
    const panel = el.firstElementChild, foot = on && panel?.querySelector(':scope > .ui-dialog-foot'), tools = on && panel?.querySelector(':scope > .ui-dialog-tools')
    const set = (name, node, size) => el.style.setProperty(name, (size ?? node.getBoundingClientRect().height) + 'px')
    // The controls beside the Close button tell the heading how much room they take. On the panel: a dialog inside does not inherit it.
    const beside = size => panel.style.setProperty('--ui-dialog-tools', (size ?? tools.getBoundingClientRect().width) + 4 + 'px')
    if (!foot) ['--ui-dialog-foot', '--ui-dialog-height'].forEach(name => el.style.removeProperty(name))
    else { set('--ui-dialog-foot', foot); set('--ui-dialog-height', panel) }
    if (tools) beside()
    else panel?.style.removeProperty('--ui-dialog-tools')
    if (!globalThis.ResizeObserver || !foot && !tools) return
    sizes = new ResizeObserver(entries => { for (const entry of entries) entry.target === tools ? beside(entry.borderBoxSize?.[0]?.inlineSize) : set(entry.target === foot ? '--ui-dialog-foot' : '--ui-dialog-height', entry.target, entry.borderBoxSize?.[0]?.blockSize) })
    if (foot) { sizes.observe(foot); sizes.observe(panel) }
    if (tools) sizes.observe(tools)
  }
  // A dialog that stands over a part of the page takes the place and the width of that part, also after the window or that part changes.
  const under = () => typeof e.p.over === 'function' ? e.p.over() : e.p.over
  function stand() {
    const at = self.el && under(), box = at?.getBoundingClientRect ? at.getBoundingClientRect() : at
    if (box) for (const [name, value] of [['x', box.left ?? box.x], ['y', box.top ?? box.y], ['w', box.width]]) self.el.style.setProperty('--ui-over-' + name, value + 'px')
  }
  function follow(on) {
    const view = self.el?.ownerDocument.defaultView
    place?.disconnect()
    place = null
    view?.removeEventListener('resize', stand)
    if (!on || !e.p.over) return
    stand()
    view?.addEventListener('resize', stand)
    if (view?.ResizeObserver && under()?.nodeType) (place = new view.ResizeObserver(stand)).observe(under())
  }
  const e = {
    /** The options the view showed last, with what a composing view (confirm) passes. */
    p: self.props,
    was: false,
    closing: false,
    request() { if (!e.p.busy) e.p.onClose?.() },
    key(event) {
      if (event.isComposing || event.defaultPrevented || event.target.closest?.('dialog') !== self.el) return
      if (event.key !== 'Escape') return void read(event)
      event.preventDefault()
      event.stopPropagation()
      e.request()
    },
    cancel(event) {
      if (event.target !== self.el) return
      event.preventDefault()
      e.request()
    },
    // Closed by the platform or by the host, not by us: a busy dialog opens again, another one tells the host.
    closed(event) {
      if (event.target !== self.el || e.closing || !e.p.open || self.el.open) return
      if (e.p.busy) modal(self.el)
      else e.p.onClose?.()
    },
    down(event) { outside = event.target === self.el },
    click(event) {
      if (event.target === self.el && outside && !e.p.alert) e.request()
      outside = false
    },
    commit() {
      const el = self.el
      if (!el) return
      if (e.p.open && !el.open) {
        clearTimeout(timer)
        e.closing = false
        fading(el, false)
        const opener = document.activeElement
        if (!el.isConnected) {
          // Inside the dialog that is open, else in the themed root of the opener: there it has the tokens.
          (modals().at(-1) || opener?.closest?.('.rx2') || document.querySelector('.rx2') || document.body).append(el)
          mounted = true
        }
        const show = () => {
          modal(el)
          const panel = el.firstElementChild, part = name => panel.querySelector(':scope > .ui-dialog-' + name)
          const first = el.querySelector('[autofocus],[data-autofocus]') || part('head')?.querySelector(FOCUSABLE) || part('body')?.querySelector(FOCUSABLE) || part('foot')?.querySelector(FOCUSABLE) || part('title')
          // Opened with the pointer, the first control has the focus without its ring: nothing was reached by keys yet.
          first?.focus(focusOptions())
        }
        follow(true)
        show()
        e.was = true
        publish(el, true)
        raise.set(el, () => { el.close(); show() })
        // A dialog inside this one that opened first, in the same step, would lie underneath: open it again.
        for (const inner of el.querySelectorAll('.ui-dialog[open]')) raise.get(inner)?.()
      } else if (!e.p.open && el.open) {
        e.closing = true
        // The mark must be in the computed style before the dialog closes. In one step with it nothing fades
        // (seen in Chrome 159 and in WebKit), so the style is read once here.
        el.toggleAttribute('data-closing', true)
        getComputedStyle(el).opacity
        el.close()
        el.inert = true
        sizes?.disconnect()
        follow(false)
        // The platform gave the focus back to the opener. If that is gone, the dialog underneath gets it.
        if (!document.activeElement || document.activeElement === document.body) modals().at(-1)?.querySelector('.ui-dialog-title,[tabindex]')?.focus({ preventScroll: true })
        timer = setTimeout(done, 320)
      }
    },
    attach() {
      return () => {
        clearTimeout(timer)
        sizes?.disconnect()
        follow(false)
        const el = self.el
        if (el?.open) { e.closing = true; el.close() }
        if (el) fading(el, false)
        if (mounted) el?.remove()
        e.closing = e.was = mounted = false
      }
    },
  }
  function done() {
    if (self.el) fading(self.el, false)
    e.closing = e.was = false
    if (mounted) { self.el?.remove(); mounted = false }
    self.render()
  }
  return e
}

export function view(p, h, self) {
  const e = self.e, id = self.id
  e.p = p
  if (!p.open && e.was) e.closing = true
  // React mounts the content while open and while closing. In DOM the content is the host's nodes, which stay.
  if (!self.dom && !p.open && !e.closing) return null
  // Lengths of the host, as custom properties the rules read. Only those given: the engine adds its own beside them.
  const lengths = p.width || p.height || p.padding != null || p.gap != null || p.headGap != null || p.footGap != null ? {
    ...(p.width && { '--ui-dialog-w': p.width }), ...(p.height && { '--ui-dialog-h': p.height }),
    ...(p.padding != null && { '--ui-dialog-inset': p.padding + 'px' }), ...(p.gap != null && { '--ui-dialog-gap': p.gap + 'px' }), ...(p.headGap != null && { '--ui-dialog-head-gap': p.headGap + 'px' }), ...(p.footGap != null && { '--ui-dialog-foot-gap': p.footGap + 'px' }),
  } : undefined
  const title = h('h2', { key: 't', id: id + '-t', className: 'ui-dialog-title', tabIndex: -1, 'data-spoken': p.titleHidden || p.surface === 'bare' ? '' : undefined }, p.title)
  return h('dialog', {
    ref: self.root, id: p.id, className: p.className ? 'ui-dialog ' + p.className : 'ui-dialog', role: p.alert ? 'alertdialog' : undefined,
    'data-side': p.side, 'data-size': p.size, 'data-dim': p.dim, 'data-place': p.place, 'data-surface': p.surface, 'data-align': p.align, 'data-bar': p.bar ? '' : undefined, 'data-over': p.over ? '' : undefined, style: lengths,
    'aria-labelledby': id + '-t', 'aria-describedby': [p.note != null && id + '-n', p.description != null && id + '-d'].filter(Boolean).join(' ') || undefined,
    'aria-busy': p.busy ? 'true' : undefined, onKeyDown: e.key, onCancel: e.cancel, onClose: e.closed, onPointerDown: e.down, onClick: e.click,
  }, h('div', { className: 'ui-dialog-panel' },
    p.cover != null && h('div', { key: 'c', className: 'ui-dialog-cover' }, p.cover),
    p.mark != null && h('div', { key: 'm', className: 'ui-dialog-mark' }, p.mark),
    p.note == null && !p.bar ? title : h('div', { key: 'l', className: 'ui-dialog-line' }, title, p.note != null && h('span', { key: 'n', id: id + '-n', className: 'ui-dialog-note' }, p.note)),
    p.description != null && h('div', { key: 'd', id: id + '-d', className: 'ui-dialog-description' }, p.description),
    p.head != null && h('div', { key: 'h', className: 'ui-dialog-head' }, p.head),
    h('div', { key: 'b', className: 'ui-dialog-body' }, p.content),
    p.footer != null && h('footer', { key: 'f', className: 'ui-dialog-foot' }, p.footer),
    p.tools != null && h('div', { key: 'o', className: 'ui-dialog-tools' }, p.tools),
    !p.alert && !p.over && h('button', { key: 'x', type: 'button', className: 'ui-dialog-close', tabIndex: 0, 'aria-label': labelsFor(p.labels).close, 'aria-disabled': p.busy ? 'true' : undefined, onClick: e.request })))
}

export const definition = { view, make, defaults: { side: 'center', size: 'md' } }
export const dialog = /* @__PURE__ */ dom(definition)
