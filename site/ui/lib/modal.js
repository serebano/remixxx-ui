// Opens a native <dialog> as modal, without the Tab stop some engines give the element itself.
// Newer WebKit can focus a dialog, and Tab then stops on it with nothing there to use. tabindex -1 takes that stop away and
// leaves a press on empty ground as it is. WebKit 17.4 cannot focus a dialog: there the attribute would make it focusable,
// and a press would take the keys from the text under it. So the engine is asked once, at the first opening, when the focus moves anyway.
import './held-key.js'

let focusable

// WebKit does not focus a button that is pressed with the mouse, so on closing the platform has nothing to give the focus back to, and
// the keys start at the top of the page. The button under the pointer is the opener then, if somebody has just pressed something.
const openers = new WeakMap
// A shadow root knows only the focus inside it. Outside it, the page has the answer.
const focused = root => root.activeElement ?? root.ownerDocument?.activeElement
const nowhere = at => !at || at === at.ownerDocument.body || at.localName === 'dialog'
function pressed(el) {
  const root = el.getRootNode()
  if (!nowhere(focused(root)) || !el.ownerDocument.defaultView?.navigator.userActivation?.isActive) return null
  return [...root.querySelectorAll('button:hover, summary:hover, a[href]:hover, [tabindex]:hover')].filter(one => one.localName !== 'dialog').at(-1) ?? null
}
function back(event) {
  const el = event.target, opener = openers.get(el)
  if (el !== event.currentTarget || el.open) return
  openers.delete(el)
  if (!opener?.isConnected) return
  const at = focused(opener.getRootNode())
  // WebKit can leave the focus on a control of the closed dialog, which stays drawn while it fades.
  // Also from the title of the dialog around it, where dialog.js puts a focus that was lost.
  if (nowhere(at) || el.contains(at) || at.matches('.ui-dialog-title')) opener.focus({ preventScroll: true, focusVisible: false })
}

export function modal(el) {
  // Raised above another one, or opened again while busy, it keeps the opener it has.
  const opener = openers.has(el) ? openers.get(el) : pressed(el)
  // The method of the platform: a dialog the host opens has this function in its place.
  Object.getPrototypeOf(el).showModal.call(el)
  openers.set(el, opener)
  el.addEventListener('close', back)
  // Set at an earlier opening, or by the host, whose value stays and would give the wrong answer below.
  if (el.hasAttribute('tabindex')) return
  if (focusable == null) {
    const root = el.getRootNode(), first = root.activeElement
    el.focus({ preventScroll: true })
    focusable = root.activeElement === el
    if (focusable && first !== el && el.contains(first)) first.focus({ preventScroll: true })
  }
  if (focusable) el.tabIndex = -1
}

/** For a dialog the host opens itself with showModal(). */
export function hosted(el) {
  el.showModal = () => modal(el)
  return el
}
