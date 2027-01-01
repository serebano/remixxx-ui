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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-machine-footer-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

const meters = [{ id: 'ram', label: 'RAM', fraction: 0.5, marker: 0.75, reading: '24 / 48 GB' }, { id: 'cpu', label: 'CPU', fraction: 1.7, reading: '12% / 14 cores', tint: 'cpu' }]
const base = { name: 'Sample Mac', tone: 'ok', connection: 'Engine online. Connected to the Hub.', metadata: 'v1.0.0 · 204 · up 2h', meters }

test('machineFooter opens its meters, and the slider saves once, on the release', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { machineFooter } = await load('machine-footer')
    const shared = [], opened = []
    const sharing = level => ({ level, greenMax: 50, yellowMax: 80, summary: 'Sharing', detail: 'Jobs of the Hub run here.' })
    const view = machineFooter({ ...base, sharing: sharing(40), onShare: level => shared.push(level), onExpandedChange: open => opened.push(open) })
    document.querySelector('main').append(view)
    const head = view.querySelector('button.ui-machine-head'), slider = () => view.querySelector('input.ui-machine-slider')
    assert.deepEqual([view.className, view.hasAttribute('data-open'), head.getAttribute('aria-expanded'), head.getAttribute('aria-label'), head.getAttribute('aria-description'), head.title],
      ['ui-machine', false, 'false', 'Sample Mac, machine details', base.connection, 'Sample Mac\n' + base.connection])
    assert.equal(head.getAttribute('aria-controls'), view.querySelector('.ui-machine-body').id)
    assert.deepEqual([head.querySelector('.ui-machine-dot').dataset.tone, head.querySelector('.ui-machine-name').textContent, head.querySelector('.ui-machine-note')], ['ok', 'Sample Mac', null])
    // Closed: the slider alone.
    assert.deepEqual([view.querySelector('.ui-machine-details'), slider().type, slider().min, slider().max, slider().value, slider().dataset.zone, slider().getAttribute('aria-label'), slider().getAttribute('aria-valuetext')],
      [null, 'range', '0', '100', '40', 'green', 'How much of this Mac to share', '40 percent, green'])
    assert.deepEqual(['green', 'yellow', 'level'].map(name => slider().style.getPropertyValue('--ui-machine-' + name)), ['50', '80', '40'])
    head.click()
    await tick()
    assert.deepEqual([opened, view.hasAttribute('data-open'), head.getAttribute('aria-expanded')], [[true], true, 'true'])
    const rows = [...view.querySelectorAll('.ui-machine-meter')]
    assert.equal(view.querySelector('.ui-machine-meta').textContent, base.metadata)
    assert.deepEqual(rows.map(row => [row.getAttribute('role'), row.getAttribute('aria-label'), row.dataset.tint, row.querySelector('.ui-machine-bar').style.getPropertyValue('--ui-machine-share'), [...row.children].map(el => el.getAttribute('aria-hidden'))]), [
      ['img', 'RAM, 24 / 48 GB', 'ram', '0.5', ['true', 'true', 'true']], ['img', 'CPU, 12% / 14 cores', 'cpu', '1', ['true', 'true', 'true']]])
    assert.deepEqual([rows[0].querySelector('.ui-machine-marker').style.getPropertyValue('--ui-machine-at'), rows[1].querySelector('.ui-machine-marker')], ['0.75', null])
    assert.deepEqual([view.querySelector('.ui-machine-level').textContent, view.querySelector('.ui-machine-summary').textContent, view.querySelector('.ui-machine-summary').title], ['Sharing 40%', 'Sharing', 'Jobs of the Hub run here.'])
    // Dragging shows the new level and its zone, and saves nothing.
    const input = slider()
    const drag = value => { input.value = String(value); input.dispatchEvent(new window.Event('input', { bubbles: true })) }
    drag(66)
    await tick()
    assert.deepEqual([shared, input.dataset.zone, input.getAttribute('aria-valuetext'), view.querySelector('.ui-machine-level').textContent, view.querySelector('.ui-machine-summary').textContent, input.style.getPropertyValue('--ui-machine-level')],
      [[], 'yellow', '66 percent, yellow', 'Sharing 66%', 'Release to save', '66'])
    drag(91)
    await tick()
    assert.equal(input.dataset.zone, 'red')
    // Escape puts the saved level back.
    input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await tick()
    assert.deepEqual([shared, input.value, input.dataset.zone], [[], '40', 'green'])
    // A release saves once, and the level stays until the host answers.
    drag(70)
    input.dispatchEvent(new window.Event('pointerup', { bubbles: true }))
    await tick()
    assert.deepEqual([shared, input.value, view.querySelector('.ui-machine-level').textContent, view.querySelector('.ui-machine-summary').textContent], [[70], '70', 'Sharing 70%', 'Sharing'])
    view.update({ sharing: sharing(70) })
    await tick()
    assert.equal(input.value, '70')
    // The arrow keys: the level is saved when the key comes up. Releasing on the saved level saves nothing.
    drag(71)
    input.dispatchEvent(new window.KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }))
    drag(70)
    input.dispatchEvent(new window.Event('pointerup', { bubbles: true }))
    await tick()
    assert.deepEqual(shared, [70, 71])
    // Closed while held, the row shows the percent; a note of the host stands there otherwise.
    view.update({ sharing: sharing(71), expanded: false, note: 'Not saved' })
    await tick()
    assert.equal(head.querySelector('.ui-machine-note').textContent, 'Not saved')
    drag(20)
    await tick()
    assert.equal(head.querySelector('.ui-machine-note').textContent, '20%')
    input.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }))
    await tick()
    assert.deepEqual([shared.length, input.value], [2, '71'])
    // Locked: shown, and a drag changes nothing.
    view.update({ sharing: { ...sharing(71), locked: true } })
    await tick()
    assert.equal(input.disabled, true)
    drag(5)
    input.dispatchEvent(new window.Event('pointerup', { bubbles: true }))
    await tick()
    assert.deepEqual([shared.length, input.value], [2, '71'])
    // Without sharing: words in the place of the slider.
    view.update({ sharing: undefined, unavailable: 'Sharing controls unavailable' })
    await tick()
    assert.deepEqual([slider(), view.querySelector('.ui-machine-unavailable').textContent], [null, 'Sharing controls unavailable'])
    view.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('MachineFooter: the React form is the same markup, and the styles are the footer of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { MachineFooter } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(MachineFooter, { ...base, defaultExpanded: true, sharing: { level: 85, greenMax: 50, yellowMax: 80, summary: 'Sharing' } }))
  assert.match(html, /^<div class="ui-machine" data-open=""><button type="button" class="ui-machine-head" tabindex="0" aria-expanded="true" aria-controls="[^"]+" aria-label="Sample Mac, machine details" aria-description="Engine online\. Connected to the Hub\." title="Sample Mac\nEngine online\. Connected to the Hub\.">/)
  assert.match(html, /<div class="ui-machine-meter" data-tint="ram" role="img" aria-label="RAM, 24 \/ 48 GB"><span class="ui-machine-meter-label" aria-hidden="true">RAM<\/span><span class="ui-machine-bar" aria-hidden="true" style="--ui-machine-share:0\.5"><span class="ui-machine-marker" style="--ui-machine-at:0\.75"><\/span><\/span><span class="ui-machine-reading" aria-hidden="true">24 \/ 48 GB<\/span><\/div>/)
  assert.match(html, /<span class="ui-machine-level">Sharing 85%<\/span><span class="ui-machine-summary">Sharing<\/span>/)
  assert.match(html, /<input type="range" class="ui-machine-slider" min="0" max="100" step="1"[^>]*data-zone="red" aria-label="How much of this Mac to share" aria-valuetext="85 percent, red"/)
  const css = read('machine-footer.css')
  assert.match(css, /\.ui-machine-head \{[^}]*gap: 8px; block-size: 30px; padding-inline: 8px; border-radius: 10px; color: var\(--rx-text\); font: 510 13px\/16px var\(--ui-font\)/)
  assert.match(css, /\.ui-machine-dot \{[^}]*inline-size: 8px; block-size: 8px; margin-inline: 4px/)
  assert.match(css, /\.ui-machine-meter \{[^}]*grid-template-columns: 30px minmax\(0, 1fr\) 94px; align-items: center; gap: 6px; block-size: 16px; font-size: 12px/)
  assert.match(css, /\.ui-machine-bar \{[^}]*block-size: var\(--rx-meter-size\);[^}]*var\(--ui-machine-tint\) var\(--rx-meter-track\)/)
  assert.match(css, /\.ui-machine-marker \{[^}]*inline-size: 2px; block-size: 10px;[^}]*background: var\(--rx-text\); box-shadow: 0 0 0 \.75px var\(--rx-side\)/)
  assert.match(css, /\.ui-machine-slider \{[^}]*block-size: 24px;[^}]*var\(--rx-side\) 73%[^}]*var\(--rx-green\) calc\(var\(--ui-machine-green\) \* 1%\), var\(--rx-warning\) 0 calc\(var\(--ui-machine-yellow\) \* 1%\), var\(--rx-share-stop\) 0\)/)
  assert.match(css, /::-webkit-slider-thumb \{[^}]*inline-size: 13px; block-size: 13px;[^}]*border: 2px solid #fff; border-radius: 50%; background: var\(--ui-machine-thumb\); box-shadow: 0 1px 2px rgb\(0 0 0 \/ \.24\)/)
  assert.match(css, /\.ui-machine-slider\[data-zone=red\] \{ --ui-machine-thumb: var\(--rx-share-stop\) \}/)
})
