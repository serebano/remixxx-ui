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
