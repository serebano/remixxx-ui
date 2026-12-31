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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-metric-tiles-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

const items = [
  { id: 'requests', title: 'Requests', value: '4', note: 'Engine · retained log', keys: 'Meta+Alt+Shift+1' },
  { id: 'spend', title: 'API spend', value: '—', tint: 'gpu', action: 'overview.select', args: { metric: 1 } },
  { id: 'custom', title: 'Custom', value: '7', note: 'own colour', tint: '#123456' },
]

test('metricTiles are buttons with a dot, a figure and a note, and the host owns which one is chosen', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { metricTiles } = await load('metric-tiles')
    const chosen = []
    const view = metricTiles({ label: 'Metrics', items, selected: 'requests', onSelect: (...args) => chosen.push(args) })
    document.querySelector('main').append(view)
    assert.deepEqual([view.className, view.getAttribute('role'), view.getAttribute('aria-label'), view.firstChild.className], ['ui-metrics', 'group', 'Metrics', 'ui-metrics-grid'])
    const tiles = [...view.querySelectorAll('button.ui-metric')]
    assert.deepEqual(tiles.map(el => [el.dataset.metric, el.dataset.tint, el.getAttribute('aria-pressed'), el.style.getPropertyValue('--ui-metric-tint')]),
      [['requests', 'ram', 'true', ''], ['spend', 'gpu', 'false', ''], ['custom', undefined, 'false', '#123456']])
    assert.deepEqual([...tiles[0].children].map(el => [el.className, el.textContent]), [['ui-metric-title', 'Requests'], ['ui-metric-value', '4'], ['ui-metric-note', 'Engine · retained log']])
    assert.deepEqual([tiles[0].querySelector('.ui-metric-dot').getAttribute('aria-hidden'), tiles[0].getAttribute('aria-keyshortcuts'), tiles[1].children.length, tiles[1].dataset.action, tiles[1].dataset.args],
      ['true', 'Meta+Alt+Shift+1', 2, 'overview.select', '{"metric":1}'])
    tiles[1].click(); tiles[2].click()
    assert.deepEqual(chosen, [['spend', { action: 'overview.select', args: { metric: 1 } }], ['custom']])
    // A press reports; the chosen tile changes when the host says so, in place.
    assert.equal(tiles[0].getAttribute('aria-pressed'), 'true')
    view.update({ selected: 'spend' })
    await tick()
    assert.deepEqual([...view.querySelectorAll('button.ui-metric')].map(el => el.getAttribute('aria-pressed')), ['false', 'true', 'false'])
    assert.equal(view.querySelector('[data-metric=spend]'), tiles[1])
    view.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('MetricTiles: the React form is the same markup, and the styles are the tiles of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { MetricTiles } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(MetricTiles, { label: 'Metrics', selected: 'a', items: [{ id: 'a', title: 'Requests', value: '4', note: 'kept' }] }))
  assert.equal(html, '<div class="ui-metrics" role="group" aria-label="Metrics"><div class="ui-metrics-grid"><button type="button" class="ui-metric" data-metric="a" data-tint="ram" tabindex="0" aria-pressed="true">'
    + '<span class="ui-metric-title"><span class="ui-metric-dot" aria-hidden="true"></span>Requests</span><span class="ui-metric-value">4</span><span class="ui-metric-note">kept</span></button></div></div>')
  const css = read('metric-tiles.css')
  assert.match(css, /\.ui-metrics-grid \{ display: grid; grid-template-columns: repeat\(4, minmax\(0, 1fr\)\); gap: 10px \}/)
  assert.match(css, /@container \(width < 620px\) \{ \.ui-metrics-grid \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\) \} \}/)
  assert.match(css, /\.ui-metric \{[^}]*gap: 5px;[^}]*padding: 13px; border-radius: 13px; background: var\(--rx-field\)/)
  assert.match(css, /\.ui-metric\[aria-pressed=true\] \{ background: color-mix\(in srgb, var\(--rx-ram\) 10%, transparent\); box-shadow: inset 0 0 0 1px var\(--rx-ram\) \}/)
  assert.match(css, /\.ui-metric-dot \{[^}]*inline-size: 8px; block-size: 8px/)
  assert.match(css, /\.ui-metric-value \{ font: 510 27px\/32px var\(--ui-font\)/)
  assert.match(css, /\.ui-metric-note \{ color: var\(--rx-muted\); font: 400 10px\/13px/)
  for (const tint of ['gpu', 'cpu', 'orange']) assert.ok(css.includes(`.ui-metric[data-tint=${tint}] { --ui-metric-tint: var(--rx-${tint}) }`))
})
