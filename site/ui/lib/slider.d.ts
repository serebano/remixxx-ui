import type { Control } from './shell-types.js'
import type { Definition } from './core.js'

/** What a slider and a range slider share. */
export interface SliderBase {
  /** Added to the class names of the part. */
  className?: string
  /** @default 0 */
  min?: number
  /** @default 100 */
  max?: number
  /** The distance of the steps, counted from min. 'any' takes every number. From a value between two steps an arrow goes to the next step that way,
   * Page Up and Down a tenth of the track in whole steps, Home and End to the ends, a pointer to the nearest step or max. @default 1 */
  step?: number | 'any'
  /** The value in words, shown after the track and read as the value: `value => value + ' s'`. Without it the number. */
  format?: (value: number) => string
  /** false leaves the value after the track out. It is still read. @default true */
  readout?: boolean
  /** 'fill' takes the width there is. Without it the part is 192 wide: a track of 146, a gap and the value. */
  width?: 'fill'
  disabled?: boolean
  /** The value is not accepted: a ring in the colour of an error around the thumb, and `aria-invalid`. */
  invalid?: boolean
  /** IDs of what names and describes the control, as a form field hands them over. */
  'aria-labelledby'?: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean | 'true' | 'false'
}

export interface SliderOptions extends SliderBase {
  /** The ID of the input, so that a label can point at it. */
  id?: string
  /** The accessible name, where no label points at the input. */
  label?: string
  /**
   * Where the thumb stands. Present: the host owns it. The part shows it, hands each move to onChange and
   * moves only when you pass the new value, which you may correct or refuse. It is shown as it is, also
   * between two steps, and only kept inside min and max; input, words and form say the same, and nothing is reported or changed until it is moved.
   * Steps count from min, and max can be reached also when it is no step.
   */
  value?: number
  /** Where the thumb starts when the part keeps the value itself, without `value`. @default min */
  defaultValue?: number
  /** The name of the value in a form. A reset of the form brings the first value back and reports it. */
  name?: string
  /** Words under the track, the first at its start and the last at its end. They are not read. */
  marks?: readonly string[]
  /**
   * 'steps' is the wide track with a dot per step and a filled part up to the thumb, for a few levels
   * (ten at most). Without it the track is a thin line. @default the line
   */
  look?: 'steps'
  /**
   * The track upright, the lowest value at the bottom also in right to left: a line of 2 with a thumb of 16,
   * 160 high ('fill' takes the height there is). `marks` are left out, and `look` is for the track on its side.
   */
  vertical?: boolean
  /** Called while the thumb moves, by pointer, touch or key. */
  onChange?: (value: number) => void
}

/**
 * One number on a track. It is a native range input: arrows, Page Up and Down, Home and End, touch and
 * the value in a form are the platform's, and right to left turns it. Put it into `formField` as
 * `control` for a label, a hint and an error; alone it takes `label`.
 */
export function slider(options: SliderOptions): Control<SliderOptions>
/** The step nearest to a value, inside min and max. */
export function snap(options: { min: number, max: number, step?: number | 'any' }, value: number): number
export const definition: Definition<SliderOptions>
export const defaults: { min: number, max: number, step: number }
