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
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-review-card-'))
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

test('the review card keeps the lines of what is approved, lets them be selected and keeps its buttons in reach', { skip }, async () => {
  const env = await page()
  try {
    const { reviewCard } = await load('desktop')
    const picked = []
    const long = ['- path: notes/setup.md', '- mode: replace', '- content: ' + 'x'.repeat(4000)].join('\n')
    const card = reviewCard('Write file', long, [{ label: 'Decline', value: 'no' }, { label: 'Approve', value: 'yes', tone: 'primary' }], value => picked.push(value))
    env.main.append(card)
    assert.equal(card.dataset.component, 'ReviewCard')
    assert.deepEqual([...card.children].map(el => el.tagName + '.' + el.className), ['STRONG.rd-title', 'SMALL.rd-review-summary', 'DIV.rd-actions'])
    const summary = card.querySelector('.rd-review-summary')
    // The text is the text: every line break is kept and nothing is read as markup.
    assert.equal(summary.textContent, long)
    assert.equal(summary.children.length, 0)
    // A long one can be scrolled with the keyboard and says what it is.
    assert.deepEqual([summary.tabIndex, summary.getAttribute('role'), summary.getAttribute('aria-label')], [0, 'group', 'Details of Write file'])
    card.querySelectorAll('button')[1].click()
    assert.deepEqual(picked, ['yes'])
    const short = reviewCard('Update', 'One line.', [], () => {}).querySelector('.rd-review-summary')
    assert.deepEqual([short.hasAttribute('tabindex'), short.hasAttribute('role')], [false, false])
  } finally { env.close() }
})

test('only the summary of a review card keeps lines and scrolls, not every detail', () => {
  const css = read('desktop.css')
  assert.match(css, /\.rx2 \.rd-review-summary \{[^}]*max-block-size: min\(40vh, 216px\); overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; -webkit-user-select: text; user-select: text/)
  assert.doesNotMatch(css, /\.rx2 small \{[^}]*pre-wrap/)
})
