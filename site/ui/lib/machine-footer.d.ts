import type { Control, RootOptions } from './shell-types.js'

export interface MachineMeter {
  id: string
  /** Three letters in a column of 30: 'RAM', 'CPU', 'GPU'. */
  label: string
  /** 0 to 1: how much is in use. */
  fraction: number
  /** 0 to 1: a line on the bar, for the limit under which shared jobs start. */
  marker?: number
  /** The figure at the end, in a column of 94: '26.8 / 48 GB', '12% / 14 cores'. '—' while there is none. */
  reading: string
  /** The colour of the bar. 'none' is grey, for a meter without a reading. @default 'ram' */
  tint?: 'ram' | 'cpu' | 'gpu' | 'none'
  /** Accessible name. @default label + ', ' + reading */
  name?: string
  /** A tooltip with more: what the app itself uses, what is kept free. */
  title?: string
}

export interface MachineSharing {
  /** 0 to 100: how much of this Mac is shared. */
  level: number
  /** Up to here the slider is green. */
  greenMax: number
  /** Up to here it is yellow; above it is red. */
  yellowMax: number
  /** Shown and not changed: while a value is saved, or for a Mac that only reads. @default false */
  locked?: boolean
  /** A word or two at the end of the sharing line: 'Sharing', 'Hub offline'. */
  summary?: string
  /** A sentence for the tooltip of the slider and of the summary. */
  detail?: string
}

export interface MachineFooterLabels {
  /** After the name, in the accessible name of the row. @default 'machine details' */
  details?: string
  /** @default 'Sharing' */
  sharing?: string
  /** The accessible name of the slider. @default 'How much of this Mac to share' */
  share?: string
  /** @default 'percent' */
  percent?: string
  /** Shown in place of the summary while the slider is held. @default 'Release to save' */
  release?: string
  /** The spoken names of the three zones. @default green, yellow, red */
  zones?: { green?: string, yellow?: string, red?: string }
}

export interface MachineFooterOptions extends RootOptions {
  /** The name of the Mac. A long name is cut with an ellipsis. */
  name: string
  /** The colour of the dot: 'ok' green, 'caution' yellow, 'critical' red, 'neutral' grey as while connecting. @default 'neutral' */
  tone?: 'ok' | 'caution' | 'critical' | 'neutral'
  /** The state in a sentence, for the tooltip and the description of the row: 'Engine online. Connected to the Hub.' It also stands in place of the slider when there is no `sharing` and no `unavailable`. */
  connection?: string
  /** A few words at the end of the closed row and in place of the summary, such as a save that failed. While the slider is held the row shows its percent. */
  note?: string
  /** Present: the host owns whether the meters are shown, and changes it in onExpandedChange. Omitted: the part keeps it itself. */
  expanded?: boolean
  /** Open at first, for a part that keeps the state itself. @default false */
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  /** One line above the meters: 'v0.1.74 · 75 · up 2h 4m'. */
  metadata?: string
  /** The meters of the open part, in order. Leave them out while the engine does not answer. */
  meters?: readonly MachineMeter[]
  /** The sharing slider. Omitted: `unavailable` is shown in its place. */
  sharing?: MachineSharing
  /** What stands in place of the slider without `sharing`: 'Sharing controls unavailable'. */
  unavailable?: string
  /** The slider was released on another level. The host saves it and hands back the new `sharing`. */
  onShare?: (level: number) => void
  labels?: MachineFooterLabels
}

/**
 * This Mac at the foot of a sidebar: a row with its state and name that opens its meters, and the slider that
 * sets how much of the Mac is shared.
 *
 * Seen: a row of 30 with a dot of 8 and a chevron. Open: one line of version and uptime, a meter line of 16 for each
 * meter, and 'Sharing 40%' with a summary. The slider is 24 high: a track of 6 in green, yellow and red, dimmed past
 * the level, with a thumb of 13 in the colour of its zone.
 * Spoken: the row is a button with aria-expanded, named 'Name, machine details' and described by `connection`. Each
 * meter is an image named 'RAM, 26.8 / 48 GB'. The slider says '40 percent, green': the zone is never colour alone.
 * Keys and pointer: dragging or the arrow keys move the slider and nothing is saved until the release, which calls
 * onShare once. Escape, or leaving the slider, puts the saved level back.
 */
export function machineFooter(options: MachineFooterOptions): Control<MachineFooterOptions>
