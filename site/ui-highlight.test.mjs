import test from 'node:test'
import assert from 'node:assert/strict'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { blockSource } from './ui/lib/code-block.js'
import { infer, languageOf, languageName, sourceLine } from './ui/lib/source.js'
import { syntax } from './ui/syntax.mjs'
import { partCode, partExamples } from './ui/parts-examples.js'
import { examples, snippet } from './ui/catalog.mjs'
import { agentDemos, agentSnippet, languages } from './ui/agent-examples.js'

const plain = words => words.map(w => typeof w === 'string' ? w : w.text).join('')
const tags = node => node.children.flatMap(el => [el.dataset.code, ...tags(el)]).filter(Boolean)
function setup() {
  const { document } = tinyDom()
  document.createDocumentFragment = () => document.createElement('fragment')
  globalThis.document = document
}

test('CodeBlock preserves static examples, offsets, Unicode and trailing empty lines', async () => {
  setup()
  async function check(id, text) {
    const ranges = await syntax(id, text)
    assert.ok(ranges?.length, id)
    const { code } = blockSource(text, 'example.js', { tokens: Promise.resolve(ranges), diff: false })
    assert.equal(code.textContent, text)
    await Promise.resolve()
    assert.equal(code.textContent, text)
    assert.ok(tags(code).length > 0, id)
    assert.equal(await syntax(id, text + ' '), null)
  }
  for (const [id, part] of Object.entries(partExamples)) {
    await check('part/' + id, partCode(id))
    if (part.react) await check('react/' + id, part.react)
  }
  for (const id of Object.keys(examples)) await check('inspect/' + id, snippet(id))
  for (const { value: language } of languages) for (const id of Object.keys(agentDemos)) await check('agent/' + language + '/' + id, agentSnippet(id, language))
  const text = '\nconst city = "🎨<button>"\r\n\n'
  const { code, label } = blockSource(text, 'view.tsx')
  assert.equal(label, 'TSX')
  assert.equal(code.textContent, text)
  assert.ok(tags(code).includes('string'))
})

test('Missing, rejected, malformed and obsolete syntax never replaces readable source', async () => {
  setup()
  const text = '🎨<a onclick="bad()">'
  for (const map of [null, {}, [[1, 2, 'fn']], [[0, 1, 'fn']], [[0, 9999, 'kw']], [[0, 2, 'kw'], [0, 2, 'tag']], [[0, 2, '__proto__']], [[0, 2, 'fn'], [0, 0, 'tag']]]) {
    const { code } = blockSource(text, 'file.jsx', { tokens: Promise.resolve(map) })
    await Promise.resolve()
    assert.equal(code.textContent, text)
    assert.deepEqual(tags(code), [])
  }
  const failed = blockSource(text, 'file.jsx', { tokens: Promise.reject(new Error('missing')) }).code
  const stale = blockSource(text, 'file.jsx', { tokens: Promise.resolve([[0, 2, 'fn']]) }).code
  stale.textContent = 'edited'
  await Promise.resolve()
  assert.equal(failed.textContent, text)
  assert.equal(stale.textContent, 'edited')
})

test('The editor carries comments and strings, leaves long lines alone and recognises CSS variables', () => {
  const multiline = sourceLine('  /* comment', 'css')
  const css = '   end */ color: var(--ui-text); width: 12.5px'
  const { words, state } = sourceLine(css, 'css', multiline.state)
  assert.equal(plain(words), css)
  assert.equal(state, undefined)
  assert.deepEqual(words.filter(w => w.kind).map(w => w.kind), ['comment', 'variable', 'name', 'string', 'variable', 'value'])
  const line = '/*'.repeat(2501)
  assert.deepEqual(sourceLine(line, 'css').words, [line])
  const python = sourceLine('"""Start', 'py')
  assert.equal(sourceLine('end"""', 'py', python.state).words[0].kind, 'string')
  assert.equal(infer('@remixxx/ui/components'), 'js')
  assert.equal(languageName(languageOf(undefined, 'a/b.swift')), 'Swift')
  assert.equal(languageOf('text', 'notes.ts'), '')
  assert.equal(languageOf('constructor'), '')
})

test('Added and removed rows keep their signs, syntax, whitespace and independent state', () => {
  setup()
  const text = '- /* old\n+ width: 32px;\n- end */\n+ height: var(--ui-row);\n'
  const { code, label } = blockSource(text, 'sidebar.css')
  assert.equal(code.textContent, text)
  assert.equal(label, 'CSS')
  assert.deepEqual(tags(code), ['del', 'comment', 'add', 'variable', 'value', 'del', 'comment', 'add', 'variable', 'name', 'string'])
})
