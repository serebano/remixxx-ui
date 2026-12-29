// Pane group. One definition on core.js. The view is flat: panes, separators and tab contents are children
// of the group, kept in the order they first appeared, and each gets its rectangle as left, top, width and
// height. A rectangle is a share of the group plus pixels (`calc(30% + 1px)`), so it needs no measured
// size: the server can write it and the browser resizes the panes itself. The engine owns dragging, keys,
// the tabs of the strips inside and the drop marker. The React component is in react-shell.js, the styles
// in pane-group.css.
import { dom } from './core.js'
import { idPart, panelId } from './tab-panel.js'

const NONE = {}, LINE = 1, STEP = 8, PAGE = 40, ROW = 'var(--ui-toolbar, 46px)'
const gone = node => node.kind === 'pane' ? !!node.collapsed : node.children.every(gone)
const add = (a, b) => a + b
// A length as [share of the group, pixels].
const css = ([a, b]) => {
  a = Math.round(a * 1e6) / 1e4
  b = Math.round(b * 100) / 100
  return !a ? b + 'px' : !b ? a + '%' : `calc(${a}% + ${b}px)`
}
const box = (x, y, w, h) => ({ left: css(x), top: css(y), width: css(w), height: css(h) })
function find(node, kind, id) {
  if (node.kind === kind && node.id === id) return node
  if (node.kind === 'split') for (const child of node.children) {
    const hit = find(child, kind, id)
    if (hit) return hit
  }
}
// The layout with one node replaced. Everything that does not change keeps its object.
function swap(node, kind, id, change) {
  if (node.kind === kind && node.id === id) return change(node)
  if (node.kind === 'pane') return node
  let changed = false
  const children = node.children.map(child => {
    const next = swap(child, kind, id, change)
    if (next !== child) changed = true
    return next
  })
  return changed ? { ...node, children } : node
}
const edgeLeaf = (node, last) => node.kind === 'pane' ? node.id : edgeLeaf(node.children[last ? node.children.length - 1 : 0], last)
// The IDs that stay keep their place and new ones come at the end, so no element ever moves in the document.
function keep(list, ids) {
  const next = new Set(ids), stay = list.filter(id => next.delete(id))
  return stay.concat([...next])
}

/**
 * Where everything lies. W and H are the size of the group, 0 while unknown: then shares are applied as
 * given, and limits and stacking wait. `stacked` holds the splits the last pass showed stacked, which the
 * minimum of a nested split depends on.
 */
function solve(layout, W, H, limit, rule, stacked) {
  const panes = new Map, seps = new Map, splits = new Map, order = [], now = new Set, edge = new Map
  const paneMin = (id, axis) => {
    const min = limit(id).min
    return (typeof min === 'object' ? min?.[axis] : min) || 0
  }
  const least = (node, axis) => {
    if (gone(node)) return 0
    if (node.kind === 'pane') return paneMin(node.id, axis)
    const mins = node.children.map(child => least(child, axis))
    return (node.axis === 'x' && stacked.has(node.id) ? 'y' : node.axis) === axis ? mins.reduce(add, (mins.length - 1) * LINE) : Math.max(...mins)
  }
  let sig = ''
  const walk = (node, x, y, w, h) => {
    if (node.kind === 'pane') {
      const pane = { off: !!node.collapsed, x, y, w, h, css: box(x, y, w, h) }
      order.push(node.id)
      panes.set(node.id, pane)
      sig += node.id + (pane.off ? '-' : '+') + pane.css.left + pane.css.top + pane.css.width + pane.css.height
      return
    }
    const kids = node.children, n = kids.length
    const stack = node.axis === 'x' && W > 0 && w[0] * W + w[1] < rule(node.id).stackBelow
    if (stack) now.add(node.id)
    const axis = stack ? 'y' : node.axis, G = axis === 'x' ? W : H, len = axis === 'x' ? w : h
    const room = [len[0], len[1] - (n - 1) * LINE], live = kids.map(kid => !gone(kid)), A = G > 0 ? Math.max(0, room[0] * G + room[1]) : 0
    let total = 0, count = 0
    for (let i = 0; i < n; i++) if (live[i]) { total += +node.sizes[i] || 0; count++ }
    const share = live.map((on, i) => !on ? 0 : total > 0 ? (+node.sizes[i] || 0) / total : 1 / count)
    // Limits: a child that would pass its minimum or maximum gets that size in pixels, and the others share the rest.
    const fixed = new Array(n).fill(-1)
    let mins = null, maxes = null, used = 0, free = 0, open = 0
    const tally = () => {
      used = free = open = 0
      for (let i = 0; i < n; i++) if (live[i]) { if (fixed[i] < 0) { free += share[i]; open++ } else used += fixed[i] }
    }
    const rest = i => free > 0 ? share[i] / free : 1 / open
    if (G > 0) {
      mins = kids.map((kid, i) => live[i] ? least(kid, axis) : 0)
      maxes = kids.map((kid, i) => live[i] && kid.kind === 'pane' ? limit(kid.id).max ?? Infinity : Infinity)
      // The shares a drag to the limit leaves are a rounding error away from it, and still fit.
      if (mins.reduce(add, 0) <= A + .01) {
        const most = maxes.reduce(add, 0) < A ? maxes.map(() => Infinity) : maxes
        for (let pass = 0; pass < 2 * n; pass++) {
          tally()
          if (!open) break
          let hit = false
          for (let i = 0; i < n; i++) if (live[i] && fixed[i] < 0 && rest(i) * (A - used) < mins[i] - .01) { fixed[i] = mins[i]; hit = true }
          if (hit) continue
          for (let i = 0; i < n; i++) if (live[i] && fixed[i] < 0 && rest(i) * (A - used) > most[i] + .01) { fixed[i] = most[i]; hit = true }
          if (!hit) break
        }
        tally()
        if (!open && count) fixed[live.lastIndexOf(true)] += A - used
      }
    }
    tally()
    const size = i => !live[i] ? [0, 0] : fixed[i] >= 0 ? [0, fixed[i]] : [room[0] * rest(i), (room[1] - used) * rest(i)]
    const px = G > 0 ? kids.map((kid, i) => { const s = size(i); return s[0] * G + s[1] }) : null
    splits.set(node.id, { axis, px, mins })
    // The pane at the end of the group, and the one next to it: their order in the document need not be this one.
    if (node === layout && axis === 'x') {
      const [end, next] = kids.filter((kid, i) => live[i]).reverse()
      if (end?.kind === 'pane' && next?.kind === 'pane') edge.set(end.id, 'end').set(next.id, 'next')
    }
    let at = axis === 'x' ? x : y
    for (let i = 0; i < n; i++) {
      const s = size(i)
      if (axis === 'x') walk(kids[i], at, y, s, h)
      else walk(kids[i], x, at, w, s)
      at = [at[0] + s[0], at[1] + s[1]]
      if (i === n - 1) break
      // The separator belongs to the neighbour that can fold, or to the one before it.
      const folds = kid => kid.kind === 'pane' && !!limit(kid.id).collapsible
      const side = folds(kids[i + 1]) && !folds(kids[i]) ? 1 : 0, t = i + side, target = kids[t]
      let value = Math.round(share[t] * 100), min = 0, max = 100
      if (px && A > 0) {
        value = Math.round(px[t] / A * 100)
        min = Math.round(mins[t] / A * 100)
        max = Math.round(Math.min(maxes[t], px[i] + px[i + 1] - mins[i + 1 - side]) / A * 100)
      }
      const line = axis === 'x' ? box(at, y, [0, LINE], h) : box(x, at, w, [0, LINE])
      const sep = {
        key: node.id + ':' + i, split: node.id, index: i, axis, side, leaf: edgeLeaf(target, !side), fold: folds(target) ? target.id : undefined,
        now: value, min: Math.min(min, value), max: Math.max(max, value), css: line,
      }
      seps.set(sep.key, sep)
      sig += sep.key + axis + sep.leaf + line.left + line.top + line.width + line.height + sep.now + ',' + sep.min + ',' + sep.max
      at = [at[0], at[1] + LINE]
    }
  }
  walk(layout, [0, 0], [0, 0], [1, 0], [1, 0])
  return { panes, seps, splits, order, stacked: now, sig, paneMin, edge }
}

// What each group in the document would take, so that a group around it leaves those drops alone.
const TAKERS = new WeakMap
const DRAGS = ['ui-dragstart', 'ui-dragmove', 'ui-dragend']
// Asks the host once for each ID and remembers the answer until the settings are read again.
const read = (known, ask) => id => { let value = known.get(id); if (!value) known.set(id, value = ask?.(id) || NONE); return value }

function make(self) {
  let el = null, win = null, observer = null, far = null, hear = null, W = 0, H = 0, drag = null, drop = null, queued = false, seen = '', holds = false, focused = null
  // What the document shows. React can render and throw the result away, so a render only drafts the next state
  // and commit() takes it over.
  let sol = null, shown = null, stacked = new Set, limits = new Map, rules = new Map, settings = [], memo = new Map, order = { panes: [], seps: [], tabs: [] }
  const drafts = new WeakMap, content = new Map, pages = new Map
  // What the strips inside say: tab ID to { pane, on, by, place, node }. `mounted` holds the tabs that were selected once.
  const tabs = new Map, mounted = new Set, lists = new Map, watched = new Set, insets = new Map, last = new Map
  const props = () => self.props
  function compute(p, layout, on) {
    const limit = read(on.limits, p.paneLimits), rule = read(on.rules, p.splitRules)
    let next = solve(layout, W, H, limit, rule, on.stacked)
    // A split that starts or stops being stacked changes the minimums above it: one more pass.
    if (next.stacked.size !== on.stacked.size || [...next.stacked].some(id => !on.stacked.has(id))) next = solve(layout, W, H, limit, rule, next.stacked)
    return next
  }
  // Reads the settings again and solves for the size there is now. The view follows when that changes what is shown.
  function renew() {
    const old = sol
    sol = compute(props(), shown, { limits: limits = new Map, rules: rules = new Map, stacked })
    stacked = sol.stacked
    if (sol.sig !== old.sig) self.render()
    return old
  }

  // Called by the view with the props being rendered: the state that rendering leads to.
  function sync(p) {
    // A layout that arrives during a drag waits for the release, unless one of the two neighbours is gone.
    const d = drag, wait = d && find(p.layout, d.a.kind, d.a.id) && find(p.layout, d.b.kind, d.b.id)
    const next = {
      W, H, shown: wait ? d.base : p.layout, stacked, settings: d ? settings : [p.paneLimits, p.splitRules], memo: new Map(memo),
      // Other settings than before are read at once, during a drag at its end.
      limits: d || p.paneLimits === settings[0] ? limits : new Map, rules: d || p.splitRules === settings[1] ? rules : new Map,
    }
    next.sol = compute(p, next.shown, next)
    next.stacked = next.sol.stacked
    next.order = { panes: keep(order.panes, next.sol.panes.keys()), seps: keep(order.seps, next.sol.seps.keys()), tabs: keep(order.tabs, p.renderPanel ? mounted : []) }
    drafts.set(p, next)
    return next
  }
  // The DOM form asks the host once for each ID, the React form on every render.
  const held = (cache, render, id) => {
    if (!self.dom) return render(id)
    if (!cache.has(id)) cache.set(id, render(id))
    return cache.get(id)
  }
  // What is hidden keeps the rectangle it had, so hiding and showing lay nothing out again.
  const rest = (memo, key, on, style) => {
    if (on || !memo.has(key)) memo.set(key, style)
    return memo.get(key)
  }
  // A tab's content lies in its pane below the tab row, whose height is the token --ui-toolbar, or where the
  // strip's place was measured.
  function place(pane, r) {
    const i = insets.get(pane)
    if (i) return box([r.x[0], r.x[1] + i.l], [r.y[0], r.y[1] + i.t], [r.w[0], r.w[1] - i.l - i.r], [r.h[0], r.h[1] - i.t - i.b])
    return { left: r.css.left, top: `calc(${r.css.top} + ${ROW})`, width: r.css.width, height: `calc(${r.css.height} - ${ROW})` }
  }

  // Is it a separator of this group, not of one inside a pane? The child of the group an element is in, and the pane that child belongs to.
  const mine = node => node.parentNode === el && node.dataset?.sep !== undefined
  const part = node => { while (node && node.parentNode !== el) node = node.parentNode; return node }
  const paneOf = node => {
    const data = part(node)?.dataset
    return !data ? undefined : data.pane ?? (data.tab !== undefined ? tabs.get(data.tab)?.pane : sol.seps.get(data.sep)?.leaf)
  }
  const parts = () => {
    const all = new Map
    for (const node of el.children) {
      const data = node.dataset
      if (data.pane !== undefined) all.set('p' + data.pane, node)
      else if (data.sep !== undefined) all.set('s' + data.sep, node)
      else if (data.tab !== undefined) all.set('t' + data.tab, node)
    }
    return all
  }

  // Reads the tabs from the strips: the DOM is the state, and 'ui-tabs' only says that it changed.
  function scan() {
    queued = false
    if (!el || !props().renderPanel) return
    const next = new Map, places = new Set
    for (const node of el.children) {
      const pane = node.dataset.pane
      if (pane === undefined) continue
      const entry = id => next.get(id) ?? next.set(id, { pane, node, on: false, by: '', place: null }).get(id)
      for (const tab of node.querySelectorAll('[data-tab]')) {
        // A group inside a pane holds the tabs of its own strips.
        if (tab.closest('.ui-pane-group') !== el) continue
        const it = entry(tab.dataset.tab)
        if (tab.classList.contains('ui-tab-place')) { it.on = true; it.place = tab; places.add(tab) }
        else {
          // The tab itself, or the tab inside the element that carries the ID.
          const named = tab.getAttribute('role') === 'tab' ? tab : tab.querySelector('[role="tab"]')
          if (named?.id) it.by = named.id
        }
      }
      // Tabs in an overflow menu have no element: the strip's last event names them.
      for (const [strip, ids] of lists) {
        if (!strip.isConnected || !el.contains(strip)) lists.delete(strip)
        else if (node.contains(strip)) for (const id of ids) entry(id)
      }
    }
    let changed = next.size !== tabs.size
    for (const [id, it] of next) {
      const was = tabs.get(id)
      if (!was || was.pane !== it.pane || was.on !== it.on || was.by !== it.by) changed = true
      if (it.on && !mounted.has(id)) { mounted.add(id); changed = true }
    }
    for (const id of mounted) if (!next.has(id)) { mounted.delete(id); changed = true }
    tabs.clear()
    for (const [id, it] of next) tabs.set(id, it)
    for (const node of watched) if (!places.has(node)) { observer.unobserve(node); watched.delete(node) }
    for (const node of places) if (!watched.has(node)) { observer.observe(node); watched.add(node) }
    for (const pane of insets.keys()) if (![...next.values()].some(it => it.pane === pane && it.place)) { insets.delete(pane); changed = true }
    if (changed) self.render()
  }
  const later = () => { if (!queued) { queued = true; queueMicrotask(scan) } }
  // Only a strip that does not fill its pane needs this. It runs in the observer's turn, when layout is done.
  function measure() {
    const row = parseFloat(win.getComputedStyle(el).getPropertyValue('--ui-toolbar')) || 46
    let changed = false
    for (const it of tabs.values()) {
      if (!it.place) continue
      const a = it.place.getBoundingClientRect(), b = it.node.getBoundingClientRect()
      if (!a.width && !a.height) continue
      const i = { t: a.top - b.top, l: a.left - b.left, r: b.right - a.right, b: b.bottom - a.bottom }, was = insets.get(it.pane)
      if (Math.abs(i.t - row) < .5 && Math.abs(i.l) < .5 && Math.abs(i.r) < .5 && Math.abs(i.b) < .5) { if (was) { insets.delete(it.pane); changed = true } }
      else if (!was || Math.abs(was.t - i.t) + Math.abs(was.l - i.l) + Math.abs(was.r - i.r) + Math.abs(was.b - i.b) > .5) { insets.set(it.pane, i); changed = true }
    }
    if (changed) self.render()
  }
  function onResize(entries) {
    let sized = false, placed = false
    for (const entry of entries) {
      if (entry.target !== el) placed = true
      else if (entry.contentRect.width !== W || entry.contentRect.height !== H) { W = entry.contentRect.width; H = entry.contentRect.height; sized = true }
    }
    if (sized) {
      if (drag) finish(false)
      listen()
      renew()
    }
    if (placed && !drag) measure()
  }

  // What one separator can do: the sizes of its two neighbours in pixels, and how far each may go.
  function grip(key) {
    const sep = sol.seps.get(key), info = sep && sol.splits.get(sep.split)
    if (!info?.px) return null
    const node = find(shown, 'split', sep.split), i = sep.index, a = node.children[i], b = node.children[i + 1], limit = read(limits, props().paneLimits)
    const side = (kid, j) => {
      const pane = kid.kind === 'pane', fold = pane && !!limit(kid.id).collapsible
      return { fold, lock: gone(kid) && !fold, min: pane ? sol.paneMin(kid.id, info.axis) : info.mins[j], max: pane ? limit(kid.id).max ?? Infinity : Infinity }
    }
    return { node, i, axis: info.axis, px: info.px, a0: info.px[i], total: info.px[i] + info.px[i + 1], a: side(a, i), b: side(b, i + 1) }
  }
  // The layout with the first neighbour `want` pixels long. Only a drag folds and unfolds. null: nothing changes.
  function shape(g, want, folding) {
    const { node, i, total } = g, kids = node.children, before = kids[i], after = kids[i + 1]
    let a = want, offA = !!before.collapsed, offB = !!after.collapsed
    if (g.a.lock) a = 0
    else if (g.b.lock) a = total
    else if (!folding && (gone(before) || gone(after))) return null
    else if (folding && g.a.fold && a < g.a.min / 2) { a = 0; offA = true }
    else if (folding && g.b.fold && total - a < g.b.min / 2) { a = total; offB = true }
    else {
      let lo = Math.max(g.a.min, total - g.b.max), hi = Math.min(g.a.max, total - g.b.min)
      // Both cannot hold: the minimums come before the maximums, and without room for them any size will do.
      if (lo > hi) { lo = g.a.min; hi = total - g.b.min }
      if (lo > hi) { lo = 0; hi = total }
      a = Math.max(lo, Math.min(hi, a))
      offA = offB = false
    }
    const flips = (before.kind === 'pane' && !!before.collapsed !== offA) || (after.kind === 'pane' && !!after.collapsed !== offB)
    if (!flips && Math.abs(a - g.a0) < .01) return null
    const children = !flips ? kids : kids.map((kid, j) => j === i && kid.kind === 'pane' ? { ...kid, collapsed: offA } : j === i + 1 && kid.kind === 'pane' ? { ...kid, collapsed: offB } : kid)
    // Shares follow what is seen. A folded pane keeps the share it returns to, and the others share the rest.
    const px = g.px.slice(), all = node.sizes.reduce((sum, value) => sum + (+value || 0), 0) || 1
    px[i] = a
    px[i + 1] = total - a
    let away = 0, seenPx = 0
    children.forEach((kid, j) => { if (gone(kid)) away += +node.sizes[j] || 0; else seenPx += px[j] })
    const left = all - away > 0 ? all - away : all
    const sizes = children.map((kid, j) => {
      const was = +node.sizes[j] || 0, is = gone(kid) || !seenPx ? was : px[j] / seenPx * left
      return j !== i && j !== i + 1 && Math.abs(is - was) < 1e-6 ? was : is
    })
    return swap(shown, 'split', node.id, split => ({ ...split, children, sizes }))
  }
  // What a drag did, put into a layout the host passed meanwhile, so that nothing the host changed is lost.
  // null when the split no longer has the same children: then the host's layout stands as it is.
  function carry(d, done, onto) {
    const { node, i } = d.g, from = find(done, 'split', node.id), to = find(onto, 'split', node.id)
    if (to?.axis !== node.axis || to.children.length !== node.children.length || to.children.some((kid, j) => kid.kind !== node.children[j].kind || kid.id !== node.children[j].id)) return null
    const turned = j => (j === i || j === i + 1) && !!from.children[j].collapsed !== !!node.children[j].collapsed
    return swap(onto, 'split', node.id, split => ({ ...split, sizes: from.sizes, children: split.children.map((kid, j) => turned(j) ? { ...kid, collapsed: !!from.children[j].collapsed } : kid) }))
  }
  // Writes a layout straight to the elements: one pass, only what differs, no layout read. A pane that folds
  // during the drag is only hidden, and one that unfolds is shown, so neither is laid out at a width of nothing.
  function paint(d, layout) {
    const s = compute(props(), layout, d.on)
    d.on.stacked = s.stacked
    const write = (node, style, show) => {
      if (!node) return
      const was = d.now.get(node) ?? d.now.set(node, { left: null, top: null, width: null, height: null, visibility: null }).get(node)
      if (was.visibility !== show) node.style.visibility = was.visibility = show
      if (style) for (const name in style) if (was[name] !== style[name]) node.style[name] = was[name] = style[name]
    }
    const turn = (node, r, was, style) => r.off ? write(node, null, was.off ? '' : 'hidden') : write(node, style, was.off ? 'visible' : '')
    for (const [id, r] of s.panes) turn(d.parts.get('p' + id), r, d.sol.panes.get(id) ?? r, r.css)
    for (const [key, r] of s.seps) write(d.parts.get('s' + key), r.css, '')
    for (const tab of mounted) {
      const it = tabs.get(tab), r = it?.on && s.panes.get(it.pane)
      if (r) turn(d.parts.get('t' + tab), r, d.sol.panes.get(it.pane) ?? r, r.off ? null : place(it.pane, r))
    }
  }
  function begin(event) {
    const target = event.target
    if (drag || !mine(target) || !event.isPrimary || event.button !== 0) return
    // Limits are read now. If they changed what is shown, the view follows and commit() paints over it again.
    const old = renew(), g = grip(target.dataset.sep), start = g?.axis === 'x' ? event.clientX : event.clientY
    if (!g) return
    // What the elements show now is what the view wrote.
    const all = parts(), now = new Map
    for (const [name, node] of all) now.set(node, { ...(name[0] === 's' ? old.seps.get(name.slice(1))?.css : memo.get(name)), visibility: '' })
    // The browser moves focus to the separator itself. Focus set from here would show a ring after a key was used before.
    // A pointer that is no longer down cannot be captured. Its moves then only count while over the group.
    try { target.setPointerCapture(event.pointerId) } catch {}
    el.setAttribute('data-dragging', g.axis)
    drag = {
      g, target, pointer: event.pointerId, start, at: start, frame: 0, live: null, dead: false,
      base: shown, sol, on: { limits, rules, stacked }, a: g.node.children[g.i], b: g.node.children[g.i + 1], parts: all, now,
    }
  }
  function step() {
    const d = drag
    d.frame = 0
    d.live = shape(d.g, d.g.a0 + d.at - d.start, true)
    paint(d, d.live ?? d.base)
  }
  function move(event) {
    const d = drag
    if (!d || event.pointerId !== d.pointer) return
    // No button is down: the release went elsewhere, for example to a menu of the system.
    if (event.buttons === 0) return finish(true)
    d.at = d.g.axis === 'x' ? event.clientX : event.clientY
    if (!d.frame) d.frame = win.requestAnimationFrame(step)
  }
  // Ends a drag. The elements go back to what the view wrote, then the host hears of the new layout and passes it.
  function finish(done) {
    const d = drag
    if (!d) return
    if (d.frame) win.cancelAnimationFrame(d.frame)
    if (done) {
      d.live = shape(d.g, d.g.a0 + d.at - d.start, true)
      stacked = d.on.stacked
    }
    drag = null
    if (el) {
      for (const [node, was] of d.now) {
        const data = node.dataset, style = data.sep !== undefined ? sol.seps.get(data.sep)?.css : memo.get(data.pane !== undefined ? 'p' + data.pane : 't' + data.tab)
        if (was.visibility !== '') node.style.visibility = ''
        if (style) for (const name in style) if (was[name] !== style[name]) node.style[name] = style[name]
      }
      el.removeAttribute('data-dragging')
      if (d.target.hasPointerCapture?.(d.pointer)) d.target.releasePointerCapture(d.pointer)
      // The places were resized while nobody listened: observe them anew for one fresh reading.
      for (const node of watched) { observer.unobserve(node); observer.observe(node) }
    }
    const p = props(), next = done && d.live && p.layout !== d.base ? carry(d, d.live, p.layout) : d.live
    if (done && next && !d.dead) p.onLayoutChange(next)
    // What the host passed during the drag shows now: another layout, or other settings.
    if (el && !d.dead && (p.layout !== d.base || p.paneLimits !== settings[0] || p.splitRules !== settings[1])) self.render()
  }
  const release = event => {
    if (event.pointerId !== drag?.pointer) return
    const done = event.type === 'pointerup'
    if (done) drag.at = drag.g.axis === 'x' ? event.clientX : event.clientY
    finish(done)
  }

  function onKey(event) {
    if (drag) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); finish(false) }
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'F6') return event.defaultPrevented ? undefined : hop(event)
    const bar = event.target, key = event.key
    if (!mine(bar)) return
    const x = sol.seps.get(bar.dataset.sep)?.axis === 'x', by = key === (x ? 'ArrowLeft' : 'ArrowUp') ? -1 : key === (x ? 'ArrowRight' : 'ArrowDown') ? 1 : 0
    if (!by && key !== 'Home' && key !== 'End' && key !== 'Enter') return
    renew()
    const sep = sol.seps.get(bar.dataset.sep)
    let next = null
    if (key === 'Enter') {
      if (!sep.fold) return
      next = swap(shown, 'pane', sep.fold, pane => ({ ...pane, collapsed: !pane.collapsed }))
    } else {
      const g = grip(sep.key)
      // Home is the smallest size of the separator's pane, End its largest.
      if (g) next = shape(g, by ? g.a0 + by * (event.shiftKey ? PAGE : STEP) : (key === 'Home') === !sep.side ? -Infinity : Infinity, false)
    }
    event.preventDefault()
    if (next) props().onLayoutChange(next)
  }
  // Focus into a pane: to what had it there last, or to the pane itself.
  function enter(id) {
    const back = last.get(id)
    if (back?.isConnected && paneOf(back) === id && !part(back).inert) {
      back.focus()
      // It can have been disabled or hidden since. Then the pane itself takes focus.
      if (far.activeElement === back) return
    }
    for (const node of el.children) if (node.dataset.pane === id) return node.focus()
  }
  // F6 and Shift+F6: the next pane as it is seen, which is the order of the layout, not of the document.
  function hop(event) {
    const ids = sol.order.filter(id => !sol.panes.get(id).off), n = ids.length, at = ids.indexOf(paneOf(event.target))
    if (!n) return
    event.preventDefault()
    enter(ids[at < 0 ? 0 : (at + (event.shiftKey ? n - 1 : 1)) % n])
  }
  // Remembers where focus is: per pane for F6, and for a change that takes it away.
  function onFocus(event) {
    const was = focused
    if (event.type === 'focusout') {
      // A pane that is being removed says this too, so the change goes first. In a window that only went to the back the element keeps focus.
      queueMicrotask(() => { if (was && focused === was && !was.part.contains(far.activeElement)) focused = null })
      return
    }
    const id = event.target.dataset?.sep === undefined ? paneOf(event.target) : undefined
    focused = id === undefined ? null : { id, part: part(event.target) }
    if (focused) last.set(id, event.target)
  }
  // The pane or tab content that had focus is folded, hidden or gone. Focus goes to the separator that brings a
  // folded pane back, otherwise into the pane, or the one that took its place. Where the host put focus itself, it stays.
  function refocus(before) {
    const at = focused, active = far.activeElement
    if (!at || (at.part.isConnected && !at.part.inert)) return
    focused = null
    if (active && active !== el.ownerDocument.body && !at.part.contains(active)) return
    const on = id => sol.panes.get(id)?.off === false, i = before.indexOf(at.id)
    if (sol.panes.get(at.id)?.off) for (const sep of sol.seps.values()) if (sep.fold === at.id) return parts().get('s' + sep.key).focus()
    const id = on(at.id) ? at.id : before.slice(i + 1).find(on) ?? before.slice(0, i).findLast(on) ?? sol.order.find(on)
    if (id !== undefined) enter(id)
  }
  function reset(event) {
    if (!mine(event.target)) return
    renew()
    const node = find(shown, 'split', sol.seps.get(event.target.dataset.sep).split)
    const n = node.children.length, given = read(rules, props().splitRules)(node.id).reset
    const sizes = given?.length === n ? [...given] : new Array(n).fill(1 / n)
    if (sizes.some((value, i) => Math.abs(value - node.sizes[i]) > 1e-6)) props().onLayoutChange(swap(shown, 'split', node.id, split => ({ ...split, sizes })))
  }

  // An item dragged from elsewhere. The group's rectangle is read once, at the start. The marker moves with transform only.
  function mark(rect, ok) {
    const marker = el.children[el.children.length - 1]
    if (!rect) return marker.removeAttribute('data-on')
    marker.style.transform = `translate(${rect.x}px,${rect.y}px) scale(${rect.w / W},${rect.h / H})`
    marker.setAttribute('data-on', ok ? 'yes' : 'no')
  }
  function aim(at) {
    if (at && drop.inner.some(r => at.x >= r.left && at.x < r.right && at.y >= r.top && at.y < r.bottom)) at = null
    const x = at ? at.x - drop.x : -1, y = at ? at.y - drop.y : -1
    let pane, edge = 'center', rect = null
    for (const id of sol.order) {
      const r = sol.panes.get(id), X = r.x[0] * W + r.x[1], Y = r.y[0] * H + r.y[1], w = r.w[0] * W + r.w[1], h = r.h[0] * H + r.h[1]
      if (r.off || x < X || x >= X + w || y < Y || y >= Y + h) continue
      // Over the row a tab comes from it is only being reordered. Another row takes a drop between its tabs itself.
      const place = [...tabs.values()].find(it => it.pane === id && it.place)?.place, top = insets.get(id)?.t ?? (place ? drop.row : 0)
      if (y < Y + top && drop.from?.contains(place)) break
      // The quarters are those of what lies below the row. In a low pane the row would cover the upper one.
      const bh = h - top, by = Y + top
      const near = [[x - X, w / 4, 'left'], [X + w - x, w / 4, 'right'], [y - by, bh / 4, 'top'], [Y + h - y, bh / 4, 'bottom']].filter(side => side[0] < side[1]).sort((a, b) => a[0] - b[0])[0]
      pane = id
      if (near) edge = near[2]
      rect = edge === 'left' ? { x: X, y: by, w: w / 2, h: bh } : edge === 'right' ? { x: X + w / 2, y: by, w: w / 2, h: bh }
        : edge === 'top' ? { x: X, y: by, w, h: bh / 2 } : edge === 'bottom' ? { x: X, y: by + bh / 2, w, h: bh / 2 } : { x: X, y: by, w, h: bh }
      break
    }
    if (pane === drop.pane && edge === drop.edge) return
    drop.pane = pane
    drop.edge = edge
    drop.ok = false
    if (pane === undefined) return mark(null)
    // Asked at most once for each pane and edge of a drag.
    const key = edge + ' ' + pane, p = props()
    if (!drop.asked.has(key)) {
      const yes = !p.canDrop || p.canDrop({ item: drop.item, pane, edge }) !== false
      if (!drop) return
      drop.asked.set(key, yes)
    }
    mark(rect, drop.ok = drop.asked.get(key))
  }
  // Nothing in a pane or a tab that is hidden takes an item.
  const takes = kind => !!props().onDrop && !!props().accepts?.includes(kind) && W > 0 && H > 0 && !el.closest('[inert]')
  function onDrag(event) {
    const p = props(), detail = event.detail
    if (event.type === 'ui-dragstart') {
      if (drop) mark(null)
      drop = null
      if (!takes(detail.item.kind)) return
      const rect = el.getBoundingClientRect(), inner = [...el.querySelectorAll('.ui-pane-group')].filter(node => TAKERS.get(node)?.(detail.item.kind)).map(node => node.getBoundingClientRect())
      drop = { item: detail.item, inner, from: event.target !== el && el.contains(event.target) ? event.target : null, x: rect.left, y: rect.top, row: parseFloat(win.getComputedStyle(el).getPropertyValue('--ui-toolbar')) || 46, asked: new Map, pane: undefined, edge: 'center', ok: false }
      return aim(detail.home ? null : detail.at)
    }
    if (!drop) return
    // A target inside a pane, such as a tab row, takes the item for itself with preventDefault.
    aim(event.defaultPrevented || detail.home ? null : detail.at)
    if (event.type === 'ui-dragmove') return
    const { item, pane, edge, ok } = drop
    drop = null
    mark(null)
    if (detail.dropped && ok && pane !== undefined) p.onDrop?.({ item, pane, edge })
  }
  // A source can be anywhere in the document, and the DOM form is made before it is in one. So the root node is
  // looked up again when the group gets a size.
  function listen() {
    const top = el.getRootNode?.() ?? el.ownerDocument
    if (top === far) return
    hear?.abort()
    hear = new AbortController
    far = top
    for (const type of DRAGS) far.addEventListener(type, onDrag, { signal: hear.signal })
  }
  function onTabs(event) {
    if (event.target.closest('.ui-pane-group') !== el) return
    if (Array.isArray(event.detail?.tabs)) lists.set(event.target, event.detail.tabs)
    later()
  }

  return {
    sync, place, rest, tabs,
    pane: (p, id) => held(content, p.renderPane, id),
    page: (p, tab) => held(pages, p.renderPanel, tab),
    attach(root) {
      const stop = new AbortController, options = { signal: stop.signal }
      el = root
      TAKERS.set(root, takes)
      win = root.ownerDocument.defaultView
      root.addEventListener('pointerdown', begin, options)
      root.addEventListener('pointermove', move, options)
      for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, release, options)
      root.addEventListener('keydown', onKey, options)
      root.addEventListener('dblclick', reset, options)
      for (const type of ['focusin', 'focusout']) root.addEventListener(type, onFocus, options)
      root.addEventListener('ui-tabs', onTabs, options)
      listen()
      observer = new win.ResizeObserver(onResize)
      observer.observe(root)
      scan()
      return () => {
        if (drag) { drag.dead = true; finish(false) }
        if (drop) { mark(null); drop = null }
        TAKERS.delete(el)
        stop.abort()
        hear.abort()
        observer.disconnect()
        watched.clear()
        el = win = observer = far = hear = focused = null
      }
    },
    // After the view's result is in the document.
    commit() {
      if (!el) return
      const p = props(), next = drafts.get(p), before = sol?.order ?? []
      if (next) {
        drafts.delete(p);
        ({ sol, shown, stacked, limits, rules, settings, memo, order } = next)
        // React can take its time between rendering and this: the size or a drag may have changed since.
        if (next.W !== W || next.H !== H) renew()
        if (!drag && shown !== p.layout) self.render()
      }
      if (drag && shown !== drag.base) { drag.dead = true; finish(false) }
      else if (drag) {
        // The view wrote while a drag is on: what the elements hold is no longer known, so everything is painted again.
        drag.parts = parts()
        for (const was of drag.now.values()) was.left = was.top = was.width = was.height = was.visibility = null
        paint(drag, drag.live ?? drag.base)
      }
      refocus(before)
      for (const id of content.keys()) if (!sol.panes.has(id)) content.delete(id)
      for (const id of pages.keys()) if (!mounted.has(id)) pages.delete(id)
      for (const key of memo.keys()) if (!(key[0] === 'p' ? sol.panes.has(key.slice(1)) : mounted.has(key.slice(1)))) memo.delete(key)
      for (const id of last.keys()) if (!sol.panes.has(id)) last.delete(id)
      // Without renderPanel the contents are gone, and later ones are made anew.
      if (!!p.renderPanel !== holds) {
        holds = !holds
        if (!holds) { tabs.clear(); mounted.clear(); pages.clear() }
        later()
      }
      // A pane that arrived can bring a strip whose first event was sent before anyone listened.
      const panes = order.panes.join('\n')
      if (panes !== seen) { seen = panes; later() }
    },
  }
}

function view(p, h, self) {
  const e = self.e, { sol: s, order, memo } = e.sync(p), kids = []
  for (const id of order.panes) {
    const r = s.panes.get(id)
    kids.push(h('div', {
      key: 'p' + id, id: self.id + '-' + idPart(id), className: 'ui-pane', role: 'region', 'aria-label': p.paneLabel(id), tabIndex: -1,
      'data-pane': id, 'data-collapsed': r.off ? '' : undefined, 'data-edge': s.edge.get(id), inert: r.off || undefined, style: e.rest(memo, 'p' + id, !r.off, r.css),
    }, e.pane(p, id)))
  }
  for (const key of order.seps) {
    const r = s.seps.get(key)
    kids.push(h('div', {
      key: 's' + key, className: 'ui-pane-sep', role: 'separator', tabIndex: 0, 'aria-orientation': r.axis === 'x' ? 'vertical' : 'horizontal',
      'aria-label': p.labels.resize(p.paneLabel(r.leaf)), 'aria-controls': self.id + '-' + idPart(r.leaf),
      'aria-valuenow': r.now, 'aria-valuemin': r.min, 'aria-valuemax': r.max, 'data-sep': key, style: r.css,
    }))
  }
  for (const tab of order.tabs) {
    const it = e.tabs.get(tab), r = it && s.panes.get(it.pane), on = !!r && it.on && !r.off
    kids.push(h('div', {
      key: 't' + tab, id: panelId(tab), className: 'ui-pane-panel', role: 'tabpanel', 'aria-labelledby': it?.by || undefined, tabIndex: 0,
      'data-tab': tab, 'data-hidden': on ? undefined : '', inert: !on || undefined, style: e.rest(memo, 't' + tab, on, r ? e.place(it.pane, r) : undefined),
    }, e.page(p, tab)))
  }
  kids.push(h('div', { key: 'drop', className: 'ui-pane-drop', 'aria-hidden': true }))
  return h('div', { ref: self.root, id: p.id, className: p.className ? 'ui-pane-group ' + p.className : 'ui-pane-group', role: 'group', 'aria-label': p.label }, kids)
}

/** The definition both forms are made from: `react(definition, React)` gives the component. */
export const definition = { view, make }
export const paneGroup = /* @__PURE__ */ dom(definition)

// Projections follow the lifetime of the immutable layout. No resize writes to it.
const projections = new WeakMap()
function sameShape(a, b) {
  if (!b || a.kind !== b.kind || a.id !== b.id) return false
  return a.kind === 'pane' || (a.axis === b.axis && a.children.length === b.children.length &&
    a.children.every((child, i) => sameShape(child, b.children[i])))
}

function wideLayout(root) {
  const pair = (node, axis) => node.kind === 'split' && node.axis === axis && node.children.length === 2
  if (!pair(root, 'x')) return
  const [left, right] = root.children
  if (!pair(left, 'y') || !pair(right, 'y')) return
  const [a, b] = left.children, [c, d] = right.children
  const leaves = [a, b, c, d]
  if (leaves.some(pane => pane.kind !== 'pane' || pane.collapsed) || new Set(leaves.map(pane => pane.id)).size !== 4) return

  // Two columns of two become a tall pane beside a row above two panes.
  const bottom = { ...left, axis: 'x', children: [d, b] }
  const layout = { ...root, children: [a, { ...right, children: [c, bottom] }] }
  return {
    mode: 'wide', layout,
    restore(next) {
      if (next === layout || !sameShape(layout, next)) return root
      const [first, side] = next.children
      const [third, row] = side.children
      const [fourth, second] = row.children
      return { ...next, children: [
        { ...row, axis: left.axis, children: [first, second] },
        { ...side, children: [third, fourth] },
      ] }
    },
  }
}

/** Select a presentation without changing the host's saved layout or moving focus. */
export function paneReflow(layout, { width, compactBelow, compactPane, wideAt }) {
  let cache = projections.get(layout)
  if (!cache) {
    cache = { normal: { mode: 'normal', layout, restore: next => sameShape(layout, next) ? next : layout } }
    projections.set(layout, cache)
  }
  if (!Number.isFinite(width) || width <= 0) return cache.normal
  if (width < compactBelow) {
    if (!cache.compact || cache.compact.layout.id !== compactPane)
      cache.compact = { mode: 'compact', layout: { kind: 'pane', id: compactPane }, restore: () => layout }
    return cache.compact
  }
  if (wideAt > 0 && width >= wideAt) return cache.wide ??= wideLayout(layout) ?? cache.normal
  return cache.normal
}
