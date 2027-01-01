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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-link-lines-'))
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
  const old = globalThis.document
  globalThis.document = window.document
  return { window, main: window.document.querySelector('main'), close() { globalThis.document = old } }
}

const rect = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height })

test('linkPath goes side to side between boxes beside each other and bottom to top between stacked ones', { skip }, async () => {
  const { linkPath } = await load('link-lines')
  const base = rect(10, 20, 600, 400)
  assert.equal(linkPath(rect(10, 20, 100, 40), rect(210, 120, 100, 40), base), 'M100,20 C150,20 150,120 200,120')
  // The second starts before the first ends: they are stacked.
  assert.equal(linkPath(rect(10, 20, 100, 40), rect(10, 100, 100, 40), base), 'M50,40 C50,60 50,60 50,80')
})

test('linkLines lays the columns of the host out and draws one still line for each pair whose ends exist', { skip }, async () => {
  const env = await page()
  try {
    const { linkLines } = await load('link-lines')
    const places = { a: rect(0, 0, 100, 40), hub: rect(200, 100, 100, 40), b: rect(400, 0, 100, 40) }
    const box = id => { const el = env.window.document.createElement('div'); el.dataset.node = id; el.textContent = id; el.getBoundingClientRect = () => places[id]; return el }
    const view = linkLines({
      label: 'Who asks and which Mac answers', columns: [box('a'), box('hub'), box('b')],
      edges: [{ from: 'a', to: 'hub', active: true, dashed: true }, { from: 'hub', to: 'b', dashed: true }, { from: 'hub', to: 'gone' }],
    })
    view.getBoundingClientRect = () => rect(0, 0, 500, 140)
    env.main.append(view)
    view.update({})
    await tick()
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label')], ['group', 'Who asks and which Mac answers'])
    assert.deepEqual([...view.querySelectorAll('.ui-links-column')].map(column => column.textContent), ['a', 'hub', 'b'])
    const lines = view.querySelector('.ui-links-lines')
    assert.deepEqual([lines.getAttribute('aria-hidden'), lines.namespaceURI], ['true', 'http://www.w3.org/2000/svg'])
    assert.deepEqual([...lines.children].map(path => [path.getAttribute('d'), path.hasAttribute('data-active'), path.hasAttribute('data-dashed')]), [
      ['M100,20 C150,20 150,120 200,120', true, true],
      ['M300,120 C350,120 350,20 400,20', false, true],
    ])
    // New pairs are drawn again, once; a template sets the columns.
    view.update({ edges: [{ from: 'a', to: 'b' }], template: 'minmax(0, 1fr) 220px minmax(0, 2fr)' })
    await tick()
    assert.deepEqual([...view.querySelectorAll('.ui-links-lines path')].map(path => path.getAttribute('d')), ['M100,20 C250,20 250,20 400,20'])
    assert.equal(view.style.gridTemplateColumns, 'minmax(0, 1fr) 220px minmax(0, 2fr)')
  } finally { env.close() }
})

test('LinkLines is the same part in React', { skip }, async () => {
  const env = await page()
  try {
    const React = need('react'), { createRoot } = need('react-dom/client'), { act } = React
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    globalThis.window = env.window
    const { LinkLines } = await load('react-status')
    const root = createRoot(env.main), node = id => React.createElement('div', { 'data-node': id }, id)
    await act(() => root.render(React.createElement(LinkLines, { label: 'Routes', columns: [node('a'), node('b')], edges: [{ from: 'a', to: 'b', active: true }] })))
    assert.deepEqual([...env.main.querySelectorAll('.ui-links-column')].map(column => column.textContent), ['a', 'b'])
    assert.deepEqual([...env.main.querySelectorAll('.ui-links-lines path')].map(path => path.hasAttribute('data-active')), [true])
    await act(() => root.unmount())
  } finally { env.close(); delete globalThis.window }
})

test('the lines never move and are measured on a change of size, not on a clock', () => {
  const css = read('link-lines.css'), js = read('link-lines.js')
  assert.doesNotMatch(css, /animation|transition/)
  assert.doesNotMatch(js, /setInterval|setTimeout|requestAnimationFrame/)
  assert.match(js, /new view\.ResizeObserver\(draw\)/)
  assert.match(css, /\.ui-links-lines \{ position: absolute; inset: 0;[^}]*pointer-events: none \}/)
})
