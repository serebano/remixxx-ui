import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface MetricTile<Content> {
  id: string
  /** The name beside the dot: 'Requests'. */
  title: string
  /** The figure, in 27: '4', '100.0%', '0.04 s'. '—' while there is none. */
  value: Content
  /** A quiet line under it: '0 failed'. */
  note?: Content
  /** The colour of the dot: a meter colour of the palette, or any CSS colour. @default 'ram' */
  tint?: 'ram' | 'gpu' | 'cpu' | 'orange' | (string & {})
  /** The key that chooses it, for assistive technology, as aria-keyshortcuts. The key itself is the host's. */
  keys?: string
  /** The typed action of a press, as 'overview.select'. Set as data-action and handed to onSelect. */
  action?: TypedAction['action']
  args?: TypedAction['args']
}

export interface MetricTilesOptions<Content> extends RootOptions {
  /** The accessible name of the group: 'Metrics'. */
  label: string
  /** Four by design. */
  items: readonly MetricTile<Content>[]
  /** The id of the chosen tile. The host owns it and changes it in onSelect. */
  selected?: string
  onSelect?: (id: string, typed?: TypedAction) => void
}

/**
 * A few figures of a page as tiles, one of them chosen, for a graph or a table that shows the chosen one.
 *
 * Seen: four tiles in a row with a gap of 10, two in a row where the part is narrower than 620. A tile has a dot
 * of 8 and its name, the figure in 27 and a quiet note. The chosen tile has a light tint and a line in the meter colour.
 * Spoken: a group named by `label`; each tile is a button with aria-pressed. Colour is never the only sign.
 * Keys: Tab through the tiles; Enter and Space choose.
 */
export function metricTiles(options: MetricTilesOptions<DomContent>): Control<MetricTilesOptions<DomContent>>
