// Tree. The rows of the open branches as one list, shown by the virtual list: scrolling, keyboard, focus
// and the window of mounted rows are its work (virtual-list.js). This file turns nodes into rows, loads
// branches and keeps the open branches above the first row in view. Styles are in tree.css.
import { dom } from './core.js'
import { fileMark } from './file-mark.js'
import { glyph } from './glyph.js'
import { inside, loader } from './rows.js'
import { spin } from './spinner.js'

/** Row height in CSS pixels. The same number is --ui-tree-row in tree.css. */
const ROW = 28

/** A long name loses its middle, so the end of it stays: the extension, or up to five characters. */
export function cut(label) {
  const dot = label.lastIndexOf('.')
  let at = dot > 0 && dot < label.length - 1 && label.length - dot < 9 ? dot + 1 : label.length - Math.min(5, label.length >> 1)
  if (label.length < 5) at = label.length
  // A space at the edge of one of the two parts would not be drawn, and half of a pair of units is no character.
  while (at < label.length && (/\s/.test(label[at - 1]) || /\s/.test(label[at]) || /[\uDC00-\uDFFF]/.test(label[at]))) at++
  return [label.slice(0, at), label.slice(at)]
}

function make(self) {
  const inner = inside(self, { role: 'tree', count: 0, rowHeight: ROW, active: -1 }), list = inner.e, load = loader(self, (id, signal) => self.props.onLoad(id, signal))
  let rows = [], byId = new Map, el = null, waiting = new Set, seen = {}, active = -1, pins = [], hints = false
  const childrenOf = node => Array.isArray(node.children) ? node.children : node.children ? load.values.get(node.id) : undefined

  // The rows of the open branches: node, level, parent row, place among its siblings and the row after its last descendant.
  function flatten(p) {
    const out = [], expanded = new Set(p.expanded)
    hints = false
    waiting = new Set
    const walk = (nodes, level, parent) => {
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i], at = out.length, row = { key: node.id, node, level, parent, position: i + 1, size: nodes.length, open: node.children !== undefined && expanded.has(node.id), end: 0 }
        out.push(row)
        if (node.hint) hints = true
        if (row.open) {
          const below = childrenOf(node), error = load.errors.get(node.id)
          if (error !== undefined) out.push({ key: node.id + ' error', node, error, level: level + 1, parent: at, position: 1, size: 1, end: at + 2 })
          else if (below) walk(below, level + 1, at)
          else waiting.add(node.id)
        }
        row.end = out.length
      }
    }
    walk(p.items, 1, -1)
    return out
  }
  // Children that were loaded for nodes that are gone are forgotten.
  function prune(items) {
    const alive = new Set, walk = nodes => { for (const node of nodes) if (node.children) { if (node.children === true) alive.add(node.id); walk(childrenOf(node) || []) } }
    if (load.values.size || load.errors.size) { walk(items); load.only(alive) }
  }
  // Called by the view with the props being rendered.
  function sync(p) {
    if (p.items !== seen.items) prune(p.items)
    if (p.items !== seen.items || p.expanded !== seen.expanded || load.version !== seen.version) {
      const next = flatten(p), before = rows, held = active >= 0 ? before[active] : null
      rows = next
      byId = new Map(next.map((row, i) => [row.key, i]))
      // The row with the focus stays the active one. When it is gone, the nearest parent that is still there takes over.
      let at = held ? byId.get(held.key) : undefined
      for (let row = held; at === undefined && row?.parent >= 0;) { row = before[row.parent]; at = byId.get(row.key) }
      active = at ?? Math.max(0, Math.min(active, next.length - 1))
      seen.items ? inner.replace(before, next) : active = byId.get(p.selected) ?? active
    }
    const line = guide(p), now = { items: p.items, expanded: p.expanded, version: load.version, selected: p.selected, labels: p.labels, onMenu: p.onMenu, line }
    for (const key in now) if (now[key] !== seen[key]) { list.forget(); break }
    seen = now
  }
  // The branch whose children have a line before them: the parent of the selected row, or of the active one.
  const guide = p => rows[byId.get(p.selected) ?? active]?.parent ?? -1
  function toggle(row) {
    const { expanded, onExpandedChange } = self.props, id = row.node.id
    onExpandedChange(row.open ? expanded.filter(other => other !== id) : [...expanded, id])
  }
  function press(i) {
    const row = rows[i]
    if (!row) return
    if (row.error !== undefined) return load.retry(row.node.id)
    if (row.node.children !== undefined) toggle(row)
    self.props.onSelect?.(row.node.id)
  }
  // The open branches above the first row that shows under them. The last one is pushed up by the row after its end.
  function pinned() {
    const { s } = list
    if (!self.props.pinned || !s.view) return []
    const out = [], room = s.view / 2
    let y = 0
    for (let level = 1; y < room; level++) {
      let i = at(s.top + y)
      while (i >= 0 && rows[i] && rows[i].level > level) i = rows[i].parent
      const row = rows[i]
      if (!row || row.level !== level || !row.open || row.end === i + 1 || list.offsetOf(i) >= s.top + y) break
      const height = list.sizeOf(i), end = list.offsetOf(row.end) - s.top
      out.push({ i, y: Math.min(y, end - height), height })
      if (end - height < y) break
      y += height
    }
    return out
  }
  function at(y) {
    let lo = 0, hi = rows.length - 1
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; list.offsetOf(mid) <= y ? lo = mid : hi = mid - 1 }
    return hi < 0 ? -1 : lo
  }
  const same = (a, b) => a.length === b.length && a.every((pin, k) => pin.i === b[k].i && pin.y === b[k].y)
  // How much the branches above a row cover of the list when the row is the first in view.
  function lead(i) {
    if (!self.props.pinned || !rows[i]) return 0
    let sum = 0
    for (let k = rows[i].parent; k >= 0; k = rows[k].parent) sum += list.sizeOf(k)
    return Math.min(sum, list.s.view / 2)
  }

  /** The props of the list, for the rows as they are now. */
  function derive(p, h) {
    inner.props = {
      ...inner.props, label: p.label, count: rows.length, rowKey: i => rows[i].key, measured: hints, initialRows: 40, active, lead,
      onActiveChange(i) { active = i; self.render() },
      onSelect: press,
      onExpandedChange(i) { toggle(rows[i]) },
      onMenu: p.onMenu && ((i, anchor) => { if (rows[i].error === undefined) p.onMenu(rows[i].node.id, anchor) }),
      renderRow: i => content(rows[i], p, h, engine),
      rowState(i) {
        const row = rows[i], { node } = row, more = [node.hint, node.meta, node.change && p.labels[node.change]].filter(Boolean)
        if (row.error !== undefined) return { level: row.level, position: 1, size: 1 }
        return {
          level: row.level, position: row.position, size: row.size, label: node.label, expanded: node.children === undefined ? undefined : row.open,
          selected: node.id === p.selected, busy: load.running.has(node.id), name: more.length ? [node.label, ...more].join(', ') : undefined,
        }
      },
    }
  }
  // The list leaves Space alone, or types it when letters came before it.
  function onKey(event) {
    if (event.key !== ' ' || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.target.closest('button')) return
    event.preventDefault()
    press(active)
  }
  function onScroll() { if (!same(pins, pinned())) self.render() }

  const engine = {
    inner, load, sync, derive,
    rows: () => rows, line: row => { const top = rows[seen.line], i = byId.get(row.key); return top && i > seen.line && i < top.end ? top.level : 0 },
    pins: () => pins = pinned(),
    /** A press on a pinned branch: on its arrow it closes, elsewhere the row itself comes into view. */
    pin(i, arrow) {
      active = i
      if (arrow) toggle(rows[i])
      list.handle.scrollToIndex(i, 'start')
      self.render()
    },
    attach(root) {
      const stop = new AbortController, body = root.lastElementChild
      el = root
      const detach = list.attach(body)
      body.addEventListener('scroll', onScroll, { signal: stop.signal, passive: true })
      body.addEventListener('keydown', onKey, { signal: stop.signal })
      return () => {
        stop.abort()
        detach()
        load.end()
        el = null
      }
    },
    commit() {
      if (!el) return
      list.commit()
      // The rows were drawn before the calls began, and the pins before the list knew its height.
      if (load.keep(waiting, list.s.rows.map(i => rows[i]?.node.id))) { list.forget(); self.render() } else if (!same(pins, pinned())) self.render()
    },
    handle: {
      setChildren(id, children) {
        load.stop(id)
        load.errors.delete(id)
        children === true ? load.values.delete(id) : load.values.set(id, children)
        load.changed()
      },
    },
  }
  return engine
}

/** What a row shows. */
function content(row, p, h, e) {
  const { node, level } = row, branch = node.children !== undefined, under = e.line(row)
  const line = under > 0 && h('span', { key: 'line', className: 'ui-tree-line', style: { '--ui-tree-level': under } })
  if (row.error !== undefined) return h('div', { className: 'ui-tree-cell', 'data-error': '', style: { '--ui-tree-level': level } }, line,
    h('span', { key: 'text', className: 'ui-tree-text' }, h('span', { className: 'ui-tree-label' }, h('span', null, row.error))),
    h('button', { key: 'retry', type: 'button', tabIndex: -1, className: 'ui-tree-retry', onClick: () => e.load.retry(row.node.id) }, p.labels.retry))
  const [head, tail] = cut(node.label)
  return h('div', { className: 'ui-tree-cell', 'data-change': node.change, 'data-branch': branch ? '' : undefined, style: { '--ui-tree-level': level } }, line,
    branch && h('span', { key: 'arrow', className: 'ui-tree-arrow', 'data-open': row.open ? '' : undefined, 'aria-hidden': 'true' }, e.load.running.has(node.id) ? spin(h, 12) : glyph(h, 'chevronRight', 10)),
    (node.glyph || !branch) && h('span', { key: 'glyph', className: 'ui-tree-glyph', 'aria-hidden': 'true' }, node.glyph ? glyph(h, node.glyph, 16) : fileMark(h, node.label)),
    h('span', { key: 'text', className: 'ui-tree-text' },
      h('span', { className: 'ui-tree-label' }, h('span', null, head), tail && h('span', null, tail)),
      node.hint && h('span', { className: 'ui-tree-hint' }, node.hint)),
    node.meta && h('span', { key: 'meta', className: 'ui-tree-meta' }, node.meta),
    node.change && h('span', { key: 'change', className: 'ui-tree-change', 'aria-hidden': 'true' }),
    p.onMenu && p.labels.menu && h('button', { key: 'menu', type: 'button', tabIndex: -1, className: 'ui-tree-menu', 'aria-label': p.labels.menu(node.label), 'aria-haspopup': 'menu', onClick: event => p.onMenu(node.id, event.currentTarget) }, glyph(h, 'more', 16)))
}

function view(p, h, self) {
  const e = self.e
  e.sync(p)
  e.derive(p, h)
  const body = e.inner.view(h), rows = e.rows(), pins = e.pins()
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-tree ' + p.className : 'ui-tree' },
    h('div', { key: 'said', className: 'ui-tree-said', role: 'status' }, e.load.said),
    h('div', { key: 'pins', className: 'ui-tree-pins', 'aria-hidden': 'true' }, pins.map(({ i, y }, k) => h('div', {
      key: rows[i].key, className: 'ui-tree-pin', style: { transform: 'translateY(' + y + 'px)', zIndex: pins.length - k },
      onClick: event => e.pin(i, !!event.target.closest('.ui-tree-arrow')),
    }, content(rows[i], { ...p, onMenu: undefined }, h, e)))),
    body)
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make, defaults: { pinned: true } }
export const tree = /* @__PURE__ */ dom(definition)
