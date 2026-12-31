// Action card: a small card tied to the button that opened it, for the few things one can do with what that button stands
// for, or for the steps of the one that runs. A press outside it and Escape close it, and the focus goes back to the button.
// One definition on core.js. The engine places the card at its button and hears the presses. Styles are in action-card.css.
import { dom } from './core.js'
import { held } from './held-key.js'
import { focusOptions } from './focus-ring.js'
import { glyph } from './glyph.js'
import { actionData, cls, spin, typedOf } from './spinner.js'

const share = value => Math.min(1, Math.max(0, Number(value) || 0))

export function make(self) {
  let el = null
  const P = () => self.props
  // Under the button, its far edges in line; above it where there is no room under, and never past the edges of the window.
  const place = () => {
    const anchor = P().anchor
    if (!el || !anchor?.getBoundingClientRect) return
    const at = anchor.getBoundingClientRect(), box = el.getBoundingClientRect(), view = el.ownerDocument.documentElement
    const wide = view.clientWidth, high = view.clientHeight, gap = 6
    const left = Math.max(8, Math.min(at.right - box.width, wide - box.width - 8))
    const under = !high || at.bottom + gap + box.height <= high - 8 || at.top - gap - box.height < 8
    el.style.left = Math.round(left) + 'px'
    el.style.top = Math.round(under ? at.bottom + gap : at.top - gap - box.height) + 'px'
  }
  const close = how => P().onClose?.(how)
  const outside = event => { if (el && !el.contains(event.target) && !P().anchor?.contains?.(event.target)) close('outside') }
  const key = event => { if (event.key === 'Escape') { event.stopPropagation(); close('escape') } }
  return {
    press(a, typed) { if (!a.disabled) typed ? P().onAction?.(a.id, typed) : P().onAction?.(a.id) },
    key,
    attach(node) {
      el = node
      const doc = node.ownerDocument, view = doc.defaultView
      doc.addEventListener('pointerdown', outside, true)
      view?.addEventListener('resize', place)
      // The host puts the card into the page right after it made it: then it is placed, and the first thing one can press has the
      // focus; with nothing to press, the card itself, so that its name is read.
      const settle = () => {
        if (el !== node || !node.isConnected) return
        place()
        ;(node.querySelector('button:not(:disabled)') || node).focus(focusOptions())
      }
      node.isConnected ? settle() : queueMicrotask(settle)
      return () => {
        doc.removeEventListener('pointerdown', outside, true)
        view?.removeEventListener('resize', place)
        const anchor = P().anchor
        // The focus goes back to the button, unless the reader has moved it elsewhere meanwhile.
        if (anchor?.isConnected && (!doc.activeElement || doc.activeElement === doc.body || node.contains(doc.activeElement))) anchor.focus(focusOptions())
        el = null
      }
    },
    commit: place,
  }
}

export function view(p, h, self) {
  const e = self.e, steps = p.steps || [], working = steps.length > 0, actions = p.actions || [], stop = p.stop
  return h('div', { ref: self.root, id: p.id, className: cls('ui-action-card', p), role: 'dialog', 'aria-label': p.label || p.title, tabIndex: -1, 'data-working': working ? '' : undefined, onKeyDown: event => { held(event); e.key(event) } },
    p.title ? h('h3', { key: 't', className: 'ui-action-card-title' }, p.title) : null,
    p.message ? h('p', { key: 'm', className: 'ui-action-card-message', 'data-tone': p.tone, role: p.tone === 'error' ? 'alert' : undefined }, p.message) : null,
    working
      ? h('div', { key: 'w', className: 'ui-action-card-work' },
        h('ol', { key: 'l', className: 'ui-action-card-steps', 'aria-label': p.stepsLabel || p.title }, steps.map(step => h('li', { key: step.id, className: 'ui-action-card-step', 'data-state': step.state || 'waiting', 'aria-current': step.state === 'running' ? 'step' : undefined },
          h('span', { key: 'm', className: 'ui-action-card-mark', 'aria-hidden': 'true' }, step.state === 'done' ? glyph(h, 'circleCheck', 14) : step.state === 'running' ? spin(h, 14) : null),
          h('span', { key: 't' }, step.text)))),
        p.progress != null ? h('div', { key: 'p', className: 'ui-action-card-progress', role: 'progressbar', 'aria-label': p.progressLabel || p.title, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.round(share(p.progress) * 100)), style: { '--ui-action-card-share': String(share(p.progress)) } }) : null,
        p.time ? h('p', { key: 'c', className: 'ui-action-card-time' }, p.time) : null,
        stop ? h('button', { key: 's', type: 'button', className: 'ui-action-card-stop', tabIndex: 0, 'aria-disabled': stop.busy ? 'true' : undefined, onClick: event => { if (!stop.busy && !(event?.detail > 1)) stop.onPress?.() } }, stop.label) : null)
      : actions.length ? h('div', { key: 'a', className: 'ui-action-card-actions', role: 'group', 'aria-label': p.actionsLabel || p.title }, actions.map(a => {
        const typed = typedOf(a)
        return h('button', { key: a.id, type: 'button', className: 'ui-action-card-action', 'data-tone': a.tone, tabIndex: 0, disabled: a.disabled === true, ...actionData(typed ? typed.action : a.id, a.args),
          onClick: event => { if (!(event?.detail > 1)) e.press(a, typed) } }, a.glyph ? glyph(h, a.glyph, 16) : h('span', { className: 'ui-action-card-gap', 'aria-hidden': 'true' }), h('span', { key: 't' }, a.label))
      })) : null)
}

export const definition = { view, make }
export const actionCard = /* @__PURE__ */ dom(definition)
