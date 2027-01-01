// The settings page, its header bar, sections, rows, texts, table and usage bar, without a browser: node --test site/ui-settings.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then from node_modules next to this file or one
// folder up. Without them the test is skipped with a note. Layout and both engines are checked in a browser.
import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done))

let ui, forms, words, blocks, main, w, doc, React, server
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-settings-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w) })
  React = need('react')
  server = need('react-dom/server')
  const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  ;[ui, forms, words, blocks, main] = [await load('settings'), await load('react-settings'), await load('labels'), await load('blocks'), await load('index')]
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const html = element => server.renderToStaticMarkup(element)
const plain = node => node.outerHTML.replace(/ style="[^"]*"/g, '')
const el = (tag, text) => Object.assign(doc.createElement(tag), { textContent: text })

test('a page names its region and puts each slot in its place, in both forms', { skip }, () => {
  const options = make => ({
    title: 'General', hint: ['How it works. ', make('a', 'More')], status: make('b', 'Installed'), actions: make('button', 'Reset'),
    tabs: make('nav', 'Tabs'), bar: make('i', 'Search'), header: make('u', 'Back'), rows: 'compact', content: [make('p', 'One'), make('p', 'Two')],
  })
  const page = ui.settingsPage(options(el))
  assert.equal(page.getAttribute('role'), 'region')
  assert.equal(page.getAttribute('aria-label'), 'General')
  assert.equal(page.tabIndex, 0)
  assert.equal(page.dataset.rows, 'compact')
  assert.deepEqual([...page.querySelector('.pf-content').children].map(child => child.className || child.textContent), ['pf-head', 'pf-tabs', 'pf-bar', 'One', 'Two'])
  assert.equal(page.querySelector('.pf-head-text > p').textContent, 'How it works. More')
  assert.equal(page.querySelector('.pf-head > .pf-tools').textContent, 'Reset')
  assert.equal(page.firstChild.className, 'pf-top')
  assert.equal(html(React.createElement(forms.SettingsPage, options((tag, text) => React.createElement(tag, null, text)))).replace(/ style="[^"]*"/g, ''), plain(page))
  // A slot that is not given draws no box.
  assert.equal(ui.settingsPage({ title: 'Empty' }).querySelectorAll('.pf-top, .pf-tools, .pf-tabs, .pf-bar, p').length, 0)
  // With a width the page stands on the lines of page(): the same edge, title, line under it and row for its buttons, and the column at the left.
  assert.equal(ui.settingsPage({ title: 'Empty' }).hasAttribute('data-width'), false)
  assert.equal(ui.settingsPage({ title: 'General', spacing: 'page', width: 'text' }).getAttribute('data-width'), 'text')
  const lines = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8'), pageLines = readFileSync(new URL('./ui/lib/page.css', import.meta.url), 'utf8')
  assert.ok(lines.includes('.rx2 .pf-main[data-spacing=page][data-width] { padding-inline: var(--ui-page-margin) }'))
  assert.ok(lines.includes('.rx2 .pf-main[data-spacing=page][data-width] > .pf-content { --pf-top: var(--ui-page-margin); padding-block-end: var(--ui-page-margin); max-width: var(--ui-text-measure); margin-inline: 0 }'))
  assert.ok(lines.includes('.rx2 .pf-main[data-spacing=page][data-width=fill] > .pf-content { max-width: none }'))
  assert.ok(lines.includes('.rx2 .pf-main[data-spacing=page][data-width] .pf-head { align-items: flex-start; gap: 12px; min-block-size: 0 }'))
  assert.ok(lines.includes('> h2 { padding-block: 0 4.5px; margin-block-start: calc((1cap - 1lh) / 2); font: 510 24px/28px var(--ui-font); letter-spacing: 0 }') && pageLines.includes('.ui-page-title { margin: 0; padding-block: 3.5px 4.5px; overflow: hidden; font: 510 24px/28px var(--ui-font)'))
  assert.ok(lines.includes('.pf-head-text > p { margin-top: 0; color: var(--ui-tertiary); font: 430 13px/20px var(--ui-font) }') && pageLines.includes('.ui-page-hint { margin: 0; overflow: hidden; color: var(--ui-tertiary); font: 430 13px/20px var(--ui-font)'))
  assert.ok(pageLines.includes('.ui-page-head { position: sticky; z-index: 2; inset-block-start: 0; flex: none; padding: 5px var(--ui-page-inset) 6px;') && pageLines.includes('.ui-page-top { display: flex; align-items: center; gap: 12px; min-block-size: 36px }'))
})

test('a section has a heading of its level, or a name', { skip }, () => {
  const section = ui.settingsSection({ title: 'Access', hint: 'Who may enter', large: true, level: 2, actions: el('button', 'Add'), content: el('p', 'Body') })
  assert.equal(section.querySelector('h2').textContent, 'Access')
  assert.ok(section.hasAttribute('data-large') && !section.hasAttribute('aria-label'))
  assert.ok(section.querySelector('.pf-section-head').hasAttribute('data-rule'))
  assert.ok(!ui.settingsSection({ title: 'A', rule: false }).querySelector('.pf-section-head').hasAttribute('data-rule'))
  const bare = ui.settingsSection({ label: 'Results', content: el('p', 'Body') })
  assert.equal(bare.getAttribute('aria-label'), 'Results')
  assert.equal(bare.querySelector('.pf-section-head'), null)
})

test('a row that opens something is one link or button, and its control stays outside', { skip }, () => {
  let pressed = 0
  const row = ui.settingsRow({ title: 'Storage', hint: 'Opens the list', caution: 'Elevated risk', lead: el('i', ''), onPress: () => pressed++, control: el('input', '') })
  const button = row.querySelector('button.pf-press')
  assert.equal(button.type, 'button')
  assert.equal(button.tabIndex, 0)
  assert.equal(button.textContent, 'Elevated riskStorageOpens the list')
  assert.equal(button.querySelector('input, button, div'), null)
  assert.equal(row.querySelector('.pf-control > input').closest('.pf-press'), null)
  assert.equal(row.querySelector('.pf-go'), null)
  button.click()
  assert.equal(pressed, 1)
  const link = ui.settingsRow({ title: 'Guide', href: '#guide', target: '_blank' }).querySelector('a.pf-press')
  assert.equal(link.getAttribute('href'), '#guide')
  assert.equal(link.rel, 'noreferrer')
  assert.ok(link.querySelector('.pf-go[aria-hidden=true]'))
  assert.ok(ui.settingsRow({ title: 'Locked', onPress() {}, disabled: true }).querySelector('button').disabled)
})

test('lines keep their order and an update keeps the control and its focus', { skip }, async () => {
  const row = ui.settingsRow({ title: 'New note', lines: ['a', 'b'].map(id => ({ id, content: [id, el('button', 'Edit ' + id)], end: el('button', 'Remove ' + id) })) })
  assert.deepEqual([...row.querySelectorAll('.pf-line')].map(line => line.textContent), ['aEdit aRemove a', 'bEdit bRemove b'])
  assert.equal(row.querySelectorAll('.pf-line-end').length, 2)
  const field = el('input', ''), plainRow = doc.body.appendChild(ui.settingsRow({ title: 'Name', control: field }))
  field.focus()
  plainRow.update({ hint: 'Shown to others', caution: 'Public' })
  await tick()
  assert.equal(plainRow.querySelector('small').textContent, 'Shown to others')
  assert.equal(doc.activeElement, field)
  assert.equal(plainRow.querySelector('.pf-control').firstChild, field)
  let gone = 0
  field.dispose = () => gone++
  plainRow.dispose()
  plainRow.remove()
  assert.equal(gone, 1)
})

test('the header bar goes back, names the way here and follows the words of the library', { skip }, () => {
  let back = 0, went = ''
  const alone = ui.settingsHeader({ onBack: () => back++ })
  assert.equal(alone.querySelector('button').textContent, 'Back')
  alone.querySelector('button').click()
  assert.equal(back, 1)
  words.setLabels({ back: 'Zurück' })
  const bar = ui.settingsHeader({ onBack() {}, trail: [{ id: 'all', label: 'Personal' }, { id: 'one', label: 'Notes' }], onTrail: id => { went = id }, actions: el('button', 'Save') })
  words.setLabels({ back: undefined })
  assert.equal(bar.querySelector('button').getAttribute('aria-label'), 'Zurück')
  const nav = bar.querySelector('nav[aria-label=Breadcrumb]')
  assert.equal(nav.querySelector('[aria-current=page]').textContent, 'Notes')
  nav.querySelector('button').click()
  assert.equal(went, 'all')
  assert.equal(bar.querySelector('.pf-tools').textContent, 'Save')
  const linked = ui.settingsHeader({ trail: [{ id: 'all', label: 'Personal', href: '#all' }, { id: 'one', label: 'Notes', href: '#one' }] })
  assert.deepEqual([...linked.querySelectorAll('a')].map(link => [link.getAttribute('href'), link.textContent, link.tabIndex]), [['#all', 'Personal', 0]], 'this page is no link')
  assert.equal(linked.querySelector('button'), null)
})

test('the bar of a page reaches to the edges of the page and no further, in a wide and a narrow window', () => {
  const sheet = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8'), columns = sheet('preferences.css'), bar = sheet('settings.css')
  const room = css => +css.match(/\.rx2 \.pf-main \{[^}]*padding-inline: (\d+)px/)[1], reach = css => +css.match(/\.rx2 \.pf-top \{[^}]*margin-inline: -(\d+)px/)[1]
  const narrow = css => css.split('@media (max-width: 768px)')[1] ?? ''
  assert.equal(reach(bar), room(columns))
  assert.equal(reach(narrow(bar)), room(narrow(columns)))
  // A narrow page, of 580 and less, has no reach at all, also in a narrow window: that rule comes later.
  assert.ok(bar.indexOf('@media (max-width: 768px)') < bar.indexOf('.rx2 .pf-top { margin-inline: 0 }'))
})

test('a text says its changes only when asked', { skip }, () => {
  assert.equal(ui.settingsText({ content: 'None yet', tone: 'empty' }).getAttribute('role'), null)
  assert.equal(ui.settingsText({ content: 'Saved', live: true }).getAttribute('role'), 'status')
  assert.equal(html(React.createElement(forms.SettingsText, { content: 'Saved' })), '<p class="pf-text" data-tone="body">Saved</p>')
})

test('a text with a button keeps both on one line, and only the text is announced', { skip }, () => {
  const note = ui.settingsText({ content: 'Could not check the rules', live: true, actions: el('button', 'Try again') })
  assert.equal(note.className, 'pf-note')
  assert.equal(note.getAttribute('role'), null)
  assert.equal(note.querySelector('p[role=status]').textContent, 'Could not check the rules')
  assert.equal(note.querySelector('.pf-tools > button').textContent, 'Try again')
})

test('closer rows, closer sections and the width of a control are options', { skip }, async () => {
  assert.equal(ui.settingsPage({ title: 'A', spacing: 'close' }).dataset.spacing, 'close')
  assert.equal(ui.settingsSection({ title: 'A', rows: 'compact' }).dataset.rows, 'compact')
  assert.equal(ui.settingsSection({ title: 'A', spacing: 'group' }).dataset.spacing, 'group')
  const row = ui.settingsRow({ title: 'Speed', control: el('button', 'Normal'), controlWidth: 160 })
  assert.equal(row.style.getPropertyValue('--pf-control'), '160px')
  assert.ok(row.hasAttribute('data-control'))
  row.update({ controlWidth: undefined })
  await tick()
  assert.ok(!row.hasAttribute('data-control'))
})

test('a close page under a directory head: closer rows count from the page as from a section, and the heading of 20 has no description', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  const lines = css.split('\n').filter(line => line.startsWith('.rx2 .pf-main[data-spacing=close]:where(:has(> .pf-content > .ui-dir-head))') && line.includes('[data-rows=compact]'))
  assert.equal(lines.length, 4)
  for (const line of lines) {
    const [section, page, ...more] = line.split(' {')[0].split(', '), start = '.rx2 .pf-main[data-spacing=close]:where(:has(> .pf-content > .ui-dir-head))'
    assert.equal(more.length, 0)
    assert.equal(page.replace(start + '[data-rows=compact] ', ''), section.replace(start + ' .pf-section[data-rows=compact] ', ''))
  }
  const heads = css.split('\n').find(line => line.includes('[data-spacing=close]') && line.includes('.pf-section-text > h3') && line.includes('line-height: 20px'))
  for (const part of heads.split(' {')[0].split(', ')) assert.ok(part.includes('.pf-section-head:not([data-hint]) '), part)
})

test('a row that takes the focus from the keyboard moves clear of the bar', { skip }, async () => {
  const field = el('input'), page = ui.settingsPage({ title: 'A', bar: el('button', 'Filter'), content: ui.settingsRow({ title: 'Name', control: field }) })
  document.body.append(page)
  const place = (node, top, bottom) => { node.getBoundingClientRect = () => ({ top, bottom }) }
  place(page.querySelector('.pf-bar'), 92, 140); place(field, 100, 128)
  page.scrollTop = 200
  field.focus()
  await new Promise(done => requestAnimationFrame(done))
  assert.equal(page.scrollTop, 152)
  page.querySelector('.pf-bar button').focus()
  await new Promise(done => requestAnimationFrame(done))
  assert.equal(page.scrollTop, 152)
  page.remove()
})

test('a title that a person wrote keeps one line when asked', { skip }, () => {
  const row = ui.settingsRow({ title: 'A long note', hint: 'Today', truncate: true })
  assert.equal(row.querySelector('.r-setting-label > .pf-cut').textContent, 'A long note')
  assert.equal(ui.settingsRow({ title: 'A long note' }).querySelector('.pf-cut'), null)
})

test('a table names its rows, and pages through the columns that do not fit', { skip }, async () => {
  const seen = []
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn } observe() { seen.push(this.fn) } disconnect() { seen.length = 0 } }
  globalThis.getComputedStyle = () => ({ scrollPaddingInlineStart: '192px', scrollPaddingInlineEnd: '56px', direction: 'ltr' })
  globalThis.matchMedia = () => ({ matches: true })
  const options = make => ({ label: 'Rules', columns: ['Folder', 'Read', 'Share'].map(id => ({ id, title: id })), rows: [{ id: 'a', cells: ['Notes', make('button', 'Always'), 'Never'] }] })
  const table = ui.settingsTable(options(el)), box = table.querySelector('.pf-table-scroll')
  assert.equal(table.querySelector('tbody th[scope=row]').textContent, 'Notes')
  assert.equal(table.querySelectorAll('thead th[scope=col]').length, 3)
  assert.equal(table.querySelector('.pf-table-end'), null)
  assert.equal(html(React.createElement(forms.SettingsTable, options((tag, text) => React.createElement(tag, null, text)))).replace(/ style="[^"]*"/g, ''), plain(table))
  doc.body.append(table)
  await tick()
  // jsdom has no layout: the frame shows 400 of 800.
  let left = 0, asked
  Object.defineProperties(box, { scrollWidth: { value: 800 }, clientWidth: { value: 400 }, scrollLeft: { get: () => left } })
  box.scrollBy = move => { asked = move; left += move.left; box.dispatchEvent(new w.Event('scroll')) }
  box.dispatchEvent(new w.Event('scroll'))
  await tick()
  const [previous, next] = table.querySelectorAll('thead .pf-table-end button')
  assert.equal(box.tabIndex, 0)
  assert.equal(previous.getAttribute('aria-disabled'), 'true')
  previous.click()
  assert.equal(asked, undefined)
  next.focus()
  next.click()
  await tick()
  assert.deepEqual(asked, { left: 152, behavior: 'auto' })
  assert.equal(previous.getAttribute('aria-disabled'), null)
  left = 400
  box.dispatchEvent(new w.Event('scroll'))
  await tick()
  // At the end the arrow stays focusable, so the focus is not lost.
  assert.equal(next.getAttribute('aria-disabled'), 'true')
  assert.equal(doc.activeElement, next)
  table.dispose()
  table.remove()
})

// Observing the box itself makes the browser report "ResizeObserver loop completed" to window.onerror: its height changes with the arrows.
test('a table watches a width without a height, and measures again for other columns', { skip }, async () => {
  const seen = []
  globalThis.ResizeObserver = class { constructor(fn) { this.fn = fn } observe(node) { seen.push([node, this.fn]) } disconnect() {} }
  globalThis.getComputedStyle = () => ({ scrollPaddingInlineStart: '192px', scrollPaddingInlineEnd: '56px', direction: 'ltr' })
  const columns = ['Folder', 'Read', 'Share'].map(id => ({ id, title: id }))
  const table = ui.settingsTable({ label: 'Rules', columns, rows: [] }), box = table.querySelector('.pf-table-scroll')
  assert.deepEqual(seen.map(([node]) => node.className), ['pf-table-size'])
  assert.equal(seen[0][0].getAttribute('aria-hidden'), 'true')
  assert.equal(seen[0][0].childNodes.length, 0)
  // Without a width, not in the page yet or hidden, nothing is decided.
  let width = 0
  Object.defineProperties(box, { scrollWidth: { value: 600 }, clientWidth: { get: () => width }, scrollLeft: { value: 0 } })
  seen[0][1]()
  await tick()
  assert.ok(!table.hasAttribute('data-over'))
  width = 400
  seen[0][1]()
  await tick()
  assert.ok(table.hasAttribute('data-over'))
  table.update({ columns: columns.slice(0, 2) })
  await tick()
  await tick()
  assert.ok(!table.hasAttribute('data-over'))
  assert.equal(table.querySelector('.pf-table-end'), null)
  table.dispose()
})

test('a table without a frame is an option', { skip }, () => {
  const table = { label: 'Keys', columns: [{ id: 'a', title: 'App' }], rows: [{ id: 'x', cells: ['Notes'] }] }
  assert.ok(ui.settingsTable({ ...table, plain: true }).hasAttribute('data-plain'))
  assert.ok(!ui.settingsTable(table).hasAttribute('data-plain'))
})

test('a group opens and closes its rows, alone or for the host', { skip }, async () => {
  const heard = [], group = ui.settingsGroup({ title: 'Today', content: el('p', 'Row'), onOpenChange: open => heard.push(open) }), head = group.querySelector('h4 > button')
  const body = group.querySelector('#' + head.getAttribute('aria-controls').replace(/[^\w-]/g, '\\$&'))
  assert.equal(head.getAttribute('aria-expanded'), 'false')
  assert.ok(body.hidden)
  head.click()
  await tick()
  assert.equal(head.getAttribute('aria-expanded'), 'true')
  assert.ok(!body.hidden)
  assert.equal(body.textContent, 'Row')
  assert.deepEqual(heard, [true])
  const held = ui.settingsGroup({ title: 'Today', open: true, level: 3, content: el('p', 'Row'), onOpenChange: open => heard.push(open) })
  held.querySelector('h3 > button').click()
  await tick()
  assert.ok(held.hasAttribute('data-open'))
  assert.deepEqual(heard, [true, false])
  const ids = text => text.replace(/ (id|aria-controls)="[^"]*"/g, '').replace(/ style="[^"]*"/g, '')
  assert.equal(ids(html(React.createElement(forms.SettingsGroup, { title: 'Today', open: true, level: 3, content: React.createElement('p', null, 'Row') }))), ids(plain(held)))
})

test('closing a group keeps what is in it alive, and removal reaches rows that were never opened', { skip }, async () => {
  const inner = ui.settingsGroup({ title: 'Inner', level: 5, content: el('p', 'Row') }), outer = ui.settingsGroup({ title: 'Outer', defaultOpen: true, content: inner })
  const press = async group => { group.querySelector('button').click(); await tick() }
  await press(inner)
  await press(outer)
  await press(outer)
  assert.ok(inner.hasAttribute('data-open'))
  await press(inner)
  assert.ok(!inner.hasAttribute('data-open'))
  let gone = 0
  ui.settingsGroup({ title: 'Closed', content: Object.assign(el('p', 'Row'), { dispose: () => gone++ }) }).dispose()
  assert.equal(gone, 1)
  // React makes the rows at the first opening.
  assert.doesNotMatch(html(React.createElement(forms.SettingsGroup, { title: 'Closed', content: 'Row' })), /Row/)
})

test('an output that grows keeps the nodes a selection stands in, and a first empty line', { skip }, async () => {
  const output = ui.settingsOutput({ label: 'Answer', text: 'one\n' }), pre = output.querySelector('pre'), first = pre.firstChild.firstChild
  output.update({ text: 'one\ntwo' })
  await tick()
  assert.equal(pre.firstChild.firstChild, first)
  assert.equal(first.data, 'one\n')
  assert.equal(pre.textContent, 'one\ntwo')
  output.update({ text: 'three' })
  await tick()
  assert.equal(pre.textContent, 'three')
  const box = el('div')
  box.innerHTML = html(React.createElement(forms.SettingsOutput, { label: 'Answer', text: '\nabc' }))
  assert.equal(box.querySelector('pre').textContent, '\nabc')
})

test('a refused copy shows a mark and says so, and a copy that ends after removal does nothing', { skip }, async () => {
  let end
  const output = ui.settingsOutput({ label: 'Answer', text: 'x', message: [], onCopy: () => new Promise((done, no) => { end = { done, no } }) }), copy = output.querySelector('button'), mark = copy.innerHTML
  assert.equal(output.querySelector('.pf-output-foot'), null)
  copy.click()
  end.no(new Error('refused'))
  await tick()
  assert.notEqual(copy.innerHTML, mark)
  assert.equal(copy.getAttribute('aria-label'), 'Copy')
  assert.equal(output.querySelector('.pf-output-said').textContent, words.labels().failed)
  copy.click()
  output.dispose()
  const real = globalThis.setTimeout
  let started = 0
  globalThis.setTimeout = (...args) => { if (args[1] === 2000) started++; return real(...args) }
  try { end.done(); await tick() } finally { globalThis.setTimeout = real }
  assert.equal(started, 0)
})

test('narrow: the text of a group row keeps clear of its rule, and buttons go under a message they would squeeze', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  assert.match(css, /\.pf-fold-body > \.r-setting > \.r-setting-label \{[^}]*padding-block: 11px/)
  assert.match(css, /\.pf-output-foot \{[^}]*flex-wrap: wrap/)
  assert.match(css, /\.pf-output-text \{ flex: 1 1 150px/)
})

test('the React source of Badge has the dot of its compiled form', () => {
  const read = file => readFileSync(new URL(file, import.meta.url), 'utf8')
  for (const file of ['./ui-checks/react-src/react.tsx', './ui/lib/react.js']) assert.match(read(file), /data-dot"?[=:] ?\{?dot \? "" : undefined/, file)
})

test('an output keeps its text, says what it means, and copies through the host or the clipboard', { skip }, async () => {
  const copied = [], options = make => ({ label: 'Answer', text: '{\n  a: 1\n}', message: 'It failed', tone: 'error', actions: make('button', 'Again') })
  const output = ui.settingsOutput({ ...options(el), onCopy: text => { copied.push(text) } }), copy = output.querySelector('.pf-output-code button')
  assert.equal(output.getAttribute('role'), 'group')
  assert.equal(output.getAttribute('aria-label'), 'Answer')
  assert.equal(output.querySelector('pre').textContent, '{\n  a: 1\n}')
  assert.equal(output.querySelector('.pf-output-foot [role=alert]').textContent, 'It failed')
  assert.equal(output.querySelector('.pf-tools').textContent, 'Again')
  assert.equal(html(React.createElement(forms.SettingsOutput, options((tag, text) => React.createElement(tag, null, text)))).replace(/ style="[^"]*"/g, ''), plain(ui.settingsOutput(options(el))))
  copy.click()
  await tick()
  assert.deepEqual(copied, ['{\n  a: 1\n}'])
  assert.equal(copy.getAttribute('aria-label'), 'Copied')
  assert.equal(output.querySelector('.pf-output-said').textContent, 'Copied')
  // The word is for screen readers only, and the rule that hides it comes with the settings styles.
  assert.match(readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8'), /\.pf-output-said \{[^}]*clip-path: inset\(50%\)/)
  output.dispose()
  // Nothing under the text: no empty foot.
  assert.equal(ui.settingsOutput({ label: 'Answer', text: 'x' }).querySelector('.pf-output-foot'), null)
})

test('the sentence of an empty page keeps its own padding', { skip }, () => {
  // The shared rule for the place of a text sets the padding with more weight than any part has, so it must not reach this one.
  const css = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8')
  const placed = css.match(/@supports \(text-box: trim-both cap alphabetic\) \{\n([^{]+)\{/)[1].trim()
  const text = tone => ui.settingsText({ content: 'No notes yet', tone })
  const empty = text('empty'), body = text('body'), page = ui.settingsPage({ title: 'Notes', content: [empty, body] }), root = el('div')
  root.className = 'rx2'
  root.append(page)
  assert.equal(empty.parentElement.className, 'pf-content')
  assert.equal(empty.matches(placed), false)
  assert.equal(body.matches(placed), true)
  assert.match(readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8'), /\.pf-text\[data-tone=empty\] \{ padding-block: 22\.6px 22\.85px;/)
})

test('an intro has its text beside the picture, or the picture alone with buttons in its corner', { skip }, () => {
  const intro = ui.settingsIntro({ title: 'Keep notes', text: ['One.', 'Two.'], actions: el('button', 'Turn on'), media: el('img') })
  assert.equal(intro.querySelector('.pf-intro-text > h3').textContent, 'Keep notes')
  assert.deepEqual([...intro.querySelectorAll('.pf-intro-text > p')].map(text => text.textContent), ['One.', 'Two.'])
  assert.ok(intro.querySelector('.pf-intro-text > .pf-intro-actions > button'))
  assert.equal(intro.dataset.wide, undefined)
  const wide = ui.settingsIntro({ media: el('img'), actions: el('button', 'Change') })
  assert.equal(wide.dataset.wide, '')
  assert.equal(wide.querySelector('.pf-intro-text'), null)
  assert.ok(wide.querySelector(':scope > .pf-intro-actions > button'))
})

test('rows stand beside a picture, and the dropdowns of a table have one width', { skip }, () => {
  const table = ui.settingsTable({ label: 'Keys', plain: true, controlWidth: 128, columns: [{ id: 'app', title: 'App' }], rows: [] })
  assert.equal(table.style.getPropertyValue('--pf-control'), '128px')
  assert.equal(table.dataset.control, '')
  assert.equal(ui.settingsTable({ label: 'Keys', columns: [{ id: 'app', title: 'App' }], rows: [] }).dataset.control, undefined)
  const split = ui.settingsSplit({ content: table, media: el('img'), mediaWidth: 240 })
  assert.ok(split.querySelector('.pf-split-main > .pf-table'))
  assert.ok(split.querySelector('.pf-split-media > img'))
  assert.equal(split.style.getPropertyValue('--pf-media'), '240px')
  assert.equal(ui.settingsSplit({ content: 'Rows', media: el('img') }).getAttribute('style'), null)
})

test('a control bar gives a control the width the host names', { skip }, () => {
  // The search field is a label, and a label has a `control` in the DOM too.
  const search = main.searchField('Search notes'), filter = el('button', 'All notes'), bar = main.controlBar('Notes', [search, { control: filter, width: 144 }, { control: el('button', 'New') }])
  assert.equal(bar.firstChild, search)
  assert.deepEqual([...bar.children].map(child => child.dataset.barWidth), [undefined, '', undefined])
  assert.equal(filter.style.getPropertyValue('--ui-bar-width'), '144px')
  assert.equal(bar.getAttribute('aria-label'), 'Notes')
  assert.ok(ui.settingsPage({ title: 'Notes', bar }).querySelector('.pf-bar > .r-controls'))
})

test('the usage bar shares its width by value and names its parts', { skip }, async () => {
  const parts = [{ id: 'a', label: 'Copies', value: 6, text: '6 GB' }, { id: 'b', label: 'Nothing', value: 0 }, { id: 'c', label: 'Files', value: 2, color: 'red' }]
  const usage = ui.settingsUsage({ label: 'Space', title: '8 GB used', actions: el('button', 'Refresh'), parts, total: 16 }), bar = usage.querySelector('.pf-usage-bar')
  assert.equal(bar.getAttribute('aria-hidden'), 'true')
  assert.equal(usage.querySelector('.pf-usage-head').textContent, '8 GB usedRefresh')
  assert.deepEqual([...bar.children].map(part => part.style.flexGrow), ['37.5', '12.5', '50'])
  assert.deepEqual([...usage.querySelectorAll('ul[aria-label=Space] > li')].map(part => part.textContent), ['Copies6 GB', 'Files'])
  assert.equal(ui.settingsUsage({ label: 'Space', parts }).querySelector('.pf-usage-bar').children.length, 2)
  // One limit in a frame: the bar itself says how much, in numbers and in words, and an empty one still has a scale.
  const card = ui.settingsUsage({ look: 'card', label: 'Weekly limit', hint: 'Resets in 5 days', text: '40% left', parts: [{ id: 'used', label: 'Left', value: 40 }], total: 100 }), meter = card.querySelector('[role=meter]')
  assert.deepEqual(['label', 'valuemin', 'valuemax', 'valuenow', 'valuetext'].map(name => meter.getAttribute('aria-' + name)), ['Weekly limit', '0', '100', '40', '40% left'])
  assert.equal(card.querySelector('strong').textContent, 'Weekly limit')
  assert.equal(card.querySelector('.pf-usage-line').textContent, 'Resets in 5 days40% left')
  assert.equal(card.querySelector('ul'), null)
  card.update({ text: 'Nothing left', parts: [] })
  await tick()
  assert.equal(card.querySelector('[role=meter]'), meter)
  assert.equal(meter.getAttribute('aria-valuenow'), '0')
  assert.equal(meter.getAttribute('aria-valuetext'), 'Nothing left')
})

test('a usage card above its limit keeps the limit as its end', { skip }, () => {
  const meter = options => { const bar = ui.settingsUsage({ look: 'card', label: 'Copies', total: 100, parts: [{ id: 'a', label: 'Used', value: 120 }], ...options }).querySelector('[role=meter]'); return ['max', 'now', 'text'].map(name => bar.getAttribute('aria-value' + name)) }
  assert.deepEqual(meter({ text: '120 of 100' }), ['100', '100', '120 of 100'])
  assert.deepEqual(meter({}), ['100', '100', '120 / 100'], 'without words of the host the amount is still said')
  assert.deepEqual(meter({ total: undefined }), ['120', '120', null])
  assert.deepEqual(meter({ total: 0 }), ['1', '1', '120 / 0'], 'a limit of nothing is passed too')
  assert.deepEqual(meter({ total: 0, parts: [] }), ['1', '0', null])
  const tenths = [0.1, 0.2].map((value, i) => ({ id: 'p' + i, label: 'Used', value }))
  assert.deepEqual(meter({ total: 0.3, parts: tenths }), ['0.3', '0.3', null], 'a sum of fractions is not over by its rounding')
  assert.deepEqual(meter({ total: 0.2, parts: tenths }), ['0.2', '0.2', '0.3 / 0.2'])
  assert.deepEqual(meter({ total: 1099511627776, parts: [{ id: 'a', label: 'Used', value: 1099511627776 }] }), ['1099511627776', '1099511627776', null], 'a full disk in bytes is not over')
})

test('several parts of a usage card have colors of their own, one part is blue', { skip }, () => {
  const fills = parts => [...ui.settingsUsage({ look: 'card', label: 'Copies', total: 100, parts }).querySelectorAll('.pf-usage-part')].map(part => part.style.background)
  const part = (id, value, color) => ({ id, label: id, value, color })
  assert.deepEqual(fills([part('a', 20)]), ['var(--ui-send)'])
  assert.deepEqual(fills([part('a', 20), part('b', 0)]), ['var(--ui-send)'], 'an empty part does not show')
  assert.deepEqual(fills([part('a', 20), part('b', 30), part('c', 5, 'red')]), ['var(--pf-part-1)', 'var(--pf-part-2)', 'red'])
})

test('a usage card shows in forced colors, breaks a long name, and its types say what it needs', () => {
  const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8'), css = read('settings.css'), types = read('settings.d.ts')
  const forced = css.split('@media (forced-colors: active) {').slice(1).join('').replace(/\s+/g, ' ')
  assert.match(forced, /\.pf-usage\[data-look=card\], \.rx2 \.pf-usage-bar \{ outline: 1px solid CanvasText/)
  assert.match(forced, /\.pf-usage-part \{ background: Highlight/)
  assert.match(forced, /\.pf-usage-bar \{ gap: 2px/, 'parts of one color stay apart')
  assert.match(css, /\.pf-usage \{ min-inline-size: min\(100%, 96px\); overflow-wrap: anywhere/)
  assert.match(css, /\.pf-usage-line \{ display: flex; flex-wrap: wrap/)
  assert.match(css, /\.pf-usage-line > span \{ min-width: 0 \}/)
  const usage = types.slice(types.indexOf('interface SettingsUsageOptions'), types.indexOf('interface SettingsGroupOptions'))
  assert.match(usage, /visible title/)
  assert.match(usage, /A card should have it/)
  assert.match(usage, /nothing names them/)
})

test('a filter chip has the tag, another icon or none, and says whether it is on', { skip }, () => {
  const heard = [], plain = blocks.chip('Chat', true, on => heard.push(on), { glyph: null })
  assert.equal(plain.querySelector('svg'), null)
  assert.equal(plain.getAttribute('aria-pressed') ?? plain.ariaPressed, 'true')
  plain.click()
  assert.deepEqual(heard, [false])
  assert.ok(blocks.chip('Chat').querySelector('svg'))
  assert.ok(blocks.chip('Chat', false, null, { glyph: 'pencil' }).querySelector('svg'))
})

test('preferences without options: the pages that edit the values, no profile, no shortcuts, no drawn window buttons', { skip }, () => {
  Object.assign(globalThis, { matchMedia: globalThis.matchMedia ?? (() => ({ matches: false })), Option: w.Option })
  const names = root => [...root.querySelectorAll('.pf-nav > *')].map(node => node.textContent)
  const bare = main.preferences({})
  assert.deepEqual(names(bare), ['Workspace', 'Layout', 'Color mode', 'Accent', 'Typography', 'Theme presets', 'App', 'General', 'Appearance', 'Advanced', 'Data', 'Export settings'])
  assert.deepEqual([bare.querySelector('h2').textContent, bare.querySelector('.pf-avatar'), bare.querySelector('.pf-lights'), bare.querySelector('kbd')], ['Appearance', null, null, null])
  assert.doesNotMatch(bare.textContent, /explorer|Local preview|Remixxx UI|Keyboard shortcuts/)
  assert.equal(bare.querySelector('.pf-side').firstElementChild.textContent, 'Back to app', 'nothing stands before the way back')
  assert.equal(main.preferences().querySelector('.pf-lights'), null, 'and none without an argument')
  // The host names the pages: its own beside the built-in ones.
  const key = Object.assign(doc.createElement('kbd'), { textContent: 'K' })
  const own = main.preferences({ windowControls: true, pages: [
    { label: 'You', pages: [{ label: 'Sam', avatar: 'SA', hint: 'Your profile', keywords: 'account', content: () => [main.settingsSection('Keys', main.setting('Find', key))] }] },
    { label: 'App', pages: ['Appearance'] }] })
  doc.body.replaceChildren(own)
  assert.deepEqual(names(own), ['You', 'SASam', 'App', 'Appearance'])
  assert.deepEqual([own.querySelector('h2').textContent, own.querySelector('.pf-lights').getAttribute('aria-hidden'), own.querySelector('.pf-side').firstElementChild.className], ['Appearance', 'true', 'pf-lights'])
  own.querySelector('.pf-nav button').click()
  assert.deepEqual([own.querySelector('h2').textContent, own.querySelector('.pf-content p').textContent, own.querySelector('.pf-content kbd')], ['Sam', 'Your profile', key])
  const search = own.querySelector('.pf-search input')
  search.value = 'account'
  search.dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.deepEqual(names(own), ['You', 'SASam'], 'the search finds the words of a page of the host')
  // Without Appearance the first page opens, and no page at all leaves the view empty.
  assert.equal(main.preferences({ pages: [{ label: 'App', pages: ['General', 'Advanced'] }] }).querySelector('h2').textContent, 'General')
  assert.deepEqual([...main.preferences({ pages: [{ label: 'App', pages: ['Billing'] }] }).querySelector('.pf-content').children].map(node => node.textContent), ['Billing', ''], 'an unknown name shows its title alone')
  const none = main.preferences({ pages: [] })
  assert.deepEqual([names(none), none.querySelector('.pf-content').childElementCount], [['No matching settings'], 0])
  const css = readFileSync(new URL('./ui/lib/preferences.css', import.meta.url), 'utf8')
  assert.match(css, /\.rx2 \.pf-side \{[^}]*grid-template-rows: auto auto minmax\(0,1fr\)/, 'no empty first row in a browser')
  assert.match(css, /\.rx2 \[data-window-controls\] \.pf-side:not\(:has\(> \.pf-lights\)\) \{ padding-top: 46px \}/, 'room for the real buttons where the host declares them')
  const narrow = css.slice(css.indexOf('@media (max-width: 768px)'), css.indexOf('@media (max-height: 740px)'))
  assert.match(narrow, /\.rx2 \.pf-mobile \{[^}]*padding: 8px;[^]*\.rx2 \[data-window-controls\] \.pf-mobile \{ padding-top: 46px \}/, 'the row that replaces the sidebar keeps the same room')
})

// Measured: a choice at rest in a row is #1f1f1f inside an edge of #313131 on the page of #181818 in dark. The colours are worked
// out from the rules as an engine paints them: an edge lies over the fill unless the fill stops inside it. Light stays as it was, and
// the pills of the theme preset and of the accent have no rule here. A colour button is no choice and stays as it is.
test('a choice in a row of the settings page is painted in the measured colours, the pills of the theme are not', () => {
  const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8'), css = read('preferences.css')
  const body = selector => { const at = css.indexOf(selector + ' {'); assert.ok(at >= 0, 'no rule ' + selector); return css.slice(at, css.indexOf('}', at)) }
  const rest = '.rx2 .pf-content .r-setting .r-select:where(:not(.pf-preset, .pf-accent)) select', font = '.rx2 .pf-content .r-setting .pf-font select { background'
  const page = Number('0x' + read('remixxx.css').match(/--rx-bg:light-dark\(#fff,#(\w\w)\w{4}\)/)[1]), white = 255
  const over = (ground, share) => Math.round(ground + (white - ground) * share / 100)
  const share = text => Number(text.match(/color-mix\(in srgb, var\(--ui-ink\) ([\d.]+)%, transparent\)\)/)[1])
  const painted = (fill, edge, clip) => ({ fill: over(page, fill), edge: over(clip === 'padding-box' ? page : over(page, fill), edge) })
  const near = (got, what) => { for (const [name, want] of [['fill', 0x1f], ['edge', 0x31]]) assert.ok(Math.abs(got[name] - want) <= 1, `${what}: the ${name} is ${got[name].toString(16)}, measured ${want.toString(16)}`) }
  const rule = body(rest), fill = share(rule.match(/background-color: light-dark\(#0000, .*?\)\)/)[0])
  const edge = share(rule.match(/border-color: light-dark\(var\(--pf-line\), .*?\)\)/)[0]), clip = rule.match(/background-clip: ([a-z-]+)/)?.[1]
  near(painted(fill, edge, clip), 'a choice')
  const own = css.slice(css.indexOf(font)), layer = own.match(/linear-gradient\(light-dark\(#0000, .*?\)\) 0 0\) ([a-z-]+), light-dark\(var\(--ui-faint\), #0000\)/)
  assert.ok(layer, 'the font choice: the dark fill in its own layer, the light one as it was')
  near(painted(share(layer[0]), edge, layer[1]), 'the font choice')
  assert.ok(css.indexOf(rest) < css.indexOf('.rx2 .pf-content .r-setting .r-select select:hover'), 'the fill stands before the pointer rule, which is as strong')
  assert.ok(!/!important|forced-color-adjust/.test(rule), 'forced colours of the system stay over both')
  // What says more than the resting edge has to be stronger than it, (0,4,1): the pointer (0,5,0) and a field in error (0,6,1).
  assert.ok(css.includes('.rx2 .pf-main .r-field:not(.z):hover, '), 'the edge under the pointer')
  assert.ok(read('form-field.css').includes('.rx2 .ui-field[data-invalid][data-custom] > .ui-field-frame .r-select select { border-color: var(--rx-danger) }'), 'the edge of a field in error')
})

test('the text of a callout on a settings page has the measured weight', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  // One line of 450.4 at 430, 447.2 at 400; measured 451.
  assert.match(css, /\.pf-content > \.r-callout p \{ margin: 0; font: 430 var\(--rx-label\)\/16\.25px var\(--ui-font\)/)
})

test('the title of a row in a group has the measured weight', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  // 238.8 at 400 and 240.3 at 430; measured 239.
  assert.match(css, /\.pf-fold-body > \.r-setting > \.r-setting-label \{[^}]*font-weight: 400 \}/)
})

test('figures under the names of closer rows all have one width', () => {
  const css = readFileSync(new URL('./ui/lib/preferences.css', import.meta.url), 'utf8')
  // Twenty different times, each measured 103 wide; with figures of their own width they differ by 2.5.
  assert.match(css, /:is\(\.pf-main, \.pf-section\)\[data-rows=compact\] \.r-setting-label small \{ font-variant-numeric: tabular-nums \}/)
})

test('two opening texts of a settings page have lines of 24 and one line between them; one alone keeps its lines', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8'), lead = '.pf-text[data-tone=lead]'
  assert.ok(css.includes(`.rx2 .pf-content > ${lead}:has(+ ${lead}), .rx2 .pf-content > ${lead} + ${lead} { line-height: 24px }`))
  assert.ok(css.includes(`.rx2 .pf-content > ${lead} + ${lead} { margin-top: 24px }`))
  assert.ok(!css.includes(`.rx2 .pf-content ${lead} { color: var(--ui-ink); line-height`))
  assert.ok(css.includes(`.rx2 .pf-content > :where(${lead}:not(${lead} + *)) + .r-button { margin-top: var(--pf-apart) }`), 'a button after one opening text is a group of its own, no heavier than the rule for whatever follows a paragraph')
})

test('the words in the cells of a table without a frame have the measured weight', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  // A line of 154.4 at 430 and 153.4 at 400; measured 155.
  assert.ok(css.includes(".rx2 .pf-table[data-plain] tbody, .rx2 .pf-table[data-plain] tbody th { font-weight: 430 }"), "a cell takes it from the body, so a class of the host still wins")
})

test('a command in the colors of a field has the box of a button; a button with only an icon keeps its square', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  const rules = [...css.matchAll(/^(.*\.r-button\[data-tone=well\].*) \{ (.*) \}$/gm)].filter(([, selector]) => !/\.pf-table|\.r-button-detail$/.test(selector))
  assert.deepEqual(rules.map(([, , body]) => body), ['padding-inline: 8px', 'width: 16px; height: 16px; margin: 0; color: inherit'])
  for (const [, selector] of rules) assert.ok(selector.includes('.r-button[data-tone=well]:where(:not([data-after], .r-only))'), selector)
})

test('a close page has 24 between sections, headings of 32 and the rows of every page; the closer texts need a directory head', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  const close = css.split('\n').filter(line => line.startsWith('.rx2 .pf-main[data-spacing=close]')), headed = '[data-spacing=close]:where(:has(> .pf-content > .ui-dir-head))'
  const plain = close.filter(line => !line.includes(headed))
  assert.deepEqual(plain, [
    '.rx2 .pf-main[data-spacing=close] .pf-content { --pf-apart: 24px }',
    '.rx2 .pf-main[data-spacing=close] .pf-section-head:not([data-hint]) { min-height: 32px; padding: 0 0 6px }',
  ])
  // Both forms weigh the same, so the one for the directory head has to come later.
  assert.ok(close.findLastIndex(line => plain.includes(line)) < close.findIndex(line => line.includes(headed)))
  for (const line of close) if (line.includes(headed)) for (const part of line.split(' {')[0].split(', .rx2 ')) assert.ok(part.includes(headed), part)
})

test('a row of a group that opens starts at the end of its heading, and its rule lies on that end', () => {
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  assert.ok(css.includes('.rx2 .pf-fold-body > .r-setting + .r-setting { position: relative; min-height: 43.84px; margin: 0; padding: 0 0 .34px; border: 0 }'))
  assert.match(css, /\.pf-fold-body > \.r-setting::before \{[^}]*inset: -1px 16px auto;/)
  assert.doesNotMatch(css, /\.pf-fold-body \{[^}]*margin/)
})

test('a state is a dot before the description with a word of its own, in both forms', { skip }, async () => {
  const options = { title: 'Browser', hint: 'Extension installed', state: { label: 'Installed', tone: 'success' } }
  const row = ui.settingsRow(options), small = row.querySelector('small'), dot = small.firstElementChild
  assert.equal(html(React.createElement(forms.SettingsRow, options)).replace(/ style="[^"]*"/g, ''), plain(row))
  assert.deepEqual([dot.getAttribute('role'), dot.getAttribute('aria-label'), dot.dataset.tone, small.textContent], ['img', 'Installed', 'success', 'Extension installed'])
  row.update({ state: null })
  await tick()
  assert.equal(row.querySelector('small').outerHTML, '<small>Extension installed</small>')
  const alone = { title: 'Browser', state: { label: 'Installed' } }, word = ui.settingsRow(alone)
  assert.equal(html(React.createElement(forms.SettingsRow, alone)).replace(/ style="[^"]*"/g, ''), plain(word))
  assert.deepEqual([word.querySelector('small').textContent, word.querySelector('.pf-state').getAttribute('aria-hidden'), word.querySelectorAll('[role=img]').length], ['Installed', 'true', 0], 'without a description the word stands there, and is said once')
})

test('a sign of the host after the text leaves a button the box of a command', { skip }, () => {
  const sign = main.icon('chevronDown', 16), own = main.button('All types', { tone: 'well', after: sign, popup: true }), usual = main.button('All types', { tone: 'well', after: 'chevronDown' })
  assert.ok(own.lastElementChild === sign && own.textContent === 'All types')
  assert.deepEqual([own.dataset.after, usual.dataset.after], [undefined, ''])
  assert.equal(main.button('All types').dataset.after, undefined)
})

test('a wide row lets its text take the room beside the control, in both forms', { skip }, () => {
  const options = { title: 'Notes', hint: 'A long description', wide: true }, row = ui.settingsRow(options)
  assert.equal(html(React.createElement(forms.SettingsRow, options)).replace(/ style="[^"]*"/g, ''), plain(row))
  assert.deepEqual([row.dataset.wide, ui.settingsRow({ title: 'Notes' }).dataset.wide], ['', undefined])
})

test('rows of a section can stand apart, without rules between them', { skip }, () => {
  assert.equal(ui.settingsSection({ label: 'Projects', rows: 'apart' }).dataset.rows, 'apart')
  assert.match(html(React.createElement(forms.SettingsSection, { label: 'Projects', rows: 'apart' })), /data-rows="apart"/)
  const css = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8')
  assert.ok(css.includes('.rx2 .pf-section[data-rows=apart] > .r-setting + .r-setting { margin-top: 12px; border-top: 0 }'))
})

test('a small heading has no rule and keeps its level, in both forms', { skip }, () => {
  const options = { title: 'By folder', small: true, level: 4 }, part = ui.settingsSection(options)
  assert.equal(html(React.createElement(forms.SettingsSection, options)).replace(/ style="[^"]*"/g, ''), plain(part))
  assert.deepEqual([part.dataset.small, part.querySelector('.pf-section-head').dataset.rule, part.querySelector('h4').textContent], ['', undefined, 'By folder'])
  assert.equal(ui.settingsSection({ title: 'Folders' }).dataset.small, undefined)
})

test('the details of a usage bar open a list of amounts, in both forms', { skip }, async () => {
  const asked = [], details = { label: 'What the copies are', items: [{ id: 'a', label: 'Notes', text: '5 GB' }] }
  const options = { label: 'Space', parts: [{ id: 'a', label: 'Copies', value: 5 }] }
  const own = ui.settingsUsage({ ...options, details }), press = own.querySelector('button'), list = own.querySelector('.pf-usage-details > ul')
  assert.deepEqual([press.textContent, press.getAttribute('aria-expanded'), press.getAttribute('aria-controls') === list.id, list.hidden], [details.label, 'false', true, true])
  press.click(); await tick()
  assert.deepEqual([press.getAttribute('aria-expanded'), list.hidden, list.textContent, list.getAttribute('aria-label')], ['true', false, 'Notes5 GB', details.label])
  const held = ui.settingsUsage({ ...options, details: { ...details, open: false, onOpenChange: on => asked.push(on) } })
  held.querySelector('button').click(); await tick()
  assert.deepEqual([asked, held.querySelector('button').getAttribute('aria-expanded')], [[true], 'false'], 'the host owns it')
  const text = html(React.createElement(forms.SettingsUsage, { ...options, details: { ...details, defaultOpen: true } }))
  assert.match(text, /aria-expanded="true"/); assert.match(text, /5 GB/)
  assert.equal(ui.settingsUsage(options).querySelectorAll('button').length, 0)
  // The list of the parts is a flex box, which would show a hidden list too. The computed style says whether the closed one is away.
  const sheet = document.head.appendChild(document.createElement('style')), page = document.body.appendChild(document.createElement('div'))
  sheet.textContent = readFileSync(new URL('./ui/lib/settings.css', import.meta.url), 'utf8').split('\n').filter(line => line.startsWith('.rx2 .pf-usage ul') || line.startsWith('.rx2 .pf-usage-details > ul')).join('\n')
  page.className = 'rx2'
  const shown = ui.settingsUsage({ ...options, details }), away = shown.querySelector('.pf-usage-details > ul'), look = () => away.ownerDocument.defaultView.getComputedStyle(away).display
  page.append(shown)
  assert.equal(look(), 'none')
  shown.querySelector('button').click(); await tick()
  assert.equal(look(), 'grid')
  page.remove(); sheet.remove()
})

test('a loading line has a busy mark that is not read, and is announced, in both forms', { skip }, () => {
  const options = { content: 'Loading the sample rows', tone: 'loading' }, part = ui.settingsText(options)
  assert.deepEqual([part.getAttribute('role'), part.dataset.tone, part.textContent], ['status', 'loading', options.content])
  assert.equal(part.firstChild.getAttribute('aria-hidden'), 'true')
  assert.equal(html(React.createElement(forms.SettingsText, options)).replace(/ style="[^"]*"/g, ''), plain(part))
  assert.equal(ui.settingsText({ content: 'Ready' }).getAttribute('role'), null)
})
