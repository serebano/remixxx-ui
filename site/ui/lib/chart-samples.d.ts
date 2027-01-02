export function distribution(label: string, segments: Parameters<typeof import('./desktop.js').stackedMeter>[1], tone?: 'neutral'):
  { name: string, bars: { title: string, flex: string, backgroundColor: string }[] }
export function runs(values: readonly (number | null | undefined)[], partialIndex?: number, connect?: boolean):
  { groups: number[][], tail?: number[] }
