// The column list without a browser: node --test site/ui-column-list.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, or from node_modules next to this file or one folder
// up. Without them the tests are skipped with a note. Layout, colours and speed need a browser.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 30))

let w, doc, React, act, createRoot, server, temp, columnList, virtualColumnList, R, watchers = []
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-columns-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // jsdom has no layout: the list is 600 wide and 344 high, or what a test says.
  w.ResizeObserver = class {
    constructor(report) { this.report = report; this.on = new Set; watchers.push(this) }
    observe(el) { this.on.add(el); queueMicrotask(() => this.on.has(el) && this.say(el)) }
    say(el, width = 600, height = el.className === 'ui-col-more' ? 100 : el.localName === 'tr' ? 60 : 344) { this.report([{ target: el, contentRect: { width, height }, borderBoxSize: [{ inlineSize: width, blockSize: height }] }], this) }
    unobserve(el) { this.on.delete(el) }
    disconnect() { this.on.clear() }
  }
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), ResizeObserver: w.ResizeObserver,
    MutationObserver: w.MutationObserver, getComputedStyle: w.getComputedStyle.bind(w), AbortController: w.AbortController, AbortSignal: w.AbortSignal, IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react'); act = React.act; createRoot = need('react-dom/client').createRoot; server = need('react-dom/server')
  ;({ columnList, virtualColumnList } = await import(pathToFileURL(join(temp, 'lib/column-list.js')).href))
  R = await import(pathToFileURL(join(temp, 'lib/react-shell.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main'), made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
async function mount(element) {
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  await act(async () => { view.render(element); await tick() })
  made.push({ dispose: () => act(async () => view.unmount()) })
  return { host, el: host.firstChild, render: next => act(async () => { view.render(next); await tick() }) }
}
if (deps) test.afterEach(async () => { for (const view of made.splice(0)) await view.dispose(); root().replaceChildren(); watchers = []; w.getSelection().removeAllRanges() })
const press = (el, more) => { const event = new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...more }); el.dispatchEvent(event); return event }
const $ = (el, selector) => el.querySelector(selector), $$ = (el, selector) => [...el.querySelectorAll(selector)]
const columns = [{ id: 'name', label: 'Site', sortable: true }, { id: 'posts', label: 'Posts', align: 'end', sortable: true, first: 'descending', action: 'sites.sort', args: { by: 'posts' } }, { id: 'state', label: 'State' }]
const site = (i, more) => ({ id: 's' + i, title: 'Site ' + i, cells: [String(i * 10), 'Live'], ...more })
const sites = (n, more) => Array.from({ length: n }, (_, i) => site(i, more))
const names = el => $$(el, '.ui-col-body > .ui-col-row .ui-col-text').map(node => node.textContent)

test('a real table: roles, names of columns and rows', { skip }, () => {
  const el = put(columnList({ label: 'Sites', columns, rows: sites(2), sort: { id: 'posts', order: 'descending' }, actionsColumn: {} })), table = $(el, 'table')
  assert.deepEqual([table.getAttribute('aria-label'), $$(el, 'thead th').map(th => [th.textContent, th.scope, th.getAttribute('aria-sort')])],
    ['Sites', [['Site', 'col', null], ['Posts', 'col', 'descending'], ['State', 'col', null], ['Actions', 'col', null]]])
  // The rows are grids, and a changed display takes the role from a table in some engines, so each part says its own.
  for (const [tag, role] of [['table', 'table'], ['thead', 'rowgroup'], ['tbody', 'rowgroup'], ['tr', 'row'], ['thead th', 'columnheader'], ['tbody th', 'rowheader'], ['td', 'cell']]) {
    for (const node of $$(el, tag)) assert.equal(node.getAttribute('role'), role, tag)
  }
  assert.equal($$(el, '[role=grid], [tabindex="-1"]').length, 0)
  assert.equal($(el, '.ui-col-main'), null, 'a row without a way to open is text')
})

test('a row opens: a link that leaves the keys to the browser, and a typed action', { skip }, () => {
  const seen = [], el = put(columnList({ label: 'Sites', columns, onOpen: (...args) => seen.push(args), rows: [site(0, { href: '#a' }), site(1, { action: 'workspace.open', args: { page: 'x' } }), site(2, { opens: false })] }))
  const [link, button] = $$(el, '.ui-col-main')
  assert.deepEqual([link.localName, link.getAttribute('href'), button.localName, button.dataset.action, button.dataset.args, $$(el, '.ui-col-main').length], ['a', '#a', 'button', 'workspace.open', '{"page":"x"}', 2])
  assert.equal(press(link).defaultPrevented, true)
  assert.equal(press(link, { metaKey: true }).defaultPrevented, false, 'Command-click stays with the browser')
  press(button)
  assert.deepEqual(seen, [['s0'], ['s1', { action: 'workspace.open', args: { page: 'x' } }]])
})

test('a press beside the controls does what the name does, and never what a control does', { skip }, () => {
  const seen = [], mark = doc.createElement('button'), keys = []
  const el = put(columnList({ label: 'Sites', columns, actionsColumn: {}, onOpen: id => seen.push(id), onAction: (...args) => seen.push(args),
    rows: [site(0, { href: '#a', cells: [mark, 'Live'], actions: [{ id: 'stop', label: 'Stop', action: 'jobs.stop', args: { job: 1 } }] })] }))
  $(el, 'a').addEventListener('click', event => keys.push(event.metaKey))
  const cell = $$(el, 'tbody td')[1]
  press(cell)
  press(mark)
  press($(el, '[data-action="jobs.stop"]'))
  press(cell, { detail: 2 })
  assert.deepEqual(seen, ['s0', ['s0', 'stop', { action: 'jobs.stop', args: { job: 1 } }]])
  press(cell, { metaKey: true })
  assert.deepEqual([keys, seen.length], [[false, true], 2], 'the keys go to the link')
  w.getSelection().selectAllChildren(cell)
  press(cell)
  assert.equal(seen.length, 2, 'selecting text opens nothing')
})

test('a row folds open in place, alone or beside a link', { skip }, async () => {
  const seen = [], onToggle = (...args) => seen.push(args)
  const rows = [site(0, { expanded: false, detail: () => 'More of 0' }), site(1, { href: '#b', expanded: true, detail: 'More of 1' }), site(2)]
  const el = put(columnList({ label: 'Sites', columns, rows, onToggle }))
  const fold = $(el, 'tbody .ui-col-main'), beside = $(el, '.ui-col-fold')
  assert.deepEqual([fold.getAttribute('aria-expanded'), beside.getAttribute('aria-label'), beside.getAttribute('aria-expanded')], ['false', 'Details of Site 1', 'true'])
  assert.equal(doc.getElementById(beside.getAttribute('aria-controls')).textContent, 'More of 1')
  assert.equal($(el, '.ui-col-detail').getAttribute('colspan'), '3')
  press(fold); press(beside); press($$(el, 'tbody td')[0])
  assert.deepEqual(seen, [['s0', true], ['s1', false], ['s0', true]])
  el.update({ rows: [{ ...rows[0], expanded: true }, rows[1], rows[2]] })
  await tick()
  assert.deepEqual([$$(el, '.ui-col-detail').map(node => node.textContent), fold.isConnected, fold.getAttribute('aria-expanded')], [['More of 0', 'More of 1'], true, 'true'])
})

test('boxes: one, a range with Shift, all, more than are shown, and locked rows', { skip }, async () => {
  let value, acted = []
  const el = put(columnList({ label: 'Sites', columns, rows: [...sites(5), site(5, { locked: true })], total: 589, selectionActions: [{ id: 'delete', label: 'Delete', action: 'sites.delete' }],
    onSelect(next) { value = next; el.update({ selection: next }) }, onSelectionAction: (...args) => acted.push(args) }))
  const boxes = $$(el, 'tbody input'), all = $(el, 'thead input'), ids = () => [...value.ids].sort().join(' '), count = () => $(el, '.ui-col-count')?.textContent
  assert.deepEqual([boxes[0].getAttribute('aria-label'), boxes[5].disabled, count()], ['Select Site 0', true, undefined])
  press(boxes[1]); await tick()
  assert.deepEqual([ids(), boxes[1].checked, all.indeterminate, count(), $(el, '[role=status]').textContent], ['s1', true, true, '1 selected', '1 selected'])
  press(boxes[3], { shiftKey: true }); await tick()
  assert.equal(ids(), 's1 s2 s3')
  press(all); await tick()
  assert.deepEqual([ids(), all.checked, all.indeterminate], ['s0 s1 s2 s3 s4', true, false], 'a locked row is not chosen')
  press($(el, '[data-action="select-all"]')); await tick()
  assert.deepEqual([value.all, ids(), count()], [true, 's5', '588 selected'])
  press(boxes[2]); await tick()
  assert.deepEqual([value.all, ids(), boxes[2].checked, count()], [true, 's2 s5', false, '587 selected'])
  press($(el, '[data-action="sites.delete"]'))
  assert.deepEqual(acted, [['delete', value, { action: 'sites.delete', args: undefined }]])
  const clear = $(el, '[data-action="select-none"]')
  clear.focus(); press(clear); await tick()
  assert.deepEqual([value.all, value.ids.size, $(el, '.ui-col-bar'), doc.activeElement], [false, 0, null, all], 'the focus goes to the box that chooses all')
})

test('a box shows what the host says', { skip }, async () => {
  let asked = 0
  const el = put(columnList({ label: 'Sites', columns, rows: sites(2), onSelect() { asked++ } }))
  press($(el, 'tbody input')); await tick()
  assert.deepEqual([asked, $(el, 'tbody input').checked], [1, false])
})

test('a sort moves rows and a box changes one: no other row is drawn again', { skip }, async () => {
  const seen = [], drawn = [], rows = Array.from({ length: 200 }, (_, i) => site(i, { cells: [() => { drawn.push(i); return String(i) }, 'Live'] }))
  const el = put(columnList({ label: 'Sites', columns, rows, sort: { id: 'name', order: 'ascending' }, onSort: (...args) => seen.push(args), onSelect() {} }))
  const [name, posts] = $$(el, '.ui-col-sort'), first = $(el, 'tbody tr')
  press(name); press(posts)
  assert.deepEqual(seen, [['name', 'descending'], ['posts', 'descending', { action: 'sites.sort', args: { by: 'posts' } }]])
  drawn.length = 0
  const box = $(first, 'input'); box.focus()
  el.update({ rows: rows.toReversed(), sort: { id: 'name', order: 'descending' } }); await tick()
  assert.deepEqual([names(el)[0], names(el)[199], first.isConnected, el.querySelector('tbody').lastChild === first, drawn.length, doc.activeElement === box], ['Site 199', 'Site 0', true, true, 0, true])
  el.update({ selection: { ids: new Set(['s7']) } }); await tick()
  assert.deepEqual([drawn, $$(el, '[data-selected]').length], [[7], 1])
})

test('the row that takes the place of a removed one gets its focus', { skip }, async () => {
  const rows = sites(4, { href: '#a' }), el = put(columnList({ label: 'Sites', columns, rows }))
  $$(el, 'a')[1].focus()
  el.update({ rows: rows.toSpliced(1, 1) }); await tick()
  assert.equal(doc.activeElement.textContent, 'Site 2')
  doc.activeElement.blur()
  el.update({ rows: rows.slice(2) }); await tick()
  assert.equal(doc.activeElement, doc.body, 'focus that was let go is not taken')
})

test('empty, loading, failed and a foot', { skip }, async () => {
  const seen = [], el = put(columnList({ label: 'Sites', columns, rows: [], loading: 3, empty: 'No sites yet' })), say = () => $(el, '[role=status]').textContent
  assert.deepEqual([$$(el, '[data-wait]').length, $(el, 'table').getAttribute('aria-busy'), say(), $(el, '.ui-col-state')], [3, 'true', 'Loading…', null])
  el.update({ loading: false }); await tick()
  assert.deepEqual([el.dataset.state, $(el, '.ui-col-state').textContent, say()], ['empty', 'No sites yet', ''])
  el.update({ error: 'The store does not answer.' }); await tick()
  assert.deepEqual([el.dataset.state, $(el, '[role=alert]').textContent], ['error', 'The store does not answer.'])
  el.update({ rows: sites(2), foot: { text: '2 of 9', actions: [{ id: 'more', label: 'Show 7 more', action: 'sites.list' }] }, onFootAction: (...args) => seen.push(args) }); await tick()
  assert.deepEqual([el.dataset.state, names(el).length, !!$(el, '[role=alert]')], [undefined, 2, true], 'an error stands over the rows that are there')
  press($(el, '.ui-list-foot button'))
  assert.deepEqual(seen, [['more', { action: 'sites.list', args: undefined }]])
})

const indexes = el => $$(el, '.ui-col-body > .ui-col-row').map(row => +row.dataset.index)
const gaps = el => $$(el, '.ui-col-gap').map(row => parseFloat(row.style.height))
const scroll = async (el, y) => { const box = $(el, '.ui-col-scroll'); box.scrollTop = y; box.dispatchEvent(new w.Event('scroll')); await tick() }

// Some things the list does in a later frame: it reports the rows in view, and after rows moved under a focus it holds its
// place for a task and two frames (commit() in column-list.js). This waits a task and three frames. Each step stands in line
// behind the list's own, so a slow machine changes nothing.
const released = () => new Promise(done => setTimeout(() => w.requestAnimationFrame(() => w.requestAnimationFrame(() => w.requestAnimationFrame(done)))))

test('virtual: only rows in view, in the flow, with the height of all', { skip }, async () => {
  const ranges = [], el = put(virtualColumnList({ label: 'Sites', columns, rows: sites(10000, { href: '#a' }), onRangeChange: (...range) => ranges.push(range) }))
  await tick()
  const whole = () => gaps(el).reduce((a, b) => a + b, 0) + indexes(el).length * 60
  assert.ok(indexes(el).length < 20)
  assert.deepEqual([indexes(el)[0], whole(), $(el, 'table').getAttribute('aria-rowcount'), $(el, 'tbody tr').getAttribute('aria-rowindex')], [0, 600000, '10001', '2'])
  await scroll(el, 300000); await released()
  assert.deepEqual([indexes(el).includes(5000), whole(), gaps(el)[0], ranges.at(-1)[0]], [true, 600000, indexes(el)[0] * 60, indexes(el)[0]])
  for (const row of $$(el, '.ui-col-row')) assert.equal(row.getAttribute('style'), null, 'no row is placed by a style of its own')
  $$(el, '.ui-col-row a')[5].focus()
  const held = doc.activeElement
  await scroll(el, 0)
  assert.deepEqual([held.isConnected, doc.activeElement === held, whole()], [true, true, 600000], 'the row with the focus stays')
  el.scrollToRow('s9999'); await tick()
  assert.equal($(el, '.ui-col-scroll').scrollTop, 600000 - 300, 'the heads take 44 of the view')
})

test('virtual: rows that load, fold and move leave the row being read where it is', { skip }, async () => {
  const rows = sites(1000, { expanded: false, detail: 'More' }), holes = rows.map((row, i) => i < 100 ? row : undefined)
  const el = put(virtualColumnList({ label: 'Sites', columns, rows: holes, onToggle() {}, sort: { id: 'name', order: 'ascending' } })), box = $(el, '.ui-col-scroll')
  await tick(); await scroll(el, 30000)
  assert.ok($$(el, '.ui-col-row').every(row => row.hasAttribute('data-wait')))
  el.update({ rows }); await tick()
  assert.deepEqual([box.scrollTop, names(el).includes('Site 500')], [30000, true], 'rows that arrive')
  const opened = rows.with(490, { ...rows[490], expanded: true })
  el.update({ rows: opened }); await tick(); await tick()
  assert.equal(box.scrollTop > 30000, true, 'a row folded open above pushes the view down with its rows')
  const top = box.scrollTop
  el.update({ rows: [site('new'), site('new2'), ...opened] }); await tick()
  assert.equal(box.scrollTop, top + 120, 'new rows at the top')
  el.update({ sort: { id: 'name', order: 'descending' } }); await tick()
  assert.equal(box.scrollTop, top + 120, 'the old rows stay until the sorted ones are there')
  el.update({ rows: opened.toReversed() }); await tick()
  assert.deepEqual([box.scrollTop, names(el)[0]], [0, 'Site 999'])
})

test('virtual: a narrow list has higher rows and keeps its place', { skip }, async () => {
  const el = put(virtualColumnList({ label: 'Sites', columns: columns.map(({ sortable, ...column }) => column), rows: sites(1000) })), box = $(el, '.ui-col-scroll')
  await tick(); await scroll(el, 6000)
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 320)
  await tick()
  assert.deepEqual([el.style.getPropertyValue('--ui-col-row'), box.scrollTop], ['80px', 8000])
})

test('virtual: another width leaves the focus on its row, also out of view', { skip }, async () => {
  const el = put(virtualColumnList({ label: 'Sites', columns, rows: sites(1000, { href: '#a' }), onSelect() {} })), box = $(el, '.ui-col-scroll')
  const width = async size => { for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, size); await new Promise(queueMicrotask) }
  const at = () => doc.activeElement.localName + ' ' + doc.activeElement.closest('tr')?.dataset.index
  await tick()
  for (const what of ['a', 'input']) {
    await scroll(el, 0); $$(el, 'tbody ' + what)[3].focus(); await scroll(el, 30000)
    await width(320); assert.deepEqual([at(), box.scrollTop], [what + ' 3', 40000])
    // WebKit scrolls to a box with the focus by itself, a moment after its row is laid out anew.
    box.scrollTop = 7; box.dispatchEvent(new w.Event('scroll')); assert.equal(box.scrollTop, 40000, 'put back')
    await tick(); await tick(); await width(900); assert.deepEqual([at(), box.scrollTop], [what + ' 3', 30000])
    await released(); await scroll(el, 7); assert.equal(box.scrollTop, 7, 'the reader scrolls as before')
  }
})

test('react: the server draws the markup of the DOM form, and both sizes work', { skip }, async () => {
  const props = { label: 'Sites', columns, rows: [site(0, { href: '#a', meta: 'garden.example', actions: [{ id: 'x', label: 'X' }] }), site(1, { expanded: true, detail: 'More' })], actionsColumn: {}, chevron: true, onToggle() {}, onSelect() {},
    selection: { ids: new Set(['s0']) }, sort: { id: 'name', order: 'ascending' }, foot: { text: '2 of 2' } }
  const shape = node => node.nodeType === 3 ? node.data : [node.localName, Object.fromEntries([...node.attributes].map(({ name, value }) => [name, ['id', 'aria-controls'].includes(name) ? '#' : name === 'style' ? value.replace(/\s|;$/g, '') : value]).sort()), ...[...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)]
  for (const [make, form] of [[columnList, R.ColumnList], [virtualColumnList, R.VirtualColumnList]]) {
    const holder = doc.createElement('div'), el = make(props); made.push(el)
    holder.innerHTML = server.renderToStaticMarkup(h(form, props))
    for (const box of holder.querySelectorAll('[checked]')) box.removeAttribute('checked') // a property in the DOM form
    assert.deepEqual(shape(holder.firstChild), shape(el))
  }
})

test('react: choosing, opening and removing in StrictMode', { skip }, async () => {
  const seen = [], ref = { current: null }, all = sites(3000, { href: '#a' })
  function Host({ rows }) {
    const [selection, setSelection] = React.useState({ ids: new Set })
    return h(R.VirtualColumnList, { ref, label: 'Sites', columns, rows, selection, onSelect: setSelection, onOpen: id => seen.push(id) })
  }
  const warned = [], error = console.error; console.error = (...args) => warned.push(args.join(' '))
  try {
    const view = await mount(h(React.StrictMode, null, h(Host, { rows: all }))), { el } = view
    assert.ok(indexes(el).length < 20)
    await act(async () => { press($$(el, 'tbody input')[1]); await tick() })
    await act(async () => { press($$(el, 'tbody input')[3], { shiftKey: true }); await tick() })
    assert.deepEqual([$$(el, '[data-selected]').length, $(el, 'thead input').indeterminate, $(el, '.ui-col-count').textContent], [3, true, '3 selected'])
    await act(async () => press($$(el, 'tbody td')[1]))
    assert.deepEqual(seen, ['s0'])
    $$(el, 'tbody a')[2].focus()
    await view.render(h(React.StrictMode, null, h(Host, { rows: all.toSpliced(2, 1) })))
    assert.equal(doc.activeElement.localName + ' ' + doc.activeElement.closest('tr').dataset.index, 'a 2')
    await act(async () => { ref.current.scrollToRow('s2000', 'start'); await tick() })
    assert.ok(names(el).includes('Site 2000'))
  } finally { console.error = error }
  assert.deepEqual(warned, [])
})

// ---- grid: arrow keys between the cells. Elements are compared by a text: to print one of jsdom takes gigabytes.
const key = async (name, more) => { doc.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more })); await tick() }
const at = () => { const el = doc.activeElement, cell = el.closest('.ui-col-body > tr > *'); return cell ? `${cell.parentNode.dataset.index ?? cell.parentNode.sectionRowIndex} ${cell.cellIndex}${el === cell ? '' : ' ' + el.localName}` : el.className || el.localName }
const tabs = el => $$(el, 'tbody *').filter(node => node.tabIndex >= 0).length
const gridOf = more => ({ label: 'Sites', columns, rows: sites(5000, { href: '#a' }), grid: true, onSelect() {}, ...more })

test('grid: roles, one tab stop, and a list without it is as before', { skip }, async () => {
  const el = put(virtualColumnList(gridOf({ selection: { ids: new Set(['s1']) } }))), table = $(el, 'table')
  await tick()
  assert.deepEqual([table.getAttribute('role'), table.getAttribute('aria-multiselectable'), table.getAttribute('aria-rowcount'), $$(el, 'tbody [role=cell]').length, $$(el, 'tbody tr[aria-selected=true]').length, tabs(el)], ['grid', 'true', '5001', 0, 1, 1])
  const plain = put(virtualColumnList({ ...gridOf(), grid: undefined }))
  await tick()
  assert.deepEqual([$(plain, 'table').getAttribute('role'), plain.querySelector('[role=gridcell], [aria-selected], [aria-readonly], td[tabindex]')], ['table', null])
  assert.ok(tabs(plain) > 10)
  el.update({ grid: false }); await tick()
  assert.equal($$(el, 'tbody [tabindex="-1"]').length, 0, 'the controls get their tab order back')
})

test('grid: keys reach rows that are not drawn, and no key of a held one is lost', { skip }, async () => {
  for (const form of ['dom', 'react']) {
    const opened = [], props = gridOf({ onOpen: id => opened.push(id) })
    const el = form === 'dom' ? put(virtualColumnList(props)) : (await mount(h(React.StrictMode, null, h(R.VirtualColumnList, props)))).el
    await tick()
    const box = $(el, '.ui-col-scroll'), lost = []
    const go = async (name, more) => { await (form === 'dom' ? key(name, more) : act(() => key(name, more))); if (doc.activeElement === doc.body) lost.push(name) }
    $(el, 'tbody input').focus()
    await go('ArrowRight'); await go('ArrowRight'); assert.equal(at(), '0 2')
    await go('End', { ctrlKey: true }); assert.deepEqual([at(), box.scrollTop], ['4999 3', 300000 - 300])
    await go('ArrowUp'); assert.equal(at(), '4998 3')
    await go('Home', { metaKey: true }); assert.deepEqual([at(), box.scrollTop], ['0 0 input', 0])
    await go('PageDown'); const page = parseInt(at()); assert.ok(page > 2 && page < 6, at())
    await go('PageUp'); assert.equal(at(), '0 0 input')
    await go('ArrowRight'); await go('ArrowRight')
    // Many keys in one task: the list draws only after them.
    const many = () => { for (let i = 0; i < 40; i++) doc.activeElement.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })) }
    form === 'dom' ? many() : await act(many); await tick(); await tick()
    assert.equal(at(), '40 2')
    await go('Enter'); assert.deepEqual(opened, ['s40'], 'Enter in a cell without a control opens the row')
    await scroll(el, 200000); assert.equal(at(), '40 2', 'scrolled away, the row stays')
    await go('ArrowDown'); assert.equal(at(), '41 2'); assert.ok(box.scrollTop < 3000, 'and the next key goes on from it')
    assert.deepEqual(lost, [])
    assert.equal(tabs(el), 1)
    for (const view of made.splice(0)) await view.dispose(); root().replaceChildren()
  }
})

test('grid: the focus follows the row by its id when the host sorts, adds, removes or empties', { skip }, async () => {
  const props = gridOf({ onSelect: undefined, sort: { id: 'name', order: 'ascending' } }), { rows } = props, el = put(virtualColumnList(props))
  const name = () => doc.activeElement.closest('tr')?.querySelector('.ui-col-main').textContent + ' ' + doc.activeElement.cellIndex
  await tick()
  $(el, 'tbody a').focus(); await key('ArrowRight'); for (let i = 0; i < 3; i++) await key('ArrowDown')
  assert.equal(name(), 'Site 3 1')
  el.update({ rows: [site('new'), ...rows] }); await tick(); assert.deepEqual([name(), at()], ['Site 3 1', '4 1'])
  el.update({ rows: rows.toReversed(), sort: { id: 'name', order: 'descending' } }); await tick()
  assert.deepEqual([name(), at(), $(el, '.ui-col-scroll').scrollTop], ['Site 3 1', '4996 1', 0], 'the list begins at the top, the focus is with its row')
  await key('ArrowUp'); assert.equal(name(), 'Site 4 1'); assert.ok($(el, '.ui-col-scroll').scrollTop > 299000)
  el.update({ rows: rows.toReversed().filter(row => row.id !== 's4') }); await tick(); assert.equal(name(), 'Site 3 1', 'the row that took its place')
  el.update({ rows: [] }); await tick(); assert.equal(doc.activeElement, el)
  el.update({ rows }); await tick(); assert.equal(doc.activeElement.localName, 'td')
  assert.equal(el.hasAttribute('tabindex'), false)
})

test('grid: rows on their way, folded rows and another width keep the cell', { skip }, async () => {
  const rows = sites(1000, { href: '#a', expanded: false, detail: 'Text' }), el = put(virtualColumnList(gridOf({ rows: rows.map(() => undefined), onToggle() {} })))
  await tick()
  $(el, 'tbody td').focus(); await key('ArrowDown'); assert.equal(at(), '1 0')
  el.update({ rows }); await tick(); assert.equal(at(), '1 0 input', 'the row that came')
  await key('End'); assert.equal(at(), '1 3')
  const open = rows.with(1, { ...rows[1], expanded: true }); el.update({ rows: open }); await tick(); await tick()
  assert.equal(at(), '1 3')
  await key('ArrowDown'); assert.equal(at(), '2 0'); await key('ArrowDown'); assert.equal(at(), '3 3', 'past what is folded open the column is the same')
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 320)
  await tick(); assert.equal(at(), '3 3')
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 900)
  await tick(); assert.equal(at(), '3 3')
  await released(); await scroll(el, 30000); assert.equal($(el, '.ui-col-scroll').scrollTop, 30000)
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 320)
  await tick(); assert.equal(at(), '3 3', 'also when it is out of view')
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 900)
  await released(); await scroll(el, 0); assert.equal($(el, '.ui-col-scroll').scrollTop, 0)
  await key('ArrowDown'); assert.equal(at(), '4 3')
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 320)
  await tick(); const box = $(el, '.ui-col-scroll'); assert.deepEqual([at(), box.scrollTop > 0], ['4 3', true], 'a row in view stays in view when the rows get higher')
  // WebKit scrolls to a box with the focus by itself, a moment after the rows are laid out anew.
  await tick(); await tick(); await key('Home'); await scroll(el, 30000)
  for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 900)
  await new Promise(queueMicrotask); const top = box.scrollTop; assert.ok(top > 10000)
  box.scrollTop = 7; box.dispatchEvent(new w.Event('scroll')); assert.equal(box.scrollTop, top, 'put back')
  await released(); await scroll(el, 7); assert.equal(box.scrollTop, 7, 'the reader scrolls as before')
})

test('grid: a list that draws every row has the same keys', { skip }, async () => {
  const el = put(columnList(gridOf({ rows: sites(4, { href: '#a' }), chevron: true })))
  await tick(); $(el, 'tbody input').focus()
  await key('End'); assert.equal(at(), '0 3', 'the arrow at the end is no cell'); await key('End', { ctrlKey: true }); assert.equal(at(), '3 3')
  el.update({ rows: sites(4, { href: '#a' }).toReversed() }); await tick(); assert.equal(at(), '0 3')
  assert.equal(doc.activeElement.closest('tr').querySelector('a').textContent, 'Site 3')
})

test('sideways: the width is known before drawing, and only a list that asks for it changes', { skip }, async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'c' + i, label: 'Column ' + i, width: i === 2 ? 90 : i === 3 ? '2fr' : undefined })), rows = sites(200).map(row => ({ ...row, cells: Array.from({ length: 29 }, (_, i) => String(i)) }))
  const el = put(virtualColumnList({ label: 'Values', columns: many, rows, grid: true, sideways: true, onSelect() {} })), box = $(el, '.ui-col-scroll')
  await tick()
  assert.match(el.style.getPropertyValue('--ui-col-tracks'), /^16px 240px minmax\(140px, 1fr\) 90px minmax\(140px, 2fr\) minmax/)
  assert.match(el.style.getPropertyValue('--ui-col-least'), /^calc\(16px \+ 240px \+ 140px \+ 90px .* \+ 384px\)$/)
  // jsdom has no layout: 300 of 600 are free beside the first column, and a cell is 140 wide.
  Object.defineProperty(box, 'clientWidth', { value: 600 })
  const real = w.Element.prototype.getBoundingClientRect
  w.Element.prototype.getBoundingClientRect = function () { const i = this.cellIndex ?? -1, left = this === box ? 0 : i < 2 ? 0 : 300 + (i - 2) * 152 - box.scrollLeft, width = this === box ? 600 : i < 2 ? 288 : 140; return { left, right: left + width, width, top: 0, bottom: 0, height: 0 } }
  try {
    $(el, 'tbody input').focus(); await key('ArrowRight'); await key('ArrowRight'); assert.equal(box.scrollLeft, 0)
    await key('ArrowRight'); assert.equal(box.scrollLeft, 4, 'as little as it takes')
    await key('End'); assert.deepEqual([at(), box.scrollLeft], ['0 30', 300 + 28 * 152 + 140 - 588])
    await key('ArrowLeft'); await key('ArrowLeft'); assert.equal(box.scrollLeft, 300 + 26 * 152 - 300, 'beside the first column, not under it')
    await key('Home'); assert.deepEqual([at(), box.scrollLeft], ['0 0 input', 0])
    await key('End', { ctrlKey: true }); assert.equal(at(), '199 30'); assert.ok(box.scrollLeft > 4000)
    await key('ArrowUp'); const kept = box.scrollLeft; assert.ok(kept > 4000)
    for (const watcher of watchers) if (watcher.on.has(el)) watcher.say(el, 320)
    await tick(); await key('ArrowLeft'); assert.deepEqual([at(), box.scrollLeft], ['198 29', kept], 'a narrow list has no side')
  } finally { w.Element.prototype.getBoundingClientRect = real }
  const plain = put(virtualColumnList({ label: 'Values', columns, rows: sites(3) }))
  assert.deepEqual([plain.hasAttribute('data-sideways'), plain.style.getPropertyValue('--ui-col-least'), plain.style.getPropertyValue('--ui-col-tracks')], [false, '', 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr)'])
})

// The stylesheet, read as text: a frame and a rounded fill of a row are never mixed.
test('in a frame a row is filled from edge to edge with square corners, and the chosen row differs from the pointer\'s', () => {
  const css = readFileSync(new URL('./ui/lib/column-list.css', import.meta.url), 'utf8')
  const rule = selector => { const at = css.indexOf('\n' + selector + ' {'); assert.notEqual(at, -1, selector); return css.slice(at, css.indexOf('}', at)) }
  assert.match(rule('.ui-columns[data-framed]'), /border-radius: 16px/)
  assert.match(rule('.ui-columns[data-framed]').concat(css), /\n\.ui-columns\[data-framed\] \{ overflow: clip \}/, 'the frame cuts the first and the last row to its corner')
  const row = rule('.ui-columns[data-framed] .ui-col-row')
  assert.match(row, /border-radius: 0(;| )/, 'square corners')
  assert.match(row, /border-width: 0(;| )/, 'no clear border around the fill: it reaches the rules and the frame')
  assert.match(row, /padding-block: 4px 5px/, 'the space of the border is padding, so the rule keeps its place')
  // Every rule that rounds a row leaves the framed one alone: none comes after it with a radius for rows in a frame.
  const later = css.slice(css.indexOf('.ui-columns[data-framed] .ui-col-row {'))
  assert.doesNotMatch(later.replace(/^[^\n]*\n/, ''), /data-framed[^{]*\.ui-col-row[^{]*\{[^}]*border-radius: (?!0[; ])/, 'a rounded row in a frame')
  // The pointer's row is fainter and only where nothing is chosen; the chosen row has a mark that is not a colour of the fill.
  assert.match(css, /\.ui-col-row\[data-press\]:hover:not\(\[data-selected\], \[data-current\]\) \{ background-color: var\(--ui-col-hover\) \}/)
  assert.match(rule('.ui-col-row:is([data-selected], [data-current])'), /background-color: var\(--ui-col-on\)/)
  assert.match(rule('.ui-columns[data-framed] .ui-col-row:is([data-selected], [data-current])'), /box-shadow: inset 3px 0 0/)
  const [on, hover] = ['--ui-col-on', '--ui-col-hover'].map(name => css.match(new RegExp(name + ': light-dark\\(color-mix\\(in srgb, var\\(--ui-ink\\) ([\\d.]+)%, transparent\\), (#[0-9a-f]{6})\\)')))
  assert.ok(on && hover, 'both fills are tokens of the list')
  assert.ok(Number(on[1]) >= Number(hover[1]) * 2 && parseInt(on[2].slice(1, 3), 16) - parseInt(hover[2].slice(1, 3), 16) >= 8, 'the chosen fill is clearly the stronger one, light and dark')
})
