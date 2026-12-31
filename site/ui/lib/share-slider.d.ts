import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface ShareSliderOptions extends RootOptions {
  /** The accessible name of the group and of the slider: 'How much of this Mac to share'. */
  label: string
  /** The level the host holds, 0 to 100. While the slider is dragged the part shows the dragged value. */
  level: number
  /** The last level of the green zone and of the yellow zone; red is above. */
  greenMax: number
  yellowMax: number
  /** The level this Mac is advised to share: a tick on the track, and at the far end of the head 'Recommended' or a button that takes it. */
  recommended?: number
  disabled?: boolean
  /** A line under the track, at its start: what the level means. */
  detail?: string
  /** What happens to the value, at the far end under the track: 'Saving…', 'Saved', 'Not saved'. While dragging it is 'Release to save'. */
  status?: string | { text: string, tone?: 'ok' | 'error' }
  /** The value while it is dragged or moved by keys, at each step. After Escape or a drag that is not released: the level again. */
  onChange?: (level: number) => void
  /** The value at the release of the pointer or of a key, when it is another one than `level`; also from the button of the recommended level. */
  onCommit?: (level: number) => void
  /** The names of the zones, said and shown in words. @default Comfortable, Busy, Too much */
  zones?: { green?: string, yellow?: string, red?: string }
  labels?: { recommended?: string, use?: string, release?: string, percent?: string }
}

/**
 * How much of this Mac other Macs may use: the level in large digits with the name of its zone, a track of three zones with a tick at
 * the recommended level, and a line that says what happens to the value. The zone is always named in a word, not by colour alone.
 * Keys: the arrow keys, Page Up and Down, Home and End move it and the release saves; Escape gives the level back.
 * Seen: the level 28 px; the track 12 high with a thumb of 24; green, amber and red from the palette. Styles: share-slider.css.
 */
export function shareSlider(options: ShareSliderOptions): Control<ShareSliderOptions>
export const definition: Definition<ShareSliderOptions>
