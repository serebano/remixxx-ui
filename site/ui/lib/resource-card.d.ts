import type { Control, DomContent, IconName, RootOptions } from './shell-types.js'

export interface ResourceCardOptions<Content = DomContent> extends RootOptions {
  /** The name of the thing. It names the card. */
  title: string
  /** A word on its kind or its state, under the title. */
  note?: string
  /** Before the note, for example a lock. */
  noteGlyph?: IconName | Content
  /** A small picture of it, 58 by 38. It is not read out. It takes the place of `glyph`. */
  picture?: Content
  /** An icon for its kind. */
  glyph?: IconName | Content
  /** A CSS colour for the icon. */
  color?: string
  /** The icon stands on a dark tile, as the mark of an app or a site. @default false */
  tile?: boolean
  /** The card fills the column. Without it the card is at most 480 wide. @default false */
  wide?: boolean
  /** The card was pressed. Without it the card is no button; its actions still work. */
  onOpen?: () => void
  /** Accessible name of that button, for example 'Open preview of plan.md'. @default title */
  openLabel?: string
  /** The card cannot be opened now. @default false */
  disabled?: boolean
  /** Buttons at the end, for example iconButton('Download', 'download'), or a buttonGroup joined with its menu button. */
  actions?: Content
}

/**
 * One result to open: a file, a site, a page of the browser. In a conversation put it in a `content` part, one part for
 * each card. For many things to choose from use cardGrid or navRow. Styles: resource-card.css.
 */
export function resourceCard(options: ResourceCardOptions): Control<ResourceCardOptions>
