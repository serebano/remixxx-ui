// Markdown for the conversation thread. Two steps: parse(text) gives blocks, render(block, h) gives markup
// through the h of core.js or React.createElement. No HTML is ever made from the source: everything in it
// becomes text. Every scan is one pass over a line or a bounded search, and nesting stops at DEEP, so
// hostile input costs time in proportion to its length.
const DEEP = 16, LONG = 1024
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/, HEAD = /^ {0,3}(#{1,6})(?:[ \t]+(.*))?$/, ITEM = /^( {0,3})([-*+]|\d{1,9}[.)])( +|$)/, QUOTE = /^ {0,3}> ?/
// A last line that may still become the mark of a block: it is not shown before the next character decides.
const MARK = /^ {0,3}(?:`+|~+|#{1,6} ?|[-*_ ]+|\+ ?|\d{1,9}[.)]? ?|> ?|\|.*)$/
const SPACE = /\s/, WORD = /[\p{L}\p{N}]/u, PUNCT = /[!-/:-@[-`{-~]/
// The characters that can start an inline mark. Text between two of them is taken in one piece.
const MARKS = /[\\`*_~[\]!<h\n]/g
const blank = line => !/\S/.test(line)

function rule(line) {
  const text = line.replace(/ /g, ''), mark = text[0]
  if (text.length < 3 || (mark !== '-' && mark !== '*' && mark !== '_')) return false
  for (let i = 1; i < text.length; i++) if (text[i] !== mark) return false
  return true
}
// A line that ends a paragraph. Inside a list every item mark does. Elsewhere only a bullet or the number 1 with text.
function starts(line, list) {
  if (FENCE.test(line) || HEAD.test(line) || QUOTE.test(line) || rule(line)) return true
  const item = ITEM.exec(line)
  return !!item && (list || (item[3] !== '' && item[0].length < line.length && (item[2].length === 1 || item[2] === '1.' || item[2] === '1)')))
}
function cells(line) {
  const out = []
  let text = line.trim(), from = 0
  if (text[0] === '|') text = text.slice(1)
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === '|') { out.push(text.slice(from, i).trim()); from = i + 1 }
  }
  if (from < text.length && !blank(text.slice(from))) out.push(text.slice(from).trim())
  return out
}
function aligns(line) {
  if (!/^[\s|:-]+$/.test(line) || !line.includes('-')) return null
  const out = cells(line)
  for (let i = 0; i < out.length; i++) {
    const cell = out[i]
    if (!/^:?-+:?$/.test(cell)) return null
    out[i] = cell.at(-1) !== ':' ? cell[0] === ':' ? 'left' : '' : cell[0] === ':' ? 'center' : 'right'
  }
  return out.length ? out : null
}

function blocks(L, depth, open) {
  const out = [], n = L.length
  let i = 0
  const tableAt = at => {
    if (at + 1 >= n || !L[at].includes('|')) return null
    const align = aligns(L[at + 1]), head = align && cells(L[at])
    return head && head.length === align.length ? { t: 'table', align, head, rows: [] } : null
  }
  while (i < n) {
    const line = L[i], a = i
    let m, block
    if (blank(line)) { i++; continue }
    if ((m = FENCE.exec(line)) && !(m[1][0] === '`' && m[2].includes('`'))) {
      const mark = m[1], body = []
      let closed = false
      for (i++; i < n && !closed; i++) {
        const text = L[i].trim()
        if (text.length >= mark.length && text[0] === mark[0] && text === mark[0].repeat(text.length)) closed = true
        else body.push(L[i])
      }
      block = { t: 'pre', lang: m[2].trim().split(' ')[0], text: body.join('\n') }
    } else if ((m = HEAD.exec(line))) {
      let text = (m[2] || '').trimEnd(), end = text.length
      while (end && text[end - 1] === '#') end--
      if (end < text.length && (!end || text[end - 1] === ' ')) text = text.slice(0, end).trimEnd()
      i++
      block = { t: 'h', n: m[1].length, text }
    } else if (rule(line)) {
      i++
      block = { t: 'hr' }
    } else if (depth < DEEP && QUOTE.test(line)) {
      const inner = []
      for (; i < n && QUOTE.test(L[i]); i++) inner.push(L[i].replace(QUOTE, ''))
      block = { t: 'quote', c: blocks(inner, depth + 1, open && i === n) }
    } else if (depth < DEEP && (m = ITEM.exec(line))) {
      const ordered = m[2].length > 1, items = []
      let apart = false
      block = { t: ordered ? 'ol' : 'ul', start: ordered ? +m[2].slice(0, -1) : 1, loose: false, items }
      while (i < n && (m = ITEM.exec(L[i])) && m[2].length > 1 === ordered && !rule(L[i])) {
        const gap = m[3].length, width = m[1].length + m[2].length + (gap && gap < 5 ? gap : 1), inner = [L[i].slice(width)]
        let j = i + 1, task = null
        for (; j < n; j++) {
          const text = L[j]
          if (blank(text)) inner.push('')
          else if (text.length - text.trimStart().length >= width) inner.push(text.slice(width))
          else if (inner.at(-1) !== '' && !starts(text, true)) inner.push(text.trimStart())
          else break
        }
        let end = inner.length
        while (end > 1 && inner[end - 1] === '') end--
        if (apart || (inner.indexOf('') > -1 && inner.indexOf('') < end)) block.loose = true
        apart = end < inner.length
        if ((m = /^\[([ xX])\](?: |$)/.exec(inner[0]))) { task = m[1] !== ' '; inner[0] = inner[0].slice(4) }
        items.push({ task, c: blocks(inner.slice(0, end), depth + 1, open && j === n) })
        i = j
      }
    } else if ((block = tableAt(i))) {
      for (i += 2; i < n && !blank(L[i]) && L[i].includes('|'); i++) {
        const row = cells(L[i])
        row.length = block.align.length
        block.rows.push(row)
      }
    } else {
      const text = []
      // Two spaces at the end of a line are a line break, so they stay.
      do text.push(L[i].trim() + (L[i].endsWith('  ') ? '  ' : '')); while (++i < n && !blank(L[i]) && !starts(L[i]) && !tableAt(i))
      block = { t: 'p', text: text.join('\n') }
    }
    block.a = a
    block.b = i
    out.push(block)
  }
  // The text may go on: only the end of the last block is read with that in mind.
  if (open && out.length) out.at(-1).open = true
  return out
}

/**
 * The blocks of a text. Each has `s` and `e`, its place in the text. With `open` the text is still being written:
 * the last block is marked open, and a last line that may become a block mark or the head of a table is left out.
 * Every block but the last is final: parsing again from the `s` of the last block gives the same result.
 */
export function parse(source, open = false) {
  const L = source.split('\n'), at = [0]
  for (let i = 0; i < L.length; i++) {
    at.push(at[i] + L[i].length + 1)
    if (L[i].endsWith('\r')) L[i] = L[i].slice(0, -1)
  }
  if (open) {
    let last = L.length - 1
    if (!L[last] || MARK.test(L[last])) last--
    const pipe = line => line !== undefined && line.includes('|')
    // The first line of what may become a table waits for the line under it.
    if (last >= 0 && /^ {0,3}\|/.test(L[last]) && !pipe(L[last - 1])) last--
    L.length = last + 1
  }
  const out = blocks(L, 0, open)
  for (const block of out) { block.s = at[block.a]; block.e = Math.min(source.length, at[block.b]) }
  return out
}

/** 'web' for http, https and mailto, 'file' for a path or a file URL, null for anything else. Only the first two are links. */
export function linkKind(href) {
  if (!href || href[0] === '#' || href[0] === '?' || href.startsWith('//') || /[\s\0-\x1f]/.test(href)) return null
  const scheme = /^([a-z][a-z0-9+.-]*):(.*)$/is.exec(href)
  if (!scheme) return 'file'
  const name = scheme[1].toLowerCase()
  if (name === 'http' || name === 'https' || name === 'mailto') return 'web'
  // A drive letter, or a file name followed by a line and a column.
  return name === 'file' || name.length === 1 || (name.includes('.') && /^\d+(?::\d+)?$/.test(scheme[2])) ? 'file' : null
}

const join = nodes => {
  const out = []
  for (const node of nodes) {
    if (node === '') continue
    if (typeof node === 'string' && typeof out.at(-1) === 'string') out[out.length - 1] += node
    else out.push(node)
  }
  return out
}

/**
 * The inline parts of a line of text: strings and { t: 'em' | 'strong' | 'del' | 'code' | 'a' | 'br', c, href, kind }.
 * With `open` the text is still being written: what is not closed yet is shown as if it were, and a mark at the very end is hidden.
 */
export function inline(source, open = false) {
  const out = [], stack = [], n = source.length, dead = {}
  let text = '', i = 0
  const flush = () => { if (text) { out.push(text); text = '' } }
  const wrap = (opener, t, extra) => {
    const nodes = join(out.splice(opener.at + 1))
    stack.length = stack.indexOf(opener) + 1
    out.push({ t, c: nodes, ...extra })
  }
  while (i < n) {
    MARKS.lastIndex = i
    const next = MARKS.exec(source)?.index ?? n
    if (next > i) { text += source.slice(i, next); i = next; continue }
    const ch = source[i]
    if (ch === '\\' && i + 1 < n && (PUNCT.test(source[i + 1]) || source[i + 1] === '\n')) {
      if (source[i + 1] === '\n') { flush(); out.push({ t: 'br' }) } else text += source[i + 1]
      i += 2
    } else if (ch === '`') {
      let end = i + 1
      while (source[end] === '`') end++
      const size = end - i
      let close = -1
      for (let j = dead[size] ? n : end; j < n;) {
        j = source.indexOf('`', j)
        if (j < 0) break
        let k = j + 1
        while (source[k] === '`') k++
        if (k - j === size) { close = j; break }
        j = k
      }
      if (close < 0) dead[size] = true
      if (close < 0 && !open) { text += source.slice(i, end); i = end; continue }
      let code = source.slice(end, close < 0 ? n : close).replace(/\n/g, ' ')
      if (code.length > 1 && code[0] === ' ' && code.at(-1) === ' ' && !blank(code)) code = code.slice(1, -1)
      flush()
      if (code) out.push({ t: 'code', c: [code] })
      i = close < 0 ? n : close + size
    } else if (ch === '*' || ch === '_' || (ch === '~' && source[i + 1] === '~')) {
      let end = i + 1
      while (source[end] === ch) end++
      const before = source[i - 1], after = source[end], inside = ch === '_' && before !== undefined && WORD.test(before) && after !== undefined && WORD.test(after)
      const closes = before !== undefined && !SPACE.test(before) && !inside, opens = after !== undefined && !SPACE.test(after) && !inside
      let left = end - i
      flush()
      for (let top; closes && left && (top = stack.findLast(item => item.ch === ch));) {
        const use = ch === '~' ? Math.min(left, top.len) : Math.min(2, left, top.len)
        top.len -= use
        left -= use
        out[top.at] = ch.repeat(top.len)
        wrap(top, ch === '~' ? 'del' : use === 2 ? 'strong' : 'em')
        if (!top.len) stack.pop()
      }
      if (left && opens && stack.length < DEEP) stack.push({ ch, len: left, at: out.length })
      // A mark at the very end of text that goes on is not shown yet.
      if (left && !(open && end === n)) out.push(ch.repeat(left))
      i = end
    } else if (ch === '[' || (ch === '!' && source[i + 1] === '[')) {
      flush()
      if (ch === '!') i++
      if (stack.length < DEEP) stack.push({ ch: '[', at: out.length })
      out.push('[')
      i++
    } else if (ch === ']' && stack.some(item => item.ch === '[')) {
      const top = stack.findLast(item => item.ch === '[')
      flush()
      i++
      let j = i + 1, href = '', ok = false
      if (source[i] === '(') {
        const limit = Math.min(n, j + LONG)
        while (source[j] === ' ') j++
        if (source[j] === '<') {
          const close = source.indexOf('>', j)
          if (close > 0 && close < limit) { href = source.slice(j + 1, close); j = close + 1 }
        } else {
          const from = j
          for (let depth = 0; j < limit && !SPACE.test(source[j]) && source[j] !== '[' && (source[j] !== ')' || depth--); j++) if (source[j] === '(') depth++
          href = source.slice(from, j)
        }
        while (source[j] === ' ' || source[j] === '\n') j++
        if (source[j] === '"' || source[j] === "'") {
          const close = source.indexOf(source[j], j + 1)
          j = close > 0 && close < limit ? close + 1 : n + 1
          while (source[j] === ' ') j++
        }
        ok = source[j] === ')'
      }
      if (ok || (open && source[i] === '(' && j >= n)) {
        const kind = ok ? linkKind(href) : null
        out[top.at] = ''
        if (kind) wrap(top, 'a', { href, kind })
        stack.length = stack.indexOf(top) + (kind ? 1 : 0)
        if (kind) stack.pop()
        i = ok ? j + 1 : n
      } else {
        stack.splice(stack.indexOf(top), 1)
        text += ']'
      }
    } else if (ch === '<' || (ch === 'h' && (i === 0 || !/[\p{L}\p{N}"'=]/u.test(source[i - 1])) && /^https?:\/\/\S/.test(source.slice(i, i + 9)))) {
      // An address in angle brackets, or one written out.
      let end = i + 1
      const limit = Math.min(n, i + LONG)
      while (end < limit && !/[\s<>"`]/.test(source[end])) end++
      let href = source.slice(i + (ch === '<' ? 1 : 0), end)
      if (ch === 'h') while (/[.,;:!?)\]'"*_~]/.test(href.at(-1))) href = href.slice(0, -1)
      if (linkKind(href) === 'web' && (ch === 'h' || source[end] === '>')) {
        flush()
        out.push({ t: 'a', href, kind: 'web', c: [href] })
        i += href.length + (ch === '<' ? 2 : 0)
      } else { text += ch; i++ }
    } else if (ch === '\n' && source[i - 1] === ' ' && source[i - 2] === ' ') {
      text = text.trimEnd()
      flush()
      out.push({ t: 'br' })
      i++
    } else { text += ch; i++ }
  }
  flush()
  // What is still open at the end. In a finished text the marks are text. In an open one they act as if closed.
  for (let top; open && (top = stack.pop());) {
    out[top.at] = ''
    if (top.ch !== '[' && top.at < out.length - 1) wrap(top, top.ch === '~' ? 'del' : top.len > 1 ? 'strong' : 'em')
  }
  return join(out)
}

const TAG = { em: 'em', strong: 'strong', del: 'del', code: 'code' }
// How much text a cell shows, without its marks. The length says how wide its column may become: see the table in markdown.css.
const shown = nodes => nodes.reduce((sum, node) => sum + (typeof node === 'string' ? node.length : node.c ? shown(node.c) : 0), 0)
const long = count => count > 150 ? 'most' : count > 100 ? 'more' : count > 40 ? '' : undefined

function spans(nodes, h, o) {
  return nodes.map(node => typeof node === 'string' ? o.flow ? node.replace(/\s+/g, ' ') : node
    : node.t === 'code' && o.inlineCode ? o.inlineCode(node.c[0])
    : node.t === 'br' ? h('br', null)
    : node.t === 'a' ? h('a', { role: node.kind === 'file' ? 'button' : 'link', tabIndex: 0, 'data-href': node.href, 'data-kind': node.kind }, o.mark?.(node), ...spans(node.c, h, o))
    : h(TAG[node.t], null, ...spans(node.c, h, o)))
}

/**
 * The markup of one block. `o.code(block, key)` draws a fenced block, `o.mark(link)` what stands before the text of a link,
 * and `o.table(node, block, key)` can put controls around a table. `o.flow` turns every run of white space into one space,
 * for a page whose styles keep them. `key` names the block by its place.
 * A link is an <a> without href, with data-href and data-kind: the host of the markup opens it. One to a file has the role
 * of a button, since it opens something beside the text.
 */
export function render(block, h, o = {}, key) {
  const text = source => spans(inline(source, block.open), h, o)
  // Blocks inside a block are named by their place in it, so two of them are never taken for one.
  const inner = (list, at = '') => list.map((item, i) => render(item, h, o, key + '.' + at + i))
  switch (block.t) {
    case 'p': return h('p', null, ...text(block.text))
    case 'h': return h('h' + Math.min(6, block.n + 2), null, ...text(block.text))
    case 'hr': return h('hr', null)
    case 'pre': return o.code ? o.code(block, key) : h('pre', null, h('code', null, block.text))
    case 'quote': return h('blockquote', null, ...inner(block.c))
    case 'table': {
      const cell = (tag, source, index, last) => {
        const nodes = inline(source || '', block.open && last)
        return h(tag, { 'data-long': long(shown(nodes)), style: block.align[index] ? { textAlign: block.align[index] } : undefined }, ...spans(nodes, h, o))
      }
      const table = h('div', { className: 'ui-md-table' }, h('table', null,
        h('thead', null, h('tr', null, ...block.head.map((source, index) => cell('th', source, index)))),
        h('tbody', null, ...block.rows.map((row, at) => h('tr', null, ...Array.from(row, (source, index) => cell('td', source, index, at === block.rows.length - 1 && index === row.findLastIndex(Boolean))))))))
      return o.table ? o.table(table, block, key) : table
    }
    default:
      return h(block.t, { start: block.t === 'ol' && block.start !== 1 ? block.start : undefined, 'data-loose': block.loose ? '' : undefined },
        ...block.items.map((item, i) => h('li', { 'data-task': item.task == null ? undefined : '' },
          item.task != null && h('span', { className: 'ui-md-check', role: 'checkbox', 'aria-checked': item.task ? 'true' : 'false', 'aria-disabled': 'true' }, item.task && o.check?.()), ...inner(item.c, i + '.'))))
  }
}
