import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, readdirSync } from 'node:fs'
import { partCode, partExamples } from './ui/parts-examples.js'

const lib = new URL('./ui/lib/', import.meta.url)
const read = name => readFileSync(new URL(name, lib), 'utf8')
const example = partExamples['stat-layout']

test('statistics use one public layout in the DOM and React', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.equal(pkg.exports['./stat-layout.css'], './stat-layout.css')
  assert.equal(read('ui.css').split('@import "./stat-layout.css";').length, 2)
  const names = readdirSync(lib).filter(file => file.endsWith('.css') && /\.mp-(stack|section|tiles)\b/.test(read(file)))
  assert.deepEqual(names, ['stat-layout.css'])
  const css = read(names[0])
  assert.equal((css.match(/\.rx2 \.mp-/g) || []).length, 6)
  assert.match(css, /\.mp-stack \{[^}]*minmax\(0, 1fr\)[^}]*gap: calc\(var\(--ui-pad\) \* 1\.25\)/)
  assert.match(css, /\.mp-section \{[^}]*gap: var\(--ui-gap\)[^}]*min-inline-size: 0/)
  assert.match(css, /\.mp-section > header \{[^}]*flex-wrap: wrap; align-items: baseline;[^}]*min-block-size: 24px/)
  assert.match(css, /\.mp-section h2 \{[^}]*font: var\(--ui-label\); font-size: var\(--rx-body\)/)
  assert.match(css, /\.mp-tiles \{[^}]*repeat\(auto-fit, minmax\(min\(100%, 132px\), 1fr\)\); gap: var\(--ui-gap\)/)
  assert.match(css, /\.mp-tiles \.rd-tile \{ gap: 4px \}/)
  for (const code of [partCode('stat-layout'), example.react]) {
    assert.match(code, /import '@remixxx\/ui\/ui.css'/)
    assert.doesNotMatch(code, /style=|\.style\b|\.cssText\b|stat-layout\.css/)
    for (const name of ['mp-stack', 'mp-section', 'mp-tiles']) assert.ok(code.includes(name))
  }
})

test('the DOM statistics example distinguishes no work from unavailable readings', () => {
  const { JSDOM } = createRequire(new URL('./ui-checks/package.json', import.meta.url))('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const root = document.querySelector('main')
    example.run(root)
    const groups = [...root.querySelectorAll('.mp-stack > .mp-section')]
    assert.deepEqual(groups.map(group => group.querySelector('header > h2').textContent), ['Macs', 'Mac Studio · Work'])
    assert.deepEqual(groups.map(group => group.querySelectorAll('.mp-tiles > [data-component="StatTile"]').length), [4, 8])
    const mode = root.querySelector('select[aria-label="Sample data"]')
    const values = () => [...root.querySelectorAll('.rd-value')].map(el => el.textContent)
    assert.deepEqual(values().slice(0, 4), ['3 of 3', '45%', '44%', '21.3 GB'])
    mode.value = 'quiet'
    mode.dispatchEvent(new window.Event('change'))
    assert.deepEqual(values().slice(4), ['0', '0', '0', '0', '—', '—', '0', '0 s'])
    mode.value = 'missing'
    mode.dispatchEvent(new window.Event('change'))
    assert.deepEqual(values(), Array(12).fill('—'))
  } finally {
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
    window.close()
  }
})
