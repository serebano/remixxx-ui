import { languageOf, languageName } from './source.js'
// Code editor. One native text field holds the whole text; coloured lines and line numbers are drawn for the lines
// in view, over the field and never in its place.
//
// Why a text field. Input methods, undo and redo, selection, dictation, find and what a screen reader says are the
// engine's own, in WebKit 17.4 too. The faster way, an editable element with a block for each 200 lines, was tried:
// at 20,000 lines WebKit answers a key in 1 ms there instead of about 22, but its own editing then loses line ends
// where a selection crosses blocks and turns spaces into no-break spaces. A file must not change by itself.
//
// The field is as large as the text and the box around it scrolls, so nothing has to follow a scroll position.
// The drawn letters are generated content: find, copy and screen readers meet the text once. For plain text,
// during a composition, beside a very long line and in a text with U+2028 or U+2029 the field shows its own letters and only the numbers are drawn.
import { dom } from './core.js'
import { LONG, lineColours } from './colour-lines.js'

/** Height of a line in CSS pixels. The same number is --ui-code-row in code-editor.css. */
const ROW = 22
/** Lines drawn above and below the view. */
const OVER = 40
/** Room at the end of the longest line, so that the field does not grow with every key. */
const SLACK = 80
const STEP = 4096

/** Line separators that some versions of WebKit break a line at in a text field, and others do not. */
const ODD = /[\u2028\u2029]/
const plainEnds = text => text.replace(/\r\n?/g, '\n')
function startsOf(text) {
  const out = [0]
  for (let at = text.indexOf('\n'); at >= 0; at = text.indexOf('\n', at + 1)) out.push(at + 1)
  return out
}
/** How many characters are the same from the start. Whole pieces are compared first: that is fast in a large file. */
function sameStart(a, b) {
  const n = Math.min(a.length, b.length)
  let i = 0
  while (i + STEP <= n && a.slice(i, i + STEP) === b.slice(i, i + STEP)) i += STEP
  while (i < n && a.charCodeAt(i) === b.charCodeAt(i)) i++
  return i
}
function sameEnd(a, b, most) {
  let i = 0
  while (i + STEP <= most && a.slice(a.length - i - STEP, a.length - i) === b.slice(b.length - i - STEP, b.length - i)) i += STEP
  while (i < most && a.charCodeAt(a.length - 1 - i) === b.charCodeAt(b.length - 1 - i)) i++
  return i
}
/** One step of indentation as the start of the text has it: a tab, or the fewest spaces a line begins with. */
const stepOf = text => {
  const some = text.slice(0, 65536), spaces = some.match(/^ {2,8}(?=[^\s*])/gm) ?? []
  return spaces.length > (some.match(/^\t/gm)?.length ?? 0) ? spaces.reduce((a, b) => b.length < a.length ? b : a) : '\t'
}

function make(self) {
  const seed = self.props.defaultValue
  let box, sheet, numbers, rowsBox, field
  // `raw` and `clean`: the text as it was given, and with \n only. `end`: the line end that getValue gives back.
  let doc, raw = '', clean = '', end = '\n', text = '', starts = [0], saved = '', dirty = false, step = '\t'
  let rows = new Map, from = 0, to = 0, digits = 0, high = 0, marked = 0, goal = null, fitted = false
  // `typed`: the field has a history of this document. `odd`: the text has a separator of ODD. `place`: the last scroll position seen.
  let typed = false, odd = false, place = 0
  // `back`: how many steps the person went back from the newest text.
  let back = 0, composing = false, leaving = false, seen = []

  const lineAt = offset => {
    let low = 0, top = starts.length
    while (top - low > 1) { const mid = low + top >> 1; starts[mid] <= offset ? low = mid : top = mid }
    return low
  }
  const lineOf = i => text.slice(starts[i], i + 1 < starts.length ? starts[i + 1] - 1 : text.length)
  const colours = lineColours(lineOf, () => { if (field) draw(true) })
  const setDirty = () => {
    const now = text !== saved
    if (now === dirty) return
    dirty = now
    self.props.onDirtyChange?.(now)
  }

  /** Another document, or other text for this one. */
  function open(given) {
    raw = given
    clean = plainEnds(given)
    const breaks = given.split('\n').length - 1, pairs = given.split('\r\n').length - 1
    end = pairs * 2 > breaks ? '\r\n' : given.includes('\r') && !breaks ? '\r' : '\n'
    text = saved = clean
    starts = startsOf(text)
    step = stepOf(text)
    back = marked = 0
    colours.keep(0)
    fitted = false
    const { selectionStart, selectionEnd } = field
    // The engines drop the history only when the value becomes another one.
    if (typed && field.value === text) field.value = ''
    typed = false
    odd = ODD.test(text)
    if (field.value !== text) field.value = text
    field.setSelectionRange(selectionStart, selectionEnd)
    if (sheet.style.inlineSize) sheet.style.inlineSize = ''
    forget()
    setDirty()
  }
  function forget() {
    for (const row of rows.values()) row.remove()
    rows.clear()
    from = to = 0
  }

  /** The field is as wide as its longest line. The browser scrolls it where it was too small: the box takes that over. */
  function fit() {
    const top = field.scrollTop, left = field.scrollLeft
    const count = odd && field.scrollHeight > field.clientHeight ? Math.ceil(field.scrollHeight / ROW) : odd ? Math.max(high, starts.length) : starts.length
    if (high !== count) sheet.style.blockSize = ((high = count) + 1) * ROW + 'px'
    if (field.clientWidth) {
      fitted = true
      if (field.scrollWidth > field.clientWidth) sheet.style.inlineSize = field.scrollWidth + SLACK + 'px'
    }
    if (top || left) {
      field.scrollTop = field.scrollLeft = 0
      box.scrollBy(left, top)
    }
  }

  function newRow() {
    const row = sheet.ownerDocument.createElement('div')
    row.className = 'ui-editor-row ui-words'
    return row
  }
  function fill(row, words) {
    const doc = row.ownerDocument, pieces = []
    // Plain pieces that touch are one piece, so that a letter and its accent are never drawn apart.
    for (const word of words) typeof word === 'string' && typeof pieces.at(-1) === 'string' ? pieces.push(pieces.pop() + word) : pieces.push(word)
    row.replaceChildren(...pieces.map(word => {
      const el = doc.createElement('span'), plain = typeof word === 'string'
      if (!plain) el.dataset.code = word.kind
      el.dataset.text = plain ? word : word.text
      return el
    }))
  }

  // Where the host wants the view: a place from the top, or a line in the middle. It waits until there is a size.
  const goalTop = () => goal.line ? Math.max(0, (goal.line - .5) * ROW - box.clientHeight / 2) : goal.top
  function draw(again) {
    const height = box.clientHeight
    if (!height) return
    if (!fitted) fit()
    if (goal) { box.scrollTop = goalTop(); goal = null }
    const count = starts.length, top = place = box.scrollTop, first = Math.min(count - 1, Math.floor(top / ROW)), last = Math.min(count, Math.ceil((top + height) / ROW))
    if (!again && first >= from && last <= to) return
    from = Math.max(0, first - OVER)
    to = Math.min(count, last + OVER)
    const size = String(count).length
    if (size !== digits) sheet.style.setProperty('--ui-code-digits', digits = size)
    let list = ''
    for (let i = from; i < to; i++) list += i + 1 + '\n'
    if (numbers.dataset.text !== list) numbers.dataset.text = list
    numbers.style.setProperty('--ui-editor-top', from * ROW + 'px')
    if (marked) sheet.style.setProperty('--ui-editor-mark', (marked - 1) * ROW + 'px')
    sheet.toggleAttribute('data-marked', !!marked)

    let drawn = colours.on && !composing && !odd
    for (let i = from; drawn && i < to; i++) if ((i + 1 < count ? starts[i + 1] : text.length) - starts[i] > LONG) drawn = false
    if (drawn) {
      colours.advance(to)
      for (const [i, row] of rows) if (i < from || i >= to) { row.remove(); rows.delete(i) }
      // Before the lines above are coloured, the first line in view starts as if it were the first of the file.
      let before
      const fresh = []
      for (let i = from; i < to; i++) {
        before = colours.before(i, before)
        const line = lineOf(i)
        let row = rows.get(i)
        if (!row) {
          row = newRow()
          row.style.transform = `translateY(${i * ROW}px)`
          rows.set(i, row)
          fresh.push(row)
        }
        if (row.line !== line || row.before !== before) fill(row, colours.colour(row.line = line, row.before = before).words)
        if (!colours.knows(i)) before = colours.colour(line, before).state
      }
      if (fresh.length) rowsBox.append(...fresh)
    }
    // The field hides its letters only once the drawn ones stand there.
    sheet.toggleAttribute('data-drawn', drawn)
  }

  function changed() {
    const next = field.value
    if (next === text) { draw(true); return false }
    const head = sameStart(text, next), tail = sameEnd(text, next, Math.min(text.length, next.length) - head)
    const oldEnd = text.length - tail, newEnd = next.length - tail, moved = newEnd - oldEnd, at = lineAt(head)
    const lines = starts.slice(0, at + 1)
    for (let i = next.indexOf('\n', head); i >= 0 && i < newEnd; i = next.indexOf('\n', i + 1)) lines.push(i + 1)
    let rest = at + 1
    while (rest < starts.length && starts[rest] <= oldEnd) rest++
    for (; rest < starts.length; rest++) lines.push(starts[rest] + moved)
    starts = lines
    text = next
    colours.keep(at)
    typed = true
    odd ||= ODD.test(next.slice(head, newEnd))
    marked = 0
    fit()
    draw(true)
    return true
  }

  function edited(undone) {
    if (!changed()) return
    if (!undone && back) back--
    // The engine scrolls to the caret after a key, but not after a command, and WebKit falls behind when keys come fast.
    const top = lineAt(field.selectionEnd) * ROW
    if (top < box.scrollTop) box.scrollTop = top
    else if (top + ROW > box.scrollTop + box.clientHeight) box.scrollTop = top + ROW - box.clientHeight
    self.props.onChange?.()
    setDirty()
  }

  /** A caret that moves back stays clear of the numbers. WebKit lets it go under them, because they lie over the text. */
  function clear() {
    const { selectionStart: at, selectionEnd, selectionDirection } = field
    if (!box.scrollLeft || field.getRootNode().activeElement !== field || at !== selectionEnd && selectionDirection !== 'backward') return
    const row = newRow()
    fill(row, [text.slice(starts[lineAt(at)], at)])
    sheet.append(row)
    const x = row.offsetWidth
    row.remove()
    if (x < box.scrollLeft) box.scrollLeft = x - 16
  }

  /**
   * Text from the keyboard code, as one undo step. Several lines go in as HTML: as text WebKit types them one by one,
   * with a layout for each. HTML that ends with a line end is not safe: WebKit then loses text around it.
   * HTML also drops a zero character, and a page that enforces Trusted Types refuses it.
   */
  function put(words) {
    const lines = words.includes('\n') && !words.endsWith('\n') && !words.includes('\0')
    const doc = field.ownerDocument
    if (lines) try { return void doc.execCommand('insertHTML', false, words.replace(/&/g, '&amp;').replace(/</g, '&lt;')) } catch {}
    doc.execCommand('insertText', false, words)
  }
  function indent(out) {
    const { selectionStart: a, selectionEnd: b } = field
    if (!out && lineAt(a) === lineAt(b)) return put(step)
    const first = lineAt(a)
    let last = b > a && starts[lineAt(b)] === b ? lineAt(b) - 1 : lineAt(b)
    // Empty lines stay empty.
    while (last > first && !lineOf(last)) last--
    const begin = starts[first], old = text.slice(begin, starts[last] + lineOf(last).length)
    const next = old.split('\n').map(line => out ? line.startsWith('\t') ? line.slice(1) : line.replace(/^ +/, some => some.slice(Math.min(some.length, step === '\t' ? 4 : step.length))) : line && step + line)
    const words = next.join('\n')
    if (words === old) return
    const moved = next[0].length - (old.indexOf('\n') < 0 ? old.length : old.indexOf('\n'))
    field.setSelectionRange(begin, begin + old.length)
    if (words) put(words)
    else field.ownerDocument.execCommand('delete')
    field.setSelectionRange(Math.max(begin, a + moved), Math.max(begin, b + words.length - old.length))
  }
  function key(event) {
    if (event.isComposing || event.keyCode === 229) return
    const { key } = event, held = event.metaKey || event.ctrlKey || event.altKey, left = leaving
    if (key !== 'Shift') leaving = key === 'Escape'
    if (self.props.readOnly || held) return
    if (key === 'Tab') {
      if (left) return
      event.preventDefault()
      indent(event.shiftKey)
    } else if (key === 'Enter' && !event.shiftKey) {
      // A new line starts where the text of this one starts.
      const at = field.selectionStart, space = /^[ \t]*/.exec(text.slice(starts[lineAt(at)], at))[0]
      if (!space) return
      event.preventDefault()
      put('\n' + space)
      box.scrollLeft = 0
    }
  }

  // Offsets of the host count the line ends as the file has them.
  const outside = at => end.length > 1 ? at + lineAt(at) : at
  const inside = at => {
    if (end.length < 2) return at
    let low = 0, top = starts.length
    while (top - low > 1) { const mid = low + top >> 1; starts[mid] + mid <= at ? low = mid : top = mid }
    return Math.min(at - low, low + 1 < starts.length ? starts[low + 1] - 1 : text.length)
  }

  const memo = (part, values, build) => {
    const old = seen[part]
    if (old && old.values.every((value, i) => value === values[i])) return old.made
    return (seen[part] = { values, made: build() }).made
  }
  return {
    // React sets the first text again whenever it is handed a new description of the field.
    field: (h, p, hint) => memo(0, [h, p.label, !!p.readOnly, hint], () => {
      const props = {
        className: 'ui-editor-field', 'aria-label': p.label, 'aria-describedby': hint, readOnly: !!p.readOnly, tabIndex: 0,
        wrap: 'off', spellCheck: 'false', autoCapitalize: 'off', autoCorrect: 'off', autoComplete: 'off', dir: 'ltr',
      }
      return self.dom ? h('textarea', props, seed) : h('textarea', { ...props, defaultValue: seed })
    }),
    attach(root) {
      box = root.firstElementChild
      sheet = box.firstElementChild;
      [numbers, field, rowsBox] = sheet.children
      const stop = new AbortController, on = (el, type, run, more) => el.addEventListener(type, run, { signal: stop.signal, ...more })
      on(box, 'scroll', () => draw(), { passive: true })
      on(field, 'scroll', fit)
      // A press shows no ring: a text field alone always counts as reached by the keyboard.
      on(field, 'pointerdown', () => root.toggleAttribute('data-pressed', true))
      on(field, 'keydown', event => { root.removeAttribute('data-pressed'); key(event) })
      on(field, 'blur', () => { leaving = false; root.removeAttribute('data-pressed') })
      on(field, 'compositionstart', () => { composing = true; draw(true) })
      on(field, 'compositionend', () => { composing = false; edited(); draw(true) })
      // The history is the one of the system. Past the limit a step is refused: WebKit then drops it.
      on(field, 'beforeinput', event => { if (event.inputType === 'historyUndo') back < self.props.undoLimit ? back++ : event.preventDefault() })
      on(field, 'input', event => edited(event.inputType === 'historyUndo'))
      // The longest line may have become shorter: the room for it is given back when the field is left.
      on(field, 'change', () => {
        if (!sheet.style.inlineSize) return
        const left = box.scrollLeft
        sheet.style.inlineSize = ''
        fit()
        box.scrollLeft = left
      })
      on(field.ownerDocument, 'selectionchange', clear)
      const size = new ResizeObserver(() => { fitted = false; draw(true) })
      size.observe(box)
      return () => { stop.abort(); size.disconnect(); colours.stop() }
    },
    commit() {
      const p = self.props
      if (p.documentId !== doc) {
        doc = p.documentId
        open(p.defaultValue)
        field.setSelectionRange(0, 0)
        box.scrollLeft = 0
        goal = { top: 0 }
      }
      if (colours.use(p.highlight, p.language, p.documentId)) forget()
      draw(true)
    },
    handle: {
      getValue() {
        self.flush()
        return text === clean ? raw : end === '\n' ? text : text.replaceAll('\n', end)
      },
      setValue(value) {
        self.flush()
        open(value)
        draw(true)
      },
      markSaved() {
        self.flush()
        saved = text
        setDirty()
      },
      revealLine(line) {
        self.flush()
        if (!Number.isInteger(line) || line < 1 || line > starts.length) return false
        marked = line
        field.setSelectionRange(starts[line - 1], starts[line - 1])
        box.scrollLeft = 0
        goal = { line }
        draw(true)
        return true
      },
      getPosition() {
        self.flush()
        return { start: outside(field.selectionStart), end: outside(field.selectionEnd), top: goal ? goalTop() : box.clientHeight ? box.scrollTop : place }
      },
      setPosition({ start, end, top }) {
        self.flush()
        field.setSelectionRange(inside(start), inside(end))
        goal = { top }
        draw(true)
      },
      focus(options) {
        self.flush()
        // The browser would scroll to the caret. The host decided what is in view.
        const { scrollTop, scrollLeft } = box
        field.focus(options)
        box.scrollTop = scrollTop
        box.scrollLeft = scrollLeft
      },
    },
  }
}

function view(p, h, self) {
  const hint = p.readOnly ? undefined : self.id + '-hint'
  return h('div', { ref: self.root, id: p.id, 'data-language': languageName(languageOf(p.language, p.documentId)), className: p.className ? 'ui-code-editor ' + p.className : 'ui-code-editor', 'data-readonly': p.readOnly ? '' : undefined },
    h('div', { className: 'ui-editor-box', dir: 'ltr' },
      h('div', { className: 'ui-editor-sheet' },
        h('div', { className: 'ui-editor-numbers', 'aria-hidden': 'true' }),
        self.e.field(h, p, hint),
        h('div', { className: 'ui-editor-rows', 'aria-hidden': 'true' }))),
    hint ? h('span', { id: hint, hidden: true }, p.labels.exitHint) : null)
}

/** The one definition. react-shell.js turns it into the React component. */
export const definition = { view, make }
export const codeEditor = /* @__PURE__ */ dom(definition)
