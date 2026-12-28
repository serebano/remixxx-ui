import type { Control, IconName, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'
import type { Labels } from './labels.js'

export interface PromptChip {
  /** Chosen by the host and kept while the chip stays: a chip with a known ID keeps its element and its focus. */
  id: string
  /** The short words of the chip: 'Note 1', 'Error · src/Menu.svelte:14'. A name too long for the row is cut at its end. */
  label: string
  /** An icon before the words. */
  glyph?: IconName
  /** A sign in the place of the icon: the stop sign for an error, the triangle for a note whose element is gone. Only the sign is coloured. */
  tone?: 'error' | 'warning'
  /** The spoken name of the body, and its tooltip: 'Note 1 on the menu button. Open it'. Without it the label is read. */
  name?: string
  /** The name of the cross. @default 'Remove ' + label, from the labels */
  removeLabel?: string
  /** The typed action of the host that a press on the body runs, set as data-action. */
  action?: TypedAction['action']
  /** Its arguments, set as data-args in JSON. */
  args?: TypedAction['args']
  /** The typed action that the cross runs, set on the cross. */
  removeAction?: TypedAction['action']
  removeArgs?: TypedAction['args']
}

export interface PromptChipsOptions extends RootOptions {
  /** Accessible name of the group: 'Goes with your message'. */
  label: string
  /** The chips, in their order. The host owns the list: it takes a chip out in onRemove and gives the new list. */
  chips: readonly PromptChip[]
  /** The body of a chip was pressed, as to show its note. Without it the bodies are text and only the crosses are buttons. */
  onPress?: (id: string, typed?: TypedAction) => void
  /** The cross of a chip was pressed, or Backspace or Delete on the chip. Without it the chips have no cross. */
  onRemove?: (id: string, typed?: TypedAction) => void
  /**
   * The text field of the message, as an element or as a React ref. It takes the focus when the last chip that
   * had it is gone. @default the textarea of the form the chips stand in
   */
  field?: HTMLElement | { readonly current: HTMLElement | null } | null
  /** Words of this row only: chipRemove and chipRemoved. */
  labels?: Partial<Pick<Labels, 'chipRemove' | 'chipRemoved'>>
}

export interface PromptChipsHandle {
  /**
   * Give it the keydown events of the text field. Backspace in an empty field, pressed once and not held,
   * moves the focus to the cross of the last chip; Backspace there removes that chip. True when it took the key.
   * `composer` and `promptBox` do this for the row given as their `chips`.
   */
  fieldKey(event: KeyboardEvent | { nativeEvent: KeyboardEvent }): boolean
}

/**
 * What goes with the next message, in the message field before its text: a note on a page, an error of a console.
 * Each chip is an outlined body with an icon and short words, and its own cross beside it. Give the row to
 * `composer` or `promptBox` as `chips`, or put it into a form of your own before the text field.
 *
 * Updates: chips are matched by their ID. Adding and removing touches only the row: the text field, its text,
 * its caret and its selection stay as they are. A press on a cross with the pointer leaves the focus in the field.
 * Speech: a group with the name `label`. A body says `name`, a cross 'Remove Note 1'. After a removal that the
 * person asked for, 'Note 1 removed' is said once; chips that the host takes away on sending are not announced.
 * The second click of a double click on a cross is not a press, so it never removes the next chip.
 * Focus: when the chip that has the focus leaves, the cross of the chip in its place takes it, else the one
 * before, else the text field.
 * Keys: every body and every cross is a Tab stop, before the text field. Backspace or Delete on a chip removes
 * it. A key that is held down counts once. There are no arrow keys among the chips.
 * Narrow and many: the row wraps, a chip is never wider than the row and cuts its words, and after three and a
 * half lines the row scrolls (`--ui-prompt-chips-lines`). Fold many notes into one chip in the host: 'Notes · 8'.
 * With no chips the element stays, without any room, so that the removal of the last one is still spoken.
 * Styles: ui.css and prompt-chips.css.
 */
export function promptChips(options: PromptChipsOptions): Control<PromptChipsOptions, PromptChipsHandle>
