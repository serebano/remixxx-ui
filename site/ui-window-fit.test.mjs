// The fits of a window to the macOS app: the settings page of a window, the page header, the accent capsule, a filled row,
// a label over one row and three signs of the base set.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { iconPath, names } from './ui/lib/icons.js'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

test('the small parts can draw the antenna, the crossed tools and the message with text', () => {
  for (const name of ['antenna', 'wrenchScrewdriver', 'messageText', 'cpu']) {
    assert.ok(names.includes(name), name)
    assert.match(iconPath(name), /^M[\d. MmLlHhVvAaQqCcZz-]+$/, name)
  }
  assert.doesNotMatch(read('icons-more.js'), /^\s*messageText:/m)
  const listed = read('index.d.ts').match(/export const names: readonly \[([^\]]+)\]/)[1]
  for (const name of ['antenna', 'wrenchScrewdriver']) assert.ok(listed.includes("'" + name + "'"), name)
  assert.equal(listed.split("'messageText'").length, 2)
})

test('the measures are those of the macOS app', () => {
  const ui = read('ui.css'), settings = read('settings.css'), react = read('react.css')
  assert.match(ui, /\.rx2 \.r-nav\[data-filled\] \{ background: var\(--rx-selected\) \}/)
  assert.match(ui, /\.rx2 \.r-nav-section\[data-spacing=label\] > h3 \{ margin-bottom: 1px \}/)
  assert.match(ui, /\.rx2 \.r-nav-section\[data-spacing=label\] \.r-nav-title \{ color: var\(--rx-muted\); font: 510 12px\/16px var\(--ui-font\) \}/)
  assert.match(ui, /\.rx2 \.r-segments\[data-tone=accent\] \{ --ui-choice-radius: 6px; --ui-track-inset: 2px; gap: 0; background: var\(--rx-panel\)/)
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=window\] > \.pf-content \{ --pf-top: 18px; --pf-apart: 14px; max-width: 760px/)
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=window\] \.pf-head-text > p \{ max-width: 500px; margin-top: 4px; color: var\(--rx-muted\); font: 400 13px\/16px/)
  assert.match(react, /\.rx2 \.rd-page-header h1 \{ margin:0; font:400 22px\/27px var\(--ui-font\) \}/)
  // A settings page inside the frame of an app stands on the lines of a page header: edges from --ui-page-inset, the same title, 22 under the head.
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=page\] \{ padding-inline: var\(--ui-page-inset, var\(--rx-page\)\) \}/)
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=page\] > \.pf-content \{ --pf-top: var\(--ui-page-inset, var\(--rx-page\)\); --pf-apart: 14px; max-width: 760px/)
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=page\] :is\(\.pf-content, \.pf-head-text\) > h2 \{ padding-bottom: 0; font: 400 22px\/27px var\(--ui-font\) \}/)
  assert.match(settings, /\.rx2 \.pf-main\[data-spacing=page\] \.pf-content > :is\(p, \.pf-head\) \+ \* \{ margin-top: 22px \}/)
  // The first section under a page header has no space of its own above it; the ones after it keep their 16.
  assert.match(read('page.css'), /\.rd-page-header ~ \.ui-page-section:nth-child\(1 of \.ui-page-section\) \{ padding-block-start: 0 \}/)
  assert.match(read('page.css'), /\.ui-page-section \{[^}]*padding-block: 16px \}/)
  assert.match(react, /\.rx2 \.rd-page-header p \{ margin:3px 0 0; max-width:42rem; font:400 10px\/13px var\(--ui-font\); color:var\(--rx-muted\) \}/)
  assert.match(read('index.js'), /if \(filled\) el\.dataset\.filled = ''/)
  assert.match(react, /\.r-setting\[data-align=start\] \{ align-items: flex-start \}/)
  assert.match(react, /\.rx2 \.rd-setting-status\[data-tone=ok\] > svg \{ flex: none; color: var\(--rx-green\) \}/)
})

test('a part with a line of its own has one contour by keys, and a dialog opened with the pointer has no ring', () => {
  assert.match(read('route-flow.css'), /\.ui-route:focus-visible \{ outline: none \}\n:root:not\(\[data-ui-input=pointer\]\) \.ui-route:focus-visible > \.ui-route-main \{ box-shadow: inset 0 0 0 2px var\(--ui-ring, var\(--rx-link\)\) \}/)
  assert.match(read('metric-tiles.css'), /\.ui-metric:focus-visible \{ outline: 2px solid var\(--ui-ring, var\(--rx-link\)\); outline-offset: -2px \}/)
  assert.match(read('search-button.css'), /\.ui-search-button:focus-visible \{[^}]*outline-offset: -2px \}/)
  const dialog = read('dialog.js')
  assert.match(dialog, /first\?\.focus\(focusOptions\(\)\)/)
})
