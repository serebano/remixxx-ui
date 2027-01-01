// --stand serves the same checks for system WebKit via window.__run().
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { serve } from './lib-checks.mjs'
import { pictures, routingSuite } from './routing-suite.mjs'

if (process.argv[2] === '--stand') {
  const { url } = await serve()
  console.log(url + 'stand/stand.html#routing')
} else {
  const { webkit, chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || 'playwright')
  const browser = await (process.env.ENGINE === 'webkit' ? webkit.launch() :
    chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome' }))
  const { server, url } = await serve()
  try {
    const page = await browser.newPage(), errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', e => errors.push(e.message))
    const shot = process.env.SHOTS && (file => page.screenshot({ path: join(process.env.SHOTS, file) }))
    const screens = await routingSuite(page, assert, url, errors, shot)
    // Each theme covers every reference, six zoom cases, menu interactions and search.
    assert.equal(screens, 2 * (pictures.length + 6 + 2) + 1)
    console.log('Passed routing', screens, 'screens')
  } finally {
    server.close()
    await browser.close()
  }
}
