// Expand the host's ordered attempts into segments. An assignment is never a decision.
export function segments(state, labels, highlight, pending) {
  const links = new Map(), run = state.trial
  function add(id, from, to, options = {}) {
    links.set(id, { id, from, to, ...options })
  }
  const active = order => run ? { tone: 'on', order } : {}
  add('read', 'message', 'reading', active(0))
  add('name', 'reading', 'kinds', { header: true, ...active(1) })
  add('score', 'reading', 'difficulty', { header: true, ...(run?.score != null ? active(1) : {}) })
  const destinations = new Map(state.groups.flatMap(g => g.destinations.map(d => [d.id, d])))
  for (const from of ['kinds', 'difficulty', 'rules']) {
    for (const line of state[from]) {
      const d = destinations.get(line.to)
      if (!d) continue
      const tone = highlight?.includes(line.id) ? 'plan' : d.permission?.allowed === false ? 'off' : undefined
      add('in/' + line.id, from, 'criteria', { start: line.id, tone, lock: line.keep })
      const id = 'out/' + d.id
      if (!links.has(id) || tone === 'plan') add(id, 'criteria', 'destinations', { end: d.id, tone })
    }
  }
  if (pending && destinations.has(pending.to)) {
    const group = ['kinds', 'difficulty', 'rules'].find(key => state[key].some(row => row.id === pending.id))
    if (group) add('pending', group, 'destinations', { start: pending.id, end: pending.to, tone: 'plan' })
  }
  add('next', 'fallback', 'answer', { label: labels.next })
  if (!run) {
    add('yes', 'destinations', 'answer', { align: true, label: labels.answers })
    add('no', 'destinations', 'fallback', { align: true, label: labels.cannot })
  } else {
    let order = 2, direct = false, failed = false
    run.steps.forEach((step, i) => {
      const input = links.get('in/' + step.line)
      if (input) Object.assign(input, active(order++), { label: run.steps.length > 1 ? String(i + 1) : undefined })
      const first = step.attempts[0]
      if (!first || !destinations.has(first.destination)) return
      const start = first.destination, skipped = first.outcome !== 'answered'
      const tone = skipped ? 'skip' : 'on'
      add('out/' + start, 'criteria', 'destinations', { end: start, tone, order: order++ })
      if (skipped) {
        add('no/' + i, 'destinations', 'fallback', { start, header: true, tone, order: order++, label: !failed && labels.cannot })
        failed = true
        if (step.winner != null) Object.assign(links.get('next'), active(order++))
      } else if (step.winner === start) {
        add('yes/' + i, 'destinations', 'answer', { start, label: !direct && labels.answers, ...active(order++) })
        direct = true
      }
    })
  }
  return [...links.values()].map(link => ({ ...link, moving: link.order != null, dim: !!run && link.order == null && link.id !== 'pending' }))
}
