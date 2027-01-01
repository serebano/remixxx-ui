// Generate a self-contained local browser check. Open the printed file in a browser.
// No server, accounts or external assets. The measured cases remain available for VoiceOver.
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = mkdtempSync(join(tmpdir(), 'ui-pages-'))
const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('./page-canvas.browser.js', import.meta.url))],
  nodePaths: [fileURLToPath(new URL('./node_modules', import.meta.url))],
  write: false, bundle: true, outdir: dir, format: 'iife', loader: { '.woff2': 'dataurl' },
})
const source = ext => outputFiles.find(file => file.path.endsWith(ext)).text
const file = join(dir, 'index.html')
writeFileSync(file, `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:">
<title>Page and canvas checks</title>
<style>${source('.css')}
.fixture { width:760px; height:460px; background:var(--rx-bg); color:var(--ui-ink); outline:1px solid var(--rx-border); margin:16px }
</style>
<h1>Page and canvas checks</h1>
<p>With VoiceOver, check the unavailable tab reason, heading description, group title, selected tiles and positions.</p>
<pre>Running…</pre>
<script>${source('.js').replaceAll('</script', '<\\/script')}</script>`)
console.log(file)
