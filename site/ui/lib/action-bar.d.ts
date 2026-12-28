import type { Control, IconName, RootOptions } from './shell-types.js'

/**
 * The typed action of the host that a button runs: its name, as 'jobs.stop', and its arguments, JSON values
 * only. A button that has them carries data-action and data-args and hands them to the callback, so a press,
 * a key, Chat and a dictated request can run the same action.
 */
export interface TypedAction {
  action: string
  args?: Readonly<Record<string, unknown>>
}

/**
 * One button of an action bar, a status block, a log block or a fact row. It is a button of the library
 * (r-button), so it needs ui.css. The component reports a press with the `id`.
 */
export interface ActionButton {
  id: string
  label: string
  /** The name of the typed action, set as data-action. @default the id */
  action?: TypedAction['action']
  /** Its arguments, set as data-args in JSON. */
  args?: TypedAction['args']
  glyph?: IconName
  /** 'primary' is the main action: at most one per group. 'neutral' is the plain button of the library. @default 'outline' */
  tone?: 'primary' | 'outline' | 'ghost' | 'neutral' | 'danger'
  /** The key that does the same, shown after the label: 'A', '⌘Z'. It is not part of the name. The key itself is the host's. */
  shortcut?: string
  /** Accessible name where the label alone does not say what it acts on: 'Stop writing posts' for 'Stop'. */
  name?: string
  /**
   * Locked: it keeps its place, its focus and its Tab stop (aria-disabled), and a press does nothing.
   * In an action bar the `reason` of the bar is read with it. @default false
   */
  disabled?: boolean
  /** The work this button started is running: it shows the busy mark and is locked. @default false */
  busy?: boolean
  /** Kept in the document, but not shown and not reachable, so the element and its place survive. @default false */
  hidden?: boolean
}

export interface ActionBarOptions extends RootOptions {
  /** Accessible name of the group of buttons, for example 'Connect a store'. */
  label: string
  /** At the start: Back, or a secondary action. */
  start?: readonly ActionButton[]
  /** At the end: the main button last. Only the first 'primary' button of the bar is drawn as primary. */
  end?: readonly ActionButton[]
  /**
   * Why the main button is locked, or what happens next: 'Enter the six digits.' It stands before the
   * buttons at the end, is announced politely when it changes, and is linked (aria-describedby) to
   * every locked button at the end. Omitted or '': no text.
   */
  reason?: string
  /** ID of a text elsewhere on the page that says why the buttons at the end are locked. It is read with every locked one while there is no `reason`. */
  describedBy?: string
  /** The size of every button of the bar. @default the normal one */
  size?: 'small' | 'medium' | 'large'
  /** A button that is not locked was pressed. `typed` is there for a button with `action` or `args`. */
  onAction?: (id: string, typed?: TypedAction) => void
  /**
   * Stays at the lower edge of the scrolling page it is in (position: sticky), on the page colour.
   * In a column layout whose body scrolls on its own, it simply stands last. @default true
   */
  pinned?: boolean
}

/**
 * The row of buttons at the lower edge of a page or a step: start, a reason, end.
 *
 * Layout: one line with a rule above it. When there is no room it wraps: the reason and the end buttons go
 * to the next line and stay at the end of it. Nothing is cut off and no button changes its size.
 * Keys: every button is a Tab stop in reading order, locked ones too. Enter and Space press. A key that is
 * held down is one press, and so is a double click.
 * Updates: buttons are matched by `id`, so a button that stays keeps its element and its focus while its
 * label, tone or lock changes. The reason has its element from the start, so a new text is announced.
 * The wizard can draw its footer with this view.
 */
export function actionBar(options: ActionBarOptions): Control<ActionBarOptions>
