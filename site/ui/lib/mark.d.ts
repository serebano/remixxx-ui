import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface MarkOptions extends RootOptions {
  /** Square edge in CSS pixels. Every size has the shape of the Dock icon. Below 32 the light of `working` walks in steps. @default 32 */
  size?: number
  /** Only working repeats. Leaving it gathers the rays into the one x and lands the dot. @default 'rest' */
  state?: 'rest' | 'working' | 'done' | 'intro'
  /** Accessible image name. Omit beside visible text to make the mark decorative. */
  label?: string
  /**
   * `calligraphic` draws the earlier x instead: a creative alternative, never the app icon or the spinner unless a host
   * chooses it. It is a still picture, so `state` has no effect. Set it when the mark is made.
   */
  art?: 'calligraphic'
  /**
   * For `art`. The colours: ink, ivory and rose tiles with a dot of another colour, or mono. Without a shape the x
   * stands alone in ink, ivory, rose, or with `mono` and `current` in the colour of the text (`current` keeps the rose dot).
   * @default 'ink'
   */
  tone?: 'ink' | 'ivory' | 'rose' | 'mono' | 'current'
  /** For `art`. The tile behind the x. `maskable` is a square with the x inside the safe area. `none` is the x alone. @default 'rounded' */
  shape?: 'rounded' | 'square' | 'circle' | 'maskable' | 'none'
}

/**
 * The calligraphic alternative as the text of an SVG file, with the name of that file in assets/mark/calligraphic.
 * `small` is the bolder drawing for 16 and 24 px.
 */
export function calligraphic(options?: { tone?: MarkOptions['tone']; shape?: MarkOptions['shape']; small?: boolean }): { name: string; svg: string }

/**
 * The app icon as the text of an SVG file, with the name of that file in assets/mark.
 * Remixxx stands on white, Model on ink and Studio on rose. @default 'remixxx'
 */
export function appIcon(app?: 'remixxx' | 'model' | 'studio'): { name: string; svg: string }

/** Non-interactive. The mark never takes focus or handles keyboard input. */
export function mark(options?: MarkOptions): Control<MarkOptions>
export const definition: Definition<MarkOptions>

/**
 * The five drawings of the mark for a view of a part: three x of lines for motion, the filled outline of rest and the dot.
 * `cut` is the id of the ring that cuts the lines.
 */
export function drawing<Node>(h: (tag: string, props: Record<string, unknown> | null, ...kids: unknown[]) => Node, size: number, cut: string): Node[]
/**
 * The `ref` of an element that holds `drawing`: the waiting mark of a view. Work shorter than `timing.delay` shows
 * no mark. While it is in the page and in view it works on the one clock of all small marks. When the view drops a
 * mark that was seen, what the view put there is seen and answers in the same frame: the mark forms the icon over it
 * (400 ms), stands for `timing.hold` and leaves. Meanwhile it is out of the flow where it stood, takes no click and
 * no focus (`data-leaving="over"`), so nothing moves when it goes. Only an empty sign that takes its very place, such
 * as the tick of a button, waits behind it (`data-behind-mark`) and then fades in (`timing.fade`). A mark that
 * replaces a seen one in the same part and the same turn goes on at once, with no second delay. It leaves at once
 * with reduced motion over content, when the part around it is removed, in a hidden page, out of sight, or when the slot says that nothing was
 * completed: `data-mark-end="none"`, `data-state` error, failed, cancelled or stopped, `data-tone` error or failed,
 * or `aria-invalid`, on the new content, the parent or its parent. Returns what the view calls when it drops the mark.
 */
export function waiting(el: Element | null): (() => void) | undefined
/** Ends or starts the work of a mark that stays in the page. With `done` the promise is kept when the icon stands. */
export function settle(el: Element | null | undefined, state: 'working' | 'done'): Promise<void>
/**
 * Kept when the mark in or at `el` stands as the icon: at once at rest, in a hidden page, out of sight and once
 * it is removed. With reduced motion, after the fade.
 */
export function finished(el: Element | null | undefined): Promise<void>
/**
 * The end of a mark that then leaves, for a host that removes it by hand: the rays gather into the icon, it stands
 * for `timing.hold`, and the promise is kept. Kept at once when nothing was seen, and with `completed` false:
 * a failure, a cancel and a stop show no icon.
 */
export function finish(el: Element | null | undefined, completed?: boolean): Promise<void>
/**
 * The times of every waiting mark, in milliseconds, to set once at the start of an app.
 * `delay` (300): work shorter than this shows no mark. `hold` (120): how long the formed icon stands before a mark leaves.
 * `fade` (120): how long what takes its place fades in.
 */
export const timing: { delay: number; hold: number; fade: number }
/** The measures of the still mark in its box of 128. The arms are as thick as the dot is wide: `stroke` is twice `dot`. */
export const shape: { stroke: number; dot: number; hole: number; extent: number; thin: number }
