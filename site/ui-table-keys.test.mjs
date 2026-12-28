// The arrow keys of a table, without a browser: node --test site/ui-table-keys.test.mjs
// jsdom, React 19 and react-dom come from UI_DEPS or node_modules. Without them these tests are skipped with a note.
// Scrolling, real Tab keys and both engines are checked in a browser.
import test from 'node:test'
import strict from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
let w, doc, React, createRoot, server, ui, R
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-table-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body class="rx2"></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { window: w, document: doc, Option: w.Option, Event: w.Event, AbortController: w.AbortController, AbortSignal: w.AbortSignal, MutationObserver: w.MutationObserver, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement, ResizeObserver: w.ResizeObserver, getComputedStyle: w.getComputedStyle.bind(w), CSS: { supports: () => false }, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react'); createRoot = need('react-dom/client').createRoot; server = need('react-dom/server')
  ui = await import(pathToFileURL(join(temp, 'lib/desktop.js')).href)
  R = await import(pathToFileURL(join(temp, 'lib/react.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
// Elements are compared by a short name. A failed comparison prints both sides, and to print an element of jsdom, with React
// on it, takes minutes and gigabytes.
const names = new WeakMap
let count = 0
const plain = x => Array.isArray(x) ? x.map(plain) : !x?.nodeType ? x : names.get(x) ?? (names.set(x, `<${x.localName}> ${++count} ${x.textContent.slice(0, 20)}`), names.get(x))
const assert = { ...strict, equal: (a, b, note) => strict.equal(plain(a), plain(b), note), deepEqual: (a, b, note) => strict.deepEqual(plain(a), plain(b), note) }
const h = (...args) => React.createElement(...args), act = fn => React.act(async () => fn())
const press = (key, more) => act(() => doc.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })))
const sites = (...ids) => ids.map(id => ({ id, name: 'Site ' + id }))
const calls = []
const columns = [
  { id: 'name', header: 'Name', sortable: true, cell: row => row.name },
  { id: 'note', header: 'Note', cell: row => h('input', { 'aria-label': 'Note ' + row.id, defaultValue: 'text' }) },
  { id: 'date', header: 'Date', card: 'hide', cell: () => 'Today' },
  { id: 'actions', header: '', cell: row => [h('button', { key: 1, onClick: () => calls.push('open ' + row.id) }, 'Open'), h('button', { key: 2, tabIndex: 0 }, 'More'), h('button', { key: 3, tabIndex: -1 }, 'Quiet')] },
]
const table = (rows, more) => h(R.DataTable, { rows, columns, rowId: row => row.id, label: 'Sites', noun: 'sites', total: rows.length, page: 1, totalPages: 1, onPageChange() {}, empty: 'None', ...more })
const row = { onRowAction: r => { calls.push('row ' + r.id) } }
async function mount(element) {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  await act(() => root.render(element))
  return { host, $: selector => host.querySelector(selector), cell: (r, c) => host.querySelector('tbody').rows[r].cells[c], render: next => act(() => root.render(next)), leave: async () => { await act(() => root.unmount()); host.remove(); calls.length = 0 } }
}
const place = () => { const cell = doc.activeElement.closest('td'); return cell && doc.activeElement === cell ? [cell.parentNode.sectionRowIndex, cell.cellIndex] : doc.activeElement.localName }
const stops = host => [...host.querySelectorAll('tbody *')].filter(el => el.tabIndex >= 0)

test('a table that only shows data stays a table; a row action or a selection makes it a grid', { skip }, () => {
  const html = more => server.renderToStaticMarkup(table(sites('a', 'b'), more))
  assert.doesNotMatch(html(), /role=|<t[rd][^>]*tabindex|aria-readonly/)
  const grid = html(row)
  assert.match(grid, /<table aria-label="Sites" role="grid" aria-readonly="true" class=/)
  assert.deepEqual([grid.match(/<td[^>]*tabindex="0"/g).length, grid.match(/<tr[^>]*tabindex/g), grid.match(/role="gridcell"/g).length], [1, null, 8])
  assert.match(html({ selected: new Set, onSelectedChange() {} }), /role="grid"[^>]*aria-multiselectable="true"/)
  const off = html({ ...row, grid: false })
  assert.doesNotMatch(off, /role=/); assert.match(off, /<tr tabindex="0"/)
  assert.match(html({ grid: true }), /role="grid"/)
  assert.match(server.renderToStaticMarkup(h(R.LocalTable, { rows: sites('a'), columns, rowId: r => r.id, label: 'Sites', noun: 'sites', defaultSort: { id: 'name', dir: 'asc' }, empty: '', grid: true })), /role="grid"/)
})

test('the rows are one tab stop, and the keys go from cell to cell', { skip }, async () => {
  const { host, cell, leave } = await mount(table(sites('a', 'b', 'c'), row))
  assert.deepEqual(stops(host), [cell(0, 0)])
  await act(() => cell(0, 0).focus())
  for (const [key, want, more] of [['ArrowLeft', [0, 0]], ['ArrowUp', [0, 0]], ['ArrowRight', [0, 1]], ['ArrowDown', [1, 1]], ['End', [1, 3]], ['Home', [1, 0]], ['End', [2, 3], { ctrlKey: true }], ['Home', [0, 0], { metaKey: true }], ['PageDown', [2, 0]], ['PageUp', [0, 0]]]) {
    await press(key, more)
    assert.deepEqual(place(), want, key)
    assert.deepEqual(stops(host), [doc.activeElement])
  }
  await press('ArrowRight', { altKey: true }); await press('ArrowRight', { metaKey: true })
  assert.deepEqual(place(), [0, 0], 'keys of the browser stay with it')
  await leave()
})

test('Enter and F2 go into a cell, its controls keep their keys, Escape goes back', { skip }, async () => {
  const { host, cell, leave } = await mount(table(sites('a', 'b'), row))
  await act(() => cell(0, 1).focus())
  await press('Enter')
  assert.equal(place(), 'input')
  await press('ArrowDown'); await press('Home'); assert.equal(place(), 'input')
  await press('Escape'); assert.deepEqual(place(), [0, 1])
  await press('End'); await press('F2')
  assert.deepEqual([doc.activeElement.textContent, stops(host).map(el => el.textContent)], ['Open', ['OpenMoreQuiet', 'Open', 'More']], 'inside, Tab reaches the controls of this cell')
  await press('ArrowRight'); assert.equal(doc.activeElement.textContent, 'More')
  await press('ArrowRight'); await press('ArrowLeft'); assert.equal(doc.activeElement.textContent, 'Open')
  await press('F2'); assert.deepEqual([place(), stops(host)], [[0, 3], [cell(0, 3)]])
  // A press on a control is a way in as well.
  await act(() => cell(1, 3).lastChild.previousSibling.focus())
  assert.deepEqual(stops(host).map(el => el.textContent), ['OpenMoreQuiet', 'Open', 'More'])
  assert.deepEqual(calls, [])
  await leave()
})

test('the row action, the selection box and a click', { skip }, async () => {
  let selected
  function App() {
    const [value, set] = React.useState(new Set)
    selected = value
    return table(sites('a', 'b'), { ...row, selected: value, onSelectedChange: set })
  }
  const { cell, $, leave } = await mount(h(App))
  await act(() => cell(1, 0).focus())
  assert.deepEqual(place(), [1, 0])
  await press(' '); assert.deepEqual([[...selected], calls], [['b'], []])
  await press('ArrowRight'); await press('Enter'); await press(' ')
  assert.deepEqual(calls, ['row b', 'row b'])
  await press('ArrowRight'); await press(' ')
  assert.deepEqual([calls.length, place()], [3, [1, 2]], 'Space runs the row action where Enter goes in')
  await act(() => cell(0, 1).click()); await act(() => cell(0, 4).firstChild.click()); await act(() => $('thead input').click())
  assert.deepEqual([calls.slice(3), selected.size], [['row a', 'open a'], 2])
  await leave()
})

test('the focus stays sensible when rows go, come and change their order', { skip }, async () => {
  const { host, cell, $, render, leave } = await mount(table(sites('a', 'b', 'c'), row))
  await act(() => cell(1, 2).focus())
  await render(table(sites('c', 'b', 'a'), row)); assert.deepEqual([place(), doc.activeElement.parentNode.textContent.slice(0, 6)], [[1, 2], 'Site b'])
  await render(table(sites('b', 'c', 'a'), row)); assert.deepEqual(place(), [0, 2], 'it goes with its row')
  await render(table(sites('x', 'y'), row)); assert.deepEqual([place(), stops(host).length], [[0, 2], 1], 'the same place in new rows')
  await act(() => cell(1, 3).firstChild.focus())
  await render(table(sites('x'), row)); assert.deepEqual(place(), [0, 3], 'the button went with its row')
  await render(table([], row)); assert.equal(doc.activeElement, $('section'))
  await render(table(sites('n', 'm'), row)); assert.deepEqual([place(), $('section').hasAttribute('tabindex')], [[0, 3], false])
  // From outside, new rows begin at their first cell and take no focus.
  await act(() => doc.activeElement.blur())
  await render(table(sites('p', 'q'), row)); assert.deepEqual([doc.activeElement, stops(host)], [doc.body, [cell(0, 0)]])
  // A control that a cell gets later is not a tab stop of its own.
  await act(() => { cell(1, 0).append(Object.assign(doc.createElement('button'), { textContent: 'Later' })) })
  assert.deepEqual(stops(host), [cell(0, 0)])
  await render(table(sites('p', 'q'), { ...row, grid: false }))
  assert.equal(cell(0, 3).querySelectorAll('[tabindex="-1"]').length, 1, 'the controls have their own tab order again')
  await leave()
})

const one = [
  { id: 'name', header: 'Name', cell: row => row.name },
  { id: 'link', header: 'Link', cell: row => h('a', { href: '#' + row.id }, 'Go ' + row.id) },
  { id: 'note', header: 'Note', cell: () => h('input', { 'aria-label': 'Note' }) },
  { id: 'act', header: '', cell: row => [!row.none && h('button', { key: 1, disabled: row.off, onClick: () => calls.push('act ' + row.id) }, 'Act'), h('button', { key: 2, disabled: true }, 'Off'), h('span', { key: 3, hidden: true }, h('button', null, 'Hidden')), row.more && h('button', { key: 4 }, 'More')] },
]
const text = () => doc.activeElement.textContent
test('a cell with one control that has no use for the arrows gives it the focus at once', { skip }, async () => {
  const view = rows => table(rows, { columns: one, selected: new Set, onSelectedChange: ids => calls.push([...ids].join()), ...row })
  const { host, cell, $, render, leave } = await mount(view(sites('a', 'b', 'c')))
  const box = r => cell(r, 0).firstChild
  assert.deepEqual([stops(host), cell(0, 0).tabIndex], [[box(0)], -1], 'the box is the tab stop, not its cell')
  await act(() => box(0).focus())
  await press('ArrowRight'); assert.deepEqual([place(), stops(host)], [[0, 1], [cell(0, 1)]])
  await press('ArrowRight'); assert.deepEqual([text(), stops(host)], ['Go a', [cell(0, 2).firstChild]])
  await press('ArrowDown'); assert.equal(text(), 'Go b')
  await press('ArrowRight'); assert.deepEqual(place(), [1, 3], 'a text field waits for Enter')
  await press('ArrowRight'); assert.deepEqual([text(), stops(host)], ['Act', [cell(1, 4).firstChild]], 'disabled and hidden controls do not count')
  const escape = new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }), heard = []
  const hear = event => heard.push(event.key, event.defaultPrevented)
  doc.addEventListener('keydown', hear)
  await act(() => doc.activeElement.dispatchEvent(escape)); await press('Enter'); await press(' ')
  doc.removeEventListener('keydown', hear)
  assert.deepEqual([heard, calls, text()], [['Escape', false, 'Enter', false, ' ', false], [], 'Act'], 'these belong to the control and to what is around the table')
  await press('Home'); assert.equal(doc.activeElement, box(1)); await press('End'); assert.equal(text(), 'Act')
  await press('End', { ctrlKey: true }); assert.equal(doc.activeElement, cell(2, 4).firstChild)
  await press('PageUp'); assert.equal(doc.activeElement, cell(0, 4).firstChild)
  await press('Home', { metaKey: true }); assert.equal(doc.activeElement, box(0))
  await act(() => box(0).click()); assert.deepEqual(calls, ['a'])
  await act(() => cell(1, 4).firstChild.focus()); assert.deepEqual(stops(host), [cell(1, 4).firstChild], 'a press on it is the same')
  await leave()
})

test('a cell that gains or loses its one control keeps the focus', { skip }, async () => {
  const view = (more, rest) => table([{ id: 'a', name: 'A', ...more }, { id: 'b', name: 'B' }], { columns: one, grid: true, ...rest })
  const { host, cell, render, leave } = await mount(view())
  await act(() => cell(0, 3).querySelector('button').focus())
  await render(view({ off: true })); assert.deepEqual([place(), stops(host)], [[0, 3], [cell(0, 3)]], 'disabled')
  await render(view()); assert.equal(text(), 'Act', 'and back')
  await render(view({ none: true })); assert.deepEqual([place(), stops(host)], [[0, 3], [cell(0, 3)]], 'gone')
  await render(view({ more: true })); assert.deepEqual([place(), stops(host)], [[0, 3], [cell(0, 3)]], 'two controls wait for Enter')
  await render(view()); assert.equal(text(), 'Act')
  await render(view({ more: true })); assert.deepEqual([text(), stops(host).includes(cell(0, 3)), stops(host).at(-1).textContent], ['Act', true, 'More'], 'a second one leaves the focus where it is')
  await press('ArrowRight'); assert.equal(text(), 'More')
  await render(view()); assert.equal(text(), 'Act', 'the one that is left takes over')
  // Without the table: the cell changes its own contents.
  const button = doc.activeElement
  await act(() => { button.disabled = true }); assert.deepEqual(place(), [0, 3])
  await act(() => { button.disabled = false }); assert.equal(doc.activeElement, button)
  await press('ArrowDown'); assert.equal(doc.activeElement, cell(1, 3).firstChild)
  await render(view({}, { grid: false }))
  assert.deepEqual([button.hasAttribute('tabindex'), cell(1, 3).firstChild.hasAttribute('tabindex')], [false, false], 'nothing is left on the controls')
  await leave()
})

test('the focus can leave the table from every cell', { skip }, async () => {
  const { host, cell, leave } = await mount([table(sites('a', 'b'), { key: 1, columns: [...one, ...columns.slice(3)], ...row }), h('div', { key: 2, tabIndex: 0, id: 'next' })])
  const several = cell(1, 4).querySelector('button')
  for (const el of [cell(1, 0), cell(1, 1).firstChild, cell(1, 2), cell(1, 2).firstChild, cell(1, 3).querySelector('button'), cell(1, 4), several]) {
    await act(() => el.focus())
    assert.equal(doc.activeElement, el)
    // As with a real Tab key: the browser takes the focus away, looks after what waits, and only then gives it to the next one.
    await act(() => el.blur())
    assert.equal(doc.activeElement, doc.body, 'nothing pulls it back')
    await act(() => host.querySelector('#next').focus())
    assert.deepEqual([doc.activeElement.id, stops(host).length], ['next', 1])
  }
  await leave()
})

test('right to left: Left is the next cell and the next button', { skip }, async () => {
  const { cell, $, leave } = await mount(table(sites('a', 'b'), row))
  $('tbody').style.direction = 'rtl'
  await act(() => cell(0, 0).focus())
  await press('ArrowRight'); assert.deepEqual(place(), [0, 0])
  await press('ArrowLeft'); assert.deepEqual(place(), [0, 1])
  await press('ArrowRight'); assert.deepEqual(place(), [0, 0])
  await press('End'); assert.deepEqual(place(), [0, 3])
  await press('Enter'); await press('ArrowLeft'); assert.equal(text(), 'More')
  await press('ArrowRight'); assert.equal(text(), 'Open')
  await leave()
})

test('dom: dataTable takes the same keys when asked', { skip }, async () => {
  const rows = () => [['b', doc.createElement('button')], ['a', doc.createElement('button')]]
  assert.equal(ui.dataTable('Plain', ['Name', 'Act'], rows()).querySelector('[role=grid], td[tabindex]'), null)
  const el = doc.body.appendChild(ui.dataTable('Files', ['Name', 'Act'], rows(), undefined, { grid: true })), body = el.querySelector('tbody')
  assert.deepEqual([el.querySelector('table').getAttribute('role'), stops(el).length], ['grid', 1])
  body.rows[0].cells[0].focus()
  await press('ArrowDown'); await press('ArrowRight'); assert.equal(place(), 'button'); assert.equal(stops(el).length, 1)
  await press('ArrowLeft'); assert.deepEqual(place(), [1, 0])
  el.querySelector('th button').click()
  assert.deepEqual([body.rows[0].cells[0].textContent, stops(el)[0].parentNode], ['a', body.rows[0]], 'the tab stop goes with its row')
  el.setFilter(row => row[0] === 'b')
  assert.deepEqual([stops(el)[0].parentNode.hidden, stops(el).length], [false, 1])
  el.remove()
})

test('the ring of a cell is the only new style', () => {
  assert.match(readFileSync(new URL('./ui/lib/react.css', import.meta.url), 'utf8'), /\.rd-table td:focus-visible \{ outline: 2px solid var\(--ui-ring, var\(--rx-link\)\); outline-offset: -2px \}/)
})
