import type { Control, RootOptions } from './shell-types.js'
import type { TypedAction } from './action-bar.js'

export interface StatusStripSegment {
  id: string
  /** The part, in the stronger ink: 'Engine'. */
  title: string
  /** Its state in a few words: 'Ready', '26.8 of 48 GB'. Digits have one width. */
  detail: string
  /** The colour of the dot. 'neutral' is grey. @default 'neutral' */
  tone?: 'ok' | 'active' | 'caution' | 'critical' | 'neutral'
  /** 0 to 1: a bar of 54 between the title and the detail. */
  fraction?: number
  /** Shows the dot. @default true, and false for a neutral part with a bar: the bar says it until the part runs short */
  dot?: boolean
  /** Stands at the far edge, after the free room, as Memory does. @default false */
  end?: boolean
  /**
   * How long the part keeps its place when the strip is too narrow: the higher, the later it gives way.
   * @default 3 for a part at the far edge, 2 for the first part, 1 for a part whose tone is 'caution' or 'critical', else 0
   */
  keep?: number
  /** Accessible name. @default title + ', ' + detail */
  name?: string
  /** The typed action of a press, as 'navigation.open'. Set as data-action and handed to onOpen. */
  action?: TypedAction['action']
  args?: TypedAction['args']
  /** Cannot be pressed. @default false */
  disabled?: boolean
  /** A press on this part, before onOpen of the strip. */
  onPress?: (event: MouseEvent) => void
}

export interface StatusStripOptions extends RootOptions {
  /** The accessible name of the strip: 'Status of this Mac'. */
  label: string
  segments: readonly StatusStripSegment[]
  /** A part was pressed: open the page that explains it. Without it a part can be pressed only when it has `onPress`. */
  onOpen?: (id: string, typed?: TypedAction) => void
}

/**
 * One line at the lower edge of a window that says how its parts are: a dot in the colour of the state, the
 * name, an optional bar and a few words. The same on every page.
 *
 * Seen: 30 high on the page colour with a hairline above. Parts stand from the start with a hairline between
 * them; parts marked `end` stand at the far edge. Nothing wraps and no word is cut.
 * Too narrow for all: parts give way one by one, the least kept first (`keep`) and of equals the one nearer the start. Each first loses
 * its words, which stay in its tooltip and its spoken name; when every part is short, parts leave in the same order. The last one stays.
 * Spoken: a group named by `label`; each part is a button named 'Engine, Ready'. Colour is never the only sign:
 * the words say the state.
 * Keys: Tab through the parts that can be pressed; Enter and Space open.
 */
export function statusStrip(options: StatusStripOptions): Control<StatusStripOptions>

/** What each part shows in `room`: the rule of the strip, without a document. `keep` as in StatusStripSegment. */
export function fitParts(parts: readonly { full: number; short: number; keep: number }[], room: number): ('full' | 'short' | 'away')[]
