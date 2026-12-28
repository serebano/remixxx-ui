// Gallery tests use local examples and in-memory actions only.
const { chromium } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const out = process.env.SCREENSHOT_DIR
const live = process.env.UI_LIVE === '1'
const base = 'https://ui.remi.xxx/'
const files = path.resolve('site/ui')
fs.mkdirSync(out, { recursive: true })
;(async () => {
  const { cases } = await import(pathToFileURL(path.join(files, 'examples.mjs')))
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--renderer-process-limit=1', '--disable-background-networking'],
  })
  const issues = [],
    trace = [],
    errors = [],
    violations = [],
    pixels = [],
    passed = []
  try {
    const page = await browser.newPage({
      hasTouch: true,
      isMobile: true,
      reducedMotion: 'reduce',
      colorScheme: 'light',
      viewport: { width: 390, height: 810 },
    })
    page.setDefaultTimeout(2400)
    page.setDefaultNavigationTimeout(45000)
    page.on('pageerror', (e) => {
      errors.push([page.url().split('#').pop(), e.message])
      console.log('error', errors.at(-1))
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(['response', r.url(), r.status()])
    })
    page.on('requestfailed', (r) => errors.push(['failed', r.url()]))
    page.on('request', (r) => {
      if (!r.url().startsWith(base) && !r.url().startsWith('blob:')) errors.push(['unexpected', r.url()])
    })
    if (!live)
      await page.route('**/*', (r) => {
        const url = r.request().url()
        if (url.startsWith('blob:')) return r.continue()
        if (!url.startsWith(base)) return r.abort()
        const suffix = new URL(url).pathname.slice(4)
        return r.fulfill({ path: path.join(files, suffix || 'index.html') })
      })
    await page.goto(base + '#examples')
    const count = await page.locator('.example-hub a').count()
    assert.equal(count, cases.length + 4)
    await page.locator('a[href="./examples.html#inventory"]').click()
    await page.locator('.k-collection').first().waitFor({ timeout: 30000 })

    await page.addStyleTag({
      content:
        '*,*::before,*::after {animation:none!important;transition:none!important;caret-color:transparent!important}',
    })
    const go = async (id) => {
      await page.evaluate(
        (v) =>
          new Promise((resolve) => {
            if (location.hash === '#' + v) {
              resolve()
              return
            }
            window.addEventListener('hashchange', () => resolve(), { once: true })
            location.hash = String(v)
          }),
        id,
      )
    }
    const cdp = await page.context().newCDPSession(page)
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 810 })
      await page
        .locator(width === 320 ? 'button[title="Dark"]' : 'button[title="Light"]')
        .first()
        .tap()
      for (const c of cases) {
        await go(c.id)
        const ok = await page.evaluate((id) => {
          const d = document.querySelector('.kit-demo')
          return (
            d.dataset.id === String(id) &&
            d.clientWidth > 0 &&
            d.firstElementChild.getBoundingClientRect().height > 0 &&
            d.scrollWidth <= d.clientWidth + 2 &&
            document.documentElement.scrollWidth <= innerWidth + 2
          )
        }, c.id)
        assert(ok, width + 'px #' + c.id)
      }
      for (const id of [151, 152]) {
        await go(id)
        await page.waitForFunction(() => {
          const strip = document.querySelector('.wb-tabs').getBoundingClientRect()
          const tab = document.querySelector('.wb-current').getBoundingClientRect()
          return tab.left >= strip.left - 1 && tab.right <= strip.right + 1
        })
        if (id === 152) {
          assert(
            await page
              .locator('.wb-changed > span')
              .evaluate((el) => el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) + 1),
          )
        }
      }
      for (const id of [121, 122, 123, 127]) {
        await go(id)
        const demo = page.locator('.kit-demo')
        if (id === 123 || id === 127) {
          await demo.locator('.px-compact').waitFor()
          assert.equal(await demo.locator('.px-pane:visible').count(), 1)
          assert(await demo.locator('.px-preview').isVisible())
          const count = id === 123 ? 3 : 6
          const focus = demo.locator('select[aria-label="Focus panel"]')
          await focus.tap()
          const menu = page.locator('.r-options:popover-open')
          await menu.waitFor()
          const bounds = await menu.boundingBox()
          assert(bounds.x >= 0 && bounds.x + bounds.width <= width)
          await menu.getByText('All panels', { exact: true }).tap()
          assert.equal(await demo.locator('.px-pane:visible').count(), count)
          for (let i = 0; i < count; i++) {
            await focus.selectOption(String(i))
            assert.equal(await demo.locator('.px-pane:visible').count(), 1)
          }
          await focus.selectOption('all')
          assert.equal(await demo.locator('.px-pane:visible').count(), count)
          assert(await demo.locator('.px-folder').evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
          continue
        }
        const handle = demo.locator('[role=separator]').first()
        await handle.scrollIntoViewIfNeeded()
        const box = await handle.boundingBox()
        const x = Math.round(box.x + box.width / 2),
          y = Math.round(box.y + box.height / 2)
        const axis = await handle.getAttribute('aria-orientation')
        const prev = await handle.getAttribute('aria-valuenow')
        const touch = async (type, dx = 0, dy = 0) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y: y + dy }],
          })
        await touch('touchStart')
        for (const delta of [5, 12, 20])
          await touch('touchMove', axis === 'vertical' ? delta : 0, axis === 'horizontal' ? delta : 0)
        await touch('touchEnd')
        assert.notEqual(await handle.getAttribute('aria-valuenow'), prev, 'Touch ' + axis + ' ' + width)
        console.log('Drag', width, axis)
      }
      await go(141)
      await page.getByRole('button', { name: 'Open Add menu', exact: true }).tap()
      await page.locator('.rp-popup:popover-open').waitFor()
      await page.touchscreen.tap(110, 91)
      await page.locator('.rp-popup:popover-open').waitFor({ state: 'hidden' })
      console.log(width, cases.length, 'OK')
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
