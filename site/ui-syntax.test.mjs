import test from 'node:test'
import assert from 'node:assert/strict'
import { syntax, decode } from './ui/syntax.mjs'
import { partCode, partExamples } from './ui/parts-examples.js'

test('Syntax offsets are UTF-16 boundaries, bounded and ordered', () => {
  assert.deepEqual(decode('0h01','🌐x'), [[0,2,'kw'],[2,3,'kw']])
  for (const bad of ['01','11','0z','0a','!','0','0_','0h01_','0311','090']) {
    assert.equal(decode(bad,'🌐x'), null, bad)
  }
})

test('Known TSX source must match even for same-size edits', async () => {
  const source = partExamples['segment-bar'].react
  const id = 'react/segment-bar'
  const ranges = await syntax(id, source)
  assert(ranges.some(([a,b,k]) => k === 'kw' && source.slice(a,b) === 'import'))
  for (const kind of ['str','tag','prop']) assert(ranges.some(r => r[2] === kind))
  for (const key of ['react/missing','constructor','__proto__','other/segment-bar',null]) {
    assert.equal(await syntax(key,source),null)
  }
  assert.equal(await syntax(id,' '+source.slice(1)),null)
})

test('Simultaneous opens share one import and a failed attempt can be retried', async () => {
  const { readFileSync } = await import('node:fs')
  const text = readFileSync(new URL('./ui/syntax.mjs', import.meta.url), 'utf8')
  const fixture = text.replace("import('./syntax-part.js')", 'fetchTable()') + `
    export let attempts = 0
    async function fetchTable() {
      if (++attempts === 1) throw Error('missing')
      return { default: { 'part/test': [1,stamp('x'),'01'] } }
    }
  `
  const module = await import('data:text/javascript;base64,' + Buffer.from(fixture).toString('base64'))
  const request = (source = 'x') => module.syntax('part/test', source)
  assert.deepEqual(await Promise.all([request(),request()]), [null,null])
  assert.equal(module.attempts, 1)
  assert.deepEqual(await request(), [[0,1,'kw']])
  assert.equal(await request('y'), null)
  assert.deepEqual(await request(), [[0,1,'kw']])
  assert.equal(module.attempts, 2)
})

test('field and canvas code maps match the DOM and React catalogue sources', async () => {
  for (const id of ['agent-field', 'cluster-canvas', 'routing-canvas', 'tile-canvas']) {
    for (const [kind, source] of [['part', partCode(id)], ['react', partExamples[id].react]]) {
      const ranges = await syntax(kind + '/' + id, source)
      assert.ok(ranges?.some(([a, b, token]) => token === 'kw' && source.slice(a, b) === 'import'))
      assert.ok(ranges.some(([a, b, token]) => token === 'str' && source.slice(a, b).includes(id + '.css')))
    }
  }
})
