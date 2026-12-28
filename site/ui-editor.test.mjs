// Code editor, without a browser: node --test site/ui-editor.test.mjs
// The DOM is jsdom, found as in ui-status.test.mjs. It has no layout and no commands, so typing is a changed value with
// an input event. Real keys, undo, selection, scrolling and speed are in the browser checks named in ui-shell.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const tick = () => new Promise(done => setTimeout(done, 20))
let w, doc, codeEditor, CodeEditor, React, createRoot, server
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-editor-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><body></body>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 220 } })
  w.HTMLElement.prototype.scrollBy = function (x, y) { this.scrollLeft += x; this.scrollTop += y }
  Object.assign(globalThis, { window: w, document: doc, ResizeObserver: class { observe() {} disconnect() {} }, AbortController: w.AbortController, AbortSignal: w.AbortSignal, IS_REACT_ACT_ENVIRONMENT: true })
  React = need('react'); createRoot = need('react-dom/client').createRoot; server = need('react-dom/server')
  codeEditor = (await import(pathToFileURL(join(temp, 'lib/code-editor.js')))).codeEditor
  CodeEditor = (await import(pathToFileURL(join(temp, 'lib/react-shell.js')))).CodeEditor
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const base = { label: 'a.js', documentId: 'a', defaultValue: 'one\ntwo\nthree', undoLimit: 50, labels: { exitHint: 'Escape, then Tab' } }
const $ = (el, name) => el.querySelector('.ui-editor-' + name)
const numbers = el => $(el, 'numbers').dataset.text.trim().split('\n').map(Number)
const drawn = el => [...el.querySelectorAll('.ui-editor-row')].map(row => [row.style.transform.match(/[\d.]+/)[0] / 22, [...row.children].map(word => word.dataset.text).join('')]).sort((a, b) => a[0] - b[0])
const type = (el, from, to, text, inputType = 'insertText') => {
  const field = $(el, 'field')
  field.setRangeText(text, from, to, 'end')
  field.dispatchEvent(new w.InputEvent('input', { inputType, bubbles: true }))
}
function open(options) {
  const log = [], el = codeEditor({ ...base, onChange: () => log.push('change'), onDirtyChange: dirty => log.push(dirty), ...options })
  doc.body.replaceChildren(el)
  return { el, log, field: $(el, 'field') }
}

test('one named field with the text, the way out, and the numbers of the lines', { skip }, () => {
  const { el, field, log } = open()
  assert.deepEqual([field.value, field.getAttribute('aria-label'), doc.getElementById(field.getAttribute('aria-describedby')).textContent], [base.defaultValue, 'a.js', 'Escape, then Tab'])
  el.update({ label: 'b.js' }); el.getValue()
  assert.equal(field.getAttribute('aria-label'), 'b.js')
  assert.deepEqual([field.getAttribute('spellcheck'), field.getAttribute('autocorrect'), field.getAttribute('wrap')].map(String), ['false', 'off', 'off'])
  assert.equal(el.querySelector('.ui-editor-rows').textContent, '', 'drawn letters are no text of the document')
  el.dispose(); assert.deepEqual(log, [])
})

test('change is reported for each key, unsaved only when it starts and stops', { skip }, () => {
  const { el, log } = open()
  type(el, 0, 0, 'x'); type(el, 1, 1, 'y')
  assert.deepEqual(log, ['change', true, 'change'])
  type(el, 0, 2, '')
  assert.deepEqual(log.splice(0), ['change', true, 'change', 'change', false])
  type(el, 3, 4, '\n\n')
  el.markSaved(); el.markSaved()
  assert.deepEqual(log.splice(0), ['change', true, false])
  assert.deepEqual([el.getValue(), numbers(el)], ['one\n\ntwo\nthree', [1, 2, 3, 4]])
  el.setValue('new'); assert.deepEqual([log, el.getValue()], [[], 'new'])
  type(el, 0, 0, '!'); log.length = 0; el.setValue('newer'); assert.deepEqual(log, [false])
})

test('line ends stay as the file has them, and offsets count them', { skip }, () => {
  const { el, field } = open({ defaultValue: 'one\r\ntwo\r\nthree' })
  el.setPosition({ start: 5, end: 8, top: 0 })
  assert.deepEqual([field.value.slice(field.selectionStart, field.selectionEnd), el.getPosition()], ['two', { start: 5, end: 8, top: 0 }])
  type(el, 3, 3, '!\n'); assert.equal(el.getValue(), 'one!\r\n\r\ntwo\r\nthree')
  el.update({ documentId: 'mixed', defaultValue: 'a\r\nb\nc\nd' }); assert.equal(el.getValue(), 'a\r\nb\nc\nd', 'untouched is given back as it came')
  type(el, 0, 0, 'x'); assert.equal(el.getValue(), 'xa\nb\nc\nd')
})

test('a new ID opens another document at once, the same ID ignores the text', { skip }, () => {
  const { el, log } = open()
  type(el, 0, 0, 'x'); log.length = 0
  el.update({ defaultValue: 'no' }); assert.equal(el.getValue(), 'xone\ntwo\nthree')
  el.update({ documentId: 'b', defaultValue: Array(500).fill('q').join('\n') })
  assert.deepEqual([el.revealLine(501), el.revealLine(0), el.revealLine(1.5), el.revealLine(400)], [false, false, false, true])
  assert.deepEqual([log, el.getPosition()], [[false], { start: 798, end: 798, top: 399.5 * 22 - 110 }])
  assert.ok($(el, 'sheet').hasAttribute('data-marked')); assert.ok(numbers(el).includes(400) && numbers(el).length < 120)
  type(el, 0, 0, 'x'); assert.ok(!$(el, 'sheet').hasAttribute('data-marked'), 'the mark leaves with the first change')
})

test('colours: the lines in view, with what the line before knew, only for what changed', { skip }, async t => {
  // Colouring stops after a slice of time and goes on in a later task. A busy machine can end the first slice after a
  // line or two, and the next key then colours the lines before. The clock stands still here: every slice is whole.
  t.mock.method(performance, 'now', () => 0)
  const seen = [], highlight = (line, language, state) => {
    seen.push(line); const open = line.includes('/*') || state === 1 && !line.includes('*/')
    return { words: state === 1 || open ? [{ kind: 'comment', text: line }] : [line], state: open ? 1 : 0 }
  }
  const { el } = open({ highlight, language: 'js', defaultValue: 'a\n/*\nb\n*/\nc' }), kinds = () => [...el.querySelectorAll('.ui-editor-row')].map(row => row.firstChild?.dataset.code ?? '-').join()
  assert.deepEqual(drawn(el), [[0, 'a'], [1, '/*'], [2, 'b'], [3, '*/'], [4, 'c']])
  assert.equal(kinds(), '-,comment,comment,comment,-'); assert.ok($(el, 'sheet').hasAttribute('data-drawn'))
  seen.length = 0; type(el, 11, 11, 'd'); assert.deepEqual([...new Set(seen)], ['cd'], 'the lines before are not coloured again')
  type(el, 2, 4, ''); assert.equal(kinds(), '-,-,-,-,-'); assert.deepEqual(drawn(el)[1], [1, ''])
  const text = el.getValue()
  el.update({ highlight: undefined }); assert.equal(el.getValue(), text)
  assert.ok($(el, 'sheet').hasAttribute('data-drawn'), 'the built-in JavaScript colours take over')
  assert.equal(drawn(el).map(row => row[1]).join('\n'), text)
  el.update({ language: 'text' }); assert.equal(el.getValue(), text)
  assert.ok(!$(el, 'sheet').hasAttribute('data-drawn'), 'the field shows its own letters for plain text')
  const field = $(el, 'field'); el.update({ highlight, language: 'js' }); el.getValue()
  field.dispatchEvent(new w.CompositionEvent('compositionstart')); assert.ok(!$(el, 'sheet').hasAttribute('data-drawn'))
  field.dispatchEvent(new w.CompositionEvent('compositionend')); assert.ok($(el, 'sheet').hasAttribute('data-drawn'))
  el.dispose(); await tick()
})

test('colours that come late are still finished, also far below the lines that are known', { skip }, async t => {
  // Every look at the clock is 7 ms after the one before: each slice ends after one line.
  let now = 0
  t.mock.method(performance, 'now', () => now += 7)
  const highlight = line => ({ words: [{ kind: 'comment', text: line }], state: 1 })
  const marked = (line, language, state) => line === '/*' || state ? highlight(line) : { words: [line], state: 0 }
  const { el } = open({ highlight: marked, defaultValue: '/*\n' + Array(199).fill('b').join('\n') }), box = $(el, 'box')
  const plain = () => [...el.querySelectorAll('.ui-editor-row')].filter(row => row.firstChild?.dataset.code !== 'comment').length
  box.scrollTop = 150 * 22; box.dispatchEvent(new w.Event('scroll'))
  assert.ok(plain() > 0, 'the lines in view are drawn before the state of the lines above is known')
  for (const until = Date.now() + 30_000; plain() && Date.now() < until;) await new Promise(done => setTimeout(done))
  assert.equal(plain(), 0, 'and they get their colour when the slices reach them')
  el.dispose()
})

test('drawn lines and numbers fit the text after many random edits', { skip }, () => {
  let seed = 3; const rnd = n => Math.floor((seed = seed * 16807 % 2147483647) / 2147483647 * n)
  const { el } = open({ highlight: line => ({ words: line ? [line] : [] }) }); let text = base.defaultValue
  for (let i = 0; i < 400; i++) {
    const a = rnd(text.length + 1), b = Math.min(text.length, a + rnd(9)), add = ['', 'x', '\n', 'a\nb', '\n\n', 'long '][rnd(6)]
    type(el, a, b, add); text = text.slice(0, a) + add + text.slice(b)
    const lines = text.split('\n')
    assert.equal(el.getValue(), text)
    for (const [at, line] of drawn(el)) assert.equal(line, lines[at])
    assert.equal(numbers(el).at(-1), Math.min(lines.length, 50))
  }
})

test('keys: Tab stays unless Escape came before, a limit refuses undo, and reading takes no keys', { skip }, () => {
  const { el, field } = open({ undoLimit: 2 }), said = []
  doc.execCommand = (...call) => { said.push(call); return true }
  const key = (name, more) => !field.dispatchEvent(new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }))
  assert.equal(key('Tab'), true); assert.deepEqual(said.splice(0), [['insertText', false, '\t']])
  field.setSelectionRange(0, 5); key('Tab'); assert.deepEqual(said.splice(0), [['insertHTML', false, '\tone\n\ttwo']])
  assert.deepEqual([key('Escape'), key('Tab'), key('Tab')], [false, false, true]); assert.equal(key('Enter'), false, 'a line without a start is left to the system')
  assert.equal(key('Tab', { isComposing: true }), false)
  const undo = () => field.dispatchEvent(new w.InputEvent('beforeinput', { inputType: 'historyUndo', cancelable: true }))
  assert.deepEqual([undo(), undo(), undo()], [true, true, false]); type(el, 0, 0, 'x'); assert.deepEqual([undo(), undo()], [true, false])
  el.update({ readOnly: true }); el.getValue()
  assert.deepEqual([field.readOnly, field.hasAttribute('aria-describedby'), key('Tab')], [true, false, false])
  delete doc.execCommand
})

test('the same text under a new ID or from setValue leaves no history of the old one', { skip }, () => {
  const { el, field } = open(), set = [], value = Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype, 'value')
  Object.defineProperty(field, 'value', { configurable: true, get() { return value.get.call(this) }, set(next) { set.push(next); value.set.call(this, next) } })
  type(el, 0, 0, 'x'); const now = el.getValue()
  el.update({ documentId: 'b', defaultValue: now }); assert.deepEqual([el.getValue(), set.splice(0)], [now, ['', now]])
  type(el, 0, 0, 'y'); const next = el.getValue(); el.setValue(next); assert.deepEqual(set.splice(0), ['', next])
  el.setValue(next); assert.deepEqual(set, [], 'nothing was typed, so there is no history')
})

test('a hidden editor still knows its place', { skip }, () => {
  const { el } = open({ defaultValue: Array(500).fill('q').join('\n') }), box = $(el, 'box')
  box.scrollTop = 2200; box.dispatchEvent(new w.Event('scroll'))
  Object.defineProperty(box, 'clientHeight', { value: 0 }); box.scrollTop = 0
  assert.equal(el.getPosition().top, 2200)
})

test('a caret that goes back in a long line does not hide under the numbers', { skip }, () => {
  const { el, field } = open({ defaultValue: 'x'.repeat(300) }), box = $(el, 'box'), move = (...at) => { field.setSelectionRange(...at); doc.dispatchEvent(new w.Event('selectionchange')) }
  Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { return (this.firstChild?.dataset.text.length ?? 0) * 7 } })
  field.focus(); box.scrollLeft = 700
  move(100, 100); assert.equal(box.scrollLeft, 700); move(99, 99); assert.equal(box.scrollLeft, 677)
  move(0, 300); assert.equal(box.scrollLeft, 677, 'selecting all does not move the view'); move(50, 300, 'backward'); assert.equal(box.scrollLeft, 334)
  assert.equal($(el, 'sheet').children.length, 3); el.dispose(); move(0, 0); assert.equal(box.scrollLeft, 334)
  delete w.HTMLElement.prototype.offsetWidth
})

test('hostile text: separators, zero characters, letters in pieces, Trusted Types, a page from right to left', { skip }, () => {
  const highlight = line => ({ words: line.match(/[^]/g) ?? [] }), { el, field } = open({ highlight, defaultValue: ' e\u0301 \u{1F600}' }), sheet = $(el, 'sheet'), said = []
  assert.equal(el.querySelector('.ui-editor-row').children.length, 1, 'plain pieces that touch are drawn as one')
  assert.equal($(el, 'box').dir, 'ltr')
  type(el, 0, 0, '\u2028'); assert.ok(!sheet.hasAttribute('data-drawn'), 'the field shows its own letters')
  el.setValue(' a'); assert.ok(sheet.hasAttribute('data-drawn'))
  const enter = () => { field.setSelectionRange(2, 2); field.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })) }
  doc.execCommand = (...call) => { said.push(call); if (call[0] === 'insertHTML') throw new TypeError('TrustedHTML') }
  enter(); assert.deepEqual(said.splice(0).at(-1), ['insertText', false, '\n '])
  doc.execCommand = (...call) => said.push(call)
  el.setValue(' a\0\n b'); field.select(); field.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
  assert.equal(said[0][0], 'insertText'); assert.ok(said[0][2].includes('\0'))
  delete doc.execCommand
})

test('React: the text is there on the server, and a render of the host keeps what was typed', { skip }, async () => {
  const html = server.renderToStaticMarkup(React.createElement(CodeEditor, base))
  assert.match(html, /<textarea[^>]*aria-label="a\.js"[^>]*>one\ntwo\nthree<\/textarea>/)
  const plain = text => text.replace(/ (id|aria-describedby)="[^"]*"/g, '').replace(/ style="[^"]*"| data-text="[^"]*"/g, ''), attrs = text => [...text.matchAll(/<(\w+)([^>]*)>/g)].map(([, tag, more]) => tag + (more.toLowerCase().match(/ [\w-]+="[^"]*"/g) ?? []).sort().join(''))
  assert.deepEqual(attrs(plain(html)), attrs(plain(open().el.outerHTML)), 'the markup of both forms')
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host), ref = { current: null }, log = []
  const show = more => React.act(async () => root.render(React.createElement(React.StrictMode, null, React.createElement(CodeEditor, { ...base, ref, onDirtyChange: dirty => log.push(dirty), ...more }))))
  await show(); type(ref.current, 0, 0, 'x'); await show({ label: 'c.js', readOnly: true })
  assert.deepEqual([ref.current.getValue(), $(ref.current, 'field').value, log], ['xone\ntwo\nthree', 'xone\ntwo\nthree', [true]])
  await show({ documentId: 'z', defaultValue: 'zed' }); assert.deepEqual([ref.current.getValue(), log], ['zed', [true, false]])
  await React.act(async () => root.unmount())
})
