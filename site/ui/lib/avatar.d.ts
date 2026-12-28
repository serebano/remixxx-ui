import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { Definition } from './core.js'

export interface AvatarOptions<Content = DomContent> extends RootOptions {
  /** The name the initials come from: the first letters of its first and last word, or the first two of one word. */
  name?: string
  /** Your own letters in place of those of `name`. */
  initials?: string
  /** An icon in place of the letters, as `icon('plus')` before a row that adds an account. It takes its size from `size`. For a quiet disc add `tone: 'neutral'`. */
  icon?: Content
  /** A picture over the initials. It fills the disc and is cut to it. When it does not load, the initials show. */
  src?: string
  /** Anything that stays the same for one person or thing, such as an ID: it chooses one of twelve colours. Without it the disc is green. */
  colorKey?: string | number
  /** 'neutral' is a quiet disc with the ordinary text colour, as for a count such as '+3'. `colorKey` is then not used. */
  tone?: 'neutral'
  /** A colour of your own for the disc, under white letters. It wins over `colorKey`. For a quiet disc use `tone`. */
  fill?: string
  /** Width and height in px. From 40 on the letters are lighter. @default 18 */
  size?: number
  /** Spoken name. Without it the avatar is hidden from speech, for the usual place beside a written name. */
  label?: string
}

/**
 * The picture of a person or a thing, or initials on a coloured disc. This is the object form; `avatar(initials, size, fill)`
 * of the main entry stays as it is and draws the same disc.
 */
export function avatar(options: AvatarOptions): Control<AvatarOptions>
export const definition: Definition<AvatarOptions>
export function initialsOf(name: string | undefined): string
/** The hue of a key in degrees, one of twelve. */
export function hueOf(key: string | number): number
