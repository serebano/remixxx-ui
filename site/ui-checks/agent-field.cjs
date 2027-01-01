// Coordinator: node site/ui-checks/agent-field.cjs with playwright-core on NODE_PATH.
// Set ENGINE=webkit for WebKit, SCREENSHOT_DIR for visual comparison with the approved field.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium, webkit } = require('playwright-core')
const base = 'https://field.invalid/'
const dir = path.resolve(__dirname, '../ui')
const out = process.env.SCREENSHOT_DIR

async function run() {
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
    await page.goto(base + 'examples.html#185')
    const field = page.locator('.ui-agent-field')
    await field.waitFor()
    const button = name => field.locator('[data-fact="' + name + '"]')
    const key = name => page.keyboard.press(name)
    const menu = page.locator('.ui-agent-menu:not([data-closing]) [role=menu]')
    const panel = page.locator('.ui-agent-panel')
    await button('source').click()
    await menu.waitFor()
    assert.equal(await menu.locator('.ui-menu-caption').count(), 4)
    assert.equal(await page.evaluate(() => document.documentElement.dataset.uiInput), 'pointer')
    assert.equal(await menu.evaluate(el => [...el.querySelectorAll('[role^=menuitem]')].some(row =>
      row.matches(':focus-visible') && getComputedStyle(row).outlineStyle !== 'none' && getComputedStyle(row).outlineColor !== 'rgba(0, 0, 0, 0)')), false)
    await key('End')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.uiInput), 'keys')
    await key('ArrowRight')
    await key('Enter')
    await panel.waitFor()
    await panel.getByRole('radio', { name: 'High', exact: true }).click()
    await panel.getByText('Use Studio Code', { exact: true }).click()
    await button('source').getByText('Studio Code', { exact: false }).first().waitFor()
    assert.equal(await button('effort').innerText(), 'High')
    await button('source').click()
    await menu.getByText('Qwen4 27B', { exact: false }).first().click()
    await button('add').click()
    await menu.getByText('Add a picture…').click()
    await field.getByText(/not read by Qwen4/).waitFor()
    await field.locator('textarea').focus()
    await key('Backspace')
    await key('Delete')
    assert.equal(await field.locator('.ui-agent-chip').count(), 0)

    // Supply the contract names in the test host, independent of the public example's identities.
    await page.evaluate(async () => {
      const { agentComposer } = await import('./lib/agent-field.js')
      const { sampleSources } = await import('./agent-field-example.js')
      const sources = sampleSources()
      Object.assign(sources[1], { id: 'codex', name: 'Codex', provider: 'OpenAI' })
      Object.assign(sources[2], { id: 'claude', name: 'Claude Code', provider: 'Anthropic' })
      document.querySelector('.ui-agent-field').dispose()
      document.querySelector('[data-component=PageTabs]').dispose()
      const host = document.createElement('main')
      host.style.cssText = 'margin: 400px auto 0; padding: 8px 16px; background:var(--rx-bg)'
      const el = agentComposer({ sources, chosen: 'codex', value: '', onInput() {}, onSend() {}, onChange() {}, onAdd() {}, onAction() {} })
      document.body.replaceChildren(host)
      host.append(el)
      window.fixture = { sources, host, el }
    })
    if (out) fs.mkdirSync(out, { recursive: true })
    let count = 0
    for (const theme of ['light', 'dark']) {
      for (const zoom of [.8, 1, 1.25, 1.5]) {
        const result = await page.evaluate(async ({ theme, zoom }) => {
          const { el, host, sources } = window.fixture
          document.documentElement.dataset.theme = theme
          host.style.zoom = zoom
          await document.fonts.ready
          const failures = []
          let n = 0
          const box = node => node.getBoundingClientRect()
          const near = (a, b) => Math.abs(a - b) < 1.1
          const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          for (const width of [320, 370, 480, 640, 1120]) {
            host.style.width = width + 'px'
            await frame()
            for (const s of sources) for (const state of ['ready', 'near', 'almost', 'limit', 'signed_out', 'missing', 'too_old', 'off', 'offline', 'unknown']) {
              const chosen = s.id, current = chosen === 'auto' ? sources[1] : s
              const value = { near: 82, almost: 96, limit: 100 }[state]
              const data = { ...current, state: value && value < 100 ? 'ready' : state }
              if (value && current.limits) data.limits = current.limits.map(l => ({ ...l, used_percent: value }))
              else if (value) data.context = { used: value, size: 100 }
              el.update({ chosen, sources: sources.map(item => item === current ? data : item),
                auto: chosen === 'auto' ? { source: 'codex', model: 'astra', effort: 'medium', mode: 'would' } : null })
              await Promise.resolve()
              const check = (ok, why) => { if (!ok) failures.push([width, chosen, state, why]) }
              const line = el.querySelector('.ui-agent-facts'), form = box(el.querySelector('form'))
              const scale = box(host).width / width
              for (const row of [line, el.querySelector('.r-tools')]) {
                const rect = box(row)
                let right = rect.left - 5 * scale
                check(near(rect.height, 28 * scale), 'row height')
                for (const control of row.querySelectorAll('button:not([hidden])')) {
                  const r = box(control)
                  check(near(r.height, rect.height) && near(r.top, rect.top), 'control alignment')
                  check(r.left >= right + 4 * scale - 1 && r.right <= rect.right + 1, 'spacing')
                  right = r.right
                  check(control.scrollWidth <= control.clientWidth + 1, 'clipped control')
                  for (const icon of control.querySelectorAll('svg')) {
                    const b = box(icon)
                    check(near(b.width, 16 * scale) && near(b.height, b.width) && near(b.top + b.height / 2, r.top + r.height / 2), 'icon')
                  }
                }
              }
              if (state === 'ready' || value) {
                const model = line.querySelector('b'), ring = line.querySelector('[data-fact=usage]')
                check(!!model && near(box(model).left, form.left) && model.scrollWidth <= model.clientWidth + 1, 'model')
                check(!!ring && near(box(ring.querySelector('svg')).right, form.right), 'ring')
                if (value) check(ring.innerText.includes({ near: 'near limit', almost: 'almost used', limit: 'limit reached' }[state]), 'warning')
                const order = [...line.querySelectorAll('[data-leave]')].sort((a, b) => +a.dataset.leave - +b.dataset.leave)
                check(order.every((x, i) => !x.hidden || order.slice(0, i).every(y => y.hidden)), 'leave order')
              }
              n++
            }
          }
          el.update({ chosen: 'codex', sources, auto: null })
          await frame()
          return { n, failures }
        }, { theme, zoom })
        assert.deepEqual(result.failures, [], theme + ' ' + zoom + ' ' + JSON.stringify(result.failures.slice(0, 6)))
        count += result.n
        if (out) await page.locator('main').screenshot({ path: path.join(out, theme + '-' + zoom + '.png') })
      }
    }
    await page.evaluate(() => { window.fixture.host.style.zoom = 1 })
    for (const name of ['source', 'model', 'effort', 'context', 'permissions', 'abilities', 'plan', 'usage']) {
      const anchor = button(name)
      await anchor.focus()
      await key('Enter')
      const opened = await anchor.getAttribute('aria-haspopup') === 'menu' ? menu : panel
      await opened.waitFor()
      if (name === 'usage') assert.equal(await opened.getByRole('meter').count(), 2)
      await key('Escape')
      await page.waitForFunction(n => document.activeElement.dataset.fact === n, name)
    }
    await field.locator('textarea').focus()
    await key('Tab')
    assert.ok(await button('add').evaluate(el => el === document.activeElement && el.matches(':focus-visible') &&
      getComputedStyle(el).outlineStyle !== 'none'))
    await page.evaluate(() => { window.fixture.host.style.width = '320px' })
    await button('usage').click()
    await panel.waitFor()
    await panel.getByText('Abilities', { exact: true }).click()
    await page.getByRole('dialog', { name: 'Abilities' }).waitFor()
    await key('Escape')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.fact), 'usage')
    await page.mouse.move(0, 0)
    await field.locator('textarea').focus()
    await button('usage').hover()
    await page.getByRole('tooltip').waitFor()
    await page.mouse.move(0, 0)
    await page.getByRole('tooltip').waitFor({ state: 'hidden' })
    await page.waitForTimeout(500)
    assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length), 0)
    assert.deepEqual(errors, [])
    console.log(count + ' field layouts, gallery actions and keyboard checks passed')
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
