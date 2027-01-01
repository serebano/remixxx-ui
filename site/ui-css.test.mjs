// How the style sheets of the library are written, for the speed of every page that loads them: node --test site/ui-css.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { fix, lists, weight, writeOut } from './ui-checks/css-lists.mjs'

const lib = new URL('./ui/lib/', import.meta.url)

test('every rule can be filed by the last part of its selector', () => {
  const found = readdirSync(lib).filter(f => f.endsWith('.css') && f !== 'remixxx.css').flatMap(f => lists(readFileSync(new URL(f, lib), 'utf8')).map(one => f + ':' + one))
  assert.deepEqual(found, [], 'A list at the end of a selector is tried on every element. Run node site/ui-checks/css-lists.mjs --fix')
})

// WebKit files a :focus-within inside :is() or :not() under every element. Each step of the focus then looks at all elements inside all
// elements around the focus: 9 ms for each such rule in a list of 1,000 rows. Written out, `.row:focus-within .part` costs nothing.
test('no rule for what lies inside an element asks for :focus-within in a list', () => {
  const found = readdirSync(lib).filter(f => f.endsWith('.css')).flatMap(f => (readFileSync(new URL(f, lib), 'utf8').replace(/\/\*[^]*?\*\//g, '').match(/[^{}]+(?=\{)/g) || [])
    .filter(one => /:(?:is|not|where)\([^()]*:focus-within[^()]*\)[^\s,>+~{]*\s+[^\s,>+~{]/.test(one)).map(one => f + ':' + one.trim()))
  assert.deepEqual(found, [], 'Write one selector for each entry')
})

// Whether a browser knows every selector is checked in one: site/ui-checks/lib-checks.mjs.
test('only :nth-child and :nth-last-child take "of" and a selector', () => {
  const found = readdirSync(lib).filter(f => f.endsWith('.css')).flatMap(f => readFileSync(new URL(f, lib), 'utf8').match(/:nth-(?:last-)?of-type\([^)]* of [^)]*\)/g)?.map(one => f + ': ' + one) || [])
  assert.deepEqual(found, [], 'A browser drops the whole rule')
})

test('writing a list out keeps what a selector matches and what it weighs', () => {
  const cases = {
    '.a :is(.b, .c)': ['.a .b', '.a .c'],
    '.a :where(.b, input[type=checkbox])': ['.a :where(.b)', '.a :where(input[type=checkbox])'],
    '.a > :is(svg, .b)': ['.a > :where(svg):not(.z)', '.a > .b'],
    '.a :is(.b, .c .d):hover': ['.a .b:not(.z):hover', '.a .c .d:hover'],
    '.a > :is(.b, .c > .d)': ['.a > .b:not(.z)', '.a > :is(.c > .d)'],
    '.a :is(td, th)::after': ['.a td::after', '.a th::after'],
    '.a > :last-child:is(.b, .c)': ['.a > .b:last-child', '.a > .c:last-child'],
    '.a :is(.b, .c :is(p, h4))': ['.a .b:not(z)', '.a .c p', '.a .c h4'],
    // These are filed already.
    '.a:is(.b, .c)': ['.a:is(.b, .c)'],
    '.a :is(.b, .c) > .d': ['.a :is(.b, .c) > .d'],
    '.a [data-x="1, 2"]:is(:hover, :focus)': ['.a [data-x="1, 2"]:is(:hover, :focus)'],
  }
  for (const [from, to] of Object.entries(cases)) {
    assert.deepEqual(writeOut(from), to)
    for (const one of to) assert.deepEqual(weight(one), weight(from), one)
  }
  assert.deepEqual(weight('#a.b:hover > p::after'), [1, 2, 2])
  assert.deepEqual(weight('.a:where(.b.c):not(.d, e):has(> .f .g)'), [0, 4, 0])
})

test('only selectors are rewritten: comments, strings, keyframes and nested rules stay', () => {
  const css = '/* .a :is(.b, .c) {} */\n@media (hover: hover) {\n  .a :is(.b, .c) { content: ":is(.b, .c) {" }\n}\n@keyframes k { 0%, 50% { opacity: 0 } }\n.x { > :is(.b, .c) { margin: 0 } }\n'
  const out = fix(css)
  assert.equal(out, css.replace('  .a :is(.b, .c) {', '  .a .b, .a .c {').replace('> :is(.b, .c) {', '> .b, > .c {'))
  assert.equal(fix(out), out)
})

test('a part that is a query container has a width', () => {
  const read = file => readFileSync(new URL(file, lib), 'utf8').replace(/\/\*[^]*?\*\/|@import[^;]*;/g, ''), filled = [...read('ui.css').match(/([^{}]*)\{ inline-size: -webkit-fill-available \}/)[1].matchAll(/:where\(([^)]*)\)/g)].map(one => one[1])
  const rules = readdirSync(lib).filter(f => f.endsWith('.css') && f !== 'remixxx.css').flatMap(f => [...read(f).matchAll(/([^{}]*)\{([^{}]*)\}/g)].map(([, name, rule]) => [name.trim().replace(/^\.rx2 /, ''), rule]))
  const wide = new Set(rules.filter(([, rule]) => /(^|[\s;])(width|inline-size|inset-inline)\s*:/.test(rule)).map(([name]) => name))
  const found = rules.filter(([name, rule]) => /container(-type)?:[^;]*(inline-size|\bsize)/.test(rule) && !wide.has(name)).map(([name]) => name)
  // Always laid out as a block of the part they are in.
  const inside = ['.ui-review > .ui-virtual-list', '.ui-thread-rail', '.rd-settings:where([data-react-settings])', '.ui-desk-work']
  assert.deepEqual(found.filter(name => !inside.includes(name)).sort(), filled.sort(), 'Add the part to the shared rule in ui.css')
})

// In a list of 500 rows WebKit on macOS 27.2 took about three times as long to lay out text with a letter spacing. These are the parts a page has many of.
const PARTS = /\.(?:r-nav|r-nav-item|r-button|r-setting-label|ui-table|ui-items|ui-item-[\w-]+|ui-tree-row|ui-virtual-row)$/
const spacedParts = css => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]*)\{([^{}]*)\}/g)].flatMap(([, names, rule]) => {
  const value = rule.match(/letter-spacing:\s*([^;}]+)/)?.[1].trim()
  if (!value || /^(?:normal|0|inherit)$/.test(value)) return []
  // What only narrows a part is taken away, innermost brackets first: [data-tone=ghost], :hover, :not(.r-only), a second class.
  let list = names
  for (let before; before !== list;) { before = list; list = list.replace(/\[[^[\]]*\]|::?[\w-]+\([^()]*\)|::?[\w-]+(?!\()/g, '') }
  return list.split(',').some(one => PARTS.test(one.trim().replace(/(\.(?:r-nav|r-button|r-setting-label))(?:\.[\w-]+)+$/, '$1'))) ? [names.trim()] : []
})
test('buttons, rows, setting labels and items have no letter spacing of their own', () => {
  const css = readFileSync(new URL('ui.css', lib), 'utf8'), body = name => css.match(new RegExp(`^\\.rx2 \\.${name} \\{([^}]*)\\}`, 'm'))?.[1] ?? assert.fail(name)
  for (const name of ['r-button', 'r-setting-label']) assert.match(body(name), /letter-spacing: normal/, name)
  for (const name of ['.rx2 .r-button[data-tone=ghost]', '.rx2 .pf-content .r-setting-label', '.rx2 .r-button:not([data-tone=solid], .r-only):hover', '.a, .rx2 .r-nav[aria-current]']) assert.equal(spacedParts(name + ' { letter-spacing: -.08px }').length, 1, name)
  assert.deepEqual(spacedParts('.rx2 .r-button > span { letter-spacing: 1px } .rx2 .r-button { letter-spacing: normal }'), [])
  // The name of the app and the free pills of a profile are spaced as captured, and a page has few of them.
  const captured = ['ui.css: .rx2 .r-button[data-size=title]', 'desktop.css: .rx2 .rd-page-tabs[data-look=pills] > .r-segments > .r-button']
  const spaced = readdirSync(lib).filter(f => f.endsWith('.css') && f !== 'dialog.css').flatMap(f => spacedParts(readFileSync(new URL(f, lib), 'utf8')).map(name => f + ': ' + name))
  assert.deepEqual(spaced.sort(), captured.sort())
})

test('every @import stands before the rules, where the browser reads it', () => {
  const late = []
  for (const dir of ['./ui/', './ui/lib/']) for (const file of readdirSync(new URL(dir, import.meta.url)).filter(name => name.endsWith('.css'))) {
    const text = readFileSync(new URL(dir + file, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '')
    if (/@import/.test(text.slice(text.search(/\{/) + 1)) && text.includes('{')) late.push(file)
  }
  assert.deepEqual(late, [])
})

// A textarea with the class of a field is as high as its rows: in a form field, a dialog, a settings row and React alike.
test('no rule fixes the height of a textarea.r-field, so its rows and a height of the host count', () => {
  const bare = f => readFileSync(new URL(f, lib), 'utf8').replace(/\/\*[^]*?\*\//g, '')
  const last = one => one.trim().split(/\s*[>+~]\s*(?![^()]*\))|\s+(?![^()]*\))/).at(-1)
  const found = readdirSync(lib).filter(f => f.endsWith('.css')).flatMap(f => [...bare(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , body]) => /(?:^|;)\s*(?:height|block-size)\s*:(?!\s*auto\b)/.test(body))
    .flatMap(([, selectors]) => selectors.trim().split(/,(?![^()]*\))/))
    // Nested rules too: a bar gives its height to all it holds, but not to a text of several lines.
    .filter(one => { const end = last(one); return end.includes('.r-field') && !/:not\([^()]*\btextarea\b/.test(end) && !/^select\b|:is\(input,\s*select\)/.test(end) && !one.includes('.pf-search ') }) // that is the input of a search
    .map(one => f + ': ' + one.trim()))
  assert.deepEqual(found, [])
  assert.match(bare('ui.css'), /^\.rx2 :where\(textarea\.r-field\) \{ min-height: var\(--ui-field\) \}/m, 'one row is still a target of the size of a field')
})

test('unavailable Send retains its focus outline and hover target', () => {
  const css = readFileSync(new URL('./ui/lib/agent-field.css', import.meta.url), 'utf8')
  const rule = css.match(/\.ui-agent-field \.r-tools > \.r-button\[aria-disabled=true\] \{([^}]+)\}/)
  assert.match(rule[1], /color: var\(--rx-muted\)/)
  assert.doesNotMatch(rule[1], /pointer-events: none|outline: none/)
})
