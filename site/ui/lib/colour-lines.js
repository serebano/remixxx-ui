import { languageOf, languageName, infer, sourceLine } from './source.js'
// The colours of a text line by line: internal to code-editor.js, code-view.js and diff-lines.js. The host's `highlight` colours one line and says
// what the next one has to know, so the lines are taken in order, a slice of time at once, and only as far down as somebody looks.

/** Characters: a longer line is not coloured. */
export const LONG = 5000
/** Milliseconds of colouring before the browser gets its turn. */
const SLICE = 6

/** The pieces of a coloured line as elements. The parent has the class ui-words, whose rules are in ui.css. */
export const codeWords = (words, h) => words.map((word, at) => typeof word === 'string' ? word : h('span', { key: at, 'data-code': word.kind }, word.text))

/** `lineOf(i)` gives a line. `again` is called when a slice is done and more lines are known. */
export function lineColours(lineOf, again) {
  // `after[i]`: what the highlighter knew at the end of line i. It is as long as the lines coloured in order.
  let after = [], by, language, later = 0
  return {
    /** Takes the host's function and language. true when one of them is another one: every colour is old then. */
    use(highlight, id, file) {
      if (!highlight) {
        id = languageOf(id, file)
        if (id) highlight = sourceLine
      }
      if (highlight === by && id === language) return false
      by = highlight
      language = id
      after = []
      return true
    },
    get on() { return !!by },
    get waiting() { return !!later },
    /** The first `n` lines are as they were, those after them are not. */
    keep(n) { after.length = Math.min(after.length, n) },
    /** Colours in order up to this line, for as long as a slice lasts. */
    advance(upTo) {
      const until = performance.now() + SLICE
      while (after.length < upTo) {
        const i = after.length, line = lineOf(i), before = i ? after[i - 1] : undefined
        after.push(line.length > LONG ? before : by(line, language, before).state)
        if (performance.now() > until) break
      }
      if (after.length < upTo && !later) later = setTimeout(() => { later = 0; again() })
    },
    /** What line i has to know. Before the lines above it are coloured it is `guess`. */
    before: (i, guess) => i && i <= after.length ? after[i - 1] : guess,
    /** Whether the state at the end of line i is known. */
    knows: i => i < after.length,
    /** The line as the host colours it: { words, state }. */
    colour: (line, before) => by(line, language, before),
    stop() { clearTimeout(later); later = 0 },
  }
}

// A file or snippet in the shared DOM/React markup. Preserve the original line endings,
// including the first or last empty line, without adding visible text to a copy.
export function sourceWords(text, id, h) {
  if (!id || text.length > 50000) return text
  let state, key = 0
  const nodes = []
  for (const [i, line] of text.split('\n').entries()) {
    if (i) nodes.push('\n')
    const item = sourceLine(line, id, state)
    state = item.state
    for (const word of item.words) nodes.push(typeof word === 'string' ? word
      : h('span', { key: key++, 'data-code': word.kind }, word.text))
  }
  return nodes
}

export function inlineCode(text, h) {
  const id = infer(text)
  return id ? h('code', { className: 'ui-words', 'data-language': languageName(id) }, sourceWords(text, id, h))
    : h('code', null, text)
}
