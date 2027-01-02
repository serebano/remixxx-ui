// The examples of the entries added since 2.7.0: node --test site/ui-parts.test.mjs
// Each entry has one example on a page that exists, and each code sample names only real exports of
// the package. The React samples are compiled, type-checked and rendered on a server when typescript,
// @types/react, react and react-dom are found: in UI_DEPS, then in node_modules next to this file or
// one folder up. Without them that test is skipped with a note.
// Real layout and the keyboard need a browser: they are checked by hand before a release.
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { pages, parts } from './ui/catalog.mjs'
import { partExamples, partCode, fileOf } from './ui/parts-examples.js'
import { releases } from './ui/lib/releases.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const lib = new URL('./ui/lib/', import.meta.url)
const read = file => readFileSync(new URL('./ui/' + file, import.meta.url), 'utf8')
const pkg = JSON.parse(read('lib/package.json'))
const added = ['virtual-list', 'wizard', 'pane-group', 'four-panes', 'dialog', 'confirm', 'viewer', 'sort-list', 'card-grid', 'page', 'form-field', 'field-result', 'toast', 'tooltip', 'menu', 'thread', 'profile-head', 'tree', 'diff', 'code-editor', 'code-view', 'terminal', 'resource-card', 'markdown-view',
  'tab-strip', 'status-block', 'progress', 'log-block', 'log-list', 'log-errors', 'preview', 'segment-bar', 'shade-picker', 'symbol-picker', 'prompt-chips', 'list-foot', 'tab-launcher', 'empty-page', 'step-list', 'action-bar', 'spinner', 'code-check', 'command-line', 'status-strip', 'search-button', 'machine-footer', 'metric-tiles', 'insight-card', 'route-flow', 'notice-strip', 'welcome', 'action-card', 'share-slider', 'resource-cards', 'annotation', 'pick-list', 'capacity-cards', 'link-lines', 'machine-panel', 'size-steps', 'zoom', 'fact-list', 'column-list', 'table-looks', 'search-picker', 'settings', 'settings-intro', 'settings-split', 'settings-group', 'settings-output', 'settings-usage', 'settings-below', 'directory', 'date-range', 'time-picker', 'review', 'stat-layout', 'timeline', 'bar-list', 'funnel', 'slider', 'range-slider', 'avatar', 'mark', 'brand-mark', 'file-drop', 'duo-icon', 'agent-field', 'list-detail', 'provider-row', 'tile-canvas', 'cluster-canvas', 'routing-canvas', 'labels']
// Forms of older entries that have an example of their own.
const inside = { 'table-looks': '@remixxx/ui/column-list', 'stat-layout': '@remixxx/ui', 'four-panes': '@remixxx/ui/pane-group', 'settings-intro': '@remixxx/ui/settings', 'settings-split': '@remixxx/ui/settings', 'settings-below': '@remixxx/ui/settings', 'settings-usage': '@remixxx/ui/settings', 'field-result': '@remixxx/ui/form-field', 'log-errors': '@remixxx/ui/log-list', 'tab-launcher': '@remixxx/ui/components', 'bar-list': '@remixxx/ui/components', funnel: '@remixxx/ui/components', 'empty-page': '@remixxx/ui', 'settings-group': '@remixxx/ui/settings', 'settings-output': '@remixxx/ui/settings' }
const reactEntries = ['react', 'react-shell', 'react-dialogs', 'react-status', 'react-settings', 'react-directory', 'react-review']

/** `import { a, b } from 'entry'` lines of a sample, as [entry, names, typeOnly]. */
function imports(code) {
  return [...code.matchAll(/^import (type )?\{ ([^}]+) \} from '([^']+)'$/gm)].map(([, type, names, entry]) => [entry, names.split(', '), !!type])
}
const target = entry => pkg.exports[entry === '@remixxx/ui' ? '.' : './' + entry.slice('@remixxx/ui/'.length)]

test('the examples file imports every name its samples use', () => {
  const here = new Set([...read('parts-examples.js').matchAll(/^import \{ ([^}]+) \} from/gm)].flatMap(match => match[1].split(', ')))
  const missing = Object.entries(partExamples).flatMap(([id, part]) => Object.values(part.uses).flat().filter(name => !here.has(name)).map(name => id + ': ' + name))
  assert.deepEqual(missing, [])
})
test('every entry added since 2.7.0 has one example on a page that exists', () => {
  assert.deepEqual(parts.map(part => part.id), added)
  assert.deepEqual(Object.keys(partExamples), added)
  const ids = new Set(pages.map(page => page.id))
  for (const part of parts) {
    assert.ok(part.title && part.pages.length, part.id)
    for (const page of part.pages) assert.ok(ids.has(page), part.id + ' is shown on ' + page)
    assert.equal(part.entry, inside[part.id] ?? '@remixxx/ui/' + part.id)
    if (!inside[part.id]) assert.equal(target(part.entry)?.default, './' + part.id + '.js')
    assert.equal(typeof partExamples[part.id].run, 'function')
    // The entry of the part is the one its sample imports.
    assert.ok(Object.hasOwn(partExamples[part.id].uses, part.entry), part.id)
    // Where the new part is shown above an older one, one line says when to use which.
    assert.ok(part.note.length > 20 && !part.note.includes('\n'), part.id)
  }
  // The React forms are shown as code for every part that has one.
  for (const id of added.filter(id => id !== 'labels' && id !== 'tab-launcher')) if (['cluster-canvas', 'routing-canvas', 'tile-canvas', 'list-detail', 'provider-row'].includes(id)) {
    assert.match(partExamples[id].react, /react\(definition, React\)/)
  } else if (id === 'agent-field') {
    assert.match(partExamples[id].react, /from '@remixxx\/ui\/react-agent-field'/)
  } else assert.match(partExamples[id].react, /from '@remixxx\/ui\/react(-(shell|dialogs|status|settings|directory|review))?'/)
  // The notes of the version that added a part point at a page that shows it.
  for (const part of parts) {
    assert.ok(releases.some(release => release.changes.some(change => change.kind === 'new' && part.pages.includes(change.page))), part.id)
  }
  // The rows of settings are laid out by their page.
  for (const id of ['settings-intro', 'settings-split', 'settings-group', 'settings-output', 'settings-below', 'settings-usage']) assert.match(partCode(id), /settingsPage\(/)
  // The explorer loads the examples with their page and never at start.
  for (const file of ['explorer.js', 'views.js', 'catalog.mjs', 'index.html']) {
    assert.doesNotMatch(read(file), /^import .*parts-examples/m)
    assert.doesNotMatch(read(file), /lib\/(virtual-list|wizard|pane-group|dialog|confirm|viewer|form-field|toast|tooltip|menu|thread|tree|diff|code-editor|code-view|terminal|resource-card|markdown-view|tab-strip|status-block|progress|log-block|log-list|preview|segment-bar|timeline|brand-mark|prompt-chips|list-foot|step-list|action-bar|spinner|fact-list|column-list|search-picker|settings|directory|date-range|time-picker|labels)\./)
  }
  assert.match(read('views.js'), /import\('\.\/parts-examples\.js'\)/)
  const styles = read('parts-examples.css')
  for (const file of new Set(Object.values(partExamples).flatMap(example => example.css))) {
    assert.ok(styles.includes('@import "./lib/' + file + '"'), file)
  }
})

test('each DOM sample names only real exports and is the code that runs', async () => {
  const source = read('parts-examples.js')
  // Everything this file takes from the library. A body may use a name only when its sample imports it.
  const taken = [...source.matchAll(/^import \{ ([^}]+) \} from '\.\/lib\/[\w-]+\.js'$/gm)].flatMap(match => match[1].split(', '))
  assert.ok(taken.length >= 12)
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-parts-'))
  try {
    for (const id of added) {
      const { uses, css, run } = partExamples[id], code = partCode(id)
      const listed = imports(code)
      assert.deepEqual(Object.fromEntries(listed.map(([entry, names]) => [entry, names])), uses, id)
      for (const [entry, names] of listed) {
        const file = target(entry)?.default
        assert.ok(file, id + ': ' + entry + ' is an entry of the package with code')
        assert.equal(new URL(fileOf(entry), new URL('./ui/', import.meta.url)).href, new URL(file, lib).href)
        const module = await import(new URL(file, lib).href)
        for (const name of names) assert.equal(typeof module[name], 'function', id + ': ' + entry + ' exports ' + name)
      }
      for (const file of ['ui.css', ...css]) {
        assert.ok(code.includes("import '@remixxx/ui/" + file + "'"), id + ' imports ' + file)
        assert.equal(pkg.exports['./' + file], './' + file)
        assert.ok(existsSync(new URL(file, lib)), file)
      }
      const [head, body] = code.split("\nconst root = document.querySelector('.rx2')\n")
      // The body is the function the page runs, line for line.
      const own = String(run).split('\n').slice(1, -1).map(line => line.trim())
      assert.deepEqual(body.split('\n').map(line => line.trim()), own, id)
      const allowed = new Set(Object.values(uses).flat())
      for (const name of taken) {
        if (!allowed.has(name)) assert.doesNotMatch(body, new RegExp('(?<![.\\w\'])' + name + '\\(', ''), id + ' uses ' + name + ' without importing it')
      }
      // The engine links the sample: a name that an entry does not export fails here.
      const linked = head.replace(/^import '[^']+'\n/gm, '').replace(/from '([^']+)'/g, (_, entry) => "from '" + new URL(target(entry).default, lib).href + "'")
      const file = join(temp, id + '.mjs')
      writeFileSync(file, linked + '\nexport function run(root) {\n' + body + '\n}\n')
      assert.equal(typeof (await import(pathToFileURL(file).href)).run, 'function', id)
    }
  } finally { rmSync(temp, { recursive: true, force: true }) }
})

const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['typescript', '@types/react', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'typescript, @types/react and React 19 not found: set UI_DEPS to a node_modules folder that has them'

test('each React sample compiles against the declarations, names real exports and renders on a server', { skip }, async () => {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-parts-react-'))
  try {
    symlinkSync(deps, join(temp, 'node_modules'), 'dir')
    cpSync(lib, join(temp, 'lib'), { recursive: true })
    mkdirSync(join(temp, 'src'))
    mkdirSync(join(temp, 'out'))
    const ids = added.filter(id => partExamples[id].react)
    for (const id of ids) {
      const code = partExamples[id].react
      for (const [entry, names, typeOnly] of imports(code)) {
        if (!entry.startsWith('@remixxx/ui')) continue
        const to = target(entry)
        assert.ok(to?.types, id + ': ' + entry + ' is an entry of the package')
        if (typeOnly) continue
        assert.ok((['tile-canvas', 'list-detail', 'provider-row'].includes(id) ? ['core', id, 'react'] : id === 'cluster-canvas' || id === 'routing-canvas' ? ['core', id] :
          id === 'agent-field' ? ['react-agent-field'] : reactEntries).includes(entry.slice('@remixxx/ui/'.length)), id + ' takes its components from a React entry')
        const module = await import(pathToFileURL(join(temp, 'lib', to.default)).href)
        for (const name of names) assert.ok(module[name], id + ': ' + entry + ' exports ' + name)
      }
      for (const [, file] of code.matchAll(/^import '@remixxx\/ui\/([\w.-]+)'$/gm)) assert.equal(pkg.exports['./' + file], './' + file)
      writeFileSync(join(temp, 'src', id + '.tsx'), code + '\n')
    }
    // The strict settings of site/ui-checks/shell-contracts.sh, with the package name mapped to the copy.
    writeFileSync(join(temp, 'tsconfig.json'), JSON.stringify({
      compilerOptions: {
        strict: true, noUncheckedIndexedAccess: true, exactOptionalPropertyTypes: true, target: 'ES2022', module: 'ESNext',
        moduleResolution: 'bundler', jsx: 'react-jsx', lib: ['ES2022', 'DOM', 'DOM.Iterable'], types: ['react'], skipLibCheck: true,
        rootDir: 'src', outDir: 'out', paths: { '@remixxx/ui': ['./lib/index.d.ts'], '@remixxx/ui/*': ['./lib/*.d.ts'] },
      },
      include: ['src'],
    }))
    try {
      execFileSync(process.execPath, [join(temp, 'node_modules/typescript/bin/tsc'), '-p', temp], { encoding: 'utf8', stdio: 'pipe' })
    } catch (error) { assert.fail('The React samples do not compile:\n' + error.stdout) }
    const need = (await import('node:module')).createRequire(join(temp, 'package.json'))
    const React = need('react'), { renderToStaticMarkup } = need('react-dom/server')
    const props = { state: { status: 'pending', progress: 40, hint: 'Connecting' }, onRun() {}, onCreate: async () => {}, onDelete: async () => {}, onSearch() {}, onRetry() {}, onStop() {}, onConnect() {}, onCommand() {} }
    const expected = {
      'agent-field': /AgentComposer[^]*Atlas[^]*Send/,
      'routing-canvas': /Auto routing[^]*Kind of work[^]*Local model[^]*If it cannot/,
      'list-detail': /class="ui-list-detail" data-open=""[^]*role="region" aria-label="Sites"[^]*Back[^]*Harbour: 12 pages/,
      'provider-row': /role="list" aria-label="Agents"[^]*Northwind Agent[^]*Pro[^]*Signed in[^]*Sign out[^]*role="progressbar"[^]*aria-valuenow="42"[^]*42%/,
      'tile-canvas': /rd-page-header[^]*2000 found[^]*<canvas aria-hidden="true"[^]*role="listbox"[^]*Image 1 · In review/,
      'cluster-canvas': /Studio Mac[^]*Leads[^]*Harbour[^]*4/,
      'stat-layout': /class="mp-stack"[^]*<section class="mp-section"><header><h2>Macs<\/h2><small>Online machines<\/small><\/header><div class="mp-tiles"[^]*CPU load[^]*45%[^]*GPU \(Metal\)[^]*21.3 GB[^]*Mac Studio · Work[^]*Last 24 hours[^]*GPU time/,
      'four-panes': /Four panels[^]*Draft[^]*Notes[^]*Preview[^]*Review/,
      mark: /class="ui-mark"[^>]*role="img" aria-label="Remixxx"/,
      'brand-mark': /class="ui-brand-mark"[^>]*role="img" aria-label="Aperture"/,
      'virtual-list': /role="listbox"[^]*Notes 1[^]*Summary 10/, wizard: /Connection check[^]*aria-valuenow="40"[^]*Run the check/, 'pane-group': /Files[^]*Editor[^]*Output/,
      dialog: /New project/, confirm: /Delete the notes[^]*Nothing decided yet/, viewer: /Show the picture/, 'sort-list': />Customize</, 'card-grid': /<button[^>]*>.*Portfolio/, page: /<h3 class="ui-page-title">Files<\/h3>[^]*aria-label="Select Budget"[^]*Sheet/, 'form-field': /<label[^>]*>Email[^]*The sample sends nothing\.[^]*<select/, toast: /Save/,
      tooltip: /aria-label="Search"/, menu: /<button class="r-button">Notes<\/button>/, thread: /role="log"[^]*What changed in the build\?/, 'profile-head': /data-look="messages"[^]*class="r-profile-head"[^]*role="group" aria-label="Message actions"/,
      tree: /role="tree"[^]*plan\.[^]*readme\./, diff: /greet\.js[^]*removed [^]*greet\(name\)/, 'code-editor': /<textarea[^>]*aria-label="notes\.txt"[^>]*>first line\nsecond line<\/textarea>/, 'code-view': /first line[^]*second line/, terminal: /aria-label="Sample terminal"[^]*<textarea[^]*Control\+Shift\+Tab/, 'resource-card': /aria-label="plan\.md"[^]*Document[^]*Download/, 'markdown-view': /<h3>Spring exhibition<\/h3>/,
      'tab-strip': /role="tablist"[^]*Notes[^]*The content of/, 'status-block': /The import stopped[^]*Try again/, progress: /58 of 99 MB · about 40 seconds left/,
      'log-block': /Log · 2 lines/, 'log-list': /role="list"[^]*Live<\/span> · 2 lines today[^]*Pause/, preview: /aria-label="Preview of a sample page"[^]*role="radiogroup"[^]*Desktop, 1280 px wide[^]*<iframe[^]*<button[^>]*class="ui-pin"[^]*Desktop · 1280 px wide/, 'segment-bar': /role="radiogroup"[^]*aria-checked="true"[^>]*>Preview[^]*aria-label="Console, 2 errors"[^]*ui-segment-count/, 'prompt-chips': /role="group"[^]*aria-label="Goes with your message"[^]*aria-label="Note 1 on the menu button\. Open it"[^]*aria-label="Remove Note 1"[^]*<textarea/, 'list-foot': /12 of 37 sample rows[^]*Show 25 more/, 'step-list': /Failed[^]*2 links lead nowhere/, 'action-bar': /Enter the six digits\.[^]*Connect/,
      'symbol-picker': /aria-label="Marker of the project"[^]*role="searchbox"[^]*aria-label="Colour of the icon"[^]*aria-pressed="true" aria-label="Folder" title="Folder" tabindex="0"/,
      'log-errors': /class="ui-log-errors"[^]*2 errors[^]*Page · last at 14:31:07 · 14 times[^]*aria-label="Ask to fix: TypeError: menu.items is undefined"[^]*role="list"/,
      'field-result': /class="ui-field-hint ui-under"[^]*role="status"[^]*data-tone="passed"[^]*<small class="ui-under">[^]*Read and write passed[^]*aria-label="Test the sample store"/,
      'settings-usage': /class="r-button-room" data-room="Updating…">Refresh<[^]*aria-expanded="false"[^]*What the copies are[^]*data-small=""[^]*data-rows="apart"/,
      'settings-below': /data-stack=""><div class="pf-control-part" role="group" aria-label="Sample store">[^]*<div class="pf-control-part" role="group" aria-label="File name of the sample store">[^]*<input/,
      'command-line': /class="ui-command" role="group" aria-label="Command for the other device" data-source="join"[^]*<code class="ui-command-text" dir="ltr" translate="no" tabindex="0" role="textbox" aria-readonly="true" aria-label="Command for the other device">sample join --code 7F3A<\/code>[^]*data-look="plain"[^]*aria-label="Copy the build number"/,
      'status-strip': /class="ui-strip" role="group" aria-label="Status of the sample Mac"[^]*data-part="engine" data-tone="ok"[^]*aria-label="Engine, Ready"[^]*class="ui-strip-dot"[^]*data-part="memory" data-tone="neutral" data-end=""[^]*class="ui-strip-meter"[^]*26\.8 of 48 GB/,
      'search-button': /<button[^>]*class="ui-search-button"[^>]*aria-label="Search or jump to…" aria-keyshortcuts="Meta\+K" title="Search or jump to… \(⌘K\)"[^]*class="ui-search-button-text">Search or jump to…<[^]*<kbd class="ui-search-button-key" dir="ltr" aria-hidden="true">⌘K<\/kbd>/,
      'machine-footer': /class="ui-machine" data-open=""[^]*aria-expanded="true"[^]*aria-label="Sample MacBook Pro, machine details"[^]*class="ui-machine-dot" data-tone="ok"[^]*role="img" aria-label="RAM, 26\.8 \/ 48 GB"[^]*Sharing 40%[^]*type="range"[^]*aria-valuetext="40 percent, green"/,
      'metric-tiles': /class=\"ui-metrics\" role=\"group\" aria-label=\"Metrics\"[^]*<button[^>]*class=\"ui-metric\" data-metric=\"requests\" data-tint=\"ram\"[^>]*aria-pressed=\"true\"[^]*class=\"ui-metric-dot\"[^]*class=\"ui-metric-value\">4<[^]*data-metric=\"latency\" data-tint=\"orange\"[^>]*aria-pressed=\"false\"/,
      'insight-card': /<section class=\"ui-insight\" aria-label=\"Routing insight\">[^]*class=\"ui-insight-kicker\">Routing insight · 24h<[^]*<h3 class=\"ui-insight-headline\">Settings · 4 calls<\/h3>[^]*<button type=\"button\" class=\"ui-insight-action\" tabindex=\"0\" aria-label=\"Compare routes\">Compare routes →</,
      'route-flow': /class=\"ui-routes\" role=\"group\" aria-label=\"Task routing\"[^]*class=\"ui-routes-source-title\">Model<[^]*<svg[^>]*class=\"ui-routes-lines\"[^>]*aria-hidden=\"true\"[^]*class=\"ui-routes-dash\"[^]*<button[^>]*class=\"ui-route\" data-route=\"settings\"[^]*class=\"ui-route-amount\">4 calls<[^]*0\.03 s median/,
      'notice-strip': /class=\"ui-notice-strip\" role=\"group\" aria-label=\"Needs a look\"[^]*<button[^>]*class=\"ui-notice-part\" data-part=\"autopilot\" data-tone=\"error\"[^]*class=\"ui-notice-text\">Autopilot does not answer<[^]*data-part=\"budget\" data-tone=\"warn\"/,
      'welcome': /class=\"ui-welcome\"[^]*<aside class=\"ui-welcome-brand\" aria-label=\"Sample\">[^]*<h1 class=\"ui-welcome-title\" aria-label=\"Welcome to Sample\">[^]*class=\"ui-welcome-step\" data-state=\"current\" aria-current=\"step\"[^]*<h2 class=\"ui-welcome-heading\">Choose a Hub<\/h2>[^]*role=\"radiogroup\" aria-label=\"Where the Hub runs\"[^]*role=\"radio\" aria-checked=\"true\" data-choice=\"local\"[^]*class=\"ui-welcome-primary\"/,
      'action-card': /<button type=\"button\" class=\"r-button\" data-tone=\"outline\">Site online<\/button>/,
      'share-slider': /role="group" aria-label="How much of this Mac to share" data-zone="green"/,
      'resource-cards': /role="group" aria-label="What this Mac shares"/,
      'annotation': /role="toolbar" aria-label="Annotate"/,
      'capacity-cards': /class="ui-capacity" role="group" aria-label="Memory by Mac"/,
      'link-lines': /class="ui-links" role="group" aria-label="Who asks and which Mac answers"/,
      'machine-panel': /class="ui-panel" role="group" aria-label="Sample app status"[^]*ui-panel-card[^]*Paused by you[^]*aria-label="Memory, 26.8 of 48 GB"/,
      zoom: /class="ui-zoom" role="group" aria-label="Zoom"[^]*Actual Size, 100%/,
      'size-steps': /class="ui-size-steps" role="radiogroup" aria-label="Monitor size"[^]*aria-label="Standard size"/,
      'pick-list': /class="ui-pick" role="group" aria-label="Posts of this Mac"/,
      'code-check': /role="group" aria-label="Check on the other device"[^]*aria-hidden="true" translate="no">7F3A<[^]*class="ui-spoken">7, F, 3, A<[^]*Refuse[^]*Allow/,
      slider: /<label[^>]*>Pages per run[^]*<input type="range"[^>]*aria-describedby="[^"]+" aria-valuetext="200"[^]*class="ui-slider-input rp-range"[^>]*aria-valuetext="Low"/,
      'range-slider': /role="group"[^]*aria-label="Earliest hour"[^]*aria-label="Latest hour"[^]*8 – 22/, avatar: /<span class="r-avatar ui-avatar"[^>]*role="img" aria-label="Mira Kovac"[^>]*>MK<\/span>/,
      'shade-picker': /class="ui-shade"[^]*role="slider"[^>]*aria-label="Color"[^]*role="slider"[^>]*aria-label="Hue"[^]*#2C68C7/,
      'file-drop': /role="group" aria-label="Key file"[^]*Drop the key file or paste the key[^]*<button[^>]*>.*Choose a file<\/button><input type="file" hidden=""[^]*role="alert"/,
      'duo-icon': /aria-label="Switch to split diff"><svg[^>]*class="ui-duo-icon" data-sign="diffTile"[^]*class="ui-duo-remove"[^]*class="ui-duo-add"/,
      'empty-page': /data-size="page"[^]*No file is open/, spinner: /Looking for devices/, 'fact-list': /<code>sample-device\.example<\/code>/,
      'column-list': /<table[^]*aria-label="Sample sites"[^]*<a [^>]*href="#garden"[^]*3 of 12 sample sites/,
      'table-looks': /data-look="plain"[^]*data-note=""[^]*What it is[^]*data-look="framed-header"[^]*data-density="regular"/,
      'time-picker': /<input[^>]*role="combobox"[^>]*aria-label="Time"[^]*<div class="ui-menu-root ui-time-pop" popover="manual">/,
      'date-range': /<button[^>]*aria-haspopup="dialog"[^>]*aria-label="Period: Last 7 days, [^"]*"[^]*<dialog class="ui-date-pop" aria-label="Period"><\/dialog>/,
      review: /role="region" aria-label="Review"[^]*role="radiogroup" aria-label="Review queue"[^]*Spring menu[^]*<strong dir="auto">@mira<\/strong>[^]*data-action="approve"/,
      timeline: /<figure[^>]*aria-label="Timeline"[^]*<ol[^>]*role="list"[^]*Request received[^]*Read context[^]*Run writing model[^]*Response sent/,
      'bar-list': /role="slider"[^>]*aria-label="Why imports stopped"[^>]*aria-valuetext="The file is not complete, 3, 50% of the total"[^]*Evening[^]*View data/,
      funnel: /role="slider"[^>]*aria-valuetext="Visits, 1,200"[^]*<polygon[^]*Trials[^]*65%[^]*aria-valuetext="0 to 5 min, 120, 13% of the total"/,
      directory: /<h2[^>]*>Sample tools[^]*<a[^>]*class="ui-dir-press"[^>]*href="#notes"[^]*Plan the week/,
      'search-picker': /role="combobox"[^]*Recent[^]*role="option"[^]*Garden notes[^]*All 3 sites/,
      'settings-intro': /class="pf-intro-text"><h3>Find what you wrote[^]*class="pf-intro-media"[^]*<img/,
      'settings-split': /class="pf-split-main"[^]*Play a sound[^]*class="pf-split-media"[^]*<img/,
      'settings-group': /<h4[^>]*><button[^>]*aria-expanded="true"[^]*Notes[^]*aria-expanded="false"[^]*Yesterday/, 'settings-output': /data-tone="error" data-dot=""[^]*<pre><span>[^<]*not found[^]*role="alert">The check failed\./,
      settings: /<h2[^>]*>Sample settings[^]*<h3[^>]*>General[^]*aria-label="Keep a copy"[^]*<a class="pf-press"[^>]*href="#storage"/,
    }
    for (const id of ids) {
      const file = join(temp, 'out', id + '.mjs')
      const built = readFileSync(join(temp, 'out', id + '.js'), 'utf8').replace(/^import '[^']+';?\n/gm, '')
        .replace(/from '@remixxx\/ui\/([\w-]+)'/g, "from '../lib/$1.js'")
      writeFileSync(file, built)
      const Sample = (await import(pathToFileURL(file).href)).default
      assert.equal(typeof Sample, 'function', id + ' exports its component as default')
      const html = renderToStaticMarkup(React.createElement(Sample, props))
      if (id === 'stat-layout') {
        assert.deepEqual(html.split('class="mp-tiles"').slice(1).map(group => group.match(/data-component="StatTile"/g)?.length), [4, 8])
      }
      if (id === 'diff') {
        assert.match(html, /data-language="JavaScript"/)
        assert.match(html, /<span data-code="name">greet<\/span>\(name\)/)
        const source = html.replace(/<span data-code="(?:name|string)">([^<]*)<\/span>/g, '$1')
        assert.match(source, /removed <\/span>greet\(&#x27;you&#x27;\)[^]*added <\/span>greet\(name\)[^]*added <\/span>part\(name\)/)
        assert.match(source, expected[id], id)
      } else assert.match(html, expected[id], id)
    }
  } finally { rmSync(temp, { recursive: true, force: true }) }
})

test('the package README lists every entry, marks the ones without code and imports only real exports', async () => {
  const docs = read('lib/README.md')
  const [working, contracts] = docs.split('Entries with declarations only:')
  for (const [key, to] of Object.entries(pkg.exports)) {
    const name = key === '.' ? '`@remixxx/ui`' : key.endsWith('.css') ? key.slice(2) : '`@remixxx/ui/' + key.slice(2) + '`'
    const hasCode = typeof to === 'string' || 'default' in to
    assert.ok((hasCode ? working : contracts.split('\n## ')[0]).includes(name), name + (hasCode ? ' is listed' : ' is listed as a contract'))
    if (!hasCode) assert.ok(!existsSync(new URL(key.slice(2) + '.js', lib)), key + ' has no code')
  }
  assert.match(contracts, /It holds types and no code/)
  // Every declared component exists: an editor must not offer one that is not there.
  const declared = [...read('lib/react-shell.d.ts').matchAll(/^export (?:declare )?function (\w+)/gm)].map(match => match[1])
  const built = [...read('lib/react-shell.js').matchAll(/^export const (\w+)/gm)].map(match => match[1])
  assert.deepEqual(declared.filter(name => !built.includes(name)), [])
  assert.deepEqual(built.filter(name => !declared.includes(name)), [])
  for (const block of docs.matchAll(/```(?:js|tsx|html)\n([^]*?)```/g)) {
    for (const [, names, from] of block[1].matchAll(/import \{ ([^}]+) \} from '([^']+)'/g)) {
      const file = from.startsWith('./lib/') ? from.slice(6) : target(from)?.default?.slice(2)
      if (!from.startsWith('./lib/') && !from.startsWith('@remixxx/ui')) continue
      assert.ok(file && existsSync(new URL(file, lib)), from)
      const source = read('lib/' + file)
      if (/from ["']react["']/.test(source)) {
        // A React entry cannot load here without React: read its declarations.
        // The React entry re-exports its charts, navigation, overlays and feedback files.
        const own = read('lib/' + file.replace(/\.js$/, '.d.ts'))
        const types = own + [...own.matchAll(/from ["']\.\/(react-[\w-]+)(?:\.js)?["']/g)].map(match => read('lib/' + match[1] + '.d.ts')).join('\n')
        for (const name of names.split(', ')) assert.match(types, new RegExp('export (declare )?(function|const) ' + name + '\\b'), from + ' declares ' + name)
      } else {
        const module = await import(new URL(file, lib).href)
        for (const name of names.split(', ')) assert.ok(name in module, from + ' exports ' + name)
      }
    }
    for (const [, file] of block[1].matchAll(/import '@remixxx\/ui\/([\w.-]+)'/g)) assert.equal(pkg.exports['./' + file], './' + file)
  }
  // The size table names the version it was measured for, so a new version asks for a new measurement.
  assert.ok(docs.includes('Sizes of ' + pkg.version + ' after bundling') && /\| One button \| \d+\.\d KB \|/.test(docs))
})
