type Size = number | (() => number)
export interface SplitterOptions {
  label: string
  axis?: 'x' | 'y'
  reverse?: boolean
  min: Size
  max: Size
  get: () => number
  set: (size: number) => void
  reset: Size
}
export function splitter(options: SplitterOptions): HTMLDivElement
