import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface MarkOptions extends RootOptions {
  /** Square edge in CSS pixels. Every size has the shape of the Dock icon. @default 32 */
  size?: number
  /** Only working repeats. Leaving it finishes the turn and lands the dot. @default 'rest' */
  state?: 'rest' | 'working' | 'done' | 'intro'
  /** Accessible image name. Omit beside visible text to make the mark decorative. */
  label?: string
}

/** Non-interactive. The mark never takes focus or handles keyboard input. */
export function mark(options?: MarkOptions): Control<MarkOptions>
export const definition: Definition<MarkOptions>
