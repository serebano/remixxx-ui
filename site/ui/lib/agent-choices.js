import { compact, fullName, isAgent, join, modelOf, usage } from './agent-usage.js'

export const iconFor = (p, s) => isAgent(s) ? p.sources.find(isAgent) === sourceOf(p, s.id) ? 'box' : 'layers'
  : { auto: 'sparkles', mac: 'cpu', hub: 'globe', api: 'plug' }[s.id]
export const states = { signed_out: 'Signed out', missing: 'Not installed', too_old: 'Update needed',
  limit: 'Limit reached', offline: 'Offline', off: 'Turned off', unknown: 'Unknown' }
export const permissions = {
  ask: ['Asks first', 'Ask before every change and command'],
  edit: ['Asks before commands', 'Edit its copy, ask before commands'],
  project: ['Project access', 'Edit and run project commands without asking'],
}
export const pending = 'Counts from the next message'
export const busy = p => p.next ? pending : p.answering ? 'An answer is being written. A change counts from the next message.' : ''
export const effortOf = s => modelOf(s)?.efforts?.find(e => e.id === s.effort)
export const modelDetail = m => join(m.id, m.version, m.detail, m.context != null && 'Context ' + compact(m.context) || null)
export const actionFor = s => s.state === 'signed_out' ? 'Sign in' : ['missing', 'too_old'].includes(s.state) ? 'Set up' : null
export const sourceOf = (p, id) => p.sources.find(s => s.id === id)

// The host supplies both the Auto decision and the identities in flight. Keep their snapshots separate.
export function selection(p) {
  const chosen = sourceOf(p, p.chosen)
  const auto = p.chosen === 'auto'
  const target = p.next || (auto ? p.auto || p.answering : null)
  const source = target ? sourceOf(p, target.source) : chosen
  const effective = target && source ? { ...source, model: target.model, effort: target.effort } : source
  const explanation = auto && effective && effective.id !== 'auto'
    ? (p.auto?.mode === 'chose' || !p.auto && p.answering ? 'chose ' : 'would choose ') + fullName(effective) : ''
  return { chosen: auto ? chosen : effective, effective, explanation }
}

export function sourceMenu(p) {
  const items = [], actions = new Map()
  const { chosen, explanation } = selection(p)
  const group = (ids, label, detail) => {
    const rows = []
    for (const id of ids) {
      const s = sourceOf(p, id)
      if (!s) continue
      const ready = s.state === 'ready', agent = isAgent(s)
      const models = !agent && ready && s.models?.length ? s.models : [null]
      for (const m of models) {
        const key = 'pick-' + id + '-' + rows.length, checked = chosen?.id === id && (!m || m.id === chosen.model)
        const row = { id: key, glyph: iconFor(p, s), checked, disabled: !ready,
          label: m?.name || fullName(s), detail: ready ? undefined : states[s.state] || states.unknown }
        if (ready && !checked) actions.set(key, () => p.onChange(m ? { source: id, model: m.id } : { source: id }))
        if (id === 'auto') row.hint = join(explanation, s.message) || undefined
        else if (ready) row.note = m?.detail || join(modelOf(s)?.name, effortOf(s)?.name) || undefined
        else if (s.state === 'limit' && usage(s).reset) row.note = 'resets ' + usage(s).reset
        const action = actionFor(s)
        if (action && p.onAction) {
          row.trailing = { id: 'action-' + id, label: action }
          actions.set(row.trailing.id, () => p.onAction(action === 'Sign in' ? 'sign_in' : 'setup', id))
        } else if (ready && agent && s.models?.length) {
          row.trailing = { id: 'edit-' + id, label: 'Model and effort of ' + s.name, glyph: 'chevronRight' }
          actions.set(row.trailing.id, open => open(id))
        }
        rows.push(row)
      }
    }
    if (rows.length) items.push({ kind: 'group', label, detail, select: 'one', items: rows })
  }
  group(['auto'])
  group(['mac'], 'This Mac', 'stays on this Mac')
  group(['hub'], 'Hub', 'stays on your Macs')
  group(['api'], 'API connections', 'goes to the service you connected')
  group(p.sources.filter(isAgent).map(s => s.id), 'Agents on this Mac', 'with your account in the program')
  for (const s of p.sources) if (s.message && s.state !== 'ready') items.push({ kind: 'note', label: s.name + ' — ' + s.message })
  if (busy(p)) items.push({ kind: 'note', label: busy(p) })
  return { label: 'Source', width: 430, items, actions }
}

export function choices(p, key) {
  if (key === 'source') return sourceMenu(p)
  const s = selection(p).effective, m = s && modelOf(s)
  const actions = new Map(), rows = [], items = []
  const labels = { model: 'Model', effort: 'Effort', permissions: 'Without asking', add: 'Add files or pictures' }
  const add = (id, label, hint, extra) => {
    const checked = key === 'permissions' ? id === s.permissions.value : id === s[key]
    rows.push({ id, label, checked, hint, ...extra })
    if (!checked) actions.set(id, () => p.onChange({ [key]: id }))
  }
  if (key === 'add') {
    for (const [id, label] of [['file', 'Add a file…'], ['image', 'Add a picture…']]) {
      items.push({ id, label, glyph: id })
      actions.set(id, () => p.onAdd(id))
    }
  } else {
    items.push({ kind: 'group', label: labels[key], detail: key === 'effort' ? m?.name : fullName(s), select: 'one', items: rows })
    if (key === 'model') {
      for (const model of s.models || []) add(model.id, model.name, modelDetail(model), { glyph: iconFor(p, s) })
      if (s.program?.version) items.push({ kind: 'note', label: s.name + ' ' + s.program.version })
      if (!rows.length) items.push({ kind: 'note', label: 'Not reported by ' + s.name })
    } else if (key === 'effort') {
      for (const e of m?.efforts || []) add(e.id, e.name, undefined, { note: e.id === m.default_effort ? 'default' : undefined })
    } else if (key === 'permissions') {
      for (const option of s.permissions?.options || []) {
        const id = typeof option === 'string' ? option : option.value
        if (permissions[id]) add(id, permissions[id][1])
      }
      items.push({ kind: 'note', label: 'Writing outside the copy and using the network always ask.' })
      if (p.onAction) {
        items.push({ id: 'settings', label: 'Settings › Agents', glyph: 'settings' })
        actions.set('settings', () => p.onAction('setup', s.id))
      }
    }
  }
  if (busy(p)) items.push({ kind: 'note', label: busy(p) })
  return { label: labels[key], width: key === 'effort' || key === 'add' ? 260 : 320, items, actions }
}
