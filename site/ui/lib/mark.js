import { dom } from './core.js'
import { cls } from './spinner.js'

// The shape of the Dock icon (assets/mark/Mark.svg): four arms with round ends,
// cut by a ring around the dot. Each arm is drawn along x and turned to its corner.
const width = 8, reach = 45, ring = 21, inner = Math.sqrt(ring * ring - width * width)
const arms = [45, 135, 225, 315].map(degrees => {
  const c = Math.cos(degrees * Math.PI / 180), s = Math.sin(degrees * Math.PI / 180)
  const at = (x, y) => `${+(x * c - y * s).toFixed(3)} ${+(x * s + y * c).toFixed(3)}`
  return `M${at(inner, -width)}L${at(reach, -width)}A${width} ${width} 0 0 1 ${at(reach, width)}L${at(inner, width)}A${ring} ${ring} 0 0 0 ${at(inner, -width)}Z`
}).join('')

// The outer SVG boxes rotate around their centres. Keep the viewBox and the
// nodes stable through changes of size, theme and state.
function view(p, h, self) {
  const label = p.label?.trim()
  const box = { width: p.size, height: p.size, viewBox: '-64 -64 128 128', 'aria-hidden': 'true' }
  const layer = () => h('svg', box, h('path', { d: arms, fill: 'currentColor' }))
  return h('span', {
    ref: self.root, id: p.id, className: cls('ui-mark', p), 'data-component': 'Mark', 'data-state': p.state,
    role: label ? 'img' : undefined, 'aria-label': label || undefined, 'aria-hidden': label ? undefined : 'true',
  }, layer(), layer(), layer(), h('svg', box, h('circle', { r: 13.5 })))
}

const step = 80, layerTime = 700
const ease = 'cubic-bezier(.22, 1.2, .36, 1)'
const rotate = degrees => `rotate(${degrees}deg)`
const angles = [30, 60, 90]

function make(self) {
  let state, layers, dot, motion, fade, holding, timer
  let active = []

  function clear() {
    if (holding) clearTimeout(timer)
    holding = false
    for (const animation of active) {
      animation.onfinish = null
      animation.cancel()
    }
    active = []
  }

  function play(el, frames, duration, delay = 0, easing = 'linear') {
    const animation = el.animate(frames, { duration, delay, easing, fill: 'both' })
    active.push(animation)
    if (el.ownerDocument.hidden) animation.pause()
    return animation
  }

  function land() {
    clear()
    const landing = play(dot, fade ? { opacity: [0, 1] } : {
      opacity: [0, 1], transform: ['scale(0)', 'scale(1)'],
    }, fade ? 260 : 320, 0, fade ? 'linear' : 'cubic-bezier(.3, 1.7, .5, 1)')
    landing.onfinish = () => {
      clear()
      dot.style.opacity = ''
      if (state === 'working') open()
      else dot.ownerDocument.removeEventListener('visibilitychange', visibility)
    }
  }

  // At 90 degrees the third x is already home. The other two catch up
  // clockwise. Read the latest state at the seam, never rewind a layer.
  function close() {
    clear()
    fade = motion?.matches
    for (let i = 0; i < 2; i++) {
      if (fade) {
        layers[i].style.transform = rotate(angles[i])
        play(layers[i], { opacity: [1, 0] }, 260)
      } else play(layers[i], { transform: [rotate(angles[i]), rotate(90)] }, layerTime, step * i, ease)
    }
    active.at(-1).onfinish = () => {
      for (const layer of layers) layer.style.transform = ''
      if (state === 'working') open(true)
      else land()
    }
  }

  // Give the fully open star a quiet interval between turns. No compositor
  // frames here. A stop request skips the wait and starts closing at once.
  function hold() {
    holding = true
    const delay = self.props.size < 32 ? 5000 : 350
    if (!dot.ownerDocument.hidden) timer = setTimeout(close, delay)
  }

  function open(repeat = false) {
    clear()
    fade = motion?.matches
    dot.style.opacity = '0'
    if (!repeat) {
      play(dot, fade ? { opacity: [1, 0] } : {
        opacity: [1, 0], transform: ['scale(1)', 'scale(0)'],
      }, fade ? 260 : 180, 0, fade ? 'linear' : 'cubic-bezier(.2, .8, .3, 1)')
    }
    for (let i = 2; i >= 0; i--) {
      if (fade) {
        if (i === 2) continue
        layers[i].style.transform = rotate(angles[i])
        play(layers[i], { opacity: [0, 1] }, 260)
      } else play(layers[i], { transform: [rotate(0), rotate(angles[i])] }, layerTime, step * (2 - i), ease)
    }
    active.at(-1).onfinish = () => state === 'working' ? hold() : close()
  }

  function visibility() {
    const hidden = dot.ownerDocument.hidden
    if (holding) {
      clearTimeout(timer)
      if (!hidden) hold()
      return
    }
    for (const animation of active) {
      if (animation.playState === 'finished') continue
      if (hidden) animation.pause()
      else animation.play()
    }
  }

  return {
    attach(el) {
      const doc = el.ownerDocument
      motion = doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')
      layers = Array.from(el.children)
      dot = layers.pop()
      return () => {
        doc.removeEventListener('visibilitychange', visibility)
        clear()
        dot.style.opacity = ''
        for (const layer of layers) layer.style.transform = ''
        state = undefined
      }
    },
    commit() {
      const initial = state === undefined
      if (state === self.props.state) return
      state = self.props.state
      if (holding && state !== 'working') return close()
      if (active.length || state === 'rest' || !dot.animate) return
      dot.ownerDocument.addEventListener('visibilitychange', visibility)
      if (initial && state === 'done') {
        dot.style.opacity = '0'
        close()
      } else open()
    },
  }
}

export const definition = { view, make, defaults: { size: 32, state: 'rest' } }
export const mark = /* @__PURE__ */ dom(definition)
