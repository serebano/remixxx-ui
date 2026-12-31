/**
 * Rest. Loading this file (every part that takes keys does) marks the root element with `data-ui-rest` while the page is hidden, and
 * ui.css pauses every animation of the library for that time.
 *
 * `restAfter` is for motion that only says "something is arriving": it may run for `rest` milliseconds after each arrival, while the
 * part is in view. `changed()` records an arrival and sets the one timer; `running(active)` says whether to move now; `watch(el)`
 * follows whether the part is in view and returns what to call when it leaves. `render` is called when the answer of `running` changes.
 */
export function restAfter(render: () => void, rest?: number): {
  running(active: boolean | undefined): boolean
  changed(): void
  watch(el: Element): () => void
}
