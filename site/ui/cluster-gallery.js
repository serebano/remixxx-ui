import { clusterCanvas } from './lib/cluster-canvas.js'
import { scenario, scenarios } from './cluster-samples.js'

const picker = document.querySelector('#scenario'), theme = document.querySelector('#theme')
for (const [id, label] of Object.entries(scenarios)) picker.add(new Option(label, id))
const layouts = new Map()
let current, canvas

function show() {
  const [key, ...parts] = location.hash.slice(1).split('&')
  current = Object.hasOwn(scenarios, key) ? key : 'two'
  const params = new URLSearchParams(parts.join('&'))
  picker.value = current
  theme.value = params.has('dark') ? 'dark' : params.has('light') ? 'light' : ''
  document.body.dataset.theme = theme.value
  const options = { ...scenario(current), layout: layouts.get(current) || { version: 1, nodes: {} },
    selected: params.get('sel') || params.get('panel') || (current === 'routes' ? 'queue' : null) }
  if (canvas) {
    const inside = canvas.contains(document.activeElement)
    canvas.update(options)
    if (inside) queueMicrotask(() => {
      if (!options.selected) (canvas.querySelector('.hc-plan [data-action]') || canvas.querySelector('[data-part="status"]') || canvas).focus()
    })
  } else {
    canvas = clusterCanvas({ ...options,
      onSelect: selected => canvas.update({ selected }),
      onLayout: layout => layouts.set(current, layout),
      onAction(action, part) {
        if (action === 'queue') return canvas.update({ selected: 'queue' })
        if (action === 'sign') return preview('signed')
        if (action === 'apply') return preview('applied')
        if (action === 'change' && current === 'all' && part === 'travel') return preview('plan')
        if (['change', 'remove', 'add'].includes(action)) {
          canvas.update({ message: 'Sample only · Review requested for ' + (part || 'the cluster') + '.' })
          return
        }
        canvas.update({ message: 'Sample only · ' + action + (part ? ' · ' + part : '') })
      },
    })
    document.querySelector('main').append(canvas)
  }
}
function preview(id) {
  location.hash = id + (theme.value ? '&' + theme.value : '')
}
picker.addEventListener('change', () => preview(picker.value))
theme.addEventListener('change', () => { document.body.dataset.theme = theme.value })
window.addEventListener('hashchange', show)
show()
