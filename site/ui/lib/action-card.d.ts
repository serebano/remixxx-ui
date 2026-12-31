import type { Control, RootOptions } from './shell-types.js'
import type { IconName } from './index.js'
import type { TypedAction } from './action-bar.js'

export interface ActionCardAction {
  id: string
  label: string
  /** A sign before the words. Rows without one keep the same start. */
  glyph?: IconName
  disabled?: boolean
  /** 'danger' is red, for what takes something away: 'Take offline…'. */
  tone?: 'danger'
  /** The typed action, set as data-action and handed to onAction. @default the id */
  action?: TypedAction['action']
  args?: TypedAction['args']
}

export interface ActionCardOptions extends RootOptions {
  /** The button the card belongs to. The card stands under it, or above it without room under, and the focus goes back to it. */
  anchor: Element
  /** The accessible name of the card. @default the title */
  label?: string
  title?: string
  /** One or two sentences under the title. They can be selected. 'error' is red and announced at once, 'warn' is yellow. */
  message?: string
  tone?: 'error' | 'warn'
  /** The rows to press, in order. Not shown while there are `steps`. */
  actions?: readonly ActionCardAction[]
  /** What runs now, in the place of the actions: finished steps have a green check, the running one a turning ring. */
  steps?: readonly { id: string, text: string, state?: 'done' | 'running' | 'waiting' }[]
  /** 0 to 1: a bar under the steps. */
  progress?: number
  /** The time so far, or left, in words: '0:42'. */
  time?: string
  /** The button under the steps: 'Stop', then 'Stopping…' with `busy`, which also locks it. */
  stop?: { label: string, busy?: boolean, onPress?: () => void }
  onAction?: (id: string, typed?: TypedAction) => void
  /** Escape was pressed, or something outside the card and its button. The host removes the card. */
  onClose?: (how: 'escape' | 'outside') => void
  /** Accessible names of the group of actions, of the list of steps and of the bar. @default the title */
  actionsLabel?: string
  stepsLabel?: string
  progressLabel?: string
}

/**
 * A small card tied to the button that opened it: a title, a message, then the few things one can do, or the steps of the one
 * that runs with a bar, the time and Stop. It is no menu and no dialog over the page: the page stays in use around it.
 *
 * Seen: 285 wide, under its button with the far edges in line, above it where there is no room, never past the window.
 * Spoken: a dialog named by `label` or the title; the actions are a group of buttons, the steps an ordered list with the
 * running one marked, the bar a progressbar.
 * Keys: the first action has the focus when the card appears. Escape and a press outside ask the host to close it through
 * onClose; when the card is disposed the focus goes back to its button, with a ring only after keys.
 */
export function actionCard(options: ActionCardOptions): Control<ActionCardOptions>
