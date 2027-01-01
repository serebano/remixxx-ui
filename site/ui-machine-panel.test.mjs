import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// A copy of the library beside the tools, so that its React entry finds React.
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-machine-panel-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done))
async function page() {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = globalThis.document, oldStyle = globalThis.getComputedStyle
  globalThis.document = window.document
  globalThis.getComputedStyle = window.getComputedStyle.bind(window)
  return { window, main: window.document.querySelector('main'), close() { globalThis.document = old; globalThis.getComputedStyle = oldStyle } }
}

const meters = [
  { id: 'ram', label: 'Memory', fraction: 0.5, own: 0.25, reading: '24 of 48 GB', title: 'The app uses 12 GB' },
  { id: 'gpu', label: 'GPU', fraction: 0.31, reading: '31%', tint: 'gpu' },
  { id: 'cpu', label: 'CPU', fraction: 0.2, own: 0.9, reading: '20%', tint: 'cpu' },
]

test('machinePanel draws the card with its one button, the meters with the part of the app, the legend and the lines', { skip }, async () => {
  const env = await page()
  try {
    const { machinePanel } = await load('machine-panel')
    let pressed = 0
    const panel = machinePanel({
      label: 'App status', title: 'This Mac', meters, note: 'Disk 61% full · Not hot · On power',
      card: { title: 'Paused by you', detail: ['Shared jobs wait', '2 waiting in line'], action: 'Resume', tone: 'caution' }, onAction: () => pressed++,
      lines: [{ id: 'q', start: '2 waiting', end: '12 made today' }, { id: 'p', start: 'May sleep on battery', tone: 'caution' }],
    })
    env.main.append(panel)
    assert.deepEqual([panel.getAttribute('role'), panel.getAttribute('aria-label')], ['group', 'App status'])
    const card = panel.querySelector('.ui-panel-card')
    assert.deepEqual([card.dataset.tone, card.getAttribute('aria-label'), card.querySelector('.ui-panel-card-detail').textContent], ['caution', 'Paused by you', 'Shared jobs wait\n2 waiting in line'])
    card.querySelector('button').click()
    assert.equal(pressed, 1)
    assert.equal(panel.querySelector('[role=heading]').textContent, 'This Mac')
    const rows = [...panel.querySelectorAll('.ui-panel-meter')]
    assert.deepEqual(rows.map(row => [row.getAttribute('role'), row.getAttribute('aria-label'), row.dataset.tint]), [['img', 'Memory, 24 of 48 GB', 'ram'], ['img', 'GPU, 31%', 'gpu'], ['img', 'CPU, 20%', 'cpu']])
    // The part of the app and everything in use; without a split all of it is the app; the app never exceeds what is in use.
    const bar = row => { const el = row.querySelector('.ui-panel-bar'); return [el.style.getPropertyValue('--ui-panel-own'), el.style.getPropertyValue('--ui-panel-used')] }
    assert.deepEqual(rows.map(bar), [['0.25', '0.5'], ['0.31', '0.31'], ['0.2', '0.2']])
    assert.deepEqual([...panel.querySelectorAll('.ui-panel-key')].map(key => [key.textContent, key.hasAttribute('data-other')]), [['Remixxx', false], ['Other apps', true]])
    assert.equal(panel.querySelector('.ui-panel-legend').getAttribute('aria-hidden'), 'true')
    assert.deepEqual([...panel.querySelectorAll('.ui-panel-line')].map(line => [line.textContent, line.dataset.tone]), [['2 waiting12 made today', undefined], ['May sleep on battery', 'caution']])
    // Without a card and without meters nothing of them is left: no title over nothing, no legend.
    panel.update({ card: undefined, meters: [], legend: null })
    await tick()
    assert.deepEqual([panel.querySelector('.ui-panel-card'), panel.querySelector('[role=heading]'), panel.querySelector('.ui-panel-legend')], [null, null, null])
    // A card with a known end has a progress bar and may have no button.
    panel.update({ card: { title: 'Making a clip', progress: 0.4 } })
    await tick()
    const progress = panel.querySelector('[role=progressbar]')
    assert.deepEqual([progress.getAttribute('aria-valuenow'), panel.querySelector('.ui-panel-card button'), panel.querySelector('.ui-panel-card').hasAttribute('data-tone')], ['40', null, false])
  } finally { env.close() }
})

test('MachinePanel is the same part in React', { skip }, async () => {
  const env = await page()
  try {
    const React = need('react'), { createRoot } = need('react-dom/client'), { act } = React
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    globalThis.window = env.window
    const { MachinePanel } = await load('react-status')
    const root = createRoot(env.main)
    let pressed = 0
    await act(() => root.render(React.createElement(MachinePanel, { label: 'App status', title: 'This Mac', meters, card: { title: 'Paused by you', action: 'Resume', tone: 'caution' }, onAction: () => pressed++ })))
    assert.deepEqual([...env.main.querySelectorAll('.ui-panel-meter')].map(row => row.getAttribute('aria-label')), ['Memory, 24 of 48 GB', 'GPU, 31%', 'CPU, 20%'])
    await act(() => env.main.querySelector('.ui-panel-button').click())
    assert.equal(pressed, 1)
    await act(() => root.unmount())
  } finally { env.close(); delete globalThis.window }
})

test('the bars take their height and their shares from tokens that the machine footer uses too, and nothing moves', () => {
  const css = read('machine-panel.css'), tokens = read('tokens.css'), footer = read('machine-footer.css')
  assert.match(tokens, /--rx-meter-size:6px;--rx-meter-other:42%;--rx-meter-track:18%;/)
  assert.match(css, /\.ui-panel-bar \{ display: block; block-size: var\(--rx-meter-size\);/)
  assert.match(css, /var\(--ui-panel-tint\) var\(--rx-meter-other\), transparent\) 0 calc\(var\(--ui-panel-used\) \* 100%\), color-mix\(in srgb, var\(--ui-panel-tint\) var\(--rx-meter-track\), transparent\) 0\)/)
  assert.match(footer, /\.ui-machine-bar \{ position: relative; block-size: var\(--rx-meter-size\);[^}]*var\(--rx-meter-track\)/)
  for (const file of [css, footer]) assert.doesNotMatch(file.replace(/\/\*[^]*?\*\//g, ''), /\b(18%|42%)/)
  // The colours are tokens: the three tints, the strip of the card in the tone of a warning, the button in the colour of an action.
  assert.match(css, /\.ui-panel-card\[data-tone\]::before \{[^}]*inline-size: 3px; background: var\(--rx-warn\) \}/)
  assert.match(css, /\.ui-panel-card \{[^}]*border-radius: var\(--ui-radius\); background: var\(--rx-panel\)/)
  assert.match(css, /\.ui-panel-button \{[^}]*background: var\(--rx-action\); color: #fff/)
  assert.doesNotMatch(css.replace(/color: #fff/, ''), /#[0-9a-f]{3,8}\b/i)
  assert.doesNotMatch(css, /animation|transition/)
  assert.doesNotMatch(read('machine-panel.js'), /setInterval|setTimeout|requestAnimationFrame/)
})
