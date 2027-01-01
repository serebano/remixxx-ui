// Status strip: one line at the lower edge of a window with the state of its parts, each a button that opens
// the page behind it. One definition on core.js. Styles are in status-strip.css. In a narrow window the engine
// below takes the words of whole parts, in a set order, and then whole parts: nothing is cut in the middle.
import { dom } from './core.js'
import { held } from './held-key.js'
import { actionData, cls, rootRef, typedOf } from './spinner.js'

const share = value => Math.min(1, Math.max(0, Number(value) || 0))

function segment(p, h, item) {
  const typed = typedOf(item), tone = item.tone || 'neutral', meter = item.fraction != null, locked = !(p.onOpen || item.onPress) || item.disabled === true
  // A bar says it all until its part runs short: then the dot comes back.
  const dot = item.dot ?? !(meter && tone === 'neutral')
  return h('button', {
    key: item.id, type: 'button', className: 'ui-strip-part', 'data-part': item.id, 'data-tone': tone, 'data-end': item.end ? '' : undefined, ...(typed ? actionData(typed.action, typed.args) : null),
    tabIndex: 0, disabled: locked, 'aria-label': item.name || item.title + ', ' + item.detail,
    onClick: event => { if (locked || event?.detail > 1) return; item.onPress?.(event); typed ? p.onOpen?.(item.id, typed) : p.onOpen?.(item.id) },
  },
  dot ? h('span', { key: 'd', className: 'ui-strip-dot', 'aria-hidden': 'true' }) : null,
  h('span', { key: 't', className: 'ui-strip-title' }, item.title),
  meter ? h('span', { key: 'm', className: 'ui-strip-meter', 'aria-hidden': 'true', style: { '--ui-strip-share': String(share(item.fraction)) } }) : null,
  h('span', { key: 'v', className: 'ui-strip-detail' }, item.detail))
}

export function view(p, h, self) {
  const parts = p.segments || [], lead = parts.filter(item => !item.end), end = parts.filter(item => item.end)
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-strip', p), role: 'group', 'aria-label': p.label, onKeyDown: held },
    h('div', { key: ' lead', className: 'ui-strip-lead' }, lead.map(item => segment(p, h, item))),
    end.map(item => segment(p, h, item)))
}

/** How long a part keeps its place in a narrow strip: the higher, the later it gives way. `keep` of the part says it;
    else a part at the far edge stays longest, then the first part, then a part that warns, then the others. */
const weight = (item, first) => Number.isFinite(item.keep) ? item.keep : item.end ? 3 : first ? 2 : item.tone === 'caution' || item.tone === 'critical' ? 1 : 0

/**
 * What each part shows in `room`: 'full', 'short' (without its words) or 'away'. Nothing is ever cut in the middle.
 * The parts give way one by one, the least kept first and of equals the one nearer the start: first each loses its
 * words, and only when every part is short do parts leave, in the same order. The last part never leaves.
 * @param {{ full: number, short: number, keep: number }[]} parts their widths with and without the words
 */
export function fitParts(parts, room) {
  const state = parts.map(() => 'full'), order = parts.map((part, i) => i).sort((a, b) => parts[a].keep - parts[b].keep || a - b)
  const width = i => state[i] === 'full' ? parts[i].full : state[i] === 'short' ? parts[i].short : 0
  let sum = parts.reduce((all, part) => all + part.full, 0)
  for (const next of ['short', 'away']) for (const i of next === 'away' ? order.slice(0, -1) : order) {
    if (sum <= room) return state
    sum -= width(i)
    state[i] = next
    sum += width(i)
  }
  return state
}

function make(self) {
  let el, watch
  function fit() {
    if (!el?.isConnected) return
    const view = el.ownerDocument.defaultView, parts = [...el.querySelectorAll('.ui-strip-part')], items = self.props.segments || []
    const lead = items.filter(item => !item.end), ordered = [...lead, ...items.filter(item => item.end)]
    // Measured whole, each at the width of its own words.
    el.dataset.fit = 'measure'
    for (const part of parts) delete part.dataset.fit
    const css = view.getComputedStyle(el), room = el.clientWidth - parseFloat(css.paddingInlineStart) - parseFloat(css.paddingInlineEnd)
    if (!(room > 0)) { delete el.dataset.fit; return } // hidden, or an engine without layout: the styles alone decide
    const sizes = parts.map((part, i) => {
      const full = part.getBoundingClientRect().width, words = part.querySelector('.ui-strip-detail')
      const gap = words ? words.getBoundingClientRect().width + parseFloat(view.getComputedStyle(words).marginInlineStart) : 0
      return { full, short: full - gap, keep: weight(ordered[i] || {}, i === 0 && lead.length > 0) }
    })
    // Half a pixel of rounding is no reason to take the words of a part.
    const state = fitParts(sizes, room + .5)
    parts.forEach((part, i) => {
      if (state[i] !== 'full') part.dataset.fit = state[i]
      // Its words stay one pointer rest away.
      if (state[i] === 'short' && ordered[i]) part.title = ordered[i].title + ': ' + ordered[i].detail
      else part.removeAttribute('title')
    })
    el.dataset.fit = 'on'
  }
  return {
    attach(root) {
      el = root
      const Observer = root.ownerDocument.defaultView?.ResizeObserver
      if (Observer) (watch = new Observer(fit)).observe(root)
      return () => { watch?.disconnect(); watch = el = null }
    },
    commit: fit,
  }
}

export const definition = { view, make }
export const statusStrip = /* @__PURE__ */ dom(definition)
