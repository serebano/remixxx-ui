// Shared by Playwright and the system WebKit stand.
import { checkFullScreen } from './canvas-suite.mjs'

export const pictures = ['start', 'hard', 'fallback', 'two', 'connect', 'preview', 'narrow', 'light',
  'chat', 'saveAs', 'garden', 'harbour', 'mid', 'none', 'blocked']

export async function routingSuite(page, assert, url, errors, shot) {
  let count = 0, document, getComputedStyle
  async function open(key, theme, width, height, zoom = 1, motion = 'reduce') {
    await page.setViewportSize({ width: Math.round(width / zoom), height: Math.round(height / zoom) })
    await page.emulateMedia({ reducedMotion: motion })
    await page.goto(url + 'ui/routing-canvas.html?agent=Codex#' + key + '&' + theme)
    if (page.realm) {
      document = page.realm.document
      getComputedStyle = page.realm.getComputedStyle.bind(page.realm)
    }
    await page.locator('[data-routing][data-visible]').waitFor()
    await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  }
  async function measure(key, theme, width, height, zoom) {
    await open(key, theme, width, height, zoom)
    const issues = await page.evaluate(key => {
      const stage = document.querySelector('[data-routing]'), world = stage.querySelector('.hc-world')
      const list = stage.hasAttribute('data-list'), bounds = el => el.getBoundingClientRect()
      const area = bounds(stage), errors = []
      const check = (value, why) => { if (!value) errors.push(why) }
      check(document.documentElement.scrollWidth <= document.documentElement.clientWidth, 'page overflow')
      check(list === (stage.clientWidth < 760), 'mode')
      check(stage.querySelectorAll('[data-box]').length === 9, 'cards')
      check(!stage.getAnimations({ subtree: true }).length, 'reduced motion')
      for (const b of stage.querySelectorAll('button, input, select')) check(b.getAttribute('aria-label'), b.outerHTML)
      const floating = [...stage.querySelectorAll('.hc-top,.hc-foot,[role=dialog]')].filter(el => el.offsetHeight)
      const inside = r => r.left >= area.left - 1 && r.right <= area.right + 1 && r.top >= area.top - 1 && r.bottom <= area.bottom + 1
      for (const el of floating) {
        check(inside(bounds(el)), el.className + ' outside')
        check(el.scrollWidth <= el.clientWidth + 1, el.className + ' overflow')
      }
      if (list) {
        check(!world.querySelector('[data-edge]'), 'list has wires')
        check(world.scrollWidth <= world.clientWidth + 1, 'list overflow')
        check(bounds(world.querySelector('.dock')).bottom < bounds(world.querySelector('[data-box]')).top, 'dock order')
      } else {
        for (const el of world.querySelectorAll('[data-box],[data-word]')) {
          const r = bounds(el)
          check(inside(r), el.className + ' clipped')
          for (const bar of floating) {
            const b = bounds(bar)
            check(r.bottom <= b.top + 1 || r.top >= b.bottom - 1 || r.right <= b.left + 1 || r.left >= b.right - 1, 'overlap ' + el.className)
          }
        }
        for (const path of world.querySelectorAll('.hc-link, .hc-head')) check(path.getTotalLength() > 0, 'empty path')
        check(world.querySelectorAll('[data-edge]').length >= 4, 'missing wires')
      }
      // Anchored popovers intentionally cover the graph. Check their own
      // bounds and clearance from the trigger, in addition to the dock checks.
      const pop = stage.querySelector('dialog[open]')
      if (pop) {
        check(inside(bounds(pop)), 'popover outside')
        check(bounds(pop).top >= bounds(stage.querySelector('.hc-top')).bottom - 1 &&
          bounds(pop).bottom <= bounds(stage.querySelector('.hc-foot')).top + 1, 'popover covers controls')
        check(pop.scrollWidth <= pop.clientWidth + 1, 'popover overflow')
      }
      const zoom = stage.querySelector('.hc-zoom')?.textContent
      const plan = id => {
        const path = world.querySelector('[data-edge="' + id + '"] .hc-link')
        if (!path) return check(false, 'missing ' + id)
        const style = getComputedStyle(path)
        check(style.strokeDasharray.split(/[,\s]+/).map(parseFloat).join(',') === '7,6', 'dashes ' + id + ' ' + style.strokeDasharray)
        check(style.stroke === getComputedStyle(world.querySelector('.add')).color && style.opacity === '1', 'inactive ' + id)
      }
      if (key === 'connect') {
        const row = bounds(world.querySelector('[data-row=claude][data-target]'))
        const prompt = bounds(pop)
        check(pop.getAttribute('aria-label') === 'Allow Claude Code in Auto?', 'permission title')
        check(Math.abs(row.left - prompt.right - 8) <= 1 && Math.abs(row.top - prompt.top - 8) <= 1, 'permission anchor')
        check(zoom === '88%', 'permission zoom ' + zoom)
        plan('pending')
        const wire = world.querySelector('[data-edge=pending]')
        check(+getComputedStyle(wire).zIndex > 0, 'pending line behind cards')
      }
      if (key === 'preview') {
        for (const id of ['in/web', 'out/claude', 'in/hard-code', 'out/atlas']) plan(id)
        for (const row of ['web', 'hard-code', 'fallback/claude', 'fallback/qwen4', 'fallback/studio']) {
          const el = world.querySelector('[data-row="' + row + '"][data-plan]')
          check(el && getComputedStyle(el).boxShadow !== 'none', 'preview row ' + row)
        }
        for (const id of ['atlas', 'claude']) {
          const aside = world.querySelector('[data-row="' + id + '"] .as')
          check(aside.textContent === 'Not allowed yet' && aside.scrollWidth <= aside.clientWidth + 1, 'permission ' + id)
        }
        const detail = stage.querySelector('.hc-panel').textContent
        check(detail.includes('Claude Code and Codex: not allowed yet on this Mac. A preset never allows a destination by itself. Until you allow it, the path goes to the next in order.'), 'preview warning')
        check(detail.includes('CountsNow: not in use.'), 'preview scope')
      }
      if (key === 'saveAs') {
        const trigger = bounds(stage.querySelector('[data-part=preset]')), menu = bounds(pop)
        check(zoom === '88%', 'preset zoom ' + zoom)
        check(Math.abs(menu.left - trigger.left) <= 1 && Math.abs(menu.top - trigger.bottom - 6) <= 1, 'preset placement')
        check(/Yours.*Workshop.*changed.*Ready sets.*SaveTakes effect in 1 project.*Save as…/.test(pop.textContent), 'preset commands')
      }
      if (key === 'chat') {
        check(stage.querySelector('[data-part=counts]').textContent.includes('this conversation'), 'conversation scope')
        const menu = document.querySelector('.ui-menu')
        const rows = [...menu.querySelectorAll('.ui-menu-group')][0].querySelectorAll('[role=menuitemradio]')
        const names = [...rows].map(row => row.querySelector('.ui-menu-text').firstChild.textContent)
        check(names.join('|') === 'Auto|Save usage|Workshop|Home only|Codex and Claude Code', 'preset choices ' + names)
        for (const row of rows) {
          const text = row.querySelector('.ui-menu-text'), hint = text.querySelector('small')
          check(hint && bounds(hint).top > bounds(text).top && hint.scrollWidth <= hint.clientWidth + 1 &&
            text.scrollWidth <= text.clientWidth + 1, 'preset description ' + text.textContent)
        }
        check(menu.textContent.includes('1 more · search finds it'), 'search remainder')
        const action = menu.querySelector('[aria-label="Use for this project"]')
        check(action.parentNode === rows[1].parentNode && rows[1].getAttribute('aria-checked') === 'true' &&
          bounds(action).left >= bounds(rows[1]).right - 1, 'project action beside selection')
      }
      if (['hard', 'fallback', 'narrow', 'mid'].includes(key)) {
        const status = stage.querySelector('.said'), strong = status.querySelector('b')
        const answer = key === 'hard' ? 'Codex' : key === 'mid' ? 'Qwen4 27B' : 'Claude Code'
        check(strong?.textContent === answer + ' answers' && Number(getComputedStyle(strong).fontWeight) >= 600, 'answer emphasis')
        check(key === 'hard' ? status.textContent === 'Codex answers · hard code. Nothing was sent.' :
          status.textContent.startsWith('Codex skipped: 95 % of week used') && status.textContent.endsWith(' · Codex could not. Nothing was sent.'), 'trial reason')
      }
      if (key === 'narrow') {
        for (const id of ['reading', 'kinds', 'criteria', 'destinations', 'fallback', 'answer']) {
          const node = world.querySelector('[data-box="' + id + '"]')
          const arrow = getComputedStyle(node, '::before')
          check(arrow.display !== 'none' && arrow.backgroundColor === getComputedStyle(world.querySelector('.add')).color, 'arrow ' + id)
        }
      }
      if (key === 'mid') check(zoom === '62%', 'mid fit ' + zoom)
      if (['hard', 'connect', 'saveAs', 'preview'].includes(key)) {
        const r = bounds(world.querySelector('[data-box=destinations]'))
        check(Math.abs(r.top + r.height / 2 - area.top - 341) <= 2, 'vertical centre ' + (r.top + r.height / 2 - area.top))
      }
      const expected = { hard: 'Codex answers', fallback: 'Claude Code answers', two: 'Step 2', none: 'No one can answer',
        blocked: 'Not allowed yet', garden: 'Codex answers', harbour: 'Studio Mac answers', mid: 'Signed out' }[key]
      if (expected) check(stage.textContent.includes(expected), expected)
      if (key === 'chat') check(document.querySelector('[role=searchbox]') && document.querySelector('.ui-menu').textContent.includes('Use for this project'), 'source menu')
      return errors
    }, key)
    const title = [key, theme, width, zoom].join('-')
    if (shot) await shot(title + '.png')
    assert.deepEqual(issues, [], title + ' ' + JSON.stringify(issues))
    assert.deepEqual(errors, [], errors.join('\n'))
    count++
  }
  for (const theme of ['light', 'dark']) {
    for (const key of pictures) {
      const size = key === 'narrow' ? [640, 1100] : key === 'mid' ? [1024, 768] : [1440, 900]
      await measure(key, theme, ...size, 1)
    }
    for (const width of [640, 1024, 1440]) for (const zoom of [.8, 1.5]) await measure('fallback', theme, width, 900, zoom)
  }
  await open('hard', 'dark', 1440, 900, 1, 'no-preference')
  const part = id => page.locator('[data-part="' + id + '"]')
  assert.ok(await page.evaluate(() => document.querySelector('[data-routing]').getAnimations({ subtree: true })
    .some(a => a.effect.getTiming().iterations === 1)))
  await part('code').focus()
  await page.keyboard.press('Enter')
  await page.locator('.hc-panel').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('.hc-panel').waitFor({ state: 'detached' })
  assert.equal(await page.evaluate(() => document.activeElement.dataset.part), 'code')
  await part('privacy').focus()
  await page.keyboard.press('Alt+ArrowDown')
  assert.equal(await page.evaluate(() => document.querySelector('[data-group=criteria]').dataset.row), 'kind')
  await page.locator('[aria-label="Undo"]').click()
  assert.equal(await page.evaluate(() => document.querySelector('[data-group=criteria]').dataset.row), 'privacy')
  await part('answer').click()
  assert.match(await page.locator('.hc-panel').textContent(), /Codex/)
  await page.waitForTimeout(2500)
  assert.equal(await page.evaluate(() => document.querySelector('[data-routing]').getAnimations({ subtree: true })
    .filter(a => a.playState === 'running').length), 0)
  assert.deepEqual(errors, [], errors.join('\n'))
  count++
  const transform = () => page.evaluate(() => document.querySelector('.hc-world').style.transform)
  const escape = async id => {
    await page.keyboard.press('Escape')
    await page.locator('.hc-panel').waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => document.activeElement.dataset.part), id)
  }
  for (const theme of ['light', 'dark']) {
    await open('start', theme, 1440, 900)
    await page.locator('[data-tool=out]').click()
    const before = await transform()
    assert.equal(await page.locator('.hc-zoom').textContent(), '73%')
    for (const id of ['preset', 'more', 'counts', 'project', 'help', 'line/web']) {
      await part(id).click()
      await page.locator('dialog[open]').waitFor()
      assert.equal(await transform(), before, id)
      if (id === 'preset') {
        await page.locator('.panel .mi[aria-label^="Save as"]').click()
        await page.locator('.panel .inp').waitFor()
        assert.equal(await transform(), before)
      }
      if (id === 'line/web') {
        await page.locator('.panel [aria-label="Claude Code · Off"]').click()
        await page.locator('[data-edge=pending]').waitFor()
        assert.equal(await transform(), before)
      }
      await escape(id)
      assert.equal(await transform(), before)
    }
    assert.equal(await part('line/web').textContent(), 'Qwen4 27B')
    count++
    await open('chat', theme, 1440, 900)
    await page.evaluate(() => {
      const field = document.querySelector('[role=searchbox]')
      field.value = 'Nothing leaves'
      field.dispatchEvent(new document.defaultView.Event('input', { bubbles: true }))
    })
    await page.locator('.ui-menu [role=menuitemradio]').waitFor()
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('.ui-menu [role=menuitemradio]')]
      .map(row => row.querySelector('.ui-menu-text').firstChild.textContent).join('|')), 'Everything on this Mac')
    assert.deepEqual(errors, [], errors.join('\n'))
    count++
  }
  await open('start', 'light', 1440, 900)
  await checkFullScreen(page, assert, false)
  await open('start', 'dark', 360, 900)
  await checkFullScreen(page, assert, true)
  assert.deepEqual(errors, [], errors.join('\n'))
  return count
}
