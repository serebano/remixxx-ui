// Numbers a release: node site/ui-checks/number.mjs <version> <changes.json>
// changes.json: [{ "kind": "new" | "updated", "page": "<page of the explorer>", "component": "...", "summary": "..." }]
// Writes the version and the next build everywhere they stand, prepends the notes, and writes ui/latest.json for the apps.
import { readFileSync, writeFileSync } from 'node:fs'

const [version, notes] = process.argv.slice(2), ui = new URL('../ui/', import.meta.url)
const read = file => readFileSync(new URL(file, ui), 'utf8'), write = (file, text) => writeFileSync(new URL(file, ui), text)
const pkg = JSON.parse(read('lib/package.json')), changes = JSON.parse(readFileSync(notes, 'utf8')), build = pkg.build + 1
if (!/^\d+\.\d+\.\d+$/.test(version) || !changes.length) throw new Error('number.mjs <version> <changes.json>')
write('lib/package.json', read('lib/package.json').replace(`"version": "${pkg.version}"`, `"version": "${version}"`).replace(`"build": ${pkg.build}`, `"build": ${build}`))
for (const file of ['index.html', 'lib/tokens.css', 'lib/README.md', 'lib/README.ro.md']) write(file, read(file).replaceAll(pkg.version, version).replaceAll('build ' + pkg.build, 'build ' + build))
const date = new Date().toISOString().slice(0, 10)
const release = { version, build, date, changes }, head = 'export const releases = [\n'
write('lib/releases.js', read('lib/releases.js').replace(head, () => head + JSON.stringify([release], null, 2).slice(2, -2) + ',\n'))
write('latest.json', JSON.stringify({ name: pkg.name, version, build, date, package: `https://ui.remi.xxx/remixxx-ui-${version}.tgz`, changelog: 'https://ui.remi.xxx/#changelog', changes }, null, 2) + '\n')
console.log(version, 'build', build, changes.length, 'changes')
