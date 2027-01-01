import test from 'node:test'
import assert from 'node:assert/strict'
import { parts, run } from './ui-checks/stand.mjs'

// No WebKit here. Exercise dispatch and the screen matrix without opening a socket.
test('all windowless suites reach their page without Playwright', async () => {
  assert.deepEqual(parts, ['field', 'wide', 'narrow', 'panels', 'inputs', 'motion'])
  await assert.rejects(run('typo'), /Unknown suite/)
  for (const part of parts) {
    let url, motion
    await assert.rejects(run(part, {
      setViewportSize() {},
      emulateMedia(options) { motion = options.reducedMotion },
      goto(target) { url = target; throw Error('navigation') },
    }), /navigation/)
    assert.ok(url.startsWith(part === 'field' ? '/ui/examples.html#185' : '/ui/cluster-canvas.html#'))
    if (part === 'motion') assert.equal(motion, 'no-preference')
  }
})

test('windowless canvas uses both themes, the full viewport matrix and propagates failures', async t => {
  t.mock.method(console, 'log', () => {})
  for (const [part, total] of [['wide', 24], ['narrow', 12], ['panels', 18]]) {
    const seen = []
    let size, phase
    const page = {
      setViewportSize(next) { size = next },
      goto(url) {
        seen.push([url, size])
        phase = /#(two|all)&/.test(url) ? ['frames', 'leader', 'geometry'] : ['frames', 'geometry']
      },
      locator() { return { waitFor() {}, textContent: () => '4' } },
      evaluate() {
        switch (phase.shift()) {
          case 'frames': return
          case 'leader': return [['Leads', '2px', true, true]]
          case 'geometry': return { errors: [] }
          default: assert.fail('Unexpected evaluation')
        }
      },
    }
    assert.equal(await run(part, page), total)
    assert.equal(seen.length, total)
    for (const theme of ['light', 'dark']) assert.equal(seen.filter(([url]) => url.endsWith(theme)).length, total / 2)
    if (part === 'narrow') assert.ok(seen.some(([, size]) => size.width === 320 && size.height === 600))
    await assert.rejects(run(part, page, ['page error']), /page error/)
  }
})
