import type { Definition } from './core.js'
import type { Control, DomContent, RootOptions } from './shell-types.js'

export interface LinkEdge {
  /** The data-node of the thing the line starts at, and of the one it ends at. A pair with a missing end is not drawn. */
  from: string
  to: string
  /** Work flows here now: the line is heavier and in the colour of a link. @default false */
  active?: boolean
  /** The way is only possible: short dashes while it is not active. @default false */
  dashed?: boolean
}

export interface LinkLinesOptions<Content = DomContent> extends RootOptions {
  /** The accessible name of the group, 'Who asks and which Mac answers'. */
  label?: string
  /** The content of each column, in order. Mark each thing that a line reaches with data-node="its id". */
  columns: readonly Content[]
  edges: readonly LinkEdge[]
  /** The columns as a CSS grid template, 'minmax(0, 1fr) 220px minmax(0, 2fr)'. @default equal columns that stack in a narrow place */
  template?: string
}

/**
 * Columns of things of the host and lines between the ones that belong together, as from who asks over a hub to who
 * answers. Side by side a line goes from the end of one thing to the start of the other; stacked, from its bottom to the
 * top of the other. The lines are decoration and are silent: say in the things themselves what is connected.
 * Motion: none. The lines are measured after each render and when the size changes, never on a clock.
 * Styles: link-lines.css.
 */
export function linkLines(options: LinkLinesOptions): Control<LinkLinesOptions>
export const definition: Definition<LinkLinesOptions<any>>
/** The curve between two boxes in the coordinates of `base`, as the `d` of a path. */
export function linkPath(a: DOMRectReadOnly, b: DOMRectReadOnly, base: DOMRectReadOnly): string
