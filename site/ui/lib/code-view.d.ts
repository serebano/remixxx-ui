import type { ColoredLine } from './code-editor.js'
import type { Control, RootOptions } from './shell-types.js'

export interface CodeViewOptions extends RootOptions {
  /** Accessible name, for example the file name. */
  label: string
  text: string
  /**
   * ID of the document, for example its path. With another ID the view starts at the top. With the same ID a
   * changed `text` keeps the scroll position, for example after the file changed on disk.
   */
  documentId?: string
  /** Number of the first line, for a part of a file. @default 1 */
  firstLine?: number
  /** Long lines continue on the next row. Without it the view scrolls sideways. @default true */
  wrap?: boolean
  /**
   * Called when the reader moves vertically, including by dragging the scrollbar. Pause sending
   * automatic revealLine calls here. Reveals, reflow and document resets do not call it.
   */
  onManualScroll?: () => void
  /** Language ID for colouring, for example 'rust' or 'ts'. Passed to `highlight`. */
  language?: string
  /**
   * Colours one line, as in the code editor: `state` is what the line before it returned, undefined for the first line. It is called
   * in time slices and only down to the lines in view, so give the same function each time. A line of more than 5,000 characters is
   * not passed. Without it recognised languages use the built-in colours.
   */
  highlight?: (line: string, language: string | undefined, state: unknown) => ColoredLine
}

export interface CodeViewHandle {
  /** Scrolls the line with this number to the middle and marks it. false when there is no such line. */
  revealLine(line: number): boolean
}

/**
 * A text file with its line numbers, to read, select and copy. Only the lines in view are in the DOM, so
 * the view needs a height from its container. It does not edit: see code-editor.d.ts.
 * Numbers are not selected and not spoken. Styles: code-view.css and virtual-list.css.
 */
export function codeView(options: CodeViewOptions): Control<CodeViewOptions, CodeViewHandle>
