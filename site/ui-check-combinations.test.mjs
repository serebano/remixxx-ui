// Rules of combination: the style sheets compute the corners, the checker names what a host gets wrong.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { RULES, checkCombinations, checkCss, chooserKind } from './ui/lib/check-combinations.js'
import { checkPaths } from './ui/lib/check-combinations-cli.js'

const sheet = name => readFileSync(new URL('./ui/lib/' + name, import.meta.url), 'utf8')
const rules = text => [...text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(match => [match[1].trim(), match[2]])

test('the radius of every track is computed from the choice and the inset, never written', () => {
  const ui = sheet('ui.css'), bar = sheet('segment-bar.css')
  assert.match(ui, /\.r-segments:where\(\[data-tone=accent\], \[data-track\], \[data-fill\]\) \{ padding: var\(--ui-track-inset\); border-radius: calc\(var\(--ui-choice-radius\) \+ var\(--ui-track-inset\)\) \}/)
  assert.match(ui, /\.r-segments:where\(\[data-tone=accent\], \[data-track\], \[data-fill\]\) > \.r-button \{ border-radius: var\(--ui-choice-radius\) \}/)
  for (const [selector, body] of [...rules(ui), ...rules(bar)]) {
    if (!/\[data-(track|fill|pill)\]|\[data-tone=accent\]/.test(selector) || !/\.r-segments|\.ui-segment-bar/.test(selector) || selector.includes('>')) continue
    const radius = body.match(/border-radius:\s*([^;}]+)/)
    if (radius) assert.match(radius[1], /var\(--ui-choice-radius\)|^50%/, selector + ' writes a radius by hand: ' + radius[1])
    assert.doesNotMatch(body, /(^|[;\s])padding:\s*\d/, selector + ' writes the inset by hand')
  }
})

test('the bar of a page draws its line for tabs of look "line" alone', () => {
  const page = sheet('page.css'), desktop = sheet('desktop.css')
  assert.match(page, /\.ui-page-bar:has\(\.rd-page-tabs\[data-look=line\]\) \{[^}]*box-shadow: inset 0 -1px var\(--ui-stroke\)/)
  assert.match(page, /\.ui-page-head:not\(:has\(\.rd-page-tabs\[data-look=line\]\)\), \.rx2 \.ui-page-top \{ border-block-end: 0 !important; box-shadow: none !important \}/)
  assert.match(page, /\.ui-page-bar:not\(:has\(\.rd-page-tabs\[data-look=line\]\)\) \{ border-block-end: 0 !important; box-shadow: none !important \}/)
  // The pills of a page never reach tabs on a line.
  for (const [selector] of rules(page)) if (/\.ui-page-bar \.rd-page-tabs/.test(selector) && /\.r-segments/.test(selector)) assert.match(selector, /:not\(\[data-look=line\]\)/, selector)
  const chosen = rules(desktop).find(([selector]) => selector.includes('[data-look=line] > .r-segments > [aria-pressed=true]'))
  assert.match(chosen[1], /background: none/)
  assert.match(chosen[1], /box-shadow: inset 0 -2px var\(--ui-blue\)/)
  const tab = rules(desktop).find(([selector]) => selector.endsWith('[data-look=line] > .r-segments > .r-button'))
  assert.match(tab[1], /border-radius: 0/)
})

test('filter pills look as every choice: the grey track and the chosen surface, never ink', () => {
  const ui = sheet('ui.css')
  assert.match(ui, /\.r-segments\.ui-filter-pills \{ --ui-choice-radius: 10px; --ui-track-inset: 3px; gap: 2px; flex-wrap: wrap; padding: var\(--ui-track-inset\); border-radius: calc\(var\(--ui-choice-radius\) \+ var\(--ui-track-inset\)\); background: var\(--ui-segment\); box-shadow: none \}/)
  assert.match(ui, /\.ui-filter-pills > \[aria-pressed=true\] \{ background: var\(--ui-segment-on, var\(--rx-bg\)\); color: var\(--ui-ink\) \}/)
  const rules = [...ui.matchAll(/^[^\n{]*\.ui-filter-pills[^\n{]*\{[^}]*\}/gm)].map(match => match[0])
  assert.equal(rules.length, 4, 'one set of rules')
  for (const rule of rules) assert.doesNotMatch(rule, /background: var\(--ui-ink\)|--ui-blue/)
})

test('one row of 32 in a sized page header, 6 to the content, and a margin around a detail', () => {
  const page = sheet('page.css'), sized = '\\.ui-page\\[data-width\\]:not\\(\\[data-size\\]\\) > \\.ui-page-head'
  assert.match(page, new RegExp('^' + sized + ' \\{ padding-block-end: 6px \\}$', 'm'))
  assert.match(page, new RegExp('^' + sized + ' > \\.ui-page-top \\{ flex-wrap: wrap; align-items: center; row-gap: 0 \\}$', 'm'))
  assert.match(page, new RegExp('^' + sized + ' \\.ui-page-title \\{[^}]*margin: 0; padding: 0; line-height: 32px \\}$', 'm'))
  // Every kind of control in the row is 32 high, and none is left out.
  const high = page.match(new RegExp('((?:^\\.rx2 ' + sized + ' > \\.ui-page-top [^{]*\\n?)+)\\{ box-sizing: border-box; min-block-size: 32px; block-size: 32px; margin-block: 0 \\}', 'm'))
  assert.ok(high, 'the rule of the row')
  for (const part of ['.r-button', '.rd-status', '.r-badge', '.r-select', 'select.r-field', '.r-segments', '.ui-segment-bar', '.ui-segment-bar > button']) {
    assert.ok(high[1].includes('.ui-page-top ' + part + ':not(.r-menu *)') || high[1].includes('.ui-page-top ' + part + ':not(z):not(.r-menu *)'), part)
  }
  assert.match(page, new RegExp('^' + sized + ' > \\.ui-page-bar \\{ margin-block-end: 0 \\}$', 'm'))
  const settings = sheet('settings.css'), set = '\\.rx2 \\.pf-main\\[data-spacing=page\\]\\[data-width\\]'
  assert.match(settings, new RegExp(set + ' \\.pf-head-text > h1[^{]*\\{ padding: 0; margin: 0; line-height: 32px \\}'))
  assert.match(settings, new RegExp(set + ' \\.pf-content > \\.pf-head \\+ \\* \\{ margin-block-start: 6px \\}'))
  assert.match(settings, /\.pf-tools \.r-button(:not\(z\))?:not\(\.r-menu \*\)[^{]*\{ box-sizing: border-box; min-block-size: 32px; block-size: 32px \}/)
  assert.match(sheet('list-detail.css'), /^\.rx2 \.ui-list-detail-body \{ box-sizing: border-box; padding: var\(--ui-page-margin\) \}$/m)
  assert.match(sheet('list-detail.css'), /^\.rx2 \.ui-list-detail-back\.r-button \{ min-block-size: 44px \}$/m)
  // Nothing hangs out of its row.
  assert.match(sheet('cluster-canvas.css'), /^\.rx2 \.hc-stage button\.hc-summary \{ margin-block-end: 0 \}$/m)
  assert.match(sheet('fact-list.css'), /^\.ui-list-detail-body \.ui-fact-action > \.r-button \{ margin-block: 0 \}$/m)
  assert.match(sheet('routing-canvas.css'), /\.hc-stage\[data-routing\] \.field > button:is\(\.btn, \.ib\) \{ height: 100% \}/)
})

test('checkCombinations measures the row of a header and the margin of a detail', () => {
  const box = (top, height) => ({ top, height, width: 40 })
  const part = (name, top, height) => ({ closest: () => null, parentElement: { closest: () => null }, getBoundingClientRect: () => box(top, height), name })
  const header = parts => ({ querySelectorAll: () => parts, getBoundingClientRect: () => box(0, 32) })
  const body = padding => ({ getBoundingClientRect: () => box(0, 300), style: { paddingTop: padding[0], paddingRight: padding[1], paddingBottom: padding[2], paddingLeft: padding[3] } })
  const run = (headers, bodies) => checkCombinations({ ownerDocument: null, defaultView: null,
    querySelectorAll: selector => selector.startsWith('.ui-page[data-width]') ? headers : selector === '.ui-list-detail-body' ? bodies : [] }, { style: item => item.style }).map(item => item.rule)
  assert.deepEqual(run([header([part('title', 0, 32), part('tabs', 0, 32), part('action', 0, 32), part('hint', 40, 18)])], [body(['24px', '24px', '24px', '24px'])]), [])
  assert.deepEqual(run([header([part('title', 0, 32.5), part('tabs', 2, 28)])], []), ['header-row'])
  assert.deepEqual(run([header([part('title', 0, 32), part('track', 3, 32)])], []), ['header-row'], 'the same height on another centre')
  assert.deepEqual(run([], [body(['0px', '0px', '0px', '0px']), body(['24px', '24px', '24px', '0px'])]), ['detail-margin', 'detail-margin'])
})

test('checkCss names a host rule that restyles a chooser by hand', () => {
  const found = checkCss(`
.models .rd-page-tabs { border-bottom: 1px solid #333 }
/* .r-segments { border-radius: 4px } */
.period.r-segments {
  border-radius: 6px;
}
.ui-page-bar { box-shadow: inset 0 -1px red }
.ok .r-segments { --ui-choice-radius: 8px; --ui-track-inset: 2px; margin: 0 }
.card { border-radius: 6px; border-bottom: 1px solid }
.quiet .ui-page-bar { border-bottom: 0; box-shadow: none }
`, 'app.css')
  assert.deepEqual(found.map(item => [item.rule, item.line, item.selector]), [
    ['hand-line', 2, '.models .rd-page-tabs'], ['hand-radius', 4, '.period.r-segments'], ['hand-line', 7, '.ui-page-bar']])
  for (const item of found) assert.equal(item.message, RULES[item.rule])
})

test('the command reads folders, skips vendored code and honours ui-allow', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ui-rules-'))
  try {
    writeFileSync(join(dir, 'a.css'), '.x .r-segments { border-radius: 3px }\n/* ui-allow: hand-line, the print sheet */\n.y .ui-page-bar { border-bottom: 1px solid }\n')
    writeFileSync(join(dir, 'b.txt'), '.z .r-segments { border-radius: 3px }')
    const found = checkPaths([dir])
    assert.deepEqual(found.map(item => item.rule), ['hand-radius'])
    assert.ok(found[0].file.endsWith('a.css'))
  } finally { rmSync(dir, { recursive: true }) }
})

// A drawn page, as far as the checker reads it.
function el(classes, attrs = {}, style = {}, height = 28, children = []) {
  const list = classes.split(' ').filter(Boolean)
  const self = {
    tagName: 'DIV', children, parentElement: null, style: { backgroundColor: 'rgba(0, 0, 0, 0)', borderBottomWidth: '0px', borderBottomStyle: 'none', boxShadow: 'none', paddingTop: '0px', borderTopLeftRadius: '0px', borderTopWidth: '0px', ...style },
    getAttribute: name => attrs[name] ?? null, getBoundingClientRect: () => ({ width: 100, height }),
    matches(selector) {
      return selector.split(',').some(part => {
        part = part.trim()
        if (part === 'button') return list.includes('r-button')
        if (part.startsWith('.')) return part.slice(1).split('.').every(name => list.includes(name))
        const attr = part.match(/^\[([\w-]+)(?:=(\w+))?\]$/)
        return attr ? attr[2] ? attrs[attr[1]] === attr[2] : attr[1] in attrs : false
      })
    },
    closest(selector) { for (let at = self; at; at = at.parentElement) if (at.matches(selector)) return at; return null },
  }
  for (const child of children) child.parentElement = self
  return self
}
const all = root => [root, ...root.children.flatMap(all)]
const check = root => checkCombinations({ ownerDocument: null, defaultView: null, querySelectorAll: selector => selector.startsWith('.r-segments') ? all(root).filter(item => item.matches('.r-segments, .ui-tab-strip')) : [] }, { style: item => item.style }).map(item => item.rule)
const button = (style, attrs) => el('r-button', attrs, style, 28)

test('checkCombinations names pills on a line and a shell that is not concentric', () => {
  const pills = () => el('r-segments', {}, {}, 36, [button({ borderTopLeftRadius: '18px' }, { 'aria-pressed': 'true' }), button({ borderTopLeftRadius: '18px' })])
  const tabs = look => el('rd-page-tabs', look ? { 'data-look': look } : {}, {}, 36, [pills()])
  assert.deepEqual(check(el('row', {}, { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgb(9, 9, 9)' }, 44, [tabs()])), ['pills-on-line'])
  assert.deepEqual(check(el('row', {}, { boxShadow: 'rgb(0, 0, 0) 0px -1px 0px 0px inset' }, 36, [tabs()])), ['pills-on-line'])
  assert.deepEqual(check(el('row', {}, {}, 44, [tabs()])), [])
  // A card around the tabs is no row of theirs.
  assert.deepEqual(check(el('card', {}, { borderBottomWidth: '1px', borderBottomStyle: 'solid', borderBottomColor: 'rgb(9, 9, 9)' }, 400, [tabs()])), [])
  assert.equal(chooserKind(tabs('line').children[0]), 'line-tabs')
  assert.deepEqual(check(el('row', {}, { boxShadow: 'rgb(0, 0, 0) 0px -1px 0px 0px inset' }, 36, [tabs('line')])), ['line-tab-filled'])

  const track = (outer, choice, inset, count = 3) => el('r-segments', { 'data-track': '' }, { borderTopLeftRadius: outer, paddingTop: inset, backgroundColor: 'rgb(40, 40, 40)' }, 34, Array.from({ length: count }, () => button({ borderTopLeftRadius: choice })))
  assert.deepEqual(check(track('13px', '10px', '3px')), [])
  assert.deepEqual(check(track('6px', '14px', '3px')), ['track-radius'])
  assert.deepEqual(check(track('17px', '14px', '3px')), [], 'two capsules are concentric')
  assert.deepEqual(check(track('13px', '10px', '3px', 7)), ['track-count'])
  // A shell made by hand is measured too.
  assert.deepEqual(check(el('r-segments', {}, { borderTopLeftRadius: '4px', paddingTop: '3px', backgroundColor: 'rgb(40, 40, 40)' }, 34, [button({ borderTopLeftRadius: '14px' }), button({})])), ['track-radius'])
  const filters = (own, chosen) => el('r-segments ui-filter-pills', {}, own, 34, [button({ borderTopLeftRadius: '10px', backgroundColor: chosen }, { 'aria-pressed': 'true' }), button({ borderTopLeftRadius: '10px' })])
  const grey = { paddingTop: '3px', backgroundColor: 'rgb(40, 40, 40)', borderTopLeftRadius: '13px', color: 'rgb(255, 255, 255)' }
  assert.deepEqual(check(filters(grey, 'rgb(64, 64, 64)')), [])
  assert.deepEqual(check(filters(grey, 'rgb(255, 255, 255)')), ['filter-fill'], 'ink on the chosen filter')
  assert.deepEqual(check(filters({}, 'rgb(64, 64, 64)')), ['filter-fill'], 'no track')
})
