import type { Definition } from './core.js'
import type { IconName } from './icons.js'
import type { Control, RootOptions } from './shell-types.js'

export interface ResourceCardItem {
  id: string
  /** 'Memory', 'CPU', 'GPU'. */
  label: string
  glyph?: IconName
  /** The colour of the bar. @default ram, cpu, gpu in turn */
  tint?: 'ram' | 'cpu' | 'gpu'
  /**
   * The part in use now, the part left to other Macs at the chosen level, and the whole, in one unit. Give all three or none: a card
   * without them has no bar and says no numbers, only its rule, its reading and its sentence.
   */
  used?: number
  shared?: number
  total?: number
  unit?: string
  /** A limit on the same scale, drawn as a mark on the bar. */
  limit?: number
  /** The rule in large type, 'up to 51 GB', with a caption beside it, 'per shared job'. `zone` colours the rule. */
  value?: string
  caption?: string
  zone?: 'green' | 'yellow' | 'red'
  /** Numbers under the bar, for the eye: '38.4 of 128 GB'. The bar says them itself. */
  reading?: string
  /** One plain sentence about the rule. */
  say?: string
  /** The name of the bar in place of the one the part makes from the numbers. */
  name?: string
}

export interface ResourceCardsOptions extends RootOptions {
  /** The accessible name of the group: 'What this Mac shares'. */
  label: string
  items: readonly ResourceCardItem[]
  /** What the tones of the bars mean. */
  legend?: readonly { tone: 'used' | 'shared' | 'limit' | 'free', label: string }[]
  /** The jobs that fit at the chosen level, and those that do not. */
  fits?: readonly { id: string, name: string, ok: boolean, detail?: string }[]
  fitsTitle?: string
  labels?: { of?: string, used?: string, shared?: string, limit?: string, legend?: string, fits?: string, fitsYes?: string, fitsNo?: string }
}

/**
 * What a Mac has and what it leaves to others: a card for each resource with a bar of the part in use, the part for other Macs and
 * the limit as a mark; a legend; and the jobs that fit, each with a mark that is also said in words. Nothing can be pressed.
 * Each bar is one picture with all its numbers in its name.
 * Seen: three cards in a row, one column under 520; the rule 20 px; bars of 8. Styles: resource-cards.css.
 */
export function resourceCards(options: ResourceCardsOptions): Control<ResourceCardsOptions>
export const definition: Definition<ResourceCardsOptions>
