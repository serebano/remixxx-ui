// Less transparency: with the system setting, or data-transparency="reduced", nothing readable stands on a see-through or blurred
// surface: node --test site/ui-transparency.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { closing, entries } from './ui-checks/css-lists.mjs'

const lib = new URL('./ui/lib/', import.meta.url)
const read = file => readFileSync(new URL(file, lib), 'utf8').replace(/\/\*[^]*?\*\//g, '')
const files = readdirSync(lib).filter(file => file.endsWith('.css') && file !== 'remixxx.css')
/** Every rule: [file, selector, declarations]. A rule that holds other rules has its own declarations too. */
const rules = files.flatMap(file => {
  const text = read(file), out = [], open = []
  let from = 0
  const cut = to => { const one = text.slice(from, to).trim().replace(/\s+/g, ' '), colon = one.indexOf(':'); from = to + 1; return [one, [one.slice(0, colon).trim(), one.slice(colon + 1).trim()]] }
  for (let i = 0, quote = ''; i < text.length; i++) {
    const c = text[i]
    if (quote) { if (c === quote) quote = '' } else if (c === '"' || c === "'") quote = c
    else if (c === '(') i = closing(text, i) - 1
    else if (c === '{') { const rule = [file, cut(i)[0], []]; open.push(rule); out.push(rule) }
    else if (c === ';' || c === '}') {
      const [one, pair] = cut(i)
      if (one && open.length) open.at(-1)[2].push(pair)
      if (c === '}') open.pop()
    }
  }
  assert.equal(open.length, 0, file)
  return out
})
const tokens = {}
for (const [file, name, body] of rules) if (file === 'tokens.css' && name === '.rx2') for (const [key, value] of body) if (key.startsWith('--')) tokens[key] = value

/** The value with its variables put in, or null where the browser would find it invalid. */
function put(value, solid, own = {}) {
  for (let at; (at = value.indexOf('var(')) >= 0;) {
    const end = closing(value, at + 3), inside = value.slice(at + 4, end - 1), comma = inside.indexOf(','), name = (comma < 0 ? inside : inside.slice(0, comma)).trim()
    let is = name === '--ui-solid' ? solid ? '' : null : own[name] ?? tokens[name] ?? (name.startsWith('--ui-solid') ? assert.fail('Not a token: ' + name) : comma < 0 ? name.slice(2) : null)
    if (is !== null) is = put(is, solid, own)
    if (is === null && comma >= 0) is = put(inside.slice(comma + 1).trim(), solid, own)
    if (is === null) return null
    value = value.slice(0, at) + is + value.slice(end)
  }
  return value.trim()
}
const clear = /transparent|#(?:[\da-f]{3}[\da-e]|[\da-f]{6}(?!ff)[\da-f]{2})\b/i
/** The lowest layer of a ground: what lies over it may be a tint. */
const ground = value => entries(value ?? '').at(-1) ?? ''
/** What a rule draws: its grounds and its filters. */
const drawn = body => body.filter(([key]) => /^background(-color|-image)?$|backdrop-filter$/.test(key)).map(([key, value]) => [key, value, Object.fromEntries(body.filter(([name]) => name.startsWith('--')))])

// The surfaces that let what is under them through. Each is found by the rule that paints it.
const surfaces = {
  'menu.css': ['.ui-menu', '.ui-menu-search'],
  'ui.css': ['.rx2 .r-select .r-options, .rx2 .r-menu:not(.z), .rx2 .rs-menu:not(.z)', '.rx2 .r-dock > .r-callout', '> h3::after'],
  'react.css': ['.rx2 .rr-menu'],
  'dialog.css': ['.ui-dialog[data-side=center]:not([data-surface=form], [data-surface=gallery], [data-surface=bare], [data-dim=viewer], [data-over]) > .ui-dialog-panel', '.ui-dialog[data-dim=viewer]'],
  'spotlight.css': ['.rx2 .r-spotlight'],
  'prompt.css': ['.rx2 .r-prompt .rp-popup', '.rx2 .r-prompt .rp-popup[data-kind=models]', '.rx2 .rp-preview button, .rx2 .rp-preview button:hover:enabled'],
  'directory.css': ['.ui-dir-prompt', '.ui-dir-prompts:has(> .ui-dir-prompts-picture) .ui-dir-prompt'],
  'thread.css': ['[data-look=chat][data-under] ~ .r-dock > .r-callout'],
}
// Nothing to read stands on these. They say that the page behind is out of reach, or where a dragged tab lands, and show it for that.
const signs = ['.ui-dialog', '.ui-dialog[data-dim=task]', '.rx2 .r-spotlight::backdrop', '.rx2 .rr-overlay::backdrop', '.rs-sheet::backdrop', '.rx2 .r-dialog::backdrop', '.ui-pane-drop']
// Black or the ink of the text at a small share over a ground that is solid.
const tints = ['.ui-card-picture', '.ui-card-main:not(:disabled):hover > .ui-card-picture', '.ui-dialog .r-panel:has(> .r-message)',
  // The current and the marked rows of the review desk, and its marked cards: the accent over the page or over the card.
  '.ui-desk-list .ui-item-row[data-current]:not(.z)', '.ui-desk-list .ui-item-row[data-selected]:not([data-current])', '.rx2 .ui-desk-card[data-marked]']

// A menu is opaque with or without the setting: what lies under an open menu must not read through it.
const opaque = ['.ui-menu', '.ui-menu-search', '.rx2 .r-select .r-options, .rx2 .r-menu:not(.z), .rx2 .rs-menu:not(.z)', '.rx2 .rr-menu']

test('every see-through surface is solid under the setting and as it was without it', () => {
  for (const [file, names] of Object.entries(surfaces)) for (const name of names) {
    const found = rules.filter(rule => rule[0] === file && rule[1] === name).flatMap(rule => drawn(rule[2]))
    assert.ok(found.length, `${file} ${name}`)
    assert.equal(found.some(([, value, own]) => clear.test(ground(put(value, false, own)))), !opaque.includes(name), `${file} ${name}: ${opaque.includes(name) ? 'opaque' : 'see-through'} without the setting`)
    for (const [key, value, own] of found) {
      const on = put(value, true, own)
      assert.ok(on && !clear.test(ground(on)) && !/blur\((?!0)/.test(on), `${file} ${name} { ${key}: ${on} }`)
    }
  }
})

// The fade under the sticky head of a settings page, and at the edge of the page of one entry, is the flat ground seen through a mask.
// Under the setting it is not drawn.
for (const [page, sheet, place] of [['settings page', 'settings.css', /\.pf-(tabs|bar)\b[^,]*::after/], ['page of one entry', 'directory.css', /\.ui-dir-page\[data-width=narrow\]::before/]])
test(`the fade of a ${page} is a mask on a solid ground, and absent under the setting`, () => {
  const body = rules.filter(rule => rule[0] === sheet && place.test(rule[1])).flatMap(rule => rule[2])
  const masks = body.filter(([key]) => /^(-webkit-)?mask-image$/.test(key)), grounds = body.filter(([key]) => /^background(-color|-image)?$/.test(key))
  assert.deepEqual(masks.map(([key]) => key), ['-webkit-mask-image', 'mask-image'])
  for (const [, value] of masks) assert.match(value, /^linear-gradient\(.*#0000\)$/)
  assert.equal(grounds.length, 1)
  assert.ok(!clear.test(ground(put(grounds[0][1], false))))
  assert.equal(put(grounds[0][1], true), 'none')
})

// The fades of a conversation are the ground, solid, seen through a mask: under the setting there is no mask.
test('a fade over a conversation is a mask on a solid ground, and no mask under the setting', () => {
  for (const name of ['.ui-thread[data-under]::before', '.ui-thread[data-head][data-under]::before']) {
    const body = rules.filter(rule => rule[0] === 'thread.css' && rule[1] === name).flatMap(rule => rule[2])
    const masks = body.filter(([key]) => /^(-webkit-)?mask-image$/.test(key))
    assert.deepEqual(masks.map(([key]) => key), ['-webkit-mask-image', 'mask-image'], name)
    for (const [key, value] of masks) {
      assert.match(put(value, false), /^linear-gradient\(.*(#0000|rgb\(0 0 0 \/)/, `${name} { ${key} }`)
      assert.equal(put(value, true), 'none', `${name} { ${key} }`)
    }
    for (const [, value] of body.filter(([key]) => /^background(-color|-image)?$/.test(key))) assert.ok(!clear.test(ground(put(value, false))), name + ': the ground itself is solid')
  }
})

test('no blur is left anywhere under the setting', () => {
  let count = 0
  for (const [file, name, body] of rules) for (const [key, value] of body) if (key.endsWith('backdrop-filter')) {
    count++
    assert.match(put(value, false), /^blur\([\d.]+px\)$/, file + ' ' + name)
    assert.equal(put(value, true), 'none', file + ' ' + name)
  }
  assert.ok(count >= 14, String(count))
  for (const file of readdirSync(lib).filter(file => file.endsWith('.js') && file !== 'releases.js'))
    for (const line of readFileSync(new URL(file, lib), 'utf8').split('\n')) if (/["'`]blur\(/.test(line)) assert.fail(file + ': a blur in a script goes through var(--ui-solid-none, …)')
})

test('a new see-through ground is in one of the lists', () => {
  const known = [...Object.values(surfaces).flat(), ...signs, ...tints], lost = []
  for (const [file, name, body] of rules) for (const [key, value, own] of drawn(body)) {
    if (key.endsWith('filter') || known.includes(name)) continue
    // A tint of ink or of a tone is not a surface: a surface has a colour with an alpha of its own, or lets a share of the page colour through.
    const on = put(value, true, own)
    if (on && /#[\da-f]{6}(?!ff)[\da-f]{2}\b|#[\da-f]{3}[1-9a-e]\b|rgb\([^)]*\/|color-mix\(in srgb, (?:rx-bg|#[\da-f]+) [\d.]+%, (?:transparent|#0000)/i.test(on.replace(/color-mix\(in srgb, #(?:2e83ff|85a8d0|1a1c1f)[^)]*\)/g, ''))) lost.push(`${file} ${name} { ${key}: ${on} }`)
  }
  assert.deepEqual(lost.filter(one => !/pf-head-status/.test(one)), [])
})

test('the setting and the attribute set the one switch, and nothing else', () => {
  const css = read('tokens.css')
  assert.match(css, /@media \(prefers-reduced-transparency: reduce\) \{ \.rx2 \{ --ui-solid: ; \} \}/)
  assert.match(css, /\n\[data-transparency=reduced\] \{ --ui-solid: ; \}/)
  assert.equal(files.map(read).join('').match(/--ui-solid:/g).length, 2)
  for (const name of Object.keys(tokens).filter(name => name.startsWith('--ui-solid-'))) {
    assert.equal(put(tokens[name], false), null, name + ' is not there without the setting')
    assert.ok(put(tokens[name], true), name)
  }
})

test('the band over a conversation is drawn only where messages go under the bar', () => {
  // The compound selectors of .ui-thread itself, matched and ordered as a browser does it.
  const parts = text => [...text.matchAll(/\[([\w-]+)(?:=([\w-]+))?\]/g)]
  const fits = (own, [, name, value]) => name in own && (value === undefined || own[name] === value)
  const band = rules.flatMap(([file, name, body]) => file === 'thread.css' && /^\.ui-thread(?:\[[^\]]+\]|:not\([^)]*\))*::before$/.test(name) ? [[name, body.find(([key]) => key === 'content')?.[1]]] : []).filter(([, value]) => value)
  assert.ok(band.length >= 3, String(band.length))
  const content = (own, solid) => band.map(([name, value], at) => {
    const not = [...name.matchAll(/:not\(([^)]*)\)/g)].map(one => one[1]), is = parts(name.replace(/:not\([^)]*\)/g, ''))
    return is.every(one => fits(own, one)) && !not.some(list => parts(list).some(one => fits(own, one))) && [is.length + not.length, at, value]
  }).filter(Boolean).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , value]) => put(value, solid)).at(-1)
  const chat = { 'data-look': 'chat', 'data-under': '' }, messages = { ...chat, 'data-look': 'messages' }, head = { 'data-head': '' }, composer = { 'data-under': 'composer' }
  for (const [own, off, on] of [
    [chat, '""', '""'], [messages, 'none', '""'], [{ ...messages, ...head }, '""', '""'],
    // Under the composer only, the conversation begins below the bar: a band would lie over its first messages.
    [{ ...chat, ...composer }, 'none', 'none'], [{ ...messages, ...composer }, 'none', 'none'], [{ ...messages, ...composer, ...head }, 'none', 'none'],
  ]) assert.deepEqual([content(own, false), content(own, true)], [off, on], JSON.stringify(own))
})
