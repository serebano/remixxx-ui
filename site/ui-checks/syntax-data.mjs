// Generate only from the unminified site sources. No sample body is executed.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { parse } from '@babel/parser'
import Prism from 'prismjs'
import { partCode, partExamples } from '../ui/parts-examples.js'
import { examples, snippet } from '../ui/catalog.mjs'
import { agentDemos, agentSnippet, languages } from '../ui/agent-examples.js'
import { stamp, decode } from '../ui/syntax.mjs'

const digits = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_'
const kinds = ['', 'kw', 'fn', 'tag', 'prop', 'str', 'num', 'comment', 'add', 'del']
function pack(tokens) {
  let out = '', last = 0
  function put(value) {
    do {
      out += digits[(value & 31) + (value >= 32 ? 32 : 0)]
      value >>>= 5
    } while (value)
  }
  for (const [a, b, kind] of tokens) {
    assert(a >= last && b > a && kinds.indexOf(kind) > 0)
    put(a - last)
    put((b - a - 1) * 16 + kinds.indexOf(kind))
    last = b
  }
  return out
}

function script(source, tsx) {
  const { tokens } = parse(source, { sourceType: 'module', plugins: tsx ? ['typescript', 'jsx'] : [], tokens: true })
  const spans = []
  // Carry the hook and its update callback across import, binding and JSX use.
  const callbacks = new Set()
  if (tsx) for (const [i, token] of tokens.entries()) {
    if (token.type.label !== 'name' || !/^use[A-Z]/.test(token.value) || tokens[i+1]?.type.label !== '(') continue
    callbacks.add(token.value)
    if (tokens.slice(Math.max(0, i-6), i).map(t => t.type.label).join(' ') === '[ name , name ] =') {
      callbacks.add(tokens[i-3].value)
    }
  }
  for (const [i, { type, start, end }] of tokens.entries()) {
    const value = source.slice(start, end), label = type.label
    const prev = tokens[i-1]?.type.label, next = tokens[i+1]?.type.label
    let kind
    if (typeof type === 'string' && type.startsWith('Comment')) kind = 'comment'
    else if (type.keyword || label === 'name' && ['from', 'as', 'of', 'async', 'type', 'interface'].includes(value) && prev !== '.' && next !== ':') kind = 'kw'
    else if (['string', 'template', 'regexp'].includes(label) || label === 'jsxText' && value.trim()) kind = 'str'
    else if (['num', 'bigint', 'decimal'].includes(label)) kind = 'num'
    else if (label === 'jsxName') kind = ['=', 'jsxName'].includes(next) && !['jsxTagStart', '/'].includes(prev) ? 'prop' : 'tag'
    else if (label === 'name') {
      if (next === ':' || prev === '.' || prev === '?.') kind = 'prop'
      else if (/^[A-Z]/.test(value)) kind = 'tag'
      else if (next === '(' || prev === 'function' || callbacks.has(value)) kind = 'fn'
    }
    if (kind && end > start) spans.push([start, end, kind])
  }
  return spans
}

function markup(source) {
  const ranges = []
  let at = 0
  function walk(token, kind) {
    if (typeof token === 'string') {
      if (kind && token.length) ranges.push([at, at + token.length, kind])
      at += token.length
    } else if (Array.isArray(token)) token.forEach(t => walk(t, kind))
    else walk(token.content, ({ tag: 'tag', 'attr-name': 'prop', 'attr-value': 'str', comment: 'comment' })[token.type] || kind)
  }
  walk(Prism.tokenize(source, Prism.languages.markup))
  assert.equal(at, source.length)
  return ranges
}

// This fixed CSS review fixture uses a two-character diff prefix.
// Runtime diffs keep independent before/after states in the library.
function review(source) {
  const spans = []
  for (const m of source.matchAll(/^[+-]|\.[a-z-]+|--[a-z-]+|[a-z-]+(?=:)|var(?=\()|[0-9]+px/gm)) {
    const v = m[0]
    const kind = v === '+' ? 'add' : v === '-' ? 'del' : v.startsWith('.') ? 'tag' :
      v.startsWith('--') ? 'str' : v.endsWith('px') ? 'num' : v === 'var' ? 'fn' : 'prop'
    spans.push([m.index, m.index + v.length, kind])
  }
  return spans
}

const groups = { part: {}, react: {}, inspect: {}, agent: {} }
const sources = new Map()
function add(group, id, source, lang = 'js') {
  assert(typeof source === 'string' && source.length > 0 && !sources.has(id), id)
  const spans = lang === 'diff' ? review(source) : lang === 'html' ? markup(source) : script(source, lang === 'tsx')
  const packed = pack(spans)
  assert.deepEqual(decode(packed, source), spans, id)
  groups[group][id] = [source.length, stamp(source), packed]
  sources.set(id, source)
}

for (const [id, part] of Object.entries(partExamples)) {
  add('part', 'part/' + id, partCode(id))
  if (part.react) add('react', 'react/' + id, part.react, 'tsx')
}
for (const name of Object.keys(examples)) add('inspect', 'inspect/' + name, snippet(name))
for (const { value: lang } of languages) for (const key of Object.keys(agentDemos))
  add('agent', 'agent/' + lang + '/' + key, agentSnippet(key, lang))
for (const name of ['Button','Composer']) add('inspect', 'demo/' + name, snippet(name))

// Extract the guide literals and the sidebar fixture without importing the UI.
const views = readFileSync(new URL('../ui/views.js', import.meta.url), 'utf8')
const { tokens } = parse(views, {sourceType: 'module', tokens: true})
for (const [i, t] of tokens.entries()) {
  if (t.type.label !== 'string') continue
  if (t.value.startsWith('<link rel="stylesheet"') && t.value.includes('<main ')) add('inspect','guide/index.html',t.value,'html')
  if (t.value.startsWith("import '@remixxx/ui/ui.css'") && t.value.includes('monthCalendar')) add('inspect','guide/app.js',t.value)
  if (t.value === '  .sidebar-row {') {
    const end = tokens.findIndex((x, j) => j > i && x.type.label === ']')
    const values = tokens.slice(i, end).filter(x => x.type.label === 'string').map(x => x.value)
    assert.equal(values.at(-1),'  }')
    add('inspect','review/sidebar',values.join('\n'),'diff')
  }
}
for (const id of ['guide/index.html','guide/app.js','review/sidebar']) assert(sources.has(id),id)
const folder = new URL('../ui/',import.meta.url)
const check = process.argv.includes('--check')
if (!check) mkdirSync(folder, {recursive:true})
for (const [name, data] of Object.entries(groups)) {
  const file = new URL('syntax-' + name + '.js',folder)
  const bytes = '// Generated by site/ui-checks/syntax-data.mjs\nexport default ' + JSON.stringify(data) + '\n'
  if (check) assert.equal(readFileSync(file,'utf8'), bytes, 'Regenerate ' + name)
  else writeFileSync(file,bytes)
  console.log(name, Object.keys(data).length, Buffer.byteLength(bytes))
}
if (check) {
  const {syntax} = await import('../ui/syntax.mjs')
  for (const [id, source] of sources) {
    assert((await syntax(id,source))?.length,id)
    assert.equal(await syntax(id,source+' '),null)
  }
}
