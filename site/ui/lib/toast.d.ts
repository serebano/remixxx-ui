import type { Control, DomContent, IconName } from './shell-types.js'
import type { Labels } from './labels.js'

export type ToastTone = 'info' | 'success' | 'warning' | 'error'

export interface ToastOptions<Content> {
  /**
   * A toast with the ID of one that is shown or waiting replaces it in place: same position, new
   * content, timer started again. Options left out go back to their defaults. @default a new ID
   */
  id?: string
  /** Glyph and colour. 'error' is announced as an alert, the others politely. @default 'info' */
  tone?: ToastTone
  /** First line. */
  title: Content
  /** Second line: a detail, a report. */
  text?: Content
  /** Replaces the glyph of the tone. 'loader' is the waiting mark of the library, which moves while work runs. */
  glyph?: IconName
  /** One button. A press calls `run` and removes the toast. */
  action?: { label: string, run(): void }
  /** Milliseconds on screen. 0 or Infinity: it stays until dismissed or replaced. @default the toaster's `duration` */
  duration?: number
  /** false hides the Dismiss button. Such a toast needs a duration, or a later toast with its ID. @default true */
  dismissible?: boolean
}

export interface ToastApi<Content> {
  /** Adds or replaces a toast and returns its ID. Does nothing on a server. */
  (options: ToastOptions<Content>): string
  /** Removes the toast with this ID, shown or waiting. Without an ID, all of them. */
  dismiss(id?: string): void
}

/**
 * One store for the document, kept in this module. The DOM form and the React form (react-dialogs)
 * are the same function with another content type, so a toast from either appears in the one
 * toaster that is mounted. Strings work in both. A Node needs toaster(), a ReactNode needs <Toaster>.
 * Without a toaster, toasts wait: what is on screen keeps its remaining time, and the queue stays.
 */
export const toast: ToastApi<DomContent>

export interface ToasterOptions {
  /** Most toasts shown at once. The others wait in order, and their time does not run. */
  max: number
  /** Most toasts that wait. When one more arrives, the oldest waiting one that is no error is dropped. */
  queue: number
  /** Milliseconds a toast stays when it sets no duration. @default 5000 */
  duration?: number
  /** Corner of the viewport. @default 'bottom-end' */
  position?: 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end'
  labels?: Partial<Pick<Labels, 'dismiss' | 'notifications'>>
}

/**
 * The one place where toasts appear. Mount it once, when the app starts. The returned element marks
 * its home in the page: the region is inside it while no modal dialog is open.
 *
 * One toaster shows the toasts. A second DOM toaster in the same document throws, and so does
 * toaster() while a React <Toaster> is active. A React <Toaster> never throws: while a DOM toaster
 * or another <Toaster> is active it stands by, see react-dialogs.d.ts.
 *
 * Live region: a region named labels.notifications. It holds the toasts and two elements for
 * speech, one with aria-live polite and one with role alert. All three exist from the moment the
 * toaster is mounted, also while empty, and are never made again, so what is written into them is
 * announced. The words of title and text are written there, button names are not: of an error toast
 * into the alert, of the others into the polite element. A replaced toast is announced again only
 * when its words or its tone changed.
 * Above modals: the toasts lie above every dialog and its dimmed area, are never dimmed, and can be
 * pressed, focused and read by a screen reader while a modal dialog is open. This holds for every
 * modal <dialog> of the document, from this library or opened by the host with showModal(), and
 * from WebKit 17.4 on: the host does nothing. For that the region element moves into the topmost
 * modal dialog and back to its home, so do not rely on its parent. Shown toasts, their remaining
 * time, the queue and the position on screen stay as they are. A toast added in the same task as a
 * dialog that opens or closes is shown and announced once.
 * Drawers: toasts never cover the footer buttons or the Close button of an open drawer (a dialog
 * with `side`). With room beside the drawer they sit beside it, at the same distance from its edge
 * as from the window's. Without room, as on a phone, they sit above its footer. This holds for a
 * drawer on either side, in right-to-left text and with a confirmation above the drawer. Under a
 * centred dialog with a footer they stay in the corner while they fit there, else they sit above
 * its footer too. A toast
 * that is on screen when its place changes glides there, and with reduced motion it is placed at
 * once. A panel of the host can ask for the same room: it sets --ui-toast-clear-end, -start or
 * -bottom (a length) on the modal dialog that holds it.
 * Time: every timer stops while the pointer is over the stack, while focus is inside it, and while
 * the document is hidden. It then goes on with the time that was left.
 * Focus: a toast never takes the focus. Its buttons follow the content of the page, or of the open
 * dialog, in the tab order. Escape in a toast dismisses that toast only. When a focused toast goes
 * away, focus moves to the next toast, else back to where it was before.
 */
export function toaster(options: ToasterOptions): Control<ToasterOptions>

/**
 * For the React entries of this library: the React form of the toaster, see ToasterProps in
 * react-dialogs.d.ts. Pass the React module and createPortal of react-dom: this file imports neither.
 */
export function toasterFor(React: object, createPortal: unknown): (props: ToasterOptions & { id?: string, className?: string }) => any
