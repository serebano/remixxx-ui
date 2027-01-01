import test from 'node:test'
import assert from 'node:assert/strict'
import { scenario, scenarios, heading } from './ui/cluster-samples.js'
import { clusterCanvas } from './ui/lib/cluster-canvas.js'
import { tinyDom } from './ui-checks/tiny-dom.mjs'

test('sample headings follow the supplied state, including stopped, unknown and five copies', () => {
  for (const [key, expected] of Object.entries({ all: '3 of 3 copies up to date', two: '2 of 3 copies up to date',
    catching: '2 of 3 copies up to date', lost: 'Majority lost', single: 'Hub on one Mac', five: '5 of 5 copies up to date',
    conflict: 'not known now', absent: 'Copies not known on this Mac' })) assert.equal(scenario(key).status.label, expected)
  assert.equal(scenario('catching').status.value, 'No Mac to spare')
  assert.equal(scenario('lost').status.value, 'Saving stopped')
  assert.equal(heading({ known: true, says: 'stopped', ready: 0, replicas: 3 })[0], 'Majority lost')
  assert.equal(heading({ known: true, says: 'stopped', replicas: 1 })[0], 'The Hub does not answer')
  assert.equal(heading({ known: true, says: 'full', ready: null })[0], 'not known now')
})

test('only proven endpoints and permitted actions appear, with separate plan steps', () => {
  const unproven = scenario('unproven')
  assert.ok(unproven.nodes.some(n => n.id === 'desk'))
  assert.ok(!unproven.links.some(l => l.to === 'desk'))
  assert.doesNotMatch(JSON.stringify(unproven.nodes.find(n => n.id === 'desk')), /Answered in/)
  for (const key of ['lost', 'helper']) {
    const p = scenario(key)
    assert.equal(p.plan, null)
    assert.deepEqual(p.links, [])
    assert.doesNotMatch(JSON.stringify(p.nodes), /Autopilot|Answered in|Remove |No vote|Change the/)
  }
  assert.equal(scenario('plan').plan.actions[0].id, 'sign')
  assert.equal(scenario('signed').plan.actions[0].id, 'apply')
  assert.equal(scenario('expired').plan, null)
  assert.equal(scenario('applied').plan, null)
  assert.deepEqual(scenario('applied').nodes.map(n => n.id), ['studio', 'desk', 'attic', 'pocket'])
  for (const key of ['two', 'catching', 'conflict', 'unproven', 'silent', 'absent']) {
    assert.ok(scenario(key).tools.find(a => a.id === 'add').disabled)
  }
  assert.deepEqual(scenario('all').nodes.filter(n => n.details.actions.some(a => a.id === 'remove')).map(n => n.id), ['pocket'])
})

test('the engine and copies can be silent independently, queue excludes local waits', () => {
  assert.equal(scenario('silent').secondary.value, 'not known')
  assert.equal(scenario('silent').nodes.length, 0)
  assert.equal(scenario('silent').status.label, '3 of 3 copies up to date')
  assert.equal(scenario('absent').nodes.length, 4)
  assert.equal(scenario('all').secondary.value, 'At least 10 wait')
  assert.equal(scenario('five').secondary.value, 'At least 12 wait')
  const desk = scenario('all').nodes[1]
  assert.match(desk.summary.value, /2 wait/)
  assert.ok(desk.details.facts.some(([name, value]) => name === 'Answered in' && value === '3 ms'))
  assert.equal(scenario('two').nodes[2].summary.value, 'not known')
})

test('every sample and its nested choices render through the public entry', async t => {
  const old = globalThis.document
  globalThis.document = tinyDom().document
  t.after(() => { globalThis.document = old })
  const canvas = clusterCanvas(scenario('all'))
  assert.match(canvas.textContent, /Harbour4Garden2/)
  const data = scenario('all')
  const [a, b] = data.nodes[0].satellites
  a.value = 0
  delete b.value
  canvas.update(data)
  await Promise.resolve()
  assert.match(canvas.outerHTML, /Harbour<\/span><b>0<\/b>.*Garden<\/span><\/button>/)
  for (const key of Object.keys(scenarios)) {
    const p = scenario(key)
    const parts = [p.status, p.secondary, p.help, ...p.nodes.flatMap(n =>
      [n, n.summary, ...n.services || [], ...n.satellites || []]), ...p.links].filter(Boolean)
    assert.equal(new Set(parts.map(part => part.id)).size, parts.length)
    canvas.update(p)
    for (const part of parts) {
      canvas.update({ selected: part.id })
      await Promise.resolve()
      assert.ok(canvas.querySelector('[role="dialog"]'), key + ' ' + part.id)
      assert.equal(canvas.textContent.split('Leads').length - 1, ['all', 'two'].includes(key) ? 1 : 0)
      assert.doesNotMatch(canvas.textContent, /NaN|undefined|in step/)
    }
  }
})
