// Confirmation. One definition on core.js that composes the dialog: its own view adds the phrase, the
// error and the two buttons, its engine keeps busy and error while `run` is pending.
import { dom } from './core.js'
import { held } from './held-key.js'
import { spin } from './spinner.js'
import { labelsFor } from './labels.js'
import { make as makeDialog, view as dialogView } from './dialog.js'

function make(self) {
  const e = makeDialog(self)
  let turn = 0
  Object.assign(e, {
    busy: false,
    error: '',
    typed: '',
    matches: () => self.props.typed == null || e.typed.trim() === self.props.typed.trim(),
    input(event) { e.typed = event.target.value; self.render() },
    enter(event) { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); if (!event.repeat) e.press() } },
    leave() { if (!e.busy && self.props.open) self.props.onResult?.(false) },
    press() {
      const p = self.props
      if (e.busy || !p.open || p.disabled || !e.matches()) return
      if (!p.run) return void p.onResult?.(true)
      const mine = ++turn
      e.busy = true
      e.error = ''
      self.render()
      new Promise(done => done(p.run())).then(() => true, error => {
        if (mine === turn) e.error = String(error?.message ?? error ?? '') || labelsFor(self.props.labels).failed
        return false
      }).then(done => {
        if (mine !== turn) return
        // After success it stays locked until the host has closed it.
        if (done) return void self.props.onResult?.(true)
        e.busy = false
        self.render()
      })
    },
    // Each opening starts clean. What `run` reports after the confirmation was closed is ignored.
    edge(isOpen) {
      if (isOpen && !e.live) e.error = e.typed = ''
      if (!isOpen && e.busy) { turn++; e.busy = false }
      e.live = isOpen
    },
  })
  return e
}

function view(p, h, self) {
  const e = self.e, id = self.id, words = labelsFor(p.labels)
  e.edge(!!p.open)
  const locked = e.busy ? 'true' : undefined
  return dialogView({
    id: p.id, className: p.className ? 'ui-confirm ' + p.className : 'ui-confirm', alert: true, side: 'center', size: 'sm',
    title: p.title, description: p.text, open: p.open, busy: e.busy, onClose: e.leave,
    content: [
      p.content != null && h('div', { key: 'c', className: 'ui-confirm-content' }, p.content),
      p.typed != null && h('label', { key: 'p', className: 'ui-confirm-phrase' }, words.typePhrase(p.typed),
        h('input', { className: 'ui-confirm-input', value: e.typed, placeholder: p.typed, 'data-autofocus': '', autoComplete: 'off', autoCapitalize: 'off', autoCorrect: 'off', spellCheck: 'false', readOnly: e.busy, 'aria-disabled': locked, onChange: e.input, onKeyDown: e.enter })),
      h('div', { key: 'w', id: id + '-w', className: 'ui-confirm-why', role: 'status' }, p.disabled && p.why ? p.why : ''),
      h('div', { key: 'e', id: id + '-e', className: 'ui-confirm-error', role: 'alert' }, e.error),
      h('div', { key: 's', className: 'ui-confirm-status', role: 'status' }, e.busy ? words.working : ''),
    ],
    footer: [
      h('button', { key: 'n', type: 'button', className: 'r-button ui-confirm-cancel', 'data-tone': 'ghost', tabIndex: 0, 'data-autofocus': p.focus === 'action' && !p.danger ? undefined : '', 'aria-disabled': locked, onClick: e.leave }, words.cancel),
      h('button', { key: 'y', type: 'button', className: 'r-button ui-confirm-action', 'data-tone': p.danger ? 'danger' : 'primary', tabIndex: 0, 'data-autofocus': p.focus === 'action' && !p.danger && p.typed == null ? '' : undefined, 'data-busy': e.busy ? '' : undefined,
        'aria-disabled': e.busy || p.disabled || !e.matches() ? 'true' : undefined, 'aria-describedby': e.error ? id + '-e' : p.disabled && p.why ? id + '-w' : undefined, 'data-mark-end': e.error ? 'none' : undefined, onKeyDown: held, onClick: e.press }, e.busy ? spin(h, 14) : null, p.action),
    ],
  }, h, self)
}

export const definition = { view, make, defaults: { open: false } }
const factory = /* @__PURE__ */ dom(definition)

export function confirm({ signal, onReady, ...request }) {
  return new Promise(resolve => {
    if (signal?.aborted) return resolve(false)
    const stop = new AbortController
    const box = factory({ ...request, open: true, onResult: finish })
    function finish(result) {
      if (stop.signal.aborted) return
      stop.abort()
      box.update({ open: false })
      // The update is applied at the end of this task, and with it the focus returns. Then the caller goes on.
      queueMicrotask(() => resolve(result))
      setTimeout(() => box.dispose(), 400)
    }
    signal?.addEventListener('abort', () => finish(false), { signal: stop.signal })
    // While it is open the host may change what the action says and whether it can be pressed, and nothing else.
    onReady?.({ update({ action, disabled, why, content } = {}) {
      if (stop.signal.aborted) return
      const next = {}
      if (action !== undefined) next.action = action
      if (disabled !== undefined) next.disabled = disabled
      if (why !== undefined) next.why = why
      if (content !== undefined) next.content = content
      box.update(next)
    } })
  })
}
