// Compare the shipped code strings, not screenshots, lengths or tokens.
// node site/ui-checks/check-consumer.mjs STAGED_DIRECTORY
import assert from 'node:assert/strict'
import { readFileSync, copyFileSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
import { partExamples, partCode } from '../ui/parts-examples.js'

assert(process.argv[2], 'Give a staged consumer directory')
const stage = resolve(process.argv[2])
const entry = readFileSync(join(stage,'index.html'),'utf8').match(/src="\.\/(rx-explorer-[a-f0-9]{24}\.js)"/)?.[1]
assert(entry, 'Expected a fingerprinted explorer entry')
const entries = readFileSync(join(stage,entry),'utf8').match(/rx-parts-examples-[a-f0-9]{24}\.js/g) ?? []
assert.equal(entries.length, 1)
const dir = mkdtempSync(join(tmpdir(), 'rx-snippets-'))
try {
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}')
  for (const name of readdirSync(stage).filter(n => /^rx-.*\.js$/.test(n)))
    copyFileSync(join(stage, name), join(dir, name))
  const actual = await import(pathToFileURL(join(dir, entries[0])).href)
  const ids = Object.keys(partExamples).sort()
  assert(ids.length)
  assert.deepEqual(Object.keys(actual.partExamples).sort(), ids)
  const digest = createHash('sha256')
  let bytes = 0
  for (const id of ids) {
    const expected = partCode(id), sample = actual.partCode(id)
    assert.equal(sample, expected, 'Changed example: ' + id)
    assert.deepEqual(actual.partExamples[id].react, partExamples[id].react, 'Changed React example: ' + id)
    digest.update(JSON.stringify([id, sample]))
    bytes += Buffer.byteLength(sample)
  }
  console.log(JSON.stringify({count: ids.length, bytes, sha256: digest.digest('hex')}))
} finally {
  rmSync(dir, { recursive: true, force: true })
}
