import { check } from './chart-plots.js'

export const hours = labels => labels.length === 24 && labels.every((label,i) => label === String(i).padStart(2,'0') + ':00')

// The overlaid line and the target share the scale but never take a slot or enter a total.
export function intervals({stacked, partialIndex, bands = [], target, overlayLine}, series, count) {
  const named = item => typeof item?.label === 'string' && item.label.trim()
  check(partialIndex === undefined || (Number.isInteger(partialIndex) && partialIndex >= 0 && partialIndex < count), 'partial index')
  check(stacked === undefined || typeof stacked === 'boolean', 'stacked')
  check(Array.isArray(bands) && bands.every(b => named(b) && Number.isFinite(b.from) && Number.isFinite(b.to)
    && b.from >= 0 && b.from < b.to && b.to <= count), 'band')
  check(target === undefined || (named(target) && Number.isFinite(target.value)), 'target')
  check(overlayLine === undefined || (named(overlayLine) && Array.isArray(overlayLine.values)
    && overlayLine.values.length === count && overlayLine.values.every(v => v == null || Number.isFinite(v))), 'overlay line')
  const keys = [...new Set(bands.map(b => b.label))]
  const notes = i => [...new Set(bands.filter(b => b.from < i + 1 && b.to > i).map(b => b.label)),
    ...(i === partialIndex ? ['Now, so far'] : [])]
  const layers = []
  if (!stacked) return {keys, notes, layers}
  const totals = Array(count).fill(null), positive = Array(count).fill(0), negative = Array(count).fill(0)
  for (const s of series) {
    check(s.side !== 'right', 'right scale in stack')
    const base = [], end = []
    s.values.forEach((v,i) => {
      if (!Number.isFinite(v)) return
      const offsets = v < 0 ? negative : positive
      base[i] = offsets[i]
      end[i] = offsets[i] += v
      totals[i] = (totals[i] ?? 0) + v
      check(Number.isFinite(end[i]) && Number.isFinite(totals[i]), 'stack total')
    })
    layers.push({base,end})
  }
  return {keys, notes, layers, totals}
}
