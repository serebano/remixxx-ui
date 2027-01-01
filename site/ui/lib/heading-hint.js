import { tooltip } from './tooltip.js'

// A changed explanation replaces only its target in the keyed DOM renderer.
// Sorting leaves the key and the focused button intact.
export function headingHint(text) {
  if (!text) return
  let hint
  return {
    key: text, tabIndex: 0, 'aria-description': text,
    ref(el) {
      hint?.dispose()
      hint = el && tooltip(el, { text })
    },
  }
}
