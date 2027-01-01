// The Node driver and the windowless stand run this same sequence.
export async function fieldSuite(page, assert, base, errors, shot) {
  await page.goto(base + 'examples.html#185')
  // Playwright serializes callbacks into the page. The stand uses its same-origin frame directly.
  const window = page.realm || globalThis
  const { document } = window
  const getComputedStyle = window.getComputedStyle?.bind(window)
  const field = page.locator('.ui-agent-field')
  await field.waitFor()
  const button = name => field.locator('[data-fact="' + name + '"]')
  const key = name => page.keyboard.press(name)
  const menu = page.locator('.ui-agent-menu:not([data-closing]) [role=menu]')
  const panel = page.locator('.ui-agent-panel')
  await button('context').click()
  await menu.waitFor()
  await menu.getByText('500k', { exact: false }).first().click()
  await page.waitForFunction(() => document.querySelector('[data-fact=context]').dataset.summary.includes('500k'))
  assert.ok((await button('context').getAttribute('aria-label')).includes('31,400 of 258,400'))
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
  await panel.getByText('Use Claude Code', { exact: true }).click()
  await button('source').getByText('Claude Code', { exact: false }).first().waitFor()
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
    const { agentComposer } = window.fieldModules || await import('./lib/agent-field.js')
    const { sampleSources } = window.fieldModules || await import('./agent-field-example.js')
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
          for (const s of sources) for (const state of ['ready', 'fixed', 'noUsed', 'noSize', 'full', 'near', 'almost', 'limit', 'signed_out', 'missing', 'too_old', 'off', 'offline', 'unknown']) {
            const chosen = s.id, current = chosen === 'auto' ? sources[1] : s
            const value = { near: 82, almost: 96, limit: 100 }[state]
            const data = { ...current, state: value && value < 100 ? 'ready' : state }
            if (['fixed', 'noUsed', 'noSize', 'full'].includes(state)) data.state = 'ready'
            if (state === 'fixed') data.contexts = null
            if (state === 'noUsed') data.context = { ...current.context, used: null }
            if (state === 'noSize') data.context = { ...current.context, size: null }
            if (state === 'full') data.context = { used: 248000, size: 258400 }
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
              for (const control of row.querySelectorAll('button:not([hidden]), [data-fact=context][role=img]')) {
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
            if (data.state === 'ready' || value) {
              const model = line.querySelector('b'), ring = line.querySelector('[data-fact=usage]')
              const context = line.querySelector('[data-fact=context]'), bar = context.querySelector('.ui-agent-bar')
              const selectable = !!data.contexts, missing = state === 'noSize' || state === 'noUsed'
              check(context.matches(selectable ? 'button[aria-haspopup=menu]' : 'span[role=img][tabindex="0"]'), 'context trigger')
              check(context.querySelectorAll('svg').length === Number(selectable), 'choice arrow')
              check(!!context.dataset.summary && context.getAttribute('aria-label') === context.dataset.summary, 'tooltip')
              if (missing) check(!bar && context.dataset.summary.includes('not reported'), 'unknown reading')
              else {
                check(bar && near(box(bar).width, 40 * scale) && near(box(bar).height, 4 * scale), 'context bar')
                const pct = Math.round(data.context.used / data.context.size * 100)
                check(near(box(bar.firstElementChild).width, 40 * scale * pct / 100), 'fill')
                check(context.dataset.summary.includes(pct + ' %'), 'percentage')
                if (state === 'full') check(context.dataset.level === 'almost used', 'context warning')
              }
              const maker = el.querySelector('[data-maker]')
              if (maker) for (const prop of ['color', 'fontWeight'])
                check(getComputedStyle(maker)[prop] === getComputedStyle(maker.parentElement)[prop], 'maker ' + prop)
              check(!!model && near(box(model).left, form.left) && model.scrollWidth <= model.clientWidth + 1, 'model')
              const local = ['mac', 'hub'].includes(data.id)
              if (local) check(!ring, 'local context only')
              else check(!!ring && near(box(ring.querySelector('svg')).right, form.right), 'ring')
              if (value) {
                const warning = { near: 'near limit', almost: 'almost used', limit: 'limit reached' }[state]
                check((local ? context : ring).dataset.level === warning, 'warning')
                if (!local) check(ring.getAttribute('aria-label').includes(warning) &&
                  (ring.innerText.includes(warning) || ring.querySelector('[data-leave="8"][hidden]')), 'warning words')
              }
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
      if (shot) await shot(page.locator('main'), theme + '-' + zoom + '.png')
    }
  }
  await page.evaluate(() => { window.fixture.host.style.zoom = 1 })
  for (const name of ['source', 'model', 'effort', 'context', 'permissions', 'abilities', 'plan', 'usage']) {
    const anchor = button(name)
    await anchor.focus()
    await key('Enter')
    const opened = await anchor.getAttribute('aria-haspopup') === 'menu' ? menu : panel
    await opened.waitFor()
    if (name === 'context') {
      assert.equal(await opened.getByRole('menuitemradio').count(), 3)
      assert.equal(await opened.locator('[aria-checked=true]').count(), 1)
      assert.equal(await opened.locator('.ui-agent-bar').count(), 1)
      assert.ok(await opened.evaluate(el => ['31,400 of 258,400 tokens', 'Default', 'Maximum', 'From the next conversation']
        .every(text => el.textContent.includes(text))))
    }
    if (name === 'usage') assert.equal(await opened.getByRole('meter').count(), 2)
    await key('Escape')
    await page.waitForFunction(n => document.activeElement.dataset.fact === n, name)
  }
  await field.locator('textarea').focus()
  await key('Tab')
  assert.ok(await button('add').evaluate(el => el === document.activeElement && el.matches(':focus-visible') &&
    getComputedStyle(el).outlineStyle !== 'none'))
  await key('Tab')
  await key('Tab')
  const send = field.getByRole('button', { name: 'Send' })
  assert.ok(await send.evaluate(el => el === document.activeElement && el.getAttribute('aria-disabled') === 'true' &&
    !!el.getAttribute('aria-description') && getComputedStyle(el).cursor === 'default' &&
    getComputedStyle(el).pointerEvents !== 'none'))
  await page.getByRole('tooltip').waitFor()
  assert.equal(await page.getByRole('tooltip').textContent(), await send.getAttribute('aria-description'))
  await key('Enter')
  await key('Space')
  assert.ok(await send.evaluate(el => el === document.activeElement))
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
  return count
}
