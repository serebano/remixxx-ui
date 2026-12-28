const assert = require('node:assert/strict')

module.exports = async (page, go) => {
  const layout = page.locator('.kit-demo .px-layout')
  const dividers = layout.locator('[role="separator"]')
  const size = async (handle) => Number(await handle.getAttribute('aria-valuenow'))
  const counts = [1, 1, 2, 2, 2, 3, 5, 1]
  for (const [offset, count] of counts.entries()) {
    const id = 121 + offset
    await go(id)
    await layout.locator('[role="separator"][data-size]').first().waitFor()
    assert.equal(await dividers.count(), count, 'Divider count ' + id)
    assert.equal(await layout.locator('.px-pane').count(), count + 1)
    for (let i = 0; i < count; i++) {
      const handle = dividers.nth(i)
      const x = (await handle.getAttribute('aria-orientation')) === 'vertical'
      const initial = await size(handle)
      const min = Number(await handle.getAttribute('aria-valuemin'))
      const max = Number(await handle.getAttribute('aria-valuemax'))
      assert.ok(min < max && min <= initial && initial <= max, 'Valid size range ' + id)
      assert.equal(await handle.evaluate((el) => getComputedStyle(el).touchAction), 'none')
      await handle.press('Home')
      assert.equal(await size(handle), min)
      await handle.press(x ? 'ArrowRight' : 'ArrowDown')
      assert.ok((await size(handle)) > min)
      await handle.press('End')
      assert.equal(await size(handle), max)
      await handle.press(x ? 'Shift+ArrowLeft' : 'Shift+ArrowUp')
      assert.ok((await size(handle)) < max)
      await handle.press('Enter')
      assert.equal(await size(handle), initial, 'Return restores track ' + id)
      if (id === 121 || id === 122) {
        await handle.scrollIntoViewIfNeeded()
        const box = await handle.boundingBox()
        const cx = box.x + box.width / 2,
          cy = box.y + box.height / 2
        await page.mouse.move(cx, cy)
        await page.mouse.down()
        try {
          await page.mouse.move(cx + (x ? 20 : 0), cy + (x ? 0 : 20), { steps: 3 })
          assert.ok((await size(handle)) > initial, 'Forward drag ' + id)
          await page.mouse.move(cx - (x ? 20 : 0), cy - (x ? 0 : 20), { steps: 3 })
          assert.ok((await size(handle)) < initial, 'Reverse drag ' + id)
        } finally {
          await page.mouse.up()
        }
        await handle.dblclick()
        assert.equal(await size(handle), initial)
      }
    }
    const initial = await dividers.evaluateAll((list) => list.map((item) => item.getAttribute('aria-valuenow')))
    for (let i = 0; i < count; i++) await dividers.nth(i).press('End')
    await layout.getByRole('button', { name: 'Reset layout' }).click()
    assert.deepEqual(
      await dividers.evaluateAll((list) => list.map((item) => item.getAttribute('aria-valuenow'))),
      initial,
    )
    assert.ok(await layout.evaluate((el) => el.scrollWidth <= el.clientWidth + 1))
    if (id === 127) {
      await layout.locator('.px-files button').nth(1).click()
      assert.match(await layout.locator('.px-code').innerText(), /\.checklist/)
      await layout.locator('.px-check input').last().check()
      assert.match(await layout.locator('.px-preview').innerText(), /3 of 4/)
      await layout.getByRole('button', { name: 'Replay sample checks' }).click()
      assert.match(await layout.locator('.px-terminal').innerText(), /Run 2/)
    }
    if (id === 128) {
      const inputs = layout.locator('.px-compose input')
      await inputs.first().fill('Local note')
      await inputs.first().press('Enter')
      assert.match(await layout.locator('.px-chat-log').first().innerText(), /Local note/)
      assert.doesNotMatch(await layout.locator('.px-chat-log').last().innerText(), /Local note/)
    }
  }
}
