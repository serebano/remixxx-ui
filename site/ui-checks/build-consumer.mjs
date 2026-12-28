// Offline experiment for the two explorer pages only. The package, markup,
// stylesheet order and import.meta.url-relative lazy CSS entry stay intact.
// node site/ui-checks/build-consumer.mjs NEW_DIRECTORY [esbuild module] [previous approved stage]
import { createRequire } from 'node:module'
import { createHash } from 'node:crypto'
import { cpSync, readdirSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, relative, basename, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const req = createRequire(import.meta.url)
const { build, version } = req(process.argv[3] ? resolve(process.argv[3]) : 'esbuild')
assert.equal(version, req('./package.json').devDependencies.esbuild)
const root = fileURLToPath(new URL('../ui/', import.meta.url))
assert(process.argv[2], 'Give a fresh output directory')
const outdir = resolve(process.argv[2])
assert(relative(root, outdir).startsWith('..' + '/'), 'Build outside site/ui')
const pages = ['index.html', 'examples.html']
const entries = pages.flatMap(file => [...readFileSync(resolve(root,file),'utf8').matchAll(/(?:href|src)="\.\/([\w-]+\.(?:js|css))"/g)].map(m => m[1]))
// Chunks stay beside the entry points. parts-examples.js refers to its
// stylesheet relative to its own module, including after dynamic import.
const entryPoints = [...new Set([...entries, 'parts-examples.css', 'lib/ui.css'])]
// The examples page reads only releases[0].version. Never trim the
// explorer history or any other consumer. A changed usage falls back
// to the real module until its new requirements have been reviewed.
const gallery = readFileSync(resolve(root, 'gallery.js'), 'utf8')
const onlyVersion = gallery.includes("import { releases } from './lib/releases.js'") &&
  /^const version=releases\[0\]\.version$/m.test(gallery) && (gallery.match(/\breleases\b/g) || []).length === 3
const current = JSON.parse(readFileSync(resolve(root, 'lib/releases.js'), 'utf8').replace(/^export const releases = /, ''))[0]
assert.equal(current.version, JSON.parse(readFileSync(resolve(root, 'lib/package.json'), 'utf8')).version)
const versionOnly = {
  name: 'gallery-release',
  setup(plugin) {
    plugin.onResolve({ filter: /^\.\/lib\/releases\.js$/ }, args =>
      onlyVersion && args.importer === resolve(root, 'gallery.js')
        ? { path: 'current', namespace: 'gallery-release' } : undefined)
    plugin.onLoad({ filter: /.*/, namespace: 'gallery-release' }, () => ({
      contents: 'export const releases = ' + JSON.stringify([{ version: current.version }]),
    }))
  },
}
// The original formatter reads Function#toString. Run it on the untouched
// module once, before esbuild can rewrite identifiers, comments or lines.
// The strings belong only to the dynamically loaded examples module.
const { partExamples, partCode } = await import('../ui/parts-examples.js')
const snippets = Object.fromEntries(Object.keys(partExamples).map(id => [id, partCode(id)]))
const preserveExamples = {
  name: 'preserve-examples',
  setup(plugin) {
    plugin.onLoad({ filter: /\/parts-examples\.js$/ }, ({ path }) => {
      assert.equal(path, resolve(root, 'parts-examples.js'))
      const src = readFileSync(path, 'utf8')
      const original = 'export ' + Function.prototype.toString.call(partCode)
      assert.equal(src.split(original).length, 2, 'Review the source formatter before building')
      const snapshot = 'const originalSnippets = ' + JSON.stringify(snippets) +
        ';\nexport function partCode(id) { return originalSnippets[id] }'
      return { contents: src.replace(original, () => snapshot), resolveDir: root }
    })
  },
}
// The standalone site ships one local package. Older releases live in the
// original archive. The 2.6.0 notes never had a corresponding archive file.
const historicalDownloads = {
  name: 'historical-downloads',
  setup(plugin) {
    plugin.onLoad({ filter: /\/views\.js$/ }, ({ path }) => {
      assert.equal(path, resolve(root, 'views.js'))
      const source = readFileSync(path, 'utf8')
      const start = "const link = download()\n        link.href = './remixxx-ui-' + version + '.tgz'\n        link.querySelector('small').textContent = version"
      assert.equal(source.split(start).length, 2, 'Review the changelog download links before building')
      const replacement = `const link = version === '2.6.0' ? note('Archive unavailable') : download()
        if (version !== '2.6.0') {
          const prefix = version === config.version ? './' : 'https://get.remi.xxx/ui/'
          link.href = prefix + 'remixxx-ui-' + version + '.tgz'
          link.querySelector('small').textContent = version
        }`
      return { contents: source.replace(start, replacement) }
    })
  },
}
const result = await build({
  plugins: [versionOnly, preserveExamples, historicalDownloads],
  absWorkingDir: root, entryPoints, outdir, write: false, metafile: true,
  bundle: true, splitting: true, format: 'esm', platform: 'browser',
  target: 'es2022', minify: true, charset: 'utf8', legalComments: 'inline',
  entryNames: '[name]', chunkNames: 'rx-[name]-[hash]', logLevel: 'silent',
})
assert.deepEqual(result.warnings, [])
const names = result.outputFiles.map(f => basename(f.path))
for (const entry of entryPoints) assert(names.includes(basename(entry)))
for (const {path} of result.outputFiles) assert.equal(dirname(path), outdir)
assert(result.outputFiles.some(f => f.text.includes('parts-examples.css') && f.text.includes('import.meta.url')))
// Pin every referenced file by its final bytes, from leaves to entry points.
// All chunks live in one folder. Fail rather than publish a partial graph.
const assets = new Map(result.outputFiles.map(f => [basename(f.path), f.text]))
const links = new Map(Object.entries(result.metafile.outputs).map(([file, info]) =>
  [basename(file), new Set(info.imports.map(i => basename(i.path)))]))
const pending = new Set(), outputs = new Map(), urls = new Map()
function fingerprint(file) {
  if (urls.has(file)) return urls.get(file)
  assert(assets.has(file) && !pending.has(file), 'Missing or cyclic asset: ' + file)
  pending.add(file)
  let text = assets.get(file)
  for (const dependency of links.get(file)) {
    assert(text.includes('./' + dependency), 'Unexpected module path: ' + dependency)
    text = text.replaceAll('./' + dependency, './' + fingerprint(dependency))
  }
  if (file.startsWith('rx-parts-examples-')) {
    const ref = 'new URL("./parts-examples.css",import.meta.url)'
    assert.equal(text.split(ref).length, 2)
    text = text.replace(ref, 'new URL("./' + fingerprint('parts-examples.css') + '",import.meta.url)')
  }
  const hash = createHash('sha256').update(text).digest('hex').slice(0, 24)
  const ext = file.slice(file.lastIndexOf('.'))
  const stem = file.slice(0, -ext.length).replace(/^rx-(.*)-[A-Z0-9]{8}$/, '$1')
  const key = 'rx-' + stem + '-' + hash + ext
  assert(!outputs.has(key) || outputs.get(key) === text)
  outputs.set(key, text)
  urls.set(file, key)
  pending.delete(file)
  return key
}
for (const file of names) fingerprint(file)
const html = pages.map(page => [page, readFileSync(resolve(root,page),'utf8')
  .replace(/((?:href|src)="\.\/)([^"]+\.(?:js|css))"/g, (_,prefix,file) => {
    assert(entryPoints.includes(file), 'Unknown page asset: ' + file)
    return prefix + fingerprint(basename(file)) + '"'
  })])
mkdirSync(outdir)
cpSync(root, outdir, {recursive:true})
// Older, unversioned pages keep all original pathnames. Carry forward
// immutable bundles only from a previously approved stage, when supplied.
const previous = process.argv[4]
if (previous) {
  for (const item of readdirSync(previous, {withFileTypes:true})) {
    if (!/^rx-[a-z0-9-]+-(?:[A-Z0-9]{8}|[a-f0-9]{24})\.(js|css)$/.test(item.name)) continue
    assert(item.isFile())
    const bytes = readFileSync(resolve(previous,item.name))
    const digest = item.name.match(/-([a-f0-9]{24})\./)?.[1]
    if (digest) assert.equal(createHash('sha256').update(bytes).digest('hex').slice(0,24),digest)
    writeFileSync(resolve(outdir,item.name),bytes,{flag:'wx'})
  }
}
for (const [file, text] of outputs) {
  const path = resolve(outdir,file)
  if (existsSync(path)) assert.equal(readFileSync(path,'utf8'),text)
  else writeFileSync(path,text,{flag:'wx'})
}
for (const [page, text] of html) writeFileSync(resolve(outdir,page),text)
// Fail closed if any entry lost its source during bundling.
const { execFileSync } = await import('node:child_process')
execFileSync(process.execPath, [fileURLToPath(new URL('./check-consumer.mjs', import.meta.url)), outdir], { stdio: ['ignore', 'ignore', 'inherit'] })
console.log(JSON.stringify({version, onlyVersion, entryPoints, urls:Object.fromEntries(urls), names, inputs:Object.keys(result.metafile.inputs), outputs:result.metafile.outputs}, null, 2))
