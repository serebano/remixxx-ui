// The pane group without a browser: node --test site/ui-pane-group.test.mjs
// Layout comes from the test: a size through the ResizeObserver, pointers and keys as plain events. What needs
// The React test needs React 19 and react-dom, found as in ui-shell.test.mjs, and is skipped with a note without them.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { tinyDom } from './ui-checks/tiny-dom.mjs'
import { definition, paneGroup, paneReflow } from './ui/lib/pane-group.js'
import { panelId } from './ui/lib/tab-panel.js'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'react/package.json')) && existsSync(join(dir, 'react-dom/package.json')))

// The small document, with what the group uses beyond the virtual list: capture, classes, a subtree query, rectangles.
function page() {
  const env = tinyDom(), proto = Object.getPrototypeOf(env.document.body)
  env.reads = 0
  env.captured = null
  Object.assign(proto, {
    setPointerCapture(id) { env.captured = [this, id] },
    hasPointerCapture(id) { return env.captured?.[0] === this && env.captured[1] === id },
    releasePointerCapture() { env.captured = null },
    getBoundingClientRect() { env.reads++; return this.rect ?? { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 } },
    closest(selector) { const is = node => selector[0] === '.' ? node.classList?.contains(selector.slice(1)) : node.attributes?.has(selector.slice(1, -1)); let node = this; while (node && !is(node)) node = node.parentNode; return node ?? null },
    querySelectorAll(selector) {
      const is = node => selector[0] === '.' ? node.classList.contains(selector.slice(1)) : node.attributes.has(selector.slice(1, -1)), out = []
      const visit = node => { for (const kid of node.children) { if (is(kid)) out.push(kid); visit(kid) } }
      visit(this)
      return out
    },
  })
  for (const [name, get] of Object.entries({ classList() { return { contains: name => (this.attributes.get('class') ?? '').split(' ').includes(name) } }, inert() { return this.attributes.has('inert') } })) {
    Object.defineProperty(proto, name, { get, configurable: true })
  }
  env.document.defaultView.getComputedStyle = () => ({ getPropertyValue: () => '46px' })
  globalThis.document = env.document
  return env
}
const tick = () => new Promise(done => setTimeout(done, 0))
const pane = (id, more) => ({ kind: 'pane', id, ...more })
const split = (id, axis, sizes, ...children) => ({ kind: 'split', id, axis, sizes, children })
const three = () => split('root', 'x', [.3, .7], pane('side'), split('right', 'y', [.6, .4], pane('main'), pane('tools')))
const names = { side: 'Files', main: 'Chat', tools: 'Tools' }
const part = (group, key, value) => group.children.find(node => node.attributes.get(key) === value)
const css = node => ['left', 'top', 'width', 'height'].map(name => node.css.get(name)).join(' ')
// The rectangle in pixels in a group of that size: 'calc(30% + 1px)' of 1000 is 301.
const at = (node, W, H) => ['left', 'top', 'width', 'height'].map((name, i) => {
  const [, share = 0, , more = 0] = node.css.get(name).match(/^(?:calc\()?(?:(-?[\d.]+)%)?( \+ )?(?:(-?[\d.]+)px)?\)?$/)
  return Math.round((share / 100 * (i % 2 ? H : W) + +more) * 100) / 100
})
const press = (node, type, more) => node.dispatchEvent({ type, isPrimary: true, button: 0, pointerId: 1, clientX: 0, clientY: 0, preventDefault() { this.defaultPrevented = true }, stopPropagation() {}, ...more })
const key = (node, name, more) => press(node, 'keydown', { key: name, ...more })

// A host as the contract describes it: it owns the layout and passes it back.
function host(layout, more = {}) {
  const seen = { layouts: [], made: [], disposed: [] }
  const content = id => Object.assign(document.createElement('section'), { dispose: () => seen.disposed.push(id) })
  const group = paneGroup({
    label: 'Workspace', layout, paneLabel: id => names[id] ?? id, labels: { resize: name => 'Resize ' + name },
    renderPane: id => { seen.made.push(id); return more.strips?.[id] ?? content(id) },
    onLayoutChange: next => { seen.layouts.push(next); if (!more.deaf) group.update({ layout: seen.layout = next }) },
    ...more.options,
  })
  seen.layout = layout
  document.body.appendChild(group)
  return { group, seen }
}

test('panes and separators are flat children placed by shares, with their roles and names', async () => {
  page()
  const { group } = host(three())
  assert.equal(group.getAttribute('role'), 'group')
  assert.equal(group.getAttribute('aria-label'), 'Workspace')
  assert.deepEqual(group.children.map(node => node.getAttribute('data-pane') ?? node.getAttribute('data-sep') ?? node.getAttribute('class')), ['side', 'main', 'tools', 'root:0', 'right:0', 'ui-pane-drop'])
  const side = part(group, 'data-pane', 'side'), main = part(group, 'data-pane', 'main'), tools = part(group, 'data-pane', 'tools')
  assert.equal(side.getAttribute('role'), 'region')
  assert.equal(side.getAttribute('aria-label'), 'Files')
  assert.equal(side.tabIndex, -1)
  // The 1 px of each separator is taken from the room before the shares are applied.
  assert.equal(css(side), '0px 0px calc(30% + -0.3px) 100%')
  assert.equal(css(main), 'calc(30% + 0.7px) 0px calc(70% + -0.7px) calc(60% + -0.6px)')
  assert.equal(css(tools), 'calc(30% + 0.7px) calc(60% + 0.4px) calc(70% + -0.7px) calc(40% + -0.4px)')
  const bar = part(group, 'data-sep', 'root:0'), cross = part(group, 'data-sep', 'right:0')
  assert.equal(css(bar), 'calc(30% + -0.3px) 0px 1px 100%')
  assert.equal(css(cross), 'calc(30% + 0.7px) calc(60% + -0.6px) calc(70% + -0.7px) 1px')
  assert.equal(bar.getAttribute('role'), 'separator')
  assert.equal(bar.getAttribute('aria-orientation'), 'vertical')
  assert.equal(cross.getAttribute('aria-orientation'), 'horizontal')
  assert.equal(bar.getAttribute('aria-label'), 'Resize Files')
  assert.equal(bar.getAttribute('aria-controls'), side.id)
  assert.deepEqual(['now', 'min', 'max'].map(name => bar.getAttribute('aria-value' + name)), ['30', '0', '100'])
  assert.equal(bar.tabIndex, 0)
})

test('a new layout moves nothing in the document, asks for content once and disposes what leaves', async () => {
  const env = page(), { group, seen } = host(three())
  const nodes = Object.fromEntries(['side', 'main', 'tools'].map(id => [id, part(group, 'data-pane', id)]))
  const inserted = env.count.inserted
  // The same panes in another arrangement, with one folded.
  group.update({ layout: split('root', 'y', [.5, .5], split('right', 'x', [.5, .5], pane('tools'), pane('main')), pane('side', { collapsed: true })) })
  await tick()
  assert.deepEqual(seen.made, ['side', 'main', 'tools'], 'renderPane ran once for each pane')
  assert.equal(env.count.inserted - inserted, 0, 'no node was inserted or moved')
  for (const id in nodes) assert.equal(part(group, 'data-pane', id), nodes[id])
  assert.deepEqual(group.children.slice(0, 3).map(node => node.getAttribute('data-pane')), ['side', 'main', 'tools'], 'document order is the order of arrival')
  assert.equal(css(nodes.tools), '0px 0px calc(50% + -0.5px) calc(100% + -1px)', 'the only visible child of the root takes all of it but the line that brings the other back')
  assert.equal(nodes.side.getAttribute('data-collapsed'), '')
  assert.equal(nodes.side.getAttribute('inert'), '')
  assert.equal(css(nodes.side), '0px 0px calc(30% + -0.3px) 100%', 'a folded pane keeps its rectangle and is only hidden')
  group.update({ layout: split('root', 'x', [.5, .5], pane('main'), pane('extra')) })
  await tick()
  assert.deepEqual(seen.disposed.sort(), ['side', 'tools'])
  assert.deepEqual(seen.made, ['side', 'main', 'tools', 'extra'])
  assert.equal(part(group, 'data-pane', 'main'), nodes.main)
  group.dispose()
  assert.deepEqual(seen.disposed.sort(), ['extra', 'main', 'side', 'tools'])
  assert.equal(env.count.listeners, 0, 'no listener is left')
  assert.equal(env.observers.size, 0, 'no observer is left')
})

test('minimum and maximum hold while they fit, nested splits have a minimum, and shares win when they do not', async () => {
  const env = page()
  const limits = { side: { min: 200, max: 260, collapsible: true }, main: { min: 320 }, tools: { min: { x: 300, y: 120 } } }
  const { group } = host(three(), { options: { paneLimits: id => limits[id] } })
  const side = part(group, 'data-pane', 'side'), main = part(group, 'data-pane', 'main'), bar = part(group, 'data-sep', 'root:0')
  env.resize([group, 600, 1001])
  await tick()
  assert.equal(css(side), '0px 0px 260px 100%', '30% of 1000 is 300: the maximum of 260 holds')
  assert.equal(css(main), '261px 0px calc(100% + -261px) calc(60% + -0.6px)')
  assert.deepEqual(['now', 'min', 'max'].map(name => bar.getAttribute('aria-value' + name)), ['26', '20', '26'])
  env.resize([group, 600, 601])
  await tick()
  assert.equal(css(side), '0px 0px 200px 100%', '30% of 600 is 180: the minimum of 200 holds')
  // The split on the right needs 320 across (the larger of its two), so the side stops at 280 in a group of 601.
  limits.side = { min: 100 }
  env.resize([group, 600, 401])
  await tick()
  assert.equal(css(side), '0px 0px calc(30% + -0.3px) 100%', '100 + 320 do not fit in 400: the shares are applied as given')
  env.resize([group, 600, 441])
  await tick()
  assert.equal(css(side), '0px 0px calc(100% + -321px) 100%', 'the nested split keeps 320, the side gets the rest')
})

test('a split is shown stacked below a width and its layout stays as it is', async () => {
  const env = page(), { group, seen } = host(three(), { options: { splitRules: id => id === 'root' ? { stackBelow: 500 } : {} } })
  const side = part(group, 'data-pane', 'side'), bar = part(group, 'data-sep', 'root:0')
  env.resize([group, 800, 499])
  await tick()
  assert.equal(css(side), '0px 0px 100% calc(30% + -0.3px)')
  assert.equal(bar.getAttribute('aria-orientation'), 'horizontal')
  key(bar, 'ArrowDown')
  await tick()
  assert.equal(seen.layouts.length, 1)
  assert.equal(seen.layout.axis, 'x', 'the reported layout keeps axis x')
  assert.ok(Math.abs(seen.layout.sizes[0] * 799 - (.3 * 799 + 8)) < .01, 'the arrow moved the line by 8 px along the stacked axis')
  env.resize([group, 800, 500])
  await tick()
  assert.equal(bar.getAttribute('aria-orientation'), 'vertical')
})

test('keys on a separator report a complete layout and change nothing by themselves', async () => {
  const env = page(), limits = { side: { min: 200, max: 400, collapsible: true }, main: { min: 320 } }
  const { group, seen } = host(three(), { deaf: true, options: { paneLimits: id => limits[id] } })
  const side = part(group, 'data-pane', 'side'), bar = part(group, 'data-sep', 'root:0'), before = css(side)
  key(bar, 'ArrowRight')
  assert.equal(seen.layouts.length, 0, 'without a size nothing can be resized')
  env.resize([group, 600, 1001])
  await tick()
  const px = layout => Math.round(layout.sizes[0] * 1000)
  key(bar, 'ArrowRight')
  key(bar, 'ArrowLeft', { shiftKey: true })
  key(bar, 'Home')
  key(bar, 'End')
  key(bar, 'ArrowUp')
  await tick()
  assert.deepEqual(seen.layouts.map(px), [308, 260, 200, 400])
  assert.equal(css(side), before, 'the host did not pass a layout, so nothing moved')
  assert.equal(seen.layouts[0].children[1], seen.layout.children[1], 'what did not change keeps its object')
  assert.deepEqual(seen.layouts[0].sizes.reduce((a, b) => a + b), 1)
  key(bar, 'Enter')
  assert.equal(seen.layouts.at(-1).children[0].collapsed, true)
  assert.deepEqual(seen.layouts.at(-1).sizes, [.3, .7], 'a folded pane keeps its share')
  group.update({ layout: seen.layouts.at(-1) })
  await tick()
  assert.equal(side.getAttribute('data-collapsed'), '')
  assert.equal(bar.getAttribute('aria-valuenow'), '0')
  key(bar, 'ArrowRight')
  assert.equal(seen.layouts.length, 5, 'arrows do not unfold')
  key(bar, 'Enter')
  assert.equal(seen.layouts.at(-1).children[0].collapsed, false)
  // The separator between main and tools belongs to the one before it, which cannot fold: Enter does nothing.
  key(part(group, 'data-sep', 'right:0'), 'Enter')
  assert.equal(seen.layouts.length, 6)
})

test('dragging paints once per frame, reads no layout, touches only the two neighbours and reports at release', async () => {
  const env = page(), limits = { side: { min: 200, collapsible: true }, main: { min: 320 } }
  const { group, seen } = host(split('root', 'x', [.3, .4, .3], pane('side'), pane('main'), pane('tools')), { options: { paneLimits: id => limits[id] } })
  env.resize([group, 600, 1002])
  await tick()
  const [side, main, tools] = ['side', 'main', 'tools'].map(id => part(group, 'data-pane', id)), bar = part(group, 'data-sep', 'root:0'), other = part(group, 'data-sep', 'root:1')
  const start = [side, main, tools, bar, other].map(css)
  assert.equal(css(side), '0px 0px calc(30% + -0.6px) 100%')
  env.reads = env.count.scrollReads = 0
  press(bar, 'pointerdown', { clientX: 300 })
  assert.notEqual(document.activeElement, bar, 'the browser moves focus on a press: focus set by a script shows a ring after a key was used')
  assert.equal(group.getAttribute('data-dragging'), 'x')
  for (const x of [310, 330, 350]) press(bar, 'pointermove', { clientX: x })
  assert.equal(env.count.frames.length, 1, 'three moves ask for one frame')
  assert.equal(css(side), start[0], 'nothing is written before the frame')
  env.frame()
  const box = node => at(node, 1002, 600), wide = node => box(node)[2]
  assert.deepEqual(box(side), [0, 0, 350, 600])
  assert.deepEqual(box(main), [351, 0, 350, 600])
  assert.deepEqual(box(bar), [350, 0, 1, 600])
  assert.equal(css(tools), start[2], 'the third pane is not written')
  assert.equal(css(other), start[4])
  press(bar, 'pointermove', { clientX: 120 })
  env.frame()
  assert.equal(wide(side), 200, 'the minimum holds above half of it')
  press(bar, 'pointermove', { clientX: 99 })
  env.frame()
  assert.equal(side.css.get('visibility'), 'hidden', 'under half of the minimum the pane folds')
  assert.deepEqual(box(main), [1, 0, 700, 600])
  assert.deepEqual(box(bar), [0, 0, 1, 600])
  press(bar, 'pointermove', { clientX: 900 })
  env.frame()
  assert.equal(side.css.get('visibility'), undefined)
  assert.equal(wide(main), 320, 'the other neighbour stops at its minimum')
  assert.equal(seen.layouts.length, 0, 'onLayoutChange is never called while dragging')
  assert.equal(env.reads + env.count.scrollReads, 0, 'no layout was read')
  press(bar, 'pointermove', { clientX: 370 })
  press(bar, 'pointerup', { clientX: 370 })
  await tick()
  assert.equal(seen.layouts.length, 1, 'one call at release, with the last position')
  assert.deepEqual(seen.layout.sizes.map(share => Math.round(share * 1000)), [370, 330, 300])
  assert.equal(css(side), '0px 0px calc(37% + -0.74px) 100%', 'the view shows what the host passed')
  assert.equal(group.getAttribute('data-dragging'), null)
  assert.equal(env.captured, null)
  // Folding by drag: the pane keeps the share it had, and the others keep what is seen.
  press(bar, 'pointerdown', { clientX: 370 })
  press(bar, 'pointermove', { clientX: 40 })
  press(bar, 'pointerup', { clientX: 40 })
  await tick()
  assert.equal(seen.layout.children[0].collapsed, true)
  assert.ok(Math.abs(seen.layout.sizes[0] - .37) < 1e-9)
  assert.equal(side.getAttribute('data-collapsed'), '')
  assert.equal(css(main), '1px 0px calc(70% + -1.4px) 100%')
  assert.equal(css(tools), 'calc(70% + 0.6px) 0px calc(30% + -0.6px) 100%', 'the pane beyond the neighbour did not move')
})

test('Escape restores, a layout during a drag waits, and a layout without a neighbour ends it', async () => {
  const env = page(), { group, seen } = host(three())
  env.resize([group, 600, 1001])
  await tick()
  const side = part(group, 'data-pane', 'side'), bar = part(group, 'data-sep', 'root:0'), before = css(side)
  press(bar, 'pointerdown', { clientX: 300 })
  press(bar, 'pointermove', { clientX: 500 })
  env.frame()
  assert.equal(at(side, 1001, 600)[2], 500)
  key(bar, 'Escape')
  assert.equal(css(side), before)
  assert.equal(seen.layouts.length, 0)
  assert.equal(env.captured, null)
  press(bar, 'pointermove', { clientX: 600 })
  assert.equal(env.count.frames.length, 0, 'the drag is over')
  // A layout from the host while dragging: shown at release.
  press(bar, 'pointerdown', { clientX: 300 })
  press(bar, 'pointermove', { clientX: 400 })
  env.frame()
  const late = split('root', 'x', [.5, .5], pane('side'), split('right', 'y', [.5, .5], pane('main'), pane('tools')))
  group.update({ layout: late })
  await tick()
  assert.equal(at(side, 1001, 600)[2], 400, 'the drag goes on')
  press(bar, 'pointerup', { clientX: 400 })
  await tick()
  assert.equal(seen.layouts.length, 1)
  assert.equal(Math.round(seen.layouts[0].sizes[0] * 1000), 400)
  // A layout that no longer has one of the two neighbours: the drag ends at once and reports nothing.
  press(bar, 'pointerdown', { clientX: 400 })
  press(bar, 'pointermove', { clientX: 450 })
  env.frame()
  group.update({ layout: split('root', 'x', [.5, .5], pane('main'), pane('tools')) })
  await tick()
  assert.equal(env.captured, null)
  assert.equal(group.getAttribute('data-dragging'), null)
  assert.equal(css(part(group, 'data-pane', 'main')), '0px 0px calc(50% + -0.5px) 100%')
  press(bar, 'pointerup', { clientX: 450 })
  assert.equal(seen.layouts.length, 1)
})

test('a double click resets a split, and F6 walks the panes as they are seen', async () => {
  const env = page(), { group, seen } = host(split('root', 'x', [.2, .8], pane('tools'), split('right', 'x', [.5, .5], pane('side'), pane('main'))), { options: { splitRules: id => id === 'root' ? { reset: [.25, .75] } : {} } })
  press(part(group, 'data-sep', 'root:0'), 'dblclick')
  press(part(group, 'data-sep', 'right:0'), 'dblclick')
  await tick()
  assert.deepEqual(seen.layouts.map(layout => layout.sizes), [[.25, .75]], 'equal shares were shown already, so the second reports nothing')
  group.update({ layout: split('root', 'x', [.5, .5], pane('main'), split('right', 'x', [.5, .5], pane('tools', { collapsed: true }), pane('side'))) })
  await tick()
  const [tools, side, main] = ['tools', 'side', 'main'].map(id => part(group, 'data-pane', id))
  const field = document.createElement('input')
  side.firstChild.appendChild(field)
  field.focus()
  key(field, 'F6')
  assert.equal(document.activeElement, main, 'after the last pane comes the first')
  key(main, 'F6')
  assert.equal(document.activeElement, field, 'focus returns to where it was in that pane, and the folded pane is passed')
  key(field, 'F6', { shiftKey: true })
  assert.equal(document.activeElement, main)
  assert.ok(tools)
})

// A stand-in for a tab strip without renderPanel, as ui-shell.md describes it.
function strip(id, tabs, selected) {
  const el = document.createElement('div')
  const draw = () => {
    for (const node of [...el.childNodes]) node.remove()
    for (const tab of el.tabs) {
      const node = document.createElement('button')
      node.setAttribute('role', 'tab'); node.setAttribute('id', id + '-' + tab); node.setAttribute('data-tab', tab)
      el.appendChild(node)
    }
    const place = el.place = document.createElement('div')
    place.setAttribute('class', 'ui-tab-place')
    if (el.selected) place.setAttribute('data-tab', el.selected)
    el.appendChild(place)
  }
  el.set = (next, chosen) => { el.tabs = next; el.selected = chosen; draw(); el.dispatchEvent({ type: 'ui-tabs', detail: { tabs: next, selected: chosen, place: el.place } }) }
  el.tabs = tabs; el.selected = selected
  draw()
  return el
}

test('tab contents belong to the group: made at first selection, kept when a tab changes pane, disposed when it leaves', async () => {
  const env = page(), strips = { side: strip('a', ['notes', 'term'], 'notes'), main: strip('b', ['chat'], 'chat') }, made = [], disposed = []
  const { group } = host(split('root', 'x', [.3, .7], pane('side'), pane('main')), { strips, options: {
    renderPanel: tab => { made.push(tab); return Object.assign(document.createElement('article'), { dispose: () => disposed.push(tab) }) },
  } })
  await tick()
  assert.deepEqual(made, ['notes', 'chat'], 'only selected tabs have content')
  const notes = part(group, 'data-tab', 'notes'), chat = part(group, 'data-tab', 'chat')
  assert.equal(notes.parentNode, group, 'the content is a child of the group')
  assert.equal(notes.id, panelId('notes'))
  assert.equal(notes.getAttribute('role'), 'tabpanel')
  assert.equal(notes.getAttribute('aria-labelledby'), 'a-notes')
  assert.equal(css(notes), '0px calc(0px + var(--ui-toolbar, 46px)) calc(30% + -0.3px) calc(100% - var(--ui-toolbar, 46px))', 'in its pane, below the tab row')
  strips.side.set(['notes', 'term'], 'term')
  await tick()
  assert.deepEqual(made, ['notes', 'chat', 'term'])
  assert.equal(notes.getAttribute('data-hidden'), '')
  assert.equal(notes.getAttribute('inert'), '')
  assert.equal(part(group, 'data-tab', 'term').getAttribute('data-hidden'), null)
  // The tab moves to the other strip: two updates of the host, the leaving one first.
  const term = part(group, 'data-tab', 'term'), content = term.firstChild, inserted = env.count.inserted
  strips.side.set(['notes'], 'notes')
  strips.main.set(['chat', 'term'], 'term')
  await tick()
  assert.equal(part(group, 'data-tab', 'term'), term)
  assert.equal(term.firstChild, content, 'the same content, not made again')
  assert.deepEqual(disposed, [])
  assert.deepEqual(made, ['notes', 'chat', 'term'])
  assert.equal(term.getAttribute('aria-labelledby'), 'b-term')
  assert.equal(css(term), 'calc(30% + 0.7px) calc(0px + var(--ui-toolbar, 46px)) calc(70% + -0.7px) calc(100% - var(--ui-toolbar, 46px))')
  assert.equal(chat.getAttribute('data-hidden'), '')
  assert.equal(env.count.inserted, inserted + 5, 'only the strips rebuilt their own rows')
  // A strip that does not fill its pane: the place is measured in the observer's turn.
  strips.main.rect = undefined
  part(group, 'data-pane', 'main').rect = { left: 300, top: 0, right: 1000, bottom: 600, width: 700, height: 600 }
  strips.main.place.rect = { left: 300, top: 90, right: 1000, bottom: 600, width: 700, height: 510 }
  env.resize([strips.main.place, 510, 700])
  await tick()
  assert.equal(css(term), 'calc(30% + 0.7px) 90px calc(70% + -0.7px) calc(100% + -90px)')
  strips.main.set(['chat'], 'chat')
  await tick()
  assert.deepEqual(disposed, ['term'], 'a tab in no strip is removed and disposed')
  assert.equal(part(group, 'data-tab', 'term'), undefined)
  group.dispose()
  assert.deepEqual(disposed.sort(), ['chat', 'notes', 'term'])
})

test('an accepted item over a pane: edge by quarter, one question for each pane and edge, a marker moved by transform', async () => {
  const env = page(), asked = [], drops = []
  const { group } = host(split('root', 'x', [.5, .5], pane('side'), pane('main')), { options: {
    accepts: ['tab'], canDrop: drop => { asked.push(drop.pane + ' ' + drop.edge); return drop.edge !== 'bottom' }, onDrop: drop => drops.push(drop),
  } })
  env.resize([group, 400, 801])
  await tick()
  group.rect = { left: 100, top: 50, right: 901, bottom: 450, width: 801, height: 400 }
  const marker = group.children.at(-1), item = { kind: 'tab', id: 'term' }, send = (type, x, y, more) => document.body.dispatchEvent({ type, detail: { item, at: { x: x + 100, y: y + 50 }, ...more } })
  send('ui-dragstart', 200, 200)
  assert.equal(env.reads, 1, 'the rectangle of the group is read once')
  assert.equal(marker.getAttribute('data-on'), 'yes')
  assert.equal(marker.css.get('transform'), 'translate(0px,0px) scale(0.4993757802746567,1)', 'the centre shows the whole pane')
  send('ui-dragmove', 10, 200)
  assert.equal(marker.css.get('transform'), 'translate(0px,0px) scale(0.24968789013732834,1)', 'the left quarter shows the left half')
  send('ui-dragmove', 20, 10)
  send('ui-dragmove', 30, 395)
  assert.equal(marker.getAttribute('data-on'), 'no', 'canDrop said no')
  send('ui-dragmove', 30, 200)
  send('ui-dragmove', 795, 200)
  send('ui-dragmove', 30, 200)
  assert.deepEqual(asked, ['side center', 'side left', 'side top', 'side bottom', 'main right'], 'in a corner the nearer edge wins, and nothing is asked twice')
  assert.equal(env.reads, 1)
  send('ui-dragend', 30, 395, { dropped: true })
  assert.deepEqual(drops, [], 'a drop that is not allowed does nothing')
  assert.equal(marker.getAttribute('data-on'), null)
  send('ui-dragstart', 795, 200)
  send('ui-dragend', 795, 200, { dropped: true })
  assert.deepEqual(drops, [{ item, pane: 'main', edge: 'right' }])
  send('ui-dragstart', 795, 200)
  send('ui-dragend', 795, 200, { dropped: false })
  document.body.dispatchEvent({ type: 'ui-dragstart', detail: { item: { kind: 'file', id: 'x' }, at: { x: 300, y: 200 } } })
  assert.equal(marker.getAttribute('data-on'), null, 'a kind that is not accepted shows nothing')
  assert.equal(drops.length, 1)
})

// What an attempt to break the pane group found.
const settle = async (env, group, height, width) => { env.resize([group, height, width]); await tick() }
const two = (sizes = [.3, .7]) => split('root', 'x', sizes, pane('side'), pane('main'))

test('keys work in a group without limits, with the size it has now', async () => {
  const env = page(), { group, seen } = host(two()), bar = part(group, 'data-sep', 'root:0'), wide = W => at(part(group, 'data-pane', 'side'), W, 600)[2]
  await settle(env, group, 600, 1001)
  key(bar, 'ArrowRight')
  await tick()
  assert.equal(seen.layouts.length, 1, 'the first size changes nothing that is shown, and still counts')
  assert.equal(wide(1001), 308)
  await settle(env, group, 600, 501)
  key(bar, 'ArrowRight')
  await tick()
  assert.equal(wide(501), 162, '154 and one step of 8 px, not of 4')
})

test('a drag to the limit of a nested split keeps the minimum of the panes in it', async () => {
  // The shares of a layout come back a rounding error short of 60 px at some of these sizes.
  const env = page(), column = split('column', 'y', [.45, .2, .35], pane('a'), pane('b'), pane('c'))
  for (let i = 0; i < 40; i++) {
    const { group } = host(split('root', 'y', [.11 + i / 1000, .4, .49 - i / 1000], pane('side'), split('row', 'x', [.33, .67], column, pane('main')), pane('tools')), { options: { paneLimits: id => id === 'b' ? { min: 60 } : {} } })
    await settle(env, group, 777, 708)
    const bar = part(group, 'data-sep', 'root:1'), tall = () => at(part(group, 'data-pane', 'b'), 708, 777)[3]
    press(bar, 'pointerdown', { clientY: 330 })
    press(bar, 'pointermove', { clientY: -400 })
    env.frame()
    assert.equal(tall(), 60, 'while dragging')
    press(bar, 'pointerup', { clientY: -400 })
    await tick()
    assert.equal(tall(), 60, 'after the release')
    group.dispose()
  }
})

test('maximums that do not fill the group do not cost a pane its minimum', async () => {
  const env = page(), { group, seen } = host(two([.5, .5]), { options: { paneLimits: () => ({ min: 200, max: 400 }) } }), bar = part(group, 'data-sep', 'root:0')
  await settle(env, group, 600, 1001)
  key(bar, 'Home')
  assert.equal(seen.layouts[0].sizes[0], .2)
})

test('only the two shares next to the separator change in the reported layout', async () => {
  const env = page(), { group, seen } = host(split('root', 'x', [.1, .2, .3, .4], pane('a'), pane('b'), pane('c'), pane('d')))
  await settle(env, group, 600, 1003)
  key(part(group, 'data-sep', 'root:1'), 'ArrowRight')
  await tick()
  key(part(group, 'data-sep', 'root:0'), 'ArrowRight')
  const [one, other] = seen.layouts.map(layout => layout.sizes)
  assert.deepEqual([one[0], one[3]], [.1, .4])
  assert.deepEqual([other[2], other[3]], [one[2], .4])
})

test('what the host changes in the layout during a drag is still there after the release', async () => {
  const env = page(), { group, seen } = host(two(), { options: { paneLimits: () => ({ min: 100, collapsible: true }) } }), bar = part(group, 'data-sep', 'root:0')
  await settle(env, group, 600, 1001)
  const drag = to => { press(bar, 'pointerdown', { clientX: 300 }); press(bar, 'pointermove', { clientX: to }); env.frame() }
  drag(400)
  group.update({ layout: split('top', 'y', [.7, .3], two(), pane('tools')) })
  await tick()
  press(bar, 'pointerup', { clientX: 400 })
  await tick()
  assert.equal(seen.layouts.length, 1)
  assert.deepEqual([seen.layout.id, seen.layout.children[1].id, seen.layout.children[0].sizes[0]], ['top', 'tools', .4], 'the new pane stays and the drag counts')
  // Another child in the split of the separator: the drag has no place there, and the host's layout stands.
  group.update({ layout: two() })
  await tick()
  drag(400)
  group.update({ layout: split('root', 'x', [.3, .3, .4], pane('side'), pane('main'), pane('tools')) })
  await tick()
  press(bar, 'pointerup', { clientX: 400 })
  await tick()
  assert.equal(seen.layouts.length, 1)
  assert.ok(part(group, 'data-pane', 'tools'))
  assert.equal(css(part(group, 'data-pane', 'side')), '0px 0px calc(30% + -0.6px) 100%')
  // A fold is carried over too, and an equal layout passed anew is no reason to lose it.
  group.update({ layout: two() })
  await tick()
  drag(20)
  group.update({ layout: two() })
  await tick()
  press(bar, 'pointerup', { clientX: 20 })
  assert.equal(seen.layouts.at(-1).children[0].collapsed, true)
  assert.deepEqual(seen.layouts.at(-1).sizes, [.3, .7])
})

test('a drag ends where the pointer is released, and when its release was lost', async () => {
  const env = page(), { group, seen } = host(two()), bar = part(group, 'data-sep', 'root:0')
  await settle(env, group, 600, 1001)
  press(bar, 'pointerdown', { clientX: 300 })
  press(bar, 'pointermove', { clientX: 330 })
  env.frame()
  press(bar, 'pointerup', { clientX: 380 })
  await tick()
  const share = () => Math.round(seen.layout.sizes[0] * 1000) / 1000
  assert.equal(share(), .38)
  press(bar, 'pointerdown', { clientX: 380 })
  press(bar, 'pointermove', { clientX: 400, buttons: 1 })
  press(bar, 'pointermove', { clientX: 700, buttons: 0 })
  await tick()
  assert.equal(group.getAttribute('data-dragging'), null)
  assert.equal(share(), .4, 'the last place with the button down')
})

test('settings that change or go show at once, during a drag at its end', async () => {
  const env = page(), { group } = host(two(), { options: { paneLimits: () => ({ min: 400 }), splitRules: () => ({ stackBelow: 2000 }) } })
  const bar = part(group, 'data-sep', 'root:0'), side = part(group, 'data-pane', 'side')
  await settle(env, group, 1001, 1001)
  assert.equal(bar.getAttribute('aria-orientation'), 'horizontal')
  group.update({ splitRules: undefined })
  await tick()
  assert.equal(bar.getAttribute('aria-orientation'), 'vertical')
  assert.equal(at(side, 1001, 1001)[2], 400)
  press(bar, 'pointerdown', { clientX: 400 })
  group.update({ paneLimits: undefined })
  await tick()
  assert.equal(at(side, 1001, 1001)[2], 400)
  key(bar, 'Escape')
  await tick()
  assert.equal(at(side, 1001, 1001)[2], 300)
})

test('F6 leaves alone what others handle, and does not stop at an element that cannot take focus', async () => {
  const env = page(), { group } = host(two()), [side, main] = ['side', 'main'].map(id => part(group, 'data-pane', id)), field = document.createElement('input')
  await settle(env, group, 600, 1001)
  side.firstChild.appendChild(field)
  field.focus()
  press(field, 'keydown', { key: 'F6', defaultPrevented: true })
  key(field, 'F6', { metaKey: true })
  assert.equal(document.activeElement, field)
  key(field, 'F6')
  assert.equal(document.activeElement, main)
  field.focus = () => {} // disabled since
  key(main, 'F6')
  assert.equal(document.activeElement, side)
})

test('focus in a pane that is folded or closed goes to its separator or to the next pane', async () => {
  const env = page(), { group } = host(two(), { options: { paneLimits: () => ({ collapsible: true }) } }), bar = part(group, 'data-sep', 'root:0'), field = document.createElement('input'), outside = document.createElement('button')
  await settle(env, group, 600, 1001)
  part(group, 'data-pane', 'side').firstChild.appendChild(field)
  document.body.appendChild(outside)
  const show = async layout => { group.update({ layout }); await tick() }, folded = split('root', 'x', [.3, .7], pane('side', { collapsed: true }), pane('main'))
  field.focus()
  await show(folded)
  assert.equal(document.activeElement, bar, 'Enter brings the pane back from here')
  await show(two())
  assert.equal(document.activeElement, bar)
  field.focus()
  outside.focus()
  await show(folded)
  assert.equal(document.activeElement, outside, 'focus outside the pane is not touched')
  await show(two())
  field.focus()
  group.update({ layout: folded })
  outside.focus()
  await tick()
  assert.equal(document.activeElement, outside, 'nor focus the host moved itself')
  await show(two())
  field.focus()
  await show(pane('main'))
  assert.equal(document.activeElement, part(group, 'data-pane', 'main'))
  group.dispose()
  assert.equal(env.count.listeners, 0)
})

test('a pane group inside a pane keeps its keys, drags and tabs to itself', async () => {
  const env = page(), inner = host(two(), { strips: { side: strip('in', ['log'], 'log') }, options: { renderPanel: () => document.createElement('article') } })
  const { group, seen } = host(two(), { strips: { main: inner.group }, options: { renderPanel: () => { throw new Error('the tab belongs to the inner group') } } })
  env.resize([inner.group, 600, 700], [group, 600, 1001])
  await tick()
  const bar = part(inner.group, 'data-sep', 'root:0')
  key(bar, 'ArrowRight')
  press(bar, 'dblclick')
  press(bar, 'pointerdown', { clientX: 200 })
  assert.equal(group.getAttribute('data-dragging'), null)
  press(bar, 'pointerup', { clientX: 250 })
  await tick()
  assert.equal(inner.seen.layouts.length, 3)
  assert.equal(seen.layouts.length, 0)
  part(inner.group, 'data-pane', 'side').focus()
  key(document.activeElement, 'F6')
  assert.equal(document.activeElement, part(inner.group, 'data-pane', 'main'))
})

test('tab contents are made anew when renderPanel was taken away and given again', async () => {
  page()
  const disposed = [], make = name => tab => Object.assign(document.createElement('article'), { dispose: () => disposed.push(name + tab) })
  const { group } = host(two(), { strips: { side: strip('a', ['notes'], 'notes') }, options: { renderPanel: make('first ') } })
  await tick()
  const old = part(group, 'data-tab', 'notes').firstChild
  group.update({ renderPanel: undefined })
  await tick()
  assert.equal(part(group, 'data-tab', 'notes'), undefined)
  assert.deepEqual(disposed, ['first notes'])
  group.update({ renderPanel: make('second ') })
  await tick()
  assert.notEqual(part(group, 'data-tab', 'notes').firstChild, old, 'not the content that was disposed')
  group.dispose()
  assert.deepEqual(disposed, ['first notes', 'second notes'])
})

test('drops: a source outside the group, a tab row that takes nothing, options taken away, dispose in canDrop', async () => {
  const env = page(), proto = Object.getPrototypeOf(document.body), drops = [], source = document.createElement('button'), rows = { side: strip('a', ['one'], 'one'), main: strip('b', ['two'], 'two') }
  // As in a browser: the root of a tree that is not in the document is its topmost node.
  proto.getRootNode = function () { let node = this; while (node.parentNode) node = node.parentNode; return node === document.body ? document : node }
  try {
    const { group } = host(two([.5, .5]), { strips: rows, options: { renderPanel: () => document.createElement('article'), accepts: ['tab'], onDrop: drop => drops.push(drop.pane + ' ' + drop.edge) } }), marker = group.children.at(-1)
    group.rect = { left: 0, top: 0, right: 1001, bottom: 600, width: 1001, height: 600 }
    document.body.appendChild(source)
    await settle(env, group, 600, 1001)
    const send = (from, type, x, y, more) => from.dispatchEvent({ type, detail: { item: { kind: 'tab', id: 'x' }, at: { x, y }, ...more } }), on = () => part(group, 'class', 'ui-pane-drop').getAttribute('data-on')
    send(source, 'ui-dragstart', 0, -50)
    send(source, 'ui-dragmove', 200, 300)
    assert.equal(on(), 'yes', 'the group was made before it was in the document, and still hears of it')
    send(source, 'ui-dragend', 750, 20, { dropped: true })
    assert.deepEqual(drops, ['main top'], 'a row that does not take the item is a part of its pane')
    send(rows.side, 'ui-dragstart', 100, 20)
    assert.equal(on(), null, 'over its own row a tab is only reordered')
    send(rows.side, 'ui-dragmove', 750, 20)
    assert.equal(on(), 'yes')
    group.update({ onDrop: undefined, accepts: undefined })
    send(rows.side, 'ui-dragend', 750, 300, { dropped: true })
    assert.equal(marker.getAttribute('data-on'), null)
    assert.equal(drops.length, 1)
    group.update({ onDrop() {}, accepts: ['tab'], canDrop: () => { group.dispose(); return true } })
    send(source, 'ui-dragstart', 200, 300)
    assert.equal(env.count.listeners, 0)
  } finally { delete proto.getRootNode }
})

test('drops: the quarters lie below the tab row, an inner group keeps its own, and an item at home marks nothing', async () => {
  const env = page(), drops = [], options = name => ({ accepts: ['tab'], onDrop: drop => drops.push([name, drop.pane, drop.edge].join(' ')) })
  const inner = host(two([.5, .5]), { options: options('inner') }).group
  const { group } = host(split('root', 'y', [.25, .75], pane('side'), pane('main')), { strips: { side: strip('a', ['one'], 'one'), main: inner }, options: { ...options('outer'), renderPanel: () => document.createElement('article') } })
  group.rect = { left: 0, top: 0, right: 1001, bottom: 601, width: 1001, height: 601 }
  inner.rect = { left: 0, top: 151, right: 1001, bottom: 601, width: 1001, height: 450 }
  env.resize([inner, 450, 1001], [group, 601, 1001])
  await tick()
  const drop = (x, y, more) => { for (const type of ['ui-dragstart', 'ui-dragmove', 'ui-dragend']) document.body.dispatchEvent({ type, detail: { item: { kind: 'tab', id: 'x' }, at: { x, y }, dropped: type === 'ui-dragend', ...more } }); return drops.splice(0).join() }
  assert.equal(drop(500, 60), 'outer side top', 'a pane 150 px high with a row of 46 px')
  assert.equal(drop(500, 98), 'outer side center')
  assert.equal(drop(500, 140), 'outer side bottom')
  assert.equal(drop(250, 400), 'inner side center', 'dropped once, in the innermost group')
  assert.equal(drop(500, 98, { home: true }), '')
  inner.update({ onDrop: undefined })
  await tick()
  assert.equal(drop(250, 400), 'outer main left', 'an inner group that takes nothing is a part of its pane')
  inner.update(options('inner'))
  group.update({ layout: split('root', 'y', [.25, .75], pane('side'), pane('main', { collapsed: true })) })
  await tick()
  assert.equal(drop(500, 560), 'outer side bottom', 'a group in a folded pane takes nothing')
  group.dispose()
})

test('IDs with spaces and other characters are one ID each, and no two tabs share one', async () => {
  page()
  const ids = ['my tab', 'my-tab', 'my_tab', 'my.20.tab', 'a"b', "it's/✓", '\ud800'], strips = { 'left pane': strip('a', ids, ids[0]) }
  const { group } = host(split('ro ot', 'x', [.5, .5], pane('left pane'), pane('right')), { strips, options: { renderPanel: () => document.createElement('article') } })
  await tick()
  assert.equal(new Set(ids.map(panelId)).size, ids.length)
  for (const id of ids) assert.match(panelId(id), /^ui-panel-[\w.-]+$/)
  assert.equal(panelId('plain_tab-1'), 'ui-panel-plain_tab-1')
  assert.equal(part(group, 'data-tab', 'my tab').id, panelId('my tab'))
  const controls = part(group, 'data-sep', 'ro ot:0').getAttribute('aria-controls')
  assert.doesNotMatch(controls, /\s/)
  assert.equal(part(group, 'data-pane', 'left pane').id, controls)
})

test('a render that is thrown away, as React may do, changes nothing', async () => {
  const env = page(), layouts = [], options = layout => ({ label: 'Workspace', layout, paneLabel: id => id, labels: { resize: id => id }, renderPane: id => id, onLayoutChange: next => layouts.push(next) })
  const self = { props: options(two()), id: 'x', dom: false, render() {} }, engine = self.e = definition.make(self), draw = props => definition.view(props, (tag, props, kids) => ({ props, kids }), self)
  const drawn = draw(self.props), root = document.createElement('div')
  root.setAttribute('class', 'ui-pane-group')
  document.body.appendChild(root)
  for (const { props } of drawn.kids) { const node = document.createElement('div'); for (const name in props) if (name.startsWith('data-')) node.setAttribute(name, props[name]); root.appendChild(node) }
  const detach = engine.attach(root)
  engine.commit()
  env.resize([root, 600, 1001])
  draw(options(split('root', 'x', [.2, .3, .5], pane('new'), pane('side'), pane('main'))))
  draw(options(pane('main')))
  key(part(root, 'data-sep', 'root:0'), 'ArrowRight')
  assert.deepEqual(layouts.map(layout => [layout.children.map(kid => kid.id).join(), Math.round(layout.sizes[0] * 1000)]), [['side,main', 308]])
  assert.deepEqual(draw(self.props).kids.map(kid => kid.props.key), drawn.kids.map(kid => kid.props.key), 'the order in the document stays')
  detach()
})

test('a pane and a tab content show keyboard focus over what fills them', () => {
  // Rows of a summary: every text half a point higher than the middle of its row, the icon 1 px in.
  assert.match(readFileSync(join(here, 'ui/lib/ui.css'), 'utf8'), /gap: 13px; padding: 0 0 1px; border-radius: 8px; font: 430 13px\/20px/)
  // A pressed button in the bar of a pane is round.
  assert.match(readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8'), /\.r-only\[aria-pressed=true\]:not\(\[data-tone=capsule\], \.r-segments \*, \[popover\] \*, dialog \*\) \{ border-radius: 50%; background: var\(--ui-bar-pressed\) \}/)
  // Over a list of sections the title starts where the names of the sections do.
  assert.match(readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8'), /\.r-toolbar:first-child:has\(\+ \.r-nav-scroll > \.r-nav-section\[data-rows=small\]\) \{ padding-inline: 20px 10px \}/)
  assert.match(readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8'), /\.r-nav-section\[data-rows=small\]\) \{ font: 510 14px\/18px var\(--ui-font\) \}/, 'by the form of its rows, not by a word')
  // 114.6 at 430 and 116.5 at 500; measured 115.
  assert.match(readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8'), /\.r-toolbar:first-child:has\(\+ \.ui-markdown-view\[data-look=chat\]\) \{ font-weight: 430 \}/)
  assert.match(readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8'), /\.ui-pane:focus-visible, \.ui-pane-panel:focus-visible \{ outline: 2px solid/)
})

test('the React component renders the markup of the DOM form on the server', { skip: deps ? false : 'React 19 not found: set UI_DEPS to a node_modules folder with react and react-dom' }, async () => {
  page()
  const dir = mkdtempSync(join(tmpdir(), 'rx-pane-'))
  try {
    cpSync(join(here, 'ui/lib'), join(dir, 'lib'), { recursive: true })
    symlinkSync(deps, join(dir, 'node_modules'))
    const require = createRequire(join(dir, 'lib/x.js')), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
    const { react } = await import(pathToFileURL(join(dir, 'lib/core.js')).href), { definition } = await import(pathToFileURL(join(dir, 'lib/pane-group.js')).href)
    const PaneGroup = react(definition, React), layout = split('root', 'x', [.3, .7], pane('side', { collapsed: true }), split('right', 'y', [.6, .4], pane('main'), pane('tools')))
    const options = { label: 'Workspace', layout, paneLabel: id => names[id], labels: { resize: name => 'Resize ' + name }, onLayoutChange() {} }
    const server = element => renderToStaticMarkup(element).replace(/(id|aria-controls)="[^"]*?-(side|main|tools)"/g, '$1="ID-$2"')
    const group = paneGroup({ ...options, renderPane: id => id })
    const plain = group.outerHTML.replace(/(id|aria-controls)="[^"]*?-(side|main|tools)"/g, '$1="ID-$2"')
    assert.equal(server(React.createElement(PaneGroup, { ...options, renderPane: id => id })), plain)
    assert.equal(server(React.createElement(React.StrictMode, null, React.createElement(PaneGroup, { ...options, renderPane: id => id }))), plain)
    assert.match(plain, /^<div class="ui-pane-group" role="group" aria-label="Workspace"><div id="ID-side" class="ui-pane" role="region" aria-label="Files" tabindex="-1" data-pane="side" data-collapsed="" inert="" style="left:0px;top:0px;width:0px;height:100%">side<\/div>/)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('the bar of a thread ends 6 before a summary at the end of the group, and 8 before any other pane', { skip: !(deps && existsSync(join(deps, 'jsdom'))) && 'jsdom not found: set UI_DEPS' }, () => {
  const { JSDOM } = createRequire(join(deps, 'jsdom/package.json'))('jsdom')
  const sheet = readFileSync(join(here, 'ui/lib/pane-group.css'), 'utf8')
  const [, rule] = sheet.match(/\n(\.rx2 [^{}\n]+) \{ padding-right: 6px \}/)
  assert.match(sheet, /\.r-toolbar:first-child \{ gap: var\(--ui-bar-gap, 6px\); padding-inline: 7px 8px \}/)
  const pane = (edge, inner) => `<div class="ui-pane"${edge && ` data-edge="${edge}"`}><div class="r-window-body"><div class="r-toolbar"></div>${inner}</div></div>`
  const thread = '<div class="ui-thread"></div>', summary = '<div class="r-nav-scroll"><section class="r-nav-section" data-rows="small"></section></div>', files = '<div class="r-nav-scroll"><section class="r-nav-section"></section></div>'
  const hits = (...panes) => [...new JSDOM(`<div class="rx2"><div class="ui-pane-group">${panes.join('')}</div></div>`).window.document.querySelectorAll('.r-toolbar')].map(bar => bar.matches(rule))
  assert.deepEqual(hits(pane('next', thread), pane('end', summary)), [true, false])
  assert.deepEqual(hits(pane('end', summary), pane('next', thread)), [false, true], 'whatever their order in the document')
  assert.deepEqual(hits(pane('next', thread), pane('end', files)), [false, false])
  assert.deepEqual(hits(pane('', thread), pane('next', files), pane('end', summary)), [false, false, false], 'only the pane next to it')
  assert.deepEqual(hits(pane('next', summary), pane('end', thread)), [false, false], 'a summary at the start')
})

test('a pane says whether it stands at the end of the group or next to that one, also after a move', async () => {
  const env = page(), edges = group => ['a', 'b', 'c'].map(id => part(group, 'data-pane', id)?.getAttribute('data-edge') ?? null)
  const { group } = host(split('root', 'x', [.3, .4, .3], pane('a'), pane('b'), pane('c')))
  env.resize([group, 600, 1002]); await tick()
  assert.deepEqual(edges(group), [null, 'next', 'end'])
  group.update({ layout: split('root', 'x', [.3, .4, .3], pane('c'), pane('b'), pane('a')) }); await tick()
  assert.deepEqual(edges(group), ['end', 'next', null])
  group.update({ layout: split('root', 'x', [.3, .4, .3], pane('a'), pane('b'), { ...pane('c'), collapsed: true }) }); await tick()
  assert.deepEqual(edges(group), ['next', 'end', null], 'a hidden pane is at no edge')
  group.update({ layout: split('root', 'y', [.5, .5], pane('a'), pane('b')) }); await tick()
  assert.deepEqual(edges(group), [null, null, null], 'panes over each other have none')
})

test('Four panels change presentation without saving over the layout', () => {
  const original = split('grid', 'x', [.4, .6],
    split('left', 'y', [.6, .4], pane('a'), pane('b')),
    split('right', 'y', [.7, .3], pane('c'), pane('d')))
  const at = (width, layout = original) => paneReflow(layout, { width, compactBelow: 700, compactPane: 'one', wideAt: 1200 })
  assert.equal(at(0).layout, original)
  assert.equal(at(699).mode, 'compact')
  assert.deepEqual(at(699).layout, pane('one'))
  assert.equal(at(699).restore(pane('one')), original)
  assert.equal(at(700).layout, original)
  assert.equal(at(1199), at(700))
  const wide = at(1200)
  assert.equal(wide.mode, 'wide')
  assert.equal(at(1500), wide)
  assert.deepEqual(wide.layout, split('grid', 'x', [.4, .6], pane('a'),
    split('right', 'y', [.7, .3], pane('c'), split('left', 'x', [.6, .4], pane('d'), pane('b')))))
  const next = split('grid', 'x', [.5, .5], pane('a'),
    split('right', 'y', [.4, .6], pane('c'), split('left', 'x', [.3, .7], pane('d'), pane('b'))))
  const resized = wide.restore(next)
  assert.deepEqual(resized, split('grid', 'x', [.5, .5],
    split('left', 'y', [.3, .7], pane('a'), pane('b')),
    split('right', 'y', [.4, .6], pane('c'), pane('d'))))
  assert.deepEqual(at(1200, resized).layout, next)
  assert.equal(at(700).restore(next), original)
  assert.equal(wide.restore(original), original)
  assert.equal(at(1200, three()).mode, 'normal')
  assert.equal(paneReflow(original, { width: 1300, compactBelow: 700, compactPane: 'one' }).layout, original)
})
