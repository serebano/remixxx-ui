import type { ChangeHandler, Control, IconName, RootOptions } from './shell-types.js'

/** One symbol of the grid: an icon of the library, or a character such as an emoji. */
export interface PickerSymbol {
  id: string
  /** Its name, spoken and shown as a tooltip: 'Folder'. */
  label: string
  glyph?: IconName
  /** A character in place of the glyph. `glyph` wins when both are set. */
  char?: string
}

export interface SymbolPickerOptions extends RootOptions {
  /** Accessible name of the picker: 'Marker of the project'. */
  label: string
  /** The kinds of symbol to choose among, such as Emoji and Icons. Left out: no such row. */
  kinds?: readonly { id: string, label: string }[]
  kind?: string
  onKind?: ChangeHandler<string>
  /** A field over the symbols. The host passes the `symbols` that fit what was typed. */
  search?: { placeholder: string, label?: string }
  onSearch?: ChangeHandler<string>
  /** Colours to draw the symbol in, each a disc. `value` is a CSS colour, `label` its spoken name. Left out: no such row. */
  colors?: readonly { id: string, label: string, value: string }[]
  color?: string
  onColor?: ChangeHandler<string>
  symbols: readonly PickerSymbol[]
  /** ID of the chosen symbol. */
  value?: string
  onSelect?: ChangeHandler<string>
  /** Symbols in a line. @default 8 */
  columns?: number
  /** Shown and announced when `symbols` is empty. */
  empty?: string
  /** Spoken names of the three groups. */
  labels: { kinds: string, colors: string, symbols: string }
}

/**
 * The mark of a thing: its kind, a search, its colour and the symbol itself. The host owns every value and sets it again in
 * the handler; the picker keeps nothing but the text of its field. Put it in a popover or a dialog.
 * Each group is one Tab stop of toggle buttons. The arrows move the focus, a line down or up in the grid, Home and End go to the
 * first and the last; a press or Space chooses, so nothing changes on the way. It takes the width there is, at most 336.
 */
export function symbolPicker(options: SymbolPickerOptions): Control<SymbolPickerOptions>
export const definition: import('./core.js').Definition<SymbolPickerOptions>
