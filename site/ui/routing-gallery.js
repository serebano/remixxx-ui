import { routingCanvas } from './lib/routing-canvas.js'
import { sourceButton } from './lib/agent-field.js'
import { scenario, scenarios, permissionPrompt } from './routing-samples.js'
import { sampleHost } from './routing-host.js'

const picker = document.querySelector('#scenario'), theme = document.querySelector('#theme')
for (const [id, label] of Object.entries(scenarios)) picker.add(new Option(label, id))
let canvas, source
function show() {
  const [key, appearance] = location.hash.slice(1).split('&')
  picker.value = Object.hasOwn(scenarios, key) ? key : 'start'
  document.body.dataset.theme = theme.value = appearance || (key === 'light' ? 'light' : '')
  canvas?.dispose()
  source?.dispose()
  let { state, selected } = scenario(picker.value, new URLSearchParams(location.search).get('agent') || 'Atlas')
  const update = sampleHost(state)
  let chosen = 'auto', conversation = key === 'chat' ? 'save' : null
  let recent = ['workshop', 'home', 'example', 'local', 'save']
  const displayed = () => conversation === state.preset ? { ...state, counts: 'this conversation' } : state
  function change(change) {
    const d = state.groups.flatMap(g => g.destinations).find(x => x.id === change.to)
    if (change.type === 'set-line' && d?.permission?.allowed === false) {
      const pendingLine = permissionPrompt(change.id, d)
      canvas.update({ state: { ...displayed(), pendingLine }, selected: 'allowLine' })
      return
    }
    if (change.type === 'confirm-line') {
      update({ type: 'toggle', target: 'permission', id: change.to, value: true })
      change = { type: 'set-line', id: change.id, to: change.to }
    }
    state = update(change)
    canvas.update({ state: displayed() })
    source.update(options())
  }
  function options() {
    const project = state.projects.find(x => x.id === state.project)
    const inherited = project?.preset || state.defaultPreset
    const items = [...state.presets].sort((a, b) => recent.indexOf(a.id) - recent.indexOf(b.id))
    return { chosen, sources: [{ id: 'auto', name: 'Auto', state: 'ready' },
      ...state.groups.flatMap((g, i) => g.destinations.map(d => ({ id: d.id, name: d.label, state: 'ready',
        kind: ['mac', 'hub', 'agent', 'api'][i], glyph: d.icon })))],
      autoPresets: { selected: conversation, items,
        inherited: (project?.label || 'Everywhere') + ' uses ' + items.find(p => p.id === inherited)?.label,
        project: project && { preset: project.preset, use: id => change({ type: 'preset', action: 'use', project: project.id, id }) },
        open: () => canvas.querySelector('[data-part="preset"]').focus() },
      onChange(delta) {
        chosen = delta.source
        conversation = delta.preset ?? null
        if (conversation) recent = [conversation, ...recent.filter(id => id !== conversation)]
        if (chosen === 'auto') change({ type: 'preset', action: 'open', id: conversation || inherited })
        else source.update(options())
      } }
  }
  canvas = routingCanvas({ label: 'Auto routing', state: displayed(), selected, onSelect: selected => canvas.update({ selected }), onChange: change })
  source = sourceButton(options())
  document.querySelector('main').replaceChildren(canvas)
  document.querySelector('#source').replaceChildren(source)
  if (key === 'chat') source.querySelector('button').click()
}
picker.addEventListener('change', () => { location.hash = picker.value + (theme.value ? '&' + theme.value : '') })
theme.addEventListener('change', () => { document.body.dataset.theme = theme.value })
window.addEventListener('hashchange', show)
show()
