import type { Control } from './shell-types.js'
import type { Definition } from './core.js'
import type { SliderBase } from './slider.js'

export interface RangeSliderOptions extends SliderBase {
  /** The ID of the group. */
  id?: string
  /** The accessible name of the pair, where `aria-labelledby` names none. */
  label?: string
  /** The names of the two thumbs, in your words: ['Earliest hour', 'Latest hour']. */
  labels: readonly [string, string]
  /**
   * The lower and the upper value. Present: the host owns them, as `value` of a slider; pass the pair
   * from onChange back, or your correction of it.
   */
  value?: readonly [number, number]
  /** Where the pair starts when the part keeps it itself, without `value`. @default [min, max] */
  defaultValue?: readonly [number, number]
  /** One name for both values in a form, or one for each. A reset of the form brings the first pair back. */
  name?: string | readonly [string, string]
  /** The pair in words after the track. Without it the two values with a dash between them. */
  formatRange?: (from: number, to: number) => string
  /** Called while a thumb moves. A thumb stops at the other one. */
  onChange?: (value: [number, number]) => void
}

/**
 * Two numbers on one track, as two native range inputs: each thumb has its name, its keys and its value
 * in a form. Where both stand on one value, the one moved last is on top; the other is free after it moved away.
 * A press on the track beside the thumbs does nothing.
 */
export function rangeSlider(options: RangeSliderOptions): Control<RangeSliderOptions>
export const definition: Definition<RangeSliderOptions>
