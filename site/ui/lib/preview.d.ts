import type { Control, DomContent, RootOptions } from './shell-types.js'
import type { Labels } from './labels.js'

/** A rectangle in CSS pixels. Its origin is said where it is used. */
export interface Box { x: number, y: number, width: number, height: number }

/** ready: the note waits to be sent. sent: it went with a message. gone: its element is no longer on the page. */
export type PinLook = 'ready' | 'sent' | 'gone'

export interface PinOptions extends RootOptions {
  /** The number in the circle. */
  n: number
  /** @default 'ready' */
  look?: PinLook
  /** The spoken name: 'Note 1 on the title of the first post. Open it'. Without it the number is read as text. */
  name?: string
  /** Present: the pin is a button of 24 px. Without it, it is a mark of 20 px for a row or a line of text. */
  onPress?: () => void
}

/**
 * A number in a circle: the same sign over a page, in a list and in a message.
 * Filled for a note that is ready, white with a dark edge for one that was sent (the same in light and
 * dark, because the page under it does not follow the theme), an open circle with a dashed edge for one
 * whose element is gone. The look never stands alone: say it in `name` too.
 */
export function pin(options: PinOptions): Control<PinOptions>

export interface AnchorCardOptions<Content> extends RootOptions {
  /** Accessible name of the card: 'Note 1 on the title of the first post'. */
  label: string
  /** What the card stands beside, in the points of the card's container, from its upper left corner. */
  anchor: Box
  content?: Content
  /** The room between the anchor and the card, in points. @default 8 */
  gap?: number
  /** Escape was pressed inside the card. The host removes the card and puts the focus back. */
  onClose?: () => void
}

/**
 * A small card that stays beside a point or a rectangle and inside its container.
 *
 * Place: right of the anchor, else below it, else above it, else over it; then it is moved until all of it
 * is inside. The container is the nearest positioned ancestor. The card is 320 px wide, or as wide as its
 * container when that is narrower, and scrolls in a container lower than itself. It is moved with a transform and is hidden until it has its first place.
 * Following: give a new `anchor` when the element moved, as on every scroll of the page; the card is placed
 * again in the same task. It also follows a change of its own size and of the size of its container.
 * `data-side` on the element says where it stands: right, below, above or inside.
 * Focus: the card never takes or keeps the focus by itself. It is a group with the name `label`.
 */
export function anchorCard(options: AnchorCardOptions<DomContent>): Control<AnchorCardOptions<DomContent>>

/** A pin of the frame. `rect` is in the points of the page, from the upper left corner of what it shows now. */
export interface PreviewPin {
  id: string
  n: number
  look?: PinLook
  /** The spoken name of its button. */
  name: string
  /** Where its element is. Without it, with the look 'gone', or out of view: no pin is drawn. */
  rect?: Box
}

/**
 * Where the page is drawn, for a host that lays a native view over it. x, y, width and height are the box
 * on screen, in the points of the viewport of the app.
 * The box is not cut: with `height`, or in a pane that scrolls, a part of it can lie outside the frame.
 */
export interface PreviewPlace extends Box {
  /** 1, or less when the page is drawn smaller: the zoom a native view sets. */
  scale: number
  /** The size of the page in its own points: width and height divided by the scale. */
  pageWidth: number
  pageHeight: number
}

export interface PreviewFrameOptions<Content> extends RootOptions {
  /** Accessible name of the frame: 'Preview of Garden notes'. */
  label: string
  /** The width of the page in its own points: 390, 768, 1280. */
  width: number
  /** Its height in its own points. Without it the page takes the room the frame has, and scrolls in itself. */
  height?: number
  /** Says the width under the page: 'Desktop · 1280 px wide'. The frame adds the scale when it is under 100%. */
  caption?: string
  /** The row above the page: back, reload, the address, the widths. A text field in it takes the room that is left. */
  toolbar?: Content
  /** One line between the toolbar and the page, such as a status block with `strip`. */
  above?: Content
  /**
   * The element that shows the page: an iframe, or nothing for a native view that the host lays over the
   * place `onPlace` reports. It gets the width and the height of the page and is drawn at the scale.
   */
  page?: Content
  /** What stands in the place of the page while there is none: starting, failed, stopped. The page leaves the document. */
  place?: Content
  /** Numbered pins over the page, in the order of the Tab key. */
  pins?: readonly PreviewPin[]
  onPin?: (id: string) => void
  /** A frame around the element under the pointer while one is chosen, with its selector as a tag. In the points of the page. */
  outline?: { rect: Box, tag?: string }
  /**
   * A card beside an element of the page. `rect` is in the points of the page; the card follows it and the scale.
   * Without `rect`, as when the element is gone, the card stays where it was with what is typed in it.
   */
  card?: Omit<AnchorCardOptions<Content>, 'anchor'> & { rect?: Box }
  /** The place or the scale changed, also by scrolling in or around the frame. null while `place` is shown or the frame is hidden. It is not called when the frame is removed. */
  onPlace?: (place: PreviewPlace | null) => void
  labels?: Partial<Pick<Labels, 'shownAt'>>
}

export interface PreviewFrameHandle {
  /** Where the page is drawn now. null while there is none. */
  place(): PreviewPlace | null
  /** Measures again and reports a change, for a frame that was moved by something it cannot see, as the transform of an ancestor. */
  measure(): void
}

/**
 * The box of a running page: a toolbar, the page at one of its widths, and its caption.
 *
 * Scale: a page wider than the frame is drawn smaller, never cut and never scrolled sideways. The caption
 * says so: 'Desktop · 1280 px wide, shown at 39%'. At 100% it has no percent.
 * The page: the host gives the element. It keeps the size of the page and is scaled with a transform, so
 * an iframe lays its content out at the real width. For a native view, leave `page` out and use `onPlace`:
 * it gives the box on screen and the scale, when the frame is first laid out and whenever they change.
 * Marks: pins, the frame of the chosen element and the card take rectangles in the points of the page, as
 * the page reports them, and follow the scale. Give new rectangles when the page scrolls. A pin whose
 * element is out of view is not drawn. Marks lie over the page and take no presses, pins and the card do.
 * Size: the frame fills the height of its container, or --ui-preview-height.
 * Styles: ui.css and preview.css. Buttons of the toolbar are the host's.
 */
export function previewFrame(options: PreviewFrameOptions<DomContent>): Control<PreviewFrameOptions<DomContent>, PreviewFrameHandle>
