// Five gaps a host met, without a browser: node --test site/ui-host-gaps.test.mjs
// The DOM is jsdom, found as in ui-four-parts.test.mjs. Layout, touch areas and the widths in a bar are checked in a browser.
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
const css = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

let lib, w, doc, temp
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-host-gaps-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  w = new (createRequire(join(temp, 'package.json'))('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, { window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w), MutationObserver: w.MutationObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal, getComputedStyle: w.getComputedStyle.bind(w) })
  lib = {}
  for (const name of ['index', 'file-drop']) lib[name] = await import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const put = view => (doc.querySelector('main').replaceChildren(view), view)
const give = (el, type, key, text, files = []) => {
  const event = new w.Event(type, { bubbles: true, cancelable: true })
  event[key] = { files, items: [], types: [...(text ? ['text/plain'] : []), ...(files.length ? ['Files'] : [])], getData: kind => kind === 'text/plain' ? text : '' }
  el.dispatchEvent(event)
  return event
}

test('file drop: onText takes a pasted or dropped text and never draws it', { skip }, t => {
  const got = [], said = []
  for (const level of ['log', 'info', 'warn', 'error', 'debug']) t.mock.method(console, level, (...a) => said.push(a.join(' ')))
  const view = put(lib['file-drop'].fileDrop({ label: 'Key', action: 'Choose a file', onText: text => got.push(text) }))
  const secret = 'sk-SECRET-0123456789', target = view.querySelector('button')
  assert.equal(give(target, 'paste', 'clipboardData', secret).defaultPrevented, true)
  assert.equal(give(target, 'dragover', 'dataTransfer', secret).defaultPrevented, true)
  assert.equal(give(target, 'drop', 'dataTransfer', secret).defaultPrevented, true)
  assert.deepEqual(got, [secret, secret])
  assert.doesNotMatch(view.outerHTML, /SECRET/)
  assert.deepEqual(said, [])
  view.update({ disabled: true })
  give(view.querySelector('button'), 'paste', 'clipboardData', secret)
  give(view, 'drop', 'dataTransfer', secret)
  assert.equal(got.length, 2, 'nothing while disabled')
})

test('file drop: without onText a pasted or dropped text is left alone (a guard)', { skip }, () => {
  const view = put(lib['file-drop'].fileDrop({ label: 'Key', action: 'Choose a file' }))
  for (const [type, key] of [['paste', 'clipboardData'], ['dragover', 'dataTransfer'], ['drop', 'dataTransfer']]) assert.equal(give(view, type, key, 'words').defaultPrevented, false, type)
})

const linked = () => { const a = doc.createElement('a'), code = doc.createElement('code'); a.href = '#keys'; a.textContent = 'your keys'; code.textContent = 'KEY'; return ['See ', a, ' and set ', code, ' <b>now</b>'] }
const same = el => { assert.equal(el.textContent, 'See your keys and set KEY <b>now</b>'); assert.ok(el.querySelector('a[href="#keys"]')); assert.ok(el.querySelector('code')); assert.equal(el.querySelector('b'), null) }

test('notice: the text may be a list of strings and elements; a string stays text', { skip }, () => {
  const { notice } = lib.index
  for (const options of [undefined, { plain: true }, { title: 'Keys' }]) {
    const el = notice(linked(), 'info', options)
    same(options?.title ? el.querySelector('.r-notice-body > span') : options?.plain ? el.querySelector('.r-notice-text') : el.querySelector(':scope > span'))
  }
  assert.equal(notice('<i>x</i>').querySelector('i'), null)
})

test('callout: text, detail and title may be lists of strings and elements', { skip }, () => {
  const el = lib.index.callout({ title: linked(), text: linked(), detail: linked() })
  for (const part of [el.querySelector('h4'), ...el.querySelectorAll('p')]) same(part)
})

test('button: a class of the host wins over its display, and hidden hides it', () => {
  const ui = css('ui.css')
  assert.match(ui, /^:where\(\.rx2 \.r-button\) \{ display: inline-flex \}/m)
  assert.match(ui, /^\.rx2 \.r-button\[hidden\] \{ display: none !important \}/m)
  assert.doesNotMatch(ui, /^\.rx2 \.r-button(?![\w-])[^,{\n]*\{[^}\n]*display:(?! none)/m)
  assert.doesNotMatch(ui, /\n\.rx2 \.r-button \{\n {2}display:/)
})
