import type { ChangeHandler, Control, DomContent, TaskState, RootOptions } from './shell-types.js'

/** One page of the wizard. */
export interface WizardStep<Content> {
  id: string
  /** Heading of the page. */
  label: string
  /**
   * Name in the list of steps. Steps next to each other with the same `section` share one entry, so
   * eleven pages can show as three entries. @default label
   */
  section?: string
  /** One line under the heading. */
  hint?: string
  /**
   * The body of the page: fields, a checklist, a log. It is mounted when the step is first shown and
   * then stays mounted, hidden, so fields keep their values when the user goes back.
   */
  content: Content
  /**
   * How a step other than the current one is marked in the list. An entry is done when all its steps
   * are done, and skipped when none is done and one is skipped.
   * @default 'done' for steps before the current one, none for steps after it
   */
  status?: 'done' | 'skipped'
  /**
   * The host's validation result. The wizard runs no validators. Text locks the main button, also when
   * it reads Retry, is shown next to it and is announced. `true` locks it without a message, for a page
   * the user has not filled in yet. It can be shown together with an error. @default false
   */
  invalid?: string | boolean
  /** Text of the main button, for example 'Install' or 'Join'. @default labels.continue */
  continueLabel?: string
  /** Shows a second button that leaves the step undone, for example 'Not now'. Needs onSkip. */
  skipLabel?: string
  /** Text of Back, for example 'Back to System check'. @default labels.back */
  backLabel?: string
  /** Text of Cancel while this step is pending, for example 'Stop'. @default labels.cancel */
  cancelLabel?: string
  /** false hides Back on this step. Back is never shown on the first step. @default true */
  back?: boolean
  /**
   * The work of this step does not hold the user: while pending, the progress is shown and the main
   * button, Skip, Back and Close keep working. onContinue is then also called while pending, for
   * example for 'Open Remixxx' during a download. The work goes on. @default false
   */
  background?: boolean
}

export interface WizardLabels {
  back: string
  continue: string
  /** Text of the main button after an error. */
  retry: string
  /** Needed with onCancel. */
  cancel?: string
  /** Needed with onClose. For example 'Cancel' on a sheet, 'Close' on a window. */
  close?: string
  /** Spoken after the name of a finished and of a skipped entry in the list. */
  done: string
  skipped: string
}

export interface WizardOptions<Content> extends RootOptions {
  /** Accessible name of the wizard. */
  label: string
  steps: readonly WizardStep<Content>[]
  /** ID of the current step. */
  step: string
  /**
   * State of the current step's work, wherever it was started: by Continue, by the host at mount, or
   * before the wizard was opened. Pending shows the progress bar and its hint and locks Back, Skip and
   * the main button, unless the step is `background`. An error shows the message once, as an alert,
   * and turns the main button into Retry. done looks like idle.
   * @default { status: 'idle' }
   */
  state?: TaskState
  labels: WizardLabels
  /**
   * Where the wizard stands, written as `data-place`. `'page'`: inside the page of an app, so its list of steps is a second sidebar
   * with the background of the page and a line. `'window'`: the wizard is the window, as at the first start, and the list keeps the
   * grey of a first sidebar. Without it the library decides: inside `windowBody` or a page it is `'page'`, unless that window body
   * has no sidebar before it or the wizard is in a dialog or a popover. A window body beside a hidden sidebar counts as a page: say `'window'` there.
   */
  place?: 'page' | 'window'
  /**
   * The main button was pressed on the step with this ID, also when it reads Retry. The host does the
   * work, reports it through `state` and then sets `step`, or closes the wizard after the last step.
   */
  onContinue: ChangeHandler<string>
  /** Back was pressed on the step with this ID. Omit to hide Back everywhere. */
  onBack?: ChangeHandler<string>
  /** The skip button of the step with this ID was pressed. */
  onSkip?: ChangeHandler<string>
  /**
   * Cancel was pressed while the step with this ID is pending. The host stops the work and sets the
   * state. Cancel is shown only while pending and is locked by `cancellable: false`. Omit for work that
   * can never be stopped.
   */
  onCancel?: ChangeHandler<string>
  /**
   * The user wants to leave the wizard from the step with this ID. The button is shown in every state
   * and is locked while a step that is not `background` is pending. Omit for a wizard that cannot be left.
   */
  onClose?: ChangeHandler<string>
}

/**
 * Progress reaches the wizard through update({ state }). Only the bar and its hint change, and the
 * content of the step is not touched. The wizard starts and stops no work and aborts nothing when it
 * is disposed: closing the window never cancels an install.
 *
 * Buttons: each keeps its place and its element. Only the text of the main button changes. Cancel and
 * Close have a place of their own, away from Back. Locked buttons use aria-disabled and keep focus, and
 * the `invalid` text is linked to the main button with aria-describedby.
 * A double click on a button is one press.
 * Focus: when `step` changes, focus moves to the heading of the new page. From the heading and the
 * buttons, the arrow keys, Page Up, Page Down, Home and End scroll the page. The list marks the current
 * entry with aria-current="step".
 * Speech: a changed hint is announced politely, at most once every few seconds. Progress values are not announced.
 */
export function wizard(options: WizardOptions<DomContent>): Control<WizardOptions<DomContent>>
