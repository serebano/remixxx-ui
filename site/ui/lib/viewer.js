// Viewer: one picture or a wide table on a strong dim. One definition on core.js that composes the dialog:
// its view puts the content on a stage and adds the round controls, its engine closes on a press on the dim
// and steps the zoom. Styles in viewer.css, on top of dialog.css. The React component is in react-dialogs.js.
import { dom } from './core.js'
import { make as makeDialog, view as dialogView } from './dialog.js'

const TYPING = 'input,textarea,select,[contenteditable]:not([contenteditable=false])'

function make(self) {
  const e = makeDialog(self), escape = e.key, commit = e.commit, attach = e.attach
  let outside = false, watched = null, sizes = null
  // The room a picture has at 100%, in pixels on the stage. A zoomed element scales pixels alike in every
  // engine, and lengths of the viewport not: WebKit 17.4 keeps those at their size on screen.
  function room(el) {
    const stage = el.querySelector('.ui-viewer-stage'), width = el.clientWidth, height = el.clientHeight
    if (!stage || !width || !height) return
    // Buttons of the host that need a second line in a narrow window: the content starts below them.
    const tools = el.querySelector('.ui-dialog-tools'), high = tools?.offsetHeight ?? 0
    stage.style.paddingBlockStart = high > 1.5 * (tools?.firstElementChild?.offsetHeight || Infinity) ? tools.offsetTop + high + 8 + 'px' : ''
    // A card around the picture has room and an edge of its own, and they count too.
    const boxes = [stage, stage.firstElementChild].map(node => getComputedStyle(node)), size = value => parseFloat(value) || 0
    const less = (...sides) => sides.reduce((sum, side) => boxes.reduce((all, box) => all + size(box['padding' + side]) + size(box['border' + side + 'Width']), sum), 0)
    stage.style.setProperty('--ui-viewer-w', Math.max(0, width - less('Left', 'Right')) + 'px')
    stage.style.setProperty('--ui-viewer-h', Math.max(0, height - less('Top', 'Bottom')) + 'px')
  }
  const level = () => self.props.zoom ?? 1
  Object.assign(e, {
    limits: () => [self.props.minZoom ?? .25, self.props.maxZoom ?? 4],
    // A press that starts and ends on the stage itself is a press on the dim.
    // Own names: the dialog has its `down` and `click` for a press on itself.
    stageDown(event) { outside = event.target === event.currentTarget },
    stageClick(event) {
      if (outside && event.target === event.currentTarget) e.request()
      outside = false
    },
    to(next) {
      const [min, max] = e.limits(), value = Math.min(max, Math.max(min, Math.round(next * 100) / 100))
      if (value !== level()) self.props.onZoom?.(value)
    },
    commit() {
      commit()
      const el = self.el
      if (!el || !globalThis.ResizeObserver) return
      if (el !== watched) {
        sizes?.disconnect()
        watched = el
        sizes = new ResizeObserver(() => room(el))
        sizes.observe(el)
      }
      // At once too: the zoom bar changes the room, and the first picture must not wait for the observer.
      if (el.open) room(el)
    },
    attach() {
      const detach = attach()
      return () => { sizes?.disconnect(); sizes = watched = null; detach() }
    },
    out() { e.to(level() - (self.props.zoomStep ?? .25)) },
    in() { e.to(level() + (self.props.zoomStep ?? .25)) },
    // Escape as in every dialog. With zoom: + and - step, 0 is 100%.
    key(event) {
      escape(event)
      if (event.defaultPrevented || !self.props.onZoom || event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.(TYPING)) return
      const step = { '+': e.in, '=': e.in, '-': e.out, 0: () => e.to(1) }[event.key]
      if (!step) return
      event.preventDefault()
      step()
    },
  })
  return e
}

function view(p, h, self) {
  const e = self.e, words = p.labels || {}, zoom = p.zoom ?? 1, [min, max] = e.limits()
  const round = (key, kind, label, press, off) => h('button', { key, type: 'button', className: 'ui-viewer-button', 'data-kind': kind, tabIndex: 0, 'aria-label': label, 'aria-disabled': off ? 'true' : undefined, onClick: off ? undefined : press })
  return dialogView({
    id: p.id, className: p.className ? 'ui-viewer ' + p.className : 'ui-viewer', side: 'center', dim: 'viewer', titleHidden: true,
    title: p.title, open: p.open, onClose: p.onClose, labels: p.labels, tools: p.actions,
    content: h('div', { className: 'ui-viewer-stage', 'data-frame': p.frame, onPointerDown: e.stageDown, onClick: e.stageClick },
      h('div', { className: 'ui-viewer-content', style: { zoom: String(zoom) } }, p.content)),
    footer: p.onZoom || p.onPrevious || p.onNext ? [
      p.onPrevious && round('p', 'previous', words.previous, p.onPrevious),
      p.onZoom && h('div', { key: 'z', className: 'ui-viewer-zoom', role: 'group', 'aria-label': words.zoom },
        round('o', 'out', words.zoomOut, e.out, zoom <= min),
        h('output', { key: 'l', className: 'ui-viewer-level' }, Math.round(zoom * 100) + '%'),
        round('i', 'in', words.zoomIn, e.in, zoom >= max)),
      p.onNext && round('n', 'next', words.next, p.onNext),
    ] : undefined,
  }, h, self)
}

export const definition = { view, make, defaults: { open: false } }
export const viewer = /* @__PURE__ */ dom(definition)
