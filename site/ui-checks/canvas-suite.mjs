// Playwright evaluates the callbacks inside the page. The stand supplies the same frame globals.
export async function canvasSuite(page, assert, url, part, errors, shot) {
  let document, innerWidth, getComputedStyle, Event, WheelEvent
  let count = 0
  const frames = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))

  async function open(hash, width = 1100, height = 820, scale = 1) {
    // Equivalent CSS viewport for browser zoom. Keep the device scale out of geometry comparisons.
    await page.setViewportSize({ width: Math.round(width / scale), height: Math.round(height / scale) })
    await page.goto(url + 'ui/cluster-canvas.html#' + hash)
    if (page.realm) {
      Event = page.realm.Event
      WheelEvent = page.realm.WheelEvent
      document = page.realm.document
      innerWidth = page.realm.innerWidth
      getComputedStyle = page.realm.getComputedStyle.bind(page.realm)
    }
    await page.locator('.hc-stage[data-visible]').waitFor()
    await frames()
    if (['all', 'two'].includes(hash.split('&')[0])) {
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('.hc-node[data-role=leader]')].map(node => {
        const style = getComputedStyle(node), badge = node.querySelector('.hc-role')
        return [badge.textContent, style.borderTopWidth, style.borderTopColor === getComputedStyle(badge).color,
          badge.clientWidth >= badge.scrollWidth]
      })), [['Leads', '2px', true, true]])
      assert.equal(await page.locator('[data-part="site:harbour"] b').textContent(), '4')
    }
  }

  async function measure(hash, width, height, scale = 1) {
    await open(hash, width, height, scale)
    const result = await page.evaluate(() => {
      const stage = document.querySelector('.hc-stage'), rect = el => el.getBoundingClientRect()
      const area = rect(stage), list = stage.hasAttribute('data-list')
      const picks = [...stage.querySelectorAll('.hc-pick')]
      const errors = []
      const check = (ok, reason) => { if (!ok) errors.push(reason) }
      check(document.documentElement.scrollWidth <= innerWidth, 'horizontal page overflow')
      check(list === (stage.clientWidth < 600), 'wrong initial mode')
      for (const el of stage.querySelectorAll('.hc-tools, .hc-chips, .hc-plan, [role=dialog]')) {
        const r = rect(el)
        check(r.left >= area.left && r.right <= area.right + 1 && r.bottom <= area.bottom + 1 && r.top >= area.top, el.className + ' outside')
        check(el.scrollWidth <= el.clientWidth + 1, el.className + ' horizontal overflow')
      }
      const overlay = stage.querySelector('[role=dialog]')
      if (list) {
        const world = stage.querySelector('.hc-world')
        check(world.scrollWidth <= world.clientWidth + 1, 'list overflow')
        check(!stage.querySelector('[data-edge]'), 'list has paths')
        check(!overlay || rect(world).bottom <= rect(overlay).top, 'sheet covers list')
      } else {
        const visible = el => getComputedStyle(el).visibility === 'visible'
        const surface = [...stage.querySelectorAll('[data-box], .hc-site, [data-word]')].filter(visible)
        const floating = [...stage.querySelectorAll('.hc-top, .hc-foot, [role=dialog]')].filter(el => el.offsetHeight)
        for (const el of surface) {
          const r = rect(el)
          check(r.left >= area.left - 1 && r.right <= area.right + 1 && r.top >= area.top - 1 && r.bottom <= area.bottom + 1, el.className + ' clipped')
          for (const f of floating) {
            const b = rect(f)
            check(r.right <= b.left + 1 || r.left >= b.right - 1 || r.bottom <= b.top + 1 || r.top >= b.bottom - 1, el.className + ' under ' + f.className)
          }
        }
        for (const pick of picks) {
          const node = pick.parentElement, k = rect(node).width / node.offsetWidth
          check(node.offsetWidth === 236 && pick.offsetHeight === 52, 'card or header size')
          for (const el of node.querySelectorAll('.hc-pick > svg, .hc-dot, .hc-services, .hc-summaryrow')) {
            const inset = (rect(el).left - rect(node).left) / k
            check(Math.abs(inset - 13) < .6, el.className + ' inset ' + inset)
          }
        }
        for (const tip of stage.querySelectorAll('.hc-head')) check(tip.getTotalLength() > 0, 'missing arrowhead')
      }
      check(!stage.getAnimations({ subtree: true }).some(a => a.playState === 'running'), 'motion at rest or reduced motion')
      return { errors, list, cards: picks.length, zoom: stage.querySelector('output')?.textContent }
    })
    const id = [hash, width, scale].join('-')
    console.log(id, result)
    errors.push(...result.errors.map(e => id + ' ' + e))
    if (shot) await shot(id.replace(/[^a-z0-9.-]/gi, '_') + '.png')
    count++
  }

  async function inputs() {
    await open('two&light', 1440, 900)
    await checkFullScreen(page, assert, false)
    await open('two&dark', 360, 900)
    await checkFullScreen(page, assert, true)
    await open('all')
    const node = page.locator('[data-part="studio"]')
    await node.focus()
    await page.keyboard.press('ArrowDown')
    assert.ok(await page.evaluate(() => document.activeElement.dataset.part && document.activeElement.dataset.part !== 'studio'))
    const opener = await page.evaluate(() => document.activeElement.dataset.part)
    await page.keyboard.press('Enter')
    await page.locator('[role=dialog]').waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.part), opener)
    const box = page.locator('[data-box="studio"]'), x = async () => (await box.boundingBox()).x
    await node.focus()
    const start = await x()
    await page.keyboard.press('Alt+ArrowRight')
    assert.ok(await x() > start)
    const pos = await node.boundingBox()
    await page.mouse.move(pos.x + 20, pos.y + 20)
    await page.mouse.down()
    await page.mouse.move(pos.x + 60, pos.y + 20, { steps: 4 })
    await page.mouse.up()
    assert.ok(await x() > start + 40)
    assert.equal(await page.locator('[role=dialog]').count(), 0)
    await page.locator('[data-tool="arrange"]').click()
    assert.ok(Math.abs(await x() - start) < 1)
    await page.mouse.move(100, 200)
    await page.mouse.down()
    await page.mouse.move(150, 230, { steps: 3 })
    await page.mouse.up()
    assert.ok(Math.abs(await x() - start - 50) < 1)
    await page.locator('[data-tool="in"]').click()
    assert.equal(await page.locator('.hc-zoom').textContent(), '120%')
    await page.locator('[data-tool="fit"]').click()
    await page.locator('[data-part="pocket"]').click()
    await page.locator('[data-action="remove"]').click()
    assert.match(await page.locator('.hc-said').textContent(), /pocket/)
    await page.keyboard.press('Escape')
    await page.locator('[data-part="travel"]').click()
    await page.locator('[data-action="change"]').click()
    await page.locator('.hc-plan [data-action="sign"]').click()
    await page.locator('.hc-plan [data-action="apply"]').click()
    await page.locator('.hc-plan').waitFor({ state: 'detached' })
    assert.equal(await page.locator('[data-box="travel"]').count(), 0)
    assert.equal(await page.locator('[data-box="attic"]').count(), 1)
    await open('all&dark', 320, 820)
    await page.locator('[data-part="desk"]').click()
    await page.locator('[data-action="details"]').click()
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(() => document.activeElement.dataset.part), 'desk')
    await page.locator('.hc-switch').click()
    await page.locator('.hc-zoom').waitFor()
  }

  async function motion() {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await open('all')
    const moving = () => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length)
    assert.equal(await moving(), 0)
    await page.locator('[data-action="check"]').click()
    assert.equal(await moving(), 0)
    await page.locator('[data-part="queue"]').click()
    assert.ok(await moving() > 0)
    await page.waitForFunction(() => document.getAnimations().every(a => a.playState !== 'running'))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open('routes')
    assert.equal(await moving(), 0)
    const reads = await page.evaluate(async () => {
      const stage = document.querySelector('.hc-stage')
      let reads = 0
      const original = stage.getBoundingClientRect.bind(stage)
      stage.getBoundingClientRect = () => { reads++; return original() }
      for (const name of ['clientWidth', 'clientHeight']) Object.defineProperty(stage, name, { get() { reads++; return 0 } })
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
      stage.update({ message: 'Hidden', selected: 'desk' })
      stage.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))
      await Promise.resolve()
      return reads
    })
    assert.equal(reads, 0)
  }

  async function run() {
    if (part === 'inputs') return inputs()
    if (part === 'motion') return motion()
    for (const theme of ['light', 'dark']) {
      if (part === 'panels') {
        for (const hash of ['two&sel=travel', 'all&sel=pocket', 'all&sel=jobs:desk', 'all&panel=queue', 'catching&panel=status',
          'single&sel=slot', 'stranger&panel=help', 'plan&sel=attic', 'long&sel=desk']) await measure(hash + '&' + theme, 1100, 820)
      } else if (part === 'narrow') {
        for (const [hash, width, scale] of [['two', 320, 1], ['all&sel=desk', 640, 1], ['plan', 320, 1],
          ['long&sel=desk', 480, 1.5], ['stranger&panel=help', 640, 1.5], ['signed', 320, .8]]) {
          await measure(hash + '&' + theme, width, 900, scale)
        }
      } else {
        for (const key of ['two', 'lost', 'single', 'plan', 'stranger', 'unproven', 'helper', 'silent', 'absent', 'conflict']) {
          await measure(key + '&' + theme, 1100, 820)
        }
        await measure('five&' + theme, 1800, 1000, .8)
        await measure('all&' + theme, 1800, 1000, 1.5)
      }
    }
  }
  await run()
  assert.deepEqual(errors, [])
  return count
}

// Exercise both galleries with a real clipping ancestor. Checking the rectangle
// alone misses clipping and a sibling painted on top of the stage.
export async function checkFullScreen(page, assert, list) {
  const document = page.realm?.document
  const issues = await page.evaluate(async list => {
    const win = document.defaultView, stage = document.querySelector('.hc-stage')
    const host = stage.parentElement, errors = []
    const check = (ok, what) => { if (!ok) errors.push(what) }
    const frames = () => new Promise(done => win.requestAnimationFrame(() => win.requestAnimationFrame(() => done())))
    const find = selector => stage.querySelector(selector)
    const rect = el => el.getBoundingClientRect()
    const hit = (x, y) => document.elementFromPoint(x, y)
    const onTop = el => {
      const r = rect(el)
      return el.contains(hit(r.left + r.width / 2, r.top + r.height / 2))
    }
    const escape = () => document.activeElement.dispatchEvent(new win.KeyboardEvent('keydown',
      { key: 'Escape', bubbles: true, cancelable: true }))
    // The canvas has the ground of the page, not a ground of its own.
    const ground = () => {
      const probe = host.appendChild(document.createElement('i'))
      probe.style.background = 'var(--rx-bg)'
      const page = win.getComputedStyle(probe).backgroundColor
      probe.remove()
      return win.getComputedStyle(stage).backgroundColor === page && page === win.getComputedStyle(document.body).backgroundColor
    }
    check(ground(), 'ground of the page')
    Object.assign(host.style, { width: '84%', height: '80%', transform: 'translate(5px, 7px)', contain: 'paint' })
    host.style.setProperty('--ui-window-controls', '113px')
    const chrome = document.createElement('button')
    Object.assign(chrome.style, { position: 'fixed', bottom: '0', left: '0', width: '100%', height: '32px', zIndex: '2147483647' })
    document.body.append(chrome)
    await frames()
    const css = win.getComputedStyle(host)
    check(css.containerType === 'inline-size' && css.overflow === 'hidden', 'missing clip fixture')
    const before = rect(stage), world = find('.hc-world'), button = find('[data-tool=full-screen]')
    const trigger = find('[data-part=preset], [data-part=status]')
    if (!list) find('[data-tool=out]').click()
    const transform = world.style.transform
    trigger.focus()
    button.click()
    await frames()
    const r = rect(stage)
    check(stage.matches(':popover-open') && host === stage.parentElement, 'original stage in top layer')
    check(ground(), 'ground of the page in full screen')
    check(r.left === 0 && r.top === 0 && r.width === win.innerWidth && r.height === win.innerHeight, 'viewport')
    for (const x of [2, r.right - 2]) for (const y of [2, r.bottom - 2]) check(stage.contains(hit(x, y)), 'clipped corner')
    check(stage.hasAttribute('data-list') === list && find('.hc-world') === world, 'same view')
    check(document.activeElement === trigger, 'entry focus')
    chrome.focus()
    check(document.activeElement === trigger && chrome.inert && document.querySelector('.sample-bar').inert, 'background focus')
    check(rect(find('.hc-top > :first-child')).left >= 113, 'window controls')
    check(hit(7, 5)?.hasAttribute('data-tauri-drag-region'), 'drag strip')
    check(onTop(button) && onTop(trigger), 'controls blocked')
    check(!stage.getAnimations({ subtree: true }).length, 'reduced motion')
    if (!list) {
      const fitted = world.style.transform
      check(fitted !== transform, 'entry fit')
      find('[data-tool=fit]').click()
      check(world.style.transform === fitted, 'same as Fit')
      find('[data-tool=in]').click()
    }
    trigger.click()
    await frames()
    const panel = find('dialog[open], [role=dialog]')
    check(panel && onTop(panel), 'menu or panel hidden')
    escape()
    await frames()
    check(!panel.isConnected && stage.matches(':popover-open'), 'first Escape')
    escape()
    await frames()
    check(!stage.hasAttribute('popover') && !chrome.inert && onTop(chrome), 'background restored')
    check(document.activeElement === trigger && world.style.transform === transform, 'focus and view restored')
    const after = rect(stage)
    check(['top', 'left', 'width', 'height'].every(k => before[k] === after[k]), 'host position restored')
    return errors
  }, list)
  assert.deepEqual(issues, [], JSON.stringify(issues))
}
