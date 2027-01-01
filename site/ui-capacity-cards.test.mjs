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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-capacity-'))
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

test('capacityCards shows the share of each thing, a card for each with its reading and facts, and opens on a press', { skip }, async () => {
  const env = await page()
  try {
    const { capacityCards } = await load('capacity-cards')
    const opened = []
    const items = [
      { id: 'a', title: 'Studio Mac', used: 32, total: 128, facts: ['GPU 21.4 GB', '12 jobs · 40 images (1 h)'], openLabel: 'Open Studio Mac' },
      { id: 'b', title: 'Desk Mac', used: 48, total: 64, facts: ['GPU 6.0 GB'], alert: '2 errors', color: 'rgb(1, 2, 3)' },
    ]
    const view = capacityCards({ label: 'Memory by Mac', items, onOpen: id => opened.push(id) })
    env.main.append(view)
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label')], ['group', 'Memory by Mac'])
    // The bar of the whole says each share in words and draws it by its size.
    const whole = view.querySelector('.ui-capacity-whole')
    assert.deepEqual([whole.getAttribute('role'), whole.getAttribute('aria-label')], ['img', 'Studio Mac: 128 GB, Desk Mac: 64 GB'])
    assert.deepEqual([...whole.children].map(part => [part.title, Math.round(parseFloat(part.style.inlineSize))]), [['Studio Mac: 128 GB', 67], ['Desk Mac: 64 GB', 33]])
    // One card for each: a button with its reading, its bar, its facts and what needs attention.
    const cards = [...view.querySelectorAll('.ui-capacity-card')]
    assert.deepEqual(cards.map(card => [card.tagName, card.dataset.id, card.getAttribute('aria-label'), card.querySelector('.ui-capacity-reading').textContent,
      card.querySelector('.ui-capacity-meter > span').style.inlineSize, [...card.querySelectorAll('.ui-capacity-facts > span')].map(fact => fact.textContent)]), [
      ['BUTTON', 'a', 'Open Studio Mac', '32 / 128 GB', '25%', ['GPU 21.4 GB', '12 jobs · 40 images (1 h)']],
      ['BUTTON', 'b', null, '48 / 64 GB', '75%', ['GPU 6.0 GB', '2 errors']],
    ])
    assert.equal(cards[1].querySelector('.ui-capacity-alert').textContent, '2 errors')
    assert.equal(cards[1].querySelector('.ui-capacity-dot').style.background, 'rgb(1, 2, 3)')
    assert.equal(cards[0].querySelector('.ui-capacity-meter').getAttribute('aria-hidden'), 'true')
    cards[1].click()
    assert.deepEqual(opened, ['b'])
    // Without onOpen the cards are no buttons; one thing alone has no bar of the whole; a use over the whole fills the bar and no more.
    view.update({ onOpen: undefined, items: [{ id: 'c', title: 'MacBook', used: 40, total: 32 }], unit: '', format: n => n.toFixed(1) })
    await tick()
    const one = view.querySelector('.ui-capacity-card')
    assert.deepEqual([one.tagName, view.querySelector('.ui-capacity-whole'), one.querySelector('.ui-capacity-reading').textContent, one.querySelector('.ui-capacity-meter > span').style.inlineSize, one.querySelector('.ui-capacity-facts')],
      ['DIV', null, '40.0 / 32.0', '100%', null])
  } finally { env.close() }
})

test('CapacityCards is the same part in React', { skip }, async () => {
  const env = await page()
  try {
    const React = need('react'), { createRoot } = need('react-dom/client'), { act } = React
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    globalThis.window = env.window
    const { CapacityCards } = await load('react-status')
    const opened = [], root = createRoot(env.main)
    await act(() => root.render(React.createElement(CapacityCards, { label: 'Memory by Mac', onOpen: id => opened.push(id), items: [{ id: 'a', title: 'Studio Mac', used: 1, total: 2 }, { id: 'b', title: 'Desk Mac', used: 1, total: 2 }] })))
    assert.equal(env.main.querySelectorAll('button.ui-capacity-card').length, 2)
    await act(() => env.main.querySelector('button.ui-capacity-card').click())
    assert.deepEqual(opened, ['a'])
    await act(() => root.unmount())
  } finally { env.close(); delete globalThis.window }
})

test('capacity cards do not move at rest and keep their colours when the system draws its own', () => {
  const css = read('capacity-cards.css')
  assert.doesNotMatch(css, /animation|transition/)
  assert.match(css, /forced-colors: active[\s\S]*forced-color-adjust: none/)
  assert.match(css, /grid-template-columns: repeat\(auto-fill, minmax\(min\(100%, 280px\), 1fr\)\)/)
})
