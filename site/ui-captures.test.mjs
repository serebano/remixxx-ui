// The pictures of the explorer's pages, when they are published: one for every page, each the file its record names.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { pages } from './ui/catalog.mjs'
import { releases } from './ui/lib/releases.js'

const ui = new URL('./ui/', import.meta.url), record = new URL('captures.json', ui)
const shots = readdirSync(ui).filter(name => /^shot-.*\.png$/.test(name)).sort()

test('pictures and their record come together', () => {
  assert.equal(existsSync(record), shots.length > 0)
})

test('each page has one picture, taken from a version of the changelog', { skip: existsSync(record) ? false : 'no pictures are published yet' }, () => {
  const { version, commit, taken, files } = JSON.parse(readFileSync(record, 'utf8'))
  for (const one of [version, taken.version]) assert.ok(releases.some(release => release.version === one), one)
  assert.match(commit, /^[0-9a-f]{40}$/)
  assert.equal(taken.commit, commit)
  assert.deepEqual(Object.keys(files).sort(), shots)
  assert.deepEqual(Object.values(files).map(file => file.page).sort(), pages.map(page => page.id).sort())
  for (const [name, file] of Object.entries(files)) {
    assert.equal(name, 'shot-' + file.page + '.png')
    const bytes = readFileSync(new URL(name, ui))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), file.sha256, name)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [file.width, file.height], name)
  }
})
