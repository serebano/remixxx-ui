export function distribution(label, segments, tone) {
  const visible = segments.filter(s => Number.isFinite(s.value) && s.value > 0)
  // Normalize to fill the track even if the fractions add up to less than one.
  const peak = visible.reduce((max, s) => Math.max(max, s.value), 0)
  return {
    name: [label, ...visible.map(s => s.description)].join(', '),
    bars: visible.map(({value, color, description}) => ({
      title: description, flex: value / peak + ' 1 0%', backgroundColor: tone === 'neutral' ? 'var(--ui-tertiary)' : color
    }))
  }
}

// Split at the running interval so it never contributes to the completed area.
export function runs(values, partialIndex, connect = false) {
  const groups = []
  let current = [], tail
  for (let i = 0; i < values.length; i++) {
    if (!Number.isFinite(values[i])) {
      if (!connect) current = []
      continue
    }
    if (i === partialIndex) {
      tail = [...current.slice(-1), i]
      current = []
    }
    if (!current.length) groups.push(current)
    current.push(i)
  }
  return { groups, tail }
}
