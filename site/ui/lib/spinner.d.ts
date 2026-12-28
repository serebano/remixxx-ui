import type { Control, RootOptions } from './shell-types.js'

export interface SpinnerOptions extends RootOptions {
  /** What is going on: 'Checking'. Always the accessible name, read as a status when the spinner appears. */
  label: string
  /** Shows the label beside the mark. @default false */
  showLabel?: boolean
  /** Edge of the mark in CSS pixels. @default 16 */
  size?: number
}

/**
 * The busy mark alone: a turning arc with an accessible name and, unless asked for, no visible text.
 * With reduced motion the arc stands still. Status blocks and step lists draw the same mark themselves.
 */
export function spinner(options: SpinnerOptions): Control<SpinnerOptions>
