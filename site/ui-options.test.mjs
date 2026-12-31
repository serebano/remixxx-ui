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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-options-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('options that replace rules of a page: wrapping buttons, one-line badges, a toned row end and the line under a bar', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { button, badge, navRow, toolbar } = await load('index')
    assert.deepEqual([button('Save').hasAttribute('data-wrap'), button('A long name', { wrap: true }).dataset.wrap, button('A long name', { wrap: 'ellipsis' }).dataset.wrap], [false, 'lines', 'ellipsis'])
    assert.deepEqual([badge('New').hasAttribute('data-wrap'), badge('Not connected', 'neutral', { wrap: false }).dataset.wrap, badge('A long state', 'neutral', { wrap: 'lines' }).dataset.wrap, navRow('A long name', null, false, null, { wrap: true }).dataset.wrap], [false, 'none', 'lines', 'lines'])
    assert.deepEqual([navRow('Engine', null, false, null, { end: 'Ready' }).hasAttribute('data-tone'), navRow('Engine', null, false, null, { end: 'Offline', tone: 'error' }).dataset.tone], [false, 'error'])
    // A press on what lies behind a dialog closes it; a press inside it, or with data-keep, does not.
    const { dialog } = await load('index')
    const sheet = dialog('Details', 'Text'), closed = []
    sheet.close = () => closed.push('closed')
    sheet.getBoundingClientRect = () => ({ left: 100, right: 300, top: 100, bottom: 200 })
    document.body.append(sheet)
    const click = (target, x, y) => target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, clientX: x, clientY: y }))
    const down = (target, x, y) => target.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }))
    down(sheet, 150, 150); click(sheet, 150, 150); down(sheet.firstChild, 120, 120); click(sheet.firstChild, 20, 20)
    // Pressed inside, as to select text, and released outside: it stays open. So does a release outside without a press.
    down(sheet.firstChild, 150, 150); click(sheet, 20, 20)
    click(sheet, 20, 20)
    assert.deepEqual(closed, [])
    down(sheet, 20, 20); click(sheet, 20, 20)
    sheet.setAttribute('data-keep', '')
    down(sheet, 20, 20); click(sheet, 20, 20)
    assert.deepEqual(closed, ['closed'])
    const plain = toolbar('Files'), lined = toolbar({ divider: true }, 'Files'), bare = toolbar({ divider: false }, button('Open'))
    assert.deepEqual([plain.hasAttribute('data-divider'), lined.dataset.divider, bare.dataset.divider, lined.textContent, lined.hasAttribute('data-named'), bare.children.length], [false, 'on', 'off', 'Files', true, 1])
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
  const css = read('ui.css')
  assert.match(css, /\.rx2 \.r-button\[data-wrap=lines\] \{ block-size: auto; min-block-size: var\(--ui-control\); padding-block: 4px; white-space: normal; overflow-wrap: anywhere; text-align: start \}/)
  assert.match(css, /\.rx2 \.r-button\[data-wrap=ellipsis\] \{[^}]*max-inline-size: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap/)
  assert.match(css, /\.rx2 \.r-badge\[data-wrap=none\] \{ white-space: nowrap \}/)
  // A region that shows names in full, and the parts that always break a word longer than its line.
  for (const part of ['.r-button:not(.r-only)', '.r-nav', '.r-nav-detail', '.r-badge', '.rk-row', '.ui-page-title', '.ui-page-hint', '.ui-dir-name', '.ui-dir-hint',
    '.r-setting-label', '.r-message', '.r-notice', '.r-tools', '.rd-tile', '.r-dialog', '.ui-status-line']) assert.ok(css.includes('.rx2 [data-text=wrap] ' + part), part)
  assert.ok(css.includes('.rx2 [data-text=wrap] .r-button > small { white-space: nowrap }'))
  assert.ok(css.includes('.rx2 .r-dialog, .rx2 .r-notice, .rx2 .rd-tile, .rx2 .r-message, .rx2 .r-tools, .rx2 .r-setting-label { overflow-wrap: anywhere }'))
  assert.ok(css.includes('.rx2 .r-select select { text-overflow: ellipsis }'))
  assert.ok(css.includes('.rx2 .ui-status-line { white-space: pre-line }'))
  assert.ok(css.includes('.rx2 .rd-crumbs[data-inset] { padding: var(--ui-gap) var(--ui-pad) 0 }'))
  assert.ok(css.includes('.rx2 .r-message, .rx2 .rd-log { user-select: text; -webkit-user-select: text }'))
  for (const [tone, colour] of [['ok', 'ok'], ['warn', 'warn'], ['error', 'danger']]) assert.ok(css.includes(`.rx2 .r-nav[data-tone=${tone}] > .r-nav-after { color: var(--rx-${colour}) }`), tone)
  assert.match(css, /\.rx2 \.r-toolbar\[data-divider=on\] \{ border-block-end: \.5px solid var\(--rx-rule\) \}/)
  assert.match(css, /\.rx2 \.r-toolbar\[data-divider=off\] \{ border-block-end: 0 \}/)
})

test('React: a wrapping Button, and a table row that says what a press on it does', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server'), h = React.createElement
  const { Button, DataTable } = await load('react')
  assert.match(server.renderToStaticMarkup(h(Button, { wrap: true }, 'A long name')), /data-wrap="lines"/)
  assert.match(server.renderToStaticMarkup(h(Button, { wrap: 'ellipsis' }, 'A long name')), /data-wrap="ellipsis"/)
  assert.doesNotMatch(server.renderToStaticMarkup(h(Button, null, 'Save')), /data-wrap/)
  const columns = [{ id: 'name', header: 'Name', cell: row => row.name }], rows = [{ id: 'a', name: 'First' }, { id: 'b', name: 'Second' }]
  const table = props => server.renderToStaticMarkup(h(DataTable, { rows, columns, rowId: row => row.id, label: 'Requests', noun: 'requests', total: rows.length, page: 1, totalPages: 1, onPageChange() {}, empty: 'None', ...props }))
  const said = table({ onRowAction() {}, rowActionLabel: 'Open the full request record' })
  assert.equal(said.split('title="Open the full request record" aria-description="Open the full request record"').length, 3)
  assert.match(table({ onRowAction() {}, rowActionLabel: row => 'Open ' + row.name }), /title="Open First" aria-description="Open First"[^]*title="Open Second"/)
  const { EmptyState } = await load('react')
  assert.match(server.renderToStaticMarkup(h(EmptyState, { title: 'Overview unavailable', hint: 'Check the engine.', glyph: 'server', actions: [h('button', { key: 'a', type: 'button' }, 'Try again'), h('button', { key: 'b', type: 'button' }, 'Open Settings')] })),
    /<small>Check the engine\.<\/small><div class="rd-empty-actions"><button type="button">Try again<\/button><button type="button">Open Settings<\/button><\/div><\/div>$/)
  assert.doesNotMatch(server.renderToStaticMarkup(h(EmptyState, { title: 'Nothing yet', glyph: 'server' })), /rd-empty-actions/)
  // Without the words, or without an action, a row is as it was.
  for (const html of [table({ onRowAction() {} }), table({ rowActionLabel: 'Open' }), table({})]) assert.doesNotMatch(html, /<tr[^>]*(title|aria-description)=/)
})
