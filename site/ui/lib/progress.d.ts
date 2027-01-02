import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

export interface ProgressOptions extends RootOptions {
  /** What is running, in the label font: 'Engine, part 2 of 4'. It names the progress bar. */
  label: string
  /**
   * Percent from 0 to 100. Omitted: worked out from `done` and `total` when both are given.
   * null, or nothing to work it out from: the length is unknown. No bar is drawn then: the waiting mark of the
   * library stands in its place, as everywhere something waits without a measure.
   */
  value?: number | null
  /**
   * How much is done and how much there is, in `unit`: 58, 99, 'MB' reads '58 of 99 MB' (labels.progressOf).
   * Without `total` the line says how much is done so far: '212 pages' (labels.progressSoFar).
   */
  done?: number
  total?: number
  unit?: string
  /**
   * Seconds left, as the host estimates them. Shown rounded: 'about 40 seconds left' (labels.timeLeft).
   * null: not known yet, and the line says so (labels.timeUnknown). Omitted: the line says nothing about time.
   */
  secondsLeft?: number | null
  /** Free text in place of the amounts, or after them: 'Garden notes · post 8 of 20'. */
  detail?: string
  /** Present: a Stop button stands at the end of the row. The host stops the work and then removes the progress. */
  onStop?: (typed?: TypedAction) => void
  /**
   * The typed action Stop runs, as { action: 'jobs.stop', args: { job } }: set as data-action and data-args
   * and handed to onStop. Without it data-action is 'stop'.
   */
  stopAction?: TypedAction
  /**
   * The host is stopping the work. Stop reads labels.stopping, is locked and keeps its focus, and the
   * change is announced once. @default false
   */
  stopping?: boolean
  /** Accessible name of Stop: 'Stop the download'. @default labels.stop */
  stopName?: string
  labels?: Partial<Pick<Labels, 'stop' | 'stopping' | 'progressOf' | 'progressSoFar' | 'timeLeft' | 'timeUnknown' | 'working'>>
}

/**
 * Progress of one job with its amounts and its Stop: label, then '58 of 99 MB · about 40 seconds left',
 * the bar under them, Stop beside the thing it stops. Without amounts, detail and time it shows the percent, or
 * labels.working when that is unknown too: the line is never empty.
 *
 * The bar is a progressbar named by the label, with aria-valuetext set to the amounts. Values are never
 * announced as they change. It moves with transform only. Work of unknown length has no bar: the mark of
 * the library waits in its place. Numbers are formatted in the language of labels.d.ts.
 */
export function progress(options: ProgressOptions): Control<ProgressOptions>
