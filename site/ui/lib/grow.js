// A text field as high as its text, for promptBox and composer. An engine with field-sizing does it alone.
// Elsewhere the height is set here: after typing, after a value set by code, after a reset of the form, and when the field gets a width.
// `fixed` says when the style sheet gives the height, as in the one-row form. Returns the function that measures again.
export function grows(area, form, fixed) {
  if (!globalThis.CSS?.supports || CSS.supports('field-sizing', 'content')) return () => {}
  const fit = () => {
    area.style.height = fixed?.() ? '' : 'auto'
    // Without a layout there is nothing to measure yet: the observer comes back when there is.
    if (!fixed?.() && area.scrollHeight) area.style.height = area.scrollHeight + 'px'
  }
  const { get, set } = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(area), 'value')
  Object.defineProperty(area, 'value', { configurable: true, get, set(text) { set.call(area, text); fit() } })
  area.addEventListener('input', fit)
  // The event comes before the form empties its fields.
  form.addEventListener('reset', () => requestAnimationFrame(fit))
  // Only a new width asks for another measure, and in the next frame: a height set while the observer reports would be
  // a change it cannot deliver, which the engine reports as an error.
  let width
  new ResizeObserver(([entry]) => { if (width !== (width = entry.contentRect.width)) requestAnimationFrame(fit) }).observe(area)
  return fit
}
