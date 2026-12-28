import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { config, pages } from '../site/ui/catalog.mjs'

const { buildSync } = createRequire(new URL('../site/ui-checks/package.json', import.meta.url))('esbuild')
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8')

// The overview consumes the same components, preference key and archive as the explorer.
// Keep its entry separate so documentation changes never repack or fork the library.
export function overview(stage, version) {
  const page = join(stage, 'index.html')
  const explorer = readFileSync(page, 'utf8')
  const css = explorer.match(/<link rel="stylesheet" href="(\.\/rx-ui-[a-f0-9]+\.css)">/)?.[1]
  assert(css)
  writeFileSync(join(stage, 'explorer.html'), explorer.replace('<head>',
    '<head>\n  <meta name="robots" content="noindex">'), { flag: 'wx' })
  function bundle(extension) {
    const { outputFiles } = buildSync({
      entryPoints: [fileURLToPath(new URL('../assets/overview.' + extension, import.meta.url))],
      bundle: true, format: 'esm', target: 'es2022', minify: true,
      legalComments: 'inline', write: false
    })
    assert.equal(outputFiles.length, 1)
    const data = outputFiles[0].contents
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 24)
    const key = 'rx-overview-' + hash + '.' + extension
    writeFileSync(join(stage, key), data, { flag: 'wx' })
    return './' + key
  }
  const prompt = read('README.md').match(/^```text\n([\s\S]+?)\n```$/m)?.[1]
  assert(prompt?.includes('https://ui.remi.xxx'))
  // Pass only the search index, never the full release history or example bundles.
  assert.equal(config.version, version)
  const assets = JSON.stringify({
    prompt, license: read('site/ui/lib/LICENSE.md'),
    config: { version, themes: config.themes, schema: config.schema },
    pages: pages.map(({ id, title, glyph, parts }) => ({ id, title, glyph, parts }))
  })
    .replaceAll('<', '\\u003c')
  const content = read('assets/overview.html').replaceAll('@@VERSION@@', version)
  assert(!content.includes('@@'))
  const head = explorer.slice(0, explorer.indexOf('<link rel="stylesheet"')).replace('data-rx="ui2"', 'data-rx="landing"')
  const html = head + '<link rel="stylesheet" href="' + css + '">\n' +
    '  <link rel="stylesheet" href="' + bundle('css') + '">\n' +
    '  <script type="module" src="' + bundle('js') + '"></script>\n</head>\n<body>\n' +
    content + '<script type="application/json" id="assets">' + assets + '</script>\n</body>\n</html>\n'
  assert(html.includes('./remixxx-ui-' + version + '.tgz'))
  writeFileSync(page, html)
}
