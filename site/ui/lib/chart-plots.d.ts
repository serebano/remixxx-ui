import type { Definition, H } from './core.js'

interface PlotOptions {
  /** Names the chart and its tab stop. */
  label: string
  /** Name of the tab stop, when it should say more than the label. */
  cursorLabel?: string
  unit?: string
  /** Shown while there is nothing to draw. Default: No data yet. */
  empty?: string
  /** false leaves the data table under the chart out. */
  table?: boolean
  id?: string
  className?: string
}
export interface BarListProps extends PlotOptions {
  labels: readonly string[]
  /** One value from 0 for each label. */
  values: readonly number[]
  /** Print the share of the total beside each value. The tooltip and the table always have it. */
  share?: boolean
  tone?: 'neutral'
}
export interface HeatmapProps extends PlotOptions {
  rows: readonly string[]
  columns: readonly string[]
  /** One list for each row, with one value from 0 for each column. */
  matrix: readonly (readonly number[])[]
  /** How many columns are named, or all of them. Default: the first and the last. Without room only those two stay. */
  columnNames?: number | 'all'
  /** Write the value into each cell and at the ends of the scale. Without room only the tooltip and the table have it. */
  numbers?: boolean
}
export interface FunnelProps extends PlotOptions {
  /** The steps in their order. Each is compared with the first one and with the one before it. */
  labels: readonly string[]
  values: readonly number[]
}
export interface HistogramProps extends PlotOptions {
  /** Where the ranges begin and end, from low to high: one more than there are values. All columns have one width. */
  edges: readonly number[]
  /** How much is in each range, counted by the caller. */
  values: readonly number[]
  /** Unit of the edges. `unit` is the one of the values. */
  rangeUnit?: string
  /** Your own words for an edge. Without them it has two digits, or more where two edges would read the same. */
  formatEdge?: (edge: number) => string
}
/** One kind of chart. `i` counts the marks, p are its props. */
interface Part {
  kind: string
  name: string
  check(p: any): void
  /** Rows and columns of its marks. */
  size(p: any): readonly number[]
  /** The words of a mark: its name, its value and what they are compared with. */
  read(p: any, i: number): readonly string[]
  /** Grid areas of the mark and of its tooltip, and the side the tooltip stands on. */
  place(p: any, i: number): { mark: string, tip: string, side: string }
  table(p: any): { headers: readonly string[], rows: readonly (readonly string[])[] }
  draw(p: any, h: H<any>, read: (className: string, style?: object) => any): any
  marks(p: any, h: H<any>): any
}
export const bars: Part
export const cells: Part
export const steps: Part
export const ranges: Part
export function figure(part: Part): Definition<any>
export function plot(part: Part): (props: any, h: H<any>, self: any) => any
