import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const deps = [process.env.UI_DEPS, join(here, 'ui-checks/node_modules'), join(here, 'node_modules')]
  .find(dir => dir && ['jsdom', 'react', 'react-dom'].every(name => existsSync(join(dir, name, 'package.json'))))
const skip = deps ? false : 'jsdom and React 19 not found: set UI_DEPS to a node_modules folder with jsdom, react and react-dom'
// A copy of the library beside the tools, so that its React entry finds React.
const temp = deps && mkdtempSync(join(tmpdir(), 'remixxx-insight-card-'))
if (deps) {
  symlinkSync(deps, join(temp, 'node_modules'), 'dir')
  cpSync(new URL('./ui/lib/', import.meta.url), join(temp, 'lib'), { recursive: true })
  test.after(() => rmSync(temp, { recursive: true, force: true }))
}
const need = deps && createRequire(join(temp, 'package.json'))
const load = name => import(pathToFileURL(join(temp, 'lib', name + '.js')).href)
const read = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const tick = () => new Promise(done => setTimeout(done, 0))

test('insightCard is a section with a heading, a silent picture and one button', { skip }, async () => {
  const { JSDOM } = need('jsdom')
  const { window } = new JSDOM('<main class="rx2"></main>', { pretendToBeVisual: true })
  const old = { document: globalThis.document }
  try {
    globalThis.document = window.document
    const { insightCard } = await load('insight-card')
    const pressed = []
    const view = insightCard({ label: 'Routing insight', kicker: 'Routing insight · 24h', headline: 'Settings · 4 calls', caption: '0 remote responses', art: 'art.png', level: 2,
      action: { label: 'Compare routes →', name: 'Compare routes', action: 'overview.compare', onPress: (...args) => pressed.push(args) } })
    document.querySelector('main').append(view)
    assert.deepEqual([view.tagName, view.className, view.getAttribute('aria-label')], ['SECTION', 'ui-insight', 'Routing insight'])
    const art = view.querySelector('img.ui-insight-art')
    assert.deepEqual([art.getAttribute('src'), art.alt, art.getAttribute('aria-hidden')], ['art.png', '', 'true'])
    assert.deepEqual([...view.querySelector('.ui-insight-body').children].map(el => [el.tagName, el.className, el.textContent]), [
      ['P', 'ui-insight-kicker', 'Routing insight · 24h'], ['H2', 'ui-insight-headline', 'Settings · 4 calls'], ['P', 'ui-insight-caption', '0 remote responses'], ['BUTTON', 'ui-insight-action', 'Compare routes →']])
    const button = view.querySelector('button')
    assert.deepEqual([button.type, button.getAttribute('aria-label'), button.dataset.action], ['button', 'Compare routes', 'overview.compare'])
    button.click()
    assert.deepEqual(pressed, [[{ action: 'overview.compare', args: undefined }]])
    // Only a headline: no picture, no line, no button, and a heading of level 3.
    view.update({ kicker: undefined, caption: undefined, art: undefined, action: undefined, level: undefined, headline: 'No routes yet' })
    await tick()
    assert.deepEqual([view.querySelector('img'), view.querySelector('button'), [...view.querySelector('.ui-insight-body').children].map(el => el.tagName + ':' + el.textContent)], [null, null, ['H3:No routes yet']])
    view.dispose()
  } finally {
    globalThis.document = old.document
    window.close()
  }
})

test('InsightCard: the React form is the same markup, and the styles are the card of the macOS app', { skip }, async () => {
  const React = need('react'), server = need('react-dom/server')
  const { InsightCard } = await load('react-status')
  const html = server.renderToStaticMarkup(React.createElement(InsightCard, { kicker: 'Insight', headline: 'Four calls', action: { label: 'Compare' } }))
  assert.equal(html, '<section class="ui-insight"><div class="ui-insight-shade" aria-hidden="true"></div><div class="ui-insight-body"><p class="ui-insight-kicker">Insight</p><h3 class="ui-insight-headline">Four calls</h3>'
    + '<button type="button" class="ui-insight-action" tabindex="0">Compare</button></div></section>')
  const css = read('insight-card.css')
  assert.match(css, /\.ui-insight \{[^}]*block-size: 304px; overflow: hidden; border-radius: 16px; background: #101d35; color: #fff; color-scheme: dark/)
  assert.match(css, /\.ui-insight-art \{[^}]*block-size: 190px; object-fit: cover/)
  assert.match(css, /\.ui-insight-shade \{[^}]*linear-gradient\(to bottom, transparent 16%, #101d35 54%\)/)
  assert.match(css, /\.ui-insight-body \{[^}]*gap: 8px;[^}]*padding: 18px/)
  assert.match(css, /\.ui-insight-headline \{[^}]*-webkit-line-clamp: 2;[^}]*font: 590 23px\/28px var\(--ui-font\)/)
  assert.match(css, /\.ui-insight-action \{[^}]*padding: 7px 12px; border-radius: 8px; background: #fff; color: #000/)
})
