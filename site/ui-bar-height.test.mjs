// One height per bar where no control bar stands: which controls the rule of ui.css reaches, beside a search field.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const need = createRequire(resolve(process.env.UI_DEPS || 'node_modules', 'x.js'))
const css = readFileSync(new URL('./ui/lib/ui.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '')
const holders = '.ui-page-tools, .ui-page-bar-end, .ui-dir-tools, .pf-tools, .r-cluster, .ui-dir-bar'
const search = (more = '') => `<label class="r-search" ${more}><input type="search"></label>`
const menu = '<span class="r-menu-root"><button class="r-button" id="x">More</button><div class="r-menu" popover><button class="r-button" id="in">A</button></div></span>'
const date = '<div class="ui-date"><button class="r-button ui-date-button" id="x">Any time</button><dialog class="ui-date-pop"><button class="r-button" id="in">Apply</button></dialog></div>'

test('beside a search field the menu, date, segments, select and buttons of the tools take the bar height', t => {
  const block = css.match(/^(\.rx2 \.ui-page-tools:where\(:has\(> \.r-search\)[^{]*)\{\n([^]*?)\n\}/m)
  assert.ok(block, 'the rule of the tools')
  assert.match(block[2], /--ui-bar-h: var\(--ui-field\);/)
  for (const holder of holders.split(', ')) assert.ok(block[1].includes('.rx2 ' + holder + ':where(:has(> .r-search'), holder)
  const inner = block[2].match(/& \.r-button:not\([^{]*(?=\{\s*box-sizing: border-box; height: var\(--ui-bar-h\); min-height: 0;)/)[0].split(/,\s*(?=&)/).map(one => one.replace('&', '').trim())
  let JSDOM
  try { ({ JSDOM } = need('jsdom')) } catch { return t.skip('no jsdom') }
  const reached = (html, at = '#x') => {
    const { document } = new JSDOM(html).window, el = document.querySelector(at)
    return inner.some(one => el.matches(one))
  }
  for (const holder of holders.split(', ')) {
    const bar = body => `<div class="${holder.slice(1)}">${search()}${body}</div>`
    for (const body of [menu, date, '<button class="r-button" id="x">Open</button>', '<select class="r-field" id="x"></select>', '<div class="r-segments" id="x"><button class="r-button">A</button></div>'])
      assert.equal(reached(bar(body)), true, holder + ' ' + body.slice(0, 40))
    for (const body of [menu, date]) assert.equal(reached(bar(body), '#in'), false, 'what opens keeps its size')
    assert.equal(reached(bar('<textarea class="r-field" id="x"></textarea>')), false, 'a text keeps its rows')
  }
  const large = css.match(/^(\.rx2 \.ui-page-tools:where\(:has\(> \.r-search\[data-size=large\]\)[^{]*)\{ --ui-bar-h: var\(--ui-search-height, 48px\) \}/m)
  for (const holder of holders.split(', ')) assert.ok(large?.[1].includes('.rx2 ' + holder + ':where(:has(> .r-search[data-size=large]'), 'a large field takes the others with it: ' + holder)
})

test('a text of several lines keeps its rows in a control bar and in a toolbar with fields', () => {
  assert.match(css, /& \.r-field:not\(textarea, \[popover\] \*, dialog \*, \.rk-joined \*\) \{\n\s*box-sizing: border-box; height: var\(--ui-bar-h\)/)
})

// Where a button stands inside the field, and the one chosen pair of two heights.
test('a folder bar is a bar by the field in its tools; a button inside the field and the tabs of a settings page keep their size', () => {
  assert.match(css, /\.rx2 \.ui-dir-bar:where\(:has\(> \.r-search, > \.ui-dir-tools > \.r-search\)\) \{/, 'its tabs take the height of the field')
  assert.equal(css.match(/:not\(:where\(\.pf-bar \.r-search \+ \.r-only\)\)/g)?.length, 2, 'only what stands inside the field is left out')
  // Measured: tabs of 28 with a search field of 32 at their end.
  assert.doesNotMatch(css, /\.pf-tabs[^{}]*:has\([^{}]*\.r-search/)
})
