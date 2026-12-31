// The focus ring, for the whole library: a ring is drawn only when the last thing a person did was move by keys.
// A press of the pointer puts data-ui-input="pointer" on the root element, and ui.css draws no ring then, also
// where a part hands the focus back to what opened it. Tab, the arrows, Home, End and the page keys put "keys".
// Escape, Enter and Space change nothing: closing with Escape what the pointer opened leaves no ring behind.
// Fields a person types into keep their ring in both cases.
const KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'F6'])
// On a server, and in a document made for a test, there may be no root element: then nothing is said and nothing is heard.
const root = () => typeof document === 'undefined' ? undefined : document.documentElement
const said = () => root()?.dataset?.uiInput
const say = how => { const el = root(); if (el?.dataset && el.dataset.uiInput !== how) el.dataset.uiInput = how }

/** True when the last thing done was by keys, or nothing was done yet. */
export const byKeys = () => said() !== 'pointer'
/** How a part gives the focus to an element: with a ring only after keys. */
export const focusOptions = () => byKeys() ? { preventScroll: true } : { preventScroll: true, focusVisible: false }

if (root()?.hasAttribute && typeof document.addEventListener === 'function' && !root().hasAttribute('data-ui-ring')) {
  // Once for a page, however many copies of this file it loads.
  root().setAttribute('data-ui-ring', '')
  document.addEventListener('keydown', event => { if (KEYS.has(event.key) && !event.metaKey && !event.ctrlKey && !event.altKey) say('keys') }, true)
  for (const type of ['pointerdown', 'mousedown', 'touchstart']) document.addEventListener(type, () => say('pointer'), { capture: true, passive: true })
}
