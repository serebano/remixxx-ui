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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-size-steps-'))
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

const steps = [{ value: 'compact', label: 'Compact', name: 'Compact size' }, { value: 'standard', label: 'Standard', name: 'Standard size' }, { value: 'expanded', label: 'Expanded' }]
const key = (env, target, name) => target.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))

test('sizeSteps is a radio group of bars that grow: a press and the arrows choose, with one Tab stop', { skip }, async () => {
  const env = await page()
  try {
    const { sizeSteps } = await load('size-steps')
    const chosen = []
    const control = sizeSteps({ label: 'Monitor size', steps, value: 'standard', onChange(value) { chosen.push(value); control.update({ value }) } })
    env.main.append(control)
    const bars = () => [...control.querySelectorAll('[role=radio]')]
    assert.deepEqual([control.getAttribute('role'), control.getAttribute('aria-label')], ['radiogroup', 'Monitor size'])
    assert.deepEqual(bars().map(bar => [bar.getAttribute('aria-label'), bar.title, bar.getAttribute('aria-checked'), bar.tabIndex, bar.style.getPropertyValue('--ui-size-step')]), [
      ['Compact size', 'Compact', 'false', -1, '0'], ['Standard size', 'Standard', 'true', 0, '1'], ['Expanded', 'Expanded', 'false', -1, '2'],
    ])
    bars()[0].click()
    await tick()
    bars()[0].click()
    await tick()
    assert.deepEqual(chosen, ['compact'])
    // The arrows move the choice and the focus, and wrap; Home and End go to the ends.
    bars()[0].focus()
    key(env, bars()[0], 'ArrowLeft')
    await tick()
    assert.deepEqual([chosen.at(-1), env.window.document.activeElement.getAttribute('aria-label')], ['expanded', 'Expanded'])
    key(env, bars()[2], 'ArrowRight')
    await tick()
    key(env, bars()[0], 'End')
    await tick()
    key(env, bars()[2], 'Home')
    await tick()
    assert.deepEqual(chosen, ['compact', 'expanded', 'compact', 'expanded', 'compact'])
    assert.deepEqual(bars().map(bar => bar.tabIndex), [0, -1, -1])
    // Dimmed: nothing is chosen by a press or by a key.
    control.update({ disabled: true })
    await tick()
    bars()[2].click()
    key(env, bars()[0], 'ArrowRight')
    assert.equal(chosen.length, 5)
    assert.equal(control.getAttribute('aria-disabled'), 'true')
  } finally { env.close() }
})

test('SizeSteps is the same part in React', { skip }, async () => {
  const env = await page()
  try {
    const React = need('react'), { createRoot } = need('react-dom/client'), { act } = React
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    globalThis.window = env.window
    const { SizeSteps } = await load('react-status')
    const root = createRoot(env.main), chosen = []
    await act(() => root.render(React.createElement(SizeSteps, { label: 'Monitor size', steps, value: 'compact', onChange: value => chosen.push(value) })))
    await act(() => env.main.querySelectorAll('[role=radio]')[2].click())
    assert.deepEqual([chosen, [...env.main.querySelectorAll('[role=radio]')].map(bar => bar.getAttribute('aria-checked'))], [['expanded'], ['true', 'false', 'false']])
    await act(() => root.unmount())
  } finally { env.close(); delete globalThis.window }
})

test('the bars are 9 wide and 4, 8 and 12 high in a row of 14, and nothing moves', () => {
  const css = read('size-steps.css')
  assert.match(css, /\.ui-size-steps \{ display: inline-flex; align-items: flex-end; gap: 2px;[^}]*block-size: 14px; padding-inline: 5px; border-radius: 5px; background: var\(--rx-selected\)/)
  assert.match(css, /\.ui-size-step::before \{[^}]*block-size: calc\(4px \+ var\(--ui-size-step\) \* 4px\); border-radius: 2px; background: var\(--rx-dim\) \}/)
  assert.match(css, /\.ui-size-step\[aria-checked=true\]::before \{ background: var\(--rx-text\) \}/)
  assert.match(css, /\.ui-size-step \{[^}]*inline-size: 9px; block-size: 14px/)
  assert.doesNotMatch(css, /animation|transition/)
  assert.doesNotMatch(read('size-steps.js'), /setInterval|setTimeout|requestAnimationFrame/)
})
