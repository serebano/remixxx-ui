import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { ActionButton, TypedAction } from './action-bar.js'

export interface Fact<Content> {
  id: string
  /** The name of the fact, in the muted ink: 'Address'. */
  label: string
  /** Text, or a node of the host: a link, a code value, a pill. */
  value: Content
  /** A small button at the end of the row, on the baseline of the first line of the value. */
  action?: ActionButton
}

export interface FactListOptions<Content> extends RootOptions {
  /** Accessible name of the list. Omit when a heading before it already names it. */
  label?: string
  facts: readonly Fact<Content>[]
  /** Width of the labels in CSS pixels: label and value then stand side by side in a narrow place too, such as a card of 296. */
  columns?: number
  onAction?: (fact: string, action: string, typed?: TypedAction) => void
}

/**
 * Rows of label and value, as a description list. Labels share one column as wide as the longest. A row
 * with a button is as high as a row without one. Where the list is narrower than 520 px each value stands
 * under its label, unless `columns` is set. Long values wrap anywhere, so an address or a path never widens the page.
 */
export function factList(options: FactListOptions<DomContent>): Control<FactListOptions<DomContent>>
