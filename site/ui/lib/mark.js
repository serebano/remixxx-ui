import { dom } from './core.js'

// At rest the mark is the Dock icon (assets/mark/Mark.svg): four thick arms with
// round ends, cut by a ring around the dot. That outline is drawn filled, as there.
const thick = 16, thin = 7, reach = 45, ring = 21, inner = Math.sqrt(ring * ring - thick * thick / 4)
const point = (degrees, x, y = 0) => {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
  return `${+(x * c - y * s).toFixed(3)} ${+(x * s + y * c).toFixed(3)}`
}
const corners = [45, 135, 225, 315]
const outline = corners.map(at => `M${point(at, inner, -8)}L${point(at, reach, -8)}A8 8 0 0 1 ${point(at, reach, 8)}L${point(at, inner, 8)}A${ring} ${ring} 0 0 0 ${point(at, inner, -8)}Z`).join('')
// In motion each of three layers is one x of lines, which can grow thin. Open, they
// stand 30 degrees apart as twelve thin rays, as in the spinner of macOS.
const arms = corners.map(at => `M${point(at, 12)}L${point(at, reach)}`).join('')
// Everything but the ring. The circle runs against the square, so no fill rule is needed.
const outside = `M-64-64h128v128h-128ZM${ring} 0a${ring} ${ring} 0 1 0-${2 * ring} 0a${ring} ${ring} 0 1 0 ${2 * ring} 0Z`

// The outer SVG boxes turn around their centres. Keep the viewBox and the
// nodes stable through changes of size, theme and state.
/** The five drawings of the mark: three x of lines for motion, the filled outline of rest and the dot. `cut` names the ring. */
export function drawing(h, size, cut) {
  const box = { width: size, height: size, viewBox: '-64 -64 128 128', 'aria-hidden': 'true' }
  const ray = { strokeLinecap: 'round', clipPath: `url("#${cut}")` }
  const layer = first => h('svg', { key: first ? 'a' : undefined, ...box },
    first && h('clipPath', { id: cut }, h('path', { d: outside })),
    h('path', { d: arms, stroke: 'currentColor', strokeWidth: thick, style: ray }))
  return [layer(true), layer(), layer(), h('svg', box, h('path', { d: outline, fill: 'currentColor' })), h('svg', box, h('circle', { r: 13.5 }))]
}

function view(p, h, self) {
  const label = p.label?.trim()
  return h('span', {
    ref: self.root, id: p.id, className: p.className ? 'ui-mark ' + p.className : 'ui-mark', 'data-component': 'Mark', 'data-state': p.state,
    role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true',
  }, ...drawing(h, p.size, self.id + '-ring'))
}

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
// Opening, the arms grow thin first and then fan out. Closing, the rays gather
// thin and grow thick as they meet, so no frame shows thick arms side by side.
const slim = 240, lead = 110, spread = 600, join = 460, swell = 360, closed = 600, overlap = 110
const turn = 1050, tick = 180, low = .3, fadeTime = 150
const fanOut = 'cubic-bezier(.3, 1.3, .4, 1)', gather = 'cubic-bezier(.55, 0, .25, 1)', onward = 'cubic-bezier(.3, .5, .25, 1)'
const spring = 'cubic-bezier(.3, 1.7, .5, 1)'
const lag = [1 / 3, 2 / 3, 0]
const light = [
  { opacity: 1, easing: 'cubic-bezier(.25, .6, .5, 1)' },
  { opacity: low, offset: .8, easing: 'cubic-bezier(.4, 0, .6, 1)' },
  { opacity: 1 },
]
// Below 32 px the light walks in steps, as in that spinner: lit, half, low.
const levels = [1, .58, low]
const rotate = degrees => `rotate(${+degrees.toFixed(2)}deg)`
const px = width => +width.toFixed(2) + 'px'

function make(self) {
  let state, root, layers, still, dot, motion, css
  let phase = 'rest', endless = false, walk, away = false, heard = false, asleep = false, api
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
    if (state === 'working') open()
    else hear()
  }

  // Reduced motion: the whole mark fades out, changes its pose unseen and fades in.
  function swap(open, then) {
    play(root, { opacity: [1, 0] }, { duration: fadeTime }).onfinish = () => {
      pose(open)
      clear()
      play(root, { opacity: [0, 1] }, { duration: fadeTime }).onfinish = then
    }
  }

  // The three x close like a fan on the one that is home, and the dot lands as they grow thick.
  function close() {
    const from = layers.map(now), moving = phase === 'opening'
    const seen = moving ? parseFloat(css?.(dot).opacity) || 0 : 0
    clear()
    phase = 'closing'
    if (motion?.matches) return swap(false, rest)
    const arrive = closed + 180
    layers.forEach((layer, i) => {
      const { angle, opacity, width } = from[i]
      play(layer, { transform: [rotate(angle), rotate(90)] }, { duration: join, easing: moving ? onward : gather })
      play(layer.lastChild, { strokeWidth: [px(width), px(thick)] }, { duration: swell, delay: closed - swell, easing: 'cubic-bezier(.45, 0, .4, 1)' })
      // Once they lie on each other, two of the three leave, so the edge is that of one x.
      play(layer, i < 2
        ? { opacity: [opacity, 1, 1, 0], offset: [0, 200 / arrive, closed / arrive, 1] }
        : { opacity: [opacity, 1] }, { duration: i < 2 ? arrive : 200 })
    })
    // A dot that was still leaving goes on leaving, then comes back with the others.
    const wait = closed - overlap, whole = wait + 360
    play(dot, { opacity: [seen, 0, 0, 1], offset: [0, 120 / whole, wait / whole, 1], easing: ['linear', 'linear', spring] }, { duration: whole })
    play(dot, { transform: ['scale(.2)', 'scale(1)'] }, { duration: 360, delay: wait, easing: spring }).onfinish = rest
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
    const then = () => {
      pose(true)
      state === 'working' || state === 'intro' ? work() : close()
    }
    if (motion?.matches) return swap(true, then)
    pose(true)
    play(dot, { opacity: [1, 0], transform: ['scale(1)', 'scale(.2)'] }, { duration: 170, easing: 'cubic-bezier(.4, 0, .8, .4)' })
    let last
    layers.forEach((layer, i) => {
      play(layer.lastChild, { strokeWidth: [px(thick), px(thin)] }, { duration: slim, easing: 'cubic-bezier(.3, .6, .4, 1)' })
      last = play(layer, { transform: [rotate(0), rotate(angles[i])] }, { duration: spread, delay: lead, easing: fanOut })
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
  }

  function wake() {
    const quiet = idle()
    hear()
    if (walk) quiet ? retire(walk) : enlist(walk)
    for (const animation of active) {
      if (animation.playState === 'finished') continue
      if (quiet) animation.pause()
      else animation.play()
    }
  }

  return api = {
    attach(el) {
      const doc = el.ownerDocument, win = doc.defaultView
      motion = win?.matchMedia?.('(prefers-reduced-motion: reduce)')
      css = win?.getComputedStyle && (node => win.getComputedStyle(node))
      root = el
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
      }
    },
    commit() {
      const initial = state === undefined
      if (state === self.props.state) return
      state = self.props.state
      if (!dot.animate) return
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
// is made and stops it when it leaves the page. Each gets its own ring, so one in a hidden place cuts no other.
const working = new WeakMap
let rings = 0
/** The ref of a waiting mark drawn with `drawing`: it moves while it is in the page. */
export function waiting(el) {
  if (!el || working.has(el) || !el.animate) return working.get(el)
  const size = +el.firstChild.getAttribute('width') || 16, ring = 'ui-ring-' + (++rings).toString(36)
  const self = { props: { size, state: 'working' }, loose: true }, engine = make(self)
  el.querySelector('clipPath').id = ring
  for (const path of el.querySelectorAll('path[stroke]')) path.style.clipPath = `url("#${ring}")`
  const detach = engine.attach(el)
  const leave = () => {
    if (!working.delete(el)) return
    detach()
  }
  leave.to = state => {
    self.props = { size, state }
    engine.commit()
  }
  working.set(el, leave)
  engine.commit()
  return leave
}
/** Ends or starts the work of a waiting mark that stays in the page: `done` gathers the rays into the one x. */
export const settle = (el, state) => working.get(el)?.to(state)
export const mark = /* @__PURE__ */ dom(definition)
