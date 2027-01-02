import type { Control, DomContent, IconName, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'
import type { LogBlockOptions } from './log-block.js'
import type { ProgressOptions } from './progress.js'

/**
 * error: something failed and needs the user (stop sign). warning: it works, but not fully (triangle).
 * question: it waits for an answer. running: work is going on. paused: it waits and goes on by itself or
 * when asked (two bars). stopped: stopped by the user or by a limit, nothing is wrong (square). unknown:
 * the state is not known now, such as an old reading (clock). off: not started or not connected (broken
 * link). done: finished well. info: neutral.
 */
export type StatusBlockTone = 'error' | 'warning' | 'question' | 'running' | 'paused' | 'stopped' | 'unknown' | 'off' | 'done' | 'info'

export interface StatusBlockOptions<Content> extends RootOptions {
  /** Chooses the mark, its colour and how it is announced. @default 'error' */
  tone?: StatusBlockTone
  /** Another mark than the one of the tone, in the colour of the tone: 'download' for a download that runs. */
  glyph?: IconName
  /** The headline: what the state is, in a few words. */
  title: string
  /** Heading level of the headline, 2 to 6. Compact blocks have no heading. @default 2 */
  level?: 2 | 3 | 4 | 5 | 6
  /** Line one: what happened. */
  what?: Content
  /** Line two: what is still fine. */
  safe?: Content
  /** Line three: what to do, or what happens next. */
  next?: Content
  /** A free place between the text and the buttons, as wide as the text: a step list, a field, checks. */
  content?: Content
  /** Progress of the job the block is about, with its Stop. Under the text, above the buttons. */
  progress?: ProgressOptions
  /** Buttons under the text. They wrap when there is no room. */
  actions?: readonly ActionButton[]
  onAction?: (id: string, typed?: TypedAction) => void
  /** A log, closed, under the buttons. Not shown in a compact block. */
  log?: LogBlockOptions
  /**
   * One row, for use inside a list or above a message field: mark, headline with `what` beside it, small
   * buttons at the end. They go under the text when there is no room. @default false
   */
  compact?: boolean
  /** False leaves out the sign at the start, a glyph or the turning mark, for a host that shows one beside the block. The tone keeps its role and words. @default true */
  showMark?: boolean
  /**
   * A compact block as one line at the edge of a pane: 'above' stands over the pane with a rule under it,
   * 'below' under it with a rule over it. true is 'above'. The headline is the whole sentence, in plain
   * weight, and the buttons stand at the end of the line. @default false
   */
  strip?: boolean | 'above' | 'below'
}

export interface StatusBlockHandle {
  /** Moves focus to the headline, for a page that opens on this block or a job that has just failed. */
  focus(options?: FocusOptions): void
  /** Adds lines to the log of the block, as append does on a log block. Without `log` it does nothing. */
  appendLog(...lines: string[]): void
}

/**
 * Says what state something is in and what can be done: a failure, a warning, a question, a running job
 * or a job that was stopped. Mark, headline, up to three lines, a free place, progress, buttons, a closed log.
 *
 * Speech: the headline and `what` are one live region, an alert for the tone 'error' and a status for the
 * others. So a new state is read once, with its headline. Progress, steps, the other lines, the buttons
 * and the log change in place and are not read again.
 * Focus: the headline can take focus (tabindex -1) and `focus()` puts it there. The block never moves
 * focus by itself. An update keeps the focus where it is, on Stop too when it turns into 'Stopping…'.
 * The mark has its own shape for each tone, so the state never depends on colour.
 */
export function statusBlock(options: StatusBlockOptions<DomContent>): Control<StatusBlockOptions<DomContent>, StatusBlockHandle>
