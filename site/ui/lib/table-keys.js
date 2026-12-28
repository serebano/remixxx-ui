// Arrow keys between the cells of a table, for dataTable(), the React DataTable and the column lists with `grid`. The body of the table is one tab stop: one cell
// has it, and the controls inside cells leave the tab order until the focus goes into their cell. Not an entry of the package.
// A cell with one control that has no use for the arrows gives it the focus at once. The table keeps its markup; the caller sets the roles of a grid. Needs a <tbody> whose rows hold the cells directly.
const CONTROLS = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex],[contenteditable]:not([contenteditable=false])'
const LAYER = '[popover],dialog'
// Controls that have no use for Left and Right themselves.
const PLAIN = ':is(a[href],button,summary,input[type=checkbox]):not([role]),:is([role=button],[role=link],[role=switch],[role=checkbox])'
const MOVES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End']
const shown = el => !el.hidden && getComputedStyle(el).display !== 'none'

/**
 * `act(row)` runs the action of a row: Enter in a cell without controls, Space in any cell but on its one control. It returns false when there is none.
 * `at` is where the focus last was, as { row, column }. Give the same object again with `resume`, and the focus goes on there in a body
 * that came in the place of another.
 * `far` is for a body that draws only some of its rows. It counts them all: { count(), index(row), row(i), show(i), page(i, step),
 * first(), side?(cell) }. `side` hears of a cell that was reached along its row. `show` scrolls a row into view and asks for a render, and `settle` after that render moves the focus: until then
 * it stays on the row it leaves, which the list keeps, and further keys wait. `moved(to)` tells where rows went, by their count.
 * `key` takes the keydown events of the body, `settle` follows a change of the rows, and `release` puts everything back and tells
 * whether the focus was inside.
 */
export function tableKeys(body, { act = () => false, at = { row: 0, column: 0 }, resume = false, far } = {}) {
  const doc = body.ownerDocument, parked = new Map
  // stop: the cell with the tab stop. face: the one control of that cell, which has it in the place of the cell. open: a cell gone into.
  let stop = null, face = null, open = null, inside = resume, leaving = false
  // wait: the row the focus goes to when it is drawn, and the keys that came meanwhile. wish: the column to come back to after a row with fewer cells.
  let wait = null, wish = null
  const rows = () => Array.from(body.rows).filter(shown)
  const cells = row => Array.from(row.cells).filter(cell => cell.getAttribute('aria-hidden') !== 'true' && shown(cell))
  // From start to end as they are seen.
  const line = row => { const order = cell => +getComputedStyle(cell).order || 0; return cells(row).sort((a, b) => order(a) - order(b)) }
  const near = () => {
    const all = rows()
    return { count: () => all.length, index: row => all.indexOf(row), row: i => all[i], show() {}, page: (i, step) => page(all, i, step), first: () => 0 }
  }
  const cellOf = el => {
    let cell = el
    while (cell && cell.parentNode?.parentNode !== body) cell = cell.parentNode
    return cell?.localName === 'td' || cell?.localName === 'th' ? cell : null
  }
  // What stands in a layer above the page, such as an open menu, keeps its own order. So does what the host took out of it.
  const controls = cell => Array.from(cell.querySelectorAll(CONTROLS)).filter(el => {
    const layer = el.closest(LAYER)
    return !(layer && cell.contains(layer))
  })

  function park(root) {
    for (const el of controls(root)) {
      if (el === face || el.getAttribute('tabindex') === '-1' || el.tabIndex < 0) continue
      parked.set(el, el.getAttribute('tabindex'))
      el.tabIndex = -1
    }
  }
  function unpark(root) {
    for (const [el, was] of parked) {
      if (root && !root.contains(el)) { if (!body.contains(el)) parked.delete(el); continue }
      parked.delete(el)
      if (el !== face && el.getAttribute('tabindex') !== '-1') continue
      was === null ? el.removeAttribute('tabindex') : el.setAttribute('tabindex', was)
    }
  }
  // Contents of a cell may change without the table, so the controls that come are looked at too.
  function sweep() {
    for (const row of body.rows) for (const cell of row.cells) if (cell !== open) park(cell)
    watch.takeRecords()
  }
  const usable = cell => controls(cell).filter(el => {
    if (!(parked.has(el) || el.tabIndex >= 0) || el.matches(':disabled')) return false
    for (let box = el; box !== cell; box = box.parentNode) if (!shown(box)) return false
    return true
  })
  const single = cell => { const all = usable(cell); return all.length === 1 && all[0].matches(PLAIN) ? all[0] : null }
  const watch = new MutationObserver(list => {
    for (const cell of new Set(list.map(({ target }) => cellOf(target)))) if (cell) cell === stop ? review() : park(cell)
    // Between leaving one element and reaching the next nothing has the focus. That is no loss.
    if (inside && !leaving && nowhere()) settle()
  })
  const nowhere = () => !doc.activeElement || doc.activeElement === doc.body
  function mark(cell, whole = false) {
    const set = (one, want) => { if (one && one.getAttribute('tabindex') !== want) one.setAttribute('tabindex', want) }
    const next = cell && cell !== open ? single(cell) : null, want = next ? '-1' : '0'
    if (face && face !== next && parked.has(face)) set(face, '-1')
    face = next
    if (whole) for (const row of body.rows) for (const one of row.cells) set(one, one === cell ? want : '-1')
    else if (stop !== cell) set(stop, '-1')
    set(cell, want)
    if (face) {
      if (!parked.has(face)) parked.set(face, face.getAttribute('tabindex'))
      set(face, '0')
    }
    stop = cell
    if (cell) { at.row = (far ?? near()).index(cell.parentNode); at.column = cell.cellIndex }
  }
  // The contents of the cell with the tab stop changed: it may have gained or lost its one control, also with the focus in it.
  function review(whole) {
    const active = doc.activeElement, within = active !== stop && stop.contains(active), was = face, one = single(stop)
    const gone = within && (active.matches(':disabled') || !shown(active))
    if (gone || !within || active === one) open = null
    else open = stop
    mark(stop, whole)
    open ? unpark(stop) : park(stop)
    if (gone || (active === stop && face && face !== was)) (face ?? stop).focus()
  }
  // The cell of a column in a row, or the nearest one before it that is shown.
  const cellAt = (row, column) => row && (cells(row).findLast(cell => cell.cellIndex <= column) ?? cells(row)[0])
  function go(cell) {
    if (!cell) return
    mark(cell)
    ;(face ?? cell).focus({ preventScroll: !!far })
  }
  // Left of all columns is the first cell that is seen, right of all the last.
  const place = (row, column) => row && (column < 0 ? line(row)[0] : column === Infinity ? line(row).at(-1) : cellAt(row, column))
  function enter(cell) {
    const first = usable(cell)[0]
    first?.focus()
    return !!first
  }
  // As many rows as the view holds, less one that stays in sight.
  function page(all, from, step) {
    let view = body.parentNode.parentElement
    while (view && !(view.scrollHeight > view.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(view).overflowY))) view = view.parentElement
    const height = view?.clientHeight || doc.defaultView.innerHeight, top = row => row.getBoundingClientRect().top, start = top(all[from])
    let to = from + step
    while (all[to + step] && Math.abs(top(all[to + step]) - start) < height - all[from].offsetHeight) to += step
    return Math.min(all.length - 1, Math.max(0, to))
  }

  function key(event) {
    const { target, key: name } = event, cell = cellOf(target)
    if (!cell || event.defaultPrevented || event.isComposing || event.nativeEvent?.isComposing || event.altKey || event.shiftKey) return
    const mod = event.ctrlKey || event.metaKey, done = () => { event.preventDefault(); event.stopPropagation() }
    if (wait && !['Tab', 'Escape'].includes(name) && !(mod && name !== 'Home' && name !== 'End')) {
      if (MOVES.includes(name)) wait.keys.push([name, mod])
      return done()
    }
    if (target !== cell && target !== face) {
      const layer = target.closest(LAYER)
      if (mod || (layer && cell.contains(layer))) return
      if (name === 'Escape' || name === 'F2') { done(); return go(cell) }
      // Between the controls of a cell: Tab passes over buttons in Safari and in a Mac app, unless the system is set otherwise.
      if ((name !== 'ArrowLeft' && name !== 'ArrowRight') || !target.matches(PLAIN)) return
      const all = usable(cell), to = all[all.indexOf(target) + ((name === 'ArrowRight') !== (getComputedStyle(body).direction === 'rtl') ? 1 : -1)]
      done()
      return to?.focus()
    }
    if (mod && name !== 'Home' && name !== 'End') return
    // These belong to the control.
    if (target === face && ['Enter', 'F2', ' '].includes(name)) return
    if (name === 'Enter' || name === 'F2' || name === ' ') {
      if (event.repeat) return event.preventDefault()
      const box = name === ' ' && cell.querySelector('input[type=checkbox][data-row-box]')
      if (box) { done(); return box.click() }
      if ((name !== ' ' && enter(cell)) || (name !== 'F2' && act(cell.parentNode) !== false)) done()
      return
    }
    if (!MOVES.includes(name)) return
    // At an edge too: the page does not scroll away under the focus.
    done()
    move(name, mod, cell)
  }
  function move(name, mod, cell) {
    const ahead = /Right|Down|End/.test(name) ? 1 : -1, row = cell.parentNode
    if (!mod && /Left|Right|Home|End/.test(name)) {
      const all = line(row), rtl = getComputedStyle(body).direction === 'rtl'
      const to = /Arrow/.test(name) ? all[all.indexOf(cell) + (rtl ? -ahead : ahead)] : all.at(ahead > 0 ? -1 : 0)
      if (to && to !== cell) go(to)
      return far?.side?.(to ?? cell)
    }
    const all = far ?? near(), r = all.index(row), i = mod ? ahead > 0 ? all.count() - 1 : 0 : /Page/.test(name) ? all.page(r, ahead) : r + ahead
    if (i >= 0 && i < all.count()) reach(all, i, mod ? ahead * Infinity : wish ?? cell.cellIndex, cell)
  }
  function reach(all, i, column, from) {
    all.show(i)
    const to = place(all.row(i), column)
    if (!to) return void (wait = { row: i, column, keys: [] })
    if (to !== from) go(to)
    if (Number.isFinite(column)) wish = column
    else far?.side?.(to)
  }
  // The row the focus waited for is drawn. If it is not, the list has no room for it and the focus stays.
  function arrive() {
    const { row, column, keys } = wait
    wait = null
    reach({ ...far, show() {} }, Math.min(row, far.count() - 1), column, null)
    if (wait) return void (wait = null)
    while (keys.length && !wait) move(...keys.shift(), stop)
    if (wait) wait.keys = keys
  }

  function close() {
    const cell = open
    open = null
    if (cell) { park(cell); if (cell === stop) mark(cell) }
  }
  const life = new AbortController(), { signal } = life
  body.addEventListener('focusin', event => {
    const cell = cellOf(event.target)
    if (!cell) return
    inside = true
    wait = wish = null
    if (cell !== open) close()
    if (event.target === cell || event.target === single(cell)) { close(); mark(cell) }
    else if (!open) { open = cell; mark(cell); unpark(cell) }
  }, { signal })
  body.addEventListener('focusout', event => {
    const next = event.relatedTarget
    leaving = true
    if (!event.relatedTarget || !body.contains(event.relatedTarget)) wait = null
    if (open && !(next && open.contains(next))) close()
    // Rows that are taken away send this too. What follows in the same task still has to know that the focus was here.
    queueMicrotask(() => {
      leaving = false
      if (signal.aborted || (next && body.contains(next)) || body.contains(doc.activeElement)) return
      // The control went, not the reader.
      if (inside && nowhere() && !body.contains(event.target)) return settle()
      inside = false
      // On narrow tables this cell is left out, and the table could not be reached any more.
      if (stop?.dataset.card === 'hide') mark(cells(stop.parentNode).find(cell => cell.dataset.card !== 'hide') ?? stop)
    })
  }, { signal })

  function settle(back = false) {
    if (wait) arrive()
    if (back) inside = true
    const lost = back || (inside && nowhere())
    let cell = stop
    if (!cell || !body.contains(cell) || !shown(cell.parentNode) || !shown(cell)) {
      const all = far ?? near(), first = () => all.count() ? place(all.row(all.first()), -1) : null
      cell = inside ? place(all.row(Math.min(all.count() - 1, Math.max(0, at.row))), at.column) ?? first() : first()
    }
    if (open && (lost || !body.contains(open))) open = null
    cell && cell === stop && !lost ? review(true) : mark(cell ?? null, true)
    sweep()
    if (lost && cell) (face ?? cell).focus({ preventScroll: !!far })
  }
  settle()
  if (resume) (face ?? stop)?.focus()
  watch.observe(body, { childList: true, subtree: true, attributes: true, attributeFilter: ['tabindex', 'href', 'contenteditable', 'disabled', 'hidden'] })
  return {
    key, settle,
    moved(to) { at.row = to(at.row); if (wait) wait.row = to(wait.row) },
    release() {
      life.abort(); watch.disconnect(); unpark()
      return inside
    },
  }
}
