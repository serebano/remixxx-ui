// One definition per component, two forms. A definition is { view, make?, defaults? }:
//   view(props, h, self)  pure markup through h, in React's dialect: className, tabIndex, aria-*, data-*,
//                         style as an object of strings, onClick-style handlers, key, ref.
//   make(self)            optional engine for what must be imperative (scrolling, dragging, typing). It runs
//                         once per instance and touches no DOM: { handle?, attach?(el) => detach, commit?() }.
//                         self is { props, el, id, dom, render(), flush() }, and the view reads the engine as self.e.
// dom(definition) gives a factory whose element has update, signal and dispose. react(definition, React)
// gives a component that React renders and updates itself, on the server too. Nothing here imports React.
import './held-key.js'
const SVG = 'http://www.w3.org/2000/svg'
const NAMES = { className: 'class', tabIndex: 'tabindex', htmlFor: 'for', strokeWidth: 'stroke-width', strokeOpacity: 'stroke-opacity', stopColor: 'stop-color' }
const EVENTS = { focus: 'focusin', blur: 'focusout', change: 'input', doubleclick: 'dblclick' }
const NONE = {}
let ids = 0

/** The DOM form of h. It only describes: elements are made and changed by the factory. */
export function h(tag, props, ...kids) {
  return { t: tag, p: props || NONE, k: kids, el: null, n: null }
}

// One listener per element and event type. It reads the handler when the event arrives.
function relay(event) {
  this._on[event.type]?.(event)
}
function setProp(el, key, value, old) {
  if (key === 'key' || key === 'ref') return
  if (key === 'style') {
    for (const name in value) if (!old || old[name] !== value[name]) name[0] === '-' ? el.style.setProperty(name, value[name]) : el.style[name] = value[name]
    for (const name in old) if (!value || !(name in value)) name[0] === '-' ? el.style.removeProperty(name) : el.style[name] = ''
  } else if (key[0] === 'o' && key[1] === 'n') {
    let type = key.slice(2).toLowerCase()
    type = EVENTS[type] || type
    if (!el._on) el._on = {}
    if (!(type in el._on)) el.addEventListener(type, relay)
    el._on[type] = value
  } else if (key === 'value' || key === 'checked') el[key] = value
  else {
    const data = key[4] === '-', name = NAMES[key] || key
    if (value == null || (value === false && !data)) el.removeAttribute(name)
    else el.setAttribute(name, value === true && !data ? '' : value)
  }
}
// Children as a flat list of descriptions, nodes and strings.
function flat(kids, out) {
  if (!out) {
    let clean = true
    for (const kid of kids) if (typeof kid !== 'string' && (!kid || typeof kid !== 'object' || Array.isArray(kid))) { clean = false; break }
    if (clean) return kids
    out = []
  }
  for (const kid of kids) {
    if (kid == null || kid === false || kid === true) continue
    if (Array.isArray(kid)) flat(kid, out)
    else out.push(typeof kid === 'object' ? kid : String(kid))
  }
  return out
}
const nodeOf = (kid, doc) => typeof kid === 'string' ? doc.createTextNode(kid) : kid.t ? create(kid, doc) : kid
function create(v, doc, svg) {
  svg = svg || v.t === 'svg'
  const el = v.el = svg ? doc.createElementNS(SVG, v.t) : doc.createElement(v.t), kids = v.k = flat(v.k), nodes = v.n = []
  for (const key in v.p) setProp(el, key, v.p[key])
  for (const kid of kids) nodes.push(el.appendChild(typeof kid === 'string' ? doc.createTextNode(kid) : kid.t ? create(kid, doc, svg && v.t !== 'foreignObject') : kid))
  // A ref may hand back what undoes it, as in React: that is called when the element is dropped, in place of ref(null).
  const undo = v.p.ref?.(el)
  if (typeof undo === 'function') v.u = undo
  return el
}
// Content that leaves is disposed, as the contracts promise for what a container holds.
function drop(kid) {
  if (typeof kid === 'string') return
  if (!kid.t) return void kid.dispose?.()
  if (kid.u) kid.u()
  else kid.p.ref?.(null)
  for (const inner of kid.k) drop(inner)
}
const keyOf = kid => typeof kid === 'string' ? undefined : kid.t ? kid.p.key : kid
const same = (a, b) => typeof a === 'string' ? typeof b === 'string' : a.t ? a.t === b.t && a.p.key === b.p.key : a === b

function keep(a, b, i, j) {
  const x = a.k[i], y = b.k[j]
  b.n[j] = a.n[i]
  if (typeof y === 'string') { if (x !== y) a.n[i].data = y } else if (y.t) patch(x, y)
}
function patch(a, b) {
  // A view that hands back the description it gave before says that nothing under it changed.
  if (a === b) return
  const el = b.el = a.el, old = a.p, next = b.p
  if (a.u) b.u = a.u
  if (old !== next) {
    for (const key in next) if (old[key] !== next[key] || key === 'value' || key === 'checked') setProp(el, key, next[key], old[key])
    for (const key in old) if (!(key in next)) setProp(el, key, key === 'style' ? NONE : undefined, old[key])
  }
  const from = a.k, nodes = a.n, to = b.k = flat(b.k), out = b.n = new Array(to.length), doc = el.ownerDocument
  let start = 0, endA = from.length, endB = to.length
  while (start < endA && start < endB && same(from[start], to[start])) keep(a, b, start, start++)
  while (endA > start && endB > start && same(from[endA - 1], to[endB - 1])) keep(a, b, --endA, --endB)
  if (start === endA && start === endB) return
  // What is left in the middle: match by key or node, then by tag in order. Nothing that stays is moved.
  const keyed = new Map, loose = []
  for (let i = start; i < endA; i++) {
    const key = keyOf(from[i])
    key === undefined ? loose.push(i) : keyed.set(key, i)
  }
  let at = 0
  for (let j = start; j < endB; j++) {
    const y = to[j], key = keyOf(y)
    let i
    if (key !== undefined) { i = keyed.get(key); if (i !== undefined && same(from[i], y)) keyed.delete(key); else i = undefined }
    else for (let n = at; n < loose.length; n++) if (loose[n] >= 0 && same(from[loose[n]], y)) { i = loose[n]; loose[n] = -1; if (n === at) at++; break }
    if (i === undefined) out[j] = nodeOf(y, doc)
    else keep(a, b, i, j)
  }
  for (const i of keyed.values()) { drop(from[i]); nodes[i].remove() }
  for (const i of loose) if (i >= 0) { drop(from[i]); nodes[i].remove() }
  for (let j = endB - 1, after = endB < to.length ? out[endB] : null; j >= start; after = out[j--]) {
    if (out[j].parentNode !== el || out[j].nextSibling !== after) el.insertBefore(out[j], after)
  }
}

function fill(def, options, base) {
  const props = { ...base }
  for (const key in options) {
    if (options[key] !== undefined) props[key] = options[key]
    else if (def.defaults && key in def.defaults) props[key] = def.defaults[key]
    else delete props[key]
  }
  return props
}

/** The DOM factory of a definition. `update` changes in place, and several calls in one task give one change. */
export function dom(def) {
  return options => {
    const stop = new AbortController
    const self = { props: fill(def, options, def.defaults), el: null, id: 'ui-' + (++ids).toString(36), dom: true, e: null, render, flush }
    const engine = self.e = def.make?.(self)
    let tree = def.view(self.props, h, self), queued = false, dead = false
    function flush() {
      if (!queued || dead) return
      queued = false
      const next = def.view(self.props, h, self)
      patch(tree, next)
      tree = next
      engine?.commit?.()
    }
    function render() {
      if (queued || dead) return
      queued = true
      queueMicrotask(flush)
    }
    const el = self.el = create(tree, document)
    const detach = engine?.attach?.(el)
    engine?.commit?.()
    return Object.assign(el, engine?.handle, {
      update(next) {
        let changed = false
        for (const key in next) if (!Object.is(next[key], self.props[key])) changed = true
        if (!changed) return
        self.props = fill(def, next, self.props)
        render()
      },
      signal: stop.signal,
      dispose() {
        if (dead) return
        dead = true
        detach?.()
        stop.abort()
        drop(tree)
      },
    })
  }
}

const setRef = (ref, el) => { if (typeof ref === 'function') ref(el); else if (ref) ref.current = el }
/**
 * The React form of a definition: pass the React module. Without an engine the view is the component.
 * With one, the instance is created once in state, and attaching happens in a layout effect, so a
 * StrictMode or Activity tear-down only detaches. `ref` gives the root element with the engine's handle.
 * An engine asks for a render through a store React reads synchronously, so a scroll event and the
 * rows it brings in reach the screen in the same frame.
 */
export function react(def, React) {
  const merge = props => {
    const next = def.defaults ? { ...def.defaults } : {}
    for (const key in props) if (props[key] !== undefined && key !== 'ref') next[key] = props[key]
    return next
  }
  if (!def.make) return props => def.view(def.defaults ? { ...def.defaults, ...props } : props, React.createElement, null)
  return function Component(props) {
    const id = React.useId(), next = merge(props)
    const [{ self }, again] = React.useState(() => {
      const listeners = new Set
      const it = { props: next, el: null, id, dom: false, e: null, version: 0, ref: props.ref, again: null, render() { it.version++; if (listeners.size) for (const fn of listeners) fn(); else it.again?.({ self: it }) }, flush() {} }
      it.subscribe = fn => (listeners.add(fn), () => listeners.delete(fn))
      it.read = () => it.version
      // The view puts this on its root element. React calls it with the element, and with null when it leaves.
      it.root = el => {
        if (el) Object.assign(el, it.e.handle)
        setRef(it.ref, it.el = el)
      }
      it.e = def.make(it)
      return { self: it }
    })
    React.useSyncExternalStore(self.subscribe, self.read, self.read)
    React.useLayoutEffect(() => {
      // React subscribes to the store after the first paint. A change before that goes through the state, which React applies before it paints.
      self.again = again
      return self.e.attach?.(self.el)
    }, [self])
    React.useLayoutEffect(() => {
      if (self.ref !== props.ref) { setRef(self.ref, null); setRef(self.ref = props.ref, self.el) }
      self.props = next
      self.e.commit?.()
    })
    return def.view(next, React.createElement, self)
  }
}
