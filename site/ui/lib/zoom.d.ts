import type { Control, RootOptions } from './shell-types.js'

export interface ZoomChange {
  /** The size in percent, one of zoomSteps(). */
  percent: number
  /** The size is the smallest or the largest step. */
  atLimit: boolean
}

export interface ZoomStateOptions {
  /** The size to start from. Another size becomes the nearest step; 125 becomes 130. @default 100 */
  percent?: number
  /** Puts a size in place, once: the host of an app zooms its views and sets --ui-zoom on the root. Without it the page is zoomed here, on `root`. */
  apply?: (percent: number) => void
  /** The size changed, by a key, a call or the control. Not called for `sync`. */
  onChange?: (percent: number) => void
  /** What is zoomed when there is no `apply`. @default the document element */
  root?: HTMLElement
  /** false: no keys are heard here, for a host whose menu has Zoom In, Zoom Out and Actual Size. @default true */
  keys?: boolean
  /** Where the keys are heard. @default the document */
  keysOn?: EventTarget
}

export interface ZoomState {
  readonly percent: number
  readonly atLimit: boolean
  /** To a size. false where nothing changed: the same step, or past the last one. */
  set(percent: number): boolean
  /** One step larger, as Command with + or =. */
  in(): boolean
  /** One step smaller, as Command with -. */
  out(): boolean
  /** Back to 100, as Command with 0. */
  reset(): boolean
  /** The host changed the size itself, as from its menu or another window: the state takes it over and does not apply it again. */
  sync(percent: number): boolean
  /** Called after every change, with the size and whether it is a last step. Returns what stops it. */
  subscribe(heard: (change: ZoomChange) => void): () => void
  listen(where?: EventTarget): () => void
  unlisten(): void
  destroy(): void
}

/** The steps in percent, from the smallest: 80 to 150 by 10. */
export function zoomSteps(): number[]
/** The step nearest to a size in percent; halfway goes up. */
export function zoomStep(percent: number): number
/** The step after (`by` 1) or before (`by` -1) a size; at the last step, that step. */
export function zoomNext(percent: number, by: 1 | -1): number

/**
 * The size of the whole interface: every element, not the text alone. One state for the keys, the menu, a settings row
 * and typed or spoken requests. At a last step nothing happens. --ui-zoom on the root says by how much the page is
 * zoomed, so what is measured against the window, such as the room for the window buttons, keeps its place.
 */
export function zoomState(options?: ZoomStateOptions): ZoomState

export interface ZoomControlOptions extends RootOptions {
  /** The size shown, in percent. @default 100 */
  percent?: number
  /** Another size was asked for. The host hands the new `percent` back in update. */
  onChange?: (percent: number) => void
  /** The accessible name of the group. @default 'Zoom' */
  label?: string
  /** The names of the three buttons. @default { out: 'Zoom Out', in: 'Zoom In', reset: 'Actual Size' } */
  labels?: { out?: string, in?: string, reset?: string }
  /** Shown dimmed and not changed. @default false */
  disabled?: boolean
}

/**
 * The size of the interface with a button at each side.
 *
 * Seen: a minus, the size as '100%' and a plus, in one row 24 high. The size has digits of one width. At the smallest
 * step the minus is dim, at the largest the plus, and at 100% the size is quiet text.
 * Spoken: a group named by `label`; the buttons are named Zoom Out, 'Actual Size, 110%' and Zoom In, and one that
 * does nothing at this size is marked disabled and keeps its place in the Tab order.
 * Keys and pointer: a press asks for the next step through onChange; the size puts 100% back. Nothing moves at rest.
 */
export function zoomControl(options?: ZoomControlOptions): Control<ZoomControlOptions>
