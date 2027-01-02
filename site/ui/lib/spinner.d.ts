import type { Control, RootOptions } from './shell-types.js'

export interface SpinnerOptions extends RootOptions {
  /** What is going on: 'Checking'. Always the accessible name, read as a status when the spinner appears. */
  label: string
  /** Shows the label beside the mark. @default false */
  showLabel?: boolean
  /** Edge of the mark in CSS pixels. @default 16 */
  size?: number
  /** `done` gathers the rays into the one x with its dot, for a spinner that stays when the work ends. @default 'working' */
  state?: 'working' | 'done'
}

/**
 * The busy mark alone: Mark at work, twelve thin rays with a light that walks around them, with an accessible
 * name and, unless asked for, no visible text. Every part of the library that waits draws this same mark.
 * Without script it is the still x.
 */
export function spinner(options: SpinnerOptions): Control<SpinnerOptions>
