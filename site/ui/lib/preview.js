// Preview: the frame of a running page, numbered pins over it and a card that stays beside a point.
// Three definitions on core.js. The frame draws its pins and its card with the views of the other two.
// Styles are in preview.css.
import { dom } from './core.js'
import { labelsFor } from './labels.js'
import { cls, rootRef } from './spinner.js'

const px = n => n + 'px'
const at = (x, y) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px)'

/** A pin through h: a button with `press`, a picture with a name, else the bare number. `more` are attributes of its place. */
export function pinMark(h, p, press, more) {
  const look = p.look === 'ready' ? undefined : p.look
  if (press) return h('button', { type: 'button', tabIndex: 0, ...more, className: cls('ui-pin', p), 'data-look': look, 'aria-label': p.name, onClick: press }, String(p.n))
  return h('span', { ...more, className: cls('ui-pin', p), 'data-look': look, 'data-size': 'small', role: p.name ? 'img' : undefined, 'aria-label': p.name }, String(p.n))
}
function pinView(p, h, self) {
  return pinMark(h, p, p.onPress, { ref: rootRef(p, self), id: p.id })
}
export const pinDefinition = { view: pinView, defaults: { look: 'ready' } }
export const pin = /* @__PURE__ */ dom(pinDefinition)

/**
 * Puts a card beside the rectangle `a` inside a room of `room.width` by `room.height`, all in the points of the
 * card's container: right of it, else below, else above, else over it. It never leaves the room.
 */
export function placeCard(el, a, room, gap = 8) {
  const w = el.offsetWidth, h = el.offsetHeight, inside = (v, max) => Math.max(0, Math.min(v, max))
  let x = a.x, y = a.y, side = 'inside'
  if (a.x + a.width + gap + w <= room.width) { x = a.x + a.width + gap; side = 'right' }
  else if (a.y + a.height + gap + h <= room.height) { y = a.y + a.height + gap; side = 'below' }
  else if (a.y - gap - h >= 0) { y = a.y - gap - h; side = 'above' }
  else y = room.height - h
  // An anchor that left the room takes the card to the nearest edge, never out.
  x = inside(x, room.width - w)
  y = inside(y, room.height - h)
  const to = at(x, y)
  if (el.style.transform !== to) el.style.transform = to
  if (el.dataset.side !== side) el.dataset.side = side
}
/** The card through h. `close` runs on Escape. It is hidden until placeCard has put it somewhere. */
export function cardView(h, p, more) {
  return h('div', {
    ...more, className: cls('ui-anchor-card', p), role: 'group', 'aria-label': p.label,
    // Escape that ends an input method's word is not for the card. React keeps isComposing on the native event.
    onKeyDown: event => { if (event.key === 'Escape' && !event.defaultPrevented && !(event.nativeEvent || event).isComposing && p.onClose) { event.preventDefault(); p.onClose() } },
  }, p.content)
}
export const cardDefinition = {
  view: (p, h, self) => cardView(h, p, { ref: self.root, id: p.id }),
  make(self) {
    let el = null, sizes = null, seen = null
    // The room is the box the card is placed in: its nearest positioned ancestor. It is known once the card is shown.
    const place = () => {
      const room = el?.offsetParent
      if (!room) return
      if (room !== seen) {
        const watch = sizes
        if (seen) watch.unobserve(seen)
        seen = room
        // In the next frame: a box around the card cannot be added to the report of its own size that is being given.
        requestAnimationFrame(() => { if (el && sizes === watch && seen === room) watch.observe(room) })
      }
      if (self.props.anchor) placeCard(el, self.props.anchor, { width: room.clientWidth, height: room.clientHeight }, self.props.gap)
    }
    return {
      attach(node) {
        el = node
        sizes = new ResizeObserver(place)
        sizes.observe(node)
        return () => { sizes.disconnect(); el = seen = null }
      },
      commit: place,
    }
  },
  defaults: { gap: 8 },
}
export const anchorCard = /* @__PURE__ */ dom(cardDefinition)

function make(self) {
  let root = null, said = '', sizes = null, card = null, last = null
  const part = name => root?.querySelector(':scope > .ui-preview-bed' + (name ? ' ' + name : ''))
  const e = {
    // The scale of the page and its height in its own points. Before the first size: as it is.
    k: 1, tall: 0, drawn: '',
    place() {
      const fit = part('.ui-preview-fit')
      // In a hidden pane the page is nowhere.
      if (!fit || !part().clientWidth) return null
      const r = fit.getBoundingClientRect(), p = self.props
      return { x: r.x, y: r.y, width: r.width, height: r.height, scale: e.k, pageWidth: p.width, pageHeight: e.tall }
    },
    report() {
      if (!root?.isConnected) return
      const now = e.place(), key = now ? Object.values(now).join() : 'none'
      if (key === said) return
      said = key
      self.props.onPlace?.(now)
    },
    measure() {
      const bed = part(), p = self.props
      if (!bed?.clientWidth || p.place != null) return e.report()
      const style = getComputedStyle(bed), pad = name => parseFloat(style['padding' + name]) || 0
      const k = Math.min(1, Math.max(1, bed.clientWidth - pad('Left') - pad('Right')) / p.width)
      // Without a height of its own the page takes the room that is left under the toolbar, above its caption.
      const caption = part('.ui-preview-caption'), under = caption ? caption.offsetHeight + (parseFloat(getComputedStyle(caption).marginTop) || 0) : 0
      const tall = p.height || Math.max(1, Math.floor((bed.clientHeight - pad('Top') - pad('Bottom') - under) / k))
      if (k !== e.k || tall !== e.tall) {
        e.k = k; e.tall = tall; self.render(); self.flush()
      }
      // React draws the new scale a moment later and commits again: until then the box on screen is the old one.
      if (e.drawn !== e.k + ' ' + e.tall) return
      const next = p.card ? part('.ui-anchor-card') : null
      if (next !== card) { if (card) sizes.unobserve(card); if (card = next) sizes.observe(card) }
      // An element that is gone leaves the card, and what is typed in it, where it was.
      last = p.card ? p.card.rect || last || { x: 0, y: 0, width: 0, height: 0 } : null
      if (card) placeCard(card, scaled(last, e.k), { width: p.width * e.k, height: e.tall * e.k }, p.card.gap)
      e.report()
    },
    attach(el) {
      root = el
      sizes = new ResizeObserver(e.measure)
      const bed = part(), doc = el.ownerDocument, stop = new AbortController, quiet = { passive: true, signal: stop.signal }
      sizes.observe(bed)
      // The bed scrolls a page that is taller than it: the place of the page moved.
      bed.addEventListener('scroll', e.report, quiet)
      // So did a scroll of anything around the frame, or a window that only moved it.
      doc.addEventListener('scroll', event => { if (event.target.contains(root)) e.report() }, { ...quiet, capture: true })
      doc.defaultView.addEventListener('resize', e.report, quiet)
      return () => { sizes.disconnect(); stop.abort(); root = card = null; said = '' }
    },
    commit() { e.measure() },
    handle: {
      place: () => e.place(),
      measure: () => e.measure(),
    },
  }
  return e
}
const scaled = (r, k) => ({ x: r.x * k, y: r.y * k, width: r.width * k, height: r.height * k })
const box = r => ({ transform: at(r.x, r.y), inlineSize: px(Math.round(r.width)), blockSize: px(Math.round(r.height)) })

function view(p, h, self) {
  const e = self.e, k = e.k, tall = e.tall || p.height || 600, words = labelsFor(p.labels)
  e.drawn = k + ' ' + e.tall
  const wide = p.width * k, high = tall * k, percent = Math.round(k * 100)
  // Only what is in view of the page has a mark.
  const seen = r => r && r.y + r.height > 0 && r.y < tall && r.x + r.width > 0 && r.x < p.width
  const pins = (p.pins || []).filter(pin => pin.look !== 'gone' && seen(pin.rect))
  const off = p.place != null
  return h('section', { ref: self.root, id: p.id, className: cls('ui-preview', p), 'aria-label': p.label },
    p.toolbar != null ? h('div', { key: 'bar', className: 'ui-preview-bar' }, p.toolbar) : null,
    p.above != null ? h('div', { key: 'above', className: 'ui-preview-above' }, p.above) : null,
    h('div', { key: 'bed', className: 'ui-preview-bed', 'data-place': off ? '' : undefined, 'data-fixed': p.height ? '' : undefined },
      off ? h('div', { key: 'place', className: 'ui-preview-place' }, p.place) : [
        h('div', { key: 'fit', className: 'ui-preview-fit', style: { inlineSize: px(wide), blockSize: px(high) } },
          h('div', { key: 'page', className: 'ui-preview-page', style: { inlineSize: px(p.width), blockSize: px(tall), transform: k < 1 ? 'scale(' + k + ')' : 'none' } }, p.page),
          h('div', { key: 'marks', className: 'ui-preview-marks', 'aria-hidden': 'true' },
            pins.map(pin => h('span', { key: pin.id, className: 'ui-preview-ring', style: box(scaled(pin.rect, k)) })),
            seen(p.outline?.rect) ? h('span', { key: ' outline', className: 'ui-preview-outline', 'data-low': p.outline.rect.y * k < 20 ? '' : undefined, style: box(scaled(p.outline.rect, k)) },
              p.outline.tag ? h('span', { className: 'ui-preview-tag' }, p.outline.tag) : null) : null),
          // After the page in the Tab order, in the order the host gives them.
          pins.map(pin => pinMark(h, pin, () => p.onPin?.(pin.id), {
            key: pin.id, style: { transform: at(Math.max(0, Math.min((pin.rect.x + pin.rect.width) * k - 4, wide - 24)), Math.max(0, pin.rect.y * k - 20)) },
          })),
          p.card ? cardView(h, p.card, { key: ' card' }) : null),
        h('p', { key: 'caption', className: 'ui-preview-caption' }, percent < 100 ? words.shownAt(p.caption, percent) : p.caption),
      ]))
}

export const definition = { view, make }
export const previewFrame = /* @__PURE__ */ dom(definition)
