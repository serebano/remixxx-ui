// Free content and groups that open inside a settings card: node --test site/ui-settings-card-content.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('./ui/lib/react.css', import.meta.url), 'utf8')
const card = '.rx2 .r-panel.rd-settings[data-react-settings]'
const rule = selector => {
  const at = css.indexOf(card + ' ' + selector + ' {')
  assert.notEqual(at, -1, selector)
  return css.slice(at, css.indexOf('}', at) + 1)
}

test('free content of a card stands on the line of the title, its pieces 8 apart and in the sizes of a row', () => {
  assert.match(css, /> \[data-inset\],\n[^{]*\{ box-sizing: border-box; padding-inline: 13px; padding-block-end: 12px \}/)
  assert.match(rule('> [data-inset]:not(.ui-share, .ui-resources)'), /display: grid; gap: 8px; padding-block-start: 4px/)
  assert.match(rule('> [data-inset] > *'), /min-inline-size: 0; margin: 0/)
  assert.match(rule('> [data-inset] .pf-text'), /padding: 0; color: var\(--rx-muted\); font: 400 12px\/16px/)
})

test('the usage bar of a card is 16 high and every amount of its legend stands under its name, on the line of the name', () => {
  assert.match(rule('.pf-usage-bar'), /block-size: 16px; border-radius: 5px/)
  assert.match(rule('.pf-usage > ul'), /gap: 8px 24px/)
  // The dot is 8 and the gap after it 6: the amount starts where the name does.
  assert.match(rule('.pf-usage-name'), /gap: 6px; color: var\(--rx-text\)/)
  assert.match(rule('.pf-usage li > small'), /padding-inline-start: 14px; color: var\(--rx-muted\); font: 400 12px\/16px[^}]*tabular-nums/)
})

test('a status block in a card says its headline in the size of a row name, never in the size of a section', () => {
  const block = '.ui-status:not([data-compact], [data-strip])'
  assert.match(rule(block), /gap: 0 8px; font: 400 12px\/16px/)
  assert.match(rule(block + ' .ui-status-title'), /font: 510 13px\/16px/)
  for (const part of ['.ui-status-text', '.ui-status-body', '.ui-status-say']) assert.ok(css.includes(card + ' ' + block + ' ' + part), part)
  assert.match(rule(block + ' .ui-status-say'), /gap: 4px/)
})

test('a group that opens is a row of the card: inside it, with its mark before the name, pointing at the name until it opens', () => {
  assert.match(css, /> \.pf-fold, [^{]*> \.pf-fold \+ \.pf-fold \{ margin: 0; border-block-start: \.5px solid var\(--rx-rule\) \}/)
  const button = '> .pf-fold > .pf-fold-head > button'
  assert.match(rule(button), /min-block-size: 38px; padding: 0 13px 0 19px;[^}]*font: 510 13px\/16px/)
  assert.match(rule(button + ' > svg'), /order: -1;[^}]*transform: rotate\(-90deg\)/)
  assert.match(rule('> .pf-fold[data-open] > .pf-fold-head > button > svg'), /transform: none/)
  assert.match(rule(button + ':dir(rtl) > svg'), /transform: rotate\(90deg\)/)
  // Its rows have the rule and the room of a row of the card, not the inset rule of a settings page.
  assert.match(rule('> .pf-fold > .pf-fold-body > .r-setting::before'), /content: none/)
  assert.match(rule('> .pf-fold > .pf-fold-body > .r-setting'), /padding: 8px 13px 8px 37px/)
  assert.match(rule('> .pf-fold > .pf-fold-body > :not(.r-setting)'), /padding: 0 13px 10px 37px/)
})
