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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-settings-look-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('segments and tabs can show the chosen one in the action colour', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { segmented } = await load('index')
    const items = [{ label: '24h', value: 'day' }, { label: '7d', value: 'week' }]
    assert.equal(segmented('Period', items, 'day').hasAttribute('data-tone'), false)
    const bar = segmented('Period', items, 'day', undefined, { tone: 'accent' })
    assert.deepEqual([bar.dataset.tone, bar.querySelector('[aria-pressed=true]').textContent], ['accent', '24h'])
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
  const React = need('react'), server = need('react-dom/server'), h = React.createElement
  const { Segments, PageTabs } = await load('react')
  const options = [{ id: 'day', label: '24h' }, { id: 'week', label: '7d' }]
  assert.match(server.renderToStaticMarkup(h(Segments, { label: 'Period', value: 'day', options, onChange() {}, tone: 'accent' })), /<div class="r-segments" role="group" aria-label="Period" data-component="Segmented" data-tone="accent">/)
  assert.match(server.renderToStaticMarkup(h(PageTabs, { label: 'Period', value: 'day', options, onChange() {}, tone: 'accent' })), /class="r-segments" role="group" aria-label="Period" data-component="Segmented" data-tone="accent"/)
  assert.doesNotMatch(server.renderToStaticMarkup(h(Segments, { label: 'Period', value: 'day', options, onChange() {} })), /data-tone="accent"/)
  const css = read('ui.css')
  for (const state of ['aria-pressed', 'aria-selected']) assert.ok(css.includes(`.rx2 .r-segments[data-tone=accent] > [${state}=true]`), state)
  assert.match(css, /\.rx2 \.r-segments\[data-tone=accent\] > \[aria-selected=true\] \{ color: #fff; background: var\(--rx-action\) \}/)
})

test('the settings card has the measures of the macOS app', () => {
  const css = read('react.css'), card = '.rx2 .r-panel.rd-settings[data-react-settings]'
  const rule = name => css.split('\n').find(line => line.includes(card + name + ' {')) ?? assert.fail(name)
  assert.match(rule(''), /padding: 0; border: 0; border-radius: 12px; background: var\(--rx-field\); box-shadow: inset 0 0 0 \.5px var\(--rx-rule\)/)
  assert.match(rule(' > .rd-title'), /min-block-size: 38px; padding: 0 13px; gap: 8px/)
  assert.match(rule(' > .rd-title > h3'), /font: 510 14px\/18px var\(--ui-font\)/)
  assert.match(rule(' .r-setting'), /min-block-size: 38px; padding: 8px 13px; gap: 10px; border-block-start: \.5px solid var\(--rx-rule\)/)
  assert.match(rule(' .r-setting-label'), /font: 510 13px\/16px var\(--ui-font\)/)
  assert.match(rule(' .r-setting-label > small'), /margin-block-start: 2px; color: var\(--rx-muted\); font: 400 12px\/15px/)
  assert.match(rule(' .r-setting .rd-setting-reset'), /min-inline-size: 48px;[^}]*font: 400 12px\/16px var\(--ui-font\); text-align: end/)
  assert.match(rule(' .r-setting .rd-setting-reset:disabled'), /color: var\(--rx-dim\); opacity: 1/)
  assert.match(rule(' .rd-setting-action:not(.z)'), /block-size: 24px; padding: 0 9px; border-radius: 8px; background: var\(--rx-panel\); box-shadow: inset 0 0 0 \.5px var\(--rx-selected\);[^}]*font: 510 12px\/16px/)
  assert.match(rule(' .r-setting .r-select:not([data-width=own], .r-controls *)'), /inline-size: auto; min-inline-size: 46px/)
  assert.match(rule(' .r-setting .r-select:not([data-width=own], .r-controls *) > select.r-field'), /field-sizing: content; block-size: 26px; border-radius: 8px/)
  assert.match(rule(' .r-setting > .r-button[data-tone=inline]'), /color: var\(--rx-link\); font: 400 12\.5px\/16px var\(--ui-font\); text-decoration: none/)
  assert.match(rule(' .r-setting[data-stack] textarea.r-field'), /inline-size: 100%; max-inline-size: none/)
})
