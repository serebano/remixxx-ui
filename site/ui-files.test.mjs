// Tree, diff and code view, without a browser: node --test site/ui-files.test.mjs
// The React test needs React 19 and react-dom: see the head of ui-shell.test.mjs. What needs real layout
// (pinned rows, scrolling, wrapping, the React form in a browser) is in the browser checks named in ui-shell.md.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { fileKind, fileMark } from './ui/lib/file-mark.js'
import { cut, tree } from './ui/lib/tree.js'
import { diff, diffPairs } from './ui/lib/diff.js'
import { colourHunk } from './ui/lib/diff-lines.js'
import { codeView } from './ui/lib/code-view.js'
import { markdownView } from './ui/lib/markdown-view.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'react/package.json')) && existsSync(join(dir, 'react-dom/package.json')))
const tick = () => new Promise(done => setTimeout(done, 0))
function page() {
  const env = tinyDom(), proto = Object.getPrototypeOf(env.document.createElement('p'))
  Object.defineProperty(proto, 'lastElementChild', { configurable: true, get() { return this.children.at(-1) ?? null } })
  proto.closest = function (name) { let node = this; while (node && node.localName !== name) node = node.parentNode; return node }
  globalThis.document = env.document
  return env
}
const all = (node, name, out = []) => { for (const kid of node.children) { if ((kid.getAttribute('class') ?? '').split(' ').includes(name)) out.push(kid); all(kid, name, out) } return out }
const rows = el => all(el, 'ui-virtual-row'), list = el => all(el, 'ui-virtual-list')[0]
const press = (node, type = 'click', more = {}) => { const event = { type, target: node, timeStamp: 1000, preventDefault() { event.defaultPrevented = true }, ...more }; node.dispatchEvent(event); return event }
const show = async (env, el, height = 600) => { env.document.body.append(el); await tick(); env.resize([list(el), height]); await tick() }

test('tree: a long name loses its middle and keeps its extension or its last characters', () => {
  assert.deepEqual(['settings.json', 'archive', 'a', '.env', 'release notes 12', 'name.verylongend'].map(cut),
    [['settings.', 'json'], ['arch', 'ive'], ['a', ''], ['.env', ''], ['release not', 'es 12'], ['name.verylo', 'ngend']])
  for (const label of ['a b c d e f', 'photo 😀😀😀', 'x'.repeat(40)]) { const [head, tail] = cut(label); assert.equal(head + tail, label); assert.doesNotMatch(head, /\s$/); assert.doesNotMatch(tail, /^[\s\uDC00-\uDFFF]/) }
})

test('file marks: by the end of the name, with colours that tokens.css states', () => {
  for (const [name, kind] of [['a.log', 'text'], ['run.SH', 'shell'], ['x.tar.json', 'data'], ['a.py', 'code'], ['README.md', 'markdown'], ['a.png', 'image'], ['a.sha256', 'file'], ['Makefile', 'file'], ['.gitignore', 'file'], ['a.constructor', 'file']])
    assert.equal(fileKind(name), kind, name)
  const css = readFileSync(new URL('./ui/lib/tokens.css', import.meta.url), 'utf8')
  const used = new Set(JSON.stringify(['a', 'a.log', 'a.sh', 'a.json', 'a.py', 'a.md'].map(name => fileMark((tag, props, ...kids) => ({ tag, props, kids }), name))).match(/--ui-file-\w+/g))
  assert.equal(used.size, 6)
  for (const token of used) assert.match(css, new RegExp(token + ': light-dark\\('))
})

test('tree: rows of the open branches, loading, an error with a retry, and the keyboard', async () => {
  const env = page(), calls = [], chosen = [], items = [
    { id: 'src', label: 'src', children: [{ id: 'main', label: 'main.ts', meta: '2 KB' }, { id: 'deep', label: 'deep', children: true }] },
    { id: 'old', label: 'old.ts', change: 'deleted', meta: '-12' },
  ]
  let expanded = ['src']
  const el = tree({ label: 'Files', items, expanded, labels: { loading: 'Loading', retry: 'Try again', deleted: 'deleted' }, onSelect: id => chosen.push(id),
    onExpandedChange: next => el.update({ expanded: expanded = next }),
    onLoad: (id, signal) => new Promise((ok, no) => calls.push({ id, signal, ok, no })) })
  await show(env, el)
  const said = () => rows(el).map(row => [row.getAttribute('aria-level'), row.getAttribute('aria-label') ?? row.textContent, row.getAttribute('aria-expanded')].join(' '))
  assert.equal(list(el).getAttribute('role'), 'tree')
  assert.deepEqual(said(), ['1 src true', '2 main.ts, 2 KB ', '2 deep false', '1 old.ts, -12, deleted '])
  assert.deepEqual(rows(el).map(row => row.getAttribute('aria-posinset') + '/' + row.getAttribute('aria-setsize')), ['1/2', '1/2', '2/2', '2/2'], 'places among the siblings')
  assert.equal(calls.length, 0, 'a closed branch is not loaded')

  press(rows(el)[2]); await tick()
  assert.deepEqual([chosen, calls.map(call => call.id), rows(el)[2].getAttribute('aria-busy')], [['deep'], ['deep'], 'true'], 'a click opens the branch and selects it')
  calls[0].no(new Error('No access')); await tick()
  assert.equal(all(el, 'ui-tree-said')[0].textContent, 'No access')
  assert.deepEqual(rows(el).map(row => row.textContent).slice(2, 4), ['deep', 'No accessTry again'])
  press(all(el, 'ui-tree-retry')[0]); await tick()
  assert.equal(calls.length, 2)
  calls[1].ok([{ id: 'x', label: 'x.ts' }]); await tick()
  assert.deepEqual(said().slice(2, 4), ['2 deep true', '3 x.ts '])
  assert.equal(all(el, 'ui-tree-said')[0].textContent, '')

  el.setChildren('deep', true); await tick()
  assert.equal(calls.length, 3, 'children that are dropped load again while the branch is open')
  const key = async name => { press(env.document.activeElement ?? list(el), 'keydown', { key: name }); await tick() }
  rows(el)[2].focus(); await tick(); await key('ArrowLeft')
  assert.deepEqual([expanded, calls[2].signal.aborted], [['src'], true], 'closing ends the call')
  calls[2].ok([{ id: 'late', label: 'late' }]); await tick()
  assert.equal(rows(el).length, 4, 'and its answer is ignored')
  await key('ArrowLeft')
  assert.equal(env.document.activeElement, rows(el)[0], 'Left goes to the parent')
  await key(' ')
  assert.deepEqual([expanded, chosen.at(-1), rows(el).length], [[], 'src', 2], 'Space is a press')

  el.update({ items: [items[1]] }); await tick()
  assert.equal(rows(el).length, 1)
  el.dispose()
  assert.equal(env.observers.size, 0)
})

const hunk = { oldStart: 3, newStart: 3, lines: [{ kind: 'context', text: 'a' }, { kind: 'removed', text: 'b' }, { kind: 'removed', text: 'c' }, { kind: 'added', text: 'd' }, { kind: 'context', text: 'e' }] }

test('diff: side by side, removed lines stand beside the added lines that follow them', () => {
  const pairs = diffPairs([hunk, { oldStart: 20, newStart: 19, lines: [{ kind: 'added', text: 'f' }, { kind: 'removed', text: 'g' }] }])
  assert.deepEqual(pairs.map(pair => pair && pair.map(line => line ? line.number + line.text : '')), [['3a', '3a'], ['4b', '4d'], ['5c', ''], ['6e', '5e'], null, ['', '19f'], ['20g', '']])
})

test('diff: files fold, their lines load once, and only new totals load them again', async () => {
  const env = page(), calls = [], pressed = [], files = [
    { id: 'a', path: 'src/main.ts', added: 1, removed: 2, hunks: [hunk] },
    { id: 'b', path: 'test/main.ts', change: 'added', added: 3, removed: 0, hunks: true },
    { id: 'c', path: 'readme.txt', added: 1, removed: 0, hunks: true },
  ]
  const el = diff({ label: 'Changes', files, view: 'unified', defaultExpanded: ['a'], actions: [{ id: 'open', label: 'Open in' }], onAction: (...what) => pressed.push(what.slice(0, 2).join(' ')),
    labels: { view: 'View', unified: 'Unified', split: 'Side by side', retry: 'Try again', totals: (added, removed) => added + ' added, ' + removed + ' removed', added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted' },
    onLoad: (id, signal) => new Promise((ok, no) => calls.push({ id, signal, ok, no })) })
  await show(env, el)
  const heads = () => rows(el).flatMap(row => all(row, 'ui-review-name'))
  assert.deepEqual(heads().map(head => [head.getAttribute('aria-label'), head.getAttribute('aria-description'), head.getAttribute('aria-expanded'), head.textContent].join('|')),
    ['src/main.ts|1 added, 2 removed|true|main.tssrc', 'test/main.ts, new|3 added, 0 removed|false|main.tstestnew', 'readme.txt|1 added, 0 removed|false|readme.txt'])
  assert.deepEqual(rows(el).slice(1, 6).map(row => row.textContent), ['3a', '4removed b', '5removed c', '4added d', '5e'])
  assert.equal(all(el, 'ui-review-views').length, 0, 'no switch without onViewChange')
  press(all(el, 'ui-review-action')[0])
  assert.deepEqual([pressed, calls.length], [['a open'], 0])

  press(heads()[1]); await tick()
  assert.deepEqual(calls.map(call => call.id), ['b'])
  calls[0].ok([{ oldStart: 0, newStart: 1, lines: [{ kind: 'added', text: 'new line' }] }]); await tick()
  assert.ok(el.textContent.includes('new line'))
  press(heads()[1]); await tick(); press(heads()[1]); await tick()
  el.update({ files: files.map(file => ({ ...file })) }); await tick()
  assert.equal(calls.length, 1, 'the same totals: the same lines')
  el.update({ files: files.map(file => file.id === 'b' ? { ...file, added: 4 } : file) }); await tick()
  assert.equal(calls.length, 2)
  calls[1].no(new Error('Gone')); await tick()
  assert.deepEqual([all(el, 'ui-review-error')[0].textContent, el.children[0].textContent], ['GoneTry again', 'Gone'])

  el.update({ view: 'split', onViewChange() {} }); await tick()
  assert.equal(all(el, 'ui-review-pair').length, 4)
  assert.deepEqual(all(el, 'ui-review-views')[0].children.map(button => button.getAttribute('aria-pressed')), ['false', 'true'])
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('diff: hidden lines load in parts, a file is folded with a reason, and the header goes from change to change', async () => {
  const env = page(), calls = [], one = (kind, text) => ({ kind, text })
  const files = [
    { id: 'a', path: 'src/deep/main.ts', added: 1, removed: 1, lineCount: 31, hunks: [{ oldStart: 3, newStart: 3, lines: [one('context', 'c'), one('removed', 'd')] }, { oldStart: 25, newStart: 24, lines: [one('added', 'x'), one('context', 'y')] }] },
    { id: 'lock', path: 'lock.json', added: 1204, removed: 0, hunks: true, folded: { reason: 'Written by a tool', show: 'Show it' } },
    { id: 'big', path: 'big.csv', added: 0, removed: 0, hunks: true, folded: { reason: 'Too large' } },
  ]
  const labels = { retry: 'Try again', totals: (added, removed) => added + '/' + removed, added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted',
    hidden: count => count + ' unchanged', change: (at, of) => at + ' of ' + of, previousChange: 'Previous', nextChange: 'Next', number: count => 'n' + count }
  const el = diff({ label: 'Changes', files, view: 'unified', paths: 'full', labels, onLoad: id => { calls.push(id); return new Promise(() => {}) },
    onLoadLines: (id, range, signal) => new Promise((ok, no) => calls.push({ id, range, signal, ok, no })) })
  await show(env, el)
  const hidden = () => all(el, 'ui-review-hidden').map(row => row.textContent)
  assert.deepEqual(hidden(), ['2 unchanged', '20 unchanged', '6 unchanged'])
  assert.deepEqual(all(el, 'ui-review-full').slice(0, 3).map(path => path.children.map(part => part.textContent).join('|')), ['src/deep/|main.ts', 'lock.json', 'big.csv'])
  assert.deepEqual(all(el, 'ui-review-counts').map(node => node.textContent), ['+n1-n1', '+n1204-n0'], 'no totals where there are none')
  assert.deepEqual(all(el, 'ui-review-folded').map(node => node.textContent), ['Written by a tool' + 'Show it', 'Too large'])
  assert.deepEqual(all(el, 'ui-review-name').map(node => node.localName + ' ' + node.getAttribute('aria-expanded')), ['button true', 'button false', 'div null'])
  assert.deepEqual(calls, [])

  press(all(el, 'ui-review-hidden')[1]); await tick()
  assert.deepEqual([calls[0].id, calls[0].range, all(el, 'ui-review-hidden')[1].getAttribute('aria-busy')], ['a', { from: 4, to: 23, oldFrom: 5 }, 'true'])
  press(all(el, 'ui-review-hidden')[1]); await tick()
  assert.equal(calls.length, 1, 'one call at a time')
  calls[0].no(new Error('Locked')); await tick()
  assert.deepEqual([all(el, 'ui-review-error')[0].textContent, el.children[0].textContent], ['LockedTry again', 'Locked'])
  press(all(el, 'ui-review-error')[0].children[1]); await tick()
  calls[1].ok(['four', 'five']); await tick()
  assert.deepEqual(hidden(), ['2 unchanged', '18 unchanged', '6 unchanged'], 'a short answer leaves a row for the rest')
  assert.deepEqual(all(el, 'ui-diff-line').map(line => line.textContent), ['3c', '4removed d', '4four', '5five', '24added x', '25y'])
  el.update({ files: files.map(file => ({ ...file })) }); await tick()
  assert.equal(hidden()[1], '18 unchanged', 'the same totals: the lines are kept')
  el.update({ view: 'split' }); await tick()
  assert.deepEqual(all(el, 'ui-review-pair').map(pair => pair.children.map(side => side.textContent).join('|')), ['3c|3c', '4removed d|', '5four|4four', '6five|5five', '|24added x', '25y|25y'])
  el.update({ view: 'unified' }); await tick()

  const steps = () => all(all(el, 'ui-review-steps')[0], 'ui-review-action'), at = () => all(el, 'ui-review-at')[0].textContent
  assert.deepEqual([at(), all(el, 'ui-review-steps').length, steps().map(button => button.getAttribute('aria-label') + button.getAttribute('aria-disabled'))], ['1 of 2', 1, ['Previoustrue', 'Nextnull']])
  press(steps()[1]); await tick()
  assert.deepEqual([at(), el.children[0].textContent, steps().map(button => button.getAttribute('aria-disabled'))], ['2 of 2', '2 of 2', [null, 'true']])
  press(steps()[1]); press(steps()[0]); await tick()
  assert.equal(at(), '1 of 2')

  press(all(el, 'ui-review-folded')[0].children[2]); await tick()
  assert.deepEqual([calls.at(-1), all(el, 'ui-review-folded').length], ['lock', 1], 'the button opens the file and loads it')
  press(all(el, 'ui-review-hidden')[0]); await tick()
  const { signal } = calls.at(-1)
  press(all(el, 'ui-review-name')[0]); await tick()
  assert.ok(signal.aborted, 'folding ends the call')
  el.update({ files: files.slice(1) }); await tick()
  assert.equal(all(el, 'ui-review-steps').length, 0)
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('diff: options that change later, patches without context, empty answers and lines that arrive above', async () => {
  const env = page(), one = (kind, text) => ({ kind, text }), same = (from, count) => Array.from({ length: count }, (_, i) => one('context', 'line ' + (from + i)))
  const labels = { retry: 'Try again', totals: String, added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted', hidden: count => count + ' unchanged' }
  const text = el => all(el, 'ui-diff-line').map(line => line.textContent), hidden = el => all(el, 'ui-review-hidden').map(row => row.textContent)
  const numbers = ({ from, to }) => Array.from({ length: to - from + 1 }, (_, i) => 'line ' + (from + i))

  // Rows move when the hidden ones come, so the headers are other ones too.
  const two = [{ oldStart: 1, newStart: 1, lines: same(1, 2) }, { oldStart: 9, newStart: 9, lines: same(9, 2) }]
  const late = diff({ label: 'Late', view: 'unified', labels, files: [{ id: 'a', path: 'a/b.js', added: 1, removed: 1, lineCount: 20, hunks: two }, { id: 'b', path: 'lib/c/', added: 1, removed: 1, hunks: two }] })
  await show(env, late)
  late.update({ paths: 'full' }); await tick()
  assert.deepEqual(all(late, 'ui-review-full').map(path => path.textContent), ['a/b.js', 'lib/c/'], 'a path is shown in full from then on, also one that ends in a slash')
  late.update({ onLoadLines: () => new Promise(() => {}) }); await tick()
  assert.deepEqual(hidden(late), ['6 unchanged', '10 unchanged', '6 unchanged'])
  press(all(late, 'ui-review-name')[1]); await tick()
  assert.deepEqual(all(late, 'ui-review-name').map(name => name.getAttribute('aria-expanded')), ['true', 'false'])
  late.dispose()

  // A hunk of added lines alone, one of removed lines alone: as git numbers them, and as tools do that count the missing side one higher.
  for (const [oldAdd, newRemove] of [[5, 11], [6, 12]]) {
    const asked = [], el = diff({ label: 'No context', view: 'unified', labels, onLoadLines: async (id, range) => { asked.push(range); return numbers(range) },
      files: [{ id: 'z', path: 'z.js', added: 2, removed: 2, lineCount: 14, hunks: [{ oldStart: oldAdd, newStart: 6, lines: [one('added', 'A'), one('added', 'B')] }, { oldStart: 10, newStart: newRemove, lines: [one('removed', 'C'), one('removed', 'D')] }] }] })
    await show(env, el)
    for (let i = 0; i < 3; i++) { press(all(el, 'ui-review-hidden')[0]); await tick() }
    assert.deepEqual(asked, [{ from: 1, to: 5, oldFrom: 1 }, { from: 8, to: 11, oldFrom: 6 }, { from: 12, to: 14, oldFrom: 12 }])
    assert.deepEqual(text(el).slice(4, 13), ['5line 5', '6added A', '7added B', '8line 8', '9line 9', '10line 10', '11line 11', '10removed C', '11removed D'])
    el.dispose()
  }

  // The whole file: every unchanged line is asked for at once, no row stands for them, and the switch of the header says so.
  {
    const asked = [], changed = [], file = { id: 'w', path: 'w.js', added: 2, removed: 2, lineCount: 14, hunks: [{ oldStart: 5, newStart: 6, lines: [one('added', 'A'), one('added', 'B')] }, { oldStart: 10, newStart: 11, lines: [one('removed', 'C'), one('removed', 'D')] }] }
    const words = { ...labels, whole: 'Whole file', wholeOn: 'Show the whole file', wholeOff: 'Show only the changes' }
    const el = diff({ label: 'Whole', view: 'unified', labels: words, whole: true, onWholeChange: (...args) => changed.push(args), onLoadLines: async (id, range) => { asked.push(range); return numbers(range) }, files: [file] })
    await show(env, el)
    for (let i = 0; i < 4; i++) await tick()
    const toggle = () => all(el, 'ui-review-action').find(button => button.getAttribute('data-whole') != null)
    assert.deepEqual([asked.length, all(el, 'ui-review-hidden').length, toggle().getAttribute('aria-pressed'), toggle().getAttribute('aria-label'), toggle().getAttribute('title')], [3, 0, 'true', 'Whole file', 'Show only the changes'])
    assert.deepEqual(text(el).slice(0, 5), ['1line 1', '2line 2', '3line 3', '4line 4', '5line 5'])
    // Turned off for this file: the rows of unchanged lines are back, and nothing is asked for again when it is turned on.
    press(toggle()); await tick()
    assert.deepEqual([all(el, 'ui-review-hidden').length, toggle().getAttribute('aria-pressed'), toggle().getAttribute('title'), changed], [3, 'false', 'Show the whole file', [['w', false]]])
    // Lines a reader opens by themselves stay when the whole file is off.
    press(all(el, 'ui-review-hidden')[0]); await tick()
    assert.deepEqual([all(el, 'ui-review-hidden').length, text(el)[0]], [2, '1line 1'])
    press(toggle()); await tick(); await tick()
    assert.deepEqual([asked.length, all(el, 'ui-review-hidden').length, changed.at(-1)], [3, 0, ['w', true]])
    el.dispose()
    // Without the words of the switch, or without the option, a diff is as it was.
    const plain = diff({ label: 'Plain', view: 'unified', labels, onLoadLines: async (id, range) => numbers(range), files: [file] })
    await show(env, plain)
    assert.deepEqual([all(plain, 'ui-review-action').filter(button => button.getAttribute('data-whole') != null).length, all(plain, 'ui-review-hidden').length], [0, 3])
    plain.dispose()
  }

  // An answer without a value is an empty one. It is not asked for again and again.
  let calls = 0
  const none = diff({ label: 'Empty', view: 'unified', labels, onLoadLines: () => ++calls > 3 ? new Promise(() => {}) : Promise.resolve(), files: [{ id: 'a', path: 'a.js', added: 1, removed: 1, hunks: two }] })
  await show(env, none)
  press(all(none, 'ui-review-hidden')[0]); await tick()
  assert.deepEqual([calls, hidden(none)], [1, []])
  none.dispose()

  // The hidden row (from 60.6 to 88.6) has left the view under the header at the top: what is in view stays there.
  let answer
  const el = diff({ label: 'Above', view: 'unified', labels, onLoadLines: (id, range) => new Promise(ok => { answer = () => ok(numbers(range)) }),
    files: [{ id: 'a', path: 'a.js', added: 1, removed: 1, hunks: [{ oldStart: 1, newStart: 1, lines: same(1, 1) }, { oldStart: 102, newStart: 102, lines: same(102, 90) }] }] })
  await show(env, el, 200)
  const box = list(el), top = number => rows(el).find(row => row.textContent.startsWith(String(number))).style.top.slice(0, -2) - box.scrollTop
  press(all(el, 'ui-review-hidden')[0]); await tick()
  box.scrollTop = 55; press(box, 'scroll'); await tick()
  const before = top(103)
  answer(); await tick()
  assert.ok(Math.abs(top(103) - before) < 1, top(103) + ' instead of ' + before)
  el.update({ view: 'split' }); await tick()
  box.scrollTop += 5; press(box, 'scroll'); await tick()
  // Side by side the lines wrap. A row under the header that turns out to be higher moves nothing either.
  const there = top(103), above = rows(el).filter(row => { const y = row.style.top.slice(0, -2) - box.scrollTop; return y > 0 && y < 28 })
  assert.equal(above.length, 1)
  env.resize([above[0], 86.4]); await tick()
  assert.ok(Math.abs(top(103) - there) < 1, top(103) + ' instead of ' + there)
  el.update({ files: [{ id: 'a', path: 'a.js', added: 1, removed: 1, hunks: two }, { id: 'b', path: 'b.js', added: 1, removed: 1, hunks: [{ oldStart: 1, newStart: 1, lines: same(1, 90) }] }] }); await tick()
  box.scrollTop = 60; press(box, 'scroll'); await tick()
  // Return on the header that is above the view, where the keyboard is.
  press(all(list(el), 'ui-review-name')[0]); await tick()
  assert.equal(box.scrollTop, 0, 'the folded header is in view')
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('code view: numbers that are not spoken, one line per line, and a line to go to', async () => {
  const env = page(), el = codeView({ label: 'a.txt', documentId: 'a', text: 'one\r\n\n<b>three</b>\n', firstLine: 9 })
  await show(env, el)
  assert.deepEqual(rows(el).map(row => row.firstElementChild.children.map(cell => cell.textContent)), [['9', 'one'], ['10', ''], ['11', '<b>three</b>']], 'text stays text')
  assert.equal(all(el, 'ui-code-number')[0].getAttribute('aria-hidden'), 'true')
  assert.deepEqual([el.revealLine(11), el.revealLine(8), el.revealLine(12), el.revealLine(9.5)], [true, false, false, false])
  await tick()
  assert.deepEqual(all(el, 'ui-code-line').map(line => line.getAttribute('data-marked')), [null, null, ''])
  el.update({ text: 'other', documentId: 'b', firstLine: 1 }); await tick()
  assert.deepEqual([rows(el).map(row => row.textContent), all(el, 'ui-code-line')[0].getAttribute('data-marked')], [['1other'], null])
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('code view: dragging the scrollbar pauses following, never a reveal, reflow, clamp or file reset', async () => {
  const env = page(), text = 'line\n'.repeat(300), calls = []
  const el = codeView({ label: 'a.txt', documentId: 'a', text, onManualScroll: () => calls.push('pause') })
  await show(env, el, 220)
  const box = list(el), scroll = () => press(box, 'scroll')
  box.clientHeight = 220
  env.count.tallest = 6600
  assert.equal(box.getAttribute('aria-label'), 'a.txt')
  assert.equal(el.revealLine(200), true)
  await tick()
  const revealed = box.scrollTop
  assert.ok(revealed > 0)
  scroll()
  env.resize([box, box.clientHeight = 264])
  await tick()
  assert.notEqual(box.scrollTop, revealed)
  scroll()
  el.update({ text: text + 'more' })
  await tick()
  scroll()
  assert.deepEqual(calls, [])
  // No wheel, touch or key event precedes a scrollbar drag.
  box.scrollTop = 440
  scroll()
  scroll()
  await tick()
  env.resize([box, box.clientHeight = 176])
  await tick()
  assert.equal(box.scrollTop, 440, 'a resize must not pull the reader back')
  assert.deepEqual(calls, ['pause'])
  el.update({ onManualScroll: () => calls.push('next') })
  await tick()
  el.revealLine(220)
  box.scrollTop += .5
  scroll()
  await tick()
  assert.equal(box.scrollTop, 440.5, 'a drag wins over a queued reveal')
  assert.deepEqual(calls, ['pause', 'next'])
  // The browser clamps before ResizeObserver reports the new viewport.
  env.count.tallest = 550
  box.scrollTop = 550 - box.clientHeight
  scroll()
  el.update({ text, documentId: 'b' })
  await tick()
  scroll()
  assert.equal(box.scrollTop, 0)
  env.count.tallest = 6600
  el.revealLine(220)
  await tick()
  scroll()
  el.update({ documentId: 'c' })
  await tick()
  assert.equal(box.scrollTop, 0, 'a new file with identical contents starts at the top')
  scroll()
  el.update({ onManualScroll: undefined })
  await tick()
  box.scrollTop = 32
  scroll()
  el.dispose()
  box.scrollTop = 64
  scroll()
  assert.deepEqual(calls, ['pause', 'next'])
  assert.equal(env.observers.size, 0)
})

test('code view: a tall file compares physical scroll positions before translating the thumb', async () => {
  const env = page()
  env.count.tallest = 200000
  let pauses = 0
  const el = codeView({ label: 'large.txt', text: 'a\n'.repeat(50000), wrap: false, onManualScroll() { pauses++ } })
  await show(env, el, 220)
  const box = list(el)
  box.clientHeight = 220
  el.revealLine(42000)
  await tick()
  assert.ok(box.scrollTop > 50000 && box.scrollTop < 100000)
  press(box, 'scroll')
  assert.equal(pauses, 0)
  box.scrollTop = 41000
  press(box, 'scroll')
  await tick()
  press(box, 'scroll')
  assert.equal(pauses, 1)
  el.revealLine(3000)
  await tick()
  press(box, 'scroll')
  assert.equal(pauses, 1)
  el.dispose()
})

test('React CodeView: follow until the reader scrolls, then explicitly resume through the ref', {
  skip: deps && existsSync(join(deps, 'jsdom/package.json')) ? false : 'Set UI_DEPS to the locked checks dependencies',
}, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'rmx-code-view-'))
  const saved = { window: globalThis.window, document: globalThis.document, AbortController: globalThis.AbortController,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT }
  let w, root, act, resize
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json'))
    w = new (need('jsdom').JSDOM)('<main></main>', { pretendToBeVisual: true }).window
    w.ResizeObserver = class {
      constructor(fn) { resize = fn }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    Object.assign(globalThis, { window: w, document: w.document, AbortController: w.AbortController, IS_REACT_ACT_ENVIRONMENT: true })
    const React = need('react'), { CodeView } = await import(pathToFileURL(join(temp, 'lib/react-shell.js')))
    act = React.act
    root = need('react-dom/client').createRoot(document.querySelector('main'))
    const ref = React.createRef(), calls = []
    let following = true
    const render = (doc, notify) => act(async () => root.render(React.createElement(React.StrictMode, null,
      React.createElement(CodeView, { ref, label: doc, documentId: doc, text: 'line\n'.repeat(300), firstLine: 50,
        onManualScroll: () => { following = false; calls.push(notify) } }))))
    await render('a.txt', 'old')
    const box = ref.current.querySelector('.ui-virtual-list')
    Object.defineProperties(box, { clientHeight: { value: 220 }, scrollHeight: { value: 6600 } })
    await act(async () => resize([{ target: box, contentRect: { height: 220 } }]))
    const scroll = () => box.dispatchEvent(new w.Event('scroll'))
    await act(async () => { assert.equal(ref.current.revealLine(249), true) })
    await act(async () => { scroll() })
    assert.ok(box.scrollTop > 0)
    assert.deepEqual(calls, [])
    await render('a.txt', 'current')
    await act(async () => { box.scrollTop = 100; scroll(); scroll() })
    assert.equal(following, false)
    assert.deepEqual(calls, ['current'])
    following = true
    await act(async () => { ref.current.revealLine(310) })
    await act(async () => { scroll() })
    assert.ok(box.scrollTop > 100)
    await render('b.txt', 'next')
    await act(async () => { scroll() })
    assert.equal(box.scrollTop, 0)
    assert.equal(following, true)
    await act(async () => { await root.unmount() })
    root = null
    box.scrollTop = 200
    scroll()
    assert.deepEqual(calls, ['current'])
  } finally {
    if (root) await act(async () => root.unmount())
    w?.close()
    Object.assign(globalThis, saved)
    rmSync(temp, { recursive: true, force: true })
  }
})

test('code view: the host colours the lines in order, and says what the next one has to know', async () => {
  const env = page(), highlight = (line, language, state) => {
    const inside = state || line.startsWith('/*')
    return { words: inside ? [{ kind: 'comment', text: line }] : [{ kind: 'keyword', text: line.slice(0, 1) }, line.slice(1) + language], state: inside && !line.endsWith('*/') }
  }
  const el = codeView({ label: 'a.js', documentId: 'a', text: 'let\n/* a\nb */\n\nif', language: 'js', highlight })
  await show(env, el)
  const seen = () => all(el, 'ui-code-text').map(line => line.children.map(word => word.getAttribute('data-code')).join() + ':' + line.textContent)
  assert.deepEqual(seen(), ['keyword:letjs', 'comment:/* a', 'comment:b */', ':', 'keyword:ifjs'])
  el.update({ text: '/* a\nb' }); await tick()
  assert.deepEqual(seen(), ['comment:/* a', 'comment:b'], 'other text is coloured again')
  // A line far down waits for those above it, in slices, and is then drawn as what it is.
  let calls = 0
  const slow = (...line) => { calls++; if (calls % 400 === 0) { const end = performance.now() + 7; while (performance.now() < end); } return highlight(...line) }
  el.update({ text: '/* a\n' + 'b\n'.repeat(3000), documentId: 'c', highlight: slow }); el.revealLine(2900)
  for (let i = 0; i < 200 && !(seen().length && seen().every(line => line === 'comment:b')); i++) await new Promise(done => setTimeout(done, 5))
  assert.ok(seen().includes('comment:b') && !seen().includes('keyword:bjs'), 'the state of the lines above reaches the line in view')
  el.update({ text: '/* a\nb', documentId: 'a', highlight: undefined }); await tick()
  assert.deepEqual(seen(), ['comment:/* a', 'comment:b'], 'the built-in lexer preserves the open comment')
  el.update({ language: 'text' }); await tick()
  assert.deepEqual(seen(), [':/* a', ':b'], 'one colour for plain text')
  el.dispose()
  assert.equal(env.observers.size, 0)
})

test('diff: the host colours the lines, and each side is read in its own order', async () => {
  const highlight = (line, language, state) => ({ words: [{ kind: state ? 'comment' : 'keyword', text: line }], state: line === '/*' || (state && line !== '*/') })
  const hunks = [{ oldStart: 1, newStart: 1, lines: [{ kind: 'removed', text: '/*' }, { kind: 'added', text: 'a' }, { kind: 'removed', text: 'b' }, { kind: 'context', text: 'c' }, { kind: 'added', text: '' }] }]
  const kinds = hunk => hunk.lines.map(line => line.words?.[0].kind ?? '-').join(' ')
  assert.equal(kinds(colourHunk(hunks[0], highlight, 'js')), 'keyword keyword comment keyword -')
  const env = page(), el = diff({ label: 'Changes', view: 'unified', labels: { retry: 'Try again', totals: String, added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted' }, files: [{ id: 'a', path: 'a.js', language: 'js', added: 2, removed: 2, hunks }], highlight })
  await show(env, el)
  const seen = () => all(el, 'ui-diff-text').map(line => line.children.map(word => word.getAttribute('data-code')).filter(Boolean).join() || '-').join(' ')
  assert.equal(seen(), 'keyword keyword comment keyword -')
  el.update({ highlight: undefined }); await tick()
  assert.equal(seen(), 'comment - comment - -', 'only the old side is in the open comment')
  el.update({ files: [{ id: 'a', path: 'a.js', language: 'text', added: 2, removed: 2, hunks }] }); await tick()
  assert.equal(seen(), '- - - - -')
  el.dispose()
})

test('markdown view: the text as a page, links that only report, and a copy of the source', async () => {
  const env = page(), opened = [], copies = [], text = '# Title\n\n<b>raw</b> [plan](plan.md) [site](https://example.com) [bad](javascript:x)\n'
  const el = markdownView({ label: 'a.md', documentId: 'a', text, labels: { copy: 'Copy', copied: 'Copied' }, onOpenLink: (...link) => opened.push(link.join(' ')), onCopy: source => copies.push(source) })
  env.document.body.append(el)
  await tick()
  const scroller = all(el, 'ui-markdown-page')[0], blocks = all(el, 'ui-md-block'), links = blocks[1].firstElementChild.children
  assert.deepEqual(blocks.map(block => block.getAttribute('data-block')), ['h', 'p'])
  assert.ok(el.textContent.includes('<b>raw</b>'), 'HTML stays text')
  assert.equal(links.length, 2, 'an address of another kind is no link')
  press(links[0]); press(links[1])
  press(links[0], 'keydown', { key: ' ' }); press(links[1], 'keydown', { key: ' ' }); press(links[1], 'keydown', { key: 'Enter' }); press(blocks[0])
  assert.deepEqual(opened, ['plan.md file', 'https://example.com web', 'plan.md file', 'https://example.com web'])
  press(all(el, 'ui-markdown-copy')[0]); await tick()
  assert.deepEqual([copies, all(el, 'ui-markdown-copy')[0].getAttribute('aria-label')], [[text], 'Copied'])
  scroller.scrollTop = 90
  el.update({ text: text + 'more' }); await tick()
  assert.equal(scroller.scrollTop, 90, 'new text keeps the place')
  el.update({ text: 'other', documentId: 'b' }); await tick()
  assert.equal(scroller.scrollTop, 0, 'another document starts at the top')
  el.update({ labels: {} }); await tick()
  assert.equal(all(el, 'ui-markdown-copy').length, 0)
  el.update({ text: 'one\ntwo   three' }); await tick()
  assert.equal(all(el, 'ui-md-block')[0].textContent, 'one two three', 'the styles keep white space, so the text has none to spare')
  el.update({ look: 'chat' }); await tick()
  assert.equal(all(el, 'ui-md-block').length, 0, 'the look of a chat has the spacing of an answer, not of a file')
  assert.equal(all(el, 'ui-markdown-page')[0], scroller, 'another look keeps the scroll area')
  el.dispose()
})

test('the package names the entries with their styles', () => {
  const { exports } = JSON.parse(readFileSync(new URL('./ui/lib/package.json', import.meta.url), 'utf8'))
  for (const name of ['tree', 'diff', 'code-view', 'markdown-view']) {
    assert.deepEqual(exports['./' + name], { types: `./${name}.d.ts`, default: `./${name}.js` })
    assert.equal(exports[`./${name}.css`], `./${name}.css`)
  }
})

test('React: tree, diff and code view render on the server with the markup of the DOM form', { skip: deps ? false : 'React 19 not found: set UI_DEPS to a node_modules folder with react and react-dom' }, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-files-'))
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json')), React = need('react'), { renderToStaticMarkup } = need('react-dom/server')
    const shell = await import(pathToFileURL(join(temp, 'lib/react-shell.js')))
    const labels = { view: 'View', unified: 'Unified', split: 'Side by side', retry: 'Try again', totals: (added, removed) => added + '/' + removed, added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted' }
    const cases = [
      [shell.Tree, tree, { id: 't', label: 'Files', items: [{ id: 'a', label: 'a', children: [{ id: 'b', label: 'b.ts', change: 'added', meta: '+1' }] }], expanded: ['a'], selected: 'b', onExpandedChange() {}, onMenu() {}, labels: { loading: 'Loading', retry: 'Try again', menu: name => 'Menu of ' + name } }],
      [shell.Diff, diff, { id: 'd', label: 'Changes', view: 'split', onViewChange() {}, labels, files: [{ id: 'a', path: 'a.ts', added: 1, removed: 2, hunks: [hunk] }, { id: 'b', path: 'b.ts', added: 1, removed: 0, hunks: true }] }],
      [shell.Diff, diff, { id: 'e', label: 'More changes', view: 'unified', paths: 'full', labels: { ...labels, hidden: count => count + ' unchanged', change: (at, of) => at + ' of ' + of, previousChange: 'Previous', nextChange: 'Next' }, onLoadLines: async () => [],
        files: [{ id: 'a', path: 'src/a.ts', added: 2, removed: 4, hunks: [hunk, { ...hunk, oldStart: 40, newStart: 39 }] }, { id: 'b', path: 'b.lock', added: 1, removed: 0, hunks: true, folded: { reason: 'Written by a tool', show: 'Show it' } }] }],
      [shell.MarkdownView, markdownView, { id: 'm', label: 'a.md', text: '# A\n\n- [x] b', labels: { copy: 'Copy' } }],
      [shell.MarkdownView, markdownView, { id: 'm2', label: 'a.md', text: '# A\n\n> b', look: 'chat' }],
      [shell.CodeView, codeView, { id: 'c', label: 'a.txt', text: 'one\ntwo' }],
    ]
    for (const [Part, make, options] of cases) {
      delete globalThis.document
      const server = renderToStaticMarkup(React.createElement(Part, options))
      page()
      const local = make(options)
      const plain = text => text.replace(/ style="[^"]*"/g, '').replace(/ id="(ui-[\da-z]+|_R_\w+_)-/g, ' id="')
      assert.equal(plain(server), plain(local.outerHTML), options.label)
      if (Part !== shell.MarkdownView) assert.match(server, / class="ui-virtual-row"/)
    }
  } finally { rmSync(temp, { recursive: true, force: true }) }
})

test('pages of a pane: the new tab, the large search field and the empty page are options, and the old forms stay', async () => {
  page()
  const all = (node, name) => node.children.flatMap(kid => [...((kid.className ?? '').split(' ').includes(name) ? [kid] : []), ...all(kid, name)])
  const [{ tabLauncher }, { searchField }, { emptyState }] = await Promise.all(['agent', 'index', 'desktop'].map(name => import(`./ui/lib/${name}.js`)))
  const picked = [], names = ['Notes', 'Files'], glyphs = ['file', 'folderOpen'], activate = name => picked.push(name)
  const search = searchField('Find a file', { size: 'large' }), tools = document.createElement('button')
  search.querySelector = () => search.children.at(-1)
  const el = tabLauncher({ names, glyphs, activate, page: { title: 'Open', search, tools } })
  assert.equal(el.children[0].children[0], search)
  assert.equal(search.dataset.size, 'large')
  assert.equal(all(el, 'ra-tiles-head')[0].children[1], tools)
  const tiles = all(el, 'ra-tile')
  assert.deepEqual(tiles.map(tile => [tile.localName, tile.type, tile.textContent]), [['button', 'button', 'Notes'], ['button', 'button', 'Files']])
  press(tiles[1])
  assert.deepEqual(picked, ['Files'])
  assert.equal(all(tabLauncher({ names, glyphs }), 'ra-tile').length, 0)
  const columns = readFileSync(new URL('./ui/lib/agent.css', import.meta.url), 'utf8').match(/\.ra-tiles(?::has\(small\))? \{[^}]*grid-template-columns: [^;}]*/g)
  assert.ok(columns.length === 2 && columns.every(rule => rule.includes('repeat(auto-fill, minmax(')), 'few tiles keep the width they have in a full row')
  assert.equal(searchField('Find').dataset.size, undefined)
  assert.equal(emptyState('Nothing open', 'Choose a file.', 'file', undefined, { size: 'page' }).dataset.size, 'page')
  assert.equal(emptyState('Nothing open', 'Choose a file.').dataset.size, undefined)
})

test('diff follows the new side, pauses on manual scroll and only resumes on request', async () => {
  for (const view of ['unified', 'split']) {
    const env = page()
    const labels = { totals: String, added: 'added', removed: 'removed', newFile: 'new', deletedFile: 'deleted' }
    const lines = Array.from({ length: 100 }, (_, i) => ({ kind: 'added', text: String(i) }))
    const files = [{ id: 'a', path: 'a.js', added: 100, removed: 1, hunks: [
      { oldStart: 1, newStart: 5, lines: [{ kind: 'removed', text: 'old' }, ...lines] },
    ] }]
    const el = diff({ label: 'Follow', view, labels, files })
    await show(env, el, 200)
    const box = list(el)
    assert.equal(el.revealLine('a', 1), false)
    assert.equal(el.revealLine('b', 104), false)
    assert.equal(el.revealLine('a', 104), true)
    await tick()
    assert.ok(box.scrollTop > 0)
    box.scrollTop = 0
    press(box, 'scroll')
    await tick()
    assert.equal(el.revealLine('a', 104), false)
    assert.equal(el.revealLine('a', 105, { resume: true }), false)
    assert.equal(el.revealLine('a', 104), false)
    assert.equal(box.scrollTop, 0)
    assert.equal(el.revealLine('a', 104, { resume: true }), true)
    await tick()
    assert.ok(box.scrollTop > 0)
    el.dispose()
    assert.equal(el.revealLine('a', 5), false)
  }
})

test('code view: text added at the end grows the last line and adds lines, and touches no line above', async () => {
  const env = page(), asked = []
  const highlight = (line, language, state) => {
    asked.push(line)
    const inside = state === true || line.startsWith('/*')
    return { words: inside ? [{ kind: 'comment', text: line }] : [line], state: inside && !line.endsWith('*/') }
  }
  const el = codeView({ label: 'a.js', documentId: 'a', text: 'one\n/* a', language: 'js', highlight })
  await show(env, el)
  const texts = () => all(el, 'ui-code-text').map(line => line.textContent)
  const kinds = () => all(el, 'ui-code-text').map(line => line.children.map(word => word.getAttribute('data-code')).join())
  assert.deepEqual(texts(), ['one', '/* a'])
  const first = rows(el)[0]
  // Nothing: no render and no question to the highlighter.
  asked.length = 0
  el.append(''); el.append(null); await tick()
  assert.deepEqual([texts(), asked], [['one', '/* a'], []])
  // A few letters: only the last line is asked again, with what the line before it knew.
  el.append('b'); await tick()
  assert.deepEqual([texts(), asked.includes('one'), asked.includes('/* ab')], [['one', '/* ab'], false, true])
  // Several pieces in one task are one change; a line end closes the line, and the colours go on in the next one.
  asked.length = 0
  el.append('c\nd'); el.append(' */\r'); el.append('\nlast'); await tick()
  assert.deepEqual([texts(), kinds(), asked.includes('one')], [['one', '/* abc', 'd */', 'last'], ['', 'comment', 'comment', ''], false])
  assert.equal(rows(el)[0], first, 'the first row is the same element')
  // A line end at the very end is no empty line; the next piece starts a new one.
  el.append('\n'); await tick()
  assert.equal(texts().length, 4)
  el.append('x'); await tick()
  assert.deepEqual(texts().slice(-2), ['last', 'x'])
  // The whole text as the pieces made it is no other document: nothing is asked again.
  asked.length = 0
  el.update({ text: 'one\n/* abc\nd */\r\nlast\nx' }); await tick()
  assert.deepEqual([texts().length, asked.includes('one')], [5, false])
  // Another whole text puts the document in that state, and pieces go on from there.
  el.update({ text: 'new' }); el.append('er\nend'); await tick()
  assert.deepEqual(texts(), ['newer', 'end'])
  // An empty document takes its first piece.
  el.update({ text: '', documentId: 'b' }); await tick()
  el.append('a\nb'); await tick()
  assert.deepEqual(texts(), ['a', 'b'])
  el.dispose()
})

test('code view: 200 KB written a few letters at a time asks the highlighter only for the last line', async () => {
  const env = page()
  let asked = 0
  const highlight = line => { asked++; return { words: [line], state: undefined } }
  const el = codeView({ label: 'big.js', documentId: 'big', text: ('const a = 1 // line\n').repeat(10000), language: 'js', highlight, follow: 'end' })
  await show(env, el, 220)
  el.revealEnd(); await tick(); await tick()
  for (let i = 0; i < 400 && asked < 10000; i++) await new Promise(done => setTimeout(done, 5))
  const box = list(el)
  asked = 0
  const start = performance.now()
  for (let i = 0; i < 200; i++) { el.append(i % 20 === 19 ? ' end\n' : 'abc'); await tick() }
  const each = (performance.now() - start) / 200, questions = asked
  let worst = 0
  for (let i = 0; i < 40; i++) { const from = performance.now(); el.append('xyz'); await tick(); worst = Math.max(worst, performance.now() - from) }
  assert.ok(worst < 50, 'the slowest piece took ' + worst.toFixed(1) + ' ms')
  // 200 pieces, 10 of them with a new line: far fewer questions than one pass over 3,200 lines, and far under a frame each.
  // 200 pieces, 10 of them with a new line: one question for the last line of each piece and one for each new line, not a pass over
  // 10,000 lines; and far under a frame each.
  assert.ok(questions <= 220, 'asked ' + questions + ' lines for 200 pieces')
  assert.ok(each < 50, 'a piece took ' + each.toFixed(1) + ' ms')
  assert.ok(box.scrollTop >= 0)
  el.dispose()
})

test('code view: with follow the view stays at the end while text is added, and stays where the reader put it', async () => {
  const env = page(), calls = []
  const el = codeView({ label: 'a.txt', documentId: 'a', text: 'line\n'.repeat(300), follow: 'end', onManualScroll: () => calls.push('pause') })
  await show(env, el, 220)
  const box = list(el), scroll = () => press(box, 'scroll')
  box.clientHeight = 220
  el.revealEnd(); await tick(); await tick()
  const end = box.scrollTop
  assert.ok(end > 6000 && !all(el, 'ui-code-line').some(line => line.hasAttribute('data-marked')), 'at the last line, without a mark')
  // Lines are added: the view goes down with them, and that is no move of the reader.
  el.append('more\n'.repeat(10)); await tick(); await tick()
  assert.ok(box.scrollTop >= end + 10 * 22 - 1, 'followed to ' + box.scrollTop)
  assert.deepEqual(calls, [])
  // The reader moves up: the view stays there while text goes on arriving.
  box.scrollTop = 1000; scroll(); await tick()
  assert.deepEqual(calls, ['pause'])
  el.append('later\n'.repeat(10)); await tick(); await tick()
  assert.equal(box.scrollTop, 1000)
  // Back at the end it follows again.
  el.revealEnd(); await tick(); await tick()
  // The browser says that the view moved; that is the move of the view, not of the reader.
  scroll(); await tick()
  const again = box.scrollTop
  el.append('last\n'.repeat(5)); await tick(); await tick()
  assert.ok(again > 1000 && box.scrollTop >= again + 5 * 22 - 1, 'from ' + again + ' to ' + box.scrollTop)
  assert.deepEqual(calls, ['pause'])
  el.dispose()
})
