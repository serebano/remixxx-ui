// List and detail: a list that narrows to 320 beside the detail of its chosen row. Nothing overlaps: the two stand side by
// side. In a place under 900 wide the detail takes the whole of it, with Back. One definition on core.js; styles in list-detail.css.
import { dom } from './core.js'
import { glyph } from './glyph.js'
import { labels } from './labels.js'
import { cls, rootRef } from './spinner.js'

const kids = content => content == null || content === false ? [] : Array.isArray(content) ? content : [content]
const typing = target => !!target.closest?.('input, textarea, select, [contenteditable], [role=textbox], [role=menu], [role=listbox], dialog')
const STEP = { ArrowDown: 1, ArrowUp: -1 }

function view(p, h, self) {
  const open = !!p.open, words = labels()
  const key = event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || typing(event.target)) return
    if (event.key === 'Escape' && open && p.onClose) { event.preventDefault(); event.stopPropagation(); p.onClose() }
    else if (STEP[event.key] && p.onStep) { event.preventDefault(); p.onStep(STEP[event.key]) }
  }
  return h('div', { ref: rootRef(p, self), id: p.id, className: cls('ui-list-detail', p), 'data-open': open ? '' : undefined, onKeyDown: key }, h('div', { key: 'panes', className: 'ui-list-detail-panes' },
    // The list keeps its element and its own scrolling, so closing the detail finds it where it was.
    h('div', { key: 'list', className: 'ui-list-detail-list', role: 'region', 'aria-label': p.label }, ...kids(p.list)),
    open ? h('section', { key: 'detail', className: 'ui-list-detail-detail', 'aria-label': p.detailLabel },
      h('div', { key: 'bar', className: 'ui-list-detail-bar' },
        h('button', { type: 'button', tabIndex: 0, className: 'r-button ui-list-detail-back', 'data-tone': 'ghost', 'data-size': 'normal', onClick: p.onClose },
          glyph(h, 'chevronLeft', 16), p.backLabel || words.back),
        // Beside Back: what the detail is, or its own controls. It shares the bar, so it is seen where Back is.
        p.heading != null && p.heading !== false && p.heading !== '' ? h('div', { key: 'heading', className: 'ui-list-detail-heading' }, ...kids(p.heading)) : null),
      h('div', { key: 'body', className: 'ui-list-detail-body' }, ...kids(p.detail))) : null))
}

// Where the detail takes the whole place the list is out of reach, so the focus goes to Back as the detail opens.
// Beside the list it stays on the chosen row.
function make(self) {
  let was = false, last = null
  return {
    // The row of the list that had the focus last: closing the detail gives it back where the focus would be lost.
    attach(el) {
      const note = event => { if (event.target.closest('.ui-list-detail-list')) last = event.target }
      el.addEventListener('focusin', note)
      return () => el.removeEventListener('focusin', note)
    },
    commit() {
      const open = !!self.props.open, el = self.el
      if (el?.isConnected && open !== was) {
        const doc = el.ownerDocument, list = el.querySelector('.ui-list-detail-list')
        if (open) {
          if (list && doc.defaultView.getComputedStyle(list).visibility === 'hidden') el.querySelector('.ui-list-detail-back')?.focus({ preventScroll: true })
        } else if (last?.isConnected && (!doc.activeElement || doc.activeElement === doc.body)) last.focus({ preventScroll: true })
      }
      was = open
    },
  }
}

export const definition = { view, make }
export const listDetail = /* @__PURE__ */ dom(definition)
