// The list of every select of the library: select() and the React FilterSelect, Select and RXSettingSelect. It attaches to a native
// <select>, which stays the form control and the one source of options, groups, value and state. Not an entry of the package.
import './held-key.js'
import { icon } from './icons.js'

function make(tag, classes, ...children) {
  const el = document.createElement(tag)
  el.className = classes
  el.append(...children.filter(Boolean))
  return el
}
// True when a list aligned this way keeps its right edge on the trigger's right edge and grows to the left.
export const towardsStart = (el, align) => (align === 'end') !== (getComputedStyle(el).direction === 'rtl')
const inGroup = option => option.parentNode?.localName === 'optgroup' ? option.parentNode : null
const off = option => !option || option.disabled || !!inGroup(option)?.disabled
const THEMES = { Light: 'sun', Dark: 'moon', System: 'monitor' }
let serial = 0

function spokenName(input) {
  const own = input.getAttribute('aria-label')
  if (own) return own
  // A label around the select holds its options too.
  const texts = Array.from(input.labels ?? [], label => {
    const copy = label.cloneNode(true)
    for (const el of copy.querySelectorAll('select, .r-options')) el.remove()
    return copy.textContent.trim()
  })
  return texts.filter(Boolean).join(' ') || input.title
}

/**
 * Gives `input` the list of the library, inside `root`. `refresh` brings an open list up to date after the options changed,
 * `release` takes everything away again. Undefined where the engine has no popovers: there the list of the system opens.
 */
export function selectList(input, root, { align } = {}) {
  // The field remains a form control. Use the top layer for the open list,
  // including inside a modal dialog or a scrollable inspector.
  if (!input.showPopover) return
  const life = new AbortController(), { signal: alive } = life
  const list = make('span', 'r-options')
  list.id = 'rx-options-' + ++serial
  list.setAttribute('role', 'listbox')
  list.popover = 'auto'
  list.tabIndex = -1
  if (align) list.dataset.align = align
  root.append(list)
  input.setAttribute('aria-controls', list.id)
  input.setAttribute('aria-expanded', 'false')
  // One entry per option: its row, or null for an option that is hidden.
  let rows = [], drawn = ''
  let index = -1, search = '', typedAt = 0, wasOpen = false
  const open = () => list.matches(':popover-open')
  const nameList = () => {
    const by = input.getAttribute('aria-labelledby')
    if (by) { list.setAttribute('aria-labelledby', by); list.removeAttribute('aria-label') }
    else { list.removeAttribute('aria-labelledby'); list.setAttribute('aria-label', (spokenName(input) + ' options').trim()) }
  }
  nameList()
  // CSS anchors place the list. The measuring path below only serves engines without them.
  const anchored = CSS.supports('position-area', 'bottom')
  if (anchored) {
    input.style.setProperty('anchor-name', '--' + list.id)
    list.style.setProperty('position-anchor', '--' + list.id)
  }
  function position() {
    if (anchored || !open()) return
    const r = input.getBoundingClientRect()
    const right = innerWidth - 10, below = innerHeight - r.bottom - 14
    const above = r.top - 14
    list.style.minWidth = Math.min(innerWidth - 20, Math.max(168, r.width)) + 'px'
    const up = below < Math.min(338, list.scrollHeight + 2) && above > below
    list.style.maxHeight = Math.min(338, Math.max(1, up ? above : below)) + 'px'
    const x = r.left + list.offsetWidth > right || (align ? towardsStart(input, align) : root.closest('.r-setting,.rc-head')) ?
      r.right - list.getBoundingClientRect().width : r.left
    list.style.left = Math.max(10, Math.min(x, right - list.offsetWidth)) + 'px'
    // The 4 px gap is the list's margin-block in ui.css, in this path and in the anchored one.
    list.style.top = (up ? r.top - list.offsetHeight - 8 : r.bottom) + 'px'
  }
  function highlight(i, reveal = false) {
    const row = rows[i]
    if (!row || off(input.options[i])) return
    rows[index]?.removeAttribute('data-active')
    index = i
    row.dataset.active = ''
    list.setAttribute('aria-activedescendant', row.id)
    if (reveal) row.scrollIntoView({ block: 'nearest' })
  }
  function close() {
    if (open()) list.hidePopover()
    input.focus({ preventScroll: true })
  }
  function choose(i) {
    if (!rows[i] || off(input.options[i])) return
    close()
    if (i === input.selectedIndex) return
    input.selectedIndex = i
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  }
  // Everything a row shows but its text, which is written in place.
  const state = () => JSON.stringify([input.selectedIndex, Array.from(input.options, o => [o.value, off(o), o.hidden, inGroup(o)?.label])])
  function draw() {
    index = -1
    list.removeAttribute('aria-activedescendant')
    drawn = state()
    const theme = Array.from(input.options).every(o => o.label in THEMES)
    const parts = []
    let group = null, box = null
    rows = Array.from(input.options, (option, i) => {
      if (option.hidden) return null
      const glyph = theme && THEMES[option.label]
      const row = make('span', 'r-option', glyph ? icon(glyph, 16) : null,
        make('span', 'r-option-name', option.label), option.selected ? icon('check', 15) : null)
      row.id = list.id + '-' + i
      row.setAttribute('role', 'option')
      row.setAttribute('aria-selected', String(option.selected))
      if (off(option)) row.setAttribute('aria-disabled', 'true')
      row.onpointermove = event => { if (event.pointerType === 'mouse') highlight(i) }
      row.onclick = event => { event.preventDefault(); event.stopPropagation(); choose(i) }
      const of = inGroup(option)
      if (!of) parts.push(row)
      else {
        if (of !== group) {
          const head = make('span', 'r-option-head', of.label)
          head.setAttribute('aria-hidden', 'true')
          box = make('span', 'r-option-group', head)
          box.setAttribute('role', 'group')
          box.setAttribute('aria-label', of.label)
          parts.push(box)
        }
        box.append(row)
      }
      group = of
      return row
    })
    list.replaceChildren(...parts)
  }
  function show() {
    if (input.matches(':disabled') || !input.options.length || open()) return
    search = ''
    nameList()
    draw()
    list.showPopover()
    input.setAttribute('aria-expanded', 'true')
    position()
    highlight(Math.max(0, input.selectedIndex), true)
    list.focus({ preventScroll: true })
  }
  function refresh() {
    if (!open()) return
    if (input.matches(':disabled') || !input.options.length) return list.contains(document.activeElement) ? close() : list.hidePopover()
    nameList()
    if (state() === drawn) {
      rows.forEach((row, i) => {
        const name = row?.querySelector('.r-option-name'), text = input.options[i].label
        if (name && name.textContent !== text) name.textContent = text
      })
      return
    }
    const value = JSON.parse(drawn)[1][index]?.[0], top = list.scrollTop
    draw()
    list.scrollTop = top
    highlight(Array.from(input.options).findIndex(o => o.value === value && !o.hidden))
    position()
  }
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: alive })
  on(list, 'beforetoggle', event => {
    if (event.newState === 'closed') input.setAttribute('aria-expanded', 'false')
  })
  // Track container resizing and scrolling only while the list is open.
  on(list, 'toggle', () => {
    if (anchored || !open()) return
    const events = new AbortController()
    const { signal } = events
    const observer = new ResizeObserver(() => {
      if (input.isConnected && open()) position()
      else { observer.disconnect(); events.abort() }
    })
    observer.observe(input)
    list.addEventListener('beforetoggle', () => {
      observer.disconnect()
      events.abort()
    }, { once: true, signal })
    window.addEventListener('resize', position, { signal })
    document.addEventListener('scroll', e => { if (e.target !== list) position() }, { capture: true, signal })
  })
  on(input, 'pointerdown', () => { wasOpen = open() })
  on(input, 'mousedown', e => { if (e.button === 0) e.preventDefault() })
  on(input, 'click', e => {
    e.preventDefault()
    // A press on a label gives the select the focus, as with every select. The click it sends has the place of the label.
    const r = input.getBoundingClientRect(), x = e.clientX, y = e.clientY
    if ((x || y) && (x < r.left || x > r.right || y < r.top || y > r.bottom)) return input.focus()
    if (wasOpen || open()) close()
    else show()
    wasOpen = false
  })
  on(input, 'keydown', e => {
    if (!['ArrowDown', 'ArrowUp', 'Enter', ' ', 'F4'].includes(e.key)) return
    e.preventDefault()
    e.stopPropagation()
    show()
  })
  // Between the rows. Inside a label this would count as a press on the label.
  on(list, 'click', e => e.preventDefault())
  on(list, 'keydown', e => {
    if (e.metaKey || e.ctrlKey || e.isComposing) return
    e.stopPropagation()
    if (e.key === 'Tab') { close(); return }
    e.preventDefault()
    if (e.key === 'Escape') return close()
    if (e.key === 'Enter' || e.key === ' ') return choose(index)
    const n = input.options.length
    const step = ['ArrowUp','End'].includes(e.key) ? -1 : 1
    let next = e.key === 'Home' ? -1 : e.key === 'End' || (index < 0 && step < 0) ? n : index
    if (e.key.length === 1) {
      const now = performance.now()
      search = (now - typedAt < 650 ? search : '') + e.key.toLocaleLowerCase()
      typedAt = now
      // One more letter may still mean the row it is on.
      if (search.length > 1 && index >= 0) next--
    } else if (!['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return
    else search = ''
    for (let i = 0; i < n; i++) {
      next = (next + step + n) % n
      const option = input.options[next]
      if (rows[next] && !off(option) && option.label.toLocaleLowerCase().startsWith(search)) return highlight(next, true)
    }
  })
  return {
    refresh,
    release() {
      // Closing first lets an open list release its observers.
      if (open()) list.hidePopover()
      life.abort()
      list.remove()
      for (const name of ['aria-controls', 'aria-expanded']) input.removeAttribute(name)
      input.style.removeProperty('anchor-name')
    },
  }
}
