import type { ChangeHandler, Control, DomContent, DragItem, IconName, Point, TaskState, RootOptions } from './shell-types.js'

/**
 * asks: what is in the tab waits for an answer. unread: something new is in it. The host takes the state away
 * when the tab is opened. `message` is spoken after the label. @default labels.asks and labels.unread
 */
export type TabState = TaskState | { status: 'asks', message?: string } | { status: 'unread', message?: string }

export interface Tab {
  id: string
  label: string
  glyph?: IconName
  /** Display text only, for example '⌘1'. Same wording as in MenuAction. The host owns the key binding. */
  shortcut?: string
  /**
   * In place of the glyph: pending shows a spinner, an error the red stop sign, asks the amber triangle.
   * Unread is a blue dot at the end, with the label in full ink. All are spoken after the label, and the
   * menu of the tabs that do not fit shows the same signs.
   */
  state?: TabState
  /** @default true when onClose is set */
  closable?: boolean
  /** false keeps the tab where it is: it cannot be reordered or dragged out. @default true */
  draggable?: boolean
}

export interface TabStripLabels {
  /** Name of the button that lists the tabs that do not fit. */
  more: string
  /** Name of the add button. Needed with onAdd. */
  add?: string
  /** Name of a tab's close button, built from the tab's label. Needed with onClose. */
  close?: (tab: string) => string
  /** Spoken after a tab was moved: its label, its new place counted from 1, the number of tabs. Needed with onReorder. */
  moved?: (tab: string, position: number, count: number) => string
  /** Spoken after the label of a pending tab. Needed when a tab has that state. */
  pending?: string
  /** Spoken after the label of a tab that asks or has something unread, when its state has no `message`: 'needs an answer', 'something new'. */
  asks?: string
  unread?: string
  /**
   * Spoken after `more` for the heaviest state among the tabs that do not fit, whose dot is on that button:
   * 'one failed'. Needed when tabs have these states.
   */
  hidden?: (state: 'error' | 'asks' | 'unread', count: number) => string
}

export interface TabStripOptions<Content> extends RootOptions {
  /** Accessible name of the tab list. */
  label: string
  tabs: readonly Tab[]
  /** ID of the selected tab. It is always shown in the row, never in the overflow menu. */
  selected: string
  /**
   * The content of a tab, of any kind: a thread, an editor, a terminal, a page. DOM form: called once
   * for each tab ID, when the tab is first selected. The content stays mounted, hidden and inert, until
   * the tab leaves `tabs`. Then it is removed and disposed.
   * Omit in a strip inside a pane group that has renderPanel. The group then holds the content and
   * this strip only places it, so a tab can move to another strip of the group without being rebuilt.
   */
  renderPanel?: (tab: string) => Content
  /** Controls in the row before and after the tabs. They are measured before tabs go to the overflow menu. */
  leading?: Content
  trailing?: Content
  labels: TabStripLabels
  /**
   * A draggable tab selects on pointer release without a drag. Moving it or cancelling
   * the gesture never selects it. Keyboard and assistive clicks activate a tab directly.
   */
  onSelect: ChangeHandler<string>
  /**
   * The user asked for the menu of a tab. `anchor` is the point of a right click, or the tab for the keyboard
   * (Shift+F10 or the menu key). Pass it to menu as `anchor`: focus then returns to the tab. A tab in the
   * overflow menu has none until it is chosen. Omit for no menu.
   */
  onMenu?: (tab: string, anchor: Element | Point) => void
  /** Omit for tabs that cannot be closed. The host removes the tab from `tabs`. */
  onClose?: ChangeHandler<string>
  /**
   * The add button was pressed. Omit to hide it. The button is passed so the host can give it to menu
   * as `anchor`. Then focus returns to it, and a second press closes the menu. See menu.d.ts.
   */
  onAdd?: (button: HTMLElement) => void
  /**
   * The user moved a tab inside this strip, by pointer or with Option and the arrow keys. `index` is
   * the new position in `tabs` without the moved tab. Pointer moves commit only inside
   * the tab row. Its bottom edge belongs to the pane. Omit for a fixed order.
   */
  onReorder?: (tab: string, index: number) => void
  /** Lets a tab be dragged out as a DragItem of this kind, with the tab's ID. */
  dragKind?: string
  /** Kinds of items from elsewhere that can be dropped between the tabs of this row. Needs onDrop. @default none */
  accepts?: readonly string[]
  /** An accepted item from elsewhere, for example a tab of another strip, was dropped at this position in `tabs`. */
  onDrop?: (item: DragItem, index: number) => void
}

/**
 * New form of tabStrip. The positional form in desktop.d.ts stays as it is.
 *
 * Roles tablist, tab and tabpanel. The tab row is one Tab stop: arrow keys, Home and End move focus,
 * Enter or Space selects, and Tab moves on into the panel. Delete closes the focused tab when it is
 * closable. After a close, focus moves to the next tab, or to the one before.
 * The close button is next to its tab, not inside it, so a screen reader can reach it.
 * Tabs that do not fit move into the overflow menu, which is the menu of `@remixxx/ui/menu`.
 * tab-strip.css imports its styles. Fit is observed, and no layout is read while a pane
 * is dragged.
 */
export function tabStrip(options: TabStripOptions<DomContent>): Control<TabStripOptions<DomContent>>
