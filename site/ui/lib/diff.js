import { languageOf, languageName, sourceLine } from './source.js'
// Diff. The changed files as one list: a header per file and, under an open one, its lines. The virtual list mounts
// the rows in view (virtual-list.js), diff-lines.js draws a line. This file makes the rows, folds files, loads
// their lines and the unchanged ones between them, goes from change to change and keeps the header of the file in
// view at the top. Styles are in diff.css and diff-lines.css.
import { dom } from './core.js'
import { DIFF_ROW, colourHunk, diffLine, diffRows } from './diff-lines.js'
import { fileMark } from './file-mark.js'
import { glyph } from './glyph.js'
import { inside, loader } from './rows.js'
import { spin } from './spinner.js'

/** Height of a file's header. The same number is --ui-review-head in diff.css. */
const HEAD = 39
/** Height of the bar between two hunks, as in diff-lines.css. */
const GAP = 4
/** Height of the row that stands for unchanged lines, as in diff.css. */
const HIDDEN = 28
const NONE = []
const nameOf = path => path.slice(path.lastIndexOf('/') + 1)

/** Old and new side by side: what is not changed on both sides, removed lines beside the added ones that follow them. */
export function diffPairs(hunks) {
  const pairs = []
  let left = [], right = []
  const flush = () => {
    for (let i = 0; i < Math.max(left.length, right.length); i++) pairs.push([left[i], right[i]])
    left = []
    right = []
  }
  for (const hunk of hunks) {
    let before = hunk.oldStart, after = hunk.newStart
    if (pairs.length) pairs.push(null)
    for (const { kind, text, words } of hunk.lines) {
      if (kind === 'removed') { if (right.length) flush(); left.push({ kind, text, words, number: before++ }) }
      else if (kind === 'added') right.push({ kind, text, words, number: after++ })
      else { flush(); pairs.push([{ kind, text, words, number: before++ }, { kind, text, words, number: after++ }]) }
    }
    flush()
  }
  return pairs
}

function make(self) {
  const inner = inside(self, { role: 'list', count: 0, rowHeight: DIFF_ROW, measured: true, overflow: 'scroll' }), list = inner.e
  const byKey = new Map, load = loader(self, (key, signal) => {
    const { of, range, id } = byKey.get(key)
    return range ? self.props.onLoadLines(of, range, signal) : self.props.onLoad(id, signal)
  })
  const folds = new Map, asked = new Set, start = self.props.defaultExpanded
  // The whole file: its unchanged lines are asked for at once and shown, and hidden again without being forgotten when the
  // reader turns it off. `wholes` holds the files the reader set differently from the `whole` of the caller; `auto` holds what was asked this way.
  const wholes = new Map, auto = new Set
  const whole = file => !!(self.props.onLoadLines && self.props.labels.hidden) && (wholes.get(file.id) ?? self.props.whole === true)
  let made = new Map, rows = [], heads = [], waiting = new Set, twins = new Set, seen = {}, el = null, pin = null, told = null, goal = null
  // `jump`: the change the reader went to, until the reader scrolls. `ring`: the button with the focus ring in the header
  // of a file. `lost`: the row that gets the focus when the button that was pressed is gone, or -1 for the list.
  let paused = false, jump = null, ring = -1, rung = false, lost = null
  const open = file => folds.get(file.id) ?? (start ? start.includes(file.id) : !file.folded)
  // Lines that were loaded belong to the file as it was: other totals mean another version of it.
  const version = file => file.id + ' ' + file.added + ' ' + file.removed

  // The rows under the header of a file, and where among them each change begins. They are kept until something in them changes,
  // so a fold or lines that arrive cost the rows of one file.
  function body(p, file, key, hunks) {
    const split = p.view === 'split', ask = !!(p.onLoadLines && p.labels.hidden), old = made.get(key), all = whole(file)
    const language = p.highlight ? file.language : languageOf(file.language, file.path)
    if (old && old.hunks === hunks && old.split === split && old.ask === ask && old.by === p.highlight && old.language === language && old.count === file.lineCount && old.all === all && !old.hidden.some(row => load.values.has(row.load) && (all || !auto.has(row.load)))) return old
    const out = [], changes = [], lines = [], hidden = [], name = file.id + (split ? ' pair ' : ' line ')
    let before = 1, after = 1
    const push = (id, item) => out.push(split ? { key: name + id, kind: 'pair', pair: item, line: item?.[1]?.number ?? item?.[0]?.number, of: file.id } : { key: name + id, kind: 'line', row: item, line: item.number, of: file.id })
    function add(id, hunk) {
      let was = false
      id += '.'
      if (p.highlight || language) hunk = colourHunk(hunk, p.highlight || sourceLine, language)
      const items = split ? diffPairs([hunk]) : diffRows([hunk])
      for (let i = 0; i < items.length; i++) {
        const changed = (split ? items[i][0] : items[i])?.kind !== 'context'
        if (changed && !was) changes.push(out.length)
        was = changed
        // Keep one offset per contiguous run of new-file lines, even for very large changes.
        const row = split ? items[i][1] : items[i]
        if (row && row.kind !== 'removed') {
          const run = lines[lines.length - 1]
          if (run && row.number === run.end + 1 && row.number + run.offset === out.length) run.end++
          else lines.push({ first: row.number, end: row.number, offset: out.length - row.number })
        }
        push(id + i, items[i])
      }
      before = hunk.oldStart
      after = hunk.newStart
      for (const { kind } of hunk.lines) { if (kind !== 'added') before++; if (kind !== 'removed') after++ }
    }
    // The unchanged lines up to `to`: those that were loaded, then one row for the rest.
    function gap(id, to) {
      while (ask && after <= to) {
        const from = after, range = { from, to, oldFrom: before }, at = key + '\0' + from + '-' + to, lines = all || !auto.has(at) ? load.values.get(at) : undefined
        if (!lines) {
          const row = { key: file.id + ' hidden ' + from, kind: 'hidden', load: at, range, line: from, of: file.id }
          hidden.push(row)
          return void out.push(row)
        }
        if (!lines.length) break
        add('c' + from, { oldStart: before, newStart: from, lines: lines.slice(0, to - from + 1).map(text => ({ kind: 'context', text })) })
      }
      if (id && (!ask || after <= to)) push('gap ' + id, split ? null : { kind: 'gap', number: 0, text: '' })
    }
    hunks.forEach((hunk, i) => {
      // Tools number the side that has no line in a hunk in two ways, so its place follows from the other side.
      const { lines } = hunk, none = side => lines.every(({ kind }) => kind === side)
      const newStart = none('removed') ? after + hunk.oldStart - before : hunk.newStart, oldStart = none('added') ? before + newStart - after : hunk.oldStart
      if (i || file.lineCount) gap(i, newStart - 1)
      add(i, { oldStart, newStart, lines })
    })
    if (file.lineCount && hunks.length) gap(0, file.lineCount)
    const it = { hunks, split, ask, by: p.highlight, language, count: file.lineCount, rows: out, changes, lines, hidden, all }
    made.set(key, it)
    return it
  }
  function flatten(p) {
    const out = [], names = new Set
    heads = []
    waiting = new Set
    twins = new Set
    byKey.clear()
    for (const file of p.files) {
      const name = nameOf(file.path), key = version(file), shown = open(file), at = out.length
      names.has(name) ? twins.add(name) : names.add(name)
      byKey.set(key, file)
      heads.push(at)
      const head = { key: file.id, kind: 'file', file, load: key, open: shown, changes: NONE }
      out.push(head)
      if (!shown) {
        if (file.folded) out.push({ key: file.id + ' folded', kind: 'folded', file, head: at })
        continue
      }
      const hunks = file.hunks === true ? load.values.get(key) : file.hunks, error = load.errors.get(key)
      if (file.image) out.push({ key: file.id + ' image', kind: 'image', file })
      else if (error !== undefined) out.push({ key: file.id + ' error', kind: 'error', error, load: key, head: at })
      else if (!hunks) waiting.add(key)
      else {
        const it = body(p, file, key, hunks)
        head.changes = it.changes
        head.lines = it.lines
        for (const row of it.rows) out.push(row)
        for (const row of it.hidden) {
          byKey.set(row.load, row)
          if (it.all && !asked.has(row.load)) { asked.add(row.load); auto.add(row.load) }
          if (asked.has(row.load) && (it.all || !auto.has(row.load)) && !load.errors.has(row.load)) waiting.add(row.load)
        }
      }
    }
    return out
  }
  function sync(p) {
    if (p.files !== seen.files) {
      // The key of hidden lines begins with that of their file.
      const keys = new Set(p.files.map(version)), alive = { has: key => keys.has(key.split('\0', 1)[0]) }, ids = new Set(p.files.map(file => file.id))
      load.only(alive)
      for (const key of made.keys()) if (!keys.has(key)) made.delete(key)
      for (const key of asked) if (!alive.has(key)) asked.delete(key)
      for (const key of auto) if (!alive.has(key)) auto.delete(key)
      for (const id of wholes.keys()) if (!ids.has(id)) wholes.delete(id)
      for (const id of folds.keys()) if (!ids.has(id)) folds.delete(id)
      jump = null
    }
    const ask = !!(p.onLoadLines && p.labels.hidden)
    if (p.files !== seen.files || p.view !== seen.view || ask !== seen.ask || p.whole !== seen.whole || p.highlight !== seen.highlight || load.version !== seen.version) {
      const before = rows, first = p.view !== seen.view && seen.files ? before[at(list.s.top + (pin ? HEAD : 0) + DIFF_ROW / 2)] : null
      // Lines that arrive above the first one that is free, also those under the header at the top, move nothing. Where the first
      // one is what they replace, they begin in its place.
      const { s } = list, i = !first && p.files === seen.files && goal === null && s.top ? at(s.top + (pin ? HEAD : 0) + DIFF_ROW / 2) : 0
      const stay = [i, i - 1].filter(k => k > 0).map(k => [before[k].key, list.offsetOf(k) - s.top])
      rows = flatten(p)
      if (seen.files) inner.replace(before, rows)
      for (const [key, y] of stay) {
        const k = rows.findIndex(row => row.key === key)
        if (k < 0) continue
        if (list.offsetOf(k) - s.top !== y) list.to(list.offsetOf(k) - y)
        break
      }
      // The other view has other rows: the line that was the first in view is put there again.
      if (first) goal = Math.max(0, rows.findIndex(row => row.key === first.key || (row.of === first.of && row.line >= first.line)))
    }
    if (p.files !== seen.files || p.view !== seen.view || p.paths !== seen.paths || ask !== seen.ask || p.highlight !== seen.highlight || p.labels !== seen.labels || p.actions !== seen.actions || load.version !== seen.version) list.forget()
    seen = { files: p.files, view: p.view, paths: p.paths, ask, whole: p.whole, highlight: p.highlight, labels: p.labels, actions: p.actions, version: load.version }
  }
  // A line of the one column, a header and a bar have one height each. The rest is measured.
  function known(i) {
    const { kind, row, pair, load: key } = rows[i]
    if (kind === 'line') return row.kind === 'gap' ? GAP : DIFF_ROW
    return kind === 'file' ? HEAD : pair === null ? GAP : kind === 'hidden' && !load.errors.has(key) ? HIDDEN : undefined
  }
  function at(y) {
    let lo = 0, hi = rows.length - 1
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; list.offsetOf(mid) <= y ? lo = mid : hi = mid - 1 }
    return lo
  }
  // The last of the numbers in `list` that `yes` holds for, as an index. It holds for those before it too.
  function last(list, yes) {
    let lo = -1, hi = list.length - 1
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; yes(list[mid]) ? lo = mid : hi = mid - 1 }
    return lo
  }
  // The header of the file at the top of the view, when the header itself is above it. The next one pushes it up.
  function pinned() {
    const { s } = list, k = s.view ? last(heads, i => list.offsetOf(i) < s.top) : -1, first = heads[k], next = heads[k + 1]
    if (k < 0 || !rows[first].open || first + 1 >= (next ?? rows.length)) return null
    return { i: first, y: next === undefined ? 0 : Math.min(0, list.offsetOf(next) - s.top - HEAD), at: change(first) }
  }
  // The change of the file with its header at i that the reader is at: the one gone to, else the last one that begins above the
  // first free line. Before the first one it is the first one if that is in view, else -1.
  function change(i) {
    const { file, changes } = rows[i], { s } = list, y = c => list.offsetOf(i + 1 + c)
    if (jump?.id === file.id && jump.at < changes.length) return jump.at
    if (changes.length < 2) return 0
    const at = last(changes, c => y(c) <= s.top + HEAD + 1)
    return at < 0 && y(changes[0]) + DIFF_ROW <= s.top + s.view ? 0 : at
  }
  const same = (a, b) => a?.i === b?.i && a?.y === b?.y && a?.at === b?.at
  // Runs before the scroll handler of the list: what the list scrolled itself is where the list says it is.
  function onUser() {
    const { s } = list
    if (Math.abs(el.lastElementChild.scrollTop - s.top + s.shift) <= 1) return
    paused = true
    if (!jump) return
    const i = heads.find(i => rows[i].file.id === jump.id)
    jump = null
    if (i !== undefined) list.handle.refresh(i)
  }
  function onScroll() { if (!same(pin, pinned())) self.render() }
  // The focus may be in the header above the view while the copy at the top is what one sees: the copy shows the ring.
  function onFocus(event) {
    const row = event.type === 'focusin' && event.target.closest('.ui-virtual-row .ui-review-head')
    const now = row && event.target.matches(':focus-visible') ? [...row.querySelectorAll('button')].indexOf(event.target) : -1
    if (now !== ring) { ring = now; self.render() }
  }
  // A button that goes away with its press hands the focus on, if it had it.
  const leave = (event, to) => { if (el.ownerDocument.activeElement === event.currentTarget) lost = to }

  function revealLine(fileId, line, { resume = false } = {}) {
    if (!el || !Number.isSafeInteger(line) || line < 1 || (paused && !resume)) return false
    const i = heads.find(at => rows[at].file.id === fileId)
    const lines = rows[i]?.lines
    if (!lines) return false
    const run = lines[last(lines, item => item.first <= line)]
    if (!run || line > run.end) return false
    paused = false
    jump = null
    goal = null
    list.handle.scrollToIndex(i + 1 + line + run.offset, 'nearest')
    return true
  }

  const engine = {
    handle: { revealLine },
    inner, load, sync, twins: () => twins, rows: () => rows, pin: () => pin = pinned(), change,
    toggle(i, fromPin) {
      const { file } = rows[i]
      folds.set(file.id, !open(file))
      // The keyboard can press the header above the view as well as its copy: it is then what one sees.
      if (fromPin || list.offsetOf(i) < list.s.top) goal = i
      load.changed()
    },
    show(i, event) { leave(event, i); this.toggle(i) },
    retry(row, event) { leave(event, row.head ?? -1); load.retry(row.load) },
    whole,
    setWhole(i) {
      const { file } = rows[i], next = !whole(file)
      wholes.set(file.id, next)
      self.props.onWholeChange?.(file.id, next)
      load.changed()
    },
    ask(row, event) {
      // Lines the reader asks for by themselves stay when the whole file is turned off.
      if (auto.delete(row.load)) return void load.changed()
      if (asked.has(row.load)) return
      asked.add(row.load)
      leave(event, -1)
      load.changed()
    },
    step(i, by) {
      const { file, changes } = rows[i], at = change(i) + by
      if (at < 0 || at >= changes.length) return
      paused = true
      jump = { id: file.id, at }
      goal = i + 1 + changes[at]
      load.said = self.props.labels.change(at + 1, changes.length)
      list.handle.refresh(i)
      self.render()
    },
    derive(p, h) {
      inner.props = { ...inner.props, label: p.label, count: rows.length, rowKey: i => rows[i].key, overflow: p.view === 'split' ? 'clip' : 'scroll', initialRows: 40, renderRow: i => content(rows[i], i, p, h, engine),
        known, exact: true, lead: i => rows[i].kind === 'file' ? 0 : HEAD }
    },
    attach(root) {
      const stop = new AbortController, body = root.lastElementChild
      el = root
      const pause = event => { if (event.type === 'touchmove' || event.deltaY) paused = true }
      for (const type of ['wheel', 'touchmove']) body.addEventListener(type, pause, { signal: stop.signal, passive: true })
      body.addEventListener('scroll', onUser, { signal: stop.signal, passive: true })
      const detach = list.attach(body)
      for (const type of ['focusin', 'focusout']) body.addEventListener(type, onFocus, { signal: stop.signal })
      body.addEventListener('scroll', onScroll, { signal: stop.signal, passive: true })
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
      // The header itself may be mounted under its copy, with the focus in it, and it is what one sees when the copy goes: it says the same.
      if (self.dom && (told?.i !== pin?.i || told?.at !== pin?.at)) {
        const before = told
        told = pin
        for (const it of [before, pin]) if (it) list.handle.refresh(it.i)
      }
      if (goal !== null) { const i = goal; goal = null; list.handle.scrollToIndex(i, 'start') }
      if (ring >= 0 || rung) {
        const at = pin && list.s.focus === pin.i ? ring : -1
        rung = false
        el.querySelectorAll('.ui-review-pin button').forEach((button, i) => { if (button.toggleAttribute('data-ring', i === at)) rung = true })
      }
      if (lost !== null) {
        const focused = el.ownerDocument.activeElement, body = el.lastElementChild
        if (!focused || focused === el.ownerDocument.body) (body.querySelector(`[data-index="${lost}"]`)?.querySelector('[type="button"]') ?? body).focus({ preventScroll: true })
        if (!el.contains(focused)) lost = null
      }
      if (load.keep(waiting, list.s.rows.map(i => rows[i]?.load))) { list.forget(); self.render() } else if (!same(pin, pinned())) self.render()
    },
  }
  return engine
}

function head(row, i, p, h, e, fromPin) {
  const { file, changes } = row, L = p.labels, name = nameOf(file.path), folder = file.path.slice(0, file.path.length - name.length), word = file.change === 'added' ? L.newFile : file.change === 'deleted' ? L.deletedFile : ''
  const tabIndex = fromPin ? -1 : undefined, folds = !file.folded || !!file.folded.show, number = L.number || String, at = L.change && changes.length > 1 ? e.change(i) : -2
  const step = (by, label, icon, off) => h('button', { type: 'button', className: 'ui-review-action', 'aria-label': label, title: label, 'aria-disabled': off ? 'true' : undefined, tabIndex, onClick: () => e.step(i, by) }, glyph(h, icon, 16))
  return h('div', { className: 'ui-review-head', 'data-language': file.image ? undefined : languageName(languageOf(file.language, file.path)), 'data-busy': e.load.running.has(row.load) ? '' : undefined, 'data-folded': file.folded && !row.open ? '' : undefined },
    h('span', { key: 'glyph', className: 'ui-review-glyph', 'aria-hidden': 'true' }, e.load.running.has(row.load) ? spin(h, 14) : file.glyph || file.image ? glyph(h, file.glyph || 'image', 16) : fileMark(h, name)),
    h(folds ? 'button' : 'div', { key: 'name', type: folds ? 'button' : undefined, className: 'ui-review-name', title: file.path, 'aria-label': folds ? file.path + (word ? ', ' + word : '') : undefined, 'aria-description': folds ? L.totals(file.added, file.removed) : undefined, 'aria-expanded': folds ? row.open ? 'true' : 'false' : undefined, tabIndex: folds ? tabIndex : undefined, onClick: folds ? () => e.toggle(i, fromPin) : undefined },
      p.paths === 'full'
        ? h('span', { className: 'ui-review-full' }, folder && h('span', { className: 'ui-review-folder' }, h('bdi', { dir: 'ltr' }, folder)), h('span', { className: 'ui-review-label' }, name))
        : [h('span', { key: 'label', className: 'ui-review-label' }, name), e.twins().has(name) && h('span', { key: 'folder', className: 'ui-review-path' }, folder.slice(0, -1))],
      word && h('span', { className: 'ui-review-path', 'data-word': p.paths === 'full' ? '' : undefined }, word)),
    (file.added || file.removed || !file.folded) && h('span', { key: 'counts', className: 'ui-review-counts' }, h('span', { 'data-kind': 'added' }, '+' + number(file.added)), h('span', { 'data-kind': 'removed' }, '-' + number(file.removed))),
    at > -2 && h('span', { key: 'steps', className: 'ui-review-steps', role: 'group', 'aria-label': file.path }, h('span', { className: 'ui-review-at' }, L.change(Math.max(0, at) + 1, changes.length)),
      step(-1, L.previousChange, 'chevronUp', at < 1), step(1, L.nextChange, 'chevronDown', at === changes.length - 1)),
    // The whole file or only its changes: a switch in the header of a file whose unchanged lines can be loaded.
    L.whole && p.onLoadLines && L.hidden && file.lineCount && row.open && !file.image ? h('button', { key: ' whole', type: 'button', className: 'ui-review-action', 'data-whole': '', 'aria-label': L.whole, 'aria-pressed': e.whole(file) ? 'true' : 'false',
      title: e.whole(file) ? L.wholeOff || L.whole : L.wholeOn || L.whole, tabIndex, onClick: () => e.setWhole(i) }, glyph(h, e.whole(file) ? 'fileCode' : 'file', 16)) : null,
    p.actions?.map(action => h('button', { key: action.id, type: 'button', className: 'ui-review-action', 'aria-label': action.label, title: action.label, 'aria-haspopup': action.menu ? 'menu' : undefined, 'aria-disabled': action.disabled ? 'true' : undefined, tabIndex,
      onClick: event => { if (!action.disabled) p.onAction?.(file.id, action.id, event.currentTarget) } }, glyph(h, action.glyph || 'more', 16))))
}
function content(row, i, p, h, e) {
  if (row.kind === 'file') return head(row, i, p, h, e, false)
  if (row.kind === 'line') return diffLine(row.row, h, p.labels)
  if (row.kind === 'image') return h('div', { className: 'ui-review-image' }, h('img', { src: row.file.image.src, alt: row.file.image.label }))
  const error = row.kind === 'error' ? row.error : row.kind === 'hidden' ? e.load.errors.get(row.load) : undefined
  if (error !== undefined) return h('div', { key: 'error', className: 'ui-review-error' }, h('span', null, error), h('button', { type: 'button', onClick: event => e.retry(row, event) }, p.labels.retry))
  if (row.kind === 'hidden') {
    const busy = e.load.running.has(row.load)
    return h('button', { key: 'hidden', type: 'button', className: 'ui-review-hidden', 'aria-expanded': 'false', 'aria-busy': busy ? 'true' : undefined, onClick: event => e.ask(row, event) }, busy ? spin(h, 14) : glyph(h, 'chevronsUpDown', 14), h('span', null, p.labels.hidden(row.range.to - row.range.from + 1)))
  }
  if (row.kind === 'folded') {
    const { reason, show, glyph: icon } = row.file.folded
    return h('div', { className: 'ui-review-folded' }, glyph(h, icon || 'info', 16), h('span', null, reason), show && h('button', { type: 'button', onClick: event => e.show(row.head, event) }, show))
  }
  return h('div', { className: 'ui-review-pair' }, row.pair
    ? row.pair.map((side, k) => h('div', { key: k, className: 'ui-review-side', 'data-empty': side ? undefined : '' }, side && diffLine(side, h, p.labels)))
    : diffLine({ kind: 'gap' }, h, p.labels))
}

function view(p, h, self) {
  const e = self.e, L = p.labels
  e.sync(p)
  e.derive(p, h)
  const body = e.inner.view(h), pin = e.pin()
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-review ' + p.className : 'ui-review', 'data-view': p.view },
    h('div', { key: 'said', className: 'ui-diff-said', role: 'status' }, e.load.said),
    p.onViewChange && h('div', { key: 'views', className: 'ui-review-views', role: 'group', 'aria-label': L.view }, ['unified', 'split'].map(view => h('button', { key: view, type: 'button', 'aria-pressed': p.view === view ? 'true' : 'false', onClick: () => { if (p.view !== view) p.onViewChange(view) } }, L[view]))),
    h('div', { key: 'pin', className: 'ui-review-pins', 'aria-hidden': 'true' }, pin && h('div', { key: e.rows()[pin.i].key, className: 'ui-review-pin', style: { transform: 'translateY(' + pin.y + 'px)' } }, head(e.rows()[pin.i], pin.i, p, h, e, true))),
    body)
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make }
export const diff = /* @__PURE__ */ dom(definition)
