import type { H } from './core.js'

/** One block of a Markdown text. `s` and `e` are its place in the text that was parsed. */
export interface MarkdownBlock {
  t: 'p' | 'h' | 'hr' | 'pre' | 'quote' | 'ul' | 'ol' | 'table'
  s: number
  e: number
  /** The text is still being written and this block is its last. */
  open?: boolean
  [detail: string]: unknown
}

export type MarkdownInline = string | { t: 'em' | 'strong' | 'del' | 'code' | 'a' | 'br', c?: MarkdownInline[], href?: string, kind?: 'web' | 'file' }

export interface MarkdownRenderOptions<Out = unknown> {
  /** Draws a code span within a line. */
  inlineCode?: (text: string) => Out
  /** Draws a fenced block. `key` is the place of the block in the text. Without it the block is a pre element. */
  code?: (block: MarkdownBlock & { lang: string, text: string }, key: string | number | undefined) => Out
  /** Puts something around a table, for example its buttons. `node` is the table as it is drawn without this. */
  table?: (node: Out, block: MarkdownBlock & { head: string[], rows: string[][] }, key: string | number | undefined) => Out
  /** What stands before the text of a link, for example the icon of a file. */
  mark?: (link: { href: string, kind: 'web' | 'file' }) => Out | null
  /** Turns every run of white space in a text into one space, for a page whose styles keep white space. */
  flow?: boolean
  /** The tick of a checked task. */
  check?: () => Out | null
}

/**
 * Headings, paragraphs, emphasis, inline code, links, nested lists, task items, quotes, tables, fenced code
 * and rules. HTML in the source stays text. With `open` the text is still being written: the last block is
 * marked open, and a last line that may become a block mark or the head of a table is left out until it is
 * decided. Every block but the last is final, so parsing again from the `s` of the last block gives the same.
 * Time grows with the length of the text only, and nesting stops at 16 levels.
 */
export function parse(source: string, open?: boolean): MarkdownBlock[]
/** The inline parts of one text. With `open`, what is not closed yet is shown as if it were. */
export function inline(source: string, open?: boolean): MarkdownInline[]
/**
 * The markup of one block through `h`. A link is an <a> without href, with data-href and data-kind, so
 * nothing navigates: the host of the markup opens it. Its role is link, and button for a file. `key` names the block, and
 * blocks inside it get names below it.
 */
export function render<Out>(block: MarkdownBlock, h: H<Out>, options?: MarkdownRenderOptions<Out>, key?: string | number): Out
/** 'web' for http, https and mailto, 'file' for a path or a file URL, null for every other address. Only the first two become links. */
export function linkKind(href: string): 'web' | 'file' | null
