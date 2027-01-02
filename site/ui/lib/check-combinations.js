// Rules of combination: what a chooser looks like and what it may stand with. One list, used three ways: the style sheets
// compute what can be computed, `checkCombinations` reads a drawn page, and `checkCss` reads the style sheets of a host.
// Nothing here needs a DOM to load, so a build script may import it.

/** Every rule by its ID, in one sentence. */
export const RULES = {
  'pills-on-line': 'Pills never stand on a line. A line under tabs belongs to page tabs of look "line" alone: plain words, the chosen one with a line of 2 in the accent.',
  'line-tab-filled': 'A tab on a line is plain text: no fill and no rounded corner. The line of 2 under it says it is chosen.',
  'track-radius': 'A track is concentric: its radius is the radius of a choice plus the inset between them. It is computed from --ui-choice-radius and --ui-track-inset.',
  'track-count': 'A track holds 2 to 5 choices of the same view. More are page tabs, a select or filter pills.',
  'filter-fill': 'Filters look as every other choice: the grey track of the library and the chosen surface on the chosen one, never a fill of ink.',
  'header-row': 'The first row of a page header is one line: every control is 32 high and on the same centre.',
  'detail-margin': 'The detail beside a list keeps the margin of the page on all four sides.',
  'nested-chooser': 'A chooser never stands inside another chooser.',
  'said-twice': 'Say it once: the same words or the same percentage never stand twice in one line.',
  'hand-radius': 'The corners of a chooser come from the library. A host sets --ui-choice-radius or --ui-track-inset, never border-radius.',
  'hand-line': 'The line under tabs is drawn by the library for look "line". A host never adds a border or a shadow line to a chooser or to the bar of a page.',
}

const px = value => parseFloat(value) || 0
const clear = colour => !colour || colour === 'transparent' || /^rgba\((.*),\s*0\)$/.test(colour) || /\/\s*0\)$/.test(colour)
const rgb = colour => (String(colour).match(/[\d.]+/g) || []).slice(0, 3).map(Number)
// The same colour within 24 on every channel: a chosen filter filled with the colour of the text is filled with ink.
const same = (a, b) => !clear(a) && rgb(a).length === 3 && rgb(b).length === 3 && rgb(a).every((value, i) => Math.abs(value - rgb(b)[i]) <= 24)
const TRACK = '[data-track], [data-fill], [data-pill], [data-tone=accent]'
const lined = style => (px(style.borderBottomWidth) > 0 && style.borderBottomStyle !== 'none' && !clear(style.borderBottomColor))
  || /(^|\s)0px -[\d.]+px 0px 0px inset|inset 0px -[\d.]+px/.test(style.boxShadow || '')

/** The kind of a chooser: 'line-tabs', 'pill-tabs', 'filter-pills', 'track', 'segments' or 'tab-strip'. */
export function chooserKind(element) {
  if (element.matches('.ui-tab-strip')) return 'tab-strip'
  if (!element.matches('.r-segments')) return null
  if (element.matches('.ui-filter-pills')) return 'filter-pills'
  if (element.matches(TRACK)) return 'track'
  const tabs = element.closest('.rd-page-tabs')
  return tabs ? tabs.getAttribute('data-look') === 'line' ? 'line-tabs' : 'pill-tabs' : 'segments'
}

/**
 * Reads a drawn page and returns what breaks a rule: `{ rule, message, element, kind }` each. An empty list is a pass.
 * `style` gives the computed style of an element; the default is that of the window of `root`.
 */
export function checkCombinations(root = document, { style } = {}) {
  const view = (root.ownerDocument || root).defaultView
  const read = style || (element => view.getComputedStyle(element))
  const found = [], add = (rule, element, kind) => found.push({ rule, message: RULES[rule], element, kind })
  const hidden = element => { const box = element.getBoundingClientRect(); return !box.width || !box.height }
  for (const element of root.querySelectorAll('.r-segments, .ui-tab-strip')) {
    const kind = chooserKind(element)
    if (!kind || hidden(element)) continue
    const own = read(element), buttons = [...element.children].filter(child => child.matches('button, [role=tab], [role=radio]'))
    if (element.parentElement?.closest('.r-segments, .ui-tab-strip [role=tablist]')) add('nested-chooser', element, kind)
    if (kind === 'tab-strip') continue
    if (kind === 'line-tabs') {
      for (const button of buttons) {
        const at = read(button)
        if (!clear(at.backgroundColor) && button.matches('[aria-pressed=true], [aria-selected=true]') || px(at.borderTopLeftRadius) > 0) { add('line-tab-filled', button, kind); break }
      }
      continue
    }
    // A line on the chooser itself or on a row around it: anything up to 32 higher than the chooser is its row.
    const high = element.getBoundingClientRect().height
    for (let at = element; at && at !== root && at.tagName !== 'BODY'; at = at.parentElement) {
      if (at !== element && at.getBoundingClientRect().height > high + 32) break
      if (lined(read(at))) { add('pills-on-line', at, kind); break }
    }
    const inset = px(own.paddingTop), filled = !clear(own.backgroundColor)
    if (kind === 'filter-pills') {
      const chosen = buttons.find(button => button.matches('[aria-pressed=true]'))
      // The chosen surface is a soft grey or the page. The text of the track is ink, so a fill of that colour is ink.
      if (!filled || inset <= 0 || (chosen && same(read(chosen).backgroundColor, own.color))) add('filter-fill', element, kind)
    }
    if ((kind === 'track' || (filled && inset > 0)) && buttons.length) {
      if (kind === 'track' && !element.matches('[data-pill]') && (buttons.length < 2 || buttons.length > 5)) add('track-count', element, kind)
      // Two capsules are concentric at any inset: a radius of half the height or more is drawn as half the height.
      const first = buttons[0], choice = Math.min(px(read(first).borderTopLeftRadius), first.getBoundingClientRect().height / 2)
      const outer = Math.min(px(own.borderTopLeftRadius), high / 2), edge = px(own.borderTopWidth)
      const capsules = choice >= first.getBoundingClientRect().height / 2 - .5 && outer >= high / 2 - .5
      if (!capsules && Math.abs(outer - (choice + inset + edge)) > .5) add('track-radius', element, kind)
    }
  }
  // The first row of a sized page header: one height and one centre.
  for (const row of root.querySelectorAll('.ui-page[data-width]:not([data-size]) > .ui-page-head > .ui-page-top')) {
    const boxes = [...row.querySelectorAll('.ui-page-title, .r-button, .rd-status, .r-badge, .r-select, select.r-field, .r-segments, .ui-segment-bar')]
      .filter(element => !element.closest('.r-menu') && !element.parentElement.closest('.r-segments, .ui-segment-bar, .r-select') && !hidden(element))
      .map(element => element.getBoundingClientRect())
    // Only the first line counts: a hint wraps under it.
    const top = Math.min(...boxes.map(box => box.top)), first = boxes.filter(box => box.top < top + 16)
    const spread = values => Math.max(...values) - Math.min(...values)
    if (first.length > 1 && (spread(first.map(box => box.height)) > .5 || spread(first.map(box => box.top + box.height / 2)) > .5)) add('header-row', row, 'header')
  }
  for (const body of root.querySelectorAll('.ui-list-detail-body')) {
    if (hidden(body)) continue
    const at = read(body), sides = [at.paddingTop, at.paddingRight, at.paddingBottom, at.paddingLeft].map(px)
    if (sides[0] <= 0 || sides.some(side => Math.abs(side - sides[0]) > .5)) add('detail-margin', body, 'detail')
  }
  // The same words twice in one line, as 'Not installed · Not installed.', or one percentage written twice.
  const doc = root.ownerDocument || root
  if (typeof doc.createTreeWalker === 'function') {
    const lines = new Set, walker = doc.createTreeWalker(root, 4)
    for (let node; (node = walker.nextNode());) if (node.nodeValue.trim() && node.parentElement && !node.parentElement.closest('script, style, pre, code, textarea')) {
      // The line of a text: its nearest block of one row.
      let line = node.parentElement
      while (line.parentElement && line !== root && read(line).display.startsWith('inline')) line = line.parentElement
      lines.add(line)
    }
    for (const line of lines) {
      const text = (line.innerText ?? line.textContent).replace(/\s+/g, ' ').trim()
      if (text.length > 160 || text.includes('\n')) continue
      const parts = text.split(/\s[·•|–—]\s/).map(part => part.replace(/[.!]$/, '').trim().toLowerCase()).filter(Boolean)
      const percents = text.match(/\d+(?:[.,]\d+)?\s?%/g) || []
      if (new Set(parts).size < parts.length || new Set(percents.map(value => value.replace(/\s/g, ''))).size < percents.length) add('said-twice', line, 'text')
    }
  }
  return found
}

/**
 * Warns once for each thing that breaks a rule, now and after each change of the page. For development only: a host calls it
 * behind its own development flag. Returns a function that stops it.
 */
export function warnCombinations(root = document, { warn = console.warn } = {}) {
  const seen = new WeakSet(), view = (root.ownerDocument || root).defaultView
  let due = 0
  const run = () => {
    due = 0
    for (const item of checkCombinations(root)) {
      if (seen.has(item.element)) continue
      seen.add(item.element)
      warn(`@remixxx/ui ${item.rule}: ${item.message}`, item.element)
    }
  }
  const later = () => { due ||= view.setTimeout(run, 200) }
  const observer = new view.MutationObserver(later)
  observer.observe(root.documentElement || root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'data-look', 'data-track', 'data-tone', 'style'] })
  later()
  return () => { observer.disconnect(); view.clearTimeout(due) }
}

const PARTS = /\.(r-segments|ui-segment-bar|ui-filter-pills|rd-page-tabs|ui-tab-strip|ui-page-bar|ui-page-head)\b/
const LINE = /(^|[;{\s])(border(-bottom|-block-end)?(-width|-style|-color)?|box-shadow)\s*:(?!\s*(0|none|unset|initial|inherit)\s*(!important\s*)?(;|$))[^;}]+/
const RADIUS = /(^|[;{\s])border(-[a-z]+)*-radius\s*:(?!\s*(inherit|unset|initial)\s*(;|$))[^;}]+/

/**
 * Reads the text of a style sheet of a host and returns the rules that restyle a chooser by hand: `{ rule, message, file, line, selector }`.
 * The style sheets of the library itself are not for this check.
 */
export function checkCss(text, file = '') {
  const found = [], clean = text.replace(/\/\*[\s\S]*?\*\//g, gone => gone.replace(/[^\n]/g, ' '))
  const block = /([^{}]+)\{([^{}]*)\}/g
  for (let match; (match = block.exec(clean));) {
    const selector = match[1].trim().replace(/\s+/g, ' ')
    if (selector.startsWith('@') || !PARTS.test(selector)) continue
    const line = clean.slice(0, match.index + match[1].length).split('\n').length
    const add = rule => found.push({ rule, message: RULES[rule], file, line, selector })
    if (RADIUS.test(match[2])) add('hand-radius')
    if (LINE.test(match[2])) add('hand-line')
  }
  return found
}
