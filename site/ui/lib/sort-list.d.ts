import type { ChangeHandler, Control, IconName, RootOptions } from './shell-types.js'

export interface SortItem {
  id: string
  label: string
  glyph?: IconName
  /** The row is switched on. @default false */
  checked?: boolean
  /** It cannot be switched. It can still be moved. @default false */
  disabled?: boolean
}

export interface SortListOptions extends RootOptions {
  /** Accessible name of the list. */
  label: string
  /** The rows in their order. The host owns them. */
  items: SortItem[]
  /** A row was switched, or was moved to another place: all items, in the new order. Called once per change, at the end of a drag. */
  onChange?: ChangeHandler<SortItem[]>
  /** 'tiles': tiles beside each other, as on the page of a new tab. They have no icon. They are dragged both ways, and the handle also takes Arrow Left and Right. Give the list to `show()` of `tabLauncher` to customize that page in its place. */
  look?: 'tiles'
  /** Words in the row above the list. Without them and without `onDone` there is no such row. */
  title?: string
  /** The button at the end of that row. The host ends the edit mode. */
  onDone?: () => void
  /** `doneLabel`: a longer accessible name of the button, such as "Finish customizing sidebar". */
  labels?: { done?: string, doneLabel?: string, move?: (label: string) => string, moved?: (label: string, place: number, count: number) => string }
}

/**
 * Rows that are switched on and off and put in another order: the rows of a sidebar, the columns of a table.
 *
 * Pointer: a press on a row switches it. Its handle drags it with pointer capture, the other rows make
 * room, and the list scrolls near its edges. Escape during a drag puts the row back.
 * Keyboard: Space switches the row. On the handle, Arrow Up and Down, Home and End move the row, the
 * focus stays on the handle, and the new place is announced.
 * To let it stand over the part of the page it changes, put it in a dialog with `over`, see dialog.d.ts.
 */
export function sortList(options: SortListOptions): Control<SortListOptions>
