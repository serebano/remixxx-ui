import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// A copy of the library beside the tools, so that its React entry finds React.
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-pick-list-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done))
async function page() {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = globalThis.document
  globalThis.document = window.document
  return { window, main: window.document.querySelector('main'), close() { globalThis.document = old } }
}

test('pickList shows rows to tick, their lines and children, and the host owns each tick', { skip }, async () => {
  const env = await page()
  try {
    const { pickList } = await load('pick-list')
    const heard = []
    const items = [
      { id: 'a', text: 'First post', lines: ['Travel'], checked: true, label: 'First post, with 1 reply', children: [{ id: 'a1', text: 'A reply', lines: ['Changed on this Mac since'] }] },
      { id: 'b', text: 'Second post', checked: false, disabled: true, why: 'It does not fit.' },
      { id: 'old', text: 'Sent in the earlier try', tick: false, quiet: true },
    ]
    const view = pickList({ label: 'Posts of this Mac', items, onToggle: (id, on) => heard.push([id, on]) })
    env.main.append(view)
    // The frame itself takes the keyboard: the rows after the last box are reached by scrolling with the keys.
    assert.deepEqual([view.getAttribute('role'), view.getAttribute('aria-label'), view.getAttribute('tabindex')], ['group', 'Posts of this Mac', '0'])
    assert.match(read('pick-list.css'), /\.ui-pick:focus-visible \{ outline: 2px solid/)
    assert.deepEqual([...view.querySelectorAll('.ui-pick-row')].map(r => [r.tagName, r.dataset.id, r.hasAttribute('data-child'), r.hasAttribute('data-indent'), r.querySelector('.ui-pick-text').textContent]),
      [['LABEL', 'a', false, false, 'First post'], ['DIV', 'a1', true, true, '↳ A reply'], ['LABEL', 'b', false, false, 'Second post'], ['DIV', 'old', false, true, 'Sent in the earlier try']])
    const [a, b] = view.querySelectorAll('input[type=checkbox]')
    assert.equal(view.querySelectorAll('input').length, 2)
    assert.deepEqual([a.checked, a.getAttribute('aria-label'), b.checked, b.getAttribute('aria-disabled'), b.disabled], [true, 'First post, with 1 reply', false, 'true', false])
    assert.equal(view.ownerDocument.getElementById(b.getAttribute('aria-describedby')).textContent, 'It does not fit.')
    assert.deepEqual([...view.querySelectorAll('.ui-pick-line')].map(n => n.textContent), ['Travel', 'Changed on this Mac since', 'It does not fit.'])
    // A press tells the host and changes nothing by itself; a locked box tells nothing.
    a.click()
    b.click()
    assert.deepEqual([heard.splice(0), a.checked, b.checked], [[['a', false]], true, false])
    view.update({ items: items.map(item => item.id === 'a' ? { ...item, checked: false } : item) })
    await tick()
    assert.equal(view.querySelector('input').checked, false)
    // A list to read has no boxes and can be scrolled by keys.
    const plain = pickList({ label: 'Posts', items, selectable: false, height: 120 })
    env.main.append(plain)
    assert.deepEqual([plain.querySelectorAll('input').length, plain.getAttribute('tabindex'), plain.style.maxBlockSize, plain.querySelector('[data-indent]')], [0, '0', '120px', null])
  } finally { env.close() }
  const css = read('pick-list.css')
  assert.match(css, /\.ui-pick \{[^}]*max-block-size: 260px; overflow-y: auto/)
  assert.match(css, /\.ui-pick-row \{[^}]*content-visibility: auto; contain-intrinsic-size: auto 26px/)
  assert.match(css, /\.ui-pick-picture \{[^}]*inline-size: 96px; block-size: 72px/)
  assert.doesNotMatch(css, /animation|transition/)
  assert.doesNotMatch(read('pick-list.js'), /setTimeout|setInterval|requestAnimationFrame/)
})

test('pickList asks for a picture when its place comes into view, twenty at most, each once, and the next after those came', { skip }, async () => {
  const env = await page()
  try {
    const watchers = []
    env.window.IntersectionObserver = class { constructor(run, options) { this.run = run; this.options = options; this.seen = new Set; watchers.push(this) } observe(node) { this.seen.add(node) } unobserve(node) { this.seen.delete(node) } disconnect() { this.seen.clear() } }
    const { pickList } = await load('pick-list')
    const asked = []
    let items = Array.from({ length: 30 }, (_, i) => ({ id: 'p' + i, text: 'Post ' + i, picture: true }))
    items.push({ id: 'none', text: 'No picture' }, { id: 'gone', text: 'Lost', picture: 'missing' })
    const view = pickList({ label: 'Posts', items, onPicture: ids => { asked.push(ids) } })
    env.main.append(view)
    await tick()
    const watch = watchers[0]
    assert.equal(watch.options.root, view)
    assert.equal(watch.seen.size, 30, 'only the places that wait for a picture are watched')
    assert.equal(view.querySelectorAll('.ui-pick-picture').length, 30)
    assert.equal([...view.querySelectorAll('.ui-pick-line')].at(-1).textContent, 'With its picture, which can’t be shown now')
    assert.deepEqual(asked, [], 'nothing is asked for before a place is in view')
    // Twenty-five come into view at once: twenty are asked for, the rest wait.
    const into = n => watch.run([...watch.seen].slice(0, n).map(target => ({ target, isIntersecting: true })))
    into(25)
    assert.deepEqual([asked.length, asked[0].length, asked[0][0], asked[0][19]], [1, 20, 'p0', 'p19'])
    // Some come, one is missing: the rest of the queue is asked for, and none twice.
    items = items.map((item, i) => i < 19 ? { ...item, src: 'data:image/png;base64,AAAA', pictureLabel: 'Picture of post ' + i } : i === 19 ? { ...item, picture: 'missing' } : item)
    view.update({ items })
    await tick()
    assert.deepEqual([asked.length, asked[1]], [2, ['p20', 'p21', 'p22', 'p23', 'p24']])
    assert.deepEqual([view.querySelectorAll('img').length, view.querySelector('img').alt, view.querySelector('img').closest('.ui-pick-picture').hasAttribute('data-picture')], [19, 'Picture of post 0', false])
    view.update({ items: [...items] })
    await tick()
    assert.equal(asked.length, 2, 'the same render asks for nothing again')
    view.dispose?.()
    view.remove()
  } finally { env.close() }
})

test('pickList goes on after the promise of the host has settled, and PickList is its React form', { skip }, async () => {
  const env = await page()
  try {
    const watchers = []
    env.window.IntersectionObserver = class { constructor(run) { this.run = run; this.seen = new Set; watchers.push(this) } observe(node) { this.seen.add(node) } unobserve(node) { this.seen.delete(node) } disconnect() {} }
    const { pickList } = await load('pick-list')
    const asked = []
    let done
    const items = Array.from({ length: 4 }, (_, i) => ({ id: 'p' + i, text: 'Post ' + i, picture: true }))
    const view = pickList({ label: 'Posts', items, batch: 2, onPicture: ids => { asked.push(ids); return new Promise(ok => { done = ok }) } })
    env.main.append(view)
    await tick()
    watchers[0].run([...watchers[0].seen].map(target => ({ target, isIntersecting: true })))
    assert.deepEqual(asked, [['p0', 'p1']])
    done()
    await tick()
    assert.deepEqual(asked, [['p0', 'p1'], ['p2', 'p3']])
    const status = await load('react-status')
    assert.equal(typeof status.PickList, 'function')
  } finally { env.close() }
})
