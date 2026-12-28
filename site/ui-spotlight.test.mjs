// The search of the command menu, without a browser: node --test site/ui-spotlight.test.mjs
// jsdom comes from UI_DEPS or node_modules next to this file. Without it the test is skipped with a note.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'node_modules'), resolve(here, '../node_modules')]
  .find(dir => dir && existsSync(join(dir, 'jsdom/package.json')))

test('command menu: hidden keywords find a row, rank it last and are never in the page', { skip: deps ? false : 'jsdom not found: set UI_DEPS' }, async () => {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<!doctype html><body class="rx2">')
  globalThis.document = window.document
  const { spotlight } = await import('./ui/lib/spotlight.js')
  const items = [
    { label: 'Macs', value: 'macs', group: 'Pages', keywords: ['Cluster', 'Nodes'] },
    { label: 'Cloud models', value: 'cloud', group: 'Pages', keywords: ['Remote APIs'] },
    { label: 'Settings', value: 'settings', group: 'Pages' },
    { label: 'Notes on the cluster', value: 'chat', group: 'Chats' },
  ]
  const el = spotlight({ items })
  document.body.append(el)
  const input = el.querySelector('input'), rows = () => [...el.querySelectorAll('.r-spot-group [role=option]')]
  const find = text => { input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })); return rows().map(row => row.textContent) }
  assert.deepEqual(find(''), ['Macs', 'Cloud models', 'Settings', 'Notes on the cluster'], 'the order without a query stays')
  assert.deepEqual(find('nodes'), ['Macs'])
  assert.deepEqual(find('remote api'), ['Cloud models'])
  assert.deepEqual(find('cluster'), ['Notes on the cluster', 'Macs'], 'a row that shows the word comes first, also from a later group')
  assert.deepEqual(find('macs cluster'), ['Macs'], 'shown and hidden words work together')
  assert.deepEqual(find('nothing'), [])
  find('cluster')
  assert.doesNotMatch(el.outerHTML, /Nodes|Remote APIs/, 'nothing draws or speaks the keywords')
})

test('command menu: tabs with several groups, their own words and controls, and results from the host', { skip: deps ? false : 'jsdom not found: set UI_DEPS' }, async () => {
  const { window } = new (createRequire(join(deps, 'x.js'))('jsdom').JSDOM)('<!doctype html><body class="rx2">')
  globalThis.document = window.document
  window.Element.prototype.scrollIntoView = () => {} // jsdom has no layout
  const { spotlight } = await import('./ui/lib/spotlight.js')
  const scope = document.createElement('button'), asked = []
  scope.textContent = 'Notes'
  const items = [
    { label: 'New note', value: 'new', group: 'Quick actions' }, { label: 'General', value: 'general', group: 'Settings', after: 'arrowUpRight' },
    { label: 'plan.md', value: 'plan', group: 'Recent files' },
  ]
  const el = spotlight({ items, onQuery: (...args) => asked.push(args), tabs: [
    'Files', { label: 'Actions', groups: ['Quick actions', 'Settings'], placeholder: 'Search actions' },
    { label: 'Text', groups: ['Lines'], empty: 'Type to search files', tools: scope, matched: true }, { label: 'People', empty: '' }] })
  document.body.append(el)
  const input = el.querySelector('input'), labels = selector => [...el.querySelectorAll(selector)].map(node => node.textContent)
  const open = name => [...el.querySelectorAll('[role=tab]')].find(tab => tab.textContent === name).click()
  const type = text => { input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })) }
  const press = (target, key, more) => target.dispatchEvent(new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more }))
  assert.deepEqual(labels('[role=tab]'), ['All', 'Files', 'Actions', 'Text', 'People'])
  assert.equal(labels('.r-spot-row').length, 3)
  open('Actions')
  assert.deepEqual(labels('.r-spot-caption'), ['Quick actions', 'Settings'])
  assert.equal(input.placeholder, 'Search actions')
  assert.ok(el.querySelector('.r-spot-row:last-child .r-spot-after'))
  assert.equal(scope.isConnected, false)
  open('People')
  assert.equal(labels('.r-spot-list')[0], '')
  type('x')
  assert.equal(labels('.r-spot-list')[0], 'No matching results')
  type('')
  open('Text')
  assert.equal(labels('.r-spot-list')[0], 'Type to search files')
  assert.ok(scope.isConnected)
  // The rows come from the host. The text, the tab and the marked row stay when more of them arrive.
  type('zebra')
  assert.deepEqual(asked.slice(-1), [['zebra', 'Text']])
  el.update({ busy: true, items: [{ label: 'one', value: 1, group: 'Lines' }, { label: 'two', value: 2, group: 'Lines' }] })
  assert.equal(el.querySelector('.r-spot-list').getAttribute('aria-busy'), 'true')
  press(input, 'ArrowDown')
  el.update({ busy: false, items: [{ label: 'zero', value: 0, group: 'Lines' }, { label: 'one', value: 1, group: 'Lines' }, { label: 'two', value: 2, group: 'Lines' }] })
  assert.deepEqual(labels('.r-spot-row'), ['zero', 'one', 'two'])
  assert.deepEqual(labels('[aria-selected=true]'), ['two', 'Text'])
  assert.equal(input.value, 'zebra')
  assert.equal(el.hasAttribute('data-busy'), false)
  // Tab goes through the controls of the tab, then to the next tab. The controls keep their own keys.
  input.focus()
  press(input, 'Tab')
  assert.equal(document.activeElement, scope)
  press(scope, 'ArrowDown')
  assert.equal(document.activeElement, scope)
  press(scope, 'Tab')
  assert.deepEqual(labels('[role=tab][aria-selected=true]'), ['People'])
  press(input, 'Tab', { shiftKey: true })
  assert.deepEqual(labels('[role=tab][aria-selected=true]'), ['Text'])
  assert.equal(spotlight({ items, resizable: false }).hasAttribute('data-fixed'), true)
  assert.deepEqual([...spotlight({ items, tabs: [{ label: 'Toate', groups: 'all' }, 'Files'] }).querySelectorAll('[role=tab]')].map(tab => tab.textContent), ['Toate', 'Files'])
})
