// The colour mark: a round mark in a colour of the data, named or hidden, the same from the DOM and from React.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, mkdtempSync, symlinkSync, cpSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

test('colorMark: the colour, its name or hidden, the small size, and nothing but a colour is taken', async () => {
  const require = createRequire(new URL('./ui-checks/package.json', import.meta.url))
  const { JSDOM } = require('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>')
  const old = { document: globalThis.document, Option: globalThis.Option }
  try {
    Object.assign(globalThis, { document: window.document, Option: window.Option })
    const { colorMark } = await import('./ui/lib/desktop.js')
    const named = colorMark('#a78bfa', 'Violet')
    assert.equal(named.outerHTML, '<span class="rd-color-mark" style="--rd-color-mark:#a78bfa" role="img" aria-label="Violet" data-component="ColorMark"></span>')
    const bare = colorMark(' rgb(167, 139, 250) ')
    assert.deepEqual([bare.getAttribute('aria-hidden'), bare.hasAttribute('role'), bare.hasAttribute('aria-label'), bare.style.getPropertyValue('--rd-color-mark')], ['true', false, false, 'rgb(167, 139, 250)'])
    assert.equal(colorMark('var(--rx-cpu)', undefined, { size: 'small' }).dataset.size, 'small')
    for (const good of ['#abc', '#A78BFA80', 'rebeccapurple', 'hsl(250 90% 76%)', 'oklch(70% .15 290)', 'color-mix(in srgb, red 40%, white)', 'light-dark(#fff, #000)']) assert.equal(colorMark(good).style.getPropertyValue('--rd-color-mark'), good)
    for (const bad of ['', 'red; position: fixed', '#a78bfa; background: url(x)', 'url(x)', 'rgb(1,2,3)}', '"red"', 'expression(1)', null, 7]) assert.throws(() => colorMark(bad), RangeError, String(bad))

    // The React form, from a copy of the library beside the packages of the checks.
    const temp = mkdtempSync(join(tmpdir(), 'ui-color-mark-'))
    try {
    symlinkSync(fileURLToPath(new URL('./ui-checks/node_modules', import.meta.url)), join(temp, 'node_modules'), 'dir')
    cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
    const need = createRequire(join(temp, 'package.json'))
    const React = need('react'), { renderToStaticMarkup } = need('react-dom/server')
    const { ColorMark } = await import(pathToFileURL(join(temp, 'lib', 'react.js')))
    assert.equal(renderToStaticMarkup(React.createElement(ColorMark, { color: '#a78bfa', name: 'Violet' })), '<span class="rd-color-mark" data-component="ColorMark" role="img" aria-label="Violet" style="--rd-color-mark:#a78bfa"></span>')
    assert.match(renderToStaticMarkup(React.createElement(ColorMark, { color: '#34d399', size: 'small' })), /data-size="small"[^>]*aria-hidden="true"/)
    assert.throws(() => renderToStaticMarkup(React.createElement(ColorMark, { color: 'red;x:y' })), RangeError)
    } finally { rmSync(temp, { recursive: true, force: true }) }
  } finally {
    Object.assign(globalThis, old)
  }
  const css = readFileSync(new URL('./ui/lib/desktop.css', import.meta.url), 'utf8')
  assert.match(css, /^\.rx2 \.rd-color-mark \{[^}]*inline-size: 14px; block-size: 14px; border-radius: 50%; background: var\(--rd-color-mark\)[^}]*forced-color-adjust: none \}$/m)
  assert.match(css, /^\.rx2 \.rd-color-mark\[data-size=small\] \{ inline-size: 8px; block-size: 8px;/m)
})
