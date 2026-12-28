// Symbol picker: the mark of a thing, such as a project: a kind (emoji or icons), a search field, a row of colours and a
// grid of symbols. One definition on core.js. It stands in a popover or a dialog of the host. Styles are in symbol-picker.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { cls, rootRef } from './spinner.js'

const STEP = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 0, ArrowUp: 0 }
// The arrows move the focus through one group, a line down or up in the grid. A press or Space chooses: nothing changes on the way.
function move(event) {
  const group = event.currentTarget, all = [...group.children], at = all.indexOf(event.target.closest('button')), key = event.key
  if (at < 0 || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || !(key in STEP || key === 'Home' || key === 'End')) return
  const cols = +group.getAttribute('data-columns') || all.length, rtl = STEP[key] && getComputedStyle(group).direction === 'rtl'
  const next = key === 'Home' ? 0 : key === 'End' ? all.length - 1 : at + (STEP[key] ? (rtl ? -STEP[key] : STEP[key]) : key === 'ArrowDown' ? cols : -cols)
  event.preventDefault()
  if (next < 0 || next >= all.length) return
  for (const node of all) node.tabIndex = node === all[next] ? 0 : -1
  all[next].focus({ preventScroll: true })
}

export function view(p, h, self) {
  const L = p.labels, search = p.search
  // One group, one Tab stop: the chosen one, or the first.
  const group = (key, name, label, items, chosen, columns, draw, choose) => {
    if (!items?.length) return null
    const stop = Math.max(0, items.findIndex(item => item.id === chosen))
    return h('div', { key, className: 'ui-symbols-' + name, role: 'group', 'aria-label': label, 'data-columns': columns ? String(columns) : undefined, style: columns ? { '--ui-symbol-columns': String(columns) } : undefined, onKeyDown: move },
      items.map((item, i) => h('button', { key: item.id, type: 'button', 'aria-pressed': item.id === chosen ? 'true' : 'false', 'aria-label': draw ? item.label : undefined, title: draw ? item.label : undefined,
        tabIndex: i === stop ? 0 : -1, onClick: () => choose?.(item.id) }, draw ? draw(item) : item.label)))
  }
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-symbols', p), role: 'group', 'aria-label': p.label },
    group('k', 'kinds', L.kinds, p.kinds, p.kind, 0, null, p.onKind),
    search ? h('input', { key: 'q', className: 'ui-symbols-search', type: 'text', role: 'searchbox', 'aria-label': search.label || search.placeholder, placeholder: search.placeholder,
      autoComplete: 'off', autoCapitalize: 'off', spellCheck: 'false', onChange: event => p.onSearch?.(event.target.value) }) : null,
    group('c', 'colors', L.colors, p.colors, p.color, 0, item => h('span', { style: { background: item.value } }), p.onColor),
    group('s', 'grid', L.symbols, p.symbols, p.value, p.columns, item => item.glyph ? glyph(h, item.glyph, 20) : h('span', { 'aria-hidden': 'true' }, item.char), p.onSelect),
    p.symbols?.length ? null : h('p', { key: 'e', className: 'ui-symbols-empty', role: 'status' }, p.empty))
}

export const defaults = { columns: 8 }
export const definition = { view, defaults }
export const symbolPicker = /* @__PURE__ */ dom(definition)
