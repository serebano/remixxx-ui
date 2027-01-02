import { dom } from './core.js'

// At rest the mark is the Dock icon (assets/mark/Mark.svg, and its Model and Studio palettes): four thick arms with round ends, cut by a ring
// around the dot. The arms are as thick as the dot is wide. That outline is drawn filled, as there.
const thick = 22, thin = 7, extent = 53, ring = 17.5, dotR = thick / 2, half = thick / 2, tip = extent - half, inner = Math.sqrt(ring * ring - half * half)
const point = (degrees, x, y = 0) => {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
  return `${+(x * c - y * s).toFixed(3)} ${+(x * s + y * c).toFixed(3)}`
}
const corners = [45, 135, 225, 315]
const outline = corners.map(at => `M${point(at, inner, -half)}L${point(at, tip, -half)}A${half} ${half} 0 0 1 ${point(at, tip, half)}L${point(at, inner, half)}A${ring} ${ring} 0 0 0 ${point(at, inner, -half)}Z`).join('')
// In motion each of three layers is one x of lines, which can grow thin. Open, they stand 30 degrees apart as
// twelve thin rays, as in the spinner of macOS. A line of any width ends at the same outer edge: its length
// is a dash that follows its width.
const start = 6, arms = corners.map(at => `M${point(at, start)}L${point(at, extent - thin / 2)}`).join('')
const dash = width => +(extent - width / 2 - start).toFixed(2) + 'px 100px'
// Everything but the ring. The circle runs against the square, so no fill rule is needed.
const outside = `M-64-64h128v128h-128ZM${ring} 0a${ring} ${ring} 0 1 0-${2 * ring} 0a${ring} ${ring} 0 1 0 ${2 * ring} 0Z`
/** The measures of the still mark in its box of 128: the arms are as thick as the dot is wide. */
export const shape = { stroke: thick, dot: dotR, hole: ring, extent, thin }

// The outer SVG boxes turn around their centres. Keep the viewBox and the
// nodes stable through changes of size, theme and state.
/** The five drawings of the mark: three x of lines for motion, the filled outline of rest and the dot. `cut` names the ring. */
export function drawing(h, size, cut) {
  const box = { width: size, height: size, viewBox: '-64 -64 128 128', 'aria-hidden': 'true' }
  const ray = { strokeLinecap: 'round', strokeDasharray: dash(thick), clipPath: `url("#${cut}")` }
  const layer = first => h('svg', { key: first ? 'a' : undefined, ...box },
    first && h('clipPath', { id: cut }, h('path', { d: outside })),
    h('path', { d: arms, stroke: 'currentColor', strokeWidth: thick, style: ray }))
  return [layer(true), layer(), layer(), h('svg', box, h('path', { d: outline, fill: 'currentColor' })), h('svg', box, h('circle', { r: dotR }))]
}

// The calligraphic x: the earlier mark, kept as a creative alternative. It is never the app icon or the spinner
// unless a host chooses it, and it does not move. One drawing for every tone and shape, and a bolder one for small sizes.
const INK = '#111014', IVORY = '#fff9f3', ROSE = '#ff2056'
const STROKE = ['M13 22H27C47 22 57 35 66 48C46 48 45 73 31 92Q21 106 6 106L34 64Z', 'M11 21H27C47 21 57 34 66 46C46 46 45 73 31 92Q21 107 5 107L32 64Z']
// The app icon in the palette of each app: ground, arms, dot, edge. One drawing, three files in assets/mark.
const APPS = { remixxx: ['#fff', INK, ROSE, '#000'], model: [INK, IVORY, ROSE, '#fff'], studio: [ROSE, INK, IVORY, '#fff'] }
/** The app icon as the text of an SVG file, and the name of that file in assets/mark. Remixxx stands on white, Model on ink, Studio on rose. */
export function appIcon(app = 'remixxx') {
  const id = APPS[app] ? app : 'remixxx', [ground, arms, dot, edge] = APPS[id]
  return {
    name: id === 'remixxx' ? 'Mark.svg' : 'Mark-' + id + '.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <title>Remixxx</title>
  <rect x="100" y="100" width="824" height="824" rx="184" fill="${ground}"/>
  <rect x="104" y="104" width="816" height="816" rx="180" fill="none" stroke="${edge}" stroke-opacity=".1" stroke-width="8"/>
  <g transform="translate(512 512) scale(4.8)">
    <path transform="rotate(45)" fill="${arms}" d="M-11-42a11 11 0 0 1 22 0V-11h31a11 11 0 0 1 0 22H11v31a11 11 0 0 1-22 0V11h-31a11 11 0 0 1 0-22h31Z"/>
    <circle r="17.5" fill="${ground}"/>
    <circle r="11" fill="${dot}"/>
  </g>
</svg>
`,
  }
}
// tile, x, dot
const TONES = { ink: [INK, IVORY, ROSE], ivory: [IVORY, INK, ROSE], rose: [ROSE, INK, IVORY], mono: [INK, IVORY, IVORY] }
const CORNER = { rounded: 29, square: 0, circle: 64, maskable: 0 }
const GLYPH = { ink: 'dark', ivory: 'light', rose: 'rose' }
/** The parts of one calligraphic drawing. Without a shape the x stands alone in one colour: ink, ivory, rose, or that of the text. */
function art(tone = 'ink', shape = 'rounded', small = false) {
  const tile = shape in CORNER, [back, x, dot] = TONES[tone] || TONES.ink
  const alone = tone === 'mono' || tone === 'current' ? 'currentColor' : back
  return {
    name: (tile ? (TONES[tone] ? tone : 'ink') + '-' + shape : 'glyph-' + (GLYPH[tone] || tone)) + (small ? '-small' : ''),
    back: tile ? back : undefined, corner: CORNER[shape], fill: tile ? x : alone, dot: tile ? dot : tone === 'current' ? ROSE : alone,
    scale: shape === 'maskable' ? '0.6873' : small ? '0.90' : '0.87', stroke: STROKE[+small], r: small ? 11.5 : 10,
  }
}
/**
 * The calligraphic alternative as the text of an SVG file, and the name of that file in assets/mark/calligraphic.
 * `small` is the bolder drawing for 16 and 24 px.
 */
export function calligraphic({ tone, shape, small } = {}) {
  const a = art(tone, shape, small)
  return {
    name: a.name + '.svg',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
${a.back ? `  <rect width="128" height="128" rx="${a.corner}" fill="${a.back}"/>\n` : ''}  <g transform="translate(64 64) scale(${a.scale}) translate(-64 -64)" fill="${a.fill}">
    <path d="${a.stroke}"/>
    <path transform="rotate(180 64 64)" d="${a.stroke}"/>
    <circle cx="64" cy="64" r="${a.r}" fill="${a.dot}"/>
  </g>
</svg>`,
  }
}

function view(p, h, self) {
  const label = p.label?.trim()
  if (p.art === 'calligraphic') {
    const a = art(p.tone, p.shape, p.size <= 24)
    return h('span', {
      ref: self.root, id: p.id, className: p.className ? 'ui-mark ' + p.className : 'ui-mark', 'data-component': 'Mark', 'data-art': 'calligraphic',
      role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true',
    }, h('svg', { width: p.size, height: p.size, viewBox: '0 0 128 128', 'aria-hidden': 'true' },
      a.back && h('rect', { width: 128, height: 128, rx: a.corner, fill: a.back }),
      h('g', { transform: `translate(64 64) scale(${a.scale}) translate(-64 -64)`, fill: a.fill },
        h('path', { d: a.stroke }), h('path', { transform: 'rotate(180 64 64)', d: a.stroke }), h('circle', { cx: 64, cy: 64, r: a.r, fill: a.dot }))))
  }
  return h('span', {
    ref: self.root, id: p.id, className: p.className ? 'ui-mark ' + p.className : 'ui-mark', 'data-component': 'Mark', 'data-state': p.state,
    role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true',
  }, ...drawing(h, p.size, self.id + '-ring'))
}

/**
 * The times of every waiting mark, in milliseconds. `delay`: work shorter than this shows no mark at all.
 * `hold`: how long the finished icon stands before a mark that leaves is taken away. `fade`: how long what takes its place fades in.
 */
export const timing = { delay: 300, hold: 120, fade: 120 }
// Marks made in the same turn wait on one timer. It is cleared when none of them is left.
let batch
function later(fn) {
  if (!batch) {
    const list = batch = { live: 0, all: [] }
    list.timer = setTimeout(() => { for (const entry of list.all) entry.fn?.() }, timing.delay)
    queueMicrotask(() => { batch = undefined })
  }
  const list = batch, entry = { fn }
  list.all.push(entry)
  list.live++
  return () => {
    if (!entry.fn) return
    entry.fn = null
    if (!--list.live) clearTimeout(list.timer)
  }
}
const engines = new WeakMap

// One clock for every small mark that works, so a hundred of them are one timer. It stops with the last one.
const walkers = new Set
let clock
function beat() {
  clock = walkers.size ? setTimeout(beat, tick) : undefined
  for (const walk of walkers) walk()
}
function enlist(walk) {
  walkers.add(walk)
  if (clock === undefined) clock = setTimeout(beat, tick)
}
function retire(walk) {
  if (walkers.delete(walk) && !walkers.size) clock = void clearTimeout(clock)
}
// One observer for a window: a mark that is scrolled away or in something hidden does no work.
const watchers = new WeakMap
function watch(win, el, seen) {
  if (!win?.IntersectionObserver) return () => {}
  let watcher = watchers.get(win)
  if (!watcher) {
    const told = new WeakMap
    const observer = new win.IntersectionObserver(entries => { for (const entry of entries) told.get(entry.target)?.(entry.isIntersecting) })
    watchers.set(win, watcher = { observer, told })
  }
  watcher.told.set(el, seen)
  watcher.observer.observe(el)
  return () => { watcher.told.delete(el); watcher.observer.unobserve(el) }
}

// Every layer turns clockwise and never back: the third makes a quarter turn
// and is an x again. While the mark works nothing turns. Each x is lit in its
// turn and fades until it is lit again, so the light walks around the rays.
const angles = [30, 60, 90]
// The wave goes round in `turn`. The closing takes `closed` in all: the lines run together, grow thick in the
// same movement as they become one x, and the dot lands with a small overshoot. Opening from the icon is short.
const turn = 620, tick = Math.round(turn / 3), low = .25, fadeTime = 150
const join = 270, bright = 90, swell = [120, 350], land = 215, closed = 400
const slim = 160, spread = 200, dotOut = 120
const inOut = 'cubic-bezier(.65, 0, .35, 1)', fanOut = 'cubic-bezier(.2, .7, .3, 1)'
const lag = [1 / 3, 2 / 3, 0]
// A light falls evenly to `low` in four fifths of a turn and is lit again at once.
const light = [{ opacity: 1 }, { opacity: low, offset: .8 }, { opacity: low }]
// Below 32 px the light walks in three steps a turn: the same wave, read at its thirds.
const levels = [1, +(1 - (1 - low) * 1.25 / 3).toFixed(2), +(1 - (1 - low) * 2.5 / 3).toFixed(2)]
const rotate = degrees => `rotate(${+degrees.toFixed(2)}deg)`
const px = width => +width.toFixed(2) + 'px'
const span = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)))
const ease = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2
const over = x => x ? 1 + 2.9 * (x - 1) ** 3 + 1.9 * (x - 1) ** 2 : 0
// The growth of a line from `from` to the full width, and the landing of the dot, as points of their curves.
const SAMPLES = 12
function swelling(from) {
  const strokeWidth = [], strokeDasharray = []
  for (let n = 0; n <= SAMPLES; n++) {
    const t = swell[0] + (swell[1] - swell[0]) * n / SAMPLES, k = over(span(t, swell[0], swell[1])) * .55 + ease(span(t, swell[0], swell[1] - 20)) * .45
    const width = from + (thick - from) * k
    strokeWidth.push(px(width))
    strokeDasharray.push(dash(width))
  }
  return { strokeWidth, strokeDasharray }
}
function landing(seen) {
  const frames = [{ offset: 0, opacity: seen, transform: 'scale(.2)' }, { offset: .15, opacity: 0, transform: 'scale(.2)' }, { offset: land / closed - .001, opacity: 0, transform: 'scale(0)' }]
  for (let n = 0; n <= SAMPLES; n++) frames.push({ offset: +((land + (closed - land) * n / SAMPLES) / closed).toFixed(4), opacity: 1, transform: `scale(${+over(n / SAMPLES).toFixed(4)})` })
  return frames
}

function make(self) {
  let state, root, layers, still, dot, motion, css
  let phase = 'rest', endless = false, walk, away = false, heard = false, asleep = false, api, waiters = []
  // Those who wait for the icon to stand are told once, also when nothing can be seen.
  const stand = () => { const told = waiters; waiters = []; for (const tell of told) tell() }
  const active = new Set()
  // Nothing moves in a hidden page or out of sight: animations wait and the clock is left.
  const idle = () => away || root.ownerDocument.hidden
  // The page is heard only by a mark that moves and can be seen, so one that left the page unseen holds nothing.
  function hear() {
    const on = phase !== 'rest' && !away
    if (on === heard) return
    heard = on
    root.ownerDocument[on ? 'addEventListener' : 'removeEventListener']('visibilitychange', wake)
  }

  function clear() {
    if (walk) retire(walk)
    walk = undefined
    for (const animation of active) {
      animation.onfinish = null
      animation.cancel()
    }
    active.clear()
  }

  // Animations hold their last frame until the next seam writes the pose and clears them.
  function play(el, frames, timing) {
    const animation = el.animate(frames, { easing: 'linear', fill: 'both', ...timing })
    active.add(animation)
    if (idle()) animation.pause()
    return animation
  }

  // The still pose between movements, written on the elements. The pose of rest is no
  // style at all: the filled outline shows and the layers of lines are hidden (mark.css).
  function pose(open) {
    still.style.visibility = open ? 'hidden' : ''
    layers.forEach((layer, i) => {
      layer.style.visibility = open ? 'visible' : ''
      layer.style.transform = open ? rotate(angles[i]) : ''
      layer.style.opacity = open ? '1' : ''
      layer.style.willChange = ''
      layer.lastChild.style.strokeWidth = open ? px(thin) : ''
      layer.lastChild.style.strokeDasharray = dash(open ? thin : thick)
    })
    dot.style.opacity = open ? '0' : ''
  }

  // Where a layer is on the screen at this moment, also in the middle of a movement.
  function now(layer, i) {
    const shown = css?.(layer), open = phase !== 'rest'
    const matrix = /matrix\(([^,]+),([^,]+)/.exec(shown?.transform)
    const opacity = parseFloat(shown?.opacity), width = parseFloat(css?.(layer.lastChild).strokeWidth)
    return {
      angle: matrix ? Math.atan2(+matrix[2], +matrix[1]) * 180 / Math.PI : open ? angles[i] : 0,
      opacity: opacity >= 0 ? opacity : 1,
      width: width > 0 ? width : open ? thin : thick,
    }
  }

  function rest() {
    pose(false)
    clear()
    phase = 'rest'
    if (state === 'working') return open()
    hear()
    stand()
  }

  // Reduced motion: the whole mark fades out, changes its pose unseen and fades in.
  function swap(open, then) {
    play(root, { opacity: [1, 0] }, { duration: fadeTime }).onfinish = () => {
      pose(open)
      clear()
      play(root, { opacity: [0, 1] }, { duration: fadeTime }).onfinish = then
    }
  }

  // The three x run together on the one that is home, grow thick as they meet, and the dot lands.
  function close() {
    const from = layers.map(now), moving = phase === 'opening'
    const seen = moving ? parseFloat(css?.(dot).opacity) || 0 : 0
    clear()
    phase = 'closing'
    if (motion?.matches) return swap(false, rest)
    layers.forEach((layer, i) => {
      const { angle, opacity, width } = from[i]
      play(layer, { transform: [rotate(angle), rotate(90)] }, { duration: join, easing: inOut })
      play(layer, { opacity: [opacity, 1] }, { duration: bright })
      play(layer.lastChild, swelling(width), { duration: swell[1] - swell[0], delay: swell[0] })
    })
    // A dot that was still leaving goes on leaving, then lands.
    play(dot, landing(seen), { duration: closed }).onfinish = rest
  }

  // Light the x one after another. A light that plays once ends where the endless one goes on.
  function work(carry) {
    clear()
    phase = 'working'
    endless = state === 'working'
    if (endless && self.props.size < 32) return steps(carry)
    layers.forEach((layer, i) => {
      const lit = play(layer, light, {
        duration: turn, delay: carry ? 0 : lag[i] * turn, iterationStart: carry ? (1 - lag[i]) % 1 : 0,
        iterations: endless ? Infinity : 1 - lag[i],
      })
      if (!endless && !lag[i]) lit.onfinish = () => state === 'working' ? work(true) : close()
    })
  }

  // The small mark stands beside an answer for a long time. A timer moves its light
  // and no animation runs, so between two steps the page draws nothing.
  function steps(carry) {
    const lit = carry ? [-2, -1, 0] : [0, 0, 0]
    let n = 0
    const show = () => layers.forEach((layer, i) => { layer.style.opacity = levels[Math.min(n - lit[i], 2)] })
    walk = () => {
      // A mark that a view drew and the page dropped has no one to stop it: it stops itself.
      if (self.loose && !root.isConnected) return sleep()
      lit[n++ % 3] = n
      show()
    }
    for (const layer of layers) layer.style.willChange = 'opacity'
    show()
    if (!idle()) enlist(walk)
  }

  function open() {
    clear()
    phase = 'opening'
    // A waiting mark comes from nothing: it is thin lines at work at once.
    if (self.loose) {
      pose(true)
      return work()
    }
    const then = () => {
      pose(true)
      state === 'working' || state === 'intro' ? work() : close()
    }
    if (motion?.matches) return swap(true, then)
    pose(true)
    // From the icon: the dot leaves, the arms grow thin and fan out, all within `spread`.
    play(dot, { opacity: [1, 0], transform: ['scale(1)', 'scale(.2)'] }, { duration: dotOut, easing: 'cubic-bezier(.4, 0, .8, .4)' })
    let last
    layers.forEach((layer, i) => {
      play(layer.lastChild, { strokeWidth: [px(thick), px(thin)], strokeDasharray: [dash(thick), dash(thin)] }, { duration: slim, easing: 'cubic-bezier(.3, .6, .4, 1)' })
      last = play(layer, { transform: [rotate(0), rotate(angles[i])] }, { duration: spread, easing: fanOut })
    })
    last.onfinish = then
  }

  // Everything stops and nothing is held. The mark is still watched, so it starts again if it comes back into view.
  function sleep() {
    pose(false)
    clear()
    phase = 'rest'
    hear()
    state = undefined
    asleep = true
    stand()
  }

  function wake() {
    const quiet = idle()
    hear()
    if (quiet) stand()
    if (walk) quiet ? retire(walk) : enlist(walk)
    for (const animation of active) {
      if (animation.playState === 'finished') continue
      if (quiet) animation.pause()
      else animation.play()
    }
  }

  return api = {
    attach(el) {
      // The alternative drawing is a picture: it has no layers and no motion.
      if (el.dataset.art) return () => {}
      const doc = el.ownerDocument, win = doc.defaultView
      motion = win?.matchMedia?.('(prefers-reduced-motion: reduce)')
      css = win?.getComputedStyle && (node => win.getComputedStyle(node))
      root = el
      engines.set(el, api)
      layers = Array.from(el.children)
      dot = layers.pop()
      still = layers.pop()
      const unwatch = watch(win, el, seen => {
        if (self.loose && !el.isConnected) return asleep || sleep()
        if (asleep) {
          if (!seen) return
          asleep = away = false
          return api.commit()
        }
        if (away === !seen) return
        away = !seen
        wake()
      })
      return () => {
        unwatch()
        sleep()
        asleep = away = false
        engines.delete(el)
      }
    },
    /** Resolves when the icon stands: at once at rest, in a hidden page or out of sight. */
    stood: () => new Promise(done => phase === 'rest' || idle() ? done() : waiters.push(done)),
    /** Whether something of the motion can be seen now. */
    moving: () => phase !== 'rest' && !idle(),
    /** The icon stands for a moment, on an animation that draws nothing, so many at once need no timer. */
    hold: () => new Promise(done => {
      waiters.push(done)
      play(root, { opacity: [1, 1] }, { duration: timing.hold }).onfinish = () => { clear(); stand() }
    }),
    idle,
    commit() {
      const initial = state === undefined
      if (state === self.props.state) return
      state = self.props.state
      if (!dot?.animate) return
      if (phase === 'rest') {
        if (state === 'rest') return
        if (!initial || state !== 'done') { open(); return hear() }
        phase = 'working'
        hear()
        pose(true)
        close()
      } else if (phase === 'working') {
        if (state !== 'working' && (endless || state !== 'intro')) close()
      } else if (phase === 'opening' && state !== 'working' && state !== 'intro' && !motion?.matches) close()
    },
  }
}

export const definition = { view, make, defaults: { size: 32, state: 'rest' } }

// The mark that a view draws for waiting has no instance of its own: its element starts the motion when it
// is made and ends it when the view drops it. Each gets its own ring, so one in a hidden place cuts no other.
const working = new WeakMap, leaving = new WeakMap
let rings = 0
const markOf = el => el?.matches?.('.ui-mark') ? el : el?.querySelector?.('.ui-mark')
// What says that the work did not complete: then the mark leaves without the icon.
const FAILED = '[data-mark-end="none"], [data-state="error"], [data-state="failed"], [data-state="cancelled"], [data-state="stopped"], [data-tone="error"], [data-tone="failed"], [aria-invalid="true"]'
// An empty sign such as a tick: it takes the very place of the mark, so it waits for the icon.
const SIGN = 'svg, img, i, .ui-icon'
const HELD = 'a, button, input, select, textarea, [tabindex], [role=status], [role=alert], [aria-live]'

/**
 * The ref of a waiting mark drawn with `drawing`. Work shorter than `timing.delay` shows nothing. A mark that was
 * seen and whose work ends forms the icon where it stood, out of the flow, over what the view put there: that is
 * seen and answers at once. Only an empty sign in its place waits behind it.
 */
// The marks that views dropped and made in this turn. Once the views have finished their change, a new mark that
// stands in the part of a seen one that left goes on for it: no second delay, and no closing of the first.
let round
function changes() {
  if (!round) {
    const now = round = { left: [], come: [] }
    queueMicrotask(() => {
      round = undefined
      for (const mark of now.come) {
        if (!mark.live()) continue
        const near = around(mark.el.parentNode), old = now.left.find(drop => drop.seen && !drop.by && drop.gone() && [...drop.near].some(node => near.has(node)))
        if (old) { old.by = mark; mark.now() }
      }
      for (const drop of now.left) if (drop.gone()) drop.by ? drop.end() : depart(drop.from, drop.leave)
    })
  }
  return round
}
const around = el => { const all = new Set; for (let node = el, i = 0; node?.parentNode && node !== node.ownerDocument?.body && i < 4; node = node.parentNode, i++) all.add(node); return all }
export function waiting(el) {
  if (!el) return
  const had = working.get(el)
  if (had) { had.back(); return had }
  if (!el.animate) return
  const size = +el.firstChild.getAttribute('width') || 16, ring = 'ui-ring-' + (++rings).toString(36)
  const self = { props: { size, state: 'working' }, loose: true }, engine = make(self)
  el.querySelector('clipPath').id = ring
  for (const path of el.querySelectorAll('path[stroke]')) path.style.clipPath = `url("#${ring}")`
  let detach, left = false
  const show = () => {
    detach ||= engine.attach(el)
    engine.commit()
  }
  el.setAttribute('data-wait', '')
  let early = later(() => {
    early = undefined
    el.removeAttribute('data-wait')
    if (self.props.state === 'working') show()
  })
  const end = () => {
    if (!working.delete(el)) return
    early?.()
    detach?.()
    el.removeAttribute('data-wait')
  }
  // The view dropped the mark. What happens next is known once the view has finished its change.
  const leave = () => {
    if (left || !working.has(el)) return
    left = true
    const seen = leave.seen()
    changes().left.push({ seen, from: place(el, seen), near: seen ? around(el.parentNode) : undefined, leave, end, gone: () => left })
  }
  leave.back = () => { left = false }
  leave.end = end
  leave.seen = () => !early && !!detach && engine.moving()
  leave.to = state => {
    self.props = { size, state }
    if (!early && (detach || state === 'working')) show()
  }
  working.set(el, leave)
  changes().come.push({ el, live: () => !left && !!early && working.get(el) === leave && el.isConnected, now() {
    early()
    early = undefined
    el.removeAttribute('data-wait')
    show()
  } })
  // A new mark takes the place of one that is still leaving there.
  queueMicrotask(() => { for (let node = el, i = 0; node && i < 3; node = node.parentNode, i++) leaving.get(node.parentNode)?.() })
  return leave
}

// Where the mark stood, before the view takes it out: up to the third element around it.
function place(el, seen) {
  const chain = []
  for (let node = el, i = 0; node.parentNode && i < 3; node = node.parentNode, i++) {
    chain.push({ node, parent: node.parentNode, next: node.nextSibling, kids: new Set(node.parentNode.childNodes),
      box: seen && node.getBoundingClientRect ? { rect: node.getBoundingClientRect(), width: node.offsetWidth, height: node.offsetHeight } : undefined })
  }
  return { el, chain }
}
// Out of the flow and exactly where it stood: its own size, moved back by what the new content shifted it.
function put(root, box) {
  if (!box?.rect.width || !box.width) return
  root.style.width = box.width + 'px'
  root.style.height = box.height + 'px'
  const now = root.getBoundingClientRect(), scale = box.rect.width / box.width
  const x = (box.rect.left - now.left) / scale, y = (box.rect.top - now.top) / scale
  if (x || y) root.style.translate = `${+x.toFixed(2)}px ${+y.toFixed(2)}px`
}
// Only a mark, or a mark in wrappers that hold nothing else. The spinner of the library counts with its name.
function alone(el, root) {
  for (let node = el; node !== root; node = node.parentNode) {
    for (const other of node.parentNode.childNodes) {
      if (other === node || node.parentNode === root && root.matches('.ui-spinner')) continue
      if (other.nodeType === 1 || other.data?.trim()) return false
    }
  }
  return true
}
function depart({ el, chain }, own) {
  const at = chain.find(step => !step.node.parentNode), root = at?.node, home = at?.parent
  const failed = node => node?.matches?.(FAILED)
  if (!at || !home.isConnected || !own.seen() || !alone(el, root) || failed(home) || failed(home.parentNode)) return own.end()
  const arrived = [...home.children].filter(node => !at.kids.has(node))
  if (arrived.some(failed)) return own.end()
  // It stands again where it stood, as a picture only. Its words and its role left with the work.
  for (const other of [...root.childNodes]) if (root !== el && !other.contains(el)) other.remove()
  for (const name of ['role', 'id', 'aria-label', 'aria-live']) root.removeAttribute(name)
  root.setAttribute('aria-hidden', 'true')
  home.insertBefore(root, at.next?.parentNode === home ? at.next : null)
  // An empty sign in its place waits behind it until the icon has stood. Everything else that arrived is seen and
  // answers now: the mark forms the icon over it, out of the flow, and takes no click.
  const before = root.previousElementSibling, after = root.nextElementSibling
  const next = [before, after].find(node => node && arrived.includes(node))
  const glyph = next && !root.matches('[data-area]') && next.matches(SIGN) && !next.textContent.trim() && !next.matches(HELD) && !next.querySelector(HELD)
  const behind = glyph ? next : undefined
  const over = !behind && arrived.length > 0
  // With reduced motion nothing plays over content: the mark is gone at once.
  if (over && el.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    root.remove()
    return own.end()
  }
  root.setAttribute('data-leaving', over ? 'over' : '')
  behind?.setAttribute('data-behind-mark', '')
  if (over) put(root, at.box)
  let gone = false
  const away = () => {
    if (gone) return
    gone = true
    if (leaving.get(home) === away) leaving.delete(home)
    root.remove()
    if (behind?.hasAttribute('data-behind-mark')) {
      behind.removeAttribute('data-behind-mark')
      if (behind.isConnected && !behind.ownerDocument.hidden) behind.animate?.({ opacity: [0, 1] }, { duration: timing.fade })
    }
    own.end()
  }
  leaving.get(home)?.()
  leaving.set(home, away)
  finish(el).then(away)
}

/** Ends or starts the work of a mark that stays in the page. With `done` the promise resolves when the icon stands. */
export function settle(el, state) {
  const own = working.get(markOf(el))
  own?.to(state)
  return state === 'done' && own ? finished(el) : Promise.resolve()
}
/** Resolves when the mark in or at `el` stands as the icon: at once at rest, in a hidden page, out of sight or once removed. */
export const finished = el => engines.get(markOf(el))?.stood() ?? Promise.resolve()
/**
 * The end of a mark that then leaves: the rays gather into the icon, it stands for `timing.hold`, and the promise
 * resolves. At once when nothing was seen, or with `completed` false: a failure, a cancel and a stop show no icon.
 */
export async function finish(el, completed = true) {
  const root = markOf(el), engine = engines.get(root)
  if (!engine || !completed || !engine.moving()) return
  const own = working.get(root)
  if (own) own.to('done')
  else root.update?.({ state: 'done' })
  await engine.stood()
  if (engines.get(root) === engine && root.isConnected && !engine.idle()) await engine.hold()
}
export const mark = /* @__PURE__ */ dom(definition)
