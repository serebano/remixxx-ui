// The size budget: node site/ui-checks/budget.mjs, after npm ci in this folder.
// Every entry of the package is measured whole, as bundle-sizes.mjs does it, and compared with budget.json.
// It fails when an entry in "shell" of budget.json, what the app shell and the React interfaces import, is more than 10 percent larger.
// Accept a new size on purpose: node site/ui-checks/budget.mjs --accept [entry ...], then commit budget.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { size } from './bundle-sizes.mjs'

const file = new URL('./budget.json', import.meta.url), budget = JSON.parse(readFileSync(file, 'utf8'))
const pkg = JSON.parse(readFileSync(new URL('../ui/lib/package.json', import.meta.url), 'utf8'))
const esbuild = process.env.ESBUILD ?? fileURLToPath(new URL('./node_modules/.bin/esbuild', import.meta.url))
const sizes = {}
for (const [entry, target] of Object.entries(pkg.exports)) {
  const path = typeof target === 'string' ? target : target.default
  // releases.js grows with every release on purpose; package.json and types are not code.
  if (!path || entry === './releases.js' || !/\.(js|css)$/.test(path)) continue
  sizes[entry] = size(esbuild, path.endsWith('.css') ? `@import '${path}';` : `export * from '${path}'`)
}

const [command, ...names] = process.argv.slice(2)
if (command === '--accept') {
  for (const name of names) if (!(name in sizes)) throw new Error('No entry ' + name)
  const kept = names.length ? Object.fromEntries(Object.keys(sizes).map(name => [name, names.includes(name) ? sizes[name] : budget.sizes[name]])) : sizes
  writeFileSync(file, JSON.stringify({ shell: budget.shell, sizes: kept }, null, 2) + '\n')
  console.log('budget.json written')
} else if (command) throw new Error('usage: budget.mjs [--accept [entry ...]]')
else {
  let failed = 0
  for (const name of budget.shell) {
    const now = sizes[name], was = budget.sizes[name]
    if (now !== undefined && was !== undefined && now <= was * 1.1) continue
    failed++
    console.error(now === undefined ? `${name} is in the shell list of budget.json but is no longer an entry of the package.`
      : was === undefined ? `${name} has no size in budget.json. To accept ${now} bytes: node site/ui-checks/budget.mjs --accept ${name}`
      : `${name} grew from ${was} to ${now} bytes (gzip), ${((now / was - 1) * 100).toFixed(1)} percent; the limit is 10. Make it smaller, or accept the size on purpose: node site/ui-checks/budget.mjs --accept ${name}`)
  }
  if (failed) process.exitCode = 1
  else console.log(`${budget.shell.length} entries that the apps import are within 10 percent of budget.json (${Object.keys(sizes).length} entries measured)`)
}
