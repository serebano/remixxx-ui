import type { Definition } from './core.js'
import type { Control, DomContent, RootOptions } from './shell-types.js'


/** `Content` is an element of the page in the DOM form. In React, pass `ListDetailOptions<ReactNode>`. */
export interface ListDetailOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the list: 'Sites'. */
  label: string
  /** The list. It keeps its element and its scrolling while the detail opens and closes. */
  list: Content | readonly Content[]
  /** The detail of the chosen row. Drawn while `open`. */
  detail?: Content | readonly Content[]
  /** Accessible name of the detail: the name of the chosen row. */
  detailLabel?: string | undefined
  /** The host owns it: set it when a row is chosen and clear it in onClose. @default false */
  open?: boolean
  /** Escape, or Back in a narrow place. The host clears `open` and returns the focus to the chosen row. */
  onClose?: () => void
  /** Arrow down (1) or up (-1) anywhere in the part but a field or a menu: the host chooses the next or the previous row. */
  onStep?: (step: 1 | -1) => void
  /** Beside Back, in its bar: the name of the chosen row, or controls of the detail. Seen where Back is, in a narrow place. One line; long words end in an ellipsis. */
  heading?: Content | readonly Content[]
  /** @default the label 'Back' of labels.js */
  backLabel?: string
}

/**
 * A list beside the detail of its chosen row.
 *
 * Layout: without a detail the list has the whole width. With one the list is 320 wide (`--ui-list-detail-list`) and the
 * detail stands beside it; nothing overlaps. In a place under 900 wide the detail takes the whole place and has Back.
 * The part fills the height of its place; the list and the detail scroll on their own.
 * Motion: the list narrows in 160 ms, and at once with reduced motion. Nothing moves at rest.
 * Keys: Escape closes the detail; the list is where it was. Arrow up and down report a step, outside fields and menus.
 * Styles: ui.css and list-detail.css.
 */
/** For `react(definition, React)` of `@remixxx/ui/core`. */
export const definition: Definition<ListDetailOptions<any>>
export function listDetail(options: ListDetailOptions): Control<ListDetailOptions>
