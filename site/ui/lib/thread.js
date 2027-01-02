import { languageOf, languageName, infer, sourceLine } from './source.js'
import { inlineCode } from './colour-lines.js'
// Conversation thread. One definition on core.js. The engine keeps the conversation as states matched by ID,
// each with the markup it gave last, so a change draws only the message and the part it names. Text that
// streams is stored at once and drawn once per frame. The root element is the scroll area. The React
// component is in react-shell.js, styles in thread.css. Two modules are fetched when a thread first needs them:
// thread-more.js (diffs, changed files, the rail) and virtual-list.js (blocks with many lines).
import { dom } from './core.js'
import { spin } from './spinner.js'
import { iconAttrs, iconFill, iconPath } from './icons.js'
import { parse, render } from './markdown.js'

// More lines than MANY: the block gets a largest height and the virtual list. LINE is --ui-thread-code-line.
// A bubble with more than CLAMP lines of TEXT pixels is cut. FEW lines stand in for a list that is still being fetched.
const MANY = 80, LINE = 19.5, CLAMP = 3, TEXT = 22.75, FEW = 40
const SAID = { idle: 'waiting', pending: 'running', done: 'done', error: 'failed' }
const SKIP = { text: 1, output: 1, items: 1, parts: 1 }
const SOURCE = /\.(?:[cm]?[jt]sx?|rs|py|go|rb|c|h|cpp|swift|kt|java|sh|json|toml|ya?ml|css|html?)(?::\d+){0,2}$/i
const SHELL = /\.(?:ba|z|fi)?sh(?::\d+){0,2}$/i
// The icon before a link to a file: an empty sheet, a filled tile for code, a dollar sign for a shell script.
const linkMark = href => SHELL.test(href) ? 'dollar' : SOURCE.test(href) ? 'fileTile' : 'filePlain'
const busy = state => state?.status === 'pending'
/** The blocks whose lines decide the width of a bubble between people: its paragraphs and plain texts. null when it holds anything else. */
export function fitBlocks(body) {
  const blocks = []
  for (const part of body.children) {
    const kind = part.getAttribute('class')
    if (kind === 'ui-thread-text') blocks.push(part)
    else if (kind !== 'ui-md') return null
    else for (const block of part.children) { if (block.localName !== 'p') return null; blocks.push(block) }
  }
  return blocks
}
/** The width for a bubble whose longest line is `widest`, with `pad` at its sides, in a box of `box`: 0 when it already fits its text. */
export const fitWidth = (widest, pad, box) => { const want = Math.ceil(widest) + pad; return widest > 0 && want < box - .5 ? want : 0 }
// The messages of a thread: its first child, or the second one under a head.
const listOf = root => { const [first, second] = root.children; return first.getAttribute('class') === 'ui-thread-list' ? first : second }
const equal = (a, b) => a === b || (!!a && !!b && a.status === b.status && a.message === b.message && a.hint === b.hint && a.progress === b.progress)
const base = path => path.slice(path.lastIndexOf('/') + 1)

// The one place that draws an icon, until glyph.js is shared: (h, name, size). Its stroke comes from thread.css.
function glyph(h, name, size = 16) {
  let d
  try { d = iconPath(name) } catch { return null }
  const { viewBox, width, height } = iconAttrs(size)
  return h('svg', { className: 'ui-thread-icon', viewBox, width, height, 'aria-hidden': 'true' }, h('path', { d, style: iconFill(name) }))
}
// A table as Markdown again: what is copied, and what onExpandTable gets.
const tableText = t => [t.head, t.align.map(side => side === 'right' ? '--:' : side === 'center' ? ':-:' : '---'), ...t.rows].map(row => '| ' + row.join(' | ') + ' |').join('\n')
// How a line of a diff starts when it is copied.
const SIGN = { added: '+', removed: '-', context: ' ' }
const domList = () => import('./virtual-list.js').then(module => module.virtualList)

function sameFile(a, b) {
  if (a.path !== b.path || a.language !== b.language || a.change !== b.change || a.added !== b.added || a.removed !== b.removed || a.image?.src !== b.image?.src) return false
  if (a.hunks === b.hunks) return true
  return Array.isArray(a.hunks) && Array.isArray(b.hunks) && a.hunks.length === b.hunks.length
    && a.hunks.every((hunk, i) => hunk.lines === b.hunks[i].lines || (hunk.oldStart === b.hunks[i].oldStart && hunk.newStart === b.hunks[i].newStart && hunk.lines.length === b.hunks[i].lines.length))
}
function differs(a, b) {
  for (const key in b) if (!SKIP[key] && a[key] !== b[key] && !(key === 'state' ? equal(a[key], b[key]) : key === 'file' && sameFile(a[key], b[key]))) return true
  for (const key in a) if (!(key in b)) return true
  return false
}
const FIELDS = ['label', 'hint', 'actions', 'state', 'origin', 'separator']
const like = (a, b) => a === b || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b))
const sameActions = (a, b) => a === b || (!!a && !!b && a.length === b.length && a.every((x, i) => !differs(x, b[i])))

/** `load` resolves to what draws a long block: the DOM factory here, the React component in react-shell.js. */
export function make(self, load = domList) {
  const s = { list: [], map: new Map, seen: null, labels: null, words: '', max: 1, away: false, say: '', top: 0, on: new Set, peek: null, peekTop: 0 }
  const shown = new Set, near = new Map, lists = new Set, timers = new Set, bubbles = new Map, waiting = new Set, refit = new Set
  let List = null, More = null, eyes = null, fits = null, whole = '', before = null, after = null, start = 0, dock = 0, width = 0, asked = false, first = null
  let el = null, win = null, sizes = null, sight = null, view = 0, total = 0, follow = true, told = true, moved = false, frame = 0, idle = 0, anchor = null, anchorTop = 0, held = false, nearFrame = 0, aroundFrame = 0, changed = false
  const touch = st => { for (; st; st = st.up) st.out = null }

  // A module that is fetched when something first needs it. What waited for it is drawn again.
  const fetched = new Set
  function need(name, get, set, st) {
    if (st) waiting.add(st)
    if (fetched.has(name)) return
    fetched.add(name)
    get().then(value => {
      set(value)
      for (const st of waiting) { st.md = null; touch(st) }
      waiting.clear()
      self.render()
    }).catch(error => {
      // The next drawing asks again. The host hears of it as of any module that did not load.
      fetched.delete(name)
      throw error
    })
  }
  const more = st => More || (need('more', () => import('./thread-more.js'), module => { More = module.make({ self, s, glyph, counts, lined, plain, base, copy }) }, st), null)

  // Code and output are kept as lines, so a long block can show a window of them.
  function write(st, text) {
    const add = text.split('\n'), lines = st.lines
    lines[lines.length - 1] += add[0]
    for (let i = 1; i < add.length; i++) lines.push(add[i])
    const over = st.kind === 'command' ? lines.length - (lines.at(-1) === '' ? 1 : 0) - Math.max(1, s.max) : 0
    if (over > 0) { lines.splice(0, over); st.drop += over }
  }
  function feed(st, text) {
    if (st.kind === 'command') st.extra += text.length
    else st.text += text
    if (st.kind !== 'text' && st.kind !== 'markdown') write(st, text)
    st.fresh = true
    touch(st)
  }
  // A block that starts over gets a new list.
  function clear(st) {
    st.text = st.given = ''
    st.extra = st.drop = st.d0 = 0
    st.lines = ['']
    st.md = st.list = st.rows = st.count = st.n = null
    st.big = false
    st.gen++
    touch(st)
  }
  function part(msg, up, p, old) {
    let st = old && old.kind === p.kind ? old : null
    if (st && st.src === p) return st
    const was = st && st.src
    if (!st) {
      // A part that moved, for example into the group that folds a finished turn, stays open.
      const last = msg.all.get(p.id)
      st = { id: p.id, kind: p.kind, up, src: null, out: null, gen: 0, open: last?.kind === p.kind ? last.open : !!p.defaultExpanded, kept: false, items: [], parts: [], holds: null, copied: false, wide: false, long: null }
      clear(st)
      msg.all.set(p.id, st)
    }
    st.src = p
    if (p.kind === 'command') {
      // The output may have dropped lines, so only its length says what the handle added since the last copy.
      const next = p.output || '', had = st.given.length + st.extra
      if (next.length < had || !next.startsWith(st.given)) { clear(st); feed(st, next) } else if (next.length > had) feed(st, next.slice(had))
      st.given = next
      st.extra = 0
    } else if (p.kind === 'text' || p.kind === 'markdown' || p.kind === 'code') {
      const next = p.text || ''
      if (!next.startsWith(st.text)) { clear(st); feed(st, next) } else if (next.length > st.text.length) feed(st, next.slice(st.text.length))
    } else if (p.kind === 'tools') {
      const before = st.items
      st.items = p.items.map((item, i) => tool(msg, st, item, before[i]?.id === item.id ? before[i] : before.find(x => x.id === item.id)))
      if (before.length !== st.items.length || st.items.some((item, i) => item !== before[i])) touch(st)
    } else if (p.kind === 'group') parts(msg, st, p.parts)
    else if (p.kind === 'diff' && was && !sameFile(was.file, p.file)) clear(st)
    if (!was || differs(was, p)) touch(st)
    return st
  }
  function tool(msg, up, item, old) {
    if (old && old.src === item) return old
    const st = old || { id: item.id, tool: true, up, src: null, out: null, open: !!msg.all.get(item.id)?.open, kept: false, parts: [] }
    const was = st.src
    if (!old) msg.all.set(item.id, st)
    st.src = item
    parts(msg, st, item.parts || [])
    if (!was || differs(was, item)) touch(st)
    return st
  }
  function parts(msg, owner, next) {
    const old = owner.parts
    let same = old.length === next.length
    owner.parts = next.map((p, i) => {
      const st = part(msg, owner, p, old[i]?.id === p.id ? old[i] : old.find(x => x.id === p.id))
      if (st !== old[i]) same = false
      return st
    })
    if (same) return
    for (const st of old) if (!owner.parts.includes(st) && msg.all.get(st.id) === st) msg.all.delete(st.id)
    touch(owner)
  }
  // The end of a pending message is said once, politely. A second equal sentence differs by a space, so it is read too.
  function ended(st) {
    const L = self.props.labels, text = L[st.from] + (st.label ? ', ' + st.label : '') + ': ' + (st.state?.status === 'error' ? L.failed : L.done)
    s.say = text === s.say ? text + '\u00a0' : text
  }
  function shape(st, next) {
    const was = busy(st.state)
    for (const key of FIELDS) st[key] = next[key]
    st.out = null
    if (was === busy(st.state)) return
    // Markdown reads its last block differently while the text goes on.
    for (const inner of st.all.values()) inner.out = null
    if (was) ended(st)
  }
  function message(m, old) {
    if (old && old.src === m) return old
    const st = old || { id: m.id, from: m.from, src: null, out: null, all: new Map, parts: [], el: null, ref: null }
    if (!old || st.label !== m.label || st.hint !== m.hint || !equal(st.state, m.state) || !sameActions(st.actions, m.actions) || !like(st.origin, m.origin) || !like(st.separator, m.separator)) shape(st, m)
    st.src = m
    parts(st, st, m.parts)
    return st
  }
  function add(list, at) {
    const fresh = []
    for (const m of list) {
      const old = s.map.get(m.id), st = message(m, old)
      if (!old) { s.map.set(m.id, st); fresh.push(st) }
    }
    s.list.splice(at, 0, ...fresh)
    changed = true
    self.render()
  }
  // Text that streams: stored by the caller, drawn here, once per frame.
  function paint() {
    if (!win) return self.render()
    frame ||= win.requestAnimationFrame(() => { frame = 0; self.render() })
  }

  // The lines of a long block: a window of them in a virtual list. Returns nothing for a short block.
  function lined(h, hold, n, height, followEnd, label, row, st = hold) {
    if (!(hold.big ||= n > MANY)) return null
    if (!List) return need('list', load, made => { List = made }, st), null
    hold.row = row
    hold.now = n
    hold.count ??= n
    lists.add(hold)
    const props = { label, count: hold.count, rowHeight: height, overflow: 'scroll', followEnd, rowKey: hold.key ||= i => String(i + hold.drop), renderRow: hold.draw ||= i => hold.row(i) }
    if (!self.dom) return h(List, { key: 'list' + hold.gen, ref: hold.ref ||= node => { hold.list = node }, ...props })
    if (!hold.list) { hold.list = List(props); hold.n = n }
    return hold.list
  }
  // The lines drawn as they are: all of a short block, and the ones in view of a long one until its list is there.
  const plain = (hold, lines, end) => !hold.big ? lines : end ? lines.slice(-FEW) : lines.slice(0, FEW)
  // After the markup is in the document: tell each list which lines left, came and changed.
  function tell(hold) {
    const list = hold.list
    if (!list || !list.splice) return
    const had = hold.n ?? hold.count, gone = Math.min(had, hold.drop - hold.d0), kept = had - gone, now = hold.now
    if (gone > 0) list.splice(0, gone, 0)
    if (now !== kept) list.splice(Math.min(now, kept), Math.max(0, kept - now), Math.max(0, now - kept))
    if (kept && (now !== kept || hold.fresh)) list.refresh(kept - 1)
    hold.n = now
    hold.d0 = hold.drop
    hold.fresh = false
  }
  const copy = (h, hold, id, at, label) => {
    const L = self.props.labels, done = at === 'output' ? hold.copiedOut : hold.copied
    return h('button', { key: 'c' + (at ?? ''), type: 'button', className: 'ui-thread-copy', 'data-do': 'copy', 'data-id': id, 'data-at': at, 'aria-label': done ? L.copied : label || L.copy, tabIndex: 0 }, glyph(h, done ? 'check' : 'copy'))
  }
  // Host colours take priority. Otherwise cache just the rendered lines and their incoming state.
  function colours(h, hold, language, id) {
    const by = self.props.highlight
    const draw = (words, i) => words?.map((word, k) => typeof word === 'string' ? word
      : h('span', { key: i + '-' + k, 'data-code': word.kind }, word.text)) ?? [hold.lines[i]]
    if (by) {
      const text = hold.lines.join('\n')
      if (hold.hued?.by !== by || hold.hued.text !== text || hold.hued.language !== language)
        hold.hued = { by, text, language, lines: by(text, language) }
      return i => draw(hold.hued.lines?.[i], i)
    }
    if (!id) return null
    if (hold.hued?.id !== id) hold.hued = { id, lines: [] }
    const cache = hold.hued.lines
    if (cache.length > hold.lines.length) cache.length = hold.lines.length
    return i => {
      const line = hold.lines[i], before = cache[i - 1]?.state
      if (cache[i]?.line !== line || cache[i].before !== before)
        cache[i] = { line, before, ...sourceLine(line, id, before) }
      return draw(cache[i].words, i)
    }
  }
  function code(h, hold, id, at, title, language, st) {
    const { labels: L, look, label, onPreviewCode } = self.props, lines = hold.lines, chat = look === 'chat', big = hold.big || lines.length > MANY
    hold.language = language
    const format = languageOf(language, title) || (!language && infer(lines[0] || '')) || ''
    const name = format ? languageName(format) : language || 'Text'
    const line = colours(h, hold, language, format), wrap = L.wrapCode && !big && hold.wrap !== false
    const press = (what, name, icon, more) => h('button', { key: what, type: 'button', className: 'ui-thread-copy', 'data-do': what, 'data-id': id, 'data-at': at, 'aria-label': name, tabIndex: 0, ...more }, glyph(h, icon))
    return h('div', { key: at ?? id, className: 'ui-code', 'data-language': name },
      h('div', { className: 'ui-code-head' }, chat && glyph(h, 'code', 20), h('span', null, title && title !== language ? title + ' · ' + name : name),
        L.wrapCode && !big && press('wrap', L.wrapCode, 'wrap', { 'aria-pressed': wrap ? 'true' : 'false' }), copy(h, hold, id, at), L.previewCode && onPreviewCode && press('preview', L.previewCode, 'play')),
      h('div', { className: 'ui-code-body', 'data-big': big ? '' : undefined, 'data-wrap': wrap ? '' : undefined },
        lined(h, hold, lines.length, chat ? 20 : LINE, false, title || label, line || (i => hold.lines[i]), st)
          || h('pre', null, line ? h('code', null, ...plain(hold, lines).flatMap((text, i) => i ? ['\n', ...line(i)] : line(i))) : h('code', null, plain(hold, lines).join('\n')))))
  }
  function markdown(st, h, open) {
    const m = st.md ||= { at: 0, done: [], tail: null, size: -1, open }
    if (m.size !== st.text.length || m.open !== open) {
      const found = parse(st.text.slice(m.at), open), last = found.length - 1, L = self.props.labels
      // A block inside the text that can be copied or shown elsewhere, by its place in the text.
      const keep = (at, text) => {
        const hold = (st.holds ||= new Map).get(at) || { lines: null, drop: 0, d0: 0, gen: 0, copied: false }
        st.holds.set(at, hold)
        hold.lines = text.split('\n')
        hold.fresh = true
        return hold
      }
      const o = {
        mark: link => link.kind !== 'file' ? null : glyph(h, self.props.look !== 'chat' ? linkMark(link.href) : SOURCE.test(link.href) ? 'fileCode' : 'file'),
        check: () => glyph(h, 'check', 12),
        inlineCode: text => inlineCode(text, h),
        code: (block, at) => code(h, keep(at, block.text), st.id, at, block.lang, block.lang, st),
        table: L.copyTable || L.expandTable ? (node, block, at) => {
          const hold = keep(at, tableText(block))
          return h('div', { key: at, className: 'ui-table-wide' }, node, h('div', { className: 'ui-table-tools' },
            L.copyTable && copy(h, hold, st.id, at, L.copyTable),
            L.expandTable && h('button', { key: 'x', type: 'button', className: 'ui-thread-copy', 'data-do': 'expand', 'data-id': st.id, 'data-at': at, 'aria-label': L.expandTable, 'aria-haspopup': 'dialog', tabIndex: 0 }, glyph(h, 'expand'))))
        } : null,
      }
      // Every block but the last is final: it is drawn once and kept.
      for (let i = 0; i < last; i++) m.done.push(render(found[i], h, o, String(m.at + found[i].s)))
      if (last >= 0) m.tail = render(found[last], h, o, String(m.at += found[last].s))
      m.size = st.text.length
      m.open = open
    }
    return h('div', { key: st.id, className: 'ui-md' }, ...m.done, m.tail)
  }
  const counts = (h, file, L) => h('span', { className: 'ui-diff-counts', role: 'img', 'aria-label': L.totals(file.added, file.removed), 'data-change': file.change },
    h('span', { 'data-kind': 'added' }, '+' + file.added), h('span', { 'data-kind': 'removed' }, '-' + file.removed))
  function command(st, h) {
    const p = st.src, L = self.props.labels, status = p.state?.status || 'done', lines = st.lines, n = lines.length - (lines.at(-1) === '' ? 1 : 0)
    return h('div', { key: st.id, className: 'ui-shell', 'data-state': status },
      p.title && h('div', { key: 't', className: 'ui-shell-title' }, p.title),
      h('button', { key: 'x', type: 'button', className: 'ui-shell-command', 'data-do': 'wide', 'data-id': st.id, 'data-wide': st.wide ? '' : undefined, 'aria-expanded': st.wide ? 'true' : 'false', tabIndex: 0 },
        h('span', { className: 'ui-shell-line' }, h('span', { className: 'ui-shell-prompt' }, '$'), ' ' + p.command)),
      copy(h, st, st.id, undefined, L.copyCommand),
      st.drop > 0 && h('div', { key: 'n', className: 'ui-shell-note' }, L.trimmed(st.drop)),
      n > 0 && L.copyOutput && h('div', { key: 'p', className: 'ui-shell-tools' }, copy(h, st, st.id, 'output', L.copyOutput)),
      n > 0 && h('div', { key: 'o', className: 'ui-shell-output', 'data-big': List && (st.big || n > MANY) ? '' : undefined, 'data-long': n > 6 ? '' : undefined },
        lined(h, st, n, LINE, true, p.command, i => st.lines[i]) || h('pre', null, plain(st, lines, true).join('\n'))),
      h('div', { key: 'f', className: 'ui-shell-foot', 'data-mark-end': status === 'error' ? 'none' : undefined },
        status === 'done' ? glyph(h, 'check', 12) : status === 'pending' && h('span', { className: 'ui-thread-spin' }, spin(h, 12)),
        status === 'error' && p.state.message ? p.state.message : L[SAID[status]]))
  }
  // The line that folds tool calls or a group. Without an icon it is the row that says how long the work took.
  const fold = (h, st, mark) => h('button', { type: 'button', className: 'ui-tools-head', 'data-do': 'toggle', 'data-id': st.id, 'aria-expanded': st.open ? 'true' : 'false', tabIndex: 0 },
    mark && glyph(h, mark), h('span', null, st.src.label), glyph(h, st.open ? 'chevronDown' : 'chevronRight', 14))
  function group(st, msg, h) {
    const p = st.src, inner = (st.open || st.kept) && h('div', { className: p.glyph ? 'ui-tool-parts' : 'ui-group-parts', hidden: !st.open }, st.parts.map(x => x.out ||= draw(x, msg, h)))
    return h('div', { key: st.id, className: p.glyph ? 'ui-tools' : 'ui-group' }, fold(h, st, p.glyph),
      p.glyph ? inner && h('div', { className: 'ui-tools-list', hidden: !st.open }, inner) : inner)
  }
  function tools(st, msg, h) {
    const p = st.src, open = st.open
    return h('div', { key: st.id, className: 'ui-tools' }, fold(h, st, p.glyph || p.items.find(item => item.glyph)?.glyph),
      // Once opened the rows stay in the document, so their content and its state are kept while closed.
      (open || st.kept) && h('div', { className: 'ui-tools-list', role: 'list', hidden: !open }, st.items.map(item => item.out ||= call(item, msg, h))))
  }
  function call(st, msg, h) {
    const p = st.src, L = self.props.labels, status = p.state?.status || 'done', can = !!p.parts, open = can && st.open, opens = !can && p.opens && !!self.props.onOpenCall
    // A call that holds one diff names its file and totals in the row.
    const file = !open && st.parts.length === 1 && st.parts[0].kind === 'diff' ? st.parts[0].src.file : null
    // The press that opens the diff finds it ready.
    if (file) more()
    const hint = status === 'error' ? p.state.message : (status === 'pending' && p.state.hint) || p.hint
    return h('div', { key: st.id, className: 'ui-tool', role: 'listitem', 'data-state': status },
      h(can || opens ? 'button' : 'div', opens ? { type: 'button', className: 'ui-tool-row', 'data-do': 'call', 'data-id': st.id, tabIndex: 0 } : can ? { type: 'button', className: 'ui-tool-row', 'data-do': 'toggle', 'data-id': st.id, 'aria-expanded': open ? 'true' : 'false', tabIndex: 0 } : { className: 'ui-tool-row' },
        status === 'pending' ? h('span', { key: 'i', className: 'ui-thread-spin' }, spin(h, 16)) : p.picture ? h('img', { key: 'i', className: 'ui-tool-picture', src: p.picture, alt: '', width: 16, height: 16 }) : p.glyph && glyph(h, p.glyph),
        h('span', { key: 't', className: 'ui-tool-main' },
          h('span', { className: 'ui-tool-text' }, p.label, file && ' ', file && h('span', { className: 'ui-tool-file' }, base(file.path)), file && ' ', file && counts(h, file, L.diff)),
          hint && h('span', { className: 'ui-tool-hint' }, hint)),
        p.meta && h('span', { key: 'm', className: 'ui-tool-meta' }, p.meta),
        h('span', { key: 's', className: 'ui-thread-said' }, ', ' + L[SAID[status]]),
        can && glyph(h, open ? 'chevronDown' : 'chevronRight', 14)),
      can && (open || st.kept) && h('div', { className: 'ui-tool-parts', hidden: !open }, st.parts.map(x => x.out ||= draw(x, msg, h))))
  }
  // How many lines a bubble takes, before it is laid out: near enough to be right at once almost always. onResize corrects it.
  function guess(text) {
    const line = Math.max(12, (Math.min(736, (width || 768) - 32) * .7 - 32) / 7.1)
    let n = 0
    for (let at = 0; at <= text.length && n <= CLAMP;) {
      const end = text.indexOf('\n', at), stop = end < 0 ? text.length : end
      n += Math.max(1, Math.ceil((stop - at) / line))
      at = stop + 1
    }
    return n > CLAMP
  }
  // What the user wrote, cut to two lines when it is long.
  function bubble(st, h) {
    const L = self.props.labels
    if (st.size !== st.text.length) { st.size = st.text.length; st.long = guess(st.text) }
    st.box ||= node => {
      if (st.node && st.node !== node) { sizes?.unobserve(st.node); bubbles.delete(st.node) }
      if ((st.node = node)) { bubbles.set(node, st); sizes?.observe(node) }
    }
    return h('div', { key: st.id, className: 'ui-bubble' },
      h('div', { ref: st.box, className: 'ui-thread-text', 'data-cut': st.long && !st.wide ? '' : undefined }, st.text),
      st.long && h('button', { type: 'button', className: 'ui-bubble-more', 'data-do': 'wide', 'data-id': st.id, 'aria-expanded': st.wide ? 'true' : 'false', tabIndex: 0 }, h('span', null, st.wide ? L.showLess : L.showMore), glyph(h, st.wide ? 'chevronUp' : 'chevronDown', 14)))
  }
  function picture(st, h) {
    const p = st.src, open = !!self.props.onOpenImage
    const image = h('img', { key: st.id, className: 'ui-thread-image', src: p.src, alt: open ? '' : p.label, width: p.width, height: p.height, loading: 'lazy', decoding: 'async' })
    const shown = open ? h('button', { key: st.id, type: 'button', className: 'ui-thread-picture', 'data-do': 'image', 'data-id': st.id, 'aria-label': p.label, 'aria-haspopup': 'dialog', tabIndex: 0 }, image) : image
    return p.tools == null ? shown : h('div', { key: st.id, className: 'ui-thread-figure' }, shown, h('div', { key: ' tools', className: 'ui-thread-tools' }, p.tools))
  }
  function draw(st, msg, h) {
    const p = st.src
    switch (st.kind) {
      case 'text': return msg.from === 'user' && self.props.labels.showMore ? bubble(st, h) : h('div', { key: st.id, className: 'ui-thread-text' }, st.text)
      case 'markdown': return markdown(st, h, busy(msg.state))
      case 'code': return code(h, st, st.id, undefined, p.title || p.language || '', p.language, st)
      case 'command': return command(st, h)
      case 'tools': return tools(st, msg, h)
      case 'group': return group(st, msg, h)
      case 'note': return h('div', { key: st.id, className: 'ui-thread-note' }, p.glyph && glyph(h, p.glyph), h('span', null, p.text))
      // Nothing shows until the module is there. The margin of a hidden part is not kept either.
      case 'diff': return more(st) ? More.diff(st, h) : h('div', { key: st.id, hidden: true })
      case 'files': return more(st) ? More.files(st, h) : h('div', { key: st.id, hidden: true })
      case 'image': return picture(st, h)
      default: return h('div', { key: st.id, className: 'ui-thread-content' }, p.content)
    }
  }
  function article(st, p, h) {
    if (fits) refit.add(st)
    const L = p.labels, status = st.state?.status, acts = status === 'pending' ? null : st.actions, sep = st.separator, from = st.origin
    st.ref ||= node => {
      if (st.el && st.el !== node) { sight?.unobserve(st.el); eyes?.unobserve(st.el); fits?.unobserve(st.el); shown.delete(st.el); near.delete(st.el); s.on.delete(st.id) }
      if ((st.el = node)) { sight?.observe(node); fits?.observe(node); if (st.from === 'user') eyes?.observe(node) }
    }
    return h('article', { key: st.id, ref: st.ref, className: 'ui-message', 'data-id': st.id, 'data-from': st.from, 'data-state': status, 'aria-label': L[st.from] + (st.label ? ', ' + st.label : ''), 'aria-busy': status === 'pending' ? 'true' : undefined, style: p.look === 'messages' && acts?.length ? { '--ui-message-acts': String(acts.length) } : undefined },
      sep && h('div', { key: 't', className: 'ui-message-time', role: 'separator', 'aria-label': [sep.label, sep.detail].filter(Boolean).join(' ') }, sep.label && h('b', null, sep.label), sep.label && sep.detail && ' ', sep.detail),
      st.label && h('div', { key: 'l', className: 'ui-message-label' }, st.label),
      from && h('div', { key: 'o', className: 'ui-message-origin' }, from.glyph && glyph(h, from.glyph, 14), h('span', null, from.link ? from.text + ' ' : from.text, from.link && h('a', { role: 'link', tabIndex: 0, 'data-href': from.link.href, 'data-kind': 'web' }, from.link.label))),
      // A message that is being written and has nothing to show yet: the one loading sign, until its first part comes.
      h('div', { key: 'b', className: 'ui-message-body' }, status === 'pending' && !st.parts.length && p.pendingMark !== 'none'
        ? [h('span', { key: ' wait', className: 'ui-thread-spin ui-message-wait', 'aria-hidden': 'true' }, spin(h, 16))] : st.parts.map(x => x.out ||= draw(x, st, h))),
      status === 'error' && h('div', { key: 'e', className: 'ui-message-error' }, st.state.message),
      (!!st.hint || acts?.length > 0) && h('div', { key: 'f', className: 'ui-message-foot', role: L.actions ? 'group' : undefined, 'aria-label': L.actions },
        acts?.map(a => h('button', { key: a.id, type: 'button', className: 'ui-message-action', 'data-do': 'action', 'data-id': a.id, 'data-tone': a.tone, 'aria-label': a.glyph ? a.label : undefined, 'aria-disabled': a.disabled ? 'true' : undefined, 'aria-haspopup': a.popup ? 'menu' : undefined, 'aria-pressed': a.pressed == null ? undefined : a.pressed ? 'true' : 'false', tabIndex: 0 }, (a.glyph && glyph(h, a.glyph)) || a.label)),
        st.hint && h('span', { key: ' hint', className: 'ui-message-hint' }, st.hint)))
  }

  // The host hears when the view stops or starts following the end, once for each change and with who caused it:
  // 'user' scrolled, or pressed the button to the end; 'program' is the handle or a jump to a message.
  function report(source) {
    if (told === follow) return
    told = follow
    self.props.onFollowChange?.({ following: follow, source })
  }
  // Scrolling. The view follows the end only while the user is there. Anything the user does to scroll stops it at once.
  function leave() {
    const was = follow
    follow = moved = false
    clearTimeout(idle)
    // Nothing moved: the user is still at the end.
    idle = setTimeout(() => { if (was && !moved && el) { follow = true; el.scrollTop = total } report('user') }, 200)
  }
  // The first message in the view must stay where it is: `anchorTop` is where it should stand. Whatever gets its real
  // height above it moves it, and onResize moves the view back by as much. Its place is read only when another message
  // takes the role, and then with what the old one is off by, so nothing owed is forgotten. All reads come before any write.
  function mark() {
    const owed = held && anchor.isConnected ? anchor.getBoundingClientRect().top - anchorTop : 0, box = el.getBoundingClientRect()
    let top = Infinity
    anchor = null
    for (const node of shown) {
      const at = node.getBoundingClientRect()
      if (at.bottom > box.top + 1 && at.top < box.bottom && at.top < top) { anchor = node; top = at.top }
    }
    anchorTop = top - owed
    held = !!anchor
  }
  function onScroll() {
    const top = el.scrollTop, end = top + view >= total - 2
    // What was scrolled moves the place the message should stand at. Nothing is read for it, except when the end is left.
    anchorTop -= top - s.top
    s.top = top
    if (end) held = false
    else if (!held) mark()
    moved = true
    follow = end
    report('user')
    if (s.away === end) { s.away = !end; self.render() }
    reach()
  }
  // Within one view of the first message the host is asked for older ones: once, until they came or their loading ended.
  function reach() {
    const p = self.props
    if (asked || !p.onReachStart || p.loadingOlder || !s.list.length || s.top > view) return
    asked = true
    first = s.list[0].id
    p.onReachStart()
  }
  // The height of the messages or of the view changed. This runs after layout and before paint: at the end the view
  // goes with it, elsewhere the first message in view stays where it was. No engine has to anchor the scroll for that.
  function onResize(entries) {
    const list = listOf(el)
    let turned = false
    for (const entry of entries) {
      const node = entry.target, st = bubbles.get(node)
      if (node === el) { view = entry.contentRect.height; width = entry.contentRect.width; around() }
      else if (node === list) {
        total = entry.borderBoxSize[0].blockSize
        // Between people the height is made whole at the start, so the end is at a whole pixel where an engine scrolls by whole ones.
        if (fits) { const lack = (Math.ceil(total - .01) - total).toFixed(3); if (lack !== whole) list.style.setProperty('--ui-thread-whole', (whole = lack) + 'px') }
      }
      else if (st) {
        // The one place that knows how many lines a bubble has. The guess was wrong: it is drawn again before the paint.
        const long = Math.round(node.scrollHeight / TEXT) > CLAMP
        if (long !== st.long) { st.long = long; touch(st); turned = true }
      } else room(node === before, entry.borderBoxSize[0].blockSize)
    }
    if (turned) { self.render(); self.flush(); total = list.getBoundingClientRect().height }
    if (follow) {
      s.top = Math.max(0, total - view)
      el.scrollTop = total
      held = false
    } else settle()
    if (total - view < view) reach()
  }
  // Between people a bubble whose paragraphs wrap is as wide as its longest line, not as the room it had. A message comes here
  // when it is laid out or changes its size (onFit, after layout and before the paint) and when it was drawn again (commit):
  // every width is cleared first, then all are read in one layout, then written. A bubble with a list, code or a picture keeps
  // its room, and so does one that is still being written. A message that the engine skips off screen is not read: it comes
  // again with its real size when it is laid out.
  function fit(nodes) {
    const bodies = []
    for (const node of nodes) {
      for (const body of node.children) {
        if (body.getAttribute('class') !== 'ui-message-body') continue
        if (body.style.inlineSize) body.style.inlineSize = ''
        if (node.getAttribute('aria-busy') !== 'true' && body.checkVisibility?.({ contentVisibilityAuto: true }) !== false) bodies.push(body)
      }
    }
    if (!bodies.length) return
    const range = el.ownerDocument.createRange()
    const widths = bodies.map(body => {
      const blocks = fitBlocks(body)
      if (!blocks) return 0
      let widest = 0
      for (const block of blocks) {
        let from = Infinity, to = -Infinity
        range.selectNodeContents(block)
        for (const rect of range.getClientRects()) { if (rect.left < from) from = rect.left; if (rect.right > to) to = rect.right }
        if (to - from > widest) widest = to - from
      }
      const style = win.getComputedStyle(body)
      return fitWidth(widest, parseFloat(style.paddingLeft) + parseFloat(style.paddingRight), body.getBoundingClientRect().width)
    })
    bodies.forEach((body, i) => { if (widths[i]) body.style.inlineSize = widths[i] + 'px' })
  }
  const onFit = entries => fit(entries.map(entry => entry.target))
  // With `under` the thread lies below the bar before it and the composer after it, and keeps room for both.
  function around() {
    if (!self.props.under || !sizes) return
    const bar = el.previousElementSibling, foot = el.nextElementSibling
    if (bar === before && foot === after) return
    for (const node of [before, after]) if (node && node !== bar && node !== foot) sizes.unobserve(node)
    before = bar
    after = foot
    room(true, bar ? bar.getBoundingClientRect().height : 0)
    room(false, foot ? foot.getBoundingClientRect().height : 0)
    // Both are as deep as the thread. Watched from inside a report of the observer, theirs would come too late for this
    // frame, and the window would get an error.
    aroundFrame ||= win.requestAnimationFrame(() => {
      aroundFrame = 0
      for (const node of [before, after]) if (node) sizes.observe(node)
    })
  }
  function room(first, size) {
    if ((first ? start : dock) === size) return
    if (first) start = size
    else dock = size
    el.style.setProperty(first ? '--ui-thread-start' : '--ui-thread-end', size + 'px')
  }
  // Which messages of the user are in the view, for the rail.
  function onEyes(entries) {
    for (const entry of entries) {
      const id = entry.target.getAttribute('data-id')
      entry.isIntersecting ? s.on.add(id) : s.on.delete(id)
    }
    self.render()
  }
  // Puts a message at the start of the view and holds it there while the messages around it get their real heights.
  function jump(st) {
    if (!st?.el) return
    follow = false
    report('program')
    clearTimeout(idle)
    anchor = st.el
    anchorTop = el.getBoundingClientRect().top + start + 16
    held = true
    settle()
  }
  // The preview of the rail: at the tick under the pointer or with the focus.
  function onPeek(event) {
    const on = event.type === 'pointerover' || event.type === 'focusin', tick = event.target.closest?.('[data-do=jump]'), id = on && tick ? tick.getAttribute('data-id') : null
    let leaves = false
    if (self.props.railAction) {
      // The card has a button: it stays while the pointer or the focus is in it.
      const inside = node => node?.closest?.('.ui-thread-peek')
      if (inside(on ? event.target : event.relatedTarget)) return
      leaves = !on && inside(event.target)
      if (leaves && event.type === 'pointerout' && leaves.querySelector(':focus-visible')) return
    }
    if (id === s.peek || (!id && !tick && !leaves)) return
    s.peek = id
    if (id) { const at = tick.getBoundingClientRect(); s.peekTop = at.top + at.height / 2 - tick.parentNode.parentNode.getBoundingClientRect().top }
    self.render()
  }
  // Puts the message that must stay back where it stood. The scroll position is a whole number in WebKit: what it cannot
  // take stays owed, and the next change settles it.
  function settle() {
    if (!held || !anchor.isConnected) return
    const by = anchor.getBoundingClientRect().top - anchorTop
    if (Math.abs(by) > .5) el.scrollTop = s.top = Math.max(0, Math.round(s.top + by))
  }
  // Messages within two views of the view are laid out in full, before they can be seen. The mark is set at the start of
  // a frame, so the real height arrives in the layout of that frame, with onResize after it and before the paint. Left to
  // the engine, WebKit lays a message out when it enters the view and reports the new height a frame later: one frame
  // would show everything moved.
  function onSee(entries) {
    for (const entry of entries) near.set(entry.target, entry.isIntersecting)
    nearFrame ||= win.requestAnimationFrame(() => {
      nearFrame = 0
      for (const [node, on] of near) on ? shown.add(node) : shown.delete(node)
      if (!follow) mark()
      // Reading is done: now the marks, which make the layout old.
      for (const [node, on] of near) on ? node.setAttribute('data-near', '') : node.removeAttribute('data-near')
      near.clear()
    })
  }
  // Tab goes from a mark to the button in its card, and from there to the next mark: the card stands after all marks in the document.
  function onTab(event) {
    const from = event.target.closest?.('[data-do=jump], [data-do=mark]'), button = from && el.querySelector('.ui-thread-peek-act')
    if (!button || from.getAttribute('data-id') !== s.peek) return
    let to = button
    if (from === button) {
      const marks = [...el.querySelectorAll('[data-do=jump]')]
      to = marks[marks.findIndex(mark => mark.getAttribute('data-id') === s.peek) + (event.shiftKey ? 0 : 1)]
    } else if (event.shiftKey) return
    if (to) { event.preventDefault(); to.focus() }
  }
  // One listener for every control of every message. The control says what it does, its message which one.
  function onPress(event) {
    let node = event.target, act = null, msg = null
    for (; node && node !== el; node = node.parentNode) {
      if (!act && node.getAttribute && (node.getAttribute('data-do') || node.getAttribute('data-href') != null)) act = node
      if (act && node.localName === 'article') msg = s.map.get(node.getAttribute('data-id'))
    }
    if (event.type === 'keydown') {
      if (event.key === 'Tab') return self.props.railAction && onTab(event)
      if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'Home') leave()
      const kind = act?.getAttribute('data-kind')
      if (!kind || (event.key !== 'Enter' && !(event.key === ' ' && kind === 'file'))) return
    }
    if (!act) return
    const p = self.props, id = act.getAttribute('data-id'), what = act.getAttribute('data-do')
    if (!what) { event.preventDefault(); return p.onOpenLink(act.getAttribute('data-href')) }
    if (what === 'end') return handle.scrollToEnd('user')
    if (what === 'jump') return jump(s.map.get(id))
    if (what === 'mark') { p.railAction?.onPress(id, act); return self.render() }
    if (!msg) return
    if (what === 'action') {
      const of = act.getAttribute('data-of'), list = of == null ? msg.actions : msg.all.get(of)?.src.actions
      return void (list?.some(a => a.id === id && !a.disabled) && p.onAction(msg.id, id, act))
    }
    const st = msg.all.get(id)
    if (!st) return
    if (what === 'image') return p.onOpenImage?.({ src: st.src.src, label: st.src.label, message: msg.id, part: st.id })
    if (what === 'call') return p.onOpenCall?.({ id: st.src.id, label: st.src.label, message: msg.id }, act)
    if (what === 'expand') return p.onExpandTable?.(st.holds.get(act.getAttribute('data-at')).lines.join('\n'), act.parentNode.parentNode.firstElementChild.firstElementChild)
    if (what === 'wrap' || what === 'preview') {
      const at = act.getAttribute('data-at'), hold = at == null ? st : st.holds.get(at)
      if (what === 'preview') return p.onPreviewCode?.(hold.lines.join('\n'), hold.language, act)
      hold.wrap = hold.wrap === false
      st.md = null
    } else if (what === 'toggle') { st.open = !st.open; st.kept = true }
    else if (what === 'wide') st.wide = !st.wide
    else {
      const at = act.getAttribute('data-at'), out = at === 'output', hold = at == null || out ? st : st.holds.get(at), text = st.kind === 'command' && !out ? st.src.command : at != null ? hold.lines.join('\n') : st.kind === 'diff' ? st.rows.map(row => (SIGN[row.kind] ?? '') + row.text).join('\n') : st.text
      const show = on => { hold[out ? 'copiedOut' : 'copied'] = on; st.md = null; touch(st); self.render() }
      // 'Copied' is said once the text is on the clipboard. A host that answers with a promise decides it: only true counts.
      const round = timers.round | 0, done = () => {
        if ((timers.round | 0) !== round) return
        const timer = setTimeout(() => { timers.delete(timer); show(false) }, 1600)
        timers.add(timer)
        show(true)
      }
      let sent
      try { sent = p.onCopy ? p.onCopy(text) : win.navigator.clipboard ? win.navigator.clipboard.writeText(text).then(() => true) : false } catch { sent = false }
      if (sent && typeof sent.then === 'function') return void sent.then(ok => { if (ok === true) done() }, () => {})
      if (sent !== false) done()
      return
    }
    touch(st)
    self.render()
  }

  const handle = {
    addMessage(m) { add([m], s.list.length) },
    prependMessages(list) { add(list, 0) },
    appendText(id, partId, text) {
      const st = s.map.get(id)?.all.get(partId)
      if (!st || st.tool || !text || !(st.kind === 'command' || st.kind === 'text' || st.kind === 'markdown' || st.kind === 'code')) return
      feed(st, text)
      paint()
    },
    setPart(id, p) {
      const msg = s.map.get(id), old = msg?.all.get(p.id)
      if (!msg) return
      if (old && !old.tool) old.up.parts[old.up.parts.indexOf(old)] = part(msg, old.up, p, old)
      else msg.parts.push(part(msg, msg, p))
      touch(old ? old.up : msg)
      self.render()
    },
    updateMessage(id, change) {
      const st = s.map.get(id)
      if (!st) return
      shape(st, { ...Object.fromEntries(FIELDS.map(key => [key, st[key]])), ...change })
      self.render()
    },
    removeMessage(id) {
      const st = s.map.get(id)
      if (!st) return
      s.map.delete(id)
      s.list.splice(s.list.indexOf(st), 1)
      changed = true
      self.render()
    },
    scrollToEnd(source) {
      follow = true
      report(source === 'user' ? 'user' : 'program')
      held = false
      if (s.away) { s.away = false; self.render() }
      if (el) { s.top = Math.max(0, total - view); el.scrollTop = total }
    },
  }
  return {
    s, handle, article,
    // The marks of the user's messages at the start edge. Two or more, or there is nowhere to go.
    rail(h) {
      const users = self.props.labels.toMessage && s.list.filter(st => st.from === 'user')
      return users?.length > 1 && more() ? More.rail(users, h) : null
    },
    // Called by the view: brings the states in line with the options being rendered.
    sync(p) {
      s.max = p.maxOutput
      if (p.labels !== s.labels) {
        // Labels are compared by their words: a new object with the same words draws nothing again.
        const words = JSON.stringify(s.labels = p.labels) + !!p.onOpenImage + !!p.onOpenCall
        if (words !== s.words) for (const st of s.list) { st.out = null; for (const inner of st.all.values()) inner.out = inner.md = null }
        s.words = words
      }
      if (p.messages !== s.seen) {
        const map = new Map
        s.list = (s.seen = p.messages).map(m => { const st = message(m, s.map.get(m.id)); map.set(m.id, st); return st })
        s.map = map
        changed = true
      }
      // Older messages came, or their loading ended without any: the start can be reached again.
      if (asked && (s.list[0]?.id !== first || (s.loading && !p.loadingOlder))) asked = false
      s.loading = !!p.loadingOlder
      return s
    },
    attach(root) {
      const stop = new AbortController, on = (type, fn, passive) => root.addEventListener(type, fn, { signal: stop.signal, passive })
      el = root
      win = root.ownerDocument.defaultView
      on('scroll', onScroll, true)
      on('wheel', event => { if (event.deltaY < 0) leave() }, true)
      on('touchmove', leave, true)
      on('pointerdown', event => { if (event.target === root) leave() }, true)
      on('keydown', onPress)
      on('click', onPress)
      sizes = new win.ResizeObserver(onResize)
      sizes.observe(root)
      sizes.observe(listOf(root))
      for (const node of bubbles.keys()) sizes.observe(node)
      if (self.props.look === 'messages' && root.ownerDocument.createRange) {
        fits = new win.ResizeObserver(onFit)
        for (const st of s.list) if (st.el) fits.observe(st.el)
      }
      on('pointerover', onPeek, true)
      on('pointerout', onPeek, true)
      on('focusin', onPeek, true)
      on('focusout', onPeek, true)
      if (win.IntersectionObserver) {
        sight = new win.IntersectionObserver(onSee, { root, rootMargin: '200% 0px' })
        if (self.props.labels.toMessage) eyes = new win.IntersectionObserver(onEyes, { root })
        for (const st of s.list) if (st.el) { sight.observe(st.el); if (st.from === 'user') eyes?.observe(st.el) }
      }
      return () => {
        stop.abort()
        sizes.disconnect()
        fits?.disconnect()
        refit.clear()
        sight?.disconnect()
        eyes?.disconnect()
        win.cancelAnimationFrame(frame)
        win.cancelAnimationFrame(nearFrame)
        win.cancelAnimationFrame(aroundFrame)
        near.clear()
        clearTimeout(idle)
        for (const timer of timers) clearTimeout(timer)
        timers.clear()
        timers.round = (timers.round | 0) + 1
        shown.clear()
        frame = nearFrame = aroundFrame = 0
        el = win = sizes = sight = eyes = fits = anchor = before = after = null
        start = dock = 0
      }
    },
    commit() {
      for (const hold of lists) tell(hold)
      lists.clear()
      // What was drawn again is measured again now: its text may have changed without a change of its height.
      if (refit.size) { const nodes = []; for (const st of refit) if (st.el) nodes.push(st.el); refit.clear(); if (fits) fit(nodes) }
      if (el) around()
      // Messages came or left, perhaps above the view. The view is put right now, before the engine sees the new layout at
      // the old position: there WebKit would lay out the messages that pass through the view, report a height that holds
      // for one frame only, and the view would end up beside its place. One read, and only for such a change.
      if (changed && el && !follow) settle()
      changed = false
    },
  }
}

export function view(p, h, self) {
  const e = self.e, s = e.sync(p)
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-thread ' + p.className : 'ui-thread', role: 'log', 'aria-live': 'off', 'aria-label': p.label, tabIndex: 0, 'data-look': p.look, 'data-head': p.head != null ? '' : undefined, 'data-away': s.away ? '' : undefined, 'data-under': p.under === 'composer' ? 'composer' : p.under ? '' : undefined },
    p.head != null && h('div', { key: ' head', className: 'ui-thread-head' }, p.head),
    h('div', { className: 'ui-thread-list' },
      p.loadingOlder && h('div', { key: ' older', className: 'ui-thread-older', role: 'status' }, spin(h, 16), h('span', { className: 'ui-thread-said' }, p.labels.loadingOlder)),
      s.list.length ? s.list.map(st => st.out ||= e.article(st, p, h)) : p.empty != null && h('div', { key: ' empty', className: 'ui-thread-empty' }, p.empty)),
    e.rail(h),
    h('div', { className: 'ui-thread-end' },
      h('button', { type: 'button', 'data-do': 'end', 'aria-label': p.labels.toEnd, tabIndex: s.away ? 0 : -1, 'aria-hidden': s.away ? undefined : 'true' }, glyph(h, 'arrowDown', 20))),
    h('div', { className: 'ui-thread-said', role: 'status', 'aria-live': 'polite' }, s.say))
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make }
export const thread = /* @__PURE__ */ dom(definition)
