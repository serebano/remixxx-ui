// The result line of a field or of a setting row: a mark and one sentence, in the tones passed, failed and working.
// Styles are in result-line.css, which form-field.css and settings.css bring with them.
import { glyph } from './glyph.js'
import { spin } from './spinner.js'

// One shape per tone, so the result never depends on colour.
const MARK = { passed: 'circleCheck', failed: 'stopSign' }
export const CONTROLS = 'input,select,textarea,button'

/**
 * The line, for a result that is { tone, text } or null. The element is there from the moment the host passes
 * `result`, also as null: a new result is then announced politely, and what is there is not said again.
 */
export const resultLine = (h, result, id, tag = 'div') => h(tag, { key: 'r', id, className: 'ui-result', role: 'status', 'data-tone': result?.tone },
  result ? h('span', { key: MARK[result.tone] || 'w', className: 'ui-result-mark', 'aria-hidden': 'true' }, MARK[result.tone] ? glyph(h, MARK[result.tone], 14) : spin(h, 14)) : null,
  result ? h('span', { key: 't', className: 'ui-result-text' }, result.text) : null)

/** Adds the ID of a description to a control, or takes it away. What the host wrote there stays. */
export function describe(el, id, on) {
  const ids = new Set((el.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean))
  if (ids.has(id) === on) return
  on ? ids.add(id) : ids.delete(id)
  ids.size ? el.setAttribute('aria-describedby', [...ids].join(' ')) : el.removeAttribute('aria-describedby')
}
