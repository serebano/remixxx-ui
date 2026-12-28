import type { Control, RootOptions } from './shell-types.js'
import type { Definition } from './core.js'

export interface ShadePickerOptions extends RootOptions {
  /** Accessible name of the group: 'Text colour'. */
  label?: string
  /**
   * The colour as '#RRGGBB'. Present: the host owns it. The part shows it, hands each move to onChange and keeps
   * the new colour only when you pass it back.
   */
  value?: string
  /** Where it starts when the part keeps the value itself. @default '#000000' */
  defaultValue?: string
  /** Called while a thumb moves, by pointer, touch or key, with '#RRGGBB' in capitals. */
  onChange?: (value: string) => void
  disabled?: boolean
  /** The built-in words: the names of the two sliders and what is said for the area. */
  labels?: { color?: string, hue?: string, shade?: (saturation: number, brightness: number) => string }
}

/**
 * Any colour from an area and a hue bar, 200 by 200. For a popover give `popover` the option `header: false`;
 * the card then stands 16 around the picker. A few fixed colours are `colorPicker`.
 *
 * Speech: two sliders, 'Color' (saturation and brightness in words) and 'Hue' (in degrees).
 * Keys: the arrows move by 1, with Shift or Page Up and Down by 10, Home and End go to the ends.
 * Styles: ui.css and shade-picker.css.
 */
export function shadePicker(options?: ShadePickerOptions): Control<ShadePickerOptions>
export const definition: Definition<ShadePickerOptions>
/** Hue 0 to 360, saturation and brightness 0 to 1. */
export function hexOf(hue: number, saturation: number, brightness: number): string
export function hsvOf(hex: string): [number, number, number]
