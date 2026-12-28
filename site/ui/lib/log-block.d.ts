import type { Control, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

export interface LogBlockOptions extends RootOptions {
  /**
   * The lines so far. A new array replaces what is shown. Lines that arrive while a job runs go through
   * `append`, which costs only the new lines.
   */
  lines: readonly string[]
  /**
   * Which log this is: 'engine', 'stores'. It is set as data-source on the block and passed to onAction
   * and onCopy, so the host, and Chat, can say which log is meant. It is not shown.
   */
  source?: string
  /** Present: the host owns whether the block is open, and changes it in onOpenChange. Omitted: the block keeps it itself. */
  open?: boolean
  /** Open at first, for a block that keeps the state itself. @default false */
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Actions of the host after 'Copy log', for example Show in Finder. */
  actions?: readonly ActionButton[]
  onAction?: (id: string, source: string | undefined, typed?: TypedAction) => void
  /**
   * Copies for the host, for example through its own clipboard command. Omitted: the block writes the
   * text to navigator.clipboard. A rejected promise shows labels.failed.
   */
  onCopy?: (text: string, source: string | undefined) => void | Promise<void>
  /** A field above the lines that keeps only the lines containing the typed text, any case. @default false */
  search?: boolean
  /** Oldest lines are dropped beyond this number. @default 5000 */
  maxLines?: number
  labels?: Partial<Pick<Labels, 'logLines' | 'copyLog' | 'copied' | 'searchLog' | 'failed'>>
}

export interface LogBlockHandle {
  /** Adds lines at the end. Many calls in one frame give one change on screen. A reader at the end stays at the end. */
  append(...lines: string[]): void
}

/**
 * A log that is closed until someone wants it: one line 'Log · 42 lines' (labels.logLines). Open, it shows
 * 'Copy log', the host's actions and the lines in the code font. Long lines wrap and no line is cut.
 *
 * Keys: the closed line is a button with aria-expanded. The lines are one Tab stop that scrolls with the
 * arrow keys. 'Copy log' copies all lines, also those the search hides, and says labels.copied.
 * Size: up to 200 lines are drawn as they are. A longer log is drawn by the virtual list, whose code is
 * loaded when the block is first opened with that many lines, never before. Until it has arrived the last
 * 200 lines are shown. Appending to a closed block only changes the number.
 * The lines are not a live region: a running job would read every line aloud.
 */
export function logBlock(options: LogBlockOptions): Control<LogBlockOptions, LogBlockHandle>
