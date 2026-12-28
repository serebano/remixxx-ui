// The lines of a unified diff, for the thread and for the diff component. diffRows turns hunks into rows,
// diffLine draws one row through the h of core.js or React.createElement. Styles are in diff-lines.css.

import { LONG, codeWords } from './colour-lines.js'

/** Lines of one hunk that are coloured. The rest of a longer one has one colour. */
const MANY = 5000

/** Row height in CSS pixels, for a virtual list. The same number is --ui-diff-row in diff-lines.css. */
export const DIFF_ROW = 21.6

/** The hunk with the words of the host's `highlight` on its lines. The old and the new side are each read in their own order. */
export function colourHunk(hunk, highlight, language) {
  let old, now
  return { ...hunk, lines: hunk.lines.map((line, i) => {
    if (i >= MANY || !line.text || line.text.length > LONG) return line
    const removed = line.kind === 'removed', { words, state } = highlight(line.text, language, removed ? old : now)
    if (removed) old = state
    else { now = state; if (line.kind === 'context') old = state }
    return { ...line, words }
  }) }
}

/** One row per line, with the number it shows, and a row of the kind 'gap' between two hunks. */
export function diffRows(hunks) {
  const rows = []
  for (const hunk of hunks) {
    let before = hunk.oldStart, after = hunk.newStart
    if (rows.length) rows.push({ kind: 'gap', number: 0, text: '' })
    for (const line of hunk.lines) rows.push({ kind: line.kind, number: line.kind === 'removed' ? before++ : (line.kind === 'context' && before++, after++), text: line.text, words: line.words })
  }
  return rows
}

/** One row. `labels` are DiffTextLabels: their words for an added and a removed line are spoken before the text. */
export function diffLine(row, h, labels, key) {
  const said = row.kind === 'added' ? labels.added : row.kind === 'removed' ? labels.removed : ''
  return h('div', { key, className: 'ui-diff-line', 'data-kind': row.kind },
    row.kind !== 'gap' && h('span', { className: 'ui-diff-number', 'aria-hidden': 'true' }, String(row.number)),
    row.kind !== 'gap' && h('span', { className: row.words?.length ? 'ui-diff-text ui-words' : 'ui-diff-text' }, said && h('span', { className: 'ui-diff-said' }, said + ' '),
      row.words?.length ? codeWords(row.words, h) : row.text || ' '))
}
