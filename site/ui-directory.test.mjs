// Directory page, head, section, list and example prompts, without a browser:
// node --test site/ui-directory.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, then node_modules next to this file, then the
// dashboard of the Tauri worktree. Without them only the tests that need no document run. Layout, both engines
// and colours are measured against the reference in a browser.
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
const source = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

let D, R, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-directory-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), MutationObserver: w.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  D = await import(pathToFileURL(join(temp, 'lib/directory.js')).href)
  R = await import(pathToFileURL(join(temp, 'lib/react-directory.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const made = []
const put = view => { made.push(view); return doc.querySelector('main').appendChild(view) }
const h = (...args) => React.createElement(...args)
if (deps) test.afterEach(async () => {
  for (const view of made.splice(0)) await view.dispose()
  doc.querySelector('main').replaceChildren()
})
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }))
// The same tree from both forms: tags, attributes and text.
function shape(node) {
  if (node.nodeType === 3) return node.data
  const attrs = {}
  for (const { name, value } of node.attributes) attrs[name] = name === 'style' ? value.replace(/\s+/g, '').replace(/;$/, '') : value
  return [node.localName, Object.fromEntries(Object.entries(attrs).sort()), ...[...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)]
}
const items = [
  { id: 'notes', label: 'Notes', hint: 'Write and find notes', href: '#notes' },
  { id: 'calendar', label: 'Calendar', hint: 'Plan the week', name: 'Calendar, connected' },
  { id: 'plain', label: 'Plain', hint: 'Cannot be opened' },
]

test('package: the entry, its style sheet, its types and its React form', () => {
  const pkg = JSON.parse(source('package.json'))
  assert.deepEqual(pkg.exports['./directory'], { types: './directory.d.ts', default: './directory.js' })
  assert.equal(pkg.exports['./directory.css'], './directory.css')
  assert.deepEqual(pkg.exports['./react-directory'], { types: './react-directory.d.ts', default: './react-directory.js' })
  for (const file of ['directory.js', 'directory.d.ts', 'directory.css', 'react-directory.js', 'react-directory.d.ts']) assert.ok(existsSync(new URL('./ui/lib/' + file, import.meta.url)), file)
  assert.match(source('README.md'), /`@remixxx\/ui\/directory` \| `directoryPage`, `directoryHead`, `directorySection`, `directoryList` and `directoryPrompts`/)
})

test('sources: factories are pure, nothing runs on import, and the styles work without the newest CSS', () => {
  for (const name of ['directory.js', 'react-directory.js']) {
    for (const line of source(name).match(/^export const \w+ = .*\b(dom|react)\(.*$/gm)) assert.match(line, /\/\* @__PURE__ \*\//, line)
  }
  assert.doesNotMatch(source('directory.js'), /document\.|window\./)
  const css = source('directory.css')
  // WebKit 17.4 has no anchor positioning, text-box or field-sizing. text-wrap: pretty is ignored there and the text still wraps.
  assert.doesNotMatch(css, /anchor-name|position-anchor|text-box|field-sizing/)
  assert.match(css, /@container ui-dir \(max-width: 640px\) \{\s*\.ui-dir-list \{ grid-template-columns: minmax\(0, 1fr\) \}/, 'one column on a narrow page')
  for (const way of ['prefers-contrast: more', 'forced-colors: active']) assert.ok(css.includes(`@media (${way}) { .ui-dir-page[data-width=narrow]::before { content: none } }`), way)
  assert.match(css, /\.ui-dir-page\[data-width=narrow\] \{ scroll-padding-block-start: 40px \}/, 'the focus stops clear of the fade')
  assert.match(css, /\.ui-dir-open:focus-visible, \.ui-dir-press:focus-visible, \.ui-dir-prompt:focus-visible \{ outline: 2px solid/, 'a focus ring on everything that can be pressed')
  assert.doesNotMatch(css, /transition|animation/, 'nothing moves')
  // The one shared rule for the position of 14 px text names the entry name.
  assert.match(source('ui.css'), /text-box: trim-both cap alphabetic/)
  assert.match(source('ui.css'), /\.ui-dir-item \.ui-dir-name:not\([.z]+\):where\(:not\(:empty, \.r-nav-section\[data-rows=small\] \*\)\)/)
})

test('list: an entry is a link, a button or plain text, and its control keeps its own name', { skip }, () => {
  const chosen = [], added = []
  const add = doc.createElement('button')
  add.setAttribute('aria-label', 'Add Notes')
  add.addEventListener('click', () => added.push('notes'))
  const list = put(D.directoryList({ label: 'Tools', onSelect: id => chosen.push(id), items: [{ ...items[0], control: add }, items[1], { ...items[2], onPress: undefined }] }))
  assert.deepEqual([list.localName, list.getAttribute('role'), list.getAttribute('aria-label')], ['ul', 'list', 'Tools'])
  const [notes, calendar, plain] = list.querySelectorAll('.ui-dir-press')
  assert.deepEqual([notes.localName, notes.getAttribute('href'), notes.tabIndex], ['a', '#notes', 0])
  assert.deepEqual([calendar.localName, calendar.type, calendar.getAttribute('aria-label')], ['button', 'button', 'Calendar, connected'])
  // onSelect of the list makes an entry without its own action a button too.
  assert.equal(plain.localName, 'button')
  press(calendar); press(plain)
  assert.deepEqual(chosen, ['calendar', 'plain'])
  // The control is beside the link, never inside it: a button inside a link is not valid and could not be reached.
  assert.equal(add.closest('.ui-dir-press'), null)
  assert.equal(add.closest('.ui-dir-item'), notes.parentNode)
  press(add)
  assert.deepEqual([added, chosen.length], [['notes'], 2])
  assert.deepEqual([...list.querySelectorAll('.ui-dir-name')].map(node => node.textContent), ['Notes', 'Calendar', 'Plain'])
  assert.equal(list.querySelector('.ui-dir-hint').textContent, 'Write and find notes')
})

test('list: without any action an entry is text, a picture is decoration, and options become attributes', { skip }, async () => {
  const picture = doc.createElement('img')
  const list = put(D.directoryList({ label: 'Parts', columns: 1, size: 'small', items: [{ id: 'a', label: 'A', picture }, { id: 'b', label: 'B', onPress() {}, disabled: true }] }))
  assert.deepEqual([list.dataset.columns, list.dataset.size], ['1', 'small'])
  const [a, b] = list.querySelectorAll('.ui-dir-press')
  assert.equal(a.localName, 'div')
  assert.equal(picture.parentNode.getAttribute('aria-hidden'), 'true')
  assert.equal(picture.parentNode.className, 'ui-dir-tile')
  assert.equal(b.disabled, true)
  assert.equal(list.querySelector('.ui-dir-hint'), null, 'no empty line')
  list.update({ columns: undefined, size: 'large' })
  await new Promise(done => setTimeout(done))
  assert.deepEqual([list.dataset.columns, list.dataset.size], [undefined, 'large'])
})

test('section: the heading opens the group as a link or a button, with a count and a rule', { skip }, () => {
  let opened = 0
  const link = put(D.directorySection({ title: 'Popular', href: '#popular', content: doc.createElement('p') }))
  const heading = link.querySelector('h2')
  assert.equal(heading.firstChild.localName, 'a')
  assert.equal(heading.firstChild.getAttribute('href'), '#popular')
  assert.ok(heading.querySelector('svg'), 'an arrow after the name')
  assert.equal(link.dataset.rule, undefined)
  const button = put(D.directorySection({ title: 'Skills', count: 5, rule: true, level: 3, onPress: () => opened++ }))
  assert.deepEqual([button.querySelector('h3 > button').type, button.querySelector('.ui-dir-count').textContent, button.dataset.rule], ['button', '5', ''])
  press(button.querySelector('h3 > button'))
  assert.equal(opened, 1)
  const plain = put(D.directorySection({ title: 'Information', spacing: 'wide' }))
  assert.equal(plain.querySelector('h2').textContent, 'Information')
  assert.equal(plain.querySelector('h2 > *'), null)
  assert.equal(plain.dataset.spacing, 'wide')
  const unnamed = put(D.directorySection({ label: 'More' }))
  assert.deepEqual([unnamed.getAttribute('aria-label'), unnamed.querySelector('h2')], ['More', null])
})

test('page and head: one heading, tools at its end, tabs under it, and the page is a named region', { skip }, async () => {
  const tool = doc.createElement('button'), tab = doc.createElement('div'), filter = doc.createElement('button'), section = D.directorySection({ title: 'Popular' })
  made.push(section)
  const page = put(D.directoryPage({ title: 'Plugins', actions: tool, tabs: tab, tools: filter, content: section, apart: 'wide' }))
  assert.deepEqual([page.getAttribute('role'), page.getAttribute('aria-label'), page.tabIndex, page.dataset.apart, page.dataset.width], ['region', 'Plugins', 0, 'wide', undefined])
  const head = page.querySelector('.ui-dir-head')
  assert.deepEqual([head.localName, head.dataset.size, head.querySelector('h1').textContent], ['header', 'page', 'Plugins'])
  assert.equal(tool.parentNode.className, 'ui-dir-tools')
  assert.deepEqual([...page.querySelector('.ui-dir-bar').children].map(node => node === tab ? 'tabs' : node.className), ['tabs', 'ui-dir-tools'])
  assert.equal(section.parentNode.className, 'ui-dir-column')
  // The page of one entry: its picture, name and line. Sections use the next level by themselves.
  const entry = put(D.directoryPage({ title: 'Notes', hint: 'By Sample', picture: doc.createElement('img'), width: 'narrow' }))
  assert.deepEqual([entry.dataset.width, entry.querySelector('.ui-dir-head').dataset.size, entry.querySelector('.ui-dir-head').dataset.picture], ['narrow', undefined, ''])
  assert.equal(entry.querySelector('p.ui-dir-hint').textContent, 'By Sample')
  const bare = put(D.directoryPage({ label: 'Results', content: [] }))
  assert.deepEqual([bare.getAttribute('aria-label'), bare.querySelector('.ui-dir-head'), bare.querySelector('.ui-dir-bar')], ['Results', null, null])
  const alone = put(D.directoryHead({ title: 'Notes', hint: 'Write and find notes', size: 'compact', level: 1 }))
  assert.deepEqual([alone.localName, alone.dataset.size, alone.querySelector('h1').className], ['header', 'compact', 'ui-dir-name'])
  const own = put(D.directoryHead({ title: 'Notes', id: 'head', className: 'host' }))
  own.update({ className: 'other' })
  await new Promise(done => setTimeout(done, 5))
  assert.deepEqual([own.id, own.className], ['head', 'ui-dir-head other'])
})

test('prompts: each one is a button that reports its id', { skip }, () => {
  const chosen = []
  const strip = put(D.directoryPrompts({ label: 'Example prompts', onSelect: id => chosen.push(id), items: [{ id: 'a', lead: 'Notes', text: 'Find the notes of last week' }, { id: 'b', text: 'Plan the week', name: 'Start with: Plan the week' }] }))
  assert.deepEqual([strip.getAttribute('role'), strip.getAttribute('aria-label')], ['group', 'Example prompts'])
  const [a, b] = strip.querySelectorAll('button.ui-dir-prompt')
  assert.equal(a.querySelector('.ui-dir-prompt-lead').textContent, 'Notes')
  assert.equal(a.querySelector('.ui-dir-prompt-text').textContent, 'Notes Find the notes of last week')
  assert.equal(b.querySelector('.ui-dir-prompt-lead'), null)
  assert.equal(b.getAttribute('aria-label'), 'Start with: Plan the week')
  assert.equal(a.querySelector('.ui-dir-prompt-go').getAttribute('aria-hidden'), 'true')
  press(b); press(a)
  assert.deepEqual(chosen, ['b', 'a'])
})

test('react: the server renders the markup of the DOM form', { skip }, () => {
  const prompts = { label: 'Example prompts', items: [{ id: 'a', lead: 'Notes', text: 'Find the notes' }] }
  const pairs = [
    [D.directoryList({ label: 'Tools', items, columns: 1 }), h(R.DirectoryList, { label: 'Tools', items, columns: 1 })],
    [D.directorySection({ title: 'Popular', href: '#popular', count: 3, rule: true }), h(R.DirectorySection, { title: 'Popular', href: '#popular', count: 3, rule: true })],
    [D.directoryHead({ title: 'Notes', hint: 'Write and find notes' }), h(R.DirectoryHead, { title: 'Notes', hint: 'Write and find notes' })],
    [D.directoryPage({ title: 'Plugins', hint: 'All of them', width: 'narrow' }), h(R.DirectoryPage, { title: 'Plugins', hint: 'All of them', width: 'narrow' })],
    [D.directoryPrompts(prompts), h(R.DirectoryPrompts, prompts)],
  ]
  for (const [fromDom, element] of pairs) {
    made.push(fromDom)
    const holder = doc.createElement('div')
    holder.innerHTML = server.renderToStaticMarkup(element)
    assert.deepEqual(shape(holder.firstChild), shape(fromDom), fromDom.className)
  }
})

test('react: a list updates in place and reports presses', { skip }, async () => {
  const chosen = [], host = doc.querySelector('main').appendChild(doc.createElement('div')), view = createRoot(host)
  made.push({ dispose: () => act(async () => view.unmount()) })
  await act(async () => view.render(h(R.DirectoryList, { label: 'Tools', items: items.slice(1), onSelect: id => chosen.push(id) })))
  const list = host.firstChild, first = list.querySelector('.ui-dir-press')
  press(first)
  assert.deepEqual(chosen, ['calendar'])
  await act(async () => view.render(h(R.DirectoryList, { label: 'Tools', items: [{ ...items[1], hint: 'Changed' }, items[2]], onSelect: id => chosen.push(id), control: null })))
  assert.equal(host.firstChild, list, 'the same list element')
  assert.equal(list.querySelector('.ui-dir-press'), first, 'the same entry element')
  assert.equal(list.querySelector('.ui-dir-hint').textContent, 'Changed')
})

test('directory page: text of 21 a line, facts and a section after small entries half a pixel lower, as measured', () => {
  const sheet = readFileSync(new URL('./ui/lib/directory.css', import.meta.url), 'utf8')
  assert.match(sheet, /\.ui-dir-column > p \{ margin: 24px 0 0; font: 430 13px\/21px var\(--ui-font\) \}/)
  assert.doesNotMatch(sheet, /\.ui-dir-prompts \+ p \{ padding-block/)
  assert.match(sheet, /\.ui-dir-section\[data-rule\] > \.ui-dir-section-title \+ \.ui-facts \{ margin-block-start: 25\.25px \}/)
  assert.match(sheet, /\.ui-dir-section:has\(> \.ui-dir-list\[data-size=small\]\) \+ \.ui-dir-section\[data-rule\] \{ margin-block-start: 23\.5px \}/)
  assert.match(sheet, /\.ui-dir-list\[data-columns="1"\]:not\(\[data-size\]\) \.ui-dir-press \{ padding-block: 5px 6px \}/)
  assert.match(sheet, /\.ui-dir-page\[data-width=narrow\] > \.ui-dir-column \{ max-inline-size: 720px; padding-block: 20px \}/)
})

test('example prompts let a picture through, and only a picture', () => {
  const sheet = readFileSync(new URL('./ui/lib/directory.css', import.meta.url), 'utf8')
  assert.match(sheet, /\.ui-dir-prompts:has\(> \.ui-dir-prompts-picture\) \.ui-dir-prompt \{ --dir-over: var\(--ui-solid\) light-dark\(#fff, #141415\); background: var\(--dir-over, light-dark\(#fffffff0, #141415bf\)\) \}/)
  assert.match(sheet, /\.ui-dir-prompt \{[^}]*inline-size: fit-content; margin: 0 auto;/, 'as wide as its words')
  assert.match(sheet, /\.ui-dir-prompt \{[^}]*background: light-dark\(var\(--ui-solid-white, #fffffff0\), #171823\)/, 'without a picture the fill is as before')
})

test('the head of one entry on a settings page: an outline button with a faint fill, a removing one as a red ring', () => {
  const sheet = readFileSync(new URL('./ui/lib/directory.css', import.meta.url), 'utf8')
  assert.match(sheet, /\.ui-dir-head\[data-size=compact\] > \.ui-dir-tools > \.r-button:not\(\.r-only\) \{ padding-inline: 9px \}/)
  // The measured red is under 4.5:1 on the dark ground: more contrast takes a red that is over it on both grounds.
  const lum = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05)
  const [, light, dark] = /--ui-menu-danger: light-dark\((#\w{6}), (#\w{6})\)/.exec(readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8'))
  assert.ok(ratio('#e02e2a', '#181818') < 4.5 && ratio(dark, '#181818') >= 4.5 && ratio(light, '#ffffff') >= 4.5)
  assert.match(sheet, /@media \(prefers-contrast: more\) \{ \.rx2 \.ui-dir-head\[data-size=compact\] > \.ui-dir-tools > \.r-button\[data-tone=danger\] \{ color: var\(--ui-menu-danger\) \} \}/)
  assert.match(sheet, /\.ui-dir-head\[data-size=compact\] > \.ui-dir-tools > \.r-button\[data-tone=danger\] \{ background: none; color: light-dark\(var\(--rx-danger\), #e02e2a\); box-shadow: inset 0 0 0 1px currentColor \}/)
})
