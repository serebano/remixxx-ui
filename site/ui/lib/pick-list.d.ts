import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

/** What a row and a row under it share. */
export interface PickListEntry {
  id: string
  text: string
  /** Small, quiet lines under the words: a topic, what became of it, what does not go along. */
  lines?: readonly string[]
  /**
   * True: the row has a small picture. Its place of 96 by 72 is there from the start, and `onPicture` asks for it when the place
   * comes into view. 'missing': the picture cannot be shown; a line says so (labels.missing).
   */
  picture?: boolean | 'missing'
  /** The address of the picture, also a data: address. With it the picture is shown and no longer asked for. */
  src?: string
  /** The alternative text of the picture. @default labels.picture */
  pictureLabel?: string
}
export interface PickListItem extends PickListEntry {
  checked?: boolean
  /** The tick cannot be changed. The box stays reachable, so that `why` can be read. */
  disabled?: boolean
  /** Why, in a red line under the row, linked to the box. */
  why?: string
  /** The accessible name of the box, when the words alone do not say enough: 'A post, with 2 replies'. @default the row */
  label?: string
  /** False: a row without a box among rows with one, set in by the width of a box. @default true */
  tick?: boolean
  /** The words are quiet, as for a remark about something that is not in the list any more. */
  quiet?: boolean
  /** Rows of what goes with it, such as replies: smaller, set in, after an arrow, never ticked on their own. */
  children?: readonly PickListEntry[]
}

/**
 * Rows to tick, in a frame that scrolls. The host owns the ticks: a press says `onToggle(id, checked)` and the box changes when
 * the host updates `items`. Pictures are asked for when their place comes into view: `onPicture(ids)` with at most `batch` ids,
 * each id once. The next ones are asked for when each of those has a `src` or is 'missing', or when the promise that `onPicture`
 * returned has settled. In a document without IntersectionObserver, as in a test, none is asked for.
 * The frame takes the keyboard, so that rows without a box, such as the last remarks, can be reached by scrolling with the keys.
 * Hundreds of rows are fine: the browser skips rows out of view. Nothing moves and no timer runs.
 */
export interface PickListOptions extends RootOptions {
  /** The accessible name of the list: 'Posts of this Mac'. */
  label: string
  items: readonly PickListItem[]
  /** False: a list to read, without boxes. @default true */
  selectable?: boolean
  /** The largest height before it scrolls, a number of px or a CSS length. @default 260 */
  height?: number | string
  onToggle?: (id: string, checked: boolean) => void
  onPicture?: (ids: string[]) => unknown
  /** @default 20 */
  batch?: number
  labels?: { picture?: string, missing?: string }
}

export function pickList(options: PickListOptions): Control<PickListOptions>
export const definition: Definition<PickListOptions>
