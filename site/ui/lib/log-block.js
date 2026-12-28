// Log block: closed 'Log · n lines', open with Copy log, the host's actions and the lines. One definition
// on core.js. The engine holds the lines, the open state and the search. A long log is drawn by the
// virtual list, whose module is fetched when such a log is first opened.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labelsFor } from './labels.js'
import { actionButton, held } from './action-bar.js'
import { cls } from './spinner.js'

/** Up to this many lines are drawn as they are. */
export const PLAIN = 200
// Height of one line in the code font, the estimate for lines the virtual list has not measured yet.
const ROW = 22
const domList = () => import('./virtual-list.js').then(module => module.virtualList)
const equal = (a, b) => a === b || (a.length === b.length && a.every((line, i) => line === b[i]))

/** `load` resolves to what draws a long log: the DOM factory here, the React component in react-status.js. */
export function make(self, load = domList) {
  // `base` counts the lines dropped at the start, so a line keeps its key while it is shown.
  // `P` is the options being shown: React hands them to the view before the instance has them.
  let P = self.props, lines = [], given = [], base = 0, open = !!P.defaultOpen, List = null, asked = false, node = null, list = null
  let frame = 0, attached = false, said = '', timer = 0, query = '', hits = null, stick = true, fresh = false, was = false
  const limit = () => Math.max(1, P.maxLines || 5000)
  const trim = () => {
    const over = lines.length - limit()
    if (over <= 0) return
    lines.splice(0, over)
    base += over
    if (!query) list?.splice?.(0, over, 0)
  }
  const sync = () => {
    const next = P.lines || []
    if (!equal(next, given)) { given = next; lines = next.slice(); hits = null; fresh = true }
    trim()
  }
  const isOpen = () => P.open ?? open
  const shown = () => {
    if (!query) return null
    if (!hits) {
      const find = query.toLowerCase()
      hits = []
      for (let i = 0; i < lines.length; i++) if (lines[i].toLowerCase().includes(find)) hits.push(i)
    }
    return hits
  }
  const at = row => { const rows = shown(); return rows ? rows[row] : row }
  const note = text => {
    said = text
    clearTimeout(timer)
    timer = text && attached ? setTimeout(() => note(''), 2000) : 0
    self.render()
  }
  const options = () => ({
    label: labelsFor(P.labels).logLines(lines.length), count: (shown() || lines).length, rowHeight: ROW, measured: true, followEnd: true,
    rowKey: e.rowKey, renderRow: e.renderRow,
  })
  const e = {
    read(p = self.props) {
      P = p
      sync()
      const rows = shown(), count = (rows || lines).length, virtual = count > PLAIN && !!List
      return { open: isOpen(), total: lines.length, count, virtual, said, query, from: virtual ? 0 : Math.max(0, count - PLAIN) }
    },
    line: row => lines[at(row)] ?? '',
    key: row => base + at(row),
    rowKey: row => String(e.key(row)),
    renderRow: row => e.line(row) || ' ',
    // What draws a long log. In the DOM form it is one element, made once and kept in step in commit().
    list(h) {
      if (!self.dom) return h(List, { key: 'v', ref: e.hold, ...options() })
      return node ||= list = List(options())
    },
    hold(el) { list = el },
    gone() { node = list = null },
    toggle() {
      const next = !isOpen()
      if (P.open === undefined) { open = next; self.render() }
      P.onOpenChange?.(next)
    },
    search(event) { query = event.target.value; hits = null; fresh = true; self.render() },
    scrolled(event) { const el = event.currentTarget; stick = el.scrollHeight - el.scrollTop - el.clientHeight < ROW },
    press(id, ...typed) { P.onAction?.(id, P.source, ...typed) },
    copy() {
      const p = P, text = lines.join('\n'), words = labelsFor(p.labels)
      new Promise(done => done(p.onCopy ? p.onCopy(text, p.source) : navigator.clipboard.writeText(text))).then(() => note(words.copied), () => note(words.failed))
    },
    handle: {
      append(...more) {
        if (!more.length) return
        sync()
        lines.push(...more)
        hits = null
        trim()
        // One change on screen per frame, however many lines arrive in it.
        if (!attached || typeof requestAnimationFrame !== 'function') return self.render()
        frame ||= requestAnimationFrame(() => { frame = 0; self.render() })
      },
    },
    attach() {
      attached = true
      return () => {
        attached = false
        if (frame) cancelAnimationFrame(frame)
        clearTimeout(timer)
        frame = timer = 0
      }
    },
    commit() {
      const state = e.read()
      // Each opening starts at the newest lines.
      if (state.open && !was) fresh = stick = true
      was = state.open
      if (!state.open) return
      if (state.count > PLAIN && !List && !asked) {
        asked = true
        load().then(found => { List = found; fresh = true; self.render() }, () => { asked = false })
      }
      if (state.virtual) {
        if (self.dom && node) node.update(options())
        // A search or a new set of lines changes what every row is. Rows that only arrive at the end do not.
        if (fresh) { list?.refresh?.(); if (state.count) list?.scrollToIndex?.(state.count - 1, 'end') }
      } else if (stick && self.el) {
        // No size is read here: the engine clamps the number to the end.
        const box = self.el.querySelector('.ui-log-lines')
        if (box) box.scrollTop = 1e7
      }
      fresh = false
    },
  }
  return e
}

export function view(p, h, self) {
  const e = self.e, id = self.id, words = labelsFor(p.labels), s = e.read(p)
  if (!(s.open && s.virtual)) e.gone()
  const name = words.logLines(s.total), rows = []
  if (s.open && !s.virtual) for (let i = s.from; i < s.count; i++) rows.push(h('div', { key: e.key(i), className: 'ui-log-line', role: 'listitem' }, e.line(i) || ' '))
  return h('div', { ref: self.root, id: p.id, className: cls('ui-log', p), 'data-source': p.source, 'data-open': s.open ? '' : undefined },
    h('button', { key: 's', type: 'button', className: 'ui-log-summary', tabIndex: 0, 'aria-expanded': s.open ? 'true' : 'false', 'aria-controls': id + '-b', onClick: e.toggle },
      h('span', null, name), glyph(h, s.open ? 'chevronDown' : 'chevronRight', 14)),
    h('div', { key: 'b', id: id + '-b', className: 'ui-log-body', hidden: !s.open },
      s.open ? h('div', { key: 't', className: 'ui-log-tools', onKeyDown: held },
        actionButton(h, { id: 'copy', label: s.said === words.copied ? words.copied : words.copyLog, glyph: s.said === words.copied ? 'check' : 'copy' }, e.copy, { size: 'small', tone: 'ghost' }),
        (p.actions || []).map(a => actionButton(h, a, e.press, { size: 'small' })),
        p.search ? h('input', { key: ' find', type: 'search', className: 'ui-log-search', value: s.query, placeholder: words.searchLog, 'aria-label': words.searchLog, onChange: e.search }) : null) : null,
      s.open ? s.virtual
        ? h('div', { key: 'v', className: 'ui-log-lines', 'data-virtual': '' }, e.list(h))
        : h('div', { key: 'l', className: 'ui-log-lines', role: 'list', 'aria-label': name, tabIndex: 0, onScroll: e.scrolled }, rows) : null,
      h('span', { key: 'n', className: 'ui-spoken', role: 'status' }, s.said || null)))
}

export const definition = { view, make }
export const logBlock = /* @__PURE__ */ dom(definition)
