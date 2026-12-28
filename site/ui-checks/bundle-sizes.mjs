// The size table of the README: node site/ui-checks/bundle-sizes.mjs <path of esbuild>
// Every export of one file, each alone: node site/ui-checks/bundle-sizes.mjs <path of esbuild> react-shell.js
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const lib = fileURLToPath(new URL('../ui/lib/', import.meta.url))

/** Bytes of one import as a host ships it: bundled, minified, gzip level 9, React left outside. */
export function size(esbuild, code) {
  const style = code.startsWith('@'), out = execFileSync(esbuild, ['--bundle', '--minify', '--format=esm', '--external:react', '--external:react-dom', '--external:react/*', '--loader:.woff2=dataurl', '--loader=' + (style ? 'css' : 'js')], { input: code, cwd: lib, stdio: ['pipe', 'pipe', 'ignore'] })
  return gzipSync(out, { level: 9 }).length
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const esbuild = resolve(process.argv[2]), file = process.argv[3], names = file ? [...readFileSync(lib + file, 'utf8').matchAll(/^export (?:const|function) (\w+)/gm)].map(m => m[1]) : []
  const cases = file ? Object.fromEntries(names.map(name => [name, `export { ${name} } from './${file}'`])) : {
    'One button': "export { button } from './index.js'",
    'The same button in React': "export { Button } from './react.js'",
    'A menu': "export { menu } from './menu.js'",
    'A dialog': "export { dialog } from './dialog.js'",
    'A conversation': "export { thread } from './thread.js'",
    '`ui.css`': "@import './ui.css';",
  }
  for (const [name, code] of Object.entries(cases)) console.log(`| ${name} | ${(size(esbuild, code) / 1000).toFixed(1)} KB |`)
}
