import { infer, languageOf, languageName, sourceLine } from './source.js'

const kinds = { kw: 'keyword', fn: 'name', tag: 'tag', prop: 'variable', str: 'string', num: 'value', comment: 'comment', add: 'add', del: 'del' }

// Convert local, half-open UTF-16 intervals into text. Never trust replacement text from a map.
function pieces(text, ranges) {
  if (!Array.isArray(ranges)) return
  let pos = 0
  const words = []
  for (const range of ranges) {
    if (!Array.isArray(range) || range.length !== 3) return
    const [a, b, key] = range
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < pos || b <= a || b > text.length ||
      typeof key !== 'string' || !Object.hasOwn(kinds, key) || /[\uDC00-\uDFFF]/.test(text[a]) || /[\uDC00-\uDFFF]/.test(text[b])) return
    if (a > pos) words.push(text.slice(pos, a))
    words.push({ kind: kinds[key], text: text.slice(a, b) })
    pos = b
  }
  if (pos < text.length) words.push(text.slice(pos))
  return words
}

export function blockSource(text, title, { language, diff, tokens } = {}) {
  const id = languageOf(language, title) || (!language && infer(text)) || ''
  const label = languageName(id)
  const code = document.createElement('code')
  const patch = diff ?? (id === 'diff' || /^(?:[+-] |[+-]{3} )/m.test(text))
  code.className = 'ui-words language-' + (id || 'text')
  code.dataset.language = label
  function paint(words) {
    const fragment = document.createDocumentFragment()
    let row
    const start = sign => {
      row = document.createElement('span')
      row.className = 'ui-words r-change' + (sign === '+' ? ' r-add' : sign === '-' ? ' r-del' : '')
      fragment.append(row)
    }
    for (const word of words) {
      const str = typeof word === 'string' ? word : word.text
      for (const part of patch ? str.split(/(\n)/) : [str]) {
        if (!part) continue
        if (patch && part === '\n') { fragment.append(part); row = null; continue }
        if (patch && !row) start(part[0])
        if (typeof word === 'string') (row || fragment).append(part)
        else {
          const span = document.createElement('span')
          span.dataset.code = word.kind
          span.textContent = part
          ;(row || fragment).append(span)
        }
      }
    }
    code.replaceChildren(fragment)
  }
  if (tokens) {
    code.textContent = text
    // An invalid, missing or stale map leaves an immediately readable and copyable snippet.
    Promise.resolve(tokens).then(ranges => {
      const words = pieces(text, ranges)
      if (words && code.textContent === text) paint(words)
    }).catch(() => {})
  } else if ((id || patch) && text.length <= 50000) {
    let old, now
    const words = []
    for (const [i, line] of text.split('\n').entries()) {
      if (i) words.push('\n')
      const minus = patch && line.startsWith('-'), plus = patch && line.startsWith('+')
      if (minus || plus) words.push({ kind: minus ? 'del' : 'add', text: line[0] })
      const item = sourceLine(line.slice(minus || plus ? 1 : 0), id, minus ? old : now)
      words.push(...item.words)
      if (!minus) now = item.state
      if (!plus) old = item.state
    }
    paint(words)
  } else code.textContent = text
  return { code, label, patch }
}
