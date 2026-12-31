import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface InsightCardOptions<Content> extends RootOptions {
  /** The accessible name of the card, where the headline alone does not say what it is: 'Routing insight'. */
  label?: string
  /** A small line above the headline, in cyan: 'Routing insight · 24h'. */
  kicker?: string
  /** The finding, in 23 on up to two lines: 'Settings · 4 calls'. */
  headline: Content
  /** One line under it: '0 remote responses · 0 unpriced'. */
  caption?: Content
  /** The address of a picture for the upper 190 of the card. It is decoration: it has no name and is not read. */
  art?: string
  /** Level of the heading. @default 3 */
  level?: 2 | 3 | 4 | 5 | 6
  /** The one button, white: 'Compare routes →'. */
  action?: {
    label: string
    /** Accessible name where the label has a sign in it: 'Compare routes'. */
    name?: string
    action?: TypedAction['action']
    args?: TypedAction['args']
    onPress?: (typed?: TypedAction) => void
  }
}

/**
 * One finding of a page on a dark picture card with a single button.
 *
 * Seen: 304 high with a corner of 16, navy in the light and the dark theme. The picture fills the upper part and
 * fades into the navy. The words are white: a cyan line, the headline in 23, one line of detail and a white button.
 * Spoken: a section with a heading of `level`. The picture is silent.
 */
export function insightCard(options: InsightCardOptions<DomContent>): Control<InsightCardOptions<DomContent>>
