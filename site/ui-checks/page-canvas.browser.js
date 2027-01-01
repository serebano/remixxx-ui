import '../ui/lib/ui.css'
import '../ui/lib/page.css'
import '../ui/lib/tooltip.css'
import '../ui/lib/cluster-canvas.css'
import '../ui/lib/tile-canvas.css'
import { button, dataTable, pageTabs } from '../ui/lib/index.js'
import { page } from '../ui/lib/page.js'
import { clusterCanvas } from '../ui/lib/cluster-canvas.js'
import { tileCanvas } from '../ui/lib/tile-canvas.js'
import { PageHeader, PageTabs } from '../ui/lib/react.js'
import { createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'

const results = document.querySelector('pre')
const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
const rect = el => el.getBoundingClientRect()
const near = (a, b) => Math.abs(a - b) <= 1
const check = (ok, message) => { if (!ok) throw Error(message) }
const key = (el, key) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))

async function run(theme) {
  function host() {
    const el = document.body.appendChild(document.createElement('div'))
    el.className = 'rx2 fixture'
    el.dataset.theme = theme
    return el
  }
  const items = [{ label: 'All', value: 'all', count: 12 }, { label: 'Saved', value: 'saved', disabled: true, reason: 'Connect first' },
    { label: 'Local', value: 'local', count: 0 }]
  const table = dataTable('Samples', [{ label: 'Size', tooltip: 'Storage in GB' }], [[3]])
  const tabs = pageTabs('Views', items, 'all', undefined, { panel: table })
  const view = host().appendChild(page({ title: 'Samples', tabs, actions: button('New'), content: table }))
  view.style.height = '100%'
  const title = view.querySelector('h1'), actions = view.querySelector('.ui-page-actions')
  const cap = document.createElement('span')
  cap.style.cssText = 'display:inline-block;height:1cap;width:0'
  title.append(cap)
  await frame()
  const bounds = rect(view)
  check(near(rect(title).left - bounds.left, 24) && near(rect(cap).top - bounds.top, 24), 'Letter margins')
  check(near(bounds.right - rect(actions).right, 24) && near(rect(actions).top, rect(tabs).top), 'Command margins')
  check(getComputedStyle(table.parentNode).paddingBottom === '24px', 'Bottom margin')
  check(!tabs.hasAttribute('data-menu') && near(rect(table).top, rect(view.querySelector('header')).bottom), 'Inline tabs and immediate content')
  const first = tabs.querySelector('button')
  first.focus()
  key(first, 'ArrowRight')
  check(document.activeElement.getAttribute('aria-label') === 'Local (0)', 'Skip disabled tab')
  const heading = table.querySelector('th button')
  heading.focus()
  check(heading.getAttribute('aria-description') === 'Storage in GB', 'Heading help')
  key(heading, 'Escape')

  const shell = host()
  const many = Array.from({ length: 12 }, (_, i) => 'Collection ' + i)
  flushSync(() => createRoot(shell).render(h(PageHeader, {
    title: 'Images', variant: 'canvas', actions: h('button', null, 'Export'),
    tabs: h(PageTabs, { label: 'Collections', options: many, value: many[0], onChange() {} }),
    strip: '12 images', toolbar: h('button', null, 'Fit'),
  }, h('canvas', { style: { display: 'block', width: '100%', height: '100%' } }))))
  await frame()
  const header = rect(shell.querySelector('header')), image = rect(shell.querySelector('canvas'))
  check(shell.querySelector('[data-menu]') && near(rect(shell.querySelector('.rd-head-actions')).top, header.top + 24), 'Fold tabs only')
  check(near(image.top, header.bottom) && near(image.width, 760) && near(image.bottom, rect(shell).bottom), 'Flush canvas')
  check(rect(shell.querySelector('.rd-canvas-bar')).height <= 48, 'Low floating row')

  let placed = false
  const graph = clusterCanvas({
    label: 'Servers', nodes: [{ id: 'a', label: 'East', services: [{ id: 'store', label: 'Storage' }] }, { id: 'b', label: 'West' }],
    groups: [{ id: 'votes', title: 'Voters', members: ['b', 'a'] }], status: { id: 'status', label: 'Ready' },
    onPlaced() { placed = !!graph.querySelector('.hc-world').style.transform },
  })
  host().append(page({ title: 'Network', variant: 'canvas', content: graph }))
  check(getComputedStyle(graph.querySelector('.hc-world')).visibility === 'hidden', 'No unplaced nodes')
  await frame()
  const [a, b] = [...graph.querySelectorAll('[data-box]')].map(rect)
  check(placed && near(a.height, b.height) && near(a.top, b.top), 'Placed group')
  check(near(rect(graph).width, 760) && near(rect(graph).bottom, rect(graph.closest('.fixture')).bottom), 'Network fills page')
  check(rect(graph.querySelector('.hc-top')).height <= 48, 'One line for network controls')

  for (const count of [2000, 10000]) {
    const target = host()
    const tiles = Array.from({ length: count }, (_, i) => ({ id: String(i), label: 'Image ' + i }))
    const start = performance.now()
    const grid = target.appendChild(tileCanvas({ label: 'Images', tiles }))
    await frame()
    const canvas = grid.querySelector('canvas')
    const pixel = canvas.getContext('2d').getImageData(2, 2, 1, 1).data
    check(pixel[3] && grid.querySelectorAll('canvas').length === 1, 'Painted bitmap')
    results.textContent += '\n' + theme + ' · ' + count + ' tiles · mount through two frames and readback ' + (performance.now() - start).toFixed(1) + ' ms'
    const list = grid.querySelector('[role=listbox]')
    list.focus()
    key(list, 'End')
    key(list, ' ')
    await frame()
    check(list.lastChild.getAttribute('aria-selected') === 'true' && list.children.length === 10, 'Keyboard selection')
    check(grid.scrollWidth <= 760, 'No horizontal overflow')
  }
}
run('light').then(() => run('dark')).then(() => { results.textContent += '\nPassed' })
  .catch(error => { results.textContent += '\nFailed — ' + error.message; throw error })
