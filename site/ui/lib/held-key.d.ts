/**
 * A press of Enter or Space acts only on the element it began on, until the key is let go. The window that loads
 * the library is guarded already: call this only for another window you put parts in, such as a popup.
 */
export function guardHeldKeys(view: Window): void;
/** For a button that must act once for each press: put it on the element that holds it, as onKeyDown. */
export function held(event: { repeat: boolean; key: string; preventDefault(): void }): void;
/** Opens and closes a popover from its button, with the focus inside in the same step, so that a quick key after it is not lost. `find` gives the candidates in order, asked at each opening: the first that can take the focus gets it. `place` puts a popover without anchor positioning at its button, before it has the focus. */
export function focusOnOpen(trigger: HTMLButtonElement, panel: HTMLElement, find: () => Iterable<HTMLElement>, place?: () => void): void;
