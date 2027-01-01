// One viewport-sized bitmap. A uniform grid is both the spatial index and the
// drawing order. Even in detail view a lookup needs no scan or DOM measurement.
import { dom } from './core.js'
import { cls } from './spinner.js'

const levels = ['Overview', 'Labels', 'Details']
const pageSize = 10
const clamp = (n, max) => Math.max(0, Math.min(n, max))

function grid(count, width, height, level) {
  const cols = level ? Math.max(1, Math.floor(width / (level === 1 ? 104 : 176)))
    : Math.max(1, Math.ceil(Math.sqrt(count * width / height)))
  const rows = Math.ceil(count / cols)
  const w = width / cols, h = level ? level === 1 ? 34 : 54 : height / (rows || 1)
  const gap = Math.min(level ? 4 : 1, w / 4, h / 4)
  return {
    cols, w, h, gap, height: level ? rows * h : height,
    hit(x, y) {
      const index = Math.floor(y / h) * cols + Math.floor(x / w)
      return x < 0 || y < 0 || x >= width || index >= count || x % w >= w - gap || y % h >= h - gap ? -1 : index
    },
  }
}

function engine(self) {
  let root, viewport, canvas, list, context, layout, theme, parent
  let source, names, selected = new Set(), matches = [], rank, query = '', level = 0
  let active = 0, anchor = 0, reveal = true, dirty = true
  const live = () => root?.isConnected && !root.ownerDocument.hidden && self.props.visible !== false

  // Indices into the source, and the inverse for pointer hits. Searching never
  // changes world positions or discards selections outside the results.
  function filter() {
    const term = query.trim().toLowerCase()
    matches = []
    rank = new Int32Array(source.length).fill(-1)
    names.forEach((text, i) => {
      if (!term || text.includes(term)) rank[i] = matches.push(i) - 1
    })
    active = anchor = 0
    dirty = reveal = true
  }
  function sync(p) {
    if (source !== p.tiles) {
      const id = source?.[matches[active]]?.id
      source = p.tiles
      const ids = new Set()
      names = source.map(tile => {
        if (!tile.id || ids.has(tile.id)) throw new RangeError('Provide distinct nonempty tile IDs')
        ids.add(tile.id)
        return (tile.label + ' ' + (tile.detail ?? '')).toLowerCase()
      })
      for (const key of selected) if (!ids.has(key)) selected.delete(key)
      filter()
      if (id) active = anchor = Math.max(0, matches.findIndex(i => source[i].id === id))
    }
    if (p.selected !== undefined && p.selected !== controlled) {
      controlled = p.selected
      selected = new Set(p.selected)
      dirty = true
    }
    if (p.selected === undefined) controlled = undefined
    return { active, matches, selected, level }
  }
  let controlled
  function draw() {
    if (!live()) return
    // DOM factories attach before insertion. Follow the ancestors once sized.
    if (parent !== root.parentElement) {
      parent = root.parentElement
      theme.disconnect()
      for (let node = root; node; node = node.parentElement)
        theme.observe(node, { attributes: true, attributeFilter: ['data-theme', 'class', 'dir'] })
    }
    const width = viewport.clientWidth, height = viewport.clientHeight
    if (!width || !height) return
    const win = root.ownerDocument.defaultView
    const scale = win.devicePixelRatio || 1
    layout = grid(source.length, width, height, level)
    const { cols, w, h, gap } = layout
    const size = Math.max(height, layout.height) + 'px'
    if (canvas.parentNode.style.height !== size) canvas.parentNode.style.height = size
    const current = matches[active]
    if (reveal) {
      const y = Math.floor((current ?? 0) / cols) * h
      if (y < viewport.scrollTop || y + h > viewport.scrollTop + height)
        viewport.scrollTop = Math.max(0, y - (height - h) / 2)
      const option = list.querySelector('[data-current]')
      if (option && (option.offsetTop < list.scrollTop || option.offsetTop + option.offsetHeight > list.scrollTop + list.clientHeight))
        list.scrollTop = option.offsetTop
      reveal = false
    }
    const top = clamp(viewport.scrollTop, layout.height - height)
    if (top !== viewport.scrollTop) viewport.scrollTop = top
    if (canvas.width !== Math.round(width * scale)) canvas.width = Math.round(width * scale)
    if (canvas.height !== Math.round(height * scale)) canvas.height = Math.round(height * scale)
    canvas.style.height = height + 'px'
    const ctx = context ??= canvas.getContext('2d')
    if (!ctx) return
    dirty = false
    const style = win.getComputedStyle(canvas)
    const ink = style.color, accent = style.outlineColor, surface = style.backgroundColor
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.textBaseline = 'middle'
    ctx.font = style.font
    const searching = !!query.trim()
    const start = Math.floor(top / h) * cols
    const end = Math.min(source.length, Math.ceil((top + height) / h) * cols)
    for (let i = start; i < end; i++) {
      const tile = source[i], x = i % cols * w, y = Math.floor(i / cols) * h - top
      const chosen = selected.has(tile.id), match = rank[i] >= 0
      const bright = chosen || (searching && match)
      ctx.fillStyle = bright ? accent : ink
      ctx.globalAlpha = (level ? bright ? .2 : .09 : .46) * (match ? 1 : .16)
      if (!level && bright) ctx.globalAlpha = 1
      ctx.fillRect(x, y, w - gap, h - gap)
      if (level && w > 24) {
        ctx.globalAlpha = match ? 1 : .32
        ctx.fillStyle = ink
        ctx.fillText(tile.label, x + 8, y + 15, w - 22)
        if (level === 2 && tile.detail) ctx.fillText(tile.detail, x + 8, y + 34, w - 22)
      }
      if (chosen || i === current) {
        ctx.globalAlpha = 1
        ctx.strokeStyle = i === current ? ink : accent
        ctx.lineWidth = Math.min(2, w / 4, h / 4)
        const inset = ctx.lineWidth / 2
        ctx.strokeRect(x + inset, y + inset, w - gap - 2 * inset, h - gap - 2 * inset)
        if (chosen) {
          ctx.fillStyle = level ? accent : surface
          ctx.fillRect(x + w - gap - Math.min(w / 2, 9), y + 2, Math.min(5, w / 3), Math.min(5, h / 3))
        }
      }
    }
    ctx.globalAlpha = 1
  }
  function change() {
    dirty = reveal = true
    self.render()
  }
  function select(next) {
    if (self.props.selected === undefined) selected = next
    self.props.onSelectionChange?.([...next])
    change()
  }
  function move(to, range, toggle = false) {
    if (!matches.length) return
    active = clamp(to, matches.length - 1)
    if (!range) anchor = active
    if (range || toggle) {
      const next = new Set(selected)
      for (let j = Math.min(anchor, active); j <= Math.max(anchor, active); j++) {
        const id = source[matches[j]].id
        if (!range && next.has(id)) next.delete(id)
        else next.add(id)
      }
      select(next)
    } else change()
  }
  function zoom(to) {
    level = clamp(to, levels.length - 1)
    change()
  }
  function key(event) {
    if (!live() || event.altKey || event.isComposing) return
    const k = event.key
    if (event.metaKey || event.ctrlKey) {
      if (k.toLowerCase() !== 'a') return
      const next = new Set(selected)
      for (const i of matches) next.add(source[i].id)
      select(next)
    } else if (k === 'Escape') select(new Set())
    else if (k === ' ' || k === 'Enter') move(active, event.shiftKey, true)
    else if (k === '+' || k === '=') zoom(level + 1)
    else if (k === '-') zoom(level - 1)
    else if (k === '0') zoom(0)
    else {
      const to = { Home: 0, End: matches.length - 1, ArrowDown: active + 1, ArrowUp: active - 1,
        PageDown: active + pageSize, PageUp: active - pageSize }[k]
      if (to == null) return
      move(to, event.shiftKey)
    }
    event.preventDefault()
    event.stopPropagation()
  }
  function pick(event) {
    if (!live() || !layout) return
    const rect = canvas.getBoundingClientRect()
    if (event.clientY < rect.top || event.clientY >= rect.top + rect.height) return
    const i = layout.hit((event.clientX - rect.left) * viewport.clientWidth / rect.width,
      (event.clientY - rect.top) * viewport.clientHeight / rect.height + viewport.scrollTop)
    if (i >= 0 && rank[i] >= 0) {
      move(rank[i], event.shiftKey, true)
      list.focus({ preventScroll: true })
    }
  }
  function attach(el) {
    root = el
    viewport = el.querySelector('.ui-tile-viewport')
    canvas = el.querySelector('canvas')
    list = el.querySelector('[role=listbox]')
    const doc = root.ownerDocument, win = doc.defaultView
    const sizes = new win.ResizeObserver(draw)
    sizes.observe(viewport)
    theme = new win.MutationObserver(draw)
    const media = win.matchMedia?.('(prefers-color-scheme: dark)')
    media?.addEventListener('change', draw)
    doc.addEventListener('visibilitychange', draw)
    viewport.addEventListener('scroll', draw)
    dirty = true
    return () => {
      sizes.disconnect()
      theme.disconnect()
      media?.removeEventListener('change', draw)
      doc.removeEventListener('visibilitychange', draw)
      viewport.removeEventListener('scroll', draw)
      parent = root = context = null
    }
  }
  let visible
  return {
    attach, sync, zoom, key, pick, move,
    clear: () => select(new Set()),
    search(value) { query = value; filter(); change() },
    enter(event) { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); list.focus() } },
    commit() {
      if (visible !== self.props.visible) dirty = true
      visible = self.props.visible
      if (dirty) draw()
    },
  }
}

function view(p, h, self) {
  const e = self.e, { active, matches, selected, level } = e.sync(p)
  const first = Math.floor(active / pageSize) * pageSize
  const id = pos => self.id + '-tile-' + pos
  const button = (text, name, disabled, press) => h('button', { type: 'button', className: 'r-button',
    'data-tone': 'ghost', tabIndex: 0, 'aria-label': name, disabled, onClick: press }, text)
  return h('section', { className: cls('ui-tile-canvas', p), ref: self.root, id: p.id, 'aria-label': p.label },
    h('div', { className: 'ui-tile-controls' },
      h('input', { type: 'search', className: 'r-field', tabIndex: 0, placeholder: 'Find tiles', 'aria-label': 'Find tiles',
        onInput: event => e.search(event.currentTarget.value), onKeyDown: e.enter }),
      button('−', 'Zoom out', !level, () => e.zoom(level - 1)),
      h('span', { className: 'ui-tile-level' }, levels[level]),
      button('+', 'Zoom in', level === levels.length - 1, () => e.zoom(level + 1)),
      h('span', { role: 'status' }, matches.length + ' found · ' + selected.size + ' selected'),
      button('Clear', 'Clear selection', !selected.size, e.clear)),
    h('div', { className: 'ui-tile-viewport' },
      h('div', null, h('canvas', { 'aria-hidden': 'true', onClick: e.pick }))),
    h('div', { className: 'ui-tile-side' },
      h('div', { role: 'listbox', tabIndex: 0, 'aria-label': p.label, 'aria-multiselectable': 'true',
        'aria-description': 'Use arrows to move, Space to select, Shift for a range, plus and minus to zoom.',
        'aria-activedescendant': matches.length ? id(active) : undefined, onKeyDown: e.key },
        matches.slice(first, first + pageSize).map((index, j) => {
          const tile = p.tiles[index], pos = first + j
          return h('div', { key: tile.id, id: id(pos), role: 'option', 'aria-posinset': pos + 1, 'aria-setsize': matches.length,
            'aria-selected': String(selected.has(tile.id)), 'data-current': pos === active ? '' : undefined,
            onClick: event => { e.move(pos, event.shiftKey, true); event.currentTarget.parentElement.focus() } },
            tile.label, tile.detail ? ' · ' + tile.detail : '')
        })),
      h('div', { className: 'ui-tile-pages' },
        button('Previous', 'Previous tiles', !first, () => e.move(first - pageSize)),
        button('Next', 'Next tiles', first + pageSize >= matches.length, () => e.move(first + pageSize)))))
}

export const definition = { view, make: engine }
export const tileCanvas = /* @__PURE__ */ dom(definition)
