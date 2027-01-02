// The app page, its section and the item list, without a browser: node --test site/ui-page.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then from node_modules next to this file or one
// folder up. Without them the test is skipped with a note. Layout and both engines are checked in a browser.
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
const tick = () => new Promise(done => setTimeout(done))
const css = readFileSync(new URL('./ui/lib/page.css', import.meta.url), 'utf8')

let ui, forms, cards, desktop, base, w, doc, React, server
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-page-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w) })
  React = need('react')
  server = need('react-dom/server')
  const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  ;[ui, forms, cards, desktop, base] = [await load('page'), await load('react-settings'), await load('card-grid'), await load('desktop'), await load('index')]
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const html = element => server.renderToStaticMarkup(element)
const plain = node => node.outerHTML.replace(/ style="[^"]*"/g, '')
const el = (tag, text) => Object.assign(doc.createElement(tag), { textContent: text })
const click = node => node.dispatchEvent(new w.MouseEvent('click', { bubbles: true }))

test('the package offers the entry and its style sheet', () => {
  const pkg = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  assert.deepEqual(pkg.exports['./page'], { types: './page.d.ts', default: './page.js' })
  assert.equal(pkg.exports['./page.css'], './page.css')
  // Nothing private and no second set of keyframes in the sheet.
  assert.doesNotMatch(css, /@keyframes|codex|chatgpt/i)
  // The narrow forms hang on the width of the part itself, never of the window.
  assert.match(css, /@container ui-page \(max-width: 800px\)/)
  assert.match(css, /@container ui-items \(max-width: 672px\)/)
  assert.match(css, /@container ui-items \(max-width: 560px\) \{\n[^}]*\.ui-item-cell[^}]*display: none/, 'a narrow list keeps the name and lets the columns go')
  assert.doesNotMatch(css, /@media \((max|min)-width/)
})

test('a page names its region and puts each slot in its place, in both forms', { skip }, () => {
  const options = make => ({
    title: 'Files', hint: 'Everything you made', mark: make('i', '*'), tools: [make('b', 'Search'), make('button', 'Filter')], actions: make('button', 'New'),
    bar: make('nav', 'Tabs'), barEnd: [make('button', 'Grid'), make('i', '|'), make('button', 'List')], content: [make('p', 'One'), make('p', 'Two')],
  })
  const page = ui.page(options(el))
  // A page that states its width has the same edge as every other one; without it nothing is set.
  assert.equal(page.hasAttribute('data-width'), false)
  assert.deepEqual(['fill', 'text'].map(width => ui.page({ title: 'Files', width }).getAttribute('data-width')), ['fill', 'text'])
  const sheet = readFileSync(new URL('./ui/lib/page.css', import.meta.url), 'utf8'), tokens = readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8')
  assert.ok(sheet.includes('.ui-page[data-width] { --ui-page-inset: var(--ui-page-margin) }'))
  assert.ok(sheet.includes('.ui-page[data-width=text] > * { padding-inline-end: max(var(--ui-page-inset), 100cqi - var(--ui-page-inset) - var(--ui-text-measure)) }'))
  assert.match(tokens, /--ui-text-measure: 760px;\n  --ui-page-margin: 24px;\n  --ui-page-edge: var\(--ui-page-margin\);/)
  for (const side of ['start', 'end']) assert.ok(sheet.includes('padding-block-' + side + ': var(--ui-page-inset)'))
  assert.ok(sheet.includes('margin-block-start: calc((1cap - 1lh) / 2)'))
  assert.equal(page.tagName, 'SECTION')
  assert.equal(page.getAttribute('aria-label'), 'Files')
  assert.deepEqual([...page.children].map(child => child.className), ['ui-page-head', 'ui-page-body'])
  assert.deepEqual([...page.querySelector('.ui-page-top').children].map(child => child.className), ['ui-page-mark', 'ui-page-text', 'ui-page-tools', 'ui-page-actions'])
  assert.equal(page.querySelector('h1.ui-page-title').textContent, 'Files')
  assert.equal(page.querySelector('.ui-page-hint').textContent, 'Everything you made')
  assert.deepEqual([...page.querySelector('.ui-page-bar').children].map(child => child.className), ['ui-page-bar-main', 'ui-page-bar-end'])
  assert.equal(page.querySelector('.ui-page-body').textContent, 'OneTwo')
  assert.equal(html(React.createElement(forms.Page, options((tag, text) => React.createElement(tag, { key: tag + text }, text || undefined)))), plain(page))
  // A slot that is not given draws no box, and the level and the size are the host's.
  const small = ui.page({ title: 'Task', level: 2, size: 'small' })
  assert.equal(small.querySelectorAll('.ui-page-mark, .ui-page-hint, .ui-page-tools, .ui-page-actions, .ui-page-bar').length, 0)
  assert.equal(small.querySelector('h2').textContent, 'Task')
  assert.equal(small.dataset.size, 'small')
})

test('a section has its heading, and a button that sends it away only when the host listens', { skip }, () => {
  let gone = 0
  const section = ui.pageSection({ title: 'Start with a template', quiet: true, dismissLabel: 'Dismiss the suggestions', onDismiss: () => gone++, content: el('p', 'Cards') })
  assert.equal(section.getAttribute('aria-label'), 'Start with a template')
  assert.equal(section.querySelector('h2').textContent, 'Start with a template')
  assert.ok(section.hasAttribute('data-quiet'))
  const button = section.querySelector('button')
  assert.equal(button.getAttribute('aria-label'), 'Dismiss the suggestions')
  click(button)
  assert.equal(gone, 1)
  assert.equal(section.lastChild.textContent, 'Cards')
  const plainOne = ui.pageSection({ title: 'References', level: 3 })
  assert.equal(plainOne.querySelector('button'), null)
  assert.ok(!plainOne.hasAttribute('data-quiet'))
  assert.equal(plainOne.querySelector('h3').textContent, 'References')
  assert.equal(html(React.createElement(forms.PageSection, { title: 'References', level: 3 })), plain(plainOne))
})

test('a row of files has a name that opens, facts, cells, a box that selects and buttons', { skip }, () => {
  const opened = [], selected = []
  const items = make => [
    { id: 'a', title: 'Plan', href: '#plan', meta: ['Page', '1d ago'], cells: [make('span', 'You')], quiet: make('button', 'Pin'), actions: make('button', 'More'), selectLabel: 'Select Plan' },
    { id: 'b', title: 'Archive', label: 'Archive.zip', leading: make('i', 'z'), meta: ['ZIP'], cells: ['You'], selected: true, selectLabel: 'Select Archive.zip' },
  ]
  const options = make => ({ label: 'Files', columns: [{ id: 'name' }, { id: 'owner', width: 240 }], items: items(make), onOpen: id => opened.push(id), onSelect: (id, on) => selected.push([id, on]) })
  const list = ui.itemList(options(el))
  assert.equal(list.dataset.kind, 'files')
  assert.equal(list.style.getPropertyValue('--ui-item-col-1'), '240px')
  assert.equal(list.dataset.size, undefined)
  assert.equal(ui.itemList({ ...options(el), size: 'small' }).dataset.size, 'small', 'files in a dialog are lower')
  assert.equal(list.querySelector('.ui-items-head'), null, 'columns without names draw no heading row')
  const rows = list.querySelectorAll('ul[role=list][aria-label=Files] > li')
  assert.equal(rows.length, 2)
  const [link, button] = list.querySelectorAll('.ui-item-title')
  assert.equal(link.tagName, 'A')
  assert.equal(link.getAttribute('href'), '#plan')
  assert.equal(button.tagName, 'BUTTON')
  assert.equal(button.getAttribute('aria-label'), 'Archive.zip')
  assert.equal(button.textContent, 'Archive')
  click(link); click(button)
  assert.deepEqual(opened, ['a', 'b'])
  assert.deepEqual([...rows[0].querySelectorAll('.ui-item-meta > span')].map(span => span.textContent), ['Page', '1d ago'])
  assert.equal(rows[0].querySelector('.ui-item-cell').dataset.column, 'owner')
  assert.equal(rows[0].querySelector('.ui-item-actions > .ui-item-quiet').textContent, 'Pin')
  assert.equal(rows[0].querySelector('.ui-item-actions').lastChild.textContent, 'More')
  const boxes = list.querySelectorAll('.ui-item-check > input')
  assert.deepEqual([...boxes].map(box => [box.getAttribute('aria-label'), box.checked]), [['Select Plan', false], ['Select Archive.zip', true]])
  boxes[0].checked = true
  boxes[0].dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.deepEqual(selected, [['a', true]])
  const fromReact = html(React.createElement(forms.ItemList, { ...options((tag, text) => React.createElement(tag, null, text)), onSelect: undefined }))
  assert.match(fromReact, /<a class="ui-item-title" href="#plan">Plan<\/a>[^]*aria-label="Archive\.zip"/)
  // Hidden buttons come back with the keyboard and where nothing can hover.
  assert.match(css, /\.ui-item-row:hover \.ui-item-quiet, \.ui-item-row:focus-within \.ui-item-quiet/)
  assert.match(css, /@media \(hover: none\) \{ \.ui-item-quiet, \.ui-item-check \{ opacity: 1 \} \}/)
  assert.match(css, /@media \(hover: hover\) \{ \.ui-item-row:not\(:hover\) \.ui-item-quiet:has\(\[aria-expanded=true\]\):not\(:has\(\[aria-pressed=true\]\)\) > :not\(\[aria-expanded=true\], :has\(\[aria-expanded=true\]\), \[popover\]\) \{ opacity: 0 \} \}/, 'an open menu keeps only its own button')
  // The list says that its rows can be chosen, so the kinds without free room for the box make some.
  assert.ok(list.hasAttribute('data-pick'))
  assert.ok(!ui.itemList({ label: 'Files', items: [] }).hasAttribute('data-pick'))
})

test('a table names its columns, asks the host to sort and makes the row one button', { skip }, async () => {
  const asked = [], opened = []
  const list = ui.itemList({
    label: 'Tasks', kind: 'table', whole: true, onOpen: id => opened.push(id), onSort: id => asked.push(id), sort: { id: 'task', order: 'descending' }, sortLabel: (label, order) => label + ', ' + order,
    columns: [{ id: 'task', label: 'Task', sortable: true }, { id: 'next', label: 'Next run' }],
    items: [{ id: 'a', title: 'Digest', cells: ['Monday'], current: true }, { id: 'b', title: 'Backup', cells: ['Today'] }],
  })
  const head = list.querySelector('.ui-items-head')
  assert.deepEqual([...head.children].map(cell => cell.textContent), ['Task', 'Next run'])
  // Measured, not a slip: in the scheduled view the first name of the head starts at 474 and the names of the rows at 472.
  assert.match(css, /\[data-kind=table\] > \.ui-items-head > \.ui-items-col:first-child \{ padding-inline-start: 2px \}/)
  const sorter = head.querySelector('button')
  assert.equal(sorter.getAttribute('aria-label'), 'Task, descending')
  assert.ok(sorter.querySelector('svg'), 'the sorted column shows an arrow')
  assert.equal(head.children[1].querySelector('button'), null)
  assert.equal(ui.itemList({ label: 'Tasks', columns: [{ id: 'task', label: 'Task', sortable: true }], sort: { id: 'task', order: 'ascending' }, onSort() {} }).querySelector('button').getAttribute('aria-label'), 'Task, ascending', 'the order is said without a word of the host')
  click(sorter)
  assert.deepEqual(asked, ['task'])
  const whole = list.querySelectorAll('.ui-item-whole')
  assert.deepEqual([...whole].map(button => [button.getAttribute('aria-label'), button.getAttribute('aria-current')]), [['Digest', 'true'], ['Backup', null]])
  assert.equal(list.querySelector('.ui-item-title').tagName, 'SPAN', 'the name is text inside the row button')
  click(whole[1])
  assert.deepEqual(opened, ['b'])
  // An update changes the rows in place.
  const first = list.querySelector('li')
  list.update({ items: [{ id: 'a', title: 'Digest', cells: ['Tuesday'] }] })
  await tick()
  assert.equal(list.querySelector('li'), first)
  assert.equal(first.querySelector('.ui-item-cell').textContent, 'Tuesday')
  assert.equal(list.querySelectorAll('li').length, 1)
})

test('no rule of the rows asks for what stands before a row: one that leaves costs nothing for those after it', { skip }, () => {
  const list = ui.itemList({ whole: true, label: 'Tasks', onOpen() {}, items: [{ id: 'a', title: 'Digest' }] }), plain = ui.itemList({ label: 'Tasks', onOpen() {}, items: [{ id: 'a', title: 'Digest' }] })
  assert.deepEqual([list, plain].map(node => node.querySelector('.ui-item-row').hasAttribute('data-whole')), [true, false], 'the row says that it is one button')
  const review = readFileSync(new URL('./ui/lib/review.css', import.meta.url), 'utf8')
  for (const text of [css, review]) assert.doesNotMatch(text.replace(/\/\*[^]*?\*\//g, ''), /\.ui-item(-whole)?(:[\w-]+)?\s*[+~]/)
})

test('a feed is rows over the whole width under the name of its column, each one button', { skip }, () => {
  const opened = [], list = ui.itemList({ kind: 'feed', label: 'Activity', whole: true, columns: [{ id: 'name', label: 'Monday' }], onOpen: id => opened.push(id),
    items: [{ id: 'a', title: 'Sample check', leading: doc.createElement('img'), meta: ['Done', 'What the check looked at, in two lines at most'] }] })
  assert.deepEqual([list.getAttribute('data-kind'), list.querySelector('.ui-items-head').textContent, list.querySelector('.ui-item-meta').textContent], ['feed', 'Monday', 'DoneWhat the check looked at, in two lines at most'])
  click(list.querySelector('.ui-item-whole'))
  assert.deepEqual(opened, ['a'])
  assert.match(css, /\.ui-items\[data-kind=feed\] \{ --ui-item-pad: 20px; --ui-item-row: 84px; --ui-item-lead: 44px;/)
  assert.match(css, /\.ui-items\[data-kind=feed\] \.ui-item-meta \{ display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;/)
})

test('rows that are loading are one waiting mark and no stand-in rows, pictures can be square, and files begin without a rule', { skip }, () => {
  const wait = options => ui.itemList({ label: 'Files', items: [], loading: 2, ...options }).querySelector('.ui-item-wait')
  assert.deepEqual([wait({}).style.getPropertyValue('--ui-item-wait-rows'), wait({ loading: true }).style.getPropertyValue('--ui-item-wait-rows'), wait({ items: [{ id: 'a', title: 'Notes' }] }).style.getPropertyValue('--ui-item-wait-rows')], ['2', '8', '1'])
  assert.equal(wait({}).querySelector('svg').getAttribute('width'), '32', 'the sign of an area is 32 px')
  assert.deepEqual([wait({}).children.length, wait({}).firstChild.className, wait({}).querySelectorAll('i, .ui-item-row').length], [1, 'ui-spin ui-mark', 0])
  assert.deepEqual([ui.itemList({ label: 'Images', items: [], pictures: 'square' }).getAttribute('data-pictures'), ui.itemList({ label: 'Files', items: [] }).hasAttribute('data-pictures')], ['square', false])
  assert.match(css, /\.ui-items:where\(:not\(\[data-kind\]\), \[data-kind=files\]\) \{ --ui-item-first-rule: none \}\n\.ui-page-section:has\(> \.ui-cards\) \+ \.ui-items \{ --ui-item-first-rule: block \}/)
  assert.match(css, /\.ui-item-wait \{ display: grid; place-items: center; min-block-size: calc\(var\(--ui-item-wait-rows, 1\) \* var\(--ui-item-row, 64px\)\)/)
  assert.doesNotMatch(css + readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8'), /@keyframes ui-item-wait|animation: ui-item-wait/, 'no band of light')
})

test('an outline opens rows, shows their children and a button for more', { skip }, () => {
  const toggled = [], more = [], opened = []
  const list = ui.itemList({
    label: 'Projects', kind: 'outline', toggleLabel: 'Open or close', hasActions: true, columns: [{ id: 'name', label: 'Name' }, { id: 'updated', label: 'Updated' }],
    onToggle: id => toggled.push(id), onMore: id => more.push(id), onOpen: id => opened.push(id),
    items: [
      { id: 'p', title: 'Garden', cells: ['2h'], expanded: true, more: 'Show more', children: [{ id: 'p.1', title: 'Plan the beds', cells: ['1h'], status: el('i', 's') }] },
      { id: 'q', title: 'Kitchen', cells: ['6d'], children: [{ id: 'q.1', title: 'Hidden' }], toggleLabel: 'Open Kitchen' },
    ],
  })
  assert.ok(list.querySelector('.ui-items-col-actions'))
  const rows = list.querySelectorAll('.ui-items-list > li')
  assert.ok(rows[0].hasAttribute('data-open'))
  const toggles = list.querySelectorAll('.ui-item-toggle')
  assert.deepEqual([...toggles].map(button => [button.getAttribute('aria-expanded'), button.getAttribute('aria-label')]), [['true', 'Open or close'], ['false', 'Open Kitchen']])
  click(toggles[1])
  assert.deepEqual(toggled, ['q'])
  assert.equal(rows[1].querySelector('.ui-item-kids'), null, 'a closed row draws no children')
  const kid = rows[0].querySelector('.ui-item-kids > li')
  assert.equal(kid.dataset.level, '1')
  assert.equal(kid.querySelector('button.ui-item-title').textContent, 'Plan the beds')
  assert.equal(kid.querySelector('.ui-item-status').textContent, 's')
  click(kid.querySelector('button.ui-item-title'))
  assert.deepEqual(opened, ['p.1'])
  assert.equal(rows[0].querySelector(':scope > .ui-item-row .ui-item-title').tagName, 'SPAN', 'a row that opens has its own button')
  click(rows[0].querySelector('.ui-item-more > button'))
  assert.deepEqual(more, ['p'])
})

test('rows on their way keep their place and are said once', { skip }, () => {
  const list = ui.itemList({ label: 'Files', items: [{ id: 'a', title: 'Plan' }], loading: 3, loadingLabel: 'Loading files' })
  const rows = list.querySelectorAll('li')
  assert.equal(rows.length, 2, 'the row that is there stays, with one mark under it')
  assert.equal(list.querySelectorAll('li.ui-item-wait[aria-hidden=true] > .ui-spin').length, 1)
  assert.equal(list.querySelector('ul').getAttribute('aria-busy'), 'true')
  assert.equal(list.querySelector('[role=status]').textContent, 'Loading files')
  assert.equal(ui.itemList({ label: 'Files', loading: true }).querySelectorAll('li').length, 1, 'one mark, no stand-in rows')
  assert.equal(ui.itemList({ label: 'Files' }).querySelector('[role=status]'), null)
})

test('a card grid keeps the width of its cards when the host sets the largest', { skip }, () => {
  const grid = cards.cardGrid({ label: 'Templates', min: 287, max: 287, items: [{ id: 'a', label: 'A' }], onSelect() {} })
  assert.equal(grid.style.getPropertyValue('--ui-card-min'), '287px')
  assert.equal(grid.style.getPropertyValue('--ui-card-max'), '287px')
  assert.equal(cards.cardGrid({ label: 'Templates', items: [], onSelect() {} }).getAttribute('style'), null)
})

test('an empty state can be the first page of a feature, and an avatar can have the colour of a person', { skip }, () => {
  const small = desktop.emptyState('No files', 'Add your first file.')
  assert.ok(!small.hasAttribute('data-size'))
  assert.equal(small.querySelector('svg').getAttribute('width'), '18')
  const large = desktop.emptyState('Code review', 'Connect a host to begin.', 'pullRequest', base.stack({ gap: 7 }, base.button('Connect')), { size: 'large' })
  assert.equal(large.dataset.size, 'large')
  assert.equal(large.querySelector('svg').getAttribute('width'), '32')
  assert.equal(large.querySelector('.r-stack > .r-button').textContent, 'Connect')
  assert.equal(base.avatar('Y', 20, '#ff7418').style.getPropertyValue('--ui-avatar-fill'), '#ff7418')
  assert.equal(base.avatar('Y').getAttribute('style'), null)
})

test('page: headRoom is an option, off by default', () => {
  const css = readFileSync(new URL('./ui/lib/page.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-page\[data-head-room\]:not\(\[data-size=small\]\) > \.ui-page-head \{ padding-block-start: 28px \}/)
  assert.match(css, /\.ui-page\[data-head-room\] \.ui-page-bar \{ margin-block-start: 13px \}/)
  assert.match(readFileSync(new URL('./ui/lib/page.js', import.meta.url), 'utf8'), /'data-head-room': p\.headRoom \? '' : undefined/)
})

test('page: the empty state stands in the middle; a title with nothing under it ends the group', () => {
  const css = readFileSync(new URL('./ui/lib/page.css', import.meta.url), 'utf8')
  assert.match(css, /gap: 0; padding-block: 0 12px;/)
  assert.match(css, /> \.rd-title \{ margin-block: 20px 0;/)
  assert.match(css, /> \.rd-title ~ :not\(small:empty\) \{ margin-block-start: 16px \}/)
})

test('inline tabs stay between title and commands while canvas controls float in the body', { skip }, async () => {
  const view = ui.page({ title: 'Map', tabs: 'Views', actions: 'Add', variant: 'canvas', strip: 'Ready', toolbar: 'Fit', content: el('canvas', '') })
  assert.equal(view.dataset.width, 'fill')
  assert.equal(view.querySelector('.ui-page-top').textContent, 'MapViewsAdd')
  assert.equal(view.querySelector('.ui-page-bar'), null)
  assert.equal(view.querySelector('.ui-page-body > .rd-canvas-bar').textContent, 'ReadyFit')
  assert.ok(view.querySelector('.rd-canvas-bar + canvas'))
  view.update({ variant: undefined })
  await tick()
  assert.equal(view.querySelector('.rd-canvas-bar'), null)
  view.dispose()
})
