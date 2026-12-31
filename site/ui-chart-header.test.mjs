// The header, the height and the data table of chart() can be set for a page that has its own figures.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')].find(dir => dir && existsSync(join(dir, 'jsdom', 'package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS to a node_modules folder with jsdom'
const spec = { kind: 'area', label: 'Requests', headline: '4', note: 'hourly', labels: ['8:12', '9:12'], values: [1, 4] }

test('chart: a title header with the point at its end, a set height and no data table', { skip }, async () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document, Option: globalThis.Option, window: globalThis.window }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option, window })
    const { chart, sparseLines } = await import('./ui/lib/charts.js')
    // The same for samples at their own times: a name as header with the chosen sample at its end, and no table.
    const points = [{ x: 1, y: 0.03 }, { x: 2, y: 0.04 }], series = [{ label: 'Latency', points: points.map(p => [p.x, p.y]) }]
    const plainSparse = sparseLines('Interval', series, 'Waiting')
    assert.deepEqual([plainSparse.hasAttribute('data-header'), plainSparse.querySelector('.rc-details') !== null], [false, true])
    const sparse = sparseLines('Interval', series, 'Waiting', { title: 'Latency · hourly', table: false, height: 180, digits: 2, legend: false, left: { unit: ' s' }, formatX: x => x + ':12' })
    assert.deepEqual([sparse.dataset.header, sparse.querySelector('.rc-details'), sparse.querySelector('.rc-title').textContent, sparse.querySelector('.rc-at').textContent], ['title', null, 'Latency · hourly', '2:12 · 0.04 s'])
    // As it was: the headline over the note, a frame by the width, and the table behind 'View data'.
    const plain = chart(spec)
    assert.deepEqual([plain.hasAttribute('data-header'), plain.style.getPropertyValue('--rc-frame-h'), plain.querySelector('.rc-details').hidden,
      [...plain.querySelector('.rc-reading').children].map(el => el.className + ':' + el.textContent)], [false, '', false, ['rc-headline:4', 'rc-caption:hourly']])
    const view = chart({ ...spec, header: 'title', height: 180, table: false })
    document.querySelector('main').append(view)
    const reading = view.querySelector('.rc-reading')
    assert.deepEqual([view.dataset.header, view.style.getPropertyValue('--rc-frame-h'), view.querySelector('.rc-details').hidden], ['title', '180px', true])
    // The last point is chosen at the start.
    assert.deepEqual([...reading.children].map(el => [el.tagName, el.className, el.textContent]), [['STRONG', 'rc-title', 'Requests · hourly'], ['SPAN', 'rc-at', '9:12 · 4']])
    const slider = view.querySelector('input[type=range]')
    slider.value = '0'
    slider.dispatchEvent(new window.Event('input', { bubbles: true }))
    assert.deepEqual([reading.firstChild.textContent, reading.lastChild.textContent], ['Requests · hourly', '8:12 · 1'])
    // The caller's own words for a point stand at the end.
    const own = chart({ ...spec, header: 'title', read: index => ({ headline: 'point ' + index }) })
    assert.equal(own.querySelector('.rc-at').textContent, 'point 1')
    for (const bad of [{ height: 20 }, { table: 'no' }, { header: 'big' }]) assert.throws(() => chart({ ...spec, ...bad }))
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
  const css = readFileSync(new URL('./ui/lib/charts.css', import.meta.url), 'utf8')
  assert.match(css, /\.rc-frame \{ position:relative; height:var\(--rc-frame-h, clamp\(116px,36cqi,175px\)\); min-width:0 \}/)
  assert.match(css, /\.rc-chart\[data-header=title\] > \.rc-head > \.rc-reading \{ display:flex; flex:1 1 100%; justify-content:space-between; align-items:baseline/)
  assert.match(css, /\.rc-chart \.rc-at \{ flex:none; color:var\(--rc-blue\); font-size:10px/)
})
