import type { Control, RootOptions } from './shell-types.js'
import type { Definition } from './core.js'

/** diffTile: a tile with a red bar over a green one, for a split diff. panelLeftDot: the sidebar with a dot, something in it is unread; mirror it from right to left. eraserDot: an eraser with a dot, clear what is marked as read. */
export type DuoIconName = 'diffTile' | 'panelLeftDot' | 'eraserDot'
export const duoNames: readonly DuoIconName[]

export interface DuoIconOptions extends RootOptions {
  name: DuoIconName
  /** Width and height in px. @default 16 */
  size?: number
  /** Spoken name. Without it the sign is hidden from speech: name the button it stands in. */
  label?: string
}

/**
 * A sign whose second colour is its meaning. The line has the colour of the text; the bars use `--ui-remove` and `--ui-add`,
 * the dot `--ui-blue`. Styles in `duo-icon.css`. The one-colour signs are `icon` of the main entry.
 */
export function duoIcon(options: DuoIconOptions): Control<DuoIconOptions>
export const definition: Definition<DuoIconOptions>
