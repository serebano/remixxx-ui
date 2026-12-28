// Offline component checks using a caller-supplied node_modules with jsdom and React 19.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const temp = mkdtempSync(join(tmpdir(), 'remixxx-interactions-'))
try {
  symlinkSync(resolve(process.argv[2] || 'node_modules'), join(temp, 'node_modules'), 'dir')
  cpSync(new URL('../../ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  const require = createRequire(join(temp, 'package.json'))
  const { JSDOM } = require('jsdom')
  const { window } = new JSDOM('<body class="rx2"><button id="outside">Outside</button><main></main></body>', { pretendToBeVisual: true }) // toasts wait while the document is hidden
  for (const key of ['window', 'document', 'HTMLElement', 'Element', 'KeyboardEvent', 'Node', 'Event', 'getComputedStyle', 'MutationObserver'])
    globalThis[key] = window[key]
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  const { createElement: h, StrictMode, act, useState } = require('react')
  const { createRoot } = require('react-dom/client')
  const ui = await import(pathToFileURL(join(temp, 'lib/react.js')))
  const { names } = await import(pathToFileURL(join(temp, 'lib/index.js')))
  for (const glyph of ['lightning', 'pieChart', 'signOut', 'playCircle', 'robot', 'repeat', 'filterOff', 'doubleCheck',
    'chevronsUpDown', 'menu', 'network', 'share', 'tablet', 'smartphone']) assert.ok(names.includes(glyph))
  // jsdom has no modal top layer. Observe open/close and focus without faking Tab containment.
  const modal = window.HTMLDialogElement.prototype
  modal.showModal = function () { this.open = true; this.querySelector('button')?.focus() }
  modal.close = function () { this.open = false }
  const find = selector => document.querySelector(selector)
  const main = find('main')
  const root = createRoot(main)
  const render = child => act(async () => root.render(h(StrictMode, null, child)))
  const click = selector => act(async () => find(selector).click())
  const key = (name, el = document.activeElement) => act(async () => el.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })))
  const choices = []
  function Menu() {
    const [open, set] = useState(false)
    return h(ui.Dropdown, { isOpen: open, onOpenChange: set },
      h(ui.DropdownTrigger, { id: 'trigger' }, 'Select'),
      h(ui.DropdownPopover, { 'aria-label': 'Select', placement: 'top start' },
        h(ui.DropdownGroup, { label: 'Stores' }, ['Alpha', 'Beta', 'Gamma'].map((name, index) =>
          h(ui.DropdownItem, { key: name, selected: index === 2, disabled: index === 1,
            onSelect: () => choices.push(name) }, name))),
        h(ui.DropdownDivider), h(ui.DropdownItem, { onSelect() {} }, 'Settings')))
  }
  await render(h(Menu))
  await click('#trigger')
  assert.equal(document.activeElement.textContent, 'Gamma')
  const menu = find('[role=menu]')
  assert.equal(document.activeElement, menu.querySelector('[aria-checked=true]'))
  assert.notEqual(getComputedStyle(menu).display, 'none')
  if (typeof menu.showPopover !== 'function' || typeof menu.hidePopover !== 'function')
    assert.equal(menu.hasAttribute('popover'), false)
  await key('ArrowUp')
  assert.equal(document.activeElement.textContent, 'Alpha')
  await key('End')
  assert.equal(document.activeElement.textContent, 'Settings')
  await key('Escape')
  assert.equal(find('[role=menu]'), null)
  assert.equal(document.activeElement.id, 'trigger')
  await key('ArrowDown')
  assert.equal(document.activeElement.textContent, 'Alpha')
  await key('g')
  assert.equal(document.activeElement.textContent, 'Gamma')
  await click('[aria-checked=true]')
  assert.deepEqual(choices, ['Gamma'])
  assert.equal(find('#trigger').getAttribute('aria-expanded'), 'false')
  await click('#trigger')
  await act(async () => find('#outside').dispatchEvent(new Event('pointerdown', { bubbles: true })))
  assert.equal(find('[role=menu]'), null)

  function Sheet() {
    const [open, set] = useState(true)
    return h(ui.Drawer, { isOpen: open, onOpenChange: set, placement: 'start' },
      h(ui.DrawerHeader, { title: 'Preview' }),
      h(ui.DrawerBody, {}, h('dialog', { id: 'inner', open: true }, 'Nested'), h(Menu)))
  }
  find('#outside').focus()
  await render(h(Sheet))
  const sheet = find('[data-component=Drawer]')
  assert.ok(sheet.open)
  assert.equal(document.getElementById(sheet.getAttribute('aria-labelledby')).textContent, 'Preview')
  await key('Escape', find('#inner'))
  assert.ok(sheet.open)
  await click('#trigger')
  await key('Escape')
  assert.equal(find('[role=menu]'), null)
  assert.ok(sheet.open)
  await key('Escape', sheet)
  assert.equal(sheet.isConnected, false)
  assert.equal(document.activeElement.id, 'outside')
  await render(h(Sheet, { key: 'next' }))
  await click('[data-component=Drawer]')
  assert.equal(find('[data-component=Drawer]'), null)

  await render(h(ui.Toaster))
  await act(async () => ui.toast.info('Working', { id: 'op', duration: Infinity, dismissible: false }))
  assert.ok(find('[data-component=Toaster] [aria-live=polite]'))
  assert.equal(find('[aria-label=Dismiss]'), null)
  await act(async () => ui.toast.error('Failed', { id: 'op', description: h('em', {}, '<b>details</b>') }))
  assert.equal(main.querySelectorAll('[data-component=Toast]').length, 1)
  assert.equal(find('[data-component=Toast] em').textContent, '<b>details</b>')
  assert.equal(find('em b'), null)
  await click('[aria-label=Dismiss]')
  assert.equal(find('[data-component=Toast]:not([data-leaving])'), null)
  await act(async () => ui.toast.success('Done', { duration: 1 }))
  await act(async () => new Promise(resolve => setTimeout(resolve, 15)))
  assert.equal(find('[data-component=Toast]:not([data-leaving])'), null)
  assert.ok(find('[data-component=Toaster]'), 'the region stays mounted while empty')

  const values = []
  await render(h(ui.Choices, { panelId: 'tab', label: 'Workspace', value: 'a', options: [
    { id: 'a', label: 'A' }, { id: 'b', label: 'B' }], onChange: v => values.push(v) }))
  await key('ArrowRight', find('[role=tab]'))
  assert.deepEqual(values, ['b'])
  assert.equal(document.activeElement.id, 'tab-tab-b')
  await render(h(ui.CommandPalette, { label: 'Commands', placeholder: 'Search', value: '',
    onChange() {}, items: ['One', 'Two'].map(id => ({ id, label: id, group: 'View', onAction: () => values.push(id) })),
    onClose() {}, emptyState: 'Nothing found' }))
  await key('ArrowDown', find('[role=combobox]'))
  await key('Enter', find('[role=combobox]'))
  assert.deepEqual(values, ['b', 'Two'])
  await render(h(ui.DateRangeControls, { presets: [], days: 0, isSelected: () => false,
    onSelect() {}, calendar: h('b', {}, 'Calendar'), onCancel() {}, onApply() {} }))
  assert.equal(find('button[data-tone=primary]').disabled, true)
  await render(h(ui.SkeletonText, { lines: 4 }))
  assert.equal(document.querySelectorAll('[data-component=Skeleton]').length, 4)
  await render(h(ui.AreaChart, { label: 'Machine', labels: ['1','2','3'], series: [
    { label: 'GPU', values: [1,null,3], connectNulls: true }, { label: 'RAM', values: [2,null,4] }] }))
  assert.equal(main.querySelectorAll('[data-series=GPU] path').length, 2)
  assert.equal(main.querySelectorAll('[data-series=RAM] circle').length, 2)
  await act(async () => root.unmount())
  window.close()
  console.log('Passed dropdown, drawer, notification, keyboard, command, date, skeleton, glyph and per-series chart checks.')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
