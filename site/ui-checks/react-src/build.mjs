// Run with the dashboard's node_modules as first argument. Only precompiled
// JavaScript and declarations ship. React stays optional for DOM consumers.
// --out <folder> writes there instead of ui/lib, to compare the two.
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { edited, modules, record } from './built.mjs'

const source = fileURLToPath(new URL('.', import.meta.url))
const library = resolve(source, '../../ui/lib')
const at = process.argv.indexOf('--out'), out = at > 0 ? resolve(process.argv.splice(at, 2)[1]) : null
const deps = resolve(process.argv[2] || 'node_modules')
const root = mkdtempSync(join(tmpdir(), 'remixxx-ui-react-'))
try {
  symlinkSync(deps, join(root, 'node_modules'), 'dir')
  for (const file of readdirSync(library)) {
    if (file.endsWith('.d.ts') && !file.startsWith('react')) copyFileSync(join(library, file), join(root, file))
  }
  // Declarations of the parts that ship without types.
  for (const file of readdirSync(source)) if (file.endsWith('.d.ts')) copyFileSync(join(source, file), join(root, file))
  for (const name of modules) copyFileSync(join(source, name + '.tsx'), join(root, name + '.tsx'))
  execFileSync(process.execPath, [join(deps, 'typescript/bin/tsc'), '--target', 'ES2022',
    '--module', 'ESNext', '--moduleResolution', 'bundler', '--strict', '--jsx', 'react-jsx',
    '--declaration', '--noEmitOnError', '--types', 'react', '--outDir', 'out',
    ...modules.map(name => name + '.tsx')], { cwd: root, stdio: 'inherit' })
  const files = modules.flatMap(name => [name + '.js', name + '.d.ts']), read = (dir, file) => readFileSync(join(dir, file), 'utf8')
  // A shipped file that this source does not give and the last build did not write was changed by hand: that work would be lost.
  const lost = out ? [] : edited().filter(file => read(library, file) !== read(join(root, 'out'), file))
  if (lost.length) {
    console.error('Not written. Changed by hand since the last build: ' + lost.join(', ')
      + '.\nBring react-src up to them first: build with --out <folder> until it gives the same files, then build here.')
    process.exitCode = 1
  } else {
    if (out) mkdirSync(out, { recursive: true })
    for (const file of files) copyFileSync(join(root, 'out', file), join(out || library, file))
    if (!out) writeFileSync(new URL('./built.json', import.meta.url), JSON.stringify(record(), null, 2) + '\n')
  }
} finally {
  rmSync(root, { recursive: true, force: true })
}
