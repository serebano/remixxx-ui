import type { Control, DomContent, RootOptions } from './shell-types.js'

export interface CodeCheckOptions<Content> extends RootOptions {
  /** What to compare with, above the characters and the accessible name of the part: 'Check on the other Mac'. */
  label: string
  /** The characters, as they are: '7F3A'. Four by design; more wrap where the part is narrow. */
  code: string
  /** The two answers under the characters, for the side that decides: Refuse and Allow. One item or several. */
  actions?: Content | readonly Content[]
}

/**
 * A few large characters to compare with those shown on another device, before a request there is allowed.
 *
 * Seen: one word in the fixed-width type, 40 px, where 0 and O differ. A press selects all of it and nothing else.
 * Spoken: a group named by `label`, then each character by itself ('7, F, 3, A'), never the word or a number.
 * It is not a live region: a code does not change while it is compared. Say a new one with a status of the host.
 * Size: the width there is. `actions` wrap under the characters.
 */
export function codeCheck(options: CodeCheckOptions<DomContent>): Control<CodeCheckOptions<DomContent>>
