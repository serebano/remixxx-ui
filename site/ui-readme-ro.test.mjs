// The Romanian documentation names every page of the explorer and every part added since 2.7.0, and installs the version that ships.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { pages, parts } from './ui/catalog.mjs'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const text = read('README.ro.md')

test('each page has one section with its ID, in the order of the explorer', () => {
  const anchors = [...text.matchAll(/^<a id="([\w-]+)"><\/a>\n### .+ \(`([\w-]+)`\)$/gm)]
  assert.deepEqual(anchors.map(match => match[1]), pages.map(page => page.id))
  for (const match of anchors) assert.equal(match[1], match[2])
})

test('each part has one line, under a page that shows it', () => {
  const sections = text.split(/^<a id="/m).slice(1).map(section => [section.slice(0, section.indexOf('"')), section])
  const found = sections.flatMap(([page, section]) => [...section.matchAll(/^- \*\*.+?\*\* \(`([\w-]+)`, intrarea `(@remixxx\/ui[\w/-]*)`\): \S/gm)].map(match => [match[1], page, match[2]]))
  assert.deepEqual(found.map(one => one[0]).sort(), parts.map(part => part.id).sort())
  const byId = new Map(parts.map(part => [part.id, part]))
  for (const [id, page, entry] of found) {
    assert.ok(byId.get(id).pages.includes(page), id + ' is not shown on ' + page)
    assert.equal(entry, byId.get(id).entry, id)
  }
})

test('it installs the version of the package and says nothing of how it was made', () => {
  const pkg = JSON.parse(read('package.json'))
  assert.ok(text.includes('npm install ./remixxx-ui-' + pkg.version + '.tgz'))
  assert.match(text, /[ăâîșț]/)
  assert.doesNotMatch(text, /\/Users\/|file:\/\/|localhost/)
})
