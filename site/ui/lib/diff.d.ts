import type { ColoredLine } from './code-editor.js'
import type { Action, ChangeHandler, Control, IconName, RootOptions } from './shell-types.js'

export interface DiffLine {
  kind: 'context' | 'added' | 'removed'
  text: string
}

export interface DiffHunk {
  /** First line number of the hunk in the old and in the new file. */
  oldStart: number
  newStart: number
  lines: readonly DiffLine[]
}

/** One changed file. The host computes the diff: parsed hunks, not patch text. */
export interface DiffFile {
  id: string
  path: string
  /** @default a coloured mark for the end of the name, or 'image' for a picture */
  glyph?: IconName
  /** @default 'modified' */
  change?: 'added' | 'deleted' | 'modified'
  /** Language ID for colouring, passed to `highlight`. */
  language?: string
  /** Lines added and removed, for the header. From the host, so a file needs no lines to show them. */
  added: number
  removed: number
  /**
   * `true`: not loaded yet. The diff asks for the hunks through onLoad when the file is first expanded and
   * comes into view, and keeps them while the file has the same ID and the same totals.
   */
  hunks: readonly DiffHunk[] | true
  /** A picture shown in place of lines, for a file without text. `label` is its text alternative. */
  image?: { src: string, label: string }
  /**
   * Why the file is not read by default: a tool wrote it, it is too large, a picture was replaced. The file then starts
   * folded, unless defaultExpanded names it, and the reason stands under its header while it is folded.
   */
  folded?: DiffFolded
  /**
   * Number of lines of the new file. With onLoadLines the unchanged lines before the first hunk and after the last one can be
   * shown too. Without it, only those between two hunks.
   */
  lineCount?: number
}

export interface DiffFolded {
  /** For example 'Written by npm, not by hand'. */
  reason: string
  /** Text of the button that unfolds the file, for example 'Show 4,321 lines'. Omit it where there is nothing to show: the file then has no fold. */
  show?: string
  /** @default 'info' */
  glyph?: IconName
}

/** Unchanged lines, by their numbers in the new file, the last one included. */
export interface DiffRange {
  from: number
  to: number
  /** Number of the first one in the old file. */
  oldFrom: number
}

export type DiffView = 'unified' | 'split'

/** A button in the header of each file. */
export interface DiffAction extends Action {
  /** It opens a menu of the host. The third argument of onAction is the button to place it at. */
  menu?: boolean
}

/** The text a diff needs wherever it is shown. The thread asks for the same. */
export interface DiffTextLabels {
  /** Spoken form of a file's totals, for example '12 lines added, 3 removed'. */
  totals: (added: number, removed: number) => string
  /** Spoken at the start of an added and of a removed line. */
  added: string
  removed: string
  /** Shown beside the path of a new and of a deleted file. */
  newFile: string
  deletedFile: string
}

export interface DiffLabels extends DiffTextLabels {
  /** Name of the view switch and of its two choices. Needed with onViewChange. */
  view?: string
  unified?: string
  split?: string
  /** Button on a file, or on unchanged lines, that failed to load. Needed with onLoad and onLoadLines. */
  retry?: string
  /** Text of the row that stands for unchanged lines, for example '1,184 unchanged lines'. Needed with onLoadLines. */
  hidden?: (count: number) => string
  /**
   * Name of the switch in the header of a file that shows the whole file: 'Whole file'. With it, onLoadLines and `hidden`, a file
   * whose lineCount is known has the switch. `wholeOn` and `wholeOff` are its tooltips: 'Show the whole file', 'Show only the changes'.
   */
  whole?: string
  wholeOn?: string
  wholeOff?: string
  /**
   * Text of the place among the changes of a file, for example 'Change 2 of 3'. With it, a file with two changes or more has
   * the text and two buttons in its header, which go to the change before and after. A narrow header leaves out the text.
   * Lines without an unchanged one between them are one change.
   */
  change?: (at: number, of: number) => string
  /** Names of the two buttons. Needed with change. */
  previousChange?: string
  nextChange?: string
  /** Writes the totals in the header, for example with separators. @default the digits */
  number?: (count: number) => string
}

export interface DiffOptions extends RootOptions {
  /** Accessible name of the diff. */
  label: string
  files: readonly DiffFile[]
  /** One column, or old and new side by side. Changing it keeps the first line in view in place. */
  view: DiffView
  labels: DiffLabels
  /** Buttons in the header of each file, for example to open it or for its menu. The diff only reports the press. */
  actions?: readonly DiffAction[]
  onAction?: (file: string, action: string, button: HTMLButtonElement) => void
  /** Omit to hide the view switch, for example when the host's bar has one. */
  onViewChange?: ChangeHandler<DiffView>
  /** IDs of the files whose lines are shown at mount. The user folds and unfolds freely after that. @default all files */
  defaultExpanded?: readonly string[]
  /**
   * Loads the hunks of a file whose `hunks` is true. The file shows as loading until the promise
   * settles. A rejection shows its message and Retry. The signal aborts when the file is folded or
   * removed, and the result of an aborted call is ignored.
   */
  onLoad?: (file: string, signal: AbortSignal) => Promise<readonly DiffHunk[]>
  /**
   * Loads the text of unchanged lines that the hunks leave out. With it and labels.hidden, a row that says how many there
   * are stands in their place, and a press on it loads them. An answer with fewer lines than asked for leaves a row for the
   * rest, an empty one takes the row away. A rejection shows its message and Retry. The lines are kept as those of onLoad are.
   */
  onLoadLines?: (file: string, range: DiffRange, signal: AbortSignal) => Promise<readonly string[]>
  /**
   * true: every file shows all of its lines, the unchanged ones loaded through onLoadLines at once, with the changes marked; no row
   * of unchanged lines is left. false: only the changes, as without it. A reader can set one file differently with the switch of
   * labels.whole; turning it off hides the lines again without forgetting them. @default false
   */
  whole?: boolean
  /** The reader turned the whole file on or off for one file. */
  onWholeChange?: (file: string, whole: boolean) => void
  /**
   * Colours one line, as in the code editor: `state` is what the line before it on the same side returned, undefined at the start of
   * each hunk. Give the same function each time. Lines of more than 5,000 characters are not passed. Without it recognised languages use the built-in colours.
   */
  highlight?: (line: string, language: string | undefined, state: unknown) => ColoredLine
  /**
   * 'name' shows the name of a file, with its folder beside it where two files have the same name. 'full' shows the path: where
   * it is too long its start is cut, and the name stays whole as long as there is room for it.
   * @default 'name'
   */
  paths?: 'name' | 'full'
}

export interface DiffHandle {
  /**
   * Reveal a loaded, expanded line on the new side (one-based) with the smallest scroll.
   * Returns false for a missing line or while following is paused by a manual scroll or jump.
   * Pass resume only on an explicit request to follow again. Never changes focus or requests data.
   */
  revealLine(fileId: string, line: number, options?: { resume?: boolean }): boolean
}

/**
 * All files share one virtual list, and only the lines in view are in the DOM, so the diff needs a height
 * from its container. File headers are buttons with aria-expanded, and the header of the file in view stays
 * at the top. The one column scrolls sideways, the two columns wrap their lines. A file name that occurs
 * twice has its folder beside it. Styles: diff.css, diff-lines.css and virtual-list.css.
 */
export function diff(options: DiffOptions): Control<DiffOptions, DiffHandle>
/** The rows of the side-by-side view: old and new line, one of them missing where only one side changed, and null between two hunks. */
export function diffPairs(hunks: readonly DiffHunk[]): (readonly [(DiffLine & { number: number }) | undefined, (DiffLine & { number: number }) | undefined] | null)[]
