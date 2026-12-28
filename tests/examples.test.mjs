import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'

const root = new URL('../', import.meta.url)
const read = name => readFileSync(new URL(name, root), 'utf8')
const { JSDOM } = createRequire(new URL('site/ui-checks/package.json', root))('jsdom')
const docs = read('README.md')
const pkg = JSON.parse(read('site/ui/lib/package.json'))

test('the overview uses the real archive, one title, and the approved two marks', () => {
  const html = read('assets/overview.html').replaceAll('@@VERSION@@', pkg.version)
  const dom = new JSDOM(html, { url: 'https://example.invalid/components/' })
  const doc = dom.window.document
  assert.equal(doc.querySelectorAll('main').length, 1)
  assert.equal(doc.querySelectorAll('h1').length, 1)
  assert.equal(doc.querySelectorAll('.brand svg circle[fill="#ff2056"]').length, 2)
  assert.equal(doc.querySelectorAll('g,svg').length, 4)
  assert.equal(doc.querySelector('.intro').lastElementChild.id, 'actions')
  assert.equal(doc.querySelector('.intro').lastElementChild.nextSibling.textContent.trim(), '')
  assert(doc.querySelector('#overview > .stage #plot'))
  assert(doc.querySelector('main > footer'))
  const filename = 'remixxx-ui-' + pkg.version + '.tgz'
  assert.equal(doc.getElementById('archive').href, 'https://example.invalid/components/' + filename)
  assert.equal(doc.getElementById('archive').download, filename)
  assert(!doc.querySelector('#examples'), 'Reserve #examples for the explorer')
  assert(!html.includes('@@'))
  dom.window.close()
})

test('the Quick Start installs the local artifact and links to actual API entries', () => {
  assert(docs.includes('npm pack ./site/ui/lib'))
  assert(docs.includes('npm install ./remixxx-ui-' + pkg.version + '.tgz'))
  assert(!/npm (?:install|i) @remixxx\/ui/.test(docs))
  for (const [, suffix = ''] of docs.matchAll(/(?:import |from )'@remixxx\/ui([^']*)'/g)) {
    assert(Object.hasOwn(pkg.exports, '.' + suffix), suffix)
  }
  for (const [, file] of docs.matchAll(/\]\(([^)]+)\)/g)) {
    if (!file.startsWith('https://') && !file.startsWith('http://127.0.0.1:')) {
      assert(statSync(new URL(file, root)).isFile(), file)
    }
  }
  assert.equal(pkg.license, 'MIT')
  assert.equal(read('site/ui/lib/LICENSE.md'), read('LICENSE'))
})

test('the agent prompt is a single complete, offline-aware instruction', () => {
  const body = docs.split('## Use Remixxx UI with any coding agent\n')[1].split('\n## ')[0]
  assert.equal(body.match(/^```/gm)?.length, 2)
  const prompt = body.match(/^```text\n([^`]+)\n```$/m)?.[1]
  assert(prompt)
  for (const phrase of ['https://github.com/serebano/remixxx-ui-web', 'https://ui.remi.xxx/', 'Quick Start',
    'version', 'exports', 'offline', 'stack', 'CSS tokens', 'accessible names', 'keyboard',
    'Do not assume an npm registry release', 'build', 'tests', 'Summarize']) assert(prompt.includes(phrase), phrase)
  assert.doesNotMatch(prompt, /TODO|\{\{|___|<[^>]+>/)
})

test('local browser files work with the DOM and preserve keyboard selection', async t => {
  const page = new URL('examples/index.html', root)
  const { window } = new JSDOM(readFileSync(page, 'utf8'))
  t.after(() => window.close())
  const { document } = window
  for (const name of ['window','document','Node','HTMLElement','AbortController','getComputedStyle']) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name)
    Object.defineProperty(globalThis, name, { value: window[name], configurable: true })
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name])
  }
  assert.equal(new URL(document.querySelector('link').getAttribute('href'), page).href, new URL('site/ui/lib/ui.css', root).href)
  const modulePath = document.querySelector('script[type=module]').textContent.match(/import \{ button \} from '([^']+)'/)[1]
  const path = new URL(modulePath, page)
  assert.equal(path.href, new URL('site/ui/lib/index.js', root).href)
  const { button } = await import(path)
  const host = document.querySelector('main.rx2')
  const output = document.createElement('output')
  const next = button('Continue', { tone: 'primary', onPress: () => { output.textContent = 'Ready' } })
  host.append(next, output)
  assert.equal(output.textContent, '')
  next.click()
  assert.equal(output.textContent, 'Ready')

  const { segmentBar } = await import('../site/ui/lib/segment-bar.js')
  const bar = segmentBar({
    label: 'View', value: 'a',
    items: [{ label: 'First', value: 'a' }, { label: 'Second', value: 'b' }],
    onChange: value => bar.update({ value })
  })
  host.append(bar)
  const [a, b] = bar.querySelectorAll('[role=radio]')
  a.focus()
  a.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(document.activeElement, b)
  await Promise.resolve() // The controlled component batches updates in a microtask.
  assert.equal(b.getAttribute('aria-checked'), 'true')
  assert.equal(a.getAttribute('aria-checked'), 'false')
  bar.dispose()
})
