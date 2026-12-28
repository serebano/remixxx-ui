import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

export interface DialogOptions<Content> extends RootOptions {
  /** Heading and accessible name. */
  title: string
  /**
   * The heading is only spoken: it names the dialog and is not drawn. For content that needs no
   * heading to be understood, such as a picture. @default false
   */
  titleHidden?: boolean
  /** One or a few words beside the heading, in grey: the kind of the thing, when it changed. Read with the description. */
  note?: string
  /** A picture over the full width, above everything else. Give it an `alt` text, or an empty one when it is decoration. While the picture is not there, an empty `<svg viewBox>`
   * with its ratio holds its place, and the Close button stays as without a picture. */
  cover?: Content
  /** A mark above the heading, 40 high: the icon of an app, a picture of what the dialog is about. */
  mark?: Content
  /**
   * Controls beside the Close button, before it in the tab order: a switch, a button that opens a
   * menu. They never take the first focus. The heading keeps clear of them.
   */
  tools?: Content
  /**
   * Under the heading and the description, above the body. It stays in place while the body
   * scrolls: a search field, tabs, filters. A control in it takes the first focus before one in `content`.
   */
  head?: Content
  /** Text under the heading, linked with aria-describedby. */
  description?: Content
  /** The body. It scrolls when it is taller than the dialog, while heading and footer stay in place. */
  content: Content
  /**
   * The row of buttons under the body, lined up at the end. The host builds the buttons and puts the
   * main action last. A submit button here reaches a form in `content` through its `form` attribute.
   * A small button with an icon is a pill; `shape: 'box'` of the button gives it the usual corner.
   */
  footer?: Content
  /** The dialog shows what this says. It never closes by itself. */
  open: boolean
  /** The Close button, Escape or a press outside the dialog. The host sets `open` to false. */
  onClose: () => void
  /**
   * Work is running that must not be left. The Close button, Escape and a press outside do nothing,
   * and the dialog has aria-busy. The host locks its own buttons in the footer. @default false
   */
  busy?: boolean
  /** 'center' is a dialog. 'start' and 'end' make a drawer over the full height of that edge. @default 'center' */
  side?: 'center' | 'start' | 'end'
  /** Width: 400, 520, 680 or 960. A drawer has 320, 400 or 600, and 'xl' is 'md' there. @default 'md' */
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /**
   * Width of a centred dialog as a CSS length, for one that `size` does not have: '600px', '30rem'.
   * It wins over `size`. The dialog is never wider than the window.
   */
  width?: string
  /**
   * Height of a centred dialog as a CSS length, for content that scrolls: the heading and the footer
   * stay and the body scrolls between them. Left out, the dialog is as high as its content. Never
   * higher than the window.
   */
  height?: string
  /**
   * Where a centred dialog stands. 'top': at a fixed distance from the top, so it does not move when
   * its content grows: it starts where a dialog of 760 (--ui-dialog-tall) would be centred and is at
   * most that high. @default 'center'
   */
  place?: 'center' | 'top'
  /**
   * Stand over a part of the page, at its place and with its width: an edit mode of that part, such as
   * a sidebar while it is customized. An element, or a function that gives an element or a box. It is
   * asked when the dialog opens and when the window changes its size. There is no Close button, so the
   * content needs its own way out. Escape and a press outside still call onClose. `size`, `width` and
   * `place` do not apply, and `height` is the largest height.
   */
  over?: Element | (() => Element | { x: number, y: number, width: number } | null)
  /** 'center': the mark, the heading, the description and the buttons stand on the middle. For a notice with a picture or a first step. */
  align?: 'center'
  /** The heading is a bar of 56 with a line under it, and the body scrolls under that line. For a long text. @default false */
  bar?: boolean
  /** Space around the content, in points. @default 20 */
  padding?: number
  /** Space between the heading or the description and the body, in points. @default 16, and 20 in a form */
  gap?: number
  /** The space in points between the heading and `head`. Default 16. */
  headGap?: number
  /** The space in points between the body and the footer. Default 20. */
  footGap?: number
  /**
   * The kind of surface. 'panel': an ordinary dialog (radius 20, a ring). 'form': a form that must be
   * answered, lighter and rounder (radius 24). 'gallery': a wide gallery or a long list, darker, radius
   * 16, no ring. A drawer takes the colour only. 'bare': no visible heading (`title` still names the
   * dialog), no footer and no room around `content`, for controls the host places itself; give it `width`
   * and `height`. The Close button stands at the start. @default 'panel'
   */
  surface?: 'panel' | 'form' | 'gallery' | 'bare'
  /**
   * How far the page behind steps back. 'page': it stays readable (black 12.5%). 'task': a form or a
   * notice that must be answered before anything else (black 50%). 'viewer': the content is shown on the
   * dim itself (black 90%), see viewer.d.ts. @default 'page'
   */
  dim?: 'page' | 'task' | 'viewer'
  labels?: Partial<Pick<Labels, 'close'>>
}

/**
 * New form of dialog. The positional form in index.d.ts stays as it is.
 *
 * Platform: a native <dialog> opened with showModal(), so it lies above the page and everything
 * else is inert. Escape, the Close button, a press outside and a close request of the platform are
 * all reported as onClose, and none of them closes the dialog by itself. A press outside is a
 * press that starts and ends on the dimmed area.
 * Mounting: the element can be placed by the host. If it is not in the document when `open` becomes
 * true, it appends itself where it has the tokens, scheme and density of what opened it: to the
 * modal dialog that is open, else to the themed root (.rx2) of the element that has the focus, else
 * to the first themed root, else to document.body. It removes itself after closing.
 * Stacking: a dialog opened while another dialog or a drawer is open lies above it. Escape and a
 * press outside reach the top one only. Toasts stay usable, see toast.d.ts.
 * Focus on opening goes to the first element with `autofocus`; else to the first control in `head`,
 * then in the content, then in the footer; else to the heading. Never to the Close button. In content of the
 * host, `data-autofocus` marks the element as `autofocus` does, and also works from React. On closing it
 * returns to the element that had focus when the dialog opened, if focus is still in the dialog or
 * on the body. If that element is gone, focus goes to the dialog underneath, and without one it is
 * left alone.
 * Closing: state, focus and inertness change at once, then the dialog fades. Opened again in that
 * time, it continues from where it is. dispose() closes without motion.
 * Roles: dialog, with aria-labelledby on the heading.
 */
export function dialog(options: DialogOptions<DomContent>): Control<DialogOptions<DomContent>>
