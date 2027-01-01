// A local host for the gallery. All programs, prices, limits and times are examples.
import { agentComposer } from './lib/agent-field.js'
import { pageTabs, select } from './lib/index.js'

export function sampleSources() {
  const model = (id, name, context, pictures, count = 0, detail = null) => ({
    id, name, context, detail, version: id + '-01',
    efforts: ['Low', 'Medium', 'High', 'Higher', 'Max'].slice(0, count).map(name => ({ name, id: name.toLowerCase() })),
    default_effort: count ? 'medium' : null,
    abilities: { pictures, files: true, tools: true, thinking: true, web: pictures }
  })
  const agent = { state: 'ready', effort: 'medium', permissions: { value: 'edit', options: ['ask', 'edit', 'project'] } }
  const week = { id: 'week', name: 'Week', minutes: 10080, used_percent: 41, resets_at: 'Monday at 09:00' }
  return [
    { id: 'auto', name: 'Auto', state: 'ready', message: 'Type to preview a sample choice.' },
    { ...agent, id: 'atlas', glyph: 'hexagonDot', name: 'Atlas', provider: 'Northwind',
      contexts: [272, 500, 872].map(k => ({ id: String(k), name: k + 'k', tokens: k * 1000 })),
      default_context: '272', context_choice: '272', context_note: 'From the next conversation', program: { version: '0.180.0' },
      model: 'astra', models: [model('astra', 'GPT-6.3 Astra', 258400, true, 4), model('mini', 'GPT-6.3 Astra Mini', 258400, true, 3)],
      plan: 'Pro', credits: 'None', limits: [week] },
    { ...agent, id: 'studio', glyph: 'diamondDot', name: 'Claude Code', provider: 'Anthropic',
      contexts: [{ id: 'auto', name: 'Auto', tokens: null }, { id: '200', name: '200k', tokens: 200000 },
        { id: '400', name: '400k', tokens: 400000 }, { id: '1m', name: '1M', tokens: 1000000, note: '' }],
      default_context: 'auto', context_choice: 'auto', program: { version: '2.2.0' },
      model: 'sonnet', models: [model('sonnet', 'Sonnet 5.6', 1000000, null, 5), model('opus', 'Opus 5.6', 1000000, null, 5)],
      plan: null, limits: [{ id: 'short', name: '5 hours', minutes: 300, used_percent: 23, resets_at: 'today at 17:40' }, { ...week, used_percent: 36 }] },
    { id: 'mac', name: 'This Mac', state: 'ready', model: 'local',
      models: [model('local', 'Qwen4 27B', 131072, false, 0, 'Loaded'), model('small', 'Qwen3.6 27B', 65536, true, 0, 'Not loaded')],
      run: { loaded: true, quantization: '4-bit · MLX', memory_used: 18.2, memory_total: 64, speed: 42 } },
    { id: 'hub', name: 'Hub', state: 'ready', model: 'large',
      models: [model('large', 'Qwen4 72B', 131072, false, 0, 'Studio Mac'), model('desk', 'Qwen3.6 27B', 65536, true, 0, 'Desk Mac')],
      run: { mac: 'Studio Mac', busy: 2, places: 4, waiting: 1, speed: null, quantization: '8-bit · MLX' } },
    { id: 'api', name: 'API', provider: 'Example Cloud', state: 'ready', model: 'large-2',
      models: [model('large-2', 'large-2', 128000, true, 0, 'Example Cloud')],
      spend: { tokens_in: 12100, tokens_out: 1900, cost: 1.12, currency: 'USD', estimate: true },
      limits: [{ id: 'own', name: 'Your own spending limit', used_percent: 22 }] },
  ].map(s => ({ ...s, context: s.models ? { used: s.contexts ? 31400 : 14200, size: s.models[0].context } : null }))
}

const messages = {
  signed_out: 'Sign in to the sample program.', missing: 'Set up the sample program.', too_old: 'Update the sample program.',
  offline: 'Reconnect to the service.', off: 'Turn on the connection.', unknown: 'Check the connection.', limit: 'Check the reset time.'
}
const levels = { near: 82, almost: 96, limit: 100 }
const choice = s => ({ source: s.id, model: s.model, effort: s.effort })
export function fieldExample() {
  const root = document.createElement('div'), panel = document.createElement('div'), tools = document.createElement('div')
  const caption = document.createElement('small'), result = document.createElement('output')
  root.className = 'gx-agent-sample'
  tools.className = 'gx-agent-controls'
  caption.textContent = 'Sample data. Model options, usage and reset times are simulated. Nothing is sent.'
  let sources = sampleSources(), chosen = 'atlas', state = 'ready', value = '', answering = null, next = null, attachments = []
  const get = id => sources.find(s => s.id === id)
  const current = () => get(chosen === 'auto' ? 'atlas' : chosen)
  function snapshot() {
    const s = current(), status = state === 'limit' || messages[state] ? state : 'ready'
    let shown = { ...s, state: status, message: messages[state] }
    if (levels[state]) {
      if (s.limits) shown.limits = s.limits.map(l => l === s.limits.at(-1) ? { ...l, used_percent: levels[state] } : l)
      else shown.context = { ...s.context, used: Math.ceil(s.context.size * levels[state] / 100) }
    }
    if (state === 'fixed') shown.contexts = null
    if (state === 'noUsed') shown.context = { ...s.context, used: null }
    if (state === 'noSize') shown.context = { ...s.context, size: null }
    if (state === 'full') shown.context = { ...s.context, used: s.id === 'atlas' ? 248000 : Math.round(s.context.size * .96) }
    if (state === 'unreported') shown = { ...shown, limits: null, context: null, run: null, plan: null, credits: null, spend: null }
    return { sources: sources.map(item => item === s ? shown : item), chosen, value, answering, next, attachments,
      auto: chosen === 'auto' && (value || answering) ? { ...choice(s), mode: answering ? 'chose' : 'would' } : null,
      canSend: status === 'ready', onStop: answering ? () => mode('idle') : null }
  }
  function paint() {
    source.querySelector('select').value = chosen
    status.querySelector('select').value = state
    field.update(snapshot())
  }
  function mode(id) {
    tabs.setValue(id)
    answering = id === 'idle' ? null : choice(current())
    next = null
    if (id === 'next') {
      answering = choice(get(chosen === 'studio' ? 'atlas' : 'studio'))
      next = choice(current())
    }
    result.textContent = answering ? 'Answering with ' + get(answering.source).name + ' · ' + answering.model : ''
    paint()
  }
  function change(delta) {
    if (delta.source && delta.source !== chosen) { chosen = delta.source; state = 'ready' }
    const s = current()
    if (delta.model) {
      s.model = delta.model
      const model = s.models.find(m => m.id === s.model)
      s.effort = model.default_effort
      s.context = { ...s.context, size: model.context }
      if (s.id === 'mac') s.run = s.model === 'small' ? { loaded: false, quantization: '4-bit · MLX' } : sampleSources().find(x => x.id === 'mac').run
      if (s.id === 'hub') s.run = s.model === 'desk' ? { mac: 'Desk Mac', busy: 0, places: 2, waiting: 0 } : sampleSources().find(x => x.id === 'hub').run
    }
    if (delta.context_choice) {
      s.context_choice = delta.context_choice
      if (!s.context_note) {
        const option = s.contexts.find(o => o.id === s.context_choice)
        s.context = { ...s.context, size: option.tokens ?? s.models.find(m => m.id === s.model).context }
      }
    }
    if (delta.effort) s.effort = delta.effort
    if (delta.permissions) s.permissions = { ...s.permissions, value: delta.permissions }
    if (answering) { next = choice(s); tabs.setValue('next') }
    paint()
  }
  const tabs = pageTabs('Message state', [{ value: 'idle', label: 'Draft' }, { value: 'running', label: 'Answering' }, { value: 'next', label: 'Next message' }], 'idle', mode, { panel })
  const source = select('Sample source', sources.map(s => ({ value: s.id, label: s.name })), chosen, id => change({ source: id }))
  const status = select('Sample state', Object.entries({ ready: 'Normal', fixed: 'Fixed context',
    noUsed: 'Unknown tokens used', noSize: 'Unknown context size', full: 'Context nearly full', near: '82 %', almost: '96 %', limit: 'Limit reached',
    signed_out: 'Signed out', missing: 'Missing', too_old: 'Update needed', offline: 'Offline', off: 'Off', unknown: 'Unknown', unreported: 'Not reported' })
    .map(([value, label]) => ({ value, label })), state, id => { state = id; paint() })
  const size = select('Chat width', ['Full', '640', '480', '370', '320'].map(value => ({ value, label: value === 'Full' ? 'Full width' : value + ' px' })),
    'Full', width => { panel.style.maxWidth = width === 'Full' ? '' : width + 'px' })
  const field = agentComposer({ ...snapshot(), onChange: change,
    onInput(text) { value = text; paint() },
    onSend() { value = ''; attachments = []; mode('running') },
    onAction(action, id) {
      result.textContent = (action === 'setup' ? 'Sample setup for ' : 'Sample sign-in for ') + get(id).name
      state = 'ready'
      paint()
    },
    onAdd(kind) {
      if (!attachments.some(a => a.kind === kind)) attachments = [...attachments, { id: kind, kind, name: kind === 'image' ? 'basil-photo.jpg' : 'watering-notes.md' }]
      paint()
    },
    onRemove(id) { attachments = attachments.filter(a => a.id !== id); paint() },
  })
  panel.append(field)
  tools.append(source, status, size)
  root.append(caption, tools, tabs, panel, result)
  return root
}
