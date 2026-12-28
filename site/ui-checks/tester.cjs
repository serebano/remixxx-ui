// Gallery tests use local examples and in-memory actions only.
const { chromium } = require('playwright-core')
const { PNG } = require('pngjs')
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const out = process.env.SCREENSHOT_DIR
const live = process.env.UI_LIVE === '1'
const compare = process.env.COMPARE_DIR
const full = process.env.FULL === '1'
const base = 'https://ui.remi.xxx/'
const files = path.resolve('site/ui')
fs.mkdirSync(out, { recursive: true })
;(async () => {
  const { cases } = await import(pathToFileURL(path.join(files, 'examples.mjs')))
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    // GPU compositing varied individual edge pixels between identical local captures on macOS.
    // Use the same software renderer for baselines and comparisons. Keep every pixel in the assertion.
    args: ['--disable-gpu', '--renderer-process-limit=1', '--disable-background-networking'],
  })
  const issues = [],
    trace = [],
    errors = [],
    violations = [],
    pixels = [],
    passed = []
  try {
    const page = await browser.newPage({
      reducedMotion: 'reduce',
      colorScheme: 'light',
      viewport: { width: 1280, height: 860 },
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
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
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
    const snap = async (name) => {
      const file = name + '.png'
      const bytes = await page.screenshot({ path: path.join(out, file), animations: 'disabled' })
      if (!compare) return
      const prev = fs.readFileSync(path.join(compare, file))
      if (prev.equals(bytes)) {
        pixels.push([file, 0])
        return
      }
      const a = PNG.sync.read(bytes),
        b = PNG.sync.read(prev)
      let delta = 0
      assert.equal(a.width, b.width)
      assert.equal(a.height, b.height)
      for (let i = 0; i < a.data.length; i += 4) if (a.data.readUInt32BE(i) !== b.data.readUInt32BE(i)) delta++
      pixels.push([file, delta])
    }
    const demo = page.locator('.kit-demo')
    const read = (id) =>
      page.evaluate(async (id) => {
        const context = typeof id === 'number' ? document.querySelector('.kit-demo') : document
        const { violations } = await axe.run(context, {
          preload: false,
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
        })
        return violations.flatMap((v) =>
          v.nodes.map((node) => [v.id, node.html.slice(0, 135), node.failureSummary.slice(0, 225)]),
        )
      }, id)
    // Four dark text colours are kept as measured: 4.34:1, 3.16:1 and 2.69:1 (the name of the highest effort level) on the
    // raised surface, and 3.87:1 for the removed lines in a capsule. Only these pairs may stay below 4.5:1, and nothing may once the system asks for more contrast.
    const measured = /foreground color: #(?:(?:9b9b9b|e25406|924ff7), background color: #363636|fa423e, background color: #2d2d2d),/
    const axe = async (id, theme) => {
      const all = await read(id)
      const result = all.filter(([rule, , text]) => rule !== 'color-contrast' || !measured.test(text))
      if (result.length < all.length) {
        await page.emulateMedia({ contrast: 'more' })
        result.push(...(await read(id)))
        await page.emulateMedia({ contrast: null })
      }
      if (result.length) violations.push([id, theme, result])
    }
    const display = full
      ? [
          [1280, 'light'],
          [1280, 'dark'],
          [390, 'light'],
          [390, 'dark'],
          [320, 'light'],
          [320, 'dark'],
          [800, 'dark'],
        ]
      : [
          [1280, 'light'],
          [390, 'dark'],
          [320, 'light'],
          [800, 'dark'],
        ]
    for (const [width, theme] of display) {
      await page.setViewportSize({ width, height: width > 500 ? 890 : 810 })
      await page.locator('.k-top button[title="' + (theme === 'dark' ? 'Dark' : 'Light') + '"]').click()
      await page.mouse.move(0, 0)
      await go('inventory')
      assert.equal(await page.locator('.k-index').count(), cases.length)
      if (width === 1280) await axe('inventory', theme)
      for (const c of cases) {
        await go(c.id)
        if ([123, 127].includes(c.id) && width <= 390) await demo.locator('.px-compact').waitFor()
        const a = await page.evaluate((id) => {
          const q = (s) => document.querySelector(s)
          const d = q('.kit-demo'),
            child = d?.firstElementChild
          if (!child || d.dataset.id !== String(id)) return { empty: true }
          const { width, height } = child.getBoundingClientRect()
          const overflow = ['.k-top', '.k-content', '.kit-demo'].filter(
            (s) => q(s).scrollWidth - q(s).clientWidth > 2,
          )
          const bad = [...d.querySelectorAll('svg path,svg circle')].some((n) => /NaN|Infinity/.test(n.outerHTML))
          if (overflow.length || !width || !height || bad)
            return { width, height, overflow, dx: d.scrollWidth - d.clientWidth, bad }
          return null
        }, c.id)
        trace.push([width, theme, c.id])
        if (a) issues.push([width, c.id, c.title, a])
        if (!a && (width === 1280 || (!full && width === 800))) await axe(c.id, theme)
        if (
          (full && [1280, 390].includes(width)) ||
          (!full &&
            [1280, 390].includes(width) &&
            [121, 124, 126, 127, 129, 132, 135, 139, 141, 147, 151, 152, 154, 156, 157].includes(c.id))
        )
          await snap(width + '-' + theme + '-' + c.id)
      }
      console.log('render', width, theme, 'issues', issues.length, 'axe', violations.length)
    }
    await page.setViewportSize({ width: 1280, height: 890 })
    const test = async (name, fn) => {
      try {
        await fn(page, go)
        console.log('ok', name)
        passed.push(name)
      } catch (e) {
        console.log('fail', name, e.message.slice(0, 450))
        errors.push([name, e.stack])
        await page.screenshot({ path: out + '/failure-' + name + '.png' })
        await page.keyboard.press('Escape')
      }
    }
    await test('workspace', async () => {
      for (const [id, button, kind] of [
        [141, 'Open Add menu', 'add'],
        [142, 'Choose approval mode', 'approval'],
        [143, 'Choose model', 'models'],
        [144, 'Adjust effort', 'effort'],
      ]) {
        await go(id)
        await demo.getByRole('button', { name: button, exact: true }).click()
        assert.equal(await demo.locator('.rp-popup:popover-open').getAttribute('data-kind'), kind)
        await page.keyboard.press('Escape')
      }
      await go(145)
      await demo.locator('.rp-picker').click()
      await demo.locator('.rp-range').press('End')
      await demo.locator('[aria-label="Reset effort"]').click()
      assert.equal(await demo.locator('.r-prompt').getAttribute('data-effort'), 'Balanced')
      await page.keyboard.press('Escape')
      await go(127)
      const focus = demo.locator('select[aria-label="Focus panel"]')
      await focus.selectOption('0')
      assert.equal(await demo.locator('.px-pane:visible').count(), 1)
      await focus.selectOption('all')
      assert.equal(await demo.locator('.px-pane:visible').count(), 6)
      await go(146)
      await demo.getByRole('button', { name: 'Send', exact: true }).click()
      assert.match(await demo.innerText(), /Local draft · Review/)
      await go(152)
      await demo.locator('.wb-changed').waitFor()
      assert(
        await demo
          .locator('.wb-changed')
          .evaluate(
            (el) => el.getBoundingClientRect().top < el.closest('.wb-code').getBoundingClientRect().bottom,
          ),
      )
      await go(147)
      const reply = demo.locator('.gx-reply input')
      await reply.fill('Both themes')
      await reply.press('Enter')
      assert.match(await demo.innerText(), /Both themes/)
      await go(148)
      await demo.getByRole('button', { name: 'Summary', exact: true }).click()
      await demo.getByText('Project files').click()
      await page.locator('[data-id="151"] .wb').waitFor()
      await demo.getByTitle('Expand panel').click()
      await demo.locator('.gx-expanded').waitFor()
      await demo.getByTitle('Close panel').click()
      await demo.getByText('Reopen panel').click()
      await demo.locator('.wb').waitFor()
      await go(153)
      const field = demo.locator('.wb-terminal input')
      await field.fill('help')
      await field.press('Enter')
      assert.match(await demo.innerText(), /clear/)
      await go(157)
      await demo.getByText('Stop').click()
      await demo.getByText('Retry').click()
    })
    for (const suite of ['input-qa', 'surface-qa', 'more', 'panels', 'controls']) {
      await test(suite, require('./' + suite + '.cjs'))
    }

    await test('blocks', async () => {
      await go(72)
      const edit = demo.locator('input').first()
      await edit.fill('Studio')
      await edit.press('Enter')
      assert.match(await demo.innerText(), /Studio/)
      await edit.fill('Discard')
      await edit.press('Escape')
      assert.equal(await edit.inputValue(), 'Studio')
      await go(79)
      const task = demo.locator('input[type=text]')
      await task.fill('Check spacing')
      await task.press('Enter')
      assert.match(await demo.innerText(), /1 of 4/)
      await demo.locator('input[type=checkbox]').last().check()
      assert.match(await demo.innerText(), /2 of 4/)
      await go(74)
      await demo.getByText('Mark all read').click()
      assert.match(await demo.innerText(), /0 unread/)
      await go(75)
      await demo.getByText('Grid').click()
      await demo.getByText('Dark').click()
      assert.match(await demo.innerText(), /Your choices/)
      await go(55)
      await demo.getByText('Code', { exact: true }).click()
      assert.equal(await demo.locator('output').innerText(), 'Code')
      await go(27)
      await demo.locator('button').last().click()
      assert.equal(await demo.locator('input').inputValue(), '3')
    })
    await test('charts', async () => {
      for (const c of cases.filter((c) => c.section === 'charts')) {
        await go(c.id)
        const cursor = demo.locator('.rc-cursor')
        if (await cursor.count()) {
          const old = await cursor.inputValue()
          await cursor.press(old === '0' ? 'ArrowRight' : 'ArrowLeft')
          assert.notEqual(await cursor.inputValue(), old)
        }
        const select = demo.locator('select')
        if ((await select.count()) && (await select.locator('option').count()) > 1) {
          const prev = await select.inputValue()
          await select.selectOption({ index: await select.evaluate((el) => (el.selectedIndex === 0 ? 1 : 0)) })
          assert.notEqual(await select.inputValue(), prev)
        }
        await demo.locator('summary').first().click()
        assert(await demo.locator('table').first().isVisible())
      }
    })
    await test('navigation', async () => {
      await go('inventory')
      assert.equal(await page.locator('.k-index').count(), cases.length)
      await snap('inventory')
      const lookup = page.locator('.k-find input')
      await lookup.fill('Spotlight')
      await lookup.press('Enter')
      await page.locator('.kit-demo[data-id="25"]').waitFor()
      await lookup.fill('')
      await go('inventory')
      await page.locator('.k-filter select').selectOption('new')
      assert.equal(await page.locator('.k-index').count(), 8)
      await page.locator('.k-filter select').selectOption('since24')
      assert.equal(await page.locator('.k-index').count(), 19)
      await page.locator('.k-filter select').selectOption('since23')
      assert.equal(await page.locator('.k-index').count(), 97)
      await page.keyboard.press('Meta+k')
      const search = page.locator('.k-find input')
      await search.fill('month')
      await search.press('Enter')
      await page.locator('.kit-demo[data-id="28"]').waitFor()
      await page.locator('.k-foot button').click()
      await go('changes')
      await snap('changes')
      await page.setViewportSize({ width: 390, height: 810 })
      await page.locator('button[title="Toggle sidebar"]').click()
      await snap('drawer')
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.k-side').isVisible(), false)
    })
    console.log(
      'Results',
      trace.length,
      issues.length,
      errors.length,
      violations.length,
      pixels.length,
      pixels.filter((p) => p[1]).length,
    )
    if (issues.length || errors.length || violations.length || pixels.some((p) => p[1])) process.exitCode = 1
  } finally {
    fs.writeFileSync(
      out + '/results.json',
      JSON.stringify({ issues, trace, errors, violations, pixels, passed }, null, 2),
    )
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
