// Publishes pictures of the explorer's pages: node site/ui-checks/captures.mjs <folder> <version> <commit>
// <folder> holds shot-<page>.png for every page of catalog.mjs, taken from the published site at <version>, whose
// main commit is <commit>. Copies them beside index.html and writes captures.json with their digests. Run it after
// number.mjs: `version` in the record is the version that ships them, `taken` says what they show. The two may differ
// by the version number alone.
import { createHash } from 'node:crypto'
import { copyFileSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pages } from '../ui/catalog.mjs'

const [folder, version, commit] = process.argv.slice(2), ui = fileURLToPath(new URL('../ui/', import.meta.url))
if (!folder || !/^\d+\.\d+\.\d+$/.test(version || '') || !/^[0-9a-f]{40}$/.test(commit || '')) throw new Error('captures.mjs <folder> <version> <full commit>')
const from = resolve(folder), files = {}
for (const { id } of pages) {
  const name = 'shot-' + id + '.png', bytes = readFileSync(join(from, name))
  // A PNG, and nothing else: the signature and the first chunk.
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || bytes.subarray(12, 16).toString() !== 'IHDR') throw new Error(name + ' is not a PNG')
  files[name] = { page: id, sha256: createHash('sha256').update(bytes).digest('hex'), width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}
for (const old of readdirSync(ui)) if (/^shot-[\w-]+\.png$/.test(old) && !files[old]) rmSync(join(ui, old))
for (const name in files) copyFileSync(join(from, name), join(ui, name))
const ships = JSON.parse(readFileSync(join(ui, 'lib/package.json'), 'utf8')).version
writeFileSync(join(ui, 'captures.json'), JSON.stringify({ version: ships, commit, taken: { version, commit }, files }, null, 2) + '\n')
console.log(Object.keys(files).length, 'pictures of', version, commit.slice(0, 7))
