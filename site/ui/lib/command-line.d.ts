import type { Control, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

export interface CommandLineOptions extends RootOptions {
  /** The accessible name of the part: 'Command for the Admin Mac'. It is not shown. */
  label: string
  /** The line, as it is copied: 'rmx hub join-code'. Line breaks are kept in the copy and shown as they are; use the log block for output. */
  text: string
  /** Which line this is, for the host and for Chat. Set as data-source and handed to onCopy. It is not shown. */
  source?: string
  /** 'plain' has no box and is as wide as its words, for a value in a sentence or a footer, such as a build number. @default 'field' */
  look?: 'field' | 'plain'
  /** Accessible name of the button where 'Copy' alone does not say what is copied: 'Copy the build number'. */
  copyName?: string
  /** Copies for the host, for example through its own clipboard command. Omitted: the text goes to navigator.clipboard. A rejection says labels.failed. */
  onCopy?: (text: string, source: string | undefined) => void | Promise<void>
  labels?: Partial<Pick<Labels, 'copyText' | 'copied' | 'failed'>>
}

/**
 * One short line in the code font with a Copy button, for a command or a value a person takes elsewhere.
 *
 * Seen: the line in a quiet box as high as a control, the button at its end. A line longer than its place scrolls
 * sideways and never widens the page. The text can be selected, in part too.
 * Spoken: a group named by `label`. After a copy a status says labels.copied, and the button shows it for two
 * seconds; a copy that failed says labels.failed.
 * Keys: Tab reaches the line, which the arrow keys scroll, then the button.
 */
export function commandLine(options: CommandLineOptions): Control<CommandLineOptions>
