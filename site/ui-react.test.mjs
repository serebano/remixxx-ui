// When the React form of a component puts its changes in the document: node --test site/ui-react.test.mjs
// jsdom, React 19 and react-dom come from UI_DEPS or node_modules. Without them these tests are skipped with a note.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
const rest = () => new Promise(done => setTimeout(done, 40))

let w, doc, React, createRoot, react, R
if (deps) {
  const temp = mkdtempSync(join(tmpdir(), 'remixxx-react-'))
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const need = createRequire(join(temp, 'package.json'))
  w = new (need('jsdom').JSDOM)('<!doctype html><html lang="en"><body></body></html>', { pretendToBeVisual: true }).window
  doc = w.document
  // No layout here, so no size is ever reported: what these tests see does not wait for one.
  w.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
  // Not an act environment: act would hide when React does its work.
  Object.assign(globalThis, { window: w, document: doc, ResizeObserver: w.ResizeObserver, AbortController: w.AbortController, AbortSignal: w.AbortSignal })
  React = need('react'); createRoot = need('react-dom/client').createRoot
  ;({ react } = await import(pathToFileURL(join(temp, 'lib/core.js')).href))
  R = await import(pathToFileURL(join(temp, 'lib/react-shell.js')).href)
  test.after(() => { rmSync(temp, { recursive: true, force: true }); w.close() })
}
const h = (...args) => React.createElement(...args)
/** Mounts an element. `first` is what `look` finds in the task of React's commit, before a browser could paint. */
async function mount(element, look, strict) {
  const host = doc.body.appendChild(doc.createElement('div')), root = createRoot(host)
  let first, seen = false
  const see = new w.MutationObserver(() => { if (!seen) { seen = true; first = look(host) } })
  see.observe(host, { childList: true })
  root.render(strict ? h(React.StrictMode, null, element) : element)
  // A busy machine may need longer than one rest until React has rendered.
  for (const end = Date.now() + 5000; !seen && Date.now() < end;) await rest()
  await rest()
  see.disconnect()
  assert.ok(seen, 'React has rendered')
  return { host, first, root, end: async () => { root.unmount(); await rest(); host.remove() } }
}
/** A small component with an engine. It counts its views, and shows how often a change was asked for. */
function probe(onAttach) {
  const log = { views: 0, attached: 0, engines: [] }
  const definition = {
    make(self) {
      const e = { n: 0, ask() { e.n++; self.render() }, attach() { log.attached++; onAttach?.(e); return () => { log.attached-- } } }
      log.engines.push(e)
      return e
    },
    view(p, h, self) { log.views++; return h('p', { ref: self.root }, String(self.e.n)) },
  }
  return [react(definition, React), log]
}

for (const strict of [false, true]) {
  const form = strict ? 'StrictMode' : 'React'
  test(form + ': the contents of a tab are in the pane group before the first paint', { skip }, async () => {
    const layout = { kind: 'split', id: 'root', axis: 'x', sizes: [.3, .7], children: [{ kind: 'pane', id: 'a' }, { kind: 'pane', id: 'b' }] }
    const strip = () => h(R.TabStrip, { label: 'Files', tabs: [{ id: 't1', label: 'Notes' }], selected: 't1', labels: { more: 'More tabs', close: name => 'Close ' + name }, onSelect() {} })
    const group = h(R.PaneGroup, { label: 'Work', layout, paneLabel: id => id, labels: { resize: name => name }, onLayoutChange() {}, renderPane: id => id === 'a' ? strip() : 'b', renderPanel: id => h('p', null, 'Contents of ' + id) })
    const view = await mount(group, host => host.querySelector('.ui-pane-panel p')?.textContent, strict)
    assert.equal(view.first, 'Contents of t1')
    await view.end()
  })

  test(form + ': a change asked for while attaching is there before the first paint', { skip }, async () => {
    const [Probe, log] = probe(e => { if (!e.n) e.ask() }), view = await mount(h(Probe), host => host.textContent, strict)
    assert.equal(view.first, '1')
    if (!strict) assert.equal(log.views, 2, 'one view, and one for the change')
    await view.end()
  })

  test(form + ': a component taken down and mounted again leaves nothing attached and asks for nothing', { skip }, async () => {
    const errors = [], was = console.error
    console.error = (...args) => errors.push(args.join(' '))
    try {
      const [Probe, log] = probe()
      for (let i = 0; i < 3; i++) {
        const view = await mount(h(Probe), host => host.textContent, strict)
        assert.equal(log.attached, 1)
        log.engines.at(-1).ask()
        await view.end()
        assert.equal(log.attached, 0)
        const views = log.views
        for (const e of log.engines) e.ask()
        await rest()
        assert.equal(log.views, views)
      }
      assert.deepEqual(errors, [])
    } finally { console.error = was }
  })
}

test('React: a component that asks for nothing renders once, and a later change is there in the same task', { skip }, async () => {
  const [Probe, log] = probe(), view = await mount(h(Probe), host => host.textContent)
  assert.equal(log.views, 1)
  log.engines[0].ask()
  await Promise.resolve()
  await Promise.resolve()
  assert.equal(view.host.textContent, '1', 'a scroll event and the rows it brings in reach the screen in the same frame')
  assert.equal(log.views, 2)
  await view.end()
})
