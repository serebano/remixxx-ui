// Run one part per invocation, with the same browser settings as lib-checks.mjs.
// PLAYWRIGHT_PATH=... ENGINE=webkit node site/ui-checks/cluster-canvas.mjs wide
// Parts: wide, narrow, panels, inputs, motion. SHOTS points to an existing screenshot folder.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { serve } from './lib-checks.mjs'

// --stand wide (or another part) serves the window.__run() page for system WebKit.
const stand = process.argv[2] === '--stand'
const part = process.argv[stand ? 3 : 2]
assert(['wide', 'narrow', 'panels', 'inputs', 'motion'].includes(part), 'Choose wide, narrow, panels, inputs or motion')
if (stand) {
  const { url } = await serve()
  console.log(url + 'stand/stand.html#' + part)
} else await check()

async function check() {
  const { webkit, chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
  const started = performance.now()
  const browser = await (process.env.ENGINE === 'webkit' ? webkit.launch({ timeout: 12000 }) :
    chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome', timeout: 12000 }))
  const { server, url } = await serve()
  const errors = []
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(3500)
  page.on('pageerror', e => errors.push(e.message))
  const { canvasSuite } = await import('./canvas-suite.mjs')
  const shot = process.env.SHOTS && (file => page.screenshot({ path: join(process.env.SHOTS, file) }))
  let deadline
  try {
    const count = await Promise.race([canvasSuite(page, assert, url, part, errors, shot), new Promise((_, fail) => {
      deadline = setTimeout(() => fail(new Error('Part exceeded its time budget')), 50000 - (performance.now() - started))
    })])
    assert.deepEqual(errors, [])
    console.log('Passed', part, count, 'screens', Math.round(performance.now() - started), 'ms')
  } finally {
    clearTimeout(deadline)
    await browser.close()
    server.close()
  }
}
