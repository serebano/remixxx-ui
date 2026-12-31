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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-settings-fit-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('a number field and a range show the unit of their value', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { numberField, rangeField } = await load('desktop')
    const changed = []
    // Without a unit both are as they were.
    const bare = numberField('Timeout', { value: 25, min: 1, max: 90 })
    assert.deepEqual([bare.tagName, bare.className, bare.getAttribute('aria-label'), bare.dataset.component], ['INPUT', 'r-field rd-number', 'Timeout', 'NumberField'])
    assert.equal(rangeField('Opacity', { value: 100, min: 20, max: 100 }).querySelector('.rd-readout').textContent, '100')
    const box = numberField('Timeout', { value: 25, min: 1, max: 90, unit: 's', onChange: value => changed.push(value) })
    assert.deepEqual([box.tagName, box.className, box.dataset.component, box.input, [...box.children].map(el => el.className)], ['SPAN', 'rd-number-unit', 'NumberField', box.firstChild, ['r-field rd-number', 'rd-unit']])
    assert.deepEqual([box.input.type, box.input.value, box.input.getAttribute('aria-label'), box.lastChild.textContent, box.lastChild.getAttribute('aria-hidden')], ['number', '25', 'Timeout, s', 's', 'true'])
    box.input.value = '30'
    box.input.dispatchEvent(new window.Event('input', { bubbles: true }))
    assert.deepEqual(changed, [30])
    const range = rangeField('Opacity', { value: 100, min: 20, max: 100, unit: '%', onChange: value => changed.push(value) })
    const slider = range.querySelector('input'), readout = range.querySelector('.rd-readout')
    assert.deepEqual([readout.textContent, slider.getAttribute('aria-valuetext')], ['100%', '100%'])
    slider.value = '60'
    slider.dispatchEvent(new window.Event('input', { bubbles: true }))
    assert.deepEqual([readout.textContent, slider.getAttribute('aria-valuetext'), changed], ['60%', '60%', [30, 60]])
    // A unit of letters stands apart from the number.
    assert.equal(rangeField('Wait', { value: 25, min: 1, max: 90, unit: 's' }).querySelector('.rd-readout').textContent, '25 s')
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
})

test('a navigation section can show its chevron while open', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { navSection } = await load('index')
    assert.equal(navSection('Create').hasAttribute('data-chevron'), false)
    const open = navSection('Developer', { chevron: 'always' })
    assert.deepEqual([open.dataset.chevron, open.hasAttribute('data-collapsed'), open.querySelector('h3 > button > svg') !== null], ['always', false, true])
    assert.equal(navSection('Plain', { collapsible: false, chevron: 'always' }).hasAttribute('data-chevron'), false)
    const css = read('ui.css')
    assert.match(css, /\.rx2 \.r-nav-section\[data-chevron=always\]:not\(\[data-collapsed\]\) > h3 > button > svg \{ display: inline; margin-inline-start: 4px; vertical-align: -2px; color: var\(--ui-mark\); rotate: 90deg \}/)
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
})

test('React: a segment of an icon alone keeps its name, and a stacked row has its action on the line of its title', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server'), h = React.createElement
  const { Segments, RXSettingRow } = await load('react')
  const bar = server.renderToStaticMarkup(h(Segments, { label: 'Theme', value: 'dark', onChange() {}, options: [{ id: 'light', label: 'Light', glyph: 'sun', only: true }, { id: 'dark', label: 'Dark', glyph: 'moon', only: true }, { id: 'auto', label: 'System', glyph: 'monitor' }] }))
  const buttons = bar.match(/<button[^>]*>.*?<\/button>/g)
  assert.equal(buttons.length, 3)
  assert.match(buttons[0], /^<button type="button" class="r-button r-only" aria-label="Light" title="Light"[^>]*aria-pressed="false"><svg[^]*<\/svg><\/button>$/)
  assert.match(buttons[1], /class="r-button r-only" aria-label="Dark" title="Dark"[^>]*aria-pressed="true"/)
  // With its words a segment is as before: no name of its own, no tooltip.
  assert.match(buttons[2], /^<button type="button" class="r-button" data-component="Button"[^>]*><svg[^]*<\/svg>System<\/button>$/)
  const action = h('button', { type: 'button' }, 'Default')
  const stacked = server.renderToStaticMarkup(h(RXSettingRow, { label: 'System prompt', stacked: true, trailing: action }, h('textarea')))
  assert.equal(stacked, '<li class="r-setting" data-stack="true"><div class="rd-setting-head"><div class="r-setting-label">System prompt</div><button type="button">Default</button></div><div><textarea></textarea></div></li>')
  const side = server.renderToStaticMarkup(h(RXSettingRow, { label: 'Theme', trailing: action }, h('span')))
  assert.equal(side, '<li class="r-setting"><div class="r-setting-label">Theme</div><div class="rd-setting-control"><span></span></div><button type="button">Default</button></li>')
  assert.equal(server.renderToStaticMarkup(h(RXSettingRow, { label: 'Notes', stacked: true }, h('textarea'))), '<li class="r-setting" data-stack="true"><div class="r-setting-label">Notes</div><div><textarea></textarea></div></li>')
  assert.match(read('react.css'), /\.rd-setting-head \{ display: flex; align-items: center; gap: var\(--ui-gap\); min-inline-size: 0 \}/)
  const css = read('desktop.css')
  assert.match(css, /\.rx2 \.rd-number-unit \{[^}]*min-inline-size: 46px; block-size: 26px; padding-inline: 8px; border-radius: 8px; background: var\(--rx-panel\); box-shadow: inset 0 0 0 \.5px var\(--rx-selected\);[^}]*font: 400 12\.5px\/16px var\(--ui-font\)/)
})
