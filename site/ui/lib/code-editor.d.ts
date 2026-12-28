import type { ChangeHandler, Control, RootOptions } from './shell-types.js'
import type { CodeWord } from './thread.js'

/** Plain data the host can save and give back. Offsets count UTF-16 units from the start of the text. */
export interface EditorPosition {
  /** Start and end of the selection. Equal for a caret. */
  start: number
  end: number
  /** Scroll position from the top, in CSS pixels. */
  top: number
}

export interface CodeEditorLabels {
  /** Tells how to leave the editor with the keyboard, for example 'Press Escape, then Tab, to leave the editor'. */
  exitHint: string
}

/** One coloured line. */
export interface ColoredLine {
  /** The pieces of the line in order, and nothing left out: the same words as `highlight` of the thread. */
  words: readonly (string | CodeWord)[]
  /**
   * What the next line has to know, for example that a comment is still open. Compared with Object.is, so
   * give a string or a number and no new object each time. Omit it when a line stands for itself.
   */
  state?: unknown
}

export interface CodeEditorOptions extends RootOptions {
  /** Accessible name of the editor, for example the file name. */
  label: string
  /**
   * ID of the open document, for example its path and revision. A new ID replaces the text with
   * `defaultValue`, starts a new undo history and counts as saved. With the same ID a changed
   * `defaultValue` is ignored.
   */
  documentId: string
  /** The text of the document when it opens. The editor then owns the text and its undo history. */
  defaultValue: string
  /** Language ID for colouring, for example 'rust' or 'ts'. Passed to `highlight`. Use "text" for plain text. */
  language?: string
  /**
   * Colours one line. `state` is what the line before it returned, undefined for the first line. It is called in
   * time slices and only down to the lines in view, so give the same function each time. A line of more than 5,000
   * characters is not passed. Without it recognised languages use the built-in colours.
   */
  highlight?: (line: string, language: string | undefined, state: unknown) => ColoredLine
  /** No input and no caret. The text can still be selected and copied. @default false */
  readOnly?: boolean
  /**
   * Undo steps a person can go back in a document. The host's setting. The steps are those of the system, so a word
   * typed in one go is one step, and each of its keys counts against the limit: the limit is never exceeded.
   */
  undoLimit: number
  labels: CodeEditorLabels
  /**
   * The text changed. The text is not passed, because building it on every key is slow in a large file.
   * Read it with getValue when it is needed, for example when saving.
   */
  onChange?: () => void
  /** The text started or stopped being different from the saved text. Not called for every key. */
  onDirtyChange?: ChangeHandler<boolean>
}

export interface CodeEditorHandle {
  /** The text, with the line ends the file came with. In a file with mixed line ends the usual ones win once it is changed. */
  getValue(): string
  /** Replaces the text of the same document and clears its undo history, for example after the file changed on disk. It counts as saved and the view stays where it is. No onChange. */
  setValue(value: string): void
  /** The text as it is now is the saved text. */
  markSaved(): void
  /** Scrolls the line, counted from 1, to the middle, puts the caret at its start and marks it until the text changes. false when there is no such line. */
  revealLine(line: number): boolean
  /** While the editor is hidden, `top` is the last one it had. In a file with mixed line ends every end counts as one. */
  getPosition(): EditorPosition
  setPosition(position: EditorPosition): void
  focus(options?: FocusOptions): void
}

/**
 * Edits a text file with its line numbers. Long lines do not wrap: the editor scrolls sideways. It needs a height
 * from its container.
 * Keyboard: Tab indents, Shift+Tab takes a step back, and a new line starts where the one before it starts. The step
 * is the one the file uses, a tab where it has none. Escape followed by Tab moves focus on, and labels.exitHint,
 * linked with aria-describedby, says so.
 * The text is one native text field, so input methods, undo, selection, find and spoken text are those of the
 * system. Only the numbers and colours of the lines in view are drawn, and colouring runs in time slices.
 * A text with U+2028 or U+2029 has one colour. Newer versions of WebKit break the line there, so the numbers after it
 * are too high there.
 * Styles: code-editor.css.
 */
export function codeEditor(options: CodeEditorOptions): Control<CodeEditorOptions, CodeEditorHandle>
