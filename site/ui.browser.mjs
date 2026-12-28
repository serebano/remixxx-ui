// Run on a Mac with PLAYWRIGHT_PATH pointing to playwright-core, using installed Chrome.
// SCREENSHOT_DIR writes baselines. COMPARE_DIR compares decoded pixels with pngjs.
// UI_LIVE=1 repeats on the public site. All inputs are synthetic and stay in memory.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkDesktop } from './ui-desktop.browser.mjs'
import { checkWorkspace } from './ui-workspace.browser.mjs'
import { pages, examples, releaseKind } from './ui/catalog.mjs'
import { releases } from './ui/lib/releases.js'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright')
const output = process.env.SCREENSHOT_DIR
const compare = process.env.COMPARE_DIR
const live = process.env.UI_LIVE === '1'
const url = 'https://ui.remi.xxx/'
const errors = []
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || 'chrome',
  args: ['--renderer-process-limit=1', '--disable-background-networking'] })
const screenshots = []
try {
  const workspace = process.env.UI_WORKSPACE === '1'
  const desktop = workspace ? { width: 1728, height: 1024 } : { width: 1340, height: 870 }
  const page = await browser.newPage({ viewport: desktop, deviceScaleFactor: workspace ? 2 : 1, colorScheme: 'light', reducedMotion: 'reduce' })
  page.setDefaultTimeout(3500)
  if (live) page.setDefaultNavigationTimeout(45000)
  page.on('pageerror', err => errors.push(err.message))
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()) })
  page.on('requestfailed', req => {
    // The next view can open while a picture or module of the last one still loads. A missing file answers 404 above, or stops the route below.
    if (req.failure().errorText === 'net::ERR_ABORTED') return
    errors.push([req.url(), req.failure().errorText])
  })
  // Routing disables HTTP caching. Keep normal browser caching on the public host.
  page.on('request', req => {
    if (req.url().startsWith('blob:')) return
    if (req.method() !== 'GET' || !req.url().startsWith(url)) errors.push(req.url())
  })
  if (!live) await page.route('**/*', async route => {
    const req = route.request()
    if (req.url().startsWith('blob:')) return route.continue()
    assert.equal(req.method(), 'GET')
    assert.ok(req.url().startsWith(url), req.url())
    const source = new URL('./ui/' + (req.url().slice(url.length) || 'index.html'), import.meta.url)
    return route.fulfill({ path: fileURLToPath(source) })
  })
  const button = name => page.getByRole('button', { name, exact: true })
  function navButton({ id, title }) {
    const kind = releaseKind(id)
    const name = title + (kind === 'new' ? ' New' : kind === 'updated' ? ' Updated' : '')
    return page.locator('.nav').getByRole('button', { name, exact: true })
  }
  async function visit(id) {
    if (id === 'reference') {
      await visit('guide')
      await button('View 2.4.3 measurements').click()
      await page.waitForFunction(() => document.title.startsWith('Measurements ·'))
    } else if (await page.locator('.rail').isVisible()) {
      await navButton(pages.find(p => p.id === id)).click()
    } else {
      await page.evaluate(id => { location.hash = id }, id)
      await page.waitForFunction(name => document.title.startsWith(name + ' ·'), pages.find(p => p.id === id).title)
    }
  }
  async function snapshot(name) {
    if (!output && !compare) return
    await page.mouse.move(0, 0)
    // State changes recreate the toolbar and its brand image.
    await page.evaluate(async () => {
      // A lazy picture away from the view never loads, so its decode() never ends. One that failed has nothing to decode.
      const pictures = Array.from(document.images).filter(image => image.loading !== 'lazy' || (image.complete && image.naturalWidth))
      await Promise.all([document.fonts.ready, ...pictures.map(image => image.decode())])
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    const bytes = await page.screenshot({ animations: 'disabled', caret: 'hide' })
    if (workspace && ['newtab', 'files', 'outputs'].includes(name)) {
      // Check the rendered physical pixels. A half-pixel CSS image can disappear at 2×.
      const { PNG } = require(process.env.PNGJS_PATH || 'pngjs')
      const image = PNG.sync.read(bytes)
      assert.equal(image.width, 3456)
      for (const [x, rule] of [[1540, 0x2a2a2a], [2660, 0x2b2b2b]]) {
        const rgb = y => image.data.readUIntBE(4 * (y * image.width + x), 3)
        assert.deepEqual([90, 91, 92].map(rgb), [0x181818, rule, 0x181818], name + ' divider at ' + x)
      }
    }
    const file = name + '.png'
    if (output) {
      mkdirSync(output, { recursive: true })
      writeFileSync(join(output, file), bytes)
    }
    if (compare) {
      const { PNG } = require(process.env.PNGJS_PATH || 'pngjs')
      const before = PNG.sync.read(readFileSync(join(compare, file)))
      const after = PNG.sync.read(bytes)
      assert.equal(before.width, after.width)
      assert.equal(before.height, after.height)
      let changed = 0
      for (let i = 0; i < before.data.length; i += 4) {
        if (before.data.readUInt32LE(i) !== after.data.readUInt32LE(i)) changed++
      }
      assert.equal(changed, 0, name + ' changed pixels ' + changed)
    }
    screenshots.push(name)
  }
  if (workspace) {
    await page.goto(url)
    await checkWorkspace({ page, button, snapshot })
    assert.deepEqual(errors, [])
    console.log('Passed workspace checks,', screenshots.length, 'visuals', compare ? 'compared' : 'captured')
  } else {
    await page.goto(url + '#playground')
    await page.locator('.appearance').waitFor()
    const metrics = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect()
      const css = selector => getComputedStyle(document.querySelector(selector))
      return {
        sidebar: rect('.rail').width, nav: rect('.nav button').height, navRadius: css('.r-nav').borderRadius,
        navGap: css('.r-nav').gap, navPadding: css('.r-nav').paddingLeft, navFont: css('.r-nav').fontSize,
        navWeight: css('.r-nav').fontWeight, header: rect('.topbar').height,
        label: css('.page-label').fontSize, setting: rect('.r-setting').height,
        select: rect('.r-select select').height, toggle: rect('.r-switch').width, track: rect('.r-switch').height,
        editor: rect('textarea').height, editorLine: css('textarea').lineHeight, editorInset: css('textarea').paddingLeft,
        msg: css('[data-from=assistant]').fontSize, msgLine: css('[data-from=assistant]').lineHeight,
        bubble: css('[data-from=user]').borderRadius, thread: rect('.thread').width,
        composer: rect('.r-composer').height, corner: css('.r-composer').borderRadius, send: rect('[type=submit]').height
      }
    })
    console.log(metrics)
    assert.deepEqual(metrics, { sidebar: 260, nav: 30, navRadius: '10px', navGap: '8px', navPadding: '8px',
      navFont: '14px', navWeight: '430', header: 46, label: '13px', setting: 64, select: 36, toggle: 32, track: 20,
      editor: 40, editorLine: '20px', editorInset: '12px', msg: '14px', msgLine: '22.75px', bubble: '22px',
      thread: 768, composer: 98, corner: '22px', send: 28 })
    await snapshot('light')
    for (const { id, title } of pages) {
      if (id === 'reference') {
        assert.equal(await navButton({ id, title }).count(), 0)
        continue
      }
      const chip = navButton({ id, title }).locator('[data-release]')
      const kind = releaseKind(id)
      if (kind) assert.equal(await chip.getAttribute('data-release'), kind)
      else assert.equal(await chip.count(), 0)
    }
    await visit('changelog')
    const latest = page.locator('.release-notes').first()
    assert.deepEqual(await latest.locator('a').allTextContents(), releases[0].changes.map(item => item.component))
    assert.deepEqual(await latest.locator('a').evaluateAll(links => links.map(a => a.hash)), releases[0].changes.map(item => '#' + item.page))
    await snapshot('changelog-light')
    await latest.locator('a').first().click()
    const destination = releases[0].changes[0].page
    // The hash changes before the previous sidebar is replaced by the workspace.
    const expectedTitle = destination === 'workspace' ? 'New chat' : pages.find(p => p.id === destination).title
    await page.waitForFunction(({ id, title }) => location.hash === '#' + id && document.title.startsWith(title + ' ·'),
      { id: destination, title: expectedTitle })
    const changedIcons = releases[0].changes.flatMap(item => item.icons || [])
    if (changedIcons.length) {
      await visit('icons')
      const marked = page.locator('.icon-tile:has([data-release])')
      assert.deepEqual(await marked.evaluateAll(tiles => tiles.map(tile => tile.dataset.icon)), changedIcons)
    }
    await visit('playground')
    await page.locator('.choices').getByText('Dark', { exact: true }).click()
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    await snapshot('dark')
    await visit('changelog')
    await snapshot('changelog-dark')
    await visit('playground')
    await page.locator('.r-select select').selectOption('compact')
    assert.equal((await page.locator('.r-nav').first().boundingBox()).height, 26)
    await snapshot('compact')
    await page.getByRole('switch').click()
    assert.equal(await page.locator('.nav svg').count(), 0)
    await button('Reset').click()
    await button('Inspect').click()
    assert.equal(await page.locator('[data-picked]').getAttribute('data-component'), 'Composer')
    await page.locator('.r-switch').click()
    assert.equal(await page.locator('[data-picked]').getAttribute('data-component'), 'Switch')
    assert.ok(await page.locator('.r-switch').isChecked())
    await snapshot('inspector')
    await button('Example code').click()
    assert.match(await page.locator('.tool-body pre').textContent(), /ui.toggle/)
    await page.keyboard.press('Escape')
    await button('Appearance').click()
    await button('Code review').click()
    await snapshot('review')
    await button('Code review').click()
    await button('New thread').click()
    await button('Insert example').click()
    await page.locator('.r-menu:popover-open button:focus').waitFor()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    const input = page.locator('textarea')
    assert.equal(await input.inputValue(), 'Switch to compact')
    await input.press('Enter')
    assert.equal(await page.locator('html').getAttribute('data-density'), 'compact')
    await input.fill('Use dark mode')
    await input.press('Shift+Enter')
    assert.ok((await input.inputValue()).endsWith('\n'))
    await input.press('Enter')
    assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark')
    await input.fill('<img src=x onerror=alert(1)>')
    await button('Send').click()
    assert.equal(await page.locator('main img').count(), 0)
    await input.fill('Reset appearance')
    await input.press('Enter')
    await page.keyboard.press('Control+k')
    assert.equal(await page.evaluate(() => document.activeElement.role), 'combobox')
    await page.keyboard.type('panels')
    await page.keyboard.press('Enter')
    await button('Open dialog').click()
    await page.keyboard.press('Escape')
    assert.equal(await page.locator('dialog[open]').count(), 0)
    await visit('buttons')
    const primary = button('Continue')
    assert.ok(await button('Disabled').isDisabled())
    await primary.hover()
    assert.notEqual(await primary.evaluate(el => getComputedStyle(el).boxShadow), 'none')
    await page.mouse.down()
    assert.ok(await primary.evaluate(el => el.matches(':active')))
    await page.mouse.up()
    await primary.focus()
    await page.keyboard.press('Tab')
    assert.ok(await button('Save').evaluate(el => el.matches(':focus-visible')))
    await page.reload()
    await page.locator('.nav').waitFor()
    await visit('playground')
    const record = (name, data) => {
      if (output) writeFileSync(join(output, name + '.json'), JSON.stringify(data, null, 2))
    }
    await checkDesktop({ page, visit, button, snapshot, record })
    const dimensions = {}
    const found = new Set()
    for (const width of [1340, 769, 390, 320]) {
      await page.setViewportSize({ width, height: width >= 768 ? 870 : 780 })
      await page.locator('.rail').waitFor({state: width <= 768 ? 'hidden' : 'visible'})
      for (const { id, title } of pages) {
        await visit(id)
        // A sample that throws is shown as a notice, so the page itself reports nothing.
        await page.waitForFunction(() => [...document.querySelectorAll('main .part-live')].every(host => host.childNodes.length))
        assert.deepEqual(await page.locator('main .part-live').filter({ hasText: 'The example did not load' }).allTextContents(), [], title)
        const overflow = await page.evaluate(() => {
          const list = document.querySelectorAll('.stage,.gallery,.topbar,.scroll-thread,.sample,.r-panel,.r-setting,.workspace')
          return [...list].filter(node => node.scrollWidth > node.clientWidth + 1).map(node => node.className)
        })
        assert.deepEqual(overflow, [], title + ' overflows at ' + width + ' in ' + overflow)
        if (output) {
          dimensions[width] ??= {}
          dimensions[width][id] = await page.locator('main *, .rail *, .topbar *').evaluateAll(nodes =>
            nodes.filter(el => el.getClientRects().length).map(el => {
              const css = getComputedStyle(el)
              const { x, y, width, height } = el.getBoundingClientRect()
              return { tag: el.localName, part: el.dataset.component || el.getAttribute('class'), x, y, width, height,
                font: css.fontFamily, size: css.fontSize, weight: css.fontWeight, line: css.lineHeight, tracking: css.letterSpacing,
                gap: css.gap, padding: css.padding, margin: css.margin, radius: css.borderRadius, color: css.color, background: css.backgroundColor }
            }))
        }
        if (id === 'reference') {
          assert.equal(await page.getByText('Mac comparison · 2.4.3 · 20 December 2026', { exact: true }).count(), 1)
          const report = page.getByRole('table', { name: 'Mac screenshot comparison' })
          assert.equal(await report.locator('tbody tr').count(), 19)
          const details = page.getByRole('table', { name: 'Spotlight and Files component comparison' })
          const regions = details.locator('tbody tr')
          assert.equal(await regions.count(), 4)
          for (const row of await regions.all()) {
            const cells = await row.locator('td').allTextContents()
            if (cells[1] === 'Light') assert.deepEqual(cells.slice(3, 5), ['—', '—'])
            else for (const score of cells.slice(3, 5)) assert.match(score, /^\d+\.\d{2}%$/)
          }
          assert.equal(await report.locator('tbody tr').first().locator('td').first().textContent(), 'Spotlight')
          await report.getByRole('button', { name: 'View', exact: true }).click()
          assert.equal(await report.locator('th').first().getAttribute('aria-sort'), 'ascending')
        }
        const parts = await page.locator('[data-component]').evaluateAll(nodes => nodes.map(n => n.dataset.component))
        for (const part of parts) found.add(part)
        if (width === 1340 && ['typography', 'buttons', 'forms', 'icons', 'code', 'colors'].includes(id)) await snapshot(id)
        if (width === 390 && id === 'playground') await snapshot('mobile')
      }
    }
    record('layout-measurements', dimensions)
    await button('Toggle sidebar').click()
    assert.ok(await page.locator('.rail').isVisible())
    assert.equal(await page.locator('.rail').evaluate(el => el.scrollWidth > el.clientWidth), false)
    await snapshot('sidebar-mobile')
    await visit('playground')
    assert.ok(await page.locator('.rail').isHidden())
    await page.setViewportSize(desktop)
    await page.waitForSelector('.rail')
    await visit('panels')
    await button('Open dialog').click()
    found.add(await page.locator('dialog[open]').getAttribute('data-component'))
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+k')
    found.add(await page.locator('dialog[open]').getAttribute('data-component'))
    await page.keyboard.press('Escape')
    await page.keyboard.press('Control+,')
    found.add(await page.locator('.r-preferences').getAttribute('data-component'))
    // Every part of the main entry is seen on a page. The pages may show parts of other entries too.
    assert.deepEqual(Object.keys(examples).filter(name => !found.has(name)), [])
    await page.keyboard.press('Escape')
    assert.deepEqual(errors, [])
    console.log('Passed', found.size, 'parts,', pages.length, 'views × 4 widths,', screenshots.length, 'visuals', compare ? 'compared' : 'captured')

  }
} finally {
  await browser.close()
}
