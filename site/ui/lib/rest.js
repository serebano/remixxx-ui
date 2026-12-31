// Rest, for the whole library: nothing moves while nobody can see it. While the page is hidden (a window that is minimised,
// covered or in another space, a tab in the background) the root element has data-ui-rest, and ui.css pauses every animation.
// A part whose motion is decoration, as the dashes of a route flow, also stops by itself: see `restAfter`.
const root = () => typeof document === 'undefined' ? undefined : document.documentElement

if (root()?.hasAttribute && typeof document.addEventListener === 'function' && !root().hasAttribute('data-ui-rest-watch')) {
  // Once for a page, however many copies of this file it loads.
  root().setAttribute('data-ui-rest-watch', '')
  const look = () => { document.hidden ? root().setAttribute('data-ui-rest', '') : root().removeAttribute('data-ui-rest') }
  document.addEventListener('visibilitychange', look)
  look()
}

/**
 * Motion that says "something is arriving" and nothing else. It runs only while the host says there is traffic, the part is in
 * view, and something new came within `rest` milliseconds: after that it stops until the next arrival. One timer, set when
 * something arrives; nothing runs while it rests.
 * `changed()` is called for each new arrival, `running()` says whether to move now, `watch(el)` follows whether the part is in view.
 */
export function restAfter(render, rest = 6000) {
  let until = 0, timer = 0, shown = true, seen = null
  const stop = () => { clearTimeout(timer); timer = 0 }
  return {
    running: active => active === true && shown && Date.now() < until,
    changed() {
      until = Date.now() + rest
      stop()
      timer = setTimeout(() => { timer = 0; render() }, rest + 30)
    },
    watch(el) {
      const View = el.ownerDocument.defaultView?.IntersectionObserver
      if (View) {
        seen = new View(entries => { const now = entries.at(-1).isIntersecting; if (now !== shown) { shown = now; render() } })
        seen.observe(el)
      }
      return () => { stop(); seen?.disconnect(); seen = null }
    },
  }
}
