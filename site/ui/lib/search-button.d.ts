import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface SearchButtonOptions extends RootOptions {
  /** The words in the field and the accessible name. @default 'Search or jump to…' */
  label?: string
  /** The key that does the same, shown at the end and in the tooltip. '' shows none. The key itself is the host's. @default '⌘K' */
  shortcut?: string
  /** The same key for assistive technology, as aria-keyshortcuts: 'Meta+K'. */
  keys?: string
  /** The search sign alone in a square of 28, for a bar too narrow for the field. The name and the tooltip stay. @default false */
  compact?: boolean
  /** The typed action of a press, as 'search.open'. Set as data-action and handed to onPress. */
  action?: TypedAction['action']
  args?: TypedAction['args']
  disabled?: boolean
  /** Open the search of the host: a spotlight, a palette. */
  onPress?: (typed?: TypedAction) => void
}

/**
 * The look of a search field in the bar of a window. It is a button: one press, or its key, opens the search
 * of the host, which has the real field.
 *
 * Seen: 28 high on the control colour, a search sign, the words in the quiet ink and the key at the end.
 * 260 wide where there is room, between 120 and 300. Long words are cut with an ellipsis.
 * Spoken: a button named by `label`. The key is in the tooltip and, with `keys`, announced as its shortcut.
 */
export function searchButton(options?: SearchButtonOptions): Control<SearchButtonOptions>
