import type { Control, RootOptions } from './shell-types.js'

export interface PanelCard {
  /** What happens, in a few words: 'Paused by you'. */
  title: string
  /** 0 to 1: a thin bar under the title, for work with a known end. */
  progress?: number
  /** Smaller lines under it, one per entry: 'Shared jobs wait', '2 waiting in line'. */
  detail?: string | readonly string[]
  /** The words of the one button: 'Resume'. Omitted: no button. */
  action?: string
  /** The button is shown and cannot be pressed. @default false */
  disabled?: boolean
  /** A strip at the start of the card: 'caution' for a thing to look at, 'critical' for a failure, 'link' for a step to take. Omitted: no strip. */
  tone?: 'caution' | 'critical' | 'link'
}

export interface PanelMeter {
  id: string
  /** In a column of 50: 'Memory', 'GPU', 'CPU'. */
  label: string
  /** 0 to 1: everything in use. */
  fraction: number
  /** 0 to 1: the part of it that the app itself uses, drawn solid; the rest of `fraction` is drawn lighter, as other apps. Omitted: all of it is solid. */
  own?: number
  /** The figure at the end, in a column of 86: '26.8 of 48 GB', '12%'. '—' while there is none. */
  reading: string
  /** The colour of the bar. 'none' is grey, for a meter without a reading. @default 'ram' */
  tint?: 'ram' | 'cpu' | 'gpu' | 'none'
  /** Accessible name. @default label + ', ' + reading */
  name?: string
  /** A tooltip with more. */
  title?: string
}

export interface PanelLine {
  id: string
  /** The words at the start: 'Nothing waiting'. Cut with an ellipsis. */
  start: string
  /** The words at the far end, never cut: '12 made today'. */
  end?: string
  /** 'caution' colours the line as a warning: 'May sleep on battery'. */
  tone?: 'caution'
  title?: string
}

export interface MachinePanelOptions extends RootOptions {
  /** The accessible name of the panel: 'Remixxx status'. */
  label: string
  /** The thing that needs a look, with at most one button. null or omitted: no card. */
  card?: PanelCard | null
  /** The button of the card was pressed. */
  onAction?: () => void
  /** A small title over the meters: 'This Mac'. */
  title?: string
  meters?: readonly PanelMeter[]
  /** The two names under the meters, for the solid and the lighter part; null for none. @default ['Remixxx', 'Other apps'] */
  legend?: readonly [string, string] | null
  /** One small line under the legend: 'Disk 61% full · Not hot · On power'. */
  note?: string
  /** Lines of plain words under it: what waits and what was made today, the Hub. */
  lines?: readonly PanelLine[]
}

/**
 * What the app does and this Mac, as in the panel under the icon of the menu bar.
 *
 * Seen: a card in the colour of a control with a strip of 3 in its tone, a title in 13, smaller lines and one button;
 * a title in 11; meter lines of 16 with a bar of `--rx-meter-size`, solid for the app, `--rx-meter-other` for other
 * apps and `--rx-meter-track` for what is free; a legend; lines of 12.
 * Spoken: a group named by `label`. The card is a group named by its title. Each meter is an image named
 * 'Memory, 26.8 of 48 GB'; the legend is not spoken, so say the split in `name` or `title` where it matters.
 * Nothing moves and nothing is measured: the host hands new values in update.
 */
export function machinePanel(options: MachinePanelOptions): Control<MachinePanelOptions>
