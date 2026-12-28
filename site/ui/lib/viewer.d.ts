import type { ChangeHandler, Control, DomContent, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

export interface ViewerOptions<Content> extends RootOptions {
  /** The accessible name, for example 'Picture' or 'Table'. It is spoken and never drawn. */
  title: string
  /** What is shown: one picture, or a table that is too wide for where it stands. */
  content: Content
  /**
   * 'bare': the content floats on the dim as it is; a picture gets round corners and fits the
   * window. 'card': the content stands on a surface with room around it, for a table or text.
   * @default 'bare'
   */
  frame?: 'bare' | 'card'
  /** The viewer shows what this says. It never closes by itself. */
  open: boolean
  /** The Close button, Escape or a press on the dim. The host sets `open` to false. */
  onClose: () => void
  /** The zoom, 1 is 100%. The host owns it. @default 1 */
  zoom?: number
  /**
   * The user asked for another zoom, with the two buttons or with +, - and 0 (back to 100%).
   * Given: the bar with the two buttons and the level is shown. The host passes the value back.
   */
  onZoom?: ChangeHandler<number>
  /** @default 0.25 */
  zoomStep?: number
  /** @default 0.25 */
  minZoom?: number
  /** @default 4 */
  maxZoom?: number
  /** Given: a round button at the start or the end edge, to go to the picture before or after. */
  onPrevious?: () => void
  onNext?: () => void
  /**
   * Buttons of the host beside the Close button, such as one that saves the picture. An icon button, or a
   * plain button or link placed here directly, is drawn round like Close and needs its own accessible name.
   * One with words, from `button()` or with the class `r-button`, is as wide as its words.
   */
  actions?: Content
  /**
   * `close` falls back to the word of labels.d.ts. The others have no built-in word: `zoomIn`,
   * `zoomOut` and `zoom` (the name of the bar) are needed with onZoom, `previous` with onPrevious,
   * `next` with onNext.
   */
  labels?: Partial<Pick<Labels, 'close'>> & { zoomIn?: string, zoomOut?: string, zoom?: string, previous?: string, next?: string }
}

/**
 * One picture or a wide table, shown large over the page. Its own entry: a page that only uses
 * dialogs does not load it. Styles: viewer.css after dialog.css.
 *
 * It is a dialog (dialog.d.ts) with `dim: 'viewer'` and a heading that is only spoken, so mounting,
 * stacking, the return of the focus and the fade are those of the dialog. What differs: there is no
 * panel. The content floats on the dim, the Close button and the buttons of the host are round and
 * lie on the dim at the top end corner, and a press on the dim around the content closes, as Escape
 * does. A press that starts on the content and ends on the dim does not.
 * Zoom changes the size the content is laid out at, so a zoomed picture scrolls in both directions
 * and stays sharp. It does not animate.
 * First focus, as in a dialog: an element with `autofocus` in the content, else the first control
 * in the content, else the first button the viewer draws (previous, zoom, next), else the heading.
 * Tab order: content, previous, zoom out, zoom in, next, the buttons of the host, Close.
 * Motion: the fade and the small scale of the dialog, opacity and transform only, none of the scale
 * with reduced motion.
 */
export function viewer(options: ViewerOptions<DomContent>): Control<ViewerOptions<DomContent>>
