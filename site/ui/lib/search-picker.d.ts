import type { Control, IconName, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

export interface PickerItem {
  id: string
  /** The name shown, cut with an ellipsis when it is too long. */
  label: string
  /** Searched with the name and shown as the tooltip of the row: an address, a path. */
  detail?: string
  /** Words after the name on its line, muted: a date. Not searched. */
  note?: string
  glyph?: IconName
  /** For a command: draws the check, as on the item that is the value. */
  current?: boolean
  /** For a command: it stands above the rows instead of under them, as 'New chat each run'. It is marked first when no `value` is in the list. */
  above?: boolean
  /** Shown pale and not chosen. */
  disabled?: boolean
}

export interface SearchPickerOptions extends RootOptions {
  /** Accessible name of the field and of the list: 'Choose a site'. */
  label: string
  /** @default none. 'Find among 1,284 sites' */
  placeholder?: string
  /**
   * Everything a typed text is searched in, by name and detail, without regard to accents and case. The same array
   * on every update keeps the search fast: 30,000 rows are searched in one keystroke. Leave it out when the host
   * searches and gives `results`.
   */
  items?: readonly PickerItem[]
  /** The rows shown before anything is typed, in the order given: the item in use, then the recent ones. @default items */
  recent?: readonly PickerItem[]
  /** A caption over the rows while nothing is typed: 'Recent'. */
  heading?: string
  /** The ID of the item in use. It has a check, and the list opens on it. */
  value?: string
  /**
   * The rows for the typed text, found by the host, which searches everything after `onQuery`. While it is undefined
   * the picker searches `items` itself.
   */
  results?: readonly PickerItem[]
  /** Rows that stay under the list and are never filtered: 'All 1,284 sites', 'New site…'. The arrow keys reach them. */
  commands?: readonly PickerItem[]
  /** A busy mark in the field, while the host is looking. @default false */
  busy?: boolean
  /** The most rows drawn. A caption under them says how many more were found. @default 50 */
  limit?: number
  /** The typed text, at every change. */
  onQuery?: (text: string) => void
  /** A row was chosen, by a press or by Return. The picker does not close anything: the host closes its pop-up. */
  onSelect?: (id: string, item: PickerItem) => void
  /** A command was chosen. */
  onCommand?: (id: string, item: PickerItem) => void
  /** 'menu': the field, the rows and the pop-up around it look as those of a menu with a search field, for a short list beside a button. @default the look of a form */
  look?: 'menu'
  /** With the menu look: false leaves out the line under the field, 'flush' also the space, as `search.line` of a menu. @default true */
  line?: boolean | 'flush'
  labels?: Partial<Pick<Labels, 'pickerResults' | 'pickerNone' | 'pickerFound' | 'pickerMore' | 'pickerCommands'>>
}

export interface SearchPickerHandle {
  /** Moves focus to the field. */
  focus(options?: FocusOptions): void
  /** Empties the field and shows the first rows again, for a pop-up that opens a second time. */
  clear(): void
}

/**
 * A choice among more things than a list can hold: a field that filters as you type, the rows found, and
 * commands that stay under them. It is the content of a pop-up: put it into
 * `popover(trigger, label, picker, { header: false })`, which gives the field the focus when it opens.
 *
 * Keys: focus stays in the field. Down and Up go through the rows and the commands and round. Return
 * chooses the marked row, which is the first one found after typing. Escape belongs to the pop-up.
 * Speech: the field is a combobox that controls a list of options. The marked row is its active
 * descendant, the item in use is the selected one. After typing, the number found is said once.
 * The row a key moved to carries the focus ring. A pointer that moves takes the ring away.
 */
export function searchPicker(options: SearchPickerOptions): Control<SearchPickerOptions, SearchPickerHandle>
