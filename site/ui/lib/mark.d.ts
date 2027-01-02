import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface MarkOptions extends RootOptions {
  /** Square edge in CSS pixels. Every size has the shape of the Dock icon. Below 32 the light of `working` walks in steps. @default 32 */
  size?: number
  /** Only working repeats. Leaving it gathers the rays into the one x and lands the dot. @default 'rest' */
  state?: 'rest' | 'working' | 'done' | 'intro'
  /** Accessible image name. Omit beside visible text to make the mark decorative. */
  label?: string
}

/** Non-interactive. The mark never takes focus or handles keyboard input. */
export function mark(options?: MarkOptions): Control<MarkOptions>
export const definition: Definition<MarkOptions>

/**
 * The five drawings of the mark for a view of a part: three x of lines for motion, the filled outline of rest and the dot.
 * `cut` is the id of the ring that cuts the lines.
 */
export function drawing<Node>(h: (tag: string, props: Record<string, unknown> | null, ...kids: unknown[]) => Node, size: number, cut: string): Node[]
/**
 * The `ref` of an element that holds `drawing`: the mark works while the element is in the page and in view,
 * on the one clock of all small marks. Returns what stops it, as the clean-up of a ref.
 */
export function waiting(el: Element | null): (() => void) | undefined
/** Ends or starts the work of such a mark that stays in the page: `done` gathers the rays into the one x. */
export function settle(el: Element | null | undefined, state: 'working' | 'done'): void
