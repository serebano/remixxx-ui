// List and detail, and the provider row, without a browser: node --test site/ui-list-detail.test.mjs
// jsdom and React come from UI_DEPS, as in ui-page.test.mjs. Layout is checked in a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS'
const tick = () => new Promise(done => setTimeout(done))
const sheet = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

let parts, rows, core, w, doc, React, server
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-list-detail-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w) })
  React = need('react'); server = need('react-dom/server')
  const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  ;[parts, rows, core] = await Promise.all([load('list-detail'), load('provider-row'), load('core')])
}
const key = (target, name) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }); target.dispatchEvent(event); return event }

test('the list keeps its element while the detail opens and closes', { skip }, async () => {
  const list = doc.createElement('div'), field = doc.createElement('input'), row = doc.createElement('button')
  list.append(row, field)
  const said = []
  const view = parts.listDetail({ label: 'Sites', list, detail: 'North', onClose: () => said.push('close'), onStep: step => said.push(step) })
  doc.body.append(view)
  const region = view.querySelector('.ui-list-detail-list')
  assert.deepEqual([view.className, view.hasAttribute('data-open'), region.getAttribute('role'), region.getAttribute('aria-label')], ['ui-list-detail', false, 'region', 'Sites'])
  assert.equal(view.querySelector('.ui-list-detail-detail'), null)
  // Closed: Escape is not ours, the arrows still step.
  assert.equal(key(row, 'Escape').defaultPrevented, false)
  key(row, 'ArrowDown'); key(row, 'ArrowUp')
  assert.deepEqual(said, [1, -1])
  view.update({ open: true, detailLabel: 'North' }); await tick()
  assert.equal(view.querySelector('.ui-list-detail-list'), region, 'the same list element')
  assert.equal(region.firstChild, list)
  const detail = view.querySelector('.ui-list-detail-detail')
  assert.deepEqual([view.hasAttribute('data-open'), detail.tagName, detail.getAttribute('aria-label'), detail.querySelector('.ui-list-detail-body').textContent], [true, 'SECTION', 'North', 'North'])
  assert.equal(detail.querySelector('.ui-list-detail-back').textContent, 'Back')
  // Keys in a field are the field's.
  key(field, 'ArrowDown'); key(field, 'Escape')
  assert.deepEqual(said, [1, -1])
  assert.equal(key(detail, 'Escape').defaultPrevented, true)
  detail.querySelector('.ui-list-detail-back').click()
  assert.deepEqual(said, [1, -1, 'close', 'close'])
  view.update({ open: false }); await tick()
  assert.equal(view.querySelector('.ui-list-detail-list'), region)
  assert.equal(view.querySelector('.ui-list-detail-detail'), null)
  view.remove()
})

test('list and detail stand side by side: 320, at most 160 ms, still with reduced motion, whole place under 900', () => {
  const css = sheet('list-detail.css')
  assert.match(css, /\.ui-list-detail\[data-open\] > \.ui-list-detail-panes \{ grid-template-columns: var\(--ui-list-detail-list, 320px\) minmax\(0, 1fr\) \}/)
  assert.match(css, /transition: grid-template-columns \.16s ease-out/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \.rx2 \.ui-list-detail-panes \{ transition: none \} \}/)
  assert.match(css, /@container ui-list-detail \(max-width: 899\.98px\)/)
  assert.match(css, /\.ui-list-detail\[data-open\] \.ui-list-detail-list \{ visibility: hidden \}/)
  // Nothing floats over the list: no fixed or absolute place, and no endless motion.
  assert.doesNotMatch(css, /position:\s*(absolute|fixed)|infinite/)
  for (const time of css.matchAll(/([\d.]+)s\b/g)) assert.ok(Number(time[1]) <= .16, time[0])
})

test('a provider row says its state or its work, never both, and has one action', { skip }, async () => {
  const mark = doc.createElementNS('http://www.w3.org/2000/svg', 'svg')
  let pressed = 0
  const row = rows.providerRow({ icon: mark, name: 'Northwind Agent', tag: 'Pro', detail: 'sam@example.com', state: { label: 'Signed in', tone: 'ok' }, action: { label: 'Sign out', name: 'Sign out of Northwind Agent', onPress: () => pressed++ } })
  doc.body.append(row)
  assert.equal(row.querySelector('.ui-provider-icon').getAttribute('aria-hidden'), 'true')
  assert.equal(row.querySelector('.ui-provider-icon').firstChild, mark)
  assert.deepEqual([...row.querySelectorAll('.ui-provider-title, .ui-provider-tag, .ui-provider-detail, .ui-provider-state')].map(el => el.textContent), ['Northwind Agent', 'Pro', 'sam@example.com', 'Signed in'])
  assert.equal(row.querySelector('.ui-provider-detail').title, 'sam@example.com')
  assert.equal(row.querySelector('.ui-provider-state').dataset.tone, 'ok')
  const action = row.querySelectorAll('button')
  assert.equal(action.length, 1)
  assert.deepEqual([action[0].textContent, action[0].getAttribute('aria-label')], ['Sign out', 'Sign out of Northwind Agent'])
  action[0].click()
  assert.equal(pressed, 1)
  row.update({ progress: { label: 'Installing', value: .424 } }); await tick()
  assert.equal(row.querySelector('.ui-provider-state'), null, 'the work stands where the state was')
  const work = row.querySelector('[role=progressbar]')
  assert.deepEqual([work.getAttribute('aria-label'), work.getAttribute('aria-valuenow'), row.querySelector('.ui-provider-bar').style.inlineSize], ['Installing', '42', '42%'])
  assert.equal(row.textContent.match(/%/g).length, 1, 'one percentage')
  assert.equal(row.textContent.match(/Installing/g).length, 1)
  assert.equal(row.querySelector('button'), action[0], 'the action keeps its element')
  row.update({ progress: { label: 'Waiting' }, action: { label: 'Cancel', disabled: true, onPress: () => pressed++ } }); await tick()
  assert.equal(row.querySelector('.ui-provider-percent'), null)
  assert.equal(row.querySelector('[role=progressbar]').hasAttribute('aria-valuenow'), false)
  row.querySelector('button').click()
  assert.equal(pressed, 1, 'a locked action does nothing')
  row.remove()
})

test('a provider list gives every action the same width and cuts long text', { skip }, async () => {
  const list = rows.providerList({ label: 'Agents', rows: [{ id: 'a', name: 'One', action: { label: 'Install' } }, { id: 'b', name: 'Two', action: { label: 'Sign out' } }] })
  assert.deepEqual([list.tagName, list.getAttribute('aria-label'), [...list.children].map(item => item.tagName).join()], ['UL', 'Agents', 'LI,LI'])
  const first = list.children[0]
  list.update({ rows: [{ id: 'b', name: 'Two' }, { id: 'a', name: 'One', state: { label: 'Ready' } }] }); await tick()
  assert.equal(list.children[1], first, 'rows are matched by their ID')
  const css = sheet('provider-row.css')
  assert.match(css, /\.ui-provider-row > \.ui-provider-action \{[^}]*inline-size: var\(--ui-provider-action, 96px\)/)
  for (const part of ['title', 'detail']) assert.match(css, new RegExp('\\.ui-provider-' + part + ' \\{[^}]*white-space: nowrap; text-overflow: ellipsis'))
  assert.doesNotMatch(css, /infinite/)
  const html = server.renderToStaticMarkup(React.createElement(core.react(rows.definition, React), { label: 'Agents', rows: [{ id: 'a', name: 'One', progress: { label: 'Installing', value: 1 } }] }))
  assert.match(html, /<ul class="ui-provider-list" role="list" aria-label="Agents"><li class="ui-provider-row" data-busy="">[^]*aria-valuenow="100"[^]*100%/)
})

test('a heading stands beside Back, in the bar of the detail', { skip }, async () => {
  const pill = doc.createElement('span')
  pill.textContent = 'Ready'
  const view = parts.listDetail({ label: 'Sites', list: doc.createElement('div'), detail: 'Body', open: true, detailLabel: 'North', heading: ['North site', pill] })
  doc.body.append(view); await tick()
  const bar = view.querySelector('.ui-list-detail-bar')
  assert.deepEqual([...bar.children].map(el => el.className), ['r-button ui-list-detail-back', 'ui-list-detail-heading'])
  assert.deepEqual([bar.lastChild.textContent, bar.lastChild.lastChild], ['North siteReady', pill], 'text and an element of the host, in the order given')
  view.update({ heading: '' }); await tick()
  assert.equal(view.querySelector('.ui-list-detail-heading'), null, 'no heading, no empty element')
  assert.match(sheet('list-detail.css'), /\.ui-list-detail-heading \{[^}]*flex: 1[^}]*text-overflow: ellipsis/)
  view.remove()
})
