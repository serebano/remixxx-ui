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
 * them; parts marked `end` stand at the far edge. Nothing wraps: the parts from the start are cut at their far edge, and the parts at the end stay whole.
 * Spoken: a group named by `label`; each part is a button named 'Engine, Ready'. Colour is never the only sign:
 * the words say the state.
 * Keys: Tab through the parts that can be pressed; Enter and Space open.
 */
export function statusStrip(options: StatusStripOptions): Control<StatusStripOptions>
