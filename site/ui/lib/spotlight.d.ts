import type { IconName } from './index.js'

export interface SpotlightItem<Value = string> {
  label: string
  value: Value
  group?: string
  glyph?: IconName
  hint?: string
  /** A second line under the label, such as an address and a reason. A line break in it is kept; at most two lines show. */
  detail?: string
  /** A label at the end of the row, such as 'Unavailable'. With a tone: { text: 'Open', tone: 'success' }. */
  badge?: string | { text: string; tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'error' }
  /**
   * The row is shown and cannot be chosen: the arrows, Enter and the pointer pass it, and onSelect never gets its value.
   * It is read out as unavailable (aria-disabled). Say why in `detail`.
   */
  disabled?: boolean
  shortcut?: string
  /** A mark at the end of the row, such as 'arrowUpRight' for a page that opens in the browser. */
  after?: IconName
  /**
   * More words that find this item, such as an older name of a page. They are not drawn and not read out.
   * An item found only by them stands below the items whose own text matches.
   */
  keywords?: readonly string[]
  /** If any item is featured, the empty All view lists only featured items. */
  featured?: boolean
  /** Show an unread indicator in the glyph slot. */
  unread?: boolean
}

export interface SpotlightTab {
  label: string
  /** The groups this tab lists, in the order of the items. Default: the group with its name. 'all' lists every group and takes the place of the All tab. */
  groups?: readonly string[] | 'all'
  /** Placeholder of the field while this tab is open. */
  placeholder?: string
  /** What the empty tab says before anything is typed: 'Type to search files'. '' says nothing. */
  empty?: string
  /** Controls at the end of the bar while this tab is open, such as a folder to search in. */
  tools?: Node | readonly Node[]
  /** The host finds the rows itself (see onQuery), so the text does not filter them again. */
  matched?: boolean
}

export interface SpotlightUpdate<Value = string> {
  items?: readonly SpotlightItem<Value>[]
  /** Shows a turning ring at the end of the field. */
  busy?: boolean
}

export interface SpotlightElement<Value = string> extends HTMLDialogElement {
  /** New results keep the text, the open tab, the marked row and the place in the list. */
  update(next: SpotlightUpdate<Value>): void
}

export interface SpotlightOptions<Value = string> {
  items?: readonly SpotlightItem<Value>[]
  placeholder?: string
  /** Accessible name of the dialog and its field. */
  label?: string
  /** Categories to offer as tabs, in order, even while they have no results. */
  tabs?: readonly (string | SpotlightTab)[]
  busy?: boolean
  /** false takes the corner away that changes the size. */
  resizable?: boolean
  /** The text or the tab changed. Look for results and give them to update(). */
  onQuery?: (text: string, tab: string) => void
  onSelect?: (value: Value) => void
}

/** Append inside an .rx2 host and call showModal(). */
export function spotlight<const Value = string>(options?: SpotlightOptions<Value>): SpotlightElement<Value>
