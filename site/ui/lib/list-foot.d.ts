import type { Control, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'

export interface ListFootOptions extends RootOptions {
  /** How much is shown of how much, the count first: '12 of 37 stopped'. Formatted by the host. */
  text: string
  /** Small buttons at the end, usually one that says how many come next: 'Show 25 more'. It needs ui.css. */
  actions?: readonly ActionButton[]
  onAction?: (id: string, typed?: TypedAction) => void
}

/**
 * The line under a list that is not shown as a whole: the count, then the buttons. It draws no page numbers.
 * The count is a status, so a new one is read once. Buttons are matched by `id`: give a button that loads
 * `busy` while it loads, and it keeps its focus.
 */
export function listFoot(options: ListFootOptions): Control<ListFootOptions>
