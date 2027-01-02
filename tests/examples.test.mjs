import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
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

test('the Quick Start installs by package name, no command names an archive, and it links to actual API entries', async () => {
  const { installs, name } = await import('../site/ui/install.mjs')
  const { stale } = await import('../site/ui-checks/install-docs.mjs')
  assert.deepEqual(stale(false), [], 'run node site/ui-checks/install-docs.mjs --fix')
  assert.deepEqual(installs(), [['npm', 'npm install ' + name], ['pnpm', 'pnpm add ' + name], ['yarn', 'yarn add ' + name], ['bun', 'bun add ' + name]])
  assert.equal(name, pkg.name)
  for (const [, command] of installs()) assert(docs.includes(command), command)
  // Every text a person or an agent reads: a command of a package manager never names an archive or its address.
  const command = /\b(?:npm (?:install|i|add)|pnpm (?:add|install|i)|yarn add|bun (?:add|install|i))\b[^\n`'"<]*/g
  const folder = (path, keep) => readdirSync(new URL(path, root)).filter(keep).map(file => path + file)
  const texts = ['README.md', 'AGENTS.md', 'API.md', 'CONTRIBUTING.md', 'site/ui/lib/README.md', 'site/ui/lib/package.json', 'site/ui/latest.json', 'site/ui/index.html', 'assets/overview.html',
    ...folder('examples/', file => /\.(html|md|js)$/.test(file)), ...folder('site/ui/', file => /\.(m?js|html)$/.test(file))]
  for (const file of texts) {
    for (const [line] of read(file).matchAll(command)) assert.doesNotMatch(line, /\.tgz|https?:\/\//, file + ': ' + line)
  }
  assert.match('npm install https://example.invalid/kit-1.0.0.tgz'.match(command)[0], /\.tgz/, 'the check sees such a command')
  assert.doesNotMatch(docs, /names the address of the package/)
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

test('every shown example imports by package name, through an entry the package really exports', async () => {
  const { partCode, partExamples } = await import('../site/ui/parts-examples.js')
  const { examples, snippet } = await import('../site/ui/catalog.mjs')
  const { agentDemos, agentSnippet, languages } = await import('../site/ui/agent-examples.js')
  const { importMap } = await import('../site/ui/install.mjs')
  const shown = new Map([['import map', importMap], ['examples/index.html', read('examples/index.html')]])
  for (const [id, part] of Object.entries(partExamples)) {
    shown.set('part ' + id, partCode(id))
    if (part.react) shown.set('react ' + id, part.react)
  }
  for (const name of Object.keys(examples)) shown.set('snippet ' + name, snippet(name))
  for (const { value } of languages) for (const key of Object.keys(agentDemos)) shown.set('agent ' + value + ' ' + key, agentSnippet(key, value))
  for (const name of ['README.md', 'site/ui/lib/README.md', 'AGENTS.md', 'CONTRIBUTING.md']) {
    let n = 0
    for (const [, lang, body] of read(name).matchAll(/^```(\w*)\n([\s\S]*?)^```$/gm)) if (/^(js|jsx|ts|tsx|html|mjs)$/.test(lang)) shown.set(name + ' block ' + ++n, body)
  }
  // The samples of the first page and of the explorer's start page, as they stand in their sources.
  for (const name of ['assets/overview.js', 'site/ui/views.js', 'site/ui/explorer.js']) {
    let n = 0
    for (const [text] of read(name).matchAll(/(["'`])import '@remixxx\/ui(?:\\.|(?!\1)[\s\S])*\1/g)) shown.set(name + ' sample ' + ++n, text.replaceAll('\\n', '\n'))
  }
  assert(shown.size > 300, 'the shown examples were found: ' + shown.size)
  const exported = new Map(), seen = new Set()
  for (const [where, code] of shown) {
    assert.doesNotMatch(code, /lib\/ui\.css["']?\s*(?:and|,)|Include lib\//, where)
    for (const [, names, from] of code.matchAll(/(?:^|[\n;>])\s*import\s+(?:([^'"\n]*?)\s+from\s+)?['"]([^'"\n]+)['"]/g)) {
      assert.doesNotMatch(from, /^[./]/, where + ' imports a file by its path: ' + from)
      if (!from.startsWith('@remixxx/ui')) continue
      const entry = pkg.exports['.' + from.slice('@remixxx/ui'.length)]
      assert(entry, where + ': the package does not export ' + from)
      const file = typeof entry === 'string' ? entry : entry.default
      assert(file && statSync(new URL('site/ui/lib/' + file, root)).isFile(), where + ': ' + from)
      if (typeof entry !== 'string') assert(statSync(new URL('site/ui/lib/' + entry.types, root)).isFile(), where + ': types of ' + from)
      seen.add(from)
      const named = names?.match(/\{([^}]*)\}/)?.[1]
      if (!named || names.trim().startsWith('type ') || file.includes('react')) continue
      if (!exported.has(file)) exported.set(file, await import('../site/ui/lib/' + file).then(Object.keys, () => null))
      const has = exported.get(file)
      if (has) for (const part of named.split(',')) {
        const name = part.trim().split(/\s+as\s+/)[0].replace(/^type\s+/, '')
        if (name && !part.trim().startsWith('type ')) assert(has.includes(name), where + ': ' + from + ' has no ' + name)
      }
    }
  }
  assert(seen.has('@remixxx/ui') && seen.has('@remixxx/ui/ui.css') && seen.has('@remixxx/ui/react'), [...seen].join(' '))
})

test('the agent prompt is a single complete, offline-aware instruction', () => {
  const body = docs.split('## Use Remixxx UI with any coding agent\n')[1].split('\n## ')[0]
  assert.equal(body.match(/^```/gm)?.length, 2)
  const prompt = body.match(/^```text\n([^`]+)\n```$/m)?.[1]
  assert(prompt)
  for (const phrase of ['https://github.com/serebano/remixxx-ui', 'https://ui.remi.xxx/', 'Quick Start',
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
  // The page imports by package name; its import map says where the name leads.
  const specifier = document.querySelector('script[type=module]').textContent.match(/import \{ button \} from '([^']+)'/)[1]
  assert.equal(specifier, '@remixxx/ui')
  const path = new URL(JSON.parse(document.querySelector('script[type=importmap]').textContent).imports[specifier], page)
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
