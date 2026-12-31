// Pick list: rows to tick, each with its words, small lines under them, rows of what belongs to it and, where it has one, the
// place of a small picture that is asked for when it comes into view. One definition on core.js. The host owns the ticks and the
// pictures. Rows out of view cost nothing: the browser skips them. Styles are in pick-list.css.
import { dom } from './core.js'
import { cls, rootRef } from './spinner.js'

const BATCH = 20

function make(self) {
  let watch = null, sent = new Set, waiting = new Set, queue = [], known = new Map
  // The next pictures: twenty at most, and only when the ones asked before have come or are known to be missing.
  const ask = () => {
    const p = self.props
    for (const id of waiting) { const row = known.get(id); if (!row || row.src || row.picture === 'missing') waiting.delete(id) }
    if (waiting.size || !queue.length || !p.onPicture) return
    const ids = queue.splice(0, p.batch > 0 ? p.batch : BATCH).filter(id => { const row = known.get(id); return row && !row.src && row.picture !== 'missing' })
    if (!ids.length) return void ask()
    for (const id of ids) waiting.add(id)
    const answer = p.onPicture(ids)
    // A host that answers with a promise is done when it settles, whatever came.
    if (answer && typeof answer.then === 'function') { const done = () => { for (const id of ids) waiting.delete(id); ask() }; answer.then(done, done) }
  }
  const seen = entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      watch.unobserve(entry.target)
      const id = entry.target.dataset.picture
      if (!sent.has(id)) { sent.add(id); queue.push(id) }
    }
    ask()
  }
  return {
    know(rows) { known = rows },
    attach(root) {
      const view = root.ownerDocument.defaultView
      if (view.IntersectionObserver) watch = new view.IntersectionObserver(seen, { root, rootMargin: '120px' })
      return () => { watch?.disconnect(); watch = null }
    },
    // After each render: watch the places that wait for a picture and were not asked for, and go on with the queue.
    commit() {
      const root = self.el
      if (!root || !watch) return
      for (const place of root.querySelectorAll('.ui-pick-picture[data-picture]:not([data-watched])')) {
        place.setAttribute('data-watched', '')
        if (!sent.has(place.dataset.picture)) watch.observe(place)
      }
      ask()
    },
  }
}

function view(p, h, self) {
  const words = p.labels || {}, ticks = p.selectable !== false, id = self.id, known = new Map
  const picture = row => {
    if (!row.picture && !row.src) return null
    if (row.picture === 'missing' && !row.src) return h('span', { key: 'm', className: 'ui-pick-line' }, words.missing || 'With its picture, which can\u2019t be shown now')
    // The place is there from the start, so no row jumps when the picture comes.
    return h('span', { key: 'p', className: 'ui-pick-picture', 'data-picture': row.src ? undefined : row.id },
      row.src ? h('img', { src: row.src, alt: row.pictureLabel || words.picture || 'Picture of this row', decoding: 'async', draggable: 'false' }) : null)
  }
  const body = (row, child) => h('span', { key: 'b', className: 'ui-pick-body' },
    h('span', { key: 't', className: 'ui-pick-text' }, child ? '\u21b3 ' + row.text : row.text),
    (row.lines || []).map((line, i) => h('span', { key: 'l' + i, className: 'ui-pick-line' }, line)),
    picture(row),
    row.why ? h('span', { key: 'w', id: id + '-w-' + row.id, className: 'ui-pick-line ui-pick-why' }, row.why) : null)
  const rows = []
  for (const item of p.items || []) {
    known.set(item.id, item)
    const locked = item.disabled === true, on = item.checked === true, plain = item.tick === false || !ticks
    rows.push(h(plain ? 'div' : 'label', { key: item.id, className: 'ui-pick-row', 'data-id': item.id, 'data-quiet': item.quiet ? '' : undefined, 'data-indent': plain && ticks ? '' : undefined },
      plain ? null : h('input', {
        key: 'c', type: 'checkbox', className: 'r-check ui-pick-box', tabIndex: 0, checked: on, 'aria-label': item.label, 'aria-disabled': locked ? 'true' : undefined,
        'aria-describedby': item.why ? id + '-w-' + item.id : undefined,
        // The host owns the tick: the box shows what the host says, also after a press.
        onChange: event => { const next = event.target.checked; event.target.checked = on; if (!locked) p.onToggle?.(item.id, next) },
      }),
      body(item, false)))
    for (const child of item.children || []) {
      known.set(child.id, child)
      rows.push(h('div', { key: item.id + '/' + child.id, className: 'ui-pick-row', 'data-id': child.id, 'data-child': '', 'data-indent': ticks ? '' : undefined }, body(child, true)))
    }
  }
  self.e.know(known)
  return h('div', {
    ref: rootRef(p, self), id: p.id, className: cls('ui-pick', p), role: 'group', 'aria-label': p.label, tabIndex: ticks ? undefined : 0,
    style: p.height ? { maxBlockSize: typeof p.height === 'number' ? p.height + 'px' : p.height } : undefined,
  }, rows)
}

export const definition = { view, make }
export const pickList = /* @__PURE__ */ dom(definition)
