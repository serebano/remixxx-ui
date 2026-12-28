/**
 * Shared by every contract in this folder. One options type per component serves the DOM
 * factory (Content = DomContent) and the React component (Content = ReactNode, see react-shell.d.ts).
 * The host owns state: it passes values and receives events. IDs are strings chosen by the host.
 *
 * Rules every component follows:
 * - Controlled. A component shows what its options say. An event handler changes the host's value at
 *   once and sends it to Rust after that, so nothing jumps back while an answer is on its way. A value
 *   equal to the one shown does nothing. Arrays, labels and points are compared by value or by ID,
 *   never by identity. Event handlers are read when they are called and are never attached again.
 * - Focus. Every focusable control sets tabindex itself (0 or -1), so Tab and click focus work in
 *   WKWebView with default settings. Focus that follows a pointer press shows no focus ring.
 * - Motion. State, ARIA, focus and callbacks change at once and the animation follows. It uses CSS
 *   transitions on transform, opacity and clip-path, starts from the current position when reversed,
 *   never delays input and is skipped by dispose() and with reduced motion. A size that changes is
 *   applied once and animated with transform or clip-path. View transitions are not used inside components.
 * - Dragging uses pointer events with pointer capture, never HTML drag and drop. See DragDetail.
 */
import type { IconName, ChangeHandler } from './index.js'
export type { IconName, ChangeHandler }

/**
 * Content the DOM factories accept. A node is moved into the component, never cloned.
 * A container calls dispose() on content it removes, and on the content it still holds when it is
 * disposed itself. So a terminal created in renderPanel is cleaned up when its tab closes.
 */
export type DomContent = (Node & { dispose?(): void }) | string

/** A position in the viewport, in CSS pixels. */
export interface Point { x: number, y: number }

/** Something the user can choose: a menu item, a button under a message. */
export interface Action {
  id: string
  label: string
  glyph?: IconName
  /** Same words as the button tone. 'primary' marks the main action among buttons. A menu shows it as a normal item. */
  tone?: 'primary' | 'danger'
  /** Still reachable with the keyboard, but it cannot be chosen. @default false */
  disabled?: boolean
}

/**
 * What the host reports about one piece of work. The component only shows it.
 * idle: not started, or waiting for its turn. done: finished without error.
 * `progress` is a percentage from 0 to 100, as in progressBar. null or omitted means the length is unknown.
 * `cancellable: false` disables Cancel where the component shows one (only the wizard does). @default true
 */
export type TaskState =
  | { status: 'idle' }
  | { status: 'pending', progress?: number | null, hint?: string, cancellable?: boolean }
  | { status: 'done' }
  | { status: 'error', message: string }

/** Something the user drags from one component to another. `kind` is chosen by the host, for example 'tab'. */
export interface DragItem { kind: string, id: string }

/**
 * How a drag travels. The source dispatches the bubbling CustomEvents 'ui-dragstart', 'ui-dragmove' (at
 * most one per frame) and 'ui-dragend' on itself, with this detail. A target listens on its root node, so
 * source and target need no common parent, and a host can add sources and targets of its own. Targets read
 * their rectangles once, at 'ui-dragstart'. Escape or pointercancel ends the drag with `dropped: false`.
 * `home` is true while a release would leave the item with its source, as in the row a tab is reordered in:
 * a target then shows nothing.
 */
export interface DragDetail { item: DragItem, at: Point, dropped?: boolean, home?: boolean }

/** What a part on one definition takes for its root element, in the DOM form as in React. */
export interface RootOptions {
  id?: string
  /** Added to the class names of the part. */
  className?: string
}

/** Changed options. undefined restores the default of an optional option, as a removed prop does in React. */
export type Changes<Options> = { [Key in keyof Options]?: Options[Key] | undefined }

/**
 * What a DOM factory returns: the element with the component's handle and three members.
 * `update` applies changed options in place and keeps focus, scroll position and content. It never
 * rebuilds. Several updates in one task give one change on screen.
 * `signal` aborts on dispose(). Pass it to addEventListener and to host subscriptions that feed the component.
 * `dispose` removes listeners and observers and disposes the content. A second call does nothing.
 * A handle never uses the name of an HTMLElement member, except `focus`, which keeps the platform's signature.
 */
export type Control<Options, Handle = unknown> = HTMLElement & Handle & {
  update(next: Changes<Options>): void
  readonly signal: AbortSignal
  dispose(): void
}
