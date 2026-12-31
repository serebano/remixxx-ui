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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-action-card-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('actionCard: actions or the steps of what runs, closed by Escape and a press outside, with the focus back on its button', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"><button id="open">Site online</button><p id="else">Elsewhere</p></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { actionCard } = await load('action-card')
    const anchor = document.querySelector('#open'), said = []
    anchor.getBoundingClientRect = () => ({ left: 300, right: 400, top: 40, bottom: 68, width: 100, height: 28 })
    const actions = [{ id: 'open', label: 'Open', glyph: 'globe' }, { id: 'copy', label: 'Copy address', action: 'clipboard.copy', args: { what: 'address' } }, { id: 'offline', label: 'Take offline…', tone: 'danger', disabled: true }]
    const card = actionCard({ anchor, title: 'sample.example', message: 'Could not reach the server.', tone: 'error', actions, onAction: (...args) => said.push(args), onClose: how => said.push(['close', how]) })
    document.querySelector('main').append(card)
    await tick()
    assert.deepEqual([card.className, card.getAttribute('role'), card.getAttribute('aria-label'), card.hasAttribute('data-working')], ['ui-action-card', 'dialog', 'sample.example', false])
    const message = card.querySelector('.ui-action-card-message')
    assert.deepEqual([card.querySelector('h3').textContent, message.textContent, message.dataset.tone, message.getAttribute('role')], ['sample.example', 'Could not reach the server.', 'error', 'alert'])
    const rows = [...card.querySelectorAll('button.ui-action-card-action')]
    assert.deepEqual(rows.map(el => [el.textContent, el.dataset.action, el.dataset.tone, el.disabled, el.firstChild.tagName.toLowerCase()]),
      [['Open', 'open', undefined, false, 'svg'], ['Copy address', 'clipboard.copy', undefined, false, 'span'], ['Take offline…', 'offline', 'danger', true, 'span']])
    // Under its button, the far edges in line; the first action has the focus.
    assert.deepEqual([card.style.top, document.activeElement], ['74px', rows[0]])
    for (const row of rows) row.click()
    assert.deepEqual(said, [['open'], ['copy', { action: 'clipboard.copy', args: { what: 'address' } }]])
    // Escape and a press outside ask the host to close; a press on the card or on its button does not.
    card.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    for (const target of [rows[0], anchor, document.querySelector('#else')]) target.dispatchEvent(new window.Event('pointerdown', { bubbles: true }))
    assert.deepEqual(said.slice(2), [['close', 'escape'], ['close', 'outside']])
    // While something runs: its steps in the place of the actions, a bar, the time and Stop.
    let stopped = 0
    card.update({ message: undefined, tone: undefined, steps: [{ id: 'a', text: 'Packed', state: 'done' }, { id: 'b', text: 'Sending', state: 'running' }, { id: 'c', text: 'Checking' }], progress: 0.4, time: '0:12', stop: { label: 'Stop', onPress: () => stopped++ } })
    await tick()
    assert.deepEqual([card.hasAttribute('data-working'), card.querySelector('.ui-action-card-actions'), [...card.querySelectorAll('.ui-action-card-step')].map(el => [el.dataset.state, el.getAttribute('aria-current'), el.textContent])],
      [true, null, [['done', null, 'Packed'], ['running', 'step', 'Sending'], ['waiting', null, 'Checking']]])
    const bar = card.querySelector('[role=progressbar]')
    assert.deepEqual([bar.getAttribute('aria-valuenow'), bar.style.getPropertyValue('--ui-action-card-share'), card.querySelector('.ui-action-card-time').textContent], ['40', '0.4', '0:12'])
    const stop = card.querySelector('.ui-action-card-stop')
    stop.click()
    card.update({ stop: { label: 'Stopping…', busy: true, onPress: () => stopped++ } })
    await tick()
    stop.click()
    assert.deepEqual([stopped, stop.textContent, stop.getAttribute('aria-disabled')], [1, 'Stopping…', 'true'])
    // Gone: the focus is on the button again, and nothing outside is heard any more.
    stop.focus()
    card.dispose(); card.remove()
    document.querySelector('#else').dispatchEvent(new window.Event('pointerdown', { bubbles: true }))
    assert.deepEqual([document.activeElement, said.length], [anchor, 4])
  } finally {
    globalThis.document = old.document
    window.close()
  }
  const css = read('action-card.css')
  assert.match(css, /\.ui-action-card \{ position: fixed; z-index: 1000; box-sizing: border-box; inline-size: 285px;/)
  assert.match(css, /\.ui-action-card-message\[data-tone=error\] \{ color: var\(--rx-danger\) \}/)
  assert.match(css, /\.ui-action-card-step\[data-state=done\] > \.ui-action-card-mark \{ color: var\(--rx-green\) \}/)
})
