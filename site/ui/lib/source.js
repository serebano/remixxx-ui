// Local, line-oriented fallback for editable and user-provided code. A host highlighter always wins.
// Never interpret the source as HTML. Unrecognised formats and overlong lines stay as text.
const names = {
  js: 'JavaScript', jsx: 'JSX', ts: 'TypeScript', tsx: 'TSX', css: 'CSS', html: 'HTML',
  json: 'JSON', py: 'Python', swift: 'Swift', md: 'Markdown', sh: 'Shell', diff: 'Diff',
}
const aliases = { javascript: 'js', cjs: 'js', mjs: 'js', typescript: 'ts', python: 'py',
  markdown: 'md', bash: 'sh', shell: 'sh', zsh: 'sh', htm: 'html', patch: 'diff' }

export function languageOf(id, file) {
  const key = (id || (typeof file === 'string' && file.includes('.') ? file.split('.').pop() : '')).toLowerCase()
  return Object.hasOwn(names, key) ? key : Object.hasOwn(aliases, key) ? aliases[key] : ''
}

export const languageName = id => names[id] || 'Text'

// Only infer a missing language when a snippet carries a clear signal.
export function infer(text) {
  const s = text.slice(0, 256).trimStart()
  if (/^(@remixxx\/|(?:const|let|var|function|export|import)\s|[\w$]+(?:\.[\w$]+)*\()/.test(s)) return 'js'
  if (/^<\/?[a-z][\w-]*[\s/>]/i.test(s)) return 'html'
  if (/^(?:--[\w-]+|[.#][\w-]+\s*\{|var\(--)/.test(s)) return 'css'
  if (/^\{\s*"/.test(s)) return 'json'
  if (/^(?:npm|git|npx|pnpm|yarn|curl|cd|echo)\s/.test(s)) return 'sh'
  return ''
}

const keywords = new Set(('as async await break case catch class const continue default defer do else enum export extends false finally for from func function guard if import in instanceof interface let new nil null of private public return static struct switch throw throws true try type typeof undefined var while yield def print pass not and or is True False None int str bool float').split(' '))
const token = /<!--|\/\*|\/\/|"""|'''|["'`]|@[\w-]+\/[\w./-]+|#[\w-]*|(?:\d+\.?\d*|\.\d+)(?:[a-z]+|%)?|[\w$-]+|[^\s]/gi

export function sourceLine(line, id, state) {
  if (!id || line.length > 5000) return { words: [line], state }
  if (id === 'md') return { words: /^(?:#+\s|[-*] |\x60{3})/.test(line) ? [{ text: line, kind: 'name' }] : [line] }
  const css = id === 'css', html = id === 'html', hash = id === 'py' || id === 'sh'
  const words = []
  let gap = 0, i = 0
  // Scan a string just once even while the user is still typing its closing quote.
  function quoted(pos, end) {
    while (pos < line.length) {
      if (line.startsWith(end, pos)) return pos + end.length
      pos += line[pos] === '\\' ? 2 : 1
    }
    if (end.length > 1 || end === '\x60') state = end
    return line.length
  }
  while (i < line.length) {
    token.lastIndex = i
    const m = state ? null : token.exec(line)
    if (!state && !m) break
    const start = state ? i : m.index, word = state || m[0]
    let kind
    i = state ? start : token.lastIndex
    if (state || (word === '/*' && !hash && !html) || (word === '<!--' && html)) {
      const end = state || (html ? '-->' : '*/')
      state = undefined
      if (end === '*/' || end === '-->') {
        const close = line.indexOf(end, i)
        i = close < 0 ? line.length : close + end.length
        if (close < 0) state = end
        kind = 'comment'
      } else { i = quoted(i, end); kind = 'string' }
    } else if (hash ? word[0] === '#' : word === '//' && !css && !html) {
      i = line.length
      kind = 'comment'
    } else if (/^["'\x60]/.test(word)) {
      i = quoted(i, word)
      kind = /^\s*:/.test(line.slice(i)) && id === 'json' ? 'variable' : 'string'
    } else if (/^(?:\d|\.\d)/.test(word) || (css && /^#[0-9a-f]{3,8}$/i.test(word))) kind = 'value'
    else if (/^[\w$@#-]/.test(word)) {
      const next = line.slice(i).trimStart()[0], prev = line[start - 1]
      if (word.startsWith('@')) kind = 'string'
      else if (css) kind = next === ':' ? 'variable' : word.startsWith('--') ? 'string' : next === '(' ? 'name' : 'tag'
      else if (prev === '.') kind = 'variable'
      else if (next === '(') kind = keywords.has(word) ? 'keyword' : 'name'
      else if (prev === '<' || (prev === '/' && line[start - 2] === '<')) kind = 'tag'
      else if (html) kind = next === '=' ? 'variable' : ''
      else if (keywords.has(word)) kind = 'keyword'
      else if (next === ':' || next === '=') kind = 'variable'
      else if (/^[A-Z]/.test(word)) kind = 'tag'
      else if (id === 'sh' && !start) kind = 'name'
    }
    if (kind) {
      if (start > gap) words.push(line.slice(gap, start))
      words.push({ kind, text: line.slice(start, i) })
      gap = i
    }
  }
  if (gap < line.length) words.push(line.slice(gap))
  return { words, state }
}
