import type { Control, DomContent, RootOptions } from './shell-types.js'

/** One item, or several that stand in a row. In React a list needs no keys. */
export type Slot<Content> = Content | readonly Content[]

export interface DirectoryHeadOptions<Content> extends RootOptions {
  /** The name, as a heading. */
  title: Content
  /** One line under the name: who made it, what it does. It is cut at its end. */
  hint?: Slot<Content>
  /** A mark, logo or picture in a frame of 60 before the name. It is decoration: the name says what it is. */
  picture?: Content
  /** Buttons at the end of the head. */
  actions?: Slot<Content>
  /** 'compact' sets the name and its line closer, for a head on a settings page. @default name and line 5 apart */
  size?: 'compact'
  /** Level of the heading. @default 2 */
  level?: 1 | 2 | 3
}

export interface DirectoryPageOptions<Content> extends Omit<DirectoryHeadOptions<Content>, 'size' | 'title'> {
  /** The heading of the page, and its accessible name. With `picture` it is the head of one entry. Without a title the page has no head. */
  title?: Content
  /** The accessible name, when `title` is not text. */
  label?: string
  /** Page tabs under the head. */
  tabs?: Slot<Content>
  /** What belongs to the whole list, at the end of the line of the tabs: a link, a filter. */
  tools?: Slot<Content>
  /** Sections, lists and paragraphs, in order. */
  content?: Slot<Content>
  /** 'narrow' sets the column 720 wide, for the page of one entry. @default 768 */
  width?: 'narrow'
  /** 'wide' sets the first section 32 under the tabs instead of 16. @default 16 */
  apart?: 'wide'
  /** Level of the heading. Sections use the next one. @default 1 */
  level?: 1 | 2 | 3
}

export interface DirectorySectionOptions<Content> extends RootOptions {
  /** The heading. Without it the section draws no head: give `label`. */
  title?: Content
  /** The accessible name of a section without a heading. */
  label?: string
  /** A number after the heading, in a quiet ink: how many entries. */
  count?: number | string
  /** The heading is a link to the whole group, with an arrow after it. */
  href?: string
  /** The heading is a button that opens the whole group. Use `href` or `onPress`, not both. */
  onPress?: () => void
  /** A rule under the heading. @default false */
  rule?: boolean
  /** 'wide' sets the list 39 under the heading instead of 24, for the one section of a page. @default 24 */
  spacing?: 'wide'
  /** A list, facts, text. */
  content?: Slot<Content>
  /** Level of the heading. @default 2 */
  level?: 2 | 3 | 4
}

export interface DirectoryItem<Content> {
  id: string
  /** The name of the entry, on one line. */
  label: Content
  /** What it does, on one line under the name. */
  hint?: Slot<Content>
  /** A mark, logo or picture in a frame. It is decoration: the name says what it is. */
  picture?: Content
  /** What stands at the end of the entry: a button that connects it, a menu button, a check. It has its own name. */
  control?: Slot<Content>
  /** The entry is a link. */
  href?: string
  /** The entry is a button. Without `href`, `onPress` and `onSelect` of the list it is plain text. */
  onPress?: () => void
  /** The accessible name of the link or button, when the name and the line under it do not say enough. */
  name?: string
  /** The button of `onPress` cannot be pressed. @default false */
  disabled?: boolean
}

export interface DirectoryListOptions<Content> extends RootOptions {
  /** Accessible name of the list. */
  label: string
  items: readonly DirectoryItem<Content>[]
  /** An entry without its own `href` or `onPress` was pressed. */
  onSelect?: (id: string) => void
  /** 1: one entry per row. @default two in a row, one where the page is narrower than 640 */
  columns?: 1
  /** 'large': pictures of 40 and more room between the entries. 'small': pictures of 32 without a frame. @default pictures of 36 */
  size?: 'large' | 'small'
}

export interface DirectoryPrompt<Content> {
  id: string
  /** The prompt, as it will be sent. */
  text: string
  /** A name before the prompt, in another ink: what the prompt is for. */
  lead?: string
  /** A small mark before `lead`. */
  picture?: Content
  /** The accessible name of the button. @default its text */
  name?: string
}

export interface DirectoryPromptsOptions<Content> extends RootOptions {
  /** Accessible name of the group: 'Example prompts'. */
  label: string
  items: readonly DirectoryPrompt<Content>[]
  /** A prompt was pressed. */
  onSelect?: (id: string) => void
  /** A picture behind the prompts. It fills the strip and is decoration. */
  picture?: Content
}

/**
 * A page of things to browse and open: its head with tools, tabs, then sections. It is the scrolling region,
 * with one centered column. With `picture` it is the page of one entry.
 */
export function directoryPage(options: DirectoryPageOptions<DomContent>): Control<DirectoryPageOptions<DomContent>>
/** The head of one entry on another page: its picture, name, one line and buttons. */
export function directoryHead(options: DirectoryHeadOptions<DomContent>): Control<DirectoryHeadOptions<DomContent>>
/** A titled group of a directory page. Its heading can open the whole group. */
export function directorySection(options: DirectorySectionOptions<DomContent>): Control<DirectorySectionOptions<DomContent>>
/**
 * Entries with a picture, a name, one line and one control at the end, two in a row. An entry that opens is one
 * link or button over its picture and text; the control lies over its end and keeps its own name.
 */
export function directoryList(options: DirectoryListOptions<DomContent>): Control<DirectoryListOptions<DomContent>>
/** Example prompts as buttons, on a picture. Lines break so that no word stands alone where the engine can do it. */
export function directoryPrompts(options: DirectoryPromptsOptions<DomContent>): Control<DirectoryPromptsOptions<DomContent>>
