// Rest: nothing in the library moves without an end unless it is declared here with its reason and with what stops it.
// Precedent: an endless dash animation on a page at rest cost 9 % of a processor core while nothing happened.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

const lib = new URL('./ui/lib/', import.meta.url)
const read = name => readFileSync(new URL(name, lib), 'utf8')
const files = end => readdirSync(lib).filter(name => name.endsWith(end) && !name.endsWith('.d.ts')).sort()

// Every endless animation: the file, its keyframes, the state it needs, and why it may run without an end.
// "state" is a part of the selector that must be there: the animation exists only while that state does.
const ENDLESS = [
  ['blocks.css', 'rk-rotate', '.rk-spin', 'A spinner: it exists only while a block waits for its content. A rotation, composed without painting.'],
  ['dialog.css', 'ui-dialog-spin', '', 'A spinner in a dialog button: drawn only while its action runs.'],
  ['menu.css', 'ui-menu-spin', '', 'A spinner in a menu row: drawn only while the row loads.'],
  ['page.css', 'ui-item-wait', '.ui-item-wait', 'The placeholder of a row that loads: the class is there only until its content arrives.'],
  ['progress.css', 'ui-progress-travel', '[data-unknown]', 'Progress of unknown length: only while the work runs and has no measure.'],
  ['route-flow.css', 'ui-routes-run', '[data-run]', 'Dashes that say work arrives: only with `active`, in view, for a few seconds after each arrival (rest.js).'],
  ['spinner.css', 'ui-spin', '.ui-spin', 'The spinner of the library: a host shows it only while something waits. A rotation, composed without painting.'],
  ['spotlight.css', 'r-spot-turn', '[data-busy]', 'The spinner of the search field: only while a search runs.'],
  ['tab-strip.css', 'ui-tab-spin', '[data-state=pending]', 'The spinner of a tab: only while the tab says pending.'],
  ['thread.css', 'rk-rotate', '.ui-thread-spin', 'The spinner of a thread: only while an answer or older messages load.'],
  ['ui.css', 'r-progress-turn', '[data-state=busy]', 'The arc of a progress button: only while its action runs.'],
  ['wizard.css', 'ui-wizard-run', '[data-unknown]', 'Progress of unknown length in a wizard step: only while the step runs.'],
]

// Each rule that holds `infinite`, with the selector in front of it.
function endless(css) {
  const found = []
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*\binfinite\b[^{}]*)\}/g)) {
    const selector = match[1].replace(/\/\*[\s\S]*?\*\//g, '').trim().split('\n').pop().trim()
    found.push({ selector, name: /animation:\s*([\w-]+)/.exec(match[2])?.[1] })
  }
  return found
}

test('every endless animation of the library is declared with its reason and needs a state', () => {
  const seen = []
  for (const file of files('.css')) {
    for (const rule of endless(read(file))) {
      const known = ENDLESS.find(([name, keyframes]) => name === file && keyframes === rule.name)
      assert.ok(known, `${file}: "${rule.selector}" runs "${rule.name}" without an end and is not declared in ui-rest.test.mjs. Say why it may, and what stops it, or give it an end.`)
      assert.ok(known[3].length > 30, `${file}: ${rule.name} needs a reason`)
      assert.ok(rule.selector.includes(known[2]), `${file}: "${rule.selector}" must need ${known[2]}, so that it runs only in that state`)
      seen.push(file + ' ' + rule.name)
    }
  }
  // Nothing is declared that is no longer there.
  assert.deepEqual(seen.sort(), ENDLESS.map(([file, name]) => file + ' ' + name).sort())
})

test('the dashes of a route flow never run by default', () => {
  const css = read('route-flow.css')
  assert.equal(css.split('infinite').length, 2)
  assert.ok(!css.includes(':not([data-still])'))
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) \{\s*\.ui-routes\[data-run\] \.ui-routes-dash \{ animation: ui-routes-run 1s linear infinite \}\s*\}/)
})

test('one rule pauses every animation while the page is hidden, and one file says when', () => {
  assert.ok(read('ui.css').includes(':root[data-ui-rest] *, :root[data-ui-rest] *::before, :root[data-ui-rest] *::after { animation-play-state: paused !important }'))
  const rest = read('rest.js')
  assert.match(rest, /document\.addEventListener\('visibilitychange', look\)/)
  assert.match(rest, /document\.hidden \? root\(\)\.setAttribute\('data-ui-rest', ''\) : root\(\)\.removeAttribute\('data-ui-rest'\)/)
  // It is loaded with every part that takes keys, and a bundler may not drop it.
  assert.ok(read('held-key.js').includes("import './rest.js'"))
  assert.ok(JSON.parse(read('package.json')).sideEffects.includes('./rest.js'))
})

test('no part of the library has a timer that repeats without an end', () => {
  for (const file of files('.js')) {
    const code = read(file)
    assert.ok(!/\bsetInterval\s*\(/.test(code), `${file}: setInterval repeats while nothing happens. Use one setTimeout set by an event, as restAfter in rest.js.`)
    // A frame callback that asks for itself again with no condition is a loop that never rests.
    for (const match of code.matchAll(/(?:const|let|function)\s+(\w+)\s*=?\s*(?:\([^)]*\)|\w*)\s*(?:=>)?\s*\{([^{}]*)\}/g)) {
      const again = new RegExp('^\\s*(?:\\w+\\.)*requestAnimationFrame\\(' + match[1] + '\\)\\s*;?\\s*$', 'm')
      assert.ok(!again.test(match[2]), `${file}: ${match[1]} asks for the next frame without a condition`)
    }
  }
})

test('rest.js marks a hidden page and runs motion only for a while after an arrival', async () => {
  const old = { document: globalThis.document }
  const marks = new Map, heard = {}
  const fake = { hidden: false, documentElement: { hasAttribute: name => marks.has(name), setAttribute: (name, value) => marks.set(name, value), removeAttribute: name => marks.delete(name) },
    addEventListener: (name, fn) => { heard[name] = fn } }
  try {
    globalThis.document = fake
    const { restAfter } = await import(new URL('rest.js?rest-test', lib).href)
    assert.deepEqual([marks.has('data-ui-rest-watch'), marks.has('data-ui-rest')], [true, false])
    fake.hidden = true
    heard.visibilitychange()
    assert.equal(marks.has('data-ui-rest'), true)
    fake.hidden = false
    heard.visibilitychange()
    assert.equal(marks.has('data-ui-rest'), false)
    let drawn = 0
    const rest = restAfter(() => drawn++, 40)
    assert.deepEqual([rest.running(true), rest.running(false)], [false, false])
    rest.changed()
    assert.deepEqual([rest.running(true), rest.running(false), rest.running(undefined)], [true, false, false])
    await new Promise(done => setTimeout(done, 110))
    // One timer, one call, and at rest again.
    assert.deepEqual([rest.running(true), drawn], [false, 1])
    // Out of view it rests, in view it may run again.
    let seen
    const el = { ownerDocument: { defaultView: { IntersectionObserver: class { constructor(fn) { seen = fn } observe() {} disconnect() { seen = null } } } } }
    const leave = rest.watch(el)
    rest.changed()
    seen([{ isIntersecting: false }])
    assert.deepEqual([rest.running(true), drawn], [false, 2])
    seen([{ isIntersecting: true }])
    assert.deepEqual([rest.running(true), drawn], [true, 3])
    leave()
    assert.equal(seen, null)
    await new Promise(done => setTimeout(done, 90))
    // Leaving took the timer along.
    assert.equal(drawn, 3)
  } finally {
    globalThis.document = old.document
  }
})

test('the cursor of the terminal blinks a counted number of times and starts again when it moves', () => {
  const css = read('terminal.css'), js = read('terminal.js')
  assert.match(css, /\.ui-terminal\[data-focus\] \.ui-term-cursor\[data-blink=true\] \{ animation: ui-term-blink 1\.06s steps\(1\) 19 \}/)
  assert.ok(!css.includes('infinite'))
  // A move restarts a running blink in place, and a finished one by naming it again; never for a terminal without the keyboard.
  assert.match(js, /if \(cursor\.getAttribute\('data-blink'\) !== 'true' \|\| !el\.hasAttribute\('data-focus'\)\) return\s+const blink = cursor\.getAnimations\(\)\[0\]\s+if \(blink\) blink\.currentTime = 0\s+else \{ cursor\.style\.animationName = 'none'; void cursor\.offsetWidth; cursor\.style\.animationName = '' \}/)
})
