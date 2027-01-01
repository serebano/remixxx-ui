import * as ui from './lib/index.js'
import { accordion, colorPicker, sparseLines } from './lib/components.js'

// Use the same DOM factories in both the component pages and the gallery.
export const dashboardDemos = {
  pageTabs() {
    const result = document.createElement('output')
    const choices = [
      { value: 'overview', label: 'Overview' }, { value: 'models', label: 'Local models', count: 2 },
      { value: 'requests', label: 'Requests' }, { value: 'usage', label: 'Resource usage', disabled: true, reason: 'Connect a monitor first' }
    ]
    const readings = { overview: '2 models online', models: 'Canvas and Draft', requests: '14 requests today', usage: '6 GB in use' }
    const show = key => { result.textContent = readings[key] }
    const tabs = ui.pageTabs('Dashboard section', choices, 'overview', show)
    show('overview')
    const section = document.createElement('div')
    section.className = 'rd-stack'
    // With icons. A bar without room shows its select, which has the names alone.
    section.append(tabs, result, ui.pageTabs('Kind of work', [
      { value: 'chat', label: 'Chat', glyph: 'chat' }, { value: 'image', label: 'Create image', glyph: 'image' }, { value: 'templates', label: 'Templates', glyph: 'layout' },
    ], 'chat'))
    return section
  },
  staticTable() {
    return ui.dataTable('Latest requests', ['Model', 'Time', 'Tokens'], [
      ['Draft', '09:42', 408], ['Canvas', '09:27', 315], ['Draft', '09:04', 150]
    ], false)
  },
  logViewport() {
    const view = ui.logViewport('Session events')
    view.textContent = '09:12  Session started'
    let count = 0
    const append = ui.button('Append event', { glyph: 'plus', onPress() {
      view.append('\nSample ' + ++count + ' received')
      view.scrollTop = view.scrollHeight
    } })
    const group = document.createElement('div')
    group.append(view, append)
    return group
  },
  textArea() {
    return ui.textEditor('Generation instructions', '', undefined, { compact: true, rows: 3, placeholder: 'Describe the output…' })
  },
  stackedMeter() {
    return ui.stackedMeter('Disk allocation', [
      { value: 26, color: 'var(--rx-action)', description: 'Models · 26 GB' },
      { value: 9, color: 'var(--rx-ok)', description: 'Outputs · 9 GB' },
      { value: 5, color: 'var(--rx-muted)', description: 'Available · 5 GB' }
    ])
  },
  sparseLines() {
    return sparseLines('Step', [
      { label: 'Training loss', points: [[0, 2.7], [3, 1.9], [16, 1.2], [23, 0.8]] },
      { label: 'Throughput', side: 'right', points: [[0, 45], [8, 61], [23, 78]] }
    ], 'Waiting for samples', { right: { unit: ' t/s' } })
  },
  swatchesOnly() {
    const names = { '#225FBE': 'Ocean', '#137A52': 'Forest', '#98500B': 'Copper' }
    return colorPicker({ label: 'Workspace color', value: '#225FBE', swatches: Object.keys(names), names, swatchesOnly: true })
  },
  toolDetails() {
    const info = document.createElement('span')
    const detail = document.createElement('small')
    detail.textContent = ' · Read only'
    info.append('List files', detail)
    return accordion([{ label: info, content: 'Returns file names for the selected folder.' }], { label: 'Tool details' })
  }
}
