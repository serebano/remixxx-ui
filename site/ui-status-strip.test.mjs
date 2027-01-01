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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-status-strip-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('statusStrip draws each part as a button with its dot, bar and words, and reports a press', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { statusStrip } = await load('status-strip')
    const opened = [], pressed = []
    const segments = [
      { id: 'engine', title: 'Engine', detail: 'Ready', tone: 'ok' },
      { id: 'jobs', title: 'Jobs', detail: 'New jobs paused', tone: 'caution', action: 'navigation.open', args: { page: 'requests' }, onPress: () => pressed.push('jobs') },
      { id: 'code', title: 'Code', detail: 'No model', disabled: true },
      { id: 'autopilot', title: 'Autopilot', detail: 'Live', tone: 'ok', fraction: 0 },
      { id: 'memory', title: 'Memory', detail: '26.8 of 48 GB', fraction: 0.5583, end: true },
    ]
    const strip = statusStrip({ label: 'Status of this Mac', segments, onOpen: (...args) => opened.push(args) })
    document.querySelector('main').append(strip)
    assert.deepEqual([strip.className, strip.getAttribute('role'), strip.getAttribute('aria-label')], ['ui-strip', 'group', 'Status of this Mac'])
    // The parts from the start in one box that is cut first, then the parts at the end.
    assert.deepEqual([...strip.children].map(el => el.className), ['ui-strip-lead', 'ui-strip-part'])
    const parts = [...strip.querySelectorAll('button.ui-strip-part')]
    assert.deepEqual(parts.map(el => [el.dataset.part, el.dataset.tone, el.hasAttribute('data-end'), el.getAttribute('aria-label'), el.disabled]), [
      ['engine', 'ok', false, 'Engine, Ready', false], ['jobs', 'caution', false, 'Jobs, New jobs paused', false], ['code', 'neutral', false, 'Code, No model', true],
      ['autopilot', 'ok', false, 'Autopilot, Live', false], ['memory', 'neutral', true, 'Memory, 26.8 of 48 GB', false]])
    const shape = el => [...el.children].map(kid => kid.className)
    assert.deepEqual(shape(parts[0]), ['ui-strip-dot', 'ui-strip-title', 'ui-strip-detail'])
    assert.deepEqual(shape(parts[3]), ['ui-strip-dot', 'ui-strip-title', 'ui-strip-meter', 'ui-strip-detail'])
    // A neutral part with a bar has no dot: the bar says it.
    assert.deepEqual(shape(parts[4]), ['ui-strip-title', 'ui-strip-meter', 'ui-strip-detail'])
    assert.equal(parts[4].querySelector('.ui-strip-meter').style.getPropertyValue('--ui-strip-share'), '0.5583')
    assert.deepEqual([parts[1].dataset.action, parts[1].dataset.args, parts[0].hasAttribute('data-action')], ['navigation.open', '{"page":"requests"}', false])
    for (const el of parts) el.click()
    assert.deepEqual(opened, [['engine'], ['jobs', { action: 'navigation.open', args: { page: 'requests' } }], ['autopilot'], ['memory']])
    assert.deepEqual(pressed, ['jobs'])
    // Memory runs short: the dot comes back, in place, and the share is clamped.
    strip.update({ segments: segments.map(item => item.id === 'memory' ? { ...item, tone: 'critical', fraction: 1.4, detail: '47.9 of 48 GB' } : item) })
    await tick()
    assert.equal(strip.querySelector('[data-part=memory]'), parts[4])
    assert.deepEqual([shape(parts[4])[0], parts[4].dataset.tone, parts[4].querySelector('.ui-strip-meter').style.getPropertyValue('--ui-strip-share')], ['ui-strip-dot', 'critical', '1'])
    // Without a handler nothing can be pressed.
    const quiet = statusStrip({ label: 'Status', segments: segments.slice(0, 1) })
    assert.equal(quiet.querySelector('button').disabled, true)
    strip.dispose(); quiet.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('StatusStrip: the React form is the same markup, and the styles are the strip of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { StatusStrip } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(StatusStrip, { label: 'Status', onOpen() {}, segments: [{ id: 'engine', title: 'Engine', detail: 'Ready', tone: 'ok' }, { id: 'memory', title: 'Memory', detail: '1 of 2 GB', fraction: 0.5, end: true }] }))
  assert.equal(html, '<div class="ui-strip" role="group" aria-label="Status"><div class="ui-strip-lead"><button type="button" class="ui-strip-part" data-part="engine" data-tone="ok" tabindex="0" aria-label="Engine, Ready">'
    + '<span class="ui-strip-dot" aria-hidden="true"></span><span class="ui-strip-title">Engine</span><span class="ui-strip-detail">Ready</span></button></div>'
    + '<button type="button" class="ui-strip-part" data-part="memory" data-tone="neutral" data-end="" tabindex="0" aria-label="Memory, 1 of 2 GB"><span class="ui-strip-title">Memory</span>'
    + '<span class="ui-strip-meter" aria-hidden="true" style="--ui-strip-share:0.5"></span><span class="ui-strip-detail">1 of 2 GB</span></button></div>')
  const css = read('status-strip.css'), tokens = read('tokens.css')
  assert.match(css, /\.ui-strip \{[^}]*block-size: 30px; padding-inline: 6px; overflow: hidden; border-block-start: \.5px solid var\(--rx-rule\); background: var\(--rx-bg\); color: var\(--rx-muted\); font: 400 12px\/16px var\(--ui-font\); white-space: nowrap/)
  assert.match(css, /\.ui-strip-part \{[^}]*flex: 0 1 auto; min-inline-size: min-content; padding-inline: 10px/)
  assert.match(css, /\.ui-strip-lead \{[^}]*flex: 1 100 auto; min-inline-size: 0; overflow: hidden/)
  assert.match(css, /\.ui-strip-dot \{[^}]*inline-size: 7px; block-size: 7px; border-radius: 50%; background: var\(--rx-dim\)/)
  assert.match(css, /\.ui-strip-title \{ grid-column: 2; color: var\(--rx-nav\); font-weight: 510 \}/)
  assert.match(css, /\.ui-strip-meter \{[^}]*inline-size: 54px; block-size: 5px;[^}]*var\(--rx-ram\) 20%/)
  for (const [name, dot] of [['ok', 'green'], ['caution', 'warning'], ['critical', 'danger'], ['active', 'ram']]) assert.ok(css.includes(`.ui-strip-part[data-tone=${name}] > .ui-strip-dot { background: var(--rx-${dot}) }`), name)
  // The palette of the macOS app, light and dark.
  for (const token of ['--rx-dim:light-dark(#6b6b6b,#909090)', '--rx-nav:light-dark(#353535,#d4d4d4)', '--rx-rule:light-dark(#e7e7e7,#2b2b2b)', '--rx-green:light-dark(#137a52,#36cb72)',
    '--rx-warning:light-dark(#c58a00,#f6ba23)', '--rx-share-stop:light-dark(#c74545,#fa605c)', '--rx-ram:light-dark(#1766c8,#549fff)', '--rx-cpu:light-dark(#7749c8,#b08bff)', '--rx-gpu:light-dark(#007f78,#38c8be)', '--rx-orange:light-dark(#ff9500,#ff9f0a)']) assert.ok(tokens.includes(token), token)
  const pkg = JSON.parse(read('package.json'))
  assert.deepEqual(pkg.exports['./status-strip'], { types: './status-strip.d.ts', default: './status-strip.js' })
})

test('in a narrow window only the details of the parts give way: a title, a dot and a meter keep their columns', () => {
  const css = read('status-strip.css')
  // The last column alone may be narrower than its words, and a part is never narrower than the others together.
  assert.match(css, /\.ui-strip-part \{[^}]*display: grid; grid-template-columns: auto auto auto minmax\(0, auto\);[^}]*flex: 0 1 auto; min-inline-size: min-content;/)
  assert.match(css, /\.ui-strip-detail \{ grid-column: 4; min-inline-size: 0;[^}]*overflow: hidden; text-overflow: ellipsis;/)
  assert.match(css, /\.ui-strip-title \{ grid-column: 2;/)
  assert.doesNotMatch(css, /\.ui-strip-title \{[^}]*(overflow|ellipsis)/)
  // The parts from the start give way before the one at the end.
  assert.match(css, /\.ui-strip-lead \{[^}]*flex: 1 100 auto;/)
  assert.doesNotMatch(css, /animation|transition/)
})

test('too narrow for all, whole parts give way in a set order: first their words, then the parts, and never half a word', async () => {
  const { fitParts } = await import('./ui/lib/status-strip.js')
  // Engine, Hub, Jobs and Memory at the far edge, as the engine weighs them: Memory 3, the first part 2, a part that warns 1.
  const parts = [{ full: 90, short: 50, keep: 2 }, { full: 130, short: 46, keep: 1 }, { full: 150, short: 50, keep: 1 }, { full: 200, short: 120, keep: 3 }]
  assert.deepEqual(fitParts(parts, 570), ['full', 'full', 'full', 'full'])
  assert.deepEqual(fitParts(parts, 569), ['full', 'short', 'full', 'full'], 'of equals the part nearer the start gives way first')
  assert.deepEqual(fitParts(parts, 400), ['full', 'short', 'short', 'full'])
  assert.deepEqual(fitParts(parts, 385), ['short', 'short', 'short', 'full'])
  assert.deepEqual(fitParts(parts, 345), ['short', 'short', 'short', 'short'], 'the part at the far edge loses its words last')
  assert.deepEqual(fitParts(parts, 265), ['short', 'away', 'short', 'short'], 'parts leave only when every part is short')
  assert.deepEqual(fitParts(parts, 100), ['away', 'away', 'away', 'short'], 'the last one stays')
  assert.deepEqual(fitParts(parts.map((part, i) => ({ ...part, keep: i === 1 ? 9 : part.keep })), 400), ['short', 'full', 'short', 'short'], 'keep of a part overrules the order')
  assert.deepEqual(fitParts([], 10), [])
  const css = readFileSync(new URL('./ui/lib/status-strip.css', import.meta.url), 'utf8')
  assert.match(css, /\.ui-strip\[data-fit\] \.ui-strip-part \{ flex: none \}/)
  assert.match(css, /\.ui-strip-part\[data-fit=short\] > \.ui-strip-detail \{ display: none \}/)
  assert.match(css, /\.ui-strip-part\[data-fit=away\] \{ display: none \}/)
})

test('the strip fits itself where it can be measured, says the words it took in a tooltip, and is left alone where it cannot', { skip }, async () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const { window } = new JSDOM('<!doctype html><body class="rx2">')
  globalThis.document = window.document
  const { statusStrip } = await import('./ui/lib/status-strip.js')
  const segments = [
    { id: 'engine', title: 'Engine', detail: 'Ready', tone: 'ok' },
    { id: 'hub', title: 'Hub', detail: 'Disconnected', tone: 'caution' },
    { id: 'jobs', title: 'Jobs', detail: 'New jobs paused', tone: 'caution' },
    { id: 'code', title: 'Code', detail: 'No model' },
    { id: 'memory', title: 'Memory', detail: '58.4 of 64 GB', fraction: .9, end: true },
  ]
  const strip = statusStrip({ label: 'Status', segments })
  document.body.append(strip)
  const tick = () => new Promise(resolve => setTimeout(resolve))
  const state = () => [...strip.querySelectorAll('.ui-strip-part')].map(part => part.dataset.fit || 'full')
  // No layout here: nothing is measured, and the styles alone decide.
  strip.update({ segments: [...segments] })
  await tick()
  assert.deepEqual([strip.dataset.fit, state()], [undefined, ['full', 'full', 'full', 'full', 'full']])
  // With sizes: a part is 40 and its words 60 more, in a strip of 400 with 6 at each side.
  const rect = width => ({ width, left: 0, right: width, top: 0, bottom: 0, height: 0 })
  window.HTMLElement.prototype.getBoundingClientRect = function () { return rect(this.classList.contains('ui-strip-detail') ? 54 : this.classList.contains('ui-strip-part') ? 100 : 0) }
  Object.defineProperty(strip, 'clientWidth', { value: 400, configurable: true })
  const style = window.getComputedStyle.bind(window)
  window.getComputedStyle = el => el === strip ? { paddingInlineStart: '6px', paddingInlineEnd: '6px' } : el.classList.contains('ui-strip-detail') ? { marginInlineStart: '6px' } : style(el)
  strip.update({ segments: [...segments] })
  await tick()
  // 500 in 388: the part without a warning loses its words first, then Hub, the warning nearer the start.
  assert.deepEqual([strip.dataset.fit, state()], ['on', ['full', 'short', 'full', 'short', 'full']])
  const parts = [...strip.querySelectorAll('.ui-strip-part')]
  assert.deepEqual(parts.map(part => part.getAttribute('title')), [null, 'Hub: Disconnected', null, 'Code: No model', null])
  assert.equal(parts[1].getAttribute('aria-label'), 'Hub, Disconnected', 'the spoken name keeps the words')
  Object.defineProperty(strip, 'clientWidth', { value: 700, configurable: true })
  strip.update({ segments: [...segments] })
  await tick()
  assert.deepEqual([state(), parts.map(part => part.getAttribute('title'))], [['full', 'full', 'full', 'full', 'full'], [null, null, null, null, null]], 'with room again every part is whole')
  strip.dispose()
})
