// What the npm package carries and says about itself: node --test site/ui-package.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { matchesGlob } from 'node:path/posix'

const lib = new URL('./ui/lib/', import.meta.url)
const pkg = JSON.parse(readFileSync(new URL('package.json', lib)))
const report = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'],
  { cwd: lib, env: { ...process.env, npm_config_offline: 'true' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }))
const packed = new Set((Array.isArray(report) ? report : Object.values(report))[0].files.map(file => file.path))
const carries = (target, from) => assert.ok(packed.has(target.replace(/^\.\//, '')), `${from} points to ${target}, which is not packed`)

test('the package carries only what files names, with its readme, license and manifest', () => {
  for (const name of ['README.md', 'LICENSE.md', 'package.json']) assert.ok(packed.has(name), name)
  for (const path of packed) {
    assert.doesNotMatch(path, /(^|\/)\.|(^|\/)tests?\/|\.(test|spec)\.|\.map$/, path)
    assert.ok(path === 'package.json' || pkg.files.some(pattern => matchesGlob(path, pattern)), path + ' is outside files')
  }
})

// The main rules of the usual package linters, without installing them.
test('every export, binary and entry field points to a packed file and types come first', () => {
  assert.equal(pkg.type, 'module')
  for (const [name, entry] of Object.entries(pkg.exports)) {
    if (typeof entry === 'string') {
      assert.ok(entry.endsWith('.css') || name === './package.json', name + ' has no types')
      carries(entry, name)
      continue
    }
    assert.equal(Object.keys(entry)[0], 'types', name + ' must list types first')
    assert.match(entry.types, /\.d\.ts$/, name)
    if (entry.default) assert.match(entry.default, /\.js$/, name)
    for (const target of Object.values(entry)) carries(target, name)
  }
  for (const target of Object.values(pkg.bin)) carries(target, 'bin')
  for (const target of pkg.sideEffects.filter(value => !value.includes('*'))) carries(target, 'sideEffects')
  carries(pkg.main, 'main')
  carries(pkg.types, 'types')
  assert.deepEqual({ types: pkg.types, default: pkg.main }, pkg.exports['.'])
  assert.equal(pkg.module, undefined)
})

test('the manifest says what the package is, where it lives and how it is published', () => {
  assert.ok(pkg.description.length > 20)
  assert.ok(pkg.keywords.length > 3 && new Set(pkg.keywords).size === pkg.keywords.length)
  assert.equal(pkg.homepage, 'https://ui.remi.xxx/')
  assert.deepEqual(pkg.repository,
    { type: 'git', url: 'git+https://github.com/serebano/remixxx-ui.git', directory: 'site/ui/lib' })
  assert.equal(pkg.bugs, 'https://github.com/serebano/remixxx-ui/issues')
  assert.deepEqual(pkg.publishConfig, { access: 'public', provenance: true })
  assert.equal(pkg.types, './index.d.ts')
  assert.equal(pkg.main, './index.js')
})
