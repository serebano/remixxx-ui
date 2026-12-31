import type { DomContent } from './shell-types.js'
import type { Labels } from './labels.js'

export interface ConfirmOptions<Content> {
  /** The question, for example 'Remove this post?'. Heading and accessible name. */
  title: string
  /** What will happen, in one or two sentences. Linked with aria-describedby. */
  text?: Content
  /** Shown under the text: a check word, an amount field. An element with `autofocus` in it gets the focus first. */
  content?: Content
  /** Text of the button that confirms. Name the action: 'Remove', never 'OK'. */
  action: string
  /** The action cannot be pressed now, as while what is chosen in `content` cannot be done. Cancel still leaves. @default false */
  disabled?: boolean
  /** Why it cannot be pressed, in a line above the buttons, linked to the action button. Shown only with `disabled`. */
  why?: string
  /** The action cannot be undone or destroys something. The button has the danger tone. @default false */
  danger?: boolean
  /**
   * The button with the first focus, when neither `content` nor the phrase field takes it. 'action'
   * is only for a harmless question, where nothing is published, sent or changed. With `danger` it is
   * ignored. @default 'cancel'
   */
  focus?: 'cancel' | 'action'
  /**
   * A phrase the user must type before the button unlocks. It must match exactly, upper and lower case
   * included. Only spaces around it are ignored. The field does not complete, correct or capitalise.
   * The host still checks the action on its own side.
   */
  typed?: string
  /**
   * Does the work. The confirmation stays open and busy until the promise settles. Fulfilled: it
   * closes and the result is true. Rejected, or thrown: see 'Refused' below. Left out: the
   * confirmation closes at once on the press, and the caller does the work after it.
   */
  run?: () => unknown
  labels?: Partial<Pick<Labels, 'cancel' | 'working' | 'failed' | 'typePhrase'>>
}

/** The DOM form also takes a signal: aborting it closes the confirmation with false, for a view that goes away. */
/** What a host may change while the confirmation is open. A value left out stays as it is. After the end it does nothing. */
export interface ConfirmState { action?: string, disabled?: boolean, why?: string, content?: DomContent }
export interface ConfirmHandle { update(state: ConfirmState): void }
/**
 * `onReady` gives the handle once, before the confirmation is shown: for an action that says what is chosen in `content`
 * ('Take 3 Posts Along', then 'Go On Without Posts'). The button stays the same element, at the same end of the footer, and
 * keeps the focus when its text changes.
 */
export type ConfirmRequest = ConfirmOptions<DomContent> & { signal?: AbortSignal, onReady?: (handle: ConfirmHandle) => void }

/**
 * Asks before an action, and resolves when it is decided: true when the user confirmed and `run`, if
 * given, succeeded; false when the user left. It never rejects. Call it in the browser, from an
 * event handler. React code can call it too. The React form with ReactNode content is ConfirmDialog.
 *
 * It is a dialog (dialog.d.ts) with role alertdialog and no Close button. It mounts itself as
 * dialog.d.ts says, opens above any dialog or drawer that is open, and removes itself afterwards. Two
 * buttons at the end of the footer: Cancel (labels.cancel), then the action.
 *
 * First focus: an element with `autofocus` in `content`; else the field for the phrase when `typed`
 * is given; else Cancel. So Enter alone never confirms, and a second Enter does not either. A host
 * may give the action the first focus with `focus: 'action'` for a harmless question. Enter in the
 * phrase field confirms once the phrase matches.
 * Leaving: Cancel and Escape resolve false. A press outside does nothing, at any time.
 * Busy, while `run` is pending: the action button keeps its text, width and focus, shows a spinner
 * and announces labels.working. Both buttons and the phrase field are locked with aria-disabled.
 * Escape, Cancel and a second press do nothing, because the work cannot be stopped from here. Only
 * the signal still closes it; the work goes on and its outcome is ignored.
 * Refused, when `run` rejects: the confirmation stays open and the result stays undecided. The
 * message of the error (labels.failed when it has none) appears above the buttons with role alert
 * and is linked to the action button. The typed phrase stays, the buttons unlock, and focus is on
 * the action button, so the user can try again or leave with Cancel. The next try clears the message.
 * Focus afterwards returns as dialog.d.ts says, before the promise resolves, so what the caller
 * opens next keeps the focus.
 */
export function confirm(request: ConfirmRequest): Promise<boolean>
