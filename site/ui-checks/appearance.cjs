// Gallery tests use local examples and in-memory actions only.
const { chromium } = require('playwright-core')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')

const out = process.env.SCREENSHOT_DIR
const live = process.env.UI_LIVE === '1'
const base = 'https://ui.remi.xxx/'
const files = path.resolve('site/ui')
fs.mkdirSync(out, { recursive: true })
;(async () => {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--renderer-process-limit=1', '--disable-background-networking'],
  })
  const errors = []
  try {
    const page = await browser.newPage({
      hasTouch: false,
      isMobile: false,
      reducedMotion: 'reduce',
      colorScheme: 'dark',
      viewport: { width: 874, height: 930 },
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
    const snap = async (name) => {
      await page.mouse.move(0, 0)
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
      await page.screenshot({ path: path.join(out, name + '.png'), animations: 'disabled' })
    }
    const menu = page.locator('.r-options:popover-open')
    const button = (name) => page.getByRole('button', { name, exact: true })
    for (const theme of ['dark', 'light']) {
      await page.emulateMedia({ colorScheme: theme })
      await page.goto(base + 'examples.html#149')
      await button('Demo account').click()
      await page.locator('.rs-card select').click()
      await menu.waitFor()
      for (const width of [874, 320, 540, 874]) {
        await page.setViewportSize({ width, height: width === 540 ? 360 : 930 })
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))))
        const bounds = await page.evaluate(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect()
          const preview = box('.kit-demo'), card = box('.rs-card'), list = box('.rs-card .r-options')
          const field = box('.rs-card select'), trigger = box('.rs-popover > button')
          const icons = [...document.querySelectorAll('.rs-card .r-button svg, .rs-card .r-option svg:first-child')]
          const left = icons.map(icon => icon.getBoundingClientRect().left)
          return {
            icons: Math.max(...left) - Math.min(...left),
            triggerGap: card.top - trigger.bottom,
            menuGap: list.top - card.bottom,
            edges: Math.max(Math.abs(field.left - list.left), Math.abs(field.right - list.right)),
            inside: card.left >= preview.left && card.right <= preview.right &&
              list.bottom <= preview.bottom && preview.bottom < box('main .k-section').top,
          }
        })
        assert.deepEqual(bounds, {icons:0, triggerGap:4, menuGap:4, edges:0, inside:true})
      }
      await page.keyboard.press('Escape')
      await page.keyboard.press('Escape')
      assert(await button('Demo account').evaluate(el => el === document.activeElement))
      await page.goto(base + '#panels')
      await button('Open dialog').click()
      const field = page.locator('dialog select')
      await field.click()
      await menu.waitFor()
      await menu.getByText('Dark', { exact: true }).hover()
      await snap('picker-' + theme)
      await page.keyboard.press('Escape')
      assert(await field.isVisible())
      await field.press('Enter')
      await menu.waitFor()
      await page.keyboard.press('Home')
      await page.keyboard.press('ArrowDown')
      await page.keyboard.press('Enter')
      assert.equal(await field.inputValue(), 'dark')
      await field.click()
      await menu.getByText('Light', { exact: true }).click()
      assert.equal(await field.inputValue(), 'light')
      await field.click()
      await menu.waitFor()
      await page.keyboard.type('sys')
      await page.keyboard.press('Enter')
      assert.equal(await field.inputValue(), 'system')
      await button('Cancel').click()
      await page.goto(base + '#workspace')
      await button('Bottom panel').click()
      const tray = page.getByRole('separator', { name: 'Bottom panel height' })
      const b = await tray.boundingBox()
      await page.mouse.move(b.x + 40, b.y + 4)
      await page.mouse.down()
      await page.mouse.move(b.x + 40, b.y - 220, { steps: 6 })
      await page.mouse.up()
      const f = page.locator('.wb-terminal input')
      await f.fill('ls')
      await f.press('Enter')
      await f.fill('pwd')
      const columns = await page.locator('.wb-listing').evaluate((el) => {
        const files = [...el.children].map((n) => n.textContent)
        const sorted = [...files].sort((a, b) => a.localeCompare(b, 'en'))
        return {
          sorted: files.every((v, i) => v === sorted[i]),
          columns: new Set([...el.children].map((n) => n.offsetLeft)).size,
          wrapped: [...el.children].some((n) => n.offsetHeight > 22),
          command: getComputedStyle(document.querySelector('.wb-command')).borderRadius,
        }
      })
      assert(columns.sorted && !columns.wrapped && columns.columns >= 3 && columns.command === '0px')
      await snap('terminal-' + theme)
      await f.press('ArrowUp')
      assert.equal(await f.inputValue(), 'ls')
      await f.press('ArrowDown')
      assert.equal(await f.inputValue(), 'pwd')
      await f.press('Enter')
      await f.fill('clear')
      await f.press('Enter')
      assert.equal(await page.locator('.wb-log').innerText(), '')
      // The panel remembers its height. Reopening and enlarging it again used
      // to leave the second line of the welcome heading under the project picker.
      await f.fill('ls')
      await f.press('Enter')
      for (const width of [874, 390, 320]) {
        await page.setViewportSize({ width, height: 930 })
        await tray.press('End')
        await page.locator('.ws-intro h1').waitFor()
        const geometry = await page.evaluate(() => {
          const box = selector => document.querySelector(selector).getBoundingClientRect()
          return {
            top: box('.ws-intro h1').top - box('.ws-feed').top,
            gap: box('.ws-compose').top - box('.ws-intro h1').bottom,
            height: box('.ws-tray').height,
          }
        })
        assert.equal(geometry.height, 620)
        await f.focus()
        await snap('terminal-max-' + width + '-' + theme)
        assert(geometry.top >= 0 && geometry.gap >= 3, JSON.stringify({ theme, width, geometry }))
      }
      await page.setViewportSize({ width: 874, height: 930 })
      // The media-query listener remounts the tray when the desktop sidebar returns.
      // Wait for that render before sending a command to the new terminal input.
      await page.locator('.ws-side').waitFor()
      assert.equal(await page.locator('.wb-listing').count(), 1)
      await f.fill('clear')
      await f.press('Enter')
      assert.equal(await page.locator('.wb-log').innerText(), '')
      await tray.press('Enter')
      await button('Bottom panel').click()
    }
    assert.deepEqual(errors, [])
    console.log('Picker and terminal passed')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
