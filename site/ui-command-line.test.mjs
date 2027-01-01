import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// A copy of the library beside the tools, so that its React entry finds React.
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-command-line-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('commandLine shows one line, copies through the host and says so', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { commandLine } = await load('command-line')
    const copies = []
    let fail = false
    const view = commandLine({ label: 'Command for the Admin Mac', text: 'sample join --code 7F3A', source: 'join', className: 'mine',
      onCopy: (text, source) => { copies.push([text, source]); if (fail) throw new Error('no clipboard') } })
    document.querySelector('main').append(view)
    assert.deepEqual([view.className, view.getAttribute('role'), view.getAttribute('aria-label'), view.dataset.source, view.hasAttribute('data-look')],
      ['ui-command mine', 'group', 'Command for the Admin Mac', 'join', false])
    const [code, button, said] = view.children
    assert.deepEqual([code.tagName, code.className, code.textContent, code.dir, code.getAttribute('translate'), code.tabIndex], ['CODE', 'ui-command-text', 'sample join --code 7F3A', 'ltr', 'no', 0])
    assert.deepEqual([button.tagName, button.type, button.textContent, button.dataset.size, button.dataset.tone], ['BUTTON', 'button', 'Copy', 'small', 'ghost'])
    assert.deepEqual([said.className, said.getAttribute('role'), said.textContent], ['ui-spoken', 'status', ''])
    button.click()
    await tick(); await tick()
    assert.deepEqual(copies, [['sample join --code 7F3A', 'join']])
    assert.deepEqual([view.children[1].textContent, view.children[2].textContent], ['Copied', 'Copied'])
    // The same elements: focus stays on the button.
    assert.equal(view.children[1], button)
    // Another line, own words, and a copy that fails.
    fail = true
    view.update({ text: 'sample allow K29', labels: { copyText: 'Take', failed: 'Not copied' }, copyName: 'Take the command' })
    await tick()
    assert.equal(code.textContent, 'sample allow K29')
    button.click()
    await tick(); await tick()
    assert.deepEqual(copies[1], ['sample allow K29', 'join'])
    assert.deepEqual([button.textContent, button.getAttribute('aria-label'), said.textContent], ['Take', 'Take the command', 'Not copied'])
    const plain = commandLine({ label: 'Build number', text: '204', look: 'plain' })
    assert.equal(plain.dataset.look, 'plain')
    view.dispose(); plain.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('CommandLine: the React form is the same markup, and the styles keep one line in a control-high box', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { CommandLine } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(CommandLine, { label: 'Command', text: 'sample join', source: 'join' }))
  assert.equal(html, '<div class="ui-command" role="group" aria-label="Command" data-source="join"><code class="ui-command-text" dir="ltr" translate="no" tabindex="0" role="textbox" aria-readonly="true" aria-label="Command">sample join</code>'
    + '<button type="button" class="r-button ui-action" data-tone="ghost" data-size="small" data-action="copy" tabindex="0">' + html.slice(html.indexOf('<svg'), html.indexOf('</svg>') + 6) + 'Copy</button><span class="ui-spoken" role="status"></span></div>')
  const css = read('command-line.css')
  assert.match(css, /^:where\(\.ui-command\) \{ inline-size: 100% \}$/m)
  assert.match(css, /\.ui-command \{[^}]*grid-template-columns: minmax\(0, 1fr\) auto;[^}]*min-block-size: var\(--ui-control\)[^}]*border: 1px solid var\(--ui-stroke\); border-radius: var\(--ui-radius\); background: var\(--rx-panel\)/)
  assert.match(css, /\.ui-command-text \{[^}]*overflow-x: auto;[^}]*white-space: pre; font: var\(--ui-mono\)[^}]*user-select: text/)
  assert.match(css, /\.ui-command\[data-look=plain\] \{ display: inline-grid;[^}]*padding: 0; border: 0; background: none/)
  const pkg = JSON.parse(read('package.json'))
  assert.deepEqual(pkg.exports['./command-line'], { types: './command-line.d.ts', default: './command-line.js' })
  assert.equal(pkg.exports['./command-line.css'], './command-line.css')
})
