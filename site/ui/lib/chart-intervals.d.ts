export type Line = { label: string, values: readonly (number | null | undefined)[], color?: string }
export interface Intervals {
  /** Zero-based slot still in progress. */
  partialIndex?: number
  /** Sum the columns on the left scale. */
  stacked?: boolean
  overlayLine?: Line
  /** Half-open slot boundaries, including fractional hours. */
  bands?: readonly { from: number, to: number, label: string }[]
  target?: { value: number, label: string }
}
export function intervals(options: Intervals, series: readonly Line[], count: number): {
  layers: { base: number[], end: number[] }[]
  totals?: (number | null)[]
  keys: string[]
  notes: (i: number) => string[]
}
export function hours(labels: readonly string[]): boolean
