import './held-key.js'
import { icon } from './icons.js'
import { finish, mark } from './mark.js'
import { searchable } from './labels.js'
import { hosted } from './modal.js'

const categories = new Map([
  ['Chats', 'Chats'], ['Quick actions', 'Actions'], ['Space', 'Space'],
  ['Recent files', 'Files'], ['Text', 'Text'], ['People', 'People'], ['Components', 'Components']
])
// Compact, unruled document and conversation marks for the 16px result column.
// Retain the library's SVG wrapper and accessible names on the parent option.
const resultMarks = {
  message: 'M4.5 17a8.7 8.7 0 1 1 3 3L3 21l1.5-4Z',
  file: 'M13 3H8a3.5 3.5 0 0 0-3.5 3.5v11A3.5 3.5 0 0 0 8 21h8a3.5 3.5 0 0 0 3.5-3.5V9L13 3Zm0 0v4q0 2 2 2h4.5',
  edit: 'M10 4H8Q3 4 3 9v7q0 5 5 5h7q5 0 5-5v-2M9 15l1-4 7.5-7.5a2.2 2.2 0 0 1 3 3L13 14l-4 1Z',
  folderOpen: 'M2 18V7.5q0-3 3-3h3l3 2.7h6q3 0 3 3V11M2 18l3-6q.5-1 2-1h13q3 0 2 2.5l-2 5q-.5 1.5-3 1.5H4q-2 0-2-2Z'
}
let serial = 0

function node(tag, className, text) {
  const el = document.createElement(tag)
  el.className = className
  if (text != null) el.textContent = text
  return el
}

/** The group a tab name stands for: 'Actions' shows the group 'Quick actions'. */
const groupOf = short => [...categories].find(([, name]) => name === short)?.[0] ?? short

const badgeOf = item => !item.badge ? null : typeof item.badge === 'string' ? { text: item.badge } : item.badge

/**
 * Append within .rx2 and call showModal(). Only supplied results are searchable.
 * The dialog has update({ items, busy }): new results keep the text, the tab and the marked row.
 */
export function spotlight({ items = [], onSelect, onQuery, placeholder = 'Search Remixxx', label = 'Command menu', tabs, busy = false, resizable = true } = {}) {
  const id = 'rx-spotlight-' + ++serial
  const dialog = hosted(node('dialog', 'r-spotlight'))
  dialog.dataset.component = 'Spotlight'
  dialog.setAttribute('aria-label', label)
  if (!resizable) dialog.dataset.fixed = ''
  const input = node('input', 'r-spot-query')
  input.autofocus = true
  input.type = 'text'
  input.placeholder = placeholder
  input.autocomplete = 'off'
  input.spellcheck = false
  input.setAttribute('aria-label', label)
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-expanded', 'true')
  input.setAttribute('aria-controls', id)
  const list = node('div', 'r-spot-list')
  list.id = id
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', 'Results')
  const footer = node('div', 'r-spot-filters')
  footer.setAttribute('role', 'tablist')
  footer.setAttribute('aria-label', 'Search in')
  // The controls of the open tab, such as a folder to search in. Empty, it takes no room.
  const tools = node('div', 'r-spot-tools')
  dialog.append(input, list, footer, tools)

  const groups = new Map()
  let filters = []
  let hasFeatured = false
  function load(next) {
    groups.clear()
    hasFeatured = next.some(item => item.featured)
    next.forEach(sort)
    if (!tabs) return [...categories.keys()].filter(name => groups.has(name)).concat([...groups.keys()].filter(name => !categories.has(name))).map(name => ({ label: categories.get(name) || name, groups: [name] }))
    // `tabs` names the categories to offer, in order, whether or not they have results yet.
    return tabs.map(tab => typeof tab === 'string' ? { label: tab, groups: [groupOf(tab)] } : { ...tab, groups: tab.groups || [groupOf(tab.label)] })
  }
  function sort(item) {
    const group = item.group || 'Quick actions'
    if (!groups.has(group)) groups.set(group, [])
    const shown = searchable([item.label, item.detail, item.hint, badgeOf(item)?.text, group, categories.get(group), item.shortcut].join(' '))
    groups.get(group).push({ item, shown, search: item.keywords?.length ? shown + ' ' + searchable(item.keywords.join(' ')) : shown })
  }
  let tab
  let entries = []
  let active = -1
  // Every row drawn, also one that cannot be chosen: the list is empty only without any of them.
  let drawn = 0

  function choose(i) {
    if (!entries[i]) return
    const { value } = entries[i].item
    dialog.close()
    onSelect?.(value)
  }

  function highlight(i, reveal = false) {
    if (!entries.length) return
    const next = (i + entries.length) % entries.length
    if (entries[active]) entries[active].row.setAttribute('aria-selected', 'false')
    active = next
    const { row } = entries[active]
    row.setAttribute('aria-selected', 'true')
    input.setAttribute('aria-activedescendant', row.id)
    if (reveal) row.scrollIntoView({ block: 'nearest' })
  }

  function option(item, group) {
    // A row that cannot be chosen is shown and read out, and is no entry: the arrows, Enter and the pointer pass it.
    const off = !!item.disabled
    const index = off ? -1 : entries.length
    const row = node('div', 'r-spot-row')
    row.id = off ? id + '-off-' + drawn : id + '-row-' + index
    drawn++
    row.setAttribute('role', 'option')
    if (off) row.setAttribute('aria-disabled', 'true')
    else row.setAttribute('aria-selected', 'false')
    let glyph = item.glyph
    if (!glyph) glyph = group === 'Recent files' ? 'file' : group === 'Chats' ? 'message' : 'command'
    if (item.unread) {
      const dot = node('span', 'r-spot-unread')
      dot.setAttribute('role', 'img')
      dot.setAttribute('aria-label', 'Unread')
      row.append(dot)
    } else {
      const symbol = icon(glyph)
      if (Object.hasOwn(resultMarks, glyph)) symbol.querySelector('path').setAttribute('d', resultMarks[glyph])
      if (glyph === 'link' && group === 'Chats') symbol.classList.add('r-spot-link')
      row.append(symbol)
    }
    const title = node('span', 'r-spot-title', item.label)
    if (item.detail) {
      const words = node('span', 'r-spot-words')
      words.append(title, node('span', 'r-spot-detail', item.detail))
      row.dataset.lines = ''
      row.append(words)
    } else row.append(title)
    if (item.hint) {
      const hint = node('span', 'r-spot-hint', item.hint)
      if (group === 'Recent files') hint.classList.add('r-spot-path')
      if (group === 'Chats') hint.classList.add('r-spot-end')
      row.append(hint)
    }
    if (item.shortcut) row.append(node('kbd', '', item.shortcut))
    if (item.after) {
      const mark = icon(item.after, 14)
      mark.classList.add('r-spot-after')
      row.append(mark)
    }
    const label = badgeOf(item)
    if (label) {
      const pill = node('span', 'r-badge r-spot-badge', label.text)
      pill.dataset.tone = label.tone || 'neutral'
      row.append(pill)
    }
    row.addEventListener('mousedown', event => event.preventDefault())
    if (off) return row
    row.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse') return
      delete dialog.dataset.keys
      if (active !== index) highlight(index)
    })
    row.addEventListener('click', () => choose(index))
    entries.push({ item, row })
    return row
  }

  function renderResults() {
    entries = []
    active = -1
    drawn = 0
    input.removeAttribute('aria-activedescendant')
    const query = searchable(input.value).trim()
    const terms = query.split(/\s+/)
    const everything = tab.groups === 'all'
    const featuredOnly = hasFeatured && everything && !query
    const results = document.createDocumentFragment()
    const has = text => terms.every(term => text.includes(term))
    const found = []
    for (const [name, group] of groups) {
      if (!everything && !tab.groups.includes(name)) continue
      const all = group.filter(({ item, search }) => featuredOnly ? item.featured : tab.matched || has(search))
      if (!all.length) continue
      // Rows found only by words they do not show come last, and so does a group of nothing else.
      const seen = all.filter(({ shown }) => featuredOnly || tab.matched || has(shown))
      found.push({ name, matches: seen.length < all.length ? [...seen, ...all.filter(match => !seen.includes(match))] : all, late: !seen.length })
    }
    for (const { name, matches } of [...found.filter(group => !group.late), ...found.filter(group => group.late)]) {
      const section = node('div', 'r-spot-group')
      section.setAttribute('role', 'group')
      section.setAttribute('aria-label', name)
      const heading = node('div', 'r-spot-caption', name)
      heading.setAttribute('aria-hidden', 'true')
      section.append(heading)
      for (const match of matches) section.append(option(match.item, name))
      results.append(section)
    }
    // A tab can say what to do before anything is typed, or nothing at all.
    const note = !query && tab.empty != null ? tab.empty : 'No matching results'
    if (!drawn && note) {
      const empty = node('div', note === tab.empty ? 'r-spot-empty r-spot-start' : 'r-spot-empty', note)
      empty.setAttribute('role', 'option')
      empty.setAttribute('aria-disabled', 'true')
      results.append(empty)
    }
    list.replaceChildren(results)
    list.scrollTop = 0
    highlight(0)
  }

  function filter(index) {
    const next = (index + filters.length) % filters.length
    const before = tab
    tab = filters[next]
    input.placeholder = tab.placeholder || placeholder
    tools.replaceChildren(...[tab.tools || []].flat())
    if (before && before !== tab) onQuery?.(input.value, tab.label)
    Array.from(footer.children).forEach((el, i) => {
      el.setAttribute('aria-selected', String(next === i))
    })
    footer.children[next].scrollIntoView({ block: 'nearest', inline: 'nearest' })
    renderResults()
    input.focus({ preventScroll: true })
  }

  function drawTabs(found) {
    filters = found.some(({ groups }) => groups === 'all') ? found : [{ label: 'All', groups: 'all' }, ...found]
    // The tab with the same name stays open when the results are new.
    tab = filters.find(({ label }) => label === tab?.label) || filters[0]
    footer.replaceChildren(...filters.map((entry, i) => {
      const button = node('button', '', entry.label)
      button.type = 'button'
      button.setAttribute('role', 'tab')
      button.setAttribute('aria-selected', String(entry === tab))
      button.addEventListener('click', () => filter(i))
      return button
    }))
  }
  let turning, ending
  function wait(on) {
    if (!on !== !turning) {
      ending?.()
      if (on) dialog.append(turning = mark({ size: 12, state: 'working', className: 'ui-spin r-spot-wait' }))
      else {
        // The results count at once. The mark forms the icon, then leaves.
        const old = turning
        turning = null
        ending = () => { ending = null; old.dispose(); old.remove() }
        finish(old).then(() => ending?.())
      }
    }
    dialog.toggleAttribute('data-busy', on)
    list.setAttribute('aria-busy', String(on))
  }
  dialog.update = ({ items: next, busy: on } = {}) => {
    if (on != null) wait(on)
    if (!next) return
    const value = entries[active]?.item.value, top = list.scrollTop
    const found = load(next)
    if (!tabs) drawTabs(found)
    renderResults()
    const again = entries.findIndex(({ item }) => item.value === value)
    if (again > 0) highlight(again)
    list.scrollTop = top
  }
  drawTabs(load(items))
  tools.replaceChildren(...[tab.tools || []].flat())
  input.placeholder = tab.placeholder || placeholder
  wait(busy)
  input.addEventListener('input', () => {
    renderResults()
    onQuery?.(input.value, tab.label)
  })
  // A menu that opens again starts without the ring.
  dialog.addEventListener('close', () => { delete dialog.dataset.keys })
  dialog.addEventListener('keydown', event => {
    if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return
    const inTools = tools.contains(event.target)
    // Focus stays in the field. The row a key moved to carries the focus ring, until a pointer moves again.
    if (event.key === 'Tab' || event.key === 'ArrowDown' || event.key === 'ArrowUp') dialog.dataset.keys = ''
    if (event.key === 'Tab' && (inTools || filters.length > 1)) {
      // Tab goes from the field through the controls of this tab, then on to the next tab.
      const stops = [input, ...tools.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]')]
      const next = stops.indexOf(event.target) + (event.shiftKey ? -1 : 1)
      event.preventDefault()
      if (stops[next]) stops[next].focus()
      else filter(filters.indexOf(tab) + (event.shiftKey ? -1 : 1))
    } else if (inTools) {
      return // the controls keep their own keys
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      input.focus({ preventScroll: true })
      highlight(active + (event.key === 'ArrowDown' ? 1 : -1), true)
    } else if (event.key === 'Enter' && event.target === input) {
      event.preventDefault()
      choose(active)
    }
  })
  // Releasing a resize drag outside the original bounds is not a backdrop click.
  let outside = false
  dialog.addEventListener('pointerdown', event => {
    const r = dialog.getBoundingClientRect()
    outside = event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
  })
  dialog.addEventListener('click', event => {
    if (!outside) return
    if (event.target !== dialog) return
    const { left, right, top, bottom } = dialog.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close()
  })
  renderResults()
  return dialog
}
