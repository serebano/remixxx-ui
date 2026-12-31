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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-panel-badge-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const css = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8')
const rule = selector => css.split('\n').find(line => line.startsWith(selector + ' {')) ?? ''

test('panel takes its room and its tone as options, and a plain panel stays as it was', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = globalThis.document
  try {
    globalThis.document = window.document
    const { panel } = await load('index')
    const plain = panel('Rows'), asked = panel({ pad: 'tight', tone: 'warning' }, 'One request waits')
    assert.deepEqual([plain.dataset.pad, plain.dataset.tone, plain.textContent], [undefined, undefined, 'Rows'])
    assert.deepEqual([asked.dataset.pad, asked.dataset.tone, asked.textContent, asked.className], ['tight', 'warning', 'One request waits', 'r-panel'])
    assert.equal(panel({ pad: 'even', tone: 'side' }).dataset.tone, 'side')
  } finally { globalThis.document = old }
})

test('the styles of the panel hold the three paddings and the two tones once', () => {
  assert.match(rule('.rx2 .r-panel[data-pad=tight]'), /padding: 10px 16px/)
  assert.match(rule('.rx2 .r-panel[data-pad=even]'), /padding: 14px/)
  assert.match(rule('.rx2 .r-panel[data-pad=roomy]'), /padding: 16px/)
  assert.match(rule('.rx2 .r-panel[data-tone=side]'), /background: var\(--rx-side\)/)
  // The words of a warning panel keep the colour of the page: only the fill and the frame are yellow.
  assert.match(rule('.rx2 .r-panel[data-tone=warning]'), /color: inherit;.*--rx-warn\) 12%.*border-color:.*--rx-warn\) 45%/)
})

test('badge has an accent tone, a code form and a plain form, in the DOM and in React', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = globalThis.document
  try {
    globalThis.document = window.document
    const { badge } = await load('index')
    const role = badge('Admin', 'accent'), code = badge('K7Q2M9', 'code'), state = badge('Online', 'success', { dot: true, plain: true })
    assert.deepEqual([role.dataset.tone, code.dataset.tone, code.textContent, state.dataset.plain, 'plain' in badge('New').dataset], ['accent', 'code', 'K7Q2M9', '', false])
    const React = need('react'), { renderToStaticMarkup } = need('react-dom/server'), { Badge } = await load('react')
    const html = renderToStaticMarkup(React.createElement(Badge, { tone: 'code', plain: true, wrap: 'lines' }, 'K7Q2M9'))
    assert.match(html, /class="r-badge"/); assert.match(html, /data-tone="code"/); assert.match(html, /data-plain=""/); assert.match(html, /data-wrap="lines"/)
    assert.doesNotMatch(renderToStaticMarkup(React.createElement(Badge, null, 'New')), /data-plain|data-wrap/)
  } finally { globalThis.document = old }
  assert.match(rule('.rx2 .r-badge[data-tone=accent]'), /--rx-link\) 20%.*color: var\(--rx-link\)/)
  assert.match(rule('.rx2 .r-badge[data-tone=code]'), /font: 600 16px\/1 var\(--ui-code\); letter-spacing: \.3em/)
  assert.match(rule('.rx2 .r-badge[data-plain]'), /padding: 0; background: none; font: inherit; color: inherit/)
})

test('in a settings card, what is not a row stands on the line of the title', () => {
  const react = readFileSync(new URL('./ui/lib/react.css', import.meta.url), 'utf8')
  const inset = text => text.match(/padding(?:-inline)?: (?:0 )?(\d+px)/)?.[1]
  const title = react.split('\n').find(line => line.startsWith('.rx2 .r-panel.rd-settings[data-react-settings] > .rd-title {'))
  const at = react.indexOf('.rx2 .r-panel.rd-settings[data-react-settings] > .ui-share,')
  assert.notEqual(at, -1)
  const rest = react.slice(at, react.indexOf('}', at))
  assert.match(rest, /> div:has\(> :is\(\.ui-share, \.ui-resources\)\)/)
  for (const one of ['> .ui-resources,', '> [data-inset],']) assert(rest.includes(one), one)
  assert.equal(inset(rest.slice(rest.indexOf('{'))), inset(title.slice(title.indexOf('{'))))
  assert.equal(inset(title.slice(title.indexOf('{'))), '13px')
})

test('the card grid has a panel look: a filled box whose actions always show under the content', () => {
  const cards = readFileSync(new URL('./ui/lib/card-grid.css', import.meta.url), 'utf8')
  const of = selector => cards.split('\n').find(line => line.startsWith(selector + ' {')) ?? ''
  assert.match(of('.ui-cards[data-look=panel] .ui-card'), /min-block-size: 178px; padding: var\(--ui-pad, 16px\); border-radius: var\(--ui-card, 12px\); background: var\(--rx-panel/)
  assert.match(of('.ui-cards[data-look=panel] .ui-card-label'), /font: var\(--ui-title\)/)
  assert.match(of('.ui-cards[data-look=panel] .ui-card-actions'), /position: static; flex-direction: column;.*opacity: 1/)
  assert.match(readFileSync(new URL('./ui/lib/card-grid.d.ts', import.meta.url), 'utf8'), /look\?: 'frame' \| 'panel'/)
})
