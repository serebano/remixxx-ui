// A form that is reset tells the parts inside it, which hold more than their inputs show. `find` gives an input of the part.
export function onReset(el, find, fn) {
  const doc = el.ownerDocument
  // The event comes before the form resets, and another listener may still cancel it.
  const heard = event => { if (event.target === find()?.form) setTimeout(() => event.defaultPrevented || fn()) }
  doc.addEventListener('reset', heard)
  return () => doc.removeEventListener('reset', heard)
}
