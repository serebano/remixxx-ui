// Status block: what state something is in and what can be done. One definition on core.js that composes
// the progress view, the buttons of the action bar and a log block. Styles are in status-block.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { actionButton, held } from './action-bar.js'
import { logBlock } from './log-block.js'
import { view as progressView } from './progress.js'
import { cls, spin } from './spinner.js'

// One shape per tone, so the state never depends on colour.
// A square is what a person stopped, two bars what is paused and goes on by itself, a clock what is not known now,
// a broken link what is off or not connected.
const MARK = { error: 'stopSign', warning: 'alert', question: 'message', paused: 'pause', stopped: 'stop', unknown: 'clock', off: 'unlink', done: 'circleCheck', info: 'info' }

/** `Log` is the React component of the log block. The DOM form makes the element itself. */
export function make(self, Log) {
  let log = null, shown
  const e = {
    hold(el) { log = el },
    // In the DOM form the log is one element, made once and kept in step in commit().
    log(h, options) {
      if (!self.dom) return h(Log, { key: 'log', ref: e.hold, ...options })
      return log ||= logBlock(shown = options)
    },
    gone() { log = null },
    press(...pressed) { self.props.onAction?.(...pressed) },
    handle: {
      focus(options) { self.el?.querySelector('.ui-status-title')?.focus(options) },
      appendLog(...lines) { log?.append(...lines) },
    },
    commit() {
      const next = self.props.log
      if (!self.dom || !log || !next || next === shown) return
      // An option that is no longer passed goes back to its default.
      const changed = {}
      for (const key in shown) changed[key] = undefined
      log.update(Object.assign(changed, shown = next))
    },
  }
  return e
}

export function view(p, h, self) {
  const e = self.e, id = self.id, tone = p.tone, compact = !!(p.compact || p.strip), size = compact ? 16 : 20, name = p.glyph || MARK[tone]
  const line = (key, text, more) => text == null || text === '' ? null : h(compact && key === 'w' ? 'span' : 'p', { key, className: 'ui-status-line' + (more || '') }, text)
  if (!p.log || compact) e.gone()
  return h(compact ? 'div' : 'section', {
    ref: self.root, id: p.id, className: cls('ui-status', p), 'data-tone': tone, 'data-compact': compact ? '' : undefined, 'data-marks': p.showMark === false ? 'none' : undefined, 'data-strip': p.strip ? (p.strip === 'below' ? 'below' : 'above') : undefined,
    role: compact ? 'group' : undefined, 'aria-labelledby': id + '-t',
  },
    p.showMark === false ? null : h('span', { key: 'm', className: 'ui-status-mark', 'aria-hidden': 'true', 'data-mark': name, 'data-mark-end': name && tone !== 'done' && tone !== 'info' ? 'none' : undefined }, name ? glyph(h, name, size) : spin(h, size)),
    h('div', { key: 'x', className: 'ui-status-text' },
      h('div', { key: 'b', className: 'ui-status-body' },
        // The headline and what happened are the one live part. The rest changes without being read again.
        h('div', { key: 'say', className: 'ui-status-say', role: tone === 'error' ? 'alert' : 'status' },
          h(p.strip ? 'span' : compact ? 'strong' : 'h' + p.level, { key: 't', id: id + '-t', className: 'ui-status-title', tabIndex: -1 }, p.title),
          line('w', p.what, ' ui-status-what')),
        line('s', p.safe),
        line('n', p.next),
        p.content != null ? h('div', { key: 'c', className: 'ui-status-slot' }, p.content) : null,
        p.progress ? progressView({ ...p.progress, id: undefined, className: undefined }, h, null) : null),
      p.actions?.length ? h('div', { key: 'a', className: 'ui-status-actions', onKeyDown: held }, p.actions.map(a => actionButton(h, a, e.press, compact ? { size: 'small' } : undefined))) : null,
      p.log && !compact ? e.log(h, p.log) : null))
}

export const defaults = { tone: 'error', level: 2, compact: false }
export const definition = { view, make, defaults }
export const statusBlock = /* @__PURE__ */ dom(definition)
