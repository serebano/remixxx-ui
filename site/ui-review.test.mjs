// The review desk without a browser: node --test site/ui-review.test.mjs
// The DOM is jsdom. jsdom, React 19 and react-dom come from UI_DEPS, or from node_modules next to this file or one folder
// up. Without them the tests are skipped with a note. Layout, colours, pictures in view and speed need a browser.
import test from 'node:test'
import strict from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { partCode, partExamples } from './ui/parts-examples.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// The desk decides nothing for a moment after something new came up. Its clock goes on by a second with each tick, so the tests need
// not wait. `tick(0)` is a reviewer who is quicker than that.
// `stopped` holds it still where a test counts milliseconds: a slow machine would use them up by itself.
const clock = performance.now.bind(performance); let ahead = 0, stopped
performance.now = () => (stopped ?? clock()) + ahead
const tick = (gone = 1000) => new Promise(done => setTimeout(() => { ahead += gone; done() }, 20))

let w, doc, React, act, createRoot, server, temp, reviewDesk, R
if (deps) {
  temp = mkdtempSync(join(tmpdir(), 'remixxx-review-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body><main class="rx2"></main></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  Object.assign(globalThis, {
    window: w, document: doc, requestAnimationFrame: w.requestAnimationFrame.bind(w), cancelAnimationFrame: w.cancelAnimationFrame.bind(w),
    getComputedStyle: w.getComputedStyle.bind(w), AbortController: w.AbortController, AbortSignal: w.AbortSignal, IS_REACT_ACT_ENVIRONMENT: true,
  })
  React = need('react'); act = async (work, gone = 1000) => { await React.act(work); ahead += gone }; createRoot = need('react-dom/client').createRoot; server = need('react-dom/server')
  ;({ reviewDesk } = await import(pathToFileURL(join(temp, 'lib/review.js')).href))
  R = await import(pathToFileURL(join(temp, 'lib/react-review.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
// A comparison of page elements that fails would print their whole trees, which took up to 18 GB. Here each element is compared by a short name of its own.
const names = new WeakMap; let named = 0
const plain = value => {
  if (value?.nodeType) { if (!names.has(value)) names.set(value, `<${value.nodeName.toLowerCase()}> ${++named}`); return names.get(value) }
  if (Array.isArray(value)) return value.map(plain)
  return value && Object.getPrototypeOf(value) === Object.prototype ? Object.fromEntries(Object.entries(value).map(([name, own]) => [name, plain(own)])) : value
}
const assert = Object.assign((...all) => strict(...all), strict)
for (const kind of ['equal', 'notEqual', 'deepEqual']) assert[kind] = (is, should, text) => strict[kind](plain(is), plain(should), ...text === undefined ? [] : [text])
const root = () => doc.querySelector('main'), made = []
const put = view => { made.push(view); ahead += 1000; return root().appendChild(view) }
if (deps) test.afterEach(async () => { for (const view of made.splice(0)) await view.dispose(); root().replaceChildren() })
const $ = (el, selector) => el.querySelector(selector), $$ = (el, selector) => [...el.querySelectorAll(selector)]
const press = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }))
const key = (el, name, more) => { const event = new w.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more }); el.dispatchEvent(event); return event }
// React compares with the value it set itself, so the text goes in past it, as from a keyboard.
const write = (area, text) => { Object.getOwnPropertyDescriptor(w.HTMLTextAreaElement.prototype, 'value').set.call(area, text); area.dispatchEvent(new w.Event('input', { bubbles: true })) }
const button = (el, id) => $$(el, '[data-action]').find(node => node.dataset.action === id)
const off = node => node.getAttribute('aria-disabled') === 'true'
/** The words of a button, without the key it shows. */
const words = node => [...node.childNodes].filter(kid => kid.localName !== 'kbd').map(kid => kid.textContent).join('')
const rowsOf = el => $$(el, '.ui-item-whole').map(node => node.getAttribute('aria-label'))

// Invented sample data.
const approve = more => ({ id: 'approve', label: 'Approve', groupLabel: 'Approve selection', tone: 'primary', key: 'a', ...more })
const reject = more => ({ id: 'reject', label: 'Reject', groupLabel: 'Reject selection', key: 'r', ...more })
const reason = { label: 'Reason for rejecting', hint: 'Why is it rejected? The author sees this.', required: true, maxLength: 20 }
const post = (n, more) => ({ id: 'p' + n, revision: 'r1', title: 'Sample post ' + n, filter: 'post', badge: 'Post', subtitle: 'garden.example', age: n + 'm', text: 'Text of sample post ' + n, decisions: [reject(), approve()], ...more })
const render = (n, more) => ({ id: 'd' + n, revision: 'r1', title: 'Sample render ' + n, filter: 'render', badge: 'Render', decisions: [reject({ text: reason }), approve({ label: 'Publish' })], ...more })
const filters = [{ id: 'all', label: 'All', all: true }, { id: 'post', label: 'Posts' }, { id: 'render', label: 'Renders' }]
/** A desk whose host takes a decision away from the list, as a store does, when `take` is set. */
function desk(options, take = true) {
  const seen = [], el = put(reviewDesk({
    items: [post(1), post(2), post(3)], filters,
    onDecide(verdict) { seen.push(verdict); if (take) { el.items = el.items.filter(item => !verdict.items.some(ref => ref.id === item.id)); el.update({ items: el.items }) } },
    ...options,
  }))
  el.items = options?.items || [post(1), post(2), post(3)]
  el.seen = seen
  return el
}

test('list: a region with a list of buttons, the current item beside it with its buttons', { skip }, async () => {
  const opened = [], el = desk({ onOpen: id => opened.push(id), items: [
    post(1, { maker: { name: 'mira lang', handle: 'mira', note: 'AI creator' }, why: 'Low score', tags: ['garden', 'spring'], note: 'Judge 4.2 / 5', facts: [{ label: 'Goes to', value: 'garden.example' }],
      checks: [{ label: 'Layout', state: 'passed' }, { label: 'Words', state: 'failed', detail: 'Too long' }, { label: 'Links', state: 'skipped' }], open: 'Open decision' }),
    post(2), { id: 'i1', title: 'Sample image', filter: 'image', glyph: 'shield', open: 'Open Image review' }] })
  assert.deepEqual([el.getAttribute('role'), el.getAttribute('aria-label'), el.dataset.layout, el.tabIndex], ['region', 'Review', 'list', -1])
  assert.deepEqual(rowsOf(el), ['Sample post 1, garden.example', 'Sample post 2, garden.example', 'Sample image'])
  assert.deepEqual($$(el, '.ui-item-whole').map(node => node.getAttribute('aria-current')), ['true', null, null])
  assert.equal($(el, '.ui-items-list').getAttribute('role'), 'list')
  const detail = $(el, '.ui-desk-detail')
  assert.deepEqual([detail.getAttribute('role'), detail.getAttribute('aria-label'), $(detail, 'h2').textContent], ['group', 'Sample post 1', 'Sample post 1'])
  // The line of the maker: the handle, the note, the name. Without a handle the mark of the kind stands first.
  const line = node => [...node.children].map(kid => kid.localName + ' ' + kid.textContent)
  assert.deepEqual(line($(detail, '.ui-desk-line')), ['strong @mira', 'span AI creator', 'span mira lang'])
  assert.deepEqual(line($(desk(), '.ui-desk-detail .ui-desk-line')), ['span Post', 'span garden.example'])
  // A row: title over subtitle, age over the mark of the kind.
  assert.deepEqual([$(el, '.ui-item-text').textContent, line($(el, '.ui-item-status'))], ['Sample post 1garden.example', ['span 1m', 'span Post']])
  assert.match(detail.textContent, /Why it is here: Low score[^]*Text of sample post 1[^]*#garden #spring[^]*Judge 4\.2 \/ 5[^]*Gate results · 1 of 2 passed[^]*Goes to[^]*garden\.example/)
  assert.deepEqual($$(detail, '.ui-step').map(node => node.dataset.state), ['ok', 'failed', 'skipped'])
  assert.match($(detail, '.ui-steps').textContent, /Passed[^]*Failed[^]*Skipped/)
  assert.deepEqual($$(detail, '.ui-desk-actions .ui-action').map(node => [words(node), $(node, 'kbd').textContent, $(node, 'kbd').getAttribute('aria-hidden'), node.dataset.tone, node.dataset.size]), [['Reject', 'R', 'true', 'neutral', 'large'], ['Approve', 'A', 'true', 'primary', 'large']])
  // On an item with decisions `open` is the quiet button in the text.
  const quiet = button(detail, ':open')
  assert.deepEqual([quiet.textContent, quiet.dataset.tone, !!quiet.closest('.ui-desk-copy')], ['Open decision', 'ghost', true])
  press(quiet)
  // An item without decisions: `open` is the main button of the row of buttons, and the row of the list has no name for a box.
  press($$(el, '.ui-item-whole')[2]); await tick()
  const main = button($(el, '.ui-desk-actions'), ':open')
  assert.deepEqual([main.textContent, main.dataset.tone, $$(el, '.ui-desk-actions .ui-action').length], ['Open Image review', 'primary', 1])
  press(main)
  assert.deepEqual(opened, ['p1', 'i1'])
  assert.deepEqual($$(el, '.ui-item-check > input').map(node => node.getAttribute('aria-label')), ['Mark Sample post 1', 'Mark Sample post 2', null])
  // The glyph the item names stands in its row.
  assert.equal($$(el, '.ui-item-lead > svg').length, 3)
  assert.equal($$(el, '.ui-desk-keys kbd').map(node => node.textContent).join(' '), '↑ ↓')
})

test('cards: every item a card with its box and buttons; no box and one main button without decisions', { skip }, async () => {
  const el = desk({ layout: 'cards', onLayout() {}, items: [post(1), render(1), { id: 'i1', title: 'Sample image', filter: 'image', open: 'Open Image review' }] })
  const cards = $$(el, '.ui-desk-card')
  assert.deepEqual([el.dataset.layout, $(el, '.ui-desk-cards').getAttribute('role'), cards.length, $(el, '.ui-items')], ['cards', 'list', 3, null])
  assert.deepEqual(cards.map(card => [$(card, 'h3').textContent, card.getAttribute('aria-current'), $$(card, '.r-check').length, $$(card, '.ui-action').map(node => node.getAttribute('aria-label'))]), [
    ['Sample post 1', 'true', 1, ['Reject: Sample post 1', 'Approve: Sample post 1']],
    ['Sample render 1', null, 1, ['Reject: Sample render 1', 'Publish: Sample render 1']],
    ['Sample image', null, 0, ['Open Image review: Sample image']],
  ])
  assert.match($(el, '.ui-desk-head').textContent, /Select all[^]*Choose a card, then press[^]*R[^]*Reject[^]*A[^]*Approve/)
  // A press beside the controls of a card makes it the current one.
  press($(cards[1], 'h3')); await tick()
  assert.deepEqual($$(el, '.ui-desk-card').map(card => card.hasAttribute('data-current')), [false, true, false])
  // Select all marks the items that have decisions. Marks of two kinds: the bar says how many of each.
  $(el, '.ui-desk-all input').click(); await tick()
  assert.match($(el, '.ui-desk-picked').textContent, /2 marked[^]*1 post, 1 render\./)
  assert.deepEqual($$(cards[0], '.ui-action').map(node => [node.textContent, off(node)]), [['Reject', true], ['Approve', true]], 'the buttons of a marked card rest and keep their words')
  assert.deepEqual($$($(el, '.ui-desk-picked'), '.ui-action').map(words), ['Reject · 2 marked', 'Approve selection · 2 marked'], 'one name where they share it, the name of the group where they differ, and how many')
  assert.deepEqual($$(el, '.ui-desk-card')[2].querySelector('.ui-action').textContent, 'Open Image review')
  // The two buttons of the layout are a radio group of icons.
  const way = $$(el, '[role=radiogroup]').at(-1)
  assert.deepEqual([way.getAttribute('aria-label'), $$(way, '[role=radio]').map(node => [node.getAttribute('aria-label'), node.getAttribute('aria-checked')])], ['Review layout', [['Show as list', 'false'], ['Show as cards', 'true']]])
})

test('filter keys: the arrows change the filter; another filter ends every mark and hides items from a decision', { skip }, async () => {
  const chosen = [], el = desk({ items: [post(1), render(1), post(2)], onFilter: id => chosen.push(id) })
  const bar = $(el, '[role=radiogroup]'), tabs = () => $$(bar, '[role=radio]')
  assert.deepEqual([bar.getAttribute('aria-label'), tabs().map(tab => [tab.textContent, tab.getAttribute('aria-checked'), tab.tabIndex])], ['Review queue', [['All3', 'true', 0], ['Posts2', 'false', -1], ['Renders1', 'false', -1]]])
  press($$(el, '.ui-item-whole')[1]); $$(el, '.ui-item-check > input')[1].click(); await tick()
  assert.match($(el, '.ui-desk-marks').textContent, /1 marked/)
  tabs()[0].focus()
  key(tabs()[0], 'ArrowRight'); await tick()
  assert.deepEqual([chosen, rowsOf(el).length, doc.activeElement === tabs()[1], tabs()[1].getAttribute('aria-checked')], [['post'], 2, true, 'true'])
  assert.equal($(el, '.ui-desk-marks'), null, 'the mark of the hidden render ended')
  // The item at the place of the current one, which the filter hides, is the current one now.
  assert.equal($(el, '.ui-item-whole[aria-current]').getAttribute('aria-label'), 'Sample post 2, garden.example')
  key(tabs()[1], 'End'); await tick()
  key(tabs()[2], 'Home'); await tick()
  assert.deepEqual(chosen, ['post', 'render', 'all'])
  // A decision reaches only what the filter shows.
  $$(el, '.ui-item-check > input')[0].click(); $$(el, '.ui-item-check > input')[1].click(); await tick()
  press(tabs()[1]); await tick()
  $$(el, '.ui-item-check > input')[1].click(); await tick()
  press(button(el, 'approve')); await tick()
  assert.deepEqual(el.seen, [{ decision: 'approve', items: [{ id: 'p2', revision: 'r1' }] }])
  // A host that changes the filter itself ends the marks too.
  const held = desk({ items: [post(1), render(1)], filter: 'all' })
  $$(held, '.ui-item-check > input')[0].click(); await tick()
  held.update({ filter: 'render' }); await tick()
  held.update({ filter: 'all' }); await tick()
  assert.deepEqual($$(held, '.ui-item-check > input').map(node => node.checked), [false, false])
})

test('a decision: the item as it was drawn, one at a time, and the keys go on from the next row', { skip }, async () => {
  let free
  const seen = [], el = put(reviewDesk({ items: [post(1), post(2), post(3)], onDecide(verdict) { seen.push(verdict); return new Promise(done => { free = done }) } }))
  press(button(el, 'approve')); await tick()
  assert.deepEqual(seen, [{ decision: 'approve', items: [{ id: 'p1', revision: 'r1' }] }])
  // While it runs: the busy mark on its button, every decision locked, the list usable.
  assert.deepEqual([el.getAttribute('aria-busy'), button(el, 'approve').hasAttribute('data-busy'), off(button(el, 'approve')), off(button(el, 'reject'))], ['true', true, true, true])
  press(button(el, 'approve')); press(button(el, 'reject'))
  // A letter pressed while the first decision runs decides nothing and is not kept for later.
  key(el, 'a'); key(button(el, 'approve'), 'a'); await tick()
  assert.equal(seen.length, 1)
  el.update({ items: [post(2), post(3)] }); free(); await tick()
  assert.deepEqual([seen.length, $(el, 'h2').textContent, el.getAttribute('aria-busy'), off(button(el, 'approve'))], [1, 'Sample post 2', null, false])
  // After a press on Approve the focus is on the row of the next item, and A approves exactly that one, once.
  const again = desk()
  button(again, 'approve').focus()
  press(button(again, 'approve')); await tick()
  assert.equal(doc.activeElement, $(again, '.ui-item-whole[aria-current]'), 'the row of the item that took its place')
  key(doc.activeElement, 'a'); await tick()
  assert.deepEqual(again.seen.map(verdict => verdict.items), [[{ id: 'p1', revision: 'r1' }], [{ id: 'p2', revision: 'r1' }]])
  assert.equal($(again, 'h2').textContent, 'Sample post 3')
  // Up and Down work from that button too.
  const third = desk()
  button(third, 'approve').focus()
  key(button(third, 'approve'), 'ArrowDown'); await tick()
  assert.equal($(third, 'h2').textContent, 'Sample post 2')
})

test('a key that is held decides nothing, and a letter belongs to the control it is pressed on', { skip }, async () => {
  const el = desk()
  const rows = () => $$(el, '.ui-item-whole')
  // Held: the letter, and Return and Space on a focused button.
  key(el, 'a', { repeat: true })
  for (const name of ['Enter', ' ']) assert.equal(key(button(el, 'approve'), name, { repeat: true }).defaultPrevented, true, name)
  assert.equal(key(button(el, 'approve'), 'Enter').defaultPrevented, false, 'the first press is the button\'s')
  await tick()
  assert.equal(el.seen.length, 0)
  // On the row of an item that is not the current one a letter decides nothing.
  rows()[1].focus()
  key(rows()[1], 'a'); key(rows()[1], ' '); await tick()
  assert.deepEqual([el.seen.length, $$(el, '.ui-item-check > input').map(node => node.checked)], [0, [false, false, false]])
  // On filters, layout, Refresh and the other controls a letter does nothing.
  for (const node of [...$$(el, '[role=radio]'), $(el, '.ui-item-check > input')]) key(node, 'a')
  await tick()
  assert.equal(el.seen.length, 0)
  // On the row of the current item it decides about that item only.
  rows()[0].focus()
  key(rows()[0], 'a'); await tick()
  assert.deepEqual(el.seen, [{ decision: 'approve', items: [{ id: 'p1', revision: 'r1' }] }])
  // Space marks the current item, from its row or from the desk.
  key(el, ' '); await tick()
  assert.deepEqual($$(el, '.ui-item-check > input').map(node => node.checked), [true, false])
  // Up and Down change the current item and take the focus of a row with them.
  rows()[0].focus()
  key(rows()[0], 'ArrowDown'); await tick()
  assert.deepEqual([$(el, 'h2').textContent, doc.activeElement === rows()[1]], ['Sample post 3', true])
  key(rows()[1], 'ArrowDown'); key(el, 'ArrowUp'); await tick()
  assert.equal($(el, 'h2').textContent, 'Sample post 2')
})

test('reasons: a decision that asks for a text opens a field, sends it, and no letter decides while it has the focus', { skip }, async () => {
  const writing = [], el = desk({ items: [render(1), render(2)], onWriting: open => writing.push(open) })
  key(el, 'r'); await tick()
  const area = $(el, '.ui-desk-text textarea')
  assert.deepEqual([doc.activeElement === area, $(el, '.ui-desk-text label').textContent.trim(), $(el, '.ui-field-hint').textContent, area.required, writing], [true, 'Reason for rejecting *', 'Why is it rejected? The author sees this.', true, [true]])
  assert.deepEqual($$(el, '.ui-desk-actions .ui-action').map(node => [words(node), off(node)]), [['Cancel', false], ['Reject', true]], 'blank: it cannot be sent')
  for (const name of ['a', 'r', ' ', 'ArrowDown']) key(area, name)
  key(area, 'Enter', { metaKey: true }); await tick()
  assert.deepEqual([el.seen.length, $(el, 'h2').textContent], [0, 'Sample render 1'])
  write(area, 'The sky is cut off and more words'); await tick()
  assert.equal(area.value, 'The sky is cut off a', 'not longer than maxLength')
  assert.equal(off(button(el, ':send')), false)
  // Escape closes the field and gives the focus back to the button that opened it.
  key(area, 'Escape'); await tick()
  assert.deepEqual([$(el, 'textarea'), doc.activeElement === button(el, 'reject'), writing], [null, true, [true, false]])
  press(button(el, 'reject')); await tick()
  assert.equal($(el, 'textarea').value, '', 'a new text starts empty')
  write($(el, 'textarea'), 'Too dark'); await tick()
  key($(el, 'textarea'), 'Enter', { ctrlKey: true }); await tick()
  assert.deepEqual([el.seen, $(el, 'textarea'), $(el, 'h2').textContent, writing], [[{ decision: 'reject', items: [{ id: 'd1', revision: 'r1' }], text: 'Too dark' }], null, 'Sample render 2', [true, false, true, false]])
  // A text that starts from the text of the item stands in its place, and Cancel is a button.
  const edit = desk({ items: [post(1, { decisions: [{ id: 'edit', label: 'Edit and approve', key: 'e', single: true, text: { label: 'Text to approve', value: 'Text of sample post 1', rows: 5, submit: 'Save and approve' } }, approve()] })] })
  key(edit, 'e'); await tick()
  assert.deepEqual([$(edit, 'textarea').value, $(edit, 'textarea').rows, $(edit, '.ui-desk-body'), $$(edit, '.ui-desk-actions .ui-action').map(words)], ['Text of sample post 1', 5, null, ['Cancel', 'Save and approve']])
  press(button(edit, ':cancel')); await tick()
  assert.deepEqual([$(edit, 'textarea'), $(edit, '.ui-desk-body').textContent], [null, 'Text of sample post 1'])
})

test('several marked items: one that cannot take the decision locks it for all, with its reason', { skip }, async () => {
  const wait = 'You can publish it once its picture is shown.'
  const el = desk({ items: [render(1), render(2, { decisions: [reject({ text: reason }), approve({ label: 'Publish', disabled: true, why: wait })] }), post(1), { id: 'i1', title: 'Sample image', filter: 'image' }] })
  const boxes = () => $$(el, '.ui-item-check > input')
  boxes()[0].click(); boxes()[1].click(); await tick()
  assert.deepEqual([off(button(el, 'approve')), $(el, '.ui-actions-reason').textContent, button(el, 'approve').getAttribute('aria-describedby') === $(el, '.ui-actions-reason').id], [true, '“Sample render 2”: ' + wait, true])
  press(button(el, 'approve')); key(el, 'a'); await tick()
  assert.equal(el.seen.length, 0, 'the others are never sent without it')
  // Without the locked one the two go together, under the name they share, and one text is asked for both.
  boxes()[1].click(); boxes()[2].click(); await tick()
  assert.deepEqual($$(el, '.ui-desk-actions .ui-action').map(node => [words(node), off(node)]), [['Reject · 2 marked', false], ['Approve selection · 2 marked', false]])
  press(button(el, 'reject')); await tick()
  write($(el, 'textarea'), 'Both too dark'); await tick()
  press(button(el, ':send')); await tick()
  assert.deepEqual(el.seen, [{ decision: 'reject', items: [{ id: 'd1', revision: 'r1' }, { id: 'p1', revision: 'r1' }], text: 'Both too dark' }])
  // A decision for one item only has no button for several, as in the bar of the marked cards, and its letter decides nothing. With the marks gone it is back.
  const single = desk({ items: [post(1, { decisions: [{ id: 'edit', label: 'Edit and approve', key: 'e', single: true }, approve()] }), post(2)] })
  const shown = () => $$(single, '.ui-desk-actions .ui-action').map(node => [words(node), off(node)])
  assert.deepEqual(shown(), [['Edit and approve', false], ['Approve', false]])
  $$(single, '.ui-item-check > input')[0].click(); $$(single, '.ui-item-check > input')[1].click(); await tick()
  assert.deepEqual(shown(), [['Approve · 2 marked', false]])
  key(single, 'e'); await tick()
  assert.deepEqual(single.seen, [])
  $$(single, '.ui-item-check > input')[0].click(); $$(single, '.ui-item-check > input')[1].click(); await tick()
  assert.deepEqual(shown(), [['Edit and approve', false], ['Approve', false]])
})

test('a failed decision: the item and the written text stay, an alert says why, nothing is sent again', { skip }, async () => {
  let calls = 0
  const el = put(reviewDesk({ items: [render(1), render(2)], onDecide() { calls++; return Promise.reject(new Error('It was already handled by someone else.')) } }))
  key(el, 'r'); await tick()
  write($(el, 'textarea'), 'Too dark'); await tick()
  press(button(el, ':send')); await tick()
  const alert = $(el, '.ui-desk-problem')
  assert.deepEqual([calls, alert.getAttribute('role'), alert.textContent, $(el, 'textarea').value, rowsOf(el).length, el.getAttribute('aria-busy')], [1, 'alert', 'It was already handled by someone else.', 'Too dark', 2, null])
  await tick()
  assert.equal(calls, 1)
  // A throw and an error without words: the built-in sentence.
  const thrown = put(reviewDesk({ items: [post(1)], onDecide() { throw new Error('') } }))
  key(thrown, 'a'); await tick()
  assert.equal($(thrown, '.ui-desk-problem').textContent, 'Decision was not confirmed.')
  // The host does not know what the server took: `locked` locks every decision with its reason, the keys do nothing.
  const seen = [], locked = put(reviewDesk({ items: [post(1, { problem: 'Someone else has probably handled it.' }), post(2)], locked: 'Read the queue again.', undo: { text: 'Approved.' }, onUndo: () => seen.push('undo'), onDecide: verdict => { seen.push(verdict) } }))
  assert.deepEqual([$$(locked, '.ui-desk-actions .ui-action').map(off), $(locked, '.ui-actions-reason').textContent, $(locked, '.ui-desk-problem').textContent, $(locked, '.ui-desk-undo')], [[true, true], 'Read the queue again.', 'Someone else has probably handled it.', null])
  press(button(locked, 'approve'))
  for (const name of ['a', 'r', ' ', 'ArrowDown']) key(locked, name)
  key(locked, 'z', { metaKey: true })
  $$(locked, '.ui-item-check > input')[0].click(); await tick()
  assert.deepEqual([seen, $(locked, 'h2').textContent, $$(locked, '.ui-item-check > input')[0].checked], [[], 'Sample post 1', false])
  // The items can still be read: a row opens.
  press($$(locked, '.ui-item-whole')[1]); await tick()
  assert.equal($(locked, 'h2').textContent, 'Sample post 2')
  locked.update({ locked: undefined }); await tick()
  key(locked, 'a'); await tick()
  assert.deepEqual(seen, [{ decision: 'approve', items: [{ id: 'p2', revision: 'r1' }] }])
})

/** Observers of the test: `tell` says what the browser would, for every node that `pick` takes, by default all of it in view. */
function eyes() {
  const all = new Set
  w.IntersectionObserver = class { constructor(tell, options) { Object.assign(this, { tell, options, nodes: new Set }); all.add(this) } observe(node) { this.nodes.add(node) } unobserve(node) { this.nodes.delete(node) } disconnect() { this.nodes.clear(); all.delete(this) } }
  const of = kind => [...all].filter(one => !!one.options?.threshold === (kind === 'sight'))
  return {
    of, nodes: () => of('sight').flatMap(one => [...one.nodes]),
    tell(pick = () => true, more) { for (const one of of('sight')) { const seen = [...one.nodes].filter(pick); if (seen.length) one.tell(seen.map(target => ({ target, isIntersecting: true, intersectionRatio: 1, intersectionRect: { height: 199 }, rootBounds: { height: 800 }, ...more }))) } },
    end() { delete w.IntersectionObserver },
  }
}
test('revisions: a decision names the item as drawn, and a changed item loses its mark, its text and its picture state', { skip }, async () => {
  const see = eyes(); test.after(see.end)
  const pictures = [], el = desk({ items: [render(1, { picture: { src: 'data:image/png;base64,AAAA' } }), render(2)], onPicture: (item, event) => pictures.push([item, event]) }, false)
  // An open text about an item that changed ends: the reason was written about what is no longer there.
  key(el, 'r'); await tick()
  write($(el, 'textarea'), 'Too dark'); await tick()
  const old = $(el, '.ui-desk-media img')
  el.update({ items: [render(1, { revision: 'r2', picture: { src: 'data:image/png;base64,BBBB' } }), render(2)] }); await tick()
  assert.deepEqual([!!$(el, '.ui-desk-text'), $(el, '.ui-desk-kept textarea').value], [false, 'Too dark'])
  key(el, 'Enter', { metaKey: true }); await tick()
  assert.equal(el.seen.length, 0)
  press(button(el, ':close')); await tick()
  // The old picture left before it was seen: it is never said to be shown. The new one is, once.
  old.dispatchEvent(new w.Event('load')); see.tell()
  assert.deepEqual(pictures, [])
  for (let i = 0; i < 2; i++) { $(el, '.ui-desk-media img').dispatchEvent(new w.Event('load')); see.tell() }
  see.end()
  assert.deepEqual(pictures, [[{ id: 'd1', revision: 'r2' }, 'shown']])
  // A mark ends with the revision it was set on.
  $$(el, '.ui-item-check > input')[0].click(); $$(el, '.ui-item-check > input')[1].click(); await tick()
  el.update({ items: [render(1, { revision: 'r3' }), render(2)] }); await tick()
  assert.deepEqual($$(el, '.ui-item-check > input').map(node => node.checked), [false, true])
  // The decision carries the revision that is drawn.
  $$(el, '.ui-item-check > input')[1].click(); await tick()
  press($$(el, '.ui-item-whole')[0]); await tick()
  key(el, 'a'); await tick()
  assert.deepEqual(el.seen, [{ decision: 'approve', items: [{ id: 'd1', revision: 'r3' }] }])
  // An item without a revision is named by its ID alone. A picture without an address is asked for, once.
  const plain = desk({ items: [{ id: 'x', title: 'Sample', picture: {}, decisions: [approve()] }], onPicture: (item, event) => pictures.push([item, event]) }, false)
  await tick()
  key(plain, 'a'); await tick()
  assert.deepEqual([plain.seen[0].items, pictures.slice(1)], [[{ id: 'x' }], [[{ id: 'x' }, 'thumb'], [{ id: 'x' }, 'full']]])
  // A picture that did not load says so.
  const broken = desk({ items: [render(1, { picture: { src: 'data:image/png;base64,AAAA' } })] }, false)
  $(broken, '.ui-desk-media img').dispatchEvent(new w.Event('error')); await tick()
  assert.equal($(broken, '.ui-desk-media').textContent, 'Preview unavailable.')
})

test('Undo: a status bar with the button and its key, locked when its time is over', { skip }, async () => {
  let fail = false
  // An hour for the presses, so that a slow machine does not end it first.
  const undo = { text: 'Approved “Sample post 0”. Goes out at 14:35.', until: Date.now() + 36e5 }
  const seen = [], el = desk({ undo, onUndo() { seen.push('undo'); if (fail) throw new Error('') } })
  const bar = $(el, '.ui-desk-undo')
  assert.deepEqual([bar.getAttribute('role'), bar.textContent, off(button(bar, ':undo'))], ['status', 'Approved “Sample post 0”. Goes out at 14:35.Undo⌘Z', false])
  // Decisions are not locked while Undo is open.
  assert.equal(off(button(el, 'approve')), false)
  key(el, 'z', { metaKey: true }); await tick()
  key(el, 'z', { ctrlKey: true, shiftKey: true }); key(el, 'z', { metaKey: true, repeat: true }); await tick()
  assert.deepEqual(seen, ['undo'])
  fail = true
  press(button(bar, ':undo')); await tick()
  assert.deepEqual([seen.length, $(bar, '[role=alert]').textContent], [2, 'Undo was not confirmed.'])
  // The end comes by itself, without a new option of the host: wait for it, not for a time.
  el.update({ undo: { ...undo, until: Date.now() + 60 } })
  for (let i = 0; i < 500 && !off(button(el, ':undo')); i++) await new Promise(done => setTimeout(done, 20))
  assert.equal(off(button(el, ':undo')), true, 'the time is over')
  press(button(el, ':undo')); key(el, 'z', { metaKey: true }); await tick()
  assert.equal(seen.length, 2)
  el.update({ undo: null }); await tick()
  assert.equal($(el, '.ui-desk-undo'), null)
  // In a text field Command-Z is the field's.
  const text = desk({ items: [render(1)], undo: { text: 'Rejected.' }, onUndo: () => seen.push('text') })
  key(text, 'r'); await tick()
  assert.equal(key($(text, 'textarea'), 'z', { metaKey: true }).defaultPrevented, false)
  assert.equal(seen.length, 2)
})

test('focus stays sensible when the item with the focus leaves, also the last one', { skip }, async () => {
  const el = desk({ layout: 'cards' })
  const second = $$(el, '.ui-desk-card')[1]
  button(second, 'approve').focus(); await tick()
  assert.equal(second.hasAttribute('data-current'), true, 'the card with the focus is the current one')
  press(button(second, 'approve')); await tick()
  const now = $(el, '.ui-desk-card[data-current]')
  assert.deepEqual([$(now, 'h3').textContent, doc.activeElement === now, now.getAttribute('aria-label')], ['Sample post 3', true, 'Sample post 3'])
  // The arrows take the focus of a card with them, and a letter there decides about it.
  key(now, 'ArrowUp'); await tick()
  assert.deepEqual([$(el, '.ui-desk-card[data-current] h3').textContent, doc.activeElement === $(el, '.ui-desk-card[data-current]')], ['Sample post 1', true])
  key(doc.activeElement, 'a'); await tick()
  assert.deepEqual([$(el, '.ui-desk-card[data-current] h3').textContent, doc.activeElement === $(el, '.ui-desk-card[data-current]')], ['Sample post 3', true])
  key(doc.activeElement, 'a'); await tick()
  assert.deepEqual([$$(el, '.ui-desk-card').length, doc.activeElement === el], [0, true], 'nothing left: the region has the focus')
  // The handle shows an item in the filter that holds it.
  const other = desk({ items: [post(1), render(1)], filter: undefined })
  press($$(other, '[role=radio]')[1]); await tick()
  other.show('d1'); await tick()
  assert.deepEqual([$(other, 'h2').textContent, $$(other, '[role=radio]')[0].getAttribute('aria-checked')], ['Sample render 1', 'true'])
})

test('the React form: the same desk, rendered on a server and decided in the page', { skip }, async () => {
  const h = React.createElement, items = [post(1, { maker: { name: 'Mira Lang' } }), render(1)]
  for (const layout of ['list', 'cards']) {
    const html = server.renderToString(h(R.ReviewDesk, { items, filters, layout, onLayout() {}, onDecide() {}, hint: 'Nothing here has been sent to the site.', undo: { text: 'Approved.' }, empty: h('p', null, 'Nothing to review') }))
    assert.match(html, /role="region" aria-label="Review"[^]*role="radiogroup" aria-label="Review queue"[^]*Nothing here has been sent to the site\.[^]*Sample post 1[^]*Mira Lang[^]*data-action="approve"[^]*role="status"[^]*Approved\./, layout)
    assert.equal(html.includes('ui-desk-card'), layout === 'cards')
  }
  assert.match(server.renderToString(h(R.ReviewDesk, { items: [], onDecide() {}, empty: h('p', null, 'Nothing to review') })), /Nothing to review/)
  const seen = [], host = root().appendChild(doc.createElement('div')), view = createRoot(host)
  function Page() {
    const [list, setList] = React.useState(items), [layout, setLayout] = React.useState('list')
    return h(R.ReviewDesk, { items: list, filters, layout, onLayout: setLayout, onDecide(verdict) { seen.push(verdict); setList(list.filter(item => item.id !== verdict.items[0].id)) } })
  }
  await act(async () => { view.render(h(Page)); await tick() })
  made.push({ dispose: () => act(async () => view.unmount()) })
  const el = host.firstChild
  await act(async () => { button(el, 'approve').focus(); press(button(el, 'approve')); await tick() })
  assert.deepEqual([seen, $(el, 'h2').textContent, doc.activeElement.getAttribute('aria-label')], [[{ decision: 'approve', items: [{ id: 'p1', revision: 'r1' }] }], 'Sample render 1', 'Sample render 1'])
  await act(async () => { key(el, 'r'); await tick() })
  assert.equal(doc.activeElement, $(el, 'textarea'))
  await act(async () => { press($$(el, '[role=radio]').at(-1)); await tick() })
  assert.deepEqual([el.dataset.layout, $$(el, '.ui-desk-card').length], ['cards', 1])
})

// ---- Both forms, and StrictMode: the host changes what it passes while someone presses, types or waits.
const forms = ['dom', 'react', 'strict']
/** A desk in one form. `set` is the host passing something else and `pass` the same from inside a call of the desk, `run` does something and waits until it is drawn. */
async function stage(form, options) {
  const base = { filters, items: [post(1), render(2), post(3)], seen: [], ...options }
  let props = { onDecide(verdict) { base.seen.push(verdict.decision + ' ' + verdict.items.map(item => item.id + '@' + item.revision) + (verdict.text === undefined ? '' : ' ' + verdict.text)); return options?.decide?.(verdict) }, ...base }
  delete props.seen; delete props.decide
  const run = form === 'dom' ? async (work, gone) => { await work?.(); await tick(gone) } : (work, gone) => act(async () => { await work?.(); await tick(0) }, gone)
  if (form === 'dom') { const el = put(reviewDesk(props)); await tick(); return { el, seen: base.seen, run, pass: next => el.update(next), set: (next, gone) => run(() => el.update(next), gone) } }
  const host = root().appendChild(doc.createElement('div')), view = createRoot(host), h = React.createElement
  const draw = () => view.render(form === 'strict' ? h(React.StrictMode, null, h(R.ReviewDesk, props)) : h(R.ReviewDesk, props))
  await run(draw)
  made.push({ dispose: () => act(async () => view.unmount()) })
  const pass = next => { props = { ...props, ...next }; draw() }
  return { get el() { return host.firstChild }, seen: base.seen, run, pass, set: (next, gone) => run(() => pass(next), gone) }
}
const each = (name, work) => { for (const form of forms) test(name + ' (' + form + ')', { skip }, () => work(form)) }
/** The bar of the marked cards. */
const barOf = el => $(el, '.ui-desk-picked')
const card = (el, id) => $$(el, '.ui-desk-card').find(node => node.dataset.id === id)
const bars = (el, id = 'approve') => $$(el, '.ui-desk-actions').map(bar => bar.getAttribute('aria-label') + ' | ' + (button(bar, id)?.getAttribute('aria-label') ?? words(button(bar, id))))

each('a press that began on one item is lost when the host passes others before it ends', async form => {
  for (const layout of ['list', 'cards']) for (const next of [[render(2), post(3)], [post(1, { revision: 'r2', text: 'Other text' }), render(2), post(3)]]) {
    const desk = await stage(form, { layout, onLayout() {} })
    const pressed = layout === 'list' ? button(desk.el, 'approve') : button(card(desk.el, 'p1'), 'approve')
    pressed.focus()
    await desk.set({ items: next })
    // A browser gives the click to the element of the press, and drops it when that element left the document.
    assert.equal(pressed.isConnected, false, layout)
    await desk.run(() => press(pressed))
    assert.deepEqual(desk.seen, [])
    // The focus is on the row or the card of what stands there now, not on a button. Its letter decides that.
    assert.equal(doc.activeElement === $(desk.el, layout === 'list' ? '.ui-item-whole[aria-current]' : '.ui-desk-card[data-current]'), true)
    await desk.run(() => key(doc.activeElement, 'a'))
    assert.deepEqual(desk.seen, ['approve ' + next[0].id + '@' + next[0].revision])
  }
  // The same items in new objects: the press goes on.
  const desk = await stage(form), pressed = button(desk.el, 'approve')
  await desk.set({ items: [post(1), render(2), post(3)] })
  assert.equal(pressed.isConnected, true)
  // Marks that change what the button acts on end the press as well.
  const cards = await stage(form, { layout: 'cards', onLayout() {} })
  for (const id of ['p1', 'p3']) await cards.run(() => $(card(cards.el, id), '.r-check').click())
  const many = button(barOf(cards.el), 'approve')
  await cards.set({ items: [post(1), render(2)] })
  assert.equal(many.isConnected, false)
})

each('a press that began on a locked button decides nothing when it is unlocked before the release', async form => {
  const wait = () => [render(2, { decisions: [reject({ text: reason }), approve({ label: 'Publish', disabled: true, why: 'Wait' })] }), post(3)]
  const down = node => node.dispatchEvent(new w.Event('pointerdown', { bubbles: true })), space = node => node.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }))
  for (const layout of ['list', 'cards']) for (const [begin, end] of [[down, press], [node => key(node, ' '), space]]) for (const [shut, open] of [
    [{ items: wait() }, { items: [render(2), post(3)] }], [{ items: [render(2), post(3)], locked: 'Wait' }, { locked: undefined }], [{ items: [render(2), post(3)], loading: true }, { loading: false }],
  ]) {
    const desk = await stage(form, { layout, onLayout() {}, ...shut }), find = () => button(layout === 'list' ? desk.el : card(desk.el, 'd2'), 'approve')
    await desk.run(() => begin(find()))
    await desk.set(open)
    assert.equal(off(find()), false)
    await desk.run(() => end(find()))
    assert.deepEqual(desk.seen, [])
    // The next press is a whole one.
    await desk.run(() => begin(find())); await desk.run(() => end(find()))
    assert.deepEqual(desk.seen, ['approve d2@r1'])
  }
  // A press that was let go beside the button does not swallow the press of a screen reader, which has no beginning.
  const desk = await stage(form, { items: wait() })
  await desk.run(() => down(button(desk.el, 'approve')))
  await desk.set({ items: [render(2), post(3)] })
  await desk.run(() => space(button(desk.el, 'approve')))
  assert.deepEqual(desk.seen, ['approve d2@r1'])
})

each('typing goes on after the text field left: no letter decides until a deliberate step', async form => {
  const items = [render(2), post(3), post(5)]
  for (const text of ['', 'b']) for (const layout of ['list', 'cards']) for (const next of [items.slice(1), [render(2, { revision: 'r2' }), ...items.slice(1)]]) {
    const desk = await stage(form, { layout, onLayout() {}, items })
    await desk.run(() => press(button(desk.el, 'reject')))
    assert.equal(doc.activeElement.tagName, 'TEXTAREA')
    if (text) await desk.run(() => write(doc.activeElement, text))
    await desk.set({ items: next })
    assert.equal(doc.activeElement === (text ? $(desk.el, '.ui-desk-kept textarea') : desk.el), true, 'the focus is on the region, or on the text that was kept')
    for (const name of ['a', 'd', ' ', 'a', 'r']) await desk.run(() => key(doc.activeElement, name))
    await desk.run(() => key(doc.activeElement, 'z', { metaKey: true }))
    assert.deepEqual([desk.seen, $$(desk.el, '.r-check:checked, .ui-item-check > input:checked').length, !!$(desk.el, '.ui-desk-text')], [[], 0, false])
    if (text) await desk.run(() => press(button(desk.el, ':close')))
    // An arrow, Tab or a press is such a step.
    await desk.run(() => key(doc.activeElement, 'Tab'))
    await desk.run(() => key(doc.activeElement, 'a'))
    assert.deepEqual(desk.seen, ['approve ' + next[0].id + '@' + next[0].revision])
  }
})

each('a text that was sent: the field is read-only while it is on its way, and what is typed after it decides nothing', async form => {
  let free, undone = 0
  const desk = await stage(form, { items: [render(2), post(3), post(5)], undo: { text: 'Rejected.' }, onUndo() { undone++ }, decide: () => new Promise(done => { free = done }) })
  await desk.run(() => key(desk.el, 'r'))
  const area = $(desk.el, 'textarea')
  await desk.run(() => write(area, 'b'))
  await desk.run(() => key(area, 'Enter', { metaKey: true }))
  assert.equal(area.readOnly, true)
  await desk.run(() => key(area, 'Escape'))
  assert.equal($(desk.el, 'textarea') === area, true, 'Escape does not drop a text that is on its way')
  await desk.set({ items: [post(3), post(5)] })
  await desk.run(free)
  for (const name of [' ', 'a', 'r']) await desk.run(() => key(doc.activeElement, name))
  assert.deepEqual([desk.seen, doc.activeElement === desk.el], [['reject d2@r1 b'], true])
  // Undo of what was just sent is one key.
  await desk.run(() => key(doc.activeElement, 'z', { metaKey: true }))
  assert.equal(undone, 1)
  await desk.run(() => desk.el.dispatchEvent(new w.Event('pointerdown', { bubbles: true })))
  await desk.run(() => key(doc.activeElement, 'a'))
  assert.deepEqual(desk.seen, ['reject d2@r1 b', 'approve p3@r1'])
})

test('React: a key decides the item on the screen, not one that is drawn but not shown yet', { skip }, async () => {
  const h = React.createElement
  for (const next of [[render(9), post(3)], [post(1, { revision: 'r2', text: 'Other text' }), post(3)]]) for (const strict of [false, true]) {
    const seen = [], never = new Promise(() => {}), host = root().appendChild(doc.createElement('div')), view = createRoot(host)
    let change
    const Slow = ({ on }) => { if (on) React.use(never); return null }
    function Page() {
      const [state, set] = React.useState({ items: [post(1), post(3)], slow: false })
      change = set
      return h(React.Suspense, { fallback: 'wait' }, h(R.ReviewDesk, { items: state.items, onDecide: verdict => { seen.push(verdict.items) } }), h(Slow, { on: state.slow }))
    }
    await act(async () => { view.render(strict ? h(React.StrictMode, null, h(Page)) : h(Page)); await tick() })
    made.push({ dispose: () => act(async () => view.unmount()) })
    const el = host.querySelector('.ui-desk')
    await act(async () => { $$(el, '.ui-item-check > input')[0].click(); await tick() })
    await act(async () => { React.startTransition(() => change({ items: next, slow: true })); await tick() })
    assert.deepEqual([$(el, 'h2').textContent, $(el, '.ui-desk-body').textContent, $(el, '.ui-item-check > input').checked], ['Sample post 1', 'Text of sample post 1', true])
    await act(async () => { key(el, 'a'); await tick() })
    assert.deepEqual(seen, [[{ id: 'p1', revision: 'r1' }]])
  }
})

each('an item is decided once: it stays locked until the queue answers', async form => {
  for (const decide of [() => {}, () => Promise.resolve()]) for (const layout of ['list', 'cards']) {
    const desk = await stage(form, { layout, onLayout() {}, onRefresh() {}, decide }), first = () => layout === 'list' ? desk.el : card(desk.el, 'p1')
    const again = async () => { await desk.run(() => press(button(first(), 'approve'))); await desk.run(() => key(desk.el, 'a')); await desk.run(() => press(button(first(), 'reject'))) }
    await again()
    assert.deepEqual(desk.seen, ['approve p1@r1'])
    assert.deepEqual([off(button(first(), 'approve')), $(first(), '.ui-actions-reason').textContent], [true, 'Already decided. The queue has not answered yet.'])
    // An older answer of the queue, in new objects, still holds it.
    await desk.set({ items: [post(1), render(2), post(3)] })
    await again()
    assert.equal(desk.seen.length, 1)
    // Marks do not reach it, and the others can be decided.
    await desk.run(() => $(first(), layout === 'list' ? '.ui-item-check > input' : '.r-check').click())
    assert.equal($(desk.el, '.ui-desk-marks'), null)
  }
  // It left and came back, as after Undo; it has another revision; the host says what happened.
  for (const [name, ways] of Object.entries({
    left: [{ items: [render(2)] }, { items: [post(1), render(2)] }], revision: [{ items: [post(1, { revision: 'r2' })] }],
    problem: [{ items: [post(1, { problem: 'It was not taken.' })] }],
  })) {
    const desk = await stage(form)
    await desk.run(() => press(button(desk.el, 'approve')))
    for (const next of ways) await desk.set(next)
    assert.equal(off(button(desk.el, 'approve')), false, name)
  }
  // The host takes the item away before the promise is fulfilled, and it is back by then.
  let free
  const desk = await stage(form, { decide: () => new Promise(done => { free = done }), undo: { text: 'Approved.' }, onUndo() {} })
  await desk.run(() => press(button(desk.el, 'approve')))
  await desk.set({ items: [post(3)] }); await desk.set({ items: [post(1), post(3)] }); await desk.run(free)
  await desk.run(() => press($(desk.el, '.ui-item-whole')))
  assert.equal(off(button(desk.el, 'approve')), false)
  // Undo opens what it took back.
  await desk.run(() => press(button(desk.el, 'approve'))); await desk.run(free)
  assert.equal(off(button(desk.el, 'approve')), true)
  await desk.set({ undo: { id: 'p1', text: 'Approved Sample post 1', items: [{ id: 'p1', revision: 'r1' }] } })
  await desk.run(() => press(button(desk.el, ':undo')))
  assert.equal(off(button(desk.el, 'approve')), false)
})

each('only the answer of the queue opens a decided item: not new objects, loading or locked', async form => {
  const again = async (desk, times, text) => { await desk.run(() => press($(desk.el, '.ui-item-whole'))); await desk.run(() => key(desk.el, 'a')); assert.deepEqual(desk.seen, Array(times).fill('approve p1@r1'), text) }
  const start = async onRefresh => { const desk = await stage(form, { items: [post(1), post(5)], onRefresh }); await again(desk, 1); return desk }
  const refresh = desk => desk.run(() => press($(desk.el, '[aria-label=Refresh]')))
  // A picture of another item, or of this one, arrives while the queue is read.
  let answer, fail
  const desk = await start(() => new Promise((yes, no) => { answer = yes; fail = no }))
  await refresh(desk)
  await again(desk, 1)
  await desk.set({ items: [post(1), post(5, { picture: { thumb: 'data:,' } })] })
  await again(desk, 1, 'a picture of another item')
  await desk.set({ items: [post(1, { age: '9m' }), post(5)] })
  await again(desk, 1, 'a new object of the same item')
  for (const none of [undefined, [], [post(5)], [post(1, { revision: 'r2' })]]) { await desk.run(() => answer(none)); await again(desk, 1, 'an answer without it'); await refresh(desk) }
  await desk.run(() => fail(new Error('No answer.')))
  await again(desk, 1, 'the queue was not read')
  await refresh(desk)
  await desk.run(() => answer([post(1), post(5)]))
  await again(desk, 2, 'it still waits')
  // An answer to a question from before the second decision says nothing about that one.
  await refresh(desk)
  const early = answer
  await desk.set({ items: [post(1, { problem: 'It was not taken.' }), post(5)] })
  await again(desk, 3)
  await desk.run(() => early([post(1), post(5)]))
  await again(desk, 3, 'asked before it was decided again')
  // Loading or locked, and then the same items, or new objects.
  for (const [on, done] of [[{ loading: true }, { loading: false }], [{ locked: 'Read the queue again.' }, { locked: undefined }]]) for (const items of [undefined, [post(1), post(5)]]) {
    const desk = await start(() => {})
    await desk.set(on); await desk.set(items ? { ...done, items } : done)
    await again(desk, 1, Object.keys(on)[0])
  }
})

each('current: the host hears where the reviewer goes, and its answer counts', async form => {
  const went = [], list = await stage(form, { current: 'p1', onCurrent: id => went.push(id) })
  await list.run(() => press($$(list.el, '.ui-item-whole')[2]))
  assert.deepEqual([went, $(list.el, 'h2').textContent], [['p3'], 'Sample post 3'])
  await list.set({ current: 'p3' })
  assert.deepEqual([went, $(list.el, 'h2').textContent], [['p3'], 'Sample post 3'])
  await list.set({ current: 'd2' })
  assert.equal($(list.el, 'h2').textContent, 'Sample render 2')
  await list.run(() => key(list.el, 'ArrowUp'))
  assert.deepEqual([went.at(-1), $(list.el, 'h2').textContent], ['p1', 'Sample post 1'])
  await list.run(() => key(list.el, 'a'))
  assert.deepEqual(list.seen, ['approve p1@r1'])
  // Cards: a decision that asks for a text, on another card than the current one.
  const cards = await stage(form, { current: 'p3', layout: 'cards', onLayout() {}, onCurrent: id => went.push(id) })
  await cards.run(() => press(button(card(cards.el, 'd2'), 'reject')))
  assert.deepEqual([went.at(-1), !!$(card(cards.el, 'd2'), 'textarea')], ['d2', true])
  await cards.set({ current: 'd2' })
  assert.equal(doc.activeElement === $(card(cards.el, 'd2'), 'textarea'), true)
})

each('current: a host that answers later never makes the desk go back and forth', async form => {
  const five = [1, 3, 5, 7].map(n => post(n)), title = desk => $(desk.el, 'h2').textContent
  // Two quick steps. The answers come one after the other.
  const went = [], desk = await stage(form, { items: five, current: 'p1', onCurrent: id => went.push(id) })
  await desk.run(() => key(desk.el, 'ArrowDown')); await desk.run(() => key(desk.el, 'ArrowDown'))
  assert.deepEqual([went, title(desk)], [['p3', 'p5'], 'Sample post 5'])
  await desk.set({ current: 'p3' })
  assert.deepEqual([went.length, title(desk)], [2, 'Sample post 5'], 'the answer to the first step does not take the reviewer back')
  await desk.run(() => key(desk.el, 'a'))
  assert.deepEqual(desk.seen, ['approve p5@r1'])
  await desk.set({ current: 'p5' })
  assert.deepEqual([went.length, title(desk)], [2, 'Sample post 5'])
  // Now the host goes somewhere by itself: shown, and not said back.
  await desk.set({ current: 'p1' })
  assert.deepEqual([went.length, title(desk)], [2, 'Sample post 1'])
  // Down and up again before any answer: the host is told of both and ends where the reviewer is.
  await desk.run(() => key(desk.el, 'ArrowDown')); await desk.run(() => key(desk.el, 'ArrowUp'))
  assert.deepEqual(went.slice(2), ['p3', 'p1'])
  await desk.set({ current: 'p3' })
  assert.equal(title(desk), 'Sample post 1')
  await desk.set({ current: 'p1' })
  assert.deepEqual([went.length, title(desk)], [4, 'Sample post 1'])
  // A host that answers every call, one after the other, comes to an end.
  const calls = [], open = [], late = await stage(form, { items: five, current: 'p1', onCurrent: id => { calls.push(id); open.push(id) } })
  await late.run(() => key(late.el, 'ArrowDown')); await late.run(() => key(late.el, 'ArrowDown'))
  while (open.length && calls.length < 20) await late.set({ current: open.shift() })
  assert.deepEqual([calls, title(late)], [['p3', 'p5'], 'Sample post 5'])
  // The current one left and the host still names it: what comes before the next one does not take its place.
  const gone = await stage(form, { items: five, current: 'p3', onCurrent() {} })
  await gone.set({ items: [five[0], five[2], five[3]] })
  assert.equal(title(gone), 'Sample post 5')
  await gone.set({ items: [post(9), five[0], five[2], five[3]] })
  assert.equal(title(gone), 'Sample post 5')
})

each('a decision the host locks while its text is open is not sent, and says why', async form => {
  const lock = [render(2, { decisions: [reject({ text: reason, disabled: true, why: 'Taken by someone' }), approve()] }), post(3)]
  for (const items of [lock, [render(2, { decisions: [approve()] }), post(3)]]) {
    const desk = await stage(form, { items: [render(2), post(3)] })
    await desk.run(() => key(desk.el, 'r'))
    await desk.run(() => write($(desk.el, 'textarea'), 'b'))
    assert.equal(off(button(desk.el, ':send')), false)
    await desk.set({ items })
    assert.deepEqual([$(desk.el, 'textarea').value, off(button(desk.el, ':send')), $(desk.el, '.ui-actions-reason').textContent], ['b', true, items === lock ? 'Taken by someone' : ''])
    await desk.run(() => key($(desk.el, 'textarea'), 'Enter', { metaKey: true }))
    await desk.run(() => press(button(desk.el, ':send')))
    assert.deepEqual(desk.seen, [])
  }
  // One of several marked items is locked: the card with the text says so too.
  const cards = await stage(form, { layout: 'cards', onLayout() {} })
  for (const id of ['d2', 'p3']) await cards.run(() => $(card(cards.el, id), '.r-check').click())
  await cards.run(() => press(button(barOf(cards.el), 'reject')))
  await cards.run(() => write($(cards.el, 'textarea'), 'b'))
  const [first, second] = [post(1), render(2)]
  await cards.set({ items: [first, second, post(3)] })
  await cards.set({ items: [first, second, post(3, { decisions: [reject({ disabled: true, why: 'Gone' }), approve()] })] })
  assert.deepEqual([off(button(cards.el, ':send')), $(barOf(cards.el), '.ui-actions-reason').textContent, !!$(cards.el, '.ui-desk-link')], [true, '“Sample post 3”: Gone', false], 'no link while a text is open: it would end the text')
})

each('nothing is decided while Undo runs', async form => {
  let free, undone = 0
  const desk = await stage(form, { undo: { text: 'Approved X' }, onUndo() { undone++; return new Promise(done => { free = done }) } })
  await desk.run(() => key(desk.el, 'z', { metaKey: true }))
  assert.deepEqual([off(button(desk.el, 'approve')), off(button(desk.el, 'reject')), desk.el.getAttribute('aria-busy')], [true, true, 'true'])
  await desk.run(() => key(desk.el, 'a')); await desk.run(() => press(button(desk.el, 'approve'))); await desk.run(() => key(desk.el, ' '))
  await desk.run(() => key(desk.el, 'z', { metaKey: true }))
  assert.deepEqual([desk.seen, undone, $$(desk.el, '.ui-item-check > input:checked').length], [[], 1, 0])
  await desk.run(free)
  await desk.run(() => key(desk.el, 'a'))
  assert.deepEqual(desk.seen, ['approve p1@r1'])
})

each('Undo takes back the decision it names, and tells the host which', async form => {
  const undone = [], desk = await stage(form, { undo: { id: 'x', text: 'Approved X' }, onUndo(undo) { undone.push(undo.id ?? undo.text) } })
  const pressed = button(desk.el, ':undo')
  pressed.focus()
  await desk.set({ undo: { id: 'x', text: 'Approved X' } })
  assert.equal(pressed.isConnected, true, 'the same one in a new object')
  await desk.set({ undo: { id: 'y', text: 'Approved X' } })
  assert.equal(pressed.isConnected, false)
  await desk.run(() => press(pressed))
  assert.deepEqual([undone, doc.activeElement === button(desk.el, ':undo')], [[], true])
  await desk.run(() => press(button(desk.el, ':undo')))
  await desk.set({ undo: { text: 'Approved Z' } })
  await desk.run(() => key(desk.el, 'z', { metaKey: true }))
  assert.deepEqual(undone, ['y', 'Approved Z'])
})

each('Undo opens only the items it names, and never one that was decided after it', async form => {
  const ref = n => ({ id: 'p' + n, revision: 'r1' }), row = (desk, at) => $$(desk.el, '.ui-item-whole')[at]
  const locks = async desk => { const all = []; for (const at of [0, 1]) { await desk.run(() => press(row(desk, at))); all.push(off(button(desk.el, 'approve'))) } return all }
  // The bar still names the first decision when the second one was made. Both items are still in the list.
  for (const [items, open] of [[[ref(1)], [false, true]], [undefined, [true, true]]]) {
    const desk = await stage(form, { items: [post(1), post(3), post(5)], onUndo() {} })
    await desk.run(() => key(desk.el, 'a'))
    await desk.set({ undo: { id: 'u1', text: 'Approved Sample post 1', items } })
    await desk.run(() => press(row(desk, 1)))
    await desk.run(() => key(desk.el, 'a'))
    assert.deepEqual(await locks(desk), [true, true])
    await desk.run(() => press(button(desk.el, ':undo')))
    assert.deepEqual(await locks(desk), open, items ? 'the item it names' : 'without names nothing is guessed')
    await desk.run(() => key(desk.el, 'a'))
    assert.deepEqual(desk.seen, ['approve p1@r1', 'approve p3@r1'], 'the newer one is not decided twice')
    await desk.run(() => press(row(desk, 0))); await desk.run(() => key(desk.el, 'a'))
    assert.equal(desk.seen.length, items ? 3 : 2)
  }
  // A bar that stood there before the item was decided cannot take that decision back.
  const old = await stage(form, { items: [post(1), post(3)], undo: { id: 'u0', text: 'Earlier', items: [ref(1)] }, onUndo() {} })
  await old.run(() => key(old.el, 'a'))
  await old.run(() => press(button(old.el, ':undo')))
  assert.deepEqual(await locks(old), [true, false])
  // A failed Undo opens nothing.
  const bad = await stage(form, { items: [post(1), post(3)], onUndo: () => Promise.reject('Too late.') })
  await bad.run(() => key(bad.el, 'a'))
  await bad.set({ undo: { id: 'u1', text: 'Approved', items: [ref(1)] } })
  await bad.run(() => press(button(bad.el, ':undo')))
  assert.deepEqual(await locks(bad), [true, false])
})

each('a marked item that loses its decisions loses its mark', async form => {
  const desk = await stage(form)
  for (const at of [0, 1]) await desk.run(() => $$(desk.el, '.ui-item-check > input')[at].click())
  await desk.set({ items: [post(1), render(2, { decisions: undefined }), post(3)] })
  assert.match($(desk.el, '.ui-desk-marks').textContent, /1 marked/)
  await desk.run(() => press($$(desk.el, '.ui-item-whole')[0]))
  await desk.run(() => key(desk.el, 'a'))
  assert.deepEqual(desk.seen, ['approve p1@r1'])
})

each('Escape that ends the word of an input method leaves the text open', async form => {
  const desk = await stage(form, { items: [render(2)] })
  await desk.run(() => key(desk.el, 'r'))
  await desk.run(() => write($(desk.el, 'textarea'), 'bni'))
  await desk.run(() => key($(desk.el, 'textarea'), 'Escape', { isComposing: true }))
  // WebKit sends the key after the end of the composition, with the code 229.
  await desk.run(() => key($(desk.el, 'textarea'), 'Escape', { keyCode: 229 }))
  assert.equal($(desk.el, 'textarea')?.value, 'bni')
  await desk.run(() => key($(desk.el, 'textarea'), 'Escape'))
  assert.equal(!!$(desk.el, 'textarea'), false)
})

each('pictures are asked for by an observer, also after StrictMode attached the desk twice', async form => {
  const watches = new Set
  w.IntersectionObserver = class { constructor(tell) { this.tell = tell; this.nodes = new Set; watches.add(this) } observe(node) { this.nodes.add(node) } unobserve(node) { this.nodes.delete(node) } disconnect() { this.nodes.clear() } }
  try {
    const asked = [], look = desk => desk.run(() => { for (const watch of watches) if (watch.nodes.size) watch.tell([...watch.nodes].map(target => ({ target, isIntersecting: true }))) })
    const desk = await stage(form, { items: [post(1, { picture: {} }), post(3, { picture: {} })], onPicture: (item, event) => asked.push(event + ' ' + item.id + '@' + item.revision) })
    await look(desk)
    assert.deepEqual(asked.splice(0).sort(), ['full p1@r1', 'thumb p1@r1', 'thumb p3@r1'])
    // Another revision has no picture yet either.
    await desk.set({ items: [post(1, { revision: 'r2', picture: {} }), post(3, { picture: {} })] })
    await look(desk)
    assert.deepEqual(asked.sort(), ['full p1@r2', 'thumb p1@r2'])
  } finally { delete w.IntersectionObserver }
})

each('a second Return after a decision decides nothing', async form => {
  // Return presses what has the focus, as a browser does.
  const enter = desk => desk.run(() => { const node = doc.activeElement; if (key(node, 'Enter').defaultPrevented || node.localName !== 'button') return; node.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })) })
  for (const layout of ['list', 'cards']) for (const later of [false, true]) {
    let take
    const desk = await stage(form, { layout, onLayout() {}, decide() { take = () => desk.set({ items: [render(2), post(3)] }); if (!later) return take() } })
    await desk.run(() => button(desk.el, 'approve').focus())
    await enter(desk); await enter(desk)
    if (later) await take()
    await enter(desk); await enter(desk)
    assert.deepEqual([desk.seen, !!$(desk.el, 'textarea')], [['approve p1@r1'], false], layout)
    await desk.run(() => key(doc.activeElement, 'a'))
    assert.deepEqual(desk.seen, ['approve p1@r1', 'approve d2@r1'], 'the letter goes on')
  }
  // Marked items were decided and the item that is shown is another one: its button does not take the focus either.
  const many = await stage(form)
  for (const at of [0, 1]) await many.run(() => $$(many.el, '.ui-item-check > input')[at].click())
  await many.run(() => press($$(many.el, '.ui-item-whole')[2]))
  await many.run(() => button(many.el, 'approve').focus())
  await enter(many); await enter(many)
  assert.deepEqual(many.seen, ['approve p1@r1,d2@r1'])
})

each('the focus stays on its control when the host changes the order', async form => {
  for (const layout of ['list', 'cards']) {
    const desk = await stage(form, { layout, onLayout() {} }), find = () => layout === 'list' ? $(desk.el, '.ui-item-whole[aria-current]') : button(card(desk.el, 'p1'), 'approve')
    await desk.run(() => find().focus())
    await desk.set({ items: [post(3), render(2), post(1)] })
    assert.equal(doc.activeElement === find(), true, layout)
    await desk.run(() => key(doc.activeElement, 'a'))
    assert.deepEqual(desk.seen, ['approve p1@r1'])
  }
})

each('a locked button reads the reason of its own item, after items left and came', async form => {
  const wait = n => post(n, { decisions: [approve({ disabled: true, why: 'Why ' + n })] }), desk = await stage(form, { layout: 'cards', onLayout() {}, items: [1, 3, 5].map(wait) })
  await desk.set({ items: [3, 5, 7].map(wait) })
  assert.deepEqual($$(desk.el, '.ui-desk-card').map(node => doc.getElementById(button(node, 'approve').getAttribute('aria-describedby')).textContent), ['Why 3', 'Why 5', 'Why 7'])
})

each('the letter that opens a text is not written into it while it is held', async form => {
  const desk = await stage(form, { items: [render(2)] })
  await desk.run(() => key(desk.el, 'r'))
  const area = $(desk.el, 'textarea')
  assert.equal(key(area, 'r', { repeat: true }).defaultPrevented, true)
  assert.equal(key(area, 'x', { repeat: true }).defaultPrevented, false)
  key(area, 'r')
  assert.equal(key(area, 'r', { repeat: true }).defaultPrevented, false, 'pressed again it is a letter')
})

each('the text and the name of a button say what it acts on', async form => {
  const cards = await stage(form, { layout: 'cards', onLayout() {} })
  assert.deepEqual(bars(cards.el), ['Sample post 1 | Approve: Sample post 1', 'Sample render 2 | Publish: Sample render 2', 'Sample post 3 | Approve: Sample post 3'])
  await cards.run(() => $(card(cards.el, 'p1'), '.r-check').click())
  assert.deepEqual([bars(cards.el)[0], bars(cards.el).at(-1)], ['Sample post 1 | Approve: Sample post 1', '1 marked | Approve · 1 marked'])
  await cards.run(() => $(card(cards.el, 'p3'), '.r-check').click())
  assert.deepEqual(bars(cards.el), ['Sample post 1 | Approve: Sample post 1', 'Sample render 2 | Publish: Sample render 2', 'Sample post 3 | Approve: Sample post 3', '2 marked | Approve · 2 marked'])
  await cards.run(() => press(button(card(cards.el, 'p3'), 'approve')))
  assert.deepEqual(cards.seen, [], 'the button of a marked card rests')
  await cards.run(() => press(button(barOf(cards.el), 'approve')))
  assert.deepEqual(cards.seen, ['approve p1@r1,p3@r1'])
  // List: the marked item is not the one that is shown.
  const list = await stage(form)
  await list.run(() => $(list.el, '.ui-item-check > input').click())
  await list.run(() => press($$(list.el, '.ui-item-whole')[1]))
  assert.deepEqual([$(list.el, '.ui-desk-detail').getAttribute('aria-label'), bars(list.el), bars(list.el, 'reject')], ['Sample render 2', ['1 marked | Approve · 1 marked'], ['1 marked | Reject · 1 marked']])
  // A reason for several: the button that sends it says so as well.
  await list.run(() => $$(list.el, '.ui-item-check > input')[1].click())
  await list.run(() => press(button(list.el, 'reject')))
  assert.deepEqual(bars(list.el, ':send'), ['2 marked | Reject · 2 marked'])
  await list.run(() => write($(list.el, 'textarea'), 'b'))
  await list.run(() => press(button(list.el, ':send')))
  assert.deepEqual(list.seen, ['reject p1@r1,d2@r1 b'])
})

test('the line over the cards has every word of a letter', { skip }, () => {
  const el = desk({ layout: 'cards', onLayout() {}, items: [render(1), post(2)] })
  assert.match($(el, '.ui-desk-head').textContent, /R[^]*Reject[^]*A[^]*Publish \/ Approve/)
})

// ---- What a store can answer
const state = (el, id) => { const node = card(el, id); return [$(node, '.ui-desk-problem')?.textContent ?? null, ...$$(node, '.ui-desk-actions .ui-action').map(off)] }
const DONE = /Already decided|approved|published|rejected/i

each('store, nothing changed: the post stays with the sentence as an alert, nothing says it was done, and it can be decided again', async form => {
  for (const said of ['The site did not take it.', new Error('The site did not take it.')]) for (const layout of ['list', 'cards']) {
    let bad = true
    const desk = await stage(form, { layout, onLayout() {}, decide: () => bad ? Promise.reject(said) : undefined }), where = () => layout === 'list' ? $(desk.el, '.ui-desk-detail') : card(desk.el, 'p1')
    await desk.run(() => press(button(where(), 'approve')))
    const alert = $(where(), '.ui-desk-problem')
    assert.deepEqual([alert.getAttribute('role'), alert.textContent, $$(desk.el, '[role=alert]').length], ['alert', 'The site did not take it.', 1])
    assert.doesNotMatch(desk.el.textContent, DONE)
    assert.deepEqual([off(button(where(), 'approve')), off(button(where(), 'reject')), desk.el.hasAttribute('aria-busy')], [false, false, false])
    // The same items in new objects: the sentence is still about them.
    await desk.set({ items: [post(1), render(2), post(3)] })
    assert.equal($(where(), '.ui-desk-problem').textContent, 'The site did not take it.')
    bad = false
    await desk.run(() => press(button(where(), 'approve')))
    assert.deepEqual([desk.seen, !!$(where(), '.ui-desk-problem')], [['approve p1@r1', 'approve p1@r1'], false])
  }
})

each('store, one of three changed: the other two stay, each with its sentence, open again', async form => {
  const left = () => [render(2, { problem: 'Its picture is missing.' }), post(3, { problem: 'Someone else holds it.' })]
  // The host passes what is left before its promise is fulfilled, or after it.
  for (const late of [false, true]) {
    let free
    const desk = await stage(form, { layout: 'cards', onLayout() {}, decide: () => new Promise(done => { free = done }) })
    const again = async () => {
      if (!late) await desk.set({ items: left() })
      await desk.run(free)
      if (late) await desk.set({ items: left() })
    }
    await desk.run(() => $(desk.el, '.ui-desk-all input').click())
    await desk.run(() => press(button(barOf(desk.el), 'approve')))
    await again()
    const open = [['d2', 'Its picture is missing.'], ['p3', 'Someone else holds it.']]
    for (const [id, text] of open) assert.deepEqual(state(desk.el, id), [text, false, false], id)
    assert.deepEqual([!!card(desk.el, 'p1'), $$(desk.el, '.r-check:checked').length], [false, 0])
    assert.doesNotMatch(desk.el.textContent, DONE)
    // Decided again with the same answer: the host took the old sentence away when it started, so this one is new.
    await desk.run(() => press(button(card(desk.el, 'p3'), 'approve')))
    await desk.set({ items: [left()[0], post(3)] })
    await again()
    assert.deepEqual([desk.seen, state(desk.el, 'p3')], [['approve p1@r1,d2@r1,p3@r1', 'approve p3@r1'], ['Someone else holds it.', false, false]])
    // An older answer that still has the old sentence opens nothing.
    await desk.run(() => press(button(card(desk.el, 'p3'), 'approve')))
    await desk.run(free)
    await desk.set({ items: left() })
    assert.deepEqual(state(desk.el, 'p3').slice(1), [true, true])
  }
})

each('store, the result is not known: nothing is possible until locked goes away, and a new revision has lost the message', async form => {
  for (const layout of ['list', 'cards']) {
    let fail, undone = 0
    const desk = await stage(form, { layout, onLayout() {}, items: [post(1), post(3)], undo: { text: 'Earlier decision.' }, onUndo() { undone++ }, decide: () => new Promise((_, no) => { fail = no }) })
    const where = id => layout === 'list' ? $(desk.el, '.ui-desk-detail') : card(desk.el, id), boxes = () => $$(desk.el, layout === 'list' ? '.ui-item-check > input' : '.ui-desk-card .r-check')
    await desk.run(() => press(button(where('p1'), 'approve')))
    await desk.set({ locked: 'Read the queue again.' })
    await desk.run(() => fail(new Error('No answer.')))
    assert.deepEqual([$(where('p1'), '.ui-desk-problem').textContent, $(where('p1'), '.ui-actions-reason').textContent, !!$(desk.el, '.ui-desk-undo')], ['No answer.', 'Read the queue again.', false])
    assert.equal($$(desk.el, '.ui-desk-actions .ui-action').every(off), true)
    for (const id of ['approve', 'reject']) await desk.run(() => press(button(where('p1'), id)))
    for (const name of ['a', 'r', ' ']) await desk.run(() => key(desk.el, name))
    await desk.run(() => key(desk.el, 'z', { metaKey: true }))
    for (const box of boxes()) await desk.run(() => box.click())
    assert.deepEqual([desk.seen, undone, boxes().map(box => box.checked)], [['approve p1@r1'], 0, [false, false]])
    if (layout === 'cards') assert.deepEqual([boxes().map(box => box.getAttribute('aria-disabled')), !!$(desk.el, '.ui-desk-all')], [['true', 'true'], true])
    if (layout === 'cards') assert.equal(off($(desk.el, '.ui-desk-all input')), true, 'the line stays, so no card moves')
    // The queue was read: the post has another revision.
    await desk.set({ items: [post(1, { revision: 'r2' }), post(3)] })
    assert.equal(!!$(where('p1'), '.ui-desk-problem'), false)
    await desk.set({ locked: undefined })
    assert.deepEqual([!!$(where('p1'), '.ui-desk-problem'), off(button(where('p1'), 'approve'))], [false, false])
    await desk.run(() => press(button(where('p1'), 'approve')))
    assert.deepEqual(desk.seen, ['approve p1@r1', 'approve p1@r2'])
  }
  // The same revision keeps the message and can be decided when the lock is gone.
  let fail
  const same = await stage(form, { decide: () => new Promise((_, no) => { fail = no }) })
  await same.run(() => press(button(same.el, 'approve')))
  await same.set({ locked: 'Read the queue again.' })
  await same.run(() => fail('No answer.'))
  await same.set({ locked: undefined })
  assert.deepEqual([$(same.el, '.ui-desk-problem').textContent, off(button(same.el, 'approve'))], ['No answer.', false])
  // The host has a better sentence later: that one stands there.
  await same.set({ items: [post(1, { problem: 'It was taken back.' }), render(2), post(3)] })
  assert.equal($(same.el, '.ui-desk-problem').textContent, 'It was taken back.')
})

each('a post that is held or was removed never looks or acts as published', async form => {
  const held = more => post(1, { badge: 'Held', tone: 'warning', why: 'A person has to look at it.', decisions: undefined, ...more })
  for (const layout of ['list', 'cards']) {
    const desk = await stage(form, { layout, onLayout() {}, items: [held(), render(2), post(3)] }), where = () => layout === 'list' ? $(desk.el, '.ui-desk-detail') : card(desk.el, 'p1')
    assert.match(where().textContent, /Held[^]*Why it is here: A person has to look at it\./)
    assert.doesNotMatch(where().textContent, /publish|approve|Already decided/i)
    assert.deepEqual([$$(where(), '.ui-action').length, $$(where(), '[data-tone=success], [data-tone=done]').length], [0, 0])
    for (const name of ['a', 'r', ' ']) await desk.run(() => key(desk.el, name))
    assert.deepEqual([desk.seen, !!$(desk.el, '.ui-desk-marks')], [[], false])
    // Select all leaves it out.
    if (layout === 'cards') {
      await desk.run(() => $(desk.el, '.ui-desk-all input').click())
      await desk.run(() => press(button(barOf(desk.el), 'approve')))
      assert.deepEqual(desk.seen, ['approve d2@r1,p3@r1'])
    }
  }
  // Held or removed while a decision about it is on its way: what comes back is what the host says, not the decision.
  for (const next of [[held({ revision: 'r2' }), post(3)], [held(), post(3)], [post(3)]]) {
    let free
    const desk = await stage(form, { items: [post(1), post(3)], decide: () => new Promise(done => { free = done }) })
    await desk.run(() => press(button(desk.el, 'approve')))
    await desk.set({ items: next })
    await desk.run(free)
    assert.doesNotMatch(desk.el.textContent, /Already decided|approved|published/i)
    await desk.run(() => key(desk.el, 'a'))
    assert.deepEqual(desk.seen, next.length === 1 ? ['approve p1@r1', 'approve p3@r1'] : ['approve p1@r1'])
  }
})

each('each decision has the confirmation of the present pages', async form => {
  const text = { label: 'Text to approve', value: 'Text of sample post 1', required: true, submit: 'Save and approve' }
  const report = { id: 'x', revision: 'r1', title: 'Sample report', filter: 'report', badge: 'Report', decisions: [reject({ label: 'Unlist' }), approve({ label: 'Dismiss report' })] }
  const wait = 'You can publish it once its picture is shown.'
  // [items, decision, what one press sends, the button that sends it after the text]
  for (const [item, id, sent, submit] of [
    [post(1), 'approve', 'approve p1@r1'], [post(1), 'reject', 'reject p1@r1'],
    [report, 'approve', 'approve x@r1'], [report, 'reject', 'reject x@r1'],
    [render(2), 'approve', 'approve d2@r1'], [render(2), 'reject', undefined, 'Reject'],
    [post(1, { decisions: [{ id: 'edit', label: 'Edit and approve', single: true, text }] }), 'edit', undefined, 'Save and approve'],
    [render(2, { decisions: [approve({ label: 'Publish', disabled: true, why: wait })] }), 'approve'],
  ]) for (const layout of ['list', 'cards']) {
    const desk = await stage(form, { layout, onLayout() {}, items: [item] })
    await desk.run(() => press(button(desk.el, id)))
    assert.deepEqual([desk.seen, !!$(desk.el, 'textarea')], [sent ? [sent] : [], !!submit], item.title + ' ' + id)
    if (submit) {
      const send = () => button(desk.el, ':send')
      assert.equal(words(send()), submit)
      await desk.run(() => write($(desk.el, 'textarea'), ' '))
      await desk.run(() => press(send()))
      assert.deepEqual(desk.seen, [], 'a blank text is not sent')
      await desk.run(() => write($(desk.el, 'textarea'), 'b'))
      await desk.run(() => press(send()))
      assert.deepEqual(desk.seen, [id + ' ' + item.id + '@r1 b'])
    }
  }
  // Studio takes no second decision while one can be taken back: the host locks each decision, and Undo still works.
  let undone = 0
  const lock = { disabled: true, why: 'Take back the last decision or wait until it is sent.' }
  const desk = await stage(form, { items: [post(3, { decisions: [reject(lock), approve(lock)] })], undo: { text: 'Approved “Sample post 1”.' }, onUndo() { undone++ } })
  await desk.run(() => key(desk.el, 'a')); await desk.run(() => press(button(desk.el, 'reject')))
  assert.deepEqual([desk.seen, $(desk.el, '.ui-actions-reason').textContent, off(button(desk.el, ':undo'))], [[], lock.why, false])
  await desk.run(() => press(button(desk.el, ':undo')))
  assert.equal(undone, 1)
})

each('cards: a new revision with the same picture asks the picture again whether it is shown', async form => {
  const see = eyes()
  const seen = [], picture = { src: 'data:image/png;base64,AAAA' }, desk = await stage(form, { layout: 'cards', onLayout() {}, items: [render(2, { picture })], onPicture: (item, event) => seen.push(event + ' ' + item.revision) })
  const img = () => $(desk.el, '.ui-desk-media img'), old = img()
  await desk.set({ items: [render(2, { revision: 'r2', picture })] })
  assert.equal(img() === old, false, 'a kept element does not load again, and Publish would stay locked')
  await desk.run(() => { img().dispatchEvent(new w.Event('load')); see.tell() })
  see.end()
  assert.deepEqual(seen, ['shown r2'])
})

each('the most characters: no emoji and no joined character is cut in half', async form => {
  const desk = await stage(form, { items: [render(2, { decisions: [reject({ text: { ...reason, maxLength: 10 } })] })] }), text = () => $(desk.el, 'textarea').value
  await desk.run(() => key(desk.el, 'r'))
  const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}', { Segmenter } = Intl
  try {
    for (const [written, whole, plain] of [
      ['123456789\u{1F600}', '123456789'], ['12345678\u{1F600}', '12345678\u{1F600}'], ['12345678901', '1234567890'],
      ['12345' + family, '12345', '12345\u{1F468}\u200D\u{1F469}'], ['123456789e\u0301', '123456789', '123456789e'],
    ]) for (const known of [true, false]) {
      Intl.Segmenter = known ? Segmenter : undefined
      await desk.run(() => write($(desk.el, 'textarea'), written))
      assert.equal(text(), known ? whole : plain ?? whole, JSON.stringify(written) + ' ' + known)
    }
  } finally { Intl.Segmenter = Segmenter }
})

each('a question before a decision: cancelled leaves everything as it was, no time runs, and only true sends', async form => {
  for (const layout of ['list', 'cards']) {
    let answer, asks = []
    const base = { layout, onLayout() {}, answerSeconds: 1, items: [render(1), render(2), post(3)], onAsk: verdict => (asks.push(verdict), new Promise((ok, no) => { answer = { ok, no } })) }
    const desk = await stage(form, base), text = () => $(desk.el, 'textarea'), alerts = () => $$(desk.el, '.ui-desk-problem, .ui-desk-late').map(node => node.textContent)
    const scope = () => layout === 'cards' ? barOf(desk.el) ?? card(desk.el, 'd1') : desk.el, look = () => desk.el.outerHTML.replace(/ data-current=""/g, '')
    // One item, by a press. The question is open for longer than an answer may take.
    const approveIt = button(scope(), 'approve'); approveIt.focus()
    const before = look()
    await desk.run(() => press(approveIt))
    assert.deepEqual([desk.seen, asks.length, look() === before], [[], 1, true], 'nothing is shown while the host asks')
    await desk.run(() => new Promise(done => setTimeout(done, 1100)))
    // Nothing else is decided, marked or closed meanwhile.
    await desk.run(() => press(button(scope(), 'reject'))); await desk.run(() => $$(desk.el, '.ui-desk-card .r-check, .ui-item-check > input')[2].click())
    assert.deepEqual([asks.length, !!text(), alerts(), $$(desk.el, ':checked').filter(node => node.type === 'checkbox').length], [1, false, [], 0])
    // The dialog of the host had the focus and left it on the page.
    doc.activeElement.blur()
    await desk.run(() => answer.ok(false))
    assert.deepEqual([desk.seen, look() === before, doc.activeElement === approveIt, off(approveIt)], [[], true, true, false])
    // By a letter from the row or the card: the focus is there again.
    const home = $(desk.el, layout === 'cards' ? '.ui-desk-card[data-current]' : '.ui-item-whole[aria-current]'); home.focus()
    await desk.run(() => key(home, 'a'))
    home.blur(); await desk.run(() => answer.ok(undefined))
    assert.deepEqual([desk.seen, asks.length, doc.activeElement === home], [[], 2, true])
    // Marks and a written text stay.
    for (const box of $$(desk.el, '.ui-desk-card .r-check, .ui-item-check > input').slice(0, 2)) await desk.run(() => box.click())
    await desk.run(() => press(button(scope(), 'reject')))
    await desk.run(() => write(text(), 'Too dark'))
    await desk.run(() => press(button(scope(), ':send')))
    assert.deepEqual([asks.at(-1).text, asks.at(-1).items.length, text().readOnly], ['Too dark', 2, true])
    await desk.run(() => key(text(), 'Escape'))
    await desk.run(() => answer.ok(false))
    assert.deepEqual([desk.seen, text().value, text().readOnly, alerts(), $$(desk.el, '.ui-desk-card .r-check:checked, .ui-item-check > input:checked').length], [[], 'Too dark', false, [], 2])
    // Yes sends the same verdict once.
    await desk.run(() => press(button(scope(), ':send')))
    await desk.run(() => answer.ok(true))
    assert.deepEqual(desk.seen, ['reject d1@r1,d2@r1 Too dark'])
    // Yes to what has changed under the question sends nothing and says so; a question that failed too.
    for (const [change, reply, says] of [
      [{ items: [render(1, { revision: 'r2' }), post(3)] }, () => answer.ok(true), 'Decision was not confirmed.'],
      [{ items: [render(1, { decisions: [approve({ label: 'Publish', disabled: true })] }), post(3)] }, () => answer.ok(true), 'Decision was not confirmed.'],
      [{}, () => answer.no(new Error('No window')), 'No window'],
    ]) {
      const other = await stage(form, { ...base, items: [render(1), post(3)] })
      await other.run(() => press(button(layout === 'cards' ? card(other.el, 'd1') : other.el, 'approve')))
      await other.set(change)
      await other.run(reply)
      assert.deepEqual([other.seen, $$(other.el, '.ui-desk-problem').map(node => node.textContent)], [[], [says]])
    }
  }
  // An answer at once is no question, and nothing but true is a yes.
  for (const [answer, sent] of [[true, ['approve p1@r1']], [false, []], ['yes', []], [undefined, []]]) {
    const desk = await stage(form, { onAsk: () => answer })
    await desk.run(() => key(desk.el, 'a'))
    assert.deepEqual([desk.seen, $$(desk.el, '.ui-desk-problem').length], [sent, 0])
  }
})

each('shown: only what was loaded and then in view; the verdict names what was not seen', async form => {
  const see = eyes(), said = [], sent = [], pic = n => ({ picture: { src: 'data:image/png;base64,' + n } })
  try {
    for (const layout of ['cards', 'list']) {
      said.length = sent.length = 0
      const items = [render(1, pic('AAAA')), render(2, pic('BBBB')), post(3)]
      const desk = await stage(form, { layout, onLayout() {}, items, onPicture: (item, event) => said.push(event + ' ' + item.id), decide: verdict => { sent.push(verdict.unseen?.map(item => item.id + '@' + item.revision)); return { changed: 0 } } })
      const img = id => $(layout === 'cards' ? card(desk.el, id) : desk.el, '.ui-desk-media img'), load = id => desk.run(() => img(id).dispatchEvent(new w.Event('load')))
      const approveIt = () => desk.run(() => press(button(layout === 'cards' ? card(desk.el, 'd1') : desk.el, 'approve')))
      assert.deepEqual(see.of('sight').at(-1).options.rootMargin, undefined, 'one observer without a margin')
      // Loaded, as the browser does it ahead of the visible part: nothing is said.
      await load('d1')
      assert.deepEqual([said, see.nodes().length], [[], 1])
      await approveIt()
      assert.deepEqual(sent.splice(0), [['d1@r1']])
      // Too little of it, a page in the background, and a desk that is hidden.
      const tall = $(desk.el, layout === 'cards' ? '.ui-desk-items' : '.ui-desk-scroll'); Object.defineProperty(tall, 'clientHeight', { configurable: true, value: 100 })
      await desk.run(() => see.tell(undefined, { isIntersecting: false, intersectionRatio: 0, intersectionRect: { height: 0 } }))
      await desk.run(() => see.tell(undefined, { intersectionRatio: .4, intersectionRect: { height: 80 } }))
      await desk.run(() => see.tell(undefined, { intersectionRatio: .2, intersectionRect: { height: 100 } }))
      await desk.run(() => see.tell(undefined, { intersectionRatio: 1, intersectionRect: { height: 0 } }))
      Object.defineProperty(doc, 'visibilityState', { configurable: true, value: 'hidden' })
      await desk.run(() => see.tell())
      delete doc.visibilityState
      root().style.visibility = 'hidden'
      await desk.run(() => see.tell())
      root().style.visibility = ''
      assert.deepEqual([said, see.nodes().length], [[], 1])
      // The page comes to the front: the picture is looked at again. A quarter that fills the room is enough.
      Object.defineProperty(img('d1'), 'complete', { configurable: true, value: true })
      const asked = see.of('sight').at(-1), again = []; asked.observe = node => { again.push(node); asked.nodes.add(node) }
      await desk.run(() => doc.dispatchEvent(new w.Event('visibilitychange')))
      assert.deepEqual(again, [img('d1')])
      await desk.run(() => see.tell(undefined, { intersectionRatio: .3, intersectionRect: { height: 95 } }))
      assert.deepEqual([said, see.nodes().length], [['shown d1'], 0])
      await approveIt()
      assert.deepEqual(sent.splice(0), [undefined])
      // Another address in the same revision has to be seen again, and not before it has loaded.
      const old = img('d1')
      await load('d1')
      await desk.set({ items: [render(1, pic('CCCC')), ...items.slice(1)] })
      await desk.run(() => see.tell())
      assert.deepEqual([said, img('d1') === old], [['shown d1'], true])
      await approveIt()
      assert.deepEqual(sent.splice(0), [['d1@r1']])
      await load('d1'); await desk.run(() => see.tell())
      assert.deepEqual(said, ['shown d1', 'shown d1'])
      // Several: the ones that were not seen are named, one without a picture never.
      for (const box of $$(desk.el, '.ui-desk-card .r-check, .ui-item-check > input')) await desk.run(() => box.click())
      await desk.run(() => press(button(layout === 'cards' ? barOf(desk.el) : desk.el, 'approve')))
      assert.deepEqual(sent, [['d2@r1']])
    }
  } finally { see.end(); delete doc.visibilityState; root().style.visibility = '' }
  // Without an observer nothing is claimed.
  said.length = sent.length = 0
  const desk = await stage(form, { items: [render(1, pic('AAAA'))], onPicture: (item, event) => said.push(event), decide: verdict => { sent.push(verdict.unseen?.length) } })
  await desk.run(() => $(desk.el, '.ui-desk-media img').dispatchEvent(new w.Event('load')))
  await desk.run(() => press(button(desk.el, 'approve')))
  assert.deepEqual([said, sent], [[], [1]])
})

test('the styles of the rows, the keys and the marks are those of the present pages', () => {
  const css = readFileSync(new URL('./ui/lib/review.css', import.meta.url), 'utf8')
  assert.match(css, /ui-desk-list\[data-kind\]\[data-size\] \{ --ui-item-row: 60px; --ui-item-pad: 10px;/)
  assert.doesNotMatch(css, /--ui-item-indent: 22px/, 'no empty column before the picture')
  assert.equal(css.match(/ui-item-row[^{]*\{ background: color-mix\(in srgb, var\(--ui-accent\) 22%, transparent\) \}/g)?.length, 1, 'the current row')
  const narrow = css.slice(css.indexOf('(max-width: 920px)'), css.indexOf('(max-width: 690px)'))
  assert.match(narrow, /\.ui-desk \.ui-action > \.rd-key \{ display: none \}/, 'also the one of Undo')
  assert.doesNotMatch(narrow, /ui-desk-head \.ui-desk-keys/, 'the line of keys over the cards stays')
  assert.match(css.slice(css.indexOf('(max-width: 690px)')), /\.ui-desk-head \.ui-desk-keys \{ display: none \}/, 'no key hints in a small window')
  assert.doesNotMatch(css, /1240px/)
})

const styles = () => readFileSync(new URL('./ui/lib/review.css', import.meta.url), 'utf8')
test('rows: only the box marks, its target is 24 by 24 at the corner, and the picture belongs to the row', { skip }, async () => {
  const el = desk({ items: [post(1, { picture: { thumb: 'data:,' } }), post(2, { picture: { thumb: 'data:,' } })] }), box = at => $$(el, '.ui-item-check > input')[at]
  // The picture takes no press of its own: what lies under it is the button of the row.
  assert.equal($$(el, '.ui-item-lead > img')[1].closest('label, button, a'), null)
  press($$(el, '.ui-item-whole')[1]); await tick()
  assert.deepEqual([$(el, 'h2').textContent, box(1).checked], ['Sample post 2', false])
  press($$(el, '.ui-item-check')[0]); await tick()
  assert.equal(box(0).checked, true)
  const css = styles()
  assert.match(css, /\.ui-item-check:not\(\.z\) \{[^}]*inset-block: 4px auto; inset-inline: 4px auto;[^}]*inline-size: 24px; block-size: 24px;/)
  assert.match(css, /\.ui-desk-box \{[^}]*inline-size: 24px; block-size: 24px;/)
  assert.doesNotMatch(css, /ui-item-lead \{ visibility: hidden/, 'the picture stays under the box')
  // A locked box says so, in the list as on a card.
  for (const layout of ['list', 'cards']) {
    const shut = desk({ layout, onLayout() {}, locked: 'Wait' })
    assert.deepEqual($$(shut, '.ui-item-check > input, .ui-desk-box > .r-check').map(off), [true, true, true], layout)
  }
})

each('a marked row says so by an attribute, and no rule of the desk looks for a marked box from its row', async form => {
  const desk = await stage(form), marked = () => $$(desk.el, '.ui-item-row').map(row => row.hasAttribute('data-selected')), boxes = () => $$(desk.el, '.ui-item-check > input')
  await desk.run(() => boxes()[1].click())
  assert.deepEqual([marked(), boxes().map(box => box.checked)], [[false, true, false], [false, true, false]])
  await desk.run(() => boxes()[1].click())
  assert.deepEqual(marked(), [false, false, false])
  assert.doesNotMatch(styles(), /\.ui-item-row[^\s{]*:has\(/)
})

each('a marked row keeps its picture, and its box stands on the corner of it', async form => {
  const desk = await stage(form, { items: [post(1, { picture: { thumb: 'data:,' } }), post(3)] }), leads = () => $$(desk.el, '.ui-item-lead').map(node => node.innerHTML), plain = leads()
  for (const at of [0, 1]) await desk.run(() => $$(desk.el, '.ui-item-check > input')[at].click())
  assert.deepEqual([leads(), $(desk.el, '.ui-item-lead > img').getAttribute('src'), $$(desk.el, '.ui-item-check > input').map(node => node.checked)], [plain, 'data:,', [true, true]])
  assert.match(styles(), /\.ui-item-check:has\(> input:is\(:focus-visible, :checked\)\):not\(\.z\) \{ opacity: 1 \}/)
})

each('the place of the Undo bar is there before it and after it, so no button moves', async form => {
  for (const layout of ['list', 'cards']) {
    const desk = await stage(form, { layout, onLayout() {}, onUndo: () => Promise.reject('A long sentence of the host that says why it could not be taken back.') }), tray = $(desk.el, '.ui-desk-tray')
    const shape = () => [$(desk.el, '.ui-desk-tray') === tray, desk.el.lastElementChild === tray || desk.el.lastElementChild.previousElementSibling === tray, $$(tray, '.ui-desk-undo').length]
    assert.deepEqual(shape(), [true, true, 0])
    await desk.set({ undo: { id: 'u', text: 'Approved “Sample post 0”.' } })
    assert.deepEqual(shape(), [true, true, 1])
    await desk.run(() => press(button(desk.el, ':undo')))
    assert.deepEqual([shape(), !!$(tray, '.ui-desk-undo-text [role=alert]')], [[true, true, 1], true], 'the message of a failed Undo has the same place')
    await desk.set({ locked: 'Wait' })
    assert.deepEqual(shape(), [true, true, 0])
    await desk.set({ locked: undefined, undo: null })
    assert.deepEqual(shape(), [true, true, 0])
  }
  // Without Undo there is no empty place. Its height is one number, whatever the bar says.
  assert.equal($((await stage(form)).el, '.ui-desk-tray'), null)
  assert.match(styles(), /\.ui-desk-tray \{[^}]*flex: none;[^}]*block-size: 60px;[^}]*overflow: hidden/)
  assert.match(styles(), /\.ui-desk-undo-text \{[^}]*max-block-size: 40px; overflow: auto/)
})

each('marked items: what is marked, what a press publishes, and the button says it too', async form => {
  const low = post(5, { filter: 'low', badge: 'Low score' }), out = n => render(n, { decisions: [reject(), approve({ label: 'Publish', publishes: true })] }), kinds = [...filters, { id: 'low', label: 'Low score', counted: n => n + (n === 1 ? ' low score' : ' low scores') }]
  const all = async (items, more) => {
    const desk = await stage(form, { items, filters: kinds, ...more })
    for (const box of $$(desk.el, '.ui-item-check > input')) await desk.run(() => box.click())
    return [$(desk.el, '.ui-desk-sum')?.textContent ?? '', words(button(desk.el, 'approve'))]
  }
  assert.deepEqual(await all([low, out(2), post(3)]), ['1 low score, 1 render, 1 post. Approve publishes the render at once.', 'Approve and publish · 3 marked'], 'the word for all does not hide that one is published')
  assert.deepEqual(await all([low, { ...low, id: 'p7' }, out(2), out(4)]), ['2 low scores, 2 renders. Approve publishes the 2 renders at once.', 'Approve and publish · 4 marked'])
  // Nothing is said about publishing that the host did not say.
  assert.deepEqual(await all([render(2), post(3)]), ['1 render, 1 post.', 'Approve selection · 2 marked'])
  assert.deepEqual(await all([out(2), out(4)]), ['', 'Publish · 2 marked'])
  assert.deepEqual(await all([post(1), post(3, { decisions: [approve({ publishes: true })] })]), ['Approve publishes the post at once.', 'Approve and publish · 2 marked'])
  const report = post(9, { decisions: [approve({ label: 'Dismiss report', groupLabel: undefined })] })
  assert.deepEqual(await all([post(1, { decisions: [approve({ groupLabel: undefined })] }), report]), ['', 'Approve and dismiss report · 2 marked'])
  // The words are there while the picture is missing: the button does not change its name when it is unlocked.
  assert.equal((await all([post(1), render(2, { decisions: [approve({ label: 'Publish', publishes: true, disabled: true, why: 'Wait' })] })]))[1], 'Approve and publish · 2 marked')
})

each('the reason of marked items names the one that stops them, and shows it', async form => {
  const wait = 'You can publish it once its picture is shown.', shut = (n, more) => render(n, { decisions: [reject(), approve({ label: 'Publish', disabled: true, why: wait, ...more })] })
  const mark = async (desk, ...at) => { for (const i of at) await desk.run(() => $$(desk.el, '.ui-item-check > input')[i].click()) }, why = desk => $(desk.el, '.ui-actions-reason').textContent
  const items = [post(1), shut(2, { whyMarked: 'Look at “Sample render 2” first' }), shut(4), post(3)], desk = await stage(form, { items })
  await mark(desk, 0, 1, 3)
  assert.deepEqual([why(desk), off(button(desk.el, 'approve'))], ['Look at “Sample render 2” first', true])
  await mark(desk, 2)
  assert.equal(why(desk), 'Look at “Sample render 2” first · 1 more')
  // The link shows the item, with the focus on its row, and keeps the marks. Nothing is decided.
  await desk.run(() => press($(desk.el, '.ui-desk-link')))
  assert.deepEqual([$(desk.el, 'h2').textContent, doc.activeElement === $(desk.el, '.ui-item-whole[aria-current]'), $$(desk.el, '.ui-item-check > input:checked').length, desk.seen], ['Sample render 2', true, 4, []])
  // Its picture was seen: the next one is named, by the default words. Then nothing stops them.
  await desk.set({ items: [items[0], render(2), items[2], items[3]] })
  assert.equal(why(desk), '“Sample render 4”: ' + wait)
  await desk.set({ items: [items[0], render(2), render(4), items[3]] })
  assert.deepEqual([why(desk), off(button(desk.el, 'approve'))], ['', false])
  // A decision for a single item has no button for several and gives no reason: it does not hide the one that counts.
  const single = { id: 'edit', label: 'Edit and approve', single: true }, edit = await stage(form, { items: [post(1, { decisions: [reject(), single, approve()] }), shut(2, { whyMarked: 'Look at “Sample render 2” first' })] })
  await mark(edit, 0, 1)
  assert.deepEqual([why(edit), $$(edit.el, '.ui-desk-actions .ui-action').map(off)], ['Look at “Sample render 2” first', [false, true]])
  // One that has no such decision at all is named too. What all of them share is said once, without a name.
  const none = await stage(form, { items: [post(1), post(3, { decisions: [reject()] })] })
  await mark(none, 0, 1)
  assert.equal(why(none), '“Sample post 3” has no “Approve”.')
  const lock = { disabled: true, why: 'Take back the last decision first.' }, all = await stage(form, { items: [1, 3].map(n => post(n, { decisions: [reject(lock), approve(lock)] })) })
  await mark(all, 0, 1)
  assert.deepEqual([why(all), $(all.el, '.ui-desk-link')], [lock.why, null])
})

each('marked cards: one bar decides, the cards keep their buttons and their place', async form => {
  const many = { layout: 'cards', onLayout() {}, items: [post(1), render(2), post(3), post(5)] }, mark = async (desk, ...ids) => { for (const id of ids) await desk.run(() => $(card(desk.el, id), '.r-check').click()) }
  const desk = await stage(form, many), shape = id => [...card(desk.el, id).querySelectorAll('.ui-desk-actions .ui-action')].map(words).join(), before = shape('p1'), head = $(desk.el, '.ui-desk-head').textContent
  assert.equal(barOf(desk.el), null)
  await mark(desk, 'p1', 'd2')
  assert.deepEqual([shape('p1'), $(desk.el, '.ui-desk-head').textContent], [before, head], 'nothing in the page has other words or another line')
  const reason = doc.getElementById(button(card(desk.el, 'p1'), 'approve').getAttribute('aria-describedby'))
  assert.deepEqual([reason.textContent, reason.hidden, $(card(desk.el, 'p1'), '.ui-actions-reason').textContent], ['Marked. The bar at the lower edge decides about all marked ones.', true, ''], 'said, not shown: a line more would move the cards')
  // One bar with the decisions for several. The letters of a marked card act on all of them, the others keep their own.
  assert.deepEqual([$$(desk.el, '.ui-desk-picked').length, $$(barOf(desk.el), '.ui-action').map(words)], [1, ['Reject · 2 marked', 'Approve selection · 2 marked']])
  await desk.run(() => press($(card(desk.el, 'p5'), 'h3')))
  assert.equal(!!$(barOf(desk.el), '.ui-desk-keyless'), true, 'a letter would decide about the card alone, so the bar shows none')
  await desk.run(() => key(desk.el, 'a'))
  assert.deepEqual(desk.seen, ['approve p5@r1'])
  // On a button of the bar a letter belongs to the bar. A decision ends all marks.
  assert.equal(barOf(desk.el), null)
  await mark(desk, 'p1', 'd2'); await desk.run(() => press($(card(desk.el, 'p3'), 'h3')))
  await desk.run(() => button(barOf(desk.el), 'approve').focus())
  await desk.run(() => key(doc.activeElement, 'a'))
  assert.deepEqual(desk.seen.splice(0), ['approve p5@r1', 'approve p1@r1,d2@r1'])
  // The text for several stands in the bar. Another card can be looked at meanwhile, and Escape goes back to the button.
  const text = await stage(form, many)
  await mark(text, 'p1', 'd2')
  await text.run(() => key(text.el, 'r'))
  assert.deepEqual([!!$(barOf(text.el), 'textarea'), $$(text.el, 'textarea').length, $$(barOf(text.el), '.ui-desk-actions .ui-action').map(words)], [true, 1, ['Cancel', 'Reject · 2 marked']])
  await text.run(() => write($(text.el, 'textarea'), 'Too dark'))
  await text.run(() => press($(card(text.el, 'p3'), 'h3')))
  assert.equal($(text.el, 'textarea').value, 'Too dark')
  await text.run(() => { $(text.el, 'textarea').focus(); key($(text.el, 'textarea'), 'Escape') })
  assert.deepEqual([!!$(text.el, 'textarea'), doc.activeElement === button(barOf(text.el), 'reject')], [false, true])
  await text.run(() => press(button(barOf(text.el), 'reject')))
  await text.run(() => write($(text.el, 'textarea'), 'Too dark'))
  // In the list the same text goes on beside the item it was opened for.
  await text.run(() => press($$(text.el, '[role=radio]').at(-2))); await text.set({ layout: 'list' })
  assert.deepEqual([$(text.el, 'textarea')?.value, words(button(text.el, ':send'))], ['Too dark', 'Reject · 2 marked'])
  await text.run(() => press(button(text.el, ':send')))
  assert.deepEqual(text.seen, ['reject p1@r1,d2@r1 Too dark'])
})

each('the bar of the marked cards takes no press that was meant for what stood there', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {}, items: [post(1), post(3), post(5)] }), down = node => node.dispatchEvent(new w.Event('pointerdown', { bubbles: true }))
  const hit = async gone => { await desk.run(() => down(button(barOf(desk.el), 'approve')), 0); await desk.run(() => press(button(barOf(desk.el), 'approve')), gone) }
  await desk.run(() => $(card(desk.el, 'p1'), '.r-check').click(), 0)
  await hit(1000)
  assert.deepEqual(desk.seen, [], 'it has just come up')
  await hit(0)
  assert.deepEqual(desk.seen, ['approve p1@r1'])
  // The bar is gone and a card is under the pointer: the second press of two decides nothing.
  await desk.run(() => down(button(card(desk.el, 'p3'), 'approve')), 0); await desk.run(() => press(button(card(desk.el, 'p3'), 'approve')), 1000)
  assert.equal(desk.seen.length, 1)
  // The host takes a marked one away while the current card is another one: the bar acts on fewer now, and rests.
  await desk.run(() => key(desk.el, 'Tab'))
  for (const id of ['p3', 'p5']) await desk.run(() => $(card(desk.el, id), '.r-check').click())
  await desk.run(() => press($(card(desk.el, 'p1'), 'h3')))
  const old = button(barOf(desk.el), 'approve')
  await desk.set({ items: [post(1), post(3)] }, 0)
  await desk.run(() => press(old), 0); await desk.run(() => press(button(barOf(desk.el), 'approve')), 0)
  assert.deepEqual([desk.seen.length, words(button(barOf(desk.el), 'approve'))], [1, 'Approve · 1 marked'])
})

each('the bar has each decision that a marked card has, and names the card that lacks it', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {}, items: [post(1, { decisions: [reject()] }), post(3)] })
  for (const id of ['p1', 'p3']) await desk.run(() => $(card(desk.el, id), '.r-check').click())
  assert.deepEqual([$$(barOf(desk.el), '.ui-action').map(node => words(node) + (off(node) ? ' off' : '')), $(barOf(desk.el), '.ui-actions-reason').textContent], [['Reject · 2 marked', 'Approve · 2 marked off'], '“Sample post 1” has no “Approve”.'])
  await desk.run(() => press(button(barOf(desk.el), 'approve'))); await desk.run(() => press(button(barOf(desk.el), 'reject')))
  assert.deepEqual(desk.seen, ['reject p1@r1,p3@r1'])
})

each('the bar of the marked cards stands under them, and no script gives it or the cards a height', async form => {
  const css = styles(), bar = css.match(/\.ui-desk-work > \.ui-desk-picked \{[^}]*/)[0]
  // It cannot shrink, in a low window it stays at the lower edge of the desk, and the room under the last card follows from the two heights.
  assert.match(bar, /position: sticky;[^}]*inset-block-end: 0;/)
  assert.doesNotMatch(bar, /flex/)
  assert.match(css, /\.ui-desk-foot \{ display: flex; flex: none;/)
  assert.equal(css.match(/\.ui-desk-work > \.ui-desk-items::after \{[^}]*block-size: max\(12px, \d+px - 100cqb \+ 100%\) \}/g).length, 2)
  // The cards are in no container that gets lower when the bar comes: WebKit would style all of them again.
  assert.doesNotMatch(css.match(/\.ui-desk-work > \.ui-desk-items \{[^}]*/)[0], /container/)
  const desk = await stage(form, { layout: 'cards', onLayout() {}, items: [render(2), post(3)] }), work = $(desk.el, '.ui-desk-work')
  assert.deepEqual([...work.children].map(node => node.className), ['ui-desk-items'])
  await desk.run(() => $(card(desk.el, 'd2'), '.r-check').click())
  assert.deepEqual([[...work.children].map(node => node.classList[0]), $$(desk.el, '.ui-desk-work, .ui-desk-work > *').filter(node => node.getAttribute('style'))], [['ui-desk-items', 'ui-desk-foot'], []])
})

each('low window: a control under the bar of the marked cards is scrolled clear of it, and a picture under it is not shown', async form => {
  const see = eyes(), said = [], box = (node, top, bottom) => { node.getBoundingClientRect = () => ({ top, bottom, height: bottom - top }) }
  try {
    const desk = await stage(form, { layout: 'cards', onLayout() {}, items: [render(1, { picture: { src: 'data:image/png;base64,AAAA' } }), post(3)], onPicture: (item, event) => said.push(event) })
    await desk.run(() => $(card(desk.el, 'p3'), '.r-check').click())
    const img = $(desk.el, '.ui-desk-media img'), control = button(card(desk.el, 'd1'), 'approve')
    box(barOf(desk.el), 100, 232); box($(desk.el, '.ui-desk-items'), 80, 268); box(img, 90, 200)
    control.getBoundingClientRect = () => ({ top: 110 - desk.el.scrollTop, bottom: 138 - desk.el.scrollTop })
    await desk.run(() => { img.dispatchEvent(new w.Event('load')); see.tell() })
    assert.deepEqual(said, [])
    desk.el.scrollTop = 0
    await desk.run(async () => { control.focus(); await new Promise(done => w.requestAnimationFrame(done)) })
    assert.equal(desk.el.scrollTop, 42)
    // The browser itself scrolls to the focus after that frame.
    desk.el.scrollTop = 0
    await desk.run(() => new Promise(done => w.requestAnimationFrame(() => w.requestAnimationFrame(done))))
    assert.equal(desk.el.scrollTop, 42)
    // The bar stands under the cards again.
    box(barOf(desk.el), 268, 400)
    await desk.run(() => see.tell())
    assert.deepEqual(said, ['shown'])
  } finally { see.end() }
})

each('cards at their end stay where they are when a mark ends, also where the browser moved them on the way', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {} }), box = $(desk.el, '.ui-desk-items'), tick3 = () => $(card(desk.el, 'p3'), '.r-check').click()
  await desk.run(tick3)
  // As WebKit does it: the room is short for a moment when the bar leaves.
  let top = 500
  Object.defineProperty(box, 'scrollTop', { configurable: true, get: () => barOf(desk.el) ? top : Math.min(top, moved), set: value => { top = value; moved = value } })
  let moved = 400
  await desk.run(tick3)
  assert.deepEqual([!!barOf(desk.el), box.scrollTop], [false, 500])
  // Other items are another height: the browser is right then.
  await desk.run(tick3); moved = 400
  await desk.set({ items: [post(3)] })
  await desk.run(tick3)
  assert.equal(moved === 500, true)
  await desk.run(tick3); moved = 400
  await desk.set({ items: [render(2)] })
  assert.equal(moved, 400)
})

const asked = (n, more) => post(n, { decisions: [reject({ text: reason }), approve()], ...more })
each('an open text is kept when its item is decided elsewhere, and no letter decides about the next one', async form => {
  const log = [], items = [asked(1), asked(3), asked(5)], desk = await stage(form, { items, onDecide: verdict => { log.push(verdict) } }), box = () => $(desk.el, '.ui-desk-lost')
  await desk.run(() => key(desk.el, 'r'))
  await desk.run(() => write($(desk.el, '.ui-desk-text textarea'), 'Too long'))
  $(desk.el, '.ui-desk-text textarea').focus()
  await desk.set({ items: [asked(3), asked(5)] })
  const area = $(box(), 'textarea')
  assert.deepEqual([area.value, area.readOnly, doc.activeElement === area, $(box(), '[role=alert]').textContent, $$(desk.el, '[role=alert]').filter(node => node.textContent).length],
    ['Too long', true, true, '“' + asked(1).title + '” is no longer in the queue. Your text is kept here.', 1])
  assert.equal(!!$(desk.el, '.ui-desk-text'), false)
  await tick()
  // From the field, from the region and from the row of the next item.
  for (const node of [area, desk.el, $(desk.el, '.ui-item-whole[aria-current]')]) await desk.run(() => { for (const letter of ['a', 'r']) key(node, letter) })
  assert.deepEqual([log.length, !!$(desk.el, '.ui-desk-text')], [0, false])
  // New items leave it alone, and the host may say who it was.
  const line = $(box(), '[role=alert]')
  await desk.set({ items: [asked(3), asked(5), asked(7)], gone: ref => 'Mira rejected ' + ref.id + '.' })
  assert.deepEqual([$(box(), 'textarea').value, $(box(), '[role=alert]').textContent, $(box(), '[role=alert]') === line], ['Too long', 'Mira rejected ' + asked(1).id + '. Your text is kept here.', true])
  await desk.run(() => button(box(), ':close').click())
  assert.deepEqual([!!box(), doc.activeElement.classList.contains('ui-item-whole')], [false, true])
  await tick()
  await desk.run(() => key(doc.activeElement, 'a'))
  assert.deepEqual(log.map(verdict => verdict.items.map(ref => ref.id)), [[asked(3).id]])
})

each('a kept text: the item that comes back takes neither the current place nor the focus, and the notice says only what the list shows', async form => {
  const all = [asked(1), asked(3), asked(5), asked(7)], rest = all.slice(1)
  // Where the reviewer is when the item comes back. `left` is what the host passes when the item leaves.
  const places = {
    'in the notice, the list is empty': { left: { items: [] } },
    'in the notice, the list is loading': { left: { items: [], loading: true } },
    'in the notice, some are there and the rest is loading': { left: { items: rest, loading: true } },
    'in the notice, another item is current': { left: { items: rest } },
    'on another item by an arrow': { left: { items: rest }, go: async desk => { await desk.run(() => $(desk.el, '.ui-item-whole[aria-current]').focus()); await desk.run(() => key(doc.activeElement, 'ArrowDown')) } },
    'on another item by its button': { left: { items: rest }, go: async desk => { button(desk.el, 'approve').focus(); await desk.run(() => press(button(desk.el, 'approve'))); await desk.set({ items: all.slice(2) }) }, now: all.filter(item => item.id !== 'p3'), sent: 1 },
    'on another item by the pointer': { left: { items: rest }, go: async desk => { const row = $$(desk.el, '.ui-item-whole')[2]; row.focus(); await desk.run(() => press(row)) } },
    'with marks for several': { left: { items: rest }, go: async desk => { for (const i of [0, 1]) await desk.run(() => $$(desk.el, '.ui-item-check > input')[i].click()) } },
    'where the host sets the current one': { left: { items: rest }, go: desk => desk.set({ current: 'p7' }) },
  }
  const where = desk => { const now = doc.activeElement; return {
    current: $(desk.el, '.ui-item-whole[aria-current]')?.getAttribute('aria-label'), focus: [now.localName, now.className, now.getAttribute('aria-label')].join(' '),
    marks: $$(desk.el, '.ui-item-check > input:checked').length, field: !!$(desk.el, '.ui-desk-text'), scroll: [desk.el, $(desk.el, '.ui-desk-items')].map(node => node.scrollTop).join(), text: $(desk.el, '.ui-desk-kept textarea')?.value,
  } }
  const said = desk => $(desk.el, '.ui-desk-lost [role=alert]')?.textContent
  for (const [name, { left, go, now = all, sent = 0 }] of Object.entries(places)) {
    const known = left.items.length && !left.loading
    for (const [back, items, says] of [['same', now, KEPT], ['other revision', now.map(item => item.id === 'p1' ? { ...item, revision: 'r2' } : item), NEW], ['not at all', now.filter(item => item.id !== 'p1'), GONE]]) {
      const asks = [], desk = await stage(form, { items: all, gone: ref => { asks.push(ref.id) } }), what = name + ', ' + back
      await desk.run(() => key(desk.el, 'r'))
      await desk.run(() => write($(desk.el, '.ui-desk-text textarea'), 'Too long'))
      $(desk.el, '.ui-desk-text textarea').focus()
      await desk.set(left)
      assert.deepEqual([said(desk), doc.activeElement === $(desk.el, '.ui-desk-kept textarea'), !!asks.length], [known ? GONE : KEPT, true, !!known], what)
      await go?.(desk)
      desk.el.scrollTop = 11; $(desk.el, '.ui-desk-items').scrollTop = 7
      const before = where(desk)
      await desk.set({ items: items.map(item => ({ ...item })), loading: false })
      const after = where(desk)
      // Out of an empty list there was no current item before.
      if (!left.items.length) { assert.equal(before.current, undefined, what); before.current = after.current }
      assert.deepEqual([after, said(desk), desk.seen.length], [{ ...before, text: 'Too long' }, says, sent], what)
      // While the list is empty or loading nothing is said about the item, whatever was known before.
      await desk.set({ items: [], loading: true })
      assert.equal(said(desk), KEPT, what)
      await desk.run(() => press(button(desk.el, ':close')))
      assert.equal(!!$(desk.el, '.ui-desk-lost'), false, what)
    }
  }
})

// The notice says what is known about the item, and that the text is kept. It never says whether the text was sent: without an answer nobody knows.
const KEPT = 'Your text for “Sample post 1” is kept here.', NEW = '“Sample post 1” was changed. Your text is kept here.', GONE = '“Sample post 1” is no longer in the queue. Your text is kept here.'
const LISTS = { same: [asked(1), asked(3), asked(5)], changed: [asked(1, { revision: 'r2' }), asked(3), asked(5)], gone: [asked(3), asked(5)], empty: [] }
const SAID = { same: KEPT, changed: NEW, gone: GONE, empty: KEPT }
/** The promises of the host, and what the desk shows and asks. */
async function keeping(form, layout, more) {
  const host = { asks: 0 }, desk = await stage(form, { items: LISTS.same, layout, onLayout() {}, gone() { host.asks++ }, decide: () => new Promise((yes, no) => Object.assign(host, { yes, no })), ...more })
  const place = () => layout === 'list' ? desk.el : card(desk.el, 'p1'), go = async () => { if (layout === 'list') await desk.run(() => press($$(desk.el, '.ui-item-whole')[0])) }
  const open = async text => { await go(); await desk.run(() => press(button(place(), 'reject'))); await desk.run(() => write($(desk.el, '.ui-desk-text textarea'), text)) }
  return Object.assign(host, { desk, open, go, place, send: async text => { await open(text); await desk.run(() => press(button(desk.el, ':send'))) },
    show: async list => { host.asks = 0; await desk.set({ items: LISTS[list], loading: list === 'empty' }) },
    said: () => $(desk.el, '.ui-desk-lost [role=alert]')?.textContent, text: () => $(desk.el, '.ui-desk-kept textarea')?.value,
    // The desk gives up on an answer.
    late: async () => { ahead += 61e3; await desk.set({ hint: 'later' }); await desk.run(() => new Promise(ok => setTimeout(ok, 60))) } })
}
each('a kept text: it goes when exactly this text is accepted, and everything else keeps it', async form => {
  for (const layout of ['list', 'cards']) for (const who of ['accepted, this text', 'accepted, other text', 'accepted, no text', 'no answer', 'refused', 'others']) for (const list of Object.keys(LISTS)) {
    const it = await keeping(form, layout, { answerSeconds: 60 }), what = [layout, who, list].join(', '), mine = !['refused', 'others'].includes(who), goes = who === 'accepted, this text'
    await it.open('Too long')
    await it.show('empty')
    await it.show('same')
    assert.equal(it.said(), KEPT, what)
    if (who === 'accepted, no text') { await it.go(); await it.desk.run(() => press(button(it.place(), 'approve'))) }
    else if (who !== 'others') await it.send(who === 'accepted, other text' ? 'Something else' : 'Too long')
    if (who !== 'others') for (const now of ['gone', 'same']) { await it.show(now); assert.deepEqual([it.said(), it.asks], [SAID[now], 0], what) }
    if (who.startsWith('accepted')) await it.desk.run(() => it.yes())
    if (who === 'refused') await it.desk.run(() => it.no(new Error('No connection')))
    await it.show(list)
    // The host is asked only about an item this desk did not decide about itself.
    assert.deepEqual([it.said(), it.text(), it.asks > 0], goes ? [undefined, undefined, false] : [SAID[list], 'Too long', !mine && SAID[list] !== KEPT], what)
    // Undo brings the item back.
    if (who.startsWith('accepted')) { await it.show('same'); assert.deepEqual([it.said(), it.asks], [goes ? undefined : KEPT, 0], what) }
    // There is one notice, also when the same text was sent a second time.
    await tick()
    if (!goes) { await it.desk.run(() => press(button(it.desk.el, ':close'))); assert.equal(it.said(), undefined, what) }
  }
})

each('a text on its way whose item left before the answer', async form => {
  for (const layout of ['list', 'cards']) for (const end of ['accepted', 'refused', 'no answer']) for (const list of Object.keys(LISTS)) {
    const it = await keeping(form, layout, { answerSeconds: 60 }), what = [layout, end, list].join(', ')
    await it.send('Too long')
    await it.show('gone')
    assert.deepEqual([it.said(), it.asks], [undefined, 0], what)
    if (end === 'accepted') await it.desk.run(() => it.yes())
    if (end === 'refused') await it.desk.run(() => it.no(new Error('No connection')))
    if (end === 'no answer') await it.late()
    await it.show(list)
    assert.deepEqual([it.said(), it.text()], end === 'accepted' ? [undefined, undefined] : [SAID[list], 'Too long'], what)
    // An answer that comes after all still counts.
    if (end === 'no answer') { await it.desk.run(() => it.yes()); assert.equal(it.said(), undefined, what) }
  }
})

each('a text whose first decision is accepted after all: Refresh and a refused second one do not hide that', async form => {
  const refresh = desk => desk.run(() => press($(desk.el, '[aria-label=Refresh]'))), onRefresh = () => Promise.resolve([{ id: 'p1', revision: 'r1' }]), again = async it => { await tick(); await it.desk.run(() => press(button(it.desk.el, ':send'))) }
  for (const layout of ['list', 'cards']) {
    // No answer, Refresh brings the item back, the item leaves. The answer comes before that, or after it.
    for (const before of [true, false]) {
      const it = await keeping(form, layout, { answerSeconds: 60, onRefresh })
      await it.send('Too long')
      await it.late()
      await refresh(it.desk)
      if (before) await it.desk.run(() => it.yes())
      await it.show('gone')
      assert.equal(it.said(), before ? undefined : GONE, layout)
      if (!before) { await it.desk.run(() => it.yes()); assert.equal(it.said(), undefined, layout) }
    }
    // Refused, and sent again beside the notice.
    const twice = await keeping(form, layout, { answerSeconds: 60 })
    await twice.open('Too long')
    await twice.show('empty')
    await twice.show('same')
    await twice.send('Too long')
    await twice.desk.run(() => twice.no(new Error('No connection')))
    assert.equal(twice.said(), KEPT, layout)
    await again(twice)
    assert.deepEqual([twice.said(), twice.desk.seen.length], [KEPT, 2], layout)
    await twice.desk.run(() => twice.yes())
    assert.equal(twice.said(), undefined, layout)
    // No answer, sent again, refused, the item leaves, and the first one was accepted.
    const first = await keeping(form, layout, { answerSeconds: 60 })
    await first.send('Too long')
    const { yes } = first
    await first.late()
    await again(first)
    assert.equal(first.desk.seen.length, 2, layout)
    await first.desk.run(() => first.no(new Error('Already decided')))
    await first.show('gone')
    assert.equal(first.said(), GONE, layout)
    await first.desk.run(() => yes())
    assert.equal(first.said(), undefined, layout)
  }
})

each('two decisions about one item with different answers: only the one with this text counts, in any order', async form => {
  // The first is given up on, so the item can be decided again.
  for (const layout of ['list', 'cards']) for (const [text, goes] of [['Too long', true], ['Something else', false]]) for (const early of [true, false]) {
    const it = await keeping(form, layout, { answerSeconds: 60 }), what = [layout, text, early].join(', ')
    await it.open('Too long')
    await it.show('empty')
    await it.show('same')
    await it.send(text)
    const { yes } = it
    await it.late()
    await tick()
    await it.desk.run(() => press(button(it.desk.el, ':cancel')))
    await tick()
    await it.desk.run(() => press(button(it.place(), 'approve')))
    assert.equal(it.desk.seen.length, 2, what)
    if (early) await it.desk.run(() => yes())
    await it.desk.run(() => it.no(new Error('Already decided')))
    if (!early) await it.desk.run(() => yes())
    await it.show('gone')
    assert.deepEqual([it.said(), it.asks], [goes ? undefined : GONE, 0], what)
  }
})

each('a text that is written anew is not taken for the one that was accepted before it', async form => {
  const it = await keeping(form, 'list')
  await it.send('Too long')
  await it.desk.run(() => it.yes())
  await it.show('gone')
  // Undo brings it back, the reviewer writes the same words, and somebody else decides.
  await it.show('same')
  await tick()
  await it.open('Too long')
  await it.show('gone')
  assert.deepEqual([it.said(), it.text()], [GONE, 'Too long'])
})

each('two kept texts: one press on Close, or on Escape, takes only the one that is shown', async form => {
  for (const by of [desk => press(button(desk.el, ':close')), desk => key(button(desk.el, ':close'), 'Escape')]) {
    const it = await keeping(form, 'list')
    await it.open('First')
    await it.show('gone')
    await tick()
    await it.desk.run(() => press(button(it.desk.el, 'reject')))
    await it.desk.run(() => write($(it.desk.el, '.ui-desk-text textarea'), 'Second'))
    await it.desk.set({ items: [asked(5)] })
    await tick()
    // The newest first: the reviewer was just writing it.
    assert.equal(it.text(), 'Second')
    await it.desk.run(() => by(it.desk), 0)
    await it.desk.run(() => by(it.desk), 0)
    assert.equal(it.text(), 'First')
    await tick()
    await it.desk.run(() => by(it.desk))
    assert.equal(it.text(), undefined)
  }
})

each('a kept text beside an open one: Command-Return in it sends nothing, and the focus goes only to a text that was just being written', async form => {
  const it = await keeping(form, 'list'), { desk } = it, area = name => $(desk.el, name + ' textarea'), inside = name => !!area(name) && w.document.activeElement === area(name)
  await it.open('First')
  await it.show('gone')
  await tick()
  await desk.run(() => press(button(desk.el, 'reject')))
  await desk.run(() => write(area('.ui-desk-text'), 'Second'))
  for (const mod of ['metaKey', 'ctrlKey']) await desk.run(() => { area('.ui-desk-kept').focus(); key(area('.ui-desk-kept'), 'Enter', { [mod]: true }) })
  assert.deepEqual([desk.seen.length, it.text(), area('.ui-desk-text')?.value], [0, 'First', 'Second'])
  // The open text is sent from its own field. Its item leaves: the focus does not go into the older notice.
  await desk.run(() => { area('.ui-desk-text').focus(); key(area('.ui-desk-text'), 'Enter', { metaKey: true }) })
  assert.equal(desk.seen.length, 1)
  await desk.set({ items: [asked(5)] })
  assert.deepEqual([it.text(), inside('.ui-desk-kept')], ['First', false])
  await desk.run(() => it.yes())
  assert.deepEqual([it.text(), inside('.ui-desk-kept')], ['First', false])
  // One that is orphaned while it is written is shown, said and has the focus.
  await tick()
  await desk.run(() => press(button(desk.el, 'reject')))
  await desk.run(() => { area('.ui-desk-text').focus(); write(area('.ui-desk-text'), 'Third') })
  const was = $(desk.el, '.ui-desk-lost [role=alert]')
  await desk.set({ items: [asked(6)] })
  assert.deepEqual([it.text(), inside('.ui-desk-kept'), $(desk.el, '.ui-desk-lost [role=alert]') === was], ['Third', true, false])
})

each('cards: the open text of one stays when another is decided', async form => {
  const it = await keeping(form, 'cards')
  await it.open('Too long')
  await tick()
  await it.desk.run(() => press(button(card(it.desk.el, 'p3'), 'approve')))
  await it.desk.run(() => it.yes())
  await it.desk.set({ items: [asked(1), asked(5)] })
  assert.deepEqual([it.desk.seen, $(it.desk.el, '.ui-desk-text textarea')?.value, it.said()], [['approve p3@r1'], 'Too long', undefined])
})

each('a kept text of several items goes when it was accepted for each of them', async form => {
  const many = await keeping(form, 'cards'), run = work => many.desk.run(work), mark = async (...ids) => { for (const id of ids) await run(() => $(card(many.desk.el, id), '.r-check').click()) }
  await mark('p1', 'p3')
  await run(() => press(button(barOf(many.desk.el), 'reject')))
  await run(() => write($(many.desk.el, '.ui-desk-text textarea'), 'Both'))
  await many.show('empty')
  await many.show('same')
  assert.equal(many.said(), 'Your text for “Sample post 1” and “Sample post 3” is kept here.')
  // It names only the items it is still kept for.
  for (const [id, says] of [['p1', KEPT.replace('post 1', 'post 3')], ['p3', undefined]]) {
    await tick()
    await run(() => press(button(card(many.desk.el, id), 'reject')))
    await run(() => write($(many.desk.el, '.ui-desk-text textarea'), 'Both'))
    await run(() => press(button(many.desk.el, ':send')))
    await run(() => many.yes())
    assert.equal(many.said(), says, id)
  }
  // One decision about several, this item among them.
  const one = await keeping(form, 'cards')
  await one.open('Too long')
  await one.show('empty')
  await one.show('same')
  for (const id of ['p1', 'p3']) await one.desk.run(() => $(card(one.desk.el, id), '.r-check').click())
  await one.desk.run(() => press(button(barOf(one.desk.el), 'approve')))
  await one.desk.run(() => one.yes())
  await one.desk.set({ items: [asked(5)] })
  assert.deepEqual([one.said(), one.asks, one.desk.seen], [GONE, 0, ['approve p1@r1,p3@r1']])
})

test('the desk itself does not follow what moves in it: only the lists in it may', () => {
  const css = styles()
  assert.match(css, /\n\.ui-desk \{ overflow-anchor: none \}/)
  assert.equal(css.match(/overflow-anchor/g).length, 1)
})

each('a kept text is scrolled into view inside the desk only, and only for who was writing', async form => {
  for (const writing of [true, false]) {
    const desk = await stage(form, { items: [asked(1), asked(3)] }), calls = [], { getBoundingClientRect, scrollIntoView } = w.Element.prototype
    await desk.run(() => key(desk.el, 'r'))
    await desk.run(() => write($(desk.el, '.ui-desk-text textarea'), 'Too long'))
    if (writing) $(desk.el, '.ui-desk-text textarea').focus()
    else button(desk.el, ':cancel').focus()
    desk.el.scrollTop = 90
    w.Element.prototype.getBoundingClientRect = function () { const top = this === desk.el ? 100 : this.closest('.ui-desk-kept') ? 120 - desk.el.scrollTop : 0; return { top, bottom: top + (this === desk.el ? 256 : 76) } }
    w.Element.prototype.scrollIntoView = () => { calls.push('page') }
    try { await desk.set({ items: [asked(3)] }) } finally { Object.assign(w.Element.prototype, { getBoundingClientRect, scrollIntoView }) }
    assert.deepEqual([desk.el.scrollTop, calls], [writing ? 20 : 90, []])
  }
})

each('a kept text: also of marked cards and of a changed item, not when nothing was written or the desk sent it', async form => {
  const items = [asked(1), asked(3), asked(5)], box = el => $(el, '.ui-desk-lost')
  const cards = await stage(form, { items, layout: 'cards', onLayout() {} })
  for (const id of [asked(1).id, asked(3).id]) await cards.run(() => $(card(cards.el, id), '.r-check').click())
  await tick()
  await cards.run(() => button(barOf(cards.el), 'reject').click())
  await cards.run(() => write($(cards.el, '.ui-desk-text textarea'), 'Both'))
  await cards.set({ items: [asked(1), { ...asked(3), revision: 'next' }, asked(5)] })
  assert.deepEqual([$(box(cards.el), 'textarea').value, $(box(cards.el), '[role=alert]').textContent], ['Both', '“' + asked(3).title + '” was changed. Your text is kept here.'])
  await cards.run(() => key($(box(cards.el), 'textarea'), 'Escape'))
  assert.equal(!!box(cards.el), false)
  const blank = await stage(form, { items })
  await blank.run(() => key(blank.el, 'r'))
  await blank.set({ items: items.slice(1) })
  assert.equal(!!box(blank.el), false)
  // The host passes the new items before its promise is fulfilled: this desk decided it.
  const own = await stage(form, { items, onDecide: () => new Promise(() => {}) })
  await own.run(() => key(own.el, 'r'))
  await own.run(() => write($(own.el, '.ui-desk-text textarea'), 'Sent'))
  await tick()
  await own.run(() => button(own.el, ':send').click())
  await own.set({ items: items.slice(1) })
  assert.equal(!!box(own.el), false)
})

each('list: the bar says what a press publishes only when the current item has that decision', async form => {
  const out = render(2), report = { ...post(3), decisions: [{ id: 'reject', label: 'Reject', key: 'r' }] }
  out.decisions = out.decisions.map(d => d.id === 'approve' ? { ...d, disabled: false, publishes: true } : d)
  const desk = await stage(form, { items: [post(1), out, report] }), said = () => /at once/.test($(desk.el, '.ui-desk-marks').textContent)
  await desk.run(() => $$(desk.el, '.ui-item-check > input')[0].click())
  await desk.run(() => $$(desk.el, '.ui-item-check > input')[1].click())
  assert.deepEqual([said(), !!button($(desk.el, '.ui-desk-foot'), 'approve')], [true, true])
  await desk.run(() => $$(desk.el, '.ui-item-whole')[2].click())
  assert.deepEqual([said(), !!button($(desk.el, '.ui-desk-foot'), 'approve')], [false, false])
})

test('one inset at the sides for every host', () => {
  const css = styles()
  for (const [name, inset] of Object.entries({ '.ui-desk-head': '18px var(--ui-pad) 8px', '.ui-desk-items, .ui-desk-scroll': '4px var(--ui-pad)', '.ui-desk-foot': '12px var(--ui-pad)' })) {
    assert.match(css.slice(css.indexOf('\n' + name + ' {')).split('}')[0], new RegExp('padding: ' + inset.replace(/[()]/g, '\\$&')), name)
  }
  assert.doesNotMatch(css, /--ui-desk-(pad|inset)/, 'no host sets another one')
})

test('the link to the item that stops the marked ones has the colour of a link, not the accent', () => {
  assert.match(styles(), /\.ui-desk-link \{[^}]*color: var\(--ui-link, var\(--rx-link\)\);/)
})

each('Select all is mixed while some cards are marked, follows marks, filter and decisions, and a press on it marks all', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {}, items: [post(1), render(2), post(3), post(4)] })
  const all = () => $(desk.el, '.ui-desk-all > input'), is = () => [all().checked, all().indeterminate, all().getAttribute('aria-checked'), $$(desk.el, '.ui-desk-card .r-check:checked').length]
  const name = () => [all().getAttribute('aria-label'), all().closest('label').textContent]
  assert.deepEqual([is(), name()], [[false, false, null, 0], [null, 'Select all']])
  await desk.run(() => $(card(desk.el, 'p1'), '.r-check').click())
  await desk.run(() => $(card(desk.el, 'p3'), '.r-check').click())
  assert.deepEqual([is(), name()], [[false, true, 'mixed', 2], [null, 'Select all']], 'two of four')
  // A decision ends the marks, and the box with them.
  await desk.run(() => press(button(card(desk.el, 'd2'), 'approve')))
  assert.deepEqual(desk.seen, ['approve d2@r1'])
  await desk.set({ items: [post(1), post(3), post(4)] })
  assert.deepEqual(is(), [false, false, null, 0], 'after a decision')
  await desk.run(() => $(card(desk.el, 'p4'), '.r-check').click())
  assert.deepEqual(is(), [false, true, 'mixed', 1], 'one of three')
  // A press on the mixed box marks all that are shown; the next one ends every mark.
  await desk.run(() => all().click())
  assert.deepEqual(is(), [true, false, null, 3])
  await desk.run(() => all().click())
  assert.deepEqual(is(), [false, false, null, 0])
  // Another filter ends every mark, and the box with them.
  await desk.run(() => $(card(desk.el, 'p1'), '.r-check').click())
  assert.deepEqual(is(), [false, true, 'mixed', 1])
  await desk.set({ filter: 'post', onFilter() {} })
  assert.deepEqual(is(), [false, false, null, 0])
  // While the desk is locked a press changes nothing, and the box still shows what is marked.
  await desk.run(() => $(card(desk.el, 'p3'), '.r-check').click())
  await desk.set({ locked: true })
  await desk.run(() => all().click())
  assert.deepEqual(is(), [false, true, 'mixed', 1])
})

each('narrow: the buttons for several marked items stand one under the other, as wide as the bar', async form => {
  const many = el => $$(el, '.ui-desk-actions').map(bar => bar.classList.contains('ui-desk-many'))
  const list = await stage(form)
  assert.deepEqual(many(list.el), [false], 'one item: its buttons in one line')
  await list.run(() => $$(list.el, '.ui-item-check > input')[0].click())
  await list.run(() => $$(list.el, '.ui-item-check > input')[2].click())
  assert.deepEqual(many(list.el), [true])
  const cards = await stage(form, { layout: 'cards', onLayout() {} })
  await cards.run(() => $(card(cards.el, 'p1'), '.r-check').click())
  assert.deepEqual([many(barOf(cards.el)), many($(cards.el, '.ui-desk-cards')).includes(true)], [[true], false], 'the bar, not the buttons of a card')
  const css = styles(), narrow = css.slice(css.indexOf('(max-width: 690px)'))
  assert.match(narrow, /\.ui-desk-foot > \.ui-desk-many:not\(\.z\) \{ flex: 1 1 100%; margin-inline-start: 0 \}/)
  assert.match(narrow, /\.ui-desk-many > \.ui-actions-end \{[^}]*flex-direction: column;[^}]*align-items: stretch;/)
  assert.doesNotMatch(css.slice(0, css.indexOf('(max-width: 690px)')), /ui-desk-many/, 'in a wide window they stay in one line')
})

each('a marked card has the colour of a marked row, and loses it with its mark', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {} }), marked = () => $$(desk.el, '.ui-desk-card').map(node => node.hasAttribute('data-marked'))
  assert.deepEqual(marked(), [false, false, false])
  await desk.run(() => $(card(desk.el, 'p3'), '.r-check').click())
  assert.deepEqual(marked(), [false, false, true])
  await desk.run(() => $(desk.el, '.ui-desk-all > input').click())
  assert.deepEqual(marked(), [true, true, true])
  await desk.run(() => $(desk.el, '.ui-desk-all > input').click())
  assert.deepEqual(marked(), [false, false, false])
  const css = styles()
  assert.match(css, /\.rx2 \.ui-desk-card\[data-marked\] \{ background-image: linear-gradient\(color-mix\(in srgb, var\(--ui-accent\) 10%, transparent\) 0 0\) \}/)
  assert.doesNotMatch(css, /ui-desk-card:has/, 'no look into every card')
  assert.match(css, /forced-colors: active\) \{ \.rx2 \.ui-desk-card\[data-current\] \{ border-color: Highlight; outline: 2px solid Highlight; outline-offset: -2px \}/, 'a line as strong as the one of the current row')
})

test('the first line of a card has the height of a mark, so the titles of a row of cards stand on one line', () => {
  assert.match(styles(), /\n\.ui-desk-card > \.ui-desk-line \{ min-block-size: 22px \}/)
  // The mark it is measured by.
  assert.match(readFileSync(new URL('./ui/lib/desktop.css', import.meta.url), 'utf8'), /\.rx2 \.rd-status \{[^}]*min-height: 22px;/)
})

test('no fade and no other motion with reduced motion', () => {
  const css = styles()
  // Every animation and transition stands in the one block for people who did not ask for less motion.
  const from = css.indexOf('@media (prefers-reduced-motion: no-preference) {'), rest = css.slice(0, from) + css.slice(css.indexOf('\n}', from))
  assert.equal(from > 0, true)
  assert.doesNotMatch(rest, /\b(animation|transition)\b/)
})

// ---- One press, one decision
each('a letter that comes twice, or again and again, decides once; after a moment the next one goes on', async form => {
  const five = [1, 3, 5, 7].map(n => post(n))
  for (const layout of ['list', 'cards']) for (const mode of ['at once', 'later']) {
    let desk
    const take = verdict => desk.pass({ items: five.slice(five.findIndex(item => item.id === verdict.items[0].id) + 1) })
    desk = await stage(form, { layout, onLayout() {}, items: five, decide(verdict) { return mode === 'at once' ? void take(verdict) : new Promise(done => setTimeout(() => { take(verdict); done() }, 5)) } })
    // Ten presses, 20 ms apart, none of them marked as a repetition, some of another letter.
    stopped = clock()
    for (let i = 0; i < 10; i++) { ahead += 20; await desk.run(() => key(desk.el, i % 3 === 2 ? 'r' : 'a'), 0) }
    assert.deepEqual(desk.seen, ['approve p1@r1'], mode)
    // A press that is too early begins the rest again.
    for (let i = 0; i < 3; i++) { ahead += 200; await desk.run(() => key(desk.el, 'a'), 0) }
    assert.equal(desk.seen.length, 1)
    ahead += 400
    await desk.run(() => key(desk.el, 'a'), 0)
    assert.deepEqual(desk.seen, ['approve p1@r1', 'approve p3@r1'])
    stopped = undefined
  }
})
test.afterEach(() => { stopped = undefined })

each('nothing is decided about what has just come up without a step of the reviewer', async form => {
  const three = [post(1), post(3), post(5)]
  // The host takes the current one away, or passes another text for it, in the moment of the press.
  for (const next of [three.slice(1), [post(1, { revision: 'r2' }), ...three.slice(1)]]) {
    const desk = await stage(form, { items: three })
    await desk.set({ items: next }, 0)
    await desk.run(() => key(desk.el, 'a'), 0)
    await desk.run(() => press(button(desk.el, 'approve')), 0)
    assert.deepEqual(desk.seen, [])
    ahead += 400
    await desk.run(() => key(desk.el, 'a'), 0)
    assert.deepEqual(desk.seen, ['approve ' + next[0].id + '@' + next[0].revision])
  }
  // Cards: the card before the one that is pressed leaves, and another card moves under the pointer.
  const cards = await stage(form, { layout: 'cards', onLayout() {}, items: [...three, post(7)] })
  await cards.set({ items: [three[0], three[2], post(7)] }, 0)
  await cards.run(() => press(button(card(cards.el, 'p5'), 'approve')), 0)
  assert.deepEqual(cards.seen, [])
  // More cards at the end move nothing.
  const more = await stage(form, { layout: 'cards', onLayout() {}, items: three })
  await more.set({ items: [...three, post(7)] }, 0)
  await more.run(() => press(button(card(more.el, 'p3'), 'approve')), 0)
  assert.deepEqual(more.seen, ['approve p3@r1'])
  // A step of the reviewer has no rest: an arrow, a press on a row, a mark.
  for (const [go, sent] of [[el => key(el, 'ArrowDown'), 'p3'], [el => press($$(el, '.ui-item-whole')[2]), 'p5'], [el => key(el, ' '), 'p1']]) {
    const desk = await stage(form, { items: three })
    await desk.run(() => go(desk.el), 0)
    await desk.run(() => key(desk.el, 'a'), 0)
    assert.deepEqual(desk.seen, ['approve ' + sent + '@r1'])
  }
})

each('a decision for marked items: the second press does not reach the item that is shown', async form => {
  const items = [post(1), post(3), post(5)]
  let desk
  desk = await stage(form, { items, decide() { desk.pass({ items: items.slice(2) }) } })
  for (const at of [0, 1]) await desk.run(() => $$(desk.el, '.ui-item-check > input')[at].click())
  await desk.run(() => press($$(desk.el, '.ui-item-whole')[2]))
  await desk.run(() => key(desk.el, 'a'), 0)
  await desk.run(() => key(desk.el, 'a'), 0)
  assert.deepEqual(desk.seen, ['approve p1@r1,p3@r1'])
})

each('the second press on the button that opens a text does not send it, and a press that began too early is lost', async form => {
  const edit = { id: 'edit', label: 'Edit and approve', key: 'e', text: { label: 'Text', value: 'Text of sample post 1' } }
  const desk = await stage(form, { items: [post(1, { decisions: [edit, approve()] }), post(3)] })
  await desk.run(() => press(button(desk.el, 'edit')), 0)
  await desk.run(() => press(button(desk.el, ':send')), 0)
  await desk.run(() => key($(desk.el, 'textarea'), 'Enter', { metaKey: true }), 0)
  assert.deepEqual([desk.seen, !!$(desk.el, 'textarea')], [[], true])
  // Down before the moment is over, up after it.
  await desk.run(() => button(desk.el, ':send').dispatchEvent(new w.Event('pointerdown', { bubbles: true })), 1000)
  await desk.run(() => press(button(desk.el, ':send')))
  assert.deepEqual(desk.seen, [])
  await desk.run(() => press(button(desk.el, ':send')))
  assert.deepEqual(desk.seen, ['edit p1@r1 Text of sample post 1'])
})

each('Undo pressed twice takes back one decision, not the one before it too', async form => {
  const undone = []
  let desk
  desk = await stage(form, { undo: { id: 'two', text: 'Approved two' }, onUndo(undo) { undone.push(undo.id); desk.pass({ undo: { id: 'one', text: 'Approved one' } }) } })
  for (let i = 0; i < 2; i++) await desk.run(() => key(desk.el, 'z', { metaKey: true }), 0)
  assert.deepEqual(undone, ['two'])
  await desk.run(() => {})
  await desk.run(() => key(desk.el, 'z', { metaKey: true }), 0)
  assert.deepEqual(undone, ['two', 'one'])
})

// ---- The queue that does not answer
const LATE = 'The queue has not answered. “Approve” may have arrived all the same. Check that before you decide again.', SOON = { answerSeconds: .15 }
const over = desk => desk.run(() => new Promise(done => setTimeout(done, 200)))
each('a decided item is never locked for good: after the time limit it says that the first decision may have arrived', async form => {
  for (const layout of ['list', 'cards']) {
    let answers
    const desk = await stage(form, { ...SOON, layout, onLayout() {}, items: [post(1), post(3)], onRefresh: () => answers, decide() {} }), where = () => layout === 'list' ? $(desk.el, '.ui-desk-detail') : card(desk.el, 'p1')
    const look = () => [$(where(), '.ui-desk-late')?.textContent ?? null, $(where(), '.ui-actions-reason').textContent, $$(where(), '.ui-desk-actions .ui-action').map(node => words(node) + (off(node) ? ' off' : '')).join()]
    await desk.run(() => press(button(where(), 'approve')))
    const waiting = [null, 'Already decided. The queue has not answered yet.', 'Reject off,Approve off']
    assert.deepEqual(look(), waiting)
    // An older answer of the queue does not begin the time again.
    await desk.set({ items: [post(1), post(3)] })
    await over(desk)
    assert.deepEqual([look(), $(where(), '.ui-desk-late').getAttribute('role')], [[LATE, '', 'Reject,Approve again'], 'alert'])
    // No letter and no mark reaches it: a second decision is a press on a button that says so.
    for (const name of ['a', 'r', ' ']) await desk.run(() => key(desk.el, name))
    await desk.run(() => $(where(), '.r-check')?.click())
    if (layout === 'cards') {
      await desk.run(() => $(desk.el, '.ui-desk-all input').click())
      await desk.run(() => press(button(barOf(desk.el), 'approve')))
      assert.deepEqual(desk.seen.splice(1), ['approve p3@r1'], 'Select all leaves it out')
    }
    assert.deepEqual(desk.seen, ['approve p1@r1'])
    await desk.run(() => press(button(where(), 'approve')))
    assert.deepEqual(desk.seen, ['approve p1@r1', 'approve p1@r1'])
    assert.deepEqual(look(), waiting)
    await over(desk)
    assert.equal(look()[0], LATE)
    // The queue answers that it still waits: now it is an item like any other.
    answers = Promise.resolve([post(1)])
    await desk.run(() => press($(desk.el, '[aria-label=Refresh]')))
    assert.deepEqual(look(), [null, '', 'Reject,Approve'])
    await desk.run(() => key(desk.el, 'a'))
    assert.equal(desk.seen.length, 3)
  }
})

each('what the queue answers ends the sentence', async form => {
  for (const next of [[post(3)], [post(1, { revision: 'r2' }), post(3)], [post(1, { problem: 'It was not taken.' }), post(3)]]) {
    const desk = await stage(form, { ...SOON, items: [post(1), post(3)], decide() {} })
    await desk.run(() => press(button(desk.el, 'approve')))
    await over(desk)
    assert.equal(!!$(desk.el, '.ui-desk-late'), true)
    await desk.set({ items: next })
    assert.deepEqual([!!$(desk.el, '.ui-desk-late'), off(button(desk.el, 'approve')), words(button(desk.el, 'approve'))], [false, false, 'Approve'])
  }
})

each('a decision the host never answers ends too: the desk goes on, the text stays, and a late answer counts', async form => {
  let yes, no
  const start = async item => {
    const desk = await stage(form, { ...SOON, items: [item, post(3)], decide: () => new Promise((ok, bad) => { yes = ok; no = bad }) })
    return desk
  }
  const desk = await start(render(2))
  await desk.run(() => press(button(desk.el, 'reject')))
  await desk.run(() => write($(desk.el, 'textarea'), 'Too dark'))
  await desk.run(() => key($(desk.el, 'textarea'), 'Enter', { metaKey: true }))
  await over(desk)
  assert.deepEqual([desk.el.getAttribute('aria-busy'), $(desk.el, 'textarea').value, $(desk.el, 'textarea').readOnly, words(button(desk.el, ':send'))], [null, 'Too dark', false, 'Reject again'])
  assert.match($(desk.el, '.ui-desk-late').textContent, /“Reject” may have arrived/)
  await desk.run(() => key($(desk.el, 'textarea'), 'Enter', { metaKey: true }))
  assert.equal(desk.seen.length, 1, 'the key alone does not send it again')
  // The host says after all that it was not taken.
  await desk.run(() => no(new Error('The site said no.')))
  assert.deepEqual([$(desk.el, '.ui-desk-problem').textContent, !!$(desk.el, '.ui-desk-late'), $(desk.el, 'textarea').value], ['The site said no.', false, 'Too dark'])
  // Or that it was: the item waits for the queue again.
  const done = await start(post(1))
  await done.run(() => press(button(done.el, 'approve')))
  await over(done)
  await done.run(() => yes())
  assert.deepEqual([!!$(done.el, '.ui-desk-late'), off(button(done.el, 'approve')), $(done.el, '.ui-actions-reason').textContent], [false, true, 'Already decided. The queue has not answered yet.'])
  // An answer to the first decision says nothing about a second one.
  const twice = await start(post(1))
  await twice.run(() => press(button(twice.el, 'approve')))
  const first = no
  await over(twice)
  // The second one has time enough on a slow machine too.
  await twice.set({ answerSeconds: 60 })
  await twice.run(() => press(button(twice.el, 'approve')))
  await twice.run(() => first(new Error('Old.')), 0)
  assert.deepEqual([twice.seen.length, !!$(twice.el, '.ui-desk-problem'), twice.el.getAttribute('aria-busy')], [2, false, 'true'])
  // Undo without an answer does not lock the desk either.
  const undo = await stage(form, { ...SOON, undo: { text: 'Approved.' }, onUndo: () => new Promise(() => {}) })
  await undo.run(() => press(button(undo.el, ':undo')))
  assert.equal(off(button(undo.el, 'approve')), true)
  await over(undo)
  assert.deepEqual([$(undo.el, '.ui-desk-undo [role=alert]').textContent, off(button(undo.el, 'approve'))], ['Undo was not confirmed.', false])
})

each('store, changed 0: never says it was done, and the post can be decided again', async form => {
  let changed = 0
  for (const later of [false, true]) {
    changed = 0
    const desk = await stage(form, { decide: () => { const answer = { changed }; return later ? Promise.resolve(answer) : answer } })
    await desk.run(() => press(button(desk.el, 'approve')))
    assert.deepEqual([$(desk.el, '.ui-desk-problem').textContent, off(button(desk.el, 'approve'))], ['Decision was not confirmed.', false])
    assert.doesNotMatch(desk.el.textContent, DONE)
    changed = 1
    await desk.run(() => press(button(desk.el, 'approve')))
    assert.deepEqual([!!$(desk.el, '.ui-desk-problem'), off(button(desk.el, 'approve'))], [false, true])
  }
})

each('while an Undo is open the host decides: the decisions it passes disabled are locked, and Undo works', async form => {
  const why = 'Take back the last decision or wait until it is sent.', lock = { disabled: true, why }, undone = []
  for (const layout of ['list', 'cards']) {
    const undo = { id: 'u', text: 'Approved “Sample post 0”.' }, desk = await stage(form, { layout, onLayout() {}, items: [post(1), post(3)], undo, onUndo(was) { undone.push(was.id) } })
    assert.equal(off(button(desk.el, 'approve')), false, 'the desk itself locks nothing')
    await desk.set({ items: [1, 3].map(n => post(n, { decisions: [reject(lock), approve(lock)] })) })
    for (const name of ['a', 'r']) await desk.run(() => key(desk.el, name))
    await desk.run(() => press(button(desk.el, 'approve')))
    assert.deepEqual([desk.seen, $(desk.el, '.ui-actions-reason').textContent, off(button(desk.el, ':undo'))], [[], why, false])
    await desk.run(() => press(button(desk.el, ':undo')))
  }
  assert.deepEqual(undone, ['u', 'u'])
  assert.match(readFileSync(new URL('./ui/lib/review.d.ts', import.meta.url), 'utf8'), /While an Undo is open the host decides whether other items can be decided: the desk itself locks nothing/)
})

each('many items: a step draws two rows, and marking all works each decision out once', async form => {
  // Items that count how often they are read. What is not read is not drawn again.
  let reads = 0
  const counted = n => { const { decisions, ...item } = post(n); return Object.defineProperties(item, { age: { get() { reads++; return n + 'm' }, enumerable: true }, decisions: { get() { reads++; return decisions }, enumerable: true } }) }
  const items = Array.from({ length: 100 }, (_, i) => counted(i + 1)), list = await stage(form, { items })
  const ages = []
  for (const item of items) { const { age } = Object.getOwnPropertyDescriptors(item); Object.defineProperty(item, 'age', { ...age, get() { ages.push(item.id); return '1m' } }) }
  await list.run(() => key(list.el, 'ArrowDown'))
  assert.deepEqual([...new Set(ages)].sort(), ['p1', 'p2'])
  // A box that is pressed while nothing can be marked is drawn back, though its row did not change.
  await list.set({ locked: 'Wait' })
  await list.run(() => $(list.el, '.ui-item-check > input').click())
  assert.equal($(list.el, '.ui-item-check > input').checked, false)
  const cards = await stage(form, { layout: 'cards', onLayout() {}, items: Array.from({ length: 100 }, (_, i) => counted(i + 1)) })
  // What is read on a card, its text and its picture, is not drawn again for a mark.
  let texts = 0
  await cards.set({ items: Array.from({ length: 100 }, (_, i) => Object.defineProperty(counted(i + 1), 'text', { get() { texts++; return 'Text' }, enumerable: true })) })
  reads = texts = 0
  await cards.run(() => $(cards.el, '.ui-desk-all input').click())
  assert.equal($$(cards.el, '.ui-desk-card .r-check:checked').length, 100)
  assert.equal(reads < 100 * 60, true, reads + ' reads for 100 cards')
  assert.equal(texts, 0)
  assert.equal(new Set($$(cards.el, '.ui-desk-card [data-action=approve]').map(node => node.textContent)).size, 1)
})

each('a press on the box of a row marks it and opens nothing', async form => {
  const went = [], desk = await stage(form, { items: [post(1), post(3), post(5)], onCurrent: id => went.push(id) }), box = at => $$(desk.el, '.ui-item-check > input')[at]
  went.length = 0
  await desk.run(() => press($$(desk.el, '.ui-item-check')[1]))
  assert.deepEqual([box(1).checked, $(desk.el, 'h2').textContent, went], [true, 'Sample post 1', []])
  // The buttons say that they act on the marked one, and send that.
  assert.deepEqual($$(desk.el, '.ui-desk-actions .ui-action').map(words), ['Reject · 1 marked', 'Approve · 1 marked'])
  await desk.run(() => press(button(desk.el, 'approve')))
  assert.deepEqual(desk.seen, ['approve p3@r1'])
})

test('the colour of the current and the marked rows is not covered, and the measured filter bar cannot be scrolled to', () => {
  const css = styles()
  assert.match(css, /\.ui-item-row\[data-current\] \{ --ui-item-on: transparent \}/)
  // A marked row is lighter than the current one, and the current one looks the same with a mark: no second layer over it.
  assert.match(css, /\.ui-item-row\[data-selected\]:not\(\[data-current\]\) \{ background: color-mix\(in srgb, var\(--ui-accent\) 10%, transparent\) \}/)
  assert.doesNotMatch(css, /(input:checked\)|\[data-selected\])[^{]*\{ --ui-item-on/)
  assert.match(css, /forced-colors: active\) \{ \.ui-desk-list \.ui-item-row\[data-current\] \{ outline: 2px solid Highlight/)
  assert.match(css, /prefers-contrast: more\) \{ \.ui-desk-list \.ui-item-row\[data-current\] \{ outline: 1px solid var\(--ui-link\)/)
  // The kind of an item is text to read, not a quiet note.
  assert.match(css, /\.ui-desk-list \.ui-item-status \{[^}]*color: var\(--ui-ink\)/)
  assert.match(css, /\[data-menu\] > \.ui-segment-bar \{ position: absolute; inset-inline-end: 0;/)
})

each('a running decision says so on its button', async form => {
  const desk = await stage(form, { onDecide: () => new Promise(() => {}) })
  await desk.run(() => button(desk.el, 'approve').click())
  assert.deepEqual($$(desk.el, '.ui-desk-actions .ui-action').map(node => [node.dataset.action, node.getAttribute('aria-busy'), node.getAttribute('aria-disabled')]), [['reject', null, 'true'], ['approve', 'true', 'true']])
})

test('the words of the desk come with the desk, also those that were set before it was loaded', async () => {
  // A module of its own for each load, so that the desk is not there yet.
  const fresh = mkdtempSync(join(tmpdir(), 'remixxx-words-'))
  try {
    cpSync(new URL('./ui/lib/', import.meta.url), join(fresh, 'lib'), { recursive: true })
    const get = name => import(pathToFileURL(join(fresh, 'lib', name)).href), words = await get('labels.js')
    assert.equal(Object.keys(words.labels()).some(name => /^review/.test(name)), false, 'no other entry carries them')
    words.setLabels({ reviewUndo: 'Zurücknehmen', reviewWhy: undefined, cancel: 'Abbrechen', unknown: 'x' })
    await get('review.js')
    const now = words.labels()
    assert.deepEqual([now.reviewUndo, now.reviewWhy('x'), now.cancel, now.reviewMarked(3), 'unknown' in now, Object.isFrozen(now)], ['Zurücknehmen', 'Why it is here: x', 'Abbrechen', '3 marked', false, true])
    words.setLabels({ reviewUndo: undefined })
    assert.equal(words.labels().reviewUndo, 'Undo')
    // Every word of the types is there.
    const typed = [...readFileSync(new URL('./ui/lib/labels.d.ts', import.meta.url), 'utf8').matchAll(/^  (review\w*)[:(]/gm)].map(found => found[1])
    assert.deepEqual(typed.filter(name => !(name in now)), [])
    assert.equal(typed.length > 30, true)
  } finally { rmSync(fresh, { recursive: true, force: true }) }
})

test('the React form is an entry of its own: react-shell does not hold the desk', () => {
  const lib = file => readFileSync(new URL('./ui/lib/' + file, import.meta.url), 'utf8')
  assert.deepEqual(JSON.parse(lib('package.json')).exports['./react-review'], { types: './react-review.d.ts', default: './react-review.js' })
  assert.match(lib('react-review.js'), /^"use client"/)
  assert.equal(/ReviewDesk|\/review\.js/.test(lib('react-shell.js') + lib('react-shell.d.ts')), false)
  // It draws its menu itself and takes nothing from the other React entries.
  assert.deepEqual([...lib('react-review.js').matchAll(/from "([^"]+)"/g)].map(match => match[1]), ['react', './core.js', './menu.js', './review.js'])
})

each('right to left: a handle, tags, sizes and the key of Undo keep their order', async form => {
  const desk = await stage(form, { items: [post(1, { maker: { handle: 'writer' }, tags: ['sample', 'spring'], picture: { src: 'data:,', note: '3:4 · 360 × 480' } })], undo: { text: 'Approved.' }, onUndo() {} })
  assert.equal($(desk.el, '.ui-desk-copy strong').getAttribute('dir'), 'auto')
  assert.deepEqual($$(desk.el, '.ui-desk-copy bdi').map(words), ['#sample', '#spring'])
  assert.match($(desk.el, '.ui-desk-copy').textContent, /#sample #spring/)
  // Isolated inside its line, which stays at the start side.
  assert.equal($(desk.el, '.ui-desk-media > .ui-desk-quiet > bdi').textContent, '3:4 · 360 × 480')
  assert.deepEqual([$(desk.el, '.ui-desk-undo kbd').textContent, $(desk.el, '.ui-desk-undo kbd').getAttribute('dir')], ['⌘Z', 'ltr'])
})

test('right to left: the box of a row and the text of the Undo bar stand at the start side', () => {
  const css = styles(), rule = start => css.slice(css.indexOf('\n' + start)).split('}')[0]
  assert.match(rule('.ui-desk-undo {'), /padding-inline: 16px 5px;/)
  assert.match(rule('.ui-items.ui-desk-list .ui-item-row > .ui-item-check:not(.z) {'), /inset-inline: 4px auto;/)
  // No value for four sides that differs between left and right.
  for (const [, right, left] of css.matchAll(/(?:inset|margin|padding): [^\s;}]+ ([^\s;}]+) [^\s;}]+ ([^\s;}]+)/g)) assert.equal(right, left)
  // What a transform moves has the other sign there.
  assert.match(css, /:dir\(rtl\)[^{]*\.ui-item-lead > svg \{ transform: translate\(-14px, 4px\) \}/)
})

test('the example of the explorer shows every control of the desk, also the one that reads the queue again', () => {
  const code = partCode('review')
  for (const name of ['filters', 'onLayout', 'onRefresh', 'onOpen', 'onUndo', 'onAsk', 'onDecide', 'unseen']) assert.ok(new RegExp('\\b' + name + '\\b').test(code), name)
})

test('the example of the explorer holds a decision while Undo is offered, and the next one sends it', { skip }, async () => {
  // jsdom has no modal dialogs.
  globalThis.Image = w.Image
  Object.assign(w.HTMLDialogElement.prototype, { showModal() { this.setAttribute('open', '') }, close() { this.removeAttribute('open') } })
  const { matches } = w.Element.prototype
  w.Element.prototype.matches = function (selector) { return selector === ':modal' ? this.hasAttribute('open') : matches.call(this, selector) }
  const box = root().appendChild(doc.createElement('div'))
  partExamples.review.run(box)
  const el = $(box, '.ui-desk'), said = () => $$(box, '[role=status]').at(-1).textContent, bar = () => $(el, '.ui-desk-undo-text')?.textContent
  const open = name => press($$(el, '.ui-item-whole').find(row => row.getAttribute('aria-label').startsWith(name)))
  made.push(el)
  await tick()
  key(el, 'a'); await tick()
  assert.deepEqual([bar(), said()], ['Approved “Spring menu 1”. Goes out in a moment.', 'Nothing decided'])
  press(button(el, ':undo')); await tick()
  assert.deepEqual([!!bar(), said(), rowsOf(el)[0]], [false, 'Taken back. Nothing was sent.', 'Spring menu 1, bakery.example'])
  open('Spring menu 1'); await tick()
  key(el, 'a'); await tick()
  open('Harbor walk 9'); await tick()
  key(el, 'a'); await tick()
  assert.deepEqual([bar(), said()], ['Approved “Harbor walk 9”. Goes out in a moment.', 'Sent: approve p0'])
  press(button(el, ':undo')); await tick()
  // A render that was not seen, here because the test has no pictures, is asked about, and Cancel leaves it.
  open('Opening hours 2'); await tick()
  key(el, 'a'); await tick()
  const ask = $(doc, '.ui-confirm')
  assert.match(ask.textContent, /Publish “Opening hours 2”\?[^]*Its picture was not in view yet\./)
  assert.equal($$(ask, 'img').length, 1)
  press($(ask, '.ui-confirm-cancel')); await tick()
  assert.deepEqual([!!bar(), said(), rowsOf(el).includes('Opening hours 2, garden.example')], [false, 'Taken back. Nothing was sent.', true])
})

each('cards: one that the browser does not lay out takes no part in the look of a running decision', async form => {
  const desk = await stage(form, { layout: 'cards', onLayout() {}, onDecide: () => new Promise(() => {}) }), far = (id, skipped) => {
    // jsdom has no such event of its own.
    const event = new w.Event('contentvisibilityautostatechange', { bubbles: true })
    event.skipped = skipped
    card(desk.el, id).dispatchEvent(event)
  }
  const marks = () => $$(desk.el, '.ui-desk-card').map(node => node.hasAttribute('data-far'))
  far('p3', true)
  assert.deepEqual(marks(), [false, false, true])
  // Another drawing leaves the mark, and the card that comes into view loses it.
  await desk.run(() => button(card(desk.el, 'p1'), 'approve').click())
  assert.deepEqual([marks(), desk.el.hasAttribute('data-running')], [[false, false, true], true])
  far('p3', false)
  assert.deepEqual(marks(), [false, false, false])
  assert.match(styles(), /\.ui-desk\[data-running\] \.ui-desk-card:not\(\[data-busy\], \[data-far\]\) > \.ui-desk-actions \{ opacity: \.5/)
})
