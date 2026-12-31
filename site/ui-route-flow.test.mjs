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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-route-flow-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

const routes = [
  { id: 'settings', title: 'settings', detail: 'Engine', amount: '4 calls', weight: 4, value: '0.03 s median', action: 'overview.route', args: { task: 'settings' } },
  { id: 'titles', title: 'titles', amount: '1 call', weight: 1, value: '1.20 s median' },
  { id: 'own', title: 'own', value: '—', tint: '#123456', name: 'Own route' },
]

test('routeFlow draws a curve and a row per route, and a row opens its route', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { routeFlow } = await load('route-flow')
    const opened = []
    const view = routeFlow({ label: 'Task routing', source: { title: 'Model', detail: '3 routes' }, routes, onSelect: (...args) => opened.push(args) })
    document.querySelector('main').append(view)
    assert.deepEqual([view.className, view.getAttribute('role'), view.getAttribute('aria-label'), view.hasAttribute('data-run')], ['ui-routes', 'group', 'Task routing', false])
    assert.deepEqual([...view.querySelector('.ui-routes-source').children].map(el => [el.tagName, el.textContent]), [['STRONG', 'Model'], ['SPAN', '3 routes']])
    // Three rows of 54, 12 apart: 186 high. Each curve leaves the middle and ends at the middle of its row.
    const svg = view.querySelector('svg.ui-routes-lines')
    assert.deepEqual([svg.namespaceURI, svg.getAttribute('width'), svg.getAttribute('height'), svg.getAttribute('viewBox'), svg.getAttribute('aria-hidden')], ['http://www.w3.org/2000/svg', '100', '186', '0 0 100 186', 'true'])
    const lines = [...svg.querySelectorAll('g')]
    assert.deepEqual(lines.map(g => g.querySelector('.ui-routes-dash').getAttribute('d')), ['M0 93C44 93 56 27 100 27', 'M0 93C44 93 56 93 100 93', 'M0 93C44 93 56 159 100 159'])
    // The largest route is 17 wide, a quarter of it 11, none 5. The colours go by place, or are the route's own.
    assert.deepEqual(lines.map(g => [g.style.color, g.querySelector('.ui-routes-band').style.strokeWidth]), [['var(--rx-ram)', '17'], ['var(--rx-gpu)', '11'], ['rgb(18, 52, 86)', '5']])
    const rows = [...view.querySelectorAll('button.ui-route')]
    // No tooltip while the words of a row are whole: it would say what the row says.
    assert.deepEqual(rows.map(el => [el.dataset.route, el.hasAttribute('title'), el.getAttribute('aria-label'), el.style.getPropertyValue('--ui-route-tint')]),
      [['settings', false, null, 'var(--rx-ram)'], ['titles', false, null, 'var(--rx-gpu)'], ['own', false, 'Own route', '#123456']])
    // With a word that is cut, the pointer over the row shows all of them; whole again, none.
    const title = rows[0].querySelector('.ui-route-title')
    Object.defineProperty(title, 'scrollWidth', { configurable: true, get: () => 300 })
    Object.defineProperty(title, 'clientWidth', { configurable: true, get: () => 120 })
    rows[0].dispatchEvent(new window.MouseEvent('mouseenter'))
    assert.equal(rows[0].title, 'settings · Engine · 0.03 s median')
    Object.defineProperty(title, 'scrollWidth', { configurable: true, get: () => 120 })
    rows[0].dispatchEvent(new window.MouseEvent('mouseenter'))
    assert.equal(rows[0].hasAttribute('title'), false)
    assert.deepEqual([...rows[0].children].map(el => el.className), ['ui-route-main', 'ui-route-joint', 'ui-route-value'])
    assert.deepEqual([rows[0].querySelector('.ui-route-title').textContent, rows[0].querySelector('.ui-route-detail').textContent, rows[0].querySelector('.ui-route-amount').textContent, rows[0].querySelector('.ui-route-value-text').textContent, rows[2].querySelector('.ui-route-amount')],
      ['settings', 'Engine', '4 calls', '0.03 s median', null])
    for (const row of rows) row.click()
    assert.deepEqual(opened, [['settings', { action: 'overview.route', args: { task: 'settings' } }], ['titles'], ['own']])
    // One route, at rest.
    view.update({ routes: routes.slice(0, 1), still: true })
    await tick()
    assert.deepEqual([view.hasAttribute('data-run'), svg.getAttribute('height'), svg.querySelectorAll('g').length, svg.querySelector('.ui-routes-dash').getAttribute('d'), view.querySelector('[data-route=settings]')],
      [false, '54', 1, 'M0 27C44 27 56 27 100 27', rows[0]])
    view.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('RouteFlow: the React form draws the same parts, and the styles are the flow of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { RouteFlow } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(RouteFlow, { label: 'Task routing', source: { title: 'Model' }, routes: routes.slice(0, 1) }))
  assert.match(html, /^<div class="ui-routes" role="group" aria-label="Task routing"><div class="ui-routes-flow"><div class="ui-routes-source"><strong class="ui-routes-source-title">Model<\/strong><\/div><svg class="ui-routes-lines" width="100" height="54" viewBox="0 0 100 54" aria-hidden="true" focusable="false">/)
  assert.match(html, /<path class="ui-routes-band" d="M0 27C44 27 56 27 100 27" style="stroke-width:17"><\/path><path class="ui-routes-dash" d="M0 27C44 27 56 27 100 27"><\/path>/)
  assert.match(html, /<button type="button" class="ui-route" data-route="settings" style="--ui-route-tint:var\(--rx-ram\)" tabindex="0" data-action="overview.route" data-args="\{&quot;task&quot;:&quot;settings&quot;\}">/)
  const css = read('route-flow.css')
  assert.match(css, /\.ui-routes \{[^}]*overflow-x: auto/)
  assert.match(css, /\.ui-routes-flow \{[^}]*min-inline-size: 605px/)
  assert.match(css, /\.ui-routes-source \{[^}]*inline-size: 150px; padding: 14px; border-radius: 14px; background: var\(--rx-selected\)/)
  assert.match(css, /\.ui-routes-band \{ stroke-opacity: \.2 \}/)
  assert.match(css, /\.ui-routes-dash \{ stroke-width: 2; stroke-dasharray: 3 11 \}/)
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.ui-routes\[data-run\] \.ui-routes-dash \{ animation: ui-routes-run 1s linear infinite \}/)
  assert.match(css, /\.ui-routes-rows \{[^}]*gap: 12px/)
  assert.match(css, /\.ui-route-main \{[^}]*block-size: 54px; padding-inline: 12px; border-radius: 11px; background: var\(--rx-side\); box-shadow: inset 0 0 0 1px var\(--ui-route-tint\)/)
  assert.match(css, /\.ui-route-joint \{[^}]*inline-size: 48px; block-size: 10px;[^}]*var\(--ui-route-tint\) 24%/)
  assert.match(css, /\.ui-route-value \{[^}]*inline-size: 148px; block-size: 54px; padding-inline: 12px; border-radius: 11px \}/)
})

test('the dashes of a route flow stand still at rest and run only for a few seconds after work arrives', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  const wait = ms => new Promise(done => setTimeout(done, ms))
  try {
    globalThis.document = window.document
    const { routeFlow } = await load('route-flow')
    const view = routeFlow({ label: 'Task routing', source: { title: 'Model' }, routes, rest: 60 })
    document.querySelector('main').append(view)
    const run = () => view.hasAttribute('data-run')
    await tick()
    // At rest, and with the same data sent again and again: nothing moves.
    assert.equal(run(), false)
    view.update({ routes: routes.map(route => ({ ...route })) })
    await tick()
    assert.equal(run(), false)
    // Work arrives: the dashes run, and stop by themselves after the rest time though the host still says active.
    view.update({ active: true, pulse: 1 })
    await tick(); await tick()
    assert.equal(run(), true)
    await wait(140)
    assert.equal(run(), false)
    // The same pulse sent again is no arrival; a new one is.
    view.update({ active: true, pulse: 1, routes: routes.map(route => ({ ...route })) })
    await tick(); await tick()
    assert.equal(run(), false)
    view.update({ pulse: 2 })
    await tick(); await tick()
    assert.equal(run(), true)
    // `still` and the end of the traffic stop them at once.
    view.update({ still: true })
    await tick(); await tick()
    assert.equal(run(), false)
    view.update({ still: false, pulse: 3 })
    await tick(); await tick()
    assert.equal(run(), true)
    view.update({ active: false })
    await tick(); await tick()
    assert.equal(run(), false)
    // Without a pulse a changed amount is the arrival; the same amounts are not.
    view.update({ active: true, pulse: undefined, routes: routes.map((route, n) => n ? route : { ...route, amount: '5 calls' }) })
    await tick(); await tick()
    assert.equal(run(), true)
    await wait(140)
    view.update({ routes: routes.map((route, n) => n ? route : { ...route, amount: '5 calls' }) })
    await tick(); await tick()
    assert.equal(run(), false)
    view.dispose()
  } finally {
    globalThis.document = old.document
  }
})
