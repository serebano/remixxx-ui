// A key held down is one press. The Enter or Space that opened a dialog, a menu or a list is often still down when the
import './focus-ring.js'
import './rest.js'
// focus lands on a button in it, and its repeats would press that button. Here, once for every part: a press acts only on
// the element it began on, until the key is let go. Every module that moves the focus imports this file.
const watched = new WeakSet
const typed = 'input, textarea, select, [contenteditable]:not([contenteditable=false])'

/** The guard for a window. The window that loads the library has it already: only another one, such as a popup, needs this call. */
export function guardHeldKeys(view) {
  if (!view?.addEventListener || watched.has(view)) return
  watched.add(view)
  const began = new Map
  const at = event => event.composedPath?.()[0] ?? event.target
  // What opens and closes something would do both in turn. The element with the focus counts, not what is around it: a field in a card keeps its keys.
  const switches = target => target.matches?.('summary, :is(button, [role=button]):is([aria-expanded], [aria-haspopup], [popovertarget])') || target.localName === 'button' && target.popoverTargetElement
  const on = (type, act) => view.addEventListener(type, event => { if (event.key === 'Enter' || event.key === ' ') act(event, at(event)) }, true)
  const stop = event => { event.preventDefault(); event.stopImmediatePropagation() }
  on('keydown', (event, target) => {
    if (!event.repeat) began.set(event.key, target)
    else if (began.get(event.key) !== target || switches(target)) stop(event)
  })
  // The focus can move during the keydown itself. The browser then sends the rest of the press to the new element.
  on('keypress', (event, target) => {
    if (began.has(event.key) && began.get(event.key) !== target && (event.key === 'Enter' || !target.closest?.(typed))) stop(event)
  })
  // A button is pressed by letting Space go.
  on('keyup', (event, target) => {
    if (event.key === ' ' && began.has(' ') && began.get(' ') !== target) event.preventDefault()
    began.delete(event.key)
  })
}

/** For a button that must act once for each press, also while it keeps the focus: put it on the element that holds it, as onKeyDown. */
export function held(event) {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
}

/**
 * Opens and closes a popover from its button, with the focus inside in the same step, so that the next key is for it.
 * `find` gives the candidates in order: what is disabled or hidden does not take it. `place` puts the popover at its
 * button first: WebKit 17 can scroll the page when the focus is in a popover that still stands elsewhere. The toggle event comes in a later
 * task: a key pressed before that would go to the button, and a focus set then would undo what the key did. So there the
 * candidates are asked again only while the focus is where it was: for a popover its host opened or filled meanwhile.
 */
export function focusOnOpen(trigger, panel, find, place) {
  const active = () => panel.getRootNode().activeElement, open = () => panel.matches(':popover-open')
  let due = false, at, took
  const focus = () => {
    const was = active()
    for (const el of find()) {
      if (el === took) return
      if (el === was) return void (took = el)
      el.focus({ preventScroll: true })
      const now = active()
      // It may have passed the focus on to a part of it.
      if (now === was || !panel.contains(now)) continue
      took = el
      // As after Tab: the text of a field is marked, so that typing replaces it.
      if (now.localName === 'input') now.select()
      return
    }
  }
  panel.addEventListener('beforetoggle', event => {
    // One that a dialog in it had closed comes back with the focus where the dialog left it.
    due = event.newState === 'open' && !('held' in panel.dataset); at = active(); took = null
  })
  panel.addEventListener('toggle', () => {
    if (!due || !open()) return
    due = false
    const now = active()
    // A host may have replaced the content that had the focus, or put it back: the focus is then on the page. Of the page, not
    // of a shadow root around the panel, which does not tell a focus outside it from none.
    const page = panel.ownerDocument, lost = took && (!page.activeElement || page.activeElement === page.body)
    if (lost) took = null
    if (lost || now === at) focus()
  })
  trigger.addEventListener('click', event => {
    // The host may have refused the click or given the button another popover.
    if (event.defaultPrevented || trigger.popoverTargetElement !== panel || !panel.showPopover || !panel.isConnected) return
    event.preventDefault()
    if (open()) return panel.hidePopover()
    panel.showPopover({ source: trigger })
    if (open()) {
      place?.()
      focus()
    }
    at = active()
  })
}

/** The release of the press that opened a context menu chooses only after a moment and a drag: not a quick click that drifts,
 *  also where the menu stands under the pointer. `ms` is how long the button was held, `from` the place of the press. */
export const dragged = (ms, from, event) => ms >= 300 && Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4

if (typeof window !== 'undefined') guardHeldKeys(window)
