// Thread: the room between a message, its answer and the next message, as the eye sees it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('./ui/lib/thread.css', import.meta.url), 'utf8')

test('a footer with only words of the host stays in view; only a footer with buttons waits for the pointer', () => {
  assert.ok(css.includes('  .ui-message:not(:last-child, :hover, :focus-within) > .ui-message-foot:has(button),\n'))
  assert.doesNotMatch(css, /\.ui-message:not\(:last-child, :hover, :focus-within\) > \.ui-message-foot,/, 'no rule hides a footer whatever it holds')
})
