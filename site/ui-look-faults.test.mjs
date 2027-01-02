// Faults that a measuring pass over all pages of an app found in parts of the library, each held by its rule.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }); return .2126 * r + .7152 * g + .0722 * b }
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05)
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))

test('an empty number field of a settings row is wide enough to read and to press', () => {
  assert.match(css('react.css'), /\.r-setting input\[type=number\]:not\(\.r-controls \*\) \{ inline-size: auto; min-inline-size: 64px; max-inline-size: 96px/)
})

test('in a row of the routing canvas everything pressed has the height of the row, and the grip has the colour of quiet words', () => {
  const sheet = css('routing-canvas.css')
  assert.match(sheet, /\.r \{[^}]*min-height:30px/)
  assert.match(sheet, /\.r > \.to \{ height:30px \}/)
  assert.match(sheet, /\.r > \.sw\.s \{ height:30px; padding:7px 0; box-sizing:border-box; background-clip:content-box \}/, 'the small switch is drawn 16 high in a box of 30')
  assert.match(sheet, /\.r > \.sw\.s::after \{ top:9px \}/)
  assert.match(sheet, /\.grip \{[^}]*color:var\(--rx-muted\);/)
  assert.doesNotMatch(sheet, /\.grip \{[^}]*color-mix/)
})

test('a switch that is on and disabled does not carry the colour of action', () => {
  const sheet = css('ui.css')
  assert.match(sheet, /\.rx2 \.r-switch:checked \{ background: var\(--ui-send\) \}/)
  assert.match(sheet, /\.rx2 \.r-switch:disabled:checked \{ background: color-mix\(in srgb, var\(--rx-text\) 42%, transparent\) \}/)
  assert.ok(sheet.indexOf('.r-switch:disabled:checked') > sheet.indexOf('.r-switch:checked {'), 'the rule of the disabled one comes later')
})

test('the counts of added and removed lines are words: 4.5 to 1 on a light and on a dark ground', () => {
  const sheet = css('thread.css')
  const added = sheet.match(/\[data-kind=added\] \{ color: light-dark\((#\w{6}), var\(--ui-add\)\) \}/), removed = sheet.match(/\[data-kind=removed\] \{ color: light-dark\(var\(--ui-remove\), (#\w{6})\) \}/)
  assert.ok(added && removed)
  assert.ok(ratio(rgb(added[1]), [255, 255, 255]) >= 4.5)
  assert.ok(ratio(rgb(removed[1]), [24, 24, 24]) >= 4.5)
})
