// The typed confirmation hands what was typed to its caller.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

test('typedConfirmation: onConfirm gets the text as written, once; the field is empty after; a wrong text calls nothing', async () => {
  const { JSDOM } = createRequire(new URL('./ui-checks/package.json', import.meta.url))('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { typedConfirmation } = await import('./ui/lib/desktop.js')
    const got = [], cancelled = []
    const form = typedConfirmation({ title: 'Delete', description: 'Everything goes.', phrase: 'Sample Hub', action: 'Delete and restart', onConfirm: (...all) => got.push(all), onCancel: () => cancelled.push(1) })
    window.document.querySelector('main').append(form)
    const input = form.querySelector('input'), confirm = form.querySelector('button[type=submit]')
    const type = text => { input.value = text; input.dispatchEvent(new window.Event('input', { bubbles: true })) }
    const submit = () => form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))

    type('Sample Hu'); assert.equal(confirm.disabled, true)
    submit(); assert.deepEqual(got, [], 'a wrong text calls nothing')
    assert.equal(input.value, 'Sample Hu', 'and stays to be corrected')

    type('  sAMPLE Hub '); assert.equal(confirm.disabled, false)
    submit(); submit()
    assert.deepEqual(got, [['  sAMPLE Hub ']], 'exactly what was typed, capitals and spaces, and once for two Enters')
    assert.equal(input.value, ''); assert.equal(confirm.disabled, true)
    assert.equal(form.outerHTML.includes('sAMPLE'), false, 'the text is in no attribute')
    assert.deepEqual(cancelled, [])

    const busy = typedConfirmation({ title: 'Delete', description: '', phrase: 'Sample Hub', action: 'Delete', busy: true, onConfirm: () => got.push('busy') })
    busy.querySelector('input').value = 'Sample Hub'
    busy.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
    assert.equal(got.length, 1, 'busy: nothing')
  } finally { Object.assign(globalThis, old) }
})
