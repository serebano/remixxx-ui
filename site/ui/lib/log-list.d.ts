import type { Control, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

export interface LogLine {
  /** Stays with the line. */
  id: string
  /** As it is shown: '14:25:09', or the number of the line in a log without times. */
  time: string
  /**
   * 'fault' and 'error' have the stop sign, and a fault has its text in the colour of danger too; 'warn' has the
   * triangle, 'notice' the circled i. 'info' and nothing have no sign. Every level with a sign is said in words.
   */
  level?: 'fault' | 'error' | 'warn' | 'notice' | 'info'
  /** Which part wrote it. Left out of the row where the list is narrower than 420 px. */
  part?: string
  /** One line, cut with an ellipsis where it is longer than the row; with `wrap` it is shown whole, line breaks included. */
  text: string
  /** At the end of the row: '28 times, last at 14:32', '+ 3 lines'. Left out where the list is narrow. */
  note?: string
}

/** One error of the block in front of the lines. */
export interface LogError {
  /** Stays with the error. */
  id: string
  /** What went wrong. It wraps and is never cut. */
  text: string
  /** Which part wrote it: 'Page', 'Server'. */
  part?: string
  /** After the part: when and where, '14:31:07 · src/Menu.svelte:14', or 'last at 14:32:10'. */
  note?: string
  /** How often it came. From 2 on the row says '14 times'; the host keeps one row for an error that repeats. */
  count?: number
}

/** The one button of every error. Its accessible name is the label and the text of its error. */
export interface LogErrorAction {
  /** 'Ask to fix'. */
  label: string
  /** The name of the typed action, as 'context.attach'. Its args are `args` and { error }, the ID of the error. */
  action?: TypedAction['action']
  args?: TypedAction['args']
  glyph?: ActionButton['glyph']
  /** @default 'outline' */
  tone?: ActionButton['tone']
  /** Locked for every error, for example while nothing can take it. @default false */
  disabled?: boolean
}

export interface LogListOptions extends RootOptions {
  /** Accessible name of the lines, for example 'Lines of the log, oldest first'. */
  label: string
  /** Oldest first. A new array replaces what is shown: add new lines at the end, drop old ones at the start. */
  lines: readonly LogLine[]
  /** The log grows: the foot says Live or Paused, has Pause or Continue, and new lines are counted. @default false */
  live?: boolean
  /**
   * Long lines wrap and their rows grow, so that nothing is cut; without it a line is one row and ends in an ellipsis.
   * The host owns it: a toggle button of its bar ('Wrap lines', `pressed`) sets it. @default false
   */
  wrap?: boolean
  /** Present: the host owns whether it is paused, and changes it in onPausedChange. */
  paused?: boolean
  onPausedChange?: (paused: boolean) => void
  /** The typed action of Pause and Continue, as 'logs.follow'. Its args are { on }, true for Continue. */
  followAction?: string
  /** The chosen line. */
  selected?: string
  /** Present: the rows can be chosen by a press or Enter, and the arrows move between them. */
  onSelect?: (id: string) => void
  /**
   * Errors in front: a block above the lines, in the order given (newest first). It stays in view while the
   * lines scroll, and when the host passes fewer `lines` for a filter. Empty or left out: no block.
   */
  errors?: readonly LogError[]
  /** One button at the end of every error. */
  errorAction?: LogErrorAction
  /** The button of an error was pressed. `typed` is there with `errorAction.action`. */
  onErrorAction?: (id: string, typed?: TypedAction) => void
  /** Text of the foot, after Live or Paused: '1,204 lines today · 40 web requests hidden'. */
  foot?: string
  /** Buttons of the foot, after Pause. The id 'follow' is taken in a live log. */
  actions?: readonly ActionButton[]
  onAction?: (id: string, typed?: TypedAction) => void
  labels?: Partial<Pick<Labels, 'live' | 'paused' | 'pause' | 'resume' | 'newLines' | 'logError' | 'logWarning' | 'logErrors' | 'logTimes'>>
}

export interface LogListHandle {
  /** Goes to the newest line and follows again, as a press on 'n new lines'. */
  toLatest(): void
}

/**
 * A log of any length as a page shows it: time, level, part and text, one line each, only the lines in view
 * in the document.
 *
 * Following: a live log stays at its newest line. Pause, or scrolling up, stops that; the lines that arrive
 * are counted on a button over the list, 'n new lines', which goes to the end and follows again. Old lines
 * that the host drops while someone reads do not move what is read.
 * Keys: with onSelect the list is one Tab stop, and the arrows, Home, End and the Page keys move between rows.
 * The level is in the name of the row, so it never depends on colour. The lines are not a live region.
 * Errors in front: `errors` is a block of its own above the lines, named by its title ('2 errors'). It takes at
 * most 45% of the height, or all of it while there are no `lines`, and scrolls by itself; without buttons it is a Tab stop, so that the keys scroll it.
 * When an error leaves with the focus on its button, the focus moves to the next one, or to the lines.
 * It is not a live region: the host says a new error where it counts them.
 * Size: the host sets the height, or --ui-log-list-height; 320 px else. On a server the lines are empty.
 */
export function logList(options: LogListOptions): Control<LogListOptions, LogListHandle>
