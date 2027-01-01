// A control bar inside a row of settings: its select and number keep the height of the bar. A plot's cursor shows no ring after a press.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const need = createRequire(resolve(process.env.UI_DEPS || 'node_modules', 'x.js'))
const css = readFileSync(new URL('./ui/lib/react.css', import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '')
const rules = [...css.matchAll(/^([^{}\n]+)\{([^{}]*)\}/gm)].map(([, selector, body]) => ({ selector: selector.trim(), body }))
const compact = rules.filter(rule => /block-size: 26px/.test(rule.body) && /\.r-setting /.test(rule.selector) && /select\.r-field|input\[type=number\]/.test(rule.selector))
const row = inner => `<div class="rx2"><section class="r-panel rd-settings" data-react-settings><div class="r-setting">${inner}</div></section></div>`
const select = '<span class="r-select"><select class="r-field" id="x"></select></span>', number = '<input type="number" class="r-field" id="x">'

test('the compact box of a setting does not reach into a control bar', t => {
  assert.equal(compact.length, 2, 'the rules of the select and of the number')
  let JSDOM
  try { ({ JSDOM } = need('jsdom')) } catch { return t.skip('no jsdom') }
  const reached = html => { const el = new JSDOM(html).window.document.querySelector('#x'); return compact.some(rule => el.matches(rule.selector)) }
  for (const field of [select, number]) {
    assert.equal(reached(row(field)), true, 'alone in the row it is 26 high')
    for (const size of ['', ' data-size="small"', ' data-size="large"']) assert.equal(reached(row(`<form class="r-controls"${size}>${field}</form>`)), false, 'in a bar it takes the bar height' + size)
  }
  assert.equal(reached(row('<span class="r-select" data-width="own"><select class="r-field" id="x"></select></span>')), false, 'a select with a width of its own is left alone')
})

test('the cursor of a plot has no ring after a press and keeps it with the keys', () => {
  const at = name => rules.findIndex(rule => rule.selector === name)
  const quiet = at('.rx2 .rd-cursor:focus:not(:focus-visible)'), ring = at('.rx2 .rd-cursor:focus-visible')
  assert.ok(quiet >= 0 && ring > quiet, 'both rules, the ring last')
  assert.match(rules[quiet].body, /outline: none/)
  assert.match(rules[ring].body, /outline: 2px solid/)
})
