// The check of the declarations finds what it is for: node --test site/ui-types.test.mjs
// types.mjs runs on a small library with one fault of each kind. TypeScript comes from UI_DEPS or site/ui-checks/node_modules.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const checks = fileURLToPath(new URL('./ui-checks/', import.meta.url))
const deps = [process.env.UI_DEPS, join(checks, 'node_modules')].find(dir => dir && existsSync(join(dir, 'typescript')))

test('types.mjs names an export or an option that a declaration lacks, also one read in a helper', { skip: deps ? false : 'set UI_DEPS to a node_modules folder with typescript' }, () => {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-types-')), lib = join(temp, 'ui/lib')
  try {
    mkdirSync(join(temp, 'ui-checks'))
    mkdirSync(lib, { recursive: true })
    for (const name of ['types.mjs', 'tsconfig.json']) cpSync(join(checks, name), join(temp, 'ui-checks', name))
    symlinkSync(deps, join(temp, 'ui-checks/node_modules'), 'dir')
    writeFileSync(join(lib, 'part.js'), `
      const join = (el, ...kids) => kids.filter(Boolean).length
      const mark = (h, p) => h('b', { className: cls('ui-b', p) }, p.n, p.deep ? mark(h, p) : null)
      const card = (h, { label, width }) => h('i', null, label, width)
      export const pin = dom({ view: (p, h) => mark(h, p) })
      export const note = dom({ view: (p, h) => card(h, p) })
      export function plain(options, rows) { join(options, rows); return mark(null, options) }
      export default function part() {}
    `)
    writeFileSync(join(lib, 'part.d.ts'), `
      export function pin(options: { n: number, deep?: boolean }): void
      export function note(options: { label: string }): void
      export function plain(options: { n: number, deep?: boolean, className?: string }, rows: { id: string }): void
      export const gone: number
    `)
    writeFileSync(join(lib, 'value.js'), 'const value = 1\nexport default value\n')
    writeFileSync(join(lib, 'value.d.ts'), 'export {}\n')
    const run = spawnSync(process.execPath, [join(temp, 'ui-checks/types.mjs')], { encoding: 'utf8' })
    assert.deepEqual(run.stderr.trim().split('\n').sort(), [
      'part.d.ts declares gone, which part.js does not export',
      'part.js exports default, which part.d.ts does not declare',
      'part.js: note reads width, which part.d.ts does not declare',
      'part.js: pin reads className, which part.d.ts does not declare',
      'value.js exports default, which value.d.ts does not declare',
    ])
    assert.equal(run.status, 1)
  } finally { rmSync(temp, { recursive: true, force: true }) }
})

test('the size budget guards what the apps import, and each of these entries has a size', () => {
  const { shell, sizes } = JSON.parse(readFileSync(join(checks, 'budget.json'), 'utf8'))
  for (const name of ['.', './react', './react-controls', './react-shell', './ui.css']) assert.ok(shell.includes(name), name)
  for (const name of shell) assert.ok(sizes[name] > 0, name)
})
