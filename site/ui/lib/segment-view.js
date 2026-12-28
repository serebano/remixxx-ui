// A bar of segments that is wider than its place scrolls in itself. These two bring a segment into view there.
// Only the bar scrolls, never the page around it, and a bit of the next segment shows where there is one.
export function showSegment(bar, el = bar.querySelector(':scope > :is([aria-pressed=true], [aria-selected=true])')) {
  if (!el || bar.scrollWidth <= bar.clientWidth) return
  const box = bar.getBoundingClientRect(), at = el.getBoundingClientRect(), room = Math.max(0, Math.min(24, (box.width - at.width) / 2))
  if (at.left < box.left) bar.scrollLeft += at.left - box.left - room
  else if (at.right > box.right) bar.scrollLeft += at.right - box.right + room
}
/** The chosen segment is in view from the first layout on, and again when the bar gets another width. */
export function keepSegment(bar) {
  if (typeof ResizeObserver === 'undefined') return
  const observer = new ResizeObserver(() => showSegment(bar))
  observer.observe(bar)
  return () => observer.disconnect()
}
