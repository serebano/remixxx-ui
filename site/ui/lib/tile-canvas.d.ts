import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface Tile {
  /** Stable nonempty key, unique across the grid. */
  id: string
  label: string
  detail?: string
}

export interface TileCanvasOptions extends RootOptions {
  /** Accessible name for the canvas region and its parallel list. */
  label: string
  /** Replace this array when content changes. Order sets the grid positions. */
  tiles: readonly Tile[]
  /** Omit for internal selection. Supply a new array on each controlled change. */
  selected?: readonly string[]
  onSelectionChange?: (ids: string[]) => void
  /** Set false for an inactive panel. */
  visible?: boolean
}

/** Load tile-canvas.css after ui.css and give the parent a height.
 * Search highlights matching labels and details. Enter focuses the results.
 * In the list use Up/Down, Home/End or PageUp/PageDown. Space toggles, Shift
 * extends selection, Command/Control+A adds all results, Escape clears.
 * Use +/- for labels and details, 0 for overview. Dispose before removal.
 */
export function tileCanvas(options: TileCanvasOptions): Control<TileCanvasOptions>
export const definition: Definition<TileCanvasOptions>
