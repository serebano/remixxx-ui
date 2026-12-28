const assert = require('node:assert/strict')

// Extra gallery checks. The caller owns navigation, page and browser lifecycle.
// All input is synthetic. Never open a file picker, microphone or external URL.
module.exports = async function more(page, go) {
  const demo = page.locator('.kit-demo')
  const q = (selector) => demo.locator(selector)
  const button = (name) => demo.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const contains = async (value) => assert.match(await demo.innerText(), value)
  const result = async (value) => assert.equal(await q('.rk-output').textContent(), value)
  const field = q('input')
  const draft = q('textarea')
  let active
  async function visit(id) {
    active = id
    await go(id)
    await page.locator('.kit-demo[data-id="' + id + '"]').waitFor()
  }
  async function sort(id, name, asc, desc) {
    await visit(id)
    for (const [direction, values] of [
      ['ascending', asc],
      ['descending', desc],
    ]) {
      await button(name).press('Enter')
      assert.equal(await q('th[aria-sort]').getAttribute('aria-sort'), direction)
      assert.deepEqual(await q('tbody td:first-child').allTextContents(), values)
    }
  }
  try {
    for (const [id, name, expected] of [
      [10, 'Café', /8 min walk/],
      [11, 'NVA', /12\.61/],
      [12, 'Tomorrow', /Overcast/],
      [15, 'Demo account', /Demo profile/],
      [16, 'Studio', /Studio/],
      [17, 'Save draft', /Saved in the preview/],
      [18, 'Right', /Aligned right/],
      [21, 'In review', /Only reviews/],
      [46, 'Details', /Details/],
      [50, 'Work account', /Work account selected/],
      [66, 'Studio', /Previewing Studio/],
      [67, 'Tue 15', /Testing/],
      [77, 'Files', /Files/],
    ]) {
      await visit(id)
      await click(name)
      if ([10, 11, 12, 67].includes(id)) await contains(expected)
      else assert.match(await q('.rk-output').textContent(), expected)
      if (id === 17) {
        await click('Cancel')
        await result('Cancelled')
      }
      if (id === 21) {
        await click(name)
        await result('All items')
      }
      if (id === 77) assert.equal(await button(name).getAttribute('aria-current'), 'page')
    }

    await visit(20)
    await field.press('Space')
    assert.equal(await field.isChecked(), false)
    await visit(22)
    await click('Close preview')
    await click('Reopen')
    assert.ok(await button('Close preview').isVisible())
    await visit(25)
    await click('Open Spotlight')
    const query = q('dialog input')
    await query.fill('files')
    await query.press('Enter')
    await result('Show files')
    assert.equal(await q('dialog[open]').count(), 0)
    await visit(32)
    await click('Sort by')
    await button('Name').press('ArrowDown')
    await page.keyboard.press('Enter')
    await result('Last edited')
    await visit(34)
    await field.fill('Paper')
    assert.equal(await field.inputValue(), 'Paper')
    await visit(36)
    assert.equal(await q('.rk-link').getAttribute('href'), '#7')
    await q('.rk-link').press('Enter')
    await page.locator('.kit-demo[data-id="7"]').waitFor()
    await visit(38)
    await click('Open dialog')
    await q('dialog input').fill('Edited')
    await click('Close')
    assert.equal(await q('dialog[open]').count(), 0)

    await visit(40)
    await field.fill('5')
    await field.fill('9')
    await field.blur()
    assert.equal(await field.inputValue(), '5')
    await visit(45)
    await field.fill('mOb')
    await result('Mobile')
    await field.fill('zzzz')
    await result('No results')
    await visit(47)
    await q('select').selectOption('Italiano')
    assert.equal(await q('select').inputValue(), 'Italiano')
    await visit(49)
    await field.press('ArrowRight')
    assert.equal(await q('.rd-readout').textContent(), '71')
    for (const id of [51, 64, 65, 70]) {
      await visit(id)
      await click('Stop')
      await contains(/Stopped/)
      await click('Replay')
      assert.ok(await button('Stop').isVisible())
      if (id === 65) {
        await q('summary').press('Enter')
        await contains(/Checked contrast/)
      }
    }
    await visit(52)
    await field.press('Space')
    assert.equal(await field.isChecked(), false)
    await sort(53, 'Files', ['2.0', '2.1', 'Preview'], ['Preview', '2.1', '2.0'])
    await visit(54)
    await q('[role=tab]').first().press('ArrowRight')
    assert.equal(await demo.getByRole('tabpanel').innerText(), '2 changes')
    await page.keyboard.press('End')
    assert.equal(await demo.getByRole('tabpanel').innerText(), 'Edited yesterday')
    await visit(55)
    await click('Code')
    await click('Design')
    await result('Code · Design')
    await click('Code')
    await result('Design')
    await visit(56)
    await draft.fill('One\nTwo')
    assert.equal(await draft.inputValue(), 'One\nTwo')

    await visit(62)
    await field.fill('  ')
    await click('Preview agent')
    await result('Choose a name.')
    await field.fill('  Studio helper  ')
    await q('select').selectOption('Organize')
    await click('Preview agent')
    await result('Studio helper · Organize')
    await visit(63)
    await click('Increase steps')
    await result('Limit · 9 steps')
    await field.fill('20')
    assert.ok(await button('Increase steps').isDisabled())
    await field.fill('1')
    assert.ok(await button('Decrease steps').isDisabled())

    await visit(68)
    assert.ok(await button('Send').isDisabled())
    await draft.fill('Layout')
    await draft.press('End')
    await draft.press('Shift+Enter')
    assert.equal(await draft.inputValue(), 'Layout\n')
    await draft.press('Enter')
    await result('Local draft · Layout')
    assert.equal(await draft.inputValue(), '')
    await visit(69)
    assert.equal(await q('.rp-preview').count(), 2)
    await button('Remove Outline.md').press('Enter')
    assert.equal(await q('.rp-preview').count(), 1)
    await click('Send')
    await result('Attachment preview cleared')
    assert.equal(await q('.rp-preview').count(), 0)
    await visit(71)
    await click('Add files and more')
    await click('Plan Write the steps before the work starts')
    assert.equal(await draft.inputValue(), '/plan ')
    await q('.rp-access').click()
    await click('Ask every time')
    assert.equal(await q('.rp-access').getAttribute('data-full'), 'false')
    await q('.rp-picker').click()
    await q('.rp-range').press('End')
    assert.equal(await q('.r-prompt').getAttribute('data-effort'), 'Maximum')
    await click('Select model')
    await click('Automatic')
    await q('.rp-range').press('Escape')
    assert.match(await q('.rp-picker').textContent(), /Automatic/)
    await draft.fill('Check keyboard')
    await draft.press('Enter')
    await result('Local draft · Check keyboard')

    await sort(73, 'Changes', ['Sam', 'Alex', 'Jamie'], ['Jamie', 'Alex', 'Sam'])
    await visit(74)
    await q('.rk-inbox').first().press('Enter')
    await result('2 unread')
    await q('.rk-inbox').first().press('Space')
    await result('3 unread')
    await visit(75)
    await click('Grid')
    await click('Back')
    await click('List')
    await click('Light')
    await click('Start over')
    await contains(/Question 1 of 2/)
    await visit(76)
    await click('Open settings')
    const hidden = demo.getByRole('switch', { name: 'Show hidden files' })
    const images = demo.getByRole('switch', { name: 'Preview images' })
    await hidden.press('Space')
    await images.press('Space')
    await page.keyboard.press('Escape')
    await q('dialog').waitFor({ state: 'hidden' })
    await click('Open settings')
    assert.equal(await hidden.isChecked(), true)
    assert.equal(await images.isChecked(), false)
    await click('Close')
    await visit(80)
    await field.fill('keyboard')
    assert.equal(await q('summary').count(), 1)
    await q('summary').press('Enter')
    await contains(/Arrow keys move inside a group/)
    await field.fill('zzzz')
    await contains(/No matching samples/)
  } catch (error) {
    throw new Error('Gallery case ' + active + ': ' + error.message, { cause: error })
  }
}
