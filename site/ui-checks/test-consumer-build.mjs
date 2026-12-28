// Exercise the actual publisher in a fresh tree, without a browser or network.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { buildSync } = createRequire(import.meta.url)('esbuild')
const here = fileURLToPath(new URL('.', import.meta.url))
const source = join(here, '../ui')
const pages = ['index.html', 'examples.html']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const files = dir => readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile()).map(entry => relative(dir, join(entry.parentPath, entry.name))).sort()
const scratch = mkdtempSync(join(tmpdir(), 'rx-catalog-'))
const stage = join(scratch, 'stage')
const read = name => readFileSync(join(stage, name))
const checker = [join(here, 'check-consumer.mjs'), stage]

function verify(urls) {
  const assets = new Set(Object.values(urls))
  for (const file of assets) {
    const match = file.match(/^rx-[a-z0-9-]+-([a-f0-9]{24})\.(js|css)$/)
    assert(match, 'Invalid filename: ' + file)
    assert(match[1] === sha(read(file)).slice(0, 24), 'Bad digest: ' + file)
  }
  const entries = new Set()
  const originals = files(source)
  assert.deepEqual(files(stage), [...originals, ...assets].sort())
  for (const file of originals) {
    const original = readFileSync(join(source, file))
    if (!pages.includes(file)) {
      assert(read(file).equals(original), 'Changed original: ' + file)
      continue
    }
    const expected = original.toString().replace(/(?:src|href)="\.\/([^"]+\.(?:js|css))"/g, (tag, path) => {
      const key = urls[basename(path)]
      assert(key, 'Missing entry: ' + path)
      entries.add(key)
      return tag.replace(path, key)
    })
    assert.equal(read(file).toString(), expected)
  }
  // Resolve imports again from emitted bytes, including dynamic chunks.
  const { metafile } = buildSync({
    absWorkingDir: stage, entryPoints: [...entries], outdir: join(scratch, 'unused'),
    bundle: true, write: false, metafile: true, format: 'esm', splitting: true, treeShaking: false,
  })
  const reached = new Set(Object.keys(metafile.inputs))
  const lazy = [...reached].find(file => file.startsWith('rx-parts-examples-') && file.endsWith('.js'))
  assert(lazy && urls['parts-examples.css'])
  assert(read(lazy).includes('new URL("./' + urls['parts-examples.css'] + '",import.meta.url)'))
  reached.add(urls['parts-examples.css'])
  assert.deepEqual(reached, assets)
  return lazy
}

try {
  execFileSync(process.execPath, [join(here, 'syntax-data.mjs'), '--check'], { stdio: 'inherit' })
  const { urls, version } = JSON.parse(execFileSync(process.execPath, [join(here, 'build-consumer.mjs'), stage]))
  writeFileSync(join(scratch, 'package.json'), '{"type":"module"}')
  const lazy = verify(urls)
  // The four token tables must stay separate from the initial graph.
  const seen = new Set()
  function walk(file) {
    if (seen.has(file)) return
    seen.add(file)
    for (const edge of metafile.inputs[file].imports) {
      if (edge.kind !== 'dynamic-import') walk(edge.path)
    }
  }
  const { metafile } = buildSync({
    absWorkingDir: stage, entryPoints: [urls['explorer.js'], urls['gallery.js']],
    outdir: join(scratch,'graph'), write: false, bundle: true, metafile: true,
    format: 'esm', splitting: true, treeShaking: false,
  })
  for (const file of [urls['explorer.js'], urls['gallery.js']]) walk(file)
  for (const name of ['part', 'react', 'inspect', 'agent']) {
    const chunks = Object.keys(metafile.inputs).filter(key => key.startsWith('rx-syntax-' + name + '-'))
    assert.equal(chunks.length, 1, name)
    const [file] = chunks
    assert(!seen.has(file), 'Eager token table: ' + name)
    const actual = await import(pathToFileURL(join(stage, file)))
    const expected = await import('../ui/syntax-' + name + '.js')
    assert.deepEqual(actual.default, expected.default, 'Changed syntax data: ' + name)
  }
  const snippets = JSON.parse(execFileSync(process.execPath, checker))
  const manifest = sha(files(stage).map(file => sha(read(file)) + '  ./' + file + '\n').join(''))
  console.log(JSON.stringify({ version, snippets, assets: Object.keys(urls).length, manifest }))

  // Change only a string in the staged example. Run the semantic check
  // directly so an unrelated hash failure cannot satisfy this control.
  const original = read(lazy)
  const changed = original.toString().replace('const picker = searchPicker', 'const picker = searchPickeX')
  assert.notEqual(changed, original.toString(), 'Review the search picker fixture')
  writeFileSync(join(stage, lazy), changed)
  const rejected = spawnSync(process.execPath, checker, { encoding: 'utf8' })
  assert.equal(rejected.status, 1)
  assert.match(rejected.stderr, /Changed example: search-picker\b/)
  assert.throws(() => verify(urls), { message: 'Bad digest: ' + lazy })
  writeFileSync(join(stage, lazy), original)
  const css = join(stage, urls['parts-examples.css'])
  rmSync(css)
  assert.throws(() => verify(urls), { code: 'ENOENT', path: css })
  console.log('Rejected changed snippet, wrong digest and missing lazy stylesheet')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
