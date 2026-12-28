// The second sidebar: a sidebar or list inside the page has the background of the page. node --test site/ui-second-sidebar.test.mjs
// Which element is one is decided by selectors, so they are matched here against the structures of real hosts. The painted
// colours are measured in the browsers by the parity tools.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom/package.json')))
const noDom = deps ? false : 'jsdom not found: set UI_DEPS to a node_modules folder with jsdom'
const css = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8')
const at = css.indexOf('/* The second sidebar:'), open = css.indexOf('{', css.indexOf('*/', at))
const selector = css.slice(css.indexOf('*/', at) + 2, open).trim()
// The block of the rule, to its closing brace at the start of a line.
const block = css.slice(open, css.indexOf('\n}', open) + 2)

// What the guess of the side leaves out. jsdom does not know ":nth-child(1 of …)", so the same question is asked here step by step;
// the browsers of the parity tools ask the rule itself.
const aside = block.match(/&:where\(:nth-last-child\(1 of :not\(([^()]+)\)\):not\(:nth-child\(1 of :not\(([^()]+)\)\)\)\),/)
const atStart = el => { const row = [...el.parentElement.children].filter(e => !e.matches(aside[1])); return row.at(-1) === el && row[0] !== el }

test('sidebar() takes place and line as options and stays as it was without them', async () => {
  globalThis.document = tinyDom().document
  const ui = await import('./ui/lib/index.js')
  const plain = ui.sidebar(ui.navRow('Projects', 'folder', true))
  assert.equal(plain.className, 'r-sidebar')
  assert.equal(plain.dataset.place, undefined)
  assert.equal(plain.dataset.line, undefined)
  assert.equal(plain.children.length, 1)
  const second = ui.sidebar({ place: 'page', line: 'block-end' }, ui.navRow('Projects', 'folder', true), null, ui.navRow('Files', 'folder'))
  assert.equal(second.dataset.place, 'page')
  assert.equal(second.dataset.line, 'block-end')
  assert.equal(second.dataset.component, 'Sidebar')
  assert.equal(second.children.length, 2)
  assert.equal(ui.sidebar({ place: 'window' }).dataset.place, 'window')
  assert.equal(ui.sidebar().children.length, 0)
  assert.equal(ui.sidebar(null, 'Text').textContent, 'Text')
})

test('the rule weighs nothing, sets the page background and one line, and keeps the tokens of the first sidebar', () => {
  assert.ok(at > 0, 'the rule is there')
  assert.equal(selector, ':where(.rx2) :where([data-place=page]:not(dialog, .ui-wizard)),\n:where(.rx2) :where(.r-window-body, .ui-page) :where(.r-sidebar:not([data-place=window], .r-window > *, :is(dialog, [popover]) *))')
  assert.match(block, /--ui-side: var\(--rx-bg\); --ui-nav-surface: var\(--rx-bg\);/)
  assert.match(block, /background: var\(--rx-bg\); border: 0 solid var\(--ui-stroke\); border-inline-end-width: 1px;/)
  assert.match(block, /&:where\(:nth-last-child\(1 of [^\n]+\n\s*&:where\(\[data-line=inline-start\]\) \{ border-inline-width: 1px 0 \}/)
  assert.match(block, /&:where\(\[data-line=block-end\]\) \{ border-width: 0; border-block-end-width: 1px \}/)
  assert.match(block, /&:where\(\[data-line=none\]\), &:where\(\.ui-pane > \*\), &:where\(\.ui-pane-panel > \*\) \{ border-width: 0 \}/)
  // No :has() in it, and no selector heavier than a row of the host.
  assert.doesNotMatch(selector + block, /:has\(/)
  // The values of the first sidebar are not touched.
  const tokens = readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8')
  assert.match(tokens, /--ui-side: light-dark\(#fbfbfb, #1e1e1e\);/)
  assert.match(css, /\.rx2 \.r-sidebar \{\n[^}]*background: var\(--ui-side\); color: var\(--ui-side-ink\)/)
  assert.match(readFileSync(new URL('./ui/lib/base.css', import.meta.url), 'utf8'), /--rx-side:light-dark\(#f5f5f5,#202020\)/)
})

test('rows are told apart: pointer, selected, quiet, more contrast and forced colours', () => {
  assert.match(block, /--ui-row-hover: light-dark\(color-mix\(in srgb, var\(--ui-ink\) 3\.5%, transparent\), color-mix\(in srgb, var\(--ui-ink\) 5%, transparent\)\);/)
  assert.match(block, /@media \(hover: hover\) \{\n\s*\.r-nav:where\(:not\(\[aria-current\], \[aria-pressed=true\], :disabled\)\):hover, \.r-nav-item\[data-beside\]:hover,\n\s*\.r-nav-item:where\(:not\(\[data-beside\]\)\):hover > \.r-nav:where\(:not\(\[aria-current\], \[aria-pressed=true\], :disabled\)\) \{ background-color: var\(--ui-row-hover\) \}/)
  assert.ok(css.includes('.rx2 .r-nav-item[data-beside]:has(> .r-nav:where(:disabled:not([aria-current], [aria-pressed=true]))):hover { background: none }'), 'a disabled row with buttons beside it takes no fill')
  // In the first sidebar the name has no value, so its rows keep no fill under the pointer.
  assert.ok(css.includes('.rx2 .r-sidebar :is(.r-nav-list, .r-nav-item:where(:not([data-beside]))) > .r-nav:not([aria-current], [aria-pressed=true], :disabled):hover { background: var(--ui-row-hover, none) }'))
  assert.equal(css.split('--ui-row-hover:').length - 1, 3, 'named in the second sidebar only: once, once for more contrast, and once without a value for a surface inside')
  assert.doesNotMatch(readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8'), /--ui-row-hover/)
  assert.match(block, /--ui-tertiary: light-dark\(var\(--ui-mark\), color-mix\(in srgb, var\(--ui-ink\) 50%, transparent\)\);/)
  assert.match(block, /\.r-nav-empty:not\(\.z\) \{ color: var\(--ui-tertiary\) \}/)
  assert.match(block, /@media \(prefers-contrast: more\) \{\n\s*--ui-tertiary: var\(--ui-secondary\); --ui-row-hover: [^;]+; --ui-row-on: [^;]+;\n\s*border-color: var\(--ui-secondary\);/)
  assert.match(block, /@media \(forced-colors: active\) \{\n[\s\S]*?\n\s*\.r-nav:is\(\[aria-current\], \[aria-pressed=true\]\):not\(\.z\.z\.z\) \{ background: Highlight; color: HighlightText; forced-color-adjust: none; --ui-tertiary: currentColor \}\n[\s\S]*\n\s*\.r-nav:where\([^{]+:hover,\n\s*\.r-nav-item:hover > \.r-nav:where\([^{]+\{ outline: 1px solid Highlight; outline-offset: -1px \}/)
  // Quiet text on the page: 62% of the ink on white, 50% on the dark page.
  const lum = c => c.map(v => v / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  const ratio = (ink, ground, share) => { const [a, b] = [ink.map((v, i) => share * v + (1 - share) * ground[i]), ground].map(lum); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
  assert.ok(ratio([0x1a, 0x1c, 0x1f], [255, 255, 255], .62) >= 4.5)
  assert.ok(ratio([255, 255, 255], [0x18, 0x18, 0x18], .5) >= 4.5)
  assert.ok(ratio([0x1a, 0x1c, 0x1f], [255, 255, 255], .5) < 4.5, 'which is why light has its own value')
})

test('the selector finds second sidebars in the structures of real hosts and leaves first ones alone', { skip: noDom }, () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const dom = new JSDOM(`<body class="rx2">
    <aside class="r-sidebar desktop-sidebar" id="app-first"><button class="r-nav"></button></aside>
    <main class="r-window-body desktop-body">
      <div class="pv-split"><aside class="r-sidebar" id="grid-sidebar"></aside><div></div></div>
      <div class="hub-split"><nav data-place="page" id="plain-nav"></nav><div></div></div>
      <div class="hub-network"><div></div><aside data-place="page" id="plain-aside"></aside></div>
      <div class="ui-pane"><aside class="r-sidebar" id="in-pane"></aside></div>
      <div class="r-window"><aside class="r-sidebar" id="nested-first"></aside><main class="r-window-body"><aside class="r-sidebar" id="nested-second"></aside></main></div>
      <aside class="r-sidebar" data-place="window" id="forced-first"></aside>
      <dialog open><aside class="r-sidebar" id="dialog-first"></aside><aside class="r-sidebar" data-place="page" id="dialog-said"></aside></dialog>
      <div popover><aside class="r-sidebar" id="popover-first"></aside></div>
      <dialog data-place="page" id="a-dialog"></dialog>
      <div class="r-dock" data-place="middle" id="dock"></div>
    </main>
    <div class="ui-page"><aside class="r-sidebar" id="in-page"></aside></div>
    <div class="r-window" id="w"><aside class="r-sidebar" id="window-first"></aside><main class="r-window-body"></main></div>
    <aside class="r-sidebar" data-place="page" id="said"></aside>
  </body>`)
  const doc = dom.window.document, is = id => doc.getElementById(id).matches(selector)
  for (const id of ['grid-sidebar', 'plain-nav', 'plain-aside', 'in-pane', 'nested-second', 'in-page', 'said', 'dialog-said']) assert.equal(is(id), true, id + ' is a second sidebar')
  for (const id of ['app-first', 'nested-first', 'forced-first', 'dialog-first', 'popover-first', 'window-first', 'a-dialog', 'dock']) assert.equal(is(id), false, id + ' is not')
  // The side of the line, by the selectors of the nested rules.
  assert.equal(atStart(doc.getElementById('plain-aside')), true, 'the last of its row: line at the start')
  assert.equal(atStart(doc.getElementById('plain-nav')), false)
  assert.equal(atStart(doc.getElementById('grid-sidebar')), false)
  assert.equal(doc.getElementById('in-pane').matches(':where([data-line=none], .ui-pane > *, .ui-pane-panel > *)'), true, 'a pane has its own line')
  dom.window.close()
})

test('the side of the line: hidden and floating neighbours, a splitter, order, row-reverse and right to left', { skip: noDom }, () => {
  assert.equal(aside[1], aside[2], 'first and last are counted among the same elements')
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const s = '<nav data-place="page"></nav>', c = '<div></div>', out = '<i hidden></i>', split = '<div class="r-splitter"></div>', dialog = '<dialog></dialog>', pop = '<div popover></div>'
  const dom = new JSDOM('<body></body>'), doc = dom.window.document
  const guess = html => { const row = doc.createElement('div'); row.innerHTML = html; return atStart(row.querySelector('nav')) ? 'start' : 'end' }
  for (const [name, html, side] of [
    ['before the content', s + c, 'end'], ['after the content', c + s, 'start'], ['alone', s, 'end'],
    ['content, sidebar, hidden', c + s + out, 'start'], ['sidebar, content, hidden', s + c + out, 'end'], ['sidebar, hidden', s + out, 'end'], ['hidden, sidebar', out + s, 'end'],
    ['content, sidebar, dialog and popover', c + s + dialog + pop, 'start'], ['sidebar, dialog', s + dialog, 'end'],
    ['content, splitter, sidebar', c + split + s, 'start'], ['content, sidebar, splitter', c + s + split, 'start'], ['sidebar, splitter, content', s + split + c, 'end'],
    ['splitter, sidebar', split + s, 'end']]) assert.equal(guess(html), side, name)
  dom.window.close()
  // A style of the host that moves the sidebar or lifts a neighbour out of the row cannot be read by a selector: data-line says the side.
  // Right to left needs no case of its own, because no side is named left or right.
  assert.doesNotMatch(block.replace(/\/\*[\s\S]*?\*\//g, ''), /border-(left|right|top|bottom)|\b(left|right)\b/)
  assert.match(block, /border-inline-width: 1px 0/)
})

test('tall rows: the rule finds a row in the list and one in an item of it, and no row of another list', { skip: noDom }, () => {
  const from = css.indexOf('.rx2 .r-nav:where(:is(.r-nav-list[data-rows=tall]'), tall = css.slice(from, css.indexOf(' {', from))
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const rows = id => `<button class="r-nav" id="${id}"></button><div class="r-nav-item"><button class="r-nav" id="${id}-item"></button></div>`
  const dom = new JSDOM(`<body class="rx2"><div class="r-nav-list" data-rows="tall">${rows('list')}</div><section class="r-nav-section" data-rows="tall"><div class="r-nav-list">${rows('section')}</div></section>
    <div class="r-nav-list">${rows('plain')}</div><section class="r-nav-section" data-rows="small"><div class="r-nav-list">${rows('small')}</div></section></body>`)
  const is = id => dom.window.document.getElementById(id).matches(tall)
  for (const id of ['list', 'section']) assert.deepEqual([is(id), is(id + '-item')], [true, true], id)
  for (const id of ['plain', 'small']) assert.deepEqual([is(id), is(id + '-item')], [false, false], id)
  dom.window.close()
})

test('types, docs and the example name the option', () => {
  const types = readFileSync(new URL('./ui/lib/index.d.ts', import.meta.url), 'utf8')
  assert.match(types, /place\?: 'page' \| 'window'/)
  assert.match(types, /line\?: 'inline-end' \| 'inline-start' \| 'block-end' \| 'block-start' \| 'none'/)
  assert.match(types, /export function sidebar\(options: SidebarOptions, \.\.\.children: Child\[\]\): HTMLElement/)
  assert.match(readFileSync(new URL('./ui/lib/README.md', import.meta.url), 'utf8'), /data-place="page"/)
  assert.match(readFileSync(new URL('./ui/views.js', import.meta.url), 'utf8'), /group\('Second sidebar'/)
})

test('the side that is said wins over the guessed one', () => {
  // The guess reads the order in the source. order and row-reverse can make it wrong, so the rules of
  // data-line stand after it, with the same weight of nothing.
  const guess = block.indexOf('&:where(:nth-last-child(1 of ')
  assert.ok(guess > 0)
  for (const side of ['inline-end', 'block-end', 'block-start', 'none']) assert.ok(block.indexOf(`&:where([data-line=${side}])`) > guess, side)
  assert.match(block, /&:where\(\[data-line=inline-end\]\) \{ border-inline-width: 0 1px \}/)
})

test('the steps of a wizard are a second sidebar in a page and the first one where the wizard is the window', { skip: noDom }, () => {
  const wizard = readFileSync(new URL('./ui/lib/wizard.css', import.meta.url), 'utf8')
  const from = wizard.indexOf(':where(.r-window-body, .ui-page) :where(.ui-wizard:not('), to = wizard.indexOf(' {', from)
  assert.ok(from > wizard.indexOf('background: var(--rx-side)'), 'after the rule it changes')
  const steps = wizard.slice(from, to)
  assert.match(wizard.slice(to, wizard.indexOf('\n}', to)), /background: var\(--rx-bg\);\n\s*@container ui-wizard \(inline-size >= 640px\) \{ border-inline-end: 1px solid var\(--ui-stroke\) \}\n\s*@container ui-wizard \(inline-size < 640px\) \{ border-block-end: 1px solid var\(--ui-stroke\) \}/)
  // The line asks the wizard by name. A host that takes the box of the wizard away (display: contents) lays the parts out itself: no wizard
  // answers, and its panel gets no line. So no line may stand outside of these two questions.
  assert.match(wizard, /\n\.ui-wizard \{[^}]*container: ui-wizard \/ inline-size;/)
  assert.doesNotMatch(wizard.slice(to, wizard.indexOf('\n}', to)).replace(/@container ui-wizard[^{]+\{[^}]*\}/g, ''), /border/)
  assert.match(readFileSync(new URL('./ui/lib/wizard.js', import.meta.url), 'utf8'), /'data-place': p\.place/)
  assert.match(readFileSync(new URL('./ui/lib/wizard.d.ts', import.meta.url), 'utf8'), /place\?: 'page' \| 'window'/)
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const w = (id, place) => `<section class="ui-wizard"${place ? ` data-place="${place}"` : ''}><ol class="ui-wizard-steps" id="${id}"></ol></section>`
  const dom = new JSDOM(`<body class="rx2">
    <aside class="r-sidebar" hidden></aside>
    <main class="r-window-body">${w('in-page')}${w('said-window', 'window')}<dialog open>${w('in-dialog')}</dialog>
      <div class="r-window"><main class="r-window-body">${w('alone-in-window')}</main></div>
      <div class="r-window"><aside class="r-sidebar"></aside><main class="r-window-body">${w('beside-sidebar')}</main></div>
    </main>
    <div class="ui-page">${w('in-ui-page')}</div>
    <div><main class="r-window-body">${w('first-start')}</main><div class="toasts"></div><script></script></div>
    <div><i></i><main class="r-window-body">${w('first-start-later')}</main></div>
    ${w('outside')}${w('outside-said', 'page')}
  </body>`)
  const is = id => dom.window.document.getElementById(id).matches(steps)
  for (const id of ['in-page', 'beside-sidebar', 'in-ui-page', 'outside-said']) assert.equal(is(id), true, id + ' has the page background')
  for (const id of ['said-window', 'in-dialog', 'alone-in-window', 'first-start', 'first-start-later', 'outside']) assert.equal(is(id), false, id + ' keeps the grey')
  // The wizard itself is no second sidebar: only its list of steps.
  assert.equal(dom.window.document.querySelector('[data-place=page]').matches(selector), false)
  dom.window.close()
})

// Every selector of a rule in the block that has this text in its body, as the browser sees it: a rule of the block means a descendant.
const rulesWith = text => [...block.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)].filter(([, , body]) => body.includes(text)).map(([, list]) => list.trim())

test('a surface that stands inside a second sidebar has the values of the first one again', { skip: noDom }, () => {
  assert.match(css, /\n:where\(\.rx2\) \{ --ui-first-side: var\(--ui-side\); --ui-first-tertiary: var\(--ui-tertiary\); --ui-first-row-on: var\(--ui-row-on\) \}\n/)
  const [surfaces, ...more] = rulesWith('--ui-side: var(--ui-first-side)')
  assert.ok(surfaces, 'the rule is there'); assert.equal(more.length, 0)
  // Every name the second sidebar sets is given back, so a name added later cannot be forgotten.
  const names = text => new Set([...text.matchAll(/(--[\w-]+):/g)].map(m => m[1]))
  const body = block.match(/--ui-side: var\(--ui-first-side\)[^}]*/)[0]
  assert.deepEqual([...names(body)].sort(), [...names(block.replace(body, ''))].sort())
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const dom = new JSDOM(`<body class="rx2"><nav data-place="page">
    <dialog id="dialog"></dialog><dialog class="ui-dialog" id="drawer"></dialog>
    <div class="r-menu" popover="auto" id="menu"></div><div class="ui-menu-root" popover="manual" id="context-menu"></div><div class="rs-card" popover id="card"></div>
    <div class="r-window" id="window"></div><aside class="r-sidebar" data-place="window" id="said"></aside>
    <div class="r-nav-list" id="list"></div><div class="rs-card" id="card-in-place"></div><nav data-place="page" id="second"></nav>
    <div popover data-place="page" id="popover-page"></div><div class="ui-tab-item" popover="manual" id="tab-copy"></div>
  </nav></body>`)
  const is = id => dom.window.document.getElementById(id).matches(surfaces)
  for (const id of ['dialog', 'drawer', 'menu', 'context-menu', 'card', 'window', 'said']) assert.equal(is(id), true, id + ' is a surface of its own')
  for (const id of ['list', 'card-in-place', 'second', 'popover-page', 'tab-copy']) assert.equal(is(id), false, id + ' belongs to the page')
  dom.window.close()
})

test('forced colours: everything in and over a selected row can be read on its fill', { skip: noDom }, async () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const dom = new JSDOM('<body class="rx2"><nav data-place="page"></nav></body>'), old = globalThis.document
  globalThis.document = dom.window.document
  try {
    const ui = await import('./ui/lib/index.js'), nav = document.querySelector('nav')
    const button = name => ui.iconButton(name, 'archive', () => {}), badge = text => { const b = document.createElement('span'); b.className = 'r-badge'; b.textContent = text; return b }
    const face = document.createElement('span'); face.className = 'r-avatar'; face.textContent = 'A'
    const wrap = document.createElement('span'); wrap.className = 'r-menu-root'; wrap.append(button('In a menu root'))
    const build = on => ui.navItem(ui.navRow('Name', face.cloneNode(true), on, () => {}, { detail: 'Second line', count: 3, mark: { tone: 'new', reason: 'New' } }),
      { status: badge('2'), actions: [button('Archive'), wrap.cloneNode(true)], toggle: button('Fold'), fold: { label: 'Rows' }, menu: { label: 'More' } })
    nav.append(build(true), build(false))
    const [on, off] = nav.children, hit = (root, one, body) => { const rules = rulesWith(body); assert.ok(rules.length, body); return rules.some(list => root.querySelector(one).matches(list)) }
    for (const [name, one, body] of [
      ['name', '.r-nav', 'background: Highlight; color: HighlightText; forced-color-adjust: none'],
      ['second line', '.r-nav-detail', 'color: inherit !important'], ['mark and count', '.r-nav-mark', 'color: inherit !important'], ['dot', '.r-nav-mark > .r-dot', 'background: currentColor'],
      ['avatar', '.r-avatar', 'background: HighlightText; color: Highlight !important'],
      ['status', '.r-nav-end', 'color: HighlightText; forced-color-adjust: none'], ['badge in the status', '.r-nav-end > .r-badge', 'background: HighlightText; color: Highlight !important'],
      ['fold over the sign', '.r-nav-toggle', 'background: ButtonFace !important'], ['button', '.r-nav-actions > .r-button', 'background: ButtonFace !important'],
      ['button in a menu root', '.r-menu-root > .r-button', 'background: ButtonFace !important'],
      ['menu button', '.r-nav-menu', 'background: ButtonFace !important'], ['fold button', '.r-nav-fold', 'background: ButtonFace !important']]) {
      assert.equal(hit(on, one, body), true, name + ' on a selected row'); assert.equal(hit(off, one, body), false, name + ' on another row')
    }
    // The root of a menu has no form of its own: filled, its corners would stand behind the round button.
    assert.equal(hit(on, '.r-menu-root', 'background: ButtonFace !important'), false)
  } finally { globalThis.document = old; dom.window.close() }
})
