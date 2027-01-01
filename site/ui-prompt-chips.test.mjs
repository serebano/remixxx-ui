// Chips of the message field, alone and in composer and promptBox, without a browser:
// node --test site/ui-prompt-chips.test.mjs
// The DOM is jsdom, found as in ui-preview.test.mjs. jsdom has no layout: wrapping, the cut of a long name, the
// scrolling row, colours, focus rings and real keys are checked in a browser before a release.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const sleep = ms => new Promise(done => setTimeout(done, ms))

let lib, w, doc, React, act, createRoot, server, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-prompt-chips-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2" data-theme="dark"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // jsdom has no popovers, no ResizeObserver and no CSS.supports: promptBox asks for them.
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  w.HTMLElement.prototype.showPopover = w.HTMLElement.prototype.hidePopover = function () {}
  for (const name of ['role', 'ariaLabel', 'ariaSelected', 'ariaPressed', 'ariaExpanded', 'ariaHasPopup', 'ariaValueText']) {
    if (name in w.Element.prototype) continue
    const attribute = name === 'role' ? name : 'aria-' + name.slice(4).toLowerCase()
    Object.defineProperty(w.Element.prototype, name, { get() { return this.getAttribute(attribute) }, set(value) { value == null ? this.removeAttribute(attribute) : this.setAttribute(attribute, value) } })
  }
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), ResizeObserver: w.ResizeObserver, MutationObserver: w.MutationObserver,
    AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w), matchMedia: () => ({ matches: true }), CSS: { supports: () => true },
    innerWidth: 1000, innerHeight: 800, IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react')
  act = React.act
  createRoot = need('react-dom/client').createRoot
  server = need('react-dom/server')
  lib = {}
  for (const name of ['prompt-chips', 'index', 'prompt', 'labels', 'react-shell']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const root = () => doc.querySelector('main')
const made = []
const put = view => { made.push(view); return root().appendChild(view) }
const h = (...args) => React.createElement(...args)
async function mount(element) {
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  await act(async () => view.render(element))
  made.push({ dispose: () => act(async () => view.unmount()) })
  return { host, render: next => act(async () => view.render(next)) }
}
if (deps) test.afterEach(async () => {
  for (const view of made.splice(0)) await view.dispose?.()
  root().replaceChildren()
})
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }))
const key = (el, name, more) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }); el.dispatchEvent(event); return event }
const $ = (el, selector) => el.querySelector(selector)
const $$ = (el, selector) => [...el.querySelectorAll(selector)]
function shape(node) {
  if (node.nodeType === 3) return node.data
  const attrs = {}
  for (const { name, value } of node.attributes) attrs[name] = value
  return [node.localName, Object.fromEntries(Object.entries(attrs).sort()), ...[...node.childNodes].filter(kid => kid.nodeType === 1 || kid.data).map(shape)]
}

const NOTE = { id: 'n1', label: 'Note 1', glyph: 'pin', name: 'Note 1 on the menu button. Open it', action: 'note.open', args: { n: 1 } }
const GONE = { id: 'n2', label: 'Note 2', glyph: 'pin', tone: 'warning' }
const ERROR = { id: 'e1', label: 'Error · src/Menu.svelte:14', tone: 'error', removeLabel: 'Remove the error src/Menu.svelte:14', removeAction: 'context.detach', removeArgs: { error: 'e1' } }
const three = () => [NOTE, GONE, ERROR]
const ids = row => $$(row, '.ui-prompt-chip').map(el => el.dataset.id)
/** A row that removes what its crosses ask for, in a form with a text field. */
function field(start = three(), more) {
  const seen = []
  let chips = start
  const row = lib['prompt-chips'].promptChips({
    label: 'Goes with your message', chips,
    onPress: (...got) => seen.push(['press', ...got]),
    onRemove: (...got) => { seen.push(['remove', ...got]); row.update({ chips: chips = chips.filter(chip => chip.id !== got[0]) })},
    ...more,
  })
  const form = doc.createElement('form'), text = doc.createElement('textarea')
  form.append(row, text)
  put(form)
  made.push(row)
  return { row, text, seen, form, set: next => row.update({ chips: chips = next }) }
}

test('a chip is a body to press and its own cross: names, signs and typed actions', { skip }, async () => {
  const { row, seen } = field()
  assert.deepEqual([row.className, row.getAttribute('role'), row.getAttribute('aria-label'), row.hasAttribute('data-empty')], ['ui-prompt-chips', 'group', 'Goes with your message', false])
  const [note, gone, error] = $$(row, '.ui-prompt-chip')
  const [body, cross] = $$(note, 'button')
  assert.deepEqual([body.className, body.dataset.tone, body.dataset.size, body.type, body.tabIndex], ['r-button ui-prompt-chip-body', 'outline', 'small', 'button', 0])
  assert.deepEqual([body.getAttribute('aria-label'), body.title, body.textContent, body.dataset.action, body.dataset.args], ['Note 1 on the menu button. Open it', 'Note 1 on the menu button. Open it', 'Note 1', 'note.open', '{"n":1}'])
  assert.deepEqual([cross.className, cross.dataset.tone, cross.getAttribute('aria-label'), cross.title, cross.tabIndex, cross.textContent], ['r-button r-only ui-prompt-chip-remove', 'ghost', 'Remove Note 1', 'Remove Note 1', 0, ''])
  // Without a spoken name the words are read, and they are the tooltip.
  assert.deepEqual([$(gone, 'button').hasAttribute('aria-label'), $(gone, 'button').title], [false, 'Note 2'])
  // A tone gives a sign in the place of the icon, and no tone gives none.
  assert.deepEqual([note.dataset.sign, gone.dataset.sign, error.dataset.sign], [undefined, 'warning', 'error'])
  assert.equal($$(row, '.ui-prompt-chip-body > svg').length, 3)
  const off = $(error, '.ui-prompt-chip-remove')
  assert.deepEqual([off.getAttribute('aria-label'), off.dataset.action, off.dataset.args], ['Remove the error src/Menu.svelte:14', 'context.detach', '{"error":"e1"}'])
  press(body)
  assert.deepEqual(seen, [['press', 'n1', { action: 'note.open', args: { n: 1 } }]], 'the body reports a press and nothing else')
  body.dispatchEvent(new w.MouseEvent('click', { bubbles: true, detail: 2 }))
  assert.equal(seen.length, 1, 'the second click of a double click is not a press')
  press($(gone, 'button'))
  assert.deepEqual(seen[1], ['press', 'n2'])
  seen.length = 0
  press(off)
  assert.deepEqual(seen, [['remove', 'e1', { action: 'context.detach', args: { error: 'e1' } }]], 'the cross reports the removal and nothing else')
  await sleep(0)
  assert.deepEqual(ids(row), ['n1', 'n2'])
})

test('without onPress the bodies are text, without onRemove there is no cross, and the words can be given', { skip }, () => {
  const row = put(lib['prompt-chips'].promptChips({ label: 'Sent with it', chips: three() }))
  assert.equal($$(row, 'button').length, 0)
  assert.deepEqual([$(row, '.ui-prompt-chip-body').localName, $(row, '.ui-prompt-chip-body').title], ['span', 'Note 1'])
  row.update({ onRemove() {}, labels: { chipRemove: name => name + ' entfernen' } })
  return sleep(0).then(() => {
    assert.deepEqual($$(row, 'button').map(el => el.getAttribute('aria-label')), ['Note 1 entfernen', 'Note 2 entfernen', 'Remove the error src/Menu.svelte:14'])
    assert.deepEqual([lib.labels.labels().chipRemove('Note 1'), lib.labels.labels().chipRemoved('Note 1')], ['Remove Note 1', 'Note 1 removed'])
  })
})

test('the host adds and removes: kept chips keep their elements, the text field is not touched', { skip }, async () => {
  const { row, text, set } = field()
  text.value = 'The menu should close.'
  text.focus()
  text.setSelectionRange(4, 8)
  const [first, second] = $$(row, '.ui-prompt-chip'), said = $(row, '.ui-prompt-chips-said')
  set([NOTE, GONE, ERROR, { id: 'n3', label: 'Note 3' }])
  await sleep(0)
  assert.deepEqual(ids(row), ['n1', 'n2', 'e1', 'n3'])
  set([GONE, { id: 'n3', label: 'Note 3' }])
  await sleep(0)
  assert.deepEqual(ids(row), ['n2', 'n3'])
  assert.equal($(row, '.ui-prompt-chip'), second, 'a chip that stays keeps its element')
  assert.equal(first.isConnected, false)
  assert.deepEqual([doc.activeElement, text.value, text.selectionStart, text.selectionEnd], [text, 'The menu should close.', 4, 8])
  assert.equal(said.textContent, '', 'chips that the host takes away are not announced')
  set([])
  await sleep(0)
  assert.deepEqual([row.hasAttribute('data-empty'), row.isConnected, $(row, '.ui-prompt-chips-said') === said, doc.activeElement], [true, true, true, text])
})

test('a removal the person asked for is said once, and the focus goes to the chip in its place, the one before, then the field', { skip }, async () => {
  const { row, text, seen } = field()
  const said = $(row, '.ui-prompt-chips-said'), crosses = () => $$(row, '.ui-prompt-chip-remove')
  assert.deepEqual([said.getAttribute('role'), said.classList.contains('ui-spoken'), said.textContent], ['status', true, ''])
  // With the pointer the cross does not take the focus: the caret stays where it is.
  text.focus()
  const down = new w.MouseEvent('mousedown', { bubbles: true, cancelable: true })
  crosses()[0].dispatchEvent(down)
  press(crosses()[0])
  await sleep(0)
  assert.deepEqual([down.defaultPrevented, doc.activeElement, said.textContent, ids(row)], [true, text, 'Note 1 removed', ['n2', 'e1']])
  // With the keyboard the focus is on the cross, and must not be lost.
  crosses()[0].focus()
  press(crosses()[0])
  await sleep(0)
  assert.deepEqual([ids(row), doc.activeElement === crosses()[0], said.textContent], [['e1'], true, 'Note 2 removed'])
  const event = key(crosses()[0], 'Delete')
  await sleep(0)
  assert.deepEqual([event.defaultPrevented, ids(row), doc.activeElement, said.textContent.trim()], [true, [], text, 'Error · src/Menu.svelte:14 removed'])
  assert.deepEqual(seen.map(([what, id]) => what + ' ' + id), ['remove n1', 'remove n2', 'remove e1'])
})

test('the last chip of several leaves: the one before takes the focus; the same words twice are said twice', { skip }, async () => {
  const twin = [{ id: 'a', label: 'Note' }, { id: 'b', label: 'Note' }, { id: 'c', label: 'Note' }]
  const { row } = field(twin)
  const said = $(row, '.ui-prompt-chips-said'), bodies = () => $$(row, '.ui-prompt-chip-body')
  bodies()[2].focus()
  key(bodies()[2], 'Backspace')
  await sleep(0)
  assert.deepEqual([ids(row), doc.activeElement === $$(row, '.ui-prompt-chip-remove')[1], said.textContent], [['a', 'b'], true, 'Note removed'])
  key(doc.activeElement, 'Backspace')
  await sleep(0)
  assert.deepEqual([ids(row), said.textContent], [['a'], 'Note removed\u00a0'])
  // A held key, a key with a modifier and other keys remove nothing.
  for (const more of [{ repeat: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }]) assert.equal(key(doc.activeElement, 'Backspace', more).defaultPrevented, false)
  key(doc.activeElement, 'a')
  await sleep(0)
  assert.deepEqual(ids(row), ['a'])
  // Enter that is held down is one press.
  assert.equal(key(doc.activeElement, 'Enter', { repeat: true }).defaultPrevented, true)
})

test('a focused chip that the host takes away hands the focus on, without words', { skip }, async () => {
  const { row, text, set } = field()
  $$(row, '.ui-prompt-chip-body')[1].focus()
  set([NOTE, ERROR])
  await sleep(0)
  assert.equal(doc.activeElement, $$(row, '.ui-prompt-chip-remove')[1])
  set([])
  await sleep(0)
  assert.deepEqual([doc.activeElement, $(row, '.ui-prompt-chips-said').textContent], [text, ''])
  // A field given by the host wins over the textarea of the form.
  const other = root().appendChild(doc.createElement('input')), own = field([NOTE], { field: { current: other } })
  $(own.row, '.ui-prompt-chip-remove').focus()
  own.set([])
  await sleep(0)
  assert.equal(doc.activeElement, other)
})

test('fieldKey: Backspace in an empty field goes to the last cross and removes nothing', { skip }, async () => {
  const { row, text, seen } = field()
  text.onkeydown = event => { row.fieldKey(event) }
  text.focus()
  text.value = 'x'
  assert.equal(key(text, 'Backspace').defaultPrevented, false, 'a field with text keeps the key')
  text.value = ''
  for (const more of [{ repeat: true }, { isComposing: true }, { metaKey: true }, { altKey: true }, { ctrlKey: true }]) assert.equal(key(text, 'Backspace', more).defaultPrevented, false)
  assert.equal(key(text, 'Delete').defaultPrevented, false)
  assert.equal(doc.activeElement, text)
  assert.equal(key(text, 'Backspace').defaultPrevented, true)
  assert.deepEqual([doc.activeElement === $$(row, '.ui-prompt-chip-remove')[2], seen.length, ids(row).length], [true, 0, 3])
  key(doc.activeElement, 'Backspace')
  await sleep(0)
  assert.deepEqual([ids(row), doc.activeElement === $$(row, '.ui-prompt-chip-remove')[1]], [['n1', 'n2'], true])
  // Nothing to go to: the key stays with the field.
  const bare = field([], {})
  assert.equal(bare.row.fieldKey(key(bare.text, 'Backspace')), false)
  const fixed = put(lib['prompt-chips'].promptChips({ label: 'Sent', chips: three() }))
  assert.equal(fixed.fieldKey({ key: 'Backspace', target: bare.text, preventDefault() {} }), false)
  // The event of React carries the one of the browser.
  let taken = false
  text.value = ''
  assert.equal(row.fieldKey({ nativeEvent: { key: 'Backspace', target: text, preventDefault() { taken = true } } }), true)
  assert.equal(taken, true)
})

test('fieldKey: the key that ends an input method and a rich text field with text keep Backspace', { skip }, () => {
  const { row, text } = field()
  text.focus()
  assert.equal(row.fieldKey(key(text, 'Backspace', { keyCode: 229 })), false, 'WebKit: the composition is over, only the code tells')
  const rich = root().appendChild(doc.createElement('div'))
  rich.textContent = 'Some words'
  const at = target => ({ key: 'Backspace', target, preventDefault() {} })
  assert.equal(row.fieldKey(at(rich)), false, 'an editable element has no value')
  assert.equal(doc.activeElement, text)
  rich.textContent = ''
  assert.equal(row.fieldKey(at(rich)), true)
})

test('a double click on a cross removes one chip', { skip }, async () => {
  const { row, seen } = field()
  const click = detail => $(row, '.ui-prompt-chip-remove').dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  click(1)
  await sleep(0)
  click(2)
  await sleep(0)
  assert.deepEqual([seen.length, ids(row)], [1, ['n2', 'e1']])
})

test('a host that takes a while: each removal is said, and chips cleared on sending are not', { skip }, async () => {
  const { row, set } = field(three(), { onRemove() {} }), said = $(row, '.ui-prompt-chips-said'), crosses = $$(row, '.ui-prompt-chip-remove')
  press(crosses[0])
  press(crosses[1])
  set([GONE, ERROR])
  await sleep(0)
  assert.equal(said.textContent, 'Note 1 removed')
  set([ERROR])
  await sleep(0)
  assert.equal(said.textContent, 'Note 2 removed')
  // The host asked first and the person kept the chip. Then the message is sent.
  const kept = field(three(), { onRemove() {} }), line = $(kept.row, '.ui-prompt-chips-said')
  press($(kept.row, '.ui-prompt-chip-remove'))
  kept.set([])
  await sleep(0)
  assert.equal(line.textContent, '')
})

test('several chips leave at once: the focus goes to the one that followed', { skip }, async () => {
  const chips = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, label: id })), { row, set } = field(chips)
  $$(row, '.ui-prompt-chip-remove')[2].focus()
  set(chips.slice(3))
  await sleep(0)
  assert.equal(doc.activeElement.closest('.ui-prompt-chip')?.dataset.id, 'd')
})

test('composer: the row stands before the text, chips alone can be sent, and a composer without chips is as it was', { skip }, async () => {
  const sent = []
  let chips = [NOTE]
  const row = lib['prompt-chips'].promptChips({ label: 'Goes with your message', chips, onRemove(id) { row.update({ chips: chips = chips.filter(chip => chip.id !== id) }) } })
  const form = put(lib.index.composer({ chips: row, placeholder: 'Apply this note.', onSend: text => sent.push(text) }))
  made.push(row)
  const text = $(form, 'textarea'), send = $(form, '[type=submit]')
  assert.deepEqual([...form.children].map(el => el.className), ['ui-prompt-chips', '', 'r-tools'])
  assert.equal(send.disabled, false, 'a chip alone can be sent')
  text.focus()
  key(text, 'Enter')
  assert.deepEqual(sent, [''])
  // Backspace in the empty text goes to the chip, then removes it; Send follows the row.
  assert.equal(key(text, 'Backspace').defaultPrevented, true)
  assert.equal(doc.activeElement, $(row, '.ui-prompt-chip-remove'))
  key(doc.activeElement, 'Backspace')
  await sleep(10)
  assert.deepEqual([ids(row), doc.activeElement, send.disabled], [[], text, true])
  key(text, 'Enter')
  assert.deepEqual(sent, [''], 'nothing to send')
  row.update({ chips: chips = [GONE] })
  await sleep(10)
  assert.equal(send.disabled, false, 'the host added a chip')
  text.value = 'Fix it'
  text.dispatchEvent(new w.Event('input', { bubbles: true }))
  row.update({ chips: chips = [] })
  await sleep(10)
  assert.equal(send.disabled, false, 'text alone can be sent')
  // Without chips nothing is different.
  const plain = put(lib.index.composer({ onSend: text => sent.push(text) }))
  assert.deepEqual([[...plain.children].map(el => el.localName), $(plain, '[type=submit]').disabled], [['textarea', 'div'], true])
  key($(plain, 'textarea'), 'Enter')
  assert.equal(key($(plain, 'textarea'), 'Backspace').defaultPrevented, false)
  assert.deepEqual(sent, [''])
})

test('promptBox: chips open the one-row form, can be sent alone, and Backspace goes to them', { skip }, async () => {
  const sent = []
  let chips = []
  const row = lib['prompt-chips'].promptChips({ label: 'Goes with your message', chips, onRemove(id) { row.update({ chips: chips = chips.filter(chip => chip.id !== id) }) } })
  const form = put(lib.prompt.promptBox({ chips: row, compact: 'row', approvals: [], levels: [], onSend: text => sent.push(text) }))
  made.push(row)
  const text = $(form, 'textarea'), send = $(form, '.rp-send')
  assert.equal(form.firstElementChild, row)
  assert.deepEqual([form.hasAttribute('data-row'), send.disabled], [true, true])
  row.update({ chips: chips = [NOTE, ERROR] })
  await sleep(10)
  assert.deepEqual([form.hasAttribute('data-row'), send.disabled, send.type], [false, false, 'submit'])
  text.focus()
  assert.equal(key(text, 'Backspace').defaultPrevented, true)
  assert.equal(doc.activeElement, $$(row, '.ui-prompt-chip-remove')[1])
  key(doc.activeElement, 'Delete')
  await sleep(10)
  assert.deepEqual([ids(row), form.hasAttribute('data-row')], [['n1'], false])
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }))
  assert.deepEqual(sent, [''])
  row.update({ chips: chips = [] })
  await sleep(10)
  assert.deepEqual([form.hasAttribute('data-row'), send.disabled], [true, true])
  // Without chips nothing is different.
  const plain = put(lib.prompt.promptBox({ approvals: [], levels: [] }))
  assert.deepEqual([[...plain.children].map(el => el.className), $(plain, '.rp-send').disabled], [['rp-previews', 'rp-draft', 'rp-toolbar', 'rp-popup'], true])
})

test('the React form gives the same elements, renders on a server and behaves the same', { skip }, async () => {
  const { PromptChips } = lib['react-shell'], options = { label: 'Goes with your message', chips: three(), onPress() {}, onRemove() {} }
  for (const more of [options, { label: 'Sent with it', chips: three() }, { label: 'None', chips: [], onRemove() {} }]) {
    const node = put(lib['prompt-chips'].promptChips(more)), { host } = await mount(h(PromptChips, more))
    assert.deepEqual(shape(host.firstElementChild), shape(node), more.label)
  }
  assert.match(server.renderToStaticMarkup(h(PromptChips, options)), /^<div class="ui-prompt-chips" role="group" aria-label="Goes with your message"><span class="ui-prompt-chips-said ui-spoken" role="status"><\/span><span class="ui-prompt-chip" data-id="n1">[^]*aria-label="Remove Note 1"/)
  const seen = []
  let ref, setChips
  function Field() {
    const [chips, set] = React.useState(three), text = React.useRef(null), row = React.useRef(null)
    setChips = set
    return h('form', null,
      h(PromptChips, { ref: el => { ref = row.current = el }, field: text, label: 'Goes with your message', chips, onPress: id => seen.push('press ' + id), onRemove: id => { seen.push('remove ' + id); set(chips.filter(chip => chip.id !== id)) } }),
      h('textarea', { ref: text, onKeyDown: event => { row.current.fieldKey(event) } }))
  }
  const { host } = await mount(h(Field))
  const row = $(host, '.ui-prompt-chips'), text = $(host, 'textarea'), said = $(row, '.ui-prompt-chips-said'), crosses = () => $$(row, '.ui-prompt-chip-remove')
  assert.equal(ref, row)
  assert.equal(typeof ref.fieldKey, 'function')
  await act(async () => press($(row, '.ui-prompt-chip-body')))
  assert.deepEqual(seen, ['press n1'])
  // The host adds one while the person types: the same field, the same caret.
  await act(async () => { text.focus(); text.value = 'abc'; text.setSelectionRange(1, 2) })
  const first = $(row, '.ui-prompt-chip')
  await act(async () => setChips(chips => [...chips, { id: 'n9', label: 'Note 9' }]))
  assert.deepEqual([ids(row), $(row, '.ui-prompt-chip') === first, doc.activeElement, text.selectionStart, text.selectionEnd, said.textContent], [['n1', 'n2', 'e1', 'n9'], true, text, 1, 2, ''])
  await act(async () => setChips(chips => chips.filter(chip => chip.id !== 'n9')))
  assert.deepEqual([ids(row), doc.activeElement, said.textContent], [['n1', 'n2', 'e1'], text, ''])
  // Backspace in the empty field, then on the chip.
  await act(async () => { text.value = ''; key(text, 'Backspace') })
  assert.equal(doc.activeElement, crosses()[2])
  await act(async () => key(doc.activeElement, 'Backspace'))
  assert.deepEqual([ids(row), doc.activeElement === crosses()[1], said.textContent], [['n1', 'n2'], true, 'Error · src/Menu.svelte:14 removed'])
  await act(async () => press(crosses()[1]))
  await act(async () => press(crosses()[0]))
  assert.deepEqual([ids(row), doc.activeElement, said.textContent, row.hasAttribute('data-empty')], [[], text, 'Note 1 removed', true])
})

test('the style sheet: no weight on the width, no motion, and the text cannot be selected in WebKit either', () => {
  const css = readFileSync(new URL('./ui/lib/prompt-chips.css', import.meta.url), 'utf8')
  assert.match(css, /^:where\(\.ui-prompt-chips\) \{ inline-size: /m)
  assert.doesNotMatch(css, /transition|animation|@keyframes/)
  assert.match(css, /user-select: none; -webkit-user-select: none/)
  assert.doesNotMatch(css, /:has\(/)
  // The one-row form of promptBox is a flex row: an empty row in its flow left the text field no width.
  assert.match(css, /\.ui-prompt-chips\[data-empty\] \{ position: absolute;/)
})

test('without field-sizing both composers set the height of the text by one function: after typing, sending, a value from the host and a new width', { skip }, async () => {
  const supports = CSS.supports, Observer = globalThis.ResizeObserver, watched = []
  CSS.supports = () => false
  globalThis.ResizeObserver = class { constructor(run) { this.run = run } observe(node) { watched.push([node, this.run]) } disconnect() {} }
  try {
    for (const make of [options => lib.index.composer(options), options => lib.prompt.promptBox(options)]) {
      const sent = [], lone = make({ value: 'One\nTwo\nThree', onSend: text => sent.push(text) }), area = $(lone, 'textarea')
      let high = 0
      Object.defineProperty(area, 'scrollHeight', { get: () => high })
      let wide = 0
      const resize = async () => { watched.filter(([node]) => node === area).forEach(([, run]) => run([{ contentRect: { width: wide } }])); await sleep(40) }
      assert.ok(watched.some(([node]) => node === area), 'the field is watched for its first layout')
      await resize()
      assert.equal(area.style.height, 'auto', 'nothing to measure before it is in the page')
      put(lone)
      high = 60
      wide = 300
      await resize()
      assert.equal(area.style.height, '60px', 'the first layout of a given text')
      high = 70
      await resize()
      assert.equal(area.style.height, '60px', 'the same width is not measured again: its own new height would call it for ever')
      wide = 200
      await resize()
      assert.equal(area.style.height, '70px', 'a new width')
      high = 80
      area.value = 'One\nTwo\nThree\nFour'
      assert.deepEqual([area.style.height, area.value], ['80px', 'One\nTwo\nThree\nFour'], 'a value set by the host')
      high = 100
      area.dispatchEvent(new w.Event('input', { bubbles: true }))
      assert.equal(area.style.height, '100px', 'typing')
      high = 40
      key(area, 'Enter')
      assert.deepEqual([sent.length, area.value, area.style.height], [1, '', '40px'], 'after sending')
      high = 80
      area.value = 'One\nTwo\nThree\nFour'
      const form = area.closest('form')
      form.addEventListener('reset', () => { high = 20 })
      form.reset()
      await sleep(40)
      assert.deepEqual([area.value, area.style.height], ['', '20px'], 'a reset of the form, measured after the fields are empty')
    }
    // The one-row form of promptBox has its height from the style sheet.
    const row = put(lib.prompt.promptBox({ compact: 'row' })), text = $(row, 'textarea')
    Object.defineProperty(text, 'scrollHeight', { configurable: true, get: () => 36 })
    Object.defineProperty(text, 'clientHeight', { get: () => 36 })
    text.value = 'Short'
    assert.deepEqual([row.hasAttribute('data-row'), text.style.height], [true, ''])
    // The observer changes no size while it reports: the engine would report an error of the page. The next frame does.
    Object.defineProperty(text, 'scrollHeight', { get: () => 56 })
    watched.filter(([node]) => node === text).forEach(([, run]) => run([{ contentRect: { width: 90 } }]))
    assert.equal(row.hasAttribute('data-row'), true)
    await sleep(40)
    assert.equal(row.hasAttribute('data-row'), false, 'a width that no longer holds the text')
    assert.equal(readFileSync(new URL('./ui/lib/index.js', import.meta.url), 'utf8').includes('scrollHeight') || readFileSync(new URL('./ui/lib/prompt.js', import.meta.url), 'utf8').includes("style.height = text.scrollHeight"), false, 'neither has a copy of its own')
  } finally {
    CSS.supports = supports
    globalThis.ResizeObserver = Observer
  }
  // A global CSS without supports, as a test page may have: the form is built and measures nothing.
  const whole = globalThis.CSS
  globalThis.CSS = { escape: String }
  try {
    for (const make of [lib.index.composer, lib.prompt.promptBox]) assert.equal(Object.hasOwn($(make({}), 'textarea'), 'value'), false)
  } finally { globalThis.CSS = whole }
  // With field-sizing nothing is set and the field keeps its own value property.
  const native = put(lib.index.composer({ value: 'One\nTwo' })), field = $(native, 'textarea')
  assert.deepEqual([field.style.height, Object.hasOwn(field, 'value')], ['', false])
})

test('composer: a line beside Send describes it, can change and go, and the row of tools has one height', { skip }, () => {
  const form = put(lib.index.composer({ note: 'Choose a model first' }))
  const note = form.querySelector('.r-tools-note'), send = form.querySelector('.r-tools > button:last-child')
  assert.equal(note.textContent, 'Choose a model first')
  assert.equal(note.nextElementSibling, send)
  assert.equal(send.getAttribute('aria-describedby'), note.id)
  assert.equal(note.title, 'Choose a model first')
  form.setNote('')
  assert.equal(note.hidden, true)
  assert.equal(send.hasAttribute('aria-describedby'), false)
  form.setNote('Ready')
  assert.equal(note.hidden, false)
  assert.equal(note.textContent, 'Ready')
  const plain = put(lib.index.composer({}))
  assert.equal(plain.querySelector('.r-tools-note').hidden, true)
  assert.equal(plain.querySelector('.r-tools > button:last-child').hasAttribute('aria-describedby'), false)
  const css = readFileSync(join(here, 'ui/lib/ui.css'), 'utf8'), thread = readFileSync(join(here, 'ui/lib/thread.css'), 'utf8')
  assert.match(css, /\.rx2 \.r-composer > \.r-tools > \.r-button \{ min-height: var\(--ui-control\) \}/)
  assert.match(css, /\.rx2 \.r-tools-note \{[^}]*text-overflow: ellipsis; white-space: nowrap \}/)
  assert.match(css, /\.rx2 \.r-composer \.r-notice, \.rx2 \.r-dock > \.r-notice \{ box-sizing: border-box; inline-size: auto; align-self: stretch \}/)
  assert.match(thread, /padding-inline: max\(var\(--ui-thread-inset, 16px\), \(100% - var\(--ui-thread-column\)\) \/ 2\)/)
  assert.match(thread, /\.ui-message:not\(\[data-from=user\]\) > \.ui-message-foot > \.ui-message-hint:first-child \{ margin-inline-start: 4px \}/)
})

test('the controlled source composer renders on the server and keeps its editor, selection and callbacks in StrictMode', { skip }, async () => {
  const R = await import(pathToFileURL(join(temp, 'lib/react-agent-field.js')).href)
  const source = { id: 'codex', name: 'Codex', provider: 'OpenAI', state: 'ready', model: 'model',
    models: [{ id: 'model', name: 'Sample model', abilities: { pictures: false } }],
    limits: [{ id: 'week', name: 'Week', used_percent: 80 }] }
  const seen = []
  const props = { sources: [source], chosen: source.id, onChange() {}, value: 'Draft', onInput() {},
    onSend: text => seen.push(text), attachments: [{ id: 'photo', kind: 'image', name: 'Example' }], onRemove: id => seen.push(id) }
  const draw = p => h(React.StrictMode, null, h(R.AgentComposer, p))
  const html = server.renderToStaticMarkup(draw(props))
  assert.match(html, /aria-label="Source: Codex \(OpenAI\)"/)
  assert.match(html, /not read by Sample model/)
  assert.match(html, /near limit/)
  for (const name of ['UsageRing', 'UsagePanel', 'MeterRow', 'FactRow', 'AttachmentChip', 'SourceButton', 'FactsLine'])
    assert.equal(typeof R[name], 'function')
  const { host, render } = await mount(draw(props))
  const area = $(host, 'textarea')
  area.focus()
  area.setSelectionRange(1, 4)
  await render(draw({ ...props, sources: [{ ...source, limits: null }], onSend: text => seen.push('send ' + text) }))
  assert.equal($(host, 'textarea'), area)
  assert.equal(doc.activeElement, area)
  assert.deepEqual([area.selectionStart, area.selectionEnd], [1, 4])
  assert.doesNotMatch(host.textContent, /near limit/)
  await act(async () => key(area, 'Enter'))
  await act(async () => press($(host, '[data-remove]')))
  assert.deepEqual(seen, ['send Draft', 'photo'])
})
