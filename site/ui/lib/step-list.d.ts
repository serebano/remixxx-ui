import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

/**
 * done: finished. ok: checked and fine. running: in progress now. waiting: its turn has not come.
 * failed: it ran and did not succeed. missing: something it needs is not there. skipped: it was not run.
 * stopped: it was stopped before its end, by the user or by a limit (a filled square). planned: a step of a
 * plan that has not been started: its number stands as the mark, and `reason` at the end can say what it changes.
 */
export type StepState = 'done' | 'ok' | 'running' | 'waiting' | 'failed' | 'missing' | 'skipped' | 'stopped' | 'planned'

export interface Step<Content = never> {
  id: string
  label: string
  /** One or two lines under the label: what it did or what it found. */
  detail?: string
  state: StepState
  /**
   * Why it is in this state, at the end of the row in place of the state word: 'Stopped at 9.2 of 17 GB'.
   * The state word is still read before it.
   */
  reason?: string
  /** Under the step, from the label to the end of the row: a link, or a part that opens. A host that fills it names the type: Step<DomContent> or Step<ReactNode>. */
  content?: Content
}

export interface StepListOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the list. */
  label: string
  steps: readonly Step<Content>[]
  /** The state words: Done, OK, In progress, Waiting, Failed, Missing, Not run, Stopped, Planned. The last is only read, not shown. */
  labels?: Partial<Pick<Labels, 'stepStates'>>
  /** False leaves out the mark at the start of every row; the colour and the state word stay, and the text starts at the edge. @default true */
  showMark?: boolean
}

/**
 * Steps of a job or checks of a system, in their order. Each row says its state three ways: a mark with
 * its own shape or number, a colour, and a word that is always in the text a screen reader gets.
 *
 * Updates: rows are matched by `id` and never reordered by the list. A row whose state changes keeps its
 * element, so nothing jumps and a reader keeps its place. The list is not a live region. The status
 * block around it says what happened.
 * Motion: only the mark of a running row turns, with transform. Under reduced motion it stands still.
 */
export function stepList(options: StepListOptions<DomContent>): Control<StepListOptions<DomContent>>
