// Build from a reviewed checkout with the locked site/ui-checks dependencies.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { overview } from './overview.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const source = join(root, 'site/ui')
const lib = join(source, 'lib')
const out = resolve(process.argv[2] || 'dist')
const manifest = out + '.manifest.json'
const digest = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const json = path => JSON.parse(readFileSync(path, 'utf8'))
function inventory(dir) {
  const paths = []
  for (const name of readdirSync(dir, { recursive: true })) {
    const stat = lstatSync(join(dir, name))
    assert(stat.isDirectory() || stat.isFile(), 'Only regular files and directories are allowed')
    if (stat.isFile()) paths.push(name.split('\\').join('/'))
  }
  return Object.fromEntries(paths.sort().map(name => {
    assert(name.split('/').every(p => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(p)), name)
    return [name, digest(join(dir, name))]
  }))
}
const meta = json(join(source, 'latest.json'))
const pkg = json(join(lib, 'package.json'))
assert.equal(pkg.name, '@remixxx/ui')
assert.equal(meta.name, pkg.name)
assert.equal(meta.version, pkg.version)
assert.equal(meta.build, pkg.build)
assert(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(pkg.version))
assert(Number.isSafeInteger(pkg.build) && pkg.build > 0)
const archive = 'remixxx-ui-' + pkg.version + '.tgz'
assert.equal(meta.package, 'https://ui.remi.xxx/' + archive)
assert.equal(meta.changelog, 'https://ui.remi.xxx/#changelog')
assert(!existsSync(out) && !existsSync(manifest), 'Choose a new output directory')
assert(relative(source, out).startsWith('..' + (process.platform === 'win32' ? '\\' : '/')))
inventory(source)
const tmp = mkdtempSync(join(dirname(out), '.ui-build-'))
try {
  const stage = join(tmp, 'public')
  execFileSync(process.execPath, [join(root, 'site/ui-checks/build-consumer.mjs'), stage], { cwd: root, stdio: ['ignore','ignore','inherit'] })
  const result = JSON.parse(execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm',
    ['pack', '--json', '--ignore-scripts', '--offline', '--pack-destination', stage],
    { cwd: lib, encoding: 'utf8' }))
  const entries = Object.values(result)
  assert.equal(entries.length, 1)
  const packed = entries[0]
  assert.equal(packed.filename, archive)
  assert.deepEqual(packed.files.map(f => f.path).sort(), Object.keys(inventory(lib)), 'Unexpected package contents')
  assert.deepEqual(inventory(join(stage, 'lib')), inventory(lib))
  assert(readFileSync(join(stage, 'index.html'), 'utf8').includes(archive))
  const sum = digest(join(stage, archive))
  writeFileSync(join(stage, 'SHA256SUMS'), sum + '  ' + archive + '\n', { flag: 'wx' })
  overview(stage, pkg.version)
  const hashes = inventory(stage)
  const data = JSON.stringify(hashes)
  writeFileSync(manifest, data, { flag: 'wx' })
  try { renameSync(stage, out) } catch (error) {
    rmSync(manifest, { force:true })
    throw error
  }
  console.log(JSON.stringify({ version: pkg.version, build: pkg.build, packageSHA256: sum,
    files: Object.keys(hashes).length, manifest: basename(manifest), manifestSHA256: digest(manifest) }))
} finally {
  rmSync(tmp, { recursive:true, force:true })
}
