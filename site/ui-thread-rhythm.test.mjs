// Thread: the room between a message, its answer and the next message, as the eye sees it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('./ui/lib/thread.css', import.meta.url), 'utf8')

test('a footer with only words of the host stays in view; only a footer with buttons waits for the pointer', () => {
  assert.ok(css.includes('  .ui-message:not(:last-child, :hover, :focus-within) > .ui-message-foot:has(button),\n'))
  assert.doesNotMatch(css, /\.ui-message:not\(:last-child, :hover, :focus-within\) > \.ui-message-foot,/, 'no rule hides a footer whatever it holds')
})

test('the empty row of buttons under an answer counts as room before the next message', () => {
  // Measured in WebKit: 26 from a message to its answer; from the answer to the next message 50 with hidden buttons,
  // 47 with words in the footer and 30 with no footer. Before: 74 in the first two cases.
  const rule = '.ui-thread .ui-message:not([data-from=user]):has(> .ui-message-foot > button:first-child) + .ui-message[data-from=user] { margin-block-start: 8px }'
  assert.ok(css.includes(rule))
  const at = css.indexOf(rule), media = css.lastIndexOf('@media', at)
  assert.equal(css.slice(media, css.indexOf('{', media)).trim(), '@media (hover: hover)', 'only where the buttons are hidden until the pointer comes')
  // It must win over the rule that gives 32 after a finished answer, which stands before it.
  assert.ok(css.indexOf('+ .ui-message[data-from=user] { margin-block-start: 32px }') < at)
})
