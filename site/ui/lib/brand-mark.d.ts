import type { Definition } from './core.js'
import type { IconName } from './icons.js'
import type { Control, RootOptions } from './shell-types.js'

export interface BrandMarkOptions extends RootOptions {
  /** Host-approved image URL. The image fits inside the square without cropping or stretching. */
  src?: string
  /** Accessible name for a standalone mark. Omit beside a visible name to keep the mark decorative. */
  label?: string
  /** Fixed in both themes. @default 'white' */
  background?: 'white' | 'teal'
  /** Inset in CSS pixels. Use 0 for artwork that already has margins. @default 5 */
  padding?: 0 | 5
  /** Kit icon shown while the asset is missing, loading or unavailable. @default 'image' */
  fallback?: IconName
}

/** A non-interactive 42 px square. It never takes focus or handles keyboard input. */
export function brandMark(options: BrandMarkOptions): Control<BrandMarkOptions>
export const definition: Definition<BrandMarkOptions>
