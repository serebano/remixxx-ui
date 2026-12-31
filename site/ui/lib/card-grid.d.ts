import type { Control, DomContent, RootOptions } from './shell-types.js'

export interface CardItem<Content = DomContent> {
  id: string
  /** The name under the picture. It names the button. */
  label: string
  /** A word on its kind, under the name; in the framed look a sentence. */
  note?: string
  /** What the card shows. It is not read out, so the name must say what it is. */
  picture?: Content
  /** A menu button or other small controls in the corner of the picture. They show on hover and with the focus, and always on a touch screen. */
  actions?: Content
  /** The one in use. @default false */
  current?: boolean
  /** @default false */
  disabled?: boolean
}

export interface CardGridOptions<Content = DomContent> extends RootOptions {
  /** Accessible name of the list. */
  label: string
  items: CardItem<Content>[]
  /** A card was pressed. */
  onSelect: (id: string) => void
  /** 'frame': a border around the whole card, the picture in its own size over the name and a sentence, for a choice of characters or voices on a settings page. @default a picture on a box, the name under it */
  /** 'frame': one framed button with its content in the middle. 'panel': a filled box with room inside, a heading for a name, and its
      actions always shown under the content, one under the other. */
  look?: 'frame' | 'panel'
  /** Smallest width of a card in px. The grid takes as many columns as fit. @default 240 */
  min?: number
  /** Largest width of a card in px. With it the cards keep their width and the row starts at the edge. @default as wide as the column */
  max?: number
}

/** Pictures with a name to choose from: templates, models, themes. */
export function cardGrid(options: CardGridOptions): Control<CardGridOptions>
