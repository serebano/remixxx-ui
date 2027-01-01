import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')

test('a changed setting draws no coloured outline at rest; the mark stays for the host', () => {
  const css = read('react.css')
  assert.doesNotMatch(css, /\[data-changed\][^{]*\{[^}]*(box-shadow|outline|border)/)
  // The row still carries the mark, so a host can find its changed settings.
  assert.match(read('react.js'), /"data-changed": changed \|\| (void 0|undefined)/)
})

test('what stands at the end of a stacked setting keeps its words whole', () => {
  assert.match(read('react.css'), /\.rd-setting-head > \.rd-setting-status,\n[^{\n]*\.rd-setting-head > \.rd-setting-action \{ flex: none; white-space: nowrap \}/)
})
