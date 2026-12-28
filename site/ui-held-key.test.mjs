// A held Enter or Space acts only where it was pressed. Real browsers are driven apart from this: here is the rule itself.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const here = dirname(fileURLToPath(import.meta.url)), lib = join(here, 'ui/lib')
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), join(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom/package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS'

test('held key: every module that moves the focus brings the guard', () => {
  const reach = (file, seen = new Set) => {
    if (seen.has(file)) return seen
    seen.add(file)
    for (const [, next] of readFileSync(join(lib, file), 'utf8').matchAll(/^(?:import|export|\})[^\n]*['"]\.\/([\w-]+\.js)['"]/gm)) reach(next, seen)
    return seen
  }
  const moves = readdirSync(lib).filter(file => file.endsWith('.js') && file !== 'releases.js' && /\.focus\(|showModal\(|showPopover/.test(readFileSync(join(lib, file), 'utf8')))
  // The separator and the tooltip put the focus nowhere new. The arrow keys of a table are used by parts that have the guard.
  assert.deepEqual(moves.filter(file => !reach(file).has('held-key.js')), ['split.js', 'table-keys.js', 'tooltip.js'])
  assert.ok(JSON.parse(readFileSync(join(lib, 'package.json'), 'utf8')).sideEffects.includes('./held-key.js'), 'a bundler keeps it')
})

test('held key: a press acts on the element it began on, and nowhere else until it is let go', { skip }, async () => {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<button id="a">Open</button><button id="b">Pay</button><input id="c"><button id="d" aria-expanded="false">Menu</button><div role="button" tabindex="0" aria-expanded="false" id="e"><input id="f"><button id="g">More</button></div><details><summary id="i">Section</summary></details>')
  const { guardHeldKeys } = await import('./ui/lib/held-key.js')
  guardHeldKeys(window)
  guardHeldKeys(window)
  const [a, b, c, d, e, f, g, i] = [...'abcdefgi'].map(id => window.document.getElementById(id))
  let heard = 0
  for (const el of [a, b, c, d]) el.addEventListener('keydown', () => heard++)
  // True when the browser may act on it.
  const send = (type, el, key, repeat = false) => el.dispatchEvent(new window.KeyboardEvent(type, { key, repeat, bubbles: true, cancelable: true }))
  for (const key of ['Enter', ' ']) {
    assert.ok(send('keydown', a, key))
    heard = 0
    assert.deepEqual([send('keydown', b, key, true), send('keydown', c, key, true), heard], [false, false, 0], 'its repeats reach neither a button nor a field that took the focus')
    assert.equal(send('keyup', b, key), key === 'Enter', 'Space does not press the button it is let go on')
    assert.ok(send('keydown', b, key) && send('keyup', b, key), 'a new press acts at once')
    assert.ok(send('keydown', b, key) && send('keydown', b, key, true), 'a button that keeps the focus repeats, as a stepper does')
    assert.ok(send('keydown', c, key) && send('keydown', c, key, true), 'and so does a field')
    for (const el of [d, e, i]) {
      assert.ok(send('keydown', el, key) && !send('keydown', el, key, true), 'what opens and closes does it once: a button, a card, a summary')
      send('keyup', el, key)
    }
    for (const el of [f, g]) {
      assert.ok(send('keydown', el, key) && send('keydown', el, key, true), 'what stands in such a card repeats')
      send('keyup', el, key)
    }
    assert.equal(send('keydown', b, key, true), false, 'a key that was already down when the page came does nothing')
  }
  send('keydown', a, 'Enter')
  assert.equal(send('keypress', b, 'Enter'), false, 'the focus moved during the keydown')
  send('keyup', b, 'Enter')
  send('keydown', a, ' ')
  assert.deepEqual([send('keypress', b, ' '), send('keypress', c, ' ')], [false, true], 'a letter still goes to the field that took the focus')
  assert.ok(send('keydown', a, 'ArrowDown') && send('keydown', b, 'ArrowDown', true), 'other keys are not touched')
})

test('confirm: a held key confirms once', { skip }, async () => {
  const { held } = await import('./ui/lib/held-key.js'), { definition } = await import('./ui/lib/confirm.js')
  const runs = [], self = { props: { open: true, title: 'Pay?', action: 'Pay', typed: 'yes', run: () => { runs.push(1); throw new Error('No') } }, id: 'x', render() {} }
  self.e = definition.make(self)
  const all = [], h = (tag, props, ...kids) => { all.push(props ?? {}); return kids }
  definition.view(self.props, h, self)
  assert.equal(all.find(p => p.className?.includes('ui-confirm-action')).onKeyDown, held)
  self.e.typed = 'yes'
  const enter = repeat => self.e.enter({ key: 'Enter', repeat, preventDefault() {} })
  enter(false)
  await new Promise(done => setTimeout(done))
  enter(true)
  assert.equal(runs.length, 1, 'a run that failed does not start again from the key that is still down')
  enter(false)
  assert.equal(runs.length, 2)
})

test('popover: its button opens it with the focus inside, and the late toggle event moves nothing', { skip }, async () => {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<button id="t">Sort by</button><div id="p"><button id="a">Name</button><button id="b">Edited</button></div>')
  const { focusOnOpen } = await import('./ui/lib/held-key.js'), doc = window.document, [t, p, a, b] = [...'tpab'].map(id => doc.getElementById(id))
  const fire = (type, newState) => p.dispatchEvent(Object.assign(new window.Event(type), { newState })), at = () => doc.activeElement
  // As the platform does it: beforetoggle at once, toggle in a task of its own, which the test sends.
  let open = false, first = [a]
  p.matches = () => open
  p.showPopover = () => { fire('beforetoggle', 'open'); open = true }
  p.hidePopover = () => { fire('beforetoggle', 'closed'); open = false }
  t.popoverTargetElement = p
  // It is placed before it has the focus.
  const placed = []
  focusOnOpen(t, p, () => first, () => placed.push(open, at()))
  t.focus()
  t.click()
  assert.deepEqual([open, at(), placed], [true, a, [true, t]], 'at once')
  b.focus()
  fire('toggle', 'open')
  assert.equal(at(), b, 'what a key did since stays')
  t.focus()
  t.click()
  fire('toggle', 'closed')
  assert.deepEqual([open, at()], [false, t], 'the button closes it')
  first = [b]
  t.click()
  assert.equal(at(), b, 'asked at each opening')
  t.focus()
  fire('toggle', 'open')
  assert.equal(at(), t, 'also a focus that went back stays')
  p.hidePopover()
  p.showPopover()
  fire('toggle', 'open')
  assert.equal(at(), b, 'opened by the host')
  p.hidePopover()
  t.focus()
  p.showPopover()
  a.focus()
  fire('toggle', 'open')
  assert.equal(at(), a)
  p.hidePopover()
  // One that passes the focus on to a part of it, and one that takes none.
  const group = { focus: () => b.focus() }, none = { focus() {} }
  first = [none, group, a]
  t.focus()
  t.click()
  assert.equal(at(), b, 'passed on')
  fire('toggle', 'open')
  assert.equal(at(), b, 'and it stays there')
  p.hidePopover()
  // The host fills it in a click listener of its own, which runs after the opening.
  const late = doc.createElement('input')
  late.value = 'Notes'
  first = [a]
  const fill = () => { p.append(late); first = [late, a] }
  t.addEventListener('click', fill)
  t.click()
  assert.equal(at(), a)
  fire('toggle', 'open')
  assert.deepEqual([at(), late.selectionEnd], [late, 5], 'a field filled in meanwhile')
  a.focus()
  fire('toggle', 'open')
  assert.equal(at(), a, 'only once')
  p.hidePopover()
  first = [a]
  t.click()
  b.focus()
  fire('toggle', 'open')
  assert.equal(at(), b, 'not when a key has moved on')
  p.hidePopover()
  t.removeEventListener('click', fill)
  // A host that replaces the content at every click: the field that had the focus leaves the page.
  const renew = () => { first[0].remove(); first = [p.appendChild(doc.createElement('input'))] }
  first = [p.appendChild(doc.createElement('input'))]
  t.addEventListener('click', renew)
  for (let i = 0; i < 2; i++) {
    t.click()
    assert.equal(at(), doc.body)
    fire('toggle', 'open')
    assert.equal(at(), first[0], 'the new field')
    p.hidePopover()
  }
  t.click()
  t.focus()
  fire('toggle', 'open')
  assert.equal(at(), t, 'not when the focus went elsewhere')
  p.hidePopover()
  t.removeEventListener('click', renew)
  // One that takes the same field out and puts it back.
  const again = () => { first[0].remove(); p.append(first[0]) }
  t.addEventListener('click', again)
  for (let i = 0; i < 2; i++) {
    t.click()
    assert.equal(at(), doc.body)
    fire('toggle', 'open')
    assert.equal(at(), first[0], 'the same field')
    p.hidePopover()
  }
  t.removeEventListener('click', again)
  first = [late]
  t.click()
  late.setSelectionRange(5, 5)
  fire('toggle', 'open')
  assert.equal(late.selectionStart, 5, 'the caret stays')
  p.hidePopover()
  t.popoverTargetElement = null
  t.click()
  assert.equal(open, false, 'the button has another popover, or none')
  t.popoverTargetElement = p
  t.addEventListener('click', event => event.preventDefault(), true)
  t.click()
  assert.equal(open, false, 'a host that refuses the click')
})

for (const shadow of [false, true]) test('popover, ' + (shadow ? 'in a shadow root' : 'in the page') + ': a focus that is lost comes back, one the host put elsewhere stays', { skip }, async () => {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<div id="host"></div><input id="outside">')
  const { focusOnOpen } = await import('./ui/lib/held-key.js'), doc = window.document, host = doc.getElementById('host'), outside = doc.getElementById('outside')
  const root = shadow ? host.attachShadow({ mode: 'open' }) : host
  root.innerHTML = '<button></button><div><input></div>'
  const [t, p] = root.children, field = p.firstChild, fire = (type, newState) => p.dispatchEvent(Object.assign(new window.Event(type), { newState }))
  let open = false, act
  p.matches = () => open
  p.showPopover = () => { fire('beforetoggle', 'open'); open = true }
  p.hidePopover = () => { fire('beforetoggle', 'closed'); open = false }
  t.popoverTargetElement = p
  focusOnOpen(t, p, () => [p.firstChild])
  t.addEventListener('click', () => act())
  // The page names the host element for a focus inside its shadow root.
  const after = change => {
    act = change
    t.click()
    fire('toggle', 'open')
    const at = [doc.activeElement, field.getRootNode().activeElement]
    p.hidePopover()
    return at
  }
  const inside = [shadow ? host : field, field]
  assert.deepEqual(after(() => {}), inside)
  assert.equal(after(() => outside.focus())[0], outside, 'where the host put it')
  assert.deepEqual(after(() => { field.remove(); p.append(field) }), inside, 'the same field, put back')
  assert.deepEqual(after(() => field.blur()), inside, 'taken away, and given to nothing')
})
