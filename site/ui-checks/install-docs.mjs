// Writes the install commands into the documents from the one place that knows them (ui/install.mjs):
// node site/ui-checks/install-docs.mjs --fix. Without --fix it only says which document differs.
import { readFileSync, writeFileSync } from 'node:fs'
import { installs, registry } from '../ui/install.mjs'

const root = new URL('../../', import.meta.url)
const version = JSON.parse(readFileSync(new URL('site/ui/lib/package.json', root), 'utf8')).version
export const documents = ['README.md', 'site/ui/lib/README.md']
const begin = '<!-- install:begin -->', end = '<!-- install:end -->'
/** The block of commands as it stands in a document. */
export function block() {
  const [[, npm], ...others] = installs(version)
  return [begin, '```sh', npm, '```', '', 'With pnpm, yarn or bun:', '', '```sh', ...others.map(([, command]) => command), '```',
    ...(registry ? [] : ['', 'The package is not on the npm registry yet, so the command names its address on this site.']), end].join('\n')
}
export function stale(fix) {
  const changed = []
  for (const name of documents) {
    const file = new URL(name, root), text = readFileSync(file, 'utf8')
    const from = text.indexOf(begin), to = text.indexOf(end)
    if (from < 0 || to < from) throw new Error(name + ' has no install block')
    const next = text.slice(0, from) + block() + text.slice(to + end.length)
    if (next !== text) { changed.push(name); if (fix) writeFileSync(file, next) }
  }
  return changed
}
if (import.meta.url === new URL(process.argv[1], 'file:').href) {
  const changed = stale(process.argv.includes('--fix'))
  console.log(changed.length ? (process.argv.includes('--fix') ? 'Written: ' : 'Differs: ') + changed.join(', ') : 'Install commands are current')
  if (changed.length && !process.argv.includes('--fix')) process.exit(1)
}
