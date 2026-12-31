import type { Definition } from './core.js'
import type { Control, RootOptions } from './shell-types.js'

export interface TimelineRow {
  label: string
  /** Finite coordinates in the host's unit. Equal endpoints mark an event. */
  start: number
  end: number
  /** Applies to intervals only. Defaults to phase. */
  tone?: 'phase' | 'accent'
}

export interface TimelineOptions extends RootOptions {
  /** Visible title and accessible name of the figure. */
  label: string
  /** A finite increasing range containing every start and end. May be omitted for an empty list. */
  domain?: readonly [number, number]
  /** Displayed in the supplied order. No sorting, stacking or inferred durations. */
  rows: readonly TimelineRow[]
  /** Text to show instead of the chart when there are no rows. */
  empty: string
  /** Visible range beside the title. Defaults to the two formatted domain endpoints. */
  scale?: string
  /** Start coordinate in the host's unit, without any conversion by the library. */
  formatTime?: (time: number) => string
  /** Positive end minus start. Never called for a point event. */
  formatDuration?: (duration: number) => string
  /** Names for the visible legend and the spoken category of each row. */
  legend?: { phase: string, accent: string, event: string }
}

/** A read-only figure with a named list. No keyboard handlers or tab stops. */
export function timeline(options: TimelineOptions): Control<TimelineOptions>
export const definition: Definition<TimelineOptions>
