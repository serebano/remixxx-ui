// --stand serves the window.__run() page for system WebKit without loading Playwright.
// Coordinator: node site/ui-checks/agent-field.cjs with playwright-core on NODE_PATH.
// Set ENGINE=webkit for WebKit, SCREENSHOT_DIR for visual comparison with the approved field.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const base = 'https://field.invalid/'
const dir = path.resolve(__dirname, '../ui')
const out = process.env.SCREENSHOT_DIR

async function run() {
  if (process.argv[2] === '--stand') {
    const { serve } = await import('./lib-checks.mjs')
    const { url } = await serve()
    console.log(url + 'stand/stand.html#field')
    return
  }
  const { chromium, webkit } = require('playwright-core')
  const browser = process.env.ENGINE === 'webkit' ? await webkit.launch() :
    await chromium.launch({ channel: 'chrome', args: ['--disable-background-networking'] })
  try {
    const page = await browser.newPage({ viewport: { width: 1800, height: 980 } })
    const errors = []
    page.setDefaultTimeout(5000)
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      const file = path.resolve(dir, '.' + url.pathname)
      if (url.origin + '/' !== base || !file.startsWith(dir + path.sep)) {
        errors.push(url.href)
        return route.abort()
      }
      return route.fulfill({ path: file })
    })
    const { fieldSuite } = await import('./field-suite.mjs')
    if (out) fs.mkdirSync(out, { recursive: true })
    const count = await fieldSuite(page, assert, base, errors, out && ((target, file) => target.screenshot({ path: path.join(out, file) })))
    console.log(count + ' field layouts, gallery actions and keyboard checks passed')
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
