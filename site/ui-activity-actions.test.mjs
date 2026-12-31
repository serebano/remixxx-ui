import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

test('an activity entry has its buttons at the end of its row, and rows without them stay as they were', async () => {
  const { JSDOM } = createRequire(new URL('./ui-checks/package.json', import.meta.url))('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { activityList } = await import('./ui/lib/desktop.js')
    const pressed = []
    const plain = activityList('Events', [{ title: 'Build finished', time: '11:20', glyph: 'circleCheck' }, { title: 'Started' }])
    assert.equal(plain.outerHTML.includes('data-actions'), false)
    assert.equal(plain.querySelectorAll('button').length, 0)
    const list = activityList('Access history', [
      { title: 'Studio enrolled', detail: 'Sample Mac', time: '12 May', glyph: 'monitor', actions: [
        { label: 'Retire…', name: 'Retire the enrollment of Sample Mac', danger: true, onPress: () => pressed.push('retire') },
        { label: 'Show', onPress: () => pressed.push('show') }] },
      { title: 'Website joined', actions: [{ label: 'Revoke…', danger: true, disabled: true, onPress: () => pressed.push('revoke') }] },
      { title: 'Hub created', time: '10 May', actions: [] },
    ])
    assert.equal(list.tagName, 'OL')
    assert.equal(list.dataset.component, 'ActivityList')
    assert.equal(list.getAttribute('aria-label'), 'Access history')
    assert.equal(list.hasAttribute('data-actions'), true)
    const rows = [...list.children]
    assert.deepEqual(rows.map(row => row.hasAttribute('data-actions')), [true, true, false])
    // The same children as a row of a list without buttons, and nothing after them.
    assert.equal(rows[2].outerHTML, activityList('x', [{ title: 'Hub created', time: '10 May' }]).firstChild.outerHTML)
    const [retire, show] = rows[0].querySelectorAll('.rd-activity-actions > button.r-button')
    assert.equal(rows[0].lastElementChild.className, 'rd-activity-actions')
    assert.equal(retire.textContent, 'Retire…')
    assert.equal(retire.getAttribute('aria-label'), 'Retire the enrollment of Sample Mac')
    assert.deepEqual([retire.type, retire.dataset.tone, retire.dataset.size, retire.disabled], ['button', 'danger', 'small', false])
    assert.deepEqual([show.dataset.tone, show.hasAttribute('aria-label')], ['outline', false])
    retire.click(); show.click()
    const revoke = rows[1].querySelector('button')
    assert.equal(revoke.disabled, true)
    revoke.click()
    assert.deepEqual(pressed, ['retire', 'show'])
  } finally {
    Object.assign(globalThis, old)
    window.close()
  }
})

test('the buttons take a fourth column, keep a one-line row as high, and stand under the text where it is narrow', () => {
  const css = read('desktop.css')
  assert.match(css, /\.rx2 \.rd-activity li \{ display: grid; grid-template-columns: 16px minmax\(0,1fr\) auto; gap: 12px; padding-block: 12px \}/)
  assert.match(css, /\.rx2 \.rd-activity\[data-actions\] \{ container-type: inline-size \}/)
  assert.match(css, /\.rx2 \.rd-activity li\[data-actions\] \{ grid-template-columns: 16px minmax\(0,1fr\) auto auto \}/)
  assert.match(css, /\.rx2 \.rd-activity-actions \{ grid-column: 4; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-block: -2px \}/)
  assert.match(css, /@container \(width < 420px\) \{\s*\.rx2 \.rd-activity-actions \{ grid-column: 2 \/ -1; justify-content: flex-start; margin-block: 0 \}/)
  const types = read('desktop.d.ts')
  assert.match(types, /export interface ActivityAction \{[^}]*label: string[^}]*name\?: string[^}]*danger\?: boolean[^}]*disabled\?: boolean[^}]*onPress\?: PressHandler/)
  assert.match(types, /actions\?: readonly ActivityAction\[\]/)
})
