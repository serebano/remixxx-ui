import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface CapacityItem {
  id: string
  /** The name of the thing, 'Studio Mac'. */
  title: string
  /** The part in use and the whole, in one unit. */
  used: number
  total: number
  /** A CSS colour for its dot and bars. @default the colours of a chart, in turn */
  color?: string
  /** A few short facts under the bar: 'GPU 3.2 GB', '12 jobs · 40 images (1 h)'. */
  facts?: readonly string[]
  /** A fact that needs attention, after the others, in the colour of an error: '2 errors'. */
  alert?: string
  /** Accessible name of the card as a button. Without it the button is named by its text. */
  openLabel?: string
}

export interface CapacityCardsOptions extends RootOptions {
  /** The accessible name of the group: 'Memory by Mac'. */
  label: string
  items: readonly CapacityItem[]
  /** @default 'GB' */
  unit?: string
  /** How a number is written. @default whole numbers with separators */
  format?: (value: number) => string
  /** A card was pressed. Without it the cards are no buttons. */
  onOpen?: (id: string) => void
  /** Draw the bar of the whole also for one item. With two or more it is always drawn. @default false */
  whole?: boolean
}

/**
 * What each of several things holds and how much of it is in use: one bar with the share of each in the whole, then a
 * card for each with its name, its reading ('38 / 128 GB'), its own bar and a few facts. Give only numbers that were
 * measured; leave a thing out when its numbers are unknown. Nothing moves. Styles: capacity-cards.css.
 */
export function capacityCards(options: CapacityCardsOptions): Control<CapacityCardsOptions>
export const definition: Definition<CapacityCardsOptions>
