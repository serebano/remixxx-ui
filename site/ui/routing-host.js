import { presetProfiles, profile, describe, trial } from './routing-samples.js'

// The gallery keeps a small in-memory host. Saved profiles never contain permissions.
const apply = (s, value) => {
  const { reading, words, ...other } = structuredClone(value)
  Object.assign(s, other)
  s.cards.reading.fields = reading
  s.cards.difficulty.fields = words
}

export function sampleHost(initial) {
  const saved = presetProfiles()
  const drafts = new Map(), undo = [], redo = []
  let state = initial, sequence = 0
  function update(c) {
    const s = structuredClone(state), { type, id, value, action } = c
    const preset = key => s.presets.find(x => x.id === key)
    const project = key => s.projects.find(x => x.id === key)
    const lines = [...s.kinds, ...s.difficulty, ...s.rules]
    const fields = [...s.thresholds, ...[...Object.values(s.cards), ...s.kinds, ...s.criteria].flatMap(x => x.fields || [])]
    function open(key) {
      if (s.preset !== key && preset(s.preset)?.changed) drafts.set(s.preset, profile(s))
      s.preset = key
      apply(s, drafts.get(key) || saved.get(key))
      undo.length = redo.length = 0
    }
    function edit() {
      undo.push(profile(s))
      redo.length = 0
    }
    s.status = ''
    if (type === 'draft') {
      s.draft = c.text
      s.sample = undefined
      return state = s
    }
    if (type === 'try') {
      s.sample = c.sample
      s.message = s.draft = c.text
      if (c.sample) s.cards.message.fields[0].value = c.sample === 'long' ? 118000 : 2400
    } else if (type === 'picture') s.picture = value
    else if (type === 'project') {
      s.project = id
      open(project(id)?.preset || s.defaultPreset)
    } else if (type === 'preset') {
      if (action === 'open') open(id)
      if (action === 'use') {
        if (c.project) project(c.project).preset = id
        else s.defaultPreset = id
        if (s.project === c.project) open(id || s.defaultPreset)
      }
      if (action === 'rename') preset(id).label = c.name
      if (action === 'save') {
        saved.set(id, profile(s))
        drafts.delete(id)
      }
      if (action === 'duplicate' || action === 'saveAs' || action === 'import') {
        const key = 'copy-' + ++sequence
        const copy = action === 'import' ? saved.get('local') : profile(s)
        saved.set(key, structuredClone(copy))
        s.presets.push({ id: key, label: c.name || 'Imported local example', ready: false })
        open(key)
      }
      if (action === 'delete') {
        if (s.defaultPreset === id) s.defaultPreset = 'local'
        for (const p of s.projects) if (p.preset === id) p.preset = null
        s.presets = s.presets.filter(x => x.id !== id)
        open(s.defaultPreset)
        saved.delete(id)
        drafts.delete(id)
      }
      if (action === 'revert') {
        drafts.delete(id)
        open(id)
      }
      if (action === 'export') s.status = 'Export requested for ' + preset(id).label
    } else if (type === 'undo' || type === 'redo') {
      const from = type === 'undo' ? undo : redo
      if (from.length) {
        (type === 'undo' ? redo : undo).push(profile(s))
        apply(s, from.pop())
      }
    } else if (type === 'toggle' && c.target === 'permission') {
      s.groups.flatMap(g => g.destinations).find(x => x.id === id).permission.allowed = value
    } else if (type === 'toggle' && c.target === 'what-if') s.whatIf.find(x => x.id === id).enabled = value
    else {
      if (id !== 'before') edit()
      if (type === 'reset') apply(s, saved.get('local'))
      if (type === 'set-line') lines.find(x => x.id === id).to = c.to
      if (type === 'move-criterion') s.criteria.splice(c.index, 0, ...s.criteria.splice(s.criteria.findIndex(x => x.id === id), 1))
      if (type === 'toggle' && c.target === 'criterion') s.criteria.find(x => x.id === id).enabled = value
      if (type === 'toggle' && c.target === 'keep') s.kinds.find(x => x.id === id).keep = value
      if (type === 'fallback') {
        if (c.kind) s.kinds.find(x => x.id === c.kind).fallback = c.order
        else s.fallback = c.order
      }
      if (type === 'rule') {
        if (action === 'remove') s.rules = s.rules.filter(x => x.id !== id)
        else s.rules.push({ id: 'rule-' + ++sequence, to: c.to, label: [c.kind, c.difficulty].filter(Boolean)
          .map(key => lines.find(x => x.id === key).label).join(' · ') })
      }
      if (['choice', 'threshold', 'phrases'].includes(type)) {
        fields.find(f => f.id === id).value = value
        const [low, high] = s.thresholds
        low.value = Math.min(low.value, high.value - 1)
      }
    }
    preset(s.preset).changed = JSON.stringify(profile(s)) !== JSON.stringify(saved.get(s.preset))
    s.canUndo = undo.length > 0
    s.canRedo = redo.length > 0
    describe(s, key => drafts.get(key) || saved.get(key))
    if (s.message) trial(s, String(++sequence))
    else s.trial = null
    return state = s
  }
  return update
}
