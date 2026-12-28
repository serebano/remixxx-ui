import type { Changes } from './shell-types.js'

export interface TooltipOptions {
  /** Plain text, one short line. */
  text: string
  /** Display text only, for example '⌘K', shown after the text. The host owns the key binding. */
  shortcut?: string
  /** Side of the target, centred on it. It flips when there is no room and stays inside the viewport. @default 'top' */
  side?: 'top' | 'bottom' | 'start' | 'end'
  /** Milliseconds the pointer rests on the target before the tooltip opens. @default 500 */
  delay?: number
}

/** A tooltip is attached, so there is no element to return. `signal` aborts on dispose(). */
export interface TooltipHandle {
  update(next: Changes<TooltipOptions>): void
  readonly signal: AbortSignal
  dispose(): void
}

/**
 * New form of tooltip. The form in surfaces.d.ts, which wraps its trigger, stays as it is.
 *
 * Attached: nothing is wrapped and the target is not moved. Only one tooltip is open at a time. It
 * lies above everything else, also above a modal dialog, on the chosen side of its target.
 * Never the only name: the target has its own accessible name (text, aria-label, aria-labelledby or
 * a label). The tooltip gives the description: `text` is set on the target as aria-description,
 * unless it repeats the name. A target without a name is reported with console.error,
 * and the tooltip still shows. Do not set `title` on the target as well.
 * Pointer: opens after `delay`. While a tooltip is open, or closed less than 300 ms ago, the next
 * one opens at once, so moving along a toolbar does not flicker. It closes when the pointer leaves
 * the target and the tooltip (the pointer may rest on the tooltip itself), on a press, and on scroll.
 * Keyboard: opens at once when the target gets focus from the keyboard, and closes on blur and on
 * activation. Escape closes the tooltip and nothing else: the dialog underneath stays open.
 * Touch: a touch never opens it. A tap only activates the target, which is why the tooltip may not
 * hold anything the user needs.
 * A target locked with aria-disabled keeps its tooltip. One with the `disabled` attribute gets no
 * events and shows none. The tooltip closes when its target leaves the document.
 * All of this holds from WebKit 17.4 on. Only the fade may be missing there.
 */
export function tooltip(target: HTMLElement, options: TooltipOptions): TooltipHandle
