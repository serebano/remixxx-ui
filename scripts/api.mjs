import assert from 'node:assert/strict'
import { readFileSync, statSync, writeFileSync } from 'node:fs'

const lib = new URL('../site/ui/lib/', import.meta.url)
const pkg = JSON.parse(readFileSync(new URL('package.json', lib)))
const rows = []
function link(path) {
  assert.match(path, /^\.\/[a-z0-9.-]+$/)
  assert(statSync(new URL(path, lib)).isFile())
  return '[' + path.slice(2) + '](site/ui/lib/' + path.slice(2) + ')'
}
for (const [key, spec] of Object.entries(pkg.exports)) {
  const entry = pkg.name + key.slice(1)
  const file = typeof spec === 'string' ? spec : spec.default
  assert(file || spec.types)
  if (file?.endsWith('.js')) assert(spec.types, 'Missing types for ' + entry)
  rows.push('| `' + entry + '` | ' + (file ? link(file) : 'Types only') + ' | ' + (spec.types ? link(spec.types) : '—') + ' |')
}
const output = [
  '# Public API', '',
  'Version ' + pkg.version + ' · build ' + pkg.build + ' · ' + rows.length + ' entry points',
  '', 'Use the import names in the first column. Follow the declaration links for props, callbacks and keyboard behavior. See the [component guide](site/ui/lib/README.md) for examples.',
  '', '| Import | Module or stylesheet | TypeScript |', '| --- | --- | --- |', ...rows, ''
].join('\n')
const path = new URL('../API.md', import.meta.url)
if (process.argv.includes('--write')) writeFileSync(path, output)
else assert.equal(readFileSync(path, 'utf8'), output, 'Update API.md with npm run api')
console.log('Public exports checked', rows.length)
