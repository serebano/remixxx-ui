import type { Control, RootOptions } from './shell-types.js'

export interface SizeStep<Value = string> {
  /** What the host gets when it is chosen: 'compact'. */
  value: Value
  /** The tooltip of the bar: 'Compact'. */
  label: string
  /** The accessible name. @default label */
  name?: string
}

export interface SizeStepsOptions<Value = string> extends RootOptions {
  /** The accessible name of the group: 'Monitor size'. */
  label: string
  /** The sizes from the smallest, drawn as bars that grow. Made for three. */
  steps: readonly SizeStep<Value>[]
  /** The chosen size. */
  value: Value
  /** Another size was chosen. The host hands the new `value` back in update. */
  onChange?: (value: Value) => void
  /** Shown dimmed and not changed. @default false */
  disabled?: boolean
}

/**
 * A few sizes of one thing as bars that grow, as in the head of a small monitor window.
 *
 * Seen: bars 9 wide and 4, 8 and 12 high in a row of 14, 2 apart, on a rounded ground; the chosen one in the ink of
 * the page, the others dim. Each bar shows its label on hover.
 * Spoken: a radio group named by `label`; each bar is a radio button named by `name` or `label`, with its state.
 * Keys and pointer: a press chooses. One Tab stop, on the chosen bar; the arrows move the choice and wrap, Home and
 * End go to the first and the last. Nothing moves at rest.
 */
export function sizeSteps<Value = string>(options: SizeStepsOptions<Value>): Control<SizeStepsOptions<Value>>
