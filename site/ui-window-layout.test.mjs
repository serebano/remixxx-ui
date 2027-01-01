// Sidebar, window and composer parts window layout checks: node --test site/ui-window-layout.test.mjs
// What needs real layout is measured by the parity tools; these keep the markup, the options and the rules.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import * as ui from './ui/lib/index.js'
import { navEmpty, navMore, emptyDefinition, moreDefinition } from './ui/lib/nav.js'
import { progressButton } from './ui/lib/progress-button.js'
import { profileHead } from './ui/lib/profile-head.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'react/package.json')) && existsSync(join(dir, 'react-dom/package.json')))
const noReact = deps ? false : 'React 19 not found: set UI_DEPS to a node_modules folder with react and react-dom'
const page = () => { const env = tinyDom(); globalThis.document = env.document; return env }
const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))
async function withReact(run) {
  const temp = mkdtempSync(join(tmpdir(), 'ui-window-'))
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json'))
    await run(need('react'), need('react-dom/server'), name => import(pathToFileURL(join(temp, 'lib', name))))
  } finally { rmSync(temp, { recursive: true, force: true }) }
}

test('navEmpty and navMore: one definition, DOM form', async () => {
  page()
  const empty = navEmpty('No chats')
  assert.equal(empty.outerHTML, '<div class="r-nav-empty" data-component="NavEmpty">No chats</div>')
  const presses = []
  const more = navMore(undefined, () => presses.push(1))
  assert.equal(more.outerHTML, '<button type="button" class="r-nav-more" data-component="NavMore">Show more</button>')
  more.dispatchEvent({ type: 'click' })
  assert.deepEqual(presses, [1])
  more.update({ label: 'Show less', expanded: true })
  await tick()
  assert.equal(more.outerHTML, '<button type="button" class="r-nav-more" data-component="NavMore" aria-expanded="true">Show less</button>')
  assert.equal(ui.navEmpty, navEmpty, 'the main entry exports the same factories')
  assert.equal(ui.navMore, navMore)
})

test('navEmpty and navMore: the React form gives the same markup', { skip: noReact }, async () => {
  await withReact(async (React, { renderToStaticMarkup }, lib) => {
    const shell = await lib('react-shell.js')
    page()
    assert.equal(renderToStaticMarkup(React.createElement(shell.NavEmpty, { text: 'No chats' })), navEmpty('No chats').outerHTML)
    assert.equal(renderToStaticMarkup(React.createElement(shell.NavMore, { onPress() {} })), navMore().outerHTML)
    assert.equal(renderToStaticMarkup(React.createElement(shell.NavMore, { label: 'Show less', expanded: true })), navMore('Show less', null, { expanded: true }).outerHTML)
    assert.ok(emptyDefinition.view && moreDefinition.view)
  })
})

test('navSection keeps its signature and takes options before the rows', () => {
  page()
  const a = ui.navRow('One'), b = ui.navRow('Two')
  const old = ui.navSection('Pinned', a, b)
  const [h3, list] = old.childNodes
  assert.equal(h3.firstChild.localName, 'button')
  assert.equal(h3.firstChild.getAttribute('aria-expanded'), 'true')
  assert.equal(h3.firstChild.firstChild.data, 'Pinned', 'the title is still the first text node of the button')
  assert.deepEqual([...list.childNodes], [a, b])
  h3.firstChild.dispatchEvent({ type: 'click' })
  assert.equal(old.hasAttribute('data-collapsed'), true)
  assert.equal(h3.firstChild.getAttribute('aria-expanded'), 'false')

  const act = ui.iconButton('Options', 'sliders')
  const plain = ui.navSection('Priority', { collapsible: false, actions: [act] }, ui.navRow('Chat', null, false, null, { indent: false }))
  assert.equal(plain.hasAttribute('data-plain'), true)
  assert.equal(plain.firstChild.firstChild.className, 'r-nav-title')
  assert.equal(plain.firstChild.textContent, 'Priority', 'the buttons follow the heading, its name stays the title')
  assert.equal(plain.childNodes[1].className, 'r-nav-section-actions')
  assert.equal(plain.childNodes[1].firstChild, act)
  assert.equal(plain.lastChild.firstChild.hasAttribute('data-bare'), false, 'indent: false starts the text at the edge of the row')
  assert.equal(ui.navRow('Chat').hasAttribute('data-bare'), true, 'by default a row without an icon is indented, as before')

  const folded = ui.navSection('Connections', { collapsed: true, unread: 'Unread' }, ui.navRow('Cloud'))
  assert.equal(folded.hasAttribute('data-collapsed'), true)
  assert.equal(folded.firstChild.firstChild.getAttribute('aria-expanded'), 'false')
  assert.equal(folded.firstChild.childNodes[1].getAttribute('aria-label'), 'Unread', 'the mark follows the title button')
  assert.equal(folded.firstChild.firstChild.lastChild.localName, 'svg', 'the chevron is the last child of the title button')
})

test('sidebar list rules as measured', () => {
  const s = css('ui.css')
  // Rows under an open project: row pitch, 8 px after the last. Under a folder with a disclosure button: 1 px lower.
  assert.match(s, /\.rx2 \.r-nav-list > \.r-nav-list \{ margin-bottom: 8px \}/)
  assert.match(s, /\.rx2 \.r-nav-item:has\(> \.r-nav-toggle\) \+ \.r-nav-list \{ margin-top: 1px \}/)
  assert.doesNotMatch(s, /\.rx2 \.r-nav-list > \.r-nav-list \{[^}]*margin-top/)
  // The selected row is drawn at full strength; the section title keeps its measured weight.
  assert.match(s, /\.rx2 \.r-nav\[aria-current\] \{ color: var\(--ui-ink\) \}/)
  // 500 is what the pixels of the reference give for the title (weight 430 was tried: 717 of 717 changed pixels went wrong).
  const title = s.match(/\.rx2 \.r-nav-section > h3 > button \{([^}]+)\}/)[1]
  assert.match(title, /font-weight: 500/)
  // The chevron and the unread mark of a section show only while it is folded.
  assert.ok(s.includes('.rx2 .r-nav-section > h3 > button > :where(svg):not(.z), .rx2 .r-nav-section > h3 > button > .r-nav-count,\n.rx2 .r-nav-section > h3 > .r-dot { display: none }'))
  // New text rows take part in the one rule that places text alike in both engines.
  const shared = s.match(/@supports \(text-box: trim-both cap alphabetic\) \{\n([^{]+)\{/)[1]
  // The card of the rail in a conversation is cut after three lines: trimmed, its padding would show the next one.
  for (const line of shared.split('\n').filter(line => line.includes('.ui-md p'))) assert.ok(line.includes('.ui-thread-peek-text *)'), line)
  for (const name of ['.r-nav-empty', '.r-nav-more', '.r-nav-title', '.r-sidebar > .r-toolbar:last-child .r-button:is(.r-menu-root > *, .r-toolbar > :first-child:not(.r-only))']) assert.ok(shared.includes(name), name)
  // The button after a shortened list has the regular weight, not that of the rows.
  assert.match(s.match(/\.rx2 \.r-nav-more \{([^}]+)\}/)[1], /font: var\(--ui-row-text\); font-weight: 400; line-height: 24px/)
  // The profile button is a block line, or the rule above could not reach its text.
  assert.match(s, /\.r-toolbar:last-child \.r-button:is\([^{]+\{\n  flex: 1; height: 32px;/)
})

test('sidebar: a row and a button whose menu is open', () => {
  const s = css('ui.css'), open = ':has(> .r-nav-actions [aria-haspopup][aria-expanded=true])'
  // The row keeps its buttons in view and takes the fill of a selected row, as the item does when its buttons stand beside it.
  assert.ok(s.includes(`.rx2 .r-nav-item${open} > .r-nav-actions { opacity: 1 }`))
  assert.ok(s.includes(`.rx2 .r-nav-item${open} .r-nav-end { visibility: hidden }`))
  assert.ok(s.includes(`.rx2 .r-nav-item[data-keep]${open} .r-nav-end { visibility: visible }`))
  // One rule draws the fill of an open row, with one declaration: for the row that is the trigger itself, for the row of an open button, and for the item whose buttons stand beside the row.
  const fill = s.match(/\n([^{}]*\.r-nav-item\[data-beside\]:has\(> \.r-nav\[aria-haspopup\]\[aria-expanded=true\][^{}]*)\{([^}]*)\}/)
  assert.equal(fill[2].trim(), 'background: var(--ui-row-on)')
  assert.deepEqual(fill[1].replace(/\/\*[^]*?\*\//, '').trim().split(',\n'), ['.rx2 :not(.r-nav-item[data-beside]) > .r-nav.r-nav[aria-haspopup][aria-expanded=true]',
    `.rx2 .r-nav-item:not([data-beside])${open} > .r-nav.r-nav`, '.rx2 .r-nav-item[data-beside]:has(> .r-nav[aria-haspopup][aria-expanded=true], > .r-nav-actions [aria-haspopup][aria-expanded=true])'])
  // A button of a row that only unfolds something is expanded without a menu: no rule of the row may count it.
  assert.equal(s.match(/\.r-nav-actions(?: > \.r-button)? ?\[aria-expanded=true\]/), null)
  // No other rule gives an expanded row or its item a ground.
  assert.equal(s.match(/\.r-nav[^{}]*aria-expanded=true[^{}]*\{[^}]*background/g).length, 1)
  // Only a button that says it has a menu is filled: the button that folds a row is expanded too, and stays plain.
  assert.ok(s.includes('.rx2 .r-nav-actions > .r-button[aria-haspopup][aria-expanded=true] { color: var(--ui-side-ink) }'))
  // One fill for every open button: the rule of .r-button with --ui-open. The sidebar only sets that token, and draws no fill of its own.
  assert.ok(s.includes('.rx2 .r-sidebar { --ui-open: var(--ui-faint) }'))
  assert.ok(s.includes('.rx2 .r-nav-actions { --ui-open: color-mix(in srgb, var(--ui-ink) 4.5%, transparent) }'))
  assert.equal(s.match(/var\(--ui-open\)/g).length, 1)
  assert.doesNotMatch(s, /\.r-sidebar > \.r-toolbar[^{}]*\{ --ui-open/)
  // The name in the footer is at full strength while its menu is open; the fill stays that of the one rule.
  assert.ok(s.includes('.rx2 .r-sidebar > .r-toolbar:last-child .r-button[aria-haspopup][aria-expanded=true]:is(.r-menu-root > *, .r-toolbar > :first-child:not(.r-only)) { color: var(--ui-ink) }'))
  assert.doesNotMatch(s, /aria-expanded=true\][^{]*\{[^}]*box-shadow: inset 0 0 0 100px/)
  assert.doesNotMatch(s, /:has\([^()]*:has\(/)
})

test('progressButton: a value fills the ring, no value turns it; both forms give the same markup', async () => {
  page()
  const presses = []
  const el = progressButton('Downloading update, 80%', { value: .8, onPress: () => presses.push(1) })
  assert.equal(el.outerHTML, '<button type="button" class="r-progress-button" data-component="ProgressButton" data-state="value" aria-label="Downloading update, 80%" title="Downloading update, 80%" style="--ui-progress:0.8">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="r-progress-track" cx="12" cy="12" r="4.75" fill="none"></circle><circle class="r-progress-arc" cx="12" cy="12" r="4.75" fill="none"></circle></svg></button>')
  el.dispatchEvent({ type: 'click' })
  assert.deepEqual(presses, [1])
  el.update({ value: 2 })
  await tick()
  assert.equal(el.style['--ui-progress'], '1', 'a value is kept between 0 and 1')
  const busy = progressButton('Checking for updates')
  assert.equal(busy.getAttribute('data-state'), 'busy')
  assert.equal(ui.progressButton, progressButton)
  if (deps) await withReact(async (React, { renderToStaticMarkup }, lib) => {
    const shell = await lib('react-shell.js')
    const html = renderToStaticMarkup(React.createElement(shell.ProgressButton, { label: 'Downloading update, 80%', value: .8 }))
    assert.match(html, /^<button type="button" class="r-progress-button" data-component="ProgressButton" data-state="value" aria-label="Downloading update, 80%" title="Downloading update, 80%" style="--ui-progress:0.8"><svg viewBox="0 0 24 24" aria-hidden="true"><circle class="r-progress-track"/)
  })
})

test('profileHead: a picture slot and a name as one button, small with an arrow or large; both forms give the same markup', async () => {
  page()
  const presses = []
  const el = profileHead('Mira', { label: 'Open the profile of Mira', expanded: false, onPress: () => presses.push(1) })
  assert.equal(el.outerHTML.replace(/<svg.*<\/svg>/, '<svg/>'), '<button type="button" class="r-profile-head" data-component="ProfileHead" aria-label="Open the profile of Mira" aria-expanded="false">' +
    '<span class="r-profile-picture" aria-hidden="true">M</span><span class="r-profile-name"><span>Mira</span><svg/></span></button>')
  el.dispatchEvent({ type: 'click' })
  assert.deepEqual(presses, [1])
  el.update({ expanded: true, size: 'large' })
  await tick()
  assert.deepEqual([el.getAttribute('aria-expanded'), el.getAttribute('data-size'), el.outerHTML.includes('<svg')], ['true', 'large', false], 'the large form is a title without an arrow')
  assert.equal(ui.profileHead, profileHead)
  if (deps) await withReact(async (React, { renderToStaticMarkup }, lib) => {
    const shell = await lib('react-shell.js')
    const html = renderToStaticMarkup(React.createElement(shell.ProfileHead, { name: 'Mira', label: 'Open the profile of Mira', expanded: false, picture: React.createElement('img', { alt: '', src: 'mira.png' }) }))
    assert.match(html, /<button type="button" class="r-profile-head" data-component="ProfileHead" aria-label="Open the profile of Mira" aria-expanded="false"><span class="r-profile-picture"><img alt="" src="mira.png"\/><\/span><span class="r-profile-name"><span>Mira<\/span><svg/)
  })
})

test('composer, title, avatar and notice values as measured', () => {
  const p = css('prompt.css'), s = css('ui.css'), t = css('tokens.css')
  // Send is 28 px, 8 px after Dictate; the card keeps its 98 px: 12 + 2 + 40 + 8 + 28 + 8.
  const send = p.match(/\.rx2 \.rp-toolbar \.rp-send \{([^}]+)\}/)[1]
  assert.match(send, /margin-left: 8px;\s+min-width: 28px;\s+height: 28px;/)
  assert.match(p, /padding: 12px var\(--ui-composer-side\) 8px;/)
  assert.match(p, /min-height: 40px;\s+max-height: min\(214px, 30dvh\);\s+margin: 2px 4px 8px;/)
  // The compact form is as before: 8 + 2 + 20 + 6 + 32 + 6.
  assert.match(p, /\.rx2 \.r-prompt\[data-compact\] \{ --rp-control: 24px; padding-block: 8px 6px \}/)
  assert.match(p, /\.rx2 \.r-prompt\[data-compact\] \.rp-send \{ margin-left: 4px; min-width: 32px; height: 32px \}/)
  assert.match(p, /inset 0 0 0 \.5px light-dark\(var\(--ui-edge\), #ffffff0c\), inset 0 0 0 1px light-dark\(#0000, #ffffff03\)/)
  assert.match(p, /\.rx2 \.rp-rail > \.r-button \{ padding: 0 9px; gap: 6px;/)
  assert.match(t, /--ui-brand: 750 18px\/24px var\(--ui-font\);/)
  assert.match(s, /\.rx2 \.r-sidebar > \.r-toolbar \.r-button\[data-size=title\] \{ color: var\(--ui-side-ink\) \}/)
  assert.match(s, /light-dark\(#1f9d55, #2fcc71\)/)
})

test('rows: number, marks with a spoken reason, fold button, menu button, kept end mark; section count; mark on an icon button', () => {
  page()
  const counted = ui.navRow('Inbox', 'inbox', false, null, { count: 12 })
  assert.equal(counted.lastChild.className, 'r-nav-after')
  assert.equal(counted.lastChild.firstChild.className, 'r-nav-count')
  assert.equal(counted.getAttribute('aria-label'), 'Inbox, 12')
  const failed = ui.navRow('Deploy', 'server', false, null, { mark: { tone: 'error', reason: 'The last run failed' }, count: 3 })
  const sign = failed.lastChild.firstChild
  assert.equal(sign.className, 'r-nav-mark')
  assert.equal(sign.getAttribute('data-tone'), 'error')
  assert.equal(sign.firstChild.localName, 'svg')
  assert.equal(sign.firstChild.firstChild.getAttribute('d'), ui.icon('stopSign').firstChild.getAttribute('d'), 'an error is the stop sign, not the square of a stop button')
  assert.equal(sign.firstChild.firstChild.getAttribute('fill-rule'), 'evenodd', 'drawn as a filled shape')
  assert.equal(ui.icon('stop').firstChild.getAttribute('fill-rule'), null)
  assert.equal(sign.lastChild.data, '3')
  assert.equal(failed.getAttribute('aria-label'), 'Deploy, 3, The last run failed', 'the reason is spoken')
  assert.equal(failed.title, 'The last run failed', 'and visible as the tooltip of the row')
  assert.equal(failed.getAttribute('data-mark'), 'error')
  assert.equal(ui.navRow('News', null, false, null, { mark: { reason: 'New' } }).lastChild.firstChild.firstChild.className, 'r-dot')
  // The options that existed give the same rows as before.
  assert.equal(ui.navRow('Plain').getAttribute('aria-label'), null)
  // Beside an avatar the name has a box of its own, so WebKit trims the text and not the avatar with it.
  const person = ui.navRow('Ada', ui.avatar('AD', 20))
  assert.deepEqual([...person.children].map(child => child.className), ['r-avatar', 'r-nav-text'])
  assert.equal(person.dataset.parts, 'end')

  const turns = [], opened = []
  const item = ui.navItem(ui.navRow('Sites', 'globe'), { fold: { label: 'Fold Sites', open: false, onToggle: open => turns.push(open) }, menu: { label: 'Choose a site', glyph: 'chevronsUpDown', onOpen: button => opened.push(button) }, keepEnd: true, status: ui.dot('Unread') })
  const trail = item.lastChild, [opener, fold] = trail.childNodes
  assert.equal(trail.className, 'r-nav-trail')
  assert.equal(item.getAttribute('data-trail'), '2')
  assert.equal(item.hasAttribute('data-keep'), true)
  assert.equal(opener.getAttribute('aria-haspopup'), 'menu')
  assert.equal(opener.getAttribute('aria-label'), 'Choose a site')
  opener.dispatchEvent({ type: 'click' })
  assert.deepEqual(opened, [opener], 'the host gets the button and opens its own menu')
  assert.equal(fold.getAttribute('aria-expanded'), 'false')
  fold.dispatchEvent({ type: 'click' })
  assert.equal(fold.getAttribute('aria-expanded'), 'true')
  assert.deepEqual(turns, [true])
  assert.equal(ui.navItem(ui.navRow('Old')).hasAttribute('data-trail'), false)
  // Actions beside the row: the item says so, and its rule ends the row 8 px earlier and moves the fill to the item.
  const beside = ui.navItem(ui.navRow('Space', 'copy'), { beside: true, actions: [ui.iconButton('Create in Space', 'plus')] })
  assert.equal(beside.hasAttribute('data-beside'), true)
  assert.equal(ui.navItem(ui.navRow('Old')).hasAttribute('data-beside'), false)
  assert.match(css('ui.css'), /\.r-nav-item\[data-beside\] > \.r-nav \{ width: calc\(100% - 8px\) \}/)
  assert.match(css('ui.css'), /\.r-nav-item\[data-beside\]:has\(> \.r-nav:is\(\[aria-current\], \[aria-pressed=true\]\)\) \{ background: var\(--ui-row-on\) \}/)
  assert.equal(beside.style['--ui-nav-actions'], '26px', 'a long name ends before the actions')

  const section = ui.navSection('Pages', { collapsed: true, count: true }, ui.navRow('One'), ui.navRow('Two'))
  assert.equal(section.firstChild.firstChild.lastChild.className, 'r-nav-count')
  assert.equal(section.firstChild.firstChild.lastChild.textContent, '2')

  const marked = ui.iconButton('Show sidebar', 'panelLeft', null, { mark: { tone: 'warning', label: 'a page needs you' } })
  assert.equal(marked.lastChild.className, 'r-button-mark')
  assert.equal(marked.lastChild.getAttribute('data-tone'), 'warning')
  assert.equal(marked.getAttribute('aria-label'), 'Show sidebar, a page needs you')
  assert.equal(ui.iconButton('Search', 'search').lastChild.className, undefined, 'no mark unless asked')
  const s = css('ui.css')
  assert.match(s, /\.rx2 \.r-nav-trail > \.r-button \{ --ui-control: 24px;/)
  assert.match(s, /\.rx2 \.r-nav-item\[data-keep\]:hover \.r-nav-end, \.rx2 \.r-nav-item\[data-keep\]:focus-within \.r-nav-end \{ visibility: visible \}/)
})

test('toolbar buttons of the sidebar reach a contrast of 4.5 in light and keep the measured value in dark', () => {
  const s = css('ui.css'), t = css('tokens.css')
  assert.ok(s.includes('.rx2 .r-sidebar > .r-toolbar .r-button { color: light-dark(var(--ui-mark), var(--ui-tertiary)) }'))
  const share = name => +t.match(new RegExp('--ui-' + name + ': color-mix\\(in srgb, var\\(--ui-ink\\) ([\\d.]+)%'))[1] / 100
  const hex = v => [1, 3, 5].map(i => parseInt(v.slice(i, i + 2), 16))
  const lum = rgb => rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
  const contrast = (ink, ground, a) => { const mixed = ink.map((v, i) => ground[i] + (v - ground[i]) * a), hi = Math.max(lum(mixed), lum(ground)), lo = Math.min(lum(mixed), lum(ground)); return (hi + .05) / (lo + .05) }
  const [, lightInk] = t.match(/--ui-ink: light-dark\((#\w{6}),/), [, lightSide, darkSide] = t.match(/--ui-side: light-dark\((#\w{6}), (#\w{6})\)/)
  assert.ok(contrast(hex(lightInk), hex(lightSide), share('mark')) >= 4.5, 'light')
  // tertiary has a strength for each theme; the second is the dark one
  const dark = +t.match(/--ui-tertiary: light-dark\(color-mix\([^;]*?\), color-mix\(in srgb, var\(--ui-ink\) ([\d.]+)%/)[1] / 100
  assert.ok(contrast([255, 255, 255], hex(darkSide), dark) >= 4.5, 'dark, as measured')
})

test('no :has() stands inside another :has(): browsers drop such a rule without a word', () => {
  const lib = new URL('./ui/lib/', import.meta.url)
  for (const file of readdirSync(lib).filter(f => f.endsWith('.css'))) {
    const text = readFileSync(new URL(file, lib), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    for (let at = text.indexOf(':has('); at >= 0; at = text.indexOf(':has(', at + 1)) {
      let end = at + 5
      for (let open = 1; open; end++) open += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0
      assert.equal(text.slice(at + 5, end).includes(':has('), false, file + ': ' + text.slice(at, end))
    }
  }
})

test('composerDock keeps its signature and takes a place before the children', () => {
  page()
  const child = () => document.createElement('p')
  const plain = ui.composerDock(child(), null, child())
  assert.equal(plain.dataset.place, undefined)
  assert.equal(plain.childNodes.length, 2)
  const dock = ui.composerDock({ place: 'middle' }, child())
  assert.equal(dock.dataset.place, 'middle')
  assert.equal(dock.childNodes.length, 1)
  assert.equal(ui.composerDock('Text').textContent, 'Text')
})

test('navSection: a title that stays while its rows scroll is an option', () => {
  page()
  const section = ui.navSection('Priority', { sticky: true, collapsible: false, actions: [ui.iconButton('View options', 'sliders')] }, ui.navRow('One'))
  assert.equal(section.dataset.sticky, '')
  assert.equal(ui.navSection('Projects', ui.navRow('One')).dataset.sticky, undefined)
  assert.match(css('ui.css'), /\.r-nav-section\[data-sticky\][^{]*\{[^}]*--r-line/)
})

test('navSection: close rows are an option, the usual list has none', () => {
  page()
  assert.equal(ui.navSection('Today', { spacing: 'close' }, ui.navRow('One')).dataset.spacing, 'close')
  assert.equal(ui.navSection('Projects', ui.navRow('One')).dataset.spacing, undefined)
  assert.match(css('ui.css'), /\.r-nav-section\[data-spacing=close\][^{]*> h3 \{ margin-bottom: 2px \}/)
})

test('joined buttons: equals stand in a rim, a button with its arrow fills the capsule, totals have their colours', async () => {
  page()
  const { buttonGroup, changeTotals } = await import('./ui/lib/blocks.js')
  const totals = changeTotals(3, '1,204', '3 lines added, 1,204 removed')
  assert.deepEqual([...totals.children].map(n => [n.dataset.kind, n.textContent]), [['added', '+3'], ['removed', '-1,204']])
  assert.equal(totals.getAttribute('role'), 'group')
  assert.match(css('blocks.d.ts'), /changeTotals\(added: [^)]*, label: string\)/, 'without a name it reads +3-1,204')
  assert.ok(buttonGroup('Shown', [ui.button('Last turn'), totals], { joined: true }).contains(totals))
  assert.match(css('ui.css'), /~ :is\(\.r-only, \.r-menu-root\)\)\)\) \{\s+gap: 2px; padding-inline: 2px;/)
  assert.match(css('ui.css'), /\.rk-totals > \[data-kind=added\] \{ color: light-dark\(#\w{6}, var\(--ui-add\)\) \}/)
})

test('a path in a popover has no capsule of its own', () => {
  assert.match(css('ui.css'), /\.rs-card \.rk-joined\.rk-path \{[^}]*flex-wrap: wrap;[^}]*background: none; box-shadow: none \}/)
})

test('totals in light: the green reaches 4.5 on the capsule', () => {
  const rgb = hex => hex.match(/\w\w/g).map(x => parseInt(x, 16))
  const light = rgb => { const [r, g, b] = rgb.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
  const green = css('ui.css').match(/\.rk-totals > \[data-kind=added\] \{ color: light-dark\(#(\w{6})/)[1]
  const ground = rgb('1a1c1f').map(v => v * .09 + 255 * .91)
  assert.ok((light(ground) + .05) / (light(rgb(green)) + .05) >= 4.5)
})

test('joined buttons: what opens from one, such as a menu or a card, does not take their look', () => {
  const sheet = css('ui.css'), rules = sheet.slice(sheet.indexOf('.rx2 .rk-joined { display'), sheet.indexOf('.rx2 .rk-path { min-width'))
  assert.doesNotMatch(rules, /\.rk-joined \.r-|\)\) \.r-button|& \.r-/)
  assert.match(rules, /& > \.r-button, & > \* > \.r-button \{ --ui-menu-rim: 2px/)
})

test('joined buttons: the simple menu keeps 4 from the capsule, also where the script places it', () => {
  assert.match(css('ui.css'), /& > \.r-menu-root > \.r-menu \{ margin-block: 6px \}/)
  page()
  const was = ['CSS', 'innerWidth', 'innerHeight', 'getComputedStyle'].map(k => [k, Object.getOwnPropertyDescriptor(globalThis, k)])
  const put = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true })
  put('CSS', { supports: () => false }); put('innerWidth', 1000); put('innerHeight', 800); put('getComputedStyle', () => ({ marginTop: '6px', direction: 'ltr' }))
  try {
    for (const [bottom, top] of [[100, 100], [790, 656]]) {
      const trigger = ui.iconButton('Options', 'more'), list = ui.menu(trigger, [{ label: 'One', value: 1 }]).lastChild
      trigger.getBoundingClientRect = () => ({ left: 50, right: 78, top: bottom - 28, bottom })
      Object.defineProperty(list, 'offsetHeight', { value: 100 }); Object.defineProperty(list, 'offsetWidth', { value: 168 })
      list.dispatchEvent({ type: 'toggle', newState: 'open' })
      assert.equal(parseFloat(list.style.top), top - (bottom === 790 ? 6 : 0))
    }
  } finally { for (const [k, d] of was) d ? Object.defineProperty(globalThis, k, d) : delete globalThis[k] }
})

test('joined buttons: the rim leaves a place its own height and its own look', () => {
  // The weight of a selector: classes count, `:where()` does not, `:is()`, `:not()` and `:has()` count as their heaviest part.
  const parts = text => { const out = ['']; let depth = 0; for (const c of text) { depth += c === '(' ? 1 : c === ')' ? -1 : 0; c === ',' && !depth ? out.push('') : out[out.length - 1] += c } return out }
  const weight = selector => {
    let sum = 0, rest = ''
    for (let i = 0; i < selector.length; i++) {
      const name = selector.slice(i).match(/^:(where|is|not|has)\(/)
      if (!name) { rest += selector[i]; continue }
      let end = i + name[0].length, depth = 1
      const start = end
      while (depth) depth += { '(': 1, ')': -1 }[selector[end++]] || 0
      if (name[1] !== 'where') sum += Math.max(...parts(selector.slice(start, end - 1)).map(weight))
      i = end - 1
    }
    return sum + (rest.match(/\.[\w-]+|\[[^\]]+\]|(?<!:):(?!:)[\w-]+/g) || []).length
  }
  assert.equal(weight('.a:where(.b .c) > .d:not(.e, .f .g)::after'), 4)
  const sheet = css('ui.css'), start = sheet.indexOf('.rx2 .rk-joined:where(:not(.rk-path')
  assert.ok(start > 0)
  const [head, ...lines] = sheet.slice(start, sheet.indexOf('\n}', start)).split('\n'), group = head.replace(/ \{$/, '')
  assert.doesNotMatch(lines[0], /padding(-block)?:/, 'the rim adds no height')
  const card = css('resource-card.css'), own = card.split('\n').filter(line => line.includes('.ui-resource-actions > .rk-joined'))
  const rule = name => own.find(line => line.startsWith(name + ' {')).split(' {')[0]
  assert.ok(weight(rule('.rx2 .ui-resource-actions > .rk-joined')) > weight(group))
  const buttons = lines.filter(line => /min-height|padding-inline: \d/.test(line) && !line.includes('.r-button.r-only') && line.includes('& >'))
  assert.equal(buttons.length, 3)
  for (const line of buttons) for (const one of parts(line.split(' {')[0].trim())) {
    assert.ok(weight(one.replace('&', group)) <= weight('.rx2 .rk-joined > .r-button'), one)
    assert.ok(weight(one.replace('&', group)) < weight(rule('.rx2 .ui-resource-actions > .rk-joined .r-button')), one)
  }
})

test('rules for the buttons of a place leave joined buttons and what a path opens alone', () => {
  const tree = css('tree.css').split('\n').filter(line => /\.r-button[^{]*\{[^}]*(height|size): var\(--ui-bar-h\)/.test(line))
  assert.equal(tree.length, 2)
  for (const line of tree) assert.match(line, /:not\(\[popover\] \*, \.rk-joined \*, \.r-search \*\)/)
  assert.match(css('preferences.css'), /\[data-tone=danger\]\):where\(:not\(\.rk-joined > \*, \.rk-joined > \* > \*\)\) \{\n  min-height/)
  const dialog = css('dialog.css')
  assert.match(dialog, /\.ui-dialog \.r-toolbar:has\(> \.r-search\)[^{]*\{ --ui-bar-h: max\(36px, var\(--ui-control\)\) \}/)
  assert.match(dialog, /\.ui-dialog \.r-toolbar > \.r-search \{[^}]*block-size: var\(--ui-bar-h\) \}/)
  const bar = dialog.slice(dialog.indexOf('.ui-dialog:not([data-surface=gallery]) .r-toolbar:has(> .r-search)')).split('\n}')[0]
  assert.equal(bar.match(/: var\(--ui-bar-h\) \}/g).length, 5, 'fields and selects, groups, capsules, buttons and icon buttons')
  assert.equal(bar.match(/\[popover\] \*, \.r-toolbar dialog \*/g).length, 5, 'a drawer opened from the toolbar keeps its own sizes')
  assert.match(dialog, /^\.ui-dialog:not\(\[data-surface=gallery\]\) \.r-toolbar:has\(> \.r-search\)[^{]*\{\n  flex-wrap: wrap;/m, 'a full toolbar wraps by the width of the dialog, whatever the window')
  const field = dialog.match(/^\.ui-dialog:not\(\[data-surface=gallery\]\) \.r-toolbar[^{\n]*> \.r-search(:where\([^{\n]*) \{ flex: 99 1 140px; max-inline-size: var\(--ui-bar-field, 320px\) \}/m)[1]
  assert.match(field, /^:where\(\[class="r-search"\],.*:where\(:not\(\[style\]\)\)$/, 'a field with a class or a style of the host keeps its width')
  const least = css('ui.css').match(/\.rx2 \.r-toolbar:has\(> :is\(\.r-button\[data-tone=capsule\], \.rk-joined\)\) \{[^}]*min-height: ([^;]+);[^}]*border-block-end: (\d+px)/)
  assert.ok(dialog.includes(`&:has(> :is(.r-button[data-tone=capsule], .rk-joined)) { padding-block: calc((${least[1]} - ${least[2]} - var(--ui-bar-h)) / 2) }`), 'two rows keep the room of one: the least height of such a bar without its line')
})

const domAt = [process.env.UI_DEPS, new URL('./node_modules', import.meta.url).pathname].find(dir => dir && existsSync(dir + '/jsdom/package.json'))
test('a dialog toolbar has one height, also in a dialog over a dialog, and leaves a drawer opened from it alone', { skip: domAt ? false : 'jsdom not found: set UI_DEPS' }, () => {
  const { JSDOM } = createRequire(domAt + '/jsdom/package.json')('jsdom')
  const bar = (id, more = '') => `<div class="r-toolbar"><label class="r-search"><button class="r-button r-only" id="${id}-clear"></button></label><span class="r-select"><select class="r-field" id="${id}-select"></select></span><span class="r-segments"><button class="r-button" id="${id}-segment"></button></span><button class="r-button r-only" id="${id}"></button><span class="rk-joined" id="${id}-group"></span>${more}</div>`
  const doc = new JSDOM(`<dialog class="ui-dialog">${bar('first', '<dialog class="ui-dialog"><button class="r-button r-only" id="drawer"></button><span class="rk-joined" id="drawer-group"></span></dialog>')}
    <dialog class="ui-dialog">${bar('second')}</dialog></dialog>`).window.document
  const [head, ...lines] = css('dialog.css').slice(css('dialog.css').indexOf('.ui-dialog:not([data-surface=gallery]) .r-toolbar:has(> .r-search)')).split('\n}')[0].split('\n')
  const rules = lines.map(line => line.split(' {')[0].trim().replace('&', head.replace(/ \{$/, '')))
  assert.equal(rules.length, 5)
  const hits = id => rules.filter(rule => doc.getElementById(id).matches(rule)).length
  assert.deepEqual(['first', 'first-group', 'second', 'second-group', 'drawer', 'drawer-group'].map(hits), [2, 1, 2, 1, 0, 0])
  assert.deepEqual(['first-select', 'first-segment', 'first-clear'].map(hits), [1, 1, 0], 'selects and segments too, the button inside the field not')
})

test('a path: its steps look as steps also inside a popover of a step, and the rows of a menu do not', { skip: domAt ? false : 'jsdom not found: set UI_DEPS' }, () => {
  const { JSDOM } = createRequire(domAt + '/jsdom/package.json')('jsdom')
  const doc = new JSDOM(`<div class="rx2"><div class="rk-joined rk-path"><button class="r-button" id="step"></button>
    <span class="rs"><button class="r-button r-only" id="whole"></button><div class="rs-card" popover><div class="rk-joined rk-path"><button class="r-button" id="inner"></button></div></div></span>
    <span class="r-menu-root"><button class="r-button" id="trigger"></button><div class="r-menu" popover><button class="r-button" id="row"></button></div></span></div></div>`).window.document
  const rules = [...css('ui.css').matchAll(/^(\.rx2 [^{}\n]*\.rk-path >[^{}\n]*\.r-button[^{}\n]*) \{ ([^}]*)\}/gm)].filter(([, list]) => !list.includes('::after'))
  const has = (id, words) => rules.some(([, list, body]) => body.includes(words) && doc.getElementById(id).matches(list))
  assert.deepEqual(['step', 'whole', 'inner', 'trigger', 'row'].map(id => has(id, 'min-height: 19px')), [true, true, true, true, false])
  assert.deepEqual(['step', 'inner', 'row'].map(id => has(id, 'white-space: normal')), [false, true, false])
  assert.deepEqual(['step', 'inner', 'row'].map(id => has(id, 'position: relative')), [true, false, false], 'a wrapped path has no press areas that lie over each other')
  assert.equal(rules.some(([, list]) => doc.getElementById('row').matches(list)), false)
  assert.match(css('ui.css'), /\.rk-joined \{ --rk-h: max\(32px, var\(--ui-control\)\); --rk-press: initial \}/)
})

test('totals keep the sign before the number from right to left', () => {
  assert.match(css('ui.css'), /\.rk-totals > \[data-kind\] \{ direction: ltr; unicode-bidi: isolate \}/)
})

test('a search field is 32 high and 44 on touch, also in the head of a page and beside the tabs of settings', () => {
  assert.match(css('ui.css'), /\.rx2 \.r-search \{\n[^}]*height: var\(--ui-field\);/)
  for (const [file, place] of [['page.css', '.ui-page-tools > .r-search'], ['settings.css', '.pf-content > .pf-tabs > .r-search'], ['directory.css', '[data-size=page] .r-search']]) {
    const rules = css(file).split('\n').filter(line => line.includes(place + ' {'))
    assert.ok(rules.length > 1, file)
    for (const rule of rules) assert.doesNotMatch(rule, /[ -]height:|block-size:/, file + ': no height of its own')
  }
  // 32, 28 on a compact page and 44 on touch: one token for every field.
  assert.match(css('ui.css'), /\.rx2 \.r-search > input \{\n\s+flex: 1; width: 100%; min-width: 0;/)
  // In a toolbar the search field and the selects give way before segments do, and segments scroll in themselves.
  const sheet = css('ui.css'), bars = sheet.slice(sheet.indexOf('/* A toolbar has one row.'), sheet.indexOf('.rx2 .r-toolbar > .rk-path > :not('))
  assert.match(bars, /> \.r-search \{ flex-shrink: var\(--r-give, 1\); min-inline-size: var\(--r-field-least, min\(140px, max\(88px, 30%\)\)\) \}/)
  assert.match(bars, /> \.r-select, [^{]+ \{ flex-shrink: var\(--r-give, 1\); min-inline-size: 64px \}/)
  assert.match(sheet, /\.r-select select \{ [^}]*overflow: clip \}/) // or the hidden end of a long choice widens the page in WebKit 17.4
  assert.match(bars, /:where\(:has\(> \.r-segments, > \.rd-control-host > \.r-segments\)\) \{ --r-give: 9999 \}/, 'only beside segments')
  assert.match(bars, /> \.rd-search \{ flex: 1 var\(--r-give, 1\) auto \}/, 'also with a class of the host')
  assert.match(css('dialog.css'), /\.ui-dialog \.r-toolbar > \.r-search \{ flex: 0 var\(--r-give, 1\) 320px;/)
  assert.match(css('tree.css'), /:has\(> \.r-select, > \.r-segments, [^{]+ > \.r-search \{ min-inline-size: var\(--r-field-least, min\(140px, max\(88px, 30%\)\)\) \}/)
  assert.match(sheet, /:where\(\.r-toolbar, \.r-controls, \.rd-control-host\) > \.r-segments[^{]+ \{ min-inline-size: 0; max-inline-size: 100%; overflow-x: auto;/)
  // Beside a field the bar has a second row by its own width, not by that of the window. A path gives way too.
  assert.equal(bars.split('flex-wrap: wrap').length, 3)
  assert.equal(bars.split(':has(> .r-search):not(.ui-dialog *)').length, 3, 'a dialog has rules of its own')
  assert.match(bars, /--r-segments-flex: 9999 1 120px/)
  assert.match(bars, /--r-path-start: 200px; --r-path-grow: 9999;/, 'a row of its own beside a field')
  // A least width as min-inline-size stretched a short path (2.65.0 to 2.67.0). As the given width beside min-width: auto it never does.
  const way = bars.match(/> \.rk-path \{([^}]*)\}/)[1]
  assert.match(way, /flex: var\(--r-path-grow, 0\) 1 var\(--r-path-start, max-content\); inline-size: var\(--r-path-least, min\(140px, 40%\)\); min-inline-size: auto;/)
  assert.match(bars, /--r-row-gap: 8px/, 'its rows are as far apart as those of other bars')
  const handed = new Set(bars.match(/--r-[a-z-]+(?=:)/g)), reset = bars.match(/\.rx2 \.r-toolbar \{ (--r-give: initial[^}]*)\}/)[1]
  for (const name of handed) assert.ok(reset.includes(name + ': initial'), name + ' would reach a bar in the popover of a bar')
  // A rule of the host with one class of its own wins over each of these: without :where() they weigh two classes.
  const plain = text => { let out = '', depth = 0; for (let i = 0; i < text.length; i++) { if (!depth && text.startsWith(':where(', i)) { depth = 1; i += 6; continue } if (depth) { depth += text[i] === '(' ? 1 : text[i] === ')' ? -1 : 0; continue } out += text[i] } return out }
  for (const [, list] of bars.replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    for (const selector of plain(list).split(',')) assert.equal((selector.match(/[.:[]/g) ?? []).length <= 2, true, selector.trim())
  }
  assert.match(css('react.css'), /\.rd-control-host:where\(:not\(\.r-toolbar > \*\)\) \{ min-width: 0; max-width: 100% \}/, 'the order of the two files does not matter')
  assert.match(css('ui.css'), /\.r-toolbar > \.rk-path > :not\(:last-child\) \{ flex-shrink: 100000;/, 'the last step keeps its whole name while the others have room')
})

test('joined buttons are as high as their bar, on touch too, and a card keeps its look', () => {
  const sheet = css('ui.css'), rules = sheet.slice(sheet.indexOf('/* The bar over a file: buttons with a soft fill'), sheet.indexOf('/* The whole path in a popover'))
  assert.match(rules, /:where\(\.rx2\) \.rk-joined \{ --rk-h: max\(32px, var\(--ui-control\)\); --rk-press: initial \}/)
  assert.doesNotMatch(rules, /min-height: (28|32)px|min-width: (28|31|32)px/, 'sizes come from the height')
  assert.match(sheet, /& \.rk-joined:not\(\[popover\] \*, dialog \*\) \{ --rk-h: var\(--ui-bar-h\) \}/)
  assert.match(css('tree.css'), /\.rk-joined:not\(\[popover\] \*\) \{ --rk-h: var\(--ui-bar-h\) \}/)
  assert.match(rules, /width: max\(24px, var\(--rk-h\) - 8px\)/, 'the arrow is never narrower than 24')
  const card = css('resource-card.css')
  assert.match(card, /\.ui-resource-actions \{ --ui-card-press: max\(28px, var\(--ui-control\)\) \}/)
  assert.match(card, /\.ui-resource-actions > \.rk-joined \{ --rk-h: 32px; --rk-press: calc\(\(28px - var\(--ui-card-press\)\) \/ 2\) 0; min-height: 28px/)
  // Icon and word in one weigh more than a card's own rules: they take the height and the press area by name.
  assert.match(rules, /inset: var\(--rk-press, -2px\)/)
  assert.match(card, /\.r-button\.r-only\[data-tone=capsule\]::after \{ inset: 0 \}/)
  for (const file of ['resource-card.css', 'thread.css']) assert.match(css(file), /\.r-button\.r-only:where\(:not\(\[data-tone=capsule\]\)\) \{ --ui-control: 36px/, file)
})

test('joined buttons: only words with an arrow after them stand nearer to their end', () => {
  page()
  assert.deepEqual([ui.button('Turn', { after: 'chevronDown' }), ui.button('Open', { glyph: 'external' }), ui.button('Open')].map(b => b.dataset.after), ['', undefined, undefined])
  assert.match(css('ui.css'), /& > \* > \.r-button:where\(:not\(\.r-only\)\) \{ padding-inline: 12px \}\n[^\n]*\[data-after\]:not\(\.r-only\)\) \{ padding-inline: 12\.5px 5\.5px \}/)
})

test('tab strip: a pressed capsule beside the tabs keeps its blue', () => {
  assert.match(css('tab-strip.css'), /\.ui-tab-side > \.r-button\.r-only\[aria-pressed=true\]:not\(\[data-tone=capsule\]\) \{ background/)
})

test('a path in a popover: a long name breaks inside its step', () => {
  assert.match(css('ui.css'), /\.rs-card \.rk-path > \* > \.r-button\.r-button \{ max-width: 100%;[^}]*white-space: normal; overflow-wrap: anywhere;/)
})

test('solid and primary buttons: the detail, a pressed one and the fade under the pointer can be read', { skip: domAt ? false : 'jsdom not found: set UI_DEPS' }, () => {
  const { JSDOM } = createRequire(domAt + '/jsdom/package.json')('jsdom'), sheet = css('ui.css')
  assert.ok(sheet.includes('.rx2 :where(.r-button:is([data-tone=solid], [data-tone=primary])) > .r-button-detail { color: inherit }'), 'as heavy as the rule it replaces')
  assert.match(sheet, /\[aria-pressed=true\] \{ background: var\(--rx-selected\) \}\n\.rx2 \.r-button\[aria-pressed=true\]:where\(\[data-tone=solid\], \[data-tone=primary\]\) \{ color: var\(--ui-ink\) \}/)
  assert.ok(Number(sheet.match(/\[data-tone=primary\]\):hover \{ opacity: ([\d.]+) \}/)[1]) >= .91)
  // The main button in the head of a page has a colour of its own, but not on the surface of a pressed one.
  const doc = new JSDOM('<div class="rx2"><div class="ui-page-top"><button class="r-button" data-tone="solid" data-size="medium"></button><button class="r-button" data-tone="solid" data-size="medium" aria-pressed="true"></button></div></div>').window.document
  const own = [...css('page.css').matchAll(/^(\.rx2 \.ui-page-top [^{}\n]*) \{([^}]*[ ;]color:[^}]*)\}/gm)].map(([, rule]) => rule)
  assert.deepEqual([...doc.querySelectorAll('button')].map(b => own.some(rule => b.matches(rule))), [true, false])
  // Its icon buttons are quiet, but not one with a colour: the sign would be gone on the fill.
  const head = new JSDOM('<div class="rx2"><div class="ui-page-top"><div class="ui-page-actions">' + ['neutral', 'solid', 'primary'].flatMap(tone => ['medium', 'large'].map(size => `<button class="r-button r-only" data-tone="${tone}" data-size="${size}"></button>`)).join('') + '</div></div></div>').window.document
  const quiet = [...css('page.css').matchAll(/^(\.rx2 [^{}\n]*) \{[^}]*[ ;]color: var\(--ui-tertiary\)/gm)].map(([, rule]) => rule)
  assert.deepEqual([...head.querySelectorAll('button')].map(b => quiet.some(rule => b.matches(rule))), [true, true, false, false, false, false])
})

test('title bar without a sidebar: tight button groups, a marked bar under the window buttons', async () => {
  page()
  const { buttonGroup } = await import('./ui/lib/blocks.js')
  const pair = buttonGroup('History', [ui.iconButton('Back', 'chevronLeft'), ui.iconButton('Forward', 'chevronRight')], { tight: true })
  const lead = buttonGroup('Window', [ui.iconButton('Show sidebar', 'panelLeft'), pair], { tight: true })
  assert.equal(lead.getAttribute('data-tight'), '')
  assert.equal(lead.getAttribute('role'), 'group')
  assert.equal(buttonGroup('Plain', []).hasAttribute('data-tight'), false)
  assert.match(css('blocks.css'), /\.rk-group\[data-tight\] \{[^}]*gap: 2px; padding-inline: 2px; margin-inline-start: -2px;/)
  assert.match(css('blocks.css'), /\.rk-group\[data-tight\] > \.rk-group\[data-tight\] \{ gap: 0; padding: 0; margin: 0; \}/)
  // The bar of a pane keeps the space only when it says so and the window has no sidebar; the line of a docked body is taken off.
  assert.match(css('ui.css'), /\.r-window\[data-window-controls\] > \.r-window-body:only-child \.r-toolbar\[data-window-controls\] \{ padding-inline-start: calc\(var\(--ui-window-controls\) - var\(--r-dock-line, 0px\)\) \}/)
  assert.match(css('pane-group.css'), /\.r-button\[aria-haspopup\]:is\(:first-child, \.rk-group:first-child \+ \*\)/)
})

test('notice text keeps its line breaks; the search window places its field and tools as measured', () => {
  assert.match(css('ui.css'), /\.r-callout p \{[^}]*white-space: pre-wrap/)
  const spot = css('spotlight.css')
  assert.match(spot, /\.r-spot-query \{[^}]*margin: 4px 0 -1px;[^}]*height: 47px;/)
  assert.match(spot, /\.r-spot-query \{[^}]*background: linear-gradient\(var\(--spot-stroke\), var\(--spot-stroke\)\) 0 calc\(100% - 1px\) \/ 100% 1px no-repeat/)
  assert.match(spot, /\.r-spotlight \.r-spot-tools > \* \{ flex: none; height: 28px; min-height: 28px \}/)
  // A tab is 33 high, its fill a layer over the upper 32: a transparent line below, the fill on ::before.
  assert.match(spot, /\.r-spot-filters button \{[^}]*height: 33px;[^}]*border-bottom: 1px solid #0000;[^}]*background: none;/)
  assert.match(spot, /\.r-spot-filters button\[aria-selected="true"\]::before, \.rx2 \.r-spot-row\[aria-selected="true"\] \{ background: var\(--spot-active\); \}/)
  assert.match(spot, /\.r-spot-tools \.r-button \{ gap: 4px; padding-inline: 9px 10px;[^}]*letter-spacing: 0 \}/)
})

test('sidebar as measured: list fade, a toggle that is on, rows and row buttons under the pointer', () => {
  const sheet = css('ui.css')
  // The fade of the list follows the measured curve and ends at the edge.
  assert.ok(sheet.includes('mask-image: linear-gradient(to top, #0000, #00000008 calc(var(--r-more) * 2.75px), #00000027 calc(var(--r-more) * 5.75px), #00000040 calc(var(--r-more) * 7.75px), #000000b7 calc(var(--r-more) * 15.75px), #000 calc(var(--r-more) * 20.5px));'))
  assert.match(sheet, /@property --r-more \{[^}]*initial-value: 1 \}/, 'an engine without scroll timelines keeps the fade')
  assert.match(sheet, /@supports \(animation-timeline: scroll\(\)\) \{\s*\.rx2 \.r-nav-scroll \{\s*--r-more: 0;/, 'the fade goes at the end of the list')
  assert.match(sheet, /\.r-sidebar > \.r-toolbar \.r-button\.r-only\[aria-pressed=true\] \{ border-radius: 50%; background: color-mix\(in srgb, #2e83ff 13%, transparent\); color: light-dark\(var\(--ui-blue\), var\(--ui-accent\)\) \}/)
  // No fill under the pointer for a row of a list in a sidebar; the selected row keeps its fill.
  assert.match(sheet, /\.r-sidebar :is\(\.r-nav-list, \.r-nav-item:where\(:not\(\[data-beside\]\)\)\) > \.r-nav:not\(\[aria-current\], \[aria-pressed=true\], :disabled\):hover \{ background: var\(--ui-row-hover, none\) \}/)
  // The name has a value in a second sidebar only (ui-second-sidebar.test.mjs): the sidebar of the window gets no fill.
  assert.doesNotMatch(readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8'), /--ui-row-hover/)
  assert.match(sheet, /\.r-nav-actions > \.r-button \{ --ui-control: 20px; border-radius: 50%;/)
  assert.match(sheet, /\.r-nav-actions > \.r-button:not\(:disabled\):hover \{ box-shadow: inset 0 0 0 100px var\(--ui-row-on\); color: var\(--ui-ink\) \}/)
})

test('tall rows of a list in a page: a form of navList and navSection, and an arrow after what stands at the end', () => {
  page()
  const open = () => {}, row = (options, name = 'About page') => ui.navRow(name, 'fileCode', false, open, options)
  const list = ui.navList({ rows: 'tall', place: 'page' }, row({ detail: 'A page' }), null, row({}))
  assert.deepEqual([list.className, list.dataset.rows, list.dataset.place, list.children.length], ['r-nav-list', 'tall', 'page', 2])
  assert.deepEqual([ui.navList(row({})).dataset.rows, ui.navList(row({})).children.length, ui.navList().children.length], [undefined, 1, 0], 'without options as before')
  const section = ui.navSection('Pages', { rows: 'tall', place: 'page' }, row({}))
  assert.deepEqual([section.dataset.rows, section.dataset.place], ['tall', 'page'])
  // A short text and the arrow stand together at the end, the arrow last.
  const both = row({ detail: 'A page', end: '14:31', more: 'end' }), end = both.children[both.children.length - 1]
  assert.equal(end.className, 'r-nav-after')
  assert.equal(end.childNodes.length, 2)
  assert.equal(end.childNodes[1].getAttribute('width'), '16')
  assert.deepEqual([both.dataset.arrow, both.dataset.more, both.getAttribute('aria-label')], ['', undefined, 'About page, A page, 14:31'])
  const alone = row({ more: 'end' })
  assert.deepEqual([alone.dataset.parts, alone.children[alone.children.length - 1].childNodes.length], ['end', 1])
  const before = row({ more: true, end: '14:31' })
  assert.deepEqual([before.dataset.more, before.dataset.arrow], ['', undefined], 'the arrow after the text is as before')
  const sheet = css('ui.css'), at = sheet.indexOf('.rx2 .r-nav:where(:is(.r-nav-list[data-rows=tall]'), rule = sheet.slice(at, sheet.indexOf('\n}', at))
  assert.ok(at > sheet.indexOf('.rx2 .r-nav {'), 'after the row it changes, with the same weight')
  assert.match(rule, /--ui-row: 44px; --r-row-pad: 6px;[^}]*--ui-tertiary: var\(--ui-subtle\);\s*padding-inline: 10px;/)
  assert.match(rule, /> svg \{ color: var\(--ui-subtle\) \}/)
  assert.doesNotMatch(rule, /background|hover/, 'fills are those of every row in a page')
  // No line for tall rows, nor for a list or section that is given place. One that a host marks by hand keeps the line of data-place.
  assert.match(sheet, /&:where\(\[data-rows=tall\]:not\(\[data-line\]\)\) \{ border-width: 0 \}/)
  assert.doesNotMatch(sheet, /&:where\(\.r-nav-(list|section)/)
  assert.deepEqual([list.dataset.line, section.dataset.line, ui.navList({ place: 'page' }, row({})).dataset.line, ui.navList(row({})).dataset.line], ['none', 'none', 'none', undefined])
  // The dock has a place too, and is no list.
  assert.deepEqual([ui.composerDock({ place: 'middle' }).dataset.place, ui.composerDock({ place: 'middle' }).dataset.line], ['middle', undefined])
  // Whatever is true but not 'end' is the arrow after the text, as before.
  const count = row({ more: 1 })
  assert.deepEqual([count.dataset.more, count.children[count.children.length - 1].childNodes[0].getAttribute('width')], ['', '12'])
  assert.match(sheet, /\.r-nav\[data-arrow\]:dir\(rtl\) > \.r-nav-after > svg:last-child \{ transform: scaleX\(-1\) \}/)
})

test('a table fades at its end only while more columns follow', () => {
  const sheet = css('markdown.css')
  assert.ok(sheet.includes('mask-image: linear-gradient(to var(--ui-md-from), #0000, #000 16px) }'), 'an engine without scroll timelines keeps a short fade')
  assert.match(sheet, /@supports \(animation-timeline: scroll\(\)\) \{\s*\.ui-md-table \{\s*--r-more: 0;\s*mask-image: linear-gradient\(to var\(--ui-md-from\), rgb\(0 0 0 \/ calc\(1 - var\(--r-more\)\)\), #000 96px\);[^}]*animation-timeline: scroll\(self inline\)/, 'one that fits has none')
  assert.match(sheet, /\.ui-md-table \{ --ui-md-from: left;[^}]*\}\n\.ui-md-table:dir\(rtl\) \{ --ui-md-from: right \}/, 'the end is on the left in right-to-left text')
})

test('the columns of a table: the text a cell shows says how wide it may become, and a document has no least width', async () => {
  // Measured on the 17 tables of the document in the document panel: 34 column starts, half a pixel off on average.
  const { parse, render } = await import('./ui/lib/markdown.js'), found = [], h = (tag, props, ...kids) => { if (tag === 'td') found.push(props['data-long']); return kids }
  const cells = ['a'.repeat(40), 'a'.repeat(41), 'a'.repeat(100), 'a'.repeat(101), 'a'.repeat(150), 'a'.repeat(151), '`' + 'a'.repeat(20) + '` **' + 'b'.repeat(19) + '**']
  for (const block of parse('| A |\n|---|\n' + cells.map(text => '| ' + text + ' |').join('\n'))) render(block, h)
  assert.deepEqual(found, [undefined, '', '', 'more', 'more', 'most', undefined], 'marks are not counted')
  const sheet = css('markdown.css')
  assert.match(sheet, /min-inline-size: 128px; max-inline-size: 192px;/)
  assert.match(sheet, /\[data-long\] \{ max-inline-size: 256px \}\n[^\n]*\[data-long=more\] \{ max-inline-size: 384px \}\n[^\n]*\[data-long=most\] \{ max-inline-size: 576px \}/)
  assert.match(css('markdown-view.css'), /\.ui-markdown-sheet \.ui-md td \{ min-inline-size: 0; overflow-wrap: break-word \}\n\.ui-markdown-sheet \.ui-md :is\(th, td\) code \{ overflow-wrap: anywhere \}/, 'a word is never broken to make a column narrower, code is')
})

test('weights of an answer as measured: headings and table heads, a quote, links of a chat', () => {
  const sheet = css('markdown.css')
  assert.match(sheet, /\.ui-md h6 \{ font: 600 15\.75px\/24\.5px/)
  assert.match(sheet, /\.ui-md th \{[^}]*font-weight: 600 \}/)
  assert.match(sheet, /\[data-look=chat\] \.ui-md a \{[^}]*font-weight: 500;/)
})

test('small rows of a summary: a form of navSection, a colour for the icon and an arrow after the text', () => {
  page()
  assert.equal(ui.navSection('Outputs', { rows: 'small' }, ui.navRow('One')).dataset.rows, 'small')
  assert.match(readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8'), /> \.r-nav-list > \.r-nav:not\(\[data-more\]\) \+ \.r-nav\[data-more\] \{ margin-block-start: -2px \}/, 'the first row that opens more stands right under the plain row before it, the next ones do not')
  // The rule for controls in one bar counts six classes for a field and for a button. These count more, so the ends stay round.
  for (const end of ['.r-field', '.r-button[data-tone=capsule]']) assert.match(css('ui.css'), new RegExp('\\.r-toolbar\\.r-toolbar:has\\(> \\.r-field\\)[^{}]*> ' + end.replace(/[.[\]]/g, '\\$&') + '(?:,[^{}]*)? \\{ border-radius: var\\(--ui-pill\\) \\}'))
  assert.match(css('ui.css'), /> \.r-field \{ flex: 1; width: auto; border-color: #0000;/, 'with forced colours the address keeps an edge')
  const heading = document.createElement('strong')
  assert.deepEqual([ui.toolbar('Notes.md', ui.spacer()), ui.toolbar(' ', null, heading), ui.toolbar(ui.spacer(), 'End'), ui.toolbar(ui.button('Open')), ui.toolbar()].map(bar => bar.dataset.named), ['', '', undefined, undefined, undefined], 'only a bar that starts with a name is one over a document')
  assert.equal(ui.toolbar('', 'Name').dataset.named, '', 'empty words before the name do not count')
  assert.match(css('ui.css'), /\[data-named\]:has\([^{]*\{ --r-bar-start: 20px;/)
  assert.match(css('ui.css'), /max\(var\(--r-bar-start, var\(--ui-pad\)\), calc\(var\(--ui-window-controls\)/, 'the name starts there beside a sidebar too, in a window with window buttons')
  assert.ok(css('ui.css').includes('.rx2 .r-toolbar.r-toolbar[data-named]:has(> :is(.r-button[data-tone=capsule], .rk-joined)) {') && !css('ui.css').includes('.r-spacer:first-child'))
  assert.deepEqual([ui.iconButton('Choose', 'chevronDown'), ui.iconButton('More', 'more'), ui.button('Open', { glyph: 'chevronDown' })].map(el => el.dataset.arrow), ['', undefined, undefined])
  assert.equal(css('ui.css').split('& .r-only.r-only').length, css('ui.css').split(/& (?:\.r-only){2,3}:not\(\[data-arrow\]\)/).length, 'an arrow in a group of icons and words stays narrow and quiet')
  assert.match(css('surfaces.css'), /has\(> \.r-nav-section\[data-rows=small\]\) \{ padding: 9px 0; border-color: transparent; box-shadow: var\(--ui-menu-shadow\); \}/, 'its card has the line of a menu')
  assert.equal(ui.navSection('Projects', ui.navRow('One')).dataset.rows, undefined)
  const row = ui.navRow('Files', 'file', false, undefined, { color: '#68c4ff', more: true, quiet: true })
  assert.equal(row.dataset.quiet, '')
  assert.equal(row.dataset.more, '')
  assert.equal(row.dataset.parts, 'end')
  assert.ok(row.children[0].style.color)
  const plain = ui.navRow('Files', 'file')
  assert.equal(plain.dataset.more, undefined)
  assert.ok(!plain.children[0].style?.color)
})

test('a quote is full strength beside a rounded bar, and a one-row composer leaves more room under the conversation', () => {
  assert.match(css('markdown.css'), /\.ui-md blockquote \{[^}]*padding-inline-start: 21px; font-weight: 400 \}/)
  assert.match(css('markdown.css'), /\.ui-md blockquote::before \{[^}]*inline-size: 3\.5px/)
  // Code in a line has the line height of the text, so it adds a point to its line and not more.
  assert.match(css('markdown.css'), /\.ui-md :not\(pre\) > code \{[^}]*font: 400 \.92em\/22\.75px /)
  assert.match(css('thread.css'), /\.ui-thread:has\(\+ \.r-dock > \.r-prompt\[data-row\]\) \{ --ui-thread-tail: 46px \}/)
})

test('a popover that fills the side: under more contrast the lines between its sections are as strong as elsewhere', () => {
  const sheet = css('surfaces.css'), usual = sheet.search(/\.rs-card\[data-fill\] \{[^}]*--rs-rule: light-dark\(/)
  const more = sheet.search(/@media \(prefers-contrast: more\) \{ \.rs-card\[data-fill\] \{ --rs-rule: var\(--ui-hairline\) \} \}/)
  assert.ok(usual >= 0 && more > usual, 'after the usual rule, which has the same weight')
})

test('a popover that fills the side starts under its button or the buttons it is joined with, and has a line between its sections', () => {
  const js = readFileSync(new URL('./ui/lib/surfaces.js', import.meta.url), 'utf8')
  assert.match(js, /if \(fill\) panel\.dataset\.fill = ''/)
  assert.match(js, /fill && trigger\.closest\('\.rk-joined'\) \|\| trigger/)
  // The line between the sections is the one under the head of a panel: one rule for both.
  assert.match(css('surfaces.css'), /\.rs-card:is\(\[data-fill\], \[data-panel\]\) > :not\(\.rs-header\) \{[^}]*border-block-start: 1px solid/)
  assert.match(css('surfaces.css'), /\.rs-card\[data-fill\] \{[^}]*border-color: transparent; box-shadow: var\(--ui-menu-shadow\)/, 'its line stands outside, as on a menu')
  assert.match(css('surfaces.css'), /\[data-component=Popover\]:has\(> \.rs-card\[data-fill\]\) > \.r-button \{ --ui-open: transparent/, 'its button has no fill while it is open')
  assert.match(css('ui.css'), /\.rk-joined > :has\(> \.r-button\) \{ border-radius: inherit \}/, 'a joined button keeps its round ends inside the part that holds its menu')
})

test('a popover may stay open beside the work: only its button and Escape close it', () => {
  const js = css('surfaces.js')
  assert.match(js, /if \(stay\) panel\.popover = 'manual'/)
  assert.match(js, /stay = false \} = \{\}/)
})

test('no file of the library holds a merge mark', () => {
  const lib = new URL('./ui/lib/', import.meta.url)
  for (const file of readdirSync(lib).filter(f => /\.(css|js|ts|md|json)$/.test(f))) {
    assert.doesNotMatch(readFileSync(new URL(file, lib), 'utf8'), /^(<{7}|>{7}|={7}$)/m, file)
  }
})

// Ink at a strength over a ground, both grey, as a browser rounds it. The measured greys are those of the dark theme, whose ink is white.
const over = (ground, percent) => Math.round(ground + (255 - ground) * percent / 100)
test('lines in dark have the measured greys', () => {
  const read = file => readFileSync(new URL('ui/lib/' + file, import.meta.url), 'utf8'), tokens = read('tokens.css'), dark = name => {
    const line = tokens.split('\n').find(row => row.startsWith('  --' + name + ':')) ?? '', all = [...line.matchAll(/var\(--ui-ink\) ([\d.]+)%/g)]
    return +all.at(-1)[1]
  }
  // A field in a dialog, a box of long text on the page, a card over the page.
  assert.deepEqual([0x2d, 0x18, 0x17].map(ground => over(ground, dark('ui-strong-stroke'))), [0x4d, 0x3c, 0x3b])
  // The edge of a command lies over its own fill.
  assert.equal(over(over(0x18, dark('ui-shell')), dark('ui-shell-edge')), 0x4c)
  // The button on a card of changed files has the common hairline over its fill.
  assert.match(read('thread.css'), /\.ui-files-action:not\(:has\(svg\)\) \{ border-color: light-dark\(color-mix\(in srgb, var\(--ui-ink\) 11%, transparent\), var\(--ui-hairline\)\);/)
  assert.equal(over(0x29, dark('ui-hairline')), 0x3b)
  // With more contrast asked for, each keeps the stronger line it had.
  const more = tokens.slice(tokens.indexOf('@media (prefers-contrast: more)')).split('\n}')[0]
  for (const [name, percent] of [['strong-stroke', '17'], ['shell-edge', '22.5']]) assert.ok(more.includes(`--ui-${name}: color-mix(in srgb, var(--ui-ink) ${percent}%, transparent)`), name)
  assert.match(read('thread.css'), /@media \(prefers-contrast: more\) \{ \.ui-thread \.ui-files-action:not\(:has\(svg\)\) \{ border-color: color-mix\(in srgb, var\(--ui-ink\) 11%, transparent\) \} \}/)
})

test('the page of a file: the space after a word has to fit in the cells of a table too, not in a heading', () => {
  const css = readFileSync(new URL('./ui/lib/markdown-view.css', import.meta.url), 'utf8')
  // A cell of 104 breaks before a word that ends at 100.6; a heading of 261 keeps one that ends at 256.3.
  assert.match(css, /\.ui-markdown-file \.ui-md-block > :not\(pre, h3, h4, h5, h6\) \{ white-space: break-spaces \}/)
})

test('a path starts and ends 10 inside its capsule', () => {
  assert.match(css('ui.css'), /\n\.rx2 \.rk-path \{ min-width: 0; padding-inline: 10px \}/)
})
