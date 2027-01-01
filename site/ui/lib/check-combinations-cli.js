#!/usr/bin/env node
// check-combinations: reads the style sheets of a host and fails where one restyles a chooser by hand.
// Usage: node node_modules/@remixxx/ui/check-combinations-cli.js src [more folders or files]
// A line with `ui-allow: <rule>` in a comment just above a rule lets that rule pass; say why beside it.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { checkCss } from './check-combinations.js'

const SKIP = new Set(['node_modules', 'vendor', 'dist', 'build', 'target', '.git'])
function* sheets(path) {
  if (statSync(path).isDirectory()) {
    for (const name of readdirSync(path)) if (!SKIP.has(name)) yield* sheets(join(path, name))
  } else if (/\.(css|scss|less)$/.test(path)) yield path
}

/** Every finding in the style sheets under `paths`, without those a comment allows. */
export function checkPaths(paths) {
  const found = []
  for (const path of paths) for (const file of sheets(path)) {
    const text = readFileSync(file, 'utf8'), lines = text.split('\n')
    for (const item of checkCss(text, file)) {
      const above = lines.slice(Math.max(0, item.line - 4), item.line).join('\n')
      if (!above.includes('ui-allow: ' + item.rule)) found.push(item)
    }
  }
  return found
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop())) {
  const paths = process.argv.slice(2)
  if (!paths.length) { console.error('Usage: check-combinations <folder or file> …'); process.exit(2) }
  const found = checkPaths(paths)
  for (const item of found) console.error(`${item.file}:${item.line}  ${item.rule}  ${item.selector}\n    ${item.message}`)
  console.error(found.length ? `check-combinations: ${found.length} to fix` : 'check-combinations: passed')
  process.exit(found.length ? 1 : 0)
}
