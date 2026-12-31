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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-search-button-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('searchButton is a button with the words and the key of a search field, and a sign alone when compact', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { searchButton } = await load('search-button')
    const pressed = []
    const view = searchButton({ keys: 'Meta+K', action: 'search.open', onPress: (...args) => pressed.push(args) })
    document.querySelector('main').append(view)
    assert.deepEqual([view.tagName, view.type, view.className, view.getAttribute('aria-label'), view.title, view.getAttribute('aria-keyshortcuts'), view.dataset.action, view.hasAttribute('data-compact')],
      ['BUTTON', 'button', 'ui-search-button', 'Search or jump to…', 'Search or jump to… (⌘K)', 'Meta+K', 'search.open', false])
    assert.deepEqual([...view.children].map(el => [el.tagName.toLowerCase(), el.getAttribute('class'), el.textContent]), [['svg', null, ''], ['span', 'ui-search-button-text', 'Search or jump to…'], ['kbd', 'ui-search-button-key', '⌘K']])
    assert.equal(view.firstChild.getAttribute('width'), '12')
    view.click()
    assert.deepEqual(pressed, [[{ action: 'search.open', args: undefined }]])
    // Narrow: the sign alone, with the same name and tooltip.
    view.update({ compact: true, label: 'Search settings', shortcut: '', action: undefined })
    await tick()
    assert.deepEqual([view.dataset.compact, view.children.length, view.firstChild.getAttribute('width'), view.getAttribute('aria-label'), view.title, view.hasAttribute('data-action')], ['', 1, '16', 'Search settings', 'Search settings', false])
    view.click()
    assert.deepEqual(pressed[1], [])
    view.update({ disabled: true })
    await tick()
    view.click()
    assert.equal(pressed.length, 2)
    view.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('SearchButton: the React form is the same markup, and the styles are the field of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { SearchButton } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(SearchButton, {}))
  assert.match(html, /^<button type="button" class="ui-search-button" tabindex="0" aria-label="Search or jump to…" title="Search or jump to… \(⌘K\)"><svg[^]*<\/svg><span class="ui-search-button-text">Search or jump to…<\/span><kbd class="ui-search-button-key" dir="ltr" aria-hidden="true">⌘K<\/kbd><\/button>$/)
  const css = read('search-button.css')
  assert.match(css, /\.ui-search-button \{[^}]*gap: 7px; flex: 0 1 260px; inline-size: 260px; min-inline-size: 120px; max-inline-size: 300px; block-size: 28px; padding-inline: 10px; border-radius: 9px; background: var\(--rx-panel\); color: var\(--rx-muted\); font: 400 13px\/16px var\(--ui-font\)/)
  assert.match(css, /\.ui-search-button:not\(:disabled\):hover \{ background: var\(--rx-hover\) \}/)
  assert.match(css, /\.ui-search-button-key \{[^}]*color: var\(--rx-dim\); font: 510 11px\/16px var\(--ui-font\)/)
  assert.match(css, /\.ui-search-button\[data-compact\] \{[^}]*inline-size: 28px; min-inline-size: 28px; padding: 0; background: none/)
  const pkg = JSON.parse(read('package.json'))
  assert.deepEqual(pkg.exports['./search-button'], { types: './search-button.d.ts', default: './search-button.js' })
})
