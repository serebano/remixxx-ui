// The row beside the window buttons of macOS, measured from the rules themselves: where the centres of its signs stand with the
// sidebar open, with it hidden and in full screen, and how large a sign is drawn. Layout in a browser is checked on a capture.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { iconPath } from './ui/lib/icons.js'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const css = read('ui.css'), tokens = read('tokens.css'), win = '.rx2 .r-window[data-window-controls]'
const rule = start => css.split('\n').find(line => line.startsWith(start + ' {')) ?? assert.fail(start)
const px = (text, name) => Number(text.match(new RegExp('--ui-' + name + ': ([\\d.]+)px'))?.[1] ?? assert.fail(name))
const set = css.split('\n').find(line => line.startsWith(win + ' { --ui-window-last')) ?? assert.fail('the measures of the row')
const [last, step, line, sign] = ['window-last', 'window-step', 'window-line', 'window-sign'].map(name => px(set, name))
const inset = px(tokens, 'side-inset')
// The window buttons of macOS, as the host places them: 14 wide, 23 from centre to centre, the first 18 from the edge.
const lights = [0, 1, 2].map(i => 18 + 7 + 23 * i)
const centres = start => [0, 1, 2].map(i => start + step / 2 + step * i)

test('the signs continue the row of the window buttons: the same line, a step of 28, the first a step after the last button', () => {
  assert.deepEqual(lights, [25, 48, 71])
  assert.deepEqual([last, step, line, sign], [71, 28, 22.5, 22])
  assert.match(set, /--ui-window-controls: calc\(var\(--ui-window-last\) \+ var\(--ui-window-step\) \/ 2\) \}$/)
  const reserve = last + step / 2
  assert.equal(reserve, px(tokens, 'window-controls'))
  // Open: the sidebar has its inset, and its first bar takes the rest of the reserve.
  assert.match(rule(win + ' > .r-sidebar > .r-toolbar:first-child'), /padding-inline-start: calc\(var\(--ui-window-controls\) - var\(--ui-side-inset\)\)/)
  assert.match(css, /\.rx2 \.r-sidebar \{\n  display: flex; flex-direction: column; flex: none; gap: var\(--ui-row-gap\); padding: 0 var\(--ui-side-inset\)/)
  const open = centres(inset + (reserve - inset))
  // Hidden: the first bar of the body takes all of it, so Show sidebar stands where Hide sidebar stood.
  assert.match(rule(win + ' > .r-window-body:first-child:not(:last-child) > .r-toolbar:first-child'), /\{ padding-inline-start: var\(--ui-window-controls\) \}/)
  const hidden = centres(reserve)
  // Hidden, the three signs stand together; the first is where the sign that hides the sidebar stood.
  assert.deepEqual(hidden, [99, 127, 155])
  assert.equal(open[0], hidden[0])
  // Open, the signs after the first stand at the far edge of the sidebar, whatever its width: forward half a step inside the inset.
  assert.ok(css.includes(win + ' > .r-sidebar > .r-toolbar:first-child > .r-button.r-only:first-child + .r-button.r-only { margin-inline-start: auto }'))
  const ends = width => [width - inset - step * 1.5, width - inset - step / 2]
  assert.deepEqual(ends(262), [212, 240])
  assert.deepEqual(ends(320), [270, 298])
  // The narrowest sidebar that keeps a step between the first sign and Back.
  assert.ok(ends(216)[0] - open[0] >= step)
  assert.equal(open[0] - lights[2], step)
  // One line for the window buttons, the signs and the title: both bars are twice the line high and centre what they hold.
  const bars = css.split('\n').find(line => line.startsWith(win + ' > .r-sidebar > .r-toolbar:first-child, ' + win + ' > .r-window-body > .r-toolbar:first-child {'))
  assert.match(bars, /gap: 0; box-sizing: border-box; block-size: calc\(var\(--ui-window-line\) \* 2\); min-block-size: 0; padding-block: 0; align-items: center/)
})

test('full screen: without window buttons the row starts at the edge of the content', () => {
  assert.match(rule(win.replace(']', '=hidden]')), /\{ --ui-window-controls: var\(--ui-side-inset\) \}/)
  assert.deepEqual(centres(inset), [22, 50, 78])
})

test('a sign is drawn as high as a window button, and all signs of the row at one size', () => {
  assert.match(css, /> \.r-button\.r-only:disabled \{ opacity: 1; color: var\(--rx-dim\) \}/)
  const boxes = css.split('\n').find(line => line.includes('> .r-button.r-only, ') && line.includes('inline-size: var(--ui-window-step)'))
  assert.match(boxes, /\{ flex: none; inline-size: var\(--ui-window-step\); min-inline-size: 0; block-size: var\(--ui-window-step\); min-block-size: 0; margin: 0; padding: 0 \}/)
  const drawn = css.split('\n').find(line => line.includes('> .r-button.r-only > svg, ') && line.includes('var(--ui-window-sign)'))
  for (const part of ['.r-sidebar > .r-toolbar:first-child > .r-button.r-only > svg', '.r-window-body > .r-toolbar:first-child > .r-button.r-only > svg', '.ui-search-button[data-compact] > svg']) assert.ok(drawn.includes(part), part)
  // The frame of the sidebar sign is 15 of 24 units high and 18 wide: at 22 it is 13.75 by 16.5, where a window button is 14.
  assert.match(iconPath('panelLeft'), /^M6\.75 4\.5h10\.5q3\.75 0 3\.75 3\.75v7\.5q0 3\.75-3\.75 3\.75h-10\.5q-3\.75 0-3\.75-3\.75v-7\.5q0-3\.75 3\.75-3\.75Z/)
  const high = 15 / 24 * sign, wide = 18 / 24 * sign
  assert.deepEqual([high, wide], [13.75, 16.5])
  assert.ok(Math.abs(high - 14) <= 0.25)
  // Before this rule a sign was drawn at 16: the frame 10 high. The line of every sign is 1.5 of 24 units: 1.375 at 22.
  assert.equal(15 / 24 * 16, 10)
  assert.equal(1.5 / 24 * sign, 1.375)
})

test('the machine footer keeps its place at the foot of a sidebar, and a route value stands on the card', () => {
  assert.match(read('machine-footer.css'), /\.r-sidebar > \.ui-machine:last-child \{ flex: none; margin-block-start: auto; padding-block: 6px 8px; border-block-start: \.5px solid var\(--rx-rule\) \}/)
  assert.doesNotMatch(read('route-flow.css').split('\n').find(line => line.startsWith('.ui-route-value {')), /background/)
})

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')].find(dir => dir && existsSync(join(dir, 'jsdom', 'package.json')))

test('the notice strip is hidden while all is well and opens the part that is pressed', { skip: deps ? false : 'jsdom not found' }, async () => {
  const { JSDOM } = createRequire(join(deps, 'x.js'))('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { noticeStrip } = await import('./ui/lib/notice-strip.js')
    const opened = [], pressed = []
    const parts = [{ id: 'autopilot', text: 'Autopilot does not answer', tone: 'error', action: 'navigation.open', args: { page: 'autopilot' } }, { id: 'budget', text: 'Budget used up', tone: 'warn', onPress: () => pressed.push('budget') }, { id: 'note', text: 'A note' }]
    const strip = noticeStrip({ label: 'Needs a look', parts, onOpen: (...args) => opened.push(args) })
    document.querySelector('main').append(strip)
    assert.deepEqual([strip.className, strip.getAttribute('role'), strip.getAttribute('aria-label'), strip.hidden], ['ui-notice-strip', 'group', 'Needs a look', false])
    const buttons = [...strip.querySelectorAll('button.ui-notice-part')]
    assert.deepEqual(buttons.map(el => [el.dataset.part, el.dataset.tone, el.querySelector('svg') !== null, el.querySelector('.ui-notice-text').textContent]),
      [['autopilot', 'error', true, 'Autopilot does not answer'], ['budget', 'warn', true, 'Budget used up'], ['note', undefined, false, 'A note']])
    for (const el of buttons) el.click()
    assert.deepEqual([opened, pressed], [[['autopilot', { action: 'navigation.open', args: { page: 'autopilot' } }], ['budget'], ['note']], ['budget']])
    strip.update({ parts: [] })
    await new Promise(done => setTimeout(done, 0))
    assert.deepEqual([strip.hidden, strip.children.length], [true, 0])
    strip.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
  const sheet = read('notice-strip.css')
  assert.match(sheet, /\.ui-notice-strip \{[^}]*block-size: calc\(var\(--ui-control\) \+ var\(--ui-unit\) \* 2\);[^}]*overflow: hidden; border-block-end: \.5px solid var\(--rx-rule\); background: var\(--rx-bg\)/)
  assert.match(sheet, /\.ui-notice-strip\[hidden\] \{ display: none \}/)
  for (const [tone, colour] of [['busy', 'link'], ['warn', 'warning']]) assert.ok(sheet.includes(`.ui-notice-part[data-tone=${tone}] > svg { color: var(--rx-${colour}) }`), tone)
})
