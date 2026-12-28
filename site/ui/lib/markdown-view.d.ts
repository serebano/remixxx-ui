import type { Control, RootOptions } from './shell-types.js'

export interface MarkdownViewLabels {
  /** Name of the button that copies the Markdown. Without it there is no button. */
  copy?: string
  /** Name of the button for a moment after the copy. */
  copied?: string
}

export interface MarkdownViewOptions extends RootOptions {
  /** Accessible name, for example the file name. */
  label: string
  /** The Markdown source. */
  text: string
  /** ID of the document, for example its path. With another ID the view starts at the top, with the same ID new text keeps the place. */
  documentId?: string
  /** 'chat' sets the text like an answer in a chat, with wide edges, for a document beside the conversation. By default it is set like a file. */
  look?: 'chat'
  labels?: MarkdownViewLabels
  /** A press on a link. `kind` is 'web' for http, https and mailto and 'file' for a path. The view opens nothing by itself. */
  onOpenLink?: (href: string, kind: 'web' | 'file') => void
  /** Copies the source, where the host has its own clipboard. By default the view writes to navigator.clipboard. */
  onCopy?: (text: string) => void
}

/**
 * A Markdown text as a page to read, with the Markdown of the thread: headings, lists, tasks, quotes, tables,
 * code and links. HTML in the source stays text. The view scrolls by itself, so it needs a height from its
 * container. Styles: markdown-view.css and markdown.css.
 */
export function markdownView(options: MarkdownViewOptions): Control<MarkdownViewOptions>
