// Options the approved screens asked of older parts: notice, callout, radio group, meter, masked field, the log line.
// node --test site/ui-kit-options.test.mjs   The DOM is jsdom, found as in ui-status.test.mjs.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom', 'package.json')))
const skip = deps ? false : 'jsdom not found: set UI_DEPS to a node_modules folder with jsdom'
const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
let ui, inputs, desktop, w, doc
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-options-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  w = new (createRequire(join(temp, 'package.json'))('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>').window
  doc = globalThis.document = w.document
  globalThis.Option = w.Option
  const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  ui = await load('index'); inputs = await load('inputs'); desktop = await load('desktop')
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const put = el => doc.querySelector('main').appendChild(el)
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }))

test('notice: a title and buttons give the text its own column, and the plain line stays as it was', { skip }, () => {
  const retry = ui.button('Try again', { size: 'small' })
  const el = ui.notice('The store did not answer in 10 seconds.', 'warning', { title: 'Read only', actions: [retry] })
  assert.deepEqual([el.dataset.tone, el.hasAttribute('data-parts'), el.firstChild.localName, el.getAttribute('role')], ['warning', true, 'svg', 'status'])
  const body = el.querySelector('.r-notice-body')
  assert.deepEqual([...body.children].map(node => [node.localName, node.textContent]), [['strong', 'Read only'], ['span', 'The store did not answer in 10 seconds.'], ['span', 'Try again']])
  assert.equal(body.lastChild.firstChild, retry, 'the button of the host, not a copy')
  const usual = ui.notice('Saved', 'success')
  assert.deepEqual([usual.hasAttribute('data-parts'), usual.lastChild.nodeType, usual.querySelector('.r-notice-body')], [false, 3, null])
  assert.equal(ui.notice('Failed', 'error').getAttribute('role'), 'alert')
  assert.ok(css('ui.css').includes('.rx2 .r-notice-actions { display: flex; flex-wrap: wrap;'))
})

test('notice: controls at the end of the row stand inside the note, and the words wrap beside them', { skip }, () => {
  const again = ui.button('Reconnect', { size: 'small' }), close = ui.iconButton('Dismiss error', 'close', () => {}, { tone: 'ghost' })
  const el = ui.notice('The model did not answer.', 'error', { end: [again, close] })
  assert.deepEqual([...el.children].map(node => node.className.baseVal ?? node.className).slice(1), ['r-notice-text', 'r-notice-end'])
  assert.deepEqual([el.hasAttribute('data-end'), el.getAttribute('role'), el.querySelector('.r-notice-text').textContent], [true, 'alert', 'The model did not answer.'])
  assert.deepEqual([...el.lastChild.children], [again, close], 'the controls of the host, in order, not copies')
  const titled = ui.notice('Nothing was sent twice.', 'error', { title: 'Connection lost', end: [ui.button('Reconnect')] })
  assert.deepEqual([...titled.children].map(node => node.localName), ['svg', 'div', 'span'], 'with a title the column stays and the controls follow it')
  const plain = ui.notice('Read only', 'warning', { plain: true, end: [ui.button('Retry')] })
  assert.deepEqual([...plain.children].map(node => node.className), ['r-notice-text', 'r-notice-end'])
  assert.equal(ui.notice('Saved', 'success').hasAttribute('data-end'), false)
  const sheet = css('ui.css')
  // The controls keep the first line whatever their size: a box as high as a control, centred on one line of text.
  assert.match(sheet, /\.rx2 \.r-notice-end \{[^}]*flex: none;[^}]*block-size: var\(--ui-control\); margin-block: calc\(\(1lh - var\(--ui-control\)\) \/ 2\)/)
  assert.ok(sheet.includes('.rx2 .r-notice[data-end] > .r-notice-text, .rx2 .r-notice[data-end] > .r-notice-body { flex: 1 1 160px; min-inline-size: 0 }'))
  assert.ok(sheet.includes('.rx2 .r-notice[data-end] > .r-notice-end { margin-inline-start: auto }'))
  assert.ok(sheet.includes('.rx2 .r-notice[data-end], .rx2 .r-notice[data-plain][data-end] { display: flex; flex-wrap: wrap; align-items: flex-start; row-gap: 13px }'))
})

test('callout: a tone has its sign and its role, a second line, buttons under the text, and a close button', { skip }, () => {
  const closed = []
  const a = ui.button('Restart now'), b = ui.button('Later')
  const el = ui.callout({ title: 'The engine is not running', text: 'Nothing is made.', detail: 'All sites stay online.', tone: 'error', stack: true, actions: [a, b], onDismiss: () => closed.push(1) })
  assert.deepEqual([el.dataset.tone, el.getAttribute('role'), el.hasAttribute('data-stack')], ['error', 'alert', true])
  assert.equal(el.firstChild.firstChild.getAttribute('d'), ui.icon('stopSign').firstChild.getAttribute('d'), 'an error has the stop sign')
  assert.deepEqual([...el.children[1].children].map(node => node.localName + ':' + node.textContent), ['h4:The engine is not running', 'p:Nothing is made.', 'p:All sites stay online.', 'span:Restart nowLater'])
  const close = el.lastChild
  assert.deepEqual([close.localName, close.getAttribute('aria-label')], ['button', 'Dismiss'])
  press(close)
  assert.deepEqual(closed, [1])
  const warn = ui.callout({ text: 'Applies at the next start.', tone: 'warning', actions: [ui.button('Restart')], dismissLabel: 'Hide' })
  assert.deepEqual([warn.getAttribute('role'), warn.firstChild.firstChild.getAttribute('d') === ui.icon('alert').firstChild.getAttribute('d'), warn.lastChild.textContent, warn.querySelector('.r-callout-actions')], ['status', true, 'Restart', null], 'without stack the buttons stay at the end of the row')
  const plain = ui.callout({ title: 'News' })
  assert.deepEqual([plain.hasAttribute('data-tone'), plain.hasAttribute('role'), plain.children.length, plain.firstChild.firstChild.getAttribute('d') === ui.icon('info').firstChild.getAttribute('d')], [false, false, 2, true], 'the callout as it was')
  assert.equal(ui.callout({ glyph: false, text: 'Bare', tone: 'warning' }).querySelector('svg'), null)
})

test('radio group: fills its place, a hidden legend still names it, content under the chosen row, a locked option with its reason', { skip }, () => {
  const picked = [], fields = doc.createElement('div')
  fields.textContent = 'Address'
  const el = put(inputs.radioGroup({
    label: 'Where the store runs', value: 'local', width: 'fill', labelHidden: true, onChange: v => picked.push(v),
    items: [{ label: 'On this Mac', value: 'local' }, { label: 'On a server', value: 'server', content: fields }, { label: 'In the cloud', value: 'cloud', disabled: true, reason: 'Needs a Hub' }],
  }))
  assert.deepEqual([el.localName, el.dataset.width, el.firstChild.localName, el.firstChild.textContent, el.firstChild.classList.contains('ri-spoken')], ['fieldset', 'fill', 'legend', 'Where the store runs', true])
  const radios = [...el.querySelectorAll('input[type=radio]')], box = el.querySelector('.ri-choice-content')
  assert.deepEqual([box.firstChild, box.hidden, box.previousSibling.textContent], [fields, true, 'On a server'], 'the content stands right under its row and is hidden until the row is chosen')
  radios[1].checked = true
  radios[1].dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.deepEqual([box.hidden, picked], [false, ['server']])
  radios[0].checked = true
  radios[0].dispatchEvent(new w.Event('change', { bubbles: true }))
  assert.equal(box.hidden, true)
  assert.deepEqual([radios[2].disabled, doc.getElementById(radios[2].getAttribute('aria-describedby')).textContent], [true, 'Needs a Hub'])
  const usual = inputs.radioGroup({ label: 'Voice', items: [{ label: 'First', value: 'a' }], value: 'a' })
  assert.deepEqual([usual.hasAttribute('data-width'), usual.firstChild.className, usual.querySelector('.ri-choices').children.length], [false, 'ri-label', 1], 'the group as it was')
  const sheet = css('inputs.css')
  assert.ok(sheet.includes('.ri-control[data-width=fill] { width: 100%; margin-inline: 0 }'))
  assert.ok(sheet.includes('.ri-control > .ri-spoken { position: absolute;'))
})

test('radio group: a button at the end of an option stands outside its label, also in a grouped box', { skip }, () => {
  const pressed = [], picked = [], get = ui.button('Download 12 GB', { size: 'small', onPress: () => pressed.push(1) })
  const el = put(inputs.radioGroup({
    label: 'Model', value: 'a', grouped: true, onChange: v => picked.push(v),
    items: [{ label: 'Automatic', value: 'a' }, { label: 'Large', value: 'b', disabled: true, reason: 'Needs 31 GB', end: get }],
  }))
  const line = el.querySelector('.ri-choice-line')
  assert.deepEqual([[...line.children].map(node => node.localName), line.lastChild === get, get.closest('label')], [['label', 'button'], true, null])
  press(get)
  assert.deepEqual([pressed, picked, get.disabled], [[1], [], false], 'a locked option keeps its button')
  const sheet = css('inputs.css')
  for (const rule of ['> .ri-choice-line:last-child .ri-radio', '> * + .ri-choice::before', '> * + .ri-choice-line::before']) assert.ok(sheet.includes(rule), rule)
})

test('meter: tones for nearly full and full, and a small size', { skip }, () => {
  const meter = desktop.meterBar('Memory, 58 of 64 GB', 58, 64, { tone: 'warning', size: 'small' })
  assert.deepEqual([meter.localName, meter.dataset.tone, meter.dataset.size, meter.value, meter.max, meter.getAttribute('aria-label')], ['meter', 'warning', 'small', 58, 64, 'Memory, 58 of 64 GB'])
  const usual = desktop.meterBar('Disk', 20)
  assert.deepEqual([usual.hasAttribute('data-tone'), usual.hasAttribute('data-size'), usual.max], [false, false, 100])
  const sheet = css('desktop.css')
  for (const rule of ['.rx2 .rd-meter[data-tone=warning] { --rd-meter: var(--rx-warn) }', '.rx2 .rd-meter[data-tone=full] { --rd-meter: var(--rx-danger) }']) assert.ok(sheet.includes(rule), rule)
})

test('masked field: a placeholder, and a saved secret that is never in the page until it is replaced', { skip }, () => {
  const typed = [], replaced = []
  const plain = desktop.maskedField('Token', v => typed.push(v), { placeholder: 'hf_…' })
  assert.deepEqual([plain.localName, plain.type, plain.placeholder, plain.autocomplete], ['input', 'password', 'hf_…', 'off'])
  assert.equal(desktop.maskedField('Token').localName, 'input', 'the field as it was')
  const saved = put(desktop.maskedField('Token', v => typed.push(v), { saved: 'Saved in the Keychain', onReplace: () => replaced.push(1) }))
  assert.deepEqual([saved.localName, saved.getAttribute('role'), saved.getAttribute('aria-label'), saved.querySelector('input'), saved.textContent], ['span', 'group', 'Token', null, 'Saved in the KeychainReplace'])
  press(saved.querySelector('button'))
  const input = saved.querySelector('input')
  assert.deepEqual([saved.children.length, input.type, input.value, doc.activeElement === input, replaced], [1, 'password', '', true, [1]])
  input.value = 'abc'
  input.dispatchEvent(new w.Event('input', { bubbles: true }))
  assert.deepEqual(typed, ['abc'])
})

test('log block: the line that opens it is a target of 24 px', () => {
  assert.match(css('log-block.css'), /\.ui-log-summary \{[^}]*min-block-size: 24px;/)
})
