import test from 'node:test'
import assert from 'node:assert/strict'
import { segments } from './ui/lib/routing-path.js'

test('the host alone supplies the winner, the failures and the order of the trial', () => {
  const state = { kinds: [{ id: 'code', to: 'a' }], rules: [], difficulty: [],
    groups: [{ destinations: [{ id: 'a', permission: { allowed: false } }, { id: 'b' }] }] }
  const render = () => Object.fromEntries(segments(state, {}).map(l => [l.id, l]))
  assert.equal(render()['in/code'].tone, 'off')
  const first = { line: 'code', attempts: [{ destination: 'a', outcome: 'blocked' }], winner: null }
  state.trial = { steps: [first] }
  assert.equal(render()['no/0'].tone, 'skip')
  assert.equal(render().next.moving, false)
  assert.equal(render().yes, undefined)
  first.winner = 'b'
  first.attempts.push({ destination: 'b', outcome: 'answered' })
  assert.ok(render().next.order > render()['no/0'].order)
  state.trial.steps.push({ attempts: [{ destination: 'b', outcome: 'answered' }], winner: 'b' })
  assert.ok(render()['yes/1'].order > render().next.order)
  assert.equal(state.groups[0].destinations[0].permission.allowed, false)
})
