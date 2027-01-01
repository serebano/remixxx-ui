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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-zoom-'))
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


const key = (env, target, name, more) => { const event = new env.window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, metaKey: true, ...more }); target.dispatchEvent(event); return event.defaultPrevented }

test('the steps are 80 to 150 by 10; another size is the nearest step and halfway goes up', async () => {
  const { zoomSteps, zoomStep, zoomNext } = await import('./ui/lib/zoom.js')
  assert.deepEqual(zoomSteps(), [80, 90, 100, 110, 120, 130, 140, 150])
  assert.deepEqual([125, 84, 85, 10, 400, 100, NaN].map(zoomStep), [130, 80, 90, 80, 150, 100, 100])
  assert.deepEqual([zoomNext(100, 1), zoomNext(100, -1), zoomNext(150, 1), zoomNext(80, -1), zoomNext(125, 1)], [110, 90, 150, 80, 140])
  zoomSteps().push(200)
  assert.equal(zoomSteps().length, 8, 'a caller cannot change the steps')
})

test('zoomState hands each change to the host once, says it to those who listen, and does nothing at a last step', async () => {
  const { zoomState } = await import('./ui/lib/zoom.js')
  const applied = [], said = [], changed = []
  const zoom = zoomState({ percent: 125, apply: percent => applied.push(percent), onChange: percent => changed.push(percent), keys: false })
  const stop = zoom.subscribe(change => said.push(change))
  assert.deepEqual([zoom.percent, applied], [130, []], 'the host put the first size in place itself')
  assert.deepEqual([zoom.in(), zoom.in(), zoom.in(), zoom.percent, zoom.atLimit], [true, true, false, 150, true])
  assert.deepEqual(applied, [140, 150])
  assert.deepEqual(said, [{ percent: 140, atLimit: false }, { percent: 150, atLimit: true }])
  assert.deepEqual([zoom.reset(), zoom.reset(), zoom.out(), zoom.set(80), zoom.out()], [true, false, true, true, false])
  assert.deepEqual(applied, [140, 150, 100, 90, 80])
  // The host changed it from its menu: taken over, said, and not applied a second time.
  assert.deepEqual([zoom.sync(110), zoom.percent, applied.length, said.at(-1), changed], [true, 110, 5, { percent: 110, atLimit: false }, [140, 150, 100, 90, 80]])
  stop()
  zoom.set(120)
  assert.equal(said.length, 6)
  zoom.destroy()
})

test('without a host the page is zoomed on its root with --ui-zoom beside it, and Command with +, =, - and 0 step it', { skip }, async () => {
  const env = await page()
  try {
    const { zoomState } = await load('zoom')
    const root = env.window.document.documentElement
    const zoom = zoomState()
    // jsdom does not keep the zoom property; the zoom itself is measured in a browser.
    assert.equal(root.style.getPropertyValue('--ui-zoom'), '')
    assert.equal(key(env, env.main, '='), true)
    assert.deepEqual([zoom.percent, root.style.getPropertyValue('--ui-zoom')], [110, '1.1'])
    key(env, env.main, '+'); key(env, env.main, '-'); key(env, env.main, '-'); key(env, env.main, '-')
    assert.deepEqual([zoom.percent, root.style.getPropertyValue('--ui-zoom')], [90, '0.9'])
    assert.equal(key(env, env.main, '0', { metaKey: false, ctrlKey: true }), true)
    assert.deepEqual([zoom.percent, root.style.getPropertyValue('--ui-zoom')], [100, ''])
    // Without Command, or with Option, the key belongs to the page.
    assert.deepEqual([key(env, env.main, '=', { metaKey: false }), key(env, env.main, '=', { altKey: true }), key(env, env.main, 'a'), zoom.percent], [false, false, false, 100])
    zoom.destroy()
    assert.deepEqual([key(env, env.main, '='), zoom.percent], [false, 100], 'after destroy no key is heard')
    // A host with its own menu: no keys here, and a size to start from is the host's to apply.
    const hosted = zoomState({ percent: 130, keys: false, apply() {} })
    assert.deepEqual([key(env, env.main, '='), hosted.percent, root.style.getPropertyValue('--ui-zoom')], [false, 130, ''])
    // A part of a page: its own root, and the size to start from is put in place at once.
    const part = env.window.document.createElement('div'), own = zoomState({ percent: 80, root: part, keys: false })
    assert.deepEqual([part.style.getPropertyValue('--ui-zoom'), own.atLimit], ['0.8', true])
  } finally { env.close() }
})

test('zoomControl is a group of three buttons: the ends are locked at the last steps and the size puts 100% back, in both forms', { skip }, async () => {
  const env = await page()
  try {
    const { zoomControl } = await load('zoom')
    const asked = []
    const control = zoomControl({ percent: 100, onChange: percent => asked.push(percent) })
    env.main.append(control)
    const [out, reset, more] = control.querySelectorAll('button')
    assert.deepEqual([control.getAttribute('role'), control.getAttribute('aria-label'), control.className], ['group', 'Zoom', 'ui-zoom'])
    assert.deepEqual([out, reset, more].map(button => button.getAttribute('aria-label')), ['Zoom Out', 'Actual Size, 100%', 'Zoom In'])
    assert.deepEqual([reset.textContent, reset.getAttribute('aria-disabled'), out.getAttribute('aria-disabled'), more.tabIndex], ['100%', 'true', null, 0])
    more.click(); out.click(); reset.click()
    assert.deepEqual(asked, [110, 90], 'the size does nothing at 100%')
    control.update({ percent: 150 })
    await tick()
    const last = control.querySelectorAll('button')
    assert.deepEqual([last[1].textContent, last[2].getAttribute('aria-disabled'), last[1].getAttribute('aria-disabled')], ['150%', 'true', null])
    last[2].click(); last[1].click(); last[0].click()
    assert.deepEqual(asked, [110, 90, 100, 140])
    control.update({ percent: 80, disabled: true, label: 'Interface size', labels: { out: 'Smaller' } })
    await tick()
    const locked = control.querySelectorAll('button')
    assert.deepEqual([control.getAttribute('aria-label'), control.getAttribute('aria-disabled'), locked[0].getAttribute('aria-label'), locked[2].getAttribute('aria-label')], ['Interface size', 'true', 'Smaller', 'Zoom In'])
    locked[2].click()
    assert.equal(asked.length, 4)
    const React = need('react'), { renderToStaticMarkup } = need('react-dom/server'), { ZoomControl } = await load('react-status')
    const html = renderToStaticMarkup(React.createElement(ZoomControl, { percent: 110 }))
    assert.match(html, /class="ui-zoom" role="group" aria-label="Zoom"[^]*aria-label="Actual Size, 110%"[^]*110%/)
  } finally { env.close() }
})

test('the row has one height, digits of one width, and no motion', () => {
  const sheet = read('zoom.css')
  assert.ok(sheet.includes('.rx2 .ui-zoom > .r-button { flex: none; min-block-size: var(--ui-zoom-row, 24px); block-size: var(--ui-zoom-row, 24px) }'))
  assert.ok(sheet.includes('font-variant-numeric: tabular-nums'))
  assert.doesNotMatch(sheet, /animation|transition/)
  const pkg = JSON.parse(read('package.json'))
  assert.deepEqual([pkg.exports['./zoom'], pkg.exports['./zoom.css']], [{ types: './zoom.d.ts', default: './zoom.js' }, './zoom.css'])
})
