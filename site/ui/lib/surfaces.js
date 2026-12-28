import * as ui from './index.js'
import { dragged, focusOnOpen } from './held-key.js'
import { modal } from './modal.js'

// Component instances own their listeners, focus targets and overlay elements.
let nextId = 0
const uid = () => 'rs-surface-' + ++nextId
function el(tag, className, ...children) {
  const node = document.createElement(tag)
  node.className = className
  node.append(...children.filter(child => child != null))
  return node
}
const div = (classes, ...children) => el('div', classes, ...children)
function part(name, cls, ...children) {
  const node = div('rs-root rs-' + cls, ...children)
  node.dataset.component = name
  return node
}
function label(node, text) {
  node.setAttribute('aria-label', text)
  return node
}
function control(text, glyph, click, only = false) {
  const node = el('button', only ? 'rs-btn rs-icon' : 'rs-btn', glyph && ui.icon(glyph), only ? null : text)
  node.type = 'button'
  if (only) label(node, text)
  if (click) node.addEventListener('click', click)
  return node
}
const closeButton = fn => control('Dismiss', 'close', fn, true)

function moveFocus(event, nodes, index) {
  const positions = { Home: 0, End: nodes.length - 1, ArrowDown: index + 1, ArrowUp: index - 1 }
  if (!Object.hasOwn(positions, event.key)) return
  event.preventDefault()
  nodes[(positions[event.key] + nodes.length) % nodes.length].focus()
}

export function accordion(items, { label: title = 'Details', multiple = false, framed = false, onChange } = {}) {
  const root = label(part('Accordion', 'accordion'), title)
  if (framed) root.dataset.framed = ''
  root.setAttribute('role', 'group')
  const group = uid()
  const headings = items.map(({ label: text, content, expanded }, index) => {
    const heading = el('summary', 'rs-line', text, ui.icon('chevronRight', 14))
    const item = el('details', 'rs-section', heading, div('rs-body', content))
    if (!multiple) item.name = group
    item.open = Boolean(expanded)
    let previous = item.open
    item.addEventListener('toggle', () => {
      if (previous === item.open) return
      previous = item.open
      onChange?.(index, item.open)
    })
    heading.addEventListener('keydown', event => moveFocus(event, headings, index))
    root.append(item)
    return heading
  })
  return root
}

export function carousel(slides, { label: title = 'Slides', initial = 0, onChange } = {}) {
  if (!slides.length) throw new RangeError('A carousel needs at least one slide')
  const root = label(part('Carousel', 'carousel'), title)
  root.setAttribute('role', 'region')
  root.setAttribute('aria-roledescription', 'carousel')
  const stage = div('rs-stage')
  stage.setAttribute('aria-live', 'polite')
  stage.setAttribute('aria-atomic', 'true')
  const dots = slides.map((slide, i) => {
    const dot = label(el('button', 'rs-dot'), 'Show ' + slide.label)
    dot.type = 'button'
    dot.onclick = () => show(i)
    return dot
  })
  let current = -1
  function show(i) {
    const next = (i + slides.length) % slides.length
    if (current === next) return
    const first = current < 0
    current = next
    const slide = slides[next]
    const body = label(div('rs-slide', el('strong', '', slide.label), slide.content), (next + 1) + ' of ' + slides.length)
    body.setAttribute('role', 'group')
    body.setAttribute('aria-roledescription', 'slide')
    stage.replaceChildren(body)
    dots.forEach((dot, index) => dot.setAttribute('aria-pressed', String(index === next)))
    if (!first) onChange?.(next)
  }
  const bar = div('rs-line rs-slide-bar',
    control('Previous slide', 'chevronLeft', () => show(current - 1), true),
    div('rs-dots', ...dots),
    control('Next slide', 'chevronRight', () => show(current + 1), true))
  bar.onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    show(current + (event.key === 'ArrowLeft' ? -1 : 1))
    if (dots.includes(event.target)) dots[current].focus()
  }
  root.append(stage)
  if (slides.length > 1) root.append(bar)
  show(Number.isInteger(initial) && slides[initial] ? initial : 0)
  return root
}

// Measure after entering the top layer. The containing panel may clip its own contents.
function position(panel, anchor, point, above = false, { end = false, start = false, gap = 6 } = {}) {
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
function follow(panel, anchor, place) {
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
// WebKit 17 closes every popover when a dialog opens, also the one the dialog stands in, and says nothing: the dialog would be open,
// not seen, and the page blocked. The rules in surfaces.css draw such a popover, so that the dialog can take the focus. Here it is
// kept drawn (data-held) until no dialog in it is open, and then shown again. `told` hears whether it counts as open.
const modals = root => [...root.querySelectorAll('dialog[open]')].filter(el => el.matches(':modal'))
function keep(panel, told) {
  let shown = false, watch
  const look = more => watch.observe(panel, { subtree: true, attributes: true, attributeFilter: ['open'], ...more })
  const stop = () => { delete panel.dataset.held; shown = false; watch?.disconnect(); told(false) }
  const check = () => {
    if (!shown) return
    // The host can show it again before this runs.
    if (panel.matches(':popover-open')) return void delete panel.dataset.held
    // A dialog leaves in any way: closed, or taken away by its host.
    if (modals(panel).length) { panel.dataset.held = ''; return look({ childList: true }) }
    // The outer popover first: showing it closes the others.
    for (const card of panel.getRootNode().querySelectorAll('[data-held]')) {
      if (modals(card).length) continue
      // A dialog that opened elsewhere meanwhile closes the popover in every engine. Outside the page nothing can be shown.
      if (card.isConnected && modals(document).every(el => el.contains(card))) card.showPopover()
      delete card.dataset.held
    }
    if (!panel.matches(':popover-open')) stop()
  }
  panel.addEventListener('beforetoggle', event => {
    if (event.newState === 'open') { shown = true; told(true); watch ??= new (panel.ownerDocument.defaultView.MutationObserver)(check); look() }
    // With the focus not in the dialog yet it is the engine that closes, not the host.
    else if (!modals(panel).some(el => !el.contains(panel.getRootNode().activeElement))) stop()
  })
}
function bindPopup(trigger, panel, role) {
  panel.popover = 'auto'
  panel.id = uid()
  panel.setAttribute('role', role)
  trigger.setAttribute('aria-controls', panel.id)
  trigger.setAttribute('aria-haspopup', role)
  trigger.setAttribute('aria-expanded', 'false')
  keep(panel, open => trigger.setAttribute('aria-expanded', String(open)))
  panel.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return
    // A dialog that is open in this popover closes itself, by its own key or by the platform.
    if (panel.contains(e.target.closest('dialog'))) return
    e.preventDefault()
    e.stopPropagation()
    // One press closes one popup: a menu, a list or a popover that is open in this one goes first, wherever the focus is.
    const inner = [...panel.querySelectorAll('[popover=auto], [popover=""]')].filter(el => el.matches(':popover-open')).at(-1)
    if (!inner) { panel.hidePopover(); return trigger.focus() }
    const inside = inner.contains(panel.getRootNode().activeElement)
    inner.hidePopover()
    // The platform gives the focus back only for the outermost popover.
    if (inside) ([...panel.querySelectorAll('button, [aria-controls]')].find(el => el.popoverTargetElement === inner || inner.id && el.getAttribute('aria-controls') === inner.id) || panel).focus()
  })
}

// A context menu stands at the press: on a Mac the contextmenu event comes with the button still down. WebKit light-dismisses
// an auto popover that was shown during a press when the button is let go, and no listener can stop that. So while the button
// is down the list is a manual popover, and the release makes it an auto one again, before a frame is drawn.
function openAtPress(trigger, list, buttons, show) {
  // The press that is going on: from the pointerdown to the first event that ends it, so that a release which never reaches
  // the page leaves nothing behind. `at` is set once the menu has opened in it.
  let press, opened = false
  function end(event) {
    const held = press
    if (!held) return
    press = undefined
    held.stop.abort()
    if (!held.at) return
    const up = event?.type === 'pointerup', path = event?.composedPath?.() ?? [] // read now: the path ends with the dispatch
    // Press, drag to a row, release: that row is chosen. The button was held for a moment and the pointer moved: a quick click
    // that drifts, or a release at the place of the press, chooses nothing, also where the menu stands under the pointer.
    const row = up && dragged(event.timeStamp - held.since, held.at, event) && buttons.find(button => path.includes(button))
    const rest = () => {
      if (press?.at) return
      if (!list.matches(':popover-open')) return void (list.popover = 'auto')
      // The next press, after a release that was lost: outside the menu it closes it, as it would have.
      if (event?.type === 'pointerdown' && !path.includes(list)) { list.hidePopover(); return void (list.popover = 'auto') }
      const on = list.getRootNode().activeElement
      // The popover gives the focus back to what has it when it is shown.
      held.from?.focus?.({ preventScroll: true })
      list.popover = 'auto' // the change closes it
      list.showPopover({ source: trigger })
      ;(buttons.includes(on) ? on : buttons[0]).focus({ preventScroll: true })
    }
    if (row) { row.click(); list.popover = 'auto' }
    // After the release: the light dismiss goes with the event.
    else if (up) setTimeout(rest)
    else rest()
  }
  trigger.addEventListener('pointerdown', event => {
    if (event.isPrimary === false) return
    end()
    opened = false
    const page = trigger.ownerDocument, stop = new AbortController, options = { capture: true, signal: stop.signal }
    press = { stop, since: event.timeStamp }
    for (const type of ['pointerup', 'pointercancel', 'pointerdown']) page.addEventListener(type, end, options)
    page.defaultView.addEventListener('blur', end, { signal: stop.signal })
  })
  trigger.addEventListener('contextmenu', event => {
    event.preventDefault()
    const point = event.clientX || event.clientY ? { x: event.clientX, y: event.clientY } : null
    if (press && !press.at) {
      if (list.matches(':popover-open')) list.hidePopover()
      press.from = list.getRootNode().activeElement
      press.at = { x: event.clientX, y: event.clientY }
      list.popover = 'manual'
      opened = true
    }
    show(point)
  })
  trigger.addEventListener('click', event => {
    // WebKit sends a click after a Ctrl-click that has opened the menu.
    if (opened && event.detail) return void (opened = false)
    list.matches(':popover-open') ? list.hidePopover() : show()
  })
}

export function contextMenu(trigger, items, onSelect) {
  if (!items.length) throw new RangeError('A context menu needs at least one item')
  const list = label(div('rs-float rs-menu'), trigger.getAttribute('aria-label') || trigger.textContent || 'Actions')
  bindPopup(trigger, list, 'menu')
  const buttons = items.map(({ label: text, glyph, value }, index) => {
    const row = control(text, glyph, () => {
      list.hidePopover()
      trigger.focus()
      onSelect?.(value)
    })
    row.setAttribute('role', 'menuitem')
    row.tabIndex = -1
    row.onkeydown = event => {
      if (event.key === 'Tab') { list.hidePopover(); trigger.focus() }
      else moveFocus(event, buttons, index)
    }
    return row
  })
  list.append(...buttons)
  function show(point, index = 0) {
    if (!list.matches(':popover-open')) list.showPopover({ source: trigger })
    position(list, trigger, point)
    buttons[index].focus({ preventScroll: true })
  }
  openAtPress(trigger, list, buttons, show)
  // A right press on the menu itself would bring the web view's own menu over it.
  list.addEventListener('contextmenu', event => event.preventDefault())
  trigger.addEventListener('keydown', event => {
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10') || ['ArrowUp', 'ArrowDown'].includes(event.key)) {
      event.preventDefault()
      show(null, event.key === 'ArrowUp' ? buttons.length - 1 : 0)
    }
  })
  return part('ContextMenu', 'context', trigger, list)
}

export function drawer(trigger, title, content) {
  const panel = label(el('dialog', 'rs-sheet'), title)
  panel.id = uid()
  trigger.setAttribute('aria-haspopup', 'dialog')
  trigger.setAttribute('aria-controls', panel.id)
  panel.append(div('rs-line rs-header', el('strong', '', title), closeButton(() => panel.close())), content)
  trigger.addEventListener('click', () => modal(panel))
  panel.addEventListener('click', event => {
    if (event.target !== panel) return
    const r = panel.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) panel.close()
  })
  return part('Drawer', 'drawer', trigger, panel)
}

export function popover(trigger, title, content, { header = true, align = 'center', gap = 6, fit = false, width, height, fill = false, tools, stay = false } = {}) {
  const panel = label(div('rs-float rs-card'), title)
  if (fit) panel.dataset.fit = ''
  if (fill) panel.dataset.fill = ''
  if (width) panel.style.width = width + 'px'
  if (height) panel.style.height = height + 'px'
  bindPopup(trigger, panel, 'dialog')
  // Menus and other popovers open over it, and a press outside leaves it.
  if (stay) panel.popover = 'manual'
  // With tools the popover is a panel: a head of 44 with the title, the tools at its end and a line under it. It closes without a
  // close button. The tools need the head, so they win over header: false.
  const dismiss = header && !tools && closeButton(() => { panel.hidePopover(); trigger.focus() })
  if (tools) { panel.dataset.panel = ''; panel.tabIndex = -1; panel.append(div('rs-line rs-header', el('strong', '', title), div('rs-tools', ...tools))) }
  else if (header) panel.append(div('rs-line rs-header', el('strong', '', title), dismiss))
  else { panel.dataset.plain = ''; panel.tabIndex = -1 }
  panel.append(content)
  trigger.popoverTargetElement = panel
  // A panel that fills the side keeps to the edge of the joined buttons its button stands in, and starts under them whatever it holds.
  const anchor = () => fill && trigger.closest('.rk-joined') || trigger
  let above, unfollow
  const place = (keep = false) => {
    const at = anchor()
    above = position(panel, at, null, keep, { end: align === 'end', start: align === 'start', gap })
    if (fill) panel.style.top = Math.max(8, Math.min(at.getBoundingClientRect().bottom + gap, innerHeight - 208)) + 'px'
  }
  panel.addEventListener('toggle', () => {
    unfollow?.()
    if (!panel.matches(':popover-open')) return
    place()
    unfollow = follow(panel, anchor(), () => place(above))
  })
  // The first control that asks for it and can have it takes the focus: the field of a picker or of a form.
  focusOnOpen(trigger, panel, () => [...panel.querySelectorAll('[autofocus], [data-autofocus]'), dismiss || panel], place)
  return part('Popover', 'popover', trigger, panel)
}

export function tooltip(trigger, text) {
  const tip = div('rs-float rs-tip', text)
  tip.id = uid()
  tip.popover = 'manual'
  tip.setAttribute('role', 'tooltip')
  trigger.setAttribute('aria-describedby', tip.id)
  const root = part('Tooltip', 'tooltip', trigger, tip)
  function show() {
    if (!tip.matches(':popover-open')) tip.showPopover({ source: trigger })
    position(tip, trigger, null, true)
  }
  function hide() { if (tip.matches(':popover-open')) tip.hidePopover() }
  trigger.addEventListener('focus', show)
  trigger.addEventListener('pointerenter', show)
  trigger.addEventListener('blur', hide)
  root.addEventListener('pointerleave', () => { if (!trigger.matches(':focus-visible')) hide() })
  trigger.addEventListener('keydown', event => {
    if (event.key === 'Escape' && tip.matches(':popover-open')) { event.preventDefault(); event.stopPropagation(); hide() }
  })
  return root
}

export { pagination } from './pagination.js'

export function treeView(items, { label: title = 'Files', onSelect } = {}) {
  const root = label(part('TreeView', 'tree'), title)
  root.setAttribute('role', 'tree')
  const nodes = []
  let active, selected
  function focus(node) {
    if (!node) return
    if (active) active.tabIndex = -1
    active = node
    active.tabIndex = 0
    active.focus()
  }
  function select(node, value) {
    if (selected) selected.setAttribute('aria-selected', 'false')
    selected = node
    selected.setAttribute('aria-selected', 'true')
    onSelect?.(value)
  }
  function branch(item, parent, depth) {
    const node = label(div('rs-treeitem'), item.label)
    const group = item.children?.length ? div('rs-group') : null
    node.tabIndex = nodes.length ? -1 : 0
    if (!nodes.length) active = node
    node.setAttribute('role', 'treeitem')
    node.setAttribute('aria-selected', 'false')
    const row = div('rs-tree-line', group ? ui.icon('chevronRight', 14) : el('span', 'rs-indent'),
      ui.icon(item.glyph ?? (group ? 'folder' : 'file')), el('span', 'rs-name', item.label))
    row.style.setProperty('--rs-depth', String(depth))
    node.append(row)
    nodes.push(node)
    function expand(open) {
      if (!group) return
      node.setAttribute('aria-expanded', String(open))
      group.hidden = !open
    }
    if (group) {
      group.setAttribute('role', 'group')
      group.append(...item.children.map(child => branch(child, node, depth + 1)))
      node.append(group)
      expand(Boolean(item.expanded))
    }
    function activate() {
      focus(node)
      if (group) expand(group.hidden)
      select(node, item.value)
    }
    row.onclick = activate
    node.onkeydown = event => {
      if (event.target !== node) return
      const visible = nodes.filter(item => !item.closest('[hidden]'))
      const index = visible.indexOf(node)
      switch (event.key) {
        case 'Home': focus(visible[0]); break
        case 'End': focus(visible.at(-1)); break
        case 'ArrowDown': focus(visible[index + 1]); break
        case 'ArrowUp': focus(visible[index - 1]); break
        case 'ArrowRight': if (group?.hidden) expand(true); else focus(group?.firstElementChild); break
        case 'ArrowLeft': if (group && !group.hidden) expand(false); else focus(parent); break
        case 'Enter': activate(); break
        case ' ': select(node, item.value); break
        default: return
      }
      event.preventDefault()
    }
    return node
  }
  root.append(...items.map(item => branch(item, null, 0)))
  return root
}

// The host calls showPopover() after mounting. The CSS clock stops on removal.
export function toast(text, { duration = 5000, action, onDismiss } = {}) {
  const node = part('Toast', 'toast')
  node.popover = 'manual'
  function dismiss() { node.hidePopover() }
  node.append(ui.icon('circleCheck'), el('span', 'rs-note', text))
  node.querySelector('.rs-note').setAttribute('role', 'status')
  if (action) node.append(control(action.label, null, () => { dismiss(); action.run() }))
  node.append(closeButton(dismiss))
  if (duration > 0) {
    node.dataset.timed = ''
    node.style.setProperty('--rs-duration', duration + 'ms')
    node.addEventListener('animationend', e => { if (e.animationName === 'rs-expire') dismiss() })
  }
  node.addEventListener('beforetoggle', e => { if (e.newState === 'closed') onDismiss?.() })
  return node
}

export function announcement(text, { action, onDismiss } = {}) {
  const root = part('Announcement', 'announcement')
  const note = el('span', 'rs-note', text)
  note.setAttribute('role', 'status')
  if (action) note.append(' ', control(action.label, null, () => action.run()))
  root.append(ui.icon('info'), note, closeButton(() => {
    root.hidden = true
    onDismiss?.()
  }))
  return root
}
