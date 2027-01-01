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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-share-limits-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done))

test('shareSlider names the zone, takes the recommended level and saves at the release', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { shareSlider } = await load('share-slider')
    const calls = []
    const view = shareSlider({ label: 'How much of this Mac to share', level: 40, greenMax: 55, yellowMax: 80, recommended: 50, detail: 'Up to 51 GB.',
      onChange: level => calls.push(['change', level]), onCommit: level => calls.push(['commit', level]) })
    document.querySelector('main').append(view)
    const q = name => view.querySelector('.ui-share-' + name), range = q('range')
    const move = value => { range.value = String(value); range.dispatchEvent(new window.Event('input', { bubbles: true })); range.dispatchEvent(new window.Event('change', { bubbles: true })) }
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.getAttribute('data-zone'), q('level').textContent, q('zone').textContent, q('use').textContent, q('status').getAttribute('role'), q('detail').textContent],
      ['group', 'How much of this Mac to share', 'green', '40%', 'Comfortable', 'Use recommended (50%)', 'status', 'Up to 51 GB.'])
    // The zone is said in words with the value; the level and the zone in the head are for the eye.
    assert.deepEqual([range.getAttribute('aria-valuetext'), range.getAttribute('aria-label'), q('level').getAttribute('aria-hidden')], ['40 percent, Comfortable', 'How much of this Mac to share', 'true'])
    assert.deepEqual(['level', 'green', 'yellow', 'recommended'].map(name => q('track').style.getPropertyValue('--ui-share-' + name)), ['40', '55', '80', '50'])
    // Dragging: each step is reported, the zone follows, and nothing is saved before the release.
    move(70); await tick()
    assert.deepEqual([calls.splice(0), view.getAttribute('data-zone'), q('level').textContent, q('zone').textContent, q('status').textContent, range.getAttribute('aria-valuetext')],
      [[['change', 70]], 'yellow', '70%', 'Busy', 'Release to save', '70 percent, Busy'])
    move(90); await tick()
    assert.deepEqual([view.getAttribute('data-zone'), q('zone').textContent], ['red', 'Too much'])
    range.dispatchEvent(new window.Event('pointerup', { bubbles: true })); await tick()
    assert.deepEqual(calls.splice(0), [['change', 90], ['commit', 90]])
    // The host owns the level: until it gives the new one, the part shows the old one again.
    assert.equal(q('level').textContent, '40%')
    view.update({ level: 90, status: { text: 'Saved', tone: 'ok' } }); await tick()
    assert.deepEqual([q('level').textContent, q('status').textContent, q('status').getAttribute('data-tone')], ['90%', 'Saved', 'ok'])
    // Escape gives the level back, and says so; nothing is saved.
    move(20); await tick()
    range.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await tick()
    assert.deepEqual([calls.splice(0), q('level').textContent], [[['change', 20], ['change', 90]], '90%'])
    // A key: the release of the key saves. The same level saves nothing.
    move(89); await tick()
    range.dispatchEvent(new window.KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true })); await tick()
    assert.deepEqual(calls.splice(0), [['change', 89], ['commit', 89]])
    move(90); await tick()
    range.dispatchEvent(new window.Event('pointerup', { bubbles: true })); await tick()
    assert.deepEqual(calls.splice(0), [['change', 90]])
    // The button takes the recommended level at once; at that level it is a word, not a button.
    q('use').click(); await tick()
    assert.deepEqual(calls.splice(0), [['change', 50], ['commit', 50]])
    view.update({ level: 50 }); await tick()
    assert.deepEqual([q('use'), q('recommended').textContent], [null, 'Recommended'])
    // Locked: no step is taken and the button does nothing.
    view.update({ level: 40, disabled: true }); await tick()
    move(60); await tick()
    q('use').click()
    assert.deepEqual([calls, range.disabled, q('use').disabled, q('level').textContent, view.hasAttribute('data-disabled')], [[], true, true, '40%', true])
    // Other names for the zones, and no recommended level.
    view.update({ disabled: false, recommended: undefined, zones: { green: 'Calm' } }); await tick()
    assert.deepEqual([q('zone').textContent, q('use'), q('recommended'), q('tick')], ['Calm', null, null, null])
    view.dispose?.()
  } finally {
    globalThis.document = old.document
  }
  const css = read('share-slider.css')
  assert.match(css, /\.ui-share-level \{ font: 650 28px\/32px/)
  assert.match(css, /\.ui-share-range::-webkit-slider-runnable-track \{ block-size: 12px; border-radius: 6px; background: var\(--ui-share-zones\) \}/)
  assert.match(css, /\.ui-share-range::-webkit-slider-thumb \{[^}]*inline-size: 24px; block-size: 24px; margin-block-start: -6px; border: 4px solid #fff; border-radius: 50%; background: var\(--ui-share-tone\)/)
  // The tick stands where the thumb stands at that level: the thumb travels half its width inside the track.
  assert.match(css, /\.ui-share-tick \{[^}]*inset-inline-start: calc\(12px \+ \(100% - 24px\) \* var\(--ui-share-recommended\) \/ 100 - \.5px\)/)
  assert.match(css, /\.ui-share\[data-zone=yellow\] \{ --ui-share-tone: var\(--rx-warning\) \}\n\.ui-share\[data-zone=red\] \{ --ui-share-tone: var\(--rx-share-stop\) \}/)
  assert.ok(!css.includes('animation'))
})

test('resourceCards draws the parts of each bar, names them in words, and says which jobs fit', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { resourceCards } = await load('resource-cards')
    const view = resourceCards({ label: 'What this Mac shares',
      items: [
        { id: 'ram', label: 'Memory', glyph: 'database', used: 32, shared: 64, total: 128, unit: 'GB', limit: 96, value: 'up to 64 GB', caption: 'per shared job', zone: 'yellow', reading: '32 of 128 GB', say: 'A shared job may use up to 64 GB.' },
        { id: 'cpu', label: 'CPU', used: 80, shared: 60, total: 100, unit: '%' },
        { id: 'gpu', label: 'GPU', used: 0, shared: 0, total: 0, name: 'No graphics processor' },
      ],
      legend: [{ tone: 'used', label: 'In use now' }, { tone: 'shared', label: 'For other Macs' }, { tone: 'limit', label: 'Limit' }],
      fitsTitle: 'Which jobs fit',
      fits: [{ id: 'titles', name: 'Titles', ok: true, detail: 'needs 12 GB' }, { id: 'video', name: 'Video', ok: false, detail: 'needs 72 GB' }] })
    document.querySelector('main').append(view)
    const cards = [...view.querySelectorAll('.ui-resources-card')], bar = n => cards[n].querySelector('.ui-resource-bar'), css = (n, name) => bar(n).style.getPropertyValue('--ui-resource-' + name)
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), cards.map(card => [card.getAttribute('data-tint'), card.getAttribute('aria-label'), card.getAttribute('data-zone')])],
      ['group', 'What this Mac shares', [['ram', 'Memory', 'yellow'], ['cpu', 'CPU', null], ['gpu', 'GPU', null]]])
    assert.deepEqual([css(0, 'used'), css(0, 'shared'), css(0, 'limit'), bar(0).getAttribute('role'), bar(0).getAttribute('aria-label')],
      ['0.25', '0.5', '0.75', 'img', 'Memory: 32 of 128 GB in use, 64 GB for other Macs, limit 96 GB'])
    assert.deepEqual([cards[0].querySelector('.ui-resource-value > strong').textContent, cards[0].querySelector('.ui-resource-value > span').textContent, cards[0].querySelector('.ui-resource-say').textContent, cards[0].querySelector('.ui-resource-head > svg') !== null, cards[0].querySelector('.ui-resource-reading').getAttribute('aria-hidden')],
      ['up to 64 GB', 'per shared job', 'A shared job may use up to 64 GB.', true, 'true'])
    // What is in use and what is shared never pass the whole: the shared part takes what is left. No limit, no mark.
    assert.deepEqual([css(1, 'used'), css(1, 'shared'), bar(1).querySelector('.ui-resource-limit'), cards[1].querySelector('.ui-resource-value')], ['0.8', String(1 - 0.8), null, null])
    // A whole of nothing draws nothing and divides by nothing; the host's name is said.
    assert.deepEqual([css(2, 'used'), css(2, 'shared'), bar(2).getAttribute('aria-label')], ['0', '0', 'No graphics processor'])
    assert.deepEqual([...view.querySelectorAll('.ui-resources-key')].map(key => [key.getAttribute('data-tone'), key.textContent]), [['used', 'In use now'], ['shared', 'For other Macs'], ['limit', 'Limit']])
    // A job says in words whether it fits: the mark is for the eye.
    const jobs = view.querySelector('.ui-resources-jobs')
    assert.equal(document.getElementById(jobs.getAttribute('aria-labelledby')).textContent, 'Which jobs fit')
    assert.deepEqual([...jobs.children].map(job => [job.getAttribute('data-ok'), job.textContent, job.querySelector('.ui-resources-mark').getAttribute('aria-hidden')]),
      [['true', 'Titles, fitsneeds 12 GB', 'true'], ['false', 'Video, does not fitneeds 72 GB', 'true']])
    // A resource nobody measures has no bar and no invented numbers: the rule and the sentence alone.
    view.update({ items: [{ id: 'cpu', label: 'CPU', value: 'under 48%', caption: 'other apps, to start', say: 'Shared jobs start only while other apps are quiet.' }, { id: 'gpu', label: 'GPU', used: 0, total: 100, say: 'One job at a time.' }] }); await tick()
    const bare = [...view.querySelectorAll('.ui-resources-card')]
    assert.deepEqual(bare.map(card => [card.querySelector('.ui-resource-bar'), card.querySelector('[role=img]'), card.querySelector('.ui-resource-say').textContent]),
      [[null, null, 'Shared jobs start only while other apps are quiet.'], [null, null, 'One job at a time.']])
    assert.equal(bare[0].querySelector('.ui-resource-value > strong').textContent, 'under 48%')
    // Nothing can be pressed or takes the keyboard.
    assert.equal(view.querySelectorAll('button, a, input, [tabindex]').length, 0)
    view.update({ legend: [], fits: [] }); await tick()
    assert.deepEqual([view.querySelector('.ui-resources-legend'), view.querySelector('.ui-resources-fits')], [null, null])
    view.dispose?.()
  } finally {
    globalThis.document = old.document
  }
  const css = read('resource-cards.css')
  assert.match(css, /@container \(width < 520px\) \{ \.ui-resources-cards \{ grid-template-columns: minmax\(0, 1fr\) \} \}/)
  assert.match(css, /\.ui-resource-shared \{[^}]*background: color-mix\(in srgb, var\(--ui-resource-tint\) 38%, var\(--rx-bg\)\) \}/)
  assert.match(css, /\.ui-resource-limit \{[^}]*inline-size: 2px/)
  assert.ok(!css.includes('animation'))
})
