import type { H } from './core.js'
import type { ColoredLine } from './code-editor.js'
import type { DiffHunk, DiffTextLabels } from './diff.js'
import type { CodeWord } from './thread.js'

/** One row of a unified diff. 'gap' stands between two hunks. `number` is the old line number of a removed line, else the new one. */
export interface DiffRow {
  kind: 'context' | 'added' | 'removed' | 'gap'
  number: number
  text: string
  /** The text in coloured pieces: see colourHunk. */
  words?: readonly (string | CodeWord)[]
}

/** Height of a row in CSS pixels, for a virtual list. diff-lines.css has the same number as --ui-diff-row. */
export const DIFF_ROW: number
/** The hunk with coloured lines, for diffRows and diffPairs. `highlight` is that of the code editor. Every hunk starts without a state; the first 5,000 lines are coloured. */
export function colourHunk(hunk: DiffHunk, highlight: (line: string, language: string | undefined, state: unknown) => ColoredLine, language?: string): DiffHunk
export function diffRows(hunks: readonly DiffHunk[]): DiffRow[]
/** The markup of one row. Long lines scroll sideways; with `data-wrap` on the element that holds the rows they wrap. The words for an added and a removed line are spoken before its text. */
export function diffLine<Out>(row: DiffRow, h: H<Out>, labels: DiffTextLabels, key?: string | number): Out
