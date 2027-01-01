// The small options of buttons, selects, tabs and diff lines: node --test site/ui-controls.test.mjs
// jsdom, React 19 and react-dom come from UI_DEPS or node_modules. Without them these tests are skipped with a note.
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
let w, doc, React, createRoot, ui, R, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-controls-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body class="rx2"></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  Object.assign(globalThis, { window: w, document: doc, Option: w.Option, Event: w.Event, Node: w.Node, Element: w.Element, HTMLElement: w.HTMLElement, ResizeObserver: w.ResizeObserver, getComputedStyle: w.getComputedStyle.bind(w), CSS: { supports: () => false }, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react'); createRoot = need('react-dom/client').createRoot
  ui = await import(pathToFileURL(join(temp, 'lib/index.js')).href)
  R = await import(pathToFileURL(join(temp, 'lib/react.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const pages = [{ label: 'Overview', value: 'overview' }, { label: 'Usage', value: 'usage' }]

test('react: an icon button with the arrow down is marked as in the plain library', { skip }, async () => {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host), button = (glyph, className) => React.createElement(R.Button, { key: glyph + className, glyph, className })
  await React.act(async () => root.render([button('chevronDown', 'r-only'), button('chevronDown', 'mine'), button('more', 'r-only')]))
  assert.deepEqual([...host.querySelectorAll('button')].map(el => el.dataset.arrow), ['', undefined, undefined])
  await React.act(async () => root.unmount()); host.remove()
})

test('a button keeps room for its longest words, in both forms, and says only the ones it shows', { skip }, async () => {
  const own = ui.button('Refresh', { widest: ['Refresh', 'Updating…'], glyph: 'refresh', detail: 'now' }), words = own.querySelector('.r-button-room')
  assert.deepEqual([words.textContent, words.dataset.room, own.textContent], ['Refresh', 'Refresh\nUpdating…', 'Refreshnow'])
  assert.equal(ui.button('Refresh', { widest: 'Updating…' }).firstChild.dataset.room, 'Updating…')
  assert.equal(ui.button('Refresh').querySelector('.r-button-room'), null)
  assert.equal(ui.button('Refresh', { widest: 'Updating…', only: true, glyph: 'refresh' }).querySelector('.r-button-room'), null)
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host), draw = text => React.act(async () => root.render(React.createElement(R.Button, { widest: 'Updating…' }, text)))
  await draw('Refresh')
  const button = host.firstChild
  await draw('Updating…')
  assert.deepEqual([host.firstChild === button, button.textContent, button.firstChild.dataset.room, button.hasAttribute('widest')], [true, 'Updating…', 'Updating…', false])
  await React.act(async () => root.unmount()); host.remove()
  assert.match(readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8'), /\.r-button-room::after \{ content: attr\(data-room\); block-size: 0; overflow: hidden; visibility: hidden; white-space: pre \}/)
})

test('a select that fits its value says so to the styles', { skip }, () => {
  assert.equal(ui.select('Kind', pages, 'usage', null, { fit: true }).dataset.fit, '')
  assert.equal('fit' in ui.select('Kind', pages, 'usage').dataset, false)
})

test('tabs are tied to a panel, given as an element or by its ID', { skip }, () => {
  const panel = doc.createElement('section'), tabs = ui.pageTabs('Site', pages, 'overview', null, { panel })
  const [first, second] = tabs.querySelectorAll('[role=tab]')
  assert.deepEqual([panel.getAttribute('role'), first.getAttribute('aria-controls'), panel.getAttribute('aria-labelledby')], ['tabpanel', panel.id, first.id])
  tabs.setValue('usage')
  assert.deepEqual([panel.getAttribute('aria-labelledby'), second.getAttribute('aria-selected')], [second.id, 'true'])
  const drawn = ui.pageTabs('Site', pages, 'overview', null, { panel: 'site' }), tab = drawn.querySelector('[role=tab]')
  assert.deepEqual([tab.getAttribute('aria-controls'), ui.tabPanel('site', 'overview')], ['site', { id: 'site', role: 'tabpanel', 'aria-labelledby': tab.id }])
  drawn.setValue('usage')
  // Pills are a look of the same buttons. Without the word nothing is marked.
  const pills = ui.pageTabs('Profile', pages, 'overview', null, { look: 'pills' })
  assert.deepEqual([pills.getAttribute('data-look'), tabs.hasAttribute('data-look'), pills.querySelector('button').getAttribute('aria-pressed')], ['pills', false, 'true'])
  tabs.dispose(); drawn.dispose(); pills.dispose()
})

test('react: search fields, selects and buttons stand in the bars of a dialog, a tree, a page and settings as the DOM parts do', { skip }, async t => {
  // The events of FilterSearch end with a signal, and jsdom takes only its own.
  const own = globalThis.AbortController
  globalThis.AbortController = w.AbortController
  t.after(() => { globalThis.AbortController = own })
  const { act } = React, h = React.createElement, host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host), none = () => {}
  const items = [{ label: 'One', value: '1' }], options = ['one'], sheet = file => readFileSync(join(temp, 'lib', file), 'utf8').replace(/\/\*[^]*?\*\//g, '')
  // Every selector with what it declares. A nested rule is written out with its parent.
  const rules = file => {
    const out = [], open = []
    for (const [, text, end] of sheet(file).matchAll(/([^{};]*)([{};])/g)) {
      if (end === '{') open.push(open.length && text.includes('&') ? text.trim().replaceAll('&', () => open.findLast(one => !one.startsWith('@'))) : text.trim())
      else {
        const at = open.findLast(one => !one.startsWith('@'))
        if (at && text.trim()) out.push([at, text.trim(), open.some(one => one.startsWith('@'))])
        if (end === '}') open.pop()
      }
    }
    return out
  }
  // jsdom does not take every selector (a step of an animation is none). One that a check below needs would be missed there.
  const fits = (node, at) => { try { return node.matches(at) } catch { return false } }
  const said = (node, file, word, narrow = false) => rules(file).filter(([at, text, inside]) => inside === narrow && text.startsWith(word) && fits(node, at)).map(([, text]) => text.replace(/^[^:]+: ?/, '')).at(-1)
  const kinds = {
    search: () => h(R.Search, { label: 'Find', value: '', onChange: none }),
    clear: () => h(R.Search, { label: 'Find', value: 'a', onChange: none, clearLabel: 'Clear' }),
    filter: () => h(R.FilterSearch, { label: 'Find', value: '', onCommit: none }),
  }
  const controls = field => [field(), h(R.Button, { key: 'b' }, 'Open'), h(R.Select, { key: 's', label: 'Kind', items, value: '1', onChange: none }), h(R.FilterSelect, { key: 'f', label: 'State', options, value: 'one', onChange: none })]
  const bar = field => h('div', { className: 'r-toolbar' }, ...controls(field))
  for (const [kind, field] of Object.entries(kinds)) {
    const place = name => h('div', { className: name }, field())
    await act(() => root.render(h('div', { className: 'rx2' }, h('dialog', { className: 'ui-dialog', open: true }, bar(field)), h('div', null, bar(field), h('div', { className: 'ui-tree' })), place('ui-page-tools'), h('div', { className: 'pf-content' }, place('pf-tabs')))))
    const [dialog, tree] = host.querySelectorAll('.r-toolbar'), at = name => host.querySelector(name).firstElementChild
    assert.equal(said(dialog, 'dialog.css', '--ui-bar-h'), 'max(36px, var(--ui-control))', kind)
    assert.equal(said(dialog, 'dialog.css', 'flex-wrap'), 'wrap', kind)
    assert.equal(said(dialog.firstElementChild, 'dialog.css', 'flex:'), '99 1 140px', kind)
    for (const el of [dialog.firstElementChild, ...dialog.querySelectorAll('select')]) assert.equal(said(el, 'dialog.css', 'block-size'), 'var(--ui-bar-h)', kind + ' ' + el.localName)
    assert.equal(dialog.querySelectorAll('select').length, 2)
    assert.equal(said(dialog.querySelector(':scope > .r-button'), 'dialog.css', 'min-height'), 'var(--ui-bar-h)', kind)
    for (const el of [tree.firstElementChild, ...tree.querySelectorAll('select')]) assert.equal(said(el, 'tree.css', 'height'), 'var(--ui-bar-h)', kind)
    assert.equal(said(at('.ui-page-tools'), 'page.css', 'inline-size'), '240px', kind)
    assert.equal(said(at('.pf-tabs'), 'settings.css', 'flex:'), '0 1 224px', kind)
  }
  await React.act(async () => root.unmount())
  host.remove()
})

test('react: tabs of a panel keep their state as tabs', { skip }, async () => {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  const options = pages.map(page => ({ id: page.value, label: page.label }))
  const draw = value => React.act(async () => root.render(React.createElement(React.Fragment, null,
    React.createElement(R.PageTabs, { label: 'Site', value, options, onChange() {}, panel: 'site' }), React.createElement('section', ui.tabPanel('site', value)))))
  for (const value of ['overview', 'usage']) {
    await draw(value)
    const chosen = host.querySelectorAll('[role=tab][aria-selected=true]')
    assert.deepEqual([chosen.length, chosen[0].id, host.querySelectorAll('[aria-pressed]').length], [1, host.querySelector('section').getAttribute('aria-labelledby'), 0])
  }
  await React.act(async () => root.unmount())
})

test('the styles of a text button, a fitting select and wrapped diff lines', () => {
  const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
  assert.doesNotMatch(css('ui.css').match(/\.r-button\[data-tone=text\] \{[^}]*\}/)[0], /underline/)
  assert.match(css('ui.css'), /\[data-fit\] select \{[^}]*field-sizing: content/)
  assert.match(css('diff-lines.css'), /\[data-wrap\][^{]*\{[^}]*white-space: pre-wrap/)
  assert.match(css('diff-lines.css'), /prefers-contrast: more/)
})

test('a breadcrumb step with an address is a link that reports a plain press', { skip }, () => {
  const went = [], nav = ui.breadcrumbs('Path', [{ label: 'Tools', value: 'tools', href: '#tools' }, { label: 'Popular', value: 'popular' }, { label: 'Notes', value: 'notes' }], value => went.push(value))
  const [link, plain] = nav.querySelectorAll('.r-button')
  assert.deepEqual([link.localName, link.getAttribute('href'), link.dataset.tone, plain.localName, nav.querySelector('[aria-current=page]').textContent], ['a', '#tools', 'ghost', 'button', 'Notes'])
  const press = new w.MouseEvent('click', { bubbles: true, cancelable: true })
  link.dispatchEvent(press)
  const other = new w.MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true })
  link.dispatchEvent(other)
  assert.deepEqual([went, press.defaultPrevented, other.defaultPrevented], [['tools'], true, false])
})

test('loading rows with a picture: a status that says its text, silent rows, the same markup in both forms; a popover with tools is a panel', { skip }, async () => {
  const wait = ui.skeleton('Loading notifications', 3, { picture: true })
  assert.deepEqual([wait.getAttribute('role'), wait.getAttribute('aria-label'), wait.dataset.rows, wait.children.length], ['status', 'Loading notifications', 'picture', 4])
  assert.deepEqual([wait.firstChild.className, wait.firstChild.textContent, wait.textContent], ['rd-said', 'Loading notifications', 'Loading notifications'], 'a status is announced by its text')
  for (const row of [...wait.children].slice(1)) assert.deepEqual([row.className, row.getAttribute('aria-hidden'), [...row.children].map(node => node.localName).join()], ['rd-skeleton-row', 'true', 'i,span,span'])
  const plain = ui.skeleton('Loading rows', 2)
  assert.deepEqual([plain.hasAttribute('data-rows'), plain.innerHTML], [false, '<p class="rd-said">Loading rows</p><span class=""></span><span class=""></span>'], 'without the option plain bars')
  for (const [layout, rows, cells] of [['cards', 3, 3], ['tiles', 5, 5], ['grid', 7, 364]]) {
    const blocks = ui.skeleton('Loading figures', rows, { layout })
    assert.deepEqual([blocks.dataset.rows, blocks.children.length - 1, blocks.querySelectorAll('i[aria-hidden=true]').length], [layout, cells, cells], layout + ': silent blocks')
    const said = (await import('node:module')).createRequire(join(temp, 'package.json'))('react-dom/server').renderToStaticMarkup(React.createElement(R.SkeletonText, { label: 'Loading figures', lines: rows, layout }))
    assert.equal(Object.assign(doc.createElement('div'), { innerHTML: said }).firstChild.innerHTML, blocks.innerHTML.replaceAll(' class=""', ''), layout + ': the React form draws the same')
  }
  assert.throws(() => ui.skeleton('Loading', 3, { layout: 'rows' }), RangeError)
  {
    const server = (await import('node:module')).createRequire(join(temp, 'package.json'))('react-dom/server')
    const both = ui.skeleton('Loading figures', 2, { picture: true, layout: 'cards' })
    const said = server.renderToStaticMarkup(React.createElement(R.SkeletonText, { label: 'Loading figures', lines: 2, picture: true, layout: 'cards' }))
    const drawn = Object.assign(doc.createElement('div'), { innerHTML: said }).firstChild
    assert.deepEqual([drawn.dataset.rows, drawn.innerHTML], [both.dataset.rows, both.innerHTML.replaceAll(' class=""', '')], 'a layout wins over the picture rows in both forms')
    assert.throws(() => server.renderToStaticMarkup(React.createElement(R.SkeletonText, { layout: 'rows' })), RangeError)
  }
  assert.match(readFileSync(new URL('./ui/lib/desktop.css', import.meta.url), 'utf8'), /\.rd-skeleton\[data-rows=tiles\] \{ grid-auto-columns: minmax\(0, 56px\)/, 'tiles shrink in a narrow place')
  const reactPlain = Object.assign(doc.createElement('div'), { innerHTML: (await import('node:module')).createRequire(join(temp, 'package.json'))('react-dom/server').renderToStaticMarkup(React.createElement(R.SkeletonText, { label: 'Loading rows', lines: 2 })) }).firstChild
  assert.deepEqual([reactPlain.textContent, reactPlain.firstChild.className, reactPlain.querySelectorAll('span').length], ['Loading rows', 'rd-said', 2], 'the React form says it too')
  const { renderToStaticMarkup } = (await import('node:module')).createRequire(join(temp, 'package.json'))('react-dom/server')
  const html = renderToStaticMarkup(React.createElement(R.SkeletonText, { label: 'Loading notifications', lines: 3, picture: true }))
  const drawn = Object.assign(doc.createElement('div'), { innerHTML: html }).firstChild
  assert.deepEqual([drawn.innerHTML, drawn.getAttribute('role'), drawn.getAttribute('aria-label'), drawn.dataset.rows], [wait.innerHTML.replaceAll(' class=""', ''), 'status', 'Loading notifications', 'picture'])
  const more = await import(pathToFileURL(join(temp, 'lib/components.js')).href)
  const tool = ui.iconButton('Mark all as read', 'circleCheck'), root = more.popover(ui.iconButton('Notifications', 'bell'), 'Notifications', wait, { tools: [tool], width: 384 }), panel = root.lastChild
  assert.deepEqual([panel.dataset.panel, panel.style.width, panel.querySelector('.rs-header > strong').textContent, panel.querySelector('.rs-tools').firstChild === tool, panel.querySelectorAll('.rs-header button').length], ['', '384px', 'Notifications', true, 1], 'the tools stand in the head, and there is no close button')
  const usual = more.popover(ui.iconButton('Details', 'info'), 'Details', 'Text').lastChild
  assert.deepEqual([usual.hasAttribute('data-panel'), usual.querySelectorAll('.rs-header button').length], [false, 1])
  const sheet = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
  assert.match(sheet('desktop.css'), /\.rd-skeleton\[data-rows=picture\] \{ gap: 28px; padding: 18px 12px 12px \}/)
  assert.doesNotMatch(sheet('desktop.css').match(/\.rd-skeleton[^\n]*\n/g).join(''), /animation|transition/, 'nothing moves')
  const surfaces = sheet('surfaces.css')
  assert.match(surfaces, /\.rs-card\[data-panel\] > \.rs-header \{ box-sizing: border-box; min-height: 43px; margin: 0; padding: 0 15px 1px; \}\n\.rx2 \.rs-card\[data-panel\] > \.rd-skeleton\[data-rows=picture\] \{ padding: 18px 11px 11px; \}/, 'the edge of the card is given back')
  assert.match(surfaces, /\.rs-card\[data-panel\] > \.rs-header > strong \{[^}]*font: 430 13px\/calc\(10 \/ 7\)/, 'the measured type of the title')
  const quiet = surfaces.match(/([^\n]*\.rs-tools > [^\n]*) \{ color: var\(--ui-tertiary\); \}/)[1].replaceAll('.rx2 ', '')
  const filter = ui.menu(ui.iconButton('Filter', 'sliders'), [{ label: 'Unread', value: 'unread' }]), bare = ui.iconButton('Mark all as read', 'circleCheck')
  const kit = more.popover(ui.iconButton('News', 'bell'), 'News', 'Text', { tools: [filter, bare] }).lastChild
  assert.deepEqual([filter.firstChild.matches(quiet), bare.matches(quiet), [...kit.querySelectorAll('.r-menu .r-button')].some(row => row.matches(quiet))], [true, true, false], 'the tools are quiet, also one that opens a menu, and its rows are not')
  const headless = more.popover(ui.iconButton('News', 'bell'), 'News', 'Text', { tools: [ui.iconButton('Refresh', 'refresh')], header: false }).lastChild
  assert.deepEqual([headless.dataset.panel, 'plain' in headless.dataset, headless.querySelectorAll('.rs-tools button').length], ['', false, 1], 'tools win over header: false')
  assert.match(sheet('desktop.css'), /^:where\(\.rx2 \.rd-skeleton\) \{ position: relative \}$/m, 'the text stays inside its rows and never makes a scrolling box longer, and a class of the host can still place the skeleton')
  assert.match(sheet('desktop.css'), /\.rd-said \{ position: absolute; inline-size: 1px[^}]*clip-path: inset\(50%\)/, 'the text is not seen')
  assert.match(sheet('desktop.css'), /forced-colors: active\) \{ \.rx2 \.rd-skeleton span, \.rx2 \.rd-skeleton-row > i \{ background: GrayText/, 'the rows are seen in forced colours')
  assert.doesNotMatch(surfaces.match(/\.rs-card\[data-panel\] \{[^}]*\}/)[0], /overflow/, 'a panel with more than fits scrolls, also when it fills the side')
  assert.match(sheet('surfaces.css'), /\.rs-card:is\(\[data-fill\], \[data-panel\]\) > :not\(\.rs-header\) \{ border-block-start: 1px solid var\(--rs-rule, var\(--ui-hairline\)\); \}/, 'one line for a panel and a filling popover')
  // Tools and fill together: a panel that fills, with the line under its head too.
  const both = more.popover(ui.iconButton('Facts', 'info'), 'Facts', 'Text', { tools: [ui.iconButton('Refresh', 'refresh')], fill: true }).lastChild
  assert.deepEqual([both.dataset.panel, both.dataset.fill, both.querySelectorAll('.rs-header button').length], ['', '', 1])
  assert.match(sheet('surfaces.css'), /\.rs-card\[data-fill\]:not\(\[data-panel\]\) > \.rs-header \+ \* \{ border-block-start: 0; \}/)
})

test('Escape closes one popup at a time: a menu, a list or a popover in a popover first, then the popover', { skip }, async () => {
  // As much of the popover platform as this needs. Undone at the end: the other tests run without it.
  const proto = w.HTMLElement.prototype, matches = w.Element.prototype.matches, open = new Set
  const fire = (el, newState) => el.dispatchEvent(Object.assign(new w.Event('beforetoggle'), { newState }))
  Object.defineProperty(proto, 'popover', { configurable: true, get() { return this.getAttribute('popover') }, set(value) { this.setAttribute('popover', value) } })
  proto.showPopover = function () { fire(this, 'open'); open.add(this) }
  proto.hidePopover = function () { fire(this, 'closed'); open.delete(this) }
  proto.scrollIntoView = function () {}
  w.Element.prototype.matches = function (query) { return query === ':popover-open' ? open.has(this) : matches.call(this, query) }
  const { AbortController } = globalThis
  Object.assign(globalThis, { AbortController: w.AbortController, innerWidth: 1000, innerHeight: 800 })
  const { popover, drawer, tooltip } = await import(pathToFileURL(join(temp, 'lib/components.js')).href), host = doc.body.appendChild(doc.createElement('div'))
  let reached = 0
  host.addEventListener('keydown', () => reached++)
  const escape = more => { const event = new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...more }); doc.activeElement.dispatchEvent(event); return event.defaultPrevented }
  try {
    for (const stay of [false, true]) {
      const filter = ui.iconButton('Filter', 'sliders'), menu = ui.menu(filter, [{ label: 'Unread', value: 'unread' }]), kind = ui.select('Kind', pages, 'usage')
      const more = ui.iconButton('More', 'more'), own = Object.assign(doc.createElement('div'), { popover: 'auto', innerHTML: '<button>One</button>' })
      more.popoverTargetElement = own
      const details = ui.iconButton('Details', 'info'), nested = popover(details, 'Details', 'Text'), bell = ui.iconButton('Notifications', 'bell')
      const content = doc.createElement('div'); content.append(kind, more, own, nested)
      const root = popover(bell, 'Notifications', content, { tools: [menu], stay }), panel = root.lastChild
      host.replaceChildren(root)
      bell.click()
      const state = () => [open.size, open.has(panel)]
      filter.click()
      assert.deepEqual([state(), doc.activeElement.textContent], [[2, true], 'Unread'])
      assert.ok(escape())
      assert.deepEqual([state(), doc.activeElement === filter], [[1, true], true], 'only the menu closes, and its button has the focus')
      // The focus may be on the button of an open menu.
      filter.click(); filter.focus()
      escape()
      assert.deepEqual([state(), doc.activeElement === filter], [[1, true], true], 'also from its button')
      const input = kind.querySelector('select')
      input.click()
      assert.equal(open.size, 2)
      escape()
      assert.deepEqual([state(), doc.activeElement === input], [[1, true], true], 'only the list of the select closes')
      details.click()
      assert.equal(open.size, 2)
      escape()
      assert.deepEqual([state(), doc.activeElement === details], [[1, true], true], 'only the inner popover closes')
      own.showPopover(); own.firstChild.focus()
      escape()
      assert.deepEqual([state(), doc.activeElement === more], [[1, true], true], 'a popover of the host too')
      // An open tooltip is no popup of its own to close: it does not keep the panel open.
      const tip = panel.appendChild(Object.assign(doc.createElement('div'), { popover: 'manual' })); tip.showPopover()
      escape({ isComposing: true })
      assert.ok(open.has(panel), 'Escape of an input method is not for the panel')
      assert.equal(reached, stay ? 2 : 1)
      escape()
      assert.deepEqual([open.has(panel), doc.activeElement === bell], [false, true], 'the next press closes the panel')
      tip.hidePopover()
    }
    // A dialog in a popover closes itself: the popover leaves the key to it and to the platform.
    const bell = ui.iconButton('Notifications', 'bell'), sheet = drawer(ui.iconButton('Open', 'menu'), 'Drawer', 'Text'), panel = popover(bell, 'Notifications', sheet).lastChild
    host.replaceChildren(panel.parentNode)
    bell.click()
    sheet.lastChild.setAttribute('open', '')
    sheet.lastChild.querySelector('button').focus()
    assert.deepEqual([escape(), open.has(panel), reached], [false, true, 3], 'the popover stays, and the platform gets the key')
    panel.hidePopover()
    // The platform would close the popover around a tooltip with the same press.
    const target = ui.iconButton('Save', 'check'), hint = tooltip(target, 'Saves the note').lastChild
    host.replaceChildren(hint.parentNode)
    target.focus()
    assert.ok(open.has(hint))
    assert.deepEqual([escape(), open.has(hint), reached], [true, false, 3], 'the tooltip keeps the key to itself')
    // Without a row to go to the focus stays on the button.
    const idle = ui.iconButton('Sort', 'sliders')
    host.replaceChildren(ui.menu(idle, [{ label: 'Name', value: 'name', disabled: true }]))
    idle.focus(); idle.click()
    assert.deepEqual([open.size, doc.activeElement === idle], [1, true])
    assert.deepEqual([escape(), open.size, reached], [true, 0, 3], 'a menu of disabled rows closes alone')
    escape()
    assert.equal(reached, 4, 'and the button of a closed menu lets the key through')
    // A menu that stands in something else than a popover, for example in a dialog.
    const alone = ui.iconButton('Sort', 'sliders')
    host.replaceChildren(ui.menu(alone, [{ label: 'Name', value: 'name' }]))
    alone.click()
    assert.ok(escape())
    assert.deepEqual([open.size, doc.activeElement === alone], [0, true])
    assert.equal(reached, 4, 'a press that closed something goes no further, for example to a dialog around it')
  } finally {
    globalThis.AbortController = AbortController
    delete globalThis.innerWidth; delete globalThis.innerHeight
    w.Element.prototype.matches = matches
    for (const name of ['popover', 'showPopover', 'hidePopover', 'scrollIntoView']) delete proto[name]
    host.remove()
  }
})

test('a dialog in a popover is seen where the engine closes the popover for it, and the popover is back afterwards', { skip }, async () => {
  // As WebKit 17.4 does it: showModal() closes every auto popover without an event, before the focus goes into the dialog. Then an engine that says so.
  let silent = true
  const proto = w.HTMLElement.prototype, dialogs = w.HTMLDialogElement.prototype, matches = w.Element.prototype.matches, open = new Set, modal = new Set
  const fire = (el, newState) => { el.dispatchEvent(Object.assign(new w.Event('beforetoggle'), { newState })); queueMicrotask(() => el.dispatchEvent(Object.assign(new w.Event('toggle'), { newState }))) }
  const names = ['showModal', 'close'], kept = names.map(name => Object.getOwnPropertyDescriptor(dialogs, name)), { AbortController } = globalThis
  Object.assign(globalThis, { AbortController: w.AbortController, innerWidth: 1000, innerHeight: 800 })
  Object.defineProperty(proto, 'popover', { configurable: true, get() { return this.getAttribute('popover') }, set(value) { this.setAttribute('popover', value) } })
  proto.showPopover = function () { if (!this.isConnected) throw new Error('Element is not connected'); for (const el of [...open]) if (!el.contains(this)) el.hidePopover(); fire(this, 'open'); open.add(this) }
  proto.hidePopover = function () { if (open.has(this)) { fire(this, 'closed'); open.delete(this) } }
  const seen = el => !el.closest('[popover]') || [...doc.querySelectorAll('[popover]')].filter(p => p.contains(el)).every(p => open.has(p) || 'held' in p.dataset || [...modal].some(d => p.contains(d)))
  dialogs.showModal = function () { this.before = doc.activeElement; this.setAttribute('open', ''); modal.add(this); for (const el of [...open].reverse()) silent ? open.delete(el) : el.hidePopover(); (this.querySelector('button') ?? this).focus() }
  dialogs.close = function () { if (!modal.delete(this)) return; this.removeAttribute('open'); if (this.before && seen(this.before)) this.before.focus(); else doc.activeElement.blur() }
  w.Element.prototype.matches = function (query) { return query === ':popover-open' ? open.has(this) : query === ':modal' ? modal.has(this) : matches.call(this, query) }
  const { popover, drawer } = await import(pathToFileURL(join(temp, 'lib/components.js')).href), host = doc.body.appendChild(doc.createElement('div')), rest = () => new Promise(done => setTimeout(done))
  try {
    for (silent of [true, false]) {
      // A drawer in a popover in a popover.
      const more = ui.iconButton('Open', 'menu'), sheet = drawer(more, 'Drawer', 'Text'), dialog = sheet.lastChild, facts = ui.iconButton('Facts', 'info'), bell = ui.iconButton('Notifications', 'bell')
      const inner = popover(facts, 'Facts', sheet), outer = popover(bell, 'Notifications', inner), panels = [outer.lastChild, inner.lastChild]
      host.replaceChildren(outer)
      const state = () => [panels.map(p => open.has(p)), panels.map(p => 'held' in p.dataset), seen(dialog)]
      const enter = async () => { panels.forEach(p => p.hidePopover()); await rest(); bell.click(); facts.click(); await rest(); more.focus(); more.click(); await rest() }
      await enter()
      assert.deepEqual([state(), dialog.contains(doc.activeElement)], [[[false, false], [true, true], true], true], 'the engine closed both, and both stay drawn')
      dialog.close(); await rest()
      assert.deepEqual([state(), doc.activeElement === more], [[[true, true], [false, false], true], true], 'both are open again, with the focus on the button of the dialog')
      assert.equal(bell.getAttribute('aria-expanded'), 'true')
      // Closed and opened again in one step, as a dialog does to stand on top.
      await enter(); dialog.close(); dialog.showModal(); await rest()
      assert.deepEqual(state(), [[false, false], [true, true], true])
      // The host takes the dialog away.
      modal.delete(dialog); dialog.remove(); await rest()
      assert.deepEqual(state().slice(0, 2), [[true, true], [false, false]], 'nothing stays drawn without its dialog')
      sheet.append(dialog); dialog.removeAttribute('open')
      // A dialog elsewhere follows this one: the popover stays closed under it.
      const next = host.appendChild(doc.createElement('dialog'))
      await enter(); dialog.close(); next.showModal(); await rest()
      assert.deepEqual(state().slice(0, 2), [[false, false], [false, false]])
      assert.equal(bell.getAttribute('aria-expanded'), 'false')
      next.close()
      // The host closes a popover without a dialog, or with one that is not modal.
      bell.click(); await rest(); dialog.setAttribute('open', ''); panels[0].hidePopover(); await rest()
      assert.deepEqual(state().slice(0, 2), [[false, false], [false, false]], 'other closing is as before')
      // One popover alone, as an inner one would clean up for the outer. The host does the next thing before the page has heard of the closed dialog.
      const last = ui.iconButton('Open', 'menu'), single = drawer(last, 'Drawer', 'Text'), box = single.lastChild, button = ui.iconButton('Alone', 'info'), root = popover(button, 'Alone', single), card = root.lastChild
      host.replaceChildren(root)
      const now = () => [open.has(card), 'held' in card.dataset, button.getAttribute('aria-expanded')]
      const begin = async () => { button.click(); await rest(); last.focus(); last.click(); await rest(); assert.deepEqual(now(), [false, true, 'true']) }
      await begin(); box.close(); card.showPopover(); await rest()
      assert.deepEqual(now(), [true, false, 'true'], 'shown by the host, it is an ordinary open popover')
      card.hidePopover(); await rest()
      assert.deepEqual(now(), [false, false, 'false'])
      await begin(); box.close(); card.showPopover(); card.hidePopover(); await rest()
      assert.deepEqual(now(), [false, false, 'false'], 'closed by the host in the same step, it is not drawn')
      // Taken out of the page while its dialog closes, and put back.
      await begin(); root.remove(); box.close(); await rest(); host.append(root); await rest()
      assert.deepEqual(now(), [false, false, 'false'], 'outside the page nothing is shown and nothing stays drawn')
      button.click(); await rest()
      assert.deepEqual(now(), [true, false, 'true'])
      card.hidePopover(); await rest()
    }
    assert.match(readFileSync(new URL('./ui/lib/surfaces.css', import.meta.url), 'utf8'), /\.rs-card:has\(dialog:modal\) \{ display: block; \}\n\.rs-card\[data-held\] \{ display: block; \}/)
  } finally {
    w.Element.prototype.matches = matches
    globalThis.AbortController = AbortController
    delete globalThis.innerWidth; delete globalThis.innerHeight
    for (const name of ['popover', 'showPopover', 'hidePopover']) delete proto[name]
    names.forEach((name, i) => { if (kept[i]) Object.defineProperty(dialogs, name, kept[i]); else delete dialogs[name] })
    host.remove()
  }
})

test('page tabs keep nothing outside their box: no scroll sideways behind the select, and the focus ring stands inside', () => {
  const css = ['desktop', 'dialog'].map(name => readFileSync(new URL('./ui/lib/' + name + '.css', import.meta.url), 'utf8')).join('\n').replace(/\/\*[^]*?\*\//g, '')
  assert.match(css, /\.rx2 \.rd-page-tabs \{[^}]*overflow: clip;/)
  assert.doesNotMatch(css, /overflow-clip-margin/, 'what a margin keeps of the hidden row is added to the scroll of the page')
  assert.match(css, /^\.rx2 \.rd-page-tabs \.r-button:focus-visible, \.rx2 \.rd-page-tabs \.r-field:focus-visible \{ outline-offset: -2px \}/m, 'in every engine, and over the rules of the field and of a dialog')
})

test('a button is a box where its place makes it a pill, in both forms', { skip }, async () => {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  await React.act(async () => root.render(React.createElement(R.Button, { shape: 'box' }, 'Try')))
  assert.deepEqual([host.firstChild.dataset.shape, host.firstChild.hasAttribute('shape')], ['box', false])
  await React.act(async () => root.render(React.createElement(R.Button, { shape: 'pill' }, 'Try')))
  assert.equal(host.firstChild.dataset.shape, undefined)
  await React.act(async () => root.unmount())
  host.remove()
  assert.deepEqual([ui.button('Try', { shape: 'box' }), ui.button('Try', { shape: 'pill' }), ui.button('Try')].map(b => b.dataset.shape), ['box', undefined, undefined])
})

test('a heading that folds a part of a page has its focus ring around its words, and the whole line opens it', { skip }, () => {
  const css = readFileSync(new URL('./ui/lib/preferences.css', import.meta.url), 'utf8'), part = ui.disclosure('More', 'Rows'), name = part.querySelector('summary > .r-details-name')
  assert.deepEqual([part.querySelector('summary').children.length, name.textContent, name.lastChild.localName], [1, 'More', 'svg'])
  assert.match(css, /summary:has\(> \.r-details-name\):focus-visible \{ outline: 0 \}/)
  assert.match(css, /summary:focus-visible > \.r-details-name \{ outline: 2px solid var\(--rx-link\) \}/)
})

test('one bar, one height: a page line or its actions with a field is a 28 bar, and a select in the tools of a composer has the button height', () => {
  const ui = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8')
  const rows = ['line', 'actions', 'head-actions'].map(row => `.rx2 .rd-${row}:has(:is(.r-search, .r-field:not(textarea)):not([popover] *, dialog *)):where(:not(.rd-data > .rd-line > *, .r-controls *, .r-toolbar *))`)
  assert.ok(ui.includes(rows.join(',\n') + ' { --ui-bar-control: 28px }'), 'the rows are small bars')
  const block = ui.slice(ui.indexOf('.rx2 .r-controls:not(.z.z),'))
  const head = block.slice(0, block.indexOf('{'))
  for (const row of rows) assert.ok(head.includes(row + ','), 'and they take the one height of a bar')
  assert.match(block, /--ui-bar-h: max\(var\(--ui-bar-control, 32px\), var\(--ui-control\)\);/)
  assert.match(block, /& \.r-field:not\(textarea, \[popover\] \*, dialog \*, \.rk-joined \*\) \{\s*box-sizing: border-box; height: var\(--ui-bar-h\); min-height: 0;/)
  assert.ok(ui.includes('.rx2 .r-tools .r-field:not(textarea) { height: var(--ui-control) }'))
})

test('counts and unavailable destinations survive folding in both forms', { skip }, async () => {
  const items = [{ label: 'New', value: 'a', count: 0 }, { label: 'Team', value: 'b', disabled: true, reason: 'Join first' }, { label: 'All', value: 'c', count: 12 }]
  const changes = [], onChange = v => changes.push(v)
  const tabs = doc.body.appendChild(ui.pageTabs('Filter', items, 'a', onChange))
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  await React.act(() => root.render(React.createElement(R.PageTabs, { label: 'Filter', value: 'a', options: items.map(i => ({ ...i, id: i.value })), onChange })))
  for (const control of [tabs, host]) {
    const [first, locked] = control.querySelectorAll('button')
    assert.equal(first.querySelector('.rd-tab-count').textContent, '0')
    assert.equal(first.getAttribute('aria-label'), 'New (0)')
    assert.ok(locked.disabled)
    assert.equal(locked.getAttribute('aria-description'), 'Join first')
    const options = control.querySelector('select').options
    assert.equal(control.querySelector('select').getAttribute('aria-description'), 'Team: Join first')
    assert.ok(options[1].disabled)
    assert.equal(options[1].label, 'Team — Join first')
    assert.equal(options[2].label, 'All (12)')
    locked.click()
    first.focus()
    await React.act(() => { first.dispatchEvent(new w.KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' })) })
    assert.equal(doc.activeElement.getAttribute('aria-label'), 'All (12)')
  }
  assert.deepEqual(changes, ['c', 'c'])
  tabs.dispose()
  tabs.remove()
  await React.act(() => root.unmount())
  host.remove()
})

test('PageHeader owns one header and a separate canvas body', { skip }, async () => {
  const root = createRoot(doc.body.appendChild(doc.createElement('div')))
  await React.act(() => root.render(React.createElement(R.PageHeader, {
    title: 'Map', tabs: 'Views', actions: 'Add', variant: 'canvas', strip: 'Ready', toolbar: 'Fit'
  }, React.createElement('canvas'))))
  assert.equal(doc.querySelector('.rd-page-frame > header').textContent, 'MapViewsAdd')
  assert.ok(doc.querySelector('.rd-page-body > .rd-canvas-bar + canvas'))
  await React.act(() => root.unmount())
})

test('an unavailable active page leaves a keyboard route to the other pages', { skip }, async () => {
  const items = [{ label: 'Drafts', value: 'd', disabled: true, reason: 'Offline' }, ...pages]
  const tabs = doc.body.appendChild(ui.pageTabs('Views', items, 'd'))
  const box = doc.body.appendChild(doc.createElement('div')), root = createRoot(box)
  await React.act(() => root.render(React.createElement(R.PageTabs, {
    label: 'Views', value: 'd', options: items.map(i => ({ ...i, id: i.value })), onChange() {},
  })))
  for (const host of [tabs, box]) {
    const stops = () => [...host.querySelectorAll('button[tabindex="0"]')].map(el => el.textContent)
    assert.deepEqual(stops(), ['Overview'])
    const button = host.querySelector('button[tabindex="0"]')
    button.focus()
    await React.act(() => { button.dispatchEvent(new w.KeyboardEvent('keydown', { bubbles: true, key: 'End' })) })
    assert.deepEqual(stops(), ['Usage'])
  }
  tabs.dispose()
  tabs.remove()
  await React.act(() => root.unmount())
  box.remove()
})
