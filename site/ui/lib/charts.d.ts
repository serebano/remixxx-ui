import type { Intervals, Line } from './chart-intervals.js'
import type { BarListProps, FunnelProps, HeatmapProps, HistogramProps } from './chart-plots.js'
export type { BarListProps, FunnelProps, HeatmapProps, HistogramProps }

interface ChartHeader {
  /** Compact name shown in the selector. */
  label: string
  /** A primary reading followed by its interpretation. */
  headline: string
  note: string
  unit?: string
  /** Shown instead of the plot when every list of the data is empty. Default: No data yet. */
  empty?: string
  /** Height of the plot's frame in CSS pixels, 60 to 1000. Default: between 116 and 175, by the width of the chart. */
  height?: number
  /**
   * false: without the 'View data' disclosure and its table. Only where the page shows the same figures elsewhere:
   * a chart with a cursor still reads each point by keys. Default: true.
   */
  table?: boolean
  /**
   * 'title': the header is one line, 'label · note' at the start and the chosen point at the far end in the colour of
   * the series ('9:12 · 4', or `read(index).headline`). The headline is not shown. Default: 'reading', the headline over the note.
   */
  header?: 'reading' | 'title'
}
/** The point that is read under a plot with a cursor. */
interface Reading {
  /** Name of the cursor. Default: Inspect data point. */
  cursorLabel?: string
  /** The point chosen at the start. Default: the last one. */
  selected?: number
  /** Your own words for a point: the headline and the note over the plot, and the text spoken for the cursor. */
  read?: (index: number) => { headline?: string, note?: string, text?: string }
  /** A key or the pointer chose another point. */
  onSelect?: (index: number) => void
}
type Series = ChartHeader & { labels: string[], values: number[] }
type Samples = (number | null)[]
type Plot = ChartHeader & Reading & Pick<Intervals, 'partialIndex' | 'partialMarker'> & { labels: string[], values: Samples }
type Matrix = ChartHeader & { rows: string[], columns: string[], matrix: number[][] }
export type ChartSpec =
  | (ChartHeader & { kind: 'rings' | 'gauge', labels: string[], values: (number | null)[], goals: number[] })
  | (Plot & { kind: 'line' | 'area', smooth?: false })
  | (Series & Pick<BarListProps, 'share' | 'cursorLabel' | 'tone'> & { kind: 'ranked' })
  | (Series & Pick<FunnelProps, 'cursorLabel'> & { kind: 'funnel' })
  | (ChartHeader & Pick<HistogramProps, 'edges' | 'values' | 'rangeUnit' | 'formatEdge' | 'cursorLabel'> & { kind: 'histogram' })
  | (Plot & Intervals & { kind: 'columns', comparison?: Samples, legend?: [string, string] })
  | (ChartHeader & Reading & Intervals & { kind: 'columns', labels: string[], series: readonly Line[] })
  | (Series & { kind: 'radar', comparison?: number[], legend?: [string, string] })
  | (Plot & Intervals & { kind: 'stacked', comparison: Samples, legend?: [string, string] })
  | (ChartHeader & { labels: string[], kind: 'stages', start: number, sequence: [stageIndex: number, minutes: number][] })
  | (Matrix & Pick<HeatmapProps, 'columnNames' | 'numbers' | 'cursorLabel'> & { kind: 'heatmap' | 'calendar' })
  | (Matrix & { kind: 'sankey' })
  | (ChartHeader & { kind: 'scatter', axes: [string, string], points: [number, number][] })
/** A single chart or a locally selectable set of related charts. */
export function chart(specs: ChartSpec | readonly ChartSpec[], variantIndex?: number): HTMLElement

export interface XYSeries {
  label: string
  /** Numeric samples in any order. Last reading wins at a repeated x. */
  points: readonly (readonly [x: number, y: number])[]
  side?: 'left' | 'right'
  /** Optional six-digit hex to match an external series picker. */
  color?: string
}
export interface SparseAxis {
  unit?: string
  /** Minimum extent. Outlying samples extend the bounds instead of being clipped. */
  domain?: readonly [min: number, max: number]
}
export interface SparseOptions {
  height?: number
  /** The name of the chart as a one-line header: it stands at the start and the chosen sample at the far end ('9:12 · 0.04 s'). The readout under the plot is not shown then. */
  title?: string
  /** false: without the 'View data' disclosure and its table, where the page shows the same figures elsewhere. The cursor still reads each sample by keys. Default: true. */
  table?: boolean
  legend?: boolean
  /** Fractional digits in the sample readout, from 0 to 12. Defaults to 4. */
  digits?: number
  formatX?: (value: number) => string
  left?: SparseAxis
  right?: SparseAxis
}
/** Join each series' actual samples on a shared numeric x axis. Missing values
 * stay absent in the readout and table. Fewer than two distinct x values
 * across all series displays the pending message. */
export function sparseLines(axis: string, series: readonly XYSeries[], pending: string, options?: SparseOptions): HTMLElement
