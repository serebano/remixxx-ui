import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL(`./ui/lib/${name}.css`, import.meta.url), 'utf8')
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
const lum = c => c.map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
const ratio = (ink, ground, share) => { const [a, b] = [ink.map((v, i) => share * v + (1 - share) * ground[i]), ground].map(lum); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }

test('quiet text keeps 4.5:1 in light and dark, also under the pointer', () => {
  const tokens = read('tokens'), share = name => +new RegExp(`--ui-${name}: color-mix\\(in srgb, var\\(--ui-ink\\) (\\d+)%`).exec(tokens)[1] / 100
  assert.match(tokens, /--ui-quiet: light-dark\(var\(--ui-secondary\), var\(--ui-tertiary\)\)/)
  const [, light] = /--ui-ink: light-dark\((#\w{6}),/.exec(tokens), [, hoverLight, hoverDark] = /--rx-hover:light-dark\((#\w{6}),(#\w{6})\)/.exec(read('base'))
  for (const ground of ['#ffffff', '#f5f5f5', hoverLight]) assert.ok(ratio(rgb(light), rgb(ground), share('secondary')) >= 4.5, `light on ${ground}`)
  // tertiary has one strength for each theme: the dark one is the second
  const dark = +/--ui-tertiary: light-dark\(color-mix\([^;]*?\), color-mix\(in srgb, var\(--ui-ink\) (\d+)%/.exec(tokens)[1] / 100
  for (const ground of ['#181818', '#202020', hoverDark]) assert.ok(ratio(rgb('#ffffff'), rgb(ground), dark) >= 4.5, `dark on ${ground}`)
})

test('breadcrumbs, labels of narrow rows and quiet buttons of a form use the quiet colour', () => {
  assert.match(read('desktop'), /\.rd-crumbs > \.r-button \{[^}]*color: var\(--ui-quiet\)/)
  assert.match(read('column-list'), /content: attr\(data-label\) " "; color: var\(--ui-quiet\)/)
  assert.match(read('dialog'), /\.r-button[^{]*:not\(\[aria-haspopup\]\) \{ padding-inline: 7px; color: var\(--ui-quiet\) \}/)
  assert.match(read('prompt'), /\.rp-level \{ color: var\(--ui-quiet\) \}/)
})

// Some quiet text is as captured, under 4.5, and takes the stronger value when more contrast is asked for. Both states are held.
test('captured quiet text: its own value as a rule, 4.5 and more with more contrast asked for', () => {
  const prompt = read('prompt'), spot = read('spotlight'), more = css => css.slice(css.indexOf('@media (prefers-contrast: more)'))
  const dim = (css, ground, share) => ratio(rgb('#ffffff'), rgb(ground), share / 100)
  assert.match(prompt, /--rp-soft: color-mix\(in srgb, var\(--ui-ink\) 55%, transparent\);/)
  assert.match(prompt, /--rp-quiet: light-dark\(var\(--rp-soft\), color-mix\(in srgb, var\(--ui-ink\) 50%, transparent\)\)/)
  assert.match(more(prompt), /--rp-quiet: var\(--rp-soft\)/)
  assert.match(more(prompt), /:not\(\[role=option\]\):hover\) \.rp-detail \{ color: var\(--rp-secondary, var\(--ui-secondary\)\) \}/)
  assert.match(read('tokens'), /--ui-secondary: color-mix\(in srgb, var\(--ui-ink\) 65%/)
  for (const part of ['rp-note', 'rp-hint', 'rp-item small']) assert.match(prompt, new RegExp(`\\.${part}[^{]*\\{[^}]*var\\(--rp-secondary, var\\(--rp-soft\\)\\)`), part + ' stays')
  assert.ok(dim(prompt, '#2d2d2d', 55) >= 4.5)
  assert.match(prompt, /\.rp-popup\[data-kind=add\] \.rp-note \{ color: var\(--rp-secondary, var\(--rp-quiet\)\) \}/)
  assert.match(prompt, /\.rp-level \{ color: light-dark\(#7540db, #924ff7\) \}/)
  assert.match(more(prompt), /\.rp-level:where[^{]*\{ color: light-dark\(#7540db, #bf97ff\) \}/)
  assert.ok(ratio(rgb('#bf97ff'), rgb('#363636'), 1) >= 4.5 && ratio(rgb('#924ff7'), rgb('#363636'), 1) < 4.5)
  assert.match(spot, /\.r-spot-hint \{[^}]*color: var\(--spot-muted, light-dark\(var\(--spot-soft\), color-mix\(in srgb, var\(--ui-ink\) 38%/)
  assert.match(more(spot), /\.r-spot-hint[^{]*\{ color: var\(--ui-ink\); \}/)
})

// A host's own colour, in the normal look, with more contrast asked for and in forced colours. The value a rule would take is read from
// the sheets: the last rule for the selector that applies in that look, its var() filled from what the host set, else from the library.
const looks = { normal: [], more: ['prefers-contrast: more'], forced: ['forced-colors: active'] }
const applies = (css, look) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(([^)]*)\)[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (all, query, body) => looks[look].includes(query) ? body : '')
const declared = (css, selector, name) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, list]) => { const at = list.indexOf(selector); return at >= 0 && /^(\s*$|\s*,|:where)/.test(list.slice(at + selector.length)) })
  .map(([, , body]) => new RegExp(`(?:^|;)\\s*${name}: ([^;]+?)\\s*(?:;|$)`).exec(body.trim())?.[1]).filter(Boolean).at(-1)
function filled(value, own) {
  const at = value.indexOf('var(')
  if (at < 0) return value
  let depth = 0, end = at + 3, comma = -1
  do { const c = value[end++]; if (c === '(') depth++; else if (c === ')') depth--; else if (c === ',' && depth === 1 && comma < 0) comma = end - 1 } while (depth)
  const name = value.slice(at + 4, comma < 0 ? end - 1 : comma).trim(), is = own(name) ?? (comma < 0 ? `[${name}]` : value.slice(comma + 1, end - 1).trim())
  return value.slice(0, at) + filled(is, own) + filled(value.slice(end), own)
}

test('a colour the host sets for the composer or the search palette wins in every look', () => {
  const host = '#c00000'
  for (const [sheet, token, root, selectors] of [
    ['prompt', '--rp-secondary', '.r-prompt', ['.rp-heading', '.rp-detail', '.rp-item small', '.rp-hint', '.rp-note', '.rp-popup[data-kind=add] .rp-note', '.rp-popup[data-kind=effort]', ':not([role=option]):hover) .rp-detail']],
    ['spotlight', '--spot-muted', '.r-spotlight', ['.r-spot-query::placeholder', '.r-spot-link', '.r-spot-hint']],
  ]) for (const look of Object.keys(looks)) {
    const css = applies(read(sheet), look)
    for (const selector of selectors) {
      const value = declared(css, selector, 'color')
      assert.ok(value, `${sheet} ${selector} ${look}`)
      // With more contrast the search palette writes these two in full ink, over any colour, as it did before.
      if (sheet === 'spotlight' && look === 'more' && selector !== '.r-spot-query::placeholder') assert.equal(value, 'var(--ui-ink)')
      else if (!(sheet === 'spotlight' && look === 'more')) assert.equal(filled(value, name => name === token ? host : declared(css, root, name)), host, `${sheet} ${selector} ${look}`)
    }
  }
})

test('the summary\'s quiet row and the outlined foot button derive their colour from the host\'s token', () => {
  for (const [sheet, selector, property, token] of [['ui', '.r-nav-section[data-rows=small]) .r-nav[data-quiet]', 'color', '--ui-tertiary'], ['dialog', '.ui-dialog-foot .r-button[data-tone=outline]', 'box-shadow', '--ui-strong-stroke']])
    for (const look of Object.keys(looks)) {
      const value = declared(applies(read(sheet), look), selector, property), out = filled(value, name => name === token ? '#c00000' : undefined)
      assert.ok(out.includes('#c00000'), `${sheet} ${look}: ${out}`)
      assert.doesNotMatch(value, /var\(--ui-ink\)/, `${sheet} ${look}`)
      if (look === 'more') assert.doesNotMatch(out, /color-mix/, 'as the host set it')
    }
})

test('the quiet rows of a summary and the placeholder of a field: as captured, stronger with more contrast asked for', () => {
  const ui = read('ui')
  assert.match(ui, /:where\(\.r-nav-section\[data-rows=small\]\) \.r-nav\[data-quiet\][^{]*\{ color: light-dark\(var\(--ui-tertiary\), color-mix\(in srgb, var\(--ui-tertiary\) 80%/)
  assert.match(ui, /@media \(prefers-contrast: more\) \{ \.rx2 :where\(\.r-nav-section\[data-rows=small\]\)[^{]*\{ color: var\(--ui-tertiary\) \} \}/)
  assert.match(read('form-field'), /\.ui-field-input::placeholder \{ color: light-dark\(#757575, var\(--ui-tertiary\)\)/)
  assert.ok(ratio(rgb('#ffffff'), rgb('#2c2c2c'), .5) >= 4.5)
})

test('the ring of a theme tile is fainter in dark as captured, and as strong as before with more contrast asked for', () => {
  const css = read('preferences')
  assert.match(css, /\.pf-mode::after \{[^}]*box-shadow: inset 0 0 0 2px light-dark\(var\(--ui-stroke\), var\(--ui-hairline\)\) \}/)
  assert.match(css, /@media \(prefers-contrast: more\) \{ \.rx2 \.pf-mode::after \{ box-shadow: inset 0 0 0 2px var\(--ui-stroke\) \} \}\s*\.rx2 \.pf-mode:hover::after/)
})

test('tertiary text: on light surfaces 63% of the ink, at least 4.5:1 also on a hovered row; dark keeps the measured 50%', () => {
  const tokens = readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8')
  assert.match(tokens, /--ui-tertiary: light-dark\(color-mix\(in srgb, var\(--ui-ink\) 63%, transparent\), color-mix\(in srgb, var\(--ui-ink\) 50%, transparent\)\);/)
  const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
  const over = (ink, on, a) => '#' + [1, 3, 5].map(i => Math.round(parseInt(ink.slice(i, i + 2), 16) * a + parseInt(on.slice(i, i + 2), 16) * (1 - a)).toString(16).padStart(2, '0')).join('')
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) }
  for (const surface of ['#ffffff', '#fbfbfb', '#f5f5f5', '#ebebeb']) {
    assert.ok(ratio(over('#1a1c1f', surface, .63), surface) >= 4.5, surface + ' at 63%')
  }
  assert.ok(ratio(over('#1a1c1f', '#f5f5f5', .5), '#f5f5f5') < 4.5, 'the 50% it replaces did not pass')
})
