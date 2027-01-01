import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cases, sections, status, getCase } from './ui/examples.mjs'
import { dashboardDemos } from './ui/dashboard-examples.js'
import { agentDemos } from './ui/agent-examples.js'
import { panelDemos } from './ui/panel-examples.js'
import { workspaceDemos } from './ui/workspace-examples.js'
import { controlDemos } from './ui/control-examples.js'
import { chartDemos } from './ui/charts-examples.js'
import { blockDemos } from './ui/blocks-examples.js'
import { inputDemos } from './ui/inputs-examples.js'
import { surfaceDemos } from './ui/surfaces-examples.js'
import * as controls from './ui/lib/components.js'
import { releases } from './ui/lib/releases.js'

const read = file => readFileSync(new URL('./ui/' + file, import.meta.url), 'utf8')

test('example routes cover all standalone variants and every recipe resolves its parts', () => {
  const factories = { ...dashboardDemos, ...agentDemos, ...panelDemos, ...workspaceDemos, ...controlDemos, ...blockDemos, ...inputDemos, ...surfaceDemos }
  const referenced = new Set()
  assert.equal(cases.length, 178)
  assert.equal(new Set(cases.map(c => c.id)).size, cases.length)
  assert.equal(new Set(cases.map(c => c.title)).size, cases.length)
  for (const item of cases) {
    assert.ok(sections.some(([id]) => id === item.section))
    assert.ok(Object.hasOwn(status, item.stage))
    if (item.stage === 'recipe') {
      for (const part of item.key.split('+')) {
        assert.ok(getCase(part))
        assert.notEqual(getCase(part).stage, 'recipe')
      }
    } else if (item.section === 'charts') {
      const [group, variant] = item.key.split('.')
      assert.equal(typeof chartDemos[group.slice(6)], 'function')
      assert.match(variant, /^\d+$/)
    } else {
      assert.equal(typeof factories[item.key], 'function', item.key)
      referenced.add(item.key)
    }
  }
  assert.deepEqual(referenced, new Set(Object.keys(factories)))
  assert.equal(cases.filter(c => c.section === 'panes').length, 8)
  assert.equal(cases.filter(c => c.stage === 'recipe').length, 21)
  assert.equal(cases.filter(c => c.stage === 'since23').length, 97)
  assert.equal(cases.filter(c => c.stage === 'since24').length, 19)
  assert.equal(cases.filter(c => c.stage === 'new').length, 9)
  assert.equal(cases.filter(c => c.stage === 'new' && c.section === 'dashboard').length, 8)
  assert.equal(getCase(185).key, 'agentField')
  // A maintenance release must not tag the gallery as new again.
  for (const version of ['2.3.0', '2.3.1']) {
    const additions = releases.find(r => r.version === version).changes
    assert.ok(additions.some(c => c.page === 'examples' && c.kind === 'new'))
  }
})

test('the installed additional entry point has declarations, styles and no demonstration imports', () => {
  const pkg = JSON.parse(read('lib/package.json'))
  assert.deepEqual(pkg.exports['./components'], {types:'./components.d.ts',default:'./components.js'})
  const modules = ['blocks','charts','inputs','surfaces','agent']
  const types = modules.map(id => read('lib/' + id + '.d.ts')).join('\n')
  assert.equal(Object.keys(controls).length,54)
  for (const [name, value] of Object.entries(controls)) {
    assert.equal(typeof value, 'function')
    assert.ok(types.includes('export function ' + name + '(') || types.includes('export function ' + name + '<'), name)
  }
  for (const id of modules) {
    assert.ok(read('lib/ui.css').includes('./' + id + '.css'))
    assert.doesNotMatch(read('lib/' + id + '.js'), /-examples|\.\.\/|Demos\s*=/)
  }
  assert.throws(()=>controls.editableGrid(['Value'],[[]]),RangeError)
  assert.throws(()=>controls.questionnaire([]),RangeError)
})

test('the public gallery loads its local modules and styles', () => {
  const html = read('examples.html')
  for (const [,path] of html.matchAll(/(?:href|src)="\.\/([\w.-/]+)"/g)) assert.ok(read(path).length)
  assert.match(read('views.js'),/examples\.html#/)
})

test('agent gallery, changelog, named exports and localized examples stay in sync', async () => {
  const {sample, agentSnippet} = await import('./ui/agent-examples.js')
  const kit = cases.filter(c => c.section === 'agentkit')
  assert.equal(kit.length, 19)
  assert.deepEqual(new Set(kit.map(c => c.key)), new Set(Object.keys(agentDemos)))
  const added = releases.find(entry => entry.version === '2.4.0').changes
  for (const item of kit) {
    assert.equal(typeof controls[item.key], 'function')
    assert.ok(added.some(c => c.component === item.title && c.kind === 'new' && c.page === 'examples'))
    assert.ok(agentSnippet(item.key, 'en').includes('root.append(' + item.key + '('))
    // A language without words of its own shows the English ones.
    assert.deepEqual(sample(item.key, 'xx'), sample(item.key, 'en'))
    assert.ok(!('labels' in sample(item.key, 'en')))
  }
  for (const budget of [NaN, Infinity, 0, -1]) {
    assert.throws(() => controls.spendPolicy({amount: 0, budget, currency:'USD'}), RangeError)
  }
  assert.throws(() => controls.agentSteps({steps:['one'], current:2}), RangeError)
  assert.throws(() => controls.modelComposer({models:[]}), RangeError)
})

test('dashboard links accept root-relative routes on the current Tauri host', () => {
  const dom = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const current = Object.getOwnPropertyDescriptor(globalThis, 'location')
  const element = () => ({ setAttribute() {}, append() {} })
  try {
    globalThis.document = { createElement: element, createElementNS: element }
    globalThis.location = new URL('tauri://localhost/titles')
    for (const href of ['/settings/categories', '/chat?prompt=image', '#7', 'https://example.org/']) {
      assert.equal(controls.linkButton('Go',href).href,href)
    }
    for (const href of ['javascript:void(0)', 'file:///tmp', 'data:,x', 'tauri://other/', '//other/', '/\\other/', '//localhost:8000/']) {
      assert.throws(() => controls.linkButton('Go',href), /Use a web or local section link/)
    }
    document.baseURI = 'tauri://other/'
    assert.throws(() => controls.linkButton('Go','/chat'), /Use a web or local section link/)
  } finally {
    if (dom) Object.defineProperty(globalThis, 'document', dom)
    else delete globalThis.document
    if (current) Object.defineProperty(globalThis, 'location', current)
    else delete globalThis.location
  }
})
