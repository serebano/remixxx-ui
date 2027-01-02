// Log list: lines with time, level, part and text in a virtual list, live or paused, cut or wrapped. One definition on
// core.js that composes the virtual list and the list foot. Styles are in log-list.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labelsFor } from './labels.js'
import { actionButton, held } from './action-bar.js'
import { view as footView } from './list-foot.js'
import { cls } from './spinner.js'
import { virtualList } from './virtual-list.js'

const ROW = 24
const SIGN = { fault: 'stopSign', error: 'stopSign', warn: 'alert', notice: 'info' }
const SAID = { fault: 'logFault', error: 'logError', warn: 'logWarning', notice: 'logNotice' }

/** `List` is the virtual list: the DOM factory, or the React component. */
export function make(self, List) {
  // `away`: the reader scrolled up. `own`: paused by the button, when the host does not own that.
  let list = null, node = null, root = null, away = false, own = false, seen, chosen, at = -1, shown, started = false
  // `on`: the ID of the active line of the last view. `keyed`: the reader moved it, so the list may scroll to it.
  // `trimmed`: how many old lines have left the start of `prev` and the lists before it.
  let on, keyed = false, prev, trimmed = 0
  // The button of an error that had the focus in the last view, and its place.
  let focused = null, place = 0
  // The options of the last view. The React form renders its rows before self.props has the new ones.
  const now = () => e.p
  const lines = () => now().lines
  const stopped = () => !!now().live && ((now().paused ?? own) || away)
  // Where the line with this ID is now. It is near where it was, or nearer the start when old lines left.
  const find = (id, from) => {
    const all = lines()
    if (all[from]?.id === id) return from
    for (let i = all.length - 1; i >= 0; i--) if (all[i].id === id) return i
    return -1
  }
  const inList = () => {
    const box = root?.querySelector('.ui-virtual-list')
    return !!box && box.contains(box.ownerDocument.activeElement)
  }
  // The line the reader chose. Else the newest one, held by its ID while the list does not follow or has the focus:
  // new lines then move neither the list nor the focus.
  const active = () => {
    const all = lines(), keep = stopped() || inList()
    const id = chosen ?? (keep ? on : undefined)
    let i = id === undefined ? -1 : find(id, at)
    if (i < 0) {
      // The line left the log: the oldest one is nearest to it.
      chosen = undefined
      i = keep && id !== undefined ? 0 : all.length - 1
    }
    on = all[i]?.id
    return at = i
  }
  const trim = () => {
    const all = lines()
    if (all !== prev) {
      if (prev?.length && all.length) {
        let gone = 0
        while (gone < prev.length && prev[gone].id !== all[0].id) gone++
        if (gone < prev.length) trimmed += gone
      }
      prev = all
    }
    return trimmed
  }
  const reveal = () => {
    const by = keyed
    keyed = false
    return by
  }
  const pause = paused => {
    if (now().paused === undefined) own = paused
    now().onPausedChange?.(paused)
    self.render()
  }
  const e = {
    p: self.props,
    h: null,
    stopped,
    // Lines that arrived since the view stopped following.
    fresh() {
      const all = lines()
      if (!stopped()) { seen = all[all.length - 1]?.id; return 0 }
      seen ??= all[all.length - 1]?.id
      let n = 0
      while (n < all.length && all[all.length - 1 - n].id !== seen) n++
      return n
    },
    latest() {
      // The button for the new lines goes away: its focus moves to the button that pauses.
      const gone = root?.querySelector('.ui-log-fresh')
      if (gone && gone === gone.ownerDocument.activeElement) root.querySelector('.ui-list-foot button')?.focus({ preventScroll: true })
      away = false
      if (now().paused ?? own) pause(false)
      else self.render()
      list?.scrollToIndex(lines().length - 1, 'end')
    },
    press() { stopped() ? e.latest() : pause(true) },
    action(...pressed) { now().onAction?.(...pressed) },
    fix(...pressed) { now().onErrorAction?.(...pressed) },
    // Before a view: an error with the focus on its button may leave with it.
    watch() {
      const el = root?.ownerDocument.activeElement
      focused = el?.closest('.ui-log-errors') && root.contains(el) ? el : null
      if (focused) place = [...root.querySelectorAll('.ui-log-error > button')].indexOf(focused)
    },
    rowKey: i => lines()[i].id,
    renderRow(i) {
      const h = e.h, line = lines()[i], sign = SIGN[line.level]
      return h('div', { className: 'ui-log-row', 'data-level': line.level },
        h('span', { className: 'ui-log-time' }, line.time),
        h('span', { className: 'ui-log-sign', 'aria-hidden': 'true' }, sign ? glyph(h, sign, 14) : null),
        line.part ? h('span', { className: 'ui-log-part' }, line.part) : null,
        h('span', { className: 'ui-log-text' }, line.text),
        line.note ? h('span', { className: 'ui-log-note' }, line.note) : null)
    },
    rowState(i) {
      const line = lines()[i], words = labelsFor(now().labels)
      return {
        selected: now().onSelect ? line.id === now().selected : undefined,
        name: [line.time, line.part, SAID[line.level] ? words[SAID[line.level]] : '', line.text, line.note].filter(Boolean).join(' '),
      }
    },
    move(i) { chosen = lines()[i]?.id; at = i; keyed = true; self.render() },
    pick(i) { now().onSelect?.(lines()[i].id) },
    options() {
      const p = now(), choose = !!p.onSelect
      return {
        label: p.label, count: p.lines.length, rowHeight: ROW, measured: !!p.wrap, initialRows: 30, rowKey: e.rowKey, renderRow: e.renderRow, rowState: e.rowState, followEnd: !stopped(), trimmed: trim(), reveal,
        role: choose ? 'listbox' : 'list', active: choose && p.lines.length ? active() : undefined,
        onActiveChange: choose ? e.move : undefined, onSelect: choose ? e.pick : undefined,
      }
    },
    list(h) {
      if (!self.dom) return h(List, { key: 'v', ref: e.hold, ...e.options() })
      return node ||= list = List(e.options())
    },
    hold(el) { list = el },
    attach(el) {
      root = el
      // The list scrolls itself. A reader who leaves the end stops it from following, and coming back starts it.
      const scrolled = () => {
        if (!now().live) return
        const left = box.scrollHeight - box.scrollTop - box.clientHeight >= ROW / 2
        // Away from the end without having been moved: an error came in front and the list is lower, not yet back at its end.
        if (left === away || (left && list?.atEnd())) return
        away = left
        self.render()
      }
      const box = el.querySelector('.ui-virtual-list')
      // On the list itself and after its own listener, which decides whether it was moved.
      box.addEventListener('scroll', scrolled)
      return () => { box.removeEventListener('scroll', scrolled); root = null }
    },
    commit() {
      const all = lines(), before = shown
      shown = all
      if (self.dom && node && before) {
        node.update(e.options())
        node.refresh()
      }
      // The error of the focused button left: the focus moves to the next one, or to the lines after the last.
      if (focused && !focused.isConnected && root.ownerDocument.activeElement === root.ownerDocument.body) {
        const buttons = root.querySelectorAll('.ui-log-error > button')
        const next = buttons[Math.min(place, buttons.length - 1)] || root.querySelector('.ui-log-rows [tabindex="0"]')
        next?.focus({ preventScroll: !buttons.length })
      }
      focused = null
      if (!all.length || !list) return
      // A log opens at its newest line, also a paused one.
      if (!started) { started = true; list.scrollToIndex(all.length - 1, 'end') }
    },
    handle: {
      toLatest() { e.latest() },
    },
  }
  return e
}

// The errors in front of the lines: mark, text, then part, note and how often, and one button per error.
function errorsView(p, h, self, words) {
  const e = self.e, id = self.id + '-e', act = p.errorAction
  return h('section', { key: 'e', className: 'ui-log-errors', 'aria-labelledby': id, 'data-only': p.lines.length ? undefined : '' },
    h('div', { key: 't', id, className: 'ui-log-errors-title' }, words.logErrors(p.errors.length)),
    // Without buttons nothing inside takes the focus: the list does, so that the keys can scroll it.
    h('ul', { key: 'l', className: 'ui-log-error-list', role: 'list', 'aria-labelledby': id, tabIndex: act ? undefined : 0, onKeyDown: held }, p.errors.map(error =>
      h('li', { key: error.id, className: 'ui-log-error' },
        h('span', { key: 's', className: 'ui-log-sign', 'aria-hidden': 'true' }, glyph(h, 'stopSign', 14)),
        h('div', { key: 'x', className: 'ui-log-error-text' },
          h('span', { key: 't', className: 'ui-log-error-what' }, h('span', { key: 'l', className: 'ui-spoken' }, words.logError + ': '), error.text),
          h('small', { key: 'n' }, [error.part, error.note, error.count > 1 && words.logTimes(error.count)].filter(Boolean).join(' · '))),
        act ? actionButton(h, { ...act, id: error.id, name: act.label + ': ' + error.text, args: act.action ? { ...act.args, error: error.id } : undefined }, e.fix, { size: 'small' }) : null))))
}

export function view(p, h, self) {
  const e = self.e, words = labelsFor(p.labels)
  e.p = p
  e.h = h
  e.watch()
  const stopped = e.stopped(), fresh = e.fresh()
  const bar = p.live || p.foot
  return h('div', { ref: self.root, id: p.id, className: cls('ui-log-list', p), 'data-paused': stopped ? '' : undefined, 'data-wrap': p.wrap ? '' : undefined },
    p.errors?.length ? errorsView(p, h, self, words) : null,
    h('div', { key: 'l', className: 'ui-log-rows' },
      e.list(h),
      fresh ? h('button', {
        key: 'n', type: 'button', className: 'r-button ui-log-fresh', 'data-tone': 'outline', 'data-size': 'small', tabIndex: 0, onClick: e.latest,
      }, glyph(h, 'arrowDown', 14), words.newLines(fresh)) : null),
    bar ? footView({
      // A live foot changes with every line: only Live and Paused are announced.
      quiet: true,
      text: p.live ? [h('span', { key: 's', role: 'status' }, stopped ? words.paused : words.live), p.foot ? ' · ' + p.foot : null] : p.foot,
      actions: [
        ...(p.live ? [{ id: 'follow', label: stopped ? words.resume : words.pause, action: p.followAction, args: p.followAction ? { on: stopped } : undefined }] : []),
        ...(p.actions || []),
      ],
      onAction: (id, typed) => id === 'follow' && p.live ? e.press() : typed ? e.action(id, typed) : e.action(id),
    }, h, null) : null)
}

export const definition = { view, make: self => make(self, virtualList), defaults: { live: false, wrap: false } }
export const logList = /* @__PURE__ */ dom(definition)
